// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;

namespace Forestime
{
    // 与 SavedState、同步和普通备份完全分开。临时文件也只写密文。
    internal static class ActivityStorage
    {
        const int Maximum = 16 * 1024 * 1024;

        internal static T Load<T>(string file) where T : class, new()
        {
            byte[] data;
            try
            {
                data=LocalFiles.ReadPrivate(file,Maximum);
            }
            catch (FileNotFoundException) { return new T(); }
            catch (DirectoryNotFoundException) { return new T(); }
            byte[] plain = ProtectedData.Unprotect(data, null, DataProtectionScope.CurrentUser);
            try
            {
                T result = LocalFiles.Parse<T>(LocalFiles.Utf8.GetString(plain));
                if (result == null) throw new InvalidDataException();
                return result;
            }
            finally { Array.Clear(plain, 0, plain.Length); }
        }

        internal static void Save<T>(string file, T value) where T : class
        {
            if (value == null) throw new ArgumentNullException("value");
            byte[] plain = LocalFiles.Utf8.GetBytes(LocalFiles.Json(value));
            try
            {
                byte[] data = ProtectedData.Protect(plain, null, DataProtectionScope.CurrentUser);
                if (data.Length > Maximum) throw new InvalidDataException();
                LocalFiles.WritePrivate(file, data);
            }
            finally { Array.Clear(plain, 0, plain.Length); }
        }
    }

    [DataContract]
    internal sealed class ExerciseEntry
    {
        [DataMember] internal string Id, PlanId, ClipId, Title, Kind, Source, Outcome, Note, Playback;
        [DataMember] internal long StartedUtc, EndedUtc, PlayedMs, UpdatedUtc;
        [DataMember] internal int PlannedSteps, PlayedSteps, SkippedSteps, ConfirmedSteps, Revision;
        [DataMember] internal int? Minutes;
        [DataMember] internal int ZoneOffset;
        [DataMember] internal bool Edited;
        internal bool Practiced { get { return Outcome == "partial" || Outcome == "done"; } }
        internal DateTime Start { get { return new DateTime(StartedUtc).AddMinutes(ZoneOffset); } }
        internal DateTime End { get { return new DateTime(EndedUtc).AddMinutes(ZoneOffset); } }
        internal DateTime Day { get { return Start.Date; } }
        [DataMember] internal bool InProgress;
        // 旧版可以继续把手机练习读作独立练习。只保留已校验的逐项播放计数，不接收外部描述文字。
        [DataMember(EmitDefaultValue=false)] internal string MobileSteps;
        internal bool FromMobile { get { return Id != null && Id.StartsWith("mobile:", StringComparison.Ordinal); } }
        internal string SourceLabel(bool en)
        {
            return FromMobile ? (en ? "Mobile" : "手机跟练") : ExerciseExport.Source(Source, en);
        }
        internal ExerciseEntry Copy() { return (ExerciseEntry)MemberwiseClone(); }

        // 各日按经过的本地时间比例分配实际播放毫秒，取整差额永远只留在最后一段。
        // 主动填报的分钟没有起止证据，随课程计在开始日，不从播放时长推算。
        internal long PlayedOn(DateTime day)
        {
            if (day.Date < Day || day.Date > End.Date) return 0;
            long span = EndedUtc - StartedUtc;
            if (span <= 0) return PlayedMs;
            long a = Math.Max(0, (day.Date - Start).Ticks);
            long b = Math.Min(span, (day.Date.AddDays(1) - Start).Ticks);
            return (long)((decimal)PlayedMs * b / span) - (long)((decimal)PlayedMs * a / span);
        }
    }

    internal sealed class ExerciseStats
    {
        internal int ActiveDays, Completed, Partial, Pending, Watched, Interrupted, Skipped, Minutes, Timed;
        internal long PlayedMs;
        internal readonly Dictionary<string,int> Kinds = new Dictionary<string,int>();
    }

