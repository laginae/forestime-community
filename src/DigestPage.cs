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
        readonly TextAccess textAccess;
        MimoCredential digestKey { get { return textAccess.Credential(TextService.MiMo); } }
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
                digestWindow = DesktopViews.Load<Window>("DigestWindow");
                digestWindow.Resources.MergedDictionaries.Add(window.Resources);
                digestWindow.SourceInitialized += delegate { UiTheme.PolishWindow(digestWindow); };
                digestWindow.Language = XmlLanguage.GetLanguage(DisplayLanguage.Enabled ? "en-US" : "zh-CN");
                digestWindow.Icon = window.Icon;
                if(coachHost.TrainingEnabled){
                    var activity=D<Button>("ActivityDigest");
                    activity.Content=L("运动周复盘","Exercise week");activity.Visibility=Visibility.Visible;
                    activity.Click+=delegate{OpenActivityReview(D<DatePicker>("DigestDate").SelectedDate??DateTime.Today);};
                }
                var provider=D<ComboBox>("TextProvider");
                D<TextBlock>("ProviderLabel").Text=L("文本服务","Text service");
                provider.ItemsSource=new[]{L("小米 MiMo","Xiaomi MiMo"),"DeepSeek Flash",TextService.Router.Name,TextService.Gemini.Name,TextService.GeminiPro.Name};
                provider.SelectedIndex=Math.Max(0,Array.IndexOf(TextService.Providers,settings.Digests.Service));
                provider.SelectionChanged+=delegate{
                    ResetKeyTest(); D<PasswordBox>("ApiKey").Clear();
                    DigestMessage(""); RefreshConnection();
                };
                D<Button>("SwitchProvider").Click+=delegate{SwitchProvider();};
                D<CheckBox>("AutoDigest").IsChecked = settings.Digests.Automatic;
                var aiModel=D<ComboBox>("DigestModel");
                D<TextBlock>("ModelLabel").Text=L("MiMo 模型","MiMo model");
                aiModel.ItemsSource=new[]{L("自动 · 常规报告用 Pro，其余用 Flash","Auto · Pro for regular reports, Flash otherwise"),"MiMo V2.6 Flash","MiMo V2.6 Pro"};
                aiModel.SelectedIndex=settings.Digests.ModelChoice;
                aiModel.SelectionChanged+=delegate{RefreshConnection();};
                var triggers = D<ComboBox>("DailyTriggerBox");
                triggers.ItemsSource = new[] {
                    L("定时生成当天日报","Today at a set time"),
                    L("次日写完三行日志后生成昨日日报","Yesterday after journaling"),
                    L("当天写完三行日志后生成当天日报","Today after journaling")
                };
                triggers.SelectedIndex = (int)settings.Digests.Trigger;
                D<CheckBox>("AutoWeek").IsChecked = settings.Digests.Weekly;
                D<CheckBox>("AutoMonth").IsChecked = settings.Digests.Monthly;
                var kinds = D<ComboBox>("ReportKindBox");
                kinds.ItemsSource = new[] { "日报", "周报", "月报" }; kinds.SelectedIndex = 0;
                kinds.SelectionChanged += delegate { ClearProjectConsent(); DigestMessage(""); RefreshDigest(); };
                D<CheckBox>("IncludeTaskText").IsChecked = !settings.Digests.NumbersOnly;
                D<TabItem>("LedgerTab").Header=L("本机依据","Evidence");
                D<Button>("JumpAdvice").Content=L("看建议 ↓","Advice ↓");
                D<Button>("JumpAdvice").Click+=delegate{D<RichTextBox>("ReportText").ScrollToEnd();};
                D<TextBlock>("LedgerHint").Text=L("先在本机核对用时和任务，无需联网","Review your time and sessions offline");
                D<Button>("StartEvidence").Content=L("查看本机依据","See evidence");
                D<Button>("StartEvidence").Click+=delegate{D<TabControl>("DigestTabs").SelectedIndex=3;};
                D<Button>("UpdateLedger").Content=L("刷新","Refresh");
                D<Button>("UpdateLedger").Click+=delegate{RefreshDigest();};
                D<CheckBox>("IncludeTaskText").Click+=delegate{
                    if(D<CheckBox>("IncludeTaskText").IsChecked!=true){
                        ClearProjectConsent();
                        if(digestRequest!=null&&!settings.Digests.NumbersOnly)CancelDigestRequest();
                    }
                    RefreshDigest();
                };
                D<CheckBox>("DeepReview").IsChecked = settings.Digests.DeepReview;
                D<CheckBox>("DeepReview").Click += delegate { RefreshDigest(); };
                D<CheckBox>("IncludeProjectSummary").Click += delegate { RefreshDigest(); };
                digestWindow.IsVisibleChanged += delegate { if (digestWindow != null && !digestWindow.IsVisible) ClearProjectConsent(); };
                D<TextBox>("DigestTime").Text = settings.Digests.Time;
                D<DatePicker>("DigestDate").SelectedDateChanged += delegate { ClearProjectConsent(); DigestMessage(""); RefreshDigest(); };
                D<TabControl>("DigestTabs").SelectionChanged += delegate(object sender, SelectionChangedEventArgs e) {
                    if(e.OriginalSource==sender){
                        if(D<TabControl>("DigestTabs").SelectedIndex!=2&&EditingService!=settings.Digests.Service)
                            provider.SelectedIndex=Math.Max(0,Array.IndexOf(TextService.Providers,settings.Digests.Service));
                        ClearProjectConsent(); RefreshDigest();
                    }
                };
                D<Button>("SaveDigestSettings").Click += delegate {
                    if (ApplyDigestSettings()) { DigestMessage("设置已保存。"); RefreshDigest(); }
                };
                D<Button>("GenerateDigest").Click += delegate {
                    if (!ApplyDigestSettings()) return;
                    if (!TextAvailable)
                    {
                        D<TabControl>("DigestTabs").SelectedIndex = 2;
                        DigestMessage(L("请在连接设置中保存密钥 · ","Save a key in Connection · ")+ServiceName); return;
                    }
                    BeginDigest(ViewedPeriod, false);
                };
                D<Button>("ExportDigest").Click += delegate { ExportDayDigest(); };
                D<Button>("KeepWeekAction").Click += delegate { EditWeekAction(); };
                D<Button>("UseReportPlan").Content=L("转为计划…","Plan from report…");
                D<Button>("DiscussReport").Content=L("对话定计划","Plan together");
                D<Button>("DiscussReport").Click+=delegate {
                    var saved=settings.Digests.Find(ViewedPeriod);
                    string choice=D<RichTextBox>("ReportText").Selection.Text.Trim();
                    if(choice.Length==0&&saved!=null)choice=saved.NextAction??"";
                    if(choice.Length>3500){DigestMessage(L("选文超过 3500 字，请缩短后再试。","Select up to 3500 characters."));return;}
                    var start=ViewedPeriod.Kind==ReportKind.Week?WorkStatistics.WeekStart(DateTime.Today).AddDays(7):DateTime.Today.AddDays(1);
                    StartPlanChat(choice,start,null,String.IsNullOrWhiteSpace(choice)?null:saved);
                };
                D<Button>("UseReportPlan").Click+=delegate {
                    var saved=settings.Digests.Find(ViewedPeriod);
                    string choice=D<RichTextBox>("ReportText").Selection.Text.Trim();
                    if(choice.Length==0 && saved!=null)choice=saved.NextAction??"";
                    if(choice.Length==0){DigestMessage(L("请先选中要转为计划的文字。","Select an action in the report first."));return;}
                    if(choice.Length>3500){DigestMessage(L("请选取 3500 字以内的行动。","Select up to 3500 characters."));return;}
                    if(saved!=null&&(saved.UsesDiary||saved.UsesProjects)){
                        StartPlanChat(choice,DateTime.Today.AddDays(1),null,saved);return;
                    }
                    Assistant(null,ViewedPeriod.Kind==ReportKind.Week?WorkStatistics.WeekStart(DateTime.Today).AddDays(7):DateTime.Today.AddDays(1),choice,false,ViewedPeriod.Kind==ReportKind.Week);
                };
                D<Button>("TestKey").Click += delegate { BeginKeyTest(); };
                D<PasswordBox>("ApiKey").PasswordChanged += delegate { ResetKeyTest(); };
                D<Button>("StoreKey").Click += delegate {
                    try {
                        ResetKeyTest();
                        Credential(EditingService).Save(EnteredKey(D<PasswordBox>("ApiKey").Password));
                        if(EditingService.SameAccount(settings.Digests.Service)){StopSageVoice();textAccess.Invalidate();CancelDigestRequest();}
                        D<PasswordBox>("ApiKey").Clear(); RefreshDigest();
                        lastDigestCheck = DateTime.MinValue; DigestMessage(EditingService.Name+L(" 密钥已保存。"," key saved.")+
                            (EditingService==settings.Digests.Service?"":L(" 如需使用，请确认切换。"," Select Switch to activate.")));
                    } catch (Exception ex) { CredentialProblem(ex); }
                };
                D<Button>("ForgetKey").Click += delegate {
                    try {
                        ResetKeyTest();
                        Credential(EditingService).Forget();
                        if(EditingService.SameAccount(settings.Digests.Service)){StopSageVoice();textAccess.Invalidate();CancelDigestRequest();}
                        D<PasswordBox>("ApiKey").Clear(); RefreshDigest();
                        DigestMessage("已移除森时保存的本机密钥。");
                        if(Credential(EditingService).Available)DigestMessage(L("已移除本机密钥，MiMo 仍可使用 FORESTIME_COMMUNITY_MIMO_API_KEY。","Saved key removed. FORESTIME_COMMUNITY_MIMO_API_KEY remains available to MiMo."));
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
        // 问道、口令与朗读保留各自的连接。这里只选择报告、计划和训练使用的文本服务。
        int textGeneration { get { return textAccess.Generation; } }
        MimoCredential Credential(TextService service) { return textAccess.Credential(service); }
        TextService EditingService {get{int i=D<ComboBox>("TextProvider").SelectedIndex;return i<0?TextService.MiMo:TextService.Providers[i];}}
        string ServiceName {get{return settings.Digests.Service==null?L("未选择","Not selected"):settings.Digests.Service.Name;}}
        bool TextAvailable {get{return settings.Digests.Service!=null&&Credential(settings.Digests.Service).Available;}}
        string TextKeyFor(string model){return Credential(settings.Digests.Service).ReadFor(model);}
        string TextModel(bool dialogue){return settings.Digests.ModelFor(dialogue);}
        string EnteredKey(string input)
        {
            return textAccess.Validate(input,EditingService,L("该密钥已用于另一项服务，请核对。","This key is used by the other provider. Check the selection."));
        }
        void SwitchProvider()
        {
            var service=EditingService;
            var before=settings.Digests;
            if(before.Service==service)return;
            if(digestRequest!=null||keyTestRequest!=null||D<PasswordBox>("ApiKey").Password.Length!=0){
                DigestMessage(L("请先完成请求，并保存或清空密钥输入框。","Finish current requests, then save or clear the key."));return;
            }
            if(!Credential(service).Available){
                DigestMessage(L("请先保存 ","Save a key first · ")+service.Name+" API Key");return;
            }
            try{Credential(service).Read();}
            catch(Exception ex){CredentialProblem(ex);return;}
            if(!textAccess.ChangeProvider(service,settings,Projects.Flags,()=>Save(store.Save))){
                DigestMessage(L("未能保存，仍使用原服务。","Could not save. The previous service is still active."));return;
            }
            ClearProjectConsent();
            foreach(string field in new[]{"AutoDigest","AutoWeek","AutoMonth","IncludeTaskText"})D<CheckBox>(field).IsChecked=false;
            D<CheckBox>("DeepReview").IsChecked=before.DeepReview;
            D<ComboBox>("DigestModel").SelectedIndex=before.ModelChoice;
            D<ComboBox>("DailyTriggerBox").SelectedIndex=(int)before.Trigger;
            D<TextBox>("DigestTime").Text=before.Time;
            RefreshDiaryService();
            if(chatDesk!=null)chatDesk.OnProviderChanged();
            if(planDesk!=null)planDesk.OnProviderChanged();
            RefreshDigest();
            StopSageVoice();DigestMessage(L("已切换到 ","Now using ")+service.Name+L("。仅发送统计，自动报告和日志授权已关闭。"," · Statistics only. Automatic reports and journal access are off."));
        }
        void RefreshDiaryService()
        {
            var box=C<CheckBox>("DiaryAiOption");
            box.Content=L("纳入 ","Include in ")+ServiceName+L(" 总结"," reports");
            box.ToolTip=L("允许已保存的三行日志参与工作总结及经确认的计划请求。当前服务为 ","Allow saved journal data in reports and approved planning requests. Provider · ")+ServiceName;
            box.IsChecked=settings.DiaryForAi;
            box.IsEnabled=!diaryBroken&&settings.Digests.Service!=null;
        }
        void RefreshConnection()
        {
            if(digestWindow==null)return;
            var service=EditingService;
            bool active=service==settings.Digests.Service,deep=service!=TextService.MiMo;
            var key=Credential(service);
            bool local=key.HasLocal;
            var model=settings.Digests.ModelForChoice(D<ComboBox>("DigestModel").SelectedIndex,D<CheckBox>("DeepReview").IsChecked==true);
            string target=ServiceName+" · "+model;
            D<TextBlock>("ActiveService").Text=L("生成目标  ·  ","Generate with  ·  ")+target+
                L("  ·  可能计费","  ·  May incur charges");
            D<TextBlock>("PreviewTarget").Text=target+L(" 将收到以下资料。离开本页取消项目授权，含项目的报告仅存本机。"," will receive the data below. Project consent expires on leaving. Reports with projects stay local.");
            D<TextBlock>("ProviderState").Text=active?L("当前使用","Active"):L("尚未启用","Inactive");
            D<TextBlock>("ConnectionText").Text=service.Name+"  ·  "+(local?L("已为当前 Windows 账户加密保存。","Encrypted for this Windows account."):
                key.Available?L("使用环境变量 FORESTIME_COMMUNITY_MIMO_API_KEY。","Using FORESTIME_COMMUNITY_MIMO_API_KEY.") :L("未配置。请填写本服务的 API Key。","Enter this provider’s API key."));
            D<TextBlock>("ProviderSecretHint").Text=L("密钥由 Windows 加密保存，迁移时不携带。","Windows protects each key. Excluded from transfers.")+
                (deep?"":L(" 也可用 FORESTIME_COMMUNITY_MIMO_API_KEY。"," FORESTIME_COMMUNITY_MIMO_API_KEY also works."));
            D<TextBlock>("ProviderTestHint").Text=(service.IsRouter?L("只查密钥 · ","Key only · "):L("只查询模型列表 · ","Check models only · "))+new Uri(service.ModelsUrl).Host;
            D<Button>("ForgetKey").IsEnabled=local;
            D<Button>("StoreKey").Content=local?L("替换密钥","Replace key"):L("保存密钥","Save key");
            D<Border>("SwitchPanel").Visibility=active?Visibility.Collapsed:Visibility.Visible;
            D<TextBlock>("SwitchHint").Text=L("切换后，报告、计划、林间问道、教练和运动复盘的文本请求将发给 ","Switch reports, planning, forest chat, coaching and exercise reviews to ")+service.Name+
                L("。将重置为仅统计，关闭自动报告及日志、项目授权，并放弃未保存的报告设置。"," with statistics only. This disables automatic reports, journal and project access and discards unsaved report settings.");
            D<Button>("SwitchProvider").Content=L("确认切换到 ","Switch to ")+service.Name;
            D<TextBlock>("ProviderScope").Text= (deep?service.FixedModel+" · ":"")+(service.IsRouter?L("经 OpenRouter 转交模型服务商。三种模型共用社区文本密钥。费用因模型而异，语音另设。","OpenRouter forwards input to a model provider. All three models share one Community text key. Prices vary. Voice keys are separate.") :
                L("报告、计划、运动与问道共用文本服务，不自动切换。语音另设。","Reports, planning, exercise and guide chat use this service. Audio is separate."));
            D<Expander>("ProviderDiagnostics").Header=service.Name+L(" · 本次用量与连接诊断"," · Session usage and diagnostics");
            D<TextBlock>("ProviderUsage").Text=(digestClient==null?new TextUsage():digestClient.Usage(service)).Summary(LanguageEnglish);
            D<TextBlock>("UsageNotes").Text=service.ChatUrl+"\n"+L("仅按响应中的用量统计，不含密钥测试、问道和语音。完整回复仍需本机核对。费用以服务账单为准。","Reported usage only. Excludes key tests, guides and audio. Complete replies still require local validation. Check your provider for billing.");
            D<StackPanel>("SchedulePanel").Visibility=active?Visibility.Visible:Visibility.Collapsed;
            D<WrapPanel>("ModelPanel").Visibility=!deep?Visibility.Visible:Visibility.Collapsed;
            D<Button>("SaveDigestSettings").IsEnabled=active;
            D<Button>("GenerateDigest").IsEnabled=active&&digestRequest==null&&ViewedPeriod.Start<=DateTime.Today;
        }

        void BeginKeyTest()
        {
            if (keyTestRequest != null || digestWindow == null || disposed || exiting) return;
            string input = D<PasswordBox>("ApiKey").Password;
            string key, source;
            try
            {
                bool entered = input.Length > 0;
                key = entered ? EnteredKey(input) : Credential(EditingService).Read();
                source=entered?L("输入的密钥","Entered key"):Credential(EditingService).HasLocal?L("已保存的密钥","Saved key"):L("环境变量中的密钥","Environment key");
            }
            catch (MimoProblem ex) { D<TextBlock>("KeyTestMessage").Text = ex.Message; return; }
            if (digestClient == null) digestClient = new MimoClient();
            var request = new CancellationTokenSource(); keyTestRequest = request;
            D<Button>("TestKey").IsEnabled = false;
            D<TextBlock>("KeyTestMessage").Text = L("正在验证密钥…","Checking key…");
            RunKeyTest(key, source, request,EditingService);
        }

        async void RunKeyTest(string key, string source, CancellationTokenSource owner, TextService service)
        {
            bool? hasModel = null; string error = null;
            CancellationToken token = owner.Token;
            try { hasModel = await digestClient.TestKeyAsync(key, token,service).ConfigureAwait(false); }
            catch (OperationCanceledException) { }
            catch (MimoProblem problem) { error = problem.Message; }
            catch (Exception) { error = "未能完成密钥测试，请稍后重试。"; }
            Dispatch(delegate
            {
                if (keyTestRequest != owner || token.IsCancellationRequested || digestWindow == null || exiting) return;
                keyTestRequest = null;
                D<Button>("TestKey").IsEnabled = true;
                var found=L("可见","listed");var missing=L("未显示","not listed");
                D<TextBlock>("KeyTestMessage").Text = hasModel.HasValue ? source+L("通过认证 · "," authenticated · ")+
                    (service.IsRouter?L("密钥有效，未测试模型权限","Key valid. Model access not tested"):service==TextService.DeepSeek?TextService.DeepModel+" "+(hasModel.Value?found:missing):
                    "Pro "+(hasModel.Value?found:missing)+" · Flash "+(digestClient.ListsFlash?found:missing))+
                    L("。实际使用还取决于账户额度和权限。"," · Subject to quota and access.") : error;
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
            if(EditingService!=settings.Digests.Service)return false;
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
            int route = Math.Max(0,D<ComboBox>("DigestModel").SelectedIndex);
            string time = at.ToString(@"hh\:mm");
            var trigger = (DailyTrigger)Math.Max(0, D<ComboBox>("DailyTriggerBox").SelectedIndex);
            if (route==config.ModelChoice && deep == config.DeepReview && auto == config.Automatic && week == config.Weekly && month == config.Monthly && numbers == config.NumbersOnly && time == config.Time && trigger == config.Trigger) return true;
            string today = DigestSettings.Key(DateTime.Today);
            string since = trigger == DailyTrigger.NextDiary ? DigestSettings.Key(DateTime.Today.AddDays(-1)) : today;
            var updated = new DigestSettings { TextProvider=config.TextProvider, ModelChoice=route, DeepReview = deep, Automatic = auto, Weekly = week, Monthly = month, Time = time, NumbersOnly = numbers, Trigger = trigger,
                Since = auto && (!config.Automatic || trigger != config.Trigger) ? since : config.Since, WeekSince = week && !config.Weekly ? today : config.WeekSince,
                MonthSince = month && !config.Monthly ? today : config.MonthSince, Reports = config.Reports };
            settings.Digests = updated;
            if (!Save(store.Save))
            {
                settings.Digests = config; DigestMessage("设置未写入，稍后可重试。"); return false;
            }
            if (digestRequest!=null&&((numbers&&!config.NumbersOnly)||route!=config.ModelChoice||
                automaticRequest&&(!updated.Enabled(activePeriod.Kind)||deep!=config.DeepReview||numbers!=config.NumbersOnly||
                (activePeriod.Kind==ReportKind.Day&&trigger!=config.Trigger))))CancelDigestRequest();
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
            ShowReportActions(saved ? report : null,period,busyHere);
            D<Button>("JumpAdvice").Visibility=saved&&report.EvidenceVersion>0?Visibility.Visible:Visibility.Collapsed;
            D<StackPanel>("EvidenceStart").Visibility=!saved&&!busyHere?Visibility.Visible:Visibility.Collapsed;
            if(D<TabControl>("DigestTabs").SelectedIndex==3)ShowEvidence(period);
            string caption = saved ? "生成于 " + report.Generated + " · " + (report.NumbersOnly ? "仅统计" : "含任务记录") :
                "这段时间还没有" + period.Name + "。可以先查看准备发送的记录。";
            if (saved && report.Interim) caption += " · 阶段总结，截至 " + report.AsOf;
            if (saved && report.UsesProjects) caption += " · 含项目资料，仅本机保存";
            if (saved && report.EvidenceVersion==0)caption+=L(" · 旧版报告，未区分本机事实与模型内容"," · Legacy report, mixed sources");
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
            if (!TextAvailable) return;
            var due = settings.Digests.Next(settings, work.LocalMoment(utcNow).DateTime, utcNow,
                settings.DiaryForAi && !settings.Digests.NumbersOnly && !diaryBroken ? diary.Entries.Keys : null, diaryBroken ? null : diary);
            if (due != null) BeginDigest(due, true);
        }
        void BeginDigest(ReportPeriod period, bool automatic)
        {
            if (digestRequest != null || disposed || exiting || !TextAvailable) return;
            DateTime utc = DateTime.UtcNow;
            engine.RecordWorkThrough(utc);
            bool numbers = settings.Digests.NumbersOnly;
            var snapshot = work.LocalMoment(utc);
            bool projects = !automatic && IncludeProjectsThisTime();
            DigestFacts facts = FactsForRequest(period, snapshot, numbers, settings.Digests.DeepReview, projects);
            if (projects) ClearProjectConsent();
            try{TextBoundary.CheckReport(facts,numbers,settings.DiaryForAi&&!diaryBroken,projects,automatic);}
            catch(MimoProblem issue){
                DigestMessage(issue.Message);
                if(automatic)lastDigestCheck=DateTime.UtcNow;
                return;
            }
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
            string model=settings.Digests.ModelFor(facts.DeepReview);
            // Router models share a key, but the label must follow the model of this request.
            var destination=TextService.ForModel(model);
            var credential=Credential(destination);
            try
            {
                Action<int> progress = automatic ? (Action<int>)null : delegate(int chars)
                {
                    Dispatch(delegate
                    {
                        if (digestRequest != owner || token.IsCancellationRequested || exiting || digestWindow == null || ViewedPeriod.Key != period.Key) return;
                        DigestMessage(destination.Name + L(" 正在流式生成报告 · 已接收 " + chars + " 字…", " streaming report · " + chars + " chars received…"));
                    });
                };
                var reply = await Task.Run(() => client.ReportAsync(facts.Text,credential.ReadFor(model),token,period.Kind,facts.DeepReview,model,facts.Sources.Count,progress),token).ConfigureAwait(false);
                token.ThrowIfCancellationRequested();
                result=facts.Evidence.Compose(reply,facts,destination.Name);
            }
            catch (OperationCanceledException) { }
            catch (MimoProblem error) { problem = error; }
            catch (Exception) { problem = new MimoProblem("未收到完整的 AI 报告，可手动重试。"); }
            Dispatch(delegate {
                if (digestRequest != owner || token.IsCancellationRequested || exiting || settings.Digests.Find(period) != record) return;
                digestRequest = null; automaticRequest = false;
                if(result!=null&&((facts.UsesDiary&&(!settings.DiaryForAi||diaryBroken))||(!numbers&&settings.Digests.NumbersOnly))){
                    problem=new MimoProblem("发送范围已收窄，本次结果已丢弃。");result=null;
                }
                if (result != null)
                {
                    record.Text = result; record.NumbersOnly = numbers; record.Model = model; record.DeepReview = facts.DeepReview;
                    record.UsesDiary = facts.UsesDiary || (record.ActionUsesDiary && !String.IsNullOrWhiteSpace(record.NextAction));
                    record.UsesProjects = facts.UsesProjects || (record.UsesProjects && !String.IsNullOrWhiteSpace(record.NextAction));
                    record.TotalTasks = facts.TotalTasks;
                    record.Sources = numbers ? null : facts.Sources;
                    record.EvidenceVersion=1;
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
