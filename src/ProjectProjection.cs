// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;

namespace Forestime
{
    public sealed class TreeProjectShare
    {
        public string ProjectKey;
        public long Ticks;
        public int Milliseconds;
        public bool IsSubMillisecond { get { return Ticks > 0 && Milliseconds == 0; } }
    }

    public sealed class TreeAttribution
    {
        public const int FlagMultiProject = 1;
        public const int FlagIncomplete = 2;
        public const int FlagConflict = 4;

        public int TreeIndex;
        public string Day;
        public int Species;
        public int Category;
        public long PlantedUtc;
        public string CompletingTaskId;
        public List<TreeProjectShare> Shares = new List<TreeProjectShare>();
        public int Flags;
        public bool PlantedAtMidnightFromPrevDay;
        public List<string> ContributingSpanIds = new List<string>();
        public List<string> ContributingTaskIds = new List<string>();

        public bool IsCoCultivated { get { return (Flags & FlagMultiProject) != 0; } }
        public bool IsIncomplete { get { return (Flags & FlagIncomplete) != 0; } }
        public bool HasProjectConflict { get { return (Flags & FlagConflict) != 0; } }
    }

    public sealed class ProjectOverlapConflict
    {
        public string Key;
        public WorkSpan First;
        public WorkSpan Second;
        public string FirstProjectId;
        public string SecondProjectId;
        public long OverlapStartTicks;
        public long OverlapEndTicks;
    }

    public sealed class ProjectSummary
    {
        public string ProjectKey;
        public long WorkTicks;
        public long[] CategoryTicks = new long[WorkStatistics.CategoryNames.Length];
        public int ActiveDays;
        public int ParticipatedTrees;
        public int CoCultivatedTrees;
    }

    public sealed class SampleWorkRow
    {
        public string Day;
        public string ProjectKey;
        public long Seconds;
        public int Species;
        public int Category;
    }

    public sealed class ProjectionResult
    {
        public List<TreeAttribution> Trees = new List<TreeAttribution>();
        public Dictionary<string, Dictionary<string, long>> DayWorkTicks = new Dictionary<string, Dictionary<string, long>>(StringComparer.Ordinal);
        public Dictionary<string, Dictionary<string, long[]>> DayCategoryTicks = new Dictionary<string, Dictionary<string, long[]>>(StringComparer.Ordinal);
        public Dictionary<string, long> TotalWorkTicksByProject = new Dictionary<string, long>(StringComparer.Ordinal);
        public Dictionary<string, long> CarryTicksByProject = new Dictionary<string, long>(StringComparer.Ordinal);
        public long GlobalTotalTicks;
        public long GlobalCarryTicks;
        public List<ProjectOverlapConflict> ProjectConflicts = new List<ProjectOverlapConflict>();
        public List<string> MidnightCarryDays = new List<string>();
        public bool HasBaselineMismatch;
        public string BaselineDiagnostic = "";
        public bool ConservesTicks;

        public ProjectSummary Summarize(string projectKey, string fromDayInclusive = null, string toDayInclusive = null)
        {
            string key = projectKey ?? ProjectProjection.UncategorizedKey;
            var summary = new ProjectSummary { ProjectKey = key };
            var activeDaySet = new HashSet<string>(StringComparer.Ordinal);

            foreach (var dayPair in DayWorkTicks)
            {
                string day = dayPair.Key;
                if (!InRange(day, fromDayInclusive, toDayInclusive)) continue;
                long ticks;
                if (dayPair.Value.TryGetValue(key, out ticks) && ticks > 0)
                {
                    summary.WorkTicks += ticks;
                    activeDaySet.Add(day);
                }
                Dictionary<string, long[]> byProj;
                long[] cats;
                if (DayCategoryTicks.TryGetValue(day, out byProj) && byProj.TryGetValue(key, out cats))
                {
                    for (int c = 0; c < summary.CategoryTicks.Length && c < cats.Length; c++)
                        summary.CategoryTicks[c] += cats[c];
                }
            }

            foreach (var tree in Trees)
            {
                if (!InRange(tree.Day, fromDayInclusive, toDayInclusive)) continue;
                bool participated = false;
                for (int i = 0; i < tree.Shares.Count; i++)
                {
                    if (tree.Shares[i].Ticks > 0 && String.Equals(tree.Shares[i].ProjectKey, key, StringComparison.Ordinal))
                    {
                        participated = true;
                        break;
                    }
                }
                if (!participated) continue;
                summary.ParticipatedTrees++;
                if (tree.IsCoCultivated && ProjectProjection.IsKnownProjectKey(key))
                    summary.CoCultivatedTrees++;
            }

            summary.ActiveDays = activeDaySet.Count;
            return summary;
        }

        static bool InRange(string day, string fromDay, string toDay)
        {
            if (String.IsNullOrEmpty(day)) return false;
            if (!String.IsNullOrEmpty(fromDay) && String.CompareOrdinal(day, fromDay) < 0) return false;
            if (!String.IsNullOrEmpty(toDay) && String.CompareOrdinal(day, toDay) > 0) return false;
            return true;
        }

        // 显式导出 CSV（仅用户主动触发），写清时区、筛选范围、有效工时与未定位/未知时间。
        public string ExportCsv(ProjectBook book, string projectKey, string fromDayInclusive, string toDayInclusive, TimeZoneInfo zone)
        {
            var tz = zone ?? TimeZoneInfo.Local;
            string label = ProjectProjection.DisplayLabel(book, projectKey);
            var summary = Summarize(projectKey, fromDayInclusive, toDayInclusive);
            var sb = new StringBuilder();
            sb.AppendLine("# Forestime Project Export");
            sb.AppendLine("# Project," + CsvEscape(label));
            sb.AppendLine("# Range," + (fromDayInclusive ?? "ALL") + ".." + (toDayInclusive ?? "ALL"));
            sb.AppendLine("# TimeZone," + CsvEscape(tz.Id));
            sb.AppendLine("# TotalSeconds," + (summary.WorkTicks / TimeSpan.TicksPerSecond).ToString(CultureInfo.InvariantCulture));
            sb.AppendLine("# ParticipatedTrees," + summary.ParticipatedTrees.ToString(CultureInfo.InvariantCulture));
            sb.AppendLine("# CoCultivatedTrees," + summary.CoCultivatedTrees.ToString(CultureInfo.InvariantCulture));
            if (HasBaselineMismatch) sb.AppendLine("# Diagnostic," + CsvEscape(BaselineDiagnostic));
            sb.AppendLine("Date,Project,WorkSeconds,ParticipatedTrees,CoCultivatedTrees");

            var allDays = new SortedSet<string>(StringComparer.Ordinal);
            foreach (string d in DayWorkTicks.Keys) if (InRange(d, fromDayInclusive, toDayInclusive)) allDays.Add(d);
            foreach (var t in Trees) if (InRange(t.Day, fromDayInclusive, toDayInclusive)) allDays.Add(t.Day);

            foreach (string day in allDays)
            {
                long dayTicks = 0;
                Dictionary<string, long> map;
                if (DayWorkTicks.TryGetValue(day, out map)) map.TryGetValue(projectKey ?? "", out dayTicks);
                int pTrees = 0, coTrees = 0;
                foreach (var t in Trees)
                {
                    if (t.Day != day) continue;
                    bool has = t.Shares.Any(s => s.Ticks > 0 && String.Equals(s.ProjectKey, projectKey ?? "", StringComparison.Ordinal));
                    if (!has) continue;
                    pTrees++;
                    if (t.IsCoCultivated && ProjectProjection.IsKnownProjectKey(projectKey)) coTrees++;
                }
                if (dayTicks <= 0 && pTrees == 0) continue;
                sb.Append(day).Append(',')
                  .Append(CsvEscape(label)).Append(',')
                  .Append((dayTicks / TimeSpan.TicksPerSecond).ToString(CultureInfo.InvariantCulture)).Append(',')
                  .Append(pTrees.ToString(CultureInfo.InvariantCulture)).Append(',')
                  .Append(coTrees.ToString(CultureInfo.InvariantCulture)).AppendLine();
            }
            return sb.ToString();
        }

