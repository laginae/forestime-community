// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Security.Cryptography;

namespace Forestime
{
    public enum BreakSurface
    {
        Plain = 0,
        Walk = 1,
        Coach = 2
    }

    public enum CoachPlaybackState
    {
        Plain = 0,
        Play = 1,
        Paused = 2,
        Expired = 3
    }

    public enum CoachReviewStatus
    {
        Unreviewed = 0,
        InReview = 1,
        Approved = 2,
        Rejected = 3
    }

    // 原片坐标与墙钟之间的分段换算。仅支撑、器材和身心示范需要保护进退段。
    internal struct CoachTempo
    {
        readonly long start,stop;
        public CoachTempo(long begin,long end){start=begin;stop=end;}
        decimal Active(decimal value){return Math.Max(0m,Math.Min(value-start,stop-start));}
        public decimal ToReal(decimal frame,int speed)
        {
            return frame+Active(frame)*(100m/speed-1m);
        }
        public decimal ToSource(decimal real,int speed)
        {
            decimal scaled=Math.Max(0m,Math.Min(real-start,(stop-start)*100m/speed));
            return real+scaled*(speed/100m-1m);
        }
        public long Between(decimal a,decimal b,int speed)
        {
            decimal duration=ToReal(b,speed)-ToReal(a,speed);
            return Math.Sign(duration)*(long)Math.Ceiling(Math.Abs(duration)-.0000001m);
        }
    }

    public sealed class CoachClipSpec
    {
        public string ClipId;
        public string Title;
        public string Category; // "seated" | "standing" | "wall" | "band" | "grip" | "floor"
        public int DurationSeconds;
        public int MinStartSeconds;
        public int ExitMarginSeconds;
        public bool RequiresEquipment;
        public bool FloorExercise;
        internal string[] Avoid;
        public string Source;
        public string License;
        public CoachReviewStatus ReviewStatus;
        public string Reviewer;
        public string ReviewedDate;

        // 仅改变示范节奏。站桩保留原定静持时间，器械、支撑和太极不进入最快档。
        public int EffectivePercent(int preferred)
        {
            if ((ClipId??"").StartsWith("standing-pole",StringComparison.Ordinal) || ClipId=="baduanjin-full") return 100;
            if (Category == "calm" || Category == "band" || Category == "wall" ||
                Category == "grip" || Category == "floor" || Category == "practice" || RequiresEquipment || FloorExercise)
                return Math.Min(145, preferred);
            return preferred;
        }

        internal CoachTempo Tempo {
            get {
                int enter=0,leave=0;
                switch(Category){
                    case "band":
                        if(ClipId=="band-low-pull-proto"){enter=15;leave=12;}
                        else if(ClipId=="band-seated-open"||ClipId=="band-side-tap"){enter=10;leave=8;}
                        else if(ClipId=="band-rotation"||ClipId=="band-open"||ClipId=="band-seated"){enter=12;leave=10;}
                        else enter=leave=4;
                        break;
                    case "practice":enter=leave=4;break;
                    case "wall":enter=DurationSeconds==40?8:12;leave=DurationSeconds==40?8:10;break;
                    case "floor":enter=18;leave=15;break;
                    case "grip":enter=12;leave=10;break;
                    case "calm":enter=leave=ClipId=="tai-chi-24"?10:8;break;
                }
                return new CoachTempo(enter*1000L,Math.Max(enter,DurationSeconds-leave)*1000L);
            }
        }
        public long DemoMs(int preferred)
        {
            return Tempo.Between(0,Math.Max(DurationSeconds,MinStartSeconds)*1000L,EffectivePercent(preferred));
        }
        public int TotalSeconds(int preferred)
        {
            return (int)((DemoMs(preferred)+999L)/1000L)+CoachHost.ReadySeconds+CoachHost.TailSeconds;
        }

        public bool IsAllowed(bool previewUnreviewed, long remainingMs, int speedPct = 100)
        {
            if (ReviewStatus != CoachReviewStatus.Approved && !previewUnreviewed) return false;
            if (ReviewStatus == CoachReviewStatus.Rejected || !CoachClockModel.IsValidSpeed(speedPct)) return false;
            return remainingMs >= TotalSeconds(speedPct)*1000L;
        }
    }

    // 确定性休息跟练时钟状态机：严格对齐 示例\跟练时钟.json 全部 10 个案例。
    // 宿主为唯一真实时间源；暂停示范不暂停宿主休息；锁屏/隐藏不暂停宿主休息；到期绝对优先且仅触发一次。
    public sealed class CoachClockModel
    {
        public int RestSession { get; private set; }
        public long RemainingMs { get; private set; }
        public long ClipDurationMs { get; private set; }
        public long PlayheadMs { get; private set; }
        public CoachPlaybackState State { get; private set; }
        public bool HostPaused { get; private set; }
        public int AlarmCount { get; private set; }
        public int SpeedPercent { get; private set; }
        long lastEventAtMs;
        decimal subMs;
        CoachTempo tempo;

        internal static bool IsValidSpeed(int value)
        {
            return value == 85 || value == 100 || value == 115 || value == 130 ||
                value == 145 || value == 160 || value == 180 || value == 200;
        }

        // 保留分段边界不足 1 毫秒的余数。framing 均为原片坐标。
        public long RealDurationBetween(long startMs,long endMs)
        {
            return tempo.Between(startMs,endMs,SpeedPercent);
        }
        long RequiredTime(long positionMs,decimal fraction,int speed)
        {
            return Math.Max(0L,tempo.Between(positionMs+fraction,ClipDurationMs,speed));
        }
        public long RequiredMs { get { return RequiredTime(PlayheadMs,subMs,SpeedPercent); } }

        internal bool TryChangeSpeed(int percent,long? framePosition,long cap=Int64.MaxValue)
        {
            if(!IsValidSpeed(percent)||State==CoachPlaybackState.Expired)return false;
            if(State==CoachPlaybackState.Play||State==CoachPlaybackState.Paused){
                long pos=PlayheadMs;decimal part=subMs;
                if(framePosition.HasValue&&framePosition.Value>=0&&framePosition.Value<ClipDurationMs&&
                   Math.Abs(RealDurationBetween(framePosition.Value,pos))<=1200){
                    pos=framePosition.Value;part=0;
                }
                if(RequiredTime(pos,part,percent)>Math.Min(RemainingMs,cap))return false;
                PlayheadMs=pos;subMs=part;
            }
            SpeedPercent=percent;return true;
        }

        void AdvanceClip(long elapsedMs)
        {
            if(elapsedMs>=RequiredMs){PlayheadMs=ClipDurationMs;subMs=0;return;}
            decimal now=tempo.ToSource(tempo.ToReal(PlayheadMs+subMs,SpeedPercent)+elapsedMs,SpeedPercent);
            PlayheadMs=(long)Decimal.Floor(now+.0000001m);subMs=Math.Max(0,now-PlayheadMs);
        }

        public long RemainingSeconds { get { return RemainingMs / 1000L; } }
        public long PlayheadSeconds { get { return PlayheadMs / 1000L; } }

        public string StateName
        {
            get
            {
                switch (State)
                {
                    case CoachPlaybackState.Play: return "play";
                    case CoachPlaybackState.Paused: return "paused";
                    case CoachPlaybackState.Expired: return "expired";
                    default: return "plain";
                }
            }
        }

        public void Reset(int restSession, long restDurationMs, long clipDurationMs)
        {
            RestSession = restSession;
            RemainingMs = Math.Max(0L, restDurationMs);
            ClipDurationMs = Math.Max(0L, clipDurationMs);
            PlayheadMs = 0;
            SpeedPercent = 100;
            subMs = 0;
            tempo=new CoachTempo(0,ClipDurationMs);
            State = RemainingMs <= 0 ? CoachPlaybackState.Expired : CoachPlaybackState.Plain;
            HostPaused = false;
            AlarmCount = RemainingMs <= 0 ? 1 : 0;
            lastEventAtMs = 0;
        }

        public void SetClipDuration(long clipDurationMs, int speedPct = 100)
        {
            if (!IsValidSpeed(speedPct)) throw new ArgumentOutOfRangeException("speedPct");
            ClipDurationMs = Math.Max(0L, clipDurationMs);
            if (PlayheadMs > ClipDurationMs) PlayheadMs = ClipDurationMs;
            SpeedPercent = speedPct;
            subMs = 0;
            tempo=new CoachTempo(0,ClipDurationMs);
        }

        internal void SetDemo(CoachClipSpec spec,int preferred)
        {
            SetClipDuration(spec.DurationSeconds*1000L,spec.EffectivePercent(preferred));tempo=spec.Tempo;
        }

