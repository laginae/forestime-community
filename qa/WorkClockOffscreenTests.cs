// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using Forestime;

static partial class JournalOffscreenTests
{
    static void CheckGroupedHours(Grid page, string size)
    {
        var chart = E<Grid>(page, "WorkHoursChart");
        var groups = E<UniformGrid>(page, "WorkHourGroups");
        var hours = E<UniformGrid>(page, "WorkHours");
        string[] labels = { "凌晨", "上午", "下午", "晚上" };
        bool aligned = groups.Rows == 4 && hours.Rows == 4 && hours.Columns == 6 && groups.Children.Count == 4 && hours.Children.Count == 24;
        string detail = "";
        for (int row = 0; aligned && row < 4; row++)
        {
            var title = (TextBlock)groups.Children[row];
            var first = (Button)hours.Children[row * 6];
            var last = (Button)hours.Children[row * 6 + 5];
            Point titleAt = title.TranslatePoint(new Point(), chart);
            Point firstAt = first.TranslatePoint(new Point(), chart);
            Point lastAt = last.TranslatePoint(new Point(), chart);
            aligned = title.Text == labels[row] && title.ActualWidth <= groups.ActualWidth &&
                Math.Abs(titleAt.Y + title.ActualHeight / 2 - firstAt.Y - first.ActualHeight / 2) < 1 &&
                titleAt.X + title.ActualWidth <= firstAt.X + 0.000001 && lastAt.X + last.ActualWidth <= chart.ActualWidth + .1 && first.ActualWidth >= 20;
            if (!aligned) detail = String.Format(" (row {0}: label {1}/{2}, centers {3}/{4}, gap {5}, right {6}/{7}, cell {8})",
                row, title.ActualWidth, groups.ActualWidth, titleAt.Y + title.ActualHeight / 2, firstAt.Y + first.ActualHeight / 2,
                firstAt.X - titleAt.X - title.ActualWidth, lastAt.X + last.ActualWidth, chart.ActualWidth, first.ActualWidth);
        }
        Check(aligned, "the four named time groups align with six readable hourly cells at " + size + detail);
        bool ordered = true;
        for (int hour = 0; hour < 24; hour++)
        {
            var cell = (Button)hours.Children[hour];
            ordered &= ((TextBlock)cell.Content).Text == hour.ToString("00") &&
                cell.ToolTip.ToString().StartsWith(hour.ToString("00") + ":00–" + (hour + 1).ToString("00") + ":00");
        }
        Check(ordered, "all hourly labels and tooltips preserve chronological order at " + size);
    }

    static SavedState ClockState(bool incomplete)
    {
        var state = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        state.Notebook.Enabled = true;
        DateTime day = DateTime.Today;
        string date = day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var offset = TimeZoneInfo.Local.GetUtcOffset(day.AddHours(9));
        Func<int, int, DateTimeOffset> at = (hour, minute) => new DateTimeOffset(day.AddHours(hour).AddMinutes(minute), offset);
        var old = new LegacyWorkDay { Work = new[] { 0L, 0L, 0L, TimeSpan.FromMinutes(50).Ticks + TimeSpan.FromSeconds(3).Ticks } };
        old.Trees.Add(new PlantedTree { Day = date, Category = 3, Species = 3 });
        old.Trees.Add(new PlantedTree { Day = date, Category = 3, Species = 3 });
        var timeline = state.Work.Timeline = new WorkTimeline(); timeline.Legacy[date] = old;
        if (!incomplete)
            state.Notebook.Entries.Add(new TaskEntry { Id = Guid.NewGuid().ToString("N"), Mode = TimerMode.Countdown,
                StartCategory = 3, Started = at(8, 50), Ended = at(8, 55), WorkTicks = TimeSpan.FromSeconds(3).Ticks, Outcome = NoteOutcome.EndedEarly });
        state.Notebook.Entries.Add(new TaskEntry { Id = Guid.NewGuid().ToString("N"), Mode = TimerMode.Countdown, StartCategory = 3, ReviewCategory = 1,
            Started = at(9, 0), Ended = at(9, 25), WorkTicks = TimeSpan.FromMinutes(25).Ticks, Outcome = NoteOutcome.Finished });
        state.Notebook.Entries.Add(new TaskEntry { Id = Guid.NewGuid().ToString("N"), Mode = TimerMode.Countdown, StartCategory = 3, ReviewCategory = 1,
            Started = at(9, 40), Ended = at(10, 5), WorkTicks = TimeSpan.FromMinutes(25).Ticks, Outcome = NoteOutcome.Finished });
        string id = Guid.NewGuid().ToString("N");
        timeline.Spans[id] = new WorkSpan { Id = id, Day = date, EndDay = date, Start = at(12, 5).UtcDateTime.Ticks,
            End = at(12, 25).UtcDateTime.Ticks, Category = 2, Species = 2 };
        return state;
    }