        public string ExportMarkdown(ProjectBook book, string projectKey, string fromDayInclusive, string toDayInclusive, TimeZoneInfo zone)
        {
            var tz = zone ?? TimeZoneInfo.Local;
            string label = ProjectProjection.DisplayLabel(book, projectKey);
            var summary = Summarize(projectKey, fromDayInclusive, toDayInclusive);
            var sb = new StringBuilder();
            sb.AppendLine("# 项目统计导出 · " + label);
            sb.AppendLine("- 时区：" + tz.Id);
            sb.AppendLine("- 范围：" + (fromDayInclusive ?? "全部") + " 至 " + (toDayInclusive ?? "全部"));
            sb.AppendLine("- 有效工时：" + FormatMinutesSeconds(summary.WorkTicks));
            sb.AppendLine("- 活跃天数：" + summary.ActiveDays + " 天");
            sb.AppendLine("- 参与树木：" + summary.ParticipatedTrees + " 棵（其中共同培育 " + summary.CoCultivatedTrees + " 棵）");
            if (HasBaselineMismatch) sb.AppendLine("- 历史基线说明：" + BaselineDiagnostic);
            sb.AppendLine();
            sb.AppendLine("| 日期 | 有效工时 | 参与树木 |");
            sb.AppendLine("|---|---:|---:|");
            var allDays = new SortedSet<string>(StringComparer.Ordinal);
            foreach (string d in DayWorkTicks.Keys) if (InRange(d, fromDayInclusive, toDayInclusive)) allDays.Add(d);
            foreach (var t in Trees) if (InRange(t.Day, fromDayInclusive, toDayInclusive)) allDays.Add(t.Day);
            foreach (string day in allDays)
            {
                long dayTicks = 0;
                Dictionary<string, long> map;
                if (DayWorkTicks.TryGetValue(day, out map)) map.TryGetValue(projectKey ?? "", out dayTicks);
                int pTrees = Trees.Count(t => t.Day == day && t.Shares.Any(s => s.Ticks > 0 && String.Equals(s.ProjectKey, projectKey ?? "", StringComparison.Ordinal)));
                if (dayTicks <= 0 && pTrees == 0) continue;
                sb.AppendLine("| " + day + " | " + FormatMinutesSeconds(dayTicks) + " | " + pTrees + " |");
            }
            return sb.ToString();
        }

        static string CsvEscape(string s)
        {
            if (s == null) return "";
            if (s.IndexOfAny(new[] { ',', '"', '\r', '\n' }) < 0) return s;
            return "\"" + s.Replace("\"", "\"\"") + "\"";
        }

        static string FormatMinutesSeconds(long ticks)
        {
            long sec = ticks / TimeSpan.TicksPerSecond;
            long min = sec / 60;
            long rem = sec % 60;
            return rem == 0 ? min + " 分钟" : min + " 分 " + rem + " 秒";
        }

        // 只读项目沙盘投影入口：绝不修改原树数与工时。
        public SandtableProjection BuildSandtableProjection(
            ProjectBook book,
            string projectKey = null,
            string asOfDay = null,
            string requestedGrain = "auto",
            string drillMonth = null)
        {
            return ProjectProjection.BuildSandtableProjection(this, book, projectKey, asOfDay, requestedGrain, drillMonth);
        }
    }

    public sealed class SandtableTreeEntry
    {
        public int TreeIndex;
        public string Day;
        public int Species;
        public int Category;
        public bool CoCultivated;
        public bool Incomplete;
        public List<string> ProjectKeys = new List<string>();
        public string PrimaryProjectKey = "";
    }

    public sealed class SandtableDayEntry
    {
        public string Day;
        public int TreeCount;
        public long WorkTicks;
        public int WorkSeconds;
        public bool ZeroTreeDay;
        public int FirstTreeIndex = -1;
    }

    public sealed class SandtableZeroTreeDay
    {
        public string Day;
        public long WorkTicks;
        public int WorkSeconds;
        public int WorkMinutes;
        public string Label = "";
    }

    public sealed class SandtableBucket
    {
        public string Key;
        public string Label;
        public string FromDay;
        public string ToDay;
        public string Grain; // "week" | "month"
        public int TreeCount;
        public int ParticipatedTrees;
        public int CoCultivatedTrees;
        public long WorkTicks;
        public int WorkSeconds;
        public bool HasZeroTreeWorkDay;
        public string ParticipatedLabel = "";
        public List<SandtableTreeEntry> Trees = new List<SandtableTreeEntry>();
        public List<SandtableDayEntry> Days = new List<SandtableDayEntry>();
    }

    public sealed class SandtableProjection
    {
        public string ProjectKey; // null = 全部项目
        public string ProjectName = "全部项目";
        public string AsOfDay = "";
        public string Grain = "week"; // "week" | "month"
        public int TotalWeeks;
        public string DrillMonth = "";
        public int TotalTrees;
        public int ParticipatedTrees;
        public int CoCultivatedTrees;
        public long TotalWorkTicks;
        public int TotalWorkSeconds;
        public long CarryTicks;
        public int CarrySeconds;
        public string CurrentWeekKey = "";
        public int CurrentWeekParticipated;
        public string CurrentWeekLabel = "本周参与 0 棵";
        public List<SandtableBucket> Buckets = new List<SandtableBucket>();
        public List<SandtableZeroTreeDay> ZeroTreeDays = new List<SandtableZeroTreeDay>();
        public bool HasAnonymousOrLegacy;
        public bool BaselineMismatch;
    }

