// SPDX-License-Identifier: MPL-2.0
using System;
using System.Globalization;

namespace Forestime
{
    public enum CompanionHostActionKind
    {
        None = 0,
        OpenNicknameDialog = 1,
        CallCompanion = 2,
        QuietModeChanged = 3
    }

    public sealed class CompanionHostAction
    {
        public CompanionHostActionKind Kind;
        public int RequestSeq;
        public long ExpectedRevision;
        public bool QuietMode;
        public string CurrentNickname = "";
    }

    // 宿主侧桌面陪伴与自然观察笔记桥接器（v1.31 P04-CS）：
    // 解析 <=240 字符短命令、严格校验会话/修订号/白名单、处理示例模式隔离、拍照隐私遮罩与原生昵称对话框。
    public sealed class CompanionBridge
    {
        public const int SchemaVersion = 1;
        public const int MaxCommandLength = 240;

        public int SessionId { get; private set; }
        public bool SampleMode { get; private set; }
        public bool PhotoPrivacyMasked { get; private set; }
        public CompanionPrefsStore PrefsStore { get; private set; }

        public CompanionBridge(int sessionId, CompanionPrefsStore prefsStore, bool sampleMode = false)
        {
            if (prefsStore == null) throw new ArgumentNullException("prefsStore");
            SessionId = Math.Max(0, sessionId);
            PrefsStore = prefsStore;
            SampleMode = sampleMode;
            PhotoPrivacyMasked = false;
        }

        public static CompanionBridge CreateSample(int sessionId, CompanionPrefsStore prefsStore)
        {
            return new CompanionBridge(sessionId, prefsStore, true);
        }

        public void SetPhotoPrivacyMasked(bool masked)
        {
            PhotoPrivacyMasked = masked;
        }

        public object BuildCompanionStateMessage(int seq = 0)
        {
            string today = PrefsStore.CurrentDateKey();
            if (SampleMode)
            {
                var samplePrefs = BuildSamplePrefs();
                return new
                {
                    kind = "companion-state",
                    schema = SchemaVersion,
                    session = SessionId,
                    rev = 0L,
                    seq = Math.Max(0, seq),
                    sampleMode = true,
                    readOnly = true,
                    readOnlyReason = "示例模式仅供预览，不写入真实存档。",
                    photoMasked = false,
                    prefs = samplePrefs.ToPrefsPayloadObject(false),
                    natureNotes = new object[0],
                    todayDateKey = today,
                    observedToday = new string[0],
                    catalog = CompanionCatalog.BuildCatalogPayload()
                };
            }

            if (PhotoPrivacyMasked)
                return BuildPhotoSafeStateMessage(seq);

            var current = PrefsStore.CurrentPrefs;
            return new
            {
                kind = "companion-state",
                schema = SchemaVersion,
                session = SessionId,
                rev = current.Revision,
                seq = Math.Max(0, seq),
                sampleMode = false,
                readOnly = PrefsStore.IsReadOnly,
                readOnlyReason = PrefsStore.ReadOnlyReason ?? "",
                photoMasked = false,
                prefs = current.ToPrefsPayloadObject(false),
                natureNotes = current.BuildNatureNotesPayload(false),
                todayDateKey = today,
                observedToday = current.BuildObservedToday(today),
                catalog = CompanionCatalog.BuildCatalogPayload()
            };
        }

        // 拍照脱敏视图：保留外观与显示状态，彻底剥离真实昵称与纸质自然笔记，防止任何私人文本进入留影/分享。
        public object BuildPhotoSafeStateMessage(int seq = 0)
        {
            string today = PrefsStore.CurrentDateKey();
            var prefs = SampleMode ? BuildSamplePrefs() : PrefsStore.CurrentPrefs;
            return new
            {
                kind = "companion-state",
                schema = SchemaVersion,
                session = SessionId,
                rev = SampleMode ? 0L : prefs.Revision,
                seq = Math.Max(0, seq),
                sampleMode = SampleMode,
                readOnly = true,
                readOnlyReason = "",
                photoMasked = true,
                prefs = prefs.ToPrefsPayloadObject(true),
                natureNotes = new object[0],
                todayDateKey = today,
                observedToday = new string[0],
                catalog = CompanionCatalog.BuildCatalogPayload()
            };
        }

        public object BuildRevokeMessage(string reason)
        {
            string norm = reason == "sample" || reason == "privacy" || reason == "clear" || reason == "photo" || reason == "reset"
                ? reason
                : "privacy";
            return new
            {
                kind = "companion-revoke",
                schema = SchemaVersion,
                session = SessionId,
                reason = norm,
                clearNickname = true,
                clearNatureNotes = true
            };
        }

