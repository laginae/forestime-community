// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;

namespace Forestime
{
    public sealed partial class JournalPages
    {
        static readonly string[] Seasons = { "跟随季节", "春日", "盛夏", "金秋", "冬雪" };
        static readonly string[] Lights = { "跟随时间", "清晨", "白天", "黄昏", "夜晚" };
        static readonly string[] Guests = { "", "小鹿", "白兔", "萤火虫" };
        internal Action<int, int> SceneChanged;
        internal Action<DateTime> TreeRequested;
        internal Action<DateTime, string, int> TreeLabelsRequested;
        internal Func<IEnumerable<TaskEntry>> AllTasks;
        readonly ImageSource[] crowns = new ImageSource[4];
        readonly ImageSource bud = GroveArt.Bud();
        int seasonIndex, lightIndex, currentSeason, currentLight;
        int previousGuest = -1, growthSlot = -1;
        bool creatingScene, currentRaised;
        string dayLinksKey;

        internal static int SeasonAt(DateTime date) { return date.Month < 3 || date.Month == 12 ? 4 : date.Month / 3; }
        internal static int LightAt(int hour)
        {
            return hour < 5 || hour >= 19 ? 4 : hour < 8 ? 1 : hour < 17 ? 2 : 3;
        }

        void WireScenery()
        {
            var seasons = Element<ComboBox>("GroveSeason");
            var lights = Element<ComboBox>("GroveLight");
            seasons.ItemsSource = Seasons; lights.ItemsSource = Lights;
            seasons.SelectedIndex = lights.SelectedIndex = 0;
            SelectionChangedEventHandler change = delegate
            {
                if (creatingScene || seasons.SelectedIndex < 0 || lights.SelectedIndex < 0) return;
                seasonIndex = seasons.SelectedIndex; lightIndex = lights.SelectedIndex;
                if (SceneChanged != null) SceneChanged(seasonIndex, lightIndex);
                if (today != default(DateTime)) DrawPlot();
            };
            seasons.SelectionChanged += change; lights.SelectionChanged += change;
            Element<Expander>("ViewDayTasks").Expanded += delegate { DrawDayLinks(stats.WorkOnClock(selectedDay)); };
        }

        internal void SetScene(int season, int light)
        {
            creatingScene = true;
            Element<ComboBox>("GroveSeason").SelectedIndex = seasonIndex = season;
            Element<ComboBox>("GroveLight").SelectedIndex = lightIndex = light;
            creatingScene = false;
            if (today != default(DateTime)) DrawPlot();
        }

        bool NeedsNewScene(DateTime date)
        {
            return currentRaised != raised || currentSeason != (seasonIndex == 0 ? SeasonAt(date) : seasonIndex) ||
                currentLight != (lightIndex == 0 ? LightAt(DateTime.Now.Hour) : lightIndex);
        }

        void EnsureScene()
        {
            if (!NeedsNewScene(today)) return;
            currentSeason = seasonIndex == 0 ? SeasonAt(today) : seasonIndex;
            currentLight = lightIndex == 0 ? LightAt(DateTime.Now.Hour) : lightIndex;
            currentRaised = raised; drawnPlot = -1; previousGuest = -1;
            var art = new GroveArt(currentSeason, currentLight, raised);
            Element<Image>(raised ? "RaisedScene" : "FlatScene").Source = art.Backdrop();
            for (int i = 0; i < crowns.Length; i++) crowns[i] = art.Crown(TreeIcon(i), i);
        }

        void ShowGuest(int total, int plot)
        {
            // 只改变林中偶遇的客人，不写入种树数和图鉴里程碑。
            int visitor = total == 0 ? 0 : currentLight >= 3 ? 3 :
                (today.DayOfYear + plot + total + currentSeason) % 3;
            if (visitor == previousGuest) return;
            previousGuest = visitor;
            var guest = Element<Image>("SeasonGuest");
            var scene = Element<TextBlock>("SceneLabel");
            scene.Text = Seasons[currentSeason] + " · " + Lights[currentLight] + (visitor == 0 ? "" : "    偶遇" + Guests[visitor]);
            var detail = Element<TextBlock>("WildGuestText");
            detail.Text = visitor == 0 ? "白天偶遇小鹿或白兔，傍晚和夜晚可见萤火虫。" :
                "这片林地遇到了" + Guests[visitor] + "。";
            guest.Visibility = visitor == 0 ? Visibility.Collapsed : Visibility.Visible;
            if (visitor == 0) return;
            guest.Source = GroveArt.Guest(visitor);
            guest.ToolTip = "林间偶遇 · " + Guests[visitor];
            AutomationProperties.SetName(guest, (string)guest.ToolTip);
            double scale = raised ? .82 : 1;
            guest.Width = (visitor == 1 ? 42 : visitor == 2 ? 29 : 92) * scale;
            guest.Height = (visitor == 1 ? 44 : visitor == 2 ? 31 : 53) * scale;
            Canvas.SetLeft(guest, raised ? (visitor == 3 ? 222 : 231) : (visitor == 3 ? 344 : 363));
            Canvas.SetTop(guest, (raised ? 170 : 224) - guest.Height);
        }

