// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        ToolPane cloudPane;
        Action cloudRefresh;
        void CloudStatus(string message)
        {
            if (cloudPane != null)
                cloudPane.Status.Text = message;
        }

        static string LocalTimeLabel(long ticks)
        {
            return ticks <= 0 ? "—" : new DateTime(ticks, DateTimeKind.Utc).ToLocalTime().ToString("yyyy-MM-dd HH:mm");
        }

        sealed class ReviewChoice
        {
            internal string Key, Label;
            internal WorkOverlap Overlap;
            public override string ToString()
            {
                return Label;
            }
        }

        void OpenCloud()
        {
            if (cloudPane != null)
            {
                ShowTool(cloudPane, false);
                return;
            }

            var c = settings.Cloud;
            var pane = cloudPane = new ToolPane(window, "坚果云同步 · 实验", 660, 700);
            var enabled = ToolPane.Check(pane.Body, "启用坚果云双向同步", c.Enabled);
            var email = pane.Field(pane.Body, "坚果云账号邮箱", c.Email, false);
            email.MaxLength = 254;
            pane.Body.Children.Add(ToolPane.Label("专用应用密码", true));
            var secret = new PasswordBox
            {
                Height = 32,
                Padding = new Thickness(8, 4, 8, 4),
                MaxLength = 2048
            };
            pane.Body.Children.Add(secret);
            pane.Body.Children.Add(ToolPane.Label("在坚果云网页版的「账户信息 → 安全选项 → 第三方应用管理」生成应用密码。已保存时可留空。", false));
            var mode = ToolPane.Choices(pane.Body, "同步计划", new[] { "每隔若干小时", "每日指定时刻", "仅手动" }, c.Schedule == "daily" ? 1 : c.Schedule == "manual" ? 2 : 0);
            var hours = pane.Field(pane.Body, "间隔小时数（1–168）", c.Hours.ToString(), false);
            var clock = pane.Field(pane.Body, "本地时间", c.DailyAt, false);
            Action layout = delegate
            {
                ShowField(hours, mode.SelectedIndex == 0);
                ShowField(clock, mode.SelectedIndex == 1);
            };
            layout();
            mode.SelectionChanged += delegate
            {
                layout();
            };
            var runInfo = ToolPane.Label("", false);
            pane.Body.Children.Add(runInfo);
            var actions = ToolPane.Row(pane.Body);
            Action<bool> configure = delegate (bool run)
            {
                try
                {
                    bool on = enabled.IsChecked == true;
                    string user = email.Text.Trim();
                    string pw = secret.Password.Trim();
                    bool different = !String.Equals(user, c.Email, StringComparison.OrdinalIgnoreCase);
                    int h = c.Hours, minute = 0;
                    if (on && (user.Length == 0 || !user.Contains("@") || user.Contains(":") || user.Any(Char.IsWhiteSpace)))
                        throw new ArgumentException("请填写坚果云账号邮箱。");
                    if (on && String.IsNullOrWhiteSpace(pw) && (different || !File.Exists(DavSecretFile)))
                        throw new ArgumentException("请填写坚果云的专用应用密码。");
                    if (mode.SelectedIndex == 0 && (!Int32.TryParse(hours.Text, out h) || h < 1 || h > 168))
                        throw new ArgumentException("间隔可设为 1 至 168 小时。");
                    if (mode.SelectedIndex == 1)
                        minute = ToolPane.Minute(clock.Text);
                    if (cloudJob != null)
                    {
                        if (!on)
                            CancelCloud();
                        else
                        {
                            CloudStatus("正在同步，请稍后修改设置。");
                            return;
                        }
                    }

                    if (pw.Length > 0)
                    {
                        LocalFiles.SaveSecret(DavSecretFile, pw.Trim());
                        secret.Clear();
                        c.Failures = 0;
                        c.RetryAt = 0;
                    }

                    if (different)
                    {
                        if (pw.Length == 0 && File.Exists(DavSecretFile))
                            File.Delete(DavSecretFile);
                        c.Replica = new CloudReplica();
                        c.Devices = new Dictionary<string, string>();
                        c.Generation = "initial";
                        c.HasBackup = c.HasJoined = false;
                        c.LastSuccess = c.RetryAt = 0;
                        c.Failures = 0;
                    }

                    c.Enabled = on;
                    c.Email = user;
                    c.Hours = h;
                    c.Schedule = mode.SelectedIndex == 0 ? "hours" : mode.SelectedIndex == 1 ? "daily" : "manual";
                    if (mode.SelectedIndex == 1)
                        c.DailyAt = (minute / 60).ToString("00") + ":" + (minute % 60).ToString("00");
                    if (!Save(store.Save))
                    {
                        CloudStatus("设置暂未保存。");
                        return;
                    }

                    c.LastMessage = on ? "同步设置已保存。" : "同步已关闭。";
                    cloudRefresh();
                    if (run && on)
                        StartSync(true, false);
                }
                catch (ArgumentException ex)
                {
                    CloudStatus(ex.Message);
                }
                catch (Exception ex)
                {
                    if (!ReviewLog.IsFileError(ex) && !(ex is System.Security.Cryptography.CryptographicException))
                        throw;
                    CloudStatus("连接设置暂未保存，请检查个人数据目录。");
                }
            };
            pane.Button(actions, "保存设置", delegate
            {
                configure(false);
            }, false);
            pane.Button(actions, "立即同步", delegate
            {
                if (enabled.IsChecked != true)
                {
                    CloudStatus("请先勾选启用同步。");
                    return;
                }

                configure(true);
            }, true);
            pane.Button(actions, "移除应用密码", delegate
            {
                try
                {
                    CancelCloud();
                    File.Delete(DavSecretFile);
                    c.Enabled = false;
                    enabled.IsChecked = false;
                    secret.Clear();
                    Save();
                    cloudRefresh();
                    CloudStatus("已移除本机应用密码。");
                }
                catch (IOException)
                {
                    CloudStatus("密码文件暂不可写。");
                }
            }, false);
            var fold = new Expander
            {
                Header = "同步冲突与工时归属",
                Margin = new Thickness(0, 9, 0, 4)
            };
            var review = new StackPanel();
            fold.Content = review;
            pane.Body.Children.Add(fold);
            var cases = new ComboBox
            {
                MinHeight = 28
            };
            review.Children.Add(cases);
            cases.SetResourceReference(FrameworkElement.StyleProperty, "WorkPicker");
            var variants = new ComboBox
            {
                Margin = new Thickness(0, 6, 0, 4),
                MinHeight = 28
            };
            review.Children.Add(variants);
            variants.SetResourceReference(FrameworkElement.StyleProperty, "WorkPicker");
            var preview = new TextBox
            {
                Height = 100,
                IsReadOnly = true,
                TextWrapping = TextWrapping.Wrap,
                VerticalScrollBarVisibility = ScrollBarVisibility.Auto
            };
            review.Children.Add(preview);
            Action inspect = delegate
            {
                var choice = cases.SelectedItem as ReviewChoice;
                int i = variants.SelectedIndex;
                if (choice == null || i < 0)
                {
                    preview.Text = "";
                    return;
                }

                if (choice.Overlap != null)
                {
                    preview.Text = "重叠工时已只计一次。选择这段时间归属的工作类型。";
                    return;
                }

                var list = c.Replica.Versions(choice.Key);
                if (i < list.Count)
                    preview.Text = CloudData.Describe(list[i].Key, list[i].Value);
            };
            cases.SelectionChanged += delegate
            {
                var item = cases.SelectedItem as ReviewChoice;
                if (item == null)
                    variants.ItemsSource = null;
                else if (item.Overlap != null)
                    variants.ItemsSource = new[]
                    {
                        WorkStatistics.CategoryNames[item.Overlap.First.Category],
                        WorkStatistics.CategoryNames[item.Overlap.Second.Category]
                    };
                else
                    variants.ItemsSource = c.Replica.Versions(item.Key).Select(v =>
                        (v.Writer == deviceId ? "本机" : DeviceLabel(v.Writer)) + " · " + LocalTimeLabel(v.Clock[v.Writer]) +
                        (v.Key.StartsWith("diaryReport/",StringComparison.Ordinal)?" · 含三行日志":"")).ToList();
                variants.SelectedIndex = 0;
                inspect();
            };
            variants.SelectionChanged += delegate
            {
                inspect();
            };
            pane.Button(review, "采用所选版本", delegate
            {
                var selected = cases.SelectedItem as ReviewChoice;
                int index = variants.SelectedIndex;
                if (selected == null || index < 0 || cloudJob != null)
                    return;
                BackupForSync(true);
                bool journalChange = false;
                if (selected.Overlap != null)
                {
                    var o = selected.Overlap;
                    settings.Work.Timeline.Choices[o.Key] = index == 0 ? o.First.Id : o.Second.Id;
                    work.RebuildTimeline();
                }
                else
                {
                    var local = CloudData.Capture(settings, diary, settings.ShareDiary);
                    var item = c.Replica.Versions(selected.Key)[index];
                    var affected = c.Replica.Resolve(selected.Key,item,deviceId);
                    if (CloudData.Apply(settings, diary, c.Replica, local, settings.ShareDiary, digestRequest==null?null:activePeriod.Key, affected))
                        work.RebuildTimeline();
                    settings.Notebook.Normalize(engine);
                    settings.Ideas.Normalize();
                    journalChange = selected.Key.StartsWith("diary/", StringComparison.Ordinal);
                    CloudData.Remember(c.Replica, CloudData.Capture(settings, diary, settings.ShareDiary), settings.ShareDiary, affected);
                    var unresolved = CloudConflicts();
                    bool correctedWork = work.RecoverLegacyTasks(settings.Notebook, null, unresolved);
                    bool correctedMotto = !unresolved.Contains("pref/mottos") && settings.CorrectStoredReadings();
                    if (correctedWork || correctedMotto)
                        c.Replica.Observe(CloudData.Capture(settings, diary, settings.ShareDiary), deviceId, settings.ShareDiary, new HashSet<string>());
                }

                DurableMerge(journalChange);
                reviewLog.Sync(work, DateTime.UtcNow, true);
                RefreshMergedUi();
                cloudRefresh();
                CloudStatus("已采用选择，下次同步时发布。");
            }, false);
            var data = new StackPanel();
            var reset = new Expander
            {
                Header = "数据管理",
                Content = data,
                Margin = new Thickness(0, 7, 0, 0)
            };
            pane.Body.Children.Add(reset);
            pane.Button(data, "打开本机同步备份", delegate
            {
                string dir = Path.Combine(store.DirectoryPath, "sync-backups");
                if (!Directory.Exists(dir))
                {
                    CloudStatus("首次合并时会在本机生成备份。");
                    return;
                }

                try
                {
                    using (System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(dir) { UseShellExecute = true }))
                    {
                    }
                }
                catch (System.ComponentModel.Win32Exception)
                {
                    CloudStatus("备份位于 " + dir);
                }
            }, false);
            data.Children.Add(ToolPane.Label("仅重置本机会关闭同步。同步清空会清除已连接设备的工作历史、森林、随手记及报告。参与同步的三行日志随同清理。设置、独立提醒规则和手动导出的文件保留。", false));
            var resetModes = ToolPane.Choices(data, "清理范围", new[] { "仅重置本机历史", "同步清空历史" }, 0);
            var confirm = ToolPane.Check(data, "我已核对清理范围", false);
            pane.Button(data, "执行所选清理", delegate
            {
                if (confirm.IsChecked != true)
                {
                    CloudStatus("请先核对清理范围。");
                    return;
                }

                if (cloudJob != null)
                {
                    CloudStatus("请等本轮同步结束。");
                    return;
                }

                confirm.IsChecked = false;
                if (resetModes.SelectedIndex == 0)
                {
                    ResetHistory();
                    enabled.IsChecked = c.Enabled;
                    if (cloudRefresh != null) cloudRefresh();
                }
                else if (!c.Enabled)
                    CloudStatus("请先连接要清空的坚果云同步库。");
                else
                    StartSync(true, true);
            }, false);
            pane.Body.Children.Add(ToolPane.Label("仅同步森时业务记录。设备凭据、屏幕位置和正在运行的主计时留在本机。三行日志的权限在日志页设置。", false));
            cloudRefresh = delegate
            {
                long next = c.NextDue(DateTime.UtcNow, TimeZoneInfo.Local);
                runInfo.Text = "上次成功  " + LocalTimeLabel(c.LastSuccess) + "     下次计划  " + (next == 0 ? "—" : LocalTimeLabel(next));
                if (c.RetryAt > DateTime.UtcNow.Ticks) runInfo.Text += "    可重试  " + LocalTimeLabel(c.RetryAt);
                var items = c.Replica.Conflicts(settings.ShareDiary).Select(key => new ReviewChoice { Key = key, Label = ConflictLabel(key) }).ToList();
                items.AddRange(work.Overlaps.Values.Select(o => new ReviewChoice { Key = o.Key, Overlap = o, Label = o.ToString() }));
                cases.ItemsSource = items;
                cases.SelectedIndex = items.Count > 0 ? 0 : -1;
                fold.Header = "同步冲突与工时归属（" + items.Count + "）";
                pane.Status.Text = cloudJob != null ? "正在同步…" : c.LastMessage;
            };
            pane.View.Closed += delegate
            {
                cloudPane = null;
                cloudRefresh = null;
            };
            cloudRefresh();
            ShowTool(pane, false);
        }

        string ConflictLabel(string key)
        {
            int cut = key.IndexOf('/');
            string group = key.Substring(0, cut);
            if (group == "scope") return "工作总结 · " + key.Substring(cut+1) + "（不同资料范围）";
            var labels = new Dictionary<string, string>
            {
                {
                    "legacy",
                    "旧版每日汇总"
                },
                {
                    "note",
                    "任务记录"
                },
                {
                    "idea",
                    "随手记"
                },
                {
                    "diary",
                    "三行日志"
                },
                {
                    "report",
                    "工作总结"
                },
                {
                    "diaryReport",
                    "含日志的总结"
                },
                {
                    "pref",
                    "偏好设置"
                },
                {
                    "rule",
                    "提醒规则"
                },
                {
                    "owner",
                    "提醒设备"
                }
            };
            string label;
            string detail = key.Substring(cut + 1);
            var version = settings.Cloud.Replica.Rows[key].FirstOrDefault(r => r.Value != null);
            if (version != null && (group == "note" || group == "idea" || group == "rule"))
                detail = CloudData.Describe(key, version.Value).Split(new[]{'\r','\n'},StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? detail;
            if (detail.Length > 45) detail = detail.Substring(0,44) + "…";
            return (labels.TryGetValue(group, out label) ? label : group) + " · " + detail;
        }
    }
}
