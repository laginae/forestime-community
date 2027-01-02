// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Collections.Generic;
using System.Runtime.Remoting.Proxies;
using System.Runtime.Remoting.Messaging;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Forestime;

class SageHostChecks {
    static Assembly asm=typeof(DesktopController).Assembly;
    static Type T(string name){return asm.GetType("Forestime."+name,true);}
    const BindingFlags F=BindingFlags.Public|BindingFlags.NonPublic|BindingFlags.Instance|BindingFlags.Static;
    static object Run(object o,string name,params object[] args){
        var t=o as Type??o.GetType();var m=t.GetMethods(F).Single(p=>p.Name==name&&p.GetParameters().Length==args.Length);
        try{return m.Invoke(o is Type?null:o,args);}
        catch(TargetInvocationException ex){throw ex.InnerException;}
    }
    static object New(Type t,params object[] a){return Activator.CreateInstance(t,F,null,a,null);}
    static object Get(object o,string name){
        var t=o as Type??o.GetType();
        var f=t.GetField(name,F);return f==null?t.GetProperty(name,F).GetValue(o,null):f.GetValue(o is Type?null:o);
    }
    static void Set(object o,string name,object v){
        var f=o.GetType().GetField(name,F);if(f!=null)f.SetValue(o,v);else o.GetType().GetProperty(name,F).SetValue(o,v,null);
    }
    static int tests;
    static void Verify(bool ok,string why){if(!ok)throw new Exception(why);tests++;}
    static bool Reject(Action f){try{f();return false;}catch{return true;}}
    static JavaScriptSerializer js=new JavaScriptSerializer();
    static string root;
    static string Sub(string name){string x=Path.Combine(root,name);Directory.CreateDirectory(x);return x;}
    static void Secret(string dir,string file,object record){Run(T("LocalFiles"),"SaveSecret",Path.Combine(dir,file),js.Serialize(record));}
    const string PathsFile="sage-paths.dpapi", VoiceFile="sage-voices.protected";
    static List<PlantedTree> Forest(int count) {
        return Enumerable.Range(0,count).Select(i=>new PlantedTree{Day="2026-08-09",Species=i%4,Category=i%4,
            PlantedUtc=i==0?0:new DateTime(2026,8,9,0,0,0,DateTimeKind.Utc).AddMinutes(i).Ticks}).ToList();
    }
    static string Key(PlantedTree t,int index){return t.Day+"/"+(t.PlantedUtc==0?"i"+index:"t"+t.PlantedUtc);}
    static object LoadPath(string dir,int n){return Run(T("SagePaths"),"Load",dir,n);}
    static int[] Route(object p,int who,List<PlantedTree> trees){return (int[])Run(p,"Route",who,trees);}
    static bool Open(object p,int who,List<PlantedTree> trees){return (bool)Run(p,"Open",who,trees);}
    static void Paths(){
        var trees=Forest(180);
        int[] targets={12,36,72,120,180};
        Verify(((int[])Get(T("SagePaths"),"Goals")).SequenceEqual(targets),"all five thresholds");
        foreach(int n in new[]{0,11,12,35,36,71,72,119,120,179,180,181,500})
            Verify((int)Get(LoadPath(Sub("threshold-"+n),n),"Earned")==targets.Count(target=>n>=target),"correct threshold "+n);
        var dir=Sub("first-choice");object p=LoadPath(dir,12);
        Verify(!Open(p,-1,trees)&&!Open(p,5,trees),"reject invalid people");
        Verify(Open(p,4,trees)&&!Open(p,4,trees)&&!Open(p,0,trees),"first token and duplicate denied");
        Verify(Route(p,4,trees).SequenceEqual(Enumerable.Range(0,12)),"Kant first route");
        Run(p,"Write",dir);
        p=LoadPath(dir,180);
        foreach(int i in new[]{2,3,1,0})Verify(Open(p,i,trees),"open remaining "+i);
        Run(p,"Write",dir);
        Verify(((List<int>)Get(LoadPath(dir,180),"Guests")).SequenceEqual(new[]{4,2,3,1,0}),"persisted arbitrary order");
        var legacy=Sub("legacy-paths");
        int[] ids={3,1,0,2};
        var trails=targets.Take(4).Select(end=>Enumerable.Range(end-12,12).Select(i=>Key(trees[i],i)).ToArray()).ToArray();
        Secret(legacy,PathsFile,new{Version=1,Earned=4,Guests=ids,Trails=trails});
        string path=Path.Combine(legacy,PathsFile);var before=File.ReadAllBytes(path);
        var previous=LoadPath(legacy,179);
        Verify(File.ReadAllBytes(path).SequenceEqual(before),"reading an old path does not rewrite it");
        Verify(!Open(previous,4,trees),"179 trees no fifth token");
        var migrated=LoadPath(legacy,180);
        Verify((int)Get(migrated,"Earned")==5&&Open(migrated,4,trees),"activate fifth token at 180");
        Run(migrated,"Write",legacy);
        migrated=LoadPath(legacy,180);
        for(int j=0;j<ids.Length;j++)Verify(Route(migrated,ids[j],trees).SequenceEqual(Enumerable.Range(targets[j]-12,12)),"old route retained "+j);
        Verify(Route(migrated,4,trees).SequenceEqual(Enumerable.Range(168,12)),"fifth route from trees 169–180");
        var changed=trees.Take(179).Reverse().ToList();
        Verify(Route(migrated,4,changed)[11]==-1&&Route(migrated,4,changed)[0]==10,"reordered and removed tree");
        Verify(Route(migrated,3,changed)[0]==-1,"old index does not bind by guess");
        foreach(object broken in new object[]{
           new{Version=1,Earned=5,Guests=ids,Trails=trails},
           new{Version=1,Earned=4,Guests=new[]{4,1,0,2},Trails=trails},
           new{Version=2,Earned=5,Guests=new[]{4,1,4,2},Trails=trails},
           new{Version=2,Earned=5,Guests=new[]{4,1,0,2},Trails=new[]{new[]{"invalid"}}},
           new{Version=2,Earned=1,Guests=new[]{4},Trails=new[]{Enumerable.Repeat("not-a-tree",12).ToArray()}},
           new{Version=99,Earned=4,Guests=ids,Trails=trails}}){
           Secret(legacy,PathsFile,broken);before=File.ReadAllBytes(path);
           Verify(Reject(()=>LoadPath(legacy,180))&&File.ReadAllBytes(path).SequenceEqual(before),"invalid path preserved");
        }
        File.WriteAllBytes(path,new byte[]{1,2,3});
        Verify(Reject(()=>LoadPath(legacy,180))&&File.ReadAllBytes(path).Length==3,"corrupt path stays unchanged");
    }
    static string[] Z={"zh-CN-Wei","苏打","Dean","冰糖"},E={"en-GB-Emily","en-US-Grant","Milo","mimo_default"};
    static string token=Guid.NewGuid().ToString("N");
    static object LoadVoices(string dir){return Run(T("SageVoiceOptions"),"Load",dir);}
    static void Voices(){
        var dir=Sub("legacy-voice");string path=Path.Combine(dir,VoiceFile);
        Secret(dir,VoiceFile,new{Schema=1,Zh=Z,En=E,PrivateKey=token,ShareRestKey=false});
        var before=File.ReadAllBytes(path);var choices=LoadVoices(dir);
        Verify(File.ReadAllBytes(path).SequenceEqual(before),"voice migration stays in memory");
        Verify((int)Get(choices,"Schema")==2&&!(bool)Get(choices,"ShareRestKey")&&(string)Get(choices,"PrivateKey")==token,"independent key and flag retained");
        Verify(((string[])Get(choices,"Zh")).SequenceEqual(Z.Concat(new[]{"mimo_default"}))&&
            ((string[])Get(choices,"En")).SequenceEqual(E.Concat(new[]{"mimo_default"})),"old voices, two defaults");
        ((string[])Get(choices,"Zh"))[4]="zh-CN-Bo";((string[])Get(choices,"En"))[4]="en-GB-Harry";
        Verify((bool)Run(choices,"Save",dir),"save five voices");
        var second=LoadVoices(dir);
        Verify((string)Run(second,"Selected",4,true)=="en-GB-Harry"&&(string)Run(second,"Selected",4,false)=="zh-CN-Bo","custom choices persist");
        Verify(!Encoding.UTF8.GetString(File.ReadAllBytes(path)).Contains(token),"test credential not plaintext");
        foreach(object invalid in new object[]{
           new{Schema=1,Zh=Z.Take(3).ToArray(),En=E,PrivateKey="",ShareRestKey=true},
           new{Schema=1,Zh=Z,En=E.Concat(new[]{"Dean"}).ToArray(),PrivateKey="",ShareRestKey=false},
           new{Schema=2,Zh=Z,En=E,PrivateKey="",ShareRestKey=false},
           new{Schema=2,Zh=Z.Concat(new[]{"en-GB-Harry"}).ToArray(),En=E.Concat(new[]{"Dean"}).ToArray(),PrivateKey="",ShareRestKey=true},
           new{Schema=99,Zh=Z,En=E,PrivateKey="",ShareRestKey=true}}){
            Secret(dir,VoiceFile,invalid);before=File.ReadAllBytes(path);
            Verify(Reject(()=>LoadVoices(dir))&&!(bool)Run(second,"Save",dir)&&before.SequenceEqual(File.ReadAllBytes(path)),"invalid voice file protected");
        }
    }
    sealed class TestSurface:RealProxy {
       public readonly List<string> Events=new List<string>();
       public TestSurface():base(T("IWalkSurface")){}
       public override IMessage Invoke(IMessage req){
          var msg=(IMethodCallMessage)req;
          if(msg.MethodName=="Post")Events.Add((string)msg.Args[0]);
          object val=msg.MethodName=="get_CoachOnly"?(object)false:null;
          return new ReturnMessage(val,null,0,msg.LogicalCallContext,msg);
       }
       public string State(){return Convert.ToString(js.Deserialize<Dictionary<string,object>>(Events.Last())["state"]);}
    }
    static IEnumerable<TElement> Controls<TElement>(DependencyObject root)where TElement:DependencyObject {
        if(root is TElement)yield return (TElement)root;
        foreach(object o in LogicalTreeHelper.GetChildren(root))if(o is DependencyObject)
            foreach(var item in Controls<TElement>((DependencyObject)o))yield return item;
    }
    static void Hit(Window w,string name){
        var b=Controls<Button>(w).First(x=>x.Name==name);
        Verify(b.IsEnabled,name+" enabled");b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent,b));
    }
    static void Snap(Window w,string file){
        var el=(FrameworkElement)w.Content;var size=new Size(w.Width,w.Height);
        el.Measure(size);el.Arrange(new Rect(size));el.UpdateLayout();
        var bmp=new RenderTargetBitmap((int)w.Width,(int)w.Height,96,96,PixelFormats.Pbgra32);
        bmp.Render(el);var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(bmp));
        using(var s=File.Create(Path.Combine(root,file+".png")))png.Save(s);
        Verify(!w.IsVisible,"hidden only "+file);
    }
    static void WindowProbe(Application app,bool english,bool corrupt){
        string label=(english?"en":"zh")+(corrupt?"-damaged":"");
        string dir=Sub(label);string file=Path.Combine(dir,VoiceFile);
        if(english)File.WriteAllText(Path.Combine(dir,"interface-language.txt"),"en");
        if(corrupt)File.WriteAllBytes(file,new byte[]{4,8,2,1});
        else Secret(dir,VoiceFile,new{Schema=1,Zh=Z,En=E,PrivateKey="",ShareRestKey=true});
        var prior=File.ReadAllBytes(file);
        using(var lease=InstanceLease.TryAcquire(dir)){
            var store=new StateStore(dir);
            var state=new SavedState{SoundEnabled=false,HideDiaryPrompt=true,AutoBreak=false};
            state.Work.Trees=Forest(12);state.Work.Days["2026-08-09"]=new long[]{300*TimeSpan.TicksPerMinute,0,0,0};
            Verify(store.Save(state),"save synthetic state");
            using(var c=new DesktopController(app,store,lease,Path.Combine(dir,"logs"),n=>Path.Combine(dir,n))){
                var windows=new List<Window>();
                Set(c,"PresentTool",new Action<Window,bool>((w,q)=>{Verify(!w.IsVisible,"offscreen presentation");windows.Add(w);}));
                var main=(Window)Get(c,"window");
                if(!corrupt){
                    var w=New(typeof(DesktopController).GetNestedType("WalkSession",F));
                    var wrap=new TestSurface();var surf=wrap.GetTransparentProxy();
                    Set(w,"View",new Window());Set(w,"Ready",true);Set(w,"Rendered",true);Set(w,"AtlasSent",true);Set(w,"Revision",31);
                    Set(w,"Surface",surf);Set(w,"Catalogue",New(T("WalkCatalogue"),Get(c,"settings"),Get(c,"work"),31));Set(c,"walk",w);
                    Action<string> send=message=>Run(c,"ReceiveWalk",w,message);
                    send("sagevoice|4|status|");Verify(wrap.State()=="error"&&Get(c,"sageConversation")==null,"locked voice rejected");
                    send("sage|show|31|4");
                    Verify((int)Get(w,"SageGuest")==4&&!(bool)Run(c,"SageAvailable",4),"Kant can be selected without unlocking");
                    send("sage|enter|30|4");Verify(!(bool)Run(c,"SageAvailable",4),"stale revision blocked");
                    Set(w,"InBreak",true);send("sage|enter|31|4");
                    Verify(((List<int>)Get(LoadPath(dir,12),"Guests")).Count==0,"no token spent by a late break command");
                    Set(w,"InBreak",false);
                    send("sage|enter|31|4");Verify((bool)Run(c,"SageAvailable",4),"Kant opens on first token");
                    send("sage|enter|31|4");Verify(((List<int>)Get(Get(w,"Sages"),"Guests")).Count==1,"revisit free");
                    send("sagevoice|4|status|");Verify(wrap.State()=="ready"&&Get(c,"sageConversation")!=null,"handshake available");
                    var ready=js.Deserialize<Dictionary<string,object>>(wrap.Events.Last());
                    Verify((int)ready["sage"]==4&&!(bool)ready["available"]&&!(bool)ready["canRead"],"offline unknown credential");
                    string noKey=(string)Run(T("SageVoiceOptions"),"Translate","请在「AI 工作总结 → 连接设置」配置文本服务，或继续看离线问答。");
                    string withKey=(string)Run(T("SageVoiceOptions"),"Translate","将发送问题及最近三轮问答。录音确认后上传给 MiMo。可能计费。");
                    Verify(noKey.Contains("offline")&&withKey.Contains("three recent turns")&&!withKey.Contains("failed"),"English ready and missing-key status");
                    int count=wrap.Events.Count;
                    send("sagevoice|5|status|");send("sage|enter|31|5");Verify(wrap.Events.Count==count,"person 5 forbidden");
                    Set(c,"desktopQuiet",true);
                    foreach(string op in new[]{"record","read","readzh","transcribe"}){
                        send("sagevoice|4|"+op+"|probe");Verify(wrap.State()=="cancelled","quiet blocks "+op);
                    }
                    send("sagevoice|0|status|");Verify(wrap.State()=="error"&&Get(c,"sageConversation")==null,"cross-person not allowed");
                    send("sagevoice|4|status|");send("sagevoice|4|cancel|");Verify(Get(c,"sageConversation")==null,"cancel clears context");
                    Set(w,"InBreak",true);send("sagevoice|4|status|");Verify(wrap.State()=="error","expired break denied");
                    Set(w,"InBreak",false);send("sage|close");
                    Verify(Get(w,"Sages")==null&&!wrap.Events.Any(s=>s.Contains(token)),"no private data in bridge");
                    Run(c,"CloseWalk");
                }
                Run(c,"OpenSageVoices",main);var pane=windows.Last();
                var select=Controls<ComboBox>(pane).First(b=>b.Name=="SageVoiceLocale");
                var all=Enumerable.Range(0,5).Select(i=>Controls<ComboBox>(pane).Single(b=>b.Name=="VoiceChoice"+i)).ToArray();
                Verify(all.Length==5&&Controls<Button>(pane).Count(b=>b.Name.StartsWith("SagePreview"))==5,"five selectors and samples");
                Verify(Controls<TextBlock>(pane).Any(b=>b.Text==(english?"Kant":"康德")),"person visible");
                Snap(pane,label+"-voices");
                Verify(prior.SequenceEqual(File.ReadAllBytes(file)),"no write on open");
                if(!corrupt){
                    Set(c,"desktopQuiet",true);Hit(pane,"SagePreview4");
                    Verify(Get(c,"voicePreview")==null&&Get(c,"previewPlayer")==null,"quiet time prevents sample");
                    select.SelectedIndex=0;
                    Verify(all[0].SelectedItem.ToString().Contains("Wei"),"Mandarin first migration");
                    all[4].SelectedIndex=0;select.SelectedIndex=1;
                    all[4].SelectedIndex=Array.FindIndex(all[4].Items.Cast<string>().ToArray(),x=>x.Contains("Harry"));
                    Verify(all[0].SelectedItem.ToString().Contains("Emily"),"English first migration");
                    Hit(pane,"SaveSageVoices");
                    var stored=LoadVoices(dir);
                    Verify((string)Run(stored,"Selected",4,true)=="en-GB-Harry"&&(string)Run(stored,"Selected",4,false)=="白桦","bilingual independent custom voice");
                    Hit(pane,"ResetSageVoices");Hit(pane,"SaveSageVoices");
                    stored=LoadVoices(dir);
                    Verify((string)Run(stored,"Selected",4,true)=="mimo_default"&&(string)Run(stored,"Selected",4,false)=="白桦","reset one language only");
                    select.SelectedIndex=0;Hit(pane,"ResetSageVoices");select.SelectedIndex=english?1:0;
                    Verify(all.Select(b=>b.SelectedIndex).Distinct().Count()==5,"five distinct factory settings");
                    Snap(pane,label+"-defaults");
                }else{
                    Verify(!Controls<Button>(pane).First(b=>b.Name=="SaveSageVoices").IsEnabled,"damaged file cannot be replaced");
                }
                pane.Close();Verify(!main.IsVisible&&windows.All(win=>!win.IsVisible),"no UI shown");
            }
        }
        if(corrupt)Verify(prior.SequenceEqual(File.ReadAllBytes(file)),"damaged file untouched");
    }
    sealed class Sim:HttpMessageHandler {
       public int Calls;
       public Dictionary<string,object> body;
       public string Instruction;
       protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage m,CancellationToken ct){
           Calls++;
           string text=await m.Content.ReadAsStringAsync();
           Verify(!text.Contains(token)&&m.Headers.GetValues("api-key").Single()==token,"synthetic key excluded from body");
           body=js.Deserialize<Dictionary<string,object>>(text);
           var frames=(System.Collections.ArrayList)body["messages"];
           Instruction=(string)((Dictionary<string,object>)frames[0])["content"];
           object message=body.ContainsKey("audio")?(object)new{audio=new{data=Convert.ToBase64String(Wave())}}:new{content="A modern reply."};
           return new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(js.Serialize(new{choices=new[]{new{message,finish_reason="stop"}}}),Encoding.UTF8,"application/json")};
       }
       static byte[] Wave(){
           using(var m=new MemoryStream())using(var b=new BinaryWriter(m)){
               b.Write(0x46464952);b.Write(36+9600);b.Write(0x45564157);b.Write(0x20746D66);b.Write(16);b.Write((short)1);b.Write((short)1);
               b.Write(16000);b.Write(32000);b.Write((short)2);b.Write((short)16);b.Write(0x61746164);b.Write(9600);
               for(int i=0;i<4800;i++)b.Write((short)(i==30?2000:0));
               return m.ToArray();
           }
       }
    }
    static void Messages(){
       var m=new Sim();
       using(var api=(IDisposable)New(T("SageMimo"),new Func<string>(()=>token),m)){
           foreach(bool en in new[]{false,true}){
              Set(api,"English",en);var memory=new List<KeyValuePair<string,string>>{new KeyValuePair<string,string>("old","memo")};
              var result=((Task<string>)Run(api,"AskAsync",4,en?"What can I know?":"我可以知道什么？",memory,CancellationToken.None)).GetAwaiter().GetResult();
              Verify(result=="A modern reply."&&m.Instruction.Contains(en?"Kant":"康德")&&m.Instruction.Contains(en?"Starry Study":"星穹书斋"),"Kant letter prompt");
              Verify(m.Instruction.Contains(en?"contemporary":"现代")&&m.Instruction.Contains(en?"autonomy":"自律")&&m.Instruction.Contains(en?"judgment":"判断"),"modern frame");
              byte[] wav=((Task<byte[]>)Run(api,"SpeakAsync","reading",4,null,CancellationToken.None,(bool?)en)).GetAwaiter().GetResult();
              Verify(wav.Length==9644&&m.Instruction.Contains(en?"standard English":"标准普通话"),"standard voice mock");
              Verify((string)((Dictionary<string,object>)m.body["audio"])["voice"]=="mimo_default","Kant default");
           }
           Verify(Reject(()=>((Task<string>)Run(api,"AskAsync",5,"test",new List<KeyValuePair<string,string>>(),CancellationToken.None)).GetAwaiter().GetResult()),"invalid person blocked");
           Verify(Reject(()=>((Task<byte[]>)Run(api,"SpeakAsync","test",5,null,CancellationToken.None,null)).GetAwaiter().GetResult()),"invalid voice id blocked");
           Verify(m.Calls==4,"only synthetic handler was used");
       }
    }
    [STAThread] static int Main(string[] args){
        try{
            Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY",null);
            root=args[0];
            Paths();Console.WriteLine("PASS tokens, paths and legacy data "+tests);
            Voices();Console.WriteLine("PASS voice settings "+tests);
            Messages();Console.WriteLine("PASS in-memory HTTP mocks "+tests);
            var app=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
            WindowProbe(app,false,false);WindowProbe(app,true,false);WindowProbe(app,false,true);
            Console.WriteLine("PASS Kant Windows host "+tests+" assertions. No real services or audio devices.");return 0;
        }catch(Exception ex){Console.Error.WriteLine(ex.ToString());return 1;}
    }
}
