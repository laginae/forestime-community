// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using Forestime;

static class UpgradeTests
{
    static int checks;
    static void Check(bool value, string label)
    {
        checks++;
        if (!value)
            throw new Exception(label);
    }

    static DateTime At(int h, int m = 0)
    {
        return new DateTime(2026, 11, 17, h, m, 0, DateTimeKind.Utc);
    }

    static T Copy<T>(T v)
    {
        return LocalFiles.Parse<T>(LocalFiles.Json(v));
    }

    internal static int Run(string root)
    {
        string dir = Path.Combine(root, "upgrade-" + Guid.NewGuid().ToString("N").Substring(0, 7));
        Directory.CreateDirectory(dir);
        var db = new DiaryBook();
        string day = "2026-11-17";
        Check(db.WorkStarted(day, At(9)) && !db.WorkStarted(day, At(10)) && db.NextDue(At(9)) == day, "one first-work reminder");
        db.For(day).Draft = new DiaryEntry
        {
            Improve = "保留草稿"
        };
        db.Defer(day, At(23, 30));
        db = Copy(db);
        Check(db.NextDue(At(23, 59)) == null && db.NextDue(At(23, 30).AddHours(1)) == day && db.For(day).Draft.Improve == "保留草稿", "snooze across midnight and restart");
        db.Finish(day, new DiaryEntry { Best = "昨日方法校对", Improve = "更早核对", Priority = "完成图三" });
        Check(db.NextDue(At(23, 30).AddDays(5)) == null && !db.WorkStarted(day, At(10)), "completed day suppresses another popup");
        string range = db.Range(day, day, false);
        Check(range.Contains("完成图三") && range.Contains(DiaryBook.Questions[0]) && db.Range("2026-11-18", "2026-11-18", false) == "", "date-range Markdown");
        db.For("2026-11-18").Skipped = true;
        Check(!db.WorkStarted("2026-11-18", At(9).AddDays(1)), "skip persists");
        var book = new ReminderBook();
        string a = Guid.NewGuid().ToString("N"), b = Guid.NewGuid().ToString("N");
        var once = ExtraReminder.Create("喝水", ReminderRepeat.AfterMinutes, At(9), 0, 0, 5, At(9), TimeZoneInfo.Utc, null);
        var other = ExtraReminder.Create("站起来", ReminderRepeat.AtDate, At(9), 545, 0, 0, At(9), TimeZoneInfo.Utc, null);
        book.Put(once, a);
        book.Put(other, a);
        book.Advance(a, At(9, 5), TimeZoneInfo.Utc);
        Check(book.Due(a, At(9, 5)).Count == 2 && book.Due(b, At(9, 5)).Count == 0, "same minute group and designated owner");
        book = Copy(book);
        Check(!book.Advance(a, At(9, 6), TimeZoneInfo.Utc) && book.Occurrences.Count == 2, "restart idempotent occurrences");
        var first = book.Due(a, At(9, 6)).First(x => x.Rule == once.Id);
        first.ShowAt = At(9, 11).Ticks;
        Check(book.Due(a, At(9, 10)).Count == 1 && book.Due(a, At(9, 11)).Count == 2, "snooze targets only this occurrence");
        book.Ask(once.Id, b);
        Check(!book.Transfer(b, At(9, 10)) && book.Owners[once.Id].Device == a, "offline handoff waits for previous owner");
        Check(book.Transfer(a, At(9, 10)) && book.Owners[once.Id].Device == b, "original device releases before new owner");
        book.Advance(b, At(9, 11), TimeZoneInfo.Utc);
        Check(book.Due(b, At(9, 11)).Count == 1 && book.Due(a, At(9, 11)).All(x => x.Rule != once.Id), "snoozed notice follows ownership exactly once");
        var fri = new DateTime(2026, 11, 20, 18, 0, 0, DateTimeKind.Utc);
        var wd = ExtraReminder.Create("工作日", ReminderRepeat.Weekdays, fri, 540, 0, 0, fri, TimeZoneInfo.Utc, null);
        Check(new DateTime(wd.FirstUtc).DayOfWeek == DayOfWeek.Monday, "weekdays skip weekend");
        var weekly = ExtraReminder.Create("周选", ReminderRepeat.Weekly, fri, 540, 1 << 6, 0, fri, TimeZoneInfo.Utc, null);
        Check(new DateTime(weekly.FirstUtc).DayOfWeek == DayOfWeek.Sunday, "weekly specified day");
        book.Put(wd, a);
        book.Advance(a, fri.AddDays(7), TimeZoneInfo.Utc);
        Check(book.Due(a, fri.AddDays(7)).Count(x => x.Rule == wd.Id) == 5, "missed recurring occurrences collected");
        var tz = TimeZoneInfo.FindSystemTimeZoneById("Eastern Standard Time");
        var spring = ExtraReminder.ToUtc(new DateTime(2026, 3, 8, 2, 30, 0), tz);
        Check(TimeZoneInfo.ConvertTimeFromUtc(spring, tz).Hour == 3, "DST nonexistent wall time");
        var timeline = new WorkTimeline();
        var left = new WorkSpan
        {
            Id = a,
            Day = day,
            EndDay = day,
            Category = 1,
            Species = 1,
            Start = At(9).Ticks,
            End = At(9, 40).Ticks
        };
        var right = new WorkSpan
        {
            Id = b,
            Day = day,
            EndDay = day,
            Category = 2,
            Species = 2,
            Start = At(9, 30).Ticks,
            End = At(10).Ticks
        };
        timeline.Spans[a] = left;
        timeline.Spans[b] = right;
        var totals = new WorkRecords
        {
            Timeline = timeline
        };
        var overlaps = new Dictionary<string, WorkOverlap>();
        timeline.Render(totals, overlaps);
        var work = new WorkStatistics(totals, TimeZoneInfo.Utc);
        Check(work.TotalTicks == TimeSpan.FromHours(1).Ticks && work.TreeCount == 2 && work.TreeProgressTicks == TimeSpan.FromMinutes(10).Ticks, "40+30 min overlap -> 60 min, 2 trees, 10 min remaining credit");
        Check(overlaps.Count == 1 && work.Overlaps.Count == 1, "classification dispute still visible after reload");
        timeline.Choices[overlaps.Keys.Single()] = b;
        work.RebuildTimeline();
        Check(work.CategoryOnDay(At(9), 2) == TimeSpan.FromMinutes(30).Ticks && work.TotalTicks == TimeSpan.FromHours(1).Ticks, "class resolution preserves total");
        var rest = Copy(left);
        rest.Id = Guid.NewGuid().ToString("N");
        rest.Category = -1;
        rest.Start = At(9, 55).Ticks;
        rest.End = At(10, 5).Ticks;
        timeline.Spans[rest.Id] = rest;
        work.RebuildTimeline();
        Check(work.TotalRestTicks == TimeSpan.FromMinutes(5).Ticks, "overlapping rest does not count twice");
        var old = new WorkRecords();
        old.Days[day] = new long[]
        {
            TimeSpan.TicksPerMinute,
            0,
            0,
            0
        };
        new WorkStatistics(old, TimeZoneInfo.Utc);
        Check(old.Timeline.Legacy[day].Work[0] == TimeSpan.TicksPerMinute && old.Timeline.Spans.Count == 0, "legacy totals retain provenance");
        var legacyGroup = new CloudReplica();
        var alternative = new CloudReplica();
        var legacyState = new SavedState { Work=old };
        var leftBase = old.Timeline.Legacy[day];
        var rightBase = Copy(leftBase); rightBase.Work[0]=TimeSpan.FromMinutes(3).Ticks;
        string key = "legacy/"+day;
        legacyGroup.Set(key,LocalFiles.Json(leftBase),a); alternative.Set(key,LocalFiles.Json(rightBase),b);
        legacyGroup.Accept(alternative.Rows[key].Single());
        Check(legacyGroup.Conflicts(false).Contains(key) && legacyGroup.Rows[key].Count==2,"ambiguous old daily totals retained as two choices");
        legacyGroup.Set(key,LocalFiles.Json(rightBase),a);
        CloudData.Apply(legacyState,db,legacyGroup,CloudData.Capture(legacyState,db,false),false);
        Check(new WorkStatistics(old,TimeZoneInfo.Utc).TotalTicks==TimeSpan.FromMinutes(3).Ticks,"selected legacy baseline replaces rather than adding totals");
        string publicKey="report/"+day, privateKey="diaryReport/"+day;
        var reports=new CloudReplica();var normalReport=new DigestReport{Text="公开进展"};
        var diaryReport=new DigestReport{Text="私人反思",UsesDiary=true};var model=new SavedState{Work=old,SoundEnabled=true};
        model.Digests.Reports[day]=normalReport;
        reports.Set(publicKey,LocalFiles.Json(normalReport),a);reports.Set(privateKey,LocalFiles.Json(diaryReport),b);
        reports.Set("pref/sound","false",a);
        string scope=reports.Conflicts(true).Single();
        Check(scope=="scope/"+day && reports.Versions(scope).Count==2,"different disclosure scopes are reviewable versions of one report");
        var affected=reports.Resolve(scope,reports.Versions(scope).Single(v=>v.Key==privateKey),b);
        CloudData.Apply(model,db,reports,CloudData.Capture(model,db,true),true,null,affected);
        Check(model.SoundEnabled&&model.Digests.Reports[day].UsesDiary&&reports.Rows[publicKey].Single().Value==null,
            "resolving a conflict preserves unrelated unsynced edits and withdraws the public copy");
        var rep = new CloudReplica();
        rep.Set("pref/sound", "true", a);
        var peer = Copy(rep);
        rep.Set("pref/sound", "false", a);
        peer.Set("pref/sound", "true", b);
        var changes = peer.Rows["pref/sound"].ToArray();
        foreach (var v in changes)
            rep.Accept(v);
        Check(rep.Conflicts(false).Contains("pref/sound"), "concurrent edits preserve two versions");
        rep.Set("pref/sound", "false", b);
        foreach (var v in changes)
            rep.Accept(v);
        Check(rep.Rows["pref/sound"].Count == 1 && rep.Winner("pref/sound", "false").Value == "false", "causal resolution dominates old copies");
        var sample = new SavedState
        {
            Work = old,
            Timer = new TimerSnapshot
            {
                Task = "PRIVATE-CURRENT-TIMER"
            },
            DraftTask = "PRIVATE-DRAFT",
            MiniWidgetLeft = 938277
        };
        sample.Digests.Reports[day] = new DigestReport
        {
            UsesDiary = true,
            Text = "PRIVATE-DERIVED"
        };
        var publicRows = CloudData.Capture(sample, db, false);
        string wire = LocalFiles.Json(publicRows);
        Check(!wire.Contains("PRIVATE") && !wire.Contains("昨日方法校对") && !wire.Contains("938277"), "allowlist excludes timer, coordinates, diaries and derived reports");
        var privateRows = CloudData.Capture(sample, db, true);
        Check(privateRows.ContainsKey("diary/" + day) && privateRows.ContainsKey("diaryReport/" + day), "opt-in dedicated private packet");
        var sec = Path.Combine(dir, "dav.dpapi");
        LocalFiles.SaveSecret(sec, MockNutstore.Secret);
        Check(LocalFiles.ReadSecret(sec) == MockNutstore.Secret && !Encoding.UTF8.GetString(File.ReadAllBytes(sec)).Contains(MockNutstore.Secret), "DPAPI application password");
        var options = new SyncOptions
        {
            Enabled = true,
            Schedule = "hours",
            Hours = 1,
            LastSuccess = At(9).Ticks
        };
        Check(options.NextDue(At(9), TimeZoneInfo.Utc) == At(10).Ticks, "hourly due");
        options.Schedule = "daily";
        options.DailyAt = "21:00";
        Check(options.NextDue(At(9), TimeZoneInfo.Utc) == At(21).Ticks, "daily wall clock");
        options.Schedule = "manual";
        Check(options.NextDue(At(9), TimeZoneInfo.Utc) == 0, "manual schedule");
        Dav(a, b, db, day);
        ReadingAndRecordSync(a);
        LegacyRecoveryAndClock(a);
        string oldFile = Path.Combine(dir, "locked-sample"), newFile = oldFile + ".new", backup = oldFile + ".bak";
        File.WriteAllText(oldFile, "原记录"); File.WriteAllText(newFile, "修改后");
        using (var held = File.Open(oldFile, FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            var release = new Thread(new ThreadStart(delegate { Thread.Sleep(45); held.Dispose(); }));
            release.Start();
            try { LocalFiles.Replace(newFile,oldFile,backup); } finally { release.Join(); }
        }
        Check(File.ReadAllText(oldFile) == "修改后" && File.ReadAllText(backup) == "原记录" && !File.Exists(newFile), "atomic save retries a transient Windows lock and preserves the prior version");
        return checks;
    }

    static void ReadingAndRecordSync(string device)
    {
        var s = new SavedState();
        s.Notebook.Enabled = true;
        var work = new WorkStatistics(s.Work, TimeZoneInfo.Utc, delegate { return -1; });
        var timer = new TimerEngine(work, s.Notebook);
        timer.StartCountdown(25 * 60000, "休息", At(8), "图注");
        var entry = s.Notebook.Active;
        timer.Tick(At(8,25));
        timer.StartCountdown(5 * 60000, "休息", At(8,25), true);
        timer.Tick(At(8,30));
        timer.StartStopwatch(At(8,30), "下一项");
        timer.Reset(At(8,33));
        Check(s.Work.Timeline.Spans.Values.Count(p => p.TaskId == entry.Id) == 1 &&
            s.Work.Timeline.Spans.Values.Single(p => p.Category < 0).TaskId == null &&
            s.Work.Timeline.Spans.Values.Any(p => p.TaskId == s.Notebook.Latest.Id), "actual work intervals have stable task links, rest is separate");
        s.Ideas.Draft = "旧内容";
        var idea = s.Ideas.CommitDraft(At(8));
        var remote = Copy(s);
        var db = new DiaryBook();
        var history = new CloudReplica();
        var before = CloudData.Capture(s, db, false);
        history.Observe(before, device, false, new HashSet<string>());
        entry.ReviewCategory = 2;
        work.SetSpecies(2,3);
        Check(work.ReclassifyTask(entry.Id, 2) == TimeSpan.FromMinutes(25).Ticks &&
            work.CategoryOnDay(At(8), 0) == TimeSpan.FromMinutes(3).Ticks && work.CategoryOnDay(At(8), 2) == TimeSpan.FromMinutes(25).Ticks &&
            work.TotalRestTicks == TimeSpan.FromMinutes(5).Ticks && work.TreeCount == 1 && s.Work.Trees.Single().Species == 3, "reclassifying moves only this task, including the planted tree");
        var text = new StringWriter(); s.Notebook.WriteExport(text);
        Check(text.ToString().Contains("\"开始时工作类型\":\"自由专注\"") && text.ToString().Contains("\"工作类型\":\"学习提升\""), "export keeps both original and corrected category");
        Check(work.ReclassifyTask(entry.Id, 2) == entry.WorkTicks && work.TotalTicks == TimeSpan.FromMinutes(28).Ticks, "reclassifying twice is idempotent");
        Check(work.ReclassifyTask("unknown", 3) == 0 && work.TreeCount == 1, "legacy or unlinked time is never guessed");
        idea.Text = "修改后的想法"; idea.Edited = new DateTimeOffset(At(9)); idea.Handled = idea.Edited;
        history.Observe(CloudData.Capture(s, db, false), device, false, new HashSet<string>());
        bool changed = CloudData.Apply(remote, db, history, before, false);
        var imported = new WorkStatistics(remote.Work, TimeZoneInfo.Utc);
        Check(changed && remote.Notebook.Entries[0].CategoryName == "学习提升" && imported.CategoryOnDay(At(8), 2) == entry.WorkTicks &&
            remote.Ideas.Entries.Single().Id == idea.Id && remote.Ideas.Entries.Single().Edited == idea.Edited, "a second device receives the corrected record, time and edited idea");
        s.Notebook.Entries.Remove(entry);
        history.Observe(CloudData.Capture(s, db, false), device, false, new HashSet<string>());
        CloudData.Apply(remote, db, history, CloudData.Capture(remote, db, false), false);
        Check(remote.Notebook.Entries.Count == 1 && remote.Notebook.Latest.Title == "下一项" && remote.Work.Timeline.Spans.Values.Any(p => p.TaskId == entry.Id)
            && imported.TreeCount == 1, "single deletion propagates without deleting credited time, other notes or trees");
        remote.PrepareMottos();
        var shared = new CloudReplica();
        var oldLibrary = remote.Mottos.Copy();
        oldLibrary.SutrasInstalled = false;
        oldLibrary.Groups[0].Name = "从旧电脑同步";
        foreach (var group in oldLibrary.Groups) group.PairLines = false;
        shared.Set("pref/mottos",LocalFiles.Json(oldLibrary),device);
        CloudData.Apply(remote,db,shared,CloudData.Capture(remote,db,false),false);
        Check(remote.Mottos.Groups.Count == 3 && remote.Mottos.Groups[0].Name == "从旧电脑同步" && remote.Mottos.Groups[1].PairLines &&
            remote.Mottos.SutrasInstalled, "library from an older peer restores two-line playback without duplicating the complete verses");
        var removed = remote.Mottos.Copy(); removed.Groups.RemoveAt(2);
        shared.Set("pref/mottos",LocalFiles.Json(removed),device);
        CloudData.Apply(remote,db,shared,CloudData.Capture(remote,db,false),false);
        Check(remote.Mottos.Groups.Count == 2 && !remote.Mottos.InstallSutras(), "intentional removal in a newer synced library is respected");
    }

    static void LegacyRecoveryAndClock(string device)
    {
        const long minute = TimeSpan.TicksPerMinute;
        string today = "2026-11-17", yesterday = "2026-11-16";
        var state = new SavedState();
        var line = state.Work.Timeline = new WorkTimeline();
        var prior = new LegacyWorkDay { Work = new[] { 0L, 0L, 0L, 5 * WorkStatistics.TreeTicks + 1490 * TimeSpan.TicksPerSecond } };
        for (int i = 0; i < 5; i++) prior.Trees.Add(new PlantedTree { Day = yesterday, Category = 3, Species = 3 });
        line.Legacy[yesterday] = prior;
        var legacy = new LegacyWorkDay { Work = new[] { 0L, 0L, 0L, 50 * minute + 2 * TimeSpan.TicksPerSecond } };
        legacy.Trees.Add(new PlantedTree { Day = today, Category = 3, Species = 3 });
        legacy.Trees.Add(new PlantedTree { Day = today, Category = 3, Species = 3 });
        line.Legacy[today] = legacy;
        var shortTask = new TaskEntry { Id = Guid.NewGuid().ToString("N"), Mode = TimerMode.Countdown, StartCategory = 3,
            Started = new DateTimeOffset(At(7)), Ended = new DateTimeOffset(At(7, 6)), WorkTicks = 2 * TimeSpan.TicksPerSecond, Outcome = NoteOutcome.EndedEarly };
        var first = new TaskEntry { Id = Guid.NewGuid().ToString("N"), Mode = TimerMode.Countdown, StartCategory = 3, ReviewCategory = 1,
            Started = new DateTimeOffset(At(7, 10)), Ended = new DateTimeOffset(At(7, 35)), WorkTicks = 25 * minute, Outcome = NoteOutcome.Finished };
        var second = new TaskEntry { Id = Guid.NewGuid().ToString("N"), Mode = TimerMode.Countdown, StartCategory = 3, ReviewCategory = 1,
            Started = new DateTimeOffset(At(7, 40)), Ended = new DateTimeOffset(At(8, 5)), WorkTicks = 25 * minute, Outcome = NoteOutcome.Finished };
        state.Notebook.Entries.AddRange(new[] { shortTask, first, second });
        string a = Guid.NewGuid().ToString("N"), b = Guid.NewGuid().ToString("N");
        line.Spans[a] = new WorkSpan { Id = a, Day = today, EndDay = today, Start = At(9).Ticks, End = At(9, 30).Ticks, Category = 2, Species = 2 };
        line.Spans[b] = new WorkSpan { Id = b, Day = today, EndDay = today, Start = At(9, 20).Ticks, End = At(9, 50).Ticks, Category = 1, Species = 1 };
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, delegate { return -1; });
        long total = work.TotalTicks, beforeAdmin = work.CategoryOnDay(At(0), 1), beforeWriting = work.CategoryOnDay(At(0), 3);
        int count = work.TreeCount;
        Check(work.RecoverLegacyTasks(state.Notebook) && work.TotalTicks == total && work.TreeCount == count &&
            work.CategoryOnDay(At(0), 1) - beforeAdmin == 50 * minute && beforeWriting - work.CategoryOnDay(At(0), 3) == 50 * minute,
            "fully matched old task totals are reclassified without changing overall work or tree count");
        Check(work.TreeAt(5).Category == 1 && work.TreeAt(5).Species == 1 && work.TreeAt(6).Category == 1 && work.TreeAt(6).Species == 1 &&
            legacy.Trees.All(t => t.Category == 3 && t.Species == 3) && legacy.Work[3] == 50 * minute + 2 * TimeSpan.TicksPerSecond,
            "two recoverable trees follow corrected types while the original legacy baseline is preserved");
        var clock = work.WorkOnClock(At(0));
        Check(clock.Hours[7] == 45 * minute && clock.Hours[8] == 5 * minute && clock.Hours[9] == 50 * minute &&
            clock.UnlocatedTicks == 2 * TimeSpan.TicksPerSecond && clock.Periods.Count == 4,
            "clock chart shows exact old tasks, merged new overlaps and honestly marks unlocated time");
        first.ReviewCategory = 2;
        Check(work.ReclassifyTask(first.Id, 2) == 25 * minute && work.TreeAt(5).Species == 2 && work.TreeAt(6).Species == 1 &&
            work.TotalTicks == total, "an attributed old task can be corrected again independently");
        clock = work.WorkOnClock(At(0));
        Check(clock.Periods.First().Category == 2 && clock.Periods[1].Category == 1, "legacy clock labels follow later type edits");
        var restored = Copy(state); var reopened = new WorkStatistics(restored.Work, TimeZoneInfo.Utc, delegate { return -1; });
        Check(!reopened.RecoverLegacyTasks(restored.Notebook) && reopened.TotalTicks == total && reopened.TreeAt(5).Species == 2 &&
            reopened.WorkOnClock(At(0)).UnlocatedTicks == 2 * TimeSpan.TicksPerSecond, "restart keeps the correction and cannot apply it twice");
        var noteFromAnotherDevice = restored.Notebook.Entries.Single(e => e.Id == first.Id);
        noteFromAnotherDevice.ReviewCategory = 3;
        Check(!reopened.RecoverLegacyTasks(restored.Notebook, null, new HashSet<string> { "legacy/" + today }) && reopened.TreeAt(5).Species == 2,
            "a conflicting old-day record is not silently reconciled");
        Check(!reopened.RecoverLegacyTasks(restored.Notebook, null, new HashSet<string> { "note/" + first.Id }) && reopened.TreeAt(5).Species == 2,
            "a conflicting task edit is not silently reconciled");
        Check(reopened.RecoverLegacyTasks(restored.Notebook) && reopened.TreeAt(5).Species == 3 && reopened.TotalTicks == total,
            "an unambiguous newer task type updates recovered trees without changing total work");
        noteFromAnotherDevice.ReviewCategory = null;
        Check(reopened.RecoverLegacyTasks(restored.Notebook) && reopened.TreeAt(5).Species == 3 && reopened.TotalTicks == total,
            "removing a recovered correction restores its preserved original category");
        var replica = new CloudReplica();
        replica.Set("legacy/" + today, LocalFiles.Json(legacy), device);
        CloudData.Validate(replica.Rows["legacy/" + today].Single(), device, false);
        var incoming = Copy(legacy);
        Check(incoming.ValidTasks() && incoming.Tasks[first.Id].ReviewCategory == 2, "legacy attribution survives cloud serialization and validation");
        incoming.Tasks[first.Id].TreeIndexes.Add(999);
        replica.Set("legacy/" + today, LocalFiles.Json(incoming), device);
        try { CloudData.Validate(replica.Rows["legacy/" + today].Single(), device, false); throw new Exception("invalid legacy attribution accepted"); }
        catch (InvalidDataException) { Check(true, "invalid cloud tree attribution is rejected"); }

        var incomplete = Copy(state);
        incomplete.Work.Timeline.Legacy[today].Tasks = null;
        var blockedMigration = new WorkStatistics(incomplete.Work, TimeZoneInfo.Utc, delegate { return -1; });
        Check(!blockedMigration.RecoverLegacyTasks(incomplete.Notebook, null, new HashSet<string> { "note/" + first.Id }) &&
            incomplete.Work.Timeline.Legacy[today].Tasks == null, "automatic recovery waits for conflicting task versions");
        incomplete.Notebook.Entries.RemoveAll(e => e.Id == second.Id);
        var partial = new WorkStatistics(incomplete.Work, TimeZoneInfo.Utc, delegate { return -1; });
        Check(!partial.RecoverLegacyTasks(incomplete.Notebook) && incomplete.Work.Timeline.Legacy[today].Tasks == null &&
            partial.SpeciesOnDay(At(0), 3) >= 2, "incomplete old records remain unmodified rather than guessing their attribution");

        var eastern = TimeZoneInfo.FindSystemTimeZoneById("Eastern Standard Time");
        var spring = ClockFixture("2026-03-08", new DateTime(2026, 3, 8, 6, 30, 0, DateTimeKind.Utc),
            new DateTime(2026, 3, 8, 7, 30, 0, DateTimeKind.Utc), eastern);
        var springView = spring.WorkOnClock(new DateTime(2026, 3, 8));
        Check(springView.Hours[1] == 30 * minute && springView.Hours[2] == 0 && springView.Hours[3] == 30 * minute &&
            springView.Periods.Select(p => p.Offset).Distinct().Count() == 2, "spring DST skips the nonexistent hour without inventing work");
        var fall = ClockFixture("2026-11-01", new DateTime(2026, 11, 1, 5, 30, 0, DateTimeKind.Utc),
            new DateTime(2026, 11, 1, 6, 30, 0, DateTimeKind.Utc), eastern);
        var fallView = fall.WorkOnClock(new DateTime(2026, 11, 1));
        Check(fallView.Hours[1] == 60 * minute && fallView.Periods.Select(p => p.Offset).Distinct().Count() == 2,
            "fall DST retains both occurrences of the repeated local hour");
    }

