// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;

namespace Forestime
{
    [DataContract]
    internal sealed class LongBreakSync
    {
        [DataMember] public bool DisableLongBreak;
        [DataMember] public int AutoBreakMinutes, LongBreakInterval, LongBreakMinutes, LongBreakMinFocusMinutes, BreakDelayMaxCount;
    }

    [DataContract]
    internal sealed class WalkMetaSync
    {
        [DataMember] public List<string> Keepsakes;
        [DataMember] public List<string> Places;
        [DataMember] public List<string> Waypoints;
        [DataMember] public int TrailStyle, BestSkips, Hair, Skin, Outfit;
    }

    public sealed partial class TaskEntry
    {
        // 只用于传输，区分“此设备不共享计划关联”和“用户明确取消了关联”。
        [DataMember(EmitDefaultValue=false)] internal bool PlanLinkOmitted;
        internal TaskEntry WithoutPlanReference()
        {
            var clone=(TaskEntry)MemberwiseClone();
            clone.PlannerId=null;
            clone.PlanLinkOmitted=true;
            return clone;
        }
    }

    internal static class CloudData
    {
        internal static bool Private(string key)
        {
            return key.StartsWith("diary/", StringComparison.Ordinal) || key.StartsWith("diaryReport/", StringComparison.Ordinal);
        }

        // 隐私自检：检查默认同步载荷是否泄漏任何本机项目名称或项目 ID（V15）。
        internal static bool ContainsProjectMetadataLeak(Dictionary<string, string> rows, ProjectBook book)
        {
            if (rows == null || book == null) return false;
            foreach (var kv in rows)
            {
                if (kv.Key != null && kv.Key.IndexOf("project", StringComparison.OrdinalIgnoreCase) >= 0) return true;
                string v = kv.Value;
                if (String.IsNullOrEmpty(v)) continue;
                if (v.IndexOf("ProjectBook", StringComparison.Ordinal) >= 0 ||
                    v.IndexOf("SessionToProject", StringComparison.Ordinal) >= 0 ||
                    v.IndexOf("SpanToSession", StringComparison.Ordinal) >= 0) return true;
                if (book.Projects != null)
                {
                    for (int i = 0; i < book.Projects.Count; i++)
                    {
                        var p = book.Projects[i];
                        if (p == null) continue;
                        if (!String.IsNullOrEmpty(p.Id) && v.IndexOf(p.Id, StringComparison.Ordinal) >= 0) return true;
                    }
                }
            }
            return false;
        }

        // 隐私自检（v1.30+ T05）：确认坚果云同步载荷绝不含木屋布置、里程碑或预留本地扩展字段。
        internal static bool ContainsHomeExtensionLeak(Dictionary<string, string> rows, LocalExtensionEnvelope env, ProjectBook book = null)
        {
            return HomePrivacyGuard.ContainsCloudLeak(rows, env, book);
        }

        static void Put<T>(Dictionary<string, string> rows, string key, T value)
        {
            rows.Add(key, LocalFiles.Json(value));
        }

        internal static Dictionary<string, string> Preferences(SavedState s)
        {
            var r = new Dictionary<string, string>();
            Put(r, "pref/sound", s.SoundEnabled);
            Put(r, "pref/topmost", s.AlwaysOnTop);
            Put(r, "pref/break", s.AutoBreak);
            Put(r, "pref/duration", s.DraftDurationMs);
            Put(r, "pref/caption", s.MiniCaptionChoice);
            Put(r, "pref/scale", s.MiniWidgetScale);
            Put(r, "pref/opacity", s.MiniWidgetOpacity);
            Put(r, "pref/natural", s.MiniWidgetNatural);
            Put(r, "pref/textFollow", s.MiniWidgetTextFollow);
            Put(r, "pref/notes", s.Notebook.Enabled);
            Put(r, "pref/hidePlan", s.Notebook.HidePlan);
            Put(r, "pref/hideFinish", s.Notebook.HideFinish);
            Put(r, "pref/mottos", s.Mottos);
            Put(r, "pref/species", s.Work.SpeciesForCategory);
            Put(r, "pref/longBreak", new LongBreakSync {
                DisableLongBreak = s.DisableLongBreak, AutoBreakMinutes = s.AutoBreakMinutes,
                LongBreakInterval = s.LongBreakInterval, LongBreakMinutes = s.LongBreakMinutes,
                LongBreakMinFocusMinutes = s.LongBreakMinFocusMinutes, BreakDelayMaxCount = s.BreakDelayMaxCount
            });
            Put(r, "pref/walkMeta", new WalkMetaSync {
                Keepsakes = s.WalkKeepsakes == null ? new List<string>() : new List<string>(s.WalkKeepsakes),
                Places = s.WalkPlaces == null ? new List<string>() : new List<string>(s.WalkPlaces),
                Waypoints = null,
                TrailStyle = s.WingTrailStyle, BestSkips = s.BestStoneSkips,
                Hair = s.Hair, Skin = s.Skin, Outfit = s.Outfit
            });
            return r;
        }

