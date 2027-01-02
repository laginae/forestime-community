// SPDX-License-Identifier: MPL-2.0
using System;
using System.Globalization;
using System.IO;
using System.Text;
using System.Threading;
using Forestime;

static class ReviewLogTests
{
    const long Minute = TimeSpan.TicksPerMinute;
    static int checks;
    static void Check(bool pass, string message) { checks++; if (!pass) throw new Exception(message); }
    static void Eq(long actual, long expected, string name) { Check(actual == expected, name + ": " + actual + " vs " + expected); }
    sealed class Clock
    {
        public long Awake;
        public DateTime Now = new DateTime(2026, 10, 31, 15, 54, 0, DateTimeKind.Utc);
        public readonly TimeZoneInfo Zone = TimeZoneInfo.CreateCustomTimeZone("Review+08", TimeSpan.FromHours(8), "Review", "Review");
        public void Advance(TimerEngine timer, long ticks)
        {
            Now = Now.AddTicks(ticks); Awake += ticks;
            timer.Tick(Now);
        }
    }
    static string[] Row(string path, string date)
    {
        foreach (string line in File.ReadAllLines(path, Encoding.UTF8))
            if (line.StartsWith(date + ",", StringComparison.Ordinal)) return line.Split(',');
        throw new Exception("Missing CSV date: " + date);
    }

    static void CheckReminderClearPersistence(string directory)
    {
        StateStore store = new StateStore(directory);
        SavedState state = new SavedState { DraftTask = "继续写作" };
        state.History.Add(new ReminderRecord { Task = "old-reminder-only" });
        state.Work.Days["2026-11-01"] = new long[] { Minute, 0, 0, 0 };
        Check(store.Save(state) && store.Save(state), "prepare both state files for reminder clear");
        string primary = Path.Combine(directory, "state.json");
        string backup = primary + ".bak";
        string originalBackup = File.ReadAllText(backup);
        foreach (string path in new[] { backup, primary })
        {
            using (FileStream held = File.Open(path, FileMode.Open, FileAccess.Read, FileShare.Read))
            {
                Check(!store.ClearRecentReminders(state), "a locked file prevents a successful clear");
                Check(state.History.Count == 1 && store.Load().History.Count == 1, "failed clear leaves the active and persisted reminders available for retry");
                Check(File.ReadAllText(backup) == originalBackup, "failed clear preserves the existing recovery copy");
            }
        }
        Check(store.ClearRecentReminders(state) && store.Load().History.Count == 0, "retry clears the persisted reminders");
        Check(!File.ReadAllText(backup).Contains("old-reminder-only") && File.ReadAllText(backup) == File.ReadAllText(primary), "recovery copy retains the complete cleared snapshot");
        Check(!File.Exists(Path.Combine(directory, StateStore.ReminderBackupTemp)), "successful clear discards the temporary recovery copy");
        state.History.Add(new ReminderRecord { Task = "new reminder" });
        Check(store.Save(state), "new reminders can be saved following a clear");
        SavedState loaded = store.Load();
        Check(loaded.History.Count == 1 && loaded.History[0].Task == "new reminder" &&
            loaded.Work.Days["2026-11-01"][0] == Minute && loaded.DraftTask == "继续写作", "later saves retain only the new reminder and preserve other records");
    }

