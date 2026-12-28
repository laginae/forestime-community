// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;

namespace Forestime
{
    // 固定请求端点及模型。仅从显式操作传入短文本或单次录音，不访问报表、个人笔记或树牌。
    internal sealed class SageMimo : IDisposable
    {
        internal const string TtsModel="mimo-v2.5-tts", AsrModel="mimo-v2.5-asr", ChatModel="mimo-v2.6-flash";
        internal static readonly string[] Voices={"mimo_default","茉莉","白桦","冰糖","苏打"};
        static readonly string[] Guides={
            "以惠能思想为线索，帮助来访者觉察执着，回到眼前能做的事。语气朴素，避免故弄玄虚。",
            "以王阳明的知行合一、事上磨炼为线索，由一件具体的小事谈实践与反省。",
            "以斯宾诺莎的理性与情感理论为线索，分清事实、成因、感受及可改变的条件。",
            "以罗素的分析方法为线索，澄清概念和证据，寻找反例或检验判断的办法。"
        };
        static readonly string[] Tones={
            "平和、舒缓、简朴，句间自然停顿。","清朗、亲切、沉稳，稍慢。","冷静、温暖，条理清楚，语速适中。","明晰、温和、带一点幽默，吐字清楚。"
        };
        internal static readonly string[] Presets={"白桦","苏打","Milo","Dean"};
        internal static readonly string[] TalkVoices={"白桦","苏打","Milo","Dean","茉莉","冰糖","Mia","Chloe","mimo_default"};
        internal bool English;
        static readonly string[] EnglishGuides={
            "Draw on Huineng's teachings to help the reader notice attachment and return to the present.",
            "Explore Wang Yangming's unity of knowing and doing through one small action.",
            "Use Spinoza's ideas to distinguish feelings, causes, facts and assumptions.",
            "Use Bertrand Russell's analytic approach. Clarify the evidence and ask how to test an idea."
        };
        static readonly string[] EnglishTones={
            "A gentle, contemplative, unhurried reading with short pauses.",
            "A warm, assured conversational reading, with crisp articulation.",
            "A calm and thoughtful reading with clear transitions between ideas.",
            "A clear, lightly humorous reading with measured emphasis."
        };
        const string EnglishInstruction="You are a reading companion in Forestime. Speak in contemporary English, never pose as a historical person or invent direct quotations, sources, facts or authorities. Discuss only what the user sent. Never claim access to personal files or ask for private data. For medical, financial or legal decisions offer only general information and suggest consulting a professional. Give one brief question or actionable idea in plain English, preferably 15 words and strictly under 120 characters. ";
        const string Instruction="你是森时林间问道的中文阅读助手，以现代语言作思想练习，不得自称历史人物或冒充其原话。请勿杜撰引文、史料、书目或权威结论。只讨论用户实际发送的内容。不要索取隐私，也不可声称能访问本机。遇到医疗、法律等专业决策只提供一般信息并建议咨询相应专业人士。用简体中文纯文本，尽量在80字内，最多120字，结合一个具体问题或一个行动建议。";
        const int ResponseLimit=12*1024*1024;
        readonly HttpClient client;
        readonly Func<string> credential;
        internal SageMimo(Func<string> read, HttpMessageHandler mock=null)
        {
            credential=read;
            client=new HttpClient(mock??new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false});
            client.Timeout=TimeSpan.FromSeconds(38);
            client.MaxResponseContentBufferSize=ResponseLimit;
        }

        sealed class Reply { public Choice[] choices {get;set;} }
        sealed class Choice { public string finish_reason {get;set;} public Message message {get;set;} }
        sealed class Message { public string content {get;set;} public Audio audio {get;set;} }
        sealed class Audio { public string data {get;set;} }

        internal static string Clean(string raw,int limit)
        {
            if(String.IsNullOrWhiteSpace(raw))return "";
            var b=new StringBuilder();
            for(int i=0;i<raw.Length&&b.Length<limit;i++)
            {
                char c=raw[i];
                if(Char.IsHighSurrogate(c))
                {
                    if(i+1<raw.Length&&Char.IsLowSurrogate(raw[i+1])&&b.Length+2<=limit)b.Append(c).Append(raw[++i]);
                    continue;
                }
                if(Char.IsLowSurrogate(c)||(c>=0x202A&&c<=0x202E)||(c>=0x2066&&c<=0x2069))continue;
                b.Append(Char.IsControl(c)?' ':c);
            }
            return b.ToString().Trim();
        }