        public bool TryHandleCommand(string message, out object response, out CompanionHostAction action)
        {
            response = null;
            action = null;
            if (String.IsNullOrEmpty(message) || message.Length > MaxCommandLength) return false;
            if (!message.StartsWith("pet|", StringComparison.Ordinal)) return false;

            // pet|<session>|<rev>|<seq>|<op>[|...]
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
                response = BuildCompanionStateMessage(seq);
                return true;
            }

            if (op == "call")
            {
                if (parts.Length != 5)
                {
                    response = BuildInvalidCmdAck(op, seq, "呼唤命令格式无效。");
                    return true;
                }
                if (SampleMode)
                {
                    action = new CompanionHostAction
                    {
                        Kind = CompanionHostActionKind.CallCompanion,
                        RequestSeq = seq,
                        ExpectedRevision = 0
                    };
                    response = BuildSampleAck(op, seq, true, "", "小橘正在赶来。");
                    return true;
                }
                var cur = PrefsStore.CurrentPrefs;
                if (!cur.EnabledEffective)
                {
                    response = BuildAck(op, cur.Revision, seq, false, false, PrefsStore.IsReadOnly, false, false,
                        "companion-inactive", InactiveReasonMessage(cur), cur);
                    return true;
                }
                action = new CompanionHostAction
                {
                    Kind = CompanionHostActionKind.CallCompanion,
                    RequestSeq = seq,
                    ExpectedRevision = cur.Revision
                };
                response = BuildAck(op, cur.Revision, seq, true, false, PrefsStore.IsReadOnly, false, false,
                    "", "已呼唤伙伴前往当前附近位置。", cur);
                return true;
            }

            if (SampleMode)
            {
                response = BuildSampleAck(op, seq, false, "sample-mode", "示例模式仅用于预览，不保存伙伴改动。");
                return true;
            }

            if (op == "mode")
            {
                if (parts.Length != 6)
                {
                    response = BuildInvalidCmdAck(op, seq, "互动模式命令格式无效。");
                    return true;
                }
                CompanionMutationResult res;
                PrefsStore.SetMode(sess, rev, seq, parts[5], out res);
                response = BuildAckFromResult(seq, res);
                return true;
            }

            if (op == "quiet")
            {
                if (parts.Length != 6 || (parts[5] != "0" && parts[5] != "1"))
                {
                    response = BuildAck(op, PrefsStore.CurrentPrefs.Revision, seq, false, false, PrefsStore.IsReadOnly, false, false,
                        "invalid-quiet", "安静模式参数须为 0 或 1。", PrefsStore.CurrentPrefs);
                    return true;
                }
                bool nextQuiet = parts[5] == "1";
                CompanionMutationResult res;
                if (PrefsStore.SetQuietMode(sess, rev, seq, nextQuiet, out res) && !res.Duplicate)
                {
                    action = new CompanionHostAction
                    {
                        Kind = CompanionHostActionKind.QuietModeChanged,
                        RequestSeq = seq,
                        ExpectedRevision = res.Revision,
                        QuietMode = nextQuiet
                    };
                }
                response = BuildAckFromResult(seq, res);
                return true;
            }

            if (op == "prefs")
            {
                // pet|<session>|<rev>|<seq>|prefs|<enabled01>|<sound01>|<wildlifeMode>|<appearance>
                if (parts.Length != 9 || (parts[5] != "0" && parts[5] != "1") || (parts[6] != "0" && parts[6] != "1"))
                {
                    response = BuildAck(op, PrefsStore.CurrentPrefs.Revision, seq, false, false, PrefsStore.IsReadOnly, false, false,
                        "invalid-prefs", "伙伴偏好命令格式无效。", PrefsStore.CurrentPrefs);
                    return true;
                }
                CompanionMutationResult res;
                PrefsStore.UpdatePrefs(sess, rev, seq, parts[5] == "1", parts[6] == "1", parts[7], parts[8], out res);
                response = BuildAckFromResult(seq, res);
                return true;
            }

            if (op == "nickname")
            {
                // pet|<session>|<rev>|<seq>|nickname (原生输入对话框) 或 pet|<session>|<rev>|<seq>|nickname|<shortText>
                if (parts.Length == 5)
                {
                    var cur = PrefsStore.CurrentPrefs;
                    if (PrefsStore.IsReadOnly)
                    {
                        response = BuildAck(op, cur.Revision, seq, false, false, true, false, false,
                            "readonly-schema", PrefsStore.ReadOnlyReason ?? "", cur);
                        return true;
                    }
                    action = new CompanionHostAction
                    {
                        Kind = CompanionHostActionKind.OpenNicknameDialog,
                        RequestSeq = seq,
                        ExpectedRevision = rev,
                        CurrentNickname = cur.Nickname ?? ""
                    };
                    response = BuildAck(op, cur.Revision, seq, true, false, false, true, false,
                        "", "请在原生对话框中输入伙伴昵称。", cur);
                    return true;
                }
                if (parts.Length == 6)
                {
                    CompanionMutationResult res;
                    PrefsStore.SetNickname(sess, rev, seq, parts[5], out res);
                    response = BuildAckFromResult(seq, res);
                    return true;
                }
                response = BuildInvalidCmdAck(op, seq, "昵称命令格式无效。");
                return true;
            }