    static WorkStatistics ClockFixture(string day, DateTime start, DateTime end, TimeZoneInfo zone)
    {
        string id = Guid.NewGuid().ToString("N");
        var records = new WorkRecords { Timeline = new WorkTimeline() };
        records.Timeline.Spans[id] = new WorkSpan { Id = id, Day = day, EndDay = day, Start = start.Ticks, End = end.Ticks, Category = 0, Species = 0 };
        return new WorkStatistics(records, zone, delegate { return -1; });
    }

    static void Dav(string a, string b, DiaryBook db, string day)
    {
        var server = new MockNutstore();
        var quota = new DavQuota();
        var rep = new CloudReplica();
        rep.Set("pref/sound", "true", a);
        rep.Set("diary/" + day, LocalFiles.Json(db.Entries[day]), a);
        var own = rep.Rows.Values.SelectMany(x => x).ToList();
        using (var dav = new NutstoreDav(MockNutstore.Email, MockNutstore.Secret, quota, CancellationToken.None, server.Handler()))
        {
            var first = dav.Pull(a, "initial", new string[0], false).GetAwaiter().GetResult();
            dav.Push(a, "A", "initial", own, false, first.Own).GetAwaiter().GetResult();
            Check(server.HostOK && !server.Payloads.Contains(MockNutstore.Secret) && !server.Payloads.Contains("昨日方法校对"), "real adapter targets fixed origin and excludes private payload");
            var second = dav.Pull(b, "initial", new string[0], false).GetAwaiter().GetResult();
            Check(second.Items.Count == 1 && second.Items[0].Key == "pref/sound", "sharded PROPFIND and verified pull");
            Check(dav.Pull(b, "initial", second.Blobs, false).GetAwaiter().GetResult().Items.Count == 0, "identical blob hash skips re-download");
            var mine = dav.Pull(a, "initial", second.Blobs, false).GetAwaiter().GetResult().Own;
            dav.Push(a, "A", "initial", own, true, mine).GetAwaiter().GetResult();
            Check(dav.Pull(b, "initial", new string[0], false).GetAwaiter().GetResult().Items.Count == 1 && dav.Pull(b, "initial", new string[0], true).GetAwaiter().GetResult().Items.Count == 2, "peer fetches private batches only after opt-in");
            server.Tamper = true;
            try
            {
                dav.Pull(b, "initial", new string[0], true).GetAwaiter().GetResult();
                throw new Exception("tamper accepted");
            }
            catch (DavProblem)
            {
                Check(true, "checksum fails closed");
            }

            mine = dav.Pull(a, "initial", new string[0], true).GetAwaiter().GetResult().Own;
            rep.Set("pref/sound", "false", a);
            own = rep.Rows.Values.SelectMany(x => x).ToList();
            server.IndexFailure = 503;
            try
            {
                dav.Push(a, "A", "initial", own, true, mine).GetAwaiter().GetResult();
                throw new Exception("fault not injected");
            }
            catch (DavProblem)
            {
            }

            Check(dav.Pull(b, "initial", new string[0], true).GetAwaiter().GetResult().Items.Single(x => x.Key == "pref/sound").Value == "true", "failed index publish leaves consistent previous snapshot");
            dav.Push(a, "A", "initial", own, false, mine).GetAwaiter().GetResult();
            Check(!server.Payloads.Contains("昨日方法校对"), "opt-out removes superseded own private cloud blob");
            server.FailNext = 429;
            try
            {
                dav.Generation().GetAwaiter().GetResult();
                throw new Exception("quota ignored");
            }
            catch (DavProblem ex)
            {
                Check(ex.WaitSeconds >= 1800, "rate limit honors Retry-After");
            }

            string epoch = Guid.NewGuid().ToString("N");
            dav.Reset(epoch).GetAwaiter().GetResult();
            dav.RemoveRetired("initial", epoch).GetAwaiter().GetResult();
            Check(dav.Pull(a, "initial", new string[0], true).GetAwaiter().GetResult().Items.Count == 0, "new generation ignores offline library and removes old files");
        }
    }
}
