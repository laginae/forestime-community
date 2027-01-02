// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.Serialization;

namespace Forestime
{
    [DataContract]
    public sealed class WorkRecords
    {
        [DataMember] public Dictionary<string, long[]> Days = new Dictionary<string, long[]>();
        [DataMember] public List<PlantedTree> Trees = new List<PlantedTree>();
        [DataMember] public int Category;
        [DataMember] public int[] SpeciesForCategory = { 0, 1, 2, 3 };
        [DataMember] public Dictionary<string, long> RestDays = new Dictionary<string, long>();
        [DataMember(EmitDefaultValue = false)] public string RestTrackingStarted;
        [DataMember(EmitDefaultValue = false)] public string ReviewId;
        [DataMember(EmitDefaultValue = false)] public WorkTimeline Timeline;
    }

    [DataContract]
    public sealed class PlantedTree
    {
        [DataMember] public string Day;
        [DataMember] public int Category;
        [DataMember] public int Species;
        // 一棵树可跨多轮累积；这里只记达到 25 分钟时的那段工作。
        [DataMember(EmitDefaultValue=false)] public string TaskId;
        [DataMember(EmitDefaultValue=false)] public long PlantedUtc;
    }

    internal sealed class DayWorkPeriod
    {
        internal long Start, End;
        internal int Category;
        internal string Identity;
        internal string TaskId;
        internal TimeSpan Offset;
    }

    internal sealed class DayWorkView
    {
        internal long[] Hours = new long[24];
        internal long[] RestHours = new long[24];
        internal List<DayWorkPeriod> BreakPeriods = new List<DayWorkPeriod>();
        internal long UnlocatedRest;
        internal List<DayWorkPeriod> Periods = new List<DayWorkPeriod>();
        internal long UnlocatedTicks;
    }

    // 每日记录以本地日期保存。采样起点仅在本次运行中有效，重新打开不会补算离线时间。
    public sealed class WorkStatistics
    {
        public const long TreeTicks = 25 * TimeSpan.TicksPerMinute;
        public const int Untracked = -1;
        public static readonly string[] CategoryNames = { "自由专注", "事务工作", "学习提升", "写作实验" };
        public static readonly string[] SpeciesNames = { "云杉", "橡树", "银杏", "樱花" };
        WorkRecords records;
        readonly Dictionary<string, int[]> treesByDay = new Dictionary<string, int[]>();
        readonly TimeZoneInfo zone;
        readonly Func<long> readAwakeTicks;
        DateTime? previousUtc;
        long previousAwake;
        DateTime cachedDate;
        string cachedKey;
        WorkSpan localSpan;
        string localSessionId;
        long knownThrough;
        internal event Action<string, string> SpanLinked;
        internal readonly Dictionary<string,WorkOverlap> Overlaps = new Dictionary<string,WorkOverlap>();
        public long TotalTicks { get; private set; }
        public long TotalRestTicks { get; private set; }
        public DateTimeOffset? RestTrackingStarted { get; private set; }
        public DateTime? FirstReviewDay { get; private set; }
        public int TreeCount { get { return records.Trees.Count; } }
        public int Category { get { return records.Category; } }
        internal string ReviewId { get { return records.ReviewId; } }
        public long TreeProgressTicks { get { return TotalTicks % TreeTicks; } }
        public DateTime? FirstDay { get; private set; }

        public WorkStatistics(WorkRecords records, TimeZoneInfo zone)
            : this(records, zone, ReadSystemAwakeTicks) { }

