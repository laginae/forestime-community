// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using Forestime;

static partial class JournalOffscreenTests
{
    static void Upgrade119(Application app, string output)
    {
        var state = new SavedState { AutoBreak = true, HideDiaryPrompt = true, SoundEnabled = false,
            MiniWidgetVisible = true, GentleAlerts = true, AutoBreakMinutes = 10, DraftTaskName = "修改论文图注", MiniWidgetNatural = true };
        state.Notebook.Enabled = true;
        state.Notebook.DraftPlan = "核对坐标单位\n调整图例字号";
        state.Mottos.SutrasInstalled = true; state.Mottos.Groups[0].PairLines = true;
        state.Mottos.Groups[0].ReplaceText("知善知恶是良知，\n为善去恶是格物。\n未有知而不行者，\n知而不行，只是未知。");
        state.Mottos.Order = (int)MottoOrder.CurrentGroup;
        SavedState again = null;
        WithController(app, Path.Combine(output, "upgrade119-desk"), state, delegate (DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            var timer = Field<TimerEngine>(d, "engine");
            var loaded = Field<SavedState>(d, "settings");
            Click(E<Button>(main, "StartButton")); Layout(main);
            DateTime due = timer.DeadlineUtc;
            var rows = E<ListBox>(main, "LivePlanRows");
            Check(rows.Items.Count == 2 && E<StackPanel>(main, "LiveWorkspace").Visibility == Visibility.Visible, "timer page switches to live work");
            CheckBoxClick(Visuals<CheckBox>(rows).First(), true);
            Check(E<ProgressBar>(main, "LivePlanProgress").Value == 1 && E<TextBlock>(main, "FocusPlanLine").Text.Contains("调整图例"), "progress and main caption follow live check");
            var input = E<TextBox>(main, "LiveDraft");
            input.Text = "收集参考资料";
            Click(E<Button>(main, "LiveSaveIdea"));
            Check(store.Load().Ideas.Pending == 1 && input.Text == "", "idea added from timer");
            input.Text = "统一图注明细\n检查附录编号";
            Click(E<Button>(main, "LiveAddPlan")); Layout(main);
            Check(rows.Items.Count == 4 && loaded.Notebook.Active.Items.Last().Added && loaded.Notebook.Active.Plan == state.Notebook.DraftPlan &&
                timer.DeadlineUtc == due && store.Load().Ideas.Draft == "", "adding work is distinct from saving an idea");
            Render(main, Path.Combine(output, "专注工作台.png"));
            Click(E<Button>(main, "Appearance")); var looks = shown.Last();
            for (int i = 0; i < 3; i++)
            {
                Click(In<Button>(looks).Single(b => b.Name == "Theme" + i));
                Layout(main); Layout(looks);
                var bg = ((SolidColorBrush)main.Background).Color;
                var ink = ((SolidColorBrush)E<TextBlock>(main, "ActiveTaskLabel").Foreground).Color;
                Check(i == 2 ? bg.G < 65 && ink.G > 155 : bg.G > 190 && ink.G < 146, "theme applies immediately without rebuilding work controls");
                Render(main, Path.Combine(output, "主题-" + i + ".png"));
            }
            CheckBoxClick(In<CheckBox>(looks).First(c => c.Name == "ReduceMotion"), true);
            Call(d, "EnsureMiniWidget");
            var mini = Field<Window>(d, "mini"); mini.Left = 28; mini.Top = 64;
            var picker = In<ComboBox>(looks).First(c => c.Name == "MiniLayoutPicker");
            var caption = E<TextBlock>(mini, "MiniCaption");
            foreach (int index in new[]{1,2,3})
            {
                picker.SelectedIndex = index;
                Call(d, "SetMiniHover", false); Call(d, "RenderMini", due.AddMinutes(-8)); Layout(mini);
                if (index == 1) Check(caption.Visibility == Visibility.Collapsed && mini.Height < 42 &&
                    E<Grid>(mini, "MiniDial").Visibility == Visibility.Collapsed, "time only mode has no dial or caption");
                if (index == 2) Check(caption.Visibility == Visibility.Visible && !caption.Text.Contains("\n") && caption.MaxHeight == caption.LineHeight, "one line layout");
                if (index == 3) Check(caption.Text.Contains("\n") && caption.FontSize >= 14 && mini.Height > 70, "memorization mode uses two readable lines");
                Render(mini, Path.Combine(output, "迷你布局-" + index + ".png"));
            }
            Render(looks, Path.Combine(output, "外观与阅读.png"));
            Click(ActionButton(looks, "完成"));
            Click(E<Button>(mini, "MiniQuickIdea"));
            var move = E<Thumb>(mini, "MiniIdeaMove");
            move.RaiseEvent(new DragDeltaEventArgs(40, 70) { RoutedEvent = Thumb.DragDeltaEvent });
            move.RaiseEvent(new DragCompletedEventArgs(40, 70, false) { RoutedEvent = Thumb.DragCompletedEvent });
            E<Thumb>(mini, "MiniIdeaResize").RaiseEvent(new DragDeltaEventArgs(36, 40) { RoutedEvent = Thumb.DragDeltaEvent });
            Click(E<Button>(mini, "MiniIdeaClose"));
            Click(E<Button>(main, "LiveOpenSticky")); var sticky = shown.Last();
            sticky.Left = 65; sticky.Top = 56; sticky.Width = 471; sticky.Height = 335;
            Input(sticky, "便签草稿").Text = "临时记下的想法"; Click(ActionButton(sticky, "收起"));
            Check(store.Load().StickyWindow.Width == 471 && store.Load().MiniNoteWindow.Width == 368 && input.Text.Contains("临时"), "both note windows store separate sizes and sync drafts");
            Check(timer.Tick(due.AddSeconds(1)), "work ends after changing display settings"); Call(d, "Complete");
            Layout(mini); Click(In<Button>(mini).Single(b => b.Name == "MiniBreakMore"));
            var popup = shown.Last(); Layout(popup);
            Check(popup.ShowInTaskbar && In<Button>(popup).Any(b => b.Name == "FinishRestNow" && Equals(b.Content, "休息 10 分钟")) &&
               In<Button>(popup).All(b => !b.IsDefault) && !Field<DateTime?>(d, "autoBreakDueUtc").HasValue,
                "mini and gentle alerts open full review on one click, paused, without Enter skipping");
            Click(ActionButton(popup, "恢复倒数")); Check(Field<DateTime?>(d, "autoBreakDueUtc").HasValue, "resume automatic transition");
            Click(In<Button>(popup).Single(b => b.Name == "OtherRestChoices")); Layout(popup);
            Check(In<StackPanel>(popup).Single(p => p.Name == "OtherDurations").Visibility == Visibility.Visible && !Field<DateTime?>(d, "autoBreakDueUtc").HasValue,
                "opening the other choices safely pauses the countdown");
            Click(In<Button>(popup).Single(b => b.Name == "OtherRestChoices")); Layout(popup);
            Render(popup, Path.Combine(output, "夜间收工.png"));
            Click(ActionButton(popup, "休息 10 分钟")); Layout(main);
            Check(timer.IsBreak && timer.DurationMs == 600000 && E<Border>(main, "BreakInbox").Visibility == Visibility.Visible &&
               !E<TextBox>(main, "NextWorkPlan").Text.Contains("核对坐标"), "rest and remaining items follow the configured duration");
            Render(main, Path.Combine(output, "休息待办.png"));
            CheckBoxClick(In<CheckBox>(main).Single(c => c.Name == "HandleBreakIdea"), true);
            Check(store.Load().Ideas.Pending == 0 && timer.IsBreak, "resolve an idea from the break page");
            Page(main, "NotesNav"); Layout(main);
            Check(E<StackPanel>(main, "RecordPreferences").Visibility == Visibility.Collapsed, "settings collapse by default");
            Click(E<Button>(main, "RecordSettings")); Check(E<StackPanel>(main, "RecordPreferences").Visibility == Visibility.Visible, "record preferences accessible");
            var cat = E<ComboBox>(main, "RecordCategoryFilter");
            cat.SelectedIndex = 2;
            Check(E<ListBox>(main, "NoteList").Items.Count == 0, "type filter excludes other categories");
            cat.SelectedIndex = 1;
            Check(E<ListBox>(main, "NoteList").Items.Count == 1, "type filter restores matching work");
            Render(main, Path.Combine(output, "夜间工作记录.png"));
            again = store.Load();
        });
        WithController(app, Path.Combine(output, "upgrade119-restart"), again, delegate (DesktopController d, Window main, StateStore store)
        {
            var windows = new List<Window>();QuietPresenter(d, windows);
            var saved = store.Load();
            Check(saved.MiniLayout == 3 && saved.ThemeIndex == 2 && saved.ReduceMotion && ((SolidColorBrush)main.Background).Color.G < 65, "appearance survives restart");
            Call(d, "OpenStickyDraft"); var sticky = windows.Last();
            Check(sticky.Width == 471 && sticky.Height == 335 && sticky.Left == 65 && sticky.Top == 56, "sticky placement restores");
            Call(d, "EnsureMiniWidget"); var mini = Field<Window>(d, "mini");mini.Left = 12;mini.Top = 12;
            Click(E<Button>(mini, "MiniQuickIdea"));
            Check(mini.Width == 368 && mini.Left == 68 && mini.Top == 134, "mini note independently restores its position and size");
        });
        HeatAndCalendar(app, output);
        GroveReview119(app, output);
        Patterns119(app, output);
        Boundaries119(app, output);
        LongForm119(app, output);
    }