        internal static Dictionary<string, string> Capture(SavedState s, DiaryBook diary, bool share)
        {
            var rows = Preferences(s);
            var cleanWaypoints = WalkCatalogue.CleanWaypoints(s.WalkWaypoints);
            if (cleanWaypoints != null)
            {
                foreach (string wp in cleanWaypoints)
                {
                    int slot; string norm;
                    if (WalkCatalogue.TryParseWaypoint(wp, out slot, out norm))
                        Put(rows, "waypoint/" + slot.ToString(CultureInfo.InvariantCulture), norm);
                }
            }
            foreach (var e in s.Notebook.Entries.Where(e => e.Outcome != NoteOutcome.Active))
            {
                Put(rows,"note/"+e.Id,s.SyncPlanner?e:e.WithoutPlanReference());
            }
            if (s.SyncPlanner && s.Planner != null)
                foreach (var entry in s.Planner.Items.Values)
                {
                    var copy = entry.Copy();
                    copy.ProjectId = null;
                    Put(rows, "scheduled/" + copy.Id, copy);
                }
            foreach (var e in s.Ideas.Entries)
                Put(rows, "idea/" + e.Id, e);
            var line = s.Work.Timeline ?? WorkTimeline.From(s.Work);
            foreach (var p in line.Legacy)
                Put(rows, "legacy/" + p.Key, p.Value);
            foreach (var p in line.Spans)
                Put(rows, "span/" + p.Key, p.Value);
            foreach (var p in line.Choices)
                Put(rows, "choice/" + p.Key, p.Value);
            foreach (var p in line.Coverage)
                Put(rows, "coverage/" + p.Key, p.Value);
            foreach (var p in s.Digests.Reports)
            {
                var r = p.Value;
                // 使用过本机项目资料的报告默认不进入云同步，与日记隔离原则一致（V15）。
                if (String.IsNullOrWhiteSpace(r.Text) || r.UsesProjects || (r.UsesDiary && !share))
                    continue;
                var published = r.Copy();
                published.Notice = null; published.RetryUtc = 0; published.Attempts = 0;
                Put(rows, (r.UsesDiary ? "diaryReport/" : "report/") + p.Key, published);
            }

            foreach (var p in s.Reminders.Rules)
                Put(rows, "rule/" + p.Key, p.Value);
            foreach (var p in s.Reminders.Owners)
                Put(rows, "owner/" + p.Key, p.Value);
            foreach (var p in s.Reminders.Requests)
                Put(rows, "handoff/" + p.Key, p.Value);
            if (share)
                foreach (var p in diary.Entries)
                    Put(rows, "diary/" + p.Key, p.Value);
            return rows;
        }

        internal static bool GuidKey(string key)
        {
            Guid g;
            return Guid.TryParseExact(key, "N", out g);
        }

        static void Require(bool ok)
        {
            if (!ok)
                throw new InvalidDataException("同步数据格式无效，已保留本地记录。");
        }

        static T Read<T>(string value)
        {
            return value == null ? default(T) : LocalFiles.Parse<T>(value);
        }

        static string[] Parts(string key)
        {
            return key.Split(new[] { '/' }, 2);
        }

