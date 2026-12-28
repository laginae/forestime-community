// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.Serialization;

namespace Forestime
{
    [DataContract]
    public sealed class LegacyWorkDay
    {
        [DataMember]
        public long[] Work = new long[4];
        [DataMember]
        public long Rest;
        [DataMember]
        public List<PlantedTree> Trees = new List<PlantedTree>();
        [DataMember(EmitDefaultValue=false)]
        public Dictionary<string, LegacyTaskWork> Tasks;

        internal bool ValidTasks()
        {
            if (Tasks == null) return true;
            if (Work == null || Work.Length != 4 || Trees == null) return false;
            var totals = new long[4];
            var treeIndexes = new HashSet<int>();
            foreach (var pair in Tasks)
            {
                var task = pair.Value;
                if (String.IsNullOrEmpty(pair.Key) || task == null || task.OriginalCategory < 0 || task.OriginalCategory >= 4 ||
                    task.ReviewCategory < 0 || task.ReviewCategory >= 4 || task.Species < 0 || task.Species >= 4 ||
                    task.Ticks <= 0 || task.Ticks > Work[task.OriginalCategory] - totals[task.OriginalCategory] || task.TreeIndexes == null)
                    return false;
                if ((task.Start != 0 || task.End != 0) && (task.Start <= 0 || task.End <= task.Start ||
                    task.End > DateTime.MaxValue.Ticks || task.End - task.Start != task.Ticks)) return false;
                totals[task.OriginalCategory] += task.Ticks;
                foreach (int index in task.TreeIndexes)
                    if (index < 0 || index >= Trees.Count || !treeIndexes.Add(index) || Trees[index] == null ||
                        Trees[index].Category != task.OriginalCategory) return false;
            }
            return totals.SequenceEqual(Work) && treeIndexes.Count == Trees.Count;
        }

        internal void Materialize(out long[] work, out List<PlantedTree> trees)
        {
            work = (long[])Work.Clone();
            trees = Trees.Select(tree => tree == null ? null : new PlantedTree { Day = tree.Day, Category = tree.Category, Species = tree.Species, TaskId = tree.TaskId, PlantedUtc = tree.PlantedUtc }).ToList();
            if (Tasks == null || !ValidTasks()) return;
            foreach (var pair in Tasks)
            {
                var task = pair.Value;
                if (task.ReviewCategory.HasValue)
                {
                    work[task.OriginalCategory] -= task.Ticks;
                    work[task.ReviewCategory.Value] += task.Ticks;
                }
                foreach (int index in task.TreeIndexes)
                {
                    // 只沿用已核对的旧树序号，旧记录没有可靠的种植时刻。
                    trees[index].TaskId = pair.Key;
                    if (!task.ReviewCategory.HasValue) continue;
                    trees[index].Category = task.ReviewCategory.Value;
                    trees[index].Species = task.Species;
                }
            }
        }
    }

    [DataContract]
    public sealed class LegacyTaskWork
    {
        [DataMember] public int OriginalCategory;
        [DataMember(EmitDefaultValue=false)] public int? ReviewCategory;
        [DataMember] public int Species;
        [DataMember] public long Ticks;
        [DataMember(EmitDefaultValue=false)] public long Start, End;
        [DataMember] public List<int> TreeIndexes = new List<int>();
    }

    [DataContract]
    public sealed class WorkSpan
    {
        [DataMember]
        public string Id, Day, EndDay;
        [DataMember(EmitDefaultValue=false)]
        public string TaskId;
        [DataMember]
        public long Start, End;
        // -1 是实际休息时间；未计工时的工作不生成片段。
        [DataMember]
        public int Category, Species;
        internal bool Valid()
        {
            return LocalFiles.IsDay(Day) && LocalFiles.IsDay(EndDay) && Start > 0 && End > Start && End <= DateTime.MaxValue.Ticks && End - Start <= 2 * TimeSpan.TicksPerDay && Category >= -1 && Category < 4 && Species >= 0 && Species < 4;
        }
    }

