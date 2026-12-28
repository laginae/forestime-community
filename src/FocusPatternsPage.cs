// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        ToolPane patternsPane;
        Action refreshPatterns;

        void OpenPatterns()
        {
            if (patternsPane != null) { refreshPatterns(); ShowTool(patternsPane, false); return; }
            var pane = patternsPane = new ToolPane(window, "专注规律", 700, 716);
            pane.View.MinWidth = 490;
            pane.View.MinHeight = Math.Min(pane.View.Height, 535);
            var top = ToolPane.Row(pane.Body);
            var range = ToolPane.Choices(top, "分析范围", new[] { "近 7 天", "近 30 天", "近 90 天", "本周", "本月" }, 1);
            range.Name = "PatternRange";
            var dates = ToolPane.Label("", false); dates.Margin = new Thickness(13, 0, 0, 0); dates.VerticalAlignment = VerticalAlignment.Center;
            top.Children.Add(dates);
            var stats = new UniformGrid { Rows = 1,Margin = new Thickness(0, 9, 0, 13) };pane.Body.Children.Add(stats);
            var tabs = new UniformGrid { Columns = 4, Margin = new Thickness(0, 0, 0, 8) };pane.Body.Children.Add(tabs);
            var content = new StackPanel();pane.Body.Children.Add(content);
            FocusPatterns data = null;
            int topic = 0;
            Action paint = delegate
            {
                if (data == null) return;
                content.Children.Clear();
                if (data.Rounds == 0)
                {
                    content.Children.Add(ToolPane.Label("这段时间没有可比较的工作记录。", true));
                    content.Children.Add(ToolPane.Label("在工作记录中开启任务记录，选一个计入工时的工作类型。完成计时后，可标记做完、继续或顺延。", false));
                    return;
                }
                if (topic == 0)
                {
                    content.Children.Add(ToolPane.Label("哪些时段开始的工作，后来标记为做完？", true));
                    foreach (var time in data.Times)
                        PatternBar(content, time.Name, time.Done, time.Marked, time.Total + " 轮  ·  做完 " + time.Done + " / 已填 " + time.Marked);
                    PatternFoot(content, data.TimeFinding(), "按每轮开工时间分组。未填结果不参与比例，结果由本人填写。不同任务难度会影响比较。");
                }
                else if (topic == 1)
                {
                    content.Children.Add(ToolPane.Label("一项工作通常要多久？哪些容易低估？", true));
                    foreach (var cat in data.Categories)
                    {
                        var card = new StackPanel();
                        var line = new DockPanel();
                        var median = ToolPane.Label(cat.Durations.Count > 0 ? "中位用时 " + FocusPatterns.Mins(cat.Median) : "暂无完整任务", false);
                        DockPanel.SetDock(median, Dock.Right);line.Children.Add(median);
                        line.Children.Add(ToolPane.Label(cat.Name + "  ·  " + cat.Durations.Count + " 项", true));card.Children.Add(line);
                        if (cat.Estimates.Count > 0)
                        {
                            card.Children.Add(ToolPane.Label("有估时 " + cat.Estimates.Count + " 项    平均预计 " + FocusPatterns.Mins(cat.Estimates.Average()) +
                                "    同组实计 " + FocusPatterns.Mins(cat.Costs.Average()) + "    超出 " + cat.Overruns.Count + " 项", false));
                            if (cat.Overruns.Count > 0)
                            {
                                var matches = new WrapPanel();var more = new Expander { Header = "查看超出预计的任务",Content = matches,Margin = new Thickness(0, 4, 0, 2) };
                                more.Expanded += delegate { if (matches.Children.Count == 0) foreach (var entry in cat.Overruns) AddRecordLink(pane, matches, entry); };
                                card.Children.Add(more);
                            }
                        }
                        content.Children.Add(PatternCard(card));
                    }
                    PatternFoot(content, data.EstimateFinding(), "只比较期间内完整、末轮标记做完的整项任务，按末轮类型归类，合并关联轮次。用开工时「预计用时」与计入工时比较，倒计时长度不充当任务估时。");
                }
                else if (topic == 2)
                {
                    content.Children.Add(ToolPane.Label("连续第几轮更常提前结束？", true));
                    foreach (var block in data.Chains)
                        PatternBar(content, block.Name, block.CutShort, block.Total, block.Total + " 轮  ·  提前收工 " + block.Early + "  ·  其他提前结束 " + block.Stopped);
                    PatternFoot(content, data.ChainFinding(), "同一天相邻两次工作倒计时，前一轮结束到后一轮开始间隔 0–10 分钟，计为连续。秒表会分开两组。比例为两类提前结束合计占比，无法判断疲劳或专注质量。");
                }
                else
                {
                    content.Children.Add(ToolPane.Label("明确顺延  ·  " + data.DeferredCount + " 轮", true));
                    content.Children.Add(ToolPane.Label("结束补记或工作记录的「工作结果」可标记「已顺延」。", false));
                    RepeatRows(pane, content, data.Deferred, "多次顺延的任务", "次顺延");
                    RepeatRows(pane, content, data.Carried, "接续两次以上的计划事项", "次接续");
                    PatternFoot(content, "本期补充 " + data.Extra + " 项，改名或取消 " + data.Changed + " 项。", "只统计同一关联任务。接续指上一轮未勾选、下一轮仍保留的事项，正常分轮也会接续。点事项可回看最后一轮。");
                }
            };
            string[] headings = {"开工时段","任务估时","连续节奏","顺延与接续"};
            for (int i = 0; i < headings.Length; i++)
            {
                int index = i;
                var tab = new RadioButton { Name = "PatternTab" + i,Content = headings[i],IsChecked = i == 0,GroupName = "Patterns",
                    Padding = new Thickness(4, 8, 4, 8),Style = (Style)window.FindResource("ModeTab") };
                tab.Checked += delegate { topic = index;paint(); };
                tabs.Children.Add(new Border { Background = UiTheme.Get("Soft"), CornerRadius = new CornerRadius(11), Child = tab, Padding = new Thickness(3), Margin = new Thickness(0, 0, 4, 0) });
            }
            refreshPatterns = delegate
            {
                DateTime end = DateTime.Today;
                int[] lengths ={7,30,90};
                int idx = Math.Max(0, range.SelectedIndex);
                DateTime first = idx < 3 ? end.AddDays(1 - lengths[idx]) : idx == 3 ? WorkStatistics.WeekStart(end) : new DateTime(end.Year, end.Month, 1);
                data = FocusPatterns.Build(work, Notes, first, end);
                dates.Text = first.ToString("yyyy.MM.dd") + " – " + end.ToString("MM.dd") + "   ·   有记录 " + data.ActiveDays + " 天";
                stats.Children.Clear();
                PatternNumber(stats, "完整工作轮次", data.Rounds + " 轮");
                PatternNumber(stats, "已填工作结果", data.Marked + " / " + data.Rounds);
                PatternNumber(stats, "去重后已勾选", data.Progress.Total == 0 ? (data.ReviewedPlans == 0 ? "待核对" : "—") : data.Progress.Checked + " / " + data.Progress.Total);
                paint();
            };
            range.SelectionChanged += delegate { refreshPatterns(); };
            pane.Status.Text = "仅本机分析 · 只用起止均在所选日期内、有计入工时且已结束的记录。";
            pane.Button(pane.Actions, "刷新", delegate { refreshPatterns(); }, false);
            pane.Button(pane.Actions, "本地周复盘", delegate { pane.View.Close(); OpenWeeklyReview(); }, false);
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);
            pane.View.Closed += delegate { patternsPane = null;refreshPatterns = null; };
            refreshPatterns();
            ShowTool(pane, false);
        }

        static Border PatternCard(FrameworkElement child)
        {
            return new Border {Background = UiTheme.Get("Field"),CornerRadius = new CornerRadius(11),
                Margin = new Thickness(0, 4, 4, 2),Padding = new Thickness(12, 6, 12, 8),Child = child};
        }

        static void PatternNumber(Panel panel, string label, string value)
        {
            var stack = new StackPanel();
            stack.Children.Add(ToolPane.Label(label, false));
            var amount = ToolPane.Label(value, true);amount.FontSize = 22;amount.Margin = new Thickness(0);stack.Children.Add(amount);
            panel.Children.Add(PatternCard(stack));
        }

        void PatternBar(Panel body, string name, int count, int total, string details)
        {
            var line = new DockPanel { Margin = new Thickness(1, 8, 0, 2) };
            var value = ToolPane.Label(FocusPatterns.Rate(count, total), true);
            value.MinWidth = 44;value.TextAlignment = TextAlignment.Right;
            DockPanel.SetDock(value, Dock.Right); line.Children.Add(value);
            var caption = ToolPane.Label(name, true); caption.MinWidth = 126; line.Children.Add(caption);
            line.Children.Add(ToolPane.Label(details, false));body.Children.Add(line);
            var bar = new ProgressBar { Minimum = 0,Maximum = Math.Max(1, total),Value = count, Height = 7, Margin = new Thickness(0, 0, 0, 7),
                Style = (Style)window.FindResource("LeafProgress") };
            System.Windows.Automation.AutomationProperties.SetName(bar, name + " " + details);body.Children.Add(bar);
        }

        static void PatternFoot(Panel body, string message, string how)
        {
            var line = ToolPane.Label(message, true);line.Name = "PatternFinding";
            body.Children.Add(PatternCard(line));
            var hint = ToolPane.Label(how, false);hint.Margin = new Thickness(0, 12, 0, 0);hint.LineHeight = 19;body.Children.Add(hint);
        }

        void RepeatRows(ToolPane pane, Panel body, List<FocusPatterns.Repeat> items, string name, string kind)
        {
            var list = new StackPanel();
            list.Children.Add(ToolPane.Label(name + "  ·  " + items.Count + " 项", true));
            foreach (var item in items.OrderByDescending(x => x.Count).ThenByDescending(x => x.Last.Started))
            {
                var link = pane.Button(list, item.Count + " " + kind + "    " + ShortPlanExcerpt(item.Name, 30), delegate
                {
                    var entry = Notes.Entries.FirstOrDefault(e => e.Id == item.Last.Id);
                    if (entry == null) { refreshPatterns(); return; }
                    pane.View.Close();OpenNote(entry);if (desktopShown) RestoreWindow();
                }, false);
                link.ToolTip = item.Name;
            }
            body.Children.Add(PatternCard(list));
        }
    }
}
