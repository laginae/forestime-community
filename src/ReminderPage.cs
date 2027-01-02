// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        ToolPane reminderPane, duePane;
        Action refreshReminders;
        Action<string, bool> stageIdeaReminder;
        Action<string, DateTime?, bool> stagePlanReminder;
        ListBox dueList;
        string dueSignature;
        bool needOccurrenceCommit;
        bool switchingNoticeHost;
        Button groupDiaryButton;
        void AddCoincidentNotices(Window popup, ScrollViewer message, Action<bool> resize = null)
        {
            var original = (UIElement)message.Content;
            message.Content = null;
            var body = new StackPanel();
            body.Children.Add(original);
            message.Content = body;
            var other = new StackPanel
            {
                Visibility = Visibility.Collapsed
            };
            body.Children.Add(other);
            string previous = null;
            Action<List<ReminderOccurrence>, string> update = delegate (List<ReminderOccurrence> items, string day)
            {
                string signature = String.Join("|", items.Select(o => o.Id)) + "#" + day;
                if (signature == previous)
                    return;
                previous = signature;
                other.Children.Clear();
                other.Visibility = items.Count > 0 || day != null ? Visibility.Visible : Visibility.Collapsed;
                if (items.Count > 0)
                {
                    other.Children.Add(ToolPane.Label("同时到期的事项（" + items.Count + "）", true));
                    foreach (var o in items)
                        other.Children.Add(ToolPane.Label(o.ToString(), false));
                    var actions = ToolPane.Row(other);
                    foreach (bool defer in new[]
                    {
                        false,
                        true
                    }

                    )
                    {
                        bool later = defer;
                        var b = new Button
                        {
                            Content = later ? "事项延后 5 分钟" : "确认这些事项",
                            Style = (Style)window.FindResource("SoftButton"),
                            Padding = new Thickness(8, 4, 8, 4),
                            Margin = new Thickness(0, 2, 5, 2)
                        };
                        b.Click += delegate
                        {
                            if (!CommitOccurrences(items, later))
                                Feedback("事项暂未保存，请重试。", true);
                            ExtraReminderTick(DateTime.UtcNow);
                        };
                        actions.Children.Add(b);
                    }
                }

                if (day != null)
                {
                    var link = new Button
                    {
                        Content = "待写三行日志 · " + day,
                        Style = (Style)window.FindResource("HistoryAction")
                    };
                    link.Click += delegate
                    {
                        OpenDiaryLibrary(day);
                    };
                    other.Children.Add(link);
                }

                message.MaxHeight = other.Visibility == Visibility.Visible ? 240 : 135;
                if (resize != null) resize(other.Visibility == Visibility.Visible);
            };
            popup.Tag = update;
        }

        void OpenReminders()
        {
            if (reminderPane != null)
            {
                ShowTool(reminderPane, false);
                return;
            }

            var pane = reminderPane = new ToolPane(window, "提醒清单", 570, 675);
            var list = new ListBox
            {
                Height = 115,
                Margin = new Thickness(0, 3, 0, 3)
            };
            pane.Body.Children.Add(list);
            var ownership = ToolPane.Label("", false);
            pane.Body.Children.Add(ownership);
            string selected = null;
            bool binding = false;
            var title = pane.Field(pane.Body, "提醒事项", "", false);
            title.MaxLength = 300;
            var mode = ToolPane.Choices(pane.Body, "提醒方式", ExtraReminder.Names, 0);
            var dateRow = ToolPane.Row(pane.Body);
            var date = ToolPane.Date(dateRow, "日期", DateTime.Today);
            var at = pane.Field(pane.Body, "本地时刻", "09:00", false);
            var delay = pane.Field(pane.Body, "多少分钟后", "15", false);
            var week = ToolPane.Row(pane.Body);
            var checks = new[]
            {
                "一",
                "二",
                "三",
                "四",
                "五",
                "六",
                "日"
            }.Select(x => ToolPane.Check(week, "周" + x, false)).ToArray();
            Action layout = delegate
            {
                var k = (ReminderRepeat)mode.SelectedIndex;
                dateRow.Visibility = k == ReminderRepeat.AtDate ? Visibility.Visible : Visibility.Collapsed;
                ShowField(at, k != ReminderRepeat.AfterMinutes);
                ShowField(delay, k == ReminderRepeat.AfterMinutes);
                week.Visibility = k == ReminderRepeat.Weekly ? Visibility.Visible : Visibility.Collapsed;
            };
            mode.SelectionChanged += delegate
            {
                layout();
            };
            Func<string> calendarValue = delegate {
                DateTime parsed;
                if (DateTime.TryParse(date.Text, out parsed)) return LocalFiles.Day(parsed);
                return String.IsNullOrEmpty(date.Text) && date.SelectedDate.HasValue ? LocalFiles.Day(date.SelectedDate.Value) : date.Text;
            };
            Func<string> formValue = () => LocalFiles.Json(new[] { title.Text, mode.SelectedIndex.ToString(), calendarValue(),
                at.Text, delay.Text, String.Join("", checks.Select(x => x.IsChecked == true ? "1" : "0")) });
            string loadedForm = null;
            Action show = delegate
            {
                var book = settings.Reminders;
                ExtraReminder rule = null;
                if (selected != null)
                    book.Rules.TryGetValue(selected, out rule);
                if (rule == null)
                    selected = null;
                title.Text = rule == null ? "" : rule.Text;
                mode.SelectedIndex = rule == null ? 0 : (int)rule.Repeat;
                DateTime first = rule == null ? DateTime.Now.AddHours(1) : new DateTime(rule.FirstUtc, DateTimeKind.Utc).ToLocalTime();
                date.SelectedDate = first.Date;
                at.Text = rule != null && rule.Repeats ? (rule.Minute / 60).ToString("00") + ":" + (rule.Minute % 60).ToString("00") : first.ToString("HH:mm");
                delay.Text = rule == null ? "15" : Math.Max(1, Math.Ceiling((first - DateTime.Now).TotalMinutes)).ToString(CultureInfo.InvariantCulture);
                for (int i = 0; i < 7; i++)
                    checks[i].IsChecked = rule != null && (rule.WeekMask & (1 << i)) != 0;
                ReminderOwner owner;
                if (rule == null || !book.Owners.TryGetValue(rule.Id, out owner))
                    ownership.Text = "新提醒将由本机负责。";
                else
                {
                    bool mine = owner.Device == deviceId;
                    ownership.Text = "负责设备 · " + (mine ? "本机" : DeviceLabel(owner.Device));
                    if (book.Requests.Values.Any(x => x.Rule == rule.Id && x.Term == owner.Term))
                        ownership.Text += " · 待交接";
                    ReminderCursor cursor;
                    long next = book.Cursors.TryGetValue(rule.Id, out cursor) && cursor.Term == owner.Term && cursor.Revision == rule.Token ? cursor.Next : rule.FirstUtc;
                    ownership.Text += next > 0 ? "   ·   " + new DateTime(next, DateTimeKind.Utc).ToLocalTime().ToString("MM-dd HH:mm") : "   ·   已到期";
                }

                layout();
                loadedForm = formValue();
            };
            list.SelectionChanged += delegate
            {
                if (binding)
                    return;
                var r = list.SelectedItem as ExtraReminder;
                selected = r == null ? null : r.Id;
                show();
            };
            refreshReminders = delegate
            {
                binding = true;
                try
                {
                    list.ItemsSource = settings.Reminders.Rules.Values.OrderBy(r => r.FirstUtc).ThenBy(r => r.Text).ToList();
                    list.SelectedItem = selected != null && settings.Reminders.Rules.ContainsKey(selected) ? settings.Reminders.Rules[selected] : null;
                }
                finally
                {
                    binding = false;
                }

                if (loadedForm == null || loadedForm == formValue()) show();
                else {
                    if (selected != null && !settings.Reminders.Rules.ContainsKey(selected)) selected = null;
                    ownership.Text = "清单已更新，当前编辑内容已保留。";
                }
            };
            var manage = ToolPane.Row(pane.Body);
            string proposedText = null;
            DateTime? proposedDue = null;
            bool fromPlan = false;
            Action useIdea = delegate {
                selected = null; loadedForm = null; refreshReminders();
                int length = Math.Min(proposedText.Length, title.MaxLength);
                if (length > 0 && Char.IsHighSurrogate(proposedText[length - 1])) length--;
                title.Text = proposedText.Substring(0, length).Replace("\r\n", " ").Replace('\n', ' ');
                if (fromPlan && proposedDue > DateTime.Today)
                {
                    mode.SelectedIndex = (int)ReminderRepeat.AtDate;
                    date.SelectedDate = proposedDue;
                    at.Text = "09:00";
                }
                else mode.SelectedIndex = (int)ReminderRepeat.AfterMinutes;
                pane.Status.Text = fromPlan ? L("保存后会生成独立提醒，后续改期请单独调整。","This is a separate reminder. Update it separately if dates change.") :
                    "已带入随手记，选好时间后保存提醒。";
            };
            Button replace = null;
            replace = pane.Button(manage, "用随手记替换编辑草稿", delegate { useIdea(); replace.Visibility = Visibility.Collapsed; }, false);
            replace.Visibility = Visibility.Collapsed;
            stageIdeaReminder = delegate(string text, bool fresh) {
                fromPlan = false;
                replace.Content = "用随手记替换编辑草稿";
                proposedText = text;
                if (fresh || loadedForm == formValue()) { useIdea(); replace.Visibility = Visibility.Collapsed; }
                else { replace.Visibility = Visibility.Visible; pane.Status.Text = "有尚未保存的提醒编辑，可先保存或替换草稿。"; }
            };
            stagePlanReminder = delegate(string text, DateTime? due, bool fresh) {
                fromPlan = true; proposedDue=due; proposedText=text;
                replace.Content = L("用计划替换提醒草稿","Replace with plan");
                if(fresh || loadedForm==formValue()) { useIdea();replace.Visibility=Visibility.Collapsed; }
                else {replace.Visibility=Visibility.Visible;pane.Status.Text=L("已保留正在编辑的提醒。","Your unsaved reminder is preserved.");}
            };
            pane.Button(manage, "新建", delegate
            {
                selected = null;
                loadedForm = null;
                refreshReminders();
                title.Focus();
            }, false);
            pane.Button(manage, "启用 / 停用", delegate
            {
                if (selected == null)
                    return;
                var r = settings.Reminders.Rules[selected];
                if (!r.Enabled && !r.Repeats && r.FirstUtc <= DateTime.UtcNow.Ticks)
                {
                    pane.Status.Text = "请先设置新的未来时间并保存。";
                    return;
                }

                r.Enabled = !r.Enabled;
                if (r.Enabled && r.Repeats)
                {
                    r.Token = Guid.NewGuid().ToString("N");
                    r.FirstUtc = r.Following(DateTime.UtcNow, TimeZoneInfo.Local);
                }

                if (!r.Enabled)
                    foreach (var o in settings.Reminders.Occurrences.Values.Where(o => o.Rule == r.Id))
                        o.Done = true;
                Save();
                refreshReminders();
            }, false);
            pane.Button(manage, "删除", delegate
            {
                if (selected != null)
                {
                    settings.Reminders.Remove(selected);
                    selected = null;
                    loadedForm = null;
                    Save();
                    refreshReminders();
                }
            }, false);
            pane.Button(manage, "申请由本机提醒", delegate
            {
                if (selected == null || !settings.Reminders.Owners.ContainsKey(selected))
                    return;
                settings.Reminders.Ask(selected, deviceId);
                Save();
                refreshReminders();
                pane.Status.Text = "交接由两台设备在同步时完成。";
            }, false);
            pane.Button(pane.Actions, "保存提醒", delegate
            {
                try
                {
                    var k = (ReminderRepeat)mode.SelectedIndex;
                    int minutes = 0, mask = 0;
                    if (k == ReminderRepeat.AfterMinutes && !Int32.TryParse(delay.Text, out minutes))
                        throw new ArgumentException("请填写分钟数。");
                    for (int i = 0; i < 7; i++)
                        if (checks[i].IsChecked == true)
                            mask |= 1 << i;
                    if (k == ReminderRepeat.AtDate && !date.SelectedDate.HasValue)
                        throw new ArgumentException("请选择日期。");
                    var r = ExtraReminder.Create(title.Text, k, date.SelectedDate ?? DateTime.Today, k == ReminderRepeat.AfterMinutes ? 0 : ToolPane.Minute(at.Text), mask, minutes, DateTime.UtcNow, TimeZoneInfo.Local, selected);
                    settings.Reminders.Put(r, deviceId);
                    selected = r.Id;
                    bool ok = Save(store.Save);
                    loadedForm = null;
                    refreshReminders();
                    pane.Status.Text = ok ? "提醒已保存。" : "暂未写入，稍后将重试。";
                }
                catch (ArgumentException ex)
                {
                    pane.Status.Text = ex.Message;
                }
            }, true);
            pane.View.Closed += delegate
            {
                reminderPane = null;
                refreshReminders = null;
                stageIdeaReminder = null;
                stagePlanReminder = null;
            };
            refreshReminders();
            ShowTool(pane, false);
        }

        static void ShowField(TextBox field, bool show)
        {
            var p = (Panel)field.Parent;
            var visibility = show ? Visibility.Visible : Visibility.Collapsed;
            field.Visibility = visibility;
            p.Children[p.Children.IndexOf(field) - 1].Visibility = visibility;
        }

        void ExtraReminderTick(DateTime utc)
        {
            var book = settings.Reminders;
            if (book.Advance(deviceId, utc, TimeZoneInfo.Local))
                needOccurrenceCommit = true;
            if (needOccurrenceCommit)
            {
                if (!Save(store.Save))
                    return;
                needOccurrenceCommit = false;
            }

            if(MeetingQuiet)return;
            var pending = book.Due(deviceId, utc);
            string diaryDue = settings.HideDiaryPrompt || diaryBroken || diaryPane != null ? null : diary.NextDue(utc, VisibleDiaryDay);
            if (reminder != null)
            {
                var inline = reminder.Tag as Action<List<ReminderOccurrence>, string>;
                if (inline != null)
                    inline(pending, diaryDue);
                if (duePane != null)
                {
                    switchingNoticeHost = true;
                    try
                    {
                        duePane.View.Close();
                    }
                    finally
                    {
                        switchingNoticeHost = false;
                    }
                }

                return;
            }

            if (pending.Count == 0)
            {
                if (duePane != null)
                    duePane.View.Close();
                return;
            }

            if (!MayPresent)
                return;
            string signature = String.Join("|", pending.Select(x => x.Id));
            if (duePane == null)
            {
                var pane = duePane = new ToolPane(window, "到期提醒", 430, 335);
                SyncMovementHold();
                dueList = new ListBox
                {
                    MinHeight = 82,
                    MaxHeight = 155,
                    SelectionMode = SelectionMode.Extended
                };
                pane.Body.Children.Add(dueList);
                pane.Body.Children.Add(ToolPane.Label("可多选。不选择时，操作应用到本窗全部事项。", false));
                groupDiaryButton = pane.Button(pane.Body, "打开待写三行日志", delegate
                {
                    string day = diary.NextDue(DateTime.UtcNow, VisibleDiaryDay);
                    if (day != null)
                        OpenDiaryLibrary(day);
                }, false);
                pane.Button(pane.Actions, "知道了", delegate
                {
                    HandleDue(false);
                }, true);
                pane.Button(pane.Actions, "稍后 5 分钟", delegate
                {
                    HandleDue(true);
                }, false);
                pane.View.Closing += delegate
                {
                    if (!switchingNoticeHost && !exiting && !disposed && dueList.Items.Count > 0)
                        foreach (var item in dueList.Items.Cast<ReminderOccurrence>())
                            if (!item.Done && item.ShowAt <= DateTime.UtcNow.Ticks)
                                item.ShowAt = DateTime.UtcNow.AddMinutes(5).Ticks;
                };
                pane.View.Closed += delegate
                {
                    duePane = null;
                    dueSignature = null;
                    SyncMovementHold();
                    if (!exiting && !disposed)
                        Save();
                };
                if (settings.SoundEnabled)
                    PlayChime();
            }

            if (dueSignature != signature)
            {
                dueSignature = signature;
                dueList.ItemsSource = pending;
            }

            groupDiaryButton.Visibility = diaryDue == null ? Visibility.Collapsed : Visibility.Visible;
            ShowTool(duePane, true);
        }

        void HandleDue(bool defer)
        {
            var chosen = dueList.SelectedItems.Cast<ReminderOccurrence>().ToList();
            if (chosen.Count == 0)
                chosen = dueList.Items.Cast<ReminderOccurrence>().ToList();
            if (CommitOccurrences(chosen, defer))
                ExtraReminderTick(DateTime.UtcNow);
            else
                duePane.Status.Text = "暂未写入，请重试。";
        }

        bool CommitOccurrences(List<ReminderOccurrence> chosen, bool defer)
        {
            var old = chosen.ToDictionary(o => o.Id, o => o.ShowAt);
            foreach (var row in chosen)
            {
                if (defer)
                    row.ShowAt = DateTime.UtcNow.AddMinutes(5).Ticks;
                else
                    row.Done = true;
            }

            if (Save(store.Save))
                return true;
            foreach (var row in chosen)
            {
                row.Done = false;
                row.ShowAt = old[row.Id];
            }

            return false;
        }
    }
}
