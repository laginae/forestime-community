// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Media;
using System.Windows.Controls;
using System.Windows.Threading;
using System.Windows.Media.Imaging;
using Forestime;

class DesktopChecks
{
    const BindingFlags Private=BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic;
    static int tests;
    static void Assert(bool test,string label){if(!test)throw new Exception(label);tests++;}
    static object Get(object o,string field){return o.GetType().GetField(field,Private).GetValue(o);}
    static object Call(object o,string name,params object[] args){return o.GetType().GetMethod(name,Private).Invoke(o,args);}
    static IEnumerable<T> Children<T>(DependencyObject e) where T:DependencyObject {
        if(e is T)yield return (T)e;
        foreach(var child in LogicalTreeHelper.GetChildren(e).OfType<DependencyObject>())
            foreach(T a in Children<T>(child))yield return a;
    }
    static T Find<T>(FrameworkElement root,string id) where T:FrameworkElement{
        T v=root.FindName(id) as T??Children<T>(root).FirstOrDefault(x=>x.Name==id);
        Assert(v!=null,id+" not found");return v;
    }
    static void Click(Window owner,string name){
        var b=Find<Button>(owner,name);Assert(b.IsEnabled,name+" disabled");
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent,b));
    }
    static void Photo(Window window,string file){
        var root=(FrameworkElement)window.Content;
        var size=new Size(window.Width,window.Height);
        root.Measure(size);root.Arrange(new Rect(size));root.UpdateLayout();
        root.Dispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(()=>{}));root.UpdateLayout();
        var bmp=new RenderTargetBitmap((int)size.Width,(int)size.Height,96,96,PixelFormats.Pbgra32);
        bmp.Render(root);var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(bmp));
        using(var f=File.Create(file+".png"))png.Save(f);
    }
    static void Clock()
    {
        var t=new DateTime(2026,12,31,23,27,0,DateTimeKind.Utc);
        var records=new WorkRecords();var notes=new TaskNotebook{Enabled=true};
        var stats=(WorkStatistics)Activator.CreateInstance(typeof(WorkStatistics),Private,null,new object[]{records,TimeZoneInfo.Utc,new Func<long>(()=>-1L)},null);
        var timer=new TimerEngine(stats,notes);
        timer.StartCountdown(1500000,"rest",t,"Design");
        Assert(timer.Tick(t.AddMinutes(25)),"first focus");
        timer.StartStopwatch(t.AddMinutes(27),"Design");timer.Pause(t.AddMinutes(29));
        timer.Resume(t.AddMinutes(31));
        Assert((bool)Call(timer,"FinishOpenFocus",t.AddMinutes(35)),"finish extended");
        Assert(timer.Elapsed(t.AddMinutes(40))==360000,"6m + pause");
        Assert(notes.Latest.WorkTicks==TimeSpan.FromMinutes(6).Ticks,"working time "+notes.Latest.WorkTicks);
        Assert(stats.TotalTicks==TimeSpan.FromMinutes(31).Ticks&&stats.TreeCount==1,"time and trees");
        Assert(!(bool)Call(timer,"FinishOpenFocus",t.AddMinutes(36)),"duplicate finish");
    }
    static void Run(Application app,string root,bool en){
        Directory.CreateDirectory(root);string path=Path.Combine(root,"data");
        var state=new SavedState{SoundEnabled=false,HideDiaryPrompt=true,AutoBreak=true,DisableAutoStartBreak=true,LongBreakInterval=3,ThemeIndex=en?2:0};
        state.Notebook.Enabled=true;state.Notebook.DraftPlan="Inspect figure";
        using(var lease=InstanceLease.TryAcquire(path)){
          var store=new StateStore(path);Assert(store.Save(state),"save fixture");
          if(en)File.WriteAllText(Path.Combine(path,"interface-language.txt"),"en");
          using(var ui=new DesktopController(app,store,lease,Path.Combine(path,"logs"),f=>Path.Combine(path,f))){
            var main=(Window)Get(ui,"window");var tools=new List<Window>();
            ui.GetType().GetProperty("PresentTool",Private).SetValue(ui,(Action<Window,bool>)((w,quiet)=>tools.Add(w)),null);
            var timer=(TimerEngine)Get(ui,"engine");var options=(SavedState)Get(ui,"settings");
            ((DispatcherTimer)Get(ui,"ticker")).Stop();
            main.Width=680;main.Height=450;Photo(main,root+"/timer");
            main.Width=1060;main.Height=830;Photo(main,root+"/timer-large");
            Click(main,"FindFeatures");var finder=tools.Last();Photo(finder,root+"/settings");
            var search=Find<TextBox>(finder,"FeatureSearch");
            Func<string,string,string,bool> detail=(item,zh,us)=>Children<TextBlock>(Find<Button>(finder,"Find"+item)).Any(x=>x.Text!=null&&x.Text.Contains(en?us:zh));
            Assert(detail("Eyes","间隔","Interval")&&detail("World","穿越异境","Portals")&&detail("Light","色温","warmth"),"descriptions keyed by action");
            Click(finder,"Section3");Assert(detail("Labs","实验功能","Experimental workouts"),"experiments appear in Training");
            Click(finder,"Section2");Assert(detail("Labs","实验功能","Experimental workouts"),"experiments appear in Sound and display");
            Click(finder,"Section1");Assert(Find<Button>(finder,"FindBreak").IsEnabled,"filter");
            search.Text="25";Click(finder,"FindFocus25");
            Assert(!timer.IsActive,"protect existing draft");
            tools.Last().Close();
            Click(main,"DeskAudio");var sound=tools.Last();
            Assert(Find<ComboBox>(sound,"AmbientPreset").Items.Count==5,"presets");
            Find<Slider>(sound,"AmbientLevel").Value=37;
            Assert(options.DeskAudioVolume==37,"volume");
            Photo(sound,root+"/sound");sound.Close();
            Call(ui,"ShowWelcome");var welcome=tools.Last();Click(welcome,"TourNext");Photo(welcome,root+"/guide");
            Click(welcome,"TourSkip");
            var now=DateTime.UtcNow;
            options.FocusCycleCount=2;options.FocusCycleUpdatedUtcTicks=now.AddMinutes(-28).Ticks;
            bool exists;var project=options.EnsureProjectBook().CreateProject("Test",2,0,out exists);
            Call(ui,"StartWorkSession",TimerMode.Countdown,1500000d,"Take a break",now.AddMinutes(-26),new NextWorkDraft{Name="Design",Plan="Inspect figure",Category=2,ProjectChoice=ProjectChoice.ForProject(project.Id,true)});
            Assert(timer.Tick(now),"done");
            var earlier=options.Notebook.Latest;
            options.NextWork=new NextWorkDraft{Name="Next task",Category=1,Duration="00:45:00"};
            Call(ui,"Complete");var end=tools.Last();
            Photo(end,root+"/choices");
            Assert(options.FocusCycleCount==3&&options.IsLongBreakDue,"long break due");
            var first=Find<TextBox>(end,"ReturnStep");first.Text="Fix labels";
            Click(end,"ContinueOpenFocus");
            var active=options.Notebook.Active;
            Assert(timer.IsWorking&&timer.Mode==TimerMode.Stopwatch&&timer.Elapsed(DateTime.UtcNow)<15000,"manual start");
            Assert(active!=null&&active.PreviousRoundId==earlier.Id&&active.RoundKey==earlier.RoundKey,"continuation");
            Assert(active.Title==earlier.Title&&active.StartCategory==2,"name and category");
            Assert(project.Id==options.EnsureProjectBook().ProjectIdForSession(timer.WorkSessionId),"project");
            Assert(options.NextWork!=null&&options.NextWork.Name=="Next task","retained next");
            Assert((string)Call(ui,"ReturnStep")=="Fix labels","step preserved");
            var sid=timer.WorkSessionId;Click(end,"ContinueOpenFocus");
            Assert(sid==timer.WorkSessionId,"ignore duplicated click");
            Assert(Find<Button>(main,"FinishStopwatchNote").Visibility==Visibility.Collapsed,"single finish command");
            Assert(Find<Button>(main,"FinishCountdown").Visibility==Visibility.Visible,"extension finish visible");
            var saved=store.Load();
            Assert(saved.OpenFocusSession==sid&&saved.PendingLongBreak&&saved.OpenFocusLongBreak,"save extension and preserve long break");
            Assert(saved.ReturnStep=="Fix labels"&&saved.ReturnStepOwner==earlier.Id,"saved return step");
            Photo(main,root+"/focus");Click(main,"FinishCountdown");
            Assert(timer.State==RunState.Completed&&options.IsLongBreakDue&&options.FocusCycleCount==3,"cycle count");
            Click(tools.Last(),"FinishRestNow");Assert(timer.IsBreak&&timer.IsLongBreak,"long break starts");
            Call(ui,"Reset");
            var count=tools.Count;Click(main,"DeskQuiet");Assert(options.MeetingUntil>DateTime.UtcNow.Ticks,"quiet start");
            timer.StartCountdown(60000,"A",DateTime.UtcNow.AddMinutes(-2),"Task");
            Assert(timer.Tick(DateTime.UtcNow),"quiet timer done");Call(ui,"Complete");
            Assert(tools.Count==count&&options.PendingReminder,"no popup");
            Click(main,"DeskQuiet");Assert(tools.Count==count+1&&options.MeetingUntil==0,"one notification");
            Call(ui,"Acknowledge");
            Call(ui,"Reset");
            options.Notebook.Enabled=false;options.Notebook.DraftPlan="";options.NextWork=null;
            now=DateTime.UtcNow;
            Call(ui,"StartWorkSession",TimerMode.Countdown,60000d,"Rest",now.AddMinutes(-2),
              new NextWorkDraft{Name="Anonymous",Category=1,ProjectChoice=ProjectChoice.ForProject(project.Id,true)});
            Assert(timer.Tick(now),"no-note timer completes");Call(ui,"Complete");
            Click(tools.Last(),"ContinueOpenFocus");
            Assert(timer.IsWorking&&timer.Mode==TimerMode.Stopwatch&&timer.TaskName=="Anonymous","no-note carry");
            Assert(options.EnsureProjectBook().ProjectIdForSession(timer.WorkSessionId)==project.Id,"no-note project");
            Call(ui,"EndCurrentFocus");Call(ui,"Acknowledge");
            // FocusAtmosphere Bug #3 fixes, CoachHost Bug #1/#2 fixes, Paper-Plane custom date & Yearbook English export
            options.ForestAudioDuringFocus=true;
            Call(ui,"ToggleAmbience");
            Assert(options.ForestAudioDuringFocus,"ToggleAmbience preserves ForestAudioDuringFocus preference");
            ui.GetType().GetField("deskIdleSince",Private).SetValue(ui,DateTime.UtcNow.AddSeconds(-30));
            Call(ui,"DisposeSound");
            Assert((DateTime)Get(ui,"deskIdleSince")==DateTime.MinValue,"DisposeSound resets deskIdleSince");

            var shelfType=typeof(DesktopController).Assembly.GetType("Forestime.YearShelf");
            var shelf=Activator.CreateInstance(shelfType,true);
            var todayDate=DateTime.Today;
            string futureDay=todayDate.AddDays(14).ToString("yyyy-MM-dd");
            foreach(var bad in new[]{futureDay+"|",futureDay+"|   ","2028-02-31|invalid"}){
                bool blocked=false;
                try{shelfType.GetMethod("LetterAction",Private).Invoke(shelf,new object[]{"write","new",bad,todayDate});}
                catch(TargetInvocationException ex){blocked=ex.InnerException is ArgumentException;}
                Assert(blocked,"empty letter or invalid day rejected");
            }
            string noteMsg=(string)shelfType.GetMethod("LetterAction",Private).Invoke(shelf,new object[]{"write","new",futureDay+"|Hello future self",todayDate});
            Assert(noteMsg.Contains(futureDay),"custom delivery date accepted");
            string dueDay=todayDate.AddDays(-1).ToString("yyyy-MM-dd");
            var letters=(System.Collections.IList)shelfType.GetField("letters",Private).GetValue(shelf);
            Assert(letters.Count==1,"letter saved");
            var letterObj=letters[0];
            letterObj.GetType().GetField("due").SetValue(letterObj,dueDay);
            shelfType.GetMethod("Write",Private).Invoke(shelf,new object[]{path});
            Assert((int)Call(ui,"CountReadyPaperPlanes",todayDate)==1,"ready paper plane counted");
            Call(ui,"RefreshPaperPlaneNotice");
            Assert(Find<Button>(main,"PaperPlaneNotice").Visibility==Visibility.Visible,"letter badge");
            Call(ui,"OpenPaperPlaneInbox");
            var inbox=tools.Last();
            var when=Find<ComboBox>(inbox,"PaperDelivery");
            when.SelectedIndex=4;
            var date=Find<TextBox>(inbox,"PaperDay");
            var body=Find<TextBox>(inbox,"PaperText");
            date.Text=futureDay;body.Text="  ";
            Click(inbox,"PaperSend");
            Assert((int)Call(ui,"CountReadyPaperPlanes",todayDate.AddDays(14))==1,"empty letter cannot be sent");
            body.Text="Take a walk";
            Click(inbox,"PaperSend");
            Assert(body.Text=="" && (int)Call(ui,"CountReadyPaperPlanes",todayDate.AddDays(13))==1 &&
                   (int)Call(ui,"CountReadyPaperPlanes",todayDate.AddDays(14))==2,"custom day in desktop inbox");
            ui.GetType().GetField("paperPlaneCheckedDay",Private).SetValue(ui,todayDate.AddDays(-1));
            Call(ui,"RefreshPaperPlaneNotice");
            Assert((DateTime)Get(ui,"paperPlaneCheckedDay")==todayDate,"midnight receipt refresh");
            Photo(inbox,Path.Combine(root,"letters"));
            inbox.Close();

            var coachHost=(CoachHost)Get(ui,"coachHost");
            coachHost.GetType().GetProperty("TrainingEnabled",Private).SetValue(coachHost,true,null);
            options.EnsureProjectBook().Flags.CoachEnabled=true;
            long extendedMs=0;
            coachHost.GetType().GetField("ExtendBreak",Private).SetValue(coachHost,(Func<int,bool>)(extra=>{extendedMs+=extra;return true;}));
            coachHost.BeginRestSession(60000);
            coachHost.ActiveSurface=BreakSurface.Coach;
            coachHost.BuildCoachBootMessage(options,60000,60000,false);
            object resp=null;
            BreakSurface? swSurf; bool pChg, fFall;
            long remMs=60000;
            int playId=(int)coachHost.GetType().GetProperty("CurrentPlayId",Private).GetValue(coachHost,null);
            coachHost.TryHandleCommand("coach|start|"+coachHost.RestSession+"|seated-chest-open|1|0|0||"+playId+"|1",options,remMs,false,out resp,out swSurf,out pChg,out fFall);
            Assert(coachHost.Clock.State==CoachPlaybackState.Play,"coach play started");
            playId=(int)coachHost.GetType().GetProperty("CurrentPlayId",Private).GetValue(coachHost,null);
            // Simulate reaching last 4000 source ms (~2500 real ms at 160% speed) with only 2000ms remaining -> ProtectFinish must extend and keep State==Play!
            long clipMs=coachHost.Clock.ClipDurationMs;
            long frameAt=clipMs-4000;
            long realPlayed=coachHost.Clock.RealDurationBetween(0,frameAt);
            long realLeft=coachHost.Clock.RealDurationBetween(frameAt,clipMs);
            coachHost.Clock.SyncFromHost(realLeft+200,false,false,realPlayed);
            long tailRem=Math.Max(500,realLeft-300);
            coachHost.TryHandleCommand("coach|finish|"+coachHost.RestSession+"|"+frameAt+"|"+playId+"|2",options,tailRem,false,out resp,out swSurf,out pChg,out fFall);
            Assert(extendedMs>0&&coachHost.Clock.State==CoachPlaybackState.Play,"ProtectFinish extends break and preserves Play state");
            var clockMsg=coachHost.BuildClockMessage("rest",true,false,"2027-01-01","00:04",0.1,tailRem+extendedMs,60000+extendedMs,false);
            Assert(!(bool)clockMsg.GetType().GetProperty("shortened").GetValue(clockMsg,null),"ProtectFinish does not emit shortened=true");
            coachHost.EndRestSession();

            Assert(!main.IsVisible&&tools.All(w=>!w.IsVisible),"offscreen");
          }
        }
    }
    [STAThread]static int Main(string[] args){
        try{
            Clock();
            var app=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
            foreach(bool english in new[]{false,true})Run(app,Path.Combine(args[0],english?"en":"zh"),english);
            Console.WriteLine("PASS "+tests+" focus / shortcuts / quiet mode assertions");return 0;
        }catch(Exception e){Console.Error.WriteLine(e);return 1;}
    }
}
