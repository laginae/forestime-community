// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        bool hoveringMini, miniKeyboardTools, readingSurfaceActive;
        MiniCaptionMode readingMode;

        long CurrentReadingStep()
        {
            return mottoPlayback.WrapStep(readingMode, readingOrigin + mottoPlayback.Step(captionClock.ElapsedMilliseconds));
        }

        void SetReadingStep(long step)
        {
            readingMode = (MiniCaptionMode)settings.MiniCaptionChoice;
            readingOrigin = mottoPlayback.WrapStep(readingMode, step);
            captionClock.Reset();
            StartReadingClock();
        }

        void StartReadingClock()
        {
            if (settings.MiniLayout != 1 && !settings.ReadingPaused && readingSurfaceActive && mottoPlayback.Changes(readingMode)) captionClock.Start();
        }

        long PageForMode(MiniCaptionMode target)
        {
            long page = CurrentReadingStep();
            if (readingMode == MiniCaptionMode.Alternating) page /= 2;
            return target == MiniCaptionMode.Alternating ? page * 2 : page;
        }

        void ShowTaskBetweenPages()
        {
            if (settings.ReadingPaused || (MiniCaptionMode)settings.MiniCaptionChoice != MiniCaptionMode.Alternating) return;
            SetReadingStep(CurrentReadingStep() / 2 * 2);
        }

        void TurnReading(int direction)
        {
            SetReadingStep(mottoPlayback.Turn(readingMode, CurrentReadingStep(), direction));
            RenderMini(DateTime.UtcNow);
            Save();
        }

        void SetMiniHover(bool over)
        {
            hoveringMini = over;
            UpdateMiniHoverActions();
        }

        void SetMiniKeyboardTools(bool visible)
        {
            if (miniKeyboardTools == visible) return;
            miniKeyboardTools = visible;
            UpdateMiniHoverActions();
        }

        void UpdateMiniHoverActions()
        {
            bool active = (hoveringMini || miniKeyboardTools) && !MiniCardOpen;
            var tools = active ? Visibility.Visible : Visibility.Collapsed;
            M<StackPanel>("MiniControls").Visibility = tools;
            M<Button>("MiniQuickIdea").Visibility = tools;
            M<Grid>("MiniDial").Visibility = active || settings.MiniLayout == 1 ? Visibility.Collapsed : Visibility.Visible;
            M<Border>("WidgetSurface").Clip = active ? null : miniRestingClip;
            M<Border>("MiniOutline").Opacity = active ? 1 : 0;
            M<Button>("MiniEditNext").Visibility = active && CanEditRestWork ? Visibility.Visible : Visibility.Collapsed;
            UpdateMiniProjectPill(active);
            var mode = (MiniCaptionMode)settings.MiniCaptionChoice;
            bool show = active && settings.MiniLayout != 1 && mottoPlayback.Changes(mode);
            M<StackPanel>("MiniReadingTools").Visibility = show ? Visibility.Visible : Visibility.Collapsed;
            if (!show) return;
            var hold = M<Button>("HoldReading");
            hold.Content = settings.ReadingPaused ? "续" : "停";
            hold.ToolTip = settings.ReadingPaused ? "继续轮播" : "停在这一屏";
            System.Windows.Automation.AutomationProperties.SetName(hold, (string)hold.ToolTip);
        }

        string MiniContextProjectId()
        {
            if (engine.CanTakeBreak) return ActiveRoundProjectId();
            if (engine.IsBreak && engine.HasInterruptedWork) return ActiveRoundProjectId();
            if (engine.Mode != TimerMode.Alarm && (engine.IsBreak || engine.State == RunState.Idle))
                return ResolvedUpcomingProjectId();
            return "";
        }

        void UpdateMiniProjectPill(bool hoverOrFocus)
        {
            var pill = M<Border>("MiniProjectPill");
            if (pill == null) return;
            string pid = MiniContextProjectId();
            ProjectItem item = !String.IsNullOrEmpty(pid) ? Projects.Find(pid) : null;
            bool show = hoverOrFocus && ProjectEntryVisible && Projects.Flags.ShowMiniProjectHover && item != null && settings.MiniLayout != 1;
            pill.Visibility = show ? Visibility.Visible : Visibility.Collapsed;
            if (show)
            {
                bool natural = settings.MiniWidgetNatural;
                pill.Background = Tint(natural ? "#F3F5EF" : "#344239", 0.92);
                pill.BorderBrush = Tint(natural ? "#8CA983" : "#B8CEB4", 0.45);
                var sym = M<TextBlock>("MiniProjectSymbol");
                var name = M<TextBlock>("MiniProjectName");
                sym.Text = ProjectSymbolText(item.SymbolIndex);
                sym.Foreground = ProjectBrush(item.ColorIndex);
                name.Text = item.Name;
                name.Foreground = MiniInk(natural ? "#405749" : "#EEF1EC");
            }
        }
        void UpdateFocusCaption(string reminderText)
        {
            bool focusing = engine.CanTakeBreak;
            var entry = Notes.Active;
            string name = entry == null ? engine.TaskName : entry.Title;
            bool named = focusing && !String.IsNullOrWhiteSpace(name) &&
                (name != TaskEntry.ModeLabel(engine.Mode) + "任务" || (entry != null && entry.ExplicitName));
            string caption = named ? name : engine.Mode == TimerMode.Stopwatch ? "记录本次投入" : ReminderText(reminderText);
            var label = C<TextBlock>("ActiveTaskLabel");
            if(!named && (caption==SavedState.DefaultReminder||engine.IsBreak||engine.IsBreakDelay||engine.Mode==TimerMode.Stopwatch))caption=DisplayLanguage.Get(caption);
            label.Text = caption.Replace('\n', ' ').Replace('\r', ' '); label.ToolTip = caption;
            C<TextBlock>("ReminderEyebrow").Text = named ? "当前工作" : engine.Mode == TimerMode.Stopwatch ? "秒表" : "到时提醒";
            var projBadge = C<Border>("ActiveProjectBadge");
            if (projBadge != null)
            {
                string pid = focusing ? ActiveRoundProjectId() : "";
                ProjectItem proj = !String.IsNullOrEmpty(pid) ? Projects.Find(pid) : null;
                bool showBadge = focusing && ProjectEntryVisible && proj != null;
                projBadge.Visibility = showBadge ? Visibility.Visible : Visibility.Collapsed;
                if (showBadge)
                {
                    var sym = C<TextBlock>("ActiveProjectSymbol");
                    var pname = C<TextBlock>("ActiveProjectName");
                    sym.Text = ProjectSymbolText(proj.SymbolIndex);
                    sym.Foreground = ProjectBrush(proj.ColorIndex);
                    pname.Text = proj.Name;
                    projBadge.ToolTip = "当前项目：" + proj.Name;
                }
            }
            var plan = C<TextBlock>("FocusPlanLine");
            PlanItem first = null;
            if (focusing && entry != null && !settings.HideFocusPlan && !Notes.HidePlan && entry.HasPlan)
            {
                var status = PlanProgress.ForGroup(GroupFor(entry));
                first = entry.Items.FirstOrDefault(p => p.Included && status[p.Key] == false);
            }
            plan.Visibility = first == null || first.Text == caption ? Visibility.Collapsed : Visibility.Visible;
            plan.Text = first == null ? "" : (LanguageEnglish?"Next · ":"待办 · ") + first.Text;
            plan.ToolTip = first == null ? null : first.Text;
            string step=ReturnStep();
            if(step!=null&&!settings.HideFocusPlan&&(engine.IsBreak||focusing)){
                plan.Text=L("回来第一步 · ","Next step · ")+step;plan.ToolTip=step;plan.Visibility=Visibility.Visible;
            }
        }

        static string ShortTask(string name)
        {
            if (String.IsNullOrWhiteSpace(name)) return "";
            if (name.Length <= 11) return name;
            return name.Substring(0, Char.IsHighSurrogate(name[9]) ? 9 : 10) + "…";
        }

        void UpdateFocusActions()
        {
            bool countdown = engine.Mode == TimerMode.Countdown;
            var next = settings.NextWork;
            double duration = settings.DraftDurationMs;
            bool valid = true;
            try
            {
                duration = engine.IsBreak ? QueuedDuration(next, duration) :
                    countdown && !engine.IsActive ? QueuedDuration(next, ReadDuration()) : engine.DurationMs;
            }
            catch (ArgumentException) { valid = false; }
            var start = C<Button>("StartButton");
            start.Tag = countdown && !engine.IsActive && !engine.IsBreak ? "plain" :
                engine.State==RunState.Running ? (engine.Mode==TimerMode.Alarm?"cancel":"pause") :
                engine.State==RunState.Completed&&!engine.IsBreak?"repeat":"play";
            if (countdown && !engine.IsActive && !engine.IsBreak)
            {
                string verb = (next == null ? work.Category : next.Category) == WorkStatistics.Untracked ? "开始计时" : "开始专注";
                start.Content = valid ? verb + " · " + DurationText(duration) : "设置计时时长";
            }
            var finish=C<Button>("FinishCountdown");
            finish.Visibility = (countdown||OpenFocus) && engine.CanTakeBreak ? Visibility.Visible : Visibility.Collapsed;
            finish.Content=OpenFocus?L("结束专注","Finish focus"):L("提前完成","Finish early");
            var prepared = C<Button>("StartPreparedWork");
            prepared.Visibility = engine.IsBreak ? Visibility.Visible : Visibility.Collapsed;
            prepared.IsEnabled = valid;
            var resume = C<Button>("BreakButton");
            resume.Style = (Style)window.FindResource(engine.HasInterruptedWork ? "PrimaryButton" : "SoftButton");
            prepared.Style = (Style)window.FindResource(engine.HasInterruptedWork ? "SoftButton" : "PrimaryButton");
            if (!engine.IsBreak) return;
            string nextName = next == null || String.IsNullOrWhiteSpace(next.Name) ? "下一项工作" : next.Name;
            prepared.Content = "开始下一项 · " + (valid ? DurationText(duration) : "请调整时长") + "\n" + ShortTask(nextName);
            prepared.ToolTip = "开始下一项工作 · " + nextName;
            resume.Visibility = engine.HasInterruptedWork ? Visibility.Visible : Visibility.Collapsed;
            if (engine.HasInterruptedWork)
            {
                resume.Content = "继续原工作 · " + engine.InterruptedTime + "\n" + ShortTask(engine.InterruptedTaskName);
                resume.ToolTip = "继续原工作 · " + engine.InterruptedTaskName;
            }
        }

        string ReminderHeading()
        {
            return engine.IsBreak ? "休息结束了" : engine.FinishedByUser ? "这一轮已收工" : "时间到了";
        }

        bool CanContinueWorkRound
        {
            get { return engine.State == RunState.Completed && (engine.Mode == TimerMode.Countdown || OpenFocus) &&
                !engine.IsBreak && !engine.IsBreakDelay && !engine.IsReminderDelay; }
        }

        Button ContinueRoundButton(Window popup, string caption)
        {
            var button = new Button { Name = "ContinueWorkRound", Content = caption,
                Style = (Style)window.FindResource("SoftButton"), FontSize = 13,
                ToolTip = "用本轮任务和时长开始新一轮，只带入未勾选的计划。" };
            System.Windows.Automation.AutomationProperties.SetName(button, "直接开始下一轮");
            button.Click += delegate
            {
                if (reminder != popup || !settings.PendingReminder || !CanContinueWorkRound) return;
                var entry = Notes.AtCompletion(engine);
                var next = entry == null ? new NextWorkDraft { Name = engine.TaskName, Category = work.Category } : CreateRoundDraft(entry, true);
                StartFocusCountdown(next);
            };
            return button;
        }

        StackPanel RestEndChoices(Window popup)
        {
            var section = new StackPanel();
            var row = new System.Windows.Controls.Primitives.UniformGrid { Rows = 1 };
            section.Children.Add(row);
            if (engine.HasInterruptedWork)
            {
                var resume = RestAction("BreakButton", "PrimaryButton", StartNextFocus);
                System.Windows.Automation.AutomationProperties.SetName(resume, "继续原工作");
                row.Children.Add(resume);
            }
            var next = RestAction("StartPreparedWork", engine.HasInterruptedWork ? "SoftButton" : "PrimaryButton", StartNewFocus);
            next.Name = "ReminderNextWork";
            System.Windows.Automation.AutomationProperties.SetName(next, "开始下一项工作");
            if(engine.HasInterruptedWork){
                // 先突出暂停中的原工作。想换任务时仍可主动开始下一项。
                next.Padding=new Thickness(4,3,4,3);next.FontSize=12;
                next.HorizontalAlignment=HorizontalAlignment.Center;
                section.Children.Add(next);
            }else row.Children.Add(next);
            var other = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Center };
            section.Children.Add(other);
            var edit = new Button { Name = "EditRestDraft", Content = "编辑下一项", Style = (Style)window.FindResource("SoftButton"), Margin = new Thickness(3, 8, 3, 0) };
            edit.Click += delegate { OpenRestWorkEditor(popup); };
            other.Children.Add(edit);
            var extend = new Button { Content = "再休息 5 分钟", Style = (Style)window.FindResource("SoftButton"), Margin = new Thickness(3, 8, 3, 0) };
            extend.Click += delegate
            {
                DismissReminder();
                breakOverlayDismissedForSession = false;
                settings.BreakPauseRemindAtTicks = 0;
                settings.ClearBreakPauseSnooze();
                settings.ClearBreakDelayTracking();
                settings.PendingLongBreak = false;
                breakPauseReminded = false;
                engine.RestartBreak(300000, "休息 5 分钟", DateTime.UtcNow, false);
                Feedback("已再安排 5 分钟休息。", false); UpdateView(); BeginWalkRest(); SyncBreakWindows(); Save();
            };
            var later = new Button { Content = "知道了", Style = (Style)window.FindResource("HistoryAction"), Margin = new Thickness(4, 8, 0, 0) };
            later.Click += delegate { Acknowledge(); };
            other.Children.Add(extend); other.Children.Add(later);
            return section;
        }

        Button RestAction(string sourceName, string style, Action action)
        {
            var source = C<Button>(sourceName);
            var button = new Button { Style = (Style)window.FindResource(style), Padding = new Thickness(6, 8, 6, 8), Margin = new Thickness(2) };
            button.SetBinding(ContentControl.ContentProperty, new System.Windows.Data.Binding("Content") { Source = source });
            button.SetBinding(UIElement.IsEnabledProperty, new System.Windows.Data.Binding("IsEnabled") { Source = source });
            button.Click += delegate { action(); };
            return button;
        }

        void WatchReminderClose(Window popup)
        {
            popup.Closing += delegate
            {
                if (reminder != popup) return;
                CancelAutoBreakBuffer();
                reminder = null;
                settings.PendingReminder = settings.PendingBreakOffer = false;
                settings.PendingLongBreak = false;
                settings.ClearBreakDelayTracking();
                reminderRepeater.Stop();
                if (chime != null) chime.Stop();
                AutoPrepareInheritedWork(); UpdateView(); Save();
            };
        }

        void PresentReminder(bool offerBreak, bool quiet)
        {
            reminder = quiet ? BuildCornerReminder(offerBreak) : BuildReminderWindow(offerBreak);
            if (LanguageEnglish) DisplayLanguage.Apply(reminder);
            if (PresentTool != null) { PresentTool(reminder, quiet); return; }
            reminder.Show();
            if (!quiet) reminder.Activate();
        }

        Window BuildCornerReminder(bool offerBreak)
        {
            var area = WindowWorkArea(window);
            var popup = new Window { Title = "森时 · " + ReminderHeading(), Icon = window.Icon, Width = Math.Min(370, area.Width),
                ResizeMode = ResizeMode.NoResize, WindowStyle = WindowStyle.None,
                ShowActivated = false, ShowInTaskbar = false, Topmost = true, WindowStartupLocation = WindowStartupLocation.Manual,
                Background = Brushes.Transparent, AllowsTransparency = true, FontFamily = window.FontFamily };
            popup.Left = Math.Max(area.Left, area.Right - popup.Width - 12);
            var body = new DockPanel();
            var title = new TextBlock { Text = ReminderHeading(), FontSize = 20, Foreground = Color("#325947"), FontWeight = FontWeights.SemiBold };
            DockPanel.SetDock(title, Dock.Top); body.Children.Add(title);
            bool showAutoBanner = offerBreak && autoBreakPendingBuild;
            bool showStandaloneDelayNotice = offerBreak && !showAutoBanner && settings.BreakDelayCount > 0;
            if (showAutoBanner)
            {
                var banner = CreateAutoBreakBanner(popup, true);
                DockPanel.SetDock(banner, Dock.Top); body.Children.Add(banner);
            }
            else if (showStandaloneDelayNotice)
            {
                var notice = new TextBlock
                {
                    Name = "CornerDelayNotice",
                    Text = BreakDelayNoticeText(),
                    FontSize = 11.5,
                    FontWeight = FontWeights.SemiBold,
                    Foreground = Color(CanDelayBreak() ? "#7A6434" : "#8D5333"),
                    TextWrapping = TextWrapping.Wrap,
                    Margin = new Thickness(0, 4, 0, 0)
                };
                DockPanel.SetDock(notice, Dock.Top); body.Children.Add(notice);
            }
            var actions = new WrapPanel { Margin = new Thickness(0, 9, 0, 0) };
            DockPanel.SetDock(actions, Dock.Bottom); body.Children.Add(actions);
            int breakMinutes = PlannedBreakMinutes();
            bool longBreak = IsLongBreakPlanned();
            var main = new Button { Content = offerBreak ? PlannedBreakLabel() + " " + breakMinutes + " 分钟" : engine.IsBreak ? (engine.HasInterruptedWork ? "继续原工作" : "开始下一项") : "知道了",
                Style = (Style)window.FindResource("PrimaryButton"), Padding = new Thickness(15, 7, 15, 7) };
            if (engine.IsBreak && !engine.HasInterruptedWork)
                main.SetBinding(UIElement.IsEnabledProperty, new System.Windows.Data.Binding("IsEnabled") { Source = C<Button>("StartPreparedWork") });
            main.Click += delegate { if (offerBreak) BeginBreakSession(breakMinutes, longBreak); else if (engine.IsBreak) StartNextFocus(); else Acknowledge(); };
            actions.Children.Add(main);
            if (offerBreak) AddEyeAction(actions, popup, false);
            if (CanContinueWorkRound)
            {
                actions.Children.Add(ExtendFocusButton(popup));
                var next = ContinueRoundButton(popup, "继续下一轮");
                next.Margin = new Thickness(7, 0, 0, 0);
                actions.Children.Add(next);
            }
            Button edit = null;
            if (CanEditRestWork)
            {
                edit = new Button { Name = "EditRestDraft", Content = "编辑下一项", Style = (Style)window.FindResource("SoftButton"), Margin = new Thickness(7, 0, 0, 0) };
                actions.Children.Add(edit);
            }
            var more = new Button { Content = "更多与补记", Style = (Style)window.FindResource("SoftButton"), Margin = new Thickness(7, 0, 0, 0) };
            more.Click += delegate
            {
                if (reminder != popup) return;
                reminder = null; popup.Close();
                ExpandBreakReminder(offerBreak);
            };
            actions.Children.Add(more);
            var message = new TextBlock { Text = engine.IsBreak && engine.HasInterruptedWork ? ShortTask(engine.InterruptedTaskName) + " · " + engine.InterruptedTime : engine.Task, TextWrapping = TextWrapping.Wrap, FontSize = 15, Foreground = Color("#536E59") };
            message.Measure(new Size(Math.Max(1, popup.Width - 46), Double.PositiveInfinity));
            actions.Measure(new Size(Math.Max(1, popup.Width - 42), Double.PositiveInfinity));
            double compactHeight = Math.Max(145, Math.Min(228, message.DesiredSize.Height + 114)) + Math.Max(0, actions.DesiredSize.Height - 44) + (showAutoBanner ? 60 : showStandaloneDelayNotice ? 24 : 0);
            bool otherNotices = false;
            Action<bool> fit = delegate(bool hasOtherItems) {
                otherNotices = hasOtherItems;
                if (restEditorHost == popup) return;
                popup.Height = Math.Min(area.Height, hasOtherItems ? compactHeight + 122 : compactHeight);
                popup.Top = Math.Max(area.Top, area.Bottom - popup.Height - 12);
            };
            if (edit != null) edit.Click += delegate { OpenRestWorkEditor(popup, delegate { fit(otherNotices); }); };
            fit(false);
            var scroll = new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Margin = new Thickness(0, 8, 0, 0), Content = message };
            AddCoincidentNotices(popup, scroll, fit); body.Children.Add(scroll);
            popup.Content = new Border { Background = Color("#F8FAF4"), BorderBrush = Color("#A7BDA5"), BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(15), Padding = new Thickness(20, 16, 20, 16), Child = body };
            WatchReminderClose(popup);
            return popup;
        }
    }
}
