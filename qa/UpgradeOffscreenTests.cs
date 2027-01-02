// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Threading;
using Forestime;

static partial class JournalOffscreenTests
{
    static readonly BindingFlags internals = BindingFlags.NonPublic | BindingFlags.Public | BindingFlags.Instance;
    static T Field<T>(object owner, string name)
    {
        return (T)owner.GetType().GetField(name, internals).GetValue(owner);
    }

    static object Call(object o, string name, params object[] args)
    {
        return o.GetType().GetMethod(name, internals).Invoke(o, args);
    }

    static Window Pane(DesktopController d, string field)
    {
        var pane = Field<object>(d, field);
        return pane == null ? null : Field<Window>(pane, "View");
    }

    static IEnumerable<T> In<T>(Window w)
        where T : DependencyObject
    {
        return Visuals<T>((FrameworkElement)w.Content);
    }

    static Button ActionButton(Window w, string caption)
    {
        return In<Button>(w).First(b => Object.Equals(b.Content, caption));
    }

    static TextBox Input(Window w, string name)
    {
        return In<TextBox>(w).Single(b => AutomationProperties.GetName(b) == name);
    }

    static void Layout(Window w)
    {
        FrameworkElement c = (FrameworkElement)w.Content;
        var size = new Size(w.Width, w.Height);
        c.Measure(size);
        c.Arrange(new Rect(size));
        c.UpdateLayout();
    }

    static void QuietPresenter(DesktopController d, List<Window> windows)
    {
        d.GetType().GetProperty("PresentTool", internals).SetValue(d, new Action<Window, bool>((v, quiet) =>
        {
            Layout(v);
            if (!windows.Contains(v))
                windows.Add(v);
        }), null);
    }

