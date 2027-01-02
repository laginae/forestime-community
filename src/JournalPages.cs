// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Animation;

namespace Forestime
{
    public sealed partial class JournalPages
    {
        const int TreesPerPlot = 12;
        static readonly string[] Weekdays = { "周一", "周二", "周三", "周四", "周五", "周六", "周日" };
        static readonly string[] TreeResources = { "Spruce", "Oak", "Ginkgo", "Cherry" };
        static readonly Point[] PlantingSpots = {
            new Point(247,185), new Point(355,160), new Point(110,175), new Point(453,183),
            new Point(190,152), new Point(295,148), new Point(76,220), new Point(312,222),
            new Point(419,233), new Point(177,236), new Point(509,215), new Point(54,151) };
        static readonly Point[] TerraceSpots = {
            new Point(220,132), new Point(345,113), new Point(161,134), new Point(399,144),
            new Point(245,94), new Point(292,84), new Point(205,160), new Point(356,161),
            new Point(292,189), new Point(250,177), new Point(451,130), new Point(115,142) };
        static readonly Brush Ink = Paint("#365541"), Muted = Paint("#667B64"), Faint = Paint("#869580");
        static readonly Brush Selected = Paint("#E7F0DD"), Line = Paint("#E5EADD"), Accent = Paint("#75956E");
        static readonly Brush WorkedDay = Paint("#F6F8F1");
        static readonly Brush[] Heat = Enumerable.Range(0, 5).Select(n => UiTheme.Get("Heat" + n)).ToArray();
        internal static int HeatLevel(long ticks)
        {
            return ticks <= 0 ? 0 : ticks < 30L * TimeSpan.TicksPerMinute ? 1 :
                ticks < 90L * TimeSpan.TicksPerMinute ? 2 : ticks < 3L * TimeSpan.TicksPerHour ? 3 : 4;
        }
        readonly WorkStatistics stats;
        readonly DayCell[] cells = new DayCell[42];
        readonly WeekRow[] weekRows = new WeekRow[7];
        readonly TextBlock[] categoryTimes = new TextBlock[WorkStatistics.CategoryNames.Length];
        readonly Grid[] speciesRows = new Grid[WorkStatistics.SpeciesNames.Length];
        readonly TextBlock[] speciesCounts = new TextBlock[WorkStatistics.SpeciesNames.Length];
        readonly Button[] workHourCells = new Button[24];
        readonly TextBlock[] workHourLabels = new TextBlock[24];
        int? selectedHour;
        internal Func<DateTime,List<int>> ActivityHours;
        internal Func<DateTime,List<ExerciseEntry>> ActivityEntries;
        internal Action<string> ActivityOpen;
        internal bool ClockEnglish;
        int hourLayer;
        string ClockLabel(string zh,string en){return ClockEnglish?en:zh;}
        internal void EnableActivityVista(string label,Action show)
        {
            var b=Element<Button>("ExerciseVista");
            b.Content=label;b.Click+=delegate{show();};
            Action fit=delegate{b.Visibility=View.ActualWidth>=880?Visibility.Visible:Visibility.Collapsed;};
            View.SizeChanged+=delegate{fit();};fit();
        }
        internal void EnableActivityLink(string label,Action<DateTime> open)
        {
            var trigger=Element<Button>("HoursActivity");
            trigger.Visibility=Visibility.Visible;trigger.Content=ClockLabel("运动","Exercise");
            var action=Element<Button>("ExerciseDay");action.Content=label;action.Visibility=Visibility.Visible;
            action.Click+=delegate{open(selectedDay);};
        }
        DateTime hourDay;
        string hourSignature;
        bool raised;
        public event Action<bool> GroveStyleChanged;
        internal bool ReduceMotion;
        public Func<string, TaskEntry> FindTask;
        public event Action<TaskEntry> TaskRequested;
        readonly Action<int, int> changeSpecies;
        DateTime today, month, selectedDay;
        DateTime? reviewedWeek;
        int? reviewedPlot;
        int? reviewedTodayPlot;
        int drawnPlot = -1, drawnCount = -1, drawnTotal = -1;
        bool todayGrove, drawnTodayGrove;
        DateTime drawnGroveDay;
        long lastSeconds = -1;
        long lastRestSeconds = -1;
        bool calendar, settingsOpen, albumOpen;
        public Grid View { get; private set; }
        public event Action<DateTime?> ExportRequested;
        internal event Action WalkRequested;
        public event Action OpenReviewFolderRequested;
        public event Action ExportBackupRequested;
        public event Action ImportBackupRequested;
        public event Action OpenUpgradeSnapshotRequested;
        public event Action ClearTempRequested;
        public event Action DataHealthRequested;
        public event Action ResetHistoryRequested;
        public event Action<DateTime> DigestRequested;

        Func<ProjectBook> readProjectBook;
        Func<ProjectionResult> readProjection;
        Action<string, DateTime> walkProjectRequested;
        Action<string, string, string> exportProjectRequested;
        Action resolveConflictsRequested;
        Action<string> projectFilterChanged;
        string selectedProjectKey;
        bool bindingCalendarProjectFilter;

        sealed class CalendarProjectOption
        {
            internal string Key;
            public string Label { get; set; }
            public string Tooltip { get; set; }
            public override string ToString() { return Label; }
        }

        public bool KeepProjectsOnReset
        {
            get
            {
                var check = Element<CheckBox>("ResetKeepProjects");
                return check == null || check.Visibility != Visibility.Visible || check.IsChecked != false;
            }
        }

        internal void BindProjects(
            Func<ProjectBook> projectBookReader,
            Func<ProjectionResult> projectionReader,
            Action<string, DateTime> onWalkForProject,
            Action<string, string, string> onExportProject,
            Action onResolveConflicts,
            Action<string> onFilterChanged)
        {
            readProjectBook = projectBookReader;
            readProjection = projectionReader;
            walkProjectRequested = onWalkForProject;
            exportProjectRequested = onExportProject;
            resolveConflictsRequested = onResolveConflicts;
            projectFilterChanged = onFilterChanged;
            RefreshProjects();
        }

        internal void SetSelectedProjectFilter(string key)
        {
            selectedProjectKey = key;
            RefreshProjects();
        }

        internal void RefreshProjects()
        {
            calendarChanged=true;
            SyncCalendarProjectBar();
            if (today != DateTime.MinValue)
            {
                if (calendar) DrawCalendar();
                else DrawForestProjectEntry();
            }
        }

        sealed class DayCell
        {
            public Button Button;
            public Image[] Species = new Image[WorkStatistics.SpeciesNames.Length];
            public TextBlock Number, Time, Trees;
        }
        sealed class WeekRow
        {
            public TextBlock Date, Time;
            public ColumnDefinition Done, Rest;
        }

