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
}
