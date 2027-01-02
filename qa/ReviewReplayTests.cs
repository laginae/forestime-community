// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Web.Script.Serialization;
using Forestime;

// 只用构造的记录和内存应答。编译测试时不读取本机凭据、不请求网络。
static class ReviewReplayTests
{
    static int checks;
    static void Check(bool ok,string label){if(!ok)throw new Exception("Review replay: "+label);checks++;}
    static string Id(int i){return i.ToString("x32");}
    static readonly JavaScriptSerializer Json=new JavaScriptSerializer();
    sealed class Reply:HttpMessageHandler
    {
        internal string Text,Body,Finish="stop",Issue;
        internal int Hits;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage req,CancellationToken token)
        {
            Hits++;Body=await req.Content.ReadAsStringAsync().ConfigureAwait(false);
            if(Issue=="offline")throw new HttpRequestException("fixture only");
            if(Issue=="timeout")throw new TaskCanceledException();
            if(Issue=="slow")await Task.Delay(15,token).ConfigureAwait(false);
            if(Issue=="cancel")await Task.Delay(1000,token).ConfigureAwait(false);
            string raw=Json.Serialize(new{choices=new[]{new{finish_reason=Finish,message=new{content=Text}}}});
            return new HttpResponseMessage(Issue=="limit"?(HttpStatusCode)429:HttpStatusCode.OK){Content=new StringContent(raw,Encoding.UTF8,"application/json")};
        }
    }
    static void AddSpan(WorkTimeline time,int num,int task,DateTime day,int minute,int m)
    {
        var begin=day.AddMinutes(minute);
        var span=new WorkSpan{Id=Id(200+num),TaskId=Id(task),Day=LocalFiles.Day(day),EndDay=LocalFiles.Day(begin.AddMinutes(m)),
            Category=3,Species=3,Start=begin.Ticks,End=begin.AddMinutes(m).Ticks};
        time.Spans.Add(span.Id,span);
    }
    static DigestFacts Sample(ReportKind kind,bool numbers,bool deep,int shape,int index)
    {
        // 每个样本从周期起始日开始，跨午夜部分始终落在前一个周期。
        var period=new ReportPeriod(kind,new DateTime(2023+index/12,2+index%7,7+index%15,0,0,0,DateTimeKind.Utc));
        DateTime d=period.Start;
        var state=new SavedState();
        var planner=new ScheduledPlan{Id=Id(100),Title="not-shared-project",Estimate=30};
        planner.Schedule(d,d);state.Planner.Put(planner);
        var time=state.Work.Timeline=new WorkTimeline();
        for(int i=0;i<3;i++){
            int start=i==0?480:i==1?540:600;
            int length=i==2?10:25;
            if(shape==1&&i==0){start=0;AddSpan(time,11,i+1,d.AddDays(-1),1430,10);}
            if(shape==2&&i==1)start=495;
            AddSpan(time,i+1,i+1,d,start,length);
            var e=new TaskEntry{Id=Id(i+1),PlannerId=i==2?null:planner.Id,Mode=TimerMode.Countdown,
                Started=new DateTimeOffset(d.AddMinutes(start-(shape==1&&i==0?10:0)),TimeSpan.Zero),
                Ended=new DateTimeOffset(d.AddMinutes(start+length),TimeSpan.Zero),WorkTicks=TimeSpan.FromMinutes(length+(shape==1&&i==0?10:0)).Ticks,
                Outcome=NoteOutcome.Finished,Achievement=i==2?WorkResult.Done:WorkResult.Continue,
                TaskName="合成校对"+index,Result="仅供回放·"+i+" [任务999] #",ExplicitName=true};
            state.Notebook.Entries.Add(e);
        }
        if(shape==3){
            for(int i=0;i<28;i++)state.Notebook.Entries.Add(new TaskEntry{Id=Id(20+i),
                Started=new DateTimeOffset(d.AddHours(12).AddMinutes(i),TimeSpan.Zero),
                Ended=new DateTimeOffset(d.AddHours(12).AddMinutes(i+1),TimeSpan.Zero),
                Outcome=NoteOutcome.Finished,Result=new string('文',905)});
        }
        var work=new WorkStatistics(state.Work,TimeZoneInfo.Utc);
        var facts=DigestFacts.BuildWithOptionalProjects(work,state.Work,state.Notebook,null,period,new DateTimeOffset(d.AddHours(19),TimeSpan.Zero),numbers,false);
        facts.DeepReview=deep;
        facts.Evidence.Associate(facts,state);
        string tag=kind+"-"+numbers+"-"+deep+"-"+shape+"-"+index;
        Check(facts.Evidence.Work==TimeSpan.FromMinutes(shape==2?50:60).Ticks,tag+" union and day");
        Check(facts.Evidence.Linked==TimeSpan.FromMinutes(shape==2?40:50).Ticks,tag+" linked");
        Check(numbers?facts.Sources.Count==0:shape!=3?facts.Sources.Count==3:kind==ReportKind.Day?
            facts.Sources.Count>=3&&facts.Sources.Count<31:facts.Sources.Count==20,tag+" source count");
        if(shape==3&&!numbers)Check(facts.Sources.Count>0&&facts.Sources.Count<31&&facts.Text.Contains("未展开"),tag+" clipped");
        if(!numbers&&shape<3){
            Check(facts.Evidence.Estimates.Contains("至少超出 "+(shape==2?10:20)+" 分钟"),tag+" delta");
            Check(facts.Evidence.Estimates.Contains("[任务1] [任务2]"),tag+" group links");
        }
        return facts;
    }
    internal static int Run(string output)
    {
        var rows=new List<string>();
        int seq=0;
        foreach(ReportKind kind in new[]{ReportKind.Day,ReportKind.Week,ReportKind.Month})
        foreach(bool numeric in new[]{false,true})foreach(bool deep in new[]{false,true})for(int scenario=0;scenario<4;scenario++){
            int n=++seq;
            var f=Sample(kind,numeric,deep,scenario,n);
            int index=numeric?0:1;
            var handler=new Reply{Text=Json.Serialize(new{actions=new[]{new{source=index,next="准备下次核查",check="能找到待核对的清单"}}}),Issue=n==10?"slow":""};
            using(var service=new MimoClient(handler)){
                var result=service.ReportAsync(f.Text,"qa-only-key",CancellationToken.None,kind,deep,deep?DigestSettings.Flash:DigestSettings.Model,f.Sources.Count).GetAwaiter().GetResult();
                string report=f.Evidence.Compose(result,f);
                Check(report.StartsWith("## 本机核算")&&report.Contains("## MiMo 建议")&&report.Contains("准备下次核查"),"sections");
                Check(numeric?!report.Contains("[任务")&&!report.Contains("仅供回放")&&!handler.Body.Contains("合成校对"):report.Contains("[任务1]")&&!report.Contains("[任务999]"),"privacy and escaped text");
                Check(!handler.Body.Contains("qa-only-key")&&!handler.Body.Contains("not-shared-project")&&handler.Body.Contains("json_object")&&handler.Hits==1,"minimal request");
                Check(numeric?handler.Body.Contains("唯一合法的 source 是整数 0"):handler.Body.Contains("本次只能引用编号 1 至 "+f.Sources.Count),"explicit reference scope");
                rows.Add(Json.Serialize(new{n,kind=kind.ToString(),numeric,deep,scenario,input=f.Text,display=report,source=index}));
            }
        }
        // 不得把格式错误、越界编号、编造的时长及归因混进用户报告。
        foreach(string invalid in new[]{"{}","null","[]","{",new string('x',6001),"{\"actions\":[]}","{\"actions\":[null]}",
            "{\"actions\":[{\"source\":\"1\",\"next\":\"核对\",\"check\":\"表格\"}]}"}){
            try{ReviewEvidence.Advice(invalid,1);Check(false,"invalid accepted");}catch(MimoProblem){Check(true,"bad payload");}
        }
        foreach(string next in new[]{"耗时 45 分钟","因为拖延","已超时","两小时完成","更改[任务2]","第三轮","<script>","缺少\n记录"," ","效率导致偏差"}){
            try{ReviewEvidence.Advice(Json.Serialize(new{actions=new[]{new{source=1,next,check="对应记录"}}}),1);Check(false,"unsupported "+next);}catch(MimoProblem){Check(true,"unverified");}
        }
        foreach(int badRef in new[]{-1,0,2,99}){
            try{ReviewEvidence.Advice(Json.Serialize(new{actions=new[]{new{source=badRef,next="核对",check="对应记录"}}}),1);Check(false,"unknown source");}catch(MimoProblem){Check(true,"wrong ref");}
        }
        foreach(string issue in new[]{"length","limit","offline","timeout","cancel"}){
            var handler=new Reply{Text="should-not-surface",Issue=issue,Finish=issue=="length"?"length":"stop"};
            using(var cancel=new CancellationTokenSource())
            using(var client=new MimoClient(handler)){
                if(issue=="cancel")cancel.CancelAfter(10);
                try{client.GenerateAsync("offline replay","synthetic-only",cancel.Token).GetAwaiter().GetResult();Check(false,issue);}
                catch(MimoProblem err){Check(issue!="cancel"&&!err.Message.Contains("should-not-surface"),"redacted "+issue);}
                catch(OperationCanceledException){Check(issue=="cancel"&&cancel.IsCancellationRequested,"cancellation");}
            }
        }
        var valid=ReviewEvidence.Advice("{\"actions\":[{\"source\":2,\"next\":\"核对出处\",\"check\":\"任务2含可查来源\"}]}",2).Single();
        Check(valid.Contains("[任务2]")&&valid.Contains("该项含可查来源"),"repeated source must be bound to the same task");
        try{ReviewEvidence.Advice("{\"actions\":[{\"source\":2,\"next\":\"核对出处\",\"check\":\"任务21含可查来源\"}]}",2);Check(false,"prefix cannot substitute source");}catch(MimoProblem){Check(true,"inconsistent source");}
        var sourceTitles=new[]{new ReportTask{Label="06-10 12:30  第2章图表"}};
        var named=Json.Serialize(new{actions=new[]{new{source=1,next="核对「第2章图表」",check="逐项勾选"}}});
        Check(ReviewEvidence.CheckedAdvice("```json\n"+named+"\n```",1,sourceTitles).Single().Contains("第2章图表"),"numbers bound to actual source titles");
        try{ReviewEvidence.CheckedAdvice(named.Replace("第2章","第3章"),1,sourceTitles);Check(false,"wrong title");}catch(MimoProblem){Check(true,"reject invented digits");}
        foreach(string item in new[]{"api_key = sample-only","密码：onlyatest",Json.Serialize(new{password="test-value"}),"sk-"+new string('x',16)}){
            var stub=new Reply();
            using(var client=new MimoClient(stub)){
                try{client.PlanAsync(item,"sample-key",CancellationToken.None).GetAwaiter().GetResult();Check(false,"secret");}
                catch(MimoProblem){Check(stub.Hits==0,"credential blocked before HTTP");}
            }
        }
        var cfg=new EyeRestPreferences{Minutes=1,Enabled=true,Seconds=5,Muted=true,AllDay=false,AllowFullScreen=false};
        var eye=new EyeRestClock(cfg);var today=new DateTime(2026,1,5);
        for(int i=0;i<=60;i++)eye.Advance(i*1000,i*1000,today.AddSeconds(i),today,new EyeSample{Working=true,Blocked=false,Asleep=false,Idle=false,FullScreen=false,Merge=false,Card=false});
        Check(eye.Phase==EyeRestPhase.Offered,"eye rest offered");
        eye.Defer();Check(cfg.DeferredMs==300000,"eye rest deferred");
        eye.Advance(62000,62000,today.AddSeconds(62),today,new EyeSample{Rest=true});
        Check(cfg.DeferredMs==0&&cfg.ActiveMs==0,"normal rest resets eye reminder");
        Check(seq==48,"48 fixtures");
        File.WriteAllLines(Path.Combine(output,"replayed-reviews.jsonl"),rows,new UTF8Encoding(false));
        return checks;
    }
}
