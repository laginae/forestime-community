// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        StackPanel promptRecall;
        bool updatingChecks;

        void WireDiaryFeedback()
        {
            C<CheckBox>("RecallPriority").Click += delegate
            {
                settings.HideYesterdayPriority = C<CheckBox>("RecallPriority").IsChecked != true;
                Save(); DisplayDiary();
            };
            C<Button>("DiaryWeekly").Click += delegate { OpenWeeklyReview(); };
        }

        // 昨天相对于正在编写的日志日期，不能从系统今天或草稿推断。
        void DrawYesterday(StackPanel target, string day)
        {
            target.Children.Clear();
            target.Visibility = Visibility.Collapsed;
            if (diaryBroken || settings.HideYesterdayPriority || day == null) return;
            var date = DiaryDate(day);
            if (date == DateTime.MinValue.Date) return;
            var key = LocalFiles.Day(date.AddDays(-1));
            DiaryEntry prior;
            if (!diary.Entries.TryGetValue(key, out prior) || String.IsNullOrWhiteSpace(prior.Priority)) return;
            var panel = new StackPanel();
            var top = new DockPanel();
            var status = DiaryCheck(key, prior, true, "YesterdayOutcome");
            DockPanel.SetDock(status, Dock.Right); top.Children.Add(status);
            var caption = ToolPane.Label("昨天的重点  ·  " + date.AddDays(-1).ToString("M月d日"), true);
            caption.VerticalAlignment = VerticalAlignment.Center; top.Children.Add(caption);
            panel.Children.Add(top);
            var message = target == promptRecall && diaryPane != null ? diaryPane.Status : C<TextBlock>("DiaryWriteStatus");
            var excerpt = DiaryReader("昨天的重点", message);
            excerpt.Name = "YesterdayText"; excerpt.Text = prior.Priority.Trim();
            excerpt.MaxHeight = 54; excerpt.FontSize = 14; excerpt.VerticalScrollBarVisibility = ScrollBarVisibility.Auto;
            TextBlock.SetLineHeight(excerpt, 22);
            panel.Children.Add(excerpt);
            target.Children.Add(new Border { CornerRadius = new CornerRadius(12), Padding = new Thickness(13, 8, 13, 9),
                Background = UiTheme.Get("Soft"), Child = panel, Margin = new Thickness(0, 4, 0, 5) });
            target.Visibility = Visibility.Visible;
        }

        ComboBox DiaryCheck(string key, DiaryEntry entry, bool priority, string name)
        {
            var picker = new ComboBox { Name = name, Width = 108, Height = 29, Style = (Style)window.FindResource("WorkPicker"),
                ItemsSource = priority ? DiaryEntry.PriorityLabels : DiaryEntry.PracticeLabels,
                SelectedIndex = priority ? entry.PriorityStatus : entry.PracticeStatus, Margin = new Thickness(6, 0, 0, 0),
                ToolTip = (priority ? "重点完成情况" : "改进实践情况") + " · 选择后立即保存到 " + key + " 的日志" };
            System.Windows.Automation.AutomationProperties.SetName(picker, priority ? "标记重点完成情况" : "标记改进实践情况");
            picker.SelectionChanged += delegate
            {
                if (updatingChecks || picker.SelectedIndex < 0) return;
                DiaryEntry current;
                if (diaryBroken || !diary.Entries.TryGetValue(key, out current) || current != entry)
                { DisplayDiary(); return; }
                int before = priority ? entry.PriorityStatus : entry.PracticeStatus;
                if (priority) entry.PriorityStatus = picker.SelectedIndex; else entry.PracticeStatus = picker.SelectedIndex;
                bool written = WriteDiary();
                if (!written)
                {
                    if (priority) entry.PriorityStatus = before; else entry.PracticeStatus = before;
                    updatingChecks = true;
                    try { picker.SelectedIndex = before; } finally { updatingChecks = false; }
                }
                string message = written ? "已更新 " + key + " 的核对结果" : "未能保存核对结果，请重试。";
                if (diaryPane != null) diaryPane.Status.Text = message;
                if (DiaryLibraryVisible) C<TextBlock>("DiaryWriteStatus").Text = message;
                if (written)
                {
                    if (promptRecall != null && !promptRecall.IsAncestorOf(picker)) DrawYesterday(promptRecall, diaryDay);
                    if (DiaryLibraryVisible && !C<Grid>("DiaryLibraryPage").IsAncestorOf(picker)) RefreshDiaryLibrary();
                    if (refreshWeeklyPane != null) refreshWeeklyPane();
                    RefreshDigest();
                }
            };
            return picker;
        }

        void DrawDiaryReview(DiaryEntry saved)
        {
            var panel = C<WrapPanel>("SavedDayReview");
            panel.Children.Clear();
            if (saved != null && !libraryEditing && !diaryBroken)
            {
                if (!String.IsNullOrWhiteSpace(saved.Priority))
                {
                    panel.Children.Add(ToolPane.Label("当天重点", false));
                    panel.Children.Add(DiaryCheck(libraryDay, saved, true, "DayOutcome"));
                }
                if (!String.IsNullOrWhiteSpace(saved.Improve))
                {
                    var label = ToolPane.Label("改进建议", false);
                    label.Margin = new Thickness(panel.Children.Count == 0 ? 0 : 19, 5, 0, 0);
                    panel.Children.Add(label);
                    panel.Children.Add(DiaryCheck(libraryDay, saved, false, "DayPractice"));
                }
            }
            panel.Visibility = panel.Children.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
        }

        void AddDiaryWeek(ToolPane pane, Panel parent, DateTime start)
        {
            if (diaryBroken) return;
            var dates = diary.ReviewDays(start, start.AddDays(6));
            if (dates.Count == 0) return;
            var body = new StackPanel();
            body.Children.Add(ToolPane.Label("按正式日志日期汇总。未核对单列，点日期可回到日志修改。", false));
            string text = DiaryBook.ReviewSummary(dates);
            body.Children.Add(ToolPane.Label(text, true));
            foreach (var day in dates)
            {
                string key = day.Key; var entry = day.Value;
                var link = pane.Button(body, key + "  ›", delegate { pane.View.Close(); OpenDiaryLibrary(key); }, false);
                link.ToolTip = "回看当天的三行日志";
                if (!String.IsNullOrWhiteSpace(entry.Priority))
                    body.Children.Add(ToolPane.Label("重点 · " + entry.PriorityLabelsText + "   " + entry.Priority.Trim(), false));
                if (!String.IsNullOrWhiteSpace(entry.Improve))
                    body.Children.Add(ToolPane.Label("改进 · " + entry.PracticeLabelsText + "   " + entry.Improve.Trim(), false));
                DiaryEntry tomorrow;
                if (diary.Entries.TryGetValue(LocalFiles.Day(DiaryDate(key).AddDays(1)), out tomorrow) && !String.IsNullOrWhiteSpace(tomorrow.Best))
                    body.Children.Add(ToolPane.Label("次日回看   " + tomorrow.Best.Trim(), false));
            }
            var fold = new Expander { Name = "WeekDiaryFeedback", Header = "三行日志 · 本周回看   " + dates.Count + " 天",
                Foreground = UiTheme.Get("Ink"), Content = body };
            parent.Children.Add(new Border { Background = UiTheme.Get("Field"), CornerRadius = new CornerRadius(10),
                Padding = new Thickness(10, 8, 10, 8), Margin = new Thickness(0, 8, 0, 4), Child = fold });
        }
    }
}
