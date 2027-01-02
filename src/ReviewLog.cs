// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Security;
using System.Text;

namespace Forestime
{
    public sealed class ReviewLog
    {
        public const string AutomaticName = "森时-每日复盘.csv";
        const string OwnerFile = ".forestime-review-owner";
        static readonly string[] Weekdays = { "周日", "周一", "周二", "周三", "周四", "周五", "周六" };
        static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;
        readonly string dataDirectory, preferred, fallback, ownerId;
        DateTime lastDate;
        long lastWork = -1, lastRest = -1;
        int lastTrees = -1;
        // 一次发布目录与错误，界面只读快照，不必等写盘锁。
        internal sealed class ReportStatus
        {
            internal readonly string DirectoryPath, AutomaticPath, Error;
            internal readonly bool UsingFallback;
            internal ReportStatus(string dir,string preferred,string error){
                DirectoryPath=dir; AutomaticPath=Path.Combine(dir,AutomaticName);
                UsingFallback=!SamePath(dir,preferred); Error=error??"";
            }
        }
        readonly object reportGate=new object();
        volatile ReportStatus status;
        internal ReportStatus Status { get { return status; } }
        public string DirectoryPath { get { return status.DirectoryPath; } }
        public string LastError { get { return status.Error; } }
        public string AutomaticPath { get { return status.AutomaticPath; } }
        public bool UsingFallback { get { return status.UsingFallback; } }
        string TempPrefix { get { return ".ft-" + ownerId + "-"; } }

        public ReviewLog(string dataDirectory, string preferredDirectory, string ownerId)
        {
            this.dataDirectory = Path.GetFullPath(dataDirectory);
            this.ownerId = ownerId;
            preferred = Path.GetFullPath(preferredDirectory);
            fallback = Path.Combine(this.dataDirectory, "logs", ownerId);
            status=new ReportStatus(preferred,preferred,null);
        }