        internal WorkStatistics(WorkRecords records, TimeZoneInfo zone, Func<long> readAwakeTicks)
        {
            this.zone = zone;
            this.readAwakeTicks = readAwakeTicks;
            if(records.Timeline!=null)records.Timeline.Render(records,Overlaps);
            ReadRecords(records);
        }
        void ReadRecords(WorkRecords records)
        {
            this.records = records;
            TotalTicks=TotalRestTicks=0; FirstDay=FirstReviewDay=null; RestTrackingStarted=null;
            cachedKey=null; treesByDay.Clear(); localSpan=null; localSessionId=null;
            Guid reviewId;
            if (!Guid.TryParseExact(records.ReviewId, "N", out reviewId)) records.ReviewId = Guid.NewGuid().ToString("N");
            if (records.Days == null) records.Days = new Dictionary<string, long[]>();
            if (records.RestDays == null) records.RestDays = new Dictionary<string, long>();
            DateTimeOffset since;
            if (DateTimeOffset.TryParseExact(records.RestTrackingStarted, "O", CultureInfo.InvariantCulture, DateTimeStyles.None, out since))
            {
                RestTrackingStarted = since;
                IncludeReviewDay(since.Date);
            }
            foreach (string key in new List<string>(records.RestDays.Keys))
            {
                DateTime day;
                long ticks = records.RestDays[key];
                if (!DateTime.TryParseExact(key, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out day)
                    || ticks <= 0 || ticks > DateTime.MaxValue.Ticks - TotalRestTicks)
                    records.RestDays.Remove(key);
                else { TotalRestTicks += ticks; IncludeReviewDay(day); }
            }
            if (records.Trees == null) records.Trees = new List<PlantedTree>();
            if (records.Category < Untracked || records.Category >= CategoryNames.Length) records.Category = 0;
            if (records.SpeciesForCategory == null || records.SpeciesForCategory.Length != CategoryNames.Length)
                records.SpeciesForCategory = new int[] { 0, 1, 2, 3 };
            for (int i = 0; i < CategoryNames.Length; i++)
                if (records.SpeciesForCategory[i] < 0 || records.SpeciesForCategory[i] >= SpeciesNames.Length) records.SpeciesForCategory[i] = i;
            foreach (string key in new List<string>(records.Days.Keys))
            {
                DateTime date;
                long[] values = records.Days[key];
                if (!DateTime.TryParseExact(key, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date) ||
                    values == null || values.Length != CategoryNames.Length)
                {
                    records.Days.Remove(key);
                    continue;
                }
                for (int i = 0; i < values.Length; i++)
                {
                    if (values[i] < 0 || values[i] > DateTime.MaxValue.Ticks - TotalTicks) values[i] = 0;
                    TotalTicks += values[i];
                }
                if (!FirstDay.HasValue || date < FirstDay.Value) FirstDay = date;
                IncludeReviewDay(date);
            }
            records.Trees.RemoveAll(delegate(PlantedTree tree)
            {
                DateTime day;
                return tree == null || tree.Species < 0 || tree.Species >= SpeciesNames.Length ||
                    tree.Category < 0 || tree.Category >= CategoryNames.Length ||
                    !DateTime.TryParseExact(tree.Day, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out day);
            });
            foreach (PlantedTree tree in records.Trees) CountTree(tree);
            if(records.Timeline==null)records.Timeline=WorkTimeline.From(records);
            knownThrough=0; foreach(var span in records.Timeline.Spans.Values)knownThrough=Math.Max(knownThrough,span.End);
        }
        internal void RebuildTimeline()
        {
            records.Timeline.Render(records,Overlaps); ReadRecords(records);
        }

        internal bool RecoverLegacyTasks(TaskNotebook notebook, string selectedTaskId = null, ISet<string> conflicts = null)
        {
            if (notebook == null || notebook.Entries == null) return false;
            var timeline = records.Timeline;
            var spans = timeline.Spans.Values.ToArray();
            var linked = new HashSet<string>(spans.Where(s => !String.IsNullOrEmpty(s.TaskId)).Select(s => s.TaskId));
            bool changed = false;
            foreach (var pair in timeline.Legacy.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                if (pair.Value == null || (conflicts != null && conflicts.Contains("legacy/" + pair.Key))) continue;
                DateTime day;
                if (!DateTime.TryParseExact(pair.Key, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out day)) continue;
                if (pair.Value.Tasks != null)
                {
                    if (selectedTaskId != null || !pair.Value.ValidTasks()) continue;
                    foreach (var mapped in pair.Value.Tasks)
                    {
                        if (conflicts != null && conflicts.Contains("note/" + mapped.Key)) continue;
                        var entry = notebook.Entries.FirstOrDefault(e => e != null && e.Id == mapped.Key);
                        var attribution = mapped.Value;
                        if (entry == null || entry.Outcome == NoteOutcome.Active || entry.StartCategory != attribution.OriginalCategory ||
                            entry.WorkTicks != attribution.Ticks || entry.Started.Date != day ||
                            (entry.ReviewCategory.HasValue && (entry.ReviewCategory < 0 || entry.ReviewCategory >= CategoryNames.Length)) ||
                            entry.ReviewCategory == attribution.ReviewCategory) continue;
                        attribution.ReviewCategory = entry.ReviewCategory;
                        if (entry.ReviewCategory.HasValue) attribution.Species = SpeciesFor(entry.ReviewCategory.Value);
                        changed = true;
                    }
                    continue;
                }
                var tasks = notebook.Entries.Where(e => e != null && e.Outcome != NoteOutcome.Active && e.Mode != TimerMode.Alarm &&
                    e.StartCategory >= 0 && e.StartCategory < CategoryNames.Length && e.WorkTicks > 0 && e.Ended.HasValue &&
                    e.Started.Date == day && e.Ended.Value.Date == day && !linked.Contains(e.Id))
                    .OrderBy(e => e.Started.UtcDateTime).ToList();
                if (selectedTaskId == null ? !tasks.Any(e => e.ReviewCategory.HasValue && e.ReviewCategory.Value != e.StartCategory) :
                    !tasks.Any(e => e.Id == selectedTaskId)) continue;
                if (conflicts != null && tasks.Any(e => conflicts.Contains("note/" + e.Id))) continue;
                var matches = MatchLegacyTasks(pair.Key, pair.Value, tasks, timeline, spans);
                if (matches == null) continue;
                pair.Value.Tasks = matches;
                if (!pair.Value.ValidTasks()) { pair.Value.Tasks = null; continue; }
                changed = true;
            }
            if (changed) RebuildTimeline();
            return changed;
        }

