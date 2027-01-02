// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        void OpenReflection(PlanScale scale,DateTime anchor)
        {
            var pane=new ToolPane(window,L("收工与复盘","Review & plan"),696,685);
            var nav=ToolPane.Row(pane.Body);
            var pick=ToolPane.Choices(nav,L("范围","Range"),new[]{L("日","Day"),L("周","Week"),L("月","Month")},Math.Min((int)scale,2));
            pick.Name="ReviewRange";
            var date=PDate(nav,L("查看","Date"),anchor.Date);
            if(!settings.HideWeeklyCard){
                var weekly=pane.Button(nav,L("林地周卡","Forest postcard"),()=>OpenWeeklyCard(date.SelectedDate??DateTime.Today),false);
                weekly.Name="OpenForestCard";weekly.ToolTip=L("预览所选日期所在周的统计卡片","Preview the week of the selected date");
            }
            var body=new StackPanel();pane.Body.Children.Add(body);
            var tomorrow=pane.Field(pane.Body,L("明天最重要的一件事 · 选填，随所选修改一起加入日计划","Tomorrow's priority · optional, saved with your choices"),"",false);
            tomorrow.MaxLength=TaskNotebook.NameLimit;tomorrow.Name="TomorrowPriority";
            var defaults=SeedPlan(null);
            DateTime nextDay=DateTime.Today.AddDays(1);
            defaults.ProjectId=planProject??Projects.ActiveDefaultProjectId(LocalFiles.Day(nextDay));
            pane.Body.Children.Add(ToolPane.Label(L("已带入当前工作类型与项目 · ","Using current type and project · ")+ProjectDisplayName(defaults.ProjectId),false));
            var actions=new List<ComboBox>();
            var pending=new List<ScheduledPlan>();
            var stamps=new List<string>();
            Func<PlanPeriod> period=()=>new PlanPeriod(date.SelectedDate??DateTime.Today,(PlanScale)Math.Max(0,pick.SelectedIndex));
            Action redraw=null;
            redraw=delegate{
                pane.Status.Text="";actions.Clear();pending.Clear();stamps.Clear();body.Children.Clear();
                var range=period();
                var a=range.Start;var b=range.End;
                var today=DateTime.Today;
                engine.RecordWorkThrough(DateTime.UtcNow);
                var profile=new PlanInsights(settings,work,today);
                var byTask=Notes.Entries.Where(e=>settings.Planner.Find(e.PlannerId)!=null).ToDictionary(e=>e.Id,e=>e.PlannerId);
                var spans=settings.Work.Timeline.Spans.Values.Where(s=>s.Category>=0&&String.CompareOrdinal(s.Day,LocalFiles.Day(a))>=0 &&
                    String.CompareOrdinal(s.Day,LocalFiles.Day(b))<=0).OrderBy(s=>s.Start).ToList();
                var mapped=spans.Where(s=>s.TaskId!=null&&byTask.ContainsKey(s.TaskId)).ToList();
                long known=WorkStatistics.UnionTicks(mapped);
                long actual=Enumerable.Range(0,range.Days).Sum(i=>work.OnDay(a.AddDays(i)));
                var touched=new HashSet<string>(mapped.Select(s=>byTask[s.TaskId]));
                var due=profile.All.Where(s=>s.Plan.Finish>=a&&s.Plan.Finish<=b).ToList();
                var summary=new StackPanel();
                summary.Children.Add(PText(PeriodTitle(range),18,"Ink",true));
                summary.Children.Add(ToolPane.Label(L("专注 ","Focus ")+Spent(actual)+L("   ·   已关联计划 ","   ·   Linked ")+Spent(known)+
                    L("   ·   其他 / 无精确记录 ","   ·   Other / unallocated ")+Spent(Math.Max(0,actual-known)),true));
                summary.Children.Add(ToolPane.Label(L("本期到期且已完成 ","Completed among due ")+due.Count(s=>s.Plan.Done)+" / "+due.Count+
                    L("   ·   有投入的计划 ","   ·   Worked on ")+touched.Count+L(" 项。计时结束不等于计划完成。"," plans. A timer ending does not mark a plan done."),false));
                if(actual>0)
                {
                    double share=Math.Min(1,known/(double)actual);
                    var bar=new Grid{Height=7,Margin=new Thickness(0,5,0,4),Background=UiTheme.Get("Heat2")};
                    bar.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(share,GridUnitType.Star)});
                    bar.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1-share,GridUnitType.Star)});
                    bar.Children.Add(new Border{CornerRadius=new CornerRadius(4),Background=UiTheme.Get("Primary")});
                    bar.ToolTip=L("已关联计划的工时占比 ","Time linked to plans ")+share.ToString("P0");
                    summary.Children.Add(bar);
                }
                body.Children.Add(PCard(summary,"Soft",14,13));
                ReviewBridge(body,range,profile,spans,byTask,actual,known,redraw);
                var link=ToolPane.Row(body);
                pane.Button(link,L("查看工作记录","Work log"),delegate {
                    pane.View.Close();showingIdeas=false;C<RadioButton>("NotesNav").IsChecked=true;UpdateNoteControls();
                },false);
                pane.Button(link,L("打开对应报告","View report"),delegate {
                    OpenDayDigest(a); D<ComboBox>("ReportKindBox").SelectedIndex=(int)range.Scale;
                    D<TabControl>("DigestTabs").SelectedIndex=0;
                },false);
                pane.Button(link,L("安排下一周","Plan next week"),delegate{
                    Assistant(null,WorkStatistics.WeekStart(today).AddDays(7),null,true,true);
                },false).Name="PlanFollowingWeek";
                var tasks=profile.All.Where(s=>!s.Plan.Done && (touched.Contains(s.Plan.Id) ||
                    (s.Plan.Finish>=a&&s.Plan.Finish<=b)|| (PlanPeriod.Parse(s.Plan.Pin)>=a&&PlanPeriod.Parse(s.Plan.Pin)<=b)||
                    (range.Scale==PlanScale.Day && s.Plan.Scale==PlanScale.Day && s.Plan.In(range))))
                    .OrderByDescending(s=>s.Plan.Priority).ThenBy(s=>s.Plan.Due).ToList();
                var top=ToolPane.Row(body);
                top.Children.Add(ToolPane.Label(L("待核对  ","To review  ")+tasks.Count+"   ",true));
                var all=pane.Button(top,L("未完项移到明天","Move open tasks to tomorrow"),delegate{
                    foreach(var box in actions)if(box.IsEnabled && box.SelectedIndex==0)box.SelectedIndex=2;
                },false);
                all.IsEnabled=tasks.Count>0;all.Name="AllTomorrow";
                foreach(var s in tasks)
                {
                    var plan=s.Plan;
                    var line=new DockPanel{Margin=new Thickness(1,3,2,3)};
                    var holder=PRow();PDock(line,holder,Dock.Right);
                    var combo=ToolPane.Choices(holder,L("处理方式","Action"),new[]{L("保持原样","Keep"),L("完成","Done"),L("明天","Tomorrow"),L("下周一","Next Monday"),L("待安排","Unscheduled")},0);
                    combo.Name="ReviewChoice";combo.IsEnabled=!s.Rounds.Any(r=>r.Outcome==NoteOutcome.Active);
                    var detail=new StackPanel{ VerticalAlignment=VerticalAlignment.Center };
                    detail.Children.Add(PText(plan.Title,14,"Ink",true));
                    detail.Children.Add(PText(PlanDates(plan)+"   ·   "+Spent(s.Ticks)+(plan.Estimate.HasValue?" / "+PlanTime(plan.Estimate.Value):"")+
                        (s.Steps.Count==0?"":"   ·   "+s.Steps.Count(x=>x.Done)+"/"+s.Steps.Count+L(" 项"," steps"))+
                        (combo.IsEnabled?"":L("  计时中","  Active"))));
                    line.Children.Add(detail);body.Children.Add(line);
                    pending.Add(plan);stamps.Add(LocalFiles.Json(plan));actions.Add(combo);
                }
                var extras=Notes.Entries.Where(e=>e.Mode!=TimerMode.Alarm && e.Started.Date>=a && e.Started.Date<=b &&
                    !byTask.ContainsKey(e.Id)).OrderByDescending(e=>e.Started).GroupBy(e=>e.RoundKey).ToList();
                if(extras.Count>0)
                {
                    var group=new StackPanel();
                    body.Children.Add(new Expander{Header=L("临时工作，点开可关联计划 · ","Unlinked work · ")+extras.Count,
                        Foreground=UiTheme.Get("Text"),Content=group,Margin=new Thickness(0,10,0,7)});
                    foreach(var g in extras.Take(25))
                    {
                        var task=g.First();
                        pane.Button(group,ShortTask(task.Title)+"  ·  "+Spent(work.GroupWorkTicks(g.ToList()))+"  ›",delegate{OpenNote(task);},false);
                    }
                }
                body.Children.Add(ToolPane.Label(L("估时回看 · 只比较本期完成、有预计和实际投入的末级任务","Estimates · completed tasks with estimates and logged time"),true));
                var finished=profile.Leaves.Where(s=>s.Plan.Estimate>0 && s.Ticks>0 &&
                    PlanPeriod.Parse(s.Plan.Completed)>=a&&PlanPeriod.Parse(s.Plan.Completed)<=b).ToList();
                if(finished.Count==0)body.Children.Add(ToolPane.Label(L("目前没有符合条件的计划。","No eligible plans yet."),false));
                foreach(var g in finished.GroupBy(s=>s.Plan.Category))
                {
                    decimal estimated=g.Sum(s=>s.Plan.Estimate.Value),spent=g.Sum(s=>s.Ticks)/(decimal)TimeSpan.TicksPerMinute;
                    string label=LanguageEnglish?new[]{"Focus","Admin","Study","Writing"}[g.Key]:WorkStatistics.CategoryNames[g.Key];
                    body.Children.Add(ToolPane.Label(label+" · "+g.Count()+L(" 项   预计 "," tasks   Estimate ")+PlanTime(estimated)+L("   实计 ","   Actual ")+PlanTime(spent)+
                        "   "+((spent/estimated-1)*100).ToString("+0;-0;0")+"%"+(g.Count()<3?L("   样本较少","   Small sample"):""),false));
                }
                body.Children.Add(ToolPane.Label(L("明天或下周一只指定推进日，原截止日已过时才移动排期。选「待安排」会撤下当前日期。","Tomorrow and Monday pin the task. Only missed dates move. Unscheduled removes its dates."),false));
            };
            pane.Button(nav,L("今天","Today"),delegate{date.SelectedDate=DateTime.Today;pick.SelectedIndex=0;redraw();},false);
            pane.Button(nav,L("本周复盘","Review week"),delegate{date.SelectedDate=DateTime.Today;pick.SelectedIndex=1;redraw();},false).Name="ReviewWeek";
            pick.SelectionChanged+=delegate{redraw();};date.SelectedDateChanged+=delegate{redraw();};
            pane.Button(pane.Actions,L("应用所选","Apply choices"),delegate{
                try
                {
                    var batch=new List<ScheduledPlan>();
                    for(int i=0;i<actions.Count;i++)
                    {
                        int op=actions[i].SelectedIndex;
                        if(op<=0||!actions[i].IsEnabled)continue;
                        var p=settings.Planner.Find(pending[i].Id);
                        if(p==null||stamps[i]!=LocalFiles.Json(p)||Notes.Active!=null&&Notes.Active.PlannerId==p.Id)
                            throw new ArgumentException(L("计划有变化，请重新核对。","Plans have changed. Reopen to review."));
                        var next=p.Copy();
                        if(op==1)next.Completed=LocalFiles.Day(DateTime.Today);
                        else if(op==4)next.Schedule(null,null);
                        else
                        {
                            var day=op==2?DateTime.Today.AddDays(1):WorkStatistics.WeekStart(DateTime.Today).AddDays(7);
                            if(next.Finish>=day)next.Pin=LocalFiles.Day(day);
                            else next.Schedule(day,day.AddDays(next.Start.HasValue?(next.Finish.Value-next.Start.Value).Days:0));
                        }
                        batch.Add(next);
                    }
                    var title=tomorrow.Text.Trim();
                    ScheduledPlan focus=null;
                    if(title.Length>0)
                    {
                        if(DateTime.Today.AddDays(1)!=nextDay)
                            throw new ArgumentException(L("已经跨日，请重新核对明天的日期。","The date changed. Reopen the review."));
                        if(!String.IsNullOrEmpty(defaults.ProjectId)&&Projects.Find(defaults.ProjectId)==null)
                            throw new ArgumentException(L("项目有变化，请重新核对。","The project changed. Reopen the review."));
                        var day=nextDay;
                        var existing=settings.Planner.Items.Values.Where(p=>!batch.Any(b=>b.Id==p.Id)).Concat(batch)
                            .Where(x=>!x.Done && !x.Milestone && x.Title==title && (x.ProjectId??"")== (defaults.ProjectId??"") &&
                                x.In(new PlanPeriod(day,PlanScale.Day))).ToList();
                        if(existing.Count>1)throw new ArgumentException(L("同项目有多条同名计划，请在明天的日计划中选择。","Several matches. Choose the right one in tomorrow's plans."));
                        if(existing.Count==1){
                            var prior=existing[0];focus=prior.Copy();focus.Priority=true;
                            batch.Remove(prior);batch.Add(focus);
                        }
                        else
                        {
                            if(settings.Planner.Items.Values.Any(x=>!x.Done && x.Title==title && (x.ProjectId??"")== (defaults.ProjectId??"")))
                                throw new ArgumentException(L("已有同名计划，请给它选择明天，或换个名称。","Existing plan. Move it to tomorrow or rename this entry."));
                            var fresh=new ScheduledPlan { Title=title,Priority=true,Category=defaults.Category,
                                ProjectId=defaults.ProjectId,SessionMinutes=defaults.SessionMinutes };
                            fresh.Schedule(day,day);batch.Add(fresh);focus=fresh;
                        }
                    }
                    if(batch.Count==0){pane.Status.Text=L("没有需要修改的计划。","No changes selected.");return;}
                    CommitReflection(batch,focus,L("已更新计划 · ","Updated · ")+batch.Count);
                    foreach(var p in batch.Where(p=>p.Done))ClearAutoPlan(p.Id);
                    Save();pane.View.Close();
                }
                catch(ArgumentException ex){pane.Status.Text=ex.Message;}
            },true).Name="ApplyReview";
            pane.Button(pane.Actions,L("规划明天","Plan tomorrow"),delegate {Assistant(null,DateTime.Today.AddDays(1),null,true);},false);
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
            redraw();PlanPane(pane);
        }
    }
}
