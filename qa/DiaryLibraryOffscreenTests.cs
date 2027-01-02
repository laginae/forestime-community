// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.Serialization.Json;
using System.Windows;
using System.Windows.Controls;
using Forestime;

static partial class JournalOffscreenTests
{
    static string DiaryKey(DateTime date) { return date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture); }
    static void SeedDiary(string directory, DiaryBook book)
    {
        using (var stream = File.Create(Path.Combine(directory, "three-lines.json")))
            new DataContractJsonSerializer(typeof(DiaryBook)).WriteObject(stream, book);
    }
    static DiaryBook ReadDiaryFile(string directory)
    {
        using (var stream = File.OpenRead(Path.Combine(directory, "three-lines.json")))
            return (DiaryBook)new DataContractJsonSerializer(typeof(DiaryBook)).ReadObject(stream);
    }

    static void DiaryLibraryWindows(Application app, string output)
    {
        DateTime today = DateTime.Today, yesterdayDate = today.AddDays(-1);
        string current = DiaryKey(today), yesterday = DiaryKey(yesterdayDate);
        string prior = DiaryKey(today.AddDays(-2)), skipped = DiaryKey(today.AddDays(-4));
        var sample = new DiaryBook();
        sample.Entries[yesterday] = new DiaryEntry {
            Best = "把零散的读书笔记整理成一页，也感谢同事帮我核对了两张图。",
            Improve = "临时想法打断了写作。明天先记在随手记里，休息时再处理。",
            Priority = "留出一段完整的专注时间，完成讨论部分的初稿。" };
        sample.Entries[prior] = new DiaryEntry { Best = "对照检查了原始数据。", Priority = "读完一篇方法论文，写下三个问题。" };
        sample.Prompts[skipped] = new DiaryPrompt { Started = true, Skipped = true };
        byte[] persistedDraft = null;
        WithController(app, Path.Combine(output, "diary-index"), new SavedState { SoundEnabled = false }, delegate(DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d, shown);
            Page(main, "NotesNav"); Click(E<Button>(main, "OpenJournalBook")); Layout(main);
            var days = E<ListBox>(main, "DiaryDays");
            var fields = Field<TextBox[]>(d, "libraryFields"); var answers = Field<TextBox[]>(d, "libraryAnswers");
            Check(E<RadioButton>(main, "DiaryNav").IsChecked == true && shown.Count == 0 &&
                E<Grid>(main,"DiaryLibraryPage").Visibility == Visibility.Visible && E<Grid>(main,"NotesPage").Visibility == Visibility.Collapsed,
                "the notes shortcut and top tab share one native main page");
            Check((string)days.SelectedValue == yesterday && days.Items.Count == 4 && E<TextBlock>(main,"DiarySavedCount").Text.Contains("2 篇"), "first browse selects the latest existing record and counts only saved entries");
            string[] keys = days.Items.Cast<object>().Select(r => (string)r.GetType().GetProperty("Key").GetValue(r,null)).ToArray();
            Check(keys.SequenceEqual(new[] {current,yesterday,prior,skipped}), "dates are sorted newest first including skipped days");
            Check(answers[0].Text == sample.Entries[yesterday].Best && answers[1].Text == sample.Entries[yesterday].Improve &&
                answers[2].Text == sample.Entries[yesterday].Priority && fields[0].Visibility == Visibility.Collapsed, "saved text has a readable three-section view");
            Render(main,Path.Combine(output,"diary-library.png"));
            main.Width = main.MinWidth; main.Height = main.MinHeight; Layout(main);
            var common = (FrameworkElement)main.Content;
            Func<FrameworkElement,Rect> area = element => new Rect(element.TranslatePoint(new Point(),common),element.RenderSize);
            var controls = area(E<StackPanel>(main,"AppControls"));
            var bounds = new Rect(new Point(),common.RenderSize);
            Check(bounds.Contains(controls)&&controls.Width>0&&controls.Height>0,"all window controls remain in the compact header");
            var previousTabs = new List<Rect>();
            foreach(string page in new[]{"TimerNav","PlannerNav","ForestNav","CalendarNav","NotesNav","DiaryNav"}){
                var nav=area(E<RadioButton>(main,page));
                Check(nav.Width>=32&&nav.Height>=24&&bounds.Contains(nav)&&!nav.IntersectsWith(controls)
                    &&previousTabs.All(prev=>prev.Right<=nav.Left+0.5||prev.Bottom<=nav.Top+0.5),"tab wholly visible, non-overlapping and reachable at minimum size: "+page);
                previousTabs.Add(nav);
            }
            Render(main,Path.Combine(output,"diary-library-small.png"));
            days.SelectedValue = prior;
            Check(answers[1].Text == "未填写" && (string)days.SelectedValue == prior, "empty answers in old records have an explicit reading state");
            days.SelectedValue = yesterday;
            Click(E<Button>(main,"DiaryEdit")); fields[1].Text = "尚未提交的修改";
            days.SelectedValue = prior; days.SelectedValue = yesterday;
            Check(fields[1].Text == "尚未提交的修改" && ReadDiaryFile(store.DirectoryPath).Entries[yesterday].Improve == sample.Entries[yesterday].Improve, "switching days preserves the draft and original separately");
            Click(E<Button>(main,"DiaryCancel"));
            Check(answers[1].Text == sample.Entries[yesterday].Improve && !ReadDiaryFile(store.DirectoryPath).Prompts.ContainsKey(yesterday), "cancel restores original text and clears the revision draft");
            Click(E<Button>(main,"DiaryToday")); fields[2].Text = "仅在本机的今日草稿";
            Click(E<Button>(main,"DiaryLater"));
            Check(ReadDiaryFile(store.DirectoryPath).Prompts[current].DueUtc > DateTime.UtcNow.AddMinutes(59).Ticks &&
                E<TextBlock>(main,"DiaryDayState").Text.Contains("提醒"),"a diary handoff can also be snoozed directly from the main page");
            Page(main,"ForestNav"); Page(main,"CalendarNav"); Page(main,"NotesNav"); Page(main,"TimerNav"); Page(main,"DiaryNav");
            Check((string)days.SelectedValue == current && fields[2].Text == "仅在本机的今日草稿" && E<Grid>(main,"TimerPage").Visibility == Visibility.Collapsed, "draft survives switching through all four other main pages");
            persistedDraft = File.ReadAllBytes(Path.Combine(store.DirectoryPath,"three-lines.json"));
            Click(E<Button>(main,"DiaryExportButton"));
            E<DatePicker>(main,"DiaryExportFrom").SelectedDate = today.AddDays(-2);
            E<DatePicker>(main,"DiaryExportTo").SelectedDate = today;
            Click(E<Button>(main,"DiaryExportRun"));
            string md = File.ReadAllText(Directory.GetFiles(Path.Combine(store.DirectoryPath,"exports"),"*.md").Single());
            Check(md.Contains(sample.Entries[yesterday].Best) && md.Contains(sample.Entries[prior].Priority) && !md.Contains("仅在本机") && !md.Contains(skipped), "range export contains saved entries only");
            E<DatePicker>(main,"DiaryExportTo").SelectedDate = today.AddDays(-3);
            Click(E<Button>(main,"DiaryExportRun"));
            Check(E<TextBlock>(main,"DiaryExportStatus").Text.Contains("有效"), "reversed export dates give actionable feedback");
            Click(E<Button>(main,"DiaryOptionsButton"));
            Check(E<WrapPanel>(main,"DiaryOptions").Visibility == Visibility.Visible && E<StackPanel>(main,"DiaryExportPanel").Visibility == Visibility.Collapsed &&
                E<CheckBox>(main,"DiaryCloudOption").IsChecked != true && E<CheckBox>(main,"DiaryAiOption").IsChecked != true, "privacy controls are independent and default to local");
            DateTime backfill = today.AddDays(-7); string key = DiaryKey(backfill);
            E<DatePicker>(main,"DiaryPickDay").SelectedDate = backfill;
            Check(!ReadDiaryFile(store.DirectoryPath).Prompts.ContainsKey(key), "browsing an empty past date does not create a persisted stub");
            fields[0].Text = "补写的一条往事"; Click(E<Button>(main,"DiarySave"));
            Check(ReadDiaryFile(store.DirectoryPath).Entries[key].Best == "补写的一条往事" && E<Button>(main,"DiaryEdit").Visibility == Visibility.Visible &&
                E<TextBlock>(main,"DiarySavedCount").Text.Contains("3 篇"), "backfill can save one line and returns to reading");
            Click(E<Button>(main,"DiaryEdit")); fields[0].Text = "";
            Click(E<Button>(main,"DiarySave"));
            Check(E<TextBlock>(main,"DiaryWriteStatus").Text.Contains("一行") && ReadDiaryFile(store.DirectoryPath).Entries[key].Best == "补写的一条往事", "submitting empty fields keeps the last saved entry");
            fields[0].Text = "替换已保存的文字";
            using (File.Open(Path.Combine(store.DirectoryPath,"three-lines.json"),FileMode.Open,FileAccess.Read,FileShare.Read))
                Click(E<Button>(main,"DiarySave"));
            Check(E<TextBlock>(main,"DiaryWriteStatus").Text.Contains("暂未保存") && Field<DiaryBook>(d,"diary").Entries[key].Best == "补写的一条往事" &&
                ReadDiaryFile(store.DirectoryPath).Entries[key].Best == "补写的一条往事" && fields[0].Text == "替换已保存的文字", "a failed save keeps the editable draft and the original on disk and in memory");
            Click(E<Button>(main,"DiarySave"));
            Check(ReadDiaryFile(store.DirectoryPath).Entries[key].Best == "替换已保存的文字" && !File.ReadAllText(Path.Combine(store.DirectoryPath,"state.json")).Contains("替换已保存"), "retry saves into the independent diary database");
        },false, delegate(string path) { SeedDiary(path,sample); });

        WithController(app,Path.Combine(output,"diary-restarted"),new SavedState { SoundEnabled = false },delegate(DesktopController d,Window main,StateStore store)
        {
            Page(main,"DiaryNav");
            Check((string)E<ListBox>(main,"DiaryDays").SelectedValue == current && Field<TextBox[]>(d,"libraryFields")[2].Text == "仅在本机的今日草稿" &&
                E<Button>(main,"DiarySave").Visibility == Visibility.Visible, "fresh controller restores the prior day's saved records and today's unfinished draft");
            Click(E<Button>(main,"DiarySkip"));
            Check(ReadDiaryFile(store.DirectoryPath).Prompts[current].Skipped && ReadDiaryFile(store.DirectoryPath).Prompts[current].Draft.Priority == "仅在本机的今日草稿",
                "skipping on the page preserves any existing draft");
            Call(d,"ResetPersonalHistory",true);
            Check(E<ListBox>(main,"DiaryDays").Items.Count == 1 && Field<TextBox[]>(d,"libraryFields").All(f => f.Text=="") && E<TextBlock>(main,"DiarySavedCount").Text.Contains("0 篇"), "visible library drops stale entries after a history reset");
        },false, delegate(string path) { File.WriteAllBytes(Path.Combine(path,"three-lines.json"),persistedDraft); });

        long due = DateTime.UtcNow.AddMinutes(-2).Ticks;
        var pending = new DiaryBook();
        pending.Prompts[current] = new DiaryPrompt { Started = true, DueUtc = due, Draft = new DiaryEntry { Best="开工前留下的草稿" } };
        WithController(app,Path.Combine(output,"diary-handoff"),new SavedState { SoundEnabled=false },delegate(DesktopController d,Window main,StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(d,shown); Click(E<Button>(main,"StartButton"));
            long deadline = store.Load().Timer.DeadlineTicks;
            Call(d,"DiaryTick",DateTime.UtcNow); Window quick = Pane(d,"diaryPane");
            Field<TextBox[]>(d,"diaryFields")[1].Text = "从小窗接着写";
            Click(ActionButton(quick,"打开日志专页"));
            var book = Field<DiaryBook>(d,"diary"); var fields = Field<TextBox[]>(d,"libraryFields");
            Check(Pane(d,"diaryPane") == null && fields[0].Text == "开工前留下的草稿" && fields[1].Text == "从小窗接着写" &&
                book.Prompts[current].DueUtc == due, "moving from the work prompt to the page keeps the date, draft and reminder time");
            Call(d,"DiaryTick",DateTime.UtcNow); Check(Pane(d,"diaryPane")==null,"no duplicate reminder while that date is open");
            // 模拟主窗失去前台时的同日提醒。两只 WPF 窗口始终不显示。
            d.GetType().GetProperty("PresentTool",internals).SetValue(d,null,null);
            Call(d,"OpenDiaryPrompt",current);
            quick = Pane(d,"diaryPane");
            Field<TextBox[]>(d,"diaryFields")[0].Text = "在提醒中更新";
            Check(!quick.IsVisible && fields[0].Text == "在提醒中更新","background-page buffers receive same-day prompt edits immediately");
            fields[2].Text = "今天完成一页草稿";
            Check(Field<TextBox[]>(d,"diaryFields")[2].Text==fields[2].Text,"same-date edits also propagate back to the prompt");
            QuietPresenter(d,shown); Call(d,"DiaryTick",DateTime.UtcNow);
            Check(Pane(d,"diaryPane")==null && fields[2].Text=="今天完成一页草稿" && book.Prompts[current].DueUtc == due,"returning to the same page hands off once without snoozing");
            book.Prompts[prior]=new DiaryPrompt {Started=true,DueUtc=DateTime.UtcNow.AddSeconds(-1).Ticks};
            Call(d,"DiaryTick",DateTime.UtcNow);
            quick=Pane(d,"diaryPane"); Check(quick!=null && Field<string>(d,"diaryDay")==prior, "another overdue date can still prompt independently");
            Field<TextBox[]>(d,"diaryFields")[2].Text="更早那一天的想法"; Click(ActionButton(quick,"保存"));
            Check(fields[1].Text=="从小窗接着写" && book.Entries[prior].Priority=="更早那一天的想法","simultaneous editors on different dates do not overwrite each other");
            Click(E<Button>(main,"DiarySave"));
            Check(book.Entries[current].Improve=="从小窗接着写" && store.Load().Timer.DeadlineTicks==deadline && store.Load().Timer.State==(int)RunState.Running,
                "diary navigation and saving leave the active work timer intact");
        },false,delegate(string path) { SeedDiary(path,pending); });

        WithController(app,Path.Combine(output,"diary-unreadable"),new SavedState(),delegate(DesktopController d,Window main,StateStore store)
        {
            Page(main,"DiaryNav");
            Check(E<TextBlock>(main,"DiaryWriteStatus").Text.Contains("未能读取") && E<StackPanel>(main,"DiaryEditActions").Visibility==Visibility.Collapsed &&
                File.ReadAllText(Path.Combine(store.DirectoryPath,"three-lines.json"))=="{", "an unreadable archive is reported without replacing it");
        },false,delegate(string path) { File.WriteAllText(Path.Combine(path,"three-lines.json"),"{"); });
    }
}