    internal sealed class WorkOverlap
    {
        internal string Key;
        internal WorkSpan First, Second;
        public override string ToString()
        {
            return First.Day + "  " + new DateTime(Math.Max(First.Start, Second.Start), DateTimeKind.Utc).ToLocalTime().ToString("HH:mm") + "  ·  " + WorkStatistics.CategoryNames[First.Category] + " / " + WorkStatistics.CategoryNames[Second.Category];
        }
    }

    internal sealed class WorkInterval
    {
        internal long Start, End;
        internal WorkSpan Span;
    }

    internal sealed class DetailedWorkInterval
    {
        internal long Start, End;
        internal WorkSpan Span;
        internal List<WorkSpan> ConcurrentWorkSpans;
    }

    [DataContract]
    public sealed class WorkTimeline
    {
        [DataMember]
        public Dictionary<string, LegacyWorkDay> Legacy = new Dictionary<string, LegacyWorkDay>();
        [DataMember]
        public Dictionary<string, WorkSpan> Spans = new Dictionary<string, WorkSpan>();
        [DataMember]
        public Dictionary<string, string> Choices = new Dictionary<string, string>();
        [DataMember]
        public Dictionary<string, string> Coverage = new Dictionary<string, string>();
        internal static WorkTimeline From(WorkRecords records)
        {
            var timeline = new WorkTimeline();
            if (records.RestTrackingStarted != null)
                timeline.Coverage[records.ReviewId] = records.RestTrackingStarted;
            foreach (string day in records.Days.Keys.Concat(records.RestDays.Keys).Concat(records.Trees.Select(t => t.Day)).Distinct())
            {
                long[] amounts;
                long rest;
                var baseline = new LegacyWorkDay();
                if (records.Days.TryGetValue(day, out amounts))
                    baseline.Work = (long[])amounts.Clone();
                if (records.RestDays.TryGetValue(day, out rest))
                    baseline.Rest = rest;
                timeline.Legacy[day] = baseline;
            }

            foreach (var tree in records.Trees)
                timeline.Legacy[tree.Day].Trees.Add(tree);
            return timeline;
        }

        sealed class Edge
        {
            internal long Time;
            internal WorkSpan Span;
            internal bool Begin;
        }

        internal void Render(WorkRecords target, Dictionary<string, WorkOverlap> conflicts)
        {
            var days = new Dictionary<string, long[]>();
            var rests = new Dictionary<string, long>();
            var trees = new List<PlantedTree>();
            long total = 0;
            foreach (var item in Legacy.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                var legacy = item.Value;
                long[] work;
                List<PlantedTree> restoredTrees;
                legacy.Materialize(out work, out restoredTrees);
                days[item.Key] = work;
                total = checked(total + legacy.Work.Sum());
                if (legacy.Rest > 0)
                    rests[item.Key] = legacy.Rest;
                trees.AddRange(restoredTrees);
            }

            conflicts.Clear();
            foreach (var interval in ResolveIntervals(Spans.Values, conflicts))
            {
                var chosen = interval.Span;
                long ticks = interval.End - interval.Start;
                if (chosen.Category < 0)
                {
                    long past;
                    rests.TryGetValue(chosen.Day, out past);
                    rests[chosen.Day] = checked(past + ticks);
                }
                else
                {
                    long[] row;
                    if (!days.TryGetValue(chosen.Day, out row))
                        days[chosen.Day] = row = new long[4];
                    row[chosen.Category] = checked(row[chosen.Category] + ticks);
                    for (long offset = WorkStatistics.TreeTicks - total % WorkStatistics.TreeTicks; offset <= ticks; offset += WorkStatistics.TreeTicks)
                        trees.Add(new PlantedTree { Day = interval.Start + offset == chosen.End ? chosen.EndDay : chosen.Day, Category = chosen.Category, Species = chosen.Species,
                            TaskId = chosen.TaskId, PlantedUtc = interval.Start + offset });
                    total = checked(total + ticks);
                }
            }

            target.Days = days;
            target.RestDays = rests;
            target.Trees = trees;
            if (Coverage.Count > 0)
                target.RestTrackingStarted = Coverage.Values.OrderBy(s => DateTimeOffset.ParseExact(s, "O", System.Globalization.CultureInfo.InvariantCulture)).First();
        }

