// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;

namespace Forestime
{
    public enum ReadingHostActionKind
    {
        None = 0,
        OpenMottoEditor = 1,
        ContinueInMini = 2,
        FavoriteChanged = 3,
        PrefsChanged = 4
    }

    public sealed class ReadingHostAction
    {
        public ReadingHostActionKind Kind;
        public int RequestSeq;
        public long ExpectedRevision;
        public string CardKey = "";
        public bool Favorite;
        public bool ShanshuiStyleEnabled = true;
        public bool DailyLimitEnabled = true;
        public int DailyCap = ReadingPrefs.DefaultDailyCap;
    }

    // 宿主侧东方山水、书院与记忆系统桥接器（v1.32 R04-CS）：
    // - 严格解析 <=240 字符 5..8 段 `read|<session>|<rev>|<seq>|<op>[|...]` 短命令；
    // - 严格避让既有个人图书馆 4 段 `read|<atlasRev>|<kind>|<key>`（parts.Length < 5 时返回 false 放行！）；
    // - 维护示例模式与拍照脱敏隔离（仅暴露未改写的内置经典，彻底屏蔽自定义卡片与复习记录）；
    // - 产出 `reading-state` / `reading-ack` / `reading-revoke` 权威载荷。
    public sealed class ReadingBridge
    {
        public const int SchemaVersion = 1;
        public const int MaxCommandLength = 240;

        public int SessionId { get; private set; }
        public bool SampleMode { get; private set; }
        public bool PhotoPrivacyMasked { get; private set; }
        public ReadingStore Store { get; private set; }

        // 示例模式下的纯运行时临时游标（零落盘、零读取真实用户数据）
        string sampleActiveGroupKey = ReadingCatalog.GroupPrajna;
        string samplePavilionCardKey = "";
        string sampleAcademyCardKey = "";

        public ReadingBridge(int sessionId, ReadingStore store, bool sampleMode = false)
        {
            if (store == null) throw new ArgumentNullException("store");
            SessionId = Math.Max(0, sessionId);
            Store = store;
            SampleMode = sampleMode;
            PhotoPrivacyMasked = false;
        }

        public static ReadingBridge CreateSample(int sessionId, ReadingStore store)
        {
            return new ReadingBridge(sessionId, store, true);
        }

        public void SetPhotoPrivacyMasked(bool masked)
        {
            PhotoPrivacyMasked = masked;
        }

        public object BuildReadingStateMessage(int seq = 0)
        {
            if (SampleMode)
                return BuildSafeStateMessage(seq, true, false, "示例模式仅供预览，不写入真实复习记录。");
            if (PhotoPrivacyMasked)
                return BuildPhotoSafeStateMessage(seq);

            List<ResolvedReadingGroup> groups;
            List<ResolvedReadingCard> cards;
            ReadingDailySummary summary;
            List<string> dueKeys, queueKeys;
            Store.ResolveAll(out groups, out cards, out summary, out dueKeys, out queueKeys, false);

            var current = Store.CurrentState;
            var prefs = current.Prefs ?? new ReadingPrefs();
            return new
            {
                kind = "reading-state",
                schema = SchemaVersion,
                session = SessionId,
                rev = current.Revision,
                seq = Math.Max(0, seq),
                sampleMode = false,
                readOnly = Store.IsReadOnly,
                readOnlyReason = Store.ReadOnlyReason ?? "",
                photoMasked = false,
                todayDateKey = summary.TodayDateKey,
                prefs = prefs.ToPayloadObject(),
                dailySummary = summary.ToPayloadObject(),
                canUndo = Store.CanUndo,
                dueCardKeys = dueKeys.ToArray(),
                todayQueueCardKeys = queueKeys.ToArray(),
                groups = MapGroups(groups),
                cards = MapCards(cards),
                catalog = ReadingCatalog.BuildCatalogPayload()
            };
        }