    static void UpgradeControls(Application app, string output)
    {
        var start = new SavedState
        {
            SoundEnabled = false
        };
        start.Notebook.Enabled = true;
        start.DraftTaskName = "写作实验";
        SavedState restSnapshot = null;
        WithController(app, Path.Combine(output, "workday"), start, delegate (DesktopController d, Window main, StateStore store)
        {
            var shown = new List<Window>();
            QuietPresenter(d, shown);
            Click(E<Button>(main, "StartButton"));
            DateTime utc = DateTime.UtcNow;
            string day = DateTime.Today.ToString("yyyy-MM-dd");
            Call(d, "DiaryTick", utc);
            var diary = Pane(d, "diaryPane");
            Check(diary != null && !diary.IsVisible && store.Load().Timer.State == (int)RunState.Running, "work starts before non-focusing diary");
            var inputs = Field<TextBox[]>(d, "diaryFields");
            inputs[0].Text = "昨日完成图表复核";
            inputs[1].Text = "先确认单位";
            Render(diary, Path.Combine(output, "three-lines.png"));
            Click(ActionButton(diary, "一小时后提醒"));
            var book = Field<DiaryBook>(d, "diary");
            long due = book.Prompts[day].DueUtc;
            Check(due >= utc.AddMinutes(59).Ticks && Pane(d, "diaryPane") == null && book.Prompts[day].Draft.Improve == "先确认单位", "one-hour snooze saves draft separately");
            Call(d, "DiaryTick", new DateTime(due - 1, DateTimeKind.Utc));
            Check(Pane(d, "diaryPane") == null, "no early reminder");
            // 同一时刻主计时与两条独立提醒到期，日志也已到期。通过真实处理器，展示交给离屏回调。
            var state = Field<SavedState>(d, "settings");
            string device = Field<string>(d, "deviceId");
            for (int i = 0; i < 2; i++)
            {
                string id = Guid.NewGuid().ToString("N");
                state.Reminders.Rules[id] = new ExtraReminder
                {
                    Id = id,
                    Token = Guid.NewGuid().ToString("N"),
                    Text = "到期事项" + i,
                    Enabled = true,
                    Repeat = ReminderRepeat.AtDate,
                    FirstUtc = due
                };
                state.Reminders.Owners[id] = new ReminderOwner
                {
                    Device = device,
                    Term = Guid.NewGuid().ToString("N")
                };
            }

            var engine = Field<TimerEngine>(d, "engine");
            engine.Tick(new DateTime(Math.Max(due, engine.DeadlineUtc.Ticks), DateTimeKind.Utc));
            Call(d, "Complete");
            Call(d, "ExtraReminderTick", new DateTime(due, DateTimeKind.Utc));
            Call(d, "DiaryTick", new DateTime(due, DateTimeKind.Utc));
            Check(Field<Window>(d, "reminder") != null && Pane(d, "duePane") == null && Pane(d, "diaryPane") == null && state.Reminders.Occurrences.Count == 2, "main alert, two reserved occurrences, diary queued separately");
            var combined = Field<Window>(d, "reminder");
            Layout(combined);
            Check(In<Button>(combined).Any(x => Equals(x.Content, "确认这些事项")) && In<Button>(combined).Any(x => x.Content is string && ((string)x.Content).StartsWith("待写三行日志")), "main alert immediately shows coincident independent notices and deferred diary");
            Call(d, "Acknowledge");
            Call(d, "ExtraReminderTick", new DateTime(due, DateTimeKind.Utc));
            var group = Pane(d, "duePane");
            Check(group != null && Field<ListBox>(d, "dueList").Items.Count == 2, "one popup contains both alerts");
            Render(group, Path.Combine(output, "grouped-reminders.png"));
            Click(ActionButton(group, "知道了"));
            Call(d, "DiaryTick", new DateTime(due, DateTimeKind.Utc));
            diary = Pane(d, "diaryPane");
            inputs = Field<TextBox[]>(d, "diaryFields");
            Check(inputs[0].Text == "昨日完成图表复核", "deferred diary opens original draft");
            inputs[2].Text = "优先完成图三";
            Click(ActionButton(diary, "保存"));
            Check(book.Entries[day].Priority == "优先完成图三" && !File.ReadAllText(Path.Combine(store.DirectoryPath, "state.json")).Contains("优先完成图三"), "separate offline diary store");
            Click(E<Button>(main, "ResetButton"));
            Click(E<Button>(main, "StartButton"));
            Call(d, "DiaryTick", DateTime.UtcNow);
            Check(Pane(d, "diaryPane") == null, "resuming the same day does not prompt after saving");
            Click(E<Button>(main, "BreakButton"));
            string original = store.Load().Notebook.Active.Id;
            long rest = store.Load().Timer.DeadlineTicks;
            E<TextBox>(main, "NextWorkName").Text = "读书";
            Click(E<Button>(main, "Next45"));
            E<ComboBox>(main, "CategoryPicker").SelectedIndex = 2;
            Check(store.Load().NextWork.Duration == "00:45:00" && store.Load().Timer.DeadlineTicks == rest, "45-minute draft leaves break intact");
            restSnapshot = store.Load();
            Render(main, Path.Combine(output, "next-duration.png"));
            E<TextBox>(main, "NextDuration").Text = "00:98:00";
            Click(E<Button>(main, "StartPreparedWork"));
            Check(Field<TimerEngine>(d, "engine").IsBreak && store.Load().Notebook.Active.Id == original, "invalid duration cannot discard interrupted work");
            Click(E<Button>(main, "Next45"));
            Click(E<Button>(main, "BreakButton"));
            Check(store.Load().Notebook.Active.Id == original && store.Load().NextWork.Duration == "00:45:00" && store.Load().Timer.DurationMs == 1500000, "resume original leaves queued duration");
            Click(E<Button>(main, "ResetButton"));
            Check(E<TextBox>(main, "MinutesBox").Text == "45", "ordinary work form displays waiting duration");
            Click(E<Button>(main, "StartButton"));
            var started = store.Load();
            Check(started.Timer.DurationMs == 2700000 && started.Notebook.Active.PlannedMs == 2700000 && started.Notebook.Active.Title == "读书" && started.DraftDurationMs == 1500000 && started.NextWork == null, "queued duration consumed once and tracked with work");
            Click(E<Button>(main, "ResetButton"));
            Check(E<TextBox>(main, "MinutesBox").Text == "45" && store.Load().DraftDurationMs == 1500000 &&
                store.Load().NextWork.Name == "读书", "the next task inherits 45 minutes while the ordinary default remains 25 minutes");
            Page(main, "NotesNav");
            Click(E<Button>(main, "OpenJournalBook"));
            Check(E<RadioButton>(main, "DiaryNav").IsChecked == true && Pane(d, "diaryPane") == null, "work records open the dedicated main diary page");
            Click(E<Button>(main, "DiaryExportButton"));
            Click(E<Button>(main, "DiaryExportRun"));
            Check(File.ReadAllText(Directory.GetFiles(Path.Combine(store.DirectoryPath, "exports"), "*.md").Single()).Contains("优先完成图三"), "journal range export via user interface");
            Click(E<Button>(main,"DiaryOptionsButton"));
            CheckBoxClick(E<CheckBox>(main,"DiaryAiOption"), true);
            Page(main, "CalendarNav");
            Click(E<Button>(Journal(main), "DayDigestButton"));
            var digest = Field<Window>(d, "digestWindow");
            E<TabControl>(digest, "DigestTabs").SelectedIndex = 1;
            Check(E<TextBox>(digest, "DigestPreview").Text.Contains("优先完成图三"), "actual AI preview reflects diary-only AI permission");
            E<CheckBox>(digest, "IncludeTaskText").IsChecked = false;
            E<TabControl>(digest, "DigestTabs").SelectedIndex = 0;
            E<TabControl>(digest, "DigestTabs").SelectedIndex = 1;
            Check(!E<TextBox>(digest, "DigestPreview").Text.Contains("优先完成图三"), "numbers-only preview excludes private text");
            var oneShot = E<CheckBox>(digest, "IncludeProjectSummary");
            Check(!oneShot.IsEnabled && oneShot.IsChecked != true, "stats-only mode disallows project details");
            E<TabControl>(digest, "DigestTabs").SelectedIndex = 2;
            E<CheckBox>(digest, "IncludeTaskText").IsChecked = true;
            E<TabControl>(digest, "DigestTabs").SelectedIndex = 1;
            Check(oneShot.IsEnabled && oneShot.IsChecked != true, "manual project consent defaults off");
            CheckBoxClick(oneShot, true);
            E<TabControl>(digest, "DigestTabs").SelectedIndex = 0;
            Check(oneShot.IsChecked != true, "leaving preview revokes one-time project consent");
            E<TabControl>(digest, "DigestTabs").SelectedIndex = 1;
            var reply = new DigestReplies { Pending = new TaskCompletionSource<HttpResponseMessage>() };
            var client = typeof(DesktopController).GetField("digestClient", internals);
            client.SetValue(d, Activator.CreateInstance(client.FieldType, internals, null, new object[]{reply}, null));
            E<CheckBox>(digest, "IncludeTaskText").IsChecked = true;
            E<PasswordBox>(digest,"ApiKey").Password="fixture-mimo-only"; Click(E<Button>(digest,"StoreKey"));
            Click(E<Button>(digest,"GenerateDigest")); PumpDigest(() => reply.Count == 1);
            Check(reply.Body.Contains("优先完成图三"), "authorized generation sends the same diary text as preview");
            reply.Advice("核对本期反思");
            PumpDigest(() => E<Button>(digest,"GenerateDigest").IsEnabled);
            Check(store.Load().Digests.Reports[day].UsesDiary && !File.ReadAllText(Path.Combine(store.DirectoryPath,"state.json")).Contains("fixture-mimo-only"),
                "actual generated report retains diary provenance; directly entered key is absent from state");
            digest.Close();
        });
        WithController(app, Path.Combine(output, "reopen-45"), restSnapshot, delegate (DesktopController d, Window main, StateStore store)
        {
            Check(E<TextBox>(main, "NextDuration").Text == "00:45:00" && Field<TimerEngine>(d, "engine").HasInterruptedWork, "restart restores precise work duration during break");
            Click(E<Button>(main, "StartPreparedWork"));
            var saved = store.Load();
            Check(saved.Timer.DurationMs == 2700000 && saved.Notebook.Active.PlannedMs == 2700000 && saved.DraftDurationMs == 1500000, "direct start after restart consumes one 45-minute task");
        });
        CloudSettingsControls(app,output);
        MultiComputer(app, output);
    }

