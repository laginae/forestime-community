// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        bool showingIdeas, miniIdeaOpen;
        Point miniCompactPosition;
        Rect? miniIdeaRestore;
        ToolPane stickyDraftPane;
        TextBox stickyDraft;
        Button stickySave;
        IdeaInbox Ideas { get { return settings.Ideas; } }
        readonly Dictionary<string, ToolPane> ideaEditors = new Dictionary<string, ToolPane>();

        internal Action<string> WriteIdeaClipboard = text => Clipboard.SetText(text);

        void EnableIdeaEditing(TextBox editor)
        {
            editor.CommandBindings.Add(new CommandBinding(ApplicationCommands.Cut, delegate(object sender, ExecutedRoutedEventArgs e)
            {
                e.Handled = true;
                if (editor.IsReadOnly || editor.SelectionLength == 0) return;
                try { WriteIdeaClipboard(editor.SelectedText); }
                catch (System.Runtime.InteropServices.ExternalException) { editor.ToolTip = "剪贴板正忙，请再试一次。"; return; }
                catch (UnauthorizedAccessException) { editor.ToolTip = "剪贴板暂不可用，已保留原文。"; return; }
                editor.SelectedText = "";
            }, delegate(object sender, CanExecuteRoutedEventArgs e) { e.CanExecute = !editor.IsReadOnly && editor.SelectionLength > 0; e.Handled = true; }));
            var menu = new ContextMenu();
            var titles = new[] { "剪切", "复制", "粘贴", "全选", "撤销" };
            var commands = new[] { ApplicationCommands.Cut, ApplicationCommands.Copy, ApplicationCommands.Paste,
                ApplicationCommands.SelectAll, ApplicationCommands.Undo };
            for (int i = 0; i < titles.Length; i++)
            {
                var command = commands[i];
                var option = new MenuItem { Header = titles[i] };
                option.Click += delegate
                {
                    try { if (command.CanExecute(null, editor)) command.Execute(null, editor); }
                    catch (System.Runtime.InteropServices.ExternalException) { editor.ToolTip = "剪贴板正忙，请再试一次。"; }
                    catch (UnauthorizedAccessException) { editor.ToolTip = "剪贴板暂不可用。"; }
                };
                menu.Items.Add(option);
            }
            menu.Opened += delegate {
                ((MenuItem)menu.Items[0]).IsEnabled = ((MenuItem)menu.Items[1]).IsEnabled = editor.SelectionLength > 0;
                ((MenuItem)menu.Items[4]).IsEnabled = editor.CanUndo;
            };
            editor.ContextMenu = menu;
        }

        void WireIdeaInbox()
        {
            C<Button>("SwitchIdeaInbox").Click += delegate { showingIdeas = !showingIdeas; C<TextBlock>("InboxStatus").Text = ""; UpdateNoteControls(); };
            C<Button>("BreakIdeas").Click += delegate { OpenIdeaInbox(); };
            C<Button>("InboxSave").Click += delegate { CommitIdea(false); };
            C<Button>("OpenStickyDraft").Click += delegate { OpenStickyDraft(); };
            TextBox draft = C<TextBox>("InboxDraft"); draft.MaxLength = TaskNotebook.TextLimit;
            EnableIdeaEditing(draft);
            draft.TextChanged += delegate { EditIdeaDraft(draft.Text); };
            draft.PreviewKeyDown += delegate(object sender, KeyEventArgs e)
            {
                if (e.Key == Key.Enter && Keyboard.Modifiers == ModifierKeys.Control) { CommitIdea(false); e.Handled = true; }
            };
            C<RadioButton>("IdeasPending").Checked += delegate { DrawIdeaList(); };
            C<RadioButton>("IdeasHandled").Checked += delegate { DrawIdeaList(); };
            C<ListBox>("IdeaList").AddHandler(ButtonBase.ClickEvent, new RoutedEventHandler(delegate(object sender, RoutedEventArgs e)
            {
                var control = e.OriginalSource as ButtonBase;
                QuickIdea item = control == null ? null : control.DataContext as QuickIdea;
                if (item == null || !Ideas.Entries.Contains(item)) return;
                if (control.Name == "EditIdea") { EditSavedIdea(item); return; }
                if (control.Name == "PlanIdea") { PrepareIdea(item); return; }
                if (control.Name == "RemindIdea") { PrepareIdeaReminder(item); return; }
                if (control.Name == "ScheduleIdea") { Assistant(null,null,item.Text); return; }
                var box = control as CheckBox;
                if (box == null) return;
                var previous = item.Handled;
                item.Handled = box.IsChecked == true ? (DateTimeOffset?)DateTimeOffset.Now : null;
                bool saved = Save(store.Save);
                if (!saved) item.Handled = previous;
                UpdateIdeaControls();
                C<TextBlock>("InboxStatus").Text = saved ? (item.IsHandled ? "已移到已处理" : "已移回待处理") : "保存失败，请重试";
            }));
        }

        ToolPane IdeaPane(QuickIdea item, out TextBox input)
        {
            bool draft = item == null;
            input = new TextBox {
                Name = draft ? "StickyDraft" : "SavedIdeaText",
                Text = draft ? Ideas.Draft ?? "" : item.Text, MaxLength = TaskNotebook.TextLimit,
                Style = (Style)window.FindResource("Field"), Background = Color("#FCFDF9"),
                AcceptsReturn = true, TextWrapping = TextWrapping.Wrap, VerticalContentAlignment = VerticalAlignment.Top,
                VerticalScrollBarVisibility = ScrollBarVisibility.Auto, Padding = new Thickness(12, 10, 12, 10),
                ToolTip = "Enter 换行，Ctrl+Enter 保存。可选中文字剪切、复制。"
            };
            System.Windows.Automation.AutomationProperties.SetName(input, draft ? "便签草稿" : "想法");
            EnableIdeaEditing(input);
            string title = draft ? "随手记便签" : "编辑随手记";
            var pane = new ToolPane(window, title, draft ? 410 : 480, draft ? 300 : 366, input);
            pane.View.MinWidth = draft ? 275 : 380;
            pane.View.MinHeight = 220;
            pane.View.Topmost = draft;
            pane.View.ResizeMode = ResizeMode.CanResizeWithGrip;
            RememberNoteWindow(pane.View, draft);
            var header = new DockPanel { Margin = new Thickness(0, 0, 0, 10) };
            var pin = new CheckBox { Name = "PinIdea", Content = "置顶", IsChecked = draft, VerticalAlignment = VerticalAlignment.Center,
                Foreground = Color("#536D53"), Margin = new Thickness(10, 0, 0, 0), ToolTip = "让便签保持在其他窗口上方" };
            pin.Checked += delegate { pane.View.Topmost = true; };
            pin.Unchecked += delegate { pane.View.Topmost = false; };
            DockPanel.SetDock(pin, Dock.Right);
            header.Children.Add(pin);
            header.Children.Add(new TextBlock { Text = draft ? title : item.Caption, ToolTip = draft ? "与主窗口、迷你窗共用一份草稿" : item.Caption,
                FontSize = draft ? 16 : 12, FontWeight = draft ? FontWeights.SemiBold : FontWeights.Normal,
                TextTrimming = TextTrimming.CharacterEllipsis, VerticalAlignment = VerticalAlignment.Center });
            pane.Body.Children.Add(header);
            return pane;
        }

        void OpenStickyDraft()
        {
            if (stickyDraftPane != null) { ShowTool(stickyDraftPane, false); return; }
            var pane = stickyDraftPane = IdeaPane(null, out stickyDraft);
            stickyDraft.TextChanged += delegate { pane.Status.Text = ""; EditIdeaDraft(stickyDraft.Text); };
            stickyDraft.PreviewKeyDown += delegate(object sender, KeyEventArgs e)
            {
                if (e.Key == Key.Enter && Keyboard.Modifiers == ModifierKeys.Control) { CommitIdea(false); e.Handled = true; }
                else if (e.Key == Key.Escape) { pane.View.Close(); e.Handled = true; }
            };
            stickySave = pane.Button(pane.Actions, "记下", delegate { CommitIdea(false); }, true);
            pane.Button(pane.Actions, "收起", pane.View.Close, false).ToolTip = "收起便签，保留草稿";
            pane.View.Closed += delegate {
                stickyDraftPane = null; stickyDraft = null; stickySave = null;
                if (!disposed && !exiting) Save();
            };
            SyncIdeaDraft();
            ShowTool(pane, false);
            if (pane.View.IsVisible) { stickyDraft.Focus(); stickyDraft.CaretIndex = stickyDraft.Text.Length; }
        }

        void EditSavedIdea(QuickIdea item)
        {
            string id = item.Id;
            ToolPane existing;
            if (ideaEditors.TryGetValue(id, out existing)) { ShowTool(existing, false); return; }
            TextBox input;
            var pane = IdeaPane(item, out input);
            ideaEditors.Add(id, pane);
            string original = item.Text;
            Button commit = null;
            Action apply = delegate
            {
                if (String.IsNullOrWhiteSpace(input.Text)) return;
                var current = Ideas.Entries.FirstOrDefault(i => i.Id == id);
                if (current == null) { pane.Status.Text = "这条随手记已移除，可以复制当前文字。"; return; }
                if (input.Text == original || input.Text == current.Text) { pane.View.Close(); return; }
                if (original != current.Text)
                {
                    original = current.Text;
                    pane.Status.Text = "这条想法已有更新。再次保存会采用你正在编辑的文字。";
                    commit.Content = "保存我的修改";
                    return;
                }
                var previousEdit = current.Edited;
                current.Text = input.Text; current.Edited = DateTimeOffset.Now;
                if (!Save(store.Save))
                {
                    current.Text = original; current.Edited = previousEdit;
                    pane.Status.Text = "保存失败，修改仍在这里，可以重试。";
                    return;
                }
                pane.View.Close();
                UpdateIdeaControls();
                C<TextBlock>("InboxStatus").Text = "随手记已更新";
            };
            commit = pane.Button(pane.Actions, "保存修改", apply, true);
            pane.Button(pane.Actions, "取消", pane.View.Close, false);
            bool confirmRemoval = false;
            Button remove = null;
            remove = pane.Button(pane.Actions, "移除空白记录", delegate {
                if (input.Text.Length != 0) return;
                var current = Ideas.Entries.FirstOrDefault(i => i.Id == id);
                if (current == null || current.Text != original) { pane.Status.Text = "原记录已更新，请重新打开核对。"; return; }
                if (!confirmRemoval) { confirmRemoval = true; remove.Content = "确认移除这条随手记"; return; }
                int index = Ideas.Entries.IndexOf(current);
                Ideas.Entries.RemoveAt(index);
                if (!Save(store.Save)) { Ideas.Entries.Insert(index, current); pane.Status.Text = "移除未保存，原记录仍在。"; return; }
                pane.View.Close(); UpdateIdeaControls(); C<TextBlock>("InboxStatus").Text = "已移除这条随手记";
            }, false);
            remove.Visibility = Visibility.Collapsed;
            input.TextChanged += delegate {
                commit.IsEnabled = !String.IsNullOrWhiteSpace(input.Text);
                confirmRemoval = false; remove.Content = "移除空白记录";
                remove.Visibility = input.Text.Length == 0 ? Visibility.Visible : Visibility.Collapsed;
            };
            input.PreviewKeyDown += delegate(object sender, KeyEventArgs e)
            {
                if (e.Key == Key.Enter && Keyboard.Modifiers == ModifierKeys.Control) { apply(); e.Handled = true; }
            };
            pane.View.Closed += delegate { ideaEditors.Remove(id); };
            ShowTool(pane, false);
            if (pane.View.IsVisible) { input.Focus(); input.CaretIndex = input.Text.Length; }
        }

        void OpenIdeaInbox()
        {
            C<TextBlock>("InboxStatus").Text = "";
            showingIdeas = true;
            C<RadioButton>("NotesNav").IsChecked = true;
            C<RadioButton>("IdeasPending").IsChecked = true;
            UpdateNoteControls();
        }

        void PrepareIdea(QuickIdea idea)
        {
            var pane = new ToolPane(window, "把想法排进下一项", 490, 345);
            pane.Body.Children.Add(ToolPane.Label(idea.Text, true));
            bool existing = HasPreparedDraft();
            if (existing) pane.Body.Children.Add(ToolPane.Label("已有下一项。可以追加一条计划，也可以用这条想法替换预设。", false));
            string original = DraftIdentity();
            Action<bool> apply = delegate(bool append)
            {
                var current = Ideas.Entries.FirstOrDefault(i => i.Id == idea.Id);
                if (current == null) { pane.Status.Text = "该想法已移除。"; return; }
                if (DraftIdentity() != original) { original = DraftIdentity(); pane.Status.Text = "下一项已有修改，再点一次确认。"; return; }
                NextWorkDraft draft = settings.NextWork == null ? new NextWorkDraft { Category = work.Category, Name = settings.DraftTaskName, Plan = Notes.DraftPlan } :
                    LocalFiles.Parse<NextWorkDraft>(LocalFiles.Json(settings.NextWork));
                if (append)
                {
                    if (!Notes.Enabled || Notes.HidePlan) { pane.Status.Text = "在工作记录中打开计划栏即可追加。"; return; }
                    string combined = String.IsNullOrWhiteSpace(draft.Plan) ? current.Text : draft.Plan.TrimEnd() + Environment.NewLine + current.Text;
                    if (combined.Length > TaskNotebook.PlanLimit) { pane.Status.Text = "追加后超出计划长度，可以先编辑想法。"; return; }
                    draft.Plan = combined; draft.PlanEdited = true;
                }
                else draft = new NextWorkDraft { Name = TaskEntry.MakeName(current.Text, null, TimerMode.Countdown), Category = draft.Category,
                    Duration = draft.Duration, Plan = Notes.Enabled && !Notes.HidePlan ? current.Text : "" };
                if (!CommitNextDraft(draft, pane.Status)) return;
                pane.View.Close(); C<RadioButton>("TimerNav").IsChecked = true;
                if (!engine.IsActive && !engine.HasInterruptedWork && !engine.IsBreak && engine.Mode != TimerMode.Countdown) SwitchMode(TimerMode.Countdown);
                Feedback(append ? "已追加到下一项的计划。" : "已将想法设为下一项工作。", false);
            };
            if (existing && Notes.Enabled && !Notes.HidePlan) pane.Button(pane.Actions, "追加到计划", delegate { apply(true); }, true);
            pane.Button(pane.Actions, existing ? "替换下一项" : "设为下一项", delegate { apply(false); }, !existing);
            pane.Button(pane.Actions, "取消", pane.View.Close, false);
            ShowTool(pane, false);
        }

        void PrepareIdeaReminder(QuickIdea idea)
        {
            bool fresh = reminderPane == null;
            OpenReminders();
            if (stageIdeaReminder != null) stageIdeaReminder(idea.Text, fresh);
        }

        void DrawIdeaList()
        {
            if (!NotesVisible || !showingIdeas) return;
            bool handled = C<RadioButton>("IdeasHandled").IsChecked == true;
            var items = Ideas.Entries.Where(i => i.IsHandled == handled).Reverse().ToList();
            C<ListBox>("IdeaList").ItemsSource = items;
            TextBlock empty = C<TextBlock>("EmptyIdeas");
            empty.Text = handled ? "还没有已处理的想法" : "没有待处理的想法";
            empty.Visibility = items.Count == 0 ? Visibility.Visible : Visibility.Collapsed;
        }

        void UpdateIdeaControls()
        {
            int pending = Ideas.Pending;
            Button rest = C<Button>("BreakIdeas");
            rest.Visibility = pending > 0 && engine.IsBreak && (engine.IsActive || engine.State == RunState.Completed) ? Visibility.Visible : Visibility.Collapsed;
            rest.Content = "待处理想法 · " + pending;
            SyncIdeaDraft();
            UpdateBreakInbox();
            if (mini != null)
            {
                M<Button>("MiniQuickIdea").ToolTip = pending == 0 ? "随手记 · 记下临时想法" : "随手记 · " + pending + " 条待处理";
                M<Button>("MiniIdeaInbox").Content = pending == 0 ? "查看随手记" : "查看待处理（" + pending + "）";
            }
            if (!NotesVisible) return;
            C<TextBlock>("NotesHeading").Text = showingIdeas ? "随手记" : "工作记录";
            C<Button>("RecordSettings").Visibility = C<Button>("OpenInsights").Visibility = C<DockPanel>("WeekProgressRow").Visibility =
                showingIdeas ? Visibility.Collapsed : Visibility.Visible;
            if (showingIdeas) C<StackPanel>("RecordPreferences").Visibility = Visibility.Collapsed;
            C<Button>("OpenWeekReview").Visibility = showingIdeas ? Visibility.Collapsed : Visibility.Visible;
            C<Button>("SwitchIdeaInbox").Content = showingIdeas ? "返回任务记录" : (pending == 0 ? "随手记" : "随手记 · " + pending);
            C<CheckBox>("EnableTaskNotes").Visibility = showingIdeas ? Visibility.Collapsed : Visibility.Visible;
            C<Grid>("TaskRecordsBody").Visibility = showingIdeas ? Visibility.Collapsed : Visibility.Visible;
            C<Border>("IdeaBody").Visibility = showingIdeas ? Visibility.Visible : Visibility.Collapsed;
            Button export = C<Button>("ExportTaskNotes");
            export.Content = showingIdeas ? "导出随手记" : "导出工作记录";
            export.ToolTip = showingIdeas ? "将随手记单独导出为 JSONL" : "导出逐任务 JSONL，可用于 AI 复盘";
            if (!showingIdeas) return;
            C<StackPanel>("NoteOptions").Visibility = C<TextBlock>("WeekPlanReview").Visibility =
                C<Button>("OpenPlanCheck").Visibility = Visibility.Collapsed;
            export.IsEnabled = Ideas.Entries.Count > 0;
            C<RadioButton>("IdeasPending").Content = "待处理 · " + pending;
            C<RadioButton>("IdeasHandled").Content = "已处理 · " + (Ideas.Entries.Count - pending);
            DrawIdeaList();
        }

        void EditIdeaDraft(string text)
        {
            if (Ideas.Draft == text) return;
            if (String.IsNullOrWhiteSpace(Ideas.Draft))
                Ideas.DraftTaskName = engine.HasInterruptedWork ? engine.InterruptedTaskName : engine.IsActive ? engine.TaskName : null;
            Ideas.Draft = text;
            if (String.IsNullOrWhiteSpace(text)) Ideas.DraftTaskName = null;
            dirty = true;
            SyncIdeaDraft();
        }

        void SyncIdeaDraft()
        {
            string value = Ideas.Draft ?? "";
            TextBox main = C<TextBox>("InboxDraft");
            if (main.Text != value) main.Text = value;
            bool hasText = !String.IsNullOrWhiteSpace(value);
            C<Button>("InboxSave").IsEnabled = hasText;
            SyncDeskDraft(value, hasText);
            if (stickyDraft != null)
            {
                if (stickyDraft.Text != value) stickyDraft.Text = value;
                stickySave.IsEnabled = hasText;
            }
            if (mini == null) return;
            TextBox small = M<TextBox>("MiniIdeaDraft");
            if (small.Text != value) small.Text = value;
            M<Button>("MiniIdeaSave").IsEnabled = hasText;
        }

        void CommitIdea(bool fromMini)
        {
            string text = Ideas.Draft, context = Ideas.DraftTaskName;
            QuickIdea item = Ideas.CommitDraft(DateTime.UtcNow);
            if (item == null) return;
            bool saved = Save(store.Save);
            if (!saved)
            {
                Ideas.Entries.Remove(item); Ideas.Draft = text; Ideas.DraftTaskName = context;
                C<TextBlock>("InboxStatus").Text = "保存失败，草稿已保留";
                if (fromMini) { M<TextBlock>("MiniIdeaStatus").Text = "保存失败，草稿已保留。"; M<TextBlock>("MiniIdeaStatus").Visibility = Visibility.Visible; }
            }
            else
            {
                C<TextBlock>("InboxStatus").Text = fromMini ? "" : "已记入待处理";
                C<RadioButton>("IdeasPending").IsChecked = true;
                if (fromMini) CloseMiniIdea();
            }
            UpdateIdeaControls();
            C<TextBlock>("LiveDraftState").Text = saved ? "已存入待处理" : "保存失败，草稿已保留";
            if (stickyDraftPane != null)
            {
                stickyDraftPane.Status.Text = saved ? "已记入待处理" : "保存失败，草稿已保留。";
                if (!fromMini && stickyDraftPane.View.IsActive) stickyDraft.Focus();
            }
        }

        void ExportIdeas()
        {
            TextBlock status = C<TextBlock>("InboxStatus");
            try
            {
                string path = chooseExportPath("森时随手记-" + DateTime.Today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) + ".jsonl");
                if (String.IsNullOrEmpty(path)) { status.Text = "已取消导出"; return; }
                int count = reviewLog.ExportIdeas(path, Ideas);
                status.Text = "已导出 " + count + " 条随手记"; status.ToolTip = path;
            }
            catch (Exception ex)
            {
                if (!ReviewLog.IsFileError(ex) && !(ex is ArgumentException)) throw;
                status.Text = "导出失败，请另选位置"; status.ToolTip = ex.Message;
            }
        }

        static Rect WindowWorkArea(Window owner)
        {
            var source = PresentationSource.FromVisual(owner) as System.Windows.Interop.HwndSource;
            if (source == null || source.CompositionTarget == null) return SystemParameters.WorkArea;
            var pixels = System.Windows.Forms.Screen.FromHandle(source.Handle).WorkingArea;
            return Rect.Transform(new Rect(pixels.X, pixels.Y, pixels.Width, pixels.Height), source.CompositionTarget.TransformFromDevice);
        }

        void WireMiniIdeas()
        {
            TextBox draft = M<TextBox>("MiniIdeaDraft");
            draft.Style = (Style)window.FindResource("Field"); draft.MaxLength = TaskNotebook.TextLimit;
            EnableIdeaEditing(draft);
            M<Button>("MiniIdeaSave").Style = (Style)window.FindResource("PrimaryButton");
            M<Button>("MiniIdeaInbox").Style = (Style)window.FindResource("HistoryAction");
            draft.TextChanged += delegate { EditIdeaDraft(draft.Text); };
            M<Button>("MiniQuickIdea").Click += delegate { OpenMiniIdea(); };
            var move = M<Thumb>("MiniIdeaMove");
            move.DragDelta += delegate(object sender, DragDeltaEventArgs e)
            {
                if (!miniIdeaOpen) return;
                mini.Left += e.HorizontalChange;
                mini.Top += e.VerticalChange;
            };
            move.DragCompleted += delegate
            {
                if (!miniIdeaOpen) return;
                PlaceMiniIdea(mini.Left, mini.Top, mini.Width, mini.Height);
                if (miniIdeaRestore.HasValue) miniIdeaRestore = new Rect(new Point(mini.Left, mini.Top), miniIdeaRestore.Value.Size);
                RememberMiniIdea();
            };
            M<Thumb>("MiniIdeaResize").DragDelta += delegate(object sender, DragDeltaEventArgs e)
            {
                if (!miniIdeaOpen) return;
                var area = WindowWorkArea(mini);
                double width = Math.Min(area.Right - mini.Left, mini.Width + e.HorizontalChange);
                double height = Math.Min(area.Bottom - mini.Top, mini.Height + e.VerticalChange);
                PlaceMiniIdea(mini.Left, mini.Top, width, height);
                miniIdeaRestore = null;
                RememberMiniIdea();
                M<Button>("MiniIdeaZoom").Content = "放大";
            };
            M<Button>("MiniIdeaZoom").Click += delegate
            {
                if (!miniIdeaOpen) return;
                if (miniIdeaRestore.HasValue)
                {
                    Rect saved = miniIdeaRestore.Value;
                    miniIdeaRestore = null;
                    PlaceMiniIdea(saved.Left, saved.Top, saved.Width, saved.Height);
                }
                else
                {
                    miniIdeaRestore = new Rect(mini.Left, mini.Top, mini.Width, mini.Height);
                    PlaceMiniIdea(mini.Left, mini.Top, Math.Max(520, mini.Width * 1.4), Math.Max(354, mini.Height * 1.4));
                }
                M<Button>("MiniIdeaZoom").Content = miniIdeaRestore.HasValue ? "还原" : "放大";
                if (mini.IsVisible) draft.Focus();
            };
            M<Button>("MiniIdeaClose").Click += delegate { CloseMiniIdea(); Save(); };
            M<Button>("MiniIdeaSave").Click += delegate { CommitIdea(true); };
            M<Button>("MiniIdeaInbox").Click += delegate
            {
                CloseMiniIdea(); Save(); OpenIdeaInbox();
                if (mini.IsVisible) RestoreWindow();
            };
            mini.PreviewKeyDown += delegate(object sender, KeyEventArgs e)
            {
                if (!miniIdeaOpen) return;
                if (e.Key == Key.Escape) { CloseMiniIdea(); Save(); e.Handled = true; }
                else if (e.Key == Key.Enter && Keyboard.Modifiers == ModifierKeys.Control) { CommitIdea(true); e.Handled = true; }
            };
            UpdateIdeaControls();
        }

        void PlaceMiniIdea(double left, double top, double width, double height)
        {
            Rect area = WindowWorkArea(mini);
            mini.Width = Math.Min(area.Width, Math.Max(275, width));
            mini.Height = Math.Min(area.Height, Math.Max(180, height));
            mini.Left = Double.IsNaN(left) ? area.Left : Math.Max(area.Left, Math.Min(left, area.Right - mini.Width));
            mini.Top = Double.IsNaN(top) ? area.Top : Math.Max(area.Top, Math.Min(top, area.Bottom - mini.Height));
        }

        void OpenMiniIdea()
        {
            if (MiniCardOpen) return;
            miniCompactPosition = new Point(mini.Left, mini.Top);
            miniIdeaOpen = true;
            M<Viewbox>("MiniScale").Visibility = Visibility.Collapsed;
            M<Border>("MiniIdeaCard").Visibility = Visibility.Visible;
            M<TextBlock>("MiniIdeaStatus").Visibility = Visibility.Collapsed;
            M<TextBlock>("IdeaTimer").Text = M<TextBlock>("MiniTime").Text;
            miniIdeaRestore = null;
            M<Button>("MiniIdeaZoom").Content = "放大";
            var saved = settings.MiniNoteWindow;
            if (saved == null || !saved.Valid) PlaceMiniIdea(mini.Left, mini.Top, 332, 204);
            else
            {
                var bounds = VisibleNoteArea(saved);
                mini.Width = Math.Max(275, bounds.Width); mini.Height = Math.Max(180, bounds.Height);
                mini.Left = bounds.Left; mini.Top = bounds.Top;
            }
            SyncIdeaDraft();
            if (mini.IsVisible) { mini.Activate(); M<TextBox>("MiniIdeaDraft").Focus(); }
        }

        void CloseMiniIdea()
        {
            if (!miniIdeaOpen) return;
            RememberMiniIdea();
            miniIdeaOpen = false;
            M<Border>("MiniIdeaCard").Visibility = Visibility.Collapsed;
            M<Viewbox>("MiniScale").Visibility = Visibility.Visible;
            mini.Left = miniCompactPosition.X; mini.Top = miniCompactPosition.Y;
            ApplyMiniAppearance();
            SetMiniHover(mini.IsMouseOver);
        }
    }
}
