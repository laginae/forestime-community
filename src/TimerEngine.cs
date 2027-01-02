// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;

namespace Forestime
{
    // 文件锁可跨 Windows 会话和进程命名空间保护同一份设置。
    public sealed class InstanceLease : IDisposable
    {
        readonly FileStream guard;
        readonly string activationPath;
        string lastActivation;
        InstanceLease(FileStream stream, string directory)
        {
            guard = stream;
            activationPath = Path.Combine(directory, "activation.request");
            try { lastActivation = File.Exists(activationPath) ? File.ReadAllText(activationPath) : ""; }
            catch { lastActivation = ""; }
        }

        public static InstanceLease TryAcquire(string directory)
        {
            Directory.CreateDirectory(directory);
            try { return new InstanceLease(new FileStream(Path.Combine(directory, "instance.lock"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.Read), directory); }
            catch (IOException ex)
            {
                int code = ex.HResult & 0xFFFF;
                if (code != 32 && code != 33) throw;
                try { File.WriteAllText(Path.Combine(directory, "activation.request"), Guid.NewGuid().ToString("N"), System.Text.Encoding.UTF8); } catch { }
                return null;
            }
        }

        public bool ConsumeActivation()
        {
            try
            {
                if (!File.Exists(activationPath)) return false;
                string current = File.ReadAllText(activationPath);
                if (String.IsNullOrWhiteSpace(current) || current == lastActivation) return false;
                lastActivation = current;
                return true;
            }
            catch (IOException) { return false; }
            catch (UnauthorizedAccessException) { return false; }
        }
        public void Dispose() { guard.Dispose(); }
    }

    public enum TimerMode { Countdown, Alarm, Stopwatch }
    public enum RunState { Idle, Running, Paused, Completed }
    public enum MiniCaptionMode { Automatic, Motto, TaskName, Alternating }

    [DataContract]
    public sealed class NotePlacement
    {
        [DataMember] public double Left, Top, Width, Height;
        internal bool Valid
        {
            get { return Math.Abs(Left) < 100000 && Math.Abs(Top) < 100000 && Width >= 250 && Width < 20000 && Height >= 160 && Height < 20000; }
        }
    }

    // 使用截止时间计算剩余量，避免界面刷新变慢、休眠带来的累积误差。
    public sealed class TimerEngine
    {
        public const double MaximumDurationMs = 359999000;
        public TimerMode Mode = TimerMode.Countdown;
        public RunState State = RunState.Idle;
        public double DurationMs = 25 * 60000;
        public double RemainingMs = 25 * 60000;
        public double ElapsedBeforeRun;
        public DateTime DeadlineUtc;
        public DateTime StartedUtc;
        public string Task = "";
        public string TaskName { get; private set; }
        public string InterruptedTaskName { get { return suspendedWork == null ? null : suspendedWork.TaskName; } }
        public string InterruptedTime
        {
            get
            {
                if (suspendedWork == null) return "";
                bool watch = suspendedWork.Mode == (int)TimerMode.Stopwatch;
                var t = TimeSpan.FromSeconds(Math.Ceiling((watch ? suspendedWork.ElapsedMs : suspendedWork.RemainingMs) / 1000));
                return (watch ? "已计 " : "剩 ") + (t.TotalHours >= 1 ? ((int)t.TotalHours) + ":" : "") + t.ToString(@"mm\:ss");
            }
        }
        // 标记本次倒计时是休息段（到时弹窗中选择后开始），休息结束后不再提供下一段休息。
        public bool IsBreak;
        // 标记本次休息段是长休息（用于界面展示以及结束时重置番茄周期）。
        public bool IsLongBreak;
        // 标记本次倒计时是「延时后再休息」的等待段：结束时重新提供休息选项，加时不改动专注草稿。
        public bool IsBreakDelay;
        public bool IsReminderDelay { get; private set; }
        public double LastFocusMs { get; private set; }
        public DateTime BreakPausedUtc { get; private set; }
        bool finishedByUser;
        public bool FinishedByUser { get { return State == RunState.Completed && finishedByUser; } private set { finishedByUser = value; } }
        public string TaskNoteId { get; private set; }
        public string WorkSessionId { get; private set; }
        public string SuspendedWorkSessionId { get { return suspendedWork == null ? null : suspendedWork.WorkSessionId; } }
        SuspendedWork suspendedWork;
        readonly WorkStatistics statistics;
        readonly TaskNotebook notebook;

        public TimerEngine() { }
        public TimerEngine(WorkStatistics statistics) : this(statistics, null) { }
        public TimerEngine(WorkStatistics statistics, TaskNotebook notebook) { this.statistics = statistics; this.notebook = notebook; }

        public bool IsActive { get { return State == RunState.Running || State == RunState.Paused; } }
        bool IsWorkTimer { get { return Mode == TimerMode.Stopwatch ||
            (Mode == TimerMode.Countdown && !IsBreak && !IsBreakDelay && !IsReminderDelay); } }
        public bool IsWorking { get { return State == RunState.Running && IsWorkTimer; } }
        public bool HasInterruptedWork { get { return suspendedWork != null; } }
        public bool CanTakeBreak { get { return IsActive && suspendedWork == null && IsWorkTimer; } }

        public void RecordWorkThrough(DateTime utcNow)
        {
            if (statistics == null) return;
            TaskEntry entry = notebook == null ? null : notebook.Active;
            long credited = statistics.Observe(this, utcNow, entry == null ? null : entry.Id, WorkSessionId);
            if (entry != null) entry.WorkTicks += credited;
        }

