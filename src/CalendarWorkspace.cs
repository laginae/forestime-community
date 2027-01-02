// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Shell;
using System.Windows.Threading;

namespace Forestime
{
    // 日历只读取正式日志，不缓存到主档、月度导出、提示音或计划。始终用当地日期做 D + 1。
    internal sealed class CalendarMemory
    {
        internal DateTime Source;
        internal string State, Text;
        internal bool Editing;
        internal static CalendarMemory Read(DateTime day, DiaryBook diary, bool broken)
        {
            var answer=new CalendarMemory { Source=day.Date.AddDays(1), State="missing" };
            if(broken||diary==null){ answer.State="error";return answer; }
            var key=LocalFiles.Day(answer.Source);
            DiaryEntry saved; DiaryPrompt pending;
            diary.Prompts.TryGetValue(key,out pending);
            if(diary.Entries.TryGetValue(key,out saved)&&saved!=null){
                answer.Editing=pending!=null&&pending.Draft!=null;
                answer.Text=saved.Best;
                answer.State=String.IsNullOrWhiteSpace(saved.Best)?"empty":"saved";
            }else if(pending!=null){
                if(pending.Skipped)answer.State="skipped";
                else if(pending.Draft!=null&&pending.Draft.HasText)answer.State="draft";
                else if(pending.DueUtc>DateTime.UtcNow.Ticks)answer.State="later";
            }
            return answer;
        }
    }

    public sealed partial class DesktopController
    {
        void RefreshCalendarLanguage()
        {
            if(journal!=null){journal.ClockEnglish=LanguageEnglish;journal.RefreshCalendarActions();journal.RefreshCategories();}
            if(DiaryLibraryVisible)RefreshDiaryLibrary();
            if(digestWindow!=null)RefreshDigest();
        }
        void BindCalendarWorkspace(JournalPages target)
        {
            target.CalendarJournal=d=>CalendarMemory.Read(d,diary,diaryBroken);
            target.CalendarSource=day=>OpenDiaryLibrary(LocalFiles.Day(day));
            target.CalendarPlans=(period,project)=>settings.Planner.Items.Values
                .Where(p=>p.In(period)&&(project==null||Projects.ResolveProjectionKey(p.ProjectId)==project))
                .OrderBy(p=>p.Done).ThenByDescending(p=>p.Priority).ThenBy(p=>p.Begin).ThenBy(p=>p.Due)
                .ThenBy(p=>p.Title).ThenBy(p=>p.Id,StringComparer.Ordinal).ToList();
            target.CalendarProjectName=ScheduleProjectLabel;
            target.CalendarPlanOpen=id=>{
                var source=settings.Planner.Find(id);
                if(source==null){target.RefreshCategories();Feedback(L("计划已移除。","This plan was removed."),true);return;}
                PlanDetails(source);
            };
            target.CalendarReview=scale=>OpenReflection(scale,DateTime.Today);
            target.RefreshCalendarActions();
            target.HasWorkDay=d=>settings.Work.Days.ContainsKey(LocalFiles.Day(d));
            target.AttachCalendarWindow(window,C<ScrollViewer>("JournalViewport"));
        }
    }

    public sealed partial class JournalPages
    {
        enum CalendarContent { Stats, Memory, Plans }
        enum YearMetric { Work, Rest, Trees }
        internal Func<DateTime,CalendarMemory> CalendarJournal;
        internal Action<DateTime> CalendarSource;
        internal Func<PlanPeriod,string,List<ScheduledPlan>> CalendarPlans;
        internal Action<string> CalendarPlanOpen;
        internal Func<string,string> CalendarProjectName;
        internal Action<PlanScale> CalendarReview;
        internal Func<DateTime,bool> HasWorkDay;
        PlanScale calendarScale=PlanScale.Month;
        CalendarContent calendarContent=CalendarContent.Stats;
        YearMetric yearMetric;
        bool calendarChanged=true, calendarFocus;
        Window calendarWindow;
        ScrollViewer calendarViewport;
        WindowState calendarPriorState;
        double scrollX,scrollY,readingY,detailY,dayY;
        DateTime expandedOn;
        PlanScale expandedScale;
        CalendarContent expandedContent;
        int focusStamp;
        DateTime renderedOn,renderedToday;
        string renderedProject;
        long renderedMinute;
        int renderedTrees;
        readonly List<Button> ranges=new List<Button>(),contents=new List<Button>(),metrics=new List<Button>();