        Dictionary<string, LegacyTaskWork> MatchLegacyTasks(string day, LegacyWorkDay legacy, List<TaskEntry> tasks,
            WorkTimeline timeline, WorkSpan[] spans)
        {
            if (tasks.Count == 0 || legacy.Work == null || legacy.Work.Length != CategoryNames.Length || legacy.Trees == null) return null;
            var totals = new long[CategoryNames.Length];
            DateTimeOffset? lastEnd = null;
            foreach (var task in tasks)
            {
                DateTimeOffset end = task.Ended.Value;
                if (String.IsNullOrEmpty(task.Id) || task.Started.Offset != end.Offset || end <= task.Started ||
                    task.WorkTicks > (end - task.Started).Ticks || (lastEnd.HasValue && task.Started < lastEnd.Value) ||
                    task.WorkTicks > Int64.MaxValue - totals[task.StartCategory]) return null;
                totals[task.StartCategory] += task.WorkTicks;
                lastEnd = end;
            }
            if (!totals.SequenceEqual(legacy.Work) || spans.Any(s => s.Start < lastEnd.Value.UtcDateTime.Ticks)) return null;

            long previous = 0;
            int previousTrees = 0;
            foreach (var item in timeline.Legacy.Where(p => String.CompareOrdinal(p.Key, day) < 0))
            {
                if (item.Value == null || item.Value.Work == null || item.Value.Work.Length != CategoryNames.Length || item.Value.Trees == null) return null;
                foreach (long ticks in item.Value.Work)
                {
                    if (ticks < 0 || ticks > Int64.MaxValue - previous) return null;
                    previous += ticks;
                }
                if (item.Value.Trees.Count > Int32.MaxValue - previousTrees) return null;
                previousTrees += item.Value.Trees.Count;
            }
            if (previousTrees != previous / TreeTicks) return null;
            var matches = new Dictionary<string, LegacyTaskWork>();
            int treeIndex = 0;
            foreach (var task in tasks)
            {
                if (task.WorkTicks > Int64.MaxValue - previous || matches.ContainsKey(task.Id)) return null;
                long next = previous + task.WorkTicks;
                var match = new LegacyTaskWork { OriginalCategory = task.StartCategory, ReviewCategory = task.ReviewCategory,
                    Species = SpeciesFor(task.EffectiveCategory), Ticks = task.WorkTicks };
                if ((task.Ended.Value - task.Started).Ticks == task.WorkTicks)
                {
                    match.Start = task.Started.UtcDateTime.Ticks;
                    match.End = task.Ended.Value.UtcDateTime.Ticks;
                }
                for (long count = next / TreeTicks - previous / TreeTicks; count > 0; count--)
                {
                    if (treeIndex >= legacy.Trees.Count || legacy.Trees[treeIndex] == null || legacy.Trees[treeIndex].Day != day ||
                        legacy.Trees[treeIndex].Category != task.StartCategory) return null;
                    match.TreeIndexes.Add(treeIndex++);
                }
                matches.Add(task.Id, match);
                previous = next;
            }
            return treeIndex == legacy.Trees.Count ? matches : null;
        }

