// SPDX-License-Identifier: MPL-2.0
using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;

namespace Forestime
{
    internal sealed class MottoEditor
    {
        internal static readonly string[] ModeNames = { "自动提示", "座右铭", "任务名", "任务名与座右铭交替" };
        readonly MottoPreferences draft;
        readonly Func<string> taskCaption, automaticCaption;
        readonly Func<MottoPreferences, MiniCaptionMode, bool> save;
        readonly Stopwatch previewClock = new Stopwatch();
        MottoPlayback preview;
        long previewOffset;
        bool binding;
        public Window View { get; private set; }
        MottoGroup Group { get { return draft.Groups[draft.SelectedGroup]; } }
        MiniCaptionMode Mode { get { return (MiniCaptionMode)C<ComboBox>("CaptionMode").SelectedIndex; } }
        T C<T>(string name) where T : FrameworkElement { return (T)View.FindName(name); }

        internal MottoEditor(Window main, MottoPreferences original, MiniCaptionMode mode, Func<string> taskCaption,
            Func<string> automaticCaption, Func<MottoPreferences, MiniCaptionMode, bool> save)
        {
            draft = original.Copy();
            this.taskCaption = taskCaption; this.automaticCaption = automaticCaption; this.save = save;
            using (Stream stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Forestime.MottoWindow.xaml"))
                View = (Window)XamlReader.Load(stream);
            View.Resources.MergedDictionaries.Add(main.Resources);
            View.SourceInitialized += delegate { UiTheme.PolishWindow(View); };
            View.Icon = main.Icon;

            C<ComboBox>("CaptionMode").ItemsSource = ModeNames;
            SelectMode(mode);
            C<ComboBox>("MottoOrderBox").ItemsSource = new[] { "固定显示", "当前分组循环", "全部分组循环" };
            C<ComboBox>("MottoOrderBox").SelectedIndex = draft.Order;
            C<TextBox>("MottoSeconds").Text = draft.Seconds.ToString(CultureInfo.InvariantCulture);
            C<ListBox>("MottoGroups").ItemsSource = draft.Groups;
            C<ListBox>("MottoGroups").SelectionChanged += delegate
            {
                int i = C<ListBox>("MottoGroups").SelectedIndex;
                if (binding || i < 0) return;
                draft.SelectedGroup = i;
                ShowGroup();
            };
            C<TextBox>("GroupNameBox").TextChanged += delegate
            {
                if (!binding) Group.Name = C<TextBox>("GroupNameBox").Text;
            };
            C<TextBox>("MottoLines").TextChanged += delegate
            {
                if (binding) return;
                Group.ReplaceText(C<TextBox>("MottoLines").Text);
                binding = true; ShowLineChoices(); binding = false;
                RestartPreview();
            };
            C<ComboBox>("FirstMotto").SelectionChanged += delegate
            {
                int i = C<ComboBox>("FirstMotto").SelectedIndex;
                if (binding || i < 0) return;
                Group.FirstLine = Group.PairLines ? i * 2 : i; RestartPreview();
            };
            C<CheckBox>("PairMottoLines").Click += delegate
            {
                Group.PairLines = C<CheckBox>("PairMottoLines").IsChecked == true;
                binding = true; ShowLineChoices(); binding = false;
                RestartPreview();
            };
            C<ComboBox>("CaptionMode").SelectionChanged += delegate { RestartPreview(); };
            C<ComboBox>("MottoOrderBox").SelectionChanged += delegate
            {
                draft.Order = C<ComboBox>("MottoOrderBox").SelectedIndex; RestartPreview();
            };
            C<TextBox>("MottoSeconds").TextChanged += delegate { RestartPreview(); };
            C<Button>("AddGroup").Click += delegate
            {
                int suffix = draft.Groups.Count + 1;
                string name = "分组 " + suffix;
                while (draft.Groups.Any(g => g.Name == name)) name = "分组 " + (++suffix);
                draft.Groups.Add(new MottoGroup { Name = name });
                SelectGroup(draft.Groups.Count - 1);
                if (View.IsVisible) { C<TextBox>("GroupNameBox").Focus(); C<TextBox>("GroupNameBox").SelectAll(); }
            };
            C<Button>("YangmingGroup").Click += delegate
            {
                int index = draft.SelectYangming();
                SelectGroup(index);
                if (Mode != MiniCaptionMode.Alternating) SelectMode(MiniCaptionMode.Motto);
                C<ComboBox>("MottoOrderBox").SelectedIndex = draft.Order;
                RestartPreview();
            };
            C<Button>("RemoveGroup").Click += delegate
            {
                int i = draft.SelectedGroup;
                draft.Groups.RemoveAt(i);
                if (draft.Groups.Count == 0) draft.Groups.Add(new MottoGroup { Name = "默认分组" });
                SelectGroup(Math.Min(i, draft.Groups.Count - 1));
            };
            C<Button>("GroupUp").Click += delegate { MoveGroup(-1); };
            C<Button>("GroupDown").Click += delegate { MoveGroup(1); };
            C<Button>("NextPreview").Click += delegate
            {
                previewOffset += preview.Step(previewClock.ElapsedMilliseconds) + 1;
                previewClock.Restart(); RefreshPreview();
            };
            C<Button>("SaveMottos").Click += delegate { Apply(); };
            C<Button>("CancelMottos").Click += delegate { View.Close(); };
            View.PreviewKeyDown += delegate(object sender, KeyEventArgs e)
            {
                if (e.Key == Key.Escape && !C<ComboBox>("CaptionMode").IsDropDownOpen && !C<ComboBox>("MottoOrderBox").IsDropDownOpen && !C<ComboBox>("FirstMotto").IsDropDownOpen)
                { View.Close(); e.Handled = true; }
            };
            SelectGroup(draft.SelectedGroup);
        }
        internal void SelectMode(MiniCaptionMode mode) { C<ComboBox>("CaptionMode").SelectedIndex = (int)mode; }
        void MoveGroup(int step)
        {
            int destination = draft.SelectedGroup + step;
            if (destination < 0 || destination >= draft.Groups.Count) return;
            MottoGroup group = Group;
            draft.Groups.RemoveAt(draft.SelectedGroup);
            draft.Groups.Insert(destination, group);
            SelectGroup(destination);
        }
        void SelectGroup(int index)
        {
            binding = true;
            ListBox groups = C<ListBox>("MottoGroups");
            draft.SelectedGroup = index;
            groups.Items.Refresh(); groups.SelectedIndex = index; groups.ScrollIntoView(Group);
            binding = false;
            ShowGroup();
        }
        void ShowGroup()
        {
            binding = true;
            C<TextBox>("GroupNameBox").Text = Group.Name;
            C<TextBox>("MottoLines").Text = String.Join(Environment.NewLine, Group.Lines);
            C<CheckBox>("PairMottoLines").IsChecked = Group.PairLines;
            C<Button>("GroupUp").IsEnabled = draft.SelectedGroup > 0;
            C<Button>("GroupDown").IsEnabled = draft.SelectedGroup + 1 < draft.Groups.Count;
            ShowLineChoices();
            binding = false;
            RestartPreview();
        }
        void ShowLineChoices()
        {
            ComboBox lines = C<ComboBox>("FirstMotto");
            lines.ItemsSource = Group.PairLines ? Group.Lines.Where((line, i) => i % 2 == 0).ToList() : Group.Lines;
            lines.SelectedIndex = Group.Lines.Count == 0 ? -1 : Group.FirstLine / (Group.PairLines ? 2 : 1);
            lines.IsEnabled = Group.Lines.Count > 0;
        }
        bool ReadSeconds()
        {
            int seconds;
            if (!Int32.TryParse(C<TextBox>("MottoSeconds").Text.Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out seconds) ||
                seconds < 1) return false;
            draft.Seconds = seconds;
            return true;
        }
        void RestartPreview()
        {
            if (binding) return;
            bool valid = ReadSeconds();
            bool usesInterval = Mode == MiniCaptionMode.Alternating || (Mode == MiniCaptionMode.Motto && draft.Order != (int)MottoOrder.Fixed);
            C<TextBox>("MottoSeconds").IsEnabled = usesInterval;
            C<TextBlock>("FirstLineLabel").Text = draft.Order == (int)MottoOrder.Fixed ? "固定显示" : Group.PairLines ? "从这一页开始" : "从这句开始";
            string message = "";
            if (usesInterval && !valid) message = "切换间隔请填正整数秒，例如 5。";
            else if (Mode == MiniCaptionMode.TaskName || Mode == MiniCaptionMode.Automatic) message = "选择「座右铭」或「任务名与座右铭交替」即可播放。";
            else if (Group.Lines.Count == 0 && (draft.Order != (int)MottoOrder.AllGroups || draft.Groups.All(g => g.Lines.Count == 0))) message = "没有可播放的句子，将显示默认座右铭。";
            C<TextBlock>("MottoStatus").Text = message;
            preview = new MottoPlayback(draft); previewOffset = 0; previewClock.Restart();
            C<Button>("NextPreview").IsEnabled = preview.Changes(Mode);
            RefreshPreview();
        }
        internal void RefreshPreview()
        {
            if (preview == null) return;
            long step = previewOffset + preview.Step(previewClock.ElapsedMilliseconds);
            string text = preview.At(Mode, step, MottoPlayback.UsesTaskName(Mode) ? taskCaption() : null,
                Mode == MiniCaptionMode.Automatic ? automaticCaption() : null);
            TextBlock block = C<TextBlock>("MottoPreview");
            if (block.Text != text) block.Text = text;
            bool isQuote = Mode == MiniCaptionMode.Motto || (Mode == MiniCaptionMode.Alternating && step % 2 == 1);
            string tip = isQuote ? YangmingReadings.WithSource(text) : text;
            if (!Equals(block.ToolTip, tip)) block.ToolTip = tip;
        }
        void Apply()
        {
            if (C<TextBox>("MottoSeconds").IsEnabled && !ReadSeconds())
            {
                C<TextBlock>("MottoStatus").Text = "请输入正整数秒再保存。";
                if (View.IsVisible) C<TextBox>("MottoSeconds").Focus();
                return;
            }
            MottoPreferences result = draft.Copy();
            result.Normalize();
            if (save(result, Mode)) View.Close();
            else C<TextBlock>("MottoStatus").Text = "设置未保存。修改仍在这里，可以重试。";
        }
    }
}
