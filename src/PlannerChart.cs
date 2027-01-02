// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Media;

namespace Forestime
{
    // 每一列的坐标都来自同一条连续的“日”轴。季、年视图只简化刻度，不改变拖动后的实际日期。
    internal sealed class PlanBand : FrameworkElement
    {
        internal PlanPeriod Period;
        internal ScheduledPlan Plan;
        internal bool English,Conflict;
        internal List<DateTime> Worked;
        internal Action<string> Hint;
        internal Action<bool> Dragging;
        internal Action Open;
        internal Action EditDates;
        internal Action<DateTime> Jump;
        internal Action<DateTime,DateTime> Reschedule;
        DateTime from, until;
        Point down;
        int edge;
        bool moved;
        double Unit { get { return ActualWidth / Period.Days; } }
        double X(DateTime day) { return (day.Date-Period.Start).Days*Unit; }
        static Brush Ink(string key) { return UiTheme.Get(key); }
        static void Stroke(DrawingContext dc,Pen pen,double x,double y,double end)
        { dc.DrawLine(pen,new Point(x,y),new Point(x,end)); }
        void Label(DrawingContext dc,string value,double center,double y,double size,string ink,bool bold=false)
        {
            var text=new FormattedText(value,CultureInfo.InvariantCulture,FlowDirection.LeftToRight,
                new Typeface(new FontFamily("Microsoft YaHei UI"),FontStyles.Normal,bold?FontWeights.SemiBold:FontWeights.Normal,FontStretches.Normal),
                size,Ink(ink),VisualTreeHelper.GetDpi(this).PixelsPerDip);
            dc.DrawText(text,new Point(center-text.Width/2,y-text.Height/2));
        }
        void Calendar(DrawingContext dc)
        {
            bool header = Plan==null;
            var pen=new Pen(Ink("Line"),.8);
            double h=ActualHeight;
            dc.DrawRectangle(Ink(header?"Field":"Paper"),null,new Rect(0,0,ActualWidth,h));
            var culture=CultureInfo.GetCultureInfo(English?"en-US":"zh-CN");
            for(DateTime d=Period.Start;d<=Period.End;)
            {
                DateTime next=Period.Scale==PlanScale.Year?d.AddMonths(1):Period.Scale==PlanScale.Quarter?d.AddDays(7):d.AddDays(1);
                if (next>Period.End.AddDays(1))next=Period.End.AddDays(1);
                double left=X(d),w=X(next)-left;
                bool today=d==DateTime.Today;
                bool weekend=d.DayOfWeek==DayOfWeek.Saturday||d.DayOfWeek==DayOfWeek.Sunday;
                if(Period.Scale<=PlanScale.Month && (weekend||today))
                    dc.DrawRectangle(Ink(today?"Soft":header?"Track":"Field"),null,new Rect(left,0,w,h));
                Stroke(dc,pen,left,0,h);
                if(header)
                {
                    if(Period.Scale==PlanScale.Year)
                        Label(dc,d.ToString(English?"MMM":"M月",culture),left+w/2,22,12,"Text",true);
                    else if(Period.Scale==PlanScale.Quarter)
                    {
                        if(w>32)Label(dc,d.ToString("M.d"),left+w/2,22,11,"Text");
                    }
                    else
                    {
                        string day=d.ToString("ddd",culture);
                        if(Period.Scale==PlanScale.Month)day=English?day.Substring(0,1):day.Substring(day.Length-1);
                        Label(dc,day,left+w/2,11,10.5,"Muted");
                        if(today)dc.DrawEllipse(Ink("Primary"),null,new Point(left+w/2,30),10,10);
                        Label(dc,d.Day.ToString(),left+w/2,30,11.5,today?"OnPrimary":"Ink",true);
                    }
                }
                d=next;
            }
            double todayX=X(DateTime.Today)+Unit*.5;
            if(todayX>=0 && todayX<ActualWidth && (!header||Period.Scale>PlanScale.Month))
            {
                var marker=new Pen(Ink("Alert"),1.2){DashStyle=DashStyles.Dash};
                Stroke(dc,marker,todayX,0,h);
            }
        }
        protected override void OnRender(DrawingContext dc)
        {
            if(ActualWidth<2 || ActualHeight<1)return;
            dc.PushClip(new RectangleGeometry(new Rect(0,0,ActualWidth,ActualHeight)));
            Calendar(dc);
            if(Plan!=null)
            {
                if(Plan.FirstBegin!=null && (Plan.FirstBegin!=Plan.Begin || Plan.FirstDue!=Plan.Due))
                    Bar(dc,PlanPeriod.Parse(Plan.FirstBegin).Value,PlanPeriod.Parse(Plan.FirstDue).Value,6,4,OriginalBrush());
                if(Plan.Start.HasValue)
                {
                    DateTime a=IsMouseCaptured?from:Plan.Start.Value,b=IsMouseCaptured?until:Plan.Finish.Value;
                    if(Plan.Milestone)
                    {
                        double x=X(a)+Unit/2;
                        dc.PushTransform(new RotateTransform(45,x,26));
                        dc.DrawRoundedRectangle(Ink(Plan.Done?"Primary":"Alert"),null,new Rect(x-6,20,12,12),2,2);
                        dc.Pop();
                    }
                    else
                    {
                        string role=Plan.Done?"Leaf":Conflict?"Alert":Plan.Priority?"Primary":Plan.Overdue(DateTime.Today)?"Alert":"Heat4";
                        Bar(dc,a,b,15,19,Ink(role));
                        double l=Math.Max(0,X(a)),r=Math.Min(ActualWidth,X(b)+Unit);
                        if(r-l>74)Label(dc,(a<Period.Start||b>Period.End?(English?"Total ":"共 "):"")+((b-a).Days+1)+(English?"d":" 天"),(l+r)/2,24,11,
                            role=="Heat4"?"HeatInk":"OnPrimary",true);
                        if (Reschedule!=null&&(IsMouseOver || IsMouseCaptured || IsKeyboardFocused) && r-l>14)
                        {
                            var grip=new Pen(Ink(role=="Heat4"?"HeatInk":"OnPrimary"),1.5);
                            if(a>=Period.Start)Stroke(dc,grip,l+5,20,29);
                            if(b<=Period.End)Stroke(dc,grip,r-5,20,29);
                        }
                    }
                }
                if(Worked!=null)foreach(var day in Worked)Bar(dc,day,day,40,6,Ink("Primary"));
            }
            dc.Pop();
        }
        internal static Brush OriginalBrush(){return new SolidColorBrush(UiTheme.IsDark?Color.FromRgb(236,192,116):Color.FromRgb(202,151,76));}
        void Bar(DrawingContext dc,DateTime start,DateTime end,double y,double height,Brush brush)
        {
            if(end<Period.Start||start>Period.End)return;
            double left=X(start),width=X(end)+Unit-left;
            double padding=Math.Min(2,Unit*.06);
            double draw=Math.Max(height>8?6:3,width-2*padding);
            dc.DrawRoundedRectangle(brush,null,new Rect(left+(width-draw)/2,y,draw,height),height/3,height/3);
        }
        int Hit(Point pt)
        {
            if(Plan==null || !Plan.Start.HasValue || pt.Y<10 || pt.Y>38)return 2;
            double a=X(Plan.Start.Value), b=X(Plan.Finish.Value)+Unit;
            if(Plan.Milestone)return Math.Abs(pt.X-(a+b)*.5)<11?0:2;
            if(pt.X<a-2||pt.X>b+2)return 2;
            double grip=(b-a)<13 ? 0:Math.Min(7,(b-a)*.24);
            return grip>0 && pt.X<a+grip?-1:grip>0 && pt.X>b-grip?1:0;
        }
        protected override void OnMouseLeftButtonDown(MouseButtonEventArgs e)
        {
            if(Unit<=0)return;
            down=e.GetPosition(this);
            if(Plan==null)
            {
                if (Jump!=null)Jump(Period.Start.AddDays(Math.Max(0,Math.Min(Period.Days-1,(int)(down.X/Unit)))));
                e.Handled=true;return;
            }
            edge=Hit(down);
            if(edge==2)return;
            if(Reschedule==null){if(Open!=null){e.Handled=true;Open();}return;}
            from=Plan.Start.Value; until=Plan.Finish.Value;
            moved=false;
            Focus();
            if(CaptureMouse()){Dragging(true);e.Handled=true;}
        }
        protected override void OnMouseMove(MouseEventArgs e)
        {
            var pt=e.GetPosition(this);
            if(!IsMouseCaptured)
            {
                int hit=Hit(pt);
                Cursor=Plan==null?Cursors.Hand:hit==2?Cursors.Arrow:Reschedule==null?Cursors.Hand:hit==0?Cursors.SizeAll:Cursors.SizeWE;
                InvalidateVisual();return;
            }
            if(Unit<=0)return;
            if(!moved && Math.Abs(pt.X-down.X)<SystemParameters.MinimumHorizontalDragDistance)return;
            moved=true;
            var preview=PreviewMove(edge,pt.X-down.X);
            from=preview[0];until=preview[1];
            int delta=(from-Plan.Start.Value).Days;
            if(delta==0)delta=(until-Plan.Finish.Value).Days;
            Hint(LocalFiles.Day(from)+"  –  "+LocalFiles.Day(until)+"  ·  "+delta.ToString("+0;-0;0")+
                 (English?" d   ·   Release to preview, Esc to cancel":" 天    ·    松开预览，Esc 取消"));
            InvalidateVisual();
        }
        DateTime[] PreviewMove(int side,double delta)
        {
            int days=(int)Math.Round(delta/Unit,MidpointRounding.AwayFromZero);
            DateTime a=Plan.Start.Value,b=Plan.Finish.Value;
            days=Math.Max(-10000,Math.Min(10000,days));
            if(Plan.Milestone)side=0;
            if(side<=0)a=a.AddDays(days);
            if(side>=0)b=b.AddDays(days);
            if(a>b){if(side<0)a=b;else b=a;}
            if(a<PlanPeriod.First || b>PlanPeriod.Last)return new[]{Plan.Start.Value,Plan.Finish.Value};
            return new[]{a,b};
        }
        protected override void OnMouseLeftButtonUp(MouseButtonEventArgs e)
        {
            if(!IsMouseCaptured)return;
            ReleaseMouseCapture();e.Handled=true;
            if(!moved)Open();
            else if(from!=Plan.Start || until!=Plan.Finish)Reschedule(from,until);
        }
        protected override void OnKeyDown(KeyEventArgs e)
        {
            if(e.Key==Key.Escape && IsMouseCaptured){ReleaseMouseCapture();e.Handled=true;}
            else if(e.Key==Key.F2&&EditDates!=null&&!IsMouseCaptured){e.Handled=true;EditDates();}
            else if(Plan!=null && Plan.Start.HasValue && !IsMouseCaptured && Reschedule!=null &&
                (e.Key==Key.Left||e.Key==Key.Right) && Unit>0)
            {
                int shift=(e.Key==Key.Left?-1:1)*((Keyboard.Modifiers&ModifierKeys.Shift)!=0?7:1);
                var next=PreviewMove(0,shift*Unit);
                if(next[0]!=Plan.Start)Reschedule(next[0],next[1]);
                e.Handled=true;
            }
            else if(e.Key==Key.Enter && Open!=null){Open();e.Handled=true;}
        }
        protected override void OnLostMouseCapture(MouseEventArgs e)
        {
            base.OnLostMouseCapture(e);
            if(Dragging!=null)Dragging(false);
            InvalidateVisual();
        }
        protected override void OnMouseLeave(MouseEventArgs e){InvalidateVisual();base.OnMouseLeave(e);}
    }