        public void SelectCategory(int category)
        {
            if (category < Untracked || category >= CategoryNames.Length) throw new ArgumentOutOfRangeException("category");
            records.Category = category;
        }

        public void SetSpecies(int category, int species)
        {
            if (category < 0 || category >= CategoryNames.Length) throw new ArgumentOutOfRangeException("category");
            if (species < 0 || species >= SpeciesNames.Length) throw new ArgumentOutOfRangeException("species");
            records.SpeciesForCategory[category] = species;
        }

        public int SpeciesFor(int category) { return records.SpeciesForCategory[category]; }
        public PlantedTree TreeAt(int index) { return records.Trees[index]; }

        void CountTree(PlantedTree tree)
        {
            int[] counts;
            if (!treesByDay.TryGetValue(tree.Day, out counts))
            {
                treesByDay[tree.Day] = counts = new int[SpeciesNames.Length];
                IncludeReviewDay(DateTime.ParseExact(tree.Day, "yyyy-MM-dd", CultureInfo.InvariantCulture));
            }
            counts[tree.Species]++;
        }

        void IncludeReviewDay(DateTime date)
        {
            if (!FirstReviewDay.HasValue || date < FirstReviewDay.Value) FirstReviewDay = date;
        }

        public DateTimeOffset LocalMoment(DateTime utcNow)
        {
            return TimeZoneInfo.ConvertTime(new DateTimeOffset(utcNow.Ticks, TimeSpan.Zero), zone);
        }

        void StartRestCoverage(DateTime utcNow)
        {
            DateTimeOffset local = LocalMoment(utcNow);
            records.RestTrackingStarted = local.ToString("O", CultureInfo.InvariantCulture);
            records.Timeline.Coverage[records.ReviewId]=records.RestTrackingStarted;
            RestTrackingStarted = local;
            IncludeReviewDay(local.Date);
        }

        // Windows 的非偏置运行时间不包含睡眠与休眠。用它识别墙钟跳跃，日常采样仍采用计时器的同一时间戳。
        [DllImport("kernel32.dll")]
        static extern bool QueryUnbiasedInterruptTime(out long value);

        static long ReadSystemAwakeTicks()
        {
            long ticks;
            return QueryUnbiasedInterruptTime(out ticks) ? ticks : -1;
        }

        internal long Observe(TimerEngine timer, DateTime utcNow, string taskId = null)
        {
            return Observe(timer, utcNow, taskId, timer == null ? null : timer.WorkSessionId);
        }

        internal long Observe(TimerEngine timer, DateTime utcNow, string taskId, string sessionId)
        {
            if (!RestTrackingStarted.HasValue) StartRestCoverage(utcNow);
            long awake = readAwakeTicks();
            DateTime from = previousUtc.GetValueOrDefault(utcNow);
            long previous = previousAwake;
            previousUtc = utcNow;
            previousAwake = awake;
            bool resting = timer.State == RunState.Running && timer.Mode == TimerMode.Countdown && timer.IsBreak;
            bool working = timer.IsWorking && Category != Untracked;
            if ((!working && !resting) || utcNow <= from)
            {
                if (!working) localSessionId = null;
                return 0;
            }

            long elapsed = (utcNow - from).Ticks;
            if (previous >= 0 && awake >= previous)
            {
                long active = awake - previous;
                // 系统计时粒度有细微误差。仅在显著不一致时缩短区间，避免每次刷新损失零头。
                if (elapsed - active > TimeSpan.TicksPerSecond)
                    from = utcNow.AddTicks(-active);
            }
            DateTime end = utcNow;
            if (timer.Mode == TimerMode.Countdown && timer.DeadlineUtc < end) end = timer.DeadlineUtc;
            if (end > from) RecordInterval(from, end, resting, resting ? null : taskId, resting ? null : sessionId);
            return working && end > from ? (end-from).Ticks : 0;
        }

