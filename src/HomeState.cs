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
    // v1.30 书房布置白名单与主题推荐组合（3 套主题、6 个槽位、12 件可替换物件）。
    public static class HomeCatalog
    {
        public const string DefaultRoomKey = "cabin-study";
        public const string DefaultThemeKey = "morning-oak";

        public static readonly string[] RoomKeys = { "cabin-study" };
        public static readonly string[] ThemeKeys = { "morning-oak", "rainy-study", "bamboo-zen" };
        public static readonly string[] SlotKeys = { "deskLeft", "deskRight", "windowSill", "wallFrame", "rug", "curtain" };

        static readonly Dictionary<string, string[]> SlotAllowlist = new Dictionary<string, string[]>(StringComparer.Ordinal)
        {
            { "deskLeft", new[] { "lamp-warm", "vase-celadon" } },
            { "deskRight", new[] { "bookend-oak", "brushpot-bamboo" } },
            { "windowSill", new[] { "plant-fern", "tray-moss" } },
            { "wallFrame", new[] { "frame-shanshui", "board-blank" } },
            { "rug", new[] { "rug-linen", "rug-indigo" } },
            { "curtain", new[] { "curtain-linen", "blind-bamboo" } }
        };

        public static bool IsValidRoom(string roomKey)
        {
            return !String.IsNullOrEmpty(roomKey) && Array.IndexOf(RoomKeys, roomKey) >= 0;
        }

        public static bool IsValidTheme(string themeKey)
        {
            return !String.IsNullOrEmpty(themeKey) && Array.IndexOf(ThemeKeys, themeKey) >= 0;
        }

        public static bool IsValidSlot(string slotKey)
        {
            return !String.IsNullOrEmpty(slotKey) && SlotAllowlist.ContainsKey(slotKey);
        }

        public static string[] AllowedItemsForSlot(string slotKey)
        {
            string[] items;
            if (String.IsNullOrEmpty(slotKey) || !SlotAllowlist.TryGetValue(slotKey, out items))
                return new string[0];
            var copy = new string[items.Length];
            Array.Copy(items, copy, items.Length);
            return copy;
        }

        public static bool IsValidItemForSlot(string slotKey, string itemKey)
        {
            string[] items;
            if (String.IsNullOrEmpty(slotKey) || String.IsNullOrEmpty(itemKey)) return false;
            if (!SlotAllowlist.TryGetValue(slotKey, out items)) return false;
            return Array.IndexOf(items, itemKey) >= 0;
        }

        public static bool IsSafeOpaqueKey(string key)
        {
            if (String.IsNullOrEmpty(key) || key.Length > 64) return false;
            for (int i = 0; i < key.Length; i++)
            {
                char ch = key[i];
                bool ok = (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') ||
                    (ch >= '0' && ch <= '9') || ch == '-' || ch == '_' || ch == '.';
                if (!ok) return false;
            }
            return true;
        }

        public static Dictionary<string, string> RecommendedSlots(string themeKey)
        {
            string norm = IsValidTheme(themeKey) ? themeKey : DefaultThemeKey;
            if (norm == "rainy-study")
            {
                return new Dictionary<string, string>(StringComparer.Ordinal)
                {
                    { "deskLeft", "lamp-warm" },
                    { "deskRight", "bookend-oak" },
                    { "windowSill", "tray-moss" },
                    { "wallFrame", "frame-shanshui" },
                    { "rug", "rug-indigo" },
                    { "curtain", "curtain-linen" }
                };
            }
            if (norm == "bamboo-zen")
            {
                return new Dictionary<string, string>(StringComparer.Ordinal)
                {
                    { "deskLeft", "vase-celadon" },
                    { "deskRight", "brushpot-bamboo" },
                    { "windowSill", "plant-fern" },
                    { "wallFrame", "frame-shanshui" },
                    { "rug", "rug-linen" },
                    { "curtain", "blind-bamboo" }
                };
            }
            return new Dictionary<string, string>(StringComparer.Ordinal)
            {
                { "deskLeft", "lamp-warm" },
                { "deskRight", "bookend-oak" },
                { "windowSill", "plant-fern" },
                { "wallFrame", "board-blank" },
                { "rug", "rug-linen" },
                { "curtain", "curtain-linen" }
            };
        }

        public static string FallbackItemForSlot(string themeKey, string slotKey)
        {
            var rec = RecommendedSlots(themeKey);
            string val;
            if (!String.IsNullOrEmpty(slotKey) && rec.TryGetValue(slotKey, out val)) return val;
            string[] items = AllowedItemsForSlot(slotKey);
            return items.Length > 0 ? items[0] : "";
        }

        public static object BuildCatalogPayload()
        {
            var slotMap = new Dictionary<string, string[]>(StringComparer.Ordinal);
            for (int i = 0; i < SlotKeys.Length; i++)
                slotMap[SlotKeys[i]] = AllowedItemsForSlot(SlotKeys[i]);

            var recMap = new Dictionary<string, Dictionary<string, string>>(StringComparer.Ordinal);
            for (int i = 0; i < ThemeKeys.Length; i++)
                recMap[ThemeKeys[i]] = RecommendedSlots(ThemeKeys[i]);

            return new
            {
                themes = (string[])ThemeKeys.Clone(),
                slots = slotMap,
                recommended = recMap
            };
        }
    }

    [DataContract]
    public sealed class StudyPreset : IExtensibleDataObject
    {
        public ExtensionDataObject ExtensionData { get; set; }
        [DataMember(Name = "themeKey")] public string ThemeKey;
        [DataMember(Name = "slots")] public Dictionary<string, string> Slots;
        [DataMember(Name = "deskLeftDeg")] public int Left;
        [DataMember(Name = "deskRightDeg")] public int Right;

        internal StudyPreset Copy()
        {
            var result = (StudyPreset)MemberwiseClone();
            if (Slots != null) result.Slots = new Dictionary<string, string>(Slots, StringComparer.Ordinal);
            return result;
        }

        // 快照只包含摆件和朝向，不复制手账、木签、伙伴昵称及其它记录。
        internal object Payload()
        {
            if (!HomeCatalog.IsValidTheme(ThemeKey) || Slots == null) return null;
            var shown = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (var sk in HomeCatalog.SlotKeys)
            {
                string key;
                if (Slots.TryGetValue(sk, out key) && HomeCatalog.IsSafeOpaqueKey(key)) shown[sk] = key;
            }
            return new { themeKey = ThemeKey, slots = shown, deskLeftDeg = HomeLayout.SafeAngle(Left), deskRightDeg = HomeLayout.SafeAngle(Right) };
        }
    }

    [DataContract]
    public sealed class HomeLayout : IExtensibleDataObject
    {
        public const int CurrentSchemaVersion = 1;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "schemaVersion")] public int SchemaVersion = CurrentSchemaVersion;
        [DataMember(Name = "roomKey")] public string RoomKey = HomeCatalog.DefaultRoomKey;
        [DataMember(Name = "themeKey")] public string ThemeKey = HomeCatalog.DefaultThemeKey;
        [DataMember(Name = "slots")] public Dictionary<string, string> Slots = HomeCatalog.RecommendedSlots(HomeCatalog.DefaultThemeKey);
        [DataMember(Name = "deskLeftDeg", EmitDefaultValue = false)] public int Left;
        [DataMember(Name = "deskRightDeg", EmitDefaultValue = false)] public int Right;
        [DataMember(Name = "presets", EmitDefaultValue = false)] public Dictionary<string, StudyPreset> Presets;
        [DataMember(Name = "displaySpecies", EmitDefaultValue = false)] public string DisplaySpecies;
        internal static bool ValidAngle(int value) { return value >= -30 && value <= 30 && value % 15 == 0; }
        internal static int SafeAngle(int value) { return ValidAngle(value) ? value : 0; }
        [DataMember(Name = "revision")] public int Revision;
        [DataMember(Name = "updatedUtcTicks")] public long UpdatedUtcTicks;

        public bool IsFutureSchemaReadOnly { get { return SchemaVersion > CurrentSchemaVersion; } }

        public void Normalize()
        {
            if (SchemaVersion <= 0) SchemaVersion = CurrentSchemaVersion;
            if (!HomeCatalog.IsValidRoom(RoomKey)) RoomKey = HomeCatalog.DefaultRoomKey;
            if (!HomeCatalog.IsValidTheme(ThemeKey)) ThemeKey = HomeCatalog.DefaultThemeKey;
            if (Revision < 0) Revision = 0;
            if (UpdatedUtcTicks < 0 || UpdatedUtcTicks > DateTime.MaxValue.Ticks) UpdatedUtcTicks = 0;

            var recommended = HomeCatalog.RecommendedSlots(ThemeKey);
            var clean = new Dictionary<string, string>(StringComparer.Ordinal);
            if (Slots != null)
            {
                foreach (var kv in Slots)
                {
                    if (!HomeCatalog.IsSafeOpaqueKey(kv.Key)) continue;
                    if (!HomeCatalog.IsSafeOpaqueKey(kv.Value)) continue;
                    // 未知物件键与未来槽位键在磁盘上无损保留，展示层回退到有效替代件。
                    clean[kv.Key] = kv.Value;
                }
            }
            for (int i = 0; i < HomeCatalog.SlotKeys.Length; i++)
            {
                string sk = HomeCatalog.SlotKeys[i];
                string val;
                if (!clean.TryGetValue(sk, out val) || String.IsNullOrEmpty(val))
                    clean[sk] = recommended[sk];
            }
            Slots = clean;
        }

        public Dictionary<string, string> BuildVisualSlots(out List<string> unknownSlots)
        {
            unknownSlots = new List<string>();
            var visual = new Dictionary<string, string>(StringComparer.Ordinal);
            var rec = HomeCatalog.RecommendedSlots(ThemeKey);
            for (int i = 0; i < HomeCatalog.SlotKeys.Length; i++)
            {
                string sk = HomeCatalog.SlotKeys[i];
                string raw = null;
                if (Slots != null) Slots.TryGetValue(sk, out raw);
                if (HomeCatalog.IsValidItemForSlot(sk, raw))
                {
                    visual[sk] = raw;
                }
                else
                {
                    visual[sk] = rec[sk];
                    if (!String.IsNullOrEmpty(raw)) unknownSlots.Add(sk);
                }
            }
            return visual;
        }

        public HomeLayout Copy()
        {
            var copy = new HomeLayout
            {
                ExtensionData = ExtensionData,
                SchemaVersion = SchemaVersion,
                RoomKey = RoomKey,
                ThemeKey = ThemeKey,
                Left = Left, Right = Right, DisplaySpecies = DisplaySpecies,
                Revision = Revision,
                UpdatedUtcTicks = UpdatedUtcTicks,
                Slots = new Dictionary<string, string>(StringComparer.Ordinal)
            };
            if (Slots != null)
            {
                foreach (var kv in Slots) copy.Slots[kv.Key] = kv.Value;
            }
            if (Presets != null)
            {
                copy.Presets = new Dictionary<string, StudyPreset>(StringComparer.Ordinal);
                foreach (var kv in Presets) copy.Presets[kv.Key] = kv.Value == null ? null : kv.Value.Copy();
            }
            return copy;
        }

        public object ToPayloadObject()
        {
            List<string> unknown;
            var visual = BuildVisualSlots(out unknown);
            var rawSlots = new Dictionary<string, string>(StringComparer.Ordinal);
            var presets = new Dictionary<string, object>(StringComparer.Ordinal);
            foreach (string key in new[] { "p1", "p2", "p3" })
            {
                StudyPreset preset;
                if (Presets != null && Presets.TryGetValue(key, out preset) && preset != null)
                    presets[key] = preset.Payload();
            }
            for (int i = 0; i < HomeCatalog.SlotKeys.Length; i++)
            {
                string sk = HomeCatalog.SlotKeys[i];
                string val = null;
                if (Slots != null) Slots.TryGetValue(sk, out val);
                rawSlots[sk] = !String.IsNullOrEmpty(val) ? val : visual[sk];
            }
            return new
            {
                schemaVersion = SchemaVersion,
                roomKey = RoomKey,
                themeKey = ThemeKey,
                revision = Revision,
                updatedUtcTicks = UpdatedUtcTicks,
                slots = rawSlots,
                deskLeftDeg = SafeAngle(Left),
                deskRightDeg = SafeAngle(Right),
                displaySpecies = CompanionCatalog.IsValidObservationSpecies(DisplaySpecies) ? DisplaySpecies : "",
                presets = presets,
                visualSlots = visual,
                unknownSlots = unknown.ToArray()
            };
        }
    }

    [DataContract]
    public sealed class ProjectMilestone : IExtensibleDataObject
    {
        public const int MaxTitleLength = 60;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "id")] public string Id;
        // 稳定项目键（ProjectItem.Id 或 "" 表示未归类），绝不持久化临时令牌或树下标。
        [DataMember(Name = "projectKey")] public string ProjectKey;
        [DataMember(Name = "dateKey")] public string DateKey;
        [DataMember(Name = "title")] public string Title;
        [DataMember(Name = "createdUtcTicks")] public long CreatedUtcTicks;
        [DataMember(Name = "updatedUtcTicks", EmitDefaultValue = false)] public long UpdatedUtcTicks;

        public static string ValidateTitle(string raw)
        {
            if (raw == null) throw new ArgumentException("请输入节点标题。");
            string trimmed = raw.Trim();
            if (trimmed.Length == 0) throw new ArgumentException("节点标题不能为空。");
            for (int i = 0; i < trimmed.Length; i++)
            {
                char ch = trimmed[i];
                if (ch < 0x20 || ch == 0x7F)
                    throw new ArgumentException("节点标题不能包含换行或控制字符。");
            }
            if (trimmed.Length > MaxTitleLength)
                throw new ArgumentException("节点标题最多 " + MaxTitleLength + " 个字符。");
            return trimmed;
        }

        public static bool IsValidMilestoneId(string id)
        {
            if (String.IsNullOrEmpty(id) || id.Length > 64) return false;
            for (int i = 0; i < id.Length; i++)
            {
                char c = id[i];
                bool ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' || c == '_';
                if (!ok) return false;
            }
            return true;
        }

        public ProjectMilestone Copy()
        {
            return new ProjectMilestone
            {
                ExtensionData = ExtensionData,
                Id = Id,
                ProjectKey = ProjectKey,
                DateKey = DateKey,
                Title = Title,
                CreatedUtcTicks = CreatedUtcTicks,
                UpdatedUtcTicks = UpdatedUtcTicks
            };
        }
    }

    [DataContract]
    public sealed class ProjectMilestoneCollection : IExtensibleDataObject
    {
        public const int CurrentSchemaVersion = 1;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "schemaVersion")] public int SchemaVersion = CurrentSchemaVersion;
        [DataMember(Name = "revision")] public int Revision;
        [DataMember(Name = "items")] public List<ProjectMilestone> Items = new List<ProjectMilestone>();

        public bool IsFutureSchemaReadOnly { get { return SchemaVersion > CurrentSchemaVersion; } }

        public void Normalize()
        {
            if (SchemaVersion <= 0) SchemaVersion = CurrentSchemaVersion;
            if (Revision < 0) Revision = 0;
            if (Items == null) Items = new List<ProjectMilestone>();
            var seen = new HashSet<string>(StringComparer.Ordinal);
            var clean = new List<ProjectMilestone>();
            for (int i = 0; i < Items.Count; i++)
            {
                var item = Items[i];
                if (item == null) continue;
                if (!ProjectMilestone.IsValidMilestoneId(item.Id)) continue;
                if (!seen.Add(item.Id)) continue;
                if (!LocalFiles.IsDay(item.DateKey)) continue;
                string cleanTitle;
                try { cleanTitle = ProjectMilestone.ValidateTitle(item.Title); }
                catch (ArgumentException) { continue; }
                item.Title = cleanTitle;
                if (item.ProjectKey == null) item.ProjectKey = "";
                else if (item.ProjectKey.Length > 0 && !ProjectBook.IsValidProjectId(item.ProjectKey)) continue;
                if (item.CreatedUtcTicks < 0 || item.CreatedUtcTicks > DateTime.MaxValue.Ticks) item.CreatedUtcTicks = 0;
                if (item.UpdatedUtcTicks < 0 || item.UpdatedUtcTicks > DateTime.MaxValue.Ticks) item.UpdatedUtcTicks = item.CreatedUtcTicks;
                clean.Add(item);
            }
            Items = clean;
        }

        public ProjectMilestoneCollection Copy()
        {
            var copy = new ProjectMilestoneCollection
            {
                ExtensionData = ExtensionData,
                SchemaVersion = SchemaVersion,
                Revision = Revision,
                Items = new List<ProjectMilestone>()
            };
            if (Items != null)
            {
                for (int i = 0; i < Items.Count; i++)
                    if (Items[i] != null) copy.Items.Add(Items[i].Copy());
            }
            return copy;
        }
    }

    // v1.31 桌面陪伴与野生动物生态白名单与校验规则。
    public static class CompanionCatalog
    {
        public const string DefaultSpeciesKey = "orange-cat";
        public const string DefaultNickname = "小橘";
        public const string DefaultAppearance = "classic-tabby";
        public const string DefaultMode = "roam";
        public const string DefaultWildlifeMode = "full";
        public const string DefaultRegionKey = "valley";
        public const string DefaultWeather = "clear";
        public const string DefaultTimeOfDay = "day";

        public const int MaxNicknameLength = 24;
        public const int MaxNatureNoteLength = 60;
        public const int MaxNatureNotes = 4096;

        public static readonly string[] SupportedSpeciesKeys = { "orange-cat" };
        public static readonly string[] AppearanceKeys = { "classic-tabby", "ginger-cream", "winter-scarf" };
        public static readonly string[] ModeKeys = { "roam", "follow", "bed" };
        public static readonly string[] WildlifeModeKeys = { "full", "reduced", "ambient-only", "off" };
        public static readonly string[] ObservationSpeciesKeys =
        {
            "orange-cat", "deer", "chickadee", "squirrel", "crane", "koi", "fox", "firefly"
        };
        public static readonly string[] RegionKeys =
        {
            "cabin", "porch", "valley", "sakura", "bamboo", "autumn",
            "hotspring", "coast", "wetland", "clouds", "underground", "ruins",
            "library", "grove"
        };
        public static readonly string[] WeatherKeys = { "clear", "mist", "rain", "snow", "after-rain" };
        public static readonly string[] TimeOfDayKeys = { "dawn", "day", "dusk", "night" };

        public static bool IsSupportedCompanionSpecies(string speciesKey)
        {
            return !String.IsNullOrEmpty(speciesKey) && Array.IndexOf(SupportedSpeciesKeys, speciesKey) >= 0;
        }

        public static bool IsValidAppearance(string appearance)
        {
            return !String.IsNullOrEmpty(appearance) && Array.IndexOf(AppearanceKeys, appearance) >= 0;
        }

        public static bool IsValidMode(string mode)
        {
            return !String.IsNullOrEmpty(mode) && Array.IndexOf(ModeKeys, mode) >= 0;
        }

        public static bool IsValidWildlifeMode(string wildlifeMode)
        {
            return !String.IsNullOrEmpty(wildlifeMode) && Array.IndexOf(WildlifeModeKeys, wildlifeMode) >= 0;
        }

        public static bool IsValidObservationSpecies(string speciesKey)
        {
            return !String.IsNullOrEmpty(speciesKey) && Array.IndexOf(ObservationSpeciesKeys, speciesKey) >= 0;
        }

        public static bool IsValidRegion(string regionKey)
        {
            return !String.IsNullOrEmpty(regionKey) && Array.IndexOf(RegionKeys, regionKey) >= 0;
        }

        public static bool IsValidWeather(string weather)
        {
            return !String.IsNullOrEmpty(weather) && Array.IndexOf(WeatherKeys, weather) >= 0;
        }

        public static bool IsValidTimeOfDay(string timeOfDay)
        {
            return !String.IsNullOrEmpty(timeOfDay) && Array.IndexOf(TimeOfDayKeys, timeOfDay) >= 0;
        }

        public static string ValidateNickname(string raw)
        {
            if (raw == null) return "";
            string trimmed = raw.Trim();
            for (int i = 0; i < trimmed.Length; i++)
            {
                char ch = trimmed[i];
                if (ch < 0x20 || ch == 0x7F)
                    throw new ArgumentException("伙伴昵称不能包含换行或控制字符。");
            }
            if (trimmed.Length > MaxNicknameLength)
                throw new ArgumentException("伙伴昵称最多 " + MaxNicknameLength + " 个字符。");
            return trimmed;
        }

        public static string SanitizeNicknameForLoad(string raw)
        {
            return SanitizeTextForLoad(raw, MaxNicknameLength);
        }

        public static string ValidateNatureNoteText(string raw)
        {
            if (String.IsNullOrEmpty(raw)) return "";
            string trimmed = raw.Trim();
            for (int i = 0; i < trimmed.Length; i++)
            {
                char ch = trimmed[i];
                if (ch < 0x20 || ch == 0x7F)
                    throw new ArgumentException("观察短记不能包含换行或控制字符。");
            }
            if (trimmed.Length > MaxNatureNoteLength)
                throw new ArgumentException("观察短记最多 " + MaxNatureNoteLength + " 个字符。");
            return trimmed;
        }

        public static string SanitizeNatureNoteForLoad(string raw)
        {
            return SanitizeTextForLoad(raw, MaxNatureNoteLength);
        }

        static string SanitizeTextForLoad(string raw, int maxLen)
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

        public static object BuildCatalogPayload()
        {
            return new
            {
                species = (string[])SupportedSpeciesKeys.Clone(),
                appearances = (string[])AppearanceKeys.Clone(),
                modes = (string[])ModeKeys.Clone(),
                wildlifeModes = (string[])WildlifeModeKeys.Clone(),
                observationSpecies = (string[])ObservationSpeciesKeys.Clone(),
                regions = (string[])RegionKeys.Clone(),
                weathers = (string[])WeatherKeys.Clone(),
                timesOfDay = (string[])TimeOfDayKeys.Clone(),
                maxNicknameLength = MaxNicknameLength,
                maxNoteLength = MaxNatureNoteLength
            };
        }
    }

    // 纸质自然观察笔记单条记录：严格按 (dateKey, speciesKey) 每日首次记录，绝不发放工时或奖章。
    [DataContract]
    public sealed class NatureNoteEntry : IExtensibleDataObject
    {
        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "dateKey")] public string DateKey = "";
        [DataMember(Name = "speciesKey")] public string SpeciesKey = "";
        [DataMember(Name = "regionKey")] public string RegionKey = CompanionCatalog.DefaultRegionKey;
        [DataMember(Name = "weather")] public string Weather = CompanionCatalog.DefaultWeather;
        [DataMember(Name = "timeOfDay")] public string TimeOfDay = CompanionCatalog.DefaultTimeOfDay;
        [DataMember(Name = "note")] public string Note = "";
        [DataMember(Name = "recordedUtcTicks")] public long RecordedUtcTicks;

        [OnDeserializing]
        void OnDeserializing(StreamingContext context)
        {
            DateKey = "";
            SpeciesKey = "";
            RegionKey = CompanionCatalog.DefaultRegionKey;
            Weather = CompanionCatalog.DefaultWeather;
            TimeOfDay = CompanionCatalog.DefaultTimeOfDay;
            Note = "";
            RecordedUtcTicks = 0;
        }

        public NatureNoteEntry Copy()
        {
            return new NatureNoteEntry
            {
                ExtensionData = ExtensionData,
                DateKey = DateKey,
                SpeciesKey = SpeciesKey,
                RegionKey = RegionKey,
                Weather = Weather,
                TimeOfDay = TimeOfDay,
                Note = Note,
                RecordedUtcTicks = RecordedUtcTicks
            };
        }

        public object ToPayloadObject()
        {
            return new
            {
                dateKey = DateKey ?? "",
                speciesKey = SpeciesKey ?? "",
                regionKey = RegionKey ?? CompanionCatalog.DefaultRegionKey,
                weather = Weather ?? CompanionCatalog.DefaultWeather,
                timeOfDay = TimeOfDay ?? CompanionCatalog.DefaultTimeOfDay,
                note = Note ?? ""
            };
        }
    }

    // 本机专用模块（v1.31 宠物陪伴与自然观察笔记）：默认纯本机，绝不外泄到云端/AI/默认迁移包/分享包。
    [DataContract]
    public sealed class CompanionPrefs : IExtensibleDataObject
    {
        public const int CurrentSchemaVersion = 1;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "schemaVersion")] public int SchemaVersion = CurrentSchemaVersion;
        [DataMember(Name = "enabled")] public bool Enabled = true;
        [DataMember(Name = "speciesKey")] public string SpeciesKey = CompanionCatalog.DefaultSpeciesKey;
        [DataMember(Name = "nickname")] public string Nickname = CompanionCatalog.DefaultNickname;
        [DataMember(Name = "appearance")] public string Appearance = CompanionCatalog.DefaultAppearance;
        [DataMember(Name = "mode")] public string Mode = CompanionCatalog.DefaultMode;
        [DataMember(Name = "quietMode")] public bool QuietMode;
        [DataMember(Name = "wildlifeMode")] public string WildlifeMode = CompanionCatalog.DefaultWildlifeMode;
        [DataMember(Name = "soundEnabled")] public bool SoundEnabled = true;
        [DataMember(Name = "revision")] public long Revision;
        [DataMember(Name = "updatedUtcTicks")] public long UpdatedUtcTicks;
        [DataMember(Name = "natureNotes")] public List<NatureNoteEntry> NatureNotes = new List<NatureNoteEntry>();

        // 兼容 v1.30 预留占位字段（仅反序列化迁入，规范化后清零避免重复写出）。
        [DataMember(Name = "appearanceKey", EmitDefaultValue = false)] public string LegacyAppearanceKey;
        [DataMember(Name = "wildOnly", EmitDefaultValue = false)] public bool? LegacyWildOnly;

        [OnDeserializing]
        void OnDeserializing(StreamingContext context)
        {
            SchemaVersion = CurrentSchemaVersion;
            Enabled = true;
            SpeciesKey = CompanionCatalog.DefaultSpeciesKey;
            Nickname = CompanionCatalog.DefaultNickname;
            Appearance = null;
            Mode = CompanionCatalog.DefaultMode;
            QuietMode = false;
            WildlifeMode = null;
            SoundEnabled = true;
            Revision = 0;
            UpdatedUtcTicks = 0;
            NatureNotes = new List<NatureNoteEntry>();
            LegacyAppearanceKey = null;
            LegacyWildOnly = null;
        }

        public bool IsFutureSchemaReadOnly { get { return SchemaVersion > CurrentSchemaVersion; } }
        public bool IsSpeciesKnown { get { return CompanionCatalog.IsSupportedCompanionSpecies(SpeciesKey); } }
        public bool EnabledEffective { get { return Enabled && IsSpeciesKnown && !QuietMode; } }
        public bool SoundEffective { get { return SoundEnabled && !QuietMode; } }

        public string FallbackReason
        {
            get
            {
                if (!IsSpeciesKnown) return "unknown-species";
                if (QuietMode) return "quiet-mode";
                if (!Enabled) return "disabled";
                return "";
            }
        }

        public void Normalize()
        {
            if (SchemaVersion <= 0) SchemaVersion = CurrentSchemaVersion;

            if (String.IsNullOrEmpty(Appearance) && CompanionCatalog.IsValidAppearance(LegacyAppearanceKey))
                Appearance = LegacyAppearanceKey;

            if (String.IsNullOrEmpty(WildlifeMode) && LegacyWildOnly.HasValue && LegacyWildOnly.Value)
            {
                WildlifeMode = "ambient-only";
                Enabled = false;
            }

            // 未知安全物种键在磁盘上无损保留，仅通过 IsSpeciesKnown=false / EnabledEffective=false 干净降级关闭。
            if (String.IsNullOrWhiteSpace(SpeciesKey) || !HomeCatalog.IsSafeOpaqueKey(SpeciesKey))
                SpeciesKey = CompanionCatalog.DefaultSpeciesKey;

            Nickname = Nickname == null
                ? CompanionCatalog.DefaultNickname
                : CompanionCatalog.SanitizeNicknameForLoad(Nickname);

            if (!CompanionCatalog.IsValidAppearance(Appearance))
                Appearance = CompanionCatalog.DefaultAppearance;

            if (!CompanionCatalog.IsValidMode(Mode))
                Mode = CompanionCatalog.DefaultMode;

            if (!CompanionCatalog.IsValidWildlifeMode(WildlifeMode))
                WildlifeMode = CompanionCatalog.DefaultWildlifeMode;

            if (Revision < 0) Revision = 0;
            if (UpdatedUtcTicks < 0 || UpdatedUtcTicks > DateTime.MaxValue.Ticks) UpdatedUtcTicks = 0;

            NormalizeNatureNotes();
        }

        void NormalizeNatureNotes()
        {
            if (NatureNotes == null)
            {
                NatureNotes = new List<NatureNoteEntry>();
                return;
            }
            var seen = new HashSet<string>(StringComparer.Ordinal);
            var clean = new List<NatureNoteEntry>();
            for (int i = 0; i < NatureNotes.Count; i++)
            {
                var entry = NatureNotes[i];
                if (entry == null) continue;
                if (!LocalFiles.IsDay(entry.DateKey)) continue;
                if (!CompanionCatalog.IsValidObservationSpecies(entry.SpeciesKey)) continue;
                string pairKey = entry.DateKey + "|" + entry.SpeciesKey;
                if (!seen.Add(pairKey)) continue;

                if (String.IsNullOrWhiteSpace(entry.RegionKey) ||
                    (!CompanionCatalog.IsValidRegion(entry.RegionKey) && !HomeCatalog.IsSafeOpaqueKey(entry.RegionKey)))
                    entry.RegionKey = CompanionCatalog.DefaultRegionKey;
                if (!CompanionCatalog.IsValidWeather(entry.Weather))
                    entry.Weather = CompanionCatalog.DefaultWeather;
                if (!CompanionCatalog.IsValidTimeOfDay(entry.TimeOfDay))
                    entry.TimeOfDay = CompanionCatalog.DefaultTimeOfDay;
                entry.Note = CompanionCatalog.SanitizeNatureNoteForLoad(entry.Note);
                if (entry.RecordedUtcTicks < 0 || entry.RecordedUtcTicks > DateTime.MaxValue.Ticks)
                    entry.RecordedUtcTicks = 0;
                clean.Add(entry);
            }
            clean.Sort(delegate(NatureNoteEntry a, NatureNoteEntry b)
            {
                int cmp = String.CompareOrdinal(b.DateKey ?? "", a.DateKey ?? "");
                if (cmp != 0) return cmp;
                cmp = b.RecordedUtcTicks.CompareTo(a.RecordedUtcTicks);
                if (cmp != 0) return cmp;
                return String.CompareOrdinal(a.SpeciesKey ?? "", b.SpeciesKey ?? "");
            });
            if (clean.Count > CompanionCatalog.MaxNatureNotes)
                clean.RemoveRange(CompanionCatalog.MaxNatureNotes, clean.Count - CompanionCatalog.MaxNatureNotes);
            NatureNotes = clean;
        }

        public bool HasObserved(string dateKey, string speciesKey)
        {
            if (String.IsNullOrEmpty(dateKey) || String.IsNullOrEmpty(speciesKey) || NatureNotes == null) return false;
            for (int i = 0; i < NatureNotes.Count; i++)
            {
                var n = NatureNotes[i];
                if (n != null && String.Equals(n.DateKey, dateKey, StringComparison.Ordinal) &&
                    String.Equals(n.SpeciesKey, speciesKey, StringComparison.Ordinal))
                    return true;
            }
            return false;
        }

        public string[] BuildObservedToday(string todayDateKey)
        {
            if (String.IsNullOrEmpty(todayDateKey) || NatureNotes == null || NatureNotes.Count == 0)
                return new string[0];
            var list = new List<string>();
            var seen = new HashSet<string>(StringComparer.Ordinal);
            for (int i = 0; i < NatureNotes.Count; i++)
            {
                var n = NatureNotes[i];
                if (n != null && String.Equals(n.DateKey, todayDateKey, StringComparison.Ordinal) &&
                    !String.IsNullOrEmpty(n.SpeciesKey) && seen.Add(n.SpeciesKey))
                    list.Add(n.SpeciesKey);
            }
            return list.ToArray();
        }

        public object[] BuildNatureNotesPayload(bool photoMasked = false)
        {
            if (photoMasked || NatureNotes == null || NatureNotes.Count == 0)
                return new object[0];
            var arr = new object[NatureNotes.Count];
            for (int i = 0; i < NatureNotes.Count; i++)
                arr[i] = NatureNotes[i].ToPayloadObject();
            return arr;
        }

        public object ToPrefsPayloadObject(bool photoMasked = false)
        {
            string safeAppearance = CompanionCatalog.IsValidAppearance(Appearance) ? Appearance : CompanionCatalog.DefaultAppearance;
            string safeMode = CompanionCatalog.IsValidMode(Mode) ? Mode : CompanionCatalog.DefaultMode;
            string safeWildlife = CompanionCatalog.IsValidWildlifeMode(WildlifeMode) ? WildlifeMode : CompanionCatalog.DefaultWildlifeMode;
            string safeSpecies = String.IsNullOrEmpty(SpeciesKey) ? CompanionCatalog.DefaultSpeciesKey : SpeciesKey;
            return new
            {
                schemaVersion = SchemaVersion,
                enabled = Enabled,
                enabledEffective = EnabledEffective,
                speciesKey = safeSpecies,
                speciesKnown = IsSpeciesKnown,
                fallbackReason = FallbackReason,
                nickname = photoMasked ? "" : (Nickname ?? ""),
                appearance = safeAppearance,
                mode = safeMode,
                quietMode = QuietMode,
                wildlifeMode = safeWildlife,
                soundEnabled = SoundEnabled,
                soundEffective = SoundEffective,
                revision = Revision,
                updatedUtcTicks = UpdatedUtcTicks
            };
        }

        public CompanionPrefs Copy()
        {
            var copy = new CompanionPrefs
            {
                ExtensionData = ExtensionData,
                SchemaVersion = SchemaVersion,
                Enabled = Enabled,
                SpeciesKey = SpeciesKey,
                Nickname = Nickname,
                Appearance = Appearance,
                Mode = Mode,
                QuietMode = QuietMode,
                WildlifeMode = WildlifeMode,
                SoundEnabled = SoundEnabled,
                Revision = Revision,
                UpdatedUtcTicks = UpdatedUtcTicks,
                LegacyAppearanceKey = LegacyAppearanceKey,
                LegacyWildOnly = LegacyWildOnly,
                NatureNotes = new List<NatureNoteEntry>()
            };
            if (NatureNotes != null)
            {
                for (int i = 0; i < NatureNotes.Count; i++)
                    if (NatureNotes[i] != null) copy.NatureNotes.Add(NatureNotes[i].Copy());
            }
            return copy;
        }
    }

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

    // 预留本机专用模块（v1.33 划船/观鱼/骑行偏好）：存在时完整无损保留且绝不外泄。
    // v1.33 划船、观鱼垂钓与林间骑行白名单与校验规则（本机专用，零工时/零种树/零惩罚）。
    public static class LeisureCatalog
    {
        public const string DefaultBoatRoute = "shore-loop";
        public const string DefaultBikeRoute = "cabin-bamboo-lake";
        public const string DefaultAnglingMode = "watch";
        public const string DefaultSafeSpot = "cabin-porch";
        public const string DefaultSeason = "spring";
        public const string DefaultRegionKey = "cove";
        public const int MaxFieldGuideEntries = 256;

        public static readonly string[] KindKeys = { "boat", "fish", "bike" };
        public static readonly string[] BoatRouteKeys = { "shore-loop", "free" };
        public static readonly string[] BikeRouteKeys = { "cabin-bamboo-lake", "free" };
        public static readonly string[] AnglingModeKeys = { "watch", "cast" };
        public static readonly string[] SafeSpotKeys = { "cabin-porch", "cove-dock", "angling-pier", "bike-stand" };
        public static readonly string[] SeasonKeys = { "spring", "summer", "autumn", "winter" };
        public static readonly string[] RegionKeys =
        {
            "cabin", "porch", "valley", "sakura", "bamboo", "autumn",
            "hotspring", "coast", "wetland", "clouds", "underground", "ruins",
            "library", "grove", "cove", "lake", "shore", "academy"
        };

        static readonly Dictionary<string, string[]> EntryAllowlistByKind = new Dictionary<string, string[]>(StringComparer.Ordinal)
        {
            {
                "boat", new[]
                {
                    "boat.cove-launch", "boat.reed-loop", "boat.mirror-glide",
                    "boat.dusk-lantern", "boat.rain-ripples", "boat.winter-shore"
                }
            },
            {
                "fish", new[]
                {
                    "fish.koi-kohaku", "fish.koi-yamabuki", "fish.koi-sanke", "fish.koi-shusui",
                    "fish.shore-watch", "fish.gentle-release", "fish.winter-ice-view"
                }
            },
            {
                "bike", new[]
                {
                    "bike.cabin-start", "bike.bamboo-breeze", "bike.lake-shore",
                    "bike.loop-complete", "bike.auto-cruise", "bike.safe-dismount"
                }
            }
        };

        public static bool IsValidKind(string kind)
        {
            return !String.IsNullOrEmpty(kind) && Array.IndexOf(KindKeys, kind) >= 0;
        }

        public static bool IsValidBoatRoute(string route)
        {
            return !String.IsNullOrEmpty(route) && Array.IndexOf(BoatRouteKeys, route) >= 0;
        }

        public static bool IsValidBikeRoute(string route)
        {
            return !String.IsNullOrEmpty(route) && Array.IndexOf(BikeRouteKeys, route) >= 0;
        }

        public static bool IsValidAnglingMode(string mode)
        {
            return !String.IsNullOrEmpty(mode) && Array.IndexOf(AnglingModeKeys, mode) >= 0;
        }

        public static bool IsValidSafeSpot(string spotKey)
        {
            return !String.IsNullOrEmpty(spotKey) && Array.IndexOf(SafeSpotKeys, spotKey) >= 0;
        }

        public static bool IsValidSeason(string season)
        {
            return !String.IsNullOrEmpty(season) && Array.IndexOf(SeasonKeys, season) >= 0;
        }

        public static bool IsValidRegion(string regionKey)
        {
            return !String.IsNullOrEmpty(regionKey) && Array.IndexOf(RegionKeys, regionKey) >= 0;
        }

        public static string[] AllowedEntryKeysForKind(string kind)
        {
            string[] items;
            if (String.IsNullOrEmpty(kind) || !EntryAllowlistByKind.TryGetValue(kind, out items))
                return new string[0];
            var copy = new string[items.Length];
            Array.Copy(items, copy, items.Length);
            return copy;
        }

        public static bool IsValidEntryKeyForKind(string kind, string entryKey)
        {
            string[] items;
            if (String.IsNullOrEmpty(kind) || String.IsNullOrEmpty(entryKey)) return false;
            if (!EntryAllowlistByKind.TryGetValue(kind, out items)) return false;
            return Array.IndexOf(items, entryKey) >= 0;
        }

        public static string DefaultRegionForKind(string kind)
        {
            if (kind == "bike") return "cabin";
            return DefaultRegionKey;
        }

        public static object BuildCatalogPayload()
        {
            var entryMap = new Dictionary<string, string[]>(StringComparer.Ordinal);
            for (int i = 0; i < KindKeys.Length; i++)
                entryMap[KindKeys[i]] = AllowedEntryKeysForKind(KindKeys[i]);

            return new
            {
                kinds = (string[])KindKeys.Clone(),
                boatRoutes = (string[])BoatRouteKeys.Clone(),
                bikeRoutes = (string[])BikeRouteKeys.Clone(),
                anglingModes = (string[])AnglingModeKeys.Clone(),
                safeSpots = (string[])SafeSpotKeys.Clone(),
                seasons = (string[])SeasonKeys.Clone(),
                regions = (string[])RegionKeys.Clone(),
                entryKeysByKind = entryMap,
                maxFieldGuideEntries = MaxFieldGuideEntries
            };
        }
    }

    // 漫游图鉴单条静默记录：按 entryKey 唯一去重、上限 256，绝不发放工时、树数、奖章、连胜或任何惩罚。
    [DataContract]
    public sealed class LeisureFieldGuideEntry : IExtensibleDataObject
    {
        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "entryKey")] public string EntryKey = "";
        [DataMember(Name = "kind")] public string Kind = "";
        [DataMember(Name = "dateKey")] public string DateKey = "";
        [DataMember(Name = "regionKey")] public string RegionKey = LeisureCatalog.DefaultRegionKey;
        [DataMember(Name = "season")] public string Season = LeisureCatalog.DefaultSeason;
        [DataMember(Name = "recordedUtcTicks", EmitDefaultValue = false)] public long RecordedUtcTicks;

        [OnDeserializing]
        void OnDeserializing(StreamingContext context)
        {
            EntryKey = "";
            Kind = "";
            DateKey = "";
            RegionKey = LeisureCatalog.DefaultRegionKey;
            Season = LeisureCatalog.DefaultSeason;
            RecordedUtcTicks = 0;
        }

        public LeisureFieldGuideEntry Copy()
        {
            return new LeisureFieldGuideEntry
            {
                ExtensionData = ExtensionData,
                EntryKey = EntryKey ?? "",
                Kind = Kind ?? "",
                DateKey = DateKey ?? "",
                RegionKey = RegionKey ?? LeisureCatalog.DefaultRegionKey,
                Season = Season ?? LeisureCatalog.DefaultSeason,
                RecordedUtcTicks = RecordedUtcTicks
            };
        }

        public object ToPayloadObject()
        {
            return new
            {
                entryKey = EntryKey ?? "",
                kind = Kind ?? "",
                dateKey = DateKey ?? "",
                regionKey = RegionKey ?? LeisureCatalog.DefaultRegionKey,
                season = Season ?? LeisureCatalog.DefaultSeason
            };
        }
    }

    // 本机专用模块（v1.33 划船、观鱼与骑行偏好及可选静默图鉴）：默认纯本机，绝不外泄到云端/AI/默认迁移包/分享包。
    [DataContract]
    public sealed class LeisurePrefs : IExtensibleDataObject
    {
        public const int CurrentSchemaVersion = 1;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "schemaVersion")] public int SchemaVersion = CurrentSchemaVersion;
        [DataMember(Name = "enabled")] public bool Enabled = true;
        [DataMember(Name = "reducedMotion")] public bool ReducedMotion;
        [DataMember(Name = "autoCruiseDefault")] public bool AutoCruiseDefault;
        [DataMember(Name = "preferredBoatRoute")] public string PreferredBoatRoute = LeisureCatalog.DefaultBoatRoute;
        [DataMember(Name = "preferredBikeRoute")] public string PreferredBikeRoute = LeisureCatalog.DefaultBikeRoute;
        [DataMember(Name = "anglingMode")] public string AnglingMode = LeisureCatalog.DefaultAnglingMode;
        [DataMember(Name = "soundEnabled")] public bool SoundEnabled = true;
        [DataMember(Name = "lastSafeSpot")] public string LastSafeSpot = LeisureCatalog.DefaultSafeSpot;
        [DataMember(Name = "fieldGuide")] public List<LeisureFieldGuideEntry> FieldGuide = new List<LeisureFieldGuideEntry>();
        [DataMember(Name = "revision")] public long Revision;
        [DataMember(Name = "updatedUtcTicks")] public long UpdatedUtcTicks;

        // 兼容 v1.30–v1.32 预留占位字段（无损保留并迁移合法路线键，绝不覆盖新版显式设置）。
        [DataMember(Name = "preferredRouteKey", EmitDefaultValue = false)] public string PreferredRouteKey;

        // 纯运行时诊断标记：跨版本或异常存档中出现未知/损坏 lastSafeSpot 时自动回落至 cabin-porch。
        public bool SafeSpotRecovered;

        [OnDeserializing]
        void OnDeserializing(StreamingContext context)
        {
            SchemaVersion = CurrentSchemaVersion;
            Enabled = true;
            ReducedMotion = false;
            AutoCruiseDefault = false;
            PreferredBoatRoute = null;
            PreferredBikeRoute = null;
            AnglingMode = null;
            SoundEnabled = true;
            LastSafeSpot = null;
            FieldGuide = new List<LeisureFieldGuideEntry>();
            Revision = 0;
            UpdatedUtcTicks = 0;
            PreferredRouteKey = null;
            SafeSpotRecovered = false;
        }

        public bool IsFutureSchemaReadOnly { get { return SchemaVersion > CurrentSchemaVersion; } }
        public bool SoundEffective { get { return Enabled && SoundEnabled; } }
        public int FieldGuideCount { get { return FieldGuide == null ? 0 : FieldGuide.Count; } }

        public void Normalize()
        {
            if (SchemaVersion <= 0) SchemaVersion = CurrentSchemaVersion;

            if (String.IsNullOrEmpty(PreferredBoatRoute) && LeisureCatalog.IsValidBoatRoute(PreferredRouteKey))
                PreferredBoatRoute = PreferredRouteKey;
            if (!LeisureCatalog.IsValidBoatRoute(PreferredBoatRoute))
                PreferredBoatRoute = LeisureCatalog.DefaultBoatRoute;

            if (String.IsNullOrEmpty(PreferredBikeRoute) && LeisureCatalog.IsValidBikeRoute(PreferredRouteKey))
                PreferredBikeRoute = PreferredRouteKey;
            if (!LeisureCatalog.IsValidBikeRoute(PreferredBikeRoute))
                PreferredBikeRoute = LeisureCatalog.DefaultBikeRoute;

            if (!LeisureCatalog.IsValidAnglingMode(AnglingMode))
                AnglingMode = LeisureCatalog.DefaultAnglingMode;

            if (LastSafeSpot == null)
            {
                LastSafeSpot = LeisureCatalog.DefaultSafeSpot;
            }
            else if (!LeisureCatalog.IsValidSafeSpot(LastSafeSpot))
            {
                LastSafeSpot = LeisureCatalog.DefaultSafeSpot;
                SafeSpotRecovered = true;
            }

            if (Revision < 0) Revision = 0;
            if (UpdatedUtcTicks < 0 || UpdatedUtcTicks > DateTime.MaxValue.Ticks) UpdatedUtcTicks = 0;

            NormalizeFieldGuide();
        }

        void NormalizeFieldGuide()
        {
            if (FieldGuide == null)
            {
                FieldGuide = new List<LeisureFieldGuideEntry>();
                return;
            }
            var seen = new HashSet<string>(StringComparer.Ordinal);
            var clean = new List<LeisureFieldGuideEntry>();
            for (int i = 0; i < FieldGuide.Count; i++)
            {
                var entry = FieldGuide[i];
                if (entry == null) continue;
                if (!LeisureCatalog.IsValidKind(entry.Kind)) continue;
                if (!LeisureCatalog.IsValidEntryKeyForKind(entry.Kind, entry.EntryKey)) continue;
                if (!LocalFiles.IsDay(entry.DateKey)) continue;
                if (!seen.Add(entry.EntryKey)) continue;

                if (!LeisureCatalog.IsValidRegion(entry.RegionKey))
                    entry.RegionKey = LeisureCatalog.DefaultRegionForKind(entry.Kind);
                if (!LeisureCatalog.IsValidSeason(entry.Season))
                    entry.Season = LeisureCatalog.DefaultSeason;
                if (entry.RecordedUtcTicks < 0 || entry.RecordedUtcTicks > DateTime.MaxValue.Ticks)
                    entry.RecordedUtcTicks = 0;
                clean.Add(entry);
            }
            clean.Sort(delegate(LeisureFieldGuideEntry a, LeisureFieldGuideEntry b)
            {
                int cmp = String.CompareOrdinal(b.DateKey ?? "", a.DateKey ?? "");
                if (cmp != 0) return cmp;
                cmp = b.RecordedUtcTicks.CompareTo(a.RecordedUtcTicks);
                if (cmp != 0) return cmp;
                return String.CompareOrdinal(a.EntryKey ?? "", b.EntryKey ?? "");
            });
            if (clean.Count > LeisureCatalog.MaxFieldGuideEntries)
                clean.RemoveRange(LeisureCatalog.MaxFieldGuideEntries, clean.Count - LeisureCatalog.MaxFieldGuideEntries);
            FieldGuide = clean;
        }

        public bool HasFieldGuideEntry(string entryKey)
        {
            if (String.IsNullOrEmpty(entryKey) || FieldGuide == null) return false;
            for (int i = 0; i < FieldGuide.Count; i++)
            {
                var item = FieldGuide[i];
                if (item != null && String.Equals(item.EntryKey, entryKey, StringComparison.Ordinal))
                    return true;
            }
            return false;
        }

        public object[] BuildFieldGuidePayload(bool photoMasked = false)
        {
            if (photoMasked || FieldGuide == null || FieldGuide.Count == 0)
                return new object[0];
            var arr = new object[FieldGuide.Count];
            for (int i = 0; i < FieldGuide.Count; i++)
                arr[i] = FieldGuide[i].ToPayloadObject();
            return arr;
        }

        public object ToPrefsPayloadObject(bool photoMasked = false)
        {
            string safeBoat = LeisureCatalog.IsValidBoatRoute(PreferredBoatRoute) ? PreferredBoatRoute : LeisureCatalog.DefaultBoatRoute;
            string safeBike = LeisureCatalog.IsValidBikeRoute(PreferredBikeRoute) ? PreferredBikeRoute : LeisureCatalog.DefaultBikeRoute;
            string safeAngling = LeisureCatalog.IsValidAnglingMode(AnglingMode) ? AnglingMode : LeisureCatalog.DefaultAnglingMode;
            bool spotValid = LeisureCatalog.IsValidSafeSpot(LastSafeSpot);
            bool recovered = !photoMasked && (SafeSpotRecovered || (!String.IsNullOrEmpty(LastSafeSpot) && !spotValid));
            string safeSpot = photoMasked
                ? LeisureCatalog.DefaultSafeSpot
                : (spotValid ? LastSafeSpot : LeisureCatalog.DefaultSafeSpot);
            return new
            {
                schemaVersion = SchemaVersion,
                enabled = Enabled,
                reducedMotion = ReducedMotion,
                autoCruiseDefault = AutoCruiseDefault,
                preferredBoatRoute = safeBoat,
                preferredBikeRoute = safeBike,
                anglingMode = safeAngling,
                soundEnabled = SoundEnabled,
                soundEffective = SoundEffective,
                lastSafeSpot = safeSpot,
                safeSpotRecovered = recovered,
                revision = Revision,
                updatedUtcTicks = UpdatedUtcTicks
            };
        }

        public LeisurePrefs Copy()
        {
            var copy = new LeisurePrefs
            {
                ExtensionData = ExtensionData,
                SchemaVersion = SchemaVersion,
                Enabled = Enabled,
                ReducedMotion = ReducedMotion,
                AutoCruiseDefault = AutoCruiseDefault,
                PreferredBoatRoute = PreferredBoatRoute,
                PreferredBikeRoute = PreferredBikeRoute,
                AnglingMode = AnglingMode,
                SoundEnabled = SoundEnabled,
                LastSafeSpot = LastSafeSpot,
                Revision = Revision,
                UpdatedUtcTicks = UpdatedUtcTicks,
                PreferredRouteKey = PreferredRouteKey,
                SafeSpotRecovered = SafeSpotRecovered,
                FieldGuide = new List<LeisureFieldGuideEntry>()
            };
            if (FieldGuide != null)
            {
                for (int i = 0; i < FieldGuide.Count; i++)
                    if (FieldGuide[i] != null) copy.FieldGuide.Add(FieldGuide[i].Copy());
            }
            return copy;
        }
    }

    // 统一本机扩展信封（home-state.json）：默认纯本机，不进云同步、不进 AI、不进默认迁移包。
    [DataContract]
    public sealed class LocalExtensionEnvelope : IExtensibleDataObject
    {
        public const int CurrentSchemaVersion = 1;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "schemaVersion")] public int SchemaVersion = CurrentSchemaVersion;
        [DataMember(Name = "revision")] public int Revision;
        [DataMember(Name = "updatedUtcTicks")] public long UpdatedUtcTicks;
        [DataMember(Name = "homeLayout", EmitDefaultValue = false)] public HomeLayout HomeLayout;
        [DataMember(Name = "projectMilestones", EmitDefaultValue = false)] public ProjectMilestoneCollection ProjectMilestones;
        [DataMember(Name = "companionPrefs", EmitDefaultValue = false)] public CompanionPrefs CompanionPrefs;
        [DataMember(Name = "readingState", EmitDefaultValue = false)] public ReadingState ReadingState;
        [DataMember(Name = "leisurePrefs", EmitDefaultValue = false)] public LeisurePrefs LeisurePrefs;

        public bool IsFutureSchemaReadOnly
        {
            get
            {
                if (SchemaVersion > CurrentSchemaVersion) return true;
                if (HomeLayout != null && HomeLayout.IsFutureSchemaReadOnly) return true;
                if (ProjectMilestones != null && ProjectMilestones.IsFutureSchemaReadOnly) return true;
                if (CompanionPrefs != null && CompanionPrefs.IsFutureSchemaReadOnly) return true;
                if (ReadingState != null && ReadingState.IsFutureSchemaReadOnly) return true;
                if (LeisurePrefs != null && LeisurePrefs.IsFutureSchemaReadOnly) return true;
                return false;
            }
        }

        public string FutureSchemaDiagnostic()
        {
            if (SchemaVersion > CurrentSchemaVersion)
                return "书房扩展数据来自更新的版本（Envelope Schema " + SchemaVersion + "），当前处于只读保护状态，拒绝有损写回。";
            if (HomeLayout != null && HomeLayout.IsFutureSchemaReadOnly)
                return "家园布置来自更新的版本（HomeLayout Schema " + HomeLayout.SchemaVersion + "），当前处于只读保护状态。";
            if (ProjectMilestones != null && ProjectMilestones.IsFutureSchemaReadOnly)
                return "进度里程碑来自更新的版本（ProjectMilestones Schema " + ProjectMilestones.SchemaVersion + "），当前处于只读保护状态。";
            if (CompanionPrefs != null && CompanionPrefs.IsFutureSchemaReadOnly)
                return "伙伴偏好来自更新的版本（CompanionPrefs Schema " + CompanionPrefs.SchemaVersion + "），当前处于只读保护状态。";
            if (ReadingState != null && ReadingState.IsFutureSchemaReadOnly)
                return "书院阅读状态来自更新的版本（ReadingState Schema " + ReadingState.SchemaVersion + "），当前处于只读保护状态。";
            if (LeisurePrefs != null && LeisurePrefs.IsFutureSchemaReadOnly)
                return "休闲偏好来自更新的版本（LeisurePrefs Schema " + LeisurePrefs.SchemaVersion + "），当前处于只读保护状态。";
            return "";
        }

        public HomeLayout EnsureHomeLayout()
        {
            if (HomeLayout == null) HomeLayout = new HomeLayout();
            return HomeLayout;
        }

        public ProjectMilestoneCollection EnsureMilestones()
        {
            if (ProjectMilestones == null) ProjectMilestones = new ProjectMilestoneCollection();
            return ProjectMilestones;
        }

        public CompanionPrefs EnsureCompanionPrefs()
        {
            if (CompanionPrefs == null) CompanionPrefs = new CompanionPrefs();
            return CompanionPrefs;
        }

        public ReadingState EnsureReadingState()
        {
            if (ReadingState == null) ReadingState = new ReadingState();
            return ReadingState;
        }

        public LeisurePrefs EnsureLeisurePrefs()
        {
            if (LeisurePrefs == null) LeisurePrefs = new LeisurePrefs();
            return LeisurePrefs;
        }

        public void Normalize()
        {
            if (SchemaVersion <= 0) SchemaVersion = CurrentSchemaVersion;
            if (Revision < 0) Revision = 0;
            if (UpdatedUtcTicks < 0 || UpdatedUtcTicks > DateTime.MaxValue.Ticks) UpdatedUtcTicks = 0;
            if (HomeLayout == null) HomeLayout = new HomeLayout();
            HomeLayout.Normalize();
            if (ProjectMilestones == null) ProjectMilestones = new ProjectMilestoneCollection();
            ProjectMilestones.Normalize();
            if (CompanionPrefs != null) CompanionPrefs.Normalize();
            if (ReadingState != null) ReadingState.Normalize();
            if (LeisurePrefs != null) LeisurePrefs.Normalize();
        }

        public void BumpRevision()
        {
            if (Revision < Int32.MaxValue) Revision++;
            else Revision = 1;
            UpdatedUtcTicks = DateTime.UtcNow.Ticks;
        }

        public LocalExtensionEnvelope Copy()
        {
            return new LocalExtensionEnvelope
            {
                ExtensionData = ExtensionData,
                SchemaVersion = SchemaVersion,
                Revision = Revision,
                UpdatedUtcTicks = UpdatedUtcTicks,
                HomeLayout = HomeLayout == null ? null : HomeLayout.Copy(),
                ProjectMilestones = ProjectMilestones == null ? null : ProjectMilestones.Copy(),
                CompanionPrefs = CompanionPrefs == null ? null : CompanionPrefs.Copy(),
                ReadingState = ReadingState == null ? null : ReadingState.Copy(),
                LeisurePrefs = LeisurePrefs == null ? null : LeisurePrefs.Copy()
            };
        }
    }

    // 磁盘存储管理器：原子写、before-1.30 升级预备份、损坏文件归档与高版本只读拒绝写回。
    public sealed class HomeStateStore
    {
        public const string FileName = "home-state.json";
        public const int MaxFileBytes = 8 * 1024 * 1024;

        public readonly string DirectoryPath;
        public string LastError { get; private set; }
        public string RawReadOnlyJson { get; private set; }
        public bool WasRecoveredFromCorruption { get; private set; }
        internal string WriteBlockReason { get; private set; }
        bool stageOnly;

        // 测试注入钩子：若不为 null，Save 时改走此回调以便精确验证写入失败回滚。
        public Func<string, byte[], bool> AtomicWriteOverride;

        public string FilePath { get { return Path.Combine(DirectoryPath, FileName); } }
        public string V130UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.30"); } }
        public string V131UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.31"); } }
        public string V132UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.32"); } }
        public string V133UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.33"); } }
        public string V137UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.37"); } }

        public HomeStateStore(string directoryPath)
        {
            if (String.IsNullOrWhiteSpace(directoryPath))
                throw new ArgumentException("数据目录无效。");
            DirectoryPath = directoryPath;
            LastError = "";
        }

        static DataContractJsonSerializer CreateSerializer()
        {
            var settings = new DataContractJsonSerializerSettings { UseSimpleDictionaryFormat = true };
            return new DataContractJsonSerializer(typeof(LocalExtensionEnvelope), settings);
        }

        public static string SerializeEnvelope(LocalExtensionEnvelope envelope)
        {
            using (var ms = new MemoryStream())
            {
                CreateSerializer().WriteObject(ms, envelope ?? new LocalExtensionEnvelope());
                return LocalFiles.Utf8.GetString(ms.ToArray());
            }
        }

        public static LocalExtensionEnvelope DeserializeEnvelope(string json)
        {
            if (String.IsNullOrWhiteSpace(json)) throw new SerializationException("空 JSON 内容。");
            using (var ms = new MemoryStream(LocalFiles.Utf8.GetBytes(json)))
            {
                var obj = (LocalExtensionEnvelope)CreateSerializer().ReadObject(ms);
                if (obj == null || obj.SchemaVersion < 0)
                    throw new SerializationException("无效的扩展信封版本。");
                return obj;
            }
        }

        public LocalExtensionEnvelope Load()
        {
            LastError = "";
            RawReadOnlyJson = null;
            WasRecoveredFromCorruption = false;
            WriteBlockReason = "";
            string raw;
            try
            {
                // 文件被占用、无权读取、超限都不是内容损坏。不要将临时的空白显示写回。
                using (var file = new FileStream(FilePath, FileMode.Open, FileAccess.Read, FileShare.Read))
                {
                    if (file.Length > MaxFileBytes)
                        return ProtectOriginal("林地存档超过 8 MiB，已保护原文件。请先备份并检查 home-state.json。");
                    using (var reader = new StreamReader(file, LocalFiles.Utf8, true))
                        raw = reader.ReadToEnd();
                }
            }
            catch (FileNotFoundException) { return DefaultEnvelope(); }
            catch (DirectoryNotFoundException) { return DefaultEnvelope(); }
            catch (DecoderFallbackException) { return ArchiveCorruption(); }
            catch (Exception ex)
            {
                if (!ReviewLog.IsFileError(ex)) throw;
                return ProtectOriginal("暂时无法读取林地存档，已停止写入。请检查文件占用和目录权限后重启森时。");
            }
            try
            {
                var loaded = DeserializeEnvelope(raw);
                if (loaded.IsFutureSchemaReadOnly)
                {
                    RawReadOnlyJson = raw;
                    if (loaded.HomeLayout == null) loaded.HomeLayout = new HomeLayout();
                    if (loaded.ProjectMilestones == null) loaded.ProjectMilestones = new ProjectMilestoneCollection();
                    // 仅确保运行时展示安全，绝不覆写磁盘原文件。
                    EnsureDisplaySafeReadOnly(loaded);
                    return loaded;
                }
                loaded.Normalize();
                return loaded;
            }
            catch (SerializationException) { return ArchiveCorruption(); }
            catch (System.Xml.XmlException) { return ArchiveCorruption(); }
            catch (Exception)
            {
                return ProtectOriginal("林地存档无法解析，已停止写入并保留原文件。");
            }
        }

        static LocalExtensionEnvelope DefaultEnvelope()
        {
            var fresh = new LocalExtensionEnvelope();
            fresh.Normalize();
            return fresh;
        }

        LocalExtensionEnvelope ProtectOriginal(string message)
        {
            WriteBlockReason = LastError = message;
            return DefaultEnvelope();
        }

        LocalExtensionEnvelope ArchiveCorruption()
        {
            try
            {
                string archive = Path.Combine(DirectoryPath,
                    "home-state.unreadable-" + DateTime.Now.ToString("yyyyMMdd-HHmmssfff", CultureInfo.InvariantCulture) + ".json");
                File.Copy(FilePath, archive, false);
            }
            catch (Exception)
            {
                return ProtectOriginal("林地存档解析失败，且无法建立备份。已停止写入并保留原文件。");
            }
            WasRecoveredFromCorruption = true;
            LastError = "林地存档未能读取，已归档受损文件并恢复默认布置。";
            return DefaultEnvelope();
        }

        static void EnsureDisplaySafeReadOnly(LocalExtensionEnvelope env)
        {
            if (env.HomeLayout != null)
            {
                if (!HomeCatalog.IsValidRoom(env.HomeLayout.RoomKey)) env.HomeLayout.RoomKey = HomeCatalog.DefaultRoomKey;
                if (!HomeCatalog.IsValidTheme(env.HomeLayout.ThemeKey)) env.HomeLayout.ThemeKey = HomeCatalog.DefaultThemeKey;
                if (env.HomeLayout.Slots == null) env.HomeLayout.Slots = HomeCatalog.RecommendedSlots(env.HomeLayout.ThemeKey);
            }
            if (env.ProjectMilestones != null && env.ProjectMilestones.Items == null)
                env.ProjectMilestones.Items = new List<ProjectMilestone>();
            if (env.CompanionPrefs != null)
            {
                if (env.CompanionPrefs.NatureNotes == null)
                    env.CompanionPrefs.NatureNotes = new List<NatureNoteEntry>();
                if (!CompanionCatalog.IsValidAppearance(env.CompanionPrefs.Appearance))
                    env.CompanionPrefs.Appearance = CompanionCatalog.DefaultAppearance;
                if (!CompanionCatalog.IsValidMode(env.CompanionPrefs.Mode))
                    env.CompanionPrefs.Mode = CompanionCatalog.DefaultMode;
                if (!CompanionCatalog.IsValidWildlifeMode(env.CompanionPrefs.WildlifeMode))
                    env.CompanionPrefs.WildlifeMode = CompanionCatalog.DefaultWildlifeMode;
                if (env.CompanionPrefs.Nickname == null)
                    env.CompanionPrefs.Nickname = "";
            }
            if (env.ReadingState != null)
            {
                if (env.ReadingState.Prefs == null) env.ReadingState.Prefs = new ReadingPrefs();
                env.ReadingState.Prefs.Normalize();
                if (env.ReadingState.Groups == null) env.ReadingState.Groups = new List<ReadingGroupRecord>();
                if (env.ReadingState.Cards == null) env.ReadingState.Cards = new List<ReadingCardRecord>();
                if (env.ReadingState.Reviews == null) env.ReadingState.Reviews = new Dictionary<string, ReadingReviewRecord>(StringComparer.Ordinal);
                if (env.ReadingState.UndoStack == null) env.ReadingState.UndoStack = new List<ReadingUndoEntry>();
            }
            if (env.LeisurePrefs != null)
            {
                if (env.LeisurePrefs.FieldGuide == null)
                    env.LeisurePrefs.FieldGuide = new List<LeisureFieldGuideEntry>();
                if (!LeisureCatalog.IsValidBoatRoute(env.LeisurePrefs.PreferredBoatRoute))
                    env.LeisurePrefs.PreferredBoatRoute = LeisureCatalog.DefaultBoatRoute;
                if (!LeisureCatalog.IsValidBikeRoute(env.LeisurePrefs.PreferredBikeRoute))
                    env.LeisurePrefs.PreferredBikeRoute = LeisureCatalog.DefaultBikeRoute;
                if (!LeisureCatalog.IsValidAnglingMode(env.LeisurePrefs.AnglingMode))
                    env.LeisurePrefs.AnglingMode = LeisureCatalog.DefaultAnglingMode;
                if (!String.IsNullOrEmpty(env.LeisurePrefs.LastSafeSpot) && !LeisureCatalog.IsValidSafeSpot(env.LeisurePrefs.LastSafeSpot))
                    env.LeisurePrefs.SafeSpotRecovered = true;
            }
        }

        public bool Save(LocalExtensionEnvelope envelope)
        {
            if (!String.IsNullOrEmpty(WriteBlockReason) || !String.IsNullOrEmpty(RawReadOnlyJson))
            {
                LastError = !String.IsNullOrEmpty(WriteBlockReason) ? WriteBlockReason : "林地存档来自更高版本，暂时只读。";
                return false;
            }
            if (envelope == null)
            {
                LastError = "扩展数据对象为空。";
                return false;
            }
            if (envelope.IsFutureSchemaReadOnly)
            {
                LastError = envelope.FutureSchemaDiagnostic();
                return false;
            }
            if (stageOnly) return true;
            try
            {
                string json = SerializeEnvelope(envelope);
                byte[] bytes = LocalFiles.Utf8.GetBytes(json);
                if (bytes.Length > MaxFileBytes)
                {
                    LastError = "本次保存将超过 8 MiB，已保留上次的林地存档。";
                    return false;
                }
                Directory.CreateDirectory(DirectoryPath);
                EnsureBeforeV130Backup();
                EnsureBeforeV131Backup();
                EnsureBeforeV132Backup();
                EnsureBeforeV133Backup();
                if (File.Exists(FilePath))
                {
                    string original = Path.Combine(V137UpgradeSnapshot, FileName);
                    if (!File.Exists(original))
                    {
                        Directory.CreateDirectory(V137UpgradeSnapshot);
                        LocalFiles.Atomic(original, File.ReadAllBytes(FilePath));
                    }
                }
                if (AtomicWriteOverride != null)
                {
                    if (!AtomicWriteOverride(FilePath, bytes))
                    {
                        LastError = "书房设置写入磁盘失败，已恢复上次保存的布置。";
                        return false;
                    }
                }
                else
                {
                    LocalFiles.Atomic(FilePath, bytes);
                }
                LastError = "";
                return true;
            }
            catch (Exception)
            {
                LastError = "书房设置暂时无法保存，已恢复上次保存的布置。";
                return false;
            }
        }

        // 先在副本执行各模块已有的清理规则，合并成一次写入。主历史提交失败时按原字节恢复。
        internal bool ResetWithHistory(LocalExtensionEnvelope current, Func<bool> commitHistory,
            out LocalExtensionEnvelope result, out string error)
        {
            result = current;
            error = WriteBlockReason ?? "";
            if (current.IsFutureSchemaReadOnly) error = current.FutureSchemaDiagnostic();
            if (error.Length > 0) return false;
            var pending = current.Copy();
            var staging = new HomeStateStore(DirectoryPath) { stageOnly = true };
            var room = pending.EnsureHomeLayout();
            if (!String.IsNullOrEmpty(room.DisplaySpecies))
            {
                room.DisplaySpecies = null;
                room.Revision = room.Revision < Int32.MaxValue ? room.Revision + 1 : 1;
                pending.BumpRevision();
            }
            if (!new ProjectMilestoneStore(staging, pending).ClearAll(out error) ||
                !new CompanionPrefsStore(staging, pending).ClearPersonalData(out error) ||
                !new ReadingStore(staging, pending).ClearPersonalData(out error) ||
                !new LeisurePrefsStore(staging, pending).ClearPersonalData(out error)) return false;
            bool changed = pending.Revision != current.Revision;
            byte[] original = null;
            if (changed)
            {
                try { original = File.ReadAllBytes(FilePath); }
                catch (FileNotFoundException) { }
                catch (DirectoryNotFoundException) { }
                catch (Exception ex)
                {
                    if (!ReviewLog.IsFileError(ex)) throw;
                    error = "无法备份当前林地存档，未重置历史。";
                    return false;
                }
                if (!Save(pending)) { error = LastError; return false; }
            }
            bool committed = false;
            try { committed = commitHistory(); }
            finally
            {
                if (!committed && changed)
                {
                    try
                    {
                        if (original == null) File.Delete(FilePath);
                        else LocalFiles.Atomic(FilePath, original);
                    }
                    catch (Exception ex)
                    {
                        if (!ReviewLog.IsFileError(ex)) throw;
                        error = "主历史未重置，林地存档回滚失败，请检查存储目录。";
                        try
                        {
                            if (original != null)
                            {
                                string rescue = Path.Combine(DirectoryPath, "home-state.recovery-" + Guid.NewGuid().ToString("N") + ".json");
                                LocalFiles.Atomic(rescue, original);
                                error += " 已保留原档 " + rescue;
                            }
                        }
                        catch (Exception) { error += " 请保持程序开启并检查磁盘权限。"; }
                    }
                }
            }
            if (committed) result = pending;
            return committed;
        }

        public string ExportOptInJson(LocalExtensionEnvelope envelope)
        {
            if (!String.IsNullOrEmpty(WriteBlockReason) || WasRecoveredFromCorruption)
                throw new InvalidDataException("林地存档读取失败，已取消导出以免误用空白备份。");
            if (envelope != null && envelope.IsFutureSchemaReadOnly && !String.IsNullOrEmpty(RawReadOnlyJson))
                return RawReadOnlyJson;
            return SerializeEnvelope(envelope ?? new LocalExtensionEnvelope());
        }

        // 供 DataTransfer 显式勾选导出/导入使用：严格校验 home-state.json，高版本只读保留原字节。
        public static bool TryInspectJson(
            string rawJson,
            out LocalExtensionEnvelope envelope,
            out bool isFutureReadOnly,
            out string warning,
            out string error)
        {
            envelope = null;
            isFutureReadOnly = false;
            warning = "";
            error = "";
            if (String.IsNullOrWhiteSpace(rawJson))
            {
                error = "备份中的 home-state.json 内容为空。";
                return false;
            }
            if (LocalFiles.Utf8.GetByteCount(rawJson) > MaxFileBytes)
            {
                error = "备份中的 home-state.json 超出大小限制。";
                return false;
            }
            try
            {
                var parsed = DeserializeEnvelope(rawJson);
                if (parsed.IsFutureSchemaReadOnly)
                {
                    isFutureReadOnly = true;
                    warning = parsed.FutureSchemaDiagnostic();
                    EnsureDisplaySafeReadOnly(parsed);
                }
                else
                {
                    parsed.Normalize();
                }
                envelope = parsed;
                return true;
            }
            catch (Exception)
            {
                error = "备份中的 home-state.json 格式损坏，已取消导入。";
                return false;
            }
        }

        public static void ApplyOptInJson(string targetDataDir, string validatedJson, string backupDir)
        {
            if (String.IsNullOrWhiteSpace(targetDataDir) || String.IsNullOrWhiteSpace(validatedJson)) return;
            if (LocalFiles.Utf8.GetByteCount(validatedJson) > MaxFileBytes)
                throw new InvalidDataException("林地存档超过 8 MiB，已取消导入。");
            Directory.CreateDirectory(targetDataDir);
            string dest = Path.Combine(targetDataDir, FileName);
            if (!String.IsNullOrWhiteSpace(backupDir) && File.Exists(dest))
            {
                Directory.CreateDirectory(backupDir);
                File.Copy(dest, Path.Combine(backupDir, FileName), true);
            }
            LocalFiles.Atomic(dest, LocalFiles.Utf8.GetBytes(validatedJson));
        }

        void EnsureBeforeV130Backup()
        {
            string stateFile = Path.Combine(DirectoryPath, "state.json");
            if (!File.Exists(stateFile) || Directory.Exists(V130UpgradeSnapshot)) return;

            string root = Path.GetDirectoryName(V130UpgradeSnapshot);
            Directory.CreateDirectory(root);
            string staging = Path.Combine(root, "pending-v130-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(staging);
            try
            {
                File.Copy(stateFile, Path.Combine(staging, "state.json"), true);
                string diaryFile = Path.Combine(DirectoryPath, "three-lines.json");
                if (File.Exists(diaryFile))
                    File.Copy(diaryFile, Path.Combine(staging, "three-lines.json"), true);
                if (File.Exists(FilePath))
                    File.Copy(FilePath, Path.Combine(staging, FileName), true);

                try
                {
                    Directory.Move(staging, V130UpgradeSnapshot);
                }
                catch (IOException)
                {
                    CopyStagingFallback(staging, V130UpgradeSnapshot);
                }
                catch (UnauthorizedAccessException)
                {
                    CopyStagingFallback(staging, V130UpgradeSnapshot);
                }
            }
            finally
            {
                if (Directory.Exists(staging))
                {
                    try { Directory.Delete(staging, true); } catch { }
                }
            }
        }

        void EnsureBeforeV131Backup()
        {
            string stateFile = Path.Combine(DirectoryPath, "state.json");
            bool hasPrior = File.Exists(FilePath) || File.Exists(stateFile);
            if (!hasPrior || Directory.Exists(V131UpgradeSnapshot)) return;

            string root = Path.GetDirectoryName(V131UpgradeSnapshot);
            Directory.CreateDirectory(root);
            string staging = Path.Combine(root, "pending-v131-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(staging);
            try
            {
                if (File.Exists(FilePath))
                    File.Copy(FilePath, Path.Combine(staging, FileName), true);
                if (File.Exists(stateFile))
                    File.Copy(stateFile, Path.Combine(staging, "state.json"), true);
                string diaryFile = Path.Combine(DirectoryPath, "three-lines.json");
                if (File.Exists(diaryFile))
                    File.Copy(diaryFile, Path.Combine(staging, "three-lines.json"), true);

                try
                {
                    Directory.Move(staging, V131UpgradeSnapshot);
                }
                catch (IOException)
                {
                    CopyStagingFallback(staging, V131UpgradeSnapshot);
                }
                catch (UnauthorizedAccessException)
                {
                    CopyStagingFallback(staging, V131UpgradeSnapshot);
                }
            }
            finally
            {
                if (Directory.Exists(staging))
                {
                    try { Directory.Delete(staging, true); } catch { }
                }
            }
        }

        void EnsureBeforeV132Backup()
        {
            string stateFile = Path.Combine(DirectoryPath, "state.json");
            bool hasPrior = File.Exists(FilePath) || File.Exists(stateFile);
            if (!hasPrior || Directory.Exists(V132UpgradeSnapshot)) return;

            string root = Path.GetDirectoryName(V132UpgradeSnapshot);
            Directory.CreateDirectory(root);
            string staging = Path.Combine(root, "pending-v132-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(staging);
            try
            {
                if (File.Exists(FilePath))
                    File.Copy(FilePath, Path.Combine(staging, FileName), true);
                if (File.Exists(stateFile))
                    File.Copy(stateFile, Path.Combine(staging, "state.json"), true);
                string diaryFile = Path.Combine(DirectoryPath, "three-lines.json");
                if (File.Exists(diaryFile))
                    File.Copy(diaryFile, Path.Combine(staging, "three-lines.json"), true);

                try
                {
                    Directory.Move(staging, V132UpgradeSnapshot);
                }
                catch (IOException)
                {
                    CopyStagingFallback(staging, V132UpgradeSnapshot);
                }
                catch (UnauthorizedAccessException)
                {
                    CopyStagingFallback(staging, V132UpgradeSnapshot);
                }
            }
            finally
            {
                if (Directory.Exists(staging))
                {
                    try { Directory.Delete(staging, true); } catch { }
                }
            }
        }

        void EnsureBeforeV133Backup()
        {
            string stateFile = Path.Combine(DirectoryPath, "state.json");
            bool hasPrior = File.Exists(FilePath) || File.Exists(stateFile);
            if (!hasPrior || Directory.Exists(V133UpgradeSnapshot)) return;

            string root = Path.GetDirectoryName(V133UpgradeSnapshot);
            Directory.CreateDirectory(root);
            string staging = Path.Combine(root, "pending-v133-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(staging);
            try
            {
                if (File.Exists(FilePath))
                    File.Copy(FilePath, Path.Combine(staging, FileName), true);
                if (File.Exists(stateFile))
                    File.Copy(stateFile, Path.Combine(staging, "state.json"), true);
                string diaryFile = Path.Combine(DirectoryPath, "three-lines.json");
                if (File.Exists(diaryFile))
                    File.Copy(diaryFile, Path.Combine(staging, "three-lines.json"), true);

                try
                {
                    Directory.Move(staging, V133UpgradeSnapshot);
                }
                catch (IOException)
                {
                    CopyStagingFallback(staging, V133UpgradeSnapshot);
                }
                catch (UnauthorizedAccessException)
                {
                    CopyStagingFallback(staging, V133UpgradeSnapshot);
                }
            }
            finally
            {
                if (Directory.Exists(staging))
                {
                    try { Directory.Delete(staging, true); } catch { }
                }
            }
        }

        static void CopyStagingFallback(string staging, string target)
        {
            Directory.CreateDirectory(target);
            string[] files = Directory.GetFiles(staging);
            for (int i = 0; i < files.Length; i++)
            {
                string dest = Path.Combine(target, Path.GetFileName(files[i]));
                LocalFiles.Atomic(dest, File.ReadAllBytes(files[i]));
            }
        }
    }

    public sealed class HomeLayoutMutationResult
    {
        public bool Ok;
        public bool Duplicate;
        public bool ReadOnly;
        public string Op = "";
        public string Code = "";
        public string Message = "";
        public int Revision;
        public HomeLayout Layout;
    }

    // 家园布置状态存储：白名单校验、(session, rev, seq) 幂等去重、原子提交与失败回滚。
    public sealed class HomeLayoutStore
    {
        const int MaxDedupeEntries = 128;

        readonly HomeStateStore store;
        readonly LocalExtensionEnvelope envelope;
        readonly Dictionary<string, HomeLayoutMutationResult> dedupeMap = new Dictionary<string, HomeLayoutMutationResult>(StringComparer.Ordinal);
        readonly Queue<string> dedupeOrder = new Queue<string>();

        public HomeStateStore BackingStore { get { return store; } }
        public LocalExtensionEnvelope Envelope { get { return envelope; } }
        public HomeLayout CurrentLayout { get { return envelope.EnsureHomeLayout(); } }
        public bool IsReadOnly { get { return envelope.IsFutureSchemaReadOnly; } }
        public string ReadOnlyReason { get { return envelope.FutureSchemaDiagnostic(); } }

        public HomeLayoutStore(HomeStateStore store, LocalExtensionEnvelope envelope)
        {
            if (store == null) throw new ArgumentNullException("store");
            if (envelope == null) throw new ArgumentNullException("envelope");
            this.store = store;
            this.envelope = envelope;
            this.envelope.EnsureHomeLayout();
        }

        static string DedupeKey(int session, int rev, int seq)
        {
            return session.ToString(CultureInfo.InvariantCulture) + ":" +
                rev.ToString(CultureInfo.InvariantCulture) + ":" +
                seq.ToString(CultureInfo.InvariantCulture);
        }

        void RememberDedupe(string key, HomeLayoutMutationResult result)
        {
            if (dedupeMap.ContainsKey(key)) return;
            var cached = new HomeLayoutMutationResult
            {
                Ok = result.Ok,
                Duplicate = true,
                ReadOnly = result.ReadOnly,
                Op = result.Op,
                Code = result.Code,
                Message = result.Message,
                Revision = result.Revision,
                Layout = result.Layout == null ? null : result.Layout.Copy()
            };
            dedupeMap[key] = cached;
            dedupeOrder.Enqueue(key);
            while (dedupeOrder.Count > MaxDedupeEntries)
            {
                string oldest = dedupeOrder.Dequeue();
                dedupeMap.Remove(oldest);
            }
        }

        public bool ApplyLayout(int session, int expectedRev, int seq, string themeKey, IDictionary<string, string> slotUpdates, out HomeLayoutMutationResult result)
        {
            return ApplyLayout(session, expectedRev, seq, themeKey, slotUpdates, null, null, 0, out result);
        }

        public bool SetKeepsake(int session, int expectedRev, int seq, string species, out HomeLayoutMutationResult result)
        {
            return ExecuteMutation("keepsake", session, expectedRev, seq, delegate(HomeLayout layout, out string code, out string msg)
            {
                code = msg = "";
                if (!String.IsNullOrEmpty(species) && !CompanionCatalog.IsValidObservationSpecies(species))
                {
                    code = "invalid-species"; msg = "未识别这件纪念物。"; return false;
                }
                layout.DisplaySpecies = String.IsNullOrEmpty(species) ? null : species;
                return true;
            }, out result);
        }

        public bool ApplyLayout(int session, int expectedRev, int seq, string themeKey, IDictionary<string, string> slotUpdates,
            int? left, int? right, int presetIndex, out HomeLayoutMutationResult result)
        {
            return ExecuteMutation("apply", session, expectedRev, seq, delegate(HomeLayout layout, out string code, out string msg)
            {
                code = "";
                msg = "";
                if (presetIndex < 0 || presetIndex > 3 || (left.HasValue && !HomeLayout.ValidAngle(left.Value)) ||
                    (right.HasValue && !HomeLayout.ValidAngle(right.Value)))
                {
                    code = "invalid-preset"; msg = "预设编号或摆件角度无效。"; return false;
                }
                if (!String.IsNullOrEmpty(themeKey))
                {
                    if (!HomeCatalog.IsValidTheme(themeKey))
                    {
                        code = "invalid-theme";
                        msg = "未识别的书房风格键。";
                        return false;
                    }
                    layout.ThemeKey = themeKey;
                }
                if (slotUpdates != null)
                {
                    foreach (var kv in slotUpdates)
                    {
                        if (!HomeCatalog.IsValidSlot(kv.Key))
                        {
                            code = "invalid-slot";
                            msg = "未识别的布置槽位键。";
                            return false;
                        }
                        if (!HomeCatalog.IsValidItemForSlot(kv.Key, kv.Value))
                        {
                            code = "invalid-item";
                            msg = "所选物件与该槽位不匹配。";
                            return false;
                        }
                    }
                    foreach (var kv in slotUpdates)
                        layout.Slots[kv.Key] = kv.Value;
                }
                if (left.HasValue) layout.Left = left.Value;
                if (right.HasValue) layout.Right = right.Value;
                if (presetIndex > 0)
                {
                    if (layout.Presets == null) layout.Presets = new Dictionary<string, StudyPreset>(StringComparer.Ordinal);
                    layout.Presets["p" + presetIndex] = new StudyPreset
                    {
                        ThemeKey = layout.ThemeKey, Left = layout.Left, Right = layout.Right,
                        Slots = new Dictionary<string, string>(layout.Slots, StringComparer.Ordinal)
                    };
                }
                return true;
            }, out result);
        }

        public bool ApplySingleSlot(int session, int expectedRev, int seq, string slotKey, string itemKey, out HomeLayoutMutationResult result)
        {
            var dict = new Dictionary<string, string>(StringComparer.Ordinal);
            if (slotKey != null) dict[slotKey] = itemKey;
            return ExecuteMutation("slot", session, expectedRev, seq, delegate(HomeLayout layout, out string code, out string msg)
            {
                code = "";
                msg = "";
                if (!HomeCatalog.IsValidSlot(slotKey))
                {
                    code = "invalid-slot";
                    msg = "未识别的布置槽位键。";
                    return false;
                }
                if (!HomeCatalog.IsValidItemForSlot(slotKey, itemKey))
                {
                    code = "invalid-item";
                    msg = "所选物件与该槽位不匹配。";
                    return false;
                }
                layout.Slots[slotKey] = itemKey;
                return true;
            }, out result);
        }

        public bool ResetToRecommended(int session, int expectedRev, int seq, string themeKey, out HomeLayoutMutationResult result)
        {
            return ExecuteMutation("reset", session, expectedRev, seq, delegate(HomeLayout layout, out string code, out string msg)
            {
                code = "";
                msg = "";
                string targetTheme = String.IsNullOrEmpty(themeKey) ? HomeCatalog.DefaultThemeKey : themeKey;
                if (!HomeCatalog.IsValidTheme(targetTheme))
                {
                    code = "invalid-theme";
                    msg = "未识别的书房风格键。";
                    return false;
                }
                layout.ThemeKey = targetTheme;
                layout.Left = layout.Right = 0;
                var rec = HomeCatalog.RecommendedSlots(targetTheme);
                // 仅重置 6 个已知槽位为推荐组合，保留其他未知未来槽位键（如有）。
                for (int i = 0; i < HomeCatalog.SlotKeys.Length; i++)
                {
                    string sk = HomeCatalog.SlotKeys[i];
                    layout.Slots[sk] = rec[sk];
                }
                return true;
            }, out result);
        }

        delegate bool LayoutMutator(HomeLayout layout, out string errorCode, out string errorMessage);

        bool ExecuteMutation(string op, int session, int expectedRev, int seq, LayoutMutator mutator, out HomeLayoutMutationResult result)
        {
            string dKey = DedupeKey(session, expectedRev, seq);
            HomeLayoutMutationResult cached;
            if (seq > 0 && dedupeMap.TryGetValue(dKey, out cached))
            {
                result = new HomeLayoutMutationResult
                {
                    Ok = cached.Ok,
                    Duplicate = true,
                    ReadOnly = cached.ReadOnly,
                    Op = cached.Op,
                    Code = cached.Code,
                    Message = cached.Message,
                    Revision = cached.Revision,
                    Layout = cached.Layout == null ? CurrentLayout.Copy() : cached.Layout.Copy()
                };
                return result.Ok;
            }

            HomeLayout current = CurrentLayout;
            if (envelope.IsFutureSchemaReadOnly)
            {
                result = new HomeLayoutMutationResult
                {
                    Ok = false,
                    ReadOnly = true,
                    Op = op,
                    Code = "readonly-schema",
                    Message = envelope.FutureSchemaDiagnostic(),
                    Revision = current.Revision,
                    Layout = current.Copy()
                };
                return false;
            }

            if (expectedRev != current.Revision)
            {
                result = new HomeLayoutMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = "stale-rev",
                    Message = "书房布置已更新，请以最新状态为准。",
                    Revision = current.Revision,
                    Layout = current.Copy()
                };
                return false;
            }

            HomeLayout prevLayout = current.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;

            string code, msg;
            if (!mutator(current, out code, out msg))
            {
                envelope.HomeLayout = prevLayout;
                result = new HomeLayoutMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = code,
                    Message = msg,
                    Revision = prevLayout.Revision,
                    Layout = prevLayout.Copy()
                };
                return false;
            }

            current.Revision = current.Revision < Int32.MaxValue ? current.Revision + 1 : 1;
            current.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                // 写入失败严格回滚内存状态与修订号，前端绝不显示假成功。
                envelope.HomeLayout = prevLayout;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                result = new HomeLayoutMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = "write-failed",
                    Message = String.IsNullOrEmpty(store.LastError) ? "未能保存书房布置，已恢复原位。" : store.LastError,
                    Revision = prevLayout.Revision,
                    Layout = prevLayout.Copy()
                };
                return false;
            }

            result = new HomeLayoutMutationResult
            {
                Ok = true,
                Duplicate = false,
                ReadOnly = false,
                Op = op,
                Code = "",
                Message = op == "reset" ? "已恢复推荐书房布置。" : "已保存书房布置。",
                Revision = current.Revision,
                Layout = current.Copy()
            };
            if (seq > 0) RememberDedupe(dKey, result);
            return true;
        }
    }

    public sealed class ResolvedMilestone
    {
        public string Id;
        public string ProjectKey;
        public int ProjectToken;
        public string ProjectName;
        public string ProjectState; // "active" | "archived" | "deleted" | "none"
        public string DateKey;
        public string Title;
        public long CreatedUtcTicks;
        public long UpdatedUtcTicks;

        public object ToPayloadObject()
        {
            return new
            {
                id = Id,
                projectToken = ProjectToken,
                projectName = ProjectName,
                projectState = ProjectState,
                dateKey = DateKey,
                title = Title,
                createdUtcTicks = CreatedUtcTicks
            };
        }
    }

    // 木质进度架存储：只记录用户主动创建的节点（绝不依据工时推断完成），支持增删改与一步撤销。
    public sealed class ProjectMilestoneStore
    {
        public const string DeletedProjectLabel = "来源已移除";
        public const string UncategorizedLabel = "未归类";

        sealed class UndoSnapshot
        {
            internal string Op;
            internal List<ProjectMilestone> Items;
        }

        readonly HomeStateStore store;
        readonly LocalExtensionEnvelope envelope;
        UndoSnapshot lastUndo;

        public bool CanUndo { get { return lastUndo != null && !envelope.IsFutureSchemaReadOnly; } }
        public int Count { get { return envelope.EnsureMilestones().Items.Count; } }

        public ProjectMilestoneStore(HomeStateStore store, LocalExtensionEnvelope envelope)
        {
            if (store == null) throw new ArgumentNullException("store");
            if (envelope == null) throw new ArgumentNullException("envelope");
            this.store = store;
            this.envelope = envelope;
            this.envelope.EnsureMilestones();
        }

        public ProjectMilestone Find(string milestoneId)
        {
            if (String.IsNullOrEmpty(milestoneId)) return null;
            var items = envelope.EnsureMilestones().Items;
            for (int i = 0; i < items.Count; i++)
                if (items[i] != null && String.Equals(items[i].Id, milestoneId, StringComparison.Ordinal))
                    return items[i];
            return null;
        }

        public List<ResolvedMilestone> ResolveAll(ProjectBook book, Func<string, int> tokenResolver)
        {
            var items = envelope.EnsureMilestones().Items;
            var resolved = new List<ResolvedMilestone>(items.Count);
            for (int i = 0; i < items.Count; i++)
            {
                var m = items[i];
                if (m == null) continue;
                resolved.Add(ResolveOne(m, book, tokenResolver));
            }
            resolved.Sort(delegate(ResolvedMilestone a, ResolvedMilestone b)
            {
                int cmp = String.CompareOrdinal(b.DateKey ?? "", a.DateKey ?? "");
                if (cmp != 0) return cmp;
                cmp = b.CreatedUtcTicks.CompareTo(a.CreatedUtcTicks);
                if (cmp != 0) return cmp;
                return String.CompareOrdinal(a.Id ?? "", b.Id ?? "");
            });
            return resolved;
        }

        public static ResolvedMilestone ResolveOne(ProjectMilestone m, ProjectBook book, Func<string, int> tokenResolver)
        {
            string pKey = m.ProjectKey ?? "";
            string state;
            string name;
            int token;
            if (pKey.Length == 0)
            {
                state = "none";
                name = UncategorizedLabel;
                token = 0;
            }
            else
            {
                ProjectItem proj = book == null ? null : book.Find(pKey);
                if (proj != null)
                {
                    state = proj.Archived ? "archived" : "active";
                    name = proj.Name;
                    token = tokenResolver != null ? tokenResolver(pKey) : 0;
                }
                else
                {
                    state = "deleted";
                    name = DeletedProjectLabel;
                    token = -1;
                }
            }
            return new ResolvedMilestone
            {
                Id = m.Id,
                ProjectKey = pKey,
                ProjectToken = token,
                ProjectName = name,
                ProjectState = state,
                DateKey = m.DateKey,
                Title = m.Title,
                CreatedUtcTicks = m.CreatedUtcTicks,
                UpdatedUtcTicks = m.UpdatedUtcTicks
            };
        }

        public bool Add(string projectKey, string dateKey, string title, ProjectBook book, out ProjectMilestone added, out string error)
        {
            added = null;
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            if (!LocalFiles.IsDay(dateKey))
            {
                error = "节点日期格式须为 YYYY-MM-DD。";
                return false;
            }
            string cleanTitle;
            try { cleanTitle = ProjectMilestone.ValidateTitle(title); }
            catch (ArgumentException ex) { error = ex.Message; return false; }

            string normKey = projectKey ?? "";
            if (normKey.Length > 0)
            {
                if (!ProjectBook.IsValidProjectId(normKey))
                {
                    error = "项目标识无效。";
                    return false;
                }
                if (book != null && book.Find(normKey) == null)
                {
                    error = "所选项目不存在或已移除。";
                    return false;
                }
            }

            long nowTicks = DateTime.UtcNow.Ticks;
            var item = new ProjectMilestone
            {
                Id = Guid.NewGuid().ToString("N"),
                ProjectKey = normKey,
                DateKey = dateKey,
                Title = cleanTitle,
                CreatedUtcTicks = nowTicks,
                UpdatedUtcTicks = nowTicks
            };

            if (!CommitMilestoneChange("add", delegate(List<ProjectMilestone> list) { list.Add(item); }, out error))
                return false;

            added = item.Copy();
            return true;
        }

        public bool Rename(string milestoneId, string newTitle, out ProjectMilestone updated, out string error)
        {
            updated = null;
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            string cleanTitle;
            try { cleanTitle = ProjectMilestone.ValidateTitle(newTitle); }
            catch (ArgumentException ex) { error = ex.Message; return false; }

            var existing = Find(milestoneId);
            if (existing == null)
            {
                error = "未找到指定的进度节点。";
                return false;
            }
            if (String.Equals(existing.Title, cleanTitle, StringComparison.Ordinal))
            {
                updated = existing.Copy();
                return true;
            }

            ProjectMilestone changedRef = null;
            if (!CommitMilestoneChange("rename", delegate(List<ProjectMilestone> list)
            {
                for (int i = 0; i < list.Count; i++)
                {
                    if (list[i] != null && String.Equals(list[i].Id, milestoneId, StringComparison.Ordinal))
                    {
                        list[i].Title = cleanTitle;
                        list[i].UpdatedUtcTicks = DateTime.UtcNow.Ticks;
                        changedRef = list[i];
                        break;
                    }
                }
            }, out error))
                return false;

            updated = changedRef == null ? null : changedRef.Copy();
            return true;
        }

        public bool Delete(string milestoneId, out ProjectMilestone removed, out string error)
        {
            removed = null;
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            var existing = Find(milestoneId);
            if (existing == null)
            {
                error = "未找到指定的进度节点。";
                return false;
            }
            ProjectMilestone snapshotRemoved = existing.Copy();
            if (!CommitMilestoneChange("delete", delegate(List<ProjectMilestone> list)
            {
                list.RemoveAll(delegate(ProjectMilestone m) { return m != null && String.Equals(m.Id, milestoneId, StringComparison.Ordinal); });
            }, out error))
                return false;

            removed = snapshotRemoved;
            return true;
        }

        public bool UndoLast(out string undoneOp, out string error)
        {
            undoneOp = "";
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            if (lastUndo == null)
            {
                error = "没有可撤销的进度节点操作。";
                return false;
            }

            var col = envelope.EnsureMilestones();
            var prevCol = col.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;
            var savedUndo = lastUndo;

            col.Items = CloneList(savedUndo.Items);
            col.Revision = col.Revision < Int32.MaxValue ? col.Revision + 1 : 1;
            envelope.BumpRevision();
            lastUndo = null;

            if (!store.Save(envelope))
            {
                envelope.ProjectMilestones = prevCol;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                lastUndo = savedUndo;
                error = String.IsNullOrEmpty(store.LastError) ? "未能保存撤销结果，已恢复原状。" : store.LastError;
                return false;
            }

            undoneOp = savedUndo.Op;
            return true;
        }

        public bool ClearAll(out string error)
        {
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            var col = envelope.EnsureMilestones();
            if (col.Items.Count == 0)
            {
                lastUndo = null;
                return true;
            }
            var prevCol = col.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;
            var prevUndo = lastUndo;

            col.Items = new List<ProjectMilestone>();
            col.Revision = col.Revision < Int32.MaxValue ? col.Revision + 1 : 1;
            envelope.BumpRevision();
            lastUndo = null;

            if (!store.Save(envelope))
            {
                envelope.ProjectMilestones = prevCol;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                lastUndo = prevUndo;
                error = String.IsNullOrEmpty(store.LastError) ? "未能清空进度节点。" : store.LastError;
                return false;
            }
            return true;
        }

        bool CommitMilestoneChange(string op, Action<List<ProjectMilestone>> apply, out string error)
        {
            error = "";
            var col = envelope.EnsureMilestones();
            var prevCol = col.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;
            var prevUndo = lastUndo;

            lastUndo = new UndoSnapshot { Op = op, Items = CloneList(prevCol.Items) };
            apply(col.Items);
            col.Revision = col.Revision < Int32.MaxValue ? col.Revision + 1 : 1;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                envelope.ProjectMilestones = prevCol;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                lastUndo = prevUndo;
                error = String.IsNullOrEmpty(store.LastError) ? "未能保存进度节点，已恢复原状。" : store.LastError;
                return false;
            }
            return true;
        }

        static List<ProjectMilestone> CloneList(List<ProjectMilestone> source)
        {
            var copy = new List<ProjectMilestone>();
            if (source == null) return copy;
            for (int i = 0; i < source.Count; i++)
                if (source[i] != null) copy.Add(source[i].Copy());
            return copy;
        }
    }

    public sealed class CompanionMutationResult
    {
        public bool Ok;
        public bool Duplicate;
        public bool ReadOnly;
        public bool NoteAdded;
        public string Op = "";
        public string Code = "";
        public string Message = "";
        public long Revision;
        public CompanionPrefs Prefs;
    }

    // 宠物陪伴与自然观察笔记存储：(session, rev, seq) 幂等去重、每日首见去重、原子提交与失败回滚。
    public sealed class CompanionPrefsStore
    {
        const int MaxDedupeEntries = 256;

        readonly HomeStateStore store;
        readonly LocalExtensionEnvelope envelope;
        readonly Func<string> todayProvider;
        readonly CompanionPrefs readOnlyDefaultFallback = new CompanionPrefs();
        readonly Dictionary<string, CompanionMutationResult> dedupeMap = new Dictionary<string, CompanionMutationResult>(StringComparer.Ordinal);
        readonly Queue<string> dedupeOrder = new Queue<string>();

        public HomeStateStore BackingStore { get { return store; } }
        public LocalExtensionEnvelope Envelope { get { return envelope; } }
        public bool IsReadOnly { get { return envelope.IsFutureSchemaReadOnly; } }
        public string ReadOnlyReason { get { return envelope.FutureSchemaDiagnostic(); } }

        public CompanionPrefs CurrentPrefs
        {
            get
            {
                if (envelope.CompanionPrefs != null) return envelope.CompanionPrefs;
                if (envelope.IsFutureSchemaReadOnly) return readOnlyDefaultFallback;
                var created = envelope.EnsureCompanionPrefs();
                created.Normalize();
                return created;
            }
        }

        public CompanionPrefsStore(HomeStateStore store, LocalExtensionEnvelope envelope, Func<string> todayProvider = null)
        {
            if (store == null) throw new ArgumentNullException("store");
            if (envelope == null) throw new ArgumentNullException("envelope");
            this.store = store;
            this.envelope = envelope;
            this.todayProvider = todayProvider;
            if (!envelope.IsFutureSchemaReadOnly && envelope.CompanionPrefs != null)
                envelope.CompanionPrefs.Normalize();
        }

        public string CurrentDateKey()
        {
            if (todayProvider != null)
            {
                string supplied = todayProvider();
                if (LocalFiles.IsDay(supplied)) return supplied;
            }
            return LocalFiles.Day(DateTime.Today);
        }

        static string DedupeKey(int session, long rev, int seq)
        {
            return session.ToString(CultureInfo.InvariantCulture) + ":" +
                rev.ToString(CultureInfo.InvariantCulture) + ":" +
                seq.ToString(CultureInfo.InvariantCulture);
        }

        void RememberDedupe(string key, CompanionMutationResult result)
        {
            if (dedupeMap.ContainsKey(key)) return;
            var cached = new CompanionMutationResult
            {
                Ok = result.Ok,
                Duplicate = true,
                ReadOnly = result.ReadOnly,
                NoteAdded = false,
                Op = result.Op,
                Code = result.Code,
                Message = result.Message,
                Revision = result.Revision,
                Prefs = result.Prefs == null ? null : result.Prefs.Copy()
            };
            dedupeMap[key] = cached;
            dedupeOrder.Enqueue(key);
            while (dedupeOrder.Count > MaxDedupeEntries)
            {
                string oldest = dedupeOrder.Dequeue();
                dedupeMap.Remove(oldest);
            }
        }

        bool TryReplayDedupe(string dKey, int seq, out CompanionMutationResult result)
        {
            result = null;
            CompanionMutationResult cached;
            if (seq <= 0 || !dedupeMap.TryGetValue(dKey, out cached)) return false;
            result = new CompanionMutationResult
            {
                Ok = cached.Ok,
                Duplicate = true,
                ReadOnly = cached.ReadOnly,
                NoteAdded = false,
                Op = cached.Op,
                Code = cached.Code,
                Message = cached.Message,
                Revision = cached.Revision,
                Prefs = cached.Prefs == null ? CurrentPrefs.Copy() : cached.Prefs.Copy()
            };
            return true;
        }

        public bool SetMode(int session, long expectedRev, int seq, string mode, out CompanionMutationResult result)
        {
            return ExecuteSettingsMutation("mode", session, expectedRev, seq, delegate(CompanionPrefs prefs, out string code, out string msg)
            {
                code = "";
                msg = "";
                if (!CompanionCatalog.IsValidMode(mode))
                {
                    code = "invalid-mode";
                    msg = "未识别的伙伴互动模式。";
                    return false;
                }
                prefs.Mode = mode;
                msg = mode == "follow" ? "小橘会跟着你一起漫步。" : mode == "bed" ? "已让伙伴回到炉边小憩。" : "伙伴会在林间自由玩耍。";
                return true;
            }, out result);
        }

        public bool SetQuietMode(int session, long expectedRev, int seq, bool quietMode, out CompanionMutationResult result)
        {
            return ExecuteSettingsMutation("quiet", session, expectedRev, seq, delegate(CompanionPrefs prefs, out string code, out string msg)
            {
                code = "";
                prefs.QuietMode = quietMode;
                msg = quietMode ? "已开启安静模式，伙伴与动物声已静默收起（设置已保留）。" : "已退出安静模式，恢复伙伴陪伴。";
                return true;
            }, out result);
        }

        public bool UpdatePrefs(
            int session,
            long expectedRev,
            int seq,
            bool enabled,
            bool soundEnabled,
            string wildlifeMode,
            string appearance,
            out CompanionMutationResult result)
        {
            return ExecuteSettingsMutation("prefs", session, expectedRev, seq, delegate(CompanionPrefs prefs, out string code, out string msg)
            {
                code = "";
                msg = "";
                if (!CompanionCatalog.IsValidWildlifeMode(wildlifeMode) || !CompanionCatalog.IsValidAppearance(appearance))
                {
                    code = "invalid-prefs";
                    msg = "伙伴或生态偏好参数无效。";
                    return false;
                }
                prefs.Enabled = enabled;
                prefs.SoundEnabled = soundEnabled;
                prefs.WildlifeMode = wildlifeMode;
                prefs.Appearance = appearance;
                msg = "已保存伙伴与生态偏好。";
                return true;
            }, out result);
        }

        public bool SetNickname(int session, long expectedRev, int seq, string rawNickname, out CompanionMutationResult result)
        {
            return ExecuteSettingsMutation("nickname", session, expectedRev, seq, delegate(CompanionPrefs prefs, out string code, out string msg)
            {
                code = "";
                msg = "";
                string clean;
                try { clean = CompanionCatalog.ValidateNickname(rawNickname); }
                catch (ArgumentException ex)
                {
                    code = "invalid-nickname";
                    msg = ex.Message;
                    return false;
                }
                prefs.Nickname = clean;
                msg = clean.Length == 0 ? "已清空伙伴昵称。" : "已更新伙伴昵称。";
                return true;
            }, out result);
        }

        public bool SetNicknameNative(string rawNickname, out CompanionMutationResult result)
        {
            CompanionPrefs current = CurrentPrefs;
            if (envelope.IsFutureSchemaReadOnly)
            {
                result = new CompanionMutationResult
                {
                    Ok = false,
                    ReadOnly = true,
                    Op = "nickname",
                    Code = "readonly-schema",
                    Message = envelope.FutureSchemaDiagnostic(),
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }
            string clean;
            try { clean = CompanionCatalog.ValidateNickname(rawNickname); }
            catch (ArgumentException ex)
            {
                result = new CompanionMutationResult
                {
                    Ok = false,
                    Op = "nickname",
                    Code = "invalid-nickname",
                    Message = ex.Message,
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }
            return ExecuteSettingsMutation("nickname", 0, current.Revision, 0, delegate(CompanionPrefs prefs, out string code, out string msg)
            {
                code = "";
                prefs.Nickname = clean;
                msg = clean.Length == 0 ? "已清空伙伴昵称。" : "已更新伙伴昵称。";
                return true;
            }, out result);
        }

        public bool RecordNatureNote(
            int session,
            long expectedRev,
            int seq,
            string speciesKey,
            string regionKey,
            string weather,
            string timeOfDay,
            string rawNote,
            out CompanionMutationResult result)
        {
            string dKey = DedupeKey(session, expectedRev, seq);
            if (TryReplayDedupe(dKey, seq, out result)) return result.Ok;

            CompanionPrefs current = CurrentPrefs;
            if (envelope.IsFutureSchemaReadOnly)
            {
                result = new CompanionMutationResult
                {
                    Ok = false,
                    ReadOnly = true,
                    Op = "note",
                    Code = "readonly-schema",
                    Message = envelope.FutureSchemaDiagnostic(),
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            if (!CompanionCatalog.IsValidObservationSpecies(speciesKey) ||
                !CompanionCatalog.IsValidRegion(regionKey) ||
                !CompanionCatalog.IsValidWeather(weather) ||
                !CompanionCatalog.IsValidTimeOfDay(timeOfDay))
            {
                result = new CompanionMutationResult
                {
                    Ok = false,
                    Op = "note",
                    Code = "invalid-note",
                    Message = "自然观察记录参数无效。",
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            string cleanNote;
            try { cleanNote = CompanionCatalog.ValidateNatureNoteText(rawNote); }
            catch (ArgumentException ex)
            {
                result = new CompanionMutationResult
                {
                    Ok = false,
                    Op = "note",
                    Code = "invalid-note",
                    Message = ex.Message,
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            string dateKey = CurrentDateKey();
            if (current.HasObserved(dateKey, speciesKey))
            {
                // 每日同物种仅记录首次观察：幂等返回且零额外磁盘写入、零工时变动。
                result = new CompanionMutationResult
                {
                    Ok = true,
                    Duplicate = true,
                    ReadOnly = false,
                    NoteAdded = false,
                    Op = "note",
                    Code = "",
                    Message = "今日已记下该动物的首次相遇。",
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                if (seq > 0) RememberDedupe(dKey, result);
                return true;
            }

            CompanionPrefs prevPrefs = envelope.CompanionPrefs == null ? null : envelope.CompanionPrefs.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;

            CompanionPrefs live = envelope.EnsureCompanionPrefs();
            if (live.NatureNotes == null) live.NatureNotes = new List<NatureNoteEntry>();
            long nowTicks = DateTime.UtcNow.Ticks;
            live.NatureNotes.Insert(0, new NatureNoteEntry
            {
                DateKey = dateKey,
                SpeciesKey = speciesKey,
                RegionKey = regionKey,
                Weather = weather,
                TimeOfDay = timeOfDay,
                Note = cleanNote,
                RecordedUtcTicks = nowTicks
            });
            if (live.NatureNotes.Count > CompanionCatalog.MaxNatureNotes)
                live.NatureNotes.RemoveRange(CompanionCatalog.MaxNatureNotes, live.NatureNotes.Count - CompanionCatalog.MaxNatureNotes);

            live.Revision = live.Revision < Int64.MaxValue ? live.Revision + 1 : 1;
            live.UpdatedUtcTicks = nowTicks;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                envelope.CompanionPrefs = prevPrefs;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                result = new CompanionMutationResult
                {
                    Ok = false,
                    Op = "note",
                    Code = "write-failed",
                    Message = String.IsNullOrEmpty(store.LastError) ? "自然笔记保存失败，已恢复原状。" : store.LastError,
                    Revision = prevPrefs == null ? 0 : prevPrefs.Revision,
                    Prefs = (prevPrefs ?? CurrentPrefs).Copy()
                };
                return false;
            }

            result = new CompanionMutationResult
            {
                Ok = true,
                Duplicate = false,
                ReadOnly = false,
                NoteAdded = true,
                Op = "note",
                Code = "",
                Message = "已记入今日自然笔记。",
                Revision = live.Revision,
                Prefs = live.Copy()
            };
            if (seq > 0) RememberDedupe(dKey, result);
            return true;
        }

        public bool ClearPersonalData(out string error)
        {
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            if (envelope.CompanionPrefs == null) return true;
            var live = envelope.CompanionPrefs;
            bool hasCustomNick = !String.IsNullOrEmpty(live.Nickname);
            bool hasNotes = live.NatureNotes != null && live.NatureNotes.Count > 0;
            if (!hasCustomNick && !hasNotes) return true;

            CompanionPrefs prevPrefs = live.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;

            live.Nickname = "";
            live.NatureNotes = new List<NatureNoteEntry>();
            live.Revision = live.Revision < Int64.MaxValue ? live.Revision + 1 : 1;
            live.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                envelope.CompanionPrefs = prevPrefs;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                error = String.IsNullOrEmpty(store.LastError) ? "未能清理伙伴个人记录。" : store.LastError;
                return false;
            }
            return true;
        }

        delegate bool PrefsMutator(CompanionPrefs prefs, out string errorCode, out string errorMessage);

        bool ExecuteSettingsMutation(string op, int session, long expectedRev, int seq, PrefsMutator mutator, out CompanionMutationResult result)
        {
            string dKey = DedupeKey(session, expectedRev, seq);
            if (TryReplayDedupe(dKey, seq, out result)) return result.Ok;

            CompanionPrefs current = CurrentPrefs;
            if (envelope.IsFutureSchemaReadOnly)
            {
                result = new CompanionMutationResult
                {
                    Ok = false,
                    ReadOnly = true,
                    Op = op,
                    Code = "readonly-schema",
                    Message = envelope.FutureSchemaDiagnostic(),
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            if (expectedRev != current.Revision)
            {
                result = new CompanionMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = "stale-rev",
                    Message = "伙伴偏好已更新，请以最新状态为准。",
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            CompanionPrefs prevPrefs = envelope.CompanionPrefs == null ? null : envelope.CompanionPrefs.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;

            CompanionPrefs live = envelope.EnsureCompanionPrefs();
            string code, msg;
            if (!mutator(live, out code, out msg))
            {
                envelope.CompanionPrefs = prevPrefs;
                result = new CompanionMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = code,
                    Message = msg,
                    Revision = prevPrefs == null ? 0 : prevPrefs.Revision,
                    Prefs = (prevPrefs ?? CurrentPrefs).Copy()
                };
                return false;
            }

            live.Revision = live.Revision < Int64.MaxValue ? live.Revision + 1 : 1;
            live.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                // 写入失败严格回滚内存状态与修订号，前端绝不显示假成功。
                envelope.CompanionPrefs = prevPrefs;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                result = new CompanionMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = "write-failed",
                    Message = String.IsNullOrEmpty(store.LastError) ? "伙伴设置保存失败，已恢复上次保存的设置。" : store.LastError,
                    Revision = prevPrefs == null ? 0 : prevPrefs.Revision,
                    Prefs = (prevPrefs ?? CurrentPrefs).Copy()
                };
                return false;
            }

            result = new CompanionMutationResult
            {
                Ok = true,
                Duplicate = false,
                ReadOnly = false,
                NoteAdded = false,
                Op = op,
                Code = "",
                Message = String.IsNullOrEmpty(msg) ? "已保存伙伴设置。" : msg,
                Revision = live.Revision,
                Prefs = live.Copy()
            };
            if (seq > 0) RememberDedupe(dKey, result);
            return true;
        }
    }

    public sealed class LeisureMutationResult
    {
        public bool Ok;
        public bool Duplicate;
        public bool ReadOnly;
        public bool EntryAdded;
        public string Op = "";
        public string Code = "";
        public string Message = "";
        public long Revision;
        public LeisurePrefs Prefs;
    }

    // 划船、观鱼与骑行本机偏好及静默图鉴存储：(session, rev, seq) 幂等去重、entryKey 唯一去重、原子写与失败回滚。
    public sealed class LeisurePrefsStore
    {
        const int MaxDedupeEntries = 256;

        readonly HomeStateStore store;
        readonly LocalExtensionEnvelope envelope;
        readonly Func<string> todayProvider;
        readonly LeisurePrefs readOnlyDefaultFallback = new LeisurePrefs();
        readonly Dictionary<string, LeisureMutationResult> dedupeMap = new Dictionary<string, LeisureMutationResult>(StringComparer.Ordinal);
        readonly Queue<string> dedupeOrder = new Queue<string>();

        public HomeStateStore BackingStore { get { return store; } }
        public LocalExtensionEnvelope Envelope { get { return envelope; } }
        public bool IsReadOnly { get { return envelope.IsFutureSchemaReadOnly; } }
        public string ReadOnlyReason { get { return envelope.FutureSchemaDiagnostic(); } }

        public LeisurePrefs CurrentPrefs
        {
            get
            {
                if (envelope.LeisurePrefs != null) return envelope.LeisurePrefs;
                if (envelope.IsFutureSchemaReadOnly) return readOnlyDefaultFallback;
                var created = envelope.EnsureLeisurePrefs();
                created.Normalize();
                return created;
            }
        }

        public LeisurePrefsStore(HomeStateStore store, LocalExtensionEnvelope envelope, Func<string> todayProvider = null)
        {
            if (store == null) throw new ArgumentNullException("store");
            if (envelope == null) throw new ArgumentNullException("envelope");
            this.store = store;
            this.envelope = envelope;
            this.todayProvider = todayProvider;
            if (!envelope.IsFutureSchemaReadOnly && envelope.LeisurePrefs != null)
                envelope.LeisurePrefs.Normalize();
        }

        public string CurrentDateKey()
        {
            if (todayProvider != null)
            {
                string supplied = todayProvider();
                if (LocalFiles.IsDay(supplied)) return supplied;
            }
            return LocalFiles.Day(DateTime.Today);
        }

        static string DedupeKey(int session, long rev, int seq)
        {
            return session.ToString(CultureInfo.InvariantCulture) + ":" +
                rev.ToString(CultureInfo.InvariantCulture) + ":" +
                seq.ToString(CultureInfo.InvariantCulture);
        }

        void RememberDedupe(string key, LeisureMutationResult result)
        {
            if (dedupeMap.ContainsKey(key)) return;
            var cached = new LeisureMutationResult
            {
                Ok = result.Ok,
                Duplicate = true,
                ReadOnly = result.ReadOnly,
                EntryAdded = false,
                Op = result.Op,
                Code = result.Code,
                Message = result.Message,
                Revision = result.Revision,
                Prefs = result.Prefs == null ? null : result.Prefs.Copy()
            };
            dedupeMap[key] = cached;
            dedupeOrder.Enqueue(key);
            while (dedupeOrder.Count > MaxDedupeEntries)
            {
                string oldest = dedupeOrder.Dequeue();
                dedupeMap.Remove(oldest);
            }
        }

        bool TryReplayDedupe(string dKey, int seq, out LeisureMutationResult result)
        {
            result = null;
            LeisureMutationResult cached;
            if (seq <= 0 || !dedupeMap.TryGetValue(dKey, out cached)) return false;
            result = new LeisureMutationResult
            {
                Ok = cached.Ok,
                Duplicate = true,
                ReadOnly = cached.ReadOnly,
                EntryAdded = false,
                Op = cached.Op,
                Code = cached.Code,
                Message = cached.Message,
                Revision = cached.Revision,
                Prefs = cached.Prefs == null ? CurrentPrefs.Copy() : cached.Prefs.Copy()
            };
            return true;
        }

        public bool UpdatePrefs(
            int session,
            long expectedRev,
            int seq,
            bool enabled,
            bool reducedMotion,
            bool autoCruiseDefault,
            bool soundEnabled,
            string anglingMode,
            string preferredBoatRoute,
            string preferredBikeRoute,
            out LeisureMutationResult result)
        {
            return ExecuteSettingsMutation("prefs", session, expectedRev, seq, delegate(LeisurePrefs prefs, out string code, out string msg)
            {
                code = "";
                msg = "";
                if (!LeisureCatalog.IsValidAnglingMode(anglingMode) ||
                    !LeisureCatalog.IsValidBoatRoute(preferredBoatRoute) ||
                    !LeisureCatalog.IsValidBikeRoute(preferredBikeRoute))
                {
                    code = "invalid-prefs";
                    msg = "漫游活动偏好参数无效。";
                    return false;
                }
                prefs.Enabled = enabled;
                prefs.ReducedMotion = reducedMotion;
                prefs.AutoCruiseDefault = autoCruiseDefault;
                prefs.SoundEnabled = soundEnabled;
                prefs.AnglingMode = anglingMode;
                prefs.PreferredBoatRoute = preferredBoatRoute;
                prefs.PreferredBikeRoute = preferredBikeRoute;
                msg = enabled ? "已保存漫游活动偏好。" : "已隐藏漫游活动入口（既有记录已保留）。";
                return true;
            }, out result);
        }

        public bool SetEnabledNative(bool enabled, out LeisureMutationResult result)
        {
            LeisurePrefs current = CurrentPrefs;
            if (envelope.IsFutureSchemaReadOnly)
            {
                result = new LeisureMutationResult
                {
                    Ok = false,
                    ReadOnly = true,
                    Op = "prefs",
                    Code = "readonly-schema",
                    Message = envelope.FutureSchemaDiagnostic(),
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }
            return ExecuteSettingsMutation("prefs", 0, current.Revision, 0, delegate(LeisurePrefs prefs, out string code, out string msg)
            {
                code = "";
                prefs.Enabled = enabled;
                msg = enabled ? "已开启漫游活动入口。" : "已关闭漫游活动入口（既有记录已保留）。";
                return true;
            }, out result);
        }

        public bool SetReducedMotionNative(bool reducedMotion, out LeisureMutationResult result)
        {
            LeisurePrefs current = CurrentPrefs;
            if (envelope.IsFutureSchemaReadOnly)
            {
                result = new LeisureMutationResult
                {
                    Ok = false,
                    ReadOnly = true,
                    Op = "prefs",
                    Code = "readonly-schema",
                    Message = envelope.FutureSchemaDiagnostic(),
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }
            return ExecuteSettingsMutation("prefs", 0, current.Revision, 0, delegate(LeisurePrefs prefs, out string code, out string msg)
            {
                code = "";
                prefs.ReducedMotion = reducedMotion;
                msg = reducedMotion ? "已开启漫游平稳镜头（减少动态）。" : "已恢复默认漫游镜头。";
                return true;
            }, out result);
        }

        public bool RecordFieldGuide(
            int session,
            long expectedRev,
            int seq,
            string kind,
            string entryKey,
            string regionKey,
            string season,
            out LeisureMutationResult result)
        {
            string dKey = DedupeKey(session, expectedRev, seq);
            if (TryReplayDedupe(dKey, seq, out result)) return result.Ok;

            LeisurePrefs current = CurrentPrefs;
            if (envelope.IsFutureSchemaReadOnly)
            {
                result = new LeisureMutationResult
                {
                    Ok = false,
                    ReadOnly = true,
                    Op = "guide",
                    Code = "readonly-schema",
                    Message = envelope.FutureSchemaDiagnostic(),
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            if (!current.Enabled)
            {
                result = new LeisureMutationResult
                {
                    Ok = false,
                    Op = "guide",
                    Code = "leisure-disabled",
                    Message = "漫游活动入口已关闭，未写入图鉴记录。",
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            if (!LeisureCatalog.IsValidKind(kind) ||
                !LeisureCatalog.IsValidEntryKeyForKind(kind, entryKey) ||
                !LeisureCatalog.IsValidRegion(regionKey) ||
                !LeisureCatalog.IsValidSeason(season))
            {
                result = new LeisureMutationResult
                {
                    Ok = false,
                    Op = "guide",
                    Code = "invalid-guide",
                    Message = "漫游图鉴记录参数无效。",
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            if (current.HasFieldGuideEntry(entryKey))
            {
                // 按 entryKey 严格唯一去重：零额外磁盘写入、零工时变动、零奖章或连胜。
                result = new LeisureMutationResult
                {
                    Ok = true,
                    Duplicate = true,
                    ReadOnly = false,
                    EntryAdded = false,
                    Op = "guide",
                    Code = "",
                    Message = "该漫游风物已在静默图鉴中。",
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                if (seq > 0) RememberDedupe(dKey, result);
                return true;
            }

            LeisurePrefs prevPrefs = envelope.LeisurePrefs == null ? null : envelope.LeisurePrefs.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;

            LeisurePrefs live = envelope.EnsureLeisurePrefs();
            if (live.FieldGuide == null) live.FieldGuide = new List<LeisureFieldGuideEntry>();
            long nowTicks = DateTime.UtcNow.Ticks;
            string dateKey = CurrentDateKey();
            live.FieldGuide.Insert(0, new LeisureFieldGuideEntry
            {
                EntryKey = entryKey,
                Kind = kind,
                DateKey = dateKey,
                RegionKey = regionKey,
                Season = season,
                RecordedUtcTicks = nowTicks
            });
            if (live.FieldGuide.Count > LeisureCatalog.MaxFieldGuideEntries)
                live.FieldGuide.RemoveRange(LeisureCatalog.MaxFieldGuideEntries, live.FieldGuide.Count - LeisureCatalog.MaxFieldGuideEntries);

            live.Revision = live.Revision < Int64.MaxValue ? live.Revision + 1 : 1;
            live.UpdatedUtcTicks = nowTicks;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                envelope.LeisurePrefs = prevPrefs;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                result = new LeisureMutationResult
                {
                    Ok = false,
                    Op = "guide",
                    Code = "write-failed",
                    Message = String.IsNullOrEmpty(store.LastError) ? "漫游图鉴保存失败，已恢复原状。" : store.LastError,
                    Revision = prevPrefs == null ? 0 : prevPrefs.Revision,
                    Prefs = (prevPrefs ?? CurrentPrefs).Copy()
                };
                return false;
            }

            result = new LeisureMutationResult
            {
                Ok = true,
                Duplicate = false,
                ReadOnly = false,
                EntryAdded = true,
                Op = "guide",
                Code = "",
                Message = "已静默收入漫游图鉴。",
                Revision = live.Revision,
                Prefs = live.Copy()
            };
            if (seq > 0) RememberDedupe(dKey, result);
            return true;
        }

        public bool RecordSafeSpot(
            int session,
            long expectedRev,
            int seq,
            string spotKey,
            out LeisureMutationResult result)
        {
            string dKey = DedupeKey(session, expectedRev, seq);
            if (TryReplayDedupe(dKey, seq, out result)) return result.Ok;

            LeisurePrefs current = CurrentPrefs;
            if (envelope.IsFutureSchemaReadOnly)
            {
                result = new LeisureMutationResult
                {
                    Ok = false,
                    ReadOnly = true,
                    Op = "safe",
                    Code = "readonly-schema",
                    Message = envelope.FutureSchemaDiagnostic(),
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            if (!LeisureCatalog.IsValidSafeSpot(spotKey))
            {
                result = new LeisureMutationResult
                {
                    Ok = false,
                    Op = "safe",
                    Code = "invalid-safe-spot",
                    Message = "安全返岸地点不在允许列表中。",
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            if (String.Equals(current.LastSafeSpot, spotKey, StringComparison.Ordinal) && !current.SafeSpotRecovered)
            {
                result = new LeisureMutationResult
                {
                    Ok = true,
                    Duplicate = true,
                    ReadOnly = false,
                    EntryAdded = false,
                    Op = "safe",
                    Code = "",
                    Message = "当前安全落脚点未变更。",
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                if (seq > 0) RememberDedupe(dKey, result);
                return true;
            }

            LeisurePrefs prevPrefs = envelope.LeisurePrefs == null ? null : envelope.LeisurePrefs.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;

            LeisurePrefs live = envelope.EnsureLeisurePrefs();
            live.LastSafeSpot = spotKey;
            live.SafeSpotRecovered = false;
            live.Revision = live.Revision < Int64.MaxValue ? live.Revision + 1 : 1;
            live.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                envelope.LeisurePrefs = prevPrefs;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                result = new LeisureMutationResult
                {
                    Ok = false,
                    Op = "safe",
                    Code = "write-failed",
                    Message = String.IsNullOrEmpty(store.LastError) ? "安全落脚点保存失败，已恢复原状。" : store.LastError,
                    Revision = prevPrefs == null ? 0 : prevPrefs.Revision,
                    Prefs = (prevPrefs ?? CurrentPrefs).Copy()
                };
                return false;
            }

            result = new LeisureMutationResult
            {
                Ok = true,
                Duplicate = false,
                ReadOnly = false,
                EntryAdded = false,
                Op = "safe",
                Code = "",
                Message = "已记录安全落脚点。",
                Revision = live.Revision,
                Prefs = live.Copy()
            };
            if (seq > 0) RememberDedupe(dKey, result);
            return true;
        }

        public bool ResetPrefs(int session, long expectedRev, int seq, out LeisureMutationResult result)
        {
            return ExecuteSettingsMutation("reset", session, expectedRev, seq, delegate(LeisurePrefs prefs, out string code, out string msg)
            {
                code = "";
                prefs.Enabled = true;
                prefs.ReducedMotion = false;
                prefs.AutoCruiseDefault = false;
                prefs.PreferredBoatRoute = LeisureCatalog.DefaultBoatRoute;
                prefs.PreferredBikeRoute = LeisureCatalog.DefaultBikeRoute;
                prefs.AnglingMode = LeisureCatalog.DefaultAnglingMode;
                prefs.SoundEnabled = true;
                prefs.LastSafeSpot = LeisureCatalog.DefaultSafeSpot;
                prefs.SafeSpotRecovered = false;
                msg = "已恢复默认漫游活动偏好（工时、书房、伙伴、书院与图鉴均未受影响）。";
                return true;
            }, out result);
        }

        public bool ClearPersonalData(out string error)
        {
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            if (envelope.LeisurePrefs == null) return true;
            var live = envelope.LeisurePrefs;
            bool hasGuide = live.FieldGuide != null && live.FieldGuide.Count > 0;
            bool hasCustomSpot = !String.Equals(live.LastSafeSpot, LeisureCatalog.DefaultSafeSpot, StringComparison.Ordinal);
            if (!hasGuide && !hasCustomSpot) return true;

            LeisurePrefs prevPrefs = live.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;

            live.FieldGuide = new List<LeisureFieldGuideEntry>();
            live.LastSafeSpot = LeisureCatalog.DefaultSafeSpot;
            live.SafeSpotRecovered = false;
            live.Revision = live.Revision < Int64.MaxValue ? live.Revision + 1 : 1;
            live.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                envelope.LeisurePrefs = prevPrefs;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                error = String.IsNullOrEmpty(store.LastError) ? "未能清理漫游图鉴记录。" : store.LastError;
                return false;
            }
            return true;
        }

        delegate bool LeisureMutator(LeisurePrefs prefs, out string errorCode, out string errorMessage);

        bool ExecuteSettingsMutation(string op, int session, long expectedRev, int seq, LeisureMutator mutator, out LeisureMutationResult result)
        {
            string dKey = DedupeKey(session, expectedRev, seq);
            if (TryReplayDedupe(dKey, seq, out result)) return result.Ok;

            LeisurePrefs current = CurrentPrefs;
            if (envelope.IsFutureSchemaReadOnly)
            {
                result = new LeisureMutationResult
                {
                    Ok = false,
                    ReadOnly = true,
                    Op = op,
                    Code = "readonly-schema",
                    Message = envelope.FutureSchemaDiagnostic(),
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            if (expectedRev != current.Revision)
            {
                result = new LeisureMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = "stale-rev",
                    Message = "漫游活动偏好已更新，请以最新状态为准。",
                    Revision = current.Revision,
                    Prefs = current.Copy()
                };
                return false;
            }

            LeisurePrefs prevPrefs = envelope.LeisurePrefs == null ? null : envelope.LeisurePrefs.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;

            LeisurePrefs live = envelope.EnsureLeisurePrefs();
            string code, msg;
            if (!mutator(live, out code, out msg))
            {
                envelope.LeisurePrefs = prevPrefs;
                result = new LeisureMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = code,
                    Message = msg,
                    Revision = prevPrefs == null ? 0 : prevPrefs.Revision,
                    Prefs = (prevPrefs ?? CurrentPrefs).Copy()
                };
                return false;
            }

            live.Revision = live.Revision < Int64.MaxValue ? live.Revision + 1 : 1;
            live.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                envelope.LeisurePrefs = prevPrefs;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                result = new LeisureMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = "write-failed",
                    Message = String.IsNullOrEmpty(store.LastError) ? "漫游活动偏好保存失败，已恢复上次保存的设置。" : store.LastError,
                    Revision = prevPrefs == null ? 0 : prevPrefs.Revision,
                    Prefs = (prevPrefs ?? CurrentPrefs).Copy()
                };
                return false;
            }

            result = new LeisureMutationResult
            {
                Ok = true,
                Duplicate = false,
                ReadOnly = false,
                EntryAdded = false,
                Op = op,
                Code = "",
                Message = String.IsNullOrEmpty(msg) ? "已保存漫游活动偏好。" : msg,
                Revision = live.Revision,
                Prefs = live.Copy()
            };
            if (seq > 0) RememberDedupe(dKey, result);
            return true;
        }
    }

    // 本机扩展隐私隔离检查器（T05）：用于验证云同步、AI 提示词、默认迁移包与示例模式零泄漏。
    public static class HomePrivacyGuard
    {
        static readonly string[] ReservedKeyMarkers =
        {
            "homeLayout", "HomeLayout",
            "projectMilestones", "ProjectMilestones", "ProjectMilestone",
            "companionPrefs", "CompanionPrefs",
            "natureNotes", "NatureNoteEntry",
            "readingState", "ReadingState",
            "readingPrefs", "ReadingPrefs",
            "ReadingCardRecord", "ReadingReviewRecord",
            "miniCursorCardKey", "academyCursorCardKey", "pavilionCursorCardKey",
            "shanshuiStyleEnabled",
            "leisurePrefs", "LeisurePrefs",
            "fieldGuide", "LeisureFieldGuideEntry",
            "lastSafeSpot", "preferredBoatRoute", "preferredBikeRoute",
            "autoCruiseDefault", "anglingMode"
        };

        public static List<string> CollectSensitiveStrings(LocalExtensionEnvelope envelope, ProjectBook book)
        {
            var tokens = new List<string>();
            var seen = new HashSet<string>(StringComparer.Ordinal);
            Action<string> add = delegate(string s)
            {
                if (!String.IsNullOrWhiteSpace(s) && s.Length >= 3 && seen.Add(s))
                    tokens.Add(s);
            };

            if (book != null && book.Projects != null)
            {
                for (int i = 0; i < book.Projects.Count; i++)
                {
                    var p = book.Projects[i];
                    if (p == null) continue;
                    add(p.Id);
                    add(p.Name);
                }
            }
            if (envelope != null)
            {
                if (envelope.ProjectMilestones != null && envelope.ProjectMilestones.Items != null)
                {
                    for (int i = 0; i < envelope.ProjectMilestones.Items.Count; i++)
                    {
                        var m = envelope.ProjectMilestones.Items[i];
                        if (m == null) continue;
                        add(m.Id);
                        add(m.Title);
                    }
                }
                if (envelope.HomeLayout != null && envelope.HomeLayout.Slots != null)
                {
                    foreach (var kv in envelope.HomeLayout.Slots)
                    {
                        if (!HomeCatalog.IsValidItemForSlot(kv.Key, kv.Value)) add(kv.Value);
                    }
                }
                if (envelope.CompanionPrefs != null)
                {
                    add(envelope.CompanionPrefs.Nickname);
                    if (!CompanionCatalog.IsSupportedCompanionSpecies(envelope.CompanionPrefs.SpeciesKey))
                        add(envelope.CompanionPrefs.SpeciesKey);
                    if (envelope.CompanionPrefs.NatureNotes != null)
                    {
                        for (int i = 0; i < envelope.CompanionPrefs.NatureNotes.Count; i++)
                        {
                            var n = envelope.CompanionPrefs.NatureNotes[i];
                            if (n != null) add(n.Note);
                        }
                    }
                }
                if (envelope.ReadingState != null)
                {
                    if (envelope.ReadingState.Groups != null)
                    {
                        for (int i = 0; i < envelope.ReadingState.Groups.Count; i++)
                        {
                            var g = envelope.ReadingState.Groups[i];
                            if (g != null && !g.IsBuiltin && !g.Deleted) add(g.GroupName);
                        }
                    }
                    if (envelope.ReadingState.Cards != null)
                    {
                        for (int i = 0; i < envelope.ReadingState.Cards.Count; i++)
                        {
                            var c = envelope.ReadingState.Cards[i];
                            if (c == null || c.Deleted) continue;
                            if (!c.IsBuiltin)
                            {
                                add(c.CardKey);
                                if (String.IsNullOrEmpty(c.GroupKey) || !c.GroupKey.StartsWith("builtin.", StringComparison.Ordinal))
                                    add(c.GroupName);
                                add(c.Title);
                                add(c.Line1);
                                add(c.Line2);
                                add(c.SourceBook);
                                add(c.JuanChapter);
                                add(c.Edition);
                                add(c.VariantNote);
                                add(c.GlossNote);
                            }
                            else if (c.UserEdited)
                            {
                                bool scoped = c.EditedFields != null && c.EditedFields.Count > 0;
                                if (!scoped || c.EditedFields.Contains("title")) add(c.Title);
                                if (!scoped || c.EditedFields.Contains("line1")) add(c.Line1);
                                if (!scoped || c.EditedFields.Contains("line2")) add(c.Line2);
                                if (!scoped || c.EditedFields.Contains("sourceBook")) add(c.SourceBook);
                                if (!scoped || c.EditedFields.Contains("juanChapter")) add(c.JuanChapter);
                                if (!scoped || c.EditedFields.Contains("edition")) add(c.Edition);
                                if (!scoped || c.EditedFields.Contains("variantNote")) add(c.VariantNote);
                                if (!scoped || c.EditedFields.Contains("glossNote")) add(c.GlossNote);
                            }
                        }
                    }
                }
                if (envelope.LeisurePrefs != null)
                {
                    if (!LeisureCatalog.IsValidSafeSpot(envelope.LeisurePrefs.LastSafeSpot))
                        add(envelope.LeisurePrefs.LastSafeSpot);
                    if (!String.IsNullOrEmpty(envelope.LeisurePrefs.PreferredRouteKey) &&
                        !LeisureCatalog.IsValidBoatRoute(envelope.LeisurePrefs.PreferredRouteKey) &&
                        !LeisureCatalog.IsValidBikeRoute(envelope.LeisurePrefs.PreferredRouteKey))
                        add(envelope.LeisurePrefs.PreferredRouteKey);
                    if (envelope.LeisurePrefs.FieldGuide != null)
                    {
                        for (int i = 0; i < envelope.LeisurePrefs.FieldGuide.Count; i++)
                        {
                            var fg = envelope.LeisurePrefs.FieldGuide[i];
                            if (fg != null && !LeisureCatalog.IsValidEntryKeyForKind(fg.Kind, fg.EntryKey))
                                add(fg.EntryKey);
                        }
                    }
                }
            }
            return tokens;
        }

        public static bool ContainsSensitiveDataLeak(string payload, LocalExtensionEnvelope envelope, ProjectBook book, IEnumerable<string> extraCanaries = null)
        {
            if (String.IsNullOrEmpty(payload)) return false;
            var tokens = CollectSensitiveStrings(envelope, book);
            for (int i = 0; i < tokens.Count; i++)
            {
                if (payload.IndexOf(tokens[i], StringComparison.Ordinal) >= 0) return true;
            }
            if (extraCanaries != null)
            {
                foreach (string c in extraCanaries)
                {
                    if (!String.IsNullOrEmpty(c) && payload.IndexOf(c, StringComparison.Ordinal) >= 0) return true;
                }
            }
            return false;
        }

        public static bool ContainsAnyLeak(string payload, LocalExtensionEnvelope envelope, ProjectBook book, IEnumerable<string> extraCanaries = null)
        {
            if (String.IsNullOrEmpty(payload)) return false;
            for (int i = 0; i < ReservedKeyMarkers.Length; i++)
            {
                if (payload.IndexOf(ReservedKeyMarkers[i], StringComparison.Ordinal) >= 0) return true;
            }
            return ContainsSensitiveDataLeak(payload, envelope, book, extraCanaries);
        }

        public static bool ContainsCloudLeak(Dictionary<string, string> cloudRows, LocalExtensionEnvelope envelope, ProjectBook book, IEnumerable<string> extraCanaries = null)
        {
            if (cloudRows == null) return false;
            if (book != null && CloudData.ContainsProjectMetadataLeak(cloudRows, book)) return true;
            foreach (var kv in cloudRows)
            {
                string key = kv.Key ?? "";
                if (key.StartsWith("home/", StringComparison.OrdinalIgnoreCase) ||
                    key.StartsWith("milestone/", StringComparison.OrdinalIgnoreCase) ||
                    key.StartsWith("companion/", StringComparison.OrdinalIgnoreCase) ||
                    key.StartsWith("reading/", StringComparison.OrdinalIgnoreCase) ||
                    key.StartsWith("leisure/", StringComparison.OrdinalIgnoreCase))
                    return true;
                if (ContainsAnyLeak(kv.Value, envelope, book, extraCanaries))
                    return true;
            }
            return false;
        }
    }
}
