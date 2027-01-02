// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Forestime;

// 不调用 Show()，不抢桌面焦点，不注入键鼠事件。只用生成的数据和独立的浏览器目录。
static class WalkRuntimeCheck
{
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };
    static int completed;
    static string error;
    static object Fixture(int n, int season, int light, string mode)
    {
        var days = new List<object>();
        DateTime day = new DateTime(2026,12,12);
        for (int i=0; i<n; i+=4)
        {
            var rows = Enumerable.Range(i,Math.Min(4,n-i)).Select(j=>new[]{j,3-j%4,3-j%4}).ToArray();
            days.Add(new { date = day.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture), trees = rows });
            day = day.AddDays(-1);
        }
        return new {
            kind = "atlas", today = "2026-12-12", revision = 1, total = n, mode = mode,
            season = season, light = light, soft = false, sound = mode=="flight", level = 0, quality = 0, preset=5,
            names = WorkStatistics.SpeciesNames, categories = WorkStatistics.CategoryNames, days = days
        };
    }
    static void Post(IDisposable surface, object payload)
    {
        surface.GetType().GetMethod("Post").Invoke(surface,new object[]{Json.Serialize(payload)});
    }
    static async Task Screenshot(IDisposable surface, string file)
    {
        var core = surface.GetType().GetField("browser",BindingFlags.NonPublic|BindingFlags.Instance).GetValue(surface);
        var capture = core.GetType().GetMethod("CapturePreviewAsync");
        var png = Enum.Parse(capture.GetParameters()[0].ParameterType,"Png");
        using (var stream = File.Create(file))
            await (Task)capture.Invoke(core,new object[]{png,stream});
        using (var fileStream=File.OpenRead(file))
        {
            var frame=BitmapFrame.Create(fileStream);
            if(frame.PixelWidth<640 || frame.PixelHeight<400) throw new Exception("WebView2 output has the wrong size.");
            var line=new byte[frame.PixelWidth*4];
            int values=0;
            for(int k=1;k<=5;k++)
            {
                frame.CopyPixels(new Int32Rect(0,frame.PixelHeight*k/6,frame.PixelWidth,1),line,line.Length,0);
                values=Math.Max(values,line.Distinct().Count());
            }
            if(values<28)throw new Exception("Blank WebView2 image.");
            Console.WriteLine("Capture {0}x{1}, row color levels {2}", frame.PixelWidth,frame.PixelHeight,values);
        }
    }
    static async Task One(Grid root, string directory, int n, int season, int light, string mode)
    {
        string profile=Path.Combine(directory,"isolated");
        var create=typeof(SavedState).Assembly.GetType("Forestime.WalkRuntime").GetMethod("Create",BindingFlags.Static|BindingFlags.NonPublic);
        var drawn=new TaskCompletionSource<bool>();
        var data=Fixture(n,season,light,mode);
        var ambient=new TaskCompletionSource<bool>();
        IDisposable surface=null;
        Action<string> answer=delegate(string s)
        {
            Console.WriteLine("WebView2 / {0} / {1}",mode,s);
            if(s=="ready"){
                surface.GetType().GetMethod("Silence").Invoke(surface,new object[]{true});
                Post(surface,data);
                Post(surface,new{kind="clock", timer="休息中", time="05:00", rest=true, paused=false, progress=.48 });
            }
            if(s=="rendered") drawn.TrySetResult(true);
            if(s=="sound-loaded"||s=="sound-unavailable")ambient.TrySetResult(s=="sound-loaded");
            if(s=="fatal") drawn.TrySetException(new Exception("WebGL2 init failed"));
        };
        Action<string> failed=s=>drawn.TrySetException(new Exception(s));
        surface=(IDisposable)create.Invoke(null,new object[]{root,profile,answer,failed});
        try
        {
            root.Measure(new Size(1180,728)); root.Arrange(new Rect(0,0,1180,728)); root.UpdateLayout();
            await (Task)surface.GetType().GetMethod("Start").Invoke(surface,new object[]{profile});
            await drawn.Task;
            if(mode=="flight"){
                if(await Task.WhenAny(ambient.Task,Task.Delay(15000))!=ambient.Task || !await ambient.Task)
                    throw new Exception("The embedded soundscape did not decode offline");
                await Task.Delay(4200);
            }else await Task.Delay(1100);
            await Screenshot(surface, Path.Combine(directory,mode+".png"));
            Post(surface,new { kind="sleep", hidden=true });
            await Task.Delay(150);
            Post(surface,new { kind="sleep", hidden=false });
            Post(surface,new { kind="dispose" });
            await Task.Delay(100);
        }
        finally { surface.Dispose(); }
        if(root.Children.Count!=0) throw new Exception("View retained after close");
        completed++;
    }
    const BindingFlags Members=BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic;
    static T Field<T>(object obj,string name){return (T)obj.GetType().GetField(name,Members).GetValue(obj);}
    static void Invoke(object obj,string name,params object[] args){obj.GetType().GetMethod(name,Members).Invoke(obj,args);}

    static async Task Desktop(Application app, Grid root, string directory)
    {
        string profile=Path.Combine(directory,"desktop");
        using(var lease=InstanceLease.TryAcquire(profile))
        {
            var store=new StateStore(profile);
            var settings=new SavedState { SoundEnabled=false, HideDiaryPrompt=true, BreakWalkMode=2, GroveSeason=1, GroveLight=2 };
            settings.Notebook.Enabled=true;
            var stats=(WorkStatistics)Activator.CreateInstance(typeof(WorkStatistics),Members,null,
                new object[]{ settings.Work,TimeZoneInfo.Local,new Func<long>(()=>-1) },null);
            var sample=new TimerEngine(stats,settings.Notebook);
            for(int i=0;i<8;i++)
            {
                var goal=new ScheduledPlan{Title="用例 "+i,Category=i%4,Estimate=80,Priority=i==0};
                goal.Schedule(DateTime.Today,DateTime.Today.AddDays(i));
                if(i%4==1)goal.Completed=DateTime.Today.ToString("yyyy-MM-dd");
                settings.Planner.Put(goal);
            }
            for(int i=0;i<64;i++)
            {
                DateTime start=DateTime.Today.AddDays(-16+i/4).AddHours(8+i%4).ToUniversalTime();
                stats.SelectCategory(3-i%4);
                sample.StartCountdown(1500000,"活动一下",start,"示例工作 "+i);
                sample.Tick(start.AddMinutes(25));
                if(i<8&&i%2==0)settings.Notebook.Latest.PlannerId=settings.Planner.Items.Values.ElementAt(i).Id;
            }
            if(stats.TreeCount!=64 || !store.Save(settings))throw new Exception("Missing test data");
            using(var d=new DesktopController(app,store,lease,Path.Combine(profile,"logs"),s=>Path.Combine(directory,s)))
            {
                var presenter=new Action<Window,bool>((w,q)=>{if(w.IsVisible)throw new Exception("Window was shown");});
                d.GetType().GetProperty("PresentTool",Members).SetValue(d,presenter,null);
                var timer=Field<TimerEngine>(d,"engine");
                timer.StartCountdown(1500000,"休息一下",DateTime.UtcNow,"离屏计时");
                Invoke(d,"BreakAction");
                var session=Field<object>(d,"walk");
                var view=Field<Window>(session,"View");
                var host=Field<Grid>(session,"Root");
                if(view.IsVisible || !timer.IsBreak || !timer.HasInterruptedWork)throw new Exception("Unexpected desktop state");
                view.Content=null;
                root.Children.Add(host);root.Measure(new Size(1180,728));root.Arrange(new Rect(0,0,1180,728));root.UpdateLayout();
                Invoke(d,"StartWalk",session);
                var due=timer.DeadlineUtc;
                var limit=DateTime.UtcNow.AddSeconds(36);
                while(!Field<bool>(session,"Rendered") && !Field<bool>(session,"Failed") && DateTime.UtcNow<limit)await Task.Delay(100);
                if(!Field<bool>(session,"Rendered") || !Field<bool>(session,"Ready")) throw new Exception("Desktop and WebView2 did not exchange an atlas");
                if(Field<int>(session,"Revision")!=1||timer.DeadlineUtc!=due)throw new Exception("Desktop changed timer or refreshed stale data on open");
                var surface=Field<IDisposable>(session,"Surface");
                var core=Field<object>(surface,"browser");
                var profileInfo=core.GetType().GetProperty("Profile").GetValue(core,null);
                if(!(bool)profileInfo.GetType().GetProperty("IsInPrivateModeEnabled").GetValue(profileInfo,null))throw new Exception("Profile is not private");
                if((string)core.GetType().GetProperty("Source").GetValue(core,null)!="https://community.forestime.invalid/index.html")throw new Exception("Unexpected resource origin");
                view.WindowState=WindowState.Minimized;Invoke(d,"WalkVisibility",session);
                if(!(bool)core.GetType().GetProperty("IsMuted").GetValue(core,null))throw new Exception("Minimized walk is not muted");
                await Task.Delay(300);
                view.WindowState=WindowState.Normal;Invoke(d,"WalkVisibility",session);
                if((bool)core.GetType().GetProperty("IsMuted").GetValue(core,null))throw new Exception("Mute not restored");
                Invoke(d,"ReceiveWalk",session,"pause");
                if(timer.State!=RunState.Paused)throw new Exception("Pause did not reach native timer");
                Invoke(d,"ReceiveWalk",session,"extend");
                Invoke(d,"ReceiveWalk",session,"pause");
                if(timer.State!=RunState.Running||timer.DeadlineUtc<due.AddSeconds(299))throw new Exception("Extend and resume failed");
                await Task.Delay(1200);
                await Screenshot(surface,Path.Combine(directory,"desktop.png"));
                Invoke(d,"ReceiveWalk",session,"photo");
                for(int i=0; i<65 && Field<bool>(session,"Capturing");i++)await Task.Delay(100);
                if(!Directory.GetFiles(directory,"*留影*.png").Any(file=>new FileInfo(file).Length>4096))throw new Exception("Walk photo export failed");
                Post(surface,new{kind="future-entry"});
                for(int i=0;i<100 && Field<int>(session,"FutureVersion")==0;i++)await Task.Delay(100);
                if(Field<int>(session,"FutureVersion")==0 || Field<string[]>(session,"FutureSlots").Length!=8)throw new Exception("Future grove handshake missing");
                await Task.Delay(1100);
                await Screenshot(surface,Path.Combine(directory,"future.png"));
                // Exercise the actual WebView2 buttons inside this isolated hidden window.
                Func<string, Task<string>> js=code=>(Task<string>)core.GetType().GetMethod("ExecuteScriptAsync",new[]{typeof(string)}).Invoke(core,new object[]{code});
                if(await js("document.querySelectorAll('.fgGo').length")!="2")throw new Exception("Missing ways to enter the connected grove");
                await js("document.querySelector('.fgGo').click()");
                string landing="false";
                for(int j=0;j<60 && landing!="true";j++){
                    await Task.Delay(160);
                    landing=await js("(()=>{const p=window.__watercraft?.park;return !!(p?.garden.here && p.garden.model.plots.length===8 && p.canStand(p.x,p.z)&&!p.flight.active)})()");
                }
                if(landing!="true")throw new Exception("The desktop did not receive a populated walkable garden");
                var minimal=await js("JSON.stringify(window.__watercraft.park.garden.model)");
                if(minimal.Contains("用例")||minimal.Contains("title")||minimal.Contains("start")||minimal.Contains("TaskId"))throw new Exception("Outdoor plot packet included private task fields");
                await Task.Delay(850);await Screenshot(surface,Path.Combine(directory,"island.png"));
                Console.WriteLine("PASS: desktop garden entry, ground support and masked plan packet.");
                if(!timer.IsBreak||!timer.HasInterruptedWork||store.Load().Work.Trees.Count!=64)throw new Exception("Preview changed history or interrupted work");
                Console.WriteLine("PASS: real WebView2 future grove handshake, eight preview plots, 64 actual trees.");
                if(!timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)))throw new Exception("Break did not expire");
                Invoke(d,"Complete");
                if(Field<object>(d,"walk")!=null || host.Children.OfType<FrameworkElement>().Any(el=>el.GetType().Name=="WebView2") ||
                    Field<Window>(d,"reminder")==null || !timer.HasInterruptedWork || store.Load().Work.Trees.Count!=64)
                    throw new Exception("Expiry did not detach walk, retain focus or show original reminder");
                root.Children.Remove(host);
                Console.WriteLine("PASS: WPF session, private profile, 64 time-earned trees, real clock, hidden mute, extend, expiry and normal reminder.");
            }
        }
    }
    [STAThread] static int Main(string[] args)
    {
        try
        {
            var app=new Application { ShutdownMode=ShutdownMode.OnExplicitShutdown };
            var config=new HwndSourceParameters("森时 · 离屏渲染检查"){ WindowStyle=Int32.MinValue };
            config.SetPosition(-30000,-30000);config.SetSize(1180,728);
            using(var source=new HwndSource(config))
            {
                var root=new Grid();
                source.RootVisual=root;
                var frame=new DispatcherFrame();
                Dispatcher.CurrentDispatcher.BeginInvoke(new Action(async delegate
                {
                    try
                    {
                        await One(root,args[0],1000,1,2,"free");
                        await One(root,args[0],0,4,4,"sit");
                        await One(root,args[0],10000,3,1,"auto");
                        await One(root,args[0],0,4,4,"fire");
                        await One(root,args[0],78,1,1,"window");
                        await One(root,args[0],700,1,2,"flight");
                        await Desktop(app,root,args[0]);
                    }
                    catch(Exception e){error=e.ToString();}
                    finally{frame.Continue=false;}
                }));
                var timeout=new DispatcherTimer{Interval=TimeSpan.FromSeconds(140)};
                timeout.Tick+=delegate {error="Timeout while creating or rendering an offscreen view.";frame.Continue=false;};
                timeout.Start();Dispatcher.PushFrame(frame);timeout.Stop();
                if(error!=null || completed!=6)throw new Exception(error??"Incomplete runs");
            }
            Console.WriteLine("PASS: 6 hidden WebView2 scenes, 0 / 78 / 700 / 1000 / 10000 trees, both cabin seats, offline rendering and release.");
            return 0;
        }
        catch(Exception ex){Console.Error.WriteLine(ex);return 1;}
    }
}