        void BeginTaskNote(DateTime utcNow, string name)
        {
            string plan = notebook != null && notebook.Enabled && !notebook.HidePlan ? notebook.DraftPlan : null;
            TaskName = TaskEntry.MakeName(name, plan, Mode);
            if (notebook != null) notebook.Begin(Mode, statistics == null ? WorkStatistics.Untracked : statistics.Category, utcNow, name);
            TaskEntry entry = notebook == null ? null : notebook.Active;
            TaskNoteId = entry == null ? null : entry.Id;
            if (entry != null && Mode == TimerMode.Countdown) entry.PlannedMs = (long)DurationMs;
        }

        internal void UpdateTaskName(TaskEntry entry)
        {
            if (entry == null || entry.Id != TaskNoteId) return;
            if (suspendedWork != null && entry.Outcome == NoteOutcome.Active)
                suspendedWork.TaskName = entry.Title;
            else if (!IsBreak && !IsBreakDelay && !IsReminderDelay && (IsActive || State == RunState.Completed))
                TaskName = entry.Title;
        }

        public double Remaining(DateTime utcNow)
        {
            return State == RunState.Running && Mode != TimerMode.Stopwatch
                ? Math.Max(0, (DeadlineUtc - utcNow).TotalMilliseconds) : Math.Max(0, RemainingMs);
        }

        public double Elapsed(DateTime utcNow)
        {
            return Math.Max(0, ElapsedBeforeRun + (State == RunState.Running ? (utcNow - StartedUtc).TotalMilliseconds : 0));
        }

        public double BreakPausedMs(DateTime utcNow)
        {
            return IsBreak && State == RunState.Paused && BreakPausedUtc.Ticks > 0
                ? Math.Max(0, (utcNow - BreakPausedUtc).TotalMilliseconds) : 0;
        }

        public static void ValidateDuration(double ms)
        {
            if (Double.IsNaN(ms) || Double.IsInfinity(ms) || ms < 1000 || ms > MaximumDurationMs)
                throw new ArgumentException("请设置 1 秒到 99 小时 59 分 59 秒之间的时长。");
        }

        public void Configure(TimerMode mode, double durationMs)
        {
            if (IsActive) throw new InvalidOperationException("请先重置当前计时。");
            if (mode == TimerMode.Countdown) ValidateDuration(durationMs);
            TaskNoteId = null;
            WorkSessionId = null;
            TaskName = null;
            IsReminderDelay = false;
            Mode = mode;
            State = RunState.Idle;
            DurationMs = durationMs;
            RemainingMs = durationMs;
            ElapsedBeforeRun = 0;
            IsBreak = false;
            IsLongBreak = false;
            IsBreakDelay = false;
            LastFocusMs = 0;
            BreakPausedUtc = default(DateTime);
            suspendedWork = null;
        }

        public void StartCountdown(double ms, string task, DateTime utcNow)
        {
            StartCountdown(ms, task, utcNow, false, false);
        }

        public void StartCountdown(double ms, string task, DateTime utcNow, bool isBreak)
        {
            StartCountdown(ms, task, utcNow, isBreak, false);
        }

        public void StartCountdown(double ms, string task, DateTime utcNow, bool isBreak, bool isLongBreak)
        {
            if (isBreak) SetCountdown(ms, task, utcNow, true, isLongBreak);
            else StartCountdown(ms, task, utcNow, (string)null);
        }

        public void StartCountdown(double ms, string task, DateTime utcNow, string name)
        {
            SetCountdown(ms, task, utcNow, false, false);
            BeginTaskNote(utcNow, name);
        }

        void SetCountdown(double ms, string task, DateTime utcNow, bool isBreak, bool isLongBreak = false)
        {
            ValidateDuration(ms);
            RecordWorkThrough(utcNow);
            IsReminderDelay = false;
            Mode = TimerMode.Countdown;
            DurationMs = RemainingMs = ms;
            TaskName = null;
            Task = task ?? "";
            IsBreak = isBreak;
            IsLongBreak = isBreak && isLongBreak;
            IsBreakDelay = false;
            WorkSessionId = isBreak ? null : Guid.NewGuid().ToString("N");
            // 休息和顺延保留上一轮专注时长，仅供推荐使用，不再结算工时。
            if (!isBreak) LastFocusMs = 0;
            BreakPausedUtc = default(DateTime);
            suspendedWork = null;
            DeadlineUtc = utcNow.AddMilliseconds(ms);
            State = RunState.Running;
        }

        public void StartAlarm(DateTime dueUtc, string task, DateTime utcNow)
        {
            StartAlarm(dueUtc, task, utcNow, null);
        }

        public void StartAlarm(DateTime dueUtc, string task, DateTime utcNow, string name)
        {
            if (dueUtc <= utcNow) throw new ArgumentException("提醒时间应晚于当前时间。");
            RecordWorkThrough(utcNow);
            IsReminderDelay = false;
            Mode = TimerMode.Alarm;
            DurationMs = RemainingMs = (dueUtc - utcNow).TotalMilliseconds;
            DeadlineUtc = dueUtc;
            Task = task ?? "";
            IsBreak = false;
            IsLongBreak = false;
            IsBreakDelay = false;
            WorkSessionId = null;
            LastFocusMs = 0;
            BreakPausedUtc = default(DateTime);
            suspendedWork = null;
            State = RunState.Running;
            BeginTaskNote(utcNow, name);
        }

