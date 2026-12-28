// SPDX-License-Identifier: MPL-2.0
using System;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Markup;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        Window digestWindow;
        MimoCredential digestKey;
        MimoClient digestClient;
        CancellationTokenSource digestRequest;
        CancellationTokenSource keyTestRequest;
        ReportPeriod activePeriod;
        DateTime lastDigestCheck;
        bool automaticRequest;

        T D<T>(string name) where T : FrameworkElement { return (T)digestWindow.FindName(name); }
        DateTime ViewedDay { get { return (D<DatePicker>("DigestDate").SelectedDate ?? DateTime.Today).Date; } }
        ReportPeriod ViewedPeriod
        { get { return new ReportPeriod((ReportKind)Math.Max(0, D<ComboBox>("ReportKindBox").SelectedIndex), ViewedDay); } }
        void DigestMessage(string text)
        {
            if (digestWindow != null) D<TextBlock>("DigestMessage").Text = text;
        }
        Window EnsureDigestWindow(DateTime day)
        {
            if (digestWindow == null)
            {
                using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Forestime.DigestWindow.xaml"))
                    digestWindow = (Window)XamlReader.Load(stream);
                digestWindow.Resources.MergedDictionaries.Add(window.Resources);
                digestWindow.SourceInitialized += delegate { UiTheme.PolishWindow(digestWindow); };
                digestWindow.Language = XmlLanguage.GetLanguage("zh-CN");
                digestWindow.Icon = window.Icon;
                D<CheckBox>("AutoDigest").IsChecked = settings.Digests.Automatic;
                var triggers = D<ComboBox>("DailyTriggerBox");
                triggers.ItemsSource = new[] { "定时生成当天日报", "次日写完三行日志后生成昨日日报", "当天写完三行日志后生成当天日报" };
                triggers.SelectedIndex = (int)settings.Digests.Trigger;
                D<CheckBox>("AutoWeek").IsChecked = settings.Digests.Weekly;
                D<CheckBox>("AutoMonth").IsChecked = settings.Digests.Monthly;
                var kinds = D<ComboBox>("ReportKindBox");
                kinds.ItemsSource = new[] { "日报", "周报", "月报" }; kinds.SelectedIndex = 0;
                kinds.SelectionChanged += delegate { ClearProjectConsent(); DigestMessage(""); RefreshDigest(); };
                D<CheckBox>("IncludeTaskText").IsChecked = !settings.Digests.NumbersOnly;
                D<CheckBox>("DeepReview").IsChecked = settings.Digests.DeepReview;
                D<CheckBox>("DeepReview").Click += delegate { RefreshDigest(); };
                D<CheckBox>("IncludeProjectSummary").Click += delegate { RefreshDigest(); };
                digestWindow.IsVisibleChanged += delegate { if (digestWindow != null && !digestWindow.IsVisible) ClearProjectConsent(); };
                D<TextBox>("DigestTime").Text = settings.Digests.Time;
                D<DatePicker>("DigestDate").SelectedDateChanged += delegate { ClearProjectConsent(); DigestMessage(""); RefreshDigest(); };
                D<TabControl>("DigestTabs").SelectionChanged += delegate(object sender, SelectionChangedEventArgs e) {
                    if (e.OriginalSource == sender) { ClearProjectConsent(); RefreshDigest(); }
                };
                D<Button>("SaveDigestSettings").Click += delegate {
                    if (ApplyDigestSettings()) { DigestMessage("设置已保存。"); RefreshDigest(); }
                };
                D<Button>("GenerateDigest").Click += delegate {
                    if (!ApplyDigestSettings()) return;
                    if (!digestKey.Available)
                    {
                        D<TabControl>("DigestTabs").SelectedIndex = 2;
                        DigestMessage("请在连接设置中填写并保存 MiMo API Key。"); return;
                    }
                    BeginDigest(ViewedPeriod, false);
                };
                D<Button>("ExportDigest").Click += delegate { ExportDayDigest(); };
                D<Button>("KeepWeekAction").Click += delegate { EditWeekAction(); };
                D<Button>("TestKey").Click += delegate { BeginKeyTest(); };
                D<PasswordBox>("ApiKey").PasswordChanged += delegate { ResetKeyTest(); };
                D<Button>("StoreKey").Click += delegate {
                    try {
                        ResetKeyTest();
                        digestKey.Save(D<PasswordBox>("ApiKey").Password);
                        D<PasswordBox>("ApiKey").Clear(); RefreshConnection();
                        lastDigestCheck = DateTime.MinValue; DigestMessage("已为当前 Windows 账户保存 MiMo 连接。");
                    } catch (Exception ex) { CredentialProblem(ex); }
                };
                D<Button>("ForgetKey").Click += delegate {
                    try {
                        ResetKeyTest();
                        digestKey.Forget(); CancelDigestRequest(); RefreshDigest();
                        DigestMessage("已移除森时保存的本机密钥。");
                    } catch (Exception ex) { CredentialProblem(ex); }
                };
                digestWindow.Closed += delegate { CancelKeyTest(); digestWindow = null; };
            }
            D<DatePicker>("DigestDate").DisplayDateEnd = DateTime.Today;
            D<DatePicker>("DigestDate").SelectedDate = day > DateTime.Today ? DateTime.Today : day;
            RefreshDigest();
            if(LanguageEnglish)DisplayLanguage.Apply(digestWindow);
            return digestWindow;
        }
        void OpenDayDigest(DateTime day)
        {
            Window view = EnsureDigestWindow(day);
            if (!window.IsVisible) return;
            if (!view.IsVisible) { view.Owner = window; view.Show(); }
            if (view.WindowState == WindowState.Minimized) view.WindowState = WindowState.Normal;
            view.Activate();
        }
        void RefreshConnection()
        {
            if (digestWindow == null) return;
            bool local = digestKey.HasLocal;
            D<TextBlock>("ConnectionText").Text = local ? "已找到此 Windows 账户的加密密钥。" : digestKey.Available ?
                "将使用环境变量 FORESTIME_COMMUNITY_MIMO_API_KEY。" : "尚未配置。填写小米开放平台的普通 API Key。";
            D<Button>("ForgetKey").IsEnabled = local;
            D<Button>("StoreKey").Content = local ? "替换密钥" : "保存密钥";
        }

        void BeginKeyTest()
        {
            if (keyTestRequest != null || digestWindow == null || disposed || exiting) return;
            string input = D<PasswordBox>("ApiKey").Password;
            string key, source;
            try
            {
                bool entered = input.Length > 0;
                key = entered ? MimoCredential.Validate(input) : digestKey.Read();
                source = entered ? "输入的密钥" : digestKey.HasLocal ? "已保存的密钥" : "环境变量中的密钥";
            }
            catch (MimoProblem ex) { D<TextBlock>("KeyTestMessage").Text = ex.Message; return; }
            if (digestClient == null) digestClient = new MimoClient();
            var request = new CancellationTokenSource(); keyTestRequest = request;
            D<Button>("TestKey").IsEnabled = false;
            D<TextBlock>("KeyTestMessage").Text = "正在验证密钥…";
            RunKeyTest(key, source, request);
        }

        async void RunKeyTest(string key, string source, CancellationTokenSource owner)
        {
            bool? hasModel = null; string error = null;
            CancellationToken token = owner.Token;
            try { hasModel = await digestClient.TestKeyAsync(key, token).ConfigureAwait(false); }
            catch (OperationCanceledException) { }
            catch (MimoProblem problem) { error = problem.Message; }
            catch (Exception) { error = "未能完成密钥测试，请稍后重试。"; }
            Dispatch(delegate
            {
                if (keyTestRequest != owner || token.IsCancellationRequested || digestWindow == null || exiting) return;
                keyTestRequest = null;
                D<Button>("TestKey").IsEnabled = true;
                D<TextBlock>("KeyTestMessage").Text = hasModel == true ?
                    source + "通过认证，模型列表包含 mimo-v2.6-pro。生成报告还取决于账户额度和权限。" : hasModel == false ?
                    source + "通过认证，但模型列表未显示 mimo-v2.6-pro，请检查账户配置。" : error;
            });
            owner.Dispose();
        }

        void CancelKeyTest()
        {
            var pending = keyTestRequest; keyTestRequest = null;
            if (pending != null) { try { pending.Cancel(); } catch (ObjectDisposedException) { } }
            if (digestWindow != null) D<Button>("TestKey").IsEnabled = true;
        }

        void ResetKeyTest()
        {
            CancelKeyTest();
            if (digestWindow != null) D<TextBlock>("KeyTestMessage").Text = "";
        }
        bool ApplyDigestSettings()
        {
            TimeSpan at;
            if (!DigestSettings.TryTime(D<TextBox>("DigestTime").Text.Trim(), out at))
            {
                D<TabControl>("DigestTabs").SelectedIndex = 2;
                DigestMessage("请按 24 小时制填写时间，例如 21:00。"); return false;
            }
            DigestSettings config = settings.Digests;
            bool auto = D<CheckBox>("AutoDigest").IsChecked == true;
            bool week = D<CheckBox>("AutoWeek").IsChecked == true, month = D<CheckBox>("AutoMonth").IsChecked == true;
            bool numbers = D<CheckBox>("IncludeTaskText").IsChecked != true;
            bool deep = D<CheckBox>("DeepReview").IsChecked == true;
            string time = at.ToString(@"hh\:mm");
            var trigger = (DailyTrigger)Math.Max(0, D<ComboBox>("DailyTriggerBox").SelectedIndex);
            if (deep == config.DeepReview && auto == config.Automatic && week == config.Weekly && month == config.Monthly && numbers == config.NumbersOnly && time == config.Time && trigger == config.Trigger) return true;
            string today = DigestSettings.Key(DateTime.Today);
            string since = trigger == DailyTrigger.NextDiary ? DigestSettings.Key(DateTime.Today.AddDays(-1)) : today;
            var updated = new DigestSettings { DeepReview = deep, Automatic = auto, Weekly = week, Monthly = month, Time = time, NumbersOnly = numbers, Trigger = trigger,
                Since = auto && (!config.Automatic || trigger != config.Trigger) ? since : config.Since, WeekSince = week && !config.Weekly ? today : config.WeekSince,
                MonthSince = month && !config.Monthly ? today : config.MonthSince, Reports = config.Reports };
            settings.Digests = updated;
            if (!Save(store.Save))
            {
                settings.Digests = config; DigestMessage("设置未写入，稍后可重试。"); return false;
            }
            if (automaticRequest && (!updated.Enabled(activePeriod.Kind) || deep != config.DeepReview || numbers != config.NumbersOnly || (activePeriod.Kind == ReportKind.Day && trigger != config.Trigger))) CancelDigestRequest();
            lastDigestCheck = DateTime.MinValue;
            return true;
        }
        void ClearProjectConsent()
        {
            if (digestWindow != null) D<CheckBox>("IncludeProjectSummary").IsChecked = false;
        }

        bool IncludeProjectsThisTime()
        {
            return digestWindow != null && D<TabControl>("DigestTabs").SelectedIndex == 1 &&
                D<CheckBox>("IncludeTaskText").IsChecked == true && D<CheckBox>("IncludeProjectSummary").IsChecked == true;
        }

        void RefreshDigest()
        {
            if (digestWindow == null) return;
            var period = ViewedPeriod;
            DigestReport report = settings.Digests.Find(period);
            bool saved = report != null && !String.IsNullOrWhiteSpace(report.Text);
            bool busyHere = digestRequest != null && activePeriod.Key == period.Key;
            D<TextBlock>("DigestRange").Text = period.Label + (period.Kind != ReportKind.Day && period.End >= DateTime.Today ? " · 本期截至今天" : "");
            DisplayReport(saved ? report : null, period);
            string caption = saved ? "生成于 " + report.Generated + " · " + (report.NumbersOnly ? "仅统计" : "含任务记录") :
                "这段时间还没有" + period.Name + "。可以先查看准备发送的记录。";
            if (saved && report.Interim) caption += " · 阶段总结，截至 " + report.AsOf;
            if (saved && report.UsesProjects) caption += " · 含项目资料，仅本机保存";
            if (saved) caption += Environment.NewLine + report.Coverage + (report.DeepReview ? "  ·  深入复盘" : "") + "  ·  " + (report.Model ?? "生成模型未记录");
            if (busyHere) caption = "正在生成 " + period.Label + " 的" + period.Name + "…";
            else if (report != null && !String.IsNullOrEmpty(report.Notice)) caption += Environment.NewLine + report.Notice;
            D<TextBlock>("ReportCaption").Text = caption;
            D<Button>("GenerateDigest").Content = busyHere ? "正在生成…" : (saved ? "重新生成" : "生成") + period.Name;
            D<Button>("GenerateDigest").ToolTip = D<CheckBox>("DeepReview").IsChecked == true ? "将按发送预览生成深入复盘，沿用同一次请求" : "生成前可在发送预览中选择深入复盘";
            D<Button>("GenerateDigest").IsEnabled = digestRequest == null && period.Start <= DateTime.Today;
            D<Button>("ExportDigest").IsEnabled = saved;
            if (D<TabControl>("DigestTabs").SelectedIndex == 1)
            {
                DateTime now = DateTime.UtcNow; engine.RecordWorkThrough(now);
                bool numbers = D<CheckBox>("IncludeTaskText").IsChecked != true;
                var projects = D<CheckBox>("IncludeProjectSummary");
                projects.IsEnabled = !numbers && digestRequest == null;
                if (numbers) ClearProjectConsent();
                D<TextBox>("DigestPreview").Text = FactsForRequest(period, work.LocalMoment(now),
                    numbers, D<CheckBox>("DeepReview").IsChecked == true, IncludeProjectsThisTime()).Text;
            }
            RefreshConnection();
        }
        void CredentialProblem(Exception ex)
        {
            if (ex is MimoProblem) DigestMessage(ex.Message);
            else if (ReviewLog.IsFileError(ex) || ex is CryptographicException) DigestMessage("本机密钥未能更新，请检查 Windows 账户和个人数据目录。");
            else throw ex;
        }
        void ExportDayDigest()
        {
            var period = ViewedPeriod; DigestReport report = settings.Digests.Find(period);
            if (report == null || String.IsNullOrWhiteSpace(report.Text)) return;
            try
            {
                string path = chooseExportPath("森时" + period.Name + "-" + period.FileDate + ".md");
                if (String.IsNullOrEmpty(path)) return;
                reviewLog.ExportDigest(path, period, report); DigestMessage("已导出到 " + path);
            } catch (Exception ex) {
                if (!ReviewLog.IsFileError(ex) && !(ex is ArgumentException)) throw;
                DigestMessage("报告未能导出。 " + ex.Message);
            }
        }
        void CheckDigestSchedule(DateTime utcNow)
        {
            if (digestWindow != null && digestWindow.IsVisible)
            {
                DatePicker picker = D<DatePicker>("DigestDate");
                if (picker.DisplayDateEnd != DateTime.Today) picker.DisplayDateEnd = DateTime.Today;
                if (D<TabControl>("DigestTabs").SelectedIndex == 2) RefreshConnection();
            }
            if ((!settings.Digests.Automatic && !settings.Digests.Weekly && !settings.Digests.Monthly) || digestRequest != null) return;
            if (utcNow >= lastDigestCheck && (utcNow - lastDigestCheck).TotalSeconds < 30) return;
            lastDigestCheck = utcNow;
            if (!digestKey.Available) return;
            var due = settings.Digests.Next(settings, work.LocalMoment(utcNow).DateTime, utcNow,
                settings.DiaryForAi && !settings.Digests.NumbersOnly && !diaryBroken ? diary.Entries.Keys : null, diaryBroken ? null : diary);
            if (due != null) BeginDigest(due, true);
        }
        void BeginDigest(ReportPeriod period, bool automatic)
        {
            if (digestRequest != null || disposed || exiting) return;
            DateTime utc = DateTime.UtcNow;
            engine.RecordWorkThrough(utc);
            bool numbers = settings.Digests.NumbersOnly;
            var snapshot = work.LocalMoment(utc);
            bool projects = !automatic && IncludeProjectsThisTime();
            DigestFacts facts = FactsForRequest(period, snapshot, numbers, settings.Digests.DeepReview, projects);
            if (projects) ClearProjectConsent();
            if (!facts.HasActivity) { DigestMessage("这段时间没有工作、休息或任务记录，已跳过生成。"); return; }
            var config = settings.Digests; string key = period.Key;
            DigestReport old = config.Find(period);
            var record = old == null ? new DigestReport() : old.Copy();
            record.Attempts = automatic && old != null && old.RetryUtc > 0 ? old.Attempts + 1 : 1;
            record.RetryUtc = 0;
            record.Notice = "上次请求尚未确认完成，可以手动重试。";
            config.Reports[key] = record;
            // 先写下已发起的尝试，程序关闭后不会对同一次请求再次扣费。
            if (!Save(store.Save))
            {
                if (old == null) config.Reports.Remove(key); else config.Reports[key] = old;
                DigestMessage("无法保存本次请求，稍后可重试。"); return;
            }
            activePeriod = period; automaticRequest = automatic; digestRequest = new CancellationTokenSource();
            if (digestClient == null) digestClient = new MimoClient();
            DigestMessage(""); RefreshDigest();
            TimeSpan dueTime; DigestSettings.TryTime(config.Time, out dueTime);
            bool interim = period.Kind == ReportKind.Day ? period.Start == snapshot.Date && snapshot.TimeOfDay < dueTime : period.End >= snapshot.Date;
            bool diaryTrigger = automatic && period.Kind == ReportKind.Day && config.Trigger != DailyTrigger.Clock;
            if (diaryTrigger) interim = period.Start == snapshot.Date;
            RunDigest(facts, period, numbers, record, automatic, snapshot, interim, diaryTrigger, digestRequest);
        }
        async void RunDigest(DigestFacts facts, ReportPeriod period, bool numbers, DigestReport record, bool automatic,
            DateTimeOffset snapshot, bool interim, bool diaryTrigger, CancellationTokenSource owner)
        {
            string result = null; MimoProblem problem = null;
            var token = owner.Token;
            var client = digestClient;
            try
            {
                result = await Task.Run(() => client.GenerateAsync(facts.Text, digestKey.Read(), token, period.Kind, facts.DeepReview), token).ConfigureAwait(false);
            }
            catch (OperationCanceledException) { }
            catch (MimoProblem error) { problem = error; }
            catch (Exception) { problem = new MimoProblem("未收到完整的 MiMo 报告，可手动重试。"); }
            Dispatch(delegate {
                if (digestRequest != owner || token.IsCancellationRequested || exiting || settings.Digests.Find(period) != record) return;
                digestRequest = null; automaticRequest = false;
                if (result != null)
                {
                    record.Text = result; record.NumbersOnly = numbers; record.Model = DigestSettings.Model; record.DeepReview = facts.DeepReview;
                    record.UsesDiary = facts.UsesDiary || (record.ActionUsesDiary && !String.IsNullOrWhiteSpace(record.NextAction));
                    record.UsesProjects = facts.UsesProjects || (record.UsesProjects && !String.IsNullOrWhiteSpace(record.NextAction));
                    record.TotalTasks = facts.TotalTasks;
                    record.Sources = numbers ? null : facts.Sources;
                    record.Interim = interim; record.AfterDiary = diaryTrigger; record.AsOf = snapshot.ToString("MM-dd HH:mm");
                    record.Generated = DateTimeOffset.Now.ToString("yyyy-MM-dd HH:mm zzz", CultureInfo.InvariantCulture);
                    record.Notice = null; record.RetryUtc = 0;
                }
                else if (problem != null)
                {
                    record.Notice = problem.Message;
                    if (automatic && problem.Retryable && record.Attempts < 3)
                    {
                        record.RetryUtc = DateTime.UtcNow.AddMinutes(30 * record.Attempts).Ticks;
                        record.Notice += " 将在 " + (30 * record.Attempts) + " 分钟后重试。";
                    }
                }
                bool written = Save(store.Save);
                RefreshDigest();
                if (digestWindow != null && ViewedPeriod.Key == period.Key)
                {
                    if (result != null && !automatic) D<TabControl>("DigestTabs").SelectedIndex = 0;
                    DigestMessage(!written ? "结果暂未写入磁盘，森时将重试保存。" : record.Notice ?? period.Name + "已保存在本机。");
                }
            });
            owner.Dispose();
        }
        void CancelDigestRequest()
        {
            var pending = digestRequest;
            digestRequest = null; automaticRequest = false;
            if (pending != null) { try { pending.Cancel(); } catch (ObjectDisposedException) { } }
        }
    }
}
