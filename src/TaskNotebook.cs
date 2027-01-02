// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Text;

namespace Forestime
{
    public enum NoteOutcome { Active, Finished, EndedEarly, Cancelled, RecordingStopped }
    public enum WorkResult { Unspecified, Done, Continue, Deferred }

    public sealed class PlanItem : INotifyPropertyChanged
    {
        readonly TaskEntry entry;
        readonly int index;
        public string Original { get; private set; }
        public bool Added { get; private set; }
        internal readonly string DefaultKey;
        internal int Index { get { return index; } }
        internal PlanChange Change { get { return entry.ChangeAt(index); } }
        internal string Key { get { return Change.Identity ?? DefaultKey; } }
        public string Text { get { return Change.Name ?? Original; } }
        public bool Included { get { return !Change.Cancelled; } }
        int checkedInRound;
        public string Display
        {
            get
            {
                string label = Added ? "补充 · " + Text : Text;
                return !Included ? "已取消 · " + label : checkedInRound > 0 ? label + "（第 " + checkedInRound + " 轮已勾选）" : label;
            }
        }
        internal void ShowOtherRound(int number)
        {
            if (number == checkedInRound) return;
            checkedInRound = number;
            if (PropertyChanged != null) PropertyChanged(this, new PropertyChangedEventArgs("Display"));
        }
        internal PlanItem(TaskEntry entry, int index, string text, int occurrence, bool added = false)
        {
            this.entry = entry; this.index = index; Original = text;
            Added = added;
            DefaultKey = added ? entry.Id + "/added/" + index.ToString(CultureInfo.InvariantCulture) :
                occurrence.ToString(CultureInfo.InvariantCulture) + ":" + text;
        }
        internal void Refresh()
        {
            if (PropertyChanged != null) PropertyChanged(this, new PropertyChangedEventArgs(""));
        }
        public bool Done
        {
            get { return entry.IsChecked(index); }
            set
            {
                if (value == Done || !Included) return;
                entry.CheckItem(index, value);
                Refresh();
            }
        }
        public event PropertyChangedEventHandler PropertyChanged;
    }