        public void StartStopwatch(DateTime utcNow)
        {
            StartStopwatch(utcNow, null);
        }

        public void StartStopwatch(DateTime utcNow, string name)
        {
            RecordWorkThrough(utcNow);
            IsReminderDelay = false;
            Mode = TimerMode.Stopwatch;
            ElapsedBeforeRun = 0;
            StartedUtc = utcNow;
            IsBreak = false;
            IsLongBreak = false;
            IsBreakDelay = false;
            WorkSessionId = Guid.NewGuid().ToString("N");
            LastFocusMs = 0;
            BreakPausedUtc = default(DateTime);
            suspendedWork = null;
            State = RunState.Running;
            BeginTaskNote(utcNow, name);
        }

        public void SnoozeReminder(double ms, string task, DateTime utcNow)
        {
            SetCountdown(ms, task, utcNow, false);
            IsReminderDelay = true;
            WorkSessionId = null;
        }

        public void DelayBreak(double ms, string task, DateTime utcNow)
        {
            double previous = LastFocusMs;
            SetCountdown(ms, task, utcNow, false);
            LastFocusMs = previous;
            IsBreakDelay = true;
            WorkSessionId = null;
        }

        // 提前休息只替换当前显示的计时段；原工作的剩余时间或秒表累计值单独保留。
        public bool BeginImmediateBreak(double ms, string task, DateTime utcNow)
        {
            ValidateDuration(ms);
            if (!CanTakeBreak || (Mode == TimerMode.Countdown && Remaining(utcNow) <= 0)) return false;
            SuspendedWork work = new SuspendedWork { Mode = (int)Mode, DurationMs = DurationMs,
                RemainingMs = Mode == TimerMode.Countdown ? Remaining(utcNow) : 0,
                ElapsedMs = Mode == TimerMode.Stopwatch ? Elapsed(utcNow) : 0, Task = Task, TaskName = TaskName,
                WorkSessionId = WorkSessionId };
            StartCountdown(ms, task, utcNow, true);
            LastFocusMs = Math.Min(MaximumDurationMs, Math.Max(0, work.Mode == (int)TimerMode.Stopwatch
                ? work.ElapsedMs : work.DurationMs - work.RemainingMs));
            suspendedWork = work;
            return true;
        }

        public bool ResumeInterruptedWork(DateTime utcNow)
        {
            if (suspendedWork == null) return false;
            RecordWorkThrough(utcNow);
            SuspendedWork work = suspendedWork;
            Mode = (TimerMode)work.Mode;
            DurationMs = work.DurationMs;
            RemainingMs = work.RemainingMs;
            ElapsedBeforeRun = work.ElapsedMs;
            Task = work.Task;
            TaskName = work.TaskName;
            WorkSessionId = String.IsNullOrEmpty(work.WorkSessionId) ? Guid.NewGuid().ToString("N") : work.WorkSessionId;
            DeadlineUtc = utcNow.AddTicks((long)Math.Round(RemainingMs * TimeSpan.TicksPerMillisecond));
            StartedUtc = utcNow;
            State = RunState.Running;
            IsBreak = false;
            IsLongBreak = false;
            IsBreakDelay = false;
            LastFocusMs = 0;
            BreakPausedUtc = default(DateTime);
            suspendedWork = null;
            return true;
        }

        public void RestartBreak(double ms, string task, DateTime utcNow)
        {
            RestartBreak(ms, task, utcNow, IsLongBreak);
        }

        public void RestartBreak(double ms, string task, DateTime utcNow, bool isLongBreak)
        {
            if (!IsBreak) throw new InvalidOperationException("当前没有休息计时。");
            ValidateDuration(ms);
            SuspendedWork work = suspendedWork;
            StartCountdown(ms, task, utcNow, true, isLongBreak);
            suspendedWork = work;
        }

        public void Pause(DateTime utcNow)
        {
            if (State != RunState.Running || Mode == TimerMode.Alarm) return;
            RecordWorkThrough(utcNow);
            if (Mode == TimerMode.Stopwatch) ElapsedBeforeRun = Elapsed(utcNow);
            else RemainingMs = Remaining(utcNow);
            BreakPausedUtc = IsBreak ? utcNow : default(DateTime);
            State = RunState.Paused;
        }

        public void Resume(DateTime utcNow)
        {
            if (State != RunState.Paused) return;
            RecordWorkThrough(utcNow);
            if (Mode == TimerMode.Stopwatch) StartedUtc = utcNow;
            else DeadlineUtc = utcNow.AddTicks((long)Math.Round(RemainingMs * TimeSpan.TicksPerMillisecond));
            BreakPausedUtc = default(DateTime);
            State = RunState.Running;
        }

        public void AddTime(double ms, DateTime utcNow)
        {
            if (Mode != TimerMode.Countdown) return;
            ValidateDuration(DurationMs + ms);
            RecordWorkThrough(utcNow);
            DurationMs += ms;
            if (State == RunState.Running) DeadlineUtc = DeadlineUtc.AddMilliseconds(ms);
            else RemainingMs += ms;
        }

