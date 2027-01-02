// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        ActivityPlan requestedActivity, stagedActivity;
        string lastActivity;
        int lastActivityRevision;
        ExerciseEntry playingActivity;
        ExerciseJournal playingBook;
        long activityCheckpoint;
        int playingConsent;
        readonly System.Collections.Generic.HashSet<string> seenActivity=new System.Collections.Generic.HashSet<string>();

        internal int ActivityCompletion(string planId)
        {
            if(String.IsNullOrEmpty(planId)) return 0;
            return Activities.Entries.Where(e=>e.PlanId==planId).Select(e=>e.Outcome=="done"?3:e.Practiced?2:1).DefaultIfEmpty(0).Max();
        }
        internal void GoActivityPlans(){OpenActivityPlanner(DateTime.Today);}
        internal string ActivityPlanHint(DateTime day)
        {
            var rows=ActivityPlansBetween(day,day).ToArray();
            if(rows.Length==0)return "";
            return L("训练安排 ","Planned ")+rows.Length+L(" 项 · 已确认完成 "," · confirmed ")+rows.Count(x=>ActivityCompletion(x.Id)==3);
        }
        internal void LaunchActivityPlan(ActivityPlan plan)
        {
            if(!coachHost.TrainingEnabled||!MayPresent||disposed||exiting||plan==null)return;
            int seconds;
            var current=FindActivityPlan(plan.Id);
            if(current==null||current.Stamp!=plan.Stamp||ActivityPlanRecorded(current.Id)||!ValidateActivityPlan(current,out seconds)){
                Feedback(L("安排或可用器材有变，请重新核对。","Plan or equipment changed. Review again."),false);return;
            }
            if(walk!=null||MovementHold()!=""||!TrainingAvailable){
                Feedback(L("请先结束当前活动或处理提醒，并确认已启用跟练。","Finish the current activity or prompt and enable coaching first."),false);return;
            }
            bool inBreak=engine.IsBreak&&engine.IsActive;
            if(!inBreak&&MainClockBusy){
                Feedback(L("已保留安排。休息时从锻炼入口查看，或在计时结束后独立练习。","Saved. Review at break or use Training after your timer."),false);return;
            }
            if(inBreak&&ExerciseLeft(DateTime.UtcNow)<seconds*1000L){
                Feedback(L("本次剩余休息时间不够，安排已保留。","Not enough break time. Your plan is still saved."),false);return;
            }
            requestedActivity=current;
            try{
                if(inBreak)OpenCoachRest(true);
                else {
                    if(trainingPane!=null)trainingPane.View.Close();
                    StartTraining(current.BudgetSeconds<=600?10:current.BudgetSeconds<=900?15:25);
                }
            }finally{requestedActivity=null;}
        }
        void PrepareActivityCourse(bool inBreak)
        {
            stagedActivity=null;lastActivity=null;
            coachHost.PlannedCourse=null;
            if(!coachHost.TrainingEnabled)return;
            coachHost.ActivityEnabled=Activities.Enabled;
            coachHost.ReadyForReport=false;
            var p=requestedActivity;
            if(p==null&&inBreak&&String.IsNullOrEmpty(coachHost.CoursePick)){
                long left=ExerciseLeft(DateTime.UtcNow)-coachHost.EyeReserveMs;
                p=NextActivityPlans().Concat(ActivityPlansBetween(DateTime.Today,DateTime.Today)
                    .Where(a=>a.When!="next"&&ActivityCompletion(a.Id)==0))
                    .FirstOrDefault(a=>{int need;return !seenActivity.Contains(a.Stamp)&&ValidateActivityPlan(a,out need)&&need*1000L<=left;});
            }
            if(p==null||!coachHost.SetActivityBudget(p.BudgetSeconds))return;
            stagedActivity=p.Copy();
            coachHost.CoursePick="";
            // 只把内置动作发给播放器，用户写的标题不进入网页、收藏或语音。
            coachHost.PlannedCourse=new {v=1,name=L("我的训练安排","My workout"),rest=p.Rest,
                steps=p.Steps.Select(x=>new{id=x.Id,n=x.Sets}).ToArray()};
        }
        void WireActivities()
        {
            coachHost.ExtendBreak=ExtendMovementBreak;
            coachHost.CanRetryPractice=delegate{
                if(playingActivity!=null||lastActivity==null||!Activities.Enabled||
                   playingConsent!=Activities.ConsentVersion||exiting||disposed)return false;
                var record=Activities.Find(lastActivity);
                return record!=null&&!record.InProgress&&!record.Edited&&record.Revision==lastActivityRevision&&
                       record.Source==(coachHost.Independent?"standalone":"rest");
            };
            coachHost.SubmitPractice=delegate(string outcome,int? minutes){
                if(!coachHost.CanRetryPractice())return false;
                var row=Activities.Find(lastActivity);
                if(outcome=="done"&&row.PlayedSteps<row.PlannedSteps)return false;
                return Activities.Confirm(row.Id,row.Revision,outcome,minutes,0,row.Note);
            };
            coachHost.ActivityStarted=BeginActivity;
            coachHost.ActivityElapsed=delegate(long elapsed){
                if(playingActivity==null)return;
                playingActivity.PlayedMs+=elapsed;
                if(playingActivity.PlayedMs-activityCheckpoint>=30000)CloseActivity(false);
            };
            coachHost.ActivityStep=delegate(bool skip,bool end){
                if(playingActivity==null)return;
                if(skip)playingActivity.SkippedSteps++;else playingActivity.PlayedSteps++;
                if(end)playingActivity.Playback=playingActivity.PlayedSteps==playingActivity.PlannedSteps?"played":
                    playingActivity.PlayedSteps+playingActivity.SkippedSteps<playingActivity.PlannedSteps?"interrupted":"skipped";
                CloseActivity(end);
            };
            coachHost.ActivityInterrupted=delegate{CloseActivity(true);};
            coachHost.ActivityDetails=delegate{
                if(lastActivity!=null&&Activities.Find(lastActivity)!=null)OpenActivityEntry(lastActivity);
                else OpenActivityPage();
            };
        }
        void BeginActivity(string[] ids,int rest)
        {
            CloseActivity(true);
            var staged=stagedActivity;
            stagedActivity=null;lastActivity=null;coachHost.PlannedCourse=null;
            if(!coachHost.TrainingEnabled||ids.Length==0)return;
            var plan=staged==null?null:FindActivityPlan(staged.Id);
            if(plan!=null&&(plan.Stamp!=staged.Stamp||ActivityPlanRecorded(plan.Id)||rest!=plan.Rest||
                !plan.Steps.SelectMany(s=>Enumerable.Repeat(s.Id,s.Sets)).SequenceEqual(ids)))plan=null;
            if(plan!=null)seenActivity.Add(plan.Stamp);
            if(!Activities.Enabled)return;
            var names=ids.Distinct().Select(x=>MovementName(coachHost.FindClip(x))).ToArray();
            var types=ids.Select(x=>MovementIndex.ContainsKey(x)?MovementIndex[x][1]:"other").Distinct().ToArray();
            string title=plan!=null?plan.Title:String.Join(" · ",names.Take(3))+(names.Length>3?" …":"");
            long t=DateTime.UtcNow.Ticks;
            playingActivity=new ExerciseEntry{Id=Guid.NewGuid().ToString("N"),PlanId=plan==null?"":plan.Id,
                StartedUtc=t,EndedUtc=t,Source=coachHost.Independent?"standalone":"rest",PlannedSteps=ids.Length,
                Playback="interrupted",ClipId=String.Join(",",ids),Title=title,Kind=types.Length==1?types[0]:"mixed"};
            playingBook=Activities;
            playingConsent=playingBook.ConsentVersion;
            CloseActivity(false);
        }
        void CloseActivity(bool final)
        {
            var row=playingActivity;if(row==null)return;
            row.EndedUtc=Math.Max(row.EndedUtc,DateTime.UtcNow.Ticks);
            activityCheckpoint=row.PlayedMs;
            if(playingBook==Activities&&playingBook.Enabled&&playingConsent==playingBook.ConsentVersion){
                if(final){
                    if(playingBook.Record(row)){
                        lastActivity=row.Id;
                        var saved=playingBook.Find(lastActivity);
                        if(saved!=null){
                            lastActivityRevision=saved.Revision;
                            coachHost.ReadyForReport=row.Playback=="played"||row.Playback=="skipped"||row.PlayedSteps>0;
                        }
                    }
                    else if(playingBook.Error!="stale"&&!exiting&&!disposed)
                        Feedback(L("这次播放未写入运动档案，可稍后补记。","Could not log this session. You can add it later."),false);
                }
                else if(playingBook.SaveInProgress(row))return;
            }
            playingActivity=null;playingBook=null;
        }
    }
}