        public JournalPages(WorkStatistics stats, Action<int, int> changeSpecies)
        {
            this.stats = stats;
            this.changeSpecies = changeSpecies;
            View = DesktopViews.Load<Grid>("JournalPages");
            BuildWeeklyRows();
            BuildSpeciesSettings();
            BuildCalendar();
            InitializeCalendarModes();
            BuildWorkHours();
            int layerId=0;
            foreach(string name in new[]{"HoursWork","HoursRest","HoursActivity"}){
                int pick=layerId++;
                Element<Button>(name).Click+=delegate{hourLayer=pick;hourSignature=null;DrawWorkHours();};
            }
            WireScenery();
            Element<Button>("PrevWeek").Click += delegate { SelectWeek(-1); };
            Element<Button>("NextWeek").Click += delegate { SelectWeek(1); };
            Element<Button>("ThisWeek").Click += delegate { reviewedWeek = null; DrawWeek(); };
            Element<Button>("PrevPlot").Click += delegate { SelectPlot(-1); };
            Element<Button>("NextPlot").Click += delegate { SelectPlot(1); };
            Element<Button>("AllGrove").Click += delegate { todayGrove = false; DrawPlot(); };
            Element<Button>("TodayGrove").Click += delegate { todayGrove = true; DrawPlot(); };
            Element<Button>("EditTodayTrees").Click += delegate { if (TreeLabelsRequested != null) TreeLabelsRequested(today, null, -1); };
            Element<Button>("EditDayTrees").Click += delegate {
                if (TreeLabelsRequested != null) TreeLabelsRequested(selectedDay,
                    Element<Border>("DayProjectCard").Visibility == Visibility.Visible ? selectedProjectKey : null, -1);
            };
            Element<Button>("FlatGrove").Click += delegate { SetGroveStyle(false); };
            Element<Button>("RaisedGrove").Click += delegate { SetGroveStyle(true); };
            SetGroveStyle(false);
            Element<Button>("CloseHour").Click += delegate { selectedHour = null; DrawWorkHours(); };
            Element<Button>("SettingsButton").Click += delegate { settingsOpen = !settingsOpen; albumOpen = false; ShowForestSide(); };
            Element<Button>("AlbumButton").Click += delegate { albumOpen = !albumOpen; settingsOpen = false; ShowForestSide(); };
            Element<Button>("PrevMonth").Click += delegate { AdvanceCalendar(-1); };
            Element<Button>("NextMonth").Click += delegate { AdvanceCalendar(1); };
            Element<Button>("ThisMonth").Click += delegate { SelectCalendarDate(today,false); };
            Element<Button>("ReviewButton").Click += delegate {
                if (calendarContent!=CalendarContent.Stats || calendarScale!=PlanScale.Month)
                    SwitchCalendar(PlanScale.Month,CalendarContent.Stats);
                ShowReviewTools(Element<ScrollViewer>("ReviewTools").Visibility != Visibility.Visible);
            };
            Element<Button>("DayDigestButton").Click += delegate { if (DigestRequested != null) DigestRequested(selectedDay); };
            Element<Button>("EnterForestWalk").Click += delegate { if (WalkRequested != null) WalkRequested(); };
            var forestJump = Element<Button>("ForestJumpProjectWalk");
            if (forestJump != null)
            {
                forestJump.Click += delegate
                {
                    if (walkProjectRequested != null) walkProjectRequested(selectedProjectKey, today == DateTime.MinValue ? DateTime.Today : today);
                    else if (WalkRequested != null) WalkRequested();
                };
            }
            var calFilter = Element<ComboBox>("CalendarProjectFilter");
            if (calFilter != null)
            {
                calFilter.SelectionChanged += delegate
                {
                    if (bindingCalendarProjectFilter) return;
                    var picked = calFilter.SelectedItem as CalendarProjectOption;
                    selectedProjectKey = picked == null ? null : picked.Key;
                    if (projectFilterChanged != null) projectFilterChanged(selectedProjectKey);
                    if (today != DateTime.MinValue) DrawCalendar();
                };
            }
            var calJump = Element<Button>("CalendarJumpToForest");
            if (calJump != null)
            {
                calJump.Click += delegate
                {
                    if (walkProjectRequested != null) walkProjectRequested(selectedProjectKey, selectedDay == DateTime.MinValue ? today : selectedDay);
                    else if (WalkRequested != null) WalkRequested();
                };
            }
            var dayJump = Element<Button>("DayJumpToForest");
            if (dayJump != null)
            {
                dayJump.Click += delegate
                {
                    if (walkProjectRequested != null) walkProjectRequested(selectedProjectKey, selectedDay == DateTime.MinValue ? today : selectedDay);
                    else if (WalkRequested != null) WalkRequested();
                };
            }
            var dayReplay = Element<Button>("DayReplayInWalk");
            if (dayReplay != null)
            {
                dayReplay.Click += delegate
                {
                    if (walkProjectRequested != null) walkProjectRequested(selectedProjectKey, selectedDay == DateTime.MinValue ? today : selectedDay);
                    else if (WalkRequested != null) WalkRequested();
                };
            }
            var calExport = Element<Button>("CalendarExportProject");
            if (calExport != null)
            {
                calExport.Click += delegate
                {
                    if (exportProjectRequested == null) return;
                    DateTime mStart = month == DateTime.MinValue ? MonthOf(DateTime.Today) : month;
                    string fromDay = LocalFiles.Day(mStart);
                    string toDay = LocalFiles.Day(mStart.AddMonths(1).AddDays(-1));
                    exportProjectRequested(selectedProjectKey, fromDay, toDay);
                };
            }
            var calConflicts = Element<Button>("CalendarProjectConflicts");
            if (calConflicts != null)
                calConflicts.Click += delegate { if (resolveConflictsRequested != null) resolveConflictsRequested(); };
            Element<Button>("OpenReviewFolder").Click += delegate { if (OpenReviewFolderRequested != null) OpenReviewFolderRequested(); };
            Element<Button>("ExportBackup").Click += delegate { CancelResetPrompt(); if (ExportBackupRequested != null) ExportBackupRequested(); };
            Element<Button>("ImportBackup").Click += delegate { CancelResetPrompt(); if (ImportBackupRequested != null) ImportBackupRequested(); };
            Element<Button>("DataHealth").Click += delegate { CancelResetPrompt(); if(DataHealthRequested!=null) DataHealthRequested(); };
            if(DisplayLanguage.Enabled)
            {
                Element<Button>("DataHealth").Content="Local health & backups";
                Element<TextBlock>("CacheScope").Text="Only leftover temporary files. Keeps records, backups and voices.";
            }
            Element<Button>("OpenUpgradeSnapshot").Click += delegate { if (OpenUpgradeSnapshotRequested != null) OpenUpgradeSnapshotRequested(); };
            Element<Button>("ExportMonth").Click += delegate { if (ExportRequested != null) ExportRequested(month); };
            Element<Button>("ExportAll").Click += delegate { if (ExportRequested != null) ExportRequested(null); };
            Element<Button>("ClearTemp").Click += delegate { CancelResetPrompt(); if (ClearTempRequested != null) ClearTempRequested(); };
            Element<Button>("RequestReset").Click += delegate
            {
                var keepBox = Element<CheckBox>("ResetKeepProjects");
                if (keepBox != null)
                {
                    var book = readProjectBook == null ? null : readProjectBook();
                    bool hasProjects = book != null && book.AllProjects().Count > 0;
                    keepBox.Visibility = hasProjects ? Visibility.Visible : Visibility.Collapsed;
                    keepBox.IsChecked = true;
                }
                Element<Border>("ResetPrompt").Visibility = Visibility.Visible;
                Element<Button>("RequestReset").Visibility = Visibility.Collapsed;
                Element<TextBlock>("ReviewResult").Text = "";
                Element<Button>("CancelReset").BringIntoView();
                if (View.IsVisible) Element<Button>("CancelReset").Focus();
            };
            Element<Button>("CancelReset").Click += delegate { CancelResetPrompt(); ReportReview("已取消重置。", false); };
            Element<Button>("ConfirmReset").Click += delegate
            {
                if (Element<Border>("ResetPrompt").Visibility != Visibility.Visible) return;
                CancelResetPrompt();
                if (ResetHistoryRequested != null) ResetHistoryRequested();
            };
        }

        public void ShowReviewTools(bool open)
        {
            CancelResetPrompt();
            Element<ScrollViewer>("DayDetails").Visibility = open ? Visibility.Collapsed : Visibility.Visible;
            Element<ScrollViewer>("ReviewTools").Visibility = open ? Visibility.Visible : Visibility.Collapsed;
            Element<Button>("ReviewButton").Content = open ? "日期明细" : "复盘日志";
        }

        public void SetGroveStyle(bool value)
        {
            bool changed = raised != value;
            raised = value;
            Element<Canvas>("RaisedLandscape").Visibility = raised ? Visibility.Visible : Visibility.Collapsed;
            Element<Canvas>("FlatLandscape").Visibility = raised ? Visibility.Collapsed : Visibility.Visible;
            var perspective = Element<Button>("RaisedGrove");
            var flat = Element<Button>("FlatGrove");
            perspective.Background = raised ? UiTheme.Get("Primary") : Brushes.Transparent;
            flat.Background = raised ? Brushes.Transparent : UiTheme.Get("Primary");
            perspective.Foreground = raised ? UiTheme.Get("OnPrimary") : Ink;
            flat.Foreground = raised ? Ink : UiTheme.Get("OnPrimary");
            AutomationProperties.SetItemStatus(perspective, raised ? "已选" : "");
            AutomationProperties.SetItemStatus(flat, raised ? "" : "已选");
            if (!changed) return;
            drawnPlot = -1;
            if (today != DateTime.MinValue) DrawPlot();
            if (GroveStyleChanged != null) GroveStyleChanged(raised);
        }