        public bool Tick(DateTime utcNow)
        {
            RecordWorkThrough(utcNow);
            if (Mode == TimerMode.Stopwatch || State != RunState.Running || utcNow < DeadlineUtc) return false;
            FinishedByUser = false;
            BreakPausedUtc = default(DateTime);
            if (!IsBreak && !IsBreakDelay) LastFocusMs = IsWorkTimer ? DurationMs : 0;
            RemainingMs = 0;
            State = RunState.Completed;
            if (notebook != null && !IsBreak && !IsBreakDelay && !IsReminderDelay) notebook.End(NoteOutcome.Finished, DeadlineUtc);
            return true;
        }

        internal bool FinishOpenFocus(DateTime now)
        {
            if (Mode != TimerMode.Stopwatch || !CanTakeBreak) return false;
            RecordWorkThrough(now);
            ElapsedBeforeRun = Elapsed(now);
            LastFocusMs = Math.Min(MaximumDurationMs, Math.Max(0, ElapsedBeforeRun));
            FinishedByUser = true;
            DeadlineUtc = now;
            State = RunState.Completed;
            RemainingMs = 0;
            if (notebook != null) notebook.End(NoteOutcome.Finished, now);
            return true;
        }

        public bool FinishCountdown(DateTime now)
        {
            if (Mode != TimerMode.Countdown || !CanTakeBreak) return false;
            if (Tick(now)) return true;
            LastFocusMs = Math.Max(0, DurationMs - Remaining(now));
            FinishedByUser = true;
            BreakPausedUtc = default(DateTime);
            DeadlineUtc = now;
            RemainingMs = 0;
            State = RunState.Completed;
            if (notebook != null && notebook.Active != null)
            {
                notebook.Active.EarlyFinish = true;
                notebook.End(NoteOutcome.EndedEarly, now);
            }
            return true;
        }

        public void Reset()
        {
            Reset(DateTime.UtcNow);
        }

        public void Reset(DateTime utcNow)
        {
            RecordWorkThrough(utcNow);
            TaskEntry entry = notebook == null ? null : notebook.Active;
            if (entry != null)
            {
                NoteOutcome outcome = entry.Mode == TimerMode.Alarm ? NoteOutcome.Cancelled :
                    entry.Mode == TimerMode.Stopwatch ? NoteOutcome.Finished : NoteOutcome.EndedEarly;
                notebook.End(outcome, utcNow);
            }
            TaskNoteId = null;
            WorkSessionId = null;
            TaskName = null;
            IsReminderDelay = false;
            State = RunState.Idle;
            RemainingMs = DurationMs;
            ElapsedBeforeRun = 0;
            IsBreak = false;
            IsLongBreak = false;
            IsBreakDelay = false;
            LastFocusMs = 0;
            BreakPausedUtc = default(DateTime);
            suspendedWork = null;
        }

        // 定点提醒选择本地时间的下一次发生；午夜后的过期时间自动安排到明天。
        public static DateTime NextAlarmUtc(DateTime utcNow, int hour, int minute, TimeZoneInfo zone)
        {
            if (hour < 0 || hour > 23 || minute < 0 || minute > 59) throw new ArgumentException("请输入有效的小时（0–23）和分钟（0–59）。");
            DateTime local = TimeZoneInfo.ConvertTimeFromUtc(utcNow, zone);
            DateTime candidate = DateTime.SpecifyKind(local.Date.AddHours(hour).AddMinutes(minute), DateTimeKind.Unspecified);
            for (int day = 0; day < 3; day++)
            {
                if (zone.IsInvalidTime(candidate)) throw new ArgumentException("所选时间处于夏令时跳时区间，请换一个时间。");
                if (zone.IsAmbiguousTime(candidate))
                {
                    TimeSpan[] offsets = zone.GetAmbiguousTimeOffsets(candidate);
                    DateTime first = candidate.Subtract(offsets[0]);
                    DateTime second = candidate.Subtract(offsets[1]);
                    if (second < first) { DateTime swap = first; first = second; second = swap; }
                    if (first > utcNow) return DateTime.SpecifyKind(first, DateTimeKind.Utc);
                    if (second > utcNow) return DateTime.SpecifyKind(second, DateTimeKind.Utc);
                }
                else
                {
                    DateTime utc = TimeZoneInfo.ConvertTimeToUtc(candidate, zone);
                    if (utc > utcNow) return utc;
                }
                candidate = candidate.AddDays(1);
            }
            throw new ArgumentException("无法安排所选时间，请重新设置。");
        }

        public TimerSnapshot Snapshot()
        {
            return new TimerSnapshot { Mode = (int)Mode, State = (int)State, DurationMs = DurationMs,
                RemainingMs = RemainingMs, ElapsedBeforeRun = ElapsedBeforeRun,
                DeadlineTicks = DeadlineUtc.Ticks, StartedTicks = StartedUtc.Ticks, Task = Task, IsBreak = IsBreak,
                IsLongBreak = IsBreak && IsLongBreak,
                IsBreakDelay = IsBreakDelay, IsReminderDelay = IsReminderDelay, TaskNoteId = TaskNoteId, TaskName = TaskName,
                WorkSessionId = WorkSessionId,
                FinishedByUser = State == RunState.Completed && FinishedByUser,
                LastFocusMs = State == RunState.Completed || IsBreak || IsBreakDelay ? LastFocusMs : 0,
                BreakPausedTicks = IsBreak && State == RunState.Paused ? BreakPausedUtc.Ticks : 0,
                SuspendedWork = suspendedWork == null ? null : suspendedWork.Copy() };
        }

