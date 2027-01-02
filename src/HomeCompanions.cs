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
}