    public static int Run(string directory)
    {
        checks = 0;
        // 后续还会创建两层配置目录和原子写入临时文件，给 Windows 路径长度留出空间。
        string run = Path.Combine(directory, "review-" + Guid.NewGuid().ToString("N").Substring(0, 12));
        string profile = Path.Combine(run, "profile"), logDir = Path.Combine(run, "logs");
        Directory.CreateDirectory(profile);
        Clock clock = new Clock();
        SavedState state = new SavedState { DraftDurationMs = 1200000, MiniWidgetNatural = true };
        state.History.Add(new ReminderRecord { Task = "旧提醒" });
        state.Work.Days["2026-10-29"] = new long[] { 25 * Minute, 0, 0, 0 };
        state.Work.Trees.Add(new PlantedTree { Day = "2026-10-29", Category = 0, Species = 0 });
        WorkStatistics stats = new WorkStatistics(state.Work, clock.Zone, delegate { return clock.Awake; });
        TimerEngine engine = new TimerEngine(stats);
        engine.RecordWorkThrough(clock.Now);
        stats.SelectCategory(2); stats.SetSpecies(2, 3);
        engine.StartCountdown(1200000, "事项原文不进入 CSV", clock.Now);
        clock.Advance(engine, 2 * Minute); // local 23:56
        Check(engine.BeginImmediateBreak(10 * 60000, "休息", clock.Now), "begin break");
        clock.Advance(engine, 6 * Minute); // next day 00:02
        DateTime oct31 = new DateTime(2026, 10, 31), nov1 = oct31.AddDays(1);
        Eq(stats.RestOnDay(oct31), 4 * Minute, "pre-midnight rest");
        Eq(stats.RestOnDay(nov1), 2 * Minute, "post-midnight rest");
        engine.Pause(clock.Now); clock.Advance(engine, 5 * Minute);
        Eq(stats.TotalRestTicks, 6 * Minute, "paused break excluded");
        engine.Resume(clock.Now); clock.Advance(engine, Minute);
        Check(engine.ResumeInterruptedWork(clock.Now), "end break early");
        Eq(stats.TotalRestTicks, 7 * Minute, "early return credits only the elapsed break");
        clock.Advance(engine, Minute + 12345);
        Eq(stats.TotalTicks, 28 * Minute + 12345, "rest never inflates work");
        Eq(stats.TreeCount, 1, "no extra tree during break");
        engine.Reset(clock.Now);
        engine.StartCountdown(60000, "休息 1 分钟", clock.Now, true);
        clock.Advance(engine, 5 * Minute);
        Eq(stats.TotalRestTicks, 8 * Minute, "late callback caps at the break deadline");
        engine.RestartBreak(300000, "再休息", clock.Now);
        engine.AddTime(60000, clock.Now); clock.Advance(engine, 2 * Minute); engine.Reset(clock.Now);
        Eq(stats.TotalRestTicks, 10 * Minute, "extended break only credits elapsed time on reset");
        engine.StartAlarm(clock.Now.AddMinutes(5), "alarm", clock.Now); clock.Advance(engine, 5 * Minute);
        engine.SnoozeReminder(60000, "snooze", clock.Now); clock.Advance(engine, Minute);
        engine.StartCountdown(60000, "休息前延时", clock.Now); engine.IsBreakDelay = true; clock.Advance(engine, Minute);
        Eq(stats.TotalRestTicks, 10 * Minute, "alarm, snooze and break delay are not rest");
        engine.StartCountdown(120000, "休息", clock.Now, true);
        clock.Now = clock.Now.AddHours(2); engine.Tick(clock.Now);
        Eq(stats.TotalRestTicks, 10 * Minute, "sleep gap does not count as rest");
        StateStore store = new StateStore(profile);
        state.Timer = engine.Snapshot();
        Check(store.Save(state), "persist daily work and rest");
        SavedState loaded = store.Load();
        WorkStatistics restored = new WorkStatistics(loaded.Work, clock.Zone, delegate { return clock.Awake; });
        Eq(restored.TotalRestTicks, stats.TotalRestTicks, "daily rest survives restart");
        Check(restored.RestTrackingStarted == stats.RestTrackingStarted && restored.ReviewId == stats.ReviewId, "coverage and ownership survive restart");
        TimerEngine restoredTimer = new TimerEngine(restored);
        restoredTimer.StartCountdown(60000, "休息", clock.Now, true);
        loaded.Timer = restoredTimer.Snapshot();
        WorkStatistics reopened = new WorkStatistics(loaded.Work, clock.Zone, delegate { return clock.Awake; });
        TimerEngine overnight = new TimerEngine(reopened); overnight.Restore(loaded.Timer);
        overnight.Tick(clock.Now.AddDays(1));
        Eq(reopened.TotalRestTicks, stats.TotalRestTicks, "no rest backfill across application downtime");

        ReviewLog log = new ReviewLog(profile, logDir, stats.ReviewId);
        CultureInfo prior = Thread.CurrentThread.CurrentCulture;
        string allPath = Path.Combine(logDir, "另存的全部记录.csv"), monthPath = Path.Combine(run, "11月.csv");
        string auto = Path.Combine(logDir, ReviewLog.AutomaticName);
        try
        {
            Thread.CurrentThread.CurrentCulture = new CultureInfo("de-DE");
            Check(log.Sync(stats, clock.Now, true), "build automatic report");
            Eq(log.Export(allPath, stats, clock.Now, null), 4, "explicit all-history range includes an empty intervening day");
            Eq(log.Export(monthPath, stats, clock.Now, nov1), 1, "current month stops at today");
        }
        finally { Thread.CurrentThread.CurrentCulture = prior; }
        byte[] bytes = File.ReadAllBytes(auto);
        Check(bytes[0] == 0xef && bytes[1] == 0xbb && bytes[2] == 0xbf, "UTF-8 BOM for Excel and AI readers");
        string csv = File.ReadAllText(auto, new UTF8Encoding(false, true));
        Check(csv == File.ReadAllText(allPath) && csv.Contains("\r\n") && !csv.Contains("事项原文"), "manual and automatic data match without raw task text");
        string[] old = Row(auto, "2026-10-29");
        Check(old[2] == "1500" && old[3] == "" && old[13] == "未记录", "missing historical rest stays blank");
        string[] first = Row(auto, "2026-10-31");
        Check(first[3] == "240" && first[13].Contains("23:54:00 +08:00"), "first day discloses partial coverage");
        string[] current = Row(monthPath, "2026-11-01");
        Check(current.Length == 16 && current[1] == "周日" && current[2] == "60.0012345" && current[6] == current[2],
            "culture-independent exact seconds and category attribution");
        Check(current[3] == "360" && current[14] == "当日快照" && current[15].EndsWith("+08:00"), "current rest and as-of metadata");
        Check(Row(auto, "2026-10-30")[2] == "0", "intervening zero-work day is explicit");
        Check(log.Sync(stats, clock.Now, true) && File.ReadAllLines(auto).Length == 5, "repeated sync never duplicates a date");
        bool reserved = false; try { log.Export(auto, stats, clock.Now, nov1); } catch (IOException) { reserved = true; }
        Check(reserved && File.ReadAllLines(auto).Length == 5, "manual month export cannot replace automatic all-history log");
        using (FileStream locked = new FileStream(auto, FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            Check(!log.Sync(stats, clock.Now, true) && !String.IsNullOrEmpty(log.LastError), "locked automatic log leaves actionable status");
            Check(File.ReadAllText(auto) == csv, "last complete automatic log survives failed replacement");
        }
        Check(log.Sync(stats, clock.Now, false) && String.IsNullOrEmpty(log.LastError), "automatic update retries successfully");

        string foreign = Path.Combine(run, "another-profile");
        ReviewLog other = new ReviewLog(foreign, logDir, Guid.NewGuid().ToString("N"));
        Check(other.Sync(stats, clock.Now, true) && other.UsingFallback && !String.Equals(other.AutomaticPath, auto), "another profile cannot overwrite the original log");
        string unavailable = Path.Combine(run, "not-a-directory");
        File.WriteAllText(unavailable, "ordinary file");
        ReviewLog fallback = new ReviewLog(profile, unavailable, stats.ReviewId);
        Check(fallback.Sync(stats, clock.Now, true) && fallback.UsingFallback, "unavailable install folder falls back to the data directory");
        string orphan = Path.Combine(logDir, ".forestime-review-" + stats.ReviewId + "-" + Guid.NewGuid().ToString("N") + ".tmp");
        string shortOrphan = Path.Combine(logDir, ".ft-" + stats.ReviewId + "-" + Guid.NewGuid().ToString("N") + ".tmp");
        string keep = Path.Combine(logDir, "我的文件.tmp");
        File.WriteAllText(orphan, "old"); File.WriteAllText(shortOrphan, "current"); File.WriteAllText(keep, "keep");
        string stateTemp = Path.Combine(profile, "state.json.tmp"); File.WriteAllText(stateTemp, "incomplete");
        string backupTemp = Path.Combine(profile, StateStore.ReminderBackupTemp); File.WriteAllText(backupTemp, "old recovery copy");
        string credential=Path.Combine(profile,"deepseek-key.dpapi");
        string generated=credential+"."+Guid.NewGuid().ToString("N")+".tmp";
        string lookalike=credential+".readme.tmp";
        string unrelatedTemp=Path.Combine(profile,"unrelated."+Guid.NewGuid().ToString("N")+".tmp");
        foreach(var testPath in new[]{credential,generated,lookalike,unrelatedTemp})File.WriteAllText(testPath,"fixture");
        string cleaned = log.ClearTemporaryFiles();
        Check(!File.Exists(generated) && File.Exists(credential) && File.Exists(lookalike) && File.Exists(unrelatedTemp),
            "only exact credential temporary names are removed");
        Check(cleaned.Contains("5 个") && !File.Exists(orphan) && !File.Exists(shortOrphan) && !File.Exists(stateTemp) && !File.Exists(backupTemp), "cache cleanup recognizes current and legacy owned temp files");
        Check(File.Exists(keep) && File.Exists(auto) && File.Exists(allPath) && store.Load().Work.Trees.Count == 1, "cleanup preserves history and exports");
        string status;
        WorkRecords priorRecords = state.Work;
        state.ReturnStep = "revise graph"; state.ReturnStepOwner = "synthetic";
        Check(store.Save(state), "prepare regular state backup before reset");
        string backupBefore = File.ReadAllText(Path.Combine(profile, "state.json.bak"));
        using (FileStream blockState = new FileStream(stateTemp, FileMode.Create, FileAccess.ReadWrite, FileShare.None))
        {
            Check(!log.ResetHistory(store, state, stats, clock.Now, out status), "failed state commit aborts reset");
            Check(state.ReturnStep=="revise graph" && state.ReturnStepOwner=="synthetic","restore the private return step after failure");
            Check(File.ReadAllText(auto) == csv && Object.ReferenceEquals(state.Work, priorRecords) && stats.TreeCount == 1 && state.History.Count == 1, "failed reset restores auto log and in-memory history");
            Check(File.ReadAllText(Path.Combine(profile, "state.json.bak")) == backupBefore, "failed reset also restores the normal state backup");
        }
        engine.StartStopwatch(clock.Now); state.Timer = engine.Snapshot();
        Check(store.Save(state), "make pre-reset snapshot");
        Check(log.ResetHistory(store, state, stats, clock.Now, out status), "explicit history reset commits");
        var afterClear=store.Load();
        Check(afterClear.ReturnStep==null && afterClear.ReturnStepOwner==null && state.ReturnStep==null,"erase the private return step in the same commit");
        Eq(stats.TreeCount, 0, "forest reset"); Eq(stats.TotalTicks, 0, "work reset"); Eq(stats.TotalRestTicks, 0, "rest reset");
        Check(stats.TreeProgressTicks == 0 && stats.FirstDay == null && state.History.Count == 0, "forest progress and recent reminders reset");
        Check(stats.Category == 2 && stats.SpeciesFor(2) == 3 && store.Load().MiniWidgetNatural && state.Timer.State == (int)RunState.Running, "reset keeps timer and preferences");
        Check(File.ReadAllLines(auto).Length == 2 && Row(auto, "2026-11-01")[2] == "0" && Row(auto, "2026-11-01")[3] == "0", "automatic file replaced with new epoch");
        Check(File.ReadAllText(allPath) == csv && File.Exists(monthPath) && File.Exists(keep), "user snapshots and unrelated files preserved");
        Check(!File.Exists(Path.Combine(profile, "state.json.bak")) && !File.Exists(fallback.AutomaticPath), "no old regular backup or owned fallback report after reset");
        clock.Advance(engine, Minute); Eq(stats.TotalTicks, Minute, "running work restarts accounting at reset instant");
        Check(store.Save(state) && store.Load().Work.Trees.Count == 0, "old history does not return after saving again");
        DateTime next = clock.Now.AddDays(1);
        Check(log.Sync(stats, next, false) && Row(auto, "2026-11-02")[3] == "0", "tracked no-rest day is zero, not blank");
        CheckReminderClearPersistence(Path.Combine(run, "clear-reminders"));
        return checks;
    }
}