        // 拍照脱敏视图：彻底剔除自定义卡片、用户改写、个人收藏与复习记录，仅展示安全内置经典。
        public object BuildPhotoSafeStateMessage(int seq = 0)
        {
            return BuildSafeStateMessage(seq, SampleMode, true, "");
        }

        public object BuildRevokeMessage(string reason)
        {
            string norm = reason == "sample" || reason == "photo" || reason == "privacy" || reason == "clear" || reason == "reset"
                ? reason
                : "privacy";
            return new
            {
                kind = "reading-revoke",
                schema = SchemaVersion,
                session = SessionId,
                reason = norm,
                clearCustomCards = true,
                clearReviews = true,
                clearFavorites = true
            };
        }

        public bool TryHandleCommand(string message, out object response, out ReadingHostAction action)
        {
            response = null;
            action = null;
            if (String.IsNullOrEmpty(message) || message.Length > MaxCommandLength) return false;
            if (!message.StartsWith("read|", StringComparison.Ordinal)) return false;

            // 关键兼容规则：旧版个人图书馆使用 4 段 `read|<atlasRev>|<kind>|<key>`，
            // 仅拦截 5 段及以上的 v1.32 书院命令 `read|<session>|<rev>|<seq>|<op>[|...]`！
            string[] parts = message.Split('|');
            if (parts.Length < 5) return false;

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
                response = BuildReadingStateMessage(seq);
                return true;
            }

            if (SampleMode)
                return HandleSampleCommand(parts, op, seq, out response);

            if (op == "select")
            {
                // read|<session>|<rev>|<seq>|select|<surface:pavilion|academy>|<cardKey>
                if (parts.Length != 7)
                {
                    response = BuildInvalidCmdAck(op, seq, "切卡命令格式无效。");
                    return true;
                }
                ReadingMutationResult res;
                Store.SelectCard(sess, rev, seq, parts[5], parts[6], out res);
                response = BuildAckFromResult(seq, res, false);
                return true;
            }

            if (op == "group")
            {
                // read|<session>|<rev>|<seq>|group|<groupKey>
                if (parts.Length != 6)
                {
                    response = BuildInvalidCmdAck(op, seq, "分组命令格式无效。");
                    return true;
                }
                ReadingMutationResult res;
                Store.SelectGroup(sess, rev, seq, parts[5], out res);
                response = BuildAckFromResult(seq, res, false);
                return true;
            }

            if (op == "favorite")
            {
                // read|<session>|<rev>|<seq>|favorite|<cardKey>|<0|1>
                if (parts.Length != 7 || (parts[6] != "0" && parts[6] != "1"))
                {
                    response = BuildInvalidCmdAck(op, seq, "收藏命令参数须为 0 或 1。");
                    return true;
                }
                bool fav = parts[6] == "1";
                ReadingMutationResult res;
                if (Store.SetFavorite(sess, rev, seq, parts[5], fav, out res) && !res.Duplicate)
                {
                    action = new ReadingHostAction
                    {
                        Kind = ReadingHostActionKind.FavoriteChanged,
                        RequestSeq = seq,
                        ExpectedRevision = res.Revision,
                        CardKey = parts[5],
                        Favorite = fav
                    };
                }
                response = BuildAckFromResult(seq, res, false);
                return true;
            }

            if (op == "assess")
            {
                // read|<session>|<rev>|<seq>|assess|<cardKey>|<remembered|again-today|again-tomorrow>
                if (parts.Length != 7)
                {
                    response = BuildInvalidCmdAck(op, seq, "自评命令格式无效。");
                    return true;
                }
                ReadingMutationResult res;
                Store.AssessCard(sess, rev, seq, parts[5], parts[6], out res);
                response = BuildAckFromResult(seq, res, false);
                return true;
            }

