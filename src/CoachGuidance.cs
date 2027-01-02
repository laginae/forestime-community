// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Forestime
{
    // 与 WebView2 共用内嵌的双语词库。只读程序资源，网页消息不能指定文本、音色或密钥。
    internal sealed class CoachGuidance
    {
        sealed class Movement
        {
            public string id{get;set;} public string en{get;set;} public string kind{get;set;}
            public string gear{get;set;} public string gearEn{get;set;} public int seconds{get;set;}
        }
        sealed class Catalog
        {
            public Movement[] moves{get;set;}
            public Dictionary<string,string[]> cues{get;set;}
        }
        internal static readonly Dictionary<string,string[]> MovementIndex=new Dictionary<string,string[]>(StringComparer.Ordinal);
        static readonly Dictionary<string,string[]> cues=Load();
        static readonly HashSet<string> alternating=new HashSet<string>(StringComparer.Ordinal) {
            "stand-gentle-march","seated-heel-toe","ring-gentle-squeeze-proto","baduanjin-full",
            "stand-side-tap","stand-heel-tap","seated-rhythm","band-side-tap",
            "band-knee-extend","band-march","band-hip-back",
            "stand-step-touch","band-triceps","band-loop-step",
            "seated-knee-extend","seated-knee-lift","seated-turn","stand-elbow-curl","stand-side-reach","stand-side-bend"
        };
        internal static IEnumerable<string> Keys { get { return cues.Keys; } }
        internal static string TextFor(string id,bool english)
        {
            string[] pair;
            return id!=null&&cues.TryGetValue(id,out pair)?pair[english?1:0]:null;
        }
        static Dictionary<string,string[]> Load()
        {
            try
            {
                using(var resource=typeof(CoachGuidance).Assembly.GetManifestResourceStream("Forestime.Coach.Materials"))
                {
                    if(resource==null||resource.Length>512*1024)throw new InvalidDataException();
                    using(var reader=new StreamReader(resource,new UTF8Encoding(false,true))){
                        var data=new JavaScriptSerializer().Deserialize<Catalog>(reader.ReadToEnd());
                        var all=data.cues;
                        if(all==null || all.Count==0 || all.Count>350)throw new InvalidDataException();
                        foreach(var p in all){
                            if(!Regex.IsMatch(p.Key,@"\Acoach-[a-z0-9-]{1,42}\z") || p.Value==null||p.Value.Length!=2)throw new InvalidDataException();
                            foreach(string line in p.Value)
                                if(String.IsNullOrWhiteSpace(line)||line.Length>160||Regex.IsMatch(line,@"[\x00-\x1f<>]"))throw new InvalidDataException();
                        }
                        foreach(var item in data.moves){
                            if(item==null || !Regex.IsMatch(item.id??"",@"\A[a-z0-9-]{1,64}\z") ||
                                String.IsNullOrWhiteSpace(item.en)||String.IsNullOrWhiteSpace(item.kind)||
                                String.IsNullOrWhiteSpace(item.gear)||String.IsNullOrWhiteSpace(item.gearEn)||item.seconds<=0)
                                throw new InvalidDataException();
                            MovementIndex.Add(item.id,new[]{item.en,item.kind,item.gear,item.gearEn});
                        }
                        return all;
                    }
                }
            }
            catch(Exception){MovementIndex.Clear();return new Dictionary<string,string[]>();}
        }

        // 换边口令可以重复，按本次动作内的原始时间去重。只接受当前动作和启用的口令种类。
        int lastAt=-1;
        internal int Serial {get; private set;}
        internal void Invalidate(){Serial++;}
        internal void Reset(){lastAt=-1;Serial++;}
        internal static bool Allowed(CoachHost host,string id)
        {
            var clip=host.CueClip;
            if(String.IsNullOrEmpty(clip)||String.IsNullOrEmpty(id)||!cues.ContainsKey(id))return false;
            if(host.SessionVoice=="mute"||host.SessionVoice=="visual")return false;
            if(host.SessionVoice=="sides")return (id=="coach-left"||id=="coach-right") &&
                (alternating.Contains(clip)||clip=="baduanjin");
            if(id.StartsWith("coach-next-",StringComparison.Ordinal))
                return host.GuideNext && host.FindClip(id.Substring("coach-next-".Length))!=null;
            if(id.StartsWith("coach-tip-",StringComparison.Ordinal)){
                var prefix="coach-tip-"+(clip=="baduanjin-full"?"baduanjin":clip.StartsWith("standing-pole-",StringComparison.Ordinal)?"standing-pole":clip);
                if(clip=="tai-chi-24"&&id!=prefix&&host.SkipForms)return false;
                return host.GuideTechnique && (id==prefix || (id.StartsWith(prefix+"-",StringComparison.Ordinal)&&
                    Regex.IsMatch(id.Substring(prefix.Length+1),@"\A[1-9][0-9]?\z")));
            }
            if(id=="coach-left" || id=="coach-right")return host.GuideTechnique && alternating.Contains(clip);
            if(!host.GuideCounts||host.SessionVoice=="no-count"||clip.StartsWith("standing-pole",StringComparison.Ordinal)||clip=="stand-quick-step"||clip=="tai-chi-24"||clip=="baduanjin"||clip.StartsWith("floor-",StringComparison.Ordinal))return false;
            if(Regex.IsMatch(id,@"\Acoach-(left|right)-[1-9]\z")){
                if(!host.GuideTechnique||!alternating.Contains(clip))return false;
                if(clip=="baduanjin-full")return id[id.Length-1]<='3';
                return id!="coach-left-2" && id!="coach-right-3";
            }
            return Regex.IsMatch(id,@"\Acoach-([1-9]|1[0-2])\z");
        }
        internal bool Accept(CoachHost host,string id,string atRaw,string untilRaw,out int windowMs)
        {
            return AcceptFrame(host,id,atRaw,untilRaw,null,out windowMs);
        }
        internal bool AcceptFrame(CoachHost host,string id,string atRaw,string untilRaw,string frameRaw,out int windowMs)
        {
            windowMs=0;
            int at,end;
            if(host.ActiveSurface!=BreakSurface.Coach || !host.SpeechAvailable || host.ActiveClipId==null ||
               host.Clock.State!=CoachPlaybackState.Play || host.Clock.HostPaused || !Allowed(host,id) ||
               !Int32.TryParse(atRaw,NumberStyles.None,CultureInfo.InvariantCulture,out at) ||
               !Int32.TryParse(untilRaw,NumberStyles.None,CultureInfo.InvariantCulture,out end) ||
               at<=lastAt || end<=at || end>host.Clock.ClipDurationMs) return false;
            var clock=host.Clock;
            // 宿主掌握休息时间。前台按帧插值时，在一个时钟刻度的容差内用当前画面计算语音窗口。
            long position=clock.PlayheadMs;
            if(frameRaw!=null)
            {
                int frame;
                bool side=id.StartsWith("coach-left",StringComparison.Ordinal)||id.StartsWith("coach-right",StringComparison.Ordinal);
                int grace=side?190:320;
                if(!Int32.TryParse(frameRaw,NumberStyles.None,CultureInfo.InvariantCulture,out frame) ||
                   frame<at || frame>=end || clock.RealDurationBetween(at,Math.Max(position,frame))>grace ||
                   Math.Abs(clock.RealDurationBetween(position,frame))>1200)return false;
                position=Math.Max(position,frame);
            }
            // 旧消息没有画面时刻，仍以宿主时钟限制失效窗口。
            int maxLate=id.StartsWith("coach-left",StringComparison.Ordinal)||id.StartsWith("coach-right",StringComparison.Ordinal)?190:320;
            if(clock.RealDurationBetween(position,at)>1200 || position>=end || clock.RealDurationBetween(at,position)>maxLate)return false;
            windowMs=(int)Math.Min(9000L,Math.Min(clock.RemainingMs,
                clock.RealDurationBetween(Math.Max(position,at),end)));
            if(windowMs<350)return false;
            lastAt=at;Serial++;
            return true;
        }
    }
}