    // 严格位于 WorkTimeline 下游的只读投影引擎：以 .NET ticks 守恒计算项目工时与树贡献，绝不改原账目。
    public static class ProjectProjection
    {
        public const string UncategorizedKey = "";
        public const string UnknownKey = "?";

        public static bool IsKnownProjectKey(string key)
        {
            return !String.IsNullOrEmpty(key) && !String.Equals(key, UnknownKey, StringComparison.Ordinal);
        }

        public static string DisplayLabel(ProjectBook book, string projectKey)
        {
            if (String.IsNullOrEmpty(projectKey)) return "未归类";
            if (String.Equals(projectKey, UnknownKey, StringComparison.Ordinal)) return "历史信息不足";
            ProjectItem item = book == null ? null : book.Find(projectKey);
            return item != null ? item.Name : "来源待核对";
        }

        // 确定性树龄阶段：纯本地日历日序差，绝不除以 86400000 毫秒（免疫夏令时 23/25h 与闰日）。
        // -2 = 日期非法/未知（退回经典成年树），-1 = 未来树，0 = 初植(0日)，1 = 抽枝(1-6日)，2 = 展冠(7-29日)，3 = 成荫(>=30日)。
        public static int TreeStage(string plantedDay, string asOfDay)
        {
            DateTime planted, asOf;
            if (!DateTime.TryParseExact(plantedDay, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out planted) ||
                !DateTime.TryParseExact(asOfDay, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out asOf))
                return -2;
            int diff = (asOf.Date - planted.Date).Days;
            if (diff < 0) return -1;
            if (diff == 0) return 0;
            if (diff < 7) return 1;
            if (diff < 30) return 2;
            return 3;
        }

        // 最大余数法（largest-remainder）按合计取整并分配尾差：
        // 完整树精确等于 1500000 ms，正贡献但 < 1ms 的条目保留 0 ms（调用方仍以 Ticks > 0 判定参与）。
        public static int[] RoundSharesToMs(IList<long> ticks, long? exactTotalTicks = null)
        {
            int n = ticks == null ? 0 : ticks.Count;
            var result = new int[n];
            if (n == 0) return result;
            long sumTicks = 0;
            for (int i = 0; i < n; i++) sumTicks += Math.Max(0L, ticks[i]);
            long targetTicks = exactTotalTicks.HasValue ? exactTotalTicks.Value : sumTicks;
            long targetMs = (long)Math.Round(targetTicks / (double)TimeSpan.TicksPerMillisecond, MidpointRounding.AwayFromZero);

            var floors = new long[n];
            var remainders = new double[n];
            long floorSum = 0;
            for (int i = 0; i < n; i++)
            {
                double exact = Math.Max(0L, ticks[i]) / (double)TimeSpan.TicksPerMillisecond;
                floors[i] = (long)Math.Floor(exact);
                remainders[i] = exact - floors[i];
                floorSum += floors[i];
            }

            long diff = targetMs - floorSum;
            if (diff > 0)
            {
                var order = Enumerable.Range(0, n)
                    .OrderByDescending(i => remainders[i])
                    .ThenByDescending(i => ticks[i])
                    .ThenBy(i => i)
                    .ToArray();
                for (int k = 0; k < diff && k < order.Length; k++)
                    floors[order[k]]++;
            }
            else if (diff < 0)
            {
                var order = Enumerable.Range(0, n)
                    .Where(i => floors[i] > 0)
                    .OrderBy(i => remainders[i])
                    .ThenBy(i => ticks[i])
                    .ThenByDescending(i => i)
                    .ToArray();
                long need = -diff;
                for (int k = 0; k < need && k < order.Length; k++)
                    floors[order[k]]--;
            }

            for (int i = 0; i < n; i++)
                result[i] = (int)Math.Min(Int32.MaxValue, Math.Max(0L, floors[i]));
            return result;
        }