            if (op == "undo")
            {
                // read|<session>|<rev>|<seq>|undo
                if (parts.Length != 5)
                {
                    response = BuildInvalidCmdAck(op, seq, "撤回命令格式无效。");
                    return true;
                }
                ReadingMutationResult res;
                Store.UndoLastAssessment(sess, rev, seq, out res);
                response = BuildAckFromResult(seq, res, false);
                return true;
            }

            if (op == "continue-mini")
            {
                // read|<session>|<rev>|<seq>|continue-mini|<cardKey>
                if (parts.Length != 6)
                {
                    response = BuildInvalidCmdAck(op, seq, "迷你窗续读命令格式无效。");
                    return true;
                }
                ReadingMutationResult res;
                if (Store.ContinueInMini(sess, rev, seq, parts[5], out res) && !res.Duplicate)
                {
                    action = new ReadingHostAction
                    {
                        Kind = ReadingHostActionKind.ContinueInMini,
                        RequestSeq = seq,
                        ExpectedRevision = res.Revision,
                        CardKey = parts[5]
                    };
                }
                response = BuildAckFromResult(seq, res, false);
                return true;
            }

            if (op == "prefs")
            {
                // read|<session>|<rev>|<seq>|prefs|<shanshui01>|<dailyLimit01>|<dailyCap>
                int cap;
                if (parts.Length != 8 ||
                    (parts[5] != "0" && parts[5] != "1") ||
                    (parts[6] != "0" && parts[6] != "1") ||
                    !TryParseNonNegInt(parts[7], ReadingPrefs.MaxDailyCap, out cap))
                {
                    response = BuildInvalidCmdAck(op, seq, "书院偏好命令格式无效。");
                    return true;
                }
                bool shanshui = parts[5] == "1";
                bool limitOn = parts[6] == "1";
                ReadingMutationResult res;
                if (Store.UpdatePrefs(sess, rev, seq, shanshui, limitOn, cap, null, out res) && !res.Duplicate)
                {
                    action = new ReadingHostAction
                    {
                        Kind = ReadingHostActionKind.PrefsChanged,
                        RequestSeq = seq,
                        ExpectedRevision = res.Revision,
                        ShanshuiStyleEnabled = shanshui,
                        DailyLimitEnabled = limitOn,
                        DailyCap = cap
                    };
                }
                response = BuildAckFromResult(seq, res, false);
                return true;
            }

            if (op == "open-editor")
            {
                // read|<session>|<rev>|<seq>|open-editor
                if (parts.Length != 5)
                {
                    response = BuildInvalidCmdAck(op, seq, "打开编辑器命令格式无效。");
                    return true;
                }
                var cur = Store.CurrentState;
                action = new ReadingHostAction
                {
                    Kind = ReadingHostActionKind.OpenMottoEditor,
                    RequestSeq = seq,
                    ExpectedRevision = cur.Revision
                };
                response = BuildAck("open-editor", cur.Revision, seq, true, false, Store.IsReadOnly, true, "", "正在打开座右铭与分组编辑器。", "", null);
                return true;
            }

            response = BuildInvalidCmdAck(op, seq, "未知的书院阅读操作。");
            return true;
        }

        bool HandleSampleCommand(string[] parts, string op, int seq, out object response)
        {
            // 示例模式下允许纯前端只读翻看内置经典（select / group），拒绝一切落盘或跨窗写入。
            if (op == "select" && parts.Length == 7 && ReadingCatalog.IsValidSurface(parts[5]))
            {
                var card = Store.FindResolvedCard(parts[6], true);
                if (card == null)
                {
                    response = BuildSampleAck(op, seq, false, "card-not-found", "示例模式中未找到该内置卡片。", null);
                    return true;
                }
                if (parts[5] == "pavilion") samplePavilionCardKey = card.CardKey;
                else sampleAcademyCardKey = card.CardKey;
                sampleActiveGroupKey = card.GroupKey;
                response = BuildSampleAck(op, seq, true, "", "示例预览已切换卡片（不写入存档）。", card);
                return true;
            }
            if (op == "group" && parts.Length == 6 && ReadingCatalog.IsBuiltinGroupKey(parts[5]))
            {
                sampleActiveGroupKey = parts[5];
                response = BuildSampleAck(op, seq, true, "", "示例预览已切换分组（不写入存档）。", null);
                return true;
            }
            response = BuildSampleAck(op, seq, false, "sample-mode", "示例模式仅用于预览，不保存收藏、自评或偏好改动。", null);
            return true;
        }