            if (op == "note")
            {
                // pet|<session>|<rev>|<seq>|note|<speciesKey>|<regionKey>|<weather>|<timeOfDay>[|<shortNote>]
                if (parts.Length != 9 && parts.Length != 10)
                {
                    response = BuildAck(op, PrefsStore.CurrentPrefs.Revision, seq, false, false, PrefsStore.IsReadOnly, false, false,
                        "invalid-note", "自然观察记录命令格式无效。", PrefsStore.CurrentPrefs);
                    return true;
                }
                string noteText = parts.Length == 10 ? parts[9] : "";
                CompanionMutationResult res;
                PrefsStore.RecordNatureNote(sess, rev, seq, parts[5], parts[6], parts[7], parts[8], noteText, out res);
                response = BuildAckFromResult(seq, res);
                return true;
            }

            response = BuildInvalidCmdAck(op, seq, "未知的伙伴操作。");
            return true;
        }

        public object CommitNativeNickname(int seq, string rawNickname)
        {
            if (SampleMode)
                return BuildSampleAck("nickname", seq, false, "sample-mode", "示例模式不保存伙伴昵称。");
            CompanionMutationResult res;
            PrefsStore.SetNicknameNative(rawNickname, out res);
            return BuildAckFromResult(seq, res);
        }

        static CompanionPrefs BuildSamplePrefs()
        {
            var sample = new CompanionPrefs();
            sample.Normalize();
            sample.Revision = 0;
            sample.UpdatedUtcTicks = 0;
            return sample;
        }

        static string InactiveReasonMessage(CompanionPrefs prefs)
        {
            if (!prefs.IsSpeciesKnown) return "当前伙伴物种来自更新的版本，暂不支持呼唤。";
            if (prefs.QuietMode) return "安静模式已开启，退出安静模式后可再呼唤伙伴。";
            return "伙伴陪伴已关闭，开启后可再呼唤伙伴。";
        }

        object BuildInvalidCmdAck(string op, int seq, string message)
        {
            if (SampleMode) return BuildSampleAck(op, seq, false, "invalid-cmd", message);
            var cur = PrefsStore.CurrentPrefs;
            return BuildAck(op, cur.Revision, seq, false, false, PrefsStore.IsReadOnly, false, false, "invalid-cmd", message, cur);
        }

        object BuildSampleAck(string op, int seq, bool ok, string code, string message)
        {
            var samplePrefs = BuildSamplePrefs();
            string today = PrefsStore.CurrentDateKey();
            return new
            {
                kind = "companion-ack",
                schema = SchemaVersion,
                session = SessionId,
                rev = 0L,
                seq = Math.Max(0, seq),
                op = op ?? "",
                ok = ok,
                duplicate = false,
                readOnly = true,
                pendingNative = false,
                noteAdded = false,
                code = code ?? "",
                message = message ?? "",
                prefs = samplePrefs.ToPrefsPayloadObject(false),
                natureNotes = new object[0],
                todayDateKey = today,
                observedToday = new string[0]
            };
        }

        object BuildAckFromResult(int seq, CompanionMutationResult res)
        {
            return BuildAck(res.Op, res.Revision, seq, res.Ok, res.Duplicate, res.ReadOnly, false, res.NoteAdded, res.Code, res.Message, res.Prefs);
        }

        object BuildAck(
            string op,
            long rev,
            int seq,
            bool ok,
            bool duplicate,
            bool readOnly,
            bool pendingNative,
            bool noteAdded,
            string code,
            string message,
            CompanionPrefs prefs)
        {
            var effectivePrefs = prefs ?? PrefsStore.CurrentPrefs;
            string today = PrefsStore.CurrentDateKey();
            bool masked = PhotoPrivacyMasked;
            return new
            {
                kind = "companion-ack",
                schema = SchemaVersion,
                session = SessionId,
                rev = rev,
                seq = Math.Max(0, seq),
                op = op ?? "",
                ok = ok,
                duplicate = duplicate,
                readOnly = readOnly,
                pendingNative = pendingNative,
                noteAdded = noteAdded,
                code = code ?? "",
                message = message ?? "",
                prefs = effectivePrefs.ToPrefsPayloadObject(masked),
                natureNotes = effectivePrefs.BuildNatureNotesPayload(masked),
                todayDateKey = today,
                observedToday = masked ? new string[0] : effectivePrefs.BuildObservedToday(today)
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