    [DataContract]
    public sealed partial class TaskEntry : INotifyPropertyChanged
    {
        [DataMember] public string Id;
        [DataMember] public TimerMode Mode;
        [DataMember] public int StartCategory;
        [DataMember(EmitDefaultValue=false)] public int? ReviewCategory;
        [DataMember] public DateTimeOffset Started;
        [DataMember(EmitDefaultValue = false)] public DateTimeOffset? Ended;
        [DataMember] public NoteOutcome Outcome;
        [DataMember] public long WorkTicks;
        [DataMember(EmitDefaultValue=false)] public long? PlannedMs;
        [DataMember(EmitDefaultValue=false)] public WorkResult Achievement;
        [DataMember(EmitDefaultValue=false)] public bool EarlyFinish;
        [DataMember(EmitDefaultValue=false)] public string PreviousRoundId, RoundGroupId;
        [DataMember(EmitDefaultValue=false)] public string PlannerId;
        [DataMember(EmitDefaultValue=false)] internal bool SeparateRound;
        [DataMember] public string Plan { get; internal set; }
        // 补充项只追加，原计划、调整记录和勾选仍按原有索引对应。
        [DataMember(EmitDefaultValue=false)] List<string> additions;
        [DataMember] public string Result = "";
        [DataMember(EmitDefaultValue=false)] public string TaskName { get; internal set; }
        [DataMember(EmitDefaultValue=false)] public bool ExplicitName { get; internal set; }
        [DataMember(EmitDefaultValue=false)] public bool CapturedAtStart { get; internal set; }
        [DataMember(EmitDefaultValue=false)] HashSet<int> checkedItems;
        [DataMember(EmitDefaultValue=false)] bool reviewed;
        IList<PlanItem> items;
        internal Action ReviewEdited;
        public static string ModeLabel(TimerMode mode) { return mode == TimerMode.Alarm ? "定点提醒" : mode == TimerMode.Stopwatch ? "秒表" : "倒计时"; }
        public string ModeName { get { return ModeLabel(Mode); } }
        public int EffectiveCategory { get { return ReviewCategory ?? StartCategory; } }
        string CategoryLabel(int category) { return Mode == TimerMode.Alarm ? "" : category == WorkStatistics.Untracked ? "不计工时" : WorkStatistics.CategoryNames[category]; }
        public string StartCategoryName { get { return CategoryLabel(StartCategory); } }
        public string CategoryName { get { return CategoryLabel(EffectiveCategory); } }
        public string RoundKey { get { return String.IsNullOrWhiteSpace(RoundGroupId) ? Id : RoundGroupId; } }
        public static readonly string[] ResultLabels = { "尚未填写", "做完了", "还要继续", "已顺延" };
        public string AchievementLabel { get { return ResultLabels[(int)Achievement]; } }
        public string StatusName
        {
            get
            {
                switch (Outcome)
                {
                    case NoteOutcome.Finished: return Mode == TimerMode.Countdown ? "计时到点" : "计时结束";
                    case NoteOutcome.EndedEarly: return EarlyFinish ? "提前收工" : "提前结束";
                    case NoteOutcome.Cancelled: return "已取消";
                    case NoteOutcome.RecordingStopped: return "已停止记录";
                    default: return "进行中";
                }
            }
        }
        public string Caption { get { return Started.ToString("yyyy-MM-dd HH:mm") + "  ·  " + ModeName + "  ·  " + StatusName; } }
        public string ListRoundsLabel { get; private set; }
        internal void UpdateListRounds(int count)
        {
            string label = count > 1 ? count + " 轮" : null;
            if (ListRoundsLabel == label) return;
            ListRoundsLabel = label;
            Changed("ListRoundsLabel");
        }
        internal static string MakeName(string name, string plan, TimerMode mode)
        {
            string text = String.IsNullOrWhiteSpace(name) ? plan : name;
            int start = 0, length = text == null ? 0 : text.Length;
            while (start < length && Char.IsWhiteSpace(text[start])) start++;
            if (start == length) return ModeLabel(mode) + "任务";
            int end = start;
            while (end < length && end - start <= TaskNotebook.NameLimit && text[end] != '\r' && text[end] != '\n') end++;
            if (end - start <= TaskNotebook.NameLimit) return text.Substring(start, end - start).TrimEnd();
            int count = TaskNotebook.NameLimit - 1;
            if (Char.IsHighSurrogate(text[start + count - 1])) count--;
            return text.Substring(start, count) + "…";
        }
        public string Title { get { return !String.IsNullOrWhiteSpace(TaskName) ? TaskName :
            MakeName(null, !String.IsNullOrWhiteSpace(Plan) ? Plan :
                !String.IsNullOrWhiteSpace(Result) || !HasAdditions ? Result : additions[0], Mode); } }
        public IList<PlanItem> Items
        {
            get
            {
                if (items != null) return items;
                var linesToReview = new List<PlanItem>();
                var occurrences = new Dictionary<string, int>(StringComparer.Ordinal);
                using (var lines = new StringReader(Plan ?? ""))
                {
                    string line;
                    while ((line = lines.ReadLine()) != null)
                    {
                        if (String.IsNullOrWhiteSpace(line)) continue;
                        string label = line.Trim();
                        int count; occurrences.TryGetValue(label, out count);
                        linesToReview.Add(new PlanItem(this, linesToReview.Count, label, count));
                        occurrences[label] = count + 1;
                    }
                }
                if (HasAdditions)
                    foreach (string added in additions)
                        linesToReview.Add(new PlanItem(this, linesToReview.Count, added, 0, true));
                items = linesToReview.AsReadOnly();
                return items;
            }
        }
        public int DoneCount { get { return checkedItems == null ? 0 : checkedItems.Count; } }
        internal bool HasAdditions { get { return additions != null && additions.Count != 0; } }
        public bool HasPlan { get { return HasAdditions || !String.IsNullOrWhiteSpace(Plan); } }
        public bool CanReview { get { return HasPlan && Outcome != NoteOutcome.Active; } }
        public string PlanLabel { get { return HasAdditions ? (String.IsNullOrWhiteSpace(Plan) ? "补充的计划" : "原计划与补充") :
            CapturedAtStart ? "开始时的计划" : "旧版保存的计划"; } }
        public string ProgressLabel
        {
            get
            {
                if (!HasPlan) return "未填写";
                if (ReviewItems.Count == 0) return "本轮无需重复勾选";
                return "本轮勾选 " + ReviewItems.Count(i => i.Done) + " / " + ReviewItems.Count(i => i.Included) + " 项";
            }
        }
        public bool Reviewed
        {
            get { return reviewed; }
            set
            {
                if (reviewed == value || (value && !CanReview)) return;
                reviewed = value; Changed("Reviewed");
                if (ReviewEdited != null) ReviewEdited();
            }
        }
        internal bool IsChecked(int index) { return checkedItems != null && checkedItems.Contains(index); }
        internal void CheckItem(int index, bool value)
        {
            if (checkedItems == null) checkedItems = new HashSet<int>();
            if (value) checkedItems.Add(index); else checkedItems.Remove(index);
            Changed("ProgressLabel");
            if (ReviewEdited != null) ReviewEdited();
        }
        internal void NormalizeReview()
        {
            if (!Enum.IsDefined(typeof(WorkResult), Achievement)) Achievement = WorkResult.Unspecified;
            if (PreviousRoundId == Id) PreviousRoundId = null;
            if (changes != null) foreach (int index in changes.Where(p => p.Value == null || p.Key < 0 || p.Key >= Items.Count).Select(p => p.Key).ToArray()) changes.Remove(index);
            if (checkedItems != null) checkedItems.RemoveWhere(i => i < 0 || i >= Items.Count || !Items[i].Included);
            if (!CanReview) reviewed = false;
        }
        public event PropertyChangedEventHandler PropertyChanged;
        internal void Changed(string property)
        {
            if (PropertyChanged != null) PropertyChanged(this, new PropertyChangedEventArgs(property));
        }
        internal void EditResult(string result)
        {
            Result = result;
            Changed("Title");
        }
        internal bool EditName(string value)
        {
            bool explicitName = !String.IsNullOrWhiteSpace(value);
            string name = explicitName ? MakeName(value, null, Mode) : null;
            if (TaskName == name && ExplicitName == explicitName) return false;
            TaskName = name;
            ExplicitName = explicitName;
            Changed("Title");
            return true;
        }
    }