        internal static void Validate(CloudRevision r, string writer, bool privateBlob)
        {
            Require(r != null && r.Key != null && r.Key.Length < 200 && r.Writer == writer && GuidKey(writer) &&
                r.Clock != null && r.Clock.ContainsKey(writer) && r.Clock.All(p => GuidKey(p.Key) && p.Value > 0 && p.Value < DateTime.MaxValue.Ticks) &&
                Private(r.Key) == privateBlob);
            var parts = Parts(r.Key);
            Require(parts.Length == 2 && parts[1].Length > 0);
            string group = parts[0], id = parts[1], v = r.Value;
            if (group == "pref")
            {
                ApplyPreference(new SavedState(), id, v);
                return;
            }

            if (group == "diary" || group == "legacy")
                Require(LocalFiles.IsDay(id));
            else if (group == "scheduled" || group == "span" || group == "owner" || group == "rule" || group == "coverage")
                Require(GuidKey(id));
            else if (group == "choice" || group == "handoff")
                Require(id.Split('.').Length == 2 && id.Split('.').All(GuidKey));
            else if (group == "report" || group == "diaryReport")
                Require(LocalFiles.IsDay(id) || ((id.StartsWith("W/") || id.StartsWith("M/")) && LocalFiles.IsDay(id.Substring(2))));
            else if (group == "waypoint")
                Require(id == "0" || id == "1" || id == "2");
            else
                Require(group == "idea" || group == "note");
            if (v == null)
                return;
            switch (group)
            {
                case "scheduled":
                    var goal = Read<ScheduledPlan>(v);
                    Require(goal != null && goal.Id == id && goal.ProjectId == null && goal.Valid());
                    break;
                case "waypoint":
                    var wpRaw = Read<string>(v);
                    int wpSlot; string wpNorm;
                    Require(WalkCatalogue.TryParseWaypoint(wpRaw, out wpSlot, out wpNorm) && wpSlot.ToString(CultureInfo.InvariantCulture) == id);
                    break;
                case "span":
                    var span = Read<WorkSpan>(v);
                    Require(span != null && span.Id == id && span.Valid());
                    break;
                case "legacy":
                    var day = Read<LegacyWorkDay>(v);
                    Require(day != null && day.Work != null && day.Work.Length == 4 && day.Work.All(t => t >= 0 && t <= DateTime.MaxValue.Ticks) && day.Rest >= 0 && day.Rest <= DateTime.MaxValue.Ticks && day.Trees != null && day.Trees.All(t => t != null && t.Day == id && t.Category >= 0 && t.Category < 4 && t.Species >= 0 && t.Species < 4) && day.ValidTasks());
                    break;
                case "choice":
                    Require(id.Split('.').Contains(Read<string>(v)));
                    break;
                case "coverage":
                    DateTimeOffset start;
                    Require(DateTimeOffset.TryParseExact(Read<string>(v), "O", CultureInfo.InvariantCulture, DateTimeStyles.None, out start));
                    break;
                case "note":
                    var note = Read<TaskEntry>(v);
                    Require(note != null && note.Id == id && note.Outcome != NoteOutcome.Active && Enum.IsDefined(typeof(NoteOutcome), note.Outcome) && Enum.IsDefined(typeof(TimerMode), note.Mode) && note.Started != default(DateTimeOffset));
                    break;
                case "idea":
                    var idea = Read<QuickIdea>(v);
                    Require(idea != null && idea.Id == id && !String.IsNullOrWhiteSpace(idea.Text));
                    break;
                case "report":
                case "diaryReport":
                    var report = Read<DigestReport>(v);
                    Require(report != null && !report.UsesProjects && report.UsesDiary == privateBlob && !String.IsNullOrWhiteSpace(report.Text) &&
                        (!report.ActionUsesDiary || report.UsesDiary) &&
                        (report.Sources == null || ((!report.NumbersOnly || report.Sources.Count == 0) &&
                         report.Sources.All(source => source != null && !String.IsNullOrEmpty(source.Label)))));
                    break;
                case "diary":
                    var entry = Read<DiaryEntry>(v);
                    Require(entry != null && entry.HasText && entry.PriorityStatus >= 0 && entry.PriorityStatus < DiaryEntry.PriorityLabels.Length && entry.PracticeStatus >= 0 && entry.PracticeStatus < DiaryEntry.PracticeLabels.Length);
                    break;
                case "rule":
                    var rule = Read<ExtraReminder>(v);
                    Require(rule != null && rule.Id == id && GuidKey(rule.Token) && !String.IsNullOrWhiteSpace(rule.Text) && Enum.IsDefined(typeof(ReminderRepeat), rule.Repeat) && rule.FirstUtc > 0 && rule.FirstUtc <= DateTime.MaxValue.Ticks && rule.Minute >= 0 && rule.Minute < 1440 && (rule.Repeat != ReminderRepeat.Weekly || (rule.WeekMask & 127) != 0));
                    break;
                case "owner":
                    var owner = Read<ReminderOwner>(v);
                    Require(owner != null && GuidKey(owner.Device) && GuidKey(owner.Term) && owner.FromUtc >= 0 && owner.FromUtc <= DateTime.MaxValue.Ticks && (owner.Carry == null || owner.Carry.All(o => o != null && o.Rule == id && o.Id != null && o.Due > 0 && o.Due <= DateTime.MaxValue.Ticks)));
                    break;
                case "handoff":
                    var request = Read<HandoffRequest>(v);
                    Require(request != null && request.Rule + "." + request.Target == id && GuidKey(request.Term));
                    break;
            }
        }

