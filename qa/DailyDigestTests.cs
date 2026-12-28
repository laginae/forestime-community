// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Forestime;

static class DailyDigestTests
{
    static int checks;
    static void Check(bool ok, string label) { checks++; if (!ok) throw new Exception(label); }
    sealed class Reply : HttpMessageHandler
    {
        public int Code = 200;
        public string Json = "{\"choices\":[{\"finish_reason\":\"stop\",\"message\":{\"content\":\"模拟日报\",\"reasoning_content\":\"隐藏分析\"}}]}";
        public string Uri, Body, Key;
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage req, CancellationToken token)
        {
            Uri = req.RequestUri.AbsoluteUri; Key = req.Headers.GetValues("api-key").Single();
            Body = await req.Content.ReadAsStringAsync();
            token.ThrowIfCancellationRequested();
            return new HttpResponseMessage((HttpStatusCode)Code) { Content = new StringContent(Json, Encoding.UTF8, "application/json") };
        }
    }
    sealed class ModelsReply : HttpMessageHandler
    {
        public int Code = 200;
        public string Json = "{\"object\":\"list\",\"data\":[{\"id\":\"mimo-v2.6-pro\"}]}";
        public string Uri, Key, Method;
        public bool HadBody, FailNetwork;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage req, CancellationToken token)
        {
            Uri = req.RequestUri.AbsoluteUri; Key = req.Headers.GetValues("api-key").Single();
            Method = req.Method.Method; HadBody = req.Content != null;
            token.ThrowIfCancellationRequested();
            if (FailNetwork) throw new HttpRequestException("fixture-secret-upstream");
            return Task.FromResult(new HttpResponseMessage((HttpStatusCode)Code) { Content = new StringContent(Json, Encoding.UTF8, "application/json") });
        }
    }
    static MimoProblem KeyError(MimoClient client, string key)
    {
        try { client.TestKeyAsync(key, CancellationToken.None).GetAwaiter().GetResult(); }
        catch (MimoProblem e) { return e; }
        throw new Exception("expected a sanitized key test failure");
    }
    static void CheckKeyTesting()
    {
        const string fake = "fixture-key-only";
        var handler = new ModelsReply();
        using (var client = new MimoClient(handler))
        {
            Check(client.TestKeyAsync(fake, CancellationToken.None).GetAwaiter().GetResult() &&
                handler.Uri == "https://api.xiaomimimo.com/v1/models" && handler.Method == "GET" && handler.Key == fake && !handler.HadBody,
                "key test authenticates with a bodyless official model-list request");
            handler.Json = "{\"object\":\"list\",\"data\":[{\"id\":\"another-model\"}]}";
            Check(!client.TestKeyAsync(fake, CancellationToken.None).GetAwaiter().GetResult(), "valid authentication can report a missing target model");
            foreach (int code in new[] { 401, 402, 403, 429, 503 })
            {
                handler.Code = code; handler.Json = fake + "-server-echo";
                var error = KeyError(client, fake);
                Check(!error.Message.Contains(fake) && !error.Message.Contains("server-echo"), "key test redacts HTTP " + code);
                if (code == 401) Check(error.Message.Contains("认证"), "401 is an authentication failure");
                if (code == 403) Check(error.Message.Contains("限制"), "403 reports access restrictions");
                if (code == 429) Check(error.Message.Contains("频繁") || error.Message.Contains("额度"), "429 is not reported as an invalid key");
            }
            handler.Code = 200;
            foreach (string bad in new[] { "invalid-" + fake, "{}", "{\"object\":\"list\"}", "{\"object\":\"other\",\"data\":[]}" })
            {
                handler.Json = bad;
                Check(!KeyError(client, fake).Message.Contains(fake), "malformed model response is rejected without echoing content");
            }
            handler.FailNetwork = true;
            Check(KeyError(client, fake).Message.Contains("网络") && !KeyError(client, fake).Message.Contains("fixture-secret"), "network failure is distinct and redacted");
            Check(KeyError(client, "bad key").Message.Contains("填写"), "invalid key syntax is rejected before sending");
            using (var cancel = new CancellationTokenSource())
            {
                cancel.Cancel();
                try { client.TestKeyAsync(fake, cancel.Token).GetAwaiter().GetResult(); throw new Exception("cancelled key test completed"); }
                catch (OperationCanceledException) { checks++; }
            }
        }
    }
    static MimoProblem Error(MimoClient client)
    {
        try { client.GenerateAsync("测试", "fixture-only", CancellationToken.None).GetAwaiter().GetResult(); }
        catch (MimoProblem e) { return e; }
        throw new Exception("expected sanitized failure");
    }
    static void LongerPeriods()
    {
        var friday = new DateTime(2024, 3, 1);
        var week = new ReportPeriod(ReportKind.Week, friday);
        var feb = new ReportPeriod(ReportKind.Month, friday.AddDays(-1));
        Check(week.Start == new DateTime(2024,2,26) && week.End == new DateTime(2024,3,3) && week.DueDate == new DateTime(2024,3,4), "week across a leap month");
        Check(feb.Start.Day == 1 && feb.End.Day == 29 && feb.DueDate == friday && feb.FileDate == "2024-02", "leap-month boundaries");
        var yearWeek = new ReportPeriod(ReportKind.Week, new DateTime(2025,1,1));
        Check(yearWeek.Start.Year == 2024 && yearWeek.End.Year == 2025, "cross-year week");
        var state = new SavedState(); var config = state.Digests;
        config.Weekly = config.Monthly = true; config.WeekSince = config.MonthSince = "2024-02-28";
        DateTime utc = new DateTime(2024,3,4,12,0,0,DateTimeKind.Utc);
        foreach (DateTime date in new[] { feb.Start, feb.End, friday, week.End, week.DueDate })
            state.Work.Days[DigestSettings.Key(date)] = new long[] { 0, TimeSpan.FromMinutes(10).Ticks, 0, 0 };
        state.Work.Days["2024-01-30"] = new long[] { 1000,0,0,0 };
        state.Work.RestDays["2024-02-29"] = TimeSpan.FromMinutes(5).Ticks;
        state.Work.Trees.Add(new PlantedTree { Day = "2024-03-01", Species = 2 });
        var moment = new DateTimeOffset(feb.End.AddHours(23), TimeSpan.Zero);
        state.Notebook.Entries.Add(new TaskEntry { Started = moment, Ended = moment.AddHours(2), Result = "三月才完成",
            TaskName = "跨月实验", CapturedAtStart = true, Plan = "核对样本", Outcome = NoteOutcome.Finished });
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc);
        var march = new ReportPeriod(ReportKind.Month, friday);
        string monthFacts = DigestFacts.Build(work, state.Notebook, feb, new DateTimeOffset(utc), false).Text;
        Check(monthFacts.Contains("记录工时 20分0秒") && monthFacts.Contains("有活动记录 2 天") && !monthFacts.Contains("三月才完成"), "monthly raw totals without future notes");
        string weekFacts = DigestFacts.Build(work, state.Notebook, week, new DateTimeOffset(utc), false).Text;
        Check(weekFacts.Contains("记录工时 30分0秒") && weekFacts.Contains("三月才完成") && weekFacts.Contains("种树 1 棵"), "week includes both months without duplicate tasks");
        string partial = DigestFacts.Build(work, state.Notebook, march, new DateTimeOffset(friday.AddHours(13), TimeSpan.Zero), true).Text;
        Check(partial.Contains("截至 2024-03-01 13:00") && partial.Contains("记录工时 10分0秒") && !partial.Contains("跨月实验") &&
            !partial.Contains("2024-03-03："), "partial current range and numbers-only text");
        Check(config.Next(state, friday.AddHours(20), utc) == null, "month waits until first day at configured time");
        Check(config.Next(state, friday.AddHours(21), utc).Key == feb.Key, "month automatically due after completion; prior months excluded");
        config.Reports[feb.Key] = new DigestReport { Text = "阶段月报", Interim = true };
        Check(config.Next(state, friday.AddDays(1), utc).Key == feb.Key, "eligible partial month replaced by final report");
        config.Reports[feb.Key].Notice = "已发起"; Check(config.Next(state, friday.AddDays(1), utc) == null, "restart does not duplicate pending final");
        config.Reports[feb.Key] = new DigestReport { Text = "完整月报" };
        Check(config.Next(state, week.End.AddHours(23), utc) == null && config.Next(state, week.DueDate.AddHours(21), utc).Key == week.Key,
            "no early week and Monday catch-up");
        config.Reports[week.Key] = new DigestReport { Text = "完整周报" };
        Check(config.Next(state, week.DueDate.AddHours(22), utc) == null && config.Reports.Count == 2, "independent weekly/monthly identities");
        config.Weekly = config.Monthly = false;
        Check(config.Next(state, friday.AddMonths(3), utc) == null, "all schedules off");
        for (int i=0; i<31; i++)
        {
            var at = new DateTimeOffset(friday.AddDays(i).AddHours(9), TimeSpan.Zero);
            state.Notebook.Entries.Add(new TaskEntry { Started=at, Ended=at.AddHours(1), TaskName="三月任务"+i,
                Plan=new string('研', 2000), Result=new string('写', 4000), Outcome=NoteOutcome.Finished });
        }
        string longMonth = DigestFacts.Build(work, state.Notebook, march, new DateTimeOffset(friday.AddMonths(1),TimeSpan.Zero), false).Text;
        Check(longMonth.Length < 17000 && longMonth.Contains("三月任务30") && longMonth.Contains("未展开"), "month text budget samples through the last day");
        var mock = new Reply();
        using (var service = new MimoClient(mock))
        {
            service.GenerateAsync(weekFacts, "fixture", CancellationToken.None, ReportKind.Week).GetAwaiter().GetResult();
            Check(mock.Body.Contains("下周") && !mock.Body.Contains("下月可执行"), "weekly model instructions");
            service.GenerateAsync(monthFacts, "fixture", CancellationToken.None, ReportKind.Month).GetAwaiter().GetResult();
            Check(mock.Body.Contains("下月可执行") && mock.Body.Contains("mimo-v2.6-pro"), "monthly model instructions and same model");
        }
    }
    internal static int Run(string root)
    {
        CheckKeyTesting();
        LongerPeriods();
        string dir = Path.Combine(root, "digest-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        var day = new DateTime(2026, 10, 12);
        var next = day.AddDays(1);
        var stamp = new DateTimeOffset(day.AddHours(9), TimeSpan.Zero);
        var state = new SavedState();
        state.Work.Days[DigestSettings.Key(day)] = new long[] { 0, 0, 0, TimeSpan.FromMinutes(40).Ticks };
        state.Work.RestDays[DigestSettings.Key(day)] = TimeSpan.FromMinutes(5).Ticks;
        state.Work.Trees.Add(new PlantedTree { Day = DigestSettings.Key(day), Species = 1 });
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc);
        var note = new TaskEntry { Started = stamp, Ended = stamp.AddHours(1), TaskName = "实验图", Plan = "列提纲\n核对图表",
            Result = "图表已校对", Outcome = NoteOutcome.Finished, CapturedAtStart = true };
        note.Items[1].Done = true; note.Reviewed = true; state.Notebook.Entries.Add(note);
        state.Notebook.Entries.Add(new TaskEntry { Started = stamp.AddHours(14), Ended = stamp.AddHours(16),
            TaskName = "跨日工作", Plan = "分时记录", Outcome = NoteOutcome.Finished, Result = "次日才完成" });
        state.Notebook.Entries.Add(new TaskEntry { Started = stamp, Mode = TimerMode.Alarm, TaskName = "私人提醒" });
        state.Notebook.Entries.Add(new TaskEntry { Started = stamp.AddHours(14), Ended = stamp.AddHours(16),
            Result = "旧版次日结束文字", Outcome = NoteOutcome.Finished });
        state.Notebook.DraftPlan = "未开始草稿";
        var full = DigestFacts.Build(work, state.Notebook, day, stamp.AddHours(14), false);
        Check(full.HasActivity && full.Text.Contains("40分0秒") && full.Text.Contains("5分0秒") && full.Text.Contains("种树 1"), "day totals");
        Check(full.Text.Contains("图表已校对") && full.Text.Contains("[已勾选] 核对图表") && full.Text.Contains("[未勾选] 列提纲"), "checked plan and separate result");
        Check(full.Text.Contains("勾选 1 / 2") && full.Text.Contains("截至 23:00"), "reviewed denominator and partial day");
        Check(!full.Text.Contains("次日才完成") && !full.Text.Contains("私人提醒") && !full.Text.Contains("未开始草稿")
            && !full.Text.Contains("旧版次日结束文字"), "date and text boundaries including old titles");
        string numbers = DigestFacts.Build(work, state.Notebook, day, stamp, true).Text;
        Check(!numbers.Contains("实验图") && !numbers.Contains("图表") && numbers.Contains("勾选 1 / 2"), "numbers only");
        Check(DigestFacts.Build(work, state.Notebook, next, stamp.AddDays(2), false).Text.Contains("次日才完成"), "cross-midnight result on end day");
        var empty = DigestFacts.Build(work, state.Notebook, day.AddDays(-1), stamp, false);
        Check(!empty.HasActivity && empty.Text.Contains("无覆盖"), "empty date and unknown coverage");
        for (int i = 0; i < 80; i++) state.Notebook.Entries.Add(new TaskEntry { Started = stamp, Ended = stamp,
            TaskName = "超长", Result = new String('研', 7999) + "🌲", Plan = new String('计', 18000) });
        string longFacts = DigestFacts.Build(work, state.Notebook, day, stamp, false).Text;
        Check(longFacts.Length < 16400 && longFacts.Contains("未展开") && longFacts.Contains("节选"), "truncation declared");
        var config = state.Digests;
        TimeSpan time;
        Check(DigestSettings.TryTime("0:00", out time) && time == TimeSpan.Zero && DigestSettings.TryTime("23:59", out time), "local clock values");
        Check(!DigestSettings.TryTime("24:00", out time) && !DigestSettings.TryTime("12:60", out time), "invalid times");
        config.Normalize(); Check(!config.Automatic && config.Time == "21:00", "opt-in defaults");
        config.Automatic = true; config.Since = DigestSettings.Key(day);
        state.Work.Days[DigestSettings.Key(day.AddDays(-2))] = new long[] { 10, 0, 0, 0 };
        Check(config.Next(state, day.AddHours(20), day.ToUniversalTime()) == null, "before local time skips pre-activation history");
        Check(config.Next(state, day.AddHours(21), day.ToUniversalTime()).Start == day, "due at configured time");
        Check(config.Next(state, next.AddHours(7), day.ToUniversalTime()).Start == day, "catch up while today not due");
        config.Reports[DigestSettings.Key(day)] = new DigestReport { Text = "已写" };
        Check(config.Next(state, next.AddHours(7), day.ToUniversalTime()) == null, "no duplicate manual or automatic report");
        var attempt = new DigestReport { Attempts = 1 }; config.Reports[DigestSettings.Key(next)] = attempt;
        DateTime utc = DateTime.UtcNow;
        Check(config.Next(state, next.AddDays(2), utc) == null, "persisted ambiguous attempt blocks rebilling");
        attempt.RetryUtc = utc.AddMinutes(30).Ticks;
        Check(config.Next(state, next.AddDays(2), utc) == null && config.Next(state, next.AddDays(2), utc.AddMinutes(30)).Start == next, "bounded retry when due");
        var store = new StateStore(dir); Check(store.Save(state) && store.Load().Digests.Find(day).Text == "已写", "restart persistence");
        string legacy = Path.Combine(dir, "old-profile"); Directory.CreateDirectory(legacy);
        File.WriteAllText(Path.Combine(legacy, "state.json"), "{\"Version\":1,\"SoundEnabled\":true}");
        var migrated = new StateStore(legacy).Load().Digests;
        Check(!migrated.Automatic && migrated.Reports.Count == 0 && migrated.Time == "21:00", "old profiles stay offline");
        var credential = new MimoCredential(dir); const string fake = "synthetic-for-local-roundtrip";
        credential.Save(fake);
        byte[] sealedKey = File.ReadAllBytes(Path.Combine(dir, "mimo-key.dpapi"));
        Check(credential.Read() == fake && !Encoding.UTF8.GetString(sealedKey).Contains(fake), "Windows DPAPI round trip");
        credential.Save("second-fixture"); Check(credential.Read() == "second-fixture", "atomic key rotation");
        File.WriteAllBytes(Path.Combine(dir, "mimo-key.dpapi"), new byte[] { 1, 2, 3 });
        try { credential.Read(); throw new Exception("bad key accepted"); } catch (MimoProblem e) { Check(e.Message.Contains("重新填写"), "unreadable credential"); }
        credential.Forget(); Check(!credential.HasLocal && !File.ReadAllText(Path.Combine(dir, "state.json")).Contains(fake), "forget and state separation");
        var handler = new Reply();
        using (var client = new MimoClient(handler))
        {
            string summary = client.GenerateAsync(full.Text, fake, CancellationToken.None).GetAwaiter().GetResult();
            Check(summary == "模拟日报" && handler.Uri == "https://api.xiaomimimo.com/v1/chat/completions" && handler.Key == fake, "service, auth and public answer");
            var payload = new JavaScriptSerializer().Deserialize<System.Collections.Generic.Dictionary<string,object>>(handler.Body);
            Check((string)payload["model"] == "mimo-v2.6-pro" && handler.Body.Contains("disabled") && !handler.Body.Contains(fake), "Pro non-thinking payload");
            foreach (int code in new[]{ 302, 400, 401, 402, 403, 429, 503 }) {
                handler.Code = code; handler.Json = fake;
                var failure = Error(client);
                Check(!failure.Message.Contains(fake) && failure.Retryable == (code == 429 || code == 503), "redacted HTTP " + code);
            }
            handler.Code = 200;
            foreach (string bad in new[] { "malformed-" + fake, "{\"choices\":[]}", "{\"choices\":[{\"finish_reason\":\"length\",\"message\":{\"content\":\"截断\"}}]}" }) {
                handler.Json = bad; Check(!Error(client).Message.Contains(fake), "reject incomplete or malformed");
            }
        }
        var log = new ReviewLog(dir, Path.Combine(dir, "logs"), work.ReviewId);
        string exported = Path.Combine(dir, "日报.md"); log.ExportDigest(exported, new ReportPeriod(ReportKind.Day, day), config.Find(day));
        Check(File.ReadAllText(exported).Contains("已写"), "Markdown export");
        string message; Check(log.ResetHistory(store, state, work, utc, out message) && store.Load().Digests.Reports.Count == 0 &&
            state.Digests.Automatic && File.Exists(exported), "reset clears generated history and retains export and settings");
        return checks;
    }
}