    [DataContract]
    public sealed class TaskNotebook
    {
        public const int TextLimit = 8000;
        public const int PlanLimit = 32000;
        public const int NameLimit = 120;
        [DataMember] public bool Enabled;
        [DataMember] public bool HidePlan;
        [DataMember] public bool HideFinish;
        [DataMember(EmitDefaultValue=false)] public bool CollapseFinish;
        [DataMember] public string DraftPlan = "";
        [DataMember] public List<TaskEntry> Entries = new List<TaskEntry>();
        public TaskEntry Latest { get { return Entries.Count == 0 ? null : Entries[Entries.Count - 1]; } }
        public TaskEntry Active { get { TaskEntry last = Latest; return last != null && last.Outcome == NoteOutcome.Active ? last : null; } }
        internal event Action ReviewEdited;
        void NotifyReviewEdited() { if (ReviewEdited != null) ReviewEdited(); }

        internal void Normalize(TimerEngine timer)
        {
            DraftPlan = DraftPlan ?? "";
            if (Entries == null) Entries = new List<TaskEntry>();
            HashSet<string> ids = new HashSet<string>(StringComparer.Ordinal);
            Entries.RemoveAll(delegate(TaskEntry e) {
                return e == null || e.Started == default(DateTimeOffset) || !Enum.IsDefined(typeof(TimerMode), e.Mode);
            });
            foreach (TaskEntry e in Entries)
            {
                if (String.IsNullOrEmpty(e.Id) || !ids.Add(e.Id)) { e.Id = Guid.NewGuid().ToString("N"); ids.Add(e.Id); }
                if (e.StartCategory < -1 || e.StartCategory >= WorkStatistics.CategoryNames.Length) e.StartCategory = WorkStatistics.Untracked;
                if (e.ReviewCategory < 0 || e.ReviewCategory >= WorkStatistics.CategoryNames.Length) e.ReviewCategory = null;
                e.WorkTicks = Math.Max(0, e.WorkTicks); e.Plan = e.Plan ?? ""; e.Result = e.Result ?? "";
                // 旧版把自动占位名存成了任务名；没有开始计划时，让后补内容可以更新标题。
                if (!e.ExplicitName && !e.HasPlan && e.TaskName == TaskEntry.ModeLabel(e.Mode) + "任务") e.TaskName = null;
                if (!Enum.IsDefined(typeof(NoteOutcome), e.Outcome) || (e.Outcome == NoteOutcome.Active &&
                    (e != Latest || !Enabled || e.Id != timer.TaskNoteId || (!timer.HasInterruptedWork &&
                    (!timer.IsActive || timer.Mode != e.Mode || timer.IsBreak || timer.IsReminderDelay || timer.IsBreakDelay)))))
                    e.Outcome = NoteOutcome.RecordingStopped;
                e.NormalizeReview();
                e.ReviewEdited = NotifyReviewEdited;
            }
        }