        static MimoProblem Failure(int code)
        {
            switch(code){
                case 401:case 403:return new MimoProblem("MiMo 未接受密钥或此账户没有对应模型的权限。请检查 AI 工作总结的连接设置。");
                case 402:return new MimoProblem("MiMo 账户余额不足，仍可使用离线内容。");
                case 429:return new MimoProblem("MiMo 请求受限，请稍后再试。");
                case 400:case 404:return new MimoProblem("MiMo 未接受请求，请检查模型、音色或账户可用范围。");
                default:return new MimoProblem("MiMo 暂时不可用（HTTP "+code+"），请稍后再试。");
            }
        }

        async Task<Message> SendAsync(object payload,CancellationToken ct)
        {
            ct.ThrowIfCancellationRequested();
            var json=new JavaScriptSerializer{MaxJsonLength=ResponseLimit,RecursionLimit=18};
            using(var request=new HttpRequestMessage(HttpMethod.Post,MimoClient.Endpoint))
            {
                string key;
                try{key=MimoCredential.Validate(credential());}
                catch{throw new MimoProblem("请先在「AI 工作总结 → 连接设置」保存可用的 MiMo API Key。");}
                request.Headers.Add("api-key",key);
                request.Content=new StringContent(json.Serialize(payload),Encoding.UTF8,"application/json");
                using(var reply=await client.SendAsync(request,HttpCompletionOption.ResponseContentRead,ct).ConfigureAwait(false))
                {
                    ct.ThrowIfCancellationRequested();
                    if(!reply.IsSuccessStatusCode)throw Failure((int)reply.StatusCode);
                    var body=reply.Content==null?"":await reply.Content.ReadAsStringAsync().ConfigureAwait(false);
                    if(body.Length==0||body.Length>ResponseLimit)throw new MimoProblem("MiMo 没有返回可用的内容。");
                    var response=json.Deserialize<Reply>(body);
                    var first=response==null||response.choices==null||response.choices.Length==0?null:response.choices[0];
                    if(first==null||first.message==null||first.finish_reason!="stop")throw new MimoProblem("MiMo 没有完整回答，请换个简短的问题试试。");
                    ct.ThrowIfCancellationRequested();
                    return first.message;
                }
            }
        }

