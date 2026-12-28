// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    // 一棵树可跨多轮累积。沿结算后的工作区间倒推 25 分钟，按稳定轮次分组。
    // 旧版只有日期或没有可靠来源的时段不能凭相邻时间猜测归属。
    internal sealed class TreeLabelRound
    {
        internal TaskEntry Note;
        internal string SessionId, ProjectId, Day, Title, Signature, Locked;
        internal int Index, Category, ProjectRevision, TreesFinished, TreesShared;
        internal long Contributed, Duration, Start;
        internal bool Finishes;
        WorkSpan[] spans;

        static string Session(ProjectBook book, WorkSpan span)
        {
            string sid;
            if (book.SpanToSession.TryGetValue(span.Id, out sid) && !String.IsNullOrEmpty(sid)) return sid;
            return book.SessionIdForNote(span.TaskId);
        }

        internal static List<TreeLabelRound> Read(SavedState state, int index, string day, string heldSession)
        {
            var result = new List<TreeLabelRound>();
            var records = state.Work;
            var book = state.ProjectBook;
            if (book == null || records == null || records.Timeline == null || index < 0 ||
                index >= records.Trees.Count || !LocalFiles.IsDay(day)) return result;
            var tree = records.Trees[index];
            if (tree == null || tree.Day != day || tree.PlantedUtc <= 0) return result;
            var timeline = records.Timeline;
            var detailed = timeline.ResolveIntervalsDetailed(timeline.Spans.Values, new Dictionary<string, WorkOverlap>());
            var bySession = new Dictionary<string, TreeLabelRound>(StringComparer.Ordinal);
            var overlaps = new HashSet<string>(StringComparer.Ordinal);
            foreach (var item in detailed)
                if (item.ConcurrentWorkSpans != null)
                    foreach (var span in item.ConcurrentWorkSpans) overlaps.Add(span.Id);

            long need = WorkStatistics.TreeTicks;
            for (int i = detailed.Count - 1; i >= 0 && need > 0; i--)
            {
                var item = detailed[i];
                if (item.Span.Category < 0 || item.Start >= tree.PlantedUtc) continue;
                bool closes = need == WorkStatistics.TreeTicks;
                if (closes && (item.End < tree.PlantedUtc || tree.TaskId != item.Span.TaskId)) return new List<TreeLabelRound>();
                long used = Math.Min(need, Math.Min(item.End, tree.PlantedUtc) - item.Start);
                need -= used;
                string sid = Session(book, item.Span);
                if (String.IsNullOrEmpty(sid)) continue;
                TreeLabelRound row;
                if (!bySession.TryGetValue(sid, out row))
                {
                    row = new TreeLabelRound {
                        Day = day, Index = index, Finishes = closes, SessionId = sid,
                        ProjectId = book.ProjectIdForSession(sid), ProjectRevision = book.Revision,
                        Category = item.Span.Category
                    };
                    bySession.Add(sid, row);
                    result.Add(row);
                }
                row.Contributed += used;
            }
            if (result.Count == 0) return result;
            var projection = ProjectProjection.Compute(records, book, TimeZoneInfo.Local);
            foreach (var row in result)
            {
                var related = timeline.Spans.Values.Where(s => s.Category >= 0 && Session(book, s) == row.SessionId)
                    .OrderBy(s => s.Start).ThenBy(s => s.Id, StringComparer.Ordinal).ToArray();
                var ids = new HashSet<string>(related.Select(s => s.Id), StringComparer.Ordinal);
                row.spans = related;
                row.Start = related[0].Start;
                row.Duration = related.Sum(s => s.End - s.Start);
                var taskIds = related.Select(s => s.TaskId ?? "").Distinct().ToArray();
                string taskId = taskIds[0];
                row.Note = String.IsNullOrEmpty(taskId) ? null : state.Notebook.Entries.FirstOrDefault(e => e.Id == taskId);
                row.Title = row.Note == null ? "未关联工作记录" : row.Note.Title;
                row.TreesShared = projection.Trees.Count(t => t.ContributingSpanIds.Any(ids.Contains));
                row.TreesFinished = records.Trees.Count(t => related.Any(s => t.PlantedUtc > s.Start && t.PlantedUtc <= s.End));
                if (heldSession == row.SessionId || row.Note != null && row.Note.Outcome == NoteOutcome.Active)
                    row.Locked = "这轮工作还在暂停中，请在本轮结束后调整。";
                else if (related.Any(s => s.Day != day || s.EndDay != day))
                    row.Locked = "这轮含其他日期的工时，请在主窗口核对跨日记录。";
                else if (related.Any(s => overlaps.Contains(s.Id)))
                    row.Locked = "这轮有重叠工时，请先在主窗口核对。";
                else if (taskIds.Length != 1 || related.Any(s => s.Category != row.Category) ||
                    row.Note != null && (row.Note.Mode == TimerMode.Alarm || row.Note.EffectiveCategory != row.Category ||
                        book.SessionIdForNote(taskId) != row.SessionId) ||
                    !String.IsNullOrEmpty(taskId) && (timeline.Spans.Values.Any(s => s.TaskId == taskId && !ids.Contains(s.Id)) ||
                        timeline.Legacy.Values.Any(d => d.Tasks != null && d.Tasks.ContainsKey(taskId))))
                    row.Locked = "记录和计时来源不一致，请先在工作记录中核对。";
                row.Signature = LocalFiles.Hash(new System.Web.Script.Serialization.JavaScriptSerializer().Serialize(new {
                    boundary = tree.PlantedUtc, row.Category, row.Contributed, row.TreesFinished, row.TreesShared,
                    row.Finishes, row.ProjectRevision, row.ProjectId, row.Title, taskId,
                    rows = related.Select(s => new { s.Id, s.Start, s.End, s.Species }).ToArray()
                }));
            }
            return result;
        }

        internal bool Current(SavedState state, string today, string heldSession)
        {
            if (Day != today || Locked != null) return false;
            var now = Read(state, Index, today, heldSession).FirstOrDefault(r => r.SessionId == SessionId);
            return now != null && now.Locked == null && now.Signature == Signature && now.Note == Note && now.spans.SequenceEqual(spans);
        }

        // 按工作记录的同一分类和项目保存路径提交。所有字段仅落盘一次，写入失败一并撤回。
        internal bool Commit(SavedState state, WorkStatistics stats, string today, string heldSession, int category,
            string project, string name, Func<bool> save)
        {
            var book = state.ProjectBook;
            if (!Current(state, today, heldSession) || category < 0 || category >= WorkStatistics.CategoryNames.Length ||
                project == null || name == null || name.Length > TaskNotebook.NameLimit || save == null) return false;
            bool projectChange = project != ProjectId, typeChange = category != Category;
            if (!projectChange && !typeChange && (Note == null || name == Title)) return false;
            if (projectChange && (book.IsFutureSchemaReadOnly || book.Flags.HideProjectEntry ||
                project.Length > 0 && (book.Find(project) == null || book.Find(project).Archived))) return false;
            ProjectBatchPreview preview = projectChange
                ? book.PreviewBatchAssign(null, new[] { SessionId }, project, state.Work, state.Notebook, TimeZoneInfo.Local) : null;
            if (projectChange && (preview.SessionCount != 1 || preview.LocatedWorkTicks != Duration)) return false;

            var oldSpecies = spans.Select(s => s.Species).ToArray();
            var oldName = Note == null ? null : Note.TaskName;
            bool oldExplicit = Note != null && Note.ExplicitName;
            int? oldCategory = Note == null ? null : Note.ReviewCategory;
            int oldCount = stats.TreeCount;
            long oldTicks = stats.TotalTicks;
            bool committed = false;
            try
            {
                if (Note != null && name != Title) Note.EditName(name);
                if (typeChange)
                {
                    if (Note != null)
                    {
                        Note.ReviewCategory = category;
                        stats.ReclassifyTask(Note.Id, category);
                    }
                    else
                    {
                        foreach (var span in spans) { span.Category = category; span.Species = stats.SpeciesFor(category); }
                        stats.RebuildTimeline();
                    }
                }
                if (stats.TotalTicks != oldTicks || stats.TreeCount != oldCount) return false;
                Func<bool> persist = delegate { try { return save(); } catch (Exception) { return false; } };
                committed = projectChange ? book.ApplyBatchAssign(preview, persist) != null : persist();
                return committed;
            }
            finally
            {
                if (!committed)
                {
                    if (Note != null)
                    {
                        Note.ReviewCategory = oldCategory;
                        Note.TaskName = oldName;
                        Note.ExplicitName = oldExplicit;
                        Note.Changed("Title");
                    }
                    if (typeChange)
                    {
                        for (int i = 0; i < spans.Length; i++) { spans[i].Category = Category; spans[i].Species = oldSpecies[i]; }
                        stats.RebuildTimeline();
                    }
                }
            }
        }
    }

    public sealed partial class DesktopController
    {
        ToolPane treeLabelPane;
        void OpenDesktopTreeLabels(DateTime date, string projectFilter, int requested)
        {
            if (disposed || exiting || date.Date > DateTime.Today) return;
            if (treeLabelPane != null) { if (treeLabelPane.View.IsVisible) treeLabelPane.View.Activate(); return; }
            string day = LocalFiles.Day(date);
            if (requested >= 0)
            {
                if (requested < work.TreeCount && work.TreeAt(requested).Day == day)
                    ShowTreeLabelEditor(null, requested, day, null);
                return;
            }
            var pane = treeLabelPane = new ToolPane(window, (date.Date == DateTime.Today ? "今日树牌" : day + "  ·  树牌"), 460, 445);
            pane.View.Name = "TreeLabelList";
            EnableDialogEscapeClose(pane);
            if (window.IsVisible) { pane.View.Owner = window; pane.View.WindowStartupLocation = WindowStartupLocation.CenterOwner; }
            pane.View.Closed += delegate { if (treeLabelPane == pane) treeLabelPane = null; };
            var visible = projectFilter == null ? null :
                new HashSet<int>(GetProjectProjection().Trees.Where(t => t.Day == day &&
                    t.Shares.Any(x => x.Ticks > 0 && x.ProjectKey == projectFilter)).Select(t => t.TreeIndex));
            pane.Body.Children.Add(ToolPane.Label(visible == null ?
                "选择一棵树，核对参与培育的工作并调整标签。" : "当前项目 · " + ProjectProjection.DisplayLabel(Projects, projectFilter), false));
            int count = 0;
            for (int i = work.TreeCount - 1; i >= 0; --i)
            {
                int index = i;
                var tree = work.TreeAt(index);
                if (tree.Day != day || visible != null && !visible.Contains(index)) continue;
                count++;
                var note = Notes.Enabled ? WalkCatalogue.Linked(tree, Notes) : null;
                bool precise = tree.PlantedUtc > 0 && tree.PlantedUtc <= DateTime.MaxValue.Ticks;
                string time = precise ? work.LocalMoment(new DateTime(tree.PlantedUtc, DateTimeKind.Utc)).ToString("HH:mm", CultureInfo.InvariantCulture) : "旧记录";
                string line = time + "    " + WorkStatistics.SpeciesNames[tree.Species] + "  ·  " +
                    WorkStatistics.CategoryNames[tree.Category] + "    #" + (index + 1);
                var pick = pane.Button(pane.Body, line, delegate {
                    if (index >= work.TreeCount || work.TreeAt(index) != tree)
                    {
                        pane.Status.Text = "林地已更新，请关闭后重新选择。";
                        return;
                    }
                    pane.View.Close();
                    ShowTreeLabelEditor(null, index, day, null);
                }, false);
                pick.Name = "TreePick" + index;
                pick.IsEnabled = precise;
                pick.HorizontalAlignment = HorizontalAlignment.Stretch;
                pick.HorizontalContentAlignment = HorizontalAlignment.Left;
                pick.FontSize = 13;
                pick.Height = 60;
                var item = new StackPanel { Orientation = Orientation.Horizontal, Width = 325 };
                item.Children.Add(new Image { Source = journal.TreeIcon(tree.Species), Width = 30, Height = 38,
                    Margin = new Thickness(0, 0, 16, 0) });
                var words = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
                string title = note != null ? note.Title : precise ? "工作树" : "历史树牌";
                words.Children.Add(new TextBlock { Text = ShortProjectName(title, 20), FontSize = 13,
                    FontWeight = FontWeights.SemiBold, TextTrimming = TextTrimming.CharacterEllipsis, Width = 270 });
                words.Children.Add(new TextBlock { Text = line, FontSize = 11.5, Foreground = UiTheme.Get("Muted"),
                    Margin = new Thickness(0, 4, 0, 0) });
                item.Children.Add(words);
                pick.Content = item;
                pick.ToolTip = title;
                System.Windows.Automation.AutomationProperties.SetName(pick, title + "，" + line);
            }
            pane.Status.Text = "共 " + count + " 棵　·　无准确时间的旧树仅供查看。";
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);
            ShowTool(pane, false);
        }

        bool CanEditWalkTree(WalkSession session, int generation, int revision, int projectRev, int restId)
        {
            return !disposed && !exiting && walk == session && session.Ready && !session.Failed && session.InBreak &&
                engine.IsBreak && engine.IsActive && engine.Remaining(DateTime.UtcNow) > 0 && coachHost.RestSession == restId &&
                session.AtlasSent && generation == session.Generation && revision == session.Revision &&
                projectRev == Projects.Revision && session.Grove != null && !session.Grove.SampleMode &&
                session.Catalogue != null && session.Catalogue.StructureCurrent(settings);
        }

        void HandleTreeEdit(WalkSession session, string message)
        {
            int generation, revision, projectRev, index, restId = coachHost.RestSession;
            var args = message.Split('|');
            if (args.Length != 5 || !WalkNumber(args[1], Int32.MaxValue, out generation) ||
                !WalkNumber(args[2], Int32.MaxValue, out revision) || !WalkNumber(args[3], Int32.MaxValue, out projectRev) ||
                !WalkNumber(args[4], work.TreeCount - 1, out index)) return;
            string today = LocalFiles.Day(DateTime.Today);
            if (!CanEditWalkTree(session, generation, revision, projectRev, restId) || settings.Work.Trees[index].Day != today)
            {
                PostWalk(session, new {kind = "message", text = "只能在休息时调整今日的树，请重新打开树牌。"});
                return;
            }
            ShowTreeLabelEditor(session, index, today, () => CanEditWalkTree(session, generation, revision, projectRev, restId)
                && LocalFiles.Day(DateTime.Today) == today);
        }

        void ShowTreeLabelEditor(WalkSession session, int index, string day, Func<bool> walkAllowed)
        {
            if (treeLabelPane != null) { if (treeLabelPane.View.IsVisible) treeLabelPane.View.Activate(); return; }
            var rounds = TreeLabelRound.Read(settings, index, day, engine.SuspendedWorkSessionId);
            foreach (var item in rounds)
                if (engine.IsActive && engine.WorkSessionId == item.SessionId) item.Locked = "本轮尚未结束，请在结束后调整。";
            var owner = session == null ? window : session.View;
            var pane = treeLabelPane = new ToolPane(owner, (day == LocalFiles.Day(DateTime.Today) ?
                "调整今日树牌" : day + "  ·  调整树牌") + "　#" + (index + 1), 500, 428);
            EnableDialogEscapeClose(pane);
            var view = pane.View;
            view.Name = "TreeLabelEditor";
            if (owner.IsVisible)
            {
                view.Owner = owner;
                view.WindowStartupLocation = WindowStartupLocation.CenterOwner;
            }
            // 保留计时器与到期弹窗的独立消息处理，不在 WebView 回调中嵌套 ShowDialog。
            EventHandler ownerClosed = delegate { if (treeLabelPane == pane) view.Close(); };
            owner.Closed += ownerClosed;
            view.Closed += delegate {
                owner.Closed -= ownerClosed;
                if (treeLabelPane == pane) treeLabelPane = null;
                if (session != null && walk == session) session.View.IsEnabled = true;
            };
            if (rounds.Count == 0)
            {
                pane.Body.Children.Add(ToolPane.Label("缺少可核对的工作时段，这棵树仅供查看。", true));
                pane.Button(pane.Actions, "关闭", view.Close, false);
                ShowTool(pane, false);
                return;
            }
            pane.Body.Children.Add(ToolPane.Label(rounds.Count > 1
                ? "这棵树由 " + rounds.Count + " 轮工作共同种下。请选择一轮更正，树种取决于最后成树的那轮。"
                : "标签同步到这轮工作记录和主界面。其他轮次、专注时长及树木总数保持不变。", false));
            if (rounds.Sum(r => r.Contributed) < WorkStatistics.TreeTicks)
                pane.Body.Children.Add(ToolPane.Label("其余工时缺少可确认来源，仅可调整下列轮次。", false));
            var select = ToolPane.Choices(pane.Body, "关联工作", rounds.Select(r =>
                new DateTime(r.Start, DateTimeKind.Utc).ToLocalTime().ToString("HH:mm",CultureInfo.InvariantCulture) +
                "　" + ShortProjectName(r.Title, 16) + "　·　" + JournalPages.Duration(r.Contributed, true) +
                (r.Finishes ? "　成树" : "")).ToArray(), Math.Max(0, rounds.FindIndex(x => x.Locked == null)));
            select.Name = "TreeRound";
            select.HorizontalAlignment = HorizontalAlignment.Stretch;
            var name = pane.Field(pane.Body, "任务名称", "", false);
            name.Name = "TreeTaskName";
            name.MaxLength = TaskNotebook.NameLimit;
            var bar = ToolPane.Row(pane.Body);
            var left = new StackPanel(); var right = new StackPanel();
            bar.Children.Add(left); bar.Children.Add(right);
            left.Children.Add(ToolPane.Label("工作类型", true));
            right.Children.Add(ToolPane.Label("所属项目", true));
            var categories = ToolPane.Choices(left, "工作类型", WorkStatistics.CategoryNames, 0);
            categories.Name = "TreeWorkCategory"; categories.Width = 140;
            var project = ToolPane.Choices(right, "所属项目", new string[0], -1);
            project.Name = "TreeProject"; project.Width = 246;
            right.Visibility = ProjectEntryVisible && !Projects.IsFutureSchemaReadOnly ? Visibility.Visible : Visibility.Collapsed;
            var impact = ToolPane.Label("", false);
            pane.Body.Children.Add(impact);
            bool binding = false;
            var choices = new List<ProjectFilterOption>();
            Action submit = null;
            var ok = pane.Button(pane.Actions, "确认并同步", delegate { submit(); }, true);
            ok.Name = "TreeConfirm";
            pane.Button(pane.Actions, "取消", view.Close, false);

            Action update = delegate {
                if (binding || select.SelectedIndex < 0 || project.SelectedIndex < 0 || categories.SelectedIndex < 0) return;
                var item = rounds[select.SelectedIndex];
                bool type = categories.SelectedIndex != item.Category, projectChanged = choices[project.SelectedIndex].Key != item.ProjectId;
                bool changed = type || projectChanged || item.Note != null && name.Text != item.Title;
                ok.IsEnabled = changed && item.Locked == null;
                impact.Text = "本轮共 " + JournalPages.Duration(item.Duration, false) + "，参与 " + item.TreesShared + " 棵树。";
                if (type && item.TreesFinished > 0) impact.Text += " 本轮种成的 " + item.TreesFinished + " 棵树将改为" +
                    WorkStatistics.SpeciesNames[work.SpeciesFor(categories.SelectedIndex)] + "。";
                if (type && !item.Finishes) impact.Text += " 当前树种保持不变。";
                if (projectChanged) impact.Text += " 本轮的项目归属将同步到所有参与的树。";
                pane.Status.Text = item.Locked ?? (changed ? "仅同步所选轮次。切换轮次会放弃未保存的修改。" :
                    session != null ? "选好标签后确认，休息计时继续。" : "选好标签后确认，当前计时不会改变。");
            };
            Action bind = delegate {
                binding = true;
                var item = rounds[select.SelectedIndex];
                categories.SelectedIndex = item.Category;
                name.Text = item.Title;
                choices = BuildEntryProjectOptions(item.ProjectId);
                project.ItemsSource = choices.Select(x=>x.Label).ToArray();
                project.SelectedIndex = choices.FindIndex(x=>x.Key == item.ProjectId);
                categories.IsEnabled = project.IsEnabled = item.Locked == null;
                name.IsEnabled = item.Note != null && item.Locked == null;
                binding = false;
                update();
            };
            select.SelectionChanged += delegate { if (select.SelectedIndex >= 0) bind(); };
            name.TextChanged += delegate { update(); };
            categories.SelectionChanged += delegate { update(); };
            project.SelectionChanged += delegate { update(); };
            bind();
            submit = delegate {
                if (binding || !ok.IsEnabled || treeLabelPane != pane || select.SelectedIndex < 0 ||
                    categories.SelectedIndex < 0 || project.SelectedIndex < 0) return;
                var item = rounds[select.SelectedIndex];
                if (disposed || exiting || walkAllowed != null && !walkAllowed() ||
                    engine.IsActive && engine.WorkSessionId == item.SessionId)
                {
                    ok.IsEnabled = false;
                    pane.Status.Text = "休息已结束或关联记录已更新，请关闭后重新选择。";
                    return;
                }
                bool saved;
                try
                {
                    saved = item.Commit(settings, work, day, engine.SuspendedWorkSessionId, categories.SelectedIndex,
                        choices[project.SelectedIndex].Key, name.Text, delegate {
                            reviewLog.CategoriesChanged();
                            return Save(store.Save);
                        });
                }
                catch (Exception) { saved = false; }
                if (!saved)
                {
                    pane.Status.Text = "工作记录已变化或暂时无法写入，请重新打开树牌核对。";
                    return;
                }
                view.Close();
                var entry = item.Note;
                if (entry != null)
                {
                    engine.UpdateTaskName(entry);
                    RefreshTimelineLine(entry);
                    RefreshLastRound(entry);
                    if (editedNote == entry)
                    {
                        bindingNote = true;
                        try { C<TextBox>("NoteName").Text = entry.Title; }
                        finally { bindingNote = false; }
                    }
                    if (popupNote == entry)
                    {
                        if (popupCategory != null) BindRecordedCategory(popupCategory, entry);
                        if (popupProject != null) BindPopupProjectPicker(popupProject, entry);
                    }
                }
                RefreshAllProjectViews();
                if (journal != null) journal.RefreshCategories();
                RefreshDigest();
                if (refreshWeeklyPane != null) refreshWeeklyPane();
                if (refreshPatterns != null) refreshPatterns();
                C<TextBlock>("NoteSaveStatus").Text = "已从树牌同步";
                if (walk != null && walk.AtlasSent)
                    PostWalk(walk, new { kind = "message", treeLabelsUpdated = true, text = "已同步树牌和工作记录。" });
            };
            if (session != null) session.View.IsEnabled = false;
            try { ShowTool(pane, false); }
            catch { view.Close(); throw; }
        }
    }
}
