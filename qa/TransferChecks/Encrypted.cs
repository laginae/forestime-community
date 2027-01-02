// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Reflection;
using System.Linq;
using System.Collections;
using System.Collections.Generic;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using System.Threading;
using Forestime;
using Path=System.IO.Path;

static class Encrypted {
    const BindingFlags F=BindingFlags.NonPublic|BindingFlags.Public|BindingFlags.Instance|BindingFlags.Static;
    static Type T(string n){return typeof(SavedState).Assembly.GetType("Forestime."+n,true);}
    static object Get(object o,string n){return o.GetType().GetField(n,F).GetValue(o);}
    static void Set(object o,string n,object v){o.GetType().GetField(n,F).SetValue(o,v);}
    static object New(string name,params object[] args){return Activator.CreateInstance(T(name),F,null,args,null);}
    static object Call(object obj,string name,params object[] args){
        var type=obj is string?T((string)obj):obj.GetType();
        return type.GetMethods(F).Single(m=>m.Name==name&&m.GetParameters().Length==args.Length).Invoke(obj is string?null:obj,args);
    }
    static int count;
    static void Assert(bool yes,string what){if(!yes)throw new Exception(what);Console.WriteLine("OK "+what);count++;}
    static void Reject(Action a,string what){try{a();}catch(TargetInvocationException e){
        if(!(e.InnerException is IOException||e.InnerException is InvalidDataException||e.InnerException is System.Security.Cryptography.CryptographicException||e.InnerException is ArgumentException))throw;
        Assert(true,what);return;}throw new Exception("accepted "+what);}
    static IEnumerable<TC> Find<TC>(DependencyObject d) where TC:class{
        if(d is TC)yield return d as TC;
        foreach(object q in LogicalTreeHelper.GetChildren(d))if(q is DependencyObject)
            foreach(var v in Find<TC>((DependencyObject)q))yield return v;
    }
    static void Render(Window w,string img){
        var body=(FrameworkElement)w.Content;
        body.Measure(new Size(526,640));body.Arrange(new Rect(0,0,526,640));body.UpdateLayout();
        var render=new RenderTargetBitmap(526,640,96,96,PixelFormats.Pbgra32);render.Render(body);
        var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(render));
        using(var stream=File.Create(img))png.Save(stream);
        Assert(!w.IsVisible,"no visible window");
    }
    static void Hit(Button b){b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));}
    static object Open(string file,byte[] pwd){return Call("PortableArchive","Open",file,pwd);}
    static void Check(string root){
        byte[] pass=Encoding.UTF8.GetBytes("Fixture-树叶-12345");
        var file=Path.Combine(root,"demo.ftsafe");
        var d=new DiaryBook();d.Entries.Add("2026-01-01",new DiaryEntry{Best="PRIVATE_JOURNAL",Priority="FOCUS"});
        var s=new SavedState{SoundEnabled=false,HideDiaryPrompt=true,DiaryForAi=true,ShareDiary=true};
        s.Digests.Automatic=true;Set(s.Digests,"TextProvider","DeepSeek");
        s.Digests.Reports["2026-01-01"]=new DigestReport{UsesDiary=true,Text="PRIVATE_REPORT"};
        s.Digests.Reports["2026-01-02"]=new DigestReport{ActionUsesDiary=true,NextAction="PRIVATE_ACTION"};
        s.Digests.Reports["2026-01-03"]=new DigestReport{UsesProjects=true,Text="PRIVATE_PROJECT"};
        s.ReturnStep="PRIVATE_FOCUS_HINT";s.ReturnStepOwner="PRIVATE_PARENT";s.OpenFocusSession="PRIVATE_COUNTER";
        s.MeetingUntil=DateTime.UtcNow.AddHours(1).Ticks;s.OpenFocusLongBreak=s.ForestAudioDuringFocus=s.QuietFullscreen=true;
        var work=(byte[])Call("DataTransfer","PortableWork",s,null,false,root,false);
        var stripped=Call("DataTransfer","InspectPortable",work);
        var json=(string)Get(stripped,"ValidatedStateJson");
        Assert(!(bool)Get(stripped,"HasDiary")&&!json.Contains("PRIVATE_")&&!json.Contains("DeepSeek")&&!json.Contains("TextProvider"),"optional sources and provider omitted");
        Assert(!json.Contains("\"Automatic\":true")&&!json.Contains("\"DiaryForAi\":true")&&s.Digests.Automatic&&s.Digests.Reports.Count==3,"source unchanged and automation disabled");
        Assert(!json.Contains("MeetingUntil")&&!json.Contains("ForestAudioDuringFocus")&&!json.Contains("QuietFullscreen")&&
            !json.Contains("OpenFocusLongBreak")&&s.MeetingUntil>0&&s.ReturnStep=="PRIVATE_FOCUS_HINT"&&s.ForestAudioDuringFocus,
            "work transfer strips private return step and machine-specific session preferences");
        var full=(byte[])Call("DataTransfer","PortableWork",s,d,true,root,false);
        var raw=Call("DataTransfer","InspectPortable",full);
        Assert((bool)Get(raw,"HasDiary")&&(int)Get(raw,"DiaryDays")==1&&((string)Get(raw,"ValidatedDiaryJson")).Contains("PRIVATE_JOURNAL"),"opt-in journal roundtrip");
        Assert(!((string)Get(raw,"ValidatedStateJson")).Contains("PRIVATE_FOCUS_HINT"),"opt-in diary does not enable return step export");
        Call("PortableArchive","Save",file,pass,full);
        var initial=File.ReadAllBytes(file);
        Assert(initial.Length==52+full.Length&&Encoding.ASCII.GetString(initial,0,8)=="FTSafe01","v1 envelope");
        Assert(full.SequenceEqual((byte[])Open(file,pass)),"verified payload");
        Call("PortableArchive","Save",file,pass,full);
        Assert(!initial.Take(36).SequenceEqual(File.ReadAllBytes(file).Take(36)),"fresh salt and nonce on overwrite");
        Reject(()=>Open(file,Encoding.UTF8.GetBytes("wrong-phrase-more")),"wrong passphrase");
        var broken=Path.Combine(root,"bad.ftsafe");
        foreach(int pos in new[]{0,7,12,25,37,52,initial.Length-1}){
            byte[] bad=(byte[])initial.Clone();bad[pos]^=1;File.WriteAllBytes(broken,bad);
            Reject(()=>Open(broken,pass),"modified byte "+pos);
        }
        File.WriteAllBytes(broken,initial.Take(initial.Length-1).ToArray());Reject(()=>Open(broken,pass),"truncated payload");
        using(var large=new FileStream(broken,FileMode.Create)){large.SetLength(96*1024*1024+53);}
        Reject(()=>Open(broken,pass),"size rejected before KDF");File.Delete(broken);
        Reject(()=>Call("PortableArchive","Save",file+".zip",pass,full),"no wrong suffix");
        var old=File.ReadAllBytes(file);
        using(var locked=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read))
            Reject(()=>Call("PortableArchive","Save",file,pass,work),"locked destination");
        Assert(old.SequenceEqual(File.ReadAllBytes(file))&&!Directory.EnumerateFiles(root,"*.tmp*").Any(),"no leaked scratch file or overwritten original");
        var target=Path.Combine(root,"destination");Directory.CreateDirectory(target);
        Call("DataTransfer","ApplyPackage",raw,target);
        Assert(File.ReadAllText(Path.Combine(target,"three-lines.json")).Contains("PRIVATE_JOURNAL"),"validated work restore");
        var rows=New("ExerciseJournal+Archive");var entry=New("ExerciseEntry");
        Set(rows,"Consent","enabled");Set(rows,"Generation",2);
        Set(entry,"Id","fixture");Set(entry,"Note","PRIVATE_NOTE");Set(entry,"Kind","mobility");Set(entry,"Outcome","done");
        Set(entry,"Source","manual");Set(entry,"Playback","none");Set(entry,"Revision",1);
        Set(entry,"PlannedSteps",1);Set(entry,"InProgress",true);
        Set(entry,"StartedUtc",DateTime.UtcNow.Ticks);Set(entry,"EndedUtc",DateTime.UtcNow.Ticks);
        ((IList)Get(rows,"Entries")).Add(entry);
        var plans=New("ActivityAgenda");
        var payload=(byte[])Call("PortableExercise","Write",rows,plans);
        Assert(!Encoding.UTF8.GetString(payload).Contains("enabled")&&(bool)Get(entry,"InProgress"),"consent and live state not transferred");
        var exercisePath=Path.Combine(root,"exercise.ftsafe");
        Call("PortableArchive","Save",exercisePath,pass,payload);
        var item=Call("PortableExercise","Read",Open(exercisePath,pass));
        var staged=Call("ExerciseBackup","StagePortable",target,"targetId",item);
        string key=(string)Get(staged,"Identity");
        Assert(!Directory.EnumerateFiles(target,"activity-*").Any(),"staging did not overwrite personal stores");
        Reject(()=>Call("ExerciseBackup","Inspect",target,"wrongProfile",key),"local copy bound to destination profile");
        var log=New("ExerciseJournal",target,"targetId");
        Call("ExerciseBackup","Restore",target,"targetId",key,log,plans,Call("ExerciseBackup","State",log,plans),false);
        var actual=Call(New("ExerciseJournal",target,"targetId"),"Snapshot");
        Assert((string)Get(actual,"Consent")=="unset"&&((IList)Get(actual,"Entries")).Count==1,"restore leaves consent off");
        Assert(((string[])Call("ExerciseBackup","Index",target,"targetId")).Length==2,"recovery point created");
        var src=New("CoachVoicePack",Path.Combine(root,"cues1"));
        var dst=New("CoachVoicePack",Path.Combine(root,"cues2"));
        var voice=((string[])Call("CoachVoicePack","Voices",false))[0];
        var path=(string)Call(src,"Folder",false,false);
        Directory.CreateDirectory(path);
        var pcm=new byte[16000];new Random(422).NextBytes(pcm);
        var clip=(byte[])Call("SageVoiceAudio","Wav",pcm,pcm.Length);
        var keys=(IDictionary)Call(src,"PortableKeys",false,false,voice);
        Call("LocalFiles","SaveSecret",Path.Combine(path,"active.protected"),voice);
        foreach(object c in keys.Values){Call("CoachVoicePack","SaveCue",c,clip);break;}
        var partial=(byte[])Call(src,"WritePortable",false,false);
        Reject(()=>Call(dst,"ImportVoice",partial,true),"incomplete pack cannot activate");
        Assert((int)Call(dst,"ImportVoice",partial,false)==1&&!(bool)Call(dst,"Available",false,false),"partial cache only");
        foreach(object c in keys.Values)Call("CoachVoicePack","SaveCue",c,clip);
        var voiceData=(byte[])Call(src,"WritePortable",false,false);
        string voicePath=Path.Combine(root,"voice.ftsafe");
        Call("PortableArchive","Save",voicePath,pass,voiceData);
        Assert((int)Call(dst,"ImportVoice",Open(voicePath,pass),true)==keys.Count-1,"missing clips only");
        Assert((int)Call(dst,"ImportVoice",voiceData,true)==0&&clip.SequenceEqual((byte[])Call(dst,"Read","rest",false)),"idempotent replay and reprotected WAV");
        Reject(()=>Call(dst,"ImportVoice",voiceData.Take(voiceData.Length-1).ToArray(),true),"incomplete voice data");
        Assert(clip.SequenceEqual((byte[])Call(dst,"Read","rest",false)),"old voice survives failed import");

        var app=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
        var folder=Path.Combine(root,"ui");var state=new StateStore(folder);
        state.Save(new SavedState{SoundEnabled=false,HideDiaryPrompt=true});
        using(var lease=InstanceLease.TryAcquire(folder))
        using(var controller=new DesktopController(app,state,lease,Path.Combine(folder,"log"),n=>Path.Combine(folder,n))){
            Window win=null;
            typeof(DesktopController).GetProperty("PresentTool",F).SetValue(controller,new Action<Window,bool>((x,q)=>win=x),null);
            Call(controller,"OpenPortable",(object)null);
            Assert(win!=null&&win.Name=="PortableTransfer","transfer window");
            Render(win,Path.Combine(root,"transfer.png"));
            var boxes=Find<PasswordBox>(win).ToArray();Assert(boxes.Length==2,"password and confirmation");
            var run=Find<Button>(win).Single(x=>x.Name=="TransferContinue");
            boxes[0].Password="short";Hit(run);Assert(win.Name=="PortableTransfer","short phrase does not save");
            win.Close();
            Call(controller,"OpenPortable",file);
            boxes=Find<PasswordBox>(win).ToArray();boxes[0].Password=Encoding.UTF8.GetString(pass);
            Hit(Find<Button>(win).Single(x=>x.Name=="TransferContinue"));
            var end=DateTime.UtcNow.AddSeconds(15);
            while(win.Name=="PortableTransfer"&&DateTime.UtcNow<end){
                Dispatcher.CurrentDispatcher.Invoke(new Action(()=>{}),DispatcherPriority.Background);Thread.Sleep(5);
            }
            Assert(win.Name!="PortableTransfer"&&boxes[0].Password.Length==0&&Find<CheckBox>(win).Any(x=>x.Name=="RestoreConsent"&&x.IsChecked!=true),"verified import asks for consent and clears password");
            win.Close();
        }
    }
    [STAThread]static int Main(string[] args){
        try{Check(args[0]);Console.WriteLine("PASS "+count+" encrypted transfer checks");return 0;}
        catch(Exception e){Console.WriteLine(e);return 1;}
    }
}