        // 与 示例\跟练时钟.json / 核对示例.cjs 逐事件语义一致。
        public void ApplyEvent(long atMs, string eventName, long deltaMs = 0)
        {
            long dt = Math.Max(0L, atMs - lastEventAtMs);
            lastEventAtMs = Math.Max(lastEventAtMs, atMs);
            if (State == CoachPlaybackState.Expired) return;

            long step = HostPaused ? 0L : Math.Min(dt, RemainingMs);
            RemainingMs -= step;
            if (State == CoachPlaybackState.Play)
                AdvanceClip(step);

            if (RemainingMs <= 0)
            {
                RemainingMs = 0;
                State = CoachPlaybackState.Expired;
                AlarmCount++;
                return;
            }
            if (State == CoachPlaybackState.Play && PlayheadMs >= ClipDurationMs)
                State = CoachPlaybackState.Plain;

            switch (eventName)
            {
                case "start":
                    TryStartNow();
                    break;
                case "pauseRest":
                    HostPaused = true;
                    if (State == CoachPlaybackState.Play) State = CoachPlaybackState.Paused;
                    break;
                case "resumeRest":
                    // 恢复休息绝不擅自恢复示范，需用户确认就位。
                    HostPaused = false;
                    break;
                case "pauseClip":
                case "hide":
                    if (State == CoachPlaybackState.Play) State = CoachPlaybackState.Paused;
                    break;
                case "resumeClip":
                    ResumeClipNow();
                    break;
                case "show":
                    // 恢复可见后不自动续播，也不补播错过的动作。
                    break;
                case "exit":
                case "stop":
                case "skip":
                    State = CoachPlaybackState.Plain;
                    break;
                case "adjust":
                    RemainingMs = Math.Max(0L, RemainingMs + deltaMs);
                    if (RemainingMs <= 0)
                    {
                        RemainingMs = 0;
                        State = CoachPlaybackState.Expired;
                        AlarmCount++;
                    }
                    else if (RemainingMs < RequiredMs)
                    {
                        // 缩短休息导致余量不足时停止示范，绝不加速动画追赶倒计时。
                        State = CoachPlaybackState.Plain;
                    }
                    break;
                case "tick":
                default:
                    break;
            }
        }

        // 供实时宿主按实际时钟快照同步（绝对时间戳由 TimerEngine 决定，避免任何漂移）。
        public void SyncFromHost(long remainingMs, bool hostPaused, bool expired, long elapsedPlayMs = 0)
        {
            if (State == CoachPlaybackState.Expired) return;
            RemainingMs = Math.Max(0L, remainingMs);
            if (expired || RemainingMs <= 0)
            {
                RemainingMs = 0;
                State = CoachPlaybackState.Expired;
                AlarmCount++;
                return;
            }
            if (hostPaused && !HostPaused)
            {
                HostPaused = true;
                if (State == CoachPlaybackState.Play) State = CoachPlaybackState.Paused;
            }
            else if (!hostPaused && HostPaused)
            {
                HostPaused = false;
            }
            if (State == CoachPlaybackState.Play && !HostPaused && elapsedPlayMs > 0)
            {
                AdvanceClip(elapsedPlayMs);
                if (PlayheadMs >= ClipDurationMs) State = CoachPlaybackState.Plain;
            }
            if (State == CoachPlaybackState.Play && RemainingMs < RequiredMs)
                State = CoachPlaybackState.Plain;
        }

        public bool TryStartNow()
        {
            if (State == CoachPlaybackState.Expired || HostPaused || RemainingMs < RequiredTime(0, 0, SpeedPercent)) return false;
            State = CoachPlaybackState.Play;
            PlayheadMs = 0;
            subMs = 0;
            return true;
        }

        public void PauseClipNow()
        {
            if (State == CoachPlaybackState.Play) State = CoachPlaybackState.Paused;
        }

        public bool ResumeClipNow()
        {
            if (State == CoachPlaybackState.Paused && !HostPaused && RemainingMs >= RequiredMs)
            {
                State = CoachPlaybackState.Play;
                return true;
            }
            return false;
        }

        public void StopClipNow()
        {
            if (State != CoachPlaybackState.Expired) State = CoachPlaybackState.Plain;
        }

        internal void RestoreProtectedPlay(long extendedRemainingMs, long elapsedPlayMs)
        {
            if (State == CoachPlaybackState.Expired || HostPaused) return;
            if (State == CoachPlaybackState.Plain && PlayheadMs < ClipDurationMs)
                State = CoachPlaybackState.Play;
            SyncFromHost(extendedRemainingMs, false, false, elapsedPlayMs);
        }
    }

    // 休息跟练宿主控制器：单一休息画面所有者、内容审核门禁、轻量教练启动握手与数值时钟扩展。
    public sealed class CoachHost
    {
        public const int MaxCommandLength = 240;
        internal const int ReadySeconds=4,GapSeconds=12,TailSeconds=7;
        internal string CoursePick="";
        public bool Independent, IndependentStarted;
        internal bool Preparing {get{return armedFor!=null;}}
        internal string CueClip {get{return ActiveClipId??armedFor;}}
        internal int CurrentPlayId {get;private set;}
        internal bool Fenced { get; private set; }
        internal int LastCommand {get;private set;}
        internal long SpentMs {get;private set;}
        internal int BudgetSeconds {get;private set;}
        internal int PreviewPercent {get;private set;}
        readonly Dictionary<string,int> rates=new Dictionary<string,int>(StringComparer.Ordinal);
        internal int PracticePct(string id)
        {
            return PracticePct(id,SpeedPercent);
        }
        int PracticePct(string id,int preferred)
        {
            int rate;
            return id!=null&&rates.TryGetValue(id,out rate)?rate:preferred;
        }
        int courseRun,stepId;
        // SpentMs 还包括准备、换项与间歇，只能用于预算。以下字段限定到本次任务的实际示范。
        long coursePlayedMs;
        bool courseSkipped, reportRetried;
        internal Func<bool> CanRetryPractice=null;
        void ResetReport()
        {
            coursePlayedMs=0;courseSkipped=reportRetried=ReadyForReport=false;reportStatus="";
        }
        void CountPlayback(long ms)
        {
            if(ms<=0)return;
            SpentMs+=ms;
            coursePlayedMs+=ms;
            if(ActivityElapsed!=null)ActivityElapsed(ms);
        }
        // 自定义课在本次运行内展开，不把播放令牌、安全声明或器材状态存入模板。
        int seriesGap;
        long intervalMs;
        string previousDemo;
        bool intervalPaused, consecutive, wasSkipped, linkSimple, linkBand, largeCaptions;
        int finishPlay;
        string reportStatus="";
        internal Func<int,bool> ExtendBreak;
        internal Func<string,int?,bool> SubmitPractice;
        internal bool ReadyForReport;
        internal int EyeReserveMs;
        internal bool InCourseGap {get{return betweenSteps&&seriesGap>0;}}
        internal long GapLeft {get{return intervalMs;}}
        internal string GapPreview
        {
            get{
                if(!InCourseGap||held||intervalPaused||Clock.HostPaused||later.Length==0||wasSkipped||
                    RequiredAfterInterval()+intervalMs>Limit(Clock.RemainingMs,BudgetSeconds))return null;
                string id=later[0];
                if(id=="baduanjin-full")id="baduanjin";
                else if(id.StartsWith("standing-pole-",StringComparison.Ordinal))id="standing-pole";
                return "coach-next-"+id;
            }
        }
        long preparingMs;
        string armedFor;
        bool held;
        internal void SetHeld(bool active)
        {
            held=active;
            if(active){Clock.PauseClipNow();armedFor=null;preparingMs=0;consecutive=false;}
        }
        string[] later=new string[0];
        bool betweenSteps;
        // 宿主发放令牌。start 绑定上一次宿主快照，并在接受时取得全新编号。
        // 每条语音、暂停、完成、加练都核对令牌与递增序号；重开页面也会换令牌。
        void NewGeneration()
        {
            CurrentPlayId=CurrentPlayId==Int32.MaxValue?1:CurrentPlayId+1;
            LastCommand=0;
        }
        bool CheckEnvelope(ref string message,bool optionalSpeech)
        {
            if(!Fenced)return true;
            if(!AcceptMessageLength(message))return false;
            string[] p=message.Split('|');
            if(p.Length<2||p[0]!="coach")return false;
            string op=p[1];
            if(op=="bandbook")return true;
            int token,sequence;
            if(p.Length<5||!TryParseInt(p[p.Length-2],1,Int32.MaxValue,out token)||token!=CurrentPlayId||
               !TryParseInt(p[p.Length-1],1,Int32.MaxValue,out sequence)||sequence<=LastCommand)return false;
            if(op!="pref"){
                int rest;
                if(!TryParseInt(p[2],1,Int32.MaxValue,out rest)||rest!=RestSession)return false;
            }
            if(optionalSpeech && op!="say" && op!="guide" && op!="warm")return true;
            LastCommand=sequence;
            message=String.Join("|",p,0,p.Length-2);
            return true;
        }
        internal bool ValidateSpeech(ref string message){return CheckEnvelope(ref message,true);}
        static bool Budget(string raw,out int value)
        {
            return TryParseInt(raw,0,3600,out value)&&(value==0||value==45||value==60||value==180||value==300||value==600||value==900||value==1500);
        }
        long Limit(long rem,int budget)
        {
            rem=Math.Max(0L,rem-EyeReserveMs);
            return budget==0?rem:Math.Max(0L,Math.Min(rem,budget*1000L-SpentMs));
        }
        internal long GapAndTail(int speed)
        {
            long total=TailSeconds*1000L;
            string prev=ActiveClipId;
            foreach(string id in later){
                var item=FindClip(id);if(item==null)return Int32.MaxValue;
                total+=(seriesGap>0&&id==prev?seriesGap:GapSeconds)*1000L+((item.DemoMs(PracticePct(id,speed))+999)/1000)*1000L;
                prev=id;
            }
            return total;
        }
        static bool ValidGap(int gap){return gap==5||gap==10||gap==15||gap==20||gap==30||gap==45||gap==60;}
        static bool SplitSequence(string raw,out int gap,out string[] tail)
        {
            gap=0;tail=new string[0];
            string[] fields=raw.Split(':');
            if(fields.Length!=2||!TryParseInt(fields[0],5,60,out gap)||!ValidGap(gap))return false;
            if(fields[1].Length==0)return true;
            var expanded=new List<string>();
            var groups=fields[1].Split(',');
            if(groups.Length>6)return false;
            foreach(var g in groups){
                string[] parts=g.Split('*');int repeats;
                if(parts.Length!=2||!TryParseInt(parts[0],1,3,out repeats)||!IsValidClipId(parts[1]))return false;
                for(int i=0;i<repeats;i++)expanded.Add(parts[1]);
            }
            if(expanded.Count>17)return false;
            tail=expanded.ToArray();return true;
        }
        static bool SimpleClip(CoachClipSpec c){
            return c!=null && (c.Category=="seated"||c.Category=="standing")&&!c.FloorExercise&&!c.RequiresEquipment;
        }
        bool CanFlow(CoachClipSpec to)
        {
            var from=FindClip(previousDemo);
            if(!consecutive||wasSkipped||from==null||to==null||
               !confirmed.Contains(from.ClipId)||!confirmed.Contains(to.ClipId))return false;
            if(linkSimple&&SimpleClip(from)&&SimpleClip(to)&&from.Category==to.Category)return true;
            if(!linkBand||from.ClipId!=to.ClipId||from.Category!="band")return false;
            switch(from.ClipId){
                case "band-curl":case "band-front-raise":case "band-lateral-raise":
                case "band-seated-open":case "band-chest-press":case "band-triceps":return true;
                default:return false;
            }
        }