        void RecordInterval(DateTime from, DateTime end, bool resting, string taskId, string sessionId)
        {
            DateTime lastDate = TimeZoneInfo.ConvertTimeFromUtc(end.AddTicks(-1), zone).Date;
            while (from < end)
            {
                DateTime date = TimeZoneInfo.ConvertTimeFromUtc(from, zone).Date;
                DateTime stop = end;
                if (date != lastDate)
                {
                    // 在 UTC 上找本地换日点，夏令时下的一天也可为 23 或 25 小时。
                    long low = from.Ticks;
                    long high = end.Ticks - 1;
                    while (high - low > 1)
                    {
                        long mid = low + (high - low) / 2;
                        DateTime midDate = TimeZoneInfo.ConvertTimeFromUtc(new DateTime(mid, DateTimeKind.Utc), zone).Date;
                        if (midDate == date) low = mid; else high = mid;
                    }
                    stop = new DateTime(high, DateTimeKind.Utc);
                }
                long ticks = (stop - from).Ticks;
                string spanDay=DayKey(date), endDay=DayKey(TimeZoneInfo.ConvertTimeFromUtc(stop,zone));
                int category=resting?-1:Category, species=resting?0:SpeciesFor(Category);
                // 关闭工作记录时 taskId 为空，须同时比对活动工作轮次 sessionId 且跨休息断开，防止无笔记相邻不同项目轮次误合并（V06）。
                bool sessionChanged = !resting && !String.Equals(localSessionId ?? "", sessionId ?? "", StringComparison.Ordinal);
                if(localSpan==null || localSpan.End!=from.Ticks || localSpan.Day!=spanDay || localSpan.Category!=category || localSpan.Species!=species || localSpan.TaskId!=taskId || sessionChanged) {
                    localSpan=new WorkSpan {Id=Guid.NewGuid().ToString("N"),Day=spanDay,Start=from.Ticks,Category=category,Species=species,TaskId=taskId};
                    records.Timeline.Spans.Add(localSpan.Id,localSpan);
                    localSessionId = resting ? null : sessionId;
                    if (!resting && !String.IsNullOrEmpty(sessionId) && SpanLinked != null)
                        SpanLinked(localSpan.Id, sessionId);
                }
                localSpan.End=stop.Ticks; localSpan.EndDay=endDay;
                if(from.Ticks<knownThrough) { var sampled=localSpan; string savedSid = localSessionId; RebuildTimeline(); localSpan=sampled; localSessionId=savedSid; from=stop; continue; }
                knownThrough=stop.Ticks;
                if (cachedKey == null || cachedDate != date)
                {
                    cachedDate = date;
                    cachedKey = DayKey(date);
                    IncludeReviewDay(date);
                }
                if (resting)
                {
                    long past;
                    records.RestDays.TryGetValue(cachedKey, out past);
                    records.RestDays[cachedKey] = past + ticks;
                    TotalRestTicks += ticks;
                }
                else RecordWork(date, from, ticks, taskId);
                from = stop;
            }
        }

        internal long ReclassifyTask(string taskId, int category)
        {
            if (String.IsNullOrEmpty(taskId) || category < 0 || category >= CategoryNames.Length)
                throw new ArgumentException("请选择有效的任务和工作类型。");
            long linked = 0;
            bool changed = false;
            foreach (var day in records.Timeline.Legacy.Values)
            {
                LegacyTaskWork task;
                if (day == null || day.Tasks == null || !day.ValidTasks() || !day.Tasks.TryGetValue(taskId, out task)) continue;
                linked += task.Ticks;
                if (task.ReviewCategory == category) continue;
                task.ReviewCategory = category;
                task.Species = SpeciesFor(category);
                changed = true;
            }
            foreach (var span in records.Timeline.Spans.Values)
            {
                if (span.TaskId != taskId || span.Category == Untracked) continue;
                linked += span.End - span.Start;
                if (span.Category == category) continue;
                span.Category = category;
                span.Species = SpeciesFor(category);
                changed = true;
            }
            if (changed) RebuildTimeline();
            return linked;
        }