        internal List<WorkInterval> ResolveIntervals(IEnumerable<WorkSpan> spans, Dictionary<string, WorkOverlap> conflicts)
        {
            var edges = new List<Edge>();
            foreach (var span in spans)
            {
                edges.Add(new Edge { Time = span.Start, Span = span, Begin = true });
                edges.Add(new Edge { Time = span.End, Span = span, Begin = false });
            }
            edges.Sort((a, b) => a.Time.CompareTo(b.Time));
            var intervals = new List<WorkInterval>();
            var active = new List<WorkSpan>();
            long previous = 0;
            for (int i = 0; i < edges.Count;)
            {
                long at = edges[i].Time;
                if (active.Count > 0 && at > previous)
                    intervals.Add(new WorkInterval { Start = previous, End = at, Span = Choose(active, conflicts) });
                while (i < edges.Count && edges[i].Time == at)
                {
                    var edge = edges[i++];
                    if (edge.Begin) active.Add(edge.Span); else active.Remove(edge.Span);
                }
                previous = at;
            }
            return intervals;
        }

        // 只读详细区间解析：严格保持与 ResolveIntervals 相同的胜出片段和顺序，并附带并发工作片段供项目投影检测同类不同项目重叠。
        internal List<DetailedWorkInterval> ResolveIntervalsDetailed(IEnumerable<WorkSpan> spans, Dictionary<string, WorkOverlap> conflicts)
        {
            var edges = new List<Edge>();
            foreach (var span in spans)
            {
                edges.Add(new Edge { Time = span.Start, Span = span, Begin = true });
                edges.Add(new Edge { Time = span.End, Span = span, Begin = false });
            }
            edges.Sort((a, b) => a.Time.CompareTo(b.Time));
            var intervals = new List<DetailedWorkInterval>();
            var active = new List<WorkSpan>();
            long previous = 0;
            for (int i = 0; i < edges.Count;)
            {
                long at = edges[i].Time;
                if (active.Count > 0 && at > previous)
                {
                    WorkSpan winner = Choose(active, conflicts);
                    List<WorkSpan> concurrent = null;
                    if (active.Count > 1)
                    {
                        var works = new List<WorkSpan>();
                        for (int k = 0; k < active.Count; k++)
                            if (active[k].Category >= 0) works.Add(active[k]);
                        if (works.Count > 1) concurrent = works;
                    }
                    intervals.Add(new DetailedWorkInterval
                    {
                        Start = previous,
                        End = at,
                        Span = winner,
                        ConcurrentWorkSpans = concurrent
                    });
                }
                while (i < edges.Count && edges[i].Time == at)
                {
                    var edge = edges[i++];
                    if (edge.Begin) active.Add(edge.Span); else active.Remove(edge.Span);
                }
                previous = at;
            }
            return intervals;
        }

        WorkSpan Choose(List<WorkSpan> active, Dictionary<string, WorkOverlap> conflicts)
        {
            if (active.Count == 1)
                return active[0];
            var sorted = active.OrderBy(s => s.Category < 0).ThenBy(s => s.Start).ThenBy(s => s.Id, StringComparer.Ordinal).ToList();
            var winner = sorted[0];
            foreach (var other in sorted.Skip(1))
            {
                if (winner.Category < 0 || other.Category < 0 || winner.Category == other.Category)
                    continue;
                string key = String.CompareOrdinal(winner.Id, other.Id) < 0 ? winner.Id + "." + other.Id : other.Id + "." + winner.Id;
                string selection;
                if (Choices.TryGetValue(key, out selection) && (selection == winner.Id || selection == other.Id))
                {
                    if (selection == other.Id)
                        winner = other;
                }
                else
                    conflicts[key] = new WorkOverlap
                    {
                        Key = key,
                        First = winner,
                        Second = other
                    };
            }

            return winner;
        }
    }
}
