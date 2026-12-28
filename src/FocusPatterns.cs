// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;

namespace Forestime
{
    // 本地统计与报告使用同一套计算。报告的统计摘要只包含系统分类、分钟和数量。
    internal sealed class FocusPatterns
    {
        internal sealed class Segment
        {
            internal string Name;
            internal int Total, Marked, Done, Early, Stopped;
            internal double Share { get { return Marked == 0 ? 0 : Done / (double)Marked; } }
            internal int CutShort { get { return Early + Stopped; } }
        }
        internal sealed class Category
        {
            internal string Name;
            internal readonly List<double> Durations = new List<double>();
            internal readonly List<double> Estimates = new List<double>();
            internal readonly List<double> Costs = new List<double>();
            internal readonly List<TaskEntry> Overruns = new List<TaskEntry>();
            internal double Median
            {
                get
                {
                    if (Durations.Count == 0) return 0;
                    var ordered = Durations.OrderBy(x => x).ToList();
                    return (ordered[(ordered.Count - 1) / 2] + ordered[ordered.Count / 2]) / 2;
                }
            }
        }
        internal sealed class Repeat
        {
            internal string Name;
            internal int Count;
            internal TaskEntry Last;
        }
        internal readonly Segment[] Times = MakeSegments("凌晨 00–06", "上午 06–12", "下午 12–18", "晚上 18–24");
        internal readonly Segment[] Chains = MakeSegments("第 1 轮", "第 2 轮", "第 3 轮", "第 4 轮及以后");
        internal readonly Category[] Categories = WorkStatistics.CategoryNames.Select(x => new Category { Name = x }).ToArray();
        internal readonly List<Repeat> Deferred = new List<Repeat>(), Carried = new List<Repeat>();
        internal int Rounds, Marked, Done, DeferredCount, ActiveDays, ReviewedPlans, Changed, Extra;
        internal PlanProgress Progress;
        internal DateTime From, Through;

        static Segment[] MakeSegments(params string[] names)
        {
            return names.Select(n => new Segment { Name = n }).ToArray();
        }

        static bool Closed(TaskEntry entry)
        {
            return entry.Mode != TimerMode.Alarm && (entry.Outcome == NoteOutcome.Finished || entry.Outcome == NoteOutcome.EndedEarly) &&
                entry.Ended.HasValue && entry.Ended.Value >= entry.Started && entry.EffectiveCategory >= 0 &&
                entry.EffectiveCategory < WorkStatistics.CategoryNames.Length && entry.WorkTicks > 0;
        }

