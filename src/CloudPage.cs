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
            internal string Stamp;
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
            runInfo.Name="CloudHealth";
            pane.Body.Children.Add(runInfo);
            var scopeInfo=ToolPane.Label("",false);
            scopeInfo.Name="CloudScope";pane.Body.Children.Add(scopeInfo);
            var manage=ToolPane.Row(pane.Body);
            pane.Button(manage,CareText("备份与恢复预演","Backups & restore preview"),OpenDataHealth,false).Name="CloudBackups";
            pane.Button(manage,CareText("复核上次冲突选择","Revisit last resolution"),OpenPreviousChoice,false).Name="CloudRevisit";
            pane.Button(manage,L("选择记录","History"),OpenDecisionLog,false).Name="CloudDecisionHistory";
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
                            LocalFiles.ForgetSecret(DavSecretFile);
                        c.Replica = new CloudReplica();
                        c.Devices = new Dictionary<string, string>();
                        c.Generation = "initial";
                        c.HasBackup = c.HasJoined = false;
                        c.LastFault=null;c.LastFaultUtc=0;c.LastApplied=c.LastPublished=c.LastReceived=0;c.PendingPublish=false;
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
                    LocalFiles.ForgetSecret(DavSecretFile);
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
                Name="CloudConflicts",
                MinHeight = 28
            };
            review.Children.Add(cases);
            cases.SetResourceReference(FrameworkElement.StyleProperty, "WorkPicker");
            var variants = new ComboBox
            {
                Name="CloudAlternatives",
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
            preview.Name="CloudVersion";
            var comparison=new Grid{Margin=new Thickness(0,7,0,3)};
            comparison.ColumnDefinitions.Add(new ColumnDefinition());comparison.ColumnDefinitions.Add(new ColumnDefinition());
            var here=new StackPanel{Margin=new Thickness(0,0,5,0)};
            var there=new StackPanel{Margin=new Thickness(5,0,0,0)};Grid.SetColumn(there,1);
            var visible=new TextBox{Name="CloudLocal",IsReadOnly=true,Height=118,TextWrapping=TextWrapping.Wrap,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
            preview.Height=118;
            here.Children.Add(ToolPane.Label(CareText("本机当前内容","Current local copy"),true));here.Children.Add(visible);
            there.Children.Add(ToolPane.Label(CareText("准备采用的版本","Selected version"),true));there.Children.Add(preview);
            comparison.Children.Add(here);comparison.Children.Add(there);review.Children.Add(comparison);
            var merge=pane.Button(review,L("分项合并此计划","Merge plan fields"),delegate{
                var item=cases.SelectedItem as ReviewChoice;
                if(item==null||variants.SelectedIndex<0||item.Stamp!=ChoiceStamp(item.Key))return;
                var versions=c.Replica.Versions(item.Key);
                if(variants.SelectedIndex<versions.Count)OpenPlanMerge(item,versions[variants.SelectedIndex]);
            },false);
            merge.Name="CloudMergePlan";merge.Visibility=Visibility.Collapsed;
            review.Children.Add(ToolPane.Label(CareText("将先备份本机，再采用所选内容。上次文字冲突可重新选择，合并前的快照保留在本机。","A snapshot is taken first. You can revisit the last text decision or preview the local snapshot."),false));
            Action inspect = delegate
            {
                var choice = cases.SelectedItem as ReviewChoice;
                merge.Visibility=Visibility.Collapsed;
                int i = variants.SelectedIndex;
                if (choice == null || i < 0)
                {
                    visible.Text="";
                    preview.Text = "";
                    return;
                }

                if (choice.Overlap != null)
                {
                    var o=choice.Overlap;
                    visible.Text=o.ToString();
                    preview.Text=CareText("工时只计一次。所选类型为 ","Counted once. Attribute to ")+
                        WorkStatistics.CategoryNames[i==0?o.First.Category:o.Second.Category];
                    return;
                }

                var list = c.Replica.Versions(choice.Key);
                if (i < list.Count)
                    preview.Text = CloudData.Describe(list[i].Key, list[i].Value,LanguageEnglish);
                if(i<list.Count&&choice.Key.StartsWith("scheduled/",StringComparison.Ordinal)&&list[i].Value!=null&&settings.Planner.Find(choice.Key.Substring(10))!=null)
                    merge.Visibility=Visibility.Visible;
                visible.Text=CurrentChoiceText(choice.Key);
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
                        (v.Writer == deviceId ? CareText("本机","Here") : DeviceLabel(v.Writer)) + " · " + LocalTimeLabel(v.Clock[v.Writer]) +
                        (v.Key.StartsWith("diaryReport/",StringComparison.Ordinal)?CareText(" · 含三行日志"," · Includes journal"):"")).ToList();
                variants.SelectedIndex = 0;
                inspect();
            };
            variants.SelectionChanged += delegate
            {
                inspect();
            };
            pane.Button(review,CareText("采用所选版本","Use selected version"), delegate
            {
                var selected = cases.SelectedItem as ReviewChoice;
                int index = variants.SelectedIndex;
                if (selected == null || index < 0 || cloudJob != null)
                    return;
                try
                {
                    if(selected.Overlap!=null){
                        var o=selected.Overlap;
                        WorkOverlap current;
                        if(!work.Overlaps.TryGetValue(o.Key,out current) || current.First.Id!=o.First.Id || current.Second.Id!=o.Second.Id)
                            throw new IOException(CareText("工时已变化，请刷新后复核。","Hours changed. Refresh before applying."));
                        BackupForSync(true);
                        settings.Work.Timeline.Choices[o.Key]=index==0?o.First.Id:o.Second.Id;
                        work.RebuildTimeline(); DurableMerge(false);
                        LogDecision(new ChoiceReceipt{Key="choice/"+o.Key,Account=LocalFiles.Hash(c.Email??""),Generation=c.Generation},3);
                    }else{
                        if(selected.Stamp!=ChoiceStamp(selected.Key))throw new IOException(CareText("记录已变化，请先同步再选择。","Record changed. Sync before resolving."));
                        var heads=c.Replica.Versions(selected.Key);
                        if(index>=heads.Count)return;
                        ResolveCloudVersion(selected.Key,heads[index],true);
                    }
                    reviewLog.Sync(work,DateTime.UtcNow,true);RefreshMergedUi();cloudRefresh();
                    CloudStatus(CareText("已采用选择，下次同步时发布。","Selection saved. Publishes on the next sync."));
                }
                catch(Exception ex){if(!CareFailure(ex))throw;CloudStatus(CareText("未能提交选择。","Could not commit. ")+ex.Message);}
            }, false).Name="CloudResolve";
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
            var impact=ToolPane.Label("",true);data.Children.Add(impact);
            Action showImpact=delegate{
                confirm.IsChecked=false;
                impact.Text=resetModes.SelectedIndex==0?
                    CareText("仅本机。重置历史并停用自动同步，云端数据保留。","This device only. Auto sync stops. Cloud copies remain."):
                    CareText("同步清空。其他设备重连后也会清除共享历史。","Clear shared history. Other devices clear it when they reconnect.");
            };
            resetModes.SelectionChanged+=delegate{showImpact();};showImpact();
            pane.Button(data, "执行所选清理", delegate
            {
                if (confirm.IsChecked != true)
                {
                    CloudStatus(CareText("请先核对清理范围。","Confirm the selected scope first."));
                    return;
                }

                if (cloudJob != null)
                {
                    CloudStatus("请等本轮同步结束。");
                    return;
                }

                if(engine.IsActive||engine.HasInterruptedWork)
                {
                    CloudStatus(CareText("请结束本轮计时后再清空。","Finish this session before clearing history."));return;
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
            pane.Body.Children.Add(ToolPane.Label(CareText("仅同步森时业务记录。设备凭据、屏幕位置和正在运行的主计时留在本机。三行日志的权限在日志页设置。","Device credentials, window positions and the live timer stay local. Set journal sharing in the journal page."), false));
            cloudRefresh = delegate
            {
                long next = c.NextDue(DateTime.UtcNow, TimeZoneInfo.Local);
                runInfo.Text = "上次成功  " + LocalTimeLabel(c.LastSuccess) + "     下次计划  " + (next == 0 ? "—" : LocalTimeLabel(next));
                if (c.RetryAt > DateTime.UtcNow.Ticks) runInfo.Text += "    可重试  " + LocalTimeLabel(c.RetryAt);
                var latest=CloudData.Capture(settings,diary,settings.ShareDiary);
                var items = c.Replica.Conflicts(settings.ShareDiary).Where(k=>settings.SyncPlanner || !k.StartsWith("scheduled/",StringComparison.Ordinal)).Select(key => new ReviewChoice { Key = key, Label = ConflictLabel(key), Stamp=ChoiceStamp(key,latest) }).ToList();
                int pending=latest.Keys.Concat(c.Replica.Applied.Keys).Distinct().Count(key=>{
                    if(!settings.SyncPlanner&&key.StartsWith("scheduled/",StringComparison.Ordinal)||!settings.ShareDiary&&CloudData.Private(key))return false;
                    string hash,value;
                    latest.TryGetValue(key,out value);
                    return c.Replica.Applied.TryGetValue(key,out hash)?CloudReplica.Fingerprint(value)!=hash:value!=null;
                });
                scopeInfo.Text=(c.HasJoined?CareText("本机变更 ","Local changes "):CareText("首次待比对 ","Initial comparison "))+pending+
                    CareText("　上次接收修订 ","    Revisions received ")+c.LastReceived+
                    CareText("　合并变化 ","    Applied ")+c.LastApplied+
                    CareText("　已发布记录 ","    Published records ")+c.LastPublished+
                    (c.PendingPublish?CareText("\n合并已落盘，待重试发布。","\nMerge saved locally. Publication pending."):"")+
                    "\n"+CareText("我的计划 ","Plans ")+(settings.SyncPlanner?CareText("参与同步","shared"):CareText("仅本机","local"))+
                    CareText("　日志及相关报告 ","    Journal & linked reports ")+(settings.ShareDiary?CareText("参与同步","shared"):CareText("仅本机","local"))+
                    CareText("　项目标签、语音与密钥仅本机。","    Project tags, voices and keys stay local.");
                items.AddRange(work.Overlaps.Values.Select(o => new ReviewChoice { Key = o.Key, Overlap = o, Label = o.ToString() }));
                cases.ItemsSource = items;
                cases.SelectedIndex = items.Count > 0 ? 0 : -1;
                fold.Header = "同步冲突与工时归属（" + items.Count + "）";
                if(items.Count==0){variants.ItemsSource=null;visible.Text=preview.Text="";}
                if(LanguageEnglish){
                    runInfo.Text="Last success  "+LocalTimeLabel(c.LastSuccess)+"    Next  "+(next==0?"—":LocalTimeLabel(next))+
                        (c.RetryAt>DateTime.UtcNow.Ticks?"    Retry at "+LocalTimeLabel(c.RetryAt):"");
                    fold.Header="Sync conflicts and time overlaps ("+items.Count+")";
                }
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
            if (group == "scope") return CareText("工作总结 · ","Report · ") + key.Substring(cut+1) + CareText("（不同资料范围）"," (different sources)");
            var labels = new Dictionary<string, string>
            {
                { "scheduled", "我的计划" },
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
            if(LanguageEnglish)labels=new Dictionary<string,string>{{"scheduled","My plans"},{"legacy","Earlier totals"},{"note","Sessions"},{"idea","Ideas"},
                {"diary","Journal"},{"report","Reports"},{"diaryReport","Journal reports"},{"pref","Preferences"},{"rule","Reminders"},{"owner","Device"}};
            string label;
            string detail = key.Substring(cut + 1);
            var version = settings.Cloud.Replica.Rows[key].FirstOrDefault(r => r.Value != null);
            if (version != null && (group == "note" || group == "idea" || group == "rule" || group == "scheduled"))
                detail = CloudData.Describe(key, version.Value).Split(new[]{'\r','\n'},StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? detail;
            if (detail.Length > 45) detail = detail.Substring(0,44) + "…";
            return (labels.TryGetValue(group, out label) ? label : group) + " · " + detail;
        }
    }
}