        // 每个正在播放的片段最多自动补足一次末段。未开始的下一组须走显式批准。
        internal bool ProtectFinish(long remaining,long frameLeft)
        {
            bool recoverablePlain=Clock.State==CoachPlaybackState.Plain&&Clock.PlayheadMs<Clock.ClipDurationMs&&Clock.RequiredMs<=8000;
            if(!TrainingEnabled||!Fenced||Independent||ActiveSurface!=BreakSurface.Coach||ActiveClipId==null||
               Clock.HostPaused||held||(Clock.State!=CoachPlaybackState.Play&&!recoverablePlain)||
               remaining<=0||finishPlay==CurrentPlayId||ExtendBreak==null)return false;
            long elapsed=Clock.RemainingMs-remaining;
            if(elapsed<0||elapsed>2200)return false;
            long predicted=Math.Max(0,Clock.RequiredMs-elapsed);
            long left=Math.Max(predicted,frameLeft);
            if(left<=0||left>8000||remaining>left+350||remaining>8300||
               frameLeft>0&&Math.Abs(predicted-frameLeft)>8000)return false;
            int extra=(int)(left+900-remaining);
            if(extra<=0||extra>9000||!ExtendBreak(extra))return false;
            finishPlay=CurrentPlayId;
            Clock.RestoreProtectedPlay(remaining+extra,elapsed);
            if(elapsed>0&&Clock.State==CoachPlaybackState.Play){
                CountPlayback(elapsed);
            }
            return true;
        }

        long RequiredAfterInterval()
        {
            if(!betweenSteps||seriesGap==0||later.Length==0)return 0;
            long need=TailSeconds*1000L;
            for(int i=0;i<later.Length;i++){
                var row=FindClip(later[i]);if(row==null)return Int32.MaxValue;
                if(i>0)need+=(later[i]==later[i-1]?seriesGap:GapSeconds)*1000L;
                need+=((row.DemoMs(PracticePct(row.ClipId))+999)/1000)*1000L;
            }
            return need;
        }

        // 不接受网页指定的加时量。按最新余时核算，重复点击只处理同一令牌的有效请求。
        string ChangeGap(string action,long rem)
        {
            if(intervalPaused||Clock.HostPaused||held||!betweenSteps||seriesGap==0||!TrainingEnabled||
                !Fenced||ActiveSurface!=BreakSurface.Coach||rem<=0)return "当前无法调整间歇。";
            if(action=="skip"){
                if(intervalMs>0)intervalMs=0;
                return "";
            }
            if(action=="plus"&&intervalMs<=105000){
                long nextGap=intervalMs+15000;
                long cost=RequiredAfterInterval()+nextGap;
                if(cost>Limit(Int64.MaxValue,BudgetSeconds))return "活动上限不足，无法再多休 15 秒。";
                if((Independent||ExtendBreak==null)&&cost>Limit(rem,BudgetSeconds))return "剩余时间不足，无法再多休 15 秒。";
                intervalMs=nextGap;return "";
            }
            if(action=="extend"&&!Independent&&ExtendBreak!=null){
                long cost=RequiredAfterInterval()+intervalMs;
                if(cost>Limit(Int64.MaxValue,BudgetSeconds))return "活动上限不足，请调整剩余动作。";
                long need=cost+EyeReserveMs-rem;
                // 用户确认后预留消息往返的短暂余量，防止刚补足就又因毫秒差而拒绝。
                if(need<=0)return "";
                if(need<=3600000&&ExtendBreak((int)need+1000)){
                    Clock.SyncFromHost(rem+need+1000,false,false);
                    return "";
                }
            }
            return "无法继续调整，请核对剩余时间。";
        }
        internal Action<string[],int> ActivityStarted {get;set;}
        internal Action<long> ActivityElapsed {get;set;}
        internal Action<bool,bool> ActivityStep {get;set;}
        internal Action ActivityInterrupted {get;set;}
        internal Action ActivityDetails {get;set;}
        internal object PlannedCourse {get;set;}
        internal bool ActivityEnabled {get;set;}
        internal bool SetActivityBudget(int seconds)
        {
            int valid;
            if(ActiveClipId!=null || betweenSteps || Preparing || !Budget(seconds.ToString(CultureInfo.InvariantCulture),out valid))return false;
            BudgetSeconds=valid;
            return true;
        }

