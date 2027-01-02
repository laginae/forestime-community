// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Media;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using Microsoft.Win32;
using Forms = System.Windows.Forms;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        EyeRestClock eyes;
        ToolPane eyeOptions;
        Window eyeCard;
        Button eyeHostAction;
        TextBlock eyeTitle, eyeDetail;
        StackPanel eyeActions;
        Action refreshEyeSettings;
        Forms.ToolStripMenuItem eyeMenu, eyeNow, eyeHour, eyeDay, eyeResume, eyePreferences, eyeReview;
        bool eyeListening, eyeLocked, eyeSleeping, eyeLoadError, eyeStop, eyeInline;
        long eyeLastSample = -1, eyeLastSave;
        int eyeSaved;
        string eyeFile { get { return System.IO.Path.Combine(store.DirectoryPath, "look-away.protected"); } }
        // Allows deterministic input and power-state tests without changing the real desktop.
        internal Func<EyeSample> EyeObserver { get; set; }

        void InitializeEyeRest(Forms.ContextMenuStrip menu)
        {
            EyeRestPreferences p = null;
            try {
                if (File.Exists(eyeFile)) p = LocalFiles.Parse<EyeRestPreferences>(LocalFiles.ReadSecret(eyeFile));
            } catch (Exception) { eyeLoadError = true; }
            eyes = new EyeRestClock(p);
            eyeSaved = eyes.Data.ActiveMs - eyes.Data.DeferredMs;
            eyeLastSave = EyeRestDevice.Elapsed;
            eyes.RefreshQuiet(DateTime.UtcNow, DateTime.Today, eyeLastSave);
            RefreshEyeEvents();
            eyeMenu = new Forms.ToolStripMenuItem { Name = "EyeMenu" };
            menu.Items.Add(eyeMenu);
            eyeNow = EyeItem("EyeNow", delegate { ToggleEyeRest(false); });
            eyeReview = EyeItem("EyeReview", delegate {
                if (eyeCard == null || !eyeCard.IsVisible) return;
                eyeCard.Activate();
                eyeCard.MoveFocus(new TraversalRequest(FocusNavigationDirection.First));
            });
            eyeHour = EyeItem("EyeQuietHour", delegate { SetEyeQuiet(1); });
            eyeDay = EyeItem("EyeQuietDay", delegate { SetEyeQuiet(2); });
            eyeResume = EyeItem("EyeResume", delegate { SetEyeQuiet(0); });
            eyeMenu.DropDownItems.Add(new Forms.ToolStripSeparator());
            eyePreferences = EyeItem("EyePreferences", ShowEyeRestSettings);
            menu.Opening += delegate { UpdateEyeMenu(); };
            UpdateEyeMenu();
        }

        Forms.ToolStripMenuItem EyeItem(string name, Action callback)
        {
            var item = new Forms.ToolStripMenuItem { Name = name };
            item.Click += delegate { Dispatch(callback); };
            eyeMenu.DropDownItems.Add(item);
            return item;
        }

        void UpdateEyeMenu()
        {
            if (eyeMenu == null) return;
            eyeMenu.Text = L("远眺提醒", "Look away") + (eyes.Quiet ? L(" · 安静中", " · Quiet") : "");
            eyeReview.Text = L("查看远眺提示", "Show prompt");
            eyeReview.Available = eyeCard != null;
            eyeNow.Text = eyes.Running ? L("结束远眺", "End eye break") :
                L("立即远眺 · " + eyes.Data.Seconds + " 秒", "Look away now · " + eyes.Data.Seconds + " s");
            eyeHour.Text = L("安静一小时", "Quiet for one hour");
            eyeDay.Text = L("今天关闭", "Quiet for today");
            eyeResume.Text = L("恢复远眺提醒", "Resume prompts");
            eyeHour.Enabled = eyeDay.Enabled = eyes.Data.Enabled;
            eyeResume.Available = eyes.Quiet;
            eyePreferences.Text = L("远眺设置…", "Look-away settings…");
        }

        void RefreshEyeEvents()
        {
            bool enabled = !eyeStop && eyes.Live;
            if (enabled == eyeListening) return;
            if (enabled)
            {
                try
                {
                    SystemEvents.SessionSwitch += EyeSession;
                    SystemEvents.PowerModeChanged += EyePower;
                    eyeListening = true;
                }
                catch (InvalidOperationException) { DetachEyeEvents(); }
                catch (ExternalException) { DetachEyeEvents(); }
            }
            else DetachEyeEvents();
        }

        void DetachEyeEvents()
        {
            SystemEvents.SessionSwitch -= EyeSession;
            SystemEvents.PowerModeChanged -= EyePower;
            eyeListening = eyeLocked = eyeSleeping = false;
        }

        void EyeSession(object sender, SessionSwitchEventArgs e)
        {
            if (e.Reason != SessionSwitchReason.SessionLock && e.Reason != SessionSwitchReason.SessionUnlock &&
                e.Reason != SessionSwitchReason.ConsoleConnect && e.Reason != SessionSwitchReason.ConsoleDisconnect &&
                e.Reason != SessionSwitchReason.RemoteConnect && e.Reason != SessionSwitchReason.RemoteDisconnect) return;
            Dispatch(delegate {
                if (!eyeListening || eyeStop) return;
                eyeLocked = e.Reason == SessionSwitchReason.SessionLock ||
                    e.Reason == SessionSwitchReason.RemoteDisconnect || e.Reason == SessionSwitchReason.ConsoleDisconnect;
                InterruptEyes();
            });
        }

        void EyePower(object sender, PowerModeChangedEventArgs e)
        {
            if (e.Mode != PowerModes.Suspend && e.Mode != PowerModes.Resume) return;
            Dispatch(delegate {
                if (!eyeListening || eyeStop) return;
                eyeSleeping = e.Mode == PowerModes.Suspend;
                InterruptEyes();
            });
        }

        void InterruptEyes()
        {
            eyes.Interrupt();
            eyeInline = false;
            CloseEyeCard();
            SaveEyes(true);
            UpdateEyeHost();
            RefreshEyeEvents();
        }

        void StopEyes()
        {
            if (eyeStop || eyes == null) return;
            eyeStop = true;
            RefreshEyeEvents();
            if (eyes.Data.Enabled || eyes.Changed) SaveEyes(true);
            CloseEyeCard();
            eyeHostAction = null;
            if (eyeOptions != null) eyeOptions.View.Close();
            if (eyeChime != null) eyeChime.Dispose();
        }

        bool WriteEyes(EyeRestPreferences data)
        {
            try {
                LocalFiles.SaveSecret(eyeFile, LocalFiles.Json(data));
                eyeLoadError = false;
                return true;
            }
            catch (Exception) { eyeLoadError = true; return false; }
        }

        void SaveEyes(bool immediate)
        {
            var p = eyes.Data;
            long now = EyeRestDevice.Elapsed;
            int total = p.ActiveMs - p.DeferredMs;
            if (eyeSaved == total && !eyes.Changed) return;
            if (!immediate && now - eyeLastSave < (eyes.Changed && !eyeLoadError ? 1000 : 60000)) return;
            eyeLastSave = now;
            if (WriteEyes(p))
            {
                eyeSaved = total;
                eyes.Changed = false;
            }
            else if (refreshEyeSettings != null) refreshEyeSettings();
        }

        void SetEyeQuiet(int mode)
        {
            if (!eyes.Data.Enabled) return;
            eyes.Silence(mode, DateTime.UtcNow, DateTime.Today, EyeRestDevice.Elapsed);
            eyeInline = false;
            EyeUpdated();
            if (eyeLoadError) Feedback(L("未能保存远眺设置。","Look-away settings were not saved."),true);
        }

        void EyeUpdated()
        {
            SaveEyes(true);
            RefreshEyeEvents();
            DisplayEyes();
            UpdateEyeMenu();
        }

        EyeSample ObserveEyes(DateTime utc)
        {
            bool tracked = engine.IsWorking && work.Category != WorkStatistics.Untracked;
            bool inspect = eyes.Running || (eyes.Data.Enabled && !eyes.Quiet &&
                (tracked || eyes.Data.AllDay || settings.PendingBreakOffer));
            var sample = EyeObserver == null ? new EyeSample {
                Idle = inspect && !eyes.Running && EyeRestDevice.Idle(),
                FullScreen = inspect && EyeRestDevice.CoversScreen(!eyes.Data.AllowFullScreen)
            } : EyeObserver();
            sample.Asleep |= eyeSleeping || eyeLocked;
            sample.Working = tracked;
            sample.Rest = engine.IsBreak && engine.IsActive;
            sample.Card = settings.PendingReminder && settings.PendingBreakOffer && !engine.IsBreak;
            sample.Blocked |= MeetingQuiet || settings.PendingReminder || duePane != null || diaryPane != null ||
                walk != null || miniIdeaOpen || BreakRestEditorOpen || MiniRestEditorOpen;
            sample.Merge = (tracked || (eyes.Data.AllDay && engine.IsWorking)) && settings.AutoBreak && engine.Mode == TimerMode.Countdown &&
                engine.Remaining(utc) <= 90000;
            return sample;
        }

        // Reuse the existing dispatcher. No separate tick, screen query or file write when disabled.
        void TickEyes(DateTime utc, bool transition)
        {
            if (eyes == null || eyeStop || !eyes.Live || (!desktopShown && PresentTool == null)) return;
            long now = EyeRestDevice.Now;
            if (!transition && eyeLastSample >= 0 && now - eyeLastSample < (eyes.Running ? 160 : 900)) return;
            eyeLastSample = now;
            EyeSample sample = ObserveEyes(utc);
            bool wasRunning = eyes.Running;
            bool finished = eyes.Advance(now, EyeRestDevice.Elapsed, utc, utc.ToLocalTime().Date, sample);
            if (finished) EyeSound(false);
            if (wasRunning && !eyes.Running)
            {
                eyeInline = false;
                RefreshEyeEvents();
            }
            if (eyes.Running && (sample.Rest || sample.Blocked)) eyeInline = true;
            if (eyes.Running && activityVista!=null) activityVista.View.Close();
            DisplayEyes();
            SaveEyes(false);
        }

        void ToggleEyeRest(bool inline)
        {
            if (eyes.Running)
            {
                eyes.Release();
                eyeInline = false;
            }
            else
            {
                var s = ObserveEyes(DateTime.UtcNow);
                if (s.Asleep || s.FullScreen) return;
                eyeInline = inline || s.Rest || s.Blocked;
                eyes.Begin(EyeRestDevice.Now);
                if (!eyes.Quiet && (!s.Blocked || inline && s.Card) && walk == null) EyeSound(false);
            }
            EyeUpdated();
        }

        void EyeSound(bool preview)
        {
            if(MeetingQuiet)return;
            if (!desktopShown || PresentTool != null || !preview && (eyes.Data.Muted || !settings.SoundEnabled)) return;
            if ((settings.PendingReminder && !(eyeInline && settings.PendingBreakOffer)) || duePane != null ||
                diaryPane != null || walk != null) return;
            // Play only a short, attenuated, nonverbal cue. Never fall back to a loud system alert.
            try
            {
                if (eyeChime == null)
                {
                    using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Forestime.woodbell.wav"))
                    using (var reader = new BinaryReader(stream))
                    {
                        var bytes = reader.ReadBytes((int)stream.Length);
                        if (bytes.Length < 46 || BitConverter.ToUInt16(bytes,20) != 1 || BitConverter.ToUInt16(bytes,34) != 16 ||
                            BitConverter.ToInt32(bytes,36) != 0x61746164) return;
                        for (int i = 44; i + 1 < bytes.Length; i += 2)
                        {
                            short v = (short)(BitConverter.ToInt16(bytes, i) / 3);
                            bytes[i] = (byte)(v & 255); bytes[i+1] = (byte)((v >> 8) & 255);
                        }
                        eyeChime = new SoundPlayer(new MemoryStream(bytes, false));
                        eyeChime.Load();
                    }
                }
                eyeChime.Play();
            }
            catch (Exception) { }
        }
        SoundPlayer eyeChime;

        void DisplayEyes()
        {
            if(MeetingQuiet){CloseEyeCard();return;}
            SyncMovementHold();
            if (eyes.Phase == EyeRestPhase.Offered || (eyes.Running && !eyeInline))
            {
                if (eyeCard == null) CreateEyeCard();
                PaintEyeCard();
            }
            else CloseEyeCard();
            UpdateEyeHost();
            if (refreshEyeSettings != null) refreshEyeSettings();
        }

        static IntPtr EyeMouse(IntPtr hwnd, int message, IntPtr wp, IntPtr lp, ref bool handled)
        {
            // WM_MOUSEACTIVATE / MA_NOACTIVATE. Clicking an invitation leaves the editor's caret alone.
            if (message == 0x21) { handled = true; return new IntPtr(3); }
            return IntPtr.Zero;
        }

        void CreateEyeCard()
        {
            var card = eyeCard = new Window {
                Title = L("森时 · 远眺", "Forestime · Look away"),
                Name = "EyeInvitation", Width = 332, Height = 118, Topmost = true,
                ResizeMode = ResizeMode.NoResize, WindowStyle = WindowStyle.None,
                ShowActivated = false, ShowInTaskbar = false, WindowStartupLocation = WindowStartupLocation.Manual,
                Background = Brushes.Transparent, AllowsTransparency = true, FontFamily = window.FontFamily,
                UseLayoutRounding = true, SnapsToDevicePixels = true
            };
            card.Resources.MergedDictionaries.Add(window.Resources);
            card.SourceInitialized += delegate {
                var source = PresentationSource.FromVisual(card) as HwndSource;
                if (source != null) source.AddHook(EyeMouse);
            };
            var body = new StackPanel();
            var row = new DockPanel();
            var emblem = new Grid { Width = 40, Height = 40, Margin = new Thickness(0, 0, 12, 0) };
            emblem.Children.Add(new Border { Background = Color("#E4EDD9"), CornerRadius = new CornerRadius(20) });
            emblem.Children.Add(new System.Windows.Shapes.Path {
                Data = Geometry.Parse("M 18,30 Q 20,22 27,16 Q 23,22 20,27 Q 31,26 32,11 Q 16,12 18,25 L 17,22 Q 17,16 8,16 Q 8,24 15,24 L 17,29 Z"),
                Fill = Color("#345B45")
            });
            row.Children.Add(emblem);
            var text = new StackPanel();
            eyeTitle = ToolPane.Label("", true);
            eyeTitle.FontSize = 16;
            eyeTitle.Margin = new Thickness(0);
            eyeDetail = ToolPane.Label("", false);
            eyeDetail.Margin = new Thickness(0,3,0,0);
            text.Children.Add(eyeTitle);
            text.Children.Add(eyeDetail);
            row.Children.Add(text);
            body.Children.Add(row);
            eyeActions = new StackPanel { Orientation = Orientation.Horizontal,
                HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0,10,0,0) };
            body.Children.Add(eyeActions);
            var start = EyeButton("EyeStart", L("开始", "Start"), true, delegate { ToggleEyeRest(false); });
            eyeActions.Children.Add(start);
            eyeActions.Children.Add(EyeButton("EyeLater", L("5 分钟后", "In 5 min"), false, delegate {
                eyes.Defer();
                EyeUpdated();
            }));
            eyeActions.Children.Add(EyeButton("EyeSkip", L("跳过本次", "Skip"), false, delegate {
                eyes.Release();
                EyeUpdated();
            }));
            var shell = new Border { Background = Color("#FCFDF9"), BorderBrush = Color("#A7BDA5"),
                BorderThickness = new Thickness(1), Padding = new Thickness(14,12,14,10),
                CornerRadius = new CornerRadius(16), Child = body };
            card.Content = shell;
            card.PreviewKeyDown += delegate(object sender, KeyEventArgs e) {
                if (e.Key != Key.Escape) return;
                e.Handled = true;
                eyes.Release();
                EyeUpdated();
            };
            card.Closed += delegate {
                if (eyeCard != card) return;
                eyeCard = null;
                eyeActions = null;
                eyeTitle = eyeDetail = null;
                eyes.Release();
                EyeUpdated();
            };
            PaintEyeCard();
            if (PresentTool != null) PresentTool(card, true);
            else if (desktopShown) card.Show();
        }

        Button EyeButton(string name, string label, bool primary, Action run)
        {
            var b = new Button { Name = name, Content = label,
                Style = (Style)window.FindResource(primary ? "PrimaryButton" : "SoftButton"),
                Height = 33, MinWidth = 86, FontSize = 12, Margin = new Thickness(4,0,4,0),
                Padding = new Thickness(9, 4, 9, 4) };
            AutomationProperties.SetName(b, label);
            b.Click += delegate { if (eyeCard != null) run(); };
            return b;
        }

        void PaintEyeCard()
        {
            bool run = eyes.Running;
            string title = run ? L("望向远处 · ", "Look away · ") + EyeRemaining() : L("让眼睛歇一会儿", "A moment for your eyes");
            string detail = run ?
                (!eyes.Data.Muted && settings.SoundEnabled ? L("听到轻音就可以回来。", "Listen for a soft chime.") :
                    L("静音中，随时可以结束。", "Silent · end at any time.")) :
                L("看看约 6 米外，放松 " + eyes.Data.Seconds + " 秒。", "Look 20 ft away for " + eyes.Data.Seconds + " seconds.");
            if (eyeTitle.Text != title) eyeTitle.Text = title;
            if (eyeDetail.Text != detail) eyeDetail.Text = detail;
            var start = (Button)eyeActions.Children[0];
            string action = run ? L("结束远眺", "End eye break") : L("开始", "Start");
            if ((string)start.Content != action)
            {
                start.Content = action;
                AutomationProperties.SetName(start,action);
                start.Style = (Style)window.FindResource(run ? "SoftButton" : "PrimaryButton");
                for (int i = 1; i < eyeActions.Children.Count; i++)
                    eyeActions.Children[i].Visibility = run ? Visibility.Collapsed : Visibility.Visible;
            }
            bool follow = mini != null && mini.IsVisible && !miniIdeaOpen && !miniBreakBufferOpen &&
                !Double.IsNaN(mini.Left) && !Double.IsNaN(mini.Top);
            var area = WindowWorkArea(follow ? mini : window);
            var p = EyeAnchor(area, follow ? new Rect(mini.Left,mini.Top,mini.Width,mini.Height) : Rect.Empty,
                eyeCard.Width, eyeCard.Height);
            if (eyeCard.Top != p.Y) eyeCard.Top = p.Y;
            if (eyeCard.Left != p.X) eyeCard.Left = p.X;
        }

        internal static Point EyeAnchor(Rect area, Rect anchor, double width, double height)
        {
            double x = area.Right - width - 14, y = area.Bottom - height - 14;
            if (!anchor.IsEmpty)
            {
                x = anchor.Left + (anchor.Width - width) / 2;
                y = anchor.Top - height - 6;
                if (y < area.Top) y = anchor.Bottom + 6;
            }
            return new Point(Math.Max(area.Left, Math.Min(x, area.Right - width)),
                             Math.Max(area.Top, Math.Min(y, area.Bottom - height)));
        }

        void CloseEyeCard()
        {
            if (eyeCard == null) return;
            Window old = eyeCard;
            eyeCard = null;
            eyeActions = null;
            eyeTitle = eyeDetail = null;
            old.Close();
        }

        string EyeRemaining()
        {
            return ((eyes.LeftMs + 999) / 1000).ToString() + L(" 秒"," s");
        }

        void AddEyeAction(Panel parent, Window host, bool rest)
        {
            if (eyes == null || !eyes.Data.Enabled || eyes.Quiet) return;
            if (!rest && eyes.Phase != EyeRestPhase.Joined && !eyes.Running) return;
            var b = new Button { Name = "EyeInline", Style = (Style)window.FindResource("SoftButton"),
                Padding = new Thickness(7,2,7,2), FontSize = 12, Margin = new Thickness(2,0,4,0),
                VerticalAlignment = VerticalAlignment.Center };
            b.Click += delegate {
                if (eyeHostAction != b || eyes.Quiet || !eyes.Data.Enabled) return;
                if (rest ? host != breakOverlay : host != reminder && !(host == mini && miniBreakBufferOpen)) return;
                ToggleEyeRest(true);
            };
            if (parent is DockPanel) DockPanel.SetDock(b,Dock.Right);
            parent.Children.Add(b);
            eyeHostAction = b;
            UpdateEyeHost();
            if (host != mini) host.Closed += delegate { if (eyeHostAction == b) eyeHostAction = null; };
        }

        void UpdateEyeHost()
        {
            if (eyeHostAction == null) return;
            var b = eyeHostAction;
            b.Visibility = eyes.Data.Enabled && !eyes.Quiet ? Visibility.Visible : Visibility.Collapsed;
            string value = eyes.Running ? EyeRemaining() : L("远眺", "Look away");
            if ((string)b.Content == value) return;
            b.Content = value;
            b.ToolTip = eyes.Running ? L("结束远眺","End eye break") :
                L("望远 " + eyes.Data.Seconds + " 秒，不改变计时", "Look away for " + eyes.Data.Seconds + " s. Your timer keeps running.");
            AutomationProperties.SetName(b, (string)b.ToolTip);
        }

        void RefreshEyeLanguage()
        {
            if (eyes == null) return;
            UpdateEyeMenu();
            UpdateEyeHost();
            if (eyeCard != null) { CloseEyeCard(); DisplayEyes(); }
        }

        string EyeStatus()
        {
            if (eyeLoadError) return L("无法读取或保存本机设置，请检查资料目录后重新保存。", "Local settings unavailable. Check the data folder and save again.");
            if (eyes.Running) return L("正在远眺 · ", "Looking away · ") + EyeRemaining();
            if (!eyes.Data.Enabled) return L("未启用 · 仍可从托盘主动远眺。", "Off · you can still look away from the tray.");
            if (eyes.Quiet) return eyes.Data.QuietDay != 0 ? L("今天安静，明天恢复。", "Quiet until tomorrow.") :
                L("已安静一小时，到期重新累计。", "Quiet for an hour. Restarts after that.");
            if (eyes.Phase == EyeRestPhase.Joined) return L("这一次并入休息提醒。", "Combined with the upcoming break.");
            if (eyes.Phase == EyeRestPhase.Offered) return L("可以开始远眺了。", "Ready when you are.");
            int left = eyes.Data.DeferredMs > 0 ? eyes.Data.DeferredMs : Math.Max(0, eyes.Data.Interval - eyes.Data.ActiveMs);
            string time = TimeSpan.FromSeconds((left + 999) / 1000).ToString(@"hh\:mm\:ss");
            return L("再累计 " + time + " 提醒", "Next prompt after " + time + " of activity");
        }

        void AddEyeSettingsEntry(ToolPane pane)
        {
            var row = ToolPane.Row(pane.Body);
            var button = pane.Button(row,L("远眺提醒…", "Look-away reminders…"), ShowEyeRestSettings, false);
            button.Name = "OptionEyeRest";
            var caption = ToolPane.Label(L("轻提醒，不暂停工作计时。", "Gentle prompts. Your timer keeps running."), false);
            caption.VerticalAlignment = VerticalAlignment.Center;
            row.Children.Add(caption);
        }

        void ShowEyeRestSettings()
        {
            if (eyeOptions != null) { ShowTool(eyeOptions, false); return; }
            var p = eyes.Data;
            var pane = eyeOptions = new ToolPane(window, L("远眺提醒", "Look-away reminders"), 496, 534);
            var intro = new StackPanel();
            intro.Children.Add(ToolPane.Label(L("把视线交给远处的一棵树", "Rest your gaze on a distant tree"), true));
            intro.Children.Add(ToolPane.Label(L("建议每 20 分钟望向约 6 米外 20 秒。点开始后才倒数，工作计时不会暂停。",
                "Every 20 minutes, look about 20 feet away for 20 seconds. Start when ready. Your work timer keeps running."), false));
            pane.Body.Children.Add(new Border { Child = intro, Padding = new Thickness(12,4,12,6),
                Margin = new Thickness(0,4,0,7), Background = Color("#EEF2E9"), CornerRadius = new CornerRadius(10) });
            var enable = ToolPane.Check(pane.Body, L("启用远眺提醒","Enable look-away reminders"), p.Enabled);
            enable.Name = "EyeEnable";
            var fields = ToolPane.Row(pane.Body);
            var left = new StackPanel { Margin = new Thickness(0,0,16,0) };
            var right = new StackPanel();
            var minutes = pane.Field(left,L("间隔 · 分钟", "Every · minutes"),p.Minutes.ToString(),false);
            var seconds = pane.Field(right,L("远眺 · 秒", "Look away · seconds"),p.Seconds.ToString(),false);
            minutes.Name = "EyeMinutes"; seconds.Name = "EyeSeconds";
            minutes.Width = seconds.Width = 137;
            minutes.MaxLength = seconds.MaxLength = 3;
            fields.Children.Add(left); fields.Children.Add(right);
            var focus = ToolPane.Check(pane.Body, L("仅在计入工时时提醒","Only during recorded work"), !p.AllDay);
            focus.Name = "EyeFocus";
            var scope = ToolPane.Label(L("全天模式也会累计计时外的电脑活动，不会增加工作记录。",
                "All-day mode includes computer activity outside work sessions. It never logs extra work."),false);
            scope.Visibility = p.AllDay ? Visibility.Visible : Visibility.Collapsed;
            focus.Checked += delegate { scope.Visibility = Visibility.Collapsed; };
            focus.Unchecked += delegate { scope.Visibility = Visibility.Visible; };
            pane.Body.Children.Add(scope);
            var soundRow = ToolPane.Row(pane.Body);
            var sound = ToolPane.Check(soundRow, L("开始和结束时轻响","Soft start and end chimes"), !p.Muted);
            sound.Name = "EyeChime"; sound.VerticalAlignment = VerticalAlignment.Center;
            pane.Button(soundRow, L("试听","Preview"), delegate { EyeSound(true); }, false).Name = "EyePreview";
            var full = ToolPane.Check(pane.Body, L("全屏或演示时安静","Quiet during full screen or presentations"),!p.AllowFullScreen);
            full.Name = "EyeFullScreen";
            pane.Body.Children.Add(ToolPane.Label(L("锁屏、睡眠和闲置满 5 分钟后暂停累计。临近休息时合并提醒。轻音遵循计时提示音开关。",
                "Pauses when locked, asleep or idle for 5 minutes. Nearby prompts merge with breaks. Chimes follow the timer sound setting."),false));
            pane.Body.Children.Add(ToolPane.Label(L("仅本机保存。只检查距上次输入的时间和全屏状态，不读取输入内容。",
                "Local only. Checks idle time and full-screen state, never what you type."), false));
            bool editing = false;
            var pauseRow = ToolPane.Row(pane.Body);
            var hour = pane.Button(pauseRow, L("安静一小时","Quiet for 1 hour"), delegate { SetEyeQuiet(1); },false);
            var day = pane.Button(pauseRow, L("今天关闭","Quiet for today"), delegate { SetEyeQuiet(2); },false);
            var resume = pane.Button(pauseRow, L("恢复提醒","Resume"), delegate { SetEyeQuiet(0); },false);
            var save = pane.Button(pane.Actions,L("保存","Save"), delegate
            {
                int m,s;
                if (!Int32.TryParse(minutes.Text, out m) || m < 1 || m > 180)
                {
                    editing = true;
                    pane.Status.Text = L("间隔请填 1 至 180 分钟。","Enter 1 to 180 minutes.");
                    minutes.Focus(); return;
                }
                if (!Int32.TryParse(seconds.Text, out s) || s < 5 || s > 180)
                {
                    editing = true;
                    pane.Status.Text = L("远眺时长请填 5 至 180 秒。","Enter 5 to 180 seconds.");
                    seconds.Focus(); return;
                }
                bool on = enable.IsChecked == true, allDay = focus.IsChecked != true;
                bool reset = !on || !p.Enabled || p.AllDay != allDay || p.Minutes != m;
                var next = new EyeRestPreferences {
                    Enabled = on, AllDay = allDay, Muted = sound.IsChecked != true,
                    AllowFullScreen = full.IsChecked != true, Minutes = m, Seconds = s,
                    ActiveMs = reset ? 0 : p.ActiveMs, DeferredMs = reset ? 0 : p.DeferredMs,
                    QuietUtc = on ? p.QuietUtc : 0, QuietDay = on ? p.QuietDay : 0
                };
                if (!WriteEyes(next)) { editing = true; pane.Status.Text = EyeStatus(); return; }
                if (reset) { eyes.Release(); eyes.Interrupt(); eyeInline = false; }
                p.Enabled = on; p.AllDay = allDay; p.Minutes = m; p.Seconds = s;
                p.Muted = next.Muted; p.AllowFullScreen = next.AllowFullScreen;
                p.QuietUtc = next.QuietUtc; p.QuietDay = next.QuietDay;
                eyeSaved = p.ActiveMs - p.DeferredMs;
                eyes.Changed = false;
                eyeLastSave = EyeRestDevice.Elapsed;
                editing = false;
                EyeUpdated();
                TickEyes(DateTime.UtcNow, true);
                pane.View.Close();
            }, true);
            save.Name = "EyeSave"; save.IsDefault = true;
            var now = pane.Button(pane.Actions,L("立即远眺", "Look away now"),delegate { ToggleEyeRest(false); },false);
            now.Name = "EyeBegin";
            now.ToolTip = L("按已保存的时长开始", "Uses the saved duration");
            var close = pane.Button(pane.Actions,L("关闭","Close"),delegate { pane.View.Close(); },false);
            close.IsCancel = true;
            refreshEyeSettings = delegate {
                if (!editing) pane.Status.Text = EyeStatus();
                hour.Visibility = day.Visibility = p.Enabled && !eyes.Quiet ? Visibility.Visible : Visibility.Collapsed;
                resume.Visibility = eyes.Quiet ? Visibility.Visible : Visibility.Collapsed;
                now.Content = eyes.Running ? L("结束远眺", "End eye break") : L("立即远眺","Look away now");
            };
            minutes.TextChanged += delegate { editing = false; refreshEyeSettings(); };
            seconds.TextChanged += delegate { editing = false; refreshEyeSettings(); };
            pane.View.Closed += delegate { eyeOptions = null; refreshEyeSettings = null; };
            refreshEyeSettings();
            ShowTool(pane,false);
        }
    }
}
