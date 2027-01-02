// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Animation;
using Microsoft.Win32;

namespace Forestime
{
    // 资源按用途取色。各窗口共用同一套画笔，切换外观不会重建计时器或编辑控件。
    internal static class UiTheme
    {
        internal const int NightThemeIndex = 2;
        internal static readonly string[] Names = { "晨雾绿", "暖米白", "夜间森林", "晴山雾蓝" };
        static readonly string[] Roles = ("Canvas Paper Panel Soft Field Selected Line Edge Ink Text Muted Primary OnPrimary Leaf Arc Track ClockTop ClockBottom Alert WarnSurface " +
            "Heat0 Heat1 Heat2 Heat3 Heat4 HeatInk HeatBright HoverSoft HoverPrimary CloseHover CloseInk ShadowColor").Split(' ');
        static readonly string[][] Palettes = {
            ("F1F4EE FFFFFF F9FBF6 EDF3E9 F5F8F2 DCEBD7 E1E8DD 8CA983 254438 3D5E49 59725E 36664E FFFFFF 668D60 789B6B E6EEE1 FBFCF7 EDF5E7 904F35 F9F1E5 " +
             "FFFFFF EDF5E8 D4E9CF B1D3AE 86B589 204336 264C36 E2ECE0 2D5843 EBD5CF 8D3B2E 223A2E").Split(' '),
            ("F5F0E8 FFFEF9 FBF8F1 F2EDE0 F9F5EC EAE0C9 E9E0CF AC9169 453F30 5C543D 79684F 76603D FFFFFF 937948 A38C5D EBE3D0 FFFDF6 F8EFDC 904730 F9E9D7 " +
             "FFFEF9 F8F1DC F1E4BD E3CF98 C5AB68 453416 4D361B EAE2D0 665233 EED4CA 8A392C 443622").Split(' '),
            ("14221E 1D3029 1B2C26 293F35 23372F 345441 374F43 6D977C E6F3E8 C8E1D0 A6C5AE 9ACBAD 102B20 96C296 97C794 374F40 223B30 294435 F3BD91 463932 " +
             "1D3029 243C32 305540 3C6950 4B805D E8F7EA E7FFEC 324D40 AED8BE 5A3533 F4B4AA 060D0B").Split(' '),
            ("EFF3F6 FFFFFF F7FAFC E9F0F6 F3F7FA D5E5F2 DCE5EE 84A3BD 223A4E 39536A 5F768A 355E7D FFFFFF 5A87A8 6B96B5 E1EBF2 FAFCFE EBF2F8 9B5238 FBF2E9 " +
             "FFFFFF EAF2F8 CFE2F0 A5C7E0 76A6C9 1E374C 23435C DEE9F2 2B4F6B EDD6D1 8E3A2E 1D3244").Split(' ')
        };
        static readonly Dictionary<string, SolidColorBrush> brushes = new Dictionary<string, SolidColorBrush>();
        static bool motionEnabled;
        internal static Func<bool> ReadSystemDarkMode = DetectSystemDarkMode;
        internal static bool IsDark { get { return Index == NightThemeIndex; } }

        [DllImport("dwmapi.dll", PreserveSig = true)]
        static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

        static UiTheme()
        {
            EventManager.RegisterClassHandler(typeof(Button), UIElement.MouseEnterEvent, new System.Windows.Input.MouseEventHandler(
                delegate (object sender, System.Windows.Input.MouseEventArgs e)
                {
                    var button = (Button)sender;
                    if (!motionEnabled || !button.IsEnabled || !button.IsVisible || !SystemParameters.ClientAreaAnimation) return;
                    button.BeginAnimation(UIElement.OpacityProperty, new DoubleAnimation(.90, 1, TimeSpan.FromMilliseconds(115))
                        { FillBehavior = FillBehavior.Stop });
                }));
            EventManager.RegisterClassHandler(typeof(CheckBox), ToggleButton.CheckedEvent, new RoutedEventHandler(
                delegate (object sender, RoutedEventArgs e) { AnimateToggle(sender as CheckBox, true); }));
            EventManager.RegisterClassHandler(typeof(CheckBox), ToggleButton.UncheckedEvent, new RoutedEventHandler(
                delegate (object sender, RoutedEventArgs e) { AnimateToggle(sender as CheckBox, false); }));
        }

