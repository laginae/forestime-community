// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Text;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Runtime.Serialization;
using System.Speech.Synthesis;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;
using System.Text.RegularExpressions;
using System.Security.Cryptography;

namespace Forestime
{
    // 仅在本机以 Windows 当前用户加密保存。不要放入 SavedState、常规日志、迁移或网络同步。
    [DataContract]
    internal sealed class SpeechChoices
    {
        [DataMember] internal bool Rest, Coach, Encourage, Online, UseMimoPack;
        [DataMember] internal string Model = "fish-audio/s2.1-pro";
        [DataMember] internal string Voice = "7fe3682ee0e44dc88d1b12000cc15268";
        [DataMember] internal string Key = "";
        internal static string Check(SpeechChoices s)
        {
            if (s.Online && s.UseMimoPack) return "请选择一种声音来源。";
            if (s.Key == null || (s.Key.Length > 0 && !Regex.IsMatch(s.Key, @"\A[A-Za-z0-9_\-.]{12,512}\z")))
                return "请检查密钥，不要包含空格、引号或换行。";
            if (!Regex.IsMatch(s.Model ?? "", @"\A[a-zA-Z0-9._-]{1,60}/[a-zA-Z0-9._-]{1,80}\z") ||
                !Regex.IsMatch(s.Voice ?? "", @"\A[a-zA-Z0-9_\-.]{1,120}\z"))
                return "请填写正确的模型与声音 ID，也可恢复推荐声音。";
            if (s.Online && s.Key.Length == 0) return "请填写 OpenRouter 密钥，或关闭云端语音改用 Windows 朗读。";
            return null;
        }
    }

    // 只存允许的 10 句固定提示，整包一次提交。更新中断或失败时保留旧包。
    internal sealed class MimoRestPack
    {
        const int FileLimit=20*1024*1024, ClipLimit=3600000;
        readonly string file;
        internal string Voice {get;private set;}
        internal bool Available {get{return !String.IsNullOrEmpty(Voice);}}
        internal bool Present {get{return File.Exists(file);}}
        internal MimoRestPack(string root)
        {
            file=Path.Combine(root,"rest-mimo-pack.protected");
            if(Present)try{Read(null);}catch{Voice=null;}
        }
        static string Stamp(string id){return LocalFiles.Hash(SageMimo.TtsModel+"|"+id+"|"+RestSpeech.Lines[id]);}
        internal byte[] Read(string id)
        {
            if(!Present||new FileInfo(file).Length>FileLimit)throw new InvalidDataException();
            var bytes=ProtectedData.Unprotect(File.ReadAllBytes(file),null,DataProtectionScope.CurrentUser);
            try{
                using(var input=new BinaryReader(new MemoryStream(bytes),Encoding.UTF8)){
                    if(input.ReadString()!="Forestime-Cues-1")throw new InvalidDataException();
                    string name=input.ReadString();
                    if(Array.IndexOf(SageMimo.Voices,name)<0 && name!="本地导入")throw new InvalidDataException();
                    var entries=new HashSet<string>();byte[] found=null;
                    for(int i=0;i<RestSpeech.Lines.Count;i++){
                        string key=input.ReadString();
                        if(!RestSpeech.Lines.ContainsKey(key)||!entries.Add(key)||input.ReadString()!=Stamp(key))throw new InvalidDataException();
                        int size=input.ReadInt32();
                        if(size<44||size>ClipLimit||size>bytes.Length-input.BaseStream.Position)throw new InvalidDataException();
                        if(id==null||key==id){
                            var clip=input.ReadBytes(size);
                            SageVoiceAudio.Validate(clip,18);
                            if(key==id)found=clip;else SageMimo.Clear(clip);
                        }else input.BaseStream.Seek(size,SeekOrigin.Current);
                    }
                    if(input.BaseStream.Position!=bytes.Length||(id!=null&&found==null))throw new InvalidDataException();
                    Voice=name;return found;
                }
            }finally{SageMimo.Clear(bytes);}
        }
        internal async Task PrepareAsync(string voice, SageMimo client, string folder, Action<int> progress,CancellationToken ct)
        {
            bool local=folder!=null;
            if(local)voice="本地导入";
            else if(client==null||Array.IndexOf(SageMimo.Voices,voice)<0)throw new InvalidDataException();
            using(var data=new MemoryStream())
            using(var writer=new BinaryWriter(data,Encoding.UTF8)){
                try{
                    writer.Write("Forestime-Cues-1");writer.Write(voice);
                    int i=0;
                    foreach(var line in RestSpeech.Lines){
                        ct.ThrowIfCancellationRequested();
                        progress(++i);
                        byte[] clip;
                        if(local){
                            string path=Path.Combine(folder,line.Key+".wav");
                            if(!File.Exists(path)||new FileInfo(path).Length>ClipLimit)throw new InvalidDataException();
                            clip=File.ReadAllBytes(path);
                        }else clip=await client.SpeakAsync(line.Value,-1,voice,ct);
                        try{
                            if(clip.Length>ClipLimit||data.Length+clip.Length>FileLimit-4096)throw new InvalidDataException();
                            SageVoiceAudio.Validate(clip,18);
                            writer.Write(line.Key);writer.Write(Stamp(line.Key));writer.Write(clip.Length);writer.Write(clip);
                        }finally{SageMimo.Clear(clip);}
                    }
                    writer.Flush();ct.ThrowIfCancellationRequested();
                    var plain=data.ToArray();
                    try{
                        var encrypted=ProtectedData.Protect(plain,null,DataProtectionScope.CurrentUser);
                        ct.ThrowIfCancellationRequested();
                        LocalFiles.Atomic(file,encrypted);Voice=voice;
                    }finally{SageMimo.Clear(plain);}
                }finally{SageMimo.Clear(data.GetBuffer());}
            }
        }
        internal void Remove(){File.Delete(file);Voice=null;}
    }

