// SPDX-License-Identifier: MPL-2.0
using System;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;
using System.Windows.Media;

namespace Forestime
{
    // 使用主窗口的配色与控件样式。正文可滚动，底部操作与保存状态保持可见。
    internal sealed class ToolPane
    {
        internal static void CloseLinked(Window parent,Action<Exception> failure)
        {
            WindowLifetime.Close(parent,failure);
        }

        internal static int Ask(Window main, string title, string message, string[] choices, int primaryIndex = 0)
        {
            var pane = new ToolPane(main, title, 430, 260);
            pane.View.ResizeMode = ResizeMode.NoResize;
            pane.View.WindowStartupLocation = (main != null && main.IsVisible) ? WindowStartupLocation.CenterOwner : WindowStartupLocation.CenterScreen;
            if (main != null && main.IsVisible) pane.View.Owner = main;
            var text = Label(message ?? "", false);
            text.FontSize = 14;
            text.LineHeight = 23;
            text.Foreground = Paint("#355541");
            pane.Body.Children.Add(text);
            int picked = -1;
            for (int i = 0; i < choices.Length; i++)
            {
                int idx = i;
                pane.Button(pane.Actions, choices[i], delegate { picked = idx; pane.View.Close(); }, i == primaryIndex);
            }
            pane.View.PreviewKeyDown += delegate(object s, System.Windows.Input.KeyEventArgs e)
            {
                if (e.Key == System.Windows.Input.Key.Escape) { e.Handled = true; pane.View.Close(); }
            };
            if (DisplayLanguage.Enabled) DisplayLanguage.Apply(pane.View);
            pane.View.ShowDialog();
            return picked;
        }
        internal readonly Window View;
        internal readonly StackPanel Body, Actions;
        internal readonly TextBlock Status;
        internal ToolPane(Window main, string title, int width, int height, FrameworkElement fillingEditor = null)
        {
            View = new Window
            {
                Title = (DisplayLanguage.Enabled ? "Forestime · " : "森时 · ") + title,
                Width = width,
                Height = height,
                MinWidth = Math.Min(width, 420),
                MinHeight = Math.Min(height, 330),
                FontFamily = new FontFamily("Microsoft YaHei UI"),
                FontSize = 13,
                Foreground = Paint("#355541"),
                Background = Paint("#F4F5EE"),
                Icon = main.Icon,
                WindowStartupLocation = WindowStartupLocation.CenterScreen,
                Language = XmlLanguage.GetLanguage(DisplayLanguage.Enabled ? "en-US" : "zh-CN")
            };
            View.Resources.MergedDictionaries.Add(main.Resources);
            WindowLifetime.Attach(main,View);
            View.SourceInitialized += delegate { UiTheme.PolishWindow(View); };
            var area = SystemParameters.WorkArea;
            View.Height = Math.Min(height, Math.Max(330, area.Height - 32));
            View.Width = Math.Min(width, Math.Max(420, area.Width - 32));
            var root = new DockPanel
            {
                Margin = new Thickness(18, 13, 18, 14)
            };
            View.Content = new Border
            {
                Background = View.Background,
                Child = root
            };
            var titleBar = new TextBlock
            {
                Text = title,
                FontSize = 22,
                FontWeight = FontWeights.SemiBold,
                Margin = new Thickness(0, 0, 0, 10)
            };
            if (fillingEditor == null)
            {
                DockPanel.SetDock(titleBar, Dock.Top);
                root.Children.Add(titleBar);
            }
            var bottom = new StackPanel();
            DockPanel.SetDock(bottom, Dock.Bottom);
            root.Children.Add(bottom);
            Status = Label("", false);
            bottom.Children.Add(Status);
            Actions = new StackPanel
            {
                Orientation = Orientation.Horizontal
            };
            bottom.Children.Add(Actions);
            Body = new StackPanel();
            if (fillingEditor != null)
            {
                // 便签的正文自行滚动，始终占满标题与操作栏之间的空间。
                DockPanel.SetDock(Body, Dock.Top);
                root.Children.Add(Body);
                root.Children.Add(fillingEditor);
            }
            else root.Children.Add(new Border { Background = Paint("#FCFDF9"), CornerRadius = new CornerRadius(12), BorderThickness = new Thickness(1), BorderBrush = Paint("#DDE5D6"), Padding = new Thickness(13, 9, 13, 11), Child = new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled, Content = Body } });
        }

