// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using Forestime;

static class WorkflowTests
{
    static int checks;
    static void Check(bool value, string reason) { checks++; if (!value) throw new Exception(reason); }

    public static int Run(string directory)
    {
        var day = new DateTime(2026, 11, 18, 9, 0, 0, DateTimeKind.Utc);
        var state = new SavedState();
        state.Notebook.Enabled = true;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, () => -1);
        var timer = new TimerEngine(work, state.Notebook);
        timer.StartCountdown(1500000, "喝水", day, "核对图注");
        timer.Pause(day.AddMinutes(10)); timer.Resume(day.AddMinutes(12));
        Check(timer.FinishCountdown(day.AddMinutes(20)), "early finish accepted");
        var first = state.Notebook.Latest;
        Check(first.PlannedMs == 1500000 && first.WorkTicks == TimeSpan.FromMinutes(18).Ticks, "25 planned, exactly 18 credited");
        Check(first.EarlyFinish && first.Achievement == WorkResult.Unspecified && state.Work.Trees.Count == 0, "timer and personal result are independent");
        Check(!timer.FinishCountdown(day.AddMinutes(21)) && !timer.Tick(day.AddMinutes(25)), "no duplicate finish");
        var restored = new TimerEngine(work, state.Notebook); restored.Restore(timer.Snapshot());
        Check(restored.FinishedByUser && state.Notebook.AtCompletion(restored) == first, "early completion review survives restart");
        restored.StartCountdown(420000, "走动", day.AddMinutes(30), "读文献");
        Check(restored.FinishCountdown(day.AddMinutes(37)) && !restored.FinishedByUser && !state.Notebook.Latest.EarlyFinish, "deadline wins if the finish click arrives at zero");
        Check(state.Work.Trees.Count == 1 && work.TreeProgressTicks == 0, "tree uses 18 + 7 actual minutes");
        restored.StartCountdown(1500000, "", day.AddHours(1)); restored.Pause(day.AddMinutes(63));
        Check(restored.FinishCountdown(day.AddMinutes(70)) && state.Notebook.Latest.WorkTicks == TimeSpan.FromMinutes(3).Ticks, "paused finish excludes paused time");
        restored.SnoozeReminder(300000, "", day.AddHours(2));
        Check(!restored.FinishCountdown(day.AddHours(2)), "snooze cannot produce a completed work task");

        var book = new ReminderBook();
        var rule = ExtraReminder.Create("组会", ReminderRepeat.AfterMinutes, day, 0, 0, 35, day, TimeZoneInfo.Utc, null);
        book.Put(rule, "laptop");
        Check(book.NextOnDevice("laptop", day, TimeZoneInfo.Utc) == day.AddMinutes(35).Ticks && book.Cursors.Count == 0, "pre-first-tick close finds reminder without mutating schedule");
        Check(book.NextOnDevice("desktop", day, TimeZoneInfo.Utc) == 0, "another device does not keep this tray alive");
        book.Advance("laptop", day.AddMinutes(35), TimeZoneInfo.Utc);
        var due = book.Occurrences.Values.Single(); due.ShowAt = day.AddMinutes(40).Ticks;
        Check(book.NextOnDevice("laptop", day.AddMinutes(36), TimeZoneInfo.Utc) == due.ShowAt, "deferred single occurrence keeps responsible device resident");
        due.Done = true; Check(book.NextOnDevice("laptop", day.AddMinutes(41), TimeZoneInfo.Utc) == 0, "acknowledged one-shot no longer holds the tray");

        string oldDir = Path.Combine(directory, "upgrade-114-" + Guid.NewGuid().ToString("N"));
        var old = new SavedState { WorkflowVersion = 0, DraftTask = "原有安排" };
        string original = LocalFiles.Json(old);
        LocalFiles.Write(Path.Combine(oldDir, "state.json"), old);
        var journal = new DiaryBook(); journal.Entries["2026-11-18"] = new DiaryEntry { Priority = "单独保存" };
        LocalFiles.Write(Path.Combine(oldDir, "three-lines.json"), journal);
        File.WriteAllText(Path.Combine(oldDir, "mimo-key.dpapi"), "fixture");
        var store = new StateStore(oldDir); var loaded = store.Load(); loaded.DraftTask = "新版安排";
        Check(store.Save(loaded) && loaded.WorkflowVersion == 1, "first upgrade write commits");
        var names = Directory.GetFiles(store.UpgradeSnapshot).Select(Path.GetFileName).OrderBy(s => s).ToList();
        Check(names.SequenceEqual(new[] { "state.json", "three-lines.json" }) && File.ReadAllText(Path.Combine(store.UpgradeSnapshot, "state.json")) == original, "snapshot preserves original bytes and excludes keys");
        Check(new StateStore(store.UpgradeSnapshot).Load().DraftTask == "原有安排" && store.Load().DraftTask == "新版安排", "snapshot can be opened independently");
        loaded.DraftTask = "再修改"; store.Save(loaded);
        Check(File.ReadAllText(Path.Combine(store.UpgradeSnapshot, "state.json")) == original, "first backup survives later writes");

