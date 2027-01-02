// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using Forestime;
static class PlanInsightsTests
{
    static int checks;
    static void Check(bool valid,string what){checks++;if(!valid)throw new Exception(what);}
    static void Reject(Action action,string what)
    {
        bool bad=false;
        try { action(); }catch(ArgumentException){bad=true;}catch(FormatException){bad=true;}
        Check(bad,what);
    }
    internal static int Run()
    {
        var monday=new DateTime(2027,1,4);
        var state=new SavedState();
        var store=state.Planner;
        var p=new ScheduledPlan{Title="private goal",Estimate=50,ProjectId="local project",Scale=PlanScale.Year};
        p.Schedule(monday,monday.AddDays(180));store.Put(p);
        var item=new ScheduledPlan{Title="private child",Estimate=75,Parent=p.Id};
        item.Schedule(monday,monday);store.Put(item);
        var earlier=new ScheduledPlan{Title="private old",Estimate=45,Priority=true};
        earlier.Schedule(monday.AddDays(-3),monday.AddDays(-1));store.Put(earlier);
        var stats=new WorkStatistics(state.Work,TimeZoneInfo.Utc);
        Check(new PlanInsights(state,stats,monday).Capacity==100,"fallback capacity");
        foreach(int i in Enumerable.Range(1,5))state.Work.Days[LocalFiles.Day(monday.AddDays(-i))]=new long[]{0,0,0,(i==5?900:i*50)*TimeSpan.TicksPerMinute};
        var profile=new PlanInsights(state,stats,monday);
        Check(profile.Capacity==120&&profile.ActiveDays==5,"28-day median allowance robust to outlier");
        Check(profile.Leaves.Count()==2,"do not double budget parent");
        var days=PlanInsights.Days(monday,monday.AddDays(6),true);
        Check(days.Length==5&&days.Last().DayOfWeek==DayOfWeek.Friday,"weekdays");
        Reject(()=>PlanInsights.Days(monday.AddDays(5),monday.AddDays(6),true),"empty weekend");
        Reject(()=>PlanInsights.Days(monday,monday.AddDays(366),false),"range bound");
        var tasks=PlanInsights.Manual("先确认 2番茄\n写图注 30分钟\nReview 1p\nCollect 55m\n留白",2,35);
        Check(tasks.Select(t=>t.minutes).SequenceEqual(new[]{50,30,25,55,35}),"natural duration shorthand");
        Check(tasks.First().important&&tasks[1].title=="写图注","category and title");
        Reject(()=>PlanInsights.Manual("x 2000m",1,25),"duration bound");
        Check(profile.Candidates(null,monday).First().Plan==earlier,"prioritize important unfinished");
        var blank=profile.Load(days,tasks,false);
        Check(blank[monday]==75&&blank[days[1]]==0,"existing plan occupies room");
        profile.Arrange(tasks,days,120);
        Check(tasks[0].From==monday&&tasks[0].To==days[1],"spill into next day");
        var used=profile.Load(days,tasks,true,120);
        Check(used.Values.Max()==120&&used.Values.Sum()==270,"balance and keep effort");
        var carried=PlanInsights.Carry(profile.All.First(s=>s.Plan==earlier));
        profile.Arrange(new List<ProposedWork>{carried},days,120);
        var shifted=carried.Make(null,null,25);
        Check(shifted.Id==earlier.Id&&shifted.Moves==1&&earlier.Moves==0&&shifted.FirstBegin==earlier.FirstBegin,"preserve baseline without editing source");
        string input=profile.Request("target",days,true,120,false,null,null,null);
        Check(input.Contains("target")&&!input.Contains("private")&&!input.Contains("local project"),"statistics only");
        var permitted=profile.Request("target",days,true,120,true,new[]{"sample title"},new[]{"sample work"},"sample diary");
        Check(permitted.Contains("sample diary")&&permitted.Contains("sample work")&&permitted.Contains("sample title")&&!permitted.Contains("local project"),"explicit fields only");
        var row="{\"title\":\"Write\",\"category\":3,\"minutes\":30,\"start\":\"2027-01-04\",\"due\":\"2027-01-05\",\"steps\":[\"check\"]}";
        var reply="{\"items\":["+row+"]}";
        var draft=PlanInsights.Decode(reply,days).items.Single().Make("local",p.Id,35);
        Check(draft.Parent==p.Id&&draft.ProjectId=="local"&&draft.Valid()&&draft.Lines.Count==1&&draft.SessionMinutes==35,"new child valid and bound locally");
        Reject(()=>PlanInsights.Decode(reply.Replace("01-05","01-10"),days),"model out of range");
        Reject(()=>PlanInsights.Decode(reply.Replace("30","0"),days),"model invalid estimate");
        Reject(()=>PlanInsights.Decode(reply.Replace("01-05","01-02"),days),"invalid order");
        Reject(()=>PlanInsights.Decode(reply.Replace("check",""),days),"empty step");
        Reject(()=>PlanInsights.Decode(reply.Replace(row,row+","+row),days),"duplicate output");
        Reject(()=>PlanInsights.Decode("{\"items\":[]}",days),"empty proposals");
        Reject(()=>PlanInsights.Decode("hello",days),"ignore prose");
        return checks;
    }
}