        object BuildSafeStateMessage(int seq, bool isSample, bool isPhotoMasked, string readOnlyReason)
        {
            List<ResolvedReadingGroup> groups;
            List<ResolvedReadingCard> cards;
            ReadingDailySummary summary;
            List<string> dueKeys, queueKeys;
            Store.ResolveAll(out groups, out cards, out summary, out dueKeys, out queueKeys, true);

            var safePrefs = new ReadingPrefs
            {
                ShanshuiStyleEnabled = isSample ? true : (Store.CurrentState.Prefs == null || Store.CurrentState.Prefs.ShanshuiStyleEnabled),
                DailyCap = ReadingPrefs.DefaultDailyCap,
                DailyLimitEnabled = true,
                IntervalsDays = new List<int>(ReadingPrefs.DefaultIntervalsDays),
                MiniCursorCardKey = "",
                AcademyCursorCardKey = isSample ? sampleAcademyCardKey : "",
                PavilionCursorCardKey = isSample ? samplePavilionCardKey : "",
                ActiveGroupKey = isSample ? sampleActiveGroupKey : ReadingCatalog.GroupPrajna
            };

            return new
            {
                kind = "reading-state",
                schema = SchemaVersion,
                session = SessionId,
                rev = isSample ? 0L : Store.CurrentState.Revision,
                seq = Math.Max(0, seq),
                sampleMode = isSample,
                readOnly = true,
                readOnlyReason = readOnlyReason ?? "",
                photoMasked = isPhotoMasked,
                todayDateKey = summary.TodayDateKey,
                prefs = safePrefs.ToPayloadObject(),
                dailySummary = summary.ToPayloadObject(),
                canUndo = false,
                dueCardKeys = new string[0],
                todayQueueCardKeys = new string[0],
                groups = MapGroups(groups),
                cards = MapCards(cards),
                catalog = ReadingCatalog.BuildCatalogPayload()
            };
        }

        object BuildSampleAck(string op, int seq, bool ok, string code, string message, ResolvedReadingCard updatedCard)
        {
            List<ResolvedReadingGroup> groups;
            List<ResolvedReadingCard> cards;
            ReadingDailySummary summary;
            List<string> dueKeys, queueKeys;
            Store.ResolveAll(out groups, out cards, out summary, out dueKeys, out queueKeys, true);

            var safePrefs = new ReadingPrefs
            {
                ShanshuiStyleEnabled = true,
                DailyCap = ReadingPrefs.DefaultDailyCap,
                DailyLimitEnabled = true,
                IntervalsDays = new List<int>(ReadingPrefs.DefaultIntervalsDays),
                MiniCursorCardKey = "",
                AcademyCursorCardKey = sampleAcademyCardKey,
                PavilionCursorCardKey = samplePavilionCardKey,
                ActiveGroupKey = sampleActiveGroupKey
            };

            return new
            {
                kind = "reading-ack",
                schema = SchemaVersion,
                session = SessionId,
                rev = 0L,
                seq = Math.Max(0, seq),
                op = op ?? "",
                ok = ok,
                duplicate = false,
                readOnly = true,
                pendingNative = false,
                code = code ?? "",
                message = message ?? "",
                undoneCardKey = "",
                prefs = safePrefs.ToPayloadObject(),
                dailySummary = summary.ToPayloadObject(),
                canUndo = false,
                dueCardKeys = new string[0],
                todayQueueCardKeys = new string[0],
                updatedCard = updatedCard == null ? null : updatedCard.ToPayloadObject()
            };
        }