        public void Restore(TimerSnapshot s)
        {
            if (s == null) return;
            if (!Enum.IsDefined(typeof(TimerMode), s.Mode) || !Enum.IsDefined(typeof(RunState), s.State)) throw new SerializationException("计时状态无效。");
            if (!Finite(s.DurationMs) || s.DurationMs < 0 || s.DurationMs > MaximumDurationMs ||
                !Finite(s.RemainingMs) || s.RemainingMs < 0 || s.RemainingMs > MaximumDurationMs ||
                !Finite(s.ElapsedBeforeRun) || s.ElapsedBeforeRun < 0 ||
                !Finite(s.LastFocusMs) || s.LastFocusMs < 0 || s.LastFocusMs > MaximumDurationMs) throw new SerializationException("计时数据无效。");
            Mode = (TimerMode)s.Mode;
            State = (RunState)s.State;
            FinishedByUser = State == RunState.Completed && s.FinishedByUser;
            LastFocusMs = State == RunState.Completed || s.IsBreak || s.IsBreakDelay ? s.LastFocusMs : 0;
            DurationMs = s.DurationMs;
            RemainingMs = s.RemainingMs;
            ElapsedBeforeRun = s.ElapsedBeforeRun;
            DeadlineUtc = new DateTime(s.DeadlineTicks, DateTimeKind.Utc);
            StartedUtc = new DateTime(s.StartedTicks, DateTimeKind.Utc);
            Task = s.Task ?? "";
            IsBreak = s.IsBreak;
            IsLongBreak = IsBreak && s.IsLongBreak;
            IsBreakDelay = s.IsBreakDelay;
            IsReminderDelay = s.IsReminderDelay;
            TaskNoteId = s.TaskNoteId;
            TaskName = s.TaskName;
            WorkSessionId = s.WorkSessionId;
            BreakPausedUtc = IsBreak && State == RunState.Paused && s.BreakPausedTicks > 0 && s.BreakPausedTicks <= DateTime.MaxValue.Ticks
                ? new DateTime(s.BreakPausedTicks, DateTimeKind.Utc) : default(DateTime);
            suspendedWork = null;
            if (s.SuspendedWork != null)
            {
                SuspendedWork work = s.SuspendedWork;
                if (Mode != TimerMode.Countdown || !IsBreak || IsBreakDelay || IsReminderDelay ||
                    (work.Mode != (int)TimerMode.Countdown && work.Mode != (int)TimerMode.Stopwatch) ||
                    !Finite(work.DurationMs) || work.DurationMs < 0 || work.DurationMs > MaximumDurationMs ||
                    !Finite(work.RemainingMs) || work.RemainingMs < 0 || work.RemainingMs > work.DurationMs ||
                    !Finite(work.ElapsedMs) || work.ElapsedMs < 0 ||
                    (work.Mode == (int)TimerMode.Countdown && work.RemainingMs <= 0))
                    throw new SerializationException("暂停的工作计时数据无效。");
                suspendedWork = work.Copy();
                suspendedWork.Task = work.Task ?? "";
                if (suspendedWork.Task.Length > 120) suspendedWork.Task = suspendedWork.Task.Substring(0, 120);
            }
            TaskEntry legacy = notebook == null ? null : notebook.Latest;
            string legacyPlan = legacy != null && legacy.Id == TaskNoteId ? legacy.Plan : null;
            if (suspendedWork != null)
                suspendedWork.TaskName = TaskEntry.MakeName(suspendedWork.TaskName, legacyPlan, (TimerMode)suspendedWork.Mode);
            if (State != RunState.Idle && !IsBreak && !IsBreakDelay && !IsReminderDelay)
                TaskName = TaskEntry.MakeName(TaskName, legacyPlan, Mode);
            if (Task.Length > 120) Task = Task.Substring(0, 120);
            if (State == RunState.Running && (Mode == TimerMode.Stopwatch ? StartedUtc.Year < 2000 : DeadlineUtc.Year < 2000))
                throw new SerializationException("计时时间无效。");
        }

        static bool Finite(double value) { return !Double.IsNaN(value) && !Double.IsInfinity(value); }
    }

    [DataContract]
    public sealed class SuspendedWork
    {
        [DataMember] public int Mode;
        [DataMember] public double DurationMs;
        [DataMember] public double RemainingMs;
        [DataMember] public double ElapsedMs;
        [DataMember] public string Task;
        [DataMember(EmitDefaultValue=false)] public string TaskName;
        [DataMember(EmitDefaultValue=false)] public string WorkSessionId;
        public SuspendedWork Copy() { return (SuspendedWork)MemberwiseClone(); }
    }

    [DataContract]
    public sealed class TimerSnapshot
    {
        [DataMember] public int Mode;
        [DataMember] public int State;
        [DataMember] public double DurationMs;
        [DataMember] public double RemainingMs;
        [DataMember] public double ElapsedBeforeRun;
        [DataMember] public long DeadlineTicks;
        [DataMember] public long StartedTicks;
        [DataMember] public string Task;
        [DataMember(EmitDefaultValue=false)] public string TaskName;
        [DataMember] public bool IsBreak;
        [DataMember(EmitDefaultValue = false)] public bool IsLongBreak;
        [DataMember] public bool IsBreakDelay;
        [DataMember(EmitDefaultValue = false)] public bool IsReminderDelay;
        [DataMember(EmitDefaultValue = false)] public string TaskNoteId;
        [DataMember(EmitDefaultValue = false)] public string WorkSessionId;
        [DataMember(EmitDefaultValue = false)] public SuspendedWork SuspendedWork;
        [DataMember(EmitDefaultValue = false)] public bool FinishedByUser;
        [DataMember(EmitDefaultValue = false)] public double LastFocusMs;
        [DataMember(EmitDefaultValue = false)] public long BreakPausedTicks;
    }

