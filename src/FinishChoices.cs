// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        sealed class FinishOptions
        {
            internal StackPanel Alternatives;
            internal Action Resize;
            internal double Extra
            {
                get
                {
                    if (Alternatives.Visibility != Visibility.Visible) return 0;
                    Alternatives.Measure(new Size(370, Double.PositiveInfinity));
                    return Math.Ceiling(Alternatives.DesiredSize.Height);
                }
            }
        }

        // 从迷你窗、角落提醒进入补记时，用户已经主动选择完整窗口。
        void ExpandBreakReminder(bool offerBreak)
        {
            bool paused = offerBreak && (autoBreakDueUtc.HasValue || autoBreakPopup != null);
            if (autoBreakDueUtc.HasValue)
                pausedBufferSeconds = Math.Max(1, Math.Min(AutoBreakBufferSeconds, (autoBreakDueUtc.Value - DateTime.UtcNow).TotalSeconds));
            CancelAutoBreakBuffer();
            autoBreakPendingBuild = paused;
            PresentReminder(offerBreak, false);
            if (paused) CancelAutoBreakBuffer("已暂停自动休息");
            ExtraReminderTick(DateTime.UtcNow);
        }

        StackPanel RestFirstChoices(Window host, FinishOptions options, bool canContinue, bool countdown)
        {
            var body = new StackPanel();
            if (countdown) body.Children.Add(CreateAutoBreakBanner(host, false));
            int minutes = PlannedBreakMinutes();
            bool longBreak = IsLongBreakPlanned();
            bool canDelay = CanDelayBreak();
            if (settings.BreakDelayCount > 0)
            {
                body.Children.Add(new TextBlock
                {
                    Name = "BreakDelayNotice",
                    Text = BreakDelayNoticeText(),
                    FontSize = 12,
                    FontWeight = FontWeights.SemiBold,
                    Foreground = Color(canDelay ? "#7A6434" : "#8D5333"),
                    TextAlignment = TextAlignment.Center,
                    TextWrapping = TextWrapping.Wrap,
                    Margin = new Thickness(0, 0, 0, 8)
                });
            }
            var primary = new UniformGrid { Rows = 1 };
            var rest = new Button { Name = "FinishRestNow", Style = (Style)window.FindResource("PrimaryButton"),
                Height = 46, Content = PlannedBreakLabel() + " " + minutes + " 分钟", Margin = new Thickness(0, 0, 5, 0) };
            var delay = new Button { Name = "FinishWaitFive", Style = (Style)window.FindResource("SoftButton"),
                Height = 46, Content = BreakDelayButtonText(5), FontSize = settings.BreakDelayCount > 0 ? 12.5 : 14, Margin = new Thickness(5, 0, 0, 0),
                IsEnabled = canDelay,
                ToolTip = canDelay
                    ? "先等 5 分钟再提醒，此间不计工时或休息" + (settings.BreakDelayCount > 0 ? "（" + BreakDelayNoticeText() + "）" : "")
                    : BreakDelayNoticeText() };
            Func<bool> current = () => host == reminder && settings.PendingReminder && engine.State == RunState.Completed && !engine.IsBreak;
            rest.Click += delegate { if (current()) BeginBreakSession(minutes, longBreak); };
            delay.Click += delegate { if (current() && CanDelayBreak()) DelayBreak(5); };
            primary.Children.Add(rest); primary.Children.Add(delay); body.Children.Add(primary);
            var secondary = new WrapPanel { HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 7, 0, 2) };
            var links = (Style)window.FindResource("HistoryAction");
            bool showExercise = coachHost.TrainingEnabled && settings.EnsureProjectBook().Flags.CoachEnabled;
            if (showExercise)
            {
                var exercise = new Button {
                    Name = "FinishExercise", Content = "去锻炼", Style = links, FontSize = 12,
                    Padding = new Thickness(9, 6, 9, 6), FontWeight = FontWeights.SemiBold,
                    Background = (System.Windows.Media.Brush)window.FindResource("FT.Selected"),
                    ToolTip = "开始 " + minutes + " 分钟休息，选择动作或请教练安排。不会自动播放"
                };
                exercise.Click += delegate { if (current()) StartRestChoice(minutes, longBreak, true); };
                secondary.Children.Add(exercise);
            }
            var other = new Button { Name = "OtherRestChoices", Style = links, Content = "其他时长  ﹀", FontSize = 12, Padding = new Thickness(9, 6, 9, 6) };
            var skip = new Button { Name = "SkipThisBreak", Style = links, Content = "暂不休息", FontSize = 12, Padding = other.Padding };
            skip.Click += delegate { if (current()) Acknowledge(); };
            secondary.Children.Add(other); secondary.Children.Add(skip);
            if (canContinue)
            {
                secondary.Children.Add(ExtendFocusButton(host));
                var next = ContinueRoundButton(host, showExercise ? "继续下一轮" : "直接开始下一轮");
                next.Style = links; next.FontSize = 12; next.Padding = other.Padding;
                secondary.Children.Add(next);
                var another = new Button { Name = "FinishStartAnother", Style = links, Content = showExercise ? "换任务开工" : "结束并开始另一项",
                    FontSize = 12, Padding = other.Padding,
                    ToolTip = "完整保留本轮记录且不强制额外休息，直接切换到新任务或新项目开始下一轮" };
                System.Windows.Automation.AutomationProperties.SetName(another, "结束并开始另一项");
                another.Click += delegate
                {
                    if (!current()) return;
                    PauseAutoBreakForEditing();
                    OpenSwitchTaskDialog(host);
                };
                secondary.Children.Add(another);
            }
            body.Children.Add(secondary);
            var alternatives = options.Alternatives = new StackPanel { Name = "OtherDurations", Visibility = Visibility.Collapsed, Margin = new Thickness(0, 4, 0, 7) };
            alternatives.Children.Add(ChoiceRow(BreakDurationChoicesForPicker(minutes),
                "休息 {0} 分钟", "休息{0}分钟", null, false, 35,
                m => { if (current()) BeginBreakSession(m, longBreak && m >= settings.EffectiveLongBreakMinutes); }));
            if (canDelay)
            {
                string delayTip = "{0} 分钟后重新提醒" + (settings.BreakDelayCount > 0 ? "（" + BreakDelayNoticeText() + "）" : "");
                var later = ChoiceRow(BreakDelayMinuteChoices.Where(m => m != 5).ToArray(),
                    "{0} 分钟后", "延时{0}分钟后休息", delayTip, false, 35, m => { if (current() && CanDelayBreak()) DelayBreak(m); });
                later.Margin = new Thickness(0, 6, 0, 0);
                alternatives.Children.Add(later);
            }
            body.Children.Add(alternatives);
            other.Click += delegate
            {
                if (!current()) return;
                PauseAutoBreakForEditing();
                bool show = alternatives.Visibility != Visibility.Visible;
                alternatives.Visibility = show ? Visibility.Visible : Visibility.Collapsed;
                other.Content = show ? "收起时长  ︿" : "其他时长  ﹀";
                options.Resize();
            };
            return body;
        }

        static void FitFinishPopup(Window popup, Grid content, double height)
        {
            Rect area = WindowWorkArea(popup);
            popup.Height = Math.Min(height, Math.Max(1, area.Height - 12));
            if (popup.IsVisible) popup.Top = Math.Max(area.Top, Math.Min(popup.Top, area.Bottom - popup.Height));
            content.MinHeight = Math.Max(0, popup.Height - 48);
        }
    }
}