        object BuildInvalidCmdAck(string op, int seq, string message)
        {
            if (SampleMode) return BuildSampleAck(op, seq, false, "invalid-cmd", message, null);
            var cur = Store.CurrentState;
            return BuildAck(op, cur.Revision, seq, false, false, Store.IsReadOnly, false, "invalid-cmd", message, "", null);
        }

        object BuildAckFromResult(int seq, ReadingMutationResult res, bool pendingNative)
        {
            return BuildAck(
                res.Op,
                res.Revision,
                seq,
                res.Ok,
                res.Duplicate,
                res.ReadOnly,
                pendingNative,
                res.Code,
                res.Message,
                res.UndoneCardKey,
                res.UpdatedCard);
        }

        object BuildAck(
            string op,
            long rev,
            int seq,
            bool ok,
            bool duplicate,
            bool readOnly,
            bool pendingNative,
            string code,
            string message,
            string undoneCardKey,
            ResolvedReadingCard updatedCard)
        {
            bool masked = PhotoPrivacyMasked;
            List<ResolvedReadingGroup> groups;
            List<ResolvedReadingCard> cards;
            ReadingDailySummary summary;
            List<string> dueKeys, queueKeys;
            Store.ResolveAll(out groups, out cards, out summary, out dueKeys, out queueKeys, masked);

            ReadingPrefs effectivePrefs;
            if (masked)
            {
                effectivePrefs = new ReadingPrefs
                {
                    ShanshuiStyleEnabled = Store.CurrentState.Prefs == null || Store.CurrentState.Prefs.ShanshuiStyleEnabled,
                    DailyCap = ReadingPrefs.DefaultDailyCap,
                    DailyLimitEnabled = true,
                    IntervalsDays = new List<int>(ReadingPrefs.DefaultIntervalsDays),
                    MiniCursorCardKey = "",
                    AcademyCursorCardKey = "",
                    PavilionCursorCardKey = "",
                    ActiveGroupKey = ReadingCatalog.GroupPrajna
                };
            }
            else
            {
                effectivePrefs = Store.CurrentState.Prefs ?? new ReadingPrefs();
            }

            ResolvedReadingCard safeCard = masked
                ? (updatedCard != null && updatedCard.IsBuiltin ? Store.FindResolvedCard(updatedCard.CardKey, true) : null)
                : updatedCard;

            return new
            {
                kind = "reading-ack",
                schema = SchemaVersion,
                session = SessionId,
                rev = rev,
                seq = Math.Max(0, seq),
                op = op ?? "",
                ok = ok,
                duplicate = duplicate,
                readOnly = readOnly,
                pendingNative = pendingNative,
                code = code ?? "",
                message = message ?? "",
                undoneCardKey = masked ? "" : (undoneCardKey ?? ""),
                prefs = effectivePrefs.ToPayloadObject(),
                dailySummary = summary.ToPayloadObject(),
                canUndo = !masked && Store.CanUndo,
                dueCardKeys = masked ? new string[0] : dueKeys.ToArray(),
                todayQueueCardKeys = masked ? new string[0] : queueKeys.ToArray(),
                updatedCard = safeCard == null ? null : safeCard.ToPayloadObject()
            };
        }

        static object[] MapGroups(List<ResolvedReadingGroup> groups)
        {
            var arr = new object[groups.Count];
            for (int i = 0; i < groups.Count; i++)
                arr[i] = groups[i].ToPayloadObject();
            return arr;
        }

        static object[] MapCards(List<ResolvedReadingCard> cards)
        {
            var arr = new object[cards.Count];
            for (int i = 0; i < cards.Count; i++)
                arr[i] = cards[i].ToPayloadObject();
            return arr;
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