    static void LongForm119(Application app, string output)
    {
        var state = new SavedState { ThemeIndex = 2, SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true, DraftTaskName = new string ('文', 120),
            DraftTask = new string ('句', 120), DraftDurationMs = 7200000 };
        state.Notebook.Enabled = true;
        state.Notebook.DraftPlan = String.Join("\n", Enumerable.Range(1, 24).Select(i => "检查第 " + i + " 页的单位和图注。"));
        WithController(app, Path.Combine(output, "119-long"), state, delegate (DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>();QuietPresenter(d, shown);
            main.Width = main.MinWidth;main.Height = main.MinHeight;
            Click(E<Button>(main, "StartButton"));Layout(main);
            var rows = E<ListBox>(main, "LivePlanRows");
            Check(rows.Items.Count == 24 && rows.ActualHeight <= 144 && Visuals<ScrollViewer>(rows).First().ScrollableHeight > 0,
                "long work plans scroll in place");
            Check(E<TextBox>(main, "LiveDraft").ActualHeight > 46 && E<Button>(main, "LiveSaveIdea").ActualWidth > 40, "narrow theme keeps capture controls");
            Click(E<Button>(main, "BreakButton"));Layout(main);
            var old = E<Button>(main, "BreakButton");var next = E<Button>(main, "StartPreparedWork");
            Check(old.ActualWidth + next.ActualWidth + 8 < E<Grid>(main, "TimerPage").ColumnDefinitions[0].ActualWidth,
                "long interrupted task and next task fit side by side");
            Click(old);Click(E<Button>(main, "FinishCountdown"));
            var popup = shown.Last();Layout(popup);
            Click(In<Button>(popup).Single(b => b.Name == "OtherRestChoices"));Layout(popup);
            var host = (ScrollViewer)((Border)popup.Content).Child;
            Check(popup.Height <= SystemParameters.WorkArea.Height && host.ExtentHeight <= host.ViewportHeight + host.ScrollableHeight + 1,
                "long completion and alternative choices fit the desktop or scroll");
            Check(In<ListBox>(popup).Any(b => b.Name == "PlanChecks" && b.Items.Count == 24), "all review rows remain accessible");
            Render(popup, Path.Combine(output, "长计划收工.png"));
            Click(ActionButton(popup, "暂不休息"));
            Page(main, "NotesNav");Click(E<Button>(main, "OpenInsights"));
            var patterns = shown.Last();patterns.Width = patterns.MinWidth;patterns.Height = patterns.MinHeight;
            Layout(patterns);
            Check(In<RadioButton>(patterns).Count(b => b.Name.StartsWith("PatternTab")) == 4 &&
                  In<RadioButton>(patterns).Where(b => b.Name.StartsWith("PatternTab")).All(b => b.ActualWidth >= 68), "analysis tabs fit the minimum window");
            Render(patterns, Path.Combine(output, "规律最小窗口.png"));
        });
    }

