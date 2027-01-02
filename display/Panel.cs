// SPDX-License-Identifier: MPL-2.0
using System;
using System.Globalization;
using System.Linq;
using System.Reflection;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Shapes;

namespace Forestime.Light
{
    // 编辑区只改本地副本。倒数与托盘状态更新不会把输入中的时刻或滑块重置。
    internal sealed class LightPanel : Window
    {
        readonly ILightActions actions;
        readonly ResourceDictionary styles;
        LightProfile draft;
        LightView model;
        int version = Int32.MinValue;
        bool en, writing, night, compare;
        string lastTarget;
        LightProfile beforeTest;
        ComboBox monitor;
        Button[] modes, presets;
        Button day, evening, test, keep, restore, restoreAll, refresh, tray, changeLang, original, drawing;
        CheckBox physical, schedule;
        TextBox dayTime, nightTime;
        Slider intensity, warmth;
        LightIllustration picture;
        TextBlock modeHint, live, status, emergency, valueP, valueK, caption, dayHint, trial, previewTag;
        StackPanel editor, times;
        Border signal;
        Button inspect,windowDraft;
        Border inspection;
        Border adjustCard,unavailableCard;
        TextBlock gammaReason;
        TextBlock inspectTitle,inspectDetails,inspectAdvice;
        bool showingCheck;
        ScrollViewer viewport;

