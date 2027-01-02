// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        // 报告带入的材料保留来源，不能因复制进普通输入框绕开授权。
        bool PermitReport(bool diarySource,bool projectSource,bool explicitlyAllowed)
        {
            return ReportConsent.Allows(diarySource,projectSource,settings.DiaryForAi&&!diaryBroken,
                explicitlyAllowed||Projects.Flags.IncludeProjectsInAiReport);
        }
        PlanningDesk planDesk;
        void Assistant(ScheduledPlan parent=null,DateTime? when=null,string text=null,bool fill=false,bool week=false)
        {
            if(planDesk!=null){ShowTool(planDesk.Pane,false);return;}
            engine.RecordWorkThrough(DateTime.UtcNow);
            planDesk=new PlanningDesk(this,parent,when,text,week);
            PlanPane(planDesk.Pane);
            if(fill)planDesk.Local();
        }
        void OpenPlannerConnection()
        {
            OpenDayDigest(DateTime.Today);
            D<TabControl>("DigestTabs").SelectedIndex=2;
            var section=D<TextBlock>("ConnectionText");
            section.BringIntoView(); D<PasswordBox>("ApiKey").Focus();
        }

        // 一次会话保留输入和预览，只有“加入计划”会写入。关闭窗口即取消网络请求。
        sealed class PlanningDesk
        {
            readonly DesktopController ui;
            internal readonly ToolPane Pane;
            readonly ScheduledPlan parent;
            readonly string parentStamp;
            readonly TextBox goal,capacity;
            readonly ComboBox projects;
            readonly List<string> projectIds;
            readonly DatePicker start,end;
            readonly CheckBox weekdays,names,results,journal;
            readonly int session,category;
            readonly StackPanel draftHost=new StackPanel();
            readonly Button apply,launch,local,online,back;
            readonly TextBlock load;
            readonly UniformGrid chart=new UniformGrid{Rows=1,Margin=new Thickness(0,5,0,11)};
            readonly StackPanel input;
            readonly ScrollViewer scroll;
            List<ProposedWork> drafts;
            DateTime[] days;
            int budget;
            string project;
            CancellationTokenSource pending;
            bool closing;
            bool insertedDiary,insertedProjects;
            readonly CheckBox projectConsent;
            string L(string a,string b){return ui.L(a,b);}
            PlanInsights Snapshot(){return new PlanInsights(ui.settings,ui.work,DateTime.Today);}
            static string Trim(string text,int max)
            {
                text=(text??"").Trim();
                if(text.Length<=max)return text;
                return text.Substring(0,Char.IsHighSurrogate(text[max-1])?max-1:max);
            }
            internal PlanningDesk(DesktopController d,ScheduledPlan target,DateTime? anchor,string seed,bool week)
            {
                ui=d;parent=target;parentStamp=LocalFiles.Json(target);
                var history=Snapshot();
                var today=DateTime.Today; var next=WorkStatistics.WeekStart(today).AddDays(7);
                var initial=anchor??(target!=null&&target.Start>today?target.Start.Value:today);
                var last=target!=null&&target.Finish>=initial?target.Finish.Value:
                    anchor.HasValue&&!week?initial:initial.AddDays(6);
                if(last>initial.AddDays(365))last=initial.AddDays(365);
                Pane=new ToolPane(ui.window,L("AI 计划助手","Planning assistant"),720,722);
                scroll=FindScroll(Pane.Body);
                input=new StackPanel(); Pane.Body.Children.Add(input);Pane.Body.Children.Add(draftHost);
                var seedPlan=d.SeedPlan(parent);
                category=seedPlan.Category;session=Math.Min(1440,seedPlan.SessionMinutes);
                var caption=PText(parent==null?L("想推进什么？","What would you like to work on?"):L("拆解目标 · ","Break down · ")+parent.Title,17,"Ink",true);
                caption.Margin=new Thickness(0,5,0,2);input.Children.Add(caption);
                goal=Pane.Field(input,L("写一个目标交给 AI，或每行一项在本机排期","Enter a goal for AI, or list tasks for local scheduling"),seed??(parent==null?"":parent.Title),true);
                goal.Name="AssistantGoal";goal.MaxLength=3500;goal.Height=76;
                var hint=ToolPane.Label(L("例：整理图表 2番茄。留空点「本地排期」可安排逾期、待安排的任务。","Try: Review charts 2p. Leave blank for overdue and unscheduled tasks."),false);
                input.Children.Add(hint);
                var reuse=ToolPane.Row(input);
                projectConsent=ToolPane.Check(input,L("允许本次发送从周报带入的项目资料","Include project material from this weekly report for this request"),false);
                projectConsent.Visibility=Visibility.Collapsed;
                projectConsent.Name="AssistantProjectConsent";
                DiaryEntry entry;
                var carry=history.Candidates(d.planProject,last).Where(s=>s.Plan.Begin==null||s.Plan.Finish<initial).Count();
                if(parent==null)
                {
                    if(!ui.diaryBroken && ui.diary.Entries.TryGetValue(LocalFiles.Day(today),out entry) && !String.IsNullOrWhiteSpace(entry.Priority))
                    {
                        string keyTask=entry.Priority;
                        Pane.Button(reuse,L("＋ 今日日志重点","＋ Today's priority"),delegate{insertedDiary=true;Append(keyTask);},false);
                    }
                    var ideas=ui.settings.Ideas.Entries.Where(i=>i.Handled==null).OrderByDescending(i=>i.Created).Take(5).ToList();
                    if(ideas.Count>0)Pane.Button(reuse,L("＋ 待处理想法","＋ Pending ideas"),()=>Append(String.Join(Environment.NewLine,ideas.Select(i=>i.Text))),false);
                    var lastReport=ui.settings.Digests.Find(new ReportPeriod(ReportKind.Week,today.AddDays(-7)));
                    if(lastReport!=null&&!String.IsNullOrWhiteSpace(lastReport.NextAction)&&!lastReport.ActionTried)
                        Pane.Button(reuse,L("＋ 上周行动","＋ Last week's action"),delegate{insertedDiary|=lastReport.UsesDiary||lastReport.ActionUsesDiary;
                            insertedProjects|=lastReport.UsesProjects;
                            if(insertedProjects){projectConsent.Visibility=Visibility.Visible;projectConsent.IsChecked=false;}
                            Append(lastReport.NextAction);},false);
                    if(carry>0)Pane.Button(reuse,L("排未完项","Carry tasks"),delegate{Backlog();},false);
                }
                else
                {
                    var steps=ui.SummaryOf(parent).Steps.Where(s=>!s.Done).Select(s=>s.Text).ToList();
                    if(steps.Count>0)Pane.Button(reuse,L("从未完成清单拆分","Use open checklist"),delegate{
                        if(goal.Text==parent.Title)goal.Clear();
                        Append(String.Join(Environment.NewLine,steps));
                    },false);
                }
                var chips=ToolPane.Row(input);
                Action<DateTime,DateTime> range=(a,b)=>{start.SelectedDate=a;end.SelectedDate=b;weekdays.IsChecked=a!=b;};
                var dates=ToolPane.Row(input);
                start=d.PDate(dates,L("开始","From"),initial);end=d.PDate(dates,L("截止","Until"),last);
                start.Name="AssistantFrom";end.Name="AssistantUntil";
                weekdays=ToolPane.Check(dates,L("仅周一至周五","Weekdays"),last!=initial);
                Pane.Button(chips,L("今天","Today"),()=>range(today,today),false);
                Pane.Button(chips,L("明天","Tomorrow"),()=>range(today.AddDays(1),today.AddDays(1)),false);
                Pane.Button(chips,L("下周","Next week"),()=>range(next,next.AddDays(6)),false).Name="AssistantNextWeek";
                Pane.Button(chips,L("三周","3 weeks"),()=>range(today,today.AddDays(20)),false);
                Pane.Button(chips,L("按当前视图","Current view"),()=>range(d.Range.Start,d.Range.End),false);
                var prefs=ToolPane.Row(input);
                prefs.Children.Add(ToolPane.Label(L("项目","Project"),false));
                var choices=d.BuildEntryProjectOptions(seedPlan.ProjectId);
                projectIds=choices.Select(x=>x.Key).ToList();
                projects=ToolPane.Choices(prefs,L("新任务的项目","Project for new tasks"),choices.Select(o=>o.Label).ToArray(),Math.Max(0,projectIds.IndexOf(seedPlan.ProjectId)));
                projects.Width=184;projects.Margin=new Thickness(8,2,16,2);projects.IsEnabled=target==null;
                capacity=Pane.Field(prefs,L("每天可用分钟","Minutes per day"),history.Capacity.ToString(),false);
                capacity.Width=72;capacity.Margin=new Thickness(7,1,0,0);capacity.Name="AssistantCapacity";
                input.Children.Add(ToolPane.Label(history.ActiveDays<3?L("最近 28 天记录不足 3 天，先按 100 分钟试排，可修改。","Under three active days. Starting with 100 minutes, adjustable."):
                    L("过去 28 天有 "+history.ActiveDays+" 天专注，中位数 "+Math.Round(history.TypicalMinutes)+" 分钟。先预留约两成机动时间。",
                      history.ActiveDays+" active days in 28 · median "+Math.Round(history.TypicalMinutes)+" min. Keeping about 20% free."),false));
                var include=new StackPanel();
                include.Children.Add(ToolPane.Label(L("可选发送资料","Optional context"),true));
                include.Children.Add(ToolPane.Label(L("默认只发上方输入、日期与工时数字。以下内容按需勾选，每次发送前会显示原文。","Only your input, dates and numerical workload by default. Preview the exact data before sending."),false));
                var options=ToolPane.Row(include);
                names=ToolPane.Check(options,L("未完成计划名称","Open plan titles"),false);
                results=ToolPane.Check(options,L("近期工作补记","Recent work notes"),false);
                journal=ToolPane.Check(options,L("今日日志重点","Journal priority"),false);
                journal.IsEnabled=ui.settings.DiaryForAi&&!ui.diaryBroken;
                journal.ToolTip=L("需先在三行日志设置中允许纳入 AI 总结","Enable AI in Journal settings first");
                var settings=ToolPane.Row(include);
                Pane.Button(settings,L("连接设置","Connection"),ui.OpenPlannerConnection,false);
                settings.Children.Add(ToolPane.Label(L("发送前核对服务和模型，可能计费","Check provider and model before sending. Charges may apply."),false));
                var card=PCard(include,"Soft",12,12);card.Margin=new Thickness(0,12,0,6);input.Children.Add(card);
                load=ToolPane.Label("",true);
                local=Pane.Button(Pane.Actions,L("本地排期","Schedule locally"),Local,false);local.Name="AssistantLocal";
                online=Pane.Button(Pane.Actions,L("预览并让 AI 规划","Preview for AI"),Preview,true);online.Name="AssistantPreview";
                apply=Pane.Button(Pane.Actions,L("加入计划","Add to plans"),delegate{Apply(false);},true);apply.Name="AssistantApply";
                launch=Pane.Button(Pane.Actions,L("加入并开始首项","Add & start first"),delegate{Apply(true);},false);launch.Name="AssistantStart";
                back=Pane.Button(Pane.Actions,L("返回修改","Back"),Reset,false);back.Name="AssistantBack";
                Pane.Button(Pane.Actions,L("关闭","Close"),Pane.View.Close,false);
                Pane.View.Closed+=delegate {closing=true;Cancel();if(ui.planDesk==this)ui.planDesk=null;};
                Reset();
            }
            static ScrollViewer FindScroll(FrameworkElement child)
            {
                FrameworkElement e=child;
                while(e!=null&&!(e is ScrollViewer))e=e.Parent as FrameworkElement;
                return e as ScrollViewer;
            }
            void Mode(bool edit,bool ready)
            {
                input.Visibility=online.Visibility=local.Visibility=edit?Visibility.Visible:Visibility.Collapsed;
                back.Visibility=edit?Visibility.Collapsed:Visibility.Visible;
                apply.Visibility=ready?Visibility.Visible:Visibility.Collapsed;
                launch.Visibility=ready&&!ui.PlanBusy&&!ui.engine.IsBreak?Visibility.Visible:Visibility.Collapsed;
                if(scroll!=null)scroll.ScrollToTop();
            }
            void Cancel(){if(pending!=null)pending.Cancel();pending=null;}
            internal void OnProviderChanged()
            {
                if(closing)return;
                names.IsChecked=results.IsChecked=journal.IsChecked=projectConsent.IsChecked=false;
                journal.IsEnabled=false;
                if(apply.Visibility!=Visibility.Visible)Reset();
                Pane.Status.Text=ui.ServiceName+L(" · 发送前请重新预览。"," · Please preview again before sending.");
            }
            void Reset()
            {
                Cancel();projectConsent.IsChecked=false;draftHost.Children.Clear();Pane.Status.Text="";Mode(true,false);
            }
            bool ReadRange()
            {
                try
                {
                    if(!start.SelectedDate.HasValue||!end.SelectedDate.HasValue||start.SelectedDate<DateTime.Today)
                        throw new ArgumentException(L("开始日请选今天或以后。","Choose today or later."));
                    days=PlanInsights.Days(start.SelectedDate.Value,end.SelectedDate.Value,weekdays.IsChecked==true);
                    if(!Int32.TryParse(capacity.Text,out budget)||budget<1||budget>1440)
                        throw new ArgumentException(L("每天可用时间请填 1–1440 分钟。","Enter 1–1440 minutes."));
                    project=projectIds[projects.SelectedIndex];
                    return true;
                }catch(ArgumentException ex){Pane.Status.Text=ex.Message;return false;}
            }
            void Append(string source)
            {
                var lines=goal.Text.Split('\n').Concat(source.Split('\n')).Select(s=>s.Trim()).Where(s=>s.Length>0).Distinct().ToList();
                var text=String.Join(Environment.NewLine,lines);
                if(text.Length>goal.MaxLength){Pane.Status.Text=L("超出输入长度，请先精简。","Shorten the text first.");return;}
                goal.Text=text;
                Pane.Status.Text=L("已加入输入框。点击本地排期无需联网，在线规划会发送框中全部文字。","Added to input. Local stays offline. Online planning sends the entire input.");
            }
            void Backlog()
            {
                if(!ReadRange())return;
                var profile=Snapshot();
                drafts=profile.Candidates(ui.planProject,days.Last()).Where(x=>x.Plan.Begin==null||x.Plan.Finish<days[0]).Take(24).Select(PlanInsights.Carry).ToList();
                if(drafts.Count==0){Pane.Status.Text=L("暂无需要重新安排的任务。","No backlog in this period.");return;}
                profile.Arrange(drafts,days,budget);
                Present(L("仅为已有计划调整日期，保留最初排期和历史轮次。","Move existing plans, preserving original dates and history."));
            }
            internal void Local()
            {
                if(!ReadRange())return;
                try
                {
                    var profile=Snapshot();
                    drafts=PlanInsights.Manual(goal.Text,category,session);
                    if(drafts.Count==0){Backlog();return;}
                    if(parent!=null&&drafts.Count==1&&drafts[0].title==parent.Title)
                    {Pane.Status.Text=L("请逐行输入子任务，或点「预览并让 AI 规划」拆解目标。","List steps, or preview for AI to break down this goal.");return;}
                    profile.Arrange(drafts,days,budget);
                    Present(L("本地试排 · 已考虑现有计划，未调用 AI。","Local draft · existing workload included. No network request."));
                }catch(ArgumentException ex){Pane.Status.Text=ex.Message;}
            }
            string Facts()
            {
                var profile=Snapshot();
                var titles=names.IsChecked==true?profile.Candidates(parent==null?ui.planProject:parent.ProjectId,days.Last()).Take(20).Select(s=>s.Plan.Title).ToArray():null;
                var notes=results.IsChecked==true?ui.Notes.Entries.Where(r=>r.Outcome!=NoteOutcome.Active && !String.IsNullOrWhiteSpace(r.Result) &&
                    r.Started.Date>=DateTime.Today.AddDays(-13)).Reverse().Take(8).Select(r=>Trim(r.Result,200)).ToArray():null;
                DiaryEntry entry;
                var priority=journal.IsChecked==true && ui.settings.DiaryForAi && !ui.diaryBroken &&
                    ui.diary.Entries.TryGetValue(LocalFiles.Day(DateTime.Today),out entry)?Trim(entry.Priority,500):null;
                return profile.Request(goal.Text.Trim(),days,weekdays.IsChecked==true,budget,ui.LanguageEnglish,titles,notes,priority);
            }
            bool CanShare(){
                if(!ui.PermitReport(insertedDiary,insertedProjects,projectConsent.IsChecked==true)){
                    Pane.Status.Text=insertedDiary&&(!ui.settings.DiaryForAi||ui.diaryBroken)?
                        L("含私密日志，请用本地排期，或先在日志设置中允许 AI。","Use local scheduling or enable AI in journal settings."):
                        L("上周行动来自含项目资料的周报。可本地排期，或勾选本次允许后再预览。","Use local scheduling or approve the report's project data for this request.");
                    return false;
                }
                return true;
            }
            void Preview()
            {
                if(!ReadRange())return;
                if(!CanShare())return;
                if(String.IsNullOrWhiteSpace(goal.Text)&&names.IsChecked!=true&&results.IsChecked!=true&&journal.IsChecked!=true)
                {Pane.Status.Text=L("请填写目标，或选择要参考的内容。","Enter a goal or select context.");return;}
                string facts=Facts();
                if(PlanDialogue.ContainsCredential(facts)){Pane.Status.Text=L("检测到可能的密钥或密码，请先移除，或使用本地排期。","Remove possible credentials or use local scheduling.");return;}
                Mode(false,false);draftHost.Children.Clear();
                draftHost.Children.Add(ToolPane.Label(L("发送范围  ·  ","Scope  ·  ")+LocalFiles.Day(days[0])+" – "+LocalFiles.Day(days.Last())+
                    L("  ·  每天 ","  ·  Daily ")+budget+L(" 分钟"," min"),true));
                draftHost.Children.Add(ToolPane.Label(L("包含输入框全文、可用日期、每日预算、近期工时和估时统计。","Includes all input, dates, budget, recent workload and estimation statistics."),false));
                draftHost.Children.Add(ToolPane.Label(L("额外选中 ","Additional selections ")+
                    (names.IsChecked==true?L(" · 计划名"," · Titles"):"")+(results.IsChecked==true?L(" · 补记"," · Notes"):"")+
                    (journal.IsChecked==true?L(" · 今日重点"," · Priority"):"")+
                    (names.IsChecked!=true&&results.IsChecked!=true&&journal.IsChecked!=true?L(" · 无"," · None"):""),false));
                if(insertedProjects)draftHost.Children.Add(ToolPane.Label(L("含周报带入的项目资料 · 仅本次","Contains project data from the weekly report · this request only"),true));
                string model=ui.TextModel(false);
                int generation=ui.textGeneration;
                var box=Pane.Field(draftHost,L("即将发送给 ","Data for ")+ui.ServiceName+" · "+model,facts,true);
                box.Height=276;box.IsReadOnly=true;box.Name="AssistantPayload";
                draftHost.Children.Add(ToolPane.Label(L("另附固定的计划拆解指令。仅本次发送，可能计费。建议不会自动写入日程。","A fixed planning instruction accompanies this request. May incur charges. Nothing is scheduled automatically."),false));
                var run=Pane.Button(draftHost,L("确认发送并生成","Send and generate"),()=>Generate(facts,model,generation),true);
                run.Name="AssistantSend";Pane.Status.Text="";
            }
            async void Generate(string facts,string model,int generation)
            {
                if(pending!=null||closing)return;
                if(!CanShare()){Reset();CanShare();return;}
                if(generation!=ui.textGeneration||model!=ui.TextModel(false)||facts!=Facts()){Preview();Pane.Status.Text=L("资料变化，请再次确认。","Data changed. Please review again.");return;}
                if(!ui.TextAvailable){Pane.Status.Text=L("未设置密钥。请返回打开连接设置，或使用本地排期。","Set up the text service first or use local scheduling.");return;}
                if(ui.digestClient==null)ui.digestClient=new MimoClient();
                bool approved=projectConsent.IsChecked==true;
                projectConsent.IsChecked=false;
                var token=pending=new CancellationTokenSource();token.CancelAfter(TimeSpan.FromSeconds(90));
                Pane.Status.Text=ui.ServiceName+L(" 正在规划…  返回可取消。","Planning… Back cancels the request.");
                try
                {
                    Action<int> progress=delegate(int chars){
                        ui.Dispatch(delegate{
                            if(pending!=token||closing||ui.disposed||ui.exiting)return;
                            Pane.Status.Text=ui.ServiceName+L(" 正在流式规划 · 已接收 "+chars+" 字…  返回可取消。"," streaming plan · "+chars+" chars… Back cancels.");
                        });
                    };
                    var result=await ui.digestClient.PlanAsync(facts,ui.TextKeyFor(model),token.Token,model,progress);
                    if(pending!=token||closing||ui.disposed||ui.exiting)return;
                    token.Token.ThrowIfCancellationRequested();
                    if(generation!=ui.textGeneration||model!=ui.TextModel(false)){Reset();Pane.Status.Text=L("连接已变化，结果未采用。","Connection changed. Reply discarded.");return;}
                    if(!ui.PermitReport(insertedDiary,insertedProjects,approved)){Reset();CanShare();return;}
                    var answer=PlanInsights.Decode(result,days);
                    drafts=answer.items;
                    Present(ui.ServiceName+L(" 建议 · "," · ")+Trim(answer.reason,300));
                }
                catch(Exception ex)
                {
                    if(pending==token&&!closing)
                        Pane.Status.Text=ex is MimoProblem?ex.Message:ex is OperationCanceledException?L("请求已取消或超时。","Request cancelled or timed out."):
                            L("未取得有效排期，未写入。可返回使用本地排期。","No valid plan returned. Nothing saved. Try local scheduling.");
                }
                finally{if(pending==token)pending=null;token.Dispose();}
            }
            void Present(string reason)
            {
                Mode(false,true);draftHost.Children.Clear();
                var info=ToolPane.Label(reason,false);info.Name="PlannerText";draftHost.Children.Add(info);
                var row=ToolPane.Row(draftHost);
                if(load.Parent is Panel)((Panel)load.Parent).Children.Remove(load);
                row.Children.Add(load);
                var adjust=Pane.Button(row,L("按余量重排","Rebalance"),delegate{
                    if(!drafts.All(ValidDates)){Pane.Status.Text=L("请先校正日期或时长。","Fix invalid dates or minutes first.");return;}
                    Snapshot().Arrange(drafts,days,budget);
                    Present(reason);
                },false);
                adjust.Margin=new Thickness(9,0,0,0);
                if(chart.Parent is Panel)((Panel)chart.Parent).Children.Remove(chart);
                draftHost.Children.Add(chart);
                var before=Snapshot();
                var reserved=new HashSet<string>(before.All.Where(s=>!s.Plan.Done&&(s.Plan.ProjectId??"")== (project??"")).Select(s=>s.Plan.Title),StringComparer.OrdinalIgnoreCase);
                foreach(var x in drafts)
                {
                    var form=new StackPanel();
                    var card=PCard(form,"Field",12,11);card.Margin=new Thickness(0,3,4,6);draftHost.Children.Add(card);
                    var headline=new DockPanel();
                    var keep=new CheckBox{IsChecked=x.Selected,Name="DraftInclude",VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(0,0,9,0)};
                    System.Windows.Automation.AutomationProperties.SetName(keep,L("采用这项","Include task"));
                    PDock(headline,keep,Dock.Left);form.Children.Add(headline);
                    var title=new TextBox{Name="DraftActionTitle",Text=x.title,IsReadOnly=x.Source!=null,MaxLength=120,Style=(Style)ui.window.FindResource("Field"),Height=32,Padding=new Thickness(7,4,7,4)};
                    headline.Children.Add(title);
                    var line=ToolPane.Row(form);
                    var from=ui.PDate(line,L("从","From"),x.From);from.Width=126;from.Name="DraftBegin";
                    var until=ui.PDate(line,L("至","To"),x.To);until.Width=126;until.Name="DraftDue";
                    var mins=Pane.Field(line,L("分钟","Min"),x.minutes.ToString(),false);mins.Width=64;mins.Name="DraftMinutes";mins.IsReadOnly=x.Source!=null;
                    mins.Margin=new Thickness(5,1,6,1);
                    var priority=ToolPane.Check(line,L("重点","Priority"),x.important);priority.IsEnabled=x.Source==null;
                    Action refresh=delegate {
                        x.Selected=keep.IsChecked==true;x.important=priority.IsChecked==true;x.title=title.Text.Trim();
                        x.start=from.SelectedDate.HasValue?LocalFiles.Day(from.SelectedDate.Value):null;
                        x.due=until.SelectedDate.HasValue?LocalFiles.Day(until.SelectedDate.Value):null;
                        int value; x.minutes=Int32.TryParse(mins.Text,out value)?value:0;
                        RefreshLoad(before);
                    };
                    keep.Click+=delegate{refresh();};priority.Click+=delegate{refresh();};
                    title.TextChanged+=delegate{refresh();};mins.TextChanged+=delegate{refresh();};
                    from.SelectedDateChanged+=delegate{refresh();};until.SelectedDateChanged+=delegate{refresh();};
                    if(x.Source!=null)
                        form.Children.Add(ToolPane.Label(L("改期已有计划，保留原清单和工作记录","Move existing plan, preserving steps and work records"),false));
                    else
                    {
                        if(reserved.Contains(x.title))form.Children.Add(ToolPane.Label(L("已有同名计划，请改名或取消勾选。","Name already used. Rename or deselect."),false));
                        var details=new StackPanel();
                        var exp=new Expander {Header=L("工作类型与清单","Type and steps")+"   ·   "+x.steps.Length,
                            Foreground=UiTheme.Get("Text"),Content=details,Margin=new Thickness(1,6,0,0)};
                        form.Children.Add(exp);
                        var types=ToolPane.Choices(details,L("类型","Type"),ui.LanguageEnglish?new[]{"Focus","Admin","Study","Writing"}:WorkStatistics.CategoryNames,x.category);
                        types.SelectionChanged+=delegate{x.category=types.SelectedIndex;};
                        var steps=Pane.Field(details,L("每行一项","One per line"),String.Join(Environment.NewLine,x.steps),true);
                        steps.MaxLength=4000;steps.TextChanged+=delegate{x.steps=steps.Text.Split('\n');};
                    }
                }
                RefreshLoad(before);
            }
            bool ValidDates(ProposedWork x)
            {
                return LocalFiles.IsDay(x.start)&&LocalFiles.IsDay(x.due)&&days.Contains(x.From)&&days.Contains(x.To)&&x.From<=x.To &&
                    x.minutes>=1&&x.minutes<=(x.Source==null?1440:1000000);
            }
            void Forecast(Dictionary<DateTime,int> busy)
            {
                chart.Children.Clear();
                // 计划过长时按连续日期分组；每组标出负担最大的一天，避免用均值掩盖超量。
                int stride=(days.Length+6)/7;
                double maximum=Math.Max(budget,busy.Values.Max());
                for(int i=0;i<days.Length;i+=stride)
                {
                    var slice=days.Skip(i).Take(stride).ToList();
                    var at=slice.OrderByDescending(day=>busy[day]).First();
                    bool over=busy[at]>budget;
                    var block=new StackPanel();
                    var amount=PText(busy[at]+L(" 分","m"),12,over?"Alert":"Ink",true);
                    amount.HorizontalAlignment=HorizontalAlignment.Center;block.Children.Add(amount);
                    var track=new Grid{Height=6,Margin=new Thickness(5,5,5,4),Background=UiTheme.Get("Track")};
                    double fraction=busy[at]/maximum;
                    track.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(fraction,GridUnitType.Star)});
                    track.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1-fraction,GridUnitType.Star)});
                    track.Children.Add(new Border{Background=UiTheme.Get(over?"Alert":"Leaf"),CornerRadius=new CornerRadius(3)});
                    block.Children.Add(track);
                    var dayLabel=PText(at.ToString("MM.dd")+(stride>1?L(" 峰"," peak"):""),11);
                    dayLabel.HorizontalAlignment=HorizontalAlignment.Center;block.Children.Add(dayLabel);
                    var cell=PCard(block,over?"WarnSurface":"Soft",10,7);
                    cell.Margin=new Thickness(2,0,2,0);
                    cell.ToolTip=String.Join("\n",slice.Select(day=>LocalFiles.Day(day)+"    "+busy[day]+" / "+budget));
                    chart.Children.Add(cell);
                }
            }
            void RefreshLoad(PlanInsights profile)
            {
                var chosen=drafts.Where(x=>x.Selected).ToList();
                apply.IsEnabled=launch.IsEnabled=false;
                load.Text=L("选中 ","Selected ")+chosen.Count+"   ·   "+L("每天 ","Daily ")+budget+L(" 分钟"," min");
                if(chosen.Count==0||chosen.Any(x=>!ValidDates(x)||String.IsNullOrWhiteSpace(x.title)))
                {chart.Children.Clear();Pane.Status.Text=L("请勾选任务，核对日期范围、工作日和分钟数。","Select tasks and check dates, weekdays and minutes.");return;}
                var busy=profile.Load(days,drafts,true,budget);
                Forecast(busy);
                int excess=busy.Values.Sum(m=>Math.Max(0,m-budget));
                var peak=busy.OrderByDescending(k=>k.Value).First();
                load.Text+="   ·   "+L("合计 ","Total ")+chosen.Sum(x=>x.minutes)+L(" 分钟"," min");
                load.ToolTip=String.Join("\n",busy.Select(k=>LocalFiles.Day(k.Key)+"    "+k.Value+" / "+budget));
                Pane.Status.Foreground=UiTheme.Get(excess>0?"Alert":"Muted");
                Pane.Status.Text=(excess>0?L("预计超出 "+excess+" 分钟，建议调整。","Over budget by "+excess+" min. "):"")+
                    L("最满的一天 ","Peak ")+peak.Key.ToString("MM.dd")+"  ·  "+peak.Value+" / "+budget+L(" 分钟（含已有安排）"," min incl. existing work");
                apply.IsEnabled=true;
                launch.IsEnabled=chosen.First().From==DateTime.Today;
                launch.ToolTip=L("首项从今天开始时可以直接计时","Start when the first selected task starts today");
            }
            void Apply(bool run)
            {
                try
                {
                    if(closing||drafts==null)return;
                    if(parent!=null&&(parent!=ui.settings.Planner.Find(parent.Id)||parent.Done||LocalFiles.Json(parent)!=parentStamp))
                        throw new ArgumentException(L("目标已变化，请重新规划。","The goal has changed. Reopen the assistant."));
                    var batch=new List<ScheduledPlan>();
                    var used=new HashSet<string>(ui.settings.Planner.Items.Values.Where(p=>!p.Done&&(p.ProjectId??"")== (project??"")).Select(p=>p.Title),StringComparer.OrdinalIgnoreCase);
                    foreach(var x in drafts.Where(t=>t.Selected))
                    {
                        if(!ValidDates(x)||x.From<DateTime.Today)throw new ArgumentException(L("核对起止时间。","Check dates."));
                        if(x.Source==null&&!used.Add(x.title))throw new ArgumentException(L("请改名或取消重复项 · ","Rename or uncheck duplicate · ")+x.title);
                        if(x.Source!=null && (x.Original!=LocalFiles.Json(ui.settings.Planner.Find(x.Source.Id)) ||
                            ui.Notes.Active!=null&&ui.Notes.Active.PlannerId==x.Source.Id))throw new ArgumentException(L("任务已变化，请重排。","Task changed. Refresh draft."));
                        batch.Add(x.Make(project,parent==null?null:parent.Id,session));
                    }
                    if(batch.Count==0)return;
                    if(run&&(batch[0].Start!=DateTime.Today||ui.PlanBusy||ui.engine.IsBreak))
                        throw new ArgumentException(L("当前无法直接开始，请选择加入计划。","Cannot start now. Use Add to plans."));
                    ui.CommitProposals(batch,L("已加入计划 · ","Plans updated · ")+batch.Count);
                    Pane.View.Close();
                    if(run)ui.LaunchPlan(batch[0],false);
                }catch(Exception ex){Pane.Status.Text=ex is ArgumentException?ex.Message:L("保存失败，原计划保留。","Save failed. Plans unchanged.");}
            }
        }

        void CommitProposals(List<ScheduledPlan> updates,string message)
        {
            var book=settings.Planner;
            var old=updates.ToDictionary(p=>p.Id,p=>book.Find(p.Id));
            Action rollback=delegate {
                foreach(var entry in old)if(entry.Value==null)book.Items.Remove(entry.Key);else book.Items[entry.Key]=entry.Value;
            };
            try
            {
                foreach(var p in updates)book.Put(p);
                if(!Save(store.Save))throw new ArgumentException(L("写入失败，已撤回这批修改。","Could not save. Rolled back."));
            }catch{rollback();throw;}
            var saved=updates.ToDictionary(p=>p.Id,p=>LocalFiles.Json(p));
            var noteKeys=Notes.Entries.Where(r=>r.PlannerId!=null&&saved.ContainsKey(r.PlannerId)).Select(r=>r.Id).ToList();
            if(!PlannerVisible)C<RadioButton>("PlannerNav").IsChecked=true;
            planProject=null;planSearch="";gantt=false;foldedPlans.Clear();planFilter=PlanFilter.All;
            if(updates.All(p=>p.Start.HasValue))
            {
                planAnchor=updates.Min(p=>p.Start.Value);
                var last=updates.Max(p=>p.Finish.Value);
                foreach(var scale in new[]{PlanScale.Day,PlanScale.Week,PlanScale.Month,PlanScale.Quarter,PlanScale.Year})
                    if(new PlanPeriod(planAnchor,scale).End>=last){planScale=scale;planFilter=PlanFilter.Period;break;}
            }
            planPage=0;
            PlanChanged(message,delegate{
                if(saved.Any(p=>LocalFiles.Json(book.Find(p.Key))!=p.Value)||
                   !noteKeys.SequenceEqual(Notes.Entries.Where(r=>r.PlannerId!=null&&saved.ContainsKey(r.PlannerId)).Select(r=>r.Id)) ||
                   book.Items.Values.Any(p=>!saved.ContainsKey(p.Id)&&((p.Parent!=null&&old.ContainsKey(p.Parent)&&old[p.Parent]==null)||
                   (p.Requires!=null&&old.ContainsKey(p.Requires)&&old[p.Requires]==null))))
                    throw new ArgumentException(L("计划已有改动或新轮次，请逐项核对。","Plans have changed or been used. Review individually."));
                rollback();
            });
            if(planScroll!=null)planScroll.ScrollToTop();
        }
    }
}
