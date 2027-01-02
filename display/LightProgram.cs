// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Threading;
using System.Windows;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Threading;
using System.Runtime.InteropServices;
using System.Reflection;
using System.Diagnostics;
using Microsoft.Win32;
using Forms=System.Windows.Forms;
using Drawing=System.Drawing;

[assembly: AssemblyTitle("森时社区版 · 柔光实验 · Forestime Light · Community Lab")]
[assembly: AssemblyDescription("本地屏幕柔光、日夜计划和绘图保护")]
[assembly: AssemblyProduct("Forestime Light · Community Lab")]
[assembly: AssemblyCompany("Forestime Community")]
[assembly: AssemblyCopyright("Copyright © Forestime Community contributors")]
[assembly: AssemblyVersion("2.0.1.0")]
[assembly: AssemblyFileVersion("2.0.1.0")]
[assembly: AssemblyInformationalVersion("2.0.1")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]

namespace Forestime.Light
{
    // 同一交互会话只保留一个调光中心。森时与独立 EXE 共用显示状态，但不共享任何工作资料。
    internal static class LightProgram
    {
        internal const string Prefix=@"Local\Forestime.Community.Light.Desktop.";
        internal static readonly string ShowName=Prefix+"Show", StopName=Prefix+"Restore";
        static bool Signal(string name)
        {
            try{using(var wait=EventWaitHandle.OpenExisting(name)){return wait.Set();}}
            catch(WaitHandleCannotBeOpenedException){return false;}
            catch(UnauthorizedAccessException){return false;}
        }

        [STAThread]
        static int Main(string[] args)
        {
            // 守护模式不得进入交互路径，包括无效参数或管道断开。
            if(args.Length>0 && args[0]=="--gamma-worker"){
                try{return Gamma.RunWorker(args)?Environment.ExitCode:2;}catch{return 3;}
            }
            if(args.Length==1 && args[0]=="--restore")return Signal(StopName)?0:1;
            if(args.Length>1 || (args.Length==1 && args[0]!="--en" && args[0]!="--zh"))return 2;
            try{
                bool owned;
                using(var gate=new Mutex(true,Prefix+"One",out owned)){
                    if(!owned){
                        for(int i=0;i<12;i++){if(Signal(ShowName))return 0;Thread.Sleep(75);}
                        return 1;
                    }
                    using(var show=new EventWaitHandle(false,EventResetMode.AutoReset,ShowName))
                    using(var restore=new EventWaitHandle(false,EventResetMode.AutoReset,StopName))
                    using(var dark=new EventWaitHandle(false,EventResetMode.AutoReset,Prefix+"DarkPanel"))
                    using(var day=new EventWaitHandle(false,EventResetMode.AutoReset,Prefix+"DayPanel"))
                    using(var english=new EventWaitHandle(false,EventResetMode.AutoReset,Prefix+"English"))
                    using(var chinese=new EventWaitHandle(false,EventResetMode.AutoReset,Prefix+"Chinese"))
                    {
                        string folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ForestimeCommunityLight");
                        bool failed;
                        var config=LightSettings.Read(folder,out failed);
                        if(args.Length==1)config.English=args[0]=="--en";
                        var app=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
                        using(var shell=new LightShell()){
                            shell.darkPanel=dark;shell.dayPanel=day;
                            shell.Open(app,config,folder,failed,show,restore,english,chinese);
                            return app.Run();
                        }
                    }
                }
            }catch{
                // 单独工具的非正常退出也释放进程拥有的遮罩，Gamma 进程在断管后独立核对原值。
                try{MessageBox.Show("森时社区版 · 柔光实验无法启动，请检查 Windows 组件和本机权限。\nForestime Light · Community Lab could not start.","Forestime Light · Community Lab",MessageBoxButton.OK,MessageBoxImage.Information);}catch{}
                return 1;
            }
        }
    }

