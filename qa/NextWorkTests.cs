// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using Forestime;

static partial class JournalOffscreenTests
{
    static void RestWorkEditorControls(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, AutoBreak = true, HideDiaryPrompt = true, DraftTaskName = "校对图注" };
        initial.Notebook.Enabled = true; initial.Notebook.DraftPlan = "统一图例\n核对单位"; initial.Work.Category = 3;
        SavedState finishedRest = null;
        WithController(app, Path.Combine(output, "rest-editor-full"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Click(E<Button>(main, "StartButton"));
            var source = Field<SavedState>(owner, "settings").Notebook.Active;
            source.Items[0].Done = true;
            Click(E<Button>(main, "FinishCountdown")); Click(In<Button>(shown.Last()).Single(b => b.Name == "OtherRestChoices")); Layout(shown.Last()); Click(ActionButton(shown.Last(), "休息 1 分钟"));
            var timer = Field<TimerEngine>(owner, "engine"); timer.Tick(timer.DeadlineUtc); Call(owner, "Complete");
            var popup = shown.Last(); var originalContent = popup.Content;
            var deadline = timer.DeadlineUtc;
            Render(popup, Path.Combine(output, "休息结束编辑入口.png"));
            Click(ActionButton(popup, "编辑下一项")); Layout(popup);
            var card = (Border)popup.Content;
            var name = E<TextBox>(card, "DraftName"); var plan = E<TextBox>(card, "DraftPlan");
            var category = E<ComboBox>(card, "DraftCategory"); var duration = E<TextBox>(card, "DraftDuration");
            Check(card != originalContent && name.Text == "校对图注" && plan.Text == "核对单位" && category.SelectedIndex == 3 && duration.Text == "00:25:00",
                "the resting reminder edits the existing draft in the same window with only outstanding items");
            duration.Text = "00:88:00"; Click(E<Button>(card, "RunDraft"));
            Check(popup.Content == card && timer.IsBreak && E<DockPanel>(card, "FeedbackRow").Visibility == Visibility.Visible && store.Load().NextWork.Duration == "00:25:00",
                "invalid duration leaves the editor and the saved draft intact");
            Click(ActionButton(popup, "45 分钟")); category.SelectedIndex = 2; plan.Text = "核对单位\n补写分析";
            Click(E<Button>(card, "SaveDraft")); Layout(popup);
            finishedRest = store.Load();
            Check(popup.Content == originalContent && finishedRest.PendingReminder && timer.State == RunState.Completed && timer.DeadlineUtc == deadline &&
                finishedRest.NextWork.Duration == "00:45:00" && finishedRest.NextWork.Category == 2 && finishedRest.NextWork.Plan.Contains("补写分析") &&
                finishedRest.NextWork.PlanEdited && finishedRest.NextWork.PreviousRoundId == source.Id,
                "save-only updates the single queued draft and preserves the completed rest and plan association");
            Check(In<Button>(popup).Single(b => b.Name == "ReminderNextWork").Content.ToString().Contains("45 分钟") &&
                E<TextBox>(main, "NextWorkPlan").Text.Contains("补写分析"), "the main page and reminder immediately show saved edits");
            Click(ActionButton(popup, "编辑下一项")); card = (Border)popup.Content;
            E<TextBox>(card, "DraftName").Text = "临时改名"; Click(E<Button>(card, "CancelDraft"));
            Check(store.Load().NextWork.Name == "校对图注" && timer.State == RunState.Completed, "cancelling discards the uncommitted changes");
        });
        WithController(app, Path.Combine(output, "rest-editor-restart"), finishedRest, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown); Call(owner, "ShowReminder", false);
            var popup = shown.Last(); Click(ActionButton(popup, "编辑下一项")); Layout(popup);
            var card = (Border)popup.Content;
            Check(E<TextBox>(card, "DraftDuration").Text == "00:45:00" && E<TextBox>(card, "DraftPlan").Text.Contains("补写分析"),
                "the saved draft can be opened again after restarting at rest completion");
            E<TextBox>(card, "DraftName").Text = "检查分析段落"; E<TextBox>(card, "DraftDuration").Text = "00:12:34";
            Render(popup, Path.Combine(output, "休息弹窗编辑下一项.png"));
            var start = E<Button>(card, "RunDraft"); Click(start); Click(start);
            var saved = store.Load();
            Check(saved.Timer.State == (int)RunState.Running && !saved.Timer.IsBreak && !saved.PendingReminder && saved.NextWork == null &&
                saved.Timer.DurationMs == 754000 && saved.Notebook.Active.Title == "检查分析段落" && saved.Notebook.Active.StartCategory == 2 &&
                saved.Notebook.Active.Plan.Contains("补写分析") && saved.Notebook.Entries.Count == 2 && saved.Notebook.Entries[0].DoneCount == 1 &&
                saved.Notebook.Active.RoundKey != saved.Notebook.Entries[0].RoundKey, "save and start consumes the revised draft once as a new named task");
        });
        WithController(app, Path.Combine(output, "rest-editor-mini"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Click(E<Button>(main, "StartButton")); Click(E<Button>(main, "BreakButton"));
            var timer = Field<TimerEngine>(owner, "engine"); var interrupted = store.Load();
            Call(owner, "EnsureMiniWidget"); var mini = Field<Window>(owner, "mini"); mini.Left = 90; mini.Top = 90;
            Call(owner, "RenderMini", DateTime.UtcNow); Call(owner, "SetMiniHover", false);
            var edit = E<Button>(mini, "MiniEditNext");
            Check(edit.Visibility == Visibility.Collapsed, "the resting mini editor action is tucked away at rest");
            Call(owner, "SetMiniHover", true); Check(edit.Visibility == Visibility.Visible, "hover reveals the mini editor action");
            double width = mini.Width, height = mini.Height; double left = mini.Left, top = mini.Top;
            Click(edit); Layout(mini);
            var slot = E<ContentControl>(mini, "MiniWorkCard"); var card = (Border)slot.Content;
            E<TextBox>(card, "DraftName").Text = "下一段阅读"; E<TextBox>(card, "DraftPlan").Text = "读引言\n摘录问题";
            Click(ActionButton(mini, "15 分钟"));
            timer.Tick(timer.DeadlineUtc); Call(owner, "Complete"); var corner = shown.Last();
            Check(!corner.ShowActivated && corner.WindowStartupLocation == WindowStartupLocation.Manual && slot.Content == card &&
                E<TextBox>(card, "DraftName").Text == "下一段阅读", "expiry during mini editing keeps the typed draft and raises a quiet reminder");
            Render(mini, Path.Combine(output, "迷你窗编辑下一项.png"));
            Click(E<Button>(card, "SaveDraft"));
            Check(slot.Visibility == Visibility.Collapsed && mini.Width == width && mini.Height == height && mini.Left == left && mini.Top == top &&
                store.Load().NextWork.Name == "下一段阅读" && store.Load().NextWork.Duration == "00:15:00", "the mini returns to its exact compact position and size after saving");
            var cornerContent = corner.Content; double cornerHeight = corner.Height;
            Click(ActionButton(corner, "编辑下一项")); card = (Border)corner.Content;
            E<TextBox>(card, "DraftName").Text = "尚未提交的新名"; E<TextBox>(main, "NextWorkName").Text = "主窗更新的预设";
            Click(E<Button>(card, "SaveDraft"));
            Check(E<Button>(card, "ReloadDraft").Visibility == Visibility.Visible && E<TextBox>(card, "DraftName").Text == "尚未提交的新名",
                "a concurrent edit is reported without overwriting either visible input");
            Click(E<Button>(card, "ReloadDraft"));
            Check(E<TextBox>(card, "DraftName").Text == "主窗更新的预设", "reload reads the current draft");
            E<TextBox>(card, "DraftPlan").Text = "读方法部分"; Click(E<Button>(card, "SaveDraft"));
            Check(corner.Content == cornerContent && corner.Height == cornerHeight, "the corner reminder returns to its compact layout");
            Click(ActionButton(corner, "继续原工作")); var resumed = store.Load();
            Check(!timer.IsBreak && resumed.Notebook.Active.Id == interrupted.Notebook.Active.Id && resumed.Work.Category == 3 &&
                resumed.NextWork.Name == "主窗更新的预设" && resumed.NextWork.Plan == "读方法部分" &&
                resumed.Timer.DurationMs == interrupted.Timer.SuspendedWork.DurationMs, "resuming the interrupted work preserves the separately edited next task");
            Call(owner, "SetMiniHover", true);
            Check(edit.Visibility == Visibility.Collapsed, "the mini no longer offers rest editing once work resumes");
        });
        WithController(app, Path.Combine(output, "rest-editor-retry"), finishedRest, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown); Call(owner, "ShowReminder", false);
            var live = Field<SavedState>(owner, "settings"); live.Notebook.HidePlan = true;
            var popup = shown.Last(); Click(ActionButton(popup, "编辑下一项")); var card = (Border)popup.Content;
            Check(E<StackPanel>(card, "PlanFields").Visibility == Visibility.Collapsed, "the editor respects the hidden plan preference");
            E<TextBox>(card, "DraftName").Text = "保存后继续";
            using (File.Open(Path.Combine(store.DirectoryPath, "state.json"), FileMode.Open, FileAccess.Read, FileShare.Read))
                Click(E<Button>(card, "RunDraft"));
            Check(popup.Content == card && live.PendingReminder && live.NextWork.Name == "校对图注" && E<TextBox>(card, "DraftName").Text == "保存后继续",
                "a failed write preserves the prior draft, stopped timer and entered text for retry");
            Click(E<Button>(card, "SaveDraft"));
            Check(store.Load().NextWork.Name == "保存后继续" && store.Load().NextWork.Plan.Contains("补写分析"), "retry succeeds and retains a hidden plan");
        }, true);
    }

    static void NextWorkControls(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false };
        initial.Work.Category = 3; initial.Notebook.Enabled = true;
        initial.DraftTaskName = "旧实验"; initial.Notebook.DraftPlan = "检查重复运行";
        SavedState resting = null;
        WithController(app, Path.Combine(output, "prepare-during-break"), initial, delegate(DesktopController owner, Window main, StateStore store) {
            Click(E<Button>(main, "StartButton")); var original = store.Load().Notebook.Active;
            Click(E<Button>(main, "BreakButton")); var begin = store.Load();
            var category = E<ComboBox>(main, "CategoryPicker");
            Check(begin.Timer.IsBreak && E<StackPanel>(main, "NextWorkPanel").Visibility == Visibility.Visible && category.IsEnabled, "rest exposes next category and name");
            E<TextBox>(main, "NextWorkName").Text = "阅读园艺手册"; E<TextBox>(main, "NextWorkPlan").Text = "读方法部分\n整理一条批注";
            category.SelectedIndex = 2;
            resting = store.Load();
            Check(resting.NextWork.Category == 2 && resting.NextWork.Name == "阅读园艺手册" && resting.NextWork.Plan.Contains("方法"), "queued type, name and plan persisted");
            Check(resting.Work.Category == 3 && resting.Timer.DeadlineTicks == begin.Timer.DeadlineTicks && resting.Notebook.Active.Id == original.Id &&
                resting.Notebook.Active.Plan == "检查重复运行" && resting.Notebook.Active.WorkTicks == begin.Notebook.Active.WorkTicks,
                "preparing work preserves current rest, suspended identity, work accounting and plan");
            Render(main, Path.Combine(output, "next-work.png"));
            Click(E<Button>(main, "BreakButton")); var resumed = store.Load();
            Check(!resumed.Timer.IsBreak && resumed.Notebook.Active.Id == original.Id && resumed.Work.Category == 3 &&
                resumed.NextWork.Name == "阅读园艺手册" && category.SelectedIndex == 3, "resume original and keep queued work");
            Click(E<Button>(main, "ResetButton"));
            Check(E<TextBox>(main, "TaskNameBox").Text == "阅读园艺手册" && E<TextBox>(main, "TimerPlanBox").Text.Contains("批注") && category.SelectedIndex == 2,
                "queued values visible before the next ordinary start");
            Click(E<Button>(main, "StartButton")); var next = store.Load();
            Check(next.Notebook.Active.Title == "阅读园艺手册" && next.Notebook.Active.StartCategory == 2 && next.Notebook.Active.Plan.Contains("方法") &&
                next.NextWork == null && next.Notebook.Entries.Count == 2 && next.Work.Category == 2, "normal start consumes queue once");
        });
        WithController(app, Path.Combine(output, "rest-draft-reopen"), resting, delegate(DesktopController owner, Window main, StateStore store) {
            Check(E<TextBox>(main, "NextWorkName").Text == "阅读园艺手册" && E<ComboBox>(main, "CategoryPicker").SelectedIndex == 2, "reopen mid-break restores queued fields");
            var flags = BindingFlags.NonPublic | BindingFlags.Instance;
            var make = typeof(DesktopController).GetMethod("BuildReminderWindow", flags);
            Window reminder = (Window)make.Invoke(owner, new object[]{ false });
            Render(reminder, Path.Combine(output, "prepared-reminder.png"));
            var launch = Visuals<Button>((FrameworkElement)reminder.Content).Single(b => b.Name == "ReminderNextWork");
            Click(launch); var result = store.Load();
            Check(result.Notebook.Latest.Title == "阅读园艺手册" && result.Notebook.Latest.StartCategory == 2 &&
                result.Notebook.Entries[0].Outcome == NoteOutcome.EndedEarly && result.Timer.SuspendedWork == null, "rest reminder starts prepared task instead of resuming interrupted session");
            reminder.Close();
        });
        var normal = new SavedState { SoundEnabled = false };
        normal.Notebook.Enabled = false; var timer = new TimerEngine(); timer.StartCountdown(300000,"休息 5 分钟",DateTime.UtcNow,true); normal.Timer=timer.Snapshot();
        WithController(app, Path.Combine(output, "rest-without-notes"), normal, delegate(DesktopController owner, Window main, StateStore store) {
            Check(E<StackPanel>(main,"NextPlanPanel").Visibility == Visibility.Collapsed && E<StackPanel>(main,"NextWorkPanel").Visibility == Visibility.Visible, "name and type work even with optional notebook off");
            E<TextBox>(main,"NextWorkName").Text = "待删除"; E<ComboBox>(main,"CategoryPicker").SelectedIndex = 2;
            Click(E<Button>(main,"ClearNextWork"));
            Check(store.Load().NextWork == null && E<TextBox>(main,"NextWorkName").Text == "" && E<ComboBox>(main,"CategoryPicker").SelectedIndex == 0, "clear only the queued draft");
            E<TextBox>(main,"NextWorkName").Text = "整理来信"; E<ComboBox>(main,"CategoryPicker").SelectedIndex = 1;
            Click(E<Button>(main,"StartPreparedWork")); var started=store.Load();
            Check(started.Timer.TaskName == "整理来信" && started.Work.Category == 1 && !started.Timer.IsBreak && started.Notebook.Entries.Count==0, "regular rest can launch a named task without enabling notes");
        });
        var unnamed = new SavedState { SoundEnabled = false };
        unnamed.Notebook.Enabled = true; var record = new TimerEngine(null, unnamed.Notebook);
        DateTime then = DateTime.UtcNow.AddHours(-1); record.StartCountdown(1000, "喝水", then); record.Tick(then.AddSeconds(1));
        unnamed.Timer = record.Snapshot();
        WithController(app, Path.Combine(output, "live-note-title"), unnamed, delegate(DesktopController owner, Window main, StateStore store) {
            Page(main,"NotesNav"); Render(main, Path.Combine(output,"names-initial.png"));
            var list=E<ListBox>(main,"NoteList"); var editor=E<TextBox>(main,"NoteResult");
            editor.Text="春日花园导览校对\n调整单位";
            Check(E<TextBlock>(main,"NoteHeading").Text == "春日花园导览校对" && ((TaskEntry)list.SelectedItem).Title=="春日花园导览校对", "detail and selected row rename on input before saving");
            Render(main,Path.Combine(output,"note-name.png"));
            Check(Visuals<TextBlock>(list).Any(t=>t.Text=="春日花园导览校对"), "realized list-row label updates");
            Click(E<Button>(main,"SaveTaskNote")); Check(store.Load().Notebook.Latest.Title=="春日花园导览校对", "same title after reloading");
            Click(E<Button>(main,"ExportTaskNotes"));
            var json=File.ReadAllText(Directory.GetFiles(Path.Combine(store.DirectoryPath,"exports"),"*.jsonl").Single());
            Check(json.Contains("\"任务名\":\"春日花园导览校对\""), "export has the actual updated title");
        });
        var inheritance = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, DraftDurationMs = 2700000, DraftTaskName = "模型验证" };
        inheritance.Work.Category = 1; inheritance.Notebook.Enabled = true; inheritance.Notebook.DraftPlan = "核对结果\n整理下一步";
        SavedState inheritanceOptOut = null;
        WithController(app, Path.Combine(output, "inherit-previous-work"), inheritance, delegate(DesktopController owner, Window main, StateStore store) {
            Click(E<Button>(main, "StartButton"));
            string original = store.Load().Notebook.Active.Id;
            Click(E<Button>(main, "BreakButton"));
            var prefilled = store.Load();
            Check(prefilled.NextWork != null && prefilled.NextWork.Name == "模型验证" && prefilled.NextWork.Plan == "核对结果\n整理下一步" &&
                prefilled.NextWork.Category == 1 && prefilled.NextWork.Duration == "00:45:00" && prefilled.Notebook.Active.Id == original,
                "rest defaults to the previous task's name, plan, category and planned duration without replacing the suspended task");
            Render(main, Path.Combine(output, "inherit-work.png"));
            main.Width = 960; main.Height = 770; Render(main, Path.Combine(output, "inherit-work-small.png"));
            CheckBoxClick(E<CheckBox>(main, "AutoInheritWork"), false);
            Check(store.Load().DisableWorkInheritance && store.Load().NextWork.Name == "模型验证", "switching off inheritance keeps an existing draft");
            Click(E<Button>(main, "ClearNextWork"));
            Call(owner, "UpdateView");
            Check(store.Load().NextWork == null && E<TextBox>(main, "NextWorkName").Text == "", "clearing the current prefill does not immediately recreate it");
            inheritanceOptOut = store.Load();
            Click(E<Button>(main, "InheritLastWork"));
            Check(store.Load().NextWork.Name == "模型验证" && store.Load().DisableWorkInheritance, "manual inheritance works even when automatic inheritance is off");
            E<TextBox>(main, "NextWorkName").Text = "新的自定义任务";
            E<TextBox>(main, "NextWorkPlan").Text = "另外的计划";
            E<ComboBox>(main, "CategoryPicker").SelectedIndex = 2;
            Click(E<Button>(main, "InheritLastWork"));
            Check(store.Load().NextWork.Name == "新的自定义任务" && Equals(E<Button>(main, "InheritLastWork").Content, "确认替换"),
                "manual inheritance asks before replacing a prepared draft");
            Click(E<Button>(main, "InheritLastWork"));
            Check(store.Load().NextWork.Name == "模型验证" && store.Load().NextWork.Plan == "核对结果\n整理下一步" && store.Load().NextWork.Category == 1,
                "explicit confirmation restores the previous task settings");
            var source = Field<SavedState>(owner, "settings").Notebook.Active;
            source.Items[0].Done = true;
            Check(E<TextBox>(main, "NextWorkPlan").Text == "整理下一步", "an untouched draft tracks a check made during rest");
            Click(E<Button>(main, "BreakButton"));
            Check(store.Load().Notebook.Active.Id == original && store.Load().NextWork.Name == "模型验证", "resuming the original task preserves the inherited next task");
            Click(E<Button>(main, "ResetButton"));
            Click(E<Button>(main, "StartButton"));
            var continued = store.Load();
            Check(continued.Notebook.Entries.Count == 2 && continued.Notebook.Active.Id != original && continued.Notebook.Active.Title == "模型验证" &&
                continued.Notebook.Active.Plan == "整理下一步" && continued.Notebook.Entries[0].DoneCount == 1 && continued.Notebook.Active.DoneCount == 0 &&
                String.IsNullOrEmpty(continued.Notebook.Active.Result) && continued.Timer.DurationMs == 2700000,
                "starting the inherited task creates a separate record without copying completed checkmarks or results");
        });
        WithController(app, Path.Combine(output, "inherit-disabled-reopen"), inheritanceOptOut, delegate(DesktopController owner, Window main, StateStore store) {
            Check(store.Load().DisableWorkInheritance && store.Load().NextWork == null && E<CheckBox>(main, "AutoInheritWork").IsChecked == false,
                "disabled inheritance and cleared draft persist across a restart during break");
            Click(E<Button>(main, "InheritLastWork"));
            Check(store.Load().NextWork.Name == "模型验证", "the last task can still be inherited manually after reopening");
        });
        var completed = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        completed.Notebook.Enabled = true; completed.Notebook.DraftPlan = "已完成的计划";
        var previous = new TimerEngine(null, completed.Notebook);
        DateTime past = DateTime.UtcNow.AddHours(-1);
        previous.StartCountdown(900000, "喝水", past, "整理文献");
        previous.Tick(past.AddMinutes(15));
        completed.Notebook.Latest.ReviewCategory = 2;
        completed.Timer = previous.Snapshot();
        var alreadyWritten = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, DraftTaskName = "提前写的新任务", Timer = completed.Timer,
            Notebook = completed.Notebook };
        alreadyWritten.Notebook.DraftPlan = "不应被覆盖";
        WithController(app, Path.Combine(output, "inherit-preserves-existing-draft"), alreadyWritten, delegate(DesktopController owner, Window main, StateStore store) {
            var saved = store.Load();
            Check(saved.NextWork == null && saved.DraftTaskName == "提前写的新任务" && saved.Notebook.DraftPlan == "不应被覆盖",
                "existing name and plan win over automatic inheritance on reopening");
            Click(E<Button>(main, "InheritLastWork"));
            Check(store.Load().NextWork == null && Equals(E<Button>(main, "InheritLastWork").Content, "确认替换"),
                "explicit replacement of an ordinary pre-start draft also requires confirmation");
            Click(E<Button>(main, "InheritLastWork"));
            saved = store.Load();
            Check(saved.NextWork.Name == "整理文献" && saved.NextWork.Category == 2 && saved.NextWork.Duration == "00:15:00" &&
                saved.NextWork.Plan == "已完成的计划", "manual inheritance takes the corrected type and planned duration from the most recent completed work");
        });
        var noNotes = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, DraftTaskName = "当前工作", MiniCaptionChoice = (int)MiniCaptionMode.TaskName };
        WithController(app, Path.Combine(output, "inherit-without-notes"), noNotes, delegate(DesktopController owner, Window main, StateStore store) {
            Click(E<Button>(main, "StartButton")); Click(E<Button>(main, "BreakButton"));
            var saved = store.Load();
            Check(!saved.Notebook.Enabled && saved.Notebook.Entries.Count == 0 && saved.NextWork.Name == "当前工作" &&
                saved.NextWork.Duration == "00:25:00" && saved.NextWork.Plan == "", "an interrupted named task can be inherited without enabling task records");
            Check(!saved.LastInheritedWork.Contains("当前工作"), "inheritance marker does not retain task text after the draft is cleared");
        });
        var enabledMidTask = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, DraftTaskName = "刚刚的工作", MiniCaptionChoice = (int)MiniCaptionMode.TaskName };
        enabledMidTask.Notebook.Entries.Add(completed.Notebook.Entries[0]);
        WithController(app, Path.Combine(output, "inherit-enabled-mid-task"), enabledMidTask, delegate(DesktopController owner, Window main, StateStore store) {
            Click(E<Button>(main, "StartButton")); Page(main, "NotesNav");
            CheckBoxClick(E<CheckBox>(main, "EnableTaskNotes"), true);
            Page(main, "TimerNav"); Click(E<Button>(main, "BreakButton"));
            Check(store.Load().NextWork.Name == "刚刚的工作" && store.Load().NextWork.Plan == "",
                "enabling task records during an unrecorded timer does not inherit an unrelated older task");
        });
    }
}