        static void AnimateToggle(CheckBox box, bool isChecked)
        {
            if (box == null || !motionEnabled || !box.IsLoaded || !box.IsVisible || !SystemParameters.ClientAreaAnimation) return;
            var template = box.Template;
            if (template == null) return;
            var thumb = template.FindName("thumb", box) as FrameworkElement;
            var shift = thumb == null ? null : thumb.RenderTransform as TranslateTransform;
            if (shift == null) return;
            var anim = new DoubleAnimation(isChecked ? -19 : 19, 0, TimeSpan.FromMilliseconds(135))
            {
                EasingFunction = new CubicEase { EasingMode = EasingMode.EaseOut },
                FillBehavior = FillBehavior.Stop
            };
            shift.BeginAnimation(TranslateTransform.XProperty, anim);
        }

        internal static bool SystemUsesDarkMode()
        {
            try { return ReadSystemDarkMode != null && ReadSystemDarkMode(); }
            catch { return false; }
        }

        static bool DetectSystemDarkMode()
        {
            try
            {
                object value = Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "AppsUseLightTheme", 1);
                return value is int && (int)value == 0;
            }
            catch { return false; }
        }

        internal static void PolishWindow(Window target)
        {
            if (target == null) return;
            if (DisplayLanguage.Enabled) DisplayLanguage.Apply(target);
            if (target.AllowsTransparency) return;
            try
            {
                IntPtr hwnd = new WindowInteropHelper(target).Handle;
                if (hwnd == IntPtr.Zero) return;
                int dark = IsDark ? 1 : 0;
                if (DwmSetWindowAttribute(hwnd, 20, ref dark, sizeof(int)) != 0)
                    DwmSetWindowAttribute(hwnd, 19, ref dark, sizeof(int));
                int corner = 2; // DWMWCP_ROUND on Windows 11
                DwmSetWindowAttribute(hwnd, 33, ref corner, sizeof(int));
            }
            catch { }
        }

        internal static void Motion(bool enabled) { motionEnabled = enabled; }
        static int selected = -1;
        internal static int Index { get { return Math.Max(0, selected); } }
        internal static Brush Get(string role)
        {
            SolidColorBrush brush;
            if (!brushes.TryGetValue(role, out brush))
            {
                int index = Array.IndexOf(Roles, role);
                if (index < 0) throw new ArgumentException("未知颜色 " + role);
                brushes[role] = brush = new SolidColorBrush(Parse(Palettes[Index][index]));
            }
            return brush;
        }
        internal static Brush Sample(int palette, int slot) { return new SolidColorBrush(Parse(Palettes[palette][slot])); }
        static Color Parse(string value) { return (Color)ColorConverter.ConvertFromString("#" + value); }

        internal static void Apply(Application app, int index)
        {
            if (index < 0 || index >= Names.Length) index = 0;
            selected = index;
            for (int i = 0; i < Roles.Length; i++)
            {
                string role = Roles[i];
                var brush = (SolidColorBrush)Get(role);
                var value = Parse(Palettes[index][i]);
                if (brush.IsFrozen) brushes[role] = brush = new SolidColorBrush(value);
                else brush.Color = value;
                // WPF 可将字典里的画笔设为只读，代码创建的控件需要保留可更新的实例。
                app.Resources["FT." + role] = brush.Clone();
                if (role == "ClockTop" || role == "ClockBottom" || role == "ShadowColor")
                    app.Resources["FT." + role + "Color"] = value;
            }
            app.Resources["FT.ShadowOpacity"] = index == NightThemeIndex ? 0.24 : 0.055;
            if (app != null && app.Windows != null)
            {
                foreach (Window w in app.Windows) PolishWindow(w);
            }
        }

