// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Documents;
using Forestime;

static partial class JournalOffscreenTests
{
    static void DirectContinuationWindows(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true, DraftDurationMs = 900000,
            PendingReminder = true, PendingBreakOffer = true };
        initial.Notebook.Enabled = true;
        initial.Notebook.DraftPlan = "对齐图例\n检查刻度";
        var timer = new TimerEngine(null, initial.Notebook);
        DateTime start = DateTime.UtcNow.AddMinutes(-26);
        timer.StartCountdown(1500000, SavedState.DefaultReminder, start, "核对图表");
        Check(timer.Tick(start.AddMinutes(25)), "fixture completes the original round at its deadline");
        initial.Timer = timer.Snapshot();
        initial.NextWork = new NextWorkDraft { Name = "另一项工作", Plan = "收集参考资料", Category = 3, Duration = "00:45:00", PlanEdited = true };
        initial.DraftTaskName = "提前输入的任务名";
        initial.Notebook.DraftPlan = "另一份草稿计划";
        WithController(app, Path.Combine(output, "direct-round"), initial, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            Call(d, "ShowReminder", true);
            var full = shown.Last();
            var next = ActionButton(full, "直接开始下一轮");
            Check(!next.IsDefault && !ActionButton(full, "暂不休息").IsDefault && ActionButton(full, "休息 5 分钟").IsEnabled,
                "continuation and skip are both opt-in, including on Enter");
            var notebook = Field<SavedState>(d, "settings").Notebook;
            var source = notebook.Latest;
            source.Items[0].Done = true;
            In<ComboBox>(full).Single(p => p.Name == "FinishWorkCategory").SelectedIndex = 1;
            In<TextBox>(full).Single(p => p.Name == "FinishNoteResult").Text = "已对齐图例";
            Render(full, Path.Combine(output, "直接开始下一轮.png"));
            var beforeClick = DateTime.UtcNow;
            Click(next);
            var saved = store.Load();
            var active = saved.Notebook.Active;
            Check(saved.Timer.State == (int)RunState.Running && !saved.Timer.IsBreak && !saved.PendingReminder && !saved.PendingBreakOffer &&
                saved.Timer.DurationMs == 1500000 && saved.DraftDurationMs == 900000 && active.Started >= new DateTimeOffset(beforeClick.AddMilliseconds(-1)),
                "a restored deadline popup starts a full new round at click time without entering a rest");
            Check(active.Title == source.Title && active.StartCategory == 1 && active.RoundKey == source.RoundKey && active.PreviousRoundId == source.Id &&
                active.Plan == "检查刻度" && active.DoneCount == 0 && String.IsNullOrEmpty(active.Result), "only pending work and the corrected category carry forward");
            var old = saved.Notebook.Entries[0];
            Check(old.Outcome == NoteOutcome.Finished && old.Ended == source.Ended && old.DoneCount == 1 && old.Result == "已对齐图例" &&
                old.Achievement == WorkResult.Unspecified, "the previous round retains its original end, checks and review result");
            Check(saved.NextWork.Name == "另一项工作" && saved.NextWork.Plan == "收集参考资料" && saved.NextWork.Duration == "00:45:00" &&
                saved.DraftTaskName == "提前输入的任务名" && saved.Notebook.DraftPlan == "另一份草稿计划" && saved.Work.RestDays.Count == 0,
                "a separate prepared task and previously typed draft are preserved");
            Click(next);
            Check(store.Load().Notebook.Entries.Count == 2 && store.Load().Notebook.Active.Id == active.Id,
                "a stale or repeated button click cannot create another round");
        });

        var quiet = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, GentleAlerts = true, AutoBreak = true,
            DisableWorkInheritance = true, DraftTaskName = "阅读实验方法", DraftDurationMs = 900000 };
        WithController(app, Path.Combine(output, "direct-round-corner"), quiet, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            Click(E<Button>(main, "StartButton"));
            Click(E<Button>(main, "FinishCountdown"));
            var corner = shown.Last();
            var next = ActionButton(corner, "继续下一轮");
            Check(!corner.ShowActivated && next.ActualWidth >= 86 && ActionButton(corner, "更多与补记").ActualWidth >= 85,
                "the compact reminder keeps its action buttons visible and does not activate on arrival");
            Render(corner, Path.Combine(output, "角落继续下一轮.png"));
            Click(next);
            var saved = store.Load();
            Check(saved.DisableWorkInheritance && !saved.Notebook.Enabled && saved.Notebook.Entries.Count == 0 &&
                saved.Timer.TaskName == "阅读实验方法" && saved.Timer.DurationMs == 900000 &&
                saved.Timer.State == (int)RunState.Running && !saved.Timer.IsBreak && !saved.PendingReminder,
                "the explicit corner action works with automatic inheritance and task notes disabled");
        });
    }

    static void Workflows114(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, GentleAlerts = true, DraftTaskName = "修订花园图注" };
        initial.Notebook.Enabled = true;
        initial.Notebook.DraftPlan = "核对单位\n调整图例";
        var old = new TaskEntry { Id = Guid.NewGuid().ToString("N"), Started = DateTimeOffset.Now.AddDays(-9),
            Ended = DateTimeOffset.Now.AddDays(-9).AddMinutes(25), Outcome = NoteOutcome.Finished, Result = "此前的调研小结" };
        initial.Notebook.Entries.Add(old);
        SavedState rest = null;
        WithController(app, Path.Combine(output, "focus-flow"), initial, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            Check(E<Button>(main, "StartButton").Content.ToString().Contains("25 分钟"), "start displays chosen duration");
            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(d, "engine");
            var live = Field<SavedState>(d, "settings");
            Check(E<TextBlock>(main, "ActiveTaskLabel").Text == "修订花园图注" && E<TextBlock>(main, "FocusPlanLine").Text.Contains("核对单位") &&
                E<TextBox>(main, "TaskBox").Text == SavedState.DefaultReminder, "task, first pending plan and editable health message are distinct");
            Render(main, Path.Combine(output, "专注计时.png"));
            Click(E<Button>(main, "FinishCountdown"));
            Window corner = shown.Last();
            Check(!corner.ShowActivated && !corner.ShowInTaskbar && corner.WindowStartupLocation == WindowStartupLocation.Manual &&
                In<Button>(corner).Any(b => Equals(b.Content, "休息 5 分钟")) && store.Load().Timer.FinishedByUser, "nonactivating corner offers one-click break");
            Render(corner, Path.Combine(output, "温和提醒.png"));
            Click(ActionButton(corner, "更多与补记"));
            var details = shown.Last();
            Check(details != corner && store.Load().PendingReminder && In<Expander>(details).Single(x => x.Name == "FinishNoteFold").IsExpanded,
                "opening more preserves the pending alert and reveals the original review");
            In<ComboBox>(details).Single(x => x.Name == "FinishAchievement").SelectedIndex = (int)WorkResult.Done;
            var source = live.Notebook.Latest;
            source.Items[0].Done = true;
            In<TextBox>(details).Single(x => x.Name == "FinishNoteResult").Text = "已统一坐标字体";
            Click(ActionButton(details, "休息 5 分钟"));
            Check(timer.IsBreak && store.Load().Notebook.Latest.Achievement == WorkResult.Done && source.EarlyFinish, "committed outcome and early-finish reason survive starting rest");
            Page(main, "NotesNav");
            var list = E<ListBox>(main, "NoteList");
            E<TextBox>(main, "NoteSearch").Text = "坐标字体";
            Check(list.Items.Count == 1 && list.SelectedItem == source, "search indexes outcome text");
            E<TextBox>(main, "NoteSearch").Text = "调整图例"; Check(list.Items.Count == 1 && list.SelectedItem == source, "search indexes start plan");
            E<TextBox>(main, "NoteSearch").Text = "花园"; Check(list.Items.Count == 1 && list.SelectedItem == source, "search indexes task titles");
            E<TextBox>(main, "NoteSearch").Clear();
            E<RadioButton>(main, "FilterToday").IsChecked = true; Check(list.Items.Count == 1, "today filters out the earlier task");
            E<RadioButton>(main, "FilterWeek").IsChecked = true; Check(list.Items.Count == 1, "week uses local Monday");
            E<RadioButton>(main, "FilterPending").IsChecked = true; Check(list.Items.Count == 1, "pending includes ended unreviewed plan");
            source.Reviewed = true; Check(list.Items.Count == 0 && E<TextBlock>(main, "NoNotesTitle").Text.Contains("匹配"), "confirmed review leaves the pending list");
            E<RadioButton>(main, "FilterAll").IsChecked = true;
            list.SelectedItem = source;
            Click(E<Button>(main, "ContinueNote")); Window choose = shown.Last();
            Check(In<ComboBox>(choose).Single().SelectedIndex == 1, "continuing a task defaults to its outstanding items");
            Click(ActionButton(choose, "准备下一轮")); rest = store.Load();
            Check(rest.Timer.IsBreak && rest.NextWork.Plan == "调整图例" && rest.NextWork.PreviousRoundId == source.Id &&
                source.Items.Count == 2 && source.DoneCount == 1, "remaining-only continuation is a separate next-work draft");
            E<TextBox>(main, "NextDuration").Text = "00:45:00";
            SaveController(d); rest = store.Load();
            Check(E<Button>(main, "StartPreparedWork").Content.ToString().Contains("45 分钟"), "rest card follows next duration immediately");
        });
        WithController(app, Path.Combine(output, "focus-return"), rest, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            Click(E<Button>(main, "StartPreparedWork"));
            var next = store.Load();
            var round = next.Notebook.Active;
            Check(round != null && round.PlannedMs == 2700000 && round.Plan == "调整图例" && round.PreviousRoundId != round.Id &&
                round.PreviousRoundId == round.RoundKey && round.DoneCount == 0, "restarted draft launches 45-minute linked round");
            Click(E<Button>(main, "BreakButton")); E<TextBox>(main, "NextWorkName").Text = "阅读植物志";
            E<TextBox>(main, "NextDuration").Text = "00:15:00";
            Check(E<Button>(main, "BreakButton").Content.ToString().Contains("修订花园图注") &&
                E<Button>(main, "StartPreparedWork").Content.ToString().Contains("阅读植物志"), "both rest actions name their respective tasks");
            Render(main, Path.Combine(output, "休息后选择.png"));
            Click(E<Button>(main, "BreakButton"));
            Check(store.Load().Notebook.Active.Id == round.Id && store.Load().NextWork.Name == "阅读植物志", "continuing original retains queued draft");
            Click(E<Button>(main, "FinishCountdown")); Click(ActionButton(shown.Last(), "休息 5 分钟"));
            Page(main, "NotesNav"); Click(E<Button>(main, "RelatedRounds"));
            Check(E<ListBox>(main,"RoundTimeline").Items.Count == 2, "the timeline links both saved records");
            E<ListBox>(main, "RoundTimeline").SelectedIndex = 0;
            Check(((TaskEntry)E<ListBox>(main, "NoteList").SelectedItem).Id == round.PreviousRoundId, "related-round navigation targets exact ID");
            Click(E<Button>(main, "OpenWeekReview"));
            Window weekly = shown.Last();
            var groups = In<Expander>(weekly).ToList();
            Check(groups.Any(g => g.Header.ToString().Contains("提前做完  ·  1")) &&
                groups.Any(g => g.Header.ToString().Contains("跨轮续做  ·  2")) && groups.Any(g => g.Header.ToString().Contains("尚未填写结果  ·  1")),
                "offline weekly review distinguishes manual outcomes, related rounds and missing outcomes");
            var early = groups.First(g => g.Header.ToString().Contains("提前做完"));
            early.IsExpanded = true; Layout(weekly);
            Render(weekly, Path.Combine(output, "本地周复盘.png"));
            Click(In<Button>(weekly).First(b => b.ToolTip as string == "修订花园图注"));
            Check(((TaskEntry)E<ListBox>(main, "NoteList").SelectedItem).Id == round.PreviousRoundId, "weekly metric opens its evidence");

            Call(d, "OpenIdeaInbox");
            E<TextBox>(main, "InboxDraft").Text = "检查横坐标单位"; Click(E<Button>(main, "InboxSave")); Layout(main);
            Click(In<Button>(main).First(b => b.Name == "PlanIdea")); Click(ActionButton(shown.Last(), "追加到计划"));
            Check(store.Load().NextWork.Name == "阅读植物志" && store.Load().NextWork.Plan.EndsWith("检查横坐标单位") &&
                store.Load().Ideas.Entries.Single().Text == "检查横坐标单位", "idea adds to existing plan and keeps original");
            Call(d, "OpenIdeaInbox"); Layout(main);
            Click(In<Button>(main).First(b => b.Name == "RemindIdea")); Window rules = shown.Last(); Layout(rules);
            Check(Input(rules, "提醒事项").Text == "检查横坐标单位" && store.Load().Reminders.Rules.Count == 0,
                "idea appears in the editable reminder form before any rule is created: " + Input(rules, "提醒事项").Text);
            Click(ActionButton(rules, "保存提醒")); Check(store.Load().Reminders.Rules.Values.Single().Text == "检查横坐标单位", "idea reminder uses normal scheduler");
            Click(In<Button>(main).First(b => b.Name == "PlanIdea")); Click(ActionButton(shown.Last(), "替换下一项"));
            Check(store.Load().NextWork.Name == "检查横坐标单位" && store.Load().Ideas.Entries.Count == 1, "explicit replacement uses idea as new task");
            Page(main, "TimerNav"); Click(E<Button>(main, "ResetButton"));
            var cancel = new CancelEventArgs();
            typeof(Window).GetMethod("OnClosing", BindingFlags.NonPublic | BindingFlags.Instance).Invoke(main, new object[] { cancel });
            Check(cancel.Cancel && store.Load().TrayReminderHintSeen, "idle window close keeps the responsible reminder in the tray");
        });

        var single = new SavedState { DraftDurationMs = 2700000, HideDiaryPrompt = true, SoundEnabled = false };
        WithController(app, Path.Combine(output, "snooze-default"), single, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            var timer = Field<TimerEngine>(d, "engine"); Click(E<Button>(main, "StartButton"));
            timer.Tick(timer.DeadlineUtc); Call(d, "Complete");
            Check(ActionButton(shown.Last(), "直接开始下一轮").IsEnabled, "work without a break offer can still continue straight to the next round");
            Click(ActionButton(shown.Last(), "稍后 5 分钟"));
            Click(E<Button>(main, "AddButton"));
            Check(timer.IsReminderDelay && store.Load().DraftDurationMs == 2700000, "snooze plus extension preserves focus default");
            timer.Tick(timer.DeadlineUtc); Call(d, "Complete");
            Check(!In<Button>(shown.Last()).Any(b => b.Name == "ContinueWorkRound"), "snoozed reminders do not offer another work round");
            Click(E<Button>(main, "ResetButton")); Check(E<Button>(main, "StartButton").Content.ToString().Contains("45 分钟"), "post-snooze start still shows 45 minutes");
        });

        var ongoing = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, DraftTaskName = "撰写实验段落" };
        ongoing.Notebook.Enabled = true; ongoing.Notebook.DraftPlan = "整理数据\n解释图表";
        WithController(app, Path.Combine(output, "continue-at-deadline"), ongoing, delegate(DesktopController d, Window main, StateStore store)
        {
            var windows = new List<Window>(); QuietPresenter(d, windows);
            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(d, "engine");
            var source = Field<SavedState>(d, "settings").Notebook.Active;
            source.Items[0].Done = true;
            timer.Tick(timer.DeadlineUtc); Call(d, "Complete"); var finish = windows.Last();
            In<ComboBox>(finish).Single(p => p.Name == "FinishAchievement").SelectedIndex = (int)WorkResult.Continue;
            Click(In<Button>(finish).Single(p => p.Name == "FinishContinue")); var next = windows.Last();
            In<ComboBox>(next).Single().SelectedIndex = 1; var start = ActionButton(next, "现在开始");
            Check(start.IsEnabled, "pending review for this task permits explicit continuation");
            Click(start); var saved = store.Load();
            Check(saved.Timer.State == (int)RunState.Running && !saved.PendingReminder && saved.Notebook.Active.PreviousRoundId == source.Id &&
                saved.Notebook.Active.Plan == "解释图表" && saved.Notebook.Entries[0].Achievement == WorkResult.Continue,
                "continue from the deadline popup starts only the remaining work and preserves the previous result");
        });

        var overlap = new SavedState { GentleAlerts = true, SoundEnabled = false, AutoBreak = true };
        WithController(app, Path.Combine(output, "corner-overlap"), overlap, delegate(DesktopController d, Window main, StateStore store)
        {
            var windows = new List<Window>(); QuietPresenter(d, windows);
            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(d, "engine");
            var rules = Field<SavedState>(d, "settings").Reminders;
            string device = Field<string>(d, "deviceId");
            DateTime utc = DateTime.UtcNow;
            var prompt = Field<DiaryBook>(d, "diary").Prompts[DateTime.Today.ToString("yyyy-MM-dd")];
            prompt.Draft = new DiaryEntry { Priority = "继续原草稿" }; prompt.DueUtc = utc.Ticks;
            for (int i = 0; i < 2; i++)
            {
                string id = Guid.NewGuid().ToString("N");
                rules.Rules[id] = new ExtraReminder { Id = id, Token = Guid.NewGuid().ToString("N"), Enabled = true, Text = "独立提醒 " + i, FirstUtc = utc.Ticks };
                rules.Owners[id] = new ReminderOwner { Device = device, Term = Guid.NewGuid().ToString("N") };
            }
            timer.Tick(timer.DeadlineUtc); Call(d, "Complete");
            Window corner = windows.Last(); double compact = corner.Height;
            Call(d, "ExtraReminderTick", utc.AddSeconds(1)); Layout(corner);
            Check(corner.Height > compact && In<TextBlock>(corner).Count(t => t.Text.Contains("独立提醒 ")) == 2, "corner expands for both coincident alerts");
            Check(In<Button>(corner).Any(b => b.Content.ToString().Contains("三行日志")), "deferred daily journal shares the alert");
            Click(ActionButton(corner, "更多与补记"));
            Window full = windows.Last(); Layout(full);
            Click(ActionButton(full, "确认这些事项"));
            Check(store.Load().Reminders.Occurrences.Values.All(o => o.Done) && store.Load().PendingBreakOffer, "acknowledging independent alerts leaves focus break choice intact");
            Click(ActionButton(full, "休息 5 分钟")); Check(store.Load().Timer.IsBreak, "normal break starts after combined alerts");
        });
    }

    static void GroveAndReading114(Application app, string output)
    {
        var scene = new SavedState { HideDiaryPrompt = true, SoundEnabled = false };
        string day = DateTime.Today.ToString("yyyy-MM-dd");
        scene.Work.Days[day] = Enumerable.Repeat(TimeSpan.FromMinutes(75).Ticks, 4).ToArray();
        for (int i = 0; i < 12; i++) scene.Work.Trees.Add(new PlantedTree { Day = day, Category = i % 4, Species = i % 4 });
        SavedState bookmark = null; string caption = null;
        WithController(app, Path.Combine(output, "grove-reading"), scene, delegate(DesktopController d, Window main, StateStore store)
        {
            Page(main, "ForestNav"); Grid view = Journal(main);
            Render(main, Path.Combine(output, "林地-平面.png"));
            Click(E<Button>(view, "RaisedGrove")); var trees = E<Canvas>(view, "GroveTrees");
            Check(store.Load().IsometricGrove && trees.Children.Count == 12 && E<Canvas>(view, "RaisedLandscape").Visibility == Visibility.Visible &&
                E<Canvas>(view, "FlatLandscape").Visibility == Visibility.Collapsed, "relief view reuses all twelve actual trees");
            Render(main, Path.Combine(output, "林地-立体.png")); var first = trees.Children[0];
            Call(Field<JournalPages>(d, "journal"), "Refresh", DateTime.Today);
            Check(first == trees.Children[0], "static forest does not rebuild frames");
            Click(E<Button>(view, "TodayGrove")); Check(trees.Children.Count == 12 && E<Canvas>(view, "RaisedLandscape").Visibility == Visibility.Visible,
                "today and all share the chosen style");
            Click(E<Button>(view, "FlatGrove")); Click(E<Button>(view, "RaisedGrove"));
            Check(store.Load().Work.Trees.Count == 12 && store.Load().Work.Trees.Select(t => t.Species).SequenceEqual(scene.Work.Trees.Select(t => t.Species)),
                "switching views does not change stats");
            Call(d, "EnsureMiniWidget"); Window mini = Field<Window>(d, "mini");
            Call(d, "RenderMini", DateTime.UtcNow); Call(d, "SetMiniHover", true);
            string firstPage = E<TextBlock>(mini, "MiniCaption").Text;
            Click(E<Button>(mini, "HoldReading")); Click(E<Button>(mini, "TurnReading")); caption = E<TextBlock>(mini, "MiniCaption").Text;
            Check(caption != firstPage && caption.Contains("\n") && store.Load().ReadingPaused, "pinned two-line reading can advance without resuming");
            Call(d, "SetMiniHover", false); Check(E<StackPanel>(mini, "MiniReadingTools").Visibility == Visibility.Collapsed, "reading controls recede after hover");
            bookmark = store.Load();
        });
        WithController(app, Path.Combine(output, "reading-return"), bookmark, delegate(DesktopController d, Window main, StateStore store)
        {
            Page(main, "ForestNav"); Check(E<Canvas>(Journal(main), "RaisedLandscape").Visibility == Visibility.Visible, "forest style survives restart");
            Call(d, "EnsureMiniWidget"); Window mini = Field<Window>(d, "mini"); Call(d, "RenderMini", DateTime.UtcNow);
            Check(E<TextBlock>(mini, "MiniCaption").Text == caption && store.Load().ReadingPaused, "reading reopens on same held pair");
            Call(d, "SetMiniHover", true); Click(E<Button>(mini, "HoldReading"));
            Check(!store.Load().ReadingPaused, "reading resumes independently of timer");
        });

        var clock = ClockState(false); var last = clock.Notebook.Latest;
        last.Result = "图例定稿";
        WithController(app, Path.Combine(output, "hour-links"), clock, delegate(DesktopController d, Window main, StateStore store)
        {
            Page(main, "CalendarNav"); Grid view = Journal(main);
            Click((Button)E<UniformGrid>(view, "WorkHours").Children[10]);
            var row = E<StackPanel>(view, "HourRows").Children.OfType<Button>().Single();
            Check(((TextBlock)row.Content).Text.Contains("10:00–10:05") && ((TextBlock)row.Content).Text.Contains("图例定稿"), "hour clips cross-hour work and resolves exact task");
            Render(main, Path.Combine(output, "月历时段.png")); Click(row);
            Check(((TaskEntry)E<ListBox>(main, "NoteList").SelectedItem).Id == last.Id, "hour opens original task record");
            Page(main, "CalendarNav"); Click((Button)E<UniformGrid>(view, "WorkHours").Children[12]);
            Check(!E<StackPanel>(view, "HourRows").Children.OfType<Button>().Any(), "unlinked time does not point to an unrelated record");
        });
    }
}