        static string Cal(string zh,string en){return DisplayLanguage.Enabled?en:zh;}
        static string CalDate(DateTime day,bool year)
        {
            return day.ToString(Cal(year?"yyyy 年 M 月 d 日":"M 月 d 日",year?"MMM d, yyyy":"MMM d"),
                CultureInfo.GetCultureInfo(Cal("zh-CN","en-US")));
        }
        static string CalDay(DateTime day)
        {
            return Cal(Weekdays[WeekdayIndex(day)],day.ToString("ddd",CultureInfo.GetCultureInfo("en-US")));
        }
        static string CalDuration(long ticks)
        {
            if(!DisplayLanguage.Enabled)return Duration(ticks,false);
            long secs=ticks/TimeSpan.TicksPerSecond;
            if(ticks>0&&secs==0)return "<1 s";
            return secs>=3600?secs/3600+" h "+(secs/60%60)+" min":secs>=60?secs/60+" min "+(secs%60)+" s":secs+" s";
        }
        Button CalButton(string name,string caption,Action action)
        {
            var b=new Button{ Name=name,Content=caption,Style=(Style)View.FindResource("JournalButton"),
                Padding=new Thickness(10,5,10,5),MinHeight=27,FontSize=12.5 };
            b.Click+=delegate{action();};return b;
        }
        Button AddMode(string name,Action action,List<Button> list)
        {
            var holder=Element<StackPanel>(list==ranges?"CalendarScopes":"CalendarContents");
            var button=CalButton(name,"",action);
            holder.Children.Add(button);list.Add(button);View.RegisterName(name,button);return button;
        }
        void InitializeCalendarModes()
        {
            AddMode("CalendarDay",()=>SwitchCalendar(PlanScale.Day,calendarContent),ranges);
            AddMode("CalendarWeek",()=>SwitchCalendar(PlanScale.Week,calendarContent),ranges);
            AddMode("CalendarMonth",()=>SwitchCalendar(PlanScale.Month,calendarContent),ranges);
            AddMode("CalendarYear",()=>SwitchCalendar(PlanScale.Year,CalendarContent.Stats),ranges);
            AddMode("CalendarMemory",()=>SwitchCalendar(calendarScale,CalendarContent.Memory),contents);
            AddMode("CalendarPlans",()=>SwitchCalendar(calendarScale,CalendarContent.Plans),contents);
            AddMode("CalendarStats",()=>SwitchCalendar(calendarScale,CalendarContent.Stats),contents);
            AddMode("CalendarYearWork",()=>SetYearMetric(YearMetric.Work),metrics);
            AddMode("CalendarYearRest",()=>SetYearMetric(YearMetric.Rest),metrics);
            AddMode("CalendarYearTrees",()=>SetYearMetric(YearMetric.Trees),metrics);
            foreach(var b in metrics)b.Visibility=Visibility.Collapsed;
            Element<Button>("CalendarExpand").Click+=delegate{ToggleCalendarFocus();};
            Element<Grid>("CalendarPage").IsVisibleChanged+=delegate{if(!Element<Grid>("CalendarPage").IsVisible)CloseCalendarFocus();};
            Element<Grid>("ReadingCalendar").SizeChanged+=delegate{SizeCalendarReading();};
            Element<ScrollViewer>("ReadingScroll").SizeChanged+=delegate{SizeCalendarReading();};
        }
        void ModeState(Button button,string caption,bool selected)
        {
            button.Content=caption;
            button.Background=selected?UiTheme.Get("Paper"):Brushes.Transparent;
            button.Foreground=selected?UiTheme.Get("Ink"):UiTheme.Get("Muted");
            button.FontWeight=selected?FontWeights.SemiBold:FontWeights.Normal;
            AutomationProperties.SetItemStatus(button,selected?Cal("已选","Selected"):"");
            AutomationProperties.SetName(button,caption);
        }
        void SetYearMetric(YearMetric mode)
        {
            yearMetric=mode;calendarChanged=true;DrawCalendar();
        }
        void SwitchCalendar(PlanScale scale,CalendarContent value)
        {
            if(scale==PlanScale.Year){
                if(calendarScale!=scale)yearMetric=YearMetric.Work;
                value=CalendarContent.Stats;
            }
            calendarScale=scale;calendarContent=value;calendarChanged=true;
            ShowReviewTools(false);DrawCalendar();ResetReadingScroll();
        }
        void ResetReadingScroll()
        {
            Element<ScrollViewer>("ReadingScroll").ScrollToTop();
            Element<ScrollViewer>("ReadingDetailScroll").ScrollToTop();
            Element<ScrollViewer>("DayDetails").ScrollToTop();
        }
        void AdvanceCalendar(int step)
        {
            var window=new PlanPeriod(selectedDay,calendarScale);
            if(step<0&&window.Start<=PlanPeriod.First||step>0&&window.End>=PlanPeriod.Last)return;
            CancelResetPrompt();
            if(calendarScale==PlanScale.Month){calendarChanged=true;SelectMonth(step);ResetReadingScroll();return;}
            var d=PlanPeriod.Advance(selectedDay,calendarScale,step);
            SelectCalendarDate(d>PlanPeriod.Last?PlanPeriod.Last:d<PlanPeriod.First?PlanPeriod.First:d,false);
        }
        void SelectCalendarDate(DateTime date,bool drill)
        {
            if(date.Date<PlanPeriod.First||date.Date>PlanPeriod.Last)return;
            selectedDay=date.Date;month=MonthOf(date);selectedHour=null;calendarChanged=true;
            if(drill){calendarScale=PlanScale.Day;}
            ShowReviewTools(false);DrawCalendar();
            if(drill||calendarScale!=PlanScale.Month)ResetReadingScroll();
            else {Element<ScrollViewer>("ReadingDetailScroll").ScrollToTop();Element<ScrollViewer>("DayDetails").ScrollToTop();}
        }
        void AttachCalendarKeys(object sender,KeyEventArgs e)
        {
            if(e.Handled||Keyboard.Modifiers!=ModifierKeys.None||!calendar||!View.IsVisible)return;
            if(e.Key==Key.F11||calendarFocus&&e.Key==Key.Escape){
                e.Handled=true;
                if(!e.IsRepeat)ToggleCalendarFocus();
            }
        }
        internal void AttachCalendarWindow(Window parent,ScrollViewer viewport)
        {
            calendarWindow=parent;calendarViewport=viewport;
            parent.PreviewKeyDown+=AttachCalendarKeys;
            parent.Closed+=delegate{parent.PreviewKeyDown-=AttachCalendarKeys;};
        }
        // 在同一宿主放大，原有日期、项目、浏览位置和主计时均保留。
        void ToggleCalendarFocus()
        {
            if(calendarWindow==null||!calendar)return;
            if(calendarFocus){CloseCalendarFocus();return;}
            focusStamp++;
            scrollX=calendarViewport.HorizontalOffset;scrollY=calendarViewport.VerticalOffset;
            readingY=Element<ScrollViewer>("ReadingScroll").VerticalOffset;
            detailY=Element<ScrollViewer>("ReadingDetailScroll").VerticalOffset;
            dayY=Element<ScrollViewer>("DayDetails").VerticalOffset;
            expandedOn=selectedDay;expandedContent=calendarContent;expandedScale=calendarScale;
            calendarPriorState=calendarWindow.WindowState;
            calendarFocus=true;
            Grid.SetRow(calendarViewport,0);Grid.SetRowSpan(calendarViewport,3);
            Panel.SetZIndex(calendarViewport,100);
            WindowChrome.SetIsHitTestVisibleInChrome(calendarViewport,true);
            calendarViewport.Background=UiTheme.Get("Canvas");
            View.Margin=new Thickness(0,14,0,14);
            if(calendarWindow.IsVisible)calendarWindow.WindowState=WindowState.Maximized;
            calendarChanged=true;DrawCalendar();
            calendarViewport.ScrollToTop();
        }
        void CloseCalendarFocus()
        {
            if(!calendarFocus)return;
            calendarFocus=false;
            int stamp=++focusStamp;
            Grid.SetRow(calendarViewport,1);Grid.SetRowSpan(calendarViewport,1);
            calendarViewport.ClearValue(Panel.ZIndexProperty);
            WindowChrome.SetIsHitTestVisibleInChrome(calendarViewport,false);
            calendarViewport.ClearValue(Control.BackgroundProperty);View.Margin=new Thickness(0);
            if(calendarWindow.IsVisible&&calendarWindow.WindowState==WindowState.Maximized&&calendarPriorState==WindowState.Normal)
                calendarWindow.WindowState=WindowState.Normal;
            calendarChanged=true;
            if(calendar)DrawCalendar();
            View.Dispatcher.BeginInvoke(DispatcherPriority.Loaded,new Action(delegate{
                if(stamp!=focusStamp||calendarFocus)return;
                calendarViewport.ScrollToHorizontalOffset(scrollX);calendarViewport.ScrollToVerticalOffset(scrollY);
                if(selectedDay==expandedOn&&calendarContent==expandedContent&&calendarScale==expandedScale){
                    Element<ScrollViewer>("ReadingScroll").ScrollToVerticalOffset(readingY);
                    Element<ScrollViewer>("ReadingDetailScroll").ScrollToVerticalOffset(detailY);
                    Element<ScrollViewer>("DayDetails").ScrollToVerticalOffset(dayY);
                }
            }));
        }
        void UpdateCalendarBar()
        {
            bool year=calendarScale==PlanScale.Year;
            var captions=new[]{Cal("日","Day"),Cal("周","Week"),Cal("月","Month"),Cal("年","Year")};
            var tabs=new[]{Cal("完成与感恩","Gratitude & wins"),Cal("计划","Plans"),Cal("统计","Stats")};
            var kinds=new[]{Cal("工作","Work"),Cal("休息","Breaks"),Cal("树木","Trees")};
            int active=year?3:(int)calendarScale;
            for(int i=0;i<4;i++)ModeState(ranges[i],captions[i],i==active);
            for(int i=0;i<3;i++){
                contents[i].Visibility=year?Visibility.Collapsed:Visibility.Visible;
                metrics[i].Visibility=year?Visibility.Visible:Visibility.Collapsed;
                ModeState(contents[i],tabs[i],i==(calendarContent==CalendarContent.Memory?0:calendarContent==CalendarContent.Plans?1:2));
                ModeState(metrics[i],kinds[i],i==(int)yearMetric);
            }
            var button=Element<Button>("CalendarExpand");
            button.Content=calendarFocus?Cal("还原 · Esc","Restore · Esc"):Cal("全屏 · F11","Expand · F11");
            button.IsEnabled=calendarWindow!=null;
            Element<TextBlock>("CalendarTitle").Text=Cal("工作日历","Calendar");
            Element<Button>("ThisMonth").IsEnabled=selectedDay!=today;
            Element<Button>("DayDigestButton").IsEnabled=selectedDay<=today;
            var range=new PlanPeriod(selectedDay,calendarScale);
            string period=calendarScale==PlanScale.Day?CalDate(selectedDay,true):
                calendarScale==PlanScale.Week?range.Start.ToString("yyyy.MM.dd")+" – "+range.End.ToString(range.Start.Year==range.End.Year?"MM.dd":"yyyy.MM.dd"):
                year?selectedDay.Year+Cal(" 年",""):month.ToString(Cal("yyyy 年 M 月","MMM yyyy"),CultureInfo.GetCultureInfo(Cal("zh-CN","en-US")));
            var label=Element<TextBlock>("MonthTitle");
            label.FontSize=calendarScale==PlanScale.Week?13:16;
            label.Text=period;
            Element<Button>("PrevMonth").IsEnabled=range.Start>PlanPeriod.First;
            Element<Button>("NextMonth").IsEnabled=range.End<(PlansOnDay==null?today:PlanPeriod.Last);
            AutomationProperties.SetName(Element<Button>("PrevMonth"),Cal("向前一段","Previous period"));
            AutomationProperties.SetName(Element<Button>("NextMonth"),Cal("向后一段","Next period"));
        }
        void ArrangeCalendarStats()
        {
            bool single=calendarScale==PlanScale.Day;
            var details=Element<Border>("MonthDetailCard");
            Grid.SetColumn(details,single?0:2);Grid.SetColumnSpan(details,single?3:1);
            Element<Border>("MonthBoard").Visibility=single?Visibility.Collapsed:Visibility.Visible;
            foreach(var name in new[]{"MonthHours","MonthRest","MonthTrees","MonthSummaryLabel","MonthDivider"})
                Element<FrameworkElement>(name).Visibility=single?Visibility.Collapsed:Visibility.Visible;
            UpdateCalendarBar();
            if(calendarFocus)Element<Border>("CalendarProjectBar").Visibility=Visibility.Collapsed;
        }
        bool ShowCalendarWorkspace()
        {
            bool annual=calendarScale==PlanScale.Year;
            bool custom=annual||calendarContent!=CalendarContent.Stats||calendarScale==PlanScale.Week;
            Element<Grid>("ReadingCalendar").Visibility=custom?Visibility.Visible:Visibility.Collapsed;
            Element<Grid>("CalendarCards").Visibility=custom?Visibility.Collapsed:Visibility.Visible;
            if(!custom){
                if(calendarChanged)ClearReading();
                calendarChanged=false;return false;
            }
            bool changing=annual||calendarContent==CalendarContent.Stats;
            if(!calendarChanged&&renderedToday==today&&renderedOn==selectedDay&&renderedProject==selectedProjectKey&&
                (!changing||renderedMinute==(lastSeconds+lastRestSeconds)/60&&renderedTrees==stats.TreeCount))return true;
            calendarChanged=false;
            SyncCalendarProjectBar();
            if(calendarContent==CalendarContent.Memory||calendarFocus)
                Element<Border>("CalendarProjectBar").Visibility=Visibility.Collapsed;
            Element<TextBlock>("CalendarProjectSummary").Text=annual&&yearMetric==YearMetric.Rest
                ?Cal("休息记录不分项目","Breaks cover all projects")
                :calendarContent==CalendarContent.Plans?Cal("按排期与推进日显示","Date range and focus dates"):
                    selectedProjectKey==null?Cal("全部项目","All projects"):Cal("仅统计所选项目","Selected project only");
            renderedOn=selectedDay;renderedToday=today;renderedProject=selectedProjectKey;
            renderedMinute=(lastSeconds+lastRestSeconds)/60;renderedTrees=stats.TreeCount;
            UpdateCalendarBar();ClearReading();
            if(annual)DrawYear();
            else DrawCalendarReading();
            SizeCalendarReading();
            return true;
        }
    }
}