    internal sealed class RestSpeech : IDisposable
    {
        const string Endpoint = "https://openrouter.ai/api/v1/audio/speech";
        const int MaxResponse = 1024 * 1024;
        readonly HttpClient client;
        readonly string config;
        readonly Dictionary<string, byte[]> cache = new Dictionary<string, byte[]>();
        internal SpeechChoices Choices = new SpeechChoices();
        internal string LastStatus = "";
        internal bool ReadFailed;
        internal Action<string> OnStatus;
        SpeechSynthesizer local;
        ISageAudio offlineSpeaker;
        readonly string speechRoot;
        MimoRestPack pack;
        internal MimoRestPack Pack {get{return pack??(pack=new MimoRestPack(speechRoot));}}
        MediaPlayer sound;
        CancellationTokenSource pending;
        DispatcherTimer timeout;
        string track;
        int generation;
        DateTime retry = DateTime.MinValue;
        internal static readonly Dictionary<string, string> Lines = new Dictionary<string, string>
        {
            { "rest", "辛苦啦，休息一会儿。喝口水，让眼睛看看远处。" },
            { "soon", "还有二十秒。慢慢收尾，不用着急。" },
            { "ease", "不赶时间，按自己的节奏来。" },
            { "ready", "先确认身边有足够空间。觉得不舒服就停下来。" },
            { "begin", "可以开始了。轻轻地动，保持自然呼吸。" },
            { "taiji", "太极二十四式，先看示意。双脚踩稳，不必做高难度动作。" },
            { "still", "松肩，双脚站稳，保持自然呼吸。" },
            { "steady", "做得很好，累了也可以歇一歇。" },
            { "close", "慢慢收回，放松双手。" },
            { "test", "你好，我是森时。休息的时候，记得照顾好自己。" }
        };

        internal RestSpeech(string root, HttpMessageHandler handler = null)
        {
            speechRoot=root;
            config = Path.Combine(root, "rest-speech.protected");
            client = new HttpClient(handler ?? new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false });
            client.Timeout = TimeSpan.FromSeconds(6);
            client.MaxResponseContentBufferSize = MaxResponse;
            if (!File.Exists(config)) return;
            try
            {
                var s = LocalFiles.Parse<SpeechChoices>(LocalFiles.ReadSecret(config));
                if (s != null && SpeechChoices.Check(s) == null) Choices = s;
                else ReadFailed = true;
            }
            catch { ReadFailed = true; }
            if (ReadFailed) LastStatus = "无法读取这台电脑的语音设置。语音已关闭，请重新设置。";
        }

        internal bool Save(SpeechChoices choices)
        {
            if (SpeechChoices.Check(choices) != null) return false;
            try { LocalFiles.SaveSecret(config, LocalFiles.Json(choices)); }
            catch { return false; }
            Stop();
            cache.Clear(); retry = DateTime.MinValue;
            Choices = choices; ReadFailed = false; LastStatus = "";
            return true;
        }

