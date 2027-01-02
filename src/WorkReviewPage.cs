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
        ComboBox popupAchievement;
        ToolPane weeklyPane;
        Action refreshWeeklyPane;
        bool batchMode;
        bool bindingProjectFilter;
        readonly List<BatchRoundRow> batchRows = new List<BatchRoundRow>();

        sealed class BatchRoundRow : System.ComponentModel.INotifyPropertyChanged
        {
            internal TaskEntry Entry;
            internal bool IsAlreadyAssigned;
            bool selected;
            public bool IsSelected
            {
                get { return selected; }
                set
                {
                    if (selected == value) return;
                    selected = value;
                    if (PropertyChanged != null) PropertyChanged(this, new System.ComponentModel.PropertyChangedEventArgs("IsSelected"));
                    if (SelectionChanged != null) SelectionChanged();
                }
            }
            internal Action SelectionChanged;
            public string Title { get; set; }
            public string Meta { get; set; }
            public string ProjectTag { get; set; }
            public string FullTooltip { get; set; }
            public event System.ComponentModel.PropertyChangedEventHandler PropertyChanged;
        }

        void WireReviewActions()
        {
            WireHistoryControls();
            C<TextBox>("NoteSearch").TextChanged += delegate { RefreshNoteList(); };
            foreach (string name in new[] { "FilterAll", "FilterToday", "FilterWeek", "FilterPending", "FilterRecent7", "FilterCustomRange" })
            {
                var radio = C<RadioButton>(name);
                if (radio != null) radio.Checked += delegate { RefreshNoteList(); };
            }
            var fromDate = C<DatePicker>("FilterFromDate");
            var toDate = C<DatePicker>("FilterToDate");
            if (fromDate != null && toDate != null)
            {
                fromDate.SelectedDate = DateTime.Today.AddDays(-6);
                toDate.SelectedDate = DateTime.Today;
                fromDate.SelectedDateChanged += delegate { if (C<RadioButton>("FilterCustomRange").IsChecked == true) RefreshNoteList(); };
                toDate.SelectedDateChanged += delegate { if (C<RadioButton>("FilterCustomRange").IsChecked == true) RefreshNoteList(); };
            }
            var projFilter = C<ComboBox>("RecordProjectFilter");
            if (projFilter != null)
            {
                projFilter.SelectionChanged += delegate
                {
                    if (bindingProjectFilter) return;
                    var picked = projFilter.SelectedItem as ProjectFilterOption;
                    SetSharedProjectFilter(picked == null ? null : picked.Key, false, true);
                    RefreshNoteList();
                };
            }
            var manageBtn = C<Button>("NotesManageProjects");
            if (manageBtn != null) manageBtn.Click += delegate { OpenProjectManagerDialog(); };
            var batchBtn = C<Button>("NotesBatchRetag");
            if (batchBtn != null)
            {
                batchBtn.Click += delegate
                {
                    if (Projects.IsFutureSchemaReadOnly) { Feedback("项目数据处于高版本只读保护，无法批量归类。", true); return; }
                    batchMode = !batchMode;
                    RefreshNoteList();
                };
            }
            var batchExit = C<Button>("BatchExitButton");
            if (batchExit != null) batchExit.Click += delegate { batchMode = false; RefreshNoteList(); };
            var batchUnassigned = C<Button>("BatchSelectUnassigned");
            if (batchUnassigned != null) batchUnassigned.Click += delegate { foreach (var r in batchRows) r.IsSelected = !r.IsAlreadyAssigned; UpdateBatchRetagBar(); };
            var batchAll = C<Button>("BatchSelectAll");
            if (batchAll != null) batchAll.Click += delegate { foreach (var r in batchRows) r.IsSelected = true; UpdateBatchRetagBar(); };
            var batchNone = C<Button>("BatchSelectNone");
            if (batchNone != null) batchNone.Click += delegate { foreach (var r in batchRows) r.IsSelected = false; UpdateBatchRetagBar(); };
            var batchPreview = C<Button>("BatchPreviewButton");
            if (batchPreview != null)
            {
                batchPreview.Click += delegate
                {
                    var chosen = batchRows.Where(r => r.IsSelected).Select(r => r.Entry).ToList();
                    OpenBatchRetagPreviewDialog(chosen, null, delegate { batchMode = false; RefreshNoteList(); });
                };
            }
            var batchUndo = C<Button>("BatchUndoButton");
            if (batchUndo != null) batchUndo.Click += delegate { UndoLastBatchRetag(); };
            var jumpForest = C<Button>("NotesJumpToForest");
            if (jumpForest != null)
            {
                jumpForest.Click += delegate
                {
                    string fromDay, toDay;
                    ResolveNoteDateRange(out fromDay, out toDay);
                    string targetDay = toDay ?? LocalFiles.Day(DateTime.Today);
                    string pid = (selectedProjectFilterKey == null || selectedProjectFilterKey == ProjectProjection.UncategorizedKey || selectedProjectFilterKey == ProjectProjection.UnknownKey)
                        ? "" : selectedProjectFilterKey;
                    OpenWalkForProject(pid, targetDay, true);
                };
            }
            var exportProj = C<Button>("NotesExportProject");
            if (exportProj != null)
            {
                exportProj.Click += delegate
                {
                    string fromDay, toDay;
                    ResolveNoteDateRange(out fromDay, out toDay);
                    OpenProjectExportDialog(selectedProjectFilterKey, fromDay, toDay);
                };
            }
            var conflictsBtn = C<Button>("NotesProjectConflicts");
            if (conflictsBtn != null) conflictsBtn.Click += delegate { OpenProjectConflictsDialog(); };
            var collapse = C<CheckBox>("CollapseNoteRounds");
            collapse.IsChecked = settings.CollapseNoteRounds;
            collapse.Click += delegate
            {
                settings.CollapseNoteRounds = collapse.IsChecked == true;
                dirty = true;
                RefreshNoteList(); Save();
            };
            C<ComboBox>("NoteAchievement").ItemsSource = TaskEntry.ResultLabels;
            C<ComboBox>("NoteAchievement").SelectionChanged += delegate {
                if (!bindingNote) SetAchievement(editedNote, C<ComboBox>("NoteAchievement").SelectedIndex);
            };
            C<CheckBox>("ShowFocusPlan").IsChecked = !settings.HideFocusPlan;
            C<CheckBox>("ShowFocusPlan").Click += delegate {
                settings.HideFocusPlan = C<CheckBox>("ShowFocusPlan").IsChecked != true;
                UpdateFocusCaption(engine.Task); Save();
            };
            C<Button>("ContinueNote").Click += delegate { if (editedNote != null) PrepareAnotherRound(editedNote); };
            C<Button>("RelatedRounds").Click += delegate { if (editedNote != null) ShowRelatedRounds(editedNote); };
            C<Button>("OpenWeekReview").Click += delegate { OpenWeeklyReview(); };
            C<Button>("OpenInsights").Click += delegate { OpenPatterns(); };
            C<Button>("OpenPlanCheck").Click += delegate { OpenPlanCheck(DateTime.Today); };
            foreach (string field in new[] { "NoteName", "NoteResult" })
                C<TextBox>(field).LostKeyboardFocus += delegate { Dispatch(RefreshFilteredReview); };
        }

        void SetAchievement(TaskEntry entry, int value)
        {
            if (entry == null || entry.Mode == TimerMode.Alarm || entry.Outcome == NoteOutcome.Active ||
                !Notes.Entries.Contains(entry) || value < 0 || value >= TaskEntry.ResultLabels.Length || value == (int)entry.Achievement) return;
            entry.Achievement = (WorkResult)value;
            UpdatePlannedOutcome(entry);
            if (editedNote == entry) C<ComboBox>("NoteAchievement").SelectedIndex = value;
            if (popupNote == entry && popupAchievement != null) popupAchievement.SelectedIndex = value;
            if (popupNote == entry && popupContinue != null)
            {
                popupContinue.Visibility = entry.Achievement == WorkResult.Continue ? Visibility.Visible : Visibility.Collapsed;
                if (refreshPopupNote != null) refreshPopupNote();
            }
            MarkNoteDirty(); Save(); RefreshDigest(); RefreshLastRound(entry); RefreshTimelineLine(entry);
            if (refreshWeeklyPane != null) refreshWeeklyPane();
            if (refreshPatterns != null) refreshPatterns();
        }

        void RefreshFilteredReview()
        {
            if (NotesVisible && !showingIdeas && (C<TextBox>("NoteSearch").Text.Length != 0 || C<RadioButton>("FilterPending").IsChecked == true))
                RefreshNoteList();
        }

        void SyncRecordProjectFilterCombo()
        {
            var row = C<DockPanel>("NotesProjectFilterRow");
            var combo = C<ComboBox>("RecordProjectFilter");
            if (row == null || combo == null) return;
            row.Visibility = ProjectEntryVisible ? Visibility.Visible : Visibility.Collapsed;
            if (!ProjectEntryVisible)
            {
                batchMode = false;
                return;
            }
            var options = BuildProjectFilterOptions(true);
            bindingProjectFilter = true;
            try
            {
                combo.ItemsSource = options;
                int idx = options.FindIndex(o => String.Equals(o.Key, selectedProjectFilterKey, StringComparison.Ordinal));
                combo.SelectedIndex = idx >= 0 ? idx : 0;
                if (idx < 0) selectedProjectFilterKey = null;
            }
            finally { bindingProjectFilter = false; }
        }

        void ResolveNoteDateRange(out string fromDay, out string toDay)
        {
            DateTime today = DateTime.Today;
            if (C<RadioButton>("FilterToday").IsChecked == true)
            {
                fromDay = toDay = LocalFiles.Day(today);
            }
            else if (C<RadioButton>("FilterWeek").IsChecked == true)
            {
                DateTime monday = WorkStatistics.WeekStart(today);
                fromDay = LocalFiles.Day(monday);
                toDay = LocalFiles.Day(monday.AddDays(6));
            }
            else if (C<RadioButton>("FilterRecent7") != null && C<RadioButton>("FilterRecent7").IsChecked == true)
            {
                fromDay = LocalFiles.Day(today.AddDays(-6));
                toDay = LocalFiles.Day(today);
            }
            else if (C<RadioButton>("FilterCustomRange") != null && C<RadioButton>("FilterCustomRange").IsChecked == true)
            {
                DateTime f = (C<DatePicker>("FilterFromDate").SelectedDate ?? today.AddDays(-6)).Date;
                DateTime t = (C<DatePicker>("FilterToDate").SelectedDate ?? today).Date;
                if (t < f) { var tmp = f; f = t; t = tmp; }
                fromDay = LocalFiles.Day(f);
                toDay = LocalFiles.Day(t);
            }
            else
            {
                fromDay = null;
                toDay = null;
            }
        }

        void UpdateNotesProjectSummaryCard(string fromDay, string toDay)
        {
            var card = C<Border>("NotesProjectSummaryCard");
            if (card == null) return;
            if (!ProjectEntryVisible || selectedProjectFilterKey == null)
            {
                card.Visibility = Visibility.Collapsed;
                return;
            }
            card.Visibility = Visibility.Visible;
            var proj = GetProjectProjection();
            var summary = proj.Summarize(selectedProjectFilterKey, fromDay, toDay);
            var unknown = proj.Summarize(ProjectProjection.UnknownKey, fromDay, toDay);

            var symBlock = C<TextBlock>("NotesProjectSummarySymbol");
            var titleBlock = C<TextBlock>("NotesProjectSummaryTitle");
            ProjectItem item = Projects.Find(selectedProjectFilterKey);
            if (item != null)
            {
                symBlock.Text = ProjectSymbolText(item.SymbolIndex);
                symBlock.Foreground = ProjectBrush(item.ColorIndex);
                symBlock.Visibility = Visibility.Visible;
                titleBlock.Text = ProjectDisplayName(item.Id, true);
                titleBlock.ToolTip = ProjectDisplayName(item.Id, true);
            }
            else
            {
                symBlock.Visibility = Visibility.Collapsed;
                titleBlock.Text = ProjectProjection.DisplayLabel(Projects, selectedProjectFilterKey);
                titleBlock.ToolTip = titleBlock.Text;
            }

            string scopeText = fromDay == null ? "全部日期" : (fromDay == toDay ? fromDay : fromDay + " 至 " + toDay);
            string treePart = summary.ParticipatedTrees > 0
                ? "参与 " + summary.ParticipatedTrees + " 棵树" + (summary.CoCultivatedTrees > 0 ? "（含共同培育 " + summary.CoCultivatedTrees + " 棵）" : "")
                : "范围内新成树 0 棵";
            C<TextBlock>("NotesProjectSummaryStats").Text = scopeText + "  ·  有效工时 " + JournalPages.Duration(summary.WorkTicks, false) +
                "  ·  活跃 " + summary.ActiveDays + " 天  ·  " + treePart;

            var cats = new List<string>();
            for (int i = 0; i < WorkStatistics.CategoryNames.Length; i++)
                if (summary.CategoryTicks[i] > 0) cats.Add(WorkStatistics.CategoryNames[i] + " " + JournalPages.Duration(summary.CategoryTicks[i], true));
            string sub = cats.Count > 0 ? "类型分布：" + String.Join(" · ", cats) : "树数不用于反算项目工时；下一棵树进度属于全林（余量 " + JournalPages.Duration(proj.GlobalCarryTicks, true) + "）。";
            if (unknown.WorkTicks > 0 && selectedProjectFilterKey != ProjectProjection.UnknownKey)
                sub += "  |  另有未定位／历史信息不足时间 " + JournalPages.Duration(unknown.WorkTicks, true);
            C<TextBlock>("NotesProjectSummarySub").Text = sub;

            var conflictBtn = C<Button>("NotesProjectConflicts");
            if (conflictBtn != null)
            {
                conflictBtn.Visibility = proj.ProjectConflicts.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
                if (proj.ProjectConflicts.Count > 0)
                    conflictBtn.Content = "核对重叠（" + proj.ProjectConflicts.Count + "）";
            }
        }

        void UpdateBatchRetagBar()
        {
            var bar = C<Border>("BatchRetagBar");
            if (bar == null) return;
            bool hasUndo = lastBatchUndo != null && !Projects.IsFutureSchemaReadOnly;
            bar.Visibility = (batchMode || hasUndo) && ProjectEntryVisible ? Visibility.Visible : Visibility.Collapsed;
            var exitBtn = C<Button>("BatchExitButton");
            var actions = C<WrapPanel>("BatchSelectActions");
            var previewBtn = C<Button>("BatchPreviewButton");
            var undoBtn = C<Button>("BatchUndoButton");
            var countText = C<TextBlock>("BatchSelectedCount");
            if (batchMode)
            {
                int count = batchRows.Count(r => r.IsSelected);
                countText.Text = "已展开筛选范围内的实际轮次 · 已选 " + count + " / " + batchRows.Count + " 轮";
                exitBtn.Visibility = Visibility.Visible;
                actions.Visibility = Visibility.Visible;
                previewBtn.Visibility = Visibility.Visible;
                previewBtn.IsEnabled = count > 0;
            }
            else
            {
                countText.Text = "刚刚完成了批量归类，可安全一步撤销。";
                exitBtn.Visibility = Visibility.Collapsed;
                actions.Visibility = Visibility.Collapsed;
                previewBtn.Visibility = Visibility.Collapsed;
            }
            undoBtn.Visibility = hasUndo ? Visibility.Visible : Visibility.Collapsed;
            var batchToggle = C<Button>("NotesBatchRetag");
            if (batchToggle != null) batchToggle.Content = batchMode ? "完成批量" : "批量归类";
        }

        void RefreshNoteList()
        {
            if (!NotesVisible || showingIdeas) return;
            string query = C<TextBox>("NoteSearch").Text.Trim();
            DateTime day = DateTime.Today, monday = WorkStatistics.WeekStart(day);
            bool customRange = C<RadioButton>("FilterCustomRange") != null && C<RadioButton>("FilterCustomRange").IsChecked == true;
            var customPanel = C<WrapPanel>("CustomRangePanel");
            if (customPanel != null) customPanel.Visibility = customRange ? Visibility.Visible : Visibility.Collapsed;

            IEnumerable<TaskEntry> entries = Notes.Entries;
            if (C<RadioButton>("FilterToday").IsChecked == true) entries = entries.Where(e => e.Started.Date == day);
            if (C<RadioButton>("FilterWeek").IsChecked == true) entries = entries.Where(e => e.Started.Date >= monday && e.Started.Date < monday.AddDays(7));
            if (C<RadioButton>("FilterRecent7") != null && C<RadioButton>("FilterRecent7").IsChecked == true)
                entries = entries.Where(e => e.Started.Date >= day.AddDays(-6) && e.Started.Date <= day);
            if (customRange)
            {
                DateTime from = (C<DatePicker>("FilterFromDate").SelectedDate ?? day.AddDays(-6)).Date;
                DateTime to = (C<DatePicker>("FilterToDate").SelectedDate ?? day).Date;
                if (to < from) { var tmp = from; from = to; to = tmp; }
                entries = entries.Where(e => e.Started.Date >= from && e.Started.Date <= to);
            }
            if (C<RadioButton>("FilterPending").IsChecked == true) entries = entries.Where(e => e.CanReview && !e.Reviewed);
            int category = C<ComboBox>("RecordCategoryFilter").SelectedIndex - 1;
            if (category >= 0)
            {
                if (category == CategoriesWithUntracked.Length) entries = entries.Where(e => e.Mode == TimerMode.Alarm);
                else
                {
                    int target = category == WorkStatistics.CategoryNames.Length ? WorkStatistics.Untracked : category;
                    entries = entries.Where(e => e.Mode != TimerMode.Alarm && e.EffectiveCategory == target);
                }
            }
            if (ProjectEntryVisible && selectedProjectFilterKey != null)
            {
                string targetKey = selectedProjectFilterKey;
                entries = entries.Where(e =>
                {
                    if (e.Mode == TimerMode.Alarm) return false;
                    string raw = Projects.ProjectIdForNote(e.Id);
                    string resolved = Projects.ResolveProjectionKey(raw);
                    return String.Equals(resolved, targetKey, StringComparison.Ordinal);
                });
            }
            if (query.Length > 0)
                entries = entries.Where(e => ContainsQuery(e.Title, query) || ContainsQuery(e.Plan, query) || ContainsQuery(e.Result, query) ||
                    e.Items.Any(i => (i.Added || i.Text != i.Original) && ContainsQuery(i.Text, query)));

            string fromDay, toDay;
            ResolveNoteDateRange(out fromDay, out toDay);
            UpdateNotesProjectSummaryCard(fromDay, toDay);

            var matching = entries.Reverse().ToList();
            bool effectiveCollapse = settings.CollapseNoteRounds && !batchMode;
            var visible = matching;
            if (effectiveCollapse)
            {
                visible = matching.OrderByDescending(e => e.Started).GroupBy(e => e.RoundKey, StringComparer.Ordinal).Select(group =>
                {
                    var latest = group.First();
                    latest.UpdateListRounds(group.Count());
                    return latest;
                }).ToList();
            }
            else foreach (var entry in visible) entry.UpdateListRounds(1);
            C<TextBlock>("NoteScope").Text = C<RadioButton>("FilterToday").IsChecked == true ? "今日任务" :
                C<RadioButton>("FilterWeek").IsChecked == true ? "本周任务" :
                C<RadioButton>("FilterRecent7") != null && C<RadioButton>("FilterRecent7").IsChecked == true ? "近 7 天任务" :
                customRange ? "所选日期任务" :
                C<RadioButton>("FilterPending").IsChecked == true ? "待复盘" : "计时任务";
            C<TextBlock>("NoteSearchHint").Visibility = query.Length == 0 ? Visibility.Visible : Visibility.Collapsed;
            C<TextBlock>("NoteCount").Text = effectiveCollapse ? visible.Count + " 项 · " + matching.Count + " 轮" : visible.Count + " 次";
            bool emptySearch = visible.Count == 0 && Notes.Entries.Count != 0;
            C<TextBlock>("NoNotesTitle").Text = emptySearch ? "没有匹配的记录" : "还没有任务记录";
            if (emptySearch) C<TextBlock>("NoNotesHint").Text = "试试其他关键词，或切换到「全部」。";

            var noteList = C<ListBox>("NoteList");
            var batchList = C<ListBox>("BatchNoteList");
            if (batchMode && ProjectEntryVisible)
            {
                var prevChecked = new HashSet<string>(batchRows.Where(r => r.IsSelected).Select(r => r.Entry.Id), StringComparer.Ordinal);
                bool initialFill = batchRows.Count == 0;
                batchRows.Clear();
                foreach (var entry in matching.Where(e => e.Mode != TimerMode.Alarm))
                {
                    string pid = Projects.ProjectIdForNote(entry.Id);
                    bool assigned = !String.IsNullOrEmpty(pid);
                    var row = new BatchRoundRow
                    {
                        Entry = entry,
                        IsAlreadyAssigned = assigned,
                        Title = entry.Title,
                        Meta = entry.Started.ToString("yyyy-MM-dd HH:mm") + "  ·  " + entry.CategoryName + "  ·  " + JournalPages.Duration(entry.WorkTicks, true),
                        ProjectTag = assigned ? "当前项目：" + ProjectDecoratedName(pid, true) + "（已归类）" : "当前项目：未归类",
                        FullTooltip = entry.Title + "\n" + (assigned ? ProjectDisplayName(pid, true) : "未归类"),
                        SelectionChanged = UpdateBatchRetagBar
                    };
                    // 首屏默认只选未归类；已归其他项目的记录必须用户另行勾选。
                    row.IsSelected = initialFill ? !assigned : prevChecked.Contains(entry.Id);
                    batchRows.Add(row);
                }
                if (batchList != null)
                {
                    batchList.ItemsSource = null;
                    batchList.ItemsSource = batchRows;
                    batchList.Visibility = Visibility.Visible;
                }
                noteList.Visibility = Visibility.Collapsed;
            }
            else
            {
                batchRows.Clear();
                if (batchList != null) { batchList.ItemsSource = null; batchList.Visibility = Visibility.Collapsed; }
                noteList.Visibility = Visibility.Visible;
            }
            UpdateBatchRetagBar();

            var detail = matching.Contains(editedNote) ? editedNote : visible.FirstOrDefault();
            var selected = effectiveCollapse && detail != null ? visible.First(e => e.RoundKey == detail.RoundKey) : detail;
            bool rowsChanged = noteList.ItemsSource == null || !noteList.Items.Cast<TaskEntry>().SequenceEqual(visible);
            if (rowsChanged || noteList.SelectedItem != selected)
            {
                bindingNote = true;
                try
                {
                    if (rowsChanged) noteList.ItemsSource = visible;
                    noteList.SelectedItem = selected;
                }
                finally { bindingNote = false; }
            }
            if (editedNote != detail || C<ContentControl>("NoteChecklist").Content != detail) ShowNote(detail);
            else UpdateNoteDetails();
        }

        static bool ContainsQuery(string text, string query)
        {
            return !String.IsNullOrEmpty(text) && text.IndexOf(query, StringComparison.OrdinalIgnoreCase) >= 0;
        }

        bool HasPreparedDraft()
        {
            return settings.NextWork != null || !String.IsNullOrWhiteSpace(settings.DraftTaskName) ||
                (Notes.Enabled && !Notes.HidePlan && !String.IsNullOrWhiteSpace(Notes.DraftPlan)) ||
                (settings.DraftProjectChoice != null && settings.DraftProjectChoice.IsExplicitUserSelection);
        }

        string DraftIdentity()
        {
            return LocalFiles.Json(settings.NextWork) + "|" + settings.DraftTaskName + "|" + Notes.DraftPlan + "|" +
                LocalFiles.Json(settings.DraftProjectChoice);
        }

        bool CommitNextDraft(NextWorkDraft draft, TextBlock status)
        {
            var previous = settings.NextWork;
            string oldName = settings.DraftTaskName, oldPlan = Notes.DraftPlan;
            var oldChoice = settings.DraftProjectChoice;
            settings.NextWork = draft;
            settings.DraftTaskName = null;
            settings.DraftProjectChoice = null;
            if (Notes.Enabled && !Notes.HidePlan) Notes.DraftPlan = "";
            if (!Save(store.Save))
            {
                settings.NextWork = previous; settings.DraftTaskName = oldName; Notes.DraftPlan = oldPlan; settings.DraftProjectChoice = oldChoice;
                status.Text = "下一项暂未保存，可以重试。"; return false;
            }
            CancelInheritConfirmation();
            UpdateView(); return true;
        }

        void PrepareAnotherRound(TaskEntry source)
        {
            var pane = new ToolPane(window, "接着做", 488, HasPreparedDraft() ? 470 : 390);
            if (reminder != null && reminder.IsVisible && Notes.AtCompletion(engine) == source)
            {
                pane.View.Owner = reminder;
                pane.View.WindowStartupLocation = WindowStartupLocation.CenterOwner;
            }
            pane.Body.Children.Add(ToolPane.Label(source.Title, true));
            string duration = InheritedDuration(source.PlannedMs);
            string sourcePid = Projects.ProjectIdForNote(source.Id);
            string projectLine = ProjectEntryVisible && !String.IsNullOrEmpty(sourcePid)
                ? " · 项目 " + ProjectDecoratedName(sourcePid, true) : "";
            pane.Body.Children.Add(ToolPane.Label(source.CategoryName + " · " + (duration ?? DurationText(settings.DraftDurationMs)) + projectLine, false));
            var choice = ToolPane.Choices(pane.Body, "开始计划", new[] { "带入本轮全部计划", "只带未勾选项" }, 1);
            choice.IsEnabled = Notes.Enabled && !Notes.HidePlan && source.HasPlan;
            if (!Notes.Enabled || Notes.HidePlan) pane.Body.Children.Add(ToolPane.Label("当前将带入任务名、类型、项目和时长。启用工作记录和计划栏后可带入计划。", false));
            string original = DraftIdentity();
            if (HasPreparedDraft())
            {
                string todayDay = LocalFiles.Day(DateTime.Today);
                var existing = CopyRestDraft();
                string curCat = existing.Category == WorkStatistics.Untracked ? "不计工时" : WorkStatistics.CategoryNames[Math.Max(0, Math.Min(WorkStatistics.CategoryNames.Length - 1, existing.Category))];
                string curProj = ProjectChoiceSummaryText(existing.ProjectChoice ?? settings.DraftProjectChoice, todayDay);
                string curDur = String.IsNullOrWhiteSpace(existing.Duration) ? "默认 " + DurationText(settings.DraftDurationMs) : existing.Duration;
                var conflictCard = BuildConflictSummaryCard("冲突摘要 · 当前已有预设（确认后将被本任务替换）",
                    existing.Name, curProj, curCat, curDur, existing.Plan, false);
                conflictCard.Name = "DraftConflictCard";
                pane.Body.Children.Add(conflictCard);
            }
            Func<bool> canStart = () => (!engine.IsActive || engine.IsBreak) &&
                (!settings.PendingReminder || Notes.AtCompletion(engine) == source);
            Action<bool> apply = delegate(bool start)
            {
                var entry = Notes.Entries.FirstOrDefault(e => e.Id == source.Id);
                if (entry == null) { pane.Status.Text = "原记录已移除。"; return; }
                if (start && !canStart()) { pane.Status.Text = "当前正在计时或等待确认，可以先准备下一轮。"; return; }
                if (DraftIdentity() != original) { original = DraftIdentity(); pane.Status.Text = "下一项刚有修改，再点一次可替换。"; return; }
                var draft = CreateRoundDraft(entry, choice.SelectedIndex == 1);
                string entryPid = Projects.ProjectIdForNote(entry.Id);
                draft.ProjectChoice = String.IsNullOrEmpty(entryPid)
                    ? ProjectChoice.ExplicitNone(true)
                    : ProjectChoice.ForProject(entryPid, true);
                if (!CommitNextDraft(draft, pane.Status)) return;
                pane.View.Close();
                C<RadioButton>("TimerNav").IsChecked = true;
                if (start) StartNewFocus();
                else
                {
                    if (!engine.IsActive && !engine.HasInterruptedWork && !engine.IsBreak && engine.Mode != TimerMode.Countdown) SwitchMode(TimerMode.Countdown);
                    Feedback("下一项已准备 · " + draft.Name, false);
                }
            };
            pane.Button(pane.Actions, "准备下一轮", delegate { apply(false); }, true);
            var begin = pane.Button(pane.Actions, "现在开始", delegate { apply(true); }, false);
            begin.IsEnabled = canStart();
            ShowTool(pane, false);
        }

        void AddRecordLink(ToolPane pane, Panel parent, TaskEntry entry)
        {
            var link = pane.Button(parent, entry.Started.ToString("MM-dd HH:mm") + "   " + entry.Title, delegate
            {
                var current = Notes.Entries.FirstOrDefault(e => e.Id == entry.Id);
                if (current == null) { pane.Status.Text = "这条记录已移除。"; return; }
                pane.View.Close(); OpenNote(current);
                if (desktopShown) RestoreWindow();
            }, false);
            link.ToolTip = entry.Title;
        }

        sealed class RoundHistoryItem : System.ComponentModel.INotifyPropertyChanged
        {
            internal TaskEntry Entry;
            public string Period { get; set; }
            public string Duration { get; set; }
            public string Description { get; private set; }
            public event System.ComponentModel.PropertyChangedEventHandler PropertyChanged;
            internal void Refresh()
            {
                string line = Entry.Result;
                if (String.IsNullOrWhiteSpace(line)) line = String.Join("、", Entry.Items.Where(i => i.Included && i.Done).Select(i => i.Text));
                if (String.IsNullOrWhiteSpace(line)) line = Entry.Title;
                Description = (Entry.Achievement == WorkResult.Unspecified ? Entry.StatusName : Entry.AchievementLabel) + "  ·  " +
                    line.Trim().Replace("\r", "").Replace("\n", "  ");
                if (PropertyChanged != null) PropertyChanged(this, new System.ComponentModel.PropertyChangedEventArgs("Description"));
            }
        }

        void RefreshTimelineLine(TaskEntry entry)
        {
            if (C<Border>("RoundHistory").Visibility != Visibility.Visible) return;
            var row = C<ListBox>("RoundTimeline").SelectedItem as RoundHistoryItem;
            if (row != null && row.Entry == entry) row.Refresh();
        }

        bool drawingTimeline;
        void WireHistoryControls()
        {
            var filter = C<ComboBox>("RecordCategoryFilter");
            filter.ItemsSource = new[] { "全部类型" }.Concat(CategoriesWithUntracked).Concat(new[] { "定点提醒" }).ToArray();
            filter.SelectedIndex = 0;
            filter.SelectionChanged += delegate { RefreshNoteList(); };
            C<Button>("RecordSettings").Click += delegate
            {
                var panel = C<StackPanel>("RecordPreferences");
                panel.Visibility = panel.Visibility == Visibility.Visible ? Visibility.Collapsed : Visibility.Visible;
                UpdateSettingsCaption();
            };
            C<Button>("WeekProgressLink").Click += delegate { OpenPlanCheck(DateTime.Today); };
            C<ListBox>("RoundTimeline").SelectionChanged += delegate
            {
                if (drawingTimeline) return;
                var item = C<ListBox>("RoundTimeline").SelectedItem as RoundHistoryItem;
                if (item == null || item.Entry == editedNote || !Notes.Entries.Contains(item.Entry)) return;
                if (noteTextDirty) Save();
                OpenNote(item.Entry);
            };
        }

        void UpdateSettingsCaption()
        {
            C<Button>("RecordSettings").Content = C<StackPanel>("RecordPreferences").Visibility == Visibility.Visible ?
                "收起设置" : Notes.Enabled ? "记录设置" : "开启任务记录…";
        }

        void ShowRelatedRounds(TaskEntry entry)
        {
            var box = C<Border>("RoundHistory");
            box.Visibility = box.Visibility == Visibility.Visible ? Visibility.Collapsed : Visibility.Visible;
            DrawRoundTimeline(GroupFor(entry), true);
        }

        void DrawRoundTimeline(IList<TaskEntry> group, bool bringIntoView)
        {
            var history = C<Border>("RoundHistory");
            var timeline = C<ListBox>("RoundTimeline");
            bool open = group.Count > 1 && history.Visibility == Visibility.Visible;
            C<Button>("RelatedRounds").Content = open ? "收起时间轴" : "轮次时间轴 · " + group.Count;
            history.Visibility = open ? Visibility.Visible : Visibility.Collapsed;
            if (!open) { timeline.ItemsSource = null; return; }
            int selected = group.IndexOf(editedNote);
            if (selected < 0) return;
            drawingTimeline = true;
            try
            {
                var rows = group.Select((r, index) =>
                {
                    string end = r.Ended.HasValue ? r.Ended.Value.ToString(r.Started.Date == r.Ended.Value.Date ? "HH:mm" : "MM-dd HH:mm") : "进行中";
                    string pid = Projects.ProjectIdForNote(r.Id);
                    string projBit = ProjectEntryVisible && !String.IsNullOrEmpty(pid) ? "  ·  " + ProjectDisplayName(pid, true) : "";
                    var row = new RoundHistoryItem { Entry = r,
                        Period = "第 " + (index + 1) + " 轮    " + r.Started.ToString("MM-dd   HH:mm") + " – " + end + projBit,
                        Duration = (r.PlannedMs.HasValue ? "计划 " + DurationText(r.PlannedMs.Value) + "  ·  " : "") +
                            "实计 " + JournalPages.Duration(r.WorkTicks, true) };
                    row.Refresh();
                    return row;
                }).ToList();
                bool multiProject = IsCrossProjectGroup(group);
                C<TextBlock>("RoundHistoryTitle").Text = "任务全部 " + group.Count + " 轮" + (multiProject ? " · 多个项目" : "") +
                    "   ·   正在查看第 " + (selected + 1) + " 轮";
                timeline.ItemsSource = rows;
                timeline.SelectedIndex = selected;
                if (bringIntoView || group.Count > 3) timeline.ScrollIntoView(rows[selected]);
            }
            finally { drawingTimeline = false; }
        }

        void OpenWeeklyReview()
        {
            if (weeklyPane != null) { refreshWeeklyPane(); ShowTool(weeklyPane, false); return; }
            var pane = weeklyPane = new ToolPane(window, "本地周复盘", 570, 610);
            DateTime start = WorkStatistics.WeekStart(DateTime.Today);
            var nav = ToolPane.Row(pane.Body);
            var heading = ToolPane.Label("", true); nav.Children.Add(heading);
            pane.Button(nav, "上一周", delegate { if (start > DateTime.MinValue.AddDays(7)) start = start.AddDays(-7); refreshWeeklyPane(); }, false);
            var forward = pane.Button(nav, "下一周", delegate { start = start.AddDays(7); refreshWeeklyPane(); }, false);
            pane.Button(nav, "核对这周计划", delegate { OpenPlanCheck(start); }, false);
            pane.Button(nav,L("计划复盘","Review plans"),delegate {OpenReflection(PlanScale.Week,start);},false);
            var body = new StackPanel(); pane.Body.Children.Add(body);
            refreshWeeklyPane = delegate
            {
                forward.IsEnabled = start < WorkStatistics.WeekStart(DateTime.Today);
                heading.Text = start.ToString("yyyy.MM.dd") + " — " + start.AddDays(6).ToString("MM.dd") + "   ";
                var week = Notes.Entries.Where(e => e.Started.Date >= start && e.Started.Date < start.AddDays(7) &&
                    e.Mode != TimerMode.Alarm && e.Outcome != NoteOutcome.Active).OrderByDescending(e => e.Started).ToList();
                body.Children.Clear();
                body.Children.Add(ToolPane.Label("按工作开始日期统计，共 " + week.Count + " 轮已结束工作。", false));
                body.Children.Add(ToolPane.Label(Notes.ReviewForWeek(start).Summary, true));
                if (ProjectEntryVisible && Projects.AllProjects().Count > 0)
                {
                    var proj = GetProjectProjection();
                    string weekFrom = LocalFiles.Day(start);
                    string weekTo = LocalFiles.Day(start.AddDays(6));
                    var projRows = new StackPanel();
                    projRows.Children.Add(ToolPane.Label(L("本摘要仅在本机显示，默认不发送项目名称与明细。","This summary stays local. Project details are excluded by default."), false));
                    int shownProjects = 0;
                    foreach (var p in Projects.AllProjects())
                    {
                        var sum = proj.Summarize(p.Id, weekFrom, weekTo);
                        if (sum.WorkTicks <= 0 && sum.ParticipatedTrees == 0) continue;
                        shownProjects++;
                        projRows.Children.Add(ToolPane.Label(
                            ProjectDecoratedName(p.Id, true) + "  ·  " + JournalPages.Duration(sum.WorkTicks, false) +
                            "  ·  活跃 " + sum.ActiveDays + " 天  ·  参与 " + sum.ParticipatedTrees + " 棵" +
                            (sum.CoCultivatedTrees > 0 ? "（共同 " + sum.CoCultivatedTrees + "）" : ""), false));
                    }
                    var uncat = proj.Summarize(ProjectProjection.UncategorizedKey, weekFrom, weekTo);
                    if (uncat.WorkTicks > 0)
                    {
                        shownProjects++;
                        projRows.Children.Add(ToolPane.Label("未归类  ·  " + JournalPages.Duration(uncat.WorkTicks, false) + "  ·  活跃 " + uncat.ActiveDays + " 天", false));
                    }
                    if (shownProjects > 0)
                    {
                        body.Children.Add(new Border
                        {
                            Background = UiTheme.Get("Field"),
                            CornerRadius = new CornerRadius(9),
                            Padding = new Thickness(9, 7, 9, 7),
                            Margin = new Thickness(0, 5, 0, 2),
                            Child = new Expander
                            {
                                Header = "本周项目摘要（仅本机）  ·  " + shownProjects + " 项",
                                Foreground = UiTheme.Get("Ink"),
                                Content = projRows
                            }
                        });
                    }
                }
                AddDiaryWeek(pane,body,start);
                var priorPeriod = new ReportPeriod(ReportKind.Week, start.AddDays(-1));
                var prior = settings.Digests.Find(priorPeriod);
                if (prior != null && !String.IsNullOrWhiteSpace(prior.NextAction))
                {
                    var area = new StackPanel();
                    area.Children.Add(ToolPane.Label("本周试一件事 · " + prior.NextAction, true));
                    var tried = ToolPane.Check(area, "本周已实践", prior.ActionTried);
                    tried.Name = "TriedWeekAction";
                    string shown = prior.NextAction;
                    tried.Click += delegate
                    {
                        var saved = settings.Digests.Find(priorPeriod);
                        if (saved == null || saved.NextAction != shown)
                        {
                            pane.Status.Text = "行动已更新，请重新核对。";
                            refreshWeeklyPane(); return;
                        }
                        bool before = saved.ActionTried;
                        saved.ActionTried = tried.IsChecked == true;
                        if (!Save(store.Save))
                        {
                            saved.ActionTried = before; tried.IsChecked = before;
                            pane.Status.Text = "暂未写入，请重试。"; return;
                        }
                        pane.Status.Text = "已保存本周实践情况。";
                        RefreshDigest();
                    };
                    body.Children.Add(PatternCard(area));
                }
                var delivered = week.Where(e => e.CapturedAtStart).GroupBy(e=>e.RoundKey).Where(g=>g.Count()>1)
                    .Select(g => new { Last=g.OrderByDescending(r=>r.Started).First(), Plan=PlanProgress.Review(g) })
                    .Where(g => g.Plan.Total > 0 && g.Plan.Total == g.Plan.Checked && g.Last.Achievement == WorkResult.Done)
                    .Select(g => g.Last).ToList();
                if (delivered.Count>0)
                    AddReviewGroup(pane,body,"跨轮兑现",delivered,"本周关联轮次里，已复盘的计划项全部勾完，且最后一轮明确标记做完。每项任务只列一次。","项");
                var rounds = Notes.Entries.GroupBy(e => e.RoundKey).ToDictionary(g => g.Key, g => g.Count());
                AddReviewGroup(pane, body, "已兑现原计划", week.Where(e => e.Achievement == WorkResult.Done && e.CapturedAtStart &&
                    !String.IsNullOrWhiteSpace(e.Plan) && e.Reviewed && e.Items.All(i => i.Added || i.Done)), "已确认做完，且已核对并勾完开始时的计划。");
                AddReviewGroup(pane, body, "提前做完", week.Where(e => e.EarlyFinish && e.Achievement == WorkResult.Done &&
                    e.PlannedMs.HasValue && e.WorkTicks > 0 && e.WorkTicks / (double)TimeSpan.TicksPerMillisecond < e.PlannedMs.Value),
                    "本人提前收工并标记做完，实际计入的工时短于原定时长。");
                AddReviewGroup(pane, body, "跨轮续做", week.Where(e => rounds[e.RoundKey] > 1), "本周参与了同一任务多轮工作的记录。");
                AddReviewGroup(pane, body, "还要继续", week.Where(e => e.Achievement == WorkResult.Continue), "本人标记还要继续的任务。");
                AddReviewGroup(pane, body, "本人标记顺延", week.Where(e => e.Achievement == WorkResult.Deferred), "本周结束时明确标记为顺延的工作。");
                AddReviewGroup(pane, body, "尚未填写结果", week.Where(e => e.Achievement == WorkResult.Unspecified), "可打开记录补写工作结果。");
                foreach (var category in week.Where(e => e.Achievement == WorkResult.Done && e.PlannedMs.HasValue && e.WorkTicks > 0)
                    .GroupBy(e => e.CategoryName))
                {
                    var entries = category.ToList();
                    string comparison = category.Key + " · 每轮原定 " + ReviewMinutes(entries.Average(e => e.PlannedMs.Value / 60000d)) +
                        " / 平均实计 " + ReviewMinutes(entries.Average(e => e.WorkTicks / (double)TimeSpan.TicksPerMinute));
                    AddReviewGroup(pane, body, comparison, entries, "比较标记做完的单轮倒计时与实计工时。整项任务的估时偏差可查看「专注规律」。");
                }
            };
            pane.Button(pane.Actions,"专注规律",OpenPatterns,false);
            pane.Button(pane.Actions,"周报发送预览",delegate
            {
                var view = EnsureDigestWindow(start);
                D<ComboBox>("ReportKindBox").SelectedIndex=(int)ReportKind.Week;
                D<TabControl>("DigestTabs").SelectedIndex=1;
                RefreshDigest();
                if (PresentTool!=null) PresentTool(view,false);
                else if (desktopShown) OpenDayDigest(start);
            },false);
            pane.View.Closed += delegate { weeklyPane = null; refreshWeeklyPane = null; };
            refreshWeeklyPane(); ShowTool(pane, false);
        }

        static string ReviewMinutes(double minutes)
        {
            return minutes > 0 && minutes < 1 ? "不足 1 分钟" : Math.Round(minutes, 1) + " 分钟";
        }

        void AddReviewGroup(ToolPane pane, Panel body, string name, IEnumerable<TaskEntry> matches, string hint, string unit = "轮")
        {
            var entries = matches.ToList();
            var list = new StackPanel();
            var fold = new Expander { Header = name + "  ·  " + entries.Count + " " + unit, Foreground = Color("#385C47"), ToolTip = hint, Content = list };
            fold.Expanded += delegate
            {
                if (list.Children.Count != 0) return;
                list.Children.Add(ToolPane.Label(hint, false));
                foreach (var entry in entries) AddRecordLink(pane, list, entry);
            };
            body.Children.Add(new Border { Background = Color("#F0F4EB"), CornerRadius = new CornerRadius(9),
                Padding = new Thickness(9, 7, 9, 7), Margin = new Thickness(0, 5, 0, 1), Child = fold });
        }
    }
}
