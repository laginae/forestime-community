// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Forestime;

// 使用独立配置和 WPF 路由事件，始终不 Show 窗口、不发送鼠标或键盘输入。
static partial class JournalOffscreenTests
{
    static int checks;
    static void Check(bool pass, string message) { checks++; if (!pass) throw new Exception(message); }
    static void Click(Button button) { button.RaiseEvent(new RoutedEventArgs(Button.ClickEvent, button)); }
    static IEnumerable<T> Visuals<T>(DependencyObject root) where T : DependencyObject
    {
        if (root is T) yield return (T)root;
        for (int i = 0; i < VisualTreeHelper.GetChildrenCount(root); i++)
            foreach (T found in Visuals<T>(VisualTreeHelper.GetChild(root, i))) yield return found;
    }
    static void CheckBoxClick(CheckBox box, bool value)
    {
        box.SetCurrentValue(ToggleButton.IsCheckedProperty, (bool?)value);
        box.RaiseEvent(new RoutedEventArgs(ButtonBase.ClickEvent, box));
    }
    static T E<T>(FrameworkElement root, string name) where T : FrameworkElement
    {
        T value = (T)root.FindName(name);
        if (value == null) throw new Exception("Missing control " + name);
        return value;
    }
    static void Page(Window main, string nav) { E<RadioButton>(main, nav).IsChecked = true; }
    static Grid Journal(Window main) { return (Grid)E<ContentControl>(main, "JournalHost").Content; }
    static Window MainWindow(DesktopController owner)
    {
        return (Window)typeof(DesktopController).GetField("window", BindingFlags.Instance | BindingFlags.NonPublic).GetValue(owner);
    }
    static Button FindDay(Grid journal, DateTime wanted)
    {
        foreach (Button button in E<UniformGrid>(journal, "MonthDays").Children)
            if (button.Visibility == Visibility.Visible && (DateTime)button.Tag == wanted) return button;
        throw new Exception("Date not present in calendar: " + wanted);
    }
    static void Render(Window window, string file)
    {
        FrameworkElement content = (FrameworkElement)window.Content;
        Size size = new Size(window.Width, window.Height);
        content.Measure(size); content.Arrange(new Rect(size)); content.UpdateLayout();
        RenderTargetBitmap bitmap = new RenderTargetBitmap((int)Math.Ceiling(size.Width), (int)Math.Ceiling(size.Height), 96, 96, PixelFormats.Pbgra32);
        bitmap.Render(content);
        PngBitmapEncoder png = new PngBitmapEncoder();
        png.Frames.Add(BitmapFrame.Create(bitmap));
        using (FileStream stream = File.Create(file)) png.Save(stream);
    }
    static void WithWindow(Application app, string directory, SavedState initial, Action<Window, StateStore> action)
    {
        WithController(app, directory, initial, delegate(DesktopController owner, Window main, StateStore store) { action(main, store); });
    }
    static void WithController(Application app, string directory, SavedState initial, Action<DesktopController, Window, StateStore> action, bool expectSaveError = false, Action<string> prepare = null)
    {
        if (Directory.Exists(directory)) throw new Exception("Use a new test profile.");
        using (InstanceLease lease = InstanceLease.TryAcquire(directory))
        {
            Check(lease != null, "exclusive QA profile");
            StateStore store = new StateStore(directory);
            Check(store.Save(initial), "write fixture");
            if (prepare != null) prepare(directory);
            Func<string, string> fixtureDestination = delegate(string name)
            {
                string exports = Path.Combine(directory, "exports");
                Directory.CreateDirectory(exports);
                return Path.Combine(exports, name);
            };
            using (DesktopController owner = new DesktopController(app, store, lease, Path.Combine(directory, "logs"), fixtureDestination))
            {
                Window main = MainWindow(owner);
                action(owner, main, store);
                Check(!main.IsVisible, "all checks ran offscreen");
                Check(File.Exists(Path.Combine(directory, "errors.log")) == expectSaveError, "only the intentional save-failure fixture logs an application error");
            }
        }
    }