    // 白名单决定列的顺序和内容。编号、设备、计划正文与关联信息永不进入导出。
    internal static class ExerciseExport
    {
        internal static string[] Fields(bool en)
        {
            return en
                ? new[] { "Day", "Report", "Title", "Type", "Reported minutes", "Reported steps", "Source", "Start", "Player state", "Playback (ms)", "Notes" }
                : new[] { "日期", "本人核对", "名称", "类型", "自报分钟", "自报完成项数", "来源", "开始时间", "播放状态", "播放毫秒", "备注" };
        }

        internal static string[] Kinds(bool en)
        {
            return en
                ? new[] { "Mobility", "Strength", "Cardio", "Mindful", "Mixed", "Other" }
                : new[] { "舒展活动", "力量", "有氧", "调息静练", "综合", "其它" };
        }

        internal static string Type(string kind, bool en)
        {
            int n = Array.IndexOf(ExerciseJournal.Categories, kind);
            return Kinds(en)[n < 0 ? 5 : n];
        }

        internal static string Report(string outcome, bool en)
        {
            var names = en ? new[] { "Unconfirmed", "Completed", "Partial", "Watched only", "Skipped", "Interrupted" }
                           : new[] { "待核对", "已练完", "练了一部分", "仅观看", "跳过", "中断" };
            return names[Math.Max(0, Array.IndexOf(ExerciseJournal.Outcomes, outcome))];
        }

        internal static string Source(string source, bool en)
        {
            if (source == "manual") return en ? "Manual" : "手动补记";
            if (source == "rest") return en ? "During break" : "休息跟练";
            return en ? "Independent" : "独立训练";
        }

        internal static string Playback(string state, bool en)
        {
            if (state == "none") return "";
            if (state == "played") return en ? "Ended" : "播放结束";
            if (state == "skipped") return en ? "Skipped" : "跳过播放";
            return en ? "Interrupted" : "中断播放";
        }

        static string Cell(string value, bool csv)
        {
            string s = (value ?? "").Replace("\r\n", "\n").Replace("\r", "\n");
            if (csv)
            {
                // 防止制表符、全角符号等组合在电子表格里被误读成公式。
                string left = s.TrimStart();
                if (left.Length > 0 && "=+-@＝＋－＠".IndexOf(left[0]) >= 0
                    || (s.Length > 0 && (Char.IsControl(s[0]) || s[0] == '\uFEFF'))) s = "'" + s;
                return "\"" + s.Replace("\"", "\"\"") + "\"";
            }
            var safe = new StringBuilder();
            foreach (char ch in s)
            {
                if (ch == '\n') safe.Append("<br>");
                else if ("&<>()[]|*_~\x60\\!".IndexOf(ch) >= 0) safe.Append("&#").Append((int)ch).Append(';');
                else safe.Append(ch);
            }
            return safe.ToString();
        }

        internal static string Build(IEnumerable<ExerciseEntry> entries, DateTime from, DateTime through, bool[] selected, bool csv, bool en)
        {
            string[] columns = Fields(en);
            if (selected == null || selected.Length != columns.Length || !selected.Any(x => x) || through.Date < from.Date)
                throw new ArgumentException("fields");
            Func<string[], string> line = values =>
            {
                string[] shown = values.Where((text, i) => selected[i]).Select(t => Cell(t, csv)).ToArray();
                return csv ? String.Join(",", shown) : "| " + String.Join(" | ", shown) + " |";
            };
            var content = new StringBuilder();
            content.AppendLine(line(columns));
            if (!csv) content.AppendLine(line(columns.Select(c => "---").ToArray()));
            foreach (var r in entries.Where(e => e.Day >= from.Date && e.Day <= through.Date).OrderBy(e => e.Start))
            {
                content.AppendLine(line(new[] {
                    LocalFiles.Day(r.Day), Report(r.Outcome, en), r.Title, Type(r.Kind, en),
                    r.Minutes.HasValue ? r.Minutes.Value.ToString(CultureInfo.InvariantCulture) : "",
                    r.Practiced && r.ConfirmedSteps > 0 ? r.ConfirmedSteps.ToString(CultureInfo.InvariantCulture) : "",
                    r.SourceLabel(en), r.Start.ToString("HH:mm", CultureInfo.InvariantCulture),
                    Playback(r.Playback, en), r.Source == "manual" ? "" : r.PlayedMs.ToString(CultureInfo.InvariantCulture), r.Note
                }));
            }
            return content.ToString();
        }
    }

