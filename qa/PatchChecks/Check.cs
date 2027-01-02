// SPDX-License-Identifier: MPL-2.0
// Isolated regression against the supplied executable. All records are synthetic.
using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Reflection;
using System.Diagnostics;
using System.Threading;
using System.Net.Http;
using System.Threading.Tasks;
using Forestime;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media.Imaging;
using System.Windows.Media;
using System.Collections.Generic;
using Path=System.IO.Path;
class Check
{
    const BindingFlags B=BindingFlags.Static|BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic;
    static Type TypeOf(string name){return typeof(StateStore).Assembly.GetType("Forestime."+name,true);}
    static object Call(object o,string method,params object[] x){
        var type=o is string?TypeOf((string)o):o.GetType();
        return type.GetMethods(B).Single(m=>m.Name==method&&m.GetParameters().Length==x.Length)
           .Invoke(o is string?null:o,x);
    }
    static object Field(object o,string k){return o.GetType().GetField(k,B).GetValue(o);}
    static void Must(bool ok,string what){if(!ok)throw new Exception(what);}
    static bool Stale(string dir, bool serialize, int pass){
        var model=new SavedState();model.EnsureProjectBook();
        var store=new StateStore(dir);
        var work=new WorkStatistics(model.Work,TimeZoneInfo.Local);
        var start=DateTime.Today.AddHours(8).ToUniversalTime();
        var now=start.AddMinutes(25);
        string id=Guid.NewGuid().ToString("N");
        work.SelectCategory(3);
        Call(work,"RecordInterval",start,now,false,id,Guid.NewGuid().ToString("N"));
        Must(work.TotalTicks==WorkStatistics.TreeTicks && work.TreeCount==1,"minutes");
        var log=new ReviewLog(dir,Path.Combine(dir,"logs"),model.Work.ReviewId);
        Must(store.Save(model)&&log.Sync(work,now,false),"seed");
        Must((bool)Call(store,"QueueAutosave",model,log,now),"queue");
        if(serialize)Must((bool)Call(store,"WaitForSave"),"wait before edit");
        Must((long)Call(work,"ReclassifyTask",id,1)==WorkStatistics.TreeTicks,"category");
        Call(log,"CategoriesChanged");
        Must((bool)Call(store,"WaitForSave"),"flush");
        Must(store.Save(model)&&log.Sync(work,now,false),"save edited records");
        var row=File.ReadAllLines(log.AutomaticPath).Last().Split(',');
        var back=new StateStore(dir);var current=back.Load();
        var check=new WorkStatistics(current.Work,TimeZoneInfo.Local);
        Must(!back.WriteBlocked&&check.CategoryOnDay(DateTime.Today,1)==WorkStatistics.TreeTicks&&check.TreeCount==1,"primary store");
        var fresh=Path.Combine(dir,"manual.csv");
        log.Export(fresh,check,now,null);
        string[] right=File.ReadAllLines(fresh).Last().Split(',');
        Must(right[5]=="1500"&&right[7]=="0"&&right[10]=="1"&&right[12]=="0","fresh CSV control");
        bool mismatch=!row.SequenceEqual(right);
        if(pass==0){
            Console.WriteLine("waitBeforeEdit={0} state=business/1500s/1 oak; automatic CSV business/writing/oak/cherry={1}/{2}/{3}/{4}; new manual export={5}/{6}/{7}/{8}",serialize,row[5],row[7],row[10],row[12],right[5],right[7],right[10],right[12]);
        }
        Must(log.Sync(check,now,true)&&File.ReadAllLines(log.AutomaticPath).Last().Split(',').SequenceEqual(right),"forced rewrite");
        return mismatch;
    }
    static void Recovery(string dir){
        var store=new StateStore(dir);
        var m=new SavedState{DraftTask="preserve"};
        var a=new ScheduledPlan{Title="invalidItem"};
        var b=new ScheduledPlan{Title="readableItem",Requires=a.Id};
        m.Planner.Put(a);m.Planner.Put(b);
        Must(store.Save(m),"init");
        string path=Path.Combine(dir,"state.json");
        var bad=File.ReadAllText(path).Replace("\"Title\":\"invalidItem\"","\"Title\":\"\"");
        File.WriteAllText(path,bad,new UTF8Encoding(false));
        Must(!File.Exists(path+".bak"),"no backup setup");
        var r=new StateStore(dir);
        var clean=r.Load();
        Console.WriteLine("plan issue without .bak: WriteBlocked={0}; partial={1}; readable={2}; still references removed plan={3}; candidate={4}; can save={5}",r.WriteBlocked,Field(r,"Partial")!=null,clean.Planner.Items.Count,clean.Planner.Find(b.Id).Requires==a.Id,Field(r,"Candidate")!=null,r.Save(clean));
        Must(File.ReadAllText(path)==bad,"preserved original");
        var win=(Window)Call("StartupRecovery","Create",r);
        var save=Find<Button>(win).Single(x=>x.Name=="SaveReadable");
        var restore=Find<Button>(win).Single(x=>x.Name=="RestoreLocalCopy");
        var pass=Find<PasswordBox>(win).Single(x=>x.Name=="RescuePassword");
        Must(save.IsEnabled&&!restore.IsEnabled&&pass.Parent!=null,"recovery controls");
        var body=(FrameworkElement)win.Content;body.Measure(new Size(600,620));body.Arrange(new Rect(0,0,600,620));body.UpdateLayout();
        var bmp=new RenderTargetBitmap(600,620,96,96,PixelFormats.Pbgra32);bmp.Render(body);
        var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(bmp));
        using(var f=File.Create(Path.Combine(dir,"recovery.png")))png.Save(f);
        save.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Must(!win.IsVisible&&!restore.IsEnabled&&Field(r,"Candidate")!=null&&File.ReadAllText(path)==bad,"save only no replacement");
        Must(((string[])Call(r,"AffectedItems")).Single()=="readableItem","visible dependency");
        string candidate=(string)Field(r,"CandidateFile");
        Must(File.Exists(candidate)&&File.Exists(Path.Combine(Path.GetDirectoryName(candidate),"quarantine.json")),"quarantine");
        File.AppendAllText(candidate," ");
        Rejected(()=>Call(r,"RestoreSelected"),"candidate changed");
        Call(r,"StageReadable");
        File.AppendAllText(path," ");
        Rejected(()=>Call(r,"RestoreSelected"),"original changed");
        r.Load();Call(r,"StageReadable");Call(r,"RestoreSelected");
        var recovered=r.Load();
        Must(!r.WriteBlocked&&recovered.Planner.Items.Count==1&&recovered.DraftTask=="preserve"&&recovered.Planner.Find(b.Id).Requires==a.Id,"recover readable copy");
        Must(Directory.EnumerateFiles(dir,"state.original.json",SearchOption.AllDirectories).Any(s=>File.ReadAllText(s)==bad+" "),"corrupt original preserved");
        win.Close();
        File.WriteAllText(path,bad);
        File.WriteAllText(path+".bak",bad);
        r.Load();
        Must(r.WriteBlocked&&Field(r,"Candidate")==null,"both broken");
        Call(r,"StageReadable");Must(File.ReadAllText(path+".bak")==bad,"bad backup preserved");
        File.WriteAllText(path,bad.Replace("\"Version\":1","\"Version\":77"));
        r.Load();Rejected(()=>Call(r,"StageReadable"),"unsupported format");
        File.WriteAllText(path,"{");r.Load();
        Rejected(()=>Call(r,"StageReadable"),"truncated file");
        var links=Call("MigrationCheck","Read",recovered);
        Must((int)Field(links,"MissingPrerequisite")==1,"missing prerequisite recorded");
        Console.WriteLine("PASS only verified recovery and quarantine, missing or broken backup, restart, changed files, newer/truncated refusal");
    }
    static IEnumerable<T> Find<T>(DependencyObject root)where T:class{
        if(root is T)yield return root as T;
        foreach(object item in LogicalTreeHelper.GetChildren(root))if(item is DependencyObject)
            foreach(var match in Find<T>((DependencyObject)item))yield return match;
    }
    static void Rejected(Action test,string note){
        try{test();}catch(TargetInvocationException err){
            var e=err.InnerException;
            if(e is InvalidDataException||e is IOException||e is System.Security.Cryptography.CryptographicException||
                e.GetType().Name=="MimoProblem")return;throw;
        }
        throw new Exception("Unexpected acceptance "+note);
    }
    static void Encrypted(string dir){
        Directory.CreateDirectory(dir);
        var path=Path.Combine(dir,"state.json");
        var file=Path.Combine(dir,"test.ftsafe");
        var prior=new SavedState {DraftTask="new machine",DiaryForAi=true,ShareDiary=true};
        prior.Digests.Automatic=true;
        var bytes=(byte[])Call("DataTransfer","PortableWork",prior,null,false,dir,false);
        byte[] key=Encoding.UTF8.GetBytes("synthetic-test-01");
        Call("PortableArchive","Save",file,key,bytes);
        File.WriteAllText(path,"{");
        var store=new StateStore(dir);store.Load();
        var hash=Call(store,"BeginEncrypted",file);
        Rejected(()=>Call("StartupRecovery","InspectWork",file,Encoding.UTF8.GetBytes("unrelated-pass")),"wrong pass");
        var info=Call("StartupRecovery","InspectWork",file,key);
        Call(store,"SelectEncrypted",file,hash,info);
        var orig=File.ReadAllBytes(file);var modified=(byte[])orig.Clone();modified[modified.Length-1]^=1;
        File.WriteAllBytes(file,modified);
        Rejected(()=>Call(store,"RestoreSelected"),"modified encrypted copy");
        Must(File.ReadAllText(path)=="{","unchanged after tamper");
        File.WriteAllBytes(file,orig);store.Load();
        Call(store,"SelectEncrypted",file,hash,info);Call(store,"RestoreSelected");
        var restored=store.Load();
        Must(restored.DraftTask=="new machine"&&!restored.DiaryForAi&&!restored.ShareDiary&&!restored.Digests.Automatic&&restored.Digests.NumbersOnly,"safe restored permissions");
        var other=Path.Combine(dir,"other.ftsafe");
        Call("PortableArchive","Save",other,key,Encoding.UTF8.GetBytes("{\"test\":\"other\"}"));
        Rejected(()=>Call("StartupRecovery","InspectWork",other,key),"non-work file");
        Console.WriteLine("PASS encrypted work rescue and refusal of invalid password, wrong content and tampering");
    }
    static void Privacy(string dir){
        Directory.CreateDirectory(dir);
        var key=Path.Combine(dir,"sample.dpapi");
        Call("LocalFiles","SaveSecret",key,"test-only");
        Rejected(()=>Call("LocalFiles","SaveSecret",key,new string('a',35000)),"secret bounds");
        Must((string)Call("LocalFiles","ReadSecret",key)=="test-only","existing value preserved");
        foreach(var input in new[]{@"{""records"":""Authorization: Bearer placeholder""}",@"{""records"":""abc"",""x"":1}",
            @"{""records"":{""homeLayout"":[]}}",@"{""records"":""{\u0022nATureNotes\u0022:\u0022xy\u0022}""}",
            "{\"records\":\"AP\u200bI_KEY=synthetic-secret\"}",@"{""records"":""\u0073\u006b-xxxxxxxxxxxxxxx""}"}){
            Rejected(()=>Call("TextBoundary","Validate",Enum.Parse(TypeOf("TextPurpose"),"Report"),input,"fixture-key"),"privacy fields");
        }
        Call("TextBoundary","Validate",Enum.Parse(TypeOf("TextPurpose"),"Report"),@"{""records"":""论文和小橘""}","fixture-key");
        var demo=new ScheduledPlan{Title="sample"};
        var earlier=(string)Call("PocketExchange","Stamp",demo);
        demo.Title="name changed";
        Must(earlier!=(string)Call("PocketExchange","Stamp",demo),"phone plan revision");
        string world="{\"format\":\"forestime-world\",\"version\":1,\"name\":\"Tea\",\"caption\":\"Garden\",\"theme\":\"mist\",\"seed\":3,\"objects\":[[\"pine\",1,1,1,\"Oak\"]]}";
        Must((string)Call("WorldDataCheck","Validate",world)=="Tea","world shape");
        Rejected(()=>Call("WorldDataCheck","Validate",world.Replace("\"pine\"","\"unknown\"")),"unknown shape");
        string mixed="{\"actions\":[{\"source\":1,\"next\":\"检查超时原因\",\"check\":\"保留记录\"},{\"source\":1,\"next\":\"已超时\",\"check\":\"不应显示\"}]}";
        var safe=(List<string>)Call("ReviewEvidence","Advice",mixed,1);
        Must(safe.Count==2&&safe.Last().Contains("略过")&&!safe.First().Contains("已超时"),"valid action retained only");
        Console.WriteLine("PASS credential bounds, escaped metadata, hidden credentials, unauthorized field and common words");
    }
    // Every entry must only open the preview. Use signals, never the user's display.
    static void LightEntrances(DesktopController owner, Window host){
        var signals=new List<string>();
        var panes=new List<Window>();
        owner.GetType().GetProperty("ShowLightFixture",B).SetValue(owner,new Action<string>(signals.Add),null);
        owner.GetType().GetProperty("PresentTool",B).SetValue(owner,new Action<Window,bool>((w,focus)=>{
            Must(!w.IsVisible,"hidden fixture");panes.Add(w);
        }),null);
        var view=(Button)host.FindName("LightButton");
        var engine=(TimerEngine)Field(owner,"engine");
        var tray=((System.Windows.Forms.NotifyIcon)Field(owner,"tray")).ContextMenuStrip;
        var mini=(System.Windows.Forms.ContextMenuStrip)Field(owner,"miniAppearanceMenu");
        Must(tray.Items.Count<=11 && !host.IsVisible && !engine.IsActive,"quiet startup");
        Must(System.Windows.Shell.WindowChrome.GetIsHitTestVisibleInChrome(view),"caption button interactive");
        var language=TypeOf("DisplayLanguage").GetField("Enabled",B);
        foreach(bool en in new[]{false,true,false}){
            owner.GetType().GetProperty("LanguageEnglish",B).SetValue(owner,en,null);
            language.SetValue(null,en);Call(owner,"RefreshLanguage");
            Must(((TextBlock)host.FindName("LightCaption")).Text==(en?"Light":"调光"),"translated light caption");
            Must(System.Windows.Automation.AutomationProperties.GetName(view)==(en?"Display brightness and warmth":"屏幕调光与色温"),"accessible caption");
            var buttonName=en?"Display brightness…":"屏幕调光…";
            Must(tray.Items["TrayLight"].Text==buttonName && mini.Items["MiniLight"].Text==buttonName,"translated menus");
            signals.Clear();
            view.RaiseEvent(new RoutedEventArgs(Button.ClickEvent,view));
            tray.Items["TrayLight"].PerformClick();
            mini.Items["MiniLight"].PerformClick();
            host.Dispatcher.Invoke(new Action(()=>{}),System.Windows.Threading.DispatcherPriority.Background);
            Call(owner,"OpenFinder");
            var finder=panes.Last();
            var search=Find<TextBox>(finder).First(x=>x.Name=="FeatureSearch");
            foreach(string term in new[]{"森时调光","调光","远程兼容","远程","remote desktop","brightness","dimmer"}){
                search.Text=term;
                Must(Find<Button>(finder).Any(x=>x.Name=="FindLight"),"find light "+term);
            }
            Find<Button>(finder).Single(x=>x.Name=="FindLight").RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            Call(owner,"OpenAppearance");
            var style=panes.Last();
            Find<Button>(style).Single(x=>x.Name=="AppearanceLight").RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
            style.Close();
            Must(signals.Count==5&&signals.All(x=>x==(en?"--en":"--zh"))&&!engine.IsActive,"preview only");
            tray.Items["TrayRestoreLight"].PerformClick();
            host.Dispatcher.Invoke(new Action(()=>{}),System.Windows.Threading.DispatcherPriority.Background);
            Must(signals.Count==6&&signals.Last()=="--restore","explicit restore only");
        }
        signals.Clear();
        ((Button)host.FindName("StartButton")).RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Must(engine.IsWorking,"timer active");
        view.RaiseEvent(new RoutedEventArgs(Button.ClickEvent,view));
        Must(signals.Count==1&&engine.IsWorking,"light during work");
        ((Button)host.FindName("BreakButton")).RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
        Must(engine.IsBreak,"rest active");
        view.RaiseEvent(new RoutedEventArgs(Button.ClickEvent,view));
        Must(signals.Count==2&&signals.All(x=>x=="--zh")&&engine.IsBreak&&!host.IsVisible,"light during rest");
        Console.WriteLine("PASS light entry through header, tray, mini, search and appearance, zh/en, work and rest, explicit restore only");
    }
    static void Life(string dir){
        var parent=new Window();
        var p=NewPane(parent);var v=(Window)Field(p,"View");var child=(Window)Field(NewPane(v),"View");
        int closed=0;v.Closed+=delegate{closed++;};child.Closed+=delegate{closed++;};
        Call("ToolPane","CloseLinked",parent,null);Call("ToolPane","CloseLinked",parent,null);
        Must(closed==2&&!child.IsVisible&&!v.IsVisible,"linked cleanup");
        parent.Close();Console.WriteLine("PASS linked windows closed exactly once");
        Directory.CreateDirectory(dir);
        var state=new StateStore(dir);
        Must(state.Save(new SavedState{SoundEnabled=false,HideDiaryPrompt=true}),"fixture ready");
        using(var lease=InstanceLease.TryAcquire(dir))
        using(var owner=new DesktopController(Application.Current,state,lease,Path.Combine(dir,"logs"),n=>Path.Combine(dir,n))){
            var shell=Field(owner,"shell");var window=(Window)Field(owner,"window");
            var body=(FrameworkElement)window.Content;
            foreach(int width in new[]{1060,680,720,1280}){
                body.Measure(new Size(width,480));body.Arrange(new Rect(0,0,width,480));body.UpdateLayout();
                Call(shell,"Reflow");body.UpdateLayout();
                var header=(Grid)window.FindName("ShellHeader");
                Must((header.RowDefinitions[1].Height.Value>0)==(width<800)&&!window.IsVisible,"header reflow "+width);
            }
            LightEntrances(owner,window);
            Console.WriteLine("PASS narrow and wide shell transition, no screen activated");
        }
    }
    static object NewPane(Window parent){
        return Activator.CreateInstance(TypeOf("ToolPane"),B,null,new object[]{parent,"test",450,450,null},null);
    }
    static void Light(string dir){
        string target=null;
        Action<string> neverLaunch=x=>target=x;
        Call("LightLink","Load",dir,neverLaunch);Must(target!=null,"clean extraction");
        var tmp=Path.Combine(Path.GetDirectoryName(target),Guid.NewGuid().ToString("N")+".tmp");
        File.WriteAllText(tmp,"fixture only");
        target=null;
        Call("LightLink","Load",dir,neverLaunch);Must(target!=null&&File.Exists(tmp),"fresh temporary left alone");
        File.SetLastWriteTimeUtc(tmp,DateTime.UtcNow.AddDays(-3));target=null;
        Call("LightLink","Load",dir,neverLaunch);Must(target!=null&&!File.Exists(tmp),"stale temporary removed");
        var unexpected=Path.Combine(Path.GetDirectoryName(target),"foreign.txt");File.WriteAllText(unexpected,"test");target=null;
        Rejected(()=>Call("LightLink","Load",dir,neverLaunch),"foreign content");
        Must(target==null&&File.Exists(unexpected),"no launch / no unrelated deletion");
        Console.WriteLine("PASS Light stale, fresh and unknown files with simulated open only");
    }
    static void Advice(){
        foreach(var act in new[]{"先练一次","先做一次练习","下一次先核对目录","分三天核对","先写2行","检查超时原因","核对原始记录"}){
            string input="{\"actions\":[{\"source\":1,\"next\":\""+act+"\",\"check\":\"留下检查清单\"}]}";
            try{Call("ReviewEvidence","Advice",input,1);Console.WriteLine("accepted: "+act);}
            catch(TargetInvocationException){throw new Exception("normal advice filtered: "+act);}
        }
    }
    sealed class SpeechMock : HttpMessageHandler
    {
        public readonly List<string> Keys=new List<string>();
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken token)
        {
            Must(request.RequestUri.AbsoluteUri=="https://openrouter.ai/api/v1/audio/speech" &&
                 request.Headers.Authorization.Scheme=="Bearer","speech request");
            Keys.Add(request.Headers.Authorization.Parameter);
            var bytes=new byte[4800];bytes[0]=64;
            var result=new HttpResponseMessage(System.Net.HttpStatusCode.OK){Content=new ByteArrayContent(bytes)};
            result.Content.Headers.ContentType=new System.Net.Http.Headers.MediaTypeHeaderValue("audio/pcm");
            return Task.FromResult(result);
        }
    }

    static void VoiceRequests()
    {
        var handler=new SpeechMock();
        using(var client=(HttpClient)Call("SageRouter","CreateClient",handler)){
            Must(client.Timeout.TotalSeconds==35 && client.MaxResponseContentBufferSize==90*48000,"unchanged voice limits");
            foreach(var key in new[]{"fixture-voice-1","fixture-voice-2"}){
                var response=(Task<byte[]>)Call("SageRouter","SendVoice",client,key,"{}",false,CancellationToken.None);
                Must(response.GetAwaiter().GetResult().Length>4800,"mock voice reply");
                Must(client.DefaultRequestHeaders.Authorization==null,"no shared authorization");
            }
            Must(handler.Keys.SequenceEqual(new[]{"fixture-voice-1","fixture-voice-2"}),"per-request keys");
            var cancelled=(Task<byte[]>)Call("SageRouter","SpeakAsync","fixture-voice-1","zh-CN-Bo","林间清风",false,new CancellationToken(true),handler);
            try{cancelled.GetAwaiter().GetResult();throw new Exception("expected cancellation");}
            catch(OperationCanceledException){}
            Must(handler.Keys.Count==2,"cancel before send");
        }
        Console.WriteLine("PASS isolated speech headers, response, cancellation and fixed limits");
    }

    [STAThread] static int Main(string[] a){
        var app=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
        Console.OutputEncoding=Encoding.UTF8;
        try{
            var outDir=a[0];Console.WriteLine("Version "+typeof(StateStore).Assembly.GetName().Version);
            int tests=12;
            foreach(bool serial in new[]{false,true}){
                int count=0;
                for(int i=0;i<tests;i++)if(Stale(Path.Combine(outDir,"log"+serial+i),serial,i))++count;
                Must(count==0,"stale automatic CSV");Console.WriteLine("waitBeforeEdit={0} stale={1}/{2} synthetic orderings",serial,count,tests);
            }
            Recovery(Path.Combine(outDir,"recovery"));
            Light(Path.Combine(outDir,"light"));
            VoiceRequests();Advice();Privacy(Path.Combine(outDir,"guard"));Encrypted(Path.Combine(outDir,"unlock"));Life(outDir);
            Console.WriteLine("PASS patch regressions");return 0;
        }catch(Exception ex){Console.WriteLine(ex);return 1;}
    }
}