        for (int i = 0; i < 35; i++)
        {
            state.Notebook.Begin(TimerMode.Countdown, 0, day.AddHours(3).AddMinutes(i), "资料 " + i);
            state.Notebook.End(NoteOutcome.Finished, day.AddHours(3).AddMinutes(i + 1));
        }
        var period = new ReportPeriod(ReportKind.Week, day);
        var facts = DigestFacts.Build(work, state.Notebook, period, new DateTimeOffset(day.AddHours(9)), false);
        Check(facts.TotalTasks == 38 && facts.Sources.Count == 20 && facts.Text.Contains("[任务20]") && facts.Text.Contains("18 项未展开"), "all work counted and 20 sampled sources stored");
        Check(facts.Sources.First().Id == first.Id && facts.Sources.Last().Id == state.Notebook.Latest.Id && !facts.Text.Contains(first.Id), "identifiers stay local and both ends of the period are sampled");
        var numbers = DigestFacts.Build(work, state.Notebook, period, new DateTimeOffset(day.AddHours(9)), true);
        Check(numbers.Sources.Count == 0 && !numbers.Text.Contains("[任务1]") && !numbers.Text.Contains("核对图注"), "numbers-only preview contains no task references or task text");
        var report = new DigestReport { Text = "核对了图注[任务1]", Model = DigestSettings.Model, Sources = facts.Sources,
            TotalTasks = 38, NextAction = "先核对图注", ActionUsesDiary = true, UsesDiary = true };
        state.Digests.Reports[period.Key] = report;
        var local = CloudData.Capture(state, journal, false);
        Check(!local.ContainsKey("diaryReport/" + period.Key) && !local.ContainsKey("report/" + period.Key), "private week action stays with private report");
        var remote = LocalFiles.Parse<DigestReport>(CloudData.Capture(state, journal, true)["diaryReport/" + period.Key]);
        Check(remote.NextAction == report.NextAction && remote.TotalTasks == 38 && remote.Model == DigestSettings.Model &&
            remote.Sources[0].Id == first.Id, "opted-in report preserves action, references, model and coverage");
        PracticeAndReflection(day);
        WeeklyPlanReconciliation(day);
        PatternsAndDiary();
        return checks;
    }

    static void PatternsAndDiary()
    {
        DateTime day = new DateTime(2026, 11, 18);
        var state = new SavedState();
        var book = state.Notebook;
        var work = new WorkStatistics(state.Work,TimeZoneInfo.Utc);
        Func<int,int,int,WorkResult,TaskEntry> add = (h,min,duration,outcome) => {
            var at = new DateTimeOffset(day.AddHours(h).AddMinutes(min),TimeSpan.Zero);
            var e = new TaskEntry { Id=Guid.NewGuid().ToString("N"), Mode=TimerMode.Countdown,
                Started=at,Ended=at.AddMinutes(duration),WorkTicks=TimeSpan.FromMinutes(duration).Ticks,
                Outcome=NoteOutcome.Finished,StartCategory=1,CapturedAtStart=true,Achievement=outcome,
                TaskName="测试私密事项",Plan="测试私密计划",PlannedMs=1500000 };
            book.Entries.Add(e);return e;
        };
        var a = add(9,0,25,WorkResult.Deferred);
        var b = add(9,35,15,WorkResult.Deferred);
        var c = add(9,55,20,WorkResult.Done);
        b.RoundGroupId=c.RoundGroupId=a.Id;b.PreviousRoundId=a.Id;c.PreviousRoundId=b.Id;
        b.Outcome=c.Outcome=NoteOutcome.EndedEarly;c.EarlyFinish=true;
        a.TaskEstimateMinutes=45;c.ReviewCategory=3;c.Items[0].Done=true;c.Reviewed=true;
        add(10,20,20,WorkResult.Unspecified);
        var d=add(12,0,50,WorkResult.Done);d.ReviewCategory=3; d.TaskEstimateMinutes=40m;
        var e1=add(13,0,40,WorkResult.Done);e1.ReviewCategory=3;e1.TaskEstimateMinutes=35m;
        add(15,0,30,WorkResult.Done);
        add(18,0,10,WorkResult.Unspecified);
        add(19,0,30,WorkResult.Continue).Mode=TimerMode.Stopwatch;
        add(19,30,20,WorkResult.Done).StartCategory=WorkStatistics.Untracked;
        add(20,0,20,WorkResult.Done).Outcome=NoteOutcome.Active;
        add(21,0,20,WorkResult.Done).Mode=TimerMode.Alarm;
        add(22,0,0,WorkResult.Done);
        add(23,55,10,WorkResult.Done);
        var patterns=FocusPatterns.Build(work,book,day,day);
        Check(patterns.Rounds==9 && patterns.Marked==7 && patterns.Done==4 && patterns.ActiveDays==1,"completed tracked samples and only explicit outcomes");
        Check(patterns.Times[1].Marked==3 && patterns.Times[1].Total==4 && patterns.Times[2].Done==3 && patterns.TimeFinding().Contains("下午"),
            "time of day uses local starts and excludes missing ratings from the denominator");
        Check(patterns.Chains[0].Total==4 && patterns.Chains[1].Total==2 && patterns.Chains[1].Stopped==1 &&
            patterns.Chains[2].Early==1 && patterns.Chains[3].Total==1,"10 minutes joins rounds, 11+ splits sessions and stopwatch is not a tomato");
        Check(patterns.Categories[3].Durations.Count==3 && patterns.Categories[3].Median==50 && patterns.Categories[3].Costs.Sum()==150 &&
            patterns.Categories[3].Overruns.Count==3 && patterns.EstimateFinding().Contains("写作实验"),"explicit work estimates compared once per linked group after correction");
        Check(patterns.Categories[1].Estimates.Count==0 && patterns.Categories[1].Median==30,"a timer length is not a task estimate");
        Check(patterns.Progress.Total==1 && patterns.Progress.Checked==1 && patterns.Carried.Single().Count==2 &&
            patterns.Deferred.Single().Count==2,"count deliberate postponements separately from cross-round work");
        Check(!patterns.ReportNumbers().Contains("私密") && patterns.ReportNumbers().Contains("整项估时") &&
            patterns.ReportNumbers().Contains("主动提前收工"),"deep numerical summary never contains free text");
        a.Items[0].Done=true;a.Achievement=WorkResult.Continue;
        var revised=FocusPatterns.Build(work,book,day,day);
        Check(revised.Carried.Count==0 && revised.Deferred.Count==0,"an earlier check or changed outcome is reflected immediately");
        var absent=FocusPatterns.Build(work,book,day.AddDays(-7),day.AddDays(-1));
        Check(absent.Rounds==0 && absent.ReportNumbers()=="" && absent.TimeFinding().Contains("至少"),"no invented data or rankings without evidence");
        var diary=new DiaryBook();
        string yesterday=LocalFiles.Day(day.AddDays(-1)), today=LocalFiles.Day(day);
        diary.Finish(yesterday,new DiaryEntry {Priority="调整图例",Improve="先画草图",PriorityStatus=3,PracticeStatus=1});
        diary.Finish(today,new DiaryEntry {Priority="调整图例",Improve="减少切换",PriorityStatus=3,PracticeStatus=2});
        string personal=DiaryBook.ReviewSummary(diary.ReviewDays(day.AddDays(-2),day));
        Check(personal.Contains("顺延 2 次") && personal.Contains("已实践 1") && personal.Contains("准备尝试 1"),"weekly diary counts explicit implementation and repeated postponements only");
        diary.Finish(today,new DiaryEntry {Priority="撰写摘要",Improve="减少切换"});
        Check(diary.Entries[today].PriorityStatus==0 && diary.Entries[today].PracticeStatus==2,"replacing a goal clears its verdict and keeps the unedited improvement");
        Check(diary.Range(yesterday,today,false).Contains("重点已顺延") && diary.Range(yesterday,today,true).Contains("改进已实践"),
            "confirmed outcomes accompany date-scoped diary exports");
        var unshared=CloudData.Capture(state,diary,false);
        Check(!unshared.ContainsKey("diary/"+yesterday) && !String.Join(",",unshared.Values).Contains("先画草图"),"private feedback stays out of synchronization");
        var shared=LocalFiles.Parse<DiaryEntry>(CloudData.Capture(state,diary,true)["diary/"+yesterday]);
        Check(shared.PriorityStatus==3 && shared.PracticeStatus==1,"opted-in diary metadata round trips");
    }

    static TaskEntry PlanRound(TaskNotebook book, DateTime start, string title, string plan, bool reviewed = true)
    {
        book.DraftPlan = plan;
        book.Begin(TimerMode.Countdown, 1, start, title);
        book.End(NoteOutcome.Finished, start.AddMinutes(25));
        book.Latest.Reviewed = reviewed;
        return book.Latest;
    }

    static void WeeklyPlanReconciliation(DateTime utc)
    {
        var book = new TaskNotebook { Enabled = true };
        var otherWeek = PlanRound(book, utc.AddDays(-7), "改图", "核对输入");
        otherWeek.Items[0].Done = true;
        var first = PlanRound(book, utc, "改图", "核对输入\n修订说明");
        first.Items[0].Done = true;
        var repeat = PlanRound(book, utc.AddHours(1), "改图", "核对输入\n修订说明");
        repeat.Items[0].Done = true;
        var later = PlanRound(book, utc.AddHours(2), "改图", "核对输入\n修订说明\n补图", false);
        later.PreviousRoundId = repeat.Id;
        later.RoundGroupId = repeat.RoundKey;
        later.Items[1].Done = later.Items[2].Done = true;
        var different = PlanRound(book, utc.AddHours(3), "改图", "投递新版");
        different.Achievement = WorkResult.Done;
        var anotherTask = PlanRound(book, utc.AddHours(4), "复查代码", "核对输入");
        var detached = PlanRound(book, utc.AddHours(5), "改图", "修订说明");
        detached.SeparateRound = true;
        var day = first.Started.Date;
        var status = book.ReviewForWeek(day);
        Check(status.Planned == 7 && status.Done == 3 && status.Pending == 1, "explicit late check counts without confirming its whole round or adding its extra unchecked-review plan");
        var scope = book.PlanRoundsForWeek(day);
        var suggested = PlanAssociation.Suggest(book.Entries, scope);
        Check(suggested.Count == 1 && suggested[0].Rounds.SequenceEqual(new[] { first, repeat, later }), "offer same-name repeated plans without unrelated or detached tasks");
        var map = PlanAssociation.Links(suggested);
        var preview = PlanProgress.Review(scope, map, true);
        Check(preview.Total == 5 && preview.Checked == 2 && new System.Collections.Generic.HashSet<TaskEntry>(preview.Unmarked.Select(s => s.Round)).SetEquals(new[] { different, anotherTask, detached }) &&
            book.ReviewForWeek(day).Planned == 7, "preview deduplicates both counts and leaves data intact; round-level result does not mark an item");
        foreach (var round in suggested[0].Rounds.Where(r => map.ContainsKey(r.RoundKey))) round.RoundGroupId = map[round.RoundKey];
        var merged = book.ReviewForWeek(day);
        Check(merged.Planned == preview.Total && merged.Done == preview.Checked &&
            book.ReviewForWeek(otherWeek.Started.Date).Done == 1, "accepted links match preview without importing another week's checks");
        repeat.Items[1].Done = true;
        later.Items[1].Done = false;
        Check(book.ReviewForWeek(day).Done == 2, "a later uncheck of a copy does not remove a different explicit check");
        repeat.Items[1].Done = false;
        later.Adjust(1, "修订说明", true, null, null);
        Check(book.ReviewForWeek(day).Planned == 4 && book.ReviewForWeek(day).Done == 1, "cancellation in related later round leaves the review denominator");
    }

    static void PracticeAndReflection(DateTime utc)
    {
        var state = new SavedState();
        var book = state.Notebook;
        book.Enabled = true;
        book.DraftPlan = "读文献\n校图\n校图\n整理附录";
        book.Begin(TimerMode.Countdown, 1, utc, "改图"); book.End(NoteOutcome.Finished, utc.AddMinutes(25));
        var one = book.Latest; one.Items[0].Done = one.Items[1].Done = true; one.Reviewed = true;
        one.Adjust(2, "校对第二张图", false, 37.5m, 10);
        one.Adjust(3, "整理附录", true, null, null);
        var next = new NextWorkDraft(); one.CopyPlanTo(next, true);
        Check(next.Plan == "校对第二张图" && one.Plan.Contains("整理附录") && one.IncludedCount == 3, "changing one duplicate and cancelling a different item keeps baseline intact");
        book.DraftPlan = next.Plan;
        book.Begin(TimerMode.Countdown, 1, utc.AddMinutes(30), "改图"); book.End(NoteOutcome.Finished, utc.AddMinutes(55));
        var two = book.Latest; two.RoundGroupId = one.RoundKey; two.UseLinks(next.Links);
        Check(two.Items.Single().Key == one.Items[2].Key && !two.Items.Single().Done, "remaining-only duplicate has original identity and separate round completion");
        two.Items[0].Done = true; two.Reviewed = true;
        var week = book.ReviewForWeek(one.Started.Date);
        Check(week.Done == 3 && week.Planned == 3 && week.Reviewed == 2, "a later completion counts once for the linked task");
        one.CopyPlanTo(next, true, PlanProgress.ForGroup(book.Entries));
        Check(String.IsNullOrEmpty(next.Plan), "continuing from first round uses group-wide completions");
        var separate = new TaskEntry { Id = "unrelated", Plan = "读文献", Started = two.Started };
        Check(PlanProgress.Count(book.Entries.Concat(new[] { separate })).Total == 4, "unlinked similarly worded item remains separate");
        one.Adjust(3, "整理附录", false, null, 0); one.TaskEstimateMinutes = 50m;
        var clone = LocalFiles.Parse<TaskNotebook>(LocalFiles.Json(book));
        var stored = clone.Entries[0];
        Check(stored.Items[2].Text == "校对第二张图" && stored.Items[2].Change.Estimate == 37.5m && stored.Items[3].Included &&
            stored.Items[3].Change.Actual == 0 && clone.Latest.Items[0].Key == stored.Items[2].Key && stored.TaskEstimateMinutes == 50m,
            "per-item estimate, actual, restoration and identity survive restart");
        using (var output = new StringWriter())
        {
            clone.WriteExport(output);
            Check(output.ToString().Contains("原始事项") && output.ToString().Contains("37.5") && output.ToString().Contains("整项任务预计分钟"), "export exposes adjustments and estimates");
        }

        var extra = new TaskEntry { Id = "add", Plan = "校图\n整理附录", Started = one.Started, Outcome = NoteOutcome.Finished };
        extra.Items[0].Done = true;
        extra.Adjust(1, "整理图注", false, 10m, 3m);
        extra.AppendPlanItems(" 校图 \r\n\r\n核对文献");
        Check(extra.Plan == "校图\n整理附录" && extra.Items.Count == 4 && extra.Items[0].Done && !extra.Items[2].Done &&
            extra.Items[1].Text == "整理图注" && extra.Items[1].Change.Actual == 3m &&
            extra.Items[2].Added && extra.Items[0].Key != extra.Items[2].Key, "appended names never take over an original check or estimate");
        var carry = new NextWorkDraft();
        extra.CopyPlanTo(carry, true);
        var following = new TaskEntry { Id = "follow", Plan = carry.Plan, RoundGroupId = extra.RoundKey, Started = one.Started.AddMinutes(26) };
        following.UseLinks(carry.Links); following.Items[1].Done = true;
        var counts = PlanProgress.Count(new[] { extra, following });
        Check(counts.Total == 4 && counts.Checked == 2 && following.Items[1].Key == extra.Items[2].Key,
            "new and existing duplicates retain their identities when continued");
        var restored = LocalFiles.Parse<TaskEntry>(LocalFiles.Json(extra));
        restored.Adjust(2, "再校图", true, null, null);
        restored.CopyPlanTo(carry, true);
        Check(restored.Items[2].Added && restored.Items[2].Original == "校图" && !restored.Items[2].Included &&
            carry.Plan == "整理图注" + Environment.NewLine + "核对文献", "added rows support the normal adjustment and cancellation flow after reopening");
        var blank = new TaskEntry { Id = "blank", Plan = "", Started = one.Started, Outcome = NoteOutcome.Finished };
        blank.AppendPlanItems("新事项");
        blank.CopyPlanTo(carry, true);
        Check(blank.CanReview && blank.Title == "新事项" && blank.Plan == "" && carry.Plan == "新事项", "empty original with one late addition carries forward");
        foreach (string invalid in new[] { " \r\n ", new string('长', TaskNotebook.PlanLimit) })
        {
            bool rejected = false;
            try { blank.AppendPlanItems(invalid); } catch (ArgumentException) { rejected = true; }
            Check(rejected && blank.Items.Count == 1, "empty or over-limit additions fail without changing existing rows");
        }
        using (var output = new StringWriter())
        {
            new TaskNotebook { Entries = { restored } }.WriteExport(output);
            Check(output.ToString().Contains("后补事项") && output.ToString().Contains("再校图"), "export separates added items from original plan");
        }

        DateTime today = new DateTime(2026, 11, 20, 8, 0, 0);
        string date = DigestSettings.Key(today), yesterday = DigestSettings.Key(today.AddDays(-1));
        var digest = new DigestSettings { Automatic = true, Trigger = DailyTrigger.NextDiary, Since = yesterday, Time = "23:59" };
        var notes = new DiaryBook(); state.Work.Days[yesterday] = new long[] { TimeSpan.FromMinutes(35).Ticks, 0, 0, 0 };
        notes.SetDraft(date, new DiaryEntry { Best = "私有草稿" });
        Check(digest.Next(state, today, utc, null, notes) == null, "draft cannot trigger a report in the morning or after the clock");
        notes.For(date).Skipped = true;
        Check(digest.Next(state, today.AddHours(15.99), utc, null, notes) == null, "skipped prompts never release daily timer");
        notes.Finish(date, new DiaryEntry { Best = "昨天校图", Improve = "昨天应复查", Priority = "今天写信" });
        notes.Finish(yesterday, new DiaryEntry { Best = "前天读书", Priority = "昨天的计划" });
        var eligible = digest.Next(state, today, utc, null, notes);
        Check(eligible != null && eligible.FileDate == yesterday, "completed morning diary releases yesterday independently of content authorization");
        string excerpt = notes.ForReportDay(today.AddDays(-1), today);
        Check(excerpt.Contains("昨天的计划") && excerpt.Contains("昨天校图") && excerpt.Contains("昨天应复查") &&
            !excerpt.Contains("今天写信") && !excerpt.Contains("前天读书"), "day-aligned private facts use correct halves of adjacent diaries");
        digest.Reports[yesterday] = new DigestReport { AfterDiary = true, Text = "已完成" };
        Check(digest.Next(state, today, utc, null, notes) == null, "successful report does not run again after reopening");
        digest.Trigger = DailyTrigger.SameDiary; digest.Since = date;
        state.Work.Days[date] = new long[] { 1, 0, 0, 0 };
        Check(digest.Next(state, today, utc, null, notes).FileDate == date, "same-day mode releases today's stage report");
        digest.Reports[date] = new DigestReport { Interim = true, AfterDiary = true, Text = "阶段" };
        Check(digest.Next(state, today.AddDays(1), utc, null, notes) == null, "same-day interim is not charged on each tick");
        digest.Reports[date].Notice = "稍后重试"; digest.Reports[date].RetryUtc = utc.AddMinutes(5).Ticks;
        Check(digest.Next(state, today, utc, null, notes) == null && digest.Next(state, today, utc.AddMinutes(5), null, notes) != null, "after-diary mode respects retry delay");
        var spans = new WorkRecords();
        var stats = new WorkStatistics(spans, TimeZoneInfo.Utc);
        long start = today.Ticks;
        spans.Timeline.Spans["a"] = new WorkSpan { Start=start, End=start+40*TimeSpan.TicksPerMinute, TaskId=one.Id, Category=1 };
        spans.Timeline.Spans["b"] = new WorkSpan { Start=start+30*TimeSpan.TicksPerMinute, End=start+60*TimeSpan.TicksPerMinute, TaskId=two.Id, Category=1 };
        one.WorkTicks=40*TimeSpan.TicksPerMinute; two.WorkTicks=30*TimeSpan.TicksPerMinute; separate.WorkTicks=5*TimeSpan.TicksPerMinute;
        Check(stats.GroupWorkTicks(new[] {one,two,separate})==65*TimeSpan.TicksPerMinute, "task actual unions overlapping device intervals and preserves legacy time without spans");
        var prefs = new MottoPreferences();
        int choice = prefs.SelectYangming();
        Check(prefs.SelectYangming() == choice && prefs.Groups.Count == 2 && prefs.Groups[choice].PageCount == 13 && prefs.Groups[choice].Name.Contains("年谱"), "both works share one repeatable curated group");
        var player = new MottoPlayback(prefs);
        Check(player.Turn(MiniCaptionMode.Motto, 0, -1) == 12 && player.Turn(MiniCaptionMode.Alternating, 0, -1) == 25 &&
            player.Turn(MiniCaptionMode.Alternating, 1, -1) == 25 && player.Turn(MiniCaptionMode.Alternating, 25, 1) == 1, "left arrow wraps both the reading and alternating tracks");
    }
}