        internal async Task<string> AskAsync(int who,string question,List<KeyValuePair<string,string>> history,CancellationToken ct)
        {
            if(who<0||who>=4||String.IsNullOrWhiteSpace(question)||question.Length>140)throw new MimoProblem("请填写不超过 140 字的问题。");
            var messages=new List<object>{new{role="system",content=English?EnglishInstruction+EnglishGuides[who]:Instruction+Guides[who]}};
            for(int i=Math.Max(0,history.Count-3);i<history.Count;i++)
            {
                messages.Add(new{role="user",content=history[i].Key});
                messages.Add(new{role="assistant",content=history[i].Value});
            }
            messages.Add(new{role="user",content=question});
            var answer=await SendAsync(new{model=ChatModel,stream=false,max_completion_tokens=320,thinking=new{type="disabled"},messages},ct).ConfigureAwait(false);
            string s=Clean(answer.content,121);
            if(s.Length==0)throw new MimoProblem("没有收到文字回答，请稍后再试。");
            return s.Length<=120?s:Clean(s,119)+"…";
        }
        internal async Task<string> TranscribeAsync(byte[] wav,CancellationToken ct)
        {
            if(wav==null||wav.Length>640044)throw new InvalidDataException();
            SageVoiceAudio.Validate(wav,20);
            var item=new{type="input_audio",input_audio=new{data="data:audio/wav;base64,"+Convert.ToBase64String(wav),format="wav"}};
            var response=await SendAsync(new{model=AsrModel,stream=false,messages=new[]{new{role="user",content=new[]{item}}},asr_options=new{language="auto"}},ct).ConfigureAwait(false);
            string result=Clean(response.content,141);
            if(result.Length==0)throw new MimoProblem("没有听清，试着靠近麦克风或改为输入文字。");
            return result.Length<=140?result:Clean(result,139)+"…";
        }
        internal async Task<byte[]> SpeakAsync(string text,int who,string voice,CancellationToken ct,bool? english=null)
        {
            if(who< -1||who>3||String.IsNullOrWhiteSpace(text)||text.Length>160)throw new MimoProblem("请选择一段不超过 160 字的回答。");
            if(who>=0&&String.IsNullOrEmpty(voice))voice=Presets[who];
            if(Array.IndexOf(who<0?Voices:TalkVoices,voice)<0)throw new MimoProblem("请选择小米预置音色。");
            string instruction=who<0?"用轻柔亲切的中文，节奏舒缓，自然地提醒休息。":(english??English)?
                "Read the exact text in English. "+EnglishTones[who]:"请用自然普通话，按原文朗读。"+Tones[who];
            var reply=await SendAsync(new{model=TtsModel,stream=false,messages=new[]{new{role="user",content=instruction},new{role="assistant",content=text}},audio=new{format="wav",voice}},ct).ConfigureAwait(false);
            if(reply.audio==null||String.IsNullOrWhiteSpace(reply.audio.data))throw new MimoProblem("没有收到合成语音。");
            byte[] buffer=Convert.FromBase64String(reply.audio.data);
            try
            {
                SageVoiceAudio.Validate(buffer,who<0?18:90);
                ct.ThrowIfCancellationRequested();
                return buffer;
            }
            catch{Clear(buffer);throw;}
        }