        public static ProjectionResult Compute(WorkRecords records, ProjectBook book, TimeZoneInfo zone = null)
        {
            var result = new ProjectionResult();
            if (records == null)
            {
                result.ConservesTicks = true;
                return result;
            }
            var timeline = records.Timeline ?? WorkTimeline.From(records);
            var originalTrees = records.Trees ?? new List<PlantedTree>();

            long globalTicks = 0;
            int treeCursor = 0;
            var carry = new Dictionary<string, long>(StringComparer.Ordinal);
            var carryOrder = new List<string>();
            var carrySpans = new HashSet<string>(StringComparer.Ordinal);
            var carryTasks = new HashSet<string>(StringComparer.Ordinal);
            bool carryConflict = false;
            var midnightSet = new HashSet<string>(StringComparer.Ordinal);

            // 1. 消费 Legacy 历史日（严格与 WorkTimeline.Render 同序）
            foreach (var item in timeline.Legacy.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                string day = item.Key;
                LegacyWorkDay legacy = item.Value;
                if (legacy == null) continue;
                long[] materializedWork;
                List<PlantedTree> materializedTrees;
                legacy.Materialize(out materializedWork, out materializedTrees);
                long dayTotal = 0;
                for (int c = 0; c < materializedWork.Length; c++) dayTotal += Math.Max(0L, materializedWork[c]);
                int dayTreeCount = materializedTrees.Count;

                bool aligned = treeCursor + dayTreeCount <= originalTrees.Count;
                if (aligned)
                {
                    for (int k = 0; k < dayTreeCount; k++)
                    {
                        if (originalTrees[treeCursor + k] == null || materializedTrees[k] == null ||
                            originalTrees[treeCursor + k].Day != materializedTrees[k].Day)
                        {
                            aligned = false;
                            break;
                        }
                    }
                }
                long expectedTreesFromTicks = (globalTicks + dayTotal) / WorkStatistics.TreeTicks - (globalTicks / WorkStatistics.TreeTicks);
                bool countAligned = aligned && expectedTreesFromTicks == dayTreeCount;

                if (legacy.Tasks != null && legacy.ValidTasks() && legacy.Tasks.Count > 0)
                {
                    // 先按可信旧任务记每日项目工时
                    foreach (var pair in legacy.Tasks)
                    {
                        var task = pair.Value;
                        int cat = task.ReviewCategory ?? task.OriginalCategory;
                        string rawPid = book == null ? "" : book.ProjectIdForLegacyTask(pair.Key);
                        string pKey = book == null ? UncategorizedKey : book.ResolveProjectionKey(rawPid);
                        AddDayWork(result, day, pKey, cat, task.Ticks);
                    }

                    bool allTimed = legacy.Tasks.Values.All(t => t.Start > 0 && t.End > t.Start);
                    bool singleTaskClean = legacy.Tasks.Count == 1;
                    if (countAligned && (allTimed || singleTaskClean))
                    {
                        var orderedTasks = allTimed
                            ? legacy.Tasks.OrderBy(p => p.Value.Start).ThenBy(p => p.Key, StringComparer.Ordinal).ToList()
                            : legacy.Tasks.ToList();
                        foreach (var pair in orderedTasks)
                        {
                            string rawPid = book == null ? "" : book.ProjectIdForLegacyTask(pair.Key);
                            string pKey = book == null ? UncategorizedKey : book.ResolveProjectionKey(rawPid);
                            ConsumeWorkChunk(
                                result, originalTrees, ref treeCursor, ref globalTicks,
                                carry, carryOrder, carrySpans, carryTasks, ref carryConflict,
                                midnightSet, day, day, pair.Value.Ticks, pKey, null, pair.Key, false);
                        }
                    }
                    else
                    {
                        // 缺少精确顺序或基线不对齐：不臆测顺序，按历史信息不足标记受影响旧树。
                        if (!countAligned)
                        {
                            result.HasBaselineMismatch = true;
                            result.BaselineDiagnostic = "旧日汇总 " + day + " 与现存树木数量或日期不对齐，已停止对该段做树归属推测。";
                        }
                        EmitUnknownLegacyTrees(result, originalTrees, materializedTrees, ref treeCursor, dayTreeCount);
                        globalTicks += dayTotal;
                        ResetCarryToUnknown(carry, carryOrder, carrySpans, carryTasks, ref carryConflict, globalTicks % WorkStatistics.TreeTicks);
                    }
                }
                else
                {
                    if (dayTotal > 0)
                    {
                        for (int c = 0; c < materializedWork.Length; c++)
                            if (materializedWork[c] > 0) AddDayWork(result, day, UnknownKey, c, materializedWork[c]);
                    }
                    if (countAligned)
                    {
                        ConsumeWorkChunk(
                            result, originalTrees, ref treeCursor, ref globalTicks,
                            carry, carryOrder, carrySpans, carryTasks, ref carryConflict,
                            midnightSet, day, day, dayTotal, UnknownKey, null, null, false);
                    }
                    else
                    {
                        if (dayTreeCount > 0 || expectedTreesFromTicks > 0)
                        {
                            result.HasBaselineMismatch = true;
                            result.BaselineDiagnostic = "旧日汇总 " + day + " 与现存树木基线不一致，保留总量且不硬配树木归属。";
                        }
                        EmitUnknownLegacyTrees(result, originalTrees, materializedTrees, ref treeCursor, dayTreeCount);
                        globalTicks += dayTotal;
                        ResetCarryToUnknown(carry, carryOrder, carrySpans, carryTasks, ref carryConflict, globalTicks % WorkStatistics.TreeTicks);
                    }
                }
            }

            // 2. 消费精确 WorkSpan（严格沿用 WorkTimeline.ResolveIntervals 胜出区间 + 检测同类不同项目重叠）
            var catConflicts = new Dictionary<string, WorkOverlap>(StringComparer.Ordinal);
            var detailed = timeline.ResolveIntervalsDetailed(timeline.Spans.Values, catConflicts);
            var recordedProjectConflicts = new Dictionary<string, ProjectOverlapConflict>(StringComparer.Ordinal);

            foreach (var item in detailed)
            {
                var chosen = item.Span;
                if (chosen == null || chosen.Category < 0) continue; // 跳过休息
                long ticks = item.End - item.Start;
                if (ticks <= 0) continue;

                // 决定本项目归属片段（默认原胜出片段；若存在同类不同项目重叠且用户设置了项目专用覆盖，仅改项目归属！）
                WorkSpan projectSpan = chosen;
                bool intervalConflict = false;
                string chosenRawPid = book == null ? "" : book.ProjectIdForSpan(chosen);

                if (item.ConcurrentWorkSpans != null && item.ConcurrentWorkSpans.Count > 1)
                {
                    for (int i = 0; i < item.ConcurrentWorkSpans.Count; i++)
                    {
                        WorkSpan other = item.ConcurrentWorkSpans[i];
                        if (other == null || other.Category < 0 || String.Equals(other.Id, chosen.Id, StringComparison.Ordinal))
                            continue;
                        string otherRawPid = book == null ? "" : book.ProjectIdForSpan(other);
                        if (String.Equals(chosenRawPid, otherRawPid, StringComparison.Ordinal))
                            continue;

                        if (other.Category == chosen.Category)
                        {
                            string ovKey = String.CompareOrdinal(chosen.Id, other.Id) < 0
                                ? chosen.Id + "." + other.Id
                                : other.Id + "." + chosen.Id;
                            string pickedId = null;
                            bool resolved = book != null && book.OverlapChoices != null &&
                                book.OverlapChoices.TryGetValue(ovKey, out pickedId) &&
                                (String.Equals(pickedId, chosen.Id, StringComparison.Ordinal) ||
                                 String.Equals(pickedId, other.Id, StringComparison.Ordinal));
                            if (resolved)
                            {
                                if (String.Equals(pickedId, other.Id, StringComparison.Ordinal))
                                {
                                    projectSpan = other;
                                    chosenRawPid = otherRawPid;
                                }
                            }
                            else
                            {
                                intervalConflict = true;
                                if (!recordedProjectConflicts.ContainsKey(ovKey))
                                {
                                    recordedProjectConflicts[ovKey] = new ProjectOverlapConflict
                                    {
                                        Key = ovKey,
                                        First = chosen,
                                        Second = other,
                                        FirstProjectId = chosenRawPid,
                                        SecondProjectId = otherRawPid,
                                        OverlapStartTicks = item.Start,
                                        OverlapEndTicks = item.End
                                    };
                                }
                                else
                                {
                                    var existing = recordedProjectConflicts[ovKey];
                                    existing.OverlapStartTicks = Math.Min(existing.OverlapStartTicks, item.Start);
                                    existing.OverlapEndTicks = Math.Max(existing.OverlapEndTicks, item.End);
                                }
                            }
                        }
                        else
                        {
                            // 不同类别并发：若存在尚未裁决的类别冲突也标待核对
                            string ovKey = String.CompareOrdinal(chosen.Id, other.Id) < 0
                                ? chosen.Id + "." + other.Id
                                : other.Id + "." + chosen.Id;
                            if (catConflicts.ContainsKey(ovKey))
                                intervalConflict = true;
                        }
                    }
                }

                string projKey = book == null ? UncategorizedKey : book.ResolveProjectionKey(chosenRawPid);
                AddDayWork(result, chosen.Day, projKey, chosen.Category, ticks);

                long startOffset = item.Start;
                long left = ticks;
                long consumed = 0;
                while (left > 0)
                {
                    long carrySum = SumDictionary(carry);
                    long need = WorkStatistics.TreeTicks - carrySum;
                    long chunk = Math.Min(left, need);
                    AddCarry(carry, carryOrder, projKey, chunk);
                    if (!String.IsNullOrEmpty(projectSpan.Id)) carrySpans.Add(projectSpan.Id);
                    if (!String.IsNullOrEmpty(projectSpan.TaskId)) carryTasks.Add(projectSpan.TaskId);
                    if (intervalConflict) carryConflict = true;

                    left -= chunk;
                    consumed += chunk;
                    globalTicks += chunk;
                    carrySum += chunk;

                    if (carrySum == WorkStatistics.TreeTicks)
                    {
                        long plantedUtc = startOffset + consumed;
                        string plantedDay = (plantedUtc == chosen.End) ? chosen.EndDay : chosen.Day;
                        bool midnightFromPrev = !String.Equals(plantedDay, chosen.Day, StringComparison.Ordinal);
                        if (midnightFromPrev) midnightSet.Add(chosen.Day);

                        PlantedTree orig = treeCursor < originalTrees.Count ? originalTrees[treeCursor] : null;
                        if (orig == null || !String.Equals(orig.Day, plantedDay, StringComparison.Ordinal))
                        {
                            result.HasBaselineMismatch = true;
                            result.BaselineDiagnostic = "精确区间成树与原树列表在索引 " + treeCursor + " 处不一致。";
                        }

                        var attr = BuildTreeAttribution(
                            treeCursor, orig, plantedDay, chosen.Species, chosen.Category, plantedUtc, chosen.TaskId,
                            carry, carryOrder, carryConflict, midnightFromPrev, carrySpans, carryTasks);
                        result.Trees.Add(attr);
                        treeCursor++;
                        carry.Clear();
                        carryOrder.Clear();
                        carrySpans.Clear();
                        carryTasks.Clear();
                        carryConflict = false;
                    }
                }
            }

            // 如果原树列表还有未消费的残留树（异常基线），按未知补齐索引对齐，绝不修改原树。
            if (treeCursor < originalTrees.Count)
            {
                result.HasBaselineMismatch = true;
                if (String.IsNullOrEmpty(result.BaselineDiagnostic))
                    result.BaselineDiagnostic = "原树总数超出时间线可核对树数，剩余树标记为贡献未知。";
                while (treeCursor < originalTrees.Count)
                {
                    PlantedTree orig = originalTrees[treeCursor];
                    result.Trees.Add(BuildUnknownTree(treeCursor, orig));
                    treeCursor++;
                }
            }

            result.ProjectConflicts.AddRange(recordedProjectConflicts.Values.OrderBy(c => c.OverlapStartTicks).ThenBy(c => c.Key, StringComparer.Ordinal));
            result.MidnightCarryDays.AddRange(midnightSet.OrderBy(d => d, StringComparer.Ordinal));
            result.GlobalTotalTicks = globalTicks;
            result.GlobalCarryTicks = SumDictionary(carry);
            foreach (var kv in carry)
                if (kv.Value > 0) result.CarryTicksByProject[kv.Key] = kv.Value;

            // 原始 ticks 守恒校验（02 §3.6）
            long sumProj = 0;
            foreach (var kv in result.TotalWorkTicksByProject) sumProj += kv.Value;
            bool treesConserve = true;
            for (int i = 0; i < result.Trees.Count; i++)
            {
                long shareSum = 0;
                for (int j = 0; j < result.Trees[i].Shares.Count; j++) shareSum += result.Trees[i].Shares[j].Ticks;
                if (shareSum != WorkStatistics.TreeTicks) { treesConserve = false; break; }
            }
            bool totalMatches = result.HasBaselineMismatch ||
                ((long)result.Trees.Count * WorkStatistics.TreeTicks + result.GlobalCarryTicks == result.GlobalTotalTicks);
            result.ConservesTicks = (sumProj == result.GlobalTotalTicks) && treesConserve && totalMatches &&
                (SumDictionary(result.CarryTicksByProject) == result.GlobalCarryTicks);

            return result;
        }