    internal sealed class LightShell : IDisposable
    {
        const int Stop=0x53A0, Up=Stop+1, Down=Stop+2, Left=Stop+3, Right=Stop+4;
        const uint Mods=0x4007; // Alt + Ctrl + Shift，忽略自动重复
        [DllImport("user32.dll",SetLastError=true)] static extern bool RegisterHotKey(IntPtr hwnd,int id,uint mod,uint key);
        [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr hwnd,int id);
        IntPtr hwnd;
        HwndSource host;
        LightEngine engine;
        LightPanel panel;
        Forms.NotifyIcon tray;
        Drawing.Icon icon;
        Forms.ContextMenuStrip menu;
        Forms.ToolStripMenuItem openItem,stopItem,researchItem,exitItem,keysItem;
        EventWaitHandle openEvent,restoreEvent,englishEvent,chineseEvent;
        bool? languageRequest;
        internal EventWaitHandle dayPanel,darkPanel;
        DispatcherTimer timer,rediscover;
        Application app;
        bool hot,extra,exiting,picking,testing,restoring,refreshDue;
        Stopwatch watch=Stopwatch.StartNew();
        System.Threading.Timer watchdog;
        long lastHealthy;
        int exposed;
        string L(string cn,string en){return engine.Config.English?en:cn;}

        internal void Open(Application application,LightSettings prefs,string folder,bool prefsFailed,EventWaitHandle open,EventWaitHandle restore,EventWaitHandle english,EventWaitHandle chinese)
        {
            app=application;openEvent=open;restoreEvent=restore;englishEvent=english;chineseEvent=chinese;
            engine=new LightEngine(prefs,Gamma.Screens,
                m=>m==LightMode.Gamma?(ILightOutput)new Gamma():new Veil(m==LightMode.Window),
                ()=>watch.ElapsedMilliseconds,()=>DateTime.Now,()=>prefs.Write(folder),RegisterStop);
            engine.ReadGammaStamp=Gamma.ReadOriginalStamp;
            panel=new LightPanel(engine);
            hwnd=new WindowInteropHelper(panel).EnsureHandle();
            host=HwndSource.FromHwnd(hwnd);host.AddHook(Hook);
            panel.Closing+=(s,e)=>{if(!exiting){e.Cancel=true;panel.Dispatcher.BeginInvoke(new Action(Shutdown));}};
            panel.PreviewKeyDown+=(s,e)=>{
                if(e.Key==Key.Escape&&!e.Handled&&engine.HasLight
                    && !(Keyboard.FocusedElement is System.Windows.Controls.ComboBox)
                    && !(Keyboard.FocusedElement is System.Windows.Controls.ComboBoxItem))
                {engine.RestoreAll();e.Handled=true;}
            };
            panel.StateChanged+=(s,e)=>{if(panel.WindowState==WindowState.Minimized&&engine.IsTesting)engine.Restore();};
            app.SessionEnding+=(s,e)=>{if(engine!=null)engine.RestoreAll();};
            app.DispatcherUnhandledException+=(s,e)=>{
                e.Handled=true;
                if(!exiting)Shutdown();
            };
            Tray();
            timer=new DispatcherTimer(DispatcherPriority.Normal,app.Dispatcher){Interval=TimeSpan.FromMilliseconds(500)};
            timer.Tick+=Tick;
            rediscover=new DispatcherTimer(DispatcherPriority.Background,app.Dispatcher){Interval=TimeSpan.FromMilliseconds(800)};
            rediscover.Tick+=delegate{
                rediscover.Stop();
                if(!exiting){engine.RefreshScreens();refreshDue=false;}
            };
            engine.Changed=Present;
            engine.HidePanel=delegate{if(tray!=null&&tray.Visible)panel.Hide();};
            engine.CloseTool=Shutdown;
            SystemEvents.DisplaySettingsChanged+=DisplayChanged;
            SystemEvents.SessionSwitch+=SessionSwitch;
            SystemEvents.PowerModeChanged+=PowerChanged;
            watchdog=new System.Threading.Timer(Guard,null,1500,1000);
            engine.RefreshScreens();
            if(prefsFailed)engine.Tell(L("未能读取偏好。已以关闭状态启动。","Could not load preferences. Dimming is off."),true);
            panel.Show();
            timer.Start();
        }

