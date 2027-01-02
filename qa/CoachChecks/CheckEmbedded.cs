// SPDX-License-Identifier: MPL-2.0
using System.Collections.Generic;
using System.Linq;
using System;
using System.IO;
using System.Reflection;
using System.Threading.Tasks;
using System.Diagnostics;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Interop;
using System.Windows.Threading;
using System.Web.Script.Serialization;
class CheckEmbedded {
 static Exception error;
 static string result;
 static string lab=AppDomain.CurrentDomain.BaseDirectory;
 static Task<string> Execute(object web,string source) {
   return (Task<string>)web.GetType().GetMethod("ExecuteScriptAsync").Invoke(web,new object[]{source});
 }

    static object Atlas() {
        var days=new List<object>();var d=new DateTime(2026,12,12);
        for(int i=0;i<120;i+=4){
            var trees=Enumerable.Range(i,4).Select(j=>new[]{j,3-j%4,3-j%4}).ToArray();
            days.Add(new {date=d.ToString("yyyy-MM-dd"),trees=trees});d=d.AddDays(-1);
        }
        return new {kind="atlas",mode="free",today="2026-12-12",revision=1,season=1,light=2,total=120,
            soft=false,sound=false,level=0,preset=5,quality=0,renderPolicy="fixed",futureHost=true,days=days,
            names=new[]{"松","樱","枫","杏"},categories=new[]{"专注","事务","学习","写作"}};
    }

