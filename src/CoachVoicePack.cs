// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;

namespace Forestime
{
    // 仅为内置口令制作。每种语言、用途独立启用，正在制作的音色不会提前接管播放。
    internal sealed partial class CoachVoicePack
    {
        const int ClipLimit = 3600000;
        const string Version = "Forestime-Coach-Cues-1";
        static readonly string[] EnglishVoices = { "Mia", "Milo", "Chloe", "Dean", "mimo_default" };
        readonly string profile;
        int writing;
        readonly Dictionary<string, long> verified = new Dictionary<string, long>(StringComparer.Ordinal);
        readonly Dictionary<string, string> active = new Dictionary<string, string>(StringComparer.Ordinal);

        internal CoachVoicePack(string root)
        {
            profile = Path.GetFullPath(root);
        }

        internal static string[] Voices(bool english)
        {
            return (string[])(english ? EnglishVoices : SageMimo.Voices).Clone();
        }

        static bool ValidVoice(string voice, bool english)
        {
            return Array.IndexOf(english ? EnglishVoices : SageMimo.Voices, voice) >= 0;
        }

        string Folder(bool english, bool guide)
        {
            return Path.Combine(profile, "coach-cues-" + (english ? "en" : "zh") + (guide ? "-guide" : "-base"));
        }

        static bool Normal(string path)
        {
            return (File.GetAttributes(path) & FileAttributes.ReparsePoint) == 0;
        }

        static bool Guide(string id)
        {
            return id != null && id.StartsWith("coach-", StringComparison.Ordinal);
        }

        // 保留旧 173 项的缓存键。独立动作某条需要改读法而文字相同时，只升该条的配音版本。
        static bool AddedIn175(string id){return id=="coach-left-2"||id=="coach-right-3";}
        static string CueVersion(string id){return AddedIn175(id)?Version+"|1.75-paired-v1":Version;}

        static bool StorageError(Exception e)
        {
            return e is IOException || e is UnauthorizedAccessException || e is CryptographicException ||
                e is System.Security.SecurityException || e is InvalidDataException;
        }

        // 文件名与保护附加信息绑定模型、语言、音色和文本，重复台词只合成一次。
        sealed class Cue
        {
            internal readonly string Id, Text, File;
            internal readonly byte[] Entropy;
            internal Cue(Cue active)
            {
                Id=active.Id;Text=active.Text;Entropy=active.Entropy;
                File=Path.Combine(Path.GetDirectoryName(active.File),"draft-"+Path.GetFileName(active.File));
            }
            internal Cue(string id, bool english, string voice, string folder)
            {
                Id = id;
                Text = RestSpeech.TextFor(id, english);
                if (String.IsNullOrWhiteSpace(Text) || Text.Length > 160)
                    throw new MimoProblem("固定提示内容不完整，请检查森时版本。");
                string stamp = LocalFiles.Hash(CueVersion(id) + "|" + SageMimo.TtsModel + "|" +
                    (english ? "en" : "zh") + "|" + (Guide(id) ? "guide" : "base") + "|" + voice + "|" + Text);
                Entropy = LocalFiles.Utf8.GetBytes(stamp);
                File = Path.Combine(folder, "cue-" + stamp + ".protected");
            }
        }