    [DataContract]
    public sealed class ReminderRecord
    {
        [DataMember] public string Task;
        [DataMember] public string Time;
        [DataMember] public string Detail;
    }

    [DataContract]
    public sealed class NextWorkDraft
    {
        [DataMember(EmitDefaultValue=false)] public string PlannerId;
        [DataMember] public int Category;
        [DataMember(EmitDefaultValue=false)] public string Duration;
        [DataMember] public string Name = "";
        [DataMember] public string Plan = "";
        [DataMember(EmitDefaultValue=false)] public string PreviousRoundId, RoundGroupId;
        [DataMember(EmitDefaultValue=false)] public List<PlanLink> Links;
        [DataMember(EmitDefaultValue=false)] public string InheritedTitle;
        [DataMember(EmitDefaultValue=false)] public bool PlanEdited;
        [DataMember(EmitDefaultValue=false)] public bool RemainingPlanOnly;
        [DataMember(EmitDefaultValue=false)] public decimal? TaskEstimateMinutes;
        [DataMember(EmitDefaultValue=false)] public ProjectChoice ProjectChoice;
    }

    [DataContract]
    public sealed class SavedState : IExtensibleDataObject
    {
        public ExtensionDataObject ExtensionData { get; set; }
        public const string DefaultReminder = "站起来走一走，喝口水。";
        [DataMember] public int Version = 1;
        [DataMember(EmitDefaultValue=false)] public int WorkflowVersion = 1;
        [DataMember(EmitDefaultValue=false)] public bool GentleAlerts, TrayReminderHintSeen, IsometricGrove, HideFocusPlan, WelcomeSeen;
        [DataMember(EmitDefaultValue=false)] public bool CollapseNoteRounds;
        [DataMember(EmitDefaultValue=false)] public int ThemeIndex, MiniLayout, GroveSeason, GroveLight;
        [DataMember(EmitDefaultValue=false)] public bool AutoTheme;
        [DataMember(EmitDefaultValue=false)] public int BreakWalkMode, WalkVolume, WalkQuality;
        [DataMember(EmitDefaultValue=false)] public bool WalkSound;
        [DataMember(EmitDefaultValue=false)] public int SoundPreset, ChimeStyle, Hair, Skin, Outfit;
        [DataMember(EmitDefaultValue=false)] public bool WalkFirstPerson, GoldenTrail;
        [DataMember(EmitDefaultValue=false)] public List<string> WalkKeepsakes;
        [DataMember(EmitDefaultValue=false)] public List<string> WalkPlaces;
        [DataMember(EmitDefaultValue=false)] public List<string> WalkWaypoints;
        [DataMember(EmitDefaultValue=false)] public string FavoriteWalkSpot;
        [DataMember(EmitDefaultValue=false)] public TreeMemoryPin TreePin;
        [DataMember(EmitDefaultValue=false)] public string TreeRoundSession;
        [DataMember(EmitDefaultValue=false)] public string TravelerStyle;
        [DataMember(EmitDefaultValue=false)] public string WalkFlightMode;
        [DataMember(EmitDefaultValue=false)] public int WingTrailStyle, BestStoneSkips;
        [DataMember(EmitDefaultValue=false)] public int[][] SoundMixes;
        [DataMember(EmitDefaultValue=false)] public bool ReduceMotion, HideYesterdayPriority;
        [DataMember(EmitDefaultValue=false)] public NotePlacement StickyWindow, IdeaEditorWindow, MiniNoteWindow;
        [DataMember(EmitDefaultValue=false)] public long ReadingStep;
        [DataMember(EmitDefaultValue=false)] public bool ReadingPaused;
        [DataMember] public TimerSnapshot Timer;
        [DataMember] public bool SoundEnabled = true;
        // 只标识本机从倒计时接续的正计时。会话更换后旧值失效。
        [DataMember(EmitDefaultValue = false)] public string OpenFocusSession;
        [DataMember(EmitDefaultValue = false)] public string ReturnStep, ReturnStepOwner;
        [DataMember(EmitDefaultValue = false)] public bool OpenFocusLongBreak;
        [DataMember(EmitDefaultValue = false)] public bool QuietFullscreen, ForestAudioDuringFocus;
        [DataMember(EmitDefaultValue = false)] public int DeskAudioPreset, DeskAudioVolume;
        [DataMember(EmitDefaultValue = false)] public long MeetingUntil;
        public const int FocusCycleStaleMinutes = 90;
        [DataMember] public bool AutoBreak;
        [DataMember(EmitDefaultValue = false)] public bool DisableAutoStartBreak;
        [DataMember(EmitDefaultValue = false)] public int AutoBreakMinutes;
        [DataMember(EmitDefaultValue = false)] public bool DisableLongBreak;
        [DataMember(EmitDefaultValue = false)] public int LongBreakInterval;
        [DataMember(EmitDefaultValue = false)] public int LongBreakMinutes;
        [DataMember(EmitDefaultValue = false)] public int LongBreakMinFocusMinutes;
        [DataMember(EmitDefaultValue = false)] public int FocusCycleCount;
        [DataMember(EmitDefaultValue = false)] public long FocusCycleUpdatedUtcTicks;
        [DataMember(EmitDefaultValue = false)] public bool PendingLongBreak;
        [DataMember(EmitDefaultValue = false)] public int BreakDelayMaxCount;
        [DataMember(EmitDefaultValue = false)] public int BreakDelayCount;
        [DataMember(EmitDefaultValue = false)] public int BreakDelayTotalMinutes;
        [DataMember(EmitDefaultValue = false)] public int BreakPauseSnoozeCount;
        [DataMember(EmitDefaultValue = false)] public int BreakPauseSnoozeMinutes;
        [DataMember(EmitDefaultValue = false)] public bool DisableCenterBreak;
        [DataMember(EmitDefaultValue = false)] public bool ShortBreakWalk;
        [DataMember(EmitDefaultValue = false)] public bool HideWeeklyCard;
        [DataMember(EmitDefaultValue = false)] public int BreakPauseRemindMinutes;
        [DataMember(EmitDefaultValue = false)] public long BreakPauseRemindAtTicks;
        public int EffectiveAutoBreakMinutes { get { return AutoBreakMinutes >= 1 && AutoBreakMinutes <= 60 ? AutoBreakMinutes : 5; } }
        public int EffectiveLongBreakInterval { get { return DisableLongBreak ? 0 : (LongBreakInterval >= 2 && LongBreakInterval <= 8 ? LongBreakInterval : 2); } }
        public int EffectiveLongBreakMinutes { get { return LongBreakMinutes >= 1 && LongBreakMinutes <= 120 ? LongBreakMinutes : 15; } }
        public int EffectiveLongBreakMinFocusMinutes { get { return LongBreakMinFocusMinutes >= 1 && LongBreakMinFocusMinutes <= 180 ? LongBreakMinFocusMinutes : 15; } }
        public int EffectiveBreakDelayMaxCount
        {
            get
            {
                if (BreakDelayMaxCount < 0) return 0;
                return BreakDelayMaxCount >= 1 && BreakDelayMaxCount <= 10 ? BreakDelayMaxCount : 3;
            }
        }
        public bool IsLongBreakDue { get { return EffectiveLongBreakInterval > 0 && PendingLongBreak; } }
        public int PlannedBreakMinutes { get { return IsLongBreakDue ? EffectiveLongBreakMinutes : EffectiveAutoBreakMinutes; } }
        public bool CanDelayBreak { get { int max = EffectiveBreakDelayMaxCount; return max == 0 || BreakDelayCount < max; } }
        public int RemainingBreakDelays { get { int max = EffectiveBreakDelayMaxCount; return max == 0 ? int.MaxValue : Math.Max(0, max - BreakDelayCount); } }
        public int EffectiveBreakPauseRemindMinutes
        {
            get
            {
                if (BreakPauseRemindMinutes < 0) return 0;
                return BreakPauseRemindMinutes >= 1 && BreakPauseRemindMinutes <= 180 ? BreakPauseRemindMinutes : 10;
            }
        }