        internal void Begin(TimerMode mode, int category, DateTime now, string name)
        {
            if (!Enabled) return;
            End(NoteOutcome.EndedEarly, now);
            Entries.Add(new TaskEntry { Id = Guid.NewGuid().ToString("N"), Started = new DateTimeOffset(now).ToLocalTime(),
                Mode = mode, StartCategory = category, ExplicitName = !String.IsNullOrWhiteSpace(name),
                TaskName = String.IsNullOrWhiteSpace(name) ? null : TaskEntry.MakeName(name, null, mode),
                CapturedAtStart = true, Plan = HidePlan ? "" : DraftPlan ?? "", ReviewEdited = NotifyReviewEdited });
            if (!HidePlan) DraftPlan = "";
        }
        internal void End(NoteOutcome outcome, DateTime now)
        {
            TaskEntry active = Active;
            if (active == null) return;
            DateTimeOffset end = new DateTimeOffset(now).ToLocalTime();
            active.Ended = end < active.Started ? active.Started : end;
            active.Outcome = outcome;
            active.Changed("Caption");
            active.Changed("CanReview");
        }
        public TaskEntry AtCompletion(TimerEngine timer)
        {
            TaskEntry last = Latest;
            if (timer.State != RunState.Completed || timer.IsBreak || timer.IsBreakDelay || timer.IsReminderDelay ||
                last == null || last.Mode != timer.Mode || (last.Outcome != NoteOutcome.Finished && !last.EarlyFinish) || !last.Ended.HasValue) return null;
            return last.Id == timer.TaskNoteId ? last : null;
        }
        public TaskEntry RecentCompletedForBreak(TimerEngine timer)
        {
            if (!Enabled || HideFinish || !timer.IsBreak || timer.HasInterruptedWork || String.IsNullOrEmpty(timer.TaskNoteId)) return null;
            TaskEntry last = Latest;
            if (last == null || last.Id != timer.TaskNoteId || (last.Outcome != NoteOutcome.Finished && !last.EarlyFinish) || !last.Ended.HasValue) return null;
            return last;
        }

        public sealed class WeekReview
        {
            public int Reviewed, Pending;
            public long Planned, Done;
            public string Summary
            {
                get
                {
                    string counts = "已复盘 " + Reviewed + " 轮";
                    if (Pending > 0) counts += "  ·  待复盘 " + Pending + " 轮";
                    if (Planned == 0) return counts;
                    string progress = "去重后已勾选 " + Done + " / " + Planned + " 项";
                    if (Done < Planned) progress += "  ·  待确认 " + (Planned - Done) + " 项";
                    return progress + "  ·  " + counts;
                }
            }
        }
        public WeekReview ReviewForWeek(DateTime localDate)
        {
            var rounds = PlanRoundsForWeek(localDate);
            var progress = PlanProgress.Review(rounds);
            int reviewed = rounds.Count(e => e.Reviewed);
            return new WeekReview { Reviewed = reviewed, Pending = rounds.Count - reviewed, Planned = progress.Total, Done = progress.Checked };
        }

        internal List<TaskEntry> PlanRoundsForWeek(DateTime localDate)
        {
            DateTime monday = WorkStatistics.WeekStart(localDate);
            return Entries.Where(e => e.CapturedAtStart && e.CanReview && e.Started.Date >= monday &&
                (e.Started.Date - monday).Days < 7).ToList();
        }

