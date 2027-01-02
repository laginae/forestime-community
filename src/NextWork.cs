// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        bool bindingWorkDraft;
        bool confirmInheritReplacement;
        string durationShown;
        sealed class WorkInheritance
        {
            internal string Key;
            internal NextWorkDraft Draft;
        }

        static string InheritedDuration(long? milliseconds)
        {
            if (!milliseconds.HasValue || milliseconds < 1000 || milliseconds > TimerEngine.MaximumDurationMs || milliseconds.Value % 1000 != 0) return null;
            var time = TimeSpan.FromMilliseconds(milliseconds.Value);
            return ((int)time.TotalHours).ToString("00") + ":" + time.Minutes.ToString("00") + ":" + time.Seconds.ToString("00");
        }

        WorkInheritance PreviousWork(bool withPlanLinks = true)
        {
            TaskEntry entry = null;
            if (Notes.Enabled)
            {
                if (!String.IsNullOrEmpty(engine.TaskNoteId))
                    entry = Notes.Entries.FirstOrDefault(e => e.Id == engine.TaskNoteId && e.Mode != TimerMode.Alarm);
                if (entry == null && engine.State == RunState.Idle && !engine.IsBreak)
                    entry = Notes.Entries.Where(e => e.Mode != TimerMode.Alarm && e.Outcome != NoteOutcome.Active)
                        .OrderBy(e => e.Ended ?? e.Started).ThenBy(e => e.Started).LastOrDefault();
            }
            if (entry != null)
            {
                string name = !entry.ExplicitName && !entry.HasPlan && String.IsNullOrWhiteSpace(entry.Result) ? "" : entry.Title;
                string plan = !Notes.HidePlan ? entry.Plan ?? "" : "";
                if (String.IsNullOrWhiteSpace(name) && String.IsNullOrWhiteSpace(plan)) return null;
                var book = settings.EnsureProjectBook();
                string entryPid = book.ProjectIdForNote(entry.Id);
                var draft = new NextWorkDraft { Category = entry.Outcome == NoteOutcome.Active ? work.Category : entry.EffectiveCategory,
                    PlannerId = entry.PlannerId,
                    Name = name, Plan = plan, Duration = entry.Mode == TimerMode.Countdown ? InheritedDuration(entry.PlannedMs) : null,
                    PreviousRoundId = entry.Id, RoundGroupId = entry.RoundKey, InheritedTitle = entry.Title,
                    ProjectChoice = ProjectChoice.ForProject(entryPid, false) };
                if (withPlanLinks && !Notes.HidePlan) entry.CopyPlanTo(draft, true, PlanProgress.ForGroup(GroupFor(entry)));
                return new WorkInheritance { Key = "note/" + entry.Id, Draft = draft };
            }

            TimerSnapshot snapshot = engine.Snapshot();
            SuspendedWork interrupted = engine.IsBreak ? snapshot.SuspendedWork : null;
            if (interrupted == null && (engine.State == RunState.Idle || engine.IsBreak || engine.Mode == TimerMode.Alarm || engine.IsBreakDelay || engine.IsReminderDelay)) return null;
            TimerMode mode = interrupted == null ? engine.Mode : (TimerMode)interrupted.Mode;
            string currentName = interrupted == null ? engine.TaskName : interrupted.TaskName;
            if (String.IsNullOrWhiteSpace(currentName) || currentName == TaskEntry.ModeLabel(mode) + "任务") return null;
            double milliseconds = interrupted == null ? engine.DurationMs : interrupted.DurationMs;
            string currentSid = interrupted == null ? engine.WorkSessionId : interrupted.WorkSessionId;
            string sessionPid = settings.EnsureProjectBook().ProjectIdForSession(currentSid);
            string key = "timer/" + LocalFiles.Hash(snapshot.DeadlineTicks + "/" + snapshot.StartedTicks + "/" + currentName);
            return new WorkInheritance { Key = key, Draft = new NextWorkDraft { Category = work.Category, Name = currentName,
                Plan = "", Duration = mode == TimerMode.Countdown ? InheritedDuration((long)milliseconds) : null,
                ProjectChoice = ProjectChoice.ForProject(sessionPid, false) } };
        }

        bool AutoPrepareInheritedWork()
        {
            if (settings.DisableWorkInheritance || settings.NextWork != null || !String.IsNullOrWhiteSpace(settings.DraftTaskName) ||
                (settings.DraftProjectChoice != null && settings.DraftProjectChoice.IsExplicitUserSelection) ||
                (Notes.Enabled && !Notes.HidePlan && !String.IsNullOrWhiteSpace(Notes.DraftPlan))) return false;
            WorkInheritance previous = PreviousWork();
            if (previous == null || previous.Key == settings.LastInheritedWork) return false;
            var planned = settings.Planner.Find(previous.Draft.PlannerId);
            if (!String.IsNullOrEmpty(previous.Draft.PlannerId) && (planned==null || planned.Done || planned.Milestone))return false;
            // 跨项目时不自动复制旧计划与关联键，新任务优先遵循当前有效默认项目（01 §一 / 02 §1）。
            var book = settings.EnsureProjectBook();
            string defaultPid = book.ActiveDefaultProjectId(LocalFiles.Day(DateTime.Today)) ?? "";
            string prevPid = previous.Draft.ProjectChoice != null && previous.Draft.ProjectChoice.Kind == ProjectChoiceKind.ExplicitProject
                ? (previous.Draft.ProjectChoice.ProjectId ?? "") : "";
            if (!String.Equals(defaultPid, prevPid, StringComparison.Ordinal))
            {
                // 默认项目取消或到期同样是边界。需要继续上一项时仍可手动继承。
                return false;
            }
            previous.Draft.ProjectChoice = ProjectChoice.Auto();
            settings.NextWork = previous.Draft;
            SyncPendingPlan();
            settings.LastInheritedWork = previous.Key;
            dirty = true;
            return true;
        }

        void CancelInheritConfirmation()
        {
            confirmInheritReplacement = false;
            C<Button>("InheritLastWork").Content = "继承上项";
        }

        void InheritPreviousWork()
        {
            WorkInheritance previous = PreviousWork();
            if (previous == null) { Feedback("暂无可继承的工作任务。", false); return; }
            if (previous.Draft.ProjectChoice != null) previous.Draft.ProjectChoice.Origin = ProjectChoiceOrigin.User;
            NextWorkDraft next = settings.NextWork;
            bool sameProject = (next == null || next.ProjectChoice == null)
                ? (previous.Draft.ProjectChoice == null || previous.Draft.ProjectChoice.Kind == ProjectChoiceKind.Auto)
                : next.ProjectChoice.EqualsChoice(previous.Draft.ProjectChoice);
            bool same = next != null && next.Category == previous.Draft.Category && next.Name == previous.Draft.Name &&
                next.Plan == previous.Draft.Plan && (next.Duration ?? "") == (previous.Draft.Duration ?? "") && sameProject;
            bool hasDraft = next != null || !String.IsNullOrWhiteSpace(settings.DraftTaskName) ||
                (settings.DraftProjectChoice != null && settings.DraftProjectChoice.IsExplicitUserSelection) ||
                (Notes.Enabled && !Notes.HidePlan && !String.IsNullOrWhiteSpace(Notes.DraftPlan));
            if (hasDraft && !same && !confirmInheritReplacement)
            {
                confirmInheritReplacement = true;
                C<Button>("InheritLastWork").Content = "确认替换";
                Feedback("当前已有下一项内容（含项目预设），再点一次可替换为上一项。", false);
                return;
            }
            settings.NextWork = previous.Draft;
            settings.LastInheritedWork = previous.Key;
            CancelInheritConfirmation();
            UpdateView(); Save();
            Feedback(same ? "当前已继承上一项工作。" : "已继承上一项工作（含原项目与未完成计划），可继续修改。", false);
        }

        void ClearPreparedWork()
        {
            settings.NextWork = null;
            CancelInheritConfirmation();
            UpdateView(); Save();
        }
        NextWorkDraft UpcomingWork
        {
            get { return engine.Mode != TimerMode.Alarm && (engine.IsBreak || (!engine.IsActive && !engine.HasInterruptedWork)) ? settings.NextWork : null; }
        }
        NextWorkDraft PrepareWork()
        {
            if (settings.NextWork == null) settings.NextWork = new NextWorkDraft {
                Category = work.Category, Name = settings.DraftTaskName ?? "", Plan = Notes.Enabled && !Notes.HidePlan ? Notes.DraftPlan ?? "" : "",
                ProjectChoice = settings.DraftProjectChoice == null ? ProjectChoice.Auto() : settings.DraftProjectChoice.Copy() };
            return settings.NextWork;
        }
        void RefreshPlanOrigin()
        {
            var next = UpcomingWork;
            bool show = next != null && Notes.Enabled && !Notes.HidePlan && !next.PlanEdited &&
                !String.IsNullOrWhiteSpace(next.InheritedTitle) && !String.IsNullOrWhiteSpace(next.Plan) &&
                !String.Equals((next.Name ?? "").Trim(), next.InheritedTitle, StringComparison.Ordinal);
            C<DockPanel>("InheritedHint").Visibility = show ? Visibility.Visible : Visibility.Collapsed;
            if (show)
            {
                var hint = C<TextBlock>("InheritedFrom");
                hint.Text = "计划来自「" + ShortTask(next.InheritedTitle) + "」"; hint.ToolTip = next.InheritedTitle;
            }
        }

        void WireNextWork()
        {
            C<Button>("ClearInheritedPlan").Click += delegate
            {
                var next = UpcomingWork;
                if (next == null || next.PlanEdited || C<DockPanel>("InheritedHint").Visibility != Visibility.Visible) return;
                next.Plan = ""; next.PlanEdited = true; next.Links = null;
                RefreshWorkDraftFields(); Save();
            };
            C<CheckBox>("AutoInheritWork").Click += delegate {
                settings.DisableWorkInheritance = C<CheckBox>("AutoInheritWork").IsChecked != true;
                CancelInheritConfirmation();
                if (!settings.DisableWorkInheritance) AutoPrepareInheritedWork();
                UpdateView(); Save();
            };
            C<Button>("InheritLastWork").Click += delegate { InheritPreviousWork(); };
            foreach (string id in new[] { "BudgetBeforeWork", "BudgetDuringBreak" })
                C<Button>(id).Click += delegate { OpenDraftBudget(); };
            C<Button>("ClearStartWork").Click += delegate { ClearPreparedWork(); };
            var name = C<TextBox>("NextWorkName"); var plan = C<TextBox>("NextWorkPlan");
            var duration = C<TextBox>("NextDuration");
            duration.TextChanged += delegate {
                if (bindingWorkDraft || !engine.IsBreak) return;
                CancelInheritConfirmation(); PrepareWork().Duration = duration.Text.Trim(); dirty = true; C<Button>("ClearNextWork").Visibility = Visibility.Visible;
                UpdateFocusActions();
            };
            foreach (int minutes in new[] { 5, 15, 25, 45 })
            {
                int choice = minutes;
                C<Button>("Next" + choice).Click += delegate { duration.Text = "00:" + choice.ToString("00") + ":00"; };
            }
            name.TextChanged += delegate {
                if (bindingWorkDraft || !engine.IsBreak) return;
                CancelInheritConfirmation(); PrepareWork().Name = name.Text; dirty = true; C<Button>("ClearNextWork").Visibility = Visibility.Visible;
                RefreshPlanOrigin(); UpdateFocusActions();
            };
            plan.TextChanged += delegate {
                if (bindingWorkDraft || !engine.IsBreak) return;
                CancelInheritConfirmation(); var upcoming = PrepareWork(); upcoming.Plan = plan.Text; upcoming.PlanEdited = true;
                dirty = true; C<Button>("ClearNextWork").Visibility = Visibility.Visible; RefreshPlanOrigin();
            };
            C<Button>("StartPreparedWork").Click += delegate { if (engine.IsBreak) StartNewFocus(); };
            C<Button>("ClearNextWork").Click += delegate {
                if (!engine.IsBreak) return;
                ClearPreparedWork();
            };
        }
        static void SetDraftText(TextBox field, string value)
        {
            value = value ?? "";
            if (field.Text != value) field.Text = value;
        }
        void RefreshInheritedPlan(NextWorkDraft next)
        {
            if(next!=null && !String.IsNullOrEmpty(next.PlannerId))
            {
                var p=settings.Planner.Find(next.PlannerId);
                if(p==null||p.Done||p.Milestone){
                    if(settings.NextWork==next)ClearAutoPlan(next.PlannerId);
                    else UnlinkPlanDraft(next);
                    return;
                }
                if(!next.PlanEdited && next.InheritedTitle!=null && next.Name==next.InheritedTitle && next.Name!=p.Title)
                {next.Name=next.InheritedTitle=p.Title;dirty=true;}
            }
            if (next == null || next.PlanEdited || !Notes.Enabled || Notes.HidePlan) return;
            if (next.InheritedTitle == null ? !next.RemainingPlanOnly : next.Name != next.InheritedTitle) return;
            var plan = settings.Planner.Find(next.PlannerId);
            if (plan != null)
            {
                var snapshot = SummaryOf(plan).Draft();
                if (snapshot.Plan.Length <= TaskNotebook.PlanLimit)
                {
                    if (next.Plan != snapshot.Plan) dirty = true;
                    next.Plan = snapshot.Plan; next.Links = snapshot.Links;
                }
                return;
            }
            var source = Notes.Entries.FirstOrDefault(e => e.Id == next.PreviousRoundId);
            if (source != null && source.CopyPlanTo(next, true, PlanProgress.ForGroup(GroupFor(source)))) dirty = true;
        }
        void RefreshWorkDraftFields()
        {
            var next = UpcomingWork;
            RefreshInheritedPlan(next);
            next=UpcomingWork;
            string name = next == null ? settings.DraftTaskName : next.Name;
            string plan = next == null ? Notes.DraftPlan : next.Plan;
            bindingWorkDraft = true;
            try
            {
                SetDraftText(C<TextBox>("TaskNameBox"), name);
                SetDraftText(C<TextBox>("TimerPlanBox"), plan);
                if (engine.IsBreak)
                {
                    SetDraftText(C<TextBox>("NextDuration"), next == null ? null : next.Duration);
                    C<TextBlock>("NextDurationHint").Text = "计时时长 · 留空沿用 " + DurationText(settings.DraftDurationMs);
                    SetDraftText(C<TextBox>("NextWorkName"), name);
                    SetDraftText(C<TextBox>("NextWorkPlan"), plan);
                }
                int category = next == null ? work.Category : next.Category;
                C<ComboBox>("CategoryPicker").SelectedIndex = category < 0 ? WorkStatistics.CategoryNames.Length : category;
            }
            finally { bindingWorkDraft = false; }
            string budget = next != null && next.TaskEstimateMinutes.HasValue ? "预计 " + MinutesInput(next.TaskEstimateMinutes) + " 分" : "预计用时";
            C<Button>("BudgetBeforeWork").Content = C<Button>("BudgetDuringBreak").Content = budget;
            C<Button>("BudgetBeforeWork").Visibility = engine.Mode == TimerMode.Alarm ? Visibility.Collapsed : Visibility.Visible;
            C<StackPanel>("NextWorkPanel").Visibility = engine.IsBreak ? Visibility.Visible : Visibility.Collapsed;
            C<StackPanel>("NextPlanPanel").Visibility = Notes.Enabled && !Notes.HidePlan ? Visibility.Visible : Visibility.Collapsed;
            C<Button>("ClearNextWork").Visibility = next != null ? Visibility.Visible : Visibility.Collapsed;
            bool showInherit = engine.Mode != TimerMode.Alarm && (engine.IsBreak || (!engine.IsActive && !engine.HasInterruptedWork));
            C<Grid>("InheritWorkPanel").Visibility = showInherit ? Visibility.Visible : Visibility.Collapsed;
            C<CheckBox>("AutoInheritWork").IsChecked = !settings.DisableWorkInheritance;
            C<Button>("InheritLastWork").IsEnabled = showInherit && PreviousWork(false) != null;
            C<Button>("ClearStartWork").Visibility = showInherit && !engine.IsBreak && next != null ? Visibility.Visible : Visibility.Collapsed;
            C<TextBlock>("ConfigSubtitle").Margin = new Thickness(0, 6, 0, showInherit ? 10 : 22);
            RefreshPlanOrigin();
            if (!engine.IsActive && !engine.HasInterruptedWork && !engine.IsBreak && engine.Mode==TimerMode.Countdown) {
                string value=next==null?null:next.Duration;
                if (durationShown!=value) {
                    durationShown=value;
                    try { SetDurationBoxes(QueuedDuration(next,settings.DraftDurationMs)); }
                    catch (ArgumentException) { SetDurationBoxes(settings.DraftDurationMs); }
                }
            } else durationShown=null;
        }
        static double QueuedDuration(NextWorkDraft next, double fallback)
        {
            if (next == null || String.IsNullOrWhiteSpace(next.Duration)) return fallback;
            var parts = next.Duration.Split(':');
            int h, m, s;
            if (parts.Length != 3 || !Int32.TryParse(parts[0], out h) || !Int32.TryParse(parts[1], out m) || !Int32.TryParse(parts[2], out s)
                || h < 0 || h > 99 || m < 0 || m > 59 || s < 0 || s > 59)
                throw new ArgumentException("下一项时长请按 小时:分钟:秒 填写，例如 00:45:00。");
            double ms = (h * 3600 + m * 60 + s) * 1000.0;
            TimerEngine.ValidateDuration(ms); return ms;
        }
        NextWorkDraft CreateRoundDraft(TaskEntry entry, bool remainingOnly)
        {
            string entryPid = settings.EnsureProjectBook().ProjectIdForNote(entry.Id);
            var draft = new NextWorkDraft { Category = entry.EffectiveCategory, Name = entry.Title, PreviousRoundId = entry.Id,
                PlannerId = entry.PlannerId,
                RoundGroupId = entry.RoundKey, Duration = InheritedDuration(entry.PlannedMs), RemainingPlanOnly = remainingOnly,
                ProjectChoice = ProjectChoice.ForProject(entryPid, true) };
            if (Notes.Enabled && !Notes.HidePlan) entry.CopyPlanTo(draft, remainingOnly, PlanProgress.ForGroup(GroupFor(entry)));
            return draft;
        }

        void StartWorkSession(TimerMode mode, double duration, string reminderText, DateTime now, NextWorkDraft continuation = null)
        {
            if(continuation==null)SyncPendingPlan();
            CancelInheritConfirmation();
            if (engine.IsBreak && engine.IsLongBreak) settings.ResetFocusCycle();
            else settings.PendingLongBreak = false;
            settings.ClearBreakDelayTracking();
            settings.ClearBreakPauseSnooze();
            var next = continuation ?? settings.NextWork;
            var book = settings.EnsureProjectBook();
            ProjectChoice effectiveChoice = next != null && next.ProjectChoice != null
                ? next.ProjectChoice
                : (continuation == null ? settings.DraftProjectChoice : null);
            string contPid = continuation != null && !String.IsNullOrEmpty(continuation.PreviousRoundId)
                ? book.ProjectIdForNote(continuation.PreviousRoundId)
                : null;
            string resolvedProjectId = book.ResolveStartProject(effectiveChoice, contPid, continuation != null, LocalFiles.Day(DateTime.Today));

            if (mode == TimerMode.Countdown) duration = QueuedDuration(next, duration);
            settings.OneShotDuration = mode == TimerMode.Countdown &&
                (continuation != null || (next != null && !String.IsNullOrWhiteSpace(next.Duration)));
            string name = settings.DraftTaskName;
            string laterPlan = Notes.DraftPlan;
            if (next != null)
            {
                RefreshInheritedPlan(next);
                engine.RecordWorkThrough(now);
                work.SelectCategory(next.Category);
                name = next.Name;
                if (Notes.Enabled && !Notes.HidePlan) Notes.DraftPlan = next.Plan ?? "";
            }
            if (mode == TimerMode.Stopwatch) engine.StartStopwatch(now, name);
            else engine.StartCountdown(duration, reminderText, now, name);
            if (!String.IsNullOrEmpty(engine.WorkSessionId))
            {
                book.BindSession(engine.WorkSessionId, resolvedProjectId);
                settings.TreeRoundSession = engine.WorkSessionId;
                if (Notes.Active != null) book.LinkNote(Notes.Active.Id, engine.WorkSessionId);
            }
            if (next != null && Notes.Active != null)
            {
                var source = Notes.Entries.FirstOrDefault(e => e.Id == next.PreviousRoundId);
                bool sameProjectBoundary = source == null ||
                    String.Equals(book.ProjectIdForNote(source.Id), resolvedProjectId, StringComparison.Ordinal);
                if (source != null && sameProjectBoundary && (next.InheritedTitle == null || Notes.Active.Title == next.InheritedTitle) &&
                    (next.PlannerId == null || source.PlannerId == next.PlannerId))
                {
                    Notes.Active.PreviousRoundId = source.Id;
                    Notes.Active.RoundGroupId = source.RoundKey;
                    if (settings.Planner.Find(source.PlannerId)!=null) Notes.Active.PlannerId = source.PlannerId;
                    Notes.Active.UseLinks(next.Links);
                }
                if (settings.Planner.Find(next.PlannerId) != null && (next.InheritedTitle == null || Notes.Active.Title == next.InheritedTitle))
                {
                    Notes.Active.PlannerId = next.PlannerId;
                    if (Notes.Active.PreviousRoundId == null) Notes.Active.UseLinks(next.Links);
                }
                if (next.TaskEstimateMinutes.HasValue)
                {
                    var group = GroupFor(Notes.Active);
                    foreach (var round in group) round.TaskEstimateMinutes = null;
                    group[0].TaskEstimateMinutes = next.TaskEstimateMinutes;
                    var linked = settings.Planner.Find(Notes.Active.PlannerId);
                    if (linked != null) linked.Estimate = next.TaskEstimateMinutes;
                }
            }
            if (continuation == null)
            {
                settings.NextWork = null;
                settings.DraftTaskName = null;
                settings.DraftProjectChoice = null;
            }
            else Notes.DraftPlan = laterPlan;
            WorkWasStarted(now);
        }
        void StartNewFocus()
        {
            StartFocusCountdown(null);
        }

        void StartFocusCountdown(NextWorkDraft continuation)
        {
            if(continuation==null && settings.NextWork!=null)
            {
                SyncPendingPlan();
                if(settings.NextWork==null)
                {
                    UpdateView();Save();
                    Feedback(L("原计划已结束，请重新选择下一项。","That plan has ended. Choose a new task."),false);
                    return;
                }
            }
            string task = ReminderText(settings.DraftTask);
            DateTime now = DateTime.UtcNow;
            double fallback = continuation == null ? settings.DraftDurationMs : engine.DurationMs;
            double duration;
            try
            {
                duration = QueuedDuration(continuation ?? settings.NextWork, fallback);
                TimerEngine.ValidateDuration(duration);
            }
            catch (ArgumentException ex) { Feedback(ex.Message, true); return; }
            DismissReminder();
            if (engine.HasInterruptedWork) { engine.Reset(now); settings.Laps.Clear(); }
            ShowTaskBetweenPages();
            StartWorkSession(TimerMode.Countdown, fallback, task, now, continuation);
            SyncBreakWindows();
            Feedback((continuation == null ? "已开始下一项工作 · " : "已开始下一轮 · ") + DurationText(duration) + "。", false);
            UpdateView(); RenderHistory(); Save();
        }
    }
}
