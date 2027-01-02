// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        // 在本机按计划 ID 归组。项目行显示各自工时；顶部合计另对同时段取并集。
        void ReviewBridge(Panel parent,PlanPeriod period,PlanInsights snapshot,List<WorkSpan> spans,
            Dictionary<string,string> map,long actual,long known,Action reload)
        {
            var dated=spans.Where(s=>s.TaskId!=null&&map.ContainsKey(s.TaskId))
                .GroupBy(s=>map[s.TaskId]).ToDictionary(g=>g.Key,g=>WorkStatistics.UnionTicks(g.OrderBy(x=>x.Start)));
            var byId=snapshot.All.ToDictionary(x=>x.Plan.Id);
            var due=snapshot.Leaves.Where(x=>x.Plan.Finish>=period.Start && x.Plan.Finish<=period.End).ToList();
            var relevant=snapshot.All.Where(x=>dated.ContainsKey(x.Plan.Id)||x.Plan.In(period)||(
                PlanPeriod.Parse(x.Plan.Completed)>=period.Start&&PlanPeriod.Parse(x.Plan.Completed)<=period.End))
                .OrderByDescending(x=>dated.ContainsKey(x.Plan.Id)).ThenBy(x=>x.Plan.Done).ThenBy(x=>x.Plan.Due).ToList();
            var changed=relevant.Where(x=>x.Plan.Moves>0).ToList();
            var rangeTasks=new HashSet<string>(spans.Select(s=>s.TaskId));
            var temp=Notes.Entries.Where(x=>x.Mode!=TimerMode.Alarm&&x.Outcome!=NoteOutcome.Active&&!byId.ContainsKey(x.PlannerId??"")&&
                (rangeTasks.Contains(x.Id)||x.Started.LocalDateTime.Date>=period.Start&&x.Started.LocalDateTime.Date<=period.End)).ToList();
            var table=new StackPanel();
            var topline=new DockPanel();
            var tasks=relevant.Where(x=>!x.Plan.Milestone&&!snapshot.Parents.Contains(x.Plan.Id))
                .OrderByDescending(x=>!x.Plan.Done&&x.Steps.Any(z=>!z.Done)&&dated.ContainsKey(x.Plan.Id))
                .ThenByDescending(x=>!x.Plan.Done&&x.Plan.Priority).ThenBy(x=>x.Plan.Done)
                .ThenByDescending(x=>dated.ContainsKey(x.Plan.Id)).ThenBy(x=>x.Plan.Due).ToList();
            var verifyContext=ReviewSourceCheck(tasks.Take(10));
            PDock(topline,PButton(L("对话安排下一步","Discuss next steps"),delegate{
                if(!verifyContext()){reload();return;}
                string data=String.Format(CultureInfo.InvariantCulture,
                    L("日期 {0} – {1}。专注 {2} 分钟，已关联 {3} 分钟，其余 {4} 分钟。到期末级计划 {5} 项，已完成 {6} 项。有改期的相关计划 {7} 项。",
                      "Dates {0} – {1}. Focus {2} min, linked {3}, other {4}. Due leaf tasks {5}, completed {6}, related rescheduled plans {7}."),
                    LocalFiles.Day(period.Start),LocalFiles.Day(period.End),actual/TimeSpan.TicksPerMinute,
                    known/TimeSpan.TicksPerMinute,Math.Max(0,actual-known)/TimeSpan.TicksPerMinute,due.Count,due.Count(x=>x.Plan.Done),changed.Count);
                var anchor=ReviewNextDate(period);
                if(tasks.Count>10)data+=L(" 仅展开前 10 项，另有 "," Only the first 10 are shown, omitting ")+(tasks.Count-10)+L(" 项。"," more.");
                var detail=tasks.Take(10).Select(x=>{
                    long ticks;dated.TryGetValue(x.Plan.Id,out ticks);
                    var todo=x.Steps.Where(z=>!z.Done).ToList();
                    string variance="";
                    if(x.Plan.Estimate.HasValue&&x.Plan.Estimate>0){
                        decimal delta=x.Ticks/(decimal)TimeSpan.TicksPerMinute-x.Plan.Estimate.Value;
                        variance=L(" / 累计减预计 "," / Total minus estimate ")+delta.ToString("+0.#;-0.#;0",CultureInfo.InvariantCulture)+L(" 分钟"," min");
                    }
                    return x.Plan.Title+" · "+L("预计 ","Estimated ")+(x.Plan.Estimate.HasValue?PlanTime(x.Plan.Estimate.Value):"—")+
                        L(" / 本期 "," / Period ")+Spent(ticks)+L(" / 累计 "," / Total ")+Spent(x.Ticks)+variance+
                        L(" / 类别 "," / Category ")+x.Plan.Category+
                        (x.Plan.Done?L(" · 已完成"," · Done"):L(" / 余下步骤 "," / Open steps ")+todo.Count+
                        (todo.Count==0?"":" · "+String.Join("、",todo.Take(3).Select(z=>DigestFacts.Clip(z.Text,80)))+(todo.Count>3?" …":"")));
                });
                bool fresh=chatDesk==null;
                StartPlanChat("",anchor,null,null,data+Environment.NewLine+String.Join(Environment.NewLine,detail));
                if(fresh&&chatDesk!=null)chatDesk.CheckReview=verifyContext;
                if(fresh&&chatDesk!=null&&tasks.Count==1&&!tasks[0].Plan.Done){
                    chatDesk.ReviewCategory=tasks[0].Plan.Category;
                    var pending=tasks[0].Steps.Where(t=>!t.Done).ToList();
                    if(pending.Count==1&&pending[0].Text.Length<=80)chatDesk.OnlyOpenStep=pending[0].Text;
                }
            },"ReviewDiscussion","SoftButton"),Dock.Right);
            topline.Children.Add(PText(L("估时与实际投入","Plan vs actual"),15,"Ink",true));
            table.Children.Add(topline);
            decimal estimated=due.Sum(x=>x.Plan.Estimate??0);
            table.Children.Add(ToolPane.Label(L("到期任务预计合计 ","Estimated for due tasks ")+PlanTime(estimated)+
                L("  ·  临时记录 ","  ·  Unlinked ")+temp.Count+L("  ·  有改期 ","  ·  Rescheduled ")+changed.Count,false));
            var candidate=relevant.Where(x=>!x.Plan.Done&&!x.Plan.Milestone&&!snapshot.Parents.Contains(x.Plan.Id)&&
                x.Rounds.Count>0&&!x.Rounds.Any(r=>r.Outcome==NoteOutcome.Active)&&
                (x.Plan.Requires==null||settings.Planner.Find(x.Plan.Requires)!=null&&settings.Planner.Find(x.Plan.Requires).Done)&&
                (x.Steps.Count==0||x.Steps.Any(z=>!z.Done)))
                .OrderByDescending(x=>dated.ContainsKey(x.Plan.Id)).ThenByDescending(x=>x.Steps.Any(z=>!z.Done))
                .ThenByDescending(x=>x.Plan.Priority).ThenBy(x=>x.Plan.Due).FirstOrDefault();
            if(candidate!=null){
                var recommended=candidate.Plan;
                var next=candidate.Steps.FirstOrDefault(z=>!z.Done);
                var card=new StackPanel();
                var headline=new DockPanel();
                var verify=ReviewSourceCheck(new[]{candidate});
                var action=PButton(L("预览续做","Continue…"),delegate{
                    if(!verify()){reload();return;}
                    PreviewNextWork(candidate,period,reload,verify);
                },"ReviewNextAction","SoftButton");
                action.Tag=recommended.Id;PDock(headline,action,Dock.Right);
                var title=PText(L("下一步  ·  ","Next  ·  ")+(next==null?recommended.Title:next.Text),13.5,"Primary",true);
                title.ToolTip=next==null?recommended.Title:next.Text;
                headline.Children.Add(title);card.Children.Add(headline);
                long ticks;dated.TryGetValue(recommended.Id,out ticks);
                var evidence=PButton("",delegate{if(!verify())reload();else PlanDetails(recommended);},"ReviewNextEvidence");
                evidence.Tag=recommended.Id;
                string evidenceText=recommended.Title+L("   ·   本期 ","   ·   In period ")+Spent(ticks)+"   ·   "+PlanPace(candidate);
                var detailText=PText(evidenceText+"   ›",12,"Text");detailText.TextWrapping=TextWrapping.Wrap;
                evidence.Content=detailText;evidence.ToolTip=evidenceText;
                System.Windows.Automation.AutomationProperties.SetName(evidence,evidenceText);
                evidence.HorizontalAlignment=HorizontalAlignment.Stretch;AlignPlanButton(evidence);
                card.Children.Add(evidence);
                var tile=PCard(card,"Soft",10,9);tile.Margin=new Thickness(0,5,0,2);table.Children.Add(tile);
            }
            var rows=new StackPanel();
            var list=new Expander{Header=L("逐项查看估时偏差和改期","See task variance & rescheduling")+"  ·  "+relevant.Count,
                Name="ReviewVariance",Foreground=UiTheme.Get("Text"),Content=rows,Margin=new Thickness(0,5,0,4)};
            table.Children.Add(list);
            int visible=0;
            Action more=null;
            more=delegate{
                rows.Children.Clear();
                rows.Children.Add(ToolPane.Label(L("本期仅计入可定位日期的时段。偏差用累计工时减预计总时长。未完成时负值代表剩余预算。改期对比反映原定与当前日期。","Period totals use dated spans. Variance is lifetime actual minus estimate. An open task may still have time left. Dates compare first and current schedules."),false));
                visible+=20;
                foreach(var s in relevant.Take(visible)){
                    var p=s.Plan;long ticks;dated.TryGetValue(p.Id,out ticks);
                    bool leaf=!p.Milestone&&!snapshot.Parents.Contains(p.Id);
                    var line=new DockPanel{Margin=new Thickness(0,4,0,4)};
                    var text=new StackPanel();var tools=PRow();
                    PDock(line,tools,Dock.Right);line.Children.Add(text);
                    var heading=PText(p.Title+"   ·   "+ScheduleProjectLabel(p.ProjectId),13,"Ink",true);
                    heading.ToolTip=heading.Text+"  #"+p.Id.Substring(0,6);text.Children.Add(heading);
                    string diff="—";
                    if(p.Estimate.HasValue&&p.Estimate>0){
                        decimal variance=s.Ticks/(decimal)TimeSpan.TicksPerMinute-p.Estimate.Value;
                        diff=variance.ToString("+0.#;-0.#;0",CultureInfo.InvariantCulture)+L(" 分"," min");
                    }
                    text.Children.Add(ToolPane.Label(L("本期 ","Period ")+Spent(ticks)+"  ·  "+s.Rounds.Count+L(" 轮累计 "," rounds total ")+Spent(s.Ticks)+
                        L("  ·  预计 ","  ·  Est. ")+(p.Estimate.HasValue?PlanTime(p.Estimate.Value):"—")+
                        (leaf?L("  ·  差额 ","  ·  Δ ")+diff:L("  ·  目标","  ·  Goal")),false));
                    if(p.Moves>0)text.Children.Add(ToolPane.Label(
                        (p.FirstBegin??"—")+" – "+(p.FirstDue??"—")+"  →  "+PlanDates(p,true)+"  ·  "+p.Moves+L(" 次调整"," changes"),false));
                    if(!p.Done){
                        tools.Children.Add(PButton(L("定位盆栽","Find pot"),()=>{if(settings.Planner.Find(p.Id)==p&&!p.Done)OpenGardenAt(p);else reload();},"ReviewFindPot","SoftButton"));
                        tools.Children.Add(PButton(L("拆解","Break down"),delegate{
                            if(settings.Planner.Find(p.Id)!=p){reload();return;}
                            var latest=SummaryOf(p);
                            var open=latest.Steps.Where(x=>!x.Done).Select(x=>x.Text).Take(12).ToList();
                            string seed=String.Join(Environment.NewLine,open);
                            if(seed.Length>3000)seed=p.Title;
                            if(seed.Length==0)seed=L("下一步 · ","Next · ")+p.Title;
                            string context=p.Title+L(" · 预计 "," · Estimate ")+(p.Estimate.HasValue?PlanTime(p.Estimate.Value):"—")+
                                L(" · 已投入 "," · Spent ")+Spent(latest.Ticks)+L(" · 改期 "," · Moves ")+p.Moves;
                            bool fresh=chatDesk==null;
                            var verify=ReviewSourceCheck(new[]{latest});
                            StartPlanChat(seed,p.Finish>=DateTime.Today?(DateTime?)null:ReviewNextDate(period),p,null,context);
                            if(fresh&&chatDesk!=null)chatDesk.CheckReview=verify;
                        },"ReviewBreakDown"));
                    }
                    tools.Children.Add(PButton(L("详情","Details"),()=>{if(settings.Planner.Find(p.Id)==p)PlanDetails(p);else reload();},"ReviewDetails"));
                    rows.Children.Add(line);
                }
                if(visible<relevant.Count)rows.Children.Add(PButton(L("再看 20 项","Show 20 more"),more,"ReviewMore"));
            };
            list.Expanded+=delegate{if(visible==0)more();};
            var links=ToolPane.Row(table);
            var correct=PButton(L("核对工作关联","Check work links"),()=>ReviewWorkLinks(period,reload),"ReviewLinks");
            links.Children.Add(correct);
            links.Children.Add(PButton(L("去未来林地","Future grove"),OpenFutureGrove,"ReviewGarden"));
            if(coachHost.TrainingEnabled)links.Children.Add(PButton(L("运动周复盘","Exercise week"),()=>OpenActivityReview(period.Start),"ReviewExercise"));
            links.Children.Add(PButton(L("设置项目小径","Project trail"),()=>OpenTrailSettings(null,period.Scale==PlanScale.Week?period.Start:DateTime.Today),"ReviewProjectTrail","SoftButton"));
            parent.Children.Add(PCard(table,"Field",13,10,true));
        }
        static DateTime ReviewNextDate(PlanPeriod r)
        {
            DateTime start=r.End<DateTime.Today?DateTime.Today:r.End.AddDays(1);
            return start>PlanPeriod.Last.AddDays(-6)?DateTime.Today:start;
        }
        Func<bool> ReviewSourceCheck(IEnumerable<PlanSummary> summaries)
        {
            var book=settings.Planner;
            var source=summaries.ToArray();
            var stamps=source.ToDictionary(x=>x.Plan.Id,x=>LocalFiles.Json(x.Plan));
            var steps=source.ToDictionary(x=>x.Plan.Id,x=>LocalFiles.Json(x.Steps.Select(s=>new[]{s.Key,s.Text,s.Done?"1":"0"}).ToArray()));
            return delegate{
                if(book!=settings.Planner)return false;
                var linked=Notes.Entries.Where(r=>r.PlannerId!=null&&stamps.ContainsKey(r.PlannerId)).ToLookup(r=>r.PlannerId);
                var measure=work.BatchGroupWork();
                foreach(var s in source){
                    var key=s.Plan.Id;
                    if(stamps[key]!=LocalFiles.Json(book.Find(key)))return false;
                    var current=new PlanSummary(book.Find(key),linked[key],measure);
                    if(!s.Rounds.Select(r=>r.Id).SequenceEqual(current.Rounds.Select(r=>r.Id))||
                       s.Ticks/TimeSpan.TicksPerMinute!=current.Ticks/TimeSpan.TicksPerMinute||
                       steps[key]!=LocalFiles.Json(current.Steps.Select(t=>new[]{t.Key,t.Text,t.Done?"1":"0"}).ToArray()))return false;
                }
                return true;
            };
        }
        void PreviewNextWork(PlanSummary item,PlanPeriod period,Action reload,Func<bool> verify)
        {
            var p=item.Plan;
            var panel=new ToolPane(window,L("把下一步放进计划","Schedule the next step"),568,500);
            panel.View.Name="ReviewContinue";
            panel.Body.Children.Add(ToolPane.Label(p.Title,true));
            panel.Body.Children.Add(ToolPane.Label(ScheduleProjectLabel(p.ProjectId)+"   ·   "+PlanPace(item),false));
            string remaining=String.Join("\n",item.Steps.Where(s=>!s.Done).Take(4).Select(s=>"· "+s.Text));
            if(remaining.Length>0)panel.Body.Children.Add(ToolPane.Label(remaining,false));
            var next=ReviewNextDate(period);
            if(p.Start>next)next=p.Start.Value;
            var input=PDate(panel.Body,L("准备哪天继续","Continue on"),next);
            input.Name="ReviewContinueDay";input.DisplayDateStart=DateTime.Today;
            var before=ToolPane.Label("",false);panel.Body.Children.Add(before);
            Action show=delegate{
                if(!input.SelectedDate.HasValue)return;
                var day=input.SelectedDate.Value;
                bool keep=p.Start<=day&&day<=p.Finish;
                var text=PlanDates(p,true)+"   →   "+LocalFiles.Day(day);
                before.Text=text+"\n"+(keep?L("只标记推进日，原起止日期不变。","Pin this day within the existing range."):
                    L("超出当前排期，下一步将预览改期及关联影响。","Outside the current dates. Preview schedule changes next."))+
                    L("沿用同一计划和各轮勾选。"," Keep the same plan and checklist history.");
            };
            input.SelectedDateChanged+=delegate{show();};show();
            panel.Button(panel.Actions,L("按此继续","Continue"),delegate{
                if(!verify()){panel.Status.Text=L("来源已变，请先刷新复盘。","Source changed. Reopen the review.");return;}
                if(!input.SelectedDate.HasValue||input.SelectedDate<DateTime.Today||input.SelectedDate>PlanPeriod.Last)return;
                var day=input.SelectedDate.Value;panel.View.Close();
                if(p.Start<=day&&day<=p.Finish){
                    ChangePlan(p,c=>c.Pin=LocalFiles.Day(day),L("已标记推进日，可撤销。","Work day pinned. Undo available."));
                    GoPlanDay(day,null);
                }else{
                    if(!PlannerVisible)C<RadioButton>("PlannerNav").IsChecked=true;
                    MoveTo(p,day);
                }
            },true).Name="ReviewContinueApply";
            panel.Button(panel.Actions,L("回到依据","See evidence"),delegate{
                panel.View.Close();if(verify())PlanDetails(p);else reload();
            },false);
            panel.Button(panel.Actions,L("取消","Cancel"),panel.View.Close,false);
            PlanPane(panel);
        }
        void ReviewWorkLinks(PlanPeriod r,Action reload)
        {
            var pane=new ToolPane(window,L("核对工作关联","Work links"),660,620);
            var rangeIds=new HashSet<string>(settings.Work.Timeline.Spans.Values.Where(x=>x.Category>=0&&
                String.CompareOrdinal(x.Day,LocalFiles.Day(r.Start))>=0&&String.CompareOrdinal(x.Day,LocalFiles.Day(r.End))<=0)
                .Select(x=>x.TaskId));
            var rows=Notes.Entries.Where(e=>e.Mode!=TimerMode.Alarm && e.Outcome!=NoteOutcome.Active &&
                (rangeIds.Contains(e.Id)||e.Started.LocalDateTime.Date>=r.Start&&e.Started.LocalDateTime.Date<=r.End)).OrderByDescending(e=>e.Started).ToList();
            if(rows.Count==0){pane.Status.Text=L("本期没有已结束的工作记录。","No completed work sessions in this period.");PlanPane(pane);return;}
            var labels=rows.Select(e=>e.Started.LocalDateTime.ToString("MM-dd HH:mm")+"   "+ShortTask(e.Title)+"   ·   "+
                ScheduleProjectLabel(Projects.ProjectIdForNote(e.Id))).ToArray();
            var task=ToolPane.Choices(pane.Body,L("计时轮次","Session"),labels,0);
            task.Name="ReviewLinkTask";task.Width=388;
            var current=ToolPane.Label("",true);pane.Body.Children.Add(current);
            var search=pane.Field(pane.Body,L("搜索计划","Find plan"),"",false);search.Name="ReviewLinkSearch";
            var target=ToolPane.Choices(pane.Body,L("关联计划","Link to"),new[]{"—"},0);target.Width=388;target.Name="ReviewLinkPlan";
            var group=ToolPane.Check(pane.Body,L("同时修正本期同组、原关联相同的已结束轮次","Also fix matching finished sessions in this group and period"),false);group.Name="ReviewLinkGroup";
            var note=ToolPane.Label("",false);pane.Body.Children.Add(note);
            pane.Body.Children.Add(ToolPane.Label(L("工时将归入新计划。仅同一编号的步骤沿用勾选，其他步骤留在工作记录中。原文、项目、总工时和树不变。","Time moves to the new plan. Only steps with matching IDs carry over progress. Other steps stay in the work log. Text, projects, total time and trees are unchanged."),false));
            List<ScheduledPlan> plans=null;List<TaskEntry> selected=null;string link=null,oldStamp=null,goalStamp=null;TaskEntry source=null;
            Dictionary<TaskEntry,string> stamps=null;
            Func<string,string> planStamp=key=>LocalFiles.Json(settings.Planner.Find(key));
            target.SelectionChanged+=delegate{
                goalStamp=target.SelectedIndex>0&&target.SelectedIndex<=plans.Count?LocalFiles.Json(plans[target.SelectedIndex-1]):null;
            };
            Action show=delegate{
                if(source==null)return;
                selected=group.IsChecked==true?rows.Where(e=>e.RoundKey==source.RoundKey&&e.PlannerId==link&&
                    Projects.ProjectIdForNote(e.Id)==Projects.ProjectIdForNote(source.Id)).ToList():new List<TaskEntry>{source};
                stamps=selected.ToDictionary(e=>e,e=>LocalFiles.Json(e));
                note.Text=selected.Count+L(" 轮将更新。可在「我的计划」撤销本次修改。"," session(s). Undo is available in My plans.");
            };
            Action update=delegate{
                if(task.SelectedIndex<0)return;
                source=rows[task.SelectedIndex];link=source.PlannerId;oldStamp=planStamp(link);
                var project=Projects.ProjectIdForNote(source.Id);
                var original=settings.Planner.Find(link);
                current.Text=L("当前关联 · ","Currently linked · ")+(original==null?L("临时工作","Unlinked"):original.Title);
                string q=search.Text.Trim();
                plans=settings.Planner.Items.Values.Where(p=>!p.Milestone&&p.Title.IndexOf(q,StringComparison.CurrentCultureIgnoreCase)>=0)
                    .OrderByDescending(p=>p.ProjectId==project).ThenBy(p=>p.Done).ThenByDescending(p=>p.Priority)
                    .ThenByDescending(p=>p.Begin).ThenBy(p=>p.Id).Take(150).ToList();
                string[] options=new[]{L("解除关联 · 作为临时工作","Unlink · unplanned work")}.Concat(plans.Select(p=>
                    ScheduleProjectLabel(p.ProjectId)+" · "+p.Title+" · "+PlanDates(p,true)+"  #"+p.Id.Substring(0,6))).ToArray();
                target.ItemsSource=options;
                int pos=plans.FindIndex(p=>p.Id==link);
                target.SelectedIndex=pos<0&&link!=null?-1:pos+1;
                show();
            };
            search.TextChanged+=delegate{update();};task.SelectionChanged+=delegate{group.IsChecked=false;update();};group.Click+=delegate{show();};
            pane.Button(pane.Actions,L("保存关联","Save link"),delegate{
                if(target.SelectedIndex<0||source==null){pane.Status.Text=L("请先选择计划或解除关联。","Choose a plan or unlink.");return;}
                var goal=target.SelectedIndex==0?null:plans[target.SelectedIndex-1];
                var id=goal==null?null:goal.Id;
                if(id==link){pane.Status.Text=L("关联没有变化。","No changes.");return;}
                var batch=selected.ToList();var old=link;
                if(oldStamp!=planStamp(old)||!batch.Contains(source)||
                   batch.Any(e=>!Notes.Entries.Contains(e)||e.Outcome==NoteOutcome.Active||e.PlannerId!=old||stamps[e]!=LocalFiles.Json(e))||
                   goal!=null&&(settings.Planner.Find(id)!=goal||goalStamp!=planStamp(id))){
                    pane.Status.Text=L("记录已变化，请重新打开。","Records changed. Reopen to review.");return;
                }
                var corrected=goal==null?null:PlanSummary.WithCorrectedLinks(goal,Notes.Entries.Where(e=>e.PlannerId==id),batch);
                if(corrected!=goal)settings.Planner.Items[id]=corrected;
                foreach(var e in batch)e.PlannerId=id;
                if(!Save(store.Save)){
                    foreach(var e in batch)e.PlannerId=old;
                    if(corrected!=goal)settings.Planner.Items[id]=goal;
                    pane.Status.Text=L("保存失败，已恢复原关联。","Save failed. Previous links retained.");return;
                }
                var after=batch.ToDictionary(e=>e,e=>LocalFiles.Json(e));
                var origStamp=oldStamp;
                var updatedStamp=planStamp(id);
                Func<IEnumerable<string>> related=()=>Notes.Entries.Where(e=>e.PlannerId!=null&&(e.PlannerId==id||e.PlannerId==old))
                    .Select(e=>e.Id+"/"+e.PlannerId).OrderBy(x=>x,StringComparer.Ordinal);
                var membership=related().ToArray();
                pane.View.Close();
                PlanChanged(L("已更正关联 · ","Links corrected · ")+batch.Count,delegate{
                    if(batch.Any(e=>!Notes.Entries.Contains(e)||after[e]!=LocalFiles.Json(e))||
                       origStamp!=planStamp(old)||updatedStamp!=planStamp(id)||!membership.SequenceEqual(related()))
                        throw new ArgumentException(L("记录已变化，请重新核对。","Records changed. Recheck links."));
                    if(corrected!=goal)settings.Planner.Items[id]=goal;
                    foreach(var e in batch)e.PlannerId=old;
                });
                reload();
            },true).Name="ReviewLinkSave";
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            update();PlanPane(pane);
        }
    }
}