        static bool SamePath(string a, string b)
        {
            return String.Equals(Path.GetFullPath(a), Path.GetFullPath(b), StringComparison.OrdinalIgnoreCase);
        }
        internal static bool IsFileError(Exception ex)
        {
            return ex is IOException || ex is UnauthorizedAccessException || ex is SecurityException;
        }
        static bool IsSharingConflict(Exception ex)
        {
            int code = ex.HResult & 0xffff;
            return code == 32 || code == 33;
        }
        bool IsOwned(string directory)
        {
            string marker = Path.Combine(directory, OwnerFile);
            return File.Exists(marker) && String.Equals(File.ReadAllText(marker, Encoding.UTF8).Trim(), ownerId, StringComparison.Ordinal);
        }
        void PrepareDirectory(string directory)
        {
            Directory.CreateDirectory(directory);
            string marker = Path.Combine(directory, OwnerFile);
            if (!File.Exists(marker))
            {
                if (File.Exists(Path.Combine(directory, AutomaticName)))
                    throw new IOException("目录中已有其他来源的同名日志。");
                using (FileStream file = new FileStream(marker, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    byte[] id = Encoding.ASCII.GetBytes(ownerId);
                    file.Write(id, 0, id.Length); file.Flush(true);
                }
            }
            if (!IsOwned(directory)) throw new IOException("日志目录已由其他森时配置使用。");
        }

        static string Seconds(long ticks)
        {
            return ((decimal)ticks / TimeSpan.TicksPerSecond).ToString("0.#######", Invariant);
        }
        internal static string Coverage(WorkStatistics work, DateTime day)
        {
            if (!work.HasRestCoverage(day)) return "未记录";
            DateTimeOffset? start = work.RestTrackingStarted;
            if (!start.HasValue || day < start.Value.Date) return "部分记录";
            if (day == start.Value.Date) return "从 " + start.Value.ToString("HH:mm:ss zzz", Invariant) + " 起";
            return "已启用";
        }

        // 所有自由文本均来自固定枚举。数值用点作小数点，秒数保留计时精度。
        static int WriteRows(TextWriter writer, WorkStatistics work, DateTimeOffset asOf, DateTime? month)
        {
            List<string> headers = new List<string> { "日期", "星期", "工作时长_秒", "休息时长_秒" };
            foreach (string category in WorkStatistics.CategoryNames) headers.Add(category + "_秒");
            headers.Add("种树总数_棵");
            foreach (string species in WorkStatistics.SpeciesNames) headers.Add(species + "_棵");
            headers.Add("休息记录范围"); headers.Add("日状态"); headers.Add("当日统计截至_本地");
            writer.WriteLine(String.Join(",", headers.ToArray()));

            DateTime first = work.FirstReviewDay ?? asOf.Date, last = asOf.Date;
            if (month.HasValue)
            {
                DateTime begin = new DateTime(month.Value.Year, month.Value.Month, 1);
                DateTime end = begin.AddDays(DateTime.DaysInMonth(begin.Year, begin.Month) - 1);
                if (begin > first) first = begin;
                if (end < last) last = end;
            }
            int rows = 0;
            for (DateTime day = first; day <= last; day = day.AddDays(1))
            {
                bool current = day == asOf.Date;
                List<string> values = new List<string> { day.ToString("yyyy-MM-dd", Invariant), Weekdays[(int)day.DayOfWeek],
                    Seconds(work.OnDay(day)), work.HasRestCoverage(day) ? Seconds(work.RestOnDay(day)) : "" };
                for (int i = 0; i < WorkStatistics.CategoryNames.Length; i++) values.Add(Seconds(work.CategoryOnDay(day, i)));
                values.Add(work.TreesOnDay(day).ToString(Invariant));
                for (int i = 0; i < WorkStatistics.SpeciesNames.Length; i++) values.Add(work.SpeciesOnDay(day, i).ToString(Invariant));
                values.Add(Coverage(work, day)); values.Add(current ? "当日快照" : "已过日期");
                values.Add(current ? asOf.ToString("yyyy-MM-dd'T'HH:mm:sszzz", Invariant) : "");
                writer.WriteLine(String.Join(",", values.ToArray()));
                rows++;
                if (day == last) break;
            }
            return rows;
        }

        string TemporaryPath(string directory)
        {
            return Path.Combine(directory, TempPrefix + Guid.NewGuid().ToString("N") + ".tmp");
        }
        int WriteAtomic(string path, bool bom, Func<TextWriter, int> writeRows)
        {
            string temp = TemporaryPath(Path.GetDirectoryName(Path.GetFullPath(path)));
            try
            {
                int rows;
                using (FileStream file = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                using (StreamWriter writer = new StreamWriter(file, new UTF8Encoding(bom)))
                {
                    writer.NewLine = "\r\n";
                    rows = writeRows(writer);
                    writer.Flush(); file.Flush(true);
                }
                if (File.Exists(path)) LocalFiles.Replace(temp, path, null);
                else File.Move(temp, path);
                return rows;
            }
            finally { TryRemoveTemp(temp); }
        }
        static void TryRemoveTemp(string path)
        {
            try { File.Delete(path); }
            catch (Exception ex) { if (!IsFileError(ex)) throw; }
        }

        public int Export(string path, WorkStatistics work, DateTime utcNow, DateTime? month)
        {
            if (!String.Equals(Path.GetExtension(path), ".csv", StringComparison.OrdinalIgnoreCase))
                throw new IOException("请选择 CSV 文件。");
            if (SamePath(path, Path.Combine(preferred, AutomaticName)) || SamePath(path, Path.Combine(fallback, AutomaticName)))
                throw new IOException("这是自动日志的文件名，请为导出副本另选一个名称。");
            return WriteAtomic(path, true, writer => WriteRows(writer, work, work.LocalMoment(utcNow), month));
        }

        public int ExportTasks(string path, TaskNotebook notebook)
        {
            return ExportJsonLines(path, notebook.WriteExport);
        }

        internal void ExportDigest(string path, ReportPeriod period, DigestReport report)
        {
            if (!String.Equals(Path.GetExtension(path), ".md", StringComparison.OrdinalIgnoreCase))
                throw new IOException("请选择 Markdown 文件。");
            WriteAtomic(path, false, writer => {
                writer.WriteLine("# " + period.Label + " 工作" + period.Name);
                if (report.Interim) { writer.WriteLine(); writer.WriteLine("阶段总结，截至 " + report.AsOf + "。"); }
                writer.WriteLine(); writer.WriteLine(report.Text); writer.WriteLine();
                writer.WriteLine(report.Coverage + (report.DeepReview ? " · 深入复盘" : ""));
                if (!report.NumbersOnly && report.Sources != null)
                    for (int i = 0; i < report.Sources.Count; i++)
                        if (report.Sources[i] != null) writer.WriteLine("- [任务" + (i + 1) + "] " + report.Sources[i].Label);
                if (!String.IsNullOrWhiteSpace(report.NextAction)) writer.WriteLine("\n下周试一件事 · " + report.NextAction + (report.ActionTried ? "（已实践）" : ""));
                writer.WriteLine("生成于 " + report.Generated + " · " + (String.IsNullOrEmpty(report.Model) ? "生成模型未记录" : report.Model));
                return 1;
            });
        }
        public int ExportIdeas(string path, IdeaInbox ideas)
        {
            return ExportJsonLines(path, ideas.WriteExport);
        }
        int ExportJsonLines(string path, Func<TextWriter, int> write)
        {
            if (!String.Equals(Path.GetExtension(path), ".jsonl", StringComparison.OrdinalIgnoreCase))
                throw new IOException("请选择 JSONL 文件。");
            return WriteAtomic(path, false, write);
        }

        void SyncDirectory(string directory, WorkStatistics work, DateTimeOffset asOf)
        {
            PrepareDirectory(directory);
            WriteAtomic(Path.Combine(directory, AutomaticName), true, writer => WriteRows(writer, work, asOf, null));
            status=new ReportStatus(directory,preferred,null);
        }
        int categoryGeneration, loggedGeneration;
        internal void CategoriesChanged() { System.Threading.Interlocked.Increment(ref categoryGeneration); }

        internal bool NeedsUpdate { get { return CategoryRevision!=System.Threading.Volatile.Read(ref loggedGeneration); } }
        internal int CategoryRevision { get { return System.Threading.Volatile.Read(ref categoryGeneration); } }

        public bool Sync(WorkStatistics work, DateTime utcNow, bool force)
        {
            return SyncSnapshot(work,utcNow,force,CategoryRevision);
        }

        internal bool SyncSnapshot(WorkStatistics work,DateTime utcNow,bool force,int revision)
        {
            lock(reportGate){
                // 同总工时、同树数时分类仍可能已被更正。过期快照不能覆盖新日志或签收新修订。
                if(revision!=CategoryRevision)return false;
                return WriteReport(work,utcNow,force,revision);
            }
        }

        bool WriteReport(WorkStatistics work,DateTime utcNow,bool force,int currentGeneration)
        {
            DateTimeOffset asOf = work.LocalMoment(utcNow);
            if (!force && currentGeneration == loggedGeneration && String.IsNullOrEmpty(LastError) && lastDate == asOf.Date && lastWork == work.TotalTicks
                && lastRest == work.TotalRestTicks && lastTrees == work.TreeCount && File.Exists(AutomaticPath)) return true;
            try
            {
                try { SyncDirectory(DirectoryPath, work, asOf); }
                catch (Exception ex)
                {
                    if (!IsFileError(ex) || IsSharingConflict(ex) || SamePath(DirectoryPath, fallback)) throw;
                    SyncDirectory(fallback, work, asOf);
                }
                System.Threading.Volatile.Write(ref loggedGeneration,currentGeneration);
                lastDate = asOf.Date; lastWork = work.TotalTicks; lastRest = work.TotalRestTicks; lastTrees = work.TreeCount;
                return currentGeneration==CategoryRevision;
            }
            catch (Exception ex)
            {
                if (!IsFileError(ex)) throw;
                status=new ReportStatus(DirectoryPath,preferred,IsSharingConflict(ex) ? "自动日志被其他程序占用，关闭该 CSV 后将重试。" : "自动日志暂未更新。 " + ex.Message);
                return false;
            }
        }

        IEnumerable<string> ManagedDirectories()
        {
            yield return preferred;
            if (!SamePath(preferred, fallback)) yield return fallback;
        }
        static bool IsOurTemporaryFile(string name, string prefix)
        {
            if (!name.StartsWith(prefix, StringComparison.Ordinal) || !name.EndsWith(".tmp", StringComparison.Ordinal)) return false;
            int length = name.Length - prefix.Length - 4;
            Guid id;
            return length == 32 && Guid.TryParseExact(name.Substring(prefix.Length, length), "N", out id);
        }
        void CollectTemps(string directory, List<string> paths)
        {
            if (!Directory.Exists(directory)) return;
            foreach (string prefix in new[] { TempPrefix, ".forestime-review-" + ownerId + "-" })
                foreach (string file in Directory.GetFiles(directory, prefix + "*.tmp"))
                    if (IsOurTemporaryFile(Path.GetFileName(file), prefix)) paths.Add(file);
        }
        public string ClearTemporaryFiles(string pendingDiary=null)
        {
            int removed = 0, failed = 0;
            List<string> paths = new List<string> { Path.Combine(dataDirectory, "state.json.tmp"), Path.Combine(dataDirectory, StateStore.ReminderBackupTemp) };
            try {
                DataTransfer.RegularPath(dataDirectory);
                CollectTemps(dataDirectory, paths);
                if (Directory.Exists(dataDirectory)) {
                    foreach (string prefix in new[]{"three-lines.json.","mimo-key.dpapi.","deepseek-key.dpapi.","router-text.dpapi.","nutstore-password.dpapi."}) {
                        foreach(string path in Directory.GetFiles(dataDirectory,prefix+"*.tmp")) {
                            string name=Path.GetFileName(path);
                            if(IsOurTemporaryFile(name,prefix)) paths.Add(path);
                        }
                    }
                    foreach(string path in Directory.GetFiles(dataDirectory,"diary-merge-*.json")) {
                        string name=Path.GetFileNameWithoutExtension(path).Substring("diary-merge-".Length);
                        if(CloudData.GuidKey(name) && name!=pendingDiary)paths.Add(path);
                    }
                }
            }
            catch (Exception ex) { if (!IsFileError(ex)) throw; failed++; }
            foreach (string directory in ManagedDirectories())
            {
                try
                {
                    DataTransfer.RegularPath(Path.Combine(directory,OwnerFile));
                    if (!IsOwned(directory)) continue;
                    CollectTemps(directory, paths);
                }
                catch (Exception ex) { if (!IsFileError(ex)) throw; failed++; }
            }
            foreach (string path in paths)
            {
                try
                {
                    DataTransfer.RegularPath(path);
                    if (!File.Exists(path)) continue;
                    File.Delete(path); removed++;
                }
                catch (Exception ex) { if (!IsFileError(ex)) throw; failed++; }
            }
            string message = removed == 0 ? "未发现可清理的临时文件。" : "已清理 " + removed + " 个临时文件。";
            if (failed > 0) message += "有 " + failed + " 项未能访问，可稍后重试。";
            return message;
        }

        void Park(string path, List<KeyValuePair<string, string>> parked)
        {
            string temp = TemporaryPath(Path.GetDirectoryName(path));
            File.Move(path, temp);
            parked.Add(new KeyValuePair<string, string>(path, temp));
        }

        // 先暂存属于本配置的自动报表，再提交空历史。若归档或状态写入失败，原报表回到原位。
        public bool ResetHistory(StateStore store, SavedState state, WorkStatistics work, DateTime utcNow, out string message, bool keepPrivateDiary=false)
        {
            store.WaitForSave();
            if (store.WriteBlocked) { message=store.LastError; return false; }
            List<KeyValuePair<string, string>> parked = new List<KeyValuePair<string, string>>();
            WorkRecords empty = work.EmptyHistory(utcNow);
            WorkRecords oldWork = state.Work;
            TreeMemoryPin oldPin = state.TreePin;
            string oldRound = state.TreeRoundSession;
            string oldStep=state.ReturnStep,oldStepOwner=state.ReturnStepOwner;
            List<ReminderRecord> oldHistory = state.History;
            List<TaskEntry> oldTasks = state.Notebook.Entries;
            string oldPlan = state.Notebook.DraftPlan;
            string oldDraftName = state.DraftTaskName;
            NextWorkDraft oldNext = state.NextWork;
            string oldInherited = state.LastInheritedWork;
            IdeaInbox oldIdeas = state.Ideas;
            var oldReports = state.Digests.Reports;
            var oldOccurrences=state.Reminders.Occurrences;
            try
            {
                foreach (string directory in ManagedDirectories())
                {
                    string path = Path.Combine(directory, AutomaticName);
                    if (!File.Exists(path) || !IsOwned(directory)) continue;
                    Park(path, parked);
                }
                foreach (string name in new[] { "state.json.bak", StateStore.ReminderBackupTemp, "three-lines.json" })
                {
                    if(keepPrivateDiary && name=="three-lines.json")continue;
                    string backup = Path.Combine(dataDirectory, name);
                    if (File.Exists(backup)) Park(backup, parked);
                }
                state.Work = empty; state.History = new List<ReminderRecord>();
                state.TreePin = null; state.TreeRoundSession = null;
                state.ReturnStep = state.ReturnStepOwner = null;
                state.Notebook.Entries = new List<TaskEntry>(); state.Notebook.DraftPlan = "";
                state.DraftTaskName = null;
                state.NextWork = null;
                state.LastInheritedWork = null;
                state.Ideas = new IdeaInbox();
                state.Digests.Reports = new Dictionary<string, DigestReport>();
                if(keepPrivateDiary)foreach(var pair in oldReports)if(pair.Value.UsesDiary)state.Digests.Reports[pair.Key]=pair.Value;
                state.Reminders.Occurrences=new Dictionary<string,ReminderOccurrence>();
                foreach(var pair in oldOccurrences)if(!pair.Value.Done)state.Reminders.Occurrences[pair.Key]=pair.Value;
                if (!store.SaveReset(state)) throw new IOException("无法写入计时数据，请确认数据目录可以写入。");
            }
            catch (Exception ex)
            {
                state.Work = oldWork; state.History = oldHistory;
                state.TreePin = oldPin; state.TreeRoundSession = oldRound;
                state.ReturnStep=oldStep;state.ReturnStepOwner=oldStepOwner;
                state.Notebook.Entries = oldTasks; state.Notebook.DraftPlan = oldPlan;
                state.DraftTaskName = oldDraftName;
                state.NextWork = oldNext;
                state.LastInheritedWork = oldInherited;
                state.Ideas = oldIdeas;
                state.Digests.Reports = oldReports;
                state.Reminders.Occurrences=oldOccurrences;
                if (!IsFileError(ex)) throw;
                message = "未重置历史。请关闭占用日志的程序或检查目录权限。 " + ex.Message;
                foreach (var pair in parked)
                {
                    try { File.Move(pair.Value, pair.Key); }
                    catch (Exception rollback)
                    {
                        if (!IsFileError(rollback)) throw;
                        status=new ReportStatus(DirectoryPath,preferred,"部分自动文件尚待恢复。"); message += " " + LastError;
                    }
                }
                return false;
            }
            work.AcceptEmptyHistory(empty, utcNow);
            foreach (var pair in parked) TryRemoveTemp(pair.Value);
            bool written = Sync(work, utcNow, true);
            message = written ? "历史数据已重置，自动日志已从此刻重新记录。" : "历史数据已重置。 " + LastError;
            return true;
        }
    }
}