        static void ApplyPreference(SavedState s, string id, string v, ISet<int> managedWaypointSlots = null)
        {
            Require(v != null);
            switch (id)
            {
                case "sound":
                    s.SoundEnabled = Read<bool>(v);
                    break;
                case "topmost":
                    s.AlwaysOnTop = Read<bool>(v);
                    break;
                case "break":
                    s.AutoBreak = Read<bool>(v);
                    break;
                case "duration":
                    s.DraftDurationMs = Read<double>(v);
                    TimerEngine.ValidateDuration(s.DraftDurationMs);
                    break;
                case "caption":
                    s.MiniCaptionChoice = Read<int>(v);
                    Require(s.MiniCaptionChoice >= 0 && s.MiniCaptionChoice <= 3);
                    break;
                case "scale":
                    s.MiniWidgetScale = Read<double>(v);
                    Require(s.MiniWidgetScale >= 0.55 && s.MiniWidgetScale <= 1.4);
                    break;
                case "opacity":
                    s.MiniWidgetOpacity = Read<double>(v);
                    Require(s.MiniWidgetOpacity >= 0.15 && s.MiniWidgetOpacity <= 1);
                    break;
                case "natural":
                    s.MiniWidgetNatural = Read<bool>(v);
                    break;
                case "textFollow":
                    s.MiniWidgetTextFollow = Read<bool>(v);
                    break;
                case "notes":
                    s.Notebook.Enabled = Read<bool>(v);
                    break;
                case "hidePlan":
                    s.Notebook.HidePlan = Read<bool>(v);
                    break;
                case "hideFinish":
                    s.Notebook.HideFinish = Read<bool>(v);
                    break;
                case "mottos":
                    bool hasReadingGroups = s.Mottos != null && s.Mottos.SutrasInstalled;
                    s.Mottos = Read<MottoPreferences>(v);
                    Require(s.Mottos != null);
                    s.Mottos.Normalize();
                    if (hasReadingGroups) s.Mottos.InstallSutras();
                    break;
                case "species":
                    var types = Read<int[]>(v);
                    Require(types != null && types.Length == 4 && types.All(i => i >= 0 && i < 4));
                    s.Work.SpeciesForCategory = types;
                    break;
                case "longBreak":
                    var lb = Read<LongBreakSync>(v);
                    Require(lb != null && lb.AutoBreakMinutes >= 0 && lb.AutoBreakMinutes <= 60 &&
                        lb.LongBreakInterval >= 0 && lb.LongBreakInterval <= 8 &&
                        lb.LongBreakMinutes >= 0 && lb.LongBreakMinutes <= 120 &&
                        lb.LongBreakMinFocusMinutes >= 0 && lb.LongBreakMinFocusMinutes <= 180 &&
                        lb.BreakDelayMaxCount >= -1 && lb.BreakDelayMaxCount <= 10);
                    s.DisableLongBreak = lb.DisableLongBreak;
                    s.AutoBreakMinutes = lb.AutoBreakMinutes;
                    s.LongBreakInterval = lb.LongBreakInterval;
                    s.LongBreakMinutes = lb.LongBreakMinutes;
                    s.LongBreakMinFocusMinutes = lb.LongBreakMinFocusMinutes;
                    s.BreakDelayMaxCount = lb.BreakDelayMaxCount;
                    break;
                case "walkMeta":
                    var wm = Read<WalkMetaSync>(v);
                    Require(wm != null && wm.TrailStyle >= 0 && wm.TrailStyle <= 6 && wm.BestSkips >= 0 && wm.BestSkips <= 20 &&
                        wm.Hair >= 0 && wm.Hair < 4 && wm.Skin >= 0 && wm.Skin < 4 && wm.Outfit >= 0 && wm.Outfit < 4);
                    var ks = new List<string>();
                    if (s.WalkKeepsakes != null) foreach (string k in s.WalkKeepsakes) if (WalkCatalogue.IsKeepsake(k) && !ks.Contains(k)) ks.Add(k);
                    if (wm.Keepsakes != null) foreach (string k in wm.Keepsakes) if (WalkCatalogue.IsKeepsake(k) && !ks.Contains(k)) ks.Add(k);
                    var pl = new List<string>();
                    if (s.WalkPlaces != null) foreach (string p in s.WalkPlaces) if (WalkCatalogue.IsPlace(p) && !pl.Contains(p)) pl.Add(p);
                    if (wm.Places != null) foreach (string p in wm.Places) if (WalkCatalogue.IsPlace(p) && !pl.Contains(p)) pl.Add(p);
                    s.WalkKeepsakes = ks.Count > 0 ? ks : null;
                    s.WalkPlaces = pl.Count > 0 ? pl : null;
                    if (wm.Waypoints != null && wm.Waypoints.Count > 0)
                    {
                        var legacyWps = WalkCatalogue.CleanWaypoints(wm.Waypoints);
                        if (legacyWps != null)
                        {
                            var merged = s.WalkWaypoints == null ? new List<string>() : new List<string>(s.WalkWaypoints);
                            foreach (string item in legacyWps)
                            {
                                int wpSlot; string wpNorm;
                                if (!WalkCatalogue.TryParseWaypoint(item, out wpSlot, out wpNorm)) continue;
                                if (managedWaypointSlots != null && managedWaypointSlots.Contains(wpSlot)) continue;
                                merged.Add(wpNorm);
                            }
                            s.WalkWaypoints = WalkCatalogue.CleanWaypoints(merged);
                        }
                    }
                    s.WingTrailStyle = wm.TrailStyle;
                    s.BestStoneSkips = Math.Max(s.BestStoneSkips, wm.BestSkips);
                    s.Hair = wm.Hair; s.Skin = wm.Skin; s.Outfit = wm.Outfit;
                    break;
                default:
                    Require(false);
                    break;
            }
        }