    static void WorkClockWindows(Application app, string output)
    {
        WithController(app, Path.Combine(output, "work-clock"), ClockState(false), delegate(DesktopController owner, Window main, StateStore store)
        {
            SavedState recovered = store.Load();
            string day = DateTime.Today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            Check(recovered.Work.Timeline.Legacy[day].Tasks != null && recovered.Work.Trees.Count(t => t.Day == day && t.Species == 1) == 2 &&
                recovered.Work.Timeline.Legacy[day].Trees.All(t => t.Species == 3), "startup recovers both matching old trees while retaining the original baseline");
            Page(main, "ForestNav"); Grid page = Journal(main);
            var grove = E<Canvas>(page, "GroveTrees");
            Check(grove.Children.OfType<Image>().Count(i => AutomationProperties.GetName(i).Contains("橡树")) == 2, "the forest initially draws the recovered tree species");
            Page(main, "CalendarNav");
            var cells = E<UniformGrid>(page, "WorkHours");
            Check(cells.Children.Count == 24 && ((Button)cells.Children[9]).ToolTip.ToString().Contains("45 分") &&
                ((Button)cells.Children[10]).ToolTip.ToString().Contains("5 分") && ((Button)cells.Children[12]).ToolTip.ToString().Contains("20 分"),
                "the daily heatmap displays the recorded work in the correct hours");
            Check(((SolidColorBrush)((Button)cells.Children[9]).Background).Color != ((SolidColorBrush)((Button)cells.Children[0]).Background).Color &&
                E<TextBlock>(page, "WorkHoursHint").Text.Contains("3 秒"), "heatmap intensity and the unlocated legacy remainder are visible");
            E<Expander>(page, "WorkPeriodsExpander").IsExpanded = true;
            var rows = E<StackPanel>(page, "WorkPeriods").Children.OfType<TextBlock>().Select(t => t.Text).ToArray();
            Check(rows.Any(t => t.Contains("09:00–09:25") && t.Contains("事务工作")) &&
                rows.Any(t => t.Contains("09:40–10:05") && t.Contains("事务工作")) && rows.Any(t => t.Contains("12:05–12:25") && t.Contains("学习提升")),
                "the expandable list shows the exact recoverable task intervals and recorded work");
            Render(main, Path.Combine(output, "work-clock.png"));
            CheckGroupedHours(page, "normal size");
            main.Width = 960; main.Height = 770;
            Render(main, Path.Combine(output, "work-clock-small.png"));
            CheckGroupedHours(page, "small size");
            Page(main, "NotesNav");
            E<ListBox>(main, "NoteList").SelectedIndex = 0;
            E<ComboBox>(main, "NoteCategory").SelectedIndex = 2;
            Page(main, "ForestNav");
            Check(grove.Children.OfType<Image>().Count(i => AutomationProperties.GetName(i).Contains("橡树")) == 1 &&
                grove.Children.OfType<Image>().Count(i => AutomationProperties.GetName(i).Contains("银杏")) == 1,
                "changing type redraws the existing forest even when its tree count is unchanged");
            Click(E<Button>(page, "TodayGrove"));
            Check(grove.Children.OfType<Image>().Count(i => AutomationProperties.GetName(i).Contains("橡树")) == 1 &&
                grove.Children.OfType<Image>().Count(i => AutomationProperties.GetName(i).Contains("银杏")) == 1,
                "today's grove reflects the corrected types immediately");
            Page(main, "CalendarNav");
            rows = E<StackPanel>(page, "WorkPeriods").Children.OfType<TextBlock>().Select(t => t.Text).ToArray();
            Check(rows.Any(t => t.Contains("09:40–10:05") && t.Contains("学习提升")), "the same edit refreshes the time chart label");
            Click(E<Button>(page, "ReviewButton")); Click(E<Button>(page, "RequestReset")); Click(E<Button>(page, "ConfirmReset"));
            Click(E<Button>(page, "ReviewButton"));
            Check(((Button)cells.Children[9]).ToolTip.ToString().Contains("0 分钟") &&
                E<StackPanel>(page, "WorkPeriods").Children.OfType<TextBlock>().Single().Text.Contains("没有"), "clearing history clears the chart and its details");
        });
        WithController(app, Path.Combine(output, "work-clock-incomplete"), ClockState(true), delegate(DesktopController owner, Window main, StateStore store)
        {
            Page(main, "CalendarNav"); Grid page = Journal(main);
            var cells = E<UniformGrid>(page, "WorkHours");
            Check(((Button)cells.Children[9]).ToolTip.ToString().Contains("0 分钟") && ((Button)cells.Children[12]).ToolTip.ToString().Contains("20 分") &&
                E<TextBlock>(page, "WorkHoursHint").Text.Contains("旧记录缺少具体时段"), "unmatched old work remains unlocated while later recorded work is displayed");
        });
    }

