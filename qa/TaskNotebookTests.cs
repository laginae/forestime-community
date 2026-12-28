// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Text;
using Forestime;

static class TaskNotebookTests
{
    static int checks;
    static void Check(bool value, string name) { checks++; if (!value) throw new Exception(name); }
    [DataContract] sealed class ExportCheck
    {
        [DataMember(Name="工作计划")] public string Plan { get; set; }
        [DataMember(Name="实际完成与补充")] public string Result { get; set; }
        [DataMember(Name="计入工时_秒")] public decimal Seconds { get; set; }
        [DataMember(Name="任务ID")] public string Id { get; set; }
        [DataMember(Name="结束时间")] public string End { get; set; }
    }
    static void CheckPlanning(string directory)
    {
        string path = Path.Combine(directory, "plan-review");
        var store = new StateStore(path);
        var state = new SavedState(); var notes = state.Notebook;
        notes.Enabled = true;
        var timer = new TimerEngine(null, notes);
        DateTime day = new DateTime(2026, 11, 16, 10, 0, 0, DateTimeKind.Local);
        DateTime now = day.ToUniversalTime();
        string raw = "  核对模型  \r\n\n核对模型\r绘图 📈\n";
        notes.DraftPlan = raw; timer.StartCountdown(1000, "站起来", now, "论文改图");
        TaskEntry entry = notes.Active;
        Check(entry.Title == "论文改图" && timer.TaskName == entry.Title && timer.Task == "站起来", "task name, plan and alarm text remain distinct");
        Check(entry.CapturedAtStart && entry.Plan == raw && entry.Items.Count == 3 && entry.Items[0].Text == entry.Items[1].Text, "raw start plan preserved and nonempty explicit lines become distinct items");
        entry.Items[1].Done = true; entry.Reviewed = true;
        Check(!entry.Reviewed && !entry.Items[0].Done && entry.DoneCount == 1 && notes.ReviewForWeek(day).Pending == 0, "duplicate lines can be checked individually and active tasks are outside the review denominator");
        timer.Tick(now.AddSeconds(2)); entry.EditResult("临时补做图例\r\n第二组明天再核对。");
        Check(entry.Plan == raw && notes.ReviewForWeek(day).Pending == 1 && notes.ReviewForWeek(day).Planned == 0, "free-form result and partial checks do not rewrite the baseline or imply a confirmed review");
        entry.Reviewed = true;
        var week = notes.ReviewForWeek(day);
        Check(week.Done == 1 && week.Planned == 3 && week.Reviewed == 1 && week.Pending == 0, "confirmed fraction uses completed items over original line items");
        state.Timer = timer.Snapshot(); state.MiniCaptionChoice = (int)MiniCaptionMode.TaskName;
        Check(store.Save(state), "save checklist session");
        state = store.Load(); notes = state.Notebook; entry = notes.Latest;
        Check(entry.Reviewed && entry.Items[1].Done && !entry.Items[0].Done && entry.Plan == raw && entry.Result.Contains("图例") &&
            state.MiniCaptionChoice == (int)MiniCaptionMode.TaskName && state.Timer.TaskName == entry.Title, "restart preserves exact original, results, individual checks, name and display preference");
        entry.Items[1].Done = false;
        Check(notes.ReviewForWeek(day).Done == 0 && notes.ReviewForWeek(day).Planned == 3, "zero checked items can be explicitly reviewed");
        entry.Reviewed = false;
        Check(notes.ReviewForWeek(day).Pending == 1 && notes.ReviewForWeek(day).Planned == 0, "unconfirming removes the task from the denominator");
        entry.Items[0].Done = true; entry.Reviewed = true;
        timer = new TimerEngine(null, notes);
        notes.DraftPlan = ""; timer.StartStopwatch(now); timer.Reset(now.AddMinutes(1));
        notes.Latest.Reviewed = true;
        Check(!notes.Latest.Reviewed && notes.ReviewForWeek(day).Reviewed == 1, "no-plan tasks do not become zero-percent reviews");
        notes.DraftPlan = "周日计划"; timer.StartStopwatch(now.AddDays(-1)); timer.Reset(now.AddDays(-1).AddMinutes(1)); notes.Latest.Reviewed = true;
        Check(notes.ReviewForWeek(day).Planned == 3 && notes.ReviewForWeek(day.AddDays(-1)).Planned == 1, "Sunday and Monday are in different local review weeks");
        string large = "   \r\n" + new string('长', 18000) + "\n最后一项";
        notes.DraftPlan = large; timer.StartStopwatch(now); TaskEntry longTask = notes.Active;
        Check(longTask.Plan == large && longTask.Items.Count == 2 && longTask.Title.Length == TaskNotebook.NameLimit && longTask.Title.EndsWith("…"), "long plan preserved in full and automatic name bounded to one short line");
        timer.BeginImmediateBreak(300000, "休息", now.AddMinutes(1)); state.Timer = timer.Snapshot(); store.Save(state);
        state = store.Load(); timer = new TimerEngine(null, state.Notebook); timer.Restore(state.Timer);
        Check(timer.InterruptedTaskName == longTask.Title && timer.ResumeInterruptedWork(now.AddMinutes(2)) && timer.TaskName == longTask.Title && state.Notebook.Active.Plan == large, "break and restart preserve the original long plan and logical task name");

        string oldPath = Path.Combine(directory, "pre-checklist"); Directory.CreateDirectory(oldPath);
        File.WriteAllText(Path.Combine(oldPath, "state.json"),
            "{\"Version\":1,\"MiniCaptionChoice\":99,\"Notebook\":{\"Enabled\":true,\"Entries\":[{\"Id\":\"old\",\"Mode\":0,\"Outcome\":1,\"Started\":{\"DateTime\":\"/Date(1794787200000)/\",\"OffsetMinutes\":480},\"Plan\":\"旧版计划\\n第二项\",\"Result\":\"旧版实际\"}]}}",
            new UTF8Encoding(false));
        SavedState old = new StateStore(oldPath).Load(); TaskEntry legacy = old.Notebook.Latest;
        Check(legacy != null && !legacy.CapturedAtStart && legacy.PlanLabel.Contains("旧版") && legacy.Items.Count == 2 && legacy.Result == "旧版实际" &&
            old.MiniCaptionChoice == (int)MiniCaptionMode.Automatic, "older editable plans and results survive migration with an honest baseline label");
        legacy.Items[1].Done = true; legacy.Reviewed = true;
        Check(old.Notebook.ReviewForWeek(legacy.Started.Date).Planned == 0, "retrospective checks on legacy plans do not invent a start baseline");
    }
    public static int Run(string directory)
    {
        checks = 0;
        string path = Path.Combine(directory, "notes-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(path);
        StateStore store = new StateStore(path);
        File.WriteAllText(Path.Combine(path, "state.json"), "{\"Version\":1,\"DraftTask\":\"旧提醒\",\"History\":[{\"Task\":\"旧提醒\"}]}");
        SavedState state = store.Load();
        TaskNotebook notes = state.Notebook;
        Check(!notes.Enabled && notes.Entries.Count == 0 && state.History.Count == 1, "old profiles opt out without fabricated tasks");
        DateTime now = new DateTime(2026, 11, 16, 8, 0, 0, DateTimeKind.Utc);
        long awake = 0;
        WorkStatistics stats = new WorkStatistics(state.Work, TimeZoneInfo.Utc, delegate { return awake; });
        TimerEngine timer = new TimerEngine(stats, notes);
        Action<int> advance = delegate(int minutes) { now = now.AddMinutes(minutes); awake += minutes * TimeSpan.TicksPerMinute; };
        timer.StartStopwatch(now); advance(2); timer.Reset(now);
        Check(notes.Entries.Count == 0, "disabled timer records no task");
        notes.Enabled = true;
        string plan = "整理实验 A，核对 \"原始表\"\r\n📚 下一步";
        string result = "复核两组数据\n保留 1,2 和 \"备注\"";
        notes.DraftPlan = plan;
        try { timer.StartCountdown(250, "提醒", now); } catch (ArgumentException) { }
        Check(notes.DraftPlan == plan && notes.Active == null, "validation failure retains the plan without starting a task");
        stats.SelectCategory(2);
        timer.StartCountdown(360000, "单独的到时提醒", now);
        string id = notes.Active.Id;
        Check(notes.Active.Plan == plan && notes.DraftPlan == "" && notes.Active.StartCategory == 2, "start consumes draft exactly once");
        advance(1); timer.Pause(now); advance(3); timer.Resume(now); advance(1);
        Check(timer.BeginImmediateBreak(300000, "休息", now) && notes.Entries.Count == 1 && notes.Active.Id == id, "immediate break keeps the same entry");
        advance(2); timer.Tick(now);
        Check(notes.Active.WorkTicks == 2 * TimeSpan.TicksPerMinute, "pause and rest are excluded from task work");
        notes.Active.EditResult(result);
        state.Timer = timer.Snapshot(); Check(store.Save(state), "persist interrupted task");
        advance(1);
        state = store.Load(); notes = state.Notebook;
        stats = new WorkStatistics(state.Work, TimeZoneInfo.Utc, delegate { return awake; });
        timer = new TimerEngine(stats, notes); timer.Restore(state.Timer); timer.RecordWorkThrough(now);
        Check(notes.Active.Id == id && notes.Active.Result == result && timer.ResumeInterruptedWork(now), "same edited task survives restart during rest");
        DateTime due = timer.DeadlineUtc;
        advance(5); Check(timer.Tick(now), "countdown completes after its original remaining interval");
        TaskEntry first = notes.Latest;
        Check(notes.Active == null && notes.AtCompletion(timer) == first && first.Ended.Value.UtcDateTime == due && first.WorkTicks == 6 * TimeSpan.TicksPerMinute, "exact deadline and accounted work survive delayed delivery");
        Check(!timer.Tick(now) && notes.Entries.Count == 1, "a repeated tick does not duplicate a task");
        timer.SnoozeReminder(60000, "同一提醒", now); advance(1); timer.Tick(now);
        Check(notes.Entries.Count == 1 && notes.AtCompletion(timer) == null, "snooze has no new record or completion editor");
        timer.DelayBreak(60000, "稍后休息", now); advance(1); timer.Tick(now);
        timer.StartCountdown(60000, "正式休息", now, true); advance(1); timer.Tick(now);
        Check(notes.Entries.Count == 1 && notes.AtCompletion(timer) == null, "breaks and deferred breaks do not become work tasks");
        notes.HidePlan = true; notes.DraftPlan = "以后再用";
        timer.StartStopwatch(now); advance(2); timer.Reset(now);
        Check(notes.Latest.Outcome == NoteOutcome.Finished && notes.Latest.WorkTicks == 2 * TimeSpan.TicksPerMinute && notes.Latest.Plan == "" && notes.DraftPlan == "以后再用", "stopwatch finish and hidden draft");
        timer.StartCountdown(120000, "", now); advance(1); timer.Reset(now);
        Check(notes.Latest.Outcome == NoteOutcome.EndedEarly, "early countdown finish is distinguished from expiry");
        timer.StartAlarm(now.AddMinutes(2), "提醒", now); advance(1); timer.Reset(now);
        Check(notes.Latest.Outcome == NoteOutcome.Cancelled && notes.Latest.WorkTicks == 0, "cancelled alarms have no counted work");
        timer.StartAlarm(now.AddMinutes(1), "提醒", now); advance(1); timer.Tick(now);
        Check(notes.Latest.Mode == TimerMode.Alarm && notes.AtCompletion(timer) == notes.Latest, "scheduled reminder has its own editable task");
        for (int i = 0; i < 22; i++) { timer.StartCountdown(1000, "同名", now); timer.Reset(now); }
        Check(notes.Entries.Count > 20 && notes.Entries.Select(e => e.Id).Distinct().Count() == notes.Entries.Count, "similar tasks have unique stable ids beyond recent-reminder retention");
        state.Timer = timer.Snapshot();
        Check(store.ClearRecentReminders(state) && store.Load().Notebook.Entries.Count == notes.Entries.Count, "clearing reminders preserves all task notes");
        ReviewLog log = new ReviewLog(path, Path.Combine(path, "logs"), stats.ReviewId);
        string export = Path.Combine(path, "复盘.jsonl");
        Check(log.ExportTasks(export, notes) == notes.Entries.Count, "one JSONL record per task");
        byte[] bytes = File.ReadAllBytes(export);
        string[] lines = File.ReadAllLines(export, new UTF8Encoding(false, true));
        Check(bytes[0] == '{' && lines.Length == notes.Entries.Count, "UTF-8 JSON Lines has one physical line per multiline note");
        var reader = new DataContractJsonSerializer(typeof(ExportCheck));
        using (MemoryStream line = new MemoryStream(Encoding.UTF8.GetBytes(lines[0])))
        {
            var item = (ExportCheck)reader.ReadObject(line);
            Check(item.Id == id && item.Plan == plan && item.Result == result && item.Seconds == 360 && DateTimeOffset.Parse(item.End).UtcDateTime == due, "export round-trips Chinese, emoji, quotes, line breaks, time and duration");
        }
        bool rejected = false;
        try { log.ExportTasks(Path.Combine(path, "state.json"), notes); } catch (IOException) { rejected = true; }
        Check(rejected, "task export cannot replace the application state");
        int count = notes.Entries.Count;
        state.Ideas.Draft = "休息时处理"; state.Ideas.DraftTaskName = "前一个任务";
        state.Ideas.CommitDraft(now); state.Ideas.Draft = "还没提交"; state.DraftTaskName = "下个任务";
        Check(store.Save(state), "save idea and both drafts ahead of reset");
        string ideasFile = Path.Combine(path, "单独随手记.jsonl");
        Check(log.ExportIdeas(ideasFile, state.Ideas) == 1 && File.ReadAllLines(ideasFile).Length == 1, "unsubmitted drafts are outside the ideas export");
        state.NextWork = new NextWorkDraft { Name = "下一项", Category = 2, Plan = "读一篇文章" };
        string msg;
        using (File.Open(Path.Combine(path, "state.json"), FileMode.Open, FileAccess.Read, FileShare.Read))
            Check(!log.ResetHistory(store, state, stats, now, out msg) && notes.Entries.Count == count && notes.DraftPlan == "以后再用" &&
                state.Ideas.Pending == 1 && state.Ideas.Draft == "还没提交" && state.DraftTaskName == "下个任务" && state.NextWork.Name == "下一项", "failed history reset restores task notes, inbox and drafts");
        Check(log.ResetHistory(store, state, stats, now, out msg) && notes.Entries.Count == 0 && notes.DraftPlan == "" &&
            store.Load().Notebook.Enabled && File.ReadAllBytes(export).SequenceEqual(bytes), "full reset clears task text but preserves preference and manual export");
        Check(state.Ideas.Entries.Count == 0 && state.Ideas.Draft == "" && state.DraftTaskName == null && state.NextWork == null && File.Exists(ideasFile), "full reset clears inbox and queued drafts but preserves manually exported ideas");
        CheckPlanning(path);
        CheckTitleUpdates(path);
        return checks;
    }
    static void CheckTitleUpdates(string path)
    {
        var store = new StateStore(Path.Combine(path, "record-names")); var state = new SavedState();
        state.Notebook.Enabled = true; var timer = new TimerEngine(null, state.Notebook); DateTime now = DateTime.UtcNow;
        timer.StartCountdown(1000, "提醒", now); timer.Tick(now.AddSeconds(1)); var unnamed = state.Notebook.Latest;
        Check(unnamed.Title == "倒计时任务", "placeholder before adding any text");
        unnamed.EditResult("\r\n  春日花园导览校对  \n第二项");
        Check(unnamed.Title == "春日花园导览校对", "first nonblank result line supplies title");
        unnamed.EditResult("替换插画"); Check(unnamed.Title == "替换插画", "result-based title follows more edits");
        unnamed.EditResult(""); Check(unnamed.Title == "倒计时任务", "cleared result restores placeholder");
        state.Notebook.DraftPlan = "最初的计划\n第二行"; timer.StartStopwatch(now); var planned = state.Notebook.Active;
        planned.EditResult("实际补做"); Check(planned.Title == "最初的计划", "plan takes precedence over outcome");
        timer.StartCountdown(1000, "提醒", now, "倒计时任务"); timer.Tick(now.AddSeconds(1)); var manual = state.Notebook.Latest;
        manual.EditResult("另一项"); Check(manual.Title == "倒计时任务" && manual.ExplicitName, "explicit name equal to placeholder preserved");
        unnamed.TaskName = "倒计时任务"; unnamed.EditResult("旧记录的新标题"); state.Timer = timer.Snapshot();
        Check(store.Save(state), "store historical name fixture");
        var loaded = store.Load().Notebook;
        Check(loaded.Entries[0].Title == "旧记录的新标题" && loaded.Latest.Title == "倒计时任务", "legacy placeholder repaired without overriding explicit new names");
        var writer = new StringWriter(); loaded.WriteExport(writer);
        Check(writer.ToString().Contains("旧记录的新标题") && loaded.Entries[0].Plan == "", "export and original plan consistent");
    }
}