        static void Assign<T>(Dictionary<string, T> dict, string id, string value)
        {
            if (value == null)
                dict.Remove(id);
            else
                dict[id] = Read<T>(value);
        }

        static void MergeWalkMetaCollections(SavedState s, string v)
        {
            var wm = Read<WalkMetaSync>(v);
            if (wm == null) return;
            var ks = new List<string>();
            if (s.WalkKeepsakes != null) foreach (string k in s.WalkKeepsakes) if (WalkCatalogue.IsKeepsake(k) && !ks.Contains(k)) ks.Add(k);
            if (wm.Keepsakes != null) foreach (string k in wm.Keepsakes) if (WalkCatalogue.IsKeepsake(k) && !ks.Contains(k)) ks.Add(k);
            var pl = new List<string>();
            if (s.WalkPlaces != null) foreach (string p in s.WalkPlaces) if (WalkCatalogue.IsPlace(p) && !pl.Contains(p)) pl.Add(p);
            if (wm.Places != null) foreach (string p in wm.Places) if (WalkCatalogue.IsPlace(p) && !pl.Contains(p)) pl.Add(p);
            s.WalkKeepsakes = ks.Count > 0 ? ks : null;
            s.WalkPlaces = pl.Count > 0 ? pl : null;
            if (wm.BestSkips >= 0 && wm.BestSkips <= 20)
                s.BestStoneSkips = Math.Max(s.BestStoneSkips, wm.BestSkips);
        }

        static void ApplyWaypointSlot(SavedState s, string id, string rawWp)
        {
            int slot;
            if (!Int32.TryParse(id, NumberStyles.None, CultureInfo.InvariantCulture, out slot) || slot < 0 || slot > 2) return;
            var list = s.WalkWaypoints == null ? new List<string>() : new List<string>(s.WalkWaypoints);
            string prefix = slot.ToString(CultureInfo.InvariantCulture) + ",";
            list.RemoveAll(item => item != null && item.StartsWith(prefix, StringComparison.Ordinal));
            if (rawWp != null)
            {
                int parsedSlot; string norm;
                if (WalkCatalogue.TryParseWaypoint(rawWp, out parsedSlot, out norm) && parsedSlot == slot)
                    list.Add(norm);
            }
            s.WalkWaypoints = WalkCatalogue.CleanWaypoints(list);
        }

