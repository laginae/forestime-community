// SPDX-License-Identifier: MPL-2.0
using System;
using System.Globalization;

namespace Forestime
{
    public enum LeisureHostActionKind
    {
        None = 0,
        PrefsChanged = 1,
        SafeSpotChanged = 2,
        Reset = 3
    }

    public sealed class LeisureHostAction
    {
        public LeisureHostActionKind Kind;
        public int RequestSeq;
        public long ExpectedRevision;
        public bool Enabled = true;
        public bool ReducedMotion;
        public bool AutoCruiseDefault;
        public bool SoundEnabled = true;
        public string AnglingMode = LeisureCatalog.DefaultAnglingMode;
        public string PreferredBoatRoute = LeisureCatalog.DefaultBoatRoute;
        public string PreferredBikeRoute = LeisureCatalog.DefaultBikeRoute;
        public string LastSafeSpot = LeisureCatalog.DefaultSafeSpot;
    }

    // 宿主侧划船、观鱼垂钓与林间骑行桥接器（v1.33 L01-CS / L05-CS）：
    // - 严格解析 <=240 字符 `leisure|<session>|<rev>|<seq>|<op>[|...]` 短命令；
    // - 严格校验会话、修订号、白名单与幂等去重，写入失败完整回滚绝不造假成功；
    // - 维护示例模式与拍照隐私遮罩隔离（剥离 fieldGuide 并复位 lastSafeSpot="cabin-porch"）；
    // - 产出 `leisure-state` / `leisure-ack` / `leisure-revoke` 权威载荷。
    public sealed class LeisureBridge
    {
        public const int SchemaVersion = 1;
        public const int MaxCommandLength = 240;

        public int SessionId { get; private set; }
        public bool SampleMode { get; private set; }
        public bool PhotoPrivacyMasked { get; private set; }
        public LeisurePrefsStore PrefsStore { get; private set; }

        public LeisureBridge(int sessionId, LeisurePrefsStore prefsStore, bool sampleMode = false)
        {
            if (prefsStore == null) throw new ArgumentNullException("prefsStore");
            SessionId = Math.Max(0, sessionId);
            PrefsStore = prefsStore;
            SampleMode = sampleMode;
            PhotoPrivacyMasked = false;
        }

        public static LeisureBridge CreateSample(int sessionId, LeisurePrefsStore prefsStore)
        {
            return new LeisureBridge(sessionId, prefsStore, true);
        }

        public void SetPhotoPrivacyMasked(bool masked)
        {
            PhotoPrivacyMasked = masked;
        }

        public object BuildLeisureStateMessage(int seq = 0)
        {
            string today = PrefsStore.CurrentDateKey();
            if (SampleMode)
            {
                var samplePrefs = BuildSamplePrefs();
                return new
                {
                    kind = "leisure-state",
                    schema = SchemaVersion,
                    session = SessionId,
                    rev = 0L,
                    seq = Math.Max(0, seq),
                    sampleMode = true,
                    readOnly = true,
                    readOnlyReason = "示例模式仅供预览，不写入真实漫游偏好或图鉴。",
                    photoMasked = false,
                    todayDateKey = today,
                    prefs = samplePrefs.ToPrefsPayloadObject(false),
                    fieldGuide = new object[0],
                    fieldGuideCount = 0,
                    fieldGuideCap = LeisureCatalog.MaxFieldGuideEntries,
                    catalog = LeisureCatalog.BuildCatalogPayload()
                };
            }

            if (PhotoPrivacyMasked)
                return BuildPhotoSafeStateMessage(seq);

            var current = PrefsStore.CurrentPrefs;
            return new
            {
                kind = "leisure-state",
                schema = SchemaVersion,
                session = SessionId,
                rev = current.Revision,
                seq = Math.Max(0, seq),
                sampleMode = false,
                readOnly = PrefsStore.IsReadOnly,
                readOnlyReason = PrefsStore.ReadOnlyReason ?? "",
                photoMasked = false,
                todayDateKey = today,
                prefs = current.ToPrefsPayloadObject(false),
                fieldGuide = current.BuildFieldGuidePayload(false),
                fieldGuideCount = current.FieldGuideCount,
                fieldGuideCap = LeisureCatalog.MaxFieldGuideEntries,
                catalog = LeisureCatalog.BuildCatalogPayload()
            };
        }

