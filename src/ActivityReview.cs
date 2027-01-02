// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Web.Script.Serialization;

namespace Forestime
{
    // 只有已明确确认的练习才产生可发送的证据。返回值只能选择一条证据和一项可编辑操作。
    internal sealed class ActivityEvidence
    {
        internal readonly ExerciseEntry[] Rows;
        internal readonly string Facts;
        internal readonly string Version;
        internal const string Prompt="你只根据 rows 中已经确认的练习帮用户选下周的安排。返回 JSON 对象，仅含 evidence 和 action。先找 outcome=partial 且 planned=true 的记录，再找其他 partial；若没有 partial，优先选有安排的 done。优先选自报过时长的依据，同条件选表中第一条。minutes=null 代表未知，不推断用时。partial 可选 short（预览缩短方案）或 flexible（改成当周任选日）；done 可选 repeat（再练同类）或 flexible。只引用一条实际编号，例如 {\"evidence\":\"T1\",\"action\":\"short\"}。不得添加自由文本、健康判断、热量或强度。";
        internal ActivityEvidence(IEnumerable<ExerciseEntry> rows)
        {
            var ordered=rows.Where(x=>x.Practiced).OrderByDescending(x=>x.StartedUtc).ThenBy(x=>x.Id,StringComparer.Ordinal).ToArray();
            // 先覆盖有差异的日子与类型，再用近期练习补足。编号始终按日期倒序。
            if(ordered.Length<=40)Rows=ordered;
            else{
                var important=ordered.Where(x=>x.Outcome=="partial").OrderByDescending(x=>!String.IsNullOrEmpty(x.PlanId)).ToArray();
                var picks=important.GroupBy(x=>x.Day).Select(g=>g.First())
                    .Concat(ordered.GroupBy(x=>x.Day).Select(g=>g.First()))
                    .Concat(ordered.GroupBy(x=>x.Kind).Select(g=>g.First()))
                    .Concat(important).Concat(ordered.Where(x=>!String.IsNullOrEmpty(x.PlanId))).Concat(ordered);
                var keep=new HashSet<string>(picks.Select(x=>x.Id).Distinct().Take(40));
                Rows=ordered.Where(x=>keep.Contains(x.Id)).ToArray();
            }
            Facts=new JavaScriptSerializer().Serialize(new{rows=Rows.Select((x,i)=>new{evidence="T"+(i+1),kind=x.Kind,outcome=x.Outcome,minutes=x.Minutes,planned=!String.IsNullOrEmpty(x.PlanId)}).ToArray()});
            Version=LocalFiles.Hash(Facts+String.Join("|",Rows.Select(x=>x.Id+"-"+x.Revision)));
        }
        internal int Parse(string reply,out string action)
        {
            action=null;
            try{
                var map=WorkoutJson.Decode(reply,256);
                if(map==null||map.Count!=2||!map.ContainsKey("evidence")||!map.ContainsKey("action"))return -1;
                string tag=map["evidence"] as string,code=map["action"] as string;
                for(int i=0;i<Rows.Length;i++){
                    if(tag!="T"+(i+1))continue;
                    if(code!="flexible"&&code!=(Rows[i].Outcome=="partial"?"short":"repeat"))break;
                    action=code;return i;
                }
            }catch(FormatException){}catch(ArgumentException){}catch(InvalidOperationException){}
            return -1;
        }
    }

    public sealed partial class DesktopController
    {
        CoursePlanner ReviewProposal(DateTime monday, ExerciseEntry entry, string action)
        {
            var day=monday.AddDays(7);
            var next=new CoursePlanner(day<DateTime.Today?DateTime.Today:day);
            var linked=FindActivityPlan(entry.PlanId);
            next.Goal=CoursePlanner.Goals.Contains(entry.Kind)?entry.Kind:linked!=null?linked.Goal:"mobility";
            next.Gear=linked==null?"none":linked.Gear;
            next.When=action=="flexible"?"week":"date";
            int cap=linked!=null?linked.BudgetSeconds:entry.Minutes.HasValue?entry.Minutes.Value*60:action=="short"?60:300;
            if(action=="short"&&(linked!=null||entry.Minutes.HasValue))cap=Math.Max(45,cap-1);
            next.Budget=CoursePlanner.Budgets.Where(x=>x<=cap).DefaultIfEmpty(45).Max();
            if(linked!=null&&linked.Goal==next.Goal&&next.Goal=="calm")next.Focus=linked.Steps[0].Id;
            // 练习时长不能从观看记录推算。遇到完整功法优先保留整套，再询问改期。
            if(TrainingMenu(next).Count==0&&linked!=null){next.Budget=linked.BudgetSeconds;next.When="week";}
            return next;
        }

