// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Web.Script.Serialization;
using Forestime;

static class ProjectTests
{
    static int passed;
    static readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };

    static void Check(bool ok, string reason)
    {
        if (!ok) throw new Exception("ProjectTests FAIL: " + reason);
        passed++;
    }

    static string Serialize(object obj) { return json.Serialize(obj); }

    public static int Run(string output)
    {
        passed = 0;
        string root = Path.Combine(output, "project-v129-" + Guid.NewGuid().ToString("N").Substring(0, 8));
        Directory.CreateDirectory(root);

        TestCleanInstallAndDefaultExpiry(root);
        TestSampleProjectForestV03();
        TestSampleOverlapsV04ForwardAndReverse();
        TestRecordingDisabledNonMergingV06();
        TestImmediateBreakPresetRestartV07();
        TestNonWorkPeriodsAndTicksConservationV08();
        TestTemporaryOverrideAndExplicitNoneV09();
        TestBatchPreviewFailureRollbackAndSafeUndoV10(root);
        TestSameNameCrossProjectAndDeletionV11();
        TestZeroTreeDayAndCarryV12();
        TestCrossMidnightDstAndLeapDayV13();
        TestIncompleteLegacyAndSubMillisecondV14();
        TestPrivacyIsolationAndOptInExportV15(root);
        TestUpgradeBackupFutureSchemaAndClearHistoryV16(root);
        TestGroveBridgePaginationAndInvalidCommandsV17V18();
        TestCoachClock10Of10AndReviewGateV30V31V32();
        TestCoachTempoAndConsent(root);
        TestCoachIntervals197(root);

        return passed;
    }

    static void TestCleanInstallAndDefaultExpiry(string root)
    {
        // V05: 洁净安装严禁出现硬编码「花园图」或任何个人项目。
        var fresh = new SavedState();
        Check(fresh.ProjectBook == null, "clean SavedState starts without hardcoded projects");
        var freshStore = new StateStore(Path.Combine(root, "clean-install"));
        var loadedFresh = freshStore.Load();
        Check(loadedFresh.ProjectBook == null || loadedFresh.ProjectBook.Projects.Count == 0,
            "fresh StateStore load must have zero projects");
        Check(loadedFresh.ProjectBook == null || !loadedFresh.ProjectBook.DefaultRule.Enabled,
            "fresh StateStore load must have no default project");
        Check(!Serialize(loadedFresh).Contains("花园图"), "clean install JSON must never contain hardcoded personal project");

        var book = loadedFresh.EnsureProjectBook();
        bool dup;
        var thesis = book.CreateProject("花园图", 0, 0, out dup);
        Check(!dup && !String.IsNullOrEmpty(thesis.Id) && thesis.Name == "花园图", "create project succeeds");
        bool dup2;
        var thesisDup = book.CreateProject("花园图", 1, 2, out dup2);
        Check(dup2 && thesisDup.Id != thesis.Id, "duplicate name warns while keeping distinct immutable ID");

        // 名称校验：去首尾空白、拒控制字符、拒空名
        bool rejected = false;
        try { book.CreateProject("  \t\n  ", 0, 0, out dup); } catch (ArgumentException) { rejected = true; }
        Check(rejected, "blank name rejected");
        rejected = false;
        try { book.CreateProject("bad\nname", 0, 0, out dup); } catch (ArgumentException) { rejected = true; }
        Check(rejected, "control character in project name rejected");

        // 7 天含当天：2026-11-01 设为 7 天 → 截至 2026-11-07
        book.SetDefaultProject(thesis.Id, 7, "2026-11-01");
        Check(book.DefaultRule.UntilLocalDateInclusive == "2026-11-07", "7 inclusive days starting Nov 1 ends Nov 7");
        Check(book.ActiveDefaultProjectId("2026-11-01") == thesis.Id, "V05 day 1 default active");
        Check(book.ActiveDefaultProjectId("2026-11-07") == thesis.Id, "V05 day 7 (last day) default active");
        Check(book.ActiveDefaultProjectId("2026-11-08") == null, "V05 day 8 default auto-expired");

        // 过期不改已确认的手动预设，也不改正在运行的轮次
        var manualPreset = ProjectChoice.ForProject(thesis.Id, true);
        Check(book.ResolveStartProject(manualPreset, null, false, "2026-11-08") == thesis.Id,
            "V05 expired default does not override explicit user preset");
        Check(book.ResolveStartProject(ProjectChoice.Auto(), null, false, "2026-11-08") == "",
            "V05 expired default resolves blank new task to uncategorized");

        // 归档项目自动失效近期默认，并能检测草稿中的已归档项目
        book.SetDefaultProject(thesis.Id, null, "2026-11-01");
        Check(book.ActiveDefaultProjectId("2026-12-31") == thesis.Id, "indefinite default stays active");
        Check(book.SetArchived(thesis.Id, true), "archive project");
        Check(book.ActiveDefaultProjectId("2026-11-01") == null, "archiving default project clears active default");
        Check(book.IsArchivedDraft(manualPreset), "draft referencing archived project flagged for prompt");
    }

    static void TestSampleProjectForestV03()
    {
        // V03: 严格核对 示例\项目森林.json 与 示例\林地消息.json
        var workRows = new List<SampleWorkRow>
        {
            new SampleWorkRow { Day = "2026-11-02", ProjectKey = "P", Seconds = 1200, Species = 3, Category = 3 },
            new SampleWorkRow { Day = "2026-11-02", ProjectKey = "D", Seconds = 300,  Species = 1, Category = 1 },
            new SampleWorkRow { Day = "2026-11-03", ProjectKey = "P", Seconds = 1500, Species = 2, Category = 2 },
            new SampleWorkRow { Day = "2026-11-06", ProjectKey = "D", Seconds = 900,  Species = 1, Category = 1 },
            new SampleWorkRow { Day = "2026-11-06", ProjectKey = "P", Seconds = 600,  Species = 3, Category = 3 },
            new SampleWorkRow { Day = "2026-11-09", ProjectKey = "P", Seconds = 3000, Species = 3, Category = 3 },
            new SampleWorkRow { Day = "2026-12-02", ProjectKey = "P", Seconds = 720,  Species = 3, Category = 3 }
        };

        var full = ProjectProjection.ComputeFromSampleWork(workRows);
        Check(full.ConservesTicks, "V03 full sample conserves ticks");
        Check(full.Trees.Count == 5, "V03 produces 5 trees");
        Check(full.GlobalCarryTicks == 720 * TimeSpan.TicksPerSecond, "V03 global carry is 720s (12 min)");
        Check(full.Trees[0].Day == "2026-11-02" && full.Trees[0].Species == 1 && full.Trees[0].IsCoCultivated, "tree 0 day/species/co-cultivated");
        Check(full.Trees[0].Shares.Single(s => s.ProjectKey == "P").Milliseconds == 1200000 &&
              full.Trees[0].Shares.Single(s => s.ProjectKey == "D").Milliseconds == 300000, "tree 0 shares 20m P + 5m D");
        Check(full.Trees[1].Day == "2026-11-03" && full.Trees[1].Species == 2 && !full.Trees[1].IsCoCultivated, "tree 1 single P");
        Check(full.Trees[2].Day == "2026-11-06" && full.Trees[2].Species == 3 && full.Trees[2].IsCoCultivated, "tree 2 co-cultivated 15m D + 10m P");
        Check(full.Trees[3].Day == "2026-11-09" && full.Trees[4].Day == "2026-11-09" && !full.Trees[3].IsCoCultivated, "trees 3 & 4 from 50m P");

        // 逐截止日核对 expectedAt 全部 6 行（含空林 2026-11-01 与零树日 2026-12-02）
        var expectedAt = new[]
        {
            Tuple.Create("2026-11-01", 0L,    0L,    0, 0, 0, 0L,   new int[0]),
            Tuple.Create("2026-11-02", 1200L, 300L,  1, 1, 1, 0L,   new[] { 0 }),
            Tuple.Create("2026-11-03", 2700L, 300L,  2, 1, 1, 0L,   new[] { 1, 0 }),
            Tuple.Create("2026-11-06", 3300L, 1200L, 3, 2, 2, 0L,   new[] { 1, 1, 0 }),
            Tuple.Create("2026-11-09", 6300L, 1200L, 5, 2, 2, 0L,   new[] { 2, 1, 1, 0, 0 }),
            Tuple.Create("2026-12-02", 7020L, 1200L, 5, 2, 2, 720L, new[] { 3, 2, 2, 2, 2 })
        };
        foreach (var exp in expectedAt)
        {
            string asOf = exp.Item1;
            var sub = ProjectProjection.ComputeFromSampleWork(workRows.Where(r => String.CompareOrdinal(r.Day, asOf) <= 0).ToList());
            var sumP = sub.Summarize("P", null, asOf);
            var sumD = sub.Summarize("D", null, asOf);
            int coCount = sub.Trees.Count(t => t.IsCoCultivated);
            int[] stages = sub.Trees.Select(t => ProjectProjection.TreeStage(t.Day, asOf)).ToArray();
            Check(sumP.WorkTicks == exp.Item2 * TimeSpan.TicksPerSecond, "V03 P seconds at " + asOf);
            Check(sumD.WorkTicks == exp.Item3 * TimeSpan.TicksPerSecond, "V03 D seconds at " + asOf);
            Check(sumP.ParticipatedTrees == exp.Item4, "V03 P trees at " + asOf);
            Check(sumD.ParticipatedTrees == exp.Item5, "V03 D trees at " + asOf);
            Check(coCount == exp.Item6, "V03 co-cultivated count at " + asOf);
            Check(sub.GlobalCarryTicks == exp.Item7 * TimeSpan.TicksPerSecond, "V03 global carry at " + asOf);
            Check(stages.SequenceEqual(exp.Rest.Item1), "V03 tree stages at " + asOf);
        }

        // 核对 GroveBridge.CreateSample 与 示例\林地消息.json 逐字段一致
        var sampleBridge = GroveBridge.CreateSample(3, 12, 8);
        Check(sampleBridge.SampleMode && sampleBridge.CanFilter && sampleBridge.PageCount == 1, "sample bridge metadata");
        var pageObj = (Dictionary<string, object>)json.DeserializeObject(Serialize(sampleBridge.BuildGrovePage(41, 0)));
        Check((string)pageObj["kind"] == "grove" && (int)pageObj["schema"] == 1 && (int)pageObj["revision"] == 12 &&
              (int)pageObj["projectRev"] == 8 && (int)pageObj["session"] == 3 && (int)pageObj["request"] == 41 &&
              (bool)pageObj["canFilter"] && (bool)pageObj["sample"] && (string)pageObj["asOfDay"] == "2026-12-02" &&
              (int)pageObj["carryMs"] == 720000, "sample grove header matches 林地消息.json");
        var daysArr = ((object[])pageObj["days"]).Cast<string>().ToArray();
        Check(daysArr.SequenceEqual(new[] { "2026-11-02", "2026-11-03", "2026-11-06", "2026-11-09", "2026-12-02" }), "sample grove ascending days incl zero-tree day");
        var rowsArr = ((object[])pageObj["rows"]).Cast<object[]>().Select(r => new[] { (int)r[0], (int)r[1], (int)r[2] }).ToArray();
        Check(rowsArr.Length == 5 && rowsArr[0][2] == 1 && rowsArr[1][2] == 0 && rowsArr[2][2] == 1 && rowsArr[3][2] == 0 && rowsArr[4][2] == 0,
            "sample grove rows and flags match 林地消息.json");
        // 负例：减去 1 秒后应不再与基准预期相等（示例\说明.md）
        var mutated = workRows.Select(r => new SampleWorkRow { Day = r.Day, ProjectKey = r.ProjectKey, Seconds = r.Seconds, Species = r.Species, Category = r.Category }).ToList();
        mutated[0].Seconds -= 1;
        var mutatedRes = ProjectProjection.ComputeFromSampleWork(mutated);
        Check(mutatedRes.Trees[0].Day == "2026-11-03" && mutatedRes.GlobalCarryTicks == 719 * TimeSpan.TicksPerSecond,
            "negative mutation shifts tree 0 day and carry by 1s");
        var mutatedD = workRows.Select(r => new SampleWorkRow { Day = r.Day, ProjectKey = r.ProjectKey, Seconds = r.Seconds, Species = r.Species, Category = r.Category }).ToList();
        mutatedD[1].Seconds -= 1;
        var mutatedDRes = ProjectProjection.ComputeFromSampleWork(mutatedD);
        Check(mutatedDRes.Trees[0].Shares.Single(s => s.ProjectKey == "D").Milliseconds == 299000,
            "negative mutation on D changes tree 0 D share to 299000ms");
    }

    static void TestSampleOverlapsV04ForwardAndReverse()
    {
        // V04: 全部 5 组 示例\重叠工时.json 案例正序与反序各跑一次 + 覆盖裁决不改原树种与工时。
        DateTime origin = new DateTime(2026, 11, 10, 9, 0, 0, DateTimeKind.Utc);
        string day = "2026-11-10";
        Func<string, long, long, string, int, Tuple<WorkSpan, string>> mk = (id, s0, s1, p, cat) =>
            Tuple.Create(new WorkSpan
            {
                Id = id, Day = day, EndDay = day,
                Start = origin.AddSeconds(s0).Ticks, End = origin.AddSeconds(s1).Ticks,
                Category = cat, Species = cat < 0 ? 0 : cat
            }, p);

        Action<string, List<Tuple<WorkSpan, string>>, Action<ProjectionResult, WorkRecords, ProjectBook, ProjectItem, ProjectItem>> runBothOrders =
            (caseName, items, verify) =>
            {
                for (int rev = 0; rev < 2; rev++)
                {
                    var book = new ProjectBook();
                    bool dup;
                    var projP = book.CreateProject("花园图", 0, 0, out dup);
                    var projD = book.CreateProject("日常", 1, 1, out dup);
                    var records = new WorkRecords { Timeline = new WorkTimeline() };
                    var ordered = rev == 0 ? items : items.AsEnumerable().Reverse().ToList();
                    foreach (var it in ordered)
                    {
                        var sp = new WorkSpan
                        {
                            Id = it.Item1.Id, Day = it.Item1.Day, EndDay = it.Item1.EndDay,
                            Start = it.Item1.Start, End = it.Item1.End, Category = it.Item1.Category, Species = it.Item1.Species
                        };
                        records.Timeline.Spans[sp.Id] = sp;
                        if (sp.Category >= 0)
                        {
                            string sid = "sess-" + sp.Id;
                            book.LinkSpan(sp.Id, sid);
                            string pid = it.Item2 == "P" ? projP.Id : it.Item2 == "D" ? projD.Id : "";
                            book.BindSession(sid, pid);
                        }
                    }
                    var stats = new WorkStatistics(records, TimeZoneInfo.Utc, () => -1);
                    stats.RebuildTimeline();
                    var proj = ProjectProjection.Compute(records, book, TimeZoneInfo.Utc);
                    Check(proj.ConservesTicks, caseName + " rev=" + rev + " conserves ticks");
                    verify(proj, records, book, projP, projD);
                }
            };

        // Case 1: overlap (09:00-09:40 P, 09:30-10:00 D, same cat 3)
        runBothOrders("overlap", new List<Tuple<WorkSpan, string>> { mk("a", 0, 2400, "P", 3), mk("b", 1800, 3600, "D", 3) },
            (proj, records, book, p, d) =>
            {
                Check(proj.GlobalTotalTicks == 3600 * TimeSpan.TicksPerSecond && proj.Trees.Count == 2 &&
                      proj.GlobalCarryTicks == 600 * TimeSpan.TicksPerSecond, "overlap totals 60m, 2 trees, 10m carry");
                Check(proj.Summarize(p.Id).WorkTicks == 2400 * TimeSpan.TicksPerSecond &&
                      proj.Summarize(d.Id).WorkTicks == 1200 * TimeSpan.TicksPerSecond, "overlap default 40m P / 20m D");
                Check(proj.Trees[0].Shares.Single(s => s.ProjectKey == p.Id).Milliseconds == 1500000, "overlap tree0 25m P");
                Check(proj.Trees[1].Shares.Single(s => s.ProjectKey == p.Id).Milliseconds == 900000 &&
                      proj.Trees[1].Shares.Single(s => s.ProjectKey == d.Id).Milliseconds == 600000, "overlap tree1 15m P + 10m D");
                Check(proj.ProjectConflicts.Count == 1 && proj.Trees[1].HasProjectConflict, "overlap conflict flagged on tree1");

                // 裁决将重叠段归给 D 后，各 30 分钟，且原树种/原日期/原总工时完全不变！
                var origSpecies = records.Trees.Select(t => t.Species).ToArray();
                var origUtc = records.Trees.Select(t => t.PlantedUtc).ToArray();
                book.SetProjectOverlapChoice(proj.ProjectConflicts[0].Key, "b");
                var resolved = ProjectProjection.Compute(records, book, TimeZoneInfo.Utc);
                Check(resolved.ConservesTicks && resolved.ProjectConflicts.Count == 0 && !resolved.Trees[1].HasProjectConflict, "overlap conflict cleared");
                Check(resolved.Summarize(p.Id).WorkTicks == 1800 * TimeSpan.TicksPerSecond &&
                      resolved.Summarize(d.Id).WorkTicks == 1800 * TimeSpan.TicksPerSecond, "resolved overlap gives 30m P / 30m D");
                Check(records.Trees.Select(t => t.Species).SequenceEqual(origSpecies) &&
                      records.Trees.Select(t => t.PlantedUtc).SequenceEqual(origUtc), "V04 original trees untouched");
            });

        // Case 2: work-vs-rest
        runBothOrders("work-vs-rest", new List<Tuple<WorkSpan, string>> { mk("a", 0, 1200, "P", 2), mk("b", 900, 1500, null, -1), mk("c", 1500, 1800, "D", 2) },
            (proj, records, book, p, d) =>
            {
                Check(proj.GlobalTotalTicks == 1500 * TimeSpan.TicksPerSecond && proj.Trees.Count == 1 &&
                      records.RestDays[day] == 300 * TimeSpan.TicksPerSecond, "work-vs-rest totals");
                Check(proj.Summarize(p.Id).WorkTicks == 1200 * TimeSpan.TicksPerSecond &&
                      proj.Summarize(d.Id).WorkTicks == 300 * TimeSpan.TicksPerSecond, "work-vs-rest shares");
            });

        // Case 3: same-start
        runBothOrders("same-start", new List<Tuple<WorkSpan, string>> { mk("b", 0, 1500, "D", 3), mk("a", 0, 1500, "P", 3) },
            (proj, records, book, p, d) =>
            {
                Check(proj.GlobalTotalTicks == 1500 * TimeSpan.TicksPerSecond &&
                      proj.Summarize(p.Id).WorkTicks == 1500 * TimeSpan.TicksPerSecond &&
                      proj.Summarize(d.Id).WorkTicks == 0 && proj.ProjectConflicts.Count == 1, "same-start deterministic winner a (P)");
            });

        // Case 4: under25
        runBothOrders("under25", new List<Tuple<WorkSpan, string>> { mk("a", 0, 45, "P", 2), mk("b", 3600, 3645, "P", 2) },
            (proj, records, book, p, d) =>
            {
                Check(proj.GlobalTotalTicks == 90 * TimeSpan.TicksPerSecond && proj.Trees.Count == 0 &&
                      proj.CarryTicksByProject[p.Id] == 90 * TimeSpan.TicksPerSecond, "under25 carry only");
            });

        // Case 5: explicit-none (未归类不算第二个已知项目！)
        runBothOrders("explicit-none", new List<Tuple<WorkSpan, string>> { mk("a", 0, 1499, "P", 3), mk("b", 1499, 1500, "none", 3) },
            (proj, records, book, p, d) =>
            {
                Check(proj.GlobalTotalTicks == 1500 * TimeSpan.TicksPerSecond && proj.Trees.Count == 1, "explicit-none 1 tree");
                Check(!proj.Trees[0].IsCoCultivated, "explicit-none must NOT set co-cultivated bit 1");
                Check(proj.Trees[0].Shares.Single(s => s.ProjectKey == p.Id).Milliseconds == 1499000 &&
                      proj.Trees[0].Shares.Single(s => s.ProjectKey == ProjectProjection.UncategorizedKey).Milliseconds == 1000,
                      "explicit-none exact shares 1499s + 1s");
            });
    }

    static void TestRecordingDisabledNonMergingV06()
    {
        // V06: 关闭工作记录时连续两轮不同项目同类型不误合段，开关记录再切一次也正确归项，不计工时不产生工时。
        var state = new SavedState();
        state.Notebook.Enabled = false;
        var book = state.EnsureProjectBook();
        bool dup;
        var p = book.CreateProject("项目甲", 0, 0, out dup);
        var d = book.CreateProject("项目乙", 1, 1, out dup);

        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, () => awake);
        work.SpanLinked += (spanId, sessId) => book.LinkSpan(spanId, sessId);
        var timer = new TimerEngine(work, state.Notebook);

        DateTime t = new DateTime(2026, 11, 12, 10, 0, 0, DateTimeKind.Utc);
        Action<int> stepMin = m => { t = t.AddMinutes(m); awake += m * TimeSpan.TicksPerMinute; };

        // Round 1: Notebook OFF, Category 3, Project P (15 min)
        work.SelectCategory(3);
        timer.StartCountdown(15 * 60000, "", t);
        book.BindSession(timer.WorkSessionId, p.Id);
        stepMin(15);
        Check(timer.Tick(t), "V06 round 1 completes");

        // Round 2: ZERO gap, Notebook OFF, SAME Category 3, Project D (10 min)
        timer.StartCountdown(10 * 60000, "", t);
        book.BindSession(timer.WorkSessionId, d.Id);
        stepMin(10);
        Check(timer.Tick(t), "V06 round 2 completes");

        Check(state.Notebook.Entries.Count == 0, "V06 zero notes fabricated when recording disabled");
        Check(state.Work.Timeline.Spans.Count == 2, "V06 adjacent same-category different-project spans NOT merged");

        // Switch recording ON for Round 3 (P, 5 min), then OFF + Untracked (should produce ZERO ticks!)
        state.Notebook.Enabled = true;
        timer.StartCountdown(5 * 60000, "", t, "记录开启轮");
        book.BindSession(timer.WorkSessionId, p.Id);
        book.LinkNote(state.Notebook.Active.Id, timer.WorkSessionId);
        stepMin(5);
        timer.Tick(t);

        state.Notebook.Enabled = false;
        work.SelectCategory(WorkStatistics.Untracked);
        timer.StartCountdown(5 * 60000, "", t);
        book.BindSession(timer.WorkSessionId, d.Id);
        stepMin(5);
        timer.Tick(t);

        // 比较快路径与 RebuildTimeline 重建路径完全一致
        var fastProj = ProjectProjection.Compute(state.Work, book, TimeZoneInfo.Utc);
        work.RebuildTimeline();
        var rebuiltProj = ProjectProjection.Compute(state.Work, book, TimeZoneInfo.Utc);

        Check(fastProj.ConservesTicks && rebuiltProj.ConservesTicks, "V06 ticks conserve on both fast & rebuild paths");
        Check(fastProj.Summarize(p.Id).WorkTicks == 20 * TimeSpan.TicksPerMinute &&
              fastProj.Summarize(d.Id).WorkTicks == 10 * TimeSpan.TicksPerMinute, "V06 exact P=20m D=10m (untracked=0)");
        Check(rebuiltProj.Summarize(p.Id).WorkTicks == fastProj.Summarize(p.Id).WorkTicks &&
              rebuiltProj.Summarize(d.Id).WorkTicks == fastProj.Summarize(d.Id).WorkTicks &&
              rebuiltProj.Trees.Count == 1 && rebuiltProj.Trees[0].IsCoCultivated,
              "V06 rebuild matches fast path and tree 0 is co-cultivated 15m P + 10m D");
    }

    static void TestImmediateBreakPresetRestartV07()
    {
        // V07: P 剩 8 分钟时即时休息，预填 D 45 分，重启后分别走续原和开始新项。
        var baseState = new SavedState();
        baseState.Notebook.Enabled = true;
        var book = baseState.EnsureProjectBook();
        bool dup;
        var p = book.CreateProject("花园图", 0, 0, out dup);
        var d = book.CreateProject("日常", 1, 1, out dup);

        DateTime t = new DateTime(2026, 11, 14, 9, 0, 0, DateTimeKind.Utc);
        long awake = 0;
        var work = new WorkStatistics(baseState.Work, TimeZoneInfo.Utc, () => awake);
        work.SpanLinked += (sid, wsid) => book.LinkSpan(sid, wsid);
        var timer = new TimerEngine(work, baseState.Notebook);
        timer.StartCountdown(25 * 60000, "站起来", t, "论文正文");
        string origSession = timer.WorkSessionId;
        book.BindSession(origSession, p.Id);
        book.LinkNote(baseState.Notebook.Active.Id, origSession);

        t = t.AddMinutes(17); awake += 17 * TimeSpan.TicksPerMinute;
        Check(timer.BeginImmediateBreak(5 * 60000, "休息 5 分钟", t), "V07 enter immediate break with 8m left");
        baseState.NextWork = new NextWorkDraft
        {
            Category = 1, Name = "处理报销", Duration = "00:45:00", Plan = "整理发票",
            ProjectChoice = ProjectChoice.ForProject(d.Id, true)
        };
        baseState.Timer = timer.Snapshot();
        string savedJson = LocalFiles.Json(baseState);

        // 分支 A：重启后选「继续原工作」→ 保留 P 与 8 分钟
        var stateA = LocalFiles.Parse<SavedState>(savedJson);
        stateA.ProjectBook.Normalize();
        var workA = new WorkStatistics(stateA.Work, TimeZoneInfo.Utc, () => awake);
        workA.SpanLinked += (sid, wsid) => stateA.ProjectBook.LinkSpan(sid, wsid);
        var timerA = new TimerEngine(workA, stateA.Notebook);
        timerA.Restore(stateA.Timer);
        Check(timerA.HasInterruptedWork && timerA.SuspendedWorkSessionId == origSession, "V07 branch A preserves suspended WorkSessionId");
        t = t.AddMinutes(2); awake += 2 * TimeSpan.TicksPerMinute;
        Check(timerA.ResumeInterruptedWork(t), "V07 branch A resume interrupted");
        Check(timerA.WorkSessionId == origSession && Math.Abs(timerA.Remaining(t) - 8 * 60000) < 100,
            "V07 branch A retains P session & 8 min");
        Check(stateA.ProjectBook.ProjectIdForSession(timerA.WorkSessionId) == p.Id, "V07 branch A project is still P");

        // 分支 B：重启后选「开始下一项」→ 使用 D 与 45 分钟，且保存的名称/计划/类别一致
        var stateB = LocalFiles.Parse<SavedState>(savedJson);
        stateB.ProjectBook.Normalize();
        Check(stateB.NextWork != null && stateB.NextWork.Category == 1 && stateB.NextWork.Name == "处理报销" &&
              stateB.NextWork.Plan == "整理发票" && stateB.NextWork.Duration == "00:45:00" &&
              stateB.NextWork.ProjectChoice.IsExplicitUserSelection && stateB.NextWork.ProjectChoice.ProjectId == d.Id,
              "V07 branch B manual preset roundtrips intact");
        string resolvedB = stateB.ProjectBook.ResolveStartProject(stateB.NextWork.ProjectChoice, null, false, "2026-11-14");
        Check(resolvedB == d.Id, "V07 branch B resolves to D");
    }

    static void TestNonWorkPeriodsAndTicksConservationV08()
    {
        // V08: 秒表、倒计时、延后休息、休眠、暂停、定点提醒轮流运行，仅有效工作计入项目。
        var state = new SavedState();
        var book = state.EnsureProjectBook();
        bool dup;
        var p = book.CreateProject("实验", 0, 0, out dup);

        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, () => awake);
        work.SpanLinked += (spanId, sessId) => book.LinkSpan(spanId, sessId);
        var timer = new TimerEngine(work, state.Notebook);

        DateTime t = new DateTime(2026, 11, 15, 8, 0, 0, DateTimeKind.Utc);

        // 1. 倒计时 10 分钟（中间暂停 5 分钟 + 休眠跳变 30 分钟墙钟但只清醒 2 分钟）
        timer.StartCountdown(10 * 60000, "休息", t);
        book.BindSession(timer.WorkSessionId, p.Id);
        t = t.AddMinutes(4); awake += 4 * TimeSpan.TicksPerMinute;
        timer.Pause(t);
        t = t.AddMinutes(5); awake += 5 * TimeSpan.TicksPerMinute; // paused -> 0 work
        timer.Resume(t);
        // 墙钟走 6 分钟，但睡眠 4 分钟只清醒 2 分钟 → 仅记 2 分钟！
        t = t.AddMinutes(6); awake += 2 * TimeSpan.TicksPerMinute;
        timer.RecordWorkThrough(t);
        timer.Reset(t);

        // 2. 延后休息、提醒延后、正式休息、定点提醒 → 绝不生成 WorkSessionId 或项目工时
        timer.DelayBreak(5 * 60000, "delay", t);
        Check(timer.WorkSessionId == null, "V08 delay break has no WorkSessionId");
        t = t.AddMinutes(5); awake += 5 * TimeSpan.TicksPerMinute; timer.Tick(t);

        timer.SnoozeReminder(5 * 60000, "snooze", t);
        Check(timer.WorkSessionId == null, "V08 snooze has no WorkSessionId");
        t = t.AddMinutes(5); awake += 5 * TimeSpan.TicksPerMinute; timer.Tick(t);

        timer.StartCountdown(5 * 60000, "break", t, true);
        Check(timer.WorkSessionId == null, "V08 break has no WorkSessionId");
        t = t.AddMinutes(5); awake += 5 * TimeSpan.TicksPerMinute; timer.Tick(t);

        timer.StartAlarm(t.AddMinutes(5), "alarm", t);
        Check(timer.WorkSessionId == null, "V08 alarm has no WorkSessionId");
        t = t.AddMinutes(5); awake += 5 * TimeSpan.TicksPerMinute; timer.Tick(t);

        // 3. 秒表 19 分钟 → 累计 4 + 2 + 19 = 25 分钟 = 恰好 1 棵树！
        timer.StartStopwatch(t);
        book.BindSession(timer.WorkSessionId, p.Id);
        t = t.AddMinutes(19); awake += 19 * TimeSpan.TicksPerMinute;
        timer.Reset(t);

        var proj = ProjectProjection.Compute(state.Work, book, TimeZoneInfo.Utc);
        Check(proj.ConservesTicks, "V08 ticks exact conservation");
        Check(proj.GlobalTotalTicks == 25 * TimeSpan.TicksPerMinute && proj.Trees.Count == 1 && proj.GlobalCarryTicks == 0,
            "V08 exactly 25m valid work -> 1 tree, 0 carry");
        Check(proj.Summarize(p.Id).WorkTicks == 25 * TimeSpan.TicksPerMinute && work.TotalRestTicks == 5 * TimeSpan.TicksPerMinute,
            "V08 rest/pause/sleep/delay/alarm excluded from project work");
    }

    static void TestTemporaryOverrideAndExplicitNoneV09()
    {
        // V09: 自动继承已开，近期默认为 P，临时选日常或明确留空、明确续组互不串味。
        var book = new ProjectBook();
        bool dup;
        var p = book.CreateProject("花园图", 0, 0, out dup);
        var d = book.CreateProject("日常", 1, 1, out dup);
        book.SetDefaultProject(p.Id, null, "2026-11-16");

        Check(book.ResolveStartProject(ProjectChoice.Auto(), null, false, "2026-11-16") == p.Id, "V09 ordinary task gets default P");
        Check(book.ResolveStartProject(ProjectChoice.ExplicitNone(true), null, false, "2026-11-16") == "",
            "V09 explicit none does not bounce back to default P");
        Check(book.ResolveStartProject(ProjectChoice.ForProject(d.Id, true), null, false, "2026-11-16") == d.Id,
            "V09 temporary D applies to this round");
        Check(book.ResolveStartProject(ProjectChoice.Auto(), d.Id, true, "2026-11-16") == d.Id,
            "V09 explicit continue same group retains original project D");
        Check(book.ResolveStartProject(ProjectChoice.Auto(), d.Id, false, "2026-11-16") == p.Id,
            "V09 auto-suggested title without explicit continue falls back to default P");
    }

    static void TestBatchPreviewFailureRollbackAndSafeUndoV10(string root)
    {
        // V10: 批量补标仅改预览 ID、保存失败完整回滚、撤销不覆盖后续新编辑、改名不丢记录。
        var state = new SavedState();
        state.Notebook.Enabled = true;
        var book = state.EnsureProjectBook();
        bool dup;
        var p = book.CreateProject("花园图", 0, 0, out dup);
        var d = book.CreateProject("日常", 1, 1, out dup);

        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, () => awake);
        work.SpanLinked += (spanId, sessId) => book.LinkSpan(spanId, sessId);
        var timer = new TimerEngine(work, state.Notebook);
        DateTime t = new DateTime(2026, 11, 17, 9, 0, 0, DateTimeKind.Utc);

        // 3 条同名轮次：r1 (未归类), r2 (未归类), r3 (不在选中范围内，已归日常)
        var ids = new List<string>();
        for (int i = 0; i < 3; i++)
        {
            timer.StartCountdown(15 * 60000, "", t, "同名任务");
            string sid = timer.WorkSessionId;
            string nid = state.Notebook.Active.Id;
            book.LinkNote(nid, sid);
            if (i == 2) book.BindSession(sid, d.Id);
            t = t.AddMinutes(15); awake += 15 * TimeSpan.TicksPerMinute;
            timer.Tick(t);
            ids.Add(nid);
        }

        // 只预览前两条未归类
        var preview = book.PreviewBatchAssign(new[] { ids[0], ids[1] }, null, p.Id, state.Work, state.Notebook, TimeZoneInfo.Utc);
        Check(preview.SessionCount == 2 && !preview.ContainsAlreadyAssigned &&
              preview.LocatedWorkTicks == 30 * TimeSpan.TicksPerMinute && preview.AffectedTreeCount == 1,
              "V10 preview scopes strictly to selected IDs and computes exact ticks & affected trees");

        // 模拟持久化失败 → 内存与修订必须原样回滚！
        int revBefore = book.Revision;
        var failedUndo = book.ApplyBatchAssign(preview, () => false);
        Check(failedUndo == null && book.Revision == revBefore &&
              book.ProjectIdForNote(ids[0]) == "" && book.ProjectIdForNote(ids[1]) == "",
              "V10 failed persist rolls back memory and revision");

        // 正常提交 → r1/r2 归入 P，范围外 r3 保持 D
        var undo = book.ApplyBatchAssign(preview, () => true);
        Check(undo != null && book.ProjectIdForNote(ids[0]) == p.Id && book.ProjectIdForNote(ids[1]) == p.Id &&
              book.ProjectIdForNote(ids[2]) == d.Id, "V10 batch commits only previewed IDs");

        // 用户随后单独修改了 ids[1] 为 D；再执行一步撤销时绝不能覆盖 ids[1] 的新编辑！
        book.BindSession(book.SessionIdForNote(ids[1]), d.Id);
        int reverted = book.UndoBatch(undo, () => true);
        Check(reverted == 1 && book.ProjectIdForNote(ids[0]) == "" && book.ProjectIdForNote(ids[1]) == d.Id &&
              book.ProjectIdForNote(ids[2]) == d.Id, "V10 safe undo skips entries modified after batch");

        // 改名不换 ID、不丢归属
        bool rdup;
        Check(book.RenameProject(d.Id, "日常杂务", out rdup) && !rdup && book.Find(d.Id).Name == "日常杂务" &&
              book.ProjectIdForNote(ids[1]) == d.Id, "V10 rename preserves ID and assignments");
    }

    static void TestSameNameCrossProjectAndDeletionV11()
    {
        // V11: 两项目均有「改图」不跨项目自动关联；删除文字记录后工时与树归属保留，且树牌不再出现原文。
        var state = new SavedState();
        state.Notebook.Enabled = true;
        var book = state.EnsureProjectBook();
        bool dup;
        var p = book.CreateProject("花园图", 0, 0, out dup);
        var d = book.CreateProject("日常", 1, 1, out dup);

        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, () => awake);
        work.SpanLinked += (spanId, sessId) => book.LinkSpan(spanId, sessId);
        var timer = new TimerEngine(work, state.Notebook);
        DateTime t = new DateTime(2026, 11, 18, 9, 0, 0, DateTimeKind.Utc);

        state.Notebook.DraftPlan = "核对刻度";
        timer.StartCountdown(25 * 60000, "", t, "改图");
        var eP1 = state.Notebook.Active;
        book.BindSession(timer.WorkSessionId, p.Id);
        book.LinkNote(eP1.Id, timer.WorkSessionId);
        t = t.AddMinutes(25); awake += 25 * TimeSpan.TicksPerMinute; timer.Tick(t);
        eP1.Reviewed = true;

        state.Notebook.DraftPlan = "核对刻度";
        timer.StartCountdown(25 * 60000, "", t, "改图");
        var eD1 = state.Notebook.Active;
        book.BindSession(timer.WorkSessionId, d.Id);
        book.LinkNote(eD1.Id, timer.WorkSessionId);
        t = t.AddMinutes(25); awake += 25 * TimeSpan.TicksPerMinute; timer.Tick(t);
        eD1.Reviewed = true;

        var crossSuggestions = PlanAssociation.Suggest(state.Notebook.Entries, state.Notebook.Entries, e => book.ProjectIdForNote(e.Id));
        Check(crossSuggestions.Count == 0, "V11 PlanAssociation does not merge same-name tasks across projects");

        // 同项目再加一轮「改图」才建议关联
        state.Notebook.DraftPlan = "核对刻度";
        timer.StartCountdown(10 * 60000, "", t, "改图");
        var eP2 = state.Notebook.Active;
        book.BindSession(timer.WorkSessionId, p.Id);
        book.LinkNote(eP2.Id, timer.WorkSessionId);
        t = t.AddMinutes(10); awake += 10 * TimeSpan.TicksPerMinute; timer.Tick(t);
        eP2.Reviewed = true;
        var sameProjSuggestions = PlanAssociation.Suggest(state.Notebook.Entries, state.Notebook.Entries, e => book.ProjectIdForNote(e.Id));
        Check(sameProjSuggestions.Count == 1 && sameProjSuggestions[0].Rounds.Length == 2 &&
              sameProjSuggestions[0].Rounds.All(r => book.ProjectIdForNote(r.Id) == p.Id),
              "V11 same-project same-name tasks still associate cleanly");

        // 删除第一条文字记录：工时和树完全不变，按需卡片不再返回原文
        state.Notebook.Entries.Remove(eP1);
        var proj = ProjectProjection.Compute(state.Work, book, TimeZoneInfo.Utc);
        Check(proj.Trees.Count == 2 && proj.Summarize(p.Id).WorkTicks == 35 * TimeSpan.TicksPerMinute,
            "V11 deleting text note retains work ticks and tree attribution");
        var bridge = new GroveBridge(1, 1, state.Work, book, TimeZoneInfo.Utc, "2026-11-18");
        var noteResp = Serialize(bridge.BuildTreeNoteMessage(9, 0, bridge.TokenForProject(p.Id), state.Notebook));
        Check(noteResp.Contains("\"available\":false") && !noteResp.Contains("改图") && !noteResp.Contains("核对刻度"),
            "V11 deleted note text absent from grove-note response");
    }

    static void TestZeroTreeDayAndCarryV12()
    {
        // V12: 只有 12 分钟花园图的日期 + 纯休息日：工时可见、新树 0、全局余量 12 分钟。
        var state = new SavedState();
        var book = state.EnsureProjectBook();
        bool dup;
        var p = book.CreateProject("花园图", 0, 0, out dup);
        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, () => awake);
        work.SpanLinked += (spanId, sessId) => book.LinkSpan(spanId, sessId);
        var timer = new TimerEngine(work, state.Notebook);

        DateTime d1 = new DateTime(2026, 12, 2, 10, 0, 0, DateTimeKind.Utc);
        timer.StartCountdown(12 * 60000, "", d1);
        book.BindSession(timer.WorkSessionId, p.Id);
        awake += 12 * TimeSpan.TicksPerMinute; timer.Tick(d1.AddMinutes(12));

        DateTime d2 = new DateTime(2026, 12, 3, 10, 0, 0, DateTimeKind.Utc);
        timer.StartCountdown(5 * 60000, "休息", d2, true);
        awake += 5 * TimeSpan.TicksPerMinute; timer.Tick(d2.AddMinutes(5));

        var proj = ProjectProjection.Compute(state.Work, book, TimeZoneInfo.Utc);
        var sum = proj.Summarize(p.Id, "2026-12-02", "2026-12-03");
        Check(proj.ConservesTicks && sum.WorkTicks == 12 * TimeSpan.TicksPerMinute && sum.ActiveDays == 1 &&
              sum.ParticipatedTrees == 0 && proj.GlobalCarryTicks == 12 * TimeSpan.TicksPerMinute &&
              proj.Trees.Count == 0, "V12 zero-tree day reports 12m work, 0 trees, 12m carry");
    }

    static void TestCrossMidnightDstAndLeapDayV13()
    {
        // V13: 23:35-00:00 满 25 分钟前一日计工时、次日成树；另测跨日拆分、夏令时 23/25h 与闰日。
        var state = new SavedState();
        var book = state.EnsureProjectBook();
        bool dup;
        var p = book.CreateProject("夜读", 0, 0, out dup);
        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, () => awake);
        work.SpanLinked += (spanId, sessId) => book.LinkSpan(spanId, sessId);
        var timer = new TimerEngine(work, state.Notebook);

        DateTime start = new DateTime(2026, 11, 20, 23, 35, 0, DateTimeKind.Utc);
        timer.StartCountdown(25 * 60000, "", start);
        book.BindSession(timer.WorkSessionId, p.Id);
        awake += 25 * TimeSpan.TicksPerMinute;
        timer.Tick(start.AddMinutes(25)); // 2026-11-21 00:00:00Z

        var proj = ProjectProjection.Compute(state.Work, book, TimeZoneInfo.Utc);
        Check(proj.ConservesTicks && proj.Trees.Count == 1 && proj.Trees[0].Day == "2026-11-21" &&
              proj.Trees[0].PlantedAtMidnightFromPrevDay && proj.MidnightCarryDays.Contains("2026-11-20"),
              "V13 23:35-00:00 plants tree on next day and flags midnight carry");
        Check(proj.Summarize(p.Id, "2026-11-20", "2026-11-20").WorkTicks == 25 * TimeSpan.TicksPerMinute &&
              proj.Summarize(p.Id, "2026-11-20", "2026-11-20").ParticipatedTrees == 0 &&
              proj.Summarize(p.Id, "2026-11-21", "2026-11-21").WorkTicks == 0 &&
              proj.Summarize(p.Id, "2026-11-21", "2026-11-21").ParticipatedTrees == 1,
              "V13 day 1 holds work ticks while day 2 holds midnight tree");

        // 夏令时 23h 春季跳时日（2026-03-08）与 25h 秋季回拨日（2026-11-01）+ 闰日 2028-02-29
        var est = TimeZoneInfo.FindSystemTimeZoneById("Eastern Standard Time");
        var dstState = new SavedState();
        var dstBook = dstState.EnsureProjectBook();
        var dstProj = dstBook.CreateProject("DST", 0, 0, out dup);
        long dstAwake = 0;
        var dstWork = new WorkStatistics(dstState.Work, est, () => dstAwake);
        dstWork.SpanLinked += (spanId, sessId) => dstBook.LinkSpan(spanId, sessId);
        var dstTimer = new TimerEngine(dstWork, dstState.Notebook);
        // 跨越美东春跳 01:50 EST -> 03:15 EDT (真实流逝 25 分钟！)
        DateTime springStartUtc = new DateTime(2026, 3, 8, 6, 50, 0, DateTimeKind.Utc);
        dstTimer.StartCountdown(25 * 60000, "", springStartUtc);
        dstBook.BindSession(dstTimer.WorkSessionId, dstProj.Id);
        dstAwake += 25 * TimeSpan.TicksPerMinute;
        dstTimer.Tick(springStartUtc.AddMinutes(25));
        // 跨越美东秋回拨 01:50 EDT -> 01:15 EST (真实流逝 25 分钟！)
        DateTime fallStartUtc = new DateTime(2026, 11, 1, 5, 50, 0, DateTimeKind.Utc);
        dstTimer.StartCountdown(25 * 60000, "", fallStartUtc);
        dstBook.BindSession(dstTimer.WorkSessionId, dstProj.Id);
        dstAwake += 25 * TimeSpan.TicksPerMinute;
        dstTimer.Tick(fallStartUtc.AddMinutes(25));

        var dstRes = ProjectProjection.Compute(dstState.Work, dstBook, est);
        Check(dstRes.ConservesTicks && dstRes.Trees.Count == 2 &&
              dstRes.Trees[0].Day == "2026-03-08" && dstRes.Trees[1].Day == "2026-11-01" &&
              dstRes.Summarize(dstProj.Id).WorkTicks == 50 * TimeSpan.TicksPerMinute,
              "V13 DST 23h and 25h transitions conserve exact 50m & 2 trees");

        // 确定性树龄阶段边界（V21）与闰日（V13）
        Check(ProjectProjection.TreeStage("2026-11-02", "2026-11-01") == -1, "future tree stage -1");
        Check(ProjectProjection.TreeStage("2026-11-02", "2026-11-02") == 0, "day 0 stage 0");
        Check(ProjectProjection.TreeStage("2026-11-02", "2026-11-03") == 1, "day 1 stage 1");
        Check(ProjectProjection.TreeStage("2026-11-02", "2026-11-08") == 1, "day 6 stage 1");
        Check(ProjectProjection.TreeStage("2026-11-02", "2026-11-09") == 2, "day 7 stage 2");
        Check(ProjectProjection.TreeStage("2026-11-02", "2026-12-01") == 2, "day 29 stage 2");
        Check(ProjectProjection.TreeStage("2026-11-02", "2026-12-02") == 3, "day 30 stage 3");
        Check(ProjectProjection.TreeStage("2028-02-28", "2028-02-29") == 1 &&
              ProjectProjection.TreeStage("2028-02-29", "2028-03-01") == 1 &&
              ProjectProjection.TreeStage("2028-02-28", "2028-03-29") == 3, "V13 leap day ordinal diff");
        Check(ProjectProjection.TreeStage("invalid", "2026-12-02") == -2, "invalid date returns classic fallback -2");
    }

    static void TestIncompleteLegacyAndSubMillisecondV14()
    {
        // V14: 旧日总计 20 分钟余量 + 新做 5 分钟项目 P → 第 1 棵树 20m 未知 + 5m P（非共同培育，标不完整），随后第 2 棵树完全恢复精确！
        var records = new WorkRecords { Timeline = new WorkTimeline() };
        records.Timeline.Legacy["2026-10-01"] = new LegacyWorkDay
        {
            Work = new[] { 20 * TimeSpan.TicksPerMinute, 0L, 0L, 0L },
            Trees = new List<PlantedTree>()
        };
        var book = new ProjectBook();
        bool dup;
        var p = book.CreateProject("新项目", 0, 0, out dup);

        DateTime s0 = new DateTime(2026, 11, 1, 9, 0, 0, DateTimeKind.Utc);
        records.Timeline.Spans["s1"] = new WorkSpan { Id = "s1", Day = "2026-11-01", EndDay = "2026-11-01", Start = s0.Ticks, End = s0.AddMinutes(30).Ticks, Category = 3, Species = 3 };
        book.LinkSpan("s1", "sess1");
        book.BindSession("sess1", p.Id);

        var stats = new WorkStatistics(records, TimeZoneInfo.Utc, () => -1);
        stats.RebuildTimeline();
        var proj = ProjectProjection.Compute(records, book, TimeZoneInfo.Utc);
        Check(proj.ConservesTicks && !proj.HasBaselineMismatch && proj.Trees.Count == 2, "V14 legacy carry + exact span produces 2 trees");
        Check(proj.Trees[0].IsIncomplete && !proj.Trees[0].IsCoCultivated &&
              proj.Trees[0].Shares.Single(s => s.ProjectKey == ProjectProjection.UnknownKey).Milliseconds == 1200000 &&
              proj.Trees[0].Shares.Single(s => s.ProjectKey == p.Id).Milliseconds == 300000,
              "V14 tree 0 mixes 20m unknown legacy carry + 5m P without flagging co-cultivated");
        Check(!proj.Trees[1].IsIncomplete && proj.Trees[1].Flags == 0 &&
              proj.Trees[1].Shares.Single(s => s.ProjectKey == p.Id).Milliseconds == 1500000,
              "V14 tree 1 recovers 100% exact attribution");

        // 缺失项目 ID 不丢弃、归入来源待核对（UnknownKey）
        book.BindSession("sess1", "deleted_missing_project_id");
        var danglingProj = ProjectProjection.Compute(records, book, TimeZoneInfo.Utc);
        Check(danglingProj.Trees[1].IsIncomplete && danglingProj.Trees[1].Shares.Single().ProjectKey == ProjectProjection.UnknownKey,
            "V14 missing project ID maps to unknown bucket instead of being dropped");

        // 异常基线诊断：旧日树数与工时不匹配时不崩溃、不硬配
        var badRecs = new WorkRecords { Timeline = new WorkTimeline() };
        badRecs.Timeline.Legacy["2026-09-01"] = new LegacyWorkDay
        {
            Work = new[] { 5 * TimeSpan.TicksPerMinute, 0L, 0L, 0L },
            Trees = new List<PlantedTree> { new PlantedTree { Day = "2026-09-01", Category = 0, Species = 0 } }
        };
        new WorkStatistics(badRecs, TimeZoneInfo.Utc, () => -1).RebuildTimeline();
        var badProj = ProjectProjection.Compute(badRecs, new ProjectBook(), TimeZoneInfo.Utc);
        Check(badProj.HasBaselineMismatch && !String.IsNullOrEmpty(badProj.BaselineDiagnostic) &&
              badProj.Trees.Count == 1 && badProj.Trees[0].IsIncomplete,
              "V14 baseline mismatch emits diagnostic without fabricating shares");

        // 亚毫秒正贡献测试：5000 ticks (0.5ms) + (TreeTicks - 5000) ticks，舍入总和严格 == 1500000 ms
        int[] ms = ProjectProjection.RoundSharesToMs(new[] { 3000L, WorkStatistics.TreeTicks - 3000L }, WorkStatistics.TreeTicks);
        Check(ms[0] == 0 && ms[1] == 1500000 && ms.Sum() == 1500000,
            "sub-millisecond share preserves 0ms row while exact total stays 1500000ms");
    }

    static void TestPrivacyIsolationAndOptInExportV15(string root)
    {
        // V15: 用唯一敏感虚构词做项目名，全路径扫描确认零泄漏，显式导出按选项生效。
        const string canary = "CANARY_SECRET_THESIS_X99";
        var state = new SavedState();
        state.Notebook.Enabled = true;
        var book = state.EnsureProjectBook();
        bool dup;
        var secretProj = book.CreateProject(canary, 2, 3, out dup);

        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, () => awake);
        work.SpanLinked += (spanId, sessId) => book.LinkSpan(spanId, sessId);
        var timer = new TimerEngine(work, state.Notebook);
        DateTime t = new DateTime(2026, 11, 22, 9, 0, 0, DateTimeKind.Utc);
        timer.StartCountdown(25 * 60000, "休息", t, "常规写作");
        book.BindSession(timer.WorkSessionId, secretProj.Id);
        book.LinkNote(state.Notebook.Active.Id, timer.WorkSessionId);
        awake += 25 * TimeSpan.TicksPerMinute; timer.Tick(t.AddMinutes(25));

        state.Digests.Reports["2026-11-22"] = new DigestReport { Text = "含项目摘要：" + canary, UsesProjects = true };
        var diary = new DiaryBook();
        diary.Entries["2026-11-22"] = new DiaryEntry { Best = "安静写完一节" };

        // 1. 默认云同步（公开与私密包均不含项目与 UsesProjects 报告）
        var cloudPublic = CloudData.Capture(state, diary, false);
        var cloudPrivate = CloudData.Capture(state, diary, true);
        Check(!CloudData.ContainsProjectMetadataLeak(cloudPublic, book) && !LocalFiles.Json(cloudPublic).Contains(canary),
            "V15 cloud public capture has zero project leak");
        Check(!CloudData.ContainsProjectMetadataLeak(cloudPrivate, book) && !LocalFiles.Json(cloudPrivate).Contains(canary),
            "V15 cloud private capture filters UsesProjects reports and has zero project leak");

        // 2. 默认 AI / Digest 提示词与 MimoClient 防泄漏检查
        var facts = DigestFacts.Build(work, state.Notebook, new ReportPeriod(ReportKind.Day, t.Date), new DateTimeOffset(t.AddHours(2)), false);
        Check(!MimoClient.ContainsForbiddenProjectNames(facts.Text, book, false) && !facts.Text.Contains(canary),
            "V15 default DigestFacts excludes all project names and IDs");
        var optInFacts = DigestFacts.BuildWithOptionalProjects(work, state.Work, state.Notebook, book, new ReportPeriod(ReportKind.Day, t.Date), new DateTimeOffset(t.AddHours(2)), false, true);
        Check(optInFacts.Text.Contains(canary) && optInFacts.UsesProjects, "V15 explicit opt-in AI digest includes and marks project summary");
        var statsOnly = DigestFacts.BuildWithOptionalProjects(work, state.Work, state.Notebook, book, new ReportPeriod(ReportKind.Day, t.Date), new DateTimeOffset(t.AddHours(2)), true, true);
        Check(!statsOnly.Text.Contains(canary) && !statsOnly.UsesProjects && !facts.UsesProjects, "Only-statistics and default reports must exclude projects");

        // 3. 默认 3D Atlas & grove-meta & grove 均不含项目明文名或真实 GUID
        var cat = new WalkCatalogue(state, work, 1);
        string atlasJson = Serialize(cat.Atlas(state, "free"));
        Check(!atlasJson.Contains(canary) && !atlasJson.Contains(secretProj.Id), "V15 atlas leaks no project name or ID");
        var bridge = new GroveBridge(1, 1, state.Work, book, TimeZoneInfo.Utc, "2026-11-22");
        string metaJson = Serialize(bridge.BuildMetaMessage());
        string groveJson = Serialize(bridge.BuildGrovePage(1, 0));
        Check(!metaJson.Contains(canary) && !metaJson.Contains(secretProj.Id), "V15 grove-meta leaks no project name or ID");
        Check(!groveJson.Contains(canary) && !groveJson.Contains(secretProj.Id), "V15 grove index leaks no project name or ID");
        string labelsJson = Serialize(bridge.BuildLabelsMessage(2));
        Check(labelsJson.Contains(canary) && !labelsJson.Contains(secretProj.Id), "V15 on-demand grove-labels has display name but no raw GUID");

        // 4. 默认迁移包导出不含项目；显式勾选导出包含项目
        string defaultZip = Path.Combine(root, "v15-default.zip");
        var defaultExp = DataTransfer.ExportPackage(defaultZip, state, diary, false, null);
        var defaultInsp = DataTransfer.InspectPackage(defaultZip);
        Check(!defaultExp.IncludesProjects && !defaultInsp.IncludesProjects &&
              !defaultInsp.ValidatedStateJson.Contains(canary) && !defaultInsp.ValidatedStateJson.Contains(secretProj.Id),
              "V15 default DataTransfer export strips projects and UsesProjects reports");

        string optInZip = Path.Combine(root, "v15-with-projects.zip");
        var optInExp = DataTransfer.ExportPackage(optInZip, state, diary, false, null, true);
        var optInInsp = DataTransfer.InspectPackage(optInZip);
        Check(optInExp.IncludesProjects && optInExp.Projects == 1 && optInInsp.IncludesProjects && optInInsp.Projects == 1 &&
              optInInsp.ValidatedStateJson.Contains(canary), "V15 opt-in DataTransfer export preserves projects");

        // 5. CSV / Markdown 显式导出包含时区、筛选范围与工时
        var projRes = ProjectProjection.Compute(state.Work, book, TimeZoneInfo.Utc);
        string csv = projRes.ExportCsv(book, secretProj.Id, "2026-11-22", "2026-11-22", TimeZoneInfo.Utc);
        string md = projRes.ExportMarkdown(book, secretProj.Id, "2026-11-22", "2026-11-22", TimeZoneInfo.Utc);
        Check(csv.Contains("TimeZone,UTC") && csv.Contains("2026-11-22") && csv.Contains("1500") && md.Contains(canary),
            "V15 explicit project CSV/Markdown export includes timezone, range and seconds");
    }

    static void TestUpgradeBackupFutureSchemaAndClearHistoryV16(string root)
    {
        // V16: 旧档升级备份 before-1.29、未知字段保留（IExtensibleDataObject）、高版本 Schema 只读保护、云同步不冲掉本机项目、清空不残留。
        string upDir = Path.Combine(root, "v16-upgrade");
        Directory.CreateDirectory(upDir);
        string preV129Json = "{\"Version\":1,\"WorkflowVersion\":1,\"DraftTask\":\"旧档提醒\",\"FutureUnknownTopField\":\"KEEP_ME_123\"}";
        File.WriteAllText(Path.Combine(upDir, "state.json"), preV129Json, LocalFiles.Utf8);

        var store = new StateStore(upDir);
        var loaded = store.Load();
        Check(loaded.DraftTask == "旧档提醒", "V16 pre-v1.29 loads cleanly");
        bool dup;
        var p = loaded.EnsureProjectBook().CreateProject("升级测试", 0, 0, out dup);
        Check(store.Save(loaded), "V16 save upgraded state");
        Check(File.Exists(Path.Combine(store.V129UpgradeSnapshot, "state.json")) &&
              File.ReadAllText(Path.Combine(store.V129UpgradeSnapshot, "state.json"), LocalFiles.Utf8) == preV129Json,
              "V16 automatic before-1.29 upgrade snapshot preserves exact original bytes");
        string savedRaw = File.ReadAllText(Path.Combine(upDir, "state.json"), LocalFiles.Utf8);
        Check(savedRaw.Contains("FutureUnknownTopField") && savedRaw.Contains("KEEP_ME_123"),
            "V16 IExtensibleDataObject preserves unknown future fields across roundtrip");

        // 高版本 Schema 只读保护：拒绝有损写回
        string futDir = Path.Combine(root, "v16-future-schema");
        Directory.CreateDirectory(futDir);
        var futState = new SavedState();
        futState.EnsureProjectBook().Schema = 99;
        File.WriteAllText(Path.Combine(futDir, "state.json"), LocalFiles.Json(futState), LocalFiles.Utf8);
        var futStore = new StateStore(futDir);
        var futLoaded = futStore.Load();
        Check(futLoaded.ProjectBook.IsFutureSchemaReadOnly, "V16 future schema detected as read-only");
        Check(!futStore.Save(futLoaded) && futStore.LastError.Contains("只读保护"),
            "V16 StateStore refuses lossy overwrite of future ProjectBook schema");

        // 云同步应用不抹除本机项目
        new WorkStatistics(loaded.Work, TimeZoneInfo.Utc);
        var rep = new CloudReplica();
        string dev = Guid.NewGuid().ToString("N");
        rep.Set("pref/sound", "false", dev);
        CloudData.Apply(loaded, new DiaryBook(), rep, CloudData.Capture(loaded, new DiaryBook(), false), false);
        Check(loaded.SoundEnabled == false && loaded.ProjectBook.Find(p.Id) != null,
            "V16 cloud sync preserves local ProjectBook intact");

        // 清空历史同步清除所有孤立关联
        loaded.ProjectBook.BindSession("s1", p.Id);
        loaded.ProjectBook.LinkSpan("sp1", "s1");
        loaded.ProjectBook.LinkNote("n1", "s1");
        loaded.ProjectBook.BindLegacyTask("lt1", p.Id);
        loaded.ProjectBook.SetProjectOverlapChoice("a.b", "a");
        loaded.ProjectBook.ClearHistoryAssignments(true);
        Check(loaded.ProjectBook.SessionToProject.Count == 0 && loaded.ProjectBook.SpanToSession.Count == 0 &&
              loaded.ProjectBook.NoteToSession.Count == 0 && loaded.ProjectBook.LegacyTaskToProject.Count == 0 &&
              loaded.ProjectBook.OverlapChoices.Count == 0 && loaded.ProjectBook.Find(p.Id) != null,
              "V16 ClearHistoryAssignments(keepProjects=true) leaves zero orphan mappings while keeping projects");
        loaded.ProjectBook.ClearHistoryAssignments(false);
        Check(loaded.ProjectBook.Projects.Count == 0, "V16 ClearHistoryAssignments(keepProjects=false) also clears project dictionary");
    }

    static void TestGroveBridgePaginationAndInvalidCommandsV17V18()
    {
        // V17 & V18: 多页分片、乱序/超长/过期/越界命令拒绝、隐私撤权与深链定位。
        var book = new ProjectBook();
        bool dup;
        var p = book.CreateProject("长周期课题", 0, 0, out dup);
        var records = new WorkRecords { Timeline = new WorkTimeline() };
        DateTime t = new DateTime(2026, 1, 1, 8, 0, 0, DateTimeKind.Utc);
        for (int i = 0; i < 25; i++)
        {
            string id = i.ToString("D32", CultureInfo.InvariantCulture);
            DateTime end = t.AddMinutes(25);
            string day = LocalFiles.Day(t.Date);
            records.Timeline.Spans[id] = new WorkSpan { Id = id, Day = day, EndDay = day, Start = t.Ticks, End = end.Ticks, Category = 3, Species = 3 };
            book.LinkSpan(id, "sess-" + i);
            book.BindSession("sess-" + i, p.Id);
            t = end.AddMinutes(5);
        }
        new WorkStatistics(records, TimeZoneInfo.Utc, () => -1).RebuildTimeline();

        var bridge = new GroveBridge(5, 10, records, book, TimeZoneInfo.Utc, "2026-01-02", 10);
        Check(bridge.PageCount == 3, "V17 25 trees at pageSize=10 splits into 3 pages");

        var seenTreeIndexes = new HashSet<int>();
        for (int pg = 0; pg < bridge.PageCount; pg++)
        {
            object resp; string noteId; bool refresh;
            Check(bridge.TryHandleCommand("grove|5|10|" + book.Revision + "|100|" + pg, 10, book.Revision, null, out resp, out noteId, out refresh),
                "V17 valid grove page command handled");
            Check(!refresh && resp != null, "V17 page " + pg + " returns payload");
            var obj = (Dictionary<string, object>)json.DeserializeObject(Serialize(resp));
            Check((int)obj["page"] == pg && (int)obj["pages"] == 3, "V17 page header accurate");
            foreach (object[] r in ((object[])obj["rows"]).Cast<object[]>())
                Check(seenTreeIndexes.Add((int)r[0]), "V17 pages strictly disjoint");
        }
        Check(seenTreeIndexes.Count == 25, "V17 union of pages covers all 25 trees");

        // 越界页号、过期会话、超长 >240 字符、非法参数均静默拒绝
        object rOut; string nOut; bool refOut;
        Check(bridge.TryHandleCommand("grove|5|10|" + book.Revision + "|101|99", 10, book.Revision, null, out rOut, out nOut, out refOut) && rOut == null,
            "V17 out-of-range page rejected");
        Check(bridge.TryHandleCommand("grove|4|10|" + book.Revision + "|102|0", 10, book.Revision, null, out rOut, out nOut, out refOut) && rOut == null,
            "V17 stale session rejected");
        Check(!bridge.TryHandleCommand("grove|" + new string('1', 240), 10, book.Revision, null, out rOut, out nOut, out refOut) && rOut == null,
            "V17 command > 240 chars rejected");
        Check(bridge.TryHandleCommand("grove|5|9|" + book.Revision + "|103|0", 10, book.Revision, null, out rOut, out nOut, out refOut) && refOut,
            "V17 stale atlas revision triggers refresh");
        Check(bridge.TryHandleCommand("grove|5|10|" + (book.Revision - 1) + "|104|0", 10, book.Revision, null, out rOut, out nOut, out refOut) &&
              Serialize(rOut).Contains("\"kind\":\"grove-meta\""), "V17 stale projectRev returns fresh grove-meta");

        // V18: 隐私撤权与深链消息格式
        string revMsg = Serialize(bridge.BuildRevokeMessage("clear"));
        Check(revMsg.Contains("\"kind\":\"grove-revoke\"") && revMsg.Contains("\"reason\":\"clear\""), "V18 grove-revoke payload");
        string focusMsg = Serialize(bridge.BuildFocusMessage(p.Id, "2026-01-01", true));
        Check(focusMsg.Contains("\"kind\":\"grove-focus\"") && focusMsg.Contains("\"token\":1") && focusMsg.Contains("\"enterReplay\":true"),
            "V18 grove-focus deep-link payload");
    }

    static void TestCoachClock10Of10AndReviewGateV30V31V32()
    {
        // V30: 示例\跟练时钟.json 全部 10/10 案例精确匹配！
        var cases = new[]
        {
            new { Id = "short", Rest = 39L, Clip = 40L, Events = new[] { Tuple.Create(0L, "start", 0L) }, ExpRem = 39L, ExpHead = 0L, ExpMode = "plain", ExpAlarms = 0 },
            new { Id = "stand", Rest = 60L, Clip = 40L, Events = new[] { Tuple.Create(0L, "start", 0L), Tuple.Create(40L, "tick", 0L) }, ExpRem = 20L, ExpHead = 40L, ExpMode = "plain", ExpAlarms = 0 },
            new { Id = "delay", Rest = 60L, Clip = 40L, Events = new[] { Tuple.Create(21L, "start", 0L) }, ExpRem = 39L, ExpHead = 0L, ExpMode = "plain", ExpAlarms = 0 },
            new { Id = "pause-clip", Rest = 60L, Clip = 40L, Events = new[] { Tuple.Create(0L, "start", 0L), Tuple.Create(10L, "pauseClip", 0L), Tuple.Create(30L, "tick", 0L) }, ExpRem = 30L, ExpHead = 10L, ExpMode = "paused", ExpAlarms = 0 },
            new { Id = "pause-host", Rest = 60L, Clip = 40L, Events = new[] { Tuple.Create(0L, "start", 0L), Tuple.Create(10L, "pauseRest", 0L), Tuple.Create(40L, "resumeRest", 0L), Tuple.Create(45L, "tick", 0L) }, ExpRem = 45L, ExpHead = 10L, ExpMode = "paused", ExpAlarms = 0 },
            new { Id = "wake", Rest = 60L, Clip = 40L, Events = new[] { Tuple.Create(0L, "start", 0L), Tuple.Create(10L, "hide", 0L), Tuple.Create(93L, "show", 0L), Tuple.Create(94L, "tick", 0L) }, ExpRem = 0L, ExpHead = 10L, ExpMode = "expired", ExpAlarms = 1 },
            new { Id = "extend", Rest = 60L, Clip = 40L, Events = new[] { Tuple.Create(0L, "start", 0L), Tuple.Create(20L, "adjust", 300L), Tuple.Create(60L, "tick", 0L) }, ExpRem = 300L, ExpHead = 40L, ExpMode = "plain", ExpAlarms = 0 },
            new { Id = "shorten", Rest = 300L, Clip = 110L, Events = new[] { Tuple.Create(0L, "start", 0L), Tuple.Create(10L, "adjust", -280L), Tuple.Create(11L, "tick", 0L) }, ExpRem = 9L, ExpHead = 10L, ExpMode = "plain", ExpAlarms = 0 },
            new { Id = "same-instant", Rest = 40L, Clip = 40L, Events = new[] { Tuple.Create(0L, "start", 0L), Tuple.Create(40L, "start", 0L), Tuple.Create(42L, "tick", 0L) }, ExpRem = 0L, ExpHead = 40L, ExpMode = "expired", ExpAlarms = 1 },
            new { Id = "quit", Rest = 300L, Clip = 110L, Events = new[] { Tuple.Create(0L, "start", 0L), Tuple.Create(12L, "exit", 0L), Tuple.Create(35L, "tick", 0L) }, ExpRem = 265L, ExpHead = 12L, ExpMode = "plain", ExpAlarms = 0 }
        };

        foreach (var c in cases)
        {
            var model = new CoachClockModel();
            model.Reset(1, c.Rest * 1000L, c.Clip * 1000L);
            foreach (var ev in c.Events)
                model.ApplyEvent(ev.Item1 * 1000L, ev.Item2, ev.Item3 * 1000L);
            Check(model.RemainingSeconds == c.ExpRem && model.PlayheadSeconds == c.ExpHead &&
                  model.StateName == c.ExpMode && model.AlarmCount == c.ExpAlarms,
                  "V30 coach clock case " + c.Id + " expected [" + c.ExpRem + "," + c.ExpHead + "," + c.ExpMode + "," + c.ExpAlarms + "] got [" +
                  model.RemainingSeconds + "," + model.PlayheadSeconds + "," + model.StateName + "," + model.AlarmCount + "]");
        }

        // V31 & V32: 单一休息画面所有者、轻量启动消息无 atlas/项目泄漏、未审片段默认封禁、显式审核/测试开关放行、故障退回普通休息。
        var settings = new SavedState { BreakWalkMode = 2 };
        var book = settings.EnsureProjectBook();
        bool dup;
        book.CreateProject("PRIVATE_COACH_TEST", 0, 0, out dup);

        var host = new CoachHost();
        Check(host.Clips.Count == 48 && host.Clips.Select(c => c.ClipId).Distinct().Count() == host.Clips.Count,
            "V177 48 distinct coach demonstrations");
        var complete=host.FindClip("baduanjin-full");
        Check(complete!=null && complete.DurationSeconds==500 && complete.EffectivePercent(200)==100 &&
            !complete.IsAllowed(true,510999,200)&&complete.IsAllowed(true,511000,200),"full counts at real time only");
        foreach(var id in new[]{"band-curl","band-front-raise","band-lateral-raise","band-knee-extend","band-march","band-hip-back"}){
            var demo=host.FindClip(id);
            Check(demo!=null&&demo.RequiresEquipment&&demo.Category=="band"&&demo.MinStartSeconds==48&&
                demo.DurationSeconds==48&&demo.ReviewStatus==CoachReviewStatus.Unreviewed&&demo.EffectivePercent(200)==145&&
                !demo.IsAllowed(false,60000)&&!demo.IsAllowed(true,58999)&&demo.IsAllowed(true,59000),"V167 gated band demo "+id);
        }
        foreach (var id in new[]{"wall-heel-rise","band-side-tap","band-seated-open"}){
            var demo=host.FindClip(id);
            Check(demo!=null && demo.RequiresEquipment && demo.EffectivePercent(200)==145 &&
                !demo.IsAllowed(false,60000) && demo.DurationSeconds==(id=="wall-heel-rise"?40:48),"V160 manual demo "+id);
        }
        foreach (var clip in new[] {host.FindClip("standing-pole"), host.FindClip("tai-chi-24"), host.FindClip("baduanjin")})
        {
            int duration = clip.ClipId == "standing-pole" ? 48 : clip.ClipId=="baduanjin"?156:212;
            Check(clip.DurationSeconds == duration && clip.MinStartSeconds == duration && clip.Category == "calm", "V139 calm timing");
            Check(!clip.IsAllowed(false,300000) && !clip.IsAllowed(true,duration*1000+10999) &&
                clip.IsAllowed(true,duration*1000+11000), "V139 calm gated and duration limited");
        }
        foreach (string id in new[] { "band-rotation", "band-open", "band-seated" })
        {
            var demo = host.FindClip(id);
            Check(demo != null && demo.Category == "band" && demo.DurationSeconds == 48 &&
                demo.MinStartSeconds == 48 && demo.RequiresEquipment &&
                demo.ReviewStatus == CoachReviewStatus.Unreviewed, "V137 band metadata " + id);
        }
        var live = new CoachHost();
        live.BeginRestSession(220000L); live.Clock.SetClipDuration(212000L);
        Check(live.Clock.TryStartNow(), "V139 24 forms starts with eight seconds spare");
        for(int i=1;i<=180;i++)
            live.BuildClockMessage("", true, false, "", "", 0, 220000L-i*1000L, 220000L, false);
        Check(live.Clock.PlayheadMs == 180000L && live.Clock.State == CoachPlaybackState.Play,
            "V139 voice and pause remain available when remaining is below full duration");
        live.BuildClockMessage("", true, true, "", "", 0, 40000L, 220000L, false);
        live.BuildClockMessage("", true, false, "", "", 0, 40000L, 220000L, false);
        Check(live.Clock.ResumeClipNow() && live.Clock.PlayheadMs == 180000L, "V139 pause retains time");
        live.BuildClockMessage("", true, false, "", "", 0, 340000L, 520000L, false);
        Check(live.Clock.PlayheadMs == 180000L, "V139 extra rest does not advance demonstration");
        live.BuildClockMessage("", true, false, "", "", 0, 3000L, 520000L, false);
        Check(live.Clock.State == CoachPlaybackState.Plain, "V139 large elapsed gap cannot skip the remaining clip");
        int sess = host.BeginRestSession(300000L);
        host.ActiveSurface = BreakSurface.Coach;
        Check(sess == 1 && host.AllowedClipIds(settings, 300000L).Length == 0,
            "V32 production default blocks all unreviewed coach clips");

        string bootJson = Serialize(host.BuildCoachBootMessage(settings, 300000L, 300000L, false));
        Check(bootJson.Contains("\"kind\":\"coach-boot\"") && bootJson.Contains("\"previewUnreviewed\":false") &&
              !bootJson.Contains("PRIVATE_COACH_TEST") && !bootJson.Contains("\"days\"") && !bootJson.Contains("\"atlas\""),
              "B01 lightweight coach-boot excludes atlas, days and projects");

        object resp; BreakSurface? switchTo; bool prefsChanged, failedFallback;
        // 未审核片段拒绝播放
        Check(host.TryHandleCommand(CoachWire(host,"coach|start|1|seated-chest-open"), settings, 300000L, false, out resp, out switchTo, out prefsChanged, out failedFallback), "coach start command handled");
        Check(Serialize(resp).Contains("\"mode\":\"plain\"") && Serialize(resp).Contains("未通过专业审核"),
            "V32 unreviewed clip rejected in production mode");

        // 显式开启预览测试开关或标记 Approved 后，余时足够才放行
        host.FindClip("seated-chest-open").ReviewStatus = CoachReviewStatus.Approved;
        host.TryHandleCommand(CoachWire(host,"coach|speed|1|100"), settings, 60000L, false, out resp, out switchTo, out prefsChanged, out failedFallback);
        Check(host.AllowedClipIds(settings, 50999L).Length == 0, "V174 single clip needs prep and a tail");
        Check(host.AllowedClipIds(settings, 51000L).SequenceEqual(new[] { "seated-chest-open" }), "V174 approved clip fits exactly");
        Check(host.TryHandleCommand(CoachWire(host,"coach|start|1|seated-chest-open|" + CoachHost.SafetyVersion), settings, 60000L, false, out resp, out switchTo, out prefsChanged, out failedFallback), "approved clip start command handled");
        Check(Serialize(resp).Contains("\"mode\":\"play\"") && Serialize(resp).Contains("\"clipId\":\"seated-chest-open\""),
            "V32 approved clip transitions to play");

        // 器械/地面片段不保存为默认上次偏好
        Check(host.TryHandleCommand(CoachWire(host,"coach|pref|0|1|band-low-pull-proto"), settings, 60000L, false, out resp, out switchTo, out prefsChanged, out failedFallback), "coach pref command handled");
        Check(prefsChanged && settings.ProjectBook.Flags.CoachLastClipId == null, "V32 equipment clip never saved as default preference");

        // 退出跟练回普通休息且不重开自动漫步（V31）
        Check(host.TryHandleCommand(CoachWire(host,"coach|stop|1"), settings, 50000L, false, out resp, out switchTo, out prefsChanged, out failedFallback), "coach stop command handled");
        Check(switchTo == BreakSurface.Plain && host.CoachExitedThisBreak &&
              host.DecideBreakStartSurface(settings, false, false) == BreakSurface.Plain,
              "V31 exiting coach returns to Plain and suppresses auto-walk for this break");

        // 故障回退到普通休息
        host.ActiveSurface = BreakSurface.Coach;
        Check(host.TryHandleCommand(CoachWire(host,"coach|fail|1|webgl"), settings, 45000L, false, out resp, out switchTo, out prefsChanged, out failedFallback), "coach fail command handled");
        Check(failedFallback && switchTo == BreakSurface.Plain && host.ActiveSurface == BreakSurface.Plain,
            "V31 WebGL failure cleanly falls back to plain rest");

        // clock 消息数值扩展与严格递增 clockSeq
        var clk1 = (Dictionary<string, object>)json.DeserializeObject(Serialize(
            host.BuildClockMessage("休息中", true, false, "2026-12-02", "04:50", 0.4, 290000L, 300000L, false)));
        var clk2 = (Dictionary<string, object>)json.DeserializeObject(Serialize(
            host.BuildClockMessage("休息结束", true, false, "2026-12-02", "00:00", 0.4, 0L, 300000L, true)));
        Check((int)clk1["remainingMs"] == 290000 && (int)clk1["restSession"] == 1 && (string)clk1["surface"] == "plain" && !(bool)clk1["expired"],
            "B01 numeric clock carries remainingMs, restSession and surface");
        Check((int)clk2["clockSeq"] > (int)clk1["clockSeq"] && (bool)clk2["expired"] && (int)clk2["remainingMs"] == 0,
            "B01 clockSeq strictly increases and expired frame fires with remainingMs=0");
    }

    static string CoachWire(CoachHost host,string message)
    {
        if(!host.Fenced)return message;
        if(message.StartsWith("coach|start|")){
            if(message.Split('|').Length==4)message+="|0";
            message+="|0|0|";
        }
        return message+"|"+host.CurrentPlayId+"|"+(host.LastCommand+1);
    }

    static string CoachSend(CoachHost host, SavedState settings, string body, long ms, bool paused = false)
    {
        object response; BreakSurface? surface; bool prefs, fallback;
        host.TryHandleCommand(CoachWire(host,"coach|" + body), settings, ms, paused, out response, out surface, out prefs, out fallback);
        return Serialize(response);
    }

    static void TestCoachIntervals197(string root)
    {
        var settings=new SavedState();
        settings.EnsureProjectBook().Flags.CoachPreviewUnreviewed=true;
        var dir=Path.Combine(root,"coach-smart");
        var host=new CoachHost();
        int added=0,calls=0,reports=0;
        Action<int> begin=delegate(int remaining){
            host.BeginRestSession(remaining);
            host.ActiveSurface=BreakSurface.Coach;
            host.BuildCoachBootMessage(settings,remaining,remaining,false);
        };
        host.LoadLocalPreferences(dir);
        host.ExtendBreak=delegate(int ms){added+=ms;calls++;return true;};
        host.SubmitPractice=delegate(string result,int? minutes){reports++;return result=="partial"&&!minutes.HasValue;};
        host.ActivityEnabled=true;
        // 只对临时测试对象模拟社区实验版能力，测试目录和安装目录都不产生启用标记。
        typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(host,true,null);
        begin(300000);
        CoachSend(host,settings,"large|1|1",300000);
        foreach(string id in new[]{"stand-scapula","stand-shoulder-rolls","band-curl","band-seated-open"}){
            CoachSend(host,settings,"start|1|"+id+"|"+CoachHost.SafetyVersion,300000);
            Check(host.ActiveClipId==id,"V197 first confirmation "+id);
            CoachSend(host,settings,"done|1|"+id,300000);
        }
        host.LoadLocalPreferences(dir);
        begin(100000);
        Check(Serialize(host.BuildCoachBootMessage(settings,100000,100000,false)).Contains("\"largeCaptions\":true"),
            "V197 larger captions are a local preference");
        CoachSend(host,settings,"series|2|band-curl|0|0|4|10:1*band-curl",100000);
        Check(host.ActiveClipId=="band-curl","V197 start repeated band set");
        for(int t=99000;t>=60000;t-=1000)host.BuildClockMessage("",true,false,"","",0,t,100000,false);
        CoachSend(host,settings,"done|2|band-curl",60000);
        CoachSend(host,settings,"gap|2|plus",60000);
        Check(host.GapLeft==25000&&added==0,"V197 longer interval does not extend break by itself");
        CoachSend(host,settings,"series|2|band-curl|0|0|2|10:",60000);
        Check(host.ActiveClipId==null,"V197 no automatic skip or extension");
        CoachSend(host,settings,"gap|2|extend",60000);
        Check(calls==1&&added==9000,"V197 exact eight second shortfall and one second hand-off");
        CoachSend(host,settings,"gap|2|extend",69000);
        Check(calls==1,"V197 duplicate extension");
        for(int t=68000;t>=44000;t-=1000)host.BuildClockMessage("",true,false,"","",0,t,109000,false);
        CoachSend(host,settings,"series|2|band-curl|0|0|2|10:",44000);
        Check(host.ActiveClipId=="band-curl","V197 same setup may continue after explicit choice");
        CoachSend(host,settings,"done|2|band-curl",44000);
        host.ReadyForReport=true;
        CoachSend(host,settings,"report|2|watched|7",44000);
        Check(reports==0,"V197 viewing cannot count minutes");
        CoachSend(host,settings,"report|2|partial|",44000);
        CoachSend(host,settings,"report|2|partial|",44000);
        Check(reports==1&&!host.ReadyForReport,"V197 one voluntary report without a duration");
        begin(160000);
        CoachSend(host,settings,"series|3|band-curl|0|0|3|10:1*band-curl",160000);
        CoachSend(host,settings,"done|3|band-curl",160000);
        CoachSend(host,settings,"series|3|band-curl|0|0|2|10:",150000);
        Check(host.ActiveClipId==null,"V197 no band repeat without this run's consent");
        begin(160000);
        CoachSend(host,settings,"series|4|band-curl|0|0|4|10:1*band-seated-open",160000);
        CoachSend(host,settings,"done|4|band-curl",160000);
        CoachSend(host,settings,"series|4|band-seated-open|0|0|2|10:",148000);
        Check(host.ActiveClipId==null,"V197 changing band anchors requires manual review");
        begin(160000);
        CoachSend(host,settings,"series|5|stand-scapula|0|0|3|10:1*stand-shoulder-rolls",160000);
        CoachSend(host,settings,"done|5|stand-scapula",160000);
        CoachSend(host,settings,"gap|5|skip",160000);
        CoachSend(host,settings,"series|5|stand-shoulder-rolls|0|0|1|10:",160000);
        Check(host.ActiveClipId=="stand-shoulder-rolls","V197 immediate manual next move");
        begin(160000);
        CoachSend(host,settings,"series|6|stand-scapula|0|0|3|10:1*stand-shoulder-rolls",160000);
        CoachSend(host,settings,"skip|6",160000);
        CoachSend(host,settings,"series|6|stand-shoulder-rolls|0|0|2|10:",148000);
        Check(host.ActiveClipId==null,"V197 no automatic next after interruption");
        begin(45000);
        host.EyeReserveMs=20000;
        CoachSend(host,settings,"start|7|stand-scapula|0",45000);
        Check(host.ActiveClipId==null,"V197 look-away reserve excluded");
        begin(32000);
        CoachSend(host,settings,"start|8|stand-scapula|0",32000);
        host.Clock.SyncFromHost(2000,false,false,18000);
        Check(host.ProtectFinish(2000,2400)&&!host.ProtectFinish(2000,2400)&&calls==2,"V197 protect the final pose once");
    }

    static void TestCoachTempoAndConsent(string root)
    {
        var settings = new SavedState();
        var flags = settings.EnsureProjectBook().Flags;
        flags.CoachPreviewUnreviewed = true;
        string dir = Path.Combine(root, "coach-settings");
        string file = Path.Combine(dir, CoachHost.LocalFileName);
        string consent = "|" + CoachHost.SafetyVersion;
        var h = new CoachHost();
        h.LoadLocalPreferences(dir); typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(h,true,null);
        h.BeginRestSession(60000);
        h.ActiveSurface = BreakSurface.Coach;
        h.SpeechEnglish = h.EncourageOn = true;
        var boot = Serialize(h.BuildCoachBootMessage(settings, 60000, 60000, false));
        Check(boot.Contains("\"speedPct\":160") && boot.Contains("\"confirmedClipIds\":[]") &&
            boot.Contains("\"encourageOn\":true") && boot.Contains("\"speechEnglish\":true"), "V145 fresh tempo and voice options");
        foreach (string id in new []{"seated-knee-extend","seated-knee-lift","seated-turn","seated-hand-wave",
            "stand-elbow-curl","stand-arm-lift","stand-side-reach","stand-side-bend",
            "stand-side-tap","stand-heel-tap","seated-rhythm","seated-wrist-flex","stand-scapula","seated-forearm"})
        {
            var clip = h.FindClip(id);
            Check(clip != null && !clip.IsAllowed(false,60000) && clip.DurationSeconds == 32 &&
                !clip.IsAllowed(true,38999,115) && clip.IsAllowed(true,39000,115) && clip.EffectivePercent(130) == 130,
                "V145 gentle movement metadata and rounded time " + id);
        }
        Check(h.Clips.Where(c => c.RequiresEquipment || c.FloorExercise || c.ClipId == "tai-chi-24")
            .All(c => c.EffectivePercent(200) == 145 && c.EffectivePercent(130)==130 && c.EffectivePercent(85) == 85), "V155 capped tempo");
        foreach(var clip in h.Clips)
        {
            foreach(int percent in new []{85,100,115,130,145,160,180,200})
            {
                long time=clip.TotalSeconds(percent)*1000L;
                Check(time>=clip.DemoMs(percent)+11000&&time<clip.DemoMs(percent)+12000,"V175 per-item ceiling + margin");
                Check(clip.IsAllowed(true,time,percent) && !clip.IsAllowed(true,time-1,percent) &&
                    !clip.IsAllowed(false,time,percent),"V155 exact remaining time and gate "+clip.ClipId+" "+percent);
            }
        }
        Check(h.FindClip("standing-pole").EffectivePercent(85) == 100 &&
            h.FindClip("standing-pole").EffectivePercent(130) == 100, "V145 static hold keeps duration");
        string start = "start|1|band-open";
        Check(CoachSend(h, settings, start, 60000).Contains("安全提示") && h.ActiveClipId == null, "V145 first use requires explicit confirmation");
        CoachSend(h, settings, start + "|999", 60000);
        CoachSend(h, settings, start + consent, 60000, true);
        CoachSend(h, settings, start + consent, 33103);
        CoachSend(h, settings, "speed|1|120", 60000);
        CoachSend(h, settings, "speed|0|130", 60000);
        Check(!File.Exists(file) && h.SpeedPercent == 160 && h.ActiveClipId == null, "V155 invalid, paused or too short starts cannot save confirmation");
        Check(CoachSend(h, settings, "speed|1|130", 60000).Contains("\"speedPct\":130") && File.Exists(file),
            "V145 remember tempo locally");
        CoachSend(h, settings, "speed|1|115", 60000);
        Check(CoachSend(h, settings, start + consent, 60000).Contains("\"effectivePct\":115") &&
            h.Clock.State == CoachPlaybackState.Play && h.Clock.RequiredMs == 44609,
            "V145 equipment clip uses effective tempo");
        Check(!Encoding.UTF8.GetString(File.ReadAllBytes(file)).Contains("band-open") &&
            !LocalFiles.Json(settings).Contains("band-open"), "V145 confirmations stay protected outside the state and exports");
        for (int i = 1; i <= 100; i++)
            h.BuildClockMessage("", true, false, "", "", 0, 60000-i*13, 60000, false);
        Check(h.Clock.PlayheadMs == 1300 && h.Clock.RemainingMs == 58700, "V145 fractional advancement conserves rest time");
        CoachSend(h, settings, "speed|1|85|1300", 58700);
        Check(h.Clock.PlayheadMs == 1300 && h.Clock.SpeedPercent == 85 &&
            h.Clock.RequiredMs == 51289, "V145 slower speed takes effect from the same frame");
        CoachSend(h, settings, "pause|1", 57700);
        Check(h.Clock.State == CoachPlaybackState.Paused && h.Clock.PlayheadMs == 2300,
            "V145 pause preserves adjusted progress");
        Check(CoachSend(h, settings, "forget|1", 57700).Contains("\"confirmedClipIds\":[\"band-open\"]"),
            "V145 do not reset in the middle of a set");
        CoachSend(h, settings, "resume|1", 54700);
        Check(h.Clock.State==CoachPlaybackState.Paused,"V175 tail is still needed when resuming");
        CoachSend(h,settings,"resume|1",57700);
        Check(h.Clock.State == CoachPlaybackState.Play && h.Clock.PlayheadMs == 2300, "V145 resume keeps the same frame");
        CoachSend(h, settings, "skip|1", 54700);

        h = new CoachHost();
        h.LoadLocalPreferences(dir); typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(h,true,null);
        h.BeginRestSession(57000);
        h.ActiveSurface = BreakSurface.Coach;
        Check(h.SpeedPercent == 85 && CoachSend(h, settings, start, 64000).Contains("\"mode\":\"play\""),
            "V145 different rest and app restart remember confirmation and tempo");
        CoachSend(h, settings, "skip|1", 57000);
        Check(CoachSend(h, settings, "start|1|seated-turn", 57000).Contains("安全提示"), "V145 new movement remains unconfirmed");
        CoachSend(h, settings, "speed|1|130", 57000);
        CoachSend(h, settings, "start|1|seated-turn" + consent, 36000);
        Check(h.Clock.State == CoachPlaybackState.Play && h.Clock.RequiredMs == 24616, "V145 fast tempo fits a short break");
        Check(CoachSend(h, settings, "speed|1|85", 36000).Contains("原速度") && h.Clock.SpeedPercent == 130 &&
            h.SpeedPercent == 130 && h.Clock.State == CoachPlaybackState.Play, "V145 refuse an unfinishable tempo without interrupting playback");
        CoachSend(h, settings, "done|1|seated-turn", 1000);
        CoachSend(h, settings, "forget|1", 1000);
        h = new CoachHost();
        h.LoadLocalPreferences(dir); typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(h,true,null);
        h.BeginRestSession(60000);
        h.ActiveSurface = BreakSurface.Coach;
        Check(h.SpeedPercent == 130 && CoachSend(h, settings, start, 60000).Contains("安全提示"), "V145 reset remembers tempo only");
        flags.CoachEnabled = false;
        CoachSend(h, settings, start + consent, 60000);
        Check(h.ActiveClipId == null && h.AllowedClipIds(settings,60000).Length == 0, "V145 coach feature switch enforced");
        flags.CoachEnabled = true;
        CoachSend(h, settings, start + consent, 60000);
        h.BuildClockMessage("", true, false, "", "", 1, 0, 60000, true);
        CoachSend(h, settings, "speed|1|100", 0);
        Check(h.Clock.AlarmCount == 1 && h.Clock.State == CoachPlaybackState.Expired && h.SpeedPercent == 130,
            "V145 expiry wins against delayed requests");
        LocalFiles.SaveSecret(file, "{\"Format\":1,\"Speed\":100,\"Safety\":0,\"Confirmed\":[\"band-open\"]}");
        h.LoadLocalPreferences(dir); typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(h,true,null);
        Check(h.SpeedPercent == 100 && Serialize(h.BuildStateMessage()).Contains("\"confirmedClipIds\":[]"),
            "V145 changed safety wording expires confirmations");
        File.WriteAllText(file,"invalid");
        h.LoadLocalPreferences(dir); typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(h,true,null);
        Check(h.SpeedPercent == 160 && Serialize(h.BuildStateMessage()).Contains("\"confirmedClipIds\":[]"),
            "V145 unreadable settings fail closed");
        LocalFiles.SaveSecret(file, "{\"Format\":1,\"Speed\":115,\"Safety\":1,\"Confirmed\":[\"band-open\",\"seated-turn\",\"standing-pole\",\"tai-chi-24\",\"ring-gentle-squeeze-proto\",\"baduanjin\",\"baduanjin-full\"]}");
        h = new CoachHost(); h.LoadLocalPreferences(dir); typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(h,true,null); h.BeginRestSession(60000); h.ActiveSurface=BreakSurface.Coach;
        Check(h.SpeedPercent==160 && Serialize(h.BuildCoachBootMessage(settings,60000,60000,false)).Contains("\"tempoUpgraded\":true") &&
              Serialize(h.BuildStateMessage()).Contains("\"confirmedClipIds\":[\"seated-turn\"]"),"V177 retain unaffected safety, selectively reset revised demos only");
        CoachSend(h,settings,"speed|1|115",60000);
        h.LoadLocalPreferences(dir); typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(h,true,null);
        Check(h.SpeedPercent==115,"V155 restore old speed persists");
        const string catalog="{\"partFirst\":true,\"favorites\":[\"stand-heel-tap\"],\"templates\":[[\"seated-rhythm\",\"seated-wrist-flex\"]],\"track\":true,\"recent\":[{\"id\":\"seated-turn\",\"at\":1722000000000,\"state\":\"played\"}]}";
        var payload=Uri.EscapeDataString(catalog);
        Check(payload.Length>240 && CoachHost.AcceptMessageLength("coach|prefs|1|"+payload) && !CoachHost.AcceptMessageLength("coach|start|1|"+payload) &&
              !CoachHost.AcceptMessageLength("coach|prefs|1|"+new string('a',16384)),"V155 only local library accepts bounded extra length");
        Check(CoachSend(h,settings,"prefs|1|"+payload,60000).Contains("\"catalogSaved\":true") &&
            h.RememberRenderPolicy("fixed") && !h.RememberRenderPolicy("ultra"),"V155 device settings saved");
        Check(h.SaveSteadyFlight(true),"V159 persist steady camera locally");
        CoachSend(h,settings,"prefs|2|"+payload.Replace("stand-heel-tap","stand-side-tap"),60000);
        CoachSend(h,settings,"prefs|1|"+payload.Replace("stand-heel-tap","../private"),60000);
        CoachSend(h,settings,"forget|1",60000);
        h = new CoachHost(); h.LoadLocalPreferences(dir); typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(h,true,null);
        string init=Serialize(h.BuildCoachBootMessage(settings,5000,60000,false));
        Check(h.SteadyFlight && !LocalFiles.Json(settings).Contains("steadyFlight"),"V159 reload camera without cloud preference");
        Check(h.RenderPolicy=="fixed" && init.Contains("\"favorites\":[\"stand-heel-tap\"]") && init.Contains("1722000000000") &&
            init.Contains("\"confirmedClipIds\":[]") && init.Contains("\"allowedClipIds\":[]") && init.Contains("seated-rhythm"),
            "V155 reject stale or malformed prefs, confirmations can be cleared separately");
        Check(!Encoding.UTF8.GetString(File.ReadAllBytes(Path.Combine(dir,"coach-library.protected"))).Contains("seated-rhythm") &&
            !LocalFiles.Json(settings).Contains("seated-rhythm"),"V155 favorites are protected and local only");
        h.BeginRestSession(160000);h.ActiveSurface=BreakSurface.Coach;
        h.BuildCoachBootMessage(settings,160000,160000,false);
        int global=h.SpeedPercent;
        CoachSend(h,settings,"rate|1|stand-scapula|85",160000);
        CoachSend(h,settings,"preview|1|200",160000);
        Check(h.PracticePct("stand-scapula")==85 && h.PracticePct("stand-side-reach")==global &&
            h.PreviewPercent==200,"V175 preview and item speed do not replace the default");
        Check(!LocalFiles.Json(settings).Contains("stand-scapula") &&
            !Encoding.UTF8.GetString(File.ReadAllBytes(file)).Contains("stand-scapula"),"V175 protected item speeds");
        h=new CoachHost();h.LoadLocalPreferences(dir); typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(h,true,null);
        Check(h.PracticePct("stand-scapula")==85 && h.SpeedPercent==global &&
            h.PreviewPercent==200,"V175 preferences survive reopening");
        h.BeginRestSession(160000);h.ActiveSurface=BreakSurface.Coach;
        h.BuildCoachBootMessage(settings,160000,160000,false);
        CoachSend(h,settings,"rate|1|stand-scapula|0",160000);
        CoachSend(h,settings,"rate|1|band-curl|200",160000);
        Check(h.PracticePct("stand-scapula")==global && h.PracticePct("band-curl")==global,
              "V175 restore default, reject speed beyond active phase cap");
        // 新版课程沿用同一个计时主机，课程语义不能靠无声页面独自决定。
        var v177=new CoachHost();
        typeof(CoachHost).GetProperty("TrainingEnabled").SetValue(v177,true,null);
        v177.BeginRestSession(150000L);
        v177.ActiveSurface=BreakSurface.Coach;v177.Independent=true;
        Check(Serialize(v177.BuildCoachBootMessage(settings,150000,150000,false)).Contains("\"waiting\":true"),
              "V177 standalone builder leaves clock untouched");
        CoachSend(v177,settings,"series|1|stand-scapula|1|0|0|20:1*stand-scapula",150000);
        int priorToken=v177.CurrentPlayId;
        Check(v177.ActiveClipId=="stand-scapula","V177 same move twice");
        CoachSend(v177,settings,"pause|1",149000);CoachSend(v177,settings,"rewind|1|stand-scapula",149000);
        Check(v177.CurrentPlayId>priorToken&&v177.Clock.PlayheadMs==0&&Serialize(v177.BuildStateMessage()).Contains("\"stepId\":1"),
              "V177 rewind replaces playback token without adding a set");
        Check(CoachSend(v177,settings,"done|1|stand-scapula",149000).Contains("\"intervalMs\":20000"),
              "V177 held interval follows same move");
        CoachSend(v177,settings,"series|1|stand-scapula|0|0|1|20:",129001);
        Check(v177.ActiveClipId==null,"V177 cannot start before break is over");
        CoachSend(v177,settings,"series|1|stand-scapula|0|0|1|20:",129000);
        Check(v177.ActiveClipId=="stand-scapula"&&Serialize(v177.BuildStateMessage()).Contains("\"stepId\":2"),
              "V177 second set reuses move, receives its own step");
        v177.EndRestSession();
        Check(!v177.Independent&&!v177.IndependentStarted,"V177 end clears standalone state");
    }
}
