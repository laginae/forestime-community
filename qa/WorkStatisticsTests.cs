// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using Forestime;

static class WorkStatisticsTests
{
    sealed class Session
    {
        public readonly WorkRecords Data;
        public readonly WorkStatistics Work;
        public readonly TimerEngine Timer;
        public DateTime Now;
        public long Awake;
        public Session(DateTime now, TimeZoneInfo zone, WorkRecords data)
        {
            Now = now; Data = data;
            Work = new WorkStatistics(Data, zone, delegate { return Awake; });
            Timer = new TimerEngine(Work);
            Timer.RecordWorkThrough(Now);
        }
        public void Add(long ticks)
        {
            Now = Now.AddTicks(ticks); Awake += ticks;
            Timer.Tick(Now);
        }
        public void Minutes(int n) { Add(n * TimeSpan.TicksPerMinute); }
        public void Category(int index) { Timer.RecordWorkThrough(Now); Work.SelectCategory(index); }
    }
    static int checks;
    const long Minute = TimeSpan.TicksPerMinute;
    static void Check(bool condition, string message) { checks++; if (!condition) throw new Exception(message); }
    static void Equal(long expected, long actual, string name) { Check(actual == expected, name + ": " + actual + " vs " + expected); }
    static DateTime Utc(int y, int m, int d, int h, int min) { return new DateTime(y, m, d, h, min, 0, DateTimeKind.Utc); }

