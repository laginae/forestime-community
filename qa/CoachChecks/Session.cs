// SPDX-License-Identifier: MPL-2.0
// Offline probes for the signed assembly. Only synthetic sessions, no real data or network.
using System;
using System.IO;
using System.Web.Script.Serialization;
using System.Reflection;
using System.Collections.Generic;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Text;
using Forestime;
class CoachSessionChecks {
    const BindingFlags Pr=BindingFlags.NonPublic|BindingFlags.Instance|BindingFlags.Public;
    static CoachHost h;
    static SavedState state;
    static int left;
    static long played;
    static JavaScriptSerializer json=new JavaScriptSerializer();
    static Dictionary<string,object> Obj(object o){return json.Deserialize<Dictionary<string,object>>(json.Serialize(o));}
    static int Counter(string name){return (int)typeof(CoachHost).GetProperty(name,Pr).GetValue(h,null);}
    static Dictionary<string,object> Send(string cmd){
        object reply; BreakSurface? sw; bool changed,fail;
        var ok=h.TryHandleCommand("coach|"+cmd+"|"+Counter("CurrentPlayId")+"|"+(Counter("LastCommand")+1),
          state,left,false,out reply,out sw,out changed,out fail);
        if(!ok)throw new Exception("Unhandled "+cmd);
        return Obj(reply);
    }
    static void SleepMs(int time){
        while(time>0){
            int ms=Math.Min(time,500);left-=ms;time-=ms;
            h.BuildClockMessage("",true,false,"","",0,left,600000,false);
        }
    }
    static void Boot(int duration=600000){
        h=new CoachHost(); left=duration;played=0;
        var dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        h.LoadLocalPreferences(dir);
        typeof(CoachHost).GetProperty("TrainingEnabled",Pr).SetValue(h,true,null);
        typeof(CoachHost).GetProperty("ActivityElapsed",Pr).SetValue(h,(Action<long>)(ms=>played+=ms),null);
        h.BeginRestSession(left);h.ActiveSurface=BreakSurface.Coach;
        h.BuildCoachBootMessage(state,left,left,false);
        if(h.RestSession!=1)throw new Exception("new session");
        Send("start|1|stand-scapula|1|0|0|");
        Send("done|1|stand-scapula");
    }
    static void Play(string step){
        var r=Send(step);
        if(h.ActiveClipId==null)throw new Exception("Start "+step+" "+json.Serialize(r));
        SleepMs((int)h.Clock.RequiredMs);
        Send("done|1|stand-scapula");
    }
    static void Chain(bool skip){
        Boot();
        Play("series|1|stand-scapula|0|0|3|10:2*stand-scapula");
        if(skip)Send("gap|1|skip");else SleepMs(10000);
        Play("series|1|stand-scapula|0|0|"+(skip?"1":"2")+"|10:1*stand-scapula");
        SleepMs(10000);
        var next=Send("series|1|stand-scapula|0|0|2|10:");
        Check(h.ActiveClipId!=null,"third auto");Console.WriteLine("gap skip={0} -> third auto mode={1} started={2}",skip,next["mode"],h.ActiveClipId!=null);
    }
    static void Time(){
        Boot(); h=new CoachHost();h.BeginRestSession(left);h.ActiveSurface=BreakSurface.Coach;
        typeof(CoachHost).GetProperty("TrainingEnabled",Pr).SetValue(h,true,null);
        typeof(CoachHost).GetProperty("ActivityElapsed",Pr).SetValue(h,(Action<long>)(ms=>played+=ms),null);
        h.BuildCoachBootMessage(state,left,left,false);
        Play("series|1|stand-scapula|1|0|0|60:1*stand-scapula");
        SleepMs(60000);
        Play("series|1|stand-scapula|0|0|1|60:");
        var r=Obj(h.BuildClockMessage("",true,false,"","",0,left,600000,false));
        Check(Convert.ToInt64(r["playedMs"])==played&&played==40000,"40s");Console.WriteLine("two sets with 60s rest: ActivityElapsed={0}, playedMs={1}, budget spent={2}",played,r["playedMs"],r["spentMs"]);
        played=0;
        Play("start|1|stand-scapula|0|0|0|");
        r=Obj(h.BuildClockMessage("",true,false,"","",0,left,600000,false));
        Check(Convert.ToInt64(r["playedMs"])==played&&played==20000,"20s");Console.WriteLine("new single in same session: ActivityElapsed={0}, playedMs={1}, budget spent={2}",played,r["playedMs"],r["spentMs"]);
    }
    static void Guard(){
        Boot(65000);
        h.Independent=true;
        Play("series|1|stand-scapula|0|0|3|10:1*stand-scapula");
        var r=Send("gap|1|plus");Check(Convert.ToInt64(r["intervalMs"])==10000,"reject overrun");Console.WriteLine("independent {0}ms remaining, plus -> gap={1} {2}",left,r["intervalMs"],r["reason"]);
        Boot(150000);h.Independent=true;
        Play("series|1|stand-scapula|0|0|3|10:1*stand-scapula");
        r=Send("gap|1|plus");Check(Convert.ToInt64(r["intervalMs"])==25000,"allow additional rest");Console.WriteLine("independent {0}ms remaining, plus -> gap={1}",left,r["intervalMs"]);
        SleepMs(25000);var zero=Send("gap|1|skip");Check(String.IsNullOrEmpty((string)zero["reason"]),"zero gap");Console.WriteLine("skip at 0ms: reason='{0}'",zero["reason"]);
        var engine=new TimerEngine();var t=DateTime.UtcNow;
        engine.StartCountdown(50*60000,"work",t);
        t=t.AddMinutes(50);engine.Tick(t);
        var completed=engine.Snapshot().LastFocusMs;
        engine.StartCountdown(300000,"break",t,true);
        state.Timer=engine.Snapshot();
        h=new CoachHost();h.BeginRestSession(300000);h.ActiveSurface=BreakSurface.Coach;
        r=Obj(h.BuildCoachBootMessage(state,300000,300000,false));
        Check(Convert.ToInt32(r["lastFocusMinutes"])==50,"50 minute focus boot");
        Console.WriteLine("completed work minutes={0} -> break snapshot: {1} / minutes sent to coach: {2}",completed/60000,state.Timer.LastFocusMs/60000,r["lastFocusMinutes"]);
    }
    static void Tail(){
        foreach (string mode in new[]{"rest","paused","independent","shortened"}){
            Boot(60000);
            int count=0;long total=0;
            typeof(CoachHost).GetField("ExtendBreak",Pr).SetValue(h,(Func<int,bool>)(extra=>{total+=extra;count++;return true;}));
            h.Independent=mode=="independent";
            Send("start|1|stand-scapula|0|0|0|");
            long frame=h.Clock.ClipDurationMs-4000, remain=h.Clock.RealDurationBetween(frame,h.Clock.ClipDurationMs);
            h.Clock.SyncFromHost(remain+200,false,false,h.Clock.RealDurationBetween(0,frame));
            if(mode=="paused")h.Clock.PauseClipNow();
            left=(int)remain-300;
            if(mode=="shortened")h.Clock.SyncFromHost(left,false,false,0);
            Send("finish|1|"+frame);
            left+=(int)total;
            Send("finish|1|"+frame);
            var response=Obj(h.BuildClockMessage("",true,false,"","",0,left,60000+total,false));
            bool extend=mode=="rest"||mode=="shortened";
            Check(count==(extend?1:0)&&(!extend||!(bool)response["shortened"]),"end protection "+mode);
            Console.WriteLine("finish twice, {0}: extensions {1}, mode {2}, shortened {3}",mode,count,response["mode"],response["shortened"]);
        }
    }
    static void Check(bool value,string name){if(!value)throw new Exception("failed "+name);}
    static void TestGuard(){
        Boot();
        var pr=Uri.EscapeDataString(json.Serialize(new{favorites=new string[0],templates=new string[0][],recent=new string[0],avoid=new[]{"knee","quiet"}}));
        Send("prefs|1|"+pr);
        var safe=new HashSet<string>(h.AllowedClipIds(state,600000));
        Check(safe.Contains("stand-scapula")&&!safe.Contains("seated-knee-lift")&&!safe.Contains("stand-side-tap"),"blocked roster");
        Send("start|1|stand-side-tap|1|0|0|");
        Check(h.ActiveClipId==null,"blocked start");
        Send("series|1|stand-scapula|0|0|3|10:1*stand-side-tap");
        Check(h.ActiveClipId==null,"blocked tail");
        Console.WriteLine("Guard checks passed.");
    }
    static void TestReport(){
        Boot();
        typeof(CoachHost).GetProperty("ActivityEnabled",Pr).SetValue(h,true,null);
        int calls=0;
        typeof(CoachHost).GetField("SubmitPractice",Pr).SetValue(h,(Func<string,int?,bool>)((k,minutes)=>{calls++;return k=="partial";}));
        typeof(CoachHost).GetField("CanRetryPractice",Pr).SetValue(h,(Func<bool>)(()=>true));
        Send("series|1|stand-scapula|0|0|3|10:1*stand-scapula");
        SleepMs(5000);Send("pause|1");SleepMs(2000);Send("resume|1");SleepMs(3000);Send("skip|1");
        Send("gap|1|skip");
        Send("series|1|stand-scapula|0|0|2|10:");
        Check(h.ActiveClipId==null,"no auto after skip");
        Play("series|1|stand-scapula|0|0|1|10:");
        typeof(CoachHost).GetField("ReadyForReport",Pr).SetValue(h,true);
        var m=Send("report|1|done|1");
        Check((bool)m["readyForReport"]&&(string)m["reportStatus"]=="retry"&&calls==0,"retry");
        Check((bool)m["courseSkipped"]&&Convert.ToInt32(m["playedMs"])==28000,"pause and skip");
        var ok=Send("report|1|partial|1");Check((string)ok["reportStatus"]=="partial"&&calls==1,"saved");
        Send("report|1|done|1");Check(calls==1,"idempotent report");
        Console.WriteLine("Partial correction and pause/skip passed.");
    }
    static void Four(){
        Boot();
        Play("series|1|stand-scapula|0|0|3|10:3*stand-scapula");
        Send("gap|1|skip");
        Play("series|1|stand-scapula|0|0|1|10:2*stand-scapula");
        Send("gap|1|skip");
        Play("series|1|stand-scapula|0|0|1|10:1*stand-scapula");
        SleepMs(10000);
        Play("series|1|stand-scapula|0|0|2|10:");
        Check(played==80000,"four completed");
        var r=Obj(h.BuildClockMessage("",true,false,"","",0,left,600000,false));
        Check(Convert.ToInt64(r["playedMs"])==played,"four record");
        Console.WriteLine("Four sets, skipped two gaps, last auto and playedMs=80000: PASS");
    }
    internal static void Main(){
        state=new SavedState();state.ProjectBook=new ProjectBook();
        foreach(var test in new Action[]{()=>Chain(false),()=>Chain(true),Guard,Time,Tail,TestGuard,TestReport,Four})
          try {test();}catch(Exception e){Console.WriteLine("ERROR "+e.Message+" "+e.StackTrace);Environment.ExitCode=1;}
    }
}
