// SPDX-License-Identifier: MPL-2.0
using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;
using Forestime;

static partial class JournalOffscreenTests
{
    static string ReportBody(Window popup)
    {
        var document = E<RichTextBox>(popup, "ReportText").Document;
        return new System.Windows.Documents.TextRange(document.ContentStart, document.ContentEnd).Text.TrimEnd();
    }
    sealed class DigestReplies : HttpMessageHandler
    {
        public TaskCompletionSource<HttpResponseMessage> Pending;
        public int Count;
        public string Body;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage req, CancellationToken cancel)
        {
            Body = await req.Content.ReadAsStringAsync();
            var answer = Pending;
            Interlocked.Increment(ref Count);
            return await answer.Task;
        }
        public void Reply(int code, string body)
        {
            Pending.SetResult(new HttpResponseMessage((HttpStatusCode)code) { Content = new StringContent(body, Encoding.UTF8, "application/json") });
        }
        // 新版只接收建议。任务编号由同一次请求提供，纯统计没有任务编号。
        public void Advice(string next)
        {
            string index=Body.Contains("[任务1]")?"1":"0";
            Reply(200,"{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":\"{\\\"actions\\\":[{\\\"source\\\":"+index+",\\\"next\\\":\\\""+next+"\\\",\\\"check\\\":\\\"可查到对应清单\\\"}]}\"}}]}");
        }
    }
    static void PumpDigest(Func<bool> done)
    {
        var clock = Stopwatch.StartNew();
        while (!done() && clock.ElapsedMilliseconds < 6500)
        {
            var frame = new DispatcherFrame();
            Dispatcher.CurrentDispatcher.BeginInvoke(DispatcherPriority.ApplicationIdle, new Action(delegate { frame.Continue = false; }));
            Dispatcher.PushFrame(frame); Thread.Sleep(12);
        }
        if (!done()) throw new Exception("Digest operation timed out");
    }
    static void DigestControls(Application app, string output)
    {
        var flags = BindingFlags.Instance | BindingFlags.NonPublic;
        const string ok = "预留时间核对图注并记录图表校对结果";
        DateTime today = DateTime.Today;
        string id = today.ToString("yyyy-MM-dd");
        var initial = new SavedState();
        initial.Work.Days[id] = new long[] { 0, 0, 0, TimeSpan.FromMinutes(35).Ticks };
        initial.Work.RestDays[id] = TimeSpan.FromMinutes(5).Ticks;
        initial.Notebook.Entries.Add(new TaskEntry { Id = "fixture", Started = new DateTimeOffset(today.AddHours(9)),
            Ended = new DateTimeOffset(today.AddHours(10)), Outcome = NoteOutcome.Finished, Result = "样例图表已校对" });
        Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY", null);
        WithController(app, Path.Combine(output, "digest-profile"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            var panes = new System.Collections.Generic.List<Window>(); QuietPresenter(owner, panes);
            var handler = new DigestReplies();
            var clientField = typeof(DesktopController).GetField("digestClient", flags);
            clientField.SetValue(owner, Activator.CreateInstance(clientField.FieldType, flags, null, new object[] { handler }, null));
            Page(main, "CalendarNav"); Grid journal = Journal(main);
            Click(E<Button>(journal, "DayDigestButton"));
            var popup = (Window)typeof(DesktopController).GetField("digestWindow", flags).GetValue(owner);
            Check(popup != null && !popup.IsVisible && E<DatePicker>(popup, "DigestDate").SelectedDate == today, "real calendar opens selected day offscreen");
            var tabs = E<TabControl>(popup, "DigestTabs"); var generate = E<Button>(popup, "GenerateDigest");
            Click(generate); Check(tabs.SelectedIndex == 2 && handler.Count == 0, "missing credential opens settings without sending");
            E<PasswordBox>(popup, "ApiKey").Password = "local-ui-fixture"; Click(E<Button>(popup, "StoreKey"));
            Check(E<TextBlock>(popup, "ConnectionText").Text.Contains("加密") && E<PasswordBox>(popup, "ApiKey").Password.Length == 0, "saved key clears input");
            E<TextBox>(popup, "DigestTime").Text = "25:00"; Click(E<Button>(popup, "SaveDigestSettings"));
            Check(store.Load().Digests.Time == "21:00" && E<TextBlock>(popup, "DigestMessage").Text.Contains("24"), "invalid time rejected");
            E<TextBox>(popup, "DigestTime").Text = "00:00"; E<CheckBox>(popup, "IncludeTaskText").IsChecked = false;
            Click(E<Button>(popup, "SaveDigestSettings")); tabs.SelectedIndex = 1;
            Check(store.Load().Digests.NumbersOnly && !E<TextBox>(popup, "DigestPreview").Text.Contains("样例图表") &&
                E<TextBox>(popup, "DigestPreview").Text.Contains("35分"), "preview uses saved privacy scope");
            E<CheckBox>(popup, "IncludeTaskText").IsChecked = true; tabs.SelectedIndex = 2; Click(E<Button>(popup, "SaveDigestSettings")); tabs.SelectedIndex = 1;
            Check(E<TextBox>(popup, "DigestPreview").Text.Contains("样例图表"), "enabled text appears in preview");
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(generate); Click(generate);
            PumpDigest(() => handler.Count > 0);
            Check(handler.Count == 1 && !generate.IsEnabled && handler.Body.Contains("样例图表"), "single in-flight request with selected day's facts");
            handler.Advice(ok); PumpDigest(() => generate.IsEnabled);
            Check(tabs.SelectedIndex == 0 && ReportBody(popup).Contains("核对图注") && store.Load().Digests.Reports[id].Text.Contains("图表校对"), "answer shown and persisted");
            Click(E<Button>(popup, "ExportDigest"));
            string md = Path.Combine(store.DirectoryPath, "exports", "森时日报-" + id + ".md");
            Check(File.Exists(md) && File.ReadAllText(md).Contains("mimo-v2.6-pro"), "Markdown export through visible entry point");
            Render(popup, Path.Combine(output, "digest-report.png"));
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(generate); PumpDigest(() => handler.Count == 2);
            handler.Reply(401, "private-upstream-echo"); PumpDigest(() => generate.IsEnabled);
            Check(store.Load().Digests.Reports[id].Text.Contains("图表校对") && E<TextBlock>(popup, "ReportCaption").Text.Contains("密钥") &&
                !File.ReadAllText(Path.Combine(store.DirectoryPath, "state.json")).Contains("private-upstream-echo"), "failed regeneration preserves old result and redacts errors");
            E<CheckBox>(popup, "AutoDigest").IsChecked = true; tabs.SelectedIndex = 2; Click(E<Button>(popup, "SaveDigestSettings"));
            var schedule = typeof(DesktopController).GetMethod("CheckDigestSchedule", flags);
            schedule.Invoke(owner, new object[] { DateTime.UtcNow.AddMinutes(3) });
            Check(handler.Count == 2 && store.Load().Digests.Automatic, "manual success prevents duplicate scheduled call");
            var kindBox = E<ComboBox>(popup, "ReportKindBox");
            E<CheckBox>(popup, "AutoWeek").IsChecked = true; E<CheckBox>(popup, "AutoMonth").IsChecked = true;
            Click(E<Button>(popup, "SaveDigestSettings"));
            Check(store.Load().Digests.Weekly && store.Load().Digests.Monthly, "weekly and monthly switches persist");
            Render(popup, Path.Combine(output, "digest-settings.png"));
            popup.Width = popup.MinWidth; popup.Height = popup.MinHeight; Render(popup, Path.Combine(output, "digest-settings-small.png"));
            for (int scope = 1; scope <= 2; scope++)
            {
                string label = scope == 1 ? "周报" : "月报";
                kindBox.SelectedIndex = scope; tabs.SelectedIndex = 1;
                Check(!E<Button>(popup, "ExportDigest").IsEnabled && E<TextBox>(popup, "DigestPreview").Text.Contains("逐日记录") &&
                    E<TextBox>(popup, "DigestPreview").Text.Contains(label), "scope changes source facts and cached report " + scope);
                handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(generate);
                int count = 2 + scope; PumpDigest(() => handler.Count == count);
                Check(handler.Body.Contains(label) && handler.Body.Contains(scope == 1 ? "下周" : "下月"), "UI sends period-specific prompt " + scope);
                handler.Advice(ok+"，测试"+label); PumpDigest(() => generate.IsEnabled);
                Check(ReportBody(popup).Contains("测试" + label) && E<TextBlock>(popup, "ReportCaption").Text.Contains("阶段总结"),
                    "partial period labeled and displayed " + scope);
                if (scope == 1)
                {
                    var report = store.Load().Digests.Reports.Values.Single(r => r.Text.Contains("测试周报"));
                    Check(report.TotalTasks == 1 && report.Sources.Single().Id == "fixture" && E<TextBlock>(popup, "ReportCaption").Text.Contains("展开 1 项"), "weekly report displays captured source coverage");
                    var rich = E<RichTextBox>(popup, "ReportText");
                    var links = rich.Document.Blocks.OfType<System.Windows.Documents.Paragraph>().SelectMany(p => p.Inlines.OfType<System.Windows.Documents.Hyperlink>()).ToList();
                    Check(links.Count==2&&links.All(l=>l.ToolTip.ToString()==report.Sources[0].Label),"same captured source in facts and actionable advice");
                    var link=links.Last();
                    var advice = (System.Windows.Documents.Paragraph)rich.Document.Blocks.LastBlock;
                    rich.Selection.Select(advice.ContentStart, advice.ContentEnd);
                    Click(E<Button>(popup, "KeepWeekAction"));
                    Window editor = panes.Last(); var action = Input(editor, "想试的具体行动");
                    Check(action.Text.Contains("预留时间"), "selected advice seeds an editable next-week action");
                    action.Text = "先核对图注的单位"; Click(ActionButton(editor, "保存行动"));
                    Check(store.Load().Digests.Reports.Values.Any(r => r.NextAction == "先核对图注的单位"), "weekly action stored on its originating report");
                    link.RaiseEvent(new RoutedEventArgs(System.Windows.Documents.Hyperlink.ClickEvent, link));
                    Check(((TaskEntry)E<ListBox>(main, "NoteList").SelectedItem).Id == "fixture", "inline report citation opens its recorded task");
                }
                Click(E<Button>(popup, "ExportDigest"));
                string file = Directory.GetFiles(Path.Combine(store.DirectoryPath, "exports"), "森时" + label + "-*.md").Single();
                Check(File.ReadAllText(file).Contains("工作" + label) && File.ReadAllText(file).Contains("阶段总结") &&
                    store.Load().Digests.Reports.Count == scope + 1, "separate local history and Markdown " + scope);
            }
            kindBox.SelectedIndex = 0;
            E<DatePicker>(popup, "DigestDate").SelectedDate = today.AddDays(-1); Click(generate);
            Check(handler.Count == 4 && E<TextBlock>(popup, "DigestMessage").Text.Contains("没有") && !E<Button>(popup, "ExportDigest").IsEnabled, "empty days skipped and other day content cleared");
            E<DatePicker>(popup, "DigestDate").SelectedDate = today; handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(generate);
            PumpDigest(() => handler.Count == 5);
            Click(E<Button>(journal, "ReviewButton")); Click(E<Button>(journal, "RequestReset")); Click(E<Button>(journal, "ConfirmReset"));
            handler.Advice(ok);
            PumpDigest(() => generate.IsEnabled); Check(store.Load().Digests.Reports.Count == 0 && File.Exists(md) && ReportBody(popup) == "", "reset cannot resurrect outstanding result");
        });
        var auto = new SavedState(); auto.Digests.Automatic = true; auto.Digests.Since = today.AddDays(-1).ToString("yyyy-MM-dd");
        auto.Work.Days[auto.Digests.Since] = new long[] { TimeSpan.TicksPerMinute, 0, 0, 0 };
        WithController(app, Path.Combine(output, "automatic-digest"), auto, delegate(DesktopController owner, Window main, StateStore store) {
            Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY", "isolated-autogen-fixture");
            var handler = new DigestReplies { Pending = new TaskCompletionSource<HttpResponseMessage>() };
            var field = typeof(DesktopController).GetField("digestClient", flags);
            field.SetValue(owner, Activator.CreateInstance(field.FieldType, flags, null, new object[] { handler }, null));
            var schedule = typeof(DesktopController).GetMethod("CheckDigestSchedule", flags);
            var active = typeof(DesktopController).GetField("digestRequest", flags);
            schedule.Invoke(owner, new object[]{ DateTime.UtcNow }); PumpDigest(() => handler.Count == 1);
            Check(store.Load().Digests.Reports[auto.Digests.Since].Attempts == 1, "automatic reservation persisted before response");
            handler.Reply(429, "service-busy"); PumpDigest(() => active.GetValue(owner) == null);
            Check(store.Load().Digests.Reports[auto.Digests.Since].RetryUtc > DateTime.UtcNow.Ticks, "temporary rate limit schedules delayed retry");
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>();
            schedule.Invoke(owner, new object[]{ DateTime.UtcNow.AddHours(1) }); PumpDigest(() => handler.Count == 2);
            handler.Advice(ok); PumpDigest(() => active.GetValue(owner) == null);
            schedule.Invoke(owner, new object[]{ DateTime.UtcNow.AddHours(2) });
            Check(store.Load().Digests.Reports[auto.Digests.Since].Text.Contains("图表校对") && handler.Count == 2 &&
                typeof(DesktopController).GetField("digestWindow", flags).GetValue(owner) == null, "catch-up completes silently and skips subsequent checks");
            Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY", null);
        });
        var both = new SavedState();
        DateTime priorMonth = new DateTime(today.Year, today.Month, 1).AddMonths(-1);
        string prior = priorMonth.ToString("yyyy-MM-dd");
        both.Digests.Weekly = both.Digests.Monthly = true;
        both.Digests.WeekSince = both.Digests.MonthSince = prior;
        both.Digests.Time = "00:00";
        both.Work.Days[prior] = new long[] { TimeSpan.FromMinutes(20).Ticks, 0, 0, 0 };
        WithController(app, Path.Combine(output, "period-catchup"), both, delegate(DesktopController owner, Window main, StateStore store) {
            Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY", "isolated-period-fixture");
            var handler = new DigestReplies();
            var field = typeof(DesktopController).GetField("digestClient", flags);
            field.SetValue(owner, Activator.CreateInstance(field.FieldType, flags, null, new object[] { handler }, null));
            var schedule = typeof(DesktopController).GetMethod("CheckDigestSchedule", flags);
            var active = typeof(DesktopController).GetField("digestRequest", flags);
            for (int i = 0; i < 2; i++)
            {
                handler.Pending = new TaskCompletionSource<HttpResponseMessage>();
                schedule.Invoke(owner, new object[] { DateTime.UtcNow.AddMinutes(i * 2) });
                int calls = i + 1; PumpDigest(() => handler.Count == calls);
                Check(handler.Body.Contains(i == 0 ? "下周" : "下月") && handler.Body.Contains("20分0秒"), "raw records generate scheduled period " + i);
                handler.Advice(ok); PumpDigest(() => active.GetValue(owner) == null);
            }
            schedule.Invoke(owner, new object[] { DateTime.UtcNow.AddMinutes(5) });
            var stored = store.Load().Digests;
            Check(handler.Count == 2 && stored.Reports.Count == 2 && stored.Reports.Values.All(r => !r.Interim) &&
                !stored.Automatic, "completed week and month saved once without any daily reports");
            Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY", null);
        });
    }
}
