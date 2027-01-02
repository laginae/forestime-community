// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Forestime
{
    // 明信片文字只由显式字段位决定：1 日期与光景，2 棵数，4 格言，8 本周范围。默认 1，不含任务、计划或日志。
    internal sealed class PostcardText
    {
        internal const int DateBit = 1, TreesBit = 2, MottoBit = 4, WeekBit = 8, AllBits = 15;
        internal string Header = "森时 · 林间明信片";
        internal string Meta = "";
        internal string StampCaption = "林间留念";
        internal string StampValue = "";
        internal string Motto = "";
        internal bool ShowTrees, ShowMotto, WeekScope;
        static readonly string[] SeasonNames = { "林间", "春日", "盛夏", "金秋", "冬雪" };
        static readonly string[] LightNames = { "光景", "清晨", "白天", "黄昏", "夜晚" };

        internal static string Mood(int season, int light)
        {
            return (season >= 1 && season <= 4 ? SeasonNames[season] : "林间") + " · " +
                (light >= 1 && light <= 4 ? LightNames[light] : "光景");
        }

        internal static PostcardText Build(int flags, DateTime localNow, int season, int light, int totalTrees, int weekTrees, string motto)
        {
            if (flags < 0 || flags > AllBits) flags = DateBit;
            var text = new PostcardText();
            string mood = Mood(season, light);
            text.WeekScope = (flags & WeekBit) != 0;
            bool showDate = (flags & DateBit) != 0;
            text.ShowTrees = (flags & TreesBit) != 0;
            text.ShowMotto = (flags & MottoBit) != 0 && !String.IsNullOrWhiteSpace(motto);
            string dateStr;
            if (text.WeekScope)
            {
                DateTime monday = WorkStatistics.WeekStart(localNow.Date);
                DateTime sunday = monday.AddDays(6);
                dateStr = monday.ToString("yyyy 年 M 月 d 日", CultureInfo.InvariantCulture) + " – " +
                    sunday.ToString("M 月 d 日", CultureInfo.InvariantCulture) + " · 一周林径";
            }
            else dateStr = localNow.ToString("yyyy 年 M 月 d 日", CultureInfo.InvariantCulture);
            text.Meta = showDate ? dateStr + "   ·   " + mood : mood;
            if (text.ShowTrees)
            {
                text.StampCaption = text.WeekScope ? "本周种树" : "累计种树";
                text.StampValue = Math.Max(0, text.WeekScope ? weekTrees : totalTrees).ToString("N0", CultureInfo.InvariantCulture) + " 棵";
            }
            else
            {
                text.StampCaption = "林间留念";
                text.StampValue = mood;
            }
            text.Motto = text.ShowMotto ? motto : "";
            return text;
        }
    }

    // WebView2 的配置目录会再嵌套 100 多个字符。数据目录过深时退到较短且按数据目录区分的本机目录，避免 PathTooLongException。
    internal static class WalkPaths
    {
        internal const int ReservedTail = 140;
        internal const int MaxRootLength = 259 - ReservedTail;

        internal static string ResolveRuntimeRoot(string dataDir, params string[] fallbacks)
        {
            if (String.IsNullOrEmpty(dataDir)) throw new ArgumentException("数据目录无效。");
            string full;
            try { full = System.IO.Path.GetFullPath(dataDir); }
            catch (System.IO.PathTooLongException) { full = dataDir; }
            if (full.Length <= MaxRootLength) return full;
            string tag = LocalFiles.Hash(full.ToUpperInvariant()).Substring(0, 10);
            var candidates = new List<string>();
            if (fallbacks != null) candidates.AddRange(fallbacks.Where(f => !String.IsNullOrEmpty(f)));
            try { candidates.Add(System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ForestimeCommunity")); } catch (Exception) { }
            try { candidates.Add(System.IO.Path.GetTempPath()); } catch (Exception) { }
            string best = null;
            foreach (string root in candidates)
            {
                string probe;
                try { probe = System.IO.Path.Combine(System.IO.Path.GetFullPath(root), "wv-community-" + tag); }
                catch (Exception) { continue; }
                if (probe.Length <= MaxRootLength) return probe;
                if (best == null || probe.Length < best.Length) best = probe;
            }
            return best ?? full;
        }
    }

    // 初次进入只发送日期、编号、树种和分类。任务、日志、报告在用户选中后单独读取。
    internal sealed class WalkCatalogue
    {
        internal const int LibraryAt = 1000;
        static readonly HashSet<string> KeepsakeWhitelist = new HashSet<string>(StringComparer.Ordinal) {
            "spring_petal", "spring_dew", "spring_sprout",
            "summer_firefly", "summer_feather", "summer_clover",
            "autumn_maple", "autumn_ginkgo", "autumn_acorn",
            "winter_pinecone", "winter_crystal", "winter_amber"
        };
        static readonly HashSet<string> PlaceWhitelist = new HashSet<string>(StringComparer.Ordinal) {
            "pavilion", "waterfall", "camp", "bamboo", "observatory", "skyisland",
            "meadow", "mirror", "grotto", "worldtree", "cliff", "skybridge",
            "hotspring", "coast", "wetland", "ruins",
            "sakurabridge", "bamboospring", "autumnridge", "deepcavern", "cloudchain"
        };
        internal const int PlaceCount = 21;
        static readonly HashSet<string> GroundPlaceWhitelist = new HashSet<string>(StringComparer.Ordinal) {
            "pavilion", "waterfall", "camp", "bamboo", "observatory",
            "meadow", "mirror", "grotto", "worldtree", "cliff",
            "hotspring", "coast", "wetland", "ruins",
            "sakurabridge", "bamboospring", "autumnridge", "deepcavern"
        };
        static readonly HashSet<string> RegionWhitelist = new HashSet<string>(StringComparer.Ordinal) {
            "valley", "sakura", "bamboo", "autumn", "hotspring",
            "coast", "wetland", "clouds", "underground", "ruins"
        };
        static readonly HashSet<string> HubWhitelist = new HashSet<string>(StringComparer.Ordinal) {
            "home", "hut", "bridge", "lake", "library"
        };
        static int SkyLayerForId(string id)
        {
            if (id == "skyisland" || id == "cloudchain") return 1;
            if (id == "skybridge") return 2;
            return -1;
        }
        static readonly string[] RareLabelNames = { "", "星辉奇遇", "晨露奇遇", "金叶奇遇" };
        static readonly string[] RarePrefixes = { "", "星辉", "晨露", "金叶" };
        static readonly string[] RareStories = {
            "",
            "在静谧夜色中种下，枝叶间凝着细碎星辉。",
            "在柔和晨光里种下，叶梢缀着温润晨露。",
            "专注积淀而成的奇遇之树，树冠泛着淡淡金光。"
        };
        internal static bool IsKeepsake(string id) { return !String.IsNullOrEmpty(id) && KeepsakeWhitelist.Contains(id); }
        internal static bool IsPlace(string id) { return !String.IsNullOrEmpty(id) && PlaceWhitelist.Contains(id); }
        internal static bool IsGroundPlace(string id) { return !String.IsNullOrEmpty(id) && GroundPlaceWhitelist.Contains(id); }
        internal static bool IsRegion(string id) { return !String.IsNullOrEmpty(id) && RegionWhitelist.Contains(id); }
        internal static bool IsHub(string id) { return !String.IsNullOrEmpty(id) && HubWhitelist.Contains(id); }
        internal static bool IsRequestId(string id)
        {
            if (String.IsNullOrEmpty(id) || id.Length > 24) return false;
            for (int i = 0; i < id.Length; i++)
            {
                char ch = id[i];
                bool ok = (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9') || ch == '-' || ch == '_';
                if (!ok) return false;
            }
            return true;
        }
        static bool TryParseStrictInt(string raw, bool allowSign, int min, int max, out int value)
        {
            value = 0;
            if (String.IsNullOrEmpty(raw)) return false;
            int start = 0;
            if (raw[0] == '+' || raw[0] == '-')
            {
                if (!allowSign || raw.Length == 1) return false;
                start = 1;
            }
            for (int i = start; i < raw.Length; i++)
                if (raw[i] < '0' || raw[i] > '9') return false;
            return Int32.TryParse(raw, NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out value) && value >= min && value <= max;
        }
        static bool TryNormalizeAnchor(string anchor, int sky, out string normalized, out bool isDateAnchor, out bool isOpenWorldAnchor)
        {
            normalized = null; isDateAnchor = false; isOpenWorldAnchor = false;
            if (String.IsNullOrEmpty(anchor) || anchor.Length > 40) return false;
            string[] segs = anchor.Split(':');
            if (segs[0] == "d")
            {
                if (sky >= 0 && sky != 0) return false;
                if (segs.Length == 2)
                {
                    if (!LocalFiles.IsDay(segs[1])) return false;
                    normalized = "d:" + segs[1];
                    isDateAnchor = true;
                    return true;
                }
                if (segs.Length == 4)
                {
                    int ds10, dx10;
                    if (!LocalFiles.IsDay(segs[1])) return false;
                    if (!TryParseStrictInt(segs[2], true, -400, 400, out ds10)) return false;
                    if (!TryParseStrictInt(segs[3], true, -550, 550, out dx10)) return false;
                    normalized = "d:" + segs[1] + ":" + ds10.ToString(CultureInfo.InvariantCulture) + ":" + dx10.ToString(CultureInfo.InvariantCulture);
                    isDateAnchor = true;
                    return true;
                }
                return false;
            }
            if (segs[0] == "p")
            {
                if (segs.Length == 2)
                {
                    string id = segs[1];
                    if ((sky >= 0 && sky != 0) || (!IsGroundPlace(id) && !IsHub(id))) return false;
                    normalized = "p:" + id;
                    isOpenWorldAnchor = true;
                    return true;
                }
                if (segs.Length == 4)
                {
                    string id = segs[1];
                    int dx10, dz10;
                    if ((sky >= 0 && sky != 0) || (!IsGroundPlace(id) && !IsHub(id))) return false;
                    if (!TryParseStrictInt(segs[2], true, -250, 250, out dx10)) return false;
                    if (!TryParseStrictInt(segs[3], true, -250, 250, out dz10)) return false;
                    normalized = "p:" + id + ":" + dx10.ToString(CultureInfo.InvariantCulture) + ":" + dz10.ToString(CultureInfo.InvariantCulture);
                    isOpenWorldAnchor = true;
                    return true;
                }
                return false;
            }
            if (segs[0] == "s")
            {
                if (segs.Length != 2 && segs.Length != 4) return false;
                string id = segs[1];
                int expectedSky = SkyLayerForId(id);
                if (expectedSky < 0 || (sky >= 0 && sky != expectedSky)) return false;
                if (segs.Length == 2)
                {
                    normalized = "s:" + id;
                    isOpenWorldAnchor = true;
                    return true;
                }
                int dx10, dz10;
                if (!TryParseStrictInt(segs[2], true, -120, 120, out dx10)) return false;
                if (!TryParseStrictInt(segs[3], true, -120, 120, out dz10)) return false;
                normalized = "s:" + id + ":" + dx10.ToString(CultureInfo.InvariantCulture) + ":" + dz10.ToString(CultureInfo.InvariantCulture);
                isOpenWorldAnchor = true;
                return true;
            }
            if (segs[0] == "w")
            {
                if (segs.Length != 2) return false;
                if (sky >= 0 && sky != 0) return false;
                string regId = segs[1];
                if (!IsRegion(regId)) return false;
                normalized = "w:" + regId;
                isOpenWorldAnchor = true;
                return true;
            }
            return false;
        }
        internal static bool IsAnchor(string anchor)
        {
            string norm; bool isDate; bool isOpenWorld;
            return TryNormalizeAnchor(anchor, -1, out norm, out isDate, out isOpenWorld);
        }
        internal static bool TryParseWaypoint(string raw, out int slot, out string normalized)
        {
            slot = -1; normalized = null;
            if (String.IsNullOrEmpty(raw) || raw.Length > 96) return false;
            string[] parts = raw.Split(',');
            int s, x10, z10, sky;
            if (parts.Length != 4 && parts.Length != 5) return false;
            if (!TryParseStrictInt(parts[0], false, 0, 2, out s)) return false;
            if (!TryParseStrictInt(parts[3], false, 0, 2, out sky)) return false;
            string anchor = null;
            bool isDateAnchor = false;
            bool isOpenWorldAnchor = false;
            if (parts.Length == 5)
            {
                if (!TryNormalizeAnchor(parts[4], sky, out anchor, out isDateAnchor, out isOpenWorldAnchor)) return false;
            }
            int minX10 = isOpenWorldAnchor ? -2200 : -550;
            int maxX10 = isOpenWorldAnchor ? 2200 : 550;
            if (!TryParseStrictInt(parts[1], true, minX10, maxX10, out x10)) return false;
            int minZ10 = isDateAnchor ? -2000000 : -300000;
            int maxZ10 = isOpenWorldAnchor ? 1600 : 100;
            if (!TryParseStrictInt(parts[2], true, minZ10, maxZ10, out z10)) return false;
            slot = s;
            normalized = s.ToString(CultureInfo.InvariantCulture) + "," + x10.ToString(CultureInfo.InvariantCulture) + "," +
                z10.ToString(CultureInfo.InvariantCulture) + "," + sky.ToString(CultureInfo.InvariantCulture) +
                (anchor != null ? "," + anchor : "");
            return true;
        }
        internal static List<string> CleanWaypoints(List<string> raw)
        {
            if (raw == null || raw.Count == 0) return null;
            var bySlot = new string[3];
            foreach (string item in raw)
            {
                int slot; string norm;
                if (TryParseWaypoint(item, out slot, out norm)) bySlot[slot] = norm;
            }
            var clean = new List<string>();
            for (int i = 0; i < bySlot.Length; i++) if (bySlot[i] != null) clean.Add(bySlot[i]);
            return clean.Count > 0 ? clean : null;
        }
        internal static string WaypointAtSlot(List<string> list, int slot)
        {
            if (list == null || slot < 0 || slot > 2) return null;
            string prefix = slot.ToString(CultureInfo.InvariantCulture) + ",";
            for (int i = 0; i < list.Count; i++)
                if (list[i] != null && list[i].StartsWith(prefix, StringComparison.Ordinal)) return list[i];
            return null;
        }
        internal static string[] SnapshotWaypoints(List<string> list)
        {
            return list == null ? new string[0] : list.ToArray();
        }
        internal static object ApplyWaypointSet(SavedState state, string rawWp, int fallbackSlot, string reqId, int revision, Func<bool> persist, Func<string> readError)
        {
            int slot; string norm;
            if (state == null || !TryParseWaypoint(rawWp, out slot, out norm))
            {
                var current = state == null ? null : state.WalkWaypoints;
                return new {
                    kind = "wp-ack", ok = false, op = "set", slot = fallbackSlot, reqId = reqId, revision = revision,
                    raw = WaypointAtSlot(current, fallbackSlot),
                    waypoints = SnapshotWaypoints(current),
                    reason = "坐标超出山谷范围或格式无效，未能保存归途风铃"
                };
            }
            var prev = state.WalkWaypoints == null ? null : new List<string>(state.WalkWaypoints);
            var next = prev == null ? new List<string>() : new List<string>(prev);
            next.Add(norm);
            next = CleanWaypoints(next);
            state.WalkWaypoints = next;
            bool saved = persist();
            if (!saved) state.WalkWaypoints = prev;
            string err = readError != null ? readError() : "";
            return new {
                kind = "wp-ack", ok = saved, op = "set", slot = slot, reqId = reqId, revision = revision,
                raw = saved ? norm : WaypointAtSlot(state.WalkWaypoints, slot),
                waypoints = SnapshotWaypoints(state.WalkWaypoints),
                reason = saved ? "" : (String.IsNullOrEmpty(err) ? "未能写入磁盘，归途风铃未保存" : err)
            };
        }
        internal static object ApplyWaypointDelete(SavedState state, int slot, string reqId, int revision, Func<bool> persist, Func<string> readError)
        {
            if (state == null || slot < 0 || slot > 2)
            {
                return new {
                    kind = "wp-ack", ok = false, op = "del", slot = slot, reqId = reqId, revision = revision,
                    raw = (string)null, waypoints = new string[0], reason = "无效的风铃槽位"
                };
            }
            var prev = state.WalkWaypoints == null ? null : new List<string>(state.WalkWaypoints);
            string prefix = slot.ToString(CultureInfo.InvariantCulture) + ",";
            if (prev == null || !prev.Any(item => item != null && item.StartsWith(prefix, StringComparison.Ordinal)))
            {
                return new {
                    kind = "wp-ack", ok = true, op = "del", slot = slot, reqId = reqId, revision = revision,
                    raw = (string)null, waypoints = SnapshotWaypoints(state.WalkWaypoints), reason = ""
                };
            }
            var next = new List<string>(prev);
            next.RemoveAll(item => item != null && item.StartsWith(prefix, StringComparison.Ordinal));
            state.WalkWaypoints = next.Count > 0 ? next : null;
            bool saved = persist();
            if (!saved) state.WalkWaypoints = prev;
            string err = readError != null ? readError() : "";
            return new {
                kind = "wp-ack", ok = saved, op = "del", slot = slot, reqId = reqId, revision = revision,
                raw = saved ? (string)null : WaypointAtSlot(state.WalkWaypoints, slot),
                waypoints = SnapshotWaypoints(state.WalkWaypoints),
                reason = saved ? "" : (String.IsNullOrEmpty(err) ? "未能保存风铃移除" : err)
            };
        }
        internal static object ApplyFavoriteSet(SavedState state, string rawFav, string reqId, int revision, Func<bool> persist, Func<string> readError)
        {
            string prev = state == null ? null : state.FavoriteWalkSpot;
            string norm;
            if (state == null || !TryParseFavoriteSpot(rawFav, out norm))
            {
                return new {
                    kind = "fav-ack", ok = false, op = "set", reqId = reqId, revision = revision, raw = prev,
                    reason = "视角坐标超出范围或格式无效，未能保存喜欢的视角"
                };
            }
            state.FavoriteWalkSpot = norm;
            bool saved = persist();
            if (!saved) state.FavoriteWalkSpot = prev;
            string err = readError != null ? readError() : "";
            return new {
                kind = "fav-ack", ok = saved, op = "set", reqId = reqId, revision = revision,
                raw = saved ? norm : prev,
                reason = saved ? "" : (String.IsNullOrEmpty(err) ? "未能保存喜欢的视角" : err)
            };
        }
        internal static object ApplyFavoriteDelete(SavedState state, string reqId, int revision, Func<bool> persist, Func<string> readError)
        {
            string prev = state == null ? null : state.FavoriteWalkSpot;
            if (state == null || prev == null)
            {
                return new { kind = "fav-ack", ok = state != null, op = "del", reqId = reqId, revision = revision, raw = (string)null, reason = "" };
            }
            state.FavoriteWalkSpot = null;
            bool saved = persist();
            if (!saved) state.FavoriteWalkSpot = prev;
            string err = readError != null ? readError() : "";
            return new {
                kind = "fav-ack", ok = saved, op = "del", reqId = reqId, revision = revision,
                raw = saved ? (string)null : prev,
                reason = saved ? "" : (String.IsNullOrEmpty(err) ? "未能清除喜欢的视角" : err)
            };
        }
        internal static bool TryParseFavoriteSpot(string raw, out string normalized)
        {
            normalized = null;
            if (String.IsNullOrEmpty(raw) || raw.Length > 96) return false;
            if (raw.StartsWith("v2|", StringComparison.Ordinal))
            {
                string[] parts = raw.Split('|');
                if (parts.Length < 8) return false;
                string kind = parts[1];
                int y10, yaw100, pitch100, layer;
                if (kind == "d")
                {
                    if (parts.Length != 9) return false;
                    int ds10, dx10;
                    if (!LocalFiles.IsDay(parts[2])) return false;
                    if (!TryParseStrictInt(parts[3], true, -400, 400, out ds10)) return false;
                    if (!TryParseStrictInt(parts[4], true, -550, 550, out dx10)) return false;
                    if (!TryParseStrictInt(parts[5], true, -50, 600, out y10)) return false;
                    if (!TryParseStrictInt(parts[6], true, -629, 629, out yaw100)) return false;
                    if (!TryParseStrictInt(parts[7], true, -155, 155, out pitch100)) return false;
                    if (!TryParseStrictInt(parts[8], false, 0, 0, out layer)) return false;
                    normalized = "v2|d|" + parts[2] + "|" +
                        ds10.ToString(CultureInfo.InvariantCulture) + "|" +
                        dx10.ToString(CultureInfo.InvariantCulture) + "|" +
                        y10.ToString(CultureInfo.InvariantCulture) + "|" +
                        yaw100.ToString(CultureInfo.InvariantCulture) + "|" +
                        pitch100.ToString(CultureInfo.InvariantCulture) + "|0";
                    return true;
                }
                if (kind == "p")
                {
                    if (parts.Length != 9) return false;
                    string id = parts[2];
                    int dx10, dz10;
                    if (!IsGroundPlace(id) && !IsHub(id)) return false;
                    if (!TryParseStrictInt(parts[3], true, -250, 250, out dx10)) return false;
                    if (!TryParseStrictInt(parts[4], true, -250, 250, out dz10)) return false;
                    if (!TryParseStrictInt(parts[5], true, -50, 900, out y10)) return false;
                    if (!TryParseStrictInt(parts[6], true, -629, 629, out yaw100)) return false;
                    if (!TryParseStrictInt(parts[7], true, -155, 155, out pitch100)) return false;
                    if (!TryParseStrictInt(parts[8], false, 0, 0, out layer)) return false;
                    normalized = "v2|p|" + id + "|" +
                        dx10.ToString(CultureInfo.InvariantCulture) + "|" +
                        dz10.ToString(CultureInfo.InvariantCulture) + "|" +
                        y10.ToString(CultureInfo.InvariantCulture) + "|" +
                        yaw100.ToString(CultureInfo.InvariantCulture) + "|" +
                        pitch100.ToString(CultureInfo.InvariantCulture) + "|0";
                    return true;
                }
                if (kind == "s")
                {
                    if (parts.Length != 9) return false;
                    string id = parts[2];
                    int expectedLayer = SkyLayerForId(id);
                    int dx10, dz10;
                    if (expectedLayer < 0) return false;
                    if (!TryParseStrictInt(parts[3], true, -120, 120, out dx10)) return false;
                    if (!TryParseStrictInt(parts[4], true, -120, 120, out dz10)) return false;
                    if (!TryParseStrictInt(parts[5], true, -50, 900, out y10)) return false;
                    if (!TryParseStrictInt(parts[6], true, -629, 629, out yaw100)) return false;
                    if (!TryParseStrictInt(parts[7], true, -155, 155, out pitch100)) return false;
                    if (!TryParseStrictInt(parts[8], false, expectedLayer, expectedLayer, out layer)) return false;
                    normalized = "v2|s|" + id + "|" +
                        dx10.ToString(CultureInfo.InvariantCulture) + "|" +
                        dz10.ToString(CultureInfo.InvariantCulture) + "|" +
                        y10.ToString(CultureInfo.InvariantCulture) + "|" +
                        yaw100.ToString(CultureInfo.InvariantCulture) + "|" +
                        pitch100.ToString(CultureInfo.InvariantCulture) + "|" +
                        layer.ToString(CultureInfo.InvariantCulture);
                    return true;
                }
                if (kind == "w")
                {
                    if (parts.Length != 9) return false;
                    string regId = parts[2];
                    int x10, z10;
                    if (!IsRegion(regId)) return false;
                    if (!TryParseStrictInt(parts[3], true, -2200, 2200, out x10)) return false;
                    if (!TryParseStrictInt(parts[4], true, -50, 900, out y10)) return false;
                    if (!TryParseStrictInt(parts[5], true, -300000, 1600, out z10)) return false;
                    if (!TryParseStrictInt(parts[6], true, -629, 629, out yaw100)) return false;
                    if (!TryParseStrictInt(parts[7], true, -155, 155, out pitch100)) return false;
                    if (!TryParseStrictInt(parts[8], false, 0, 2, out layer)) return false;
                    normalized = "v2|w|" + regId + "|" +
                        x10.ToString(CultureInfo.InvariantCulture) + "|" +
                        y10.ToString(CultureInfo.InvariantCulture) + "|" +
                        z10.ToString(CultureInfo.InvariantCulture) + "|" +
                        yaw100.ToString(CultureInfo.InvariantCulture) + "|" +
                        pitch100.ToString(CultureInfo.InvariantCulture) + "|" +
                        layer.ToString(CultureInfo.InvariantCulture);
                    return true;
                }
                if (kind == "g")
                {
                    if (parts.Length != 8) return false;
                    int x10, z10;
                    if (!TryParseStrictInt(parts[2], true, -2200, 2200, out x10)) return false;
                    if (!TryParseStrictInt(parts[3], true, -50, 900, out y10)) return false;
                    if (!TryParseStrictInt(parts[4], true, -300000, 1600, out z10)) return false;
                    if (!TryParseStrictInt(parts[5], true, -629, 629, out yaw100)) return false;
                    if (!TryParseStrictInt(parts[6], true, -155, 155, out pitch100)) return false;
                    if (!TryParseStrictInt(parts[7], false, 0, 2, out layer)) return false;
                    normalized = "v2|g|" +
                        x10.ToString(CultureInfo.InvariantCulture) + "|" +
                        y10.ToString(CultureInfo.InvariantCulture) + "|" +
                        z10.ToString(CultureInfo.InvariantCulture) + "|" +
                        yaw100.ToString(CultureInfo.InvariantCulture) + "|" +
                        pitch100.ToString(CultureInfo.InvariantCulture) + "|" +
                        layer.ToString(CultureInfo.InvariantCulture);
                    return true;
                }
                return false;
            }
            if (raw.Length > 56) return false;
            string[] legacy = raw.Split(',');
            if (legacy.Length != 6) return false;
            int lx10, ly10, lz10, lyaw100, lpitch100, llayer;
            if (!TryParseStrictInt(legacy[0], true, -550, 550, out lx10)) return false;
            if (!TryParseStrictInt(legacy[1], true, -50, 600, out ly10)) return false;
            if (!TryParseStrictInt(legacy[2], true, -300000, 100, out lz10)) return false;
            if (!TryParseStrictInt(legacy[3], true, -629, 629, out lyaw100)) return false;
            if (!TryParseStrictInt(legacy[4], true, -155, 155, out lpitch100)) return false;
            if (!TryParseStrictInt(legacy[5], false, 0, 2, out llayer)) return false;
            normalized = lx10.ToString(CultureInfo.InvariantCulture) + "," +
                ly10.ToString(CultureInfo.InvariantCulture) + "," +
                lz10.ToString(CultureInfo.InvariantCulture) + "," +
                lyaw100.ToString(CultureInfo.InvariantCulture) + "," +
                lpitch100.ToString(CultureInfo.InvariantCulture) + "," +
                llayer.ToString(CultureInfo.InvariantCulture);
            return true;
        }
        // 本机专用旅人扩展风格序列化校验（不进入云同步，且与旧版 64 组 hair/skin/outfit 完全正交）
        internal static bool TryParseTravelerStyle(string raw, out string normalized)
        {
            normalized = null;
            if (String.IsNullOrEmpty(raw) || raw.Length > 180 || !raw.StartsWith("style|v1|", StringComparison.Ordinal)) return false;
            string[] parts = raw.Split('|');
            if (parts.Length < 3 || parts.Length > 15) return false;
            int h = 100, b = 1, f = 1, hr = 0, os = 0, sc = 1, scc = 0, cl = 1, ht = 0, bp = 1, wg = 0, wgc = 0;
            var seen = new HashSet<string>(StringComparer.Ordinal);
            for (int i = 2; i < parts.Length; i++)
            {
                string seg = parts[i];
                int eq = seg.IndexOf('=');
                if (eq <= 0 || eq == seg.Length - 1) return false;
                string key = seg.Substring(0, eq);
                string val = seg.Substring(eq + 1);
                if (!seen.Add(key)) return false;
                int parsed;
                switch (key)
                {
                    case "h": if (!TryParseStrictInt(val, false, 90, 112, out parsed)) return false; h = parsed; break;
                    case "b": if (!TryParseStrictInt(val, false, 0, 2, out parsed)) return false; b = parsed; break;
                    case "f": if (!TryParseStrictInt(val, false, 0, 2, out parsed)) return false; f = parsed; break;
                    case "hr": if (!TryParseStrictInt(val, false, 0, 5, out parsed)) return false; hr = parsed; break;
                    case "os": if (!TryParseStrictInt(val, false, 0, 3, out parsed)) return false; os = parsed; break;
                    case "sc": if (!TryParseStrictInt(val, false, 0, 1, out parsed)) return false; sc = parsed; break;
                    case "scc": if (!TryParseStrictInt(val, false, 0, 5, out parsed)) return false; scc = parsed; break;
                    case "cl": if (!TryParseStrictInt(val, false, 0, 1, out parsed)) return false; cl = parsed; break;
                    case "ht": if (!TryParseStrictInt(val, false, 0, 3, out parsed)) return false; ht = parsed; break;
                    case "bp": if (!TryParseStrictInt(val, false, 0, 1, out parsed)) return false; bp = parsed; break;
                    case "wg": if (!TryParseStrictInt(val, false, 0, 3, out parsed)) return false; wg = parsed; break;
                    case "wgc": if (!TryParseStrictInt(val, false, 0, 5, out parsed)) return false; wgc = parsed; break;
                    default: return false;
                }
            }
            normalized = "style|v1|h=" + h.ToString(CultureInfo.InvariantCulture) +
                "|b=" + b.ToString(CultureInfo.InvariantCulture) +
                "|f=" + f.ToString(CultureInfo.InvariantCulture) +
                "|hr=" + hr.ToString(CultureInfo.InvariantCulture) +
                "|os=" + os.ToString(CultureInfo.InvariantCulture) +
                "|sc=" + sc.ToString(CultureInfo.InvariantCulture) +
                "|scc=" + scc.ToString(CultureInfo.InvariantCulture) +
                "|cl=" + cl.ToString(CultureInfo.InvariantCulture) +
                "|ht=" + ht.ToString(CultureInfo.InvariantCulture) +
                "|bp=" + bp.ToString(CultureInfo.InvariantCulture) +
                "|wg=" + wg.ToString(CultureInfo.InvariantCulture) +
                "|wgc=" + wgc.ToString(CultureInfo.InvariantCulture);
            return true;
        }
        // 本机专用手动飞行模式偏好白名单（排除瞬态 cruise，不进入云同步与迁移包）
        internal static bool TryParseFlightMode(string raw, out string normalized)
        {
            normalized = null;
            if (String.IsNullOrEmpty(raw)) return false;
            if (raw == "free" || raw == "glide" || raw == "wind" || raw == "sword")
            {
                normalized = raw;
                return true;
            }
            return false;
        }
        internal static object ApplyTravelerStyleSet(SavedState state, string rawStyle, string reqId, int revision, Func<bool> persist, Func<string> readError)
        {
            string prev = state == null ? null : state.TravelerStyle;
            string norm;
            if (state == null || !TryParseTravelerStyle(rawStyle, out norm))
            {
                return new {
                    kind = "style-ack", ok = false, op = "set", reqId = reqId, revision = revision, raw = prev,
                    reason = "旅人风貌参数无效，未能保存"
                };
            }
            state.TravelerStyle = norm;
            bool saved = persist();
            if (!saved) state.TravelerStyle = prev;
            string err = readError != null ? readError() : "";
            return new {
                kind = "style-ack", ok = saved, op = "set", reqId = reqId, revision = revision,
                raw = saved ? norm : prev,
                reason = saved ? "" : (String.IsNullOrEmpty(err) ? "未能保存旅人风貌设置" : err)
            };
        }
        internal static object ApplyTravelerStyleReset(SavedState state, string reqId, int revision, Func<bool> persist, Func<string> readError)
        {
            string prev = state == null ? null : state.TravelerStyle;
            if (state == null || prev == null)
            {
                return new {
                    kind = "style-ack", ok = state != null, op = "reset", reqId = reqId, revision = revision,
                    raw = (string)null, reason = ""
                };
            }
            state.TravelerStyle = null;
            bool saved = persist();
            if (!saved) state.TravelerStyle = prev;
            string err = readError != null ? readError() : "";
            return new {
                kind = "style-ack", ok = saved, op = "reset", reqId = reqId, revision = revision,
                raw = saved ? (string)null : prev,
                reason = saved ? "" : (String.IsNullOrEmpty(err) ? "未能还原默认旅人风貌" : err)
            };
        }
        internal static int RareKind(PlantedTree tree, int index, WorkStatistics statistics)
        {
            if (tree == null || index < 0) return 0;
            if (tree.PlantedUtc > 0 && tree.PlantedUtc <= DateTime.MaxValue.Ticks && statistics != null)
            {
                int hour = statistics.LocalMoment(new DateTime(tree.PlantedUtc, DateTimeKind.Utc)).Hour;
                ulong hash = (ulong)(tree.PlantedUtc / TimeSpan.TicksPerMinute) * 2654435761UL + (ulong)(index * 131 + 17);
                int roll = (int)(hash % 100UL);
                if ((hour >= 21 || hour < 5) && roll < 28) return 1;
                if (hour >= 5 && hour < 8 && roll < 28) return 2;
                if ((index + 1) % 10 == 0 || roll < 10) return 3;
                return 0;
            }
            return (index + 1) % 12 == 0 ? ((index / 12) % 3) + 1 : 0;
        }
        internal static string RareName(int rare) { return rare > 0 && rare < RareLabelNames.Length ? RareLabelNames[rare] : ""; }
        internal static string RareTitle(int rare, int species)
        {
            string treeName = species >= 0 && species < WorkStatistics.SpeciesNames.Length ? WorkStatistics.SpeciesNames[species] : "树";
            return rare > 0 && rare < RarePrefixes.Length ? RarePrefixes[rare] + treeName : treeName;
        }
        internal static string RareStory(int rare) { return rare > 0 && rare < RareStories.Length ? RareStories[rare] : ""; }
        internal readonly int Revision;
        readonly WorkStatistics work;
        readonly List<PlantedTree> source;
        readonly int count;
        readonly ulong fingerprint;
        readonly ulong statsFingerprint;
        readonly string builtDay;
        readonly Dictionary<string, List<int[]>> days = new Dictionary<string, List<int[]>>(StringComparer.Ordinal);
        readonly List<int[]> rares = new List<int[]>();

        static ulong ComputeFingerprint(List<PlantedTree> trees)
        {
            ulong h = 14695981039346656037UL ^ (ulong)trees.Count;
            for (int i = 0; i < trees.Count; i++)
            {
                var t = trees[i];
                if (t == null) continue;
                h = (h ^ (ulong)(uint)(t.Species + 1) ^ ((ulong)(uint)(t.Category + 1) << 8)) * 1099511628211UL;
                if (t.Day != null)
                {
                    for (int k = 0; k < t.Day.Length; k++) h = (h ^ t.Day[k]) * 1099511628211UL;
                }
                if (t.TaskId != null) h = (h ^ (ulong)(uint)t.TaskId.GetHashCode()) * 1099511628211UL;
            }
            return h;
        }

        internal static ulong ComputeStatsFingerprint(WorkStatistics statistics, DateTime today)
        {
            if (statistics == null) return 0UL;
            ulong h = 14695981039346656037UL;
            h = (h ^ (ulong)(statistics.TotalTicks / TimeSpan.TicksPerSecond)) * 1099511628211UL;
            h = (h ^ (ulong)(statistics.TreeProgressTicks / TimeSpan.TicksPerSecond)) * 1099511628211UL;
            for (int i = 0; i < 14; i++)
            {
                long sec = Math.Max(0L, statistics.OnDay(today.AddDays(-i)) / TimeSpan.TicksPerSecond);
                h = (h ^ (ulong)sec) * 1099511628211UL;
            }
            return h;
        }

        internal ulong StatsFingerprint { get { return statsFingerprint; } }
        internal ulong CurrentStatsFingerprint() { return ComputeStatsFingerprint(work, DateTime.Today); }

        internal WalkCatalogue(SavedState settings, WorkStatistics statistics, int revision)
        {
            work = statistics;
            Revision = revision;
            source = settings.Work.Trees;
            count = source.Count;
            fingerprint = ComputeFingerprint(source);
            DateTime today = DateTime.Today;
            builtDay = LocalFiles.Day(today);
            statsFingerprint = ComputeStatsFingerprint(statistics, today);
            for (int i = 0; i < count; i++)
            {
                PlantedTree tree = source[i];
                List<int[]> rows;
                if (!days.TryGetValue(tree.Day, out rows)) days.Add(tree.Day, rows = new List<int[]>());
                rows.Add(new[] { i, tree.Species, tree.Category });
                int rare = RareKind(tree, i, statistics);
                if (rare > 0) rares.Add(new[] { i, rare });
            }
        }

        internal bool StructureCurrent(SavedState settings)
        {
            return ReferenceEquals(source, settings.Work.Trees) && count == source.Count &&
                builtDay == LocalFiles.Day(DateTime.Today) && fingerprint == ComputeFingerprint(source);
        }

        internal bool StatsCurrent(SavedState settings)
        {
            DateTime today = DateTime.Today;
            return builtDay == LocalFiles.Day(today) && statsFingerprint == ComputeStatsFingerprint(work, today);
        }

        internal bool Current(SavedState settings)
        {
            return StructureCurrent(settings) && StatsCurrent(settings);
        }

        object[] BuildRecentDays(DateTime today, out int totalSeconds)
        {
            long sum = 0;
            var recentDays = new object[14];
            for (int i = 0; i < 14; i++)
            {
                DateTime d = today.AddDays(-i);
                string key = LocalFiles.Day(d);
                List<int[]> rows;
                int treeCount = days.TryGetValue(key, out rows) ? rows.Count : 0;
                long ticks = work == null ? 0 : work.OnDay(d);
                int seconds = (int)Math.Min(Int32.MaxValue, Math.Max(0L, ticks / TimeSpan.TicksPerSecond));
                int minutes = (int)Math.Min(Int32.MaxValue, Math.Max(0L, ticks / TimeSpan.TicksPerMinute));
                sum += seconds;
                recentDays[i] = new { date = key, seconds = seconds, minutes = minutes, trees = treeCount };
            }
            totalSeconds = (int)Math.Min(Int32.MaxValue, sum);
            return recentDays;
        }

        internal object StatsDelta(int statsVersion)
        {
            DateTime today = DateTime.Today;
            int totalSeconds;
            var recentDays = BuildRecentDays(today, out totalSeconds);
            return new {
                kind = "stats", revision = Revision, statsVersion = statsVersion,
                today = LocalFiles.Day(today),
                recentTotalSeconds = totalSeconds,
                recentDays = recentDays
            };
        }

        internal object Atlas(SavedState s, string mode, string renderPolicy = "balanced", bool steadyFlight = false)
        {
            DateTime today = DateTime.Today;
            int totalSeconds;
            var recentDays = BuildRecentDays(today, out totalSeconds);
            string favoriteSpot;
            if (!TryParseFavoriteSpot(s.FavoriteWalkSpot, out favoriteSpot)) favoriteSpot = null;
            string travelerStyle;
            if (!TryParseTravelerStyle(s.TravelerStyle, out travelerStyle)) travelerStyle = null;
            string flightMode;
            if (!TryParseFlightMode(s.WalkFlightMode, out flightMode)) flightMode = "free";
            return new {
                kind = "atlas", revision = Revision, statsVersion = 1, total = count, today = LocalFiles.Day(today),
                treeEdit = true, sageHost = true, futureHost = true,
                mode = mode, season = s.GroveSeason, light = s.GroveLight, soft = s.ReduceMotion,
                sound = s.WalkSound, level = s.WalkVolume == 0 ? 32 : s.WalkVolume - 1,
                preset = s.SoundPreset, mixes = s.SoundMixes, first = s.WalkFirstPerson, wings = s.GoldenTrail,
                trailStyle = s.WingTrailStyle, bestSkips = s.BestStoneSkips,
                keepsakes = s.WalkKeepsakes == null ? new string[0] : s.WalkKeepsakes.ToArray(),
                places = s.WalkPlaces == null ? new string[0] : s.WalkPlaces.ToArray(),
                waypoints = s.WalkWaypoints == null ? new string[0] : s.WalkWaypoints.ToArray(),
                favoriteSpot = favoriteSpot,
                travelerStyle = travelerStyle,
                flightMode = flightMode,
                rares = rares.ToArray(),
                look = new { hair=s.Hair, skin=s.Skin, outfit=s.Outfit },
                quality = s.WalkQuality, renderPolicy = renderPolicy, steadyFlight=steadyFlight, names = WorkStatistics.SpeciesNames, categories = WorkStatistics.CategoryNames,
                featureFlags = (s.ProjectBook != null && s.ProjectBook.Flags != null ? s.ProjectBook.Flags : new ProjectFeatureFlags()).ToWalkObject(),
                recentTotalSeconds = totalSeconds,
                recentDays = recentDays,
                days = days.OrderByDescending(p => p.Key, StringComparer.Ordinal)
                    .Select(p => new { date = p.Key, trees = p.Value }).ToArray()
            };
        }

        internal bool ContainsDay(string day) { return LocalFiles.IsDay(day) && days.ContainsKey(day); }

        internal PlantedTree Find(int index)
        {
            return index >= 0 && index < count ? source[index] : null;
        }

        internal static TaskEntry Linked(PlantedTree tree, TaskNotebook notes)
        {
            if (tree == null || String.IsNullOrEmpty(tree.TaskId)) return null;
            return notes.Entries.FirstOrDefault(e => e.Id == tree.TaskId && e.Mode != TimerMode.Alarm);
        }

        internal object Card(int index, TaskNotebook notes)
        {
            var tree = Find(index);
            if (tree == null) return null;
            var entry = Linked(tree, notes);
            var day = DateTime.ParseExact(tree.Day, "yyyy-MM-dd", CultureInfo.InvariantCulture);
            var trees = days[tree.Day];
            int rare = RareKind(tree, index, work);
            long dayTicks = work == null ? 0 : work.OnDay(day);
            return new {
                kind = "tree", revision = Revision, index = index, day = tree.Day,
                number = trees.FindIndex(r => r[0] == index) + 1, count = trees.Count,
                rare = rare, rareName = RareName(rare), rareTitle = RareTitle(rare, tree.Species), rareStory = RareStory(rare),
                time = tree.PlantedUtc > 0 && tree.PlantedUtc <= DateTime.MaxValue.Ticks ?
                    work.LocalMoment(new DateTime(tree.PlantedUtc, DateTimeKind.Utc)).ToString("HH:mm", CultureInfo.InvariantCulture) : null,
                minutes = (int)(dayTicks / TimeSpan.TicksPerMinute),
                daySeconds = (int)Math.Min(Int32.MaxValue, Math.Max(0L, dayTicks / TimeSpan.TicksPerSecond)),
                species = tree.Species, category = tree.Category,
                task = entry == null ? null : new {
                    title = entry.Title, category = entry.CategoryName,
                    status = entry.Achievement == WorkResult.Unspecified ? entry.StatusName : entry.AchievementLabel,
                    plan = entry.Items.Where(i => i.Included).Select(i => new { text = i.Text, done = i.Done }).ToArray(),
                    result = entry.Result, seconds = entry.WorkTicks / TimeSpan.TicksPerSecond,
                    planned = entry.PlannedMs / 1000
                }
            };
        }

        internal object Shelf(SavedState s, DiaryBook journal)
        {
            if (!StructureCurrent(s) || count < LibraryAt) return null;
            // 只发布正式记录的目录，不返回草稿、提示设置或整个状态对象。
            return new {
                kind = "shelf", revision = Revision,
                diary = journal == null ? new string[0] : journal.Entries.Where(p => LocalFiles.IsDay(p.Key) && p.Value != null && p.Value.HasText).Select(p => p.Key)
                    .OrderByDescending(d => d,StringComparer.Ordinal).ToArray(),
                reports = s.Digests.Reports.Where(p => p.Value != null && !String.IsNullOrWhiteSpace(p.Value.Text) && ReportKey(p.Key))
                    .Select(p => p.Key).OrderByDescending(k => k,StringComparer.Ordinal).ToArray()
            };
        }

        static bool ReportKey(string key)
        {
            if (key == null) return false;
            return LocalFiles.IsDay(key) || (key.Length == 12 && (key.StartsWith("W/") || key.StartsWith("M/")) && LocalFiles.IsDay(key.Substring(2)));
        }

        internal object Read(string section, string key, SavedState s, DiaryBook journal)
        {
            if (!StructureCurrent(s) || count < LibraryAt) return null;
            if (section == "diary" && journal != null && LocalFiles.IsDay(key))
            {
                DiaryEntry entry;
                if (!journal.Entries.TryGetValue(key, out entry) || entry == null || !entry.HasText) return null;
                return new { kind = "book", revision = Revision, section = section, key = key, title = key + "  ·  三行日志",
                    body = String.Join("\n\n", DiaryBook.Questions.Zip(entry.Values(), (q, a) => q + "\n" +
                        (String.IsNullOrWhiteSpace(a) ? "未填写" : a))) + (entry.Feedback.Length > 0 ? "\n\n" + entry.Feedback : "") };
            }
            DigestReport report;
            if (section != "report" || !ReportKey(key) || !s.Digests.Reports.TryGetValue(key, out report) ||
                report == null || String.IsNullOrWhiteSpace(report.Text)) return null;
            string name = key.StartsWith("W/") ? "周报" : key.StartsWith("M/") ? "月报" : "日报";
            return new { kind = "book", revision = Revision, section = section, key = key,
                title = (key.Length == 12 ? key.Substring(2) : key) + "  ·  " + name,
                body = report.Text + (String.IsNullOrWhiteSpace(report.NextAction) ? "" :
                    "\n\n下周试一件事 · " + report.NextAction + (report.ActionTried ? "（已实践）" : "")) };
        }
    }
}
