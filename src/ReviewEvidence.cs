// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Forestime
{
    // 事实始终由时段账本、用户填写的记录及本机计划生成。远端只返回行动和验收建议。
    internal sealed class ReviewEvidence
    {
        internal string Ledger, Estimates, Extract, Scope, Distribution, Allocation, DailyRows;
        internal long Work, Linked, Rest;
        internal int Covered, Days, Finished, Done, Checked, Planned, Trees;
        internal bool HasTimeline;
        internal static string Span(long ticks)
        {
            if(ticks>0&&ticks<TimeSpan.TicksPerSecond)return "不足 1 秒";
            long seconds=ticks/TimeSpan.TicksPerSecond;
            return (seconds/60).ToString(CultureInfo.InvariantCulture)+" 分钟"+(seconds%60>0?" "+(seconds%60)+" 秒":"");
        }
        static string Clean(string value,int max)
        {
            // 记录里手写的“[任务2]”不能变成另一条记录的可点击引文。
            return Regex.Replace(DigestFacts.Clip(value??"",max),@"[\s\p{Cc}]+"," ").Trim().Replace("[","〔").Replace("【","〔").Replace("**","﹡﹡");
        }
        internal static string Fingerprint(TaskEntry row)
        {
            return LocalFiles.Hash(LocalFiles.Json(row));
        }
        internal static string Cite(int index){return "[任务"+index.ToString(CultureInfo.InvariantCulture)+"]";}
        static string Num(decimal value){return value.ToString("0.##",CultureInfo.InvariantCulture);}
        internal static List<WorkSpan> InPeriod(WorkRecords records,DateTime from,DateTime through)
        {
            if(records==null||records.Timeline==null||records.Timeline.Spans==null)return new List<WorkSpan>();
            string a=LocalFiles.Day(from),b=LocalFiles.Day(through);
            return records.Timeline.Spans.Values.Where(s=>s.Category>=0&&s.Start<s.End&&
                String.CompareOrdinal(s.Day,a)>=0&&String.CompareOrdinal(s.Day,b)<=0)
                .OrderBy(s=>s.Start).ThenBy(s=>s.End).ToList();
        }
        internal static ReviewEvidence Create(DateTime from,DateTime through,DateTimeOffset snapshot,long total,long rest,
            int covered,int trees,long[] categories,List<TaskEntry> entries,List<TaskEntry> selected,
            List<WorkSpan> spans,int finished,int done,int checks,int planned,bool numbers)
        {
            var e=new ReviewEvidence{Work=total,Rest=rest,Covered=covered,Days=Math.Max(0,(through-from).Days+1),Trees=trees,
                Finished=finished,Done=done,Checked=checks,Planned=planned};
            string days=LocalFiles.Day(from)+(through>from?" 至 "+LocalFiles.Day(through):"");
            e.Scope=days+(through==snapshot.Date?" · 截至 "+snapshot.ToString("HH:mm"):"")+" · 休息覆盖 "+covered+"/"+e.Days+" 天";
            e.Distribution=String.Join("　",Enumerable.Range(0,categories.Length).Where(i=>categories[i]>0)
                .Select(i=>WorkStatistics.CategoryNames[i]+" "+Span(categories[i])));
            e.Ledger="工时 "+Span(total)+"　·　休息 "+(covered>0?Span(rest):"未记录")+"　·　种树 "+trees+" 棵";
            var lookup=spans.Where(s=>!String.IsNullOrEmpty(s.TaskId)).ToLookup(s=>s.TaskId);
            var output=new StringBuilder();
            for(int i=0;i<selected.Count;i++){
                var r=selected[i];
                bool ended=r.Ended.HasValue&&r.Ended.Value.Date<=through&&r.Ended.Value.Date>=from;
                var title=ended?r.Title:TaskEntry.MakeName(r.TaskName,r.Plan,r.Mode);
                long actual=WorkStatistics.UnionTicks(lookup[r.Id]);
                string timing=actual>0?"本期 "+Span(actual):ended&&r.Started.Date>=from&&r.WorkTicks>0?
                    "整轮 "+Span(r.WorkTicks)+"，缺少定位时段":"本期未定位到工时";
                output.Append(Cite(i+1)+" "+Clean(title,60)+"　·　"+timing);
                if(ended&&r.Achievement!=WorkResult.Unspecified)output.Append("　·　自评 "+r.AchievementLabel);
                output.AppendLine();
                if(ended&&!String.IsNullOrWhiteSpace(r.Result))output.AppendLine("补记　"+Clean(r.Result,105));
            }
            e.Extract=numbers?"仅统计，未展开任务文字。":"已展开 "+selected.Count+" / "+entries.Count+
                " 轮，按本期实际时段计时。"+(selected.Count<entries.Count?"未展示的轮次仍计入总工时。":"")+
                (output.Length>0?Environment.NewLine+output.ToString().TrimEnd():"");
            return e;
        }

        internal void Associate(DigestFacts facts,SavedState state)
        {
            var valid=facts.AllRows.Where(t=>!String.IsNullOrWhiteSpace(t.Id)&&t.PlannerId!=null&&state.Planner.Find(t.PlannerId)!=null)
                .GroupBy(t=>t.Id).ToDictionary(g=>g.Key,g=>g.First().PlannerId);
            var indexed=facts.Spans.Where(s=>s.TaskId!=null&&valid.ContainsKey(s.TaskId)).ToList();
            HasTimeline=facts.Spans.Count>0;
            Linked=WorkStatistics.UnionTicks(indexed);
            if(Linked>Work){Allocation="已定位时段与汇总不一致，请先核对工时。";Linked=0;HasTimeline=false;return;}
            Allocation=HasTimeline?"已关联 "+Span(Linked)+"　·　其他或未定位 "+Span(Work-Linked):
                Work>0?"缺少精确时段，暂不拆分关联工时。":"";
            if(facts.Sources.Count==0)return;
            var refs=facts.Sources.Select((t,i)=>new{t.Id,N=i+1}).Where(t=>!String.IsNullOrWhiteSpace(t.Id))
                .GroupBy(t=>t.Id).ToDictionary(g=>g.Key,g=>g.First().N);
            var lines=new List<string>();
            foreach(var group in indexed.GroupBy(s=>valid[s.TaskId])){
                var p=state.Planner.Find(group.Key);
                var shown=group.Where(s=>refs.ContainsKey(s.TaskId)).ToList();
                if(shown.Count==0)continue;
                var indices=shown.Select(s=>refs[s.TaskId]).Distinct().OrderBy(n=>n).ToList();
                string links=String.Join(" ",indices.Select(Cite));
                long sum=WorkStatistics.UnionTicks(shown);
                var label=facts.Sources[indices[0]-1].Label;
                string calc=links+" "+Clean(label.Length>13?label.Substring(13):label,36)+Environment.NewLine+
                    (indices.Count>1?"已列时段合并 ":"已列时段 ")+Span(sum);
                if(p.Estimate.HasValue&&p.Estimate.Value>0){
                    calc+=" · 整项预计 "+Num(p.Estimate.Value)+" 分钟";
                    decimal diff=sum/(decimal)TimeSpan.TicksPerMinute-p.Estimate.Value;
                    if(diff>0)calc+=" · 至少超出 "+Span((long)(diff*TimeSpan.TicksPerMinute));
                    else calc+=" · 已列用时未超出";
                }else calc+=" · 未填整项预计";
                if(shown.Count!=group.Count())calc+="（部分轮次）";
                lines.Add(calc);
            }
            if(lines.Count>0)Estimates=String.Join(Environment.NewLine,lines)+Environment.NewLine+
                "只比较本期展开的时段与整项预计。同一时段只计一次，各计划用时不可直接相加。未超出不表示已完成。";
        }
        internal string Display(bool full)
        {
            var b=new StringBuilder();
            if(full)b.AppendLine("## 本机核算").AppendLine(Scope).AppendLine(Ledger);
            if(!String.IsNullOrEmpty(Allocation))b.AppendLine(Allocation);
            if(!String.IsNullOrEmpty(Distribution))b.AppendLine(Distribution);
            b.AppendLine("结束 "+Finished+" 轮　·　本人标记做完 "+Done+" 轮"+(Planned>0?"　·　已核对事项勾选 "+Checked+" / "+Planned:""));
            if(!String.IsNullOrWhiteSpace(Estimates))b.AppendLine("## 估时对照").AppendLine(Estimates);
            if(!String.IsNullOrWhiteSpace(DailyRows))b.AppendLine("## 逐日投入").AppendLine(DailyRows.TrimEnd());
            b.AppendLine("## 取材范围与记录").Append(Extract);
            return b.ToString();
        }
        internal string Compose(string answer,DigestFacts facts,string provider="MiMo")
        {
            var lines=CheckedAdvice(answer,facts.Sources.Count,facts.Sources);
            return Display(true)+Environment.NewLine+"## "+provider+" 建议 · 待验证"+Environment.NewLine+String.Join(Environment.NewLine,lines);
        }
        static readonly Regex Claim=new Regex(@"[\p{N}\p{Cc}\p{Cf}\[\]【】{}<>#*]|[一二三四五六七八九十百半两]+\s*(分钟|秒|周|小时|天|轮|番茄|次|%|％)|[一二三四五六七八九十百两]+成|超时|时长偏差|低估|高估|花了|耗时|因为|导致|归因|原因是|造成|拖延|疲劳|你已|已经完成|确认完成了|https?:|api.?key|\bsk-",RegexOptions.IgnoreCase);
        static string AdviceText(Dictionary<string,object> x,string key,int source,string title)
        {
            object value;string text=x.TryGetValue(key,out value)?value as string:null;
            if(String.IsNullOrWhiteSpace(text)||text.Length>100)throw new FormatException();
            // 模型有时在正文再写一遍来源。只有与已验过的整数完全相符才视为重复。
            if(source>0){
                string refPattern=@"任务 *"+source.ToString(CultureInfo.InvariantCulture)+@"(?!\d)";
                text=Regex.Replace(text,@"\["+refPattern+@"\]|【"+refPattern+"】|"+refPattern,"该项");
            }
            string probe=Regex.Replace(text,@"[上下每]一(轮|次|周|天)","相邻时段");
            if(!String.IsNullOrEmpty(title)&&title.IndexOfAny(new[]{'「','」','<','>','\n','\r','[',']'})<0)
                probe=probe.Replace("「"+title+"」","原任务");
            if(TextBoundary.Unsafe(text,null))throw new FormatException();
            if(key=="next"){
                // 仅在将来行动的动词短语中容许小数量。原始统计、历史成因和来源编号仍须严格核对。
                probe=Regex.Replace(probe,@"\A(?:请|建议|下次|明天|下周|接下来|可以|先|再)*(?:练习?|做|写|核对|试|测试|阅读|读|复查|整理|列出|记录|修改|复习|检查)(?:[一二两三四五六七八九十]|10|[1-9])(?:次|遍|行|条|页|段|项|组)","行动");
                probe=Regex.Replace(probe,@"\A(?:请|建议|下次|明天|下周|接下来|可以|先|再)*分[二两三四五六七2-7]天(?=核对|检查|撰写|整理|复习|完成|处理|修改|阅读|练习)","分天");
                probe=Regex.Replace(probe,@"\A(?:请|建议|先|再)*(检查|复查|核对|排查|分析|记录)超时(?=原因|风险|情况|提示|记录|任务)","排查逾期");
            }
            if(Claim.IsMatch(probe))throw new FormatException();
            return text.Trim().TrimEnd('。');
        }
        internal static List<string> Advice(string answer,int count){return CheckedAdvice(answer,count,null);}
        // 现有报告已经包含格式固定的建议。只认本机生成的最后一节，并重新执行原始字段检查。
        // 不从任务摘录、选区或未校验的模型片段创建计划，也不额外持久化一份报告。
        internal sealed class ActionCard
        {
            internal string Next,Test;
            internal int Source;
        }
        internal static List<ActionCard> SavedCards(DigestReport report)
        {
            var cards=new List<ActionCard>();
            if(report==null||report.EvidenceVersion!=1||String.IsNullOrWhiteSpace(report.Text))return cards;
            var text=report.Text.Replace("\r\n","\n");
            const string marker=" 建议 · 待验证\n";
            int header=text.LastIndexOf(marker,StringComparison.Ordinal);
            if(header<0)return cards;
            int lineStart=text.LastIndexOf('\n',header);
            if(lineStart<0||header-lineStart>64||!text.Substring(lineStart+1,header-lineStart-1).StartsWith("## ",StringComparison.Ordinal))return cards;
            string[] rows=text.Substring(header+marker.Length).TrimEnd().Split('\n');
            if(rows.Length<1||rows.Length>4)return cards;
            int count=report.Sources==null?0:report.Sources.Count;
            foreach(var row in rows){
                if(row.Length>248)continue;
                var r=Regex.Match(row,@"\A(?:\[任务([1-9][0-9]{0,4})\]|本期统计)　建议(.{2,100})。验收时看(.{2,100})。\z");
                if(!r.Success)continue;
                int idx=r.Groups[1].Success?Int32.Parse(r.Groups[1].Value,CultureInfo.InvariantCulture):0;
                if(idx>count||count>0&&idx==0||idx>0&&(report.NumbersOnly||report.Sources[idx-1]==null))continue;
                string label=idx==0?null:report.Sources[idx-1].Label;
                string title=label!=null&&label.Length>13?label.Substring(13):null;
                try{
                    var fields=new Dictionary<string,object>{{"next",r.Groups[2].Value},{"check",r.Groups[3].Value}};
                    string next=AdviceText(fields,"next",idx,title),test=AdviceText(fields,"check",idx,title);
                    if(next.Length<2||test.Length<2||next.Contains("。验收时看")||cards.Exists(c=>c.Next==next)||cards.Count>=3)continue;
                    cards.Add(new ActionCard{Next=next,Test=test,Source=idx});
                }catch(FormatException){ }
            }
            return cards;
        }
        internal static List<string> CheckedAdvice(string answer,int count,IList<ReportTask> sources)
        {
            try{
                if(String.IsNullOrWhiteSpace(answer)||answer.Length>6040)throw new FormatException();
                answer=answer.Trim();
                var fence=Regex.Match(answer,@"\A```(?:json)?\s*(\{[\s\S]+\})\s*```\z",RegexOptions.IgnoreCase);
                if(fence.Success)answer=fence.Groups[1].Value;
                var j=new JavaScriptSerializer{MaxJsonLength=6000,RecursionLimit=6};
                var doc=j.DeserializeObject(answer) as Dictionary<string,object>;
                object raw;
                if(doc==null||doc.Count!=1||!doc.TryGetValue("actions",out raw))throw new FormatException();
                var array=raw as object[];
                if(array==null||array.Length<1||array.Length>3)throw new FormatException();
                var result=new List<string>();
                var used=new HashSet<string>(StringComparer.Ordinal);
                int omitted=0;
                foreach(var row in array){
                    var x=row as Dictionary<string,object>;
                    object v;
                    if(x==null||x.Count!=3||!x.TryGetValue("source",out v)||!(v is int))throw new FormatException();
                    int idx=(int)v;
                    if(idx<0||idx>count||count>0&&idx==0)throw new FormatException();
                    string label=idx>0&&sources!=null&&idx<=sources.Count?sources[idx-1].Label:null;
                    string title=label!=null&&label.Length>13?label.Substring(13):null;
                    try{
                        string action=AdviceText(x,"next",idx,title),test=AdviceText(x,"check",idx,title);
                        if(action.Length<2||test.Length<2||!used.Add(action))throw new FormatException();
                        result.Add((idx>0?Cite(idx):"本期统计")+"　建议"+action+"。验收时看"+test+"。");
                    }catch(FormatException){omitted++;}
                }
                if(result.Count==0)throw new FormatException();
                if(omitted>0)result.Add("已略过 "+omitted+" 条无法核对的建议。");
                return result;
            }catch(Exception ex){
                if(!(ex is FormatException||ex is ArgumentException||ex is InvalidOperationException||ex is OverflowException))throw;
                throw new MimoProblem("建议的格式、数字或引用无法核对，未替换旧报告。可先查看本机依据。");
            }
        }
    }
}