    // 固定表头和左列。所有日期层共用同一条日轴，水平滚动时无需重新计算几何。
    internal sealed class ChartAxis
    {
        internal readonly ScrollBar Scroll;
        readonly List<PlanBand> bands=new List<PlanBand>();
        readonly TranslateTransform shift=new TranslateTransform();
        readonly PlanPeriod period;
        readonly DateTime anchor;
        readonly bool fit;
        readonly double previous;
        bool loaded;
        internal ChartAxis(PlanPeriod range,DateTime focus,bool compact,double offset)
        {
            period=range;anchor=focus;fit=compact;previous=offset;
            Scroll=new ScrollBar{Name="ChartScroll",Orientation=Orientation.Horizontal,Minimum=0,
                Height=15,Margin=new Thickness(229,5,SystemParameters.VerticalScrollBarWidth,0)};
            Scroll.SmallChange=1;
            Scroll.Template=(ControlTemplate)System.Windows.Markup.XamlReader.Parse(
                @"<ControlTemplate xmlns='http://schemas.microsoft.com/winfx/2006/xaml/presentation'
                     xmlns:x='http://schemas.microsoft.com/winfx/2006/xaml' TargetType='ScrollBar'>
                    <Border Background='{DynamicResource FT.Field}' CornerRadius='6'>
                      <Track x:Name='PART_Track' Orientation='Horizontal' IsDirectionReversed='False'>
                        <Track.DecreaseRepeatButton><RepeatButton Command='ScrollBar.PageLeftCommand' Focusable='False' Opacity='0'/></Track.DecreaseRepeatButton>
                        <Track.Thumb><Thumb MinWidth='24'><Thumb.Template><ControlTemplate TargetType='Thumb'>
                          <Border x:Name='Handle' Background='{DynamicResource FT.Edge}' CornerRadius='4' Margin='2,3' Opacity='0.40'/>
                          <ControlTemplate.Triggers>
                            <Trigger Property='IsMouseOver' Value='True'><Setter TargetName='Handle' Property='Opacity' Value='0.68'/></Trigger>
                            <Trigger Property='IsDragging' Value='True'><Setter TargetName='Handle' Property='Opacity' Value='0.9'/></Trigger>
                          </ControlTemplate.Triggers>
                        </ControlTemplate></Thumb.Template></Thumb></Track.Thumb>
                        <Track.IncreaseRepeatButton><RepeatButton Command='ScrollBar.PageRightCommand' Focusable='False' Opacity='0'/></Track.IncreaseRepeatButton>
                      </Track>
                    </Border>
                </ControlTemplate>");
            Scroll.ValueChanged+=delegate{shift.X=-Scroll.Value;};
        }
        internal UIElement Add(PlanBand band,bool header)
        {
            var holder=new Canvas { ClipToBounds=true,Background=Brushes.Transparent };
            band.RenderTransform=shift;band.Height=header?44:54;
            holder.Children.Add(band);bands.Add(band);
            if(header)holder.SizeChanged+=delegate{Resize(holder.ActualWidth);};
            return holder;
        }
        void Resize(double view)
        {
            if(view<=1)return;
            var oldSpan=Scroll.ViewportSize+Scroll.Maximum;
            var focus=loaded&&oldSpan>0?(Scroll.Value+Scroll.ViewportSize/2)/oldSpan:
                Math.Max(0,Math.Min(1,((anchor-period.Start).Days+.5)/period.Days));
            var pitch=period.Scale==PlanScale.Year?5:period.Scale==PlanScale.Quarter?15:period.Scale==PlanScale.Month?31:58;
            double width=fit?view:Math.Max(view,pitch*period.Days);
            foreach(var bar in bands)bar.Width=width;
            Scroll.ViewportSize=view; Scroll.Maximum=Math.Max(0,width-view);
            Scroll.SmallChange=width/period.Days;
            Scroll.LargeChange=Math.Max(1,view*.68);
            Scroll.Visibility=Scroll.Maximum<1?Visibility.Collapsed:Visibility.Visible;
            double aim=!loaded&&previous>=0 ? previous : focus*width-view/2;
            Scroll.Value=Math.Max(0,Math.Min(Scroll.Maximum,aim));
            shift.X=-Scroll.Value; loaded=true;
        }
    }

