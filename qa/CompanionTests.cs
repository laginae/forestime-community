// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Web.Script.Serialization;
using Forestime;

static class CompanionTests
{
    static int passed;
    static readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };

    static void Check(bool ok, string reason)
    {
        if (!ok) throw new Exception("CompanionTests FAIL: " + reason);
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
        string root = Path.Combine(output, "companion-v131-" + Guid.NewGuid().ToString("N").Substring(0, 8));
        Directory.CreateDirectory(root);

        TestBackwardCompatDefaultsAndLegacyMigration(root);
        TestUnknownSpeciesFallbackAndPreservation(root);
        TestFutureSchemaReadOnlyGuard(root);
        TestBeforeV131UpgradeBackupAndWriteRollback(root);
        TestCommandsIdempotencyQuietModeAndNickname(root);
        TestDailyNatureNotesZeroWorkImpactAndMidnight(root);
        TestSampleModePhotoMaskAndRevoke(root);
        TestT05PrivacyCanariesAndOptInBackup(root);

        return passed;
    }

    static void TestBackwardCompatDefaultsAndLegacyMigration(string root)
    {
        // 1. 纯 v1.30 存档（无 companionPrefs 字段）加载后保持 HomeLayout 与 ProjectMilestones 100% 完整，并给出默认伙伴配置
        string dir = Path.Combine(root, "compat-v130");
        Directory.CreateDirectory(dir);
        string v130Json = "{" +
            "\"schemaVersion\":1,\"revision\":4," +
            "\"homeLayout\":{\"schemaVersion\":1,\"roomKey\":\"cabin-study\",\"themeKey\":\"bamboo-zen\",\"revision\":2,\"slots\":{\"deskLeft\":\"vase-celadon\"}}," +
            "\"projectMilestones\":{\"schemaVersion\":1,\"revision\":1,\"items\":[{\"id\":\"m1\",\"projectKey\":\"\",\"dateKey\":\"2026-11-20\",\"title\":\"v1.30节点\",\"createdUtcTicks\":100}]}" +
            "}";
        File.WriteAllText(Path.Combine(dir, HomeStateStore.FileName), v130Json, LocalFiles.Utf8);

        var store = new HomeStateStore(dir);
        var env = store.Load();
        Check(!env.IsFutureSchemaReadOnly && env.HomeLayout.ThemeKey == "bamboo-zen" &&
              env.HomeLayout.Slots["deskLeft"] == "vase-celadon" &&
              env.ProjectMilestones.Items.Count == 1 && env.ProjectMilestones.Items[0].Title == "v1.30节点",
            "v1.30 HomeLayout and ProjectMilestones load identically under v1.31");

        var cStore = new CompanionPrefsStore(store, env);
        var p = cStore.CurrentPrefs;
        Check(p.SchemaVersion == 1 && p.Enabled && p.EnabledEffective &&
              p.SpeciesKey == "orange-cat" && p.IsSpeciesKnown &&
              p.Nickname == "小橘" && p.Appearance == "classic-tabby" &&
              p.Mode == "roam" && !p.QuietMode && p.WildlifeMode == "full" &&
              p.SoundEnabled && p.SoundEffective && p.Revision == 0 && p.NatureNotes.Count == 0,
            "v1.31 default CompanionPrefs match frozen contract");

        // 2. 显式 false / 空昵称往返绝不被 [OnDeserializing] 默认值覆盖回 true / 小橘
        CompanionMutationResult res;
        Check(cStore.UpdatePrefs(1, 0, 1, false, false, "off", "winter-scarf", out res) && res.Ok,
            "Explicit false enabled/soundEnabled save");
        Check(cStore.SetNickname(1, 1, 2, "", out res) && res.Ok,
            "Explicit empty nickname save");
        var reloaded = new HomeStateStore(dir).Load();
        Check(reloaded.CompanionPrefs != null &&
              !reloaded.CompanionPrefs.Enabled && !reloaded.CompanionPrefs.SoundEnabled &&
              !reloaded.CompanionPrefs.EnabledEffective && !reloaded.CompanionPrefs.SoundEffective &&
              reloaded.CompanionPrefs.Nickname == "" &&
              reloaded.CompanionPrefs.WildlifeMode == "off" &&
              reloaded.CompanionPrefs.Appearance == "winter-scarf" &&
              reloaded.HomeLayout.ThemeKey == "bamboo-zen" &&
              reloaded.ProjectMilestones.Items.Count == 1,
            "Explicit false flags and empty nickname roundtrip without disturbing v1.30 HomeLayout/Milestones");

        // 3. v1.30 占位字段（appearanceKey / wildOnly）迁移 + 未知扩展字段无损往返
        string legDir = Path.Combine(root, "compat-legacy");
        Directory.CreateDirectory(legDir);
        string legJson = "{\"schemaVersion\":1,\"companionPrefs\":{\"schemaVersion\":1,\"appearanceKey\":\"ginger-cream\",\"wildOnly\":true,\"futurePetCollar\":\"bell-v2\"}}";
        File.WriteAllText(Path.Combine(legDir, HomeStateStore.FileName), legJson, LocalFiles.Utf8);
        var legStore = new HomeStateStore(legDir);
        var legEnv = legStore.Load();
        Check(legEnv.CompanionPrefs.Appearance == "ginger-cream" &&
              legEnv.CompanionPrefs.WildlifeMode == "ambient-only" &&
              !legEnv.CompanionPrefs.Enabled && !legEnv.CompanionPrefs.EnabledEffective,
            "Legacy appearanceKey and wildOnly migrate cleanly");
        var legCStore = new CompanionPrefsStore(legStore, legEnv);
        Check(legCStore.SetMode(1, 0, 1, "bed", out res) && res.Ok, "Save migrated legacy companion prefs");
        string savedRaw = File.ReadAllText(legStore.FilePath, LocalFiles.Utf8);
        Check(savedRaw.Contains("bell-v2") && savedRaw.Contains("\"appearance\":\"ginger-cream\"") &&
              savedRaw.Contains("\"wildlifeMode\":\"ambient-only\""),
            "Migrated legacy prefs preserve future extension field and persist canonical v1.31 keys");
        // Verify subsequent v1.31 user edits are NOT overwritten by migrated legacy fields on reload
        Check(legCStore.UpdatePrefs(1, 1, 2, true, true, "full", "winter-scarf", out res) && res.Ok,
            "Overriding migrated legacy prefs succeeds");
        var legReloaded = new HomeStateStore(legDir).Load();
        Check(legReloaded.CompanionPrefs.Enabled && legReloaded.CompanionPrefs.WildlifeMode == "full" &&
              legReloaded.CompanionPrefs.Appearance == "winter-scarf",
            "Reloaded migrated prefs respect canonical v1.31 edits over legacy keys");
    }

    static void TestUnknownSpeciesFallbackAndPreservation(string root)
    {
        string dir = Path.Combine(root, "unknown-species");
        Directory.CreateDirectory(dir);
        string raw = "{\"schemaVersion\":1,\"companionPrefs\":{\"schemaVersion\":1,\"enabled\":true,\"speciesKey\":\"shiba-inu-v2\",\"nickname\":\"豆柴\",\"appearance\":\"classic-tabby\",\"mode\":\"follow\",\"quietMode\":false,\"wildlifeMode\":\"full\",\"soundEnabled\":true,\"revision\":3}}";
        File.WriteAllText(Path.Combine(dir, HomeStateStore.FileName), raw, LocalFiles.Utf8);

        var store = new HomeStateStore(dir);
        var env = store.Load();
        var cStore = new CompanionPrefsStore(store, env);
        var bridge = new CompanionBridge(5, cStore, false);

        Check(cStore.CurrentPrefs.SpeciesKey == "shiba-inu-v2" &&
              !cStore.CurrentPrefs.IsSpeciesKnown &&
              !cStore.CurrentPrefs.EnabledEffective &&
              cStore.CurrentPrefs.FallbackReason == "unknown-species",
            "Unknown species cleanly disables companion (enabledEffective=false) while keeping raw speciesKey");

        var stateDict = AsDict(bridge.BuildCompanionStateMessage(1));
        var prefsDict = (Dictionary<string, object>)stateDict["prefs"];
        Check((bool)prefsDict["enabled"] && !(bool)prefsDict["enabledEffective"] &&
              !(bool)prefsDict["speciesKnown"] && (string)prefsDict["speciesKey"] == "shiba-inu-v2" &&
              (string)prefsDict["fallbackReason"] == "unknown-species",
            "companion-state payload exposes enabledEffective=false and fallbackReason=unknown-species");

        // 呼唤未知物种应被干净拒绝
        object resp; CompanionHostAction act;
        Check(bridge.TryHandleCommand("pet|5|3|10|call", out resp, out act) && act == null &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "companion-inactive",
            "Calling unknown-species companion returns companion-inactive without spawning");

        // 修改其他偏好后，磁盘上仍无损保留原始未知 speciesKey 供未来版本恢复！
        Check(bridge.TryHandleCommand("pet|5|3|11|prefs|1|0|reduced|ginger-cream", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && AsLong(AsDict(resp)["rev"]) == 4,
            "Updating prefs while unknown species is stored succeeds");
        var reloaded = new HomeStateStore(dir).Load();
        Check(reloaded.CompanionPrefs.SpeciesKey == "shiba-inu-v2" &&
              !reloaded.CompanionPrefs.EnabledEffective &&
              reloaded.CompanionPrefs.WildlifeMode == "reduced" &&
              reloaded.CompanionPrefs.Appearance == "ginger-cream" &&
              !reloaded.CompanionPrefs.SoundEnabled,
            "Raw unknown speciesKey survives disk write-back losslessly for future versions");
    }

    static void TestFutureSchemaReadOnlyGuard(string root)
    {
        string dir = Path.Combine(root, "future-schema");
        Directory.CreateDirectory(dir);
        string futRaw = "{\"schemaVersion\":1,\"companionPrefs\":{\"schemaVersion\":2,\"enabled\":true,\"speciesKey\":\"orange-cat\",\"nickname\":\"未来橘\",\"futureTrail\":\"sparkle-9\"}}";
        File.WriteAllText(Path.Combine(dir, HomeStateStore.FileName), futRaw, LocalFiles.Utf8);

        var store = new HomeStateStore(dir);
        var env = store.Load();
        Check(env.IsFutureSchemaReadOnly && env.FutureSchemaDiagnostic().IndexOf("CompanionPrefs Schema 2", StringComparison.Ordinal) >= 0,
            "companionPrefs.schemaVersion > 1 sets envelope readOnly with clear diagnostic");
        Check(!store.Save(env), "HomeStateStore.Save refuses lossy write-back for future companionPrefs schema");

        var cStore = new CompanionPrefsStore(store, env);
        var bridge = new CompanionBridge(2, cStore, false);
        var stateDict = AsDict(bridge.BuildCompanionStateMessage(1));
        Check((bool)stateDict["readOnly"] && !String.IsNullOrEmpty((string)stateDict["readOnlyReason"]),
            "companion-state advertises readOnly=true for schemaVersion > 1");

        object resp; CompanionHostAction act;
        Check(bridge.TryHandleCommand("pet|2|0|2|mode|follow", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["readOnly"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "mode command refused under future companionPrefs schema");
        Check(bridge.TryHandleCommand("pet|2|0|3|quiet|1", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "quiet command refused under future companionPrefs schema");
        Check(bridge.TryHandleCommand("pet|2|0|4|prefs|1|1|full|classic-tabby", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "prefs command refused under future companionPrefs schema");
        Check(bridge.TryHandleCommand("pet|2|0|5|nickname", out resp, out act) && act == null &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "native nickname request refused under future companionPrefs schema");
        Check(bridge.TryHandleCommand("pet|2|0|6|nickname|测试", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "inline nickname refused under future companionPrefs schema");
        Check(bridge.TryHandleCommand("pet|2|0|7|note|deer|valley|clear|dawn", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "note command refused under future companionPrefs schema");
        var nativeAck = AsDict(bridge.CommitNativeNickname(8, "新名"));
        Check(!(bool)nativeAck["ok"] && (string)nativeAck["code"] == "readonly-schema",
            "CommitNativeNickname refused under future companionPrefs schema");

        string clearErr;
        Check(!cStore.ClearPersonalData(out clearErr), "ClearPersonalData refused under future schema");
        Check(File.ReadAllText(store.FilePath, LocalFiles.Utf8) == futRaw &&
              store.ExportOptInJson(env) == futRaw,
            "Future schema disk file and opt-in export stay 100% byte-identical");
    }

    static void TestBeforeV131UpgradeBackupAndWriteRollback(string root)
    {
        string dir = Path.Combine(root, "upgrade-v131");
        Directory.CreateDirectory(dir);
        string oldState = "{\"Version\":1,\"DraftTask\":\"v130-work\"}";
        string oldDiary = "{\"Entries\":{}}";
        string oldHome = "{\"schemaVersion\":1,\"revision\":7,\"homeLayout\":{\"schemaVersion\":1,\"roomKey\":\"cabin-study\",\"themeKey\":\"rainy-study\",\"revision\":3,\"slots\":{\"deskLeft\":\"lamp-warm\"}}}";
        File.WriteAllText(Path.Combine(dir, "state.json"), oldState, LocalFiles.Utf8);
        File.WriteAllText(Path.Combine(dir, "three-lines.json"), oldDiary, LocalFiles.Utf8);
        File.WriteAllText(Path.Combine(dir, HomeStateStore.FileName), oldHome, LocalFiles.Utf8);

        var store = new HomeStateStore(dir);
        var env = store.Load();
        Check(!Directory.Exists(store.V131UpgradeSnapshot),
            "Loading pre-1.31 directory does not create before-1.31 backup prematurely");

        var cStore = new CompanionPrefsStore(store, env);
        CompanionMutationResult res;
        Check(cStore.SetMode(1, 0, 1, "follow", out res) && res.Ok,
            "First v1.31 write succeeds");
        Check(Directory.Exists(store.V131UpgradeSnapshot) &&
              File.ReadAllText(Path.Combine(store.V131UpgradeSnapshot, HomeStateStore.FileName), LocalFiles.Utf8) == oldHome &&
              File.ReadAllText(Path.Combine(store.V131UpgradeSnapshot, "state.json"), LocalFiles.Utf8) == oldState &&
              File.ReadAllText(Path.Combine(store.V131UpgradeSnapshot, "three-lines.json"), LocalFiles.Utf8) == oldDiary,
            "upgrade-backups/before-1.31 captures exact pre-1.31 home-state.json, state.json, and three-lines.json");

        // 第二次写入不得覆盖 before-1.31 原始快照
        Check(cStore.SetNickname(1, 1, 2, "橘宝", out res) && res.Ok, "Second v1.31 write succeeds");
        Check(File.ReadAllText(Path.Combine(store.V131UpgradeSnapshot, HomeStateStore.FileName), LocalFiles.Utf8) == oldHome,
            "before-1.31 snapshot is created once and never overwritten by later writes");
        Check(File.ReadAllText(Path.Combine(dir, "state.json"), LocalFiles.Utf8) == oldState,
            "v1.31 companion writes never touch state.json");

        // 模拟写入失败 -> 内存状态、修订号与笔记数严格回滚，且失败的 (session, rev, seq) 不污染去重缓存
        long revBefore = cStore.CurrentPrefs.Revision;
        int envRevBefore = env.Revision;
        string modeBefore = cStore.CurrentPrefs.Mode;
        bool quietBefore = cStore.CurrentPrefs.QuietMode;
        string nickBefore = cStore.CurrentPrefs.Nickname;
        int notesBefore = cStore.CurrentPrefs.NatureNotes.Count;
        string diskBeforeFail = File.ReadAllText(store.FilePath, LocalFiles.Utf8);

        store.AtomicWriteOverride = delegate(string p, byte[] b) { return false; };
        Check(!cStore.SetMode(1, revBefore, 50, "bed", out res) && !res.Ok && res.Code == "write-failed",
            "mode write failure returns write-failed");
        Check(cStore.CurrentPrefs.Mode == modeBefore && cStore.CurrentPrefs.Revision == revBefore && env.Revision == envRevBefore,
            "mode write failure rolls back mode and revision");
        Check(!cStore.SetQuietMode(1, revBefore, 51, true, out res) && !res.Ok && res.Code == "write-failed",
            "quiet write failure returns write-failed");
        Check(cStore.CurrentPrefs.QuietMode == quietBefore && cStore.CurrentPrefs.Revision == revBefore,
            "quiet write failure rolls back quietMode and revision");
        Check(!cStore.SetNickname(1, revBefore, 52, "不应写入", out res) && !res.Ok && res.Code == "write-failed",
            "nickname write failure returns write-failed");
        Check(cStore.CurrentPrefs.Nickname == nickBefore && cStore.CurrentPrefs.Revision == revBefore,
            "nickname write failure rolls back nickname and revision");
        Check(!cStore.RecordNatureNote(1, revBefore, 53, "deer", "valley", "clear", "dawn", "失败回滚", out res) &&
              !res.Ok && res.Code == "write-failed",
            "note write failure returns write-failed");
        Check(cStore.CurrentPrefs.NatureNotes.Count == notesBefore && cStore.CurrentPrefs.Revision == revBefore &&
              File.ReadAllText(store.FilePath, LocalFiles.Utf8) == diskBeforeFail,
            "note write failure rolls back NatureNotes, revision, and leaves disk intact");

        // 恢复磁盘后，重发同一 seq=50 应正常落盘（证明失败未被误记为成功去重）
        store.AtomicWriteOverride = null;
        Check(cStore.SetMode(1, revBefore, 50, "bed", out res) && res.Ok && !res.Duplicate &&
              cStore.CurrentPrefs.Mode == "bed" && cStore.CurrentPrefs.Revision == revBefore + 1,
            "Retry after write failure succeeds cleanly");
    }

    static void TestCommandsIdempotencyQuietModeAndNickname(string root)
    {
        string dir = Path.Combine(root, "commands-dedupe");
        var store = new HomeStateStore(dir);
        int writeCount = 0;
        store.AtomicWriteOverride = delegate(string path, byte[] bytes)
        {
            writeCount++;
            LocalFiles.Atomic(path, bytes);
            return true;
        };

        var env = store.Load();
        var cStore = new CompanionPrefsStore(store, env, delegate { return "2026-12-26"; });
        var bridge = new CompanionBridge(12, cStore, false);
        object resp; CompanionHostAction act;

        // 1. sync 不写盘
        Check(bridge.TryHandleCommand("pet|12|0|1|sync", out resp, out act) && resp != null && act == null &&
              (string)AsDict(resp)["kind"] == "companion-state" && writeCount == 0,
            "sync returns companion-state without writing disk");

        // 2. call 仅运行时，不写盘不涨 rev
        Check(bridge.TryHandleCommand("pet|12|0|2|call", out resp, out act) &&
              act != null && act.Kind == CompanionHostActionKind.CallCompanion &&
              (bool)AsDict(resp)["ok"] && AsLong(AsDict(resp)["rev"]) == 0 && writeCount == 0,
            "call emits CallCompanion host action without mutating disk or revision");

        // 3. mode + 幂等重复投递 (session, rev, seq) 零二次落盘
        string modeCmd = "pet|12|0|10|mode|follow";
        Check(modeCmd.Length <= CompanionBridge.MaxCommandLength, "mode command <= 240 chars");
        Check(bridge.TryHandleCommand(modeCmd, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && !(bool)AsDict(resp)["duplicate"] &&
              AsLong(AsDict(resp)["rev"]) == 1 && writeCount == 1,
            "mode=follow commits once and bumps rev to 1");
        Check(bridge.TryHandleCommand(modeCmd, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["duplicate"] &&
              AsLong(AsDict(resp)["rev"]) == 1 && writeCount == 1,
            "Duplicate (session, rev, seq) mode command is strictly idempotent with 0 extra disk writes");

        // 4. 过期 rev / 错误会话 / 超长命令 / 非法参数均被拦截
        Check(bridge.TryHandleCommand("pet|12|0|11|mode|bed", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "stale-rev" && writeCount == 1,
            "Stale revision rejected without disk write");
        Check(bridge.TryHandleCommand("pet|99|1|12|mode|bed", out resp, out act) && resp == null && act == null,
            "Stale session silently dropped");
        Check(!bridge.TryHandleCommand("pet|12|1|13|nickname|" + new string('a', 240), out resp, out act) && resp == null,
            "Command > 240 chars rejected");
        Check(bridge.TryHandleCommand("pet|12|1|14|mode|fly", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-mode",
            "Invalid mode rejected");

        // 5. prefs 更新（验证 <= 240 字符 + 幂等去重）
        string prefsCmd = "pet|12|1|20|prefs|1|1|reduced|winter-scarf";
        Check(prefsCmd.Length <= CompanionBridge.MaxCommandLength, "prefs command <= 240 chars");
        Check(bridge.TryHandleCommand(prefsCmd, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && AsLong(AsDict(resp)["rev"]) == 2 && writeCount == 2,
            "prefs command updates enabled, sound, wildlifeMode, appearance");
        Check(bridge.TryHandleCommand(prefsCmd, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["duplicate"] && writeCount == 2,
            "Duplicate prefs command is idempotent");
        Check(bridge.TryHandleCommand("pet|12|2|21|prefs|1|1|bad-wild|winter-scarf", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-prefs",
            "Invalid wildlifeMode rejected");

        // 6. nickname：原生对话框请求（5 段）+ 提交 + 内联合法/非法边界（0..24 字符与控制字符）
        Check(bridge.TryHandleCommand("pet|12|2|30|nickname", out resp, out act) &&
              act != null && act.Kind == CompanionHostActionKind.OpenNicknameDialog &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["pendingNative"] && writeCount == 2,
            "5-part nickname command requests native short dialog without writing prematurely");
        var nativeAck = AsDict(bridge.CommitNativeNickname(30, "  炉边小橘  "));
        Check((bool)nativeAck["ok"] && AsLong(nativeAck["rev"]) == 3 &&
              cStore.CurrentPrefs.Nickname == "炉边小橘" && writeCount == 3,
            "CommitNativeNickname trims and persists nickname");
        Check(bridge.TryHandleCommand("pet|12|3|31|nickname|" + new string('猫', 25), out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-nickname" && writeCount == 3,
            "Nickname > 24 chars rejected");
        Check(bridge.TryHandleCommand("pet|12|3|32|nickname|小橘\n换行", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-nickname" && writeCount == 3,
            "Nickname with control chars rejected");
        Check(bridge.TryHandleCommand("pet|12|3|33|nickname|" + new string('橘', 24), out resp, out act) &&
              (bool)AsDict(resp)["ok"] && cStore.CurrentPrefs.Nickname.Length == 24 && writeCount == 4,
            "Inline 24-char nickname accepted");

        // 7. 安静模式一键关闭与恢复（绝不丢失任何既有设置！）
        Check(bridge.TryHandleCommand("pet|12|4|40|quiet|1", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && act != null && act.Kind == CompanionHostActionKind.QuietModeChanged && act.QuietMode &&
              cStore.CurrentPrefs.QuietMode && !cStore.CurrentPrefs.EnabledEffective && !cStore.CurrentPrefs.SoundEffective &&
              cStore.CurrentPrefs.Enabled && cStore.CurrentPrefs.SoundEnabled &&
              cStore.CurrentPrefs.Mode == "follow" && cStore.CurrentPrefs.Appearance == "winter-scarf" &&
              cStore.CurrentPrefs.WildlifeMode == "reduced" && cStore.CurrentPrefs.Nickname.Length == 24,
            "quiet=1 hides and silences companion without losing any saved settings");
        // 安静模式下 call 被拒绝
        Check(bridge.TryHandleCommand("pet|12|5|41|call", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "companion-inactive",
            "call returns companion-inactive while quietMode is active");
        // 退出安静模式瞬间恢复全部设置
        Check(bridge.TryHandleCommand("pet|12|5|42|quiet|0", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && !cStore.CurrentPrefs.QuietMode &&
              cStore.CurrentPrefs.EnabledEffective && cStore.CurrentPrefs.SoundEffective &&
              cStore.CurrentPrefs.Mode == "follow" && cStore.CurrentPrefs.Appearance == "winter-scarf" &&
              cStore.CurrentPrefs.WildlifeMode == "reduced" && cStore.CurrentPrefs.Nickname.Length == 24,
            "quiet=0 restores exact companion settings losslessly");

        // 重启重载校验
        var reloaded = new HomeStateStore(dir).Load();
        Check(reloaded.CompanionPrefs.Revision == 6 &&
              reloaded.CompanionPrefs.Mode == "follow" &&
              reloaded.CompanionPrefs.Appearance == "winter-scarf" &&
              reloaded.CompanionPrefs.WildlifeMode == "reduced" &&
              !reloaded.CompanionPrefs.QuietMode &&
              reloaded.CompanionPrefs.Nickname == new string('橘', 24),
            "All CompanionPrefs changes survive full restart reload");
    }

    static void TestDailyNatureNotesZeroWorkImpactAndMidnight(string root)
    {
        string dir = Path.Combine(root, "nature-notes");
        var store = new HomeStateStore(dir);
        int writeCount = 0;
        store.AtomicWriteOverride = delegate(string path, byte[] bytes)
        {
            writeCount++;
            LocalFiles.Atomic(path, bytes);
            return true;
        };

        string currentDay = "2026-12-26";
        var env = store.Load();
        var cStore = new CompanionPrefsStore(store, env, delegate { return currentDay; });
        var bridge = new CompanionBridge(20, cStore, false);

        // 构造真实 WorkStatistics + TimerEngine 验证观察笔记绝不改变工时、树数或计时状态
        var saved = new SavedState();
        long awake = 0;
        var work = new WorkStatistics(saved.Work, TimeZoneInfo.Utc, delegate { return awake; });
        var timer = new TimerEngine(work, saved.Notebook);
        DateTime t0 = new DateTime(2026, 12, 26, 9, 0, 0, DateTimeKind.Utc);
        timer.StartCountdown(25 * 60000.0, "专注", t0, "论文写作");
        awake += 10 * TimeSpan.TicksPerMinute;
        long ticksBefore = work.TotalTicks;
        int treesBefore = work.TreeCount;
        double remBefore = timer.Remaining(t0.AddMinutes(10));

        object resp; CompanionHostAction act;

        // 1. 当日首次观察 deer -> 落盘 + noteAdded=true
        string noteDeer = "pet|20|0|1|note|deer|valley|clear|dawn|木屋门外林缘的梅花鹿轻轻让路";
        Check(noteDeer.Length <= CompanionBridge.MaxCommandLength, "note command <= 240 chars");
        Check(bridge.TryHandleCommand(noteDeer, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && !(bool)AsDict(resp)["duplicate"] && (bool)AsDict(resp)["noteAdded"] &&
              cStore.CurrentPrefs.NatureNotes.Count == 1 && writeCount == 1,
            "First daily deer observation records 1 NatureNoteEntry");

        // 2. 同日再次观察 deer（全新 seq=2！）-> 严格每日首见去重，零额外落盘，不增条数！
        Check(bridge.TryHandleCommand("pet|20|1|2|note|deer|valley|rain|dusk", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["duplicate"] && !(bool)AsDict(resp)["noteAdded"] &&
              cStore.CurrentPrefs.NatureNotes.Count == 1 && AsLong(AsDict(resp)["rev"]) == 1 && writeCount == 1,
            "Second same-day deer observation is strictly idempotent with 0 extra disk writes");

        // 3. 并发同日不同物种（chickadee，携带旧 rev=0）不因并发冲突丢笔记
        Check(bridge.TryHandleCommand("pet|20|0|3|note|chickadee|porch|mist|day", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && !(bool)AsDict(resp)["duplicate"] && (bool)AsDict(resp)["noteAdded"] &&
              cStore.CurrentPrefs.NatureNotes.Count == 2 && writeCount == 2,
            "Concurrent same-day observation of another species records cleanly without stale-rev loss");

        // 4. 其余 6 种合法观察物种全部通过校验
        string[] otherSpecies = { "orange-cat", "squirrel", "crane", "koi", "fox", "firefly" };
        for (int i = 0; i < otherSpecies.Length; i++)
        {
            string cmd = "pet|20|2|" + (10 + i) + "|note|" + otherSpecies[i] + "|bamboo|after-rain|night";
            Check(bridge.TryHandleCommand(cmd, out resp, out act) &&
                  (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["noteAdded"],
                "Allowed observation species " + otherSpecies[i] + " recorded");
        }
        Check(cStore.CurrentPrefs.NatureNotes.Count == 8, "All 8 allowlisted observation species recorded once on 2026-12-26");

        // 5. 非法物种 / 非法区域 / 非法天气 / 非法时段 / 超长笔记被拒
        Check(bridge.TryHandleCommand("pet|20|8|30|note|dragon|valley|clear|day", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-note",
            "Unknown observation species rejected");
        Check(bridge.TryHandleCommand("pet|20|8|31|note|deer|mars|clear|day", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-note",
            "Unknown regionKey rejected");
        Check(bridge.TryHandleCommand("pet|20|8|32|note|deer|valley|tornado|day", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-note",
            "Unknown weather rejected");
        Check(bridge.TryHandleCommand("pet|20|8|33|note|deer|valley|clear|midnight", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-note",
            "Unknown timeOfDay rejected");
        Check(bridge.TryHandleCommand("pet|20|8|34|note|deer|valley|clear|day|" + new string('鹿', 61), out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "invalid-note",
            "Note > 60 chars rejected");

        // 6. 跨午夜次日（2026-12-27）可重新记录 deer 首见
        currentDay = "2026-12-27";
        Check(bridge.TryHandleCommand("pet|20|8|40|note|deer|sakura|snow|dawn", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["noteAdded"] &&
              cStore.CurrentPrefs.NatureNotes.Count == 9,
            "Next local day allows recording new daily first observation for deer");

        var observedToday = (object[])AsDict(resp)["observedToday"];
        Check(observedToday.Length == 1 && (string)observedToday[0] == "deer",
            "observedToday lists only species observed on current local day");

        // 7. 严格零工时/零种树/零计时影响
        Check(work.TotalTicks == ticksBefore && work.TreeCount == treesBefore &&
              Math.Abs(timer.Remaining(t0.AddMinutes(10)) - remBefore) < 0.001,
            "Recording daily nature notes adds ZERO work minutes, ZERO trees, and never mutates TimerEngine");
    }

    static void TestSampleModePhotoMaskAndRevoke(string root)
    {
        const string cNick = "CANARY_SAMPLE_CAT_701";
        const string cNote = "CANARY_SAMPLE_NOTE_702";
        string dir = Path.Combine(root, "sample-isolation");
        var store = new HomeStateStore(dir);
        int writes = 0;
        store.AtomicWriteOverride = delegate(string path, byte[] bytes)
        {
            writes++;
            LocalFiles.Atomic(path, bytes);
            return true;
        };
        var env = store.Load();
        var cStore = new CompanionPrefsStore(store, env, delegate { return "2026-12-26"; });

        CompanionMutationResult res;
        Check(cStore.SetNickname(1, 0, 1, cNick, out res) && res.Ok, "Seed real nickname canary");
        Check(cStore.RecordNatureNote(1, 1, 2, "fox", "bamboo", "mist", "dusk", cNote, out res) && res.Ok,
            "Seed real nature note canary");
        int writesAfterSeed = writes;

        // 1. 示例模式完全隔离（零真实昵称、零真实笔记、零磁盘写入）
        var sampleBridge = CompanionBridge.CreateSample(77, cStore);
        string sampleStateJson = Serialize(sampleBridge.BuildCompanionStateMessage(1));
        Check(!HomePrivacyGuard.ContainsSensitiveDataLeak(sampleStateJson, env, null, new[] { cNick, cNote }) &&
              sampleStateJson.Contains("\"sampleMode\":true") &&
              sampleStateJson.Contains("\"natureNotes\":[]") &&
              sampleStateJson.Contains("\"nickname\":\"小橘\""),
            "Sample mode companion-state leaks zero real nickname or nature notes");

        object resp; CompanionHostAction act;
        Check(sampleBridge.TryHandleCommand("pet|77|0|2|mode|follow", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "sample-mode" &&
              !Serialize(resp).Contains(cNick) && !Serialize(resp).Contains(cNote) && writes == writesAfterSeed,
            "Sample mode refuses mode persistence without leaking real data");
        Check(sampleBridge.TryHandleCommand("pet|77|0|3|note|deer|valley|clear|day|不应落盘", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "sample-mode" && writes == writesAfterSeed,
            "Sample mode refuses note persistence");
        Check(sampleBridge.TryHandleCommand("pet|77|0|4|call", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && act != null && act.Kind == CompanionHostActionKind.CallCompanion &&
              !Serialize(resp).Contains(cNick) && writes == writesAfterSeed,
            "Sample mode allows runtime call without writing disk or leaking real nickname");

        // 2. 拍照脱敏视图剥离昵称和观察笔记
        var liveBridge = new CompanionBridge(88, cStore, false);
        string photoJson = Serialize(liveBridge.BuildPhotoSafeStateMessage(5));
        Check(photoJson.Contains("\"photoMasked\":true") && photoJson.Contains("\"natureNotes\":[]") &&
              !photoJson.Contains(cNick) && !photoJson.Contains(cNote),
            "Photo-safe companion state strips nickname and nature notes completely");

        // 3. companion-revoke 立即指令清除前端昵称与笔记
        string revokeSampleJson = Serialize(liveBridge.BuildRevokeMessage("sample"));
        Check(revokeSampleJson.Contains("\"kind\":\"companion-revoke\"") &&
              revokeSampleJson.Contains("\"reason\":\"sample\"") &&
              revokeSampleJson.Contains("\"clearNickname\":true") &&
              revokeSampleJson.Contains("\"clearNatureNotes\":true"),
            "companion-revoke payload instructs immediate clear of nickname and nature notes");

        // 4. ClearPersonalData 清理昵称与笔记但保留通用外观/音量/生态模式
        Check(cStore.UpdatePrefs(88, cStore.CurrentPrefs.Revision, 10, true, false, "reduced", "ginger-cream", out res) && res.Ok,
            "Set non-personal companion preferences before privacy clear");
        string clearErr;
        Check(cStore.ClearPersonalData(out clearErr) && String.IsNullOrEmpty(clearErr) &&
              cStore.CurrentPrefs.Nickname == "" && cStore.CurrentPrefs.NatureNotes.Count == 0 &&
              cStore.CurrentPrefs.Appearance == "ginger-cream" &&
              cStore.CurrentPrefs.WildlifeMode == "reduced" &&
              !cStore.CurrentPrefs.SoundEnabled,
            "ClearPersonalData wipes nickname & nature notes while preserving non-personal prefs");
    }

    static void TestT05PrivacyCanariesAndOptInBackup(string root)
    {
        // T05: 唯一金丝雀词写入伙伴昵称、观察笔记与未知物种键，扫描 CloudData / MimoClient / DigestFacts / 默认与显式 DataTransfer
        const string cNick = "CANARY_NICK_V131_801";
        const string cNote = "CANARY_NOTE_V131_802";
        const string cSpecies = "canary-lynx-v131";
        string[] canaries = { cNick, cNote, cSpecies };

        var state = new SavedState();
        state.Notebook.Enabled = true;
        var book = state.EnsureProjectBook();
        bool dup;
        var proj = book.CreateProject("CANARY_PROJ_V131_803", 0, 0, out dup);

        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, delegate { return awake; });
        var timer = new TimerEngine(work, state.Notebook);
        DateTime t = new DateTime(2026, 12, 26, 9, 0, 0, DateTimeKind.Utc);
        timer.StartCountdown(25 * 60000.0, "休息", t, "撰写实验章节");
        awake += 25 * TimeSpan.TicksPerMinute;
        timer.Tick(t.AddMinutes(25));

        var diary = new DiaryBook();
        diary.Entries["2026-12-26"] = new DiaryEntry { Best = "专注完成", Priority = "核对图表" };

        string compDir = Path.Combine(root, "t05-comp");
        Directory.CreateDirectory(compDir);
        string seed = "{\"schemaVersion\":1,\"companionPrefs\":{\"schemaVersion\":1,\"enabled\":true,\"speciesKey\":\"" + cSpecies + "\",\"nickname\":\"" + cNick + "\",\"appearance\":\"winter-scarf\",\"mode\":\"follow\",\"quietMode\":false,\"wildlifeMode\":\"reduced\",\"soundEnabled\":true,\"revision\":1}}";
        File.WriteAllText(Path.Combine(compDir, HomeStateStore.FileName), seed, LocalFiles.Utf8);

        var hStore = new HomeStateStore(compDir);
        var env = hStore.Load();
        var cStore = new CompanionPrefsStore(hStore, env, delegate { return "2026-12-26"; });
        CompanionMutationResult noteRes;
        Check(cStore.RecordNatureNote(1, 1, 1, "crane", "wetland", "mist", "dawn", cNote, out noteRes) && noteRes.Ok,
            "T05 seed companion nature note canary");

        // 1. CloudData（公开与私密）零泄露
        var cloudPublic = CloudData.Capture(state, diary, false);
        var cloudPrivate = CloudData.Capture(state, diary, true);
        Check(!HomePrivacyGuard.ContainsCloudLeak(cloudPublic, env, book, canaries) &&
              !CloudData.ContainsHomeExtensionLeak(cloudPublic, env, book),
            "T05 CloudData public capture leaks zero companion nickname/notes/species");
        Check(!HomePrivacyGuard.ContainsCloudLeak(cloudPrivate, env, book, canaries) &&
              !CloudData.ContainsHomeExtensionLeak(cloudPrivate, env, book),
            "T05 CloudData private capture leaks zero companion nickname/notes/species");

        // 2. DigestFacts / MimoClient 零泄露
        var facts = DigestFacts.Build(work, state.Notebook, new ReportPeriod(ReportKind.Day, t.Date), new DateTimeOffset(t.AddHours(2)), false);
        Check(!MimoClient.ContainsForbiddenHomeData(facts.Text, env, book) &&
              !HomePrivacyGuard.ContainsAnyLeak(facts.Text, env, book, canaries),
            "T05 DigestFacts / MimoClient leaks zero companion nickname/notes/species");

        // 3. 默认 DataTransfer 导出（includeLocalExtensions=false）零泄露，压缩包不含 home-state.json
        string defaultZip = Path.Combine(root, "t05-default.zip");
        var defaultPreview = DataTransfer.ExportPackage(defaultZip, state, diary, false, null, false);
        Check(!defaultPreview.IncludesLocalExtensions, "T05 default DataTransfer excludes local extensions");
        var defaultInsp = DataTransfer.InspectPackage(defaultZip);
        Check(!defaultInsp.IncludesLocalExtensions && defaultInsp.ValidatedHomeJson == null &&
              !HomePrivacyGuard.ContainsAnyLeak(defaultInsp.ValidatedStateJson, env, book, canaries),
            "T05 default DataTransfer inspection leaks zero companion data");
        using (var fs = new FileStream(defaultZip, FileMode.Open, FileAccess.Read, FileShare.Read))
        using (var arc = new ZipArchive(fs, ZipArchiveMode.Read))
        {
            foreach (var entry in arc.Entries)
            {
                using (var sr = new StreamReader(entry.Open(), LocalFiles.Utf8))
                {
                    string body = sr.ReadToEnd();
                    Check(!HomePrivacyGuard.ContainsAnyLeak(body, env, book, canaries),
                        "T05 default ZIP entry " + entry.FullName + " leaks zero companion data");
                }
            }
        }

        // 4. 显式本机备份导出（includeLocalExtensions=true）+ 完整导入无损保留全部伙伴偏好与观察笔记！
        string optInZip = Path.Combine(root, "t05-optin.zip");
        var optInPreview = DataTransfer.ExportPackage(optInZip, state, diary, false, null, false, compDir, true);
        Check(optInPreview.IncludesLocalExtensions && !String.IsNullOrEmpty(optInPreview.ValidatedHomeJson),
            "T05 opt-in DataTransfer exports home-state.json");
        var optInInsp = DataTransfer.InspectPackage(optInZip);
        Check(optInInsp.IncludesLocalExtensions && !optInInsp.FutureHomeSchema &&
              !String.IsNullOrEmpty(optInInsp.ValidatedHomeJson),
            "T05 opt-in DataTransfer inspects companion home-state.json cleanly");

        string restoredDir = Path.Combine(root, "t05-restored");
        DataTransfer.ApplyPackage(optInInsp, restoredDir);
        var restoredEnv = new HomeStateStore(restoredDir).Load();
        Check(restoredEnv.CompanionPrefs != null &&
              restoredEnv.CompanionPrefs.SpeciesKey == cSpecies &&
              !restoredEnv.CompanionPrefs.EnabledEffective &&
              restoredEnv.CompanionPrefs.Nickname == cNick &&
              restoredEnv.CompanionPrefs.Appearance == "winter-scarf" &&
              restoredEnv.CompanionPrefs.Mode == "follow" &&
              restoredEnv.CompanionPrefs.WildlifeMode == "reduced" &&
              restoredEnv.CompanionPrefs.NatureNotes.Count == 1 &&
              restoredEnv.CompanionPrefs.NatureNotes[0].SpeciesKey == "crane" &&
              restoredEnv.CompanionPrefs.NatureNotes[0].RegionKey == "wetland" &&
              restoredEnv.CompanionPrefs.NatureNotes[0].Note == cNote,
            "T05 opt-in local backup + restore preserves CompanionPrefs, unknown speciesKey, and NatureNotes losslessly");
    }
}
