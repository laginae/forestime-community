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
        TaskEntry editedNote, popupNote;
        TextBox popupResult;
        ComboBox popupCategory, popupProject;
        Button popupContinue;
        Expander popupFold;
        TaskEntry pendingDelete;
        bool bindingNoteProject, bindingPopupProject;
        static readonly string[] CategoriesWithUntracked = WorkStatistics.CategoryNames.Concat(new[] { "不计工时" }).ToArray();
        Action refreshPopupNote;
        bool bindingNote, noteTextDirty;
        DateTime lastReviewDay;
        long lastGroupMinute = -1;
        TaskNotebook Notes { get { return settings.Notebook; } }
        bool NotesVisible { get { return C<Grid>("NotesPage").Visibility == Visibility.Visible; } }

        void WireTaskNotes()
        {
            WireWorkspace();
            WireIdeaInbox();
            WireReviewActions();
            C<Button>("ManageTaskPlan").Click += delegate { if (editedNote != null) OpenPlanManager(editedNote); };
            C<Button>("OpenGuide").Click += delegate { OpenGuide(); };
            C<Button>("FindFeatures").Click += delegate { OpenFinder(); };
            WireTraining();
            C<RadioButton>("NotesNav").Checked += delegate
            {
                LeaveDiaryLibrary();
                engine.RecordWorkThrough(DateTime.UtcNow);
                SetReminderPrompt(false);
                if (journal != null) journal.CancelResetPrompt();
                journalVisible = false;
                C<Grid>("TimerPage").Visibility = Visibility.Collapsed;
                C<ContentControl>("JournalHost").Visibility = Visibility.Collapsed;
                C<TextBlock>("ShortcutHint").Visibility = Visibility.Collapsed;
                C<Grid>("NotesPage").Visibility = Visibility.Visible;
                UpdateNoteControls();
            };
            C<CheckBox>("EnableTaskNotes").Click += delegate
            {
                DateTime now = DateTime.UtcNow;
                engine.RecordWorkThrough(now);
                Notes.Enabled = C<CheckBox>("EnableTaskNotes").IsChecked == true;
                if (!Notes.Enabled) Notes.End(NoteOutcome.RecordingStopped, now);
                UpdateNoteControls(); Save();
            };
            var showProjOpt = C<CheckBox>("ShowProjectEntryOption");
            if (showProjOpt != null)
            {
                showProjOpt.Click += delegate
                {
                    Projects.Flags.HideProjectEntry = showProjOpt.IsChecked != true;
                    Save();
                    RefreshAllProjectViews();
                    UpdateNoteControls();
                };
            }
            var manageFromSettings = C<Button>("ManageProjectsFromSettings");
            if (manageFromSettings != null)
                manageFromSettings.Click += delegate { OpenProjectManagerDialog(); };
            C<CheckBox>("ShowPlanOption").Click += delegate
            {
                Notes.HidePlan = C<CheckBox>("ShowPlanOption").IsChecked != true;
                UpdateNoteControls(); Save();
            };
            C<CheckBox>("ShowFinishOption").Click += delegate
            {
                Notes.HideFinish = C<CheckBox>("ShowFinishOption").IsChecked != true;
                UpdateNoteControls(); Save();
            };
            C<CheckBox>("ExpandFinishOption").Click += delegate
            {
                Notes.CollapseFinish = C<CheckBox>("ExpandFinishOption").IsChecked != true;
                if (popupFold != null) popupFold.IsExpanded = !Notes.CollapseFinish;
                Save();
            };
            Notes.ReviewEdited += delegate
            {
                MarkNoteDirty(); UpdateWeekReview(); RefreshFilteredReview(); UpdateGroupProgress(); UpdateFocusCaption(engine.Task);
                if (UpcomingWork != null) RefreshWorkDraftFields();
                UpdateWorkspace();
                if (refreshPopupNote != null) refreshPopupNote();
                if (refreshWeeklyPane != null) refreshWeeklyPane();
            };
            TextBox name = C<TextBox>("TaskNameBox");
            name.MaxLength = TaskNotebook.NameLimit;
            name.TextChanged += delegate
            {
                if (bindingWorkDraft) return;
                CancelInheritConfirmation();
                var next = UpcomingWork;
                if (next == null) settings.DraftTaskName = name.Text; else next.Name = name.Text;
                dirty = true;
                RefreshPlanOrigin(); UpdateMini();
            };
            TextBox draft = C<TextBox>("TimerPlanBox");
            draft.MaxLength = TaskNotebook.PlanLimit;
            draft.TextChanged += delegate
            {
                if (bindingWorkDraft) return;
                CancelInheritConfirmation();
                var next = UpcomingWork;
                if (next == null) Notes.DraftPlan = draft.Text;
                else { next.Plan = draft.Text; next.PlanEdited = true; }
                RefreshPlanOrigin(); MarkNoteDirty();
            };
            Button expand = C<Button>("ExpandPlan");
            expand.Click += delegate
            {
                bool open = draft.Height < 150;
                draft.Height = open ? 204 : 93;
                expand.Content = open ? "收起" : "展开写";
                if (window.IsVisible) draft.Focus();
            };
            C<Button>("OpenTaskNote").Click += delegate
            {
                TaskEntry entry = Notes.Active ?? Notes.AtCompletion(engine);
                if (entry != null) OpenNote(entry);
            };
            C<Button>("FinishStopwatchNote").Click += delegate
            {
                TaskEntry entry = Notes.Active;
                if (entry == null || engine.Mode != TimerMode.Stopwatch || !engine.IsActive) return;
                Reset();
                if (!Notes.HideFinish) OpenNote(entry);
            };
            C<ListBox>("NoteList").SelectionChanged += delegate
            {
                if (!bindingNote) ShowNote(C<ListBox>("NoteList").SelectedItem as TaskEntry);
            };
            TextBox recordName = C<TextBox>("NoteName");
            recordName.MaxLength = TaskNotebook.NameLimit;
            recordName.TextChanged += delegate
            {
                if (bindingNote || editedNote == null || !editedNote.EditName(recordName.Text)) return;
                engine.UpdateTaskName(editedNote);
                UpdateFocusCaption(engine.Task);
                C<TextBlock>("NoteHeading").Text = editedNote.Title;
                MarkNoteDirty(); RefreshLastRound(editedNote); RefreshTimelineLine(editedNote);
                UpdateMini();
            };
            TextBox result = C<TextBox>("NoteResult");
            result.MaxLength = TaskNotebook.TextLimit;
            result.TextChanged += delegate { if (!bindingNote) EditResult(editedNote, result.Text); };
            C<Button>("SaveTaskNote").Click += delegate
            {
                C<TextBlock>("NoteSaveStatus").Text = Save(store.Save) ? "已保存" : "暂未保存，将重试";
            };
            var category = C<ComboBox>("NoteCategory");
            category.SelectionChanged += delegate { if (!bindingNote) ChangeRecordedCategory(editedNote, category.SelectedIndex); };
            var noteProj = C<ComboBox>("NoteProject");
            if (noteProj != null)
            {
                noteProj.SelectionChanged += delegate
                {
                    if (bindingNote || bindingNoteProject || editedNote == null) return;
                    var picked = noteProj.SelectedItem as ProjectFilterOption;
                    if (picked != null) ChangeRecordedProject(editedNote, picked.Key ?? "");
                };
            }
            var applyGroupBtn = C<Button>("NoteProjectApplyGroup");
            if (applyGroupBtn != null)
            {
                applyGroupBtn.Click += delegate
                {
                    if (editedNote == null) return;
                    var group = GroupFor(editedNote);
                    if (group.Count <= 1) return;
                    string curPid = Projects.ProjectIdForNote(editedNote.Id);
                    OpenBatchRetagPreviewDialog(group, curPid, delegate { UpdateNoteDetails(); RefreshNoteList(); });
                };
            }
            var clearProjCheck = C<CheckBox>("DeleteNoteClearProject");
            if (clearProjCheck != null)
            {
                clearProjCheck.Click += delegate { UpdateDeleteNoteProjectImpact(); };
            }
            C<Button>("DeleteTaskNote").Click += delegate
            {
                if (editedNote == null) return;
                pendingDelete = editedNote;
                string pid = Projects.ProjectIdForNote(editedNote.Id);
                bool hasProject = !String.IsNullOrEmpty(pid);
                if (!hasProject)
                {
                    string scope = editedNote == Notes.Active ? "当前计时会继续，已计工时和树木会保留。" : "已计工时和树木会保留。";
                    C<TextBlock>("DeleteNoteMessage").Text = "删除「" + editedNote.Title + "」的任务记录？" + scope;
                    if (clearProjCheck != null) { clearProjCheck.IsChecked = false; clearProjCheck.Visibility = Visibility.Collapsed; }
                    C<TextBlock>("DeleteNoteProjectImpact").Visibility = Visibility.Collapsed;
                }
                else
                {
                    string pName = ProjectDisplayName(pid, true);
                    string scope = editedNote == Notes.Active
                        ? "当前计时会继续，已计工时、树木和项目归属「" + pName + "」默认保留。"
                        : "已计工时、树木和项目归属「" + pName + "」默认保留。";
                    C<TextBlock>("DeleteNoteMessage").Text = "删除「" + editedNote.Title + "」的任务记录？" + scope;
                    if (clearProjCheck != null)
                    {
                        clearProjCheck.IsChecked = false;
                        clearProjCheck.Visibility = Projects.IsFutureSchemaReadOnly ? Visibility.Collapsed : Visibility.Visible;
                    }
                    UpdateDeleteNoteProjectImpact();
                }
                C<Border>("DeleteNotePrompt").Visibility = Visibility.Visible;
            };
            C<Button>("CancelDeleteNote").Click += delegate { CancelNoteDeletion(); };
            C<Button>("ConfirmDeleteNote").Click += delegate { DeleteSelectedNote(); };
            C<Button>("ExportTaskNotes").Click += delegate { if (showingIdeas) ExportIdeas(); else ExportTaskNotes(); };
        }

        void UpdateDeleteNoteProjectImpact()
        {
            var clearCheck = C<CheckBox>("DeleteNoteClearProject");
            var impact = C<TextBlock>("DeleteNoteProjectImpact");
            if (clearCheck == null || impact == null) return;
            if (pendingDelete == null || clearCheck.Visibility != Visibility.Visible || clearCheck.IsChecked != true)
            {
                impact.Visibility = Visibility.Collapsed;
                return;
            }
            try
            {
                var preview = Projects.PreviewBatchAssign(new[] { pendingDelete.Id }, null, "", settings.Work, Notes, TimeZoneInfo.Local);
                impact.Text = "勾选后将清除本轮项目归属（改为未归类）：涉及可定位工时 " +
                    JournalPages.Duration(preview.LocatedWorkTicks, false) + "，受影响树木 " + preview.AffectedTreeCount + " 棵；总工时与总树数不变。";
                impact.Visibility = Visibility.Visible;
            }
            catch (Exception)
            {
                impact.Text = "勾选后将清除本轮项目归属（改为未归类）；总工时与总树数不变。";
                impact.Visibility = Visibility.Visible;
            }
        }

        void CancelNoteDeletion()
        {
            pendingDelete = null;
            var clearCheck = C<CheckBox>("DeleteNoteClearProject");
            if (clearCheck != null) { clearCheck.IsChecked = false; clearCheck.Visibility = Visibility.Collapsed; }
            var impact = C<TextBlock>("DeleteNoteProjectImpact");
            if (impact != null) impact.Visibility = Visibility.Collapsed;
            C<Border>("DeleteNotePrompt").Visibility = Visibility.Collapsed;
        }

        void DeleteSelectedNote()
        {
            var entry = pendingDelete;
            var clearCheck = C<CheckBox>("DeleteNoteClearProject");
            bool clearProject = clearCheck != null && clearCheck.Visibility == Visibility.Visible && clearCheck.IsChecked == true;
            CancelNoteDeletion();
            if (entry == null || entry != editedNote) return;
            int index = Notes.Entries.IndexOf(entry);
            if (index < 0) return;
            engine.RecordWorkThrough(DateTime.UtcNow);

            ProjectBook savedProjects = Projects.CloneSnapshot();
            if (clearProject && !Projects.IsFutureSchemaReadOnly)
            {
                try
                {
                    var preview = Projects.PreviewBatchAssign(new[] { entry.Id }, null, "", settings.Work, Notes, TimeZoneInfo.Local);
                    if (preview.SessionCount > 0) Projects.ApplyBatchAssign(preview, null);
                }
                catch (Exception)
                {
                    settings.ProjectBook = savedProjects;
                    C<TextBlock>("NoteSaveStatus").Text = "无法同时清除项目关联，记录已保留";
                    return;
                }
            }
            // 即使只删除文字，旧树牌和旧请求也要失效。撤回与后续元数据使用同一新修订。
            if (!Projects.IsFutureSchemaReadOnly && Projects.Revision == savedProjects.Revision) Projects.BumpRevision();
            string oldStep=settings.ReturnStep,oldOwner=settings.ReturnStepOwner;
            if(oldOwner==entry.Id)settings.ReturnStepOwner=settings.ReturnStep=null;
            Notes.Entries.RemoveAt(index);
            var oldPin = settings.TreePin;
            if (TreeMemory.RefersTo(settings, entry)) settings.TreePin = null;
            if (!Save(store.Save))
            {
                settings.ReturnStep=oldStep;settings.ReturnStepOwner=oldOwner;
                settings.TreePin = oldPin;
                Notes.Entries.Insert(index, entry);
                if (savedProjects != null) settings.ProjectBook = savedProjects;
                C<TextBlock>("NoteSaveStatus").Text = "删除未保存，记录已保留";
                return;
            }
            editedNote = Notes.Entries.Count == 0 ? null : Notes.Entries[Math.Min(index, Notes.Entries.Count - 1)];
            NotifyProjectBookChanged(true, "delete");
            UpdateNoteControls();
            if (journal != null) journal.RefreshProjects();
            RefreshDigest();
            if (refreshWeeklyPane != null) refreshWeeklyPane();
            if (refreshPatterns != null) refreshPatterns();
        }

        void ChangeRecordedProject(TaskEntry entry, string targetProjectId)
        {
            if (entry == null || !Notes.Entries.Contains(entry) || entry.Mode == TimerMode.Alarm || Projects.IsFutureSchemaReadOnly)
                return;
            string current = Projects.ProjectIdForNote(entry.Id);
            string normalized = targetProjectId ?? "";
            if (String.Equals(current, normalized, StringComparison.Ordinal)) return;

            ProjectBook rollback = Projects.CloneSnapshot();
            try
            {
                var preview = Projects.PreviewBatchAssign(new[] { entry.Id }, null, normalized, settings.Work, Notes, TimeZoneInfo.Local);
                if (preview.SessionCount > 0)
                {
                    if (Projects.ApplyBatchAssign(preview, () => Save(store.Save)) == null)
                    {
                        settings.ProjectBook = rollback;
                        C<TextBlock>("NoteSaveStatus").Text = "项目归属暂未保存，已还原";
                        BindNoteProjectPicker(C<ComboBox>("NoteProject"), entry);
                        if (entry == popupNote && popupProject != null) BindPopupProjectPicker(popupProject, entry);
                        return;
                    }
                }
                else
                {
                    string sid = Projects.SessionIdForNote(entry.Id);
                    Projects.BindSession(sid, normalized);
                    if (!Save(store.Save))
                    {
                        settings.ProjectBook = rollback;
                        C<TextBlock>("NoteSaveStatus").Text = "项目归属暂未保存，已还原";
                        BindNoteProjectPicker(C<ComboBox>("NoteProject"), entry);
                        return;
                    }
                }
            }
            catch (Exception)
            {
                settings.ProjectBook = rollback;
                C<TextBlock>("NoteSaveStatus").Text = "项目归属更新失败";
                return;
            }

            if (entry == editedNote) UpdateNoteDetails();
            if (entry == popupNote && popupProject != null) BindPopupProjectPicker(popupProject, entry);
            RefreshAllProjectViews();
            C<TextBlock>("NoteSaveStatus").Text = String.IsNullOrEmpty(normalized) ? "已改为未归类" : "已保存项目归属";
        }

        List<ProjectFilterOption> BuildEntryProjectOptions(string currentProjectId)
        {
            var list = new List<ProjectFilterOption>();
            list.Add(new ProjectFilterOption { Key = "", Label = "未归类", Tooltip = "不归入任何项目" });
            var seen = new HashSet<string>(StringComparer.Ordinal);
            foreach (var p in Projects.ActiveProjects())
            {
                seen.Add(p.Id);
                list.Add(new ProjectFilterOption { Key = p.Id, Label = ProjectDecoratedName(p.Id, false), Tooltip = p.Name });
            }
            if (!String.IsNullOrEmpty(currentProjectId) && !seen.Contains(currentProjectId))
            {
                list.Add(new ProjectFilterOption
                {
                    Key = currentProjectId,
                    Label = ProjectDecoratedName(currentProjectId, true),
                    Tooltip = ProjectDisplayName(currentProjectId, true)
                });
            }
            return list;
        }

        void BindNoteProjectPicker(ComboBox picker, TaskEntry entry)
        {
            if (picker == null || entry == null) return;
            string pid = Projects.ProjectIdForNote(entry.Id);
            var options = BuildEntryProjectOptions(pid);
            bindingNoteProject = true;
            try
            {
                picker.ItemsSource = options;
                int idx = options.FindIndex(o => String.Equals(o.Key ?? "", pid ?? "", StringComparison.Ordinal));
                picker.SelectedIndex = idx >= 0 ? idx : 0;
                picker.ToolTip = String.IsNullOrEmpty(pid) ? "未归类（默认仅更正本轮）" : "所属项目：" + ProjectDisplayName(pid, true) + "（默认仅更正本轮）";
            }
            finally { bindingNoteProject = false; }
        }

        void BindPopupProjectPicker(ComboBox picker, TaskEntry entry)
        {
            if (picker == null || entry == null) return;
            string pid = Projects.ProjectIdForNote(entry.Id);
            var options = BuildEntryProjectOptions(pid);
            bindingPopupProject = true;
            try
            {
                picker.ItemsSource = options;
                int idx = options.FindIndex(o => String.Equals(o.Key ?? "", pid ?? "", StringComparison.Ordinal));
                picker.SelectedIndex = idx >= 0 ? idx : 0;
                picker.ToolTip = "当前项目：" + ProjectDisplayName(pid, true) + "（修改将更正整轮归属）";
            }
            finally { bindingPopupProject = false; }
        }

        void ChangeRecordedCategory(TaskEntry entry, int category)
        {
            if (entry == null || !Notes.Entries.Contains(entry) || entry.Outcome == NoteOutcome.Active || entry.Mode == TimerMode.Alarm
                || category < 0 || category >= WorkStatistics.CategoryNames.Length || category == entry.EffectiveCategory) return;
            work.RecoverLegacyTasks(Notes, entry.Id, CloudConflicts());
            entry.ReviewCategory = category;
            long linked = work.ReclassifyTask(entry.Id, category);
            reviewLog.CategoriesChanged();
            MarkNoteDirty();
            bool saved = Save(store.Save);
            if (entry == editedNote) UpdateNoteDetails();
            if (NotesVisible && C<ComboBox>("RecordCategoryFilter").SelectedIndex > 0) RefreshNoteList();
            if (entry == popupNote && popupCategory != null) BindRecordedCategory(popupCategory, entry);
            if (journal != null) journal.RefreshCategories();
            RefreshDigest();
            if (refreshWeeklyPane != null) refreshWeeklyPane();
            if (refreshPatterns != null) refreshPatterns();
            C<TextBlock>("NoteSaveStatus").Text = !saved ? "暂未保存，将重试" :
                linked < entry.WorkTicks ? "已保存类型；旧时段保留原统计" : "已保存类型";
        }

        static void BindRecordedCategory(ComboBox picker, TaskEntry entry)
        {
            bool untracked = entry.EffectiveCategory == WorkStatistics.Untracked;
            picker.ItemsSource = untracked ? CategoriesWithUntracked : WorkStatistics.CategoryNames;
            picker.SelectedIndex = untracked ? WorkStatistics.CategoryNames.Length : entry.EffectiveCategory;
        }

        void MarkNoteDirty()
        {
            dirty = noteTextDirty = true;
            C<TextBlock>("NoteSaveStatus").Text = "正在保存…";
        }

        void EditResult(TaskEntry entry, string value)
        {
            if (entry == null || entry.Result == value) return;
            entry.EditResult(value);
            engine.UpdateTaskName(entry);
            if (entry == Notes.Active) UpdateFocusCaption(engine.Task);
            if (entry == editedNote && C<TextBox>("NoteResult").Text != value) C<TextBox>("NoteResult").Text = value;
            if (entry == popupNote && popupResult != null && popupResult.Text != value) popupResult.Text = value;
            if (entry == editedNote)
            {
                C<TextBlock>("NoteHeading").Text = entry.Title;
                TextBox recordName = C<TextBox>("NoteName");
                if (!entry.ExplicitName && !recordName.IsKeyboardFocusWithin)
                {
                    bindingNote = true;
                    recordName.Text = entry.Title;
                    bindingNote = false;
                }
            }
            MarkNoteDirty(); RefreshLastRound(entry); RefreshTimelineLine(entry);
            UpdateMini();
        }

        void OpenNote(TaskEntry entry)
        {
            if (entry == null || !Notes.Entries.Contains(entry)) return;
            showingIdeas = false;
            batchMode = false;
            if (selectedProjectFilterKey != null)
            {
                string entryKey = Projects.ResolveProjectionKey(Projects.ProjectIdForNote(entry.Id));
                if (!String.Equals(entryKey, selectedProjectFilterKey, StringComparison.Ordinal))
                    SetSharedProjectFilter(null, false, true);
            }
            C<ComboBox>("RecordCategoryFilter").SelectedIndex = 0;
            C<TextBox>("NoteSearch").Clear();
            C<RadioButton>("FilterAll").IsChecked = true;
            C<RadioButton>("NotesNav").IsChecked = true;
            ShowNote(entry);
            UpdateNoteControls();
            ListBox list = C<ListBox>("NoteList");
            if (list.SelectedItem != null) list.ScrollIntoView(list.SelectedItem);
        }

        void UpdateNoteControls()
        {
            TaskEntry active = Notes.Active, finished = Notes.AtCompletion(engine);
            bool preparing = !engine.IsBreak && !engine.IsActive && !engine.HasInterruptedWork;
            bool canPlan = Notes.Enabled && !Notes.HidePlan && preparing;
            C<StackPanel>("TimerPlanPanel").Visibility = canPlan ? Visibility.Visible : Visibility.Collapsed;
            C<Grid>("TaskNamePanel").Visibility = preparing && (engine.Mode != TimerMode.Alarm || Notes.Enabled || MottoPlayback.UsesTaskName((MiniCaptionMode)settings.MiniCaptionChoice)) ? Visibility.Visible : Visibility.Collapsed;
            RefreshWorkDraftFields();
            UpdateWorkspace();
            Button shortcut = C<Button>("OpenTaskNote");
            shortcut.Visibility = Notes.Enabled && (active != null || (finished != null && !Notes.HideFinish)) ? Visibility.Visible : Visibility.Collapsed;
            shortcut.Content = active != null ? "查看本次工作记录" : "补记本次工作";
            C<Button>("FinishStopwatchNote").Visibility = active != null && !OpenFocus && engine.Mode == TimerMode.Stopwatch && engine.IsActive ? Visibility.Visible : Visibility.Collapsed;
            if (refreshPopupNote != null) refreshPopupNote();
            UpdateIdeaControls();
            if (!NotesVisible || showingIdeas) return;
            UpdateWeekReview();

            C<CheckBox>("EnableTaskNotes").IsChecked = Notes.Enabled;
            var showProjOpt = C<CheckBox>("ShowProjectEntryOption");
            if (showProjOpt != null) showProjOpt.IsChecked = ProjectEntryVisible;
            C<CheckBox>("ShowPlanOption").IsChecked = !Notes.HidePlan;
            C<CheckBox>("ShowFinishOption").IsChecked = !Notes.HideFinish;
            C<CheckBox>("ExpandFinishOption").IsChecked = !Notes.CollapseFinish;
            C<CheckBox>("ExpandFinishOption").IsEnabled = !Notes.HideFinish;
            C<StackPanel>("NoteOptions").Visibility = Notes.Enabled ? Visibility.Visible : Visibility.Collapsed;
            UpdateSettingsCaption();
            C<Button>("ExportTaskNotes").IsEnabled = Notes.Entries.Count > 0;
            C<TextBlock>("NoNotesHint").Text = Notes.Enabled ? "下一次开始倒计时、定点提醒或秒表时，任务会出现在这里。" : "点右上角「开启任务记录…」，从下一次计时开始记录。";
            SyncRecordProjectFilterCombo();
            RefreshNoteList();
        }

        void ShowNote(TaskEntry entry)
        {
            if (entry != pendingDelete) CancelNoteDeletion();
            if (entry == null || editedNote == null || entry.RoundKey != editedNote.RoundKey)
                C<Border>("RoundHistory").Visibility = Visibility.Collapsed;
            editedNote = entry;
            bindingNote = true;
            C<ContentControl>("NoteChecklist").Content = entry;
            C<TextBox>("NoteName").Text = entry == null ? "" : entry.Title;
            C<TextBox>("NoteResult").Text = entry == null ? "" : entry.Result;
            bindingNote = false;
            C<TextBlock>("NoteSaveStatus").Text = noteTextDirty ? "正在保存…" : "";
            C<StackPanel>("NoNotes").Visibility = entry == null ? Visibility.Visible : Visibility.Collapsed;
            C<ScrollViewer>("NoteEditor").Visibility = entry == null ? Visibility.Collapsed : Visibility.Visible;
            UpdateNoteDetails();
        }

        void UpdateWeekReview()
        {
            if (!NotesVisible || showingIdeas) return;
            lastReviewDay = DateTime.Today;
            TextBlock summary = C<TextBlock>("WeekPlanReview");
            summary.Visibility = Notes.Entries.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
            var week = Notes.ReviewForWeek(lastReviewDay);
            if (Notes.Entries.Count > 0) summary.Text = "本周计划     " + week.Summary;
            C<Button>("OpenPlanCheck").Visibility = week.Reviewed + week.Pending > 0 ? Visibility.Visible : Visibility.Collapsed;
            var bar = C<ProgressBar>("WeekProgressBar");
            bar.Visibility = week.Planned > 0 ? Visibility.Visible : Visibility.Collapsed;
            bar.Maximum = Math.Max(1, week.Planned); bar.Value = week.Done;
            C<Button>("WeekProgressLink").Visibility = C<Button>("OpenPlanCheck").Visibility;
        }

        void UpdateNoteDetails()
        {
            if (editedNote == null) return;
            C<TextBlock>("NoteHeading").Text = editedNote.Title;
            string range = editedNote.Started.ToString("yyyy-MM-dd HH:mm:ss");
            if (editedNote.Ended.HasValue)
            {
                DateTimeOffset end = editedNote.Ended.Value;
                range += "  至  " + end.ToString(end.Date == editedNote.Started.Date ? "HH:mm:ss" : "yyyy-MM-dd HH:mm:ss");
            }
            string details = editedNote.ModeName + "  ·  " + editedNote.StatusName + "  ·  " + range;
            if (editedNote.Mode != TimerMode.Alarm)
            {
                string pid = Projects.ProjectIdForNote(editedNote.Id);
                details += Environment.NewLine + "开始时类型  " + editedNote.StartCategoryName;
                if (ProjectEntryVisible && !String.IsNullOrEmpty(pid))
                    details += "    项目  " + ProjectDisplayName(pid, true);
                if (editedNote.PlannedMs.HasValue) details += "    计划时长  " + DurationText(editedNote.PlannedMs.Value);
                if (editedNote.Outcome != NoteOutcome.Active) details += "    计入工时  " + JournalPages.Duration(editedNote.WorkTicks, false);
            }
            C<TextBlock>("NoteDetails").Text = details;
            UpdateGroupProgress();
            bool canAdjust = editedNote.Mode != TimerMode.Alarm && editedNote.Outcome != NoteOutcome.Active;
            C<StackPanel>("NoteCategoryPanel").Visibility = canAdjust ? Visibility.Visible : Visibility.Collapsed;
            BindRecordedCategory(C<ComboBox>("NoteCategory"), editedNote);
            C<ComboBox>("NoteAchievement").SelectedIndex = (int)editedNote.Achievement;
            bool hasRelated = Notes.Entries.Any(e => e != editedNote && e.RoundKey == editedNote.RoundKey);
            var projPanel = C<WrapPanel>("NoteProjectPanel");
            if (projPanel != null)
            {
                bool showProj = editedNote.Mode != TimerMode.Alarm && ProjectEntryVisible;
                projPanel.Visibility = showProj ? Visibility.Visible : Visibility.Collapsed;
                if (showProj)
                {
                    BindNoteProjectPicker(C<ComboBox>("NoteProject"), editedNote);
                    C<ComboBox>("NoteProject").IsEnabled = !Projects.IsFutureSchemaReadOnly;
                    C<Button>("NoteProjectApplyGroup").Visibility = hasRelated && !Projects.IsFutureSchemaReadOnly ? Visibility.Visible : Visibility.Collapsed;
                }
            }
            var planAction = C<Button>("PlanFromNote");
            planAction.Visibility = editedNote.Mode == TimerMode.Alarm ? Visibility.Collapsed : Visibility.Visible;
            planAction.Content = settings.Planner.Find(editedNote.PlannerId) == null ? L("加入我的计划","Plan this task") : L("查看计划","View plan");
            C<WrapPanel>("RoundActions").Visibility = canAdjust || hasRelated || editedNote.Mode != TimerMode.Alarm ? Visibility.Visible : Visibility.Collapsed;
            C<Button>("ContinueNote").Visibility = canAdjust ? Visibility.Visible : Visibility.Collapsed;
            C<Button>("RelatedRounds").Visibility = hasRelated ? Visibility.Visible : Visibility.Collapsed;
            C<Button>("RelatedRounds").Margin = new Thickness(canAdjust ? 6 : 0, 0, 0, 0);
        }

        void ExportTaskNotes()
        {
            if (Notes.Entries.Count == 0) return;
            TextBlock status = C<TextBlock>("NoteSaveStatus");
            try
            {
                string path = chooseExportPath("森时工作记录-" + DateTime.Today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) + ".jsonl");
                if (String.IsNullOrEmpty(path)) { status.Text = "已取消导出"; return; }
                engine.RecordWorkThrough(DateTime.UtcNow);
                int rows = reviewLog.ExportTasks(path, Notes);
                status.Text = "已导出 " + rows + " 条记录"; status.ToolTip = path;
            }
            catch (Exception ex)
            {
                if (!ReviewLog.IsFileError(ex) && !(ex is ArgumentException)) throw;
                status.Text = "导出失败，请另选位置"; status.ToolTip = ex.Message;
            }
        }

        bool IsReviewablePopupEntry(TaskEntry entry)
        {
            return entry != null && (Notes.AtCompletion(engine) == entry || Notes.RecentCompletedForBreak(engine) == entry);
        }

        FrameworkElement AddFinishNote(Window popup, Grid content, FinishOptions options)
        {
            TaskEntry entry = Notes.AtCompletion(engine);
            if (entry != null) return AttachFinishNote(popup, content, entry, !Notes.CollapseFinish, null, options);
            double extraSession = 0;
            if (CanContinueWorkRound && ProjectEntryVisible && !Projects.IsFutureSchemaReadOnly &&
                Projects.AllProjects().Count > 0 && !String.IsNullOrEmpty(engine.WorkSessionId))
            {
                string sid = engine.WorkSessionId;
                string pid = Projects.ProjectIdForSession(sid);
                var opts = BuildEntryProjectOptions(pid);
                var row = new WrapPanel { HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 8, 0, 2) };
                row.Children.Add(new TextBlock { Text = "本轮项目", VerticalAlignment = VerticalAlignment.Center, FontSize = 12, Foreground = UiTheme.Get("Muted") });
                var picker = new ComboBox
                {
                    Name = "FinishSessionProject",
                    ItemsSource = opts,
                    SelectedIndex = Math.Max(0, opts.FindIndex(o => String.Equals(o.Key ?? "", pid ?? "", StringComparison.Ordinal))),
                    Width = 152,
                    Height = 28,
                    Margin = new Thickness(7, 0, 0, 0),
                    Style = (Style)window.FindResource("WorkPicker"),
                    ToolTip = "修改将更正整轮的项目归属；若从此刻换项目，请点「结束并开始另一项」"
                };
                System.Windows.Automation.AutomationProperties.SetName(picker, "更正本轮项目");
                ApplyProjectComboTemplate(picker, 118);
                picker.DropDownOpened += delegate { PauseAutoBreakForEditing(); };
                picker.SelectionChanged += delegate
                {
                    var picked = picker.SelectedItem as ProjectFilterOption;
                    if (picked == null) return;
                    Projects.BindSession(sid, picked.Key ?? "");
                    Save();
                    RefreshAllProjectViews();
                };
                row.Children.Add(picker);
                row.Children.Add(new TextBlock { Text = "改标更正整轮", VerticalAlignment = VerticalAlignment.Center, FontSize = 11, Foreground = UiTheme.Get("Muted"), Margin = new Thickness(7, 0, 0, 0) });
                Grid.SetRow(row, content.RowDefinitions.Count);
                content.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
                content.Children.Add(row);
                extraSession = 40;
            }
            if (options == null) return content;
            double initial = popup.Height + extraSession;
            options.Resize = delegate { FitFinishPopup(popup, content, initial + options.Extra); };
            options.Resize();
            return new ScrollViewer { Content = content, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled };
        }

        FrameworkElement AddBreakFinishNote(Window popup, Grid content, Action<double> resizeHost)
        {
            TaskEntry entry = Notes.RecentCompletedForBreak(engine);
            if (entry == null) return content;
            return AttachFinishNote(popup, content, entry, false, resizeHost);
        }

        FrameworkElement AttachFinishNote(Window popup, Grid content, TaskEntry entry, bool expandedByDefault, Action<double> resizeHost, FinishOptions options = null)
        {
            TextBox editor = new TextBox { Name = "FinishNoteResult", Text = entry.Result, MaxLength = TaskNotebook.TextLimit,
                AcceptsReturn = true, TextWrapping = TextWrapping.Wrap, Height = 76, VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
                VerticalContentAlignment = VerticalAlignment.Top, Style = (Style)window.FindResource("Field"), Margin = new Thickness(0, 6, 0, 0) };
            System.Windows.Automation.AutomationProperties.SetName(editor, "实际完成与补充");
            var body = new StackPanel { Margin = new Thickness(0, 8, 0, 0) };
            var category = new ComboBox { Name = "FinishWorkCategory",
                Style = (Style)window.FindResource("WorkPicker"), Width = 125, Height = 30, Margin = new Thickness(9, 0, 0, 0) };
            if (entry.Mode != TimerMode.Alarm)
            {
                var row = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(0, 9, 0, 4) };
                row.Children.Add(new TextBlock { Text = "工作类型", VerticalAlignment = VerticalAlignment.Center });
                BindRecordedCategory(category, entry);
                System.Windows.Automation.AutomationProperties.SetName(category, "调整本次工作类型");
                row.Children.Add(category); body.Children.Add(row);
                category.DropDownOpened += delegate { PauseAutoBreakForEditing(); };
                category.SelectionChanged += delegate { ChangeRecordedCategory(entry, category.SelectedIndex); };
                row.Children.Add(new TextBlock { Text = "工作结果", Margin = new Thickness(12, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center });
                popupAchievement = new ComboBox { Name = "FinishAchievement", ItemsSource = TaskEntry.ResultLabels,
                    SelectedIndex = (int)entry.Achievement, Width = 99, Height = 30, Margin = new Thickness(6, 0, 0, 0), Style = (Style)window.FindResource("WorkPicker") };
                var resultPicker = popupAchievement;
                resultPicker.DropDownOpened += delegate { PauseAutoBreakForEditing(); };
                resultPicker.SelectionChanged += delegate { SetAchievement(entry, resultPicker.SelectedIndex); };
                row.Children.Add(resultPicker);
                popupContinue = new Button { Name = "FinishContinue", Content = "接着做下一轮…", Style = (Style)window.FindResource("SoftButton"),
                    HorizontalAlignment = HorizontalAlignment.Left, Margin = new Thickness(0, 0, 0, 6),
                    Visibility = entry.Achievement == WorkResult.Continue ? Visibility.Visible : Visibility.Collapsed };
                popupContinue.Click += delegate { PauseAutoBreakForEditing(); PrepareAnotherRound(entry); };
                body.Children.Add(popupContinue);
                if (ProjectEntryVisible && (Projects.AllProjects().Count > 0 || !String.IsNullOrEmpty(Projects.ProjectIdForNote(entry.Id))))
                {
                    var projRow = new WrapPanel { Margin = new Thickness(0, 2, 0, 4) };
                    projRow.Children.Add(new TextBlock { Text = "所属项目", VerticalAlignment = VerticalAlignment.Center });
                    var projPicker = new ComboBox
                    {
                        Name = "FinishWorkProject",
                        Style = (Style)window.FindResource("WorkPicker"),
                        Width = 152,
                        Height = 30,
                        Margin = new Thickness(9, 0, 0, 0),
                        IsEnabled = !Projects.IsFutureSchemaReadOnly
                    };
                    System.Windows.Automation.AutomationProperties.SetName(projPicker, "调整本次所属项目");
                    ApplyProjectComboTemplate(projPicker, 118);
                    BindPopupProjectPicker(projPicker, entry);
                    projPicker.DropDownOpened += delegate { PauseAutoBreakForEditing(); };
                    projPicker.SelectionChanged += delegate
                    {
                        if (bindingPopupProject) return;
                        var picked = projPicker.SelectedItem as ProjectFilterOption;
                        if (picked != null) ChangeRecordedProject(entry, picked.Key ?? "");
                    };
                    popupProject = projPicker;
                    projRow.Children.Add(projPicker);
                    projRow.Children.Add(new TextBlock
                    {
                        Text = "改标更正整轮",
                        FontSize = 11,
                        Foreground = UiTheme.Get("Muted"),
                        VerticalAlignment = VerticalAlignment.Center,
                        Margin = new Thickness(8, 0, 0, 0),
                        ToolTip = "修改项目或工作类型会更正整轮归属；若从此刻换项目，请使用「结束并开始另一项」"
                    });
                    body.Children.Add(projRow);
                }
            }
            body.Children.Insert(0, new ContentControl { Name = "FinishChecklist", Tag=options==null?null:"SingleReview", Content = entry, Focusable = false,
                HorizontalContentAlignment = HorizontalAlignment.Stretch, ContentTemplate = (DataTemplate)window.FindResource("PlanReviewTemplate") });
            body.Children.Add(new TextBlock { Text = "结束记录 · 实际完成与补充", FontWeight = FontWeights.SemiBold, FontSize = 12, Margin = new Thickness(0, 10, 0, 0) });
            body.Children.Add(editor);
            var carry = new TextBlock { Name = "FinishCarryCount", FontSize = 12, Foreground = Color("#537351"),
                HorizontalAlignment = HorizontalAlignment.Right, Margin = new Thickness(0,5,0,0) };
            body.Children.Add(carry);
            AttachReturnStep(body,entry);
            Expander fold = new Expander { Name = "FinishNoteFold", Header = resizeHost == null ? "核对计划与补记（选填）" : "核对刚才的计划与补记（选填）",
                IsExpanded = expandedByDefault, Content = body, FontSize = 13,
                Foreground = Color("#506A51"), Margin = new Thickness(0, 10, 0, 0) };
            bool pinned=options!=null;
            if(pinned){
                fold.Content=null;
                fold.HorizontalContentAlignment=HorizontalAlignment.Stretch;
                fold.VerticalContentAlignment=VerticalAlignment.Stretch;
                fold.Content=new ScrollViewer{Name="FinishDetailScroll",Content=body,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,
                    HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled,CanContentScroll=false};
                content.RowDefinitions[1].Height=GridLength.Auto;
            }
            fold.PreviewMouseDown += delegate { PauseAutoBreakForEditing(); };
            body.GotKeyboardFocus += delegate { PauseAutoBreakForEditing(); };
            Grid.SetRow(fold, content.RowDefinitions.Count);
            content.RowDefinitions.Add(new RowDefinition { Height = pinned?new GridLength(1,GridUnitType.Star):GridLength.Auto }); content.Children.Add(fold);
            Button adjust = null;
            if (entry.Mode != TimerMode.Alarm)
            {
                adjust = new Button { Name = "FinishAdjustPlan", Content = "调整计划…",
                    Style = (Style)window.FindResource("HistoryAction"), FontSize = 12, Padding = new Thickness(9, 4, 9, 4),
                    HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Top,
                    Margin = new Thickness(0, 7, 0, 0), ToolTip = "修改、取消或补充本轮事项，保留开工原文" };
                adjust.Click += delegate
                {
                    if (popupResult != editor || !Notes.Enabled || Notes.HideFinish || !IsReviewablePopupEntry(entry)) return;
                    PauseAutoBreakForEditing();
                    fold.IsExpanded = true;
                    OpenPlanManager(entry, true);
                };
                var editLinks=new StackPanel{Orientation=Orientation.Horizontal,HorizontalAlignment=HorizontalAlignment.Right,VerticalAlignment=VerticalAlignment.Top};
                if(pinned&&entry.Items.Count>=7){
                    var noteLink=new Button{Name="JumpToResult",Style=(Style)window.FindResource("HistoryAction"),Content=L("写补记","Note"),
                        FontSize=12,Padding=new Thickness(6,4,6,4),Margin=adjust.Margin};
                    noteLink.Click+=delegate{
                        PauseAutoBreakForEditing();fold.IsExpanded=true;
                        popup.Dispatcher.BeginInvoke(new Action(delegate{if(popupResult==editor){editor.BringIntoView();editor.Focus();}}));
                    };
                    editLinks.Children.Add(noteLink);
                }
                editLinks.Children.Add(adjust);Grid.SetRow(editLinks,Grid.GetRow(fold));content.Children.Add(editLinks);
                editLinks.SetBinding(UIElement.VisibilityProperty,new System.Windows.Data.Binding("Visibility"){Source=adjust});
            }
            double baseHeight = popup.Height;
            Action layout = delegate
            {
                bool visible = Notes.Enabled && !Notes.HideFinish && IsReviewablePopupEntry(entry);
                fold.Visibility = visible ? Visibility.Visible : Visibility.Collapsed;
                if (adjust != null) adjust.Visibility = fold.Visibility;
                double extra = 0;
                if (visible)
                {
                    var group = GroupFor(entry);
                    UpdatePlanChecklist(entry, group);
                    var status = PlanProgress.ForGroup(group);
                    int pending = entry.Items.Count(i => i.Included && status[i.Key] == false);
                    carry.Visibility = entry.HasPlan && entry.Mode != TimerMode.Alarm && !Notes.HidePlan ? Visibility.Visible : Visibility.Collapsed;
                    carry.Text = pending == 0 ? "本轮没有待续事项" : "接着做时带入 " + pending + " 项";
                    extra += 36;
                    if (fold.IsExpanded)
                    {
                        body.Measure(new Size(popup.Width - 86, Double.PositiveInfinity));
                        extra += Math.Ceiling(body.DesiredSize.Height);
                    }
                }
                if (resizeHost != null)
                {
                    resizeHost(extra);
                    return;
                }
                FitFinishPopup(popup, content, baseHeight + Math.Min(extra,520) + (options == null ? 0 : options.Extra));
            };
            if (resizeHost != null) breakOverlayRelayout = layout;
            if (options != null) options.Resize = layout;
            popupNote = entry; popupResult = editor; popupCategory = category; popupFold = fold; refreshPopupNote = layout;
            fold.Expanded += delegate { PauseAutoBreakForEditing(); layout(); };
            fold.Collapsed += delegate { layout(); };
            editor.TextChanged += delegate { if (popupNote == entry && IsReviewablePopupEntry(entry)) EditResult(entry, editor.Text); };
            popup.Closed += delegate
            {
                if (popupResult == editor) { popupNote = null; popupResult = null; popupCategory = null; popupProject = null; popupAchievement = null; popupContinue = null; popupFold = null; refreshPopupNote = null; }
            };
            layout();
            var frame=new ScrollViewer { Content = content, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled };
            if(pinned){
                // 普通尺寸只滚动补记区。极矮工作区以及同时到期的提醒需要保留整页可达性。
                Action fit=delegate{
                    var notices=content.Children.OfType<ScrollViewer>().FirstOrDefault();
                    double wanted=0;
                    foreach(var child in content.Children.OfType<FrameworkElement>().Where(c=>Grid.GetRow(c)<3)){
                        child.Measure(new Size(Math.Max(100,popup.Width-63),Double.PositiveInfinity));
                        wanted+=child.DesiredSize.Height;
                    }
                    bool whole=popup.Height-54<wanted+(fold.IsExpanded?95:30);
                    if(!fold.IsExpanded&&notices!=null&&notices.MaxHeight<=135&&popup.Height>=290)whole=false;
                    frame.VerticalScrollBarVisibility=whole?ScrollBarVisibility.Auto:ScrollBarVisibility.Disabled;
                };
                var before=layout;
                layout=delegate{before();fit();};
                options.Resize=layout;refreshPopupNote=layout;
                popup.SizeChanged+=delegate{fit();};fit();
            }
            return frame;
        }
    }
}