    internal sealed class ExerciseJournal
    {
        [DataContract]
        internal sealed class Archive
        {
            [DataMember(IsRequired=true)] internal int Format = 1;
            [DataMember(IsRequired=true)] internal string Consent = "unset";
            [DataMember(IsRequired=true)] internal List<ExerciseEntry> Entries = new List<ExerciseEntry>();
            [DataMember] internal List<string> Removed = new List<string>();
            [DataMember] internal bool HideTitles, MarkHours;
            [DataMember(EmitDefaultValue=false)] internal bool GroveKeepsakes;
            [DataMember] internal long CutoffUtc;
            [DataMember(EmitDefaultValue=false)] internal long MobileClearUtc;
            [DataMember] internal int Generation;
            [DataMember] internal int ConsentVersion;
            public Archive() {}
            internal Archive Copy()
            {
                var result = (Archive)MemberwiseClone();
                // 已入库的行只读。每次修订以整条新行替换。
                result.Entries = new List<ExerciseEntry>(Entries);
                result.Removed = new List<string>(Removed);
                return result;
            }
        }

        readonly string file;
        // 播放中仅传递不可变快照。后台最多一份在写和一份待写，不触碰窗体或业务状态。
        readonly object checkGate = new object();
        Archive queuedProgress;
        Task<bool> progressTask;
        bool draining;
        Archive current = new Archive();
        List<ExerciseEntry> restore;
        ExerciseEntry reverse;
        List<ExerciseEntry> imported;
        internal static readonly string[] Categories = { "mobility", "strength", "cardio", "calm", "mixed", "other" };
        internal static readonly string[] Outcomes = { "pending", "done", "partial", "watched", "skipped", "interrupted" };
        internal ExerciseJournal(string directory, string profile)
        {
            file = Path.Combine(directory, "activity-" + LocalFiles.Hash("journal-v1/" + profile) + ".dpapi");
            Read();
        }

        internal bool Enabled { get { return !Damaged && current.Consent == "enabled"; } }
        internal bool Decided { get { return current.Consent != "unset"; } }
        internal bool HideTitles { get { return current.HideTitles; } }
        internal bool MarkActivityHours { get { return current.MarkHours; } }
        internal bool Damaged { get; private set; }
        internal string Error { get; private set; }
        internal bool CanUndo { get { return reverse != null || restore != null; } }
        internal int Generation { get { return current.Generation; } }
        internal int ConsentVersion { get { return current.ConsentVersion; } }
        internal List<ExerciseEntry> Entries { get { return current.Entries.Select(r => r.Copy()).ToList(); } }
        internal event Action Changed;

        internal void BlockAfterFailure(){Damaged=true;Error="read";}
        internal void RaiseRefresh(){var listener=Changed;if(listener!=null)listener();}
        internal Archive Snapshot(){return current.Copy();}
        internal static bool SafeArchive(Archive snapshot){
            return snapshot!=null&&snapshot.Format==1&&new[]{"unset","enabled","disabled"}.Contains(snapshot.Consent)&&
                snapshot.Generation>=0&&snapshot.Entries!=null&&snapshot.Removed!=null&&
                snapshot.Entries.All(r=>Valid(r)&&r.Revision>=1)&&snapshot.Entries.Select(r=>r.Id).Distinct().Count()==snapshot.Entries.Count;
        }
        internal bool Read()
        {
            if (!FlushProgress()) return false;
            try
            {
                var snapshot = ActivityStorage.Load<Archive>(file);
                if(!SafeArchive(snapshot))
                    throw new InvalidDataException();
                current = snapshot;
                Damaged = false;
                Error = "";
                reverse = null;
                restore = null;
                imported = null;
                return true;
            }
            catch (Exception)
            {
                Damaged = true;
                return Fail("read");
            }
        }