    static void CloudSettingsControls(Application app,string output)
    {
        WithController(app,Path.Combine(output,"sync-form"),new SavedState{SoundEnabled=false},delegate(DesktopController d,Window main,StateStore store) {
            var server=new MockNutstore();
            d.GetType().GetProperty("CloudTransport",internals).SetValue(d,new Func<HttpMessageHandler>(server.Handler),null);
            Click(E<Button>(main,"OpenCloud"));var pane=Pane(d,"cloudPane");Layout(pane);
            var enabled=In<CheckBox>(pane).First(c=>Equals(c.Content,"启用坚果云双向同步"));
            Check(enabled.IsChecked==false && server.Calls.Count==0,"opening experiment does not contact a service");
            CheckBoxClick(enabled,true);Input(pane,"坚果云账号邮箱").Text=MockNutstore.Email;
            In<PasswordBox>(pane).Single().Password=MockNutstore.Secret;
            var schedule=In<ComboBox>(pane).First(x=>AutomationProperties.GetName(x)=="同步计划");
            schedule.SelectedIndex=1;Input(pane,"本地时间").Text="17:15";Click(ActionButton(pane,"保存设置"));
            var config=store.Load().Cloud;
            Check(config.Enabled&&config.Schedule=="daily"&&config.DailyAt=="17:15"&&In<PasswordBox>(pane).Single().Password=="","UI saves daily time and clears password box");
            Check(!File.ReadAllText(Path.Combine(store.DirectoryPath,"state.json")).Contains(MockNutstore.Secret),"cloud credentials excluded from primary state");
            schedule.SelectedIndex=0;Input(pane,"间隔小时数（1–168）").Text="2";Click(ActionButton(pane,"保存设置"));
            Check(store.Load().Cloud.Hours==2&&store.Load().Cloud.Schedule=="hours","UI sets hourly interval");
            bool ticked=false;
            Dispatcher.CurrentDispatcher.BeginInvoke(new Action(delegate {Call(d,"CloudTick",DateTime.UtcNow);ticked=true;}));
            PumpDigest(()=>ticked&&Field<object>(d,"cloudJob")==null);
            Check(store.Load().Cloud.LastSuccess>0&&server.Calls.Any(c=>c.StartsWith("PUT")),"overdue automatic schedule uses simulated service");
            Click(ActionButton(pane,"移除应用密码"));Check(!store.Load().Cloud.Enabled&&!File.Exists(Path.Combine(store.DirectoryPath,"nutstore-password.dpapi")),"remove password disables automatic sync");
        });
    }

