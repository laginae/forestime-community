// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Web.Script.Serialization;
using System.Text.RegularExpressions;

namespace Forestime
{
    // 清单只投影用户点选的字段。裸行号可能包含旧版任务文字，跨端只传限定于本任务的稳定摘要。
    internal static class PocketExchange
    {
        internal const string ShareFormat="forestime-plans-day", ReplyFormat="forestime-plans-result";
        internal const int MaxBytes=2*1024*1024;
        static readonly long Epoch=new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc).Ticks;
        static readonly Regex Hex=new Regex(@"\A[0-9a-f]{64}\z");
        static void Require(bool ok){if(!ok)throw new InvalidDataException("Invalid Forestime mobile plan file.");}
        internal static string Origin(SavedState state)
        {
            return LocalFiles.Hash("day-list/v2/"+state.Work.ReviewId);
        }
        internal static string Step(ScheduledPlan p,PlanLink line)
        {
            return LocalFiles.Hash("day-step/v2/"+p.Id+"/"+line.Key);
        }
        internal static string Stamp(ScheduledPlan p)
        {
            // “已勾选”的变动允许两端合并。改名、换项目、重排、调整估时或修改原始清单后需重新导出。
            var q=p.Copy();q.Checked=null;q.Completed=null;
            return LocalFiles.Hash(LocalFiles.Json(q));
        }
        internal sealed class Pick
        {
            internal ScheduledPlan Plan;
            internal List<PlanLink> Lines=new List<PlanLink>();
            internal string Expected;
        }
        internal static string Encode(SavedState state,DateTime day,IEnumerable<Pick> selected)
        {
            var list=selected.ToList();
            Require(list.Count>0&&list.Count<=200&&list.Sum(p=>p.Lines.Count)<=2500);
            var items=new List<object>();
            foreach(var row in list){
                var p=state.Planner.Find(row.Plan.Id);
                Require(p!=null&&!p.Done&&!p.Milestone&&p.In(new PlanPeriod(day,PlanScale.Day))&&row.Expected==LocalFiles.Json(p));
                var available=(p.Lines??new List<PlanLink>()).ToDictionary(x=>x.Key);
                Require(row.Lines.Count<=500&&row.Lines.All(x=>available.ContainsKey(x.Key)&&available[x.Key].Label==x.Label&&x.Label.Length<=400));
                items.Add(new{p.Id,Stamp=Stamp(p),p.Title,p.Category,Minutes=p.SessionMinutes,
                    Steps=row.Lines.Select(l=>new{Key=Step(p,l),Text=l.Label}).ToArray()});
            }
            var json=new JavaScriptSerializer{MaxJsonLength=MaxBytes,RecursionLimit=12};
            string text=json.Serialize(new{Format=ShareFormat,Version=2,Day=LocalFiles.Day(day),Origin=Origin(state),Plans=items});
            Require(LocalFiles.Utf8.GetByteCount(text)<=MaxBytes);
            return text;
        }
        internal sealed class Packet
        {
            public string Format{get;set;}
            public int Version{get;set;}
            public string Origin{get;set;}
            public List<Report> Reports{get;set;}
        }
        internal sealed class Report
        {
            public string Id{get;set;}
            public string Stamp{get;set;}
            public bool Done{get;set;}
            public string[] Checked{get;set;}
            public List<Session> Sessions{get;set;}
        }
        internal sealed class Session
        {
            public string Id{get;set;}
            public int Category{get;set;}
            public int Status{get;set;}
            public List<Span> Work{get;set;}
        }
        internal sealed class Span
        {
            public long Start{get;set;}
            public long End{get;set;}
        }
        internal static Packet Decode(string text,SavedState state,DateTime nowUtc)
        {
            Require(!String.IsNullOrWhiteSpace(text)&&LocalFiles.Utf8.GetByteCount(text)<=MaxBytes);
            var item=new JavaScriptSerializer{MaxJsonLength=MaxBytes,RecursionLimit=12}.Deserialize<Packet>(text);
            Require(item!=null&&item.Format==ReplyFormat&&item.Version==2&&item.Origin==Origin(state)&&item.Reports!=null&&item.Reports.Count>0&&item.Reports.Count<=200);
            var seen=new HashSet<string>();
            int steps=0,runs=0,slices=0;
            foreach(var report in item.Reports){
                Require(report!=null&&CloudData.GuidKey(report.Id)&&seen.Add(report.Id)&&Hex.IsMatch(report.Stamp??"")&&report.Checked!=null&&report.Sessions!=null);
                steps+=report.Checked.Length;runs+=report.Sessions.Count;
                Require(steps<=2500&&runs<=600&&report.Checked.Length<=500&&report.Checked.All(k=>Hex.IsMatch(k??""))&&
                    report.Checked.Distinct().Count()==report.Checked.Length);
                foreach(var r in report.Sessions){
                    Require(r!=null&&r.Category>=0&&r.Category<4&&r.Status>=0&&r.Status<=3&&
                        Regex.IsMatch(r.Id??"",@"\Ar_[a-zA-Z0-9_]{6,120}\z")&&seen.Add(r.Id)&&r.Work!=null&&r.Work.Count>0);
                    slices+=r.Work.Count;Require(slices<=6000);
                    long end=0,total=0;
                    foreach(var s in r.Work){
                        Require(s!=null&&s.Start>=946684800000L&&s.End<=(nowUtc.AddMinutes(5).Ticks-Epoch)/10000&&
                            s.Start>=end&&s.End>s.Start&&s.End-s.Start<=100L*3600000);
                        end=s.End;total+=s.End-s.Start;
                    }
                    Require(total<=100L*3600000);
                }
            }
            return item;
        }