        public void CancelResetPrompt()
        {
            Element<Border>("ResetPrompt").Visibility = Visibility.Collapsed;
            Element<Button>("RequestReset").Visibility = Visibility.Visible;
        }
        public void SetLogLocation(string file, bool fallback, string error)
        {
            TextBlock label = Element<TextBlock>("ReviewLocation");
            label.Text = (fallback ? "当前保存在个人数据目录" : "自动保存位置") + Environment.NewLine + file;
            label.ToolTip = file;
            TextBlock problem = Element<TextBlock>("ReviewProblem");
            problem.Text = error ?? "";
            problem.Visibility = String.IsNullOrEmpty(error) ? Visibility.Collapsed : Visibility.Visible;
        }
        public void ReportReview(string text, bool error)
        {
            TextBlock result = Element<TextBlock>("ReviewResult");
            result.Text = text;
            result.Foreground = error ? Paint("#995D42") : Ink;
            result.BringIntoView();
        }
        public void HistoryWasReset(DateTime localDay)
        {
            calendarChanged=true;
            drawnPlot = -1; drawnCount = -1; reviewedPlot = null; reviewedTodayPlot = null; reviewedWeek = null;
            selectedDay = localDay.Date; month = MonthOf(selectedDay);
            lastSeconds = -1;
            Refresh(localDay);
        }
        internal void RecordsChanged(DateTime localDay)
        {
            calendarChanged=true;
            drawnPlot=-1; drawnCount=-1; lastSeconds=-1; lastRestSeconds=-1;
            Refresh(localDay);
        }