        void GrowSapling(int plot, int count)
        {
            var sprout = Element<Image>("GrowingTree");
            double progress = stats.TreeProgressTicks / (double)WorkStatistics.TreeTicks;
            bool visible = stats.Category != WorkStatistics.Untracked && progress > 0 && plot == LastPlot;
            sprout.Visibility = visible ? Visibility.Visible : Visibility.Collapsed;
            var badge = Element<Border>("GrowthBadge");
            badge.Visibility = sprout.Visibility;
            if (!visible) { growthSlot = -1; return; }
            int species = stats.SpeciesFor(stats.Category);
            Point spot = count < TreesPerPlot ? (raised ? TerraceSpots : PlantingSpots)[count] :
                (raised ? new Point(282, 178) : new Point(277, 223));
            double mature = raised ? 51 + (spot.Y - 80) * .30 : 64 + (spot.Y - 145) * .39;
            sprout.Source = progress < .37 ? bud : crowns[species];
            double h = progress < .37 ? 12 + progress * 32 : mature * (.21 + .70 * progress);
            sprout.Width = progress < .37 ? h : h * .785;
            sprout.Height = h;
            Canvas.SetLeft(sprout, spot.X - sprout.Width * .5);
            Canvas.SetTop(sprout, spot.Y - h * .93);
            int percent = (int)(100 * progress);
            Canvas.SetLeft(badge, Math.Max(7, Math.Min(485, spot.X - 34)));
            Canvas.SetTop(badge, Math.Min(235, spot.Y + 3));
            if (growthSlot != percent * 4 + species)
            {
                growthSlot = percent * 4 + species;
                Element<TextBlock>("GrowthPercent").Text = "生长 " + percent + "%";
                string title = "生长中 · " + WorkStatistics.SpeciesNames[species] + " · " + percent + "%（尚未计入棵数）";
                AutomationProperties.SetName(sprout, title); sprout.ToolTip = title;
            }
        }

        void MakeTreeLink(Image image, PlantedTree tree, int index)
        {
            DateTime date;
            if (!DateTime.TryParseExact(tree.Day, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date)) return;
            image.Focusable = true;
            image.Cursor = Cursors.Hand;
            image.ToolTip = image.ToolTip + "\n点开回看这一天的工作";
            AutomationProperties.SetHelpText(image, "按回车查看种植当天的工作");
            Action open = delegate
            {
                if (TreeRequested != null) TreeRequested(date);
                else ShowTreeDay(date);
            };
            image.MouseLeftButtonUp += delegate (object s, MouseButtonEventArgs e) { e.Handled = true; open(); };
            Action adjust = delegate {
                if (TreeLabelsRequested != null && index >= 0 && index < stats.TreeCount && stats.TreeAt(index) == tree)
                    TreeLabelsRequested(date, null, index);
            };
            if (TreeLabelsRequested != null)
            {
                image.ToolTip += "\n右键调整标签，或按 Shift + F10";
                AutomationProperties.SetHelpText(image, "回车回顾当天工作，Shift + F10 调整标签");
                image.MouseRightButtonUp += delegate(object s, MouseButtonEventArgs e) { e.Handled = true; adjust(); };
            }
            image.KeyDown += delegate (object s, KeyEventArgs e)
            {
                if (e.Key == Key.Apps || e.Key == Key.F10 && Keyboard.Modifiers == ModifierKeys.Shift) { e.Handled = true; adjust(); return; }
                if (e.Key == Key.Enter || e.Key == Key.Space) { e.Handled = true; open(); }
            };
            image.Tag = date;
        }

        internal void ShowTreeDay(DateTime date)
        {
            calendarContent=CalendarContent.Stats;calendarScale=PlanScale.Month;
            selectedDay = date.Date; month = MonthOf(selectedDay);
            selectedHour = null; dayLinksKey = null;
            Show(true, DateTime.Today);
            Element<Expander>("ViewDayTasks").IsExpanded = true;
            Element<ScrollViewer>("DayDetails").ScrollToHome();
        }

        void DrawDayLinks(DayWorkView day)
        {
            if (!Element<Expander>("ViewDayTasks").IsExpanded) return;
            var ids = new HashSet<string>(day.Periods.Where(p => !String.IsNullOrEmpty(p.TaskId)).Select(p => p.TaskId));
            var list = AllTasks == null ? new List<TaskEntry>() : AllTasks().Where(e => e.Mode != TimerMode.Alarm &&
                (e.Started.Date == selectedDay || ids.Contains(e.Id))).OrderBy(e => e.Started).ToList();
            string signature = selectedDay.Ticks + ":" + String.Join("|", list.Select(e => e.Id + ":" + e.Title + ":" + e.StatusName));
            if (dayLinksKey == signature) return;
            dayLinksKey = signature;
            var panel = Element<StackPanel>("DayTaskLinks");
            panel.Children.Clear();
            if (list.Count == 0)
                panel.Children.Add(Label("当天没有可打开的任务记录。", 12, Muted));
            foreach (var entry in list)
            {
                string start = entry.Started.Date == selectedDay ? entry.Started.ToString("HH:mm") : "跨日";
                var link = new Button { Style = (Style)View.FindResource("JournalButton"), Margin = new Thickness(0, 1, 0, 2),
                    HorizontalContentAlignment = HorizontalAlignment.Left, Padding = new Thickness(7, 5, 7, 5), ToolTip = entry.Title,
                    Content = new TextBlock { Text = start + "   " + entry.Title, TextTrimming = TextTrimming.CharacterEllipsis } };
                link.Click += delegate
                {
                    var active = FindTask == null ? null : FindTask(entry.Id);
                    if (active != null && TaskRequested != null) TaskRequested(active);
                };
                panel.Children.Add(link);
            }
        }
    }
}
