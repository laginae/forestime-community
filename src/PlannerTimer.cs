// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        PlanSummary SummaryOf(ScheduledPlan plan)
        {
            return new PlanSummary(plan, Notes.Entries.Where(r => r.PlannerId == plan.Id), work.GroupWorkTicks);
        }

        void UpdatePlannedOutcome(TaskEntry entry)
        {
            var p = settings.Planner.Find(entry.PlannerId);
            if (p == null || Notes.Entries.Where(r=>r.PlannerId==p.Id)
                .OrderBy(r=>r.Started).ThenBy(r=>r.Id,StringComparer.Ordinal).LastOrDefault()!=entry) return;
            if (entry.Achievement == WorkResult.Done) p.Completed = LocalFiles.Day(DateTime.Today);
            else if (entry.Achievement == WorkResult.Continue || entry.Achievement == WorkResult.Deferred) p.Completed = null;
            if (p.Done) ClearAutoPlan(p.Id);
            if (PlannerVisible) DrawPlans();
        }

        void ClearAutoPlan(string id)
        {
            var next = settings.NextWork;
            if(next==null||next.PlannerId!=id)return;
            var p=settings.Planner.Find(id);
            var source=Notes.Entries.FirstOrDefault(e=>e.Id==next.PreviousRoundId);
            bool automatic=next.ProjectChoice!=null&&!next.ProjectChoice.IsExplicitUserSelection;
            bool same=next.Name==next.InheritedTitle&&!next.PlanEdited;
            bool untouched=automatic && source!=null && next.Category==source.EffectiveCategory &&
                next.Duration==InheritedDuration(source.PlannedMs) && !next.TaskEstimateMinutes.HasValue;
            // 用户可能在休息中已改过名称、计划、预计、类别或时长。保留内容并解除失效链接。
            if(same && (untouched || (p!=null && next.RemainingPlanOnly && next.Category==p.Category &&
                next.TaskEstimateMinutes==p.Estimate && next.Duration==SummaryOf(p).Draft().Duration &&
                next.ProjectChoice!=null && (next.ProjectChoice.ProjectId??"")==(p.ProjectId??""))))
                settings.NextWork=null;
            else UnlinkPlanDraft(next);
            dirty=true;
        }

        static void UnlinkPlanDraft(NextWorkDraft draft)
        {
            draft.PlannerId=draft.PreviousRoundId=draft.RoundGroupId=draft.InheritedTitle=null;
            draft.Links=null;draft.RemainingPlanOnly=false;
        }

        void SyncPendingPlan()
        {
            var next=settings.NextWork;
            if(next==null || String.IsNullOrEmpty(next.PlannerId))return;
            var p=settings.Planner.Find(next.PlannerId);
            if(p==null||p.Done||p.Milestone){ClearAutoPlan(next.PlannerId);return;}
            if(next.PlanEdited || next.Name!=next.InheritedTitle)return;
            if(next.Name!=p.Title){next.Name=next.InheritedTitle=p.Title;dirty=true;}
            RefreshInheritedPlan(next);
        }

        void PlanFromRecord()
        {
            var entry = editedNote;
            if (entry == null || entry.Mode == TimerMode.Alarm || !Notes.Entries.Contains(entry)) return;
            var linked = settings.Planner.Find(entry.PlannerId);
            if (linked != null) { LocatePlan(linked); PlanDetails(linked); return; }
            var rounds = GroupFor(entry).Where(e => settings.Planner.Find(e.PlannerId) == null&&
                Projects.ProjectIdForNote(e.Id)==Projects.ProjectIdForNote(entry.Id)).ToList();
            if(rounds.Count==0)return;
            var fresh = new ScheduledPlan { Title = entry.Title, Category = Math.Max(0,entry.EffectiveCategory),
                ProjectId = Projects.ProjectIdForNote(entry.Id),
                Estimate = rounds.Select(e => e.TaskEstimateMinutes).FirstOrDefault(m => m.HasValue) };
            fresh.Schedule(DateTime.Today, DateTime.Today);
            if (entry.PlannedMs.HasValue && entry.PlannedMs >= 60000)
                fresh.SessionMinutes = Math.Min(5999,(int)(entry.PlannedMs.Value / 60000));
            var eligible=settings.Planner.Items.Values.Where(x=>!x.Milestone && !x.Done &&
                Projects.ResolveProjectionKey(x.ProjectId)==Projects.ResolveProjectionKey(fresh.ProjectId))
                .OrderByDescending(x=>x.Title==entry.Title).ThenBy(x=>x.Due).ThenBy(x=>x.Title).ToList();
            if(eligible.Count==0){EditScheduled(fresh,rounds);return;}
            var pane=new ToolPane(window,L("关联到我的计划","Link to My plans"),510,395);
            pane.Body.Children.Add(ToolPane.Label(entry.Title+"   ·   "+rounds.Count+L(" 轮"," rounds"),true));
            pane.Body.Children.Add(ToolPane.Label(L("可新建计划，或选择同项目已有计划。关联后合计工时，原任务和勾选记录保留。","Create a new plan or link this group to a plan in the same project. Existing records are preserved."),false));
            var target=ToolPane.Choices(pane.Body,L("已有计划","Existing plan"),
                eligible.Select(x=>x.Title+"   ·   "+PlanDates(x,true)+"  #"+x.Id.Substring(0,6)).ToArray(),0);
            if(eligible.Count(x=>x.Title==entry.Title)>1)target.SelectedIndex=-1;
            target.Width=395;
            pane.Button(pane.Actions,L("关联所选计划","Link selected"),delegate{
                if(target.SelectedIndex<0){pane.Status.Text=L("存在同名计划，请核对日期与编号后选择。","Choose among matching names by date and ID.");return;}
                var goal=eligible[target.SelectedIndex];
                if(settings.Planner.Find(goal.Id)!=goal || goal.Done || rounds.Any(r=>!Notes.Entries.Contains(r)||settings.Planner.Find(r.PlannerId)!=null))
                {pane.Status.Text=L("数据已变化，请重新核对。","Data changed. Please check again.");return;}
                var old=rounds.ToDictionary(r=>r,r=>r.PlannerId);
                foreach(var r in rounds)r.PlannerId=goal.Id;
                pane.View.Close();LocatePlan(goal);
                PlanChanged(L("已关联工作记录","Records linked"),delegate {
                    if(rounds.Any(r=>!Notes.Entries.Contains(r)||r.PlannerId!=goal.Id))throw new ArgumentException(L("记录已变化。","Records changed."));
                    foreach(var r in rounds)r.PlannerId=old[r];
                });
            },true).Name="LinkScheduled";
            pane.Button(pane.Actions,L("新建计划","New plan"),delegate {pane.View.Close();EditScheduled(fresh,rounds);},false);
            PlanPane(pane);
        }

        void PickPlanner()
        {
            if (breakOverlay != null && !BreakRestEditorOpen) HideBreakOverlayForSession();
            if (desktopShown && PresentTool == null) RestoreWindow();
            GoPlanDay(DateTime.Today, null);
        }

        bool PlanBusy { get { return (engine.IsActive && !engine.IsBreak) || engine.IsBreakDelay ||
            engine.IsReminderDelay || engine.HasInterruptedWork || settings.PendingReminder || reminder != null; } }

        string StartPlanLabel(PlanSummary summary)
        {
            if (Notes.Active != null && Notes.Active.PlannerId == summary.Plan.Id) return L("计时中","Timer");
            if (PlanBusy || engine.IsBreak || engine.IsActive) return L("设为下一项","Queue");
            return summary.Rounds.Count == 0 ? L("开始","Start") : L("继续","Resume");
        }

        void LaunchPlan(ScheduledPlan p, bool prepare, bool confirmed = false)
        {
            if (settings.Planner.Find(p.Id) != p || p.Done || p.Milestone) { DrawPlans(); return; }
            if (Notes.Active != null && Notes.Active.PlannerId == p.Id)
            { C<RadioButton>("TimerNav").IsChecked = true; return; }
            var before = settings.Planner.Find(p.Requires);
            bool queue = prepare || PlanBusy || engine.IsBreak;
            var previous = settings.NextWork;
            var reasons = new List<string>();
            if (!Notes.Enabled)
                reasons.Add(L("开启工作记录后，将保存任务名、计时和工作结果，沿用现有记录同步设置。","Enable work records to save tasks, time and outcomes using your existing sync settings."));
            if (Notes.HidePlan && SummaryOf(p).Steps.Any(s => !s.Done))
                reasons.Add(L("开始计划栏已关闭，本轮只带入任务名称、项目和时长。","Checklist hidden in record settings. Only the task, project and timing will be used."));
            if (before == null && !String.IsNullOrEmpty(p.Requires))
                reasons.Add(L("前置计划已移除，请核对后再继续。","The predecessor is missing. Check the dependency before continuing."));
            if (before != null && !before.Done)
                reasons.Add(L("前置任务还未完成 · ","Still waiting for · ") + before.Title);
            if (queue && previous != null)
                reasons.Add(L("将替换已准备的下一项 · ","Replace queued task · ") + previous.Name);
            var project = Projects.Find(p.ProjectId);
            if (!String.IsNullOrEmpty(p.ProjectId) && (project == null || project.Archived))
                reasons.Add(L("原项目已不可用，本轮将归入未分类。","Project unavailable. This round will be uncategorized."));
            if (reasons.Count > 0 && !confirmed)
            {
                var info = new ToolPane(window, queue ? L("准备下一项","Queue plan") : L("开始专注","Start focus"),460,365);
                info.Body.Children.Add(ToolPane.Label(p.Title,true));
                foreach (var reason in reasons) info.Body.Children.Add(ToolPane.Label(reason,false));
                string oldDraft = LocalFiles.Json(previous);
                string checkedPlan=GardenActionStamp(p);
                info.Button(info.Actions, !Notes.Enabled ? L("开启记录并继续","Enable and continue") : L("确认继续","Continue"),delegate {
                    info.View.Close();
                    if(settings.Planner.Find(p.Id)!=p||checkedPlan!=GardenActionStamp(p)||oldDraft!=LocalFiles.Json(settings.NextWork)){
                        PlanNotice(L("计划或下一项已更新，保留现有内容，请重新选择。","The plan or queue changed. Existing work kept. Select again."));return;
                    }
                    LaunchPlan(p,queue,oldDraft == LocalFiles.Json(settings.NextWork) && (queue || !PlanBusy && !engine.IsBreak));
                },true).Name = "ConfirmPlanStart";
                info.Button(info.Actions,L("取消","Cancel"),info.View.Close,false);
                ShowTool(info,false); return;
            }
            var draft = SummaryOf(p).Draft();
            if (draft.Plan.Length > TaskNotebook.PlanLimit)
            { PlanNotice(L("清单过长，请编辑后再开始。","Shorten the checklist to start.")); return; }
            if (project == null || project.Archived) draft.ProjectChoice = ProjectChoice.ExplicitNone(true);
            if (!Notes.Enabled) { Notes.Enabled = true; UpdateNoteControls(); }
            if (queue)
            {
                settings.NextWork = draft;
                CancelInheritConfirmation();
                UpdateView(); Save();
                PlanNotice(L("下一项已准备好 · ","Queued · ") + p.Title);
                return;
            }
            // 直接开始使用独立草稿，保留用户提前写好的其他任务。
            if (previous != null && previous.PlannerId == p.Id && !previous.PlanEdited && previous.Name == previous.InheritedTitle &&
                (previous.ProjectChoice==null || !previous.ProjectChoice.IsExplicitUserSelection || previous.Duration==draft.Duration && previous.Category==draft.Category))
                settings.NextWork = null;
            C<RadioButton>("TimerNav").IsChecked = true;
            if (engine.Mode != TimerMode.Countdown) SwitchMode(TimerMode.Countdown);
            StartFocusCountdown(draft);
            Feedback(L("已从计划开始 · ","Started from plan · ")+p.Title,false);
        }
    }
}