        internal static Brush Paint(string hex)
        {
            switch (hex)
            {
                case "#F4F5EE": return Get("Canvas");
                case "#FCFDF9": case "#FFFFFF": return Get("Paper");
                case "#F7F9F1": case "#F8FAF4": return Get("Panel");
                case "#F6F8F1": case "#F0F4EB": return Get("Field");
                case "#DCE8CE": case "#E7F0DD": case "#E4EDD9": return Get("Selected");
                case "#EEF2E9": case "#EAF0E2": case "#EFF4EA": case "#E8F0E1": case "#E6EBE0": return Get("Soft");
                case "#D7CAA6": case "#CFA072": case "#BDD0AE": case "#A7BDA5": case "#75956E": return Get("Edge");
                case "#CFDCC1": case "#E5EADD": case "#DDE5D6": case "#C4D4B7": case "#CAD9BC": case "#DCE4D4": return Get("Line");
                case "#E3ECDC": case "#E4ECE0": case "#DFE9D9": return Get("Track");
                case "#BECBB2": case "#7D9C71": case "#739668": return Get("Arc");
                case "#70986A": return Get("Leaf");
                case "#FBF9F1": case "#FDF6EC": case "#F2EEDC": return Get("WarnSurface");
                case "#995D42": case "#8D5333": case "#AE7259": case "#9A8B59": case "#B9AA78": case "#7A6434": return Get("Alert");
                case "#29473D": case "#294F3F": case "#325947": case "#345B45": case "#365541": case "#365940":
                case "#355541": case "#334B3B": case "#394F41": case "#395B48": return Get("Ink");
                case "#5D745E": case "#6E826D": case "#869881": case "#798D77": case "#6D7765": case "#7C897B":
                case "#6C865C": case "#6C806D": case "#7B8972": case "#8C9C7C": case "#5F7954": case "#738763": case "#A0AA92":
                case "#99A38E": case "#667B64": case "#869580": case "#8B9984": case "#677A65": return Get("Muted");
                default: return Get("Text");
            }
        }
    }

    public sealed partial class DesktopController
    {
        ToolPane appearancePane;
        static readonly string[] LayoutNames = { "自适应", "纯时间", "极简文字", "背诵" };
        System.Windows.Forms.ToolStripMenuItem[] miniLayouts;
        bool bindingAppearance;

        void WireAppearance()
        {
            C<Button>("LightButton").Click += delegate { OpenLight(); };
            C<Button>("Appearance").Click += delegate { OpenAppearance(); };
            SystemEvents.UserPreferenceChanged += OnSystemPreferenceChanged;
            foreach (string name in new[] { "TimerNav","PlannerNav","ForestNav","CalendarNav","NotesNav","DiaryNav" })
            {
                string target = name;
                C<RadioButton>(name).Checked += delegate
                {
                    FrameworkElement page = target == "TimerNav" ? (FrameworkElement)C<Grid>("TimerPage") :
                        target == "PlannerNav" ? (FrameworkElement)C<Border>("PlannerPage") :
                        target == "NotesNav" ? C<Grid>("NotesPage") : target == "DiaryNav" ? C<Grid>("DiaryLibraryPage") :
                        (FrameworkElement)C<ContentControl>("JournalHost");
                    if (window.IsVisible && !settings.ReduceMotion && SystemParameters.ClientAreaAnimation)
                        page.BeginAnimation(UIElement.OpacityProperty, new DoubleAnimation(0.84, 1, TimeSpan.FromMilliseconds(145))
                            { FillBehavior = FillBehavior.Stop });
                };
            }
        }

        void OnSystemPreferenceChanged(object sender, UserPreferenceChangedEventArgs e)
        {
            if (disposed || exiting || !settings.AutoTheme) return;
            if (e.Category == UserPreferenceCategory.General || e.Category == UserPreferenceCategory.Color)
                Dispatch(SyncThemeFromSystem);
        }

        int EffectiveThemeIndex()
        {
            if (!settings.AutoTheme) return settings.ThemeIndex;
            if (UiTheme.SystemUsesDarkMode()) return UiTheme.NightThemeIndex;
            return settings.ThemeIndex == UiTheme.NightThemeIndex ? 0 : settings.ThemeIndex;
        }

        void SyncThemeFromSystem()
        {
            if (disposed || exiting || !settings.AutoTheme) return;
            int resolved = EffectiveThemeIndex();
            if (resolved == UiTheme.Index)
            {
                RefreshAppearanceControls();
                return;
            }
            UiTheme.Apply(app, resolved);NotifyPanelTheme();
            RefreshAppearanceControls();
            if (journal != null) journal.RefreshCategories();
            UpdateView();
        }

        void OpenAppearance()
        {
            if (appearancePane != null) { ShowTool(appearancePane, false); return; }
            var pane = appearancePane = new ToolPane(window, "外观与阅读", 516, 625);
            pane.View.Closed += delegate { appearancePane = null; };
            var body = pane.Body;
            LanguageSettings(pane);
            var lightRow=ToolPane.Row(body);
            pane.Button(lightRow,L("找功能与设置   Ctrl + K","Find settings   Ctrl + K"),OpenFinder,false).Name="AppearanceFinder";
            pane.Button(lightRow,L("屏幕调光与色温…","Brightness & warmth…"),OpenLight,false).Name="AppearanceLight";
            body.Children.Add(ToolPane.Label("界面配色", true));
            var line = new UniformGrid { Rows = 1, Margin = new Thickness(0, 2, 0, 8) };
            body.Children.Add(line);
            var swatchBorder = new SolidColorBrush(System.Windows.Media.Color.FromArgb(64, 128, 128, 128));
            swatchBorder.Freeze();
            for (int i = 0; i < UiTheme.Names.Length; i++)
            {
                int choice = i;
                var swatch = new StackPanel { HorizontalAlignment = HorizontalAlignment.Center };
                var colors = new UniformGrid { Rows = 1, Width = 69, Height = 16, Margin = new Thickness(0, 4, 0, 6) };
                foreach (var c in new[] { 0, 5, 11 })
                    colors.Children.Add(new Border
                    {
                        Background = UiTheme.Sample(i, c),
                        BorderBrush = swatchBorder,
                        BorderThickness = new Thickness(1),
                        CornerRadius = new CornerRadius(4),
                        Margin = new Thickness(1, 0, 1, 0)
                    });
                swatch.Children.Add(colors);
                swatch.Children.Add(new TextBlock { Text = UiTheme.Names[i], HorizontalAlignment = HorizontalAlignment.Center, FontSize = 12.5 });
                var pick = new Button { Name = "Theme" + i, Style = (Style)window.FindResource("SoftButton"), Content = swatch,
                    Margin = new Thickness(2, 2, 4, 2), Padding = new Thickness(4, 8, 4, 8), BorderThickness = new Thickness(1) };
                System.Windows.Automation.AutomationProperties.SetName(pick, UiTheme.Names[i]);
                pick.Click += delegate { ApplyTheme(choice); };
                line.Children.Add(pick);
            }
            var autoTheme = ToolPane.Check(body, "跟随系统深浅色自动切换", settings.AutoTheme);
            autoTheme.Name = "AutoThemeToggle";
            autoTheme.Click += delegate { SetAutoTheme(autoTheme.IsChecked == true); };
            var autoHint = ToolPane.Label("", false);
            autoHint.Name = "AutoThemeHint";
            autoHint.Margin = new Thickness(23, 0, 0, 8);
            body.Children.Add(autoHint);

            body.Children.Add(ToolPane.Label("迷你窗布局", true));
            var mode = ToolPane.Choices(body, "选择迷你窗布局", LayoutNames, settings.MiniLayout);
            mode.Name = "MiniLayoutPicker"; mode.Width = 170;
            var detail = ToolPane.Label("", false); detail.Name = "LayoutHint"; body.Children.Add(detail);
            mode.SelectionChanged += delegate { if (!bindingAppearance && mode.SelectedIndex >= 0) SetMiniLayout(mode.SelectedIndex); };
            var tools = ToolPane.Row(body);
            pane.Button(tools, "座右铭与轮播…", ShowMottoEditor, false);
            pane.Button(tools, "显示或收起迷你窗", ToggleMiniWidget, false);
            body.Children.Add(ToolPane.Label("动效", true));
            var reduce = ToolPane.Check(body, "减少动态效果", settings.ReduceMotion);
            reduce.Name = "ReduceMotion";
            reduce.Click += delegate
            {
                settings.ReduceMotion = reduce.IsChecked == true;
                UpdateMotion(); Save();
            };
            pane.Button(pane.Actions, "完成", pane.View.Close, true);
            RefreshAppearanceControls();
            ShowTool(pane, false);
        }

        void UpdateMotion()
        {
            UiTheme.Motion(!settings.ReduceMotion);
            if (journal != null) journal.ReduceMotion = settings.ReduceMotion;
        }

        void RefreshAppearanceControls()
        {
            if (appearancePane == null) return;
            var body = appearancePane.Body;
            int activeTheme = EffectiveThemeIndex();
            foreach (Button pick in body.Children.OfType<UniformGrid>().First().Children)
            {
                bool active = pick.Name == "Theme" + activeTheme;
                pick.BorderBrush = active ? UiTheme.Get("Leaf") : Brushes.Transparent;
                pick.Background = UiTheme.Get(active ? "Selected" : "Soft");
                System.Windows.Automation.AutomationProperties.SetItemStatus(pick, active ? "已选" : "");
            }
            bindingAppearance = true;
            body.Children.OfType<CheckBox>().First(c => c.Name == "AutoThemeToggle").IsChecked = settings.AutoTheme;
            body.Children.OfType<ComboBox>().First(c => c.Name == "MiniLayoutPicker").SelectedIndex = settings.MiniLayout;
            body.Children.OfType<CheckBox>().First(c => c.Name == "ReduceMotion").IsChecked = settings.ReduceMotion;
            bindingAppearance = false;
            int dayTheme = settings.ThemeIndex == UiTheme.NightThemeIndex ? 0 : settings.ThemeIndex;
            body.Children.OfType<TextBlock>().First(t => t.Name == "AutoThemeHint").Text = settings.AutoTheme
                ? "系统为深色时自动切换「夜间森林」，浅色时使用「" + UiTheme.Names[dayTheme] + "」。"
                : "开启后，系统进入深色模式时自动切换「夜间森林」，浅色时恢复所选浅色配色。";
            body.Children.OfType<TextBlock>().First(t => t.Name == "LayoutHint").Text =
                new[] { "随提醒、任务或阅读内容自动调整高度。", "平时只显示数字，移入鼠标可见控制按钮。轮播暂时停在当前页。",
                    "时间下方只显示一行文字，悬停可查看完整内容。", "放大正文，保留分组、轮播和前后翻页。任务名与座右铭可交替显示。" }[settings.MiniLayout];
            string themeLabel = settings.AutoTheme ? "跟随系统（当前：" + UiTheme.Names[activeTheme] + "）" : UiTheme.Names[activeTheme];
            appearancePane.Status.Text = themeLabel + "   ·   " + LayoutNames[settings.MiniLayout] + "   ·   仅本机";
        }

        void SetAutoTheme(bool enabled)
        {
            settings.AutoTheme = enabled;
            if (enabled && settings.ThemeIndex == UiTheme.NightThemeIndex)
                settings.ThemeIndex = 0;
            UiTheme.Apply(app, EffectiveThemeIndex());NotifyPanelTheme();
            RefreshAppearanceControls();
            if (journal != null) journal.RefreshCategories();
            UpdateView();
            if (!Save(store.Save) && appearancePane != null) appearancePane.Status.Text = "暂未写入磁盘，将重试。";
        }

        void NotifyPanelTheme()
        {
            if(desktopShown&&PresentTool==null)LightLink.SyncTone(UiTheme.IsDark);
        }

        void ApplyTheme(int index)
        {
            if (index < 0 || index >= UiTheme.Names.Length) return;
            settings.ThemeIndex = index;
            // 若手动选择与当前系统深浅相反的配色，自动退出跟随系统，确保点击立即生效。
            if (settings.AutoTheme)
            {
                bool systemDark = UiTheme.SystemUsesDarkMode();
                if (index == UiTheme.NightThemeIndex || systemDark)
                    settings.AutoTheme = false;
            }
            UiTheme.Apply(app, EffectiveThemeIndex());NotifyPanelTheme(); RefreshAppearanceControls();
            if (journal != null) journal.RefreshCategories();
            UpdateView();
            if (!Save(store.Save) && appearancePane != null) appearancePane.Status.Text = "暂未写入磁盘，将重试。";
        }

        void SetMiniLayout(int index)
        {
            if (index < 0 || index >= LayoutNames.Length) return;
            long step = CurrentReadingStep();
            settings.MiniSpirit = false;
            settings.MiniLayout = index; measuredMiniPlaylist = null;
            if (index == 3 && readingMode != MiniCaptionMode.Motto && readingMode != MiniCaptionMode.Alternating)
            {
                settings.MiniCaptionChoice = (int)MiniCaptionMode.Motto;
                if (mottoEditor != null) mottoEditor.SelectMode(MiniCaptionMode.Motto);
            }
            SetReadingStep(step);
            ApplyMiniAppearance(); SyncMiniAppearanceMenu(); RefreshAppearanceControls(); Save();
        }
    }

    public sealed partial class DesktopController
    {
        static NotePlacement NoteBounds(Rect bounds)
        {
            var result = new NotePlacement { Left = bounds.Left, Top = bounds.Top, Width = bounds.Width, Height = bounds.Height };
            return result.Valid ? result : null;
        }

        Rect VisibleNoteArea(NotePlacement value)
        {
            // 记录坐标是 WPF 逻辑单位；断开外接屏后回到可用工作区。
            var dpi = VisualTreeHelper.GetDpi(window);
            var target = new Rect(value.Left, value.Top, value.Width, value.Height);
            Rect best = WindowWorkArea(window);
            double area = 0;
            foreach (var screen in System.Windows.Forms.Screen.AllScreens)
            {
                var pixels = screen.WorkingArea;
                var bounds = new Rect(pixels.X / dpi.DpiScaleX, pixels.Y / dpi.DpiScaleY, pixels.Width / dpi.DpiScaleX, pixels.Height / dpi.DpiScaleY);
                Rect intersection = Rect.Intersect(target, bounds);
                if (intersection.IsEmpty || intersection.Width * intersection.Height <= area) continue;
                area = intersection.Width * intersection.Height;
                best = bounds;
            }
            double w = Math.Min(best.Width, value.Width), h = Math.Min(best.Height, value.Height);
            return new Rect(Math.Max(best.Left, Math.Min(best.Right - w, value.Left)), Math.Max(best.Top, Math.Min(best.Bottom - h, value.Top)), w, h);
        }

        void RememberNoteWindow(Window note, bool draft)
        {
            var saved = draft ? settings.StickyWindow : settings.IdeaEditorWindow;
            if (saved != null && saved.Valid)
            {
                var r = VisibleNoteArea(saved);
                note.WindowStartupLocation = WindowStartupLocation.Manual;
                note.Width = r.Width; note.Height = r.Height; note.Left = r.Left; note.Top = r.Top;
            }
            Action capture = delegate
            {
                if (disposed || exiting || note.WindowState != WindowState.Normal) return;
                if (Double.IsNaN(note.Left) || Double.IsNaN(note.Top)) return;
                var p = NoteBounds(new Rect(note.Left, note.Top, note.Width, note.Height));
                if (p == null) return;
                if (draft) settings.StickyWindow = p;
                else settings.IdeaEditorWindow = p;
                dirty = true;
            };
            note.LocationChanged += delegate { capture(); };
            note.SizeChanged += delegate { capture(); };
            note.Closing += delegate { capture(); if (dirty && !disposed && !exiting) Save(); };
        }

        void RememberMiniIdea()
        {
            if (!miniIdeaOpen || mini == null) return;
            var value = miniIdeaRestore ?? new Rect(mini.Left, mini.Top, mini.Width, mini.Height);
            var p = NoteBounds(value);
            if (p != null) { settings.MiniNoteWindow = p; dirty = true; }
        }
    }
}
