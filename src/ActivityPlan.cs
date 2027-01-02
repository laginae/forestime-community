// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;

namespace Forestime
{
    [DataContract]
    internal sealed class ActivityPlanStep
    {
        [DataMember] public string Id;
        [DataMember] public int Sets;
        internal ActivityPlanStep Copy() { return (ActivityPlanStep)MemberwiseClone(); }
    }

    // 日历和「我的计划」共用这一份运动安排。没有工作计划 ID、项目字段或打卡状态。
    [DataContract]
    internal sealed class ActivityPlan
    {
        [DataMember] public string Id, Title, Day, When, Goal, Gear, Stamp;
        [DataMember] public int BudgetSeconds, Rest, Revision;
        [DataMember] public ActivityPlanStep[] Steps;

        internal DateTime Date { get { return PlanPeriod.Parse(Day).Value; } }
        internal DateTime LastDay { get { return When=="week" ? new PlanPeriod(Date,PlanScale.Week).End : Date; } }
        internal bool Intersects(DateTime from,DateTime through)
        {
            // 自由周计划以所选日期为最早可练日。下次休息只归入预约日，周回看不重复记账。
            return Date<=through.Date && LastDay>=from.Date;
        }
        internal ActivityPlan Copy(bool asNew=false)
        {
            var p=(ActivityPlan)MemberwiseClone();
            p.Steps=Steps.Select(x=>x.Copy()).ToArray();
            if (asNew) { p.Id=p.Stamp=null; p.Revision=0; }
            return p;
        }
        internal bool ValidShape()
        {
            return !String.IsNullOrWhiteSpace(Title) && Title.Length<=60 && !Title.Any(Char.IsControl) &&
                LocalFiles.IsDay(Day) && Date>=PlanPeriod.First && Date<=PlanPeriod.Last &&
                (When=="date"||When=="next"||When=="week") &&
                CoursePlanner.Goals.Contains(Goal) && CoursePlanner.ValidGear(Gear) &&
                CoursePlanner.Budgets.Contains(BudgetSeconds) && CoursePlanner.Gaps.Contains(Rest) &&
                Steps!=null && Steps.Length>0 && Steps.Length<=6 &&
                Steps.All(x=>x!=null && !String.IsNullOrEmpty(x.Id) && x.Id.Length<=64 && x.Sets>=1 && x.Sets<=3) &&
                Steps.Select(x=>x.Id).Distinct().Count()==Steps.Length;
        }
    }

    [DataContract]
    internal sealed class ActivityAgenda
    {
        [DataMember] public int Version=1;
        [DataMember] public List<ActivityPlan> Items=new List<ActivityPlan>();

        internal bool Valid()
        {
            Guid unused;
            return Version==1 && Items!=null && Items.Count<=5000 &&
                Items.All(x=>x!=null&&Guid.TryParseExact(x.Id,"N",out unused)&&Guid.TryParseExact(x.Stamp,"N",out unused)&&
                    x.Revision>0&&x.ValidShape()) && Items.Select(x=>x.Id).Distinct().Count()==Items.Count;
        }
    }

    public sealed partial class DesktopController
    {
        string trainingProfile;
        ActivityAgenda trainingAgenda,trainingUndo;
        HashSet<string> trainingUndoIds;
        bool trainingUnreadable;
        string TrainingAgendaFile { get { return Path.Combine(store.DirectoryPath,"exercise-plans-"+LocalFiles.Hash(work.ReviewId)+".protected"); } }

        ActivityAgenda TrainingAgenda
        {
            get {
                if(trainingAgenda==null || trainingProfile!=work.ReviewId)
                {
                    trainingUndo=null;trainingProfile=work.ReviewId;
                    trainingUnreadable=exerciseRecoveryBlocked;
                    trainingAgenda=new ActivityAgenda();
                    if(coachHost.TrainingEnabled)try{
                        var a=ActivityStorage.Load<ActivityAgenda>(TrainingAgendaFile);
                        if(a==null||!a.Valid())throw new SerializationException();
                        trainingAgenda=a;
                    }
                    catch { trainingUnreadable=true; }
                }
                return trainingAgenda;
            }
        }

        internal IEnumerable<ActivityPlan> ActivityPlansBetween(DateTime from,DateTime through)
        {
            if(!coachHost.TrainingEnabled || through.Date<from.Date)return new ActivityPlan[0];
            return TrainingAgenda.Items.Where(x=>x.Intersects(from,through)).OrderBy(x=>x.Date).Select(x=>x.Copy()).ToArray();
        }
        internal ActivityPlan FindActivityPlan(string id)
        {
            if(!coachHost.TrainingEnabled || id==null)return null;
            var p=TrainingAgenda.Items.Find(x=>x.Id==id);
            return p==null?null:p.Copy();
        }