        internal DayWorkView WorkOnClock(DateTime localDay)
        {
            DateTime day = localDay.Date;
            long earliest = Math.Max(DateTime.MinValue.Ticks, day.Ticks - TimeSpan.TicksPerDay);
            long latest = Math.Min(DateTime.MaxValue.Ticks, day.Ticks + 2 * TimeSpan.TicksPerDay);
            var nearby = records.Timeline.Spans.Values.Where(s => s.End > earliest && s.Start < latest).ToArray();
            var intervals = records.Timeline.ResolveIntervals(nearby, new Dictionary<string, WorkOverlap>());
            LegacyWorkDay legacy;
            if (records.Timeline.Legacy.TryGetValue(DayKey(day), out legacy) && legacy.Tasks != null && legacy.ValidTasks())
            {
                foreach (var pair in legacy.Tasks)
                {
                    var task = pair.Value;
                    if (task.Start == 0 || nearby.Any(s => s.Start < task.End && s.End > task.Start)) continue;
                    var span = new WorkSpan { Id = pair.Key, TaskId = pair.Key, Category = task.ReviewCategory ?? task.OriginalCategory };
                    intervals.Add(new WorkInterval { Start = task.Start, End = task.End, Span = span });
                }
            }
            var result = new DayWorkView();
            foreach (var interval in intervals.OrderBy(i => i.Start))
            {
                long cursor = Math.Max(interval.Start, earliest), end = Math.Min(interval.End, latest);
                string identity = interval.Span.TaskId ?? interval.Span.Id;
                while (cursor < end)
                {
                    DateTimeOffset local = LocalMoment(new DateTime(cursor, DateTimeKind.Utc));
                    long stop = ClockBucketEnd(cursor, end, local);
                    if (local.Date == day)
                    {
                        if(interval.Span.Category<0){
                            result.RestHours[local.Hour]+=stop-cursor;
                            result.BreakPeriods.Add(new DayWorkPeriod{Start=cursor,End=stop,Category=-1,Offset=local.Offset});
                            cursor=stop;continue;
                        }
                        result.Hours[local.Hour] += stop - cursor;
                        var last = result.Periods.Count == 0 ? null : result.Periods[result.Periods.Count - 1];
                        if (last != null && last.End == cursor && last.Category == interval.Span.Category &&
                            last.Identity == identity && last.Offset == local.Offset) last.End = stop;
                        else result.Periods.Add(new DayWorkPeriod { Start = cursor, End = stop, Category = interval.Span.Category,
                            Identity = identity, TaskId = interval.Span.TaskId, Offset = local.Offset });
                    }
                    cursor = stop;
                }
            }
            result.UnlocatedTicks = Math.Max(0, OnDay(day) - result.Hours.Sum());
            result.UnlocatedRest = Math.Max(0, RestOnDay(day)-result.RestHours.Sum());
            return result;
        }

        long ClockBucketEnd(long start, long end, DateTimeOffset local)
        {
            long limit = Math.Min(end, start + TimeSpan.TicksPerHour);
            DateTimeOffset last = LocalMoment(new DateTime(limit - 1, DateTimeKind.Utc));
            if (last.Date == local.Date && last.Hour == local.Hour && last.Offset == local.Offset) return limit;
            long low = start, high = limit - 1;
            while (high - low > 1)
            {
                long mid = low + (high - low) / 2;
                DateTimeOffset sample = LocalMoment(new DateTime(mid, DateTimeKind.Utc));
                if (sample.Date == local.Date && sample.Hour == local.Hour && sample.Offset == local.Offset) low = mid; else high = mid;
            }
            return high;
        }

        void RecordWork(DateTime date, DateTime from, long ticks, string taskId)
        {
            long[] amounts;
            if (!records.Days.TryGetValue(cachedKey, out amounts)) records.Days[cachedKey] = amounts = new long[CategoryNames.Length];
            amounts[Category] += ticks;
            // 满额的瞬间决定树的日期与类型，即使恰好在午夜也可正确归日。
            long first = TreeTicks - TreeProgressTicks;
            for (long offset = first; offset <= ticks; offset += TreeTicks)
            {
                DateTime planted = TimeZoneInfo.ConvertTimeFromUtc(from.AddTicks(offset), zone);
                PlantedTree tree = new PlantedTree { Day = DayKey(planted), Category = Category, Species = SpeciesFor(Category),
                    TaskId = taskId, PlantedUtc = from.Ticks + offset };
                records.Trees.Add(tree);
                CountTree(tree);
            }
            TotalTicks += ticks;
            if (!FirstDay.HasValue || date < FirstDay.Value) FirstDay = date;
        }

        internal WorkRecords EmptyHistory(DateTime utcNow)
        {
            return new WorkRecords {
                Category = Category, SpeciesForCategory = (int[])records.SpeciesForCategory.Clone(), ReviewId = records.ReviewId,
                RestTrackingStarted = LocalMoment(utcNow).ToString("O", CultureInfo.InvariantCulture) };
        }

