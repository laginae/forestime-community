// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Forestime;

static partial class JournalOffscreenTests
{
    static void QuietMiniWindow(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, MiniWidgetNatural = true,
            MiniCaptionChoice = (int)MiniCaptionMode.Motto };
        initial.Mottos.SutrasInstalled = true;
        initial.Mottos.Order = (int)MottoOrder.CurrentGroup;
        initial.Mottos.Seconds = 600;
        initial.Mottos.Groups[0].PairLines = true;
        initial.Mottos.Groups[0].ReplaceText("知善知恶是良知，\n为善去恶是格物。\n未有知而不行者，\n知而不行，只是未知。");
        WithController(app, Path.Combine(output, "quiet-mini"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            Call(owner, "EnsureMiniWidget");
            var mini = Field<Window>(owner, "mini"); mini.Left = 35; mini.Top = 41;
            var timer = Field<TimerEngine>(owner, "engine");
            DateTime start = DateTime.UtcNow;
            timer.StartCountdown(1500000, "喝口水", start);
            DateTime readingTime = timer.DeadlineUtc.AddSeconds(-481);
            Action paint = delegate { Call(owner, "RenderMini", readingTime); Layout(mini); };
            Action<bool> hover = delegate(bool over) { Call(owner, "SetMiniHover", over); Layout(mini); };
            var root = E<Grid>(mini, "MiniRoot");
            var paper = E<Border>(mini, "WidgetSurface");
            var outline = E<Border>(mini, "MiniOutline");
            var time = E<TextBlock>(mini, "MiniTime");
            var caption = E<TextBlock>(mini, "MiniCaption");
            var controls = E<StackPanel>(mini, "MiniControls");
            var pen = E<Button>(mini, "MiniQuickIdea");
            paint(); hover(false);
            Rect quiet = paper.Clip.Bounds;
            Point textAt = caption.TranslatePoint(new Point(), root), timeAt = time.TranslatePoint(new Point(), root);
            Check(time.Text == "08:01" && caption.Text.StartsWith("知善知恶是良知") && quiet.Width < root.Width - 50 && quiet.Height <= 70,
                "the resting face fits its short two-line playlist");
            Check(paper.Effect == null && outline.Opacity == 0 && controls.Visibility == Visibility.Collapsed &&
                pen.Visibility == Visibility.Collapsed && E<Grid>(mini, "MiniDial").Visibility == Visibility.Visible,
                "there is no shadow, outline or idle toolbar");
            Check(VisualTreeHelper.HitTest(root, new Point(quiet.Right + 8, quiet.Height / 2)) == null &&
                VisualTreeHelper.HitTest(root, new Point(8, 20)) != null, "the unpainted part of the mini has no hit surface");
            CheckReadingFits(caption);
            SaveMiniPreview(mini, hover, quiet, Path.Combine(output, "迷你窗静置与悬停.png"));
            hover(true);
            Check(paper.Clip == null && outline.Opacity == 1 && controls.Visibility == Visibility.Visible && pen.Visibility == Visibility.Visible &&
                E<StackPanel>(mini, "MiniReadingTools").Visibility == Visibility.Visible, "hover reveals playback, quick note and timer actions");
            Check(caption.TranslatePoint(new Point(), root) == textAt && time.TranslatePoint(new Point(), root) == timeAt &&
                mini.Left == 35 && mini.Top == 41 && mini.Height == quiet.Height, "hover preserves both text baselines and window position");
            Click(E<Button>(mini, "TurnReading")); hover(false);
            Check(caption.Text.Contains("只是未知") && paper.Clip.Bounds == quiet, "turning a page retains the same quiet footprint");
            Call(owner, "SetMiniKeyboardTools", true); hover(false);
            Check(root.Focusable && controls.Visibility == Visibility.Visible, "keyboard navigation can keep the actions visible without the pointer");
            Call(owner, "SetMiniKeyboardTools", false);
            Check(controls.Visibility == Visibility.Collapsed && timer.DeadlineUtc == start.AddMinutes(25), "leaving navigation tucks away controls and preserves the deadline");

            timer.StartCountdown(TimeSpan.FromHours(2).TotalMilliseconds, "休息", start, true);
            readingTime = start.AddSeconds(5); hover(true);
            foreach (double scale in new[] { 0.6, 0.7, 0.85, 1.0, 1.2 })
            {
                Call(owner, "ApplyMiniSize", scale); paint();
                double right = time.TranslatePoint(new Point(time.ActualWidth, 0), root).X;
                foreach (string name in new[] { "MiniQuickIdea", "BackReading", "HoldReading", "TurnReading", "MiniEditNext", "MiniToggle", "MiniNext", "MiniClose" })
                {
                    var button = E<Button>(mini, name);
                    double left = button.TranslatePoint(new Point(), root).X;
                    Check(button.Visibility == Visibility.Visible && button.ActualWidth >= 18 && left >= right - 0.5 && left + button.ActualWidth <= root.Width,
                        "hour timer, rest editor and reading actions fit at scale " + scale + ": " + name +
                        ", left=" + left + ", previous right=" + right + ", width=" + button.ActualWidth + ", frame=" + root.Width + ", visible=" + button.Visibility);
                    right = left + button.ActualWidth;
                }
                CheckReadingFits(caption);
            }
            Call(owner, "ApplyMiniSize", 1d); Call(owner, "ApplyMiniNatural", false); paint();
            Check(((SolidColorBrush)paper.Background).Color.A == 204 && time.Opacity == 1 &&
                ((SolidColorBrush)pen.Foreground).Color == ((SolidColorBrush)E<Button>(mini, "HoldReading").Foreground).Color,
                "dark surface and reading controls use the selected theme");
            hover(false); Render(mini, Path.Combine(output, "迷你窗深色.png"));
            Call(owner, "SetMiniCaption", (int)MiniCaptionMode.Alternating);
            Call(owner, "SetReadingStep", 0L); paint();
            Rect taskFace = paper.Clip.Bounds; string taskText = caption.Text;
            Call(owner, "SetReadingStep", 1L); paint();
            Check(caption.Text != taskText && paper.Clip.Bounds == taskFace, "alternating the task and reading keeps the same background");
            Call(owner, "ApplyMiniOpacity", 0.3); Call(owner, "ApplyMiniTextFollow", true); paint();
            Check(Math.Abs(time.Opacity - 0.3) < 0.001 && caption.Opacity == time.Opacity && time.Effect != null &&
                store.Load().MiniWidgetTextFollow, "low-opacity text remains explicitly user controlled");
            Call(owner, "SetMiniCaption", (int)MiniCaptionMode.Automatic);
            string longText = String.Concat(Enumerable.Repeat("起身走一走，给水杯加点水。", 9));
            timer.StartCountdown(900000, longText, start); readingTime = start; paint();
            Check(caption.Text == longText && caption.DesiredSize.Height > 4 * caption.LineHeight &&
                paper.Clip.Bounds.Height >= caption.DesiredSize.Height + time.ActualHeight, "long automatic reminders retain every line");
        });
    }

    static void SaveMiniPreview(Window mini, Action<bool> hover, Rect quiet, string file)
    {
        const int gap = 14;
        int width = (int)Math.Ceiling(quiet.Width + mini.Width + 3 * gap), height = (int)Math.Ceiling(mini.Height + 2 * gap);
        var sheet = new DrawingVisual();
        using (var draw = sheet.RenderOpen())
        {
            draw.DrawRectangle(Brushes.White, null, new Rect(0, 0, width, height));
            for (int i = 0; i < 2; i++)
            {
                hover(i == 1);
                var snapshot = new RenderTargetBitmap((int)mini.Width * 2, (int)mini.Height * 2, 192, 192, PixelFormats.Pbgra32);
                snapshot.Render((Visual)mini.Content);
                draw.DrawImage(snapshot, new Rect(i == 0 ? gap : quiet.Width + 2 * gap, gap, mini.Width, mini.Height));
            }
        }
        var bitmap = new RenderTargetBitmap(width * 2, height * 2, 192, 192, PixelFormats.Pbgra32);
        bitmap.Render(sheet);
        var png = new PngBitmapEncoder(); png.Frames.Add(BitmapFrame.Create(bitmap));
        using (var stream = File.Create(file)) png.Save(stream);
    }

    static void ReadingAndEditingWindows(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        initial.Notebook.Enabled = true;
        var oldTimer = new TimerEngine(null, initial.Notebook);
        long ms = DateTime.UtcNow.AddDays(-1).Ticks / TimeSpan.TicksPerMillisecond;
        DateTime start = new DateTime(ms * TimeSpan.TicksPerMillisecond, DateTimeKind.Utc);
        oldTimer.StartStopwatch(start, "第一项"); oldTimer.Reset(start.AddMinutes(10));
        oldTimer.StartStopwatch(start.AddMinutes(15), "第二项"); oldTimer.Reset(start.AddMinutes(30));
        initial.Work.Days[start.ToLocalTime().ToString("yyyy-MM-dd")] = new[] { TimeSpan.FromMinutes(25).Ticks, 0L, 0L, 0L };
        initial.Work.Trees.Add(new PlantedTree { Day = start.ToLocalTime().ToString("yyyy-MM-dd") });
        var created = new DateTimeOffset(start).ToLocalTime();
        initial.Ideas.Entries.Add(new QuickIdea { Id = "old-idea", Created = created, Text = "原来的想法", TaskName = "第一项" });
        WithController(app, Path.Combine(output, "reading-records"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Call(owner, "EnsureMiniWidget"); var mini = Field<Window>(owner,"mini");
            Call(owner,"RenderMini",DateTime.UtcNow); Layout(mini);
            var caption = E<TextBlock>(mini,"MiniCaption");
            Check(caption.Text == "说通及心通，如日处虚空。\n唯传见性法，出世破邪宗。" && !mini.IsVisible, "default widget shows two complete lines offscreen");
            CheckReadingFits(caption);
            Render(mini, Path.Combine(output, "reading-prajna.png"));
            Window editor = MottoWindow(owner);
            var groups = E<ListBox>(editor,"MottoGroups");
            Check(groups.Items.Count == 3 && ((MottoGroup)groups.SelectedItem).Name.Contains("般若品"), "existing group and both verse groups coexist");
            groups.SelectedIndex = 2;
            Check(E<CheckBox>(editor,"PairMottoLines").IsChecked == true && E<ComboBox>(editor,"FirstMotto").Items.Count == 5, "the alternate selects from five two-line pages");
            Click(E<Button>(editor,"SaveMottos"));
            Call(owner,"RenderMini",DateTime.UtcNow); Layout(mini);
            Check(caption.Text.StartsWith("心平何劳持戒，行直何用修禅。\n") && store.Load().Mottos.SelectedGroup == 2, "alternate persists after switching");
            CheckReadingFits(caption);
            Render(mini, Path.Combine(output, "reading-questions.png"));
            Page(main,"NotesNav");
            Click(E<Button>(main,"DeleteTaskNote"));
            Check(E<Border>(main,"DeleteNotePrompt").Visibility == Visibility.Visible && E<TextBlock>(main,"DeleteNoteMessage").Text.Contains("第二项"), "delete confirmation names the selected task");
            E<ListBox>(main,"NoteList").SelectedIndex = 1;
            Check(E<Border>(main,"DeleteNotePrompt").Visibility == Visibility.Collapsed, "changing the selection cancels deletion");
            Click(E<Button>(main,"DeleteTaskNote")); Click(E<Button>(main,"CancelDeleteNote"));
            Check(store.Load().Notebook.Entries.Count == 2, "cancel leaves both records");
            Click(E<Button>(main,"DeleteTaskNote")); Click(E<Button>(main,"ConfirmDeleteNote"));
            var saved = store.Load();
            Check(saved.Notebook.Entries.Count == 1 && saved.Notebook.Latest.Title == "第二项" && saved.Work.Trees.Count == 1 && saved.Work.Days.Values.Sum(v => v.Sum()) == TimeSpan.FromMinutes(25).Ticks, "deleting a selected record preserves other entries and credited work");
            Click(E<Button>(main,"ExportTaskNotes"));
            string noteExport = Directory.GetFiles(Path.Combine(store.DirectoryPath,"exports"),"森时工作记录-*.jsonl").Single();
            Check(!File.ReadAllText(noteExport).Contains("第一项") && File.ReadAllText(noteExport).Contains("第二项"), "subsequent export excludes the removed record");
            Page(main,"TimerNav"); Click(E<Button>(main,"StartButton")); Page(main,"NotesNav");
            E<ListBox>(main,"NoteList").SelectedIndex = 0;
            long due = store.Load().Timer.DeadlineTicks;
            Click(E<Button>(main,"DeleteTaskNote")); Click(E<Button>(main,"ConfirmDeleteNote"));
            saved = store.Load();
            Check(saved.Timer.State == (int)RunState.Running && saved.Timer.DeadlineTicks == due && saved.Notebook.Entries.Count == 1 && saved.Notebook.Active == null, "removing an active text record keeps its running timer intact");
            Click(E<Button>(main,"SwitchIdeaInbox"));
            E<TextBox>(main,"InboxDraft").Text = "独立草稿";
            Layout(main);
            Click(Visuals<Button>(E<ListBox>(main,"IdeaList")).Single(b => b.Name == "EditIdea"));
            Window idea = shown.Last(); TextBox input = Input(idea,"想法");
            Check(input.Text == "原来的想法" && !idea.IsVisible, "pending idea reopens in its own editor");
            input.Text = "  "; Check(!ActionButton(idea,"保存修改").IsEnabled, "blank edits cannot erase an idea");
            input.Text = "取消的改动"; Click(ActionButton(idea,"取消"));
            Check(store.Load().Ideas.Entries.Single().Text == "原来的想法", "cancel leaves saved text intact");
            Layout(main); Click(Visuals<Button>(E<ListBox>(main,"IdeaList")).Single(b => b.Name == "EditIdea"));
            idea = shown.Last(); Input(idea,"想法").Text = "修改后第一行\r\n第二行"; Click(ActionButton(idea,"保存修改"));
            saved = store.Load(); var result = saved.Ideas.Entries.Single();
            Check(result.Id == "old-idea" && result.Created == created && result.Edited.HasValue && result.TaskName == "第一项" && !result.IsHandled &&
                result.Text.Contains("第二行") && saved.Ideas.Draft == "独立草稿" && saved.Timer.DeadlineTicks == due, "editing preserves identity, creation, context, draft and timer");
            Layout(main); CheckBoxClick(Visuals<CheckBox>(E<ListBox>(main,"IdeaList")).First(),true);
            E<RadioButton>(main,"IdeasHandled").IsChecked = true; Layout(main);
            var handled = store.Load().Ideas.Entries.Single().Handled;
            Click(Visuals<Button>(E<ListBox>(main,"IdeaList")).Single(b => b.Name == "EditIdea"));
            idea = shown.Last(); Input(idea,"想法").Text = "已处理后的补充"; Click(ActionButton(idea,"保存修改"));
            Check(handled.HasValue && store.Load().Ideas.Entries.Single().Handled == handled && store.Load().Ideas.Entries.Single().Text == "已处理后的补充", "handled ideas can be edited without altering their completion timestamp");
            Click(E<Button>(main,"ExportTaskNotes"));
            string ideaExport = Directory.GetFiles(Path.Combine(store.DirectoryPath,"exports"),"森时随手记-*.jsonl").Single();
            Check(File.ReadAllText(ideaExport).Contains("已处理后的补充") && File.ReadAllText(ideaExport).Contains("最后编辑时间"), "idea export includes revised text and edit time");
        });
        WithController(app, Path.Combine(output, "editing-retry"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Page(main, "NotesNav"); Click(E<Button>(main, "DeleteTaskNote"));
            using (File.Open(Path.Combine(store.DirectoryPath, "state.json"), FileMode.Open, FileAccess.Read, FileShare.Read))
                Click(E<Button>(main, "ConfirmDeleteNote"));
            Check(store.Load().Notebook.Entries.Count == 2 && E<ListBox>(main,"NoteList").Items.Count == 2, "a failed deletion keeps the selected record in memory and on disk");
            Click(E<Button>(main, "SwitchIdeaInbox")); Layout(main);
            Click(Visuals<Button>(E<ListBox>(main,"IdeaList")).Single(b => b.Name == "EditIdea"));
            var pane = shown.Last(); var editor = Input(pane, "想法"); editor.Text = "保存失败后重试";
            using (File.Open(Path.Combine(store.DirectoryPath, "state.json"), FileMode.Open, FileAccess.Read, FileShare.Read))
                Click(ActionButton(pane,"保存修改"));
            Check(store.Load().Ideas.Entries.Single().Text == "原来的想法" && editor.Text == "保存失败后重试", "a failed edit retains both original text and the unsaved input");
            var live = Field<SavedState>(owner,"settings").Ideas.Entries.Single(); live.Text = "另一台设备保存的内容";
            Click(ActionButton(pane,"保存修改"));
            Check(live.Text == "另一台设备保存的内容" && ActionButton(pane,"保存我的修改") != null, "concurrent edits require an explicit choice before overwriting");
            Click(ActionButton(pane,"保存我的修改"));
            Check(store.Load().Ideas.Entries.Single().Text == "保存失败后重试", "retry saves the chosen version onto the same idea");
        }, true);
    }

    static void CheckReadingFits(TextBlock caption)
    {
        var face = new Typeface(caption.FontFamily,caption.FontStyle,caption.FontWeight,caption.FontStretch);
        var widths = caption.Text.Split('\n').Select(line => new FormattedText(line, CultureInfo.GetCultureInfo("zh-CN"),
            FlowDirection.LeftToRight, face, caption.FontSize, caption.Foreground, VisualTreeHelper.GetDpi(caption).PixelsPerDip).WidthIncludingTrailingWhitespace);
        var paper = (Border)caption.FindName("WidgetSurface");
        double width = caption.ActualWidth;
        if (paper.Clip != null) width = Math.Min(width, paper.Clip.Bounds.Width - paper.Padding.Left - paper.Padding.Right);
        Check(caption.Text.Split('\n').Length == 2 && widths.Max() <= width && caption.ActualHeight >= caption.LineHeight * 2,
            "two measured lines fit the actual mini layout without cropping");
    }

    static void TaskRenamingWindows(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, MiniCaptionChoice = (int)MiniCaptionMode.TaskName };
        initial.Mottos.SutrasInstalled = true;
        initial.Notebook.Enabled = true;
        var oldTimer = new TimerEngine(null, initial.Notebook);
        DateTime earlier = DateTime.UtcNow.AddDays(-1);
        oldTimer.StartStopwatch(earlier, "旧任务");
        oldTimer.Reset(earlier.AddMinutes(10));
        initial.DraftTaskName = "正在处理的任务";
        initial.Notebook.DraftPlan = "原始计划第一项\n原始计划第二项";
        SavedState resting = null;

        WithController(app, Path.Combine(output, "rename-tasks"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            Click(E<Button>(main, "StartButton"));
            SavedState started = store.Load();
            string activeId = started.Notebook.Active.Id;
            long deadline = started.Timer.DeadlineTicks;
            Page(main, "NotesNav");
            var list = E<ListBox>(main, "NoteList");
            var name = E<TextBox>(main, "NoteName");
            Check(name.Text == "正在处理的任务" && name.MaxLength == 120, "the selected task displays its editable name");
            list.SelectedIndex = 1;
            name.Text = "已更名的旧任务";
            Click(E<Button>(main, "SaveTaskNote"));
            SavedState historyEdit = store.Load();
            Check(historyEdit.Notebook.Entries[0].Title == "已更名的旧任务" && historyEdit.Timer.TaskName == "正在处理的任务" &&
                historyEdit.Timer.DeadlineTicks == deadline, "renaming an older record does not change the active timer");
            list.SelectedIndex = 0;
            Call(owner, "EnsureMiniWidget");
            var mini = Field<Window>(owner, "mini");
            name.Text = "正在核对实验图";
            Layout(main);
            Call(owner, "RenderMini", DateTime.UtcNow);
            Check(E<TextBlock>(main, "NoteHeading").Text == "正在核对实验图" &&
                Visuals<TextBlock>(list).Any(t => t.Text == "正在核对实验图") &&
                E<TextBlock>(mini, "MiniCaption").Text == "正在核对实验图", "the detail, list and mini caption update together");
            Render(main, Path.Combine(output, "task-renaming.png"));
            main.Width = 960; main.Height = 770;
            Render(main, Path.Combine(output, "task-renaming-small.png"));
            Click(E<Button>(main, "SaveTaskNote"));
            SavedState renamed = store.Load();
            Check(renamed.Notebook.Active.Id == activeId && renamed.Notebook.Active.Title == "正在核对实验图" &&
                renamed.Notebook.Active.Plan == "原始计划第一项\n原始计划第二项" && renamed.Timer.TaskName == "正在核对实验图" &&
                renamed.Timer.DeadlineTicks == deadline, "running rename persists without altering identity, original plan or deadline");

            Page(main, "TimerNav"); Click(E<Button>(main, "StartButton"));
            Page(main, "NotesNav"); name.Text = "暂停时修改"; Click(E<Button>(main, "SaveTaskNote"));
            Check(store.Load().Timer.State == (int)RunState.Paused && store.Load().Timer.TaskName == "暂停时修改", "a paused task can be renamed");
            Page(main, "TimerNav"); Click(E<Button>(main, "StartButton")); Click(E<Button>(main, "BreakButton"));
            long breakDeadline = store.Load().Timer.DeadlineTicks;
            Page(main, "NotesNav"); name.Text = "休息时重新命名"; Click(E<Button>(main, "SaveTaskNote"));
            resting = store.Load();
            Call(owner, "RenderMini", DateTime.UtcNow);
            Check(resting.Timer.IsBreak && resting.Timer.DeadlineTicks == breakDeadline && resting.Timer.SuspendedWork.TaskName == "休息时重新命名" &&
                E<TextBlock>(mini, "MiniCaption").Text.Contains("休息时重新命名"), "rename reaches the suspended work and mini caption during a break");
            Page(main, "TimerNav"); Click(E<Button>(main, "BreakButton"));
            Check(store.Load().Timer.TaskName == "休息时重新命名" && store.Load().Notebook.Active.Id == activeId, "resuming work keeps the new name and task identity");
            Click(E<Button>(main, "ResetButton")); Page(main, "NotesNav");
            name.Text = "结束后修改名称"; Click(E<Button>(main, "SaveTaskNote"));
            Click(E<Button>(main, "ExportTaskNotes"));
            string json = File.ReadAllText(Directory.GetFiles(Path.Combine(store.DirectoryPath, "exports"), "*.jsonl").Single());
            Check(store.Load().Notebook.Latest.Title == "结束后修改名称" && json.Contains("\"任务名\":\"结束后修改名称\"") &&
                json.Contains("原始计划第一项"), "ended-task rename persists and appears in export with the original plan");
            name.Text = ""; Click(E<Button>(main, "SaveTaskNote"));
            Check(store.Load().Notebook.Latest.Title == "原始计划第一项" && !store.Load().Notebook.Latest.ExplicitName,
                "clearing the name restores automatic naming from the plan");
        });

        WithController(app, Path.Combine(output, "rename-rest-reopen"), resting, delegate(DesktopController owner, Window main, StateStore store)
        {
            Page(main, "NotesNav");
            Check(E<TextBox>(main, "NoteName").Text == "休息时重新命名" && store.Load().Timer.SuspendedWork.TaskName == "休息时重新命名",
                "reopening during the break restores the revised name");
            Page(main, "TimerNav"); Click(E<Button>(main, "BreakButton"));
            Check(store.Load().Timer.TaskName == "休息时重新命名", "resuming after reopening retains the revised name");
        });

        var unnamed = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        unnamed.Notebook.Enabled = true;
        var complete = new TimerEngine(null, unnamed.Notebook);
        complete.StartCountdown(1000, "提醒", earlier); complete.Tick(earlier.AddSeconds(1));
        unnamed.Timer = complete.Snapshot();
        WithController(app, Path.Combine(output, "rename-auto-and-retry"), unnamed, delegate(DesktopController owner, Window main, StateStore store)
        {
            Page(main, "NotesNav");
            var name = E<TextBox>(main, "NoteName");
            Check(name.Text == "倒计时任务", "older unnamed records display their automatic title");
            E<TextBox>(main, "NoteResult").Text = "结束记录第一行\n其他内容";
            Check(name.Text == "结束记录第一行" && E<TextBlock>(main, "NoteHeading").Text == name.Text,
                "automatic name continues following a newly entered result");
            name.Text = "自定义名称";
            using (File.Open(Path.Combine(store.DirectoryPath, "state.json"), FileMode.Open, FileAccess.Read, FileShare.Read))
                Click(E<Button>(main, "SaveTaskNote"));
            Check(name.Text == "自定义名称" && store.Load().Notebook.Latest.Title == "倒计时任务" &&
                E<TextBlock>(main, "NoteSaveStatus").Text.Contains("重试"), "failed save retains the edited input and previously saved record");
            Click(E<Button>(main, "SaveTaskNote"));
            Check(store.Load().Notebook.Latest.Title == "自定义名称", "the renamed task saves on retry");
            name.Text = ""; Click(E<Button>(main, "SaveTaskNote"));
            Check(store.Load().Notebook.Latest.Title == "结束记录第一行" && !store.Load().Notebook.Latest.ExplicitName,
                "clearing a custom name falls back to the result when there is no plan");
        }, true);
    }
}