        internal IEnumerable<ActivityPlan> NextActivityPlans()
        {
            if(!TrainingAvailable||Activities.Damaged)return new ActivityPlan[0];
            var recorded=new HashSet<string>(Activities.Entries.Select(x=>x.PlanId));
            return TrainingAgenda.Items.Where(x=>x.When=="next"&&x.Date<=DateTime.Today&&!recorded.Contains(x.Id))
                .OrderBy(x=>x.Date).Select(x=>x.Copy()).ToArray();
        }

        bool ActivityPlanRecorded(string id)
        {
            return id!=null && (Activities.Damaged || Activities.Entries.Any(x=>x.PlanId==id));
        }

        internal bool ValidateActivityPlan(ActivityPlan plan,out int seconds)
        {
            seconds=0;
            if(plan==null || !plan.ValidShape() || !coachHost.TrainingEnabled)return false;
            var allowed=new HashSet<string>(coachHost.AllowedClipIds(settings,Int64.MaxValue));
            seconds=CoachHost.ReadySeconds+CoachHost.TailSeconds;
            foreach(var step in plan.Steps){
                if(!allowed.Contains(step.Id)||!MovementIndex.ContainsKey(step.Id)||
                    !CoursePlanner.Supported(step.Id,plan.Gear))return false;
                var clip=coachHost.FindClip(step.Id);
                seconds+=step.Sets*(int)((clip.DemoMs(coachHost.PracticePct(step.Id))+999L)/1000L)+(step.Sets-1)*plan.Rest;
            }
            seconds+=(plan.Steps.Length-1)*CoachHost.GapSeconds;
            return seconds<=plan.BudgetSeconds;
        }

        // 一次采用或整周移除只做一次原子保存。编辑中的另一个窗口持有旧 Stamp 时不能覆盖新安排。
        internal bool ChangeActivities(IEnumerable<ActivityPlan> save,IEnumerable<ActivityPlan> remove,out string error)
        {
            var prior=TrainingAgenda;
            var next=new ActivityAgenda{Items=new List<ActivityPlan>(prior.Items)};
            var touched=new HashSet<string>();
            error=L("计划已有记录或已更改，请重新打开。","A session was recorded or changed. Reopen the plan.");
            foreach(var item in remove.Concat(save.Where(x=>x.Id!=null))){
                var old=prior.Items.Find(x=>x.Id==item.Id);
                if(old==null||old.Stamp!=item.Stamp||!touched.Add(item.Id)||ActivityPlanRecorded(item.Id))return false;
                next.Items.Remove(old);
            }
            foreach(var item in save){
                int sec;
                if(!ValidateActivityPlan(item,out sec)||item.LastDay<DateTime.Today){
                    error=L("请核对日期、可用器材和时长，或换成更短的动作。","Check dates, available equipment and duration, or choose a shorter exercise.");
                    return false;
                }
                var p=item.Copy();
                if(p.Id==null){p.Id=Guid.NewGuid().ToString("N");p.Revision=0;touched.Add(p.Id);}
                p.Stamp=Guid.NewGuid().ToString("N");p.Revision++;
                next.Items.Add(p);
            }
            if(touched.Count==0)return false;
            if(!WriteActivities(next,out error))return false;
            trainingUndo=prior;trainingUndoIds=touched;
            return true;
        }
        internal bool UndoActivities(out string error)
        {
            var latest=TrainingAgenda;
            error=L("已有训练记录，不能撤销。","A session has since been recorded. Undo is unavailable.");
            if(trainingUndo==null||trainingUndoIds.Any(ActivityPlanRecorded))return false;
            var restored=new ActivityAgenda();
            foreach(var item in trainingUndo.Items){
                var p=item.Copy();
                if(trainingUndoIds.Contains(p.Id)){
                    var newer=latest.Items.Find(x=>x.Id==p.Id);
                    p.Revision=(newer==null?p.Revision:newer.Revision)+1;
                    p.Stamp=Guid.NewGuid().ToString("N");
                }
                restored.Items.Add(p);
            }
            if(!WriteActivities(restored,out error))return false;
            trainingUndo=null;
            return true;
        }
        bool WriteActivities(ActivityAgenda next,out string error)
        {
            error=L("训练计划未保存。原文件已保留，请检查本机文件或稍后重试。","Could not save the schedule. The original was preserved. Check local storage and retry.");
            if(exerciseRecoveryBlocked||trainingUnreadable||!coachHost.TrainingEnabled||trainingProfile!=work.ReviewId||!next.Valid())return false;
            try{ActivityStorage.Save(TrainingAgendaFile,next);}
            catch{return false;}
            trainingAgenda=next;
            error=null;
            if(PlannerVisible)DrawPlans();
            RefreshActivityPage();
            return true;
        }
    }
}
