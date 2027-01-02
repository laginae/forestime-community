// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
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
        [DataMember] internal bool Rest, Coach, Encourage, Online, UseMimoPack, English;
        // 反向存开关让旧配置只需开启跟练语音。不会为这些新口令自动发起联网请求。
        [DataMember] internal bool SkipTechnique, SkipCounts, SkipNext;
        [DataMember] internal bool SkipForms;
        [DataMember] internal int OutputProfile, SpeakerMs, CableMs, BluetoothMs, Density;
        [DataMember(EmitDefaultValue=false)] internal int RemoteMs;
        [DataMember(EmitDefaultValue=false)] internal bool TimingHistory;
        internal int Offset { get { return OutputProfile==3?RemoteMs:OutputProfile==2?BluetoothMs:OutputProfile==1?CableMs:SpeakerMs; } }
        internal void CopyRhythm(SpeechChoices from)
        {
            OutputProfile=from.OutputProfile;SpeakerMs=from.SpeakerMs;CableMs=from.CableMs;
            BluetoothMs=from.BluetoothMs;RemoteMs=from.RemoteMs;Density=from.Density;
            TimingHistory=from.TimingHistory;
        }
        [DataMember] internal string Model = "fish-audio/s2.1-pro";
        [DataMember] internal string Voice = "7fe3682ee0e44dc88d1b12000cc15268";
        [DataMember] internal string Key = "";
        internal static string Check(SpeechChoices s)
        {
            if(s.OutputProfile<0||s.OutputProfile>3||s.Density<0||s.Density>3||
                new[]{s.SpeakerMs,s.CableMs,s.BluetoothMs,s.RemoteMs}.Any(v=>v< -300||v>300))
                return "请检查设备和口令偏移量。";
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
        internal bool Present {
            get{
                try{DataTransfer.RegularPath(file);return File.Exists(file);}
                catch(Exception ex){if(!ReviewLog.IsFileError(ex))throw;return false;}
            }
        }
        internal MimoRestPack(string root)
        {
            file=Path.Combine(root,"rest-mimo-pack.protected");
            if(Present)try{Read(null);}catch{Voice=null;}
        }
        static string Stamp(string id){return LocalFiles.Hash(SageMimo.TtsModel+"|"+id+"|"+RestSpeech.Lines[id]);}
        internal byte[] Read(string id)
        {
            var bytes=ProtectedData.Unprotect(LocalFiles.ReadPrivate(file,FileLimit),null,DataProtectionScope.CurrentUser);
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
            DataTransfer.RegularPath(file);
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
                            clip=LocalFiles.ReadPrivate(path,ClipLimit);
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
                        if(encrypted.Length>FileLimit)throw new InvalidDataException();
                        LocalFiles.WritePrivate(file,encrypted);Voice=voice;
                    }finally{SageMimo.Clear(plain);}
                }finally{SageMimo.Clear(data.GetBuffer());}
            }
        }
        internal void Remove(){LocalFiles.ForgetSecret(file);Voice=null;}
    }

    // 仅保留当前课程可能用到的固定片段。锁内只换引用、复制或擦除，磁盘、DPAPI 和变速都在锁外。
    internal sealed class CueShelf
    {
        sealed class Slot
        {
            internal Task Ready;
            internal string Key;
            internal long Used;
            internal byte[] Data;
        }
        const int MaxSlots=6, MaxBytes=5*1024*1024;
        readonly object gate=new object();
        readonly Dictionary<string,Slot> slots=new Dictionary<string,Slot>();
        readonly SemaphoreSlim readers=new SemaphoreSlim(2,2);
        readonly Func<string,bool,byte[]> read;
        int bytes;
        long serial;
        internal CueShelf(Func<string,bool,byte[]> source){read=source;}
        internal int Count{get{lock(gate)return slots.Count;}}
        internal int Bytes{get{lock(gate)return bytes;}}
        void Remove(Slot slot)
        {
            if(slot.Data!=null){bytes-=slot.Data.Length;SageMimo.Clear(slot.Data);slot.Data=null;}
            slots.Remove(slot.Key);
        }
        void EvictOne()
        {
            Slot first=null;
            foreach(var s in slots.Values)if(first==null||s.Used<first.Used)first=s;
            if(first!=null)Remove(first);
        }
        internal void Clear()
        {
            lock(gate)while(slots.Count>0)EvictOne();
        }
        bool Current(Slot s)
        {
            Slot found;
            return slots.TryGetValue(s.Key,out found)&&s==found;
        }
        Slot Load(string id,bool en)
        {
            string key=(en?"en/":"zh/")+id;
            lock(gate)
            {
                Slot s;
                if(!slots.TryGetValue(key,out s)){
                    if(slots.Count>=MaxSlots)EvictOne();
                    s=new Slot{Key=key};
                    slots.Add(key,s);
                    s.Ready=Task.Run(()=>Fill(s,id,en));
                }
                s.Used=++serial;
                return s;
            }
        }
        async Task Fill(Slot slot,string id,bool en)
        {
            await readers.WaitAsync().ConfigureAwait(false);
            byte[] wav=null,trimmed=null;
            try{
                lock(gate)if(!Current(slot))return;
                wav=read(id,en);
                if(wav==null)return;
                trimmed=SageVoiceAudio.TrimCue(wav);
                if(trimmed==wav)wav=null;
                lock(gate){
                    if(!Current(slot)||trimmed.Length>MaxBytes)return;
                    slot.Data=trimmed;bytes+=trimmed.Length;trimmed=null;
                    while(bytes>MaxBytes)EvictOne();
                }
            }catch(Exception){
                // 单个损坏片段不阻断后续口令。播放时可沿用简短同侧口令或系统声音。
            }finally{
                SageMimo.Clear(wav);SageMimo.Clear(trimmed);
                lock(gate)if(Current(slot)&&slot.Data==null)Remove(slot);
                readers.Release();
            }
        }
        internal Task Warm(string id,bool en){return Load(id,en).Ready;}
        // 返回独立副本，由调用者在提交给驱动后清零。清理缓存不会改写正在变速的音频。
        internal async Task<byte[]> Prepare(string id,bool en,int limit)
        {
            var slot=Load(id,en);
            await slot.Ready.ConfigureAwait(false);
            byte[] own=null;
            try{
                lock(gate){
                    if(!Current(slot)||slot.Data==null)return null;
                    own=(byte[])slot.Data.Clone();
                }
                byte[] fitted=own;
                if(limit!=Int32.MaxValue && SageVoiceAudio.CueLengthMs(own)>limit)
                    fitted=await Task.Run(()=>SageVoiceAudio.FitCue(own,limit)).ConfigureAwait(false);
                if(own==fitted)own=null;
                return fitted;
            }finally{SageMimo.Clear(own);}
        }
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
        internal readonly VoiceTiming Timings=new VoiceTiming();
        VoiceTiming.Entry cueTiming;
        Action cueUnavailable;
        Prompt currentPrompt;
        bool instruction;
        internal bool InstructionActive {get{return instruction;}}
        void CompleteCue(string reason)
        {
            var notify=cueUnavailable;
            cueUnavailable=null;
            instruction=false;
            if(cueTiming!=null)cueTiming.Finish(DateTime.UtcNow,reason);
            currentPrompt=null;cueTiming=null;
            if(timeout!=null){timeout.Stop();timeout=null;}
            if(notify!=null&&reason=="unavailable")notify();
        }
        SpeechSynthesizer local;
        bool localEnglish;
        ISageAudio offlineSpeaker;
        readonly string speechRoot;
        MimoRestPack pack;
        internal MimoRestPack Pack {get{return pack??(pack=new MimoRestPack(speechRoot));}}
        CoachVoicePack cuePack;
        internal CoachVoicePack CuePack {get{return cuePack??(cuePack=new CoachVoicePack(speechRoot));}}
        internal static string[] CueKeys
        {
            get {
                var keys=new List<string>(Lines.Keys);
                keys.AddRange(Cheers.Keys);
                keys.AddRange(CoachGuidance.Keys);
                keys.Sort(StringComparer.Ordinal);
                return keys.ToArray();
            }
        }
        MediaPlayer sound;
        CancellationTokenSource pending;
        DispatcherTimer timeout;
        string track;
        int generation;
        DateTime retry = DateTime.MinValue;
        // 此表同时用于旧版离线包的签名与数量核对。扩展提示另存，不要求用户重新付费制作原包。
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
        static readonly Dictionary<string, string> Cheers = new Dictionary<string, string>
        {
            { "praise", "太棒了，保持这个节奏。" },
            { "go", "加油，你可以的！" },
            { "last", "加油，还有最后一组。" },
            { "breathe", "做得很好，轻松呼吸。" },
            { "near", "快完成了，按自己的节奏来。" }
        };
        static readonly Dictionary<string, string> EnglishLines = new Dictionary<string, string>
        {
            { "rest", "Time for a break. Have some water and rest your eyes." },
            { "soon", "Twenty seconds left. Take your time winding down." },
            { "ease", "There's no rush. Take this break at your own pace." },
            { "ready", "Check your space. Stop if you feel uncomfortable." },
            { "begin", "Let's start gently. Breathe naturally." },
            { "taiji", "Watch the Tai Chi demonstration first. Stay steady and keep it easy." },
            { "still", "Relax your shoulders. Stand steady and breathe naturally." },
            { "steady", "You're doing well. Take a break if you need one." },
            { "close", "Ease back and relax your hands." },
            { "test", "Hello, this is Forestime. Remember to take a break." },
            { "praise", "Great job! Keep that rhythm." },
            { "go", "Keep it up. You can do this!" },
            { "last", "You've got this. One last set!" },
            { "breathe", "Nice work. Breathe easy." },
            { "near", "Almost there. Go at your own pace." }
        };

        internal static string TextFor(string id, bool english)
        {
            if (String.IsNullOrEmpty(id)) return null;
            if (id.StartsWith("coach-",StringComparison.Ordinal)) return CoachGuidance.TextFor(id,english);
            string text;
            if (english) return EnglishLines.TryGetValue(id, out text) ? text : null;
            return Lines.TryGetValue(id, out text) || Cheers.TryGetValue(id, out text) ? text : null;
        }

        // 每项只选一次开始、一次中段鼓励。进度和时长由播放器与宿主核对。
        internal static string LessonLine(string id, string clip, bool encourage, HashSet<string> spoken)
        {
            string slot;
            switch (id)
            {
                case "ready":
                    slot = "ready";
                    if (spoken.Contains("begin")) return null;
                    if (clip == "tai-chi-24") id = "taiji";
                    else if ((clip??"").StartsWith("standing-pole",StringComparison.Ordinal)) id = "still";
                    break;
                case "last":
                case "begin":
                    slot = "begin";
                    if (!encourage) id = "begin";
                    break;
                case "near":
                case "steady":
                case "go":
                case "breathe":
                case "praise":
                    if (!encourage) return null;
                    slot = id == "near" ? "near" : "middle";
                    break;
                case "close": slot = "close"; break;
                default: return null;
            }
            return spoken.Contains("close") || !spoken.Add(slot) ? null : id;
        }

        internal RestSpeech(string root, HttpMessageHandler handler = null)
        {
            speechRoot=root;
            cuePack=new CoachVoicePack(root);
            shelf=new CueShelf(cuePack.Read);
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
            DropCues(); cache.Clear(); retry = DateTime.MinValue;
            Choices = choices; ReadFailed = false; LastStatus = "";
            if(!choices.TimingHistory)Timings.Clear();
            return true;
        }

        // 仅允许固定的休息提示。网页只发动作事件，不接触密钥、不指定模型、不上传文字。
        internal async Task<byte[]> FetchAsync(SpeechChoices s, string id, CancellationToken ct)
        {
            if (!s.Online || SpeechChoices.Check(s) != null || String.IsNullOrEmpty(id) || id.StartsWith("coach-", StringComparison.Ordinal)) return null;
            var line = TextFor(id, s.English);
            if (line == null) return null;
            string body = new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(new {
                model = s.Model, voice = s.Voice, input = line, response_format = "mp3",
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

        internal void PreviewLocal(byte[] wav)
        {
            if(wav==null)throw new InvalidDataException();
            Stop();
            int turn=generation;
            offlineSpeaker=new SageVoiceAudio();
            try{offlineSpeaker.Play(wav,()=>{if(generation==turn)offlineSpeaker=null;});}
            catch{Stop();throw;}
        }
        internal void Stop()
        {
            generation++;
            CompleteCue("cancelled");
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

        static string VoiceName(SpeechSynthesizer synth, bool english)
        {
            string fallback = null;
            foreach (var installed in synth.GetInstalledVoices())
            {
                if (!installed.Enabled) continue;
                var info = installed.VoiceInfo;
                if (info.Culture.TwoLetterISOLanguageName != (english ? "en" : "zh")) continue;
                if (english || info.Culture.Name == "zh-CN") return info.Name;
                if (fallback == null) fallback = info.Name;
            }
            return fallback;
        }

        internal static bool HasVoice(bool english)
        {
            try { using (var synth = new SpeechSynthesizer()) return VoiceName(synth, english) != null; }
            catch { return false; }
        }

        internal static string MissingVoice(bool english)
        {
            if (DisplayLanguage.Enabled) return "No compatible " + (english ? "English" : "Chinese") + " voice found. Install a Windows speech voice or choose OpenRouter.";
            return "未找到可用的 Windows " + (english ? "英文" : "中文") + "声音。请安装对应的语音包，或选用 OpenRouter。";
        }

        bool SayWindows(string text, bool english, string prefix,int rate=0)
        {
            try
            {
                if (local != null && localEnglish != english) { local.Dispose(); local = null; }
                if (local == null)
                {
                    var synth = new SpeechSynthesizer();
                    try
                    {
                        string name = VoiceName(synth, english);
                        if (name == null) { Status(prefix + MissingVoice(english)); return false; }
                        synth.SelectVoice(name);
                        var dispatcher=Dispatcher.CurrentDispatcher;
                        synth.SpeakStarted+=delegate(object sender,SpeakStartedEventArgs e){
                            var stamp=DateTime.UtcNow;
                            dispatcher.BeginInvoke(new Action(()=>{
                                if(currentPrompt==e.Prompt&&cueTiming!=null)cueTiming.Start(stamp);
                            }));
                        };
                        synth.SpeakCompleted+=delegate(object sender,SpeakCompletedEventArgs e){
                            dispatcher.BeginInvoke(new Action(()=>{
                                if(currentPrompt!=null&&currentPrompt==e.Prompt)
                                    CompleteCue(e.Cancelled?"cancelled":e.Error!=null?"unavailable":"win");
                            }));
                        };
                        local = synth; localEnglish = english;
                    }
                    finally { if (local == null) synth.Dispose(); }
                }
                local.Rate = rate;
                if(instruction){
                    currentPrompt=new Prompt(text);
                    local.SpeakAsync(currentPrompt);
                    if(cueTiming!=null)cueTiming.Submit(DateTime.UtcNow);
                }else local.SpeakAsync(text);
                Status(prefix + (DisplayLanguage.Enabled ?
                    (english ? "Using Windows English voice." : "Using Windows Chinese voice.") :
                    (english ? "正在使用 Windows 英文语音。" : "正在使用 Windows 中文语音。")));
                return true;
            }
            catch
            {
                if (local != null) { try { local.Dispose(); } catch { } local = null; }
                Status(prefix + (DisplayLanguage.Enabled ? "Check the Windows voice and audio output." : "本机朗读不可用，请检查语音包和输出设备。"));
                return false;
            }
        }

        readonly CueShelf shelf;
        internal void DropCues(){shelf.Clear();}
        internal void WarmCue(string id)
        {
            if(!Choices.UseMimoPack||!Choices.Coach||CoachGuidance.TextFor(id,Choices.English)==null)return;
            shelf.Warm(id,Choices.English);
        }
        async Task<bool> TryCuePack(string id,SpeechChoices s,int turn,Func<bool> valid,int windowMs=Int32.MaxValue,int plannedMs=Int32.MaxValue)
        {
            if(!s.UseMimoPack)return false;
            byte[] fitted=null;
            try{
                var pool=windowMs==Int32.MaxValue?null:System.Diagnostics.Stopwatch.StartNew();
                int limit=pool==null?Int32.MaxValue:Math.Min(plannedMs,windowMs-70);
                fitted=await shelf.Prepare(id,s.English,limit);
                if(turn!=generation || !valid())return true;
                if(fitted==null)return false;
                if(pool!=null && SageVoiceAudio.CueLengthMs(fitted)+pool.ElapsedMilliseconds>windowMs)return false;
                var player=new SageVoiceAudio();offlineSpeaker=player;
                var measure=cueTiming;
                Action submitted=null;Action<DateTime> started=null;
                if(measure!=null){submitted=()=>measure.Submit(DateTime.UtcNow);started=measure.Start;}
                player.PlayTracked(fitted,submitted,started,ok=>{
                    if(turn!=generation)return;
                    offlineSpeaker=null;if(instruction)CompleteCue(ok?"wav":"unavailable");
                });
                Status((DisplayLanguage.Enabled?"Playing offline · ":"小米离线朗读 · ")+
                    CuePack.Voice(s.English,id.StartsWith("coach-",StringComparison.Ordinal)));
                return true;
            }catch{
                if(turn!=generation)return true;
                if(offlineSpeaker!=null){offlineSpeaker.Dispose();offlineSpeaker=null;}
                return false;
            }finally{SageMimo.Clear(fitted);}
        }

        // 动作按帧到期，不能依赖网络往返，也不排队补播旧指令。
        internal void SayInstruction(string id, SpeechChoices choices, int windowMs, Func<bool> valid)
        {
            SayTimedInstruction(id,choices,windowMs,Int32.MaxValue,valid);
        }
        internal void SayTimedInstruction(string id, SpeechChoices choices, int windowMs, int plannedMs, Func<bool> valid)
        {
            SayGuide(id,choices,windowMs,plannedMs,valid,0,0);
        }
        internal void SayGuide(string id, SpeechChoices choices, int windowMs, int plannedMs, Func<bool> valid,
            int lateMs,int advanceMs)
        {
            PlayGuide(id,choices,windowMs,plannedMs,valid,lateMs,advanceMs,null);
        }
        internal static string SameSideFallback(string id)
        {
            if(id==null||CoachGuidance.TextFor(id,false)==null)return null;
            return id.StartsWith("coach-left-",StringComparison.Ordinal)?"coach-left":
                id.StartsWith("coach-right-",StringComparison.Ordinal)?"coach-right":null;
        }
        internal async void PlayGuide(string id, SpeechChoices choices, int windowMs, int plannedMs, Func<bool> valid,
            int lateMs,int advanceMs, Action unavailable)
        {
            string line=CoachGuidance.TextFor(id,choices.English);
            if(line==null)return;
            var queued=DateTime.UtcNow;
            var budget=System.Diagnostics.Stopwatch.StartNew();
            VoiceTiming.Entry timing=choices.TimingHistory?Timings.Add(id,lateMs,advanceMs,queued):null;
            if(windowMs<350 || !valid()){
                if(timing!=null)timing.Finish(queued,"missed");
                return;
            }
            Stop();
            int turn=generation;
            cueTiming=timing;instruction=true;cueUnavailable=unavailable;
            try{
                int grace=id.StartsWith("coach-left",StringComparison.Ordinal)||id.StartsWith("coach-right",StringComparison.Ordinal)?190:320;
                Func<bool> live=()=>generation==turn&&budget.ElapsedMilliseconds+70<windowMs&&valid()&&
                    lateMs+budget.ElapsedMilliseconds<=grace;
                if(!SageVoiceAudio.OutputAvailable){CompleteCue("unavailable");return;}
                bool played=await TryCuePack(id,choices,turn,live,windowMs,plannedMs);
                string fallback=SameSideFallback(id);
                // 老包未补齐组合口令时，沿用同侧短句。字幕仍然显示完整的侧别与次数。
                if(!played && fallback!=null && live()){
                    played=await TryCuePack(fallback,choices,turn,live,Math.Max(0,windowMs-(int)budget.ElapsedMilliseconds),plannedMs);
                    if(played&&timing!=null)timing.Fallback=fallback;
                }
                if(generation!=turn)return;
                if(!played && live())
                {
                    if(fallback!=null&&choices.UseMimoPack)line=TextFor(fallback,choices.English);
                    int words=choices.English ? line.Split(' ').Length : line.Length;
                    if (windowMs < (choices.English ? 300 : 189)*words && id.StartsWith("coach-tip-",StringComparison.Ordinal))
                    {
                        int cut=line.IndexOfAny(new []{'。','，',',','.'});
                        if(cut>=2 && cut<line.Length-1)line=line.Substring(0,cut+1);
                    }
                    if(!SayWindows(line,choices.English,choices.UseMimoPack?
                        (DisplayLanguage.Enabled?"Local cue. ":"本机短口令。"):"",windowMs<1900?3:windowMs<2600?2:1))
                    {CompleteCue("unavailable");return;}
                }
                if(generation!=turn)return;
                if(!live()){CompleteCue("missed");Stop();return;}
                timeout=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(Math.Min(60,windowMs))};
                timeout.Tick+=delegate{
                    if(generation!=turn||!instruction)return;
                    long remaining=windowMs-budget.ElapsedMilliseconds;
                    if(remaining<=0||!valid()){
                        CompleteCue(remaining<=0?"deadline":"cancelled");Stop();
                    }else if(unavailable!=null && budget.ElapsedMilliseconds>=300 && !SageVoiceAudio.OutputAvailable){
                        CompleteCue("unavailable");Stop();
                    }else if(remaining<60)timeout.Interval=TimeSpan.FromMilliseconds(Math.Max(1,remaining));
                };
                timeout.Start();
            }
            catch(Exception){
                if(generation==turn){
                    try{CompleteCue("unavailable");}finally{Stop();}
                }
            }
        }
        internal async void Say(string id, SpeechChoices s, Func<bool> stillValid, bool preview = false)
        {
            string line = TextFor(id, s.English);
            if (line == null || SpeechChoices.Check(s) != null || !stillValid()) return;
            if(id.StartsWith("coach-",StringComparison.Ordinal)){
                SayInstruction(id,s,9000,stillValid);
                return;
            }
            Stop();
            int turn = generation;
            if(await TryCuePack(id,s,turn,stillValid)||generation!=turn||!stillValid())return;
            if (s.UseMimoPack && !s.English)
            {
                // 旧版中文十句包没有扩展鼓励，优先本机朗读新句，缺语音时用包内通用鼓励。
                bool extra = !Lines.ContainsKey(id);
                if (extra && SayWindows(line, false, "")) return;
                byte[] clip=null;
                try{
                    var legacy=Pack;
                    clip=await Task.Run(()=>legacy.Read(extra ? "steady" : id));
                    if (generation != turn || !stillValid()) return;
                    offlineSpeaker=new SageVoiceAudio();
                    offlineSpeaker.Play(clip,()=>{if(turn==generation)offlineSpeaker=null;});
                    Status((DisplayLanguage.Enabled ?
                        (extra ? "Using a general cue from the offline pack" : "Playing offline") :
                        (extra ? "使用离线包中的通用鼓励" : "正在使用离线语音包")) + " · " + Pack.Voice);
                }catch{
                    if(generation!=turn||!stillValid())return;
                    if(offlineSpeaker!=null){offlineSpeaker.Dispose();offlineSpeaker=null;}
                    if (!extra) SayWindows(line, false, DisplayLanguage.Enabled ? "Offline pack unavailable. " : "离线包不可用。");
                }finally{SageMimo.Clear(clip);}
                return;
            }
            if (!s.Online) { SayWindows(line, s.English, ""); return; }
            string hash = LocalFiles.Hash(s.Model + "|" + s.Voice + "|" + line);
            Action<string> fallback = reason => {
                if (generation == turn && stillValid())
                    SayWindows(line, s.English, DisplayLanguage.Enabled ? "Online voice unavailable. " : reason);
            };
            try
            {
                byte[] data;
                preview = preview || id == "test";
                if (preview || !cache.TryGetValue(hash, out data))
                {
                    if (!preview && DateTime.UtcNow < retry) { fallback("云端暂不可用。"); return; }
                    Status(DisplayLanguage.Enabled ? "Preparing OpenRouter voice…" : "正在准备 OpenRouter 语音…");
                    using (var token = new CancellationTokenSource())
                    {
                        pending = token;
                        try { data = await FetchAsync(s, id, token.Token); }
                        finally { if (pending == token) pending = null; }
                    }
                    if (generation != turn || !stillValid()) return;
                    if (data == null) { retry = DateTime.UtcNow.AddMinutes(5); fallback("云端未返回可播放的音频，请检查密钥、余额和声音。"); return; }
                    retry = DateTime.MinValue;
                    if (!preview) cache[hash] = data;
                }
                track = Path.Combine(Path.GetTempPath(), "forestime-community-cue-" + Guid.NewGuid().ToString("N") + ".mp3");
                File.WriteAllBytes(track, data);
                var player = sound = new MediaPlayer();
                player.MediaOpened += delegate {
                    if (turn != generation || sound != player) return;
                    if (!stillValid()) { Stop(); return; }
                    try { player.Play(); Status(DisplayLanguage.Enabled ? "Playing with OpenRouter." : "正在使用 OpenRouter 语音。"); }
                    catch { CloseAudio(); fallback("云端音频无法播放。"); }
                };
                player.MediaEnded += delegate { if (sound == player) CloseAudio(); };
                player.MediaFailed += delegate {
                    if (turn != generation || sound != player) return;
                    CloseAudio(); fallback("云端音频无法播放。");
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
                fallback("云端语音暂不可用。");
            }
        }
        public void Dispose()
        {
            Stop(); DropCues(); cache.Clear(); client.Dispose();
            if (local != null) { try { local.Dispose(); } catch { } local = null; }
        }
    }

    // 所有示例只读本地口令。视觉拍点与要求的语音提前量分开计算，不采集麦克风输入。
    internal sealed partial class RhythmPanel
    {
        readonly RestSpeech speech;
        readonly ToolPane pane;
        readonly bool en;
        readonly ComboBox output, exercise;
        readonly Slider offset;
        readonly TextBlock amount, beat, detail;
        readonly ProgressBar position;
        readonly Button play;
        readonly Func<bool> allowed;
        readonly Func<SpeechChoices> local;
        readonly int[] shifts;
        readonly DispatcherTimer clock=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(15)};
        readonly System.Diagnostics.Stopwatch elapsed=new System.Diagnostics.Stopwatch();
        int lastVisual,lastAudio;
        readonly string[][] samples={
            new[]{"coach-tip-seated-rhythm","coach-left-1","coach-right-2","coach-left-3"},
            new[]{"coach-tip-stand-side-tap","coach-left-1","coach-right-2","coach-left-3"},
            new[]{"coach-tip-band-rotation-2","coach-1","coach-tip-band-rotation-3"}
        };
        // 500 ms 预留后开始。长带外旋的 7–12 秒仍在原速就位段，12–19 秒才按 1.45 倍计算。
        readonly int[][] times={new[]{500,3000,5500,8000,10200},new[]{500,2500,4500,6500,8500},new[]{500,5500,10328,14100}};
        string T(string cn,string us){return en?us:cn;}
        internal RhythmPanel(ToolPane dialog,RestSpeech engine,SpeechChoices current,bool english,
            Func<bool> canPlay,Func<SpeechChoices> choice,bool enabled)
        {
            pane=dialog;speech=engine;en=english;allowed=canPlay;local=choice;
            shifts=new[]{current.SpeakerMs,current.CableMs,current.BluetoothMs,current.RemoteMs};
            var body=new StackPanel{Margin=new Thickness(8,3,8,8)};
            var panel=new Expander{Header=T("声音与动作 · 可选微调","Audio & motion · Optional adjustment"),
                Name="VoiceCalibration",Content=body,Margin=new Thickness(4,3,0,7),Foreground=UiTheme.Paint("#345942"),
                Visibility=enabled?Visibility.Visible:Visibility.Collapsed};
            pane.Body.Children.Add(panel);
            body.Children.Add(ToolPane.Label(T("听起来合拍就不必调。只有声音偏晚或偏早时才需试听。仅用本机声音，不改变系统设备，不开麦克风。",
                "Skip this if cues feel right. Adjust only if early or late. Local audio only. No device switching or microphone."),false));
            var line=ToolPane.Row(body);
            output=ToolPane.Choices(line,T("声音偏移档位","Cue offset profile"),en?new[]{"Speaker","Wired","Bluetooth","Remote desktop"}:new[]{"扬声器","有线耳机","蓝牙耳机","远程桌面"},current.OutputProfile);
            output.Name="CueOutput";output.Width=151;
            exercise=ToolPane.Choices(line,"Exercise",en?new[]{"Seated march · 1.6×","Side taps · 2×","Band rotation · 1.45×"}:new[]{"坐姿踏步 · 1.6×","交替侧点 · 2×","长带外旋 · 1.45×"},0);
            exercise.Width=185;exercise.Name="CueExercise";
            remoteHint=ToolPane.Label("",false);remoteHint.Name="RemoteCueHint";body.Children.Add(remoteHint);
            amount=ToolPane.Label("",true);amount.HorizontalAlignment=HorizontalAlignment.Center;
            body.Children.Add(amount);
            offset=new Slider{Name="CueOffset",Minimum=-300,Maximum=300,TickFrequency=25,IsSnapToTickEnabled=true,
                SmallChange=25,LargeChange=50,Value=shifts[output.SelectedIndex],Margin=new Thickness(0,4,0,3)};
            System.Windows.Automation.AutomationProperties.SetName(offset,T("声音偏移毫秒","Cue offset in milliseconds"));
            body.Children.Add(offset);
            var labels=new DockPanel();
            var early=ToolPane.Label(T("声音早一点","Earlier"),false);var late=ToolPane.Label(T("声音晚一点","Later"),false);
            late.HorizontalAlignment=HorizontalAlignment.Right;labels.Children.Add(early);labels.Children.Add(late);body.Children.Add(labels);
            var example=new StackPanel();
            body.Children.Add(new Border{Child=example,Padding=new Thickness(12,6,12,8),CornerRadius=new CornerRadius(10),Background=UiTheme.Get("Field")});
            beat=ToolPane.Label("",true);beat.Name="CueBeat";beat.HorizontalAlignment=HorizontalAlignment.Center;example.Children.Add(beat);
            position=new ProgressBar{Minimum=0,Maximum=1,Height=6,Foreground=UiTheme.Paint("#49765F")};example.Children.Add(position);
            detail=ToolPane.Label("",false);detail.HorizontalAlignment=HorizontalAlignment.Center;example.Children.Add(detail);
            var cmd=ToolPane.Row(body);
            play=pane.Button(cmd,T("开始校准试听","Play sample"),Toggle,false);play.Name="PlayCueBeats";
            pane.Button(cmd,T("恢复默认","Reset"),delegate{Stop();offset.Value=0;},false).Name="ResetCueOffset";
            AddTimingTools(body,cmd,current);
            offset.ValueChanged+=delegate{Stop();if(output.SelectedIndex>=0)shifts[output.SelectedIndex]=(int)Math.Round(offset.Value);UpdateLabel();};
            output.SelectionChanged+=delegate{Stop();if(output.SelectedIndex>=0)offset.Value=shifts[output.SelectedIndex];UpdateLabel();};
            exercise.SelectionChanged+=delegate{Stop();};
            panel.Collapsed+=delegate{Stop();};
            panel.Expanded+=delegate{
                panel.Dispatcher.BeginInvoke(DispatcherPriority.Loaded,new Action(()=>{
                    if(panel.IsExpanded)panel.BringIntoView();
                }));
            };
            clock.Tick+=delegate{Step();};
            UpdateLabel();Idle();
        }
        readonly TextBlock remoteHint;
        void UpdateLabel(){
            int v=(int)offset.Value;
            amount.Text=v==0?T("不偏移 · 0 毫秒","No offset · 0 ms"):(v<0?T("提前 ","Earlier by "):T("延后 ","Later by "))+Math.Abs(v)+T(" 毫秒"," ms");
            remoteHint.Visibility=output.SelectedIndex==3||Math.Abs(v)==300?Visibility.Visible:Visibility.Collapsed;
            remoteHint.Text=output.SelectedIndex==3?T("远程档默认 0 毫秒。远程画面与声音同步时无需校准。只按本人选择应用，不检测远程连接。",
                "Remote starts at 0 ms. Skip calibration if audio and video are in sync. No remote session detection."):"";
            if(Math.Abs(v)==300)remoteHint.Text+=T(" 已到调整边界，仍不合拍时可选本地声音或大字幕。",
                " At the limit. If still off, use local playback or captions.");
        }
        void Idle(){
            play.Visibility=Visibility.Visible;play.Content=T("开始校准试听","Play sample");beat.Text=T("看这里，听口令","Watch the beat and listen");
            detail.Text=T("四档独立记忆，点保存生效","Save to keep these separate offsets");position.Value=0;
        }
        internal void Stop(){
            bool hadTest=test!=null||takeOffset.Visibility==Visibility.Visible;
            ResetTaps();
            if(!clock.IsEnabled){if(hadTest)Idle();return;}
            clock.Stop();elapsed.Stop();speech.Stop();Idle();
        }
        internal void Apply(SpeechChoices s){
            s.OutputProfile=output.SelectedIndex;s.SpeakerMs=shifts[0];s.CableMs=shifts[1];s.BluetoothMs=shifts[2];s.RemoteMs=shifts[3];
            s.TimingHistory=trace.IsChecked==true;
        }
        void Toggle(){
            if(clock.IsEnabled){Stop();return;}
            ResetTaps();
            if(!allowed()){pane.Status.Text=T("请先开启跟练语音并处理到期提醒。","Enable coaching and dismiss reminders first.");return;}
            speech.Stop();lastAudio=lastVisual=-1;
            play.Content=T("停止校准","Stop sample");elapsed.Restart();clock.Start();Step();
        }
        void Step(){
            int index=exercise.SelectedIndex,now=(int)elapsed.ElapsedMilliseconds;
            if(test!=null){TickTaps(now);return;}
            if(index<0||!allowed()){Stop();return;}
            var ids=samples[index];var t=times[index];
            if(now>=t[ids.Length]){Stop();return;}
            var s=local();s.TimingHistory=trace.IsChecked==true;
            int adjust=(int)offset.Value;
            int a=Array.FindLastIndex(t,v=>v+adjust<=now),b=Array.FindLastIndex(t,v=>v<=now);
            if(b>=0&&b!=lastVisual){
                lastVisual=b;beat.Text=RestSpeech.TextFor(ids[b],s.English);
            }
            position.Value=b<0?0:(double)(now-t[b])/(t[b+1]-t[b]);
            if(a!=lastAudio&&a>=0&&a<ids.Length){
                lastAudio=a;
                int gap=Math.Min(t[a+1]+adjust,t[ids.Length])-now;
                if(gap>400&&now-t[a]-adjust<=250)speech.SayGuide(ids[a],s,gap,gap-180,()=>clock.IsEnabled&&allowed(),now-t[a]-adjust,-adjust);
            }
            detail.Text=T("画面拍点 ","Visual ")+(b+1)+" / "+ids.Length+T("    ·    已排口令 ","    ·    Cue index ")+(lastAudio+1);
        }
    }

    public sealed partial class DesktopController
    {
        RestSpeech restSpeech;
        ToolPane speechPane;
        bool speechReminder, speechRest, speechSoon, speechCheer, speechLesson, speechInterrupted, speechDue;
        DateTime speechLast;
        readonly HashSet<string> lessonSaid = new HashSet<string>();
        readonly CoachGuidance guideCues = new CoachGuidance();
        RestSpeech Speech
        {
            get
            {
                if (restSpeech == null)
                {
                    restSpeech = new RestSpeech(store.DirectoryPath);
                    SyncCoachVoice(restSpeech.Choices);
                }
                return restSpeech;
            }
        }
        SpeechChoices timedVoice;
        int timingRevision;
        async void RefreshVoiceTimings(bool english,int revision)
        {
            Dictionary<string,int> data;
            string profile=store.DirectoryPath;
            try { data=await Task.Run(()=>new CoachVoicePack(profile).MeasureTimings(english)); }
            catch(Exception ex)
            {
                if(!disposed&&!exiting&&revision==timingRevision)
                    Speech.LastStatus=LanguageEnglish?"Cue timings are unavailable. Using the built-in schedule.":"暂时无法读取口令时长，沿用内置节奏。";
                System.Diagnostics.Trace.TraceWarning("Coach voice timing scan failed ({0}).",ex.GetType().Name);
                return;
            }
            if(disposed || exiting || revision!=timingRevision)return;
            coachHost.CueTimings=data;
            if(walk!=null && walk.Ready && !walk.Failed && (walk.InBreak||walk.InTraining) && coachHost.ActiveSurface==BreakSurface.Coach)
                PostWalk(walk,coachHost.BuildStateMessage());
        }

        void SyncCoachVoice(SpeechChoices pref)
        {
            coachHost.SpeechAvailable = pref.Coach;
            coachHost.SpeechEnglish = pref.English;
            coachHost.EncourageOn = pref.Encourage;
            coachHost.GuideTechnique = !pref.SkipTechnique;
            coachHost.SkipForms = pref.SkipForms;
            coachHost.GuideCounts = !pref.SkipCounts;
            coachHost.GuideNext = !pref.SkipNext;
            coachHost.CueOffsetMs=pref.Offset;
            coachHost.CueDensity=pref.Density;
            if(!Object.ReferenceEquals(timedVoice,pref))
            {
                timedVoice=pref;
                coachHost.CueTimings=null;
                ++timingRevision;
                if(pref.Coach && pref.UseMimoPack)RefreshVoiceTimings(pref.English,timingRevision);
            }
        }

        void StopRestSpeech()
        {
            ++timingRevision;timedVoice=null;coachHost.CueTimings=null;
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
        void QuietCoachForNotice()
        {
            CancelVoicePreview();
            if(restSpeech!=null)restSpeech.Stop();
            guideCues.Invalidate();
        }
        bool ReadyForSpeech()
        {
            return CueWindowAvailable(5500);
        }
        bool CueWindowAvailable(int requiredMs)
        {
            return !exiting && !disposed && !MeetingQuiet && !speechReminder && reminder == null && duePane == null && diaryPane==null &&
                !(eyes!=null&&eyes.Running) && (TrainingOpen?
                    !MainClockBusy&&training.Started&&walk.View.WindowState!=WindowState.Minimized&&training.Left>requiredMs:
                    engine.IsBreak && engine.State == RunState.Running && engine.Remaining(DateTime.UtcNow) > requiredMs);
        }
        void SyncSpeech(DateTime now)
        {
            if(duePane!=null&&voicePreview!=null)CancelVoicePreview();
            if (duePane!=null&&!speechDue&&sageConversation!=null)sageConversation.Interrupt();
            if (duePane != null && !speechDue && restSpeech != null) restSpeech.Stop();
            speechDue = duePane != null;
            if(TrainingOpen){
                SyncCoachVoice(Speech.Choices);
                if(speechLesson&&(!CueWindowAvailable(100)||coachHost.Clock.State!=CoachPlaybackState.Play)){
                    speechLesson=false;QuietCoachForNotice();
                }
                return;
            }
            if (!engine.IsBreak || !engine.IsActive)
            {
                if (speechRest && restSpeech != null) {restSpeech.Stop();restSpeech.DropCues();}
                speechRest = speechSoon = speechCheer = speechLesson = speechInterrupted = false;
                return;
            }
            bool fresh = !speechRest;
            speechRest = true;
            if (engine.State != RunState.Running || speechReminder || diaryPane!=null || (eyes!=null&&eyes.Running) || engine.Remaining(now) < 1500)
            {
                if (!speechInterrupted && restSpeech != null && speechPane == null) restSpeech.Stop();
                speechInterrupted = true;
                return;
            }
            speechInterrupted = false;
            if (speechLesson && (coachHost.ActiveSurface != BreakSurface.Coach || coachHost.ActiveClipId == null ||
                coachHost.Clock.State != CoachPlaybackState.Play))
            {
                speechLesson = false;
                if (restSpeech != null) restSpeech.Stop();
            }
            var pref = Speech.Choices;
            SyncCoachVoice(pref);
            var remaining = engine.Remaining(now);
            if (!pref.Rest || !ReadyForSpeech() || speechPane != null) return;
            bool inClass = coachHost.ActiveSurface == BreakSurface.Coach && (coachHost.ActiveClipId != null || coachHost.InCourseGap);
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
            if (!CoachHost.AcceptMessageLength(message) || !coachHost.ValidateSpeech(ref message)) return true;
            var p = message.Split('|');
            if (p.Length < 3 || p[0] != "coach") return false;
            bool guide = p[1] == "guide";
            bool cue = p[1] == "say" || guide || p[1]=="warm";
            int session;
            if (!inBreak || !Int32.TryParse(p[2], out session) || session != coachHost.RestSession || coachHost.ActiveSurface != BreakSurface.Coach) return cue;
            if (!cue)
            {
                if ((p[1] == "start" || p[1]=="series" || p[1]=="rewind") && p.Length>=4 && coachHost.FindClip(p[3]) != null)
                {
                    lessonSaid.Clear();
                    guideCues.Reset();
                    if (restSpeech != null) restSpeech.Stop();
                }
                if (p[1] == "pause" || p[1] == "style" || p[1] == "speed" || p[1] == "rate" || p[1] == "skip" || p[1] == "disarm" || p[1] == "stop" || p[1] == "plain" || p[1] == "walk" || p[1] == "fail" || p[1]=="done"||p[1]=="interval"||p[1]=="gap"||p[1]=="endset")
                {
                    guideCues.Invalidate();
                    if(restSpeech!=null){
                        restSpeech.Stop();
                        if(p[1]!="speed"&&p[1]!="rate")restSpeech.DropCues();
                    }
                }
                return false;
            }
            if(p[1]=="warm"){
                if(p.Length<5||p.Length>7||!coachHost.Fenced||coachHost.CueClip!=p[3]||
                   !coachHost.SpeechAvailable||speechReminder||speechPane!=null||coachHost.Clock.HostPaused)return true;
                // arm 已核对动作，可趁加载模型预读第一拍。播放仍须 start 获取独立编号。
                if(!coachHost.Preparing&&(coachHost.Clock.State!=CoachPlaybackState.Play||!CueWindowAvailable(1500)))return true;
                for(int i=4;i<p.Length;i++)if(CoachGuidance.Allowed(coachHost,p[i]))Speech.WarmCue(p[i]);
                return true;
            }
            if (p.Length == 4 && p[3] == "quiet") { if (restSpeech != null) restSpeech.Stop(); return true; }
            if(coachHost.SessionVoice=="mute"||coachHost.SessionVoice=="visual"||(!guide&&coachHost.SessionVoice=="sides"))return true;
            // 组间只读宿主复核过的下一项，不接收外部文本。只在最后五秒的有效窗口提示一次。
            if(p[1]=="say"&&p.Length==4&&p[3]=="gap"){
                string nextCue=coachHost.GapPreview;
                if(nextCue==null||!coachHost.TrainingEnabled||!coachHost.Fenced||!coachHost.GuideNext||
                   !coachHost.SpeechAvailable||speechPane!=null||!CueWindowAvailable(2500)||
                   walk==null||!walk.View.IsActive||coachHost.GapLeft<2400||coachHost.GapLeft>5500||
                   !lessonSaid.Add("next-gap"))return true;
                int ticket=coachHost.CurrentPlayId;
                int windowMs=(int)coachHost.GapLeft-350;
                speechLesson=false;speechLast=DateTime.UtcNow;
                Speech.PlayGuide(nextCue,Speech.Choices,windowMs,windowMs,
                    ()=>coachHost.RestSession==session&&coachHost.CurrentPlayId==ticket&&
                        coachHost.GapPreview==nextCue&&coachHost.GapLeft>=400&&walk!=null&&walk.View.IsActive&&
                        coachHost.ActiveSurface==BreakSurface.Coach&&CueWindowAvailable(1500),0,0,null);
                return true;
            }
            if ((guide ? p.Length!=7 && p.Length!=9 && p.Length!=10 : p.Length!=5) || !CueWindowAvailable(guide?1850:5500) || speechPane != null || coachHost.Clock.State != CoachPlaybackState.Play ||
                coachHost.ActiveClipId != p[3] || !Speech.Choices.Coach) return true;
            int playId=coachHost.CurrentPlayId;
            if(guide)
            {
                int windowMs,plannedMs=Int32.MaxValue;
                if(p.Length>=9 && (!Int32.TryParse(p[8],out plannedMs)||plannedMs<80||plannedMs>18000))return true;
                if(!guideCues.AcceptFrame(coachHost,p[4],p[5],p[6],p.Length>=9?p[7]:null,out windowMs))return true;
                // 不让 5.5 秒的通用鼓励留白吃掉最后一拍。给主提醒保留原来的 1.5 秒。
                windowMs=Math.Min(windowMs,(int)Math.Min(9000,ExerciseLeft(DateTime.UtcNow)-1500));
                if(windowMs<350)return true;
                speechLesson=true; speechLast=DateTime.UtcNow;
                int generation=guideCues.Serial;
                DateTime limit=speechLast.AddMilliseconds(windowMs);
                int lag=0,advance=0;
                if(p.Length>=9){
                    int scheduled=Int32.Parse(p[5]),frame=Int32.Parse(p[7]);
                    lag=(int)coachHost.Clock.RealDurationBetween(scheduled,frame);
                    if(p.Length==10){
                        int anchor;
                        if(Int32.TryParse(p[9],out anchor)&&anchor>=0&&anchor<=coachHost.Clock.ClipDurationMs)
                            advance=(int)coachHost.Clock.RealDurationBetween(scheduled,anchor);
                    }
                }
                Func<bool> valid=()=>coachHost.CurrentPlayId==playId&&guideCues.Serial==generation&&DateTime.UtcNow<limit&&
                    CueWindowAvailable(1500) && speechPane==null && coachHost.RestSession==session &&
                    coachHost.ActiveSurface==BreakSurface.Coach && coachHost.ActiveClipId==p[3] &&
                    coachHost.Clock.State==CoachPlaybackState.Play&&!coachHost.Clock.HostPaused;
                var owner=walk;
                Speech.PlayGuide(p[4],Speech.Choices,windowMs,plannedMs,valid,lag,advance,delegate{
                    if(valid()&&owner!=null&&owner==walk&&owner.Ready&&!owner.Failed&&(owner.InBreak||owner.InTraining))
                        PostWalk(owner,new {kind="coachSilent",playId=playId,restSession=session});
                });
                return true;
            }
            if(Speech.InstructionActive)return true;
            string id = RestSpeech.LessonLine(p[4], p[3], Speech.Choices.Encourage, lessonSaid);
            if (id == null) return true;
            // 快节奏下准备与开始可能只隔两秒，让前一句说完。最后一组为独立提示。
            if (id == "begin" && lessonSaid.Contains("ready") && (DateTime.UtcNow - speechLast).TotalSeconds < 4) return true;
            if (id == "near" && (DateTime.UtcNow - speechLast).TotalSeconds < 10) return true;
            speechLesson = true;
            speechLast = DateTime.UtcNow;
            DateTime sent = speechLast;
            Speech.Say(id, Speech.Choices, () => (DateTime.UtcNow - sent).TotalSeconds < 4 && ReadyForSpeech() && coachHost.RestSession == session &&
                coachHost.ActiveSurface == BreakSurface.Coach && coachHost.Clock.State == CoachPlaybackState.Play &&
                coachHost.CurrentPlayId==playId && coachHost.ActiveClipId == p[3]);
            return true;
        }
        void OpenSpeechOptions()
        {
            if (speechPane != null) { ShowTool(speechPane, false); return; }
            Speech.Stop();
            var pane = speechPane = new ToolPane(window, "语音提醒与鼓励", 562, 770);
            double expandedHeight = pane.View.Height;
            var current = Speech.Choices;
            bool en = LanguageEnglish;
            var languageRow = ToolPane.Row(pane.Body);
            var languageBadge = ToolPane.Label(en ? "Spoken language" : "朗读语言", true);
            languageBadge.Margin = new Thickness(0, 9, 12, 6);
            languageRow.Children.Add(languageBadge);
            var language = ToolPane.Choices(languageRow, en ? "Spoken language" : "朗读语言",
                new[] { "中文", "English" }, current.English ? 1 : 0);
            language.Name = "RestVoiceLanguage";
            language.Width = 112;
            var sampleBadge = ToolPane.Label(en ? "Sample" : "试听内容", true);
            sampleBadge.Margin = new Thickness(8, 9, 12, 6);
            languageRow.Children.Add(sampleBadge);
            var sample = ToolPane.Choices(languageRow, en ? "Sample" : "试听内容",
                en ? new[] { "Break time", "20 seconds", "Encouragement", "Last set", "Technique", "Side & count", "Next exercise" } :
                    new[] { "休息开始", "还剩 20 秒", "跟练鼓励", "最后一组", "动作要领", "换边计数", "下一项预告" }, 0);
            sample.Name = "RestVoiceSample";
            sample.Width = en ? 143 : 117;
            var sampleIds = new[] { "rest", "soon", "go", "last", "coach-tip-stand-arm-lift", "coach-left-1", "coach-next-seated-turn" };
            pane.Body.Children.Add(ToolPane.Label(en ? "Voice cues are independent of the interface language and chime." :
                "朗读语言独立于界面语言，语音与提示音分开设置。", false));
            var rest = ToolPane.Check(pane.Body, "休息开始、即将结束时提醒", current.Rest);
            var coach = ToolPane.Check(pane.Body, en?"Voice coaching during exercise":"跟练语音指导", current.Coach);
            var details=new WrapPanel{Margin=new Thickness(10,1,5,1)};
            var detailCard=new Border{Background=UiTheme.Get("Field"),CornerRadius=new CornerRadius(10),Child=details,Padding=new Thickness(4,3,4,3),Margin=new Thickness(0,2,0,5)};
            pane.Body.Children.Add(detailCard);
            var technique=ToolPane.Check(details,en?"Technique & sides":"动作要领与换边",!current.SkipTechnique);
            var counts=ToolPane.Check(details,en?"Counting":"节奏计数",!current.SkipCounts);
            var nextCue=ToolPane.Check(details,en?"Next exercise":"下一项预告",!current.SkipNext);
            var forms=ToolPane.Check(details,en?"Tai Chi form names with technique cues":"太极报招式名（随动作要领）",!current.SkipForms);
            forms.Name="GuideForms"; forms.IsEnabled=technique.IsChecked==true;
            technique.Checked+=delegate{forms.IsEnabled=true;};
            technique.Unchecked+=delegate{forms.IsEnabled=false;};
            technique.Name="GuideTechnique";counts.Name="GuideCounts";nextCue.Name="GuideNext";
            var densityLine=ToolPane.Row(pane.Body);
            densityLine.Children.Add(ToolPane.Label(en?"Cue detail  ":"口令密度　",true));
            var density=ToolPane.Choices(densityLine,en?"Cue detail":"口令密度",en?
                new[]{"Custom","Key cues only","Technique and sides","Full coaching"}:
                new[]{"自定义","只听关键提示","要领与换边","完整带练"},current.Density);
            density.Name="CueDensity";density.Width=168;
            density.SelectionChanged+=delegate{
                if(density.SelectedIndex<=0)return;
                technique.IsChecked=true;
                counts.IsChecked=density.SelectedIndex==3;
                nextCue.IsChecked=density.SelectedIndex!=2;
            };
            foreach(var option in new[]{technique,counts,nextCue})option.Click+=delegate{density.SelectedIndex=0;};
            var cheer = ToolPane.Check(pane.Body, en ? "Voice encouragement during breaks and exercise" :
                "语音鼓励 · 休息中途、跟练半程和最后一组", current.Encourage);
            rest.Name = "SpeakOnRest"; coach.Name = "SpeakOnCoach"; cheer.Name = "SpeakToEncourage";
            coach.IsEnabled = coachHost.TrainingEnabled;
            pane.Body.Children.Add(ToolPane.Label(coach.IsEnabled ?
                (en ? "You can mute a session in the exercise window. Captions stay on." : "跟练时可单独关闭本次语音，画面仍会显示鼓励。") :
                (en ? "Exercise is unavailable in this edition. Break reminders still work." :
                    "当前安装未启用跟练。休息提醒不受影响。"), false));
            Action enableCheer = delegate {
                bool active=coach.IsEnabled && coach.IsChecked==true;
                detailCard.Visibility=coach.IsEnabled?Visibility.Visible:Visibility.Collapsed;
                detailCard.IsEnabled=active;
                densityLine.Visibility=detailCard.Visibility;
                densityLine.IsEnabled=active;
                cheer.IsEnabled=rest.IsChecked==true||active;
            };
            rest.Click += delegate { enableCheer(); }; coach.Click += delegate { enableCheer(); }; enableCheer();
            pane.Body.Children.Add(ToolPane.Label("声音来源", true));
            var online = ToolPane.Check(pane.Body, "使用 OpenRouter 在线语音（按量计费）", current.Online);
            online.Name = "SpeakOnline";
            var offline = new StackPanel();
            pane.Body.Children.Add(offline);
            var localMode=ToolPane.Choices(offline,"本机语音来源",en?new[]{"Windows voice","MiMo offline packs"}:new[]{"Windows 系统朗读","小米 MiMo 离线语音包"},current.UseMimoPack?1:0);
            localMode.Name="RestVoiceSource";
            var rhythm=new RhythmPanel(pane,Speech,current,en,
                ()=>speechPane==pane&&coach.IsEnabled&&coach.IsChecked==true&&!speechReminder&&reminder==null&&duePane==null&&pane.View.IsActive,
                ()=>new SpeechChoices{English=language.SelectedIndex==1,UseMimoPack=online.IsChecked!=true&&localMode.SelectedIndex==1},coach.IsEnabled);
            coach.Click+=delegate{rhythm.Stop();};
            var localNote=ToolPane.Label("",false);
            offline.Children.Add(localNote);
            var options=new StackPanel();
            offline.Children.Add(options);
            var packs=new CoachPackPanel(pane,options,Speech,language,localMode,online,en,coach.IsEnabled,current.Coach,
                ()=>digestKey.Available,digestKey.Read);
            packs.StopPreview=rhythm.Stop;
            packs.MayPreview=()=>!MeetingQuiet&&speechPane==pane&&!speechReminder&&reminder==null&&duePane==null;
            packs.OnChanged=delegate{Speech.Stop();Speech.DropCues();timedVoice=null;SyncCoachVoice(Speech.Choices);};
            pane.View.Deactivated+=delegate{rhythm.Stop();if(restSpeech!=null)restSpeech.Stop();};
            coach.Click+=delegate{
                packs.FollowCoach(coach.IsEnabled && coach.IsChecked==true);
                if(!packs.Busy && coach.IsEnabled && coach.IsChecked==true && localMode.SelectedIndex==0 && online.IsChecked!=true)
                    pane.Status.Text=en?"Guidance uses Windows voices. Choose MiMo offline packs for local high-quality audio.":"当前口令使用 Windows 朗读。也可在下方选择小米 MiMo 离线语音包。";
            };
            var cloud = new StackPanel();
            pane.Body.Children.Add(cloud);
            cloud.Children.Add(ToolPane.Label(en ?
                "OpenRouter handles break and encouragement cues. Previews may incur charges. Real-time technique, counting and next-exercise cues use Windows speech locally." :
                "休息提醒与鼓励可用在线语音，试听可能计费。动作要领、计数和预告采用本机 Windows 朗读，不逐句联网。",false));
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
                bool english = language.SelectedIndex == 1;
                bool usePack=localMode.SelectedIndex==1&&online.IsChecked!=true;
                if (!usePack && online.IsChecked != true)
                {
                    bool found=RestSpeech.HasVoice(english);
                    localNote.Text=found?(en?"Windows reads cues locally. Choose MiMo offline packs to prepare another voice.":
                        "系统声音可离线播放。也可选择小米 MiMo，先合成口令再断网跟练。"):
                        (en?"No matching Windows voice. Install one or prepare a MiMo pack.":"未找到对应的系统声音。请安装该语言音色，或先生成 MiMo 离线包。");
                    localNote.Foreground=UiTheme.Paint(found?"#677A65":"#92562B");
                }
                options.Visibility=usePack?Visibility.Visible:Visibility.Collapsed;
                localNote.Visibility=usePack?Visibility.Collapsed:Visibility.Visible;
                packs.Reset(true);
                offline.InvalidateMeasure();pane.Body.InvalidateMeasure();
                cloud.Visibility = online.IsChecked == true ? Visibility.Visible : Visibility.Collapsed;
                offline.Visibility = online.IsChecked == true ? Visibility.Collapsed : Visibility.Visible;
                double h = online.IsChecked==true ? expandedHeight : Math.Min(usePack?770:598, expandedHeight);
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
                var next = new SpeechChoices { Rest=old.Rest, Coach=old.Coach, Encourage=old.Encourage, English=old.English, SkipTechnique=old.SkipTechnique, SkipForms=old.SkipForms, SkipCounts=old.SkipCounts, SkipNext=old.SkipNext, Model=old.Model, Voice=old.Voice };
                next.CopyRhythm(old);
                if (!Speech.Save(next)) { pane.Status.Text = "移除未成功，请检查数据目录。"; return; }
                key.Clear(); online.IsChecked = false;localMode.SelectedIndex=0; update(); pane.Status.Text = "已移除密钥并改用本机语音。";
            },false);
            // 切换来源后清除旧选择的校验提示，重新核对当前离线包，避免与安装状态冲突。
            Action changeSource=delegate{
                rhythm.Stop();Speech.Stop();update();
                pane.Status.Text=online.IsChecked!=true && localMode.SelectedIndex==1 && packs.Ready
                    ? "离线包已就绪。可先试听，再点「保存」应用提醒选项。" : "";
            };
            language.SelectionChanged+=delegate{changeSource();};
            sample.SelectionChanged+=delegate{rhythm.Stop();Speech.Stop();if(!packs.Busy)pane.Status.Text="";};
            localMode.SelectionChanged+=delegate{changeSource();};
            online.Click += delegate {changeSource();}; update();
            Speech.OnStatus = text => pane.Status.Text = text;
            pane.Status.Text = Speech.ReadFailed ? Speech.LastStatus : "";
            Func<SpeechChoices> values = delegate {
                bool net = online.IsChecked == true;
                bool english=language.SelectedIndex==1;
                bool pack=!net&&localMode.SelectedIndex==1;
                if(packs.Busy){pane.Status.Text="请等待语音包就绪，或先取消生成。";return null;}
                if(pack&&!packs.Ready){pane.Status.Text=en?"Prepare a pack for this language, or choose Windows.":"请先生成所选语言的离线包，或改用 Windows 系统朗读。";return null;}
                var s = new SpeechChoices {
                    Rest=rest.IsChecked==true, Coach=coach.IsEnabled && coach.IsChecked==true, Encourage=cheer.IsEnabled && cheer.IsChecked==true,
                    SkipTechnique=technique.IsChecked!=true, SkipCounts=counts.IsChecked!=true, SkipNext=nextCue.IsChecked!=true,
                    SkipForms=forms.IsChecked!=true,
                    English=english, Online=net,UseMimoPack=pack,
                    Model=net?model.Text.Trim():Speech.Choices.Model, Voice=net?voice.Text.Trim():Speech.Choices.Voice,
                    Key=net && key.Password.Trim().Length>0?key.Password.Trim():Speech.Choices.Key
                };
                rhythm.Apply(s);s.Density=density.SelectedIndex;
                string err=SpeechChoices.Check(s);
                if (err != null) { pane.Status.Text = err; return null; }
                return s;
            };
            pane.Button(pane.Actions, "试听", delegate {
                rhythm.Stop();
                var s = values(); if (s == null) return;
                if(MeetingQuiet){pane.Status.Text=L("请先退出免打扰再试听。","End quiet time before previewing audio.");return;}
                if (speechReminder || reminder != null || duePane != null) { pane.Status.Text = "请先处理正在显示的提醒。"; return; }
                Speech.Say(sampleIds[Math.Max(0, sample.SelectedIndex)], s,
                    () => !MeetingQuiet && speechPane == pane && !speechReminder && reminder == null && duePane == null, true);
            },false);
            pane.Button(pane.Actions, "停止试听", delegate { rhythm.Stop();Speech.Stop(); pane.Status.Text = "已停止。"; }, false);
            pane.Button(pane.Actions, "保存", delegate {
                rhythm.Stop();Speech.Stop();
                var s = values(); if (s == null) return;
                if (!Speech.Save(s)) { pane.Status.Text = "保存未成功，请检查数据目录。"; return; }
                SyncCoachVoice(s);
                if (walk != null && walk.Ready && !walk.Failed && walk.InBreak && coachHost.ActiveSurface == BreakSurface.Coach)
                    PostWalk(walk, coachHost.BuildStateMessage());
                key.Clear(); update();
                pane.Status.Text = (s.Rest || s.Coach) && !s.Online && !s.UseMimoPack && !RestSpeech.HasVoice(s.English)
                    ? (en ? "Saved. " : "设置已保存。") + RestSpeech.MissingVoice(s.English)
                    : "已保存。语音只在这台电脑生效。";
            },true);
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);
            pane.View.Closed += delegate {
                rhythm.Stop();packs.Close();
                key.Clear(); speechPane = null;
                if (restSpeech != null) { restSpeech.Stop(); restSpeech.OnStatus = null; }
            };
            ShowTool(pane,false);
        }
    }
}

