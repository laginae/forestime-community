// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Markup;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        Window restEditorHost;
        Action dismissRestEditor;

        bool CanEditRestWork { get { return engine.IsBreak && (engine.IsActive || engine.State == RunState.Completed); } }
        bool MiniRestEditorOpen { get { return mini != null && restEditorHost == mini; } }
        bool MiniCardOpen { get { return miniIdeaOpen || MiniRestEditorOpen || miniBreakBufferOpen; } }

        NextWorkDraft CopyRestDraft()
        {
            if (settings.NextWork != null) return LocalFiles.Parse<NextWorkDraft>(LocalFiles.Json(settings.NextWork));
            return new NextWorkDraft { Category = work.Category, Name = settings.DraftTaskName ?? "",
                Plan = Notes.Enabled && !Notes.HidePlan ? Notes.DraftPlan ?? "" : "",
                ProjectChoice = settings.DraftProjectChoice == null ? ProjectChoice.Auto() : settings.DraftProjectChoice.Copy() };
        }

        void OpenRestWorkEditor(Window host, Action restoreLayout = null)
        {
            if (!CanEditRestWork || host == null || (host != reminder && host != mini && host != breakOverlay)) return;
            if (restEditorHost != null)
            {
                if (restEditorHost.IsVisible) restEditorHost.Activate();
                return;
            }
            bool inMini = host == mini;
            if (inMini && miniIdeaOpen) return;
            Border card;
            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Forestime.RestWorkEditor.xaml"))
                card = (Border)XamlReader.Load(stream);
            card.Resources.MergedDictionaries.Add(window.Resources);
            var name = (TextBox)card.FindName("DraftName");
            var plan = (TextBox)card.FindName("DraftPlan");
            var category = (ComboBox)card.FindName("DraftCategory");
            var duration = (TextBox)card.FindName("DraftDuration");
            var projectRow = (StackPanel)card.FindName("DraftProjectRow");
            var projectPicker = (ComboBox)card.FindName("DraftProject");
            var projectArchivedHint = (TextBlock)card.FindName("DraftProjectArchivedHint");
            var feedback = (DockPanel)card.FindName("FeedbackRow");
            var status = (TextBlock)card.FindName("EditorStatus");
            var reload = (Button)card.FindName("ReloadDraft");
            name.MaxLength = TaskNotebook.NameLimit;
            plan.MaxLength = TaskNotebook.PlanLimit;
            category.ItemsSource = CategoriesWithUntracked;
            string original = null, originalPlanText = null;
            bool showPlan = false;
            bool showProject = false;
            ProjectChoice originalProjectChoice = null;
            System.Collections.Generic.List<ProjectChoiceOption> projectOptions = null;
            Action load = delegate
            {
                RefreshInheritedPlan(settings.NextWork);
                var draft = CopyRestDraft();
                original = DraftIdentity();
                showPlan = Notes.Enabled && !Notes.HidePlan;
                showProject = ProjectEntryVisible && (Projects.AllProjects().Count > 0 ||
                    (draft.ProjectChoice != null && draft.ProjectChoice.IsExplicitUserSelection));
                name.Text = draft.Name; plan.Text = draft.Plan; originalPlanText = plan.Text;
                category.SelectedIndex = draft.Category == WorkStatistics.Untracked ? WorkStatistics.CategoryNames.Length : draft.Category;
                duration.Text = draft.Duration ?? "";
                ((TextBlock)card.FindName("DefaultDuration")).Text = "默认 " + DurationText(settings.DraftDurationMs);
                ((StackPanel)card.FindName("PlanFields")).Visibility = showPlan ? Visibility.Visible : Visibility.Collapsed;
                originalProjectChoice = draft.ProjectChoice == null ? ProjectChoice.Auto() : draft.ProjectChoice.Copy();
                projectRow.Visibility = showProject ? Visibility.Visible : Visibility.Collapsed;
                if (showProject)
                {
                    string todayDay = LocalFiles.Day(DateTime.Today);
                    projectOptions = BuildDraftProjectChoiceOptions(originalProjectChoice, todayDay);
                    projectPicker.ItemsSource = projectOptions;
                    projectPicker.SelectedIndex = FindDraftProjectChoiceIndex(projectOptions, originalProjectChoice);
                    if (Projects.IsArchivedDraft(originalProjectChoice))
                    {
                        projectArchivedHint.Text = "当前预设选择了已归档项目，可在此换选其他项目或稍后在项目管理中恢复。";
                        projectArchivedHint.Visibility = Visibility.Visible;
                    }
                    else projectArchivedHint.Visibility = Visibility.Collapsed;
                }
                else projectArchivedHint.Visibility = Visibility.Collapsed;
                feedback.Visibility = reload.Visibility = Visibility.Collapsed;
            };
            load();
            foreach (Button preset in ((UniformGrid)card.FindName("DurationChoices")).Children)
                preset.Click += delegate { duration.Text = (string)preset.Tag; };

            object previousContent = host.Content;
            double width = host.Width, height = host.Height, left = host.Left, top = host.Top;
            var area = WindowWorkArea(host);
            EventHandler closed = delegate { restEditorHost = null; dismissRestEditor = null; };
            Action close = delegate
            {
                host.Closed -= closed;
                restEditorHost = null; dismissRestEditor = null;
                if (inMini)
                {
                    var slot = M<ContentControl>("MiniWorkCard");
                    slot.Visibility = Visibility.Collapsed; slot.Content = null;
                    M<Viewbox>("MiniScale").Visibility = Visibility.Visible;
                    host.Left = left; host.Top = top;
                    ApplyMiniAppearance(); SetMiniHover(host.IsMouseOver);
                }
                else
                {
                    host.Content = previousContent;
                    host.Width = width; host.Height = height; host.Left = left; host.Top = top;
                    if (restoreLayout != null) restoreLayout();
                    if (host == breakOverlay && (!engine.IsBreak || engine.State != RunState.Running)) CloseBreakOverlay();
                }
            };
            Action<bool> save = delegate(bool start)
            {
                if (dismissRestEditor != close || !CanEditRestWork) return;
                if (DraftIdentity() != original || showPlan != (Notes.Enabled && !Notes.HidePlan))
                {
                    feedback.Visibility = reload.Visibility = Visibility.Visible;
                    status.Text = "预设已在其他位置更新，请重新载入后编辑。"; return;
                }
                var draft = CopyRestDraft();
                draft.Name = name.Text;
                draft.Category = category.SelectedIndex == WorkStatistics.CategoryNames.Length ? WorkStatistics.Untracked : category.SelectedIndex;
                draft.Duration = String.IsNullOrWhiteSpace(duration.Text) ? null : duration.Text.Trim();
                if (showPlan && plan.Text != originalPlanText) { draft.Plan = plan.Text; draft.PlanEdited = true; }
                if (showProject && projectPicker.SelectedItem is ProjectChoiceOption)
                {
                    var picked = ((ProjectChoiceOption)projectPicker.SelectedItem).Choice.Copy();
                    if (!picked.EqualsChoice(originalProjectChoice))
                        draft.ProjectChoice = picked;
                }
                try { QueuedDuration(draft, settings.DraftDurationMs); }
                catch (ArgumentException ex) { feedback.Visibility = Visibility.Visible; status.Text = ex.Message; return; }
                if (!CommitNextDraft(draft, status)) { feedback.Visibility = Visibility.Visible; return; }
                close();
                if (start) StartNewFocus();
            };
            reload.Click += delegate { if (dismissRestEditor == close) load(); };
            ((Button)card.FindName("CancelDraft")).Click += delegate { if (dismissRestEditor == close) close(); };
            ((Button)card.FindName("SaveDraft")).Click += delegate { save(false); };
            ((Button)card.FindName("RunDraft")).Click += delegate { save(true); };
            card.KeyDown += delegate(object sender, KeyEventArgs e)
            {
                if (e.Key == Key.Escape && dismissRestEditor == close) { close(); e.Handled = true; }
            };
            restEditorHost = host; dismissRestEditor = close; host.Closed += closed;
            if (inMini)
            {
                miniCompactPosition = new Point(left, top);
                var slot = M<ContentControl>("MiniWorkCard");
                slot.Content = card; slot.Visibility = Visibility.Visible;
                M<Viewbox>("MiniScale").Visibility = Visibility.Collapsed;
            }
            else host.Content = card;
            host.Width = Math.Min(area.Width, Math.Max(width, 388));
            double extraProjectHeight = showProject ? 58 : 0;
            host.Height = Math.Min(area.Height, Math.Max(inMini ? 0 : height, (showPlan ? 402 : 300) + extraProjectHeight));
            if (!Double.IsNaN(left)) host.Left = Math.Max(area.Left, Math.Min(left, area.Right - host.Width));
            if (!Double.IsNaN(top)) host.Top = Math.Max(area.Top, Math.Min(top, area.Bottom - host.Height));
            if (host.IsVisible) { host.Activate(); name.Focus(); name.CaretIndex = name.Text.Length; }
        }

        // 从三维木屋书房桌面打开原生下一轮预设编辑器（H05 / T14）：
        // 严格区分已暂停的原工作与下轮预设，保存仅改 NextWork 绝不覆盖暂停中的原工作；若要直接开启新轮则需二次确认。
        internal void OpenStudyNextWorkDialog(Window owner, Action onSaved)
        {
            if (restEditorHost != null)
            {
                if (restEditorHost.IsVisible) restEditorHost.Activate();
                return;
            }
            Border card;
            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Forestime.RestWorkEditor.xaml"))
                card = (Border)XamlReader.Load(stream);
            card.Resources.MergedDictionaries.Add(window.Resources);

            var name = (TextBox)card.FindName("DraftName");
            var plan = (TextBox)card.FindName("DraftPlan");
            var category = (ComboBox)card.FindName("DraftCategory");
            var duration = (TextBox)card.FindName("DraftDuration");
            var projectRow = (StackPanel)card.FindName("DraftProjectRow");
            var projectPicker = (ComboBox)card.FindName("DraftProject");
            var projectArchivedHint = (TextBlock)card.FindName("DraftProjectArchivedHint");
            var feedback = (DockPanel)card.FindName("FeedbackRow");
            var status = (TextBlock)card.FindName("EditorStatus");
            var reload = (Button)card.FindName("ReloadDraft");
            var runBtn = (Button)card.FindName("RunDraft");
            name.MaxLength = TaskNotebook.NameLimit;
            plan.MaxLength = TaskNotebook.PlanLimit;
            category.ItemsSource = CategoriesWithUntracked;

            string original = null, originalPlanText = null;
            bool showPlan = false;
            bool showProject = false;
            bool confirmStartReplace = false;
            ProjectChoice originalProjectChoice = null;
            System.Collections.Generic.List<ProjectChoiceOption> projectOptions = null;

            Action load = delegate
            {
                RefreshInheritedPlan(settings.NextWork);
                var draft = CopyRestDraft();
                original = DraftIdentity();
                confirmStartReplace = false;
                runBtn.Content = "保存并开始";
                showPlan = Notes.Enabled && !Notes.HidePlan;
                showProject = ProjectEntryVisible && (Projects.AllProjects().Count > 0 ||
                    (draft.ProjectChoice != null && draft.ProjectChoice.IsExplicitUserSelection));
                name.Text = draft.Name;
                plan.Text = draft.Plan;
                originalPlanText = plan.Text;
                category.SelectedIndex = draft.Category == WorkStatistics.Untracked ? WorkStatistics.CategoryNames.Length : draft.Category;
                duration.Text = draft.Duration ?? "";
                ((TextBlock)card.FindName("DefaultDuration")).Text = "默认 " + DurationText(settings.DraftDurationMs);
                ((StackPanel)card.FindName("PlanFields")).Visibility = showPlan ? Visibility.Visible : Visibility.Collapsed;
                originalProjectChoice = draft.ProjectChoice == null ? ProjectChoice.Auto() : draft.ProjectChoice.Copy();
                projectRow.Visibility = showProject ? Visibility.Visible : Visibility.Collapsed;
                if (showProject)
                {
                    string todayDay = LocalFiles.Day(DateTime.Today);
                    projectOptions = BuildDraftProjectChoiceOptions(originalProjectChoice, todayDay);
                    projectPicker.ItemsSource = projectOptions;
                    projectPicker.SelectedIndex = FindDraftProjectChoiceIndex(projectOptions, originalProjectChoice);
                    if (Projects.IsArchivedDraft(originalProjectChoice))
                    {
                        projectArchivedHint.Text = "当前预设选择了已归档项目，可在此换选其他项目或稍后在项目管理中恢复。";
                        projectArchivedHint.Visibility = Visibility.Visible;
                    }
                    else projectArchivedHint.Visibility = Visibility.Collapsed;
                }
                else projectArchivedHint.Visibility = Visibility.Collapsed;

                reload.Visibility = Visibility.Collapsed;
                if (engine.HasInterruptedWork)
                {
                    feedback.Visibility = Visibility.Visible;
                    status.Text = "当前有已暂停的原工作（剩余 " + engine.InterruptedTime + "）；保存仅更新下轮预设，不会覆盖原工作。";
                }
                else
                {
                    feedback.Visibility = Visibility.Collapsed;
                }
            };
            load();
            foreach (Button preset in ((UniformGrid)card.FindName("DurationChoices")).Children)
                preset.Click += delegate { duration.Text = (string)preset.Tag; };

            double extraProjectHeight = showProject ? 64 : 0;
            double dlgHeight = (showPlan ? 430 : 328) + extraProjectHeight;
            var host = new Window
            {
                Name = "StudyPresetDialog",
                Title = "木屋书房 · 下一轮预设",
                Icon = window.Icon,
                Content = card,
                Width = 420,
                Height = dlgHeight,
                ResizeMode = ResizeMode.NoResize,
                WindowStyle = WindowStyle.SingleBorderWindow,
                ShowInTaskbar = false,
                FontFamily = window.FontFamily,
                Background = card.Background,
                WindowStartupLocation = (owner != null && owner.IsVisible) ? WindowStartupLocation.CenterOwner : WindowStartupLocation.CenterScreen
            };
            if (owner != null && owner.IsVisible) host.Owner = owner;
            else if (window.IsVisible) host.Owner = window;
            host.Resources.MergedDictionaries.Add(window.Resources);

            EventHandler closed = delegate { restEditorHost = null; dismissRestEditor = null; };
            Action close = delegate
            {
                host.Closed -= closed;
                restEditorHost = null;
                dismissRestEditor = null;
                host.Close();
            };

            Action<bool> save = delegate(bool start)
            {
                if (dismissRestEditor != close) return;
                if (DraftIdentity() != original || showPlan != (Notes.Enabled && !Notes.HidePlan))
                {
                    feedback.Visibility = reload.Visibility = Visibility.Visible;
                    status.Text = "预设已在其他位置更新，请重新载入后编辑。";
                    return;
                }
                if (start && engine.HasInterruptedWork && !confirmStartReplace)
                {
                    confirmStartReplace = true;
                    runBtn.Content = "确认替换并开始";
                    feedback.Visibility = Visibility.Visible;
                    reload.Visibility = Visibility.Collapsed;
                    status.Text = "当前仍有已暂停的原工作（" + engine.InterruptedTime + "）。再点一次将放弃原工作并按新预设开始；点「保存」则只保留预设。";
                    return;
                }
                var draft = CopyRestDraft();
                draft.Name = name.Text;
                draft.Category = category.SelectedIndex == WorkStatistics.CategoryNames.Length ? WorkStatistics.Untracked : category.SelectedIndex;
                draft.Duration = String.IsNullOrWhiteSpace(duration.Text) ? null : duration.Text.Trim();
                if (showPlan && plan.Text != originalPlanText) { draft.Plan = plan.Text; draft.PlanEdited = true; }
                if (showProject && projectPicker.SelectedItem is ProjectChoiceOption)
                {
                    var picked = ((ProjectChoiceOption)projectPicker.SelectedItem).Choice.Copy();
                    if (!picked.EqualsChoice(originalProjectChoice))
                        draft.ProjectChoice = picked;
                }
                try { QueuedDuration(draft, settings.DraftDurationMs); }
                catch (ArgumentException ex) { feedback.Visibility = Visibility.Visible; status.Text = ex.Message; return; }
                if (!CommitNextDraft(draft, status)) { feedback.Visibility = Visibility.Visible; return; }
                close();
                if (onSaved != null) onSaved();
                if (start)
                {
                    CloseWalk();
                    StartNewFocus();
                    if (desktopShown && PresentTool == null) RestoreWindow();
                }
            };

            reload.Click += delegate { if (dismissRestEditor == close) load(); };
            ((Button)card.FindName("CancelDraft")).Click += delegate { if (dismissRestEditor == close) close(); };
            ((Button)card.FindName("SaveDraft")).Click += delegate { save(false); };
            runBtn.Click += delegate { save(true); };
            card.KeyDown += delegate(object sender, KeyEventArgs e)
            {
                if (e.Key == Key.Escape && dismissRestEditor == close) { close(); e.Handled = true; }
            };

            restEditorHost = host;
            dismissRestEditor = close;
            host.Closed += closed;
            if (PresentTool != null) PresentTool(host, false);
            else host.Show();
            if (host.IsVisible) { host.Activate(); name.Focus(); name.CaretIndex = name.Text.Length; }
        }
    }
}
