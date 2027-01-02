// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;

namespace Forestime
{
    public sealed partial class JournalPages
    {
        StackPanel ReadingRows { get { return Element<StackPanel>("ReadingRows"); } }
        StackPanel ReadingDetails { get { return Element<StackPanel>("ReadingDetails"); } }
        void ClearReading()
        {
            ReadingRows.Children.Clear(); ReadingDetails.Children.Clear();
            Element<StackPanel>("ReadingHeading").Children.Clear();
            annualBoard=null; readingBoard=null;
        }
        UniformGrid readingBoard;
        void SizeCalendarReading()
        {
            var host=Element<Grid>("ReadingCalendar");
            if(host==null||host.ActualWidth<1)return;
            bool compact=host.ActualWidth<860;
            host.ColumnDefinitions[2].Width=new GridLength(compact?202:calendarFocus?304:266);
            if(annualBoard!=null)annualBoard.Columns=host.ActualWidth>1180?4:host.ActualWidth>=840?3:2;
            if(readingBoard!=null){
                int rows=readingBoard.Rows;
                double h=Element<ScrollViewer>("ReadingScroll").ActualHeight;
                readingBoard.Height=Math.Max(rows*(compact?69:77),Math.Floor(h)-4);
            }
        }
        static TextBlock ReadLabel(string text,double size,string brush,bool bold=false)
        {
            var t=Label(text,size,UiTheme.Get(brush));
            // 原文不交给短语翻译器，避免改写与程序标签重名的内容。
            t.Name="PlannerText";t.TextWrapping=TextWrapping.Wrap;t.FontWeight=bold?FontWeights.SemiBold:FontWeights.Normal;
            t.LineHeight=Math.Round(size*1.6);return t;
        }
        static Border ReadCard(UIElement child,bool picked=false)
        {
            return new Border {Child=child,Background=UiTheme.Get(picked?"Selected":"Field"),
                BorderBrush=UiTheme.Get(picked?"Leaf":"Line"),BorderThickness=new Thickness(1),
                CornerRadius=new CornerRadius(12),Padding=new Thickness(14,10,14,11),Margin=new Thickness(0,0,3,9)};
        }
        static string MemoryCaption(CalendarMemory m)
        {
            switch(m.State){
                case "error":return Cal("日志读取失败，原文件已保留。","Could not read the journal. The original is preserved.");
                case "saved":return m.Editing?Cal("修改中 · 仅显示已保存原文","Editing · showing the saved version"):"";
                case "skipped":return Cal("已跳过三行日志","Journal skipped");
                case "draft":return Cal("仅有草稿，尚未保存","Draft only");
                case "empty":return Cal("第一栏留空","First line left blank");
                case "later":return Cal("已延后填写","Journal snoozed");
                default:return Cal("尚无次日回顾","No reflection yet");
            }
        }
        CalendarMemory MemoryFor(DateTime d)
        {
            return CalendarJournal==null?CalendarMemory.Read(d,null,true):CalendarJournal(d);
        }
        void AddMemory(StackPanel panel,DateTime day,bool primary)
        {
            var m=MemoryFor(day);
            bool saved=m.State=="saved";
            var source=ReadLabel(Cal("日志 · ","Journal · ")+m.Source.ToString("yyyy-MM-dd")+Cal("  第一栏","  First line"),12,"Muted");
            source.Margin=new Thickness(0,1,0,8);panel.Children.Add(source);
            if(saved){
                var prose=ReadLabel(m.Text,primary?(calendarFocus?21:17):(calendarFocus?16:14),"Ink");
                prose.LineHeight=prose.FontSize*1.84;prose.Margin=new Thickness(0,1,9,9);
                panel.Children.Add(prose);
            }
            var state=MemoryCaption(m);
            if(state.Length!=0){
                var info=ReadLabel(state,13,m.State=="error"?"Alert":"Muted");
                info.Margin=new Thickness(0,2,0,8);panel.Children.Add(info);
            }
            if(CalendarSource!=null&&m.Source<=today&&m.State!="error"){
                var edit=CalButton("CalendarSourceJournal",saved?Cal("打开原日志  ›","Open journal  ›"):Cal("去填写  ›","Write in journal  ›"),
                    delegate{CloseCalendarFocus();CalendarSource(m.Source);});
                edit.HorizontalAlignment=HorizontalAlignment.Left;
                edit.Margin=new Thickness(0,3,0,5);edit.Tag=m.Source;panel.Children.Add(edit);
            }
        }
        void AddPlanRows(StackPanel where,IEnumerable<ScheduledPlan> entries,DateTime day)
        {
            bool any=false;
            foreach(var item in entries){
                any=true;
                string pid=item.Id;
                var lines=new StackPanel();
                var title=ReadLabel((item.Done?"✓  ":item.Priority?"★  ":"")+item.Title,calendarFocus?16:14,"Ink",true);
                lines.Children.Add(title);
                string when=item.Begin==item.Due?item.Begin:item.Begin+" – "+item.Due;
                if(!String.IsNullOrEmpty(item.Pin))when+=(String.IsNullOrEmpty(when)?"":"  ·  ")+Cal("推进 ","Focus ")+item.Pin;
                string state=item.Done?Cal("已完成 ","Done ")+item.Completed:
                    item.Milestone?Cal("里程碑","Milestone"):item.Overdue(today)?Cal("已逾期","Overdue"):Cal("进行中","Open");
                var note=ReadLabel((CalendarProjectName==null?"":CalendarProjectName(item.ProjectId)+"  ·  ")+state+
                    (String.IsNullOrWhiteSpace(when)?"":"\n"+when),12,"Text");
                note.Margin=new Thickness(0,3,0,0);lines.Children.Add(note);
                var open=CalButton("CalendarOpenPlan","",delegate{if(CalendarPlanOpen!=null)CalendarPlanOpen(pid);});
                open.Tag=pid;open.Content=lines;open.Padding=new Thickness(12,8,12,9);open.Margin=new Thickness(0,3,5,5);
                open.HorizontalContentAlignment=HorizontalAlignment.Stretch;
                open.Background=UiTheme.Get(item.Pin==LocalFiles.Day(day)?"Selected":"Field");
                AutomationProperties.SetName(open,item.Title+" · "+state);where.Children.Add(open);
            }
            if(!any)where.Children.Add(ReadLabel(Cal("这一天没有已排期的计划。","No scheduled plans for this day."),13,"Muted"));
            if(PlanDayRequested!=null&&day>=PlanPeriod.First&&day<=PlanPeriod.Last){
                var jump=CalButton("CalendarOpenPlanner",Cal("在我的计划中查看  ›","Open My Plans  ›"),delegate{CloseCalendarFocus();PlanDayRequested(day,selectedProjectKey);});
                jump.Margin=new Thickness(0,6,0,5);jump.HorizontalAlignment=HorizontalAlignment.Left;where.Children.Add(jump);
            }
        }
        internal void RefreshCalendarActions()
        {
            var row=Element<WrapPanel>("DailyReviewActions");
            row.Children.Clear();
            AddReviewLinks(row);
        }
        void AddReviewLinks(Panel panel)
        {
            if(CalendarReview==null)return;
            var actions=new WrapPanel {Margin=new Thickness(0,9,0,2)};
            var daily=CalButton("CalendarCloseDay",Cal("今日收工","Day review"),()=>CalendarReview(PlanScale.Day));
            daily.Margin=new Thickness(0,0,5,5);actions.Children.Add(daily);
            var weekly=CalButton("CalendarCloseWeek",Cal("本周复盘","Week review"),()=>CalendarReview(PlanScale.Week));
            weekly.Margin=new Thickness(0,0,0,5);actions.Children.Add(weekly);panel.Children.Add(actions);
        }
        void AddDaySummary(Panel where,DateTime d,bool outside)
        {
            if(d>today){where.Children.Add(ReadLabel(Cal("尚未到来","Upcoming"),13,"Muted"));return;}
            long work=stats.OnDay(d);
            int trees=stats.TreesOnDay(d);
            bool filter=selectedProjectKey!=null&&calendarContent!=CalendarContent.Memory&&readProjection!=null;
            if(filter){
                var projection=readProjection();string key=LocalFiles.Day(d);
                if(projection!=null){
                    var scoped=projection.Summarize(selectedProjectKey,key,key);
                    work=scoped.WorkTicks;trees=scoped.ParticipatedTrees;
                }
            }
            var text=Cal("工作 ","Work ")+CalDuration(work)+"   ·   "+(filter?Cal("参与 ","Contributed "):Cal("种树 ","Trees "))+trees+
                "\n"+Cal(filter?"全林休息 ":"休息 ",filter?"Breaks (all) ":"Breaks ")+
                (stats.HasRestCoverage(d)?CalDuration(stats.RestOnDay(d)):Cal("未记录","No record"));
            var b=ReadLabel(text,13,"Text");b.Margin=new Thickness(0,4,0,6);where.Children.Add(b);
            if(outside){
                var go=CalButton("CalendarJumpStats",Cal("查看工作时段  ›","Work hours  ›"),delegate{
                    selectedDay=d;month=MonthOf(d);SwitchCalendar(PlanScale.Day,CalendarContent.Stats);
                });
                go.HorizontalAlignment=HorizontalAlignment.Left;where.Children.Add(go);
            }
        }
        void DrawCalendarReading()
        {
            bool memory=calendarContent==CalendarContent.Memory, plans=calendarContent==CalendarContent.Plans;
            var scope=new PlanPeriod(selectedDay,calendarScale);
            var items=plans&&CalendarPlans!=null?CalendarPlans(scope,selectedProjectKey):new List<ScheduledPlan>();
            var header=Element<StackPanel>("ReadingHeading");
            var description=ReadLabel(memory?Cal("完成与感恩   ·   本机显示次日第一栏原文","Gratitude & wins   ·   First line of the following day’s journal, shown locally"):
                plans?Cal("排期与推进日   ·   ","Schedule & focus dates   ·   ")+items.Count+Cal(" 项计划"," plans"):
                Cal("本周统计   ·   点击日期查看当天时段","Week at a glance   ·   Select a date for the hourly view"),13,"Text",true);
            description.Margin=new Thickness(4,0,0,10);header.Children.Add(description);
            if(calendarScale==PlanScale.Month)DrawReadingMonth(scope,items);
            else {
                for(DateTime d=scope.Start;d<=scope.End;d=d.AddDays(1)){
                    DateTime eventDay=d;
                    var body=new StackPanel();
                    if(calendarScale==PlanScale.Week){
                        var button=CalButton("CalendarReadDay",CalDate(d,false)+"   "+CalDay(d)+"   ›",()=>SelectCalendarDate(eventDay,true));
                        button.HorizontalAlignment=HorizontalAlignment.Left;button.Tag=d;
                        button.Margin=new Thickness(0,0,0,8);
                        button.Foreground=UiTheme.Get("Ink");button.FontWeight=FontWeights.SemiBold;
                        button.Background=UiTheme.Get("Paper");body.Children.Add(button);
                    }else{
                        var title=ReadLabel(CalDate(d,true)+"   "+CalDay(d),calendarFocus?24:20,"Ink",true);
                        title.Margin=new Thickness(0,3,0,12);body.Children.Add(title);
                    }
                    if(memory)AddMemory(body,d,true);
                    else if(plans)AddPlanRows(body,items.Where(p=>p.In(new PlanPeriod(eventDay,PlanScale.Day))),d);
                    else AddDaySummary(body,d,false);
                    if(calendarScale==PlanScale.Day)ReadingRows.Children.Add(body);
                    else ReadingRows.Children.Add(ReadCard(body,selectedDay==eventDay));
                }
            }
            RenderReadingDetails(items);
        }
        void RenderReadingDetails(List<ScheduledPlan> plans)
        {
            ReadingDetails.Children.Clear();
            var d=selectedDay;
            var h=ReadLabel(CalDate(d,true)+"   "+CalDay(d),16,"Ink",true);
            h.Margin=new Thickness(0,2,0,9);ReadingDetails.Children.Add(h);
            if(calendarScale==PlanScale.Month){
                if(calendarContent==CalendarContent.Memory)AddMemory(ReadingDetails,d,false);
                else AddPlanRows(ReadingDetails,plans.Where(p=>p.In(new PlanPeriod(d,PlanScale.Day))),d);
                var open=CalButton("ExpandReadingDay",Cal("展开这一天  ›","Full day  ›"),()=>SelectCalendarDate(d,true));
                open.Margin=new Thickness(0,7,0,12);open.HorizontalAlignment=HorizontalAlignment.Left;
                ReadingDetails.Children.Add(open);
            }
            AddDaySummary(ReadingDetails,d,true);
            var ruler=new Border{Height=1,Background=UiTheme.Get("Line"),Margin=new Thickness(0,18,0,10)};
            ReadingDetails.Children.Add(ruler);AddReviewLinks(ReadingDetails);
        }
        void DrawReadingMonth(PlanPeriod scope,List<ScheduledPlan> items)
        {
            var weekdays=new UniformGrid{Columns=7,Rows=1,Margin=new Thickness(0,1,0,5)};
            for(int j=0;j<7;j++){
                var cap=ReadLabel(CalDay(scope.Start.AddDays(j-WeekdayIndex(scope.Start))),12,"Muted");
                cap.HorizontalAlignment=HorizontalAlignment.Center;weekdays.Children.Add(cap);
            }
            Element<StackPanel>("ReadingHeading").Children.Add(weekdays);
            int first=WeekdayIndex(scope.Start);
            readingBoard=new UniformGrid {Columns=7,Rows=(first+scope.Days+6)/7,FirstColumn=first};
            bool memory=calendarContent==CalendarContent.Memory;
            ReadingRows.Children.Add(readingBoard);
            for(int i=0;i<scope.Days;i++){
                DateTime day=scope.Start.AddDays(i);
                bool chosen=day==selectedDay;
                var cell=CalButton("ReadingDate","",delegate{
                    selectedDay=day;selectedHour=null;
                    foreach(Button b in readingBoard.Children)StyleReadingDate(b,(DateTime)b.Tag==day);
                    renderedOn=day;RenderReadingDetails(items);UpdateCalendarBar();
                    Element<ScrollViewer>("ReadingDetailScroll").ScrollToTop();
                });
                cell.Tag=day;cell.Margin=new Thickness(2);cell.Padding=new Thickness(6,4,5,3);
                cell.HorizontalContentAlignment=HorizontalAlignment.Stretch;
                cell.VerticalContentAlignment=VerticalAlignment.Stretch;
                var stack=new Grid();
                stack.RowDefinitions.Add(new RowDefinition{Height=GridLength.Auto});
                stack.RowDefinitions.Add(new RowDefinition());
                var n=ReadLabel(day.Day+(day==today?Cal(" · 今"," · Now"):""),13,day==today?"Leaf":"Ink",true);
                n.TextWrapping=TextWrapping.NoWrap;stack.Children.Add(n);
                var x=memory?MemoryFor(day):null;
                var list=memory?null:items.Where(p=>p.In(new PlanPeriod(day,PlanScale.Day))).ToArray();
                string caption=memory?x.State=="saved"?x.Text:x.State=="missing"?"":MemoryCaption(x):
                    list.Length==0?"":String.Join("\n",list.Take(2).Select(p=>(p.Done?"✓ ":p.Pin==LocalFiles.Day(day)?"◆ ":p.Start<day?"↳ ":"")+p.Title));
                bool hasValue=memory?x.State=="saved":list.Length>0;
                if(caption.Length>0){
                    int cut=caption.Length>140&&Char.IsHighSurrogate(caption[139])?139:140;
                    var entry=ReadLabel(caption.Length>140?caption.Substring(0,cut)+"…":caption,calendarFocus?13:12,hasValue?"Text":"Muted");
                    entry.LineHeight=calendarFocus?19:17;entry.VerticalAlignment=VerticalAlignment.Top;
                    entry.TextTrimming=TextTrimming.CharacterEllipsis;
                    Grid.SetRow(entry,1);stack.Children.Add(entry);
                }
                cell.Content=stack;
                AutomationProperties.SetName(cell,CalDate(day,true)+(memory?hasValue?Cal("，有回顾"," · Journal entry"):"":
                    " · "+list.Length+Cal(" 项计划"," plans")));
                StyleReadingDate(cell,chosen);readingBoard.Children.Add(cell);
            }
        }
        static void StyleReadingDate(Button cell,bool selected)
        {
            cell.Background=UiTheme.Get(selected?"Selected":"Field");
            cell.BorderBrush=UiTheme.Get(selected?"Primary":"Line");
            AutomationProperties.SetItemStatus(cell,selected?Cal("已选","Selected"):"");
        }
    }
}