    static void LiveTransitions(Window main, StateStore store)
    {
        Page(main, "ForestNav"); Grid page = Journal(main);
        Check(E<Grid>(main, "TimerPage").Visibility == Visibility.Collapsed && E<Grid>(page, "ForestPage").Visibility == Visibility.Visible, "forest is a separate page");
        Check(E<Canvas>(page, "GroveTrees").Children.Count == 0, "unearned trees are absent");
        Click(E<Button>(page, "SettingsButton"));
        Grid row = (Grid)E<StackPanel>(page, "SpeciesRows").Children[2];
        ((ComboBox)row.Children[1]).SelectedIndex = 3;
        Page(main, "TimerNav");
        E<ComboBox>(main, "CategoryPicker").SelectedIndex = 2;
        Click(E<Button>(main, "StartButton"));
        Thread.Sleep(550);
        Page(main, "ForestNav");
        Check(E<Canvas>(page, "GroveTrees").Children.Count == 1, "one real work threshold renders one tree");
        Page(main, "CalendarNav");
        Button today = FindDay(page, DateTime.Today);
        Click(today);
        Check(E<TextBlock>(page, "DayTrees").Text.Contains("1 棵") && E<TextBlock>(page, "MonthTrees").Text.Contains("1 棵"), "calendar sees tree immediately");
        Click(E<Button>(page, "PrevMonth"));
        Check(E<TextBlock>(page, "MonthTrees").Text.Contains("0 棵"), "empty month has no trees");
        Click(E<Button>(page, "ThisMonth"));
        Check(E<TextBlock>(page, "DayTrees").Text.Contains("1 棵"), "today button restores calendar selection");
        Page(main, "TimerNav");
        Click(E<Button>(main, "BreakButton"));
        Thread.Sleep(90);
        Page(main, "CalendarNav"); Click(E<Button>(page, "ReviewButton")); Click(E<Button>(page, "ExportMonth"));
        string ongoing = Path.Combine(store.DirectoryPath, "exports", "森时复盘-" + DateTime.Today.ToString("yyyy-MM") + ".csv");
        string[] latest = File.ReadAllLines(ongoing);
        Check(decimal.Parse(latest[latest.Length - 1].Split(',')[3], CultureInfo.InvariantCulture) > 0, "export includes the currently running break before it ends");
        Page(main, "TimerNav");
        Click(E<Button>(main, "BreakButton")); Click(E<Button>(main, "StartButton"));
        SavedState saved = store.Load();
        Check(saved.Timer.State == (int)RunState.Paused && !saved.Timer.IsBreak, "navigation preserves working timer and immediate-break flow");
        Check(saved.Work.Category == 2 && saved.Work.SpeciesForCategory[2] == 3, "category and species settings are persisted through UI");
        Check(saved.Work.Trees.Count == 1 && saved.Work.Trees[0].Species == 3 && saved.Work.Trees[0].Category == 2, "tree carries chosen species and work category");
        Check(saved.Work.Days[DateTime.Today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)][2] > 0, "work goes to selected daily category");
        E<ComboBox>(main, "CategoryPicker").SelectedIndex = WorkStatistics.CategoryNames.Length;
        Page(main, "ForestNav");
        Check(E<TextBlock>(page, "TreeRule").Text.Contains("不计工时") && E<Image>(page, "NextTreeIcon").Visibility == Visibility.Collapsed, "forest explains untracked timers");
        Click(E<Button>(page, "SettingsButton"));
    }

    static void ReviewControls(Window main, StateStore store, string output)
    {
        Page(main, "TimerNav"); Click(E<Button>(main, "StartButton"));
        Page(main, "CalendarNav");
        Grid page = Journal(main);
        string directory = store.DirectoryPath;
        string automatic = Path.Combine(directory, "logs", ReviewLog.AutomaticName);
        SavedState before = store.Load();
        Check(before.History.Count > 0 && before.Timer.State == (int)RunState.Running, "reset fixture has historical reminders and a running timer");
        Check(File.Exists(automatic), "automatic CSV exists before opening review tools");
        Click(E<Button>(page, "ReviewButton"));
        Check(E<ScrollViewer>(page, "ReviewTools").Visibility == Visibility.Visible && E<TextBlock>(page, "ReviewLocation").Text.Contains("每日复盘.csv"), "review panel shows actual automatic path");
        Click(E<Button>(page, "ExportMonth")); Click(E<Button>(page, "ExportAll"));
        string manual = Path.Combine(directory, "exports", "森时复盘-全部.csv");
        string monthly = Path.Combine(directory, "exports", "森时复盘-" + DateTime.Today.ToString("yyyy-MM") + ".csv");
        Check(File.Exists(manual) && File.Exists(monthly), "actual export handlers wrote both selected paths offscreen");
        string frozen = File.ReadAllText(manual);
        Check(frozen.Contains("休息时长_秒") && frozen.Contains("自由专注_秒"), "exported file has explicit duration units");
        File.Copy(manual, Path.Combine(output, "示例-每日复盘.csv"));
        Click(E<Button>(page, "PrevMonth")); Click(E<Button>(page, "ExportMonth"));
        string earlier = Path.Combine(directory, "exports", "森时复盘-" + DateTime.Today.AddMonths(-1).ToString("yyyy-MM") + ".csv");
        Check(File.Exists(earlier), "month export follows the month selected on the calendar");
        Click(E<Button>(page, "ThisMonth"));
        string temp = Path.Combine(directory, "state.json.tmp"); File.WriteAllText(temp, "an abandoned state write");
        Click(E<Button>(page, "ClearTemp"));
        Check(!File.Exists(temp) && store.Load().Work.Trees.Count == before.Work.Trees.Count && File.ReadAllText(manual) == frozen, "cache button leaves statistics and manual file intact");
        Render(main, Path.Combine(output, "review.png"));
        Click(E<Button>(page, "RequestReset"));
        Check(E<Border>(page, "ResetPrompt").Visibility == Visibility.Visible && store.Load().Work.Trees.Count == before.Work.Trees.Count, "first reset click only requests confirmation");
        Render(main, Path.Combine(output, "reset-prompt.png"));
        Click(E<Button>(page, "CancelReset"));
        Check(store.Load().Work.Trees.Count == before.Work.Trees.Count && E<Border>(page, "ResetPrompt").Visibility == Visibility.Collapsed, "cancel keeps the entire forest");
        Click(E<Button>(page, "RequestReset")); Page(main, "ForestNav"); Click(E<Button>(page, "ConfirmReset"));
        Check(store.Load().Work.Trees.Count == before.Work.Trees.Count, "leaving the page cancels stale reset confirmation");
        Page(main, "CalendarNav"); Click(E<Button>(page, "ReviewButton"));
        Click(E<Button>(page, "RequestReset")); Click(E<Button>(page, "ConfirmReset"));
        SavedState cleared = store.Load();
        Check(cleared.Work.Trees.Count == 0 && cleared.Work.Days.Count == 0 && cleared.Work.RestDays.Count == 0 && cleared.History.Count == 0, "confirmation clears the persisted historical ledger");
        Check(cleared.Timer.State == (int)RunState.Running && cleared.Timer.DeadlineTicks == before.Timer.DeadlineTicks, "confirmed UI reset preserves the active timer and deadline");
        Check(File.ReadAllLines(automatic).Length == 2 && File.ReadAllText(manual) == frozen, "confirmed reset replaces automatic CSV and keeps frozen manual export");
        Page(main, "ForestNav");
        Check(E<Canvas>(page, "GroveTrees").Children.Count == 0 && E<TextBlock>(page, "PlantedCount").Text.Contains("0 棵"), "forest view invalidates old plot after reset");
    }

    static void RecentReminderControls(Window main, StateStore store, string output)
    {
        Button request = E<Button>(main, "RequestClearReminders"), confirm = E<Button>(main, "ConfirmClearReminders");
        StackPanel prompt = E<StackPanel>(main, "ClearRemindersPrompt"), list = E<StackPanel>(main, "HistoryList");
        Check(request.Visibility == Visibility.Visible && E<TextBlock>(main, "HistoryCount").Text == "已保留 20 条" && list.Children.Count == 5,
            "reminders header distinguishes the retained total from the five displayed rows");
        Render(main, Path.Combine(output, "recent-reminders.png"));
        Click(request);
        Check(prompt.Visibility == Visibility.Visible && E<TextBlock>(main, "ClearRemindersQuestion").Text.Contains("20") && store.Load().History.Count == 20, "request shows full count without clearing");
        Click(E<Button>(main, "CancelClearReminders")); Click(confirm);
        Check(prompt.Visibility == Visibility.Collapsed && store.Load().History.Count == 20, "cancel invalidates the pending clear");
        Click(request); Page(main, "CalendarNav"); Page(main, "TimerNav"); Click(confirm);
        Check(store.Load().History.Count == 20, "navigation cancels pending reminder clear");
        Click(request); Page(main, "AlarmTab"); Click(confirm);
        Check(request.Visibility == Visibility.Visible && store.Load().History.Count == 20, "alarm mode offers its own clear action and closes the prior confirmation");
        Click(request); Page(main, "StopwatchTab"); Click(request); Click(confirm);
        Check(request.Visibility == Visibility.Collapsed && prompt.Visibility == Visibility.Collapsed && store.Load().History.Count == 20, "stopwatch laps do not expose a reminder clear action");

        Click(E<Button>(main, "StartButton")); Click(E<Button>(main, "AddButton")); Click(E<Button>(main, "BreakButton"));
        SavedState before = store.Load();
        Check(before.Timer.IsBreak && before.Timer.State == (int)RunState.Running && before.Timer.SuspendedWork != null && before.Laps.Count == 1, "active break has a suspended stopwatch and a lap");
        Click(request);
        main.Width = main.MinWidth; main.Height = main.MinHeight;
        Render(main, Path.Combine(output, "recent-reminders-confirm.png"));
        Grid header = (Grid)prompt.Parent;
        TextBlock title = E<TextBlock>(main, "HistoryTitle");
        Check(title.ActualWidth >= title.DesiredSize.Width && prompt.TranslatePoint(new Point(0, 0), header).X >= title.DesiredSize.Width &&
            prompt.TranslatePoint(new Point(prompt.ActualWidth, 0), header).X <= header.ActualWidth + 1, "confirmation and title fit the compact header");
        Click(confirm);
        SavedState after = store.Load();
        Check(after.History.Count == 0 && request.Visibility == Visibility.Collapsed && list.Children.Count == 1 &&
            ((TextBlock)list.Children[0]).Text == "还没有提醒记录。", "confirmed clear removes all twenty persisted reminders and updates the empty list");
        Check(after.Timer.IsBreak && after.Timer.DeadlineTicks == before.Timer.DeadlineTicks && after.Timer.SuspendedWork.ElapsedMs == before.Timer.SuspendedWork.ElapsedMs &&
            after.Laps.SequenceEqual(before.Laps) && after.DraftTask == before.DraftTask, "clear preserves active break, stopwatch, lap and task");
        string yesterday = DateTime.Today.AddDays(-1).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        Check(after.Work.Trees.Count == before.Work.Trees.Count && after.Work.Days[yesterday].SequenceEqual(before.Work.Days[yesterday]) &&
            after.Work.RestDays[yesterday] == before.Work.RestDays[yesterday] && after.Work.ReviewId == before.Work.ReviewId, "work, rest, trees and review log survive reminder clear");
        Click(request); Click(confirm);
        Check(prompt.Visibility == Visibility.Collapsed && store.Load().History.Count == 0, "empty list ignores repeated actions");
        Click(E<Button>(main, "BreakButton"));
        Check(E<TextBlock>(main, "HistoryTitle").Text == "计次记录" && E<TextBlock>(main, "HistoryCount").Text == "1 段", "continuing work restores the existing lap list");
    }

    static SavedState Sample(DateTime today)
    {
        SavedState state = new SavedState { SoundEnabled = false, DraftTask = "整理实验记录" };
        state.Work.RestTrackingStarted = new DateTimeOffset(today.AddDays(-10).AddHours(9)).ToString("O", CultureInfo.InvariantCulture);
        state.History.Add(new ReminderRecord { Task = "独立示例", Time = "11-16 08:15", Detail = "倒计时" });
        long total = 0;
        for (int ago = 19; ago >= 0; ago--)
        {
            if (ago % 7 == 4) continue;
            DateTime day = today.AddDays(-ago);
            string key = day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            if (ago <= 10) state.Work.RestDays[key] = (ago % 5 + 2) * TimeSpan.TicksPerMinute;
            long[] times = new long[4]; state.Work.Days[key] = times;
            for (int j = 0; j < 2; j++)
            {
                int category = (ago + j + 1) % 4;
                long ticks = ((ago * 11 + j * 17) % 34 + 8) * TimeSpan.TicksPerMinute;
                long before = total / WorkStatistics.TreeTicks;
                times[category] += ticks; total += ticks;
                for (long n = before; n < total / WorkStatistics.TreeTicks; n++)
                    state.Work.Trees.Add(new PlantedTree { Day = key, Category = category, Species = category });
            }
        }
        return state;
    }

    static void Toggle(Window main, string name, bool value)
    {
        CheckBox box = E<CheckBox>(main, name); box.IsChecked = value;
        box.RaiseEvent(new RoutedEventArgs(ButtonBase.ClickEvent, box));
    }

    static void WorkNoteControls(Application app, string output)
    {
        WithWindow(app, Path.Combine(output, "task-notes"), new SavedState { SoundEnabled = false }, delegate(Window main, StateStore store)
        {
            Check(E<StackPanel>(main, "TimerPlanPanel").Visibility == Visibility.Collapsed, "existing timer starts without a plan field");
            Page(main, "NotesNav");
            Check(E<Grid>(main, "NotesPage").Visibility == Visibility.Visible && !E<Button>(main, "ExportTaskNotes").IsEnabled, "empty notebook exposes the opt-in setting");
            Toggle(main, "EnableTaskNotes", true); Page(main, "TimerNav");
            TextBox draft = E<TextBox>(main, "TimerPlanBox");
            Check(E<StackPanel>(main, "TimerPlanPanel").Visibility == Visibility.Visible, "opted-in timer accepts a plan before starting");
            string plan = "比较两组实验数据\r\n核对模型输出\r\n绘制结果图";
            draft.Text = plan; E<TextBox>(main, "TaskNameBox").Text = "实验结果复核"; E<TextBox>(main, "TaskBox").Text = "起来喝水";
            Click(E<Button>(main, "ExpandPlan"));
            Check(draft.Height >= 190 && draft.MaxLength == 32000 && draft.AcceptsReturn, "draft expands into a long multiline editor");
            Render(main, Path.Combine(output, "task-plan.png"));
            Click(E<Button>(main, "StartButton"));
            SavedState state = store.Load(); string id = state.Notebook.Active.Id;
            Check(state.Notebook.Active.Plan == plan && state.Notebook.Active.TaskName == "实验结果复核" && state.Timer.Task == "起来喝水" && draft.Text == "", "named plan is attached once and remains separate from reminder");
            Click(E<Button>(main, "BreakButton")); Click(E<Button>(main, "BreakButton"));
            Click(E<Button>(main, "OpenTaskNote"));
            Check(E<Grid>(main, "NotesPage").Visibility == Visibility.Visible && ((TaskEntry)E<ListBox>(main, "NoteList").SelectedItem).Id == id, "active work shortcut follows the task through a break");
            Check(((TaskEntry)E<ContentControl>(main, "NoteChecklist").Content).Plan == plan, "history shows the original plan as checklist");
            E<TextBox>(main, "NoteResult").Text = "已校验第一组\r\n第二组待核对";
            Page(main, "TimerNav");
            Check(store.Load().Notebook.Active.Result.Contains("第二组待核对"), "navigating away saves edits without an explicit save");
            Click(E<Button>(main, "ResetButton")); Page(main, "NotesNav");
            Check(store.Load().Notebook.Latest.Outcome == NoteOutcome.EndedEarly, "early-ended task stays editable");
            Toggle(main, "ShowPlanOption", false); Page(main, "TimerNav");
            Check(E<StackPanel>(main, "TimerPlanPanel").Visibility == Visibility.Collapsed, "plan shortcut can be disabled independently");
            Page(main, "StopwatchTab"); Click(E<Button>(main, "StartButton"));
            Check(E<Button>(main, "FinishStopwatchNote").Visibility == Visibility.Visible, "stopwatch offers an explicit finish action");
            Click(E<Button>(main, "FinishStopwatchNote"));
            Check(E<Grid>(main, "NotesPage").Visibility == Visibility.Visible && store.Load().Notebook.Latest.Outcome == NoteOutcome.Finished, "finishing a stopwatch opens its own editable record");
            ListBox list = E<ListBox>(main, "NoteList"); list.SelectedIndex = 1;
            E<TextBox>(main, "NoteResult").Text = "两组均已核对\r\n已整理偏差原因。";
            Render(main, Path.Combine(output, "plan-before-review.png"));
            ContentControl checklist = E<ContentControl>(main, "NoteChecklist");
            CheckBox[] steps = Visuals<CheckBox>(checklist).Where(b => b.DataContext is PlanItem).ToArray();
            Check(steps.Length == 3, "three actual checkbox rows are rendered for three planned items");
            CheckBoxClick(steps[0], true); CheckBoxClick(steps[1], true);
            CheckBoxClick(Visuals<CheckBox>(checklist).Single(b => b.Name == "ReviewConfirmed"), true);
            Click(E<Button>(main, "SaveTaskNote")); Click(E<Button>(main, "ExportTaskNotes"));
            string export = Directory.GetFiles(Path.Combine(store.DirectoryPath, "exports"), "*.jsonl").Single();
            Check(File.ReadAllLines(export).Length == 2 && store.Load().Notebook.Entries[0].Result.Contains("偏差原因"), "old entry can be revised and exported independently");
            TaskEntry reviewed = store.Load().Notebook.Entries[0];
            Check(reviewed.Plan == plan && reviewed.Reviewed && reviewed.DoneCount == 2 && E<TextBlock>(main, "WeekPlanReview").Text.Contains("2 / 3"), "separate end notes and review survive save and update the weekly denominator");
            Render(main, Path.Combine(output, "work-notes.png"));
            main.Width = main.MinWidth; main.Height = main.MinHeight; Render(main, Path.Combine(output, "work-notes-small.png"));
            Toggle(main, "ShowFinishOption", false); Page(main, "TimerNav");
            Click(E<Button>(main, "StartButton")); Click(E<Button>(main, "FinishStopwatchNote"));
            Check(E<Grid>(main, "TimerPage").Visibility == Visibility.Visible && store.Load().Notebook.Entries.Count == 3, "finish shortcut can be disabled while retaining optional blank tasks");
            Click(E<Button>(main, "StartButton")); Page(main, "NotesNav"); Toggle(main, "EnableTaskNotes", false);
            Check(store.Load().Notebook.Latest.Outcome == NoteOutcome.RecordingStopped && store.Load().Timer.State == (int)RunState.Running, "turning off notes stops only the record");
            Toggle(main, "EnableTaskNotes", true); Page(main, "TimerNav"); Click(E<Button>(main, "ResetButton"));
            Check(store.Load().Notebook.Entries.Count == 4, "re-enabling midway does not backfill an active timer");
        });

        SavedState completed = new SavedState { SoundEnabled = false, AutoBreak = true, PendingReminder = true, PendingBreakOffer = true };
        completed.Notebook.Enabled = true; completed.Notebook.DraftPlan = "阅读结果段\n标出需要补证的两处结论";
        long startMs = DateTime.UtcNow.AddMinutes(-5).Ticks / TimeSpan.TicksPerMillisecond;
        DateTime start = new DateTime(startMs * TimeSpan.TicksPerMillisecond + 4321, DateTimeKind.Utc);
        TimerEngine timer = new TimerEngine(null, completed.Notebook);
        timer.StartCountdown(60000, "活动一下", start); timer.Tick(start.AddMinutes(1));
        completed.Timer = timer.Snapshot();
        WithController(app, Path.Combine(output, "task-finish"), completed, delegate(DesktopController owner, Window main, StateStore store)
        {
            var presented = new List<Window>(); QuietPresenter(owner, presented);
            Call(owner, "ShowReminder", true); Window popup = presented.Single();
            Grid content = (Grid)((ScrollViewer)((Border)popup.Content).Child).Content;
            Expander fold = content.Children.OfType<Expander>().Single();
            Check(fold.Visibility == Visibility.Visible && fold.IsExpanded && !popup.IsVisible, "completion editor opens expanded by default in the original reminder");
            fold.IsExpanded = true; StackPanel body = (StackPanel)(fold.Content is ScrollViewer ? ((ScrollViewer)fold.Content).Content : fold.Content); TextBox box = body.Children.OfType<TextBox>().Single(field=>field.Name=="FinishNoteResult"); box.Text = "完成结果段第一轮批注。";
            Render(popup, Path.Combine(output, "finish-note.png"));
            ContentControl checks = body.Children.OfType<ContentControl>().Single(c => c.Name == "FinishChecklist");
            CheckBoxClick(Visuals<CheckBox>(checks).First(b => b.DataContext is PlanItem), true);
            CheckBoxClick(Visuals<CheckBox>(checks).Single(b => b.Name == "ReviewConfirmed"), true);
            Page(main, "NotesNav");
            Toggle(main, "ExpandFinishOption", false);
            Check(!fold.IsExpanded && store.Load().Notebook.CollapseFinish, "default collapse is editable and persisted");
            Toggle(main, "ExpandFinishOption", true);
            Check(fold.IsExpanded && !store.Load().Notebook.CollapseFinish, "restoring the expansion preference updates the open reminder");
            var finishCategory = Visuals<ComboBox>(body).Single(c => c.Name == "FinishWorkCategory");
            finishCategory.SelectedIndex = 2;
            Check(store.Load().Notebook.Latest.ReviewCategory == 2 && E<ComboBox>(main, "NoteCategory").SelectedIndex == 2, "changing type at completion updates history");
            E<ComboBox>(main, "NoteCategory").SelectedIndex = 3;
            Check(finishCategory.SelectedIndex == 3 && store.Load().Notebook.Latest.CategoryName == "写作实验", "record and popup reflect the same corrected category");
            Check(E<TextBox>(main, "NoteResult").Text == box.Text, "completion note is available in history immediately");
            Check(((TaskEntry)E<ContentControl>(main, "NoteChecklist").Content).DoneCount == 1 && E<TextBlock>(main, "WeekPlanReview").Text.Contains("1 / 2"), "popup checks and confirmation immediately agree with the history page");
            E<TextBox>(main, "NoteResult").Text = "已补充两处图注"; Check(box.Text == "已补充两处图注", "two visible editors follow the same task");
            Toggle(main, "ShowFinishOption", false); Check(fold.Visibility == Visibility.Collapsed, "disabling completion editor applies to the open reminder");
            Toggle(main, "ShowFinishOption", true);
            Click(In<Button>(popup).Single(b => b.Name == "FinishRestNow"));
            SavedState saved = store.Load(); Check(saved.Timer.IsBreak && saved.Notebook.Entries.Count == 1 && saved.Notebook.Latest.Result == "已补充两处图注", "ordinary break choice commits completion note without creating a second task");
        });
    }

    static void QuickIdeaControls(Application app, string output)
    {
        WithController(app, Path.Combine(output, "quick-ideas"), new SavedState { SoundEnabled = false, DraftTask = "起身喝水", Mottos = new MottoPreferences { SutrasInstalled = true } },
            delegate(DesktopController owner, Window main, StateStore store)
        {
            const BindingFlags flags = BindingFlags.Instance | BindingFlags.NonPublic;
            Type type = typeof(DesktopController);
            type.GetMethod("EnsureMiniWidget", flags).Invoke(owner, null);
            var mini = (Window)type.GetField("mini", flags).GetValue(owner);
            mini.Left = 36; mini.Top = 40;
            Action paint = delegate { type.GetMethod("RenderMini", flags).Invoke(owner, new object[] { DateTime.UtcNow }); };
            var menu = (System.Windows.Forms.ToolStripMenuItem[])type.GetField("miniCaptionItems", flags).GetValue(owner);
            Action<int> choose = delegate(int index) {
                menu[index].PerformClick();
                main.Dispatcher.Invoke(System.Windows.Threading.DispatcherPriority.Background, new Action(delegate { }));
                paint();
            };
            Check(!mini.IsVisible && E<Button>(mini, "MiniQuickIdea").Visibility == Visibility.Collapsed, "compact widget hides quick capture until hover");
            choose(1); Check(E<TextBlock>(mini, "MiniCaption").Text == "按照自己的节奏来。" && menu[1].Checked, "actual appearance menu switches to motto");
            choose(2); E<TextBox>(main, "TaskNameBox").Text = "比较样本分布"; paint();
            Check(E<Grid>(main, "TaskNamePanel").Visibility == Visibility.Visible && E<TextBlock>(mini, "MiniCaption").Text == "比较样本分布" &&
                store.Load().MiniCaptionChoice == 2 && !store.Load().Notebook.Enabled, "task captions work independently of work-note recording");
            Click(E<Button>(main, "StartButton")); long due = store.Load().Timer.DeadlineTicks;
            paint(); Render(mini, Path.Combine(output, "mini-task.png"));
            Action<bool> hover = delegate(bool enter) { mini.RaiseEvent(new System.Windows.Input.MouseEventArgs(System.Windows.Input.Mouse.PrimaryDevice, 0) {
                RoutedEvent = enter ? UIElement.MouseEnterEvent : UIElement.MouseLeaveEvent }); };
            hover(true);
            Check(E<Button>(mini, "MiniQuickIdea").Visibility == Visibility.Visible && E<Grid>(mini, "MiniDial").Visibility == Visibility.Collapsed, "hover replaces the small dial with the capture pen");
            Render(mini, Path.Combine(output, "mini-hover.png"));
            double compactWidth = mini.Width, compactHeight = mini.Height;
            Click(E<Button>(mini, "MiniQuickIdea")); TextBox draft = E<TextBox>(mini, "MiniIdeaDraft");
            Check(E<Border>(mini, "MiniIdeaCard").Visibility == Visibility.Visible && !E<Button>(mini, "MiniIdeaSave").IsEnabled && mini.Width >= 300, "compact card expands to a usable independent editor");
            draft.Text = "休息时核实参考文献\r\n找一下原始图表"; hover(false);
            Check(E<Border>(mini, "MiniIdeaCard").Visibility == Visibility.Visible, "leaving the widget does not discard an open edit");
            Click(E<Button>(mini, "MiniIdeaClose"));
            Check(store.Load().Ideas.Draft == draft.Text && store.Load().Ideas.Entries.Count == 0 && mini.Width == compactWidth && mini.Height == compactHeight, "closing keeps the draft and restores compact size");
            hover(true); Click(E<Button>(mini, "MiniQuickIdea"));
            Render(mini, Path.Combine(output, "mini-capture.png")); Click(E<Button>(mini, "MiniIdeaSave")); Click(E<Button>(mini, "MiniIdeaSave"));
            SavedState saved = store.Load();
            Check(saved.Ideas.Pending == 1 && saved.Ideas.Entries[0].TaskName == "比较样本分布" && saved.Ideas.Draft == "" && saved.Timer.DeadlineTicks == due &&
                saved.Notebook.Entries.Count == 0 && mini.Left == 36 && mini.Top == 40 && !mini.IsVisible && !main.IsVisible, "saving once preserves timer, anchor and separate inbox");
            Click(E<Button>(main, "BreakButton")); paint();
            Check(E<TextBlock>(mini, "MiniCaption").Text == "休息中 · 比较样本分布" && E<Button>(main, "BreakIdeas").Visibility == Visibility.Visible, "break displays original task and a pending-ideas shortcut");
            Click(E<Button>(main, "BreakIdeas"));
            Render(main, Path.Combine(output, "idea-inbox.png"));
            Check(E<Border>(main, "IdeaBody").Visibility == Visibility.Visible && E<ListBox>(main, "IdeaList").Items.Count == 1, "rest shortcut opens pending ideas");
            CheckBoxClick(Visuals<CheckBox>(E<ListBox>(main, "IdeaList")).First(), true);
            Check(store.Load().Ideas.Pending == 0 && E<ListBox>(main, "IdeaList").Items.Count == 0, "handling removes the item from pending");
            E<RadioButton>(main, "IdeasHandled").IsChecked = true; Render(main, Path.Combine(output, "ideas-handled.png"));
            Click(E<Button>(main, "ExportTaskNotes"));
            string file = Directory.GetFiles(Path.Combine(store.DirectoryPath, "exports"), "森时随手记-*.jsonl").Single();
            Check(File.ReadAllLines(file).Length == 1 && File.ReadAllText(file).Contains("核实参考文献"), "ideas export is separate from work plans and contains the complete thought");
            CheckBoxClick(Visuals<CheckBox>(E<ListBox>(main, "IdeaList")).First(), false);
            Check(store.Load().Ideas.Pending == 1 && !store.Load().Ideas.Entries[0].Handled.HasValue, "handled idea can return to the pending list");
            Page(main, "TimerNav"); Click(E<Button>(main, "BreakButton")); paint();
            Check(E<TextBlock>(mini, "MiniCaption").Text == "比较样本分布", "original task name returns after rest");
            choose(0); Check(E<TextBlock>(mini, "MiniCaption").Text == "起身喝水", "automatic mode preserves the original reminder behaviour");
        });
        WithController(app, Path.Combine(output, "idea-retry"), new SavedState { SoundEnabled = false }, delegate(DesktopController owner, Window main, StateStore store)
        {
            Page(main, "NotesNav"); Click(E<Button>(main, "SwitchIdeaInbox"));
            TextBox draft = E<TextBox>(main, "InboxDraft"); draft.Text = "把问题留到休息时";
            using (File.Open(Path.Combine(store.DirectoryPath, "state.json"), FileMode.Open, FileAccess.Read, FileShare.Read))
                Click(E<Button>(main, "InboxSave"));
            Check(draft.Text == "把问题留到休息时" && E<ListBox>(main, "IdeaList").Items.Count == 0 &&
                E<TextBlock>(main, "InboxStatus").Text.Contains("保存失败"), "failed commit retains the idea draft and creates no phantom item");
            Click(E<Button>(main, "InboxSave")); Render(main, Path.Combine(output, "idea-retry.png"));
            Check(store.Load().Ideas.Pending == 1 && draft.Text == "", "retry persists one idea and clears the draft");
            using (File.Open(Path.Combine(store.DirectoryPath, "state.json"), FileMode.Open, FileAccess.Read, FileShare.Read))
                CheckBoxClick(Visuals<CheckBox>(E<ListBox>(main, "IdeaList")).First(), true);
            Check(store.Load().Ideas.Pending == 1 && E<ListBox>(main, "IdeaList").Items.Count == 1, "failed handling keeps the idea in the pending list");
        }, true);
    }

    static Window MottoWindow(DesktopController owner)
    {
        object editor = typeof(DesktopController).GetMethod("EnsureMottoEditor", BindingFlags.Instance | BindingFlags.NonPublic).Invoke(owner, null);
        return (Window)editor.GetType().GetProperty("View").GetValue(editor, null);
    }
    static void MottoControls(Application app, string output)
    {
        WithController(app, Path.Combine(output, "motto-library"), new SavedState { SoundEnabled = false, DraftTaskName = "整理周报", Mottos = new MottoPreferences { SutrasInstalled = true } },
            delegate(DesktopController owner, Window main, StateStore store)
        {
            const BindingFlags flags = BindingFlags.Instance | BindingFlags.NonPublic;
            var menu = (System.Windows.Forms.ToolStripMenuItem[])typeof(DesktopController).GetField("miniCaptionItems", flags).GetValue(owner);
            var parent = (System.Windows.Forms.ToolStripMenuItem)menu[0].OwnerItem;
            Check(parent.Text == "显示文字" && menu.Length == 4 && parent.DropDownItems.Cast<System.Windows.Forms.ToolStripItem>().Any(item => item.Text.Contains("轮播设置")),
                "real mini, tray and main appearance menu exposes alternating mode and editor");
            Window editor = MottoWindow(owner);
            Check(!editor.IsVisible && E<TextBox>(editor, "MottoLines").Text == MottoPreferences.DefaultText, "old fixed motto is available in the editor");
            Click(E<Button>(editor, "RemoveGroup"));
            Check(E<ListBox>(editor, "MottoGroups").Items.Count == 1 && E<TextBox>(editor, "MottoLines").Text == "", "deleting the last group leaves an editable empty group");
            Click(E<Button>(editor, "CancelMottos"));
            Check(store.Load().Mottos.Groups[0].Lines.Single() == MottoPreferences.DefaultText, "cancel discards group deletion");
            editor = MottoWindow(owner);
            E<TextBox>(editor, "GroupNameBox").Text = "写作";
            E<TextBox>(editor, "MottoLines").Text = "先写清问题。\r\n\r\n写完一段，再回头修改。";
            Click(E<Button>(editor, "AddGroup")); E<TextBox>(editor, "GroupNameBox").Text = "学习";
            E<TextBox>(editor, "MottoLines").Text = "带着问题阅读。\r\n用自己的话复述。";
            Click(E<Button>(editor, "GroupUp"));
            Check(((MottoGroup)E<ListBox>(editor, "MottoGroups").Items[0]).Name == "学习", "group ordering follows the move action");
            Click(E<Button>(editor, "GroupDown"));
            ListBox groups = E<ListBox>(editor, "MottoGroups"); groups.SelectedIndex = 0;
            Check(E<ComboBox>(editor, "FirstMotto").Items.Count == 2 && E<TextBox>(editor, "MottoLines").Text.Contains("再回头"), "group switching preserves all nonblank lines");
            E<ComboBox>(editor, "CaptionMode").SelectedIndex = (int)MiniCaptionMode.Motto;
            E<ComboBox>(editor, "FirstMotto").SelectedIndex = 1;
            Check(!E<Button>(editor, "NextPreview").IsEnabled && E<TextBlock>(editor, "MottoPreview").Text == "写完一段，再回头修改。", "fixed preview uses the selected sentence");
            E<ComboBox>(editor, "CaptionMode").SelectedIndex = (int)MiniCaptionMode.Alternating;
            E<ComboBox>(editor, "MottoOrderBox").SelectedIndex = (int)MottoOrder.AllGroups;
            Check(E<TextBlock>(editor, "MottoPreview").Text == "整理周报", "alternating preview starts with the actual task name");
            Click(E<Button>(editor, "NextPreview")); Check(E<TextBlock>(editor, "MottoPreview").Text == "写完一段，再回头修改。", "next preview honors the selected starting motto");
            Click(E<Button>(editor, "NextPreview")); Click(E<Button>(editor, "NextPreview"));
            Check(E<TextBlock>(editor, "MottoPreview").Text == "带着问题阅读。", "preview crosses into the next group");
            Render(editor, Path.Combine(output, "motto-settings.png"));
            editor.Width = editor.MinWidth; editor.Height = editor.MinHeight; Render(editor, Path.Combine(output, "motto-settings-small.png"));
            E<TextBox>(editor, "MottoSeconds").Text = "0"; Click(E<Button>(editor, "SaveMottos"));
            Check(E<TextBlock>(editor, "MottoStatus").Text.Contains("整数秒") && store.Load().MiniCaptionChoice == 0, "invalid interval cannot commit partial changes");
            E<TextBox>(editor, "MottoSeconds").Text = "1"; Click(E<Button>(editor, "SaveMottos"));
            SavedState saved = store.Load();
            Check(saved.MiniCaptionChoice == 3 && menu[3].Checked && saved.Mottos.Seconds == 1 && saved.Mottos.Groups.Count == 2 &&
                saved.Mottos.Groups[0].FirstLine == 1 && saved.Mottos.Order == (int)MottoOrder.AllGroups && E<Grid>(main, "TaskNamePanel").Visibility == Visibility.Visible,
                "saved settings update real menu, timer name field, and restart values");
            Click(E<Button>(main, "StartButton"));
            long deadline = store.Load().Timer.DeadlineTicks;
            typeof(DesktopController).GetMethod("EnsureMiniWidget", flags).Invoke(owner, null);
            var mini = (Window)typeof(DesktopController).GetField("mini", flags).GetValue(owner);
            var paint = typeof(DesktopController).GetMethod("RenderMini", flags);
            var sequence = new List<string>();
            var clock = System.Diagnostics.Stopwatch.StartNew();
            while (sequence.Count < 4 && clock.ElapsedMilliseconds < 6500)
            {
                paint.Invoke(owner, new object[] { DateTime.UtcNow });
                string caption = E<TextBlock>(mini, "MiniCaption").Text;
                if (sequence.Count == 0 || sequence[sequence.Count - 1] != caption) sequence.Add(caption);
                if (sequence.Count < 4) Thread.Sleep(35);
            }
            Check(sequence.SequenceEqual(new[] { "整理周报", "写完一段，再回头修改。", "整理周报", "带着问题阅读。" }), "actual elapsed time rotates through task and mottos in the rendered widget");
            Check(store.Load().Timer.DeadlineTicks == deadline && !mini.IsVisible && !main.IsVisible, "caption progression preserves the running timer without desktop input");
            editor = MottoWindow(owner); E<TextBox>(editor, "GroupNameBox").Text = "草稿分组";
            menu[2].PerformClick(); main.Dispatcher.Invoke(System.Windows.Threading.DispatcherPriority.Background, new Action(delegate { }));
            Check(E<ComboBox>(editor, "CaptionMode").SelectedIndex == 2 && E<TextBox>(editor, "GroupNameBox").Text == "草稿分组",
                "quick menu updates an open editor without discarding its draft");
            Click(E<Button>(editor, "CancelMottos"));
            Check(store.Load().Mottos.Groups[0].Name == "写作" && store.Load().MiniCaptionChoice == 2, "cancel keeps independent quick-menu changes");
        });
        WithController(app, Path.Combine(output, "motto-retry"), new SavedState { SoundEnabled = false, Mottos = new MottoPreferences { SutrasInstalled = true } }, delegate(DesktopController owner, Window main, StateStore store)
        {
            Window editor = MottoWindow(owner);
            E<TextBox>(editor, "MottoLines").Text = "待保存的句子"; E<ComboBox>(editor, "CaptionMode").SelectedIndex = 1;
            using (File.Open(Path.Combine(store.DirectoryPath, "state.json"), FileMode.Open, FileAccess.Read, FileShare.Read)) Click(E<Button>(editor, "SaveMottos"));
            Check(E<TextBlock>(editor, "MottoStatus").Text.Contains("重试") && E<TextBox>(editor, "MottoLines").Text == "待保存的句子" &&
                store.Load().Mottos.Groups[0].Lines.Single() == MottoPreferences.DefaultText, "failed apply retains the edit and leaves stored preferences intact");
            Click(E<Button>(editor, "SaveMottos"));
            Check(store.Load().Mottos.Groups[0].Lines.Single() == "待保存的句子" && store.Load().MiniCaptionChoice == 1, "retry commits both library and mode");
        }, true);
    }

    static int MainCore(string output, bool upgradeOnly, bool onlyPlanner, bool onlyReview)
    {
        Directory.CreateDirectory(output);
        Application app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
        if(onlyReview){
            DigestControls(app,output);
            KeyTestControls(app,output);
            Console.WriteLine("PASS: "+checks+" evidence and credential UI checks.");
            return 0;
        }
        if(!upgradeOnly&&!onlyPlanner)CheckScope.PreviewOnly(app,output);
        PlannerWindows(app,output);
        FutureWindows(app,output);
        if (onlyPlanner) { Console.WriteLine("PASS: " + checks + " planner checks."); return 0; }
        WalkControls(app, output);
        DiaryClipboardControls(app, output);
        Upgrade119(app, output);
        if (upgradeOnly) { Console.WriteLine("PASS: " + checks + " upgrade checks."); return 0; }
        StickyNoteControls(app, output);
        AutoBreakCenterWindows(app, output);
        FinishPlanControls(app, output);
        WorkClockWindows(app, output);
        PlanReconciliationWindows(app, output);
        GroupedRecordListWindows(app, output);
        EarlierChecksWindows(app, output);
        PracticeWindows(app, output);
        DiaryReportWindows(app, output);
        SavedState nearFirst = new SavedState { SoundEnabled = false };
        nearFirst.Work.Days[DateTime.Today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)] =
            new long[] { WorkStatistics.TreeTicks - TimeSpan.TicksPerMillisecond * 200, 0, 0, 0 };
        WithWindow(app, Path.Combine(output, "threshold-profile"), nearFirst, LiveTransitions);
        QuietMiniWindow(app, output);
        SavedState sample = Sample(DateTime.Today);
        WithWindow(app, Path.Combine(output, "sample-profile"), sample, delegate(Window main, StateStore store)
        {
            Page(main, "ForestNav"); Grid page = Journal(main);
            int lastCount = ((sample.Work.Trees.Count - 1) % 12) + 1;
            Check(E<Canvas>(page, "GroveTrees").Children.Count == lastCount, "latest plot shows its actual trees");
            Click(E<Button>(page, "TodayGrove"));
            string todayKey = DateTime.Today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            int todaysTrees = sample.Work.Trees.Count(t => t.Day == todayKey);
            Check(E<Canvas>(page, "GroveTrees").Children.Count == todaysTrees && E<TextBlock>(page, "PlantedCount").Text == "今日 " + todaysTrees + " 棵",
                "today's grove displays only trees planted on the current day");
            Render(main, Path.Combine(output, "forest-today.png"));
            main.Width = 960; main.Height = 770; Render(main, Path.Combine(output, "forest-today-small.png"));
            main.Width = 1060; main.Height = 830;
            Click(E<Button>(page, "AllGrove"));
            Click(E<Button>(page, "PrevPlot")); Click(E<Button>(page, "PrevWeek"));
            Check(E<Canvas>(page, "GroveTrees").Children.Count == 12, "older plot shows a full set of 12 trees");
            Render(main, Path.Combine(output, "forest.png"));
            Click(E<Button>(page, "SettingsButton"));
            Check(E<StackPanel>(page, "SettingsPanel").Visibility == Visibility.Visible, "tree species editor is reachable");
            Render(main, Path.Combine(output, "species.png")); Click(E<Button>(page, "SettingsButton"));
            Click(E<Button>(page, "NextPlot")); Click(E<Button>(page, "ThisWeek"));
            Check(E<Canvas>(page, "GroveTrees").Children.Count == lastCount, "return to current plot");
            Page(main, "CalendarNav");
            int visible = 0;
            foreach (Button button in E<UniformGrid>(page, "MonthDays").Children) if (button.Visibility == Visibility.Visible) visible++;
            Check(visible == DateTime.DaysInMonth(DateTime.Today.Year, DateTime.Today.Month), "every date in the displayed month has a cell");
            DateTime pick = DateTime.Today.Day > 1 ? DateTime.Today.AddDays(-1) : DateTime.Today;
            Click(FindDay(page, pick));
            Check(E<TextBlock>(page, "DayHeading").Text.StartsWith(pick.ToString("M月d日")), "selected day opens its own breakdown");
            Render(main, Path.Combine(output, "calendar.png"));
            Page(main, "TimerNav"); Render(main, Path.Combine(output, "timer.png"));
            main.Width = main.MinWidth; main.Height = main.MinHeight;
            Page(main, "CalendarNav"); Render(main, Path.Combine(output, "calendar-small.png"));
            JournalPages pages = new JournalPages(new WorkStatistics(new WorkRecords(), TimeZoneInfo.Utc), delegate { });
            DateTime leap = new DateTime(2024, 2, 29);
            pages.Show(true, leap);
            Check(FindDay(pages.View, leap) != null && E<TextBlock>(pages.View, "DayHeading").Text.StartsWith("2月29日"), "leap-day calendar");
            for (int i = 0; i < 2; i++) Click(E<Button>(pages.View, "PrevMonth"));
            Check(E<TextBlock>(pages.View, "MonthTitle").Text == "2023 年 12 月", "previous-month navigation crosses New Year");
            ReviewControls(main, store, output);
        });
        SavedState reminders = Sample(DateTime.Today);
        for (int i = 1; i < 20; i++) reminders.History.Add(new ReminderRecord { Task = "休息提醒 " + i, Detail = "倒计时 5 分钟", Time = "11-16 09:15" });
        WithWindow(app, Path.Combine(output, "recent-reminders-profile"), reminders, delegate(Window main, StateStore store) { RecentReminderControls(main, store, output); });
        WorkNoteControls(app, output);
        QuickIdeaControls(app, output);
        MottoControls(app, output);
        DigestControls(app, output);
        KeyTestControls(app, output);
        NextWorkControls(app, output);
        RestWorkEditorControls(app, output);
        UpgradeControls(app, output);
        ReadingAndEditingWindows(app, output);
        TaskRenamingWindows(app, output);
        ReminderEditingWindows(app, output);
        BreakDelayWindows(app, output);
        TodayGroveControls();
        DiaryLibraryWindows(app, output);
        DirectContinuationWindows(app, output);
        Workflows114(app, output);
        GroveAndReading114(app, output);
        Console.WriteLine("PASS: " + checks + " offscreen timer, reminder, tree and calendar checks.");
        return 0;
    }
    [STAThread]
    static int Main(string[] args)
    {
        try { return MainCore(args[0], args.Length > 1 && args[1] == "upgrade", args.Length > 1 && args[1]=="planner",args.Length>1&&args[1]=="review"); }
        catch (Exception ex) { Console.Error.WriteLine("FAIL: " + ex); return 1; }
    }
}