    static SavedState CloudFixture(int a, int b, int category, string spanId, string taskId, string result)
    {
        var s = new SavedState
        {
            SoundEnabled = false
        };
        s.Cloud.Enabled = true;
        s.Cloud.Email = MockNutstore.Email;
        s.Cloud.Schedule = "manual";
        var day = new DateTime(2026, 11, 16, 9, 0, 0, DateTimeKind.Utc);
        string date = day.ToLocalTime().ToString("yyyy-MM-dd");
        var line = s.Work.Timeline = new WorkTimeline();
        line.Spans[spanId] = new WorkSpan
        {
            Id = spanId,
            Day = date,
            EndDay = date,
            Start = day.AddMinutes(a).Ticks,
            End = day.AddMinutes(b).Ticks,
            Category = category,
            Species = category
        };
        s.Notebook.Entries.Add(new TaskEntry { Id = taskId, Started = new DateTimeOffset(day), Ended = new DateTimeOffset(day.AddHours(1)), Mode = TimerMode.Countdown, Result = result, Outcome = NoteOutcome.Finished });
        return s;
    }

    static void AttachServer(DesktopController d, StateStore store, MockNutstore server)
    {
        d.GetType().GetProperty("CloudTransport", internals).SetValue(d, new Func<HttpMessageHandler>(server.Handler), null);
        var protect = d.GetType().Assembly.GetType("Forestime.LocalFiles").GetMethod("SaveSecret", BindingFlags.Static | BindingFlags.NonPublic);
        protect.Invoke(null, new object[] { Path.Combine(store.DirectoryPath, "nutstore-password.dpapi"), MockNutstore.Secret });
    }

