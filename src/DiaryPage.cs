// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        DiaryBook diary;
        bool desktopShown, diaryDirty, diaryBroken, diaryBinding, diaryWriteFailed, transferringDiary;
        ToolPane diaryPane;
        string diaryDay;
        TextBox[] diaryFields;
        DateTime nextDiaryWrite;
        internal Action<Window, bool> PresentTool { get; set; }

        bool MayPresent
        {
            get
            {
                return desktopShown || PresentTool != null;
            }
        }

        string DiaryPath
        {
            get
            {
                return Path.Combine(store.DirectoryPath, "three-lines.json");
            }
        }

        void LoadDiary()
        {
            try
            {
                string source = DiaryPath;
                if (CloudData.GuidKey(settings.Cloud.PendingDiary) && File.Exists(StagedDiary(settings.Cloud.PendingDiary)))
                {
                    source = StagedDiary(settings.Cloud.PendingDiary);
                    diaryDirty = true;
                }
                diary = File.Exists(source) ? LocalFiles.Parse<DiaryBook>(File.ReadAllText(source, LocalFiles.Utf8)) : new DiaryBook();
                if (diary == null || diary.Entries == null || diary.Prompts == null || diary.Entries.Any(x => !LocalFiles.IsDay(x.Key) || x.Value == null) || diary.Prompts.Any(x => !LocalFiles.IsDay(x.Key) || x.Value == null))
                    throw new InvalidDataException();
            }
            catch (Exception)
            {
                diary = new DiaryBook();
                diaryBroken = true;
            }
        }

        bool WriteDiary()
        {
            if (diaryBroken)
                return false;
            try
            {
                if (CloudData.GuidKey(settings.Cloud.PendingDiary))
                    LocalFiles.Write(StagedDiary(settings.Cloud.PendingDiary), diary);
                LocalFiles.Write(DiaryPath, diary);
                diaryDirty = false;
                diaryWriteFailed = false;
                RefreshDiaryDraftStatus();
                return true;
            }
            catch (Exception ex)
            {
                if (!ReviewLog.IsFileError(ex))
                    throw;
                diaryDirty = true;
                diaryWriteFailed = true;
                nextDiaryWrite = DateTime.UtcNow.AddSeconds(5);
                RefreshDiaryDraftStatus();
                if (diaryPane != null)
                    diaryPane.Status.Text = "记录库暂时无法保存，草稿已保留，稍后重试。";
                return false;
            }
        }

        void WorkWasStarted(DateTime utc)
        {
            if (!engine.IsWorking || work.Category == WorkStatistics.Untracked || settings.HideDiaryPrompt || diaryBroken)
                return;
            if (diary.WorkStarted(LocalFiles.Day(work.LocalMoment(utc).Date), utc))
            {
                diaryDirty = true;
                WriteDiary();
            }
        }

        void DiaryTick(DateTime utc)
        {
            if (diaryDirty && utc >= nextDiaryWrite)
                WriteDiary();
            if (DiaryLibraryVisible && libraryToday != DateTime.Today) RefreshDiaryLibrary();
            ResumeHeldDiary();
            string viewing = VisibleDiaryDay;
            if (diaryPane != null && diaryDay == viewing) { SelectLibraryDay(viewing); return; }
            if (!MayPresent || MeetingQuiet || diaryPane != null || diaryBroken || settings.HideDiaryPrompt || reminder != null || duePane != null)
                return;
            string due = diary.NextDue(utc, viewing);
            if (due != null)
                OpenDiaryPrompt(due);
        }

        void ShowTool(ToolPane pane, bool quiet)
        {
            if (LanguageEnglish) DisplayLanguage.Apply(pane.View);
            if (PresentTool != null)
            {
                PresentTool(pane.View, quiet);
                return;
            }

            if (!desktopShown)
                return;
            if (!pane.View.IsVisible)
            {
                pane.View.ShowActivated = !quiet;
                if (quiet)
                {
                    pane.View.Topmost = true;
                    pane.View.WindowStartupLocation = WindowStartupLocation.Manual;
                    var area = SystemParameters.WorkArea;
                    pane.View.Left = area.Right - pane.View.Width - 12;
                    pane.View.Top = Math.Max(area.Top, area.Bottom - pane.View.Height - 12);
                }

                pane.View.Show();
            }
            else if (!quiet)
            {
                pane.View.WindowState = WindowState.Normal;
                pane.View.Activate();
            }
        }

        void StageDiaryDraft(string day, TextBox[] fields)
        {
            var entry = ReadDiaryFields(fields);
            diary.SetDraft(day, entry);
            diaryDirty = true;
            nextDiaryWrite = DateTime.UtcNow.AddMilliseconds(450);
            if (diaryPane != null && diaryDay == day && fields != diaryFields)
            {
                diaryBinding = true;
                try { FillDiaryFields(diaryFields, entry.Values()); } finally { diaryBinding = false; }
            }
            if (DiaryLibraryVisible && libraryDay == day && fields != libraryFields)
            {
                if (!libraryEditing) { libraryEditing = true; RefreshDiaryLibrary(); }
                else
                {
                    libraryBinding = true;
                    try { FillDiaryFields(libraryFields, entry.Values()); } finally { libraryBinding = false; }
                }
                C<TextBlock>("DiaryWriteStatus").Text = "正在保存草稿…";
            }
        }

        static DiaryEntry ReadDiaryFields(TextBox[] fields)
        {
            return new DiaryEntry { Best = fields[0].Text, Improve = fields[1].Text, Priority = fields[2].Text };
        }

        static void FillDiaryFields(TextBox[] fields, string[] text)
        {
            for (int i = 0; i < text.Length; i++)
                if (fields[i].Text != text[i]) fields[i].Text = text[i];
        }

        bool SaveDiaryDay(string day, TextBox[] fields, out string message)
        {
            DiaryEntry previous;
            DiaryPrompt prompt;
            diary.Entries.TryGetValue(day, out previous);
            diary.Prompts.TryGetValue(day, out prompt);
            var value = ReadDiaryFields(fields);
            try { diary.Finish(day, value); }
            catch (ArgumentException ex) { message = ex.Message; return false; }

            if (!WriteDiary())
            {
                if (previous == null) diary.Entries.Remove(day);
                else diary.Entries[day] = previous;
                if (prompt != null) diary.Prompts[day] = prompt;
                diary.SetDraft(day, value);
                RefreshDiaryDraftStatus();
                message = "日志暂未保存，编辑内容已保留，可以重试。";
                return false;
            }
            RefreshDigest();
            if (refreshWeeklyPane != null) refreshWeeklyPane();
            if(journal!=null&&journalVisible)journal.RefreshCategories();
            if (promptRecall != null) DrawYesterday(promptRecall, diaryDay);
            if (DiaryLibraryVisible && libraryDay == day)
            {
                libraryEditing = false;
                RefreshDiaryLibrary();
            }
            if (settings.Digests.Automatic && settings.Digests.Trigger != DailyTrigger.Clock)
            {
                lastDigestCheck = DateTime.MinValue;
                CheckDigestSchedule(DateTime.UtcNow);
            }
            message = "已保存";
            return true;
        }

        bool SetDiaryReminder(string day, bool later, out string message)
        {
            if (diary.Entries.ContainsKey(day)) { message = "这一天已经保存。"; return false; }
            DiaryPrompt old;
            diary.Prompts.TryGetValue(day, out old);
            var p = diary.For(day);
            bool started = p.Started, skipped = p.Skipped;
            long due = p.DueUtc;
            if (later) diary.Defer(day, DateTime.UtcNow); else p.Skipped = true;
            if (!WriteDiary())
            {
                p.Started = started; p.Skipped = skipped; p.DueUtc = due;
                if (old == null) diary.Prompts.Remove(day);
                RefreshDiaryDraftStatus();
                message = "提醒设置暂未保存，可以重试。";
                return false;
            }
            if (DiaryLibraryVisible) RefreshDiaryLibrary();
            if(journal!=null&&journalVisible)journal.RefreshCategories();
            message = later ? "已延后一小时" : "这一天已跳过，仍可补写。";
            return true;
        }

        void OpenDiaryPrompt(string day)
        {
            if (diaryBroken || VisibleDiaryDay == day) return;
            if (diaryPane != null) { ShowTool(diaryPane, true); return; }

            diaryDay = day;
            bool handled = false;
            var pane = diaryPane = new ToolPane(window, "三行日志", 484, 572);
            SyncMovementHold();
            var dateRow = ToolPane.Row(pane.Body);
            dateRow.Children.Add(ToolPane.Label(DiaryDate(day).ToString("yyyy年M月d日  dddd", DiaryCulture), true));
            var open = pane.Button(dateRow, "打开日志专页", delegate { OpenDiaryLibrary(day); }, false);
            open.Margin = new Thickness(12, 0, 0, 6);
            promptRecall = new StackPanel(); pane.Body.Children.Add(promptRecall);
            diaryFields = DiaryBook.Questions.Select(q => pane.Field(pane.Body, q, "", true)).ToArray();
            foreach (var field in diaryFields)
            {
                field.MaxLength = 8000;
                EnableDiaryClipboard(field, pane.Status);
                field.TextChanged += delegate { if (!diaryBinding) StageDiaryDraft(day, diaryFields); };
            }
            var morning=new StackPanel();pane.Body.Children.Add(morning);
            DrawMorningPriority(morning,day,diaryFields[2],true,true);
            pane.Button(pane.Actions, "保存", delegate
            {
                string message;
                if (!SaveDiaryDay(day, diaryFields, out message)) { pane.Status.Text = message; return; }
                handled = true;
                pane.View.Close();
            }, true);
            pane.Button(pane.Actions, "一小时后提醒", delegate
            {
                string message;
                if (SetDiaryReminder(day, true, out message)) { handled = true; pane.View.Close(); }
                else pane.Status.Text = message;
            }, false);
            pane.Button(pane.Actions, "今天跳过", delegate
            {
                string message;
                if (SetDiaryReminder(day, false, out message)) { handled = true; pane.View.Close(); }
                else pane.Status.Text = message;
            }, false);
            pane.View.Closing += delegate
            {
                if (resettingPersonal) return;
                if (!handled && !transferringDiary && !exiting && !disposed && !diary.Entries.ContainsKey(day))
                {
                    diary.Defer(day, DateTime.UtcNow);
                    diaryDirty = true;
                }
                if (diaryDirty) WriteDiary();
            };
            pane.View.Closed += delegate { diaryPane = null; diaryFields = null; promptRecall = null; SyncMovementHold(); };
            DisplayDiary();
            ShowTool(pane, true);
        }

        void DisplayDiary()
        {
            if (diaryPane != null)
            {
                DrawYesterday(promptRecall, diaryDay);
                var text = diary.TextFor(diaryDay).Values();
                diaryBinding = true;
                try { FillDiaryFields(diaryFields, text); }
                finally { diaryBinding = false; }
                diaryPane.Status.Text = diary.Entries.ContainsKey(diaryDay) ? "已保存 · 可继续修改" : "每栏一句即可。";
            }
            if (DiaryLibraryVisible) RefreshDiaryLibrary();
        }

        DigestFacts FactsFor(ReportPeriod period, DateTimeOffset now, bool numbers, bool deep)
        {
            return FactsForRequest(period, now, numbers, deep, false);
        }

        DigestFacts FactsForRequest(ReportPeriod period, DateTimeOffset now, bool numbers, bool deep, bool projects)
        {
            var facts = DigestFacts.BuildWithOptionalProjects(work, settings.Work, settings.Notebook,
                settings.ProjectBook, period, now, numbers, projects && !numbers);
            facts.DeepReview = deep;
            facts.Evidence.Associate(facts,settings);
            var through = period.End < now.Date ? period.End : now.Date;
            if (deep)
            {
                string aggregate = FocusPatterns.Build(work, settings.Notebook, period.Start, through).ReportNumbers();
                if (aggregate.Length > 0) facts.Text += "\r\n\r\n深入复盘 · " + aggregate;
                if(!numbers&&!String.IsNullOrEmpty(facts.Evidence.Estimates))facts.Text+="\r\n\r\n本期关联用时摘录\r\n"+facts.Evidence.Estimates;
            }
            if (!numbers && settings.DiaryForAi && !diaryBroken)
            {
                string excerpt = period.Kind == ReportKind.Day && settings.Digests.Trigger != DailyTrigger.Clock ?
                    diary.ForReportDay(period.Start, now.Date) :
                    diary.Range(LocalFiles.Day(period.Start), LocalFiles.Day(period.End < now.Date ? period.End : now.Date), true);
                if (deep && period.Kind != ReportKind.Day && excerpt.Length > 0)
                {
                    string summary = DiaryBook.ReviewSummary(diary.ReviewDays(period.Start, through));
                    excerpt = DigestFacts.Clip(summary,620) + Environment.NewLine + excerpt;
                }
                if (excerpt.Length > 0)
                {
                    facts.Text += "\r\n\r\n本人填写的三行日志（“昨天”相对记录日期）\r\n" + excerpt;
                    facts.HasActivity = true;
                    facts.UsesDiary = true;
                }
            }

            return facts;
        }

    }
}