        internal sealed class CheckRow
        {
            internal string Id,Text,Voice,State;
            internal bool English,Guide,Draft,OtherVoice;
            internal int Duration, DraftDuration;
            internal bool NeedsAudio { get { return State=="missing"||State=="invalid"; } }
            internal bool NewPair { get { return AddedIn175(Id); } }
        }
        Cue LocalCue(string id,bool english,string voice)
        {
            if(!ValidVoice(voice,english)||Array.IndexOf(RestSpeech.CueKeys,id)<0)
                throw new InvalidDataException("Unknown cue");
            return new Cue(id,english,voice,Folder(english,Guide(id)));
        }
        int CheckDuration(Cue cue)
        {
            byte[] raw=null,wav=null;
            try
            {
                raw=ReadCue(cue);
                if(raw==null)return 0;
                wav=SageVoiceAudio.TrimCue(raw);
                return SageVoiceAudio.CueLengthMs(wav);
            }
            catch(InvalidDataException){return 0;}
            finally
            {
                if(raw!=wav)SageMimo.Clear(wav);
                SageMimo.Clear(raw);
            }
        }
        internal List<CheckRow> CheckCues(string voice,bool english,bool basics,bool guide,CancellationToken ct)
        {
            if(!ValidVoice(voice,english))throw new InvalidDataException("Voice");
            var rows=new List<CheckRow>();
            var legacy=english||!basics?null:new MimoRestPack(profile);
            foreach(string id in RestSpeech.CueKeys)
            {
                ct.ThrowIfCancellationRequested();
                bool kind=Guide(id);
                if(kind?!guide:!basics)continue;
                var cue=LocalCue(id,english,voice);
                int ms=CheckDuration(cue);
                var r=new CheckRow{Id=id,Voice=voice,English=english,Text=cue.Text,Guide=kind,Duration=ms};
                r.State=ms>0?(Voice(english,kind)==voice?"active":"cached"):File.Exists(cue.File)?"invalid":"missing";
                if(ms==0 && !kind && FromLegacy(cue,legacy,voice))
                {
                    byte[] raw=null;
                    try{raw=legacy.Read(id);r.Duration=SageVoiceAudio.DurationMs(raw);r.State="legacy";}
                    catch(Exception ex){if(!StorageError(ex)&&!(ex is ArgumentException))throw;}
                    finally{SageMimo.Clear(raw);}
                }
                r.DraftDuration=CheckDuration(new Cue(cue));
                r.Draft=r.DraftDuration>0;
                if(r.NeedsAudio)
                    foreach(var other in Voices(english))
                    {
                        if(other==voice)continue;
                        var alt=LocalCue(id,english,other);
                        if(File.Exists(alt.File)&&CheckDuration(alt)>0){r.OtherVoice=true;break;}
                    }
                rows.Add(r);
            }
            return rows;
        }
        internal byte[] Audition(CheckRow row,bool draft)
        {
            var cue=LocalCue(row.Id,row.English,row.Voice);
            if(!draft&&row.State=="legacy")return new MimoRestPack(profile).Read(row.Id);
            return ReadCue(draft?new Cue(cue):cue);
        }
        // 只允许用户选择的一个固定条目，试听稿独立保存。重复点击、断网恢复都先检查已有草稿。
        internal async Task RecordDraft(CheckRow row,SageMimo api,CancellationToken ct)
        {
            if(Interlocked.CompareExchange(ref writing,1,0)!=0)throw new IOException();
            byte[] data=null;
            try
            {
                var cue=new Cue(LocalCue(row.Id,row.English,row.Voice));
                CheckStorage(Path.GetDirectoryName(cue.File));
                ct.ThrowIfCancellationRequested();
                if(CheckDuration(cue)>0)return;
                data=await api.SpeakCueAsync(cue.Text,row.Voice,row.English,Guide(row.Id),ct);
                await Task.Run(()=>SaveCue(cue,data));
                if(CheckDuration(cue)==0)throw new InvalidDataException("Invalid draft");
            }
            finally{SageMimo.Clear(data);Interlocked.Exchange(ref writing,0);}
        }
        internal void ResolveDraft(CheckRow row,bool accept)
        {
            if(Interlocked.CompareExchange(ref writing,1,0)!=0)throw new IOException();
            byte[] data=null;
            try
            {
                var cue=LocalCue(row.Id,row.English,row.Voice);
                var draft=new Cue(cue);
                if(!Normal(Path.GetDirectoryName(draft.File))||!Normal(draft.File))throw new IOException();
                if(accept)
                {
                    data=ReadCue(draft);
                    if(data==null)throw new InvalidDataException("Invalid draft");
                    SaveCue(cue,data);
                }
                File.Delete(draft.File);
            }
            finally{SageMimo.Clear(data);Interlocked.Exchange(ref writing,0);}
        }

        internal int Total(bool guide)
        {
            int count = 0;
            foreach (string id in RestSpeech.CueKeys) if (Guide(id) == guide) count++;
            return count;
        }

        // 不自动启用存在的缓存。只有完整生成并成功写入指针后才能更换当前音色。
        internal string Voice(bool english, bool guide)
        {
            string folder = Folder(english, guide);
            lock (active)
            {
                string voice;
                if (active.TryGetValue(folder, out voice)) return voice;
                try
                {
                    string state = Path.Combine(folder, "active.protected");
                    if (File.Exists(state) && Normal(folder) && Normal(state))
                    {
                        voice = LocalFiles.ReadSecret(state);
                        if (ValidVoice(voice, english)) return active[folder] = voice;
                    }
                }
                catch (Exception ex) { if (!StorageError(ex) && !(ex is ArgumentException)) throw; }
                return active[folder] = "";
            }
        }

        internal bool Available(bool english, bool guide)
        {
            return Voice(english, guide).Length != 0;
        }

