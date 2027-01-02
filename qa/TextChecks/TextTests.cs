// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Reflection;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Threading;
using System.Threading.Tasks;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Web.Script.Serialization;
using Forestime;

class TextMain
{
    [STAThread] static int Main(string[] args)
    {
        Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY",null);
        Environment.SetEnvironmentVariable("DEEPSEEK_API_KEY","qa-env-not-active");
        try{JournalOffscreenTests.Route(new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown},args[0]);return 0;}
        catch(Exception e){Console.WriteLine(e);return 1;}
    }
}
static partial class JournalOffscreenTests
{
    const string M="qa-mi-key-434813",D="qa-deep-key-334774";
    sealed class FakeText:HttpMessageHandler
    {
        internal int Count,Code=200;
        internal string Uri,Body,Method,Auth,MiKey;
        internal string Content="{\"actions\":[{\"source\":0,\"next\":\"预留时间核对图注并记录图表校对结果\",\"check\":\"可查到对应清单\"}]}";
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage r,CancellationToken t)
        {
            Body=r.Content==null?null:await r.Content.ReadAsStringAsync();
            Auth=r.Headers.Authorization==null?null:r.Headers.Authorization.ToString();
            MiKey=r.Headers.Contains("api-key")?r.Headers.GetValues("api-key").Single():null;
            Uri=r.RequestUri.AbsoluteUri;Method=r.Method.Method;
            bool get=r.Method==HttpMethod.Get;
            string raw=Code!=200?"PRIVATE ERROR ECHO "+D:get?"{\"object\":\"list\",\"data\":[{\"id\":\"deepseek-flash\"}]}":
                new JavaScriptSerializer().Serialize(new{choices=new[]{new{finish_reason="stop",message=new{content=Content}}},usage=new{prompt_tokens=321,completion_tokens=42}});
            Interlocked.Increment(ref Count);
            return new HttpResponseMessage((HttpStatusCode)Code){Content=new StringContent(raw,Encoding.UTF8,"application/json")};
        }
        internal void Deep(int expected,bool get)
        {
            Check(Count==expected,"one request "+Count+"/"+expected);
            Check(Auth=="Bearer "+D&&MiKey==null,"dedicated authentication");
            Check(Uri=="https://api.deepseek.com/"+(get?"models":"chat/completions")&&Method==(get?"GET":"POST"),"pinned endpoint");
            if(get)Check(Body==null,"no records sent in connection test");
            else{
                Check(!Body.Contains(M)&&!Body.Contains(D)&&!Body.Contains("PRIVATE"),"redaction");
                Check(Body.Contains("deepseek-flash")&&Body.Contains("max_tokens")&&!Body.Contains("max_completion_tokens")
                    &&Body.Contains("json_object")&&Body.Contains("disabled"),"DeepSeek request format");
            }
        }
    }
    static void SetText(object o,string k,object v){o.GetType().GetField(k,internals).SetValue(o,v);}
    static object ReadText(object o,string k){return o.GetType().GetProperty(k,internals).GetValue(o,null);}
    static void ActivityRow(DesktopController d)
    {
        var coach=Field<object>(d,"coachHost");
        coach.GetType().GetProperty("TrainingEnabled",internals).SetValue(coach,true,null);
        Field<SavedState>(d,"settings").EnsureProjectBook().Flags.CoachEnabled=true;
        var log=ReadText(d,"Activities");
        Check((bool)Call(log,"SetEnabled",true,false),"private exercise journal enabled");
        var row=Activator.CreateInstance(typeof(DesktopController).Assembly.GetType("Forestime.ExerciseEntry"),true);
        DateTime at=DateTime.Today.AddHours(8);
        SetText(row,"Id","PRIVATE-ID");SetText(row,"ClipId","stand-scapula,stand-mini-squat,stand-arm-lift");
        SetText(row,"Title","PRIVATE-TITLE");SetText(row,"Kind","strength");SetText(row,"Source","standalone");SetText(row,"Playback","played");
        SetText(row,"StartedUtc",at.ToUniversalTime().Ticks);SetText(row,"EndedUtc",at.AddMinutes(9).ToUniversalTime().Ticks);
        SetText(row,"PlayedMs",530000L);SetText(row,"PlannedSteps",3);SetText(row,"PlayedSteps",2);SetText(row,"SkippedSteps",1);
        Check((bool)Call(log,"Record",row),"sample activity");
        var revision=Field<int>(Call(log,"Find","PRIVATE-ID"),"Revision");
        Check((bool)Call(log,"Confirm","PRIVATE-ID",revision,"done",8,0,"PRIVATE-NOTE"),"sample completion");
    }
    static Button Logical(DependencyObject host,string name)
    {
        var found=Look<Button>(host).FirstOrDefault(b=>b.Name==name);
        if(found==null)throw new Exception("missing "+name+": "+String.Join(", ",Look<Button>(host).Select(b=>b.Name)));
        return found;
    }
    static IEnumerable<T> Look<T>(DependencyObject host) where T:DependencyObject
    {
        if(host is T)yield return (T)host;
        foreach(var item in LogicalTreeHelper.GetChildren(host).OfType<DependencyObject>())
            foreach(var k in Look<T>(item))yield return k;
    }
    internal static void Route(Application app,string output)
    {
        var today=DateTime.Today;
        string id=today.ToString("yyyy-MM-dd");
        var initial=new SavedState{SoundEnabled=false,HideDiaryPrompt=true,DiaryForAi=true,StartOnPlans=true};
        initial.Work.Days[id]=new long[]{0,0,TimeSpan.FromMinutes(35).Ticks,0};
        initial.EnsureProjectBook().Flags.IncludeProjectsInAiReport=true;
        initial.Digests.Automatic=initial.Digests.Weekly=initial.Digests.Monthly=true;
        initial.Digests.Reports["2025-01-01"]=new DigestReport{RetryUtc=DateTime.UtcNow.AddDays(1).Ticks};
        initial.Notebook.Entries.Add(new TaskEntry{Id="fixture",Started=new DateTimeOffset(today.AddHours(8)),Ended=new DateTimeOffset(today.AddHours(9)),Outcome=NoteOutcome.Finished,Result="PRIVATE-WORK-NOTE"});
        WithController(app,Path.Combine(output,"isolated"),initial,delegate(DesktopController d,Window main,StateStore store){
            // 此用例显式驱动 CheckDigestSchedule。隔离真实时钟，避免晚上打开测试窗口
            // 时已到期的合成报告与单次密钥测试同时发往相同的模拟处理器。
            Field<System.Windows.Threading.DispatcherTimer>(d,"ticker").Stop();
            var panes=new List<Window>();QuietPresenter(d,panes);
            var handler=new FakeText();
            var f=typeof(DesktopController).GetField("digestClient",internals);
            f.SetValue(d,Activator.CreateInstance(f.FieldType,internals,null,new object[]{handler},null));
            var popup=(Window)Call(d,"EnsureDigestWindow",today);
            var tab=E<TabControl>(popup,"DigestTabs");tab.SelectedIndex=2;
            var provider=E<ComboBox>(popup,"TextProvider");
            var key=E<PasswordBox>(popup,"ApiKey");
            var generate=E<Button>(popup,"GenerateDigest");
            var save=E<Button>(popup,"StoreKey");
            var test=E<Button>(popup,"TestKey");
            var activate=E<Button>(popup,"SwitchProvider");
            var usage=E<TextBlock>(popup,"ProviderUsage");
            var status=E<TextBlock>(popup,"KeyTestMessage");
            string mi=Path.Combine(store.DirectoryPath,"mimo-key.dpapi"),deep=Path.Combine(store.DirectoryPath,"deepseek-key.dpapi");
            string state=Path.Combine(store.DirectoryPath,"state.json");
            var live=Field<SavedState>(d,"settings");
            Check(provider.SelectedIndex==0&&E<TextBlock>(popup,"ActiveService").Text.Contains("mimo-v2.6-pro"),"unchanged MiMo default");
            key.Password=M;Click(save);
            var original=File.ReadAllBytes(mi);
            key.Password="unsaved-mi";provider.SelectedIndex=1;
            Check(key.Password==""&&!generate.IsEnabled&&handler.Count==0,"selecting a service clears the other secret and does not activate or contact it");
            Click(test);
            Check(handler.Count==0&&!File.Exists(deep),"no cross service or environment fallback");
            key.Password=M;Click(test);Click(save);
            Check(!File.Exists(deep)&&handler.Count==0,"a known local MiMo key cannot be tested or saved as DeepSeek");
            key.Password=D;Click(test);PumpDigest(()=>test.IsEnabled);
            handler.Deep(1,true);Check(status.Text.Contains("deepseek-flash")&&!File.Exists(deep),"nonpersistent key test");
            Click(save);
            Check(File.ReadAllBytes(mi).SequenceEqual(original)&&key.Password.Length==0&&!Encoding.UTF8.GetString(File.ReadAllBytes(deep)).Contains(D),"two DPAPI stores");
            Check(store.Load().Digests.Automatic&&Field<string>(live.Digests,"TextProvider")==null&&handler.Count==1,"saving does not switch");
            Render(popup,Path.Combine(output,"before-switch.png"));
            Click(activate);
            Check(Field<string>(live.Digests,"TextProvider")=="DeepSeek","explicit activation");
            var after=store.Load();
            Check(!after.DiaryForAi&&!after.EnsureProjectBook().Flags.IncludeProjectsInAiReport&&after.Digests.NumbersOnly,"all previous consents cleared");
            Check(!after.Digests.Automatic&&!after.Digests.Weekly&&!after.Digests.Monthly&&after.Digests.Reports["2025-01-01"].RetryUtc==0,"no old schedule or pending retry transferred");
            Check(E<CheckBox>(main,"DiaryAiOption").Content.ToString().Contains("DeepSeek"),"new journal destination shown");
            Call(d,"CheckDigestSchedule",DateTime.UtcNow.AddDays(1));
            Check(handler.Count==1&&generate.IsEnabled,"no surprise scheduled request");
            tab.SelectedIndex=1;
            Check(E<TextBlock>(popup,"PreviewTarget").Text.Contains("deepseek-flash")&&!E<TextBox>(popup,"DigestPreview").Text.Contains("PRIVATE"),"preview destination and scope");
            Click(generate);PumpDigest(()=>generate.IsEnabled);
            handler.Deep(2,false);
            Check(store.Load().Digests.Reports[id].Model=="deepseek-flash"&&ReportBody(popup).Contains("DeepSeek 建议"),"report attribution");
            string prior=ReportBody(popup);
            tab.SelectedIndex=2;
            E<Expander>(popup,"ProviderDiagnostics").IsExpanded=true;
            Check(usage.Text.Contains("321")&&usage.Text.Contains("42")&&usage.Text.Contains("HTTP 200"),"metered usage");
            Render(popup,Path.Combine(output,"usage.png"));
            handler.Code=429;Click(generate);PumpDigest(()=>generate.IsEnabled);
            handler.Deep(3,false);
            Check(usage.Text.Contains("429")&&store.Load().Digests.Reports[id].Text.Contains("DeepSeek 建议"),"rate limited, no cross-provider retry, old report preserved");
            Check(!File.ReadAllText(state).Contains(D)&&!File.ReadAllText(state).Contains(M)&&!File.ReadAllText(state).Contains("ECHO"),"no secret or server payload in state");
            handler.Code=200;
            E<CheckBox>(popup,"IncludeTaskText").IsChecked=true;
            foreach(var name in new[]{"AutoDigest","AutoWeek","AutoMonth"})E<CheckBox>(popup,name).IsChecked=true;
            Click(E<Button>(popup,"SaveDigestSettings"));
            var again=store.Load();
            Check(again.Digests.Automatic&&again.Digests.Weekly&&again.Digests.Monthly&&!again.Digests.NumbersOnly,"DeepSeek grants survive restart");
            string old=Path.Combine(output,"older");Directory.CreateDirectory(old);
            File.Copy(state,Path.Combine(old,"state.json"));
            foreach(var name in new[]{"AutoDigest","AutoWeek","AutoMonth"})E<CheckBox>(popup,name).IsChecked=false;
            Click(E<Button>(popup,"SaveDigestSettings"));
            Click(PlanButton(main,"PlanAssistant"));
            var desk=panes.Last(); In<TextBox>(desk).Single(t=>t.Name=="AssistantGoal").Text="用两周时间完成观察报告";
            Click(ActionButton(desk,"三周"));Click(PlanButton(desk,"AssistantPreview"));
            Check(handler.Count==3&&Look<TextBlock>(desk).Any(x=>x.Text.Contains("deepseek-flash")),"plan recipient shown before sending");
            string week=WorkStatistics.WeekStart(today).AddDays(7).ToString("yyyy-MM-dd");
            handler.Content="{\"reason\":\"先完成可核对的图表，再开始写作。\",\"items\":[{\"title\":\"绘图与复核\",\"category\":3,\"start\":\""+week+"\",\"due\":\""+week+"\",\"minutes\":75,\"important\":true,\"steps\":[\"整理数据\",\"绘图并检查单位\"]}]}";
            Click(PlanButton(desk,"AssistantSend"));PumpDigest(()=>handler.Count>=4);
            handler.Deep(4,false);Check(store.Load().Planner.Items.Count==0,"draft not auto adopted"); desk.Close();
            Call(d,"OpenPlanChat");var chat=panes.Last();
            In<TextBox>(chat).Single(t=>t.Name=="ChatInput").Text="整理四份材料";
            Click(PlanButton(chat,"ChatSend"));var preview=panes.Last();
            Check(handler.Count==4&&Look<TextBlock>(preview).Any(x=>x.Text.Contains("deepseek-flash")),"chat recipient and preview");
            handler.Content="{}";
            Click(PlanButton(preview,"ChatConfirmSend"));PumpDigest(()=>handler.Count>=5);
            handler.Deep(5,false);chat.Close();
            ActivityRow(d);
            Call(d,"OpenActivityReview",today);
            var activity=panes.Last();
            handler.Content="{\"evidence\":\"T1\",\"action\":\"repeat\"}";
            Click(Logical(activity,"ActivityReviewSend"));PumpDigest(()=>handler.Count>=6);
            handler.Deep(6,false);Check(handler.Body.Contains("T1"),"activity evidence with no identifying details");activity.Close();
            d.GetType().GetMethod("OpenPersonalCoach",internals,null,new[]{typeof(DateTime),typeof(string)},null).Invoke(d,new object[]{today,"下周一三五，每次 5 分钟，徒手舒展。"});
            var coach=panes.Last();
            Click(Logical(coach,"CoachMimo"));
            Check(handler.Count==6&&Look<TextBlock>(coach).Any(x=>x.Text.Contains("deepseek-flash")),"coach recipient and preview");
            handler.Content="{}";
            Click(Logical(coach,"SendTraining"));PumpDigest(()=>handler.Count>=7);
            handler.Deep(7,false);Check(!handler.Body.Contains("下周一三五"),"coach sends a menu, not messages");coach.Close();
            Click(PlanButton(main,"PlanAssistant"));desk=panes.Last();
            In<TextBox>(desk).Single(t=>t.Name=="AssistantGoal").Text="再计划一次";
            Click(PlanButton(desk,"AssistantPreview"));
            var stale=PlanButton(desk,"AssistantSend");
            provider.SelectedIndex=0;
            Check(usage.Text.Contains("没有")&&!usage.Text.Contains("321"),"meters isolated per provider");
            Click(activate);Click(stale);
            Check(handler.Count==7&&Field<string>(live.Digests,"TextProvider")==null,"switch invalidates older approval");
            desk.Close();
            provider.SelectedIndex=1;
            Click(activate);Click(E<Button>(popup,"ForgetKey"));
            Check(File.Exists(mi)&&!File.Exists(deep)&&!((bool)ReadText(d,"TextAvailable")),"one-key removal and no fallback");
            Click(generate);Check(handler.Count==7&&E<TextBlock>(popup,"ActiveService").Text.Contains("DeepSeek"),"no reroute on missing key");
            File.Copy(mi,deep);
            Click(test);
            Check(handler.Count==7&&status.Text.Contains("不匹配"),"swapped credential rejected locally");
            File.Delete(deep);
            provider.SelectedIndex=0;Click(activate);
            handler.Code=403;
            Click(generate);PumpDigest(()=>generate.IsEnabled);
            Check(handler.Count==8&&handler.MiKey==M&&handler.Auth==null&&handler.Uri=="https://api.xiaomimimo.com/v1/chat/completions","return to MiMo uses only its own secret");
            Check(!popup.IsVisible&&!panes.Any(p=>p.IsVisible)&&!main.IsVisible,"no user desktop changes");
        });

        foreach(bool english in new[]{false,true}){
            string locale=english?"en":"zh";
            var consentFixture=new SavedState{SoundEnabled=false,HideDiaryPrompt=true,DiaryForAi=true};
            consentFixture.Work.Days[id]=new long[]{0,0,TimeSpan.FromMinutes(35).Ticks,0};
            consentFixture.EnsureProjectBook().Flags.IncludeProjectsInAiReport=true;
            WithController(app,Path.Combine(output,"router-"+locale),consentFixture,delegate(DesktopController d,Window main,StateStore store){
                Field<System.Windows.Threading.DispatcherTimer>(d,"ticker").Stop();
                var panes=new List<Window>();QuietPresenter(d,panes);
                var handler=new FakeText();
                var api=typeof(DesktopController).GetField("digestClient",internals);
                api.SetValue(d,Activator.CreateInstance(api.FieldType,internals,null,new object[]{handler},null));
                var popup=(Window)Call(d,"EnsureDigestWindow",today);
                E<TabControl>(popup,"DigestTabs").SelectedIndex=2;
                var list=E<ComboBox>(popup,"TextProvider");
                var box=E<PasswordBox>(popup,"ApiKey");
                Check(list.Items.Count==5,"three OpenRouter model options");
                Check(E<ComboBox>(popup,"DailyTriggerBox").Items[0].ToString()==(english?"Today at a set time":"定时生成当天日报"),"localized daily trigger");
                list.SelectedIndex=2;
                box.Password="offline-router-fixture";
                Click(E<Button>(popup,"StoreKey"));
                Check(box.Password.Length==0&&File.Exists(Path.Combine(store.DirectoryPath,"router-text.dpapi")),"separate local router credential");
                Check(!E<TextBlock>(popup,"ActiveService").Text.Contains("OpenRouter"),"save did not switch");
                Click(E<Button>(popup,"SwitchProvider"));
                Check(E<TextBlock>(popup,"ActiveService").Text.Contains("openai/gpt-5.4-mini"),"OpenRouter activation");
                var prefs=store.Load();
                Check(!prefs.DiaryForAi&&!prefs.EnsureProjectBook().Flags.IncludeProjectsInAiReport&&prefs.Digests.NumbersOnly,"router scope reset");
                list.SelectedIndex=3;
                Click(E<Button>(popup,"SwitchProvider"));
                Check(E<TextBlock>(popup,"ActiveService").Text.Contains("google/gemini-3.5-flash-lite"),"router second model");
                list.SelectedIndex=4;
                Click(E<Button>(popup,"SwitchProvider"));
                Check(E<TextBlock>(popup,"ActiveService").Text.Contains("google/gemini-3.8-flash"),"third router model");
                Render(popup,Path.Combine(output,"router-"+locale+".png"));
                Check(handler.Count==0,"switch without automatic HTTP requests");
                var tabs=E<TabControl>(popup,"DigestTabs");
                var go=E<Button>(popup,"GenerateDigest");
                tabs.SelectedIndex=1;
                Click(go);PumpDigest(()=>go.IsEnabled);
                var savedReport=store.Load().Digests.Reports[id];
                Check(handler.Count==1 && handler.Body.Contains("google/gemini-3.8-flash") &&
                      savedReport.Model=="google/gemini-3.8-flash" &&
                      savedReport.Text.Contains("OpenRouter · Gemini 3.8 Flash") &&
                      !savedReport.Text.Contains("GPT-5.4 mini"),"report attribution follows request, not shared key");
                tabs.SelectedIndex=2;
                Click(E<Button>(popup,"ForgetKey"));
                Check(!File.Exists(Path.Combine(store.DirectoryPath,"router-text.dpapi"))&&handler.Count==1,"forget key without another request");
                Check(!File.ReadAllText(Path.Combine(store.DirectoryPath,"state.json")).Contains("offline-router-fixture"),"no raw key in state");
                Call(d,"OpenCommunityLabs");
                var lab=panes.Last();
                var check=Look<CheckBox>(lab).Single(x=>x.Name=="CommunityTrainingConsent");
                Check(check.IsChecked!=true,"default off");
                Render(lab,Path.Combine(output,"lab-"+locale+".png"));
                check.IsChecked=true;
                Click(Look<Button>(lab).Single(x=>x.Name=="CommunityTrainingSave"));
                Check(File.Exists(Path.Combine(store.DirectoryPath,"community-labs.dpapi")),"explicit local lab receipt");
                check.IsChecked=false;
                Click(Look<Button>(lab).Single(x=>x.Name=="CommunityTrainingSave"));
                Check(!File.Exists(Path.Combine(store.DirectoryPath,"community-labs.dpapi")),"lab withdrawal");
                lab.Close();
            },false,dir=>File.WriteAllText(Path.Combine(dir,"interface-language.txt"),locale));
        }

        var unfamiliar=new SavedState{SoundEnabled=false,HideDiaryPrompt=true};
        SetText(unfamiliar.Digests,"TextProvider","not-a-text-service");
        unfamiliar.Digests.Automatic=true;
        WithController(app,Path.Combine(output,"invalid"),unfamiliar,delegate(DesktopController d,Window main,StateStore store){
            var provider=(Window)Call(d,"EnsureDigestWindow",DateTime.Today);
            var prefs=store.Load().Digests;
            Check(!prefs.Automatic&&!prefs.Weekly&&!prefs.Monthly&&prefs.NumbersOnly,"unknown destination disabled");
            Check(!(bool)ReadText(d,"TextAvailable")&&!E<Button>(provider,"GenerateDigest").IsEnabled,"unknown provider never redirects to MiMo");
        });
        var locked=new SavedState{SoundEnabled=false,HideDiaryPrompt=true,DiaryForAi=true};
        locked.EnsureProjectBook().Flags.IncludeProjectsInAiReport=true;
        locked.Digests.Automatic=true;
        WithController(app,Path.Combine(output,"locked"),locked,delegate(DesktopController d,Window main,StateStore store){
            var popup=(Window)Call(d,"EnsureDigestWindow",DateTime.Today);
            E<TabControl>(popup,"DigestTabs").SelectedIndex=2;
            E<ComboBox>(popup,"TextProvider").SelectedIndex=1;
            E<PasswordBox>(popup,"ApiKey").Password=D;Click(E<Button>(popup,"StoreKey"));
            using(File.Open(Path.Combine(store.DirectoryPath,"state.json"),FileMode.Open,FileAccess.Read,FileShare.Read))
                Click(E<Button>(popup,"SwitchProvider"));
            var state=Field<SavedState>(d,"settings");
            Check(state.Digests.Automatic&&state.DiaryForAi&&state.EnsureProjectBook().Flags.IncludeProjectsInAiReport&&Field<string>(state.Digests,"TextProvider")==null,
                "failed switch reverts previous service, schedule and grants");
        },true);
        WithController(app,Path.Combine(output,"english"),new SavedState{SoundEnabled=false,HideDiaryPrompt=true},delegate(DesktopController d,Window main,StateStore store){
            var popup=(Window)Call(d,"EnsureDigestWindow",DateTime.Today);
            E<TabControl>(popup,"DigestTabs").SelectedIndex=2;
            E<ComboBox>(popup,"TextProvider").SelectedIndex=1;
            E<PasswordBox>(popup,"ApiKey").Password=D;Click(E<Button>(popup,"StoreKey"));
            Render(popup,Path.Combine(output,"switch-en.png"));
            Click(E<Button>(popup,"SwitchProvider"));
            Check(E<TextBlock>(popup,"ActiveService").Text.Contains("deepseek-flash")&&E<TextBlock>(popup,"ProviderScope").Text.Contains("planning"),"English provider and scope");
            E<Expander>(popup,"ProviderDiagnostics").IsExpanded=true;
            popup.Width=popup.MinWidth;popup.Height=popup.MinHeight;
            Render(popup,Path.Combine(output,"small-en.png"));
            Check(E<Button>(popup,"GenerateDigest").ActualWidth>=125&&!popup.IsVisible,"small English offscreen layout");
        },false,dir=>File.WriteAllText(Path.Combine(dir,"interface-language.txt"),"en"));

        // SSE text/event-stream streaming + credential echo discard verification
        {
            var sseHandler=new SseFakeHandler();
            var mimoType=typeof(DesktopController).Assembly.GetType("Forestime.MimoClient");
            var sseClient=Activator.CreateInstance(mimoType,internals,null,new object[]{sseHandler},null);
            var completeMethod=mimoType.GetMethod("CompleteAsync",internals);
            var purposeType=typeof(DesktopController).Assembly.GetType("Forestime.TextPurpose");
            var reportPurpose=Enum.Parse(purposeType,"Report");
            var seen=new List<int>();
            Action<int> onDelta=s=>seen.Add(s);
            string streamed=Task.Run(()=>(Task<string>)completeMethod.Invoke(sseClient,new object[]{"Return JSON.","{\"records\":\"ok\"}",D,CancellationToken.None,1200,"deepseek-flash",true,reportPurpose,onDelta})).GetAwaiter().GetResult();
            Check(sseHandler.SawStreamTrue&&streamed=="{\"actions\":[{\"source\":0,\"next\":\"stream ok\",\"check\":\"done\"}]}"&&seen.Count>=1,"SSE streaming reassembles content and fires progress callbacks");
            sseHandler.EchoSecret=true;
            bool blockedSecret=false;
            try{Task.Run(()=>(Task<string>)completeMethod.Invoke(sseClient,new object[]{"Return JSON.","{\"records\":\"ok\"}",D,CancellationToken.None,1200,"deepseek-flash",true,reportPurpose,(Action<int>)(s=>{})})).GetAwaiter().GetResult();}
            catch(Exception ex){blockedSecret=ex.GetType().Name=="MimoProblem"||(ex.InnerException!=null&&ex.InnerException.GetType().Name=="MimoProblem");}
            Check(blockedSecret,"SSE streaming discards echoed credentials");
            sseHandler.EchoSecret=false;
            Func<CancellationToken,string> fetch=ct=>Task.Run(()=>(Task<string>)completeMethod.Invoke(sseClient,new object[]{
                "Return JSON.","{\"records\":\"ok\"}",D,ct,1200,"deepseek-flash",true,reportPurpose,onDelta})).GetAwaiter().GetResult();
            string part="data: {\"choices\":[{\"delta\":{\"content\":\"完整内容\"}}]}\n\n";
            string finish="data: {\"choices\":[{\"delta\":{},\"finish_reason\":\"stop\"}]}\n\n";
            string done="data: [DONE]\n\n";
            string interim=part.Replace("\"delta\":","\"finish_reason\":\"\",\"delta\":");
            sseHandler.Raw=interim+part+finish+done;
            Check(fetch(CancellationToken.None)=="完整内容完整内容","empty intermediate finish reason only");
            sseHandler.Raw=interim.Replace("\"delta\":","\"index\":0,\"delta\":")+finish+done;
            Check(fetch(CancellationToken.None)=="完整内容","explicit integer zero index");
            int invalidNo=0;
            foreach(string invalid in new[]{
                       part.Replace("\"delta\":","\"index\":false,\"delta\":")+finish+done,
                       part.Replace("\"delta\":","\"index\":\"0\",\"delta\":")+finish+done,
                       part.Replace("\"delta\":","\"index\":null,\"delta\":")+finish+done,
                       part.Replace("\"delta\":","\"index\":[],\"delta\":")+finish+done,
                       part.Replace("\"delta\":","\"finish_reason\":{},\"delta\":")+finish+done,
                       part+"data: {\"usage\":{\"completion_tokens\":4294967298}}\n\n"+finish+done,
                       interim+done,part+finish.Replace("stop","")+done,
                       part.Replace("\"delta\":","\"index\":4294967298,\"delta\":")+finish+done,
                       part.Replace("\"delta\":","\"index\":{},\"delta\":")+finish+done,
                       part+finish.Replace("stop"," ")+done,part,part+done,part+finish,part+"data: {broken\n\n"+finish+done,
                       part+"data: {\"error\":{\"message\":\"unknown\"}}\n\n"+finish+done,
                       part+finish+part+done,part+finish.Replace("stop","length")+done,finish+done,
                       part.Replace("完整内容",new string('x',16001))+finish+done,
                       ":"+new string('a',99000)+"\n\n"+part+finish+done}){
                sseHandler.Raw=invalid;
                bool rejected=false;
                try{fetch(CancellationToken.None);}catch(Exception ex){rejected=ex.GetType().Name=="MimoProblem";}
                Check(rejected,"invalid stream case "+(++invalidNo)+" must fail closed");
            }
            sseHandler.Raw=(": ping\n\n"+part+finish+"data: {\"choices\":[],\"usage\":{\"completion_tokens\":2}}\n\n"+done).Replace("\n","\r\n");
            Check(fetch(CancellationToken.None)=="完整内容","comments, CRLF, usage and terminal marker");
            sseHandler.Raw=part+finish+done;
            sseHandler.Delay=true;
            using(var cts=new CancellationTokenSource(120)){
                bool aborted=false;
                try{fetch(cts.Token);}catch(OperationCanceledException){aborted=true;}
                Check(aborted,"cancel slow read even if stream ignores cancellation");
            }
            ((IDisposable)sseClient).Dispose();
            sseClient=Activator.CreateInstance(mimoType,internals,null,new object[]{sseHandler},null);
            ((HttpClient)mimoType.GetField("http",internals).GetValue(sseClient)).Timeout=TimeSpan.FromMilliseconds(120);
            bool timedOut=false;
            try{fetch(CancellationToken.None);}catch(Exception ex){timedOut=ex.GetType().Name=="MimoProblem";}
            Check(timedOut,"timeout after headers");
            ((IDisposable)sseClient).Dispose();
        }
        Console.WriteLine("PASS "+checks+" isolated text-provider assertions for reports, planning, chat, movement review, coaching, SSE streaming, and provider changes.");
    }
    sealed class SlowText:MemoryStream
    {
        public SlowText(string text):base(Encoding.UTF8.GetBytes(text)){}
        public override async Task<int> ReadAsync(byte[] bytes,int offset,int count,CancellationToken ct)
        {
            await Task.Delay(650).ConfigureAwait(false);
            return Read(bytes,offset,count);
        }
    }
    sealed class SseFakeHandler:HttpMessageHandler
    {
        internal bool SawStreamTrue,EchoSecret,Delay;
        internal string Raw;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage r,CancellationToken t)
        {
            string body=await r.Content.ReadAsStringAsync().ConfigureAwait(false);
            SawStreamTrue=body.Contains("\"stream\":true");
            string payload=EchoSecret
                ?"data: {\"choices\":[{\"delta\":{\"content\":\"leaked "+D+"\"}}]}\n\ndata: {\"choices\":[{\"delta\":{},\"finish_reason\":\"stop\"}]}\n\ndata: [DONE]\n\n"
                :"data: {\"choices\":[{\"delta\":{\"content\":\"{\\\"actions\\\":[{\\\"source\\\":0,\"}}]}\n\ndata: {\"choices\":[{\"delta\":{\"content\":\"\\\"next\\\":\\\"stream ok\\\",\\\"check\\\":\\\"done\\\"}]}\"}}]}\n\ndata: {\"choices\":[{\"delta\":{},\"finish_reason\":\"stop\"}],\"usage\":{\"prompt_tokens\":100,\"completion_tokens\":25}}\n\ndata: [DONE]\n\n";
            HttpContent content=Delay?(HttpContent)new StreamContent(new SlowText(Raw)):new StringContent(Raw??payload,Encoding.UTF8);
            content.Headers.ContentType=new System.Net.Http.Headers.MediaTypeHeaderValue("text/event-stream");
            return new HttpResponseMessage(HttpStatusCode.OK){Content=content};
        }
    }
}
