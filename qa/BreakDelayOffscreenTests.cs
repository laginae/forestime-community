// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using Forestime;

static partial class JournalOffscreenTests
{
    static void BreakDelayWindows(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true, DraftTask = "起身活动" };
        initial.Notebook.Enabled = true;
        SavedState delayed = null;
        WithController(app, Path.Combine(output, "delay-break-main"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            E<TextBox>(main, "TaskNameBox").Text = "已完成的任务";
            E<TextBox>(main, "TimerPlanBox").Text = "完成原计划";
            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(owner, "engine");
            Check(timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)), "the work session reaches its deadline");
            Call(owner, "Complete");
            var completion = shown.Last();
            Click(ActionButton(completion, "5 分钟后再休"));
            delayed = store.Load();
            var button = E<Button>(main, "BreakButton");
            var tray = Field<System.Windows.Forms.ToolStripMenuItem>(owner, "breakMenuItem");
            Check(delayed.Timer.IsBreakDelay && delayed.Timer.State == (int)RunState.Running && !delayed.Timer.IsBreak &&
                button.Visibility == Visibility.Visible && button.Content.ToString().Contains("5 分钟") && tray.Enabled,
                "a real deferred-break choice exposes the main and tray actions");
            Call(owner, "EnsureMiniWidget"); var mini = Field<Window>(owner, "mini");
            Call(owner, "RenderMini", DateTime.UtcNow);
            Check(E<Button>(mini, "MiniNext").Visibility == Visibility.Visible && E<Button>(mini, "MiniNext").ToolTip.ToString().Contains("结束等待"),
                "the mini window offers the same immediate break");
            Render(main, Path.Combine(output, "delay-break.png"));
            main.Width = 960; main.Height = 770;
            Render(main, Path.Combine(output, "delay-break-small.png"));
            Click(button);
            SavedState resting = store.Load();
            Check(resting.Timer.IsBreak && !resting.Timer.IsBreakDelay && resting.Timer.State == (int)RunState.Running &&
                resting.Timer.DurationMs == 300000 && resting.Timer.SuspendedWork == null && resting.Timer.Task == "休息 5 分钟",
                "the main action immediately starts a five-minute rest without creating suspended work");
            Check(resting.Notebook.Entries.Count == 1 && resting.Notebook.Latest.Id == delayed.Notebook.Latest.Id &&
                resting.Notebook.Latest.Outcome == NoteOutcome.Finished && resting.Notebook.Latest.Plan == "完成原计划" &&
                resting.History.Count == delayed.History.Count && resting.Work.Trees.Count == delayed.Work.Trees.Count &&
                resting.Work.Days.Values.Sum(v => v.Sum()) == delayed.Work.Days.Values.Sum(v => v.Sum()),
                "the completed work, history and credited work are retained");
            Thread.Sleep(200); Click(E<Button>(main, "StartButton"));
            SavedState pausedRest = store.Load();
            Check(pausedRest.Timer.IsBreak && pausedRest.Timer.State == (int)RunState.Paused && pausedRest.Work.RestDays.Values.Sum() > 0 &&
                pausedRest.Work.Days.Values.Sum(v => v.Sum()) == delayed.Work.Days.Values.Sum(v => v.Sum()),
                "elapsed rest is recorded without adding work time");
            E<TextBox>(main, "NextWorkName").Text = "下一项任务";
            E<TextBox>(main, "NextWorkPlan").Text = "下一项计划";
            E<TextBox>(main, "NextDuration").Text = "00:45:00";
            Click(E<Button>(main, "StartPreparedWork"));
            SavedState next = store.Load();
            Check(!next.Timer.IsBreak && next.Timer.State == (int)RunState.Running && next.Timer.DurationMs == 2700000 &&
                next.Notebook.Entries.Count == 2 && next.Notebook.Latest.Title == "下一项任务" && next.Notebook.Latest.Plan == "下一项计划",
                "the usual next-task preparation remains available after an early break");
        });

        WithController(app, Path.Combine(output, "delay-break-paused"), delayed, delegate(DesktopController owner, Window main, StateStore store)
        {
            Click(E<Button>(main, "StartButton"));
            Check(store.Load().Timer.State == (int)RunState.Paused && E<Button>(main, "BreakButton").Visibility == Visibility.Visible,
                "the action is also available when the delay is paused");
            Click(E<Button>(main, "BreakButton"));
            Check(store.Load().Timer.IsBreak && store.Load().Timer.State == (int)RunState.Running && store.Load().Timer.DurationMs == 300000,
                "the paused delay starts a fresh running rest");
        });

        WithController(app, Path.Combine(output, "delay-break-mini"), delayed, delegate(DesktopController owner, Window main, StateStore store)
        {
            Call(owner, "EnsureMiniWidget"); var mini = Field<Window>(owner, "mini");
            Call(owner, "RenderMini", DateTime.UtcNow);
            Click(E<Button>(mini, "MiniNext"));
            Check(store.Load().Timer.IsBreak && store.Load().Timer.DurationMs == 300000, "the mini control starts the same break");
            Call(owner, "RenderMini", DateTime.UtcNow);
            Check(E<Button>(mini, "MiniNext").Content.ToString() == "»", "the mini control switches to continue-work after starting rest");
        });

        WithController(app, Path.Combine(output, "delay-break-tray"), delayed, delegate(DesktopController owner, Window main, StateStore store)
        {
            var tray = Field<System.Windows.Forms.ToolStripMenuItem>(owner, "breakMenuItem");
            Check(tray.Enabled && tray.Text.Contains("5 分钟"), "the tray action is available during a deferred break");
            tray.PerformClick(); PumpDigest(() => store.Load().Timer.IsBreak);
            Check(store.Load().Timer.DurationMs == 300000 && !store.Load().Timer.IsBreakDelay, "the tray action starts the same rest");
        });

        WithController(app, Path.Combine(output, "delay-break-complete"), delayed, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Click(E<Button>(main, "BreakButton"));
            var timer = Field<TimerEngine>(owner, "engine");
            Check(timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)), "the early-started rest reaches its deadline");
            Call(owner, "Complete");
            Check(In<TextBlock>(shown.Last()).Any(t => t.Text == "休息结束了") &&
                !In<Button>(shown.Last()).Any(b => Object.Equals(b.Content, "休息 1 分钟")) &&
                store.Load().History[0].Task == "休息 5 分钟", "rest completion gives the normal rest reminder without another choice cycle");
        });

        var ordinary = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        var snoozed = new TimerEngine(); snoozed.SnoozeReminder(300000, "稍后提醒", DateTime.UtcNow);
        ordinary.Timer = snoozed.Snapshot();
        WithController(app, Path.Combine(output, "delay-break-unrelated"), ordinary, delegate(DesktopController owner, Window main, StateStore store)
        {
            Call(owner, "EnsureMiniWidget"); var mini = Field<Window>(owner, "mini");
            Call(owner, "RenderMini", DateTime.UtcNow);
            Check(E<Button>(main, "BreakButton").Visibility == Visibility.Collapsed && E<Button>(mini, "MiniNext").Visibility == Visibility.Collapsed &&
                !Field<System.Windows.Forms.ToolStripMenuItem>(owner, "breakMenuItem").Enabled, "a normal snoozed reminder does not gain the deferred-break action");
        });

        var lateTimer = new TimerEngine(); lateTimer.DelayBreak(1000, "稍后休息", DateTime.UtcNow.AddMinutes(-1));
        var late = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, Timer = lateTimer.Snapshot() };
        WithController(app, Path.Combine(output, "delay-break-overdue"), late, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Click(E<Button>(main, "BreakButton"));
            Check(store.Load().Timer.IsBreak && store.Load().Timer.DurationMs == 300000 && store.Load().History.Count == 0 && shown.Count == 0,
                "starting rest at an overdue delay does not add a duplicate deferred reminder");
        });
    }
}