        internal static bool Apply(SavedState s, DiaryBook diary, CloudReplica replica, Dictionary<string, string> local, bool share, string generating = null, ISet<string> only = null)
        {
            bool timeline = false;
            var active = s.Notebook.Active;
            var managedWaypointSlots = new HashSet<int>();
            foreach (string rk in replica.Rows.Keys)
            {
                if (!rk.StartsWith("waypoint/", StringComparison.Ordinal)) continue;
                int slotNum;
                if (Int32.TryParse(rk.Substring("waypoint/".Length), NumberStyles.None, CultureInfo.InvariantCulture, out slotNum) && slotNum >= 0 && slotNum <= 2)
                    managedWaypointSlots.Add(slotNum);
            }
            foreach (var pair in replica.Rows.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                string key = pair.Key;
                if (Private(key) && !share || only!=null && !only.Contains(key))
                    continue;
                string current;
                local.TryGetValue(key, out current);
                if (key == "pref/walkMeta" && pair.Value.Count > 1)
                {
                    foreach (var head in pair.Value)
                        if (head.Value != null) MergeWalkMetaCollections(s, head.Value);
                }
                string value = replica.Winner(key, current).Value;
                if (current == value)
                    continue;
                string[] parts = Parts(key);
                string id = parts[1];
                switch (parts[0])
                {
                    case "scheduled":
                        if (!s.SyncPlanner) break;
                        if (value == null) s.Planner.Items.Remove(id);
                        else
                        {
                            var scheduled = Read<ScheduledPlan>(value);
                            var original = s.Planner.Find(id);
                            if (original != null) scheduled.ProjectId = original.ProjectId;
                            s.Planner.Items[id] = scheduled;
                        }
                        break;
                    case "pref":
                        if (id != "notes" || active == null)
                            ApplyPreference(s, id, value, managedWaypointSlots);
                        break;
                    case "waypoint":
                        ApplyWaypointSlot(s, id, value == null ? null : Read<string>(value));
                        break;
                    case "legacy":
                        Assign(s.Work.Timeline.Legacy, id, value);
                        timeline = true;
                        break;
                    case "span":
                        Assign(s.Work.Timeline.Spans, id, value);
                        timeline = true;
                        break;
                    case "choice":
                        Assign(s.Work.Timeline.Choices, id, value);
                        timeline = true;
                        break;
                    case "coverage":
                        Assign(s.Work.Timeline.Coverage, id, value);
                        timeline = true;
                        break;
                    case "note":
                        if (active != null && active.Id == id)
                            break;
                        var previousNote=s.Notebook.Entries.FirstOrDefault(e=>e.Id==id);
                        s.Notebook.Entries.RemoveAll(e => e.Id == id);
                        if (value != null)
                        {
                            var incoming=Read<TaskEntry>(value);
                            if(!s.SyncPlanner||incoming.PlanLinkOmitted)incoming.PlannerId=previousNote==null?null:previousNote.PlannerId;
                            incoming.PlanLinkOmitted=false;
                            s.Notebook.Entries.Add(incoming);
                        }
                        break;
                    case "idea":
                        s.Ideas.Entries.RemoveAll(e => e.Id == id);
                        if (value != null)
                            s.Ideas.Entries.Add(Read<QuickIdea>(value));
                        break;
                    case "report":
                    case "diaryReport":
                        if (id == generating)
                            break;
                        if (value!=null && share) {
                            string sibling=(Private(key)?"report/":"diaryReport/")+id;
                            List<CloudRevision> heads;
                            if(replica.Rows.TryGetValue(sibling,out heads) && heads.Any(r=>r.Value!=null)
                                && (local.ContainsKey(sibling) || !local.ContainsKey(key) && !Private(key))) break;
                        }
                        DigestReport old;
                        s.Digests.Reports.TryGetValue(id, out old);
                        if (old != null && (old.UsesProjects || String.IsNullOrEmpty(old.Text) && !String.IsNullOrEmpty(old.Notice) || old.UsesDiary && !share))
                            break;
                        if (value != null || old != null && old.UsesDiary == Private(key))
                            Assign(s.Digests.Reports, id, value);
                        break;
                    case "diary":
                        Assign(diary.Entries, id, value);
                        break;
                    case "rule":
                        Assign(s.Reminders.Rules, id, value);
                        break;
                    case "owner":
                        Assign(s.Reminders.Owners, id, value);
                        break;
                    case "handoff":
                        Assign(s.Reminders.Requests, id, value);
                        break;
                }
            }

            s.Notebook.Entries = s.Notebook.Entries.OrderBy(e => e == active ? 1 : 0).ThenBy(e => e.Started).ThenBy(e => e.Id, StringComparer.Ordinal).ToList();
            s.Ideas.Entries = s.Ideas.Entries.OrderBy(e => e.Created).ThenBy(e => e.Id, StringComparer.Ordinal).ToList();
            return timeline;
        }