    static void TodayGroveControls()
    {
        DateTime today = DateTime.Today;
        var records = new WorkRecords();
        foreach (int offset in new[] { -1, 0, 1 })
        {
            int count = offset == -1 ? 5 : 15;
            string day = today.AddDays(offset).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            records.Days[day] = new[] { count * WorkStatistics.TreeTicks, 0L, 0L, 0L };
            for (int i = 0; i < count; i++) records.Trees.Add(new PlantedTree { Day = day, Category = (i % 4), Species = (i % 4) });
        }
        var pages = new JournalPages(new WorkStatistics(records, TimeZoneInfo.Local), delegate { });
        pages.Show(false, today);
        var view = pages.View;
        var trees = E<Canvas>(view, "GroveTrees");
        Check(E<TextBlock>(view, "PlantedCount").Text.Contains("35 棵") && trees.Children.Count == 11,
            "the original all-time grove remains the initial view");
        Click(E<Button>(view, "TodayGrove"));
        string todayKey = today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        Check(E<TextBlock>(view, "PlantedCount").Text == "今日 15 棵" && trees.Children.Count == 3 &&
            trees.Children.OfType<Image>().All(i => AutomationProperties.GetName(i).Contains(todayKey)),
            "today's grove filters the actual planting day and shows the latest page");
        Click(E<Button>(view, "PrevPlot"));
        Check(trees.Children.Count == 12 && E<TextBlock>(view, "PlotRange").Text == "第 1–12 棵", "today's grove supports multiple pages");
        Click(E<Button>(view, "AllGrove")); Click(E<Button>(view, "PrevPlot"));
        Click(E<Button>(view, "TodayGrove"));
        Check(trees.Children.Count == 12 && E<TextBlock>(view, "PlantedCount").Text == "今日 15 棵", "each grove view keeps its own page");
        pages.Refresh(today.AddDays(1));
        string tomorrow = today.AddDays(1).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        Check(trees.Children.Count == 3 && trees.Children.OfType<Image>().All(i => AutomationProperties.GetName(i).Contains(tomorrow)),
            "crossing midnight refreshes today's grove even when its tree count is unchanged");
        pages.Refresh(today.AddDays(2));
        Check(trees.Children.Count == 0 && E<TextBlock>(view, "PlantedCount").Text == "今日 0 棵" &&
            E<Border>(view, "TodayGroveEmpty").Visibility == Visibility.Visible && E<Grid>(view, "PlotNavigation").Visibility == Visibility.Collapsed,
            "an empty day shows a gentle empty state rather than previous trees");
        Click(E<Button>(view, "AllGrove"));
        Check(E<Border>(view, "TodayGroveEmpty").Visibility == Visibility.Collapsed && E<TextBlock>(view, "PlantedCount").Text.Contains("35 棵"),
            "switching back preserves the full grove");
        ScopedVisitors();
    }