        public int ActiveFocusCycleCount(DateTime utcNow, TimeZoneInfo zone)
        {
            if (FocusCycleCount <= 0) return 0;
            if (FocusCycleUpdatedUtcTicks <= 0 || FocusCycleUpdatedUtcTicks > DateTime.MaxValue.Ticks) return 0;
            DateTime lastUtc = new DateTime(FocusCycleUpdatedUtcTicks, DateTimeKind.Utc);
            DateTime lastLocal = TimeZoneInfo.ConvertTimeFromUtc(lastUtc, zone);
            DateTime nowLocal = TimeZoneInfo.ConvertTimeFromUtc(utcNow, zone);
            if (lastLocal.Date != nowLocal.Date) return 0;
            if (utcNow > lastUtc && (utcNow - lastUtc) > TimeSpan.FromMinutes(FocusCycleStaleMinutes)) return 0;
            return FocusCycleCount;
        }

        public bool RecordCompletedFocus(double actualFocusMs, DateTime completedUtc, TimeZoneInfo zone, bool offerBreak)
        {
            PendingLongBreak = false;
            int interval = EffectiveLongBreakInterval;
            double thresholdMs = EffectiveLongBreakMinFocusMinutes * 60000.0;
            if (Double.IsNaN(actualFocusMs) || Double.IsInfinity(actualFocusMs) || actualFocusMs < thresholdMs)
                return false;
            DateTime roundStartApprox = completedUtc.AddMilliseconds(-actualFocusMs);
            if (FocusCycleCount > 0 && FocusCycleUpdatedUtcTicks > 0 && FocusCycleUpdatedUtcTicks <= DateTime.MaxValue.Ticks)
            {
                DateTime lastUtc = new DateTime(FocusCycleUpdatedUtcTicks, DateTimeKind.Utc);
                DateTime lastLocal = TimeZoneInfo.ConvertTimeFromUtc(lastUtc, zone);
                DateTime nowLocal = TimeZoneInfo.ConvertTimeFromUtc(completedUtc, zone);
                bool differentDay = lastLocal.Date != nowLocal.Date;
                bool gapTooLong = roundStartApprox > lastUtc && (roundStartApprox - lastUtc) > TimeSpan.FromMinutes(FocusCycleStaleMinutes);
                if (differentDay || gapTooLong) FocusCycleCount = 0;
            }
            FocusCycleCount++;
            FocusCycleUpdatedUtcTicks = completedUtc.Ticks;
            if (offerBreak && interval > 0 && FocusCycleCount >= interval) PendingLongBreak = true;
            return true;
        }