        // 仅允许固定的休息提示。网页只发动作事件，不接触密钥、不指定模型、不上传文字。
        internal async Task<byte[]> FetchAsync(SpeechChoices s, string id, CancellationToken ct)
        {
            if (!s.Online || SpeechChoices.Check(s) != null || !Lines.ContainsKey(id)) return null;
            string body = new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(new {
                model = s.Model, voice = s.Voice, input = Lines[id], response_format = "mp3",
                provider = new { data_collection = "deny", zdr = true }
            });
            using (var request = new HttpRequestMessage(HttpMethod.Post, Endpoint))
            {
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", s.Key);
                request.Content = new StringContent(body, Encoding.UTF8, "application/json");
                using (var reply = await client.SendAsync(request, HttpCompletionOption.ResponseContentRead, ct).ConfigureAwait(false))
                {
                    if (!reply.IsSuccessStatusCode || reply.Content == null) return null;
                    var h = reply.Content.Headers.ContentType;
                    if (h == null || !(h.MediaType == "audio/mpeg" || h.MediaType == "audio/mp3" || h.MediaType == "application/octet-stream")) return null;
                    byte[] b = await reply.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
                    ct.ThrowIfCancellationRequested();
                    if (b == null || b.Length < 64 || b.Length > MaxResponse) return null;
                    return ((b[0] == 73 && b[1] == 68 && b[2] == 51) || (b[0] == 255 && (b[1] & 224) == 224)) ? b : null;
                }
            }
        }
        void Status(string s) { LastStatus = s; if (OnStatus != null) OnStatus(s); }

        internal void Stop()
        {
            generation++;
            if(offlineSpeaker!=null){offlineSpeaker.Dispose();offlineSpeaker=null;}
            if (pending != null) { pending.Cancel(); pending = null; }
            if (timeout != null) { timeout.Stop(); timeout = null; }
            if (local != null) { try { local.SpeakAsyncCancelAll(); } catch { } }
            CloseAudio();
        }

        void CloseAudio()
        {
            if (sound != null) { try { sound.Close(); } catch { } sound = null; }
            var file = track; track = null;
            if (file != null) { try { File.Delete(file); } catch { } }
        }

        void SayWindows(string id, string prefix)
        {
            try
            {
                if (local == null)
                {
                    var synth = new SpeechSynthesizer();
                    try
                    {
                        foreach (var voice in synth.GetInstalledVoices())
                        {
                            if (voice.Enabled && voice.VoiceInfo.Culture.TwoLetterISOLanguageName == "zh")
                            {
                                synth.SelectVoice(voice.VoiceInfo.Name); local = synth; break;
                            }
                        }
                    }
                    finally { if (local == null) synth.Dispose(); }
                }
                if (local == null) { Status(prefix + "未找到 Windows 中文语音，请先安装中文语音包。"); return; }
                local.Rate = -1;
                local.SpeakAsync(Lines[id]);
                Status(prefix + "正在使用 Windows 中文语音。");
            }
            catch { Status(prefix + "本机中文朗读不可用，请检查语音包和输出设备。"); }
        }