        T Element<T>(string name) where T : FrameworkElement { return (T)View.FindName(name); }
        static Brush Paint(string color)
        {
            return UiTheme.Paint(color);
        }
        static DateTime MonthOf(DateTime date) { return new DateTime(date.Year, date.Month, 1); }
        static int WeekdayIndex(DateTime date) { return ((int)date.DayOfWeek + 6) % 7; }
        static TextBlock Label(string text, double size, Brush color)
        {
            return new TextBlock { Text = text, FontSize = size, Foreground = color, VerticalAlignment = VerticalAlignment.Center };
        }
        internal static string Duration(long ticks, bool compact)
        {
            long seconds = ticks / TimeSpan.TicksPerSecond;
            if (ticks > 0 && seconds == 0) return "不足1秒";
            if (seconds >= 3600)
                return compact ? String.Format("{0}时{1:00}分", seconds / 3600, seconds / 60 % 60) :
                    String.Format("{0} 小时 {1:00} 分", seconds / 3600, seconds / 60 % 60);
            if (seconds >= 60)
                return compact ? (seconds / 60) + "分" : String.Format("{0} 分 {1:00} 秒", seconds / 60, seconds % 60);
            if (seconds == 0) return compact ? "0分" : "0 分钟";
            return seconds + (compact ? "秒" : " 秒");
        }
        internal ImageSource TreeIcon(int species) { return (ImageSource)View.FindResource(TreeResources[species]); }
        static Grid TwoColumns(double right)
        {
            Grid grid = new Grid();
            grid.ColumnDefinitions.Add(new ColumnDefinition());
            grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(right) });
            return grid;
        }

        public void Show(bool showCalendar, DateTime localDay)
        {
            calendar = showCalendar;
            if(!calendar)CloseCalendarFocus();
            if(!calendar)ClearReading();
            ShowReviewTools(false);
            Element<Grid>("ForestPage").Visibility = calendar ? Visibility.Collapsed : Visibility.Visible;
            Element<Grid>("CalendarPage").Visibility = calendar ? Visibility.Visible : Visibility.Collapsed;
            lastSeconds = -1;
            calendarChanged=true;
            Refresh(localDay);
        }

        internal void RefreshCategories()
        {
            calendarChanged=true;
            drawnPlot = -1; drawnCount = -1; lastSeconds = -1;
            Refresh(DateTime.Today);
        }

        public void Refresh(DateTime localDay)
        {
            DateTime date = localDay.Date;
            long seconds = stats.TotalTicks / TimeSpan.TicksPerSecond;
            long restSeconds = stats.TotalRestTicks / TimeSpan.TicksPerSecond;
            if ((calendar || !NeedsNewScene(date)) && today == date && lastSeconds == seconds && (!calendar || lastRestSeconds == restSeconds)) return;
            if (today != date && (selectedDay == today || selectedDay == DateTime.MinValue))
            {
                selectedDay = date;
                month = MonthOf(date);
            }
            if (today != date) reviewedTodayPlot = null;
            today = date;
            lastSeconds = seconds;
            lastRestSeconds = restSeconds;
            if (calendar) DrawCalendar(); else DrawForest();
        }

        void DrawForest()
        {
            Element<TextBlock>("ForestDate").Text = today.ToString("yyyy年M月d日") + "  " + Weekdays[WeekdayIndex(today)];
            Element<TextBlock>("TodayValue").Text = Duration(stats.OnDay(today), false);
            Element<TextBlock>("WeekValue").Text = Duration(stats.InWeek(today), false);
            Element<TextBlock>("TotalValue").Text = Duration(stats.TotalTicks, false);
            DrawGrowthProgress();
            DrawPlot();
            DrawWeek();
            DrawForestProjectEntry();
        }

        void DrawForestProjectEntry()
        {
            var jump = Element<Button>("ForestJumpProjectWalk");
            if (jump == null) return;
            var book = readProjectBook == null ? null : readProjectBook();
            bool visible = book != null && (book.Flags == null || !book.Flags.HideProjectEntry) &&
                (book.AllProjects().Count > 0 || selectedProjectKey != null);
            jump.Visibility = visible ? Visibility.Visible : Visibility.Collapsed;
            if (visible)
            {
                string label = selectedProjectKey == null ? "看项目林地" : "看「" + DesktopController.ShortProjectName(ProjectProjection.DisplayLabel(book, selectedProjectKey), 8) + "」林";
                jump.Content = label;
            }
        }

        void SyncCalendarProjectBar()
        {
            var bar = Element<Border>("CalendarProjectBar");
            var combo = Element<ComboBox>("CalendarProjectFilter");
            if (bar == null || combo == null) return;
            var book = readProjectBook == null ? null : readProjectBook();
            bool hideEntry = book != null && book.Flags != null && book.Flags.HideProjectEntry;
            bool showBar = book != null && !hideEntry && (book.AllProjects().Count > 0 || selectedProjectKey != null);
            bar.Visibility = showBar ? Visibility.Visible : Visibility.Collapsed;
            if (!showBar)
            {
                if (hideEntry) selectedProjectKey = null;
                return;
            }
            var options = new List<CalendarProjectOption>();
            options.Add(new CalendarProjectOption { Key = null, Label = "全部项目", Tooltip = "显示全部项目及未归类" });
            options.Add(new CalendarProjectOption { Key = ProjectProjection.UncategorizedKey, Label = "未归类", Tooltip = "尚未归入任何项目" });
            foreach (var p in book.ActiveProjects())
                options.Add(new CalendarProjectOption { Key = p.Id, Label = DesktopController.ProjectSymbolText(p.SymbolIndex) + " " + p.Name, Tooltip = p.Name });
            foreach (var p in book.AllProjects().Where(x => x.Archived))
                options.Add(new CalendarProjectOption { Key = p.Id, Label = DesktopController.ProjectSymbolText(p.SymbolIndex) + " " + p.Name + "（已归档）", Tooltip = p.Name + "（已归档）" });
            var proj = readProjection == null ? null : readProjection();
            if (proj != null && proj.TotalWorkTicksByProject.ContainsKey(ProjectProjection.UnknownKey))
                options.Add(new CalendarProjectOption { Key = ProjectProjection.UnknownKey, Label = "历史信息不足 / 待核对", Tooltip = "旧版汇总或来源缺失的记录" });

            bindingCalendarProjectFilter = true;
            try
            {
                combo.ItemsSource = options;
                int idx = options.FindIndex(o => String.Equals(o.Key, selectedProjectKey, StringComparison.Ordinal));
                combo.SelectedIndex = idx >= 0 ? idx : 0;
                if (idx < 0) selectedProjectKey = null;
            }
            finally { bindingCalendarProjectFilter = false; }
        }
        static readonly string[] VisitorKeys = { "Butterfly", "Songbird", "Squirrel" };
        static readonly string[] VisitorNames = { "金翅蝶", "山雀", "松鼠" };
        static readonly int[] VisitorMilestones = { 1, 4, 12 };

        void ShowForestSide()
        {
            Element<Grid>("WeekPanel").Visibility = settingsOpen || albumOpen ? Visibility.Collapsed : Visibility.Visible;
            Element<StackPanel>("SettingsPanel").Visibility = settingsOpen ? Visibility.Visible : Visibility.Collapsed;
            Element<ScrollViewer>("AlbumPanel").Visibility = albumOpen ? Visibility.Visible : Visibility.Collapsed;
            if (!albumOpen) Element<TextBlock>("WeekPanelTitle").Text = settingsOpen ? "工作与树种" : "每周记录";
            Element<Button>("SettingsButton").Content = settingsOpen ? "返回周记录" : "树种设置";
            Element<Button>("AlbumButton").Content = albumOpen ? "返回周记录" : "林地图鉴";
            if (albumOpen) DrawAlbum();
        }

        void DrawAlbum()
        {
            var counts = new int[TreeResources.Length];
            if (todayGrove)
                for (int i = 0; i < counts.Length; i++) counts[i] = stats.SpeciesOnDay(today, i);
            else
                for (int i = 0; i < stats.TreeCount; i++) counts[stats.TreeAt(i).Species]++;
            int total = PlotTreeCount;
            Element<TextBlock>("WeekPanelTitle").Text = todayGrove ? "今日图鉴" : "林地图鉴";
            Element<TextBlock>("VisitorHeading").Text = todayGrove ? "今日访客" : "林间访客";
            Element<TextBlock>("CollectionCount").Text = (todayGrove ? "今日树种   " : "树种收藏   ") + counts.Count(n => n > 0) + " / " + counts.Length;
            var species = Element<UniformGrid>("SpeciesAlbum");
            species.Children.Clear();
            for (int i = 0; i < counts.Length; i++)
                AddAlbumCard(species, TreeResources[i], WorkStatistics.SpeciesNames[i],
                    counts[i] == 0 ? "尚未种下" : "已种 " + counts[i] + " 棵", counts[i] > 0);
            var visitors = Element<StackPanel>("VisitorAlbum");
            visitors.Children.Clear();
            for (int i = 0; i < VisitorKeys.Length; i++)
            {
                bool seen = total >= VisitorMilestones[i];
                string clue = seen ? (todayGrove ? "今日已来访" : "已经来访") : "再种 " + (VisitorMilestones[i] - total) + " 棵相遇";
                AddAlbumCard(visitors, VisitorKeys[i], VisitorNames[i], clue, seen);
            }
        }

        void AddAlbumCard(Panel panel, string resource, string title, string detail, bool found)
        {
            var line = new DockPanel();
            line.Children.Add(new Image { Source = (ImageSource)View.FindResource(resource), Width = 31, Height = 36,
                Opacity = found ? 1 : .28, Margin = new Thickness(0, 0, 6, 0) });
            var words = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
            words.Children.Add(Label(title, 12, Ink)); words.Children.Add(Label(detail, 10, Muted));
            line.Children.Add(words);
            panel.Children.Add(new Border { Background = found ? Selected : WorkedDay, CornerRadius = new CornerRadius(8),
                Padding = new Thickness(7, 4, 3, 4), Margin = new Thickness(0, 2, 4, 2), Child = line });
        }

        void DrawGrowthProgress()
        {
            long remaining = WorkStatistics.TreeTicks - stats.TreeProgressTicks;
            long secondsLeft = (remaining + TimeSpan.TicksPerSecond - 1) / TimeSpan.TicksPerSecond;
            string until = String.Format("{0} 分 {1:00} 秒", secondsLeft / 60, secondsLeft % 60);
            bool tracked = stats.Category != WorkStatistics.Untracked;
            Image icon = Element<Image>("NextTreeIcon");
            icon.Visibility = tracked ? Visibility.Visible : Visibility.Collapsed;
            if (tracked)
            {
                int species = stats.SpeciesFor(stats.Category);
                icon.Source = TreeIcon(species);
                Element<TextBlock>("NextTreeText").Text = "再工作 " + until + "，可种下" + WorkStatistics.SpeciesNames[species];
                Element<TextBlock>("TreeRule").Text = WorkStatistics.CategoryNames[stats.Category] + " · 累计工作每满 25 分钟种一棵树";
            }
            else
            {
                Element<TextBlock>("NextTreeText").Text = "下一棵树还需 " + until;
                Element<TextBlock>("TreeRule").Text = "当前选择了「不计工时」，可在计时页切换工作类型。";
            }
            Element<ProgressBar>("TreeProgress").Value = stats.TreeProgressTicks / (double)WorkStatistics.TreeTicks;
        }

        int PlotTreeCount { get { return todayGrove ? stats.TreesOnDay(today) : stats.TreeCount; } }
        int LastPlot { get { return Math.Max(0, (PlotTreeCount - 1) / TreesPerPlot); } }
        void SelectPlot(int step)
        {
            int? current = todayGrove ? reviewedTodayPlot : reviewedPlot;
            int chosen = Math.Max(0, Math.Min(LastPlot, (current ?? LastPlot) + step));
            if (todayGrove) reviewedTodayPlot = chosen == LastPlot ? (int?)null : chosen;
            else reviewedPlot = chosen == LastPlot ? (int?)null : chosen;
            DrawPlot();
        }
        void DrawPlot()
        {
            EnsureScene();
            int total = PlotTreeCount;
            int plot = Math.Min(LastPlot, (todayGrove ? reviewedTodayPlot : reviewedPlot) ?? LastPlot);
            int start = plot * TreesPerPlot;
            int count = Math.Min(TreesPerPlot, total - start);
            Element<Button>("AllGrove").Background = todayGrove ? WorkedDay : Selected;
            Element<Button>("TodayGrove").Background = todayGrove ? Selected : WorkedDay;
            Element<TextBlock>("PlantedCount").Text = todayGrove ? "今日 " + total + " 棵" : "已种下 " + total + " 棵树";
            Element<Button>("EditTodayTrees").Visibility = todayGrove && total > 0 && TreeLabelsRequested != null ?
                Visibility.Visible : Visibility.Collapsed;
            Element<TextBlock>("TreeClickHint").Text = TreeLabelsRequested == null ? "点树回看当天工作" :
                todayGrove ? "点树回顾" : "点树回顾 · 右键改标签";
            Element<Border>("TodayGroveEmpty").Visibility = todayGrove && total == 0 && (stats.TreeProgressTicks == 0 || stats.Category == WorkStatistics.Untracked) ? Visibility.Visible : Visibility.Collapsed;
            GrowSapling(plot, count);
            ShowGuest(total, plot);
            if (drawnTotal == total && drawnPlot == plot && drawnCount == count && drawnTodayGrove == todayGrove && (!todayGrove || drawnGroveDay == today)) return;
            drawnTotal = total;
            var visitors = Element<Canvas>("ForestVisitors").Children;
            for (int i = 0; i < VisitorMilestones.Length; i++)
                visitors[i].Visibility = total >= VisitorMilestones[i] ? Visibility.Visible : Visibility.Collapsed;
            if (albumOpen) DrawAlbum();
            bool grow = drawnPlot >= 0 && drawnTodayGrove == todayGrove && (!todayGrove || drawnGroveDay == today) &&
                (plot == drawnPlot ? count > drawnCount : plot == drawnPlot + 1 && count == 1);
            drawnPlot = plot;
            drawnCount = count;
            drawnTodayGrove = todayGrove;
            drawnGroveDay = today;
            Canvas grove = Element<Canvas>("GroveTrees");
            grove.Children.Clear();
            string day = today.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture);
            int[] indexes = Enumerable.Range(0, stats.TreeCount).Where(i => !todayGrove || stats.TreeAt(i).Day == day)
                .Skip(start).Take(count).ToArray();
            for (int i = 0; i < count; i++)
            {
                int treeIndex = indexes[i];
                PlantedTree tree = stats.TreeAt(treeIndex);
                Point spot = (raised ? TerraceSpots : PlantingSpots)[i];
                double height = raised ? 51 + (spot.Y - 80) * .30 : 64 + (spot.Y - 145) * .39;
                string description = "第 " + (treeIndex + 1) + " 棵 · " + WorkStatistics.SpeciesNames[tree.Species] + " · " +
                    WorkStatistics.CategoryNames[tree.Category] + " · " + tree.Day;
                Image image = new Image { Source = crowns[tree.Species], Height = height, Width = height * 80 / 102, ToolTip = description };
                AutomationProperties.SetName(image, description);
                MakeTreeLink(image, tree, treeIndex);
                Canvas.SetLeft(image, spot.X - image.Width / 2);
                Canvas.SetTop(image, spot.Y - image.Height * .93);
                Panel.SetZIndex(image, (int)spot.Y);
                grove.Children.Add(image);
                if (!ReduceMotion && grow && start + i == total - 1 && SystemParameters.ClientAreaAnimation)
                {
                    image.RenderTransformOrigin = new Point(.5, .94);
                    ScaleTransform scale = new ScaleTransform(1, 1);
                    image.RenderTransform = scale;
                    DoubleAnimation growth = new DoubleAnimation(.48, 1, TimeSpan.FromMilliseconds(450)) { FillBehavior = FillBehavior.Stop };
                    scale.BeginAnimation(ScaleTransform.ScaleXProperty, growth);
                    scale.BeginAnimation(ScaleTransform.ScaleYProperty, growth);
                }
            }
            Element<Grid>("PlotNavigation").Visibility = LastPlot > 0 ? Visibility.Visible : Visibility.Collapsed;
            Element<TextBlock>("PlotRange").Text = count == 0 ? "" : "第 " + (start + 1) + "–" + (start + count) + " 棵";
            Element<Button>("PrevPlot").IsEnabled = plot > 0;
            Element<Button>("NextPlot").IsEnabled = plot < LastPlot;
        }

        void BuildWeeklyRows()
        {
            UniformGrid parent = Element<UniformGrid>("WeekRows");
            for (int i = 0; i < weekRows.Length; i++)
            {
                Grid line = new Grid();
                line.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(61) });
                line.ColumnDefinitions.Add(new ColumnDefinition());
                line.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(68) });
                WeekRow row = new WeekRow { Date = Label("", 12, Muted), Time = Label("", 12, Ink),
                    Done = new ColumnDefinition(), Rest = new ColumnDefinition() };
                Grid bar = new Grid { Height = 7, VerticalAlignment = VerticalAlignment.Center };
                bar.ColumnDefinitions.Add(row.Done); bar.ColumnDefinitions.Add(row.Rest);
                Border track = new Border { Background = Line, CornerRadius = new CornerRadius(4) };
                Grid.SetColumnSpan(track, 2); bar.Children.Add(track);
                bar.Children.Add(new Border { Background = Accent, CornerRadius = new CornerRadius(4) });
                Grid.SetColumn(bar, 1); Grid.SetColumn(row.Time, 2);
                row.Time.HorizontalAlignment = HorizontalAlignment.Right;
                line.Children.Add(row.Date); line.Children.Add(bar); line.Children.Add(row.Time);
                parent.Children.Add(line); weekRows[i] = row;
            }
        }
        void SelectWeek(int step)
        {
            DateTime current = WorkStatistics.WeekStart(today);
            DateTime start = (reviewedWeek ?? current).AddDays(7 * step);
            reviewedWeek = start >= current ? (DateTime?)null : start;
            DrawWeek();
        }
        void DrawWeek()
        {
            DateTime current = WorkStatistics.WeekStart(today);
            DateTime start = reviewedWeek ?? current;
            long max = 1;
            for (int i = 0; i < 7; i++) max = Math.Max(max, stats.OnDay(start.AddDays(i)));
            for (int i = 0; i < 7; i++)
            {
                DateTime day = start.AddDays(i);
                long ticks = stats.OnDay(day);
                WeekRow row = weekRows[i];
                row.Date.Text = Weekdays[i] + " · " + day.Day;
                row.Date.FontWeight = day == today ? FontWeights.SemiBold : FontWeights.Normal;
                row.Date.Foreground = day == today ? Ink : Muted;
                row.Time.Text = day > today ? "—" : Duration(ticks, true);
                row.Time.ToolTip = Duration(ticks, false);
                double share = ticks / (double)max;
                row.Done.Width = new GridLength(share, GridUnitType.Star);
                row.Rest.Width = new GridLength(1 - share, GridUnitType.Star);
            }
            Element<TextBlock>("WeekRange").Text = start.ToString("MM.dd") + " – " + start.AddDays(6).ToString("MM.dd");
            Element<TextBlock>("SelectedWeekTotal").Text = start.Year + " 年 · 全周 " + Duration(stats.InWeek(start), false);
            Element<Button>("PrevWeek").IsEnabled = start > WorkStatistics.WeekStart(stats.FirstDay ?? today);
            Element<Button>("NextWeek").IsEnabled = start < current;
            Element<Button>("ThisWeek").IsEnabled = start != current;
        }

        void BuildSpeciesSettings()
        {
            StackPanel host = Element<StackPanel>("SpeciesRows");
            for (int i = 0; i < WorkStatistics.CategoryNames.Length; i++)
            {
                int category = i;
                Grid row = TwoColumns(94);
                row.Margin = new Thickness(0, 3, 0, 7);
                StackPanel label = new StackPanel { Orientation = Orientation.Horizontal };
                Image tree = new Image { Source = TreeIcon(stats.SpeciesFor(i)), Width = 32, Height = 38, Margin = new Thickness(0, 0, 5, 0) };
                label.Children.Add(tree); label.Children.Add(Label(WorkStatistics.CategoryNames[i], 13, Ink));
                ComboBox picker = new ComboBox { ItemsSource = WorkStatistics.SpeciesNames, SelectedIndex = stats.SpeciesFor(i),
                    Height = 31, VerticalContentAlignment = VerticalAlignment.Center, Padding = new Thickness(6, 2, 4, 2) };
                picker.SetResourceReference(FrameworkElement.StyleProperty, "WorkPicker");
                AutomationProperties.SetName(picker, WorkStatistics.CategoryNames[i] + "的树种");
                picker.SelectionChanged += delegate
                {
                    if (picker.SelectedIndex < 0) return;
                    changeSpecies(category, picker.SelectedIndex);
                    tree.Source = TreeIcon(picker.SelectedIndex);
                    DrawGrowthProgress();
                };
                Grid.SetColumn(picker, 1); row.Children.Add(label); row.Children.Add(picker); host.Children.Add(row);
            }
        }

        internal Func<DateTime,string,List<string>> PlansOnDay;
        internal Action<DateTime,string> PlanDayRequested;
        void BuildCalendar()
        {
            Element<Button>("DayPlanner").Click += delegate {
                if (PlanDayRequested != null) PlanDayRequested(selectedDay,selectedProjectKey);
            };
            UniformGrid headers = Element<UniformGrid>("Weekdays");
            foreach (string name in Weekdays)
            {
                TextBlock label = Label(name, 12, Muted); label.HorizontalAlignment = HorizontalAlignment.Center; headers.Children.Add(label);
            }
            UniformGrid host = Element<UniformGrid>("MonthDays");
            for (int i = 0; i < cells.Length; i++)
            {
                DayCell cell = new DayCell();
                cell.Button = new Button { Style = (Style)View.FindResource("JournalButton"), Padding = new Thickness(5, 2, 3, 2),
                    Margin = new Thickness(1.5), HorizontalContentAlignment = HorizontalAlignment.Left };
                StackPanel body = new StackPanel();
                cell.Number = Label("", 15, Ink); cell.Number.FontWeight = FontWeights.SemiBold;
                cell.Time = Label("", 12, Muted);
                StackPanel planted = new StackPanel { Orientation = Orientation.Horizontal };
                for (int j = 0; j < cell.Species.Length; j++)
                {
                    var icon = new Image { Width = 11, Height = 15, Source = TreeIcon(j), Visibility = Visibility.Collapsed };
                    AutomationProperties.SetName(icon, WorkStatistics.SpeciesNames[j]);
                    cell.Species[j] = icon; planted.Children.Add(icon);
                }
                cell.Trees = Label("", 11, Faint); cell.Trees.Margin = new Thickness(3,0,0,0); planted.Children.Add(cell.Trees);
                body.Children.Add(cell.Number); body.Children.Add(cell.Time); body.Children.Add(planted);
                cell.Button.Content = body;
                cell.Button.Click += delegate { SelectCalendarDate((DateTime)cell.Button.Tag,false); };
                host.Children.Add(cell.Button); cells[i] = cell;
            }
            for (int i = 0; i < categoryTimes.Length; i++)
            {
                Grid row = TwoColumns(83); row.Margin = new Thickness(0, 4, 0, 3);
                row.Children.Add(Label(WorkStatistics.CategoryNames[i], 12, Muted));
                TextBlock amount = Label("", 12, Ink); amount.HorizontalAlignment = HorizontalAlignment.Right;
                Grid.SetColumn(amount, 1); row.Children.Add(amount); categoryTimes[i] = amount;
                Element<StackPanel>("CategoryTimes").Children.Add(row);
            }
            for (int i = 0; i < speciesRows.Length; i++)
            {
                Grid row = TwoColumns(48);
                StackPanel name = new StackPanel { Orientation = Orientation.Horizontal };
                name.Children.Add(new Image { Source = TreeIcon(i), Width = 23, Height = 27, Margin = new Thickness(0, 0, 4, 0) });
                name.Children.Add(Label(WorkStatistics.SpeciesNames[i], 12, Ink));
                TextBlock count = Label("", 12, Muted); count.HorizontalAlignment = HorizontalAlignment.Right;
                Grid.SetColumn(count, 1); row.Children.Add(name); row.Children.Add(count); speciesCounts[i] = count;
                Element<StackPanel>("DaySpecies").Children.Add(row); speciesRows[i] = row;
            }
        }
        void SelectMonth(int step)
        {
            CancelResetPrompt();
            month = month.AddMonths(step);
            int day = Math.Min(selectedDay.Day, DateTime.DaysInMonth(month.Year, month.Month));
            selectedDay = month == MonthOf(today) ? today : month.AddDays(day - 1);
            DrawCalendar();
        }

        void BuildWorkHours()
        {
            var grid = Element<UniformGrid>("WorkHours");
            for (int hour = 0; hour < workHourCells.Length; hour++)
            {
                var label = new TextBlock { Text = hour.ToString("00"), FontSize = 11, HorizontalAlignment = HorizontalAlignment.Center,
                    VerticalAlignment = VerticalAlignment.Center };
                int choice = hour;
                var cell = new Button { Height = 22, Margin = new Thickness(2), Padding = new Thickness(0), Content = label,
                    Style = (Style)View.FindResource("JournalButton") };
                cell.Click += delegate { selectedHour = choice; hourDay = selectedDay; DrawWorkHours(); };
                grid.Children.Add(cell);
                workHourCells[hour] = cell;
                workHourLabels[hour] = label;
            }
        }

        void DrawWorkHours()
        {
            DayWorkView view = stats.WorkOnClock(selectedDay);
            var hours=ActivityHours==null?null:ActivityHours(selectedDay);
            if (hourDay != selectedDay) selectedHour = null;
            var exercises=hourLayer==2&&ActivityEntries!=null?ActivityEntries(selectedDay):new List<ExerciseEntry>();
            int layerId=0;
            foreach(string name in new[]{"HoursWork","HoursRest","HoursActivity"}){
                var x=Element<Button>(name);bool picked=hourLayer==layerId++;
                x.Background=picked?UiTheme.Get("Selected"):Brushes.Transparent;
                x.FontWeight=picked?FontWeights.SemiBold:FontWeights.Normal;
            }
            Element<TextBlock>("ClockLayerLabel").Text=ClockEnglish?"":"时段";
            Element<Button>("HoursWork").Content=ClockLabel("工作","Work");
            Element<Button>("HoursRest").Content=ClockLabel("休息","Breaks");
            for (int hour = 0; hour < workHourCells.Length; hour++)
            {
                int events=exercises.Count(x=>x.Start.Hour==hour);
                long ticks=hourLayer==1?view.RestHours[hour]:hourLayer==2?0:view.Hours[hour];
                int level = ticks == 0 ? 0 : 1 + Math.Min(3, (int)(ticks / (15L * TimeSpan.TicksPerMinute)));
                if(hourLayer==2&&events>0)level=3;
                workHourCells[hour].Background = Heat[level];
                workHourLabels[hour].Foreground = UiTheme.Get(level > 0 ? "HeatInk" : "Muted");
                string description = hour.ToString("00") + ":00–" + (hour + 1).ToString("00") + ":00，已记录工作 " + Duration(ticks, false);
                if(hourLayer==1)description=hour.ToString("00")+":00 · "+ClockLabel("休息 ","Breaks ")+Duration(ticks,false);
                if(hourLayer==2)description=hour.ToString("00")+":00 · "+ClockLabel("确认练习开始 ","Exercise starts ")+events;
                bool practice=hourLayer==2?events>0:hourLayer==0&&hours!=null&&hours.Contains(hour);
                workHourLabels[hour].Text=hour.ToString("00")+(practice?" •":"");
                if(practice)description+=" · 已确认有练习开始";
                workHourCells[hour].ToolTip = description;
                workHourCells[hour].BorderBrush = selectedHour == hour ? Ink : Brushes.Transparent;
                AutomationProperties.SetName(workHourCells[hour], description);
            }
            Element<TextBlock>("WorkHoursHint").Text = view.UnlocatedTicks > 0 ?
                "色块越明显，工时越长。另有 " + Duration(view.UnlocatedTicks, false) + " 的旧记录缺少具体时段。" :
                "点击小时可查看任务。";
            if(hourLayer==1)Element<TextBlock>("WorkHoursHint").Text=ClockLabel("每格 1 小时 · 只显示可定位的休息","One hour per cell · timed breaks only")+
                (view.UnlocatedRest>0?ClockLabel(" · 另有 "," · ")+Duration(view.UnlocatedRest,false)+ClockLabel(" 无时段"," unplaced"):"");
            if(hourLayer==2)Element<TextBlock>("WorkHoursHint").Text=ClockLabel("圆点表示已确认练习的开始小时，不推算占用时段。","Dots mark confirmed starts, not duration.");
            DrawHourDetail(view);
            DrawDayLinks(view);
            Element<Expander>("WorkPeriodsExpander").Visibility=hourLayer==0?Visibility.Visible:Visibility.Collapsed;
            if(hourLayer!=0)return;
            var rows = Element<StackPanel>("WorkPeriods"); rows.Children.Clear();
            if (view.Periods.Count == 0)
            {
                rows.Children.Add(new TextBlock { Text = "没有可显示的工作时段", FontSize = 11, Foreground = Faint });
                return;
            }
            bool multipleOffsets = view.Periods.Select(period => period.Offset).Distinct().Count() > 1;
            foreach (var period in view.Periods)
            {
                DateTimeOffset start = stats.LocalMoment(new DateTime(period.Start, DateTimeKind.Utc));
                DateTimeOffset end = new DateTimeOffset(period.End, TimeSpan.Zero).ToOffset(period.Offset);
                string format = period.End - period.Start < TimeSpan.TicksPerMinute ? "HH:mm:ss" : "HH:mm";
                string endText = end.Date > selectedDay ? "24:00" : end.ToString(format);
                string range = start.ToString(format) + "–" + endText;
                string offset = multipleOffsets ? "  UTC" + (period.Offset < TimeSpan.Zero ? "−" : "+") + period.Offset.Duration().ToString(@"hh\:mm") : "";
                var label = new TextBlock { Text = range + "  " + WorkStatistics.CategoryNames[period.Category] + offset,
                    FontSize = 11, Foreground = Ink, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 0, 0, 4),
                    ToolTip = start.ToString("HH:mm:ss") + "–" + (end.Date > selectedDay ? "24:00:00" : end.ToString("HH:mm:ss")) };
                rows.Children.Add(label);
            }
        }

        void DrawHourDetail(DayWorkView view)
        {
            var panel = Element<Border>("HourDetail");
            panel.Visibility = selectedHour.HasValue ? Visibility.Visible : Visibility.Collapsed;
            if (!selectedHour.HasValue) { hourSignature = null; return; }
            int hour = selectedHour.Value;
            Element<TextBlock>("HourHeading").Text = hour.ToString("00") + ":00 · 工作 " + Duration(view.Hours[hour], false);
            var rows = Element<StackPanel>("HourRows");
            if(hourLayer!=0){
                hourSignature=null;rows.Children.Clear();
                var heading=Element<TextBlock>("HourHeading");
                if(hourLayer==1){
                    heading.Text=hour.ToString("00")+":00 · "+ClockLabel("休息 ","Breaks ")+Duration(view.RestHours[hour],false);
                    foreach(var part in view.BreakPeriods){
                        var when=new DateTimeOffset(part.Start,TimeSpan.Zero).ToOffset(part.Offset);
                        if(when.Hour!=hour)continue;
                        var last=new DateTimeOffset(part.End,TimeSpan.Zero).ToOffset(part.Offset);
                        rows.Children.Add(Label(when.ToString("HH:mm:ss")+" – "+(last.Date>when.Date?"24:00:00":last.ToString("HH:mm:ss")),12,Muted));
                    }
                }else{
                    heading.Text=hour.ToString("00")+":00 · "+ClockLabel("练习开始","Exercise starts");
                    if(ActivityEntries!=null)foreach(var e in ActivityEntries(selectedDay).Where(a=>a.Start.Hour==hour)){
                        var id=e.Id;
                        var button=new Button{Style=(Style)View.FindResource("JournalButton"),Content=e.Start.ToString("HH:mm")+"  "+
                            ExerciseExport.Type(e.Kind,ClockEnglish)+" · "+ExerciseExport.Report(e.Outcome,ClockEnglish)+"  ›",HorizontalAlignment=HorizontalAlignment.Left};
                        button.Click+=delegate{if(ActivityOpen!=null)ActivityOpen(id);};
                        rows.Children.Add(button);
                    }
                }
                if(rows.Children.Count==0)rows.Children.Add(Label(ClockLabel("此小时无记录","No entries this hour"),12,Muted));
                return;
            }
            var items = new List<KeyValuePair<string, TaskEntry>>();
            foreach (var period in view.Periods)
            {
                var localStart = DateTime.SpecifyKind(selectedDay.AddHours(hour), DateTimeKind.Unspecified);
                long start = new DateTimeOffset(localStart, period.Offset).UtcDateTime.Ticks;
                long from = Math.Max(start, period.Start), to = Math.Min(start + TimeSpan.TicksPerHour, period.End);
                if (to <= from) continue;
                var entry = FindTask == null || period.TaskId == null ? null : FindTask(period.TaskId);
                var a = new DateTimeOffset(from, TimeSpan.Zero).ToOffset(period.Offset);
                var b = new DateTimeOffset(to, TimeSpan.Zero).ToOffset(period.Offset);
                string when = a.ToString("HH:mm") + "–" + (b.Date > a.Date ? "24:00" : b.ToString("HH:mm"));
                string caption = when + "  " + (entry == null ? WorkStatistics.CategoryNames[period.Category] : entry.Title);
                items.Add(new KeyValuePair<string, TaskEntry>(caption, entry));
            }
            string signature = String.Join("\n", items.Select(p => p.Key + "|" + (p.Value == null ? "" : p.Value.Id)));
            if (hourSignature == signature) return;
            hourSignature = signature;
            rows.Children.Clear();
            foreach (var item in items)
            {
                var entry = item.Value;
                if (entry == null) rows.Children.Add(Label(item.Key, 12, Muted));
                else
                {
                    var link = new Button { Style = (Style)View.FindResource("JournalButton"), HorizontalContentAlignment = HorizontalAlignment.Left,
                        Padding = new Thickness(5, 4, 5, 4), Margin = new Thickness(0, 1, 0, 1), ToolTip = "打开工作记录 · " + entry.Title,
                        Content = new TextBlock { Text = item.Key + "  ›", TextTrimming = TextTrimming.CharacterEllipsis } };
                    link.Click += delegate {
                        var current = FindTask == null ? null : FindTask(entry.Id);
                        if (TaskRequested != null && current != null) TaskRequested(current);
                    };
                    rows.Children.Add(link);
                }
            }
            if (rows.Children.Count == 0) rows.Children.Add(Label("此小时没有可定位的工作时段", 12, Muted));
        }

        void DrawCalendar()
        {
            if(ShowCalendarWorkspace())return;
            SyncCalendarProjectBar();
            var book = readProjectBook == null ? null : readProjectBook();
            var proj = (selectedProjectKey != null || (book != null && book.AllProjects().Count > 0)) && readProjection != null
                ? readProjection() : null;
            bool filteringProject = selectedProjectKey != null && proj != null;

            Element<TextBlock>("MonthTitle").Text = month.ToString("yyyy 年 M 月");
            Element<Button>("PrevMonth").IsEnabled = month > PlanPeriod.First;
            Element<Button>("NextMonth").IsEnabled = month < (PlansOnDay==null ? MonthOf(today) : MonthOf(PlanPeriod.Last));
            Element<Button>("ThisMonth").IsEnabled = selectedDay != today;
            Element<Button>("DayDigestButton").IsEnabled = selectedDay <= today;
            int firstSlot = WeekdayIndex(month), length = DateTime.DaysInMonth(month.Year, month.Month);
            long monthTicks = 0, monthRest = 0;
            bool restCoverage = false;
            int monthTrees = 0;
            string monthStartKey = LocalFiles.Day(month);
            string monthEndKey = LocalFiles.Day(month.AddMonths(1).AddDays(-1));

            for (int i = 0; i < cells.Length; i++)
            {
                DayCell cell = cells[i];
                int dayOfMonth = i - firstSlot + 1;
                if (dayOfMonth < 1 || dayOfMonth > length) { cell.Button.Visibility = Visibility.Hidden; continue; }
                DateTime day = month.AddDays(dayOfMonth - 1);
                string dayKey = LocalFiles.Day(day);
                long ticks;
                int trees;
                int coTrees = 0;
                var speciesOnDay = new int[WorkStatistics.SpeciesNames.Length];
                if (filteringProject)
                {
                    ticks = 0;
                    Dictionary<string, long> map;
                    if (proj.DayWorkTicks.TryGetValue(dayKey, out map)) map.TryGetValue(selectedProjectKey, out ticks);
                    trees = 0;
                    foreach (var t in proj.Trees)
                    {
                        if (t.Day != dayKey) continue;
                        if (!t.Shares.Any(s => s.Ticks > 0 && String.Equals(s.ProjectKey, selectedProjectKey, StringComparison.Ordinal))) continue;
                        trees++;
                        if (t.IsCoCultivated && ProjectProjection.IsKnownProjectKey(selectedProjectKey)) coTrees++;
                        if (t.Species >= 0 && t.Species < speciesOnDay.Length) speciesOnDay[t.Species]++;
                    }
                }
                else
                {
                    ticks = stats.OnDay(day);
                    trees = stats.TreesOnDay(day);
                    for (int sp = 0; sp < speciesOnDay.Length; sp++) speciesOnDay[sp] = stats.SpeciesOnDay(day, sp);
                }
                long rest = stats.RestOnDay(day);
                bool knownRest = stats.HasRestCoverage(day);
                monthRest += rest;
                if (knownRest && day <= today) restCoverage = true;
                monthTicks += ticks;
                monthTrees += trees;
                cell.Button.Visibility = Visibility.Visible;
                cell.Button.Tag = day;
                int level = HeatLevel(ticks);
                bool chosen = day == selectedDay;
                cell.Button.Background = Heat[level];
                cell.Button.BorderBrush = chosen ? UiTheme.Get("Primary") : level == 0 ? Line : Brushes.Transparent;
                cell.Button.BorderThickness = new Thickness(chosen ? 2 : 1);
                cell.Number.Text = dayOfMonth.ToString() + (day == today ? " · 今" : "");
                var ink = UiTheme.Get("HeatInk");
                cell.Number.Foreground = day > today ? Faint : ink;
                cell.Time.Foreground = cell.Trees.Foreground = ink;
                var planned=PlansOnDay==null?null:PlansOnDay(day,selectedProjectKey);
                int pending=planned==null?0:planned.Count;
                if(pending>0)cell.Number.Text+="  •";
                cell.Time.Text = ticks > 0 ? Duration(ticks, true) : pending>0 ?
                    (DisplayLanguage.Enabled?pending+" planned":"计划 "+pending+" 项") : "";
                cell.Trees.Text = trees > 0 ? trees + " 棵" : "";
                for (int species = 0; species < cell.Species.Length; species++)
                    cell.Species[species].Visibility = trees > 0 && speciesOnDay[species] > 0 ?
                        Visibility.Visible : Visibility.Collapsed;
                AutomationProperties.SetItemStatus(cell.Button, chosen ? "已选" : "");
                string restText = knownRest ? Duration(rest, false) : "未记录";
                string summary = filteringProject
                    ? day.ToString("M月d日") + "，" + ProjectProjection.DisplayLabel(book, selectedProjectKey) + " " +
                      Duration(ticks, false) + "，参与 " + trees + " 棵" + (coTrees > 0 ? "（共同培育 " + coTrees + " 棵）" : "")
                    : day.ToString("M月d日") + "，工作 " + Duration(ticks, false) + "，休息 " + restText + "，种下 " + trees + " 棵";
                if(pending>0)summary+="\n"+String.Join("\n",planned.Take(5));
                AutomationProperties.SetName(cell.Button, summary);
                cell.Button.ToolTip = summary;
            }

            if (filteringProject)
            {
                var mSum = proj.Summarize(selectedProjectKey, monthStartKey, monthEndKey);
                string projLabel = ProjectProjection.DisplayLabel(book, selectedProjectKey);
                Element<TextBlock>("MonthHours").Text = Duration(mSum.WorkTicks, false);
                Element<TextBlock>("MonthRest").Text = projLabel + " · 本月活跃 " + mSum.ActiveDays + " 天";
                Element<TextBlock>("MonthTrees").Text = "参与 " + mSum.ParticipatedTrees + " 棵树" +
                    (mSum.CoCultivatedTrees > 0 ? "（含共同培育 " + mSum.CoCultivatedTrees + " 棵）" : "");

                var barSummary = Element<TextBlock>("CalendarProjectSummary");
                if (barSummary != null)
                {
                    barSummary.Text = "本月 " + Duration(mSum.WorkTicks, false) + " · 活跃 " + mSum.ActiveDays + " 天 · 参与 " + mSum.ParticipatedTrees + " 棵" +
                        (mSum.CoCultivatedTrees > 0 ? "（共同 " + mSum.CoCultivatedTrees + "）" : "");
                }
            }
            else
            {
                Element<TextBlock>("MonthHours").Text = Duration(monthTicks, false);
                Element<TextBlock>("MonthRest").Text = restCoverage ? "已记录休息 " + Duration(monthRest, false) : "休息时长未记录";
                Element<TextBlock>("MonthTrees").Text = "共种下 " + monthTrees + " 棵树";
                var barSummary = Element<TextBlock>("CalendarProjectSummary");
                if (barSummary != null && proj != null)
                    barSummary.Text = "本月全林 " + Duration(monthTicks, false) + " · " + monthTrees + " 棵树";
            }

            var calConflicts = Element<Button>("CalendarProjectConflicts");
            if (calConflicts != null)
            {
                bool showConf = proj != null && proj.ProjectConflicts.Count > 0;
                calConflicts.Visibility = showConf ? Visibility.Visible : Visibility.Collapsed;
                if (showConf) calConflicts.Content = "核对重叠（" + proj.ProjectConflicts.Count + "）";
            }

            Element<TextBlock>("DayHeading").Text = selectedDay.ToString("M月d日") + " · " + Weekdays[WeekdayIndex(selectedDay)];
            var planning=Element<Button>("DayPlanner");
            var names=Element<TextBlock>("DayPlannerNames");
            planning.Visibility=PlansOnDay!=null && selectedDay>=PlanPeriod.First && selectedDay<=PlanPeriod.Last ? Visibility.Visible:Visibility.Collapsed;
            if (planning.Visibility==Visibility.Visible)
            {
                var due=PlansOnDay(selectedDay,selectedProjectKey);
                planning.Content=DisplayLanguage.Enabled?"Plans  ›":due.Count==0?"＋ 计划":"计划 "+due.Count+"  ›";
                names.Visibility=due.Count>0?Visibility.Visible:Visibility.Collapsed;
                names.Text=String.Join("\n",due.Take(3).Select(s=>"·  "+s));
                names.ToolTip=String.Join("\n",due.Take(12));
            }
            else names.Visibility=Visibility.Collapsed;
            Element<TextBlock>("DayHours").Text = "工作 " + Duration(stats.OnDay(selectedDay), false);
            Element<TextBlock>("DayRest").Text = selectedDay > today ? "休息 —" : stats.HasRestCoverage(selectedDay) ?
                "已记录休息 " + Duration(stats.RestOnDay(selectedDay), false) : "休息时长未记录";
            ArrangeCalendarStats();

            DrawSelectedDayProjectCard(book, proj, filteringProject);
            DrawWorkHours();
            Element<Button>("ExportMonth").Content = "导出 " + month.Month + " 月";

            string selKey = LocalFiles.Day(selectedDay);
            if (filteringProject)
            {
                var dSum = proj.Summarize(selectedProjectKey, selKey, selKey);
                for (int i = 0; i < categoryTimes.Length; i++) categoryTimes[i].Text = Duration(dSum.CategoryTicks[i], true);
                Element<TextBlock>("DayTrees").Text = "当日参与 " + dSum.ParticipatedTrees + " 棵树" +
                    (dSum.CoCultivatedTrees > 0 ? "（共同 " + dSum.CoCultivatedTrees + "）" : "");
                var selSpecies = new int[speciesRows.Length];
                foreach (var t in proj.Trees)
                {
                    if (t.Day != selKey) continue;
                    if (t.Shares.Any(s => s.Ticks > 0 && String.Equals(s.ProjectKey, selectedProjectKey, StringComparison.Ordinal)))
                        if (t.Species >= 0 && t.Species < selSpecies.Length) selSpecies[t.Species]++;
                }
                for (int i = 0; i < speciesRows.Length; i++)
                {
                    speciesRows[i].Visibility = selSpecies[i] > 0 ? Visibility.Visible : Visibility.Collapsed;
                    speciesCounts[i].Text = selSpecies[i] + " 棵";
                }
            }
            else
            {
                for (int i = 0; i < categoryTimes.Length; i++) categoryTimes[i].Text = Duration(stats.CategoryOnDay(selectedDay, i), true);
                Element<TextBlock>("DayTrees").Text = "当日种下 " + stats.TreesOnDay(selectedDay) + " 棵树";
                for (int i = 0; i < speciesRows.Length; i++)
                {
                    int count = stats.SpeciesOnDay(selectedDay, i);
                    speciesRows[i].Visibility = count > 0 ? Visibility.Visible : Visibility.Collapsed;
                    speciesCounts[i].Text = count + " 棵";
                }
            }

            var replayBtn = Element<Button>("DayReplayInWalk");
            Element<Button>("EditDayTrees").Visibility = TreeLabelsRequested != null && selectedDay <= today &&
                speciesRows.Any(s => s.Visibility == Visibility.Visible) ? Visibility.Visible : Visibility.Collapsed;
            if (replayBtn != null)
            {
                bool canReplay = !filteringProject && walkProjectRequested != null &&
                    (stats.TreeCount > 0 || stats.OnDay(selectedDay) > 0);
                replayBtn.Visibility = canReplay ? Visibility.Visible : Visibility.Collapsed;
            }
        }

        void DrawSelectedDayProjectCard(ProjectBook book, ProjectionResult proj, bool filteringProject)
        {
            var card = Element<Border>("DayProjectCard");
            if (card == null) return;
            if (!filteringProject || proj == null)
            {
                card.Visibility = Visibility.Collapsed;
                return;
            }
            card.Visibility = Visibility.Visible;
            string selKey = LocalFiles.Day(selectedDay);
            var dSum = proj.Summarize(selectedProjectKey, selKey, selKey);
            string label = ProjectProjection.DisplayLabel(book, selectedProjectKey);
            Element<TextBlock>("DayProjectHeading").Text = label;
            Element<TextBlock>("DayProjectHeading").ToolTip = label;
            Element<TextBlock>("DayProjectStats").Text = "当日有效工时 " + Duration(dSum.WorkTicks, false) +
                "  ·  参与 " + dSum.ParticipatedTrees + " 棵" +
                (dSum.CoCultivatedTrees > 0 ? "（含共同培育 " + dSum.CoCultivatedTrees + " 棵）" : "");

            var notes = new List<string>();
            if (dSum.WorkTicks > 0 && dSum.ParticipatedTrees == 0)
                notes.Add("当日新成树 0 棵；树苗进度属于全林（当前全林余量 " + Duration(proj.GlobalCarryTicks, true) + "，不可按树数反算分钟）。");
            bool hasUnknownShare = proj.Trees.Any(t => t.Day == selKey &&
                t.Shares.Any(s => s.Ticks > 0 && String.Equals(s.ProjectKey, selectedProjectKey, StringComparison.Ordinal)) &&
                t.Shares.Any(s => s.Ticks > 0 && (s.ProjectKey == ProjectProjection.UncategorizedKey || s.ProjectKey == ProjectProjection.UnknownKey)));
            if (hasUnknownShare && ProjectProjection.IsKnownProjectKey(selectedProjectKey))
                notes.Add("当日参与的树中另有未归类／未知时间。");
            if (proj.MidnightCarryDays.Contains(selKey))
                notes.Add("当日末段满额于次日 00:00 成树，当日工时仍记在今天。");
            var noteBlock = Element<TextBlock>("DayProjectNote");
            noteBlock.Text = String.Join(" ", notes);
            noteBlock.Visibility = notes.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
        }
    }
}
