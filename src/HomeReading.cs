// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Text;

namespace Forestime
{
    // v1.32 书院阅读与记忆偏好（本机专用，默认开启独立山水风格，非全局滤镜）。
    [DataContract]
    public sealed class ReadingPrefs : IExtensibleDataObject
    {
        public const int DefaultDailyCap = 5;
        public const int MinDailyCap = 1;
        public const int MaxDailyCap = 50;
        public const string DefaultActiveGroupKey = "builtin.sutra.prajna";
        public static readonly int[] DefaultIntervalsDays = { 1, 3, 7, 14 };

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "shanshuiStyleEnabled")] public bool ShanshuiStyleEnabled = true;
        [DataMember(Name = "dailyCap")] public int DailyCap = DefaultDailyCap;
        [DataMember(Name = "dailyLimitEnabled")] public bool DailyLimitEnabled = true;
        [DataMember(Name = "intervalsDays")] public List<int> IntervalsDays = new List<int> { 1, 3, 7, 14 };
        [DataMember(Name = "miniCursorCardKey")] public string MiniCursorCardKey = "";
        [DataMember(Name = "academyCursorCardKey")] public string AcademyCursorCardKey = "";
        [DataMember(Name = "pavilionCursorCardKey")] public string PavilionCursorCardKey = "";
        [DataMember(Name = "activeGroupKey")] public string ActiveGroupKey = DefaultActiveGroupKey;

        [OnDeserializing]
        void OnDeserializing(StreamingContext context)
        {
            ShanshuiStyleEnabled = true;
            DailyCap = DefaultDailyCap;
            DailyLimitEnabled = true;
            IntervalsDays = null;
            MiniCursorCardKey = "";
            AcademyCursorCardKey = "";
            PavilionCursorCardKey = "";
            ActiveGroupKey = DefaultActiveGroupKey;
        }

        public static List<int> NormalizeIntervals(IEnumerable<int> raw)
        {
            var clean = new List<int>();
            if (raw != null)
            {
                var seen = new HashSet<int>();
                foreach (int d in raw)
                {
                    if (d >= 1 && d <= 365 && seen.Add(d))
                        clean.Add(d);
                }
            }
            if (clean.Count == 0)
            {
                for (int i = 0; i < DefaultIntervalsDays.Length; i++)
                    clean.Add(DefaultIntervalsDays[i]);
            }
            clean.Sort();
            if (clean.Count > 8)
                clean.RemoveRange(8, clean.Count - 8);
            return clean;
        }

        public void Normalize()
        {
            if (DailyCap < MinDailyCap || DailyCap > MaxDailyCap)
                DailyCap = DefaultDailyCap;
            IntervalsDays = NormalizeIntervals(IntervalsDays);
            MiniCursorCardKey = HomeCatalog.IsSafeOpaqueKey(MiniCursorCardKey) ? MiniCursorCardKey : "";
            AcademyCursorCardKey = HomeCatalog.IsSafeOpaqueKey(AcademyCursorCardKey) ? AcademyCursorCardKey : "";
            PavilionCursorCardKey = HomeCatalog.IsSafeOpaqueKey(PavilionCursorCardKey) ? PavilionCursorCardKey : "";
            ActiveGroupKey = HomeCatalog.IsSafeOpaqueKey(ActiveGroupKey) ? ActiveGroupKey : DefaultActiveGroupKey;
        }

        public ReadingPrefs Copy()
        {
            var copy = new ReadingPrefs
            {
                ExtensionData = ExtensionData,
                ShanshuiStyleEnabled = ShanshuiStyleEnabled,
                DailyCap = DailyCap,
                DailyLimitEnabled = DailyLimitEnabled,
                IntervalsDays = IntervalsDays == null ? new List<int>(DefaultIntervalsDays) : new List<int>(IntervalsDays),
                MiniCursorCardKey = MiniCursorCardKey ?? "",
                AcademyCursorCardKey = AcademyCursorCardKey ?? "",
                PavilionCursorCardKey = PavilionCursorCardKey ?? "",
                ActiveGroupKey = ActiveGroupKey ?? DefaultActiveGroupKey
            };
            return copy;
        }

        public object ToPayloadObject()
        {
            int[] intervals = IntervalsDays != null && IntervalsDays.Count > 0
                ? IntervalsDays.ToArray()
                : (int[])DefaultIntervalsDays.Clone();
            return new
            {
                shanshuiStyleEnabled = ShanshuiStyleEnabled,
                dailyCap = DailyCap,
                dailyLimitEnabled = DailyLimitEnabled,
                intervalsDays = intervals,
                miniCursorCardKey = MiniCursorCardKey ?? "",
                academyCursorCardKey = AcademyCursorCardKey ?? "",
                pavilionCursorCardKey = PavilionCursorCardKey ?? "",
                activeGroupKey = ActiveGroupKey ?? DefaultActiveGroupKey
            };
        }
    }

    // 稳定分组元数据（支持用户改名、调序、空组保留，绝不丢收藏）。
    [DataContract]
    public sealed class ReadingGroupRecord : IExtensibleDataObject
    {
        public const int MaxGroupNameLength = 64;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "groupKey")] public string GroupKey = "";
        [DataMember(Name = "groupName")] public string GroupName = "";
        [DataMember(Name = "isBuiltin", EmitDefaultValue = false)] public bool IsBuiltin;
        [DataMember(Name = "order")] public int Order;
        [DataMember(Name = "deleted", EmitDefaultValue = false)] public bool Deleted;
        [DataMember(Name = "updatedUtcTicks", EmitDefaultValue = false)] public long UpdatedUtcTicks;

        [OnDeserializing]
        void OnDeserializing(StreamingContext context)
        {
            GroupKey = "";
            GroupName = "";
            IsBuiltin = false;
            Order = 0;
            Deleted = false;
            UpdatedUtcTicks = 0;
        }

        public ReadingGroupRecord Copy()
        {
            return new ReadingGroupRecord
            {
                ExtensionData = ExtensionData,
                GroupKey = GroupKey ?? "",
                GroupName = GroupName ?? "",
                IsBuiltin = IsBuiltin,
                Order = Order,
                Deleted = Deleted,
                UpdatedUtcTicks = UpdatedUtcTicks
            };
        }
    }

    // 卡片覆盖 / 自定义卡片 / 收藏 / 墓碑持久化记录（以稳定 cardKey 为主键，绝不用数组下标）。
    [DataContract]
    public sealed class ReadingCardRecord : IExtensibleDataObject
    {
        public const int MaxTitleLength = 80;
        public const int MaxLineLength = 240;
        public const int MaxMetaLength = 160;
        public const int MaxNoteLength = 400;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "cardKey")] public string CardKey = "";
        [DataMember(Name = "textVersion")] public int TextVersion = 1;
        [DataMember(Name = "groupKey")] public string GroupKey = "";
        [DataMember(Name = "groupName", EmitDefaultValue = false)] public string GroupName = "";
        [DataMember(Name = "title", EmitDefaultValue = false)] public string Title = "";
        [DataMember(Name = "line1", EmitDefaultValue = false)] public string Line1 = "";
        [DataMember(Name = "line2", EmitDefaultValue = false)] public string Line2 = "";
        [DataMember(Name = "sourceBook", EmitDefaultValue = false)] public string SourceBook = "";
        [DataMember(Name = "juanChapter", EmitDefaultValue = false)] public string JuanChapter = "";
        [DataMember(Name = "edition", EmitDefaultValue = false)] public string Edition = "";
        [DataMember(Name = "variantNote", EmitDefaultValue = false)] public string VariantNote = "";
        [DataMember(Name = "glossNote", EmitDefaultValue = false)] public string GlossNote = "";
        [DataMember(Name = "isBuiltin", EmitDefaultValue = false)] public bool IsBuiltin;
        [DataMember(Name = "userEdited", EmitDefaultValue = false)] public bool UserEdited;
        [DataMember(Name = "editedFields", EmitDefaultValue = false)] public List<string> EditedFields;
        [DataMember(Name = "favorite", EmitDefaultValue = false)] public bool Favorite;
        [DataMember(Name = "deleted", EmitDefaultValue = false)] public bool Deleted;
        [DataMember(Name = "sortOrder", EmitDefaultValue = false)] public int SortOrder;
        [DataMember(Name = "updatedUtcTicks", EmitDefaultValue = false)] public long UpdatedUtcTicks;

        [OnDeserializing]
        void OnDeserializing(StreamingContext context)
        {
            CardKey = "";
            TextVersion = 1;
            GroupKey = "";
            GroupName = "";
            Title = "";
            Line1 = "";
            Line2 = "";
            SourceBook = "";
            JuanChapter = "";
            Edition = "";
            VariantNote = "";
            GlossNote = "";
            IsBuiltin = false;
            UserEdited = false;
            EditedFields = null;
            Favorite = false;
            Deleted = false;
            SortOrder = 0;
            UpdatedUtcTicks = 0;
        }

        public ReadingCardRecord Copy()
        {
            return new ReadingCardRecord
            {
                ExtensionData = ExtensionData,
                CardKey = CardKey ?? "",
                TextVersion = TextVersion,
                GroupKey = GroupKey ?? "",
                GroupName = GroupName ?? "",
                Title = Title ?? "",
                Line1 = Line1 ?? "",
                Line2 = Line2 ?? "",
                SourceBook = SourceBook ?? "",
                JuanChapter = JuanChapter ?? "",
                Edition = Edition ?? "",
                VariantNote = VariantNote ?? "",
                GlossNote = GlossNote ?? "",
                IsBuiltin = IsBuiltin,
                UserEdited = UserEdited,
                EditedFields = EditedFields == null ? null : new List<string>(EditedFields),
                Favorite = Favorite,
                Deleted = Deleted,
                SortOrder = SortOrder,
                UpdatedUtcTicks = UpdatedUtcTicks
            };
        }
    }

    // 单张卡片显式自评复习记录：仅由主动自评更新，滚动播放或直接退出绝不写入。
    [DataContract]
    public sealed class ReadingReviewRecord : IExtensibleDataObject
    {
        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "lastReviewedDateKey")] public string LastReviewedDateKey = "";
        [DataMember(Name = "nextDueDateKey")] public string NextDueDateKey = "";
        [DataMember(Name = "intervalDays")] public int IntervalDays;
        [DataMember(Name = "reviewCount")] public int ReviewCount;
        [DataMember(Name = "lastChoice")] public string LastChoice = "";
        [DataMember(Name = "inSessionAgain", EmitDefaultValue = false)] public bool InSessionAgain;
        [DataMember(Name = "updatedUtcTicks", EmitDefaultValue = false)] public long UpdatedUtcTicks;

        [OnDeserializing]
        void OnDeserializing(StreamingContext context)
        {
            LastReviewedDateKey = "";
            NextDueDateKey = "";
            IntervalDays = 0;
            ReviewCount = 0;
            LastChoice = "";
            InSessionAgain = false;
            UpdatedUtcTicks = 0;
        }

        public static bool IsValidChoice(string choice)
        {
            return choice == "" || choice == "remembered" || choice == "again-today" || choice == "again-tomorrow";
        }

        public void Normalize()
        {
            if (!LocalFiles.IsDay(LastReviewedDateKey)) LastReviewedDateKey = "";
            if (!LocalFiles.IsDay(NextDueDateKey)) NextDueDateKey = "";
            if (IntervalDays < 0 || IntervalDays > 3650) IntervalDays = 0;
            if (ReviewCount < 0) ReviewCount = 0;
            if (!IsValidChoice(LastChoice)) LastChoice = "";
            if (UpdatedUtcTicks < 0 || UpdatedUtcTicks > DateTime.MaxValue.Ticks) UpdatedUtcTicks = 0;
        }

        public ReadingReviewRecord Copy()
        {
            return new ReadingReviewRecord
            {
                ExtensionData = ExtensionData,
                LastReviewedDateKey = LastReviewedDateKey ?? "",
                NextDueDateKey = NextDueDateKey ?? "",
                IntervalDays = IntervalDays,
                ReviewCount = ReviewCount,
                LastChoice = LastChoice ?? "",
                InSessionAgain = InSessionAgain,
                UpdatedUtcTicks = UpdatedUtcTicks
            };
        }
    }

    // 误点自评的一步撤回栈条目。
    [DataContract]
    public sealed class ReadingUndoEntry : IExtensibleDataObject
    {
        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "cardKey")] public string CardKey = "";
        [DataMember(Name = "hadPreviousReview")] public bool HadPreviousReview;
        [DataMember(Name = "previousReview", EmitDefaultValue = false)] public ReadingReviewRecord PreviousReview;
        [DataMember(Name = "appliedChoice")] public string AppliedChoice = "";
        [DataMember(Name = "appliedDateKey")] public string AppliedDateKey = "";
        [DataMember(Name = "appliedUtcTicks")] public long AppliedUtcTicks;

        [OnDeserializing]
        void OnDeserializing(StreamingContext context)
        {
            CardKey = "";
            HadPreviousReview = false;
            PreviousReview = null;
            AppliedChoice = "";
            AppliedDateKey = "";
            AppliedUtcTicks = 0;
        }

        public ReadingUndoEntry Copy()
        {
            return new ReadingUndoEntry
            {
                ExtensionData = ExtensionData,
                CardKey = CardKey ?? "",
                HadPreviousReview = HadPreviousReview,
                PreviousReview = PreviousReview == null ? null : PreviousReview.Copy(),
                AppliedChoice = AppliedChoice ?? "",
                AppliedDateKey = AppliedDateKey ?? "",
                AppliedUtcTicks = AppliedUtcTicks
            };
        }
    }

    // 本机专用模块（v1.32 东方山水、书院与记忆系统）：默认纯本机，绝不外泄到云端/AI/默认迁移包/分享包。
    [DataContract]
    public sealed class ReadingState : IExtensibleDataObject
    {
        public const int CurrentSchemaVersion = 1;
        public const int MaxGroups = 128;
        public const int MaxCards = 2000;
        public const int MaxUndoDepth = 1;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "schemaVersion")] public int SchemaVersion = CurrentSchemaVersion;
        [DataMember(Name = "revision")] public long Revision;
        [DataMember(Name = "updatedUtcTicks", EmitDefaultValue = false)] public long UpdatedUtcTicks;
        [DataMember(Name = "prefs", EmitDefaultValue = false)] public ReadingPrefs Prefs = new ReadingPrefs();
        [DataMember(Name = "groups", EmitDefaultValue = false)] public List<ReadingGroupRecord> Groups = new List<ReadingGroupRecord>();
        [DataMember(Name = "cards", EmitDefaultValue = false)] public List<ReadingCardRecord> Cards = new List<ReadingCardRecord>();
        [DataMember(Name = "reviews", EmitDefaultValue = false)] public Dictionary<string, ReadingReviewRecord> Reviews = new Dictionary<string, ReadingReviewRecord>(StringComparer.Ordinal);
        [DataMember(Name = "undoStack", EmitDefaultValue = false)] public List<ReadingUndoEntry> UndoStack = new List<ReadingUndoEntry>();

        // 兼容 v1.30/v1.31 预留占位字段（仅迁移旧值，规范化后清零避免覆写新版编辑）。
        [DataMember(Name = "enabled", EmitDefaultValue = false)] public bool Enabled;
        [DataMember(Name = "dailyLimit", EmitDefaultValue = false)] public int DailyLimit;

        [OnDeserializing]
        void OnDeserializing(StreamingContext context)
        {
            SchemaVersion = CurrentSchemaVersion;
            Revision = 0;
            UpdatedUtcTicks = 0;
            Prefs = null;
            Groups = null;
            Cards = null;
            Reviews = null;
            UndoStack = null;
            Enabled = false;
            DailyLimit = 0;
        }

        public bool IsFutureSchemaReadOnly { get { return SchemaVersion > CurrentSchemaVersion; } }

        public static string SanitizeTextForLoad(string raw, int maxLen)
        {
            if (String.IsNullOrEmpty(raw)) return "";
            var sb = new StringBuilder(raw.Length);
            for (int i = 0; i < raw.Length; i++)
            {
                char ch = raw[i];
                if (ch < 0x20 || ch == 0x7F) continue;
                sb.Append(ch);
            }
            string trimmed = sb.ToString().Trim();
            if (trimmed.Length <= maxLen) return trimmed;
            int cut = maxLen;
            if (cut > 0 && Char.IsHighSurrogate(trimmed[cut - 1])) cut--;
            return trimmed.Substring(0, cut);
        }

        public void Normalize()
        {
            if (SchemaVersion <= 0) SchemaVersion = CurrentSchemaVersion;
            if (Revision < 0) Revision = 0;
            if (UpdatedUtcTicks < 0 || UpdatedUtcTicks > DateTime.MaxValue.Ticks) UpdatedUtcTicks = 0;

            bool hadLegacyPrefs = Prefs == null;
            if (Prefs == null) Prefs = new ReadingPrefs();
            if (hadLegacyPrefs && DailyLimit >= ReadingPrefs.MinDailyCap && DailyLimit <= ReadingPrefs.MaxDailyCap)
                Prefs.DailyCap = DailyLimit;
            Prefs.Normalize();

            // 规范化自定义分组
            var cleanGroups = new List<ReadingGroupRecord>();
            var seenGroups = new HashSet<string>(StringComparer.Ordinal);
            if (Groups != null)
            {
                for (int i = 0; i < Groups.Count && cleanGroups.Count < MaxGroups; i++)
                {
                    var g = Groups[i];
                    if (g == null || g.Deleted) continue;
                    if (!HomeCatalog.IsSafeOpaqueKey(g.GroupKey)) continue;
                    if (!seenGroups.Add(g.GroupKey)) continue;
                    g.GroupName = SanitizeTextForLoad(g.GroupName, ReadingGroupRecord.MaxGroupNameLength);
                    if (String.IsNullOrEmpty(g.GroupName)) g.GroupName = "未命名分组";
                    if (g.UpdatedUtcTicks < 0 || g.UpdatedUtcTicks > DateTime.MaxValue.Ticks) g.UpdatedUtcTicks = 0;
                    cleanGroups.Add(g);
                }
            }
            Groups = cleanGroups;

            // 规范化卡片覆盖 / 自定义卡片 / 内置墓碑（已删自定义卡彻底清除，零文本残留！）
            var cleanCards = new List<ReadingCardRecord>();
            var seenCards = new HashSet<string>(StringComparer.Ordinal);
            if (Cards != null)
            {
                for (int i = 0; i < Cards.Count && cleanCards.Count < MaxCards; i++)
                {
                    var c = Cards[i];
                    if (c == null || !HomeCatalog.IsSafeOpaqueKey(c.CardKey)) continue;
                    if (!seenCards.Add(c.CardKey)) continue;
                    if (c.Deleted)
                    {
                        if (!c.IsBuiltin) continue; // 已删自定义卡片物理移除，彻底防泄露
                        c.Title = "";
                        c.Line1 = "";
                        c.Line2 = "";
                        c.SourceBook = "";
                        c.JuanChapter = "";
                        c.Edition = "";
                        c.VariantNote = "";
                        c.GlossNote = "";
                        c.GroupName = "";
                        c.Favorite = false;
                        c.EditedFields = null;
                        cleanCards.Add(c);
                        continue;
                    }
                    if (c.TextVersion <= 0) c.TextVersion = 1;
                    if (!HomeCatalog.IsSafeOpaqueKey(c.GroupKey)) c.GroupKey = ReadingPrefs.DefaultActiveGroupKey;
                    c.GroupName = SanitizeTextForLoad(c.GroupName, ReadingGroupRecord.MaxGroupNameLength);
                    c.Title = SanitizeTextForLoad(c.Title, ReadingCardRecord.MaxTitleLength);
                    c.Line1 = SanitizeTextForLoad(c.Line1, ReadingCardRecord.MaxLineLength);
                    c.Line2 = SanitizeTextForLoad(c.Line2, ReadingCardRecord.MaxLineLength);
                    c.SourceBook = SanitizeTextForLoad(c.SourceBook, ReadingCardRecord.MaxMetaLength);
                    c.JuanChapter = SanitizeTextForLoad(c.JuanChapter, ReadingCardRecord.MaxMetaLength);
                    c.Edition = SanitizeTextForLoad(c.Edition, ReadingCardRecord.MaxMetaLength);
                    c.VariantNote = SanitizeTextForLoad(c.VariantNote, ReadingCardRecord.MaxNoteLength);
                    c.GlossNote = SanitizeTextForLoad(c.GlossNote, ReadingCardRecord.MaxNoteLength);
                    if (c.UpdatedUtcTicks < 0 || c.UpdatedUtcTicks > DateTime.MaxValue.Ticks) c.UpdatedUtcTicks = 0;
                    if (!c.IsBuiltin && String.IsNullOrEmpty(c.Line1) && String.IsNullOrEmpty(c.Line2)) continue;
                    cleanCards.Add(c);
                }
            }
            Cards = cleanCards;

            // 规范化复习字典
            var cleanReviews = new Dictionary<string, ReadingReviewRecord>(StringComparer.Ordinal);
            if (Reviews != null)
            {
                foreach (var kv in Reviews)
                {
                    if (!HomeCatalog.IsSafeOpaqueKey(kv.Key) || kv.Value == null) continue;
                    kv.Value.Normalize();
                    cleanReviews[kv.Key] = kv.Value;
                }
            }
            Reviews = cleanReviews;

            // 规范化 1 步撤回栈
            var cleanUndo = new List<ReadingUndoEntry>();
            if (UndoStack != null)
            {
                for (int i = UndoStack.Count - 1; i >= 0 && cleanUndo.Count < MaxUndoDepth; i--)
                {
                    var u = UndoStack[i];
                    if (u == null || !HomeCatalog.IsSafeOpaqueKey(u.CardKey)) continue;
                    if (!ReadingReviewRecord.IsValidChoice(u.AppliedChoice)) u.AppliedChoice = "";
                    if (!LocalFiles.IsDay(u.AppliedDateKey)) u.AppliedDateKey = "";
                    if (u.AppliedUtcTicks < 0 || u.AppliedUtcTicks > DateTime.MaxValue.Ticks) u.AppliedUtcTicks = 0;
                    if (u.PreviousReview != null) u.PreviousReview.Normalize();
                    cleanUndo.Insert(0, u);
                }
            }
            UndoStack = cleanUndo;
        }

        public ReadingState Copy()
        {
            var copy = new ReadingState
            {
                ExtensionData = ExtensionData,
                SchemaVersion = SchemaVersion,
                Revision = Revision,
                UpdatedUtcTicks = UpdatedUtcTicks,
                Enabled = Enabled,
                DailyLimit = DailyLimit,
                Prefs = Prefs == null ? new ReadingPrefs() : Prefs.Copy(),
                Groups = new List<ReadingGroupRecord>(),
                Cards = new List<ReadingCardRecord>(),
                Reviews = new Dictionary<string, ReadingReviewRecord>(StringComparer.Ordinal),
                UndoStack = new List<ReadingUndoEntry>()
            };
            if (Groups != null)
            {
                for (int i = 0; i < Groups.Count; i++)
                    if (Groups[i] != null) copy.Groups.Add(Groups[i].Copy());
            }
            if (Cards != null)
            {
                for (int i = 0; i < Cards.Count; i++)
                    if (Cards[i] != null) copy.Cards.Add(Cards[i].Copy());
            }
            if (Reviews != null)
            {
                foreach (var kv in Reviews)
                    if (kv.Value != null) copy.Reviews[kv.Key] = kv.Value.Copy();
            }
            if (UndoStack != null)
            {
                for (int i = 0; i < UndoStack.Count; i++)
                    if (UndoStack[i] != null) copy.UndoStack.Add(UndoStack[i].Copy());
            }
            return copy;
        }
    }
}
