// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Documents;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Effects;
using System.Windows.Shapes;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        internal const int AutoBreakBufferSeconds = 30;
        static readonly int[] AutoBreakMinuteChoices = { 1, 5, 10, 15 };
        static readonly int[] LongBreakMinuteChoices = { 15, 20, 25, 30 };
        static readonly int[] LongBreakIntervalChoices = { 0, 2, 3, 4 };
        static readonly int[] LongBreakMinFocusChoices = { 10, 15, 20, 25 };
        static readonly int[] BreakDelayMinuteChoices = { 5, 10, 15 };
        static readonly int[] BreakDelayLimitChoices = { 3, 2, 1, -1 };
        static readonly int[] PauseRemindMinuteChoices = { -1, 5, 10, 15, 20 };

        internal Action<Window, bool> PresentBreakOverlay { get; set; }

        DateTime? autoBreakDueUtc;
        Window autoBreakPopup;
        TextBlock autoBreakBannerText;
        Button autoBreakCancelButton, autoBreakNowButton;
        bool autoBreakPendingBuild;
        double pausedBufferSeconds;
        Border fullBufferFill;

        bool miniBreakBufferOpen;
        TextBlock miniBreakHeadline, miniBreakSubtext;
        Border miniBreakProgressTrack, miniBreakProgressFill;

        Window breakOverlay, breakPauseBar;
        ToolPane breakOptionsPane;
        bool breakOverlayDismissedForSession, breakPauseBarHidden, breakPauseReminded;
        TextBlock breakOverlayTime, breakOverlayCaption, breakOverlayDue, breakOverlayMeta;
        Path breakOverlayArc;
        int breakOverlayArcStep = -2;
        Button breakOverlayIdeas, breakOverlayResult;
        Action breakOverlayRelayout;
        double breakOverlayBaseHeight;

        Border breakPauseShell;
        TextBlock breakPauseTitle, breakPauseDetail;
        Button breakPauseSnooze, breakPauseEnd;

        bool BreakRestEditorOpen { get { return breakOverlay != null && restEditorHost == breakOverlay; } }

        bool IsLongBreakPlanned() { return settings.IsLongBreakDue; }
        int PlannedBreakMinutes() { return settings.PlannedBreakMinutes; }
        string PlannedBreakLabel() { return IsLongBreakPlanned() ? "长休息" : "休息"; }
        bool CanDelayBreak() { return settings.CanDelayBreak; }

        string BreakDelayCountTag()
        {
            if (settings.BreakDelayCount <= 0) return "";
            int max = settings.EffectiveBreakDelayMaxCount;
            return max > 0 ? settings.BreakDelayCount + "/" + max : settings.BreakDelayCount + " 次";
        }

        string BreakDelayButtonText(int minutes)
        {
            int max = settings.EffectiveBreakDelayMaxCount;
            if (!CanDelayBreak()) return "已达延时上限（" + settings.BreakDelayCount + "/" + max + "）";
            if (settings.BreakDelayCount <= 0) return minutes + " 分钟后再休";
            return max > 0
                ? minutes + " 分钟后再休（已延 " + settings.BreakDelayCount + "/" + max + "）"
                : minutes + " 分钟后再休（已延 " + settings.BreakDelayCount + " 次）";
        }

        string BreakDelayNoticeText()
        {
            if (settings.BreakDelayCount <= 0) return "";
            int max = settings.EffectiveBreakDelayMaxCount;
            string summary = "本轮休息已延后 " + settings.BreakDelayCount + " 次（共 " + settings.BreakDelayTotalMinutes + " 分钟）";
            if (!CanDelayBreak()) return summary + "，已达上限，先歇一会儿吧";
            if (max > 0) return summary + "，还可延 " + settings.RemainingBreakDelays + " 次";
            return summary;
        }

        int[] BreakDurationChoicesForPicker(int primaryMinutes)
        {
            var list = new System.Collections.Generic.List<int>(AutoBreakMinuteChoices);
            int longMin = settings.EffectiveLongBreakMinutes;
            if (!list.Contains(longMin)) list.Add(longMin);
            int shortMin = settings.EffectiveAutoBreakMinutes;
            if (!list.Contains(shortMin)) list.Add(shortMin);
            list.Sort();
            list.Remove(primaryMinutes);
            if (list.Count <= 4) return list.ToArray();
            var trimmed = new System.Collections.Generic.List<int>();
            if (list.Contains(1)) trimmed.Add(1);
            if (shortMin != primaryMinutes && !trimmed.Contains(shortMin)) trimmed.Add(shortMin);
            if (longMin != primaryMinutes && !trimmed.Contains(longMin)) trimmed.Add(longMin);
            foreach (int value in list)
            {
                if (trimmed.Count >= 4) break;
                if (!trimmed.Contains(value)) trimmed.Add(value);
            }
            trimmed.Sort();
            return trimmed.ToArray();
        }

        bool ShouldAutoStartBreak(bool offerBreak)
        {
            return offerBreak && settings.AutoBreak && !settings.DisableAutoStartBreak;
        }

        bool CanBufferInMiniWidget()
        {
            return settings.MiniWidgetVisible && !miniIdeaOpen && !MiniRestEditorOpen;
        }

        void ArmAutoBreakBuffer(Window popup, DateTime utcNow)
        {
            if (!autoBreakPendingBuild || popup == null) return;
            pausedBufferSeconds = AutoBreakBufferSeconds;
            autoBreakPendingBuild = false;
            autoBreakPopup = popup;
            autoBreakDueUtc = utcNow.AddSeconds(AutoBreakBufferSeconds);
            UpdateAutoBreakBanner(utcNow);
        }

        void CancelAutoBreakBuffer(string statusMessage = null)
        {
            autoBreakPendingBuild = false;
            bool hadBuffer = autoBreakDueUtc.HasValue;
            if (hadBuffer && statusMessage != null)
                pausedBufferSeconds = Math.Max(1, Math.Min(AutoBreakBufferSeconds, (autoBreakDueUtc.Value - DateTime.UtcNow).TotalSeconds));
            autoBreakDueUtc = null;
            if (miniBreakBufferOpen) CloseMiniBreakBuffer();
            if (statusMessage != null && autoBreakBannerText != null && autoBreakPopup != null && autoBreakPopup == reminder)
            {
                autoBreakBannerText.Text = statusMessage;
                if (autoBreakCancelButton != null) autoBreakCancelButton.Visibility = Visibility.Collapsed;
                if (autoBreakNowButton != null) autoBreakNowButton.Visibility = Visibility.Visible;
            }
            if (statusMessage == null)
            {
                autoBreakPopup = null;
                autoBreakBannerText = null;
                autoBreakCancelButton = null;
                autoBreakNowButton = null;
                fullBufferFill = null;
            }
        }

        void OpenMiniBreakBuffer(DateTime utcNow)
        {
            if (!CanBufferInMiniWidget()) return;
            EnsureMiniWidget();
            if (desktopShown && !mini.IsVisible) ShowMiniWidget();
            if (Double.IsNaN(mini.Left) || Double.IsNaN(mini.Top)) PlaceMiniWidget();
            if (miniBreakBufferOpen) CloseMiniBreakBuffer();

            miniCompactPosition = new Point(mini.Left, mini.Top);
            miniBreakBufferOpen = true;
            autoBreakPopup = null;
            autoBreakDueUtc = utcNow.AddSeconds(AutoBreakBufferSeconds);

            var body = new StackPanel();
            var topRow = new DockPanel();
            var rightTools = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            var moreBtn = new Button
            {
                Name = "MiniBreakMore",
                Content = "更多与补记",
                Style = (Style)window.FindResource("HistoryAction"),
                Padding = new Thickness(6, 1, 6, 1),
                ToolTip = "暂停自动休息，打开完整提醒与任务补记"
            };
            moreBtn.Click += delegate
            {
                if (!miniBreakBufferOpen) return;
                if (settings.PendingReminder && engine.State == RunState.Completed && reminder == null)
                    ExpandBreakReminder(settings.PendingBreakOffer);
            };
            var closeBtn = new Button
            {
                Name = "MiniBreakCancel",
                Content = "×",
                Style = (Style)window.FindResource("HistoryAction"),
                Padding = new Thickness(6, 0, 6, 0),
                FontSize = 14,
                Margin = new Thickness(2, 0, 0, 0),
                ToolTip = "取消本次自动休息"
            };
            closeBtn.Click += delegate { Acknowledge(); };
            rightTools.Children.Add(moreBtn);
            rightTools.Children.Add(closeBtn);
            DockPanel.SetDock(rightTools, Dock.Right);
            topRow.Children.Add(rightTools);

            miniBreakHeadline = new TextBlock
            {
                Name = "MiniBreakHeadline",
                Text = AutoBreakBufferSeconds + " 秒后自动" + PlannedBreakLabel() + " · " + PlannedBreakMinutes() + " 分钟",
                FontSize = 13,
                FontWeight = FontWeights.SemiBold,
                Foreground = Color("#345B45"),
                VerticalAlignment = VerticalAlignment.Center
            };
            topRow.Children.Add(miniBreakHeadline);
            body.Children.Add(topRow);

            string subtext = settings.BreakDelayCount > 0
                ? ("已延后 " + settings.BreakDelayCount + " 次（共 " + settings.BreakDelayTotalMinutes + " 分钟），" +
                    (CanDelayBreak()
                        ? (settings.EffectiveBreakDelayMaxCount > 0 ? "还可延 " + settings.RemainingBreakDelays + " 次" : "注意按时休息")
                        : "先歇一会儿吧"))
                : IsLongBreakPlanned()
                    ? "已完成 " + settings.EffectiveLongBreakInterval + " 轮专注 · " + ReminderText(engine.Task)
                    : ReminderText(engine.Task);
            miniBreakSubtext = new TextBlock
            {
                Name = "MiniBreakSubtext",
                Text = subtext,
                ToolTip = ReminderText(engine.Task),
                FontSize = 12,
                Foreground = Color(settings.BreakDelayCount > 0 ? (CanDelayBreak() ? "#7A6434" : "#8D5333") : "#5D745E"),
                TextTrimming = TextTrimming.CharacterEllipsis,
                Margin = new Thickness(0, 4, 0, 7)
            };
            var subrow = new DockPanel();
            AddEyeAction(subrow, mini, false);
            subrow.Children.Add(miniBreakSubtext);
            body.Children.Add(subrow);

            miniBreakProgressFill = new Border
            {
                Background = Color("#739668"),
                CornerRadius = new CornerRadius(2),
                Height = 4,
                HorizontalAlignment = HorizontalAlignment.Left,
                Width = 286
            };
            miniBreakProgressTrack = new Border
            {
                Background = Color("#E3ECDC"),
                CornerRadius = new CornerRadius(2),
                Height = 4,
                Margin = new Thickness(0, 0, 0, 10),
                Child = miniBreakProgressFill
            };
            body.Children.Add(miniBreakProgressTrack);

            var actions = new StackPanel { Orientation = Orientation.Horizontal };
            var startNow = new Button
            {
                Name = "MiniBreakStartNow",
                Content = IsLongBreakPlanned() ? "立即长休" : "立即休息",
                Style = (Style)window.FindResource("PrimaryButton"),
                Padding = new Thickness(11, 5, 11, 5),
                FontSize = 12,
                Margin = new Thickness(0, 0, 6, 0)
            };
            startNow.Click += delegate { BeginBreakSession(PlannedBreakMinutes(), IsLongBreakPlanned()); };
            actions.Children.Add(startNow);

            if (CanDelayBreak())
            {
                string delayHint = settings.BreakDelayCount > 0 ? "（" + BreakDelayNoticeText() + "）" : "";
                foreach (int delayMin in BreakDelayMinuteChoices)
                {
                    int pick = delayMin;
                    var delayBtn = new Button
                    {
                        Name = "MiniBreakDelay" + pick,
                        Content = pick + " 分钟后",
                        Style = (Style)window.FindResource("SoftButton"),
                        Padding = new Thickness(6, 5, 6, 5),
                        FontSize = 12,
                        Margin = new Thickness(0, 0, 5, 0),
                        ToolTip = "先倒计时 " + pick + " 分钟，结束后再缓冲进入休息" + delayHint
                    };
                    delayBtn.Click += delegate { DelayBreak(pick); };
                    actions.Children.Add(delayBtn);
                }
            }
            else
            {
                actions.Children.Add(new TextBlock
                {
                    Name = "MiniBreakDelayLimit",
                    Text = "已达延时上限（" + settings.BreakDelayCount + "/" + settings.EffectiveBreakDelayMaxCount + "）",
                    FontSize = 11.5,
                    FontWeight = FontWeights.SemiBold,
                    Foreground = Color("#8D5333"),
                    VerticalAlignment = VerticalAlignment.Center,
                    Margin = new Thickness(2, 0, 0, 0)
                });
            }
            body.Children.Add(actions);

            var card = new Border
            {
                Background = Color("#F7F9F1"),
                BorderBrush = Color("#BDD0AE"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(15),
                Padding = new Thickness(14, 10, 12, 11),
                Child = body
            };
            card.MouseLeftButtonDown += delegate(object s, MouseButtonEventArgs e)
            {
                if (FindAncestor<Button>(e.OriginalSource as DependencyObject) == null)
                    try { mini.DragMove(); } catch (InvalidOperationException) { }
            };
            var slot = M<ContentControl>("MiniBreakCard");
            slot.Content = card;
            slot.Visibility = Visibility.Visible;
            M<Viewbox>("MiniScale").Visibility = Visibility.Collapsed;

            Rect area = WindowWorkArea(mini);
            mini.Width = Math.Min(342, area.Width);
            mini.Height = Math.Min(126, area.Height);
            if (!Double.IsNaN(mini.Left)) mini.Left = Math.Max(area.Left, Math.Min(mini.Left, area.Right - mini.Width));
            if (!Double.IsNaN(mini.Top)) mini.Top = Math.Max(area.Top, Math.Min(mini.Top, area.Bottom - mini.Height));
            UpdateMiniBreakBuffer(utcNow);
        }

        void CloseMiniBreakBuffer()
        {
            if (!miniBreakBufferOpen) return;
            miniBreakBufferOpen = false;
            miniBreakHeadline = null;
            miniBreakSubtext = null;
            miniBreakProgressTrack = null;
            miniBreakProgressFill = null;
            if (mini == null) return;
            var slot = M<ContentControl>("MiniBreakCard");
            if (eyeHostAction != null && Window.GetWindow(eyeHostAction) == mini) eyeHostAction = null;
            slot.Visibility = Visibility.Collapsed;
            slot.Content = null;
            M<Viewbox>("MiniScale").Visibility = Visibility.Visible;
            mini.Left = miniCompactPosition.X;
            mini.Top = miniCompactPosition.Y;
            ApplyMiniAppearance();
            SetMiniHover(mini.IsMouseOver);
        }

        void UpdateMiniBreakBuffer(DateTime now)
        {
            if (!miniBreakBufferOpen || !autoBreakDueUtc.HasValue) return;
            double remainingMs = Math.Max(0, (autoBreakDueUtc.Value - now).TotalMilliseconds);
            int seconds = Math.Max(1, (int)Math.Ceiling(remainingMs / 1000.0));
            string headline = seconds + " 秒后自动" + PlannedBreakLabel() + " · " + PlannedBreakMinutes() + " 分钟";
            if (miniBreakHeadline != null && miniBreakHeadline.Text != headline) miniBreakHeadline.Text = headline;
            if (miniBreakProgressFill != null)
            {
                double trackWidth = miniBreakProgressTrack != null && miniBreakProgressTrack.ActualWidth > 10
                    ? miniBreakProgressTrack.ActualWidth : 296;
                double ratio = Math.Max(0, Math.Min(1, remainingMs / (AutoBreakBufferSeconds * 1000.0)));
                miniBreakProgressFill.Width = Math.Round(trackWidth * ratio, 1);
            }
        }

        void PauseAutoBreakForEditing()
        {
            if (autoBreakDueUtc.HasValue)
                CancelAutoBreakBuffer("已暂停自动休息");
        }

        Border CreateAutoBreakBanner(Window popup, bool compact)
        {
            int minutes = PlannedBreakMinutes();
            string restLabel = PlannedBreakLabel();
            var row = new DockPanel();
            var cancel = new Button
            {
                Name = "CancelAutoBreak",
                Content = compact ? "取消自动" : "暂停倒数",
                Style = (Style)window.FindResource("HistoryAction"),
                Padding = compact ? new Thickness(6, 1, 6, 1) : new Thickness(8, 2, 8, 2),
                Margin = new Thickness(6, 0, 0, 0),
                ToolTip = "暂停本次自动休息，可手动选择时长"
            };
            cancel.Click += delegate { if (popup == reminder) CancelAutoBreakBuffer("已暂停自动休息"); };
            var startNow = new Button
            {
                Name = "StartAutoBreakNow",
                Content = compact ? (IsLongBreakPlanned() ? "立即长休" : "立即休息") : "恢复倒数",
                Style = (Style)window.FindResource("HistoryAction"),
                Padding = compact ? new Thickness(6, 1, 6, 1) : new Thickness(8, 2, 8, 2),
                Margin = new Thickness(6, 0, 0, 0),
                Visibility = Visibility.Collapsed
            };
            startNow.Click += delegate
            {
                if (popup != reminder || !settings.PendingBreakOffer || engine.IsBreak || engine.State != RunState.Completed) return;
                if (compact) { BeginBreakSession(PlannedBreakMinutes(), IsLongBreakPlanned()); return; }
                cancel.Visibility = Visibility.Visible; startNow.Visibility = Visibility.Collapsed;
                autoBreakDueUtc = DateTime.UtcNow.AddSeconds(Math.Max(1, pausedBufferSeconds));
                UpdateAutoBreakBanner(DateTime.UtcNow);
            };
            DockPanel.SetDock(cancel, Dock.Right);
            DockPanel.SetDock(startNow, Dock.Right);
            row.Children.Add(cancel);
            row.Children.Add(startNow);
            var text = new TextBlock
            {
                Name = "AutoBreakBannerText",
                Text = compact
                    ? AutoBreakBufferSeconds + " 秒后自动" + restLabel + " " + minutes + " 分钟"
                    : AutoBreakBufferSeconds + " 秒后自动开始" + restLabel + "（" + minutes + " 分钟）",
                FontSize = compact ? 11 : 12,
                FontWeight = FontWeights.SemiBold,
                Foreground = Color("#3A6148"),
                VerticalAlignment = VerticalAlignment.Center,
                TextWrapping = TextWrapping.Wrap
            };
            row.Children.Add(text);
            autoBreakPopup = popup;
            autoBreakBannerText = text;
            autoBreakCancelButton = cancel;
            autoBreakNowButton = startNow;
            UIElement content = row;
            if (!compact)
            {
                var stack = new StackPanel();
                stack.Children.Add(row);
                fullBufferFill = new Border { Height = 4, Background = Color("#70986A"), CornerRadius = new CornerRadius(2),
                    RenderTransform = new ScaleTransform(1, 1) };
                stack.Children.Add(new Border { Height = 4, CornerRadius = new CornerRadius(2), Background = Color("#DFE9D9"),
                    Margin = new Thickness(0,5,0,0), Child = fullBufferFill });
                return new Border { Child = stack, Margin = new Thickness(0, 0, 0, 13) };
            }
            if (compact)
            {
                var stack = new StackPanel();
                stack.Children.Add(row);
                if (CanDelayBreak())
                {
                    var delayRow = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 3, 0, 0) };
                    delayRow.Children.Add(new TextBlock
                    {
                        Text = settings.BreakDelayCount > 0 ? "已延 " + BreakDelayCountTag() + "：" : "延时再休：",
                        FontSize = 11,
                        Foreground = Color(settings.BreakDelayCount > 0 ? "#7A6434" : "#5A755E"),
                        VerticalAlignment = VerticalAlignment.Center
                    });
                    string delayHint = settings.BreakDelayCount > 0 ? "（" + BreakDelayNoticeText() + "）" : "";
                    foreach (int delayMin in BreakDelayMinuteChoices)
                    {
                        int pick = delayMin;
                        var delayBtn = new Button
                        {
                            Name = "CornerDelay" + pick,
                            Content = pick + " 分钟后",
                            Style = (Style)window.FindResource("HistoryAction"),
                            Padding = new Thickness(6, 1, 6, 1),
                            Margin = new Thickness(2, 0, 0, 0),
                            ToolTip = "先倒计时 " + pick + " 分钟，结束后再进入休息" + delayHint
                        };
                        delayBtn.Click += delegate { DelayBreak(pick); };
                        delayRow.Children.Add(delayBtn);
                    }
                    stack.Children.Add(delayRow);
                }
                else
                {
                    stack.Children.Add(new TextBlock
                    {
                        Name = "CornerDelayLimit",
                        Text = BreakDelayNoticeText(),
                        FontSize = 11,
                        FontWeight = FontWeights.SemiBold,
                        Foreground = Color("#8D5333"),
                        TextWrapping = TextWrapping.Wrap,
                        Margin = new Thickness(0, 4, 0, 0)
                    });
                }
                content = stack;
            }
            return new Border
            {
                Background = Color("#E8F0E1"),
                BorderBrush = Color("#CAD9BC"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(compact ? 9 : 11),
                Padding = compact ? new Thickness(9, 5, 6, 5) : new Thickness(12, 6, 8, 6),
                Margin = compact ? new Thickness(0, 6, 0, 0) : new Thickness(0, 0, 0, 10),
                Child = content
            };
        }

        void UpdateAutoBreakBanner(DateTime now)
        {
            if (!autoBreakDueUtc.HasValue || autoBreakBannerText == null) return;
            int seconds = Math.Max(1, (int)Math.Ceiling((autoBreakDueUtc.Value - now).TotalMilliseconds / 1000.0));
            int minutes = PlannedBreakMinutes();
            bool compact = autoBreakPopup != null && !autoBreakPopup.ShowInTaskbar;
            if (!compact && fullBufferFill != null)
                ((ScaleTransform)fullBufferFill.RenderTransform).ScaleX = Math.Max(0, Math.Min(1, (autoBreakDueUtc.Value - now).TotalSeconds / AutoBreakBufferSeconds));
            string caption = seconds + " 秒后自动" + PlannedBreakLabel() + " " + minutes + " 分钟";
            if (autoBreakBannerText.Text != caption) autoBreakBannerText.Text = caption;
        }

        void TickAutoBreak(DateTime now)
        {
            if(MeetingQuiet)return;
            if (!autoBreakDueUtc.HasValue) return;
            if (miniBreakBufferOpen)
            {
                if (!settings.PendingReminder || !settings.PendingBreakOffer || engine.State != RunState.Completed || engine.IsBreak)
                {
                    CancelAutoBreakBuffer();
                    return;
                }
                if (now >= autoBreakDueUtc.Value)
                {
                    autoBreakDueUtc = null;
                    CloseMiniBreakBuffer();
                    BeginBreakSession(PlannedBreakMinutes(), IsLongBreakPlanned());
                    return;
                }
                UpdateMiniBreakBuffer(now);
                return;
            }
            if (reminder == null || reminder != autoBreakPopup || !settings.PendingReminder || !settings.PendingBreakOffer ||
                engine.State != RunState.Completed || engine.IsBreak)
            {
                CancelAutoBreakBuffer();
                return;
            }
            if (now >= autoBreakDueUtc.Value)
            {
                autoBreakDueUtc = null;
                autoBreakPopup = null;
                BeginBreakSession(PlannedBreakMinutes(), IsLongBreakPlanned());
                return;
            }
            UpdateAutoBreakBanner(now);
        }

        void CenterWindowInWorkArea(Window target)
        {
            Rect area = WindowWorkArea(window);
            target.Left = area.Left + Math.Max(0, (area.Width - target.Width) / 2);
            target.Top = area.Top + Math.Max(0, (area.Height - target.Height) / 2);
        }

        void SyncBreakWindows()
        {
            if (exiting || disposed) return;
            if(TrainingOpen && TrainingReady())return;
            if (walk != null && walk.InBreak && (!engine.IsBreak || !engine.IsActive)) CloseWalk();
            if (WalkingOnBreak)
            {
                if (!BreakRestEditorOpen) CloseBreakOverlay();
                if (engine.State != RunState.Paused || !breakPauseReminded) CloseBreakPauseBar();
                return;
            }
            if (engine.IsBreak && engine.State == RunState.Running)
            {
                CloseBreakPauseBar();
                if (!settings.DisableCenterBreak && !breakOverlayDismissedForSession)
                    ShowBreakOverlay(false);
                else if (settings.DisableCenterBreak && breakOverlay != null && !BreakRestEditorOpen)
                    CloseBreakOverlay();
                else if (breakOverlay != null)
                    UpdateBreakOverlay(DateTime.UtcNow);
                return;
            }
            if (engine.IsBreak && engine.State == RunState.Paused)
            {
                if (!BreakRestEditorOpen) CloseBreakOverlay();
                if (!breakPauseBarHidden) ShowBreakPauseBar(breakPauseReminded);
                else if (breakPauseBar != null) UpdateBreakPauseBar(DateTime.UtcNow);
                return;
            }
            if (!BreakRestEditorOpen) CloseBreakOverlay();
            CloseBreakPauseBar();
            coachHost.EndRestSession();
            breakOverlayDismissedForSession = false;
            breakPauseBarHidden = false;
            breakPauseReminded = false;
            settings.BreakPauseRemindAtTicks = 0;
            settings.ClearBreakPauseSnooze();
        }

        void ShowBreakOverlay(bool force)
        {
            if(MeetingQuiet&&!force)return;
            if (!engine.IsBreak || engine.State != RunState.Running) return;
            if (WalkingOnBreak)
            {
                if (!force) return;
                CloseWalk();
            }
            if (!force && (settings.DisableCenterBreak || breakOverlayDismissedForSession)) return;
            if (force) breakOverlayDismissedForSession = false;
            CloseBreakPauseBar();
            bool fresh = breakOverlay == null;
            if (fresh) breakOverlay = BuildBreakOverlay();
            UpdateBreakOverlay(DateTime.UtcNow);
            if (PresentBreakOverlay != null)
            {
                if (fresh || force) CenterWindowInWorkArea(breakOverlay);
                PresentBreakOverlay(breakOverlay, false);
                return;
            }
            if (!desktopShown) return;
            if (!breakOverlay.IsVisible)
            {
                breakOverlay.ShowActivated = false;
                CenterWindowInWorkArea(breakOverlay);
                breakOverlay.Show();
            }
            else if (force)
            {
                CenterWindowInWorkArea(breakOverlay);
                breakOverlay.Topmost = true;
            }
        }

        void HideBreakOverlayForSession()
        {
            breakOverlayDismissedForSession = true;
            CloseBreakOverlay();
            Feedback("已收起中央休息框，休息倒计时仍在继续。", false);
            UpdateView();
        }

        void CloseBreakOverlay()
        {
            if (breakOverlay == null) return;
            if (BreakRestEditorOpen && dismissRestEditor != null) dismissRestEditor();
            Window old = breakOverlay;
            breakOverlay = null;
            breakOverlayTime = null;
            breakOverlayCaption = null;
            breakOverlayDue = null;
            breakOverlayMeta = null;
            breakOverlayArc = null;
            breakOverlayArcStep = -2;
            breakOverlayIdeas = null;
            breakOverlayResult = null;
            breakOverlayRelayout = null;
            old.Close();
        }

        static readonly string[] LongBreakTips = {
            "远眺 6 米外的窗外 20 秒，让眼睛彻底松开。",
            "起身倒一杯温水，轻轻转动手腕与肩颈。",
            "慢慢吸气四秒、轻缓呼气六秒，做三次深呼吸。",
            "离开屏幕走动几步，感受阳光或窗外的风。",
            "闭上双眼停留半分钟，给大脑留一段空白。",
            "点右上角「漫步」，可以去湖边打个水漂或逗逗橘猫。",
            "这一轮专注已经落袋，不必急着想下一件事。",
            "伸一个大大的懒腰，让紧绷的肩背彻底松弛下来。"
        };

        System.Collections.Generic.List<Tuple<string, string>> BuildForestSlips()
        {
            var list = new System.Collections.Generic.List<Tuple<string, string>>();
            foreach (string tip in LongBreakTips) list.Add(Tuple.Create("长休放松小签", tip));
            if (mottoPlayback != null)
            {
                foreach (string m in mottoPlayback.Pages.Where(s => !String.IsNullOrWhiteSpace(s)).Take(6))
                {
                    string clean = m.Replace("\r\n", " · ").Replace("\n", " · ").Trim();
                    if (clean.Length > 48) clean = clean.Substring(0, 47) + "…";
                    list.Add(Tuple.Create("座右铭回响", clean));
                }
            }
            if (!diaryBroken && diary != null && diary.Entries != null)
            {
                int added = 0;
                foreach (var pair in diary.Entries.OrderByDescending(p => p.Key, StringComparer.Ordinal))
                {
                    if (pair.Value == null || String.IsNullOrWhiteSpace(pair.Value.Best)) continue;
                    string text = pair.Value.Best.Replace("\r\n", " ").Replace("\n", " ").Trim();
                    if (text.Length > 44) text = text.Substring(0, 43) + "…";
                    list.Add(Tuple.Create("三行日志 · " + pair.Key, "曾记录的感恩：" + text));
                    if (++added >= 4) break;
                }
            }
            return list;
        }

        Window BuildBreakOverlay()
        {
            var popup = new Window
            {
                Title = "森时 · 休息中",
                Width = 480,
                Height = 464,
                ResizeMode = ResizeMode.NoResize,
                WindowStyle = WindowStyle.None,
                AllowsTransparency = true,
                Background = Brushes.Transparent,
                Topmost = true,
                ShowActivated = false,
                ShowInTaskbar = false,
                WindowStartupLocation = WindowStartupLocation.Manual,
                FontFamily = new FontFamily("Microsoft YaHei UI"),
                Foreground = Color("#29473D"),
                Icon = window.Icon
            };
            popup.Resources.MergedDictionaries.Add(window.Resources);

            var content = new Grid();
            content.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            content.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            content.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            content.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            content.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });

            // Top bar
            var header = new DockPanel();
            var rightTools = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            var optButton = new Button
            {
                Name = "BreakOverlaySettings",
                Content = "⚙",
                Style = (Style)window.FindResource("HistoryAction"),
                FontSize = 13,
                Padding = new Thickness(7, 2, 7, 2),
                ToolTip = "休息设置"
            };
            System.Windows.Automation.AutomationProperties.SetName(optButton, "休息设置");
            optButton.Click += delegate { OpenBreakOptions(); };
            var hideButton = new Button
            {
                Name = "HideBreakOverlay",
                Content = "收起",
                Style = (Style)window.FindResource("HistoryAction"),
                Margin = new Thickness(4, 0, 0, 0),
                ToolTip = "收起中央休息框，休息仍在后台继续"
            };
            hideButton.Click += delegate { HideBreakOverlayForSession(); };
            var woods = new Button {
                Name = "OverlayWalk", Content = "漫步", Style = (Style)window.FindResource("HistoryAction"),
                Padding = new Thickness(7, 2, 7, 2), ToolTip = "到三维林地休息，倒计时继续"
            };
            woods.Click += delegate { OpenWalk(false); };
            var flags = settings.EnsureProjectBook().Flags ?? new ProjectFeatureFlags();
            if (flags.CoachEnabled)
            {
                var coachBtn = new Button {
                    Name = "OverlayCoach", Content = coachHost.TrainingEnabled ? "锻炼 · 跟练" : "林间小憩", Style = (Style)window.FindResource("HistoryAction"),
                    Padding = new Thickness(7, 2, 7, 2), Margin = new Thickness(0, 0, 2, 0),
                    ToolTip = coachHost.TrainingEnabled ? "选择实验跟练或安静计时，休息倒计时照常继续" : "查看休息提示或大字倒计时，跟练示范仍待复核"
                };
                string plannedMove=PendingMovementTitle();
                if(plannedMove.Length>0){
                    coachBtn.Content=L("已选跟练","Picked");
                    coachBtn.ToolTip=plannedMove+L(" · 点开再确认"," · Review before starting");
                }
                coachBtn.Click += delegate { OpenCoachRest(true); };
                rightTools.Children.Add(coachBtn);
            }
            rightTools.Children.Add(woods);
            AddEyeAction(rightTools, popup, true);
            rightTools.Children.Add(optButton);
            rightTools.Children.Add(hideButton);
            DockPanel.SetDock(rightTools, Dock.Right);
            header.Children.Add(rightTools);

            var leftInfo = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
            var badge = new Border
            {
                Background = Color("#E4EDD9"),
                CornerRadius = new CornerRadius(11),
                Padding = new Thickness(11, 4, 11, 4)
            };
            badge.Child = new TextBlock { Name = "BreakOverlayBadge", Text = engine.IsLongBreak ? "长休息中" : "休息中", Foreground = Color("#486949"), FontSize = 11, FontWeight = FontWeights.SemiBold };
            leftInfo.Children.Add(badge);
            breakOverlayMeta = new TextBlock
            {
                Name = "BreakOverlayMeta",
                Foreground = Color("#6E826D"),
                FontSize = 11,
                Margin = new Thickness(8, 0, 0, 0),
                VerticalAlignment = VerticalAlignment.Center,
                TextTrimming = TextTrimming.CharacterEllipsis,
                MaxWidth = 155
            };
            leftInfo.Children.Add(breakOverlayMeta);
            header.Children.Add(leftInfo);
            Grid.SetRow(header, 0);
            content.Children.Add(header);

            // Center dial and message
            var hero = new StackPanel { Margin = new Thickness(0, 12, 0, 0), HorizontalAlignment = HorizontalAlignment.Center };
            var dial = new Grid { Width = 148, Height = 148 };
            var disk = new Ellipse { Width = 124, Height = 124 };
            disk.SetResourceReference(Shape.FillProperty, "FT.Soft");
            dial.Children.Add(disk);
            dial.Children.Add(new Ellipse { Width = 136, Height = 136, Stroke = Color("#E4ECE0"), StrokeThickness = 7 });
            breakOverlayArc = new Path
            {
                Stroke = Color("#739668"),
                StrokeThickness = 7,
                StrokeStartLineCap = PenLineCap.Round,
                StrokeEndLineCap = PenLineCap.Round,
                Fill = Brushes.Transparent
            };
            dial.Children.Add(breakOverlayArc);
            var dialCenter = new StackPanel { VerticalAlignment = VerticalAlignment.Center, HorizontalAlignment = HorizontalAlignment.Center };
            breakOverlayTime = new TextBlock
            {
                Name = "BreakOverlayTime",
                Text = "05:00",
                FontFamily = new FontFamily("Segoe UI Variable Display, Segoe UI"),
                FontWeight = FontWeights.Light,
                FontSize = 36,
                Foreground = Color("#294F3F"),
                TextAlignment = TextAlignment.Center
            };
            Typography.SetNumeralAlignment(breakOverlayTime, FontNumeralAlignment.Tabular);
            dialCenter.Children.Add(breakOverlayTime);
            dialCenter.Children.Add(new TextBlock
            {
                Text = "休息剩余",
                FontSize = 10,
                Foreground = Color("#869881"),
                TextAlignment = TextAlignment.Center,
                Margin = new Thickness(0, 2, 0, 0)
            });
            dial.Children.Add(dialCenter);
            hero.Children.Add(dial);

            breakOverlayCaption = new TextBlock
            {
                Name = "BreakOverlayCaption",
                Text = ReminderText(settings.DraftTask),
                FontSize = 16,
                FontWeight = FontWeights.SemiBold,
                Foreground = Color("#395B48"),
                TextAlignment = TextAlignment.Center,
                TextWrapping = TextWrapping.Wrap,
                MaxWidth = 390,
                Margin = new Thickness(0, 10, 0, 3)
            };
            hero.Children.Add(breakOverlayCaption);
            breakOverlayDue = new TextBlock
            {
                Name = "BreakOverlayDue",
                FontSize = 11,
                Foreground = Color("#798D77"),
                TextAlignment = TextAlignment.Center
            };
            hero.Children.Add(breakOverlayDue);

            bool showForestSlip = engine.IsLongBreak;
            if (showForestSlip)
            {
                var slips = BuildForestSlips();
                int slipIndex = Math.Abs((DateTime.Now.DayOfYear * 7 + DateTime.Now.Hour + work.TreeCount) % Math.Max(1, slips.Count));
                bool revealed = false;
                var slipTag = new TextBlock
                {
                    Text = "✦ 森林小签",
                    FontSize = 10.5,
                    FontWeight = FontWeights.SemiBold,
                    Foreground = UiTheme.Get("Leaf")
                };
                var slipNext = new Button
                {
                    Name = "BreakOverlaySlipNext",
                    Content = "换一签",
                    Style = (Style)window.FindResource("HistoryAction"),
                    Padding = new Thickness(6, 1, 6, 1),
                    FontSize = 10.5,
                    Visibility = Visibility.Collapsed
                };
                var slipHead = new DockPanel();
                DockPanel.SetDock(slipNext, Dock.Right);
                slipHead.Children.Add(slipNext);
                slipHead.Children.Add(slipTag);

                var slipBody = new TextBlock
                {
                    Name = "BreakOverlaySlipText",
                    Text = "点一下翻开今日长休小签，收一条温和提示或旧日回响",
                    FontSize = 12,
                    Foreground = UiTheme.Get("Text"),
                    TextWrapping = TextWrapping.Wrap,
                    Margin = new Thickness(0, 3, 0, 0)
                };
                var slipStack = new StackPanel();
                slipStack.Children.Add(slipHead);
                slipStack.Children.Add(slipBody);

                var slipCard = new Border
                {
                    Name = "BreakOverlaySlip",
                    Background = UiTheme.Get("Soft"),
                    BorderBrush = UiTheme.Get("Line"),
                    BorderThickness = new Thickness(1),
                    CornerRadius = new CornerRadius(12),
                    Padding = new Thickness(12, 8, 12, 9),
                    Margin = new Thickness(0, 10, 0, 0),
                    Width = 376,
                    Cursor = Cursors.Hand,
                    Child = slipStack,
                    ToolTip = "点一下翻开或切换下一条森林小签"
                };
                Action showCurrentSlip = delegate
                {
                    var item = slips[slipIndex % slips.Count];
                    slipTag.Text = "✦ " + item.Item1;
                    slipBody.Text = item.Item2;
                    slipNext.Visibility = Visibility.Visible;
                    revealed = true;
                };
                slipNext.Click += delegate(object s, RoutedEventArgs e)
                {
                    e.Handled = true;
                    slipIndex = (slipIndex + 1) % slips.Count;
                    showCurrentSlip();
                };
                slipCard.MouseLeftButtonUp += delegate(object s, MouseButtonEventArgs e)
                {
                    if (FindAncestor<Button>(e.OriginalSource as DependencyObject) != null) return;
                    if (revealed) slipIndex = (slipIndex + 1) % slips.Count;
                    showCurrentSlip();
                };
                hero.Children.Add(slipCard);
            }
            Grid.SetRow(hero, 1);
            content.Children.Add(hero);

            // Quick duration pills
            var durationRow = new StackPanel
            {
                Orientation = Orientation.Horizontal,
                HorizontalAlignment = HorizontalAlignment.Center,
                Margin = new Thickness(0, 10, 0, 0)
            };
            var overlayChoices = new System.Collections.Generic.List<int>(AutoBreakMinuteChoices);
            int configuredLong = settings.EffectiveLongBreakMinutes;
            if (!overlayChoices.Contains(configuredLong))
            {
                overlayChoices.Add(configuredLong);
                overlayChoices.Sort();
            }
            foreach (int minutes in overlayChoices)
            {
                int pick = minutes;
                var preset = new Button
                {
                    Content = pick + " 分钟",
                    Style = (Style)window.FindResource("HistoryAction"),
                    Padding = new Thickness(9, 3, 9, 3),
                    Margin = new Thickness(2, 0, 2, 0),
                    ToolTip = "将本次休息重新设为 " + pick + " 分钟"
                };
                preset.Click += delegate { RestartBreakDuration(pick); };
                durationRow.Children.Add(preset);
            }
            var addFive = new Button
            {
                Name = "BreakOverlayAddFive",
                Content = "+5 分",
                Style = (Style)window.FindResource("HistoryAction"),
                Padding = new Thickness(9, 3, 9, 3),
                Margin = new Thickness(4, 0, 0, 0),
                ToolTip = "延长本次休息 5 分钟"
            };
            addFive.Click += delegate { ExtraAction(); };
            durationRow.Children.Add(addFive);
            Grid.SetRow(durationRow, 2);
            content.Children.Add(durationRow);

            // Primary actions
            var primaryRow = new UniformGrid { Rows = 1, Margin = new Thickness(0, 14, 0, 0) };
            var pauseErrand = new Button
            {
                Name = "BreakOverlayPause",
                Content = "Ⅱ  暂停休息 · 处理杂事",
                Style = (Style)window.FindResource("PrimaryButton"),
                Height = 44,
                FontSize = 13,
                Padding = new Thickness(10, 0, 10, 0),
                Margin = new Thickness(0, 0, 5, 0),
                ToolTip = "暂停休息倒计时并收起中央框，处理完杂事再回来继续休息"
            };
            pauseErrand.Click += delegate { PauseBreakForErrand(); };
            primaryRow.Children.Add(pauseErrand);

            // 中途休息保留原工作进度；此时调用 DelayBreak 会覆盖它。
            bool interrupted = engine.HasInterruptedWork;
            bool canDelay = CanDelayBreak();
            var rightAction = new Button
            {
                Name = interrupted ? "BreakOverlayResume" : "BreakOverlayDelay",
                Content = interrupted ? "继续原工作 · " + engine.InterruptedTime : BreakDelayButtonText(5),
                Style = (Style)window.FindResource("SoftButton"),
                Height = 44,
                FontSize = !interrupted && settings.BreakDelayCount > 0 ? 12 : 13,
                Padding = new Thickness(10, 0, 10, 0),
                Margin = new Thickness(5, 0, 0, 0),
                IsEnabled = interrupted || canDelay,
                ToolTip = interrupted
                    ? "从原来的计时进度继续工作"
                    : canDelay
                        ? "5 分钟后再提醒休息，期间不计工时，也不开始下一项" + (settings.BreakDelayCount > 0 ? "（" + BreakDelayNoticeText() + "）" : "")
                        : BreakDelayNoticeText()
            };
            rightAction.Click += delegate
            {
                if (breakOverlay != popup || !engine.IsBreak || engine.State != RunState.Running || engine.HasInterruptedWork != interrupted) return;
                if (interrupted) StartNextFocus();
                else if (CanDelayBreak()) DelayBreak(5);
            };
            primaryRow.Children.Add(rightAction);
            Grid.SetRow(primaryRow, 3);
            content.Children.Add(primaryRow);

            // Secondary utility row
            var utils = new WrapPanel { HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 9, 0, 0) };
            var editNext = new Button
            {
                Name = "BreakOverlayEditNext",
                Content = "编辑下一项",
                Style = (Style)window.FindResource("HistoryAction"),
                Margin = new Thickness(3, 0, 3, 0)
            };
            editNext.Click += delegate { OpenRestWorkEditor(popup, breakOverlayRelayout); };
            utils.Children.Add(editNext);
            var pickPlan = new Button { Name = "BreakPickPlan", Content = L("从计划选","Plans"),
                Style = (Style)window.FindResource("HistoryAction"), Padding = new Thickness(6,3,6,3) };
            pickPlan.Click += delegate { if (breakOverlay == popup && engine.IsBreak && !BreakRestEditorOpen) PickPlanner(); };
            utils.Children.Add(pickPlan);
            if (flags.ReplayUi && (work.TreeCount > 0 || work.TreeProgressTicks > 0))
            {
                var viewRound = breakOverlayResult = new Button
                {
                    Name = "BreakOverlayResult", Content = "看这轮成果",
                    Style = (Style)window.FindResource("HistoryAction"),
                    Padding = new Thickness(8, 3, 8, 3), Margin = new Thickness(3, 0, 3, 0),
                    ToolTip = "去林地看新树或陶盆。未找到本轮明细时显示最近成果，休息计时继续"
                };
                viewRound.Click += delegate
                {
                    if (breakOverlay != popup || !engine.IsBreak || !engine.IsActive || BreakRestEditorOpen) return;
                    if (engine.Remaining(DateTime.UtcNow) <= 10000) return;
                    OpenWalkForRound();
                };
                utils.Children.Add(viewRound);
            }

            breakOverlayIdeas = new Button
            {
                Name = "BreakOverlayIdeas",
                Content = "待处理想法",
                Style = (Style)window.FindResource("HistoryAction"),
                Margin = new Thickness(3, 0, 3, 0),
                Visibility = Visibility.Collapsed
            };
            breakOverlayIdeas.Click += delegate
            {
                HideBreakOverlayForSession();
                RestoreWindow();
                OpenIdeaInbox();
            };
            utils.Children.Add(breakOverlayIdeas);
            var endBreak = new Button
            {
                Name = interrupted ? "BreakOverlayStartNew" : "BreakOverlayEnd",
                Content = interrupted ? "开始下一项" : "结束休息 · 开始下一项",
                Style = (Style)window.FindResource("HistoryAction"),
                Margin = new Thickness(3, 0, 3, 0),
                ToolTip = interrupted ? "结束原工作，按下一项预设开始计时" : "提前结束休息，按下一项预设开始计时"
            };
            endBreak.Click += delegate
            {
                if (breakOverlay == popup && engine.IsBreak && engine.State == RunState.Running && engine.HasInterruptedWork == interrupted)
                    StartNewFocus();
            };
            utils.Children.Add(endBreak);
            // 同一行要容纳挂起的想法和本轮入口，留出键盘焦点边框的空间。
            foreach (Button item in utils.Children)
            {
                item.Margin = new Thickness(1, 0, 1, 0);
                item.Padding = new Thickness(5, 2, 5, 2);
            }
            Grid.SetRow(utils, 4);
            content.Children.Add(utils);

            breakOverlayBaseHeight = showForestSlip ? 538 : 464;
            FrameworkElement body = AddBreakFinishNote(popup, content, delegate(double extraHeight)
            {
                if (restEditorHost == popup) return;
                Rect area = WindowWorkArea(window);
                double desired = breakOverlayBaseHeight + extraHeight;
                popup.Height = Math.Min(desired, Math.Max(260, area.Height - 24));
                if (popup.IsVisible)
                    popup.Top = Math.Max(area.Top, Math.Min(popup.Top, area.Bottom - popup.Height));
            });

            var shell = new Border
            {
                Margin = new Thickness(14),
                CornerRadius = new CornerRadius(20),
                Background = Color("#F7F9F1"),
                BorderBrush = Color("#C4D4B7"),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(26, 20, 26, 18),
                Effect = new DropShadowEffect
                {
                    BlurRadius = 18,
                    ShadowDepth = 3,
                    Opacity = 0.14,
                    Color = (System.Windows.Media.Color)ColorConverter.ConvertFromString("#29473D")
                },
                Child = body
            };
            popup.Content = shell;
            popup.MouseLeftButtonDown += delegate(object s, MouseButtonEventArgs e)
            {
                if (restEditorHost == popup) return;
                DependencyObject source = e.OriginalSource as DependencyObject;
                if (FindAncestor<Button>(source) == null && FindAncestor<TextBox>(source) == null &&
                    FindAncestor<ComboBox>(source) == null && FindAncestor<Expander>(source) == null)
                    try { popup.DragMove(); } catch (InvalidOperationException) { }
            };
            popup.Closed += delegate
            {
                if (breakOverlay == popup)
                {
                    breakOverlay = null;
                    if (!exiting && !disposed && engine.IsBreak && engine.State == RunState.Running)
                        breakOverlayDismissedForSession = true;
                }
            };
            return popup;
        }

        void UpdateBreakOverlay(DateTime now)
        {
            if (breakOverlay == null || !engine.IsBreak || engine.State != RunState.Running) return;
            if (breakOverlayTime == null) return;
            double ms = engine.Remaining(now);
            string value = Clock(ms, false);
            if (breakOverlayTime.Text != value) breakOverlayTime.Text = value;
            breakOverlayTime.FontSize = value.Length > 7 ? 26 : value.Length > 5 ? 31 : 36;
            double fraction = engine.DurationMs > 0 ? ms / engine.DurationMs : 0;
            DrawBreakOverlayArc(fraction);
            if (breakOverlayResult != null) breakOverlayResult.IsEnabled = ms > 10000;
            string dueText = "预计 " + LocalDue(engine.DeadlineUtc) + " 结束休息";
            if (breakOverlayDue != null && breakOverlayDue.Text != dueText) breakOverlayDue.Text = dueText;
            string caption = ReminderText(settings.DraftTask);
            if (breakOverlayCaption != null && breakOverlayCaption.Text != caption) breakOverlayCaption.Text = caption;

            if (breakOverlayMeta != null)
            {
                string meta = engine.HasInterruptedWork
                    ? "原工作已保留 · " + ShortTask(engine.InterruptedTaskName)
                    : "";
                if (String.IsNullOrEmpty(meta))
                {
                    TaskEntry recent = Notes.RecentCompletedForBreak(engine);
                    if (engine.IsLongBreak)
                        meta = recent != null ? "已完成多轮 · " + ShortTask(recent.Title) : "已完成多轮专注";
                    else if (recent != null)
                        meta = "刚完成 · " + ShortTask(recent.Title);
                    if (settings.BreakDelayCount > 0)
                        meta = String.IsNullOrEmpty(meta) ? "本轮已延 " + BreakDelayCountTag() : meta + " · 已延 " + BreakDelayCountTag();
                }
                var step=ReturnStep();
                if(step!=null&&!engine.HasInterruptedWork)meta=L("回来第一步 · ","Next step · ")+ShortTask(step);
                if (breakOverlayMeta.Text != meta) breakOverlayMeta.Text = meta;
            }
            if (breakOverlayIdeas != null)
            {
                int pending = Ideas.Pending;
                breakOverlayIdeas.Visibility = pending > 0 ? Visibility.Visible : Visibility.Collapsed;
                if (pending > 0)
                {
                    var label = "待处理想法 · " + pending;
                    breakOverlayIdeas.Content = breakOverlayResult == null ? label : "想法 · " + (pending > 99 ? "99+" : pending.ToString());
                    breakOverlayIdeas.ToolTip = label;
                    System.Windows.Automation.AutomationProperties.SetName(breakOverlayIdeas, label);
                }
            }
        }

        void DrawBreakOverlayArc(double fraction)
        {
            if (breakOverlayArc == null) return;
            fraction = Math.Max(0, Math.Min(1, fraction));
            int step = fraction == 0 ? -1 : (int)Math.Round(fraction * 1000);
            if (step == breakOverlayArcStep) return;
            breakOverlayArcStep = step;
            if (fraction <= 0) { breakOverlayArc.Data = null; return; }
            const double center = 74, radius = 68;
            var geometry = new StreamGeometry();
            using (var context = geometry.Open())
            {
                context.BeginFigure(new Point(center, center - radius), false, false);
                if (fraction >= 0.999999)
                {
                    context.ArcTo(new Point(center, center + radius), new Size(radius, radius), 0, false, SweepDirection.Clockwise, true, false);
                    context.ArcTo(new Point(center, center - radius), new Size(radius, radius), 0, false, SweepDirection.Clockwise, true, false);
                }
                else
                {
                    double angle = fraction * 2 * Math.PI - Math.PI / 2;
                    context.ArcTo(new Point(center + radius * Math.Cos(angle), center + radius * Math.Sin(angle)),
                        new Size(radius, radius), 0, fraction > 0.5, SweepDirection.Clockwise, true, false);
                }
            }
            geometry.Freeze();
            breakOverlayArc.Data = geometry;
        }

        void RestartBreakDuration(int minutes)
        {
            if (!engine.IsBreak) return;
            bool isLong = !engine.HasInterruptedWork && minutes >= settings.EffectiveLongBreakMinutes &&
                (engine.IsLongBreak || (settings.EffectiveLongBreakInterval > 0 && settings.FocusCycleCount >= settings.EffectiveLongBreakInterval));
            settings.PendingLongBreak = isLong;
            engine.RestartBreak(minutes * 60000.0, (isLong ? "长休息 " : "休息 ") + minutes + " 分钟", DateTime.UtcNow, isLong);
            coachHost.BeginRestSession(minutes * 60000L);
            Feedback("已将本次" + (isLong ? "长休息" : "休息") + "调整为 " + minutes + " 分钟。", false);
            UpdateView();
            UpdateBreakOverlay(DateTime.UtcNow);
            WalkTick(DateTime.UtcNow);
            Save();
        }

        void PauseBreakForErrand()
        {
            if (!engine.IsBreak || engine.State != RunState.Running) return;
            DateTime now = DateTime.UtcNow;
            if (engine.Tick(now)) { Complete(); return; }
            engine.Pause(now);
            OnBreakPaused(now);
            Feedback("休息已暂停，处理完杂事后可随时继续休息。", false);
            UpdateView();
            Save();
        }

        void OnBreakPaused(DateTime now)
        {
            breakPauseBarHidden = false;
            breakPauseReminded = false;
            int remind = settings.EffectiveBreakPauseRemindMinutes;
            settings.BreakPauseRemindAtTicks = remind > 0 ? now.AddMinutes(remind).Ticks : 0;
            if (!BreakRestEditorOpen) CloseBreakOverlay();
            if (!WalkingOnBreak) ShowBreakPauseBar(false);
        }

        void ResumeBreakFromErrand()
        {
            if (!engine.IsBreak || engine.State != RunState.Paused) return;
            DateTime now = DateTime.UtcNow;
            engine.Resume(now);
            OnBreakResumed(true);
            Feedback("继续休息，放松一下。", false);
            UpdateView();
            Save();
        }

        void OnBreakResumed(bool reopenCenter)
        {
            settings.BreakPauseRemindAtTicks = 0;
            settings.ClearBreakPauseSnooze();
            breakPauseReminded = false;
            breakPauseBarHidden = false;
            CloseBreakPauseBar();
            if (reopenCenter) breakOverlayDismissedForSession = false;
            SyncBreakWindows();
        }

        void SnoozeBreakPauseReminder(int minutes)
        {
            if (!engine.IsBreak || engine.State != RunState.Paused) return;
            DateTime now = DateTime.UtcNow;
            settings.BreakPauseSnoozeCount++;
            settings.BreakPauseSnoozeMinutes += minutes;
            settings.BreakPauseRemindAtTicks = now.AddMinutes(minutes).Ticks;
            breakPauseReminded = false;
            UpdateBreakPauseBar(now);
            Feedback("好的，" + minutes + " 分钟后再温和提醒你继续休息（已延后处理 " + settings.BreakPauseSnoozeCount + " 次，累计 " + settings.BreakPauseSnoozeMinutes + " 分钟）。", false);
            Save();
        }

        void TickBreakPauseReminder(DateTime now)
        {
            if(MeetingQuiet)return;
            SyncSpeech(now);
            if (!engine.IsBreak || engine.State != RunState.Paused)
            {
                if (breakPauseBar != null) CloseBreakPauseBar();
                return;
            }
            int remindMin = settings.EffectiveBreakPauseRemindMinutes;
            if (remindMin > 0 && settings.BreakPauseRemindAtTicks == 0)
            {
                DateTime anchor = engine.BreakPausedUtc.Ticks > 0 ? engine.BreakPausedUtc : now;
                settings.BreakPauseRemindAtTicks = anchor.AddMinutes(remindMin).Ticks;
                dirty = true;
            }
            if (remindMin > 0 && !breakPauseReminded && settings.BreakPauseRemindAtTicks > 0 && now.Ticks >= settings.BreakPauseRemindAtTicks)
            {
                TriggerBreakPauseReminder(now);
                return;
            }
            if (breakPauseBar != null) UpdateBreakPauseBar(now);
        }

        void TriggerBreakPauseReminder(DateTime now)
        {
            breakPauseReminded = true;
            breakPauseBarHidden = false;
            ShowBreakPauseBar(true, now);
            if (desktopShown && PresentTool == null && PresentBreakOverlay == null)
            {
                if (settings.SoundEnabled) PlayChime();
                if (tray != null)
                {
                    string snoozeLead = settings.BreakPauseSnoozeCount > 0
                        ? "已延后处理 " + settings.BreakPauseSnoozeCount + " 次（共 " + settings.BreakPauseSnoozeMinutes + " 分钟），"
                        : "";
                    tray.BalloonTipTitle = "森时 · 休息仍暂停中";
                    tray.BalloonTipText = snoozeLead + "杂事处理完了吗？还剩 " + Clock(engine.Remaining(now), false) + " 休息。";
                    tray.BalloonTipIcon = System.Windows.Forms.ToolTipIcon.Info;
                    tray.ShowBalloonTip(6000);
                }
            }
            Feedback(settings.BreakPauseSnoozeCount > 0
                ? "休息已暂停较久（已延后处理 " + settings.BreakPauseSnoozeCount + " 次），杂事处理完后记得继续休息。"
                : "休息已暂停较久，杂事处理完后记得继续休息。", false);
        }

        void ShowBreakPauseBar(bool reminded, DateTime? nowUtc = null)
        {
            if(MeetingQuiet)return;
            if (!engine.IsBreak || engine.State != RunState.Paused) return;
            breakPauseReminded = reminded;
            bool fresh = breakPauseBar == null;
            if (fresh) breakPauseBar = BuildBreakPauseBar();
            UpdateBreakPauseBar(nowUtc ?? DateTime.UtcNow);
            if (PresentBreakOverlay != null)
            {
                PlaceBreakPauseBar();
                PresentBreakOverlay(breakPauseBar, true);
                return;
            }
            if (!desktopShown) return;
            if (!breakPauseBar.IsVisible)
            {
                breakPauseBar.ShowActivated = false;
                PlaceBreakPauseBar();
                breakPauseBar.Show();
            }
            else if (reminded)
            {
                PlaceBreakPauseBar();
                breakPauseBar.Topmost = true;
            }
        }

        void CloseBreakPauseBar()
        {
            if (breakPauseBar == null) return;
            Window old = breakPauseBar;
            breakPauseBar = null;
            breakPauseShell = null;
            breakPauseTitle = null;
            breakPauseDetail = null;
            breakPauseSnooze = null;
            breakPauseEnd = null;
            old.Close();
        }

        void PlaceBreakPauseBar()
        {
            if (breakPauseBar == null) return;
            Rect area = WindowWorkArea(window);
            double left = Math.Max(area.Left + 12, area.Right - breakPauseBar.Width - 14);
            double top = Math.Max(area.Top + 12, area.Bottom - breakPauseBar.Height - 14);
            if (mini != null && mini.IsVisible)
            {
                Rect miniRect = new Rect(mini.Left, mini.Top, mini.Width, mini.Height);
                Rect barRect = new Rect(left, top, breakPauseBar.Width, breakPauseBar.Height);
                if (miniRect.IntersectsWith(barRect))
                    top = Math.Max(area.Top + 12, mini.Top - breakPauseBar.Height - 8);
            }
            breakPauseBar.Left = left;
            breakPauseBar.Top = top;
        }

        Window BuildBreakPauseBar()
        {
            var bar = new Window
            {
                Title = "森时 · 休息已暂停",
                Width = 368,
                Height = 128,
                ResizeMode = ResizeMode.NoResize,
                WindowStyle = WindowStyle.None,
                AllowsTransparency = true,
                Background = Brushes.Transparent,
                Topmost = true,
                ShowActivated = false,
                ShowInTaskbar = false,
                WindowStartupLocation = WindowStartupLocation.Manual,
                FontFamily = new FontFamily("Microsoft YaHei UI"),
                Foreground = Color("#394F41"),
                Icon = window.Icon
            };
            bar.Resources.MergedDictionaries.Add(window.Resources);

            var body = new StackPanel();
            var topRow = new DockPanel();
            var hide = new Button
            {
                Name = "BreakPauseHide",
                Content = "×",
                Style = (Style)window.FindResource("HistoryAction"),
                Padding = new Thickness(6, 0, 6, 0),
                FontSize = 14,
                ToolTip = "暂时隐藏此提示条（休息仍暂停，超时仍会温和提醒）"
            };
            hide.Click += delegate
            {
                breakPauseBarHidden = true;
                if (breakPauseReminded)
                {
                    int snoozeMin = Math.Max(5, settings.EffectiveBreakPauseRemindMinutes);
                    settings.BreakPauseSnoozeCount++;
                    settings.BreakPauseSnoozeMinutes += snoozeMin;
                    settings.BreakPauseRemindAtTicks = DateTime.UtcNow.AddMinutes(snoozeMin).Ticks;
                    breakPauseReminded = false;
                    Save();
                }
                CloseBreakPauseBar();
            };
            DockPanel.SetDock(hide, Dock.Right);
            topRow.Children.Add(hide);

            breakPauseTitle = new TextBlock
            {
                Name = "BreakPauseTitle",
                Text = "休息已暂停",
                FontSize = 14,
                FontWeight = FontWeights.SemiBold,
                Foreground = Color("#7A6434"),
                VerticalAlignment = VerticalAlignment.Center
            };
            topRow.Children.Add(breakPauseTitle);
            body.Children.Add(topRow);

            breakPauseDetail = new TextBlock
            {
                Name = "BreakPauseDetail",
                Text = "临时处理杂事中",
                FontSize = 11.5,
                Foreground = Color("#6D7765"),
                TextWrapping = TextWrapping.Wrap,
                Margin = new Thickness(0, 4, 0, 10)
            };
            body.Children.Add(breakPauseDetail);

            var actions = new WrapPanel();
            var resume = new Button
            {
                Name = "BreakPauseResume",
                Content = "▶ 继续休息",
                Style = (Style)window.FindResource("PrimaryButton"),
                Padding = new Thickness(12, 6, 12, 6),
                FontSize = 13,
                Margin = new Thickness(0, 0, 6, 0)
            };
            resume.Click += delegate { ResumeBreakFromErrand(); };
            actions.Children.Add(resume);

            breakPauseSnooze = new Button
            {
                Name = "BreakPauseSnooze",
                Content = "再处理 5 分钟",
                Style = (Style)window.FindResource("SoftButton"),
                Padding = new Thickness(10, 6, 10, 6),
                FontSize = 12,
                Margin = new Thickness(0, 0, 6, 0),
                Visibility = Visibility.Collapsed
            };
            breakPauseSnooze.Click += delegate { SnoozeBreakPauseReminder(5); };
            actions.Children.Add(breakPauseSnooze);

            breakPauseEnd = new Button
            {
                Name = "BreakPauseEnd",
                Content = "结束休息",
                Style = (Style)window.FindResource("HistoryAction"),
                VerticalAlignment = VerticalAlignment.Center
            };
            breakPauseEnd.Click += delegate { StartNextFocus(); };
            actions.Children.Add(breakPauseEnd);
            body.Children.Add(actions);

            breakPauseShell = new Border
            {
                Margin = new Thickness(8),
                CornerRadius = new CornerRadius(14),
                Background = Color("#FBF9F1"),
                BorderBrush = Color("#D7CAA6"),
                BorderThickness = new Thickness(1),
                Padding = new Thickness(15, 11, 13, 12),
                Effect = new DropShadowEffect
                {
                    BlurRadius = 12,
                    ShadowDepth = 2,
                    Opacity = 0.14,
                    Color = (System.Windows.Media.Color)ColorConverter.ConvertFromString("#4F4329")
                },
                Child = body
            };
            bar.Content = breakPauseShell;
            bar.MouseLeftButtonDown += delegate(object s, MouseButtonEventArgs e)
            {
                if (FindAncestor<Button>(e.OriginalSource as DependencyObject) == null)
                    try { bar.DragMove(); } catch (InvalidOperationException) { }
            };
            bar.Closed += delegate { if (breakPauseBar == bar) breakPauseBar = null; };
            return bar;
        }

        void UpdateBreakPauseBar(DateTime now)
        {
            if (breakPauseBar == null || breakPauseTitle == null || breakPauseDetail == null) return;
            string remaining = Clock(engine.Remaining(now), false);
            int pausedMinutes = (int)Math.Floor(engine.BreakPausedMs(now) / 60000.0);
            int remindMin = settings.EffectiveBreakPauseRemindMinutes;
            int snoozeCount = settings.BreakPauseSnoozeCount;
            int snoozeMinutes = settings.BreakPauseSnoozeMinutes;
            if (breakPauseReminded)
            {
                breakPauseTitle.Text = snoozeCount > 0
                    ? "杂事处理完了吗？（已延 " + snoozeCount + " 次）"
                    : "杂事处理完了吗？";
                breakPauseTitle.Foreground = Color("#8D5333");
                string pausedText = pausedMinutes >= 1 ? "已暂停休息 " + pausedMinutes + " 分钟" : "休息仍暂停中";
                string snoozeText = snoozeCount > 0 ? "已延后处理 " + snoozeCount + " 次（共 " + snoozeMinutes + " 分钟） · " : "";
                breakPauseDetail.Text = snoozeText + pausedText + " · 剩 " + remaining + "，处理完就回来休息吧。";
                if (breakPauseShell != null)
                {
                    breakPauseShell.Background = Color("#FDF6EC");
                    breakPauseShell.BorderBrush = Color("#CFA072");
                }
                if (breakPauseSnooze != null)
                {
                    breakPauseSnooze.Visibility = Visibility.Visible;
                    breakPauseSnooze.Content = snoozeCount > 0 ? "再处理 5 分钟（已延 " + snoozeCount + " 次）" : "再处理 5 分钟";
                }
                breakPauseBar.Width = snoozeCount > 0 ? 416 : 368;
                breakPauseBar.Height = snoozeCount > 0 ? 144 : 134;
            }
            else
            {
                breakPauseTitle.Text = "休息已暂停 · 剩 " + remaining;
                breakPauseTitle.Foreground = Color("#7A6434");
                string detail = pausedMinutes >= 1
                    ? "处理杂事中 · 已暂离 " + pausedMinutes + " 分钟"
                    : "临时处理杂事中，休息时间已冻结";
                if (snoozeCount > 0) detail += " · 已延后处理 " + snoozeCount + " 次（共 " + snoozeMinutes + " 分钟）";
                else if (remindMin > 0) detail += "（" + remindMin + " 分钟温和提醒）";
                breakPauseDetail.Text = detail;
                if (breakPauseShell != null)
                {
                    breakPauseShell.Background = Color("#FBF9F1");
                    breakPauseShell.BorderBrush = Color("#D7CAA6");
                }
                if (breakPauseSnooze != null) breakPauseSnooze.Visibility = Visibility.Collapsed;
                breakPauseBar.Width = 368;
                breakPauseBar.Height = snoozeCount > 0 ? 138 : 128;
            }
            if (breakPauseEnd != null)
                breakPauseEnd.Content = engine.HasInterruptedWork ? "继续原工作" : "开始下一项";
        }

        void UpdateBreakSettingsSummary()
        {
            var toggle = C<CheckBox>("AutoBreakToggle");
            var summary = C<TextBlock>("BreakSummaryText");
            if (toggle == null || summary == null) return;
            toggle.Content = settings.DisableAutoStartBreak ? "结束后让我选休息时长" : "结束后自动休息";
            int breakMin = settings.EffectiveAutoBreakMinutes;
            int longInterval = settings.EffectiveLongBreakInterval;
            int longMin = settings.EffectiveLongBreakMinutes;
            int activeCycle = settings.ActiveFocusCycleCount(DateTime.UtcNow, TimeZoneInfo.Local);
            int delayMax = settings.EffectiveBreakDelayMaxCount;
            int remindMin = settings.EffectiveBreakPauseRemindMinutes;
            string restPart = longInterval > 0
                ? "短休 " + breakMin + " 分 / 每 " + longInterval + " 轮长休 " + longMin + " 分（" + Math.Min(activeCycle, longInterval) + "/" + longInterval + "）"
                : "休息 " + breakMin + " 分钟";
            string delayPart = delayMax > 0 ? "最多延 " + delayMax + " 次" : "延时不限";
            string centerPart = settings.BreakWalkMode > 0 ? WalkModes[settings.BreakWalkMode] : settings.DisableCenterBreak ? "后台计时" : "居中休息框";
            string pausePart = remindMin > 0 ? "暂停 " + remindMin + " 分钟提醒" : "暂停不提醒";
            if (!settings.AutoBreak)
                summary.Text = "手动休息 · " + (longInterval > 0 ? "每 " + longInterval + " 轮长休 " + longMin + " 分 · " : "") + centerPart + " · " + pausePart;
            else if (settings.DisableAutoStartBreak)
                summary.Text = "手动选休 · " + restPart + " · " + delayPart + " · " + centerPart + " · " + pausePart;
            else
                summary.Text = "缓冲 " + AutoBreakBufferSeconds + " 秒 · " + restPart + " · " + delayPart + " · " + centerPart + " · " + pausePart;
        }

        void OpenBreakOptions()
        {
            if (breakOptionsPane != null)
            {
                ShowTool(breakOptionsPane, false);
                return;
            }
            var pane = breakOptionsPane = new ToolPane(window, "休息设置", 500, 710);
            AddEyeSettingsEntry(pane);
            var autoBreak = ToolPane.Check(pane.Body, "倒计时结束后开启休息", settings.AutoBreak);
            autoBreak.Name = "OptionAutoBreak";
            var autoStart = ToolPane.Check(pane.Body, "先缓冲 30 秒，再自动开始休息", !settings.DisableAutoStartBreak);
            autoStart.Name = "OptionAutoStartBreak";
            pane.Body.Children.Add(ToolPane.Label("已开迷你窗时直接在迷你窗内缓冲（不提前弹出大窗），可随时点延时 5 / 10 / 15 分钟、立即休息或更多补记；未开迷你窗时在提醒窗内缓冲。", false));

            string[] minuteLabels = { "1 分钟", "5 分钟（默认）", "10 分钟", "15 分钟" };
            int minuteIndex = Array.IndexOf(AutoBreakMinuteChoices, settings.EffectiveAutoBreakMinutes);
            if (minuteIndex < 0) minuteIndex = 1;
            pane.Body.Children.Add(ToolPane.Label("短休息与长休息", true));
            var breakDurationRow = ToolPane.Row(pane.Body);
            var shortBox = new StackPanel { Margin = new Thickness(0, 0, 12, 0) };
            shortBox.Children.Add(ToolPane.Label("短休息时长", false));
            var durationPicker = ToolPane.Choices(shortBox, "默认休息时长", minuteLabels, minuteIndex);
            durationPicker.Name = "OptionBreakMinutes";
            durationPicker.MinWidth = 148;
            breakDurationRow.Children.Add(shortBox);

            string[] longMinuteLabels = { "15 分钟（默认）", "20 分钟", "25 分钟", "30 分钟" };
            int longMinuteIndex = Array.IndexOf(LongBreakMinuteChoices, settings.EffectiveLongBreakMinutes);
            if (longMinuteIndex < 0) longMinuteIndex = 0;
            var longBox = new StackPanel();
            longBox.Children.Add(ToolPane.Label("长休息时长", false));
            var longDurationPicker = ToolPane.Choices(longBox, "长休息时长", longMinuteLabels, longMinuteIndex);
            longDurationPicker.Name = "OptionLongBreakMinutes";
            longDurationPicker.MinWidth = 148;
            breakDurationRow.Children.Add(longBox);

            var cycleRow = ToolPane.Row(pane.Body);
            string[] intervalLabels = { "关闭长休息", "每 2 轮（默认）", "每 3 轮", "每 4 轮" };
            int intervalIndex = Array.IndexOf(LongBreakIntervalChoices, settings.EffectiveLongBreakInterval);
            if (intervalIndex < 0) intervalIndex = 1;
            var intervalBox = new StackPanel { Margin = new Thickness(0, 0, 12, 0) };
            intervalBox.Children.Add(ToolPane.Label("长休息频率", false));
            var intervalPicker = ToolPane.Choices(intervalBox, "长休息频率", intervalLabels, intervalIndex);
            intervalPicker.Name = "OptionLongBreakInterval";
            intervalPicker.MinWidth = 148;
            cycleRow.Children.Add(intervalBox);

            string[] minFocusLabels = { "满 10 分钟", "满 15 分钟（默认）", "满 20 分钟", "满 25 分钟" };
            int minFocusIndex = Array.IndexOf(LongBreakMinFocusChoices, settings.EffectiveLongBreakMinFocusMinutes);
            if (minFocusIndex < 0) minFocusIndex = 1;
            var minFocusBox = new StackPanel();
            minFocusBox.Children.Add(ToolPane.Label("有效轮次门槛", false));
            var minFocusPicker = ToolPane.Choices(minFocusBox, "有效轮次门槛", minFocusLabels, minFocusIndex);
            minFocusPicker.Name = "OptionLongBreakMinFocus";
            minFocusPicker.MinWidth = 148;
            cycleRow.Children.Add(minFocusBox);

            var cycleHint = ToolPane.Label("", false);
            cycleHint.Name = "OptionLongBreakHint";
            pane.Body.Children.Add(cycleHint);

            string[] delayLimitLabels = { "最多 3 次（默认）", "最多 2 次", "最多 1 次", "不限制" };
            int storedDelayLimit = settings.BreakDelayMaxCount < 0 ? -1 : settings.EffectiveBreakDelayMaxCount;
            int delayLimitIndex = Array.IndexOf(BreakDelayLimitChoices, storedDelayLimit);
            if (delayLimitIndex < 0) delayLimitIndex = 0;
            pane.Body.Children.Add(ToolPane.Label("休息延时上限", true));
            var delayLimitPicker = ToolPane.Choices(pane.Body, "休息延时上限", delayLimitLabels, delayLimitIndex);
            delayLimitPicker.Name = "OptionBreakDelayLimit";
            delayLimitPicker.MinWidth = 166;
            pane.Body.Children.Add(ToolPane.Label("点击「X 分钟后再休」时会记录本轮已延次数与累计分钟；达到上限后仅保留立即休息与暂不休息。暂停休息处理杂事延后时也会提示已延次数。", false));

            pane.Body.Children.Add(ToolPane.Label("开始休息时", true));
            var walkPicker = ToolPane.Choices(pane.Body, "休息画面", WalkModes, settings.BreakWalkMode);
            walkPicker.Name = "OptionWalkMode";
            walkPicker.MinWidth = 176;
            pane.Body.Children.Add(ToolPane.Label("下次休息时可自动漫步、飞越林海，也可直接坐到炉边、窗边。退出后继续计时，到点仍会提醒。", false));
            var shortWalk=ToolPane.Check(pane.Body,L("休息不超过 1 分钟时也自动进入所选 3D 场景","Auto-open the selected scene even for breaks of 1 minute or less"),settings.ShortBreakWalk);
            shortWalk.Name="OptionShortWalk";shortWalk.IsEnabled=walkPicker.SelectedIndex>0;
            pane.Body.Children.Add(ToolPane.Label(L("短休默认只计时，仍可手动进入漫步或跟练。","Short breaks start quietly. You can still walk or exercise manually."),false));

            var centerBreak = ToolPane.Check(pane.Body, "普通休息时在桌面中央弹出休息框", !settings.DisableCenterBreak);
            centerBreak.Name = "OptionCenterBreak";
            pane.Body.Children.Add(ToolPane.Label("置顶居中显示但不抢占打字焦点，可随时暂停处理杂事、调整时长、核对补记或收起到后台。", false));

            string[] remindLabels = { "关闭", "5 分钟后提醒", "10 分钟后提醒（默认）", "15 分钟后提醒", "20 分钟后提醒" };
            int storedRemind = settings.BreakPauseRemindMinutes < 0 ? -1 : settings.EffectiveBreakPauseRemindMinutes;
            int remindIndex = Array.IndexOf(PauseRemindMinuteChoices, storedRemind);
            if (remindIndex < 0) remindIndex = 2;
            pane.Body.Children.Add(ToolPane.Label("暂停休息防遗忘温和提醒", true));
            var remindPicker = ToolPane.Choices(pane.Body, "暂停休息防遗忘温和提醒", remindLabels, remindIndex);
            remindPicker.Name = "OptionPauseRemind";
            remindPicker.MinWidth = 176;
            pane.Body.Children.Add(ToolPane.Label("点击「暂停休息」临时处理杂事时，中央休息框会自动退让为角落小条；超时后温和提醒恢复休息，并记录已延后处理次数。", false));

            bool binding = false;
            Action syncEnabled = delegate
            {
                autoStart.IsEnabled = autoBreak.IsChecked == true;
                bool longOn = intervalPicker.SelectedIndex > 0;
                longDurationPicker.IsEnabled = longOn;
                minFocusPicker.IsEnabled = longOn;
                int interval = settings.EffectiveLongBreakInterval;
                int minFocus = settings.EffectiveLongBreakMinFocusMinutes;
                int active = settings.ActiveFocusCycleCount(DateTime.UtcNow, TimeZoneInfo.Local);
                cycleHint.Text = interval > 0
                    ? "单轮实际专注满 " + minFocus + " 分钟计入 1 轮，每完成 " + interval + " 轮自动进入 " + settings.EffectiveLongBreakMinutes + " 分钟长休息；跨天或间隔超 " + SavedState.FocusCycleStaleMinutes + " 分钟重新累计（当前 " + Math.Min(active, interval) + "/" + interval + " 轮）。"
                    : "已关闭长休息，每次休息均使用短休息时长（" + settings.EffectiveAutoBreakMinutes + " 分钟）。";
            };
            syncEnabled();

            Action apply = delegate
            {
                if (binding) return;
                settings.AutoBreak = autoBreak.IsChecked == true;
                settings.DisableAutoStartBreak = autoStart.IsChecked != true;
                int dIdx = durationPicker.SelectedIndex;
                if (dIdx >= 0 && dIdx < AutoBreakMinuteChoices.Length)
                    settings.AutoBreakMinutes = AutoBreakMinuteChoices[dIdx];
                int iIdx = intervalPicker.SelectedIndex;
                if (iIdx >= 0 && iIdx < LongBreakIntervalChoices.Length)
                {
                    int chosen = LongBreakIntervalChoices[iIdx];
                    settings.DisableLongBreak = chosen == 0;
                    if (chosen > 0) settings.LongBreakInterval = chosen;
                }
                int lIdx = longDurationPicker.SelectedIndex;
                if (lIdx >= 0 && lIdx < LongBreakMinuteChoices.Length)
                    settings.LongBreakMinutes = LongBreakMinuteChoices[lIdx];
                int mfIdx = minFocusPicker.SelectedIndex;
                if (mfIdx >= 0 && mfIdx < LongBreakMinFocusChoices.Length)
                    settings.LongBreakMinFocusMinutes = LongBreakMinFocusChoices[mfIdx];
                if (settings.DisableLongBreak)
                    settings.PendingLongBreak = false;
                else if (settings.PendingBreakOffer || engine.IsBreakDelay)
                    settings.PendingLongBreak = settings.FocusCycleCount >= settings.EffectiveLongBreakInterval;
                int dlIdx = delayLimitPicker.SelectedIndex;
                if (dlIdx >= 0 && dlIdx < BreakDelayLimitChoices.Length)
                    settings.BreakDelayMaxCount = BreakDelayLimitChoices[dlIdx];
                settings.DisableCenterBreak = centerBreak.IsChecked != true;
                if (walkPicker.SelectedIndex >= 0) settings.BreakWalkMode = walkPicker.SelectedIndex;
                settings.ShortBreakWalk=shortWalk.IsChecked==true;
                shortWalk.IsEnabled=settings.BreakWalkMode>0;
                int rIdx = remindPicker.SelectedIndex;
                if (rIdx >= 0 && rIdx < PauseRemindMinuteChoices.Length)
                    settings.BreakPauseRemindMinutes = PauseRemindMinuteChoices[rIdx];
                if (engine.IsBreak && engine.State == RunState.Paused)
                {
                    int remind = settings.EffectiveBreakPauseRemindMinutes;
                    DateTime anchor = engine.BreakPausedUtc.Ticks > 0 ? engine.BreakPausedUtc : DateTime.UtcNow;
                    settings.BreakPauseRemindAtTicks = remind > 0 ? anchor.AddMinutes(remind).Ticks : 0;
                    breakPauseReminded = false;
                }
                syncEnabled();
                C<CheckBox>("AutoBreakToggle").IsChecked = settings.AutoBreak;
                UpdateBreakSettingsSummary();
                UpdateView();
                SyncBreakWindows();
                Save();
                pane.Status.Text = "已保存休息设置。";
            };
            autoBreak.Click += delegate { apply(); };
            autoStart.Click += delegate { apply(); };
            centerBreak.Click += delegate { apply(); };
            shortWalk.Click+=delegate{apply();};
            durationPicker.SelectionChanged += delegate { apply(); };
            longDurationPicker.SelectionChanged += delegate { apply(); };
            intervalPicker.SelectionChanged += delegate { apply(); };
            minFocusPicker.SelectionChanged += delegate { apply(); };
            delayLimitPicker.SelectionChanged += delegate { apply(); };
            walkPicker.SelectionChanged += delegate { apply(); };
            remindPicker.SelectionChanged += delegate { apply(); };
            pane.Button(pane.Actions, "语音提醒与鼓励", OpenSpeechOptions, false);
            pane.Button(pane.Actions, "完成", pane.View.Close, true);
            pane.View.Closed += delegate { breakOptionsPane = null; };
            ShowTool(pane, false);
        }
    }
}