        bool RegisterStop()
        {
            if(!hot&&hwnd!=IntPtr.Zero)hot=RegisterHotKey(hwnd,Stop,Mods,0x79); // F10
            return hot;
        }
        IntPtr Hook(IntPtr window,int msg,IntPtr w,IntPtr l,ref bool handled)
        {
            if(exiting||msg!=0x0312)return IntPtr.Zero;
            int id=w.ToInt32();
            if(id==Stop){handled=true;engine.Escape();}
            else if(extra && id>=Up&&id<=Right){
                handled=true;
                engine.Nudge(id==Up?1:id==Down?-1:0,id==Left?-1:id==Right?1:0);
            }
            return IntPtr.Zero;
        }
        void ReleaseOptional()
        {
            if(extra)for(int i=Up;i<=Right;i++)UnregisterHotKey(hwnd,i);
            extra=false;
        }
        void ToggleOptional()
        {
            if(extra){ReleaseOptional();return;}
            if(!hot)return;
            uint[] keys={0x26,0x28,0x25,0x27};
            for(int i=0;i<4;i++){
                if(RegisterHotKey(hwnd,Up+i,Mods,keys[i]))continue;
                for(int j=0;j<i;j++)UnregisterHotKey(hwnd,Up+j);
                PresentPanel();
                engine.Tell(L("方向快捷键被占用，微调快捷键未启用。","Arrow shortcuts are in use. Adjustment keys are off."),true);return;
            }
            extra=true;
        }
        void Tray()
        {
            tray=new Forms.NotifyIcon();
            icon=Drawing.Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
            tray.Icon=icon??Drawing.SystemIcons.Application;
            menu=new Forms.ContextMenuStrip();
            openItem=new Forms.ToolStripMenuItem();
            stopItem=new Forms.ToolStripMenuItem();
            researchItem=new Forms.ToolStripMenuItem();
            keysItem=new Forms.ToolStripMenuItem();
            exitItem=new Forms.ToolStripMenuItem();
            openItem.Click+=delegate{PresentPanel();};
            stopItem.Click+=delegate{engine.RestoreAll();};
            researchItem.Click+=delegate{engine.ToggleResearch();};
            keysItem.Click+=delegate{ToggleOptional();};
            exitItem.Click+=delegate{Shutdown();};
            menu.Items.AddRange(new Forms.ToolStripItem[]{openItem,stopItem,researchItem,keysItem,new Forms.ToolStripSeparator(),exitItem});
            menu.Opening+=delegate{
                openItem.Text=L("打开森时社区版 · 柔光实验","Open Forestime Light · Community Lab");
                stopItem.Text=L("全部恢复","Restore all")+"  Ctrl+Alt+Shift+F10";
                researchItem.Text=L("科研绘图模式","Color work mode");
                researchItem.Checked=engine.Config.Research;
                keysItem.Text=L("微调快捷键","Enable adjustment keys")+"  Ctrl+Alt+Shift+↑↓←→";
                keysItem.Enabled=hot;keysItem.Checked=extra;
                exitItem.Text=L("恢复并退出柔光","Restore and quit Light");
            };
            tray.ContextMenuStrip=menu;
            tray.DoubleClick+=delegate{PresentPanel();};
            tray.Visible=true;
        }
        void PresentPanel()
        {
            if(exiting||engine.IsPicking)return;
            if(!panel.IsVisible){panel.ShowActivated=true;panel.Show();}
            if(panel.WindowState==WindowState.Minimized)panel.WindowState=WindowState.Normal;
            panel.Activate();
        }