        internal sealed class Delta
        {
            internal ScheduledPlan Before,After;
            internal string BeforeStamp,AfterStamp;
            internal readonly List<string> Labels=new List<string>();
            internal readonly List<WorkSpan> Spans=new List<WorkSpan>();
            internal readonly List<TaskEntry> Rounds=new List<TaskEntry>();
            internal bool Stale,Close;
            internal int Repeated;
            internal bool Pending {get{return !Stale&&(Close||Labels.Count>0||Rounds.Count>0);}}
            internal string Fingerprint()
            {
                return LocalFiles.Hash(BeforeStamp+"|"+AfterStamp+"|"+LocalFiles.Json(Rounds)+"|"+LocalFiles.Json(Spans));
            }
        }

        static DateTime Utc(long stamp)
        {
            return new DateTime(checked(stamp*10000L+Epoch),DateTimeKind.Utc);
        }
        // 以桌面统计时区拆段；跨午夜和夏令时变动均按实际 UTC 间隔计时。
        static void Split(List<WorkSpan> dest,WorkStatistics stats,string noteId,int category,long start,long end)
        {
            var a=Utc(start);var stop=Utc(end);
            while(a<stop){
                var current=stats.LocalMoment(a);
                var last=stop;
                if(stats.LocalMoment(stop.AddTicks(-1)).Date!=current.Date){
                    long low=a.Ticks,high=stop.Ticks;
                    while(high-low>1){
                        long mid=low+(high-low)/2;
                        if(stats.LocalMoment(new DateTime(mid,DateTimeKind.Utc)).Date==current.Date)low=mid;
                        else high=mid;
                    }
                    last=new DateTime(high,DateTimeKind.Utc);
                }
                string id=LocalFiles.Hash("pocket-span/"+noteId+"/"+a.Ticks.ToString(CultureInfo.InvariantCulture)).Substring(0,32);
                dest.Add(new WorkSpan{Id=id,TaskId=noteId,Category=category,Species=stats.SpeciesFor(category),
                    Start=a.Ticks,End=last.Ticks,Day=LocalFiles.Day(current.Date),EndDay=LocalFiles.Day(stats.LocalMoment(last).Date)});
                a=last;
            }
        }

