// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Automation;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        // One offer for the current work session. Never write it into NextWork, the backup, or a profile.
        string nextMovement, movementOwner;
        DateTime movementDay, movementExpiry;
        ToolPane movementPane;
        const string QuietMovement="plain";
        static readonly Dictionary<string,string[]> MovementIndex=CoachGuidance.MovementIndex;

        string MovementName(CoachClipSpec clip)
        {
            string[] info;
            return LanguageEnglish && MovementIndex.TryGetValue(clip.ClipId,out info) ? info[0] : clip.Title;
        }
        bool CanPickMovement()
        {
            return !exiting && !disposed && coachHost.TrainingEnabled && Projects.Flags.CoachEnabled &&
                engine.CanTakeBreak && !String.IsNullOrEmpty(engine.WorkSessionId) &&
                (engine.Mode==TimerMode.Stopwatch || engine.Remaining(DateTime.UtcNow)>0);
        }
        bool ValidMovement(string pick)
        {
            return !String.IsNullOrEmpty(pick) && coachHost.TrainingEnabled && Projects.Flags.CoachEnabled &&
                (pick==QuietMovement || MovementIndex.ContainsKey(pick) && coachHost.AllowedClipIds(settings,Int64.MaxValue).Contains(pick));
        }
        void ClearNextMovement()
        {
            nextMovement=movementOwner=null;
            if(movementPane!=null)movementPane.View.Close();
        }
        void RefreshMovement()
        {
            bool available=CanPickMovement();
            if(movementPane!=null&&(!available || !Object.Equals(movementPane.View.Tag,engine.WorkSessionId)))movementPane.View.Close();
            if(nextMovement!=null && (movementDay!=DateTime.Today || !ValidMovement(nextMovement) ||
                (engine.CanTakeBreak && engine.WorkSessionId!=movementOwner) ||
                (!engine.CanTakeBreak&&!engine.IsBreak&&!engine.IsBreakDelay&&!settings.PendingBreakOffer)))ClearNextMovement();
            var button=C<Button>("NextMovement");
            button.Visibility=available?Visibility.Visible:Visibility.Collapsed;
            if(!available)return;
            button.Content=nextMovement==null?L("下次休息…","Next break…"):nextMovement==QuietMovement?L("下次只休息","Just rest next"):L("跟练已预选","Demo picked");
            var planned=coachHost.FindClip(nextMovement);
            button.ToolTip=planned==null?L("先选一项，休息时自己决定是否开始","Plan one activity without starting it"):
                L("预选 · ","Selected · ")+MovementName(planned);
            AutomationProperties.SetName(button,button.Content+" · "+button.ToolTip);
        }
        void BrowseNextMovement()
        {
            if(!CanPickMovement())return;
            if(movementPane!=null){ShowTool(movementPane,false);return;}
            var owner=engine.WorkSessionId;var date=DateTime.Today;
            var pane=movementPane=new ToolPane(window,L("下次休息","Next break"),505,386);
            pane.View.Tag=owner;
            pane.View.Closed+=delegate{if(movementPane==pane)movementPane=null;};
            var p=pane.Body;
            p.Children.Add(ToolPane.Label(L("这一轮结束后，想怎么休息？","How would you like to spend the next break?"),true));
            p.Children.Add(ToolPane.Label(L("只预选，不开播。休息时仍可换一项或只休息。","Pick one now. At break time, choose to start, switch or simply rest."),false));
            var group=ToolPane.Choices(p,L("目标","Goal"),new[]{L("全部动作","All activities"),L("舒展灵活","Mobility"),L("力量抗阻","Strength"),L("轻有氧","Light cardio"),L("身心放松","Mind & body")},0);
            group.Name="MovementGroup";group.Width=182;
            var options=ToolPane.Choices(p,L("预选动作","Pick a demo"),new string[0],-1);
            options.Name="MovementList";options.HorizontalAlignment=HorizontalAlignment.Stretch;
            var time=ToolPane.Label("",true);time.Name="MovementBudget";p.Children.Add(time);
            var site=ToolPane.Label("",false);site.Name="MovementGear";p.Children.Add(site);
            var when=ToolPane.Label("",false);when.Name="MovementNote";p.Children.Add(when);
            var specs=new List<CoachClipSpec>();
            Func<CoachClipSpec> choice=()=>options.SelectedIndex<0||options.SelectedIndex>=specs.Count?null:specs[options.SelectedIndex];
            Action update=delegate {
                var item=choice();
                if(item==null){time.Text=site.Text=when.Text="";return;}
                string[] meta=MovementIndex[item.ClipId];
                int sec=item.TotalSeconds(coachHost.PracticePct(item.ClipId));
                time.Text=L("约需 ","Allow ")+(sec/60).ToString()+":"+ (sec%60).ToString("00")+L("　·　含准备和收尾","   ·   Includes setup and finish");
                site.Text=L("现场条件　","Setup   ")+meta[LanguageEnglish?3:2];
                when.Text=sec>PlannedBreakMinutes()*60?
                    L("常用休息时长可能不足。到时会提示，不会自动加时。","This may need a longer break. Time is never added automatically."):
                    L("休息时会重新核对余时和现场条件。","Time and equipment will be checked again when you take a break.");
            };
            Action<string> fill=delegate(string preferred) {
                var goal=new[]{"","mobility","strength","cardio","calm"}[Math.Max(0,group.SelectedIndex)];
                specs.Clear();
                var allowed=new HashSet<string>(coachHost.AllowedClipIds(settings,Int64.MaxValue),StringComparer.Ordinal);
                specs.AddRange(coachHost.Clips.Where(x=>allowed.Contains(x.ClipId) && MovementIndex.ContainsKey(x.ClipId)&&
                    (goal.Length==0||MovementIndex[x.ClipId][1]==goal)).OrderBy(x=>x.TotalSeconds(coachHost.PracticePct(x.ClipId))));
                options.ItemsSource=specs.Select(MovementName).ToArray();
                int at=specs.FindIndex(x=>x.ClipId==preferred);
                options.SelectedIndex=specs.Count==0?-1:Math.Max(0,at);
                update();
            };
            options.SelectionChanged+=delegate{update();};
            group.SelectionChanged+=delegate{var item=choice();fill(item==null?null:item.ClipId);};
            fill(nextMovement??"stand-scapula");
            Action<string> commit=delegate(string id) {
                if(pane!=movementPane||owner!=engine.WorkSessionId||date!=DateTime.Today||!CanPickMovement()||id!=null&&!ValidMovement(id)){
                    pane.Status.Text=L("本轮已变化，请重新选择。","Session changed. Choose again.");return;
                }
                nextMovement=id;movementOwner=owner;movementDay=date;
                pane.View.Close();RefreshMovement();
                Feedback(id==null?L("预选已清除。","Pick cleared."):id==QuietMovement?L("下次优先安静休息。","A quiet break is planned."):
                    L("下次休息点「锻炼 · 跟练」查看预选。","Open Coach on your next break to see this pick."),false);
            };
            pane.Status.Text=L("仅本轮 · 不预先确认器材 · 不改变下一项工作","This round only · No equipment assumed · Work plan unchanged");
            pane.Button(pane.Actions,L("预选此项","Pick this"),delegate{var item=choice();if(item!=null)commit(item.ClipId);},true).Name="PickMovement";
            pane.Button(pane.Actions,L("只休息","Just rest"),delegate{commit(QuietMovement);},false).Name="PickQuietBreak";
            pane.Button(pane.Actions,L("清除预选","Clear"),delegate{commit(null);},false).Name="ClearMovement";
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            PlanPane(pane);
        }
        int pendingCoachEyeMs;
        string TakeMovement()
        {
            // DismissReminder 会释放 Joined。记下这次已经合并的远眺，避免开课时丢失。
            pendingCoachEyeMs=eyes!=null&&eyes.Data.Enabled&&eyes.Due&&!eyes.Running&&!eyes.Quiet?
                eyes.Data.Seconds*1000:0;
            var pick=movementDay==DateTime.Today&&ValidMovement(nextMovement)&&(
                engine.WorkSessionId==movementOwner||engine.SuspendedWorkSessionId==movementOwner||engine.IsBreakDelay)?nextMovement:null;
            ClearNextMovement();
            return pick;
        }

        bool BeginMovementSession(string pick)
        {
            coachHost.BeginRestSession((long)Math.Round(engine.Remaining(DateTime.UtcNow)));
            // 仅为到点、已合并的个人远眺预留，不改变休息主时钟。
            coachHost.EyeReserveMs=pendingCoachEyeMs;
            pendingCoachEyeMs=0;
            movementExpiry=DateTime.Today;
            coachHost.CoursePick=pick!=QuietMovement&&ValidMovement(pick)?pick:"";
            return pick!=null;
        }

        string PendingMovementTitle()
        {
            if(movementExpiry!=DateTime.Today || !ValidMovement(coachHost.CoursePick)){
                coachHost.CoursePick="";return "";
            }
            var item=coachHost.FindClip(coachHost.CoursePick);
            return item==null?"":MovementName(item);
        }

        // A secondary prompt pauses the demonstration, never the user's break clock. Resume is always explicit.
        string MovementHold()
        {
            if(duePane!=null || settings.PendingReminder || reminder!=null)return "reminders";
            if(diaryPane!=null)return "diary";
            if(eyes!=null&&eyes.Running)return "eye";
            return "";
        }
        void SyncMovementHold(bool force=false)
        {
            var session=walk;
            if(session==null||session.Failed||session.InitialSurface!=BreakSurface.Coach||
                !(session.InTraining||session.InBreak&&engine.IsBreak&&engine.IsActive))return;
            string why=MovementHold();
            if(why=="eye"||eyes==null||eyes.Quiet||!eyes.Data.Enabled)coachHost.EyeReserveMs=0;
            if(!force&&session.MovementHold==why)return;
            session.MovementHold=why;
            coachHost.SetHeld(why.Length>0);
            if(why.Length>0)QuietCoachForNotice();
            if(session.Ready)PostWalk(session,new{kind="coachHold",restSession=coachHost.RestSession,active=why.Length>0,reason=why});
        }
        bool HoldMovementCommand(WalkSession session,string message)
        {
            if(session.InitialSurface!=BreakSurface.Coach||!(session.InBreak||session.InTraining))return false;
            SyncMovementHold();
            if(String.IsNullOrEmpty(session.MovementHold))return false;
            // 播放、恢复、调速等仍交由 CoachHost 在校验具体播放编号后拒绝并回传状态。
            return message.StartsWith("coach|say|",StringComparison.Ordinal)||message.StartsWith("coach|guide|",StringComparison.Ordinal)||
                message.StartsWith("coach|rate|",StringComparison.Ordinal);
        }
    }
}