        internal static FocusPatterns Build(WorkStatistics work, TaskNotebook book, DateTime start, DateTime end)
        {
            var data = new FocusPatterns { From = start.Date, Through = end.Date };
            var rounds = book.Entries.Where(e => Closed(e) && e.Started.Date >= data.From && e.Ended.Value.Date <= data.Through)
                .OrderBy(e => e.Started).ThenBy(e => e.Id, StringComparer.Ordinal).ToList();
            data.Rounds = rounds.Count; data.ActiveDays = rounds.Select(e => e.Started.Date).Distinct().Count();
            data.Progress = PlanProgress.Review(rounds.Where(e => e.CapturedAtStart && e.CanReview));
            data.ReviewedPlans = rounds.Count(e => e.Reviewed);
            data.Extra = rounds.Sum(e => e.Items.Count(i => i.Added && i.Included));
            data.Changed = rounds.Sum(e => e.Items.Count(i => !i.Included || i.Text != i.Original));
            TaskEntry previous = null;
            int chain = 0;
            foreach (var row in rounds)
            {
                Segment time = data.Times[row.Started.Hour / 6];
                time.Total++;
                if (row.Achievement != WorkResult.Unspecified)
                {
                    time.Marked++; data.Marked++;
                    if (row.Achievement == WorkResult.Done) { time.Done++; data.Done++; }
                    if (row.Achievement == WorkResult.Deferred) data.DeferredCount++;
                }

                if (row.Mode != TimerMode.Countdown) { previous = null; continue; }
                var gap = previous == null ? TimeSpan.MaxValue : row.Started - previous.Ended.Value;
                chain = previous != null && previous.Started.Date == row.Started.Date && gap >= TimeSpan.Zero && gap <= TimeSpan.FromMinutes(10) ? chain + 1 : 0;
                var block = data.Chains[Math.Min(chain, 3)];
                block.Total++;
                if (row.EarlyFinish) block.Early++;
                else if (row.Outcome == NoteOutcome.EndedEarly) block.Stopped++;
                previous = row;
            }

            var inScope = new HashSet<TaskEntry>(rounds);
            var groups = new HashSet<string>(rounds.Select(e => e.RoundKey).Where(k => !String.IsNullOrEmpty(k)), StringComparer.Ordinal);
            var all = book.Entries.Where(e => e.Mode != TimerMode.Alarm && e.Started.Date <= data.Through && groups.Contains(e.RoundKey))
                .OrderBy(e => e.Started).ThenBy(e => e.Id, StringComparer.Ordinal);
            var groupTicks = work.BatchGroupWork();
            foreach (var group in all.GroupBy(e => e.RoundKey, StringComparer.Ordinal))
            {
                var subset = group.Where(inScope.Contains).ToList();
                if (subset.Count == 0) continue;
                var delayed = subset.Where(e => e.Achievement == WorkResult.Deferred).ToList();
                if (delayed.Count >= 2)
                    data.Deferred.Add(new Repeat { Name = delayed.Last().Title, Count = delayed.Count, Last = delayed.Last() });
                if (subset.Count >= 3) data.CountCarryovers(group, inScope);
                // 缺前轮、尚在进行、没有明确做完的任务不用于评价整项估时。
                var last = subset.Last();
                if (last.Achievement != WorkResult.Done || subset.Count != group.Count()) continue;
                double minutes = groupTicks(subset) / (double)TimeSpan.TicksPerMinute;
                var category = data.Categories[last.EffectiveCategory];
                category.Durations.Add(minutes);
                decimal? planned = group.Select(e => e.TaskEstimateMinutes).FirstOrDefault(m => m.HasValue && m.Value > 0);
                if (!planned.HasValue) continue;
                category.Estimates.Add((double)planned.Value);
                category.Costs.Add(minutes);
                if (minutes > (double)planned.Value) category.Overruns.Add(last);
            }
            return data;
        }

        void CountCarryovers(IEnumerable<TaskEntry> rows, ISet<TaskEntry> included)
        {
            var earlier = new Dictionary<string, HashSet<string>>(StringComparer.Ordinal);
            var counts = new Dictionary<string, Repeat>(StringComparer.Ordinal);
            var completed = new HashSet<string>(StringComparer.Ordinal);
            foreach (var row in rows)
            {
                HashSet<string> pending;
                if (included.Contains(row) && row.PreviousRoundId != null && earlier.TryGetValue(row.PreviousRoundId, out pending))
                {
                    foreach (var item in row.Items.Where(i => i.Included && pending.Contains(i.Key) && !completed.Contains(i.Key)))
                    {
                        Repeat value;
                        if (!counts.TryGetValue(item.Key, out value)) counts[item.Key] = value = new Repeat();
                        value.Name = item.Text; value.Count++; value.Last = row;
                    }
                }
                foreach (var item in row.Items)
                {
                    if (!item.Included) completed.Remove(item.Key);
                    else if (item.Done) completed.Add(item.Key);
                }
                if (row.Id != null && included.Contains(row))
                    earlier[row.Id] = new HashSet<string>(row.Items.Where(i => i.Included && !i.Done).Select(i => i.Key), StringComparer.Ordinal);
            }
            Carried.AddRange(counts.Values.Where(c => c.Count >= 2));
        }