        internal bool Present
        {
            get
            {
                foreach (bool english in new[] { false, true })
                    foreach (bool guide in new[] { false, true })
                    {
                        string folder = Folder(english, guide);
                        if (!Directory.Exists(folder) || !Normal(folder)) continue;
                        if (File.Exists(Path.Combine(folder, "active.protected"))) return true;
                        foreach (string file in Directory.EnumerateFiles(folder, "cue-*.protected"))
                            if (OwnedFile(file)) return true;
                        foreach (string file in Directory.EnumerateFiles(folder, "draft-cue-*.protected"))
                            if (OwnedFile(Path.GetFileName(file).Substring(6))) return true;
                    }
                return false;
            }
        }

        byte[] ReadCue(Cue cue)
        {
            byte[] wav = null;
            try
            {
                var info = new FileInfo(cue.File);
                if (!info.Exists || info.Length < 44 || info.Length > ClipLimit + 4096 ||
                    !Normal(info.DirectoryName) || !Normal(cue.File)) return null;
                wav = ProtectedData.Unprotect(File.ReadAllBytes(cue.File), cue.Entropy, DataProtectionScope.CurrentUser);
                if (wav.Length > ClipLimit) throw new InvalidDataException();
                SageVoiceAudio.Validate(wav, 18);
                lock (verified) verified[cue.File] = info.LastWriteTimeUtc.Ticks ^ info.Length;
                byte[] result = wav;
                wav = null;
                return result;
            }
            catch (Exception ex)
            {
                if (!StorageError(ex)) throw;
                lock (verified) verified.Remove(cue.File);
                return null;
            }
            finally { SageMimo.Clear(wav); }
        }

        // 播放路径没有网络分支。缺失或损坏的单句交由现有系统朗读处理。
        internal byte[] Read(string id, bool english)
        {
            if (id == null || Array.IndexOf(RestSpeech.CueKeys, id) < 0) return null;
            bool guide = Guide(id);
            string voice = Voice(english, guide);
            if (voice.Length == 0) return null;
            return ReadCue(new Cue(id, english, voice, Folder(english, guide)));
        }

        // 在后台按当前离线音色读取，保留与实际播放相同的去静音结果。只缓存长度。
        internal Dictionary<string,int> MeasureTimings(bool english)
        {
            var durations = new Dictionary<string,int>(StringComparer.Ordinal);
            foreach (string id in RestSpeech.CueKeys)
            {
                byte[] wav=null,trimmed=null;
                try
                {
                    wav=Read(id,english);
                    if (wav==null) continue;
                    trimmed=SageVoiceAudio.TrimCue(wav);
                    durations[id]=SageVoiceAudio.CueLengthMs(trimmed);
                }
                catch (InvalidDataException) { }
                finally
                {
                    if(trimmed!=wav)SageMimo.Clear(trimmed);
                    SageMimo.Clear(wav);
                }
            }
            return durations;
        }

        bool Cached(Cue cue, bool validate)
        {
            if (!validate)
            {
                var info = new FileInfo(cue.File);
                if (!info.Exists) return false;
                long stamp;
                lock (verified)
                    if (verified.TryGetValue(cue.File, out stamp) && stamp == (info.LastWriteTimeUtc.Ticks ^ info.Length)) return true;
            }
            byte[] data = ReadCue(cue);
            if (data == null) return false;
            SageMimo.Clear(data);
            return true;
        }

        static bool FromLegacy(Cue cue, MimoRestPack legacy, string voice)
        {
            string text;
            return legacy != null && legacy.Available && legacy.Voice == voice &&
                RestSpeech.Lines.TryGetValue(cue.Id, out text) && text == cue.Text;
        }

        sealed class Plan
        {
            internal readonly List<Cue> Items = new List<Cue>();
            internal MimoRestPack Legacy;
            internal int Requests, Characters;
        }

        Plan Inspect(string voice, bool english, bool guide, bool validate, CancellationToken ct)
        {
            if (!ValidVoice(voice, english)) throw new MimoProblem("请选择与朗读语言匹配的小米音色。");
            var p = new Plan();
            string folder = Folder(english, guide);
            var distinct = new HashSet<string>(StringComparer.Ordinal);
            bool checkedLegacy = false;
            foreach (string id in RestSpeech.CueKeys)
            {
                ct.ThrowIfCancellationRequested();
                if (Guide(id) != guide) continue;
                var cue = new Cue(id, english, voice, folder);
                p.Items.Add(cue);
                if (!distinct.Add(cue.File) || Cached(cue, validate)) continue;
                if (!english && !guide && !checkedLegacy)
                {
                    checkedLegacy = true;
                    p.Legacy = new MimoRestPack(profile);
                }
                if (FromLegacy(cue, p.Legacy, voice)) continue;
                p.Requests++;
                p.Characters += cue.Text.Length;
            }
            if (p.Items.Count == 0) throw new MimoProblem("未载入固定口令，请检查森时版本。");
            return p;
        }

