// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Web.Script.Serialization;
using Forestime;

static class HomeTests
{
    static int passed;
    static readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };

    static void Check(bool ok, string reason)
    {
        if (!ok) throw new Exception("HomeTests FAIL: " + reason);
        passed++;
    }

    static string Serialize(object obj) { return json.Serialize(obj); }

    static Dictionary<string, object> AsDict(object obj)
    {
        return (Dictionary<string, object>)json.DeserializeObject(Serialize(obj));
    }

    public static int Run(string output)
    {
        passed = 0;
        string root = Path.Combine(output, "home-v130-" + Guid.NewGuid().ToString("N").Substring(0, 8));
        Directory.CreateDirectory(root);

        TestT03CoCultivationAndFiveTreeSandtable();
        TestT04StorageUpgradeFutureSchemaCorruptionAndRollback(root);
        TestStorageFailureBoundaries(root);
        TestT05PrivacyCanariesAcrossAllChannels(root);
        TestT12DecorateCommandsIdempotencyRollbackAndRestart(root);
        TestT13SandtableMultiMonthZeroTreeAnonymousAndMilestones(root);
        TestT14PausedWorkVsPresetAndExplicitNoneRestart(root);
        TestTreeMemory(root);
        TestStudioPresets(root);

        return passed;
    }

    static void TestStudioPresets(string root)
    {
        string dir = Path.Combine(root, "studio");
        Directory.CreateDirectory(dir);
        var store = new HomeStateStore(dir);
        string raw = "{\"schemaVersion\":1,\"homeLayout\":{\"themeKey\":\"morning-oak\",\"deskLeftDeg\":89,\"slots\":{\"extra\":\"future-item\",\"rug\":\"future-rug\"}}}";
        File.WriteAllText(store.FilePath, raw, LocalFiles.Utf8);
        var env = store.Load();
        var layouts = new HomeLayoutStore(store, env);
        var bridge = new HomeBridge(17, layouts, new ProjectMilestoneStore(store, env), new ProjectBook(), null, false);
        Check(Serialize(env.HomeLayout.ToPayloadObject()).Contains("\"deskLeftDeg\":0"), "unknown angle displays at zero");
        object response;
        HomeHostAction action;
        int seq=0;
        Func<string, bool> apply = cmd =>
        {
            string full = "home|17|" + layouts.CurrentLayout.Revision + "|" + (++seq) + "|" + cmd;
            return bridge.TryHandleCommand(full, new StudyContextSnapshot(), out response, out action)
                && (bool)AsDict(response)["ok"];
        };
        Check(apply("apply|rainy-study|deskLeft=lamp-warm|-30,15,1"), "store p1");
        Check(File.ReadAllText(Path.Combine(store.V137UpgradeSnapshot,HomeStateStore.FileName),LocalFiles.Utf8)==raw, "preserve old layout before first save");
        Check(apply("apply|bamboo-zen|deskLeft=vase-celadon|15,0,2"), "store p2");
        Check(apply("apply|morning-oak||0,30,3"), "store p3 empty delta");
        Check(apply("keepsake|crane"), "crane display");
        var loaded = new HomeStateStore(dir).Load().HomeLayout;
        Check(loaded.Left==0 && loaded.Right==30 && loaded.DisplaySpecies=="crane" && loaded.Presets.Count==3, "reload studio");
        Check(loaded.Presets["p1"].Left==-30 && loaded.Presets["p1"].Right==15 &&
              loaded.Presets["p1"].Slots["deskLeft"]=="lamp-warm" && loaded.Presets["p2"].ThemeKey=="bamboo-zen" &&
              loaded.Presets["p3"].Slots["rug"]=="future-rug" && loaded.Slots["extra"]=="future-item", "presets isolated, unknown items retained");
        string baseline = HomeStateStore.SerializeEnvelope(env);
        Check(!apply("apply|rainy-study||31,0,1") && !apply("apply|rainy-study||0,-5,1") &&
              !apply("apply|rainy-study||0,0,4") && !apply("keepsake|invalid-object"), "invalid settings rejected");
        store.AtomicWriteOverride = (f,b)=>false;
        Check(!apply("apply|rainy-study||0,0,1") && !apply("keepsake|fox") && HomeStateStore.SerializeEnvelope(env)==baseline, "failed studio write restores complete state");
        store.AtomicWriteOverride = null;
        Check(apply("reset") && env.HomeLayout.Left==0 && env.HomeLayout.Right==0 &&
              env.HomeLayout.Presets.Count==3 && env.HomeLayout.DisplaySpecies=="crane", "reset only active set");
        Check(apply("keepsake|none") && String.IsNullOrEmpty(env.HomeLayout.DisplaySpecies), "remove keepsake");
    }

    static void TestTreeMemory(string root)
    {
        var s = new SavedState();
        s.Work = new WorkRecords { Timeline = new WorkTimeline() };
        var book = s.EnsureProjectBook();
        string day = "2026-12-01", sid = Guid.NewGuid().ToString("N");
        long t = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc).Ticks, min = TimeSpan.TicksPerMinute;
        var a = new WorkSpan { Id = "spanAAA", Day = day, EndDay = day, Start = t, End = t + 20*min, TaskId = "taskAAAA" };
        var b = new WorkSpan { Id = "spanBBB", Day = day, EndDay = day, Start = a.End, End = a.End + 5*min, TaskId = "taskBBBB" };
        var tl = s.Work.Timeline;
        var overlaps = new Dictionary<string, WorkOverlap>();
        tl.Spans[a.Id] = a; tl.Spans[b.Id] = b;
        s.TreeRoundSession = sid;
        book.LinkSpan(a.Id, Guid.NewGuid().ToString("N"));
        book.LinkSpan(b.Id, sid);
        tl.Render(s.Work, overlaps);
        s.TreePin = TreeMemory.Pin(s.Work, 0);
        Check(s.TreePin != null && s.TreePin.Valid() && s.TreePin.Boundary == b.End, "T1 exact boundary");
        var data = AsDict(TreeMemory.Message(s, 5, 10, 0));
        var latest = AsDict(data["latest"]);
        Check((bool)latest["exactRound"] && (int)latest["firstIndex"] == 0 && (int)latest["count"] == 1 &&
            (int)latest["workMs"] == 300000, "T4 five minute completing round");
        Check(!Serialize(data).Contains(sid) && !Serialize(data).Contains("spanAAA") && !Serialize(data).Contains("taskBBBB"),
            "T6 no private identity in bridge");
        Check(TreeMemory.RefersTo(s, new TaskEntry { Id = a.TaskId }) &&
            !TreeMemory.RefersTo(s, new TaskEntry { Id = "unrelated" }), "T2 delete contributing task");
        var copy = LocalFiles.Parse<SavedState>(LocalFiles.Json(s));
        Check(copy.TreePin.Source == s.TreePin.Source && copy.TreeRoundSession == sid, "T1 persisted across restart");
        b.End += 50*min; b.Category = 2;
        tl.Render(s.Work, overlaps);
        var changed = AsDict(TreeMemory.Message(s, 5, 11, 0));
        Check((string)AsDict(changed["remembered"])["match"] == "exact" && (int)AsDict(changed["latest"])["count"] == 3,
            "T1 category edit and growing span preserve earlier tree");
        s.Work.Trees.Insert(0, new PlantedTree { Day="2026-11-30" });
        var reindexed = AsDict(AsDict(TreeMemory.Message(s, 5, 12, 0))["remembered"]);
        Check((int)reindexed["treeIndex"] == 1 && (string)reindexed["match"] == "exact", "T1 index shift");
        s.Work.Trees.Add(s.Work.Trees[1]);
        Check((string)AsDict(AsDict(TreeMemory.Message(s, 5, 13, 0))["remembered"])["match"] == "ambiguous", "T2 ambiguous boundary");
        s.Work.Trees.RemoveAt(s.Work.Trees.Count - 1);
        a.Id = "replacement";
        Check((int)AsDict(AsDict(TreeMemory.Message(s, 5, 13, 0))["remembered"])["treeIndex"] == -1, "T2 same time different origin");
        s.TreePin = TreeMemory.Pin(s.Work, 0);
        Check((string)AsDict(AsDict(TreeMemory.Message(s, 5, 14, 0))["remembered"])["match"] == "day", "T5 old day only");
        s.Work.Trees.RemoveAt(0);
        Check((string)AsDict(AsDict(TreeMemory.Message(s, 5, 14, 0))["remembered"])["match"] == "missing", "T2 deleted date");
        var zip = Path.Combine(root, "tree-mem.zip");
        DataTransfer.ExportPackage(zip, copy, new DiaryBook(), false, null, true);
        var exported = DataTransfer.InspectPackage(zip);
        Check(!exported.ValidatedStateJson.Contains("TreePin") && !exported.ValidatedStateJson.Contains("TreeRoundSession"), "T6 excluded in exports");
        s.Work.Trees.Clear();
        a.End = a.Start + 4 * min;
        tl.Spans.Remove(b.Id);
        book.LinkSpan(a.Id, sid);
        var shortRound = AsDict(AsDict(TreeMemory.Message(s, 5, 14, 4 * min))["latest"]);
        Check((int)shortRound["treeIndex"] == -1 && (int)shortRound["count"] == 0 && (int)shortRound["workMs"] == 240000 &&
            (int)shortRound["carryMs"] == 240000, "T5 sub-tree work counted");
        // 无工作文字的两个本机片段之间夹有另一台电脑的 25 分钟，索引并不连续。
        tl.Spans.Clear();
        for (int i = 0; i < 3; i++)
        {
            var item = new WorkSpan { Id = "onlyspan" + i, Day = day, EndDay = day,
                Start = t + i * 25 * min, End = t + (i + 1) * 25 * min };
            tl.Spans[item.Id] = item;
            if (i != 1) book.LinkSpan(item.Id, sid);
        }
        tl.Render(s.Work, overlaps);
        latest = AsDict(AsDict(TreeMemory.Message(s, 5, 15, 0))["latest"]);
        Check(Serialize(latest["treeIds"]) == "[0,2]" && (int)latest["count"] == 2 &&
            (int)latest["workMs"] == 3000000, "T5 anonymous session has exact non-contiguous tree IDs");
        var noNotes = TreeMemory.Pin(s.Work, 2);
        Check(noNotes.Boundary == t + 75 * min && noNotes.Valid(), "T5 no notebook required for precise pin");
        bool duplicate;
        book.CreateProject("ONLY_LOCAL_CANARY", 0, 0, out duplicate);
        book.Flags.HideProjectEntry = true;
        var hidden = new GroveBridge(2, 4, s.Work, book, TimeZoneInfo.Utc, day);
        Check(!hidden.CanFilter && !Serialize(hidden.BuildLabelsMessage(1)).Contains("ONLY_LOCAL_CANARY") &&
            Serialize(hidden.BuildMetaMessage()).Contains("\"canReplay\":true"), "T6 date replay without project labels");
        book.Flags.HideProjectEntry = false;
        var visible = new GroveBridge(2, 5, s.Work, book, TimeZoneInfo.Utc, day);
        Check(visible.CanFilter && Serialize(visible.BuildLabelsMessage(2)).Contains("ONLY_LOCAL_CANARY"), "T6 restore project labels");
        var late = new WorkSpan {Id = "late-spans", Day = "2026-12-02", EndDay = "2026-12-02", Start = t + TimeSpan.TicksPerDay, End = t + TimeSpan.TicksPerDay + 12*min};
        tl.Spans[late.Id] = late;
        s.TreePin = noNotes;
        tl.Render(s.Work, overlaps);
        Check((string)AsDict(AsDict(TreeMemory.Message(s, 5, 16, 12*min))["remembered"])["match"] == "exact", "T1 next day preserves pin");
    }

    static void TestStorageFailureBoundaries(string root)
    {
        string dir = Path.Combine(root, "store-failures");
        Directory.CreateDirectory(dir);
        var store = new HomeStateStore(dir);
        var home = store.Load();
        home.HomeLayout.ThemeKey = "rainy-study";
        home.EnsureCompanionPrefs().Nickname = "小小橘";
        home.EnsureReadingState().Prefs.MiniCursorCardKey = "a";
        home.EnsureLeisurePrefs().LastSafeSpot = "other";
        home.EnsureMilestones().Items.Add(new ProjectMilestone {
            Id = Guid.NewGuid().ToString("N"), Title = "纸签", DateKey = "2026-12-20", ProjectKey = ""
        });
        Check(store.Save(home), "synthetic extension setup");
        byte[] original = File.ReadAllBytes(store.FilePath);
        var locked = new HomeStateStore(dir);
        LocalExtensionEnvelope empty;
        using (var stream = File.Open(store.FilePath, FileMode.Open, FileAccess.Read, FileShare.None))
            empty = locked.Load();
        Check(!locked.WasRecoveredFromCorruption && !String.IsNullOrEmpty(locked.WriteBlockReason) &&
              !locked.Save(empty) && File.ReadAllBytes(store.FilePath).SequenceEqual(original),
              "transient read error protects source after unlocking until a new Load");
        bool refused = false;
        try { locked.ExportOptInJson(empty); }
        catch (InvalidDataException) { refused = true; }
        Check(refused && locked.Load().CompanionPrefs.Nickname == "小小橘" &&
              String.IsNullOrEmpty(locked.WriteBlockReason), "no blank export on failed read, reload recovers");

        LocalExtensionEnvelope next;
        string error;
        int writes = 0;
        bool committed = false;
        store.AtomicWriteOverride = delegate { writes++; return false; };
        Check(!store.ResetWithHistory(home, delegate { committed = true; return true; }, out next, out error)
            && !committed && writes == 1 && !String.IsNullOrEmpty(error) && next == home &&
            home.ProjectMilestones.Items.Count == 1 && home.CompanionPrefs.Nickname == "小小橘",
            "extension write failure stops main reset and leaves live modules untouched");
        store.AtomicWriteOverride = null;
        Check(!store.ResetWithHistory(home, delegate { return false; }, out next, out error)
            && File.ReadAllBytes(store.FilePath).SequenceEqual(original) && next == home,
            "main reset failure rolls back all extensions byte for byte");

        string state = Path.Combine(dir, "state.json"), diary = Path.Combine(dir, "three-lines.json");
        File.WriteAllText(state, "old-main", LocalFiles.Utf8);
        var preview = new BackupPreview { ValidatedStateJson = "new-main", HasDiary = true,
            ValidatedDiaryJson = "new-diary", ValidatedHomeJson = "{}" };
        bool failed = false;
        // 允许备份读取第三个文件，禁止替换，验证前两个文件全部回滚。
        using (var stream = File.Open(store.FilePath, FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            try { DataTransfer.ApplyPackage(preview, dir); }
            catch (IOException) { failed = true; }
        }
        Check(failed && File.ReadAllText(state) == "old-main" && !File.Exists(diary) &&
            File.ReadAllBytes(store.FilePath).SequenceEqual(original),
            "third-file failure restores existing state and removes only newly created diary");
        Check(store.ResetWithHistory(home, delegate { return true; }, out next, out error) &&
            next.CompanionPrefs.Nickname == "" && next.ProjectMilestones.Items.Count == 0 &&
            next.ReadingState.Prefs.MiniCursorCardKey == "" && next.LeisurePrefs.LastSafeSpot == LeisureCatalog.DefaultSafeSpot &&
            new HomeStateStore(dir).Load().HomeLayout.ThemeKey == "rainy-study",
            "complete personal reset preserves ordinary layout");

        string largeDir = Path.Combine(root, "oversize");
        Directory.CreateDirectory(largeDir);
        var largeStore = new HomeStateStore(largeDir);
        using (var file = File.Create(largeStore.FilePath)) file.SetLength(HomeStateStore.MaxFileBytes + 1);
        var protectedHome = largeStore.Load();
        Check(!largeStore.Save(protectedHome) && !largeStore.WasRecoveredFromCorruption &&
            new FileInfo(largeStore.FilePath).Length == HomeStateStore.MaxFileBytes + 1,
            "oversize input is protected instead of archived and overwritten");
        var largeDraft = next.Copy();
        largeDraft.CompanionPrefs.Nickname = new string('x', HomeStateStore.MaxFileBytes);
        Check(!store.Save(largeDraft) && store.LastError.Contains("8 MiB") &&
            new HomeStateStore(dir).Load().CompanionPrefs.Nickname == "",
            "oversize output cannot replace a readable file");
    }

    static void TestT03CoCultivationAndFiveTreeSandtable()
    {
        // T03-A: 20 分钟项目 A + 5 分钟项目 B -> 严格 1 棵共同树，全林无双计，原工时不变
        var book2 = new ProjectBook();
        bool dup;
        var projA = book2.CreateProject("项目A", 0, 0, out dup);
        var projB = book2.CreateProject("项目B", 1, 1, out dup);

        var rows2 = new List<SampleWorkRow>
        {
            new SampleWorkRow { Day = "2026-11-02", ProjectKey = projA.Id, Seconds = 1200, Species = 3, Category = 3 },
            new SampleWorkRow { Day = "2026-11-02", ProjectKey = projB.Id, Seconds = 300,  Species = 1, Category = 1 }
        };
        var proj2 = ProjectProjection.ComputeFromSampleWork(rows2);
        Check(proj2.ConservesTicks && proj2.Trees.Count == 1 && proj2.Trees[0].IsCoCultivated,
            "T03 20m A + 5m B yields 1 shared co-cultivated tree");

        int treesBefore = proj2.Trees.Count;
        long ticksBefore = proj2.GlobalTotalTicks;

        var sandAll = proj2.BuildSandtableProjection(book2, null, "2026-11-02");
        var sandA = proj2.BuildSandtableProjection(book2, projA.Id, "2026-11-02");
        var sandB = proj2.BuildSandtableProjection(book2, projB.Id, "2026-11-02");

        Check(proj2.Trees.Count == treesBefore && proj2.GlobalTotalTicks == ticksBefore,
            "T03 sandtable projection never mutates tree count or work ticks");
        Check(sandAll.TotalTrees == 1 && sandAll.ParticipatedTrees == 1 && sandAll.CoCultivatedTrees == 1 &&
              sandAll.TotalWorkSeconds == 1500 && sandAll.Buckets.Count == 1 && sandAll.Buckets[0].TreeCount == 1,
            "T03 all-projects sandtable deduplicates shared tree without double-counting");
        Check(sandA.ParticipatedTrees == 1 && sandA.CoCultivatedTrees == 1 && sandA.TotalWorkSeconds == 1200 &&
              sandA.CurrentWeekLabel == "本周参与 1 棵",
            "T03 project A sandtable reports 1 participated/co-cultivated tree and 20m");
        Check(sandB.ParticipatedTrees == 1 && sandB.CoCultivatedTrees == 1 && sandB.TotalWorkSeconds == 300 &&
              sandB.CurrentWeekLabel == "本周参与 1 棵",
            "T03 project B sandtable reports 1 participated/co-cultivated tree and 5m");

        // T03-B: 五树样例（117m A + 20m B = 5 棵余 12 分钟零树日）
        var rows5 = new List<SampleWorkRow>
        {
            new SampleWorkRow { Day = "2026-11-02", ProjectKey = projA.Id, Seconds = 1200, Species = 3, Category = 3 },
            new SampleWorkRow { Day = "2026-11-02", ProjectKey = projB.Id, Seconds = 300,  Species = 1, Category = 1 },
            new SampleWorkRow { Day = "2026-11-03", ProjectKey = projA.Id, Seconds = 1500, Species = 2, Category = 2 },
            new SampleWorkRow { Day = "2026-11-06", ProjectKey = projB.Id, Seconds = 900,  Species = 1, Category = 1 },
            new SampleWorkRow { Day = "2026-11-06", ProjectKey = projA.Id, Seconds = 600,  Species = 3, Category = 3 },
            new SampleWorkRow { Day = "2026-11-09", ProjectKey = projA.Id, Seconds = 3000, Species = 3, Category = 3 },
            new SampleWorkRow { Day = "2026-12-02", ProjectKey = projA.Id, Seconds = 720,  Species = 3, Category = 3 }
        };
        var proj5 = ProjectProjection.ComputeFromSampleWork(rows5);
        Check(proj5.ConservesTicks && proj5.Trees.Count == 5 && proj5.GlobalCarryTicks == 720L * TimeSpan.TicksPerSecond,
            "T03 117m A + 20m B yields 5 trees + 12m remainder");

        var sand5All = proj5.BuildSandtableProjection(book2, null, "2026-12-02");
        var sand5A = proj5.BuildSandtableProjection(book2, projA.Id, "2026-12-02");
        var sand5B = proj5.BuildSandtableProjection(book2, projB.Id, "2026-12-02");

        Check(sand5All.TotalTrees == 5 && sand5All.ParticipatedTrees == 5 && sand5All.CoCultivatedTrees == 2 &&
              sand5All.TotalWorkSeconds == 8220 && sand5All.CarrySeconds == 720,
            "T03 five-tree all-projects sandtable exact totals");
        Check(sand5A.ParticipatedTrees == 5 && sand5A.CoCultivatedTrees == 2 &&
              sand5A.TotalWorkSeconds == 7020 && sand5A.CarrySeconds == 720 &&
              sand5A.ZeroTreeDays.Count == 1 && sand5A.ZeroTreeDays[0].Day == "2026-12-02" &&
              sand5A.ZeroTreeDays[0].WorkMinutes == 12 && sand5A.ZeroTreeDays[0].WorkSeconds == 720,
            "T03 project A sandtable finds 12m zero-tree day 2026-12-02");
        Check(sand5B.ParticipatedTrees == 2 && sand5B.CoCultivatedTrees == 2 &&
              sand5B.TotalWorkSeconds == 1200 && sand5B.CarrySeconds == 0 && sand5B.ZeroTreeDays.Count == 0,
            "T03 project B sandtable exact 20m and 2 co-cultivated trees");
    }

    static void TestT04StorageUpgradeFutureSchemaCorruptionAndRollback(string root)
    {
        // T04-1: 旧档升级首次写入前创建 upgrade-backups/before-1.30 快照
        string upDir = Path.Combine(root, "t04-upgrade");
        Directory.CreateDirectory(upDir);
        string oldStateRaw = "{\"Version\":1,\"WorkflowVersion\":1,\"DraftTask\":\"v129旧档\"}";
        string oldDiaryRaw = "{\"Entries\":[],\"Prompts\":[]}";
        File.WriteAllText(Path.Combine(upDir, "state.json"), oldStateRaw, LocalFiles.Utf8);
        File.WriteAllText(Path.Combine(upDir, "three-lines.json"), oldDiaryRaw, LocalFiles.Utf8);

        var store = new HomeStateStore(upDir);
        var env = store.Load();
        Check(!File.Exists(store.FilePath) && !Directory.Exists(store.V130UpgradeSnapshot),
            "T04 loading clean pre-1.30 dir does not create files prematurely");
        Check(env.HomeLayout.ThemeKey == "morning-oak" && env.HomeLayout.Slots.Count == 6,
            "T04 default HomeLayout has morning-oak and 6 canonical slots");

        var layoutStore = new HomeLayoutStore(store, env);
        HomeLayoutMutationResult res;
        Check(layoutStore.ApplySingleSlot(1, 0, 1, "deskLeft", "vase-celadon", out res) && res.Ok,
            "T04 first home-state write succeeds");
        Check(Directory.Exists(store.V130UpgradeSnapshot) &&
              File.ReadAllText(Path.Combine(store.V130UpgradeSnapshot, "state.json"), LocalFiles.Utf8) == oldStateRaw &&
              File.ReadAllText(Path.Combine(store.V130UpgradeSnapshot, "three-lines.json"), LocalFiles.Utf8) == oldDiaryRaw,
            "T04 before-1.30 snapshot captures exact pre-upgrade state.json and three-lines.json");
        Check(File.ReadAllText(Path.Combine(upDir, "state.json"), LocalFiles.Utf8) == oldStateRaw,
            "T04 writing home-state.json never mutates state.json");

        // T04-2: 缺字段 + 未知物件键 + 预留模块（CompanionPrefs / ReadingState / LeisurePrefs）+ 未知未来扩展字段无损往返
        string partialDir = Path.Combine(root, "t04-partial");
        Directory.CreateDirectory(partialDir);
        string partialJson = "{" +
            "\"homeLayout\":{\"themeKey\":\"rainy-study\",\"slots\":{\"deskLeft\":\"lamp-brass-future\",\"rug\":\"rug-indigo\"}}," +
            "\"companionPrefs\":{\"schemaVersion\":1,\"enabled\":true,\"speciesKey\":\"orange-cat\",\"nickname\":\"橘子\",\"futurePetTrait\":\"sleepy\"}," +
            "\"readingState\":{\"schemaVersion\":1,\"enabled\":true,\"dailyLimit\":5,\"customCards\":[\"c1\"]}," +
            "\"leisurePrefs\":{\"schemaVersion\":1,\"reducedMotion\":true,\"preferredRouteKey\":\"lake-loop\"}," +
            "\"futureTopFlag\":\"PRESERVE_TOP_99\"" +
            "}";
        File.WriteAllText(Path.Combine(partialDir, HomeStateStore.FileName), partialJson, LocalFiles.Utf8);

        var partialStore = new HomeStateStore(partialDir);
        var partialEnv = partialStore.Load();
        Check(!partialStore.WasRecoveredFromCorruption && !partialEnv.IsFutureSchemaReadOnly,
            "T04 partial JSON with missing schemaVersion and missing slots loads cleanly");
        Check(partialEnv.HomeLayout.ThemeKey == "rainy-study" &&
              partialEnv.HomeLayout.Slots["deskLeft"] == "lamp-brass-future" &&
              partialEnv.HomeLayout.Slots["rug"] == "rug-indigo" &&
              partialEnv.HomeLayout.Slots["curtain"] == "curtain-linen",
            "T04 missing slots filled from theme defaults while unknown item key preserved");

        List<string> unknownSlots;
        var visual = partialEnv.HomeLayout.BuildVisualSlots(out unknownSlots);
        Check(visual["deskLeft"] == "lamp-warm" && unknownSlots.Contains("deskLeft") && visual["rug"] == "rug-indigo",
            "T04 unknown item key renders valid fallback in visualSlots and reports unknownSlots");

        // 修改另一槽位 deskRight，确认 deskLeft 未知物件键、预留模块与未来顶层字段均无损保留！
        var partialLayoutStore = new HomeLayoutStore(partialStore, partialEnv);
        Check(partialLayoutStore.ApplySingleSlot(2, 0, 1, "deskRight", "brushpot-bamboo", out res) && res.Ok,
            "T04 updating another slot succeeds");
        string roundtrippedRaw = File.ReadAllText(partialStore.FilePath, LocalFiles.Utf8);
        Check(roundtrippedRaw.Contains("lamp-brass-future") &&
              roundtrippedRaw.Contains("brushpot-bamboo") &&
              roundtrippedRaw.Contains("orange-cat") &&
              roundtrippedRaw.Contains("futurePetTrait") &&
              roundtrippedRaw.Contains("customCards") &&
              roundtrippedRaw.Contains("lake-loop") &&
              roundtrippedRaw.Contains("PRESERVE_TOP_99"),
            "T04 unknown item keys, reserved v1.31-v1.33 modules and unknown extension fields preserved losslessly");

        // T04-3: 高版本 Schema 只读保护（信封版本或任一子模块版本 > 1 均拒绝有损写回）
        string futDir = Path.Combine(root, "t04-future");
        Directory.CreateDirectory(futDir);
        string futRaw = "{\"schemaVersion\":2,\"revision\":5,\"homeLayout\":{\"schemaVersion\":1,\"roomKey\":\"cabin-study\",\"themeKey\":\"bamboo-zen\",\"slots\":{\"deskLeft\":\"vase-celadon\"}},\"futureBlock\":{\"x\":1}}";
        File.WriteAllText(Path.Combine(futDir, HomeStateStore.FileName), futRaw, LocalFiles.Utf8);
        var futStore = new HomeStateStore(futDir);
        var futEnv = futStore.Load();
        Check(futEnv.IsFutureSchemaReadOnly && !String.IsNullOrEmpty(futEnv.FutureSchemaDiagnostic()),
            "T04 envelope schemaVersion=2 triggers read-only protection");
        Check(!futStore.Save(futEnv), "T04 HomeStateStore.Save refuses future schema overwrite");
        var futLayoutStore = new HomeLayoutStore(futStore, futEnv);
        Check(!futLayoutStore.ApplySingleSlot(1, 0, 1, "rug", "rug-indigo", out res) &&
              !res.Ok && res.Code == "readonly-schema" && res.ReadOnly,
            "T04 HomeLayoutStore refuses write under future schema");
        var futMilestoneStore = new ProjectMilestoneStore(futStore, futEnv);
        ProjectMilestone dummyM; string mErr;
        Check(!futMilestoneStore.Add("", "2026-11-01", "应被拒", null, out dummyM, out mErr),
            "T04 ProjectMilestoneStore refuses write under future schema");
        Check(File.ReadAllText(futStore.FilePath, LocalFiles.Utf8) == futRaw &&
              futStore.ExportOptInJson(futEnv) == futRaw,
            "T04 disk bytes and opt-in export remain byte-exact for future schema");

        // 子模块高版本（例如 readingState.schemaVersion=2）同样触发只读保护
        string futSubDir = Path.Combine(root, "t04-future-sub");
        Directory.CreateDirectory(futSubDir);
        string futSubRaw = "{\"schemaVersion\":1,\"readingState\":{\"schemaVersion\":2,\"dailyLimit\":9}}";
        File.WriteAllText(Path.Combine(futSubDir, HomeStateStore.FileName), futSubRaw, LocalFiles.Utf8);
        var futSubStore = new HomeStateStore(futSubDir);
        var futSubEnv = futSubStore.Load();
        Check(futSubEnv.IsFutureSchemaReadOnly && !futSubStore.Save(futSubEnv),
            "T04 future reserved-module schemaVersion=2 also blocks lossy write-back");

        // T04-4: 写入失败回滚（内存修订号和槽位严格恢复）
        store.AtomicWriteOverride = delegate(string p, byte[] b) { return false; };
        int revBeforeFail = layoutStore.CurrentLayout.Revision;
        string rugBeforeFail = layoutStore.CurrentLayout.Slots["rug"];
        Check(!layoutStore.ApplySingleSlot(1, revBeforeFail, 2, "rug", "rug-indigo", out res) &&
              !res.Ok && res.Code == "write-failed",
            "T04 write failure returns write-failed ack");
        Check(layoutStore.CurrentLayout.Revision == revBeforeFail &&
              layoutStore.CurrentLayout.Slots["rug"] == rugBeforeFail,
            "T04 write failure rolls back in-memory layout and revision completely");
        store.AtomicWriteOverride = null;

        // T04-5: 损坏 JSON 归档与默认恢复
        string corruptDir = Path.Combine(root, "t04-corrupt");
        Directory.CreateDirectory(corruptDir);
        File.WriteAllText(Path.Combine(corruptDir, HomeStateStore.FileName), "{not valid json!!!", LocalFiles.Utf8);
        var corruptStore = new HomeStateStore(corruptDir);
        var recovered = corruptStore.Load();
        Check(corruptStore.WasRecoveredFromCorruption && !String.IsNullOrEmpty(corruptStore.LastError),
            "T04 corrupt JSON flags recovery and error message");
        Check(recovered.HomeLayout.ThemeKey == "morning-oak" && recovered.HomeLayout.Slots.Count == 6 &&
              Directory.GetFiles(corruptDir, "home-state.unreadable-*.json").Length == 1,
            "T04 corrupt JSON archives unreadable file and recovers default layout");

        // T04-6: 显式备份检验（TryInspectJson + ApplyOptInJson）对未来高版本无损导入与备份
        LocalExtensionEnvelope inspEnv; bool inspFut; string inspWarn, inspErr;
        Check(HomeStateStore.TryInspectJson(futRaw, out inspEnv, out inspFut, out inspWarn, out inspErr) &&
              inspFut && !String.IsNullOrEmpty(inspWarn) && String.IsNullOrEmpty(inspErr),
            "T04 TryInspectJson flags future schema with warning");
        Check(!HomeStateStore.TryInspectJson("{bad", out inspEnv, out inspFut, out inspWarn, out inspErr) &&
              !String.IsNullOrEmpty(inspErr),
            "T04 TryInspectJson rejects corrupt JSON");
        string applyDir = Path.Combine(root, "t04-apply");
        string applyBak = Path.Combine(root, "t04-apply-bak");
        Directory.CreateDirectory(applyDir);
        File.WriteAllText(Path.Combine(applyDir, HomeStateStore.FileName), "{\"schemaVersion\":1}", LocalFiles.Utf8);
        HomeStateStore.ApplyOptInJson(applyDir, futRaw, applyBak);
        Check(File.ReadAllText(Path.Combine(applyBak, HomeStateStore.FileName), LocalFiles.Utf8) == "{\"schemaVersion\":1}" &&
              File.ReadAllText(Path.Combine(applyDir, HomeStateStore.FileName), LocalFiles.Utf8) == futRaw,
            "T04 ApplyOptInJson backs up existing file and atomically restores exact future JSON");
    }

    static void TestT05PrivacyCanariesAcrossAllChannels(string root)
    {
        // T05: 唯一敏感金丝雀词埋入项目、里程碑、书房未知物件、宠物昵称、书院阅读与三行日志
        const string cProj = "CANARY_PROJ_ALPHA_901";
        const string cMile = "CANARY_MILE_DRAFT_902";
        const string cPet = "CANARY_PET_MIMI_903";
        const string cRead = "CANARY_READ_SUTRA_904";
        const string cDiaryPri = "CANARY_DIARY_PRI_905";
        const string cDiaryBest = "CANARY_DIARY_BEST_906";
        const string cHomeItem = "CANARY_HOME_ITEM_907";
        string[] allCanaries = { cProj, cMile, cPet, cRead, cDiaryPri, cDiaryBest, cHomeItem };

        var state = new SavedState();
        state.Notebook.Enabled = true;
        var book = state.EnsureProjectBook();
        bool dup;
        var proj = book.CreateProject(cProj, 2, 1, out dup);

        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, delegate { return awake; });
        work.SpanLinked += delegate(string sp, string s) { book.LinkSpan(sp, s); };
        var timer = new TimerEngine(work, state.Notebook);
        DateTime t = new DateTime(2026, 11, 22, 9, 0, 0, DateTimeKind.Utc);
        timer.StartCountdown(25 * 60000, "休息", t, "常规写作");
        book.BindSession(timer.WorkSessionId, proj.Id);
        book.LinkNote(state.Notebook.Active.Id, timer.WorkSessionId);
        awake += 25 * TimeSpan.TicksPerMinute;
        timer.Tick(t.AddMinutes(25));

        var diary = new DiaryBook();
        diary.Entries["2026-11-22"] = new DiaryEntry { Best = cDiaryBest, Improve = "改进项", Priority = cDiaryPri };

        string homeDir = Path.Combine(root, "t05-privacy");
        Directory.CreateDirectory(homeDir);
        string seedJson = "{" +
            "\"schemaVersion\":1," +
            "\"homeLayout\":{\"schemaVersion\":1,\"roomKey\":\"cabin-study\",\"themeKey\":\"rainy-study\",\"slots\":{\"deskLeft\":\"" + cHomeItem + "\"}}," +
            "\"companionPrefs\":{\"schemaVersion\":1,\"enabled\":true,\"speciesKey\":\"orange-cat\",\"nickname\":\"" + cPet + "\"}," +
            "\"readingState\":{\"schemaVersion\":1,\"enabled\":true,\"dailyLimit\":5,\"customCards\":[\"" + cRead + "\"]}," +
            "\"leisurePrefs\":{\"schemaVersion\":1,\"reducedMotion\":true,\"preferredRouteKey\":\"bamboo-loop\"}" +
            "}";
        File.WriteAllText(Path.Combine(homeDir, HomeStateStore.FileName), seedJson, LocalFiles.Utf8);
        var homeStore = new HomeStateStore(homeDir);
        var env = homeStore.Load();
        var mStore = new ProjectMilestoneStore(homeStore, env);
        ProjectMilestone added; string err;
        Check(mStore.Add(proj.Id, "2026-11-22", cMile, book, out added, out err), "T05 add canary milestone");
        Check(File.ReadAllText(homeStore.FilePath, LocalFiles.Utf8).Contains(cRead),
            "T05 persisted readingState canary stays local-only in home-state.json");

        // 1. 云同步（公开 + 私密）绝不泄露任何项目、里程碑、家园、宠物、阅读字段
        var cloudPublic = CloudData.Capture(state, diary, false);
        var cloudPrivate = CloudData.Capture(state, diary, true);
        Check(!HomePrivacyGuard.ContainsCloudLeak(cloudPublic, env, book, new[] { cProj, cMile, cPet, cRead, cHomeItem }),
            "T05 CloudData public capture leaks zero local extension/project canaries");
        Check(!HomePrivacyGuard.ContainsCloudLeak(cloudPrivate, env, book, new[] { cProj, cMile, cPet, cRead, cHomeItem }),
            "T05 CloudData private capture leaks zero local extension/project canaries");

        // 2. 默认 AI / MimoClient 提示词绝不泄露
        var facts = DigestFacts.Build(work, state.Notebook, new ReportPeriod(ReportKind.Day, t.Date), new DateTimeOffset(t.AddHours(2)), false);
        Check(!MimoClient.ContainsForbiddenProjectNames(facts.Text, book, false) &&
              !HomePrivacyGuard.ContainsAnyLeak(facts.Text, env, book, allCanaries),
            "T05 default DigestFacts/MimoClient payload leaks zero canaries");

        // 3. 默认 DataTransfer 迁移包（includeProjects=false）不含任何项目或扩展数据
        string defaultZip = Path.Combine(root, "t05-default.zip");
        DataTransfer.ExportPackage(defaultZip, state, diary, false, null, false);
        var insp = DataTransfer.InspectPackage(defaultZip);
        Check(!HomePrivacyGuard.ContainsAnyLeak(insp.ValidatedStateJson, env, book, new[] { cProj, cMile, cPet, cRead, cHomeItem }),
            "T05 default DataTransfer export leaks zero project/home/milestone/pet/reading canaries");

        // 4. StudyCard 只暴露 Priority 或 Plan 中一种，绝不暴露 Best/Improve 原文
        var lStore = new HomeLayoutStore(homeStore, env);
        var grove = new GroveBridge(1, 1, state.Work, book, TimeZoneInfo.Utc, "2026-11-22");
        var bridge = new HomeBridge(1, lStore, mStore, book, grove, false);
        var ctx = bridge.CaptureStudyContext(state, timer, diary, state.Notebook, "2026-11-22");
        Check(ctx.StudyCard.ClosedByDefault && ctx.StudyCard.Mode == "priority" &&
              ctx.StudyCard.Text.Contains(cDiaryPri) && !ctx.StudyCard.Text.Contains(cDiaryBest),
            "T05 StudyCard closed by default, shows ONLY Priority and never leaks Best/Improve");

        // 当 Priority 留空或已完成时，才回退显示未完成计划（且绝不同时显示两种）
        diary.Entries["2026-11-22"].PriorityStatus = 1; // 已完成
        state.Notebook.DraftPlan = "完成实验图表核对";
        var ctxPlan = bridge.CaptureStudyContext(state, timer, diary, state.Notebook, "2026-11-22");
        Check(ctxPlan.StudyCard.Mode == "plan" && ctxPlan.StudyCard.Text.Contains("完成实验图表核对") &&
              !ctxPlan.StudyCard.Text.Contains(cDiaryPri) && !ctxPlan.StudyCard.Text.Contains(cDiaryBest),
            "T05 StudyCard falls back to Unfinished Plan ONLY when Priority absent/done");

        // 5. 示例模式严格隔离（零真实用户词）
        var sampleBridge = HomeBridge.CreateSample(7, lStore, mStore);
        var sampleCtx = sampleBridge.CaptureStudyContext(state, timer, diary, state.Notebook, "2026-11-22");
        string sampleJson = Serialize(sampleBridge.BuildHomeStateMessage(sampleCtx, 1, 1));
        Check(!HomePrivacyGuard.ContainsAnyLeak(sampleJson, env, book, allCanaries),
            "T05 sample mode home-state leaks zero real user text");

        // 6. 拍照脱敏视图与撤权消息清除全部敏感文本；正常 home-state 绝不暴露项目 GUID
        string liveHomeJson = Serialize(bridge.BuildHomeStateMessage(ctx, 1));
        Check(!liveHomeJson.Contains(proj.Id) && !liveHomeJson.Contains(cPet) && !liveHomeJson.Contains(cRead) && !liveHomeJson.Contains(cDiaryBest),
            "T05 live home-state never exposes raw project GUID, companion nickname, reading cards or diary Best");
        string photoJson = Serialize(bridge.BuildPhotoSafeStateMessage(2));
        Check(!photoJson.Contains(cProj) && !photoJson.Contains(cMile) && !photoJson.Contains(cDiaryPri) && !photoJson.Contains(cDiaryBest),
            "T05 photo-safe view strips all project, milestone and diary text");
        string revokeJson = Serialize(bridge.BuildRevokeMessage("privacy"));
        Check(revokeJson.Contains("\"kind\":\"home-revoke\"") && revokeJson.Contains("\"clearMilestones\":true"),
            "T05 revoke message commands immediate frontend clear");

        // 7. 隐藏项目入口 + 无日志 + 无文字记录用户仍可顺畅使用书房
        book.Flags.HideProjectEntry = true;
        var hiddenCtx = bridge.CaptureStudyContext(state, timer, null, new TaskNotebook { Enabled = false }, "2026-11-22");
        string hiddenJson = Serialize(bridge.BuildHomeStateMessage(hiddenCtx, 3));
        Check(hiddenCtx.StudyCard.Mode == "empty" && hiddenJson.Contains("\"hideProjectEntry\":true") && !hiddenJson.Contains(cProj),
            "T05 hideProjectEntry hides project labels cleanly while keeping study usable");
        book.Flags.HideProjectEntry = false;
    }

    static void TestT12DecorateCommandsIdempotencyRollbackAndRestart(string root)
    {
        string dir = Path.Combine(root, "t12-decorate");
        var store = new HomeStateStore(dir);
        int writeCount = 0;
        bool failWrites = false;
        store.AtomicWriteOverride = delegate(string path, byte[] bytes)
        {
            writeCount++;
            if (failWrites) return false;
            LocalFiles.Atomic(path, bytes);
            return true;
        };

        var env = store.Load();
        var lStore = new HomeLayoutStore(store, env);
        var mStore = new ProjectMilestoneStore(store, env);
        var bridge = new HomeBridge(10, lStore, mStore, new ProjectBook(), null, false);
        var ctx = new StudyContextSnapshot { AsOfDay = "2026-11-22" };

        object resp; HomeHostAction act;

        // 1. 合法批量 apply（<= 240 字符）
        string fullApply = "home|10|0|101|apply|rainy-study|deskLeft=vase-celadon,deskRight=brushpot-bamboo,windowSill=tray-moss,wallFrame=frame-shanshui,rug=rug-indigo,curtain=blind-bamboo";
        Check(fullApply.Length <= HomeBridge.MaxCommandLength, "T12 full 6-slot apply command <= 240 chars");
        Check(bridge.TryHandleCommand(fullApply, ctx, out resp, out act) && resp != null && act == null,
            "T12 full apply handled");
        var d1 = AsDict(resp);
        Check((string)d1["kind"] == "home-ack" && (bool)d1["ok"] && (int)d1["rev"] == 1 && !(bool)d1["duplicate"] && writeCount == 1,
            "T12 full apply persists once and bumps rev to 1");

        // 2. 相同 (session, rev, seq) 重复投递 -> 幂等回放，绝不二次落盘！
        Check(bridge.TryHandleCommand(fullApply, ctx, out resp, out act) && resp != null, "T12 duplicate apply handled");
        var dDup = AsDict(resp);
        Check((bool)dDup["ok"] && (bool)dDup["duplicate"] && (int)dDup["rev"] == 1 && writeCount == 1,
            "T12 duplicate (session, rev, seq) is strictly idempotent with zero extra disk writes");

        // 3. 过期 rev 被拒绝并返回最新权威布局
        Check(bridge.TryHandleCommand("home|10|0|102|apply|bamboo-zen", ctx, out resp, out act) && resp != null, "T12 stale rev handled");
        var dStale = AsDict(resp);
        Check(!(bool)dStale["ok"] && (string)dStale["code"] == "stale-rev" && (int)dStale["rev"] == 1 && writeCount == 1,
            "T12 stale revision rejected without writing");

        // 4. 非法主题 / 非法槽位 / 非法物件 / 过期会话 / 超长命令均被拒绝
        Check(bridge.TryHandleCommand("home|10|1|103|apply|bad-theme", ctx, out resp, out act) && !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-theme",
            "T12 invalid theme rejected");
        Check(bridge.TryHandleCommand("home|10|1|104|slot|badSlot|lamp-warm", ctx, out resp, out act) && !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-slot",
            "T12 invalid slot rejected");
        Check(bridge.TryHandleCommand("home|10|1|105|slot|deskLeft|rug-linen", ctx, out resp, out act) && !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-item",
            "T12 mismatched slot item rejected");
        Check(bridge.TryHandleCommand("home|99|1|106|apply|bamboo-zen", ctx, out resp, out act) && resp == null,
            "T12 wrong session silently dropped");
        Check(!bridge.TryHandleCommand("home|10|1|107|" + new string('a', 240), ctx, out resp, out act) && resp == null,
            "T12 command > 240 chars rejected");

        // 5. 写入失败严格回滚并返回 write-failed（不造假成功）
        failWrites = true;
        Check(bridge.TryHandleCommand("home|10|1|108|apply|bamboo-zen|rug=rug-linen", ctx, out resp, out act) && resp != null,
            "T12 write failure handled");
        var dFail = AsDict(resp);
        Check(!(bool)dFail["ok"] && (string)dFail["code"] == "write-failed" && (int)dFail["rev"] == 1 &&
              lStore.CurrentLayout.ThemeKey == "rainy-study" && lStore.CurrentLayout.Slots["rug"] == "rug-indigo",
            "T12 write failure rolls back theme, slot and revision");
        failWrites = false;

        // 6. 恢复推荐组合并模拟重启重新加载
        Check(bridge.TryHandleCommand("home|10|1|109|reset|bamboo-zen", ctx, out resp, out act) && (bool)AsDict(resp)["ok"] && (int)AsDict(resp)["rev"] == 2,
            "T12 reset to bamboo-zen succeeds and bumps rev to 2");

        var reloaded = new HomeStateStore(dir).Load();
        Check(reloaded.HomeLayout.ThemeKey == "bamboo-zen" &&
              reloaded.HomeLayout.Revision == 2 &&
              reloaded.HomeLayout.Slots["deskLeft"] == "vase-celadon" &&
              reloaded.HomeLayout.Slots["curtain"] == "blind-bamboo",
            "T12 reset layout survives full restart reload");
    }

    static void TestT13SandtableMultiMonthZeroTreeAnonymousAndMilestones(string root)
    {
        var book = new ProjectBook();
        bool dup;
        var pMain = book.CreateProject("主课题", 0, 0, out dup);
        var pSide = book.CreateProject("合作课题", 1, 2, out dup);
        var pDel = book.CreateProject("待删课题", 2, 3, out dup);

        var records = new WorkRecords { Timeline = new WorkTimeline() };
        // 旧匿名汇总日（无任务明细 -> UnknownKey）
        records.Timeline.Legacy["2026-01-05"] = new LegacyWorkDay
        {
            Work = new[] { 25 * TimeSpan.TicksPerMinute, 0L, 0L, 0L },
            Trees = new List<PlantedTree> { new PlantedTree { Day = "2026-01-05", Category = 0, Species = 0 } }
        };

        // 跨 5 个月（>12 周）记录：2月、3月（含共同培育）、5月、6月（12 分钟零树日）
        int idSeq = 1;
        Action<string, string, int> addSpan = delegate(string day, string pid, int minutes)
        {
            DateTime d = DateTime.ParseExact(day, "yyyy-MM-dd", CultureInfo.InvariantCulture);
            DateTime st = DateTime.SpecifyKind(d.AddHours(8).AddMinutes(idSeq * 30), DateTimeKind.Utc);
            DateTime ed = st.AddMinutes(minutes);
            string spId = (idSeq++).ToString("D32", CultureInfo.InvariantCulture);
            string sessId = "sess-" + spId;
            records.Timeline.Spans[spId] = new WorkSpan
            {
                Id = spId, Day = day, EndDay = day, Start = st.Ticks, End = ed.Ticks, Category = 3, Species = 3
            };
            book.LinkSpan(spId, sessId);
            book.BindSession(sessId, pid);
        };

        addSpan("2026-02-10", pMain.Id, 25);
        addSpan("2026-03-04", pMain.Id, 20);
        addSpan("2026-03-04", pSide.Id, 5); // 共同培育树
        addSpan("2026-03-18", pMain.Id, 25);
        addSpan("2026-05-12", pMain.Id, 25);
        addSpan("2026-06-03", pMain.Id, 12); // 12 分钟零树日

        new WorkStatistics(records, TimeZoneInfo.Utc, delegate { return -1L; }).RebuildTimeline();
        var projection = ProjectProjection.Compute(records, book, TimeZoneInfo.Utc);
        Check(projection.ConservesTicks && projection.Trees.Count == 5, "T13 multi-month baseline has 5 exact trees");

        // 多月自动按月聚合（>12 周），含匿名旧树标记
        var sandMonth = projection.BuildSandtableProjection(book, null, "2026-06-03", "auto", null);
        Check(sandMonth.TotalWeeks > 12 && sandMonth.Grain == "month" && sandMonth.HasAnonymousOrLegacy,
            "T13 >12 weeks auto-selects month grain and detects legacy anonymous tree");
        Check(sandMonth.Buckets.Any(b => b.Key == "2026-01" && b.TreeCount == 1) &&
              sandMonth.Buckets.Any(b => b.Key == "2026-03" && b.TreeCount == 2 && b.CoCultivatedTrees == 1) &&
              sandMonth.ZeroTreeDays.Any(z => z.Day == "2026-06-03" && z.WorkMinutes == 12),
            "T13 monthly buckets + co-cultivation + 12m zero-tree day accurate");

        // 下钻 2026-03 到按周视图，且每棵树保留真实 TreeIndex
        var sandDrill = projection.BuildSandtableProjection(book, pMain.Id, "2026-06-03", "week", "2026-03");
        Check(sandDrill.Grain == "week" && sandDrill.DrillMonth == "2026-03" && sandDrill.Buckets.Count == 2,
            "T13 drill-down 2026-03 switches to week grain with 2 active weeks");
        foreach (var b in sandDrill.Buckets)
            foreach (var tr in b.Trees)
                Check(tr.TreeIndex >= 0 && tr.TreeIndex < projection.Trees.Count &&
                      projection.Trees[tr.TreeIndex].Day == tr.Day,
                    "T13 sandtable treeIndex points to exact real tree in forest");

        // 木质进度架：新增 -> 改名 -> 删除 -> 一步撤销 -> 项目改名实时解析 -> 归档可回看 -> 删除显示「来源已移除」
        string mDir = Path.Combine(root, "t13-milestones");
        var hStore = new HomeStateStore(mDir);
        var env = hStore.Load();
        var lStore = new HomeLayoutStore(hStore, env);
        var mStore = new ProjectMilestoneStore(hStore, env);
        var grove = new GroveBridge(3, 1, records, book, TimeZoneInfo.Utc, "2026-06-03");
        var bridge = new HomeBridge(3, lStore, mStore, book, grove, false);
        var ctx = new StudyContextSnapshot { AsOfDay = "2026-06-03" };

        int tokMain = grove.TokenForProject(pMain.Id);
        int tokDel = grove.TokenForProject(pDel.Id);
        object resp; HomeHostAction act;

        Check(bridge.TryHandleCommand("study|3|1|milestone-add|" + tokMain + "|2026-03-04|初稿完成", ctx, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && mStore.Count == 1,
            "T13 inline milestone-add persists using stable projectKey");
        string m1Id = env.ProjectMilestones.Items[0].Id;
        Check(env.ProjectMilestones.Items[0].ProjectKey == pMain.Id,
            "T13 milestone persists stable ProjectItem.Id, never page token");

        // 无内联标题时请求原生对话框
        Check(bridge.TryHandleCommand("study|3|2|milestone-add|" + tokDel + "|2026-05-12", ctx, out resp, out act) &&
              act != null && act.Kind == HomeHostActionKind.OpenMilestoneAddDialog && act.ProjectKey == pDel.Id,
            "T13 milestone-add without title triggers native dialog action");
        var add2Ack = AsDict(bridge.CommitNativeMilestoneAdd(2, pDel.Id, "2026-05-12", "送审前自查", ctx));
        Check((bool)add2Ack["ok"] && mStore.Count == 2, "T13 CommitNativeMilestoneAdd succeeds");

        // 改名 + 一步撤销；删除 + 一步撤销；写入失败回滚
        Check(bridge.TryHandleCommand("study|3|3|milestone-rename|" + m1Id + "|初稿返修", ctx, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && mStore.Find(m1Id).Title == "初稿返修",
            "T13 milestone-rename updates title");
        Check(bridge.TryHandleCommand("study|3|4|milestone-undo", ctx, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && mStore.Find(m1Id).Title == "初稿完成",
            "T13 milestone-undo reverts last rename cleanly");
        Check(bridge.TryHandleCommand("study|3|40|milestone-delete|" + m1Id, ctx, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && mStore.Count == 1 && mStore.Find(m1Id) == null,
            "T13 milestone-delete removes milestone");
        Check(bridge.TryHandleCommand("study|3|41|milestone-undo", ctx, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && mStore.Count == 2 && mStore.Find(m1Id) != null,
            "T13 milestone-undo restores deleted milestone cleanly");

        hStore.AtomicWriteOverride = delegate(string p, byte[] b) { return false; };
        Check(bridge.TryHandleCommand("study|3|42|milestone-rename|" + m1Id + "|写入失败标题", ctx, out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && mStore.Find(m1Id).Title == "初稿完成",
            "T13 milestone rename write failure rolls back in-memory title");
        hStore.AtomicWriteOverride = null;

        // 零树 12 分钟日（全林 0 棵树依然定位到 12 分钟零树日）
        var zeroRows = new List<SampleWorkRow>
        {
            new SampleWorkRow { Day = "2026-12-05", ProjectKey = pMain.Id, Seconds = 720, Species = 0, Category = 0 }
        };
        var zeroProj = ProjectProjection.ComputeFromSampleWork(zeroRows);
        var zeroSand = zeroProj.BuildSandtableProjection(book, pMain.Id, "2026-12-05");
        Check(zeroSand.TotalTrees == 0 && zeroSand.Buckets.Count == 1 &&
              zeroSand.ZeroTreeDays.Count == 1 && zeroSand.ZeroTreeDays[0].WorkMinutes == 12,
            "T13 zero-tree forest with 12m work still surfaces 12m zero-tree day");

        // 10,000 棵树规模沙盘聚合正确性与线性性能验证
        var bigRows = new List<SampleWorkRow>(10000);
        DateTime bigDay = new DateTime(2020, 1, 1);
        for (int i = 0; i < 10000; i++)
        {
            bigRows.Add(new SampleWorkRow
            {
                Day = LocalFiles.Day(bigDay.AddDays(i / 5)),
                ProjectKey = (i % 2 == 0) ? pMain.Id : pSide.Id,
                Seconds = 1500,
                Species = i % 4,
                Category = i % 4
            });
        }
        var bigProj = ProjectProjection.ComputeFromSampleWork(bigRows);
        var swPerf = System.Diagnostics.Stopwatch.StartNew();
        var bigSand = bigProj.BuildSandtableProjection(book, null, "2025-12-31", "auto", null);
        swPerf.Stop();
        Check(bigSand.TotalTrees == 10000 && bigSand.ParticipatedTrees == 10000 &&
              bigSand.Grain == "month" && bigSand.Buckets.Count >= 60 && swPerf.ElapsedMilliseconds < 2000,
            "T13 10,000-tree sandtable aggregates accurately in month grain (" + swPerf.ElapsedMilliseconds + "ms)");

        // 点击跳转节点返回日期与项目令牌
        Check(bridge.TryHandleCommand("study|3|5|milestone-jump|" + m1Id, ctx, out resp, out act) &&
              act != null && act.Kind == HomeHostActionKind.FocusDateOrTree && act.DateKey == "2026-03-04",
            "T13 milestone-jump resolves exact dateKey");

        // 项目改名 -> 实时显示新名称；归档 -> 仍可查看；删除 -> 显示「来源已移除」
        bool rDup;
        book.RenameProject(pMain.Id, "主课题-改名版", out rDup);
        book.SetArchived(pMain.Id, true);
        book.Projects.RemoveAll(delegate(ProjectItem x) { return x.Id == pDel.Id; });
        var resolved = mStore.ResolveAll(book, delegate(string pid) { return grove.TokenForProject(pid); });
        var rmMain = resolved.First(r => r.Id == m1Id);
        var rmDel = resolved.First(r => r.Id != m1Id);
        Check(rmMain.ProjectName == "主课题-改名版" && rmMain.ProjectState == "archived",
            "T13 renamed and archived project resolves live name and remains viewable");
        Check(rmDel.ProjectName == ProjectMilestoneStore.DeletedProjectLabel && rmDel.ProjectState == "deleted" && rmDel.ProjectToken == -1,
            "T13 deleted project resolves to '来源已移除' without resurrecting deleted name");
    }

    static void TestT14PausedWorkVsPresetAndExplicitNoneRestart(string root)
    {
        // T14: A 项目剩 8 分钟时提前休息，书桌另预填 B 项目 45 分钟，重启后分别验证「继续原轮(A 剩 8m)」与「新开预设(B 45m)」，以及显式无项目！
        string dir = Path.Combine(root, "t14-restart");
        var stateStore = new StateStore(dir);
        var state = new SavedState();
        var book = state.EnsureProjectBook();
        bool dup;
        var projA = book.CreateProject("项目A-写作", 0, 0, out dup);
        var projB = book.CreateProject("项目B-实验", 1, 1, out dup);

        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, delegate { return awake; });
        var engine = new TimerEngine(work, state.Notebook);
        DateTime t0 = new DateTime(2026, 12, 1, 9, 0, 0, DateTimeKind.Utc);

        // 开始 A 项目 25 分钟，工作 17 分钟后（剩 8 分钟）提前进入 5 分钟休息
        engine.StartCountdown(25 * 60000.0, "喝水", t0, "写初稿");
        string sessionA = engine.WorkSessionId;
        book.BindSession(sessionA, projA.Id);
        awake += 17 * TimeSpan.TicksPerMinute;
        Check(engine.BeginImmediateBreak(5 * 60000.0, "休息 5 分钟", t0.AddMinutes(17)),
            "T14 enter immediate break with 8m remaining on project A");

        // 书桌设置下一项预设：项目 B、45 分钟
        state.NextWork = new NextWorkDraft
        {
            Category = 3,
            Name = "跑对照实验",
            Duration = "00:45:00",
            ProjectChoice = ProjectChoice.ForProject(projB.Id, true)
        };
        state.Timer = engine.Snapshot();
        Check(stateStore.Save(state), "T14 save state before simulated restart");

        // 模拟重启加载
        var reloaded = stateStore.Load();
        var reBook = reloaded.EnsureProjectBook();
        var reWork = new WorkStatistics(reloaded.Work, TimeZoneInfo.Utc, delegate { return awake; });
        var reEngine = new TimerEngine(reWork, reloaded.Notebook);
        reEngine.Restore(reloaded.Timer);

        var hStore = new HomeStateStore(dir);
        var env = hStore.Load();
        var grove = new GroveBridge(1, 1, reloaded.Work, reBook, TimeZoneInfo.Utc, "2026-12-01");
        var bridge = new HomeBridge(1, new HomeLayoutStore(hStore, env), new ProjectMilestoneStore(hStore, env), reBook, grove, false);

        var ctx = bridge.CaptureStudyContext(reloaded, reEngine, null, reloaded.Notebook, "2026-12-01");
        Check(ctx.ActivePreset.HasPausedWork && ctx.ActivePreset.PausedRemainingSec == 480 &&
              ctx.ActivePreset.PausedProjectName == "项目A-写作",
            "T14 after restart study context preserves paused project A with 8m (480s) remaining");
        Check(ctx.ActivePreset.HasPreset && ctx.ActivePreset.ProjectName == "项目B-实验" &&
              ctx.ActivePreset.DurationSec == 2700 && ctx.ActivePreset.NeedsReplaceConfirm,
            "T14 after restart study context preserves desktop preset B 45m (2700s) and replace-confirm flag");

        // 验证 study|1|1|open-preset 触发原生编辑器动作
        object resp; HomeHostAction act;
        Check(bridge.TryHandleCommand("study|1|1|open-preset", ctx, out resp, out act) &&
              act != null && act.Kind == HomeHostActionKind.OpenPresetEditor,
            "T14 open-preset delegates to native RestWorkEditor");

        // 分支 1：选择「继续原工作」 -> 严格恢复项目 A 剩余 8 分钟且保留 NextWork 预设 B
        var resumeEngine = new TimerEngine(reWork, reloaded.Notebook);
        resumeEngine.Restore(reloaded.Timer);
        DateTime tResume = t0.AddMinutes(20);
        Check(resumeEngine.ResumeInterruptedWork(tResume), "T14 resume interrupted work succeeds");
        Check(Math.Abs(resumeEngine.Remaining(tResume) - 8 * 60000.0) < 10.0 &&
              reBook.ProjectIdForSession(resumeEngine.WorkSessionId) == projA.Id &&
              reloaded.NextWork != null && reloaded.NextWork.ProjectChoice.ProjectId == projB.Id,
            "T14 continuing paused work resumes A with exact 8m remaining without erasing preset B");

        // 分支 2：选择「开始新预设」 -> 解析为项目 B 且时长为 45 分钟
        string resolvedB = reBook.ResolveStartProject(reloaded.NextWork.ProjectChoice, null, false, "2026-12-01");
        Check(resolvedB == projB.Id && reloaded.NextWork.Duration == "00:45:00",
            "T14 starting new round resolves preset B and 45m duration");

        // 分支 3：显式无项目（ExplicitNone）即便存在默认项目 A，重启后仍解析为空项目
        reBook.SetDefaultProject(projA.Id, 7, "2026-12-01");
        reloaded.NextWork = new NextWorkDraft
        {
            Category = 0,
            Name = "杂项整理",
            Duration = "00:25:00",
            ProjectChoice = ProjectChoice.ExplicitNone(true)
        };
        Check(stateStore.Save(reloaded), "T14 save explicit-none preset");
        var reloadedNone = stateStore.Load();
        var noneBook = reloadedNone.EnsureProjectBook();
        Check(noneBook.ActiveDefaultProjectId("2026-12-01") == projA.Id &&
              noneBook.ResolveStartProject(reloadedNone.NextWork.ProjectChoice, null, false, "2026-12-01") == "",
            "T14 explicit no-project survives restart and overrides active default project A");
        var ctxNone = bridge.CaptureStudyContext(reloadedNone, reEngine, null, reloadedNone.Notebook, "2026-12-01");
        Check(ctxNone.ActivePreset.ExplicitNone && ctxNone.ActivePreset.ProjectToken == 0,
            "T14 study context reflects explicit no-project cleanly");
    }
}