        public void ResetFocusCycle()
        {
            FocusCycleCount = 0;
            FocusCycleUpdatedUtcTicks = 0;
            PendingLongBreak = false;
        }

        public void ClearBreakDelayTracking()
        {
            BreakDelayCount = 0;
            BreakDelayTotalMinutes = 0;
        }

        public void ClearBreakPauseSnooze()
        {
            BreakPauseSnoozeCount = 0;
            BreakPauseSnoozeMinutes = 0;
        }
        [DataMember] public bool AlwaysOnTop;
        [DataMember] public bool PendingReminder;
        [DataMember] public bool PendingBreakOffer;
        [DataMember] public string DraftTask = DefaultReminder;
        [DataMember(EmitDefaultValue=false)] public bool ReminderDefaultUpdated = true;
        [DataMember(EmitDefaultValue=false)] public string DraftTaskName;
        [DataMember(EmitDefaultValue=false)] public NextWorkDraft NextWork;
        [DataMember(EmitDefaultValue=false)] public bool DisableWorkInheritance;
        [DataMember(EmitDefaultValue=false)] public string LastInheritedWork;
        [DataMember(EmitDefaultValue=false)] public bool OneShotDuration;
        [DataMember] public double DraftDurationMs = 1500000;
        [DataMember] public int AlarmHour = 9;
        [DataMember] public int AlarmMinute;
        [DataMember] public List<ReminderRecord> History = new List<ReminderRecord>();
        [DataMember] public List<double> Laps = new List<double>();
        [DataMember] public WorkRecords Work = new WorkRecords();
        [DataMember] public TaskNotebook Notebook = new TaskNotebook();
        [DataMember(EmitDefaultValue=false)] public PlannerBook Planner = new PlannerBook();
        [DataMember(EmitDefaultValue=false)] public bool StartOnPlans, SyncPlanner;
        [DataMember] public IdeaInbox Ideas = new IdeaInbox();
        [DataMember] public bool MiniWidgetVisible;
        [DataMember] public bool MiniWidgetPositioned;
        [DataMember] public double MiniWidgetLeft;
        [DataMember] public double MiniWidgetTop;
        [DataMember] public double MiniWidgetScale = 1;
        [DataMember] public double MiniWidgetOpacity = 0.8;
        [DataMember] public bool MiniWidgetNatural;
        [DataMember(EmitDefaultValue=false)] public bool MiniSpirit;
        [DataMember(EmitDefaultValue=false)] public string MiniSpiritStyle;
        [DataMember] public bool MiniWidgetTextFollow;
        [DataMember(EmitDefaultValue=false)] public int MiniCaptionChoice;
        [DataMember] public MottoPreferences Mottos = new MottoPreferences();
        internal bool PrepareMottos(bool allowTextCorrection = true)
        {
            bool installed = Mottos.InstallSutras();
            if (installed) MiniCaptionChoice = (int)MiniCaptionMode.Motto;
            bool corrected = allowTextCorrection && CorrectStoredReadings();
            return installed || corrected;
        }
        internal bool CorrectStoredReadings()
        {
            bool merged = Mottos.MergePreviousYangming((MiniCaptionMode)MiniCaptionChoice, ref ReadingStep);
            return Mottos.CorrectUneditedPrajna() || merged;
        }
        [DataMember] public DigestSettings Digests = new DigestSettings();
        [DataMember(EmitDefaultValue=false)] public bool HideDiaryPrompt, ShareDiary, DiaryForAi;
        [DataMember] public ReminderBook Reminders = new ReminderBook();
        [DataMember] public SyncOptions Cloud = new SyncOptions();
        [DataMember(EmitDefaultValue = false)] public ProjectBook ProjectBook;
        [DataMember(EmitDefaultValue = false)] public ProjectChoice DraftProjectChoice;

        public ProjectBook EnsureProjectBook()
        {
            if (ProjectBook == null) ProjectBook = new ProjectBook();
            return ProjectBook;
        }

        static bool IsPreviousReminder(string text)
        {
            return (text ?? "").Trim().TrimEnd('。') == "此刻只做眼前事，一步便是一程";
        }

        internal void PrepareReminderDefault()
        {
            if (ReminderDefaultUpdated) return;
            bool replaceDraft = String.IsNullOrWhiteSpace(DraftTask) || IsPreviousReminder(DraftTask);
            if (replaceDraft) DraftTask = DefaultReminder;
            if (Timer != null)
            {
                bool active = Timer.State == (int)RunState.Running || Timer.State == (int)RunState.Paused;
                bool ordinary = !Timer.IsBreak && !Timer.IsBreakDelay && Timer.Mode != (int)TimerMode.Stopwatch;
                if (active && ordinary && (IsPreviousReminder(Timer.Task) || (replaceDraft && Timer.Task == "时间到了，休息一下吧。")))
                    Timer.Task = DefaultReminder;
                if (Timer.SuspendedWork != null && Timer.SuspendedWork.Mode == (int)TimerMode.Countdown &&
                    (IsPreviousReminder(Timer.SuspendedWork.Task) || (replaceDraft && Timer.SuspendedWork.Task == "时间到了，休息一下吧。")))
                    Timer.SuspendedWork.Task = DefaultReminder;
            }
            ReminderDefaultUpdated = true;
        }
    }
}