        internal static string Mins(double value)
        {
            return value > 0 && value < 1 ? "不足 1 分" : value.ToString("0.#", CultureInfo.InvariantCulture) + " 分";
        }
        internal static string Rate(int count, int total)
        {
            return total == 0 ? "—" : Math.Round(100.0 * count / total).ToString(CultureInfo.InvariantCulture) + "%";
        }

        internal string TimeFinding()
        {
            var eligible = Times.Where(t => t.Marked >= 3).OrderByDescending(t => t.Share).ToList();
            if (eligible.Count < 2) return "至少两个时段各有 3 轮手填结果后，再比较做完比例。";
            var top = eligible[0];
            if (top.Share == eligible[1].Share) return "有多个时段的做完比例相同，可结合任务难度安排时间。";
            return top.Name + " 开始的工作，已填结果中做完比例最高（" + top.Done + " / " + top.Marked + "）。";
        }

        internal string EstimateFinding()
        {
            var more = Categories.Where(c => c.Estimates.Count >= 3 && c.Overruns.Count * 2 > c.Estimates.Count)
                .OrderByDescending(c => c.Overruns.Count / (double)c.Estimates.Count).FirstOrDefault();
            if (more != null) return more.Name + "有 " + more.Overruns.Count + " / " + more.Estimates.Count + " 项超过预计，下次可参考实计用时留出余量。";
            if (!Categories.Any(c => c.Estimates.Count >= 3)) return "先为整项任务填预计用时。每类至少 3 个可比任务再看趋势。";
            return "样本达到 3 项的类型中，暂无超过一半的任务用时超出预计。";
        }

        internal string ChainFinding()
        {
            var samples = Chains.Where(c => c.Total >= 3).ToList();
            for (int i = 1; i < samples.Count; i++)
            {
                var current = samples[i];var previous = samples[i - 1];
                if (current.CutShort * previous.Total > previous.CutShort * current.Total)
                    return current.Name + "的提前结束比例高于" + previous.Name + "。先区分提前做完和中断，再决定是否多休息。";
            }
            return samples.Count < 2 ? "每组至少 3 轮才比较。提前结束也可能是提前做完。" : "可比轮次的提前结束比例没有逐组升高。";
        }

        internal string ReportNumbers()
        {
            if (Rounds == 0) return "";
            var b = new StringBuilder();
            b.AppendLine("本地复盘（整轮在本期内且有计入工时，按开始日期）：" + Rounds + " 轮，手填结果 " + Marked + " 轮。");
            foreach (var t in Times.Where(t => t.Marked > 0))
                b.AppendLine(t.Name + " 开始：做完 / 手填结果 " + t.Done + "/" + t.Marked + "，总轮次 " + t.Total + "。");
            foreach (var c in Categories.Where(c => c.Durations.Count > 0))
            {
                b.Append(c.Name + "，本期完整且末轮标记做完的任务 " + c.Durations.Count + " 项，中位工时 " + Mins(c.Median));
                if (c.Estimates.Count > 0) b.Append("；有整项估时 " + c.Estimates.Count + " 项，平均预计 " + Mins(c.Estimates.Average()) +
                    "，同组平均实计 " + Mins(c.Costs.Average()) + "，超时 " + c.Overruns.Count + " 项");
                b.AppendLine("。");
            }
            if (Chains.Skip(1).Any(c => c.Total > 0))
            {
                b.AppendLine("同日连续倒计时（相邻间隔不超过 10 分钟）：");
                foreach (var c in Chains.Where(c => c.Total > 0))
                    b.AppendLine(c.Name + "，共 " + c.Total + " 轮，主动提前收工 " + c.Early + "，其他提前结束 " + c.Stopped + "。");
            }
            b.AppendLine("关联任务中至少两次标记顺延 " + Deferred.Count + " 项，跨轮接续至少两次的事项 " + Carried.Count +
                " 项，本期补充事项 " + Extra + " 条，改名或取消 " + Changed + " 条。接续和顺延分开统计。");
            return b.ToString();
        }
    }
}
