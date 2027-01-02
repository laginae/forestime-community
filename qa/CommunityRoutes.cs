// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Forestime;

// Synthetic requests only. No system credential discovery or network transport.
static class CommunityRoutes
{
    const string Fake = "synthetic-community-text";
    static int total;
    static void Check(bool value,string test){ if(!value)throw new Exception("Community routes: "+test);total++; }
    static void Reject(Action a,string label){
        try{a();}catch(MimoProblem){Check(true,label);return;}
        throw new Exception("Should have been rejected: "+label);
    }
    sealed class LocalOnly : HttpMessageHandler
    {
        public string Model;
        public int Calls;
        public bool Truncated,NotFound;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage r,CancellationToken token)
        {
            Calls++;
            Check(r.Headers.Authorization!=null && r.Headers.Authorization.Scheme=="Bearer"&&
                r.Headers.Authorization.Parameter==Fake&&!r.Headers.Contains("api-key"),"authorization");
            if(r.Method==HttpMethod.Get){
                Check(r.RequestUri.AbsoluteUri=="https://openrouter.ai/api/v1/key"&&r.Content==null,"key check only");
                return new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent("{\"data\":{\"is_free_tier\":false}}",Encoding.UTF8,"application/json")};
            }
            Check(r.RequestUri.AbsoluteUri=="https://openrouter.ai/api/v1/chat/completions","fixed chat endpoint");
            string data=await r.Content.ReadAsStringAsync().ConfigureAwait(false);
            Check(data.Contains(Model)&&!data.Contains(Fake)&&!data.Contains("thinking")&&!data.Contains("max_completion_tokens"),"no provider-specific fields or credentials");
            Check(data.Contains("\"data_collection\":\"deny\"")&&data.Contains("\"allow_fallbacks\":false"),"provider policy");
            string effort=Model==TextService.RouterModel?"none":Model==TextService.GeminiModel?"minimal":"low";
            Check(data.Contains("\"effort\":\""+effort+"\"")&&data.Contains("\"exclude\":true"),"reasoning level");
            int budget=Model==TextService.RouterModel?0:Model==TextService.GeminiModel?1024:2048;
            if(budget>0)Check(data.Contains("\"max_tokens\":"+budget),"short answers include reasoning budget");
            if(NotFound)return new HttpResponseMessage(HttpStatusCode.NotFound);
            bool streaming=data.Contains("\"stream\":true");
            string body=streaming?"data: {\"choices\":[{\"index\":0,\"delta\":{\"content\":\"ready\"},\"finish_reason\":\"\"}]}\n\n"+
                (Truncated?"":"data: {\"choices\":[{\"index\":0,\"delta\":{},\"finish_reason\":\"stop\"}]}\n\ndata: {\"choices\":[{\"index\":0,\"delta\":{\"content\":\"\"},\"finish_reason\":\"stop\"}],\"usage\":{\"prompt_tokens\":15,\"completion_tokens\":5}}\n\ndata: [DONE]\n\n"):
                "{\"choices\":[{\"index\":0,\"message\":{\"content\":\"ready\"},\"finish_reason\":\"stop\"}]}";
            return new HttpResponseMessage(HttpStatusCode.OK){Content=new StringContent(body,Encoding.UTF8,streaming?"text/event-stream":"application/json")};
        }
    }
    public static int Run(string parent)
    {
        string scratch=Path.Combine(parent,"community-routes");
        Directory.CreateDirectory(scratch);
        // Replay OpenRouter and OpenAI-compatible usage endings without access to any network.
        string start="data: {\"choices\":[{\"index\":0,\"delta\":{\"content\":\"garden\"},\"finish_reason\":\"stop\"}]}\n\n";
        string end="data: [DONE]\n\n";
        string tail="data: {\"usage\":{\"prompt_tokens\":8,\"completion_tokens\":4},\"choices\":[{\"index\":0,\"delta\":{\"content\":\"\"},\"finish_reason\":\"stop\"}]}\n\n";
        Func<string,string> parse=stream=>{
            var reader=new TextResponse(TextService.Router.Name,null);
            var value=reader.ReadAsync(new MemoryStream(Encoding.UTF8.GetBytes(stream)),true,CancellationToken.None).GetAwaiter().GetResult();
            Check(reader.Usage!=null&&reader.Usage.completion_tokens==4,"meter receipt");
            return value;
        };
        foreach(var variant in new[]{tail,tail.Replace("\"stop\"","null"),tail.Replace("\"stop\"","\"\""),
             tail.Replace("{\"content\":\"\"}","{}"),tail.Replace("{\"content\":\"\"}","{\"content\":null}"),
             "data: {\"choices\":[],\"usage\":{\"completion_tokens\":4}}\n\n",
             "data: {\"usage\":{\"completion_tokens\":4}}\n\n"}){
            Check(parse(start+variant+end)=="garden","valid terminal usage");
        }
        foreach(var invalid in new[]{tail.Replace("stop","length"),tail.Replace("stop","error"),tail.Replace("stop","tool_calls"),
             tail.Replace("\"content\":\"\"","\"content\":\"more\""),tail.Replace("\"content\":\"\"","\"tool_calls\":[{}]"),
             tail.Replace("\"content\":\"\"","\"reasoning\":\"more\""),tail.Replace("\"index\":0","\"index\":1"),
             tail.Replace("\"index\":0","\"index\":false"),tail.Replace("\"usage\":","\"error\":{},\"usage\":"),
             tail.Replace("\"usage\":","\"metrics\":"),tail+tail,start}){
            Reject(()=>parse(start+invalid+end),"reject second answer or error");
        }
        var marker="\"content\":\"\"";
        var emptyError=tail.Replace("\"index\":0","\"index\":0,\"error\":null");
        Check(parse(start+emptyError+end)=="garden","nullable choice error");
        foreach(var key in new[]{"refusal","reasoning","reasoning_details"}){
            var field=marker+",\""+key+"\":";
            foreach(var empty in new[]{"null","\"\"","[]"})
                Check(parse(start+emptyError.Replace(marker,field+empty)+end)=="garden","empty metadata "+key);
            foreach(var supplied in new[]{"false","0","\" \"","\"value\"","[null]","[{}]","{}"})
                Reject(()=>parse(start+tail.Replace(marker,field+supplied)+end),"nonempty metadata "+key);
        }
        string normalized=emptyError.Replace(marker,marker+",\"refusal\":null,\"reasoning\":\"\",\"reasoning_details\":[]");
        Check(parse(start+normalized+end)=="garden","combined empty provider metadata");
        Reject(()=>parse(start+normalized+normalized+end),"repeated normalized trailer");
        Reject(()=>parse(start+normalized.Replace("\"error\":null","\"error\":{}")+end),"choice error object");
        Reject(()=>parse(start+normalized.Replace(marker,marker+",\"tool_calls\":[]")+end),"unexpected fields");
        Reject(()=>parse(start+normalized.Replace(marker,"\"content\":\"more\"")+end),"hidden text after stop");
        Reject(()=>parse(start+tail),"no done marker");
        Reject(()=>parse(tail+end),"no body");
        var backtick=new string((char)96,3);
        string good="{\"A\":\"P1\",\"B\":\"Q2\"}";
        Check((string)WorkoutJson.Decode(backtick+"json\n"+good+"\n"+backtick,256)["A"]=="P1","single fenced reply");
        Check((string)WorkoutJson.Decode("{\"A\":\"P\\u0031\", \"B\":\"Q2\"}",256)["A"]=="P1","escaped text");
        foreach(string malformed in new[]{good+" tail","prefix"+good,good+good,"{\"A\":\"P1\",\"A\":\"P3\",\"B\":\"Q2\"}",
                 "{\"A\":\"P1\",\"\\u0041\":\"P2\",\"B\":\"Q1\"}",good.Replace("}",",}"),backtick+"json\n"+good}){
            bool rejected=false;
            try {WorkoutJson.Decode(malformed,256);} catch(FormatException){rejected=true;}
            Check(rejected,"reject malformed or duplicate fields");
        }
        var h=new LocalOnly();
        var vault=new TextAccess(scratch);
        var settings=new SavedState();
        var flags=settings.EnsureProjectBook().Flags;
        var host=new CoachHost();
        host.ReadTrainingConsent(scratch);
        Check(!host.TrainingEnabled,"labs default off");
        CoachHost.SetTrainingConsent(scratch,true);
        host.ReadTrainingConsent(scratch);
        Check(host.TrainingEnabled&&host.AllowedClipIds(settings,900000).Length>0,"local opt-in");
        CoachHost.SetTrainingConsent(scratch,false);
        host.ReadTrainingConsent(scratch);
        Check(!host.TrainingEnabled&&host.AllowedClipIds(settings,900000).Length==0,"withdrawal");
        vault.Credential(TextService.Router).Save(Fake);
        Check(!vault.Credential(TextService.DeepSeek).Available,"no other provider key");
        var cancel=CancellationToken.None;
        using(var client=new MimoClient(h)){
            foreach(var target in new[]{TextService.Router,TextService.Gemini,TextService.GeminiPro}){
                settings.Digests.Automatic=true;settings.ShareDiary=false;settings.DiaryForAi=flags.IncludeProjectsInAiReport=true;
                Check(vault.ChangeProvider(target,settings,flags,()=>true),"provider change");
                Check(settings.Digests.NumbersOnly&&!settings.Digests.Automatic&&!settings.DiaryForAi&&!flags.IncludeProjectsInAiReport,"consent reset");
                var saved=LocalFiles.Json(settings.Digests);
                var read=LocalFiles.Parse<DigestSettings>(saved);
                Check(!saved.Contains(Fake)&&read.Service==target&&read.ModelFor(true)==target.FixedModel,"persistence");
                h.Model=read.ModelFor(false);
                var account=vault.Credential(target);var credential=account.ReadFor(h.Model);
                Check(client.TestKeyAsync(credential,cancel,target).GetAwaiter().GetResult(),"API key metadata");
                int n=0;
                Check(client.CompleteAsync("Test","{\"records\":\"demo\"}",credential,cancel,512,h.Model,true,TextPurpose.Report,k=>n=k).GetAwaiter().GetResult()=="ready"&&n==5,"progress is a count");
                Check(client.CompleteAsync("Test","{\"message\":\"One question\",\"history\":[]}",credential,cancel,256,h.Model,false,TextPurpose.GuideQuestion).GetAwaiter().GetResult()=="ready","guide request");
                h.NotFound=true;
                bool explained=false;
                try{client.CompleteAsync("Test","{\"records\":\"demo\"}",credential,cancel,512,h.Model,true,TextPurpose.Report).GetAwaiter().GetResult();}
                catch(MimoProblem ex){explained=ex.Message.Contains("404")&&ex.Message.Contains("privacy")&&!ex.Message.Contains(Fake);}
                Check(explained,"404 explains routing constraints without fallback");h.NotFound=false;
                int before=h.Calls;
                h.Truncated=true;
                Reject(()=>client.CompleteAsync("Test","{\"records\":\"demo\"}",credential,cancel,512,h.Model,true,TextPurpose.Report,k=>{}).GetAwaiter().GetResult(),"truncated");
                h.Truncated=false;
                Reject(()=>client.CompleteAsync("Test","{\"records\":\"demo\",\"private\":1}",credential,cancel,512,h.Model,true,TextPurpose.Report).GetAwaiter().GetResult(),"extra field");
                Reject(()=>account.ReadFor(DigestSettings.Flash),"cross-service credential");
                Check(h.Calls==before+1,"no retry or outbound content on refusal");
            }
        }
        vault.Credential(TextService.Router).Forget();
        Check(!vault.Credential(TextService.Gemini).Available,"delete shared router text key");
        return total;
    }
}