    public static int Run(string directory)
    {
        checks = 0;
        TimeZoneInfo china = TimeZoneInfo.CreateCustomTimeZone("QA+8", TimeSpan.FromHours(8), "QA", "QA");
        DateTime sunday = new DateTime(2024, 12, 29), monday = sunday.AddDays(1);
        Session s = new Session(Utc(2024, 12, 29, 15, 45), china, new WorkRecords());
        s.Category(1); s.Timer.StartStopwatch(s.Now);
        s.Minutes(15); s.Category(2);
        s.Minutes(10);
        Equal(15 * Minute, s.Work.OnDay(sunday), "minutes before local midnight");
        Equal(10 * Minute, s.Work.OnDay(monday), "minutes after local midnight");
        Equal(15 * Minute, s.Work.InWeek(sunday), "week ending Sunday");
        Equal(10 * Minute, s.Work.InWeek(monday.AddDays(2)), "week crossing New Year");
        Equal(15 * Minute, s.Work.CategoryOnDay(sunday, 1), "daily categories before a switch");
        Equal(10 * Minute, s.Work.CategoryOnDay(monday, 2), "daily categories after a switch");
        Equal(1, s.Work.TreeCount, "partial sessions of different kinds earn a whole tree");
        Check(s.Work.TreeAt(0).Day == "2024-12-30" && s.Work.TreeAt(0).Category == 2 && s.Work.TreeAt(0).Species == 2, "earning date and species at the threshold");
        s.Work.SetSpecies(2, 3);
        s.Minutes(50);
        Check(s.Work.TreeCount == 3 && s.Work.TreeAt(0).Species == 2 && s.Work.TreeAt(1).Species == 3, "mapping changes only affect future trees; two thresholds in one tick");
        Equal(2, s.Work.SpeciesOnDay(monday, 3), "calendar groups by actual planted species");
        s.Timer.Pause(s.Now); s.Minutes(300); s.Timer.Reset(s.Now);
        Equal(75 * Minute, s.Work.TotalTicks, "pause and reset preserve past totals");
        s.Timer.StartCountdown(10 * 60000, "work", s.Now); s.Minutes(3);
        Check(s.Timer.BeginImmediateBreak(300000, "break", s.Now), "enter immediate break");
        s.Minutes(5); s.Minutes(20);
        Equal(78 * Minute, s.Work.TotalTicks, "break + time waiting for acknowledgement");
        Check(s.Timer.ResumeInterruptedWork(s.Now), "resume after break");
        s.Minutes(12);
        Equal(85 * Minute, s.Work.TotalTicks, "late tick stops at original work deadline");
        Equal(10 * Minute, s.Work.TreeProgressTicks, "carry over progress after a break");
        s.Timer.StartAlarm(s.Now.AddMinutes(30), "alarm", s.Now); s.Minutes(31);
        s.Timer.SnoozeReminder(300000, "alarm snooze", s.Now);
        TimerSnapshot snoozed = s.Timer.Snapshot();
        Check(snoozed.IsReminderDelay && !s.Timer.IsWorking, "snoozed reminders remain separate from work");
        s.Minutes(5);
        s.Timer.StartCountdown(300000, "delay", s.Now); s.Timer.IsBreakDelay = true; s.Minutes(5);
        s.Timer.StartCountdown(300000, "break", s.Now, true); s.Minutes(5);
        Equal(85 * Minute, s.Work.TotalTicks, "alarm, snooze, break-delay and scheduled rest excluded");
        s.Category(WorkStatistics.Untracked); s.Timer.StartStopwatch(s.Now); s.Minutes(35);
        Equal(85 * Minute, s.Work.TotalTicks, "an explicitly untracked stopwatch must not grow trees");
        s.Category(2);

        Session exact = new Session(Utc(2024, 12, 31, 15, 35), china, new WorkRecords());
        exact.Timer.StartCountdown(1500000, "midnight", exact.Now);
        exact.Add(25 * Minute - 1); Equal(0, exact.Work.TreeCount, "one tick short of first tree");
        exact.Add(1); exact.Timer.RecordWorkThrough(exact.Now);
        Equal(1, exact.Work.TreeCount, "tree once at threshold");
        Equal(25 * Minute, exact.Work.OnDay(new DateTime(2024, 12, 31)), "midnight work assigned to prior date");
        Equal(0, exact.Work.OnDay(new DateTime(2025, 1, 1)), "no time assigned to tomorrow before work begins");
        Equal(1, exact.Work.TreesOnDay(new DateTime(2025, 1, 1)), "midnight tree earned on new month and year");
        exact.Timer.StartCountdown(1500000, "precision", exact.Now);
        exact.Add(12999); exact.Timer.Pause(exact.Now); exact.Minutes(1); exact.Timer.Resume(exact.Now);
        exact.Add(25 * Minute - 12999);
        Equal(2, exact.Work.TreeCount, "sub-millisecond partial pause must not lose a whole tree");
        exact.Timer.StartCountdown(1500000, "追加", exact.Now); exact.Minutes(9);
        exact.Timer.AddTime(300000, exact.Now); exact.Timer.Reset(exact.Now);
        Equal(59 * Minute, exact.Work.TotalTicks, "reset credits only elapsed work, not added minutes");

        Session sleep = new Session(Utc(2026, 11, 15, 15, 50), china, new WorkRecords());
        sleep.Timer.StartStopwatch(sleep.Now); sleep.Minutes(3);
        sleep.Now = sleep.Now.AddHours(8); sleep.Timer.Tick(sleep.Now);
        Equal(3 * Minute, sleep.Work.TotalTicks, "sleep alone does not earn trees");
        sleep.Minutes(4); Equal(4 * Minute, sleep.Work.OnDay(new DateTime(2026, 11, 16)), "awake work continues the next day");
        sleep.Timer.StartCountdown(60000, "expired while asleep", sleep.Now);
        sleep.Now = sleep.Now.AddHours(2); sleep.Timer.Tick(sleep.Now);
        Equal(7 * Minute, sleep.Work.TotalTicks, "no retroactive sleeping countdown credit");

        StateStore store = new StateStore(Path.Combine(directory, "work-journal"));
        s.Timer.StartStopwatch(s.Now); s.Minutes(1);
        Check(store.Save(new SavedState { Work = s.Data, Timer = s.Timer.Snapshot() }), "save statistics and timer together");
        SavedState loaded = store.Load();
        Session again = new Session(s.Now.AddDays(4), china, loaded.Work);
        again.Timer.Restore(loaded.Timer); again.Timer.Tick(again.Now);
        Equal(s.Work.TotalTicks, again.Work.TotalTicks, "first observation after restart does not backfill offline gap");
        Check(again.Work.TreeCount == s.Work.TreeCount && again.Work.SpeciesFor(2) == 3 && again.Work.Category == 2, "trees, chosen category and species survive restart");
        again.Minutes(14);
        Equal(4, again.Work.TreeCount, "persistent remainder produces exactly the next tree");
        Equal(14 * Minute, again.Work.OnDay(again.Now.AddHours(8).Date), "first day after restart");
        string oldDirectory = Path.Combine(directory, "old-work-profile");
        Directory.CreateDirectory(oldDirectory);
        File.WriteAllText(Path.Combine(oldDirectory, "state.json"), "{\"Version\":1,\"DraftTask\":\"旧版事项\",\"DraftDurationMs\":1500000,\"History\":[{\"Task\":\"旧提醒\",\"Detail\":\"倒计时 25 分钟\"}]}");
        SavedState old = new StateStore(oldDirectory).Load();
        Session upgraded = new Session(s.Now, china, old.Work);
        Check(old.DraftTask == "旧版事项" && old.History.Count == 1 && upgraded.Work.TreeCount == 0 && upgraded.Work.TotalTicks == 0, "old settings and history migrate without fabricating work");

        TimeZoneInfo eastern = TimeZoneInfo.FindSystemTimeZoneById("Eastern Standard Time");
        Session spring = new Session(Utc(2026, 3, 8, 5, 0), eastern, new WorkRecords());
        spring.Timer.StartStopwatch(spring.Now); spring.Minutes(24 * 60);
        Equal(23 * 60 * Minute, spring.Work.OnDay(new DateTime(2026, 3, 8)), "23 hour DST day");
        Equal(60 * Minute, spring.Work.OnDay(new DateTime(2026, 3, 9)), "next local day after spring transition");
        Session autumn = new Session(Utc(2026, 11, 1, 4, 0), eastern, new WorkRecords());
        autumn.Timer.StartStopwatch(autumn.Now); autumn.Minutes(26 * 60);
        Equal(25 * 60 * Minute, autumn.Work.OnDay(new DateTime(2026, 11, 1)), "25 hour DST day");
        Equal(60 * Minute, autumn.Work.OnDay(new DateTime(2026, 11, 2)), "next local day after autumn transition");
        return checks;
    }
}
