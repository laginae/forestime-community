// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using Forms = System.Windows.Forms;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        static readonly string[] ProjectColorHexLight = {
            "#3D7A5E", "#A87432", "#3E6B8F", "#A95A47",
            "#69823C", "#7B5585", "#2F7D7B", "#9F5973"
        };
        static readonly string[] ProjectColorHexDark = {
            "#7AC29C", "#E2B36B", "#7DB4DE", "#E59885",
            "#A7C46F", "#BA94C6", "#6EC4C1", "#DC96AF"
        };
        internal static readonly string[] ProjectColorNames = {
            "松青", "琥珀", "霁蓝", "陶红", "苔绿", "丁香", "溪青", "蔷薇"
        };
        internal static readonly string[] ProjectSymbols = {
            "●", "◆", "▲", "■", "✦", "◈", "✿", "❖"
        };

        // 跨「工作记录」与「月历」共享的统一项目筛选键：null = 全部项目，"" = 未归类，"?" = 来源待核对/历史信息不足，其余 = ProjectId。
        string selectedProjectFilterKey;
        ProjectBatchUndo lastBatchUndo;
        ToolPane projectManagerPane;
        Forms.ToolStripMenuItem miniAppearanceProjectHover;

        internal ProjectBook Projects
        {
            get
            {
                if (settings.ProjectBook == null) settings.ProjectBook = new ProjectBook();
                if (settings.ProjectBook.Flags == null) settings.ProjectBook.Flags = new ProjectFeatureFlags();
                return settings.ProjectBook;
            }
        }

        internal bool ProjectEntryVisible
        {
            get { return !Projects.Flags.HideProjectEntry; }
        }

        internal static Brush ProjectBrush(int colorIndex)
        {
            string[] palette = UiTheme.IsDark ? ProjectColorHexDark : ProjectColorHexLight;
            int idx = ((colorIndex % palette.Length) + palette.Length) % palette.Length;
            var brush = (SolidColorBrush)new BrushConverter().ConvertFromString(palette[idx]);
            brush.Freeze();
            return brush;
        }

        internal static string ProjectSymbolText(int symbolIndex)
        {
            int idx = ((symbolIndex % ProjectSymbols.Length) + ProjectSymbols.Length) % ProjectSymbols.Length;
            return ProjectSymbols[idx];
        }

        internal string ProjectDisplayName(string projectId, bool includeArchivedSuffix = true)
        {
            if (String.IsNullOrEmpty(projectId)) return "未归类";
            if (String.Equals(projectId, ProjectProjection.UnknownKey, StringComparison.Ordinal)) return "历史信息不足";
            ProjectItem item = Projects.Find(projectId);
            if (item == null) return "来源待核对";
            return includeArchivedSuffix && item.Archived ? item.Name + "（已归档）" : item.Name;
        }

        internal string ProjectDecoratedName(string projectId, bool includeArchivedSuffix = true)
        {
            if (String.IsNullOrEmpty(projectId)) return "未归类";
            if (String.Equals(projectId, ProjectProjection.UnknownKey, StringComparison.Ordinal)) return "历史信息不足";
            ProjectItem item = Projects.Find(projectId);
            if (item == null) return "来源待核对";
            string baseName = ProjectSymbolText(item.SymbolIndex) + " " + item.Name;
            return includeArchivedSuffix && item.Archived ? baseName + "（已归档）" : baseName;
        }

        internal string FormatDefaultRuleSummary(string todayDay)
        {
            var rule = Projects.DefaultRule;
            if (rule == null || !rule.IsActiveOn(todayDay, Projects)) return "当前无近期默认项目";
            ProjectItem item = Projects.Find(rule.ProjectId);
            if (item == null) return "当前无近期默认项目";
            string expiry = String.IsNullOrEmpty(rule.UntilLocalDateInclusive)
                ? "直到手动停止"
                : (rule.UntilLocalDateInclusive == todayDay ? "仅今天" : "至 " + rule.UntilLocalDateInclusive);
            return "近期默认：" + item.Name + "（" + expiry + "）";
        }

        internal string ActiveRoundProjectId()
        {
            if (engine.CanTakeBreak)
            {
                string sid = engine.WorkSessionId;
                if (!String.IsNullOrEmpty(sid))
                {
                    string bySession = Projects.ProjectIdForSession(sid);
                    if (!String.IsNullOrEmpty(bySession)) return bySession;
                }
                if (Notes.Active != null) return Projects.ProjectIdForNote(Notes.Active.Id);
                return "";
            }
            if (engine.IsBreak && engine.HasInterruptedWork)
            {
                string sid = engine.SuspendedWorkSessionId;
                if (!String.IsNullOrEmpty(sid)) return Projects.ProjectIdForSession(sid);
            }
            return "";
        }

        internal ProjectChoice CurrentDraftProjectChoice()
        {
            var next = UpcomingWork;
            if (next != null) return next.ProjectChoice ?? ProjectChoice.Auto();
            return settings.DraftProjectChoice ?? ProjectChoice.Auto();
        }

        internal string ResolvedUpcomingProjectId()
        {
            string todayDay = LocalFiles.Day(DateTime.Today);
            var next = UpcomingWork;
            ProjectChoice choice = next != null ? next.ProjectChoice : settings.DraftProjectChoice;
            string contPid = null;
            bool explicitContinue = false;
            if (next != null && !String.IsNullOrEmpty(next.PreviousRoundId) && String.IsNullOrEmpty(next.InheritedTitle))
            {
                explicitContinue = true;
                contPid = Projects.ProjectIdForNote(next.PreviousRoundId);
            }
            return Projects.ResolveStartProject(choice, contPid, explicitContinue, todayDay);
        }

        internal string ProjectChoiceSummaryText(ProjectChoice choice, string todayDay)
        {
            if (choice != null && choice.Origin == ProjectChoiceOrigin.User)
            {
                if (choice.Kind == ProjectChoiceKind.ExplicitNone) return "仅本轮不归项目";
                if (choice.Kind == ProjectChoiceKind.ExplicitProject)
                    return ProjectDecoratedName(choice.ProjectId, true);
            }
            string defId = Projects.ActiveDefaultProjectId(todayDay);
            if (!String.IsNullOrEmpty(defId))
                return "跟随近期默认（" + ProjectDisplayName(defId, false) + "）";
            return "未归类";
        }

        internal bool HasOrphanedProjects(ProjectionResult projection)
        {
            if (projection != null && projection.TotalWorkTicksByProject.ContainsKey(ProjectProjection.UnknownKey))
                return true;
            foreach (string pid in Projects.SessionToProject.Values)
                if (!String.IsNullOrEmpty(pid) && Projects.Find(pid) == null) return true;
            foreach (string pid in Projects.LegacyTaskToProject.Values)
                if (!String.IsNullOrEmpty(pid) && Projects.Find(pid) == null) return true;
            return false;
        }

        internal sealed class ProjectFilterOption
        {
            internal string Key; // null=全部, ""=未归类, "?"=未知/待核对, else=ProjectId
            public string Label { get; set; }
            public string Tooltip { get; set; }
            public override string ToString() { return Label; }
        }

        internal List<ProjectFilterOption> BuildProjectFilterOptions(bool includeAll)
        {
            var options = new List<ProjectFilterOption>();
            if (includeAll)
                options.Add(new ProjectFilterOption { Key = null, Label = "全部项目", Tooltip = "显示全部项目及未归类记录" });
            options.Add(new ProjectFilterOption { Key = ProjectProjection.UncategorizedKey, Label = "未归类", Tooltip = "尚未归入任何项目的记录" });
            var active = Projects.ActiveProjects();
            foreach (var p in active)
                options.Add(new ProjectFilterOption { Key = p.Id, Label = ProjectDecoratedName(p.Id, false), Tooltip = p.Name });
            var archived = Projects.AllProjects().Where(p => p.Archived).ToList();
            foreach (var p in archived)
                options.Add(new ProjectFilterOption { Key = p.Id, Label = ProjectDecoratedName(p.Id, true), Tooltip = p.Name + "（已归档，仍可筛选查看）" });
            if (HasOrphanedProjects(GetProjectProjection()))
                options.Add(new ProjectFilterOption { Key = ProjectProjection.UnknownKey, Label = "历史信息不足 / 待核对", Tooltip = "旧版汇总或来源缺失的项目记录" });
            return options;
        }

        internal sealed class ProjectChoiceOption
        {
            internal ProjectChoice Choice;
            public string Label { get; set; }
            public string Tooltip { get; set; }
            public override string ToString() { return Label; }
        }

        internal List<ProjectChoiceOption> BuildDraftProjectChoiceOptions(ProjectChoice currentChoice, string todayDay)
        {
            var list = new List<ProjectChoiceOption>();
            string defId = Projects.ActiveDefaultProjectId(todayDay);
            string autoLabel = !String.IsNullOrEmpty(defId)
                ? "跟随近期默认（" + ShortProjectName(ProjectDisplayName(defId, false), 14) + "）"
                : "未归类（自动）";
            list.Add(new ProjectChoiceOption
            {
                Choice = ProjectChoice.Auto(),
                Label = autoLabel,
                Tooltip = !String.IsNullOrEmpty(defId) ? FormatDefaultRuleSummary(todayDay) : "当前没有近期默认项目"
            });
            list.Add(new ProjectChoiceOption
            {
                Choice = ProjectChoice.ExplicitNone(true),
                Label = "仅本轮不归项目",
                Tooltip = "明确将这一轮设为不归入任何项目，不改变近期默认"
            });
            var seen = new HashSet<string>(StringComparer.Ordinal);
            foreach (var p in Projects.ActiveProjects())
            {
                seen.Add(p.Id);
                list.Add(new ProjectChoiceOption
                {
                    Choice = ProjectChoice.ForProject(p.Id, true),
                    Label = ProjectDecoratedName(p.Id, false),
                    Tooltip = p.Name
                });
            }
            if (currentChoice != null && currentChoice.Kind == ProjectChoiceKind.ExplicitProject &&
                !String.IsNullOrEmpty(currentChoice.ProjectId) && !seen.Contains(currentChoice.ProjectId))
            {
                list.Add(new ProjectChoiceOption
                {
                    Choice = currentChoice.Copy(),
                    Label = ProjectDecoratedName(currentChoice.ProjectId, true),
                    Tooltip = ProjectDisplayName(currentChoice.ProjectId, true)
                });
            }
            return list;
        }

        static void ApplyProjectComboTemplate(ComboBox combo, double maxTextWidth)
        {
            if (combo == null) return;
            var factory = new FrameworkElementFactory(typeof(TextBlock));
            factory.SetBinding(TextBlock.TextProperty, new System.Windows.Data.Binding("Label"));
            factory.SetBinding(FrameworkElement.ToolTipProperty, new System.Windows.Data.Binding("Tooltip"));
            factory.SetValue(TextBlock.TextTrimmingProperty, TextTrimming.CharacterEllipsis);
            factory.SetValue(FrameworkElement.MaxWidthProperty, maxTextWidth);
            factory.SetValue(FrameworkElement.VerticalAlignmentProperty, VerticalAlignment.Center);
            combo.ItemTemplate = new DataTemplate { VisualTree = factory };
        }

        static void EnableDialogEscapeClose(ToolPane pane)
        {
            if (pane == null || pane.View == null) return;
            pane.View.PreviewKeyDown += delegate(object sender, System.Windows.Input.KeyEventArgs e)
            {
                if (e.Key != System.Windows.Input.Key.Escape) return;
                var focused = System.Windows.Input.Keyboard.FocusedElement as DependencyObject;
                var combo = FindAncestor<ComboBox>(focused);
                if (combo != null && combo.IsDropDownOpen) return;
                var picker = FindAncestor<DatePicker>(focused);
                if (picker != null && picker.IsDropDownOpen) return;
                pane.View.Close();
                e.Handled = true;
            };
        }

        internal static string ShortProjectName(string name, int maxChars)
        {
            if (String.IsNullOrEmpty(name) || name.Length <= maxChars) return name ?? "";
            int take = Math.Max(1, maxChars - 1);
            if (take < name.Length && Char.IsHighSurrogate(name[take - 1])) take--;
            return name.Substring(0, take) + "…";
        }

        internal int FindDraftProjectChoiceIndex(List<ProjectChoiceOption> options, ProjectChoice current)
        {
            if (options == null || options.Count == 0) return -1;
            if (current == null || current.Kind == ProjectChoiceKind.Auto || current.Origin != ProjectChoiceOrigin.User)
                return 0;
            if (current.Kind == ProjectChoiceKind.ExplicitNone) return 1;
            for (int i = 2; i < options.Count; i++)
            {
                if (options[i].Choice != null &&
                    String.Equals(options[i].Choice.ProjectId, current.ProjectId, StringComparison.Ordinal))
                    return i;
            }
            return 0;
        }

        internal void SetSharedProjectFilter(string filterKey, bool refreshNotes, bool refreshJournal)
        {
            if (filterKey != null && filterKey != ProjectProjection.UncategorizedKey &&
                filterKey != ProjectProjection.UnknownKey && Projects.Find(filterKey) == null)
                filterKey = null;
            selectedProjectFilterKey = filterKey;
            if (refreshNotes && NotesVisible && !showingIdeas)
            {
                SyncRecordProjectFilterCombo();
                RefreshNoteList();
            }
            if (refreshJournal && journal != null)
                journal.SetSelectedProjectFilter(selectedProjectFilterKey);
        }

        internal void RefreshAllProjectViews(bool privacyRevoked = false, string revokeReason = null)
        {
            NotifyProjectBookChanged(privacyRevoked, revokeReason);
            UpdateProjectSelectorUI();
            UpdateFocusCaption(engine.Task);
            if (NotesVisible && !showingIdeas)
            {
                SyncRecordProjectFilterCombo();
                RefreshNoteList();
                UpdateNoteDetails();
            }
            if (journal != null) journal.RefreshProjects();
            UpdateMini();
        }

        // 供 Forestime.cs 迷你窗外观菜单挂接（2 行接线）
        internal void AddMiniProjectMenuItem(Forms.ContextMenuStrip menu)
        {
            if (menu == null) return;
            miniAppearanceProjectHover = new Forms.ToolStripMenuItem("悬停时显示项目");
            miniAppearanceProjectHover.ToolTipText = "平时不增加额外行，仅在鼠标悬停或键盘聚焦迷你窗时显示当前项目";
            miniAppearanceProjectHover.Click += delegate
            {
                Dispatch(delegate
                {
                    Projects.Flags.ShowMiniProjectHover = !Projects.Flags.ShowMiniProjectHover;
                    SyncMiniProjectMenuItem();
                    UpdateMiniHoverActions();
                    Save();
                });
            };
            menu.Items.Add(miniAppearanceProjectHover);
            SyncMiniProjectMenuItem();
        }

        internal void SyncMiniProjectMenuItem()
        {
            if (miniAppearanceProjectHover != null)
                miniAppearanceProjectHover.Checked = Projects.Flags.ShowMiniProjectHover;
        }

        // 供 Forestime.cs OpenPage 创建 JournalPages 时 1 行挂接
        internal void WireJournalProjects(JournalPages target)
        {
            if (target == null) return;
            target.TreeLabelsRequested = OpenDesktopTreeLabels;
            target.BindProjects(
                () => Projects,
                () => GetProjectProjection(),
                (projectKey, day) =>
                {
                    string pid = (projectKey == null || projectKey == ProjectProjection.UncategorizedKey || projectKey == ProjectProjection.UnknownKey)
                        ? "" : projectKey;
                    OpenWalkForProject(pid, LocalFiles.Day(day), true);
                },
                (projectKey, fromDay, toDay) => OpenProjectExportDialog(projectKey, fromDay, toDay),
                OpenProjectConflictsDialog,
                key => SetSharedProjectFilter(key, true, false));
            target.SetSelectedProjectFilter(selectedProjectFilterKey);
        }

        // ============================================================
        // 1. 项目管理弹窗（新建 / 重命名 / 外观 / 默认期限 / 归档与恢复）
        // ============================================================
        internal void OpenProjectManagerDialog()
        {
            if (projectManagerPane != null)
            {
                ShowTool(projectManagerPane, false);
                return;
            }
            var pane = projectManagerPane = new ToolPane(window, "项目管理", 560, 580);
            EnableDialogEscapeClose(pane);
            pane.View.Closed += delegate { projectManagerPane = null; };
            var content = new StackPanel();
            pane.Body.Children.Add(content);

            Action draw = null;
            draw = delegate
            {
                content.Children.Clear();
                string todayDay = LocalFiles.Day(DateTime.Today);
                if (Projects.IsFutureSchemaReadOnly)
                {
                    var warn = new Border
                    {
                        Background = UiTheme.Get("WarnSurface"),
                        BorderBrush = UiTheme.Get("Line"),
                        BorderThickness = new Thickness(1),
                        CornerRadius = new CornerRadius(10),
                        Padding = new Thickness(10, 7, 10, 7),
                        Margin = new Thickness(0, 0, 0, 8)
                    };
                    warn.Child = ToolPane.Label("当前项目数据来自更新版本（Schema " + Projects.Schema + "），已设为只读保护，避免旧版覆写丢字段。", false);
                    content.Children.Add(warn);
                }

                var defCard = new Border
                {
                    Background = UiTheme.Get("Soft"),
                    BorderBrush = UiTheme.Get("Line"),
                    BorderThickness = new Thickness(1),
                    CornerRadius = new CornerRadius(10),
                    Padding = new Thickness(11, 8, 11, 8),
                    Margin = new Thickness(0, 0, 0, 10)
                };
                var defRow = new DockPanel();
                string activeDef = Projects.ActiveDefaultProjectId(todayDay);
                if (!String.IsNullOrEmpty(activeDef) && !Projects.IsFutureSchemaReadOnly)
                {
                    var clearDef = pane.Button(defRow, "取消默认", delegate
                    {
                        Projects.ClearDefaultProject();
                        if (!Save(store.Save)) { pane.Status.Text = "暂未写入磁盘，可重试。"; return; }
                        RefreshAllProjectViews();
                        pane.Status.Text = "已取消近期默认项目。";
                        draw();
                    }, false);
                    DockPanel.SetDock(clearDef, Dock.Right);
                    clearDef.Margin = new Thickness(8, 0, 0, 0);
                }
                var defInfo = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
                defInfo.Children.Add(ToolPane.Label(FormatDefaultRuleSummary(todayDay), true));
                defInfo.Children.Add(ToolPane.Label("项目资料仅保存在本机，不写入默认云同步或 AI 报告。改名不换 ID，归档不删历史。", false));
                defRow.Children.Add(defInfo);
                defCard.Child = defRow;
                content.Children.Add(defCard);

                var activeList = Projects.ActiveProjects();
                content.Children.Add(ToolPane.Label("进行中的项目（" + activeList.Count + "）", true));
                if (activeList.Count == 0)
                {
                    content.Children.Add(ToolPane.Label("当前还没有项目。点下方「+ 新建项目」创建，也可以保持未归类直接使用森时。", false));
                }
                else
                {
                    foreach (var proj in activeList)
                    {
                        ProjectItem p = proj;
                        bool isDef = String.Equals(activeDef, p.Id, StringComparison.Ordinal);
                        var rowBorder = new Border
                        {
                            Background = UiTheme.Get("Field"),
                            BorderBrush = UiTheme.Get("Line"),
                            BorderThickness = new Thickness(1),
                            CornerRadius = new CornerRadius(10),
                            Padding = new Thickness(10, 7, 10, 7),
                            Margin = new Thickness(0, 0, 0, 6)
                        };
                        var rowDock = new DockPanel();
                        var actions = new WrapPanel { VerticalAlignment = VerticalAlignment.Center };
                        DockPanel.SetDock(actions, Dock.Right);

                        if (!Projects.IsFutureSchemaReadOnly)
                        {
                            var setDefBtn = new Button
                            {
                                Content = isDef ? "默认期限…" : "设为默认…",
                                Style = (Style)window.FindResource("HistoryAction"),
                                Padding = new Thickness(7, 3, 7, 3)
                            };
                            setDefBtn.Click += delegate { OpenDefaultProjectRuleDialog(p, draw); };
                            actions.Children.Add(setDefBtn);

                            var editBtn = new Button
                            {
                                Content = "编辑",
                                Style = (Style)window.FindResource("HistoryAction"),
                                Padding = new Thickness(7, 3, 7, 3),
                                Margin = new Thickness(2, 0, 0, 0)
                            };
                            editBtn.Click += delegate { OpenCreateOrEditProjectDialog(p, delegate { draw(); }); };
                            actions.Children.Add(editBtn);

                            var archiveBtn = new Button
                            {
                                Content = "归档",
                                Style = (Style)window.FindResource("HistoryAction"),
                                Padding = new Thickness(7, 3, 7, 3),
                                Margin = new Thickness(2, 0, 0, 0),
                                ToolTip = "归档后不再作为新任务推荐，历史工时、树木与筛选全部保留"
                            };
                            archiveBtn.Click += delegate
                            {
                                Projects.SetArchived(p.Id, true);
                                if (!Save(store.Save))
                                {
                                    Projects.SetArchived(p.Id, false);
                                    pane.Status.Text = "归档保存失败，已还原。";
                                    return;
                                }
                                RefreshAllProjectViews();
                                pane.Status.Text = "已归档「" + p.Name + "」，历史记录与筛选均保留。";
                                draw();
                            };
                            actions.Children.Add(archiveBtn);
                        }
                        rowDock.Children.Add(actions);

                        var titleRow = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
                        titleRow.Children.Add(new TextBlock
                        {
                            Text = ProjectSymbolText(p.SymbolIndex),
                            Foreground = ProjectBrush(p.ColorIndex),
                            FontSize = 14,
                            VerticalAlignment = VerticalAlignment.Center,
                            Margin = new Thickness(0, 0, 7, 0)
                        });
                        var nameBlock = new TextBlock
                        {
                            Text = p.Name + (isDef ? "  ·  默认" : ""),
                            ToolTip = p.Name,
                            FontSize = 13.5,
                            FontWeight = FontWeights.SemiBold,
                            Foreground = UiTheme.Get("Ink"),
                            TextTrimming = TextTrimming.CharacterEllipsis,
                            MaxWidth = 220,
                            VerticalAlignment = VerticalAlignment.Center
                        };
                        titleRow.Children.Add(nameBlock);
                        rowDock.Children.Add(titleRow);
                        rowBorder.Child = rowDock;
                        content.Children.Add(rowBorder);
                    }
                }

                var archivedList = Projects.AllProjects().Where(p => p.Archived).ToList();
                if (archivedList.Count > 0)
                {
                    var archPanel = new StackPanel { Margin = new Thickness(0, 6, 0, 0) };
                    foreach (var proj in archivedList)
                    {
                        ProjectItem p = proj;
                        var rowBorder = new Border
                        {
                            Background = UiTheme.Get("Soft"),
                            BorderBrush = UiTheme.Get("Line"),
                            BorderThickness = new Thickness(1),
                            CornerRadius = new CornerRadius(9),
                            Padding = new Thickness(10, 6, 10, 6),
                            Margin = new Thickness(0, 0, 0, 5)
                        };
                        var dock = new DockPanel();
                        if (!Projects.IsFutureSchemaReadOnly)
                        {
                            var restoreBtn = new Button
                            {
                                Content = "恢复项目",
                                Style = (Style)window.FindResource("HistoryAction"),
                                Padding = new Thickness(8, 3, 8, 3)
                            };
                            DockPanel.SetDock(restoreBtn, Dock.Right);
                            restoreBtn.Click += delegate
                            {
                                Projects.SetArchived(p.Id, false);
                                if (!Save(store.Save))
                                {
                                    Projects.SetArchived(p.Id, true);
                                    pane.Status.Text = "恢复保存失败，已还原。";
                                    return;
                                }
                                RefreshAllProjectViews();
                                pane.Status.Text = "已恢复项目「" + p.Name + "」。";
                                draw();
                            };
                            dock.Children.Add(restoreBtn);
                        }
                        var label = new TextBlock
                        {
                            Text = ProjectDecoratedName(p.Id, true),
                            ToolTip = p.Name + "（已归档）",
                            FontSize = 13,
                            Foreground = UiTheme.Get("Muted"),
                            TextTrimming = TextTrimming.CharacterEllipsis,
                            VerticalAlignment = VerticalAlignment.Center
                        };
                        dock.Children.Add(label);
                        rowBorder.Child = dock;
                        archPanel.Children.Add(rowBorder);
                    }
                    content.Children.Add(new Expander
                    {
                        Header = "已归档项目（" + archivedList.Count + "）",
                        Content = archPanel,
                        Margin = new Thickness(0, 8, 0, 0),
                        Foreground = UiTheme.Get("Text")
                    });
                }
            };

            var newBtn = pane.Button(pane.Actions, "+ 新建项目", delegate
            {
                OpenCreateOrEditProjectDialog(null, delegate { draw(); });
            }, true);
            newBtn.IsEnabled = !Projects.IsFutureSchemaReadOnly;
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);
            draw();
            ShowTool(pane, false);
        }

        // ============================================================
        // 2. 新建 / 编辑项目弹窗（含重名提示、8色8符号、可选设为近期默认）
        // ============================================================
        internal void OpenCreateOrEditProjectDialog(ProjectItem editing = null, Action<ProjectItem> onSaved = null)
        {
            if (Projects.IsFutureSchemaReadOnly)
            {
                Feedback("项目数据处于高版本只读保护，无法编辑。", true);
                return;
            }
            bool isEdit = editing != null;
            var pane = new ToolPane(window, isEdit ? "编辑项目" : "新建项目", 486, isEdit ? 430 : 545);
            EnableDialogEscapeClose(pane);
            var nameBox = pane.Field(pane.Body, "项目名称（最多 60 字）", isEdit ? editing.Name : "", false);
            nameBox.Name = "ProjectNameInput";
            nameBox.MaxLength = ProjectItem.MaxNameLength;
            var dupWarn = ToolPane.Label("", false);
            dupWarn.Foreground = UiTheme.Get("Alert");
            dupWarn.Visibility = Visibility.Collapsed;
            pane.Body.Children.Add(dupWarn);

            Action checkDup = delegate
            {
                string trimmed = (nameBox.Text ?? "").Trim();
                bool dup = trimmed.Length > 0 && Projects.AllProjects().Any(p =>
                    p != null && (!isEdit || p.Id != editing.Id) &&
                    String.Equals(p.Name, trimmed, StringComparison.OrdinalIgnoreCase));
                dupWarn.Visibility = dup ? Visibility.Visible : Visibility.Collapsed;
                dupWarn.Text = dup ? "已有同名项目；可以继续保存，建议搭配不同颜色或符号以便区分。" : "";
            };
            nameBox.TextChanged += delegate { checkDup(); };
            checkDup();

            int chosenColor = isEdit ? editing.ColorIndex : (Projects.AllProjects().Count % ProjectItem.PaletteCount);
            int chosenSymbol = isEdit ? editing.SymbolIndex : (Projects.AllProjects().Count % ProjectItem.SymbolCount);

            pane.Body.Children.Add(ToolPane.Label("标记颜色（用于标签、树牌与林缘光圈，不改变树种颜色）", true));
            var colorRow = new WrapPanel { Margin = new Thickness(0, 2, 0, 8) };
            var colorButtons = new Button[ProjectItem.PaletteCount];
            Action refreshSwatches = null;
            for (int i = 0; i < ProjectItem.PaletteCount; i++)
            {
                int idx = i;
                var dot = new Border
                {
                    Width = 14,
                    Height = 14,
                    CornerRadius = new CornerRadius(7),
                    Background = ProjectBrush(idx),
                    Margin = new Thickness(0, 0, 5, 0)
                };
                var sp = new StackPanel { Orientation = Orientation.Horizontal, VerticalAlignment = VerticalAlignment.Center };
                sp.Children.Add(dot);
                sp.Children.Add(new TextBlock { Text = ProjectColorNames[idx], FontSize = 11.5, VerticalAlignment = VerticalAlignment.Center });
                var btn = new Button
                {
                    Content = sp,
                    Style = (Style)window.FindResource("SoftButton"),
                    Padding = new Thickness(7, 4, 8, 4),
                    Margin = new Thickness(0, 0, 5, 5),
                    BorderThickness = new Thickness(1.5)
                };
                AutomationProperties.SetName(btn, "颜色 " + ProjectColorNames[idx]);
                btn.Click += delegate { chosenColor = idx; if (refreshSwatches != null) refreshSwatches(); };
                colorButtons[idx] = btn;
                colorRow.Children.Add(btn);
            }
            pane.Body.Children.Add(colorRow);

            pane.Body.Children.Add(ToolPane.Label("标记符号", true));
            var symRow = new WrapPanel { Margin = new Thickness(0, 2, 0, 8) };
            var symButtons = new Button[ProjectItem.SymbolCount];
            for (int i = 0; i < ProjectItem.SymbolCount; i++)
            {
                int idx = i;
                var btn = new Button
                {
                    Content = ProjectSymbols[idx],
                    Style = (Style)window.FindResource("SoftButton"),
                    Width = 34,
                    Height = 30,
                    Padding = new Thickness(0),
                    Margin = new Thickness(0, 0, 5, 5),
                    BorderThickness = new Thickness(1.5),
                    FontSize = 14
                };
                AutomationProperties.SetName(btn, "符号 " + (idx + 1));
                btn.Click += delegate { chosenSymbol = idx; if (refreshSwatches != null) refreshSwatches(); };
                symButtons[idx] = btn;
                symRow.Children.Add(btn);
            }
            pane.Body.Children.Add(symRow);

            refreshSwatches = delegate
            {
                for (int i = 0; i < colorButtons.Length; i++)
                {
                    colorButtons[i].BorderBrush = i == chosenColor ? UiTheme.Get("Primary") : Brushes.Transparent;
                    colorButtons[i].Background = UiTheme.Get(i == chosenColor ? "Selected" : "Soft");
                }
                for (int i = 0; i < symButtons.Length; i++)
                {
                    symButtons[i].BorderBrush = i == chosenSymbol ? UiTheme.Get("Primary") : Brushes.Transparent;
                    symButtons[i].Background = UiTheme.Get(i == chosenSymbol ? "Selected" : "Soft");
                    symButtons[i].Foreground = ProjectBrush(chosenColor);
                }
            };
            refreshSwatches();

            CheckBox setAsDefault = null;
            ComboBox expiryMode = null;
            DatePicker customUntil = null;
            if (!isEdit)
            {
                setAsDefault = ToolPane.Check(pane.Body, "创建后设为近期默认项目（仅本机生效）", false);
                setAsDefault.Name = "CreateSetDefaultCheck";
                var defBox = new StackPanel { Visibility = Visibility.Collapsed, Margin = new Thickness(20, 0, 0, 4) };
                string today = LocalFiles.Day(DateTime.Today);
                string plus7 = LocalFiles.Day(DateTime.Today.AddDays(6));
                expiryMode = ToolPane.Choices(defBox, "默认有效期限", new[] {
                    "直到手动停止",
                    "仅今天（" + today + "）",
                    "接下来 7 天（含今天，至 " + plus7 + "）",
                    "自定截止日"
                }, 0);
                expiryMode.Name = "CreateDefaultExpiryMode";
                expiryMode.MinWidth = 240;
                var customRow = new StackPanel { Orientation = Orientation.Horizontal, Visibility = Visibility.Collapsed, Margin = new Thickness(0, 4, 0, 0) };
                customUntil = ToolPane.Date(customRow, "截止日期（含当天）", DateTime.Today.AddDays(6));
                customUntil.Name = "CreateDefaultCustomDate";
                customUntil.DisplayDateStart = DateTime.Today;
                defBox.Children.Add(customRow);
                expiryMode.SelectionChanged += delegate
                {
                    customRow.Visibility = expiryMode.SelectedIndex == 3 ? Visibility.Visible : Visibility.Collapsed;
                };
                setAsDefault.Click += delegate
                {
                    defBox.Visibility = setAsDefault.IsChecked == true ? Visibility.Visible : Visibility.Collapsed;
                };
                pane.Body.Children.Add(defBox);
            }

            pane.Button(pane.Actions, isEdit ? "保存修改" : "创建项目", delegate
            {
                string clean;
                try { clean = ProjectBook.ValidateName(nameBox.Text); }
                catch (ArgumentException ex) { pane.Status.Text = ex.Message; return; }

                ProjectBook rollback = Projects.CloneSnapshot();
                ProjectItem result;
                bool dup;
                try
                {
                    if (isEdit)
                    {
                        Projects.RenameProject(editing.Id, clean, out dup);
                        Projects.UpdateAppearance(editing.Id, chosenColor, chosenSymbol);
                        result = Projects.Find(editing.Id);
                    }
                    else
                    {
                        result = Projects.CreateProject(clean, chosenColor, chosenSymbol, out dup);
                        if (setAsDefault != null && setAsDefault.IsChecked == true)
                        {
                            string today = LocalFiles.Day(DateTime.Today);
                            int mode = expiryMode.SelectedIndex;
                            if (mode == 0) Projects.SetDefaultProject(result.Id, null, today);
                            else if (mode == 1) Projects.SetDefaultProject(result.Id, 1, today);
                            else if (mode == 2) Projects.SetDefaultProject(result.Id, 7, today);
                            else
                            {
                                DateTime pick = customUntil.SelectedDate ?? DateTime.Today;
                                if (pick.Date < DateTime.Today)
                                {
                                    settings.ProjectBook = rollback;
                                    pane.Status.Text = "自定截止日不能早于今天。";
                                    return;
                                }
                                Projects.SetDefaultProjectUntil(result.Id, LocalFiles.Day(pick.Date));
                            }
                        }
                    }
                }
                catch (Exception ex)
                {
                    settings.ProjectBook = rollback;
                    pane.Status.Text = ex.Message;
                    return;
                }

                if (!Save(store.Save))
                {
                    settings.ProjectBook = rollback;
                    pane.Status.Text = "保存失败，已还原，请重试。";
                    return;
                }
                RefreshAllProjectViews();
                pane.View.Close();
                if (onSaved != null) onSaved(result);
            }, true);
            pane.Button(pane.Actions, "取消", pane.View.Close, false);
            ShowTool(pane, false);
            if (pane.View.IsVisible) { nameBox.Focus(); nameBox.SelectAll(); }
        }

        // ============================================================
        // 3. 设为近期默认 · 期限选择弹窗
        // ============================================================
        internal void OpenDefaultProjectRuleDialog(ProjectItem project, Action onChanged = null)
        {
            if (project == null || Projects.IsFutureSchemaReadOnly) return;
            var pane = new ToolPane(window, "设置近期默认项目", 460, 415);
            EnableDialogEscapeClose(pane);
            pane.Body.Children.Add(ToolPane.Label(ProjectDecoratedName(project.Id, false), true));
            pane.Body.Children.Add(ToolPane.Label("设为近期默认后，空白新任务将自动带入此项目；到期按本机日期自动撤销，不影响正在进行的轮次或已手动确认的下一项预设。", false));

            string today = LocalFiles.Day(DateTime.Today);
            string plus7 = LocalFiles.Day(DateTime.Today.AddDays(6));
            var rManual = new RadioButton { Name = "DefaultModeManual", GroupName = "DefExpiry", Content = "直到手动停止", IsChecked = true, Margin = new Thickness(0, 6, 0, 5) };
            var rToday = new RadioButton { Name = "DefaultModeToday", GroupName = "DefExpiry", Content = "仅今天（" + today + "）", Margin = new Thickness(0, 3, 0, 5) };
            var rWeek = new RadioButton { Name = "DefaultMode7Days", GroupName = "DefExpiry", Content = "接下来 7 天（含今天，至 " + plus7 + "）", Margin = new Thickness(0, 3, 0, 5) };
            var rCustom = new RadioButton { Name = "DefaultModeCustom", GroupName = "DefExpiry", Content = "自定截止日（含当天）", Margin = new Thickness(0, 3, 0, 4) };
            pane.Body.Children.Add(rManual);
            pane.Body.Children.Add(rToday);
            pane.Body.Children.Add(rWeek);
            pane.Body.Children.Add(rCustom);

            var customRow = new StackPanel { Orientation = Orientation.Horizontal, Margin = new Thickness(20, 2, 0, 4), Visibility = Visibility.Collapsed };
            var customDate = ToolPane.Date(customRow, "截止日", DateTime.Today.AddDays(6));
            customDate.Name = "DefaultCustomDate";
            customDate.DisplayDateStart = DateTime.Today;
            pane.Body.Children.Add(customRow);

            RoutedEventHandler syncCustom = delegate
            {
                customRow.Visibility = rCustom.IsChecked == true ? Visibility.Visible : Visibility.Collapsed;
            };
            rManual.Checked += syncCustom;
            rToday.Checked += syncCustom;
            rWeek.Checked += syncCustom;
            rCustom.Checked += syncCustom;

            // 回显当前规则
            var cur = Projects.DefaultRule;
            if (cur != null && cur.Enabled && String.Equals(cur.ProjectId, project.Id, StringComparison.Ordinal))
            {
                if (String.IsNullOrEmpty(cur.UntilLocalDateInclusive)) rManual.IsChecked = true;
                else if (cur.UntilLocalDateInclusive == today) rToday.IsChecked = true;
                else if (cur.UntilLocalDateInclusive == plus7) rWeek.IsChecked = true;
                else
                {
                    DateTime parsed;
                    if (DateTime.TryParseExact(cur.UntilLocalDateInclusive, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out parsed))
                        customDate.SelectedDate = parsed;
                    rCustom.IsChecked = true;
                }
            }

            pane.Button(pane.Actions, "保存默认设置", delegate
            {
                ProjectBook rollback = Projects.CloneSnapshot();
                try
                {
                    if (rManual.IsChecked == true) Projects.SetDefaultProject(project.Id, null, today);
                    else if (rToday.IsChecked == true) Projects.SetDefaultProject(project.Id, 1, today);
                    else if (rWeek.IsChecked == true) Projects.SetDefaultProject(project.Id, 7, today);
                    else
                    {
                        DateTime pick = customDate.SelectedDate ?? DateTime.Today;
                        if (pick.Date < DateTime.Today) { pane.Status.Text = "截止日期不能早于今天。"; return; }
                        Projects.SetDefaultProjectUntil(project.Id, LocalFiles.Day(pick.Date));
                    }
                }
                catch (Exception ex)
                {
                    settings.ProjectBook = rollback;
                    pane.Status.Text = ex.Message;
                    return;
                }
                if (!Save(store.Save))
                {
                    settings.ProjectBook = rollback;
                    pane.Status.Text = "暂未保存，已还原，请重试。";
                    return;
                }
                RefreshAllProjectViews();
                pane.View.Close();
                if (onChanged != null) onChanged();
            }, true);

            if (cur != null && cur.Enabled && String.Equals(cur.ProjectId, project.Id, StringComparison.Ordinal))
            {
                pane.Button(pane.Actions, "取消默认", delegate
                {
                    ProjectBook rollback = Projects.CloneSnapshot();
                    Projects.ClearDefaultProject();
                    if (!Save(store.Save))
                    {
                        settings.ProjectBook = rollback;
                        pane.Status.Text = "取消默认保存失败，请重试。";
                        return;
                    }
                    RefreshAllProjectViews();
                    pane.View.Close();
                    if (onChanged != null) onChanged();
                }, false);
            }
            pane.Button(pane.Actions, "取消", pane.View.Close, false);
            ShowTool(pane, false);
        }

        // ============================================================
        // 4. 批量归类预览与原子提交 + 一步撤销 (`P04`, `V10`)
        // ============================================================
        internal void OpenBatchRetagPreviewDialog(IList<TaskEntry> selectedEntries, string preselectedTargetId = null, Action onApplied = null)
        {
            if (Projects.IsFutureSchemaReadOnly)
            {
                Feedback("项目数据处于高版本只读保护，无法批量归类。", true);
                return;
            }
            var validEntries = selectedEntries == null
                ? new List<TaskEntry>()
                : selectedEntries.Where(e => e != null && e.Mode != TimerMode.Alarm && Notes.Entries.Contains(e)).ToList();
            if (validEntries.Count == 0)
            {
                Feedback("请先勾选至少一轮工作记录。", false);
                return;
            }

            var pane = new ToolPane(window, "批量归类预览", 548, 560);
            EnableDialogEscapeClose(pane);
            pane.Body.Children.Add(ToolPane.Label("仅改动下方列出的实际轮次；提交前先确认范围与影响，保存失败自动回滚，提交后可一步撤销。", false));

            var targetRow = ToolPane.Row(pane.Body);
            var targetPicker = new ComboBox
            {
                Name = "BatchTargetProject",
                MinWidth = 220,
                Height = 31,
                Margin = new Thickness(0, 4, 8, 4),
                VerticalContentAlignment = VerticalAlignment.Center
            };
            targetPicker.SetResourceReference(FrameworkElement.StyleProperty, "WorkPicker");
            ApplyProjectComboTemplate(targetPicker, 220);
            AutomationProperties.SetName(targetPicker, "目标项目");
            targetRow.Children.Add(targetPicker);

            var targetOptions = new List<ProjectFilterOption>();
            ProjectBatchPreview currentPreview = null;

            var summaryCard = new Border
            {
                Background = UiTheme.Get("Soft"),
                BorderBrush = UiTheme.Get("Line"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(10),
                Padding = new Thickness(12, 9, 12, 9),
                Margin = new Thickness(0, 6, 0, 8)
            };
            var summaryStack = new StackPanel();
            var summaryMetrics = ToolPane.Label("", true);
            summaryMetrics.Name = "BatchPreviewMetrics";
            var summaryDetail = ToolPane.Label("", false);
            summaryDetail.Name = "BatchPreviewDetail";
            var assignedWarn = ToolPane.Label("", false);
            assignedWarn.Name = "BatchAlreadyAssignedWarn";
            assignedWarn.Foreground = UiTheme.Get("Alert");
            assignedWarn.Visibility = Visibility.Collapsed;
            summaryStack.Children.Add(summaryMetrics);
            summaryStack.Children.Add(summaryDetail);
            summaryStack.Children.Add(assignedWarn);
            summaryCard.Child = summaryStack;

            var roundsList = new StackPanel();
            Button confirmBtn = null;

            Action rebuildPreview = delegate
            {
                var chosen = targetPicker.SelectedItem as ProjectFilterOption;
                string targetId = chosen == null ? "" : (chosen.Key ?? "");
                try
                {
                    currentPreview = Projects.PreviewBatchAssign(
                        validEntries.Select(e => e.Id), null, targetId, settings.Work, Notes, TimeZoneInfo.Local);
                }
                catch (Exception ex)
                {
                    pane.Status.Text = ex.Message;
                    currentPreview = null;
                    if (confirmBtn != null) confirmBtn.IsEnabled = false;
                    return;
                }

                string targetName = String.IsNullOrEmpty(targetId) ? "未归类" : ProjectDisplayName(targetId, true);
                summaryMetrics.Text = "目标项目：" + targetName + "  ·  " + currentPreview.SessionCount + " 轮  ·  可定位有效工时 " +
                    JournalPages.Duration(currentPreview.LocatedWorkTicks, false);
                summaryDetail.Text = "受影响树木：" + currentPreview.AffectedTreeCount + " 棵（树种、日期与总工时不变）" +
                    (currentPreview.PartialInfoCount > 0 ? "  ·  " + currentPreview.PartialInfoCount + " 轮缺少精确时段/信息不完整（将仅更新记录归属，不虚构时段）" : "");
                if (currentPreview.ContainsAlreadyAssigned)
                {
                    assignedWarn.Visibility = Visibility.Visible;
                    assignedWarn.Text = "注意：所选记录中有 " + currentPreview.AlreadyAssignedCount + " 轮已归属其他项目，确认后将更改它们的项目归属。";
                }
                else assignedWarn.Visibility = Visibility.Collapsed;

                roundsList.Children.Clear();
                foreach (var entry in validEntries)
                {
                    string oldPid = Projects.ProjectIdForNote(entry.Id);
                    string oldLabel = ProjectDisplayName(oldPid, true);
                    string line = entry.Started.ToString("MM-dd HH:mm") + "  " + entry.Title + "  ·  " +
                        JournalPages.Duration(entry.WorkTicks, true) + "  (" + oldLabel + " → " + targetName + ")";
                    var rowText = new TextBlock
                    {
                        Text = line,
                        ToolTip = line,
                        FontSize = 12,
                        Foreground = UiTheme.Get("Text"),
                        TextTrimming = TextTrimming.CharacterEllipsis,
                        Margin = new Thickness(0, 2, 0, 2)
                    };
                    roundsList.Children.Add(rowText);
                }
                if (confirmBtn != null) confirmBtn.IsEnabled = currentPreview != null && currentPreview.SessionCount > 0;
            };

            Action<string> loadTargets = delegate(string selectId)
            {
                targetOptions.Clear();
                foreach (var p in Projects.ActiveProjects())
                    targetOptions.Add(new ProjectFilterOption { Key = p.Id, Label = ProjectDecoratedName(p.Id, false), Tooltip = p.Name });
                targetOptions.Add(new ProjectFilterOption { Key = "", Label = "清除项目归属（设为未归类）", Tooltip = "将所选轮次改为未归类" });
                targetPicker.ItemsSource = null;
                targetPicker.ItemsSource = targetOptions;
                int idx = 0;
                if (selectId != null)
                {
                    int found = targetOptions.FindIndex(o => String.Equals(o.Key ?? "", selectId, StringComparison.Ordinal));
                    if (found >= 0) idx = found;
                }
                targetPicker.SelectedIndex = targetOptions.Count > 0 ? idx : -1;
                rebuildPreview();
            };

            pane.Button(targetRow, "+ 新建项目", delegate
            {
                OpenCreateOrEditProjectDialog(null, created =>
                {
                    if (created != null) loadTargets(created.Id);
                });
            }, false);

            targetPicker.SelectionChanged += delegate { if (targetPicker.SelectedIndex >= 0) rebuildPreview(); };
            pane.Body.Children.Add(summaryCard);
            pane.Body.Children.Add(ToolPane.Label("本次影响的轮次明细（" + validEntries.Count + " 轮）", true));
            pane.Body.Children.Add(roundsList);

            confirmBtn = pane.Button(pane.Actions, "确认批量归类", delegate
            {
                if (currentPreview == null || currentPreview.SessionCount == 0) return;
                ProjectBatchUndo undo = Projects.ApplyBatchAssign(currentPreview, () => Save(store.Save));
                if (undo == null)
                {
                    pane.Status.Text = "保存失败，所有项目归属已原样回滚，请重试。";
                    return;
                }
                lastBatchUndo = undo;
                RefreshAllProjectViews();
                pane.View.Close();
                Feedback("已批量归类 " + currentPreview.SessionCount + " 轮记录（可一步撤销）。", false);
                if (onApplied != null) onApplied();
            }, true);
            pane.Button(pane.Actions, "取消", pane.View.Close, false);

            loadTargets(preselectedTargetId);
            ShowTool(pane, false);
        }

        internal void UndoLastBatchRetag()
        {
            if (lastBatchUndo == null || Projects.IsFutureSchemaReadOnly) return;
            int total = lastBatchUndo.Entries.Count;
            int reverted = Projects.UndoBatch(lastBatchUndo, () => Save(store.Save));
            if (reverted == 0)
            {
                Feedback("上次批量归类的记录已被后续编辑更新或暂未写入磁盘，未覆盖新修改。", true);
                lastBatchUndo = null;
                UpdateBatchRetagBar();
                return;
            }
            lastBatchUndo = null;
            RefreshAllProjectViews();
            int skipped = Math.Max(0, total - reverted);
            Feedback(skipped > 0
                ? "已撤销 " + reverted + " 轮批量归类；另有 " + skipped + " 轮因存在更新编辑已保留。"
                : "已撤销上次批量归类（" + reverted + " 轮）。", false);
        }

        // ============================================================
        // 5. 「结束并开始另一项」快速切换弹窗（不切分前轮、不强插休息）
        // ============================================================
        internal void OpenSwitchTaskDialog(Window finishPopup)
        {
            var pane = new ToolPane(window, "结束并开始另一项", 476, 440);
            EnableDialogEscapeClose(pane);
            if (finishPopup != null && finishPopup.IsVisible)
            {
                pane.View.Owner = finishPopup;
                pane.View.WindowStartupLocation = WindowStartupLocation.CenterOwner;
            }
            pane.Body.Children.Add(ToolPane.Label("上一轮记录将完整保留、不切分，也不会额外插入休息；现在直接开始一项新的专注。", false));

            var nameBox = pane.Field(pane.Body, "新任务名称（选填）", "", false);
            nameBox.Name = "SwitchTaskName";
            nameBox.MaxLength = TaskNotebook.NameLimit;

            string todayDay = LocalFiles.Day(DateTime.Today);
            var projectOptions = BuildDraftProjectChoiceOptions(ProjectChoice.Auto(), todayDay);
            ComboBox projectPicker = null;
            if (ProjectEntryVisible)
            {
                pane.Body.Children.Add(ToolPane.Label("所属项目", true));
                var projRow = ToolPane.Row(pane.Body);
                projectPicker = new ComboBox
                {
                    Name = "SwitchTaskProject",
                    ItemsSource = projectOptions,
                    SelectedIndex = 0,
                    MinWidth = 215,
                    Height = 30,
                    Margin = new Thickness(0, 2, 6, 4),
                    VerticalContentAlignment = VerticalAlignment.Center
                };
                projectPicker.SetResourceReference(FrameworkElement.StyleProperty, "WorkPicker");
                ApplyProjectComboTemplate(projectPicker, 210);
                AutomationProperties.SetName(projectPicker, "新任务所属项目");
                projRow.Children.Add(projectPicker);
                pane.Button(projRow, "+ 新建", delegate
                {
                    OpenCreateOrEditProjectDialog(null, created =>
                    {
                        if (created == null) return;
                        projectOptions = BuildDraftProjectChoiceOptions(ProjectChoice.ForProject(created.Id, true), LocalFiles.Day(DateTime.Today));
                        projectPicker.ItemsSource = projectOptions;
                        projectPicker.SelectedIndex = FindDraftProjectChoiceIndex(projectOptions, ProjectChoice.ForProject(created.Id, true));
                    });
                }, false);
            }

            pane.Body.Children.Add(ToolPane.Label("工作类型", true));
            int catIdx = work.Category == WorkStatistics.Untracked ? WorkStatistics.CategoryNames.Length : work.Category;
            var catPicker = ToolPane.Choices(pane.Body, "新任务工作类型", CategoriesWithUntracked, catIdx);
            catPicker.Name = "SwitchTaskCategory";

            var durBox = pane.Field(pane.Body, "计时时长（时:分:秒，留空沿用默认 " + DurationText(settings.DraftDurationMs) + "）", "", false);
            durBox.Name = "SwitchTaskDuration";
            durBox.MaxLength = 8;
            var presets = ToolPane.Row(pane.Body);
            foreach (int m in new[] { 5, 15, 25, 45 })
            {
                int mins = m;
                pane.Button(presets, mins + " 分钟", delegate { durBox.Text = "00:" + mins.ToString("00") + ":00"; }, false);
            }

            pane.Button(pane.Actions, "开始这一项", delegate
            {
                var draft = new NextWorkDraft
                {
                    Name = nameBox.Text ?? "",
                    Category = catPicker.SelectedIndex == WorkStatistics.CategoryNames.Length ? WorkStatistics.Untracked : catPicker.SelectedIndex,
                    Duration = String.IsNullOrWhiteSpace(durBox.Text) ? null : durBox.Text.Trim(),
                    Plan = "",
                    PlanEdited = true
                };
                if (projectPicker != null && projectPicker.SelectedItem is ProjectChoiceOption)
                    draft.ProjectChoice = ((ProjectChoiceOption)projectPicker.SelectedItem).Choice.Copy();
                else
                    draft.ProjectChoice = ProjectChoice.Auto();

                try { QueuedDuration(draft, settings.DraftDurationMs); }
                catch (ArgumentException ex) { pane.Status.Text = ex.Message; return; }

                pane.View.Close();
                StartFocusCountdown(draft);
            }, true);
            pane.Button(pane.Actions, "取消", pane.View.Close, false);
            ShowTool(pane, false);
            if (pane.View.IsVisible) nameBox.Focus();
        }

        // ============================================================
        // 6. 草稿冲突摘要弹窗（手动继续同一任务 / 覆盖已有预设前展示差异）
        // ============================================================
        internal void OpenDraftConflictDialog(
            string heading,
            string proposedName,
            string proposedProjectId,
            int proposedCategory,
            string proposedDuration,
            string proposedPlan,
            Action onReplace)
        {
            var pane = new ToolPane(window, "确认替换已有预设", 496, 440);
            EnableDialogEscapeClose(pane);
            pane.Body.Children.Add(ToolPane.Label(heading ?? "当前已有一份下一项工作预设，替换前请核对两者差异：", false));

            string todayDay = LocalFiles.Day(DateTime.Today);
            var cur = CopyRestDraft();
            string curCat = cur.Category == WorkStatistics.Untracked ? "不计工时" : WorkStatistics.CategoryNames[Math.Max(0, Math.Min(WorkStatistics.CategoryNames.Length - 1, cur.Category))];
            string curProj = ProjectChoiceSummaryText(cur.ProjectChoice ?? settings.DraftProjectChoice, todayDay);
            string curDur = String.IsNullOrWhiteSpace(cur.Duration) ? "默认 " + DurationText(settings.DraftDurationMs) : cur.Duration;

            string newCat = proposedCategory == WorkStatistics.Untracked ? "不计工时" : WorkStatistics.CategoryNames[Math.Max(0, Math.Min(WorkStatistics.CategoryNames.Length - 1, proposedCategory))];
            string newProj = String.IsNullOrEmpty(proposedProjectId) ? "未归类" : ProjectDecoratedName(proposedProjectId, true);
            string newDur = String.IsNullOrWhiteSpace(proposedDuration) ? "默认 " + DurationText(settings.DraftDurationMs) : proposedDuration;

            pane.Body.Children.Add(BuildConflictSummaryCard("当前已有预设", cur.Name, curProj, curCat, curDur, cur.Plan, false));
            pane.Body.Children.Add(BuildConflictSummaryCard("将替换为", proposedName, newProj, newCat, newDur, proposedPlan, true));

            pane.Button(pane.Actions, "用新内容替换", delegate
            {
                pane.View.Close();
                if (onReplace != null) onReplace();
            }, true);
            pane.Button(pane.Actions, "保留现有预设", pane.View.Close, false);
            ShowTool(pane, false);
        }

        internal Border BuildConflictSummaryCard(string caption, string taskName, string projectLabel, string categoryLabel, string durationLabel, string plan, bool accent)
        {
            var box = new StackPanel();
            box.Children.Add(ToolPane.Label(caption, true));
            string nameText = String.IsNullOrWhiteSpace(taskName) ? "（未填写任务名）" : taskName;
            box.Children.Add(ToolPane.Label("任务：" + nameText + "  ·  类型：" + categoryLabel + "  ·  时长：" + durationLabel, false));
            box.Children.Add(ToolPane.Label("项目：" + projectLabel, false));
            int planLines = String.IsNullOrWhiteSpace(plan) ? 0 : plan.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries).Length;
            if (planLines > 0)
                box.Children.Add(ToolPane.Label("计划：共 " + planLines + " 项", false));
            return new Border
            {
                Background = UiTheme.Get(accent ? "Selected" : "WarnSurface"),
                BorderBrush = UiTheme.Get("Line"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(10),
                Padding = new Thickness(11, 7, 11, 7),
                Margin = new Thickness(0, 4, 0, 5),
                Child = box
            };
        }

        // ============================================================
        // 7. 显式项目导出弹窗（CSV / Markdown，写清时区、范围、工时与未定位时间）
        // ============================================================
        internal void OpenProjectExportDialog(string initialProjectKey = null, string initialFromDay = null, string initialToDay = null)
        {
            var pane = new ToolPane(window, "导出项目统计", 520, 520);
            EnableDialogEscapeClose(pane);
            pane.Body.Children.Add(ToolPane.Label("仅导出此处显式选择的项目与日期范围，列明本机时区、有效工时、参与树数与未定位时间。不会写入云同步或 AI 报告。", false));

            var options = BuildProjectFilterOptions(false);
            pane.Body.Children.Add(ToolPane.Label("选择项目范围", true));
            var projPicker = new ComboBox
            {
                Name = "ExportProjectPicker",
                ItemsSource = options,
                MinWidth = 240,
                Height = 30,
                Margin = new Thickness(0, 3, 0, 8),
                VerticalContentAlignment = VerticalAlignment.Center
            };
            projPicker.SetResourceReference(FrameworkElement.StyleProperty, "WorkPicker");
            ApplyProjectComboTemplate(projPicker, 240);
            AutomationProperties.SetName(projPicker, "导出项目范围");
            int initIdx = 0;
            if (initialProjectKey != null)
            {
                int found = options.FindIndex(o => String.Equals(o.Key ?? "", initialProjectKey, StringComparison.Ordinal));
                if (found >= 0) initIdx = found;
            }
            else if (selectedProjectFilterKey != null)
            {
                int found = options.FindIndex(o => String.Equals(o.Key ?? "", selectedProjectFilterKey, StringComparison.Ordinal));
                if (found >= 0) initIdx = found;
            }
            projPicker.SelectedIndex = options.Count > 0 ? initIdx : -1;
            pane.Body.Children.Add(projPicker);

            pane.Body.Children.Add(ToolPane.Label("日期范围", true));
            var rangeRow = ToolPane.Row(pane.Body);
            bool hasCustomInit = !String.IsNullOrEmpty(initialFromDay) || !String.IsNullOrEmpty(initialToDay);
            var rangeMode = ToolPane.Choices(rangeRow, "导出日期范围", new[] { "全部日期", "本月", "最近 7 天", "自定义日期" }, hasCustomInit ? 3 : 0);
            rangeMode.Name = "ExportRangeMode";
            var customDates = new WrapPanel { Margin = new Thickness(0, 4, 0, 6), Visibility = hasCustomInit ? Visibility.Visible : Visibility.Collapsed };
            DateTime fromInit = DateTime.Today.AddDays(-6), toInit = DateTime.Today;
            if (!String.IsNullOrEmpty(initialFromDay))
                DateTime.TryParseExact(initialFromDay, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out fromInit);
            if (!String.IsNullOrEmpty(initialToDay))
                DateTime.TryParseExact(initialToDay, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out toInit);
            var fromPicker = ToolPane.Date(customDates, "从", fromInit);
            var toPicker = ToolPane.Date(customDates, "至", toInit);
            pane.Body.Children.Add(customDates);

            pane.Body.Children.Add(ToolPane.Label("导出格式", true));
            var formatPicker = ToolPane.Choices(pane.Body, "导出文件格式", new[] { "CSV 表格 (.csv)", "Markdown 报告 (.md)" }, 0);
            formatPicker.Name = "ExportFormatPicker";

            var previewBox = new Border
            {
                Background = UiTheme.Get("Soft"),
                BorderBrush = UiTheme.Get("Line"),
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(10),
                Padding = new Thickness(11, 8, 11, 8),
                Margin = new Thickness(0, 6, 0, 4)
            };
            var previewText = ToolPane.Label("", false);
            previewText.Name = "ExportProjectPreview";
            previewBox.Child = previewText;
            pane.Body.Children.Add(previewBox);

            Action resolveRange = null;
            string activeFrom = null, activeTo = null;
            resolveRange = delegate
            {
                DateTime today = DateTime.Today;
                int mode = rangeMode.SelectedIndex;
                customDates.Visibility = mode == 3 ? Visibility.Visible : Visibility.Collapsed;
                if (mode == 0) { activeFrom = null; activeTo = null; }
                else if (mode == 1)
                {
                    var mStart = new DateTime(today.Year, today.Month, 1);
                    activeFrom = LocalFiles.Day(mStart);
                    activeTo = LocalFiles.Day(mStart.AddMonths(1).AddDays(-1));
                }
                else if (mode == 2)
                {
                    activeFrom = LocalFiles.Day(today.AddDays(-6));
                    activeTo = LocalFiles.Day(today);
                }
                else
                {
                    DateTime f = fromPicker.SelectedDate ?? today;
                    DateTime t = toPicker.SelectedDate ?? today;
                    if (t < f) { var tmp = f; f = t; t = tmp; }
                    activeFrom = LocalFiles.Day(f);
                    activeTo = LocalFiles.Day(t);
                }

                var opt = projPicker.SelectedItem as ProjectFilterOption;
                string key = opt == null ? ProjectProjection.UncategorizedKey : (opt.Key ?? ProjectProjection.UncategorizedKey);
                var proj = GetProjectProjection();
                var summary = proj.Summarize(key, activeFrom, activeTo);
                var unknown = proj.Summarize(ProjectProjection.UnknownKey, activeFrom, activeTo);
                string tz = TimeZoneInfo.Local.DisplayName + " (" + TimeZoneInfo.Local.Id + ")";
                var lines = new List<string>
                {
                    "时区：" + tz,
                    "范围：" + (activeFrom ?? "全部") + " 至 " + (activeTo ?? "全部"),
                    "有效工时：" + JournalPages.Duration(summary.WorkTicks, false) + "  ·  活跃 " + summary.ActiveDays + " 天",
                    "参与树木：" + summary.ParticipatedTrees + " 棵（共同培育 " + summary.CoCultivatedTrees + " 棵；不可按树数反算工时）"
                };
                if (unknown.WorkTicks > 0 && key != ProjectProjection.UnknownKey)
                    lines.Add("同范围未定位/历史信息不足时间：" + JournalPages.Duration(unknown.WorkTicks, false));
                if (proj.HasBaselineMismatch)
                    lines.Add("历史基线说明：" + proj.BaselineDiagnostic);
                previewText.Text = String.Join(Environment.NewLine, lines);
            };

            projPicker.SelectionChanged += delegate { resolveRange(); };
            rangeMode.SelectionChanged += delegate { resolveRange(); };
            fromPicker.SelectedDateChanged += delegate { resolveRange(); };
            toPicker.SelectedDateChanged += delegate { resolveRange(); };
            resolveRange();

            pane.Button(pane.Actions, "导出文件…", delegate
            {
                resolveRange();
                var opt = projPicker.SelectedItem as ProjectFilterOption;
                string key = opt == null ? ProjectProjection.UncategorizedKey : (opt.Key ?? ProjectProjection.UncategorizedKey);
                bool isMd = formatPicker.SelectedIndex == 1;
                string safeName = SanitizeFileSegment(ProjectProjection.DisplayLabel(Projects, key));
                string rangeTag = activeFrom == null ? "全部" : (activeFrom + "至" + activeTo);
                string suggested = "森时项目-" + safeName + "-" + rangeTag + (isMd ? ".md" : ".csv");
                try
                {
                    string path = chooseExportPath(suggested);
                    if (String.IsNullOrEmpty(path)) { pane.Status.Text = "已取消导出。"; return; }
                    engine.RecordWorkThrough(DateTime.UtcNow);
                    var proj = GetProjectProjection();
                    string content = isMd
                        ? proj.ExportMarkdown(Projects, key, activeFrom, activeTo, TimeZoneInfo.Local)
                        : proj.ExportCsv(Projects, key, activeFrom, activeTo, TimeZoneInfo.Local);
                    LocalFiles.Atomic(path, new UTF8Encoding(true).GetBytes(content));
                    pane.Status.Text = "已导出至：" + path;
                    pane.Status.ToolTip = path;
                }
                catch (Exception ex)
                {
                    if (!ReviewLog.IsFileError(ex) && !(ex is ArgumentException)) throw;
                    pane.Status.Text = "导出失败：" + ex.Message;
                }
            }, true);
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);
            ShowTool(pane, false);
        }

        static string SanitizeFileSegment(string raw)
        {
            if (String.IsNullOrWhiteSpace(raw)) return "项目";
            var invalid = Path.GetInvalidFileNameChars();
            var sb = new StringBuilder();
            foreach (char ch in raw.Trim())
                sb.Append(Array.IndexOf(invalid, ch) >= 0 ? '_' : ch);
            string s = sb.ToString();
            return s.Length > 24 ? s.Substring(0, 24) : s;
        }

        // ============================================================
        // 8. 迁移包导出（显式包含项目开关）与导入预览（项目数量/冲突/丢失风险）
        // ============================================================
        internal void ExportFullBackupWithProjectOption()
        {
            if (journal != null) journal.CancelResetPrompt();
            var pane = new ToolPane(window, "导出完整迁移包", 498, 448);
            EnableDialogEscapeClose(pane);
            int projCount = Projects.AllProjects().Count;
            int msCount = homeMilestoneStore != null ? homeMilestoneStore.Count : 0;
            pane.Body.Children.Add(ToolPane.Label("迁移包（.zip）可用于换电脑、备份或导入 Mac/Web 离线分享版，不含云同步密码。", false));
            pane.Body.Children.Add(ToolPane.Label("本机当前记录：累计 " + work.TreeCount + " 棵树 · " + Notes.Entries.Count + " 条任务记录 · " + projCount + " 个项目 · " + msCount + " 个进度节点。", true));

            var includeProjects = ToolPane.Check(pane.Body, "包含项目资料（项目名称、颜色、符号与轮次归属）", false);
            includeProjects.Name = "BackupExportIncludeProjects";
            var includeHome = ToolPane.Check(pane.Body, "包含林地存档（书房与木签、伙伴笔记、书院卡片和复习进度、漫游图鉴）", false);
            includeHome.Name = "BackupExportIncludeHome";
            pane.Body.Children.Add(ToolPane.Label("隐私保护：两项默认均不勾选。未勾选时迁移包不含任何项目名称、木屋布置或进度节点；显式勾选后可在新设备或离线分享版中无损恢复。", false));

            pane.Button(pane.Actions, "选择保存位置…", delegate
            {
                try
                {
                    var picker = new Microsoft.Win32.SaveFileDialog
                    {
                        Title = "导出森时完整迁移包",
                        Filter = "森时迁移包 (*.zip)|*.zip",
                        DefaultExt = ".zip",
                        AddExtension = true,
                        OverwritePrompt = true,
                        FileName = "森时-完整迁移包-" + DateTime.Now.ToString("yyyyMMdd-HHmmss", CultureInfo.InvariantCulture) + ".zip",
                        InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)
                    };
                    if (picker.ShowDialog(pane.View) != true || String.IsNullOrWhiteSpace(picker.FileName))
                    {
                        pane.Status.Text = "已取消导出迁移包。";
                        return;
                    }
                    CaptureState(DateTime.UtcNow);
                    bool optInProj = includeProjects.IsChecked == true;
                    bool optInHome = includeHome.IsChecked == true;
                    var preview = DataTransfer.ExportPackage(picker.FileName, settings, diary, diaryBroken, DiaryPath, optInProj, store.DirectoryPath, optInHome);
                    pane.View.Close();
                    if (journal != null)
                        journal.ReportReview("已导出迁移包（" + preview.SummaryText() + (optInProj ? " · 含项目资料" : " · 不含项目资料") + (preview.IncludesLocalExtensions ? " · 含林地存档" : optInHome ? " · 暂无林地存档" : "") + "）" + Environment.NewLine + picker.FileName, false);
                }
                catch (Exception ex)
                {
                    if (!ReviewLog.IsFileError(ex) && !(ex is ArgumentException) && !(ex is InvalidDataException)) throw;
                    pane.Status.Text = "导出迁移包未完成：" + ex.Message;
                }
            }, true);
            pane.Button(pane.Actions, "取消", pane.View.Close, false);
            ShowTool(pane, false);
        }

        internal void ImportFullBackupWithProjectPreview()
        {
            if (journal != null) journal.CancelResetPrompt();
            if (engine.IsActive)
            {
                if (journal != null) journal.ReportReview("当前有正在运行的计时，请先暂停或结束计时后再导入数据。", true);
                return;
            }
            try
            {
                var picker = new Microsoft.Win32.OpenFileDialog
                {
                    Title = "选择森时迁移包（.zip）或 state.json",
                    Filter = "森时迁移包或状态文件 (*.zip;state.json)|*.zip;state.json|所有 JSON 文件 (*.json)|*.json",
                    CheckFileExists = true,
                    InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)
                };
                if (picker.ShowDialog(window) != true || String.IsNullOrWhiteSpace(picker.FileName))
                {
                    if (journal != null) journal.ReportReview("已取消导入。", false);
                    return;
                }
                var preview = DataTransfer.InspectPackage(picker.FileName);
                var pane = new ToolPane(window, "导入数据预览", 520, 460);
                EnableDialogEscapeClose(pane);
                pane.Body.Children.Add(ToolPane.Label("即将导入以下森时数据：", true));
                pane.Body.Children.Add(ToolPane.Label(preview.SummaryText(), false));

                string projInfo = preview.IncludesProjects
                    ? "包含项目资料：" + preview.Projects + " 个项目，" + preview.ProjectAssignments + " 条轮次/任务归属。"
                    : "该备份不含项目资料。";
                pane.Body.Children.Add(ToolPane.Label(projInfo, true));
                if (preview.IncludesLocalExtensions)
                    pane.Body.Children.Add(ToolPane.Label("将替换本机林地存档，包含 " + preview.Milestones + " 个木签、" + preview.ReadingCustomCards + " 张自定义卡片、" + preview.ReadingReviews + " 条复习记录、" + preview.LeisureFieldGuide + " 条图鉴记录。", true));
                if (!String.IsNullOrWhiteSpace(preview.HomeImportWarning))
                {
                    var homeWarnBox = new Border
                    {
                        Background = UiTheme.Get("WarnSurface"),
                        BorderBrush = UiTheme.Get("Line"),
                        BorderThickness = new Thickness(1),
                        CornerRadius = new CornerRadius(10),
                        Padding = new Thickness(10, 7, 10, 7),
                        Margin = new Thickness(0, 4, 0, 6)
                    };
                    homeWarnBox.Child = ToolPane.Label(preview.HomeImportWarning, false);
                    pane.Body.Children.Add(homeWarnBox);
                }

                int localProjects = Projects.AllProjects().Count;
                bool riskOfProjectLoss = !preview.IncludesProjects && localProjects > 0;
                if (!String.IsNullOrWhiteSpace(preview.ProjectLossWarning) || riskOfProjectLoss)
                {
                    var warnBox = new Border
                    {
                        Background = UiTheme.Get("WarnSurface"),
                        BorderBrush = UiTheme.Get("Line"),
                        BorderThickness = new Thickness(1),
                        CornerRadius = new CornerRadius(10),
                        Padding = new Thickness(10, 7, 10, 7),
                        Margin = new Thickness(0, 6, 0, 6)
                    };
                    string riskMsg = !String.IsNullOrWhiteSpace(preview.ProjectLossWarning)
                        ? preview.ProjectLossWarning
                        : "风险提示：本机现有 " + localProjects + " 个项目，而该备份不含项目资料。确认导入后本机状态将被备份替换，导入前会自动在 import-backups 目录保留完整副本。";
                    warnBox.Child = ToolPane.Label(riskMsg, false);
                    pane.Body.Children.Add(warnBox);
                }

                pane.Body.Children.Add(ToolPane.Label(
                    "• 导入前会自动将本机现有数据完整备份到 import-backups 目录。\n" +
                    "• 为避免误覆盖云端，导入后自动坚果云同步保持关闭。\n" +
                    "• 确认后森时将自动重启以载入新数据。", false));

                pane.Button(pane.Actions, "确认导入并重启", delegate
                {
                    try { ApplyConfirmedImport(preview); }
                    catch (Exception ex)
                    {
                        if (!ReviewLog.IsFileError(ex) && !(ex is ArgumentException) && !(ex is InvalidDataException)) throw;
                        pane.Status.Text = "导入未完成。" + ex.Message;
                    }
                }, true);
                pane.Button(pane.Actions, "取消", delegate
                {
                    pane.View.Close();
                    if (journal != null) journal.ReportReview("已取消导入。", false);
                }, false);
                ShowTool(pane, false);
            }
            catch (Exception ex)
            {
                if (!ReviewLog.IsFileError(ex) && !(ex is ArgumentException) && !(ex is InvalidDataException)) throw;
                if (journal != null) journal.ReportReview("未能导入该备份文件：" + ex.Message, true);
            }
        }

        // ============================================================
        // 9. 同类别跨项目重叠核对弹窗 (`V04` 项目专用覆盖，不改原工时与树种)
        // ============================================================
        internal void OpenProjectConflictsDialog()
        {
            var proj = GetProjectProjection();
            var pane = new ToolPane(window, "核对跨项目工时重叠", 530, 480);
            EnableDialogEscapeClose(pane);
            var list = new StackPanel();
            pane.Body.Children.Add(ToolPane.Label("以下时段存在同一工作类型下两个不同项目的重叠记录。选择重叠段归属的项目后，原有效总工时、树种与种树日期保持不变。", false));
            pane.Body.Children.Add(list);

            Action draw = null;
            draw = delegate
            {
                list.Children.Clear();
                var fresh = GetProjectProjection();
                if (fresh.ProjectConflicts.Count == 0)
                {
                    list.Children.Add(ToolPane.Label("当前没有待核对的跨项目重叠。", true));
                    return;
                }
                foreach (var conflict in fresh.ProjectConflicts)
                {
                    var c = conflict;
                    DateTimeOffset a = work.LocalMoment(new DateTime(c.OverlapStartTicks, DateTimeKind.Utc));
                    DateTimeOffset b = work.LocalMoment(new DateTime(c.OverlapEndTicks, DateTimeKind.Utc));
                    string range = a.ToString("yyyy-MM-dd HH:mm") + " – " + b.ToString("HH:mm") +
                        "（重叠 " + JournalPages.Duration(c.OverlapEndTicks - c.OverlapStartTicks, false) + "）";
                    string p1 = ProjectDecoratedName(c.FirstProjectId, true);
                    string p2 = ProjectDecoratedName(c.SecondProjectId, true);

                    var card = new Border
                    {
                        Background = UiTheme.Get("Soft"),
                        BorderBrush = UiTheme.Get("Line"),
                        BorderThickness = new Thickness(1),
                        CornerRadius = new CornerRadius(10),
                        Padding = new Thickness(11, 8, 11, 8),
                        Margin = new Thickness(0, 4, 0, 6)
                    };
                    var stack = new StackPanel();
                    stack.Children.Add(ToolPane.Label(range, true));
                    stack.Children.Add(ToolPane.Label("默认暂列：" + p1 + "  |  并发项目：" + p2, false));
                    var btns = ToolPane.Row(stack);
                    pane.Button(btns, "归入 " + ProjectDisplayName(c.FirstProjectId, false), delegate
                    {
                        Projects.SetProjectOverlapChoice(c.Key, c.First.Id);
                        if (Save(store.Save)) { RefreshAllProjectViews(); pane.Status.Text = "已确认归属。"; draw(); }
                    }, false);
                    pane.Button(btns, "归入 " + ProjectDisplayName(c.SecondProjectId, false), delegate
                    {
                        Projects.SetProjectOverlapChoice(c.Key, c.Second.Id);
                        if (Save(store.Save)) { RefreshAllProjectViews(); pane.Status.Text = "已确认归属。"; draw(); }
                    }, false);
                    card.Child = stack;
                    list.Children.Add(card);
                }
            };
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);
            draw();
            ShowTool(pane, false);
        }
    }
}