        internal int Missing(string voice, bool english, bool guide)
        {
            return Inspect(voice, english, guide, false, CancellationToken.None).Requests;
        }

        internal int Characters(string voice, bool english, bool guide)
        {
            return Inspect(voice, english, guide, false, CancellationToken.None).Characters;
        }

        static void CheckStorage(string folder)
        {
            Directory.CreateDirectory(folder);
            if (!Normal(folder)) throw new IOException();
            // 在联网前确认 Windows 当前账户加密与本机写入能力。
            byte[] test = ProtectedData.Protect(new byte[] { 1 }, null, DataProtectionScope.CurrentUser);
            string probe = Path.Combine(folder, Guid.NewGuid().ToString("N") + ".tmp");
            using (var f = new FileStream(probe, FileMode.CreateNew, FileAccess.Write, FileShare.None, 4096, FileOptions.DeleteOnClose))
                f.Write(test, 0, test.Length);
        }

        static void SaveCue(Cue cue, byte[] wav)
        {
            if (wav == null || wav.Length > ClipLimit) throw new InvalidDataException();
            SageVoiceAudio.Validate(wav, 18);
            if (!Normal(Path.GetDirectoryName(cue.File)) || (File.Exists(cue.File) && !Normal(cue.File)))
                throw new IOException();
            LocalFiles.Atomic(cue.File, ProtectedData.Protect(wav, cue.Entropy, DataProtectionScope.CurrentUser));
        }

        static MimoProblem Changed()
        {
            return new MimoProblem("缓存已变化，请重新核对要生成的句数。已保存的片段可以继续使用。");
        }

        // 只从设置的确认页进入。逐个核对已同意的条目，损坏或变化时不会改为生成别的一句。
        internal Task PrepareAsync(string voice,bool english,bool guide,SageMimo client,Action<int> progress,
            CancellationToken ct,int maxRequests=-1)
        {
            return PrepareSelection(voice,english,!guide,guide,client,progress,ct,
                guide?0:maxRequests,guide?maxRequests:0,null);
        }
        internal async Task PrepareSelection(string voice,bool english,bool basics,bool guide,SageMimo client,
            Action<int> progress,CancellationToken ct,int basicsLimit,int guideLimit,IList<CheckRow> reviewed)
        {
            if(Interlocked.CompareExchange(ref writing,1,0)!=0)throw new MimoProblem("已有语音包在制作。");
            try
            {
                var desired=new List<bool>();
                if(basics)desired.Add(false);
                if(guide)desired.Add(true);
                if(desired.Count==0)throw Changed();
                var allowed=new HashSet<string>(StringComparer.Ordinal);
                if(reviewed!=null){
                    foreach(var row in reviewed){
                        if(row==null||row.Voice!=voice||row.English!=english||row.Guide!=Guide(row.Id)||!desired.Contains(row.Guide))
                            throw Changed();
                        var agreed=LocalCue(row.Id,english,voice);
                        if(row.Text!=agreed.Text||row.NeedsAudio&&row.Draft)throw Changed();
                        if(row.NeedsAudio)allowed.Add(agreed.File);
                    }
                }
                var plans=await Task.Run(()=>{
                    var list=new List<Plan>();
                    foreach(bool kind in desired){
                        ct.ThrowIfCancellationRequested();
                        CheckStorage(Folder(english,kind));
                        var p=Inspect(voice,english,kind,true,ct);
                        int cap=kind?guideLimit:basicsLimit;
                        if(cap>=0&&p.Requests>cap)throw Changed();
                        if(p.Requests>0&&client==null)throw new MimoProblem("请先在连接设置中保存 MiMo 密钥。");
                        foreach(var cue in p.Items){
                            if(Cached(cue,false)||FromLegacy(cue,p.Legacy,voice))continue;
                            if(reviewed!=null&&!allowed.Contains(cue.File)||CheckDuration(new Cue(cue))>0)throw Changed();
                        }
                        list.Add(p);
                    }
                    return list;
                },ct);
                int done=0,sent=0;
                var used=new HashSet<string>(StringComparer.Ordinal);
                foreach(var plan in plans){
                    int issued=0;
                    foreach(var cue in plan.Items){
                        ct.ThrowIfCancellationRequested();
                        if(!Cached(cue,false)){
                            byte[] wav=null;
                            try{
                                if(FromLegacy(cue,plan.Legacy,voice))
                                    wav=await Task.Run(()=>plan.Legacy.Read(cue.Id),ct);
                                else{
                                    if(++issued>plan.Requests||!used.Add(cue.File)||
                                        reviewed!=null&&!allowed.Contains(cue.File)||CheckDuration(new Cue(cue))>0)throw Changed();
                                    if(++sent>1)await Task.Delay(300,ct);
                                    wav=await client.SpeakCueAsync(cue.Text,voice,english,Guide(cue.Id),ct);
                                }
                                // 存量缓存变为可用时不覆盖。只有通过格式检查的完整响应才进入原子替换。
                                await Task.Run(()=>{if(!Cached(cue,true))SaveCue(cue,wav);});
                            }finally{SageMimo.Clear(wav);}
                        }
                        done++;if(progress!=null)progress(done);
                    }
                }
                await Task.Run(()=>{
                    foreach(var plan in plans)foreach(var cue in plan.Items){
                        ct.ThrowIfCancellationRequested();
                        if(!Cached(cue,true))throw Changed();
                    }
                    ct.ThrowIfCancellationRequested();
                    Activate(english,voice,desired,ct);
                },ct);
            }
            catch(Exception ex)
            {
                if(ex is InvalidDataException||!StorageError(ex))throw;
                throw new MimoProblem("无法写入本机语音包。请检查账户权限与剩余空间，再继续制作。");
            }
            finally{Interlocked.Exchange(ref writing,0);}
        }

