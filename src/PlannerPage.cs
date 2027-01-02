// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Shapes;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        string L(string zh, string en) { return DisplayLanguage.Local(zh,en,LanguageEnglish); }
        enum PlanFilter { Period, All, Inbox, Late, Changed, Done }
        DateTime planAnchor = DateTime.Today, planToday = DateTime.Today;
        PlanScale planScale;
        PlanFilter planFilter;
        string planProject, planSearch = "", planMessage, planActive;
        int planTheme;
        long planMinute;
        bool gantt, planDrag;
        int planPage;
        const int RowsPerPage=60;
        DockPanel planFooter;
        ScrollViewer planScroll;
        TextBlock planStatus;
        Button planUndo;
        Action undoPlan;
        readonly HashSet<string> foldedPlans = new HashSet<string>();
        bool todayStepsOpen;
        bool todayHistoryOpen;
        bool focusChartToday;
        bool fitPlanChart, onlyPlanConflicts, chartInboxOpen, plannerToolsOpen;
        ChartAxis chartAxis;
        readonly HashSet<string> foldedPlanProjects=new HashSet<string>(StringComparer.Ordinal);
        bool PlannerVisible { get { return C<Border>("PlannerPage").Visibility == Visibility.Visible; } }
        PlanPeriod Range { get { return new PlanPeriod(planAnchor,planScale); } }
        string ScaleTitle(PlanScale scale)
        {
            return (LanguageEnglish ? new[]{"Day","Week","Month","Quarter","Year"} :
                new[]{"日","周","月","季","年"})[(int)scale];
        }
        string PeriodTitle(PlanPeriod r)
        {
            var culture = LanguageEnglish ? CultureInfo.GetCultureInfo("en-US") : CultureInfo.GetCultureInfo("zh-CN");
            if (r.Scale == PlanScale.Day)
                return r.Start.ToString(L("yyyy年M月d日  ddd","ddd, MMM d, yyyy"),culture);
            if (r.Scale == PlanScale.Week)
                return r.Start.ToString("yyyy.MM.dd") + " – " + r.End.ToString(r.End.Year == r.Start.Year ? "MM.dd" : "yyyy.MM.dd");
            if (r.Scale == PlanScale.Month) return r.Start.ToString(L("yyyy年M月","MMMM yyyy"),culture);
            if (r.Scale == PlanScale.Quarter) return r.Start.Year + "  Q" + ((r.Start.Month - 1)/3 + 1);
            return r.Start.Year + L(" 年","");
        }
        string PlanDates(ScheduledPlan p, bool full = false)
        {
            if (p.Begin == null) return L("待安排","Unscheduled");
            if (p.Moves == 0 && p.Scale != PlanScale.Day && p.Scale != PlanScale.Week)
            {
                var r = new PlanPeriod(p.Start.Value,p.Scale);
                if (r.Start == p.Start && r.End == p.Finish) return PeriodTitle(r);
            }
            string fmt = full || p.Start.Value.Year != planAnchor.Year || p.Finish.Value.Year != planAnchor.Year ? "yyyy.MM.dd" : "MM.dd";
            return p.Start.Value.ToString(fmt) + (p.Due == p.Begin ? "" : " – " + p.Finish.Value.ToString(fmt));
        }
        string PlanTime(decimal minutes)
        {
            minutes = Math.Round(minutes,1);
            if (minutes > 0 && minutes < 1) return "<1 " + L("分","min");
            int h = (int)minutes / 60;
            decimal m = minutes % 60;
            return (h == 0 ? "" : h + L("时","h")) + (m == 0 && h > 0 ? "" : m.ToString("0.#") + L("分","m"));
        }
        string Spent(long ticks)
        {
            return ticks > 0 && ticks < TimeSpan.TicksPerMinute ? "<1 " + L("分","min") : PlanTime(ticks / TimeSpan.TicksPerMinute);
        }
        string ScheduleProjectLabel(string projectId)
        {
            if(String.IsNullOrEmpty(projectId))return L("未归类","Unassigned");
            if(projectId==ProjectProjection.UnknownKey)return L("历史信息不足","Unknown project");
            return Projects.Find(projectId)==null?L("来源待核对","Project unavailable"):ProjectDisplayName(projectId);
        }
        static void AlignPlanButton(Button button)
        {
            var surface=new FrameworkElementFactory(typeof(Border));
            surface.SetValue(Border.BackgroundProperty,new TemplateBindingExtension(Control.BackgroundProperty));
            surface.SetValue(Border.CornerRadiusProperty,new CornerRadius(7));
            surface.SetValue(Border.PaddingProperty,new TemplateBindingExtension(Control.PaddingProperty));
            var presenter=new FrameworkElementFactory(typeof(ContentPresenter));
            presenter.SetValue(FrameworkElement.HorizontalAlignmentProperty,HorizontalAlignment.Stretch);
            presenter.SetValue(FrameworkElement.VerticalAlignmentProperty,VerticalAlignment.Center);
            surface.AppendChild(presenter);
            var template=new ControlTemplate(typeof(Button)){VisualTree=surface};
            var over=new Trigger{Property=UIElement.IsMouseOverProperty,Value=true};
            over.Setters.Add(new Setter(Control.BackgroundProperty,UiTheme.Get("Field")));
            template.Triggers.Add(over);button.Template=template;
            button.Background=Brushes.Transparent;
        }
        void WirePlanner()
        {
            window.PreviewKeyDown+=delegate(object sender,KeyEventArgs e){
                if(!PlannerVisible||planDrag||e.Handled||Keyboard.FocusedElement is TextBox||Keyboard.FocusedElement is ComboBox)return;
                if(e.Key==Key.Z && Keyboard.Modifiers==ModifierKeys.Control && undoPlan!=null){e.Handled=true;UndoLastPlanChange();}
                else if(e.Key==Key.N&&Keyboard.Modifiers==ModifierKeys.Control){e.Handled=true;QuickPlan();}
                else if(e.Key==Key.N&&Keyboard.Modifiers==(ModifierKeys.Control|ModifierKeys.Shift)){e.Handled=true;OpenPlanChat();}
                else if(e.Key==Key.Escape&&plannerToolsOpen){e.Handled=true;plannerToolsOpen=false;DrawPlans();}
            };
            var nav = C<RadioButton>("PlannerNav");
            nav.Checked += delegate {
                LeaveDiaryLibrary();
                if (NotesVisible && noteTextDirty) Save();
                engine.RecordWorkThrough(DateTime.UtcNow);
                SetReminderPrompt(false);
                if (journal != null) journal.CancelResetPrompt();
                journalVisible = false;
                C<Grid>("TimerPage").Visibility = C<Grid>("NotesPage").Visibility = Visibility.Collapsed;
                C<ContentControl>("JournalHost").Visibility = C<TextBlock>("ShortcutHint").Visibility = Visibility.Collapsed;
                C<Border>("PlannerPage").Visibility = Visibility.Visible;
                DrawPlans(true);
            };
            nav.Unchecked += delegate {
                C<Border>("PlannerPage").Visibility = Visibility.Collapsed;
                C<Border>("PlannerPage").Child = null;
                planScroll = null; planStatus = null; planUndo = null;
                planDrag = false;chartAxis=null;plannerToolsOpen=false;
            };
            C<Button>("PlanFromNote").Click += delegate { PlanFromRecord(); };
            C<Button>("PickPlanner").Click += delegate { PickPlanner(); };
        }
        readonly PlannerProgressBindings planProgress = new PlannerProgressBindings();
        void TickPlans(TaskEntry active)
        {
            if(planDrag)return;
            if (planToday != DateTime.Today && planAnchor == planToday) planAnchor = DateTime.Today;
            if (planToday != DateTime.Today || planTheme != UiTheme.Index || planActive != (active == null ? null : active.Id)){
                if(!C<Border>("PlannerPage").IsKeyboardFocusWithin || !(Keyboard.FocusedElement is TextBox || Keyboard.FocusedElement is ComboBox))DrawPlans();
                return;
            }
            if(active==null || planMinute==active.WorkTicks/TimeSpan.TicksPerMinute)return;
            planMinute=active.WorkTicks/TimeSpan.TicksPerMinute;
            planProgress.Refresh(settings.Planner.Find(active.PlannerId),SummaryOf);
        }
        List<string> PlansForCalendar(DateTime day, string project)
        {
            var key=LocalFiles.Day(day);
            return settings.Planner.Items.Values.Where(p=>!p.Done && (project==null || project==Projects.ResolveProjectionKey(p.ProjectId)) &&
                (p.Pin==key || p.Due==key || (p.Scale==PlanScale.Day && p.Begin!=null &&
                String.CompareOrdinal(p.Begin,key)<=0 && String.CompareOrdinal(p.Due,key)>=0)))
                .OrderByDescending(p=>p.Priority).ThenBy(p=>p.Title).Select(p=>p.Title).ToList();
        }
        void GoPlanDay(DateTime day, string project)
        {
            planAnchor = day; planScale = PlanScale.Day; planFilter = PlanFilter.Period;
            planProject = project; planSearch = ""; gantt = false;
            if (!PlannerVisible) C<RadioButton>("PlannerNav").IsChecked = true;
            else DrawPlans(true);
        }
        void LocatePlan(ScheduledPlan p)
        {
            planAnchor = p.Start ?? DateTime.Today; planScale = p.Scale;
            planFilter = p.Begin == null ? PlanFilter.Inbox : PlanFilter.Period;
            planProject = null; planSearch = ""; gantt = false;
            foldedPlans.Clear();
            if (!PlannerVisible) C<RadioButton>("PlannerNav").IsChecked = true;
            else DrawPlans(true);
        }
        void PlanNotice(string message)
        {
            planMessage = message;
            if (planStatus != null) { planStatus.Text = message; planStatus.ToolTip = message; }
        }
        void PlanChanged(string message, Action undo = null)
        {
            SyncPendingPlan();
            undoPlan = undo;
            var saved = Save(store.Save);
            planMessage = saved ? message : L("写入失败，森时会重试。","Save failed. Will retry.");
            if (PlannerVisible) DrawPlans();
            if (NotesVisible && editedNote != null) UpdateNoteDetails();
            if (journalVisible && journal != null) journal.RefreshCategories();
        }
        void ChangePlan(ScheduledPlan old, Action<ScheduledPlan> change, string message)
        {
            if (settings.Planner.Find(old.Id) != old) { DrawPlans(); return; }
            var copy = old.Copy();
            try { change(copy); settings.Planner.Put(copy); }
            catch (ArgumentException ex) { PlanNotice(ex.Message); return; }
            if (copy.Done) ClearAutoPlan(copy.Id);
            string stamp = LocalFiles.Json(copy);
            PlanChanged(message, delegate {
                var now = settings.Planner.Find(copy.Id);
                if (now == null || LocalFiles.Json(now) != stamp) throw new ArgumentException(L("计划已变化，请重新核对。","Plan changed. Check again."));
                settings.Planner.Put(old);
            });
        }

        static StackPanel PRow() { return new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment=VerticalAlignment.Center }; }
        static void PDock(DockPanel parent, UIElement child, Dock edge)
        { DockPanel.SetDock(child,edge); parent.Children.Add(child); }
        static TextBlock PText(string value, double size=12, string color="Muted", bool bold=false)
        {
            return new TextBlock { Text=value, Name="PlannerText", Foreground=UiTheme.Get(color), FontSize=size,
                VerticalAlignment=VerticalAlignment.Center, TextTrimming=TextTrimming.CharacterEllipsis, FontWeight=bold?FontWeights.SemiBold:FontWeights.Normal };
        }
        static Border PCard(UIElement child, string bg, double radius, double pad, bool outline=false)
        {
            return new Border { Child=child, Background=UiTheme.Get(bg), CornerRadius=new CornerRadius(radius),
                BorderBrush=UiTheme.Get("Line"), BorderThickness=new Thickness(outline?1:0), Padding=new Thickness(pad) };
        }
        Button PButton(string label, Action click, string name, string style="HistoryAction")
        {
            var b = new Button { Name=name, Content=label, Style=(Style)window.FindResource(style),
                Padding=new Thickness(11,6,11,6), FontSize=12.5, Margin=new Thickness(2,0,2,0),
                VerticalAlignment=VerticalAlignment.Center };
            b.Click += delegate { click(); };
            return b;
        }
        Button PTab(string title,bool active,Action change,string name)
        {
            var b = PButton(title,change,name,active?"SoftButton":"HistoryAction");
            b.Background = active ? UiTheme.Get("Paper") : Brushes.Transparent;
            b.FontWeight = active ? FontWeights.SemiBold : FontWeights.Normal;
            b.Foreground = UiTheme.Get(active?"Primary":"Muted");
            b.Padding=new Thickness(12,6,12,6);
            return b;
        }
        List<PlanSummary> FilteredPlans()
        {
            var range = Range;
            var rounds = Notes.Entries.Where(n => n.PlannerId != null).ToLookup(n => n.PlannerId);
            var measure = work.BatchGroupWork();
            var query = settings.Planner.Items.Values.Where(MatchesProject);
            var actual=gantt?RecordedPlanDays():null;
            if (gantt || planFilter == PlanFilter.Period) query = query.Where(p => p.In(range) ||
                gantt && ((actual.ContainsKey(p.Id) && actual[p.Id].Any(d=>d>=range.Start && d<=range.End)) ||
                (p.FirstBegin!=null && PlanPeriod.Parse(p.FirstBegin)<=range.End && PlanPeriod.Parse(p.FirstDue)>=range.Start)));
            else if (planFilter == PlanFilter.Inbox) query = query.Where(p => p.Begin == null && !p.Done);
            else if (planFilter == PlanFilter.Done) query = query.Where(p => p.Done);
            else if (planFilter == PlanFilter.Late) query = query.Where(p => p.Overdue(DateTime.Today));
            else if (planFilter == PlanFilter.Changed) query = query.Where(p => p.Moves > 0);
            if (planSearch.Length > 0) query = query.Where(p => p.Title.IndexOf(planSearch,StringComparison.CurrentCultureIgnoreCase)>=0);
            var ordered=gantt ? query.OrderBy(p=>p.Begin??p.FirstBegin??"z").ThenBy(p=>p.Due??"z") :
                query.OrderBy(p => p.Done).ThenByDescending(p => p.Priority).ThenBy(p => p.Due ?? "z");
            return ordered
                .ThenBy(p => p.Title).ThenBy(p => p.Id,StringComparer.Ordinal)
                .Select(p => new PlanSummary(p,rounds[p.Id],measure)).ToList();
        }
        bool MatchesProject(ScheduledPlan p)
        { return planProject == null || Projects.ResolveProjectionKey(p.ProjectId) == planProject; }

        void DrawPlans(bool reset=false)
        {
            if (!PlannerVisible) return;
            double pos = !reset && planScroll != null ? planScroll.VerticalOffset : 0;
            if (reset) {planMessage = null;planPage=0;}
            planProgress.Clear();
            planTheme = UiTheme.Index; planToday = DateTime.Today;
            planMinute = Notes.Active == null ? 0 : Notes.Active.WorkTicks / TimeSpan.TicksPerMinute;
            planActive = Notes.Active == null ? null : Notes.Active.Id;
            var root = new DockPanel();
            double previousOffset=chartAxis==null||reset?-1:chartAxis.Scroll.Value;
            chartAxis=null;
            // Ctrl+Z 由窗口本身接收，即使甘特图重绘后焦点临时移出日期条。
            C<Border>("PlannerPage").Child = root;
            var head = new DockPanel();
            var header = PCard(head,"Panel",18,16,true);
            header.Margin = new Thickness(0,0,0,13);
            PDock(root,header,Dock.Top);
            var first = new DockPanel { Margin=new Thickness(3,0,0,14) };
            PDock(head,first,Dock.Top);
            PDock(first,PText(L("我的计划","My plans"),23,"Ink",true),Dock.Left);
            var actions = PRow();
            PDock(first,actions,Dock.Right);
            var modes = PRow();
            modes.Children.Add(PTab(L("清单","List"),!gantt,delegate { gantt=false; DrawPlans(true); },"PlanList"));
            modes.Children.Add(PTab(L("甘特图","Gantt"),gantt,delegate {
                gantt=true; planFilter=PlanFilter.Period; if (planScale==PlanScale.Day) planScale=PlanScale.Week; DrawPlans(true);
            },"PlanGantt"));
            var segment = PCard(modes,"Soft",12,3);
            segment.Margin=new Thickness(20,0,0,0); segment.HorizontalAlignment=HorizontalAlignment.Left;
            first.Children.Add(segment);
            var chat=PButton(L("和 AI 一起排","Plan by chat"),OpenPlanChat,"PlanChat","SoftButton");
            chat.ToolTip=L("从一个想法开始，可先在本机安排。","Start with an idea. Local mode works offline.")+"  Ctrl+Shift+N";
            chat.Padding=new Thickness(12,8,12,8);
            var quick=PButton(L("＋ 快速添加","＋ Quick add"),QuickPlan,"QuickPlan","PrimaryButton");
            quick.ToolTip=L("每行一项，可直接写预计用时。","One per line, optionally with the estimate.")+"  Ctrl+N";
            quick.Padding=new Thickness(12,8,12,8);actions.Children.Add(quick);
            actions.Children.Add(chat);
            actions.Children.Add(PButton(L("收工复盘","Review"),delegate{
                OpenReflection(planFilter==PlanFilter.Period && planScale<=PlanScale.Month?planScale:PlanScale.Day,
                    planAnchor>DateTime.Today?DateTime.Today:planAnchor);
            },"PlanReflection","SoftButton"));
            var moreTools=new WrapPanel {HorizontalAlignment=HorizontalAlignment.Right,Margin=new Thickness(2,0,2,9),
                Visibility=plannerToolsOpen?Visibility.Visible:Visibility.Collapsed,Name="PlannerTools"};
            var toggle=PButton(L("更多","More")+(plannerToolsOpen?"  ▴":"  ▾"),delegate{},"PlanMoreTools");
            toggle.ToolTip=L("详细计划、批量拆解、导出与设置","Detailed plans, batch planning, export and settings");
            toggle.Click+=delegate{
                plannerToolsOpen=!plannerToolsOpen;
                moreTools.Visibility=plannerToolsOpen?Visibility.Visible:Visibility.Collapsed;
                toggle.Content=L("更多","More")+(plannerToolsOpen?"  ▴":"  ▾");
            };
            actions.Children.Add(toggle);
            PDock(head,moreTools,Dock.Top);
            moreTools.Children.Add(PButton(L("完整计划表单","Full editor"),delegate { NewPlan(null); },"NewPlan","SoftButton"));
            moreTools.Children.Add(PButton(L("批量拆解与排期","Batch planner"),delegate{Assistant();},"PlanAssistant","SoftButton"));
            moreTools.Children.Add(PButton(L("导出与手机清单","Export & mobile"),PlanExport,"PlanExport"));
            moreTools.Children.Add(PButton(L("计划设置","Settings"),PlanOptions,"PlanOptions"));
            var bar = new DockPanel();
            head.Children.Add(bar);
            var period = PRow();
            PDock(bar,period,Dock.Left);
            var tabs = PRow();
            for (int i=gantt?1:0;i<5;i++)
            {
                PlanScale choice=(PlanScale)i;
                var tab = PTab(ScaleTitle(choice),planFilter==PlanFilter.Period && planScale==choice,
                    delegate { planScale=choice; planFilter=PlanFilter.Period; DrawPlans(true); },"Period"+choice);
                tab.Padding = new Thickness(LanguageEnglish ? 7 : 12,5,LanguageEnglish ? 7 : 12,5);
                tabs.Children.Add(tab);
            }
            period.Children.Add(PCard(tabs,"Soft",12,3));
            var prev=PButton("‹",delegate { StepPlan(-1); },"PlanPrevious");
            var next=PButton("›",delegate { StepPlan(1); },"PlanNext");
            prev.FontSize=next.FontSize=20;
            prev.Padding=next.Padding=new Thickness(8,0,8,1);
            prev.Margin=new Thickness(12,0,2,0);
            prev.ToolTip=L("上一周期","Previous period"); next.ToolTip=L("下一周期","Next period");
            period.Children.Add(prev);
            var date=PButton(PeriodTitle(Range),PickPlanDate,"PlanJump");
            date.Padding=new Thickness(3,4,3,4); date.FontSize=14; date.FontWeight=FontWeights.SemiBold;
            date.ToolTip=L("跳到指定日期","Jump to date"); period.Children.Add(date);
            period.Children.Add(next);
            period.Children.Add(PButton(L("今天","Today"),delegate {
                planAnchor=DateTime.Today;planFilter=PlanFilter.Period;
                if(gantt){
                    focusChartToday=true;onlyPlanConflicts=false;
                    foldedPlans.Clear();foldedPlanProjects.Clear();
                }
                DrawPlans(true);
            },"PlanToday","SoftButton"));
            var right=PRow(); right.HorizontalAlignment=HorizontalAlignment.Right;
            bar.Children.Add(right);
            var projects=BuildEntryProjectOptions(planProject);
            var filter=ToolPane.Choices(right,L("项目","Project"),new[]{L("全部项目","All projects")}.Concat(projects.Select(p=>p.Label)).ToArray(),
                planProject==null ? 0 : projects.FindIndex(p=>p.Key==planProject)+1);
            filter.Margin=new Thickness(0); filter.Width=137; filter.Name="PlanProjectFilter";
            filter.SelectionChanged+=delegate {
                planProject=filter.SelectedIndex<=0?null:projects[filter.SelectedIndex-1].Key; DrawPlans(true);
            };
            right.Children.Add(PButton(planSearch.Length==0?L("搜索","Find"):L("清除搜索","Clear"),
                delegate { if(planSearch.Length>0){planSearch="";DrawPlans(true);} else SearchPlans(); },"PlanSearch"));
            // 窄窗口把操作与筛选分别放在标题和周期下方，重排不替换控件。
            header.SizeChanged+=delegate{
                bool stacked=header.ActualWidth<(LanguageEnglish?855:778);
                if((DockPanel.GetDock(actions)==Dock.Bottom)==stacked)return;
                first.Children.Remove(actions);
                DockPanel.SetDock(actions,stacked?Dock.Bottom:Dock.Right);
                actions.Margin=stacked?new Thickness(0,7,0,0):new Thickness(0);
                first.Children.Insert(stacked?0:1,actions);
                DockPanel.SetDock(period,stacked?Dock.Top:Dock.Left);
                right.Margin=stacked?new Thickness(0,5,0,0):new Thickness(0);
                right.HorizontalAlignment=stacked?HorizontalAlignment.Left:HorizontalAlignment.Right;
                header.Padding=new Thickness(stacked?10:16);
                first.Margin=new Thickness(3,0,0,stacked?8:14);
            };
            var rows=FilteredPlans();
            var bottom=planFooter=new DockPanel { Margin=new Thickness(8,8,4,0) };
            PDock(root,bottom,Dock.Bottom);
            planUndo=PButton(L("撤销","Undo"),UndoLastPlanChange,"PlanUndo","SoftButton");
            planUndo.Visibility=undoPlan==null?Visibility.Collapsed:Visibility.Visible;
            PDock(bottom,planUndo,Dock.Right);
            string tip = gantt ? L("拖动或用 ← → 移动，Shift 按周，F2 选日期。确认后可用 Ctrl+Z 撤销。","Drag or use ← →. Shift moves a week. F2 edits dates. Ctrl+Z undoes.") :
                L("点计划查看清单与关联轮次。Ctrl+N 快速添加，Ctrl+Shift+N 对话安排。","Select a plan for steps and rounds. Ctrl+N adds, Ctrl+Shift+N opens chat.");
            if (settings.NextWork!=null && settings.Planner.Find(settings.NextWork.PlannerId)!=null)
                tip=L("已准备下一项 · ","Queued · ")+settings.NextWork.Name;
            planStatus=PText(planMessage??tip);
            DrawTrainingShelf(root,moreTools);
            if (gantt) DrawPlanChart(root,rows,previousOffset);
            else DrawPlanList(root,rows);
            bottom.Children.Add(planStatus);
            if (planScroll!=null && pos>0) planScroll.ScrollToVerticalOffset(pos);
        }
        void UndoLastPlanChange()
        {
            try { if (undoPlan != null) { undoPlan(); PlanChanged(L("已撤销","Undone"));RefreshDigest(); } }
            catch(ArgumentException ex){ PlanNotice(ex.Message); }
        }
        IEnumerable<OutlineRow> PagedPlans(List<OutlineRow> lines)
        {
            int pages=(lines.Count+RowsPerPage-1)/RowsPerPage;
            planPage=Math.Max(0,Math.Min(planPage,pages-1));
            if(pages>1)
            {
                var bar=PRow();
                Action<int> turn=step=>{planPage+=step;DrawPlans();planScroll.ScrollToTop();};
                var prev=PButton("‹",delegate {turn(-1);},"EarlierPlans","SoftButton");
                var next=PButton("›",delegate {turn(1);},"MorePlans","SoftButton");
                prev.IsEnabled=planPage>0;next.IsEnabled=planPage+1<pages;
                bar.Children.Add(prev);bar.Children.Add(PText("  "+(planPage+1)+" / "+pages+"  "));bar.Children.Add(next);
                PDock(planFooter,bar,Dock.Right);
            }
            return lines.Skip(planPage*RowsPerPage).Take(RowsPerPage);
        }

        void StepPlan(int n)
        {
            DateTime anchor = PlanPeriod.Advance(planAnchor,planScale,n);
            if (anchor < PlanPeriod.First || anchor > PlanPeriod.Last) return;
            planAnchor=anchor; planFilter=PlanFilter.Period; DrawPlans(true);
        }
        class OutlineRow
        {
            internal PlanSummary Summary;
            internal int Level, Children;
            internal List<PlanSummary> ProjectRows;
        }
        List<OutlineRow> Outline(List<PlanSummary> rows,bool all=false)
        {
            var ids=new HashSet<string>(rows.Select(s=>s.Plan.Id));
            var children=rows.ToLookup(s=>s.Plan.Parent??"");
            var used=new HashSet<string>();
            var result=new List<OutlineRow>();
            var stack=new Stack<OutlineRow>();
            foreach(var root in rows.Where(s=>!ids.Contains(s.Plan.Parent)).Concat(rows))
            {
                if(used.Contains(root.Plan.Id))continue;
                stack.Push(new OutlineRow{Summary=root});
                while(stack.Count!=0)
                {
                    var item=stack.Pop();string id=item.Summary.Plan.Id;
                    if(!used.Add(id))continue;
                    item.Children=children[id].Count();
                    if(item.Level>=0)result.Add(item);
                    int level=item.Level<0 || !all && foldedPlans.Contains(id)?-1:item.Level+1;
                    foreach(var child in children[id].Reverse())stack.Push(new OutlineRow{Summary=child,Level=level});
                }
            }
            return result;
        }
        void ToggleFold(string id)
        {
            if(!foldedPlans.Remove(id))foldedPlans.Add(id);
            DrawPlans();
        }
        UIElement PlanLandscape()
        {
            var canvas=new Canvas { Width=225, Height=78, ClipToBounds=true };
            Action<string,Brush> layer=(shape,paint)=>canvas.Children.Add(new Path { Data=Geometry.Parse(shape),Fill=paint });
            var sun=new Ellipse { Width=32,Height=32, Fill=new SolidColorBrush(UiTheme.IsDark?ColorFromHex("#D8BA7B"):ColorFromHex("#F2CD88")) };
            Canvas.SetLeft(sun,153);Canvas.SetTop(sun,5);canvas.Children.Add(sun);
            layer("M0,46 Q26,22 51,32 T97,29 Q122,15 150,32 T198,26 L225,16 V78 H0Z",UiTheme.Get("Heat2"));
            layer("M0,42 C45,20 60,64 105,43 S171,52 225,28 L225,78 H0Z",UiTheme.Get("Heat3"));
            layer("M0,46 Q46,37 108,58 T225,43 V78 H0Z", UiTheme.Get("Leaf"));
            layer("M80,78 Q127,58 88,48 Q149,58 106,78Z",UiTheme.Get("Selected"));
            foreach(var x in new[]{24,43,58,177,194,208})
            {
                double h=x==43||x==194?46:x==58||x==208?31:22;
                var tree=new Path { Data=Geometry.Parse("M10,0 L17,18 L14,17 L20,29 L16,28 L22,40 H12 V46 H9 V40 H0 L6,28 L2,29 L8,17 L4,18Z"),
                    Width=h*.48, Height=h, Stretch=Stretch.Fill,Fill=UiTheme.Get("Primary") };
                Canvas.SetLeft(tree,x-h*.24); Canvas.SetTop(tree,(x<80?54:65)-h);
                canvas.Children.Add(tree);
            }
            return new Viewbox { Child=canvas, Stretch=Stretch.Uniform };
        }
        static System.Windows.Media.Color ColorFromHex(string hex) {return (System.Windows.Media.Color)ColorConverter.ConvertFromString(hex);}
        string FilterName(PlanFilter f)
        {
            return (LanguageEnglish ? new[]{"Scheduled","All plans","Unscheduled","Past due","Rescheduled","Completed"}:
                new[]{"当前周期","全部计划","待安排","已逾期","改过排期","已完成"})[(int)f];
        }
        void DrawPlanList(DockPanel root,List<PlanSummary> rows)
        {
            var left=new StackPanel();
            var side=new ScrollViewer { Content=left, Width=222, Margin=new Thickness(0,0,14,0),
                VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled };
            PDock(root,side,Dock.Left);
            var summary=new StackPanel();
            var future=PButton(L("走进未来林地  ›","Future grove  ›"),OpenFutureGrove,"FutureGrove","SoftButton");
            future.Padding=new Thickness(6,4,6,4);future.ToolTip=L("计划苗圃、时光回廊与愿景山","Visit the nursery, corridor and summit");
            var info=new StackPanel { Margin=new Thickness(17,15,14,0) };
            info.Children.Add(PText(L("计划完成","Plans completed"),12,"Text",true));
            var count=PRow();
            count.Children.Add(PText(rows.Count(s=>s.Plan.Done).ToString(),32,"Ink",true));
            count.Children.Add(PText("  /  "+rows.Count+L(" 项",""),15));
            info.Children.Add(count);
            var leaves = new HashSet<string>(settings.Planner.Items.Values.Select(s=>s.Parent));
            var budgets=rows.Where(s=>!s.Plan.Milestone&&!leaves.Contains(s.Plan.Id)&&s.Plan.Estimate.HasValue).ToList();
            var total=work.GroupWorkTicks(rows.SelectMany(s=>s.Rounds).ToList());
            var budget=new System.Windows.Controls.Primitives.UniformGrid {Columns=2, Margin=new Thickness(0,3,0,1)};
            budget.Children.Add(PText(L("整项预计","Estimate"),11.5));
            budget.Children.Add(PText(L("累计实计","Logged"),11.5));
            budget.Children.Add(PText(budgets.Count==0?"—":PlanTime(budgets.Sum(s=>s.Plan.Estimate.Value)),13,"Ink",true));
            var logged=PText(Spent(total),13,"Ink",true);logged.Name="PeriodTotal";
            budget.Children.Add(logged);
            var grouped=rows.SelectMany(s=>s.Rounds).ToList();
            planProgress.RegisterTotal(()=>logged.Text=Spent(work.GroupWorkTicks(grouped)));
            budget.ToolTip=L("当前列表整项累计。预计只加总有估时的末级任务，实计按工作时段去重。","All-time totals for these plans. Estimates count leaves only. Overlapping sessions count once.");
            info.Children.Add(budget);
            if(planFilter==PlanFilter.Period && settings.Work.Timeline!=null)
            {
                var tasks=new HashSet<string>(rows.SelectMany(x=>x.Rounds).Select(x=>x.Id));
                string startDay=LocalFiles.Day(Range.Start),end=LocalFiles.Day(Range.End);
                long spent=WorkStatistics.UnionTicks(settings.Work.Timeline.Spans.Values.Where(s=>s.Category>=0 && tasks.Contains(s.TaskId)
                    && String.CompareOrdinal(startDay,s.Day)<=0 && String.CompareOrdinal(s.Day,end)<=0).OrderBy(s=>s.Start));
                var amount=PText(L("周期内投入  ","In period  ")+Spent(spent),12,"Text");
                planProgress.RegisterTotal(delegate{
                    long ticks=WorkStatistics.UnionTicks(settings.Work.Timeline.Spans.Values.Where(x=>x.Category>=0 && tasks.Contains(x.TaskId)
                        && String.CompareOrdinal(startDay,x.Day)<=0 && String.CompareOrdinal(x.Day,end)<=0).OrderBy(x=>x.Start));
                    amount.Text=L("周期内投入  ","In period  ")+Spent(ticks);
                });
                amount.Margin=new Thickness(0,6,0,0);
                amount.ToolTip=L("筛选所得计划在本周期内可定位的工作时段，重叠只计一次。","Dated time segments from listed plans within this period, counted once.");
                info.Children.Add(amount);
            }
            summary.Children.Add(info); summary.Children.Add(PlanLandscape());
            summary.Children.Add(future);
            left.Children.Add(PCard(summary,"Soft",17,0,true));
            var menu=new StackPanel();
            var menuCard=PCard(menu,"Panel",17,8,true);
            menuCard.Margin=new Thickness(0,12,0,0); left.Children.Add(menuCard);
            var all=settings.Planner.Items.Values.Where(MatchesProject).ToList();
            var totals=new[]{all.Count(p=>p.In(Range)),all.Count,all.Count(p=>!p.Done&&p.Begin==null),all.Count(p=>p.Overdue(DateTime.Today)),all.Count(p=>p.Moves>0),all.Count(p=>p.Done)};
            for (int i=0;i<6;i++)
            {
                PlanFilter f=(PlanFilter)i;
                var item=PTab(FilterName(f)+"    "+totals[i],f==planFilter,delegate {planFilter=f;planSearch=""; DrawPlans(true);},"Plans"+f);
                item.Padding=new Thickness(8,5,8,5);
                item.Margin=new Thickness(0,1,0,1);
                if(f==planFilter)item.Background=UiTheme.Get("Selected");
                menu.Children.Add(item);
            }
            menu.Children.Add(new Border{ Height=1, Background=UiTheme.Get("Line"),Margin=new Thickness(8,8,8,6) });
            menu.Children.Add(PButton(L("管理项目  ›","Manage projects  ›"),OpenProjectManagerDialog,"PlanProjects"));
            var stack=new StackPanel();
            planScroll=new ScrollViewer { Content=stack, HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,VerticalScrollBarVisibility=ScrollBarVisibility.Auto };
            var box=new DockPanel();
            root.Children.Add(PCard(box,"Paper",18,15,true));
            string scope=planFilter!=PlanFilter.Period?FilterName(planFilter):ScaleTitle(planScale)+L("计划"," plans");
            var caption=new DockPanel { Margin=new Thickness(4,1,0,12) };
            PDock(box,caption,Dock.Top);
            if(planFilter==PlanFilter.Period&&planScale==PlanScale.Day&&planAnchor>=DateTime.Today){
                var day=planAnchor;
                var picks=settings.Planner.Chosen(day);
                var select=PButton(L("三件要事  ","Top three  ")+picks.Count+"/3",delegate{PickDailyPlans(day);},"PickDailyPlans","SoftButton");
                select.ToolTip=L("自己选定当天最重要的计划。只保存在本机，不改变原排期。","Choose your priorities locally without changing their dates.");
                select.IsEnabled=picks.Count>0||settings.Planner.Items.Values.Any(p=>p.In(Range)&&!p.Done&&!p.Milestone);
                PDock(caption,select,Dock.Right);
            }
            var sectionTitle=PText(scope+"   "+rows.Count+(planSearch.Length>0?"   ·   "+planSearch:""),17,"Ink",true);
            box.Children.Add(planScroll);
            if(planFilter==PlanFilter.Period && planScale==PlanScale.Week)
                stack.Children.Add(WeekCapacityCard(false));
            if(planFilter==PlanFilter.Period && planScale>PlanScale.Week)
                stack.Children.Add(PlanStrip(rows));
            bool todayList=planFilter==PlanFilter.Period && planScale==PlanScale.Day && planAnchor==DateTime.Today && planSearch.Length==0;
            PlanSummary start=null;
            if(todayList)
            {
                var carry=PreviousPlanItems(all,planToday);
                if(carry.Count>0)
                {
                    var action=PButton(L("昨日未完 · ","Yesterday · ")+carry.Count+"  ›",ReviewCarryOver,"ReviewYesterday","SoftButton");
                    action.Margin=new Thickness(0,0,5,0);
                    PDock(caption,action,Dock.Right);
                    // 左侧标题最后加入，便于窄窗口保留按钮。
                }
                start=StartingPlan(rows,carry);
                int completed=rows.Count(s=>s.Plan.Done);
                if(completed>0&&!todayHistoryOpen)rows=rows.Where(s=>!s.Plan.Done).ToList();
            }
            caption.Children.Add(sectionTitle);
            if(planFilter==PlanFilter.Period&&planScale==PlanScale.Day&&planPage==0&&planSearch.Length==0)
                ShowDailyPicks(stack);
            if(start!=null&&planPage==0)stack.Children.Add(TodayFocus(start));
            if(todayList){
                int doneCount=all.Count(p=>p.In(Range)&&p.Done);
                if(doneCount>0){
                    var toggle=PButton((todayHistoryOpen?"▾  ":"▸  ")+L("查看已完成  ","Completed  ")+doneCount,
                        delegate{todayHistoryOpen=!todayHistoryOpen;DrawPlans();},"TodayHistory");
                    toggle.Margin=new Thickness(0,3,0,4);toggle.HorizontalAlignment=HorizontalAlignment.Left;
                    stack.Children.Add(toggle);
                    if(rows.Count==0&&start==null){
                        stack.Children.Add(PText(L("当天的计划均已完成。","All scheduled plans are complete."),14,"Primary",true));return;
                    }
                }
            }
            if(todayList && totals[3]>0)
            {
                var pending=PButton(L("有 "+totals[3]+" 项已过期，去安排  ›",totals[3]+" overdue · Review  ›"),
                    delegate {planFilter=PlanFilter.Late;planSearch=""; DrawPlans(true);},"ViewLate","SoftButton");
                pending.HorizontalAlignment=HorizontalAlignment.Left;
                pending.Margin=new Thickness(0,0,0,8); stack.Children.Add(pending);
            }
            if(rows.Count==0) { if(start==null)stack.Children.Add(EmptyPlans()); return; }
            // 长期目标在短周期视图中单列，以便优先看今天真正能动手的工作。
            var longer = rows.Where(s=>planFilter==PlanFilter.Period && s.Plan.Scale>planScale &&
                !(PlanPeriod.Parse(s.Plan.Pin)>=Range.Start && PlanPeriod.Parse(s.Plan.Pin)<=Range.End) && s.Plan.Finish>Range.End).ToList();
            var scheduled=Outline(rows.Except(longer).ToList());
            var longRows=Outline(longer);
            scheduled.AddRange(longRows);
            bool shown=false;
            foreach(var row in PagedPlans(scheduled))
            {
                if(start!=null&&start.Plan.Id==row.Summary.Plan.Id && planPage==0)continue;
                if(!shown && longRows.Contains(row))
                {
                    shown=true;
                    var sub=PText(L("长期目标","Longer goals")+"  ·  "+longer.Count,13,"Muted",true);
                    sub.Margin=new Thickness(6,18,0,7); stack.Children.Add(sub);
                }
                stack.Children.Add(PlanLine(row));
            }
        }
        // 只从明确的计划编号读取昨天的投入。不因标题相同而把临时任务挂到计划上。
        List<ScheduledPlan> PreviousPlanItems(IEnumerable<ScheduledPlan> candidates,DateTime today)
        {
            var y=today.AddDays(-1);
            string yesterday=LocalFiles.Day(y),now=LocalFiles.Day(today);
            var touched=new HashSet<string>(Notes.Entries.Where(t=>!String.IsNullOrEmpty(t.PlannerId)&&
                t.Mode!=TimerMode.Alarm && (t.Started.LocalDateTime.Date==y || t.Ended.HasValue&&t.Ended.Value.LocalDateTime.Date==y))
                .Select(t=>t.PlannerId),StringComparer.Ordinal);
            var groups=Notes.Entries.Where(t=>t.PlannerId!=null).ToLookup(t=>t.PlannerId);
            var measure=work.BatchGroupWork();
            return candidates.Where(p=>!p.Done&&!p.Milestone&&p.Pin!=now&&
                (Notes.Active==null||Notes.Active.PlannerId!=p.Id) && (settings.NextWork==null||settings.NextWork.PlannerId!=p.Id) &&
                (p.Due==yesterday||p.Pin==yesterday||touched.Contains(p.Id)&&p.Start<=today))
                .Where(p=>{
                    var summary=new PlanSummary(p,groups[p.Id],measure);
                    return summary.Steps.Count==0||summary.Steps.Any(x=>!x.Done);
                }).OrderByDescending(p=>p.Priority).ThenBy(p=>p.Due??"z").ThenBy(p=>p.Title).ThenBy(p=>p.Id,StringComparer.Ordinal).ToList();
        }
        PlanSummary StartingPlan(List<PlanSummary> rows,List<ScheduledPlan> past)
        {
            var pinned=LocalFiles.Day(planToday);
            var ids=new HashSet<string>(rows.Select(r=>r.Plan.Id));
            var waiting=new HashSet<string>(settings.Planner.Items.Values.Where(p=>!p.Done&&p.Parent!=null).Select(p=>p.Parent));
            var yesterday=new HashSet<string>(past.Select(p=>p.Id));
            var queued=settings.NextWork==null?null:settings.NextWork.PlannerId;
            Func<ScheduledPlan,bool> ready=p=>!p.Milestone&&!p.Done&&!waiting.Contains(p.Id)&&
                (p.Requires==null||settings.Planner.Find(p.Requires)!=null&&settings.Planner.Find(p.Requires).Done);
            var picks=settings.Planner.Chosen(planToday);
            var ordered=rows.Where(x=>ready(x.Plan) && (x.Steps.Count==0 || x.Steps.Any(s=>!s.Done)))
                .OrderByDescending(x=>x.Plan.Id==ActiveScheduleId).ThenByDescending(x=>x.Plan.Id==queued)
                .ThenBy(x=>picks.Contains(x.Plan.Id)?picks.IndexOf(x.Plan.Id):3)
                .ThenByDescending(x=>x.Plan.Pin==pinned).ThenByDescending(x=>x.Plan.Priority)
                .ThenByDescending(x=>yesterday.Contains(x.Plan.Id)).ThenBy(x=>x.Plan.Due??"z")
                .ThenBy(x=>x.Plan.Id,StringComparer.Ordinal).FirstOrDefault();
            if(ordered!=null)return ordered;
            var fallback=past.FirstOrDefault(p=>!ids.Contains(p.Id)&&ready(p));
            return fallback==null?null:SummaryOf(fallback);
        }
        string ActiveScheduleId {get{return Notes.Active==null?null:Notes.Active.PlannerId;}}
        // 只读计划视图，按日期与计划稳定编号定位。尚未选择时不替用户决定三件事。
        void PickDailyPlans(DateTime day)
        {
            var book=settings.Planner;
            var original=book.Chosen(day);
            var ids=original.ToList();
            var range=new PlanPeriod(day,PlanScale.Day);
            var choices=book.Items.Values.Where(p=>!p.Milestone&&p.In(range)&&(!p.Done||ids.Contains(p.Id)))
                .OrderByDescending(p=>ids.Contains(p.Id)).ThenByDescending(p=>MatchesProject(p)).ThenByDescending(p=>p.Priority)
                .ThenBy(p=>p.Due).ThenBy(p=>p.Title).ThenBy(p=>p.Id,StringComparer.Ordinal).ToArray();
            var pane=new ToolPane(window,L("选出三件要事","Top three"),580,610);
            pane.View.Name="DailyChoiceWindow";
            pane.Body.Children.Add(ToolPane.Label(PeriodTitle(range),true));
            pane.Body.Children.Add(ToolPane.Label(L("按勾选顺序排列，最多三件。可跨项目选择，只保存在本机，原排期不变。","Pick up to three in order, across projects. Local only. Dates stay unchanged."),false));
            var picks=new StackPanel();pane.Body.Children.Add(picks);
            var search=pane.Field(pane.Body,L("查找当天计划","Search this day"),"",false);
            search.Name="FindDailyChoice";
            var list=new StackPanel();pane.Body.Children.Add(list);
            var stamps=new Dictionary<string,string>();
            foreach(var p in choices)stamps[p.Id]=LocalFiles.Json(p);
            Action refresh=null;
            refresh=delegate{
                picks.Children.Clear();list.Children.Clear();
                for(int i=0;i<ids.Count;i++){
                    string key=ids[i];var selected=choices.First(p=>p.Id==key);
                    var row=new DockPanel();
                    var clear=PButton(L("移出","Remove"),delegate{ids.Remove(key);refresh();},"DailyRemove");
                    clear.Tag=key;PDock(row,clear,Dock.Right);
                    if(i>0){
                        var up=PButton(L("上移","Up"),delegate{int k=ids.IndexOf(key);if(k>0){ids.RemoveAt(k);ids.Insert(k-1,key);refresh();}},"DailyUp");
                        up.Tag=key;PDock(row,up,Dock.Right);
                    }
                    var item=PText((i+1)+"   "+selected.Title,13,"Ink",true);
                    item.ToolTip=selected.Title+"  ·  "+ScheduleProjectLabel(selected.ProjectId);row.Children.Add(item);
                    var tile=PCard(row,"Selected",9,5);tile.Margin=new Thickness(0,2,0,2);picks.Children.Add(tile);
                }
                var query=search.Text.Trim();
                foreach(var p in choices.Where(x=>x.Title.IndexOf(query,StringComparison.CurrentCultureIgnoreCase)>=0||ScheduleProjectLabel(x.ProjectId).IndexOf(query,StringComparison.CurrentCultureIgnoreCase)>=0)){
                    var cb=ToolPane.Check(list,p.Title,ids.Contains(p.Id));
                    cb.Tag=p.Id;cb.Name="DailyInclude";cb.IsEnabled=cb.IsChecked==true||(!p.Done&&ids.Count<3);
                    var text=ToolPane.Label(p.Title+"   ·   "+ScheduleProjectLabel(p.ProjectId)+"   ·   "+PlanDates(p),false);
                    text.Margin=new Thickness(4,0,0,0);text.MaxWidth=440;cb.Content=text;
                    System.Windows.Automation.AutomationProperties.SetName(cb,text.Text);
                    cb.Click+=delegate{
                        if(cb.IsChecked==true&&ids.Count<3&&!ids.Contains(p.Id))ids.Add(p.Id);
                        else if(cb.IsChecked!=true)ids.Remove(p.Id);
                        refresh();
                    };
                }
                pane.Status.Text=L("已选 ","Selected ")+ids.Count+" / 3";
            };
            search.TextChanged+=delegate{refresh();};refresh();
            pane.Button(pane.Actions,L("保存顺序","Save order"),delegate{
                if(book!=settings.Planner||!original.SequenceEqual(book.Chosen(day))||
                    ids.Any(id=>!stamps.ContainsKey(id)||LocalFiles.Json(book.Find(id))!=stamps[id])){
                    pane.Status.Text=L("计划已变化，请重新打开。","Plans changed. Reopen to review.");return;
                }
                pane.View.Close();
                if(ids.SequenceEqual(original))return;
                book.Choose(day,ids);
                PlanChanged(L("已更新三件要事","Daily priorities saved"),delegate{
                    if(book!=settings.Planner||!book.Chosen(day).SequenceEqual(ids)||
                        original.Any(id=>book.Find(id)==null||!book.Find(id).In(range)||book.Find(id).Milestone))
                        throw new ArgumentException(L("要事或排期已变化。","Priorities or dates changed."));
                    book.Choose(day,original);
                });
            },true).Name="DailySave";
            pane.Button(pane.Actions,L("清除选择","Clear choices"),delegate{ids.Clear();refresh();},false);
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            PlanPane(pane);
        }
        void ShowDailyPicks(Panel list)
        {
            var ids=settings.Planner.Chosen(planAnchor);
            if(ids.Count==0)return;
            var duplicateTitles=new HashSet<string>(ids.GroupBy(id=>settings.Planner.Find(id).Title,StringComparer.CurrentCultureIgnoreCase)
                .Where(g=>g.Count()>1).Select(g=>g.Key),StringComparer.CurrentCultureIgnoreCase);
            var grid=new System.Windows.Controls.Primitives.UniformGrid{Rows=1,Columns=ids.Count,Margin=new Thickness(0,0,0,9)};
            foreach(var id in ids){
                var p=settings.Planner.Find(id);
                if(!MatchesProject(p))continue;
                string label=(p.Done?"✓ ":"0"+(ids.IndexOf(id)+1)+"   ")+p.Title;
                if(duplicateTitles.Contains(p.Title)){
                    bool alsoProject=ids.Any(other=>other!=id&&String.Equals(settings.Planner.Find(other).Title,p.Title,StringComparison.CurrentCultureIgnoreCase)&&
                        settings.Planner.Find(other).ProjectId==p.ProjectId);
                    label+=" · "+ScheduleProjectLabel(p.ProjectId)+(alsoProject?" #"+id.Substring(0,6):"");
                }
                var b=PButton("",delegate{PlanDetails(p);},"DailyPriority","SoftButton");
                b.Content=PText(label,13,p.Done?"Muted":"Primary",true);b.Tag=p.Id;b.Padding=new Thickness(9,9,9,9);
                b.ToolTip=duplicateTitles.Contains(p.Title)?label:label+"   ·   "+ScheduleProjectLabel(p.ProjectId);
                AlignPlanButton(b);b.Background=UiTheme.Get(p.Done?"Field":"Soft");
                var labelText=(TextBlock)b.Content;labelText.TextAlignment=TextAlignment.Center;
                b.HorizontalContentAlignment=HorizontalAlignment.Stretch;
                System.Windows.Automation.AutomationProperties.SetName(b,label);
                grid.Children.Add(b);
            }
            if(grid.Children.Count>0){grid.Columns=grid.Children.Count;list.Children.Add(grid);}
        }
        string PlanPace(PlanSummary s)
        {
            var p=s.Plan;
            string text=s.Rounds.Count+L(" 轮　·　已投入 "," rounds · Logged ")+Spent(s.Ticks);
            if(!p.Estimate.HasValue||p.Estimate<=0)return text;
            decimal sessions=Math.Ceiling(p.Estimate.Value/p.SessionMinutes);
            text+=L("　·　预计 "," · Estimate ")+PlanTime(p.Estimate.Value)+L("（约 "," (~")+sessions+L(" 轮）"," rounds)");
            if(!p.Done&&s.Ticks>=p.Estimate.Value*TimeSpan.TicksPerMinute)text+=L("  ·  可重新估时"," · Review estimate");
            return text;
        }
        UIElement WeekCapacityCard(bool chart)
        {
            var profile=new PlanInsights(settings,work,DateTime.Today);
            var days=Enumerable.Range(0,7).Select(i=>Range.Start.AddDays(i)).ToArray();
            var planned=profile.Load(days,new ProposedWork[0],false);
            int cap=profile.Capacity;
            var focus=days.ToDictionary(d=>d,d=>(int)Math.Floor(work.OnDay(d)/(double)TimeSpan.TicksPerMinute));
            var future=days.Where(d=>d>=DateTime.Today).ToArray();
            var text=new StackPanel();
            var header=new DockPanel();
            var configure=PButton(L("每天 ","Daily ")+PlanTime(cap)+"  ›",PlanOptions,"WeekTarget","SoftButton");
            configure.ToolTip=L("点此设置本机每日可用专注时间。","Choose a daily focus allowance for this PC.");PDock(header,configure,Dock.Right);
            var carried=profile.Leaves.Where(s=>!s.Plan.Done&&s.Plan.Finish<DateTime.Today&&s.Plan.Finish<Range.Start&&
                !s.Rounds.Any(r=>r.Outcome==NoteOutcome.Active)&&MatchesProject(s.Plan)).OrderByDescending(s=>s.Plan.Priority)
                .ThenByDescending(s=>s.Plan.Due).ToList();
            if(carried.Count>0&&future.Length>0)PDock(header,PButton(L("待续 ","Carry ")+carried.Count+"  ›",delegate{CarryWeek(carried,days);},"WeekCarry","SoftButton"),Dock.Right);
            int free=future.Sum(d=>Math.Max(0,cap-planned[d]-focus[d])),excess=future.Sum(d=>Math.Max(0,focus[d]+planned[d]-cap));
            var status=PText(future.Length==0?L("全周实计 ","Week total ")+PlanTime(focus.Values.Sum()):
                L("可安排 ","Open ")+PlanTime(free)+L("   ·   待投入 ","   ·   Planned ")+PlanTime(future.Sum(d=>planned[d]))+
                (excess>0?L("   ·   超出 ","   ·   Over ")+PlanTime(excess):""),13,excess>0?"Alert":"Ink",true);
            status.Name="WeekAvailability";status.ToolTip=status.Text;
            header.Children.Add(status);text.Children.Add(header);
            var bars=new System.Windows.Controls.Primitives.UniformGrid{Rows=1,Margin=new Thickness(0,6,0,1)};
            var meters=new List<Action>();
            planProgress.RegisterTotal(delegate{
                var now=new PlanInsights(settings,work,DateTime.Today);
                planned=now.Load(days,new ProposedWork[0],false);
                foreach(var day in days)focus[day]=(int)(work.OnDay(day)/TimeSpan.TicksPerMinute);
                free=future.Sum(d=>Math.Max(0,cap-planned[d]-focus[d]));
                excess=future.Sum(d=>Math.Max(0,focus[d]+planned[d]-cap));
                status.Text=future.Length==0?L("全周实计 ","Week total ")+PlanTime(focus.Values.Sum()):
                    L("可安排 ","Open ")+PlanTime(free)+L("   ·   待投入 ","   ·   Planned ")+PlanTime(future.Sum(d=>planned[d]))+
                    (excess>0?L("   ·   超出 ","   ·   Over ")+PlanTime(excess):"");
                status.ToolTip=status.Text;status.Foreground=UiTheme.Get(excess>0?"Alert":"Ink");
                foreach(var paint in meters)paint();
            });
            var deadlines=settings.Planner.Items.Values.Where(p=>MatchesProject(p)&&p.Finish>=Range.Start&&p.Finish<=Range.End&&
                (planSearch.Length==0||p.Title.IndexOf(planSearch,StringComparison.CurrentCultureIgnoreCase)>=0)).ToLookup(p=>p.Finish.Value);
            foreach(var d in days){
                int expected=planned[d],actual=focus[d],total=actual+expected;
                var daily=new StackPanel{Margin=new Thickness(3,0,3,0)};
                var bar=new Grid{Height=6,Background=UiTheme.Get("Line"),Margin=new Thickness(1,2,1,4)};
                foreach(int weight in new[]{actual,expected,Math.Max(0,cap-total)})bar.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(weight,GridUnitType.Star)});
                for(int k=0;k<2;k++){
                    var part=new Border{Background=UiTheme.Get(k==0?"Primary":total>cap?"Alert":"Muted")};
                    Grid.SetColumn(part,k);bar.Children.Add(part);
                }
                daily.Children.Add(bar);
                var due=deadlines[d].ToList();
                if(!chart){
                    var when=PText(d.ToString("ddd d",CultureInfo.GetCultureInfo(LanguageEnglish?"en-US":"zh-CN")),12,d==DateTime.Today?"Primary":"Ink",true);
                    when.HorizontalAlignment=HorizontalAlignment.Center;daily.Children.Insert(0,when);
                    var n=PText(due.Count==0?"—":due.Count(p=>p.Done)+" / "+due.Count,11.5,"Muted");
                    n.HorizontalAlignment=HorizontalAlignment.Center;daily.Children.Add(n);
                }
                var label=PText((total>cap?"↑":"")+PlanTime(total),11.5,total>cap?"Alert":"Text",true);
                label.HorizontalAlignment=HorizontalAlignment.Center;daily.Children.Insert(chart?1:2,label);
                string detail=d.ToString("MM.dd")+L("  实计 ","  Logged ")+PlanTime(actual)+L("  计划 ","  Planned ")+PlanTime(expected)+
                    (total>cap?L("  超出 ","  Over "):L("  空余 ","  Open "))+PlanTime(Math.Abs(cap-total))+
                    (due.Count==0?"":"\n"+String.Join("\n",due.Take(5).Select(p=>p.Title)));
                var go=PButton("",()=>GoPlanDay(d,planProject),chart?"WeekDayLoad":"DrillDay");go.Content=daily;go.Tag=d;
                go.Margin=new Thickness(0);go.Padding=new Thickness(0,2,0,2);
                AlignPlanButton(go);
                go.HorizontalContentAlignment=HorizontalAlignment.Stretch;go.ToolTip=detail;
                System.Windows.Automation.AutomationProperties.SetName(go,detail);bars.Children.Add(go);
                meters.Add(delegate{
                    if(actual==focus[d]&&expected==planned[d])return;
                    actual=focus[d];expected=planned[d];total=actual+expected;
                    int col=0;
                    foreach(int weight in new[]{actual,expected,Math.Max(0,cap-total)})
                        bar.ColumnDefinitions[col++].Width=new GridLength(weight,GridUnitType.Star);
                    ((Border)bar.Children[1]).Background=UiTheme.Get(total>cap?"Alert":"Muted");
                    label.Text=(total>cap?"↑":"")+PlanTime(total);
                    label.Foreground=UiTheme.Get(total>cap?"Alert":"Text");
                    string info=d.ToString("MM.dd")+L("  实计 ","  Logged ")+PlanTime(actual)+L("  计划 ","  Planned ")+PlanTime(expected)+
                        (total>cap?L("  超出 ","  Over "):L("  空余 ","  Open "))+PlanTime(Math.Abs(cap-total))+
                        (due.Count==0?"":"\n"+String.Join("\n",due.Take(5).Select(p=>p.Title)));
                    go.ToolTip=info;System.Windows.Automation.AutomationProperties.SetName(go,info);
                });
            }
            if(chart){
                var aligned=new DockPanel();
                var legend=PText(L("各日负荷　已用 / 待投入 / 空余","Daily · logged / planned / open"),11.5);
                legend.Width=221;PDock(aligned,legend,Dock.Left);aligned.Children.Add(bars);
                text.Children.Add(aligned);
            }else text.Children.Add(bars);
            if(!chart){
                var note=PText(L("全项目 · 已用 / 待投入 / 空余。下行为当前筛选已完成 / 到期项。无估时或超时暂留一轮。","All projects · logged / planned / open. Last line shows completed / due after filtering. Allow one round for an unestimated task or overrun."),11.4);
                note.TextWrapping=TextWrapping.Wrap;text.Children.Add(note);
            }
            var card=PCard(text,"Field",11,8);
            if(chart)card.Padding=new Thickness(8,5,0,2);
            card.Margin=new Thickness(0,0,0,8);card.Name="WeekCapacity";
            return card;
        }
        void CarryWeek(List<PlanSummary> rows,DateTime[] days)
        {
            var pane=new ToolPane(window,L("跨周待续","Carry forward"),570,560);
            pane.Body.Children.Add(ToolPane.Label(L("先选择一项，再核对日期。保留原始编号、历史轮次与已勾选步骤。","Select a plan and review dates. The original identity, linked rounds and checked steps stay intact."),false));
            DateTime date=days.First(d=>d>=DateTime.Today);
            var start=PDate(pane.Body,L("从哪天继续","Resume on"),date);start.Name="CarryFrom";
            start.DisplayDateStart=date; start.DisplayDateEnd=days.Last();
            foreach(var s in rows){
                var p=s.Plan;string stamp=LocalFiles.Json(p);
                var tile=new StackPanel();
                var heading=new DockPanel();
                var move=PButton(L("预览改期","Preview"),delegate{
                    if(start.SelectedDate==null||start.SelectedDate<date||start.SelectedDate>days.Last()||settings.Planner.Find(p.Id)!=p||
                       LocalFiles.Json(p)!=stamp||SummaryOf(p).Rounds.Any(r=>r.Outcome==NoteOutcome.Active)){
                        pane.Status.Text=L("日期或任务有变化，请重新核对。","Review the date or reopen the changed plan.");return;
                    }
                    pane.View.Close();MoveTo(p,start.SelectedDate.Value);
                },"CarryPreview","SoftButton");move.Tag=p.Id;PDock(heading,move,Dock.Right);
                var title=PText(p.Title,14,"Ink",true);title.ToolTip=p.Title;heading.Children.Add(title);tile.Children.Add(heading);
                tile.Children.Add(ToolPane.Label(ScheduleProjectLabel(p.ProjectId)+"  ·  "+PlanDates(p,true)+"  ·  "+PlanPace(s),false));
                var next=s.Steps.FirstOrDefault(x=>!x.Done);
                if(next!=null)tile.Children.Add(ToolPane.Label(L("待续　","Next · ")+next.Text,false));
                var frame=PCard(tile,"Field",10,10);frame.Margin=new Thickness(0,6,0,0);pane.Body.Children.Add(frame);
            }
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);PlanPane(pane);
        }
        UIElement TodayFocus(PlanSummary summary)
        {
            var p=summary.Plan;
            var panel=new StackPanel();
            var card=PCard(panel,"Soft",14,14);
            card.Name="TodayFocus";card.Tag=p.Id;card.Margin=new Thickness(0,0,0,9);
            var first=new DockPanel();
            var controls=PRow();
            var edit=PButton(L("编辑","Edit"),delegate {EditScheduled(p);},"PlanEdit");edit.Tag=p.Id;
            controls.Children.Add(edit);
            var go=PButton(StartPlanLabel(summary)+" · "+p.SessionMinutes+L(" 分钟"," min"),
                delegate{LaunchPlan(p,false);},"PlanStart","PrimaryButton");
            go.Tag=p.Id;go.FontWeight=FontWeights.SemiBold;go.Padding=new Thickness(13,8,13,8);
            controls.Children.Add(go);
            PDock(first,controls,Dock.Right);
            var info=new StackPanel();
            string lead=p.Id==ActiveScheduleId?L("正在进行","In progress"):p.Overdue(planToday)?L("接着昨天","Pick up yesterday"):
                p.Pin==LocalFiles.Day(planToday)?L("今天推进","Pinned for today"):L("建议先做","Start here");
            var badge=PText(lead+"   ·   "+ScheduleProjectLabel(p.ProjectId),12,"Primary",true);
            badge.Margin=new Thickness(5,0,0,3);info.Children.Add(badge);
            var line=new DockPanel();
            var check=PButton("○",delegate{ToggleComplete(p);},"PlanCheck");
            check.Tag=p.Id;check.FontSize=20;check.Padding=new Thickness(0);check.ToolTip=L("标为完成","Mark done");
            PDock(line,check,Dock.Left);
            var open=PButton("",delegate{PlanDetails(p);},"OpenPlan");
            open.Tag=p.Id;open.ToolTip=p.Title;open.Padding=new Thickness(1,3,2,3);
            open.HorizontalContentAlignment=HorizontalAlignment.Left;
            open.Content=PText(p.Title,16,"Ink",true);AlignPlanButton(open);
            System.Windows.Automation.AutomationProperties.SetName(open,p.Title);line.Children.Add(open);
            info.Children.Add(line);first.Children.Add(info);panel.Children.Add(first);
            var pending=summary.Steps.Where(x=>!x.Done).ToList();
            if(pending.Count>0)
            {
                var bottom=new DockPanel{Margin=new Thickness(3,6,0,0)};
                var toggle=PButton((todayStepsOpen?"▾ ":"▸ ")+L("待办 ","Steps ")+pending.Count,
                    delegate{todayStepsOpen=!todayStepsOpen;DrawPlans();},"TodayChecklist","SoftButton");
                toggle.Background=UiTheme.Get("Paper");toggle.Tag=p.Id;
                PDock(bottom,toggle,Dock.Right);
                var text=PText(todayStepsOpen?
                    L("已完成 ","Checked ")+(summary.Steps.Count-pending.Count)+" / "+summary.Steps.Count+L(" 项"," steps"):
                    L("第一步　","First step  ")+pending[0].Text,12.5,"Text");
                text.ToolTip=pending[0].Text;bottom.Children.Add(text);panel.Children.Add(bottom);
                if(todayStepsOpen)
                {
                    var list=new StackPanel();
                    foreach(var item in pending)
                    {
                        var cb=ToolPane.Check(list,item.Text,false);
                        cb.Name="TodayStep";cb.Tag=item.Key;cb.Content=new TextBlock{Text=item.Text,TextWrapping=TextWrapping.Wrap,Foreground=UiTheme.Get("Text")};
                        cb.Click+=delegate{
                            var live=settings.Planner.Find(p.Id);
                            if(live!=p||!SummaryOf(live).Steps.Any(s=>s.Key==item.Key&&s.Text==item.Text&&!s.Done)){DrawPlans();return;}
                            ChangePlan(p,c=>{
                                if(c.Lines==null)c.Lines=new List<PlanLink>();
                                if(!c.Lines.Any(t=>t.Key==item.Key))c.Lines.Add(new PlanLink{Key=item.Key,Label=item.Text});
                                if(c.Checked==null)c.Checked=new List<string>();
                                if(!c.Checked.Contains(item.Key))c.Checked.Add(item.Key);
                            },L("已勾选，后续只带入未完成的步骤。","Checked. Later rounds will only include unfinished steps."));
                        };
                    }
                    panel.Children.Add(new ScrollViewer{Content=list,MaxHeight=134,Margin=new Thickness(3,5,0,0),
                        HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,VerticalScrollBarVisibility=ScrollBarVisibility.Auto});
                }
            }
            if(summary.Rounds.Count>0||p.Estimate.HasValue)
            {
                var total=PText(PlanPace(summary),12,"Text");
                planProgress.Register(p,next=>{total.Text=PlanPace(next);total.ToolTip=total.Text;});
                total.ToolTip=total.Text;
                total.Margin=new Thickness(5,5,0,0);panel.Children.Add(total);
            }
            return card;
        }

        FrameworkElement EmptyPlans()
        {
            var stack=new StackPanel { HorizontalAlignment=HorizontalAlignment.Center, VerticalAlignment=VerticalAlignment.Center,Margin=new Thickness(0,60,0,30) };
            var title=PText(planSearch.Length>0?L("没有匹配的计划","No matches"):L("这里还没有计划","No plans here yet"),19,"Ink",true);
            title.HorizontalAlignment=HorizontalAlignment.Center; stack.Children.Add(title);
            var hint=PText(planSearch.Length>0?L("试试更短的关键词，或清除搜索。","Try a shorter keyword or clear the search."):
                L("点上方「快速添加」，每行写一项。还没想好，可以和 AI 一起排。","Use Quick add above, one task per line, or explore ideas in chat."));
            hint.TextWrapping=TextWrapping.Wrap;
            hint.TextAlignment=TextAlignment.Center;
            hint.Margin=new Thickness(0,10,0,18); stack.Children.Add(hint);
            if(planSearch.Length==0&&planFilter==PlanFilter.Period){
                var example=PText(L("例如   校对图注 25分钟　·　整理资料 2番茄","Try “Check captions 25m” or “Sort notes 2p”"),12,"Primary",true);
                example.TextAlignment=TextAlignment.Center;example.TextWrapping=TextWrapping.Wrap;stack.Children.Add(example);
            }
            return stack;
        }

        UIElement PlanLine(OutlineRow row)
        {
            var summary=row.Summary;
            var p=summary.Plan;
            var line=new DockPanel { Margin=new Thickness(1+Math.Min(4,row.Level)*15,11,0,11) };
            var frame=new Border{ Child=line, BorderThickness=new Thickness(0,1,0,0), BorderBrush=UiTheme.Get("Line") };
            if(row.Children>0)
                PDock(line,PButton(foldedPlans.Contains(p.Id)?"▸":"▾",delegate {ToggleFold(p.Id);},"PlanFold"),Dock.Left);
            var check=PButton(p.Done?"✓":p.Milestone?"◇":"○",delegate {ToggleComplete(p);},"PlanCheck");
            check.Tag=p.Id; check.FontSize=p.Done?16:21; check.Padding=new Thickness(5,1,6,1);
            check.ToolTip=p.Done?L("重新打开","Reopen"):L("标为完成","Mark done");
            PDock(line,check,Dock.Left);
            var actions=PRow(); PDock(line,actions,Dock.Right);
            actions.MinWidth=114;
            actions.HorizontalAlignment=HorizontalAlignment.Right;
            if(p.Done || p.Milestone)actions.Children.Add(PText(p.Done?L("已完成  ","Done  "):L("里程碑  ","Milestone  "),12,"Muted"));
            if(!p.Done && !p.Milestone)
            {
                var start=PButton(StartPlanLabel(summary),delegate { LaunchPlan(p,false); },"PlanStart",
                    p.Priority?"PrimaryButton":"SoftButton");
                start.Tag=p.Id; start.ToolTip=p.Title+" · "+p.SessionMinutes+L(" 分钟"," min");
                actions.Children.Add(start);
            }
            if(!p.Done && (p.Overdue(DateTime.Today)||p.Begin==null))
                actions.Children.Add(PButton(L("今天","Today"),delegate {MoveTo(p,DateTime.Today);},"PlanMoveToday"));
            var edit=PButton(L("编辑","Edit"),delegate {EditScheduled(p);},"PlanEdit");
            edit.Tag=p.Id; actions.Children.Add(edit);
            var body=new StackPanel();
            var title=PText((p.Priority?"★  ":"")+(p.Milestone?"◆  ":"")+p.Title,15,p.Done?"Muted":"Ink",true);
            if(p.Done)title.TextDecorations=TextDecorations.Strikethrough;
            body.Children.Add(title);
            var parent=settings.Planner.Find(p.Parent);
            var dependency=settings.Planner.Find(p.Requires);
            string meta = PlanDates(p) + "   ·   " + (String.IsNullOrEmpty(p.ProjectId)?L("未归类","Unassigned"):ProjectDisplayName(p.ProjectId));
            if(p.Moves>0)meta+="   ·   "+L("已调整","Moved");
            if(p.Overdue(DateTime.Today))meta=L("逾期  ","Overdue  ")+meta;
            if(parent!=null && row.Level==0)meta+="   /   "+parent.Title;
            if(dependency!=null && !dependency.Done)meta+="   ·   "+L("等待 ","Needs ")+dependency.Title;
            var desc=PText(meta,11.8,p.Overdue(DateTime.Today)?"Alert":"Muted");
            desc.Margin=new Thickness(0,4,0,0);body.Children.Add(desc);
            var open=PButton("",delegate {PlanDetails(p);},"OpenPlan");
            open.Tag=p.Id; open.Content=body; open.Padding=new Thickness(7,3,7,3);
            open.ToolTip=p.Title+"\n"+meta;
            System.Windows.Automation.AutomationProperties.SetName(open,p.Title);
            var panel=new Grid();
            panel.ColumnDefinitions.Add(new ColumnDefinition());
            panel.ColumnDefinitions.Add(new ColumnDefinition { Width=new GridLength(143) });
            // 让长标题在可用宽度内截断，按钮整体可点击。
            var tpl=new ControlTemplate(typeof(Button));
            var surface=new FrameworkElementFactory(typeof(Border));
            surface.SetValue(Border.CornerRadiusProperty,new CornerRadius(8));
            surface.SetValue(Border.PaddingProperty,new Thickness(6,4,6,4));
            surface.SetValue(Border.BackgroundProperty,Brushes.Transparent);
            surface.AppendChild(new FrameworkElementFactory(typeof(ContentPresenter)));
            tpl.VisualTree=surface;
            var hover=new Trigger { Property=UIElement.IsMouseOverProperty, Value=true };
            hover.Setters.Add(new Setter(Control.BackgroundProperty,UiTheme.Get("Field")));
            tpl.Triggers.Add(hover);
            surface.SetValue(Border.BackgroundProperty,new TemplateBindingExtension(Control.BackgroundProperty));
            open.Template=tpl;
            panel.Children.Add(open);
            var detail=new StackPanel { VerticalAlignment=VerticalAlignment.Center, Margin=new Thickness(8,0,4,0) };
            string progress=summary.Rounds.Count+L(" 轮"," runs");
            if(summary.Steps.Count>0)progress+="  ·  "+summary.Steps.Count(s=>s.Done)+"/"+summary.Steps.Count+L(" 项","");
            if (p.Milestone) progress=L("里程碑","Milestone");
            detail.Children.Add(PText(progress,12,"Text"));
            var hours=PText(p.Milestone?(p.Done?L("已达成","Reached"):L("待达成","Upcoming")):
                Spent(summary.Ticks)+(p.Estimate.HasValue?" / "+PlanTime(p.Estimate.Value):""),11.8);
            if(!p.Milestone)planProgress.Register(p,next=>hours.Text=Spent(next.Ticks)+(p.Estimate.HasValue?" / "+PlanTime(p.Estimate.Value):""));
            hours.ToolTip=L("实际累计 / 整项预计","Total logged / estimated");
            hours.Margin=new Thickness(0,4,0,0);
            detail.Children.Add(hours);
            Grid.SetColumn(detail,1); panel.Children.Add(detail);line.Children.Add(panel);
            return frame;
        }
    }
}
