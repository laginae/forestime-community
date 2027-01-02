// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        void PlanPane(ToolPane pane)
        {
            if (window.IsVisible) pane.View.Owner=window;
            pane.View.PreviewKeyDown += (s,e)=>{ if(e.Key==Key.Escape && !(Keyboard.FocusedElement is ComboBox))pane.View.Close(); };
            ShowTool(pane,false);
        }
        DatePicker PDate(Panel parent,string name,DateTime date)
        {
            var d=ToolPane.Date(parent,name,date);
            d.DisplayDateStart=PlanPeriod.First; d.DisplayDateEnd=PlanPeriod.Last;
            d.Width=150; d.Margin=new Thickness(5,0,10,0); d.FirstDayOfWeek=DayOfWeek.Monday;
            return d;
        }
        void PickPlanDate()
        {
            var pane=new ToolPane(window,L("前往日期","Jump to date"),420,350);
            var d=PDate(ToolPane.Row(pane.Body),L("查看","Show"),planAnchor);
            pane.Button(pane.Actions,L("前往","Go"),delegate {
                if(!d.SelectedDate.HasValue)return;
                planAnchor=d.SelectedDate.Value;planFilter=PlanFilter.Period;pane.View.Close();DrawPlans(true);
            },true);
            PlanPane(pane);
        }
        void SearchPlans()
        {
            var pane=new ToolPane(window,L("搜索计划","Find plans"),440,330);
            var query=pane.Field(pane.Body,L("计划名称","Plan title"),planSearch,false);
            query.MaxLength=TaskNotebook.NameLimit;
            var all=ToolPane.Check(pane.Body,L("搜索所有日期","Search all dates"),!gantt);
            pane.Button(pane.Actions,L("搜索","Find"),delegate {
                planSearch=query.Text.Trim();
                if(all.IsChecked==true){gantt=false;planFilter=PlanFilter.All;}
                pane.View.Close();DrawPlans(true);
            },true).IsDefault=true;
            PlanPane(pane); if(pane.View.IsVisible)query.Focus();
        }
        void PlanOptions()
        {
            var pane=new ToolPane(window,L("计划设置","Plan settings"),548,608);
            var allowance=pane.Field(pane.Body,L("每天可用专注时间（分钟，可留空）","Available focus minutes per day (optional)"),
                settings.Planner.DailyMinutes>0?settings.Planner.DailyMinutes.ToString():"",false);
            allowance.Name="DailyPlanMinutes";
            pane.Body.Children.Add(ToolPane.Label(L("仅本机。留空按过去 28 天有记录日的工时中位数取八成；不足三天先用 100 分钟。可填 5–1440。此值供周计划和试排参考。","Local only. Use 5–1440 minutes or leave blank for 80% of the 28-day active-day median, initially 100 min until 3 days are logged."),false));
            var first=ToolPane.Check(pane.Body,L("空闲时启动森时，先打开我的计划","Open My plans on startup when idle"),settings.StartOnPlans);
            var showCard=ToolPane.Check(pane.Body,L("在收工复盘显示林地周卡入口","Offer a forest postcard in reviews"),!settings.HideWeeklyCard);
            showCard.Name="PlanShowCard";
            pane.Body.Children.Add(ToolPane.Label(L("清单按日期范围展示。同一项计划可以跨天，计时后会汇总全部关联轮次。","A plan may span days. Its time includes all linked rounds."),false));
            pane.Body.Children.Add(ToolPane.Label(L("坚果云同步 · 实验","Nutstore sync · Experimental"),true));
            var sync=ToolPane.Check(pane.Body,L("在已启用的坚果云同步中加入我的计划","Include plans in existing Nutstore sync"),settings.SyncPlanner);
            pane.Body.Children.Add(ToolPane.Label(L("默认仅本机。开启前请确认所有电脑都支持计划同步。将同步标题、排期、清单、层级及状态，项目标签仍留在本机。关闭不能撤回已传到其他设备的副本。","Local by default. Check plan sync support on every device first. Titles, dates, steps, hierarchy and status sync. Project tags stay local. Turning off sync cannot recall shared copies."),false));
            pane.Body.Children.Add(ToolPane.Label(L("开始计时后，写入工作记录的内容依照原有同步与总结设置处理。","Started work follows existing record sync and summary settings."),false));
            pane.Button(pane.Actions,L("保存","Save"),delegate {
                int minutes=0;
                if(allowance.Text.Trim().Length>0&&(!Int32.TryParse(allowance.Text.Trim(),out minutes)||minutes<5||minutes>1440)){
                    pane.Status.Text=L("请填写 5 至 1440 的整数，或留空。","Use a whole number from 5 to 1440 or leave blank.");return;}
                settings.Planner.DailyMinutes=minutes;
                settings.StartOnPlans=first.IsChecked==true; settings.SyncPlanner=sync.IsChecked==true;
                settings.HideWeeklyCard=showCard.IsChecked!=true;
                Save();pane.View.Close();if(PlannerVisible)DrawPlans();
            },true);
            pane.Button(pane.Actions,L("管理项目","Projects"),delegate {pane.View.Close();OpenProjectManagerDialog();},false);
            pane.Button(pane.Actions,L("导入手机修改…","Import edits…"),delegate {ImportPocket(pane);},false);
            PlanPane(pane);
        }
        ScheduledPlan SeedPlan(ScheduledPlan parent)
        {
            var scale=parent==null?planScale:(PlanScale)Math.Max(0,(int)parent.Scale-1);
            var at=planAnchor;
            if(parent!=null && parent.Start.HasValue && (at<parent.Start || at>parent.Finish))at=parent.Start.Value;
            var span=new PlanPeriod(at,scale);
            var p=new ScheduledPlan { Scale=scale, Parent=parent==null?null:parent.Id,
                ProjectId=parent==null?planProject??Projects.ActiveDefaultProjectId(LocalFiles.Day(at)):parent.ProjectId,
                Category=parent==null?Math.Max(0,work.Category):parent.Category,
                SessionMinutes=parent==null?Math.Max(1,Math.Min(5999,(int)(settings.DraftDurationMs/60000))):parent.SessionMinutes };
            if(planFilter!=PlanFilter.Inbox || parent!=null)
            {
                p.Begin=LocalFiles.Day(span.Start); p.Due=LocalFiles.Day(span.End);
            }
            return p;
        }
        void NewPlan(ScheduledPlan parent) { EditScheduled(SeedPlan(parent)); }
        void ReviewCarryOver()
        {
            var candidates=PreviousPlanItems(settings.Planner.Items.Values.Where(MatchesProject),DateTime.Today);
            if(candidates.Count==0){DrawPlans();return;}
            var pane=new ToolPane(window,L("昨日未完","Pick up from yesterday"),575,475);
            var body=pane.Body;
            var startDay=DateTime.Today;
            body.Children.Add(ToolPane.Label(L("逐项决定今天还要做什么。已勾选的步骤不会重复带入。","Decide what to carry over. Checked steps stay in history."),false));
            var selector=ToolPane.Choices(body,L("昨日未完","Unfinished plans"),
                candidates.Select((item,i)=>(i+1)+".  "+item.Title+"  ·  "+ProjectDisplayName(item.ProjectId)+"  ·  "+PlanDates(item)).ToArray(),0);
            selector.Name="CarryPick";selector.HorizontalAlignment=HorizontalAlignment.Stretch;
            var box=new StackPanel();body.Children.Add(box);
            Action show=delegate{
                box.Children.Clear();
                if(selector.SelectedIndex<0)return;
                var p=candidates[selector.SelectedIndex];
                var stamp=LocalFiles.Json(p);
                var sum=SummaryOf(p);
                var pending=sum.Steps.Where(x=>!x.Done).ToArray();
                var card=new StackPanel();
                var frame=PCard(card,"Field",11,13,true);
                frame.Margin=new Thickness(0,10,0,10);box.Children.Add(frame);
                card.Children.Add(ToolPane.Label(p.Title,true));
                card.Children.Add(ToolPane.Label(PlanDates(p,true)+"  ·  "+ProjectDisplayName(p.ProjectId)+"  ·  "+
                    L("累计投入 ","Logged ")+Spent(sum.Ticks)+"  ·  "+pending.Length+L(" 项待办"," open steps"),false));
                foreach(var step in pending.Take(4))card.Children.Add(ToolPane.Label("•  "+step.Text,false));
                if(pending.Length>4)card.Children.Add(ToolPane.Label(L("另有 ","Plus ")+(pending.Length-4)+L(" 项"," more"),false));
                Func<bool> valid=delegate{
                    if(DateTime.Today==startDay && settings.Planner.Find(p.Id)==p && !p.Done && stamp==LocalFiles.Json(p) &&
                        PreviousPlanItems(new[]{p},startDay).Count==1)return true;
                    pane.Status.Text=L("计划或日期已变化，重新打开查看。","Plan or date changed. Reopen to check.");return false;
                };
                var actions=ToolPane.Row(box);
                pane.Button(actions,L("今天继续","Continue today"),delegate{
                    if(!valid())return;pane.View.Close();
                    ChangePlan(p,d=>d.Pin=LocalFiles.Day(startDay),L("已加到今天，原排期保留。","Pinned today. Original dates kept."));
                },true).Name="CarryToday";
                pane.Button(actions,L("改期","Reschedule"),delegate{if(valid()){pane.View.Close();PickNewDates(p);}},false).Name="CarryDates";
                pane.Button(actions,L("拆小","Split steps"),delegate{if(valid()){pane.View.Close();EditRemaining(p);}},false).Name="CarrySplit";
                var cancel=pane.Button(actions,L("取消计划","Cancel plan"),delegate{},false);
                cancel.Name="CarryCancel";cancel.Foreground=UiTheme.Get("Alert");
                bool chosen=false;
                cancel.Click+=delegate{
                    if(!valid())return;
                    if(!chosen){chosen=true;cancel.Content=L("确定取消","Confirm");
                        pane.Status.Text=L("将从计划中移除，保留工作记录、子计划和实际工时。可撤销。","Remove this plan. Keep records, children and hours. Undo is available.");return;}
                    pane.View.Close();RemoveScheduled(p);
                };
                box.Children.Add(ToolPane.Label(L("「今天继续」只加入今天的清单，不会启动计时。","Continue today adds a plan without starting the timer."),false));
            };
            selector.SelectionChanged+=delegate{pane.Status.Text="";show();};show();
            pane.Button(pane.Actions,L("稍后再看","Later"),pane.View.Close,false);
            PlanPane(pane);
        }
        void EditRemaining(ScheduledPlan p)
        {
            var summary=SummaryOf(p);
            var pane=new ToolPane(window,L("拆成小步骤","Split into steps"),520,510);
            var stamp=LocalFiles.Json(p);
            pane.Body.Children.Add(ToolPane.Label(p.Title,true));
            var done=summary.Steps.Where(x=>x.Done).ToList();
            pane.Body.Children.Add(ToolPane.Label(L("把下一步写成一件能立刻做的事。每行一个步骤，已完成的内容会保留。","One small action per line. Completed steps stay in history."),false));
            var input=pane.Field(pane.Body,L("剩余步骤","Remaining steps"),String.Join(Environment.NewLine,summary.Steps.Where(x=>!x.Done).Select(x=>x.Text)),true);
            input.Name="RemainingSteps";input.Height=164;input.MaxLength=TaskNotebook.PlanLimit;
            var pin=ToolPane.Check(pane.Body,L("保存后加入今日清单","Add to today after saving"),true);
            pane.Button(pane.Actions,L("保存步骤","Save steps"),delegate{
                if(settings.Planner.Find(p.Id)!=p||stamp!=LocalFiles.Json(p)||!SummaryOf(p).Steps.Select(x=>x.Key+"\n"+x.Text+"\n"+x.Done)
                    .SequenceEqual(summary.Steps.Select(x=>x.Key+"\n"+x.Text+"\n"+x.Done))){
                    pane.Status.Text=L("步骤已变化，请重新打开。","Steps changed. Reopen to check.");return;}
                if(String.IsNullOrWhiteSpace(input.Text)){pane.Status.Text=L("请写下至少一个步骤。","Add at least one step.");return;}
                var copy=p.Copy();
                // 完成项单独保留，避免同名步骤被误认为已勾选。
                var pending=new PlanSummary(p,new TaskEntry[0],null);
                pending.Steps.Clear();pending.Steps.AddRange(summary.Steps.Where(x=>!x.Done));
                pending.EditLines(copy,input.Text);
                foreach(var s in done)
                {
                    copy.Lines.Add(new PlanLink{Key=s.Key,Label=s.Text});
                    if(!s.Recorded)copy.Checked.Add(s.Key);
                }
                if(!copy.Valid()){pane.Status.Text=L("步骤过长，请缩短后再保存。","Shorten the steps before saving.");return;}
                pane.View.Close();
                ChangePlan(p,c=>{c.Lines=copy.Lines;c.Checked=copy.Checked;c.Removed=copy.Removed;
                    if(pin.IsChecked==true)c.Pin=LocalFiles.Day(DateTime.Today);},L("步骤已更新","Steps saved"));
            },true).Name="RemainingSave";
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            PlanPane(pane);
        }
        void PickNewDates(ScheduledPlan p)
        {
            if(p.Done){PlanNotice(L("已完成计划保留原日期。","Completed dates stay unchanged."));return;}
            var pane=new ToolPane(window,L("改期","Reschedule"),510,420);
            var stamp=LocalFiles.Json(p);
            pane.Body.Children.Add(ToolPane.Label(p.Title,true));
            pane.Body.Children.Add(ToolPane.Label(L("当前  ","Current  ")+PlanDates(p,true),false));
            var conflict=ScheduleConflict(p);
            if(!String.IsNullOrEmpty(conflict))
            {
                var banner=ToolPane.Label(conflict,true);banner.Foreground=UiTheme.Get("Alert");pane.Body.Children.Add(banner);
            }
            int span=p.Start.HasValue?(p.Finish.Value-p.Start.Value).Days:0;
            DateTime start=p.Start??DateTime.Today;
            if(p.Overdue(DateTime.Today))start=DateTime.Today;
            var row=ToolPane.Row(pane.Body);
            var from=PDate(row,L("从","From"),start);from.Name="ShiftBegin";
            var until=PDate(row,L("到","To"),start.AddDays(Math.Min(span,(PlanPeriod.Last-start).Days)));until.Name="ShiftDue";until.IsEnabled=!p.Milestone;
            from.SelectedDateChanged+=delegate{if(from.SelectedDate.HasValue)until.SelectedDate=from.SelectedDate.Value.AddDays(
                Math.Min(span,(PlanPeriod.Last-from.SelectedDate.Value).Days));};
            var shortcuts=ToolPane.Row(pane.Body);
            pane.Button(shortcuts,L("明天","Tomorrow"),delegate{from.SelectedDate=DateTime.Today.AddDays(1);},false);
            pane.Button(shortcuts,L("下周一","Next Monday"),delegate{from.SelectedDate=new PlanPeriod(DateTime.Today,PlanScale.Week).Start.AddDays(7);},false);
            Action<bool> change=scheduled=>{
                if(settings.Planner.Find(p.Id)!=p||stamp!=LocalFiles.Json(p)){pane.Status.Text=L("计划已变化，请重新打开。","Plan changed. Reopen to check.");return;}
                if(scheduled&&(!from.SelectedDate.HasValue||!until.SelectedDate.HasValue||from.SelectedDate>until.SelectedDate)){
                    pane.Status.Text=L("请检查起止日。","Check the date range.");return;}
                var next=p.Copy();next.Schedule(scheduled?from.SelectedDate:null,scheduled?until.SelectedDate:null);
                if(!scheduled)next.Pin=null;
                pane.View.Close();SubmitShift(p,next);
            };
            pane.Button(pane.Actions,L("预览改期","Preview dates"),delegate{change(true);},true).Name="ShiftSchedule";
            if(p.Start.HasValue)pane.Button(pane.Actions,L("移至待安排","Unschedule"),delegate{change(false);},false).Name="ShiftInbox";
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            PlanPane(pane);
        }
        void RemoveScheduled(ScheduledPlan p)
        {
            if(settings.Planner.Find(p.Id)!=p)return;
            var draft=settings.NextWork!=null&&settings.NextWork.PlannerId==p.Id?LocalFiles.Json(settings.NextWork):null;
            ClearAutoPlan(p.Id);
            string after=LocalFiles.Json(settings.NextWork);
            settings.Planner.Items.Remove(p.Id);
            PlanChanged(L("已移除计划，工作历史保留","Plan removed. Work history retained."),delegate{
                if(settings.Planner.Find(p.Id)!=null)throw new ArgumentException(L("计划已恢复。","Already restored."));
                settings.Planner.Put(p);
                if(draft!=null&&LocalFiles.Json(settings.NextWork)==after)settings.NextWork=LocalFiles.Parse<NextWorkDraft>(draft);
            });
        }
        void QuickPlan()
        {
            var seed=SeedPlan(null);
            var pane=new ToolPane(window,L("快速添加","Quick add"),515,425);
            var title=pane.Field(pane.Body,L("每行一项计划","One plan per line"),"",true);
            title.Height=112;title.MaxLength=8000;
            pane.Body.Children.Add(ToolPane.Label(L("行尾可用空格加预计时长。例如「核对图注 30分钟」「核对数据 2番茄」。一番茄按 25 分钟估算，不改计时长度。","Optionally end a line with a space and an estimate, e.g. “Check figures 30m” or “Review data 2p”. One p = 25 min. The timer stays unchanged."),false));
            pane.Body.Children.Add(ToolPane.Label(PlanDates(seed,true)+"   ·   "+ProjectDisplayName(seed.ProjectId),false));
            pane.Button(pane.Actions,L("添加到清单","Add plans"),delegate {
                var labels=title.Text.Split('\n').Select(s=>s.Trim()).Where(s=>s.Length>0).ToList();
                if(labels.Count==0 || labels.Any(s=>s.Length>TaskNotebook.NameLimit))
                {pane.Status.Text=L("请填写计划，每项最多 120 字。","Enter plans of up to 120 characters each.");return;}
                var added=new List<ScheduledPlan>();
                foreach(var label in labels)
                {
                    var p=seed.Copy();p.Id=Guid.NewGuid().ToString("N");p.Title=label;
                    var duration=System.Text.RegularExpressions.Regex.Match(label,@"\s+([0-9]+)\s*(分钟|分|番茄钟?|min|m|p)$",
                        System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    if(duration.Success){
                        int quantity;
                        var unit=duration.Groups[2].Value.ToLowerInvariant();
                        int scale=unit=="p"||unit.StartsWith("番茄")?25:1;
                        if(!Int32.TryParse(duration.Groups[1].Value,out quantity)||quantity<1||quantity>1000000/scale){
                            pane.Status.Text=L("请核对行尾预计分钟或番茄数量。","Check the estimate at the end of each line.");return;
                        }
                        p.Title=label.Substring(0,duration.Index).Trim();
                        p.Estimate=quantity*scale;
                    }
                    p.FirstBegin=p.Begin;p.FirstDue=p.Due;
                    if(!p.Valid()){pane.Status.Text=L("请核对这项计划。","Review this plan.");return;}
                    added.Add(p);
                }
                var book=settings.Planner;
                foreach(var p in added)book.Put(p);
                var saved=added.ToDictionary(p=>p.Id,p=>LocalFiles.Json(p));
                planFilter=seed.Begin==null?PlanFilter.Inbox:PlanFilter.Period;
                planSearch="";pane.View.Close();PlanChanged(L("已添加 ","Added ")+labels.Count,delegate{
                    if(book!=settings.Planner||saved.Any(k=>LocalFiles.Json(book.Find(k.Key))!=k.Value)||
                       Notes.Entries.Any(e=>e.PlannerId!=null&&saved.ContainsKey(e.PlannerId))||
                       settings.NextWork!=null&&settings.NextWork.PlannerId!=null&&saved.ContainsKey(settings.NextWork.PlannerId)||
                       book.Items.Values.Any(n=>n.Parent!=null&&saved.ContainsKey(n.Parent)||n.Requires!=null&&saved.ContainsKey(n.Requires)))
                        throw new ArgumentException(L("计划已有变更或工作记录，无法撤销。","Plans changed or have linked work. Undo unavailable."));
                    foreach(var id in saved.Keys)book.Items.Remove(id);
                });
            },true).Name="QuickPlanSave";
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            PlanPane(pane); if(pane.View.IsVisible)title.Focus();
        }
        void EditScheduled(ScheduledPlan p,List<TaskEntry> attach=null)
        {
            var original=settings.Planner.Find(p.Id);
            bool fresh=original==null;
            bool fromCalendar=!fresh&&journalVisible&&C<RadioButton>("CalendarNav").IsChecked==true;
            var stamp=LocalFiles.Json(p);
            if(!fresh && original!=p) {DrawPlans();return;}
            var summary=attach==null ? SummaryOf(p) : new PlanSummary(p,attach,work.GroupWorkTicks);
            var pane=new ToolPane(window,fresh?L("新建计划","New plan"):L("编辑计划","Edit plan"),604,710);
            var body=pane.Body;
            var title=pane.Field(body,L("计划名称","Title"),p.Title,false);
            title.Name="ScheduleTitle"; title.MaxLength=TaskNotebook.NameLimit;
            if(attach!=null)body.Children.Add(ToolPane.Label(L("保存后会关联这组工作的 ","Rounds to link in this group · ")+attach.Count+L(" 轮，保留原始记录。"," · Original records stay intact."),false));
            var row=ToolPane.Row(body);
            var important=ToolPane.Check(row,L("重点","Priority"),p.Priority);
            var milestone=ToolPane.Check(row,L("里程碑","Milestone"),p.Milestone);
            var unscheduled=ToolPane.Check(row,L("暂不排期","Unscheduled"),p.Begin==null);
            body.Children.Add(ToolPane.Label(L("计划周期","Planning horizon"),true));
            var scaleRow=ToolPane.Row(body);
            var scale=ToolPane.Choices(scaleRow,L("周期","Period"),Enumerable.Range(0,5).Select(i=>ScaleTitle((PlanScale)i)).ToArray(),(int)p.Scale);
            scale.Name="ScheduleScale";
            var dates=ToolPane.Row(body);
            var from=PDate(dates,L("从","From"),p.Start??planAnchor); from.Name="ScheduleFrom";
            var until=PDate(dates,L("到","To"),p.Finish??planAnchor); until.Name="ScheduleUntil";
            Action adjust=delegate{
                dates.IsEnabled=unscheduled.IsChecked!=true;
                until.IsEnabled=milestone.IsChecked!=true;
                if(!until.IsEnabled)until.SelectedDate=from.SelectedDate;
            };
            Action align=delegate {
                var period=new PlanPeriod(from.SelectedDate??planAnchor,(PlanScale)scale.SelectedIndex);
                unscheduled.IsChecked=false;
                from.SelectedDate=period.Start;
                until.SelectedDate=period.End;
                adjust();
            };
            pane.Button(scaleRow,L("按周期填日期","Align dates"),align,false);
            pane.Button(scaleRow,L("下一周期","Next period"),delegate{
                var next=PlanPeriod.Advance(from.SelectedDate??planAnchor,(PlanScale)scale.SelectedIndex,1);
                if(next<=PlanPeriod.Last){from.SelectedDate=next;align();}
            },false);
            from.SelectedDateChanged+=delegate {
                if(from.SelectedDate.HasValue && (from.SelectedDate>until.SelectedDate || milestone.IsChecked==true ||
                    (PlanScale)scale.SelectedIndex==PlanScale.Day && p.Begin==p.Due)) until.SelectedDate=from.SelectedDate;
            };
            scale.SelectionChanged+=delegate {if(scale.SelectedIndex>=0)align();};
            unscheduled.Click+=delegate {adjust();};milestone.Click+=delegate {adjust();};adjust();
            var columns=new UniformGrid { Columns=2 };
            body.Children.Add(columns);
            Func<string,StackPanel> column=caption=>{
                var panel=new StackPanel { Margin=new Thickness(0,0,9,0) };
                columns.Children.Add(panel);panel.Children.Add(ToolPane.Label(caption,true));return panel;
            };
            var opts=BuildEntryProjectOptions(p.ProjectId);
            var projects=ToolPane.Choices(column(L("项目","Project")),L("项目","Project"),opts.Select(a=>a.Label).ToArray(),Math.Max(0,opts.FindIndex(a=>a.Key==p.ProjectId)));
            projects.Name="ScheduleProject";projects.Width=233;
            var categories=ToolPane.Choices(column(L("工作类型","Work type")),L("类型","Type"),LanguageEnglish?
                new[]{"Focus","Admin","Study","Writing & research"}:WorkStatistics.CategoryNames,p.Category);
            categories.Width=233;categories.Name="ScheduleCategory";
            var estimatePanel=new StackPanel(); var sessionPanel=new StackPanel(); columns.Children.Add(estimatePanel);columns.Children.Add(sessionPanel);
            var estimate=pane.Field(estimatePanel,L("总预计 · 分钟或番茄","Estimate · minutes"),MinutesInput(p.Estimate),false);
            estimate.Name="ScheduleEstimate";estimate.Margin=new Thickness(0,4,15,4);
            estimate.ToolTip=L("例如 90 或 3番茄，1 番茄 = 25 分钟","e.g. 90 or 3p (1p = 25 min)");
            var session=pane.Field(sessionPanel,L("每轮专注 · 分钟","Minutes per round"),p.SessionMinutes.ToString(),false);
            session.Margin=new Thickness(0,4,15,4);session.Name="ScheduleSession";
            var steps=pane.Field(body,L("具体事项 · 每行一项，开始时只带入未完成项","Checklist · one per line, only pending steps carry over"),
                String.Join(Environment.NewLine,summary.Steps.Select(s=>s.Text)),true);
            steps.Height=92;steps.MaxLength=TaskNotebook.PlanLimit;steps.Name="ScheduleSteps";
            var relations=new UniformGrid{Columns=2};body.Children.Add(relations);columns=relations;
            var choices=settings.Planner.Items.Values.Where(x=>x.Id!=p.Id).OrderBy(x=>x.Title).ThenBy(x=>x.Begin).ToList();
            var labels=new[]{L("无","None")}.Concat(choices.Select(x=>x.Title+" · "+PlanDates(x,true))).ToArray();
            var parent=ToolPane.Choices(column(L("上级目标","Parent goal")),L("上级目标","Parent"),labels,1+choices.FindIndex(x=>x.Id==p.Parent));
            var dep=ToolPane.Choices(column(L("前置任务","Predecessor")),L("前置任务","Predecessor"),labels,1+choices.FindIndex(x=>x.Id==p.Requires));
            parent.Name="ScheduleParent";dep.Name="ScheduleDepends";parent.Width=dep.Width=233;
            if(p.Moves>0)body.Children.Add(ToolPane.Label(L("最初排期  ","Original  ")+p.FirstBegin+" – "+p.FirstDue+"    ·    "+p.Moves+L(" 次调整"," moves"),false));
            body.Children.Add(ToolPane.Label(L("总预计可填 90 或 3番茄。每个番茄按 25 分钟换算，每轮时长单独设置。","Use 90 for minutes or 3p for three 25-minute units. Set the length of each round independently."),false));
            Action<bool> commit=start=>{
                if(settings.Planner.Find(p.Id)!=original || stamp!=LocalFiles.Json(p) ||
                    attach!=null && attach.Any(r=>!Notes.Entries.Contains(r)||settings.Planner.Find(r.PlannerId)!=null))
                {pane.Status.Text=L("计划或关联记录已变化，请重新打开核对。","Plan or linked records changed. Reopen to review.");return;}
                var next=p.Copy();
                try
                {
                    next.Title=title.Text.Trim();
                    if(next.Title.Length==0)throw new ArgumentException(L("请先填写名称。","Please enter a title."));
                    next.Scale=(PlanScale)scale.SelectedIndex;
                    next.Priority=important.IsChecked==true; next.Milestone=milestone.IsChecked==true;
                    bool scheduled=unscheduled.IsChecked!=true;
                    if(scheduled && (!from.SelectedDate.HasValue || !until.SelectedDate.HasValue))
                        throw new ArgumentException(L("请选择起止日期或暂不排期。","Pick two dates or leave unscheduled."));
                    if(fresh)next.Begin=next.Due=next.FirstBegin=next.FirstDue=null;
                    next.Schedule(scheduled?from.SelectedDate:null,scheduled?until.SelectedDate:null);
                    next.Category=categories.SelectedIndex;
                    if(projects.SelectedIndex<0)throw new ArgumentException(L("请选择项目。","Select a project."));
                    next.ProjectId=opts[projects.SelectedIndex].Key;
                    string raw=estimate.Text.Trim();
                    if(raw.EndsWith("p",StringComparison.OrdinalIgnoreCase))raw=raw.Substring(0,raw.Length-1)+"番茄";
                    next.Estimate=ReadMinutes(raw);
                    if(!Int32.TryParse(session.Text,out next.SessionMinutes)||next.SessionMinutes<1||next.SessionMinutes>5999)
                        throw new ArgumentException(L("每轮请填 1 至 5999 整分钟。","Enter 1–5999 whole minutes per round."));
                    next.Parent=parent.SelectedIndex<=0?null:choices[parent.SelectedIndex-1].Id;
                    next.Requires=dep.SelectedIndex<=0?null:choices[dep.SelectedIndex-1].Id;
                    if(!fresh && !SummaryOf(p).Steps.Select(s=>s.Key+"\n"+s.Text+"\n"+s.Done).SequenceEqual(summary.Steps.Select(s=>s.Key+"\n"+s.Text+"\n"+s.Done)))
                        throw new ArgumentException(L("清单刚被修改，请重新打开核对。","Checklist changed. Reopen the editor."));
                    summary.EditLines(next,steps.Text);
                    if(!next.Valid())throw new ArgumentException(L("请检查计划名称、日期、清单和时长。","Check title, dates, steps and duration."));
                    if(settings.Planner.Cycle(next))throw new ArgumentException(L("依赖关系不能成环。","Circular dependencies are not allowed."));
                }
                catch(ArgumentException ex){pane.Status.Text=ex.Message;return;}
                Action<Action> saved=restoreDates=>{
                    if(attach!=null)foreach(var r in attach)r.PlannerId=next.Id;
                    if(next.Estimate!=p.Estimate || attach!=null && next.Estimate.HasValue)
                    {
                        foreach(var group in summary.Rounds.GroupBy(r=>r.RoundKey))
                        {
                            foreach(var r in group) r.TaskEstimateMinutes=null;
                            group.First().TaskEstimateMinutes=next.Estimate;
                        }
                        if(settings.NextWork!=null && settings.NextWork.PlannerId==p.Id)
                            settings.NextWork.TaskEstimateMinutes=next.Estimate;
                    }
                    pane.View.Close();
                    bool keepCalendar=fromCalendar&&!start&&journalVisible&&C<RadioButton>("CalendarNav").IsChecked==true;
                    if(!keepCalendar&&(!PlannerVisible || !MatchesProject(next) || !next.In(Range) || planSearch.Length>0 ||
                         planFilter!=PlanFilter.Period || next.Begin==null))LocatePlan(next);
                    PlanChanged(L("已保存 · ","Saved · ")+next.Title,restoreDates);
                    if(start && !next.Milestone && !next.Done)LaunchPlan(next,false);
                };
                if(!fresh && (p.Begin!=next.Begin || p.Due!=next.Due))
                {
                    if(p.Done){pane.Status.Text=L("已完成计划保留原日期。请先重新打开该计划。","Reopen this completed plan before rescheduling.");return;}
                    SubmitShift(p,next,saved,pane);
                    return;
                }
                settings.Planner.Put(next);
                saved(null);
            };
            pane.Button(pane.Actions,L("保存","Save"),delegate{commit(false);},true).Name="ScheduleSave";
            var launch=pane.Button(pane.Actions,engine.IsBreak||PlanBusy?L("保存并排队","Save & queue"):L("保存并开始","Save & start"),delegate{commit(true);},false);
            launch.Name="ScheduleStart";launch.IsEnabled=!p.Milestone&&!p.Done;
            milestone.Click+=delegate{launch.IsEnabled=milestone.IsChecked!=true&&!p.Done;};
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            PlanPane(pane);if(pane.View.IsVisible && fresh)title.Focus();
        }
        void ToggleComplete(ScheduledPlan p)
        {
            ChangePlan(p,copy=>copy.Completed=p.Done?null:LocalFiles.Day(DateTime.Today),
                p.Done?L("已重新打开","Reopened"):L("已标为完成","Completed"));
        }
        void MoveTo(ScheduledPlan p,DateTime day)
        {
            var next=p.Copy();
            try{next.Schedule(day,day.AddDays(p.Start.HasValue?(p.Finish.Value-p.Start.Value).Days:0));}
            catch(ArgumentException){PlanNotice(L("改期超出日历范围。","Dates are out of range."));return;}
            SubmitShift(p,next);
        }
        void PlanDetails(ScheduledPlan p)
        {
            if(settings.Planner.Find(p.Id)!=p){DrawPlans();return;}
            var pane=new ToolPane(window,L("计划详情","Plan details"),575,590);
            var body=pane.Body;
            var summary=SummaryOf(p);
            var name=ToolPane.Label(p.Title,true);name.Name="PlannerText";name.FontSize=19;body.Children.Add(name);
            body.Children.Add(ToolPane.Label(PlanDates(p,true)+"   ·   "+ProjectDisplayName(p.ProjectId)+"   ·   "+
                (p.Done?L("已完成 ","Done ")+p.Completed:p.Milestone?L("里程碑","Milestone"):p.SessionMinutes+L(" 分钟 / 轮"," min per round")),false));
            if(p.Moves>0)body.Children.Add(ToolPane.Label(L("最初排期   ","Original   ")+p.FirstBegin+" – "+p.FirstDue,false));
            if(!p.Milestone)body.Children.Add(ToolPane.Label(PlanPace(summary),true));
            var row=ToolPane.Row(body);
            pane.Button(row,L("定位盆栽","Find pot"),delegate{
                if(settings.Planner.Find(p.Id)!=p){pane.Status.Text=L("计划已更新，请重新打开。","Reopen this updated plan.");return;}
                pane.View.Close();OpenGardenAt(p);
            },false).Name="PlanFindPot";
            if(!p.Done)
            {
                pane.Button(row,L("今天推进","Focus today"),delegate{
                    pane.View.Close();
                    if(p.Begin==null)MoveTo(p,DateTime.Today);
                    else ChangePlan(p,c=>c.Pin=LocalFiles.Day(DateTime.Today),L("已加入今天，原排期保留","Added to today, dates unchanged"));
                    GoPlanDay(DateTime.Today,null);
                },false);
                pane.Button(row,L("顺延一天","Move +1 day"),delegate{
                    pane.View.Close();MoveTo(p,(p.Start??DateTime.Today).AddDays(1));},false);
                pane.Button(row,L("改期…","Reschedule…"),delegate{pane.View.Close();PickNewDates(p);},false).Name="PlanDatesEdit";
                if(!p.Milestone)pane.Button(row,L("拆小…","Split steps…"),delegate{pane.View.Close();EditRemaining(p);},false).Name="PlanSplitSteps";
                if(!p.Milestone)pane.Button(row,L("设为下一项","Queue next"),delegate{pane.View.Close();LaunchPlan(p,true);},false);
                pane.Button(row,L("提醒我…","Remind me…"),delegate{
                    bool fresh=reminderPane==null;OpenReminders();
                    if(stagePlanReminder!=null)stagePlanReminder(p.Title,p.Finish,fresh);
                },false);
            }
            var parent=settings.Planner.Find(p.Parent);
            var required=settings.Planner.Find(p.Requires);
            Action<string,ScheduledPlan> jump=(label,other)=>{
                if(other==null)return;
                var b=pane.Button(body,label+(other.Done?" ✓ ":"  ")+other.Title,delegate{pane.View.Close();PlanDetails(other);},false);
                b.MaxWidth=430;
            };
            jump(L("上级目标","Parent"),parent);
            jump(L("前置任务","Predecessor"),required);
            var children=settings.Planner.Items.Values.Where(c=>c.Parent==p.Id).OrderBy(c=>c.Begin).ToList();
            if(children.Count>0)body.Children.Add(ToolPane.Label(L("子计划  ","Subplans  ")+children.Count(c=>c.Done)+"/"+children.Count,true));
            foreach(var child in children)jump("›",child);
            pane.Button(body,L("＋ 添加子计划","＋ Add subplan"),delegate{pane.View.Close();NewPlan(p);},false);
            if(!p.Done&&!p.Milestone)pane.Button(body,L("AI 拆解目标…","Break down with AI…"),delegate{pane.View.Close();Assistant(p);},false).Name="SplitGoal";
            if(summary.Steps.Count>0)
            {
                var stepCaption=ToolPane.Label(L("具体事项  ","Checklist  ")+summary.Steps.Count(s=>s.Done)+"/"+summary.Steps.Count,true);
                body.Children.Add(stepCaption);
                foreach(var step in summary.Steps)
                {
                    var check=ToolPane.Check(body,step.Text,step.Done);
                    check.Content=new TextBlock { Name="PlannerText",Text=step.Text,TextWrapping=TextWrapping.Wrap,Foreground=UiTheme.Get("Text") };
                    check.IsEnabled=!step.Recorded;
                    if(step.Recorded)
                    {
                        check.ToolTip=L("已在工作记录中勾选，请到原轮次更正。","Checked in a work record. Edit in that round.");
                        ToolTipService.SetShowOnDisabled(check,true);
                    }
                    check.Click+=delegate {
                        if(settings.Planner.Find(p.Id)!=p){pane.View.Close();DrawPlans();return;}
                        var changed=p.Copy();
                        if(changed.Checked==null)changed.Checked=new List<string>();
                        if(changed.Lines==null)changed.Lines=new List<PlanLink>();
                        if(!changed.Lines.Any(l=>l.Key==step.Key))changed.Lines.Add(new PlanLink {Label=step.Text,Key=step.Key});
                        if(check.IsChecked==true)changed.Checked.Add(step.Key);else changed.Checked.Remove(step.Key);
                        if(!changed.Valid()){check.IsChecked=step.Done;pane.Status.Text=L("请先缩短清单。","Shorten the checklist first.");return;}
                        p.Lines=changed.Lines;p.Checked=changed.Checked;
                        step.Done=check.IsChecked==true;
                        stepCaption.Text=L("具体事项  ","Checklist  ")+summary.Steps.Count(s=>s.Done)+"/"+summary.Steps.Count;
                        PlanChanged(L("清单已更新","Checklist saved"));
                    };
                }
            }
            body.Children.Add(ToolPane.Label(L("关联工作记录   ","Linked work   ")+summary.Rounds.Count,true));
            foreach(var r in summary.Rounds.AsEnumerable().Reverse())
            {
                var b=pane.Button(body,r.Started.ToString("yyyy.MM.dd  HH:mm")+"    "+Spent(r.WorkTicks)+"    "+ShortTask(r.Title)+"   ›",
                    delegate{pane.View.Close();OpenNote(r);},false);
                b.Name="PlanRound";b.MaxWidth=465;
            }
            var del=pane.Button(body,L("删除这项计划","Delete plan"),delegate{},false);
            del.Foreground=UiTheme.Get("Alert");del.Name="DeletePlan";
            bool request=false;
            del.Click+=delegate{
                if(!request){request=true;del.Content=L("再次点击确认删除","Click again to confirm");
                    pane.Status.Text=L("保留子计划、计时草稿和历史记录。","Subplans, queued drafts and history will be kept.");return;}
                pane.View.Close();
                RemoveScheduled(p);
            };
            if(!p.Done&&!p.Milestone)pane.Button(pane.Actions,StartPlanLabel(summary),delegate{pane.View.Close();LaunchPlan(p,false);},true);
            pane.Button(pane.Actions,L("编辑","Edit"),delegate{pane.View.Close();EditScheduled(p);},false).Name="EditOriginalPlan";
            pane.Button(pane.Actions,p.Done?L("重新打开","Reopen"):L("标为完成","Complete"),delegate{pane.View.Close();ToggleComplete(p);},false);
            PlanPane(pane);
        }
    }
}