        // 两组均校验后再切换指针。先准备所有小文件；磁盘满时不触动原指针。
        void Activate(bool english,string voice,List<bool> selected,CancellationToken ct)
        {
            var paths=new List<string>();
            var moved=new List<string>();
            string token="."+Guid.NewGuid().ToString("N");
            lock(active){
                try{
                    foreach(bool guide in selected){
                        ct.ThrowIfCancellationRequested();
                        string dir=Folder(english,guide);
                        string state=Path.Combine(dir,"active.protected");
                        if(!Normal(dir)||(File.Exists(state)&&!Normal(state)))throw new IOException();
                        paths.Add(state);
                        LocalFiles.SaveSecret(state+token+".new",voice);
                        if(LocalFiles.ReadSecret(state+token+".new")!=voice)throw Changed();
                    }
                    ct.ThrowIfCancellationRequested();
                    foreach(string state in paths){
                        string ready=state+token+".new",old=state+token+".old";
                        if(File.Exists(state))LocalFiles.Replace(ready,state,old);
                        else File.Move(ready,state);
                        moved.Add(state);
                    }
                    foreach(bool guide in selected)active[Folder(english,guide)]=voice;
                }
                catch{
                    foreach(string state in moved){
                        string old=state+token+".old";
                        if(File.Exists(old))LocalFiles.Replace(old,state,null);
                        else File.Delete(state);
                    }
                    throw;
                }
                finally{
                    foreach(string state in paths){
                        try{
                            File.Delete(state+token+".new");
                            if(moved.Count==paths.Count)File.Delete(state+token+".old");
                        }catch(IOException){}catch(UnauthorizedAccessException){}
                    }
                }
            }
        }
        static bool OwnedFile(string file)
        {
            string name = Path.GetFileName(file);
            if (name.Length != 78 || !name.StartsWith("cue-", StringComparison.Ordinal) ||
                !name.EndsWith(".protected", StringComparison.Ordinal)) return false;
            for (int i = 4; i < 68; i++)
            {
                char c = name[i];
                if (!(c >= '0' && c <= '9' || c >= 'a' && c <= 'f')) return false;
            }
            return true;
        }

        internal void Remove(bool english, bool guide)
        {
            if (Interlocked.CompareExchange(ref writing, 1, 0) != 0) throw new MimoProblem("请先取消制作。");
            try
            {
                string folder = Folder(english, guide);
                if (!Directory.Exists(folder)) return;
                if (!Normal(folder)) throw new IOException();
                string state = Path.Combine(folder, "active.protected");
                if (File.Exists(state) && Normal(state)) File.Delete(state);
                lock (active) active.Remove(folder);
                foreach (string file in Directory.EnumerateFiles(folder, "cue-*.protected"))
                    if (OwnedFile(file) && Normal(file)) File.Delete(file);
                foreach (string file in Directory.EnumerateFiles(folder, "draft-cue-*.protected"))
                    if (OwnedFile(Path.GetFileName(file).Substring(6)) && Normal(file)) File.Delete(file);
                lock (verified) verified.Clear();
            }
            finally { Interlocked.Exchange(ref writing, 0); }
        }

        internal void Remove()
        {
            foreach (bool english in new[] { false, true })
                foreach (bool guide in new[] { false, true }) Remove(english, guide);
        }
    }
}
