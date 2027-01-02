// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Security.Cryptography;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        void OpenFutureGrove()
        {
            OpenGardenAt(null);
        }
        void ShowFutureWhenReady(WalkSession session)
        {
            session.PendingFuture=false;
            PostWalk(session,new {kind="future-entry"});
        }

        // 只保留一次游览的只读展示值。宿主使用内部编号定位原计划，名称按主动显示请求读取。
        struct GardenClock
        {
            internal readonly string PlanId;
            internal readonly long DayMinutes, PlanMinutes;
            internal readonly int DayTrees, Trees, Growth;
            internal GardenClock(WorkStatistics work,TaskNotebook notes,DateTime now)
            {
                DayMinutes=work.OnDay(now)/TimeSpan.TicksPerMinute;
                DayTrees=work.TreesOnDay(now);Trees=work.TreeCount;
                var active=notes.Active;
                string id=active==null?null:active.PlannerId;
                PlanId=id;
                // 同名任务不合并。沿用工作记录对同一计划各轮重叠工时的计算。
                long ticks=id==null?0:work.GroupWorkTicks(notes.Entries.Where(e=>e.PlannerId==id).ToList());
                Growth=ticks>=WorkStatistics.TreeTicks?2:ticks>0?1:0;
                PlanMinutes=(long)Math.Ceiling(ticks/(double)TimeSpan.TicksPerMinute);
            }
            internal bool Same(GardenClock other)
            {
                return PlanId==other.PlanId&&DayMinutes==other.DayMinutes&&PlanMinutes==other.PlanMinutes&&
                    DayTrees==other.DayTrees&&Trees==other.Trees&&Growth==other.Growth;
            }
        }
        sealed class GardenPlot
        {
            internal readonly string Id, Start, Due;
            internal readonly int Category, Stage, Steps, Checked, Children, DoneChildren;
            internal readonly bool Major, Goal, Priority;
            internal readonly decimal? Estimate;
            internal readonly long Minutes;
            internal GardenPlot(PlanSummary s,ILookup<string,PlanSummary> children)
            {
                var p=s.Plan;
                Id=p.Id;Start=p.Begin;Due=p.Due;Category=p.Category;
                Stage=p.Done?3:s.Ticks>=TimeSpan.TicksPerMinute*25?2:s.Ticks>0?1:0;
                Major=p.Milestone;Goal=p.Scale==PlanScale.Year;Priority=p.Priority;Estimate=p.Estimate;
                Minutes=(long)Math.Ceiling(s.Ticks/(double)TimeSpan.TicksPerMinute);
                Steps=s.Steps.Count;Checked=s.Steps.Count(k=>k.Done);
                Children=children[p.Id].Count();DoneChildren=children[p.Id].Count(c=>c.Plan.Done);
            }
            internal GardenPlot(GardenPlot prev,GardenClock clock)
            {
                Id=prev.Id;Start=prev.Start;Due=prev.Due;Category=prev.Category;
                Stage=prev.Stage==3?3:clock.Growth;Minutes=clock.PlanMinutes;
                Major=prev.Major;Goal=prev.Goal;Priority=prev.Priority;Estimate=prev.Estimate;
                Steps=prev.Steps;Checked=prev.Checked;Children=prev.Children;DoneChildren=prev.DoneChildren;
            }
        }
        sealed class GardenSnapshot
        {
            internal readonly ulong Stamp;
            internal readonly DateTime Today;
            internal readonly int Version, Completed, Achieved, Trees;
            internal readonly string Filter;
            internal readonly GardenPlot[] Items, Goals;
            internal readonly object[] Days, Lamps;
            internal readonly double Progress;
            internal readonly bool Complete;
            internal readonly GardenClock Clock;
            readonly int todayDue,todayDone;
            internal GardenSnapshot(ulong stamp,int version,DateTime now,WorkStatistics work,ProjectBook book,
                string filter,List<PlanSummary> all,GardenClock clock)
            {
                Stamp=stamp;Version=version;Today=now;Filter=filter;Clock=clock;Trees=clock.Trees;
                var year=new PlanPeriod(now,PlanScale.Year);
                var today=new PlanPeriod(now,PlanScale.Day);
                var children=all.ToLookup(s=>s.Plan.Parent);
                var ordered=all.OrderBy(s=>s.Plan.Done?4:s.Plan.In(today)?0:
                    s.Plan.Overdue(now)?1:s.Plan.Begin!=null?2:3)
                    .ThenByDescending(s=>s.Plan.Priority).ThenBy(s=>s.Plan.Done?"":s.Plan.Due)
                    .ThenByDescending(s=>s.Plan.Completed).ThenBy(s=>s.Plan.Id,StringComparer.Ordinal);
                var items=new List<GardenPlot>();
                var goals=new List<GardenPlot>();
                var due=new int[14];var done=new int[14];
                var start=now.AddDays(-6);
                double progress=0;
                foreach(var s in ordered)
                {
                    var p=s.Plan;
                    var date=p.Done?PlanPeriod.Parse(p.Completed):p.Finish;
                    if(date.HasValue)
                    {
                        int index=(date.Value-start).Days;
                        if(index>=0&&index<14)(p.Done?done:due)[index]++;
                    }
                    if(p.Done)Completed++;
                    bool annual=p.Scale==PlanScale.Year&&(p.Begin==null||p.In(year));
                    bool included=filter==null||book.ResolveProjectionKey(p.ProjectId)==filter;
                    if(!annual&&!included)continue;
                    var item=new GardenPlot(s,children);
                    if(included)items.Add(item);
                    if(annual)
                    {
                        if(p.Done)Achieved++;
                        progress+=GoalProgress(s,children);
                        goals.Add(item);
                    }
                }
                Items=items.ToArray();Goals=goals.ToArray();
                Progress=Goals.Length==0?0:progress/Goals.Length;
                Complete=Items.Length>0&&Items.All(s=>s.Stage==3);
                Days=new object[14];Lamps=new object[14];
                todayDue=due[6];todayDone=done[6];
                for(int i=0;i<14;i++)
                {
                    var date=start.AddDays(i);
                    SetDay(i,date,work.OnDay(date)/TimeSpan.TicksPerMinute,work.TreesOnDay(date),due[i],done[i]);
                }
            }
            void SetDay(int i,DateTime date,long minutes,int trees,int due,int done)
            {
                Days[i]=new {offset=i-6,date=LocalFiles.Day(date),minutes,trees,due,done};
                Lamps[i]=new {minutes=Math.Min(180,30*((minutes+29)/30)),trees=trees>0?1:0,due=due>0?1:0};
            }
            // 计时跨分钟或跨越生长阈值时，只替换活跃计划和今天的日期标记。
            internal GardenSnapshot(GardenSnapshot prev,int version,GardenClock clock)
            {
                Stamp=prev.Stamp;Version=version;Today=prev.Today;Filter=prev.Filter;Clock=clock;Trees=clock.Trees;
                Progress=prev.Progress;Completed=prev.Completed;Complete=prev.Complete;Achieved=prev.Achieved;
                Items=Refresh(prev.Items,clock);Goals=Refresh(prev.Goals,clock);
                todayDue=prev.todayDue;todayDone=prev.todayDone;
                Days=(object[])prev.Days.Clone();Lamps=(object[])prev.Lamps.Clone();
                SetDay(6,Today,clock.DayMinutes,clock.DayTrees,todayDue,todayDone);
            }
            static GardenPlot[] Refresh(GardenPlot[] source,GardenClock clock)
            {
                if(clock.PlanId==null)return source;
                int index=Array.FindIndex(source,p=>p.Id==clock.PlanId);
                if(index<0)return source;
                var copy=(GardenPlot[])source.Clone();
                copy[index]=new GardenPlot(source[index],clock);
                return copy;
            }
        }

        // 版本只用于同一个窗口的缓存比较，不序列化、不写入个人配置。
        struct GardenStamp
        {
            internal ulong Value;
            internal void Mix(long n){unchecked{Value=(Value^(ulong)n)*1099511628211UL;}}
            internal void Mix(string s){Mix(s==null?-1:s.GetHashCode());}
            internal void Mix(bool b){Mix(b?1:0);}
        }
        ulong GardenRevision(WalkSession session,DateTime now)
        {
            var h=new GardenStamp();
            h.Mix(now.Ticks);h.Mix(session.Revision);h.Mix(settings.ProjectBook==null?0:settings.ProjectBook.Revision);
            var active=settings.Notebook.Active;
            if(active!=null)h.Mix(active.Id);
            h.Mix(settings.Planner.Items.Count);
            foreach(var p in settings.Planner.Items.Values)
            {
                h.Mix(p.Id);h.Mix(p.Title);h.Mix(p.Parent);h.Mix(p.ProjectId);h.Mix(p.Requires);h.Mix(p.SessionMinutes);
                h.Mix(p.Begin);h.Mix(p.Due);h.Mix(p.Pin);h.Mix(p.Completed);
                h.Mix((int)p.Scale);h.Mix(p.Category);h.Mix(p.Estimate.GetHashCode());
                h.Mix(p.Priority);h.Mix(p.Milestone);
                if(p.Lines!=null)foreach(var line in p.Lines){h.Mix(line.Key);h.Mix(line.Label);}
                h.Mix(-2);
                if(p.Checked!=null)foreach(var k in p.Checked)h.Mix(k);
                h.Mix(-3);
                if(p.Removed!=null)foreach(var k in p.Removed)h.Mix(k);
            }
            foreach(var e in settings.Notebook.Entries)
            {
                if(e.PlannerId==null)continue;
                h.Mix(e.Id);h.Mix(e.PlannerId);h.Mix(e.Started.UtcTicks);
                if(e!=active)h.Mix(e.WorkTicks);
                foreach(var item in e.Items)
                {
                    h.Mix(item.Key);h.Mix(item.Done);h.Mix(item.Included);h.Mix(item.Change.Restored);
                }
            }
            var timeline=settings.Work.Timeline;
            if(timeline!=null)
            {
                h.Mix(timeline.Spans.Count);
                foreach(var s in timeline.Spans.Values)
                {
                    if(s.TaskId==null||s.Category<0)continue;
                    h.Mix(s.TaskId);h.Mix(s.Start);
                    if(active==null||active.Id!=s.TaskId)h.Mix(s.End);
                }
            }
            return h.Value;
        }
        GardenSnapshot CurrentGarden(WalkSession session)
        {
            var now=DateTime.Today;
            var stamp=GardenRevision(session,now);
            var clock=new GardenClock(work,settings.Notebook,now);
            var snapshot=session.Garden;
            if(snapshot!=null&&snapshot.Stamp==stamp&&snapshot.Filter==session.FutureProject)
            {
                if(snapshot.Clock.Same(clock))return snapshot;
                return session.Garden=new GardenSnapshot(snapshot,++session.GardenGeneration,clock);
            }
            snapshot=new GardenSnapshot(stamp,++session.GardenGeneration,now,work,settings.ProjectBook??new ProjectBook(),
                session.FutureProject,PlanInsights.Summaries(settings,work),clock);
            // 仅缓存当前筛选。超过 8192 项时仍允许翻页，但不跨请求保留大数组。
            session.Garden=snapshot.Items.Length+snapshot.Goals.Length<=8192?snapshot:null;
            return snapshot;
        }

        object FutureView(WalkSession session,int requested,bool reveal,bool annual)
        {
            return GardenData(session,requested,reveal,annual,false);
        }
        // 仅主程序知道稳定计划号，网页只收到是否可返回及当页盆位。个人位置不参加同步和分享。
        string lastGardenId;
        DateTime lastGardenDay;
        bool gardenBookmarkLoaded;
        void RememberGardenPlot(string id,DateTime day)
        {
            if(gardenBookmarkLoaded && day==lastGardenDay && lastGardenId==id)return;
            gardenBookmarkLoaded=true;lastGardenId=id;lastGardenDay=day;
            if(store==null)return;
            try
            {
                string file=Path.Combine(store.DirectoryPath,"last-garden.protected");
                LocalFiles.SaveSecret(file,id==null?"":LocalFiles.Day(day)+"|"+id);
            }
            catch(Exception e)
            {
                if(!(e is IOException||e is UnauthorizedAccessException||e is CryptographicException||e is ArgumentException))throw;
            }
        }
        int LastGardenPlot(GardenSnapshot data)
        {
            if(!gardenBookmarkLoaded)
            {
                gardenBookmarkLoaded=true;
                if(store!=null)try
                {
                    string file=Path.Combine(store.DirectoryPath,"last-garden.protected");
                    if(File.Exists(file))
                    {
                        string[] fields=LocalFiles.ReadSecret(file).Split('|');
                        if(fields.Length==2 && fields[0]==LocalFiles.Day(data.Today) && fields[1].Length<=128)
                        {
                            lastGardenDay=data.Today;lastGardenId=fields[1];
                        }
                    }
                }
                catch(Exception e)
                {
                    if(!(e is IOException||e is UnauthorizedAccessException||e is CryptographicException||e is ArgumentException))throw;
                }
            }
            if(String.IsNullOrEmpty(lastGardenId))return -1;
            if(data.Today!=lastGardenDay||settings.Planner.Find(lastGardenId)==null)
            {
                RememberGardenPlot(null,data.Today);return -1;
            }
            return Array.FindIndex(data.Items,p=>p.Id==lastGardenId);
        }
        object GardenData(WalkSession session,int requested,bool reveal,bool annual,bool coast,int request=0,int known=0,bool resume=false)
        {
            var data=CurrentGarden(session);
            var list=annual?data.Goals:data.Items;
            const int size=8;
            int last=coast||annual?-1:LastGardenPlot(data);
            if(resume){requested=Math.Max(0,last)/size;reveal=false;}
            var cursor=coast?null:TrailFor(session);
            int focusSlot=-1;
            if(!coast&&!annual&&cursor.FocusRequested){
                int position=Array.FindIndex(list,x=>x.Id==cursor.Focus);
                if(position>=0){
                    requested=position/size;focusSlot=position%size;
                    RememberGardenPlot(cursor.Focus,data.Today);last=position;
                }else cursor.Notice=L("原计划已移除，已返回苗圃。","Plan removed. Back to the nursery.");
                reveal=false;cursor.FocusRequested=false;cursor.Focus=null;known=0;
            }
            int pages=Math.Max(1,(list.Length+size-1)/size),page=Math.Min(pages-1,Math.Max(0,requested));
            if(coast&&known==data.Version&&requested==page)return null;
            if(!coast&&known!=0&&known==session.FutureVersion&&session.FutureSnapshot==data.Version&&
                session.FutureSlots!=null&&page==session.FuturePage&&reveal==session.FutureReveal&&annual==session.FutureAnnual)return null;
            var items=list.Skip(page*size).Take(size).ToArray();
            bool gardenComplete=annual?list.Length>0&&list.Length==data.Achieved:data.Complete;
            int revision=session.Revision;
            // 主场景绝不接收名称、计划或项目标识、日期、工作说明和精确工时。
            if(coast)return new {kind="island",revision,request,version=data.Version,page,
                plots=items.Select(p=>new {stage=p.Stage,category=p.Category,major=p.Major}).ToArray(),
                days=data.Lamps,gardenComplete,progress=data.Progress};
            session.FutureSlots=items.Select(p=>p.Id).ToArray();session.FutureDay=data.Today;
            session.FutureStamps=items.Select(p=>GardenActionStamp(settings.Planner.Find(p.Id))).ToArray();
            session.FutureSnapshot=data.Version;session.FuturePage=page;session.FutureReveal=reveal;session.FutureAnnual=annual;
            int version=++session.FutureVersion;
            var plots=items.Select((p,i)=>new {
                slot=i,key=cursor.Token(p.Id),number=page*size+i+1,title=reveal&&!cursor.TrailNames?settings.Planner.Find(p.Id).Title:null,category=p.Category,
                stage=p.Stage,major=p.Major,goal=p.Goal,priority=p.Priority,start=p.Start,due=p.Due,minutes=p.Minutes,
                estimate=p.Estimate,steps=p.Steps,checkedSteps=p.Checked,sub=p.Children,doneSub=p.DoneChildren,
                queueable=!annual && !p.Major && p.Stage!=3 && (Notes.Active==null||Notes.Active.PlannerId!=p.Id),
                sessionMinutes=settings.Planner.Find(p.Id).SessionMinutes
            }).ToArray();
            var trail=annual?null:TrailPacket(cursor,data,reveal&&cursor.TrailNames);
            bool visitTrail=cursor.Visit&&!annual;cursor.Visit=false;
            string notice=cursor.Notice;cursor.Notice=null;
            return new {kind="future",version,revision,request,page,pages,reveal,annual,filtered=!annual&&data.Filter!=null,
                trail,visitTrail,focusSlot,notice,
                total=list.Length,plots,days=data.Days,gardenComplete,trees=data.Trees,completed=data.Completed,
                goals=data.Goals.Length,achieved=data.Achieved,progress=data.Progress,
                canReturn=last>=0,returnSlot=resume&&last>=0?last%size:-1};
        }
        static double GoalProgress(PlanSummary s,ILookup<string,PlanSummary> children)
        {
            if(s.Plan.Done)return 1d;
            var subs=children[s.Plan.Id].ToList();
            if(subs.Count!=0)return subs.Count(x=>x.Plan.Done)/(double)subs.Count;
            return s.Steps.Count==0?0:s.Steps.Count(x=>x.Done)/(double)s.Steps.Count;
        }
        void FutureCommand(WalkSession session,string command)
        {
            if(session.InitialSurface!=BreakSurface.Walk||!session.Rendered)return;
            var parts=command.Split('|');
            if(parts.Length==2&&parts[1]=="leave")
            {
                trailViews.Remove(session);
                session.FutureSlots=null;
                if(session.FutureProject!=null)session.Garden=null;
                session.FutureProject=null;return;
            }
            int n,version,request=0,known=0;
            if(parts.Length>=4&&parts.Length<=6&&parts[1]=="coast"&&WalkNumber(parts[2],Int32.MaxValue,out version)&&
                version==session.Revision&&WalkNumber(parts[3],100000,out n)&&
                (parts.Length<5||WalkNumber(parts[4],Int32.MaxValue,out request))&&
                (parts.Length<6||WalkNumber(parts[5],Int32.MaxValue,out known)))
            {
                var island=GardenData(session,n,false,false,true,request,known);
                if(island!=null)PostWalk(session,island);
                return;
            }
            if(parts.Length==2&&parts[1]=="explore"){session.FutureSlots=null;return;}
            if(parts.Length>=5&&parts.Length<=7&&(parts[1]=="read"||parts[1]=="readTrail"&&parts[4]=="0")&&WalkNumber(parts[2],100000,out n)&&
                (parts[3]=="0"||parts[3]=="1")&&(parts[4]=="0"||parts[4]=="1")&&
                (parts.Length<6||WalkNumber(parts[5],Int32.MaxValue,out request))&&
                (parts.Length<7||WalkNumber(parts[6],Int32.MaxValue,out known)))
            {
                var cursor=TrailFor(session);
                bool names=parts[1]=="readTrail"&&parts[3]=="1";
                if(cursor.TrailNames!=names)known=0;
                cursor.TrailNames=names;
                var view=GardenData(session,n,parts[3]=="1",parts[4]=="1",false,request,known);
                if(view!=null)PostWalk(session,view);
                return;
            }
            if(session.FutureSlots==null||parts.Length!=4||!Int32.TryParse(parts[2],out version)||
                version!=session.FutureVersion||!Int32.TryParse(parts[3],out n))return;
            string action=parts[1];
            if(action=="trailSettings"||action=="trailCollect"||action=="trailDisplay"||action=="trailPlot"){
                if(!session.FutureAnnual&&(!engine.IsBreak||engine.Remaining(DateTime.UtcNow)>10000))
                    TrailCommand(session,action,n);
                return;
            }
            if(action=="resume" && n>0 && !session.FutureAnnual)
                PostWalk(session,GardenData(session,0,false,false,false,n,0,true));
            else if(action=="mark"&&!session.FutureAnnual&&n>=0&&n<session.FutureSlots.Length){
                ScheduledPlan target;
                if(GardenValid(session,n,out target))RememberGardenPlot(target.Id,session.FutureDay);
                else RefreshChangedPlot(session);
            }
            else if((action=="queue"||action=="discuss")&&n>=0&&n<session.FutureSlots.Length)
            {
                ScheduledPlan p;
                if(!GardenValid(session,n,out p)||p.Done||
                   (action=="queue"&&(p.Milestone||session.FutureAnnual||(Notes.Active!=null&&Notes.Active.PlannerId==p.Id))))
                {
                    RefreshChangedPlot(session);
                    return;
                }
                if(engine.IsBreak&&(BreakRestEditorOpen||engine.Remaining(DateTime.UtcNow)<=10000)||
                   reminder!=null||settings.PendingReminder||duePane!=null)return;
                if(!session.FutureAnnual)RememberGardenPlot(p.Id,session.FutureDay);
                CloseWalk();RestoreAfterWalk();
                if(action=="discuss"){StartPlanChat(p.Title,null,p,null);return;}
                // 只预填，是否覆盖现有草案、启用记录以及何时开始，由原计时入口处理。
                C<RadioButton>("TimerNav").IsChecked=true;
                var prior=settings.NextWork;
                LaunchPlan(p,true);
                if(settings.NextWork!=null&&settings.NextWork!=prior&&settings.NextWork.PlannerId==p.Id)
                    Feedback(L("已备好下一项。计时未改变。","Next task ready. Timer unchanged."),false);
            }
            else if(action=="item"&&n>=0&&n<session.FutureSlots.Length)
            {
                ScheduledPlan p;
                if(!GardenValid(session,n,out p)){RefreshChangedPlot(session);return;}
                if(!session.FutureAnnual && session.FutureDay==DateTime.Today)RememberGardenPlot(p.Id,session.FutureDay);
                CloseWalk();RestoreAfterWalk();LocatePlan(p);PlanDetails(p);
            }
            else if(action=="day"&&n>=-6&&n<=7)
            {
                DateTime date=session.FutureDay.AddDays(n);
                CloseWalk();RestoreAfterWalk();GoPlanDay(date,null);
                if(n<0)OpenReflection(PlanScale.Day,date);
            }
            else if((action=="plan"||action=="create"||action=="review"||action=="annual"||action=="chat")&&n==0)
            {
                CloseWalk();RestoreAfterWalk();GoPlanDay(DateTime.Today,action=="create"?session.FutureProject:null);
                if(action=="plan")Assistant();
                else if(action=="chat")OpenPlanChat();
                else if(action=="review")OpenReflection(PlanScale.Day,DateTime.Today);
                else {if(action=="annual"){planScale=PlanScale.Year;DrawPlans(true);} NewPlan(null);}
            }
        }
    }
}