        internal async void Say(string id, SpeechChoices s, Func<bool> stillValid)
        {
            if (!Lines.ContainsKey(id) || SpeechChoices.Check(s) != null || !stillValid()) return;
            Stop();
            int turn = generation;
            if (s.UseMimoPack)
            {
                byte[] clip=null;
                try{
                    clip=Pack.Read(id);
                    offlineSpeaker=new SageVoiceAudio();
                    offlineSpeaker.Play(clip,()=>{if(turn==generation)offlineSpeaker=null;});
                    Status("正在使用离线语音包 · "+Pack.Voice+"。");
                }catch{
                    if(offlineSpeaker!=null){offlineSpeaker.Dispose();offlineSpeaker=null;}
                    SayWindows(id,"离线包不可用。");
                }finally{SageMimo.Clear(clip);}
                return;
            }
            if (!s.Online) { SayWindows(id, ""); return; }
            string hash = LocalFiles.Hash(s.Model + "|" + s.Voice + "|" + Lines[id]);
            try
            {
                byte[] data;
                bool preview = id == "test";
                if (preview || !cache.TryGetValue(hash, out data))
                {
                    if (!preview && DateTime.UtcNow < retry) { SayWindows(id, "云端暂不可用。"); return; }
                    Status("正在准备 OpenRouter 语音…");
                    using (var token = new CancellationTokenSource())
                    {
                        pending = token;
                        try { data = await FetchAsync(s, id, token.Token); }
                        finally { if (pending == token) pending = null; }
                    }
                    if (generation != turn || !stillValid()) return;
                    if (data == null) { retry = DateTime.UtcNow.AddMinutes(5); SayWindows(id, "云端未返回可播放的音频，请检查密钥、余额和声音。"); return; }
                    retry = DateTime.MinValue;
                    if (!preview) cache[hash] = data;
                }
                track = Path.Combine(Path.GetTempPath(), "forestime-community-cue-" + Guid.NewGuid().ToString("N") + ".mp3");
                File.WriteAllBytes(track, data);
                var player = sound = new MediaPlayer();
                player.MediaOpened += delegate {
                    if (turn != generation || sound != player) return;
                    if (!stillValid()) { Stop(); return; }
                    try { player.Play(); Status("正在使用 OpenRouter 语音。"); }
                    catch { CloseAudio(); SayWindows(id, "云端音频无法播放。"); }
                };
                player.MediaEnded += delegate { if (sound == player) CloseAudio(); };
                player.MediaFailed += delegate {
                    if (turn != generation || sound != player) return;
                    CloseAudio(); if (stillValid()) SayWindows(id, "云端音频无法播放。");
                };
                timeout = new DispatcherTimer { Interval = TimeSpan.FromSeconds(12) };
                timeout.Tick += delegate { if (turn == generation) Stop(); };
                timeout.Start();
                player.Volume = .76;
                player.Open(new Uri(track, UriKind.Absolute));
            }
            catch
            {
                if (generation != turn || !stillValid()) return;
                CloseAudio(); retry = DateTime.UtcNow.AddMinutes(5);
                SayWindows(id, "云端语音暂不可用。");
            }
        }
        public void Dispose()
        {
            Stop(); cache.Clear(); client.Dispose();
            if (local != null) { try { local.Dispose(); } catch { } local = null; }
        }
    }

    public sealed partial class DesktopController
    {
        RestSpeech restSpeech;
        ToolPane speechPane;
        bool speechReminder, speechRest, speechSoon, speechCheer, speechLesson, speechInterrupted, speechDue;
        DateTime speechLast;
        readonly HashSet<string> lessonSaid = new HashSet<string>();
        RestSpeech Speech { get { return restSpeech ?? (restSpeech = new RestSpeech(store.DirectoryPath)); } }

        void StopRestSpeech()
        {
            if (sageVoicesPane != null) sageVoicesPane.View.Close();
            StopSageVoice();
            if (speechPane != null) speechPane.View.Close();
            if (restSpeech != null) { restSpeech.Dispose(); restSpeech = null; }
        }
        void SpeechReminderActive(bool active)
        {
            if(active)CancelVoicePreview();
            speechReminder = active;
            if(active&&sageConversation!=null)sageConversation.Interrupt();
            if (active && restSpeech != null) restSpeech.Stop();
        }
        bool ReadyForSpeech()
        {
            return !exiting && !disposed && !speechReminder && reminder == null && duePane == null && engine.IsBreak &&
                engine.State == RunState.Running && engine.Remaining(DateTime.UtcNow) > 5500;
        }
        void SyncSpeech(DateTime now)
        {
            if(duePane!=null&&voicePreview!=null)CancelVoicePreview();
            if (duePane!=null&&!speechDue&&sageConversation!=null)sageConversation.Interrupt();
            if (duePane != null && !speechDue && restSpeech != null) restSpeech.Stop();
            speechDue = duePane != null;
            if (!engine.IsBreak || !engine.IsActive)
            {
                if (speechRest && restSpeech != null) restSpeech.Stop();
                speechRest = speechSoon = speechCheer = speechLesson = speechInterrupted = false;
                return;
            }
            bool fresh = !speechRest;
            speechRest = true;
            if (engine.State != RunState.Running || speechReminder || engine.Remaining(now) < 1500)
            {
                if (!speechInterrupted && restSpeech != null && speechPane == null) restSpeech.Stop();
                speechInterrupted = true;
                return;
            }
            speechInterrupted = false;
            if (speechLesson && coachHost.ActiveSurface != BreakSurface.Coach)
            {
                speechLesson = false;
                if (restSpeech != null) restSpeech.Stop();
            }
            var pref = Speech.Choices;
            coachHost.SpeechAvailable = pref.Coach;
            var remaining = engine.Remaining(now);
            if (!pref.Rest || !ReadyForSpeech() || speechPane != null) return;
            bool inClass = coachHost.ActiveSurface == BreakSurface.Coach && coachHost.ActiveClipId != null;
            if (inClass) return;
            if (fresh && remaining >= 26000 && engine.DurationMs - remaining < 3500)
                RestLine("rest");
            else if (!speechSoon && remaining <= 20000 && remaining >= 16500)
            {
                speechSoon = true;
                if ((now - speechLast).TotalSeconds > 15) RestLine("soon");
            }
            else if (!speechCheer && pref.Encourage && engine.DurationMs >= 120000 &&
                remaining > 40000 && remaining < engine.DurationMs * .5 && (now - speechLast).TotalSeconds > 25)
            {
                speechCheer = true;
                RestLine("ease");
            }
        }
        void RestLine(string id)
        {
            if(voicePreview!=null||sageConversation!=null&&sageConversation.VoiceBusy)return;
            speechLast = DateTime.UtcNow;
            int session = coachHost.RestSession;
            Speech.Say(id, Speech.Choices, () => ReadyForSpeech() && coachHost.RestSession == session &&
                !(coachHost.ActiveSurface == BreakSurface.Coach && coachHost.ActiveClipId != null));
        }
        // 仅响应播放器发来的固定事件。休息计时、换项与用户偏好均由宿主决定。
        bool HandleSpeechCommand(string message, bool inBreak)
        {
            if (message.Length > 160) return false;
            var p = message.Split('|');
            if (p.Length < 3) return false;
            bool cue = p[1] == "say";
            int session;
            if (!inBreak || !Int32.TryParse(p[2], out session) || session != coachHost.RestSession || coachHost.ActiveSurface != BreakSurface.Coach) return cue;
            if (!cue)
            {
                if (p[1] == "start") lessonSaid.Clear();
                if (p[1] == "pause" || p[1] == "skip" || p[1] == "stop" || p[1] == "plain" || p[1] == "walk" || p[1] == "fail")
                    if (restSpeech != null) restSpeech.Stop();
                return false;
            }
            if (p.Length == 4 && p[3] == "quiet") { if (restSpeech != null) restSpeech.Stop(); return true; }
            if (p.Length != 5 || !ReadyForSpeech() || speechPane != null || coachHost.Clock.State != CoachPlaybackState.Play ||
                coachHost.ActiveClipId != p[3] || !Speech.Choices.Coach) return true;
            string id = p[4];
            if (id != "ready" && id != "begin" && id != "steady" && id != "close") return true;
            if (id == "steady" && !Speech.Choices.Encourage) return true;
            if (!lessonSaid.Add(id)) return true;
            if (id == "ready")
            {
                if (p[3] == "tai-chi-24") id = "taiji";
                if (p[3] == "standing-pole") id = "still";
            }
            speechLesson = true;
            speechLast = DateTime.UtcNow;
            Speech.Say(id, Speech.Choices, () => ReadyForSpeech() && coachHost.RestSession == session &&
                coachHost.ActiveSurface == BreakSurface.Coach && coachHost.Clock.State == CoachPlaybackState.Play &&
                coachHost.ActiveClipId == p[3]);
            return true;
        }
        void OpenSpeechOptions()
        {
            if (speechPane != null) { ShowTool(speechPane, false); return; }
            var pane = speechPane = new ToolPane(window, "语音提醒与鼓励", 514, 647);
            double expandedHeight = pane.View.Height;
            var current = Speech.Choices;
            var rest = ToolPane.Check(pane.Body, "休息开始、即将结束时提醒", current.Rest);
            var coach = ToolPane.Check(pane.Body, "跟练时提示准备、开始与收势", current.Coach);
            var cheer = ToolPane.Check(pane.Body, "在休息或跟练中途加一句鼓励", current.Encourage);
            rest.Name = "SpeakOnRest"; coach.Name = "SpeakOnCoach"; cheer.Name = "SpeakToEncourage";
            coach.IsEnabled = coachHost.PersonalUse;
            pane.Body.Children.Add(ToolPane.Label(coach.IsEnabled ?
                "语音和提示音分开设置。跟练时，可在画面右上角单独关闭本次语音。" :
                "跟练语音仅在已开放示范的安装中可用。休息提醒不受影响。", false));
            Action enableCheer = delegate { cheer.IsEnabled = rest.IsChecked == true || (coach.IsEnabled && coach.IsChecked == true); };
            rest.Click += delegate { enableCheer(); }; coach.Click += delegate { enableCheer(); }; enableCheer();
            pane.Body.Children.Add(ToolPane.Label("声音来源", true));
            var online = ToolPane.Check(pane.Body, "使用 OpenRouter 在线语音（按量计费）", current.Online);
            online.Name = "SpeakOnline";
            var offline = new StackPanel();
            pane.Body.Children.Add(offline);
            var localMode=ToolPane.Choices(offline,"本机语音来源",new[]{"Windows 中文朗读","小米 MiMo 离线语音包"},current.UseMimoPack?1:0);
            localMode.Name="RestVoiceSource";
            var localNote=ToolPane.Label("使用已安装的 Windows 中文声音，或在上方选择「小米 MiMo 离线语音包」。",false);
            offline.Children.Add(localNote);
            var options=new StackPanel();
            offline.Children.Add(options);
            options.Children.Add(ToolPane.Label("离线语音包",true));
            var packInfo=ToolPane.Label("",false);
            options.Children.Add(packInfo);
            var packRow=ToolPane.Row(options);
            var tones=ToolPane.Choices(packRow,"生成离线包的音色",new[]{"默认音色","茉莉","白桦","冰糖","苏打"},
                Math.Max(0,Array.IndexOf(SageMimo.Voices,Speech.Pack.Voice)));
            tones.Name="RestPackVoice";
            Button createPack=pane.Button(packRow,"生成离线包",delegate{},true);
            Button erasePack=pane.Button(packRow,"移除",delegate{},false);
            Button abortPack=pane.Button(packRow,"取消",delegate{},false);
            options.Children.Add(ToolPane.Label("生成时使用 AI 工作总结中保存的 MiMo 密钥，向小米发送 10 句内置提示和音色设置，按量计费。生成后只在本机播放，断网也能用。",false));
            var importPanel=new Expander{Header="已有授权语音？从本机导入",Margin=new Thickness(0,6,0,5)};
            var importBody=new StackPanel();importPanel.Content=importBody;options.Children.Add(importPanel);
            importBody.Children.Add(ToolPane.Label("将以下 10 个 16 位 PCM WAV 文件放在同一文件夹，每段最长 18 秒。选择 rest.wav，其他音频一并从该目录读取，全程离线。",false));
            foreach(var line in RestSpeech.Lines)importBody.Children.Add(ToolPane.Label(line.Key+".wav  ·  "+line.Value,false));
            Button importPack=pane.Button(importBody,"选择 rest.wav",delegate{},false);
            CancellationTokenSource packTask=null;
            bool confirmBuild=false,confirmRemove=false;
            Action refreshPack=delegate{
                if(speechPane!=pane)return;
                var pack=Speech.Pack;
                packInfo.Text=pack.Available?"已安装 · "+(pack.Voice=="mimo_default"?"默认音色":pack.Voice)+"。试听使用已安装的声音。":
                    pack.Present?"旧语音包不可用，请重新生成或导入。":"还没有离线包。先选择音色，再生成或导入。";
                createPack.Content=confirmBuild?"确认计费生成":"生成离线包";
                erasePack.Content=confirmRemove?"确认移除":"移除";
                erasePack.Visibility=pack.Present?Visibility.Visible:Visibility.Collapsed;
                bool busy=packTask!=null;
                abortPack.Visibility=busy||confirmBuild||confirmRemove?Visibility.Visible:Visibility.Collapsed;
                online.IsEnabled=localMode.IsEnabled=tones.IsEnabled=createPack.IsEnabled=importPack.IsEnabled=erasePack.IsEnabled=!busy;
            };
            Action<string> prepare=async delegate(string folder){
                if(packTask!=null)return;
                confirmBuild=confirmRemove=false;
                var speech=Speech;
                speech.Stop();
                string tone=SageMimo.Voices[Math.Max(0,tones.SelectedIndex)];
                using(var task=new CancellationTokenSource())
                using(var service=folder==null?new SageMimo(digestKey.Read):null)
                {
                    packTask=task;refreshPack();
                    try{
                        await speech.Pack.PrepareAsync(tone,service,folder,
                            i=>pane.Status.Text=(folder==null?"正在生成":"正在导入")+"离线语音 · "+i+" / 10",task.Token);
                        if(speechPane==pane)pane.Status.Text="离线包已安装。可先试听，再点「保存」应用提醒选项。";
                    }
                    catch(OperationCanceledException){
                        if(speechPane==pane)pane.Status.Text=task.IsCancellationRequested?"已取消。未覆盖原包，已合成的语音可能已计费。":"请求超时，原包未更改。";
                    }
                    catch(Exception ex){
                        if(speechPane==pane)pane.Status.Text=folder==null?SageMimo.Friendly(ex):"导入未完成，原包未更改。请核对 10 个文件、格式和时长。";
                    }
                    finally{packTask=null;refreshPack();}
                }
            };
            createPack.Click+=delegate{
                if(!digestKey.Available){pane.Status.Text="请先在「AI 工作总结 → 连接设置」保存 MiMo 密钥。";return;}
                if(!confirmBuild){
                    confirmBuild=true;confirmRemove=false;refreshPack();
                    pane.Status.Text="将向小米提交 10 次语音合成请求，按量计费。全部成功后替换本机语音包。";
                    return;
                }
                prepare(null);
            };
            tones.SelectionChanged+=delegate{confirmBuild=confirmRemove=false;refreshPack();};
            importPack.Click+=delegate{
                var dlg=new Microsoft.Win32.OpenFileDialog{Filter="休息提示 |rest.wav",Title="选择本地 rest.wav，导入十句提示并替换已安装的语音包"};
                if(dlg.ShowDialog(pane.View)==true&&speechPane==pane&&String.Equals(Path.GetFileName(dlg.FileName),"rest.wav",StringComparison.OrdinalIgnoreCase))
                    prepare(Path.GetDirectoryName(dlg.FileName));
            };
            erasePack.Click+=delegate{
                if(!confirmRemove){confirmBuild=false;confirmRemove=true;refreshPack();pane.Status.Text="移除本机离线包后，提醒将改用 Windows 中文语音。";return;}
                try{
                    Speech.Stop();Speech.Pack.Remove();confirmRemove=false;localMode.SelectedIndex=0;
                    if(Speech.Choices.UseMimoPack){Speech.Choices.UseMimoPack=false;Speech.Save(Speech.Choices);}
                    refreshPack();pane.Status.Text="离线包已移除。";
                }
                catch{pane.Status.Text="未能移除，请检查本机数据目录。";}
            };
            abortPack.Click+=delegate{
                if(packTask!=null)packTask.Cancel();
                confirmBuild=confirmRemove=false;refreshPack();pane.Status.Text="已取消。";
            };
            var cloud = new StackPanel();
            pane.Body.Children.Add(cloud);
            cloud.Children.Add(ToolPane.Label("仅发送内置提示句与声音参数，不读取工作内容。试听也会产生请求。若云端不可用，会尝试用 Windows 中文语音。",false));
            cloud.Children.Add(ToolPane.Label("OpenRouter API Key",true));
            var key = new PasswordBox { Name = "SpeechKey", Height=34, MaxLength=512, Padding=new Thickness(8,5,8,4) };
            System.Windows.Automation.AutomationProperties.SetName(key, "OpenRouter API Key");
            cloud.Children.Add(key);
            var hint=ToolPane.Label("",false); cloud.Children.Add(hint);
            var model = pane.Field(cloud, "语音模型", current.Model, false);
            var voice = pane.Field(cloud, "声音 ID", current.Voice, false);
            model.MaxLength = 140; voice.MaxLength = 120;
            var row = ToolPane.Row(cloud);
            pane.Button(row, "恢复推荐声音", delegate {
                var def = new SpeechChoices(); model.Text = def.Model; voice.Text = def.Voice;
            },false);
            double previousHeight = -1;
            Action update = delegate {
                bool usePack=localMode.SelectedIndex==1&&online.IsChecked!=true;
                options.Visibility=usePack?Visibility.Visible:Visibility.Collapsed;
                localNote.Visibility=usePack?Visibility.Collapsed:Visibility.Visible;
                confirmBuild=confirmRemove=false;refreshPack();
                offline.InvalidateMeasure();pane.Body.InvalidateMeasure();
                cloud.Visibility = online.IsChecked == true ? Visibility.Visible : Visibility.Collapsed;
                offline.Visibility = online.IsChecked == true ? Visibility.Collapsed : Visibility.Visible;
                double h = online.IsChecked==true ? expandedHeight : Math.Min(usePack?568:418, expandedHeight);
                if (previousHeight != h && pane.View.WindowState == WindowState.Normal)
                {
                    double old = pane.View.Height;
                    pane.View.Height = h;
                    if (pane.View.IsVisible && !Double.IsNaN(pane.View.Top))
                    {
                        var area = SystemParameters.WorkArea;
                        if (pane.View.Top >= area.Top && pane.View.Top < area.Bottom && pane.View.Left >= area.Left && pane.View.Left < area.Right)
                            pane.View.Top = Math.Max(area.Top, Math.Min(area.Bottom-h, pane.View.Top+(old-h)/2));
                    }
                    previousHeight = h;
                }
                hint.Text = String.IsNullOrEmpty(Speech.Choices.Key) ? "随 Windows 当前账户加密保存，不随分享版或同步包转移。" :
                   "密钥已加密保存。留空继续使用，填入新值即可替换。";
            };
            pane.Button(row, "移除密钥", delegate {
                var old = Speech.Choices;
                var next = new SpeechChoices { Rest=old.Rest, Coach=old.Coach, Encourage=old.Encourage, Model=old.Model, Voice=old.Voice };
                if (!Speech.Save(next)) { pane.Status.Text = "移除未成功，请检查数据目录。"; return; }
                key.Clear(); online.IsChecked = false;localMode.SelectedIndex=0; update(); pane.Status.Text = "已移除密钥并改用本机语音。";
            },false);
            // 切换来源后清除旧选择的校验提示，重新核对当前离线包，避免与安装状态冲突。
            Action changeSource=delegate{
                Speech.Stop();update();
                pane.Status.Text=online.IsChecked!=true && localMode.SelectedIndex==1 && Speech.Pack.Available
                    ? "离线包已就绪。可先试听，再点「保存」应用提醒选项。" : "";
            };
            localMode.SelectionChanged+=delegate{changeSource();};
            online.Click += delegate {changeSource();}; update();
            Speech.OnStatus = text => pane.Status.Text = text;
            pane.Status.Text = Speech.ReadFailed ? Speech.LastStatus : "";
            Func<SpeechChoices> values = delegate {
                bool net = online.IsChecked == true;
                bool pack=!net&&localMode.SelectedIndex==1;
                if(packTask!=null){pane.Status.Text="请等待语音包就绪，或先取消生成。";return null;}
                if(pack&&!Speech.Pack.Available){pane.Status.Text="请先生成或导入一个离线语音包。";return null;}
                var s = new SpeechChoices {
                    Rest=rest.IsChecked==true, Coach=coach.IsEnabled && coach.IsChecked==true, Encourage=cheer.IsEnabled && cheer.IsChecked==true, Online=net,UseMimoPack=pack,
                    Model=net?model.Text.Trim():Speech.Choices.Model, Voice=net?voice.Text.Trim():Speech.Choices.Voice,
                    Key=net && key.Password.Trim().Length>0?key.Password.Trim():Speech.Choices.Key
                };
                string err=SpeechChoices.Check(s);
                if (err != null) { pane.Status.Text = err; return null; }
                return s;
            };
            pane.Button(pane.Actions, "试听", delegate {
                var s = values(); if (s == null) return;
                if (speechReminder || reminder != null || duePane != null) { pane.Status.Text = "请先处理正在显示的提醒。"; return; }
                Speech.Say("test", s, () => speechPane == pane && !speechReminder && reminder == null && duePane == null);
            },false);
            pane.Button(pane.Actions, "停止试听", delegate { Speech.Stop(); pane.Status.Text = "已停止。"; }, false);
            pane.Button(pane.Actions, "保存", delegate {
                var s = values(); if (s == null) return;
                if (!Speech.Save(s)) { pane.Status.Text = "保存未成功，请检查数据目录。"; return; }
                coachHost.SpeechAvailable = s.Coach;
                key.Clear(); update(); pane.Status.Text = "已保存。语音只在这台电脑生效。";
            },true);
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);
            pane.View.Closed += delegate {
                if(packTask!=null)packTask.Cancel();
                key.Clear(); speechPane = null;
                if (restSpeech != null) { restSpeech.Stop(); restSpeech.OnStatus = null; }
            };
            ShowTool(pane,false);
        }
    }
}

