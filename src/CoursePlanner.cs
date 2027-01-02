// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Forestime
{
    // 对话只在当前窗口内保留。日期、自由输入和本机档案不进入 MiMo 的选课请求。
    internal sealed class CoursePlanner
    {
        internal static readonly string[] Goals={"mobility","strength","cardio","calm"};
        internal static readonly string[] GearKeys={"seat","band","loop","wall","ring","mat"};
        internal static readonly int[] Budgets={45,60,180,300,600,900,1500};
        internal static readonly int[] Gaps={5,10,15,20,30,45,60};
        internal int Budget,Sessions=1,RequestedSeconds;
        internal DateTime Day;
        internal string Goal,Gear,Focus,When;
        internal DateTime[] Dates;
        internal bool InvalidBudget,InvalidCount,InvalidDate;
        internal CoursePlanner Weekend;
        internal CoursePlanner(DateTime day)
        {
            Day=day.Date<DateTime.Today?DateTime.Today:day.Date;
            When="date";
        }
        internal static string Pack(IEnumerable<string> set)
        {
            var result=String.Join(",",GearKeys.Where(set.Contains));
            return result.Length>0?result:"none";
        }
        internal static bool ValidGear(string input)
        {
            return input!=null && input.Length<=48 && input==Pack(input.Split(','));
        }
        internal static string Required(string id)
        {
            switch(id){
                case "band-seated": case "band-knee-extend": case "band-march": case "band-loop-step":return "seat,loop";
                case "band-side-tap": case "band-hip-back": return "seat,loop,wall";
                case "band-rotation": case "band-open": case "band-low-pull-proto": return "band";
                case "ring-gentle-squeeze-proto":return "seat,ring";
                case "floor-pushup-standard-proto": case "floor-pushup-modified-proto":return "mat";
                case "wall-pushup-proto":case "wall-heel-rise":return "wall";
            }
            return id.StartsWith("band-",StringComparison.Ordinal)?"seat,band":
                   id.StartsWith("seated-",StringComparison.Ordinal)?"seat":"none";
        }
        internal static bool Supported(string id,string gear)
        {
            var required=Required(id);
            return required=="none" || required.Split(',').All(x=>gear.Split(',').Contains(x));
        }
        static int Number(string raw)
        {
            int n;
            if(Int32.TryParse(raw,out n))return n;
            var word=Array.IndexOf(new[]{"zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve"},raw);
            if(word>=0)return word;
            raw=raw.Replace("两","二");
            if(raw.Contains("十")){
                var pieces=raw.Split('十');
                return (pieces[0]==""?1:Number(pieces[0]))*10+(pieces[1]==""?0:Number(pieces[1]));
            }
            return "〇一二三四五六七八九".IndexOf(raw,StringComparison.Ordinal);
        }
        const string Num=@"(?<![0-9])([0-9]{1,5}|[一二两三四五六七八九十]{1,3}|\b(?:one|two|three|four|five|six|seven|eight|nine|ten))\s*";
        static bool Has(string text,string pattern){return Regex.IsMatch(text,pattern,RegexOptions.CultureInvariant);}
        internal void Parse(string line)
        {
            if(String.IsNullOrWhiteSpace(line))return;
            string text=line.Trim().ToLowerInvariant();
            if(text.Length>500)text=text.Substring(0,500);
            // 复合安排分开解析。周末的「完整」和器材约束不能误加给工作日。
            var weekend=Regex.Match(text,@"(?:周末|weekend)");
            if(weekend.Success && Has(text.Substring(0,weekend.Index),@"工作日|平日|weekdays?") &&
                Has(text.Substring(weekend.Index),"太极|八段锦|站桩|tai[- ]?chi|baduanjin|brocade|standing meditation")){
                string first=text.Substring(0,weekend.Index);
                string second=text.Substring(weekend.Index);
                Weekend=null;
                Parse(first);
                var end=new PlanPeriod(Day,PlanScale.Week).End;
                var day=Day==end?end:end.AddDays(-1);
                if(day<DateTime.Today)day=DateTime.Today;
                Weekend=new CoursePlanner(day);
                Weekend.Parse(Regex.Replace(second,@"周末|weekend",""));
                Weekend.SetDay(day);
                // 一句「有长带」可供工作日选择，未点名长带的传统功法仍保持徒手。
                if(Gear==null && !String.IsNullOrEmpty(Weekend.Gear)&&Weekend.Gear!="none"){
                    Gear=Weekend.Gear;
                    Weekend.Gear="none";
                }
                if(Goal==null && Has(first,"短练|短休|短运动|short workout|short break"))Goal="mobility";
                return;
            }
            if(Weekend!=null){
                if(Has(text,"取消周末|去掉周末|skip weekend|remove weekend")){Weekend=null;return;}
                if(weekend.Success||Pending==Weekend){
                    var day=Weekend.Day;
                    Weekend.Parse(Regex.Replace(text,@"周末|weekend",""));
                    Weekend.SetDay(day);
                    return;
                }
            }
            text=Regex.Replace(text,@"(?:一分半(?:钟)?|一个半分钟)","90秒");
            var time=Regex.Match(text,Num+@"(分钟|分(?!钟)|秒钟?|min(?:ute)?s?\b|sec(?:ond)?s?\b|[ms]\b)");
            if(time.Success){
                var sec=Number(time.Groups[1].Value)*(Has(time.Groups[2].Value,"^秒|^s")?1:60);
                RequestedSeconds=sec;
                Budget=Budgets.Where(x=>x<=sec).LastOrDefault();
                InvalidBudget=Budget==0;
            }
            else if(Has(text,@"短练|短休|short break|short workout")){RequestedSeconds=Budget=180;InvalidBudget=false;}
            else if(Has(text,@"短一点|缩短|短一些|更短|shorter")&&Budget>0){
                Budget=Budgets.Last(x=>x<=Budget && (x==45||x<Budget));
                RequestedSeconds=Budget;
            }
            ParseSchedule(text);
            var signals=Regex.Replace(text,@"(?:不要|不做|不练|取消|避开|avoid |skip )\s*(?:八段锦|太极|站桩|力量|有氧|[a-z]+)"," ");
            string goal=null,focus=null;
            if(Has(signals,@"八段锦|baduanjin|brocade")){
                goal="calm";
                focus=Has(signals,"完整|整套|全套|full")?"baduanjin-full":"baduanjin";
            }
            else if(Has(signals,@"太极|tai[- ]?chi")){goal="calm";focus="tai-chi-24";}
            else if(Has(signals,@"站桩|standing meditation")){goal="calm";focus="standing-pole";}
            else if(Has(signals,@"力量|抗阻|肌力|strength|resistance training"))goal="strength";
            else if(Has(signals,@"有氧|活力|踏步|燃脂|心肺|提神|cardio|energy|march"))goal="cardio";
            else if(Has(signals,@"拉伸|伸展|舒展|活动|松动|肩|颈|手腕|前臂|上背|久坐|mobility|stretch|shoulder|wrist|forearm")){
                goal="mobility";
                if(Has(signals,"肩|颈|上背|shoulder"))focus="shoulder";
                else if(Has(signals,"手腕|前臂|wrist|forearm"))focus="wrist";
            }
            else if(Has(signals,@"调息|调身|放松|静心|舒缓|沉静|calm|relax|wind down|quiet practice"))goal="calm";
            if(goal!=null){Goal=goal;Focus=focus;}
            if(Has(text,"不要|不做|不练|避开|avoid |skip ") && signals!=text && goal==null){Goal=Focus=null;}
            ParseGear(text);
        }

        void ParseSchedule(string text)
        {
            DateTime today=DateTime.Today;
            var count=Regex.Match(text,Num+@"(?:次|场|节|sessions?\b|times?\b|days?\b)");
            bool next=Has(text,@"下次休息|下一次.{0,3}休息|下个休息|next break");
            bool week=Has(text,@"本周|这周|下周|每周|一周|this week|next week|a week|per week|weekly");
            bool future=Has(text,@"下周|下星期|下个星期|next (?:week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)");
            var baseDay=future?new PlanPeriod(today,PlanScale.Week).End.AddDays(1):today;
            if(count.Success){
                Sessions=Number(count.Groups[1].Value);
                InvalidCount=Sessions<1||Sessions>7;
                Dates=null;
                if(!InvalidCount&&Sessions>1)When="week";
            }
            else if(Has(text,@"\btwice\b")){
                Sessions=2;Dates=null;When="week";InvalidCount=false;
            }
            if(week){
                When="week";Dates=null;Day=baseDay;InvalidDate=false;
            }
            if(Has(text,@"当周任选|any day that week")){
                When="week";Dates=null;
            }
            if(next){
                When="next";Day=today;Dates=null;Sessions=1;InvalidCount=InvalidDate=false;
                return;
            }
            var explicitDay=Regex.Match(text,@"(?<!\d)(20[0-9]{2}-[0-9]{2}-[0-9]{2})(?!\d)");
            if(explicitDay.Success){
                var parsed=PlanPeriod.Parse(explicitDay.Groups[1].Value);
                InvalidDate=!parsed.HasValue||parsed.Value<today;
                if(!InvalidDate)SetDay(parsed.Value);
            }
            else if(Has(text,"后天|day after tomorrow"))SetDay(today.AddDays(2));
            else if(Has(text,"明天|明日|tomorrow"))SetDay(today.AddDays(1));
            else if(Has(text,"今天|今日|today"))SetDay(today);
            else {
                var chosen=new SortedSet<int>();
                foreach(Match group in Regex.Matches(text,@"(?:周|星期|礼拜)([一二三四五六日天、和与]+)(?![次天分钟秒])"))
                    foreach(char c in group.Groups[1].Value){
                        int i="一二三四五六日".IndexOf(c=='天'?'日':c);
                        if(i>=0)chosen.Add(i);
                    }
                string[] days={"monday","tuesday","wednesday","thursday","friday","saturday","sunday"};
                for(int i=0;i<7;i++)if(text.Contains(days[i]))chosen.Add(i);
                if(Has(text,"工作日|平日|weekdays?"))chosen.UnionWith(Enumerable.Range(0,5));
                if(Has(text,"周末|weekend")){chosen.Add(5);chosen.Add(6);}
                if(chosen.Count>0 || Has(text,"每天|每日|daily|every day")){
                    if(chosen.Count==0)chosen.UnionWith(Enumerable.Range(0,7));
                    var start=new PlanPeriod(baseDay,PlanScale.Week).Start;
                    var ds=chosen.Select(i=>start.AddDays(i)).Where(x=>x>=today).ToArray();
                    if(ds.Length==0&&!week)ds=chosen.Select(i=>start.AddDays(i+7)).ToArray();
                    if(ds.Length==0){InvalidDate=true;return;}
                    if(ds.Length>0){
                        if(Has(text,"周末|weekend")&&!Has(text,"工作日|平日|weekdays?|周末两天|both days")&&!count.Success)
                            ds=ds.Take(1).ToArray();
                        if(count.Success&&Sessions>0&&Sessions<ds.Length)ds=ds.Take(Sessions).ToArray();
                        SetDay(ds[0]);Dates=ds;Sessions=ds.Length;
                    }
                }
            }
        }
        internal void SetDay(DateTime day)
        {
            When="date";Day=day;Dates=null;Sessions=1;InvalidCount=InvalidDate=false;
        }
        void ParseGear(string text)
        {
            bool none=Has(text,@"徒手|无器械|不用器械|不用装备|无设备|不借助|无器材|无装备|没(?:有)?器械|没(?:有)?器材|不带器材|bodyweight|no (?:gear|equipment)|without equipment");
            var have=new HashSet<string>();
            if(!none && Gear!=null && !Has(text,@"只有|只用|换成|改成|only "))have.UnionWith(Gear.Split(','));
            string[] words={@"椅|座位|坐姿|chair|seat",@"长(?:弹力)?带|long band",@"环(?:形)?(?:弹力)?带|圈带|loop band",@"墙|wall",@"握力圈|grip ring",@"地垫|瑜伽垫|\bmat\b"};
            bool found=none;
            for(int i=0;i<words.Length;i++){
                var match=Regex.Match(text,@"(?:(没(?:有)?|不用|不带|不要(?:用)?|无|不想用|没有用|without|no|don['’]t have)\s*(?:稳固(?:的)?|a |an )?)?(?:"+words[i]+")");
                if(!match.Success)continue;
                found=true;
                if(match.Groups[1].Success)have.Remove(GearKeys[i]);
                else if(!none||i==0||i==3)have.Add(GearKeys[i]);
            }
            if(found)Gear=Pack(have);
            if(Goal==null && have.Any(x=>x=="band"||x=="loop"||x=="ring")&&Has(text,"练|workout|train"))Goal="strength";
            if(Goal=="calm"&&Gear==null&&Focus!=null)Gear="none";
        }
        internal string OwnMissing
        {
            get {
                return InvalidDate?"date":InvalidCount?"count":Budget==0?"time":Goal==null?"goal":Gear==null?"gear":null;
            }
        }
        internal CoursePlanner Pending { get { return OwnMissing==null && Weekend!=null&&Weekend.OwnMissing!=null?Weekend:this; } }
        internal string Missing { get { return Pending.OwnMissing; } }
        internal bool Wants(string id)
        {
            if(Focus==null)return false;
            if(Focus=="shoulder")return id=="stand-scapula"||id=="stand-shoulder-rolls"||id=="seated-chest-open";
            if(Focus=="wrist")return id=="seated-wrist-flex"||id=="seated-forearm"||id=="seated-hand-wave"||id=="stand-elbow-curl";
            return id==Focus;
        }

        internal bool ExplicitForm { get { return Focus!=null && Focus!="shoulder" && Focus!="wrist"; } }
        internal DateTime Scheduled(int i){ return Dates!=null?Dates[i]:Day; }
    }
    internal sealed class TrainingChoice
    {
        internal string Id,Title;
        internal int Seconds;
        internal bool Preferred;
    }

    public sealed partial class DesktopController
    {
        static string[] TrainingGoals(bool en)
        {
            return en?new[]{"Mobility","Strength","Light cardio","Mindful movement"}:new[]{"舒展活动","力量练习","轻有氧","静心舒缓"};
        }
        static string[] TrainingGear(bool en)
        {
            return en?new[]{"Stable seat","Long band","Loop band","Wall","Grip ring","Mat"}:new[]{"稳固无轮座椅","长带","环带","实墙","握力圈","地垫"};
        }
        internal string TrainingGearText(string gear)
        {
            var names=TrainingGear(LanguageEnglish);
            return gear=="none"?L("徒手","No gear"):String.Join(L("、",", "),gear.Split(',').Select(x=>names[Array.IndexOf(CoursePlanner.GearKeys,x)]));
        }
        internal List<TrainingChoice> TrainingMenu(CoursePlanner brief)
        {
            var eligible=new HashSet<string>(coachHost.AllowedClipIds(settings,Int64.MaxValue));
            var rows=new List<TrainingChoice>();
            if(!TrainingAvailable || brief.Missing!=null)return rows;
            var gear=brief.Gear.Split(',');
            foreach(var clip in coachHost.Clips){
                string id=clip.ClipId;
                if(!eligible.Contains(id) || !MovementIndex.ContainsKey(id) ||
                    MovementIndex[id][1]!=brief.Goal || !CoursePlanner.Supported(id,brief.Gear))continue;
                if(id=="baduanjin-full" && brief.Focus!=id)continue;
                bool selected=brief.Wants(id);
                // 清楚点名传统功法时，必须包含所选版本。时间不够也不擅自换成短版。
                if(brief.ExplicitForm&&!selected)continue;
                int secs=clip.TotalSeconds(coachHost.PracticePct(id));
                if(secs>brief.Budget)continue;
                var need=CoursePlanner.Required(id);
                bool preferred=brief.Focus!=null ? selected : need!="none" &&
                    (!gear.Any(x=>x=="loop"||x=="band"||x=="ring")||need.Split(',').Any(x=>x=="loop"||x=="band"||x=="ring"));
                rows.Add(new TrainingChoice {Id=id,Title=MovementName(clip),Preferred=preferred,
                    Seconds=secs-CoachHost.ReadySeconds-CoachHost.TailSeconds});
            }
            if(brief.Goal=="strength" && gear.Any(x=>x=="band"||x=="ring"||x=="loop") && !rows.Any(x=>x.Preferred))
                rows.Clear();
            return rows.OrderByDescending(x=>x.Preferred).ThenBy(x=>x.Seconds).ThenBy(x=>x.Id,StringComparer.Ordinal).ToList();
        }

        ActivityPlan[] TrainingSeries(CoursePlanner brief,IEnumerable<ActivityPlanStep> steps)
        {
            var names=TrainingGoals(LanguageEnglish);
            var items=steps.ToArray();
            var label=MovementName(coachHost.FindClip(items[0].Id));
            if(items.Length>1)label=names[Array.IndexOf(CoursePlanner.Goals,brief.Goal)]+" · "+label;
            var p=new ActivityPlan{Day=LocalFiles.Day(brief.Day),When=brief.When,Title=label,Goal=brief.Goal,
                Gear=brief.Gear,Rest=15,BudgetSeconds=brief.Budget,Steps=items};
            int secs;
            if(!ValidateActivityPlan(p,out secs))throw new FormatException();
            return Enumerable.Range(0,brief.Sessions).Select(i=>{
                var row=p.Copy();row.Day=LocalFiles.Day(brief.Scheduled(i));return row;
            }).ToArray();
        }
        internal ActivityPlan[][] LocalTrainingDrafts(CoursePlanner brief)
        {
            var menu=TrainingMenu(brief);
            if(menu.Count==0)return null;
            var main=new List<ActivityPlanStep>();
            int elapsed=CoachHost.ReadySeconds+CoachHost.TailSeconds;
            foreach(var choice in menu){
                int cost=choice.Seconds+(main.Count>0?CoachHost.GapSeconds:0);
                if(elapsed+cost>brief.Budget || main.Count>=4)break;
                if(brief.Goal=="calm" && main.Count>0)break;
                if(brief.Gear!="none" && menu[0].Preferred && !choice.Preferred && brief.Focus==null)break;
                main.Add(new ActivityPlanStep{Id=choice.Id,Sets=1});elapsed+=cost;
            }
            if(brief.Goal!="calm"){
                for(int n=0;n<main.Count;n++){
                    int cost=menu[n].Seconds+15;
                    if(elapsed+cost>brief.Budget)break;
                    main[n].Sets++;elapsed+=cost;
                }
            }
            var alternative=menu[main.Count==1&&main[0].Sets==1&&menu.Count>1?1:0];
            var a=TrainingSeries(brief,main);
            var shorter=main.Sum(x=>x.Sets)>=4&&main.Count>1?
                main.Take(Math.Min(main.Count,2)).Select(x=>new ActivityPlanStep{Id=x.Id,Sets=1}).ToArray():
                new[]{new ActivityPlanStep{Id=alternative.Id,Sets=1}};
            var b=TrainingSeries(brief,shorter);
            // 只有一个动作且无法再缩短时，给一份可择日完成的安排，不虚构第二个动作。
            if(main.Count==1&&main[0].Sets==1&&main[0].Id==alternative.Id)
            {
                if(b.Length>1)b=b.Take(1).ToArray();
                else b[0].When=b[0].When=="week"?"date":"week";
            }
            return AddWeekend(brief,new[]{a,b});
        }

        ActivityPlan[][] AddWeekend(CoursePlanner brief,ActivityPlan[][] drafts)
        {
            if(brief.Weekend==null)return drafts;
            var extra=LocalTrainingDrafts(brief.Weekend);
            if(extra==null)return null;
            // 周末点名的功法不换版本，也不自动换日期。主方案与简练方案都可单独去掉这一场。
            return drafts.Select(x=>x.Concat(extra[0].Select(y=>y.Copy())).ToArray()).ToArray();
        }

        // 先算完准备、动作、换项、重复与收尾，模型只在能完整放下的不同方案间选择。
        sealed class CheckedRoutine
        {
            public string Key;
            public int Seconds;
            public ActivityPlanStep[] Steps;
        }
        List<CheckedRoutine> TrainingPool(CoursePlanner brief)
        {
            var list=TrainingMenu(brief);
            bool priority=list.Any(x=>x.Preferred);
            var choices=list.Where(x=>!priority||x.Preferred).ToList();
            // 指定肩腕可以配合其他舒展。指定器材时优先整场采用该器材。
            if(priority&&brief.Focus!=null&&!brief.ExplicitForm)choices.AddRange(list.Where(x=>!x.Preferred));
            var found=new List<CheckedRoutine>();
            var known=new HashSet<string>();
            for(int i=0;i<choices.Count;i++){
                if(priority&&!choices[i].Preferred)continue;
                int total=CoachHost.ReadySeconds+CoachHost.TailSeconds;
                var steps=new List<ActivityPlanStep>();
                for(int n=0;n<Math.Min(brief.Goal=="calm"?1:4,choices.Count);n++){
                    var x=choices[(n+i)%choices.Count];
                    int cost=x.Seconds+(n>0?CoachHost.GapSeconds:0);
                    if(total+cost>brief.Budget)break;
                    total+=cost;
                    steps.Add(new ActivityPlanStep{Id=x.Id,Sets=1});
                    AddChecked(found,known,steps,total);
                }
                if(brief.Goal!="calm")foreach(var item in steps){
                    int cost=15+list.First(x=>x.Id==item.Id).Seconds;
                    if(total+cost>brief.Budget)break;
                    item.Sets++;total+=cost;
                    AddChecked(found,known,steps,total);
                }
            }
            var order=found.OrderByDescending(x=>x.Seconds).ThenByDescending(x=>x.Steps.Length).ToArray();
            if(order.Length==0)return new List<CheckedRoutine>();
            int split=Math.Min(6,Math.Max(1,order.Length/2));
            var a=order.Take(split).ToList();
            var rest=order.Skip(split).ToList();
            var b=rest.Where(x=>x.Seconds<=a.Last().Seconds*.8).Take(4).Concat(rest.OrderBy(x=>x.Seconds).Take(3)).Distinct().Take(6).ToList();
            if(b.Count==0)b.AddRange(rest.Take(4));
            for(int i=0;i<a.Count;i++)a[i].Key="P"+(i+1);
            for(int i=0;i<b.Count;i++)b[i].Key="Q"+(i+1);
            return a.Concat(b).ToList();
        }
        static void AddChecked(List<CheckedRoutine> found,HashSet<string> known,List<ActivityPlanStep> items,int seconds)
        {
            string key=String.Join("/",items.OrderBy(x=>x.Id,StringComparer.Ordinal).Select(x=>x.Id+"*"+x.Sets));
            if(known.Add(key))found.Add(new CheckedRoutine{Steps=items.Select(x=>x.Copy()).ToArray(),Seconds=seconds});
        }
        internal bool HasTrainingChoice(CoursePlanner brief){return TrainingPool(brief).Count>1;}
        internal const string TrainingInstructions=
            "Select from pre-timed workouts for the stated goal and equipment. Return one JSON object only: "+
            "{\"A\":\"P1\",\"B\":\"Q1\"}. Replace the sample codes with your choices from offers. "+
            "A must be one P code. Favour a balanced set of distinct complementary moves that uses the available time well. "+
            "B must be one Q code, shorter if possible, with a different first move if equally short. "+
            "When sessions is greater than one favour variety. Steps show movement ID and set count. "+
            "Totals already include setup, changes, rests and finish. No free text, quantities or medical advice.";
        internal string TrainingRequest(CoursePlanner brief)
        {
            return new JavaScriptSerializer().Serialize(new{
                goal=brief.Goal,availableEquipment=brief.Gear,budget=brief.Budget,sessions=brief.Sessions,
                overhead=CoachHost.ReadySeconds+CoachHost.TailSeconds,gap=CoachHost.GapSeconds,rest=15,
                offers=TrainingPool(brief).Select(x=>new{code=x.Key,total=x.Seconds,steps=x.Steps.Select(t=>t.Id+"*"+t.Sets).ToArray()}).ToArray()
            });
        }

        internal ActivityPlan[][] DecodeTrainingDrafts(CoursePlanner brief,string json)
        {
            var data=WorkoutJson.Decode(json,4096);
            if(data==null||data.Count!=2||!data.ContainsKey("A")||!data.ContainsKey("B"))throw new FormatException();
            if(data["A"] is string||data["B"] is string){
                var offers=TrainingPool(brief);
                var pair=new List<ActivityPlan[]>();
                foreach(var label in new[]{"A","B"}){
                    var code=data[label] as string;
                    if(code==null||!code.StartsWith(label=="A"?"P":"Q",StringComparison.Ordinal))throw new FormatException();
                    var candidate=offers.SingleOrDefault(x=>x.Key==code);
                    if(candidate==null)throw new FormatException();
                    pair.Add(TrainingSeries(brief,candidate.Steps));
                }
                var complete=AddWeekend(brief,pair.ToArray());
                if(complete==null)throw new FormatException();
                return complete;
            }
            // 旧版结构也逐项复核，拒绝覆盖字段、陌生动作和超时组合。
            var menu=TrainingMenu(brief);
            var result=new List<ActivityPlan[]>();
            foreach(string key in new[]{"A","B"}){
                var array=data[key] as object[];
                if(array==null||array.Length<1||array.Length>4)throw new FormatException();
                var picks=new List<ActivityPlanStep>();
                foreach(var value in array){
                    var row=value as Dictionary<string,object>;
                    if(row==null||row.Count!=2||!row.ContainsKey("id")||!row.ContainsKey("sets")||
                        !(row["sets"] is int)||!(row["id"] is string))throw new FormatException();
                    var id=(string)row["id"];var sets=(int)row["sets"];
                    if(sets<1 || sets>2 || !menu.Any(x=>x.Id==id) || picks.Any(x=>x.Id==id))throw new FormatException();
                    picks.Add(new ActivityPlanStep{Id=id,Sets=sets});
                }
                if(brief.Goal=="calm" && (picks.Count!=1||picks[0].Sets!=1))throw new FormatException();
                if(menu.Any(x=>x.Preferred) && !menu.Any(x=>x.Preferred&&picks.Any(p=>p.Id==x.Id)))throw new FormatException();
                result.Add(TrainingSeries(brief,picks));
            }
            if(LocalFiles.Json(result[0])==LocalFiles.Json(result[1]))throw new FormatException();
            var all=AddWeekend(brief,result.ToArray());
            if(all==null)throw new FormatException();
            return all;
        }
    }
}