        // 供示例与单元测试直接从工作行计算（完全复用同一 ticks 守恒逻辑）。
        public static ProjectionResult ComputeFromSampleWork(IList<SampleWorkRow> rows)
        {
            var result = new ProjectionResult();
            if (rows == null)
            {
                result.ConservesTicks = true;
                return result;
            }
            long globalTicks = 0;
            int treeCursor = 0;
            var carry = new Dictionary<string, long>(StringComparer.Ordinal);
            var carryOrder = new List<string>();
            var emptySet = new HashSet<string>(StringComparer.Ordinal);
            foreach (var row in rows)
            {
                if (row == null || row.Species < 0 || row.Seconds <= 0) continue;
                long ticks = row.Seconds * TimeSpan.TicksPerSecond;
                string key = row.ProjectKey ?? UncategorizedKey;
                int cat = row.Category >= 0 && row.Category < WorkStatistics.CategoryNames.Length ? row.Category : 0;
                AddDayWork(result, row.Day, key, cat, ticks);
                long left = ticks;
                while (left > 0)
                {
                    long carrySum = SumDictionary(carry);
                    long chunk = Math.Min(left, WorkStatistics.TreeTicks - carrySum);
                    AddCarry(carry, carryOrder, key, chunk);
                    left -= chunk;
                    globalTicks += chunk;
                    carrySum += chunk;
                    if (carrySum == WorkStatistics.TreeTicks)
                    {
                        var attr = BuildTreeAttribution(treeCursor, null, row.Day, row.Species, cat, 0, null,
                            carry, carryOrder, false, false, emptySet, emptySet);
                        result.Trees.Add(attr);
                        treeCursor++;
                        carry.Clear();
                        carryOrder.Clear();
                    }
                }
            }
            result.GlobalTotalTicks = globalTicks;
            result.GlobalCarryTicks = SumDictionary(carry);
            foreach (var kv in carry)
                if (kv.Value > 0) result.CarryTicksByProject[kv.Key] = kv.Value;
            long sumProj = 0;
            foreach (var kv in result.TotalWorkTicksByProject) sumProj += kv.Value;
            result.ConservesTicks = sumProj == globalTicks &&
                (long)result.Trees.Count * WorkStatistics.TreeTicks + result.GlobalCarryTicks == globalTicks;
            return result;
        }

