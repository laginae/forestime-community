// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Threading;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        DispatcherTimer planDraftTimer;
        DateTime draftExpiry=DateTime.MaxValue;
        void InitPlanDrafts()
        {
            if(planDraftTimer!=null)return;
            draftExpiry=PlanDraftStore.CleanExpired(store.DirectoryPath,DateTime.UtcNow);
            planDraftTimer=new DispatcherTimer(DispatcherPriority.Background){Interval=TimeSpan.FromMinutes(1)};
            planDraftTimer.Tick+=ExpireDrafts;
            planDraftTimer.Start();
        }
        void ExpireDrafts(object sender,EventArgs args)
        {
            if(DateTime.UtcNow<draftExpiry)return;
            draftExpiry=PlanDraftStore.CleanExpired(store.DirectoryPath,DateTime.UtcNow);
            if(chatDesk!=null)chatDesk.RefreshShelf();
        }
        void StopPlanDrafts()
        {
            if(planDraftTimer==null)return;
            planDraftTimer.Stop();planDraftTimer.Tick-=ExpireDrafts;planDraftTimer=null;
        }

        sealed partial class PlanChatDesk
        {
            sealed class Change
            {
                internal Snapshot Before,After;
                internal string Line,Reply;
                internal bool Dialogue;
            }
            Change pending,redo,adopted;
            Snapshot shownDraft;
            readonly Dictionary<int,TextBox> amounts=new Dictionary<int,TextBox>();
            readonly HashSet<int> declined=new HashSet<int>();
            Border diffPanel;
            readonly StackPanel differences=new StackPanel();
            readonly TextBlock differenceNote=Text("",12,"Muted");
            ScrollViewer diffScroll;
            Button resumeCompare,adoptChanges;
            Button shelf;
            bool leaving;
            string scopeKey;
            PlanDraftStore disk;

            void AttachDraftTools()
            {
                scopeKey=PlanDraftStore.ScopeOf(ui.settings);
                disk=new PlanDraftStore(ui.store.DirectoryPath,scopeKey);
                shelf=Dialog.Button(Dialog.Actions,L("本机暂存","Local draft"),()=>Shelf(false),false);
                shelf.Name="ChatShelf";
                resumeCompare=Dialog.Button(Dialog.Actions,L("重新比较","Compare"),ReopenChanges,false);
                resumeCompare.Name="ChatCompareAgain";
                resumeCompare.Visibility=Visibility.Collapsed;
                var panel=new DockPanel();
                var header=new StackPanel();
                PDock(panel,header,Dock.Top);
                header.Children.Add(Text(L("核对改动","Review changes"),18,"Ink",true));
                differenceNote.Name="ChatChangeTotals";header.Children.Add(differenceNote);
                var row=ToolPane.Row(panel);DockPanel.SetDock(row,Dock.Bottom);
                adoptChanges=Dialog.Button(row,L("采用修改","Apply changes"),AcceptChanges,true);
                adoptChanges.Name="ChatApplyChanges";
                Button(row,L("撤回本次","Undo change"),Undo,"ChatDeclineChanges");
                diffScroll=Scroll(differences);diffScroll.Name="ChatDiffBody";panel.Children.Add(diffScroll);
                diffPanel=PCard(panel,"Paper",14,12,true);
                diffPanel.Name="ChatChangePreview";
                diffPanel.Visibility=Visibility.Collapsed;grid.Children.Add(diffPanel);
                Dialog.Button(Dialog.Actions,L("关闭","Close"),RequestClose,false).Name="ChatClose";
                Dialog.View.Closing+=(s,e)=>{
                    if(leaving||!Dialog.View.IsVisible||ui.exiting||ui.disposed)return;
                    if(approval&&preview!=null){e.Cancel=true;preview.View.Activate();return;}
                    if(!NeedsChoice())return;
                    e.Cancel=true;
                    Dialog.View.Dispatcher.BeginInvoke(new Action(RequestClose));
                };
                RefreshShelf();
            }
            bool InScope(){return scopeKey==PlanDraftStore.ScopeOf(ui.settings);}
            internal void RefreshShelf()
            {
                if(closed||shelf==null)return;
                bool available=InScope()&&disk.Exists;
                shelf.Content=available?L("已暂存 · 1","Local draft · 1"):L("本机暂存","Local draft");
                shelf.ToolTip=available?L("恢复、替换或删除本机草案。","Resume, replace or delete the saved draft."):
                    L("只保存勾选项，关闭窗口后可恢复。","Keep the selected tasks on this computer.");
            }
            static string DateText(ProposedWork p)
            {
                return p.start==p.due?p.start:p.start+" – "+p.due;
            }
            static bool Same(ProposedWork a,ProposedWork b)
            {
                return a!=null&&b!=null&&a.row==b.row&&a.start==b.start&&a.due==b.due&&a.title==b.title&&
                    a.important==b.important&&a.minutes==b.minutes&&a.category==b.category&&a.Selected==b.Selected&&
                    (a.steps??new string[0]).SequenceEqual(b.steps??new string[0]);
            }
            static bool SameWindow(Snapshot a,Snapshot b)
            {
                return a.Start==b.Start&&a.End==b.End&&a.Budget==b.Budget&&a.Weekdays==b.Weekdays&&
                    a.Items.Count==b.Items.Count&&a.Items.Zip(b.Items,Same).All(x=>x);
            }
            void Compare(Snapshot before,string line,string reply,bool dialogue)
            {
                redo=adopted=null;
                if(before.Items.Count==0)return;
                var after=Capture();
                if(SameWindow(before,after))return;
                pending=new Change{Before=before,After=after,Line=line,Reply=reply,Dialogue=dialogue};
                declined.Clear();
                ShowChanges();
            }
            void CompareEdits()
            {
                if(busy||approval||pending!=null||!Read()||shownDraft==null)return;
                var before=shownDraft;
                foreach(var p in before.Items){
                    var current=chat.Items.FirstOrDefault(x=>x.row==p.row);
                    if(current!=null)p.Selected=current.Selected;
                }
                if(SameWindow(Capture(),before)){
                    Dialog.Status.Text=L("展开一项改动名称、步骤、用时或日期后，可在这里核对。","Edit a title, steps, duration or dates, then compare here.");return;
                }
                snapshots.Push(before);Compare(before,"","",false);
            }
            void ReopenChanges()
            {
                if(redo==null||busy||approval||!Read())return;
                var change=redo;
                if(!SameWindow(Capture(),change.Before)){
                    Dialog.Status.Text=L("你已编辑草案，保留当前内容。","The draft changed. Current edits were kept.");return;
                }
                snapshots.Push(change.Before);
                Restore(change.After);
                if(change.Dialogue){
                    chat.Say("user",change.Line);chat.Say("assistant",change.Reply);
                    Bubble(true,change.Line);Bubble(false,change.Reply);
                    if(input.Text==change.Line)input.Clear();
                }
                redo=null;pending=change;declined.Clear();Render();ShowChanges();
            }
            void ShowChanges()
            {
                Toggle(true);Refresh();
                Dialog.Status.Text=L("可逐项取消或调整。采用仅更新草案，加入计划后才会保存。",
                    "Apply updates the draft only. Use Add selected to save plans.");
                DrawChanges();diffScroll.ScrollToTop();
            }
            List<ProposedWork> Proposed()
            {
                var rows=new List<ProposedWork>();
                var after=chat.Items.ToDictionary(r=>r.row);
                foreach(var old in pending.Before.Items){
                    ProposedWork fresh;
                    if(declined.Contains(old.row))rows.Add(old);
                    else if(after.TryGetValue(old.row,out fresh))rows.Add(fresh);
                }
                var prior=new HashSet<int>(pending.Before.Items.Select(e=>e.row));
                rows.AddRange(chat.Items.Where(t=>!prior.Contains(t.row)&&!declined.Contains(t.row)));
                return rows;
            }
            Dictionary<DateTime,int> Load(Snapshot snapshot,IList<ProposedWork> items)
            {
                var days=PlanInsights.Days(snapshot.Start,snapshot.End,snapshot.Weekdays);
                return Profile().Load(days,items,true,snapshot.Budget);
            }
            string DayLoad(DateTime day,Dictionary<DateTime,int> old,Dictionary<DateTime,int> fresh)
            {
                int n,b;old.TryGetValue(day,out b);
                if(!fresh.TryGetValue(day,out n))return day.ToString("MM/dd")+L(" 不在可用日期内"," unavailable");
                return day.ToString("MM/dd")+"   "+b+" → "+n+" / "+chat.Budget+L(" 分钟"," min")+
                    (n>chat.Budget?L("　超出 ","   Over by ")+(n-chat.Budget)+L(" 分钟"," min"):"");
            }
            string Details(ProposedWork p)
            {
                string category=ui.LanguageEnglish?new[]{"Focus","Admin","Study","Writing"}[p.category]:WorkStatistics.CategoryNames[p.category];
                return DateText(p)+"  ·  "+p.minutes+L(" 分钟"," min")+"  ·  "+category+(p.important?"  ★":"");
            }
            void ShowDay(Panel block,DateTime day,Dictionary<DateTime,int> before,Dictionary<DateTime,int> after)
            {
                int value;
                bool known=after.TryGetValue(day,out value);
                bool warn=!known||value>chat.Budget;
                var strip=new StackPanel{Margin=new Thickness(0,4,0,4)};
                strip.Children.Add(Text(DayLoad(day,before,after),12,warn?"Alert":"Text",warn));
                if(known){
                    int total=Math.Max(chat.Budget,value);
                    var fill=new Grid{Height=5,Margin=new Thickness(0,1,0,0),Background=UiTheme.Get("Track")};
                    int active=Math.Min(chat.Budget,value);
                    fill.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(active,GridUnitType.Star)});
                    fill.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(total-active,GridUnitType.Star)});
                    fill.Children.Add(new Border{Background=UiTheme.Get("Leaf")});
                    if(warn){
                        var excess=new Border{Background=UiTheme.Get("Alert")};Grid.SetColumn(excess,1);fill.Children.Add(excess);
                    }
                    strip.Children.Add(fill);
                }
                block.Children.Add(strip);
            }
            void DrawChanges()
            {
                if(pending==null)return;
                var offset=diffScroll.VerticalOffset;
                amounts.Clear();differences.Children.Clear();
                var old=pending.Before.Items;
                var revised=Proposed();
                var baseline=pending.After.End;
                foreach(var x in revised.Where(x=>x.Selected&&x.To>baseline&&x.To<=chat.End))baseline=x.To;
                chat.End=baseline;
                var before=Load(pending.Before,old);var after=Load(Capture(),revised);
                var overload=after.Where(p=>p.Value>chat.Budget&&p.Key>=chat.Start&&p.Key<=chat.End).OrderByDescending(p=>p.Value).ToList();
                int same=0,count=0;
                var ids=old.Select(x=>x.row).Union(chat.Items.Select(x=>x.row));
                var shown=new HashSet<DateTime>();
                string window="";
                if(pending.Before.Start!=chat.Start||pending.Before.End!=chat.End||pending.Before.Weekdays!=chat.Weekdays||
                   pending.Before.Budget!=chat.Budget){
                    window=LocalFiles.Day(chat.Start)+" – "+LocalFiles.Day(chat.End)+(chat.Weekdays?L(" · 工作日"," · Weekdays"):"")+
                        L(" · 每天 "," · Daily ")+chat.Budget+L(" 分钟"," min");
                    var prev=pending.Before;
                    differences.Children.Add(Text(LocalFiles.Day(prev.Start)+" – "+LocalFiles.Day(prev.End)+(prev.Weekdays?L(" · 工作日"," · Weekdays"):"")+
                        L(" · 每天 "," · Daily ")+prev.Budget+L(" 分钟"," min"),12,"Muted"));
                    differences.Children.Add(Text("→  "+window,12,"Ink",true));
                }
                foreach(int id in ids){
                    var a=old.FirstOrDefault(x=>x.row==id);
                    var b=chat.Items.FirstOrDefault(x=>x.row==id);
                    var initial=pending.After.Items.FirstOrDefault(x=>x.row==id);
                    if(Same(a,b)&&Same(a,initial)){same++;continue;}
                    if(!declined.Contains(id)&&!Same(a,b))count++;
                    var block=new StackPanel();
                    var head=new DockPanel();
                    block.Children.Add(head);
                    var take=ToolPane.Check(head,"",!declined.Contains(id));
                    take.Name="ChatTake"+id;DockPanel.SetDock(take,Dock.Left);
                    System.Windows.Automation.AutomationProperties.SetName(take,L("采用修改 ","Accept change ")+id);
                    take.Click+=delegate{if(take.IsChecked==true)declined.Remove(id);else declined.Add(id);DrawChanges();};
                    var title=b==null?a.title:b.title;
                    head.Children.Add(Text("#"+id+"  "+(a==null?L("新增 · ","Add · "):b==null?L("移除 · ","Remove · "):"")+title,14,"Ink",true));
                    if(a!=null)block.Children.Add(Text(L("原来　","Was  ")+(b!=null&&a.title!=b.title?a.title+" · ":"")+Details(a),12,"Muted"));
                    if(b!=null)block.Children.Add(Text(L("拟改　","Now  ")+Details(b),13,"Ink",true));
                    string first=a==null?"":String.Join("\n",a.steps);
                    string last=b==null?"":String.Join("\n",b.steps);
                    if(first!=last){
                        var body=new StackPanel();
                        if(first.Length>0)body.Children.Add(Text(L("原清单\n","Before\n")+first,12,"Muted"));
                        if(last.Length>0)body.Children.Add(Text(L("新清单\n","After\n")+last,12));
                        block.Children.Add(new Expander{Header=L("核对步骤","Compare steps"),Content=body});
                    }
                    foreach(var day in new[]{a,b}.Where(x=>x!=null).SelectMany(x=>new[]{x.From,x.To}).Distinct()){
                        if(shown.Add(day))ShowDay(block,day,before,after);
                    }
                    if(b!=null){
                        var opts=ToolPane.Row(block);opts.IsEnabled=!declined.Contains(id);
                        if(a!=null&&(b.start!=a.start||b.due!=a.due))Button(opts,L("保留原位","Original dates"),delegate{
                            b.start=a.start;b.due=a.due;DrawChanges();
                        },"ChatOriginalDate"+id);
                        Button(opts,L("顺延","Move later"),()=>MoveLater(b),"ChatLater"+id,true);
                        var field=new TextBox{Width=62,Height=32,Text=b.minutes.ToString(),Name="ChatCost"+id,Padding=new Thickness(6,1,6,1),
                            Margin=new Thickness(1,2,4,2),Style=(Style)Dialog.View.FindResource("Field"),VerticalContentAlignment=VerticalAlignment.Center};
                        amounts[id]=field;
                        System.Windows.Automation.AutomationProperties.SetName(field,L("调整分钟数","Minutes"));
                        opts.Children.Add(field);
                        Action adjust=delegate{
                            int m;
                            if(!Int32.TryParse(field.Text,out m)||m<1||m>1440){Dialog.Status.Text=L("请填写 1 到 1440 分钟。","Enter 1–1440 minutes.");field.Focus();return;}
                            b.minutes=m;DrawChanges();
                        };
                        field.PreviewKeyDown+=(sender,e)=>{if(e.Key==Key.Enter){e.Handled=true;adjust();}};
                        Button(opts,L("改时","Set min"),adjust,"ChatSetMinutes"+id);
                    }
                    var card=PCard(block,declined.Contains(id)?"Soft":"Heat1",11,9,true);
                    card.Margin=new Thickness(0,4,4,5);differences.Children.Add(card);
                }
                bool outside=revised.Any(x=>x.Selected&&(x.From<chat.Start||x.To>chat.End||!after.ContainsKey(x.From)||!after.ContainsKey(x.To)));
                differenceNote.Text=L("改动 ","Changes ")+count+L(" 项　保留 ","   Kept ")+(same+declined.Count)+
                    (outside?L("　有日期超出范围","   Outside range"):overload.Count==0?L("　预算内","   Within budget"):
                    L("　超预算 ","   Over budget ")+overload.Count+L(" 天",overload.Count==1?" day":" days"));
                foreach(var p in overload.Where(x=>!shown.Contains(x.Key)).Take(4))ShowDay(differences,p.Key,before,after);
                differences.Children.Add(Text(L("每日合计含当日已用时间和已有计划的预计用时。","Daily totals include today's work and existing commitments."),11,"Muted"));
                SetAdoptLabel(count);
                diffScroll.ScrollToVerticalOffset(offset);
            }
            void SetAdoptLabel(int count)
            {
                adoptChanges.Content=count==0?L("返回草案","Back to draft"):L("采用修改 · ","Apply · ")+count;
            }
            void MoveLater(ProposedWork row)
            {
                var others=Proposed().Where(x=>x.row!=row.row).ToList();
                var dateLimit=chat.Start.AddDays(365);
                if(dateLimit>PlanPeriod.Last)dateLimit=PlanPeriod.Last;
                if(parent!=null&&parent.Finish>=DateTime.Today&&parent.Finish<dateLimit)dateLimit=parent.Finish.Value;
                if(row.To<dateLimit&&row.minutes<=chat.Budget){
                    var days=PlanInsights.Days(chat.Start,dateLimit,chat.Weekdays);
                    var load=Profile().Load(days,others,true,chat.Budget);
                    foreach(var day in days.Where(x=>x>row.To)){
                        if(load[day]+row.minutes>chat.Budget)continue;
                        row.start=row.due=LocalFiles.Day(day);
                        if(day>chat.End)chat.End=day;
                        DrawChanges();Dialog.Status.Text=L("已顺延至下个可用日期，可撤回。","Moved to the next available date. You can undo.");return;
                    }
                }
                Dialog.Status.Text=L("没有能容纳整项的后续日期。请改时或先调整期限。","No later day fits this item. Adjust the time or deadline.");
            }
            void AcceptChanges()
            {
                if(pending==null||busy||approval)return;
                var rows=Proposed();
                bool changed=false;
                foreach(var r in rows.Where(x=>!declined.Contains(x.row)&&amounts.ContainsKey(x.row))){
                    int value;
                    if(!Int32.TryParse(amounts[r.row].Text,out value)||value<1||value>1440){
                        Dialog.Status.Text=L("请填写 1 到 1440 分钟。","Enter 1–1440 minutes.");
                        amounts[r.row].Focus();return;
                    }
                    if(r.minutes!=value){r.minutes=value;changed=true;}
                }
                if(changed){DrawChanges();Dialog.Status.Text=L("已重算用时，请核对后再采用。","Totals updated. Review before applying.");return;}
                if(rows.Count>12){Dialog.Status.Text=L("一次最多 12 项，请减少勾选。","Choose no more than 12 tasks.");return;}
                if(declined.Count>0&&rows.Count==pending.Before.Items.Count&&rows.Zip(pending.Before.Items,Same).All(x=>x)){
                    Undo();return;
                }
                chat.Items=rows.Select(x=>x.DraftCopy()).ToList();
                adopted=pending;pending=null;declined.Clear();
                Render();ReviewLoad();
                Dialog.Status.Text=L("已更新草案，尚未加入计划。可退一步重新选择。","Draft updated. Undo to reconsider before saving.");
            }

            bool NeedsChoice()
            {
                return !leaving&&!closed&&(chat.Items.Any(x=>x.Selected)||pending!=null&&pending.Before.Items.Any(x=>x.Selected));
            }
            void ExitDraft()
            {
                leaving=true;Dialog.View.Close();
            }
            void RequestClose()
            {
                if(closed||leaving)return;
                if(approval){if(preview!=null&&preview.View.IsVisible)preview.View.Activate();return;}
                if(busy)Cancel();
                if(NeedsChoice())Shelf(true);else ExitDraft();
            }
            PlanDraftRecord DraftRecord(Snapshot snapshot,int days)
            {
                if(!InScope())throw new InvalidOperationException();
                int ix=project.SelectedIndex;
                string projectId=ix<0?null:projects[ix];
                if(String.IsNullOrWhiteSpace(projectId))projectId=null;
                long now=DateTime.UtcNow.Ticks;
                var record=new PlanDraftRecord{Scope=scopeKey,From=LocalFiles.Day(snapshot.Start),To=LocalFiles.Day(snapshot.End),
                    Minutes=snapshot.Budget,Session=chat.Session,Weekdays=snapshot.Weekdays,Saved=now,Expires=now+TimeSpan.FromDays(days).Ticks,
                    Parent=parent==null?null:parent.Id,ParentStamp=parent==null?null:LocalFiles.Hash(parentStamp),Project=projectId,
                    FromJournal=origins.Any(r=>r.UsesDiary),FromProject=origins.Any(r=>r.UsesProjects),
                    Rows=snapshot.Items.Where(x=>x.Selected).Select(PlanDraftRecord.Row.Take).ToArray()};
                return record;
            }
            string NotCurrent(PlanDraftRecord record)
            {
                if(record==null||record.Expires<=DateTime.UtcNow.Ticks)return L("暂存已到期。","The draft has expired.");
                if(!InScope()||record.Scope!=scopeKey)return L("账户或资料库已切换。请关闭并重新打开。","Account or profile changed. Close this chat and reopen.");
                if(record.Project!=null&&(ui.Projects.Find(record.Project)==null||ui.Projects.Find(record.Project).Archived))
                    return L("所属项目已归档或被移除，无法恢复旧关联。","The original project is archived or unavailable.");
                if(record.Parent!=null){
                    var target=ui.settings.Planner.Find(record.Parent);
                    if(target==null||target.Done||LocalFiles.Hash(LocalFiles.Json(target))!=record.ParentStamp)
                        return L("上级目标已更改、完成或移除。请回到当前目标重新拆解。","The parent changed, was completed or removed. Please reopen the parent.");
                }
                return "";
            }
            void Shelf(bool onClose)
            {
                if(busy||closed||approval)return;
                bool canStore=NeedsChoice()&&(pending!=null||Read());
                Snapshot snapshot=canStore?(pending==null?Capture():pending.Before):null;
                var pane=preview=new ToolPane(Dialog.View,onClose?L("关闭前保留草案？","Keep a local draft?"):L("本机暂存","Local draft"),555,555);
                var body=pane.Body;
                bool changedScope=!InScope();
                PlanDraftRecord prior=null;
                bool damaged=false;
                if(!changedScope)try{prior=disk.Read(DateTime.UtcNow);}catch{damaged=true;}
                body.Children.Add(Text(L("由当前 Windows 账户加密。仅保留勾选任务、步骤、排期和必要关联，不保存原消息、复盘全文或密钥。暂存不随云同步、迁移或导出发送。",
                    "Encrypted for your Windows account. Only selected tasks, steps, dates and required links are saved. No messages, report text, keys, sync or exports."),12,"Muted"));
                if(changedScope)body.Children.Add(Text(L("当前账户或资料库已变化，请关闭后重新打开。","The account or profile changed. Reopen to continue."),14,"Ink",true));
                if(!changedScope&&(prior!=null||damaged)){
                    var copy=new StackPanel();body.Children.Add(PCard(copy,"Soft",9,10,true));
                    var error=damaged?L("暂存无法读取，已保留原文件。","Cannot read this draft. The original file has been kept."):NotCurrent(prior);
                    if(!damaged){
                        copy.Children.Add(Text(L("已暂存 ","Saved ")+prior.Rows.Length+L(" 项　·　保留至 ",prior.Rows.Length==1?" task · Expires ":" tasks · Expires ")+
                            new DateTime(prior.Expires,DateTimeKind.Utc).ToLocalTime().ToString("yyyy-MM-dd HH:mm"),13,"Ink",true));
                        copy.Children.Add(Text(String.Join("\n",prior.Rows.Take(4).Select(x=>x.Title))+(prior.Rows.Length>4?" …":""),12));
                        copy.Children.Add(Text(L("恢复后仅在本机打开，保留原日期。暂存副本在手动删除或到期前保留。","Reopens in local mode with original dates. The saved copy remains until deleted or expired."),12,"Muted"));
                    }
                    if(error.Length>0)copy.Children.Add(Text(error,12,"Ink",true));
                    var tools=ToolPane.Row(copy);
                    if(!onClose&&!damaged&&error.Length==0){
                        Button resume=null;
                        resume=Button(tools,L("恢复到草案","Resume draft"),delegate{
                            if(resume.Tag==null&&(chat.Turns.Count>0||input.Text.Length>0||chat.Items.Count>0)){
                                resume.Tag=true;resume.Content=L("确认替换当前草案","Replace current draft?");return;}
                            try{
                                var value=disk.Read(DateTime.UtcNow);
                                string reason=NotCurrent(value);
                                if(reason.Length>0||value.Saved!=prior.Saved){pane.Status.Text=reason.Length>0?reason:L("暂存已变化，请重新打开。","Saved draft changed. Reopen it.");return;}
                                var target=value.Parent==null?null:ui.settings.Planner.Find(value.Parent);
                                pane.View.Close();ExitDraft();
                                ui.StartPlanChat(null,null,target,null);
                                ui.chatDesk.ResumeDraft(value);
                            }catch{if(!closed)pane.Status.Text=L("读取失败，请重新打开暂存。","Unable to resume. Reopen this panel.");}
                        },"ChatResumeDraft",true);
                    }
                    Button delete=null;
                    delete=Button(tools,L("删除暂存","Delete copy"),delegate{
                        if(delete.Tag==null){delete.Tag=true;delete.Content=L("确认删除","Delete now?");return;}
                        try{
                            if(!InScope())throw new InvalidOperationException();
                            disk.Clear();pane.View.Close();
                            Dialog.Status.Text=L("本机暂存已删除，当前草案仍保留。","Saved copy deleted. Current draft kept.");
                        }catch{pane.Status.Text=L("无法删除暂存，请检查本机目录。","Cannot delete this local file.");}
                    },"ChatDeleteDraft");
                }else if(!changedScope&&!canStore){
                    body.Children.Add(Text(L("暂无可恢复的草案。先列出任务并勾选要保留的项目。","No saved draft. Select the tasks you want to keep first."),14,"Ink",true));
                }
                if(!changedScope&&canStore&&!damaged){
                    var rows=snapshot.Items.Where(i=>i.Selected).ToList();
                    if(pending!=null)body.Children.Add(Text(L("尚未采用的改动不会保存。下面是改动前的勾选项。","Pending changes will be discarded. These are the previously selected tasks."),12,"Ink",true));
                    if(rows.Count>0){
                        var exp=new Expander{Header=L("核对本次暂存 · ","Review selection · ")+rows.Count,
                            Content=Text(String.Join("\n",rows.Select(x=>x.title+" · "+Details(x))),12),IsExpanded=prior==null};
                        body.Children.Add(exp);
                        var date=ToolPane.Row(body);date.Children.Add(Text(L("到期删除  ","Auto-delete  "),13));
                        var days=ToolPane.Choices(date,L("保留天数","Retention"),
                            ui.LanguageEnglish?new[]{"1 day","7 days","30 days"}:new[]{"1 天","7 天","30 天"},1);
                        days.Name="ChatRetention";days.Width=118;
                        body.Children.Add(Text(L("每个资料库和账户仅保留一份。关闭软件期间到期的暂存在下次启动时清理。","One copy per account and profile. Drafts expiring while closed are removed on launch."),11,"Muted"));
                        Button keep=null;
                        keep=pane.Button(pane.Actions,onClose?L("暂存并关闭","Keep & close"):L("暂存勾选项","Save draft"),delegate{
                            try{
                                if(prior!=null&&keep.Tag==null){keep.Tag=true;keep.Content=L("确认覆盖","Replace copy?");return;}
                                var record=DraftRecord(snapshot,new[]{1,7,30}[days.SelectedIndex]);
                                string reason=NotCurrent(record);
                                if(reason.Length>0){pane.Status.Text=reason;return;}
                                disk.Write(record);
                                if(record.Expires<ui.draftExpiry.Ticks)ui.draftExpiry=new DateTime(record.Expires,DateTimeKind.Utc);
                                pane.View.Close();
                                if(onClose)ExitDraft();
                                else Dialog.Status.Text=L("已加密暂存。恢复时从「已暂存」进入。","Encrypted locally. Open Local draft to resume.");
                            }catch(InvalidDataException){pane.Status.Text=L("请检查日期、清单长度或疑似密钥。暂存未更改。","Check dates, checklist size or possible credentials. Nothing was saved.");}
                            catch{pane.Status.Text=L("暂存失败，当前草案未关闭。","Saving failed. Your draft is still open.");}
                        },true);keep.Name="ChatKeepDraft";
                    }
                }
                if(onClose)pane.Button(pane.Actions,L("直接关闭","Discard edits"),delegate{pane.View.Close();ExitDraft();},false).Name="ChatDiscard";
                pane.Button(pane.Actions,L("返回","Back"),pane.View.Close,false).Name="ChatShelfBack";
                if(!canStore&&NeedsChoice())pane.Status.Text=L("存在无效项，请先返回修改或直接关闭。","Some fields are invalid. Go back to edit or discard.");
                approval=true;Refresh();EnableDialogEscapeClose(pane);
                pane.View.Closed+=delegate{preview=null;approval=false;if(!closed){Refresh();RefreshShelf();}};
                if(Dialog.View.IsVisible)pane.View.Owner=Dialog.View;
                ui.ShowTool(pane,false);
            }
            void ResumeDraft(PlanDraftRecord value)
            {
                chat.Items=value.Rows.Select(r=>r.Item()).ToList();
                chat.Goal=String.Join("、",chat.Items.Select(r=>r.title));
                chat.Start=PlanPeriod.Parse(value.From).Value;chat.End=PlanPeriod.Parse(value.To).Value;
                chat.Weekdays=value.Weekdays;chat.Session=value.Session;chat.Budget=value.Minutes;
                chat.HasDates=chat.HasBudget=true;chat.Suggestions=new string[0];
                online=fastSend=false;
                if(value.FromJournal||value.FromProject)origins.Add(new DigestReport{UsesDiary=value.FromJournal,UsesProjects=value.FromProject});
                if(value.Project!=null)project.SelectedIndex=projects.IndexOf(value.Project);
                else project.SelectedIndex=Math.Max(0,projects.FindIndex(String.IsNullOrWhiteSpace));
                messages.Children.Clear();
                Bubble(false,L("已从本机恢复勾选草案。原对话未保存。日期沿用上次选择，发送前请再次核对。","Restored selected tasks locally with their dates. Messages were not stored. Review before sending."));
                Render();Toggle(true);ReviewLoad();
                Dialog.Status.Text=chat.Start<DateTime.Today?L("部分日期已过，请核对排期。","Some dates have passed. Please review them."):
                    L("已恢复到本机引导，未发送任何请求。","Restored locally. Nothing was sent.");
            }
        }
    }
}