        string BeginCourse(string[] parts,CoachClipSpec spec,long rem,bool permitted)
        {
            if(ActiveClipId!=null)return "请先结束当前示范。";
            if(Avoided(spec))return "这项动作与避让偏好冲突，请先换一项。";
            int budget=0;
            bool next=false;
            int gap=0;bool series=parts[1]=="series",auto=false;
            string[] rest=new string[0];
            if(parts.Length==8){
                if(!Budget(parts[5],out budget)||(parts[6]!="0"&&parts[6]!="1"&&!(series&&(parts[6]=="2"||parts[6]=="3"||
                    TrainingEnabled&&(parts[6]=="4"||parts[6]=="5")))))return "请重新选择时间。";
                // 入口提交的上限只供比对，不得暗中取消活动额度。仅显式选时可改上限。
                if(budget!=BudgetSeconds)return "活动上限有变化，请重新核对。";
                next=parts[6]=="1"||parts[6]=="2";auto=parts[6]=="2";
                if(series){
                    if(!Fenced||!SplitSequence(parts[7],out gap,out rest))return "请重新核对课程与间歇。";
                }else{
                    if(parts[7].Length>0)rest=parts[7].Split(',');
                    if(rest.Length>2||rest.Contains(spec.ClipId)||rest.Distinct().Count()!=rest.Length)return "组合已变化，请重新排一组。";
                }
                if(next&&(!betweenSteps||later.Length==0||later[0]!=spec.ClipId))return "组合已变化，请重新选择。";
                if(next&&(gap!=seriesGap||!later.Skip(1).SequenceEqual(rest)))return "剩余动作已变化，请重新编排。";
                if(next&&series&&(intervalMs>0||intervalPaused||auto&&!CanFlow(spec)))return "请等间歇结束，确认就位后手动开始。";
            }
            long setup=next?0:Math.Max(0L,ReadySeconds*1000L-(armedFor==spec.ClipId?preparingMs:0L));
            long need=setup+TailSeconds*1000L+((spec.DemoMs(PracticePct(spec.ClipId))+999)/1000)*1000L;
            var prev=spec.ClipId;
            foreach(string id in rest){
                var row=FindClip(id);
                int rate=PracticePct(id);
                if(row==null||Avoided(row)||!row.IsAllowed(permitted,Int64.MaxValue,rate))return "组合中的动作暂不可用。";
                need+=(gap>0&&prev==id?gap:GapSeconds)*1000L+((row.DemoMs(rate)+999)/1000)*1000L;
                prev=id;
            }
            if(need>Limit(rem,budget))return "剩余休息或本次活动额度不足，已保留休息。";
            Clock.SetDemo(spec,PracticePct(spec.ClipId));
            if(!Clock.TryStartNow())return "当前无法开始，请先核对休息计时。";
            if(!next){
                courseRun++;stepId=0;ResetReport();
                linkBand=series&&(parts[6]=="4"||parts[6]=="5");
                linkSimple=series&&(parts[6]=="3"||parts[6]=="5");
            }
            // “立即继续”只结束间歇。开始本组前重新核对上组、装备和首次确认。
            consecutive=series&&confirmed.Contains(spec.ClipId)&&(next?CanFlow(spec):linkSimple||linkBand);
            stepId++;
            later=rest;betweenSteps=false;BudgetSeconds=budget;SpentMs+=setup;
            seriesGap=gap;intervalMs=0;intervalPaused=false;wasSkipped=false;
            preparingMs=0;armedFor=null;
            ActiveClipId=spec.ClipId;NewGeneration();
            if(!next&&ActivityStarted!=null)ActivityStarted(new[]{spec.ClipId}.Concat(rest).ToArray(),gap);
            return "";
        }
        internal void EndDemo(bool allowNext)
        {
            if(allowNext&&wasSkipped)courseSkipped=true;
            if(allowNext&&ActiveClipId!=null&&ActivityStep!=null)ActivityStep(wasSkipped,later.Length==0);
            if(!allowNext&&ActivityInterrupted!=null)ActivityInterrupted();
            betweenSteps=allowNext&&later.Length>0;
            previousDemo=ActiveClipId;
            intervalPaused=false;
            intervalMs=betweenSteps&&seriesGap>0?(later[0]==previousDemo?seriesGap:GapSeconds)*1000L:0;
            if(!betweenSteps){later=new string[0];seriesGap=0;consecutive=false;}
            ActiveClipId=null;armedFor=null;preparingMs=0;
            Clock.StopClipNow();
        }
        // 调整动作条件或确认文案时同步提升版本，旧确认不会自动沿用。
        public const int SafetyVersion = 1;
        internal const string LocalFileName = "coach-local.protected";
        const int DefaultSpeed = 160;