        internal static string Friendly(Exception ex)
        {
            if(ex is MimoProblem)return ex.Message;
            if(ex is OperationCanceledException)return "请求超时，已停止。";
            if(ex is HttpRequestException)return "无法连接 MiMo 或响应过大，请检查网络后重试。";
            if(ex is InvalidDataException||ex is FormatException)return "语音格式不支持，请选用 16 位 PCM WAV。";
            return "本次操作未完成，请检查网络或音频设备。";
        }
        internal static void Clear(byte[] bytes){if(bytes!=null)Array.Clear(bytes,0,bytes.Length);}
        public void Dispose(){client.Dispose();}
    }

    internal sealed class SageConversation : IDisposable
    {
        readonly SageMimo api;
        readonly List<KeyValuePair<string,string>> memory=new List<KeyValuePair<string,string>>();
        readonly Action<string,string> notify;
        readonly Func<ISageAudio> createAudio;
        readonly Func<bool> available;
        internal readonly int Sage;
        internal Func<string,CancellationToken,Task<byte[]>> Reader,ReaderZh;
        internal int DurationMs {get;private set;}
        ISageAudio recorder,speaker;
        byte[] recorded;
        DispatcherTimer deadline;
        CancellationTokenSource pending;
        int generation;
        bool disposed;
        internal bool VoiceBusy{get{return recorder!=null||speaker!=null||pending!=null;}}
        internal bool HasVoiceOperation{get{return VoiceBusy||recorded!=null;}}
        internal SageConversation(int who,SageMimo api,Func<bool> available,Action<string,string> notify,Func<ISageAudio> create=null)
        {
            Sage=who;this.api=api;this.available=available;this.notify=notify;createAudio=create??(()=>new SageVoiceAudio());
        }
        void SetClock(int seconds,Action tick)
        {
            CancelClock();
            var clock=new DispatcherTimer{Interval=TimeSpan.FromSeconds(seconds)};
            clock.Tick+=delegate{clock.Stop();if(!disposed&&clock==deadline){deadline=null;tick();}};
            deadline=clock;clock.Start();
        }
        void CancelClock(){if(deadline!=null){deadline.Stop();deadline=null;}}
        void Stop()
        {
            generation++;DurationMs=0;CancelClock();
            var token=pending;pending=null;
            if(token!=null)token.Cancel();
            if(recorder!=null){recorder.Dispose();recorder=null;}
            if(speaker!=null){speaker.Dispose();speaker=null;}
            SageMimo.Clear(recorded);recorded=null;
        }
        internal void Interrupt(){if(disposed)return;Stop();notify("cancelled","已停止本次操作。");}
        internal void Status()
        {
            notify("ready",available()?"MiMo 已配置 · 发送问题及最近三轮对话。录音确认后上传，朗读发送所选回答。按量计费。":
                "未配置 MiMo。请在「AI 工作总结 → 连接设置」保存密钥，也可继续看离线问答。");
        }
        void FinishRecording()
        {
            if(recorder==null)return;
            var current=recorder;recorder=null;CancelClock();
            try
            {
                recorded=current.Finish();
                SetClock(60,delegate{Stop();notify("cancelled","一分钟内未确认，录音已清除。");});
                notify("recorded","录音仅在内存中，确认后发送给小米转写。");
            }
            catch{Stop();notify("error","录音太短或设备不可用，请按住说话至少一秒。");}
            finally{current.Dispose();}
        }
        internal async void Command(string action,string text)
        {
            if(disposed)return;
            if(action=="status"){Status();return;}
            if(action=="stop"){Interrupt();return;}
            if(action=="release"){FinishRecording();return;}
            if(action!="record"&&action!="transcribe"&&action!="ask"&&action!="read"&&action!="readzh")return;
            if(VoiceBusy)return; // 已有请求时连点不重复付费。
            if(!available()&&(action!="read"||Reader==null)&&(action!="readzh"||ReaderZh==null)){Stop();notify("error","请先在 AI 工作总结的连接设置中填写 MiMo 密钥。");return;}
            if(action=="record")
            {
                Stop();
                try
                {
                    recorder=createAudio();recorder.Record();
                    SetClock(20,FinishRecording);
                    notify("recording","正在本机录音，松开结束，最多 20 秒。");
                }
                catch{Stop();notify("error","无法打开麦克风，请检查 Windows 麦克风权限和默认输入设备。");}
                return;
            }
            byte[] take=null;
            if(action=="transcribe")
            {
                take=recorded;recorded=null;
                if(take==null){notify("error","没有可转写的录音，请重新录制。");return;}
            }
            Stop();
            int turn=generation;
            using(var job=new CancellationTokenSource())
            {
                pending=job;
                try
                {
                    if(action=="ask")
                    {
                        notify("asking","正在请教…");
                        string q=SageMimo.Clean(text,141);
                        string a=await api.AskAsync(Sage,q,memory,job.Token);
                        if(turn!=generation||disposed)return;
                        memory.Add(new KeyValuePair<string,string>(q,a));
                        if(memory.Count>3)memory.RemoveAt(0);
                        notify("answer",a);
                    }
                    else if(action=="transcribe")
                    {
                        notify("transcribing","小米正在转写，文字可先修改再发送。");
                        string result=await api.TranscribeAsync(take,job.Token);
                        if(turn==generation&&!disposed)notify("transcript",result);
                    }
                    else
                    {
                        notify("speaking","正在准备朗读…");
                        var clean=SageMimo.Clean(text,161);
                        var reader=action=="readzh"?ReaderZh:Reader;
                        byte[] wav=await (reader==null?api.SpeakAsync(clean,Sage,null,job.Token):reader(clean,job.Token));
                        try
                        {
                            if(turn!=generation||disposed)return;
                            DurationMs=SageVoiceAudio.DurationMs(wav);
                            speaker=createAudio();
                            speaker.Play(wav,delegate{
                                if(turn==generation&&!disposed){speaker=null;DurationMs=0;notify("done","朗读结束。");}
                            });
                            if(speaker!=null)notify("speaking","正在朗读…");
                        }
                        finally{SageMimo.Clear(wav);}
                    }
                }
                catch(Exception ex)
                {
                    if(turn==generation&&!disposed){
                        DurationMs=0;
                        if(speaker!=null){speaker.Dispose();speaker=null;}
                        notify("error",SageMimo.Friendly(ex));
                    }
                }
                finally{if(pending==job)pending=null;SageMimo.Clear(take);}
            }
        }
        public void Dispose()
        {
            if(disposed)return;
            disposed=true;Stop();memory.Clear();api.Dispose();
        }
    }

    public sealed partial class DesktopController
    {
        SageConversation sageConversation;
        WalkSession sageVoiceOwner;
        void StopSageVoice()
        {
            CancelVoicePreview();
            var current=sageConversation;sageConversation=null;sageVoiceOwner=null;
            if(current!=null)current.Dispose();
        }
        void HandleSageVoice(WalkSession session,string message)
        {
            if(session==null||walk!=session||disposed||exiting||session.Failed||!session.AtlasSent||message==null||message.Length>240)return;
            var pieces=message.Split(new[]{'|'},4);
            int index;
            if(pieces.Length<3||pieces[0]!="sagevoice"||!WalkNumber(pieces[1],3,out index))return;
            string action=pieces[2],text=pieces.Length==4?pieces[3]:"";
            Action<string,string> report=(state,info)=>{
                if(disposed||exiting||walk!=session||session.Failed)return;
                var choice=SavedVoices;
                var code=choice.Selected(index,LanguageEnglish);
                int durationMs=state=="speaking"&&sageConversation!=null?sageConversation.DurationMs:0;
                bool canRead=SageVoiceOptions.Router(code)?!String.IsNullOrEmpty(CredentialForSpeech(choice)):digestKey.Available;
                string label=SageVoiceOptions.Label(code,LanguageEnglish);
                var zh=choice.Selected(index,false);
                bool canReadZh=SageVoiceOptions.Router(zh)?!String.IsNullOrEmpty(CredentialForSpeech(choice)):digestKey.Available;
                string voiceZh=SageVoiceOptions.Label(zh,LanguageEnglish);
                string textOut=LanguageEnglish&&state!="answer"&&state!="transcript"?SageVoiceOptions.Translate(info):info;
                PostWalk(session,new{kind="sagevoice",sage=index,state,text=textOut,available=digestKey.Available,voice=label,canRead,voiceZh,canReadZh,durationMs,playing=durationMs>0});
            };
            if(action=="settings"){
                if(session.View.WindowState!=WindowState.Minimized && !speechReminder && duePane==null && reminder==null)
                    OpenSageVoices(session.View);
                return;
            }
            if(action=="cancel")
            {
                if(sageVoiceOwner==session&&sageConversation!=null&&sageConversation.Sage==index){
                    StopSageVoice();report("cancelled","本次对话已清除。");
                }
                return;
            }
            if(!SageAvailable(index)){StopSageVoice();report("error","请先开通这条林径。");return;}
            if(action=="status"&&(sageVoiceOwner!=session||sageConversation==null||sageConversation.Sage!=index))
            {
                StopSageVoice();
                sageVoiceOwner=session;
                var client=new SageMimo(digestKey.Read){English=LanguageEnglish};
                sageConversation=new SageConversation(index,client,()=>digestKey.Available,report);
                sageConversation.Reader=(phrase,token)=>ReadSageText(SavedVoices,index,LanguageEnglish,phrase,client,token);
                sageConversation.ReaderZh=(phrase,token)=>ReadSageText(SavedVoices,index,false,phrase,client,token);
            }
            if(sageVoiceOwner!=session||sageConversation==null||sageConversation.Sage!=index){
                report("error","请重新进入居所开始对话。");return;
            }
            if(action=="release"||action=="stop"||action=="status"){sageConversation.Command(action,text);return;}
            if(speechReminder||duePane!=null||reminder!=null||session.View.WindowState==WindowState.Minimized||
                coachHost.ActiveSurface==BreakSurface.Coach||session.InBreak&&(!engine.IsBreak||engine.State!=RunState.Running||engine.Remaining(DateTime.UtcNow)<1000))
            {
                sageConversation.Interrupt();return;
            }
            if(action=="read"||action=="readzh"||action=="record"){
                CancelVoicePreview();
                if(restSpeech!=null)restSpeech.Stop();
            }
            sageConversation.Command(action,text);
        }
    }
}