    static void Sync(DesktopController d, bool clear = false, bool success = true)
    {
        bool entered = false;
        Dispatcher.CurrentDispatcher.BeginInvoke(new Action(delegate
        {
            Call(d, "StartSync", true, clear);
            entered = true;
        }));
        PumpDigest(() => entered && Field<object>(d, "cloudJob") == null);
        var c = Field<SavedState>(d, "settings").Cloud;
        if (success)
            Check(c.LastSuccess > 0 && c.Failures == 0, "sync finished: " + c.LastMessage);
    }

    static void MultiComputer(Application app, string output)
    {
        var server = new MockNutstore();
        string task = Guid.NewGuid().ToString("N");
        var sa = CloudFixture(0, 40, 1, Guid.NewGuid().ToString("N"), task, "本机 A 的结论");
        var sb = CloudFixture(30, 60, 2, Guid.NewGuid().ToString("N"), task, "本机 B 的结论");
        sa.Digests.Reports["2026-11-16"] = new DigestReport
        {
            Text = "PRIVATE-DERIVED-REPORT",
            UsesDiary = true
        };
        WithController(app, Path.Combine(output, "sync-a"), sa, delegate (DesktopController a, Window ma, StateStore storeA)
        {
            WithController(app, Path.Combine(output, "sync-b"), sb, delegate (DesktopController b, Window mb, StateStore storeB)
            {
                var stateA = Field<SavedState>(a, "settings");
                var stateB = Field<SavedState>(b, "settings");
                AttachServer(a, storeA, server);
                AttachServer(b, storeB, server);
                string idA = Field<string>(a, "deviceId"), idB = Field<string>(b, "deviceId");
                Check(idA != idB, "isolated device identities");
                var scheduled=new ScheduledPlan {Title="WebDAV planned item",ProjectId=Guid.NewGuid().ToString("N")};
                scheduled.Schedule(DateTime.Today,DateTime.Today.AddDays(1));
                stateA.Planner.Put(scheduled);stateA.SyncPlanner=true;
                Field<DiaryBook>(a, "diary").Entries["2026-11-16"] = new DiaryEntry
                {
                    Best = "PRIVATE-DIARY-FIXTURE"
                };
                Call(a, "WriteDiary");
                Click(E<Button>(ma, "OpenReminderList"));
                var reminders = Pane(a, "reminderPane");
                Layout(reminders);
                Input(reminders, "提醒事项").Text = "归属验证";
                In<ComboBox>(reminders).First().SelectedIndex = (int)ReminderRepeat.AfterMinutes;
                Input(reminders, "多少分钟后").Text = "120";
                Click(ActionButton(reminders, "保存提醒"));
                string rule = stateA.Reminders.Rules.Keys.Single();
                Check(stateA.Reminders.Owners[rule].Device == idA, "new rule belongs to creating device");
                reminders.Close();
                Sync(a);
                Sync(b);
                Sync(a);
                var work = Field<WorkStatistics>(a, "work");
                Check(work.TotalTicks == TimeSpan.FromHours(1).Ticks && work.TreeCount == 2 && work.TreeProgressTicks == TimeSpan.FromMinutes(10).Ticks && Field<WorkStatistics>(b, "work").TotalTicks == work.TotalTicks, "two controllers union raw time and forest via real WebDAV adapter");
                Check(!server.Payloads.Contains("PRIVATE-") && !server.Payloads.Contains(MockNutstore.Secret) && server.HostOK, "cloud transmission has neither private text nor credentials");
                Check(!server.Payloads.Contains(scheduled.ProjectId)&&stateB.Planner.Items.Count==0,"planner respects local project privacy and opt-out");
                stateB.SyncPlanner=true;
                Check(stateA.Cloud.Replica.Rows["note/" + task].Count == 2 && stateB.Cloud.Replica.Rows["note/" + task].Count == 2, "both conflicting versions recoverable on both devices");
                Check(Directory.GetDirectories(Path.Combine(storeA.DirectoryPath, "sync-backups")).Length == 1, "first merge backup created");
                Click(E<Button>(ma, "OpenCloud"));
                var cloud = Pane(a, "cloudPane");
                Layout(cloud);
                var fold = In<Expander>(cloud).First();
                fold.IsExpanded = true;
                Layout(cloud);
                var combo = In<ComboBox>(cloud).First(x => x.Items.Cast<object>().Any(y => y.ToString().Contains("任务记录")));
                combo.SelectedItem = combo.Items.Cast<object>().First(y => y.ToString().Contains("任务记录"));
                Click(ActionButton(cloud, "采用所选版本"));
                Sync(a);
                Sync(b);
                Check(stateB.Cloud.Replica.Rows["note/" + task].Count == 1 && work.TotalTicks == TimeSpan.FromHours(1).Ticks, "explicit conflict resolution converges without double-counting");
                Check(stateB.Planner.Find(scheduled.Id)!=null&&stateB.Planner.Find(scheduled.Id).Title==scheduled.Title&&stateB.Planner.Find(scheduled.Id).ProjectId==null,"opted-in device reads planner via simulated DAV");
                Render(cloud, Path.Combine(output, "nutstore.png"));
                cloud.Close();
                Click(E<Button>(mb, "OpenReminderList"));
                reminders = Pane(b, "reminderPane");
                Layout(reminders);
                In<ListBox>(reminders).First().SelectedIndex = 0;
                Click(ActionButton(reminders, "申请由本机提醒"));
                reminders.Close();
                Sync(b);
                Check(stateB.Reminders.Owners[rule].Device == idA, "requester waits offline for release");
                Sync(a);
                Check(storeA.Load().Reminders.Owners[rule].Device == idB, "original owner stopped durably before transfer publication");
                Sync(b);
                Check(stateB.Reminders.Owners[rule].Device == idB, "new device accepted confirmed transfer");
                stateA.ShareDiary = true;
                Sync(a);
                Sync(b);
                Check(server.Payloads.Contains("PRIVATE-DIARY-FIXTURE") && !Field<DiaryBook>(b, "diary").Entries.ContainsKey("2026-11-16"), "private packets separate; receiver opt-out respected");
                stateB.ShareDiary = true;
                Sync(b);
                Check(Field<DiaryBook>(b, "diary").Entries["2026-11-16"].Best == "PRIVATE-DIARY-FIXTURE" && stateB.Digests.Reports["2026-11-16"].UsesDiary, "authorized recipient imports diary and derived report");
                stateB.ShareDiary = false;
                Call(b, "PrivacyChanged");
                Sync(b);
                server.FailNext = 429;
                Sync(b, false, false);
                Check(stateB.Cloud.RetryAt > DateTime.UtcNow.Ticks, "rate-limit backoff surfaced and persisted");
                stateB.Cloud.RetryAt = 0;
                stateB.Cloud.Failures = 0;
                Sync(a, true);
                Sync(b);
                Check(Field<WorkStatistics>(b, "work").TotalTicks == 0 && stateB.Notebook.Entries.Count == 0 && stateB.Reminders.Rules.ContainsKey(rule) && Field<DiaryBook>(b, "diary").Entries.ContainsKey("2026-11-16"), "remote reset clears shared history, keeps rules and opted-out local diary");
                Call(b, "ResetHistory");
                Check(!storeB.Load().Cloud.Enabled && !File.Exists(Path.Combine(storeB.DirectoryPath, "three-lines.json")), "local-only reset detaches cloud and clears local diary");
            });
        });
    }
}