        internal ExerciseEntry Find(string id)
        {
            var row = current.Entries.Find(r => r.Id == id);
            return row == null ? null : row.Copy();
        }

        bool Fail(string code) { Error = code; return false; }

        void ScheduleProgress(Archive next)
        {
            lock (checkGate)
            {
                queuedProgress = next;
                if (draining) return;
                progressTask = Task.Run((Func<bool>)DrainProgress);
                draining = true;
            }
        }

        bool DrainProgress()
        {
            bool stored = true;
            while (true)
            {
                Archive snapshot;
                lock (checkGate)
                {
                    snapshot = queuedProgress;
                    if (snapshot == null) { draining = false; return stored; }
                    queuedProgress = null;
                }
                try { ActivityStorage.Save(file, snapshot); stored = true; }
                catch (Exception) { stored = false; }
            }
        }

        internal bool FlushProgress()
        {
            Task<bool> task;
            lock (checkGate) task = progressTask;
            if (task == null) return true;
            bool ok = task.Result;
            lock (checkGate) if (progressTask == task) progressTask = null;
            return ok || Fail("write");
        }

        bool Commit(Archive next, List<ExerciseEntry> previous = null, ExerciseEntry written = null, bool forgetUndo = false,
            bool checkpoint = false, bool notify = true, List<ExerciseEntry> batch = null)
        {
            if (Damaged) return Fail("read");
            try
            {
                next.Generation = checked(current.Generation + 1);
                if (checkpoint) ScheduleProgress(next);
                else
                {
                    // 结束、订正、停记与清空必须在旧进度落盘之后写入完整快照。
                    // 若中间快照写入失败，这次完整保存仍可重试并恢复。
                    FlushProgress();
                    ActivityStorage.Save(file, next);
                }
            }
            catch (Exception) { return Fail("write"); }
            current = next;
            Error = "";
            if (previous != null || written != null || forgetUndo || batch != null)
            {
                restore = batch == null ? previous : new List<ExerciseEntry>();
                reverse = written;
                imported = batch;
            }
            var changed = Changed;
            if (notify && changed != null) changed();
            return true;
        }

        internal bool SetEnabled(bool enabled, bool clear = false)
        {
            var next = current.Copy();
            next.Consent = enabled ? "enabled" : "disabled";
            if (current.Consent != next.Consent || clear) next.ConsentVersion++;
            if (!enabled && Enabled) next.CutoffUtc = DateTime.UtcNow.Ticks;
            if (clear)
            {
                if (enabled) return Fail("invalid");
                next.Entries.Clear();
                next.Removed.Clear();
                next.CutoffUtc = DateTime.UtcNow.Ticks;
                next.MobileClearUtc = next.CutoffUtc;
                next.MarkHours = false;
                next.GroveKeepsakes = false;
            }
            return Commit(next, null, null, clear);
        }

        internal bool GroveKeepsakes { get {return !Damaged && current.GroveKeepsakes;} }
        internal bool AllowKeepsakes(bool enabled)
        {
            if(Damaged)return Fail("read");
            var next=current.Copy();next.GroveKeepsakes=enabled;return Commit(next);
        }

        internal bool Preferences(bool hideTitles, bool markHours)
        {
            var next = current.Copy();
            next.HideTitles = hideTitles;
            next.MarkHours = markHours;
            return Commit(next);
        }

