// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using Forestime;

static partial class JournalOffscreenTests
{
    static void FinishPlanControls(Application app, string output)
    {
        var state = new SavedState { AutoBreak = true, HideDiaryPrompt = true, SoundEnabled = false };
        state.Notebook.Enabled = true;
        state.Notebook.DraftPlan = "核对数据\n调整图例\n整理附件";
        state.DraftTaskName = "修订实验图";
        WithController(app, Path.Combine(output, "finish-adjust"), state, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(d, "engine");
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(d, "Complete");
            var finish = shown.Last();
            var source = Field<SavedState>(d, "settings").Notebook.Latest;
            source.Items[0].Done = true;
            var fold = In<Expander>(finish).Single(x => x.Name == "FinishNoteFold");
            fold.IsExpanded = false; Layout(finish);
            var adjust = In<Button>(finish).Single(b => b.Name == "FinishAdjustPlan");
            Check(adjust.Visibility == Visibility.Visible && adjust.ActualWidth > 50, "accessible plan action even with note collapsed");
            Click(adjust);
            var manager = shown.Last();
            Check(manager.Topmost && fold.IsExpanded && Field<DateTime?>(d, "autoBreakDueUtc") == null, "editing expands the checklist and stops the buffer");
            Call(d, "TickAutoBreak", DateTime.UtcNow.AddMinutes(1));
            Check(!timer.IsBreak && timer.State == RunState.Completed, "the timer cannot interrupt a review during buffer");
            Click(In<Button>(manager).Where(b => Equals(b.Content, "调整")).ElementAt(1));
            var edit = shown.Last();
            Check(edit.Topmost, "plan editor remains above a topmost completion popup");
            Input(edit, "事项名称").Text = "统一图例字号";
            Input(edit, "本轮实际用时（自填，选填）").Text = "6";
            Click(ActionButton(edit, "保存事项")); Layout(manager);
            Click(In<Button>(manager).Last(b => Equals(b.Content, "调整")));
            edit = shown.Last();
            In<CheckBox>(edit).Single().IsChecked = true;
            Click(ActionButton(edit, "保存事项")); Layout(manager);
            In<Expander>(manager).Single(x => x.Name == "AddPlanFold").IsExpanded = true; Layout(manager);
            var input = In<TextBox>(manager).Single(t => t.Name == "ExtraPlanItems");
            input.Text = "   ";
            Check(!ActionButton(manager, "添加到本轮").IsEnabled, "blank addition is disabled");
            input.Text = "补写图注\r\n交叉核对单位";
            Click(ActionButton(manager, "添加到本轮")); Layout(manager);
            Render(manager, Path.Combine(output, "调整本轮计划.png"));
            Click(ActionButton(manager, "关闭")); Layout(finish);
            var saved = store.Load().Notebook.Latest;
            Check(saved.Plan == state.Notebook.DraftPlan && saved.Items.Count == 5 && saved.Items[0].Done &&
                saved.Items[1].Text == "统一图例字号" && !saved.Items[2].Included && saved.Items[3].Added,
                "original, edited, cancelled and appended rows round-trip through the state store");
            var checks = In<CheckBox>(finish).Where(c => c.DataContext is PlanItem).ToArray();
            Check(checks.Length == 5 && !checks[2].IsEnabled, "live completion checklist rebinds immediately");
            CheckBoxClick(checks[4], true);
            CheckBoxClick(In<CheckBox>(finish).Single(c => c.Name == "ReviewConfirmed"), true);
            In<TextBox>(finish).Single(t => t.Name == "FinishNoteResult").Text = "数据和单位已核对。";
            Render(finish, Path.Combine(output, "收工核对计划.png"));
            Click(ActionButton(finish, "休息 5 分钟"));
            var center = Field<Window>(d, "breakOverlay"); Layout(center);
            Check(store.Load().NextWork.Plan == "统一图例字号" + Environment.NewLine + "补写图注",
                "start break prepares only pending revised items");
            Click(In<Button>(center).Single(b => b.Name == "FinishAdjustPlan"));
            manager = shown.Last();
            Click(In<Button>(manager).Where(b => Equals(b.Content, "调整")).ElementAt(1));
            edit = shown.Last(); Input(edit, "事项名称").Text = "统一字体";
            Click(ActionButton(edit, "保存事项")); Layout(manager); Layout(center);
            Check(store.Load().NextWork.Plan == "统一字体" + Environment.NewLine + "补写图注",
                "rest overlay adjustment refreshes an untouched inherited draft");
            Render(center, Path.Combine(output, "中央休息框核对计划.png"));
            E<TextBox>(main, "NextWorkPlan").Text = "我单独预设的下一项";
            Click(In<Button>(manager).Where(b => Equals(b.Content, "调整")).ElementAt(1));
            edit = shown.Last(); Input(edit, "事项名称").Text = "校核字号";
            bool closed = false; edit.Closed += delegate { closed = true; };
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)); Call(d, "Complete");
            Check(!closed, "break expiry does not destroy a pending plan edit");
            Click(ActionButton(edit, "保存事项"));
            var final = store.Load();
            Check(final.Notebook.Latest.Items[1].Text == "校核字号" && final.Notebook.Latest.DoneCount == 2 &&
                final.Notebook.Latest.Reviewed && final.NextWork.Plan == "我单独预设的下一项",
                "finishing edits after the break preserves manual next work and completion checks");
            Click(ActionButton(manager, "关闭"));
        });

        var blank = new SavedState { AutoBreak = false, HideDiaryPrompt = true, SoundEnabled = false };
        blank.Notebook.Enabled = true;
        WithController(app, Path.Combine(output, "finish-without-plan"), blank, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            Click(E<Button>(main, "StartButton")); Click(E<Button>(main, "FinishCountdown"));
            var finish = shown.Last();
            Click(In<Button>(finish).Single(b => b.Name == "FinishAdjustPlan"));
            var manager = shown.Last();
            Check(In<Expander>(manager).Single(e => e.Name == "AddPlanFold").IsExpanded, "empty plan opens directly to additions");
            In<TextBox>(manager).Single(t => t.Name == "ExtraPlanItems").Text = "整理结果";
            Click(ActionButton(manager, "添加到本轮")); Layout(manager); Layout(finish);
            Check(In<CheckBox>(finish).Any(c => c.DataContext is PlanItem) && store.Load().Notebook.Latest.Plan == "",
                "first added item is immediately checkable without inventing a start plan");
            Click(ActionButton(manager, "关闭"));
            Click(ActionButton(finish, "直接开始下一轮"));
            Check(store.Load().Notebook.Active.Plan == "整理结果", "direct continuation of an initially empty round carries added work");
        });
    }
}