        internal void OpenActivityReview(DateTime anchor)
        {
            if(!coachHost.TrainingEnabled||!MayPresent||disposed||exiting)return;
            var pane=new ToolPane(window,L("运动周复盘","Movement week"),706,740);
            pane.View.Name="ActivityReview";
            EnableDialogEscapeClose(pane);
            CancellationTokenSource request=null;
            Action cancel=delegate{var old=request;request=null;if(old!=null)old.Cancel();};
            pane.View.Closed+=delegate{cancel();};
            DateTime monday=WorkStatistics.WeekStart(anchor.Date);
            bool allowPhone=false;
            Action draw=null;
            draw=delegate{
                cancel();
                var data=Activities;
                var body=pane.Body;
                body.Children.Clear();pane.Status.Text="";
                var nav=ToolPane.Row(body);
                pane.Button(nav,L("‹ 上周","‹ Previous"),delegate{allowPhone=false;monday=monday.AddDays(-7);draw();},false).IsEnabled=monday.Year>1901;
                pane.Button(nav,L("本周","This week"),delegate{allowPhone=false;monday=WorkStatistics.WeekStart(DateTime.Today);draw();},false);
                pane.Button(nav,L("下周 ›","Next ›"),delegate{allowPhone=false;monday=monday.AddDays(7);draw();},false).IsEnabled=monday.Year<9998;
                pane.Button(nav,L("刷新","Refresh"),draw,false).Name="ActivityReviewRefresh";
                if(data.Damaged){pane.Status.Text=L("运动档案暂不可读，请保留本机文件。","Local journal unavailable. Keep the file.");return;}
                var until=monday.AddDays(6);
                var summary=data.Summary(monday,until);
                var rows=data.Entries.Where(r=>r.Day>=monday&&r.Day<=until).OrderByDescending(r=>r.StartedUtc).ToArray();
                int confirmed=rows.Count(x=>x.Practiced);
                int viaPhone=rows.Count(x=>x.Practiced&&x.FromMobile);
                var facts=new ActivityEvidence(rows.Where(x=>!x.FromMobile||allowPhone));
                var plans=ActivityPlansBetween(monday,until).ToArray();
                var banner=new StackPanel();
                var heading=ToolPane.Label(monday.ToString("yyyy.MM.dd")+"  –  "+until.ToString("MM.dd"),true);
                heading.FontSize=16;banner.Children.Add(heading);
                var line=ToolPane.Label(rows.Length==0?L("本周未记录练习","No exercise recorded"):
                    L("确认练过 ","Active days ")+summary.ActiveDays+L(" 天    练完 ","    Completed ")+summary.Completed+
                    L("    部分 ","    Partial ")+summary.Partial+L("    待核对 ","    Unconfirmed ")+summary.Pending,true);
                line.Name="ActivityReviewFacts";banner.Children.Add(line);
                if(rows.Length>0){
                    banner.Children.Add(ToolPane.Label((summary.Timed>0?
                        L("自报 ","Reported ")+summary.Minutes+L(" 分钟（"," min (")+summary.Timed+L(" 次有填时长）"," timed entries)"):
                        L("无自报时长","No reported duration"))+L("    仅观看 ","    Watched ")+summary.Watched+L("    跳过 ","    Skipped ")+summary.Skipped+L("    中断 ","    Interrupted ")+summary.Interrupted,false));
                }
                body.Children.Add(new Border{Child=banner,Padding=new Thickness(14,7,14,8),Background=UiTheme.Get("Soft"),CornerRadius=new CornerRadius(12),Margin=new Thickness(0,5,0,9)});
                if(rows.Length>0||plans.Length>0){
                    var strip=new System.Windows.Controls.Primitives.UniformGrid{Rows=1,Columns=7,Margin=new Thickness(0,0,0,5)};
                    body.Children.Add(strip);
                    var weekdays=LanguageEnglish?new[]{"Mon","Tue","Wed","Thu","Fri","Sat","Sun"}:new[]{"周一","周二","周三","周四","周五","周六","周日"};
                    for(int d=0;d<7;d++){
                        var day=monday.AddDays(d);
                        var events=rows.Where(e=>e.Day==day).ToArray();
                        int times=events.Count(e=>e.Practiced);
                        var caption=times>0?times+L(" 次"," logged"):events.Any(e=>e.Outcome=="pending")?L("待核对","Review"):
                            events.Length>0?L("有记录","Entry"):plans.Any(p=>p.Date==day)?L("有安排","Plan"):"—";
                        var b=pane.Button(strip,weekdays[d]+" "+day.Day+"\n"+caption,delegate{OpenActivityDay(day);},times>0);
                        b.Name="ReviewExerciseDay"+d;
                        b.FontSize=12;b.Padding=new Thickness(2,5,2,5);b.Margin=new Thickness(2);b.MinWidth=0;
                        b.Height=47;b.HorizontalAlignment=HorizontalAlignment.Stretch;
                        b.ToolTip=day.ToString("yyyy.MM.dd")+L("  ·  打开运动日历","  ·  Open journal");
                    }
                }
                if(plans.Length>0){
                    body.Children.Add(ToolPane.Label(L("当周安排  ·  按预约日列出，练习按实际开始日统计","Scheduled this week · practice is counted by start date"),true));
                    var linked=data.Entries.ToLookup(x=>x.PlanId);
                    int n=0;
                    foreach(var p in plans){
                        var match=linked[p.Id].OrderByDescending(e=>e.Outcome=="done"?3:e.Practiced?2:e.Outcome=="pending"?1:0).ThenByDescending(e=>e.StartedUtc).FirstOrDefault();
                        var row=ToolPane.Row(body);
                        string title=p.Date.ToString("MM.dd")+"  "+(data.HideTitles?L("安排 ","Plan ")+(++n):p.Title);
                        pane.Button(row,title.Length>34?title.Substring(0,33)+"…":title,delegate{OpenActivityPlan(p.Id);},false);
                        if(match==null)row.Children.Add(ToolPane.Label(L("未记录","No entry"),false));
                        else pane.Button(row,ExerciseExport.Report(match.Outcome,LanguageEnglish)+"  ·  "+match.Start.ToString("MM.dd")+"  ↗",delegate{OpenActivityEntry(match.Id);},false);
                    }
                }
                var suggested=new StackPanel();
                if(confirmed>0){
                    var scope=MovementPanel(body,"Panel",new Thickness(10,7,10,7),new Thickness(0,8,0,7));
                    var summaryLine=MovementText(L("本周已确认 ","Confirmed this week · ")+confirmed+
                        L(" 条  ·  本次可发送 ","   /   Preview · ")+facts.Rows.Length+L(" 条"," entries"),13,"Text",true);
                    summaryLine.Name="ReviewSampleCount";scope.Children.Add(summaryLine);
                    if(viaPhone>0){
                        var include=ToolPane.Check(scope,L("本次包含手机来源的练习（","Include mobile entries this time (")+viaPhone+L(" 条）",")"),allowPhone);
                        include.Name="ReviewIncludeMobile";
                        include.Click+=delegate{allowPhone=include.IsChecked==true;draw();};
                    }
                    if(confirmed-(allowPhone?0:viaPhone)>40)scope.Children.Add(MovementText(L(
                      "全周统计不变。预览优先覆盖各日未练完的计划与不同类型，再补充近期练习。",
                      "Weekly totals stay complete. The preview covers partial days and different types before recent practice."),12,"Muted"));
                    body.Children.Add(ToolPane.Label(L("下周可以试试","An option for next week"),true));
                    body.Children.Add(suggested);
                    Action<int,string,bool> show=(i,code,ai)=>{
                        suggested.Children.Clear();
                        var e=i<0?rows.First(r=>r.Practiced):facts.Rows[i];
                        var type=ExerciseExport.Type(e.Kind,LanguageEnglish);
                        var next=ReviewProposal(monday,e,code);
                        var duration=TrainingDuration(next.Budget);
                        var prior=FindActivityPlan(e.PlanId);
                        string planned=prior==null?"":L("原预留 ","Previous limit ")+TrainingDuration(prior.BudgetSeconds)+L("，"," · ");
                        string basis=planned+ExerciseExport.Report(e.Outcome,LanguageEnglish)+(e.Minutes.HasValue?
                            L("，自报 "," · reported ")+e.Minutes+L(" 分钟"," min"):L("，未填时长"," · no duration reported"));
                        string why=basis+L("。建议"," · ")+(next.When=="week"?L("当周任选一天","Flexible day"):
                            code=="short"?L("试试短练","Try a short session"):L("再安排一次","Repeat this type"))+
                            L("，下次预留 "," · next limit ")+duration+"  ·  "+TrainingGearText(next.Gear);
                        var box=MovementPanel(suggested,"Soft",new Thickness(12,8,12,6),new Thickness(0,2,0,4));
                        box.Children.Add(MovementText((ai?ServiceName+"  ·  ":L("本机  ·  ","Local  ·  "))+why,13,"Ink"));
                        var options=ToolPane.Row(box);
                        pane.Button(options,(i<0?L("本机","Local"):"T"+(i+1))+"  ·  "+e.Start.ToString("MM.dd HH:mm")+"  "+type+"  ↗",delegate{OpenActivityEntry(e.Id);},false);
                        pane.Button(options,L("交给教练预览","Preview with coach"),delegate{
                            if(data!=Activities||data.Find(e.Id)==null||data.Find(e.Id).Revision!=e.Revision){draw();return;}
                            var fresh=ReviewProposal(monday,e,code);
                            if(fresh.Gear!=next.Gear||fresh.Budget!=next.Budget||fresh.When!=next.When||fresh.Focus!=next.Focus){draw();return;}
                            ActivityDesk().FromReview(fresh.Day,fresh,L("来自运动周复盘 · ","From exercise review · ")+why);
                        },false).Name="ActivityReviewAdopt";
                    };
                    if(facts.Rows.Length==0)show(-1,rows.First(r=>r.Practiced).Outcome=="partial"?"short":"repeat",false);
                    else{
                    var pick=facts.Rows.OrderByDescending(r=>r.Outcome=="partial").ThenByDescending(r=>!String.IsNullOrEmpty(r.PlanId))
                        .ThenByDescending(r=>r.Minutes.HasValue).First();
                    show(Array.IndexOf(facts.Rows,pick),pick.Outcome=="partial"?"short":"repeat",false);
                    var panel=new StackPanel();
                    body.Children.Add(new Expander{Header=L("可选 · 核对发送内容 · ","Optional · Review before sending · ")+ServiceName,Content=panel,Foreground=UiTheme.Get("Text"),Margin=new Thickness(0,7,0,8)});
                    string model=TextModel(true);
                    int generation=textGeneration;
                    panel.Children.Add(ToolPane.Label(model+L(" · 只发上面预览的至多 40 条，含类别、结果、已填时长和有无安排。只在本次显示，服务可能收费。"," · Up to 40 confirmed entries. No titles, dates or notes. Suggestions stay in this window. Charges may apply."),false));
                    var readable=String.Join(Environment.NewLine,facts.Rows.Select((e,i)=>
                        "T"+(i+1)+"  "+ExerciseExport.Type(e.Kind,LanguageEnglish)+" · "+ExerciseExport.Report(e.Outcome,LanguageEnglish)+
                        (e.Minutes.HasValue?" · "+e.Minutes+L(" 分钟"," min"):L(" · 未填时长"," · no time"))+
                        (String.IsNullOrEmpty(e.PlanId)?L(" · 自选"," · independent"):L(" · 有计划"," · planned"))));
                    var human=new TextBox{Name="ReviewHumanFacts",Text=readable,IsReadOnly=true,TextWrapping=TextWrapping.Wrap,MaxHeight=114,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
                    panel.Children.Add(human);
                    panel.Children.Add(MovementText(L("实际发送的记录字段","Exact record fields"),12,"Muted"));
                    panel.Children.Add(new TextBox{Name="ActivityPayload",Text=facts.Facts,IsReadOnly=true,TextWrapping=TextWrapping.Wrap,MaxHeight=94,VerticalScrollBarVisibility=ScrollBarVisibility.Auto});
                    var actions=ToolPane.Row(panel);
                    var ask=pane.Button(actions,L("发送一次并生成建议","Send once for advice"),delegate{},true);
                    ask.Name="ActivityReviewSend";
                    pane.Button(actions,L("取消请求","Cancel request"),delegate{cancel();ask.IsEnabled=true;pane.Status.Text=L("已取消","Cancelled");},false);
                    ask.Click+=async delegate{
                        if(request!=null)return;
                        Func<bool> fresh=()=>data==Activities&&generation==textGeneration&&model==TextModel(true)&&facts.Version==
                            new ActivityEvidence(data.Entries.Where(r=>r.Day>=monday&&r.Day<=until&&(allowPhone||!r.FromMobile))).Version;
                        if(!fresh()){draw();return;}
                        if(!TextAvailable){pane.Status.Text=L("请在 AI 工作总结中设置文本密钥。本机建议仍可用。","Set your text service key in AI reports. Local options are available.");return;}
                        var session=request=new CancellationTokenSource();
                        ask.IsEnabled=false;pane.Status.Text=L("正在核对建议…","Checking…");
                        try{
                            session.CancelAfter(TimeSpan.FromSeconds(40));
                            if(digestClient==null)digestClient=new MimoClient();
                            string reply=await digestClient.CompleteAsync(ActivityEvidence.Prompt,facts.Facts,TextKeyFor(model),session.Token,300,model,true,TextPurpose.ExerciseReview);
                            if(request!=session||disposed||exiting)return;
                            session.Token.ThrowIfCancellationRequested();
                            if(!fresh()||!TextAvailable){draw();return;}
                            string code;int ix=facts.Parse(reply,out code);
                            if(ix<0){pane.Status.Text=L("建议无法对应记录，保留本机回看。","Unverified suggestion. Local review retained.");return;}
                            if((pick.Outcome=="partial"&&facts.Rows[ix].Outcome!="partial")||
                               (pick.Outcome==facts.Rows[ix].Outcome&&!String.IsNullOrEmpty(pick.PlanId)&&String.IsNullOrEmpty(facts.Rows[ix].PlanId))){
                                pane.Status.Text=L("模型忽略了更相关的计划记录，保留本机建议。","A more relevant plan was overlooked. Local option retained.");return;
                            }
                            show(ix,code,true);pane.Status.Text=L("已核对依据。采纳前仍可修改。","Evidence matched. Preview before saving.");
                        }catch(Exception){if(request==session)pane.Status.Text=L("本次未取得建议。可继续使用本机回看。","Service unavailable. Local review is still available.");}
                        finally{if(request==session){request=null;ask.IsEnabled=true;}session.Dispose();}
                    };
                }
                }
                if(rows.Length>0)body.Children.Add(ToolPane.Label(L("当周练习  ·  点开记录可订正","Entries · open to correct"),true));
                foreach(var e in rows){
                    int i=Array.FindIndex(facts.Rows,t=>t.Id==e.Id);
                    string title=(i>=0?"T"+(i+1)+"  ·  ":"")+(e.FromMobile?L("手机  ·  ","Phone  ·  "):"")+e.Start.ToString("MM.dd HH:mm")+"   "+ExerciseExport.Type(e.Kind,LanguageEnglish)+"  ·  "+ExerciseExport.Report(e.Outcome,LanguageEnglish);
                    if(e.Minutes.HasValue)title+="   "+e.Minutes+L(" 分钟"," min");
                    pane.Button(body,title+"   ↗",delegate{OpenActivityEntry(e.Id);},false);
                }
            };
            pane.Button(pane.Actions,L("运动日历","Calendar"),delegate{OpenActivityDay(anchor.Date>=monday&&anchor.Date<monday.AddDays(7)?anchor.Date:monday);},false);
            pane.Button(pane.Actions,L("安排训练","Coach"),delegate{OpenPersonalCoach(DateTime.Today);},false);
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
            var book=Activities;
            Action refresh=delegate{
                if(exiting||disposed||book!=Activities){pane.View.Close();return;}
                draw();
            };
            book.Changed+=refresh;
            pane.View.Closed+=delegate{book.Changed-=refresh;};
            draw();ShowTool(pane,false);
        }
    }
}
