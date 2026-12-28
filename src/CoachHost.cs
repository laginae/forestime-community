// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Forestime
{
    public enum BreakSurface
    {
        Plain = 0,
        Walk = 1,
        Coach = 2
    }

    public enum CoachPlaybackState
    {
        Plain = 0,
        Play = 1,
        Paused = 2,
        Expired = 3
    }

    public enum CoachReviewStatus
    {
        Unreviewed = 0,
        InReview = 1,
        Approved = 2,
        Rejected = 3
    }

    public sealed class CoachClipSpec
    {
        public string ClipId;
        public string Title;
        public string Category; // "seated" | "standing" | "wall" | "band" | "grip" | "floor"
        public int DurationSeconds;
        public int MinStartSeconds;
        public int ExitMarginSeconds;
        public bool RequiresEquipment;
        public bool FloorExercise;
        public string Source;
        public string License;
        public CoachReviewStatus ReviewStatus;
        public string Reviewer;
        public string ReviewedDate;

        public bool IsAllowed(bool previewUnreviewed, long remainingMs)
        {
            if (ReviewStatus != CoachReviewStatus.Approved && !previewUnreviewed) return false;
            if (ReviewStatus == CoachReviewStatus.Rejected) return false;
            long minMs = Math.Max(0L, (long)MinStartSeconds * 1000L);
            return remainingMs >= minMs;
        }
    }

    // 确定性休息跟练时钟状态机：严格对齐 示例\跟练时钟.json 全部 10 个案例。
    // 宿主为唯一真实时间源；暂停示范不暂停宿主休息；锁屏/隐藏不暂停宿主休息；到期绝对优先且仅触发一次。
    public sealed class CoachClockModel
    {
        public int RestSession { get; private set; }
        public long RemainingMs { get; private set; }
        public long ClipDurationMs { get; private set; }
        public long PlayheadMs { get; private set; }
        public CoachPlaybackState State { get; private set; }
        public bool HostPaused { get; private set; }
        public int AlarmCount { get; private set; }
        long lastEventAtMs;

        public long RemainingSeconds { get { return RemainingMs / 1000L; } }
        public long PlayheadSeconds { get { return PlayheadMs / 1000L; } }

        public string StateName
        {
            get
            {
                switch (State)
                {
                    case CoachPlaybackState.Play: return "play";
                    case CoachPlaybackState.Paused: return "paused";
                    case CoachPlaybackState.Expired: return "expired";
                    default: return "plain";
                }
            }
        }

        public void Reset(int restSession, long restDurationMs, long clipDurationMs)
        {
            RestSession = restSession;
            RemainingMs = Math.Max(0L, restDurationMs);
            ClipDurationMs = Math.Max(0L, clipDurationMs);
            PlayheadMs = 0;
            State = RemainingMs <= 0 ? CoachPlaybackState.Expired : CoachPlaybackState.Plain;
            HostPaused = false;
            AlarmCount = RemainingMs <= 0 ? 1 : 0;
            lastEventAtMs = 0;
        }

        public void SetClipDuration(long clipDurationMs)
        {
            ClipDurationMs = Math.Max(0L, clipDurationMs);
            if (PlayheadMs > ClipDurationMs) PlayheadMs = ClipDurationMs;
        }

        // 与 示例\跟练时钟.json / 核对示例.cjs 逐事件语义一致。
        public void ApplyEvent(long atMs, string eventName, long deltaMs = 0)
        {
            long dt = Math.Max(0L, atMs - lastEventAtMs);
            lastEventAtMs = Math.Max(lastEventAtMs, atMs);
            if (State == CoachPlaybackState.Expired) return;

            long step = HostPaused ? 0L : Math.Min(dt, RemainingMs);
            RemainingMs -= step;
            if (State == CoachPlaybackState.Play)
                PlayheadMs = Math.Min(ClipDurationMs, PlayheadMs + step);

            if (RemainingMs <= 0)
            {
                RemainingMs = 0;
                State = CoachPlaybackState.Expired;
                AlarmCount++;
                return;
            }
            if (State == CoachPlaybackState.Play && PlayheadMs >= ClipDurationMs)
                State = CoachPlaybackState.Plain;

            switch (eventName)
            {
                case "start":
                    if (RemainingMs >= ClipDurationMs && !HostPaused)
                    {
                        State = CoachPlaybackState.Play;
                        PlayheadMs = 0;
                    }
                    break;
                case "pauseRest":
                    HostPaused = true;
                    if (State == CoachPlaybackState.Play) State = CoachPlaybackState.Paused;
                    break;
                case "resumeRest":
                    // 恢复休息绝不擅自恢复示范，需用户确认就位。
                    HostPaused = false;
                    break;
                case "pauseClip":
                case "hide":
                    if (State == CoachPlaybackState.Play) State = CoachPlaybackState.Paused;
                    break;
                case "resumeClip":
                    if (State == CoachPlaybackState.Paused && !HostPaused && RemainingMs >= ClipDurationMs - PlayheadMs)
                        State = CoachPlaybackState.Play;
                    break;
                case "show":
                    // 恢复可见后不自动续播，也不补播错过的动作。
                    break;
                case "exit":
                case "stop":
                case "skip":
                    State = CoachPlaybackState.Plain;
                    break;
                case "adjust":
                    RemainingMs = Math.Max(0L, RemainingMs + deltaMs);
                    if (RemainingMs <= 0)
                    {
                        RemainingMs = 0;
                        State = CoachPlaybackState.Expired;
                        AlarmCount++;
                    }
                    else if (RemainingMs < ClipDurationMs - PlayheadMs)
                    {
                        // 缩短休息导致余量不足时停止示范，绝不加速动画追赶倒计时。
                        State = CoachPlaybackState.Plain;
                    }
                    break;
                case "tick":
                default:
                    break;
            }
        }

        // 供实时宿主按实际时钟快照同步（绝对时间戳由 TimerEngine 决定，避免任何漂移）。
        public void SyncFromHost(long remainingMs, bool hostPaused, bool expired, long elapsedPlayMs = 0)
        {
            if (State == CoachPlaybackState.Expired) return;
            RemainingMs = Math.Max(0L, remainingMs);
            if (expired || RemainingMs <= 0)
            {
                RemainingMs = 0;
                State = CoachPlaybackState.Expired;
                AlarmCount++;
                return;
            }
            if (hostPaused && !HostPaused)
            {
                HostPaused = true;
                if (State == CoachPlaybackState.Play) State = CoachPlaybackState.Paused;
            }
            else if (!hostPaused && HostPaused)
            {
                HostPaused = false;
            }
            if (State == CoachPlaybackState.Play && !HostPaused && elapsedPlayMs > 0)
            {
                PlayheadMs = Math.Min(ClipDurationMs, PlayheadMs + elapsedPlayMs);
                if (PlayheadMs >= ClipDurationMs) State = CoachPlaybackState.Plain;
            }
            if (State == CoachPlaybackState.Play && RemainingMs < ClipDurationMs - PlayheadMs)
                State = CoachPlaybackState.Plain;
        }

        public bool TryStartNow()
        {
            if (State == CoachPlaybackState.Expired || HostPaused || RemainingMs < ClipDurationMs) return false;
            State = CoachPlaybackState.Play;
            PlayheadMs = 0;
            return true;
        }

        public void PauseClipNow()
        {
            if (State == CoachPlaybackState.Play) State = CoachPlaybackState.Paused;
        }

        public bool ResumeClipNow()
        {
            if (State == CoachPlaybackState.Paused && !HostPaused && RemainingMs >= ClipDurationMs - PlayheadMs)
            {
                State = CoachPlaybackState.Play;
                return true;
            }
            return false;
        }

        public void StopClipNow()
        {
            if (State != CoachPlaybackState.Expired) State = CoachPlaybackState.Plain;
        }
    }

    // 休息跟练宿主控制器：单一休息画面所有者、内容审核门禁、轻量教练启动握手与数值时钟扩展。
    public sealed class CoachHost
    {
        public const int MaxCommandLength = 240;

        public BreakSurface ActiveSurface { get; set; }
        public int RestSession { get; private set; }
        public int ClockSeq { get; private set; }
        public bool CoachExitedThisBreak { get; private set; }
        public string ActiveClipId { get; private set; }
        public bool SpeechAvailable { get; set; }
        public CoachClockModel Clock { get; private set; }

        readonly List<CoachClipSpec> clips = new List<CoachClipSpec>();

        public IList<CoachClipSpec> Clips { get { return clips.AsReadOnly(); } }
        // 社区版只使用已审核内容。安装目录文件和导入的偏好不能授予预览权限。
        public bool PersonalUse { get { return false; } }

        public CoachHost()
        {
            ActiveSurface = BreakSurface.Plain;
            Clock = new CoachClockModel();
            SeedDefaultClips();
        }

        // 所有默认候选片段初始均为 Unreviewed：未通过专业动作审核前在生产默认关闭（V32）。
        // 与 src/walk/coachclips.js 权威 clipId 列表（#234）逐项一致。
        void SeedDefaultClips()
        {
            clips.Add(new CoachClipSpec
            {
                ClipId = "seated-chest-open",
                Title = "坐姿肩胸舒展",
                Category = "seated",
                DurationSeconds = 40,
                MinStartSeconds = 40,
                ExitMarginSeconds = 8,
                RequiresEquipment = false,
                FloorExercise = false,
                Source = "NHS Sitting Exercises / Sussex Chair Exercises",
                License = "Original procedural rig animation",
                ReviewStatus = CoachReviewStatus.Unreviewed
            });
            clips.Add(new CoachClipSpec
            {
                ClipId = "seated-heel-toe",
                Title = "坐姿脚跟脚尖交替",
                Category = "seated",
                DurationSeconds = 40,
                MinStartSeconds = 40,
                ExitMarginSeconds = 8,
                RequiresEquipment = false,
                FloorExercise = false,
                Source = "NHS Sitting Exercises",
                License = "Original procedural rig animation",
                ReviewStatus = CoachReviewStatus.Unreviewed
            });
            clips.Add(new CoachClipSpec
            {
                ClipId = "stand-gentle-march",
                Title = "原地慢踏步",
                Category = "standing",
                DurationSeconds = 40,
                MinStartSeconds = 40,
                ExitMarginSeconds = 8,
                RequiresEquipment = false,
                FloorExercise = false,
                Source = "PAH Strength and Balance Booklet",
                License = "Original procedural rig animation",
                ReviewStatus = CoachReviewStatus.Unreviewed
            });
            clips.Add(new CoachClipSpec
            {
                ClipId = "stand-shoulder-rolls",
                Title = "原地肩部绕环",
                Category = "standing",
                DurationSeconds = 40,
                MinStartSeconds = 40,
                ExitMarginSeconds = 8,
                RequiresEquipment = false,
                FloorExercise = false,
                Source = "PAH Strength and Balance Booklet",
                License = "Original procedural rig animation",
                ReviewStatus = CoachReviewStatus.Unreviewed
            });
            clips.Add(new CoachClipSpec
            {
                ClipId = "wall-pushup-proto",
                Title = "靠墙俯卧撑（实验）",
                Category = "wall",
                DurationSeconds = 52,
                MinStartSeconds = 52,
                ExitMarginSeconds = 10,
                RequiresEquipment = true,
                FloorExercise = false,
                Source = "NHS Strength Exercises / Mersey Care",
                License = "Original procedural rig animation",
                ReviewStatus = CoachReviewStatus.Unreviewed
            });
            clips.Add(new CoachClipSpec
            {
                ClipId = "band-low-pull-proto",
                Title = "低位弹力带（实验）",
                Category = "band",
                DurationSeconds = 57,
                MinStartSeconds = 57,
                ExitMarginSeconds = 12,
                RequiresEquipment = true,
                FloorExercise = false,
                Source = "Royal Devon Exercise Band Safety Advice",
                License = "Original procedural rig animation",
                ReviewStatus = CoachReviewStatus.Unreviewed
            });
            foreach (var entry in new[] {
                new { Id = "band-rotation", Label = "弹力带 · 屈肘外旋" },
                new { Id = "band-open", Label = "弹力带 · 胸前拉开" },
                new { Id = "band-seated", Label = "环形带 · 坐姿开膝" }
            })
            {
                clips.Add(new CoachClipSpec {
                    ClipId = entry.Id, Title = entry.Label, Category = "band", DurationSeconds = 48,
                    MinStartSeconds = 48, ExitMarginSeconds = 10, RequiresEquipment = true,
                    Source = "British Heart Foundation, Resistance band exercises, 1 / 3 / 9",
                    License = "Original procedural rig animation", ReviewStatus = CoachReviewStatus.Unreviewed
                });
            }
            clips.Add(new CoachClipSpec
            {
                ClipId = "ring-gentle-squeeze-proto",
                Title = "握力圈轻握松开（实验）",
                Category = "grip",
                DurationSeconds = 50,
                MinStartSeconds = 50,
                ExitMarginSeconds = 10,
                RequiresEquipment = true,
                FloorExercise = false,
                Source = "Original grip prototype",
                License = "Original procedural rig animation",
                ReviewStatus = CoachReviewStatus.Unreviewed
            });
            clips.Add(new CoachClipSpec
            {
                ClipId = "floor-pushup-modified-proto",
                Title = "改良地面俯卧撑（实验）",
                Category = "floor",
                DurationSeconds = 63,
                MinStartSeconds = 63,
                ExitMarginSeconds = 12,
                RequiresEquipment = false,
                FloorExercise = true,
                Source = "Mayo Clinic Modified Pushup",
                License = "Original procedural rig animation",
                ReviewStatus = CoachReviewStatus.Unreviewed
            });
            clips.Add(new CoachClipSpec
            {
                ClipId = "floor-pushup-standard-proto",
                Title = "标准地面俯卧撑（实验）",
                Category = "floor",
                DurationSeconds = 63,
                MinStartSeconds = 63,
                ExitMarginSeconds = 12,
                RequiresEquipment = false,
                FloorExercise = true,
                Source = "Original floor prototype",
                License = "Original procedural rig animation",
                ReviewStatus = CoachReviewStatus.Unreviewed
            });
            clips.Add(new CoachClipSpec {
                ClipId = "tai-chi-24", Title = "二十四式太极 · 示意", Category = "calm",
                DurationSeconds = 212, MinStartSeconds = 212, ExitMarginSeconds = 10,
                Source = "北京建筑大学体育部 · 二十四式太极拳动作名称",
                License = "Original procedural rig animation", ReviewStatus = CoachReviewStatus.Unreviewed
            });
            clips.Add(new CoachClipSpec {
                ClipId = "standing-pole", Title = "站桩 · 松肩抱圆", Category = "calm",
                DurationSeconds = 48, MinStartSeconds = 48, ExitMarginSeconds = 8,
                Source = "国家体育总局健身气功管理中心 · 站桩",
                License = "Original procedural rig animation", ReviewStatus = CoachReviewStatus.Unreviewed
            });
        }

        public void RegisterOrUpdateClip(CoachClipSpec spec)
        {
            if (spec == null || !IsValidClipId(spec.ClipId))
                throw new ArgumentException("无效的片段标识。");
            int idx = clips.FindIndex(c => String.Equals(c.ClipId, spec.ClipId, StringComparison.Ordinal));
            if (idx >= 0) clips[idx] = spec;
            else clips.Add(spec);
        }

        public CoachClipSpec FindClip(string clipId)
        {
            if (String.IsNullOrEmpty(clipId)) return null;
            for (int i = 0; i < clips.Count; i++)
                if (String.Equals(clips[i].ClipId, clipId, StringComparison.Ordinal)) return clips[i];
            return null;
        }

        public string[] AllowedClipIds(SavedState settings, long remainingMs)
        {
            return clips.Where(c => c.IsAllowed(false, remainingMs)).Select(c => c.ClipId).ToArray();
        }

        public int BeginRestSession(long durationMs)
        {
            RestSession++;
            CoachExitedThisBreak = false;
            ActiveClipId = null;
            Clock.Reset(RestSession, durationMs, 0);
            return RestSession;
        }

        public void EndRestSession()
        {
            ActiveSurface = BreakSurface.Plain;
            ActiveClipId = null;
            CoachExitedThisBreak = false;
        }

        public void MarkCoachExitedToPlain()
        {
            ActiveSurface = BreakSurface.Plain;
            ActiveClipId = null;
            CoachExitedThisBreak = true;
            Clock.SyncFromHost(Clock.RemainingMs, Clock.HostPaused, false);
        }

        public BreakSurface DecideBreakStartSurface(SavedState settings, bool manualCoach, bool manualWalk)
        {
            bool coachEnabled = settings == null || settings.ProjectBook == null || settings.ProjectBook.Flags == null ||
                settings.ProjectBook.Flags.CoachEnabled;
            if (manualCoach && coachEnabled)
            {
                ActiveSurface = BreakSurface.Coach;
                return ActiveSurface;
            }
            if (manualWalk)
            {
                ActiveSurface = BreakSurface.Walk;
                return ActiveSurface;
            }
            if (!CoachExitedThisBreak && settings != null && settings.BreakWalkMode > 0)
            {
                ActiveSurface = BreakSurface.Walk;
                return ActiveSurface;
            }
            ActiveSurface = BreakSurface.Plain;
            return ActiveSurface;
        }

        public static string SurfaceName(BreakSurface surface)
        {
            switch (surface)
            {
                case BreakSurface.Walk: return "walk";
                case BreakSurface.Coach: return "coach";
                default: return "plain";
            }
        }

        public static bool IsValidClipId(string clipId)
        {
            if (String.IsNullOrEmpty(clipId) || clipId.Length > 32) return false;
            for (int i = 0; i < clipId.Length; i++)
            {
                char ch = clipId[i];
                bool ok = (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch == '-';
                if (!ok) return false;
            }
            return true;
        }

        // 轻量教练启动消息：绝不包含 atlas、树木、笔记、项目或三行日志！
        public object BuildCoachBootMessage(SavedState settings, long remainingMs, long durationMs, bool paused)
        {
            var flags = settings != null && settings.ProjectBook != null && settings.ProjectBook.Flags != null
                ? settings.ProjectBook.Flags : new ProjectFeatureFlags();
            string travelerStyle = null;
            if (settings != null) WalkCatalogue.TryParseTravelerStyle(settings.TravelerStyle, out travelerStyle);
            long rem = Math.Max(0L, remainingMs);
            long dur = Math.Max(0L, durationMs);
            int seq = ++ClockSeq;

            return new
            {
                kind = "coach-boot",
                schema = 1,
                surface = "coach",
                restSession = RestSession,
                clockSeq = seq,
                remainingMs = rem,
                durationMs = dur,
                paused = paused,
                soft = settings != null && settings.ReduceMotion,
                quality = settings != null ? settings.WalkQuality : 0,
                look = new
                {
                    hair = settings != null ? settings.Hair : 0,
                    skin = settings != null ? settings.Skin : 0,
                    outfit = settings != null ? settings.Outfit : 0
                },
                travelerStyle = travelerStyle,
                coachMuted = flags.CoachMuted,
                speechAvailable = SpeechAvailable,
                coachMirror = flags.CoachMirror,
                lastClipId = flags.CoachLastClipId ?? "",
                personalUse = PersonalUse,
                previewUnreviewed = false,
                allowedClipIds = AllowedClipIds(settings, rem),
                featureFlags = flags.ToWalkObject()
            };
        }

        // 只用连续的休息余时差推进播放头。加时、暂停、休眠跨越均不补播。
        // 旧路径一直用 0 同步，短休息中途就会被误判为装不下整节示范。
        void SyncLiveCoach(long remaining, bool paused, bool expired)
        {
            long delta = Clock.RemainingMs - remaining;
            long elapsed = delta > 0 && delta <= 2200 && !Clock.HostPaused && !paused ? delta : 0;
            Clock.SyncFromHost(remaining, paused, expired, elapsed);
        }

        public object BuildClockMessage(
            string timerLabel,
            bool isRest,
            bool paused,
            string today,
            string displayTime,
            double progress,
            long remainingMs,
            long durationMs,
            bool expired)
        {
            long rem = Math.Max(0L, remainingMs);
            long dur = Math.Max(0L, durationMs);
            int seq = ++ClockSeq;
            if (isRest)
                SyncLiveCoach(rem, paused, expired);

            return new
            {
                kind = "clock",
                timer = timerLabel ?? "",
                rest = isRest,
                paused = paused,
                today = today ?? "",
                time = displayTime ?? "",
                progress = progress,
                remainingMs = rem,
                durationMs = dur,
                restSession = isRest ? RestSession : 0,
                clockSeq = seq,
                surface = SurfaceName(ActiveSurface),
                expired = expired
            };
        }

        public object BuildStateMessage(string reason = "")
        {
            return new
            {
                kind = "coach-state",
                restSession = RestSession,
                clockSeq = ++ClockSeq,
                mode = Clock.StateName,
                clipId = ActiveClipId ?? "",
                remainingMs = Clock.RemainingMs,
                playheadMs = Clock.PlayheadMs,
                hostPaused = Clock.HostPaused,
                alarms = Clock.AlarmCount,
                reason = reason ?? ""
            };
        }

        static bool TryParseInt(string raw, int min, int max, out int value)
        {
            value = 0;
            if (String.IsNullOrEmpty(raw) || raw.Length > 10) return false;
            for (int i = 0; i < raw.Length; i++)
                if (raw[i] < '0' || raw[i] > '9') return false;
            return Int32.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out value) && value >= min && value <= max;
        }

        public bool TryHandleCommand(
            string message,
            SavedState settings,
            long remainingMs,
            bool hostPaused,
            out object response,
            out BreakSurface? switchSurface,
            out bool prefsChanged,
            out bool failedFallback)
        {
            response = null;
            switchSurface = null;
            prefsChanged = false;
            failedFallback = false;

            if (String.IsNullOrEmpty(message) || message.Length > MaxCommandLength) return false;
            string[] parts = message.Split('|');
            if (parts.Length < 2 || parts[0] != "coach") return false;

            string op = parts[1];
            if (op == "pref")
            {
                if (parts.Length != 5) return true;
                int muted, mirror;
                if (!TryParseInt(parts[2], 0, 1, out muted) || !TryParseInt(parts[3], 0, 1, out mirror)) return true;
                string clipId = parts[4];
                if (!String.IsNullOrEmpty(clipId) && !IsValidClipId(clipId)) return true;
                // 器械类和地面动作始终需要当次主动选择，不记住为默认上次选择。
                var clip = FindClip(clipId);
                if (clip != null && (clip.RequiresEquipment || clip.FloorExercise)) clipId = "";
                if (settings != null)
                {
                    if (settings.ProjectBook == null) settings.ProjectBook = new ProjectBook();
                    if (settings.ProjectBook.Flags == null) settings.ProjectBook.Flags = new ProjectFeatureFlags();
                    settings.ProjectBook.Flags.CoachMuted = muted != 0;
                    settings.ProjectBook.Flags.CoachMirror = mirror != 0;
                    settings.ProjectBook.Flags.CoachLastClipId = String.IsNullOrEmpty(clipId) ? null : clipId;
                    prefsChanged = true;
                }
                return true;
            }

            if (parts.Length < 3) return true;
            int sess;
            if (!TryParseInt(parts[2], 0, Int32.MaxValue, out sess) || sess != RestSession)
                return true; // 过期会话丢弃

            long rem = Math.Max(0L, remainingMs);
            SyncLiveCoach(rem, hostPaused, rem <= 0);

            switch (op)
            {
                case "ready":
                    response = BuildStateMessage("");
                    return true;
                case "start":
                    if (parts.Length != 4 || !IsValidClipId(parts[3])) return true;
                    string requestedId = parts[3];
                    var spec = FindClip(requestedId);
                    if (spec == null)
                    {
                        response = BuildStateMessage("未找到对应的示范片段。");
                        return true;
                    }
                    if (spec.ReviewStatus != CoachReviewStatus.Approved)
                    {
                        response = BuildStateMessage("该动作尚未通过专业审核，暂不开放播放。");
                        return true;
                    }
                    if (hostPaused)
                    {
                        response = BuildStateMessage("休息处于暂停状态，请先恢复休息。");
                        return true;
                    }
                    if (!spec.IsAllowed(false, rem))
                    {
                        response = BuildStateMessage("剩余休息时间不足以完整演示该片段，可以先安心休息。");
                        return true;
                    }
                    ActiveClipId = spec.ClipId;
                    Clock.SetClipDuration((long)spec.DurationSeconds * 1000L);
                    Clock.TryStartNow();
                    response = BuildStateMessage("");
                    return true;
                case "pause":
                    Clock.PauseClipNow();
                    response = BuildStateMessage("");
                    return true;
                case "resume":
                    Clock.ResumeClipNow();
                    response = BuildStateMessage("");
                    return true;
                case "done":
                    if (parts.Length != 4 || parts[3] != ActiveClipId) return true;
                    ActiveClipId = null;
                    Clock.StopClipNow();
                    return true;
                case "skip":
                    ActiveClipId = null;
                    Clock.StopClipNow();
                    response = BuildStateMessage("");
                    return true;
                case "stop":
                case "plain":
                    MarkCoachExitedToPlain();
                    switchSurface = BreakSurface.Plain;
                    return true;
                case "walk":
                    ActiveClipId = null;
                    ActiveSurface = BreakSurface.Walk;
                    switchSurface = BreakSurface.Walk;
                    return true;
                case "fail":
                    MarkCoachExitedToPlain();
                    failedFallback = true;
                    switchSurface = BreakSurface.Plain;
                    return true;
                default:
                    return true;
            }
        }
    }
}