    static void ScopedVisitors()
    {
        var start = new DateTime(2026, 11, 1);
        var counts = new[] { 0, 1, 3, 4, 4, 11, 12, 13 };
        var records = new WorkRecords();
        for (int i = 0; i < counts.Length; i++)
        {
            string day = start.AddDays(i).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            var hours = new long[4]; hours[i % 4] = counts[i] * WorkStatistics.TreeTicks;
            records.Days.Add(day, hours);
            for (int n = 0; n < counts[i]; n++) records.Trees.Add(new PlantedTree { Day = day, Category = i % 4, Species = i % 4 });
        }
        var journal = new JournalPages(new WorkStatistics(records, TimeZoneInfo.Utc), delegate { });
        journal.Show(false, start);
        Grid view = journal.View;
        Click(E<Button>(view, "TodayGrove")); Click(E<Button>(view, "AlbumButton"));
        var gallery = E<StackPanel>(view, "VisitorAlbum");
        var species = E<UniformGrid>(view, "SpeciesAlbum");
        var names = new[] { "VisitButterfly", "VisitBird", "VisitSquirrel" };
        var thresholds = new[] { 1, 4, 12 };
        for (int i = 0; i < counts.Length; i++)
        {
            journal.Refresh(start.AddDays(i));
            Click(E<Button>(view, i % 2 == 0 ? "FlatGrove" : "RaisedGrove"));
            Check(E<TextBlock>(view,"CollectionCount").Text.Contains(counts[i] == 0 ? "0 / 4" : "1 / 4") &&
                Enumerable.Range(0,4).All(s => Visuals<TextBlock>(species.Children[s]).Any(t => t.Text ==
                (counts[i] > 0 && s == i % 4 ? "已种 " + counts[i] + " 棵" : "尚未种下"))),
                "planting date determines each species, including midnight with unchanged count " + i);
            for (int k = 0; k < thresholds.Length; k++)
            {
                bool seen = counts[i] >= thresholds[k];
                Check(E<Image>(view,names[k]).Visibility == (seen ? Visibility.Visible : Visibility.Collapsed) &&
                    Visuals<TextBlock>(gallery.Children[k]).Any(t => t.Text == (seen ? "今日已来访" : "再种 " + (thresholds[k] - counts[i]) + " 棵相遇")),
                    "daily visitors in scene and guide use the same threshold " + i + "/" + k);
            }
        }
        Click(E<Button>(view, "PrevPlot"));
        Check(E<Image>(view, "VisitSquirrel").Visibility == Visibility.Visible && E<Canvas>(view, "GroveTrees").Children.Count == 12,
            "visits depend on all trees in the selected day, regardless of plot page");
        Click(E<Button>(view, "AllGrove"));
        Check(E<TextBlock>(view,"WeekPanelTitle").Text == "林地图鉴" && E<TextBlock>(view,"CollectionCount").Text.Contains("4 / 4") &&
            Enumerable.Range(0,3).All(k=>Visuals<TextBlock>(gallery.Children[k]).Any(t=>t.Text=="已经来访")), "all-time gallery restores historical species and visitors");
        journal.Refresh(start.AddDays(8));
        Click(E<Button>(view, "TodayGrove"));
        Check(E<TextBlock>(view,"WeekPanelTitle").Text == "今日图鉴" && E<Border>(view,"TodayGroveEmpty").Visibility == Visibility.Visible &&
            names.All(name => E<Image>(view,name).Visibility == Visibility.Collapsed), "empty next day opens without yesterday's visitors");
    }
}
