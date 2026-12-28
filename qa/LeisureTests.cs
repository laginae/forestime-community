// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Web.Script.Serialization;
using Forestime;

static class LeisureTests
{
    static int passed;
    static readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };

    static void Check(bool ok, string reason)
    {
        if (!ok) throw new Exception("LeisureTests FAIL: " + reason);
        passed++;
    }

    static string Serialize(object obj) { return json.Serialize(obj); }

    static Dictionary<string, object> AsDict(object obj)
    {
        return (Dictionary<string, object>)json.DeserializeObject(Serialize(obj));
    }

    static long AsLong(object val)
    {
        if (val is long) return (long)val;
        if (val is int) return (int)val;
        return Convert.ToInt64(val);
    }

    public static int Run(string output)
    {
        passed = 0;
        string root = Path.Combine(output, "leisure-v133-" + Guid.NewGuid().ToString("N").Substring(0, 8));
        Directory.CreateDirectory(root);

        TestT04BackwardCompatDefaultsAndLegacyMigration(root);
        TestT27UnknownAndCorruptLastSafeSpotRecovery(root);
        TestT04FutureSchemaReadOnlyGuard(root);
        TestT04BeforeV133UpgradeBackupAndAtomicWriteRollback(root);
        TestT31CommandsIdempotencyConcurrencyAndReset(root);
        TestT26FieldGuideDedupeAllowlistsCapAndZeroWorkImpact(root);
        TestT33RollbackDisabledToggleAndClearPersonalData(root);
        TestT05SampleModePhotoMaskRevokeAndPrivacyCanaries(root);

        return passed;
    }

    static void TestT04BackwardCompatDefaultsAndLegacyMigration(string root)
    {
        // 1. 纯 v1.30-v1.32 存档（含 HomeLayout、Milestones、CompanionPrefs、ReadingState，无 leisurePrefs）
        string dir = Path.Combine(root, "t04-compat-v132");
        Directory.CreateDirectory(dir);
        string v132Json = "{" +
            "\"schemaVersion\":1,\"revision\":11," +
            "\"homeLayout\":{\"schemaVersion\":1,\"roomKey\":\"cabin-study\",\"themeKey\":\"bamboo-zen\",\"revision\":2,\"slots\":{\"deskLeft\":\"vase-celadon\"}}," +
            "\"projectMilestones\":{\"schemaVersion\":1,\"revision\":1,\"items\":[{\"id\":\"m1\",\"projectKey\":\"\",\"dateKey\":\"2026-12-10\",\"title\":\"v1.30节点\",\"createdUtcTicks\":100}]}," +
            "\"companionPrefs\":{\"schemaVersion\":1,\"enabled\":true,\"speciesKey\":\"orange-cat\",\"nickname\":\"老橘\",\"appearance\":\"winter-scarf\",\"mode\":\"follow\",\"wildlifeMode\":\"reduced\",\"soundEnabled\":true,\"revision\":3}," +
            "\"readingState\":{\"schemaVersion\":1,\"revision\":4,\"prefs\":{\"shanshuiStyleEnabled\":true,\"dailyCap\":7,\"dailyLimitEnabled\":true}}" +
            "}";
        File.WriteAllText(Path.Combine(dir, HomeStateStore.FileName), v132Json, LocalFiles.Utf8);

        var store = new HomeStateStore(dir);
        var env = store.Load();
        Check(!env.IsFutureSchemaReadOnly &&
              env.HomeLayout.ThemeKey == "bamboo-zen" &&
              env.HomeLayout.Slots["deskLeft"] == "vase-celadon" &&
              env.ProjectMilestones.Items.Count == 1 &&
              env.CompanionPrefs.Nickname == "老橘" &&
              env.ReadingState.Prefs.DailyCap == 7,
            "T04 v1.30-v1.32 HomeLayout, Milestones, CompanionPrefs, and ReadingState load 100% intact under v1.33");

        var lStore = new LeisurePrefsStore(store, env, delegate { return "2026-12-26"; });
        var p = lStore.CurrentPrefs;
        Check(p.SchemaVersion == 1 &&
              p.Enabled &&
              !p.ReducedMotion &&
              !p.AutoCruiseDefault &&
              p.PreferredBoatRoute == "shore-loop" &&
              p.PreferredBikeRoute == "cabin-bamboo-lake" &&
              p.AnglingMode == "watch" &&
              p.SoundEnabled &&
              p.SoundEffective &&
              p.LastSafeSpot == "cabin-porch" &&
              !p.SafeSpotRecovered &&
              p.FieldGuide.Count == 0 &&
              p.Revision == 0,
            "T04 default LeisurePrefs match frozen v1.33 contract");

        // 2. 显式 false（enabled=false, soundEnabled=false）与非默认选项往返不被 [OnDeserializing] 覆盖回 true
        LeisureMutationResult res;
        Check(lStore.UpdatePrefs(1, 0, 1, false, true, true, false, "cast", "free", "free", out res) && res.Ok,
            "T04 explicit false enabled/soundEnabled and true reducedMotion/autoCruiseDefault save");
        var reloaded = new HomeStateStore(dir).Load();
        Check(reloaded.LeisurePrefs != null &&
              !reloaded.LeisurePrefs.Enabled &&
              reloaded.LeisurePrefs.ReducedMotion &&
              reloaded.LeisurePrefs.AutoCruiseDefault &&
              !reloaded.LeisurePrefs.SoundEnabled &&
              !reloaded.LeisurePrefs.SoundEffective &&
              reloaded.LeisurePrefs.AnglingMode == "cast" &&
              reloaded.LeisurePrefs.PreferredBoatRoute == "free" &&
              reloaded.LeisurePrefs.PreferredBikeRoute == "free" &&
              reloaded.HomeLayout.ThemeKey == "bamboo-zen" &&
              reloaded.ProjectMilestones.Items.Count == 1 &&
              reloaded.CompanionPrefs.Nickname == "老橘" &&
              reloaded.ReadingState.Prefs.DailyCap == 7,
            "T04 explicit false toggles roundtrip cleanly without disturbing v1.30-v1.32 modules");

        // 3. v1.30-v1.32 占位 leisurePrefs（preferredRouteKey="free"）迁移 + 未知扩展字段无损往返
        string legDir = Path.Combine(root, "t04-compat-legacy");
        Directory.CreateDirectory(legDir);
        string legJson = "{\"schemaVersion\":1,\"leisurePrefs\":{\"schemaVersion\":1,\"reducedMotion\":true,\"preferredRouteKey\":\"free\",\"futurePaddleGrip\":\"cedar-v2\"}}";
        File.WriteAllText(Path.Combine(legDir, HomeStateStore.FileName), legJson, LocalFiles.Utf8);
        var legStore = new HomeStateStore(legDir);
        var legEnv = legStore.Load();
        Check(legEnv.LeisurePrefs.Enabled &&
              legEnv.LeisurePrefs.SoundEnabled &&
              legEnv.LeisurePrefs.ReducedMotion &&
              legEnv.LeisurePrefs.PreferredBoatRoute == "free" &&
              legEnv.LeisurePrefs.PreferredBikeRoute == "free" &&
              legEnv.LeisurePrefs.LastSafeSpot == "cabin-porch" &&
              !legEnv.LeisurePrefs.SafeSpotRecovered,
            "T04 legacy placeholder preferredRouteKey=free migrates cleanly with default enabled/soundEnabled=true");

        var legLStore = new LeisurePrefsStore(legStore, legEnv, delegate { return "2026-12-26"; });
        Check(legLStore.UpdatePrefs(2, 0, 1, true, false, false, true, "watch", "shore-loop", "cabin-bamboo-lake", out res) && res.Ok,
            "T04 updating canonical routes after legacy migration succeeds");
        string legSaved = File.ReadAllText(legStore.FilePath, LocalFiles.Utf8);
        Check(legSaved.Contains("cedar-v2") &&
              legSaved.Contains("\"preferredBoatRoute\":\"shore-loop\"") &&
              legSaved.Contains("\"preferredBikeRoute\":\"cabin-bamboo-lake\""),
            "T04 migrated legacy prefs preserve future extension field and persist canonical v1.33 routes");

        var legReloaded = new HomeStateStore(legDir).Load();
        Check(legReloaded.LeisurePrefs.PreferredBoatRoute == "shore-loop" &&
              legReloaded.LeisurePrefs.PreferredBikeRoute == "cabin-bamboo-lake" &&
              !legReloaded.LeisurePrefs.ReducedMotion,
            "T04 canonical v1.33 routes are not overwritten by legacy preferredRouteKey on reload");

        // 4. 占位 preferredRouteKey="lake-loop"（非当前白名单路线）安全回落默认路线且保留原键
        string legUnknownDir = Path.Combine(root, "t04-compat-legacy-unknown");
        Directory.CreateDirectory(legUnknownDir);
        string legUnknownJson = "{\"schemaVersion\":1,\"leisurePrefs\":{\"schemaVersion\":1,\"reducedMotion\":true,\"preferredRouteKey\":\"lake-loop\"}}";
        File.WriteAllText(Path.Combine(legUnknownDir, HomeStateStore.FileName), legUnknownJson, LocalFiles.Utf8);
        var legUnknownEnv = new HomeStateStore(legUnknownDir).Load();
        Check(legUnknownEnv.LeisurePrefs.PreferredBoatRoute == "shore-loop" &&
              legUnknownEnv.LeisurePrefs.PreferredBikeRoute == "cabin-bamboo-lake" &&
              legUnknownEnv.LeisurePrefs.PreferredRouteKey == "lake-loop",
            "T04 unknown legacy preferredRouteKey falls back to default routes while preserving raw key");
    }

    static void TestT27UnknownAndCorruptLastSafeSpotRecovery(string root)
    {
        string[] badSpots =
        {
            "future-island-dock",
            "x:999,y:-50,z:12",
            "../underwater<script>",
            "",
            "   "
        };

        for (int i = 0; i < badSpots.Length; i++)
        {
            string dir = Path.Combine(root, "t27-bad-spot-" + i);
            Directory.CreateDirectory(dir);
            string escaped = json.Serialize(badSpots[i]);
            string raw = "{\"schemaVersion\":1,\"leisurePrefs\":{\"schemaVersion\":1,\"enabled\":true,\"lastSafeSpot\":" + escaped + ",\"revision\":2}}";
            File.WriteAllText(Path.Combine(dir, HomeStateStore.FileName), raw, LocalFiles.Utf8);

            var store = new HomeStateStore(dir);
            var env = store.Load();
            var lStore = new LeisurePrefsStore(store, env, delegate { return "2026-12-26"; });
            var bridge = new LeisureBridge(3, lStore, false);

            Check(lStore.CurrentPrefs.LastSafeSpot == "cabin-porch" && lStore.CurrentPrefs.SafeSpotRecovered,
                "T27 invalid/corrupt lastSafeSpot[" + i + "] recovers cleanly to cabin-porch and flags SafeSpotRecovered");

            var stateDict = AsDict(bridge.BuildLeisureStateMessage(1));
            var prefsDict = (Dictionary<string, object>)stateDict["prefs"];
            Check((string)prefsDict["lastSafeSpot"] == "cabin-porch" && (bool)prefsDict["safeSpotRecovered"],
                "T27 leisure-state exposes recovered cabin-porch and safeSpotRecovered=true for spot[" + i + "]");
        }

        // 验证 4 个合法安全落脚点均可正常记录、持久化，并清除 safeSpotRecovered 标志
        string okDir = Path.Combine(root, "t27-valid-spots");
        Directory.CreateDirectory(okDir);
        File.WriteAllText(Path.Combine(okDir, HomeStateStore.FileName),
            "{\"schemaVersion\":1,\"leisurePrefs\":{\"schemaVersion\":1,\"lastSafeSpot\":\"cliff-void-99\"}}", LocalFiles.Utf8);
        var okStore = new HomeStateStore(okDir);
        int writes = 0;
        okStore.AtomicWriteOverride = delegate(string path, byte[] bytes)
        {
            writes++;
            LocalFiles.Atomic(path, bytes);
            return true;
        };
        var okEnv = okStore.Load();
        var okLStore = new LeisurePrefsStore(okStore, okEnv, delegate { return "2026-12-26"; });
        var okBridge = new LeisureBridge(8, okLStore, false);
        Check(okLStore.CurrentPrefs.SafeSpotRecovered && okLStore.CurrentPrefs.LastSafeSpot == "cabin-porch",
            "T27 corrupt cliff-void-99 initially recovered to cabin-porch");

        object resp; LeisureHostAction act;
        // 拒绝非法 spot 命令（0 磁盘写入）
        Check(okBridge.TryHandleCommand("leisure|8|0|1|safe|underwater-reef", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-safe-spot" &&
              act == null && writes == 0,
            "T27 safe command rejects unknown underwater spot without disk write");
        Check(okBridge.TryHandleCommand("leisure|8|0|2|safe|cabin-porch|extra", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-safe-spot" && writes == 0,
            "T27 safe command rejects malformed segment count");

        // 依次记录所有 4 个允许的安全点
        string[] validSpots = { "cove-dock", "angling-pier", "bike-stand", "cabin-porch" };
        for (int i = 0; i < validSpots.Length; i++)
        {
            long rev = okLStore.CurrentPrefs.Revision;
            Check(okBridge.TryHandleCommand("leisure|8|" + rev + "|" + (10 + i) + "|safe|" + validSpots[i], out resp, out act) &&
                  (bool)AsDict(resp)["ok"] && !(bool)AsDict(resp)["duplicate"] &&
                  act != null && act.Kind == LeisureHostActionKind.SafeSpotChanged && act.LastSafeSpot == validSpots[i] &&
                  okLStore.CurrentPrefs.LastSafeSpot == validSpots[i] &&
                  !okLStore.CurrentPrefs.SafeSpotRecovered,
                "T27 allowlisted safe spot " + validSpots[i] + " persists cleanly and clears SafeSpotRecovered");
        }
        Check(writes == 4, "T27 4 distinct safe-spot transitions perform exactly 4 writes");

        // 重复记录当前已激活的 cabin-porch -> 幂等无写入
        Check(okBridge.TryHandleCommand("leisure|8|4|20|safe|cabin-porch", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["duplicate"] && act == null && writes == 4,
            "T27 re-recording unchanged safe spot is idempotent with 0 extra disk writes");
    }

    static void TestT04FutureSchemaReadOnlyGuard(string root)
    {
        string dir = Path.Combine(root, "t04-future-leisure");
        Directory.CreateDirectory(dir);
        string futRaw = "{\"schemaVersion\":1,\"leisurePrefs\":{\"schemaVersion\":2,\"enabled\":true,\"lastSafeSpot\":\"sky-dock-v2\",\"futureKayak\":\"maple-9\"}}";
        File.WriteAllText(Path.Combine(dir, HomeStateStore.FileName), futRaw, LocalFiles.Utf8);

        var store = new HomeStateStore(dir);
        var env = store.Load();
        Check(env.IsFutureSchemaReadOnly && env.FutureSchemaDiagnostic().IndexOf("LeisurePrefs Schema 2", StringComparison.Ordinal) >= 0,
            "T04 leisurePrefs.schemaVersion=2 activates envelope-wide read-only guard");
        Check(!store.Save(env), "T04 HomeStateStore.Save refuses lossy write-back for future leisurePrefs schema");

        var lStore = new LeisurePrefsStore(store, env, delegate { return "2026-12-26"; });
        var bridge = new LeisureBridge(4, lStore, false);

        var stateDict = AsDict(bridge.BuildLeisureStateMessage(1));
        var prefsDict = (Dictionary<string, object>)stateDict["prefs"];
        Check((bool)stateDict["readOnly"] &&
              !String.IsNullOrEmpty((string)stateDict["readOnlyReason"]) &&
              (string)prefsDict["lastSafeSpot"] == "cabin-porch" &&
              (bool)prefsDict["safeSpotRecovered"],
            "T04 future leisurePrefs state exposes readOnly=true and safe cabin-porch fallback");

        object resp; LeisureHostAction act;
        Check(bridge.TryHandleCommand("leisure|4|0|2|prefs|1|1|0|1|watch|shore-loop|cabin-bamboo-lake", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["readOnly"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "T04 prefs refused under future leisurePrefs schema");
        Check(bridge.TryHandleCommand("leisure|4|0|3|guide|boat|boat.reed-loop|cove|spring", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "T04 guide refused under future leisurePrefs schema");
        Check(bridge.TryHandleCommand("leisure|4|0|4|safe|cove-dock", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "T04 safe refused under future leisurePrefs schema");
        Check(bridge.TryHandleCommand("leisure|4|0|5|reset", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "T04 reset refused under future leisurePrefs schema");
        Check(!(bool)AsDict(bridge.CommitNativeEnabled(6, false))["ok"] &&
              (string)AsDict(bridge.CommitNativeEnabled(6, false))["code"] == "readonly-schema",
            "T04 CommitNativeEnabled refused under future leisurePrefs schema");
        Check(!(bool)AsDict(bridge.CommitNativeReducedMotion(7, true))["ok"] &&
              (string)AsDict(bridge.CommitNativeReducedMotion(7, true))["code"] == "readonly-schema",
            "T04 CommitNativeReducedMotion refused under future leisurePrefs schema");

        string clearErr;
        Check(!lStore.ClearPersonalData(out clearErr), "T04 ClearPersonalData refused under future leisurePrefs schema");
        Check(File.ReadAllText(store.FilePath, LocalFiles.Utf8) == futRaw &&
              store.ExportOptInJson(env) == futRaw,
            "T04 future leisurePrefs disk bytes and opt-in export remain 100% byte-identical");
    }

    static void TestT04BeforeV133UpgradeBackupAndAtomicWriteRollback(string root)
    {
        string dir = Path.Combine(root, "t04-upgrade-v133");
        Directory.CreateDirectory(dir);
        string oldState = "{\"Version\":1,\"DraftTask\":\"v132专注\"}";
        string oldDiary = "{\"Entries\":{}}";
        string oldHome = "{" +
            "\"schemaVersion\":1,\"revision\":12," +
            "\"homeLayout\":{\"schemaVersion\":1,\"roomKey\":\"cabin-study\",\"themeKey\":\"rainy-study\",\"revision\":3,\"slots\":{\"deskLeft\":\"lamp-warm\"}}," +
            "\"companionPrefs\":{\"schemaVersion\":1,\"enabled\":true,\"speciesKey\":\"orange-cat\",\"nickname\":\"小橘\",\"revision\":2}," +
            "\"readingState\":{\"schemaVersion\":1,\"revision\":1}" +
            "}";
        File.WriteAllText(Path.Combine(dir, "state.json"), oldState, LocalFiles.Utf8);
        File.WriteAllText(Path.Combine(dir, "three-lines.json"), oldDiary, LocalFiles.Utf8);
        File.WriteAllText(Path.Combine(dir, HomeStateStore.FileName), oldHome, LocalFiles.Utf8);

        var store = new HomeStateStore(dir);
        var env = store.Load();
        Check(!Directory.Exists(store.V133UpgradeSnapshot),
            "T04 loading pre-1.33 directory does not create before-1.33 backup prematurely");

        var lStore = new LeisurePrefsStore(store, env, delegate { return "2026-12-26"; });
        LeisureMutationResult res;
        Check(lStore.UpdatePrefs(1, 0, 1, true, true, true, true, "cast", "free", "free", out res) && res.Ok,
            "T04 first v1.33 leisure write succeeds");
        Check(Directory.Exists(store.V133UpgradeSnapshot) &&
              File.ReadAllText(Path.Combine(store.V133UpgradeSnapshot, HomeStateStore.FileName), LocalFiles.Utf8) == oldHome &&
              File.ReadAllText(Path.Combine(store.V133UpgradeSnapshot, "state.json"), LocalFiles.Utf8) == oldState &&
              File.ReadAllText(Path.Combine(store.V133UpgradeSnapshot, "three-lines.json"), LocalFiles.Utf8) == oldDiary,
            "T04 upgrade-backups/before-1.33 captures exact pre-1.33 home-state.json, state.json, and three-lines.json");

        // 第二次写入不覆写 before-1.33 且绝不改动 state.json
        Check(lStore.RecordSafeSpot(1, 1, 2, "cove-dock", out res) && res.Ok, "T04 second v1.33 write succeeds");
        Check(File.ReadAllText(Path.Combine(store.V133UpgradeSnapshot, HomeStateStore.FileName), LocalFiles.Utf8) == oldHome &&
              File.ReadAllText(Path.Combine(dir, "state.json"), LocalFiles.Utf8) == oldState,
            "T04 before-1.33 backup is write-once and state.json stays untouched");

        // 模拟原子写入失败 -> 所有变更路径严格回滚内存、修订号、图鉴与落脚点，且失败不污染去重缓存
        long revBefore = lStore.CurrentPrefs.Revision;
        int envRevBefore = env.Revision;
        string spotBefore = lStore.CurrentPrefs.LastSafeSpot;
        bool reducedBefore = lStore.CurrentPrefs.ReducedMotion;
        int guideBefore = lStore.CurrentPrefs.FieldGuide.Count;
        string diskBefore = File.ReadAllText(store.FilePath, LocalFiles.Utf8);

        store.AtomicWriteOverride = delegate(string p, byte[] b) { return false; };
        Check(!lStore.UpdatePrefs(1, revBefore, 50, true, false, false, false, "watch", "shore-loop", "cabin-bamboo-lake", out res) &&
              !res.Ok && res.Code == "write-failed" &&
              lStore.CurrentPrefs.ReducedMotion == reducedBefore &&
              lStore.CurrentPrefs.Revision == revBefore &&
              env.Revision == envRevBefore,
            "T04 prefs write failure rolls back prefs and revisions");
        Check(!lStore.RecordFieldGuide(1, revBefore, 51, "boat", "boat.reed-loop", "cove", "spring", out res) &&
              !res.Ok && res.Code == "write-failed" &&
              lStore.CurrentPrefs.FieldGuide.Count == guideBefore &&
              lStore.CurrentPrefs.Revision == revBefore,
            "T04 guide write failure rolls back fieldGuide and revision");
        Check(!lStore.RecordSafeSpot(1, revBefore, 52, "bike-stand", out res) &&
              !res.Ok && res.Code == "write-failed" &&
              lStore.CurrentPrefs.LastSafeSpot == spotBefore &&
              lStore.CurrentPrefs.Revision == revBefore,
            "T04 safe write failure rolls back lastSafeSpot and revision");
        Check(!lStore.ResetPrefs(1, revBefore, 53, out res) &&
              !res.Ok && res.Code == "write-failed" &&
              lStore.CurrentPrefs.LastSafeSpot == spotBefore &&
              lStore.CurrentPrefs.ReducedMotion == reducedBefore &&
              lStore.CurrentPrefs.Revision == revBefore,
            "T04 reset write failure rolls back reset and revision");
        string clearErr;
        Check(!lStore.ClearPersonalData(out clearErr) &&
              lStore.CurrentPrefs.LastSafeSpot == spotBefore &&
              lStore.CurrentPrefs.Revision == revBefore &&
              File.ReadAllText(store.FilePath, LocalFiles.Utf8) == diskBefore,
            "T04 ClearPersonalData write failure rolls back and leaves disk untouched");

        // 恢复磁盘后重发相同 seq=50 正常成功（确认失败未被误记为去重成功）
        store.AtomicWriteOverride = null;
        Check(lStore.UpdatePrefs(1, revBefore, 50, true, false, false, true, "watch", "shore-loop", "cabin-bamboo-lake", out res) &&
              res.Ok && !res.Duplicate &&
              !lStore.CurrentPrefs.ReducedMotion &&
              lStore.CurrentPrefs.Revision == revBefore + 1,
            "T04 retry after write failure commits cleanly");
    }

    static void TestT31CommandsIdempotencyConcurrencyAndReset(string root)
    {
        string dir = Path.Combine(root, "t31-commands");
        var store = new HomeStateStore(dir);
        int writes = 0;
        store.AtomicWriteOverride = delegate(string path, byte[] bytes)
        {
            writes++;
            LocalFiles.Atomic(path, bytes);
            return true;
        };

        var env = store.Load();
        // 预置 v1.30/v1.31/v1.32 数据，验证 leisure reset 绝不误伤任何其他模块
        env.EnsureHomeLayout().ThemeKey = "bamboo-zen";
        env.EnsureMilestones().Items.Add(new ProjectMilestone
        {
            Id = "keep-m1",
            ProjectKey = "",
            DateKey = "2026-12-20",
            Title = "保留节点",
            CreatedUtcTicks = 100
        });
        env.EnsureCompanionPrefs().Nickname = "保留小橘";
        env.EnsureReadingState().Prefs.DailyCap = 9;

        var lStore = new LeisurePrefsStore(store, env, delegate { return "2026-12-26"; });
        var bridge = new LeisureBridge(15, lStore, false);
        object resp; LeisureHostAction act;

        // 1. 命令长度边界核验（全部 <= 240 字符）
        string maxPrefsCmd = "leisure|2147483647|999999999|2147483647|prefs|1|1|1|1|watch|shore-loop|cabin-bamboo-lake";
        string maxGuideCmd = "leisure|2147483647|999999999|2147483647|guide|fish|fish.winter-ice-view|underground|autumn";
        string maxSafeCmd = "leisure|2147483647|999999999|2147483647|safe|angling-pier";
        string maxResetCmd = "leisure|2147483647|999999999|2147483647|reset";
        Check(maxPrefsCmd.Length <= LeisureBridge.MaxCommandLength &&
              maxGuideCmd.Length <= LeisureBridge.MaxCommandLength &&
              maxSafeCmd.Length <= LeisureBridge.MaxCommandLength &&
              maxResetCmd.Length <= LeisureBridge.MaxCommandLength,
            "T31 all canonical leisure commands stay strictly <= 240 chars");

        // 2. 非 leisure| 命令返回 false，与 home| / pet| / read| / grove| 100% 共存
        Check(!bridge.TryHandleCommand("home|15|0|1|sync", out resp, out act) &&
              !bridge.TryHandleCommand("pet|15|0|1|sync", out resp, out act) &&
              !bridge.TryHandleCommand("read|15|0|1|sync", out resp, out act) &&
              !bridge.TryHandleCommand("read|1|diary|2026-12-26", out resp, out act) &&
              !bridge.TryHandleCommand("leisure|15|0|1|" + new string('a', 240), out resp, out act),
            "T31 non-leisure prefixes and >240 char messages return false cleanly");

        // 3. sync 0 写盘
        Check(bridge.TryHandleCommand("leisure|15|0|1|sync", out resp, out act) &&
              (string)AsDict(resp)["kind"] == "leisure-state" && act == null && writes == 0,
            "T31 sync returns leisure-state with 0 disk writes");

        // 4. prefs 更新 + (session, rev, seq) 幂等去重
        string prefsCmd = "leisure|15|0|10|prefs|1|1|1|0|cast|free|free";
        Check(bridge.TryHandleCommand(prefsCmd, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && !(bool)AsDict(resp)["duplicate"] &&
              AsLong(AsDict(resp)["rev"]) == 1 &&
              act != null && act.Kind == LeisureHostActionKind.PrefsChanged &&
              act.Enabled && act.ReducedMotion && act.AutoCruiseDefault && !act.SoundEnabled &&
              act.AnglingMode == "cast" && act.PreferredBoatRoute == "free" && act.PreferredBikeRoute == "free" &&
              writes == 1,
            "T31 prefs updates all fields, bumps rev, and emits PrefsChanged action");
        Check(bridge.TryHandleCommand(prefsCmd, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["duplicate"] &&
              act == null && AsLong(AsDict(resp)["rev"]) == 1 && writes == 1,
            "T31 duplicate (session, rev, seq) prefs is strictly idempotent with 0 extra disk writes");

        // 5. 过期 rev、错会话、非法参数拦截
        Check(bridge.TryHandleCommand("leisure|15|0|11|prefs|1|0|0|1|watch|shore-loop|cabin-bamboo-lake", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "stale-rev" && writes == 1,
            "T31 stale rev rejected cleanly without disk write");
        Check(bridge.TryHandleCommand("leisure|99|1|12|prefs|1|0|0|1|watch|shore-loop|cabin-bamboo-lake", out resp, out act) &&
              resp == null && act == null && writes == 1,
            "T31 stale/wrong session silently dropped (no stale callback write)");
        Check(bridge.TryHandleCommand("leisure|15|1|13|prefs|2|0|0|1|watch|shore-loop|cabin-bamboo-lake", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-prefs" && writes == 1,
            "T31 non-01 flag rejected");
        Check(bridge.TryHandleCommand("leisure|15|1|14|prefs|1|0|0|1|spear|shore-loop|cabin-bamboo-lake", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-prefs" && writes == 1,
            "T31 unknown anglingMode rejected");
        Check(bridge.TryHandleCommand("leisure|15|1|15|prefs|1|0|0|1|watch|ocean-race|cabin-bamboo-lake", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-prefs" && writes == 1,
            "T31 unknown boatRoute rejected");
        Check(bridge.TryHandleCommand("leisure|15|1|16|prefs|1|0|0|1|watch|shore-loop|mountain-jump", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-prefs" && writes == 1,
            "T31 unknown bikeRoute rejected");
        Check(bridge.TryHandleCommand("leisure|15|1|17|teleport|mars", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-cmd" && writes == 1,
            "T31 unknown leisure op rejected");

        // 6. 记录一条图鉴和安全点，再执行 reset，验证：重置偏好和落脚点，保留图鉴与其他模块！
        Check(bridge.TryHandleCommand("leisure|15|1|20|guide|bike|bike.loop-complete|bamboo|autumn", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["entryAdded"],
            "T31 record guide entry before reset");
        Check(bridge.TryHandleCommand("leisure|15|2|21|safe|bike-stand", out resp, out act) &&
              (bool)AsDict(resp)["ok"],
            "T31 record safe spot before reset");

        // reset 携带过期 rev 被拒
        Check(bridge.TryHandleCommand("leisure|15|1|22|reset", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "stale-rev",
            "T31 reset with stale rev rejected");

        // reset 携带最新 rev=3 成功
        string resetCmd = "leisure|15|3|23|reset";
        Check(bridge.TryHandleCommand(resetCmd, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && !(bool)AsDict(resp)["duplicate"] &&
              act != null && act.Kind == LeisureHostActionKind.Reset &&
              lStore.CurrentPrefs.Enabled &&
              !lStore.CurrentPrefs.ReducedMotion &&
              !lStore.CurrentPrefs.AutoCruiseDefault &&
              lStore.CurrentPrefs.SoundEnabled &&
              lStore.CurrentPrefs.AnglingMode == "watch" &&
              lStore.CurrentPrefs.PreferredBoatRoute == "shore-loop" &&
              lStore.CurrentPrefs.PreferredBikeRoute == "cabin-bamboo-lake" &&
              lStore.CurrentPrefs.LastSafeSpot == "cabin-porch" &&
              lStore.CurrentPrefs.FieldGuide.Count == 1 &&
              env.HomeLayout.ThemeKey == "bamboo-zen" &&
              env.ProjectMilestones.Items.Count == 1 &&
              env.CompanionPrefs.Nickname == "保留小橘" &&
              env.ReadingState.Prefs.DailyCap == 9,
            "T31 reset restores leisure defaults cleanly without touching home/milestones/pet/reading or losing fieldGuide");

        // reset 幂等重放
        int writesAfterReset = writes;
        Check(bridge.TryHandleCommand(resetCmd, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["duplicate"] && act == null && writes == writesAfterReset,
            "T31 duplicate reset command is idempotent with 0 extra disk writes");

        // 重启重载校验
        var reloaded = new HomeStateStore(dir).Load();
        Check(reloaded.LeisurePrefs.Revision == 4 &&
              reloaded.LeisurePrefs.LastSafeSpot == "cabin-porch" &&
              reloaded.LeisurePrefs.FieldGuide.Count == 1 &&
              reloaded.LeisurePrefs.FieldGuide[0].EntryKey == "bike.loop-complete",
            "T31 leisure prefs and fieldGuide survive full restart reload");
    }

    static void TestT26FieldGuideDedupeAllowlistsCapAndZeroWorkImpact(string root)
    {
        string dir = Path.Combine(root, "t26-field-guide");
        var store = new HomeStateStore(dir);
        int writes = 0;
        store.AtomicWriteOverride = delegate(string path, byte[] bytes)
        {
            writes++;
            LocalFiles.Atomic(path, bytes);
            return true;
        };

        string currentDay = "2026-12-26";
        var env = store.Load();
        var lStore = new LeisurePrefsStore(store, env, delegate { return currentDay; });
        var bridge = new LeisureBridge(21, lStore, false);

        // 构造真实 TimerEngine + WorkStatistics + DiaryBook，验证漫游图鉴 0 工时/0 种树/0 奖章/0 计时影响
        var saved = new SavedState();
        long awake = 0;
        var work = new WorkStatistics(saved.Work, TimeZoneInfo.Utc, delegate { return awake; });
        var timer = new TimerEngine(work, saved.Notebook);
        DateTime t0 = new DateTime(2026, 12, 26, 9, 0, 0, DateTimeKind.Utc);
        timer.StartCountdown(25 * 60000.0, "休息", t0, "论文实验");
        awake += 10 * TimeSpan.TicksPerMinute;
        long ticksBefore = work.TotalTicks;
        int treesBefore = work.TreeCount;
        double remBefore = timer.Remaining(t0.AddMinutes(10));

        object resp; LeisureHostAction act;

        // 1. 首次记录 boat.reed-loop -> 落盘 + entryAdded=true
        Check(bridge.TryHandleCommand("leisure|21|0|1|guide|boat|boat.reed-loop|cove|spring", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && !(bool)AsDict(resp)["duplicate"] && (bool)AsDict(resp)["entryAdded"] &&
              lStore.CurrentPrefs.FieldGuide.Count == 1 && writes == 1,
            "T26 first boat sighting persists with entryAdded=true");

        // 2. 同 entryKey 再次记录（全新 seq=2，跨日/换季）-> 严格按 entryKey 唯一去重，0 二次写入！
        currentDay = "2026-12-27";
        Check(bridge.TryHandleCommand("leisure|21|1|2|guide|boat|boat.reed-loop|lake|winter", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["duplicate"] && !(bool)AsDict(resp)["entryAdded"] &&
              lStore.CurrentPrefs.FieldGuide.Count == 1 && AsLong(AsDict(resp)["rev"]) == 1 && writes == 1,
            "T26 duplicate entryKey sighting is strictly idempotent with 0 extra disk writes");

        // 3. 并发携带旧 rev=0 记录新条目（fish.koi-kohaku）不丢失
        Check(bridge.TryHandleCommand("leisure|21|0|3|guide|fish|fish.koi-kohaku|shore|summer", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && !(bool)AsDict(resp)["duplicate"] && (bool)AsDict(resp)["entryAdded"] &&
              lStore.CurrentPrefs.FieldGuide.Count == 2 && writes == 2,
            "T26 concurrent sighting with older rev records cleanly without loss");

        // 4. 冬季冰岸替代体验条目（boat.winter-shore / fish.winter-ice-view）及其他全部白名单条目校验
        int seq = 10;
        int totalExpected = 0;
        for (int k = 0; k < LeisureCatalog.KindKeys.Length; k++)
        {
            string kind = LeisureCatalog.KindKeys[k];
            string[] keys = LeisureCatalog.AllowedEntryKeysForKind(kind);
            totalExpected += keys.Length;
            for (int e = 0; e < keys.Length; e++)
            {
                string season = keys[e].Contains("winter") ? "winter" : LeisureCatalog.SeasonKeys[(k + e) % LeisureCatalog.SeasonKeys.Length];
                string region = kind == "bike" ? "bamboo" : "cove";
                string cmd = "leisure|21|0|" + (seq++) + "|guide|" + kind + "|" + keys[e] + "|" + region + "|" + season;
                Check(cmd.Length <= LeisureBridge.MaxCommandLength, "T26 guide cmd <= 240 chars for " + keys[e]);
                Check(bridge.TryHandleCommand(cmd, out resp, out act) && (bool)AsDict(resp)["ok"],
                    "T26 allowlisted guide entry " + keys[e] + " accepted");
            }
        }
        Check(lStore.CurrentPrefs.FieldGuide.Count == totalExpected && totalExpected == 19,
            "T26 all 19 canonical boat/fish/bike fieldGuide entries recorded uniquely");

        // 5. 严格白名单拒绝跨类错配、未知条目、非法区域、非法季节、XSS 字符串
        int writesBeforeBad = writes;
        Check(bridge.TryHandleCommand("leisure|21|19|80|guide|boat|fish.koi-kohaku|cove|spring", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-guide",
            "T26 cross-kind entryKey mismatch rejected");
        Check(bridge.TryHandleCommand("leisure|21|19|81|guide|fly|boat.reed-loop|cove|spring", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-guide",
            "T26 unknown kind rejected");
        Check(bridge.TryHandleCommand("leisure|21|19|82|guide|boat|<img src=x>|cove|spring", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-guide",
            "T26 injected/unknown entryKey rejected");
        Check(bridge.TryHandleCommand("leisure|21|19|83|guide|fish|fish.shore-watch|mars|spring", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-guide",
            "T26 unknown regionKey rejected");
        Check(bridge.TryHandleCommand("leisure|21|19|84|guide|bike|bike.cabin-start|cabin|monsoon", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-guide",
            "T26 unknown season rejected");
        Check(writes == writesBeforeBad, "T26 rejected invalid guide commands cause 0 disk writes");

        // 6. 上限声明（256）与 Normalize 清洗/去重/排序校验
        var stateDict = AsDict(bridge.BuildLeisureStateMessage(90));
        Check((int)stateDict["fieldGuideCap"] == 256 && LeisureCatalog.MaxFieldGuideEntries == 256,
            "T26 fieldGuideCap advertised strictly as 256");

        var normPrefs = new LeisurePrefs();
        normPrefs.FieldGuide.Add(new LeisureFieldGuideEntry { EntryKey = "boat.reed-loop", Kind = "boat", DateKey = "2026-12-20", RegionKey = "bad-reg", Season = "bad-season" });
        normPrefs.FieldGuide.Add(new LeisureFieldGuideEntry { EntryKey = "boat.reed-loop", Kind = "boat", DateKey = "2026-12-25", RegionKey = "cove", Season = "winter" });
        normPrefs.FieldGuide.Add(new LeisureFieldGuideEntry { EntryKey = "fish.koi-sanke", Kind = "fish", DateKey = "2026-12-26", RegionKey = "lake", Season = "spring" });
        normPrefs.FieldGuide.Add(new LeisureFieldGuideEntry { EntryKey = "evil.key", Kind = "boat", DateKey = "2026-12-26", RegionKey = "cove", Season = "spring" });
        normPrefs.FieldGuide.Add(new LeisureFieldGuideEntry { EntryKey = "bike.cabin-start", Kind = "bike", DateKey = "not-a-date", RegionKey = "cabin", Season = "spring" });
        normPrefs.Normalize();
        Check(normPrefs.FieldGuide.Count == 2 &&
              normPrefs.FieldGuide[0].EntryKey == "fish.koi-sanke" &&
              normPrefs.FieldGuide[1].EntryKey == "boat.reed-loop" &&
              normPrefs.FieldGuide[1].RegionKey == "cove" &&
              normPrefs.FieldGuide[1].Season == "spring",
            "T26 Normalize drops invalid entries, deduplicates entryKey, repairs invalid region/season, and sorts newest-first");

        // 7. 严格零工时/零种树/零计时影响
        Check(work.TotalTicks == ticksBefore &&
              work.TreeCount == treesBefore &&
              Math.Abs(timer.Remaining(t0.AddMinutes(10)) - remBefore) < 0.001,
            "T26 recording all 19 fieldGuide sightings adds ZERO work minutes, ZERO trees, and never mutates TimerEngine");
    }

    static void TestT33RollbackDisabledToggleAndClearPersonalData(string root)
    {
        string dir = Path.Combine(root, "t33-rollback");
        var store = new HomeStateStore(dir);
        int writes = 0;
        store.AtomicWriteOverride = delegate(string path, byte[] bytes)
        {
            writes++;
            LocalFiles.Atomic(path, bytes);
            return true;
        };

        var env = store.Load();
        var lStore = new LeisurePrefsStore(store, env, delegate { return "2026-12-26"; });
        var bridge = new LeisureBridge(30, lStore, false);
        object resp; LeisureHostAction act;

        // 预置图鉴与自定义偏好
        Check(bridge.TryHandleCommand("leisure|30|0|1|guide|fish|fish.shore-watch|shore|autumn", out resp, out act) &&
              (bool)AsDict(resp)["ok"], "T33 seed guide entry");
        Check(bridge.TryHandleCommand("leisure|30|1|2|safe|angling-pier", out resp, out act) &&
              (bool)AsDict(resp)["ok"], "T33 seed safe spot");

        // 1. 通过 WebView 命令关闭漫游入口（enabled=0）：T33 回退开关
        Check(bridge.TryHandleCommand("leisure|30|2|3|prefs|0|1|1|1|cast|free|free", out resp, out act) &&
              (bool)AsDict(resp)["ok"] &&
              act != null && act.Kind == LeisureHostActionKind.PrefsChanged && !act.Enabled &&
              !lStore.CurrentPrefs.Enabled &&
              !lStore.CurrentPrefs.SoundEffective &&
              lStore.CurrentPrefs.SoundEnabled &&
              lStore.CurrentPrefs.FieldGuide.Count == 1 &&
              lStore.CurrentPrefs.LastSafeSpot == "angling-pier",
            "T33 enabled=false disables leisure cleanly and silences SoundEffective without deleting saved prefs/guide");

        // 关闭状态下拒绝新图鉴写入
        int writesWhileOff = writes;
        Check(bridge.TryHandleCommand("leisure|30|3|4|guide|boat|boat.cove-launch|cove|spring", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "leisure-disabled" &&
              writes == writesWhileOff,
            "T33 guide writes blocked with leisure-disabled while enabled=false");

        // 2. 通过宿主原生开关重新开启（CommitNativeEnabled）-> 立即恢复全部既有配置与图鉴
        var reEnableAck = AsDict(bridge.CommitNativeEnabled(5, true));
        Check((bool)reEnableAck["ok"] &&
              lStore.CurrentPrefs.Enabled &&
              lStore.CurrentPrefs.SoundEffective &&
              lStore.CurrentPrefs.FieldGuide.Count == 1 &&
              lStore.CurrentPrefs.PreferredBoatRoute == "free",
            "T33 re-enabling leisure via CommitNativeEnabled restores saved prefs and fieldGuide losslessly");

        // 3. CommitNativeReducedMotion 同步系统减少动态偏好
        var rmAck = AsDict(bridge.CommitNativeReducedMotion(6, false));
        Check((bool)rmAck["ok"] && !lStore.CurrentPrefs.ReducedMotion,
            "T33 CommitNativeReducedMotion persists reducedMotion cleanly");

        // 4. ClearPersonalData 清理图鉴并复位落脚点，同时保留非个人偏好；二次调用 0 写盘
        string clearErr;
        Check(lStore.ClearPersonalData(out clearErr) && String.IsNullOrEmpty(clearErr) &&
              lStore.CurrentPrefs.FieldGuide.Count == 0 &&
              lStore.CurrentPrefs.LastSafeSpot == "cabin-porch" &&
              lStore.CurrentPrefs.PreferredBoatRoute == "free" &&
              lStore.CurrentPrefs.AnglingMode == "cast",
            "T33 ClearPersonalData wipes fieldGuide & resets lastSafeSpot while keeping non-personal prefs");
        int writesAfterClear = writes;
        Check(lStore.ClearPersonalData(out clearErr) && writes == writesAfterClear,
            "T33 ClearPersonalData on clean state performs 0 disk writes");
    }

    static void TestT05SampleModePhotoMaskRevokeAndPrivacyCanaries(string root)
    {
        const string cExt = "CANARY_LEISURE_EXT_901";
        const string cRoute = "CANARY_ROUTE_V133_902";
        const string cProj = "CANARY_PROJ_V133_903";
        string[] canaries = { cExt, cRoute, cProj, "boat.reed-loop", "fish.koi-kohaku", "bike.loop-complete" };

        var state = new SavedState();
        state.Notebook.Enabled = true;
        var book = state.EnsureProjectBook();
        bool dup;
        book.CreateProject(cProj, 0, 0, out dup);

        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, delegate { return awake; });
        var timer = new TimerEngine(work, state.Notebook);
        DateTime t = new DateTime(2026, 12, 26, 9, 0, 0, DateTimeKind.Utc);
        timer.StartCountdown(25 * 60000.0, "休息", t, "常规写作");
        awake += 25 * TimeSpan.TicksPerMinute;
        timer.Tick(t.AddMinutes(25));
        var diary = new DiaryBook();
        diary.Entries["2026-12-26"] = new DiaryEntry { Best = "专注完成", Priority = "核对验收" };

        string dir = Path.Combine(root, "t05-leisure");
        Directory.CreateDirectory(dir);
        string seedJson = "{" +
            "\"schemaVersion\":1," +
            "\"leisurePrefs\":{\"schemaVersion\":1,\"enabled\":true,\"reducedMotion\":true,\"autoCruiseDefault\":true,\"preferredBoatRoute\":\"free\",\"preferredBikeRoute\":\"free\",\"anglingMode\":\"cast\",\"soundEnabled\":false,\"lastSafeSpot\":\"angling-pier\",\"preferredRouteKey\":\"" + cRoute + "\",\"canaryTag\":\"" + cExt + "\",\"revision\":1}" +
            "}";
        File.WriteAllText(Path.Combine(dir, HomeStateStore.FileName), seedJson, LocalFiles.Utf8);

        var hStore = new HomeStateStore(dir);
        int writes = 0;
        hStore.AtomicWriteOverride = delegate(string path, byte[] bytes)
        {
            writes++;
            LocalFiles.Atomic(path, bytes);
            return true;
        };
        var env = hStore.Load();
        var lStore = new LeisurePrefsStore(hStore, env, delegate { return "2026-12-26"; });

        LeisureMutationResult r;
        Check(lStore.RecordFieldGuide(1, 1, 1, "boat", "boat.reed-loop", "cove", "spring", out r) && r.Ok, "T05 seed boat guide");
        Check(lStore.RecordFieldGuide(1, 2, 2, "fish", "fish.koi-kohaku", "shore", "summer", out r) && r.Ok, "T05 seed fish guide");
        Check(lStore.RecordFieldGuide(1, 3, 3, "bike", "bike.loop-complete", "bamboo", "autumn", out r) && r.Ok, "T05 seed bike guide");
        int writesAfterSeed = writes;

        // 1. 示例模式完全隔离（0 真实偏好、0 真实图鉴、0 磁盘写入）
        var sampleBridge = LeisureBridge.CreateSample(77, lStore);
        var sampleStateObj = sampleBridge.BuildLeisureStateMessage(1);
        string sampleJson = Serialize(sampleStateObj);
        var sampleDict = AsDict(sampleStateObj);
        var samplePrefs = (Dictionary<string, object>)sampleDict["prefs"];
        Check((bool)sampleDict["sampleMode"] &&
              (bool)sampleDict["readOnly"] &&
              (int)sampleDict["fieldGuideCount"] == 0 &&
              ((object[])sampleDict["fieldGuide"]).Length == 0 &&
              !(bool)samplePrefs["reducedMotion"] &&
              !(bool)samplePrefs["autoCruiseDefault"] &&
              (string)samplePrefs["anglingMode"] == "watch" &&
              (string)samplePrefs["preferredBoatRoute"] == "shore-loop" &&
              (string)samplePrefs["preferredBikeRoute"] == "cabin-bamboo-lake" &&
              (string)samplePrefs["lastSafeSpot"] == "cabin-porch" &&
              !HomePrivacyGuard.ContainsSensitiveDataLeak(sampleJson, env, null, new[] { cExt, cRoute }),
            "T05 sampleMode leisure-state strips real prefs/fieldGuide/safeSpot and leaks zero canaries");

        object resp; LeisureHostAction act;
        Check(sampleBridge.TryHandleCommand("leisure|77|0|2|prefs|0|1|1|0|cast|free|free", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "sample-mode" &&
              ((object[])AsDict(resp)["fieldGuide"]).Length == 0 && writes == writesAfterSeed,
            "T05 sampleMode refuses prefs persistence with 0 disk writes");
        Check(sampleBridge.TryHandleCommand("leisure|77|0|3|guide|boat|boat.cove-launch|cove|spring", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "sample-mode" && writes == writesAfterSeed,
            "T05 sampleMode refuses guide persistence");
        Check(sampleBridge.TryHandleCommand("leisure|77|0|4|safe|cove-dock", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "sample-mode" && writes == writesAfterSeed,
            "T05 sampleMode refuses safe-spot persistence");
        Check(sampleBridge.TryHandleCommand("leisure|77|0|5|reset", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "sample-mode" && writes == writesAfterSeed,
            "T05 sampleMode refuses reset persistence");
        Check(!(bool)AsDict(sampleBridge.CommitNativeEnabled(6, false))["ok"] &&
              !(bool)AsDict(sampleBridge.CommitNativeReducedMotion(7, true))["ok"] && writes == writesAfterSeed,
            "T05 sampleMode refuses native commits");

        // 2. 拍照隐私遮罩（photoMasked=true）清空 fieldGuide 并复位 lastSafeSpot="cabin-porch"
        var liveBridge = new LeisureBridge(88, lStore, false);
        var photoObj = liveBridge.BuildPhotoSafeStateMessage(5);
        var photoDict = AsDict(photoObj);
        var photoPrefs = (Dictionary<string, object>)photoDict["prefs"];
        Check((bool)photoDict["photoMasked"] &&
              (bool)photoDict["readOnly"] &&
              (int)photoDict["fieldGuideCount"] == 0 &&
              ((object[])photoDict["fieldGuide"]).Length == 0 &&
              (string)photoPrefs["lastSafeSpot"] == "cabin-porch" &&
              !(bool)photoPrefs["safeSpotRecovered"],
            "T05 photo-safe leisure-state strips fieldGuide and resets lastSafeSpot to cabin-porch");

        liveBridge.SetPhotoPrivacyMasked(true);
        var maskedState = AsDict(liveBridge.BuildLeisureStateMessage(6));
        Check((bool)maskedState["photoMasked"] && ((object[])maskedState["fieldGuide"]).Length == 0,
            "T05 SetPhotoPrivacyMasked(true) routes BuildLeisureStateMessage to photo-safe view");
        liveBridge.SetPhotoPrivacyMasked(false);

        // 3. leisure-revoke 载荷校验
        string revokeSample = Serialize(liveBridge.BuildRevokeMessage("sample"));
        string revokePhoto = Serialize(liveBridge.BuildRevokeMessage("photo"));
        string revokeFallback = Serialize(liveBridge.BuildRevokeMessage("unexpected"));
        Check(revokeSample.Contains("\"kind\":\"leisure-revoke\"") &&
              revokeSample.Contains("\"reason\":\"sample\"") &&
              revokeSample.Contains("\"clearFieldGuide\":true") &&
              revokeSample.Contains("\"resetSafeSpot\":true") &&
              revokePhoto.Contains("\"reason\":\"photo\"") &&
              revokeFallback.Contains("\"reason\":\"privacy\""),
            "T05 leisure-revoke payload instructs immediate clear of fieldGuide and resetSafeSpot");

        // 4. CloudData（公开与私密）零泄露
        var cloudPublic = CloudData.Capture(state, diary, false);
        var cloudPrivate = CloudData.Capture(state, diary, true);
        Check(!HomePrivacyGuard.ContainsCloudLeak(cloudPublic, env, book, canaries) &&
              !CloudData.ContainsHomeExtensionLeak(cloudPublic, env, book),
            "T05 CloudData public capture leaks zero leisure prefs/fieldGuide/canaries");
        Check(!HomePrivacyGuard.ContainsCloudLeak(cloudPrivate, env, book, canaries) &&
              !CloudData.ContainsHomeExtensionLeak(cloudPrivate, env, book),
            "T05 CloudData private capture leaks zero leisure prefs/fieldGuide/canaries");

        // 5. DigestFacts / MimoClient 零泄露
        var facts = DigestFacts.Build(work, state.Notebook, new ReportPeriod(ReportKind.Day, t.Date), new DateTimeOffset(t.AddHours(2)), false);
        Check(!MimoClient.ContainsForbiddenHomeData(facts.Text, env, book) &&
              !HomePrivacyGuard.ContainsAnyLeak(facts.Text, env, book, canaries),
            "T05 DigestFacts / MimoClient leaks zero leisure prefs/fieldGuide/canaries");

        // 6. 默认 DataTransfer 导出（includeLocalExtensions=false）零泄露，不含 home-state.json
        string defaultZip = Path.Combine(root, "t05-default.zip");
        var defaultPrev = DataTransfer.ExportPackage(defaultZip, state, diary, false, null, false);
        Check(!defaultPrev.IncludesLocalExtensions, "T05 default DataTransfer excludes local extensions");
        var defaultInsp = DataTransfer.InspectPackage(defaultZip);
        Check(!defaultInsp.IncludesLocalExtensions && defaultInsp.ValidatedHomeJson == null &&
              !HomePrivacyGuard.ContainsAnyLeak(defaultInsp.ValidatedStateJson, env, book, canaries),
            "T05 default DataTransfer inspection leaks zero leisure data");
        using (var fs = new FileStream(defaultZip, FileMode.Open, FileAccess.Read, FileShare.Read))
        using (var arc = new ZipArchive(fs, ZipArchiveMode.Read))
        {
            foreach (var entry in arc.Entries)
            {
                using (var sr = new StreamReader(entry.Open(), LocalFiles.Utf8))
                {
                    string body = sr.ReadToEnd();
                    Check(!HomePrivacyGuard.ContainsAnyLeak(body, env, book, canaries),
                        "T05 default ZIP entry " + entry.FullName + " leaks zero leisure data");
                }
            }
        }

        // 7. 显式勾选本机备份导出（includeLocalExtensions=true）+ 导入无损还原全部 LeisurePrefs、fieldGuide 与未知扩展键！
        string optInZip = Path.Combine(root, "t05-optin.zip");
        var optInPrev = DataTransfer.ExportPackage(optInZip, state, diary, false, null, false, dir, true);
        Check(optInPrev.IncludesLocalExtensions && !String.IsNullOrEmpty(optInPrev.ValidatedHomeJson),
            "T05 opt-in DataTransfer exports home-state.json");
        var optInInsp = DataTransfer.InspectPackage(optInZip);
        Check(optInInsp.IncludesLocalExtensions && !optInInsp.FutureHomeSchema &&
              !String.IsNullOrEmpty(optInInsp.ValidatedHomeJson),
            "T05 opt-in DataTransfer inspects leisure home-state.json cleanly");

        string restoredDir = Path.Combine(root, "t05-restored");
        DataTransfer.ApplyPackage(optInInsp, restoredDir);
        var restoredStore = new HomeStateStore(restoredDir);
        var restoredEnv = restoredStore.Load();
        string restoredDisk = File.ReadAllText(restoredStore.FilePath, LocalFiles.Utf8);
        Check(restoredEnv.LeisurePrefs != null &&
              restoredEnv.LeisurePrefs.Enabled &&
              restoredEnv.LeisurePrefs.ReducedMotion &&
              restoredEnv.LeisurePrefs.AutoCruiseDefault &&
              !restoredEnv.LeisurePrefs.SoundEnabled &&
              restoredEnv.LeisurePrefs.AnglingMode == "cast" &&
              restoredEnv.LeisurePrefs.PreferredBoatRoute == "free" &&
              restoredEnv.LeisurePrefs.PreferredBikeRoute == "free" &&
              restoredEnv.LeisurePrefs.LastSafeSpot == "angling-pier" &&
              restoredEnv.LeisurePrefs.FieldGuide.Count == 3 &&
              restoredEnv.LeisurePrefs.HasFieldGuideEntry("boat.reed-loop") &&
              restoredEnv.LeisurePrefs.HasFieldGuideEntry("fish.koi-kohaku") &&
              restoredEnv.LeisurePrefs.HasFieldGuideEntry("bike.loop-complete") &&
              restoredDisk.Contains(cExt) &&
              restoredDisk.Contains(cRoute),
            "T05 opt-in local backup & restore preserves LeisurePrefs, fieldGuide, and unknown extension keys losslessly");
    }
}