    public sealed partial class DesktopController
    {
        Dictionary<string,List<DateTime>> RecordedPlanDays()
        {
            var map=new Dictionary<string,List<DateTime>>();
            var timeline=settings.Work.Timeline;
            if(timeline==null)return map;
            var refs=Notes.Entries.Where(r=>r.PlannerId!=null).ToDictionary(r=>r.Id,r=>r.PlannerId);
            foreach(var byPlan in timeline.Spans.Values.Where(s=>s.Category>=0 && s.TaskId!=null && refs.ContainsKey(s.TaskId))
                .GroupBy(s=>refs[s.TaskId]))
                map[byPlan.Key]=byPlan.Select(s=>PlanPeriod.Parse(s.Day)).Where(d=>d.HasValue).Select(d=>d.Value).Distinct().OrderBy(d=>d).ToList();
            return map;
        }

        void RescheduleBar(ScheduledPlan p,DateTime a,DateTime b)
        {
            if(p.Done){PlanNotice(L("已完成日期不参与改期。","Completed dates stay unchanged."));return;}
            var next=p.Copy();
            try{next.Schedule(a,b);}
            catch(ArgumentException){PlanNotice(L("请检查计划的起止日期。","Check the start and finish dates."));return;}
            SubmitShift(p,next);
        }
        void SubmitShift(ScheduledPlan p,ScheduledPlan next,Action<Action> after=null,ToolPane editor=null)
        {
            var book=settings.Planner;
            if(book.Find(p.Id)!=p){PlanNotice(L("计划已变化，请重新打开。","The plan has changed. Reopen it."));return;}
            PlanShift shift;
            try{shift=PlanShift.Preview(book,p,next);}
            catch(ArgumentException){PlanNotice(L("日期或依赖关系无效。","Invalid dates or dependencies."));return;}
            bool cancelled=false;int allowance=book.DailyMinutes;
            Action<bool,ToolPane> apply=(cascade,pane)=>{
                try
                {
                    if(cancelled||settings.Planner!=book||book.DailyMinutes!=allowance)throw new ArgumentException();
                    Action restore=shift.Commit(book,cascade,after!=null);
                    Action undo=delegate{
                        if(settings.Planner!=book)throw new ArgumentException(L("计划库已变化，不能撤销。","Plans have changed. Cannot undo."));
                        try{restore();}
                        catch(ArgumentException){throw new ArgumentException(L("排期后有其他修改，已保留当前版本。","Plans changed after rescheduling. Kept the latest versions."));}
                    };
                    if(pane!=null)pane.View.Close();
                    if(after!=null){after(undo);return;}
                    int n=cascade?shift.Rows.Count:1;
                    PlanChanged((n>1?L("已联动调整 "+n+" 项","Rescheduled "+n+" plans"):L("已调整","Rescheduled"))+
                        " · "+p.Title+"   "+PlanDates(next,true),undo);
                }
                catch(ArgumentException)
                {
                    string note=L("计划或依赖有变化，请重新预览。","Plans or dependencies changed. Preview again.");
                    if(pane==null)PlanNotice(note);else pane.Status.Text=note;
                }
            };
            var prompt=new ToolPane(window,L("查看改期影响","Review schedule changes"),680,615);
            prompt.View.Name="ShiftWindow";
            var body=prompt.Body;
            int count=shift.Rows.Count-1;
            body.Children.Add(ToolPane.Label(count>0?L("还会影响 "+count+" 项安排",count+(count==1?" related plan":" related plans")):
                L("本次只调整一项计划","One plan would move"),true));
            body.Children.Add(ToolPane.Label(L("平移时可一起移动范围内的子计划。后续任务先用已有空档。已完成项与历史工时不动。",
                "Nested dates can move together. Use existing slack first. Completed plans and work history stay fixed."),false));
            if(after!=null)body.Children.Add(ToolPane.Label(L("本次撤销只还原排期和关联，保留编辑过的正文。","Undo restores dates and links, keeping edited text."),false));
            if(next.Start.HasValue){
                var anchor=next.Start.Value;
                var history=new PlanInsights(settings,work,DateTime.Today);
                var end=shift.Rows.Max(x=>x.After.Finish??anchor);
                PreviewCapacity(body,shift,anchor,history);
                if(end>new PlanPeriod(anchor,PlanScale.Week).End)
                    PreviewCapacity(body,shift,end,history);
            }
            var issue=ScheduleConflict(next);
            if(!String.IsNullOrEmpty(issue)){
                var alert=ToolPane.Label(issue,false);alert.Foreground=UiTheme.Get("Alert");body.Children.Add(alert);
            }
            int fixedChildren=book.Items.Values.Count(x=>x.Done&&(x.Parent==p.Id||x.Requires==p.Id));
            if(fixedChildren>0)body.Children.Add(ToolPane.Label(L("保持不动的已完成项  ","Completed items kept  ")+fixedChildren,false));
            if(shift.Waiting>0)body.Children.Add(ToolPane.Label(L("另有 "+shift.Waiting+" 项未定日期，本次保持待安排。",shift.Waiting+" unscheduled plans will remain undated."),false));
            if(shift.Overflow)body.Children.Add(ToolPane.Label(L("部分任务超出可用日期，已关闭批量调整。","Some tasks exceed the calendar. Batch move disabled."),true));
            foreach(var r in shift.Rows)
            {
                var panel=new StackPanel();
                var title=ToolPane.Label((r==shift.Rows[0]?L("本项","Selected"):r.Child?L("子计划","Child"):L("依赖","Successor"))+"  ·  "+r.After.Title,true);
                panel.Children.Add(title);
                string shiftText="";
                if(r.Before.Start.HasValue&&r.After.Start.HasValue){
                    int start=(r.After.Start.Value-r.Before.Start.Value).Days;
                    int end=(r.After.Finish.Value-r.Before.Finish.Value).Days;
                    shiftText=start==end?"  ·  "+start.ToString("+0;-0;0")+L(" 天"," d"):
                        "  ·  "+L("跨度 ","Span ")+((r.Before.Finish.Value-r.Before.Start.Value).Days+1)+" → "+
                        ((r.After.Finish.Value-r.After.Start.Value).Days+1)+L(" 天"," days");
                }
                panel.Children.Add(ToolPane.Label(PlanDates(r.Before,true)+"    →    "+PlanDates(r.After,true)+shiftText,false));
                if(r.Before.Pin!=null&&r.Before.Pin!=r.After.Pin)panel.Children.Add(ToolPane.Label(
                    L("原推进日不再保留  ","Previous work pin cleared  ")+r.Before.Pin,false));
                var tile=PCard(panel,r==shift.Rows[0]?"Selected":"Field",10,10);
                tile.Name="ShiftPreviewRow";tile.Tag=r.After.Id;tile.Margin=new Thickness(0,6,0,0);body.Children.Add(tile);
            }
            if(count>0)
            {
                var together=prompt.Button(prompt.Actions,L("确认联动改期","Move together"),delegate{apply(true,prompt);},true);
                together.Name="ShiftTogether";together.IsEnabled=!shift.Overflow;
            }
            if(editor!=null){
                editor.View.IsEnabled=false;
                EventHandler closing=delegate{cancelled=true;prompt.View.Close();};
                editor.View.Closed+=closing;
                prompt.View.Closed+=delegate{editor.View.Closed-=closing;if(!cancelled)editor.View.IsEnabled=true;};
            }
            var one=prompt.Button(prompt.Actions,count>0?L("只改本项","Only this plan"):L("确认改期","Confirm dates"),delegate{apply(false,prompt);},count==0);one.Name="ShiftOne";
            prompt.Button(prompt.Actions,L("取消","Cancel"),prompt.View.Close,false).Name="ShiftCancel";
            PlanPane(prompt);
        }
        void PreviewCapacity(Panel host,PlanShift shift,DateTime anchor,PlanInsights history)
        {
            var range=new PlanPeriod(anchor,PlanScale.Week);
            var dates=Enumerable.Range(0,7).Select(n=>range.Start.AddDays(n)).ToArray();
            var original=history.Load(dates,new ProposedWork[0],false);
            int target=history.Capacity;
            var block=new StackPanel();
            var card=PCard(block,"Soft",12,12);card.Name="ShiftBudget";card.Margin=new Thickness(0,6,0,6);host.Children.Add(card);
            block.Children.Add(PText(L("目标周 · 全项目　","Target week · All projects   ")+range.Start.ToString("MM.dd")+" – "+
                range.End.ToString("MM.dd")+L("   每天 ","   Daily ")+PlanTime(target),13,"Ink",true));
            Func<Dictionary<DateTime,int>,int> over=load=>dates.Where(d=>d>=DateTime.Today)
                .Sum(d=>Math.Max(0,load[d]+(int)(work.OnDay(d)/TimeSpan.TicksPerMinute)-target));
            Action<int> project=count=>{
                var moves=shift.Rows.Take(count).ToDictionary(x=>x.After.Id,x=>x.After);
                var load=new Dictionary<DateTime,int>(original);
                // 不改工作记录或正式计划。按整周指定日均分剩余时长，余数从首日开始分摊。
                var parents=new HashSet<string>(history.All.Select(s=>moves.ContainsKey(s.Plan.Id)?moves[s.Plan.Id].Parent:s.Plan.Parent));
                foreach(var s in history.All){
                    var before=s.Plan;ScheduledPlan after;
                    bool changed=moves.TryGetValue(before.Id,out after);
                    if(!changed&&history.Parents.Contains(before.Id)==parents.Contains(before.Id))continue;
                    if(!changed)after=before;
                    if(!history.Parents.Contains(before.Id))AddProjectedLoad(load,before,s.Ticks,-1);
                    if(!parents.Contains(after.Id))AddProjectedLoad(load,after,s.Ticks,1);
                }
                int excess=over(load),prev=over(original);
                string label=count>1?L("联动调整","Move together"):L("只改本项","Single plan");
                string text=label+L("   ·   待投入 ","   ·   Planned ")+PlanTime(original.Values.Sum())+" → "+PlanTime(load.Values.Sum())+
                    L("   ·   超出 ","   ·   Over ")+PlanTime(prev)+" → "+PlanTime(excess);
                var line=ToolPane.Label(text,false);if(excess>0)line.Foreground=UiTheme.Get("Alert");block.Children.Add(line);
            };
            if(range.End<DateTime.Today)block.Children.Add(ToolPane.Label(L("该周已过去，不重算历史投入。","Past week. Historical time is unchanged."),false));
            else{
                if(shift.Rows.Count>1&&!shift.Overflow)project(shift.Rows.Count);
                project(1);
                block.Children.Add(ToolPane.Label(L("按剩余预算估算。超出为逐日超额之和，其他日期的空档不抵扣。","Remaining estimates. Daily excess is not offset by space on another day."),false));
            }
        }
        static void AddProjectedLoad(Dictionary<DateTime,int> load,ScheduledPlan p,long ticks,int sign)
        {
            if(p.Done||p.Milestone||p.Start==null||p.Finish<DateTime.Today)return;
            var first=p.Start.Value>DateTime.Today?p.Start.Value:DateTime.Today;
            int span=(p.Finish.Value-first).Days+1;
            int left=p.Estimate.HasValue?(int)Math.Ceiling(p.Estimate.Value-ticks/(decimal)TimeSpan.TicksPerMinute):0;
            if(left<1)left=p.SessionMinutes;
            foreach(var d in load.Keys.ToArray())if(d>=first&&d<=p.Finish)load[d]+=sign*(left/span+((d-first).Days<left%span?1:0));
        }
        // 摘要条按截止日计数，跨期项目只在落点出现一次。
        UIElement PlanStrip(List<PlanSummary> rows)
        {
            var strip=new System.Windows.Controls.Primitives.UniformGrid { Rows=1,Margin=new Thickness(0,0,0,11) };
            var range=Range;
            var culture=CultureInfo.GetCultureInfo(LanguageEnglish?"en-US":"zh-CN");
            for(var cursor=range.Start;cursor<=range.End;)
            {
                DateTime a=cursor;
                var scale=planScale==PlanScale.Year?PlanScale.Quarter:planScale==PlanScale.Quarter?PlanScale.Month:
                    planScale==PlanScale.Month?PlanScale.Week:PlanScale.Day;
                DateTime end=new PlanPeriod(a,scale).End;
                if(end>range.End)end=range.End;
                cursor=end.AddDays(1);
                var due=rows.Where(s=>s.Plan.Finish>=a && s.Plan.Finish<=end).ToList();
                int done=due.Count(s=>s.Plan.Done);
                string label=scale==PlanScale.Quarter?"Q"+((a.Month-1)/3+1):scale==PlanScale.Month?a.ToString(LanguageEnglish?"MMMM":"M月",culture):
                    scale==PlanScale.Week?a.Day+(end==a?"":" – "+end.Day):a.ToString("ddd d",culture);
                var tile=PButton("",delegate {planScale=scale;planAnchor=a;DrawPlans(true);},"Drill"+scale,"SoftButton");
                bool here=a<=DateTime.Today && end>=DateTime.Today;
                tile.Background=UiTheme.Get(here?"Selected":"Field");tile.Padding=new Thickness(2,8,2,8);
                var content=new StackPanel();
                var text=PText(label,12,"Ink",true);text.HorizontalAlignment=HorizontalAlignment.Center;
                content.Children.Add(text);
                var detail=PText(due.Count==0?"—":done+" / "+due.Count,11,"Muted");
                detail.HorizontalAlignment=HorizontalAlignment.Center;detail.Margin=new Thickness(0,4,0,0);
                content.Children.Add(detail);
                tile.Content=content;
                tile.ToolTip=L("已完成 / 到期计划，点击下钻","Completed / due · Click to open")+"\n"+String.Join("\n",due.Take(5).Select(s=>s.Plan.Title));
                strip.Children.Add(tile);
            }
            return strip;
        }
        DockPanel ChartHeading(bool export)
        {
            var head=new DockPanel {Margin=new Thickness(3,0,1,12)};
            var legend=PRow(); PDock(head,legend,Dock.Right);
            foreach(var pair in new[]{new[]{"Edge",L("最初排期","Original")},new[]{"Heat4",L("当前排期","Planned")},
                new[]{"Primary",L("实际工作日","Worked")},new[]{"Alert",L("里程碑","Milestone")}})
            {
                if(pair[0]=="Alert")legend.Children.Add(PText("  ◆ ",13,"Alert"));
                else legend.Children.Add(new Border { Background=pair[0]=="Edge"?PlanBand.OriginalBrush():UiTheme.Get(pair[0]),Width=19,Height=pair[0]=="Heat4"?10:5,
                    CornerRadius=new CornerRadius(3),Margin=new Thickness(14,0,5,0) });
                legend.Children.Add(PText(pair[1]));
            }
            head.Children.Add(PText(export?PeriodTitle(Range):L("项目时间线","Project timeline"),17,"Ink",true));
            return head;
        }
        Grid PlanChartRow(OutlineRow row,Dictionary<string,List<DateTime>> worked,bool export,bool projects)
        {
            var grid=new Grid { Height=row==null?44:54 };
            grid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(export?315:229)});
            grid.ColumnDefinitions.Add(new ColumnDefinition());
            var band=new PlanBand { Period=Range,English=LanguageEnglish };
            if(row==null)
            {
                var header=PText(L("任务  /  排期","Task  /  Dates"),12,"Muted",true);
                header.Margin=new Thickness(12,0,0,0);grid.Children.Add(header);
                grid.Background=UiTheme.Get("Field");
                band.Jump=delegate(DateTime at){GoPlanDay(at,planProject);};
                band.ToolTip=L("点击日期，查看当天计划","Click a date to see its plans");
            }
            else
            {
                var s=row.Summary;var p=s.Plan;
                var panel=new DockPanel { Margin=new Thickness(Math.Min(row.Level,3)*10,0,4,0) };
                grid.Children.Add(panel);
                if(row.Children>0 && !export)
                {
                    var fold=PButton(foldedPlans.Contains(p.Id)?"▸":"▾",delegate{ToggleFold(p.Id);},"ChartFold");
                    fold.Padding=new Thickness(5,2,5,2);PDock(panel,fold,Dock.Left);
                }
                if(!p.Milestone&&!p.Done&&!export)
                {
                    var start=PButton("▷",delegate{LaunchPlan(p,false);},"ChartStart","SoftButton");
                    start.Width=29;start.Height=29;start.Padding=new Thickness(0);
                    start.ToolTip=StartPlanLabel(s)+" · "+p.Title;
                    PDock(panel,start,Dock.Right);
                }
                if(!p.Done&&!export){
                    var date=PButton("↔",delegate{PickNewDates(p);},"ChartDates");
                    date.Tag=p.Id;date.Width=25;date.Height=29;date.Padding=new Thickness(0);date.Margin=new Thickness(1);
                    date.ToolTip=L("选择日期并预览改期","Choose dates and preview")+"  F2";
                    System.Windows.Automation.AutomationProperties.SetName(date,p.Title+" "+date.ToolTip);
                    PDock(panel,date,Dock.Right);
                }
                string issue=export?null:ScheduleConflict(p);
                if(!String.IsNullOrEmpty(issue))
                {
                    band.Conflict=true;
                    var alert=PButton("!",delegate{PickNewDates(p);},"ChartIssue","SoftButton");
                    alert.ToolTip=issue+"\n"+L("点击调整日期","Choose dates");
                    alert.Foreground=UiTheme.Get("Alert");alert.Tag=p.Id;alert.Width=23;alert.Height=28;
                    alert.Padding=new Thickness(0);alert.FontWeight=FontWeights.Bold;
                    System.Windows.Automation.AutomationProperties.SetName(alert,issue);
                    PDock(panel,alert,Dock.Right);
                }
                var text=new StackPanel { VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(7,0,0,0) };
                text.Children.Add(PText((p.Done?"✓  ":p.Priority?"★  ":"")+p.Title,13,p.Done?"Muted":"Ink",true));
                var desc=PText(PlanDates(p)+"  ·  "+(p.Milestone?L("里程碑","Milestone"):Spent(s.Ticks))+
                    (export&&projects?" · "+ProjectDisplayName(p.ProjectId):""),11.5,p.Overdue(DateTime.Today)?"Alert":"Muted");
                desc.Margin=new Thickness(0,3,0,0);text.Children.Add(desc);
                panel.Children.Add(text);text.Cursor=Cursors.Hand;
                text.MouseLeftButtonUp+=delegate {PlanDetails(p);};
                text.ToolTip=p.Title+"\n"+(issue==null?"":issue+"\n")+L("查看清单与工作记录","View steps and work records");
                band.Name="ScheduleBar";band.Tag=p.Id;band.Plan=p;band.Focusable=true;
                worked.TryGetValue(p.Id,out band.Worked);
                Action<PlanSummary> paintProgress=current=>{
                    band.ToolTip=p.Title+"\n"+PlanDates(p,true)+"    ·    "+current.Rounds.Count+L(" 轮"," rounds")+"  ·  "+Spent(current.Ticks)+
                        (p.FirstBegin!=null && p.Moves>0?"\n"+L("最初  ","Original  ")+p.FirstBegin+" – "+p.FirstDue:"")+
                        (settings.Planner.Find(p.Requires)==null?"":"\n"+L("前置任务  ","Predecessor  ")+settings.Planner.Find(p.Requires).Title);
                    if(issue!=null)band.ToolTip=band.ToolTip+"\n"+issue;
                    if(!p.Milestone)desc.Text=PlanDates(p)+"  ·  "+Spent(current.Ticks)+(export&&projects?" · "+ProjectDisplayName(p.ProjectId):"");
                };
                paintProgress(s);
                if(!export)planProgress.Register(p,current=>{
                    paintProgress(current);
                    var days=RecordedPlanDays();
                    days.TryGetValue(p.Id,out band.Worked);
                    band.InvalidateVisual();
                });
                System.Windows.Automation.AutomationProperties.SetName(band,p.Title+" "+PlanDates(p,true));
                band.Hint=PlanNotice;
                band.Dragging=delegate(bool active){planDrag=active;if(!active)PlanNotice(L("拖动改期，点击查看详情","Drag to move, click for details"));};
                if(!p.Done){
                    band.Reschedule=(a,b)=>RescheduleBar(p,a,b);
                    band.EditDates=delegate{PickNewDates(p);};
                    band.ToolTip+="\n"+L("方向键平移，Shift 按周，F2 选择日期。","Arrows to move, Shift for weeks, F2 to edit dates.");
                }
                band.Open=delegate{PlanDetails(p);};
            }
            UIElement dayArea=export||chartAxis==null?(UIElement)band:chartAxis.Add(band,row==null);
            Grid.SetColumn(dayArea,1);grid.Children.Add(dayArea);
            return grid;
        }