        internal static void Remember(CloudReplica replica, Dictionary<string, string> values, bool share, ISet<string> only = null, bool plans = true)
        {
            foreach (string key in replica.Rows.Keys.Where(k => (only==null||only.Contains(k)) && (share || !Private(k))))
            {
                if (!plans && key.StartsWith("scheduled/", StringComparison.Ordinal)) continue;
                string v;
                values.TryGetValue(key, out v);
                replica.Applied[key] = CloudReplica.Fingerprint(v);
            }
        }

        internal static string Describe(string key, string value, bool en=false)
        {
            if (value == null)
                return en?"Deleted":"删除此记录";
            switch (Parts(key)[0])
            {
                case "scheduled":
                    var goal = Read<ScheduledPlan>(value);
                    return goal.Title+"  ·  "+goal.Id.Substring(0,6)+"\n"+(en?"Estimate / session  ":"整项预计 / 单轮  ")+(goal.Estimate.HasValue?goal.Estimate.Value.ToString():"—")+" / "+goal.SessionMinutes+(en?" min":" 分钟")+
                        "\n" + (String.IsNullOrEmpty(goal.Begin)?(en?"Unscheduled":"待安排"):goal.Begin+" – "+goal.Due) + (goal.Done ? (en?" · Done":" · 已完成") : "") +
                        "\n" + String.Join("\n",(goal.Lines ?? new List<PlanLink>()).Select(l =>
                        (goal.Checked!=null&&goal.Checked.Contains(l.Key)?"✓ ":"○ ")+l.Label));
                case "note":
                    var n = Read<TaskEntry>(value);
                    string changes = String.Join("\n", n.Items.Where(i => i.Added || !i.Included || i.Text != i.Original)
                        .Select(i => i.Display));
                    return n.Title + (en?"\nPlan at start\n":"\n开始计划\n") + n.Plan + (changes.Length == 0 ? "" : (en?"\nPlan changes\n":"\n计划调整\n") + changes) +
                        (en?"\nReview\n":"\n结束补充\n") + n.Result+
                        (n.PlanLinkOmitted?(en?"\nPlan link not shared":"\n计划关联未共享"):String.IsNullOrEmpty(n.PlannerId)?(en?"\nUnlinked":"\n未关联计划"):(en?"\nPlan · ":"\n关联计划 · ")+n.PlannerId.Substring(0,Math.Min(n.PlannerId.Length,6)));
                case "idea":
                    return Read<QuickIdea>(value).Text;
                case "diary":
                    var diary = Read<DiaryEntry>(value);
                    return String.Join("\n", diary.Values()) + "\n" + diary.Feedback;
                case "report":
                case "diaryReport":
                    return Read<DigestReport>(value).Text;
                case "legacy":
                    var d = Read<LegacyWorkDay>(value);
                    long[] work;
                    List<PlantedTree> trees;
                    d.Materialize(out work, out trees);
                    return (en?"Work ":"工时 ") + TimeSpan.FromTicks(work.Sum()) + (en?" · Break ":" · 休息 ") + TimeSpan.FromTicks(d.Rest) + " · " + trees.Count + (en?" trees":" 棵树");
                case "rule":
                    return Read<ExtraReminder>(value).ToString();
                case "waypoint":
                    string[] slotNames = { "甲", "乙", "丙" };
                    int sIdx;
                    string sLabel = Int32.TryParse(Parts(key)[1], NumberStyles.None, CultureInfo.InvariantCulture, out sIdx) && sIdx >= 0 && sIdx < slotNames.Length ? slotNames[sIdx] : Parts(key)[1];
                    return "归途风铃 · " + sLabel + "：" + Read<string>(value);
                default:
                    return value;
            }
        }
    }
}