    static void Boundaries119(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, MiniWidgetVisible = true, AutoBreak = true,
            DraftTaskName = "修改论文图注", StickyWindow = new NotePlacement {Left = -92000, Top = -92000, Width = 580, Height = 360} };
        initial.Notebook.Enabled = true;
        initial.Notebook.DraftPlan = "核对单位\n更新图注";
        DateTime monday = DateTime.Today.AddDays(-(((int)DateTime.Today.DayOfWeek + 6) % 7));
        string key = "W/" + DiaryKey(monday.AddDays(-7));
        initial.Digests.Reports[key] = new DigestReport { Text = "上周工作回看",UsesDiary = true,ActionUsesDiary = true,NextAction = "每天先确认一个重点" };
        WithController(app, Path.Combine(output, "119-boundaries"), initial, delegate (DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(d, "engine");
            Click(E<Button>(main, "BreakButton")); Layout(main);
            Check(E<Button>(main, "BreakButton").Style == main.FindResource("PrimaryButton") &&
                E<Button>(main, "StartPreparedWork").Style == main.FindResource("SoftButton"), "interrupted work is primary on timer page");
            E<TextBox>(main, "NextWorkName").Text = "阅读新论文";
            E<TextBox>(main, "NextDuration").Text = "00:45:00";
            E<ComboBox>(main, "CategoryPicker").SelectedIndex = 2;Layout(main);
            Check(E<DockPanel>(main, "InheritedHint").Visibility == Visibility.Visible && E<TextBlock>(main, "InheritedFrom").Text.Contains("修改论文图注"), "renaming warns about leftover inherited plans");
            Render(main, Path.Combine(output, "下一项计划来源.png"));
            Click(E<Button>(main, "ClearInheritedPlan"));
            var next = store.Load().NextWork;
            Check(next.Plan == "" && next.PlanEdited && next.Name == "阅读新论文" && next.Duration == "00:45:00" &&
                next.Category == 2 && timer.HasInterruptedWork, "remove only the inherited plan");
            timer.Tick(timer.DeadlineUtc.AddSeconds(1));Call(d, "Complete");var end = shown.Last();Layout(end);
            var back = In<Button>(end).First(b => b.Content.ToString().Contains("继续原工作"));
            Check(back.Style == main.FindResource("PrimaryButton") && In<Button>(end).First(b => b.Name == "ReminderNextWork").Style == main.FindResource("SoftButton"),
                "resume is primary at rest end");
            Render(end, Path.Combine(output, "优先恢复原工作.png"));
            Click(back);
            Check(timer.IsWorking && !timer.HasInterruptedWork && store.Load().NextWork.Name == "阅读新论文", "original restored, other draft retained");
            Call(d, "EnsureMiniWidget");var mini = Field<Window>(d, "mini");mini.Left = 40;mini.Top = 42;
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(3));Call(d, "Complete");
            Check(Field<bool>(d, "miniBreakBufferOpen") && E<Border>(main, "RecentRoundBox").Visibility == Visibility.Visible, "main completion summary also available during mini countdown");
            Click(E<Button>(main, "ReviewLastRound"));var popup = shown.Last();Layout(popup);
            Check(!Field<bool>(d, "miniBreakBufferOpen") && !Field<DateTime?>(d, "autoBreakDueUtc").HasValue &&
                In<Expander>(popup).Single(p => p.Name == "FinishNoteFold").IsExpanded, "main shortcut pauses mini buffer and opens full editor");
            In<TextBox>(popup).Single(t => t.Name == "FinishNoteResult").Text = "图件已对齐";
            In<ComboBox>(popup).Single(c => c.Name == "FinishAchievement").SelectedIndex = (int)WorkResult.Deferred;
            Check(E<TextBlock>(main, "LastRoundSnippet").Text == "图件已对齐" && E<TextBlock>(main, "LastRoundSummary").Text.Contains("已顺延"), "summary tracks both text and result");
            Click(ActionButton(popup, "暂不休息"));Layout(main); Render(main, Path.Combine(output, "上一轮小结.png"));
            Page(main, "NotesNav");Click(E<Button>(main, "OpenWeekReview"));var week = shown.Last();
            CheckBoxClick(In<CheckBox>(week).Single(c => c.Name == "TriedWeekAction"), true);
            var saved = store.Load().Digests.Reports[key];
            Check(saved.ActionTried && saved.UsesDiary && saved.ActionUsesDiary, "weekly action tracks one explicit attempt without dropping privacy flags");
            Call(d, "OpenStickyDraft");var note = shown.Last();
            Check(note.Left >= SystemParameters.VirtualScreenLeft && note.Top >= SystemParameters.VirtualScreenTop, "notes moved off-screen by a disconnected display recover");
            Click(ActionButton(note, "收起"));
            Click(E<Button>(main, "OpenInsights"));var patterns = shown.Last();
            Page(main, "CalendarNav");var journal = Journal(main);
            Click(E<Button>(journal, "ReviewButton"));Click(E<Button>(journal, "RequestReset"));Click(E<Button>(journal, "ConfirmReset"));
            Check(Pane(d, "patternsPane") == null && Pane(d, "weeklyPane") == null && !store.Load().Digests.Reports.Any(), "reset discards stale review panels and history");
        });

        var empty = new SavedState {SoundEnabled = false, HideDiaryPrompt = true, ThemeIndex = 12,MiniLayout = 99,GroveSeason = -1,GroveLight = 6};
        WithController(app, Path.Combine(output, "119-empty"), empty, delegate (DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            var state = store.Load();
            Check(state.ThemeIndex == 0 && state.MiniLayout == 0 && state.GroveSeason == 0 && state.GroveLight == 0, "incompatible local preferences fall back without losing the profile");
            Page(main, "NotesNav");Click(E<Button>(main, "OpenInsights"));
            Check(In<TextBlock>(shown.Last()).Any(t => t.Text.Contains("没有可比较")), "empty history avoids fabricated findings");
            Page(main, "TimerNav"); E<RadioButton>(main, "StopwatchTab").IsChecked = true;
            Click(E<Button>(main, "StartButton"));Layout(main);
            Check(E<StackPanel>(main, "LiveWorkspace").Visibility == Visibility.Visible && E<StackPanel>(main, "LivePlan").Visibility == Visibility.Collapsed,
                "stopwatch and notes disabled still allow quick ideas");
            E<TextBox>(main, "LiveDraft").Text = "想法";Click(E<Button>(main, "LiveSaveIdea"));
            Check(store.Load().Ideas.Pending == 1 && store.Load().Notebook.Entries.Count == 0, "note privacy preference kept during quick capture");
        });
    }

    static void Patterns119(Application app, string output)
    {
        DateTime today = DateTime.Today;
        string day = DiaryKey(today), last = DiaryKey(today.AddDays(-1));
        var journal = new DiaryBook();
        journal.Entries[last] = new DiaryEntry { Priority = "把方法部分的图注改完",Improve = "先写提纲" };
        journal.Prompts[last] = new DiaryPrompt { Draft = new DiaryEntry { Priority = "私人草稿，不进入复盘" } };
        var state = new SavedState { SoundEnabled = false, AutoBreak = true };
        state.Notebook.Enabled = true;
        var fixture = new TimerEngine(null, state.Notebook);
        for (int i = 0; i < 8; i++)
        {
            var date = today.AddDays(-i);
            for (int j = 0; j < 5; j++)
            {
                int type = j == 4 ? 2 : i % 4;
                var begin = date.AddHours(j < 3 ? 9 : 14).AddMinutes(j * 30).ToUniversalTime();
                state.Notebook.DraftPlan = "核对图件";
                fixture.StartCountdown(1500000, "", begin, "论文图注" + i);
                var row = state.Notebook.Active;
                if (j == 2 && i % 2 == 0) fixture.FinishCountdown(begin.AddMinutes(12)); else fixture.Tick(begin.AddMinutes(25));
                row.StartCategory = type;
                row.WorkTicks = TimeSpan.FromMinutes(row.EarlyFinish ? 12 : 25).Ticks;
                row.TaskEstimateMinutes = type == 2 ? 20 : 30; row.Reviewed = true;
                row.Achievement = j < 3 || i % 3 == 0 ? WorkResult.Done : WorkResult.Continue;
                if (row.Achievement == WorkResult.Done) row.Items[0].Done = true;
                if (i == 0 && j < 2) { row.Achievement = WorkResult.Deferred;row.Items[0].Done = false; }
                if (i == 0 && j > 0 && j < 3){row.RoundGroupId = state.Notebook.Entries[0].Id; row.PreviousRoundId = state.Notebook.Entries[j - 1].Id;}
            }
        }
        Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY", null);
        WithController(app, Path.Combine(output, "patterns"), state, delegate (DesktopController d, Window main, StateStore store)
        {
            var windows = new List<Window>();QuietPresenter(d, windows);
            Click(E<Button>(main, "StartButton"));Call(d, "DiaryTick", DateTime.UtcNow);
            var prompt = Pane(d, "diaryPane");Layout(prompt);
            var prior = In<TextBox>(prompt).Single(t => t.Name == "YesterdayText");
            Check(prior.Text == journal.Entries[last].Priority && !prior.Text.Contains("私人"), "previous calendar day only, never the unsubmitted draft");
            var fields = Field<TextBox[]>(d, "diaryFields");
            Check(fields.All(f => f.Text == ""), "reminder does not prefill today's journal");
            In<ComboBox>(prompt).Single(c => c.Name == "YesterdayOutcome").SelectedIndex = 1;
            fields[0].Text = "修订了图件说明。"; fields[1].Text = "先检查单位，再润色图注。"; fields[2].Text = "完成摘要初稿";
            Render(prompt, Path.Combine(output, "昨日重点.png"));
            Click(ActionButton(prompt, "保存"));
            var read = ReadDiaryFile(store.DirectoryPath);
            Check(read.Entries[last].PriorityStatus == 1 && read.Entries[day].PriorityStatus == 0 && read.Prompts[last].Draft.Priority.Contains("私人"),
                "a previous-day verdict never overwrites either day's draft or current status");
            Click(E<Button>(main, "ResetButton"));
            Page(main, "DiaryNav"); Click(E<Button>(main, "DiaryToday"));Layout(main);
            In<ComboBox>(main).Single(c => c.Name == "DayPractice").SelectedIndex = 1;
            In<ComboBox>(main).Single(c => c.Name == "DayOutcome").SelectedIndex = 3;
            Render(main, Path.Combine(output, "三行日志回看.png"));
            var confirmed = ReadDiaryFile(store.DirectoryPath).Entries[day];
            Check(confirmed.PracticeStatus == 1 && confirmed.PriorityStatus == 3, "practice and priority use distinct saved values");
            Click(E<Button>(main, "DiaryEdit"));Layout(main);
            Check(E<StackPanel>(main, "DiaryRecall").Visibility == Visibility.Visible, "recall panel also appears when editing an existing day");
            CheckBoxClick(E<CheckBox>(main, "RecallPriority"), false);
            Check(E<StackPanel>(main, "DiaryRecall").Visibility == Visibility.Collapsed && store.Load().HideYesterdayPriority, "recall is optional");
            Click(E<Button>(main, "DiaryCancel"));
            Click(E<Button>(main, "DiaryWeekly"));var week = windows.Last();
            var feedback = In<Expander>(week).Single(e => e.Name == "WeekDiaryFeedback");
            feedback.IsExpanded = true;Layout(week);
            Check(In<TextBlock>(week).Any(t => t.Text.Contains("已实践 1") && t.Text.Contains("顺延 1")), "weekly reflection only counts user-confirmed actions");
            Render(week, Path.Combine(output, "每周回看.png"));
            Click(ActionButton(week, "周报发送预览"));var report = windows.Last();Layout(report);
            var preview = E<TextBox>(report, "DigestPreview");
            Check(E<ComboBox>(report, "ReportKindBox").SelectedIndex == 1 && E<TabControl>(report, "DigestTabs").SelectedIndex == 1 &&
                !preview.Text.Contains("本地复盘") && !preview.Text.Contains("完成摘要初稿"), "weekly preview opens locally without automatic deep data or private journal");
            CheckBoxClick(E<CheckBox>(report, "DeepReview"), true);
            Check(preview.Text.Contains("本地复盘") && preview.Text.Contains("开") && !preview.Text.Contains("完成摘要初稿"), "opt-in analysis enriches preview separately from personal journal");
            CheckBoxClick(E<CheckBox>(main, "DiaryAiOption"), true);
            Check(preview.Text.Contains("完成摘要初稿") && preview.Text.Contains("已实践") && !preview.Text.Contains("私人草稿"), "taking journal facts requires a separate setting");
            E<CheckBox>(report, "IncludeTaskText").IsChecked = false;Click(E<Button>(report, "SaveDigestSettings"));Layout(report);
            Check(store.Load().Digests.DeepReview && store.Load().Digests.NumbersOnly && !preview.Text.Contains("完成摘要初稿") &&
                !preview.Text.Contains("核对图件") && !preview.Text.Contains("论文图注") && preview.Text.Contains("本地复盘"),
                "numbers only keeps both raw task text and diary out");
            Render(report, Path.Combine(output, "深入复盘预览.png"));
            var handler = new DigestReplies();
            var client = typeof(DesktopController).GetField("digestClient", internals);
            client.SetValue(d, Activator.CreateInstance(client.FieldType, internals, null, new object[] { handler }, null));
            E<PasswordBox>(report, "ApiKey").Password = "qa-119-test-only"; Click(E<Button>(report, "StoreKey"));
            handler.Pending = new System.Threading.Tasks.TaskCompletionSource<System.Net.Http.HttpResponseMessage>();
            var generate = E<Button>(report, "GenerateDigest");Click(generate);
            PumpDigest(() => handler.Count == 1);
            Check(handler.Body.Contains("深入复盘") && handler.Body.Contains("本地复盘") && !handler.Body.Contains("完成摘要初稿") &&
                !handler.Body.Contains("论文图注") && !handler.Body.Contains("私人草稿"), "one simulated request carries exactly the allowed scope");
            handler.Reply(200, "{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":\"本周有完整记录。建议下周核对估时。\"}}]}");
            PumpDigest(() => generate.IsEnabled);
            Check(handler.Count == 1 && store.Load().Digests.Reports.Values.Single().DeepReview && !store.Load().Digests.Reports.Values.Single().UsesDiary,
                "simulated deep review is saved and labelled without false diary attribution");
            Page(main, "NotesNav");Click(E<Button>(main, "OpenInsights"));var pane = windows.Last();
            var range = In<ComboBox>(pane).Single(c => c.Name == "PatternRange");
            Check(range.SelectedIndex == 1, "30 days as initial window");
            foreach (int span in new[]{0,2,3,4,1}){range.SelectedIndex = span;Layout(pane);Check(In<TextBlock>(pane).Any(t => t.Text.Contains("有记录")), "range selector updates date coverage");}
            for (int tab = 0; tab < 4; tab++)
            {
                In<RadioButton>(pane).Single(b => b.Name == "PatternTab" + tab).IsChecked = true;
                Layout(pane);
                Check(In<TextBlock>(pane).Any(t => t.Name == "PatternFinding" && t.Text.Length > 5), "each perspective has a finding or data requirement");
                Render(pane, Path.Combine(output, "规律-" + tab + ".png"));
            }
            Check(In<Button>(pane).Any(b => b.Content.ToString().Contains("2 次顺延")) && In<Button>(pane).Any(b => b.Content.ToString().Contains("2 次接续")),
                "postponement and pending carryovers displayed separately");
            Click(In<Button>(pane).First(b => b.Content.ToString().Contains("2 次接续")));
            Check(E<ContentControl>(main, "NoteChecklist").Content != null && E<TextBlock>(main, "NoteHeading").Text == "论文图注0", "item opens the source record");
        }, false, path => SeedDiary(path, journal));
    }

    static void GroveReview119(Application app, string output)
    {
        var state = new SavedState { HideDiaryPrompt = true, SoundEnabled = false, ReduceMotion = true };
        state.Notebook.Enabled = true;
        var date = DateTime.Today.AddDays(-1);
        var key = date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var fixture = new TimerEngine(null, state.Notebook);
        var begin = date.AddHours(9).ToUniversalTime();
        fixture.StartCountdown(1500000, "", begin, "校对实验结果"); fixture.Tick(begin.AddMinutes(26));
        state.Work.Days[key] = new long[]{60 * TimeSpan.TicksPerMinute,50 * TimeSpan.TicksPerMinute,50 * TimeSpan.TicksPerMinute,50 * TimeSpan.TicksPerMinute};
        for (int i = 0; i < 8; i++)state.Work.Trees.Add(new PlantedTree { Day = key, Category = i % 4, Species = i % 4 });
        WithController(app, Path.Combine(output, "scenery"), state, delegate (DesktopController d, Window main, StateStore store)
        {
            Page(main, "ForestNav");var view = Journal(main);
            var seasons = E<ComboBox>(view, "GroveSeason");var lights = E<ComboBox>(view, "GroveLight");
            var trees = E<Canvas>(view, "GroveTrees");
            var guests = new HashSet<string>();
            foreach (string style in new[]{"FlatGrove","RaisedGrove"})
            {
                Click(E<Button>(view, style));
                for (int i = 1; i <= 4; i++)
                {
                    seasons.SelectedIndex = i;
                    for (int j = 1; j <= 4; j++)
                    {
                        lights.SelectedIndex = j;
                        Layout(main);
                        Check(trees.Children.Count == 8 && E<Image>(view, "GrowingTree").Visibility == Visibility.Visible &&
                            E<TextBlock>(view, "GrowthPercent").Text.Contains("40%"), "scene switch keeps real and growing trees distinct");
                        var guest = E<Image>(view, "SeasonGuest");
                        if (guest.Visibility == Visibility.Visible) guests.Add((string)guest.ToolTip);
                        var background = E<Image>(view, style == "FlatGrove" ? "FlatScene" : "RaisedScene");
                        Check(background.Source != null && Math.Abs(background.Source.Width - 560) < 1 && Math.Abs(background.Source.Height - 258) < 1, "complete landscape geometry");
                        if (i == j)Render(main, Path.Combine(output, style + "-" + i + ".png"));
                    }
                }
            }
            Check(guests.Count == 3, "deer, rabbit and fireflies can visit this forest");
            Check(store.Load().GroveSeason == 4 && store.Load().GroveLight == 4 && store.Load().Work.Trees.Count == 8, "scene preferences written locally");
            var tree = trees.Children.OfType<Image>().First();
            tree.RaiseEvent(new System.Windows.Input.MouseButtonEventArgs(System.Windows.Input.Mouse.PrimaryDevice, 0, System.Windows.Input.MouseButton.Left)
                { RoutedEvent = UIElement.MouseLeftButtonUpEvent, Source = tree });
            Layout(main);
            Check(E<RadioButton>(main, "CalendarNav").IsChecked == true && E<Expander>(view, "ViewDayTasks").IsExpanded &&
                E<TextBlock>(view, "DayHeading").Text.StartsWith(date.ToString("M月d日")), "tree opens planting day");
            var links = E<StackPanel>(view, "DayTaskLinks").Children.OfType<Button>().ToArray();
            Check(links.Length == 1 && links[0].ToolTip.ToString() == "校对实验结果", "only existing work records are linked");
            Render(main, Path.Combine(output, "森林回忆.png"));Click(links[0]);
            Check(E<RadioButton>(main, "NotesNav").IsChecked == true && E<TextBlock>(main, "NoteHeading").Text == "校对实验结果", "memory links the right journal entry");
        });
    }

    static void HeatAndCalendar(Application app, string output)
    {
        var state = new SavedState{SoundEnabled = false};
        var today = DateTime.Today;
        var start = new DateTime(today.Year, today.Month, 1).AddMonths(-1);
        int[] mins ={0,14,29,30,55,89,90,119,154,179,180,201,291,0,32,221,120,108,0,63,194,25,180,79,96,200,0,130};
        long total = 0;
        for (int i = 0; i < mins.Length; i++)
        {
            if (mins[i] == 0) continue;
            var date = start.AddDays(i).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            int k = i % 4; var day = new long[4]; day[k] = mins[i] * TimeSpan.TicksPerMinute; state.Work.Days[date] = day;
            total += mins[i];
            while (total >= 25)
            {
                state.Work.Trees.Add(new PlantedTree { Day = date, Category = k, Species = k }); total -= 25;
            }
        }
        WithController(app, Path.Combine(output, "heat-calendar"), state, delegate (DesktopController d, Window main, StateStore store)
        {
            Page(main, "CalendarNav");var page = Journal(main);Click(E<Button>(page, "PrevMonth"));Layout(main);
            var shades = mins.Select((v, i) => ((SolidColorBrush)FindDay(page, start.AddDays(i)).Background).Color).ToArray();
            Check(shades.Distinct().Count() == 5 && shades[1] == shades[2] && shades[2] != shades[3] && shades[5] != shades[6] && shades[9] != shades[10],
                "four visible duration bands plus empty dates");
            var empty = FindDay(page, start);
            Check(Visuals<TextBlock>(empty).Count(x => x.Text != "") == 1, "zero work dates contain only a day number");
            var target = FindDay(page, start.AddDays(11));Click(target);
            Check(((SolidColorBrush)target.Background).Color == shades[11] && target.BorderThickness.Left == 2, "selection preserves the shade");
            Render(main, Path.Combine(output, "工时热图.png"));
            Call(d, "ApplyTheme", 2); Render(main, Path.Combine(output, "工时热图-夜间.png"));
            Check(((SolidColorBrush)target.Background).Color != shades[11], "calendar follows the current theme");
        });
    }
}
