// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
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
        UniformGrid annualBoard;
        // -2 表示未来，-1 表示没有资料。保留有记录的零，不用空白冒充休息为零。
        long AnnualAmount(DateTime day,Dictionary<string,long> projectValues)
        {
            if(day.Date>today)return -2;
            if(yearMetric==YearMetric.Rest)return stats.HasRestCoverage(day)?stats.RestOnDay(day):-1;
            long amount=yearMetric==YearMetric.Work?stats.OnDay(day):stats.TreesOnDay(day);
            if(projectValues!=null)projectValues.TryGetValue(LocalFiles.Day(day),out amount);
            if(amount>0||HasWorkDay!=null&&HasWorkDay(day)||stats.RestOnDay(day)>0)return amount;
            return -1;
        }
        int AnnualLevel(long value)
        {
            if(value<=0)return 0;
            if(yearMetric==YearMetric.Trees)return value>=8?4:value>=4?3:value>=2?2:1;
            if(yearMetric==YearMetric.Rest)return value>=60*TimeSpan.TicksPerMinute?4:value>=30*TimeSpan.TicksPerMinute?3:value>=10*TimeSpan.TicksPerMinute?2:1;
            return HeatLevel(value);
        }
        string AnnualLabel(long value)
        {
            if(value==-2)return Cal("未来","Future");
            if(value==-1)return Cal("无记录","No data");
            return yearMetric==YearMetric.Trees?value+Cal(" 棵"," trees"):CalDuration(value);
        }
        void DrawYear()
        {
            int y=selectedDay.Year;
            var title=yearMetric==YearMetric.Rest?Cal("休息","Breaks"):yearMetric==YearMetric.Trees?Cal("树木","Trees"):Cal("工作","Work");
            var proj=selectedProjectKey!=null&&yearMetric!=YearMetric.Rest&&readProjection!=null?readProjection():null;
            string scope=Cal("全部项目","All projects");
            Dictionary<string,long> values=null;
            if(proj!=null){
                scope=ProjectProjection.DisplayLabel(readProjectBook(),selectedProjectKey);
                if(yearMetric==YearMetric.Work){
                    values=new Dictionary<string,long>();
                    foreach(var pair in proj.DayWorkTicks){
                        long ticks;
                        if(pair.Value.TryGetValue(selectedProjectKey,out ticks))values[pair.Key]=ticks;
                    }
                }else{
                    title=Cal("参与种树","Trees contributed to");
                    values=proj.Trees.Where(t=>t.Shares.Any(p=>p.Ticks>0&&p.ProjectKey==selectedProjectKey))
                        .GroupBy(t=>t.Day).ToDictionary(g=>g.Key,g=>g.LongCount());
                }
            }
            var header=Element<StackPanel>("ReadingHeading");
            var intro=ReadLabel(Cal("全年 · ","Year · ")+scope+"   /   "+title,14,"Ink",true);
            intro.Margin=new Thickness(5,0,0,5);header.Children.Add(intro);
            var key=new WrapPanel{Margin=new Thickness(5,0,0,9)};
            string[] scale=yearMetric==YearMetric.Work?new[]{Cal("有工时","Work"),"30m+","90m+","3h+"}:
                yearMetric==YearMetric.Rest?new[]{Cal("有休息","Break"),"10m+","30m+","1h+"}:
                new[]{"1","2+","4+","8+"};
            for(int i=0;i<4;i++){
                var swatch=new Border{Background=Heat[i+1],Width=14,Height=13,CornerRadius=new CornerRadius(3),
                    Margin=new Thickness(0,0,4,0),VerticalAlignment=VerticalAlignment.Center};
                key.Children.Add(swatch);
                var label=ReadLabel(scale[i],11.5,"Text");label.Margin=new Thickness(0,0,10,0);key.Children.Add(label);
            }
            key.Children.Add(ReadLabel(Cal("0 已记录为零    – 无记录    · 未来","0 recorded zero    – no data    · future"),11.5,"Muted"));
            header.Children.Add(key);
            annualBoard=new UniformGrid{Columns=3};
            ReadingRows.Children.Add(annualBoard);
            long[] totals=new long[12];
            int observed=0,active=0;
            for(int m=0;m<12;m++){
                DateTime first=new DateTime(y,m+1,1);
                var panel=new StackPanel();
                int count=DateTime.DaysInMonth(y,m+1), offset=WeekdayIndex(first);
                var days=new UniformGrid{Columns=7,Rows=6,FirstColumn=offset};
                var labels=new UniformGrid{Columns=7,Rows=1};
                for(int i=0;i<7;i++){
                    var w=ReadLabel(Cal("一二三四五六日"[i].ToString(),"MTWTFSS"[i].ToString()),10,"Muted");
                    w.HorizontalAlignment=HorizontalAlignment.Center;labels.Children.Add(w);
                }
                int known=0;long monthTotal=0;
                for(int day=1;day<=count;day++){
                    DateTime d=first.AddDays(day-1);
                    long value=AnnualAmount(d,values);
                    if(value>=0){known++;observed++;monthTotal+=value;}
                    if(value>0)active++;
                    string info=CalDate(d,true)+" · "+title+" · "+AnnualLabel(value);
                    var b=CalButton("CalendarHeatDay",value<0?value==-1?"–":"·":value==0?"0":day.ToString(),delegate{
                        hourLayer=yearMetric==YearMetric.Rest?1:0;
                        SelectCalendarDate(d,true);
                    });
                    b.Margin=new Thickness(1);b.Tag=d;b.MinHeight=19;b.Padding=new Thickness(0);b.FontSize=10.5;
                    b.Background=value<0?Brushes.Transparent:Heat[AnnualLevel(value)];
                    b.Foreground=UiTheme.Get(value<0?"Muted":"HeatInk");
                    if(d==selectedDay)b.BorderBrush=UiTheme.Get("Primary");
                    b.ToolTip=info;AutomationProperties.SetName(b,info);days.Children.Add(b);
                }
                totals[m]=known>0?monthTotal:first>today?-2:-1;
                string name=first.ToString(Cal("M 月","MMM"),CultureInfo.GetCultureInfo(Cal("zh-CN","en-US")));
                var cap=ReadLabel(name+"  ·  "+AnnualLabel(totals[m]),12.5,"Text",true);
                cap.Margin=new Thickness(2,0,0,3);
                panel.Children.Add(cap);panel.Children.Add(labels);panel.Children.Add(days);
                var card=ReadCard(panel);
                card.Padding=new Thickness(7,6,7,6);card.Background=UiTheme.Get("Paper");card.Margin=new Thickness(2,0,5,6);
                annualBoard.Children.Add(card);
            }
            ReadingDetails.Children.Add(ReadLabel(y+"  ·  "+title,14,"Muted",true));
            var sum=ReadLabel(AnnualLabel(observed>0?totals.Where(v=>v>=0).Sum():y>today.Year?-2:-1),22,"Ink",true);
            sum.Margin=new Thickness(0,3,0,0);ReadingDetails.Children.Add(sum);
            ReadingDetails.Children.Add(ReadLabel(Cal("非零 ","Active ")+active+Cal(" 天  ·  有记录 "," days  ·  Known ")+observed+Cal(" 天"," days"),12,"Text"));
            var trend=ReadLabel(Cal("逐月趋势","Monthly trend"),14,"Ink",true);
            trend.Margin=new Thickness(0,17,0,6);ReadingDetails.Children.Add(trend);
            long largest=Math.Max(1L,totals.Max());
            for(int index=0;index<12;index++){
                long monthAmount=totals[index];
                var row=new Grid{Margin=new Thickness(0,4,0,4)};
                row.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(29)});
                row.ColumnDefinitions.Add(new ColumnDefinition());
                row.ColumnDefinitions.Add(new ColumnDefinition{Width=GridLength.Auto});
                row.Children.Add(ReadLabel((index+1).ToString("00"),11.5,"Muted"));
                var bar=new ProgressBar{Minimum=0,Maximum=1,Value=Math.Max(0,monthAmount)/(double)largest,Height=6,
                    BorderThickness=new Thickness(0),Background=UiTheme.Get("Line"),Foreground=UiTheme.Get("Leaf"),
                    VerticalAlignment=VerticalAlignment.Center};
                Grid.SetColumn(bar,1);row.Children.Add(bar);
                var amount=ReadLabel(AnnualLabel(monthAmount),11.5,"Text");amount.Margin=new Thickness(7,0,0,0);
                Grid.SetColumn(amount,2);row.Children.Add(amount);
                ReadingDetails.Children.Add(row);
            }
            ReadingDetails.Children.Add(ReadLabel(Cal("选择日期查看当天明细。","Select any day for details."),12,"Muted"));
        }
    }
}
