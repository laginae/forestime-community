// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using Forestime;

static class EngineTests
{
    static int assertions;
    static void Assert(bool value, string message) { assertions++; if (!value) throw new Exception(message); }
    static void Equal(double expected, double actual, string message) { Assert(Math.Abs(expected - actual) < 0.01, message + ": expected " + expected + ", actual " + actual); }
    static void Reject(Action action, string message) { bool rejected = false; try { action(); } catch (ArgumentException) { rejected = true; } Assert(rejected, message); }

    static int Main(string[] args)
    {
        try
        {
            DateTime start = new DateTime(2026, 11, 6, 6, 0, 0, DateTimeKind.Utc);
            TimerEngine timer = new TimerEngine();
            timer.StartCountdown(60000, "喝水", start);
            Equal(42654, timer.Remaining(start.AddMilliseconds(17346)), "Refresh cadence must not affect elapsed time");
            Assert(!timer.Tick(start.AddMilliseconds(59999)), "Must not finish a millisecond early");
            Assert(timer.Tick(start.AddMilliseconds(60000)), "Must finish at exact deadline");
            Assert(!timer.Tick(start.AddHours(2)), "Completion must fire once only");
            Equal(0, timer.Remaining(start.AddHours(2)), "Completion must clamp to zero");

            timer.StartCountdown(60000, "休息", start);
            timer.Pause(start.AddSeconds(12));
            Equal(48000, timer.Remaining(start.AddHours(5)), "Pause must exclude all paused time");
            timer.AddTime(300000, start.AddHours(5));
            timer.Resume(start.AddHours(5));
            Equal(348000, timer.Remaining(start.AddHours(5)), "Resume must retain added time");
            Assert(!timer.Tick(start.AddHours(5).AddSeconds(347)), "Paused countdown must retain deadline precision");
            Assert(timer.Tick(start.AddHours(5).AddSeconds(348)), "Resumed countdown must complete exactly");

            timer.StartCountdown(1000, "休眠恢复", start);
            Assert(timer.Tick(start.AddHours(8)), "Delayed refresh after sleep must surface missed deadline");
            timer.StartCountdown(60000, "加时", start);
            timer.AddTime(300000, start.AddSeconds(30));
            Equal(330000, timer.Remaining(start.AddSeconds(30)), "Add time must extend the existing deadline");
            Reject(delegate { timer.StartCountdown(0, "", start); }, "Zero duration must be rejected");
            Reject(delegate { timer.StartCountdown(Double.NaN, "", start); }, "NaN must be rejected");
            Reject(delegate { timer.StartCountdown(TimerEngine.MaximumDurationMs + 1, "", start); }, "Oversized duration must be rejected");
            timer.StartCountdown(TimerEngine.MaximumDurationMs, "", start);
            Reject(delegate { timer.AddTime(1000, start); }, "Overflow must leave a valid timer");
            Equal(TimerEngine.MaximumDurationMs, timer.DurationMs, "Rejected addition must not mutate duration");

            timer.StartStopwatch(start);
            Equal(1500, timer.Elapsed(start.AddMilliseconds(1500)), "Stopwatch elapsed");
            timer.Pause(start.AddSeconds(2));
            Equal(2000, timer.Elapsed(start.AddDays(1)), "Paused stopwatch must not count paused time");
            timer.Resume(start.AddDays(1));
            Equal(5000, timer.Elapsed(start.AddDays(1).AddSeconds(3)), "Stopwatch resume must retain prior time");
            Assert(!timer.Tick(start.AddDays(100)), "Stopwatch must not trigger reminder");

            TimeZoneInfo zone = TimeZoneInfo.CreateCustomTimeZone("Test+08", TimeSpan.FromHours(8), "Test", "Test");
            DateTime beforeMidnight = new DateTime(2026, 11, 6, 15, 59, 30, DateTimeKind.Utc);
            DateTime alarm = TimerEngine.NextAlarmUtc(beforeMidnight, 0, 5, zone);
            Assert(alarm == new DateTime(2026, 11, 6, 16, 5, 0, DateTimeKind.Utc), "Alarm must roll across local midnight");
            Assert(TimerEngine.NextAlarmUtc(start, 14, 0, zone) == start.AddDays(1), "Same clock minute must select next occurrence");
            Reject(delegate { TimerEngine.NextAlarmUtc(start, 24, 0, zone); }, "24-hour input must reject 24");
            Reject(delegate { TimerEngine.NextAlarmUtc(start, 9, 60, zone); }, "Minute 60 must be rejected");
            timer.StartAlarm(alarm, "定点喝水", beforeMidnight);
            timer.Pause(beforeMidnight.AddSeconds(1));
            Assert(timer.State == RunState.Running, "Absolute alarm must not pause and drift");
            Assert(timer.Tick(alarm), "Absolute alarm must finish at due time");

            // Verify both repeated clock times during a DST fallback remain reachable.
            TimeZoneInfo.TransitionTime dstStart = TimeZoneInfo.TransitionTime.CreateFloatingDateRule(new DateTime(1, 1, 1, 2, 0, 0), 3, 2, DayOfWeek.Sunday);
            TimeZoneInfo.TransitionTime dstEnd = TimeZoneInfo.TransitionTime.CreateFloatingDateRule(new DateTime(1, 1, 1, 2, 0, 0), 11, 1, DayOfWeek.Sunday);
            TimeZoneInfo.AdjustmentRule rule = TimeZoneInfo.AdjustmentRule.CreateAdjustmentRule(new DateTime(2020,1,1), new DateTime(2030,12,31), TimeSpan.FromHours(1), dstStart, dstEnd);
            TimeZoneInfo dstZone = TimeZoneInfo.CreateCustomTimeZone("Test-DST", TimeSpan.FromHours(-5), "Test DST", "Test Standard", "Test Daylight", new[] { rule });
            Assert(TimerEngine.NextAlarmUtc(new DateTime(2026, 11, 1, 5, 0, 0, DateTimeKind.Utc), 1, 30, dstZone) == new DateTime(2026, 11, 1, 5, 30, 0, DateTimeKind.Utc), "Fallback first occurrence must remain reachable");
            Assert(TimerEngine.NextAlarmUtc(new DateTime(2026, 11, 1, 5, 45, 0, DateTimeKind.Utc), 1, 30, dstZone) == new DateTime(2026, 11, 1, 6, 30, 0, DateTimeKind.Utc), "Fallback second occurrence must remain reachable");
            Reject(delegate { TimerEngine.NextAlarmUtc(new DateTime(2026, 3, 8, 6, 0, 0, DateTimeKind.Utc), 2, 30, dstZone); }, "Nonexistent spring clock time must be rejected explicitly");

            // Auto-break flag: a normal countdown is not a break; the break overload marks it,
            // the mark survives a restart, and reset / reconfigure clear it so breaks never chain.
            TimerEngine focus = new TimerEngine();
            focus.StartCountdown(1500000, "专注", start);
            Assert(!focus.IsBreak, "A normal countdown must not be flagged as a break");
            focus.StartCountdown(300000, "休息 5 分钟", start, true);
            Assert(focus.IsBreak, "The break overload must flag the countdown as a break");
            Equal(300000, focus.DurationMs, "Break countdown must carry the 5 minute duration");
            TimerEngine breakRestored = new TimerEngine(); breakRestored.Restore(focus.Snapshot());
            Assert(breakRestored.IsBreak, "Break flag must survive snapshot / restore");
            breakRestored.Reset();
            Assert(!breakRestored.IsBreak, "Reset must clear the break flag");
            breakRestored.Configure(TimerMode.Countdown, 1500000);
            Assert(!breakRestored.IsBreak, "Configure must clear the break flag");
            Assert(!new SavedState().AutoBreak, "Auto-break must default to off");
            focus.StartCountdown(60000, "休息 1 分钟", start, true);
            Assert(focus.IsBreak, "A 1 minute break must be flagged as a break");
            Equal(60000, focus.DurationMs, "Break countdown must carry the 1 minute duration");
            focus.StartCountdown(900000, "休息 15 分钟", start, true);
            Equal(900000, focus.DurationMs, "Break countdown must carry the 15 minute duration");
            Assert(!new SavedState().PendingBreakOffer, "Pending break offer must default to off");
            TimerEngine delay = new TimerEngine();
            delay.StartCountdown(300000, "5 分钟后休息", start);
            delay.IsBreakDelay = true;
            Assert(!delay.IsBreak, "A delayed break must stay a normal countdown so the offer returns");
            Assert(delay.IsBreakDelay, "The delay flag must mark the waiting countdown");
            TimerEngine delayRestored = new TimerEngine(); delayRestored.Restore(delay.Snapshot());
            Assert(delayRestored.IsBreakDelay && !delayRestored.IsBreak, "Delay flag must survive snapshot / restore without becoming a break");
            Assert(delay.Tick(start.AddMinutes(5)), "Delayed break countdown must complete at its deadline");
            delayRestored.Reset();
            Assert(!delayRestored.IsBreakDelay, "Reset must clear the delay flag");
            delayRestored.Configure(TimerMode.Countdown, 1500000);
            Assert(!delayRestored.IsBreakDelay, "Configure must clear the delay flag");
            delayRestored.StartCountdown(1500000, "专注", start);
            Assert(!delayRestored.IsBreakDelay, "Starting a new countdown must clear the delay flag");

            // An early break must preserve the partially completed work, not restart its full duration.
            TimerEngine early = new TimerEngine();
            Assert(!early.CanTakeBreak, "An idle timer must not offer an immediate work break");
            early.StartCountdown(1500000, "整理阅读笔记", start);
            Assert(early.BeginImmediateBreak(300000, "休息 5 分钟", start.AddMinutes(2)), "A running work timer must enter an immediate break");
            Assert(early.IsBreak && early.HasInterruptedWork && !early.CanTakeBreak, "A break must retain one suspended work session and reject nested breaks");
            Equal(1380000, early.Snapshot().SuspendedWork.RemainingMs, "Two minutes of completed work must stay completed");
            Equal(300000, early.Remaining(start.AddMinutes(2)), "Immediate break must last five minutes");
            Assert(!early.BeginImmediateBreak(300000, "重复休息", start.AddMinutes(3)), "Repeated immediate-break action must not overwrite the saved work");
            early.AddTime(300000, start.AddMinutes(3));
            Equal(1380000, early.Snapshot().SuspendedWork.RemainingMs, "Adding break time must not extend the work timer");
            Assert(early.Tick(start.AddMinutes(20)), "An elapsed break must finish even after a delayed refresh");
            Assert(early.HasInterruptedWork, "Break completion must wait for explicit work continuation");
            TimerEngine earlyRestored = new TimerEngine(); earlyRestored.Restore(early.Snapshot());
            Assert(earlyRestored.ResumeInterruptedWork(start.AddDays(1)), "Completed break must restore work after a restart or long absence");
            Equal(1380000, earlyRestored.Remaining(start.AddDays(1)), "Break and acknowledgement delay must not consume work time");
            Equal(1500000, earlyRestored.DurationMs, "Original progress-ring duration must survive the break");
            Assert(earlyRestored.Task == "整理阅读笔记" && earlyRestored.State == RunState.Running && !earlyRestored.IsBreak, "Original task and running state must be restored");
            Assert(!earlyRestored.ResumeInterruptedWork(start.AddDays(1)), "Work continuation must be consumed once");
            Assert(earlyRestored.Tick(start.AddDays(1).AddMinutes(23)), "Resumed work must finish after its remaining 23 minutes");

            early.StartCountdown(60000, "暂停的工作", start);
            early.Pause(start.AddSeconds(10));
            Assert(early.BeginImmediateBreak(1000, "短休息", start.AddHours(1)), "Paused work must also support an immediate break");
            early.Pause(start.AddHours(1).AddMilliseconds(100));
            early.Resume(start.AddHours(2));
            early.RestartBreak(300000, "再休息 5 分钟", start.AddHours(2));
            Assert(early.HasInterruptedWork && early.IsBreak, "Extending a break must preserve its suspended work and break identity");
            early.ResumeInterruptedWork(start.AddHours(3));
            Equal(50000, early.Remaining(start.AddHours(3)), "Paused work must exclude all pause and break time");
            early.BeginImmediateBreak(1000, "休息", start.AddHours(3));
            early.Reset();
            Assert(!early.HasInterruptedWork, "Reset must discard the interrupted session deliberately");

            early.StartStopwatch(start);
            early.Pause(start.AddSeconds(12));
            early.Resume(start.AddMinutes(1));
            Assert(early.BeginImmediateBreak(300000, "休息", start.AddMinutes(1).AddSeconds(3)), "Stopwatch work must support an immediate break");
            TimerEngine watchRestored = new TimerEngine(); watchRestored.Restore(early.Snapshot());
            watchRestored.ResumeInterruptedWork(start.AddHours(1));
            Equal(15000, watchRestored.Elapsed(start.AddHours(1)), "Stopwatch must retain elapsed work while excluding paused time and break time");
            Assert(watchRestored.Mode == TimerMode.Stopwatch, "Stopwatch must not turn into a countdown after its break");
            Equal(17000, watchRestored.Elapsed(start.AddHours(1).AddSeconds(2)), "Restored stopwatch must keep counting from its previous total");
            timer.StartAlarm(start.AddHours(1), "固定时间", start);
            Assert(!timer.CanTakeBreak && !timer.BeginImmediateBreak(300000, "休息", start), "Absolute alarms must not be displaced by immediate breaks");
            delay.StartCountdown(300000, "延后再休息", start); delay.IsBreakDelay = true;
            Assert(!delay.CanTakeBreak, "A waiting-for-break countdown must not be treated as active work");
            early.StartCountdown(1000, "即将到时", start);
            Assert(!early.BeginImmediateBreak(300000, "休息", start.AddSeconds(1)), "A due work timer must complete rather than being silently replaced by a break");

            string directory = args[0];
            Directory.CreateDirectory(directory);
            using (InstanceLease firstLease = InstanceLease.TryAcquire(directory))
            {
                Assert(firstLease != null, "First instance must acquire the state directory");
                using (InstanceLease secondLease = InstanceLease.TryAcquire(directory)) Assert(secondLease == null, "Second instance must not open the same state directory");
                Assert(firstLease.ConsumeActivation(), "Second launch must request restoring the first window");
                Assert(!firstLease.ConsumeActivation(), "Activation request must be consumed once");
            }
            using (InstanceLease nextLease = InstanceLease.TryAcquire(directory)) Assert(nextLease != null, "Closing the first instance must release its lock");
            StateStore store = new StateStore(directory);
            early.StartCountdown(1500000, "保存工作", start);
            early.BeginImmediateBreak(300000, "休息", start.AddMinutes(2));
            SavedState interrupted = new SavedState { Timer = early.Snapshot(), DraftDurationMs = 1500000, DraftTask = "保存工作" };
            Assert(store.Save(interrupted), "Interrupted work must be saved with the break");
            SavedState interruptedLoaded = store.Load();
            TimerEngine diskRestored = new TimerEngine(); diskRestored.Restore(interruptedLoaded.Timer);
            Assert(diskRestored.HasInterruptedWork && diskRestored.ResumeInterruptedWork(start.AddDays(1)), "Suspended work must survive a full JSON round trip");
            Equal(1380000, diskRestored.Remaining(start.AddDays(1)), "Persisted work progress must remain frozen during the break");
            Equal(1500000, interruptedLoaded.DraftDurationMs, "Immediate break must not replace the focus-duration draft");
            timer.StartCountdown(120000, "喝水，再继续工作 🌿", start);
            SavedState saved = new SavedState { Timer = timer.Snapshot(), DraftTask = "中文提醒", SoundEnabled = false };
            Assert(store.Save(saved), "First state write must succeed");
            saved.AlwaysOnTop = true;
            saved.AutoBreak = true;
            saved.PendingBreakOffer = true;
            saved.MiniWidgetVisible = true;
            saved.MiniWidgetPositioned = true;
            saved.MiniWidgetLeft = 120.5;
            saved.MiniWidgetTop = 240;
            saved.MiniWidgetScale = 1.2;
            saved.MiniWidgetOpacity = 0.65;
            saved.MiniWidgetNatural = true;
            saved.MiniWidgetTextFollow = true;
            saved.AutoBreakMinutes = 10;
            saved.DisableAutoStartBreak = true;
            saved.DisableCenterBreak = true;
            saved.BreakPauseRemindMinutes = 15;
            Assert(store.Save(saved), "Atomic state replacement must succeed");
            SavedState loaded = store.Load();
            TimerEngine restored = new TimerEngine(); restored.Restore(loaded.Timer);
            Equal(30000, restored.Remaining(start.AddSeconds(90)), "Restart must retain original deadline");
            Assert(restored.Task == "喝水，再继续工作 🌿" && loaded.DraftTask == "中文提醒", "UTF-8 JSON must preserve Chinese and emoji");
            Assert(!loaded.SoundEnabled && loaded.AlwaysOnTop, "Preferences must survive restart");
            Assert(loaded.AutoBreak, "Auto-break preference must survive restart");
            Assert(loaded.EffectiveAutoBreakMinutes == 10 && loaded.DisableAutoStartBreak && loaded.DisableCenterBreak && loaded.EffectiveBreakPauseRemindMinutes == 15,
                "Break workflow preferences must survive restart");
            SavedState defaults = new SavedState();
            Assert(defaults.EffectiveAutoBreakMinutes == 5 && defaults.EffectiveBreakPauseRemindMinutes == 10 && !defaults.DisableAutoStartBreak && !defaults.DisableCenterBreak,
                "Default break workflow preferences must match expected defaults");
            defaults.BreakPauseRemindMinutes = -1;
            Assert(defaults.EffectiveBreakPauseRemindMinutes == 0, "Disabled pause reminder must resolve to zero minutes");

            // Break pause timestamp tracking and persistence
            TimerEngine breakPause = new TimerEngine();
            breakPause.StartCountdown(300000, "休息 5 分钟", start, true);
            breakPause.Pause(start.AddSeconds(40));
            Assert(breakPause.BreakPausedUtc == start.AddSeconds(40), "Pausing a break must record UTC pause start");
            Equal(600000, breakPause.BreakPausedMs(start.AddSeconds(40).AddMinutes(10)), "BreakPausedMs must report elapsed pause duration");
            TimerEngine breakPauseRestored = new TimerEngine();
            breakPauseRestored.Restore(breakPause.Snapshot());
            Assert(breakPauseRestored.BreakPausedUtc == start.AddSeconds(40), "Break pause timestamp must survive snapshot/restore");
            breakPauseRestored.Resume(start.AddMinutes(12));
            Assert(breakPauseRestored.BreakPausedUtc == default(DateTime) && breakPauseRestored.BreakPausedMs(start.AddMinutes(15)) == 0,
                "Resuming a break must clear pause timestamp");

            // Long break defaults, actual focus qualification (>= 15 min), cycle staleness, and delay limits
            SavedState cycleDefaults = new SavedState();
            Assert(!cycleDefaults.DisableLongBreak && cycleDefaults.EffectiveLongBreakInterval == 2 &&
                cycleDefaults.EffectiveLongBreakMinutes == 15 && cycleDefaults.EffectiveLongBreakMinFocusMinutes == 15 &&
                cycleDefaults.EffectiveBreakDelayMaxCount == 3 && cycleDefaults.CanDelayBreak && cycleDefaults.RemainingBreakDelays == 3,
                "Long break and delay-limit defaults must match expected values");

            TimerEngine qualifiedTimer = new TimerEngine();
            qualifiedTimer.StartCountdown(1500000, "深度工作", start);
            qualifiedTimer.Pause(start.AddMinutes(10));
            qualifiedTimer.Resume(start.AddMinutes(25));
            Assert(qualifiedTimer.BeginImmediateBreak(300000, "中途小休", start.AddMinutes(27)), "Mid-round break starts cleanly");
            Assert(qualifiedTimer.ResumeInterruptedWork(start.AddMinutes(35)), "Interrupted focus resumes cleanly");
            Assert(qualifiedTimer.FinishCountdown(start.AddMinutes(39)), "Early finish after 16 active minutes completes countdown");
            Equal(16 * 60000.0, qualifiedTimer.LastFocusMs, "LastFocusMs must capture active focus excluding pause and immediate break");
            TimerEngine qualifiedRestored = new TimerEngine();
            qualifiedRestored.Restore(qualifiedTimer.Snapshot());
            Equal(16 * 60000.0, qualifiedRestored.LastFocusMs, "LastFocusMs must survive snapshot/restore");

            TimerEngine shortEarlyTimer = new TimerEngine();
            shortEarlyTimer.StartCountdown(1500000, "短早退", start);
            Assert(shortEarlyTimer.FinishCountdown(start.AddMinutes(14)), "Early finish at 14 minutes completes");
            Equal(14 * 60000.0, shortEarlyTimer.LastFocusMs, "14-minute early finish records exact active focus");

            TimerEngine longBreakTimer = new TimerEngine();
            longBreakTimer.StartCountdown(900000, "长休息 15 分钟", start, true, true);
            Assert(longBreakTimer.IsBreak && longBreakTimer.IsLongBreak, "Long break overload must set both IsBreak and IsLongBreak");
            TimerEngine longBreakRestored = new TimerEngine();
            longBreakRestored.Restore(longBreakTimer.Snapshot());
            Assert(longBreakRestored.IsBreak && longBreakRestored.IsLongBreak, "IsLongBreak must survive snapshot/restore");
            longBreakRestored.RestartBreak(1200000, "长休息 20 分钟", start.AddMinutes(1), true);
            Assert(longBreakRestored.IsLongBreak && longBreakRestored.DurationMs == 1200000, "RestartBreak must keep/update IsLongBreak");
            longBreakRestored.Reset();
            Assert(!longBreakRestored.IsLongBreak && longBreakRestored.LastFocusMs == 0, "Reset must clear IsLongBreak and LastFocusMs");

            SavedState cycleState = new SavedState { AutoBreak = true };
            Assert(!cycleState.RecordCompletedFocus(14 * 60000.0, start.AddMinutes(14), zone, true), "Focus under 15 minutes must not count toward long break");
            Assert(cycleState.FocusCycleCount == 0 && !cycleState.IsLongBreakDue && cycleState.PlannedBreakMinutes == 5,
                "Unqualified round must leave cycle count unchanged");
            Assert(cycleState.RecordCompletedFocus(25 * 60000.0, start.AddMinutes(25), zone, true), "First 25-minute round qualifies");
            Assert(cycleState.FocusCycleCount == 1 && !cycleState.IsLongBreakDue && cycleState.PlannedBreakMinutes == 5,
                "First qualified round must keep short break");
            Assert(cycleState.RecordCompletedFocus(15 * 60000.0, start.AddMinutes(45), zone, true), "Second 15-minute round within 90 minutes qualifies");
            Assert(cycleState.FocusCycleCount == 2 && cycleState.IsLongBreakDue && cycleState.PlannedBreakMinutes == 15,
                "Second qualified round must trigger long break");
            // Long single session starting 5 minutes after round 1 must not falsely expire the cycle
            SavedState deepWorkCycle = new SavedState { AutoBreak = true };
            Assert(deepWorkCycle.RecordCompletedFocus(25 * 60000.0, start.AddMinutes(25), zone, true), "Round 1 completes");
            Assert(deepWorkCycle.RecordCompletedFocus(100 * 60000.0, start.AddMinutes(130), zone, true), "100-minute round starting 5 minutes later stays in same cycle");
            Assert(deepWorkCycle.FocusCycleCount == 2 && deepWorkCycle.IsLongBreakDue, "Gap between rounds (not total elapsed) governs staleness");
            // Gap > 90 minutes resets cycle
            SavedState staleGapCycle = new SavedState { AutoBreak = true };
            Assert(staleGapCycle.RecordCompletedFocus(25 * 60000.0, start.AddMinutes(25), zone, true), "Round 1 completes before long absence");
            Assert(staleGapCycle.RecordCompletedFocus(25 * 60000.0, start.AddMinutes(145), zone, true), "Round 2 starts 95 minutes later");
            Assert(staleGapCycle.FocusCycleCount == 1 && !staleGapCycle.IsLongBreakDue, "Absence over 90 minutes must reset focus cycle");
            // Cross local calendar day resets cycle
            SavedState crossDayCycle = new SavedState { AutoBreak = true };
            DateTime lateNight = new DateTime(2026, 11, 6, 15, 50, 0, DateTimeKind.Utc); // 23:50 +08
            Assert(crossDayCycle.RecordCompletedFocus(25 * 60000.0, lateNight, zone, true), "Late night round qualifies");
            Assert(crossDayCycle.RecordCompletedFocus(25 * 60000.0, lateNight.AddMinutes(30), zone, true), "After-midnight round starts new day cycle");
            Assert(crossDayCycle.FocusCycleCount == 1 && !crossDayCycle.IsLongBreakDue, "Crossing local midnight must reset focus cycle");
            // Disabling long break & configuring unlimited delays
            cycleState.DisableLongBreak = true;
            Assert(cycleState.EffectiveLongBreakInterval == 0 && !cycleState.IsLongBreakDue && cycleState.PlannedBreakMinutes == 5,
                "Disabling long break must immediately fall back to short break");
            cycleState.BreakDelayMaxCount = -1;
            cycleState.BreakDelayCount = 10;
            Assert(cycleState.EffectiveBreakDelayMaxCount == 0 && cycleState.CanDelayBreak, "Unlimited delay mode must allow further delays");
            // Persist & normalize new fields
            SavedState persistCycle = new SavedState
            {
                AutoBreak = true,
                LongBreakInterval = 3,
                LongBreakMinutes = 20,
                LongBreakMinFocusMinutes = 20,
                FocusCycleCount = 2,
                FocusCycleUpdatedUtcTicks = start.Ticks,
                PendingLongBreak = true,
                BreakDelayMaxCount = 2,
                BreakDelayCount = 2,
                BreakDelayTotalMinutes = 15,
                BreakPauseSnoozeCount = 2,
                BreakPauseSnoozeMinutes = 10,
                Timer = longBreakTimer.Snapshot()
            };
            Assert(store.Save(persistCycle), "Cycle and delay fields must save cleanly");
            SavedState loadedCycle = store.Load();
            Assert(loadedCycle.EffectiveLongBreakInterval == 3 && loadedCycle.EffectiveLongBreakMinutes == 20 &&
                loadedCycle.EffectiveLongBreakMinFocusMinutes == 20 && loadedCycle.FocusCycleCount == 2 &&
                loadedCycle.PendingLongBreak && loadedCycle.EffectiveBreakDelayMaxCount == 2 && !loadedCycle.CanDelayBreak &&
                loadedCycle.BreakDelayCount == 2 && loadedCycle.BreakDelayTotalMinutes == 15 &&
                loadedCycle.BreakPauseSnoozeCount == 2 && loadedCycle.BreakPauseSnoozeMinutes == 10 &&
                loadedCycle.Timer.IsLongBreak,
                "All long-break and delay-tracking fields must survive JSON round trip");
            // Out-of-range values clamp safely on load
            persistCycle.LongBreakInterval = 99;
            persistCycle.LongBreakMinutes = 500;
            persistCycle.LongBreakMinFocusMinutes = 999;
            persistCycle.BreakDelayMaxCount = 99;
            persistCycle.BreakDelayCount = -5;
            persistCycle.BreakPauseSnoozeCount = -2;
            Assert(store.Save(persistCycle), "Out-of-range test state saves");
            SavedState clamped = store.Load();
            Assert(clamped.EffectiveLongBreakInterval == 2 && clamped.EffectiveLongBreakMinutes == 15 &&
                clamped.EffectiveLongBreakMinFocusMinutes == 15 && clamped.EffectiveBreakDelayMaxCount == 3 &&
                clamped.BreakDelayCount == 0 && clamped.BreakPauseSnoozeCount == 0,
                "Out-of-range long-break and delay fields must clamp back to safe defaults");
            // Theme 3 (晴山雾蓝) and AutoTheme persistence + bounds check
            persistCycle.ThemeIndex = 3;
            persistCycle.AutoTheme = true;
            Assert(store.Save(persistCycle), "AutoTheme and fourth theme save cleanly");
            SavedState loadedTheme = store.Load();
            Assert(loadedTheme.ThemeIndex == 3 && loadedTheme.AutoTheme, "Fourth theme and AutoTheme must survive JSON round trip");
            persistCycle.ThemeIndex = 9;
            Assert(store.Save(persistCycle), "Invalid theme index saves for load validation");
            Assert(store.Load().ThemeIndex == 0, "Invalid theme index must clamp back to default");

            // RecentCompletedForBreak lookup for finish-note continuity
            TaskNotebook breakNotes = new TaskNotebook { Enabled = true, DraftPlan = "检查结果" };
            TimerEngine noteTimer = new TimerEngine(null, breakNotes);
            noteTimer.StartCountdown(60000, "喝水", start, "核对表格");
            Assert(noteTimer.Tick(start.AddMinutes(1)), "Task countdown completes");
            noteTimer.StartCountdown(300000, "休息 5 分钟", start.AddMinutes(1), true);
            Assert(breakNotes.RecentCompletedForBreak(noteTimer) != null && breakNotes.RecentCompletedForBreak(noteTimer).Title == "核对表格",
                "RecentCompletedForBreak must expose just-completed task during break");
            Assert(loaded.PendingBreakOffer, "Pending break offer must survive restart");
            Assert(!restored.IsBreak, "A restored normal countdown must not be flagged as a break");
            Equal(120.5, loaded.MiniWidgetLeft, "Mini widget X position must survive restart");
            Assert(loaded.MiniWidgetVisible && loaded.MiniWidgetPositioned && Math.Abs(loaded.MiniWidgetTop - 240) < 0.01, "Mini widget visibility and position must survive restart");
            Assert(loaded.MiniWidgetNatural && loaded.MiniWidgetTextFollow && Math.Abs(loaded.MiniWidgetScale - 1.2) < 0.01 && Math.Abs(loaded.MiniWidgetOpacity - 0.65) < 0.01, "Mini widget appearance must survive restart");
            Assert(restored.Tick(start.AddHours(1)), "Expired restored timer must complete on first refresh");
            saved.Timer = restored.Snapshot(); saved.PendingReminder = true;
            Assert(store.Save(saved), "Pending reminder write");
            Assert(store.Load().PendingReminder, "Unacknowledged reminder must survive restart");
            File.WriteAllText(System.IO.Path.Combine(directory, "state.json"), "invalid data", System.Text.Encoding.UTF8);
            SavedState recovered = store.Load();
            Assert(recovered != null && recovered.DraftDurationMs == 1500000, "Malformed state must recover with defaults");
            Assert(Directory.GetFiles(directory, "state.unreadable-*.json").Length > 0, "Unreadable state must be preserved for diagnosis");
            Console.WriteLine("PASS: " + assertions + " assertions. Countdown / pause / add-time / sleep-gap / stopwatch / local alarms / DST / auto-break / break-choice / break-delay / immediate-break / resume-work / restart / persistence.");
            Console.WriteLine("PASS: " + WorkStatisticsTests.Run(directory) + " work statistics, calendar and forest assertions.");
            Console.WriteLine("PASS: " + ReviewLogTests.Run(directory) + " rest, CSV, cleanup and history reset assertions.");
            Console.WriteLine("PASS: " + TaskNotebookTests.Run(directory) + " task-note lifecycle, persistence and export assertions.");
            Console.WriteLine("PASS: " + MottoTests.Run(directory) + " grouped motto playback and settings assertions.");
            Console.WriteLine("PASS: " + DailyDigestTests.Run(directory) + " daily digest, scheduler, credential and HTTP assertions.");
            Console.WriteLine("PASS: " + UpgradeTests.Run(directory) + " diary, alerts, time union and simulated WebDAV assertions.");
            Console.WriteLine("PASS: " + WorkflowTests.Run(directory) + " focus, review, report source and migration assertions.");
            Console.WriteLine("PASS: " + WalkTests.Run(directory) + " walk, timeline, private library and preference assertions.");
            Console.WriteLine("PASS: " + HomeTests.Run(directory) + " home state, sandtable, privacy and study-desk assertions.");
            Console.WriteLine("PASS: " + CompanionTests.Run(directory) + " companion prefs, nature notes, privacy and bridge assertions.");
            Console.WriteLine("PASS: " + ReadingTests.Run(directory) + " reading corpus, spaced review, cross-window and privacy assertions.");
            Console.WriteLine("PASS: " + LeisureTests.Run(directory) + " leisure prefs, safe-spot, field-guide, rollback and privacy assertions.");
            Console.WriteLine("PASS: " + CommunityProfileTests.Run(directory) + " community identity, isolation and transfer assertions.");
            return 0;
        }
        catch (Exception ex) { Console.Error.WriteLine("FAIL: " + ex); return 1; }
    }
}