        // InPrivate 窗口关闭后会清除网页存储。设备偏好与动作确认分别保存，均不进入 SavedState。
        internal static bool AcceptMessageLength(string value)
        {
            return !String.IsNullOrEmpty(value) && (value.Length <= MaxCommandLength ||
                (value.Length<=384 && value.StartsWith("coach|series|",StringComparison.Ordinal)) ||
                (value.Length <= 16384 && value.StartsWith("coach|prefs|", StringComparison.Ordinal)));
        }
        [DataContract]
        sealed class RecentDemo
        {
            [DataMember] public string id { get; set; }
            [DataMember] public long at { get; set; }
            [DataMember] public string state { get; set; }
        }
        [DataContract]
        sealed class DemoFeedback
        {
            [DataMember] public string id { get; set; }
            [DataMember] public long at { get; set; }
            [DataMember] public string rating { get; set; }
            [DataMember] public bool practiced { get; set; }
        }
        [DataContract]
        sealed class CourseRow{
            [DataMember]public string id { get;set; }
            [DataMember]public int n { get;set; }
        }
        [DataContract]
        sealed class SavedCourse{
            [DataMember]public int v { get;set; }
            [DataMember]public string name { get;set; }
            [DataMember]public int rest { get;set; }
            [DataMember]public CourseRow[] steps { get;set; }
        }
        [DataContract]
        sealed class Catalog
        {
            [DataMember] public bool partFirst { get; set; }
            [DataMember] public bool legacy { get; set; }
            [DataMember] public bool track { get; set; }
            [DataMember] public string[] favorites { get; set; }
            [DataMember] public string[][] templates { get; set; }
            [DataMember(EmitDefaultValue=false)] public SavedCourse[] courses {get;set;}
            [DataMember] public RecentDemo[] recent { get; set; }
            [DataMember(EmitDefaultValue=false)] public bool feedbackEnabled { get; set; }
            [DataMember(EmitDefaultValue=false)] public string[] avoid { get; set; }
            [DataMember(EmitDefaultValue=false)] public string quietDay {get;set;}
            [DataMember(EmitDefaultValue=false)] public string[] quietMoves {get;set;}
            [DataMember(EmitDefaultValue=false)] public string[] passes {get;set;}
            [DataMember(EmitDefaultValue=false)] public DemoFeedback[] feedback { get; set; }
        }
        Catalog catalog;
        bool catalogSaved = true, tempoUpgraded;
        string catalogPath, renderPath;
        public string RenderPolicy { get; private set; }
        string steadyPath;
        public bool SteadyFlight { get; private set; }
        internal bool SaveSteadyFlight(bool enabled)
        {
            SteadyFlight=enabled;
            return WritePreference(steadyPath,enabled?"1":"0");
        }
        static bool PolicyIsValid(string value)
        {
            return value == "balanced" || value == "quality" || value == "fixed";
        }
        static bool WritePreference(string path, string text)
        {
            if (String.IsNullOrEmpty(path)) return false;
            try { LocalFiles.SaveSecret(path, text); return true; }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            catch (CryptographicException) { }
            catch (ArgumentException) { }
            return false;
        }
        static string ReadPreference(string path)
        {
            try
            {
                var file = new FileInfo(path);
                if (file.Exists && file.Length <= 32768) return LocalFiles.ReadSecret(path);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            catch (CryptographicException) { }
            catch (ArgumentException) { }
            return null;
        }
        internal bool RememberRenderPolicy(string value)
        {
            if (!PolicyIsValid(value)) return false;
            RenderPolicy = value;
            return WritePreference(renderPath, value);
        }
        static Catalog ReadCatalog(string json)
        {
            if (String.IsNullOrEmpty(json) || json.Length > 13312) return null;
            try
            {
                var c = LocalFiles.Parse<Catalog>(json);
                if (c == null || c.favorites == null || c.templates == null || c.recent == null ||
                    c.favorites.Length > 40 || c.templates.Length > 8 || c.recent.Length > 12 ||
                    c.favorites.Any(id => !IsValidClipId(id)) ||
                    c.templates.Any(t => t == null || t.Length == 0 || t.Length > 3 ||
                        t.Distinct().Count() != t.Length || t.Any(id => !IsValidClipId(id))) ||
                    c.recent.Any(r => r == null || !IsValidClipId(r.id) || r.at <= 0 || r.at > 8640000000000000 ||
                        (r.state != "played" && r.state != "skipped"))) return null;
                if (!c.track) c.recent = new RecentDemo[0];
                if(c.quietDay!=DateTime.Today.ToString("yyyy-MM-dd",CultureInfo.InvariantCulture)){
                    c.quietDay=null;c.quietMoves=null;c.passes=null;
                }
                if(c.quietMoves!=null&&(c.quietMoves.Length>48||c.quietMoves.Any(s=>!IsValidClipId(s))))return null;
                if(c.avoid!=null&&(c.avoid.Length>4||c.avoid.Any(s=>s!="knee"&&s!="wrist"&&s!="back"&&s!="quiet")))return null;
                if(c.avoid!=null)c.avoid=c.avoid.Distinct().ToArray();
                if(c.passes!=null&&(c.passes.Length>12||c.passes.Any(s=>!IsValidClipId(s))))return null;
                if(c.courses!=null&&(c.courses.Length>8||c.courses.Any(course=>course==null||course.v!=1||
                    String.IsNullOrWhiteSpace(course.name)||course.name.Length>24||course.name.Any(ch=>Char.IsControl(ch)||ch=='<'||ch=='>')||
                    !ValidGap(course.rest)||course.steps==null||course.steps.Length<1||course.steps.Length>6||
                    course.steps.Any(s=>s==null||s.n<1||s.n>3||!IsValidClipId(s.id)))))return null;
                if (!c.feedbackEnabled) c.feedback = null;
                else if(c.feedback == null)c.feedback=new DemoFeedback[0];
                else if(c.feedback.Length>12 || c.feedback.Any(r=>r==null || !IsValidClipId(r.id) ||
                    r.at<=0 || r.at>8640000000000000L ||
                    !(r.rating=="fit"||r.rating=="rushed"||r.rating=="change"||r.rating=="none"&&r.practiced)))return null;
                c.favorites = c.favorites.Distinct().ToArray();
                return c;
            }
            catch (SerializationException) { }
            catch (ArgumentException) { }
            catch (FormatException) { }
            catch (OverflowException) { }
            catch (System.Xml.XmlException) { }
            return null;
        }

        [DataContract]
        sealed class LocalChoices
        {
            [DataMember] public int Format;
            [DataMember] public int Speed;
            [DataMember(EmitDefaultValue=false)] public int Preview;
            [DataMember(EmitDefaultValue=false)] public Dictionary<string,int> Practice;
            [DataMember] public int TempoRevision;
            [DataMember] public int Safety;
            [DataMember(EmitDefaultValue=false)] public int MotionVersion;
            [DataMember(EmitDefaultValue=false)] public bool LargeCaptions;
            [DataMember] public string[] Confirmed;
        }

        // 独立于 SavedState，避免偏好同步、迁移备份或导出时带走其他人的安全确认。
        readonly HashSet<string> confirmed = new HashSet<string>(StringComparer.Ordinal);
        string localPath;
        bool localSaved = true;
        public int SpeedPercent { get; private set; }
        public bool SpeechEnglish { get; set; }
        public bool EncourageOn { get; set; }
        public bool GuideTechnique { get; set; }
        public bool SkipForms { get; set; }
        public bool GuideCounts { get; set; }
        public bool GuideNext { get; set; }
        // 仅含程序内置口令的实测毫秒数，不传音色、音频或用户配置。
        internal Dictionary<string,int> CueTimings { get; set; }
        internal int CueOffsetMs { get; set; }
        internal int CueDensity { get; set; }
        internal string SessionVoice { get; private set; }

        public void LoadLocalPreferences(string profileDirectory)
        {
            catalogPath = Path.Combine(profileDirectory, "coach-library.protected");
            renderPath = Path.Combine(profileDirectory, "walk-render.protected");
            steadyPath = Path.Combine(profileDirectory, "walk-steady.protected");
            SteadyFlight = ReadPreference(steadyPath)=="1";
            string policy = ReadPreference(renderPath);
            RenderPolicy = PolicyIsValid(policy) ? policy : "balanced";
            catalog = ReadCatalog(ReadPreference(catalogPath));
            catalogSaved = catalog != null || !File.Exists(catalogPath);
            tempoUpgraded = false;
            SpeedPercent=PreviewPercent=DefaultSpeed;
            rates.Clear();
            largeCaptions=false;
            confirmed.Clear();
            localSaved = true;
            localPath = Path.Combine(profileDirectory, LocalFileName);
            if (!File.Exists(localPath)) return;
            try
            {
                var data = LocalFiles.Parse<LocalChoices>(LocalFiles.ReadSecret(localPath));
                if (data == null || data.Format != 1)
                {
                    localSaved = false;
                    if (data != null && data.Format > 1) localPath = null; // 不覆盖新版文件
                    return;
                }
                tempoUpgraded = data.TempoRevision == 0 && (data.Speed == 115 || data.Speed == 130);
                largeCaptions=data.LargeCaptions;
                if (!tempoUpgraded && CoachClockModel.IsValidSpeed(data.Speed)) SpeedPercent = data.Speed;
                PreviewPercent=CoachClockModel.IsValidSpeed(data.Preview)?data.Preview:SpeedPercent;
                if(data.Practice!=null&&data.Practice.Count<=clips.Count)
                    foreach(var row in data.Practice){
                        var spec=FindClip(row.Key);
                        if(spec!=null&&CoachClockModel.IsValidSpeed(row.Value)&&spec.EffectivePercent(row.Value)==row.Value)
                            rates[row.Key]=row.Value;
                    }
                if (data.Safety != SafetyVersion || data.Confirmed == null) return;
                foreach (var id in data.Confirmed){
                    if(!IsValidClipId(id)||FindClip(id)==null)continue;
                    // 旧器材交互、步法和功法已更新，仅这些演示需重新确认一次。保留本人调过的速度。
                    if(data.MotionVersion!=177 && (id.StartsWith("band-",StringComparison.Ordinal)||
                        id.StartsWith("ring-",StringComparison.Ordinal)||id.StartsWith("standing-pole",StringComparison.Ordinal)||
                        id=="tai-chi-24"||id=="baduanjin"||id=="baduanjin-full"))continue;
                    confirmed.Add(id);
                }
            }
            catch (IOException) { localSaved = false; }
            catch (UnauthorizedAccessException) { localSaved = false; }
            catch (CryptographicException) { localSaved = false; }
            catch (SerializationException) { localSaved = false; }
            catch (ArgumentException) { localSaved = false; }
        }

        string[] ConfirmedClipIds()
        {
            return confirmed.OrderBy(id => id, StringComparer.Ordinal).ToArray();
        }

        internal int KnownDemos { get { return confirmed.Count; } }
        internal int StarredDemos { get { return catalog == null ? 0 : catalog.favorites.Length; } }
        internal int SavedRoutines { get { return catalog == null ? 0 : catalog.templates.Length+(catalog.courses==null?0:catalog.courses.Length); } }
        internal bool ClearTrainingChoice(bool safetyOnly)
        {
            // 只允许从离开跟练后的本机管理页操作，避免旧页面再把已清理的内容保存回来。
            if (ActiveSurface == BreakSurface.Coach) return false;
            if (safetyOnly)
            {
                if (!localSaved || localPath==null) return false;
                var old=ConfirmedClipIds();
                confirmed.Clear();
                SaveLocalPreferences();
                if(localSaved)return true;
                foreach(var id in old)confirmed.Add(id);
                localSaved=File.Exists(localPath);
                return false;
            }
            if(catalog==null)return catalogSaved;
            if(!catalogSaved||catalogPath==null)return false;
            var clean=LocalFiles.Parse<Catalog>(LocalFiles.Json(catalog));
            clean.favorites=new string[0];
            clean.templates=new string[0][];
            clean.courses=null;
            if(!WritePreference(catalogPath,LocalFiles.Json(clean)))return false;
            catalog=clean;
            return true;
        }

        void SaveLocalPreferences()
        {
            localSaved = false;
            if (localPath == null) return;
            try
            {
                LocalFiles.SaveSecret(localPath, LocalFiles.Json(new LocalChoices {
                    Format = 1, TempoRevision = 1, MotionVersion=177, LargeCaptions=largeCaptions, Speed = SpeedPercent, Preview = PreviewPercent, Practice=rates.Count==0?null:rates, Safety = SafetyVersion, Confirmed = ConfirmedClipIds()
                }));
                tempoUpgraded = false;
                localSaved = true;
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
            catch (CryptographicException) { }
            catch (SerializationException) { }
        }

        public BreakSurface ActiveSurface { get; set; }
        public int RestSession { get; private set; }
        public int ClockSeq { get; private set; }
        public bool CoachExitedThisBreak { get; private set; }
        public string ActiveClipId { get; private set; }
        public bool SpeechAvailable { get; set; }
        public CoachClockModel Clock { get; private set; }

        readonly List<CoachClipSpec> clips = new List<CoachClipSpec>();

        public IList<CoachClipSpec> Clips { get { return clips.AsReadOnly(); } }
        // 仅此安装生效。独立于可迁移的状态、云偏好、审核记录及分享包。
        public bool TrainingEnabled { get; private set; }
        internal const string LabReceipt="community-labs.dpapi";
        const string ConsentVersion="Community-Training-2";
        internal void ReadTrainingConsent(string directory)
        {
            TrainingEnabled=false;
            string path=Path.Combine(directory,LabReceipt);
            try { if(File.Exists(path))TrainingEnabled=LocalFiles.ReadSecret(path)==ConsentVersion; }
            catch(Exception e){if(!(e is System.Security.Cryptography.CryptographicException)&&!ReviewLog.IsFileError(e))throw;}
        }
        internal static void SetTrainingConsent(string directory,bool enabled)
        {
            var path=Path.Combine(directory,LabReceipt);
            if(enabled)LocalFiles.SaveSecret(path,ConsentVersion);
            else LocalFiles.ForgetSecret(path);
        }

        // Community workouts are enabled only by explicit local consent.
        public CoachHost()
        {
            SpeedPercent=PreviewPercent=DefaultSpeed;
            TrainingEnabled = false;
            ActiveSurface = BreakSurface.Plain;
            Clock = new CoachClockModel();
            CoachCatalog.Populate(clips);
        }

        public void RegisterOrUpdateClip(CoachClipSpec spec)
        {
            if (spec == null || !IsValidClipId(spec.ClipId))
                throw new ArgumentException("无效的片段标识。");
            int idx = clips.FindIndex(c => String.Equals(c.ClipId, spec.ClipId, StringComparison.Ordinal));
            if (idx >= 0) clips[idx] = spec;
            else clips.Add(spec);
        }

        public CoachClipSpec FindClip(string clipId)
        {
            if (String.IsNullOrEmpty(clipId)) return null;
            for (int i = 0; i < clips.Count; i++)
                if (String.Equals(clips[i].ClipId, clipId, StringComparison.Ordinal)) return clips[i];
            return null;
        }

        bool Avoided(CoachClipSpec spec)
        {
            return catalog!=null && catalog.avoid!=null && spec.Avoid!=null && spec.Avoid.Any(a=>catalog.avoid.Contains(a));
        }
        public string[] AllowedClipIds(SavedState settings, long remainingMs)
        {
            return EligibleClipIds(settings,remainingMs,true);
        }
        string[] EligibleClipIds(SavedState settings, long remainingMs,bool respectAvoidance)
        {
            bool preview = TrainingEnabled;
            if (!Enabled(settings)) return new string[0];
            return clips.Where(c => (!respectAvoidance||!Avoided(c)) &&
                c.IsAllowed(TrainingEnabled || preview, remainingMs, PracticePct(c.ClipId))).Select(c => c.ClipId).ToArray();
        }

        static bool Enabled(SavedState settings)
        {
            return settings == null || settings.ProjectBook == null || settings.ProjectBook.Flags == null ||
                settings.ProjectBook.Flags.CoachEnabled;
        }

        int EffectivePct
        {
            get { return ActiveClipId == null ? SpeedPercent : Clock.SpeedPercent; }
        }

        public int BeginRestSession(long durationMs)
        {
            RestSession++;
            Independent=IndependentStarted=false;
            CoursePick="";
            PlannedCourse=null;
            SpentMs=0;BudgetSeconds=0;courseRun=stepId=0;held=false;
            ResetReport();finishPlay=0;EyeReserveMs=0;
            EndDemo(false);NewGeneration();
            SessionVoice="settings";
            CoachExitedThisBreak = false;
            ActiveClipId = null;
            Clock.Reset(RestSession, durationMs, 0);
            return RestSession;
        }

        public void EndRestSession()
        {
            Independent=IndependentStarted=false;
            EndDemo(false);NewGeneration();
            ActiveSurface = BreakSurface.Plain;
            ActiveClipId = null;
            CoachExitedThisBreak = false;
        }

        public void MarkCoachExitedToPlain()
        {
            held=false;
            EndDemo(false);
            ActiveSurface = BreakSurface.Plain;
            ActiveClipId = null;
            CoachExitedThisBreak = true;
            Clock.StopClipNow();
        }

        public BreakSurface DecideBreakStartSurface(SavedState settings, bool manualCoach, bool manualWalk)
        {
            if (manualCoach && Enabled(settings))
            {
                ActiveSurface = BreakSurface.Coach;
                return ActiveSurface;
            }
            if (manualWalk)
            {
                ActiveSurface = BreakSurface.Walk;
                return ActiveSurface;
            }
            if (!CoachExitedThisBreak && settings != null && settings.BreakWalkMode > 0)
            {
                ActiveSurface = BreakSurface.Walk;
                return ActiveSurface;
            }
            ActiveSurface = BreakSurface.Plain;
            return ActiveSurface;
        }

        public static string SurfaceName(BreakSurface surface)
        {
            switch (surface)
            {
                case BreakSurface.Walk: return "walk";
                case BreakSurface.Coach: return "coach";
                default: return "plain";
            }
        }

        public static bool IsValidClipId(string clipId)
        {
            if (String.IsNullOrEmpty(clipId) || clipId.Length > 32) return false;
            for (int i = 0; i < clipId.Length; i++)
            {
                char ch = clipId[i];
                bool ok = (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch == '-';
                if (!ok) return false;
            }
            return true;
        }

        // 轻量教练启动消息：绝不包含 atlas、树木、笔记、项目或三行日志！
        public object BuildCoachBootMessage(SavedState settings, long remainingMs, long durationMs, bool paused)
        {
            var flags = settings != null && settings.ProjectBook != null && settings.ProjectBook.Flags != null
                ? settings.ProjectBook.Flags : new ProjectFeatureFlags();
            string travelerStyle = null;
            if (settings != null) WalkCatalogue.TryParseTravelerStyle(settings.TravelerStyle, out travelerStyle);
            long rem = Math.Max(0L, remainingMs);
            long dur = Math.Max(0L, durationMs);
            int seq = ++ClockSeq;
            EndDemo(false);NewGeneration();Fenced=true;
            Clock.SyncFromHost(rem,paused,rem==0);

            return new
            {
                kind = "coach-boot",
                schema = 1,
                lastFocusMinutes = !Independent && settings != null && settings.Timer != null && settings.Timer.LastFocusMs > 0 ? (int)Math.Floor(settings.Timer.LastFocusMs / 60000.0) : 0,
                sedentaryRounds = !Independent && settings != null ? settings.ActiveFocusCycleCount(DateTime.UtcNow,TimeZoneInfo.Local) : 0,
                coursePick = CoursePick,playFence=true,cuePrefetch=true,courseFormat=1,standalone=Independent,waiting=Independent&&!IndependentStarted,
                plannedCourse=PlannedCourse, activityEnabled=ActivityEnabled,
                smartRest=TrainingEnabled,largeCaptions=largeCaptions,eyeReservedMs=EyeReserveMs,
                playId=CurrentPlayId,courseRunId=courseRun,stepId=stepId,
                previewPct=PreviewPercent,rates=new Dictionary<string,int>(rates),budgetSeconds=BudgetSeconds,spentMs=SpentMs,
                surface = "coach",
                restSession = RestSession,
                clockSeq = seq,
                remainingMs = rem,
                durationMs = dur,
                paused = paused,
                soft = settings != null && settings.ReduceMotion,
                quality = settings != null ? settings.WalkQuality : 0,
                look = new
                {
                    hair = settings != null ? settings.Hair : 0,
                    skin = settings != null ? settings.Skin : 0,
                    outfit = settings != null ? settings.Outfit : 0
                },
                travelerStyle = travelerStyle,
                coachMuted = flags.CoachMuted,
                speechAvailable = SpeechAvailable,
                speechEnglish = SpeechEnglish,
                encourageOn = EncourageOn,
                guideTechnique = GuideTechnique, guideCounts = GuideCounts, guideNext = GuideNext, announceForms=!SkipForms,
                speedPct = SpeedPercent,
                effectivePct = EffectivePct,
                cueMs = CueTimings,
                cueOffsetMs = CueOffsetMs, density = CueDensity,
                voiceStyle = SessionVoice ?? "settings",
                safetyVersion = SafetyVersion,
                confirmedClipIds = ConfirmedClipIds(),
                localSaved = localSaved,
                coachMirror = flags.CoachMirror,
                lastClipId = flags.CoachLastClipId ?? "",
                experimentalTraining = TrainingEnabled,
                // 目录保留有权限但被用户暂时避开的动作，确保当场解除偏好即可重新选课。
                catalogClipIds = EligibleClipIds(settings, Int64.MaxValue,false),
                catalogPrefs = catalog,
                catalogSaved = catalogSaved,
                tempoUpgraded = tempoUpgraded,
                previewUnreviewed = TrainingEnabled,
                allowedClipIds = AllowedClipIds(settings, rem),
                featureFlags = flags.ToWalkObject()
            };
        }

        // 只对已发生的动作、准备与换项收费。暂停与普通休息不占个人预算。
        void SyncLiveCoach(long remaining,bool paused,bool expired)
        {
            if(paused)consecutive=false;
            long delta=Clock.RemainingMs-remaining;
            bool continuous=delta>0&&!Clock.HostPaused&&!paused&&!held;
            long elapsed=continuous&&delta<=2200?delta:0;
            if(continuous){
                if(ActiveClipId!=null&&Clock.State==CoachPlaybackState.Play)
                {
                    CountPlayback(Math.Min(elapsed,Clock.RequiredMs));
                }
                else if(ActiveClipId==null&&!intervalPaused&&(betweenSteps||armedFor!=null)){
                    SpentMs+=delta;
                    if(betweenSteps)intervalMs=Math.Max(0L,intervalMs-delta);
                    if(armedFor!=null)preparingMs+=delta;
                }
            }
            Clock.SyncFromHost(remaining,paused,expired,elapsed);
            if(expired||remaining==0){EndDemo(false);return;}
            if(ActiveClipId!=null && Clock.State==CoachPlaybackState.Play &&
               Clock.RequiredMs+TailSeconds*1000L>Limit(remaining,BudgetSeconds)&&
               !(TrainingEnabled&&!Independent&&Fenced&&Clock.RequiredMs<=8000&&Clock.RequiredMs<=remaining))
                Clock.StopClipNow();
        }

        public object BuildClockMessage(
            string timerLabel,
            bool isRest,
            bool paused,
            string today,
            string displayTime,
            double progress,
            long remainingMs,
            long durationMs,
            bool expired)
        {
            long rem = Math.Max(0L, remainingMs);
            long dur = Math.Max(0L, durationMs);
            int seq = ++ClockSeq;
            if (isRest)
                SyncLiveCoach(rem, paused, expired);

            return new
            {
                kind = "clock",
                standalone=Independent,waiting=Independent&&!IndependentStarted,
                eyeReservedMs=EyeReserveMs,
                intervalMs=intervalMs,intervalPaused=intervalPaused,
                playId=CurrentPlayId,courseRunId=courseRun,stepId=stepId,
                spentMs=SpentMs,mode=Clock.StateName,
                playedMs=coursePlayedMs,courseSkipped=courseSkipped,
                shortened=ActiveClipId!=null&&Clock.State==CoachPlaybackState.Plain&&Clock.PlayheadMs<Clock.ClipDurationMs,
                timer = timerLabel ?? "",
                rest = isRest,
                paused = paused,
                today = today ?? "",
                time = displayTime ?? "",
                progress = progress,
                remainingMs = rem,
                durationMs = dur,
                restSession = isRest ? RestSession : 0,
                clockSeq = seq,
                surface = SurfaceName(ActiveSurface),
                expired = expired
            };
        }

        public object BuildStateMessage(string reason = "")
        {
            return new
            {
                kind = "coach-state",
                readyForReport=ReadyForReport,reportStatus=reportStatus,eyeReservedMs=EyeReserveMs,
                playedMs=coursePlayedMs,courseSkipped=courseSkipped,
                standalone=Independent,waiting=Independent&&!IndependentStarted,
                intervalMs=intervalMs,intervalPaused=intervalPaused,
                playId=CurrentPlayId,courseRunId=courseRun,stepId=stepId,ackSeq=LastCommand,
                previewPct=PreviewPercent,rates=new Dictionary<string,int>(rates),budgetSeconds=BudgetSeconds,spentMs=SpentMs,
                restSession = RestSession,
                clockSeq = ++ClockSeq,
                mode = Clock.StateName,
                clipId = ActiveClipId ?? "",
                remainingMs = Clock.RemainingMs,
                playheadMs = Clock.PlayheadMs,
                clipRemainingMs = ActiveClipId == null ? 0L : Clock.RequiredMs,
                catalogSaved = catalogSaved,
                speedPct = SpeedPercent,
                effectivePct = EffectivePct,
                cueMs = CueTimings,
                cueOffsetMs = CueOffsetMs, density = CueDensity,
                safetyVersion = SafetyVersion,
                confirmedClipIds = ConfirmedClipIds(),
                localSaved = localSaved,
                speechAvailable = SpeechAvailable,
                speechEnglish = SpeechEnglish,
                encourageOn = EncourageOn,
                guideTechnique = GuideTechnique, guideCounts = GuideCounts, guideNext = GuideNext, announceForms=!SkipForms,
                hostPaused = Clock.HostPaused,
                alarms = Clock.AlarmCount,
                reason = reason ?? ""
            };
        }

        static bool TryParseInt(string raw, int min, int max, out int value)
        {
            value = 0;
            if (String.IsNullOrEmpty(raw) || raw.Length > 10) return false;
            for (int i = 0; i < raw.Length; i++)
                if (raw[i] < '0' || raw[i] > '9') return false;
            return Int32.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out value) && value >= min && value <= max;
        }

        public bool TryHandleCommand(
            string message,
            SavedState settings,
            long remainingMs,
            bool hostPaused,
            out object response,
            out BreakSurface? switchSurface,
            out bool prefsChanged,
            out bool failedFallback)
        {
            response = null;
            switchSurface = null;
            prefsChanged = false;
            failedFallback = false;

            if (!AcceptMessageLength(message)) return false;
            if(!CheckEnvelope(ref message,false))return true;
            string[] parts = message.Split('|');
            if (parts.Length < 2 || parts[0] != "coach") return false;

            string op = parts[1];
            if (op == "pref")
            {
                if (parts.Length != 5) return true;
                int muted, mirror;
                if (!TryParseInt(parts[2], 0, 1, out muted) || !TryParseInt(parts[3], 0, 1, out mirror)) return true;
                string clipId = parts[4];
                if (!String.IsNullOrEmpty(clipId) && !IsValidClipId(clipId)) return true;
                // 器械类和地面动作始终需要当次主动选择，不记住为默认上次选择。
                var clip = FindClip(clipId);
                if (clip != null && (clip.RequiresEquipment || clip.FloorExercise)) clipId = "";
                if (settings != null)
                {
                    if (settings.ProjectBook == null) settings.ProjectBook = new ProjectBook();
                    if (settings.ProjectBook.Flags == null) settings.ProjectBook.Flags = new ProjectFeatureFlags();
                    settings.ProjectBook.Flags.CoachMuted = muted != 0;
                    settings.ProjectBook.Flags.CoachMirror = mirror != 0;
                    settings.ProjectBook.Flags.CoachLastClipId = String.IsNullOrEmpty(clipId) ? null : clipId;
                    prefsChanged = true;
                }
                return true;
            }

            if (parts.Length < 3) return true;
            int sess;
            if (!TryParseInt(parts[2], 0, Int32.MaxValue, out sess) || sess != RestSession)
                return true; // 过期会话丢弃

            long rem = Math.Max(0L, remainingMs);
            if (op == "finish" && !hostPaused && rem > 0 && parts.Length == 4)
            {
                int earlyFrameAt;
                if (TryParseInt(parts[3], 0, Int32.MaxValue, out earlyFrameAt) &&
                    earlyFrameAt <= Clock.ClipDurationMs &&
                    Clock.RealDurationBetween(earlyFrameAt, Clock.ClipDurationMs) <= 8000 &&
                    ProtectFinish(rem, Clock.RealDurationBetween(earlyFrameAt, Clock.ClipDurationMs)))
                {
                    response = BuildStateMessage("");
                    return true;
                }
            }
            SyncLiveCoach(rem, hostPaused, rem <= 0);
            bool preview = TrainingEnabled;
            if(held&&(op=="arm"||op=="start"||op=="series"||op=="rewind"||op=="resume"||op=="speed"||op=="rate")){
                response=BuildStateMessage("请先处理当前提示，再恢复跟练。");
                return true;
            }
            if (op=="series" || op=="rewind" || op=="interval" || op == "arm" || op=="rate" || op=="preview" || op=="budget" || op=="renew" || op == "start" || op == "resume" || op == "speed" || op == "forget" || op == "prefs" || op=="style")
            {
                // 切出跟练或休息结束后，前一页面的迟到消息不能写偏好或开始下一项。
                if (RestSession == 0 || ActiveSurface != BreakSurface.Coach ||
                    Clock.State == CoachPlaybackState.Expired || !Enabled(settings)) return true;
            }

            switch (op)
            {
                case "large":
                    if(TrainingEnabled&&ActiveSurface==BreakSurface.Coach&&Fenced&&parts.Length==4&&rem>0&&
                      (parts[3]=="1"||parts[3]=="0")){
                        largeCaptions=parts[3]=="1";SaveLocalPreferences();response=BuildStateMessage("");
                    }
                    return true;
                case "finish":
                    int frameAt;
                    if(parts.Length==4&&TryParseInt(parts[3],0,Int32.MaxValue,out frameAt)&&
                       frameAt<=Clock.ClipDurationMs&&Clock.RealDurationBetween(frameAt,Clock.ClipDurationMs)<=8000&&
                       ProtectFinish(rem,Clock.RealDurationBetween(frameAt,Clock.ClipDurationMs)))
                        response=BuildStateMessage("");
                    return true;
                case "report":
                    int msInput;int? minutes=null;
                    if(!TrainingEnabled||!ActivityEnabled||!Fenced||!ReadyForReport||ActiveSurface!=BreakSurface.Coach||
                       rem<=0||held||ActiveClipId!=null||betweenSteps||parts.Length!=5||SubmitPractice==null||
                       !(parts[3]=="done"||parts[3]=="partial"||parts[3]=="watched"))return true;
                    if(parts[4].Length>0){
                        if(parts[3]=="watched"||!TryParseInt(parts[4],1,1440,out msInput))return true;
                        minutes=msInput;
                    }
                    var saved=!(courseSkipped&&parts[3]=="done")&&SubmitPractice(parts[3],minutes);
                    ReadyForReport=!saved&&!reportRetried&&CanRetryPractice!=null&&CanRetryPractice();
                    reportStatus=saved?parts[3]:ReadyForReport?"retry":"failed";
                    if(ReadyForReport)reportRetried=true;
                    response=BuildStateMessage("");return true;
                case "gap":
                    if(parts.Length!=4||!Fenced||!TrainingEnabled||ActiveSurface!=BreakSurface.Coach||rem<=0)return true;
                    response=BuildStateMessage(ChangeGap(parts[3],rem));return true;
                case "activity":
                    if(parts.Length==3&&TrainingEnabled&&Fenced&&ActiveSurface==BreakSurface.Coach&&rem>0&&
                       !held&&ActiveClipId==null&&!betweenSteps&&ActivityDetails!=null)ActivityDetails();
                    return true;
                case "budget":
                case "renew":
                    int cap;
                    if(parts.Length!=4||ActiveClipId!=null||!Budget(parts[3],out cap))return true;
                    BudgetSeconds=cap;
                    if(op=="renew"){
                        SpentMs=0;
                        EndDemo(false);
                    }
                    response=BuildStateMessage("");
                    return true;
                case "arm":
                    if(parts.Length!=4||ActiveClipId!=null||hostPaused||FindClip(parts[3])==null)return true;
                    armedFor=parts[3];preparingMs=0;
                    return true;
                case "disarm":
                    if(parts.Length==3&&ActiveClipId==null){armedFor=null;preparingMs=0;}
                    return true;
                case "endset":
                    if(parts.Length==3&&ActiveClipId==null&&betweenSteps)EndDemo(false);
                    return true;
                case "interval":
                    if(parts.Length!=4||!betweenSteps||seriesGap==0||hostPaused||held||(parts[3]!="1"&&parts[3]!="0"))return true;
                    intervalPaused=parts[3]=="1";consecutive=false;
                    response=BuildStateMessage("");return true;
                case "rewind":
                    if(!Fenced||parts.Length!=4||parts[3]!=ActiveClipId||!confirmed.Contains(ActiveClipId))return true;
                    var again=FindClip(ActiveClipId);
                    int speed=PracticePct(ActiveClipId);
                    long reserve=GapAndTail(SpeedPercent)+ReadySeconds*1000L;
                    if(Clock.State!=CoachPlaybackState.Paused||hostPaused||again==null||Avoided(again)||
                        !again.IsAllowed(TrainingEnabled||preview,Int64.MaxValue,speed)||
                        ((again.DemoMs(speed)+999)/1000)*1000L+reserve>Limit(rem,BudgetSeconds)){
                        response=BuildStateMessage("余时不足或条件已变，请缩短课程或结束。");return true;
                    }
                    Clock.SetDemo(again,speed);
                    if(!Clock.TryStartNow()){response=BuildStateMessage("请核对剩余时间。");return true;}
                    SpentMs+=ReadySeconds*1000L;NewGeneration();consecutive=false;
                    response=BuildStateMessage("");return true;
                case "preview":
                    int pct;
                    if(parts.Length!=4||!TryParseInt(parts[3],85,200,out pct)||!CoachClockModel.IsValidSpeed(pct))return true;
                    PreviewPercent=pct;SaveLocalPreferences();
                    response=BuildStateMessage("");
                    return true;
                case "style":
                    if(parts.Length!=4 || !SpeechAvailable)return true;
                    if(parts[3]=="settings"||parts[3]=="no-count"||parts[3]=="sides"||parts[3]=="mute"||parts[3]=="visual")
                        SessionVoice=parts[3];
                    return true;
                case "prefs":
                    if (parts.Length != 4) return true;
                    Catalog candidate;
                    try { candidate = ReadCatalog(Uri.UnescapeDataString(parts[3])); }
                    catch (UriFormatException) { return true; }
                    if (candidate == null) return true;
                    catalog = candidate;
                    catalogSaved = WritePreference(catalogPath, LocalFiles.Json(catalog));
                    response = BuildStateMessage("");
                    return true;
                case "ready":
                    response = BuildStateMessage("");
                    return true;
                case "rate":
                    int desired,at;
                    if((parts.Length!=5&&parts.Length!=6)||!TryParseInt(parts[4],0,200,out desired)||
                       desired!=0&&!CoachClockModel.IsValidSpeed(desired))return true;
                    var lesson=FindClip(parts[3]);
                    if(lesson==null||lesson.ClipId.StartsWith("standing-pole",StringComparison.Ordinal)||lesson.ClipId=="baduanjin-full"||
                       desired!=0&&lesson.EffectivePercent(desired)!=desired||
                       !lesson.IsAllowed(preview||TrainingEnabled,Int64.MaxValue,SpeedPercent))return true;
                    if(ActiveClipId!=null){
                        long? pos=null;
                        if(parts.Length==6&&TryParseInt(parts[5],0,Int32.MaxValue,out at))pos=at;
                        if(ActiveClipId!=lesson.ClipId||!Clock.TryChangeSpeed(lesson.EffectivePercent(desired==0?SpeedPercent:desired),
                           pos,Limit(rem,BudgetSeconds)-GapAndTail(SpeedPercent))){
                            response=BuildStateMessage("余时不足，已保留原跟练速度。");return true;
                        }
                    }
                    if(desired==0)rates.Remove(lesson.ClipId);else rates[lesson.ClipId]=desired;
                    SaveLocalPreferences();response=BuildStateMessage("");return true;
                case "speed":
                    int percent, head;
                    long? frame = null;
                    if ((parts.Length != 4 && parts.Length != 5) ||
                        !TryParseInt(parts[3], 85, 200, out percent) || !CoachClockModel.IsValidSpeed(percent)) return true;
                    if (parts.Length == 5)
                    {
                        if (!TryParseInt(parts[4], 0, Int32.MaxValue, out head)) return true;
                        frame = head;
                    }
                    var playing = FindClip(ActiveClipId);
                    if (playing != null && !Clock.TryChangeSpeed(playing.EffectivePercent(PracticePct(playing.ClipId,percent)), frame,Limit(rem,BudgetSeconds)-GapAndTail(percent)))
                    {
                        response = BuildStateMessage("剩余休息时间不足以调慢本组，已保留原速度。");
                        return true;
                    }
                    if (SpeedPercent != percent || !localSaved || tempoUpgraded)
                    {
                        SpeedPercent = percent;
                        SaveLocalPreferences();
                    }
                    response = BuildStateMessage("");
                    return true;
                case "forget":
                    if (parts.Length != 3) return true;
                    if (Clock.State == CoachPlaybackState.Play || Clock.State == CoachPlaybackState.Paused)
                    {
                        response = BuildStateMessage("请先结束本组，再清除动作确认。");
                        return true;
                    }
                    confirmed.Clear();
                    SaveLocalPreferences();
                    response = BuildStateMessage(localSaved ? "" : "本次已清除，未能写入本机，下次打开请重新核对。");
                    return true;
                case "series":
                case "start":
                    if (op=="series"&&!Fenced || (Fenced?parts.Length!=8:parts.Length != 4 && parts.Length != 5) || !IsValidClipId(parts[3])) return true;
                    armedFor=armedFor==parts[3]?armedFor:null;
                    string requestedId = parts[3];
                    var spec = FindClip(requestedId);
                    if (spec == null)
                    {
                        armedFor=null;
                        response = BuildStateMessage("未找到对应的示范片段。");
                        return true;
                    }
                    if (spec.ReviewStatus == CoachReviewStatus.Rejected ||
                        (spec.ReviewStatus != CoachReviewStatus.Approved && !preview && !TrainingEnabled))
                    {
                        armedFor=null;
                        response = BuildStateMessage("该动作尚未通过专业审核，暂不开放播放。");
                        return true;
                    }
                    if (hostPaused)
                    {
                        armedFor=null;
                        response = BuildStateMessage("休息处于暂停状态，请先恢复休息。");
                        return true;
                    }
                    bool confirmedVersion=parts.Length>=5&&parts[4]==SafetyVersion.ToString(CultureInfo.InvariantCulture);
                    if (!confirmedVersion && (!confirmed.Contains(requestedId)||parts.Length>=5&&parts[4]!="0"))
                    {
                        armedFor=null;
                        response=BuildStateMessage("首次练习该动作，请先核对安全提示。");
                        return true;
                    }
                    string problem=BeginCourse(parts,spec,rem,TrainingEnabled||preview);
                    if(problem.Length>0){armedFor=null;response=BuildStateMessage(problem);return true;}
                    if (confirmed.Add(requestedId) || !localSaved) SaveLocalPreferences();
                    response = BuildStateMessage("");
                    return true;
                case "pause":
                    consecutive=false;
                    Clock.PauseClipNow();
                    response = BuildStateMessage("");
                    return true;
                case "resume":
                    bool finishOne=parts.Length==4 && parts[3]=="only" && seriesGap>0;
                    if(parts.Length!=3&&!finishOne)return true;
                    long after=seriesGap>0&&!finishOne?GapAndTail(SpeedPercent):TailSeconds*1000L;
                    if (ActiveClipId != null && confirmed.Contains(ActiveClipId) && Clock.RequiredMs+after<=Limit(rem,BudgetSeconds) && Clock.ResumeClipNow()){
                        if(finishOne)later=new string[0];
                        response = BuildStateMessage("");
                    }
                    else
                        response = BuildStateMessage("暂时无法继续，请核对休息状态和剩余时间。");
                    return true;
                case "done":
                    if(parts.Length!=4||parts[3]!=ActiveClipId)return true;
                    if(Clock.State==CoachPlaybackState.Play)SpentMs+=Clock.RequiredMs;
                    EndDemo(true);response=BuildStateMessage("");return true;
                case "skip":
                    if(ActiveClipId==null)return true;
                    wasSkipped=true;
                    EndDemo(true);response=BuildStateMessage("");return true;
                case "stop":
                case "plain":
                    MarkCoachExitedToPlain();
                    switchSurface = BreakSurface.Plain;
                    return true;
                case "walk":
                    EndDemo(false);
                    ActiveSurface = BreakSurface.Walk;
                    switchSurface = BreakSurface.Walk;
                    return true;
                case "fail":
                    MarkCoachExitedToPlain();
                    failedFallback = true;
                    switchSurface = BreakSurface.Plain;
                    return true;
                default:
                    return true;
            }
        }
    }
}
