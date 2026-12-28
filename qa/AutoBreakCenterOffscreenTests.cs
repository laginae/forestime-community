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
    static void AutoBreakCenterWindows(Application app, string output)
    {
        // 1. 30-second auto-break buffer -> automatic transition to central break window -> finish note & rest editor
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true, DraftTaskName = "整理实验数据" };
        initial.Ideas.Entries.Add(new QuickIdea { Created = DateTimeOffset.Now, Text = "核对数据来源" });
        initial.Notebook.Enabled = true;
        initial.Notebook.DraftPlan = "清洗异常点\n绘制对比图";
        WithController(app, Path.Combine(output, "auto-break-center"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            var overlays = new List<Tuple<Window, bool>>();
            typeof(DesktopController).GetProperty("PresentBreakOverlay", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic)
                .SetValue(owner, new Action<Window, bool>(delegate(Window w, bool isPauseBar) { overlays.Add(Tuple.Create(w, isPauseBar)); }), null);

            Render(main, Path.Combine(output, "主窗口休息设置.png"));
            main.Width = main.MinWidth; main.Height = main.MinHeight;
            Render(main, Path.Combine(output, "主窗口休息设置-最小窗口.png"));
            main.Width = 1060; main.Height = 830;

            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(owner, "engine");
            Check(timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)), "focus session completes");
            Call(owner, "Complete");
            Window completion = shown.Last();
            Layout(completion);
            var bannerText = In<TextBlock>(completion).Single(t => t.Name == "AutoBreakBannerText");
            Check(bannerText.Text.Contains("30 秒") && bannerText.Text.Contains("5 分钟"), "completion popup shows 30-second auto-break buffer banner");
            Check(ActionButton(completion, "5 分钟后再休").IsEnabled && In<StackPanel>(completion).Single(p => p.Name == "OtherDurations").Visibility == Visibility.Collapsed,
                "the right action delays by five minutes without a wall of presets");
            Render(completion, Path.Combine(output, "自动休息30秒缓冲.png"));

            DateTime due = Field<DateTime?>(owner, "autoBreakDueUtc").Value;
            Call(owner, "TickAutoBreak", due.AddSeconds(-12.2));
            Check(bannerText.Text.Contains("13 秒"), "buffer countdown ticks down cleanly");

            Call(owner, "TickAutoBreak", due.AddMilliseconds(10));
            SavedState resting = store.Load();
            Check(resting.Timer.IsBreak && resting.Timer.State == (int)RunState.Running && resting.Timer.DurationMs == 300000 && !resting.PendingReminder,
                "expiring 30-second buffer automatically starts 5-minute break");
            Check(overlays.Count > 0 && !overlays.Last().Item2, "central break overlay opens automatically");
            Window center = overlays.Last().Item1;
            Check(!center.ShowActivated && center.Topmost && !center.ShowInTaskbar, "central break overlay stays topmost and non-activating");
            Layout(center);
            Render(center, Path.Combine(output, "中央休息框.png"));
            var pause = In<Button>(center).Single(b => b.Name == "BreakOverlayPause");
            var delay = In<Button>(center).Single(b => b.Name == "BreakOverlayDelay");
            var end = In<Button>(center).Single(b => b.Name == "BreakOverlayEnd");
            var root = (FrameworkElement)center.Content;
            var delayOrigin = delay.TranslatePoint(new Point(), root);
            var endOrigin = end.TranslatePoint(new Point(), root);
            Check((string)delay.Content == "5 分钟后再休" && delay.ActualHeight == pause.ActualHeight &&
                delayOrigin.X >= pause.TranslatePoint(new Point(pause.ActualWidth, 0), root).X &&
                Math.Abs(delayOrigin.Y - pause.TranslatePoint(new Point(), root).Y) < 1,
                "delay is the full-size right action alongside pausing rest");
            Check((string)end.Content == "结束休息 · 开始下一项" && !end.IsDefault &&
                end.FontSize < delay.FontSize && endOrigin.Y >= delayOrigin.Y + delay.ActualHeight &&
                endOrigin.X + end.ActualWidth < root.ActualWidth &&
                new[] { "BreakOverlayEditNext", "BreakOverlayIdeas", "BreakOverlayResult" }.All(id => {
                    var link = In<Button>(center).Single(b => b.Name == id);
                    return link.Visibility == Visibility.Visible && Math.Abs(link.TranslatePoint(new Point(), root).Y - endOrigin.Y) < 1;
                }), "the small end action fits the utility row even with pending ideas");

            // Finish note remains accessible inside the central break window
            var fold = In<Expander>(center).Single(e => e.Name == "FinishNoteFold");
            Check(!fold.IsExpanded, "finish note starts collapsed inside central break window");
            fold.IsExpanded = true; Layout(center);
            var noteBox = In<TextBox>(center).Single(t => t.Name == "FinishNoteResult");
            noteBox.Text = "已完成异常点清洗";
            var latest = Field<SavedState>(owner, "settings").Notebook.Latest;
            latest.Items[0].Done = true;
            SaveController(owner);
            SavedState reviewed = store.Load();
            Check(reviewed.Notebook.Latest.Result == "已完成异常点清洗" && reviewed.Notebook.Latest.DoneCount == 1,
                "task review and checklist edits work seamlessly inside central break window");
            fold.IsExpanded = false; Layout(center);

            // Edit next work inside the central break window
            Click(In<Button>(center).Single(b => b.Name == "BreakOverlayEditNext"));
            Layout(center);
            var card = (Border)center.Content;
            E<TextBox>(card, "DraftName").Text = "撰写讨论段";
            Click(E<Button>(card, "SaveDraft"));
            Check(store.Load().NextWork.Name == "撰写讨论段", "next work editor works inside central break window");

            // 2. Pause break for errands -> retreat to corner bar -> 10-minute gentle reminder -> snooze -> resume
            Click(In<Button>(center).Single(b => b.Name == "BreakOverlayPause"));
            SavedState paused = store.Load();
            Check(paused.Timer.IsBreak && paused.Timer.State == (int)RunState.Paused && paused.Timer.BreakPausedTicks > 0 &&
                paused.BreakPauseRemindAtTicks > paused.Timer.BreakPausedTicks,
                "pausing break freezes countdown and schedules 10-minute reminder");
            Check(Field<Window>(owner, "breakOverlay") == null, "central break overlay retreats when paused");
            Check(overlays.Last().Item2, "corner pause bar appears when break is paused");
            Window pauseBar = overlays.Last().Item1;
            Layout(pauseBar);
            Check(!pauseBar.ShowActivated && pauseBar.Topmost && In<TextBlock>(pauseBar).Single(t => t.Name == "BreakPauseTitle").Text.Contains("休息已暂停"),
                "corner pause bar shows paused status without stealing focus");
            Check(In<Button>(pauseBar).Single(b => b.Name == "BreakPauseSnooze").Visibility == Visibility.Collapsed,
                "snooze button stays hidden before reminder threshold");
            Check(In<Button>(pauseBar).Single(b => b.Name == "BreakPauseEnd").FontSize <
                In<Button>(pauseBar).Single(b => b.Name == "BreakPauseResume").FontSize,
                "ending a paused rest is less prominent than resuming it");
            Render(pauseBar, Path.Combine(output, "休息暂停角落条.png"));

            DateTime pausedAt = new DateTime(paused.Timer.BreakPausedTicks, DateTimeKind.Utc);
            Call(owner, "TickBreakPauseReminder", pausedAt.AddMinutes(9));
            Check(In<Button>(pauseBar).Single(b => b.Name == "BreakPauseSnooze").Visibility == Visibility.Collapsed,
                "no premature reminder before 10 minutes");

            Call(owner, "TickBreakPauseReminder", pausedAt.AddMinutes(10).AddSeconds(1));
            Layout(pauseBar);
            Check(In<TextBlock>(pauseBar).Single(t => t.Name == "BreakPauseTitle").Text.Contains("杂事处理完了吗") &&
                In<Button>(pauseBar).Single(b => b.Name == "BreakPauseSnooze").Visibility == Visibility.Visible,
                "10-minute gentle reminder highlights corner bar and reveals snooze option");
            Render(pauseBar, Path.Combine(output, "休息暂停10分钟提醒.png"));

            Click(In<Button>(pauseBar).Single(b => b.Name == "BreakPauseSnooze"));
            Check(In<Button>(pauseBar).Single(b => b.Name == "BreakPauseSnooze").Visibility == Visibility.Collapsed &&
                store.Load().BreakPauseRemindAtTicks > DateTime.UtcNow.AddMinutes(4).Ticks,
                "snoozing pause reminder resets bar to calm state for 5 minutes");

            Click(In<Button>(pauseBar).Single(b => b.Name == "BreakPauseResume"));
            SavedState resumed = store.Load();
            Check(resumed.Timer.IsBreak && resumed.Timer.State == (int)RunState.Running && resumed.Timer.BreakPausedTicks == 0 &&
                resumed.BreakPauseRemindAtTicks == 0 && Field<Window>(owner, "breakPauseBar") == null && Field<Window>(owner, "breakOverlay") != null,
                "resuming break closes pause bar and restores central break window");

            // Hide central break box and reopen via main window button
            Window reopenedCenter = Field<Window>(owner, "breakOverlay");
            Layout(reopenedCenter);
            Click(In<Button>(reopenedCenter).Single(b => b.Name == "HideBreakOverlay"));
            Check(Field<Window>(owner, "breakOverlay") == null && timer.IsBreak && timer.State == RunState.Running &&
                E<Button>(main, "ShowBreakOverlayButton").Visibility == Visibility.Visible,
                "collapsing central break box keeps break running and exposes reopen button");
            Click(E<Button>(main, "ShowBreakOverlayButton"));
            Check(Field<Window>(owner, "breakOverlay") != null, "reopen button brings back central break window");

            // The prominent delay must not start a new round or consume the prepared draft.
            Window active = Field<Window>(owner, "breakOverlay");
            Layout(active);
            E<TextBox>(main, "NextWorkPlan").Text = "比较实验结果";
            E<TextBox>(main, "NextDuration").Text = "00:45:00";
            Click(In<Button>(active).Single(b => b.Name == "BreakOverlayDelay"));
            SavedState waiting = store.Load();
            Check(timer.IsBreakDelay && !timer.IsWorking && !timer.IsBreak && timer.DurationMs == 300000 &&
                waiting.Timer.TaskNoteId == latest.Id && waiting.Notebook.Entries.Count == 1 &&
                waiting.Notebook.Latest.WorkTicks == latest.WorkTicks && waiting.Notebook.Latest.Result == "已完成异常点清洗" &&
                Field<Window>(owner, "breakOverlay") == null, "delay closes the overlay without a new work round");
            Check(waiting.NextWork.Name == "撰写讨论段" && waiting.NextWork.Plan == "比较实验结果" &&
                waiting.NextWork.Duration == "00:45:00", "delay preserves the edited next task, plan and duration");
            Click(E<Button>(main, "BreakButton"));
            Window again = Field<Window>(owner, "breakOverlay");
            Layout(again);
            Click(In<Button>(again).Single(b => b.Name == "BreakOverlayEnd"));
            SavedState started = store.Load();
            Check(timer.IsWorking && started.Timer.DurationMs == 2700000 && started.Notebook.Entries.Count == 2 &&
                started.Notebook.Active.Title == "撰写讨论段" && started.Notebook.Active.Plan == "比较实验结果",
                "the small end link still starts the prepared task");

            // Early rest must retain the interrupted countdown instead of replacing it with a delay.
            Click(E<Button>(main, "BreakButton"));
            Window early = Field<Window>(owner, "breakOverlay");
            Layout(early);
            var resume = In<Button>(early).Single(b => b.Name == "BreakOverlayResume");
            Check(timer.HasInterruptedWork && ((string)resume.Content).Contains("继续原工作") &&
                !In<Button>(early).Any(b => b.Name == "BreakOverlayDelay"), "interrupted work offers resume instead of delay");
            Click(resume);
            Check(timer.IsWorking && !timer.HasInterruptedWork && timer.TaskNoteId == started.Notebook.Active.Id &&
                store.Load().Notebook.Entries.Count == 2, "resume returns to the same interrupted work record");
        });

        // 3. Cancel auto-break buffer manually and via editing interaction
        var cancelCase = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true };
        cancelCase.Notebook.Enabled = true;
        cancelCase.Notebook.DraftPlan = "核对参考文献";
        WithController(app, Path.Combine(output, "auto-break-cancel"), cancelCase, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(owner, "engine");
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");
            Window completion = shown.Last();
            Layout(completion);
            Click(In<Button>(completion).Single(b => b.Name == "CancelAutoBreak"));
            Call(owner, "TickAutoBreak", DateTime.UtcNow.AddSeconds(40));
            Check(timer.State == RunState.Completed && !timer.IsBreak, "manual cancel stops automatic break transition");
            Click(ActionButton(completion, "暂不休息"));

            // Editing interaction pauses buffer
            Click(E<Button>(main, "StartButton"));
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");
            completion = shown.Last();
            Layout(completion);
            Call(owner, "PauseAutoBreakForEditing");
            Call(owner, "TickAutoBreak", DateTime.UtcNow.AddSeconds(40));
            Check(timer.State == RunState.Completed && !timer.IsBreak &&
                In<TextBlock>(completion).Single(t => t.Name == "AutoBreakBannerText").Text.Contains("已暂停"),
                "starting finish-note review pauses auto-break buffer");

            // Delay 10 minutes directly from completion popup cancels buffer
            Click(In<Button>(completion).Single(b => b.Name == "OtherRestChoices")); Layout(completion);
            Check(ActionButton(completion, "15 分钟后").IsEnabled && ActionButton(completion, "休息 1 分钟").IsEnabled, "all secondary durations are accessible");
            Click(ActionButton(completion, "10 分钟后"));
            Check(timer.IsBreakDelay && timer.State == RunState.Running && timer.DurationMs == 600000,
                "10-minute delay choice starts 10-minute break delay");
        });

        // 3b. Corner reminder 30-second buffer offers 5/10/15-minute delay buttons
        var cornerDelay = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, GentleAlerts = true, AutoBreak = true };
        WithController(app, Path.Combine(output, "auto-break-corner-delay"), cornerDelay, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(owner, "engine");
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");
            Window corner = shown.Last(); Layout(corner);
            Render(corner, Path.Combine(output, "角落自动休息30秒缓冲.png"));
            Click(In<Button>(corner).Single(b => b.Name == "CornerDelay15"));
            Check(timer.IsBreakDelay && timer.State == RunState.Running && timer.DurationMs == 900000,
                "corner 30-second buffer can directly delay break by 15 minutes");
        });

        // 4. Break settings pane persistence & effect
        var optState = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true };
        WithController(app, Path.Combine(output, "break-options"), optState, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Click(E<Button>(main, "BreakOptionsButton"));
            Window pane = shown.Last(); Layout(pane);
            Render(pane, Path.Combine(output, "休息设置.png"));
            In<ComboBox>(pane).Single(c => c.Name == "OptionBreakMinutes").SelectedIndex = 2; // 10 minutes
            In<ComboBox>(pane).Single(c => c.Name == "OptionPauseRemind").SelectedIndex = 0; // off
            CheckBoxClick(In<CheckBox>(pane).Single(c => c.Name == "OptionCenterBreak"), false);
            CheckBoxClick(In<CheckBox>(pane).Single(c => c.Name == "OptionAutoStartBreak"), false);
            SavedState saved = store.Load();
            Check(saved.EffectiveAutoBreakMinutes == 10 && saved.EffectiveBreakPauseRemindMinutes == 0 &&
                saved.DisableCenterBreak && saved.DisableAutoStartBreak &&
                E<TextBlock>(main, "BreakSummaryText").Text.Contains("后台计时"),
                "break options persist immediately and update main summary");
        });

        // 5. Mini-widget 30-second break buffer (no big completion popup before break)
        var miniBuf = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true, MiniWidgetVisible = true };
        WithController(app, Path.Combine(output, "auto-break-mini-buffer"), miniBuf, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            var overlays = new List<Tuple<Window, bool>>();
            typeof(DesktopController).GetProperty("PresentBreakOverlay", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic)
                .SetValue(owner, new Action<Window, bool>(delegate(Window w, bool isPauseBar) { overlays.Add(Tuple.Create(w, isPauseBar)); }), null);

            Call(owner, "EnsureMiniWidget");
            Window mini = Field<Window>(owner, "mini");
            mini.Left = 100; mini.Top = 100;
            Call(owner, "RenderMini", DateTime.UtcNow);
            double compactW = mini.Width, compactH = mini.Height;

            Click(E<Button>(main, "StartButton"));
            var timer = Field<TimerEngine>(owner, "engine");
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");

            Check(shown.Count == 0 && Field<Window>(owner, "reminder") == null,
                "mini-widget buffering avoids popping the big completion window at 00:00");
            Check(Field<bool>(owner, "miniBreakBufferOpen") && E<ContentControl>(mini, "MiniBreakCard").Visibility == Visibility.Visible &&
                E<Viewbox>(mini, "MiniScale").Visibility == Visibility.Collapsed,
                "mini-widget expands into the 30-second break buffer card in place");
            Layout(mini);
            var headline = In<TextBlock>(mini).Single(t => t.Name == "MiniBreakHeadline");
            Check(headline.Text.Contains("30 秒") && headline.Text.Contains("5 分钟"), "mini buffer shows 30-second countdown");
            Render(mini, Path.Combine(output, "迷你窗休息缓冲.png"));

            DateTime due = Field<DateTime?>(owner, "autoBreakDueUtc").Value;
            Call(owner, "TickAutoBreak", due.AddSeconds(-19.2));
            Check(headline.Text.Contains("20 秒"), "mini buffer countdown ticks down smoothly");

            // Delay 10 minutes directly from mini buffer
            Click(In<Button>(mini).Single(b => b.Name == "MiniBreakDelay10"));
            Check(!Field<bool>(owner, "miniBreakBufferOpen") && E<ContentControl>(mini, "MiniBreakCard").Visibility == Visibility.Collapsed &&
                Math.Abs(mini.Width - compactW) < 1 && Math.Abs(mini.Height - compactH) < 1 && mini.Left == 100 && mini.Top == 100 &&
                timer.IsBreakDelay && timer.DurationMs == 600000,
                "delaying from mini buffer restores compact mini geometry and starts 10-minute delay");

            // Delay finishes -> buffers in mini again -> expires -> starts break & opens central break window
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");
            Check(shown.Count == 0 && Field<bool>(owner, "miniBreakBufferOpen"), "delay completion buffers in mini again");
            DateTime due2 = Field<DateTime?>(owner, "autoBreakDueUtc").Value;
            Call(owner, "TickAutoBreak", due2.AddMilliseconds(10));
            Check(!Field<bool>(owner, "miniBreakBufferOpen") && timer.IsBreak && timer.State == RunState.Running &&
                timer.DurationMs == 300000 && overlays.Count > 0 && !overlays.Last().Item2,
                "expiring mini buffer transitions cleanly into break and opens central break window");

            // Verify "更多与补记" opens full completion popup with auto-break paused
            Click(E<Button>(main, "ResetButton"));
            Click(E<Button>(main, "StartButton"));
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");
            Layout(mini);
            Click(In<Button>(mini).Single(b => b.Name == "MiniBreakMore"));
            Check(!Field<bool>(owner, "miniBreakBufferOpen") && shown.Count == 1 && Field<DateTime?>(owner, "autoBreakDueUtc") == null,
                "clicking More from mini buffer opens full reminder with auto-break paused");
        });

        LongBreakAndDelayLimits(app, output);
    }

    static void LongBreakAndDelayLimits(Application app, string output)
    {
        // 6. Short/long break cycle with >= 15 min qualification, delay count/limit, and pause snooze counter
        var cycleInit = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true, DraftTaskName = "编写核心模块" };
        WithController(app, Path.Combine(output, "long-break-cycle"), cycleInit, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            var overlays = new List<Tuple<Window, bool>>();
            typeof(DesktopController).GetProperty("PresentBreakOverlay", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic)
                .SetValue(owner, new Action<Window, bool>(delegate(Window w, bool isPauseBar) { overlays.Add(Tuple.Create(w, isPauseBar)); }), null);

            var timer = Field<TimerEngine>(owner, "engine");

            // Round 1: 25 min completes -> 1/2 -> short break 5 min
            Click(E<Button>(main, "StartButton"));
            Check(timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)), "round 1 completes");
            Call(owner, "Complete");
            Window round1Popup = shown.Last(); Layout(round1Popup);
            Check(store.Load().FocusCycleCount == 1 && !store.Load().PendingLongBreak &&
                Equals(In<Button>(round1Popup).Single(b => b.Name == "FinishRestNow").Content, "休息 5 分钟"),
                "round 1 offers 5-minute short break");
            Click(In<Button>(round1Popup).Single(b => b.Name == "FinishRestNow"));
            Check(timer.IsBreak && !timer.IsLongBreak && timer.DurationMs == 300000, "round 1 starts 5-minute short break");
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");
            Click(ActionButton(shown.Last(), "知道了"));

            // Unqualified early finish (< 15 min) must NOT advance cycle to long break
            Click(E<Button>(main, "StartButton"));
            Click(E<Button>(main, "FinishCountdown"));
            Window shortPopup = shown.Last(); Layout(shortPopup);
            Check(store.Load().FocusCycleCount == 1 && !store.Load().PendingLongBreak &&
                Equals(In<Button>(shortPopup).Single(b => b.Name == "FinishRestNow").Content, "休息 5 分钟"),
                "immediate early finish under 15 minutes must not count toward long break");
            Click(ActionButton(shortPopup, "暂不休息"));

            // Unqualified 10-minute full countdown (< 15 min) must NOT advance cycle either
            E<TextBox>(main, "MinutesBox").Text = "10";
            Click(E<Button>(main, "StartButton"));
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");
            Window tenMinPopup = shown.Last(); Layout(tenMinPopup);
            Check(store.Load().FocusCycleCount == 1 && !store.Load().PendingLongBreak,
                "10-minute countdown under 15-minute threshold must not count toward long break");
            Click(ActionButton(tenMinPopup, "暂不休息"));

            // Round 2: 25 min completes -> 2/2 -> triggers 15-minute long break
            Click(E<Button>(main, "Preset25"));
            Click(E<Button>(main, "StartButton"));
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");
            Window longPopup = shown.Last(); Layout(longPopup);
            Check(store.Load().FocusCycleCount == 2 && store.Load().PendingLongBreak &&
                Equals(In<Button>(longPopup).Single(b => b.Name == "FinishRestNow").Content, "长休息 15 分钟") &&
                In<TextBlock>(longPopup).Single(t => t.Name == "AutoBreakBannerText").Text.Contains("长休息") &&
                In<TextBlock>(longPopup).Single(t => t.Name == "AutoBreakBannerText").Text.Contains("15 分钟"),
                "second qualified focus round offers 15-minute long break");
            Render(longPopup, Path.Combine(output, "长休息缓冲弹窗.png"));

            // Delaying once during a due long break keeps long break status and increments delay counter
            Click(In<Button>(longPopup).Single(b => b.Name == "FinishWaitFive"));
            SavedState afterDelay1 = store.Load();
            Check(timer.IsBreakDelay && afterDelay1.PendingLongBreak && afterDelay1.BreakDelayCount == 1 &&
                afterDelay1.BreakDelayTotalMinutes == 5 && E<Button>(main, "BreakButton").Content.ToString().Contains("立即长休息 15 分钟") &&
                E<TextBlock>(main, "StatusLabel").Text.Contains("1/3"),
                "delaying a due long break preserves long-break status and records delay count");

            // Delay 1 finishes -> popup still offers long break AND shows delay count notice
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");
            Window afterDelayPopup = shown.Last(); Layout(afterDelayPopup);
            Check(Equals(In<Button>(afterDelayPopup).Single(b => b.Name == "FinishRestNow").Content, "长休息 15 分钟") &&
                In<TextBlock>(afterDelayPopup).Single(t => t.Name == "BreakDelayNotice").Text.Contains("已延后 1 次") &&
                In<Button>(afterDelayPopup).Single(b => b.Name == "FinishWaitFive").Content.ToString().Contains("已延 1/3"),
                "post-delay reminder shows already-delayed count while preserving long break");

            // Auto-break buffer expires -> starts 15-minute long break and opens central overlay
            DateTime due = Field<DateTime?>(owner, "autoBreakDueUtc").Value;
            Call(owner, "TickAutoBreak", due.AddMilliseconds(10));
            SavedState longResting = store.Load();
            Check(longResting.Timer.IsBreak && longResting.Timer.IsLongBreak && longResting.Timer.DurationMs == 900000,
                "expiring buffer starts 15-minute long break");
            Window longCenter = overlays.Last().Item1; Layout(longCenter);
            Check(In<TextBlock>(longCenter).Single(t => t.Name == "BreakOverlayBadge").Text == "长休息中" &&
                In<Button>(longCenter).Single(b => b.Name == "BreakOverlayDelay").Content.ToString().Contains("已延 1/3"),
                "central break overlay displays long-break badge and accumulated delay count");
            Render(longCenter, Path.Combine(output, "中央长休息框.png"));

            // Pause long break -> trigger reminder -> snooze twice -> verify snooze counter appears in pause bar
            Click(In<Button>(longCenter).Single(b => b.Name == "BreakOverlayPause"));
            Window pauseBar = overlays.Last().Item1;
            DateTime pausedAt = new DateTime(store.Load().Timer.BreakPausedTicks, DateTimeKind.Utc);
            Call(owner, "TickBreakPauseReminder", pausedAt.AddMinutes(10).AddSeconds(1));
            Click(In<Button>(pauseBar).Single(b => b.Name == "BreakPauseSnooze"));
            Layout(pauseBar);
            Check(store.Load().BreakPauseSnoozeCount == 1 && store.Load().BreakPauseSnoozeMinutes == 5 &&
                In<TextBlock>(pauseBar).Single(t => t.Name == "BreakPauseDetail").Text.Contains("已延后处理 1 次"),
                "snoozing pause reminder records count and displays it in calm pause bar");
            DateTime nextRemind = new DateTime(store.Load().BreakPauseRemindAtTicks, DateTimeKind.Utc);
            Call(owner, "TickBreakPauseReminder", nextRemind.AddSeconds(1));
            Layout(pauseBar);
            Check(In<TextBlock>(pauseBar).Single(t => t.Name == "BreakPauseTitle").Text.Contains("已延 1 次") &&
                In<TextBlock>(pauseBar).Single(t => t.Name == "BreakPauseDetail").Text.Contains("已延后处理 1 次（共 5 分钟）") &&
                In<Button>(pauseBar).Single(b => b.Name == "BreakPauseSnooze").Content.ToString().Contains("已延 1 次"),
                "subsequent pause reminder highlights accumulated snooze count");
            Render(pauseBar, Path.Combine(output, "休息暂停已延次数提醒.png"));
            Click(In<Button>(pauseBar).Single(b => b.Name == "BreakPauseResume"));
            Check(store.Load().BreakPauseSnoozeCount == 0 && store.Load().BreakPauseSnoozeMinutes == 0,
                "resuming break clears pause snooze counter");

            // Long break finishes -> cycle count and delay count reset to zero
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");
            SavedState afterLongBreak = store.Load();
            Check(afterLongBreak.FocusCycleCount == 0 && !afterLongBreak.PendingLongBreak && afterLongBreak.BreakDelayCount == 0,
                "completing a long break resets focus cycle and delay count");
            Click(ActionButton(shown.Last(), "知道了"));
        });

        // 7. Delay cap (3 times) enforced across full popup, central overlay, mini buffer and corner reminder
        var capInit = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true };
        WithController(app, Path.Combine(output, "break-delay-cap"), capInit, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            var overlays = new List<Tuple<Window, bool>>();
            typeof(DesktopController).GetProperty("PresentBreakOverlay", System.Reflection.BindingFlags.Instance | System.Reflection.BindingFlags.NonPublic)
                .SetValue(owner, new Action<Window, bool>(delegate(Window w, bool isPauseBar) { overlays.Add(Tuple.Create(w, isPauseBar)); }), null);

            var timer = Field<TimerEngine>(owner, "engine");
            Click(E<Button>(main, "StartButton"));
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
            Call(owner, "Complete");

            // Delay #1 (5m), #2 (10m), #3 (5m)
            Click(In<Button>(shown.Last()).Single(b => b.Name == "FinishWaitFive"));
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)); Call(owner, "Complete");
            Window p2 = shown.Last(); Layout(p2);
            Click(In<Button>(p2).Single(b => b.Name == "OtherRestChoices")); Layout(p2);
            Click(ActionButton(p2, "10 分钟后"));
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)); Call(owner, "Complete");
            Click(In<Button>(shown.Last()).Single(b => b.Name == "FinishWaitFive"));
            timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)); Call(owner, "Complete");

            Window capped = shown.Last(); Layout(capped);
            SavedState cappedState = store.Load();
            Check(cappedState.BreakDelayCount == 3 && cappedState.BreakDelayTotalMinutes == 20 && !cappedState.CanDelayBreak,
                "three delays reach the default delay cap");
            var waitBtn = In<Button>(capped).Single(b => b.Name == "FinishWaitFive");
            Check(!waitBtn.IsEnabled && waitBtn.Content.ToString().Contains("已达延时上限（3/3）") &&
                In<TextBlock>(capped).Single(t => t.Name == "BreakDelayNotice").Text.Contains("共 20 分钟"),
                "full reminder disables delay action and displays cumulative delay notice at cap");
            Click(In<Button>(capped).Single(b => b.Name == "OtherRestChoices")); Layout(capped);
            Check(!In<Button>(capped).Any(b => Equals(b.Content, "10 分钟后") || Equals(b.Content, "15 分钟后")),
                "expanded duration drawer omits extra delay buttons once cap is reached");
            Render(capped, Path.Combine(output, "延时上限提醒弹窗.png"));

            // Starting break from capped state must also keep overlay delay disabled (no bypass)
            Click(In<Button>(capped).Single(b => b.Name == "FinishRestNow"));
            Window center = overlays.Last().Item1; Layout(center);
            var overlayDelay = In<Button>(center).Single(b => b.Name == "BreakOverlayDelay");
            Check(!overlayDelay.IsEnabled && overlayDelay.Content.ToString().Contains("已达延时上限（3/3）"),
                "central break overlay prevents bypassing the delay cap");
            Call(owner, "DelayBreak", 5);
            Check(timer.IsBreak && store.Load().BreakDelayCount == 3, "direct DelayBreak call is blocked at cap");
        });

        // 7b. Mini buffer and corner reminder at delay cap
        var miniCap = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true, MiniWidgetVisible = true, BreakDelayCount = 3, BreakDelayTotalMinutes = 15 };
        WithController(app, Path.Combine(output, "break-delay-cap-mini"), miniCap, delegate(DesktopController owner, Window main, StateStore store)
        {
            var timer = Field<TimerEngine>(owner, "engine");
            timer.DelayBreak(300000, "5 分钟后休息", DateTime.UtcNow.AddMinutes(-5));
            Call(owner, "EnsureMiniWidget");
            Window mini = Field<Window>(owner, "mini");
            mini.Left = 100; mini.Top = 100;
            timer.Tick(DateTime.UtcNow);
            Call(owner, "Complete");
            Layout(mini);
            Check(In<TextBlock>(mini).Any(t => t.Name == "MiniBreakDelayLimit" && t.Text.Contains("3/3")) &&
                !In<Button>(mini).Any(b => b.Name == "MiniBreakDelay5"),
                "mini buffer hides delay buttons and displays cap notice at delay limit");
            Render(mini, Path.Combine(output, "迷你窗延时上限.png"));
        });

        var cornerCap = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true, GentleAlerts = true, BreakDelayCount = 3, BreakDelayTotalMinutes = 15 };
        WithController(app, Path.Combine(output, "break-delay-cap-corner"), cornerCap, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            var timer = Field<TimerEngine>(owner, "engine");
            timer.DelayBreak(300000, "5 分钟后休息", DateTime.UtcNow.AddMinutes(-5));
            timer.Tick(DateTime.UtcNow);
            Call(owner, "Complete");
            Window corner = shown.Last(); Layout(corner);
            Check(In<TextBlock>(corner).Any(t => t.Name == "CornerDelayLimit" && t.Text.Contains("已达上限")) &&
                !In<Button>(corner).Any(b => b.Name == "CornerDelay5"),
                "corner buffer hides delay buttons and displays cap notice at delay limit");
            Render(corner, Path.Combine(output, "角落延时上限.png"));
        });

        // 8. Break options UI controls for long break & delay limit
        var optCycle = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true };
        WithController(app, Path.Combine(output, "break-options-long"), optCycle, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Click(E<Button>(main, "BreakOptionsButton"));
            Window pane = shown.Last(); Layout(pane);
            var interval = In<ComboBox>(pane).Single(c => c.Name == "OptionLongBreakInterval");
            var longMin = In<ComboBox>(pane).Single(c => c.Name == "OptionLongBreakMinutes");
            var minFocus = In<ComboBox>(pane).Single(c => c.Name == "OptionLongBreakMinFocus");
            var delayLimit = In<ComboBox>(pane).Single(c => c.Name == "OptionBreakDelayLimit");
            interval.SelectedIndex = 2; // every 3 rounds
            longMin.SelectedIndex = 1; // 20 minutes
            minFocus.SelectedIndex = 2; // 20 minutes threshold
            delayLimit.SelectedIndex = 3; // unlimited (-1)
            SavedState saved = store.Load();
            Check(!saved.DisableLongBreak && saved.EffectiveLongBreakInterval == 3 && saved.EffectiveLongBreakMinutes == 20 &&
                saved.EffectiveLongBreakMinFocusMinutes == 20 && saved.EffectiveBreakDelayMaxCount == 0 &&
                E<TextBlock>(main, "BreakSummaryText").Text.Contains("每 3 轮长休 20 分") &&
                E<TextBlock>(main, "BreakSummaryText").Text.Contains("延时不限"),
                "long-break and delay-limit controls persist immediately and update main summary");
            interval.SelectedIndex = 0; // disable long break
            Check(store.Load().DisableLongBreak && !longMin.IsEnabled && !minFocus.IsEnabled,
                "disabling long break disables dependent duration and threshold selectors");
        });

        VisualPolishAndAutoTheme(app, output);
    }

    static void VisualPolishAndAutoTheme(Application app, string output)
    {
        var uiThemeType = typeof(DesktopController).Assembly.GetType("Forestime.UiTheme");
        var readDarkField = uiThemeType.GetField("ReadSystemDarkMode", System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic);
        var originalReader = (Func<bool>)readDarkField.GetValue(null);
        var themeInit = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, AutoBreak = true, DraftTaskName = "润色视觉细节" };
        try
        {
            readDarkField.SetValue(null, (Func<bool>)(() => false));
            WithController(app, Path.Combine(output, "visual-polish"), themeInit, delegate(DesktopController owner, Window main, StateStore store)
            {
                var shown = new List<Window>(); QuietPresenter(owner, shown);
                var display = E<TextBlock>(main, "TimeDisplay");
                Check(System.Windows.Documents.Typography.GetNumeralAlignment(display) == FontNumeralAlignment.Tabular,
                    "main clock display uses tabular numerals to prevent horizontal jitter");
                var cycleDots = E<StackPanel>(main, "CycleDotsPanel");
                Check(cycleDots.Visibility == Visibility.Visible && cycleDots.Children.Count == 2,
                    "clock dial displays visual cycle dots for long-break progress");

                // Select Theme 3 (晴山雾蓝) and render main + appearance dialog
                Click(E<Button>(main, "Appearance"));
                Window looks = shown.Last(); Layout(looks);
                Click(In<Button>(looks).Single(b => b.Name == "Theme3"));
                Layout(main); Layout(looks);
                var blueBg = ((System.Windows.Media.SolidColorBrush)main.Background).Color;
                Check(store.Load().ThemeIndex == 3 && blueBg.B > blueBg.R && blueBg.B > 220,
                    "fourth theme Misty Mountain Blue applies cleanly");
                Render(looks, Path.Combine(output, "外观与阅读-新版.png"));

                // Advance to mid-round running state to verify ProgressHead bead and filled cycle dot
                var timer = Field<TimerEngine>(owner, "engine");
                Click(E<Button>(main, "StartButton"));
                timer.Tick(timer.DeadlineUtc.AddMilliseconds(1));
                Call(owner, "Complete");
                Click(ActionButton(shown.Last(), "暂不休息"));
                Click(E<Button>(main, "StartButton"));
                Call(owner, "DrawProgress", 0.62);
                Layout(main);
                Check(E<System.Windows.Shapes.Ellipse>(main, "ProgressHead").Visibility == Visibility.Visible &&
                    ((Border)cycleDots.Children[0]).Width > ((Border)cycleDots.Children[1]).Width,
                    "active progress renders tip bead and expanded completed cycle dot");
                Render(main, Path.Combine(output, "晴山雾蓝-主界面.png"));

                // Diary DatePicker uses custom theme template in both light and dark modes
                Page(main, "DiaryNav"); Layout(main);
                var pickDay = E<DatePicker>(main, "DiaryPickDay");
                pickDay.ApplyTemplate();
                Check(pickDay.Template.FindName("PickerFrame", pickDay) is Border,
                    "diary DatePicker uses custom themed control template");
                Render(main, Path.Combine(output, "三行日志-美化日期-浅色.png"));

                // AutoTheme tracks system dark/light preference dynamically
                readDarkField.SetValue(null, (Func<bool>)(() => true));
                var autoToggle = In<CheckBox>(looks).Single(c => c.Name == "AutoThemeToggle");
                CheckBoxClick(autoToggle, true);
                Layout(main); Layout(looks);
                var darkBg = ((System.Windows.Media.SolidColorBrush)main.Background).Color;
                Check(store.Load().AutoTheme && store.Load().ThemeIndex == 3 && darkBg.G < 65,
                    "enabling AutoTheme switches to Night Forest when system is dark while preserving preferred light theme");
                Render(main, Path.Combine(output, "三行日志-美化日期-夜间.png"));

                readDarkField.SetValue(null, (Func<bool>)(() => false));
                Call(owner, "SyncThemeFromSystem");
                Layout(main);
                var restoredLightBg = ((System.Windows.Media.SolidColorBrush)main.Background).Color;
                Check(restoredLightBg.B > restoredLightBg.R && restoredLightBg.B > 220,
                    "switching system back to light restores preferred daytime theme automatically");
                Click(ActionButton(looks, "完成"));
            });
        }
        finally
        {
            readDarkField.SetValue(null, originalReader);
        }
    }
}