        string ScheduleConflict(ScheduledPlan p)
        {
            if(p.Done||p.Start==null)return null;
            var prior=settings.Planner.Find(p.Requires);
            if(!String.IsNullOrEmpty(p.Requires)&&prior==null)
                return L("前置任务已移除，请编辑依赖。","Predecessor missing. Edit the dependency.");
            if(prior!=null&&!prior.Done)
            {
                if(!prior.Finish.HasValue)return L("前置尚未排期 · ","Unscheduled predecessor · ")+prior.Title;
                if(prior.Finish>p.Start)return L("开始早于前置截止日 · ","Starts before predecessor ends · ")+prior.Title+"  "+prior.Due;
            }
            var parent=settings.Planner.Find(p.Parent);
            if(parent!=null && parent.Start.HasValue && (p.Start<parent.Start||p.Finish>parent.Finish))
                return L("超出上级排期 · ","Outside parent dates · ")+parent.Title+"  "+PlanDates(parent,true);
            return null;
        }
        string TimelineProject(ScheduledPlan plan)
        {
            return Projects.ResolveProjectionKey(plan.ProjectId)??"";
        }
        UIElement ProjectHeader(List<PlanSummary> rows)
        {
            string key=TimelineProject(rows[0].Plan);
            string name=String.IsNullOrEmpty(key)?L("未归类","Unassigned"):ScheduleProjectLabel(key);
            bool folded=foldedPlanProjects.Contains(key);
            var row=new DockPanel{Margin=new Thickness(6,3,10,3)};
            var b=PButton((folded?"▸  ":"▾  ")+name,delegate{
                if(!foldedPlanProjects.Remove(key))foldedPlanProjects.Add(key);
                DrawPlans();
            },"ChartProject");
            b.MaxWidth=320;b.Padding=new Thickness(6,4,6,4);
            b.Tag=key;b.FontWeight=FontWeights.SemiBold;b.ToolTip=name+"  ·  "+L("折叠或展开","Collapse or expand");
            PDock(row,b,Dock.Left);
            var amounts=PText(rows.Count(x=>x.Plan.Done)+" / "+rows.Count+L(" 完成"," done"),12,"Muted");
            PDock(row,amounts,Dock.Right);
            var dated=rows.Where(x=>x.Plan.Start.HasValue).ToList();
            string span=dated.Count==0?"":dated.Min(s=>s.Plan.Begin)+" – "+dated.Max(s=>s.Plan.Due);
            var meta=PText(span,11.5,"Muted");
            meta.Margin=new Thickness(13,0,5,0);row.Children.Add(meta);
            var group=PCard(row,"Soft",7,0);group.Margin=new Thickness(0,5,0,2);
            return group;
        }
        UIElement InboxTray(List<ScheduledPlan> pending)
        {
            var stack=new StackPanel{Margin=new Thickness(5,3,5,1)};
            var row=new DockPanel();
            var tag=PButton((chartInboxOpen?"▾  ":"▸  ")+L("待安排  ","Unscheduled  ")+pending.Count,delegate{
                chartInboxOpen=!chartInboxOpen;DrawPlans();
            },"ChartInbox");
            tag.FontWeight=FontWeights.SemiBold;PDock(row,tag,Dock.Left);
            var add=PButton(L("＋ 暂存一项","＋ Add undated"),delegate{
                var seed=SeedPlan(null);seed.Begin=seed.Due=null;
                EditScheduled(seed);
            },"ChartInboxAdd","SoftButton");
            PDock(row,add,Dock.Right);
            var note=PText(L("未定日期，稍后再放到时间线上","Undated items stay here until scheduled"),11.5);
            note.Margin=new Thickness(12,0,0,0);row.Children.Add(note);
            stack.Children.Add(row);
            if(chartInboxOpen)
            {
                var list=new StackPanel();
                foreach(var p in pending.Take(40))
                {
                    var line=new DockPanel{Margin=new Thickness(5,2,0,2)};
                    var pick=PButton(L("指定日期","Pick dates"),delegate{PickNewDates(p);},"InboxPick");
                    pick.Tag=p.Id;PDock(line,pick,Dock.Right);
                    var today=PButton(L("今天","Today"),delegate{MoveTo(p,DateTime.Today);},"InboxToday","SoftButton");
                    today.Tag=p.Id;PDock(line,today,Dock.Right);
                    var title=PButton("",delegate{PlanDetails(p);},"InboxOpen");
                    title.Tag=p.Id;title.ToolTip=p.Title;title.Content=PText(p.Title+"   ·   "+ScheduleProjectLabel(p.ProjectId),12,"Text");AlignPlanButton(title);
                    title.HorizontalContentAlignment=HorizontalAlignment.Left;line.Children.Add(title);list.Children.Add(line);
                }
                if(pending.Count>40)list.Children.Add(PButton(L("查看全部待安排","See all unscheduled"),delegate{
                    planFilter=PlanFilter.Inbox;gantt=false;DrawPlans(true);
                },"ChartInboxAll"));
                if(pending.Count==0)list.Children.Add(PText(L("这里暂时没有计划。","No unscheduled plans.")));
                stack.Children.Add(new ScrollViewer{Content=list,MaxHeight=106,
                    HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,VerticalScrollBarVisibility=ScrollBarVisibility.Auto});
            }
            return stack;
        }

