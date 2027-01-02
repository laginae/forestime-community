// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using Forestime;

static class PlannerTests
{
    static int checks;
    static void Check(bool valid,string label){checks++; if(!valid)throw new Exception(label);}
    static void Bad(Action run,string label)
    {
        try{run();}catch(ArgumentException){Check(true,label);return;}
        throw new Exception(label);
    }
    internal static int Run(string directory)
    {
        var date=new DateTime(2028,2,29);
        var week=new PlanPeriod(new DateTime(2027,1,1),PlanScale.Week);
        Check(week.Start==new DateTime(2026,12,28)&&week.End==new DateTime(2027,1,3),"ISO week crosses year");
        Check(new PlanPeriod(date,PlanScale.Day).Days==1,"one day");
        Check(new PlanPeriod(date,PlanScale.Month).Days==29,"leap month");
        Check(new PlanPeriod(date,PlanScale.Quarter).Days==91,"leap Q1");
        Check(new PlanPeriod(date,PlanScale.Year).Days==366,"leap year");
        Check(PlanPeriod.Advance(date,PlanScale.Year,1)==new DateTime(2029,2,28),"clamp leap day");
        var state=new SavedState();state.PrepareMottos();
        bool duplicate;
        var pid=state.EnsureProjectBook().CreateProject("sample-private",1,1,out duplicate).Id;
        var stats=new WorkStatistics(state.Work,TimeZoneInfo.Utc);
        var plans=state.Planner;
        var first=new ScheduledPlan{Title="Draft",ProjectId=pid,Estimate=50};
        var second=new ScheduledPlan{Title="Draft",Parent=first.Id};
        plans.Put(first);plans.Put(second);
        Check(plans.Items.Count==2,"identical names are different tasks");
        var bad=first.Copy();bad.Requires=second.Id;
        Bad(()=>plans.Put(bad),"parent/dependency cycle");
        Check(!second.In(week),"unscheduled not current week");
        Bad(()=>first.Schedule(date,date.AddDays(-1)),"reject negative duration");
        first.Schedule(date,date.AddDays(1));
        Check(first.In(new PlanPeriod(date.AddDays(1),PlanScale.Month)),"date intersection");
        first.Schedule(date.AddDays(8),date.AddDays(10));
        Check(first.FirstBegin=="2028-02-29" && first.FirstDue=="2028-03-01" && first.Moves==1,"original schedule");
        Check(first.Overdue(date.AddDays(11))&&!first.Overdue(date.AddDays(10)),"inclusive deadline");
        first.Pin=LocalFiles.Day(date);
        Check(first.In(new PlanPeriod(date,PlanScale.Day)),"pin without moving");
        first.Schedule(null,null);
        Check(first.FirstBegin=="2028-02-29" && first.Begin==null && first.Pin==null,"unschedule safely");
        second.Milestone=true;
        Bad(()=>second.Schedule(date,date.AddDays(1)),"one-day milestone");
        var empty=new PlanSummary(first,new TaskEntry[0],stats.GroupWorkTicks);
        empty.EditLines(first,"same\nsame\nlast");
        Check(first.Lines.Select(l=>l.Key).Distinct().Count()==3,"repeat labels retain IDs");
        var round=new TaskEntry{Id=Guid.NewGuid().ToString("N"),PlannerId=first.Id,Plan="same\nsame\nlast",Started=DateTimeOffset.Now,Outcome=NoteOutcome.Finished};
        round.UseLinks(first.Lines);
        round.Items[0].Done=true;
        var current=new PlanSummary(first,new[]{round},stats.GroupWorkTicks);
        var next=current.Draft();
        Check(next.Plan=="same\r\nlast"&&next.Links[0].Key==first.Lines[1].Key,"remaining same-label item");
        var after=new TaskEntry{Id=Guid.NewGuid().ToString("N"),PlannerId=first.Id,Plan=next.Plan,Started=round.Started.AddHours(1),Outcome=NoteOutcome.Finished};
        after.UseLinks(next.Links);after.Items[0].Done=true;
        var together=new[]{round,after};
        var updated=new PlanSummary(first,together,stats.GroupWorkTicks);
        Check(updated.Steps.Count(s=>s.Done)==2 && updated.Draft().Plan=="last","dedupe across rounds");
        after.Adjust(1,"revised",false,null,null);
        after.AppendPlanItems("extra");
        updated=new PlanSummary(first,together,stats.GroupWorkTicks);
        Check(updated.Draft().Plan=="revised\r\nextra","later changes and supplementary steps");
        updated.EditLines(first,"same\nsame\nextra");
        Check(new PlanSummary(first,together,stats.GroupWorkTicks).Draft().Plan=="extra"&&round.Plan=="same\nsame\nlast","no resurrection, do not rewrite past");
        var origin=date.AddHours(9);
        for(int n=0;n<2;n++)
        {
            var task=together[n];task.WorkTicks=TimeSpan.FromMinutes(n==0?40:30).Ticks;
            var span=new WorkSpan{Id=Guid.NewGuid().ToString("N"),TaskId=task.Id,Category=1,Day="2028-02-29",EndDay="2028-02-29",
                Start=origin.AddMinutes(30*n).Ticks,End=origin.AddMinutes(30*n).Ticks+task.WorkTicks};
            state.Work.Timeline.Spans.Add(span.Id,span);
        }
        Check(new PlanSummary(first,together,stats.GroupWorkTicks).Ticks==TimeSpan.TicksPerHour,"union for overlapping sessions");
        var db=new DiaryBook();
        var local=CloudData.Capture(state,db,false);
        string key="scheduled/"+first.Id;
        Check(!local.ContainsKey(key),"local only by default");
        state.SyncPlanner=true;
        var shared=CloudData.Capture(state,db,false);
        Check(shared.ContainsKey(key)&&!CloudData.ContainsProjectMetadataLeak(shared,state.ProjectBook),"scheduled without project metadata");
        string one=Guid.NewGuid().ToString("N"),two=Guid.NewGuid().ToString("N");
        var a=new CloudReplica();var b=new CloudReplica();
        a.Set(key,shared[key],one);
        var revision=a.Rows[key].Single();
        CloudData.Validate(revision,one,false);
        var other=new SavedState();other.PrepareMottos();
        CloudData.Apply(other,db,a,CloudData.Capture(other,db,false),false);
        Check(other.Planner.Items.Count==0,"opt-out blocks incoming plans");
        other.SyncPlanner=true;
        CloudData.Apply(other,db,a,CloudData.Capture(other,db,false),false);
        Check(other.Planner.Find(first.Id).Title==first.Title,"opt-in receives plan");
        var copy=other.Planner.Find(first.Id);copy.Title="Different";
        b.Set(key,LocalFiles.Json(copy),two);
        a.Accept(b.Rows[key].Single());
        Check(a.Conflicts(false).Contains(key),"offline text conflict preserved");
        var selected=a.Rows[key].First(r=>r.Writer==two);
        a.Resolve(key,selected,one);
        CloudData.Apply(state,db,a,shared,false);
        Check(state.Planner.Find(first.Id).ProjectId==pid&&state.Planner.Find(first.Id).Title=="Different","resolve without losing local tag");
        CloudData.Remember(a,CloudData.Capture(state,db,false),false);
        state.SyncPlanner=false;
        a.Observe(CloudData.Capture(state,db,false),one,false,new HashSet<string>(),false);
        Check(a.Rows[key].Single().Value!=null,"disabling sync never emits tombstone");
        var store=new StateStore(Path.Combine(directory,"schedule"));
        state.Notebook.Entries.AddRange(together);
        Check(store.Save(state),"persist plan");
        var saved=store.Load();
        Check(saved.Planner.Items.Count==2 && saved.Notebook.Entries.All(r=>r.PlannerId==first.Id),"links restored");
        var legacy=new SavedState {Planner=null};legacy.Notebook.Entries.Add(round);
        Check(store.Save(legacy)&&store.Load().Planner.Items.Count==0,"legacy upgrade never invents plans");
        return checks;
    }
}
