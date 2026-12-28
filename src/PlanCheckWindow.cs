// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        ToolPane planCheckPane;
        DateTime planCheckWeek;

        void OpenPlanCheck(DateTime day)
        {
            DateTime week = WorkStatistics.WeekStart(day);
            if (planCheckPane != null)
            {
                if (planCheckWeek == week) { ShowTool(planCheckPane, false); return; }
                planCheckPane.View.Close();
            }
            planCheckWeek = week;
            var pane = planCheckPane = new ToolPane(window, "核对工作计划", 595, 625);
            pane.View.Closed += delegate { planCheckPane = null; };
            TextBlock headline = ToolPane.Label("", true);
            headline.Name = "PlanCheckHeadline";
            pane.Body.Children.Add(headline);
            var tabs = ToolPane.Row(pane.Body);
            var list = new StackPanel();
            pane.Body.Children.Add(list);
            Action draw = null, commit = null;
            bool linking = PlanAssociation.Suggest(Notes.Entries, Notes.PlanRoundsForWeek(week)).Count > 0;
            var links = pane.Button(tabs, "关联重复轮次", delegate { linking = true; draw(); }, false);
            var items = pane.Button(tabs, "查看待确认事项", delegate { linking = false; draw(); }, false);
            var apply = pane.Button(pane.Actions, "", delegate { if (commit != null) commit(); }, true);
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);

            draw = delegate
            {
                var rounds = Notes.PlanRoundsForWeek(week);
                var actual = PlanProgress.Review(rounds, includeUnmarked: true);
                list.Children.Clear();
                headline.Text = week.ToString("MM-dd") + " 至 " + week.AddDays(6).ToString("MM-dd") +
                    "  ·  已勾选 " + actual.Checked + " / " + actual.Total + " 项";
                links.IsEnabled = !linking;
                items.IsEnabled = linking;
                if (linking)
                    commit = ShowSuggestedLinks(pane, list, apply, week, rounds, draw);
                else
                    commit = ShowUncheckedItems(pane, list, apply, week, rounds, actual, draw);
            };
            draw();
            ShowTool(pane, false);
        }

        Action ShowSuggestedLinks(ToolPane pane, StackPanel list, Button apply, DateTime week, IList<TaskEntry> rounds, Action redraw)
        {
            var suggestions = PlanAssociation.Suggest(Notes.Entries, rounds);
            var selected = new List<PlanAssociation>();
            var preview = ToolPane.Label("", true);
            preview.Name = "PlanMergePreview";
            list.Children.Add(preview);
            list.Children.Add(ToolPane.Label(suggestions.Count == 0 ? "这周没有发现可按同名、相同事项关联的旧轮次。" :
                "这些轮次任务名相同，且有相同的计划事项。请保留确实接着做的组，再关联。", false));
            Action showPreview = delegate
            {
                var after = PlanProgress.Review(rounds, PlanAssociation.Links(selected));
                preview.Text = selected.Count == 0 ? "" :
                    "关联后将显示 " + after.Checked + " / " + after.Total + " 项已勾选";
                preview.Visibility = selected.Count == 0 ? Visibility.Collapsed : Visibility.Visible;
                apply.Content = "关联所选轮次" + (selected.Count > 0 ? "（" + selected.Count + " 组）" : "");
                apply.IsEnabled = selected.Count > 0;
                pane.Status.Text = "";
            };
            foreach (var group in suggestions)
            {
                var card = PlanCheckCard(list);
                var pick = PlanCheckChoice(card, group.Title + " · " + group.Rounds.Length + " 轮", true);
                selected.Add(group);
                pick.Checked += delegate { selected.Add(group); showPreview(); };
                pick.Unchecked += delegate { selected.Remove(group); showPreview(); };
                card.Children.Add(ToolPane.Label(group.Rounds.First().Started.ToString("MM-dd HH:mm") + " 至 " +
                    group.Rounds.Last().Started.ToString("MM-dd HH:mm") + "  ·  涉及 " + group.Keys.Length + " 组原记录", false));
                card.Children.Add(ToolPane.Label("重复事项 · " + String.Join("、", group.RepeatedItems.Take(3).Select(t => ShortPlanExcerpt(t, 65))) +
                    (group.RepeatedItems.Length > 3 ? " 等 " + group.RepeatedItems.Length + " 项" : ""), false));
            }
            showPreview();
            return delegate
            {
                if (selected.Count == 0) return;
                var fresh = PlanAssociation.Suggest(Notes.Entries, Notes.PlanRoundsForWeek(week));
                if (selected.Any(s => !fresh.Any(s.Matches)))
                {
                    redraw();
                    pane.Status.Text = "有记录刚更新，请重新核对选择。";
                    return;
                }
                var links = PlanAssociation.Links(selected);
                var changed = selected.SelectMany(s => s.Rounds).Where(e => links.ContainsKey(e.RoundKey)).ToList();
                var previous = changed.ToDictionary(e => e, e => e.RoundGroupId);
                foreach (var entry in changed) entry.RoundGroupId = links[entry.RoundKey];
                if (!Save(store.Save))
                {
                    foreach (var pair in previous) pair.Key.RoundGroupId = pair.Value;
                    pane.Status.Text = "关联暂未保存，可重试。";
                    return;
                }
                RefreshAfterPlanCheck();
                redraw();
                pane.Status.Text = "所选轮次已关联。";
            };
        }

        Action ShowUncheckedItems(ToolPane pane, StackPanel list, Button apply, DateTime week, IList<TaskEntry> rounds, PlanProgress progress, Action redraw)
        {
            list.Children.Add(ToolPane.Label(progress.Unmarked.Count == 0 ? "这周已复盘的计划没有待确认事项。" :
                "选中你确认做完的事项，再统一补勾。可展开补记或查看原始轮次。", false));
            var selected = new Dictionary<PlanItemStatus, string>();
            Action setApply = delegate
            {
                apply.Content = "补勾所选事项" + (selected.Count > 0 ? "（" + selected.Count + " 项）" : "");
                apply.IsEnabled = selected.Count > 0;
                pane.Status.Text = "";
            };
            var byGroup = rounds.ToLookup(e => e.RoundKey, StringComparer.Ordinal);
            foreach (var group in progress.Unmarked.GroupBy(p => p.Round.RoundKey).OrderByDescending(g => g.Max(x => x.Round.Started)))
            {
                var card = PlanCheckCard(list);
                card.Children.Add(ToolPane.Label(group.First().Round.Title, true));
                var notes = byGroup[group.Key].OrderByDescending(e => e.Started).ToList();
                foreach (var pending in group.Reverse())
                {
                    string title = pending.Item.Text;
                    var pick = PlanCheckChoice(card, title, false);
                    pick.Checked += delegate { selected[pending] = title; setApply(); };
                    pick.Unchecked += delegate { selected.Remove(pending); setApply(); };
                }
                var detail = new StackPanel();
                var fold = new Expander { Header = "查看轮次与补记", Content = detail, Margin = new Thickness(0, 6, 0, 1) };
                fold.Expanded += delegate
                {
                    if (detail.Children.Count != 0) return;
                    foreach (var note in notes)
                    {
                        AddRecordLink(pane, detail, note);
                        if (!String.IsNullOrWhiteSpace(note.Result))
                            detail.Children.Add(ToolPane.Label(ShortPlanExcerpt(note.Result, 240), false));
                    }
                };
                card.Children.Add(fold);
            }
            setApply();
            return delegate
            {
                if (selected.Count == 0) return;
                var current = PlanProgress.Review(Notes.PlanRoundsForWeek(week), includeUnmarked: true);
                var open = new HashSet<PlanItem>(current.Unmarked.Select(p => p.Item));
                if (selected.Any(s => !open.Contains(s.Key.Item) || s.Key.Item.Text != s.Value))
                {
                    redraw();
                    pane.Status.Text = "有事项刚更新，请重新核对选择。";
                    return;
                }
                foreach (var item in selected.Keys) item.Item.Done = true;
                if (!Save(store.Save))
                {
                    foreach (var item in selected.Keys) item.Item.Done = false;
                    pane.Status.Text = "勾选暂未保存，可重试。";
                    return;
                }
                int count = selected.Count;
                RefreshAfterPlanCheck();
                redraw();
                pane.Status.Text = "已补勾 " + count + " 项。";
            };
        }

        void RefreshAfterPlanCheck()
        {
            UpdateNoteControls();
            UpdateFocusCaption(engine.Task);
            RefreshDigest();
            if (refreshWeeklyPane != null) refreshWeeklyPane();
        }

        static StackPanel PlanCheckCard(Panel parent)
        {
            var content = new StackPanel();
            parent.Children.Add(new Border { Background = Color("#EFF4EA"), CornerRadius = new CornerRadius(10),
                Child = content, Padding = new Thickness(11, 6, 11, 8), Margin = new Thickness(0, 5, 0, 2) });
            return content;
        }

        static CheckBox PlanCheckChoice(Panel parent, string label, bool value)
        {
            var box = new CheckBox { Content = ToolPane.Label(label, true), IsChecked = value,
                VerticalContentAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 1, 0, 2) };
            AutomationProperties.SetName(box, label);
            parent.Children.Add(box);
            return box;
        }

        static string ShortPlanExcerpt(string value, int limit)
        {
            if (value.Length <= limit) return value;
            int end = Char.IsHighSurrogate(value[limit - 1]) ? limit - 1 : limit;
            return value.Substring(0, end) + "…";
        }
    }
}