        void DrawPlanChart(DockPanel root,List<PlanSummary> rows,double previousOffset)
        {
            var content=new DockPanel();
            root.Children.Add(PCard(content,"Paper",18,16,true));
            PDock(content,ChartHeading(false),Dock.Top);
            var load=planScale==PlanScale.Week?WeekCapacityCard(true) as FrameworkElement:null;
            var tools=new DockPanel{Margin=new Thickness(2,0,2,8)};
            int conflicts=rows.Count(r=>ScheduleConflict(r.Plan)!=null);
            if(conflicts==0)onlyPlanConflicts=false;
            var conflict=PButton(onlyPlanConflicts?L("显示全部","Show all"):L("日期冲突 ","Conflicts ")+conflicts,delegate{
                onlyPlanConflicts=!onlyPlanConflicts;foldedPlanProjects.Clear();foldedPlans.Clear();DrawPlans(true);
            },"ChartConflicts",conflicts>0?"SoftButton":"HistoryAction");
            conflict.ToolTip=L("检查前置任务和上级目标的日期。允许同一天交接。","Checks predecessor and parent dates. Same-day handoffs are allowed.");
            conflict.IsEnabled=conflicts>0;if(conflicts>0)conflict.Foreground=UiTheme.Get("Alert");
            PDock(tools,conflict,Dock.Left);
            if(onlyPlanConflicts)rows=rows.Where(r=>ScheduleConflict(r.Plan)!=null).ToList();
            var projects=rows.GroupBy(s=>TimelineProject(s.Plan)).OrderBy(g=>g.Key=="").ThenBy(g=>ProjectDisplayName(g.Key)).ToList();
            bool collapse=projects.Any(g=>!foldedPlanProjects.Contains(g.Key));
            var fold=PButton(collapse?L("折叠项目","Collapse projects"):L("展开项目","Expand projects"),delegate{
                foreach(var g in projects)if(collapse)foldedPlanProjects.Add(g.Key);else foldedPlanProjects.Remove(g.Key);
                DrawPlans(true);
            },"ChartFoldProjects");
            fold.IsEnabled=projects.Count>0;PDock(tools,fold,Dock.Left);
            if(planScale!=PlanScale.Week)
            {
                var fit=PButton(fitPlanChart?L("展开日期","Zoom dates"):L("适应窗口","Fit width"),delegate{
                    fitPlanChart=!fitPlanChart;DrawPlans(true);
                },"ChartZoom","SoftButton");
                PDock(tools,fit,Dock.Right);
            }
            var overview=PText(L("   "+projects.Count+" 个项目组 · "+rows.Count+" 项","   "+projects.Count+(projects.Count==1?" group · ":" groups · ")+rows.Count+(rows.Count==1?" plan":" plans")),12);
            tools.Children.Add(overview);PDock(content,tools,Dock.Top);
            var worked=RecordedPlanDays();
            var now=focusChartToday;focusChartToday=false;
            chartAxis=new ChartAxis(Range,now?DateTime.Today:planAnchor,fitPlanChart,previousOffset);
            var axis=chartAxis;
            var header=PlanChartRow(null,null,false,false);
            if(load!=null)PDock(content,load,Dock.Top);
            PDock(content,header,Dock.Top);
            var inbox=settings.Planner.Items.Values.Where(p=>!p.Done&&!p.Start.HasValue&&MatchesProject(p)&&
                (planSearch.Length==0||p.Title.IndexOf(planSearch,StringComparison.CurrentCultureIgnoreCase)>=0))
                .OrderByDescending(p=>p.Priority).ThenBy(p=>p.Title).ToList();
            PDock(content,InboxTray(inbox),Dock.Bottom);
            PDock(content,axis.Scroll,Dock.Bottom);
            var stack=new StackPanel();
            planScroll=new ScrollViewer { Content=stack,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,VerticalScrollBarVisibility=ScrollBarVisibility.Auto };
            var scroll=planScroll;
            Action align=delegate {
                header.Margin=new Thickness(0,0,scroll.ComputedVerticalScrollBarVisibility==Visibility.Visible?SystemParameters.VerticalScrollBarWidth:0,0);
                if(load!=null)load.Margin=new Thickness(0,0,header.Margin.Right,2);
            };
            scroll.SizeChanged+=delegate {align();};
            scroll.ScrollChanged+=delegate {align();};
            content.PreviewMouseWheel+=delegate(object sender,MouseWheelEventArgs e){
                if(Keyboard.Modifiers!=ModifierKeys.Shift||axis.Scroll.Maximum<=0)return;
                axis.Scroll.Value=Math.Max(0,Math.Min(axis.Scroll.Maximum,axis.Scroll.Value-e.Delta*.85));e.Handled=true;
            };
            content.Children.Add(scroll);
            if(rows.Count==0){stack.Children.Add(EmptyPlans());return;}
            var lines=new List<OutlineRow>();
            foreach(var g in projects)
            {
                var group=g.ToList();
                lines.Add(new OutlineRow{ProjectRows=group});
                if(!foldedPlanProjects.Contains(g.Key))lines.AddRange(Outline(group));
            }
            if(now)
            {
                int index=lines.FindIndex(x=>x.Summary!=null&&!x.Summary.Plan.Done&&x.Summary.Plan.In(new PlanPeriod(planToday,PlanScale.Day)));
                if(index>=0)planPage=index/RowsPerPage;
            }
            bool first=true;
            foreach(var row in PagedPlans(lines))
            {
                if(row.ProjectRows!=null)stack.Children.Add(ProjectHeader(row.ProjectRows));
                else
                {
                    if(first){
                        var key=TimelineProject(row.Summary.Plan);
                        stack.Children.Add(ProjectHeader(projects.First(g=>g.Key==key).ToList()));
                    }
                    var visual=PlanChartRow(row,worked,false,false);
                    stack.Children.Add(visual);
                    if(now&&!row.Summary.Plan.Done&&row.Summary.Plan.In(new PlanPeriod(planToday,PlanScale.Day)))
                    {
                        visual.Loaded+=delegate{if(planScroll==scroll)visual.BringIntoView();};now=false;
                    }
                    stack.Children.Add(new Border {Height=1,Background=UiTheme.Get("Line")});
                }
                first=false;
            }
        }
    }
}
