// SPDX-License-Identifier: MPL-2.0
using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Linq;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using System.Globalization;
using System.Windows.Media;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        PlanChatDesk chatDesk;
        void OpenPlanChat(){StartPlanChat(null,null,null,null);}
        void StartPlanChat(string seed,DateTime? day,ScheduledPlan parent,DigestReport source,string review=null)
        {
            if(chatDesk!=null){
                ShowTool(chatDesk.Dialog,false);
                if(parent!=null || review!=null)chatDesk.Dialog.Status.Text=L("已有未关闭的对话，请先处理当前草案。","Finish the current chat before starting this review.");
                else if(!String.IsNullOrWhiteSpace(seed))chatDesk.Offer(seed,source);
                return;
            }
            engine.RecordWorkThrough(DateTime.UtcNow);
            chatDesk=new PlanChatDesk(this,seed,day,parent,source,review);
            PlanPane(chatDesk.Dialog);
        }
        sealed partial class PlanChatDesk
        {
            internal readonly ToolPane Dialog;
            readonly DesktopController ui;
            readonly Grid grid=new Grid();
            readonly DockPanel left=new DockPanel(),right=new DockPanel();
            readonly Border rightPanel;
            readonly StackPanel messages=new StackPanel(),cards=new StackPanel();
            readonly StackPanel controls=new StackPanel();
            readonly ScrollViewer historyScroll,draftScroll;
            readonly WrapPanel suggestions,toolbar;
            readonly UniformGrid phase=new UniformGrid{Rows=1,Columns=4,Margin=new Thickness(2,6,4,8)};
            readonly TextBox input,budget;
            readonly TextBlock status,summary,scope;
            readonly ComboBox project;
            readonly List<string> projects;
            readonly DatePicker from,until;
            readonly CheckBox weekdays;
            readonly CheckBox useReview,reviseParent,sourceConsent;
            readonly string review;
            readonly Button ask,make,undo,save,tab,mode,reset,local;
            readonly ScheduledPlan parent;
            readonly string parentStamp;
            readonly PlanDialogue chat;
            readonly List<Func<bool>> edits=new List<Func<bool>>();
            readonly Stack<Snapshot> snapshots=new Stack<Snapshot>();
            readonly List<DigestReport> origins=new List<DigestReport>();
            CancellationTokenSource job;
            bool busy,closed,online,showDraft,setting,fastSend,approval;
            bool usedReview;
            string approvedModel;
            internal int? ReviewCategory;
            internal string OnlyOpenStep;
            internal Func<bool> CheckReview;
            bool Relevant()
            {
                if(CheckReview==null||CheckReview())return true;
                Dialog.Status.Text=L("复盘引用的计划或工时已有变化，请重新打开复盘。","Reviewed plans or time changed. Reopen the review.");
                return false;
            }
            decimal displayedEstimate;
            Snapshot sending;
            ToolPane preview;
            string L(string zh,string en){return ui.L(zh,en);}
            PlanInsights Profile(){return new PlanInsights(ui.settings,ui.work,DateTime.Today);}
            Button Button(Panel target,string title,Action action,string name,bool primary=false)
            {
                var b=ui.PButton(title,action,name,primary?"SoftButton":"HistoryAction");
                b.Margin=new Thickness(2,3,3,3);b.Padding=new Thickness(10,6,10,6);
                if(target!=null)target.Children.Add(b);return b;
            }
            static TextBlock Text(string value,double size=13,string color="Ink",bool bold=false)
            {
                var b=PText(value,size,color,bold);b.TextWrapping=TextWrapping.Wrap;b.TextTrimming=TextTrimming.None;
                b.Margin=new Thickness(0,3,0,4);return b;
            }
            static ScrollViewer Scroll(Panel panel)
            {
                return new ScrollViewer{Content=panel,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,
                    VerticalScrollBarVisibility=ScrollBarVisibility.Auto,CanContentScroll=false};
            }
            int approvedGeneration;
            internal PlanChatDesk(DesktopController owner,string seed,DateTime? day,ScheduledPlan target,DigestReport source,string context)
            {
                review=context;
                ui=owner;parent=target;parentStamp=LocalFiles.Json(target);
                var prefs=ui.SeedPlan(target);
                chat=new PlanDialogue(DateTime.Today,prefs.SessionMinutes,prefs.Category,ui.settings.Planner.DailyMinutes>0?ui.settings.Planner.DailyMinutes:100,ui.LanguageEnglish);
                if(day.HasValue){
                    chat.Start=day.Value.Date;chat.End=chat.Start.AddDays(6);chat.HasDates=true;
                }
                if(target!=null&&!day.HasValue&&target.Finish>=chat.Today){
                    chat.Start=target.Start>chat.Today?target.Start.Value:chat.Today;
                    chat.End=target.Finish.Value;chat.HasDates=(chat.End-chat.Start).Days<=365;
                    if(!chat.HasDates)chat.End=chat.Start.AddDays(6);
                }
                if(source!=null)origins.Add(source);
                Dialog=new ToolPane(ui.window,L("对话定计划","Plan together"),952,728,grid);
                Dialog.View.MinWidth=430;Dialog.View.MinHeight=410;
                Dialog.View.ResizeMode=ResizeMode.CanResize;
                Dialog.View.Closed+=delegate{closed=true;Cancel();if(preview!=null)preview.View.Close();ui.chatDesk=null;};
                var top=new DockPanel{Margin=new Thickness(0,0,0,9)};
                Dialog.Body.Children.Add(top);
                var actions=ToolPane.Row(top);DockPanel.SetDock(actions,Dock.Right);
                tab=Button(actions,L("看草案","Draft"),()=>Toggle(!showDraft),"ChatToggle");
                reset=Button(actions,L("重新开始","Reset"),Restart,"ChatReset");
                top.Children.Add(Text(L("对话定计划","Plan together"),21,"Ink",true));
                var cols=new[]{new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)},new ColumnDefinition{Width=new GridLength(1.04,GridUnitType.Star)}};
                foreach(var c in cols)grid.ColumnDefinitions.Add(c);
                rightPanel=PCard(right,"Paper",16,14,true);
                grid.Children.Add(left);grid.Children.Add(rightPanel);
                PDock(left,controls,Dock.Bottom);
                var head=new DockPanel();PDock(left,head,Dock.Top);
                online=ui.TextAvailable;
                local=Button(null,L("本机引导","Local"),()=>{online=false;fastSend=false;Refresh();},"ChatLocal",true);
                PDock(head,local,Dock.Left);
                mode=Button(null,L("在线对话","Online chat"),()=>{online=true;fastSend=false;Refresh();}, "ChatMode",true);
                PDock(head,mode,Dock.Left);
                var connect=Button(null,L("连接设置","Connection"),ui.OpenPlannerConnection,"ChatConnect");
                PDock(head,connect,Dock.Right);
                scope=Text("",11,"Muted");head.Children.Add(scope);
                PDock(left,phase,Dock.Top);
                historyScroll=Scroll(messages);historyScroll.Name="ChatTranscript";
                left.Children.Add(historyScroll);
                sourceConsent=ToolPane.Check(controls,L("允许本次对话包含周报带入的项目资料","Allow the report’s project data in this conversation"),false);
                sourceConsent.Name="ChatProjectConsent";
                sourceConsent.Visibility=origins.Any(r=>r.UsesProjects)?Visibility.Visible:Visibility.Collapsed;
                sourceConsent.Click+=delegate {fastSend=false;Refresh();};
                suggestions=ToolPane.Row(controls);
                if(!String.IsNullOrEmpty(review)){
                    var panel=new StackPanel();
                    panel.Children.Add(Text(review,12,"Muted"));
                    var expand=new Expander{Name="ChatReviewDetail",Header=L("预览本次复盘资料","Review context"),Content=
                        new ScrollViewer{Content=panel,MaxHeight=104,VerticalScrollBarVisibility=ScrollBarVisibility.Auto}};
                    controls.Children.Add(expand);
                    useReview=ToolPane.Check(controls,L("附上这份复盘（含名称、用时和待办）","Include names, time and open steps"),false);
                    useReview.Name="ChatUseReview";
                    useReview.Click+=delegate{fastSend=false;Refresh();};
                }
                input=Dialog.Field(controls,L("说说你的想法　·　Ctrl+Enter 发送","Describe your goal · Ctrl+Enter to send"),seed??"",true);
                input.Name="ChatInput";input.Height=74;input.MaxLength=3500;
                input.PreviewKeyDown+=delegate(object sender,KeyEventArgs e){
                    if(e.Key==Key.Enter&&Keyboard.Modifiers==ModifierKeys.Control){e.Handled=true;Submit(false);}
                };
                var send=ToolPane.Row(controls);
                ask=Button(send,"",()=>Submit(false),"ChatSend",true);
                make=Button(send,L("直接出草案","Draft now"),()=>Submit(true),"ChatDraftNow");
                undo=Button(send,L("退一步","Back one turn"),Undo,"ChatBack");
                var rhead=new StackPanel();
                PDock(right,rhead,Dock.Top);
                summary=Text("",16,"Ink",true);summary.Name="ChatSummary";rhead.Children.Add(summary);
                var projRow=ToolPane.Row(rhead);
                projRow.Children.Add(Text(L("归入项目  ","Project  "),12,"Muted"));
                var opts=ui.BuildEntryProjectOptions(prefs.ProjectId);
                projects=opts.Select(v=>v.Key).ToList();
                project=ToolPane.Choices(projRow,L("仅保存在本机的项目选择","Local project selection"),
                    opts.Select(v=>v.Label).ToArray(),Math.Max(0,projects.IndexOf(prefs.ProjectId)));
                project.Width=194;project.Name="ChatProject";project.IsEnabled=target==null;
                if(target!=null){
                    rhead.Children.Add(Text(L("将新增子任务 · ","Subtasks of · ")+target.Title,12,"Muted"));
                    reviseParent=ToolPane.Check(rhead,L("同时更新原目标预计用时","Also update the original estimate"),false);
                    reviseParent.Name="ChatReviseEstimate";
                    reviseParent.Click+=delegate{Refresh();};
                }
                var timing=new Expander{Name="ChatTiming",Header=L("排期和每天可用时间","Dates & daily time"),Margin=new Thickness(2,4,0,6)};
                var prefsPanel=new StackPanel();timing.Content=prefsPanel;rhead.Children.Add(timing);
                var dateRow=ToolPane.Row(prefsPanel);
                from=ui.PDate(dateRow,L("开始","From"),chat.Start);from.Name="ChatFrom";
                until=ui.PDate(dateRow,L("截止","Until"),chat.End);until.Name="ChatUntil";
                var timeRow=ToolPane.Row(prefsPanel);
                budget=Dialog.Field(timeRow,L("每天可用分钟","Minutes per day"),chat.Budget.ToString(),false);
                budget.Width=60;budget.Name="ChatBudget";budget.Margin=new Thickness(8,0,10,0);
                weekdays=ToolPane.Check(timeRow,L("只排工作日","Weekdays only"),false);weekdays.Name="ChatWeekdays";
                from.SelectedDateChanged+=delegate{if(!setting)chat.HasDates=true;};
                until.SelectedDateChanged+=delegate{if(!setting)chat.HasDates=true;};
                budget.TextChanged+=delegate{if(!setting)chat.HasBudget=true;};
                Button(timeRow,L("本机重排","Reflow"),Reflow,"ChatReflow");
                toolbar=ToolPane.Row(rhead);toolbar.Visibility=Visibility.Collapsed;
                Button(toolbar,L("全部勾选","Select all"),()=>SelectAll(true),"ChatSelectAll");
                Button(toolbar,L("全部取消","Select none"),()=>SelectAll(false),"ChatSelectNone");
                Button(toolbar,L("估时与负荷","Load check"),ReviewLoad,"ChatCheckLoad");
                Button(toolbar,L("按预算重排","Reflow"),Reflow,"ChatFitBudget",true).ToolTip=L("本机调整勾选项的日期，可退回上一步。","Locally reschedule selected dates. You can undo this.");
                Button(toolbar,L("比较编辑","Compare"),CompareEdits,"ChatCompareEdits").ToolTip=L("展开任务直接修改后，和编辑前对照。","Compare your own edits with the last draft.");
                status=Text("",12,"Muted");status.Name="ChatLoad";rhead.Children.Add(status);
                draftScroll=Scroll(cards);draftScroll.Name="ChatDrafts";right.Children.Add(draftScroll);
                save=Dialog.Button(Dialog.Actions,L("加入勾选计划","Add selected"),Save,true);save.Name="ChatCommit";
                AttachDraftTools();
                grid.SizeChanged+=delegate{Layout();};
                Dialog.View.SizeChanged+=delegate{Layout();};
                Dialog.View.Loaded+=delegate{Layout();input.Focus();};
                Layout();First();
            }
            void Layout()
            {
                bool narrow=(grid.ActualWidth>0?grid.ActualWidth:Dialog.View.Width-36)<765;
                tab.Visibility=narrow?Visibility.Visible:Visibility.Collapsed;
                left.Visibility=narrow&&showDraft?Visibility.Collapsed:Visibility.Visible;
                bool showRight=!narrow||showDraft;
                rightPanel.Visibility=showRight&&pending==null?Visibility.Visible:Visibility.Collapsed;
                diffPanel.Visibility=showRight&&pending!=null?Visibility.Visible:Visibility.Collapsed;
                Grid.SetColumn(diffPanel,narrow?0:1);Grid.SetColumnSpan(diffPanel,narrow?2:1);
                Grid.SetColumn(rightPanel,narrow?0:1);Grid.SetColumnSpan(rightPanel,narrow?2:1);Grid.SetColumnSpan(left,narrow?2:1);
                left.Margin=new Thickness(0,0,narrow?0:12,0);
                scope.Visibility=grid.ActualWidth>0&&grid.ActualWidth<380?Visibility.Collapsed:Visibility.Visible;
                tab.Content=showDraft?L("回对话","Chat"):pending==null?L("看草案","Draft"):L("看改动","Changes");
            }
            void Toggle(bool value){showDraft=value;Layout();}
            internal void Offer(string seed,DigestReport source)
            {
                if(busy||approval||pending!=null||input.Text.Trim().Length>0||chat.Turns.Count!=0||chat.Items.Count!=0){
                    Dialog.Status.Text=L("已有对话，未覆盖内容。请先处理当前草案。","An existing conversation is open. Its contents were kept.");return;
                }
                if(source!=null)origins.Add(source);
                sourceConsent.IsChecked=false;sourceConsent.Visibility=origins.Any(r=>r.UsesProjects)?Visibility.Visible:Visibility.Collapsed;
                input.Text=seed;fastSend=false;Refresh();input.Focus();
            }
            void First()
            {
                messages.Children.Clear();snapshots.Clear();
                Bubble(false,parent!=null?L("想先攻克哪一步？输入框中的文字将作为消息发送。你也可以在本机把每一行排成子任务。",
                    "Which part should come first? Input becomes your message. Local mode treats each line as a subtask."):
                    useReview!=null?L("想从这次复盘里改进什么？可先展开复盘资料，勾选后再让 AI 提建议。","What would you like to improve? Review the details below before including them."):
                    L("你想完成什么？先说一句就好，我会帮你确认期限、可用时间，再排出可修改的草案。",
                    "What would you like to finish? Start with one sentence. We’ll work out your time and make an editable draft."));
                chat.Suggestions=ui.LanguageEnglish?new[]{"Draft a paper this week","Plan tomorrow","Prepare a presentation"}:
                    new[]{"本周完成花园草图","安排明天的工作","准备一次汇报"};
                Render();
            }
            void Restart()
            {
                if(busy||approval||pending!=null)return;
                if((chat.Turns.Count>0||input.Text.Length>0||chat.Items.Count>0)&&reset.Tag==null){
                    reset.Tag=true;reset.Content=L("确认清空","Clear chat?");Dialog.Status.Text=L("只清本次未保存的对话和草案。","Only the unsaved chat and draft will be cleared.");return;
                }
                reset.Tag=null;reset.Content=L("重新开始","Reset");input.Clear();chat.Goal="";
                origins.Clear();sourceConsent.Visibility=Visibility.Collapsed;sourceConsent.IsChecked=false;fastSend=usedReview=false;
                pending=redo=adopted=null;
                if(useReview!=null)useReview.IsChecked=false;
                if(reviseParent!=null)reviseParent.IsChecked=false;
                chat.Turns.Clear();chat.Items.Clear();chat.Start=DateTime.Today;chat.End=chat.Start.AddDays(6);
                chat.Weekdays=chat.HasDates=chat.HasBudget=false;chat.Budget=ui.settings.Planner.DailyMinutes>0?ui.settings.Planner.DailyMinutes:100;Dialog.Status.Text="";
                Toggle(false);First();
            }
            void Bubble(bool user,string label)
            {
                var wrap=new StackPanel();
                wrap.Children.Add(Text(user?L("我","You"):L("森时","Forestime"),11,"Muted",true));
                wrap.Children.Add(Text(label,14,"Ink"));
                var box=PCard(wrap,user?"Heat1":"Paper",13,12,true);
                box.Margin=user?new Thickness(27,5,4,6):new Thickness(1,5,23,6);
                messages.Children.Add(box);
            }
            void Refresh()
            {
                bool comparing=pending!=null;
                controls.Visibility=comparing?Visibility.Collapsed:Visibility.Visible;
                shelf.Visibility=comparing?Visibility.Collapsed:Visibility.Visible;
                bool active=busy||approval||comparing;
                foreach(var btn in new[]{local,mode}){
                    bool on=(btn==mode)==online;
                    btn.Background=UiTheme.Get(on?"Primary":"Soft");
                    btn.Foreground=UiTheme.Get(on?"OnPrimary":"Ink");
                }
                if(approvedGeneration!=ui.textGeneration||approvedModel!=ui.TextModel(true))fastSend=false;
                mode.Content=ui.ServiceName+L(" 对话"," chat");
                scope.Text=online?(fastSend?L("已允许续发","Sharing on"):L("发送前预览","Preview")):L("离线","Offline");
                scope.ToolTip=fastSend?L("点在线对话，恢复逐次预览。","Choose online chat again for per-turn preview."):null;
                input.IsEnabled=local.IsEnabled=mode.IsEnabled=right.IsEnabled=suggestions.IsEnabled=make.IsEnabled=reset.IsEnabled=!active;
                if(useReview!=null)useReview.IsEnabled=!active;
                sourceConsent.IsEnabled=!active;
                ask.Content=busy?L("停止生成","Stop"):online?L("发给 ","Send to ")+ui.ServiceName:L("下一步","Continue");
                ask.IsEnabled=!approval&&!comparing;
                undo.IsEnabled=!busy&&!approval&&snapshots.Count>0;
                undo.Content=comparing?L("撤回本次","Undo change"):L("退一步","Back one turn");
                shelf.IsEnabled=!active;
                resumeCompare.IsEnabled=!active;
                resumeCompare.Visibility=redo!=null&&pending==null?Visibility.Visible:Visibility.Collapsed;
                if(comparing)adoptChanges.IsEnabled=!busy&&!approval;
                save.Visibility=comparing?Visibility.Collapsed:Visibility.Visible;
                int n=chat.Items.Count(x=>x.Selected);
                summary.Text=n==0&&chat.Items.Count==0?L("我的草案","My draft"):
                    L("已选 ","Selected ")+n+" / "+chat.Items.Count+"   ·   "+ui.PlanTime(chat.Items.Where(x=>x.Selected).Sum(x=>(decimal)x.minutes));
                save.IsEnabled=!active&&n>0;
                if(reviseParent!=null){
                    bool can=!parent.Milestone&&!ui.settings.Planner.Items.Values.Any(x=>x.Parent==parent.Id);
                    if(!can)reviseParent.IsChecked=false;
                    reviseParent.Visibility=can&&n>0?Visibility.Visible:Visibility.Collapsed;
                    reviseParent.IsEnabled=can&&!active&&n>0;
                    if(can&&n>0){
                        displayedEstimate=RevisedMinutes();
                        reviseParent.Content=L("总估时 ","Estimate ")+(parent.Estimate.HasValue?ui.PlanTime(parent.Estimate.Value):"—")+" → "+ui.PlanTime(displayedEstimate)+
                            L("（已投入 + 所选）"," (spent + selected)");
                    }
                }
                save.Content=n==0?L("加入勾选计划","Add selected"):L("加入计划 · ","Add selected · ")+n;
                toolbar.Visibility=chat.Items.Count>0?Visibility.Visible:Visibility.Collapsed;
            }
            void Render()
            {
                chat.Identify();
                shownDraft=Capture();
                setting=true;from.SelectedDate=chat.Start;until.SelectedDate=chat.End;
                budget.Text=chat.Budget.ToString();weekdays.IsChecked=chat.Weekdays;setting=false;
                int at=chat.Items.Count>0?3:chat.Goal.Length==0?0:!chat.HasDates?1:!chat.HasBudget?2:3;
                phase.Children.Clear();
                var phases=ui.LanguageEnglish?new[]{"Goal","Dates","Time","Draft"}:new[]{"目标","期限","用时","草案"};
                for(int i=0;i<4;i++){
                    var text=Text((i+1)+"  "+phases[i],12,i==at?"OnPrimary":"Text",i==at);
                    text.HorizontalAlignment=HorizontalAlignment.Center;
                    var segment=PCard(text,i==at?"Primary":"Soft",9,3);
                    segment.Margin=new Thickness(0,0,5,0);phase.Children.Add(segment);
                }
                cards.Children.Clear();edits.Clear();suggestions.Children.Clear();
                if(chat.Items.Count==0){
                    var example=new StackPanel();
                    example.Children.Add(Text(L("先说目标，再一起定细节","One goal at a time"),16,"Ink",true));
                    example.Children.Add(Text(useReview!=null?L("试着问「哪项低估了用时？帮我把下一步缩小到一轮专注能完成。」","Try asking which tasks went over budget and how to shrink the next step to one focus session."):
                        L("例如「下周五之前完成论文第二章，每天有两个番茄。我还没整理完数据。」",
                        "Try “Finish chapter two by next Friday. I have two focus sessions a day and still need to clean up data.”"),14));
                    example.Children.Add(Text(L("可以一次说明，也可分几轮补充。日期和时长可在上方调整。只在点「加入计划」后保存。","Talk it through or specify everything at once. Only selected items are saved when you click Add."),12,"Muted"));
                    cards.Children.Add(PCard(example,"Soft",13,14));
                    status.Text=L("不会自动开始计时。","Timers never start automatically.");
                }else{
                    status.Text=L("展开一项即可修改日期、估时和步骤。","Expand an item to change dates, time and steps.");
                    int n=0;foreach(var x in chat.Items)Card(x,++n);
                }
                int j=0;
                foreach(var str in chat.Suggestions.Take(4)){
                    string t=str;
                    Button(suggestions,t.Length>22?t.Substring(0,21)+"…":t,delegate{
                        input.Text=t;input.CaretIndex=input.Text.Length;input.Focus();
                        if(!online&&chat.Turns.Count>0&&t!="加一项"&&t!="Add a task")Submit(false);
                    },"ChatChoice"+(++j),true).ToolTip=t;
                }
                Refresh();Layout();historyScroll.ScrollToEnd();draftScroll.ScrollToTop();
            }
            void Card(ProposedWork item,int n)
            {
                var body=new StackPanel();
                var row=new DockPanel();
                var keep=ToolPane.Check(row,"",item.Selected);keep.Name="ChatKeep"+n;
                System.Windows.Automation.AutomationProperties.SetName(keep,L("采纳建议 ","Accept ")+n);
                DockPanel.SetDock(keep,Dock.Left);
                var label=Text(n+"   "+item.title,14,"Ink",true);row.Children.Add(label);body.Children.Add(row);
                keep.Click+=delegate{item.Selected=keep.IsChecked==true;Refresh();};
                var exp=new Expander{Name="ChatEdit"+n,Margin=new Thickness(0,2,0,2)};
                body.Children.Add(exp);
                var edit=new StackPanel();exp.Content=edit;
                var name=Dialog.Field(edit,L("任务","Task"),item.title,false);name.Name="ChatTitle"+n;name.MaxLength=120;
                var timing=ToolPane.Row(edit);var a=ui.PDate(timing,L("开始","From"),item.From);var b=ui.PDate(timing,L("截止","Due"),item.To);
                a.Width=b.Width=135;a.Name="ChatStart"+n;b.Name="ChatDue"+n;
                var details=ToolPane.Row(edit);
                var cost=Dialog.Field(details,L("分钟","Minutes"),item.minutes.ToString(),false);cost.Width=64;cost.Margin=new Thickness(5,0,5,0);cost.Name="ChatMinutes"+n;
                var type=ToolPane.Choices(details,"Category",ui.LanguageEnglish?new[]{"Focus","Admin","Study","Writing"}:WorkStatistics.CategoryNames,item.category);
                type.Width=110;type.Name="ChatCategory"+n;
                var priority=ToolPane.Check(details,L("重点","Priority"),item.important);
                var steps=Dialog.Field(edit,L("每行一步，选填","Steps, one per line"),String.Join("\n",item.steps??new string[0]),true);
                steps.Name="ChatSteps"+n;steps.MaxLength=3600;steps.Height=75;
                Action update=delegate{
                    int m;
                    if(Int32.TryParse(cost.Text.Trim(),out m)&&m>=1&&m<=1440)item.minutes=m;
                    label.Text=n+"   "+name.Text.Trim();
                    exp.Header=String.Format("{0:MM/dd} – {1:MM/dd}   ·   {2}",a.SelectedDate,b.SelectedDate,ui.PlanTime(item.minutes));
                    Refresh();
                };
                name.TextChanged+=delegate{update();};cost.TextChanged+=delegate{update();};
                a.SelectedDateChanged+=delegate{update();};b.SelectedDateChanged+=delegate{update();};
                edits.Add(delegate{
                    if(!item.Selected)return true;
                    int m;
                    if(!Int32.TryParse(cost.Text.Trim(),out m)||m<1||m>1440||String.IsNullOrWhiteSpace(name.Text)||
                       !a.SelectedDate.HasValue||!b.SelectedDate.HasValue||a.SelectedDate>b.SelectedDate||type.SelectedIndex<0){
                        exp.IsExpanded=true;exp.BringIntoView();return false;
                    }
                    item.title=name.Text.Trim();item.minutes=m;item.category=type.SelectedIndex;item.important=priority.IsChecked==true;
                    item.start=LocalFiles.Day(a.SelectedDate.Value);item.due=LocalFiles.Day(b.SelectedDate.Value);
                    item.steps=steps.Text.Split('\n').Select(v=>v.Trim()).Where(v=>v.Length>0).Distinct().ToArray();
                    return true;
                });
                update();var box=PCard(body,"Soft",12,10,true);box.Margin=new Thickness(0,0,6,8);cards.Children.Add(box);
            }
            void SelectAll(bool on)
            {
                foreach(var box in cards.Children.OfType<Border>().Select(x=>(StackPanel)x.Child)
                    .Select(x=>(DockPanel)x.Children[0]).SelectMany(x=>x.Children.OfType<CheckBox>()))box.IsChecked=on;
                foreach(var item in chat.Items)item.Selected=on;
                Refresh();
            }
            bool Read()
            {
                int n;
                if(!Int32.TryParse(budget.Text,out n)||!from.SelectedDate.HasValue||!until.SelectedDate.HasValue){
                    Dialog.Status.Text=L("请核对排期日期和每日分钟数。","Check dates and minutes.");return false;
                }
                chat.Start=from.SelectedDate.Value;chat.End=until.SelectedDate.Value;chat.Budget=n;chat.Weekdays=weekdays.IsChecked==true;
                if(edits.Any(saveRow=>!saveRow())){Dialog.Status.Text=L("请核对勾选任务的名称、日期与时长。","Check selected titles, dates and durations.");Toggle(true);return false;}
                try{chat.Dates();return true;}catch(ArgumentException e){Dialog.Status.Text=e.Message;return false;}
            }
            void ReviewLoad()
            {
                if(!Read())return;
                var days=chat.Dates();
                if(chat.Items.Any(i=>i.Selected&&(!days.Contains(i.From)||!days.Contains(i.To)))){
                    status.Text=L("有任务排在可用日期外，调整日期或点「本机重排」。","Some dates are unavailable. Adjust the dates or use Reflow.");return;
                }
                var load=Profile().Load(days,chat.Items,true,chat.Budget);
                var conflicts=load.Where(a=>a.Value>chat.Budget).OrderBy(a=>a.Key).ToList();
                status.Text=conflicts.Count==0?L("范围内尚未超过每日预算。","Within the daily budget."):
                    L("超出每日预算 · ","Over budget · ")+String.Join("   ",conflicts.Take(4).Select(x=>x.Key.ToString("MM/dd")+" +"+(x.Value-chat.Budget)+" min"));
            }
            sealed class Snapshot
            {
                internal List<ProposedWork> Items;
                internal string Goal;internal int Turns,Budget;
                internal bool Weekdays,HasDates,HasBudget;
                internal DateTime Start,End;
                internal string[] Choices;
            }
            Snapshot Capture()
            {
                return new Snapshot{Goal=chat.Goal,Start=chat.Start,End=chat.End,Budget=chat.Budget,Turns=chat.Turns.Count,
                    Weekdays=chat.Weekdays,HasDates=chat.HasDates,HasBudget=chat.HasBudget,Choices=chat.Suggestions,
                    Items=chat.Items.Select(x=>x.DraftCopy()).ToList()};
            }
            void Restore(Snapshot snap)
            {
                chat.Start=snap.Start;chat.End=snap.End;chat.Budget=snap.Budget;chat.Weekdays=snap.Weekdays;
                chat.HasDates=snap.HasDates;chat.HasBudget=snap.HasBudget;chat.Goal=snap.Goal;chat.Suggestions=snap.Choices;
                chat.Items=snap.Items.Select(x=>x.DraftCopy()).ToList();
                if(chat.Turns.Count>snap.Turns)chat.Turns.RemoveRange(snap.Turns,chat.Turns.Count-snap.Turns);
            }
            void Undo()
            {
                if(snapshots.Count==0||busy||approval)return;
                var snap=snapshots.Pop();
                var last=pending??adopted;
                redo=last!=null&&last.Before==snap?last:null;
                pending=adopted=null;declined.Clear();
                if(chat.Turns.Count>snap.Turns)input.Text=chat.Turns[snap.Turns].text;
                Restore(snap);
                while(messages.Children.Count>chat.Turns.Count+1)messages.Children.RemoveAt(messages.Children.Count-1);
                Dialog.Status.Text=L("已退回上一步。","Last turn undone.");Render();
            }
            void Reflow()
            {
                if(pending!=null||!Read()||chat.Items.Count==0)return;
                var snap=Capture();
                snapshots.Push(snap);Profile().Arrange(chat.Items,chat.Dates(),chat.Budget);
                Render();ReviewLoad();Compare(snap,"","",false);
            }
            internal void OnProviderChanged()
            {
                if(closed)return;
                if(preview!=null)preview.View.Close();
                Cancel();fastSend=false;sourceConsent.IsChecked=false;
                if(useReview!=null)useReview.IsChecked=false;
                Dialog.Status.Text=ui.ServiceName+L(" · 发送前请重新核对资料。"," · Review the data before sending.");
                Refresh();
            }
            void Cancel(){
                if(job!=null){var old=job;job=null;old.Cancel();}
                busy=false;
                if(sending!=null&&!closed){Restore(sending);Render();}
                sending=null;
            }
            bool Allowed()
            {
                return InScope()&&Relevant()&&origins.All(r=>ui.PermitReport(r.UsesDiary||r.ActionUsesDiary,r.UsesProjects,sourceConsent.IsChecked==true));
            }
            decimal RevisedMinutes()
            {
                return Math.Ceiling(ui.SummaryOf(parent).Ticks/(decimal)TimeSpan.TicksPerMinute)+chat.Items.Where(i=>i.Selected).Sum(i=>(decimal)i.minutes);
            }
            string Payload(string line,bool draft)
            {
                return chat.Payload(line,draft,useReview!=null&&useReview.IsChecked==true?review:null);
            }
            void Submit(bool draft)
            {
                if(!busy&&!Relevant())return;
                if(busy){Cancel();fastSend=false;Dialog.Status.Text=L("已停止，草案未变。","Stopped. Draft unchanged.");Refresh();return;}
                if(approval||closed||pending!=null||!Read())return;
                var line=input.Text.Trim();
                if(line.Length==0&&online&&useReview!=null&&useReview.IsChecked==true)
                    line=L("结合估时与实际投入，找出最应调整的一点，并安排可执行的新步骤。避免重复已有任务。","Compare estimates to time spent. Recommend one change and plan concrete next actions without duplicating existing work.");
                if(line.Length==0&&draft&&chat.Goal.Length>0)line=L("请按当前条件出一份完整草案。","Draft a plan from the current constraints.");
                if(line.Length==0){input.Focus();Dialog.Status.Text=L("先写一个想完成的目标。","Start with a goal.");return;}
                if(chat.Turns.Count>=40){Dialog.Status.Text=L("已达 20 轮。请先保存草案，或重新开始。","20 turns reached. Save the draft or reset.");return;}
                reset.Tag=null;reset.Content=L("重新开始","Reset");
                var snapshot=Capture();
                try{
                    if(!online){
                        var result=chat.Local(line,Profile(),draft);
                        if(snapshot.Items.Count>0&&!SameWindow(snapshot,Capture()))
                            result=L("已列出改动。请核对日期、用时和每日合计，再决定是否采用。","Check the proposed dates, durations and daily totals before applying.");
                        chat.Say("user",line);chat.Say("assistant",result);
                        Finish(snapshot,line,result);return;
                    }
                    if(!Allowed()){Dialog.Status.Text=L("来源的隐私选项不允许发送。可切换到本机引导。","Sharing unavailable for this source. Use local mode.");return;}
                    if(usedReview&&useReview.IsChecked!=true){Dialog.Status.Text=L("已有回复参考了复盘资料。请重新开始或继续本机引导。","Prior replies used review data. Start over or continue locally.");return;}
                    if(!ui.TextAvailable){Dialog.Status.Text=L("尚未连接。请打开连接设置或切换本机引导。","Connect to a service or switch to local mode.");return;}
                    chat.ReadHints(line);
                    string text=Payload(line,draft);
                    if(fastSend&&approvedGeneration==ui.textGeneration&&approvedModel==ui.TextModel(true))Send(snapshot,text,line,draft);else Preview(snapshot,text,line,draft);
                }catch(ArgumentException e){Restore(snapshot);Render();Dialog.Status.Text=e.Message;}
            }
            void Finish(Snapshot snap,string line,string reply)
            {
                snapshots.Push(snap);Bubble(true,line);Bubble(false,reply);input.Clear();
                Dialog.Status.Text=chat.Items.Count>0?L("草案尚未保存。可以继续说，也可以修改后勾选加入。","Draft only. Keep talking or edit the selected items."):
                    L("可以直接补充你的想法。","Add details in your own words.");
                Render();if(chat.Items.Count>0){Toggle(true);ReviewLoad();}
                Compare(snap,line,reply,true);
                Refresh();
            }
            void Preview(Snapshot snap,string text,string line,bool draft)
            {
                approval=true;Refresh();
                var view=preview=new ToolPane(Dialog.View,L("确认本次对话内容","Review this message"),625,536);
                if(useReview!=null&&useReview.IsChecked==true)view.Body.Children.Add(ToolPane.Label(L("已选复盘资料，内容列在下方。","Selected review context is included below."),true));
                string model=ui.TextModel(true);
                int generation=ui.textGeneration;
                view.Body.Children.Add(ToolPane.Label(ui.ServiceName+L(" · 可能计费"," · Usage charges may apply")+" · "+model,true));
                view.Body.Children.Add(ToolPane.Label(L("只含本次输入、目标、最近对话、勾选的草案和排期条件，以及固定规划指令。不会自动附加项目、工作笔记、三行日志或其它报告。","Only your message, goal, recent turns, selected items and dates are sent with fixed instructions. No other records are attached."),false));
                var summary=new StackPanel();
                summary.Children.Add(Text(L("本轮消息","This message"),12,"Muted",true));
                summary.Children.Add(new ScrollViewer{MaxHeight=78,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,Content=Text(line,15,"Ink",true)});
                summary.Children.Add(Text(LocalFiles.Day(chat.Start)+" – "+LocalFiles.Day(chat.End)+L("   ·   每天 ","   ·   Daily ")+chat.Budget+L(" 分钟"," min"),13));
                summary.Children.Add(Text(String.Format(L("附带 {0} 条对话、{1} 项勾选草案。","Includes {0} messages and {1} selected items."),Math.Min(10,chat.Turns.Count),chat.Items.Count(x=>x.Selected)),12,"Muted"));
                view.Body.Children.Add(PCard(summary,"Soft",12,10));
                var raw=new StackPanel();
                if(chat.Turns.Count>0)view.Body.Children.Add(ToolPane.Label(L("取消勾选只移除本次草案项。若原消息提及这项内容，最近对话中仍会保留。可重新开始以清除。","Unchecking an item does not erase earlier messages. Reset to clear them."),false));
                var box=view.Field(raw,L("发送数据原文","Data to send"),text,true);
                box.Name="ChatPayload";box.IsReadOnly=true;box.Height=146;
                view.Body.Children.Add(new Expander{Content=raw,Name="ChatInspect",Header=L("展开核对完整数据","Check the full payload"),Margin=new Thickness(0,8,0,5)});
                var opt=ToolPane.Check(view.Body,L("这次对话后续直接发送，关闭窗口后失效","Send later turns directly until this chat closes"),false);opt.Name="ChatFast";
                bool sent=false;
                view.Button(view.Actions,L("确认发送","Send now"),delegate{
                    if(closed||sent)return;
                    if(!Allowed()||generation!=ui.textGeneration||model!=ui.TextModel(true)||text!=Payload(line,draft)){
                        view.View.Close();Dialog.Status.Text=L("发送范围有变化，未发送。","Scope changed. Not sent.");return;
                    }
                    sent=true;approvedGeneration=generation;approvedModel=model;fastSend=opt.IsChecked==true;view.View.Close();
                    Send(snap,text,line,draft);
                },true).Name="ChatConfirmSend";
                view.Button(view.Actions,L("取消","Cancel"),view.View.Close,false);
                view.View.Closed+=delegate{
                    approval=false;preview=null;
                    if(!sent&&!closed){Restore(snap);Render();Dialog.Status.Text=L("未发送。","Not sent.");}
                    if(!closed)Refresh();
                };
                if(Dialog.View.IsVisible)view.View.Owner=Dialog.View;
                ui.ShowTool(view,false);
            }
            async void Send(Snapshot snap,string text,string line,bool draft)
            {
                if(closed||busy||approvedGeneration!=ui.textGeneration||approvedModel!=ui.TextModel(true)||!Allowed()||text!=Payload(line,draft))return;
                var token=job=new CancellationTokenSource();
                token.CancelAfter(TimeSpan.FromSeconds(75));sending=snap;busy=true;Refresh();
                Dialog.Status.Text=ui.ServiceName+L(" 正在整理你的想法…"," is working on your plan…");
                try{
                    if(ui.digestClient==null)ui.digestClient=new MimoClient();
                    Action<int> progress=delegate(int chars){
                        ui.Dispatch(delegate{
                            if(job!=token||closed||ui.disposed||ui.exiting)return;
                            Dialog.Status.Text=ui.ServiceName+L(" 正在流式整理思路 · 已接收 "+chars+" 字…"," streaming reply · "+chars+" chars…");
                        });
                    };
                    var result=await ui.digestClient.DiscussAsync(text,ui.TextKeyFor(approvedModel),token.Token,approvedModel,progress);
                    if(job!=token||closed||ui.disposed||ui.exiting)return;
                    token.Token.ThrowIfCancellationRequested();
                    if(approvedGeneration!=ui.textGeneration||approvedModel!=ui.TextModel(true)||!Allowed()||text!=Payload(line,draft))throw new FormatException();
                    var answer=chat.Parse(result);
                    if(useReview!=null&&useReview.IsChecked==true)usedReview=true;
                    // 单一目标首次拆成下一步时沿用原工作类型，用户仍可在卡片里直接修改。
                    if(snap.Turns==0&&answer.items.Count==1&&
                       !System.Text.RegularExpressions.Regex.IsMatch(line,"类别|类型|改成|改为|category|change to",System.Text.RegularExpressions.RegexOptions.IgnoreCase)){
                        if(parent!=null)answer.items[0].category=parent.Category;
                        else if(usedReview&&ReviewCategory.HasValue){
                            answer.items[0].category=ReviewCategory.Value;
                            if(OnlyOpenStep!=null&&System.Text.RegularExpressions.Regex.IsMatch(line,
                               "最小行动|只做一步|只做剩下|只做剩余|smallest next|one small action",System.Text.RegularExpressions.RegexOptions.IgnoreCase))
                                answer.items[0].steps=new[]{OnlyOpenStep};
                        }
                    }
                    string move=answer.items.Count==0&&snap.Items.Count>0?chat.CheckMove(line):"";
                    var trial=answer.items.Count==0&&snap.Items.Count>0?chat.TrialEdit(line):null;
                    if(trial!=null)answer.items.Add(trial);
                    else if(answer.items.Count==0&&snap.Items.Count>0)Restore(snap);
                    chat.Accept(line,answer);
                    Finish(snap,line,chat.Turns.Last().text);
                    if(trial!=null&&pending!=null)Dialog.Status.Text=L("AI 正在征求意见。右侧按你的指令在本机试排，采用前可以改选。","AI asked for clarification. The preview uses your requested edit locally.");
                    if(move.Length>0)status.Text=move;
                    if(answer.items.Count==0&&snap.Items.Count>0)
                        Dialog.Status.Text=L("这次回复没有附新草案。已保留原日期和用时，请确认后继续。","No revised draft was supplied. Original dates and durations kept.");
                }catch(Exception ex){
                    if(job==token&&!closed){
                        Restore(snap);fastSend=false;Render();
                        Dialog.Status.Text=ex is MimoProblem?ex.Message:ex is OperationCanceledException?
                          L("请求已取消或超时，草案保留。","Cancelled or timed out. Draft retained."):
                          L("回复无效或条件改变，原草案保留。可重试或切换本机。","Invalid reply or changed settings. Draft retained. Retry or switch to local.");
                    }
                }finally{if(job==token){job=null;sending=null;busy=false;if(!closed)Refresh();}token.Dispose();}
            }
            void Save()
            {
                if(busy||approval||closed||pending!=null||!Read()||!Relevant())return;
                if(!InScope()){Dialog.Status.Text=L("账户或资料库已切换，请重新打开。","Account or profile changed. Reopen this draft.");return;}
                try{
                    string pid=projects[project.SelectedIndex];
                    if(String.IsNullOrWhiteSpace(pid))pid=null;
                    if(pid!=null&&(ui.Projects.Find(pid)==null||ui.Projects.Find(pid).Archived))
                        throw new ArgumentException(L("项目已变化，请重新选择。","Project changed. Choose it again."));
                    if(parent!=null && (LocalFiles.Json(ui.settings.Planner.Find(parent.Id))!=parentStamp||parent.Done))
                        throw new ArgumentException(L("上级目标已变化，请重新打开。","Parent changed. Reopen the chat."));
                    var rows=chat.Items.Where(i=>i.Selected).ToList();
                    if(rows.Count==0)return;
                    var days=chat.Dates();
                    var existing=new HashSet<string>(ui.settings.Planner.Items.Values.Where(p=>!p.Done&&
                        p.Parent==(parent==null?null:parent.Id)&&p.ProjectId==pid).Select(p=>p.Title.Trim()),StringComparer.OrdinalIgnoreCase);
                    var updates=new List<ScheduledPlan>();
                    foreach(var r in rows){
                        if(parent!=null&&parent.Finish>=DateTime.Today&&(r.From<parent.Start||r.To>parent.Finish))
                            throw new ArgumentException(L("子任务超出目标日期，请先调整日期或延长原目标。","A subtask is outside the parent dates. Adjust it or extend the parent first."));
                        if(!days.Contains(r.From)||!days.Contains(r.To))
                            throw new ArgumentException(L("草案日期在所选范围外，请调整或本机重排。","Draft dates outside the range. Adjust or reflow."));
                        if(!existing.Add(r.title.Trim()))throw new ArgumentException(L("存在同名未完成计划，请核对名称 · ","An open plan already has this name · ")+r.title);
                        var fresh=r.Make(pid,parent==null?null:parent.Id,chat.Session);
                        fresh.Scale=r.To==r.From?PlanScale.Day:PlanScale.Week;
                        updates.Add(fresh);
                    }
                    int accepted=updates.Count;
                    if(reviseParent!=null&&reviseParent.IsChecked==true){
                        if(parent.Milestone||ui.settings.Planner.Items.Values.Any(x=>x.Parent==parent.Id)||RevisedMinutes()!=displayedEstimate){
                            Refresh();throw new ArgumentException(L("原计划投入或子任务已变化，请重新核对估时。","Time or child tasks changed. Recheck the estimate."));}
                        var original=parent.Copy();original.Estimate=displayedEstimate;
                        updates.Add(original);
                    }
                    ui.CommitProposals(updates,L("已加入勾选计划 · ","Added selected plans · ")+accepted);
                    ExitDraft();
                }catch(Exception e){Dialog.Status.Text=e is ArgumentException?e.Message:L("写入失败，未提交草案。","Could not save draft.");}
            }
        }
    }
}
