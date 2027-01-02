// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using Forestime;

static partial class JournalOffscreenTests
{
    static void PlanReconciliationWindows(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        initial.Notebook.Enabled = true;
        var engine = new TimerEngine(null, initial.Notebook);
        DateTime now = DateTime.Today.AddHours(8).ToUniversalTime();
        foreach (int hour in new[] { 0, 1, 2 })
        {
            initial.Notebook.DraftPlan = hour == 2 ? "核查不同小节" : "核对图例\n修订图注";
            engine.StartCountdown(1500000, "", now.AddHours(hour), hour == 2 ? "阅读附录" : "修订附图");
            engine.Reset(now.AddHours(hour).AddMinutes(20));
            var entry = initial.Notebook.Latest;
            entry.Reviewed = true;
            if (hour < 2) entry.Items[0].Done = true;
            if (hour == 1) entry.Result = "图例已核对，图注待翻阅原稿";
        }
        WithController(app, Path.Combine(output, "weekly-plan-check"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Page(main, "NotesNav");
            Check(E<TextBlock>(main, "WeekPlanReview").Text.Contains("2 / 5") && E<TextBlock>(main, "WeekPlanReview").Text.Contains("待确认 3 项"),
                "weekly header labels unmarked items separately from reviewed rounds");
            Click(E<Button>(main, "OpenPlanCheck"));
            var pane = shown.Last();
            var preview = In<TextBlock>(pane).Single(b => b.Name == "PlanMergePreview");
            Check(preview.Text.Contains("1 / 3") && store.Load().Notebook.Entries.Select(e => e.RoundKey).Distinct().Count() == 3,
                "link preview has no side effects and deduplicates counted checks");
            var candidate = In<CheckBox>(pane).Single();
            candidate.IsChecked = false;
            Check(preview.Visibility == Visibility.Collapsed && !ActionButton(pane, "关联所选轮次").IsEnabled,
                "excluding suggestion hides preview and prevents applying");
            candidate.IsChecked = true;
            Render(pane, Path.Combine(output, "计划关联预览.png"));
            Click(ActionButton(pane, "关联所选轮次（1 组）"));
            var linked = store.Load();
            Check(linked.Notebook.Entries.Take(2).Select(e => e.RoundKey).Distinct().Count() == 1 &&
                linked.Notebook.Entries.Take(2).All(e => e.DoneCount == 1 && !e.Items[1].Done) &&
                E<TextBlock>(main, "WeekPlanReview").Text.Contains("1 / 3"),
                "confirmed merge saves only the association and updates the weekly header");
            Click(ActionButton(pane, "查看待确认事项"));
            var pending = In<CheckBox>(pane).ToList();
            Check(pending.Count == 2 && pending.All(b => b.IsChecked != true), "only unique unresolved items are put up for confirmation");
            var target = pending.Single(b => System.Windows.Automation.AutomationProperties.GetName(b) == "修订图注");
            var fold = In<Expander>(pane).Last();
            fold.IsExpanded = true;
            Layout(pane);
            Check(In<TextBlock>(pane).Any(b => b.Text.Contains("图注待翻阅原稿")), "related notes are available as completion evidence");
            target.IsChecked = true;
            Render(pane, Path.Combine(output, "计划待确认.png"));
            Click(ActionButton(pane, "补勾所选事项（1 项）"));
            var saved = store.Load();
            Check(!saved.Notebook.Entries[0].Items[1].Done && saved.Notebook.Entries[1].Items[1].Done &&
                !saved.Notebook.Entries[2].Items[0].Done && E<TextBlock>(main, "WeekPlanReview").Text.Contains("2 / 3"),
                "manual reconciliation records a real check on the latest matching round and refreshes counts");
        });
    }