        void Present(LightView v)
        {
            if(exiting)return;
            if(engine.HasLight){
                Interlocked.Exchange(ref lastHealthy,watch.ElapsedMilliseconds);
                Interlocked.Exchange(ref exposed,1);
            }else Interlocked.Exchange(ref exposed,0);
            var cadence=engine.HasLight?135:500;
            if(timer.Interval.TotalMilliseconds!=cadence)timer.Interval=TimeSpan.FromMilliseconds(cadence);
            string title=L("森时社区版 · 柔光实验","Forestime Light · Community Lab");
            tray.Text=title+"  ·  "+(v.Research?L("绘图模式","Color work"):v.ActiveCount>0?v.ActiveCount+L(" 块屏幕"," active"):L("未调光","Off"));
            panel.Render(v);
            if(v.Picking&&!picking)panel.Hide();
            if(!v.Picking&&picking){
                panel.ShowActivated=false;
                if(!panel.IsVisible)panel.Show();
                panel.ShowActivated=true;
            }
            if(testing!=v.Testing)panel.Topmost=v.Testing;
            picking=v.Picking;testing=v.Testing;
            if(v.Warning&&!panel.IsVisible&&!v.Picking){
                tray.BalloonTipTitle=title;
                tray.BalloonTipText=v.Status;
                tray.ShowBalloonTip(4000);
            }
        }
        void Tick(object sender,EventArgs args)
        {
            if(exiting)return;
            Interlocked.Exchange(ref lastHealthy,watch.ElapsedMilliseconds);
            if(restoreEvent.WaitOne(0))engine.Escape();
            if(darkPanel!=null&&darkPanel.WaitOne(0))panel.SetNight(true);
            if(dayPanel!=null&&dayPanel.WaitOne(0))panel.SetNight(false);
            if(englishEvent.WaitOne(0))languageRequest=true;
            if(chineseEvent.WaitOne(0))languageRequest=false;
            if(languageRequest.HasValue){
                engine.SetEnglish(languageRequest.Value);
                if(engine.Config.English==languageRequest.Value)languageRequest=null;
            }
            if(openEvent.WaitOne(0))PresentPanel();
            if(!refreshDue)engine.Tick();
        }
        void Guard(object state)
        {
            // 仅关闭失去响应的本工具。遮罩对象随进程销毁，独立 Gamma 看护进程仍负责核实原曲线。
            if(Interlocked.CompareExchange(ref exposed,0,0)!=0&&watch.ElapsedMilliseconds-Interlocked.Read(ref lastHealthy)>9000)
                Environment.Exit(5);
        }
        void OnSession(bool redisplay)
        {
            if(exiting||app.Dispatcher.HasShutdownStarted)return;
            app.Dispatcher.BeginInvoke(DispatcherPriority.Send,new Action(delegate {
                if(exiting||restoring)return;
                restoring=true;
                try {
                    engine.Interrupt();
                    if(redisplay){
                        refreshDue=true;rediscover.Stop();rediscover.Start();
                    }
                } finally{restoring=false;}
            }));
        }
        void PowerChanged(object sender,PowerModeChangedEventArgs e)
        {
            if(e.Mode==PowerModes.Suspend||e.Mode==PowerModes.Resume)OnSession(e.Mode==PowerModes.Resume);
        }
        void DisplayChanged(object sender,EventArgs e){OnSession(true);}
        void SessionSwitch(object sender,SessionSwitchEventArgs e){OnSession(true);}
        void Shutdown()
        {
            if(exiting)return;
            Dispose();app.Shutdown();
        }
        public void Dispose()
        {
            if(exiting)return;
            exiting=true;
            if(timer!=null)timer.Stop();
            if(rediscover!=null)rediscover.Stop();
            if(engine!=null)engine.Dispose();
            Interlocked.Exchange(ref exposed,0);
            if(watchdog!=null)watchdog.Dispose();
            SystemEvents.DisplaySettingsChanged-=DisplayChanged;
            SystemEvents.PowerModeChanged-=PowerChanged;
            SystemEvents.SessionSwitch-=SessionSwitch;
            if(hwnd!=IntPtr.Zero){
                ReleaseOptional();
                if(hot)UnregisterHotKey(hwnd,Stop);
                if(host!=null&&!host.IsDisposed)host.RemoveHook(Hook);
            }
            if(tray!=null){tray.Visible=false;tray.Dispose();}
            if(menu!=null)menu.Dispose();
            if(icon!=null)icon.Dispose();
        }
    }
}