        internal LightPanel(ILightActions controller)
        {
            actions=controller;
            SetNight(Environment.GetEnvironmentVariable("FORESTIME_COMMUNITY_LIGHT_STYLE")=="night");
            using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("Forestime.Light.Styles.xaml"))
            {
                if(stream==null)throw new InvalidOperationException("Missing display styles.");
                styles=(ResourceDictionary)XamlReader.Load(stream);
            }
            Resources.MergedDictionaries.Add(styles);
            FontFamily=new FontFamily("Microsoft YaHei UI, Segoe UI");
            FontSize=13; Foreground=Brush(0x23463D); Background=Brush(0xF3F5EE);
            UseLayoutRounding=true; SnapsToDevicePixels=true;
            TextOptions.SetTextFormattingMode(this,TextFormattingMode.Display);
            WindowStartupLocation=WindowStartupLocation.CenterScreen;
            Rect scene=SystemParameters.WorkArea;
            MaxWidth=758;MinWidth=364;MinHeight=390;
            Width=Math.Min(532,Math.Max(MinWidth,scene.Width-22));
            Height=Math.Min(752,Math.Max(MinHeight,scene.Height-36));
            PreviewKeyDown+=OnPanelKey;
            Render(actions.View);
        }
        void OnPanelKey(object sender,KeyEventArgs e)
        {
            if(e.Key!=System.Windows.Input.Key.Escape)return;
            if(monitor.IsDropDownOpen){e.Handled=true;monitor.IsDropDownOpen=false;return;}
            if(Busy){e.Handled=true;actions.Restore();return;}
            if(showingCheck){e.Handled=true;showingCheck=false;ShowActions();inspect.Focus();return;}
            if(compare){e.Handled=true;Compare(false);}
        }
        bool Busy { get {return model.Testing||model.Picking;} }
        LightScreen Pick { get {return model.Selected>=0&&model.Selected<model.Screens.Length ? model.Screens[model.Selected]:null;} }
        bool Gamma { get {return draft.Mode==LightMode.Gamma;} }
        bool GammaBlocked {get{return Gamma&&(Pick==null||!Pick.GammaAllowed||!model.IdentityVerified);}}
        bool First { get {return Gamma&&!model.GammaUnlocked;} }
        bool Scheduled { get {return draft.Schedule&&!First;} }
        int Percent { get {return Scheduled?(night?draft.NightPercent:draft.DayPercent):draft.Percent;} }
        int Kelvin { get {return Scheduled?(night?draft.NightKelvin:draft.DayKelvin):draft.Kelvin;} }
        string L(string zh,string english){return en?english:zh;}
        static string AsTime(int minutes){return (minutes/60).ToString("D2")+":"+(minutes%60).ToString("D2");}
        static string Values(int percent,int kelvin){return percent+"%   ·   "+kelvin+" K";}
        Style S(string id){return (Style)styles[id];}
        static Color C(int v){return Color.FromRgb((byte)(v>>16),(byte)(v>>8),(byte)v);}
        bool nightPalette;
        readonly System.Collections.Generic.Dictionary<int,SolidColorBrush> inks=new System.Collections.Generic.Dictionary<int,SolidColorBrush>();
        static int NightInk(int v)
        {
            switch(v){
                case 0xF3F5EE:return 0x14221E;
                case 0xFFFFFF:case 0xFCFDF9:case 0xFCFDF5:return 0x1E312A;
                case 0xF8F9F4:case 0xF3F6F0:case 0xE4EBE1:case 0xF1F4EE:return 0x253932;
                case 0xDDE5DA:case 0xDCE4DB:case 0xC0D5C7:case 0xD5E1D8:case 0xC0D7C5:return 0x496956;
                case 0xDDEFE2:case 0xE2EDE3:case 0xE5ECE1:case 0xE5EDE0:case 0xDFEDE2:case 0xECF1E9:return 0x314F40;
                case 0xFFF0D6:return 0x463932;
                case 0x66511E:case 0x804914:case 0x855019:case 0x97521C:case 0x985319:case 0xB37635:return 0xF3BD91;
                case 0x2F6251:case 0x306450:return 0x386F59;
                case 0x386C55:return 0x54966E;
                case 0x84968C:return 0x516458;
                case 0xE4EED4:case 0xF4D590:return v;
                case 0x246452:case 0x2F6651:case 0x30654F:case 0x326D58:case 0x39765D:case 0x6F9988:case 0x83A997:return 0x9ACBAD;
                default:return v<0x400000?0xE6F3E8:0xBED6C6;
            }
        }
        SolidColorBrush Brush(int v)
        {
            SolidColorBrush ink;
            if(!inks.TryGetValue(v,out ink))inks.Add(v,ink=new SolidColorBrush(C(nightPalette?NightInk(v):v)));
            return ink;
        }
        // 切换窗口画刷，不重新创建控件、试调或操作显示器。
        internal void SetNight(bool dark)
        {
            nightPalette=dark;
            foreach(var pair in inks)if(!pair.Value.IsFrozen)pair.Value.Color=C(dark?NightInk(pair.Key):pair.Key);
            foreach(int v in new[]{0x164634,0x204538,0x204C3C,0x246452,0x274A3D,0x295348,0x2B5144,0x2F6251,0x2F6651,0x30654F,0x326D58,0x335749,0x386C55,0x39765D,0x456357,0x4D685F,0x6F9988,0x83A997,0x84968C,0xC0D5C7,0xC0D7C5,0xD5E1D8,0xDCE4DB,0xDFEDE2,0xECF1E9,0xF3F6F0,0xF8F9F4,0xFCFDF9})
                Resources["FTLight"+v.ToString("X6")]=new SolidColorBrush(C(dark?NightInk(v):v));
            Resources[SystemColors.WindowBrushKey]=Brush(0xFCFDF9);
            Resources[SystemColors.WindowTextBrushKey]=Brush(0x23463D);
            Resources[SystemColors.HighlightBrushKey]=Brush(0x306450);
        }
        static void Label(FrameworkElement el,string title,string note=null)
        {
            AutomationProperties.SetName(el,title);el.ToolTip=note??title;
            ToolTipService.SetShowOnDisabled(el,true);
        }
        static T Insert<T>(Panel host,T child) where T:UIElement {host.Children.Add(child);return child;}
        TextBlock Text(string s,double pt=13,int col=0x24493E,bool heavy=false)
        {
            return new TextBlock{Text=s,FontSize=pt,TextWrapping=TextWrapping.Wrap,Foreground=Brush(col),
                FontWeight=heavy?FontWeights.SemiBold:FontWeights.Normal,VerticalAlignment=VerticalAlignment.Center};
        }
        Border Box(UIElement child,int fill=0xFFFFFF,double radius=14)
        {
            return new Border{Background=Brush(fill),CornerRadius=new CornerRadius(radius),Child=child};
        }
        static DockPanel Row(Panel parent,double top=0,double bottom=0)
        {
            return Insert(parent,new DockPanel{Margin=new Thickness(0,top,0,bottom)});
        }
        static T Right<T>(Panel host,T item) where T:UIElement {DockPanel.SetDock(item,Dock.Right);return Insert(host,item);}
        static T DockLeft<T>(Panel host,T item) where T:UIElement {DockPanel.SetDock(item,Dock.Left);return Insert(host,item);}
        static Visibility Visible(bool value){return value?Visibility.Visible:Visibility.Collapsed;}
        static void Set(Button button,string text,string tip=null)
        {
            button.Content=text;Label(button,text,tip);
        }
        Button Key(string id,string title,Action run,string style="Button",string note=null)
        {
            var b=new Button{Name=id,Style=S(style)};
            Set(b,title,note);b.Click+=delegate{if(b.IsEnabled)run();};return b;
        }
        static void Press(Button b,bool selected,string on,string off)
        {
            AutomationProperties.SetItemStatus(b, selected?on:off);
        }
        void Choose(Button b,bool selected)
        {
            b.Style=S(selected?"Chosen":"Choice");
            Press(b,selected,L("已选","Selected"),"");
        }
        UIElement Brand()
        {
            var mark=new Canvas{Width=35,Height=35};
            Insert(mark,Box(new Grid{Width=35,Height=35},0x306450,12));
            Insert(mark,new Path{Data=Geometry.Parse("M 8,20 A 10,10 0 1 1 27,20 L 23,20 A 6,6 0 1 0 12,20 Z"), Fill=Brush(0xF4D590)});
            Insert(mark,new Path{Data=Geometry.Parse("M 8,26 C 9,19 15,17 25,17 C 24,24 18,27 10,27 L 20,21 Z"),Fill=Brush(0xE4EED4)});
            return mark;
        }
        void Build()
        {
            Title=L("森时社区版 · 柔光实验","Forestime Light · Community Lab");
            Language=XmlLanguage.GetLanguage(en?"en-US":"zh-CN");
            var shell=new DockPanel{Margin=new Thickness(16,12,16,12)};
            Content=shell;
            var header=Row(shell,0,10);DockPanel.SetDock(header,Dock.Top);
            KeyboardNavigation.SetTabNavigation(header,KeyboardNavigationMode.Local);
            KeyboardNavigation.SetTabIndex(header,0);
            DockLeft(header,Brand());
            tray=Right(header,Key("HideToTray",L("收至托盘","To tray"),actions.HideToTray,"Quiet",
                L("收起面板，保留已确认的调光。关闭窗口则恢复并退出。","Hide the panel and keep confirmed settings. Closing restores displays and quits.")));
            changeLang=Right(header,Key("ChangeLanguage",L("EN","中文"),()=>actions.SetEnglish(!en),"Button",L("Switch to English","切换到简体中文")));
            changeLang.MinWidth=38;changeLang.Padding=new Thickness(6,3,6,3);
            var wordmark=Insert(header,new StackPanel{VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(10,0,0,0)});
            Insert(wordmark,Text(Title,17,0x1E4438,true));
            Insert(wordmark,Text(L("F O R E S T I M E    /    L I G H T","D I S P L A Y    S T U D I O"),9.4,0x517365,true));
            var foot=new StackPanel{Margin=new Thickness(0,8,0,0)};
            KeyboardNavigation.SetTabNavigation(foot,KeyboardNavigationMode.Local);
            KeyboardNavigation.SetTabIndex(foot,2);
            DockPanel.SetDock(foot,Dock.Bottom);Insert(shell,foot);
            viewport=Insert(shell,new ScrollViewer{VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,Focusable=false,CanContentScroll=false});
            var root=new StackPanel();viewport.Content=root;
            KeyboardNavigation.SetTabNavigation(viewport,KeyboardNavigationMode.Local);
            KeyboardNavigation.SetTabIndex(viewport,1);
            var display=Row(root,0,8);
            refresh=Right(display,Key("RefreshMonitors",L("刷新","Refresh"),actions.RefreshScreens,"Quiet",
                L("重新识别显示器。换屏后请重新核对。","Detect displays again and check their order.")));
            inspect=Right(display,Key("InspectOutput","",delegate{showingCheck=!showingCheck;ShowActions();},"Quiet"));
            inspect.Padding=new Thickness(7,2,7,2);
            monitor=Insert(display,new ComboBox{Name="Monitor",Style=S("Monitor"),MinHeight=35,FontSize=13,MaxDropDownHeight=210});
            Label(monitor,L("选择显示器","Select display"),L("分屏设置，切换屏幕会舍弃未试用的修改。","Each screen is independent. Changing the screen discards unsaved edits."));
            monitor.SelectionChanged+=delegate{
                if(!writing&&!Busy&&monitor.SelectedIndex>=0&&monitor.SelectedIndex<model.Screens.Length&&monitor.SelectedIndex!=model.Selected)
                    actions.Select(monitor.SelectedIndex);
            };

            var checklist=new StackPanel();
            inspection=Insert(root,Box(checklist,0xE5EDE0,12));inspection.Name="OutputReport";
            inspection.Padding=new Thickness(13,10,13,10);inspection.Margin=new Thickness(0,0,0,9);
            inspectTitle=Insert(checklist,Text("",13,0x224D3E,true));
            inspectDetails=Insert(checklist,Text("",12.5,0x35584A));
            inspectDetails.Margin=new Thickness(0,4,0,6);inspectDetails.Name="OutputSummary";
            inspectAdvice=Insert(checklist,Text("",12,0x66511E));
            windowDraft=Insert(checklist,Key("PrepareWindowDraft",L("预览远程窗口设置","Preview window settings"),delegate{
                if(Busy||Pick==null||model.Research)return;
                physical.IsChecked=false;beforeTest=null;compare=false;night=false;
                draft=new LightProfile{Mode=LightMode.Window,Percent=95,Kelvin=6500,Schedule=false};
                showingCheck=false;UpdateDraft();modes[1].Focus();
            },"Quiet",L("只改变面板草稿。保留当前生效值。","Edit only the panel draft. Leave all active adjustments untouched.")));
            windowDraft.HorizontalAlignment=HorizontalAlignment.Left;windowDraft.Margin=new Thickness(0,5,0,0);
            var view=Insert(root,new Grid{Margin=new Thickness(0,0,0,9)});
            var sample=picture=Insert(view,new LightIllustration{Height=142,Name="SampleImage"});
            // 预览高度只跟随滚动区外框。若按内宽计算，滚动条出现后会缩短预览，
            // 使原本溢出的内容又放得下，在临界高度来回切换。
            viewport.SizeChanged+=delegate(object sender,SizeChangedEventArgs e){
                if(e.WidthChanged)sample.Height=Math.Max(92,Math.Min(176,31+e.NewSize.Width*.233));
            };
            Label(picture,L("山水、文字与灰阶模拟图","Landscape, text and grey scale simulation"));
            previewTag=Text("",11.8,0x234639,true);
            var tag=Insert(view,Box(previewTag,0xFCFDF5,8));
            tag.HorizontalAlignment=HorizontalAlignment.Left;tag.VerticalAlignment=VerticalAlignment.Top;
            tag.Padding=new Thickness(9,5,9,5);tag.Margin=new Thickness(10,9,0,0);
            original=Insert(view,Key("Compare","",()=>Compare(!compare),"Quiet"));
            original.FontSize=12;original.HorizontalAlignment=HorizontalAlignment.Right;original.VerticalAlignment=VerticalAlignment.Top;
            original.Margin=new Thickness(0,7,8,0);original.Background=Brush(0xFCFDF5);original.MinHeight=28;
            editor=Insert(root,new StackPanel());

            var methods=new UniformGrid{Rows=1,Columns=3};
            var strip=Insert(editor,Box(methods,0xE4EBE1,12));strip.Padding=new Thickness(3);
            modes=new Button[3];
            modes[0]=Insert(methods,Key("ModeScreen",L("整屏柔光","Screen"),()=>SetMode(LightMode.Screen)));
            modes[1]=Insert(methods,Key("ModeWindow",L("指定窗口","One window"),()=>SetMode(LightMode.Window)));
            modes[2]=Insert(methods,Key("ModeGamma",L("Gamma 试验","Gamma lab"),()=>SetMode(LightMode.Gamma)));
            modeHint=Insert(editor,Text("",12,0x50695D));modeHint.Name="ModeHint";modeHint.Margin=new Thickness(5,6,4,7);
            var alternative=new StackPanel();
            unavailableCard=Insert(editor,Box(alternative));unavailableCard.Name="GammaUnavailable";
            unavailableCard.Margin=new Thickness(0,9,0,3);unavailableCard.Padding=new Thickness(16,14,16,14);
            Insert(alternative,Text(L("此屏无法使用 Gamma","Gamma unavailable on this display"),14,0x855019,true));
            gammaReason=Insert(alternative,Text("",12.5,0x35584A));gammaReason.Name="GammaReason";
            gammaReason.Margin=new Thickness(0,4,0,6);
            Insert(alternative,Text(L("遮罩可调 40–100%。远程连接时，在主控端选「指定窗口」。",
                "Shades support 40–100%. For remote sessions, select One window on the computer in front of you."),12,0x50695D));
            var options=Insert(alternative,new UniformGrid{Rows=1,Columns=2,Margin=new Thickness(-2,10,-2,0)});
            Insert(options,Key("UseScreenShade",L("改用整屏柔光","Screen shade"),()=>SetMode(LightMode.Screen),"Button"));
            Insert(options,Key("UseWindowShade",L("改用指定窗口","One window"),()=>SetMode(LightMode.Window),"Button"));
            var promise=L("我在这台实体屏前，已退出远控及其他调色软件。","I am at this display. Remote access and other tint tools are off.");
            var checkText=Text(promise,12.5,0x855019,true);
            physical=Insert(editor,new CheckBox{Name="GammaPhysical",HorizontalAlignment=HorizontalAlignment.Stretch,
                Content=checkText,HorizontalContentAlignment=HorizontalAlignment.Stretch,
                VerticalContentAlignment=VerticalAlignment.Center,Margin=new Thickness(6,1,0,10)});
            Label(physical,promise);physical.Click+=delegate{
                var verifier=actions as IGammaRecheck;
                if(First&&!GammaBlocked&&physical.IsChecked==true&&model.GammaRemembered&&verifier!=null){
                    var screen=Pick;
                    // 只读核对通过会从已保存的参数重建草稿，保留刚刚做出的本屏确认。
                    if(verifier.Recheck(true)&&Pick==screen&&Gamma&&model.GammaUnlocked)
                        physical.IsChecked=true;
                }
                ShowActions();
            };

            var controls=new StackPanel();
            var card=adjustCard=Insert(editor,Box(controls));card.Padding=new Thickness(16,10,16,11);
            card.BorderBrush=Brush(0xDDE5DA);card.BorderThickness=new Thickness(1);
            var top=Row(controls,0,4);
            schedule=Right(top,new CheckBox{Name="Schedule",Content=L("日夜定时","Day & night"),Style=S("Switch"),FontSize=12.5});
            Label(schedule,L("日夜定时","Day and night schedule"),L("时段按本机时间切换，试调并保留后才生效。","Follow local time after a confirmed trial."));
            schedule.Click+=delegate{
                if(writing||!schedule.IsEnabled)return;
                draft.Schedule=schedule.IsChecked==true;
                night=NightNow();compare=false;UpdateDraft();
            };
            caption=Insert(top,Text("",14,0x24473D,true));
            times=Insert(controls,new StackPanel{Margin=new Thickness(0,0,0,5)});
            var tabs=new UniformGrid{Rows=1,Columns=2};
            var field=Insert(times,Box(tabs,0xF1F4EE,9));field.Padding=new Thickness(2);
            day=Insert(tabs,Key("DayProfile","",delegate{night=false;compare=false;UpdateDraft();}));
            evening=Insert(tabs,Key("NightProfile","",delegate{night=true;compare=false;UpdateDraft();}));
            var timeFields=Insert(times,new UniformGrid{Rows=1,Columns=2,Margin=new Thickness(0,4,0,0)});
            dayTime=Time(timeFields,"DayStart",L("白天开始","Day starts"));
            nightTime=Time(timeFields,"NightStart",L("夜间开始","Night starts"));
            dayHint=Insert(times,Text("",11.8,0x4B695C));dayHint.Margin=new Thickness(1,5,1,0);

            intensity=Rail(controls,true,out valueP);
            warmth=Rail(controls,false,out valueK);
            var set=Insert(controls,new UniformGrid{Rows=1,Columns=3,Margin=new Thickness(-2,7,-2,0)});
            presets=new Button[3];
            for(int i=0;i<3;i++)
            {
                int j=i;
                presets[i]=Insert(set,Key("Preset"+i,"",()=>PickProfile(j),"Preset"));
            }
            var extra=Row(root,6,2);
            drawing=DockLeft(extra,Key("Research","",actions.ToggleResearch,"Button"));
            drawing.HorizontalAlignment=HorizontalAlignment.Left;
            var note=Insert(extra,Text(L("撤下全部调光，暂停时段切换。","Restore all displays and pause schedules."),11.8,0x526B60));
            note.Margin=new Thickness(10,0,3,0);
            var hint=new StackPanel();
            signal=Insert(foot,Box(hint,0xE2EDE3,11));signal.Padding=new Thickness(12,7,12,8);
            trial=Insert(hint,Text("",14,0x274E40,true));trial.Name="CountDown";
            live=Insert(hint,Text("",12,0x345A49,true));live.Name="OutputState";
            status=Insert(hint,Text("",12,0x355D4D));status.Name="Status";
            AutomationProperties.SetLiveSetting(status,AutomationLiveSetting.Polite);
            var bar=Row(foot,7,1);
            test=Right(bar,Key("BeginTrial","",StartTrial,"Primary"));
            restore=Right(bar,Key("Restore",L("恢复此屏","Restore"),actions.Restore));
            restore.MinHeight=38;restore.Margin=new Thickness(1,0,3,0);restore.Padding=new Thickness(8,5,8,5);
            keep=DockLeft(bar,Key("Keep",L("保留","Keep"),actions.Keep,"Primary"));keep.MinWidth=106;
            restoreAll=Insert(bar,Key("RestoreAll",L("全部恢复","Restore all"),actions.RestoreAll,"Quiet",
                L("立即停止本工具的所有调节。","Stop this tool’s adjustments on every display.")));
            restoreAll.HorizontalAlignment=HorizontalAlignment.Left;restoreAll.MinHeight=38;
            emergency=Insert(foot,Text("",11.5,0x526B5D));emergency.Margin=new Thickness(4,4,0,0);
            emergency.HorizontalAlignment=HorizontalAlignment.Center;emergency.TextAlignment=TextAlignment.Center;
            emergency.Name="HotkeyHint";
        }
        TextBox Time(Panel parent,string id,string text)
        {
            var g=Insert(parent,new DockPanel{Margin=new Thickness(2,0,2,0)});
            var box=Right(g,new TextBox{Name=id,Style=S("Field"),MaxLength=5,Width=65,TextAlignment=TextAlignment.Center});
            Label(box,text,L("24 小时制，时刻写作 07:30。","Use a 24-hour time such as 07:30."));
            Insert(g,Text(text,12));
            box.TextChanged+=delegate{
                if(writing)return;
                ReadTimeFields();
                ShowActions();
            };
            box.LostKeyboardFocus+=delegate{
                if(writing)return;
                int at;
                if(ParseTime(box.Text,out at))box.Text=AsTime(at);
            };
            return box;
        }
        static bool ParseTime(string input,out int at)
        {
            DateTime time;
            bool ok=DateTime.TryParseExact((input??"").Trim().Replace('：',':'),new[]{"H:mm","HH:mm"},CultureInfo.InvariantCulture,DateTimeStyles.None,out time);
            at=ok?time.Hour*60+time.Minute:0;return ok;
        }
        bool ReadTimeFields()
        {
            int a,b;
            if(!ParseTime(dayTime.Text,out a)||!ParseTime(nightTime.Text,out b)||a==b)return false;
            draft.DayStart=a;draft.NightStart=b;return true;
        }
        bool NightNow()
        {
            var now=DateTime.Now;
            int minute=now.Hour*60+now.Minute;
            return draft.DayStart<draft.NightStart
                ? minute<draft.DayStart||minute>=draft.NightStart
                : minute>=draft.NightStart&&minute<draft.DayStart;
        }
        Slider Rail(Panel host,bool light,out TextBlock val)
        {
            var row=Row(host,light?0:4);
            var title=light?L("亮度","Brightness"):L("色温","Color temperature");
            val=Right(row,Text("",14,0x2A5D4A,true));
            val.Name=light?"BrightnessValue":"TemperatureValue";
            var icon=DockLeft(row,new Path{Stroke=Brush(light?0x418165:0xB37635),StrokeThickness=1.35,
                StrokeStartLineCap=PenLineCap.Round,StrokeEndLineCap=PenLineCap.Round,Width=18,Height=18,
                Data=Geometry.Parse(light?"M 9,5 A4,4 0 1 1 8.99,5 Z M9,1 L9,2.8 M9,15.2L9,17 M1,9 L2.8,9 M15.2,9 L17,9 M3.3,3.3 L4.5,4.5 M13.5,13.5 L14.7,14.7 M3.3,14.7L4.5,13.5 M13.5,4.5L14.7,3.3":"M6.8,10.1 L6.8,4 A2.2,2.2 0 0 1 11.2,4 L11.2,10.1 A3.8,3.8 0 1 1 6.8,10.1 Z M9,7.1 L9,13.4 M13.5,4.5 L16,4.5 M13.5,7.5 L15,7.5")});
            icon.Margin=new Thickness(0,0,5,0);
            Insert(row,Text(title,13.5,0x274D3F,true));
            var rail=Insert(host,new Slider{
                Name=light?"Brightness":"Temperature",Style=S("Adjust"),Minimum=light?40:3000,Maximum=light?100:6500,
                TickFrequency=light?1:50,SmallChange=light?1:50,LargeChange=light?5:250,
                Background=light?(Brush)new LinearGradientBrush(C(0x38614E),C(0xE4ECDA),0)
                    :new LinearGradientBrush(new GradientStopCollection{new GradientStop(C(0xE9A665),0),
                        new GradientStop(C(0xF5D69B),.34),new GradientStop(C(0xEAE8DD),.64),new GradientStop(C(0xA4C9DA),1)},0)});
            Label(rail,title,light?L("向右更亮，方向键每次 1%。","Brighter on the right. Arrow keys change 1% at a time.")
                :L("向左偏暖，向右回到中性。方向键每次 50 K。","Warmer on the left, neutral on the right. Arrow keys change 50 K."));
            rail.ValueChanged+=delegate{
                if(writing||GammaBlocked)return;
                int v=(int)Math.Round(rail.Value);
                if(light){
                    if(!Scheduled)draft.Percent=v;
                    else if(night)draft.NightPercent=v;
                    else draft.DayPercent=v;
                }else{
                    if(!Scheduled)draft.Kelvin=v;
                    else if(night)draft.NightKelvin=v;
                    else draft.DayKelvin=v;
                }
                compare=false;PaintSample();ShowActions();
            };
            return rail;
        }
        void SetMode(LightMode mode)
        {
            if(Busy||draft.Mode==mode)return;
            physical.IsChecked=false;
            // 初次校准时保留遮罩草稿，切回时不会把原有夜间时段冲掉。
            if(First && beforeTest!=null){draft=beforeTest;beforeTest=null;}
            draft.Mode=mode;
            if(First){
                beforeTest=draft.Copy();
                draft.Percent=95;draft.Kelvin=6500;draft.Schedule=false;
            }
            compare=false; UpdateDraft();
        }
        int PresetP(int i){return First?new[]{95,98,100}[i]:new[]{95,85,65}[i];}
        int PresetK(int i){return First?new[]{6500,6350,6200}[i]:new[]{6500,5100,3800}[i];}
        void PickProfile(int index)
        {
            if(GammaBlocked)return;
            intensity.Value=PresetP(index);
            warmth.Value=PresetK(index);
            Compare(false);
        }
        void Compare(bool showOriginal)
        {
            compare=showOriginal;
            PaintSample();
        }
        void PaintSample()
        {
            int p=Percent,k=Kelvin;
            valueP.Text=p+"%";valueK.Text=k+" K";
            AutomationProperties.SetItemStatus(intensity,valueP.Text);
            AutomationProperties.SetItemStatus(warmth,valueK.Text);
            var suffix=Scheduled?(night?L(" · 夜间"," · Night"):L(" · 白天"," · Day")):"";
            previewTag.Text=GammaBlocked?L("原始色样","Original sample"):compare?L("原始色样","Original sample"):L("模拟预览","Simulation")+suffix;
            Set(original,compare?L("返回预览","Edited"):L("对比原图","Original"),
                L("切换示意图，屏幕本身不会随之调整。","Compare the sample only. Your display stays unchanged."));
            picture.SetSample(compare||GammaBlocked?100:p,compare||GammaBlocked?6500:k,en,Gamma);
            for(int i=0;i<presets.Length;i++)
            {
                bool selected=p==PresetP(i)&&k==PresetK(i);
                presets[i].Style=S(selected?"Picked":"Preset");
                Press(presets[i],selected,L("已选","Selected"),"");
            }
            ShowPeriods();
        }
        void ShowPeriods()
        {
            Set(day,L("白天","Day")+"   "+draft.DayPercent+"% · "+draft.DayKelvin+" K",
                L("编辑白天的亮度和色温","Edit daytime brightness and color temperature"));
            Set(evening,L("夜间","Night")+"   "+draft.NightPercent+"% · "+draft.NightKelvin+" K",
                L("编辑夜间的亮度和色温","Edit nighttime brightness and color temperature"));
            day.FontSize=evening.FontSize=11.8;
            Choose(day,!night);Choose(evening,night);
        }
        void UpdateDraft()
        {
            writing=true;
            try{
                for(int i=0;i<modes.Length;i++)Choose(modes[i],(int)draft.Mode==i);
                if(!Gamma)
                {
                    physical.Visibility=Visibility.Collapsed;
                    modeHint.Text=draft.Mode==LightMode.Screen?
                        L("远程兼容 · 在主控端调节眼前的屏幕。截图或共享可能包含遮罩。","Remote mode · Use on the viewing PC. Captures may include the tint."):
                        L("远程兼容 · 点试用后，3 秒内切到本机的目标窗口。仅前台窗口生效。","Remote mode · Switch to a local window within 3 seconds. Only its foreground client area is dimmed.");
                }
                modeHint.Foreground=Gamma?Brush(0x855019):Brush(0x50695D);
                schedule.IsChecked=Scheduled;schedule.IsEnabled=!First;
                times.Visibility=Visible(Scheduled);
                intensity.Minimum=First?95:40;warmth.Minimum=First?6200:3000;
                intensity.Value=Percent;warmth.Value=Kelvin;
                for(int i=0;i<3;i++){
                    string[] names=First?new[]{L("微暗","Subtle"),L("柔和","Soft"),L("微暖","Warm")}:
                        new[]{L("日常","Daily"),L("阅读","Read"),L("夜间","Evening")};
                    var sample=new StackPanel();
                    var label=Insert(sample,Text(names[i],12.5,0x264C40,true));label.HorizontalAlignment=HorizontalAlignment.Center;
                    string levels=PresetP(i)+"% · "+PresetK(i)+" K";
                    var value=Insert(sample,Text(levels,10.6,0x526D60));value.HorizontalAlignment=HorizontalAlignment.Center;
                    presets[i].Content=sample;
                    Label(presets[i],names[i]+"  "+levels);
                }
                PaintSample();ShowActions();
            }finally{writing=false;}
        }
        void StartTrial()
        {
            if(!test.IsEnabled||Busy||!model.CanApply||Pick==null)return;
            if(Scheduled&&!ReadTimeFields()){ShowActions();return;}
            bool confirmed=Gamma&&physical.IsChecked==true;
            physical.IsChecked=false;
            compare=false;PaintSample();
            actions.Preview(draft.Copy(),confirmed);
        }
        void ShowActions()
        {
            bool unavailable=GammaBlocked;
            caption.Text=First&&model.GammaRemembered?L("等待核对","Recheck"):First?L("首次试调","First trial"):Scheduled?L("分时调光","Schedule"):L("手动调光","Manual");
            adjustCard.Visibility=Visible(!unavailable);adjustCard.IsEnabled=!unavailable;
            unavailableCard.Visibility=Visible(unavailable);
            modeHint.Visibility=original.Visibility=Visible(!unavailable);
            physical.Visibility=Visible(Gamma&&!unavailable);
            if(unavailable){
                physical.IsChecked=false;
                gammaReason.Text=Pick!=null&&!String.IsNullOrWhiteSpace(Pick.Reason)?Pick.Reason:
                    L("无法唯一确认当前显示器。","This display could not be uniquely identified.");
            }else if(Gamma){
                modeHint.Text=!First?L("本屏已解锁 40–100% · 3000–6500 K。修改后请重新试用。","Unlocked · 40–100%, 3000–6500 K. Preview any changes."):
                    model.GammaRemembered?L("已记住本屏。勾选后仅核对曲线，匹配即可选 40–100%。",
                        "Check the box to verify this display and unlock 40–100%. Nothing is applied automatically."):
                    L("先试 95–100% · 6200–6500 K，保留后可调 40–100% 并启用定时。",
                        "First trial · 95–100%, 6200–6500 K. Keep to unlock 40–100% and scheduling.");
            }
            bool validTime=!Scheduled||ReadTimeFields();
            bool idle=Pick!=null&&!Busy;
            bool neutral=Scheduled?draft.DayPercent==100&&draft.NightPercent==100&&draft.DayKelvin==6500&&draft.NightKelvin==6500
                :Percent==100&&Kelvin==6500;
            bool safe=Pick!=null&&Pick.GammaAllowed&&model.IdentityVerified&&physical.IsChecked==true;
            bool running=model.Testing||model.Active;
            bool blocked=Gamma&&!safe;
            bool progress=model.Testing||model.Picking;
            string interval="";
            if(Scheduled)
            {
                interval=NightNow()?L("夜间","Night"):L("白天","Day");
                dayHint.Text=validTime?
                    L("本机当前时段为"+interval+"，试用会应用这一时段的设置。","The trial uses local "+interval.ToLowerInvariant()+" settings now."):
                    L("请填两个不同的时刻，使用 24 小时制，如 07:30。","Use distinct 24-hour times, for example 07:30.");
                dayHint.Foreground=validTime?Brush(0x4B695C):Brush(0x985319);
            }
            string text=model.Status;
            if(!model.Warning&&!model.Research&&model.HotkeyReady&&!progress&&Pick!=null)
            {
                if(unavailable)text=L("已停用 Gamma 控件。切换模式只改变草稿。","Gamma disabled. Switching modes only edits the draft.");
                else if(!validTime)text=dayHint.Text;
                else if(neutral)text=L("已选中性原色。要停用调光，请点恢复。","Neutral values. Select Restore to stop dimming.");
                else if(blocked&&!model.Active)text=Pick.GammaAllowed&&model.IdentityVerified?
                    L("请退出其他调色软件，确认只调节身边的实体屏。","Close other tint tools and confirm you are at the physical display."):
                    L("请改用整屏柔光或指定窗口。","Choose Screen or One window instead.");
            }
            string badge="";
            if(progress)badge=model.Picking?
                L("请切换至目标窗口   ","Switch to the target window   ")+model.SecondsLeft+L(" 秒"," s"):
                L("还剩 ","")+model.SecondsLeft+L(" 秒，未保留将恢复"," s left · reverts unless kept")+"    "+Values(model.CurrentPercent,model.CurrentKelvin);
            trial.Text=badge;trial.Visibility=Visible(progress);
            live.Visibility=Visible(!progress&&running);
            live.Text=running?L("此屏生效中   ","Active on this display   ")+Values(model.CurrentPercent,model.CurrentKelvin):"";
            bool attention=model.Warning||!validTime||!model.HotkeyReady;
            signal.Background=Brush(attention?0xFFF0D6:progress?0xDDEFE2:0xE5ECE1);
            status.Foreground=Brush(attention?0x804914:0x34594A);
            status.Text=text??"";status.Visibility=Visible(!String.IsNullOrWhiteSpace(text));
            status.ToolTip=text;
            emergency.Text=(model.HotkeyReady?L("紧急恢复","Emergency reset"):L("紧急键不可用","Hotkey unavailable"))+"    Ctrl + Alt + Shift + F10";
            emergency.Foreground=Brush(model.HotkeyReady?0x496555:0x97521C);
            editor.IsEnabled=idle&&!model.Research;monitor.IsEnabled=idle;
            Set(refresh,model.ActiveCount>0?L("复位刷新","Reset & scan"):L("刷新","Refresh"),
                L("刷新会恢复所有屏幕，清除本次的校准状态。","Refresh restores all displays and clears session verification."));
            refresh.IsEnabled=tray.IsEnabled=changeLang.IsEnabled=!Busy;
            inspect.IsEnabled=!Busy;
            Set(inspect,showingCheck?L("收起","Close"):L("自检","Check"),
                L("读取本次屏幕识别结果，不切换显示方式、不读写曲线。","Inspect the last scan. No mode switches or ramp access."));
            inspection.Visibility=Visible(showingCheck&&!Busy);
            if(showingCheck&&!Busy){
                inspectTitle.Text=Pick==null?L("未选定屏幕","No display selected"):
                    L("只读自检  ·  屏幕 ","Read-only  ·  Display ")+(model.Selected+1)+" / "+model.Screens.Length+
                    "   ·   "+Pick.Bounds.Width+" × "+Pick.Bounds.Height;
                string activeMode=model.ActiveMode==LightMode.Screen?L("整屏遮罩","Display shade"):
                    model.ActiveMode==LightMode.Window?L("指定窗口","Window"):
                    model.ActiveMode==LightMode.Gamma?"Gamma":L("未调光","Off");
                string availability=Pick==null?L("请刷新显示器。","Refresh to check displays."):
                    !model.IdentityVerified?L("屏幕身份不唯一或不稳定，禁用 Gamma。","Display identity is uncertain. Gamma is blocked."):
                    !Pick.GammaAllowed?L("Gamma 不可用。","Gamma unavailable. "):
                    L("通过初筛，仍需在实体屏前核对。","Initial checks passed. Physical confirmation is still required.");
                if(Pick!=null&&!Pick.GammaAllowed&&!String.IsNullOrEmpty(Pick.Reason))availability+=" "+Pick.Reason;
                inspectDetails.Text=L("此屏  ","Current  ")+activeMode+"   ·   "+(model.Research?L("绘图锁已开启","Proofing locked"):L("绘图锁关闭","Proofing off"))+
                    "   ·   "+(model.HotkeyReady?L("恢复键可用","Hotkey ready"):L("恢复键不可用","Hotkey unavailable"))+"\n"+availability;
                inspectAdvice.Text=L("远程连接时请在眼前电脑选择窗口。远端不能判断本机亮度。换屏或拔线后重新核对，刷新会先恢复全部屏幕。",
                    "Use One window on the local computer. This tool cannot see the other end. Recheck after reconnecting. Refresh stops all adjustments.");
                windowDraft.IsEnabled=idle&&!model.Research;
            }
            drawing.IsEnabled=!Busy;
            Set(drawing,model.Research?L("退出绘图模式","Exit color work"):L("科研绘图模式","Color work"),
                L("暂停全部输出和定时。退出后需重新试用。","Suspend all dimming and scheduling. Trial again to resume."));
            drawing.Style=S(model.Research?"Chosen":"Button");
            keep.Visibility=Visible(model.Testing);
            test.Visibility=Visible(!progress);
            test.IsEnabled=idle&&validTime&&!blocked&&!neutral&&model.CanApply&&model.HotkeyReady&&!model.Research;
            Set(test,unavailable?L("不可试用","Unavailable"):draft.Mode==LightMode.Window?L("选窗口试用","Pick window"):L("试用 10 秒","Try for 10 s"),
                L("只试用当前屏。未确认时自动撤下，原有调节也会停止。","Trial this display only. Timeout removes dimming, including any prior adjustment."));
            restore.IsEnabled=running||progress;
            Set(restore,progress?L("取消并恢复","Revert"):L("恢复此屏","Restore"));
            restoreAll.IsEnabled=model.ActiveCount>0||progress;
            var count=model.ActiveCount>1||!running&&model.ActiveCount>0?" · "+model.ActiveCount:"";
            Set(restoreAll,L("全部恢复","Restore all")+count);
        }
        internal void Render(LightView view)
        {
            bool lostCalibration=model!=null&&model.GammaUnlocked&&!view.GammaUnlocked&&draft.Mode==LightMode.Gamma;
            model=view;
            bool rebuild=editor==null||en!=view.English;
            bool load=version!=view.DraftVersion||draft==null||lostCalibration;
            string a=dayTime==null?"":dayTime.Text,b=nightTime==null?"":nightTime.Text;
            en=view.English;
            writing=true;
            try{
                if(rebuild) Build();
                var screens=view.Screens.Select((s,i)=>(i+1)+"  ·  "+s.Name+(s.Primary?L("   主屏","   Primary"):"")).ToArray();
                if(screens.Length==0)screens=new[]{L("暂无可用显示器","No display available")};
                string labels=String.Join("\n",screens);
                if(load||rebuild||lastTarget!=labels){monitor.ItemsSource=screens;lastTarget=labels;}
                int selected=Pick==null?0:view.Selected;
                if(monitor.SelectedIndex!=selected)monitor.SelectedIndex=selected;
                monitor.ToolTip=screens[selected];
                if(load)
                {
                    draft=view.Profile.Copy();version=view.DraftVersion;beforeTest=null;
                    if(First){
                        draft.Schedule=false;
                        draft.Percent=Math.Max(95,draft.Percent);
                        draft.Kelvin=Math.Max(6200,draft.Kelvin);
                    }
                    physical.IsChecked=false;night=NightNow();compare=false;
                }
                if(rebuild||load){
                    dayTime.Text=load?AsTime(draft.DayStart):a;
                    nightTime.Text=load?AsTime(draft.NightStart):b;
                }
            }finally{writing=false;}
            if(rebuild||load)UpdateDraft();
            else ShowActions();
        }
    }
}
