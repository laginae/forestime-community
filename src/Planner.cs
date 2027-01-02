// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Runtime.Serialization;

namespace Forestime
{
    // 排期是本地日历日期。切换时区或进入夏令时不能将目标挪到前一天。
    public enum PlanScale { Day, Week, Month, Quarter, Year }

    public struct PlanPeriod
    {
        public DateTime Start, End;
        public PlanScale Scale;
        public int Days { get { return (End - Start).Days + 1; } }
        public PlanPeriod(DateTime date, PlanScale scale)
        {
            Scale = scale;
            Start = date.Date;
            if (scale == PlanScale.Week) Start = Start.AddDays(-((int)Start.DayOfWeek + 6) % 7);
            if (scale >= PlanScale.Month)
            {
                int size = Months(scale);
                Start = new DateTime(date.Year, (date.Month - 1) / size * size + 1, 1);
            }
            End = Advance(Start, scale, 1).AddDays(-1);
        }
        static int Months(PlanScale s) { return s == PlanScale.Year ? 12 : s == PlanScale.Quarter ? 3 : 1; }
        public static DateTime Advance(DateTime date, PlanScale s, int n)
        {
            return s >= PlanScale.Month ? date.AddMonths(n * Months(s)) : date.AddDays(s == PlanScale.Week ? 7 * n : n);
        }
        public static DateTime? Parse(string value)
        {
            DateTime d;
            return DateTime.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out d)
                ? d : (DateTime?)null;
        }
        public static readonly DateTime First = new DateTime(1900, 1, 1);
        public static readonly DateTime Last = new DateTime(2200, 12, 31);
    }

    [DataContract]
    public sealed class ScheduledPlan
    {
        [DataMember] public string Id = Guid.NewGuid().ToString("N");
        [DataMember] public string Title;
        [DataMember(EmitDefaultValue=false)] public string ProjectId, Parent, Requires;
        [DataMember(EmitDefaultValue=false)] public string Begin, Due, FirstBegin, FirstDue, Completed, Pin;
        [DataMember] public PlanScale Scale;
        [DataMember] public int Category;
        [DataMember] public int SessionMinutes = 25;
        [DataMember(EmitDefaultValue=false)] public decimal? Estimate;
        [DataMember(EmitDefaultValue=false)] public bool Priority, Milestone;
        [DataMember(EmitDefaultValue=false)] public int Moves;
        [DataMember(EmitDefaultValue=false)] public List<PlanLink> Lines;
        [DataMember(EmitDefaultValue=false)] public List<string> Checked;
        // 显式从本计划移除的行不能因历史轮次仍有原文而复活。
        [DataMember(EmitDefaultValue=false)] public List<string> Removed;
        public bool Done { get { return Completed != null; } }
        public DateTime? Start { get { return PlanPeriod.Parse(Begin); } }
        public DateTime? Finish { get { return PlanPeriod.Parse(Due); } }
        public ScheduledPlan Copy() { return LocalFiles.Parse<ScheduledPlan>(LocalFiles.Json(this)); }
        public bool In(PlanPeriod period)
        {
            var pin = PlanPeriod.Parse(Pin);
            return (Start <= period.End && Finish >= period.Start) || (pin >= period.Start && pin <= period.End);
        }
        public bool Overdue(DateTime day) { return !Done && Finish < day.Date; }
        public void Schedule(DateTime? start, DateTime? end)
        {
            start = start ?? end;
            end = end ?? start;
            if (start > end || start < PlanPeriod.First || end > PlanPeriod.Last || (Milestone && start != end))
                throw new ArgumentException("请检查起止日期，里程碑只用一天。");
            string a = start.HasValue ? LocalFiles.Day(start.Value) : null;
            string b = end.HasValue ? LocalFiles.Day(end.Value) : null;
            if (a == Begin && b == Due) return;
            if (FirstBegin != null) Moves++;
            else { FirstBegin = a; FirstDue = b; }
            Begin = a; Due = b; Pin = null;
        }
        public bool Valid()
        {
            if (!CloudData.GuidKey(Id) || String.IsNullOrWhiteSpace(Title) || Title.Length > TaskNotebook.NameLimit ||
                Category < 0 || Category >= WorkStatistics.CategoryNames.Length || SessionMinutes < 1 || SessionMinutes > 5999 ||
                Estimate < 0 || Estimate > 1000000 || !Enum.IsDefined(typeof(PlanScale), Scale) ||
                (Parent != null && (!CloudData.GuidKey(Parent) || Parent == Id)) ||
                (Requires != null && (!CloudData.GuidKey(Requires) || Requires == Id))) return false;
            foreach (var date in new[] { Begin, Due, FirstBegin, FirstDue, Pin, Completed })
                if (date != null && (!LocalFiles.IsDay(date) || PlanPeriod.Parse(date) < PlanPeriod.First || PlanPeriod.Parse(date) > PlanPeriod.Last)) return false;
            if (Start.HasValue != Finish.HasValue || Start > Finish || (Milestone && Start != Finish) ||
                (FirstBegin == null) != (FirstDue == null) || PlanPeriod.Parse(FirstBegin) > PlanPeriod.Parse(FirstDue)) return false;
            var keys = new HashSet<string>();
            return (Lines == null || (Lines.All(l => l != null && !String.IsNullOrWhiteSpace(l.Key) && keys.Add(l.Key) &&
                !String.IsNullOrWhiteSpace(l.Label) && l.Label.IndexOfAny(new[]{'\r','\n'}) < 0) &&
                Lines.Sum(l => (long)l.Label.Length + 2) <= TaskNotebook.PlanLimit + 2)) &&
                (Checked == null || Checked.All(keys.Contains));
        }
    }

    [DataContract]
    public sealed class PlannerBook
    {
        [DataMember] public Dictionary<string,ScheduledPlan> Items = new Dictionary<string,ScheduledPlan>();
        // 这是本机排程视图的选择，只保存日期和稳定 ID。不会改变任务本身的重点、起止日或勾选。
        [DataMember(EmitDefaultValue=false)] internal Dictionary<string,List<string>> DailyChoices;
        // 只持有计划引用。晨间显示从现有计划读取，未选择复制的日志内容不会进入此处。
        [DataMember(EmitDefaultValue=false)] internal string ReviewFocusDay,ReviewFocusId;
        [DataMember(EmitDefaultValue=false)] internal Dictionary<string,string> AdoptedActions;
        internal ScheduledPlan ReviewedPriority(DateTime day)
        {
            if(ReviewFocusDay!=LocalFiles.Day(day))return null;
            var p=Find(ReviewFocusId);
            return p!=null&&!p.Milestone&&!p.Done&&p.In(new PlanPeriod(day,PlanScale.Day))?p:null;
        }
        [DataMember(EmitDefaultValue=false)] internal int DailyMinutes;
        internal List<string> Chosen(DateTime day)
        {
            List<string> ids;
            if(DailyChoices==null||!DailyChoices.TryGetValue(LocalFiles.Day(day),out ids)||ids==null)
                return new List<string>();
            var period=new PlanPeriod(day,PlanScale.Day);
            return ids.Where(id=>{var p=Find(id);return p!=null&&!p.Milestone&&p.In(period);})
                .Distinct(StringComparer.Ordinal).Take(3).ToList();
        }
        internal void Choose(DateTime day,IEnumerable<string> selection)
        {
            var ids=selection.Distinct(StringComparer.Ordinal).ToList();
            var period=new PlanPeriod(day,PlanScale.Day);
            if(day.Date<PlanPeriod.First||day.Date>PlanPeriod.Last||ids.Count>3||
                ids.Any(id=>{var p=Find(id);return p==null||p.Milestone||!p.In(period);}))
                throw new ArgumentException("Invalid daily selection");
            if(DailyChoices==null)DailyChoices=new Dictionary<string,List<string>>();
            string key=LocalFiles.Day(day);
            if(ids.Count==0)DailyChoices.Remove(key);else DailyChoices[key]=ids;
        }
        public ScheduledPlan Find(string id)
        {
            ScheduledPlan value;
            return id != null && Items.TryGetValue(id,out value) ? value : null;
        }
        internal void Normalize()
        {
            if (Items == null) Items = new Dictionary<string,ScheduledPlan>();
            if(!LocalFiles.IsDay(ReviewFocusDay)||Find(ReviewFocusId)==null)ReviewFocusDay=ReviewFocusId=null;
            if(AdoptedActions!=null){
                foreach(var key in AdoptedActions.Keys.ToArray())
                    if(key.Length!=64||!key.All(Uri.IsHexDigit)||Find(AdoptedActions[key])==null)AdoptedActions.Remove(key);
                if(AdoptedActions.Count==0)AdoptedActions=null;
            }
            if(DailyMinutes<5||DailyMinutes>1440)DailyMinutes=0;
            if(DailyChoices!=null)
            {
                foreach(string key in DailyChoices.Keys.ToArray())
                {
                    var ids=DailyChoices[key];
                    if(!LocalFiles.IsDay(key)||ids==null){DailyChoices.Remove(key);continue;}
                    var safe=ids.Where(x=>CloudData.GuidKey(x)).Distinct(StringComparer.Ordinal).Take(3).ToList();
                    if(safe.Count==0)DailyChoices.Remove(key);else DailyChoices[key]=safe;
                }
            }
            foreach (var pair in Items)
                if (pair.Value == null || pair.Key != pair.Value.Id || !pair.Value.Valid())
                    throw new System.IO.InvalidDataException("计划数据无效，请从备份恢复。");
        }
        // 只对只读预览操作。原始 JSON 和其他条目的依赖标识保留，保存仍执行严格校验。
        internal string[] IsolateInvalid()
        {
            var invalid = new List<string>();
            if (Items == null) return invalid.ToArray();
            foreach (var pair in Items)
            {
                var item = pair.Value;
                if (item == null || pair.Key != item.Id || !item.Valid()) invalid.Add(pair.Key);
            }
            foreach (string key in invalid) Items.Remove(key);
            return invalid.ToArray();
        }
        public bool Cycle(ScheduledPlan plan)
        {
            var seen = new HashSet<string>();
            var todo = new Stack<string>();
            todo.Push(plan.Parent); todo.Push(plan.Requires);
            while (todo.Count != 0)
            {
                string key = todo.Pop();
                if (key == plan.Id) return true;
                var other = Find(key);
                if (other == null || !seen.Add(key)) continue;
                todo.Push(other.Parent); todo.Push(other.Requires);
            }
            return false;
        }
        public void Put(ScheduledPlan plan)
        {
            if (!plan.Valid()) throw new ArgumentException("请检查计划名称、日期、清单和时长。");
            if (Cycle(plan)) throw new ArgumentException("上级目标或前置任务形成了循环。");
            Items[plan.Id] = plan;
        }
    }

    // 改期只计算副本。日期按整天处理，原先同日交接的任务仍允许同日开始。
    // 前置任务留有富余时先消耗富余；整体平移阶段时只带动原范围内的子计划。
    internal sealed class PlanShift
    {
        internal sealed class Row
        {
            internal ScheduledPlan Before, After;
            internal string Original, Applied;
            internal bool Child;
            internal Row(ScheduledPlan before,ScheduledPlan after,bool child)
            {
                Before=before;After=after;Child=child;
                Original=LocalFiles.Json(before);
                Applied=LocalFiles.Json(after);
            }
        }
        internal readonly List<Row> Rows = new List<Row>();
        internal bool Overflow;
        internal int Waiting;
        string[] scope;
        // 预览中即使只有一条色带会移动，也保留相邻目标、前置和子任务的快照。
        // 另一窗口改了依赖关系或新增后续项后，不能继续套用旧预览或旧撤销。
        static string[] Related(PlannerBook book,IEnumerable<ScheduledPlan> changed)
        {
            var ids=new HashSet<string>(changed.Select(p=>p.Id));
            var refs=new HashSet<string>(changed.SelectMany(p=>new[]{p.Parent,p.Requires}).Where(x=>x!=null));
            return book.Items.Values.Where(x=>ids.Contains(x.Id)||refs.Contains(x.Id)||ids.Contains(x.Parent)||ids.Contains(x.Requires))
                .OrderBy(x=>x.Id,StringComparer.Ordinal).Select(x=>LocalFiles.Json(x)).ToArray();
        }
        IEnumerable<ScheduledPlan> Affected(){return Rows.SelectMany(r=>new[]{r.Before,r.After});}
        internal static PlanShift Preview(PlannerBook book,ScheduledPlan original,ScheduledPlan change)
        {
            if(original==null || change==null || original.Done || original.Id!=change.Id || !change.Valid() || book.Cycle(change))
                throw new ArgumentException("请重新检查计划、日期和依赖关系。");
            var result=new PlanShift();
            result.Rows.Add(new Row(original,change,false));
            if(!change.Finish.HasValue){result.scope=Related(book,result.Affected());return result;}
            // 建立有向图并按拓扑次序结算。一个子项同时引用上级和前置时只处理一次。
            var graph=new Dictionary<string,List<ScheduledPlan>>(StringComparer.Ordinal);
            var degree=new Dictionary<string,int>(StringComparer.Ordinal);
            var queue=new Queue<ScheduledPlan>();
            foreach(var item in book.Items.Values)
            {
                int n=0;
                foreach(string id in new[]{item.Parent,item.Requires}.Distinct())
                {
                    if(book.Find(id)==null)continue;
                    List<ScheduledPlan> links;
                    if(!graph.TryGetValue(id,out links))graph[id]=links=new List<ScheduledPlan>();
                    links.Add(item);n++;
                }
                degree[item.Id]=n;
                if(n==0)queue.Enqueue(item);
            }
            var shifted=new Dictionary<string,Row>(StringComparer.Ordinal){{original.Id,result.Rows[0]}};
            while(queue.Count>0)
            {
                var p=queue.Dequeue();
                List<ScheduledPlan> children;
                if(graph.TryGetValue(p.Id,out children))
                    foreach(var c in children)if(--degree[c.Id]==0)queue.Enqueue(c);
                if(p.Id==original.Id||p.Done)continue;
                Row prev,parent;
                shifted.TryGetValue(p.Requires??"",out prev);
                shifted.TryGetValue(p.Parent??"",out parent);
                if(prev==null && parent==null)continue;
                if(!p.Start.HasValue){result.Waiting++;continue;}
                int delta=0;
                bool child=false;
                if(parent!=null && parent.Before.Start.HasValue && parent.After.Start.HasValue &&
                   p.Start>=parent.Before.Start && p.Finish<=parent.Before.Finish)
                {
                    int shift=(parent.After.Start.Value-parent.Before.Start.Value).Days;
                    if(shift!=0 && shift==(parent.After.Finish.Value-parent.Before.Finish.Value).Days)
                    {delta=shift;child=true;}
                }
                // 整体提前时只平移阶段内的子项，不主动拉早独立后续任务。
                // 外部前置尚未完成时，保持跨日交接或原来的同日交接。
                var before=prev!=null?prev.Before:book.Find(p.Requires);
                var after=prev!=null?prev.After:before;
                if(after!=null&&!after.Done&&after.Finish.HasValue&&
                    (delta<0||prev!=null&&(!before.Finish.HasValue||after.Finish>before.Finish)))
                {
                    bool nextDay=before.Finish.HasValue&&p.Start>before.Finish;
                    int earliest=(after.Finish.Value-p.Start.Value).Days+(nextDay?1:0);
                    // 不用一次关联改期修复既有且未变化的冲突。
                    if(prev==null||after.Finish<=before.Finish)earliest=Math.Min(0,earliest);
                    if(earliest>delta){delta=earliest;child=false;}
                }
                if(delta==0)continue;
                if((PlanPeriod.Last-p.Finish.Value).Days<delta||(PlanPeriod.First-p.Start.Value).Days>delta){result.Overflow=true;continue;}
                var copy=p.Copy();
                copy.Schedule(p.Start.Value.AddDays(delta),p.Finish.Value.AddDays(delta));
                var edit=new Row(p,copy,child);
                shifted[p.Id]=edit;
                result.Rows.Add(edit);
            }
            result.scope=Related(book,result.Affected());
            return result;
        }
        internal bool Matches(PlannerBook book)
        {
            if(scope==null||!scope.SequenceEqual(Related(book,Affected())))return false;
            if(Rows.Any(r=>book.Find(r.Before.Id)==null || LocalFiles.Json(book.Find(r.Before.Id))!=r.Original ||
                LocalFiles.Json(r.After)!=r.Applied))return false;
            var root=Rows[0];
            var fresh=Preview(book,book.Find(root.Before.Id),root.After);
            return Overflow==fresh.Overflow&&Waiting==fresh.Waiting&&Rows.Count==fresh.Rows.Count &&
                Rows.Select(r=>r.Applied).OrderBy(x=>x,StringComparer.Ordinal)
                    .SequenceEqual(fresh.Rows.Select(r=>r.Applied).OrderBy(x=>x,StringComparer.Ordinal));
        }
        internal Action Commit(PlannerBook book,bool cascade,bool keepEditorFields=false)
        {
            if(!Matches(book)||cascade&&Overflow)throw new ArgumentException("计划或依赖已变化，请重新预览。");
            var batch=Rows.Take(cascade?Rows.Count:1).ToList();
            // 完成全部检查才写入，不会在一半时拒绝后续项。
            foreach(var row in batch)book.Items[row.After.Id]=row.After;
            var savedScope=Related(book,Affected());
            return delegate {
                if(!savedScope.SequenceEqual(Related(book,Affected()))||
                   batch.Any(r=>book.Find(r.After.Id)==null||LocalFiles.Json(book.Find(r.After.Id))!=r.Applied))
                    throw new ArgumentException("排期之后有其他修改，已保留当前版本。");
                foreach(var row in batch)
                {
                    var prior=LocalFiles.Parse<ScheduledPlan>(row.Original);
                    if(keepEditorFields && row==batch[0])
                    {
                        var restored=row.After.Copy();
                        restored.Begin=prior.Begin;restored.Due=prior.Due;
                        restored.Milestone=prior.Milestone;restored.Parent=prior.Parent;restored.Requires=prior.Requires;
                        restored.FirstBegin=prior.FirstBegin;restored.FirstDue=prior.FirstDue;
                        restored.Pin=prior.Pin;restored.Moves=prior.Moves;prior=restored;
                    }
                    book.Items[prior.Id]=prior;
                }
            };
        }
    }

    public sealed class ScheduledStep
    {
        public string Key, Text;
        public bool Done, Recorded;
    }

    // 用计划编号查找轮次，勾选状态沿用工作记录的逐行标识。绝不按任务名猜测关联。
    public sealed class PlanSummary
    {
        public readonly ScheduledPlan Plan;
        public readonly List<TaskEntry> Rounds;
        public readonly long Ticks;
        public readonly List<ScheduledStep> Steps = new List<ScheduledStep>();
        // 更正工时归属时，跨计划带来的陌生步骤只在原轮次中保留。
        // 旧记录的默认键含任务正文。用轮次号和行号限定作用范围，避免复制正文或误伤后来新增的同名步骤。
        const string ForeignPrefix = "@relinked/";
        static string ForeignLine(TaskEntry e,PlanItem item)
        {
            return ForeignPrefix+e.Id+"/"+item.Index.ToString(System.Globalization.CultureInfo.InvariantCulture);
        }
        internal static ScheduledPlan WithCorrectedLinks(ScheduledPlan target,IEnumerable<TaskEntry> existing,IEnumerable<TaskEntry> incoming)
        {
            var removed=new HashSet<string>(target.Removed??new List<string>(),StringComparer.Ordinal);
            var known=new HashSet<string>((target.Lines??new List<PlanLink>()).Select(x=>x.Key),StringComparer.Ordinal);
            foreach(var row in existing)
                foreach(var item in row.Items)
                    if(!removed.Contains(ForeignLine(row,item)))known.Add(item.Key);
            var added=new List<string>();
            foreach(var row in incoming)
                foreach(var item in row.Items)
                {
                    if(known.Contains(item.Key))continue;
                    var marker=ForeignLine(row,item);
                    if(removed.Add(marker))added.Add(marker);
                }
            if(added.Count==0)return target;
            var copy=target.Copy();
            if(copy.Removed==null)copy.Removed=new List<string>();
            copy.Removed.AddRange(added);
            return copy;
        }
        public PlanSummary(ScheduledPlan plan, IEnumerable<TaskEntry> rounds, Func<IList<TaskEntry>,long> measure)
        {
            Plan = plan;
            Rounds = rounds.OrderBy(r => r.Started).ThenBy(r => r.Id, StringComparer.Ordinal).ToList();
            Ticks = Rounds.Count == 0 ? 0 : measure(Rounds);
            var excluded = new HashSet<string>(plan.Removed ?? new List<string>());
            var progress = excluded.Any(k=>k!=null&&k.StartsWith(ForeignPrefix,StringComparison.Ordinal))
                ? PlanProgress.ResolveLinkedGroup(Rounds,(r,i)=>excluded.Contains(ForeignLine(r,i)))
                : PlanProgress.ResolveGroup(Rounds);
            var manual = new HashSet<string>(plan.Checked ?? new List<string>());
            foreach (var link in plan.Lines ?? new List<PlanLink>())
            {
                PlanItemStatus status;
                progress.TryGetValue(link.Key, out status);
                excluded.Add(link.Key);
                if (status != null && status.Done == null) continue;
                bool recorded = status != null && status.Done == true;
                // 在计划页改名时保留该行身份。旧轮次的编辑只覆盖该轮看到的原标签。
                string text = status != null && status.Item.Text != status.Item.Original &&
                    link.Label == status.Item.Original ? status.Item.Text : link.Label;
                Steps.Add(new ScheduledStep { Key = link.Key, Text = text, Recorded = recorded, Done = recorded || manual.Contains(link.Key) });
            }
            foreach (var pair in progress.Where(p => !excluded.Contains(p.Key) && p.Value.Done.HasValue))
                Steps.Add(new ScheduledStep { Key = pair.Key, Text = pair.Value.Item.Text, Recorded = pair.Value.Done == true, Done = pair.Value.Done == true });
        }
        public void EditLines(ScheduledPlan target, string text)
        {
            var labels=(text??"").Split('\n').Select(s=>s.Trim()).Where(s=>s.Length>0).ToList();
            var lookup = Steps.GroupBy(l => l.Text).ToDictionary(g => g.Key, g => new Queue<ScheduledStep>(g));
            var matched=labels.Select(label=>{
                Queue<ScheduledStep> q;
                return lookup.TryGetValue(label,out q) && q.Count>0 ? q.Dequeue() : null;
            }).ToArray();
            // 先匹配确切名称（包括重排、同名多行）。只在同位置有唯一未完成行被改名时保留编号。
            // 不能将历史勾选错移给同位置新写入的任务。
            if(matched.Length==Steps.Count && matched.Count(s=>s==null)==1)
            {
                int n=Array.FindIndex(matched,s=>s==null);
                if(!Steps[n].Done&&!matched.Contains(Steps[n]))matched[n]=Steps[n];
            }
            var items = new List<PlanLink>();
            var keep = new HashSet<string>();
            var checks = new List<string>();
            for(int i=0;i<labels.Count;i++)
            {
                var existing=matched[i];
                string key = existing == null ? Guid.NewGuid().ToString("N") : existing.Key;
                keep.Add(key);
                items.Add(new PlanLink { Key = key, Label = labels[i] });
                if (existing != null && existing.Done && !existing.Recorded) checks.Add(key);
            }
            var old = new HashSet<string>(target.Removed ?? new List<string>());
            old.ExceptWith(keep);
            foreach (var step in Steps.Where(s => !keep.Contains(s.Key))) old.Add(step.Key);
            target.Removed = old.ToList();
            target.Lines = items; target.Checked = checks;
        }
        public NextWorkDraft Draft()
        {
            var last = Rounds.LastOrDefault();
            var links = Steps.Where(s => !s.Done).Select(s => new PlanLink { Label = s.Text, Key = s.Key }).ToList();
            var time = TimeSpan.FromMinutes(Plan.SessionMinutes);
            return new NextWorkDraft {
                PlannerId = Plan.Id, Name = Plan.Title, InheritedTitle = Plan.Title, Category = Plan.Category, RemainingPlanOnly=true,
                Plan = String.Join(Environment.NewLine, links.Select(l => l.Label)), Links = links,
                ProjectChoice = ProjectChoice.ForProject(Plan.ProjectId, true),
                Duration = ((int)time.TotalHours).ToString("00") + ":" + time.Minutes.ToString("00") + ":00",
                PreviousRoundId = last == null ? null : last.Id, RoundGroupId = last == null ? null : last.RoundKey,
                TaskEstimateMinutes = Plan.Estimate
            };
        }
    }
}
