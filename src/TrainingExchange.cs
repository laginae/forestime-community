// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Forestime
{
    // 清单中只有可核对的动作编号和安排版本。活动回传不接受原始标题、备注、脚本、音频或工作字段。
    internal static class TrainingExchange
    {
        internal const int MaxBytes=512*1024;
        internal const int Version=1;
        static readonly long Epoch=new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc).Ticks;
        static readonly Regex Key=new Regex(@"\A[0-9a-f]{32}\z");
        static readonly Regex MoveKey=new Regex(@"\A[a-z0-9-]{1,32}\z");
        internal static string Zone(int offset)
        {
            return "UTC"+(offset<0?"−":"+")+(Math.Abs(offset)/60).ToString("00")+":"+(Math.Abs(offset)%60).ToString("00");
        }
        static void Require(bool ok)
        {
            if(!ok)throw new InvalidDataException("Invalid exercise file");
        }
        internal static string Read(string path)
        {
            Require(String.Equals(Path.GetExtension(path),".json",StringComparison.OrdinalIgnoreCase));
            using(var stream=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read)){
                Require(stream.Length>0&&stream.Length<=MaxBytes);
                using(var reader=new BinaryReader(stream)){
                    var b=reader.ReadBytes((int)stream.Length);
                    return new UTF8Encoding(false,true).GetString(b);
                }
            }
        }
        static JavaScriptSerializer Codec()
        {
            return new JavaScriptSerializer { MaxJsonLength=MaxBytes, RecursionLimit=12 };
        }
        static string Write(object data)
        {
            var text=Codec().Serialize(data);
            Require(LocalFiles.Utf8.GetByteCount(text)<=MaxBytes);
            return text;
        }
        internal static string Plans(ActivityPlan[] chosen,CoachHost host)
        { return PlanFile(chosen,host,true); }
        internal static string PlanFile(ActivityPlan[] chosen,CoachHost host,bool legacy)
        {
            Require(chosen!=null&&chosen.Length>0&&chosen.Length<=64&&chosen.Select(p=>p.Id).Distinct().Count()==chosen.Length);
            var plans=chosen.Select(p=>new{
                id=p.Id,stamp=p.Stamp,day=p.Day,when=p.When,budget=p.BudgetSeconds,rest=p.Rest,
                steps=p.Steps.Select(s=>new{id=s.Id,v=Version,n=s.Sets,
                    seconds=(int)((host.FindClip(s.Id).DemoMs(host.PracticePct(s.Id))+999L)/1000L)}).ToArray()
            }).ToArray();
            if(legacy)return Write(new{kind="forestime.training",v=Version,plans});
            // 同一计划仅修改演示速度时，Stamp 不一定变化。指纹包含实际下发的动作与每组秒数。
            var items=plans.Select((p,i)=>new{p.id,p.stamp,p.day,p.when,p.budget,p.rest,p.steps,
                rev=chosen[i].Revision,edition=LocalFiles.Hash(Write(p)).Substring(0,32).ToLowerInvariant()}).ToArray();
            return Write(new{kind="forestime.training",v=2,plans=items});
        }

        // 只读摘要不含动作、标题、备注、关联 ID 或未核对条目。缺少自报时长的练习只计次数。
        internal static string Days(ExerciseJournal book,DateTime first,DateTime last)
        { return DayFile(book,first,last,true); }
        internal static string DayFile(ExerciseJournal book,DateTime first,DateTime last,bool legacy)
        {
            Require(!book.Damaged&&last.Date>=first.Date&&(last.Date-first.Date).Days<366&&last.Date<=DateTime.Today);
            var days=book.Entries.Where(r=>r.Practiced&&r.Day>=first.Date&&r.Day<=last.Date)
                .GroupBy(r=>r.Day).OrderBy(g=>g.Key)
                .Select(g=>new{day=LocalFiles.Day(g.Key),done=g.Count(r=>r.Outcome=="done"),partial=g.Count(r=>r.Outcome=="partial"),
                    minutes=g.Sum(r=>r.Minutes??0),timed=g.Count(r=>r.Minutes.HasValue)}).ToArray();
            if(!legacy)return Write(new{kind="forestime.activity.days",v=2,from=LocalFiles.Day(first),through=LocalFiles.Day(last),days});
            return days.Length==0?"":Write(new{kind="forestime.activity.days",v=Version,days});
        }

        internal sealed class Part
        {
            internal string Id;
            internal int Sets,Seconds,Played,Skipped;
        }
        internal sealed class Receipt
        {
            internal ExerciseEntry Row;
            internal Part[] Parts;
            internal string Stamp,Issue,Existing;
            internal ActivityPlan Plan;
            internal bool Allowed {get{return Issue==null;}}
            internal bool OtherDay {
                get {return Plan!=null&&(Row.Day<Plan.Date||Plan.When!="next"&&Row.Day>Plan.LastDay);}
            }
        }

        // 这三类文件只含固定 ASCII 枚举、整数字段和窄格式 ID。先检查 JSON 结构及重复字段，
        // 再逐字段确认类型和范围，避免反序列化器将缺失、浮点或字符串当成有效计数。
        static int FieldCount(object o)
        {
            var map=o as Dictionary<string,object>;
            if(map!=null)return map.Count+map.Values.Sum(v=>FieldCount(v));
            var a=o as object[];
            return a==null?0:a.Sum(v=>FieldCount(v));
        }
        static Dictionary<string,object> Object(object o,params string[] keys)
        {
            var map=o as Dictionary<string,object>;
            Require(map!=null&&map.Count==keys.Length&&keys.All(k=>map.ContainsKey(k)));
            return map;
        }
        static object[] ListOf(object o,int max)
        {
            var a=o as object[];
            Require(a!=null&&a.Length>0&&a.Length<=max);
            return a;
        }
        static int Count(object o,int max,int min=0)
        {
            Require(o is int&&(int)o>=min&&(int)o<=max);
            return (int)o;
        }
        static long Large(object o,long min,long max)
        {
            Require(o is int||o is long);
            long v=o is int?(int)o:(long)o;
            Require(v>=min&&v<=max);
            return v;
        }
        static Receipt ParseRow(object raw,DateTime nowUtc,CoachHost host,HashSet<string> allowed,Dictionary<string,string[]> catalog)
        {
            var map=Object(raw,"eventId","planId","stamp","started","ended","offset","playedMs","steps","outcome","confirmed","minutes");
            var result=new Receipt();
            string eventId=map["eventId"] as string,plan=map["planId"] as string,stamp=map["stamp"] as string;
            Require(Key.IsMatch(eventId??"")&&((plan==""&&stamp=="")||Key.IsMatch(plan??"")&&Key.IsMatch(stamp??"")));
            long start=Large(map["started"],946684800000L,4102444800000L);
            long end=Large(map["ended"],start,start+86400000L);
            int offset=Count(map["offset"],840,-840);
            long played=Large(map["playedMs"],0,Math.Min(end-start+2000L,86400000L));
            if(end>(nowUtc.AddMinutes(5).Ticks-Epoch)/TimeSpan.TicksPerMillisecond)result.Issue="clock";
            var parts=new List<Part>();
            foreach(var item in ListOf(map["steps"],6)){
                var m=Object(item,"id","v","n","seconds","played","skipped");
                string key=m["id"] as string;
                Require(MoveKey.IsMatch(key??"")&&!parts.Any(p=>p.Id==key));
                int sets=Count(m["n"],3,1),seconds=Count(m["seconds"],1500,1);
                var part=new Part{Id=key,Sets=sets,Seconds=seconds,Played=Count(m["played"],sets),Skipped=Count(m["skipped"],sets)};
                Require(part.Played+part.Skipped<=sets);
                var spec=host.FindClip(key);
                if(Count(m["v"],100000,1)!=Version||spec==null||!allowed.Contains(key)||!catalog.ContainsKey(key)||
                    !new[]{85,100,115,130,145,160,180,200}.Any(speed=>(spec.DemoMs(speed)+999)/1000==seconds))
                    result.Issue="version";
                parts.Add(part);
            }
            if(result.Issue!=null)return result;
            Require(played<=parts.Sum(p=>p.Sets*p.Seconds)*1000L);
            int total=parts.Sum(p=>p.Sets),finished=parts.Sum(p=>p.Played),skipped=parts.Sum(p=>p.Skipped);
            string outcome=map["outcome"] as string;
            Require(ExerciseJournal.Outcomes.Contains(outcome));
            int confirmed=Count(map["confirmed"],total);
            int? minutes=map["minutes"]==null?(int?)null:Count(map["minutes"],1440,1);
            if(outcome=="done")Require(confirmed==total);
            else if(outcome!="partial")Require(confirmed==0&&!minutes.HasValue);
            var kinds=parts.Select(p=>catalog[p.Id][1]).Distinct().ToArray();
            result.Parts=parts.ToArray();
            result.Stamp=stamp;
            result.Row=new ExerciseEntry{
                Id="mobile:"+eventId,PlanId=plan,Source="standalone",StartedUtc=Epoch+start*TimeSpan.TicksPerMillisecond,
                EndedUtc=Epoch+end*TimeSpan.TicksPerMillisecond,ZoneOffset=offset,Kind=kinds.Length==1?kinds[0]:"mixed",
                ClipId=String.Join(",",parts.SelectMany(p=>Enumerable.Repeat(p.Id,p.Sets))),
                PlannedSteps=total,PlayedSteps=finished,SkippedSteps=skipped,PlayedMs=played,Outcome=outcome,
                ConfirmedSteps=confirmed,Minutes=minutes,Note="",Edited=true,
                MobileSteps=String.Join(",",parts.Select(p=>Version+"/"+p.Seconds+"/"+p.Played+"/"+p.Skipped)),
                Playback=finished==total?"played":finished+skipped==total?"skipped":"interrupted"
            };
            return result;
        }
        internal static List<Receipt> Preview(string json,DateTime nowUtc,CoachHost host,HashSet<string> allowed,
            Dictionary<string,string[]> catalog,Func<string,ActivityPlan> find,ExerciseJournal journal,Func<CoachClipSpec,string> name)
        {
            Require(host.TrainingEnabled&&!journal.Damaged&&!String.IsNullOrWhiteSpace(json)&&LocalFiles.Utf8.GetByteCount(json)<=MaxBytes);
            if(json[0]=='\uFEFF')json=json.Substring(1);
            Require(!json.Contains("__type")&&Regex.IsMatch(json,@"\A[a-zA-Z0-9""\-\.\[\]\{\},:\s]+\z"));
            var graph=Codec().DeserializeObject(json);
            Require(FieldCount(graph)==json.Count(c=>c==':'));
            var input=Object(graph,"kind","v","entries");
            Require((string)input["kind"]=="forestime.activity"&&Count(input["v"],Version,Version)==Version);
            var existing=journal.Entries;
            var byId=existing.ToDictionary(x=>x.Id);
            var byPlan=existing.Where(e=>!String.IsNullOrEmpty(e.PlanId)).ToLookup(e=>e.PlanId);
            var seen=new HashSet<string>();
            var rows=new List<Receipt>();
            foreach(var o in ListOf(input["entries"],128)){
                Receipt info;
                try{info=ParseRow(o,nowUtc,host,allowed,catalog);}
                catch(InvalidDataException){info=new Receipt{Issue="invalid"};}
                rows.Add(info);
                var row=info.Row;
                if(row==null)continue;
                row.Title=String.Join(" · ",info.Parts.Select(step=>name(host.FindClip(step.Id))));
                if(!seen.Add(row.Id)){info.Issue="repeat";continue;}
                if(byId.ContainsKey(row.Id)){
                    info.Issue="exists";info.Existing=row.Id;continue;
                }
                if(journal.PhoneRemoved(row)){info.Issue="removed";continue;}
                if(row.PlanId.Length==0)continue;
                var p=find(row.PlanId);
                if(p==null||p.Stamp!=info.Stamp||p.Steps.Length!=info.Parts.Length||
                   !p.Steps.Select((s,i)=>info.Parts[i].Id==s.Id&&info.Parts[i].Sets==s.Sets).All(v=>v)||
                   info.Parts.Sum(s=>s.Sets*s.Seconds+(s.Sets-1)*p.Rest)+CoachHost.ReadySeconds+CoachHost.TailSeconds+
                       (info.Parts.Length-1)*CoachHost.GapSeconds>p.BudgetSeconds){
                    info.Issue="stale";continue;
                }
                info.Plan=p;
                row.Title=p.Title;
                var old=byPlan[p.Id].FirstOrDefault();
                if(old!=null){info.Issue="overlap";info.Existing=old.Id;}
            }
            return rows;
        }
    }
}