        static Brush Paint(string color)
        {
            return UiTheme.Paint(color);
        }

        internal static TextBlock Label(string value, bool strong)
        {
            return new TextBlock
            {
                Text = value,
                TextWrapping = TextWrapping.Wrap,
                FontSize = strong ? 14 : 12,
                Foreground = Paint(strong ? "#365541" : "#677A65"),
                FontWeight = strong ? FontWeights.SemiBold : FontWeights.Normal,
                Margin = new Thickness(0, 5, 0, 4)
            };
        }

        internal TextBox Field(Panel panel, string title, string value, bool multiline)
        {
            panel.Children.Add(Label(title, true));
            var box = new TextBox
            {
                Text = value ?? "",
                Style = (Style)View.FindResource("Field"),
                Height = multiline ? 57 : 32,
                Padding = new Thickness(8, 4, 8, 4),
                VerticalContentAlignment = multiline ? VerticalAlignment.Top : VerticalAlignment.Center,
                AcceptsReturn = multiline,
                TextWrapping = multiline ? TextWrapping.Wrap : TextWrapping.NoWrap,
                VerticalScrollBarVisibility = multiline ? ScrollBarVisibility.Auto : ScrollBarVisibility.Hidden
            };
            System.Windows.Automation.AutomationProperties.SetName(box, title);
            panel.Children.Add(box);
            return box;
        }

        internal Button Button(Panel target, string title, Action run, bool primary)
        {
            var button = new Button
            {
                Content = title,
                Style = (Style)View.FindResource(primary ? "PrimaryButton" : "SoftButton"),
                Padding = new Thickness(10, 6, 10, 6),
                Margin = new Thickness(0, 3, 6, 3),
                HorizontalAlignment = HorizontalAlignment.Left
            };
            button.Click += delegate
            {
                run();
            };
            target.Children.Add(button);
            return button;
        }

        internal static WrapPanel Row(Panel parent)
        {
            var row = new WrapPanel
            {
                Margin = new Thickness(0, 2, 0, 2)
            };
            parent.Children.Add(row);
            return row;
        }

        internal static CheckBox Check(Panel parent, string text, bool value)
        {
            var check = new CheckBox
            {
                Content = text,
                IsChecked = value,
                Margin = new Thickness(0, 5, 10, 5)
            };
            parent.Children.Add(check);
            return check;
        }

        internal static DatePicker Date(Panel parent, string label, DateTime date)
        {
            parent.Children.Add(Label(label, false));
            var picker = new DatePicker
            {
                SelectedDate = date,
                Width = 144,
                Margin = new Thickness(5, 1, 10, 1)
            };
            picker.SetResourceReference(FrameworkElement.StyleProperty, "DiaryDatePicker");
            System.Windows.Automation.AutomationProperties.SetName(picker, label);
            parent.Children.Add(picker);
            return picker;
        }

        internal static ComboBox Choices(Panel parent, string label, string[] values, int index)
        {
            var combo = new ComboBox
            {
                ItemsSource = values,
                SelectedIndex = index,
                MinWidth = 108,
                Height = 30,
                HorizontalAlignment = HorizontalAlignment.Left,
                Margin = new Thickness(0, 4, 8, 4),
                VerticalContentAlignment = VerticalAlignment.Center
            };
            System.Windows.Automation.AutomationProperties.SetName(combo, label);
            combo.SetResourceReference(FrameworkElement.StyleProperty, "WorkPicker");
            parent.Children.Add(combo);
            return combo;
        }

        internal static int Minute(string text)
        {
            TimeSpan time;
            if (!TimeSpan.TryParseExact((text ?? "").Trim(), new[] { @"h\:mm", @"hh\:mm" }, CultureInfo.InvariantCulture, out time) || time.TotalHours >= 24)
                throw new ArgumentException("请用 24 小时制填写时间，例如 09:30。");
            return (int)time.TotalMinutes;
        }
    }
}