        static bool Fits(string text, int size) { return text == null || (text.Length <= size && text.IndexOf('\0') < 0); }
        static bool Valid(ExerciseEntry row)
        {
            return row != null && !String.IsNullOrWhiteSpace(row.Id) && Fits(row.Id, 128) && Fits(row.PlanId, 128)
                && Fits(row.ClipId, 4096) && Fits(row.Title, 256) && Fits(row.Note, 2000)
                && Categories.Contains(row.Kind) && Outcomes.Contains(row.Outcome)
                && (row.Source == "manual" || row.Source == "rest" || row.Source == "standalone")
                && (row.Source == "manual" ? row.Playback == "none" : (row.Playback == "played" || row.Playback == "interrupted" || row.Playback == "skipped"))
                && row.StartedUtc > TimeSpan.TicksPerDay && row.EndedUtc >= row.StartedUtc
                && row.EndedUtc < DateTime.MaxValue.Ticks - 2 * TimeSpan.TicksPerDay
                && row.ZoneOffset >= -840 && row.ZoneOffset <= 840
                && row.PlayedMs >= 0 && row.PlayedMs <= 7 * 86400000L
                && row.PlannedSteps >= 1 && row.PlannedSteps <= 10000
                && row.SkippedSteps >= 0 && row.PlayedSteps >= 0
                && row.SkippedSteps <= row.PlannedSteps && row.PlayedSteps <= row.PlannedSteps
                && row.ConfirmedSteps >= 0 && row.ConfirmedSteps <= row.PlannedSteps
                && (!row.Minutes.HasValue || (row.Minutes > 0 && row.Minutes <= 1440))
                && (row.Practiced || (!row.Minutes.HasValue && row.ConfirmedSteps == 0));
        }

        internal bool Record(ExerciseEntry row) { return Capture(row, false); }
        internal bool SaveInProgress(ExerciseEntry row) { return Capture(row, true); }

        internal bool PhoneRemoved(ExerciseEntry row)
        {
            return row.StartedUtc <= current.MobileClearUtc || current.Removed.Contains(LocalFiles.Hash(row.Id));
        }
        // 与手工补记相同，单次导入本身不启用自动记录。重复回执不能重写用户在电脑端的修订。
        internal bool ImportPhone(List<ExerciseEntry> selected, int generation)
        {
            if (Damaged) return Fail("read");
            if (generation != Generation) return Fail("stale");
            if (selected == null || selected.Count == 0 || selected.Count > 128) return Fail("invalid");
            var ids = new HashSet<string>(current.Entries.Select(e => e.Id));
            var plans = new HashSet<string>(current.Entries.Select(e => e.PlanId));
            var batch = new List<ExerciseEntry>();
            var next = current.Copy();
            foreach (var row in selected)
            {
                if (!Valid(row) || !row.FromMobile || row.Source != "standalone" || row.InProgress
                    || !ids.Add(row.Id) || PhoneRemoved(row) || (!String.IsNullOrEmpty(row.PlanId) && !plans.Add(row.PlanId)))
                    return Fail("stale");
                var copy = row.Copy();
                copy.Revision = Generation + 1;
                copy.UpdatedUtc = DateTime.UtcNow.Ticks;
                batch.Add(copy);
                next.Entries.Add(copy);
            }
            return Commit(next, batch: batch);
        }

