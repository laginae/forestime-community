// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        static readonly CultureInfo DiaryCulture = CultureInfo.GetCultureInfo("zh-CN");
        readonly TextBox[] libraryFields = new TextBox[3];
        readonly TextBox[] libraryAnswers = new TextBox[3];
        string libraryDay, requestedDiaryDay;
        DateTime libraryToday;
        bool libraryEditing, libraryBinding;

        sealed class DiaryListDay : INotifyPropertyChanged
        {
            public string Key { get; set; }
            public string Caption { get; private set; }
            public string State { get; private set; }
            public string Preview { get; private set; }
            public event PropertyChangedEventHandler PropertyChanged;

            internal void Update(string caption, string state, string preview)
            {
                if (caption == Caption && state == State && preview == Preview) return;
                Caption = caption; State = state; Preview = preview;
                if (PropertyChanged != null) PropertyChanged(this, new PropertyChangedEventArgs(""));
            }
        }

        static DateTime DiaryDate(string day) { return DateTime.ParseExact(day, "yyyy-MM-dd", CultureInfo.InvariantCulture); }
        bool DiaryLibraryVisible { get { return window != null && C<Grid>("DiaryLibraryPage").Visibility == Visibility.Visible; } }
        string VisibleDiaryDay
        {
            get { return DiaryLibraryVisible && (PresentTool != null || window.IsActive && window.IsVisible && window.WindowState != WindowState.Minimized) ? libraryDay : null; }
        }

        void WireDiaryLibrary()
        {
            WireDiaryFeedback();
            C<ListBox>("DiaryDays").ItemContainerStyle = C<ListBox>("NoteList").ItemContainerStyle;
            var sections = C<StackPanel>("DiarySections");
            for (int i = 0; i < DiaryBook.Questions.Length; i++)
            {
                var body = new StackPanel();
                body.Children.Add(new TextBlock { Text = DiaryBook.Questions[i], Foreground = Color("#46634D"),
                    FontSize = 13, FontWeight = FontWeights.SemiBold, TextWrapping = TextWrapping.Wrap });
                var answer = libraryAnswers[i] = DiaryReader(DiaryBook.Questions[i], C<TextBlock>("DiaryWriteStatus"), i);
                TextBlock.SetLineHeight(answer, 24);
                body.Children.Add(answer);
                var field = libraryFields[i] = new TextBox { AcceptsReturn = true, TextWrapping = TextWrapping.Wrap,
                    Height = 68, MaxLength = 8000, Padding = new Thickness(10, 6, 10, 6),
                    Style = (Style)window.FindResource("Field"), VerticalContentAlignment = VerticalAlignment.Top,
                    VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Margin = new Thickness(0, 7, 0, 0) };
                AutomationProperties.SetName(field, DiaryBook.Questions[i]);
                EnableDiaryClipboard(field, C<TextBlock>("DiaryWriteStatus"));
                body.Children.Add(field);
                if(i==2){libraryPriority=new StackPanel();body.Children.Add(libraryPriority);}
                sections.Children.Add(new Border { BorderBrush = Color("#E6EBE0"),
                    BorderThickness = new Thickness(0, i == 0 ? 0 : 1, 0, 0), Padding = new Thickness(0, 16, 0, 16), Child = body });
                field.TextChanged += delegate
                {
                    if (libraryBinding || !libraryEditing || libraryDay == null || diaryBroken) return;
                    StageDiaryDraft(libraryDay, libraryFields);
                    C<TextBlock>("DiaryWriteStatus").Text = "正在保存草稿…";
                };
            }

            C<RadioButton>("DiaryNav").Checked += delegate
            {
                if (NotesVisible && noteTextDirty) Save();
                engine.RecordWorkThrough(DateTime.UtcNow);
                SetReminderPrompt(false);
                if (journal != null) journal.CancelResetPrompt();
                journalVisible = false;
                C<Grid>("TimerPage").Visibility = C<Grid>("NotesPage").Visibility = Visibility.Collapsed;
                C<ContentControl>("JournalHost").Visibility = C<TextBlock>("ShortcutHint").Visibility = Visibility.Collapsed;
                C<Grid>("DiaryLibraryPage").Visibility = Visibility.Visible;
                string day = requestedDiaryDay ?? (diaryPane != null ? diaryDay : libraryDay);
                if (day == null) day = diary.RecordedDays().OrderByDescending(k => k, StringComparer.Ordinal).FirstOrDefault();
                SelectLibraryDay(day ?? LocalFiles.Day(DateTime.Today));
            };
            C<Button>("OpenJournalBook").Click += delegate { OpenDiaryLibrary(null); };
            C<Button>("DiaryToday").Click += delegate { SelectLibraryDay(LocalFiles.Day(DateTime.Today)); };
            var days = C<ListBox>("DiaryDays");
            days.SelectionChanged += delegate
            {
                var row = days.SelectedItem as DiaryListDay;
                if (!libraryBinding && row != null && row.Key != libraryDay) SelectLibraryDay(row.Key);
            };
            var picker = C<DatePicker>("DiaryPickDay");
            picker.SelectedDateChanged += delegate
            {
                if (!libraryBinding && picker.SelectedDate.HasValue && picker.SelectedDate.Value.Date <= DateTime.Today)
                    SelectLibraryDay(LocalFiles.Day(picker.SelectedDate.Value));
            };
            C<Button>("DiaryEdit").Click += delegate
            {
                libraryEditing = true; RefreshDiaryLibrary();
                if (window.IsActive) libraryFields[0].Focus();
            };
            C<Button>("DiaryLater").Click += delegate
            {
                string message; SetDiaryReminder(libraryDay, true, out message); C<TextBlock>("DiaryWriteStatus").Text = message;
            };
            C<Button>("DiarySkip").Click += delegate
            {
                string message; SetDiaryReminder(libraryDay, false, out message); C<TextBlock>("DiaryWriteStatus").Text = message;
            };
            C<Button>("DiarySave").Click += delegate
            {
                string message;
                SaveDiaryDay(libraryDay, libraryFields, out message);
                C<TextBlock>("DiaryWriteStatus").Text = message;
            };
            C<Button>("DiaryCancel").Click += delegate
            {
                if (!diary.Entries.ContainsKey(libraryDay)) return;
                DiaryPrompt prior;
                diary.Prompts.TryGetValue(libraryDay, out prior);
                var draft = diary.Draft(libraryDay);
                diary.DiscardDraft(libraryDay);
                if (draft != null && !WriteDiary())
                {
                    diary.Prompts[libraryDay] = prior; prior.Draft = draft;
                    RefreshDiaryDraftStatus();
                    C<TextBlock>("DiaryWriteStatus").Text = "取消修改暂未保存，草稿仍在。";
                    return;
                }
                libraryEditing = false; RefreshDiaryLibrary();
            };
            C<Button>("DiaryOptionsButton").Click += delegate
            {
                var panel = C<WrapPanel>("DiaryOptions");
                panel.Visibility = panel.Visibility == Visibility.Visible ? Visibility.Collapsed : Visibility.Visible;
                C<StackPanel>("DiaryExportPanel").Visibility = Visibility.Collapsed;
            };
            C<Button>("DiaryExportButton").Click += delegate
            {
                var panel = C<StackPanel>("DiaryExportPanel");
                panel.Visibility = panel.Visibility == Visibility.Visible ? Visibility.Collapsed : Visibility.Visible;
                C<WrapPanel>("DiaryOptions").Visibility = Visibility.Collapsed;
            };
            C<CheckBox>("DiaryPromptOption").Click += delegate { settings.HideDiaryPrompt = C<CheckBox>("DiaryPromptOption").IsChecked != true; Save(); };
            C<CheckBox>("DiaryCloudOption").Click += delegate { settings.ShareDiary = C<CheckBox>("DiaryCloudOption").IsChecked == true; PrivacyChanged(); Save(); };
            C<CheckBox>("DiaryAiOption").Click += delegate
            {
                settings.DiaryForAi = C<CheckBox>("DiaryAiOption").IsChecked == true;
                if (!settings.DiaryForAi) CancelDigestRequest();
                RefreshDigest(); Save();
            };
            DateTime today = DateTime.Today;
            C<DatePicker>("DiaryExportFrom").SelectedDate = new DateTime(today.Year, today.Month, 1);
            C<DatePicker>("DiaryExportTo").SelectedDate = today;
            C<Button>("DiaryExportRun").Click += delegate { ExportDiaryRange(); };
        }

        void OpenDiaryLibrary(string day)
        {
            var tab = C<RadioButton>("DiaryNav");
            if (tab.IsChecked == true) SelectLibraryDay(day ?? libraryDay ?? LocalFiles.Day(DateTime.Today));
            else
            {
                requestedDiaryDay = day;
                try { tab.IsChecked = true; } finally { requestedDiaryDay = null; }
            }
            if (desktopShown && (!window.IsVisible || window.WindowState == WindowState.Minimized))
            {
                window.Show(); window.WindowState = WindowState.Normal; window.Activate();
            }
        }

        void SelectLibraryDay(string day)
        {
            if (diaryPane != null && diaryDay == day)
            {
                transferringDiary = true;
                try { diaryPane.View.Close(); } finally { transferringDiary = false; }
            }
            if (diaryDirty) WriteDiary();
            libraryDay = day;
            libraryEditing = !diary.Entries.ContainsKey(day) || diary.Draft(day) != null;
            RefreshDiaryLibrary();
            var list = C<ListBox>("DiaryDays");
            if (list.SelectedItem != null) list.ScrollIntoView(list.SelectedItem);
            C<ScrollViewer>("DiaryScroll").ScrollToTop();
        }

        void LeaveDiaryLibrary()
        {
            if (!DiaryLibraryVisible) return;
            if (diaryDirty) WriteDiary();
            C<Grid>("DiaryLibraryPage").Visibility = Visibility.Collapsed;
        }

        string DiaryState(string day)
        {
            DiaryPrompt prompt;
            diary.Prompts.TryGetValue(day, out prompt);
            if (diary.Entries.ContainsKey(day)) return prompt != null && prompt.Draft != null ? "修改草稿" : "已保存";
            if (prompt == null) return "待填写";
            if (prompt.Skipped) return "已跳过";
            if (prompt.Draft != null && prompt.Draft.HasText) return "草稿";
            return prompt.DueUtc > DateTime.UtcNow.Ticks ? "已延后" : "待填写";
        }

        void RefreshLibraryReminder()
        {
            var date = DiaryDate(libraryDay);
            DiaryPrompt p;
            diary.Prompts.TryGetValue(libraryDay, out p);
            bool pending = !diaryBroken && !diary.Entries.ContainsKey(libraryDay) && (p == null || !p.Skipped);
            C<StackPanel>("DiaryReminderActions").Visibility = pending && (date == libraryToday || p != null && p.Started) ? Visibility.Visible : Visibility.Collapsed;
            C<Button>("DiarySkip").Content = date == libraryToday ? "今天跳过" : "跳过这一天";
            string line = date.ToString("dddd", DiaryCulture) + (diaryBroken ? "" : "  ·  " + DiaryState(libraryDay));
            if (pending && p != null && p.DueUtc > DateTime.UtcNow.Ticks && p.DueUtc <= DateTime.MaxValue.Ticks)
                line += "  ·  " + new DateTime(p.DueUtc, DateTimeKind.Utc).ToLocalTime().ToString("M月d日 HH:mm", DiaryCulture) + " 提醒";
            C<TextBlock>("DiaryDayState").Text = line;
        }

        void RefreshDiaryRows()
        {
            var list = C<ListBox>("DiaryDays");
            string today = LocalFiles.Day(libraryToday);
            var keys = diary.RecordedDays().Concat(new[] { libraryDay, today }).Distinct(StringComparer.Ordinal).OrderByDescending(k => k, StringComparer.Ordinal);
            var rows = list.ItemsSource as List<DiaryListDay>;
            if (rows == null || !rows.Select(r => r.Key).SequenceEqual(keys))
            {
                rows = keys.Select(k => new DiaryListDay { Key = k }).ToList();
                list.ItemsSource = rows;
            }
            foreach (var row in rows)
            {
                var entry = diary.TextFor(row.Key);
                var date = DiaryDate(row.Key);
                string glimpse = new[] { entry.Priority, entry.Best, entry.Improve }.FirstOrDefault(s => !String.IsNullOrWhiteSpace(s));
                if (glimpse != null)
                {
                    glimpse = glimpse.Trim();
                    int line = glimpse.IndexOfAny(new[] { '\r', '\n' });
                    if (line >= 0) glimpse = glimpse.Substring(0, line);
                }
                string caption = date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) + (row.Key == today ? "  ·  今天" : "");
                row.Update(caption, DiaryState(row.Key), glimpse ?? date.ToString("dddd", LanguageEnglish ? CultureInfo.GetCultureInfo("en-US") : DiaryCulture));
            }
            list.SelectedValue = libraryDay;
            C<TextBlock>("DiarySavedCount").Text = diaryBroken ? "未能读取" : "已保存 " + diary.Entries.Count + " 篇";
        }

        void RefreshDiaryDraftStatus()
        {
            if (!DiaryLibraryVisible || libraryDay == null || libraryBinding) return;
            libraryBinding = true;
            try { RefreshDiaryRows(); } finally { libraryBinding = false; }
            var status = C<TextBlock>("DiaryWriteStatus");
            if (diaryWriteFailed) status.Text = "记录库暂时无法写入，草稿会重试。";
            else if (libraryEditing) status.Text = diary.Draft(libraryDay) != null ? "草稿已保存到本机" : "";
            RefreshLibraryReminder();
        }

        void RefreshDiaryLibrary()
        {
            if (!DiaryLibraryVisible || libraryDay == null) return;
            libraryBinding = true;
            try
            {
                libraryToday = DateTime.Today;
                var date = DiaryDate(libraryDay);
                var picker = C<DatePicker>("DiaryPickDay");
                picker.DisplayDateEnd = libraryToday;
                picker.SelectedDate = date <= libraryToday ? (DateTime?)date : null;
                RefreshDiaryRows();
                C<CheckBox>("DiaryPromptOption").IsChecked = !settings.HideDiaryPrompt;
                C<CheckBox>("RecallPriority").IsChecked = !settings.HideYesterdayPriority;
                C<CheckBox>("DiaryCloudOption").IsChecked = settings.ShareDiary;
                RefreshDiaryService();
                C<Button>("DiaryExportButton").IsEnabled = !diaryBroken;
                picker.IsEnabled = !diaryBroken;
                bool saved = diary.Entries.ContainsKey(libraryDay);
                libraryEditing = !diaryBroken && (libraryEditing || !saved || diary.Draft(libraryDay) != null);
                C<TextBlock>("DiaryTitle").Text = date.ToString("yyyy年M月d日", DiaryCulture);
                var recall = C<StackPanel>("DiaryRecall");
                if (libraryEditing && !diaryBroken) DrawYesterday(recall, libraryDay);
                else { recall.Children.Clear(); recall.Visibility = Visibility.Collapsed; }
                DrawDiaryReview(saved ? diary.Entries[libraryDay] : null);
                RefreshLibraryReminder();
                C<Button>("DiaryEdit").Visibility = saved && !libraryEditing && !diaryBroken ? Visibility.Visible : Visibility.Collapsed;
                C<StackPanel>("DiaryEditActions").Visibility = libraryEditing ? Visibility.Visible : Visibility.Collapsed;
                C<Button>("DiaryCancel").Visibility = saved ? Visibility.Visible : Visibility.Collapsed;
                C<StackPanel>("DiarySections").Visibility = diaryBroken ? Visibility.Collapsed : Visibility.Visible;
                DrawMorningPriority(libraryPriority,libraryDay,libraryFields[2],libraryEditing,false);
                string[] values = diary.TextFor(libraryDay).Values();
                for (int i = 0; i < values.Length; i++)
                {
                    var input = libraryFields[i]; var answer = libraryAnswers[i];
                    if (input.Text != values[i]) input.Text = values[i];
                    input.Visibility = libraryEditing ? Visibility.Visible : Visibility.Collapsed;
                    answer.Visibility = libraryEditing ? Visibility.Collapsed : Visibility.Visible;
                    bool empty = String.IsNullOrWhiteSpace(values[i]);
                    string shown = empty ? "未填写" : values[i];
                    if (answer.Text != shown) answer.Text = shown;
                    answer.Foreground = Color(empty ? "#7C897B" : "#334B3B");
                }
                C<TextBlock>("DiaryWriteStatus").Text = diaryBroken ? "三行日志记录库未能读取。原文件已保留。" :
                    diaryWriteFailed ? "记录库暂时无法写入，草稿会重试。" :
                    diary.Draft(libraryDay) != null ? (diaryDirty ? "正在保存草稿…" : "草稿已保存到本机") : "";
            }
            finally { libraryBinding = false; }
        }

        void ExportDiaryRange()
        {
            var status = C<TextBlock>("DiaryExportStatus");
            var from = C<DatePicker>("DiaryExportFrom").SelectedDate;
            var to = C<DatePicker>("DiaryExportTo").SelectedDate;
            if (!from.HasValue || !to.HasValue || from > to) { status.Text = "请选择有效的起止日期。"; return; }
            string start = LocalFiles.Day(from.Value), end = LocalFiles.Day(to.Value);
            string md = diary.Range(start, end, false);
            if (md.Length == 0) { status.Text = "这个日期范围还没有保存的日志。"; return; }
            try
            {
                string path = chooseExportPath("森时三行日志-" + start + "_" + end + ".md");
                if (String.IsNullOrEmpty(path)) { status.Text = "已取消导出"; return; }
                if (!String.Equals(Path.GetExtension(path), ".md", StringComparison.OrdinalIgnoreCase)) throw new IOException();
                LocalFiles.Atomic(path, LocalFiles.Utf8.GetBytes("# 三行日志\r\n\r\n" + md + "\r\n"));
                status.Text = "已导出到 " + path;
            }
            catch (Exception ex)
            {
                if (!ReviewLog.IsFileError(ex) && !(ex is ArgumentException)) throw;
                status.Text = "导出未完成，请选择可写入的 Markdown 文件。";
            }
        }
    }
}