        static void ConsumeWorkChunk(
            ProjectionResult result,
            List<PlantedTree> originalTrees,
            ref int treeCursor,
            ref long globalTicks,
            Dictionary<string, long> carry,
            List<string> carryOrder,
            HashSet<string> carrySpans,
            HashSet<string> carryTasks,
            ref bool carryConflict,
            HashSet<string> midnightSet,
            string day,
            string endDay,
            long ticks,
            string projKey,
            string spanId,
            string taskId,
            bool conflict)
        {
            long left = ticks;
            while (left > 0)
            {
                long carrySum = SumDictionary(carry);
                long chunk = Math.Min(left, WorkStatistics.TreeTicks - carrySum);
                AddCarry(carry, carryOrder, projKey, chunk);
                if (!String.IsNullOrEmpty(spanId)) carrySpans.Add(spanId);
                if (!String.IsNullOrEmpty(taskId)) carryTasks.Add(taskId);
                if (conflict) carryConflict = true;
                left -= chunk;
                globalTicks += chunk;
                carrySum += chunk;
                if (carrySum == WorkStatistics.TreeTicks)
                {
                    PlantedTree orig = treeCursor < originalTrees.Count ? originalTrees[treeCursor] : null;
                    string treeDay = orig != null ? orig.Day : day;
                    var attr = BuildTreeAttribution(
                        treeCursor, orig, treeDay, orig != null ? orig.Species : 0, orig != null ? orig.Category : 0,
                        orig != null ? orig.PlantedUtc : 0, orig != null ? orig.TaskId : taskId,
                        carry, carryOrder, carryConflict, false, carrySpans, carryTasks);
                    result.Trees.Add(attr);
                    treeCursor++;
                    carry.Clear();
                    carryOrder.Clear();
                    carrySpans.Clear();
                    carryTasks.Clear();
                    carryConflict = false;
                }
            }
        }

        static void EmitUnknownLegacyTrees(ProjectionResult result, List<PlantedTree> originalTrees, List<PlantedTree> materializedTrees, ref int treeCursor, int count)
        {
            for (int k = 0; k < count; k++)
            {
                PlantedTree orig = treeCursor < originalTrees.Count ? originalTrees[treeCursor] : (k < materializedTrees.Count ? materializedTrees[k] : null);
                result.Trees.Add(BuildUnknownTree(treeCursor, orig));
                treeCursor++;
            }
        }

        static TreeAttribution BuildUnknownTree(int index, PlantedTree orig)
        {
            var attr = new TreeAttribution
            {
                TreeIndex = index,
                Day = orig != null ? orig.Day : "",
                Species = orig != null ? orig.Species : 0,
                Category = orig != null ? orig.Category : 0,
                PlantedUtc = orig != null ? orig.PlantedUtc : 0,
                CompletingTaskId = orig != null ? orig.TaskId : null,
                Flags = TreeAttribution.FlagIncomplete
            };
            attr.Shares.Add(new TreeProjectShare
            {
                ProjectKey = UnknownKey,
                Ticks = WorkStatistics.TreeTicks,
                Milliseconds = (int)(WorkStatistics.TreeTicks / TimeSpan.TicksPerMillisecond)
            });
            return attr;
        }

        static void ResetCarryToUnknown(Dictionary<string, long> carry, List<string> carryOrder, HashSet<string> carrySpans, HashSet<string> carryTasks, ref bool carryConflict, long remTicks)
        {
            carry.Clear();
            carryOrder.Clear();
            carrySpans.Clear();
            carryTasks.Clear();
            carryConflict = false;
            if (remTicks > 0) AddCarry(carry, carryOrder, UnknownKey, remTicks);
        }

        static TreeAttribution BuildTreeAttribution(
            int index,
            PlantedTree orig,
            string fallbackDay,
            int fallbackSpecies,
            int fallbackCategory,
            long fallbackPlantedUtc,
            string fallbackTaskId,
            Dictionary<string, long> carry,
            List<string> carryOrder,
            bool hasConflict,
            bool midnightFromPrev,
            HashSet<string> spans,
            HashSet<string> tasks)
        {
            var keys = new List<string>();
            var tickList = new List<long>();
            int knownProjectCount = 0;
            bool hasUnknown = false;

            for (int i = 0; i < carryOrder.Count; i++)
            {
                string k = carryOrder[i];
                long t;
                if (!carry.TryGetValue(k, out t) || t <= 0) continue;
                keys.Add(k);
                tickList.Add(t);
                if (IsKnownProjectKey(k)) knownProjectCount++;
                else if (String.Equals(k, UnknownKey, StringComparison.Ordinal)) hasUnknown = true;
            }

            int[] msArr = RoundSharesToMs(tickList, WorkStatistics.TreeTicks);
            int flags = 0;
            if (knownProjectCount >= 2) flags |= TreeAttribution.FlagMultiProject;
            if (hasUnknown) flags |= TreeAttribution.FlagIncomplete;
            if (hasConflict) flags |= TreeAttribution.FlagConflict;

            var attr = new TreeAttribution
            {
                TreeIndex = index,
                Day = orig != null ? orig.Day : fallbackDay,
                Species = orig != null ? orig.Species : fallbackSpecies,
                Category = orig != null ? orig.Category : fallbackCategory,
                PlantedUtc = orig != null ? orig.PlantedUtc : fallbackPlantedUtc,
                CompletingTaskId = orig != null ? orig.TaskId : fallbackTaskId,
                Flags = flags,
                PlantedAtMidnightFromPrevDay = midnightFromPrev,
                ContributingSpanIds = new List<string>(spans),
                ContributingTaskIds = new List<string>(tasks)
            };
            for (int i = 0; i < keys.Count; i++)
            {
                attr.Shares.Add(new TreeProjectShare
                {
                    ProjectKey = keys[i],
                    Ticks = tickList[i],
                    Milliseconds = msArr[i]
                });
            }
            return attr;
        }

        static void AddCarry(Dictionary<string, long> carry, List<string> order, string key, long ticks)
        {
            if (ticks <= 0) return;
            long prev;
            if (!carry.TryGetValue(key, out prev)) order.Add(key);
            carry[key] = prev + ticks;
        }

        static long SumDictionary(Dictionary<string, long> map)
        {
            long sum = 0;
            foreach (var kv in map) sum += kv.Value;
            return sum;
        }

        static void AddDayWork(ProjectionResult result, string day, string projectKey, int category, long ticks)
        {
            if (ticks <= 0 || String.IsNullOrEmpty(day)) return;
            Dictionary<string, long> byProject;
            if (!result.DayWorkTicks.TryGetValue(day, out byProject))
                result.DayWorkTicks[day] = byProject = new Dictionary<string, long>(StringComparer.Ordinal);
            long prev;
            byProject.TryGetValue(projectKey, out prev);
            byProject[projectKey] = prev + ticks;

            long totalPrev;
            result.TotalWorkTicksByProject.TryGetValue(projectKey, out totalPrev);
            result.TotalWorkTicksByProject[projectKey] = totalPrev + ticks;

            if (category >= 0 && category < WorkStatistics.CategoryNames.Length)
            {
                Dictionary<string, long[]> dayCats;
                if (!result.DayCategoryTicks.TryGetValue(day, out dayCats))
                    result.DayCategoryTicks[day] = dayCats = new Dictionary<string, long[]>(StringComparer.Ordinal);
                long[] arr;
                if (!dayCats.TryGetValue(projectKey, out arr))
                    dayCats[projectKey] = arr = new long[WorkStatistics.CategoryNames.Length];
                arr[category] += ticks;
            }
        }