        // 宿主只能提交播放事实。确认字段只来自用户明确的操作。
        bool Capture(ExerciseEntry row, bool progress)
        {
            if (!Enabled) return Fail("off");
            if (row == null || String.IsNullOrEmpty(row.Id) || row.Source == "manual"
                || row.StartedUtc <= current.CutoffUtc) return Fail("invalid");
            int index = current.Entries.FindIndex(x => x.Id == row.Id);
            ExerciseEntry old = index < 0 ? null : current.Entries[index];
            if (old != null)
            {
                if (!old.InProgress || old.Edited || old.StartedUtc != row.StartedUtc
                    || old.ClipId != row.ClipId || old.PlanId != row.PlanId || old.Source != row.Source
                    || row.EndedUtc < old.EndedUtc || row.PlayedMs < old.PlayedMs
                    || row.PlayedSteps < old.PlayedSteps || row.SkippedSteps < old.SkippedSteps)
                    return Fail("stale");
                if (progress && row.EndedUtc == old.EndedUtc && row.PlayedMs == old.PlayedMs
                    && row.PlayedSteps == old.PlayedSteps && row.SkippedSteps == old.SkippedSteps)
                    return Fail("duplicate");
            }
            else if (current.Removed.Contains(LocalFiles.Hash(row.Id))) return Fail("stale");
            var copy = row.Copy();
            copy.InProgress = progress;
            copy.Edited = false;
            copy.ConfirmedSteps = 0;
            copy.Minutes = null;
            copy.Note = "";
            if (copy.PlannedSteps == 0) copy.PlannedSteps = 1;
            if (String.IsNullOrEmpty(copy.Kind)) copy.Kind = "other";
            if (progress) copy.Playback = "interrupted";
            if (String.IsNullOrEmpty(copy.Playback)) copy.Playback = "played";
            copy.Outcome = copy.Playback == "played" ? "pending" : copy.Playback;
            if (copy.StartedUtc > DateTime.MaxValue.Ticks) return Fail("invalid");
            copy.ZoneOffset = old == null ? (int)TimeZoneInfo.Local.GetUtcOffset(new DateTime(copy.StartedUtc, DateTimeKind.Utc)).TotalMinutes : old.ZoneOffset;
            if (!Valid(copy)) return Fail("invalid");
            var next = current.Copy();
            copy.Revision = current.Generation + 1;
            copy.UpdatedUtc = DateTime.UtcNow.Ticks;
            if (index < 0) next.Entries.Add(copy); else next.Entries[index] = copy;
            return Commit(next, checkpoint: progress, notify: !progress || index < 0);
        }

        internal bool Confirm(string id, int revision, string outcome, int? minutes, int steps, string note)
        {
            var row = Find(id);
            if (row == null || row.Revision != revision) return Fail("stale");
            row.Outcome = outcome;
            row.Minutes = minutes;
            row.ConfirmedSteps = steps;
            row.Note = note;
            return Correct(row);
        }

        internal bool Correct(ExerciseEntry edited)
        {
            if (edited == null) return Fail("invalid");
            int index = current.Entries.FindIndex(r => r.Id == edited.Id);
            var previous = index < 0 ? null : current.Entries[index];
            if (previous == null || previous.Revision != edited.Revision) return Fail("stale");
            var row = previous.Copy();
            row.Title = edited.Title;
            row.Kind = edited.Kind;
            row.Note = edited.Note;
            row.Outcome = edited.Outcome;
            row.Minutes = edited.Minutes;
            row.ConfirmedSteps = edited.ConfirmedSteps;
            if (row.Source == "manual")
            {
                row.StartedUtc = row.EndedUtc = edited.StartedUtc;
                row.ZoneOffset = edited.ZoneOffset;
                row.PlannedSteps = edited.PlannedSteps;
            }
            return ApplyReport(row, index);
        }

        internal bool AddManual(ExerciseEntry edited)
        {
            if (edited == null) return Fail("invalid");
            var row = edited.Copy();
            row.Source = "manual";
            row.ClipId = "";
            row.Playback = "none";
            row.EndedUtc = row.StartedUtc;
            row.PlayedMs = row.PlayedSteps = row.SkippedSteps = 0;
            row.Id = Guid.NewGuid().ToString("N");
            if (!ApplyReport(row, -1)) return false;
            edited.Id = row.Id;
            return true;
        }

        bool ApplyReport(ExerciseEntry row, int index)
        {
            row.Edited = true;
            row.InProgress = false;
            if (row.Outcome == "done") row.ConfirmedSteps = row.PlannedSteps;
            if (!Valid(row) || (row.Source == "manual" && (row.StartedUtc > DateTime.UtcNow.Ticks || !row.Practiced
                || String.IsNullOrWhiteSpace(row.Title)))) return Fail("invalid");
            row.Revision = current.Generation + 1;
            row.UpdatedUtc = DateTime.UtcNow.Ticks;
            var next = current.Copy();
            var old = new List<ExerciseEntry>();
            if (index < 0) next.Entries.Add(row);
            else
            {
                old.Add(current.Entries[index]);
                next.Entries[index] = row;
            }
            return Commit(next, old, row);
        }

