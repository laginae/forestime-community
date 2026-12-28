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
    static void SaveController(DesktopController owner)
    {
        typeof(DesktopController).GetMethod("Save", internals, null, Type.EmptyTypes, null).Invoke(owner, null);
    }

    static void ReminderEditingWindows(Application app, string output)
    {
        const string health = "站起来走一走，喝口水。";
        const string previous = "此刻只做眼前事，一步便是一程";
        var fresh = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        fresh.Mottos.SutrasInstalled = true;
        SavedState editedRunning = null;
        WithController(app, Path.Combine(output, "editable-reminder"), fresh, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            var box = E<TextBox>(main, "TaskBox");
            var restore = E<Button>(main, "DefaultReminderButton");
            Check(box.Text == health && !box.IsReadOnly, "a new profile starts with the health reminder");
            Click(E<Button>(main, "StartButton"));
            TimerEngine timer = Field<TimerEngine>(owner, "engine");
            long deadline = timer.DeadlineUtc.Ticks;
            Check(!box.IsReadOnly && E<TextBlock>(main, "ConfigSubtitle").Text.Contains("提醒内容可直接修改"),
                "the reminder remains editable while a countdown runs");
            box.Text = "结束后喝水并走动";
            Check(timer.Task == box.Text && timer.DeadlineUtc.Ticks == deadline && E<TextBlock>(main, "ActiveTaskLabel").Text == box.Text,
                "editing updates the current reminder immediately without changing its deadline");
            Click(restore);
            Check(box.Text == health && timer.Task == health, "restore default updates the running reminder");
            box.Text = "";
            Check(timer.Task == health && E<TextBlock>(main, "TaskPlaceholder").Visibility == Visibility.Visible,
                "an empty reminder uses the health message");
            box.Text = "暂停时也能调整";
            Click(E<Button>(main, "StartButton"));
            Check(timer.State == RunState.Paused && !box.IsReadOnly && store.Load().Timer.Task == box.Text,
                "the edit persists when the timer is paused");
            box.Text = "完成后伸展身体";
            Click(E<Button>(main, "StartButton"));
            SavedState resumed = store.Load();
            Check(resumed.Timer.State == (int)RunState.Running && resumed.Timer.Task == box.Text && resumed.DraftTask == box.Text,
                "editing while paused persists for the resumed timer and next task");
            editedRunning = resumed;
            Click(E<Button>(main, "BreakButton"));
            Check(store.Load().Timer.SuspendedWork.Task == "完成后伸展身体", "an immediate break keeps the edited work reminder");
            Click(E<Button>(main, "BreakButton"));
            Check(timer.Task == "完成后伸展身体" && box.Text == timer.Task, "continuing work restores the edited reminder");
            Render(main, Path.Combine(output, "editable-reminder.png"));
            main.Width = 960; main.Height = 770;
            Render(main, Path.Combine(output, "editable-reminder-small.png"));
            Check(timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)), "test countdown reaches its deadline");
            Call(owner, "Complete");
            Window popup = shown.Last();
            Check(In<TextBlock>(popup).Any(t => t.Text == "完成后伸展身体") && store.Load().History[0].Task == "完成后伸展身体",
                "the real completion popup and history use the edited text");
            box.Text = "下一次单独的提醒";
            Check(timer.State == RunState.Completed && timer.Task == "完成后伸展身体", "editing the next draft does not rewrite an already fired reminder");
            Click(ActionButton(popup, "稍后 5 分钟"));
            Check(timer.IsReminderDelay && box.Text == "完成后伸展身体" && store.Load().DraftTask == "下一次单独的提醒" && !box.IsReadOnly,
                "a snoozed reminder shows its actual text without replacing a distinct next draft");
            box.Text = "延后提醒也可调整";
            SaveController(owner);
            Check(store.Load().Timer.Task == box.Text && store.Load().DraftTask == box.Text, "a snoozed reminder can be edited and saved");
        });
        WithController(app, Path.Combine(output, "reminder-running-reopen"), editedRunning, delegate(DesktopController owner, Window main, StateStore store)
        {
            Check(E<TextBox>(main, "TaskBox").Text == "完成后伸展身体" && !E<TextBox>(main, "TaskBox").IsReadOnly &&
                store.Load().Timer.Task == "完成后伸展身体", "reopening a running task restores its edited reminder");
        });

        var alarm = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        WithController(app, Path.Combine(output, "editable-alarm"), alarm, delegate(DesktopController owner, Window main, StateStore store)
        {
            E<RadioButton>(main, "AlarmTab").IsChecked = true;
            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(owner, "engine");
            long due = timer.DeadlineUtc.Ticks;
            var box = E<TextBox>(main, "TaskBox"); box.Text = "定点提醒新内容";
            SaveController(owner);
            Check(timer.Mode == TimerMode.Alarm && !box.IsReadOnly && store.Load().Timer.Task == box.Text &&
                store.Load().Timer.DeadlineTicks == due, "editing a scheduled alarm keeps its due time");
        });

        DateTime now = DateTime.UtcNow;
        var oldTimer = new TimerEngine(); oldTimer.StartCountdown(1500000, previous, now);
        var old = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, DraftTask = previous, ReminderDefaultUpdated = false,
            Timer = oldTimer.Snapshot() };
        old.History.Add(new ReminderRecord { Task = previous, Time = "昨天", Detail = "倒计时" });
        SavedState chosePrevious = null;
        WithController(app, Path.Combine(output, "reminder-upgrade"), old, delegate(DesktopController owner, Window main, StateStore store)
        {
            var state = store.Load();
            Check(E<TextBox>(main, "TaskBox").Text == health && state.DraftTask == health && state.Timer.Task == health &&
                state.Timer.DeadlineTicks == old.Timer.DeadlineTicks && state.History[0].Task == previous && state.ReminderDefaultUpdated,
                "the selected old phrase is upgraded once while the deadline and old history are retained");
            E<TextBox>(main, "TaskBox").Text = previous;
            SaveController(owner); chosePrevious = store.Load();
        });
        WithController(app, Path.Combine(output, "reminder-upgrade-again"), chosePrevious, delegate(DesktopController owner, Window main, StateStore store)
        {
            Check(E<TextBox>(main, "TaskBox").Text == previous && store.Load().Timer.Task == previous,
                "the previous phrase can be deliberately chosen again after the one-time upgrade");
        });

        var otherTimer = new TimerEngine(); otherTimer.StartCountdown(1500000, "本次自定义提醒", now);
        var custom = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, DraftTask = "下一次自定义提醒", ReminderDefaultUpdated = false,
            Timer = otherTimer.Snapshot() };
        WithController(app, Path.Combine(output, "reminder-custom-upgrade"), custom, delegate(DesktopController owner, Window main, StateStore store)
        {
            Check(E<TextBox>(main, "TaskBox").Text == "本次自定义提醒" && store.Load().DraftTask == "下一次自定义提醒" &&
                store.Load().Timer.Task == "本次自定义提醒", "an old custom current reminder and separate draft survive the upgrade");
            Click(E<Button>(main, "ResetButton"));
            Check(E<TextBox>(main, "TaskBox").Text == "下一次自定义提醒", "reset restores the separate next draft");
        });

        var blankTimer = new TimerEngine(); blankTimer.StartCountdown(1500000, "时间到了，休息一下吧。", now);
        var blank = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, DraftTask = "", ReminderDefaultUpdated = false,
            Timer = blankTimer.Snapshot() };
        WithController(app, Path.Combine(output, "reminder-blank-upgrade"), blank, delegate(DesktopController owner, Window main, StateStore store)
        {
            Check(store.Load().Timer.Task == health && store.Load().DraftTask == health && E<TextBox>(main, "TaskBox").Text == health,
                "an old blank reminder and its automatic fallback receive the new health default");
        });

        var brokenTimer = new TimerEngine(); brokenTimer.StartCountdown(1500000, previous, now);
        brokenTimer.BeginImmediateBreak(300000, "休息 5 分钟", now.AddSeconds(1));
        var broken = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, DraftTask = previous, ReminderDefaultUpdated = false,
            Timer = brokenTimer.Snapshot() };
        WithController(app, Path.Combine(output, "reminder-upgrade-rest"), broken, delegate(DesktopController owner, Window main, StateStore store)
        {
            Check(store.Load().Timer.IsBreak && store.Load().Timer.Task == "休息 5 分钟" && store.Load().Timer.SuspendedWork.Task == health,
                "upgrade preserves the rest reminder and updates the interrupted work reminder");
            Click(E<Button>(main, "BreakButton"));
            Check(E<TextBox>(main, "TaskBox").Text == health && Field<TimerEngine>(owner, "engine").Task == health,
                "continuing interrupted work restores the upgraded reminder");
        });

        var delayedTimer = new TimerEngine(); delayedTimer.DelayBreak(60000, "1 分钟后休息", now);
        var delayed = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true, DraftTask = "下一次提醒", Timer = delayedTimer.Snapshot() };
        WithController(app, Path.Combine(output, "reminder-break-delay"), delayed, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            var box = E<TextBox>(main, "TaskBox"); var timer = Field<TimerEngine>(owner, "engine");
            long due = timer.DeadlineUtc.Ticks;
            Check(!box.IsReadOnly && box.Text == "1 分钟后休息" && store.Load().DraftTask == "下一次提醒",
                "a break-delay shows its actual reminder while preserving the separate next draft");
            box.Text = "先站起来活动一下"; SaveController(owner);
            Check(store.Load().Timer.IsBreakDelay && store.Load().Timer.Task == box.Text && store.Load().Timer.DeadlineTicks == due,
                "editing a break-delay preserves its purpose and due time");
            Check(timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)), "the edited break-delay reaches its deadline");
            Call(owner, "Complete");
            Check(In<TextBlock>(shown.Last()).Any(t => t.Text == "先站起来活动一下") &&
                In<Button>(shown.Last()).Any(b => Object.Equals(b.Content, "休息 5 分钟")), "the edited message still offers the original rest choices");
        });
    }
}