 static List<string> events = new List<string>();
 static async Task Wait(Func<bool> condition,int limit=20000){
    var sw=Stopwatch.StartNew();
    while(!condition()&&error==null&&sw.ElapsedMilliseconds<limit)await Task.Delay(15);
    if(error!=null)throw error;
    if(!condition())throw new Exception("Messages "+String.Join(",",events));
 }
 static async Task Run(Grid host){
   var asm=Assembly.Load(File.ReadAllBytes(Environment.GetCommandLineArgs()[1]));
   var profile=Path.Combine(lab,"scratch");
   var sw=Stopwatch.StartNew();
   var create=asm.GetType("Forestime.WalkRuntime").GetMethod("Create",BindingFlags.Static|BindingFlags.NonPublic);
   var serializer=new JavaScriptSerializer();
   using(var view=(IDisposable)create.Invoke(null,new object[]{host,profile,
        new Action<string>(m=>{events.Add(m);if(m=="fatal")error=new Exception("Fatal javascript error");}),
        new Action<string>(m=>{error=new Exception(m);})})){
     var t=view.GetType();t.GetProperty("CoachOnly").SetValue(view,true,null);
     host.Measure(new Size(1080,720));host.Arrange(new Rect(0,0,1080,720));host.UpdateLayout();
     await (Task)t.GetMethod("Start").Invoke(view,new object[]{profile});
     t.GetMethod("Silence").Invoke(view,new object[]{true});
     var web=t.GetField("browser",BindingFlags.Instance|BindingFlags.NonPublic).GetValue(view);
     Action<object> post=x=>t.GetMethod("Post").Invoke(view,new object[]{serializer.Serialize(x)});
     await Wait(()=>events.Contains("ready"));
     long ready=sw.ElapsedMilliseconds;
     var count="performance.getEntriesByType('resource').filter(x=>x.name.endsWith('.js')).map(x=>x.name.split('/').pop())";
     var scripts=serializer.Deserialize<string[]>(await Execute(web,count));
     if(scripts.Length>28||scripts.Any(x=>!x.StartsWith("coach")&&x!="walklang.js"&&x!="brocade.js"&&x!="calmflow.js"&&!x.StartsWith("three.")))throw new Exception(String.Join(",",scripts));
     await Execute(web,"window.blocks=[]; document.addEventListener('securitypolicyviolation',e=>blocks.push(e.effectiveDirective)); import('./coach.js').then(({CoachController:C})=> {const boot=C.prototype.boot;C.prototype.boot=function(x){window.player=this;return boot.call(this,x)};window.attached=true})");
     for(int i=0;i<100&&await Execute(web,"window.attached")!="true";i++)await Task.Delay(15);
     if(await Execute(web,"window.attached")!="true")throw new Exception("no hook");
     var ids=new[]{"band-chest-press","wall-heel-rise","baduanjin-full","stand-gentle-march"};
     Func<bool,object> boot=standalone=>new{kind="coach-boot",schema=1,courseFormat=1,safetyVersion=1,experimentalTraining=true,coachMuted=true,
      confirmedClipIds=ids,tempoUpgraded=true,speedPct=160,previewPct=100,standalone,allowedClipIds=ids,catalogClipIds=ids,
      restSession=71,clockSeq=1,remainingMs=300000,durationMs=300000,guideTechnique=true,guideCounts=true,
      playId=41,cuePrefetch=true,playFence=true,speechAvailable=true,guideNext=true};
     var start=sw.ElapsedMilliseconds;
     post(boot(false));await Wait(()=>events.Contains("rendered"));
     var presented=sw.ElapsedMilliseconds-start;events.Clear();
     await Execute(web,"if(player.staticFallback)player.toggleStaticMode();player.library.f.kit=['chair','wall','mat','long','loop','ring'];player.selectClip('band-chest-press',true); player.confirmedEquipment=true;player.startSelectedClip().then(v=>window.playing=v)");
     await Wait(()=>events.Any(x=>x.StartsWith("coach|start")),10000);
     if(!events.Any(x=>x.StartsWith("coach|warm")&&x.Contains("|41|")))throw new Exception("No preload during model preparation");
     post(new{kind="coach-state",restSession=71,clockSeq=2,mode="play",clipId=ids[0],playId=42});
     await Wait(()=>events.Any(x=>x.StartsWith("coach|warm")&&x.Contains("|42|")),5500);
     var warm=events.First(x=>x.StartsWith("coach|warm")&&x.Contains("|42|")).Split('|');
     if(warm[warm.Length-2]!="42"||warm.Length>9||warm.Length<7)throw new Exception("Warm fence");
     await Task.Delay(80);
     string style=await Execute(web,@"(()=>{const k=document.querySelector('.kitDetailFrame');return {active:window.playing,stage:!!player.stage,soft:player.soft,blocks,frame:k?getComputedStyle(k).position:null,buttons:document.querySelectorAll('button.kitSwitch').length}})()");
     if(!style.Contains("\"stage\":true")||!style.Contains("\"active\":true")||!style.Contains("\"blocks\":[]")||!style.Contains("absolute"))throw new Exception("CSS "+style);
     await Execute(web,@"(()=>{
       const c=player.canvas, s=player.stage, probe=window.extended={};
       probe.mode=player.machine.mode;
       window.dispatchEvent(new Event('blur'));
       probe.blur=player.machine.mode;
       probe.canvas=getComputedStyle(c).pointerEvents;
       probe.hits=0;probe.sampled=0;
       for(let j=1;j<10;j++)for(let i=1;i<10;i++){
         probe.sampled++;
         if(document.elementFromPoint(innerWidth*i/10,innerHeight*j/10)===c)probe.hits++;
       }
       for(const [name,x] of [['pointerdown',300],['pointermove',355],['pointerup',355]])
         c.dispatchEvent(new PointerEvent(name,{pointerId:3,clientX:x,clientY:180,buttons:1,button:0,bubbles:true}));
       c.dispatchEvent(new WheelEvent('wheel',{deltaY:75,cancelable:true}));
       probe.orbit=[s._orbitYaw,s._orbitZoom];s.resetOrbit();
       probe.reset=[s._orbitYaw,s._orbitZoom];
       player.btnAmbience.click();
     })()");
     for(int i=0;i<150&&await Execute(web,"!!player.audio._ambSource")!="true";i++)await Task.Delay(30);
     await Execute(web,@"(()=>{extended.before={label:player.btnAmbience.textContent,soundNode:!!player.audio._ambSource,decoded:!!player.audio._ambBuffer};player.togglePauseClip();extended.paused=player.machine.mode;player.togglePauseClip();})()");
     await Task.Delay(450);
     string extended=await Execute(web,@"({...extended,after:{mode:player.machine.mode,label:player.btnAmbience.textContent,soundNode:!!player.audio._ambSource},blocks})");
     var ok=await Execute(web,@"extended.mode==='play'&&extended.blur==='play'&&extended.hits>0&&
       extended.orbit[0]!==0&&extended.orbit[1]!==1&&extended.reset[0]===0&&extended.reset[1]===1&&
       extended.before.soundNode&&extended.paused==='paused'&&player.machine.mode==='play'&&!!player.audio._ambSource&&!blocks.length");
     if(ok!="true")throw new Exception("Coach playback regression: "+extended);
     if(await Execute(web,@"(()=>{
       player.btnAudio.click();player.btnAudio.click();
       const timer=player._moveTimerEl && /^\d+s$/.test(player._moveTimerEl.textContent) && !/\d+s$/.test(player._phaseTagEl.textContent);
       return !!timer && !player.audio.muted && !player.audio.ambienceOn && !player.audio._ambSource &&
              player.btnAmbience.getAttribute('aria-pressed')==='false' && !blocks.length;
     })()")!="true")throw new Exception("Mute or timer label regression");
     post(new{kind="sleep",hidden=true});await Task.Delay(40);
     if(await Execute(web,"player.machine.hidden")!="true")throw new Exception("sleep");
     post(new{kind="sleep",hidden=false});
     await Execute(web,"player.requestWalk()");
     await Wait(()=>events.Any(x=>x.StartsWith("coach|walk")));
     events.Clear();
     t.GetMethod("OpenWorld").Invoke(view,null);
     await Wait(()=>events.Contains("ready"));
     int worldScripts=serializer.Deserialize<string[]>(await Execute(web,count)).Length;
     if(worldScripts<60)throw new Exception("world script list");
     events.Clear();
     post(Atlas());post(new{kind="clock",timer="break",time="05:00",remainingMs=300000,rest=true,paused=false,progress=.48});await Task.Delay(80);
     await Wait(()=>events.Contains("rendered"),30000);
     events.Clear();post(boot(true));
     await Wait(()=>events.Contains("rendered"));
     if(await Execute(web,"!!document.querySelector('#coachLayer:not([hidden])')")!="true")throw new Exception("coach on world");
     post(new{kind="dispose"});await Task.Delay(100);
     result=serializer.Serialize(new{version=asm.GetName().Version.ToString(),entryReadyMs=ready,bootToSelectorMs=presented,scripts,worldScripts,controls=serializer.DeserializeObject(extended),warmCues=warm.Length-6,style=serializer.DeserializeObject(style),switches="coach > world > coach"});
   }
 }
 [STAThread]static int Main(){
   var app=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
   var p=new HwndSourceParameters("Offline embedded check"){WindowStyle=Int32.MinValue};
   p.SetPosition(-30000,-30000);p.SetSize(1080,720);
   using(var src=new HwndSource(p)){
      var root=new Grid();src.RootVisual=root;
      var f=new DispatcherFrame();
      Dispatcher.CurrentDispatcher.BeginInvoke(new Action(async delegate{
        try{await Run(root);}catch(Exception ex){error=ex;}finally{f.Continue=false;}
      }));
      var timer=new DispatcherTimer{Interval=TimeSpan.FromSeconds(85)};
      timer.Tick+=delegate{error=new TimeoutException();f.Continue=false;};
      timer.Start();Dispatcher.PushFrame(f);timer.Stop();
      if(error!=null){Console.Error.WriteLine(error);return 1;}
      Console.WriteLine(result);return 0;
   }
 }
}