        internal bool Delete(string id, int revision)
        {
            var row = current.Entries.Find(r => r.Id == id);
            if (row == null || row.Revision != revision) return Fail("stale");
            return Remove(new List<ExerciseEntry> { row });
        }

        internal static bool InGroup(ExerciseEntry row, string group)
        {
            switch (group)
            {
                case "all": return true;
                case "unconfirmed": return row.Outcome == "pending" || row.Outcome == "interrupted";
                case "passive": return row.Outcome == "skipped" || row.Outcome == "watched";
                case "manual": return row.Source == "manual";
                case "practiced": return row.Practiced;
                default: return false;
            }
        }

        internal bool Clear(string group, int generation)
        {
            if (generation != current.Generation) return Fail("stale");
            return Remove(current.Entries.Where(r => InGroup(r, group)).ToList());
        }

        bool Remove(List<ExerciseEntry> rows)
        {
            if (rows.Count == 0) return Fail("empty");
            var next = current.Copy();
            var ids = new HashSet<string>(rows.Select(r => r.Id));
            next.Entries.RemoveAll(r => ids.Contains(r.Id));
            foreach (var id in ids) next.Removed.Add(LocalFiles.Hash(id));
            return Commit(next, rows);
        }

        // 只撤销最近一次人为改动，保留之后新到达的其它课程。删除内容不写入撤销文件。
        internal bool Undo()
        {
            if (!CanUndo) return Fail("empty");
            var next = current.Copy();
            if (imported != null)
            {
                var keys = new HashSet<string>(imported.Select(x => x.Id));
                if (next.Entries.RemoveAll(x => keys.Contains(x.Id) && x.Revision == imported[0].Revision) != imported.Count)
                    return Fail("stale");
            }
            if (reverse != null)
            {
                int index = next.Entries.FindIndex(r => r.Id == reverse.Id && r.Revision == reverse.Revision);
                if (index < 0) return Fail("stale");
                next.Entries.RemoveAt(index);
            }
            foreach (var row in restore)
            {
                var item = row.Copy();
                item.Revision = current.Generation + 1;
                item.UpdatedUtc = DateTime.UtcNow.Ticks;
                next.Entries.Add(item);
                next.Removed.Remove(LocalFiles.Hash(item.Id));
            }
            return Commit(next, null, null, true);
        }

        internal List<int> Hours(DateTime day)
        {
            if (!MarkActivityHours) return new List<int>();
            return current.Entries.Where(r => r.Practiced && r.Day == day.Date).Select(r => r.Start.Hour).Distinct().OrderBy(h => h).ToList();
        }

        internal ExerciseStats Summary(DateTime from, DateTime through)
        {
            var result = new ExerciseStats();
            var days = new HashSet<DateTime>();
            if (through.Date < from.Date) return result;
            foreach (var row in current.Entries)
            {
                if (row.End.Date < from.Date || row.Day > through.Date) continue;
                if (row.Day >= from.Date && row.End.Date <= through.Date) result.PlayedMs += row.PlayedMs;
                else
                {
                    DateTime last = row.End.Date < through.Date ? row.End.Date : through.Date;
                    for (DateTime dt = row.Day > from.Date ? row.Day : from.Date; dt <= last; dt = dt.AddDays(1))
                        result.PlayedMs += row.PlayedOn(dt);
                }
                if (row.Day < from.Date) continue;
                switch (row.Outcome)
                {
                    case "pending": result.Pending++; break;
                    case "interrupted": result.Interrupted++; break;
                    case "skipped": result.Skipped++; break;
                    case "watched": result.Watched++; break;
                    case "partial": result.Partial++; break;
                    case "done": result.Completed++; break;
                }
                if (!row.Practiced) continue;
                days.Add(row.Day);
                if (row.Minutes.HasValue) { result.Minutes += row.Minutes.Value; result.Timed++; }
                if (!result.Kinds.ContainsKey(row.Kind)) result.Kinds[row.Kind] = 0;
                result.Kinds[row.Kind]++;
            }
            result.ActiveDays = days.Count;
            return result;
        }
    }
}
