// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        List<TaskEntry> GroupFor(TaskEntry entry)
        {
            // 允许只更正一轮工时。原组号相同但计划已不同的轮次，不应共用勾选和估时。
            return Notes.Entries.Where(e => e.RoundKey == entry.RoundKey && e.PlannerId == entry.PlannerId)
                .OrderBy(e => e.Started).ThenBy(e => e.Id, StringComparer.Ordinal).ToList();
        }

        static decimal? ReadMinutes(string input)
        {
            string value = (input ?? "").Trim().Replace(" ", "");
            if (value.Length == 0) return null;
            bool tomato = value.EndsWith("番茄", StringComparison.Ordinal) || value.EndsWith("番茄钟", StringComparison.Ordinal);
            if (tomato) value = value.Substring(0, value.IndexOf("番茄", StringComparison.Ordinal)).TrimEnd('个');
            else if (value.EndsWith("分钟", StringComparison.Ordinal)) value = value.Substring(0, value.Length - 2);
            decimal count;
            if (!Decimal.TryParse(value, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out count) ||
                count < 0 || count > 1000000m / (tomato ? 25 : 1))
                throw new ArgumentException("请填分钟数或番茄数，例如 40 或 1.5番茄。");
            return count * (tomato ? 25 : 1);
        }

        static string MinutesInput(decimal? value)
        {
            return value.HasValue ? value.Value.ToString("0.####", CultureInfo.InvariantCulture) : "";
        }

        bool IsCrossProjectGroup(IList<TaskEntry> group)
        {
            if (group == null || group.Count < 2) return false;
            var keys = new HashSet<string>(StringComparer.Ordinal);
            foreach (var round in group)
                keys.Add(Projects.ResolveProjectionKey(Projects.ProjectIdForNote(round.Id)));
            return keys.Count >= 2;
        }

        string GroupCaption(List<TaskEntry> group)
        {
            var progress = PlanProgress.Count(group);
            string counts = group.Count + " 轮 · " + (progress.Total == 0 ? "暂无有效计划项" :
                "已勾选 " + progress.Checked + " / " + progress.Total + " 项");
            var estimate = group.Select(e => e.TaskEstimateMinutes).FirstOrDefault(v => v.HasValue);
            return counts + (IsCrossProjectGroup(group) ? " · 多个项目" : "") +
                (estimate.HasValue ? " · 预计 " + MinutesInput(estimate) + " 分钟" : "") +
                " · 实计 " + JournalPages.Duration(work.GroupWorkTicks(group), true);
        }

        static void UpdatePlanChecklist(TaskEntry entry, IList<TaskEntry> group)
        {
            int index = group.IndexOf(entry);
            if (index < 0 || !entry.HasPlan) return;
            var before = PlanProgress.ResolveGroup(group.Take(index));
            var throughLast = PlanProgress.ResolveGroup(group);
            var earlier = new List<PlanItem>();
            foreach (var item in entry.Items)
            {
                PlanItemStatus status;
                TaskEntry checkedRound = null;
                if (item.Included && before.TryGetValue(item.Key, out status) && status.Done == true)
                {
                    earlier.Add(item);
                    checkedRound = status.CheckedRound;
                }
                else if (item.Included && !item.Done && throughLast.TryGetValue(item.Key, out status))
                    checkedRound = status.CheckedRound;
                item.ShowOtherRound(checkedRound == null ? 0 : group.IndexOf(checkedRound) + 1);
            }
            entry.SetEarlierCheckedItems(earlier);
        }

        void UpdateGroupProgress()
        {
            if (!NotesVisible || showingIdeas || editedNote == null) return;
            bool show = editedNote.Mode != TimerMode.Alarm;
            C<Border>("TaskProgressStrip").Visibility = show ? Visibility.Visible : Visibility.Collapsed;
            if (show)
            {
                var group = GroupFor(editedNote);
                UpdatePlanChecklist(editedNote, group);
                var progress = PlanProgress.Count(group);
                C<TextBlock>("GroupProgressText").Text = "任务累计 " + GroupCaption(group);
                var bar = C<ProgressBar>("TaskPlanProgress");
                bar.Visibility = progress.Total > 0 ? Visibility.Visible : Visibility.Collapsed;
                bar.Maximum = Math.Max(1, progress.Total); bar.Value = progress.Checked;
                var delta = C<TextBlock>("TaskEstimateDelta");
                var estimate = group.Select(e => e.TaskEstimateMinutes).FirstOrDefault(v => v.HasValue);
                bool budget = estimate.HasValue && estimate.Value > 0;
                delta.Visibility = budget ? Visibility.Visible : Visibility.Collapsed;
                if (budget)
                {
                    double difference = work.GroupWorkTicks(group) / (double)TimeSpan.TicksPerMinute - (double)estimate.Value;
                    delta.Text = Math.Abs(difference) < 0.01 ? "实计与预计相同" :
                        (difference > 0 ? "超出预计 " : group.Any(e => e.Outcome == NoteOutcome.Active) ? "预计还剩 " : "低于预计 ") +
                        JournalPages.Duration((long)(Math.Abs(difference) * TimeSpan.TicksPerMinute), false);
                }
                DrawRoundTimeline(group, false);
            }
        }

        bool PlanSaved(ToolPane pane)
        {
            MarkNoteDirty(); UpdateNoteControls(); RefreshDigest();
            if (refreshWeeklyPane != null) refreshWeeklyPane();
            bool saved = Save(store.Save);
            pane.Status.Text = saved ? "已保存" : "暂未写入磁盘，森时将重试。";
            return saved;
        }

        void OpenDraftBudget()
        {
            var pane = new ToolPane(window, "整项任务预计用时", 425, 332);
            var draft = settings.NextWork;
            string original = DraftIdentity();
            var input = pane.Field(pane.Body, "预计需要多久", MinutesInput(draft == null ? null : draft.TaskEstimateMinutes), false);
            pane.Body.Children.Add(ToolPane.Label("填 50 表示 50 分钟，填 2番茄 也表示 50 分钟。每一轮仍按计时页所选时长运行。", false));
            pane.Button(pane.Actions, "保存", delegate
            {
                if (DraftIdentity() != original || !Notes.Enabled || (engine.IsActive && !engine.IsBreak))
                { pane.Status.Text = "下一项已有变化，请重新打开。"; return; }
                decimal? value;
                try { value = ReadMinutes(input.Text); } catch (ArgumentException ex) { pane.Status.Text = ex.Message; return; }
                if (value.HasValue || settings.NextWork != null) PrepareWork().TaskEstimateMinutes = value;
                dirty = true; UpdateView();
                if (Save(store.Save)) pane.View.Close();
                else { original = DraftIdentity(); pane.Status.Text = "暂未写入磁盘，可再次保存。"; }
            }, true);
            pane.Button(pane.Actions, "取消", pane.View.Close, false);
            ShowTool(pane, false);
        }

        void OpenPlanManager(TaskEntry entry, bool fromReminder = false)
        {
            if (!Notes.Entries.Contains(entry)) return;
            var pane = new ToolPane(window, "任务进度与计划", 568, 565);
            // 休息到点时中央框会关闭，独立的计划窗口可继续编辑。
            pane.View.Topmost = fromReminder || window.Topmost;
            Action draw = null;
            var addBody = new StackPanel();
            var addFold = new Expander { Name = "AddPlanFold", Header = "补充事项", IsExpanded = !entry.HasPlan,
                Content = addBody, Foreground = Color("#406753"), Margin = new Thickness(0, 6, 0, 6) };
            var addText = pane.Field(addBody, "每行一项，开工时的原文会保留", "", true);
            addText.Name = "ExtraPlanItems";
            addText.MaxLength = TaskNotebook.PlanLimit;
            addText.Height = 80;
            var addAction = pane.Button(addBody, "添加到本轮", delegate
            {
                if (!Notes.Entries.Contains(entry)) { pane.Status.Text = "原记录已移除。"; return; }
                try { entry.AppendPlanItems(addText.Text); }
                catch (ArgumentException ex) { pane.Status.Text = ex.Message; return; }
                addText.Clear();
                addFold.IsExpanded = false;
                engine.UpdateTaskName(entry);
                PlanSaved(pane);
                draw();
            }, true);
            addAction.IsEnabled = false;
            addText.TextChanged += delegate { addAction.IsEnabled = !String.IsNullOrWhiteSpace(addText.Text); };
            draw = delegate
            {
                pane.Body.Children.Clear();
                if (!Notes.Entries.Contains(entry)) { pane.Status.Text = "这条工作记录已移除。"; return; }
                var group = GroupFor(entry);
                pane.Body.Children.Add(ToolPane.Label(entry.Title, true));
                pane.Body.Children.Add(ToolPane.Label(GroupCaption(group), false));
                pane.Body.Children.Add(addFold);
                if (fromReminder) AddPlanRows(pane, entry, draw);
                var estimate = group.Select(e => e.TaskEstimateMinutes).FirstOrDefault(v => v.HasValue);
                var input = pane.Field(pane.Body, "整项任务预计用时（选填）", MinutesInput(estimate), false);
                input.Name = "TaskBudget"; input.ToolTip = "填写分钟或番茄数，例如 50 或 2番茄";
                var line = ToolPane.Row(pane.Body);
                pane.Button(line, "保存预计用时", delegate
                {
                    if (!Notes.Entries.Contains(entry)) { draw(); return; }
                    decimal? minutes;
                    try { minutes = ReadMinutes(input.Text); } catch (ArgumentException ex) { pane.Status.Text = ex.Message; return; }
                    var current = GroupFor(entry);
                    if (!current.SequenceEqual(group) || current.Select(e => e.TaskEstimateMinutes).FirstOrDefault(v => v.HasValue) != estimate)
                    { pane.Status.Text = "任务关联或用时已更新，请核对后再保存。"; draw(); return; }
                    foreach (var round in current) round.TaskEstimateMinutes = null;
                    current[0].TaskEstimateMinutes = minutes;
                    var scheduled = settings.Planner.Find(entry.PlannerId);
                    if (scheduled != null) scheduled.Estimate = minutes;
                    PlanSaved(pane); draw();
                }, false);
                line.Children.Add(ToolPane.Label("例：50 分钟 或 2番茄。每个番茄按 25 分钟折算。", false));
                if (!fromReminder) AddPlanRows(pane, entry, draw);
                AddRoundChoices(pane, entry, group, draw);
            };
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);
            draw(); ShowTool(pane, false);
        }

        void AddPlanRows(ToolPane pane, TaskEntry entry, Action redraw)
        {
            if (!entry.HasPlan) return;
            pane.Body.Children.Add(ToolPane.Label("本轮事项", true));
            foreach (var item in entry.Items)
            {
                var row = new DockPanel { Margin = new Thickness(0, 2, 0, 2) };
                var edit = pane.Button(row, "调整", delegate { OpenItemEditor(entry, item, redraw, pane.View.Topmost); }, false);
                DockPanel.SetDock(edit, Dock.Right);
                string time = (item.Change.Estimate.HasValue ? " · 预计 " + MinutesInput(item.Change.Estimate) + " 分" : "") +
                              (item.Change.Actual.HasValue ? " · 自填实际 " + MinutesInput(item.Change.Actual) + " 分" : "");
                row.Children.Add(ToolPane.Label((item.Done ? "✓ " : "") + item.Display + time, false));
                pane.Body.Children.Add(row);
            }
        }

        void OpenItemEditor(TaskEntry entry, PlanItem item, Action redraw, bool topmost)
        {
            var pane = new ToolPane(window, "调整计划事项", 456, 486);
            pane.View.Topmost = topmost;
            pane.Body.Children.Add(ToolPane.Label((item.Added ? "补充时写下 · " : "开始时写下 · ") + item.Original, false));
            string original = LocalFiles.Json(item.Change);
            var name = pane.Field(pane.Body, "事项名称", item.Text, false); name.MaxLength = TaskNotebook.PlanLimit;
            var estimate = pane.Field(pane.Body, "预计用时（分钟或番茄，选填）", MinutesInput(item.Change.Estimate), false);
            var actual = pane.Field(pane.Body, "本轮实际用时（自填，选填）", MinutesInput(item.Change.Actual), false);
            var cancelled = ToolPane.Check(pane.Body, "取消此项，移出进度统计", !item.Included);
            pane.Button(pane.Actions, "保存事项", delegate
            {
                if (!Notes.Entries.Contains(entry)) { pane.Status.Text = "原记录已移除。"; return; }
                if (LocalFiles.Json(item.Change) != original)
                { pane.Status.Text = "事项刚在其他窗口更新，请重新打开核对。"; return; }
                try { entry.Adjust(item.Index, name.Text, cancelled.IsChecked == true, ReadMinutes(estimate.Text), ReadMinutes(actual.Text)); }
                catch (ArgumentException ex) { pane.Status.Text = ex.Message; return; }
                bool saved = PlanSaved(pane); redraw();
                if (saved) pane.View.Close(); else original = LocalFiles.Json(item.Change);
            }, true);
            pane.Button(pane.Actions, "返回", pane.View.Close, false);
            ShowTool(pane, false);
        }

        void AddRoundChoices(ToolPane pane, TaskEntry entry, List<TaskEntry> group, Action redraw)
        {
            string entryProj = Projects.ResolveProjectionKey(Projects.ProjectIdForNote(entry.Id));
            var candidates = Notes.Entries.Where(e => e.Mode != TimerMode.Alarm && e.RoundKey != entry.RoundKey &&
                e.PlannerId == entry.PlannerId &&
                e.Title == entry.Title && (entry.ExplicitName || entry.Title != TaskEntry.ModeLabel(entry.Mode) + "任务") &&
                String.Equals(Projects.ResolveProjectionKey(Projects.ProjectIdForNote(e.Id)), entryProj, StringComparison.Ordinal))
                .GroupBy(e => e.RoundKey).Select(g => g.OrderByDescending(e => e.Started).First())
                .OrderByDescending(e => e.Started).ToList();
            if (candidates.Count == 0 && group.Count == 1) return;
            var actions = new StackPanel();
            var fold = new Expander { Header = "关联同名轮次", Content = actions, Margin = new Thickness(0, 9, 0, 0) };
            pane.Body.Children.Add(fold);
            if (candidates.Count > 0)
            {
                var labels = candidates.Select(e => e.Started.ToString("yyyy-MM-dd HH:mm") + " · " + e.CategoryName + " · " + GroupFor(e).Count + " 轮").ToArray();
                var picker = ToolPane.Choices(actions, "选择要并入本任务的轮次", labels, 0);
                pane.Button(actions, "将所选轮次并入本任务", delegate
                {
                    if (!Notes.Entries.Contains(entry) || picker.SelectedIndex < 0) return;
                    var other = candidates[picker.SelectedIndex];
                    if (!Notes.Entries.Contains(other) || other.Title != entry.Title || other.RoundKey == entry.RoundKey ||
                        GroupFor(entry).Concat(GroupFor(other)).Any(e=>e.PlannerId!=entry.PlannerId)) { redraw(); return; }
                    var joining = GroupFor(other);
                    foreach (var round in GroupFor(entry).Concat(joining)) round.SeparateRound = false;
                    foreach (var round in joining) round.RoundGroupId = entry.RoundKey;
                    PlanSaved(pane); redraw();
                }, false);
            }
            if (group.Count > 1)
                pane.Button(actions, "将本轮单独记录", delegate {
                    if (!Notes.Entries.Contains(entry)) return;
                    entry.RoundGroupId = Guid.NewGuid().ToString("N"); entry.PreviousRoundId = null; entry.SeparateRound = true;
                    PlanSaved(pane); redraw();
                }, false);
        }
    }
}