        internal static List<Delta> Preview(SavedState state,WorkStatistics stats,Packet packet)
        {
            Require(packet.Origin==Origin(state));
            var result=new List<Delta>();
            var notes=new HashSet<string>(state.Notebook.Entries.Select(n=>n.Id));
            var occupied=new HashSet<string>(state.Work.Timeline.Spans.Values.Select(s=>s.TaskId));
            foreach(var report in packet.Reports){
                var p=state.Planner.Find(report.Id);
                var delta=new Delta{Before=p};result.Add(delta);
                if(p==null||p.Milestone||Stamp(p)!=report.Stamp){delta.Stale=true;continue;}
                delta.BeforeStamp=LocalFiles.Json(p);
                delta.After=p.Copy();
                var lines=(p.Lines??new List<PlanLink>()).ToDictionary(x=>Step(p,x));
                foreach(string token in report.Checked){
                    PlanLink line;
                    if(!lines.TryGetValue(token,out line)){delta.Stale=true;break;}
                    if(delta.After.Checked==null)delta.After.Checked=new List<string>();
                    if(!delta.After.Checked.Contains(line.Key)){
                        delta.After.Checked.Add(line.Key);delta.Labels.Add((p.Lines.IndexOf(line)+1)+" · "+line.Label);
                    }
                }
                if(delta.Stale)continue;
                if(!p.Done&&report.Done){delta.Close=true;delta.After.Completed=LocalFiles.Day(DateTime.Today);}
                Require(delta.After.Valid());
                delta.AfterStamp=LocalFiles.Json(delta.After);
                foreach(var r in report.Sessions){
                    string id=LocalFiles.Hash("pocket-round/v2/"+r.Id).Substring(0,32);
                    if(notes.Contains(id)||occupied.Contains(id)){delta.Repeated++;continue;}
                    var note=new TaskEntry{Id=id,PlannerId=p.Id,TaskName=p.Title,ExplicitName=true,Plan="",Result="",
                        Mode=TimerMode.Countdown,StartCategory=r.Category,Outcome=NoteOutcome.Finished,Achievement=(WorkResult)r.Status,
                        Started=stats.LocalMoment(Utc(r.Work[0].Start)),Ended=stats.LocalMoment(Utc(r.Work.Last().End)),
                        WorkTicks=r.Work.Sum(s=>s.End-s.Start)*10000L};
                    foreach(var s in r.Work)Split(delta.Spans,stats,id,r.Category,s.Start,s.End);
                    delta.Rounds.Add(note);
                }
                Require(delta.Spans.All(s=>s.Valid()&&!state.Work.Timeline.Spans.ContainsKey(s.Id)));
            }
            return result;
        }
        internal static long Extra(SavedState state,IEnumerable<Delta> changes)
        {
            var spans=state.Work.Timeline.Spans.Values.ToList();
            var added=changes.SelectMany(x=>x.Spans).ToList();
            if(added.Count==0)return 0;
            // 同一时刻若两端工作重叠，重用桌面时间线裁决设置。休息冲突也在预览里体现。
            var all=new WorkTimeline{Legacy=state.Work.Timeline.Legacy,Choices=state.Work.Timeline.Choices,
                Coverage=state.Work.Timeline.Coverage,Spans=spans.Concat(added).ToDictionary(s=>s.Id)};
            return all.ResolveIntervals(all.Spans.Values,new Dictionary<string,WorkOverlap>()).Where(x=>x.Span.Category>=0).Sum(x=>x.End-x.Start)
                -state.Work.Timeline.ResolveIntervals(spans,new Dictionary<string,WorkOverlap>()).Where(x=>x.Span.Category>=0).Sum(x=>x.End-x.Start);
        }
    }
}
