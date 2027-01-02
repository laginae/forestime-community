// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;

namespace Forestime.Light
{
    // 只有用户主动试用可创建输出。时段切换、热插拔、语言和文件加载均不能创建输出。
    internal sealed class LightEngine : ILightActions, IGammaRecheck, IDisposable
    {
        sealed class Applied
        {
            public ILightOutput Output;
            public LightProfile Profile;
            public int Percent, Kelvin;
            public long NextStep;
        }
        internal readonly LightSettings Config;
        readonly Func<bool,List<LightScreen>> detect;
        readonly Func<LightMode,ILightOutput> create;
        readonly Func<long> elapsed;
        readonly Func<DateTime> time;
        readonly Func<bool> save, emergency;
        readonly Dictionary<int,Applied> live=new Dictionary<int,Applied>();
        readonly Dictionary<int,LightProfile> recent=new Dictionary<int,LightProfile>();
        readonly Dictionary<int,string> verified=new Dictionary<int,string>();
        readonly HashSet<int> manualOnly=new HashSet<int>();
        internal Func<LightScreen,string> ReadGammaStamp {get;set;}
        internal Action<LightView> Changed {get;set;}
        internal Action HidePanel {get;set;}
        internal Action CloseTool {get;set;}
        LightScreen[] outputs=new LightScreen[0];
        int selected=-1,revision;
        LightProfile trial,pick;
        long until,lastTick=-1;
        string status="";
        bool warn,hotkey,closed;
        int remaining;
        public LightEngine(LightSettings config,Func<bool,List<LightScreen>> screens,Func<LightMode,ILightOutput> factory,
            Func<long> clock,Func<DateTime> wallClock,Func<bool> persist,Func<bool> emergencyKey)
        {
            Config=config;detect=screens;create=factory;elapsed=clock;time=wallClock;save=persist;emergency=emergencyKey;
        }
        string L(string cn,string en){return Config.English?en:cn;}
        bool Busy {get{return trial!=null||pick!=null;}}
        bool Chosen {get{return selected>=0&&selected<outputs.Length;}}
        internal bool HasLight {get{return live.Count!=0||Busy;}}
        internal bool IsPicking {get{return pick!=null;}}
        internal bool IsTesting {get{return trial!=null;}}
        bool TrustedKey(int i)
        {
            var s=outputs[i];return s.Stable && LightSettings.SafeKey(s.Key) && outputs.Count(x=>x.Key==s.Key)==1;
        }
        internal static bool DayAt(LightProfile p,DateTime wall)
        {
            int n=wall.Hour*60+wall.Minute;
            return p.DayStart<p.NightStart ? n>=p.DayStart&&n<p.NightStart : n>=p.DayStart||n<p.NightStart;
        }
        static void Values(LightProfile p,DateTime wall,out int percent,out int kelvin)
        {
            bool day=DayAt(p,wall);
            percent=!p.Schedule?p.Percent:day?p.DayPercent:p.NightPercent;
            kelvin=!p.Schedule?p.Kelvin:day?p.DayKelvin:p.NightKelvin;
        }
        LightProfile Saved()
        {
            LightProfile p;
            if(Chosen&&(recent.TryGetValue(selected,out p)||
               (TrustedKey(selected)&&Config.Profiles.TryGetValue(outputs[selected].Key,out p))))return p.Copy();
            return new LightProfile();
        }
        LightProfile Draft()
        {
            var p=Saved();
            if(p.Mode==LightMode.Gamma && !verified.ContainsKey(selected)){
                return new LightProfile{Mode=Chosen&&outputs[selected].GammaAllowed?LightMode.Gamma:LightMode.Screen};
            }
            p.GammaStamp=null;
            return p;
        }
        bool MayRecheck()
        {
            if(closed||!Chosen||Busy||Config.Research||!hotkey||ReadGammaStamp==null||
               live.ContainsKey(selected)||manualOnly.Contains(selected)||verified.ContainsKey(selected))return false;
            var s=outputs[selected];
            if(!s.GammaAllowed||!TrustedKey(selected)||!LightSettings.SafeKey(s.RouteStamp))return false;
            var p=Saved();
            return p.Mode==LightMode.Gamma&&LightSettings.SafeKey(p.GammaStamp);
        }
        // 仅本人确认在本地实体屏前时才核对。启动、刷新和显示自检均不读取曲线。
        public bool Recheck(bool physicalConfirmed)
        {
            if(!physicalConfirmed||!MayRecheck())return false;
            var screen=outputs[selected];
            string expected=Saved().GammaStamp,observed=null;
            try {observed=ReadGammaStamp(screen);}catch(Exception){}
            if(!MayRecheck()||screen!=outputs[selected])return false;
            if(observed!=expected){
                manualOnly.Add(selected);
                Tell(L("屏幕或原始曲线未通过核对。未写入，请先重新试调。","Display or curve not verified. Nothing applied. Try the first step again."),true);
                return false;
            }
            verified[selected]=expected;revision++;
            Tell(L("已核对本屏，仅载入上次参数。点试用后才会调光。","Display verified. Previous values are a draft. Preview to apply."),false);
            return true;
        }
        public LightView View {
            get {
                Applied a;live.TryGetValue(selected,out a);
                return new LightView{
                    English=Config.English, HotkeyReady=hotkey, Research=Config.Research,
                    IdentityVerified=Chosen&&TrustedKey(selected), ActiveMode=a==null?(LightMode?)null:a.Profile.Mode,
                    GammaUnlocked=verified.ContainsKey(selected), GammaRemembered=MayRecheck(), Active=a!=null, ActiveCount=live.Count,
                    Testing=trial!=null, Picking=pick!=null, SecondsLeft=remaining, Selected=selected,
                    CurrentPercent=a==null?100:a.Percent,CurrentKelvin=a==null?6500:a.Kelvin,
                    CanApply=!closed && Chosen && !Busy && !Config.Research && hotkey,
                    Status=status,Warning=warn,Screens=outputs,Profile=Draft(),DraftVersion=revision
                };
            }
        }
        void Push(){if(!closed && Changed!=null)Changed(View);}
        internal void Tell(string msg,bool warning)
        {
            status=msg;warn=warning;Push();
        }
        void DefaultStatus()
        {
            if(!hotkey)Tell(L("紧急键被占用。请释放 Ctrl+Alt+Shift+F10 后刷新。","Free Ctrl+Alt+Shift+F10 and refresh to enable output."),true);
            else if(Config.Research)Tell(L("绘图模式已开启，调光暂停。","Color work mode is on. Dimming is off."),false);
            else if(!Chosen)Tell(L("未找到可用屏幕，请刷新。","No available display. Try refreshing."),true);
            else if(live.ContainsKey(selected))Tell(L("当前屏幕已应用，修改后请重新试用。","Applied. Preview again after editing."),false);
            else Tell(L("仅预览，未改变当前屏幕。","Preview only. This display is unchanged."),false);
        }
        public void Select(int index)
        {
            if(closed||Busy||index<0||index>=outputs.Length||index==selected)return;
            selected=index;revision++;DefaultStatus();
        }
        public void RefreshScreens()
        {
            if(closed)return;
            string error=ClearAll();
            string old=Chosen?outputs[selected].Key:null;
            hotkey=emergency();
            try{
                var list=detect(Config.English);
                outputs=list==null?new LightScreen[0]:list.Where(s=>s!=null && s.Bounds.Width>0&&s.Bounds.Height>0).ToArray();
            }catch(Exception){outputs=new LightScreen[0];}
            recent.Clear();verified.Clear();manualOnly.Clear();revision++;
            selected=String.IsNullOrEmpty(old)?-1:Array.FindIndex(outputs,s=>s.Key==old&&s.Stable);
            if(!Chosen)selected=Array.FindIndex(outputs,s=>s.Primary);
            if(!Chosen&&outputs.Length>0)selected=0;
            if(!String.IsNullOrEmpty(error))Tell(error,true);
            else DefaultStatus();
        }
        public void SetEnglish(bool english)
        {
            if(closed||Busy||english==Config.English)return;
            Config.English=english;
            // 切换语言不能导致屏幕重配。只在设备身份一致时刷新本地化说明。
            bool changed=false;
            try{
                var d=detect(english);
                changed=d==null||d.Count!=outputs.Length;
                if(!changed)foreach(var x in outputs){
                    var s=d.FirstOrDefault(o=>o.Key==x.Key&&o.Device==x.Device&&o.Bounds==x.Bounds);
                    if(s==null||s.Primary!=x.Primary||s.Stable!=x.Stable||s.GammaAllowed!=x.GammaAllowed||s.RouteStamp!=x.RouteStamp){
                        changed=true;break;
                    }
                    x.Reason=s.Reason;x.Name=s.Name;
                }
            }catch(Exception){changed=true;}
            if(changed){
                RefreshScreens();
                if(!save())SaveProblem();
                else if(!warn)Tell(L("检测到屏幕身份或色彩模式变化，已停止调光。请重新核对。","Display identity or color mode changed. Dimming stopped. Recheck the output."),true);
                return;
            }
            if(!save())SaveProblem();else DefaultStatus();
        }
        void SaveProblem(){Tell(L("本次更改已生效，但本机偏好未保存。","Applied for this session. Could not save preferences."),true);}
        string Disconnect(int i)
        {
            Applied a;if(!live.TryGetValue(i,out a))return "";
            live.Remove(i);
            string error="";
            try{a.Output.Restore();error=a.Output.Error;}
            catch{error=L("恢复失败，请在本机检查显示设置。","Could not restore. Check your display locally.");}
            finally{try{a.Output.Dispose();}catch{}}
            if(!String.IsNullOrWhiteSpace(error)){verified.Remove(i);manualOnly.Add(i);}
            return error??"";
        }
        void ClearTrial(){pick=null;trial=null;until=0;remaining=0;}
        string ClearAll()
        {
            ClearTrial();
            string error="";
            foreach(int i in live.Keys.ToArray()){
                var result=Disconnect(i);
                if(!String.IsNullOrEmpty(result))error=result;
            }
            return error;
        }
        void StopAll(string why,bool danger)
        {
            var result=ClearAll();
            if(!String.IsNullOrEmpty(result))Tell(result,true);
            else Tell(why,danger);
        }
        public void Restore()
        {
            ClearTrial();string error=Disconnect(selected);
            if(String.IsNullOrEmpty(error))Tell(L("已撤下本屏调光。","Dimming removed on this display."),false);
            else Tell(error,true);
        }
        public void RestoreAll()
        {
            StopAll(L("所有屏幕已停止调光。","Dimming stopped on all displays."),false);
        }
        internal void Interrupt()
        {
            verified.Clear();revision++;
            StopAll(L("环境已变化，已停止调光。重新试用后才会生效。","Session changed. Preview again to resume."),true);
        }
        internal void Escape()
        {
            for(int i=0;i<outputs.Length;i++)manualOnly.Add(i);
            verified.Clear();revision++;
            StopAll(L("已紧急停止所有调光。","Emergency stop. All dimming is off."),true);
        }
        public void ToggleResearch()
        {
            if(closed)return;
            string result=ClearAll();
            verified.Clear();revision++;
            Config.Research=!Config.Research;
            bool ok=save();
            if(result.Length>0)Tell(result,true);
            else if(!ok)SaveProblem();
            else if(Config.Research)DefaultStatus();
            else Tell(L("已退出绘图模式。重新试用后才会调光。","Color work mode off. Preview to resume."),false);
        }
        public void HideToTray(){if(!Busy&&!closed&&HidePanel!=null)HidePanel();}
        public void Quit(){if(CloseTool!=null)CloseTool();}
        public void Dispose(){if(closed)return;closed=true;ClearAll();}
        public void Preview(LightProfile draft,bool physicalConfirmed)
        {
            if(closed||Busy)return;
            if(!Chosen||!hotkey||Config.Research){DefaultStatus();return;}
            if(!LightSettings.Valid(draft)){Tell(L("请检查亮度、色温与不同的起始时间。","Check levels and choose distinct start times."),true);return;}
            var p=draft.Copy();p.GammaStamp=null;var s=outputs[selected];
            if(p.Mode==LightMode.Gamma){
                if(!s.GammaAllowed||!TrustedKey(selected)||!physicalConfirmed){
                    Tell(L("请确认这是支持的本地实体屏，且未同时运行其他调色工具。","Confirm a supported local display with no other tint tool."),true);return;
                }
                if(!verified.ContainsKey(selected) && (p.Percent<95||p.Kelvin<6200||p.Schedule||p.Percent==100&&p.Kelvin==6500)){
                    Tell(L("首次请手动试 95% 至 100%、6200 至 6500 K，并至少调低一项。","First try 95–100%, 6200–6500 K manually. Lower at least one."),true);return;
                }
            }
            if(!p.Schedule&&p.Percent==100&&p.Kelvin==6500){
                Tell(L("当前参数等于原始值。可以直接恢复本屏。","Neutral settings. Choose Restore to stop dimming."),false);return;
            }
            string problem=Disconnect(selected);
            if(problem.Length!=0){Tell(problem,true);return;}
            long start=elapsed();
            if(p.Mode==LightMode.Window){
                pick=p;remaining=3;until=start+3000;
                Tell(L("请在 3 秒内切到目标窗口，只读取前台窗口区域。","Switch to your target window within 3 seconds."),false);
            }else Begin(p);
        }
        void Begin(LightProfile p)
        {
            ILightOutput output=null;
            int value,k;Values(p,time(),out value,out k);
            try{
                output=create(p.Mode);
                string expected;
                if(p.Mode==LightMode.Gamma&&verified.TryGetValue(selected,out expected)&&expected!=null){
                    var guarded=output as IGammaBaseline;
                    if(guarded==null)throw new InvalidOperationException();
                    guarded.ExpectedStamp=expected;
                }
                if(output!=null&&output.Begin(outputs[selected],value,k,Config.English)&&output.Active){
                    live.Add(selected,new Applied{Output=output,Profile=p,Percent=value,Kelvin=k});
                    trial=p;remaining=10;until=elapsed()+10000;output=null;
                }
            }catch{}
            if(trial==null){
                string error=null;
                if(output!=null){
                    try{error=output.Error;output.Restore();if(String.IsNullOrEmpty(error))error=output.Error;}catch{}
                    try{output.Dispose();}catch{}
                }
                if(p.Mode==LightMode.Gamma)manualOnly.Add(selected);
                verified.Remove(selected);revision++;
                Tell(String.IsNullOrWhiteSpace(error)?L("试用失败。请检查屏幕，换用兼容模式。","Preview failed. Check the display or use an overlay."):error,true);
                return;
            }
            Tell(p.Mode==LightMode.Gamma?L("确认只有目标屏变化且画面正常，再保留。","Keep only if this display alone changed as intended."):
                L("检查效果。未确认将自动撤下。","Review the effect. It rolls back unless kept."),false);
        }
        public void Keep()
        {
            if(trial==null||closed)return;
            if(elapsed()>=until){Expired();return;}
            Applied a;
            if(!live.TryGetValue(selected,out a)){ClearTrial();DefaultStatus();return;}
            try{if(!a.Output.Keep()||!a.Output.Active){Failed(selected);return;}}
            catch{Failed(selected);return;}
            var p=trial;ClearTrial();
            bool first=p.Mode==LightMode.Gamma&&!verified.ContainsKey(selected);
            if(p.Mode==LightMode.Gamma){
                var source=a.Output as IGammaBaseline;
                if(source!=null&&LightSettings.SafeKey(source.OriginalStamp)&&LightSettings.SafeKey(outputs[selected].RouteStamp))
                    p.GammaStamp=source.OriginalStamp;
                verified[selected]=p.GammaStamp;manualOnly.Remove(selected);
            }
            a.NextStep=elapsed()+900;
            if(first&&Saved().Mode==LightMode.Gamma){
                var previous=Saved();previous.GammaStamp=p.GammaStamp;
                recent[selected]=previous.Copy();
                if(TrustedKey(selected)&&Config.Profiles.ContainsKey(outputs[selected].Key)){
                    Config.Profiles[outputs[selected].Key]=previous.Copy();
                    if(!save()){revision++;SaveProblem();return;}
                }
                revision++;
                Tell(L("已解锁 40–100%。上次参数仅作预览，请核对后再试。","40–100% unlocked. Review your previous settings before applying."),false);return;
            }
            recent[selected]=p.Copy();revision++;
            if(!TrustedKey(selected)){
                Tell(L("已保留。本屏身份不稳定，设置仅本次有效。","Kept for this session. Display identity may change."),false);return;
            }
            var dict=Config.Profiles;
            string key=outputs[selected].Key;
            if(dict.Count>=24&&!dict.ContainsKey(key)){
                string old=dict.Keys.FirstOrDefault(x=>!outputs.Any(m=>m.Key==x));
                if(old==null){SaveProblem();return;}
                dict.Remove(old);
            }
            dict[key]=p.Copy();
            if(!save()){SaveProblem();return;}
            if(first)Tell(L("已解锁 40–100% 和日夜定时。以后可核对本屏快速解锁。","40–100% and scheduling unlocked. Recheck this display next time."),false);
            else if(p.Schedule)Tell(L("已保留。日夜计划仅在工具运行时生效。","Kept. Scheduling runs while Light is open."),false);
            else if(p.Mode==LightMode.Window)Tell(L("已保留。回到目标窗口时生效。","Kept. Return to the target window to see the effect."),false);
            else Tell(L("已保留。关闭工具会停止调光。","Kept. Quit Light to stop dimming."),false);
        }
        void Expired()
        {
            ClearTrial();var err=Disconnect(selected);
            if(err.Length>0)Tell(err,true);
            else Tell(L("试用已超时，已撤下本次调光。","Preview timed out and was removed."),false);
        }
        void Failed(int index)
        {
            Applied a;string reason="";
            if(live.TryGetValue(index,out a))try{reason=a.Output.Error;}catch{}
            if(index==selected)ClearTrial();
            string error=Disconnect(index);
            verified.Remove(index);manualOnly.Add(index);revision++;
            Tell(!String.IsNullOrEmpty(reason)?reason:error.Length>0?error:
                L("已停止异常输出。请在本机检查屏幕。","Output stopped. Check your display locally."),true);
        }
        static int Approach(int a,int b,int step){return Math.Max(a-step,Math.Min(b,a+step));}
        bool Apply(int index,Applied a,int value,int temperature)
        {
            if(a.Percent==value&&a.Kelvin==temperature)return true;
            try{
                if(a.Output.Change(value,temperature)&&a.Output.Active){
                    a.Percent=value;a.Kelvin=temperature;return true;
                }
            }catch{}
            Failed(index);return false;
        }
        // 可选快捷键只微调已经确认的手动输出。新屏幕绝不因按键自动加入。
        internal void Nudge(int brightness,int warmth)
        {
            Applied a;
            if(closed||Busy||Config.Research||!live.TryGetValue(selected,out a)||a.Profile.Schedule)return;
            int percent=Math.Max(40,Math.Min(100,a.Percent+Math.Sign(brightness)*2));
            int k=Math.Max(3000,Math.Min(6500,a.Kelvin+Math.Sign(warmth)*100));
            if(Apply(selected,a,percent,k)){
                Tell(L("临时微调，未覆盖已保存偏好。","Temporary adjustment. Saved preferences unchanged."),false);
            }
        }
        internal void Tick()
        {
            if(closed)return;
            long n=elapsed();
            if(lastTick>=0 && (n<lastTick||n-lastTick>4200)&&HasLight){
                lastTick=n;Interrupt();return;
            }
            lastTick=n;
            if(pick!=null&&n>=until){
                var config=pick;long late=n-until;ClearTrial();
                if(late>800){Tell(L("已取消迟到的窗口选择，请重新试用。","Selection timed out. Try again."),true);return;}
                Begin(config);return;
            }
            if(trial!=null&&n>=until){Expired();return;}
            bool changed=false;
            if(Busy){
                int sec=(int)((until-n+999)/1000);
                if(sec!=remaining){remaining=sec;changed=true;}
            }
            foreach(var index in live.Keys.ToArray()){
                Applied a;if(!live.TryGetValue(index,out a))continue;
                try{ if(!a.Output.Pulse()||!a.Output.Active){Failed(index);continue;} }
                catch{Failed(index);continue;}
                if(!a.Profile.Schedule||(index==selected&&trial!=null)||n<a.NextStep)continue;
                a.NextStep=n+900;
                int p,k;Values(a.Profile,time(),out p,out k);
                if(a.Percent==p&&a.Kelvin==k)continue;
                if(Apply(index,a,Approach(a.Percent,p,3),Approach(a.Kelvin,k,200))&&index==selected)changed=true;
            }
            if(changed)Push();
        }
    }
}
