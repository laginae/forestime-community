// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Diagnostics;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Threading;
using System.Web.Script.Serialization;

// Uses disposable, synthesized sample data only. Never opens the OS speaker/microphone or accesses a user profile.
class AudioCheck
{
    const BindingFlags B=BindingFlags.NonPublic|BindingFlags.Public|BindingFlags.Instance|BindingFlags.Static;
    static Assembly asm;
    static int checks,reads,ui;
    static Type T(string n){return asm.GetType("Forestime."+n,true);}
    static object Make(string name,params object[] args){return Activator.CreateInstance(T(name),B,null,args,null);}
    static object Call(object target,string name,params object[] args){
        var t=target as Type??target.GetType();
        return t.GetMethod(name,B).Invoke(target is Type?null:target,args);
    }
    static object Field(object target,string name){return target.GetType().GetField(name,B).GetValue(target);}
    static int Count(object x){return (int)x.GetType().GetProperty("Count",B).GetValue(x,null);}
    static void Check(bool ok,string name){if(!ok)throw new Exception(name);checks++;}
    static byte[] Wav(int ms=1000){
        var raw=new byte[ms*32];
        for(int i=1;i<raw.Length;i+=2)raw[i]=(byte)(i%129+1);
        return (byte[])Call(T("SageVoiceAudio"),"Wav",raw,raw.Length);
    }
    static byte[] Prepare(object x,string id,bool en=false,int limit=Int32.MaxValue){
        return ((Task<byte[]>)Call(x,"Prepare",id,en,limit)).GetAwaiter().GetResult();
    }
    static int Duration(byte[] b){return (int)Call(T("SageVoiceAudio"),"CueLengthMs",b);}
    static void SimulateDriver(){
        int delayed=0,resolved=0;
        bool busy=true;
        Call(T("SageVoiceAudio"),"RetryRelease",(Func<bool>)(()=>++resolved>=2));
        Call(T("SageVoiceAudio"),"RetryRelease",(Func<bool>)(()=>{delayed++;return !busy;}));
        var frame=new DispatcherFrame();
        var timer=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(2150)};
        timer.Tick+=delegate{frame.Continue=false;timer.Stop();};
        timer.Start();
        Dispatcher.PushFrame(frame);
        Check(delayed==8&&resolved==2,"bounded driver retries");
        Check(!(bool)Call(T("SageVoiceAudio"),"ReleaseHeld"),"busy driver remains protected");
        busy=false;
        Check((bool)Call(T("SageVoiceAudio"),"ReleaseHeld")&&delayed==10,"cleanup on next open");
        Check((bool)Call(T("SageVoiceAudio"),"ReleaseHeld")&&delayed==10,"no double release");
    }
    static void ExerciseProfile(){
        string dir=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"sample");Directory.CreateDirectory(dir);
        using(var speech=(IDisposable)Make("RestSpeech",dir,null)){
            var pack=Field(speech,"cuePack");
            string id="coach-left";
            var cue=Call(pack,"LocalCue",id,false,"冰糖");
            string file=(string)Field(cue,"File");
            Directory.CreateDirectory(Path.GetDirectoryName(file));
            Call(T("LocalFiles"),"SaveSecret",Path.Combine(Path.GetDirectoryName(file),"active.protected"),"冰糖");
            Call(T("CoachVoicePack"),"SaveCue",cue,Wav());
            var choices=Field(speech,"Choices");var shelf=Field(speech,"shelf");
            Call(speech,"WarmCue",id);Check(Count(shelf)==0,"disabled");
            foreach(var p in new[]{"Coach","UseMimoPack"})choices.GetType().GetField(p,B).SetValue(choices,true);
            Call(speech,"WarmCue","unknown");Check(Count(shelf)==0,"unknown id not preloaded");
            Call(speech,"WarmCue",id);Check(Count(shelf)==1,"one queued entry");
            var ready=Prepare(shelf,id);Check(Duration(ready)==1000,"DPAPI fixture");
            File.WriteAllText(file,"invalid test data");
            Check(Prepare(shelf,id).SequenceEqual(ready),"warm cache serves clip without reread");
            Check(Prepare(shelf,id,true)==null,"language separation");
            Call(speech,"DropCues");Check(Count(shelf)==0,"cache invalidated");
            Check(Prepare(shelf,id)==null,"wrong audio is never used");
        }
    }
    [STAThread]static int Main(string[] args){
        try{
            ui=Thread.CurrentThread.ManagedThreadId;
            asm=Assembly.Load(File.ReadAllBytes(args[0]));
            var index=(System.Collections.IDictionary)T("CoachGuidance").GetField("MovementIndex",BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Static).GetValue(null);
            var registry=Activator.CreateInstance(T("CoachHost"));
            var clips=(System.Collections.IList)T("CoachHost").GetProperty("Clips").GetValue(registry,null);
            if(index.Count!=48||index.Count!=clips.Count||clips.Cast<object>().Any(c=>!index.Contains(Field(c,"ClipId"))))throw new Exception("Training materials are incomplete.");
            ExerciseProfile();
            var start=new ManualResetEventSlim();var proceed=new ManualResetEventSlim();
            int workers=0;
            Func<string,bool,byte[]> fake=(id,en)=>{
                Interlocked.Increment(ref reads);
                if(Thread.CurrentThread.ManagedThreadId!=ui)Interlocked.Increment(ref workers);
                if(id=="pending"){start.Set();proceed.Wait(5000);}
                if(id=="error")throw new IOException("synthetic");
                return Wav();
            };
            var x=Make("CueShelf",fake);
            var t=(Task)Call(x,"Warm","pending",false);
            Check(start.Wait(3000),"worker started");
            var pending=(Task<byte[]>)Call(x,"Prepare","pending",false,1000);
            Check(!pending.IsCompleted&&reads==1,"deduplicated pending read");
            Call(x,"Clear");proceed.Set();t.Wait();
            Check(pending.Result==null&&Count(x)==0,"in-flight replacement discarded");
            Check(Prepare(x,"error")==null&&Count(x)==0,"fault isolated");
            var one=Prepare(x,"a");one[64]=0;
            Check(Prepare(x,"a")[64]==Wav()[64]&&reads==3,"caller clone");
            Check(Duration(Prepare(x,"a",false,800))==800,"WSOLA fitted");
            Check(Prepare(x,"a",false,450)==null,"reject over-compression");
            Check(Duration(Prepare(x,"a"))==1000&&reads==3,"cached source unmodified");
            for(int i=0;i<15;i++)Prepare(x,"key-"+i);
            Check(Count(x)==6&&reads==workers,"slot limit and all reads off UI");
            Call(x,"Clear");
            Check(Count(x)==0,"clear");
            var d=new Stopwatch();d.Start();
            for(int k=0;k<36;k++){var p=Prepare(x,"hot",false,800);Check(Duration(p)==800,"repeated fit");}
            d.Stop();
            SimulateDriver();
            Console.WriteLine(new JavaScriptSerializer().Serialize(new{pass=checks,workerReads=workers,attemptLimit=8,repeat36Ms=d.ElapsedMilliseconds,realPlayback=false}));
            return 0;
        }catch(Exception e){Console.Error.WriteLine(e);return 1;}
    }
}