    static void GroupedRecordListWindows(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        initial.Notebook.Enabled = true;
        var timer = new TimerEngine(null, initial.Notebook);
        DateTime today = DateTime.Today;
        DateTime[] times = { today.AddDays(-10).AddHours(9), today.AddDays(-8).AddHours(10), today.AddDays(-1).AddHours(11) };
        foreach (DateTime time in times)
        {
            DateTime start = time.ToUniversalTime();
            initial.Notebook.DraftPlan = "核对样本";
            timer.StartCountdown(1500000, "喝口水", start, "整理实验结果");
            timer.Tick(start.AddMinutes(25));
        }
        initial.Notebook.Entries[0].Result = "备注含唯一关键词";
        string key = initial.Notebook.Entries[0].Id;
        initial.Notebook.Entries[2].RoundGroupId = key;
        timer.StartCountdown(1500000, "喝口水", DateTime.UtcNow, "整理实验结果");
        initial.Notebook.Active.RoundGroupId = key;
        initial.Timer = timer.Snapshot();
        SavedState reopened = null;
        WithController(app, Path.Combine(output, "grouped-record-list"), initial, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            Page(main, "NotesNav"); Layout(main);
            var list = E<ListBox>(main, "NoteList");
            var collapse = E<CheckBox>(main, "CollapseNoteRounds");
            var count = E<TextBlock>(main, "NoteCount");
            var search = E<TextBox>(main, "NoteSearch");
            var notebook = Field<SavedState>(d, "settings").Notebook;
            var active = notebook.Active;
            Check(collapse.IsChecked == false && list.Items.Count == 4 && count.Text == "4 次", "older profiles keep the existing round list by default");
            CheckBoxClick(collapse, true); Layout(main);
            Check(list.Items.Count == 2 && list.Items[0] == active && list.Items[1] == notebook.Entries[1] &&
                count.Text == "2 项 · 4 轮", "associated rounds collapse while identical titles from independent work remain accessible");
            Check(Visuals<TextBlock>(list).Count(t => t.Text == "3 轮") == 1 && active.ListRoundsLabel == "3 轮",
                "the group row shows its matching round count");
            Render(main, Path.Combine(output, "合并关联轮次.png"));
            main.Width = main.MinWidth; main.Height = main.MinHeight;
            Render(main, Path.Combine(output, "合并关联轮次-最小窗口.png"));
            var related = E<Button>(main, "RelatedRounds");
            Check(related.Visibility == Visibility.Visible && E<Button>(main, "ContinueNote").Visibility == Visibility.Collapsed,
                "an active group has access to older rounds");
            Click(related);
            Layout(main);
            var picker = E<ListBox>(main, "RoundTimeline");
            Check(picker.Items.Count == 3 && E<Border>(main, "RoundHistory").Visibility == Visibility.Visible, "inline timeline lists associated members only");
            Render(main, Path.Combine(output, "任务时间轴.png"));
            var old = notebook.Entries[0];
            picker.SelectedIndex = 0;
            Check(list.SelectedItem == active && E<ContentControl>(main, "NoteChecklist").Content == old,
                "the group stays condensed when opening an exact historical detail");
            E<TextBox>(main, "NoteResult").Text = "补上唯一关键词";
            Click(E<Button>(main, "SaveTaskNote"));
            var saved = store.Load();
            Check(saved.Notebook.Entries[0].Result == "补上唯一关键词" && String.IsNullOrEmpty(saved.Notebook.Active.Result),
                "saving historical details changes the chosen round only");
            search.Text = "唯一关键词";
            Check(list.Items.Count == 1 && list.SelectedItem == old && count.Text == "1 项 · 1 轮" && old.ListRoundsLabel == null,
                "search matches old notes and counts only passing rounds");
            search.Clear(); E<RadioButton>(main, "FilterToday").IsChecked = true;
            Check(list.Items.Count == 1 && list.SelectedItem == active && count.Text == "1 项 · 1 轮", "day filtering applies before grouping");
            E<RadioButton>(main, "FilterPending").IsChecked = true;
            Check(list.Items.Count == 2 && list.Items[0] == notebook.Entries[2] && count.Text == "2 项 · 3 轮",
                "pending filter represents the latest matching round inside each group");
            E<RadioButton>(main, "FilterAll").IsChecked = true;
            Click(E<Button>(main, "ExportTaskNotes"));
            var exported = Directory.GetFiles(Path.Combine(store.DirectoryPath, "exports"), "*.jsonl").Single();
            Check(File.ReadAllLines(exported).Length == 4, "the grouped list exports every original round");
            CheckBoxClick(collapse, false);
            Check(list.Items.Count == 4 && active.ListRoundsLabel == null && !store.Load().CollapseNoteRounds, "turning grouping off restores all rows");
            CheckBoxClick(collapse, true);
            reopened = store.Load();
        });
        WithController(app, Path.Combine(output, "grouped-record-list-restart"), reopened, delegate(DesktopController d, Window main, StateStore store)
        {
            Page(main, "NotesNav");
            Check(E<CheckBox>(main, "CollapseNoteRounds").IsChecked == true && E<ListBox>(main, "NoteList").Items.Count == 2 &&
                store.Load().Notebook.Entries.Count == 4, "grouping preference survives restart with the full notebook intact");
        });
    }

    static void EarlierChecksWindows(Application app, string output)
    {
        const string plan = "校对图注\n核对实验图\n核对实验图\n写结果段落";
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        initial.Notebook.Enabled = true;
        var timer = new TimerEngine(null, initial.Notebook);
        DateTime start = DateTime.UtcNow.AddMinutes(-73);
        for (int i = 0; i < 3; i++)
        {
            DateTime roundStart = start.AddMinutes(i * 35);
            initial.Notebook.DraftPlan = plan;
            timer.StartCountdown(1500000, "喝口水", roundStart, "复查花园图文");
            initial.Notebook.Latest.RoundGroupId = initial.Notebook.Entries[0].Id;
            if (i < 2) timer.Tick(roundStart.AddMinutes(25));
        }
        initial.Notebook.Entries[1].Items[0].Done = true;
        initial.Notebook.Entries[1].Items[1].Done = true;
        initial.Timer = timer.Snapshot();
        WithController(app, Path.Combine(output, "earlier-checked-items"), initial, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            var notebook = Field<SavedState>(d, "settings").Notebook;
            var previous = notebook.Entries[1];
            var current = notebook.Active;
            Page(main, "NotesNav"); Layout(main);
            var checklist = E<ContentControl>(main, "NoteChecklist");
            var pending = Visuals<ListBox>(checklist).Single(b => b.Name == "PlanChecks");
            var earlier = Visuals<Expander>(checklist).Single(e => e.Name == "EarlierPlanChecks");
            Check(pending.Items.Cast<PlanItem>().SequenceEqual(current.Items.Skip(2)) &&
                current.ProgressLabel.Contains("0 / 2") && Equals(earlier.Header, "前轮已勾选 · 2 项") && !earlier.IsExpanded,
                "an in-progress legacy copy shows only outstanding items and distinguishes duplicate labels by identity");
            Render(main, Path.Combine(output, "前轮已勾选.png"));
            earlier.IsExpanded = true; Layout(main);
            var evidence = Visuals<ListBox>(earlier).Single(b => b.Name == "EarlierPlanList");
            Check(evidence.Items.Cast<PlanItem>().SequenceEqual(current.Items.Take(2)) &&
                evidence.Items.Cast<PlanItem>().All(i => i.Display.Contains("第 2 轮已勾选")), "earlier checks can be read in a separate fold");
            earlier.IsExpanded = false;
            previous.Items[0].Done = false;
            Check(pending.Items.Count == 3 && current.ReviewItems.Contains(current.Items[0]), "undoing an earlier check restores the corresponding item immediately");
            previous.Items[0].Done = true;
            previous.Items[2].Done = previous.Items[3].Done = true;
            Check(pending.Visibility == Visibility.Collapsed && current.ProgressLabel == "本轮无需重复勾选",
                "a legacy plan already checked in full shows only earlier evidence");
            previous.Items[2].Done = previous.Items[3].Done = false;
            var notes = E<ListBox>(main, "NoteList"); notes.SelectedItem = notebook.Entries[0]; Layout(main);
            Check(Visuals<ListBox>(checklist).Single(b => b.Name == "PlanChecks").Items.Count == 4 &&
                notebook.Entries[0].Items[0].Display.Contains("第 2 轮已勾选"), "a later completion only annotates historical earlier rounds");
            Page(main, "TimerNav"); Click(E<Button>(main, "FinishCountdown"));
            var popup = shown.Last(); Layout(popup);
            var finish = In<ContentControl>(popup).Single(c => c.Name == "FinishChecklist");
            Check(Visuals<ListBox>(finish).Single(b => b.Name == "PlanChecks").Items.Count == 2,
                "completion popup uses the same filtered checklist");
            Click(ActionButton(popup, "休息 5 分钟"));
            var saved = store.Load();
            Check(saved.Notebook.Entries[2].Plan == plan && saved.Notebook.Entries[1].DoneCount == 2 && saved.Notebook.Entries[2].DoneCount == 0,
                "filtering preserves the saved plan and original checkmarks");
            Check(saved.NextWork.Plan == "核对实验图" + Environment.NewLine + "写结果段落", "next round carries only the remaining items");
            Click(E<Button>(main, "StartPreparedWork"));
            notebook.Active.Items[0].Done = true; Page(main, "NotesNav");
            Check(E<TextBlock>(main, "GroupProgressText").Text.Contains("3 / 4"),
                "the remaining duplicate keeps its own identity after the next round starts");
        });
    }

    static void PracticeWindows(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        initial.Notebook.Enabled = true;
        WithController(app, Path.Combine(output, "practice"), initial, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            E<TextBox>(main, "TaskNameBox").Text = "修订花园图表";
            E<TextBox>(main, "TimerPlanBox").Text = "核对误差线\n修改横坐标\n附录作图";
            Click(E<Button>(main, "BudgetBeforeWork")); Window budget = shown.Last();
            Input(budget, "预计需要多久").Text = "2番茄"; Click(ActionButton(budget, "保存"));
            Click(E<Button>(main, "StartButton"));
            Page(main, "NotesNav"); var one = Field<SavedState>(d, "settings").Notebook.Latest;
            Check(one.TaskEstimateMinutes == 50m && one.PlannedMs == 1500000, "pre-work budget accepts tomatoes without changing timer length");
            Click(E<Button>(main, "ManageTaskPlan")); Window manager = shown.Last();
            Click(In<Button>(manager).Last(b => Equals(b.Content,"调整"))); Window edit = shown.Last();
            In<CheckBox>(edit).Single().IsChecked = true;
            Click(ActionButton(edit, "保存事项"));
            Check(!one.Items[2].Included && one.Plan.Contains("附录作图"), "cancel a specific item from active task without losing original");
            Click(In<Button>(manager).Where(b => Equals(b.Content,"调整")).ElementAt(1)); edit = shown.Last();
            Input(edit, "事项名称").Text = "重写坐标标题";
            Input(edit, "预计用时（分钟或番茄，选填）").Text = "0.5番茄";
            Input(edit, "本轮实际用时（自填，选填）").Text = "6";
            Click(ActionButton(edit, "保存事项"));
            Check(one.Items[1].Text == "重写坐标标题" && store.Load().Notebook.Latest.Items[1].Original == "修改横坐标", "item rename and true baseline persist");
            one.Items[0].Done = true;
            Click(ActionButton(manager, "关闭")); Page(main, "TimerNav");
            Click(E<Button>(main,"FinishCountdown")); one.Reviewed = true;
            Click(ActionButton(shown.Last(), "休息 5 分钟"));
            Check(E<TextBox>(main,"NextWorkPlan").Text == "重写坐标标题",
                "default inheritance picks up renamed outstanding items and skips earlier checks and cancellations");
            Click(E<Button>(main,"StartPreparedWork"));
            var two = Field<SavedState>(d,"settings").Notebook.Latest;
            Check(two.RoundKey == one.RoundKey && two.Id != one.Id && two.DoneCount == 0, "same inherited job links separate rounds");
            two.Items.Single().Done = true; Page(main,"NotesNav");
            Check(E<TextBlock>(main,"GroupProgressText").Text.Contains("2 / 2") && E<TextBlock>(main,"GroupProgressText").Text.Contains("50 分钟"), "earlier and later checks are counted once across rounds");
            Check(one.Items[1].Display.Contains("第 2 轮已勾选"), "earlier checklist identifies the later round where work was checked");
            Click(E<Button>(main,"ManageTaskPlan")); Render(shown.Last(), Path.Combine(output,"任务进度.png"));
            Click(ActionButton(shown.Last(),"关闭"));
            Page(main,"TimerNav"); Click(E<Button>(main,"FinishCountdown")); Click(ActionButton(shown.Last(),"休息 5 分钟"));
            Check(E<TextBox>(main,"NextWorkPlan").Text == "", "a fully checked task does not prefill another copy of its plan");
            E<TextBox>(main,"NextWorkName").Text = "明日组会"; Click(E<Button>(main,"StartPreparedWork"));
            Check(store.Load().Notebook.Latest.RoundKey != one.RoundKey, "giving inherited material a new task name starts an independent group");

            Call(d,"OpenIdeaInbox"); TextBox draft = E<TextBox>(main,"InboxDraft");
            var writer = typeof(DesktopController).GetField("WriteIdeaClipboard",BindingFlags.Instance|BindingFlags.NonPublic);
            string clipboard = null; writer.SetValue(d,new Action<string>(text => clipboard=text));
            draft.Text = "先看数据，再核对图。"; draft.Select(2,2); ApplicationCommands.Cut.Execute(null,draft);
            Check(clipboard == "数据" && draft.Text == "先看，再核对图。", "Ctrl+X command transfers selection through test clipboard and updates draft");
            var surface = new System.Windows.Interop.HwndSourceParameters("Forestime hidden editing test") { WindowStyle = Int32.MinValue };
            surface.SetPosition(-30000, -30000); surface.SetSize(320, 70);
            using (var hidden = new System.Windows.Interop.HwndSource(surface))
            {
                var hosted = new TextBox(); hidden.RootVisual = hosted;
                hosted.Measure(new Size(320,70)); hosted.Arrange(new Rect(0,0,320,70)); hosted.UpdateLayout();
                Call(d, "EnableIdeaEditing", hosted);
                hosted.Text = "先看数据，再核对图。"; hosted.Select(2,2);
                ApplicationCommands.Cut.Execute(null, hosted);
                Check(hosted.CanUndo && hosted.Undo() && hosted.Text.Contains("数据"), "cut participates in WPF native undo history on a hidden window");
            }
            draft.Text = "先看数据，再核对图。";
            draft.Select(2,2); writer.SetValue(d,new Action<string>(text => { throw new UnauthorizedAccessException(); }));
            ApplicationCommands.Cut.Execute(null,draft); Check(draft.Text.Contains("数据"), "unavailable clipboard preserves original selection");
            writer.SetValue(d,new Action<string>(text => clipboard=text));
            Click(E<Button>(main,"InboxSave")); Layout(main); Click(In<Button>(main).First(b=>b.Name=="EditIdea")); edit=shown.Last();
            var idea=Input(edit,"想法"); idea.SelectAll(); ApplicationCommands.Cut.Execute(null,idea);
            Check(clipboard.Contains("数据") && idea.Text=="" && store.Load().Ideas.Entries.Count==1, "cutting entire saved idea preserves original until confirmed");
            Click(ActionButton(edit,"移除空白记录")); Click(ActionButton(edit,"确认移除这条随手记"));
            Check(store.Load().Ideas.Entries.Count==0, "confirmed move of an entire idea removes only that card");
            var motto = MottoWindow(d); Click(E<Button>(motto,"YangmingGroup"));
            Render(motto, Path.Combine(output, "阳明选读.png"));
            Click(E<Button>(motto,"SaveMottos"));
            Call(d,"EnsureMiniWidget"); Window mini=Field<Window>(d,"mini"); Call(d,"SetMiniHover",true); Call(d,"RenderMini",DateTime.UtcNow);
            string caption = E<TextBlock>(mini,"MiniCaption").Text; Click(E<Button>(mini,"HoldReading"));
            Click(E<Button>(mini,"BackReading")); Check(E<TextBlock>(mini,"MiniCaption").Text.Contains("有过即改"), "left arrow wraps first page to last");
            Click(E<Button>(mini,"TurnReading")); Check(E<TextBlock>(mini,"MiniCaption").Text==caption && caption.Contains("只是未知"), "opposite arrows are reversible while held");
            for (int i = 0; i < 13; i++)
            {
                Call(d, "SetMiniHover", false); Layout(mini);
                CheckReadingFits(E<TextBlock>(mini, "MiniCaption"));
                Call(d, "SetMiniHover", true); Layout(mini);
                CheckReadingFits(E<TextBlock>(mini, "MiniCaption"));
                string tip = ((TextBlock)E<Border>(mini, "WidgetSurface").ToolTip).Text;
                Check(tip.Contains(i == 6 ? "年谱，龙场悟道" : "《传习录》卷"), "each page shows its own source without taking a caption line");
                Click(E<Button>(mini, "TurnReading"));
            }
            Click(E<Button>(main,"OpenGuide")); Window guide=shown.Last();
            var section = In<ComboBox>(guide).Single();
            Check(section.Items.Count==16 && section.Items[0].ToString()=="三步开始、远眺和社区异境", "sixteen embedded topics start with the offline introduction");
            Check(In<Button>(guide).Any(b=>b.Name=="QuickStartGuide") && In<Button>(guide).Any(b=>b.Name=="GuideFinder"),"direct onboarding and settings access");
            Click(ActionButton(guide,"下一节")); Check(section.SelectedItem.ToString()=="从第一个番茄开始","previous first topic follows quick start");
            foreach(var topic in new[]{"AI 计划助手与收工复盘","走进未来林地"})
                Check(section.Items.OfType<string>().Contains(topic),"v1.50 guide includes "+topic);
            foreach(var topic in new[]{"我的计划 · 从年度目标到今天","甘特图、导出和手机修改"})
                Check(section.Items.OfType<string>().Contains(topic),"v1.48 guide includes "+topic);
            foreach(var topic in new[]{"每日回顾与树牌标签","林间问道与叶笺","小米对谈与离线提醒"})
                Check(section.Items.OfType<string>().Contains(topic),"v1.41 guide includes "+topic);
            Click(ActionButton(guide,"下一节")); Check(In<TextBlock>(guide).Any(t=>t.Text.Contains("2番茄")), "offline tutorial shows a worked cross-round example");
        });

        var related = new SavedState { SoundEnabled=false, HideDiaryPrompt=true };
        related.Notebook.Enabled = true;
        related.Notebook.DraftPlan = "复查数值";
        var timer = new TimerEngine(null, related.Notebook);
        DateTime when = DateTime.UtcNow.AddDays(-1);
        timer.StartCountdown(1500000, "", when, "旧版实验"); timer.Reset(when.AddMinutes(10));
        related.Notebook.DraftPlan = "复查数值";
        timer.StartCountdown(1500000, "", when.AddHours(1), "旧版实验"); timer.Reset(when.AddHours(1).AddMinutes(15));
        related.Notebook.Latest.Items[0].Done=true;
        WithController(app,Path.Combine(output,"link-legacy"),related,delegate(DesktopController d,Window main,StateStore store){
            var windows = new List<Window>(); QuietPresenter(d,windows);
            Page(main,"NotesNav"); Click(E<Button>(main,"ManageTaskPlan")); var manager=windows.Last();
            Check(store.Load().Notebook.Entries.Select(e=>e.RoundKey).Distinct().Count()==2,"existing same titles start separately");
            In<Expander>(manager).Single(x => Equals(x.Header, "关联同名轮次")).IsExpanded=true; Layout(manager); Click(ActionButton(manager,"将所选轮次并入本任务"));
            Check(store.Load().Notebook.Entries.Select(e=>e.RoundKey).Distinct().Count()==1 && E<TextBlock>(main,"GroupProgressText").Text.Contains("1 / 1"),"manual merge links only chosen legacy groups and reconciles deferred completion");
            In<Expander>(manager).Single(x => Equals(x.Header, "关联同名轮次")).IsExpanded=true; Layout(manager); Click(ActionButton(manager,"将本轮单独记录"));
            Check(store.Load().Notebook.Entries.Select(e=>e.RoundKey).Distinct().Count()==2,"a manually joined round can be detached");
        });

        var grove = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        string before = DiaryKey(DateTime.Today.AddDays(-1)), day = DiaryKey(DateTime.Today);
        grove.Work.Days[before] = new[] { TimeSpan.FromMinutes(75).Ticks,TimeSpan.FromMinutes(75).Ticks,TimeSpan.FromMinutes(75).Ticks,TimeSpan.FromMinutes(75).Ticks };
        for(int i=0;i<12;i++) grove.Work.Trees.Add(new PlantedTree{Day=before,Species=i%4,Category=i%4});
        grove.Work.Days[day] = new[] { 0L, 0L, WorkStatistics.TreeTicks, 0L };
        grove.Work.Trees.Add(new PlantedTree { Day=day, Species=2, Category=2 });
        WithController(app,Path.Combine(output,"field-guide"),grove,delegate(DesktopController d,Window main,StateStore store){
            Page(main,"ForestNav"); var page=Journal(main); Click(E<Button>(page,"RaisedGrove")); Click(E<Button>(page,"AlbumButton"));
            Check(E<TextBlock>(page,"CollectionCount").Text.Contains("4 / 4") && E<Image>(page,"VisitSquirrel").Visibility==Visibility.Visible &&
                E<StackPanel>(page,"VisitorAlbum").Children.Count==3 && store.Load().Work.Trees.Count==13, "milestones and collection use real tree inventory");
            Render(main,Path.Combine(output,"林地图鉴.png"));
            Click(E<Button>(page,"TodayGrove"));
            Check(E<TextBlock>(page,"WeekPanelTitle").Text == "今日图鉴" && E<TextBlock>(page,"CollectionCount").Text.Contains("1 / 4") &&
                E<Image>(page,"VisitButterfly").Visibility==Visibility.Visible && E<Image>(page,"VisitBird").Visibility==Visibility.Collapsed &&
                E<Image>(page,"VisitSquirrel").Visibility==Visibility.Collapsed, "one tree today only brings today's butterfly");
            Render(main,Path.Combine(output,"今日林地图鉴.png"));
            main.Width=main.MinWidth; main.Height=main.MinHeight; Render(main,Path.Combine(output,"林地图鉴-小窗.png"));
            Click(E<Button>(page,"AlbumButton")); Check(E<Grid>(page,"WeekPanel").Visibility==Visibility.Visible,"weekly view is recoverable");
        });
    }

    static void DiaryReportWindows(Application app, string output)
    {
        var initial=new SavedState { SoundEnabled=false, HideDiaryPrompt=true, DiaryForAi=true };
        string yesterday=DiaryKey(DateTime.Today.AddDays(-1));
        initial.Work.Days[yesterday]=new long[]{TimeSpan.FromMinutes(35).Ticks,0,0,0};
        WithController(app,Path.Combine(output,"diary-generation"),initial,delegate(DesktopController d,Window main,StateStore store){
            var flags=BindingFlags.Instance|BindingFlags.NonPublic;
            var handler=new DigestReplies { Pending=new TaskCompletionSource<HttpResponseMessage>() };
            var client=typeof(DesktopController).GetField("digestClient",flags);
            client.SetValue(d,Activator.CreateInstance(client.FieldType,flags,null,new object[]{handler},null));
            var popup=(Window)Call(d,"EnsureDigestWindow",DateTime.Today.AddDays(-1));
            E<PasswordBox>(popup,"ApiKey").Password="qa-only"; Click(E<Button>(popup,"StoreKey"));
            E<CheckBox>(popup,"AutoDigest").IsChecked=true; E<ComboBox>(popup,"DailyTriggerBox").SelectedIndex=1;
            Click(E<Button>(popup,"SaveDigestSettings"));
            Page(main,"DiaryNav"); var input=Field<TextBox[]>(d,"libraryFields");
            input[0].Text="昨天发现误差来源"; input[2].Text="今天另有安排";
            Call(d,"CheckDigestSchedule",DateTime.UtcNow.AddMinutes(1));
            Check(handler.Count==0, "typing a draft does not start a network call");
            Click(E<Button>(main,"DiarySave")); PumpDigest(()=>handler.Count==1);
            Check(handler.Body.Contains("昨天发现误差来源") && !handler.Body.Contains("今天另有安排") && handler.Body.Contains(yesterday), "next morning's save triggers exactly the matching day and private fields");
            handler.Advice("回看昨日误差");
            PumpDigest(()=>E<Button>(popup,"GenerateDigest").IsEnabled);
            Check(store.Load().Digests.Reports[yesterday].AfterDiary && store.Load().Digests.Reports[yesterday].UsesDiary,"saved report records date trigger and diary privacy");
            Click(E<Button>(main,"DiaryEdit")); input[1].Text="补写一项"; Click(E<Button>(main,"DiarySave"));
            Call(d,"CheckDigestSchedule",DateTime.UtcNow.AddMinutes(2)); Check(handler.Count==1,"editing and rescheduling never duplicate a successful daily call");
        });
    }
}