        // 拍照脱敏视图：保留画面相关的非隐私偏好，彻底清空 fieldGuide 并复位 lastSafeSpot="cabin-porch"。
        public object BuildPhotoSafeStateMessage(int seq = 0)
        {
            string today = PrefsStore.CurrentDateKey();
            var prefs = SampleMode ? BuildSamplePrefs() : PrefsStore.CurrentPrefs;
            return new
            {
                kind = "leisure-state",
                schema = SchemaVersion,
                session = SessionId,
                rev = SampleMode ? 0L : prefs.Revision,
                seq = Math.Max(0, seq),
                sampleMode = SampleMode,
                readOnly = true,
                readOnlyReason = "",
                photoMasked = true,
                todayDateKey = today,
                prefs = prefs.ToPrefsPayloadObject(true),
                fieldGuide = new object[0],
                fieldGuideCount = 0,
                fieldGuideCap = LeisureCatalog.MaxFieldGuideEntries,
                catalog = LeisureCatalog.BuildCatalogPayload()
            };
        }

        public object BuildRevokeMessage(string reason)
        {
            string norm = reason == "sample" || reason == "photo" || reason == "privacy" || reason == "clear" || reason == "reset"
                ? reason
                : "privacy";
            return new
            {
                kind = "leisure-revoke",
                schema = SchemaVersion,
                session = SessionId,
                reason = norm,
                clearFieldGuide = true,
                resetSafeSpot = true
            };
        }