        // 调用方先在同一时刻结算计时并持久化空历史，再切换内存中的统计。
        internal void AcceptEmptyHistory(WorkRecords empty, DateTime utcNow)
        {
            records = empty; empty.Timeline = new WorkTimeline(); localSpan=null; localSessionId=null; knownThrough=0; Overlaps.Clear();
            TotalTicks = 0; TotalRestTicks = 0;
            FirstDay = null; FirstReviewDay = null;
            cachedKey = null;
            treesByDay.Clear();
            StartRestCoverage(utcNow);
            if (previousUtc != utcNow) { previousUtc = utcNow; previousAwake = readAwakeTicks(); }
        }

        static string DayKey(DateTime localDate) { return localDate.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture); }

        public long RestOnDay(DateTime localDate)
        {
            long ticks;
            records.RestDays.TryGetValue(DayKey(localDate), out ticks);
            return ticks;
        }

        public bool HasRestCoverage(DateTime localDate)
        {
            return (RestTrackingStarted.HasValue && localDate.Date >= RestTrackingStarted.Value.Date)
                || RestOnDay(localDate) > 0;
        }

        internal long GroupWorkTicks(IList<TaskEntry> rounds)
        {
            if (rounds.Count == 1) return rounds[0].WorkTicks;
            var ids = new HashSet<string>(rounds.Select(e => e.Id), StringComparer.Ordinal);
            return GroupWorkTicks(rounds, records.Timeline.Spans.Values.Where(s => s.Category >= 0 && ids.Contains(s.TaskId)));
        }

        // 统计多组时仅对时段建一次索引。索引只存活到本次分析结束。
        internal Func<IList<TaskEntry>,long> BatchGroupWork()
        {
            ILookup<string,WorkSpan> spansByTask = null;
            return rounds =>
            {
                if (rounds.Count == 1) return rounds[0].WorkTicks;
                if (spansByTask == null) spansByTask = records.Timeline.Spans.Values
                    .Where(s => s.Category >= 0 && s.TaskId != null).ToLookup(s => s.TaskId, StringComparer.Ordinal);
                return GroupWorkTicks(rounds, rounds.SelectMany(e => spansByTask[e.Id]));
            };
        }

        static long GroupWorkTicks(IList<TaskEntry> rounds, IEnumerable<WorkSpan> source)
        {
            var spans = source.OrderBy(s => s.Start).ThenBy(s => s.End).ToList();
            var covered = spans.GroupBy(s => s.TaskId).ToDictionary(g => g.Key, g => UnionTicks(g));
            long total = UnionTicks(spans);
            foreach (var round in rounds)
            {
                long known;
                covered.TryGetValue(round.Id, out known);
                total += Math.Max(0, round.WorkTicks - known);
            }
            return total;
        }

        internal static long UnionTicks(IEnumerable<WorkSpan> ordered)
        {
            long through = 0, total = 0;
            foreach (var span in ordered)
            {
                if (span.End <= through) continue;
                total += span.End - Math.Max(through, span.Start);
                through = span.End;
            }
            return total;
        }

        public long OnDay(DateTime localDate)
        {
            long[] amounts;
            if (!records.Days.TryGetValue(DayKey(localDate), out amounts)) return 0;
            long ticks = 0;
            foreach (long amount in amounts) ticks += amount;
            return ticks;
        }

        public long CategoryOnDay(DateTime localDate, int category)
        {
            long[] amounts;
            return records.Days.TryGetValue(DayKey(localDate), out amounts) ? amounts[category] : 0;
        }

        public int SpeciesOnDay(DateTime localDate, int species)
        {
            int[] counts;
            return treesByDay.TryGetValue(DayKey(localDate), out counts) ? counts[species] : 0;
        }

        public int TreesOnDay(DateTime localDate)
        {
            int[] counts;
            if (!treesByDay.TryGetValue(DayKey(localDate), out counts)) return 0;
            int sum = 0;
            foreach (int count in counts) sum += count;
            return sum;
        }

        public static DateTime WeekStart(DateTime localDate)
        {
            return localDate.Date.AddDays(-(((int)localDate.DayOfWeek + 6) % 7));
        }

        public long InWeek(DateTime localDate)
        {
            DateTime monday = WeekStart(localDate);
            long ticks = 0;
            for (int i = 0; i < 7; i++) ticks += OnDay(monday.AddDays(i));
            return ticks;
        }
    }
}
