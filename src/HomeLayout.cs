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
}
