// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        void WireWorkspace()
        {
            var side = C<Grid>("TimerSidebar");
            side.SizeChanged += delegate
            {
                C<Border>("TimerSettings").MaxHeight = Math.Max(200, side.ActualHeight - 107);
            };
            var draft = C<TextBox>("LiveDraft");
            draft.MaxLength = TaskNotebook.TextLimit;
            EnableIdeaEditing(draft);
            draft.TextChanged += delegate
            {
                if (Ideas.Draft == draft.Text) return;
                C<TextBlock>("LiveDraftState").Text = "";
                EditIdeaDraft(draft.Text);
            };
            draft.PreviewKeyDown += delegate (object sender, KeyEventArgs e)
            {
                if (e.Key == Key.Enter && Keyboard.Modifiers == ModifierKeys.Control)
                { e.Handled = true; CommitIdea(false); }
            };
            C<Button>("LiveSaveIdea").Click += delegate { CommitIdea(false); };
            C<Button>("LiveOpenSticky").Click += delegate { OpenStickyDraft(); };
            C<Button>("LiveEditPlan").Click += delegate { if (engine.CanTakeBreak && Notes.Active != null) OpenPlanManager(Notes.Active); };
            C<Button>("LiveAddPlan").Click += delegate
            {
                var current = Notes.Active;
                if (current == null || !engine.CanTakeBreak || !Notes.Enabled || Notes.HidePlan || current.Id != engine.TaskNoteId) return;
                var status = C<TextBlock>("LiveDraftState");
                try { current.AppendPlanItems(draft.Text); }
                catch (ArgumentException ex) { status.Text = ex.Message; return; }
                engine.UpdateTaskName(current);
                EditIdeaDraft("");
                status.Text = Save(store.Save) ? "已加入本轮" : "已加入，稍后重试保存";
                var rows = C<ListBox>("LivePlanRows");
                if (rows.Items.Count > 0) rows.ScrollIntoView(rows.Items[rows.Items.Count - 1]);
            };
            C<Button>("ReviewLastRound").Click += delegate
            {
                var entry = Notes.AtCompletion(engine);
                if (entry != null)
                {
                    if (miniBreakBufferOpen) ExpandBreakReminder(settings.PendingBreakOffer);
                    else PauseAutoBreakForEditing();
                    if (reminder != null && !reminder.ShowInTaskbar)
                    {
                        var old = reminder; reminder = null; old.Close();
                        ExpandBreakReminder(settings.PendingBreakOffer);
                    }
                    if (popupFold != null && popupNote == entry)
                    {
                        popupFold.IsExpanded = true;
                        if (reminder != null && reminder.IsVisible) reminder.Activate();
                    }
                    else OpenNote(entry);
                }
            };
            C<Button>("BrowsePending").Click += delegate { OpenIdeaInbox(); };
            C<Button>("RestReminderList").Click += delegate { OpenReminders(); };
            C<Button>("FocusAlerts").Click+=delegate{OpenReminders();};
            C<Button>("FocusOptions").Click+=delegate{focusMore=!focusMore;UpdateWorkspace();};
            WireProjectWorkspace();
        }

        bool projectDrawerOpen;

        void WireProjectWorkspace()
        {
            C<Button>("NextMovement").Click+=delegate{BrowseNextMovement();};
            var coachBtn = C<Button>("BreakCoach");
            if (coachBtn != null)
            {
                if (coachHost.TrainingEnabled)
                {
                    coachBtn.Content = "锻炼 · 跟练";
                    coachBtn.ToolTip = "选择实验跟练或安静计时，休息倒计时照常继续";
                }
                coachBtn.Click += delegate { OpenCoachRest(true); };
            }

            var pickerBtn = C<Button>("ProjectPickerButton");
            if (pickerBtn == null) return;
            pickerBtn.Click += delegate
            {
                projectDrawerOpen = !projectDrawerOpen;
                UpdateProjectSelectorUI();
            };
            C<Button>("CloseProjectDrawer").Click += delegate
            {
                projectDrawerOpen = false;
                UpdateProjectSelectorUI();
            };
            C<Border>("ProjectPickerDrawer").PreviewKeyDown += delegate(object sender, KeyEventArgs e)
            {
                if (e.Key == Key.Escape && projectDrawerOpen)
                {
                    projectDrawerOpen = false;
                    UpdateProjectSelectorUI();
                    if (window.IsVisible) pickerBtn.Focus();
                    e.Handled = true;
                }
            };
            C<Button>("ClearDefaultProjectButton").Click += delegate
            {
                if (Projects.IsFutureSchemaReadOnly) return;
                ProjectBook rollback = Projects.CloneSnapshot();
                Projects.ClearDefaultProject();
                if (!Save(store.Save)) { settings.ProjectBook = rollback; Feedback("暂未保存，请重试。", true); return; }
                RefreshAllProjectViews();
                Feedback("已取消近期默认项目。", false);
            };
            C<Button>("ProjectChoiceAuto").Click += delegate { ApplyWorkspaceProjectChoice(ProjectChoice.Auto()); };
            C<Button>("ProjectChoiceNone").Click += delegate { ApplyWorkspaceProjectChoice(ProjectChoice.ExplicitNone(true)); };
            C<Button>("ProjectNewButton").Click += delegate
            {
                OpenCreateOrEditProjectDialog(null, created =>
                {
                    if (created == null) return;
                    string todayDay = LocalFiles.Day(DateTime.Today);
                    bool alreadyDefault = String.Equals(Projects.ActiveDefaultProjectId(todayDay), created.Id, StringComparison.Ordinal);
                    if (!alreadyDefault) ApplyWorkspaceProjectChoice(ProjectChoice.ForProject(created.Id, true));
                    else { projectDrawerOpen = false; UpdateProjectSelectorUI(); }
                });
            };
            C<Button>("ProjectManageButton").Click += delegate
            {
                projectDrawerOpen = false;
                UpdateProjectSelectorUI();
                OpenProjectManagerDialog();
            };
            C<Button>("ProjectHideEntryButton").Click += delegate
            {
                Projects.Flags.HideProjectEntry = true;
                projectDrawerOpen = false;
                Save();
                RefreshAllProjectViews();
                Feedback("已隐藏项目入口，可在「工作记录 → 记录设置」随时重新显示。", false);
            };
            C<Button>("RestoreArchivedDraftProject").Click += delegate
            {
                if (Projects.IsFutureSchemaReadOnly) return;
                var choice = CurrentDraftProjectChoice();
                if (choice == null || String.IsNullOrEmpty(choice.ProjectId)) return;
                Projects.SetArchived(choice.ProjectId, false);
                if (Save(store.Save))
                {
                    RefreshAllProjectViews();
                    Feedback("已恢复该项目。", false);
                }
            };
            C<Button>("ChangeArchivedDraftProject").Click += delegate
            {
                projectDrawerOpen = true;
                UpdateProjectSelectorUI();
            };
        }

        void ApplyWorkspaceProjectChoice(ProjectChoice choice)
        {
            if (Projects.IsFutureSchemaReadOnly)
            {
                Feedback("项目数据处于高版本只读保护，无法修改。", true);
                return;
            }
            if (engine.CanTakeBreak)
            {
                string sid = engine.WorkSessionId;
                if (String.IsNullOrEmpty(sid) && Notes.Active != null) sid = Projects.SessionIdForNote(Notes.Active.Id);
                string pid = choice != null && choice.Kind == ProjectChoiceKind.ExplicitProject ? (choice.ProjectId ?? "") : "";
                if (String.IsNullOrEmpty(sid))
                {
                    Feedback("这轮旧计时缺少项目关联，请在工作记录中补标。", true);
                    return;
                }
                engine.RecordWorkThrough(DateTime.UtcNow);
                ProjectBook previous = Projects.CloneSnapshot();
                Projects.BindSession(sid, pid);
                if (Notes.Active != null) Projects.LinkNote(Notes.Active.Id, sid);
                if (!Save(store.Save))
                {
                    settings.ProjectBook = previous;
                    RefreshAllProjectViews();
                    Feedback("项目更正未保存，已保留本轮原项目。", true);
                    return;
                }
                projectDrawerOpen = false;
                RefreshAllProjectViews();
                Feedback(String.IsNullOrEmpty(pid) ? "已将本轮改为未归类。" : "已将本轮项目更正为「" + ProjectDisplayName(pid, false) + "」。", false);
                return;
            }

            CancelInheritConfirmation();
            if (engine.IsBreak || settings.NextWork != null)
            {
                var next = PrepareWork();
                next.ProjectChoice = choice == null ? ProjectChoice.Auto() : choice.Copy();
                C<Button>("ClearNextWork").Visibility = Visibility.Visible;
            }
            else
            {
                settings.DraftProjectChoice = choice == null ? ProjectChoice.Auto() : choice.Copy();
            }
            dirty = true;
            projectDrawerOpen = false;
            Save();
            RefreshAllProjectViews();
        }

        void UpdateProjectSelectorUI()
        {
            var row = C<Grid>("ProjectSelectorRow");
            if (row == null) return;
            bool alarm = engine.Mode == TimerMode.Alarm;
            bool blocked = engine.IsBreakDelay || engine.IsReminderDelay;
            bool visible = !alarm && ProjectEntryVisible;
            row.Visibility = visible ? Visibility.Visible : Visibility.Collapsed;
            var drawer = C<Border>("ProjectPickerDrawer");
            var archivedBanner = C<Border>("ArchivedDraftProjectBanner");
            if (!visible)
            {
                projectDrawerOpen = false;
                drawer.Visibility = Visibility.Collapsed;
                archivedBanner.Visibility = Visibility.Collapsed;
                return;
            }

            string todayDay = LocalFiles.Day(DateTime.Today);
            string activeDefId = Projects.ActiveDefaultProjectId(todayDay);
            bool running = engine.CanTakeBreak;
            var pickerBtn = C<Button>("ProjectPickerButton");
            pickerBtn.IsEnabled = !blocked;
            var symText = C<TextBlock>("ProjectPickerSymbol");
            var labelText = C<TextBlock>("ProjectPickerLabel");
            var clearDefBtn = C<Button>("ClearDefaultProjectButton");
            clearDefBtn.Visibility = !String.IsNullOrEmpty(activeDefId) && !Projects.IsFutureSchemaReadOnly ? Visibility.Visible : Visibility.Collapsed;

            if (running)
            {
                string pid = ActiveRoundProjectId();
                ProjectItem item = Projects.Find(pid);
                if (item != null)
                {
                    symText.Text = ProjectSymbolText(item.SymbolIndex);
                    symText.Foreground = ProjectBrush(item.ColorIndex);
                    symText.Visibility = Visibility.Visible;
                    labelText.Text = item.Name;
                    pickerBtn.ToolTip = "本轮所属项目：" + item.Name + "（点击可更正本轮项目归属）";
                }
                else
                {
                    symText.Visibility = Visibility.Collapsed;
                    labelText.Text = String.IsNullOrEmpty(pid) ? "未归类" : "来源待核对";
                    pickerBtn.ToolTip = "本轮未归入项目（点击可为本轮选择项目）";
                }
                archivedBanner.Visibility = Visibility.Collapsed;
            }
            else
            {
                ProjectChoice choice = CurrentDraftProjectChoice();
                string resolvedPid = ResolvedUpcomingProjectId();
                bool isExplicitNone = choice != null && choice.Origin == ProjectChoiceOrigin.User && choice.Kind == ProjectChoiceKind.ExplicitNone;
                bool isExplicitProj = choice != null && choice.Origin == ProjectChoiceOrigin.User && choice.Kind == ProjectChoiceKind.ExplicitProject;
                bool isFromDefault = !isExplicitNone && !isExplicitProj && !String.IsNullOrEmpty(activeDefId) && String.Equals(resolvedPid, activeDefId, StringComparison.Ordinal);

                ProjectItem item = Projects.Find(resolvedPid);
                if (isExplicitNone)
                {
                    symText.Visibility = Visibility.Collapsed;
                    labelText.Text = "仅本轮不归项目";
                    pickerBtn.ToolTip = "本轮明确不归项目；下一项仍按近期默认规则处理";
                }
                else if (item != null)
                {
                    symText.Text = ProjectSymbolText(item.SymbolIndex);
                    symText.Foreground = ProjectBrush(item.ColorIndex);
                    symText.Visibility = Visibility.Visible;
                    string suffix = isFromDefault ? " · 默认" : (isExplicitProj && !String.IsNullOrEmpty(activeDefId) && activeDefId != item.Id ? " · 仅本轮" : "");
                    labelText.Text = item.Name + suffix;
                    pickerBtn.ToolTip = item.Name + (isFromDefault ? "（" + FormatDefaultRuleSummary(todayDay) + "）" : (item.Archived ? "（已归档）" : "（仅本轮有效）"));
                }
                else
                {
                    symText.Visibility = Visibility.Collapsed;
                    labelText.Text = "未归类";
                    pickerBtn.ToolTip = "未选择项目（选填，不增加必填项）";
                }

                bool archivedDraft = Projects.IsArchivedDraft(choice);
                archivedBanner.Visibility = archivedDraft ? Visibility.Visible : Visibility.Collapsed;
                if (archivedDraft)
                {
                    C<TextBlock>("ArchivedDraftProjectText").Text = "下一项预设选择了已归档项目「" + ProjectDisplayName(choice.ProjectId, false) + "」，可恢复该项目或换一个项目。";
                }
            }

            if (blocked) projectDrawerOpen = false;
            drawer.Visibility = projectDrawerOpen ? Visibility.Visible : Visibility.Collapsed;
            if (projectDrawerOpen) RebuildProjectDrawer(todayDay, activeDefId, running);
        }

        void RebuildProjectDrawer(string todayDay, string activeDefId, bool running)
        {
            C<TextBlock>("ProjectDefaultSummary").Text = FormatDefaultRuleSummary(todayDay);
            C<TextBlock>("ProjectRunningHint").Visibility = running ? Visibility.Visible : Visibility.Collapsed;
            ProjectChoice curChoice = CurrentDraftProjectChoice();
            bool showAuto = !running && !String.IsNullOrEmpty(activeDefId) &&
                curChoice != null && curChoice.Origin == ProjectChoiceOrigin.User && curChoice.Kind != ProjectChoiceKind.Auto;
            C<Button>("ProjectChoiceAuto").Visibility = showAuto ? Visibility.Visible : Visibility.Collapsed;
            C<Button>("ProjectChoiceNone").Content = running ? "本轮设为未归类" : "仅本轮不归项目";
            C<Button>("ProjectNewButton").IsEnabled = !Projects.IsFutureSchemaReadOnly;

            var list = C<StackPanel>("ProjectChoiceList");
            list.Children.Clear();
            var active = Projects.ActiveProjects();
            if (active.Count == 0)
            {
                list.Children.Add(new TextBlock
                {
                    Text = "还没有项目。可保持未归类，或点「+ 新建项目」创建并设置近期默认。",
                    FontSize = 11.5,
                    Foreground = UiTheme.Get("Muted"),
                    TextWrapping = TextWrapping.Wrap,
                    Margin = new Thickness(2, 2, 2, 2)
                });
                return;
            }
            string currentPid = running ? ActiveRoundProjectId() : ResolvedUpcomingProjectId();
            foreach (var proj in active)
            {
                ProjectItem p = proj;
                bool isCurrent = String.Equals(currentPid, p.Id, StringComparison.Ordinal);
                bool isDef = String.Equals(activeDefId, p.Id, StringComparison.Ordinal);
                var row = new DockPanel { Margin = new Thickness(0, 1, 0, 2) };
                if (!Projects.IsFutureSchemaReadOnly)
                {
                    var defBtn = new Button
                    {
                        Content = isDef ? "默认期限" : "设为默认",
                        Style = (Style)window.FindResource("HistoryAction"),
                        FontSize = 11,
                        Padding = new Thickness(6, 2, 6, 2),
                        ToolTip = "将「" + p.Name + "」设为近期默认，并选择有效期限"
                    };
                    DockPanel.SetDock(defBtn, Dock.Right);
                    defBtn.Click += delegate { OpenDefaultProjectRuleDialog(p, delegate { UpdateProjectSelectorUI(); }); };
                    row.Children.Add(defBtn);
                }
                var pickContent = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
                pickContent.Children.Add(new TextBlock
                {
                    Text = ProjectSymbolText(p.SymbolIndex),
                    Foreground = ProjectBrush(p.ColorIndex),
                    FontSize = 12,
                    VerticalAlignment = VerticalAlignment.Center,
                    Margin = new Thickness(0, 0, 6, 0)
                });
                pickContent.Children.Add(new TextBlock
                {
                    Text = p.Name + (isDef ? " · 默认" : ""),
                    FontSize = 12,
                    FontWeight = isCurrent ? FontWeights.SemiBold : FontWeights.Normal,
                    Foreground = UiTheme.Get("Ink"),
                    TextTrimming = TextTrimming.CharacterEllipsis,
                    MaxWidth = 148,
                    VerticalAlignment = VerticalAlignment.Center
                });
                var pickBtn = new Button
                {
                    Content = pickContent,
                    Style = (Style)window.FindResource("HistoryAction"),
                    HorizontalContentAlignment = HorizontalAlignment.Left,
                    Background = isCurrent ? UiTheme.Get("Selected") : System.Windows.Media.Brushes.Transparent,
                    Padding = new Thickness(6, 3, 6, 3),
                    ToolTip = running ? "将本轮归入「" + p.Name + "」" : "仅本轮选择「" + p.Name + "」（不修改近期默认）"
                };
                pickBtn.Click += delegate { ApplyWorkspaceProjectChoice(ProjectChoice.ForProject(p.Id, true)); };
                row.Children.Add(pickBtn);
                list.Children.Add(row);
            }
        }

        void SyncDeskDraft(string value, bool hasText)
        {
            var live = C<TextBox>("LiveDraft");
            if (live.Text != value) live.Text = value;
            C<TextBlock>("LiveHint").Visibility = value.Length == 0 ? Visibility.Visible : Visibility.Collapsed;
            C<Button>("LiveSaveIdea").IsEnabled = hasText;
            C<Button>("LiveAddPlan").IsEnabled = hasText;
        }

        bool focusMore;
        void UpdateWorkspace()
        {
            RefreshMovement();
            bool live = engine.CanTakeBreak;
            var entry = live ? Notes.Active : null;
            bool withPlan = entry != null && Notes.Enabled && !Notes.HidePlan;
            C<StackPanel>("LiveWorkspace").Visibility = live ? Visibility.Visible : Visibility.Collapsed;
            C<StackPanel>("LivePlan").Visibility = C<Button>("LiveAddPlan").Visibility = withPlan ? Visibility.Visible : Visibility.Collapsed;
            C<Border>("FocusSummary").Visibility = engine.IsActive && !live && !engine.IsBreak && engine.Mode == TimerMode.Countdown ?
                Visibility.Visible : Visibility.Collapsed;
            C<StackPanel>("StopwatchPanel").Visibility = !live && engine.Mode == TimerMode.Stopwatch ? Visibility.Visible : Visibility.Collapsed;
            C<TextBlock>("BackgroundHint").Visibility = live || engine.IsBreak ? Visibility.Collapsed : Visibility.Visible;
            C<StackPanel>("TaskPanel").Margin = new Thickness(0, live ? 7 : 18, 0, 0);
            C<TextBox>("TaskBox").Height = live ? 42 : 64;
            if (live)
            {
                C<TextBlock>("ConfigSubtitle").Text = engine.Mode == TimerMode.Stopwatch ? "正向计时 · 记录本轮投入" :
                    DurationText(engine.DurationMs) + " · 提醒内容可直接修改";
                C<TextBlock>("ConfigSubtitle").Margin = new Thickness(0, 5, 0, 9);
                C<TextBlock>("LiveHint").Text = withPlan ? "记下想法，或每行补充一项计划" : "记下想法，休息时再处理";
            }
            var rows = C<ListBox>("LivePlanRows");
            if (withPlan)
            {
                UpdatePlanChecklist(entry, GroupFor(entry));
                int total = entry.ReviewItems.Count(i => i.Included);
                int count = entry.ReviewItems.Count(i => i.Done && i.Included);
                C<TextBlock>("LivePlanCount").Text = total > 0 ? count + " / " + total : "";
                var bar = C<ProgressBar>("LivePlanProgress");
                bar.Visibility = total > 0 ? Visibility.Visible : Visibility.Collapsed;
                bar.Maximum = Math.Max(1, total); bar.Value = count;
                C<TextBlock>("LiveEmpty").Visibility = total > 0 ? Visibility.Collapsed : Visibility.Visible;
                C<TextBlock>("LiveEmpty").Text = entry.EarlierCheckedItems.Count > 0 ? "前轮已勾选的事项已收起。" : "可以在下方补充本轮事项。";
                if (rows.ItemsSource != entry.ReviewItems) rows.ItemsSource = entry.ReviewItems;
            }
            else rows.ItemsSource = null;
            bool compact=live&&engine.Mode==TimerMode.Countdown;
            if(!compact)focusMore=false;
            var expand=C<Button>("FocusOptions");
            expand.Visibility=compact?Visibility.Visible:Visibility.Collapsed;
            expand.Content=focusMore?L("收起提示与历史  ︿","Hide sound & history  ︿"):L("提示音与最近提醒  ﹀","Sound & history  ﹀");
            var visible=compact&&!focusMore?Visibility.Collapsed:Visibility.Visible;
            C<Grid>("SoundPanel").Visibility=engine.Mode==TimerMode.Stopwatch?Visibility.Collapsed:visible;
            C<CheckBox>("GentleAlerts").Visibility=engine.Mode==TimerMode.Stopwatch?Visibility.Collapsed:visible;
            C<Grid>("RecentAlertsGrid").Visibility=visible;
            C<StackPanel>("FocusShelf").Visibility=visible==Visibility.Collapsed?Visibility.Visible:Visibility.Collapsed;
            if(compact&&!focusMore){
                var item=withPlan?entry.ReviewItems.FirstOrDefault(x=>x.Included&&!x.Done):null;
                int count=withPlan?entry.ReviewItems.Count(x=>x.Included&&!x.Done):0;
                var title=C<TextBlock>("FocusShelfNext");
                C<TextBlock>("FocusShelfLabel").Text=item!=null?L("下一件小事","Next step"):L("正在专注","Current focus");
                title.Text=item!=null?item.Text:!String.IsNullOrWhiteSpace(engine.TaskName)?engine.TaskName:L("这一轮，专注一件事","One thing at a time");
                title.ToolTip=title.Text;
                C<TextBlock>("FocusShelfDetail").Text=count>0?L("本轮还剩 ","Remaining this round · ")+count+L(" 项"," steps"):
                    L("临时想法可记到随手记，休息时再看。","Capture ideas here and revisit them on your break.");
            }
            var last = Notes.AtCompletion(engine);
            bool summary = last != null && last.Mode != TimerMode.Alarm && Notes.Enabled && !Notes.HideFinish;
            C<Border>("RecentRoundBox").Visibility = summary ? Visibility.Visible : Visibility.Collapsed;
            if (summary)
            {
                RefreshLastRound(last);
            }
            var coachBtn = C<Button>("BreakCoach");
            if (coachBtn != null)
                coachBtn.Visibility = engine.IsBreak && engine.IsActive && Projects.Flags.CoachEnabled ? Visibility.Visible : Visibility.Collapsed;
            UpdateProjectSelectorUI();
        }

        void RefreshLastRound(TaskEntry entry)
        {
            if (entry == null || entry.Mode == TimerMode.Alarm || !Notes.Enabled || Notes.HideFinish || entry != Notes.AtCompletion(engine)) return;
            C<TextBlock>("ConfigTitle").Text = "准备下一轮";
            C<TextBlock>("ConfigSubtitle").Text = "上一轮已结束，可先核对，再调整下一轮。";
            C<TextBlock>("LastRoundTitle").Text = "上一轮 · " + entry.Title;
            string lastPid = Projects.ProjectIdForNote(entry.Id);
            string projPart = ProjectEntryVisible && !String.IsNullOrEmpty(lastPid) ? "    项目 " + ProjectDisplayName(lastPid, true) : "";
            C<TextBlock>("LastRoundSummary").Text = "计入工时 " + JournalPages.Duration(entry.WorkTicks, false) +
                projPart +
                (entry.HasPlan ? "    " + entry.ProgressLabel : "") +
                (entry.Achievement != WorkResult.Unspecified ? "    " + entry.AchievementLabel : "");
            var snippet = C<TextBlock>("LastRoundSnippet");
            snippet.Visibility = String.IsNullOrWhiteSpace(entry.Result) ? Visibility.Collapsed : Visibility.Visible;
            snippet.Text = (entry.Result ?? "").Trim().Replace("\r", "").Replace("\n", "  ");
            snippet.ToolTip = entry.Result;
        }

        void UpdateBreakInbox()
        {
            bool visible = engine.IsBreak && Ideas.Pending > 0;
            C<Border>("BreakInbox").Visibility = visible ? Visibility.Visible : Visibility.Collapsed;
            C<Border>("HistoryBox").Visibility = visible ? Visibility.Collapsed : Visibility.Visible;
            var rows = C<StackPanel>("RestIdeas");
            rows.Children.Clear();
            if (!visible) return;
            C<TextBlock>("BreakInboxCount").Text = "待处理想法 · " + Ideas.Pending;
            foreach (var idea in Ideas.Entries.Where(i => !i.IsHandled).Reverse().Take(5))
            {
                var row = new DockPanel { Margin = new Thickness(1, 1, 0, 3) };
                var edit = new Button { Content = "编辑", Style = (Style)window.FindResource("HistoryAction"), ToolTip = "编辑这条想法" };
                edit.Click += delegate { EditSavedIdea(idea); };
                DockPanel.SetDock(edit, Dock.Right); row.Children.Add(edit);
                var done = new CheckBox { Name = "HandleBreakIdea", VerticalContentAlignment = VerticalAlignment.Center,
                    VerticalAlignment = VerticalAlignment.Center, ToolTip = idea.Text, Padding = new Thickness(6, 0, 0, 0),
                    Content = new TextBlock { Text = idea.Text.Replace('\n', ' ').Replace('\r', ' '), MaxWidth = 232,
                        TextTrimming = TextTrimming.CharacterEllipsis, Foreground = Color("#405C47") } };
                done.Click += delegate
                {
                    if (!Ideas.Entries.Contains(idea) || idea.IsHandled || done.IsChecked != true) return;
                    idea.Handled = DateTimeOffset.Now;
                    if (!Save(store.Save)) { idea.Handled = null; Feedback("暂未保存，请再试一次。", true); }
                    UpdateIdeaControls();
                };
                row.Children.Add(done); rows.Children.Add(row);
            }
        }
    }
}