        [DataContract] sealed class ExportItem
        {
            [DataMember(Name="事项", Order=0)] public string Text;
            [DataMember(Name="已勾选", Order=1)] public bool Done;
            [DataMember(Name="原始事项", EmitDefaultValue=false)] public string Original;
            [DataMember(Name="后补事项", EmitDefaultValue=false)] public bool Added;
            [DataMember(Name="已取消", EmitDefaultValue=false)] public bool Cancelled;
            [DataMember(Name="预计分钟", EmitDefaultValue=false)] public decimal? Estimate;
            [DataMember(Name="填写的实际分钟", EmitDefaultValue=false)] public decimal? Actual;
        }
        [DataContract]
        sealed class ExportRow
        {
            [DataMember(Name="任务ID", Order=0)] public string Id;
            [DataMember(Name="计时模式", Order=1)] public string Mode;
            [DataMember(Name="开始时间", Order=2)] public string Start;
            [DataMember(Name="结束时间", Order=3)] public string End;
            [DataMember(Name="状态", Order=4)] public string Status;
            [DataMember(Name="开始时工作类型", Order=5)] public string Category;
            [DataMember(Name="工作类型", Order=16)] public string FinalCategory;
            [DataMember(Name="计入工时_秒", Order=6)] public decimal WorkSeconds;
            [DataMember(Name="计划时长_秒", Order=15, EmitDefaultValue=false)] public decimal? PlannedSeconds;
            [DataMember(Name="工作计划", Order=7)] public string Plan;
            [DataMember(Name="实际完成与补充", Order=8)] public string Result;
            [DataMember(Name="任务名", Order=9)] public string Name;
            [DataMember(Name="计划来源", Order=10)] public string Source;
            [DataMember(Name="计划事项", Order=11)] public List<ExportItem> Items;
            [DataMember(Name="复盘已确认", Order=12)] public bool Reviewed;
            [DataMember(Name="计划项数", Order=13)] public int Planned;
            [DataMember(Name="勾选项数", Order=14)] public int Done;
            [DataMember(Name="工作结果", Order=17)] public string Achievement;
            [DataMember(Name="接续自任务ID", Order=18, EmitDefaultValue=false)] public string Previous;
            [DataMember(Name="连续任务组ID", Order=19, EmitDefaultValue=false)] public string Group;
            [DataMember(Name="整项任务预计分钟", EmitDefaultValue=false)] public decimal? Estimate;
        }

        internal int WriteExport(TextWriter writer)
        {
            var serializer = new DataContractJsonSerializer(typeof(ExportRow));
            using (MemoryStream line = new MemoryStream())
            {
                foreach (TaskEntry e in Entries)
                {
                    line.SetLength(0);
                    serializer.WriteObject(line, new ExportRow { Id = e.Id, Mode = e.ModeName, Start = e.Started.ToString("O", CultureInfo.InvariantCulture),
                        End = e.Ended.HasValue ? e.Ended.Value.ToString("O", CultureInfo.InvariantCulture) : null,
                        Status = e.StatusName, Category = e.StartCategoryName, FinalCategory = e.CategoryName, WorkSeconds = (decimal)e.WorkTicks / TimeSpan.TicksPerSecond,
                        Plan = e.Plan, Result = e.Result, Name = e.Title, Source = e.PlanLabel, Reviewed = e.Reviewed,
                        PlannedSeconds = e.PlannedMs / 1000m,
                        Achievement = e.AchievementLabel, Previous = e.PreviousRoundId, Group = e.RoundGroupId,
                        Planned = e.IncludedCount, Done = e.DoneCount, Estimate = e.TaskEstimateMinutes,
                        Items = e.Items.Select(item => new ExportItem { Text = item.Text, Done = item.Done,
                            Original = item.Original == item.Text ? null : item.Original, Cancelled = !item.Included, Added = item.Added,
                            Estimate = item.Change.Estimate, Actual = item.Change.Actual }).ToList() });
                    writer.WriteLine(Encoding.UTF8.GetString(line.GetBuffer(), 0, (int)line.Length));
                }
            }
            return Entries.Count;
        }
    }
}