        // 只读沙盘聚合：共享 ProjectionResult，按周（<=12周）或按月（>12周，可下钻到周）聚合，
        // 严格保持跨项目共同培育去重、12 分钟零树日定位、旧匿名/仅汇总兼容，绝不增删树或修改工时。
        public static SandtableProjection BuildSandtableProjection(
            ProjectionResult projection,
            ProjectBook book,
            string projectKey = null,
            string asOfDay = null,
            string requestedGrain = "auto",
            string drillMonth = null)
        {
            string resolvedAsOf = LocalFiles.IsDay(asOfDay) ? asOfDay : LocalFiles.Day(DateTime.Today);
            DateTime asOfDate;
            if (!DateTime.TryParseExact(resolvedAsOf, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out asOfDate))
                asOfDate = DateTime.Today;

            bool allProjects = projectKey == null;
            DateTime curWeekStart = WorkStatistics.WeekStart(asOfDate);
            string curWeekKey = LocalFiles.Day(curWeekStart);
            string curWeekEnd = LocalFiles.Day(curWeekStart.AddDays(6));

            var sand = new SandtableProjection
            {
                ProjectKey = projectKey,
                ProjectName = allProjects ? "全部项目" : DisplayLabel(book, projectKey),
                AsOfDay = resolvedAsOf,
                CurrentWeekKey = curWeekKey,
                CurrentWeekLabel = "本周参与 0 棵",
                TotalTrees = projection == null ? 0 : projection.Trees.Count,
                BaselineMismatch = projection != null && projection.HasBaselineMismatch
            };

            if (projection == null)
                return sand;

            // 1. 筛选归属范围内的树（每棵原树至多计一次，绝不重复计数）
            var matchedTrees = new List<TreeAttribution>();
            var treesByDay = new Dictionary<string, List<TreeAttribution>>(StringComparer.Ordinal);
            for (int i = 0; i < projection.Trees.Count; i++)
            {
                var t = projection.Trees[i];
                if (t == null) continue;
                bool include;
                if (allProjects)
                {
                    include = true;
                }
                else
                {
                    include = false;
                    for (int s = 0; s < t.Shares.Count; s++)
                    {
                        if (t.Shares[s].Ticks > 0 && String.Equals(t.Shares[s].ProjectKey, projectKey, StringComparison.Ordinal))
                        {
                            include = true;
                            break;
                        }
                    }
                }
                if (!include) continue;
                matchedTrees.Add(t);
                if (t.IsIncomplete) sand.HasAnonymousOrLegacy = true;
                for (int s = 0; s < t.Shares.Count; s++)
                {
                    if (t.Shares[s].Ticks > 0 && !IsKnownProjectKey(t.Shares[s].ProjectKey))
                        sand.HasAnonymousOrLegacy = true;
                }
                if (LocalFiles.IsDay(t.Day))
                {
                    List<TreeAttribution> list;
                    if (!treesByDay.TryGetValue(t.Day, out list))
                        treesByDay[t.Day] = list = new List<TreeAttribution>();
                    list.Add(t);
                }
            }

            // 2. 筛选归属范围内的日工时（含零树但有工时的日期）
            var dayWorkMap = new Dictionary<string, long>(StringComparer.Ordinal);
            foreach (var dayPair in projection.DayWorkTicks)
            {
                if (!LocalFiles.IsDay(dayPair.Key) || dayPair.Value == null) continue;
                long ticks = 0;
                if (allProjects)
                {
                    foreach (var pv in dayPair.Value)
                    {
                        if (pv.Value <= 0) continue;
                        ticks += pv.Value;
                        if (!IsKnownProjectKey(pv.Key)) sand.HasAnonymousOrLegacy = true;
                    }
                }
                else
                {
                    long pt;
                    if (dayPair.Value.TryGetValue(projectKey, out pt) && pt > 0)
                    {
                        ticks = pt;
                        if (!IsKnownProjectKey(projectKey)) sand.HasAnonymousOrLegacy = true;
                    }
                }
                if (ticks > 0)
                    dayWorkMap[dayPair.Key] = ticks;
            }

            // 3. 汇总统计（全范围）
            sand.ParticipatedTrees = matchedTrees.Count;
            int coCount = 0;
            int curWeekCount = 0;
            for (int i = 0; i < matchedTrees.Count; i++)
            {
                var t = matchedTrees[i];
                if (t.IsCoCultivated && (allProjects || IsKnownProjectKey(projectKey)))
                    coCount++;
                if (!String.IsNullOrEmpty(t.Day) &&
                    String.CompareOrdinal(t.Day, curWeekKey) >= 0 &&
                    String.CompareOrdinal(t.Day, curWeekEnd) <= 0)
                    curWeekCount++;
            }
            sand.CoCultivatedTrees = coCount;
            sand.CurrentWeekParticipated = curWeekCount;
            sand.CurrentWeekLabel = "本周参与 " + curWeekCount.ToString(CultureInfo.InvariantCulture) + " 棵";

            long totalTicks = 0;
            foreach (var kv in dayWorkMap) totalTicks += kv.Value;
            sand.TotalWorkTicks = totalTicks;
            sand.TotalWorkSeconds = TicksToSeconds(totalTicks);

            long carryTicks = 0;
            if (allProjects) carryTicks = projection.GlobalCarryTicks;
            else projection.CarryTicksByProject.TryGetValue(projectKey, out carryTicks);
            sand.CarryTicks = Math.Max(0L, carryTicks);
            sand.CarrySeconds = TicksToSeconds(sand.CarryTicks);

            // 4. 计算全部活跃日并判定周跨度（>12 周自动按月聚合）
            var allDays = new SortedSet<string>(StringComparer.Ordinal);
            foreach (string d in treesByDay.Keys) allDays.Add(d);
            foreach (string d in dayWorkMap.Keys) allDays.Add(d);

            if (allDays.Count == 0)
            {
                sand.TotalWeeks = 0;
                sand.Grain = String.Equals(requestedGrain, "month", StringComparison.Ordinal) ? "month" : "week";
                return sand;
            }

            DateTime minDay = DateTime.ParseExact(allDays.Min, "yyyy-MM-dd", CultureInfo.InvariantCulture);
            DateTime maxDay = DateTime.ParseExact(allDays.Max, "yyyy-MM-dd", CultureInfo.InvariantCulture);
            DateTime firstMonday = WorkStatistics.WeekStart(minDay);
            DateTime lastMonday = WorkStatistics.WeekStart(maxDay);
            sand.TotalWeeks = Math.Max(1, ((lastMonday - firstMonday).Days / 7) + 1);

            string validDrillMonth = "";
            DateTime drillMonthStart = DateTime.MinValue;
            DateTime drillMonthEnd = DateTime.MinValue;
            if (TryParseMonthKey(drillMonth, out drillMonthStart, out drillMonthEnd))
                validDrillMonth = drillMonth;

            string grain;
            if (String.Equals(requestedGrain, "month", StringComparison.Ordinal))
            {
                grain = "month";
                validDrillMonth = "";
            }
            else if (String.Equals(requestedGrain, "week", StringComparison.Ordinal))
            {
                grain = "week";
            }
            else if (validDrillMonth.Length > 0)
            {
                grain = "week";
            }
            else
            {
                grain = sand.TotalWeeks > 12 ? "month" : "week";
            }
            sand.Grain = grain;
            sand.DrillMonth = grain == "week" ? validDrillMonth : "";

            // 5. 构建时间桶（按周或按月）及零树工时日列表
            var bucketMap = new Dictionary<string, SandtableBucket>(StringComparer.Ordinal);
            foreach (string dayStr in allDays)
            {
                DateTime dt = DateTime.ParseExact(dayStr, "yyyy-MM-dd", CultureInfo.InvariantCulture);
                string bKey, bLabel, fromDay, toDay;
                if (grain == "month")
                {
                    bKey = dt.ToString("yyyy-MM", CultureInfo.InvariantCulture);
                    bLabel = dt.Year.ToString(CultureInfo.InvariantCulture) + "年" + dt.Month.ToString(CultureInfo.InvariantCulture) + "月";
                    fromDay = LocalFiles.Day(new DateTime(dt.Year, dt.Month, 1));
                    toDay = LocalFiles.Day(new DateTime(dt.Year, dt.Month, DateTime.DaysInMonth(dt.Year, dt.Month)));
                }
                else
                {
                    DateTime mon = WorkStatistics.WeekStart(dt);
                    DateTime sun = mon.AddDays(6);
                    if (sand.DrillMonth.Length > 0 && (sun < drillMonthStart || mon > drillMonthEnd))
                        continue;
                    bKey = LocalFiles.Day(mon);
                    bLabel = mon.ToString("MM/dd", CultureInfo.InvariantCulture) + "–" + sun.ToString("MM/dd", CultureInfo.InvariantCulture);
                    fromDay = bKey;
                    toDay = LocalFiles.Day(sun);
                }

                SandtableBucket bucket;
                if (!bucketMap.TryGetValue(bKey, out bucket))
                {
                    bucket = new SandtableBucket
                    {
                        Key = bKey,
                        Label = bLabel,
                        FromDay = fromDay,
                        ToDay = toDay,
                        Grain = grain
                    };
                    bucketMap[bKey] = bucket;
                }

                long dTicks;
                dayWorkMap.TryGetValue(dayStr, out dTicks);
                List<TreeAttribution> dTrees;
                treesByDay.TryGetValue(dayStr, out dTrees);
                int dTreeCount = dTrees == null ? 0 : dTrees.Count;
                int dSec = TicksToSeconds(dTicks);
                bool isZeroTreeDay = dTicks > 0 && dTreeCount == 0;

                bucket.WorkTicks += dTicks;
                bucket.WorkSeconds = TicksToSeconds(bucket.WorkTicks);
                if (isZeroTreeDay) bucket.HasZeroTreeWorkDay = true;

                var dayEntry = new SandtableDayEntry
                {
                    Day = dayStr,
                    TreeCount = dTreeCount,
                    WorkTicks = dTicks,
                    WorkSeconds = dSec,
                    ZeroTreeDay = isZeroTreeDay,
                    FirstTreeIndex = dTreeCount > 0 ? dTrees[0].TreeIndex : -1
                };
                bucket.Days.Add(dayEntry);

                if (isZeroTreeDay)
                {
                    int mins = dSec / 60;
                    string durLabel = mins > 0
                        ? mins.ToString(CultureInfo.InvariantCulture) + " 分钟"
                        : dSec.ToString(CultureInfo.InvariantCulture) + " 秒";
                    sand.ZeroTreeDays.Add(new SandtableZeroTreeDay
                    {
                        Day = dayStr,
                        WorkTicks = dTicks,
                        WorkSeconds = dSec,
                        WorkMinutes = mins,
                        Label = dayStr + " · " + durLabel + "（未满一棵树）"
                    });
                }

                if (dTrees != null)
                {
                    for (int k = 0; k < dTrees.Count; k++)
                    {
                        var t = dTrees[k];
                        var pKeys = new List<string>();
                        string primaryKey = "";
                        long bestShareTicks = -1;
                        for (int s = 0; s < t.Shares.Count; s++)
                        {
                            if (t.Shares[s].Ticks <= 0) continue;
                            string pk = t.Shares[s].ProjectKey ?? "";
                            if (!pKeys.Contains(pk)) pKeys.Add(pk);
                            if (t.Shares[s].Ticks > bestShareTicks)
                            {
                                bestShareTicks = t.Shares[s].Ticks;
                                primaryKey = pk;
                            }
                        }
                        bucket.Trees.Add(new SandtableTreeEntry
                        {
                            TreeIndex = t.TreeIndex,
                            Day = t.Day,
                            Species = t.Species,
                            Category = t.Category,
                            CoCultivated = t.IsCoCultivated,
                            Incomplete = t.IsIncomplete,
                            ProjectKeys = pKeys,
                            PrimaryProjectKey = primaryKey
                        });
                        bucket.TreeCount++;
                        bucket.ParticipatedTrees++;
                        if (t.IsCoCultivated && (allProjects || IsKnownProjectKey(projectKey)))
                            bucket.CoCultivatedTrees++;
                    }
                }
            }

            foreach (var kv in bucketMap.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                var b = kv.Value;
                b.ParticipatedLabel = (b.Grain == "month" ? "本月参与 " : "本周参与 ") +
                    b.ParticipatedTrees.ToString(CultureInfo.InvariantCulture) + " 棵";
                sand.Buckets.Add(b);
            }

            return sand;
        }

        static int TicksToSeconds(long ticks)
        {
            if (ticks <= 0) return 0;
            long sec = (long)Math.Round(ticks / (double)TimeSpan.TicksPerSecond, MidpointRounding.AwayFromZero);
            return (int)Math.Min(Int32.MaxValue, Math.Max(0L, sec));
        }

        static bool TryParseMonthKey(string monthKey, out DateTime start, out DateTime end)
        {
            start = DateTime.MinValue;
            end = DateTime.MinValue;
            if (String.IsNullOrEmpty(monthKey) || monthKey.Length != 7 || monthKey[4] != '-') return false;
            DateTime first;
            if (!DateTime.TryParseExact(monthKey + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out first))
                return false;
            start = first;
            end = new DateTime(first.Year, first.Month, DateTime.DaysInMonth(first.Year, first.Month));
            return true;
        }
    }
}