        public bool TryHandleCommand(string message, out object response, out LeisureHostAction action)
        {
            response = null;
            action = null;
            if (String.IsNullOrEmpty(message) || message.Length > MaxCommandLength) return false;
            if (!message.StartsWith("leisure|", StringComparison.Ordinal)) return false;

            // leisure|<session>|<rev>|<seq>|<op>[|...]
            string[] parts = message.Split('|');
            if (parts.Length < 5) return true;

            int sess, seq;
            long rev;
            if (!TryParseNonNegInt(parts[1], Int32.MaxValue, out sess) ||
                !TryParseNonNegLong(parts[2], out rev) ||
                !TryParseNonNegInt(parts[3], Int32.MaxValue, out seq))
                return true;

            if (sess != SessionId) return true; // 过期或跨会话命令静默丢弃

            string op = parts[4];
            if (op == "sync")
            {
                if (parts.Length != 5) return true;
                response = BuildLeisureStateMessage(seq);
                return true;
            }

            if (SampleMode)
            {
                response = BuildSampleAck(op, seq, false, "sample-mode", "示例模式仅用于预览，不保存漫游偏好或图鉴记录。");
                return true;
            }

            if (op == "prefs")
            {
                // leisure|<session>|<rev>|<seq>|prefs|<enabled01>|<reduced01>|<autoCruise01>|<sound01>|<anglingMode>|<boatRoute>|<bikeRoute>
                if (parts.Length != 12 ||
                    (parts[5] != "0" && parts[5] != "1") ||
                    (parts[6] != "0" && parts[6] != "1") ||
                    (parts[7] != "0" && parts[7] != "1") ||
                    (parts[8] != "0" && parts[8] != "1"))
                {
                    response = BuildAck(op, PrefsStore.CurrentPrefs.Revision, seq, false, false, PrefsStore.IsReadOnly, false,
                        "invalid-prefs", "漫游偏好命令格式无效。", PrefsStore.CurrentPrefs);
                    return true;
                }
                bool enabled = parts[5] == "1";
                bool reduced = parts[6] == "1";
                bool autoCruise = parts[7] == "1";
                bool sound = parts[8] == "1";
                string anglingMode = parts[9];
                string boatRoute = parts[10];
                string bikeRoute = parts[11];

                LeisureMutationResult res;
                if (PrefsStore.UpdatePrefs(sess, rev, seq, enabled, reduced, autoCruise, sound, anglingMode, boatRoute, bikeRoute, out res) &&
                    !res.Duplicate)
                {
                    action = new LeisureHostAction
                    {
                        Kind = LeisureHostActionKind.PrefsChanged,
                        RequestSeq = seq,
                        ExpectedRevision = res.Revision,
                        Enabled = enabled,
                        ReducedMotion = reduced,
                        AutoCruiseDefault = autoCruise,
                        SoundEnabled = sound,
                        AnglingMode = anglingMode,
                        PreferredBoatRoute = boatRoute,
                        PreferredBikeRoute = bikeRoute,
                        LastSafeSpot = res.Prefs == null ? LeisureCatalog.DefaultSafeSpot : res.Prefs.LastSafeSpot
                    };
                }
                response = BuildAckFromResult(seq, res);
                return true;
            }

            if (op == "guide")
            {
                // leisure|<session>|<rev>|<seq>|guide|<kind:boat|fish|bike>|<entryKey>|<regionKey>|<season>
                if (parts.Length != 9)
                {
                    response = BuildAck(op, PrefsStore.CurrentPrefs.Revision, seq, false, false, PrefsStore.IsReadOnly, false,
                        "invalid-guide", "漫游图鉴命令格式无效。", PrefsStore.CurrentPrefs);
                    return true;
                }
                LeisureMutationResult res;
                PrefsStore.RecordFieldGuide(sess, rev, seq, parts[5], parts[6], parts[7], parts[8], out res);
                response = BuildAckFromResult(seq, res);
                return true;
            }

            if (op == "safe")
            {
                // leisure|<session>|<rev>|<seq>|safe|<spotKey>
                if (parts.Length != 6)
                {
                    response = BuildAck(op, PrefsStore.CurrentPrefs.Revision, seq, false, false, PrefsStore.IsReadOnly, false,
                        "invalid-safe-spot", "安全落脚点命令格式无效。", PrefsStore.CurrentPrefs);
                    return true;
                }
                LeisureMutationResult res;
                if (PrefsStore.RecordSafeSpot(sess, rev, seq, parts[5], out res) && !res.Duplicate)
                {
                    action = new LeisureHostAction
                    {
                        Kind = LeisureHostActionKind.SafeSpotChanged,
                        RequestSeq = seq,
                        ExpectedRevision = res.Revision,
                        Enabled = res.Prefs == null || res.Prefs.Enabled,
                        ReducedMotion = res.Prefs != null && res.Prefs.ReducedMotion,
                        AutoCruiseDefault = res.Prefs != null && res.Prefs.AutoCruiseDefault,
                        SoundEnabled = res.Prefs == null || res.Prefs.SoundEnabled,
                        AnglingMode = res.Prefs == null ? LeisureCatalog.DefaultAnglingMode : res.Prefs.AnglingMode,
                        PreferredBoatRoute = res.Prefs == null ? LeisureCatalog.DefaultBoatRoute : res.Prefs.PreferredBoatRoute,
                        PreferredBikeRoute = res.Prefs == null ? LeisureCatalog.DefaultBikeRoute : res.Prefs.PreferredBikeRoute,
                        LastSafeSpot = res.Prefs == null ? LeisureCatalog.DefaultSafeSpot : res.Prefs.LastSafeSpot
                    };
                }
                response = BuildAckFromResult(seq, res);
                return true;
            }

            if (op == "reset")
            {
                // leisure|<session>|<rev>|<seq>|reset
                if (parts.Length != 5)
                {
                    response = BuildInvalidCmdAck(op, seq, "重置漫游偏好命令格式无效。");
                    return true;
                }
                LeisureMutationResult res;
                if (PrefsStore.ResetPrefs(sess, rev, seq, out res) && !res.Duplicate)
                {
                    action = new LeisureHostAction
                    {
                        Kind = LeisureHostActionKind.Reset,
                        RequestSeq = seq,
                        ExpectedRevision = res.Revision,
                        Enabled = true,
                        ReducedMotion = false,
                        AutoCruiseDefault = false,
                        SoundEnabled = true,
                        AnglingMode = LeisureCatalog.DefaultAnglingMode,
                        PreferredBoatRoute = LeisureCatalog.DefaultBoatRoute,
                        PreferredBikeRoute = LeisureCatalog.DefaultBikeRoute,
                        LastSafeSpot = LeisureCatalog.DefaultSafeSpot
                    };
                }
                response = BuildAckFromResult(seq, res);
                return true;
            }

            response = BuildInvalidCmdAck(op, seq, "未知的漫游活动操作。");
            return true;
        }

