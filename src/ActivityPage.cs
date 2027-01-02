// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        ExerciseJournal exerciseJournal;
        string exerciseProfile;
        internal ExerciseJournal Activities
        {
            get
            {
                if (exerciseJournal == null || exerciseProfile != settings.Work.ReviewId)
                {
                    if (exerciseJournal != null) exerciseJournal.Changed -= ActivityJournalChanged;
                    exerciseProfile = settings.Work.ReviewId;
                    exerciseJournal = new ExerciseJournal(store.DirectoryPath, exerciseProfile);
                    if(exerciseRecoveryBlocked)exerciseJournal.BlockAfterFailure();
                    exerciseJournal.Changed += ActivityJournalChanged;
                }
                return exerciseJournal;
            }
        }
        ToolPane activityPage;
        DateTime activityDay;
        string activityFilter;
        readonly Dictionary<DateTime,Button> activityCells = new Dictionary<DateTime,Button>();
        FrameworkElement activityDetail;
        Action invalidateActivityExport;
        int activityOffset;
        const int ActivityBatch = 5;
        const string ActivityDayFormat = "yyyyMMdd";

        static TextBlock MovementText(string text, int size, string color, bool bold = false)
        {
            return new TextBlock
            {
                Text = text, FontSize = size, Foreground = UiTheme.Get(color),
                FontWeight = bold ? FontWeights.SemiBold : FontWeights.Normal,
                TextWrapping = TextWrapping.Wrap,
                VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0,2,0,2)
            };
        }

        static StackPanel MovementPanel(Panel target, string role, Thickness padding, Thickness margin)
        {
            var content = new StackPanel();
            target.Children.Add(new Border { Background = UiTheme.Get(role), CornerRadius = new CornerRadius(14),
                Padding = padding, Margin = margin, Child = content });
            return content;
        }

        static Button MovementButton(ToolPane pane, Panel panel, string name, string label, Action run, bool primary = false)
        {
            var button = pane.Button(panel, label, run, primary);
            button.Name = name;
            System.Windows.Automation.AutomationProperties.SetName(button, label);
            return button;
        }

        string MovementDate(DateTime day, bool monthOnly)
        {
            if (LanguageEnglish)
                return day.ToString(monthOnly ? "MMMM yyyy" : "ddd, MMM d", CultureInfo.GetCultureInfo("en-US"));
            return day.ToString(monthOnly ? "yyyy 年 M 月" : "M 月 d 日 · ddd", CultureInfo.GetCultureInfo("zh-CN"));
        }

        string MovementError(ExerciseJournal log)
        {
            switch (log.Error)
            {
                case "read": return L("无法解密或读取档案。已暂停写入，原文件已保留。","The archive could not be unlocked or read. Writes are paused. The original is intact.");
                case "write": return L("未能保存，请检查存储空间和本机文件权限。","Not saved. Check disk space and local file access.");
                case "stale": return L("记录已变化，请重新打开核对。","The record changed. Reopen it to review.");
                case "empty": return L("没有符合条件的记录。","No matching records.");
                default: return L("请检查填写的内容和日期。","Check the fields and date.");
            }
        }

        bool StillCurrent(ExerciseJournal log, ToolPane pane)
        {
            if (!disposed && !exiting && log == Activities) return true;
            pane.Status.Text = L("当前档案已切换，请重新打开。","The active profile changed. Please reopen.");
            return false;
        }

        void ActivityJournalChanged()
        {
            if (disposed || exiting) return;
            if (invalidateActivityExport != null) invalidateActivityExport();
            if (trainingTransfer!=null) trainingTransfer.CheckPrivacy();
            RefreshActivityPage();
            RefreshActivityPlanner();
            if (PlannerVisible) DrawPlans();
        }

        void ActivityStatus(string text)
        {
            if (activityPage != null) activityPage.Status.Text = text;
        }

        internal void OpenActivityPage() { OpenActivityDay(DateTime.Today); }

        internal void OpenActivityDay(DateTime day)
        {
            if (disposed || exiting || !MayPresent || !coachHost.TrainingEnabled) return;
            if (activityPage == null)
            {
                var pane = activityPage = new ToolPane(window, L("运动档案", "Activity journal"), 944, 738);
                EnableDialogEscapeClose(pane);
                pane.View.Name = "ActivityPage";
                pane.View.Closed += delegate {
                    if (activityPage == pane) { activityPage = null; activityCells.Clear(); activityDetail = null; }
                };
            }
            SelectActivityDay(day);
            ShowTool(activityPage, false);
        }

        void SelectActivityDay(DateTime day)
        {
            activityDay = day.Date < PlanPeriod.First ? PlanPeriod.First : (day.Date > PlanPeriod.Last ? PlanPeriod.Last : day.Date);
            activityFilter = null;
            activityOffset = 0;
            RefreshActivityPage();
        }

        void RevealActivityDetail()
        {
            var selected = activityDetail;
            if (selected == null || !selected.IsVisible && PresentTool != null) return;
            selected.Dispatcher.BeginInvoke(System.Windows.Threading.DispatcherPriority.Loaded,new Action(delegate {
                if (selected == activityDetail && selected.IsVisible && Grid.GetRow(selected) == 1)
                    selected.BringIntoView(new Rect(0,0,selected.ActualWidth,Math.Min(280,selected.ActualHeight)));
            }));
        }

        internal void RefreshActivityPage()
        {
            var pane = activityPage;
            if (pane == null || disposed || exiting) return;
            var log = Activities;
            activityCells.Clear();
            activityDetail = null;
            pane.Body.Children.Clear();
            pane.Actions.Children.Clear();
            pane.Status.Text = "";
            if (log.Damaged)
            {
                pane.Body.Children.Add(ToolPane.Label(MovementError(log), true));
                pane.Body.Children.Add(ToolPane.Label(L("请使用原来的 Windows 账户打开，或检查本机目录是否可读。", "Use the original Windows account or check access to the local folder."), false));
                MovementButton(pane, pane.Actions, "ActivityRetry", L("重新读取","Retry"), delegate { log.Read(); RefreshActivityPage(); }, true);
                MovementButton(pane, pane.Actions, "ActivityClose", L("关闭","Close"), pane.View.Close);
                return;
            }
            var top = new DockPanel { Margin = new Thickness(0,1,0,6) };
            pane.Body.Children.Add(top);
            var privacy = MovementButton(pane, top, "ActivityRecordStatus",
                log.Enabled ? L("自动记录 · 已开","Auto · On") : L("自动记录 · 已关","Auto · Off"), OpenActivitySettings);
            DockPanel.SetDock(privacy, Dock.Right);
            privacy.FontSize = 12;
            privacy.Margin = new Thickness(3,3,0,3);
            privacy.Background = UiTheme.Get(log.Enabled ? "Selected" : "Soft");
            var bar = ToolPane.Row(top);
            MovementButton(pane, bar, "ActivityPlans", L("训练计划","Plans"), GoActivityPlans);
            MovementButton(pane, bar, "ActivityCoach", L("AI 私人教练","AI coach"), delegate { OpenPersonalCoach(activityDay); });
            MovementButton(pane, bar, "ActivityReview", L("运动周报","Week review"), delegate { OpenActivityReview(activityDay); });
            MovementButton(pane, bar, "ActivityMobile", L("手机互通","Mobile"), OpenTrainingTransfer);
            MovementButton(pane, bar, "ExerciseBackupEntry",L("备份恢复","Backups"),OpenPrivacyHub);
            MovementButton(pane, bar, "ActivityVista",L("林间小景","Keepsakes"),delegate{OpenActivityVista(activityDay);});

            if (!log.Decided)
            {
                var prompt = MovementPanel(pane.Body, "Soft", new Thickness(13,7,13,7), new Thickness(0,0,0,10));
                prompt.Children.Add(MovementText(L("要在这台电脑上记录跟练吗？","Keep sessions on this computer?"),14,"Ink",true));
                prompt.Children.Add(MovementText(L("播放结束后，只有你确认练过才计入活动。记录由当前 Windows 账户加密保存，不自动上传或随主备份导出。",
                    "Only sessions you confirm count as activity. Your Windows account protects this archive. It stays out of sync and main backups."),12,"Text"));
                var choices = ToolPane.Row(prompt);
                MovementButton(pane, choices, "ActivityEnable", L("开启本机记录","Enable here"), delegate {
                    if (StillCurrent(log, pane) && !log.SetEnabled(true)) pane.Status.Text = MovementError(log);
                }, true);
                MovementButton(pane, choices, "ActivityDecline", L("保持关闭","Keep off"), delegate {
                    if (StillCurrent(log, pane) && !log.SetEnabled(false)) pane.Status.Text = MovementError(log);
                });
            }

            var grid = new Grid();
            grid.ColumnDefinitions.Add(new ColumnDefinition());
            grid.ColumnDefinitions.Add(new ColumnDefinition());
            grid.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            grid.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            var left = new StackPanel();
            var right = new StackPanel();
            var daily = new Border { Child = right, Padding = new Thickness(13,10,13,10), CornerRadius = new CornerRadius(14),
                VerticalAlignment = VerticalAlignment.Top, Background = UiTheme.Get("Panel"), BorderBrush = UiTheme.Get("Line"), BorderThickness = new Thickness(1) };
            activityDetail = daily;
            var up = MovementButton(pane,right,"ActivityMonthTop",L("↑ 返回月历","↑ Back to month"),
                delegate { left.BringIntoView(new Rect(0,0,left.ActualWidth,Math.Min(240,left.ActualHeight))); });
            up.Style = (Style)pane.View.FindResource("HistoryAction");
            grid.Children.Add(left);
            grid.Children.Add(daily);
            pane.Body.Children.Add(grid);
            bool? compact = null;
            Action<double> adapt = width => {
                bool narrow = width < 710;
                if (compact == narrow) return;
                compact = narrow;
                grid.ColumnDefinitions[0].Width = new GridLength(1, GridUnitType.Star);
                grid.ColumnDefinitions[1].Width = narrow ? new GridLength(0) : new GridLength(.78, GridUnitType.Star);
                Grid.SetColumn(daily, narrow ? 0 : 1);
                Grid.SetRow(daily, narrow ? 1 : 0);
                up.Visibility = narrow ? Visibility.Visible : Visibility.Collapsed;
                daily.Margin = narrow ? new Thickness(0,13,0,0) : new Thickness(15,0,0,0);
            };
            adapt(pane.View.Width - 70);
            grid.SizeChanged += delegate { adapt(grid.ActualWidth); };

            DateTime first = new DateTime(activityDay.Year, activityDay.Month, 1), last = first.AddMonths(1).AddDays(-1);
            var all = log.Entries;
            var entries = all.Where(r => r.Day >= first && r.Day <= last).ToList();
            var monthPlans = ActivityPlansBetween(first, last).ToList();
            if (activityDay == DateTime.Today)
                foreach (var p in NextActivityPlans().Where(p => monthPlans.All(item => item.Id != p.Id))) monthPlans.Add(p);
            var dayPlans = monthPlans.Where(p => p.Intersects(activityDay,activityDay)
                || (p.When == "next" && activityDay == DateTime.Today && p.Date < activityDay && !all.Any(r => r.PlanId == p.Id))).ToList();
            var stats = log.Summary(first, last);
            if (activityFilter != null && !entries.Any(MatchesActivityFilter)) activityFilter = null;
            DrawActivityMonth(pane, left, first, last, entries, monthPlans, stats);
            DrawActivityDay(pane, right, entries, dayPlans, all);

            MovementButton(pane, pane.Actions, "ActivityManage", L("记录与隐私","Privacy"), OpenActivitySettings);
            MovementButton(pane, pane.Actions, "ActivityExport", L("导出…","Export…"), OpenActivityExport).IsEnabled = all.Count > 0;
            MovementButton(pane, pane.Actions, "ActivityUndo", L("撤销上次","Undo"), delegate {
                if (!StillCurrent(log, pane)) return;
                pane.Status.Text = log.Undo() ? L("已撤销最近一次人工修改。","Last manual change undone.") : MovementError(log);
            }).IsEnabled = log.CanUndo;
            MovementButton(pane, pane.Actions, "ActivityClose", L("关闭","Close"), pane.View.Close);
            pane.Status.Text = log.Enabled
                ? L("仅本机加密保存 · 自报用时与播放时间分开统计，不增加工时或树木。",
                    "Encrypted locally · Reported time is separate from playback and does not earn work time or trees.")
                : L("自动记录关闭 · 仍可手动补记，已有记录会保留。","Automatic recording is off. Manual entries are available and existing records are kept.");
        }

        void DrawActivityMonth(ToolPane pane, StackPanel panel, DateTime first, DateTime last, List<ExerciseEntry> entries,
            List<ActivityPlan> plans, ExerciseStats stats)
        {
            var nav = new DockPanel { Margin = new Thickness(1,0,0,6) };
            panel.Children.Add(nav);
            var steps = new StackPanel { Orientation = Orientation.Horizontal };
            DockPanel.SetDock(steps, Dock.Right);
            nav.Children.Add(steps);
            var back = MovementButton(pane, steps, "ActivityPrev", "‹", delegate { SelectActivityDay(activityDay.AddMonths(-1)); });
            var todayButton = MovementButton(pane, steps, "ActivityToday", L("今天","Today"), delegate { SelectActivityDay(DateTime.Today); });
            var forward = MovementButton(pane, steps, "ActivityNext", "›", delegate { SelectActivityDay(activityDay.AddMonths(1)); });
            back.IsEnabled = first > PlanPeriod.First;
            forward.IsEnabled = last < PlanPeriod.Last;
            back.ToolTip = L("上个月","Previous month");
            forward.ToolTip = L("下个月","Next month");
            foreach (var arrow in new[] { back, forward })
            {
                arrow.FontFamily = new FontFamily("Segoe UI");
                arrow.FontSize = 20;
                arrow.Width = 34;
                arrow.Padding = new Thickness(2,0,2,2);
                System.Windows.Automation.AutomationProperties.SetName(arrow, (string)arrow.ToolTip);
            }
            todayButton.FontSize = 12;
            nav.Children.Add(MovementText(MovementDate(first, true), 18, "Ink", true));

            int pending = stats.Pending + stats.Interrupted;
            var summary = new UniformGrid { Rows = 1, Columns = 5, Margin = new Thickness(-2,0,-2,8) };
            panel.Children.Add(summary);
            string[] names = LanguageEnglish ? new[] {"Days","Done","Partial","To check","Min¹"} : new[] {"活动日","已练完","部分","待核对","自报分钟"};
            string[] filters = { "practiced", "done", "partial", "unconfirmed", "timed" };
            int[] counts = { stats.ActiveDays, stats.Completed, stats.Partial, pending, stats.Minutes };
            for (int i = 0; i < names.Length; i++)
            {
                var box = new StackPanel { Margin = new Thickness(0,4,0,5), HorizontalAlignment = HorizontalAlignment.Center };
                var label = MovementText(names[i],12,"Text");
                var number = MovementText(i == 4 && stats.Timed == 0 ? "—" : counts[i].ToString(),20,
                    i == 3 && pending > 0 ? "Alert" : "Primary", true);
                number.TextAlignment = label.TextAlignment = TextAlignment.Center;
                box.Children.Add(number);
                box.Children.Add(label);
                if (counts[i] > 0)
                {
                    string filter = filters[i];
                    var button = MovementButton(pane, summary, i == 3 ? "ActivityInbox" : "ActivityFilter" + i,
                        ActivityGroupName(filter) + " " + counts[i], delegate { FilterActivityMonth(filter); });
                    button.Content = box;
                    button.Margin = new Thickness(2,0,2,0);
                    button.Background = UiTheme.Get(i == 3 ? "WarnSurface" : "Soft");
                    button.BorderBrush = UiTheme.Get("Primary");
                    button.BorderThickness = new Thickness(activityFilter == filter ? 2 : 0);
                    button.HorizontalAlignment = HorizontalAlignment.Stretch;
                    button.Padding = new Thickness(0);
                    button.ToolTip = i == 3 ? L("含中断播放，点此逐条核对","Includes interruptions. Click to review.")
                        : L("查看记录 · ","Show entries · ") + ActivityGroupName(filter);
                }
                else
                {
                    var area = new Border { Child = box, Background = UiTheme.Get("Soft"), Margin = new Thickness(2,0,2,0), CornerRadius = new CornerRadius(12) };
                    if (i == 4) area.ToolTip = L("只统计主动填写的分钟，未填写时为横线。","Only minutes you enter. A dash means no time was entered.");
                    summary.Children.Add(area);
                }
            }

            int before = ((int)first.DayOfWeek + 6) % 7;
            int rowCount = (before + last.Day + 6) / 7;
            var headings = new UniformGrid { Columns = 7, Rows = 1 };
            panel.Children.Add(headings);
            foreach (var word in (LanguageEnglish ? "Mon Tue Wed Thu Fri Sat Sun" : "一 二 三 四 五 六 日").Split(' '))
            {
                var t = MovementText(word,12,"Muted");
                t.TextAlignment = TextAlignment.Center;
                headings.Children.Add(t);
            }
            var cells = new UniformGrid { Columns = 7, Rows = rowCount, Margin = new Thickness(-2,3,-2,4) };
            panel.Children.Add(cells);
            var grouped = entries.ToLookup(r => r.Day);
            var planDays = new HashSet<DateTime>(plans.Select(p => p.Date));
            for (int slot = 0; slot < rowCount * 7; slot++)
            {
                DateTime date = first.AddDays(slot - before);
                if (date < first || date > last)
                {
                    var hint = MovementText(date.Day.ToString(),12,"Muted");
                    hint.TextAlignment = TextAlignment.Center;
                    hint.Opacity = .5;
                    cells.Children.Add(hint);
                    continue;
                }
                var set = grouped[date];
                int full = set.Count(r => r.Outcome == "done"), partial = set.Count(r => r.Outcome == "partial");
                int waiting = set.Count(r => r.Outcome == "pending" || r.Outcome == "interrupted");
                bool planned = planDays.Contains(date), active = full + partial > 0, selected = activityFilter == null && date == activityDay;
                string accessible = LocalFiles.Day(date) + L("，练完 ",". Completed ") + full + L("，部分 ",". Partial ") + partial
                    + L("，待核对 ",". Unchecked ") + waiting + (planned ? L("，有计划",". Planned") : "");
                var cell = MovementButton(pane, cells, "ActivityDay" + date.ToString(ActivityDayFormat, CultureInfo.InvariantCulture),
                    accessible, delegate { SelectActivityDay(date); RevealActivityDetail(); });
                cell.Tag = date;
                activityCells[date] = cell;
                cell.ToolTip = accessible;
                cell.Margin = new Thickness(2);
                cell.Padding = new Thickness(1,2,1,2);
                cell.MinHeight = Activities.Decided ? 46 : 40;
                cell.HorizontalAlignment = HorizontalAlignment.Stretch;
                cell.Background = UiTheme.Get(active ? (full + partial > 1 ? "Heat3" : "Heat2") : (waiting > 0 ? "WarnSurface" : "Field"));
                cell.BorderThickness = new Thickness(selected ? 2 : (date == DateTime.Today ? 1 : 0));
                cell.BorderBrush = UiTheme.Get(selected ? "Primary" : "Edge");
                var face = new StackPanel();
                var dayLabel = MovementText(date.Day.ToString(),14,active ? "HeatInk" : "Ink", selected || date == DateTime.Today);
                dayLabel.TextAlignment = TextAlignment.Center;
                face.Children.Add(dayLabel);
                var marks = new StackPanel { Orientation = Orientation.Horizontal, Height = 9, HorizontalAlignment = HorizontalAlignment.Center };
                face.Children.Add(marks);
                if (full > 0) MovementMark(marks, "Primary", true, false);
                if (partial > 0) MovementMark(marks, "Primary", false, false);
                if (waiting > 0) MovementMark(marks, "Alert", true, false);
                if (planned) MovementMark(marks, "Muted", true, true);
                if (!active && waiting == 0 && set.Any()) MovementMark(marks, "Edge", false, true);
                cell.Content = face;
                cell.PreviewKeyDown += delegate(object o, System.Windows.Input.KeyEventArgs e) {
                    int delta;
                    switch (e.Key)
                    {
                        case System.Windows.Input.Key.Left: delta = -1; break;
                        case System.Windows.Input.Key.Right: delta = 1; break;
                        case System.Windows.Input.Key.Up: delta = -7; break;
                        case System.Windows.Input.Key.Down: delta = 7; break;
                        default: return;
                    }
                    e.Handled = true;
                    SelectActivityDay(date.AddDays(delta));
                    Button target;
                    if (activityCells.TryGetValue(activityDay,out target)) target.Focus();
                };
            }
            var legend = ToolPane.Row(panel);
            foreach (string kind in new[] { "done", "partial", "pending", "plan" })
            {
                MovementMark(legend, kind == "pending" ? "Alert" : (kind == "plan" ? "Muted" : "Primary"), kind != "partial", kind == "plan");
                var t = MovementText(kind == "plan" ? L("计划起日","Plan start") : ExerciseExport.Report(kind,LanguageEnglish),11,"Muted");
                t.Margin = new Thickness(3,0,9,0);
                legend.Children.Add(t);
            }
            if (stats.Kinds.Count > 0)
            {
                var tags = ToolPane.Row(panel);
                foreach (var pair in stats.Kinds.OrderByDescending(k => k.Value))
                {
                    string code = pair.Key;
                    string label = ExerciseExport.Type(code,LanguageEnglish) + " × " + pair.Value;
                    var tag = MovementButton(pane,tags,"ActivityType" + code,label,delegate { FilterActivityMonth(code); });
                    tag.Padding = new Thickness(8,3,8,3);
                    tag.Background = UiTheme.Get(activityFilter == code ? "Selected" : "Field");
                    var heading = new StackPanel { Orientation = Orientation.Horizontal };
                    heading.Children.Add(MovementGlyph(code,15));
                    heading.Children.Add(MovementText(label,12,"Text"));
                    tag.Content = heading;
                    tag.ToolTip = L("筛选本月练习","Filter this month");
                }
            }
            panel.Children.Add(MovementText(L("每课归入开始日。自报分钟只统计手填部分。","Sessions use their start date. ¹ Minutes are self-reported only."),11,"Muted"));
        }

        static void MovementMark(Panel parent, string role, bool fill, bool bar)
        {
            parent.Children.Add(new Border { Width = bar ? 9 : 6, Height = bar ? 3 : 6, VerticalAlignment = VerticalAlignment.Center,
                CornerRadius = new CornerRadius(bar ? 1 : 4), BorderBrush = UiTheme.Get(role), BorderThickness = new Thickness(1),
                Background = fill ? UiTheme.Get(role) : Brushes.Transparent, Margin = new Thickness(1,0,1,0) });
        }
        void FilterActivityMonth(string filter)
        {
            activityFilter = activityFilter == filter ? null : filter;
            activityOffset = 0;
            RefreshActivityPage();
            if (activityFilter != null) RevealActivityDetail();
        }

        bool MatchesActivityFilter(ExerciseEntry row)
        {
            switch (activityFilter)
            {
                case "done": case "partial": return row.Outcome == activityFilter;
                case "timed": return row.Practiced && row.Minutes.HasValue;
                case "practiced": return row.Practiced;
                case "unconfirmed": return ExerciseJournal.InGroup(row,"unconfirmed");
                default: return row.Practiced && row.Kind == activityFilter;
            }
        }

        string ActivityGroupName(string code)
        {
            switch (code)
            {
                case "done": return L("本月已练完","Completed this month");
                case "partial": return L("本月部分练习","Partial this month");
                case "timed": return L("本月已填用时","Reported minutes");
                case "practiced": return L("本月已练习","Practiced this month");
                case "unconfirmed": return L("本月待核对","To review this month");
                default: return ExerciseExport.Type(code, LanguageEnglish) + L(" · 本月"," · This month");
            }
        }

        static Viewbox MovementGlyph(string type, double size)
        {
            string path;
            switch (type)
            {
                case "cardio": path = "M2,12 H7 L10,4 L14,20 L17,12 H22"; break;
                case "strength": path = "M3,9 V15 M6,6 V18 M18,6 V18 M21,9 V15 M3,12 H21"; break;
                case "mobility": path = "M12,8 A2.5,2.5 0 1 0 12,3 A2.5,2.5 0 1 0 12,8 M3,7 Q12,16 21,7 M12,12 V15 M6,21 L12,15 L18,21"; break;
                case "calm": path = "M12,20 Q3,17 2,9 Q8,9 12,16 Q16,9 22,9 Q21,17 12,20 M7,10 Q8,6 12,3 Q16,6 17,10"; break;
                case "mixed": path = "M4,12 A8,8 0 1 0 20,12 A8,8 0 1 0 4,12 M8,12 H16 M12,8 V16"; break;
                default: path = "M4,18 Q2,4 20,4 Q20,20 4,18 L13,10"; break;
            }
            var icon = new System.Windows.Shapes.Path { Data = Geometry.Parse(path), Stroke = UiTheme.Get("Primary"), StrokeThickness = 1.75,
                StrokeLineJoin = PenLineJoin.Round, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round };
            var canvas = new Canvas { Width = 24, Height = 24 };
            canvas.Children.Add(icon);
            return new Viewbox { Child = canvas, Width = size, Height = size, Margin = new Thickness(0,0,5,0) };
        }

        void DrawActivityHours(Panel panel, List<ExerciseEntry> rows)
        {
            var grouping = rows.ToLookup(r => r.Start.Hour);
            var hours = new UniformGrid { Rows = 1, Columns = 24, Margin = new Thickness(0,8,0,2) };
            for (int i = 0; i < 24; i++)
            {
                var sessions = grouping[i];
                bool active = sessions.Any(r => r.Practiced);
                string role = active ? "Primary" : (sessions.Any(x => ExerciseJournal.InGroup(x,"unconfirmed")) ? "Alert"
                    : (sessions.Any() ? "Edge" : "Track"));
                var block = new Border { Background = UiTheme.Get(role), Height = sessions.Any() ? 10 : 6, CornerRadius = new CornerRadius(3),
                    Margin = new Thickness(1,0,1,0), VerticalAlignment = VerticalAlignment.Bottom };
                block.ToolTip = i.ToString("00") + L(" 时开始 · "," h starts · ") + sessions.Count()
                    + L(" 条，确认练过 "," entries, practiced ") + sessions.Count(r => r.Practiced);
                hours.Children.Add(block);
            }
            panel.Children.Add(hours);
            var labels = new UniformGrid { Columns = 4, Rows = 1 };
            foreach (var n in new[] { "00", "06", "12", "18" })
                labels.Children.Add(MovementText(n + ":00",10,"Muted"));
            panel.Children.Add(labels);
        }

        string ActivityDuration(long ms)
        {
            long seconds = ms / 1000;
            return seconds / 60 + L(" 分 ","m ") + (seconds % 60).ToString("00") + L(" 秒","s");
        }

        bool SessionPlaying(ExerciseEntry row)
        {
            return row.InProgress && playingActivity != null && playingBook == Activities && playingBook.Enabled
                && playingBook.ConsentVersion == playingConsent && playingActivity.Id == row.Id;
        }

        void DrawActivityDay(ToolPane pane, StackPanel panel, List<ExerciseEntry> monthRows, List<ActivityPlan> plans, List<ExerciseEntry> all)
        {
            var log = Activities;
            DateTime day = activityDay;
            bool activityInbox = activityFilter != null;
            var entries = monthRows.Where(r => activityInbox ? MatchesActivityFilter(r) : r.Day == day)
                .OrderByDescending(r => r.StartedUtc).ToList();
            string heading = activityInbox ? ActivityGroupName(activityFilter) : MovementDate(day, false);
            var bar = new DockPanel();
            panel.Children.Add(bar);
            Button act;
            if (activityInbox) act = MovementButton(pane, bar, "ActivityBack", L("返回","Back"), delegate { SelectActivityDay(day); });
            else if (day > DateTime.Today) act = MovementButton(pane, bar, "ActivityPlanDay", L("添加计划","Plan"), delegate { OpenActivityPlanner(day); }, true);
            else act = MovementButton(pane, bar, "ActivityManual", L("＋ 补记","＋ Add"), delegate { EditActivity(null, day, null); }, true);
            act.Margin = new Thickness(5,1,0,1);
            DockPanel.SetDock(act, Dock.Right);
            var caption = MovementText(heading, 16, "Ink", true);
            caption.Name = "ActivityHeading";
            bar.Children.Add(caption);
            if (!activityInbox)
            {
                var figures = log.Summary(day, day);
                if (figures.Completed + figures.Partial > 0)
                {
                    string info = L("已确认练习 ", "Practiced × ") + (figures.Completed + figures.Partial) + L(" 次", "");
                    info += figures.Timed == 0 ? L("  ·  未填用时", "  ·  No time entered")
                        : L("  ·  自报 ", "  ·  Reported ") + figures.Minutes + L(" 分钟", " min");
                    panel.Children.Add(MovementText(info,12,"Primary",true));
                }
                if (entries.Count > 1) DrawActivityHours(panel,entries);
                var earlier = all.Where(r => r.Day < day && r.End.Date >= day && r.PlayedOn(day) > 0).ToList();
                if (earlier.Count > 0)
                {
                    foreach (var row in earlier)
                    {
                        string label = L("跨日播放 ","Playback carried over ") + ActivityDuration(row.PlayedOn(day))
                            + "  ·  " + row.Start.ToString("MM/dd") + L(" 开始"," start");
                        var b = MovementButton(pane, panel, "ActivityOvernight" + earlier.IndexOf(row), label,
                            delegate { OpenActivityEntry(row.Id); });
                        b.FontSize = 12;
                        b.ToolTip = L("次数与自报时间已在开始日统计。","Count and reported time belong to the start date.");
                    }
                }
                if (entries.Count == 0 && earlier.Count == 0)
                {
                    var empty = MovementPanel(panel,"Soft",new Thickness(12,11,12,11),new Thickness(0,10,0,5));
                    empty.Children.Add(MovementText(day > DateTime.Today ? L("留一点时间给自己","A little time for yourself")
                        : L("这天还没有记录","No sessions on this day"),14,"Ink",true));
                    empty.Children.Add(MovementText(day > DateTime.Today ? L("先安排一项轻松的活动，练过再回来核对。","Plan a session and check back after practicing.")
                        : L("已在别处练过？用「补记」留下这一课。用时可留空。","Practiced elsewhere? Add a session here. Minutes are optional."),12,"Muted"));
                }
            }

            if (entries.Count > 0)
            {
                activityOffset = Math.Min(activityOffset, ((entries.Count - 1) / ActivityBatch) * ActivityBatch);
                int i = 0;
                foreach (var row in entries.Skip(activityOffset).Take(ActivityBatch))
                {
                    var playing = SessionPlaying(row);
                    string state = playing ? L("正在播放","Playing") : ExerciseExport.Report(row.Outcome, LanguageEnglish);
                    string name = log.HideTitles || String.IsNullOrWhiteSpace(row.Title)
                        ? ExerciseExport.Type(row.Kind, LanguageEnglish) : row.Title;
                    string prefix = row.Start.ToString(activityInbox ? "MM/dd HH:mm" : "HH:mm", CultureInfo.InvariantCulture);
                    string detail = row.SourceLabel(LanguageEnglish);
                    if (row.Practiced) detail += row.Minutes.HasValue
                        ? L("  ·  自报 ", "  ·  Reported ") + row.Minutes.Value + L(" 分钟", " min")
                        : L("  ·  未填用时","  ·  No time entered");
                    else if (row.PlayedMs > 0) detail += L("  ·  播放 ", "  ·  Playback ") + ActivityDuration(row.PlayedMs);
                    var button = MovementButton(pane, panel, "ActivityRow" + i++, name + " " + state + " " + detail,
                        delegate { OpenActivityEntry(row.Id); });
                    button.Style = (Style)pane.View.FindResource("FeatureRow");
                    button.HorizontalAlignment = HorizontalAlignment.Stretch;
                    button.Background = UiTheme.Get(row.Practiced ? "Soft" : (ExerciseJournal.InGroup(row, "unconfirmed") ? "WarnSurface" : "Field"));
                    button.Margin = new Thickness(0,6,0,0);
                    button.Padding = new Thickness(12,6,12,6);
                    var box = new StackPanel();
                    var status = new DockPanel();
                    var label = MovementText(state,12,row.Practiced ? "Primary" : (ExerciseJournal.InGroup(row, "unconfirmed") ? "Alert" : "Muted"),true);
                    DockPanel.SetDock(label, Dock.Right);
                    status.Children.Add(label);
                    status.Children.Add(MovementText(prefix,12,"Muted"));
                    box.Children.Add(status);
                    var title = MovementText(name,14,"Ink",true);
                    title.TextTrimming = TextTrimming.CharacterEllipsis;
                    title.TextWrapping = TextWrapping.NoWrap;
                    box.Children.Add(title);
                    box.Children.Add(MovementText(detail,12,"Muted"));
                    button.Content = box;
                    button.ToolTip = L("查看依据、核对或修改","View evidence, confirm or edit");
                }
                if (entries.Count > ActivityBatch)
                {
                    var pages = ToolPane.Row(panel);
                    MovementButton(pane,pages,"ActivityEarlier",L("上一页","Previous"),delegate {
                        activityOffset = Math.Max(0, activityOffset - ActivityBatch); RefreshActivityPage();
                    }).IsEnabled = activityOffset > 0;
                    MovementButton(pane,pages,"ActivityLater",L("下一页","Next"),delegate {
                        activityOffset += ActivityBatch; RefreshActivityPage();
                    }).IsEnabled = activityOffset + ActivityBatch < entries.Count;
                    pages.Children.Add(MovementText((activityOffset + 1) + "–" + Math.Min(entries.Count,activityOffset + ActivityBatch)
                        + " / " + entries.Count,12,"Muted"));
                }
                panel.Children.Add(MovementText(L("点开一条记录，可核对、订正或删除。","Open an entry to review, correct or delete it."),11,"Muted"));
            }
            if (activityInbox) return;
            panel.Children.Add(new Border { Background = UiTheme.Get("Line"), Height = 1, Margin = new Thickness(0,12,0,8) });
            string hint = ActivityPlanHint(day);
            panel.Children.Add(MovementText(String.IsNullOrEmpty(hint) ? L("训练安排","Schedule") : hint,14,"Ink",true));
            if (plans.Count == 0) panel.Children.Add(MovementText(L("未安排课程。","Nothing planned."),12,"Muted"));
            int n = 0;
            foreach (var plan in plans.Take(5))
            {
                var related = all.Where(r => r.PlanId == plan.Id).ToList();
                string when = plan.When == "next" ? L("下次休息","Next break") :
                    plan.When == "week" ? L("本周任选一天","Flexible this week") : L("当天","On this date");
                string name = log.HideTitles ? L("训练计划","Training plan") : plan.Title;
                var button = MovementButton(pane,panel,"ActivityScheduled" + n,name,delegate { OpenActivityPlan(plan.Id); });
                button.Style = (Style)pane.View.FindResource("FeatureRow");
                button.HorizontalAlignment = HorizontalAlignment.Stretch;
                button.Margin = new Thickness(0,5,0,2);
                button.Padding = new Thickness(11,6,11,6);
                var box = new StackPanel();
                box.Children.Add(MovementText(name,13,"Ink",true));
                string progress = related.Any(r => r.Outcome == "done") ? L("已练完","Completed")
                    : related.Any(r => r.Practiced) ? L("部分","Partial")
                    : related.Count > 0 ? L("有记录","Recorded") : L("待练","Planned");
                box.Children.Add(MovementText(when + "  ·  " + progress + "  ›",12,"Muted"));
                button.Content = box;
                if (related.Count == 0 && day <= DateTime.Today)
                {
                    var add = MovementButton(pane,panel,"ActivityManualPlan" + n,L("已自行练习？按此计划补记","Practiced on your own? Log this plan"),
                        delegate { EditActivity(null, day, plan); });
                    add.Style = (Style)pane.View.FindResource("HistoryAction");
                }
                n++;
            }
            if (plans.Count > 5)
                panel.Children.Add(MovementText(L("另有 ","Plus ") + (plans.Count - 5) + L(" 项，进入训练计划查看。"," more in Plans."),12,"Muted"));
            if (day <= DateTime.Today || plans.Count > 5)
                MovementButton(pane, panel, "ActivityPlanDay", L("安排训练…","Schedule…"),
                    delegate { OpenActivityPlanner(day < DateTime.Today ? DateTime.Today : day); });
        }

        internal void OpenActivityEntry(string id)
        {
            if (disposed || exiting || !MayPresent || !coachHost.TrainingEnabled) return;
            var row = Activities.Find(id);
            if (row == null) { ActivityStatus(L("记录已不存在。","Entry no longer available.")); return; }
            EditActivity(row, row.Day, null);
        }

        void EditActivity(ExerciseEntry existing, DateTime day, ActivityPlan plan)
        {
            var log = Activities;
            if (log.Damaged) return;
            bool fresh = existing == null;
            bool manual = fresh || existing.Source == "manual";
            bool playing = !fresh && SessionPlaying(existing);
            var pane = new ToolPane(window, fresh ? L("补记活动","Log activity") : L("核对运动记录","Review activity"), 552, 683);
            EnableDialogEscapeClose(pane);
            pane.View.Name = "ActivityEntry";
            var row = fresh ? new ExerciseEntry {
                Title = plan == null ? "" : plan.Title, Kind = plan == null ? "mobility" :
                    (ExerciseJournal.Categories.Contains(plan.Goal) ? plan.Goal : "mixed"), Outcome = "done",
                PlannedSteps = plan == null ? 1 : plan.Steps.Sum(s => s.Sets), PlanId = plan == null ? "" : plan.Id
            } : existing.Copy();
            var header = MovementPanel(pane.Body, "Soft", new Thickness(12,7,12,7), new Thickness(0,4,0,6));
            if (manual)
            {
                header.Children.Add(MovementText(plan == null ? L("手动记录，不含播放数据","Manual entry · No playback data")
                    : L("关联训练计划","Linked workout") + "  ·  " + plan.Title,14,"Ink",true));
                header.Children.Add(MovementText(log.Enabled
                    ? L("只填写实际练过的活动，时间可留空。","Enter what you practiced. Minutes are optional.")
                    : L("只保存这一条记录，不会开启自动记录。","Saving this entry keeps automatic recording off."),12,"Muted"));
            }
            else
            {
                string ending = row.End.ToString(row.Day == row.End.Date ? "HH:mm:ss" : "MM/dd HH:mm:ss",CultureInfo.InvariantCulture);
                string stamp = row.Start.ToString("yyyy-MM-dd  HH:mm:ss",CultureInfo.InvariantCulture) + " – " + ending;
                header.Children.Add(MovementText(row.SourceLabel(LanguageEnglish) + "  ·  "
                    + (playing ? L("正在播放","Playing") : ExerciseExport.Playback(row.Playback,LanguageEnglish)),14,"Ink",true));
                header.Children.Add(MovementText(stamp,12,"Text"));
                if (row.FromMobile)
                    header.Children.Add(MovementText(L("按手机开始日归档  ·  ","Phone start date  ·  ") + TrainingExchange.Zone(row.ZoneOffset),12,"Muted"));
                header.Children.Add(MovementText(L("播放 ", "Playback ") + ActivityDuration(row.PlayedMs)
                    + L("  ·  播完 ","  ·  Played ") + row.PlayedSteps + " / " + row.PlannedSteps
                    + L("  ·  跳过 ","  ·  Skipped ") + row.SkippedSteps,12,"Text"));
                if(!playing&&row.PlayedSteps<row.PlannedSteps)
                    header.Children.Add(MovementText(L("本次只播放了部分内容。若已自行练完原计划，可在下方核对整轮结果。","Only part of the routine was played. Confirm all steps only if you completed the original plan."),12,"Alert"));
                if (!String.IsNullOrEmpty(row.ClipId))
                {
                    var parts = row.ClipId.Split(',').GroupBy(v => v).Select(g => {
                        var item = coachHost.FindClip(g.Key);
                        return (item == null ? g.Key : MovementName(item)) + (g.Count() == 1 ? "" : " × " + g.Count());
                    });
                    header.Children.Add(MovementText(String.Join("  ·  ", parts),12,"Muted"));
                    if(row.FromMobile&&!String.IsNullOrEmpty(row.MobileSteps)){
                        var series=row.MobileSteps.Split(',');
                        var moves=row.ClipId.Split(',').Distinct().ToArray();
                        if(series.Length==moves.Length){
                            var lines=new StackPanel();
                            for(int i=0;i<moves.Length;i++){
                                string[] info=series[i].Split('/');
                                if(info.Length!=4||info[0]!="1")continue;
                                var move=coachHost.FindClip(moves[i]);if(move==null)continue;
                                lines.Children.Add(MovementText(MovementName(move)+"   ·   "+info[1]+L(" 秒/组    播完 "," s/set    Played ")+
                                    info[2]+L("    跳过 ","    Skipped ")+info[3],12,"Muted"));
                            }
                            if(lines.Children.Count>0)
                                header.Children.Add(new Expander{Header=L("手机各项播放详情","Mobile playback detail"),Content=lines,Foreground=UiTheme.Get("Ink")});
                        }
                    }
                }
                header.Children.Add(MovementText(playing
                    ? L("请在播放结束或退出跟练后再核对。","Wait until playback ends or you exit, then reopen to review.")
                    : L("播放信息只作参考。只有亲自练过才计入活动。","Player data is for reference. Only your confirmation counts as activity."),12,"Muted"));
            }
            if (!fresh && !String.IsNullOrEmpty(row.PlanId))
            {
                var parent = FindActivityPlan(row.PlanId);
                if (parent != null)
                    MovementButton(pane,header,"ActivityOrigin",L("查看关联计划","View linked plan"),delegate { OpenActivityPlan(parent.Id); });
            }
            if (playing)
            {
                MovementButton(pane,pane.Actions,"ActivityCancel",L("关闭","Close"),pane.View.Close);
                ShowTool(pane,false);
                return;
            }

            DatePicker date = null;
            TextBox clock = null;
            if (manual)
            {
                var fields = ToolPane.Row(pane.Body);
                date = ToolPane.Date(fields,L("日期","Day"),day);
                date.Name = "ActivityDate";
                date.DisplayDateStart = PlanPeriod.First;
                date.DisplayDateEnd = DateTime.Today;
                date.IsEnabled = String.IsNullOrEmpty(row.PlanId);
                var t = fresh ? DateTime.Now : row.Start;
                clock = pane.Field(fields,L("开始时间","Started"),t.ToString("HH:mm",CultureInfo.InvariantCulture),false);
                clock.Name = "ActivityTime";
                clock.Width = 81;
                clock.MaxLength = 5;
                clock.Margin = new Thickness(6,0,0,0);
            }
            var title = pane.Field(pane.Body,L("活动名称","Title"),row.Title,false);
            title.Name = "ActivityTitle";
            title.MaxLength = 256;
            var selectors = new UniformGrid { Columns = 2, Rows = 1, Margin = new Thickness(0,5,0,5) };
            pane.Body.Children.Add(selectors);
            var types = new StackPanel();
            var results = new StackPanel();
            selectors.Children.Add(types);
            selectors.Children.Add(results);
            types.Children.Add(ToolPane.Label(L("活动类型","Type"),true));
            results.Children.Add(ToolPane.Label(L("本人核对","Your report"),true));
            var kind = ToolPane.Choices(types,L("活动类型","Type"),ExerciseExport.Kinds(LanguageEnglish),Array.IndexOf(ExerciseJournal.Categories,row.Kind));
            kind.Name = "ActivityKind";
            kind.HorizontalAlignment = HorizontalAlignment.Stretch;
            string[] outcomes = manual ? new[] { "done", "partial" } : ExerciseJournal.Outcomes;
            var outcome = ToolPane.Choices(results,L("本人核对","Your report"),outcomes.Select(v => ExerciseExport.Report(v,LanguageEnglish)).ToArray(),
                Array.IndexOf(outcomes,row.Outcome));
            outcome.Name = "ActivityOutcome";
            outcome.HorizontalAlignment = HorizontalAlignment.Stretch;

            var report = new StackPanel();
            pane.Body.Children.Add(report);
            var counts = new WrapPanel();
            report.Children.Add(counts);
            var minutes = pane.Field(counts,L("实际练习（分钟）","Reported minutes"),row.Minutes.HasValue ? row.Minutes.Value.ToString() : "",false);
            minutes.Name = "ActivityMinutes";
            minutes.MaxLength = 4;
            minutes.Width = 72;
            minutes.Margin = new Thickness(7,0,14,0);
            var partial = ToolPane.Row(report);
            var steps = pane.Field(partial,L("实际完成项数","Completed steps"),row.Outcome == "partial" && row.ConfirmedSteps > 0 ? row.ConfirmedSteps.ToString() : "",false);
            steps.Name = "ActivitySteps";
            steps.MaxLength = 4;
            steps.Width = 72;
            steps.Margin = new Thickness(7,0,7,0);
            partial.Children.Add(ToolPane.Label("/ " + row.PlannedSteps,false));
            report.Children.Add(ToolPane.Label(L("可留空。练习时长只取手填值，不按播放时长自动换算。","Optional. Minutes are never inferred from playback."),false));
            var warning = ToolPane.Label(L("此状态不计为练习。保存后会移除已有的自报用时和完成项数。",
                "This status does not count as practice. Saving clears any reported time and steps."),false);
            pane.Body.Children.Add(warning);
            Action visibility = delegate {
                var choice = outcome.SelectedIndex < 0 ? "" : outcomes[outcome.SelectedIndex];
                bool practiced = choice == "partial" || choice == "done";
                report.Visibility = practiced ? Visibility.Visible : Visibility.Collapsed;
                partial.Visibility = choice == "partial" && row.PlannedSteps > 1 ? Visibility.Visible : Visibility.Collapsed;
                warning.Visibility = !practiced && existing != null && existing.Practiced ? Visibility.Visible : Visibility.Collapsed;
            };
            outcome.SelectionChanged += delegate { visibility(); };
            visibility();
            var notes = pane.Field(pane.Body,L("感受或备注（可选，仅本机）","Notes (optional, local only)"),row.Note,true);
            notes.Name = "ActivityNote";
            notes.MaxLength = 2000;
            notes.Height = 76;
            foreach (var field in new[]{minutes,steps,title,notes,clock}.Where(x => x != null))
                field.TextChanged += delegate { pane.Status.Text = ""; };
            if (!fresh)
            {
                string revision = L("上次更新 ","Last updated ") + new DateTime(row.UpdatedUtc,DateTimeKind.Utc).ToLocalTime()
                    .ToString("yyyy-MM-dd HH:mm",CultureInfo.InvariantCulture);
                pane.Body.Children.Add(MovementText(revision,11,"Muted"));
            }

            bool used = false;
            Action save = delegate {
                if (used || !StillCurrent(log, pane)) return;
                if (String.IsNullOrWhiteSpace(title.Text) || kind.SelectedIndex < 0 || outcome.SelectedIndex < 0)
                {
                    pane.Status.Text = L("请填写活动名称并选择类型。","Enter a title and select a type.");
                    return;
                }
                row.Title = title.Text.Trim();
                row.Kind = ExerciseJournal.Categories[kind.SelectedIndex];
                row.Outcome = outcomes[outcome.SelectedIndex];
                row.Note = notes.Text.Trim();
                row.Minutes = null;
                row.ConfirmedSteps = 0;
                if (row.Practiced && !String.IsNullOrWhiteSpace(minutes.Text))
                {
                    int n;
                    if (!Int32.TryParse(minutes.Text.Trim(),out n) || n < 1 || n > 1440)
                    {
                        pane.Status.Text = L("用时请填 1 到 1,440 的整数，或留空。","Enter 1–1,440 whole minutes or leave blank.");
                        return;
                    }
                    row.Minutes = n;
                }
                if (row.Outcome == "partial" && row.PlannedSteps > 1 && !String.IsNullOrWhiteSpace(steps.Text))
                {
                    int n;
                    if (!Int32.TryParse(steps.Text.Trim(),out n) || n < 0 || n >= row.PlannedSteps)
                    {
                        pane.Status.Text = L("若全部练完请选择「已练完」，部分练习可留空。","Choose Completed for all steps, or leave this field blank.");
                        return;
                    }
                    row.ConfirmedSteps = n;
                }
                if (manual)
                {
                    TimeSpan parsed;
                    if (!date.SelectedDate.HasValue || !TimeSpan.TryParseExact(clock.Text.Trim(),new[] { @"h\:mm",@"hh\:mm" },CultureInfo.InvariantCulture,out parsed)
                        || parsed.TotalHours >= 24)
                    {
                        pane.Status.Text = L("请选择日期，开始时间格式为 09:30。","Choose a date and use 24-hour time, e.g. 09:30.");
                        return;
                    }
                    var local = DateTime.SpecifyKind(date.SelectedDate.Value.Date.Add(parsed), DateTimeKind.Unspecified);
                    if (TimeZoneInfo.Local.IsInvalidTime(local) || local > DateTime.Now)
                    {
                        pane.Status.Text = L("请选择已经发生且有效的本地时间。","Use a valid local time in the past.");
                        return;
                    }
                    row.StartedUtc = TimeZoneInfo.ConvertTimeToUtc(local).Ticks;
                    row.ZoneOffset = (int)TimeZoneInfo.Local.GetUtcOffset(local).TotalMinutes;
                    if (plan != null)
                    {
                        var live = FindActivityPlan(plan.Id);
                        if (live == null || live.Stamp != plan.Stamp || log.Entries.Any(r => r.PlanId == plan.Id))
                        {
                            pane.Status.Text = L("计划已有记录或已修改，请返回日历核对。","The plan changed or was logged. Check the calendar.");
                            return;
                        }
                    }
                }
                if (!(fresh ? log.AddManual(row) : log.Correct(row)))
                {
                    pane.Status.Text = MovementError(log);
                    return;
                }
                used = true;
                pane.View.Close();
                if (activityPage != null) SelectActivityDay(row.Day);
                ActivityStatus(L("已保存，可在档案底部撤销这次修改。","Saved. Undo is available in the journal."));
            };
            MovementButton(pane,pane.Actions,"ActivitySave",L("保存","Save"),save,true);
            MovementButton(pane,pane.Actions,"ActivityCancel",L("取消","Cancel"),pane.View.Close);
            if (!fresh)
            {
                bool armed = false;
                Button remove = null;
                remove = MovementButton(pane,pane.Actions,"ActivityDelete",L("删除此条","Delete"),delegate {
                    if (used || !StillCurrent(log,pane)) return;
                    if (!armed)
                    {
                        armed = true;
                        remove.Content = L("确认删除","Confirm delete");
                        pane.Status.Text = L("这条记录会从统计中移除，关联计划仍保留。","Remove this record from totals? Its plan will remain.");
                        return;
                    }
                    if (!log.Delete(existing.Id,existing.Revision)) { pane.Status.Text = MovementError(log); return; }
                    used = true;
                    pane.View.Close();
                    ActivityStatus(L("记录已删除，可撤销。","Entry deleted. Undo is available."));
                });
                remove.Foreground = UiTheme.Get("Alert");
            }
            ShowTool(pane,false);
        }
        ToolPane activitySettings, activityExport;
        void OpenActivitySettings()
        {
            if (activitySettings != null) { ShowTool(activitySettings, false); return; }
            var pane = activitySettings = new ToolPane(window,L("记录与隐私","Recording & privacy"),590,687);
            EnableDialogEscapeClose(pane);
            pane.View.Name = "ActivitySettings";
            pane.View.Closed += delegate { if (activitySettings == pane) activitySettings = null; };
            var log = Activities;
            var status = MovementPanel(pane.Body,"Soft",new Thickness(13,8,13,8),new Thickness(0,3,0,9));
            status.Children.Add(MovementText(log.Enabled ? L("自动记录已开启","Automatic recording is on")
                : L("自动记录已关闭","Automatic recording is off"),16,"Ink",true));
            status.Children.Add(MovementText(L("开启后保存本机跟练的时间、课程、播放进度与核对结果。播放结束不会自动算作练完。已有记录和补记在停记后仍可查看、修改。",
                "Save session times, courses, player progress and your reports here. Finishing playback never counts as completing a workout. You can still review and add entries with recording off."),12,"Text"));
            var actions = ToolPane.Row(status);
            int expectedConsent = log.ConsentVersion;
            Action<bool> toggle = enabled => {
                if (!StillCurrent(log,pane)) return;
                if (expectedConsent != log.ConsentVersion)
                {
                    pane.Status.Text = L("记录设置已变化，请重新打开。","Recording settings changed. Reopen this window.");
                    return;
                }
                if (!log.SetEnabled(enabled)) { pane.Status.Text = MovementError(log); return; }
                pane.View.Close();
                ActivityStatus(enabled ? L("已开启。从下一次开始记录。","Enabled for future sessions.")
                    : L("已停记。已有记录仍保留在这台电脑上。","Recording stopped. Existing entries stay on this computer."));
            };
            if (log.Enabled)
                MovementButton(pane,actions,"ActivityKeep",L("停记并保留记录","Stop and keep entries"),delegate { toggle(false); });
            else
                MovementButton(pane,actions,"ActivityResume",L("开启本机记录","Enable recording"),delegate { toggle(true); },true);

            pane.Body.Children.Add(ToolPane.Label(L("日历显示","Calendar display"),true));
            var hidden = ToolPane.Check(pane.Body,L("在运动日历隐藏活动和计划名称","Hide activity and plan titles in this calendar"),log.HideTitles);
            hidden.Name = "ActivityHideTitles";
            var hours = ToolPane.Check(pane.Body,L("在工作时段图标记练习开始的小时","Mark practice starts on the work timeline"),log.MarkActivityHours);
            hours.Name = "ActivityHours";
            pane.Body.Children.Add(ToolPane.Label(L("标记只显示本人确认过的开始时段，不更改工时、休息或种树数据。打开单条记录时仍可查看名称。",
                "Markers show the start hour of confirmed sessions. Work, breaks and trees are unchanged. A single entry still shows its title when opened."),false));
            Action preferences = delegate {
                if (!StillCurrent(log,pane)) return;
                if (!log.Preferences(hidden.IsChecked == true,hours.IsChecked == true))
                {
                    hidden.IsChecked = log.HideTitles;
                    hours.IsChecked = log.MarkActivityHours;
                    pane.Status.Text = MovementError(log);
                    return;
                }
                pane.Status.Text = L("已保存显示偏好。","Display preferences saved.");
            };
            hidden.Click += delegate { preferences(); };
            hours.Click += delegate { preferences(); };

            pane.Body.Children.Add(ToolPane.Label(L("本机保管","On this computer"),true));
            pane.Body.Children.Add(ToolPane.Label(L("档案由当前 Windows 账户加密保存。默认不进云同步、主备份、周卡或 AI。需要迁移时可手动导出指定字段，导出文件未加密。",
                "Your Windows account encrypts this archive. Sync, main backups, share cards and AI exclude it by default. Manual exports of selected fields are unencrypted."),false));
            MovementButton(pane,pane.Body,"ActivityExportFromSettings",L("选择日期和字段导出…","Export dates and fields…"),OpenActivityExport)
                .IsEnabled = log.Entries.Count > 0;
            var section = MovementPanel(pane.Body,"WarnSurface",new Thickness(12,8,12,8),new Thickness(0,10,0,2));
            section.Children.Add(MovementText(L("清理记录","Remove entries"),14,"Alert",true));
            section.Children.Add(MovementText(L("只影响这份运动档案。关联计划、工作记录和其它偏好保留。","Only this archive changes. Schedules, work records and other preferences stay intact."),12,"Text"));
            string[] groups = { "unconfirmed", "passive", "manual", "practiced", "all", "purge" };
            string[] labels = LanguageEnglish
                ? new[] { "Unconfirmed or interrupted", "Watched only or skipped", "Manual entries", "All confirmed practice", "All entries", "Stop and erase all" }
                : new[] { "待核对与中断", "仅观看与跳过", "手动补记", "确认练过的记录", "全部活动记录", "停记并彻底清空" };
            var controls = ToolPane.Row(section);
            var selection = ToolPane.Choices(controls,L("清理范围","Remove"),labels,0);
            selection.Name = "ActivityClearScope";
            selection.Width = LanguageEnglish ? 214 : 166;
            var panel = new StackPanel();
            var warning = MovementText("",12,"Alert",true);
            var check = MovementButton(pane,controls,"ActivityCheckClear",L("查看影响","Check impact"),delegate {});
            section.Children.Add(panel);
            panel.Children.Add(warning);
            int expected = -1;
            selection.SelectionChanged += delegate { expected = -1; panel.Visibility = Visibility.Collapsed; };
            var clear = MovementButton(pane,panel,"ActivityClear",L("确认清理","Confirm removal"),delegate {
                if (!StillCurrent(log,pane)) return;
                int choice = selection.SelectedIndex;
                if (choice < 0 || expected != log.Generation)
                {
                    panel.Visibility = Visibility.Collapsed;
                    pane.Status.Text = L("档案已更新，请重新查看影响。","Journal changed. Check the impact again.");
                    return;
                }
                bool erase = groups[choice] == "purge";
                if (!(erase ? log.SetEnabled(false,true) : log.Clear(groups[choice],expected)))
                {
                    pane.Status.Text = MovementError(log);
                    return;
                }
                pane.View.Close();
                ActivityStatus(erase ? L("已停记并清空运动记录。","Stopped recording and erased the archive.")
                    : L("记录已移除。退出程序前可撤销最近一次修改。","Entries removed. Undo the last edit before quitting."));
            });
            clear.Foreground = UiTheme.Get("Alert");
            panel.Visibility = Visibility.Collapsed;
            check.Click += delegate {
                if (!StillCurrent(log,pane) || selection.SelectedIndex < 0) return;
                int choice = selection.SelectedIndex;
                bool erase = groups[choice] == "purge";
                expected = log.Generation;
                int count = log.Entries.Count(r => ExerciseJournal.InGroup(r, erase ? "all" : groups[choice]));
                clear.IsEnabled = erase || count > 0;
                clear.Content = erase ? L("停记并永久删除","Stop and permanently erase") : L("确认清理","Confirm removal");
                warning.Text = labels[choice] + "  ·  " + count + L(" 条。"," entries. ")
                    + (erase ? L("无法撤销。已手动导出的文件不会删除。","Cannot be undone. Manual exports remain.")
                        : L("退出前可撤销最近一次人工修改。","You can undo the last manual edit before quitting."));
                panel.Visibility = Visibility.Visible;
                clear.BringIntoView();
            };
            MovementButton(pane,pane.Actions,"ActivityDone",L("完成","Done"),pane.View.Close,true);
            ShowTool(pane,false);
        }

        void OpenActivityExport()
        {
            if (activityExport != null) { ShowTool(activityExport,false); return; }
            var pane = activityExport = new ToolPane(window,L("导出运动记录","Export activities"),620,655);
            EnableDialogEscapeClose(pane);
            pane.View.Name = "ActivityExportWindow";
            pane.View.Closed += delegate {
                if (activityExport == pane) { activityExport = null; invalidateActivityExport = null; }
            };
            var log = Activities;
            bool en = LanguageEnglish;
            DateTime first = new DateTime(activityDay.Year,activityDay.Month,1);
            var latest = log.Entries.OrderByDescending(r => r.Day).FirstOrDefault();
            if (latest != null && !log.Entries.Any(r => r.Day >= first && r.Day < first.AddMonths(1)))
                first = new DateTime(latest.Day.Year,latest.Day.Month,1);
            DateTime through = first.AddMonths(1).AddDays(-1);
            var intro = MovementPanel(pane.Body,"Soft",new Thickness(12,8,12,8),new Thickness(0,2,0,8));
            intro.Children.Add(MovementText(L("先预览，再保存到你选择的位置。","Preview before saving to a location you choose."),14,"Ink",true));
            intro.Children.Add(MovementText(L("导出文件是明文，日期按活动开始日筛选。默认只导出日期与核对结果。名称、手填用时和备注需单独勾选。",
                "Exports are plain text, filtered by session start date. Only day and report are selected by default. Titles, minutes and notes are optional."),12,"Muted"));
            var dates = ToolPane.Row(pane.Body);
            var start = ToolPane.Date(dates,L("从","From"),first);
            var end = ToolPane.Date(dates,L("至","To"),through);
            start.Name = "ActivityExportFrom";
            end.Name = "ActivityExportTo";
            var format = ToolPane.Choices(dates,L("格式","Format"),new[] { "Markdown", "CSV" },0);
            format.Name = "ActivityFormat";
            var fields = new WrapPanel();
            pane.Body.Children.Add(ToolPane.Label(L("选择字段","Fields"),true));
            pane.Body.Children.Add(fields);
            var picks = new List<CheckBox>();
            foreach (var caption in ExerciseExport.Fields(en))
            {
                var box = ToolPane.Check(fields,caption,picks.Count < 2);
                box.Name = "ActivityField" + picks.Count;
                picks.Add(box);
            }
            var output = pane.Field(pane.Body,L("文件预览","File preview"),"",true);
            output.Name = "ActivityPreview";
            output.Height = 160;
            output.IsReadOnly = true;
            output.FontSize = 12;
            output.FontFamily = new FontFamily("Consolas, Microsoft YaHei UI");
            output.HorizontalScrollBarVisibility = ScrollBarVisibility.Auto;
            output.TextWrapping = TextWrapping.NoWrap;
            Button save = null;
            int generation = -1;
            string prepared = null, label = null;
            Action invalidate = delegate {
                if (prepared == null) return;
                prepared = null;
                output.Text = "";
                save.IsEnabled = false;
                pane.Status.Text = L("档案或选择已变化，请重新预览。","Entries or selection changed. Preview again.");
            };
            invalidateActivityExport = invalidate;
            foreach (var picker in new[] { start, end }) picker.SelectedDateChanged += delegate { invalidate(); };
            foreach (var box in picks) box.Click += delegate { invalidate(); };
            format.SelectionChanged += delegate { invalidate(); };
            MovementButton(pane,pane.Actions,"ActivityBuildPreview",L("生成预览","Preview"),delegate {
                if (!StillCurrent(log,pane)) return;
                invalidate();
                if (!start.SelectedDate.HasValue || !end.SelectedDate.HasValue || start.SelectedDate.Value > end.SelectedDate.Value)
                {
                    pane.Status.Text = L("请选择有效的起止日期。","Choose a valid date range.");
                    return;
                }
                if (!picks.Any(b => b.IsChecked == true))
                {
                    pane.Status.Text = L("请至少选一个字段。","Select at least one field.");
                    return;
                }
                DateTime a = start.SelectedDate.Value.Date, bDay = end.SelectedDate.Value.Date;
                var rows = log.Entries.Where(r => r.Day >= a && r.Day <= bDay).ToList();
                if (rows.Count == 0) { pane.Status.Text = L("这些日期没有活动记录。","No entries in this date range."); return; }
                generation = log.Generation;
                prepared = ExerciseExport.Build(rows,a,bDay,picks.Select(b => b.IsChecked == true).ToArray(),format.SelectedIndex == 1,en);
                label = "Forestime-activities-" + LocalFiles.Day(a) + "-" + LocalFiles.Day(bDay);
                output.Text = prepared.Length > 24000 ? prepared.Substring(0,24000) + "\r\n…" : prepared;
                save.IsEnabled = true;
                pane.Status.Text = rows.Count + L(" 条，导出文件未加密。"," entries. The file will be unencrypted.")
                    + (prepared.Length > 24000 ? L(" 仅预览开头，保存时包含全部。"," Showing a sample. The saved file includes all.") : "");
            });
            save = MovementButton(pane,pane.Actions,"ActivityWriteExport",L("另存为…","Save as…"),delegate {
                if (!StillCurrent(log,pane)) return;
                if (generation != log.Generation || prepared == null) { invalidate(); return; }
                bool csv = format.SelectedIndex == 1;
                string extension = csv ? ".csv" : ".md";
                var dialog = new Microsoft.Win32.SaveFileDialog {
                    Title = L("另存运动记录","Save activity records"), FileName = label + extension, DefaultExt = extension,
                    AddExtension = true, OverwritePrompt = true, Filter = csv ? "CSV (*.csv)|*.csv" : "Markdown (*.md)|*.md"
                };
                if (dialog.ShowDialog(pane.View) != true || !StillCurrent(log,pane)) return;
                if (generation != log.Generation || prepared == null) { invalidate(); return; }
                if (!String.Equals(Path.GetExtension(dialog.FileName),extension,StringComparison.OrdinalIgnoreCase))
                {
                    pane.Status.Text = L("请使用所选格式的文件扩展名。","Use the selected file extension.");
                    return;
                }
                try
                {
                    LocalFiles.Atomic(dialog.FileName,LocalFiles.Utf8.GetBytes((csv ? "\uFEFF" : "") + prepared));
                    pane.Status.Text = L("已保存，请妥善保管明文文件。","Saved. Keep the plain-text file private.");
                }
                catch (IOException)
                {
                    pane.Status.Text = L("未能保存，请检查所选位置和文件占用情况。","Could not save. Check the folder and whether the file is in use.");
                }
                catch (UnauthorizedAccessException)
                {
                    pane.Status.Text = L("所选位置没有写入权限。","You do not have write access to this location.");
                }
            },true);
            save.IsEnabled = false;
            MovementButton(pane,pane.Actions,"ActivityExportClose",L("关闭","Close"),pane.View.Close);
            ShowTool(pane,false);
        }
    }
}
