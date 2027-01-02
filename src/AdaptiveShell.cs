// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Shell;
using System.Windows.Threading;

namespace Forestime
{
    // 以可用布局单位为准。高分屏只缩减留白、图形和工具栏间距。
    internal sealed class AdaptiveShell
    {
        readonly Window view;
        readonly Border surface;
        readonly Grid body, header, face;
        readonly TextBlock display;
        bool en;
        double normalFont=67;
        HwndSource source;
        T Part<T>(string name) where T:FrameworkElement { return (T)view.FindName(name); }

        internal AdaptiveShell(Window window, bool english)
        {
            view=window;en=english;
            surface=Part<Border>("ShellSurface");body=Part<Grid>("ShellBody");header=Part<Grid>("ShellHeader");
            face=Part<Grid>("ClockFace");display=Part<TextBlock>("TimeDisplay");
            var area=SystemParameters.WorkArea;
            view.Width=Math.Max(view.MinWidth,Math.Min(view.Width,area.Width-20));
            view.Height=Math.Max(view.MinHeight,Math.Min(view.Height,area.Height-20));
            surface.SizeChanged+=delegate{Reflow();};
            Part<ContentControl>("JournalHost").SizeChanged+=delegate{RefreshJournal();};
            Part<TextBox>("TimerPlanBox").SizeChanged+=delegate{SizeForm();};
            face.SizeChanged+=delegate{SizeDial();};
            Part<StackPanel>("ClockActions").SizeChanged+=delegate{SizeForm();};
            Part<Grid>("FocusBody").SizeChanged+=delegate{SizeForm();};
            Part<Border>("ClockTabs").SizeChanged+=delegate{SizeForm();};
            Part<Button>("MaxButton").Click+=delegate{
                view.WindowState=view.WindowState==WindowState.Maximized?WindowState.Normal:WindowState.Maximized;
            };
            view.StateChanged+=delegate{RefreshFrame();};
            view.SourceInitialized+=delegate{
                source=PresentationSource.FromVisual(view) as HwndSource;
                if(source!=null)source.AddHook(OnMessage);
            };
            view.Closed+=delegate{if(source!=null&&!source.IsDisposed)source.RemoveHook(OnMessage);source=null;};
            view.DpiChanged+=delegate{DeferBounds();};
            RefreshFrame();Reflow();
        }
        internal void SetLanguage(bool english){en=english;RefreshFrame();Reflow();}
        void RefreshFrame()
        {
            bool max=view.WindowState==WindowState.Maximized;
            var button=Part<Button>("MaxButton");
            var label=max?(en?"Restore":"还原"):(en?"Maximize":"最大化");
            button.ToolTip=label;
            AutomationProperties.SetName(button,label);
            Part<System.Windows.Shapes.Path>("MaxIcon").Data=Geometry.Parse(max?"M3 5 H11 V13 H3 Z M5 3 H13 V11":"M3 3 H13 V13 H3 Z");
            surface.CornerRadius=new CornerRadius(max?0:16);
        }
        // 不根据主屏设置全局 MaxWidth/MaxHeight。每次最大化时重新询问所在显示器工作区。
        [StructLayout(LayoutKind.Sequential)]
        struct Sizing {public int x,y,w,h,left,top,minW,minH,maxW,maxH;}
        IntPtr OnMessage(IntPtr hwnd,int msg,IntPtr wp,IntPtr lp,ref bool handled)
        {
            if(msg==0x24&&lp!=IntPtr.Zero){
                var screen=System.Windows.Forms.Screen.FromHandle(hwnd);
                var bounds=screen.Bounds;var work=screen.WorkingArea;
                if(work.Width>0&&work.Height>0){
                    var info=(Sizing)Marshal.PtrToStructure(lp,typeof(Sizing));
                    info.left=work.Left-bounds.Left; info.top=work.Top-bounds.Top;
                    info.w=work.Width;info.h=work.Height;
                    Marshal.StructureToPtr(info,lp,false);
                    // 继续交给 WPF，保留最小尺寸和拖动边界。
                }
            }
            if(msg==0x7e||msg==0x232)DeferBounds();
            return IntPtr.Zero;
        }
        void DeferBounds()
        {
            if(source==null||source.IsDisposed||view.Dispatcher.HasShutdownStarted)return;
            view.Dispatcher.BeginInvoke(DispatcherPriority.Loaded,new Action(delegate{
                if(view.WindowState==WindowState.Normal&&view.IsVisible&&source!=null&&!source.IsDisposed){
                    var work=System.Windows.Forms.Screen.FromHandle(source.Handle).WorkingArea;
                    var dpi=VisualTreeHelper.GetDpi(view);
                    if(work.Height>0&&work.Width>0){
                        if(view.ActualHeight*dpi.DpiScaleY>work.Height+2)view.Height=Math.Max(view.MinHeight,work.Height/dpi.DpiScaleY);
                        if(view.ActualWidth*dpi.DpiScaleX>work.Width+2)view.Width=Math.Max(view.MinWidth,work.Width/dpi.DpiScaleX);
                    }
                }
                Reflow();
            }));
        }
        void Viewport(string name,string child,double width,double height,double minW,double minH)
        {
            var sc=Part<ScrollViewer>(name);
            var content=Part<FrameworkElement>(child);
            bool h=width<minW,v=height<minH;
            h|=v&&width<minW+10; v|=h&&height<minH+22;
            sc.HorizontalScrollBarVisibility=h?ScrollBarVisibility.Auto:ScrollBarVisibility.Disabled;
            sc.VerticalScrollBarVisibility=v?ScrollBarVisibility.Auto:ScrollBarVisibility.Disabled;
            content.Width=h?minW:Double.NaN;
            content.Height=v?minH:Double.NaN;
        }
        void Reflow()
        {
            double w=surface.ActualWidth>1?surface.ActualWidth:view.Width;
            double h=surface.ActualHeight>1?surface.ActualHeight:view.Height;
            bool narrow=w<868,shortView=h<731,tiny=h<590;
            double padding=narrow?12:w<985?18:28;
            double usable=Math.Min(1456,w-2*padding-2);
            double footer=tiny?31:shortView?36:44;
            bool split=usable<(en?921:813);
            bool brand=split||usable>=(en?1050:946);
            double chrome=split?(tiny?44:50):tiny?52:shortView?62:78;
            double tabs=split?42:0;
            body.Margin=new Thickness(padding,0,padding,0);
            body.RowDefinitions[0].Height=new GridLength(chrome+tabs);
            body.RowDefinitions[2].Height=new GridLength(footer);
            header.RowDefinitions[1].Height=new GridLength(tabs);
            WindowChrome.GetWindowChrome(view).CaptionHeight=chrome;
            var nav=Part<Border>("MainTabs");
            Grid.SetColumn(nav,split?0:1);Grid.SetColumnSpan(nav,split?3:1);Grid.SetRow(nav,split?1:0);
            nav.HorizontalAlignment=split?HorizontalAlignment.Center:HorizontalAlignment.Left;
            nav.Margin=split?new Thickness(0,0,0,5):new Thickness(0);
            var word=Part<StackPanel>("AppWordmark");
            word.Visibility=brand?Visibility.Visible:Visibility.Collapsed;
            var mark=Part<Border>("AppLeaf");
            mark.Width=mark.Height=split?30:shortView?36:42;
            mark.CornerRadius=new CornerRadius(split?10:13);
            mark.Margin=new Thickness(0,0,brand?10:8,0);
            Part<TextBlock>("AppTitle").FontSize=split?19:23;
            Part<TextBlock>("AppSubtitle").Visibility=split||en?Visibility.Collapsed:Visibility.Visible;
            Part<Border>("AppBrandRule").Visibility=brand&&!split?Visibility.Visible:Visibility.Collapsed;
            Part<Border>("AppBrandRule").Margin=new Thickness(14,0,14,0);
            Part<Button>("LightButton").Width=en?62:58;
            Part<Button>("Appearance").Width=en?54:43;
            Part<Button>("MiniButton").Width=en?50:58;
            Part<Button>("PinButton").Width=en?52:44;
            // 首行显示字标时，给页签和调光按钮之间留出拖动区域。
            double inset=split?14:usable>(en?1100:1020)?14:!en&&usable>984?12:usable>(en?987:889)?10:7;
            if(!split&&brand&&!en&&usable<963)inset=9;
            foreach(RadioButton b in Part<StackPanel>("MainTabBar").Children)
                b.Padding=new Thickness(inset,split?5:8,inset,split?5:8);
            var hint=Part<TextBlock>("ShortcutHint");
            hint.MaxWidth=usable<(en?923:827)?0:350;
            Part<TextBlock>("StorageLabel").MaxWidth=usable<790?(en?75:128):190;
            Part<Button>("OpenCloud").Visibility=usable<(en?832:710)?Visibility.Collapsed:Visibility.Visible;
            Part<Button>("OpenGuide").Visibility=usable<(en?736:615)?Visibility.Collapsed:Visibility.Visible;
            foreach(var b in Part<StackPanel>("FootLinks").Children.OfType<Button>())
                b.Margin=new Thickness(narrow?3:9,0,0,0);

            var timer=Part<Grid>("TimerPage");
            timer.ColumnDefinitions[1].Width=new GridLength(narrow?12:shortView?16:22);
            timer.ColumnDefinitions[0].Width=new GridLength(narrow?1.0:usable<945?1.13:1.24,GridUnitType.Star);
            Part<Grid>("FocusBody").Margin=new Thickness(narrow?11:20,tiny?8:shortView?12:20,narrow?11:20,tiny?7:shortView?11:17);
            Part<Border>("TimerSettings").Padding=narrow?new Thickness(12,10,10,10):shortView?new Thickness(17,13,14,13):new Thickness(22,18,19,18);
            Part<TextBlock>("ConfigTitle").FontSize=narrow?16:19;
            Part<TextBlock>("ConfigSubtitle").TextWrapping=TextWrapping.Wrap;
            Part<Border>("HistoryBox").Padding=new Thickness(narrow?12:18,shortView?7:13,narrow?12:18,shortView?7:13);
            Part<Border>("BreakInbox").Padding=new Thickness(narrow?11:18,shortView?7:13,narrow?11:18,shortView?7:13);
            Part<Grid>("TimerSidebar").RowDefinitions[1].Height=new GridLength(tiny?8:shortView?11:16);
            Grid.SetRow(Part<StackPanel>("InheritanceButtons"),usable<704||en&&usable<918?1:0);
            Part<StackPanel>("InheritanceButtons").Margin=new Thickness(0,usable<704||en&&usable<918?4:0,0,0);
            face.Margin=new Thickness(0,shortView?1:7,0,0);
            Part<StackPanel>("FocusForm").Margin=shortView?new Thickness(2,0,2,2):new Thickness(4,3,4,16);
            Part<TextBlock>("FeedbackLabel").Margin=new Thickness(0,tiny?4:shortView?7:12,0,0);
            Part<TextBlock>("FeedbackLabel").MaxHeight=tiny?32:54;
            Part<TextBlock>("FeedbackLabel").TextTrimming=TextTrimming.CharacterEllipsis;
            Part<TextBlock>("ActiveTaskLabel").FontSize=narrow?16:18;
            Part<TextBlock>("ReminderEyebrow").Margin=new Thickness(0,0,0,tiny?1:4);
            var pad=new Thickness(narrow?8:17,tiny?5:shortView?7:9,narrow?8:17,tiny?5:shortView?7:9);
            foreach(string key in new[]{"CountdownTab","AlarmTab","StopwatchTab"})Part<RadioButton>(key).Padding=pad;
            foreach(string key in new[]{"ResetButton","StartButton","AddButton"})Part<Button>(key).Height=tiny?38:shortView?43:50;
            var start=Part<Button>("StartButton");
            start.Width=usable<700?155:en?196:184;
            start.FontSize=narrow?13:15;
            Part<Button>("AddButton").Width=narrow?53:65;
            Part<Button>("ResetButton").Width=narrow?39:48;
            var next=Part<Button>("StartPreparedWork");
            next.MinWidth=narrow?107:147;
            var secondaryWidth=Math.Min(202,Math.Max(113,(usable*.49-(narrow?45:62))*.5));
            foreach(string key in new[]{"BreakButton","StartPreparedWork","FinishCountdown","FinishStopwatchNote"}){
                var b=Part<Button>(key);b.MaxWidth=secondaryWidth;
                b.FontSize=narrow?12:13;
                b.Padding=new Thickness(narrow?6:11,5,narrow?6:11,5);
            }
            double innerH=h-chrome-tabs-footer-2;
            Viewport("JournalViewport","JournalHost",usable,innerH,618,usable<800?593:558);
            Viewport("DiaryViewport","DiaryLibraryPage",usable,innerH,620,416);
            Viewport("NotesViewport","NotesPage",usable,innerH,625,496);
            Part<ScrollViewer>("RecordsHeader").MaxHeight=Math.Max(184,innerH*.39);
            Part<Grid>("TaskRecordsBody").ColumnDefinitions[0].Width=narrow?new GridLength(278):new GridLength(.78,GridUnitType.Star);
            Part<Border>("NotesListCard").Padding=new Thickness(narrow?10:16);
            Part<Border>("NotesDetailCard").Padding=narrow?new Thickness(13,12,13,12):new Thickness(24,20,24,20);
            Part<Border>("RecordsHeaderCard").Padding=narrow?new Thickness(12,10,12,10):new Thickness(22,16,22,16);
            Part<Border>("DiaryDetailsCard").Padding=narrow?new Thickness(14,13,14,13):new Thickness(25,20,25,20);
            Part<TextBlock>("NotesHeading").FontSize=narrow?18:23;
            Part<TextBlock>("DiaryTitle").FontSize=narrow?18:22;
            SizeForm();
            RefreshJournal();
        }
        void RefreshJournal()
        {
            var host=Part<ContentControl>("JournalHost");
            var root=host.Content as Grid;
            if(root==null||host.ActualWidth<1)return;
            bool compact=host.ActualWidth<864;
            ((Grid)root.FindName("ForestCards")).ColumnDefinitions[2].Width=compact?new GridLength(258):new GridLength(1,GridUnitType.Star);
            ((Grid)root.FindName("CalendarCards")).ColumnDefinitions[2].Width=compact?new GridLength(225):new GridLength(1,GridUnitType.Star);
            foreach(string key in new[]{"WeekCard","GroveCard","MonthDetailCard"}){
                var card=(Border)root.FindName(key);
                card.Padding=compact?new Thickness(11):new Thickness(18);
            }
            foreach(string key in new[]{"CalendarTitle","ForestTitle"})
                ((TextBlock)root.FindName(key)).FontSize=compact?20:27;
            var forest=(StackPanel)root.FindName("ForestToolbar");
            bool second=host.ActualWidth<(en?940:828);
            Grid.SetRow(forest,second?1:0);
            forest.Margin=new Thickness(0,second?6:0,0,0);
            var cal=(StackPanel)root.FindName("CalendarToolbar");
            Grid.SetRow(cal,host.ActualWidth<(en?705:615)?1:0);
            var hint=(TextBlock)root.FindName("TreeClickHint");
            hint.MaxWidth=compact?96:171;
            ((TextBlock)root.FindName("WeekPanelTitle")).FontSize=compact?14:18;
        }
        // 保持播放控制栏不动。展开长计划时只有计划与标题区域可滚动。
        void SizeForm()
        {
            var panel=Part<Grid>("FocusBody");
            if(panel.ActualHeight<5)return;
            double available=panel.ActualHeight-Part<StackPanel>("ClockActions").ActualHeight-Part<Border>("ClockTabs").ActualHeight;
            double reserve=available<245?90:available<345?127:available<435?175:218;
            var draft=Part<TextBox>("TimerPlanBox");
            bool small=panel.ActualHeight<540;
            draft.MaxHeight=small&&draft.Height<150?(panel.ActualHeight<385?55:66):Double.PositiveInfinity;
            var scroll=Part<ScrollViewer>("FocusScroll");
            scroll.MaxHeight=Math.Max(52,available-reserve-10);
            scroll.Padding=new Thickness(0,2,0,3);
        }
        internal void TimeSize(double f)
        {
            if(normalFont==f)return;normalFont=f;SizeDial();
        }
        void SizeDial()
        {
            double d=Math.Min(face.ActualWidth,face.ActualHeight);
            if(d<1)return;
            bool bare=d<162,tiny=d<208,trim=d<282;
            Part<Viewbox>("DialPlate").Opacity=bare?0:1;
            Part<ProgressBar>("CompactProgress").Visibility=bare&&d>=105?Visibility.Visible:Visibility.Collapsed;
            Part<Canvas>("ClockHills").Opacity=trim?0:1;
            var status=Part<Border>("StatusBadge");
            status.Padding=trim?new Thickness(7,1,7,1):new Thickness(11,4,11,4);
            status.Margin=new Thickness(0,0,0,trim?1:7);
            status.MaxWidth=bare?Math.Max(30,face.ActualWidth-2):Math.Max(80,d*.53);
            Part<StackPanel>("DialReadout").Margin=new Thickness(0,0,0,d>=282?21:bare&&d>=105?8:0);
            var caption=Part<TextBlock>("TimeCaption");
            caption.MaxWidth=bare?Math.Max(70,face.ActualWidth-6):Math.Max(86,Math.Min(244,d*.55));
            caption.Margin=new Thickness(0,trim?0:7,0,0);
            caption.Visibility=d<75?Visibility.Collapsed:Visibility.Visible;
            var dots=Part<StackPanel>("CycleDotsPanel");
            dots.Margin=new Thickness(0,trim?2:9,0,0);
            dots.MaxHeight=tiny?0:16;
            display.FontSize=bare?Math.Max(24,Math.Min(d*.43,normalFont*.85)):
                Math.Max(22,Math.Min(normalFont*1.08,d*normalFont/347));
        }
    }
    public sealed partial class DesktopController
    {
        AdaptiveShell shell;
        void RefreshShellLanguage(){ if(shell!=null)shell.SetLanguage(LanguageEnglish); }
    }
}