        public object CommitNativeEnabled(int seq, bool enabled)
        {
            if (SampleMode)
                return BuildSampleAck("prefs", seq, false, "sample-mode", "示例模式不保存漫游偏好。");
            LeisureMutationResult res;
            PrefsStore.SetEnabledNative(enabled, out res);
            return BuildAckFromResult(seq, res);
        }

        public object CommitNativeReducedMotion(int seq, bool reducedMotion)
        {
            if (SampleMode)
                return BuildSampleAck("prefs", seq, false, "sample-mode", "示例模式不保存漫游偏好。");
            LeisureMutationResult res;
            PrefsStore.SetReducedMotionNative(reducedMotion, out res);
            return BuildAckFromResult(seq, res);
        }

        static LeisurePrefs BuildSamplePrefs()
        {
            var sample = new LeisurePrefs();
            sample.Normalize();
            sample.Revision = 0;
            sample.UpdatedUtcTicks = 0;
            return sample;
        }

        object BuildInvalidCmdAck(string op, int seq, string message)
        {
            if (SampleMode) return BuildSampleAck(op, seq, false, "invalid-cmd", message);
            var cur = PrefsStore.CurrentPrefs;
            return BuildAck(op, cur.Revision, seq, false, false, PrefsStore.IsReadOnly, false, "invalid-cmd", message, cur);
        }

        object BuildSampleAck(string op, int seq, bool ok, string code, string message)
        {
            var samplePrefs = BuildSamplePrefs();
            string today = PrefsStore.CurrentDateKey();
            return new
            {
                kind = "leisure-ack",
                schema = SchemaVersion,
                session = SessionId,
                rev = 0L,
                seq = Math.Max(0, seq),
                op = op ?? "",
                ok = ok,
                duplicate = false,
                readOnly = true,
                entryAdded = false,
                code = code ?? "",
                message = message ?? "",
                prefs = samplePrefs.ToPrefsPayloadObject(false),
                fieldGuide = new object[0],
                fieldGuideCount = 0,
                todayDateKey = today
            };
        }

        object BuildAckFromResult(int seq, LeisureMutationResult res)
        {
            return BuildAck(res.Op, res.Revision, seq, res.Ok, res.Duplicate, res.ReadOnly, res.EntryAdded, res.Code, res.Message, res.Prefs);
        }

        object BuildAck(
            string op,
            long rev,
            int seq,
            bool ok,
            bool duplicate,
            bool readOnly,
            bool entryAdded,
            string code,
            string message,
            LeisurePrefs prefs)
        {
            var effectivePrefs = prefs ?? PrefsStore.CurrentPrefs;
            string today = PrefsStore.CurrentDateKey();
            bool masked = PhotoPrivacyMasked;
            return new
            {
                kind = "leisure-ack",
                schema = SchemaVersion,
                session = SessionId,
                rev = rev,
                seq = Math.Max(0, seq),
                op = op ?? "",
                ok = ok,
                duplicate = duplicate,
                readOnly = readOnly,
                entryAdded = entryAdded,
                code = code ?? "",
                message = message ?? "",
                prefs = effectivePrefs.ToPrefsPayloadObject(masked),
                fieldGuide = effectivePrefs.BuildFieldGuidePayload(masked),
                fieldGuideCount = masked ? 0 : effectivePrefs.FieldGuideCount,
                todayDateKey = today
            };
        }

        static bool TryParseNonNegInt(string raw, int max, out int value)
        {
            value = 0;
            if (String.IsNullOrEmpty(raw) || raw.Length > 10) return false;
            for (int i = 0; i < raw.Length; i++)
                if (raw[i] < '0' || raw[i] > '9') return false;
            return Int32.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out value) && value >= 0 && value <= max;
        }

        static bool TryParseNonNegLong(string raw, out long value)
        {
            value = 0;
            if (String.IsNullOrEmpty(raw) || raw.Length > 19) return false;
            for (int i = 0; i < raw.Length; i++)
                if (raw[i] < '0' || raw[i] > '9') return false;
            return Int64.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out value) && value >= 0;
        }
    }
}
