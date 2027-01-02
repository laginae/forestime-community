// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using Forestime;

static partial class JournalOffscreenTests
{
    static void WalkControls(Application app, string output)
    {
        var state=new SavedState { SoundEnabled=false, HideDiaryPrompt=true, AutoBreak=true, DraftTaskName="整理图表" };
        state.Notebook.Enabled=true;
        var work=(WorkStatistics)Activator.CreateInstance(typeof(WorkStatistics),internals,null,
            new object[]{ state.Work,TimeZoneInfo.Local,new Func<long>(()=>-1) },null);
        var sample=new TimerEngine(work,state.Notebook);
        DateTime noon=DateTime.Today.AddDays(-1).AddHours(12).ToUniversalTime();
        sample.StartCountdown(1500000,"起身走动",noon,"昨日的工作");
        sample.Tick(noon.AddMinutes(25));
        string yesterday=noon.ToLocalTime().ToString("yyyy-MM-dd",System.Globalization.CultureInfo.InvariantCulture);
        WithController(app,Path.Combine(output,"walk-main"),state,delegate(DesktopController d,Window main,StateStore store)
        {
            var shown=new List<Window>();QuietPresenter(d,shown);
            var timer=Field<TimerEngine>(d,"engine");
            Func<object> live=()=>Field<object>(d,"walk");
            Action<string> browser=m=>Call(d,"ReceiveWalk",live(),m);
            var voices=E<ComboBox>(main,"ChimePicker");
            Check(voices.Items.Count==3 && voices.SelectedIndex==0,"new reminder timbre and legacy option");
            voices.SelectedIndex=2;Check(store.Load().ChimeStyle==2&&!store.Load().SoundEnabled,"selection does not unmute timer");
            voices.SelectedIndex=1;Render(main,Path.Combine(output,"柔和提示音.png"));
            Check(Field<System.Media.SoundPlayer>(d,"chime").IsLoadCompleted,"embedded piano wave loaded without playback");
            Page(main,"ForestNav");
            main.Width=main.MinWidth;main.Height=main.MinHeight;
            Render(main,Path.Combine(output,"林间漫步入口.png"));
            var journal=Journal(main);
            var entrance=E<Button>(journal,"EnterForestWalk");
            Check(entrance.ActualWidth>68 && entrance.TranslatePoint(new Point(entrance.ActualWidth,0),journal).X<
                E<TextBlock>(journal,"ForestDate").TranslatePoint(new Point(),journal).X,"walk entry fits minimum forest width");
            Check(!Directory.Exists(Path.Combine(store.DirectoryPath,"walk-engine")) && live()==null,"flat forest does not load WebView2");
            Click(entrance);
            var scene=shown.Last();
            Check(scene.Name=="ForestWalk" && !scene.IsVisible && scene.ShowActivated && live()!=null,"manual walk uses a separate offscreen tool");
            Click(entrance);Check(scene==shown.Last(),"one walk session per desktop");
            browser("ready");browser("rendered");
            Check(Field<bool>(live(),"Ready") && Field<bool>(live(),"Rendered"),"bridge handshake");
            browser("screen");
            Check(scene.WindowStyle==WindowStyle.None && scene.WindowState==WindowState.Maximized && !scene.IsVisible,"explicit immersive full screen");
            browser("screen");
            Check(scene.WindowStyle==WindowStyle.SingleBorderWindow && scene.WindowState==WindowState.Normal &&
                scene.ResizeMode==ResizeMode.CanResize && !scene.IsVisible,"full screen returns to resizable window");
            browser("scene|1|3|1|1");browser("sound|1|44");
            var persisted=store.Load();
            Check(persisted.GroveSeason==1 && persisted.GroveLight==3 && persisted.ReduceMotion && persisted.WalkQuality==1 &&
                persisted.WalkSound && persisted.WalkVolume==45,"walk and desktop preferences saved");
            Check(E<ComboBox>(journal,"GroveSeason").SelectedIndex==1 && E<ComboBox>(journal,"GroveLight").SelectedIndex==3,"2D season and daylight update");
            browser("scene|999|2|0|1");browser("sound|0|101");browser("day|1|2026-14-65");browser("task|1|-1");
            Check(live()!=null && store.Load().GroveSeason==1 && store.Load().WalkVolume==45,"invalid commands ignored");
            browser("traveler|1|2|3|1|1"); browser("sound|1|42|4|22|0|33|40|23|18");
            persisted=store.Load();
            Check(persisted.Hair==1&&persisted.Skin==2&&persisted.Outfit==3&&persisted.WalkFirstPerson&&persisted.GoldenTrail,"avatar persisted");
            Check(persisted.WalkSound && persisted.WalkVolume==43 && persisted.SoundPreset==4 && persisted.SoundMixes[4][1]==0,"six layer adjustment");
            browser("traveler|4|0|0|0|0"); browser("sound|0|45|1|22|111|33|40|23|18");
            persisted=store.Load();
            Check(persisted.Hair==1&&persisted.SoundPreset==4&&persisted.WalkSound,"reject invalid settings atomically");
            browser("day|99|"+yesterday);
            Check(live()!=null && Field<int>(live(),"Revision")==2,"stale card request triggers fresh atlas");
            browser("day|2|"+yesterday);
            Check(live()==null && E<RadioButton>(main,"CalendarNav").IsChecked==true &&
                E<TextBlock>(journal,"DayHeading").Text.StartsWith(noon.ToLocalTime().ToString("M月d日")),"date link selects exact day");
            Page(main,"ForestNav");Click(entrance);browser("ready");browser("task|1|0");
            Check(live()==null && E<RadioButton>(main,"NotesNav").IsChecked==true &&
                E<TextBox>(main,"NoteResult").Text=="" && Field<TaskEntry>(d,"editedNote").Id==state.Notebook.Latest.Id,"task link navigates to precise record");
            Page(main,"TimerNav");
            Click(E<Button>(main,"StartButton"));DateTime focusDue=timer.DeadlineUtc;
            Page(main,"ForestNav");Click(entrance);browser("ready");browser("pause");browser("extend");
            Check(timer.State==RunState.Running && !timer.IsBreak && timer.DeadlineUtc==focusDue,"rest controls cannot alter focus timer");
            browser("exit");Check(live()==null && timer.DeadlineUtc==focusDue,"manual exit does not stop timer");
            Page(main,"TimerNav");Click(E<Button>(main,"BreakButton"));
            var overlay=Field<Window>(d,"breakOverlay");Layout(overlay);
            Check(overlay!=null && live()==null && E<Button>(main,"BreakWalk").Visibility==Visibility.Visible,"normal rest still uses center card");
            var enter=In<Button>(overlay).Single(b=>b.Name=="OverlayWalk");
            Check(enter.ActualWidth>20,"walk shortcut reachable");
            Render(overlay,Path.Combine(output,"普通休息漫步入口.png"));
            Click(enter);
            Check(Field<Window>(d,"breakOverlay")==null && live()!=null && Field<bool>(live(),"InBreak"),"entering forest replaces overlay");
            browser("ready");browser("rendered");
            var breakDue=timer.DeadlineUtc;
            browser("extend");
            Check(timer.DeadlineUtc==breakDue.AddMinutes(5) && timer.HasInterruptedWork,"extend preserves suspended work");
            browser("pause");
            Check(timer.State==RunState.Paused && Field<Window>(d,"breakOverlay")==null && Field<Window>(d,"breakPauseBar")==null && live()!=null,"pause without duplicate windows");
            browser("pause");
            Check(timer.State==RunState.Running && live()!=null && Field<Window>(d,"breakOverlay")==null,"resume without duplicate overlay");
            browser("plain");Check(live()==null && timer.IsBreak && Field<Window>(d,"breakOverlay")!=null,"switch back to ordinary rest");
            Click(E<Button>(main,"BreakWalk"));
            Call(d,"StartNextFocus");
            Check(live()==null && !timer.IsBreak && timer.State==RunState.Running && timer.Remaining(DateTime.UtcNow)>1400000,
                "continue original task closes linked walk and restores remaining time");
            Click(E<Button>(main,"BreakOptionsButton"));
            var options=shown.Last();Layout(options);
            var selector=In<ComboBox>(options).Single(c=>c.Name=="OptionWalkMode");
            Check(selector.Items.Count==7 && selector.SelectedIndex==0,"normal default plus six modes");
            selector.SelectedIndex=4;
            Check(store.Load().BreakWalkMode==4 && E<TextBlock>(main,"BreakSummaryText").Text.Contains("木屋炉边"),"fireside rest setting persists");
            selector.SelectedIndex=5;
            Check(store.Load().BreakWalkMode==5 && E<TextBlock>(main,"BreakSummaryText").Text.Contains("木屋窗边"),"window rest setting persists");
            Render(options,Path.Combine(output,"木屋休息设置.png"));
            selector.SelectedIndex=2;
            Check(store.Load().BreakWalkMode==2 && E<TextBlock>(main,"BreakSummaryText").Text.Contains("自动漫步"),"rest default persists");
            Render(options,Path.Combine(output,"漫步休息设置.png"));options.Close();
            Click(E<Button>(main,"BreakButton"));
            Check(live()!=null && !shown.Last().ShowActivated && Field<string>(live(),"Mode")=="auto" && Field<Window>(d,"breakOverlay")==null,"automatic walk avoids activation");
            browser("ready");browser("rendered");DateTime before=timer.DeadlineUtc;
            shown.Last().Close();
            Check(live()==null && timer.DeadlineUtc==before && Field<Window>(d,"breakOverlay")!=null,"title bar close continues normal rest");
            Click(E<Button>(main,"BreakWalk"));browser("ready");browser("fatal");Layout(shown.Last());
            Check(Field<bool>(live(),"Failed") && timer.DeadlineUtc==before && Field<Window>(d,"breakOverlay")!=null &&
                In<TextBlock>(shown.Last()).Any(t=>t.Name=="WalkStatus" && t.Text.Contains("WebGL")),"unavailable graphics leave a usable rest");
            Click(ActionButton(shown.Last(),"返回森时"));Click(E<Button>(main,"BreakWalk"));
            Check(timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)),"rest expires");
            Call(d,"Complete");
            Check(live()==null && store.Load().PendingReminder && Field<Window>(d,"reminder")!=null,"expiry closes walk and opens regular reminder");
            Click(ActionButton(shown.Last(),"再休息 5 分钟"));
            Check(live()!=null && timer.DurationMs==300000 && timer.HasInterruptedWork,"another break inherits the walk preference");
            Click(E<Button>(main,"ResetButton"));Check(live()==null && !timer.IsActive,"reset closes active break walk");
            Check(!Directory.Exists(Path.Combine(store.DirectoryPath,"walk-view")) && !main.IsVisible && shown.All(w=>!w.IsVisible),"desktop controls tested entirely offscreen");
        });
        foreach(int option in new[]{4,5,6})
        {
            WithController(app,Path.Combine(output,"cabin-rest-"+option),new SavedState{BreakWalkMode=option,ShortBreakWalk=true,SoundEnabled=false},
                delegate(DesktopController d,Window main,StateStore store)
            {
                var shown=new List<Window>();QuietPresenter(d,shown);
                Call(d,"StartBreak",1);
                var live=Field<object>(d,"walk");
                var timer=Field<TimerEngine>(d,"engine");
                Check(live!=null && Field<string>(live,"Mode")== (option==4?"fire":option==5?"window":"flight") && !shown.Last().ShowActivated,"start in selected seat without earned trees");
                var deadline=timer.DeadlineUtc;
                Call(d,"ReceiveWalk",live,"exit");
                Check(Field<object>(d,"walk")==null && timer.IsActive && timer.DeadlineUtc==deadline && store.Load().Work.Trees.Count==0,"leaving the cabin preserves rest and earned tree count");
            });
        }
        WithController(app,Path.Combine(output,"short-quiet"),new SavedState{BreakWalkMode=2,SoundEnabled=false},
            delegate(DesktopController d,Window main,StateStore store){
                var shown=new List<Window>();QuietPresenter(d,shown);
                Call(d,"StartBreak",1);var timer=Field<TimerEngine>(d,"engine");
                Check(Field<object>(d,"walk")==null&&timer.IsBreak&&timer.IsActive,"one minute rest stays 2D by default");
                var deadline=timer.DeadlineUtc;
                Click(E<Button>(main,"BreakWalk"));
                var session=Field<object>(d,"walk");
                Check(session!=null&&deadline==timer.DeadlineUtc,"manual entry remains available in short breaks");
                Call(d,"ReceiveWalk",session,"plain");
                Check(Field<object>(d,"walk")==null&&timer.IsActive&&timer.DeadlineUtc==deadline,"plain returns without consuming time");
            });
        WithController(app,Path.Combine(output,"walk-only"),new SavedState{BreakWalkMode=3,ShortBreakWalk=true,SoundEnabled=false,DisableCenterBreak=true},
            delegate(DesktopController d,Window main,StateStore store)
        {
            var shown=new List<Window>();QuietPresenter(d,shown);
            Call(d,"StartBreak",1);
            var live=Field<object>(d,"walk");
            Check(live!=null && Field<string>(live,"Mode")=="sit","new break starts seated without prior focus");
            Call(d,"ReceiveWalk",live,"exit");
            Check(Field<object>(d,"walk")==null && Field<Window>(d,"breakOverlay")==null && Field<TimerEngine>(d,"engine").IsActive,
                "exit respects background rest option");
            Click(E<Button>(main,"BreakWalk"));Call(d,"ResetPersonalHistory",true);
            Check(Field<object>(d,"walk")==null,"history reset closes stale cards");
        });
    }
}
