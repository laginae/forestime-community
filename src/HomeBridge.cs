// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Forestime
{
    public enum HomeHostActionKind
    {
        None = 0,
        OpenPresetEditor = 1,
        OpenJournalEditor = 2,
        OpenMilestoneAddDialog = 3,
        OpenMilestoneRenameDialog = 4,
        FocusDateOrTree = 5,
        PhotoPrivacyChanged = 6
    }

    public sealed class HomeHostAction
    {
        public HomeHostActionKind Kind;
        public string DateKey = "";
        public string ProjectKey = "";
        public int ProjectToken;
        public string MilestoneId = "";
        public string NoteId = "";
        public string JournalMode = ""; // "priority" | "plan" | ""
        public bool PhotoPrivacyMasked = true;
        public int RequestSeq;
    }

    // 桌面手账只读快照：默认合上，每次严格只暴露「今天最重要的事」或「未完成计划」中的一种。
    public sealed class StudyCardSnapshot
    {
        public bool ClosedByDefault = true;
        public string Mode = "empty"; // "priority" | "plan" | "empty"
        public string DateKey = "";
        public string Heading = "桌面手账";
        public string Text = "今天还没有写下重点或未完成计划。";
        public bool HasContent;
        public bool CanEdit = true;
        public string NoteId = "";

        public object ToPayloadObject()
        {
            return new
            {
                closedByDefault = true,
                mode = Mode ?? "empty",
                dateKey = DateKey ?? "",
                heading = Heading ?? "桌面手账",
                text = Text ?? "",
                hasContent = HasContent,
                canEdit = CanEdit,
                noteId = NoteId ?? ""
            };
        }
    }

    // 下轮预设与已暂停工作的只读摘要（T14：区分恢复原工作与开启新预设）。
    public sealed class ActivePresetSnapshot
    {
        public bool HasPreset;
        public bool HasPausedWork;
        public string PausedWorkSummary = "";
        public int PausedRemainingSec;
        public int PausedProjectToken;
        public string PausedProjectName = "";
        public int ProjectToken;
        public string ProjectName = "";
        public bool ExplicitNone;
        public string DurationText = "25 分钟";
        public int DurationSec = 1500;
        public string TaskName = "";
        public bool NeedsReplaceConfirm;

        public object ToPayloadObject()
        {
            return new
            {
                hasPreset = HasPreset,
                hasPausedWork = HasPausedWork,
                pausedWorkSummary = PausedWorkSummary ?? "",
                pausedRemainingSec = PausedRemainingSec,
                pausedProjectToken = PausedProjectToken,
                pausedProjectName = PausedProjectName ?? "",
                projectToken = ProjectToken,
                projectName = ProjectName ?? "",
                explicitNone = ExplicitNone,
                durationText = DurationText ?? "",
                durationSec = DurationSec,
                taskName = TaskName ?? "",
                needsReplaceConfirm = NeedsReplaceConfirm
            };
        }
    }

    public sealed class StudyContextSnapshot
    {
        public string AsOfDay = "";
        public StudyCardSnapshot StudyCard = new StudyCardSnapshot();
        public ActivePresetSnapshot ActivePreset = new ActivePresetSnapshot();
    }

    // 宿主侧木屋家园与科研书房桥接器：解析 <=240 字符短命令、校验白名单与修订号、处理示例模式隔离与拍照隐私遮罩。
    public sealed class HomeBridge
    {
        public const int SchemaVersion = 1;
        public const int MaxCommandLength = 240;
        public const int MaxStudyCardTextLength = 140;
        public const int MaxInlineTitleLength = 40;

        public int SessionId { get; private set; }
        public bool SampleMode { get; private set; }
        public bool PhotoPrivacyMasked { get; private set; }
        public HomeLayoutStore LayoutStore { get; private set; }
        public ProjectMilestoneStore MilestoneStore { get; private set; }
        public ProjectBook Book { get; private set; }
        public GroveBridge Grove { get; private set; }

        readonly GroveBridge sampleGrove;

        public HomeBridge(
            int sessionId,
            HomeLayoutStore layoutStore,
            ProjectMilestoneStore milestoneStore,
            ProjectBook book,
            GroveBridge grove,
            bool sampleMode = false)
        {
            if (layoutStore == null) throw new ArgumentNullException("layoutStore");
            if (milestoneStore == null) throw new ArgumentNullException("milestoneStore");
            SessionId = Math.Max(0, sessionId);
            LayoutStore = layoutStore;
            MilestoneStore = milestoneStore;
            Book = book ?? new ProjectBook();
            Grove = grove;
            SampleMode = sampleMode;
            PhotoPrivacyMasked = true;
            if (sampleMode)
                sampleGrove = GroveBridge.CreateSample(SessionId);
        }

        public static HomeBridge CreateSample(int sessionId, HomeLayoutStore layoutStore, ProjectMilestoneStore milestoneStore)
        {
            return new HomeBridge(sessionId, layoutStore, milestoneStore, new ProjectBook(), null, true);
        }

        public void UpdateGrove(ProjectBook book, GroveBridge grove)
        {
            Book = book ?? new ProjectBook();
            Grove = grove;
        }

        public void SetPhotoPrivacyMasked(bool masked)
        {
            PhotoPrivacyMasked = masked;
        }

        public StudyContextSnapshot CaptureStudyContext(
            SavedState settings,
            TimerEngine engine,
            DiaryBook diary,
            TaskNotebook notes,
            string asOfDay = null)
        {
            string day = LocalFiles.IsDay(asOfDay) ? asOfDay : LocalFiles.Day(DateTime.Today);
            if (SampleMode)
                return BuildSampleStudyContext(day);

            var ctx = new StudyContextSnapshot
            {
                AsOfDay = day,
                StudyCard = BuildStudyCard(settings, diary, notes, day),
                ActivePreset = BuildActivePreset(settings, engine)
            };
            return ctx;
        }

        static StudyContextSnapshot BuildSampleStudyContext(string day)
        {
            return new StudyContextSnapshot
            {
                AsOfDay = day,
                StudyCard = new StudyCardSnapshot
                {
                    ClosedByDefault = true,
                    Mode = "priority",
                    DateKey = day,
                    Heading = "今天最重要的事",
                    Text = "完成示例章节的框架梳理（示例数据）",
                    HasContent = true,
                    CanEdit = false,
                    NoteId = ""
                },
                ActivePreset = new ActivePresetSnapshot
                {
                    HasPreset = false,
                    HasPausedWork = false,
                    PausedWorkSummary = "",
                    PausedRemainingSec = 0,
                    PausedProjectToken = 0,
                    PausedProjectName = "",
                    ProjectToken = 0,
                    ProjectName = "",
                    ExplicitNone = false,
                    DurationText = "25 分钟",
                    DurationSec = 1500,
                    TaskName = "",
                    NeedsReplaceConfirm = false
                }
            };
        }

        static StudyCardSnapshot BuildStudyCard(SavedState settings, DiaryBook diary, TaskNotebook notes, string todayDay)
        {
            // 规则：桌面手账默认合上，且一次严格只显示「今天最重要的事」或「未完成计划」中的一种，绝不铺陈原始日志正文。
            if (diary != null)
            {
                DiaryEntry entry = diary.TextFor(todayDay);
                if (entry != null && !String.IsNullOrWhiteSpace(entry.Priority) &&
                    entry.PriorityStatus != 1 && entry.PriorityStatus != 4)
                {
                    return new StudyCardSnapshot
                    {
                        ClosedByDefault = true,
                        Mode = "priority",
                        DateKey = todayDay,
                        Heading = "今天最重要的事",
                        Text = TrimSnippet(entry.Priority, MaxStudyCardTextLength),
                        HasContent = true,
                        CanEdit = true,
                        NoteId = ""
                    };
                }
            }

            if (notes != null && notes.Enabled && !notes.HidePlan)
            {
                string planText = null;
                string noteId = "";
                if (notes.Active != null)
                {
                    string activeUnfinished = ExtractUnfinishedPlanLines(notes.Active);
                    if (!String.IsNullOrEmpty(activeUnfinished))
                    {
                        planText = activeUnfinished;
                        noteId = notes.Active.Id ?? "";
                    }
                }
                if (String.IsNullOrEmpty(planText) && settings != null && settings.NextWork != null &&
                    !String.IsNullOrWhiteSpace(settings.NextWork.Plan))
                {
                    planText = settings.NextWork.Plan;
                    noteId = settings.NextWork.PreviousRoundId ?? "";
                }
                if (String.IsNullOrEmpty(planText) && !String.IsNullOrWhiteSpace(notes.DraftPlan))
                {
                    planText = notes.DraftPlan;
                }
                if (String.IsNullOrEmpty(planText) && notes.Entries != null)
                {
                    for (int i = notes.Entries.Count - 1; i >= 0; i--)
                    {
                        var e = notes.Entries[i];
                        if (e == null || e.Mode == TimerMode.Alarm || e.Outcome == NoteOutcome.Cancelled || e.Achievement == WorkResult.Done)
                            continue;
                        string lines = ExtractUnfinishedPlanLines(e);
                        if (!String.IsNullOrEmpty(lines))
                        {
                            planText = lines;
                            noteId = e.Id ?? "";
                            break;
                        }
                    }
                }
                if (!String.IsNullOrEmpty(planText))
                {
                    return new StudyCardSnapshot
                    {
                        ClosedByDefault = true,
                        Mode = "plan",
                        DateKey = todayDay,
                        Heading = "未完成计划",
                        Text = TrimSnippet(planText, MaxStudyCardTextLength),
                        HasContent = true,
                        CanEdit = true,
                        NoteId = noteId
                    };
                }
            }

            return new StudyCardSnapshot
            {
                ClosedByDefault = true,
                Mode = "empty",
                DateKey = todayDay,
                Heading = "桌面手账",
                Text = "今天还没有写下重点或未完成计划。",
                HasContent = false,
                CanEdit = true,
                NoteId = ""
            };
        }

        static string ExtractUnfinishedPlanLines(TaskEntry entry)
        {
            if (entry == null || entry.Items == null) return "";
            var lines = new List<string>();
            for (int i = 0; i < entry.Items.Count; i++)
            {
                var item = entry.Items[i];
                if (item == null || !item.Included || item.Done) continue;
                string txt = (item.Text ?? "").Trim();
                if (txt.Length > 0) lines.Add(txt);
                if (lines.Count >= 3) break;
            }
            return String.Join(" · ", lines.ToArray());
        }

        ActivePresetSnapshot BuildActivePreset(SavedState settings, TimerEngine engine)
        {
            var snap = new ActivePresetSnapshot();
            var book = Book ?? (settings != null ? settings.ProjectBook : null) ?? new ProjectBook();
            bool hideProject = book.Flags != null && book.Flags.HideProjectEntry;

            if (engine != null && engine.HasInterruptedWork)
            {
                var ts = engine.Snapshot();
                var sw = ts != null ? ts.SuspendedWork : null;
                if (sw != null)
                {
                    snap.HasPausedWork = true;
                    double remMs = sw.Mode == (int)TimerMode.Stopwatch ? sw.ElapsedMs : sw.RemainingMs;
                    snap.PausedRemainingSec = (int)Math.Max(0, Math.Round(remMs / 1000.0, MidpointRounding.AwayFromZero));
                    string tName = String.IsNullOrWhiteSpace(sw.TaskName) ? "上一轮工作" : sw.TaskName;
                    snap.PausedWorkSummary = TrimSnippet(tName, 40) + " · " + engine.InterruptedTime;
                    if (!hideProject && !String.IsNullOrEmpty(sw.WorkSessionId))
                    {
                        string pid = book.ProjectIdForSession(sw.WorkSessionId);
                        if (!String.IsNullOrEmpty(pid))
                        {
                            var pItem = book.Find(pid);
                            snap.PausedProjectToken = Grove != null ? Grove.TokenForProject(pid) : 0;
                            snap.PausedProjectName = pItem != null ? pItem.Name : "";
                        }
                    }
                }
            }

            if (settings == null) return snap;

            NextWorkDraft next = settings.NextWork;
            double fallbackMs = settings.DraftDurationMs >= 1000 ? settings.DraftDurationMs : 1500000;
            double durationMs = fallbackMs;
            if (next != null && !String.IsNullOrWhiteSpace(next.Duration))
            {
                double parsedMs;
                if (TryParseDurationHms(next.Duration, out parsedMs))
                    durationMs = parsedMs;
            }
            snap.DurationSec = (int)Math.Max(1, Math.Round(durationMs / 1000.0, MidpointRounding.AwayFromZero));
            snap.DurationText = FormatDurationLabel(snap.DurationSec);

            ProjectChoice choice = next != null && next.ProjectChoice != null
                ? next.ProjectChoice
                : settings.DraftProjectChoice;

            bool hasExplicitDraft = next != null ||
                !String.IsNullOrWhiteSpace(settings.DraftTaskName) ||
                (choice != null && choice.IsExplicitUserSelection);
            snap.HasPreset = hasExplicitDraft;
            snap.NeedsReplaceConfirm = hasExplicitDraft;
            snap.TaskName = TrimSnippet(next != null ? (next.Name ?? "") : (settings.DraftTaskName ?? ""), 60);

            if (!hideProject && choice != null)
            {
                if (choice.Kind == ProjectChoiceKind.ExplicitNone)
                {
                    snap.ExplicitNone = true;
                    snap.ProjectToken = 0;
                    snap.ProjectName = "不归类项目";
                }
                else if (choice.Kind == ProjectChoiceKind.ExplicitProject && !String.IsNullOrEmpty(choice.ProjectId))
                {
                    var pItem = book.Find(choice.ProjectId);
                    snap.ProjectToken = Grove != null ? Grove.TokenForProject(choice.ProjectId) : 0;
                    snap.ProjectName = pItem != null ? pItem.Name : "";
                }
            }
            if (!hideProject && !snap.ExplicitNone && String.IsNullOrEmpty(snap.ProjectName))
            {
                string defId = book.ActiveDefaultProjectId(LocalFiles.Day(DateTime.Today));
                if (!String.IsNullOrEmpty(defId))
                {
                    var pItem = book.Find(defId);
                    if (pItem != null)
                    {
                        snap.ProjectToken = Grove != null ? Grove.TokenForProject(defId) : 0;
                        snap.ProjectName = pItem.Name;
                    }
                }
            }

            return snap;
        }

        public object BuildHomeStateMessage(
            StudyContextSnapshot studyContext,
            int seq = 0,
            int projectToken = 0,
            string grain = "auto",
            string drillMonth = "")
        {
            StudyContextSnapshot ctx = studyContext ?? (SampleMode
                ? BuildSampleStudyContext(LocalFiles.Day(DateTime.Today))
                : new StudyContextSnapshot { AsOfDay = LocalFiles.Day(DateTime.Today) });

            if (SampleMode)
            {
                var sampleLayout = new HomeLayout();
                sampleLayout.Normalize();
                var sampleMilestones = BuildSampleMilestones();
                return new
                {
                    kind = "home-state",
                    schema = SchemaVersion,
                    session = SessionId,
                    rev = 0,
                    seq = Math.Max(0, seq),
                    sampleMode = true,
                    readOnly = true,
                    readOnlyReason = "示例模式仅供预览，不写入真实存档。",
                    photoPrivacyDefault = true,
                    hideProjectEntry = false,
                    layout = sampleLayout.ToPayloadObject(),
                    catalog = HomeCatalog.BuildCatalogPayload(),
                    studyProjects = BuildSampleStudyProjects(),
                    milestones = sampleMilestones,
                    canUndoMilestone = false,
                    studyCard = BuildSampleStudyContext(ctx.AsOfDay).StudyCard.ToPayloadObject(),
                    activePreset = BuildSampleStudyContext(ctx.AsOfDay).ActivePreset.ToPayloadObject(),
                    sandtable = BuildSandtableMessage(seq, projectToken, grain, drillMonth)
                };
            }

            var layout = LayoutStore.CurrentLayout;
            var resolvedMilestones = ResolveMilestonesPayload();
            bool hideProj = Book != null && Book.Flags != null && Book.Flags.HideProjectEntry;
            return new
            {
                kind = "home-state",
                schema = SchemaVersion,
                session = SessionId,
                rev = layout.Revision,
                seq = Math.Max(0, seq),
                sampleMode = false,
                privateShelf = true,
                readOnly = LayoutStore.IsReadOnly,
                readOnlyReason = LayoutStore.ReadOnlyReason ?? "",
                photoPrivacyDefault = PhotoPrivacyMasked,
                hideProjectEntry = hideProj,
                layout = layout.ToPayloadObject(),
                catalog = HomeCatalog.BuildCatalogPayload(),
                studyProjects = hideProj ? new object[0] : BuildLiveStudyProjects(),
                milestones = resolvedMilestones,
                canUndoMilestone = MilestoneStore.CanUndo,
                studyCard = (ctx.StudyCard ?? new StudyCardSnapshot()).ToPayloadObject(),
                activePreset = (ctx.ActivePreset ?? new ActivePresetSnapshot()).ToPayloadObject(),
                sandtable = BuildSandtableMessage(seq, projectToken, grain, drillMonth)
            };
        }

        // 拍照脱敏视图：默认合起手账、隐藏项目名和里程碑文字，除非用户主动授权。
        public object BuildPhotoSafeStateMessage(int seq = 0)
        {
            var layout = SampleMode ? new HomeLayout() : LayoutStore.CurrentLayout;
            if (SampleMode) layout.Normalize();
            var emptyCard = new StudyCardSnapshot
            {
                ClosedByDefault = true,
                Mode = "empty",
                DateKey = "",
                Heading = "桌面手账",
                Text = "",
                HasContent = false,
                CanEdit = false,
                NoteId = ""
            };
            var emptyPreset = new ActivePresetSnapshot
            {
                HasPreset = false,
                HasPausedWork = false,
                DurationText = "",
                DurationSec = 0
            };
            return new
            {
                kind = "home-state",
                schema = SchemaVersion,
                session = SessionId,
                rev = layout.Revision,
                seq = Math.Max(0, seq),
                sampleMode = SampleMode,
                readOnly = true,
                readOnlyReason = "",
                photoPrivacyDefault = true,
                photoMasked = true,
                hideProjectEntry = true,
                layout = layout.ToPayloadObject(),
                catalog = HomeCatalog.BuildCatalogPayload(),
                studyProjects = new object[0],
                milestones = new object[0],
                canUndoMilestone = false,
                studyCard = emptyCard.ToPayloadObject(),
                activePreset = emptyPreset.ToPayloadObject(),
                sandtable = BuildEmptySandtablePayload(seq, "")
            };
        }

        public object BuildRevokeMessage(string reason)
        {
            string norm = reason == "clear" || reason == "privacy" || reason == "photo" || reason == "reset"
                ? reason
                : "privacy";
            return new
            {
                kind = "home-revoke",
                schema = SchemaVersion,
                session = SessionId,
                reason = norm,
                clearMilestones = true,
                clearStudyCard = true,
                clearSandtable = true
            };
        }

        public object BuildSandtableMessage(int seq, int projectToken = 0, string requestedGrain = "auto", string drillMonth = "")
        {
            GroveBridge activeGrove = SampleMode ? sampleGrove : Grove;
            if (activeGrove == null || activeGrove.Projection == null)
                return BuildEmptySandtablePayload(seq, LocalFiles.Day(DateTime.Today));

            ProjectBook activeBook = SampleMode ? null : Book;
            string projectKey = null;
            string projectNameOverride = null;
            int resolvedToken = 0;

            bool hideProj = !SampleMode && Book != null && Book.Flags != null && Book.Flags.HideProjectEntry;
            if (hideProj)
            {
                projectToken = 0;
            }
            if (projectToken < 0)
            {
                projectKey = ProjectProjection.UnknownKey;
                resolvedToken = -1;
            }
            else if (projectToken > 0)
            {
                string pid = activeGrove.ProjectIdForToken(projectToken);
                if (pid != null)
                {
                    projectKey = pid;
                    resolvedToken = projectToken;
                    if (SampleMode)
                        projectNameOverride = projectToken == 1 ? "示例项目A" : projectToken == 2 ? "示例项目B" : "示例项目";
                }
            }

            var sand = ProjectProjection.BuildSandtableProjection(
                activeGrove.Projection,
                activeBook,
                projectKey,
                activeGrove.AsOfDay,
                requestedGrain,
                drillMonth);

            string displayProjectName = projectNameOverride ?? sand.ProjectName;
            if (SampleMode && projectKey != null && projectNameOverride == null)
                displayProjectName = projectKey == ProjectProjection.UnknownKey ? "历史信息不足" : "示例项目";

            var bucketObjs = new object[sand.Buckets.Count];
            for (int i = 0; i < sand.Buckets.Count; i++)
            {
                var b = sand.Buckets[i];
                var treeObjs = new object[b.Trees.Count];
                for (int t = 0; t < b.Trees.Count; t++)
                {
                    var tr = b.Trees[t];
                    var tokList = new int[tr.ProjectKeys.Count];
                    for (int p = 0; p < tr.ProjectKeys.Count; p++)
                        tokList[p] = MapProjectionKeyToToken(activeGrove, tr.ProjectKeys[p]);
                    treeObjs[t] = new
                    {
                        treeIndex = tr.TreeIndex,
                        day = tr.Day,
                        species = tr.Species,
                        category = tr.Category,
                        coCultivated = tr.CoCultivated,
                        incomplete = tr.Incomplete,
                        projectTokens = tokList,
                        primaryToken = MapProjectionKeyToToken(activeGrove, tr.PrimaryProjectKey)
                    };
                }
                var dayObjs = new object[b.Days.Count];
                for (int d = 0; d < b.Days.Count; d++)
                {
                    var dy = b.Days[d];
                    dayObjs[d] = new
                    {
                        day = dy.Day,
                        treeCount = dy.TreeCount,
                        workSeconds = dy.WorkSeconds,
                        zeroTreeDay = dy.ZeroTreeDay,
                        firstTreeIndex = dy.FirstTreeIndex
                    };
                }
                bucketObjs[i] = new
                {
                    key = b.Key,
                    label = b.Label,
                    fromDay = b.FromDay,
                    toDay = b.ToDay,
                    grain = b.Grain,
                    treeCount = b.TreeCount,
                    participatedTrees = b.ParticipatedTrees,
                    coCultivatedTrees = b.CoCultivatedTrees,
                    workSeconds = b.WorkSeconds,
                    hasZeroTreeWorkDay = b.HasZeroTreeWorkDay,
                    participatedLabel = b.ParticipatedLabel,
                    trees = treeObjs,
                    days = dayObjs
                };
            }

            var zeroObjs = new object[sand.ZeroTreeDays.Count];
            for (int i = 0; i < sand.ZeroTreeDays.Count; i++)
            {
                var z = sand.ZeroTreeDays[i];
                zeroObjs[i] = new
                {
                    day = z.Day,
                    workSeconds = z.WorkSeconds,
                    workMinutes = z.WorkMinutes,
                    label = z.Label
                };
            }

            return new
            {
                kind = "sandtable",
                schema = SchemaVersion,
                session = SessionId,
                seq = Math.Max(0, seq),
                sampleMode = SampleMode,
                asOfDay = sand.AsOfDay,
                projectToken = resolvedToken,
                projectName = displayProjectName,
                grain = sand.Grain,
                totalWeeks = sand.TotalWeeks,
                drillMonth = sand.DrillMonth,
                totalTrees = sand.TotalTrees,
                participatedTrees = sand.ParticipatedTrees,
                coCultivatedTrees = sand.CoCultivatedTrees,
                totalWorkSeconds = sand.TotalWorkSeconds,
                carrySeconds = sand.CarrySeconds,
                currentWeekParticipated = sand.CurrentWeekParticipated,
                currentWeekLabel = sand.CurrentWeekLabel,
                buckets = bucketObjs,
                zeroTreeDays = zeroObjs,
                hasAnonymousOrLegacy = sand.HasAnonymousOrLegacy,
                baselineMismatch = sand.BaselineMismatch
            };
        }

        object BuildEmptySandtablePayload(int seq, string asOfDay)
        {
            return new
            {
                kind = "sandtable",
                schema = SchemaVersion,
                session = SessionId,
                seq = Math.Max(0, seq),
                sampleMode = SampleMode,
                asOfDay = asOfDay ?? "",
                projectToken = 0,
                projectName = "全部项目",
                grain = "week",
                totalWeeks = 0,
                drillMonth = "",
                totalTrees = 0,
                participatedTrees = 0,
                coCultivatedTrees = 0,
                totalWorkSeconds = 0,
                carrySeconds = 0,
                currentWeekParticipated = 0,
                currentWeekLabel = "本周参与 0 棵",
                buckets = new object[0],
                zeroTreeDays = new object[0],
                hasAnonymousOrLegacy = false,
                baselineMismatch = false
            };
        }

        public bool TryHandleCommand(
            string message,
            StudyContextSnapshot studyContext,
            out object response,
            out HomeHostAction action)
        {
            response = null;
            action = null;
            if (String.IsNullOrEmpty(message) || message.Length > MaxCommandLength) return false;
            if (!message.StartsWith("home|", StringComparison.Ordinal) &&
                !message.StartsWith("study|", StringComparison.Ordinal))
                return false;

            string[] parts = message.Split('|');
            if (parts[0] == "home")
                return HandleHomeCommand(parts, studyContext, out response);
            return HandleStudyCommand(parts, studyContext, out response, out action);
        }

        bool HandleHomeCommand(string[] parts, StudyContextSnapshot studyContext, out object response)
        {
            response = null;
            // home|<session>|<rev>|<seq>|<op>[|...]
            if (parts.Length < 5) return true;
            int sess, rev, seq;
            if (!TryParseNonNegInt(parts[1], Int32.MaxValue, out sess) ||
                !TryParseNonNegInt(parts[2], Int32.MaxValue, out rev) ||
                !TryParseNonNegInt(parts[3], Int32.MaxValue, out seq))
                return true;

            if (sess != SessionId) return true; // 过期会话丢弃

            string op = parts[4];
            if (op == "sync")
            {
                if (parts.Length != 5) return true;
                response = BuildHomeStateMessage(studyContext, seq);
                return true;
            }

            if (SampleMode)
            {
                var sampleLayout = new HomeLayout();
                sampleLayout.Normalize();
                response = BuildHomeAck(op, rev, seq, false, false, true, "sample-mode", "示例模式仅用于预览，不保存布置改动。", sampleLayout);
                return true;
            }

            if (op == "keepsake" && parts.Length == 6)
            {
                HomeLayoutMutationResult saved;
                LayoutStore.SetKeepsake(sess, rev, seq, parts[5] == "none" ? "" : parts[5], out saved);
                response = BuildHomeAckFromResult(seq, saved);
                return true;
            }
            if (op == "apply")
            {
                if (parts.Length < 6 || parts.Length > 8)
                {
                    response = BuildHomeAck(op, LayoutStore.CurrentLayout.Revision, seq, false, false, LayoutStore.IsReadOnly, "invalid-cmd", "布置命令格式无效。", LayoutStore.CurrentLayout);
                    return true;
                }
                string themeKey = parts[5];
                Dictionary<string, string> slotUpdates = null;
                if (parts.Length >= 7 && parts[6].Length > 0)
                {
                    if (!TryParseSlotPairs(parts[6], out slotUpdates))
                    {
                        response = BuildHomeAck(op, LayoutStore.CurrentLayout.Revision, seq, false, false, LayoutStore.IsReadOnly, "invalid-cmd", "槽位参数格式无效。", LayoutStore.CurrentLayout);
                        return true;
                    }
                }
                HomeLayoutMutationResult res;
                if (parts.Length == 8)
                {
                    var values = parts[7].Split(',');
                    int a, b, preset;
                    if (values.Length != 3 ||
                        !Int32.TryParse(values[0], NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out a) ||
                        !Int32.TryParse(values[1], NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out b) ||
                        !TryParseNonNegInt(values[2], 3, out preset))
                    {
                        response = BuildHomeAck(op, LayoutStore.CurrentLayout.Revision, seq, false, false, LayoutStore.IsReadOnly,
                            "invalid-preset", "预设编号或角度无效。", LayoutStore.CurrentLayout);
                        return true;
                    }
                    LayoutStore.ApplyLayout(sess, rev, seq, themeKey, slotUpdates, a, b, preset, out res);
                }
                else LayoutStore.ApplyLayout(sess, rev, seq, themeKey, slotUpdates, out res);
                response = BuildHomeAckFromResult(seq, res);
                return true;
            }

            if (op == "slot")
            {
                if (parts.Length != 7)
                {
                    response = BuildHomeAck(op, LayoutStore.CurrentLayout.Revision, seq, false, false, LayoutStore.IsReadOnly, "invalid-cmd", "单槽位命令格式无效。", LayoutStore.CurrentLayout);
                    return true;
                }
                HomeLayoutMutationResult res;
                LayoutStore.ApplySingleSlot(sess, rev, seq, parts[5], parts[6], out res);
                response = BuildHomeAckFromResult(seq, res);
                return true;
            }

            if (op == "reset")
            {
                if (parts.Length != 5 && parts.Length != 6)
                {
                    response = BuildHomeAck(op, LayoutStore.CurrentLayout.Revision, seq, false, false, LayoutStore.IsReadOnly, "invalid-cmd", "重置命令格式无效。", LayoutStore.CurrentLayout);
                    return true;
                }
                string themeKey = parts.Length == 6 ? parts[5] : HomeCatalog.DefaultThemeKey;
                HomeLayoutMutationResult res;
                LayoutStore.ResetToRecommended(sess, rev, seq, themeKey, out res);
                response = BuildHomeAckFromResult(seq, res);
                return true;
            }

            response = BuildHomeAck(op, LayoutStore.CurrentLayout.Revision, seq, false, false, LayoutStore.IsReadOnly, "invalid-cmd", "未知的布置操作。", LayoutStore.CurrentLayout);
            return true;
        }

        bool HandleStudyCommand(string[] parts, StudyContextSnapshot studyContext, out object response, out HomeHostAction action)
        {
            response = null;
            action = null;
            // study|<session>|<seq>|<op>[|...]
            if (parts.Length < 4) return true;
            int sess, seq;
            if (!TryParseNonNegInt(parts[1], Int32.MaxValue, out sess) ||
                !TryParseNonNegInt(parts[2], Int32.MaxValue, out seq))
                return true;

            if (sess != SessionId) return true;

            string op = parts[3];
            if (op == "sync")
            {
                if (parts.Length != 4 && parts.Length != 5) return true;
                int token = 0;
                if (parts.Length == 5 && !TryParseToken(parts[4], out token)) return true;
                response = BuildHomeStateMessage(studyContext, seq, token);
                return true;
            }

            if (op == "sandtable")
            {
                if (parts.Length < 5 || parts.Length > 7) return true;
                int token;
                if (!TryParseToken(parts[4], out token)) return true;
                string grain = parts.Length >= 6 ? parts[5] : "auto";
                if (grain != "auto" && grain != "week" && grain != "month") grain = "auto";
                string period = parts.Length == 7 ? parts[6] : "";
                response = BuildSandtableMessage(seq, token, grain, period);
                return true;
            }

            if (op == "photo-privacy")
            {
                if (parts.Length != 5 || (parts[4] != "0" && parts[4] != "1")) return true;
                PhotoPrivacyMasked = parts[4] == "1";
                action = new HomeHostAction
                {
                    Kind = HomeHostActionKind.PhotoPrivacyChanged,
                    PhotoPrivacyMasked = PhotoPrivacyMasked,
                    RequestSeq = seq
                };
                response = BuildStudyAck(op, seq, true, "", PhotoPrivacyMasked ? "拍照已启用隐私遮罩。" : "本次留影已允许显示项目名。", studyContext, "", 0);
                return true;
            }

            if (op == "open-preset")
            {
                if (parts.Length != 4) return true;
                if (SampleMode)
                {
                    response = BuildStudyAck(op, seq, false, "sample-mode", "示例模式无法修改真实下一轮预设。", studyContext, "", 0);
                    return true;
                }
                action = new HomeHostAction { Kind = HomeHostActionKind.OpenPresetEditor, RequestSeq = seq };
                response = BuildStudyAck(op, seq, true, "", "正在打开下一轮预设编辑器。", studyContext, "", 0);
                return true;
            }

            if (op == "open-journal")
            {
                if (parts.Length != 4 && parts.Length != 5) return true;
                if (SampleMode)
                {
                    response = BuildStudyAck(op, seq, false, "sample-mode", "示例模式无法编辑真实手账记录。", studyContext, "", 0);
                    return true;
                }
                string dateKey = parts.Length == 5 && LocalFiles.IsDay(parts[4])
                    ? parts[4]
                    : (studyContext != null && studyContext.StudyCard != null && LocalFiles.IsDay(studyContext.StudyCard.DateKey)
                        ? studyContext.StudyCard.DateKey
                        : LocalFiles.Day(DateTime.Today));
                string jMode = studyContext != null && studyContext.StudyCard != null ? studyContext.StudyCard.Mode : "";
                string noteId = studyContext != null && studyContext.StudyCard != null ? studyContext.StudyCard.NoteId : "";
                action = new HomeHostAction
                {
                    Kind = HomeHostActionKind.OpenJournalEditor,
                    DateKey = dateKey,
                    JournalMode = jMode,
                    NoteId = noteId,
                    RequestSeq = seq
                };
                response = BuildStudyAck(op, seq, true, "", "正在打开原生编辑器。", studyContext, "", 0);
                return true;
            }

            if (op == "milestone-jump")
            {
                if (parts.Length != 5) return true;
                string mId = parts[4];
                if (SampleMode)
                {
                    string sDay = mId == "sample-m1" ? "2026-11-06" : mId == "sample-m2" ? "2026-11-09" : "";
                    if (sDay.Length == 0)
                    {
                        response = BuildStudyAck(op, seq, false, "not-found", "未找到该示例节点。", studyContext, "", 0);
                        return true;
                    }
                    action = new HomeHostAction { Kind = HomeHostActionKind.FocusDateOrTree, DateKey = sDay, ProjectToken = 1, MilestoneId = mId, RequestSeq = seq };
                    response = BuildStudyAck(op, seq, true, "", "", studyContext, sDay, 1);
                    return true;
                }
                var m = MilestoneStore.Find(mId);
                if (m == null)
                {
                    response = BuildStudyAck(op, seq, false, "not-found", "未找到指定的进度节点。", studyContext, "", 0);
                    return true;
                }
                var res = ProjectMilestoneStore.ResolveOne(m, Book, ProjectTokenResolver);
                action = new HomeHostAction
                {
                    Kind = HomeHostActionKind.FocusDateOrTree,
                    DateKey = res.DateKey,
                    ProjectKey = res.ProjectKey,
                    ProjectToken = res.ProjectToken,
                    MilestoneId = res.Id,
                    RequestSeq = seq
                };
                response = BuildStudyAck(op, seq, true, "", "", studyContext, res.DateKey, res.ProjectToken);
                return true;
            }

            if (SampleMode)
            {
                response = BuildStudyAck(op, seq, false, "sample-mode", "示例模式不写入真实进度节点。", studyContext, "", 0);
                return true;
            }

            if (op == "milestone-add")
            {
                // study|<session>|<seq>|milestone-add|<projectToken>|<dateKey>[|<shortTitle>]
                if (parts.Length != 6 && parts.Length != 7)
                {
                    response = BuildStudyAck(op, seq, false, "invalid-cmd", "进度节点命令格式无效。", studyContext, "", 0);
                    return true;
                }
                int token;
                if (!TryParseToken(parts[4], out token) || token < 0)
                {
                    response = BuildStudyAck(op, seq, false, "invalid-project", "无效的项目标识。", studyContext, "", 0);
                    return true;
                }
                string dateKey = parts[5];
                if (!LocalFiles.IsDay(dateKey))
                {
                    response = BuildStudyAck(op, seq, false, "invalid-date", "日期格式须为 YYYY-MM-DD。", studyContext, "", 0);
                    return true;
                }
                string projectKey = "";
                if (token > 0)
                {
                    projectKey = Grove != null ? Grove.ProjectIdForToken(token) : null;
                    if (String.IsNullOrEmpty(projectKey) || Book.Find(projectKey) == null)
                    {
                        response = BuildStudyAck(op, seq, false, "invalid-project", "所选项目不存在或令牌已过期。", studyContext, "", 0);
                        return true;
                    }
                }
                if (parts.Length == 6)
                {
                    action = new HomeHostAction
                    {
                        Kind = HomeHostActionKind.OpenMilestoneAddDialog,
                        ProjectKey = projectKey,
                        ProjectToken = token,
                        DateKey = dateKey,
                        RequestSeq = seq
                    };
                    response = BuildStudyAck(op, seq, true, "", "请在原生对话框中输入节点标题。", studyContext, "", 0);
                    return true;
                }
                string inlineTitle = parts[6];
                if (inlineTitle.Length > MaxInlineTitleLength)
                {
                    response = BuildStudyAck(op, seq, false, "title-too-long", "较长标题请在原生输入框中编辑。", studyContext, "", 0);
                    return true;
                }
                ProjectMilestone added;
                string err;
                if (!MilestoneStore.Add(projectKey, dateKey, inlineTitle, Book, out added, out err))
                {
                    response = BuildStudyAck(op, seq, false, LayoutStore.IsReadOnly ? "readonly-schema" : "write-failed", err, studyContext, "", 0);
                    return true;
                }
                response = BuildStudyAck(op, seq, true, "", "已插入进度木签。", studyContext, added.DateKey, token);
                return true;
            }

            if (op == "milestone-rename")
            {
                // study|<session>|<seq>|milestone-rename|<milestoneId>[|<shortTitle>]
                if (parts.Length != 5 && parts.Length != 6)
                {
                    response = BuildStudyAck(op, seq, false, "invalid-cmd", "改名命令格式无效。", studyContext, "", 0);
                    return true;
                }
                string mId = parts[4];
                if (!ProjectMilestone.IsValidMilestoneId(mId) || MilestoneStore.Find(mId) == null)
                {
                    response = BuildStudyAck(op, seq, false, "not-found", "未找到指定的进度节点。", studyContext, "", 0);
                    return true;
                }
                if (parts.Length == 5)
                {
                    action = new HomeHostAction
                    {
                        Kind = HomeHostActionKind.OpenMilestoneRenameDialog,
                        MilestoneId = mId,
                        RequestSeq = seq
                    };
                    response = BuildStudyAck(op, seq, true, "", "请在原生对话框中修改节点标题。", studyContext, "", 0);
                    return true;
                }
                if (parts[5].Length > MaxInlineTitleLength)
                {
                    response = BuildStudyAck(op, seq, false, "title-too-long", "较长标题请在原生输入框中编辑。", studyContext, "", 0);
                    return true;
                }
                ProjectMilestone updated;
                string err;
                if (!MilestoneStore.Rename(mId, parts[5], out updated, out err))
                {
                    response = BuildStudyAck(op, seq, false, LayoutStore.IsReadOnly ? "readonly-schema" : "write-failed", err, studyContext, "", 0);
                    return true;
                }
                response = BuildStudyAck(op, seq, true, "", "已更新进度节点标题。", studyContext, "", 0);
                return true;
            }

            if (op == "milestone-delete")
            {
                if (parts.Length != 5)
                {
                    response = BuildStudyAck(op, seq, false, "invalid-cmd", "删除命令格式无效。", studyContext, "", 0);
                    return true;
                }
                ProjectMilestone removed;
                string err;
                if (!MilestoneStore.Delete(parts[4], out removed, out err))
                {
                    response = BuildStudyAck(op, seq, false, LayoutStore.IsReadOnly ? "readonly-schema" : "write-failed", err, studyContext, "", 0);
                    return true;
                }
                response = BuildStudyAck(op, seq, true, "", "已移除进度节点，可一步撤销。", studyContext, "", 0);
                return true;
            }

            if (op == "milestone-undo")
            {
                if (parts.Length != 4)
                {
                    response = BuildStudyAck(op, seq, false, "invalid-cmd", "撤销命令格式无效。", studyContext, "", 0);
                    return true;
                }
                string undoneOp, err;
                if (!MilestoneStore.UndoLast(out undoneOp, out err))
                {
                    response = BuildStudyAck(op, seq, false, LayoutStore.IsReadOnly ? "readonly-schema" : "no-undo", err, studyContext, "", 0);
                    return true;
                }
                response = BuildStudyAck(op, seq, true, "", "已撤销上一步进度节点更改。", studyContext, "", 0);
                return true;
            }

            response = BuildStudyAck(op, seq, false, "invalid-cmd", "未知的书房操作。", studyContext, "", 0);
            return true;
        }

        public object CommitNativeMilestoneAdd(int seq, string projectKey, string dateKey, string title, StudyContextSnapshot studyContext)
        {
            ProjectMilestone added;
            string err;
            if (!MilestoneStore.Add(projectKey, dateKey, title, Book, out added, out err))
                return BuildStudyAck("milestone-add", seq, false, LayoutStore.IsReadOnly ? "readonly-schema" : "write-failed", err, studyContext, "", 0);
            int tok = ProjectTokenResolver(added.ProjectKey);
            return BuildStudyAck("milestone-add", seq, true, "", "已插入进度木签。", studyContext, added.DateKey, tok);
        }

        public object CommitNativeMilestoneRename(int seq, string milestoneId, string newTitle, StudyContextSnapshot studyContext)
        {
            ProjectMilestone updated;
            string err;
            if (!MilestoneStore.Rename(milestoneId, newTitle, out updated, out err))
                return BuildStudyAck("milestone-rename", seq, false, LayoutStore.IsReadOnly ? "readonly-schema" : "write-failed", err, studyContext, "", 0);
            return BuildStudyAck("milestone-rename", seq, true, "", "已更新进度节点标题。", studyContext, "", 0);
        }

        object BuildHomeAckFromResult(int seq, HomeLayoutMutationResult res)
        {
            return BuildHomeAck(res.Op, res.Revision, seq, res.Ok, res.Duplicate, res.ReadOnly, res.Code, res.Message, res.Layout);
        }

        object BuildHomeAck(string op, int rev, int seq, bool ok, bool duplicate, bool readOnly, string code, string message, HomeLayout layout)
        {
            return new
            {
                kind = "home-ack",
                schema = SchemaVersion,
                session = SessionId,
                rev = rev,
                seq = Math.Max(0, seq),
                op = op ?? "",
                ok = ok,
                code = code ?? "",
                message = message ?? "",
                duplicate = duplicate,
                readOnly = readOnly,
                layout = (layout ?? LayoutStore.CurrentLayout).ToPayloadObject()
            };
        }

        object BuildStudyAck(string op, int seq, bool ok, string code, string message, StudyContextSnapshot studyContext, string jumpDateKey, int jumpProjectToken)
        {
            StudyContextSnapshot ctx = studyContext ?? (SampleMode
                ? BuildSampleStudyContext(LocalFiles.Day(DateTime.Today))
                : new StudyContextSnapshot { AsOfDay = LocalFiles.Day(DateTime.Today) });
            return new
            {
                kind = "study-ack",
                schema = SchemaVersion,
                session = SessionId,
                rev = SampleMode ? 0 : LayoutStore.CurrentLayout.Revision,
                seq = Math.Max(0, seq),
                op = op ?? "",
                ok = ok,
                code = code ?? "",
                message = message ?? "",
                milestones = SampleMode ? BuildSampleMilestones() : ResolveMilestonesPayload(),
                canUndoMilestone = !SampleMode && MilestoneStore.CanUndo,
                studyCard = (ctx.StudyCard ?? new StudyCardSnapshot()).ToPayloadObject(),
                activePreset = (ctx.ActivePreset ?? new ActivePresetSnapshot()).ToPayloadObject(),
                jumpDateKey = jumpDateKey ?? "",
                jumpProjectToken = jumpProjectToken
            };
        }

        object[] ResolveMilestonesPayload()
        {
            bool hideProj = !SampleMode && Book != null && Book.Flags != null && Book.Flags.HideProjectEntry;
            var resolved = MilestoneStore.ResolveAll(Book, ProjectTokenResolver);
            var arr = new object[resolved.Count];
            for (int i = 0; i < resolved.Count; i++)
            {
                if (hideProj)
                {
                    var r = resolved[i];
                    arr[i] = new
                    {
                        id = r.Id,
                        projectToken = 0,
                        projectName = "",
                        projectState = "hidden",
                        dateKey = r.DateKey,
                        title = r.Title,
                        createdUtcTicks = r.CreatedUtcTicks
                    };
                }
                else
                {
                    arr[i] = resolved[i].ToPayloadObject();
                }
            }
            return arr;
        }

        object[] BuildLiveStudyProjects()
        {
            if (Book == null || Book.Projects == null || Book.Projects.Count == 0) return new object[0];
            var sorted = Book.AllProjects()
                .Where(p => p != null && !String.IsNullOrEmpty(p.Id))
                .OrderBy(p => p.CreatedUtcTicks)
                .ThenBy(p => p.Id, StringComparer.Ordinal)
                .ToList();
            var list = new List<object>(sorted.Count);
            for (int i = 0; i < sorted.Count; i++)
            {
                var p = sorted[i];
                int tok = Grove != null ? Grove.TokenForProject(p.Id) : (i + 1);
                if (tok <= 0) continue;
                list.Add(new
                {
                    token = tok,
                    name = p.Name,
                    color = p.ColorIndex,
                    symbol = p.SymbolIndex,
                    archived = p.Archived
                });
            }
            return list.ToArray();
        }

        static object[] BuildSampleStudyProjects()
        {
            return new object[]
            {
                new { token = 1, name = "示例项目A", color = 0, symbol = 0, archived = false },
                new { token = 2, name = "示例项目B", color = 1, symbol = 1, archived = false }
            };
        }

        static object[] BuildSampleMilestones()
        {
            return new object[]
            {
                new
                {
                    id = "sample-m1",
                    projectToken = 1,
                    projectName = "示例项目A",
                    projectState = "active",
                    dateKey = "2026-11-06",
                    title = "示例初稿",
                    createdUtcTicks = 1L
                },
                new
                {
                    id = "sample-m2",
                    projectToken = 1,
                    projectName = "示例项目A",
                    projectState = "active",
                    dateKey = "2026-11-09",
                    title = "示例修订",
                    createdUtcTicks = 2L
                }
            };
        }

        int ProjectTokenResolver(string projectKey)
        {
            if (String.IsNullOrEmpty(projectKey)) return 0;
            if (Grove == null) return 0;
            return Grove.TokenForProject(projectKey);
        }

        static int MapProjectionKeyToToken(GroveBridge grove, string projectionKey)
        {
            if (String.IsNullOrEmpty(projectionKey)) return 0;
            if (String.Equals(projectionKey, ProjectProjection.UnknownKey, StringComparison.Ordinal)) return -1;
            return grove == null ? -1 : grove.TokenForProject(projectionKey);
        }

        static bool TryParseSlotPairs(string raw, out Dictionary<string, string> updates)
        {
            updates = new Dictionary<string, string>(StringComparer.Ordinal);
            if (String.IsNullOrEmpty(raw)) return true;
            string[] items = raw.Split(',');
            if (items.Length > HomeCatalog.SlotKeys.Length) return false;
            for (int i = 0; i < items.Length; i++)
            {
                string pair = items[i];
                int eq = pair.IndexOf('=');
                if (eq <= 0 || eq == pair.Length - 1) return false;
                string sk = pair.Substring(0, eq);
                string iv = pair.Substring(eq + 1);
                if (updates.ContainsKey(sk)) return false;
                updates[sk] = iv;
            }
            return updates.Count > 0;
        }

        static bool TryParseNonNegInt(string raw, int max, out int value)
        {
            value = 0;
            if (String.IsNullOrEmpty(raw) || raw.Length > 10) return false;
            for (int i = 0; i < raw.Length; i++)
                if (raw[i] < '0' || raw[i] > '9') return false;
            return Int32.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out value) && value >= 0 && value <= max;
        }

        static bool TryParseToken(string raw, out int token)
        {
            token = 0;
            if (raw == "-1") { token = -1; return true; }
            return TryParseNonNegInt(raw, 100000, out token);
        }

        static bool TryParseDurationHms(string raw, out double ms)
        {
            ms = 0;
            if (String.IsNullOrWhiteSpace(raw)) return false;
            string[] parts = raw.Trim().Split(':');
            int h, m, s;
            if (parts.Length != 3 ||
                !Int32.TryParse(parts[0], NumberStyles.None, CultureInfo.InvariantCulture, out h) ||
                !Int32.TryParse(parts[1], NumberStyles.None, CultureInfo.InvariantCulture, out m) ||
                !Int32.TryParse(parts[2], NumberStyles.None, CultureInfo.InvariantCulture, out s) ||
                h < 0 || h > 99 || m < 0 || m > 59 || s < 0 || s > 59)
                return false;
            ms = (h * 3600 + m * 60 + s) * 1000.0;
            return ms >= 1000 && ms <= TimerEngine.MaximumDurationMs;
        }

        static string FormatDurationLabel(int totalSeconds)
        {
            if (totalSeconds <= 0) return "0 分钟";
            int h = totalSeconds / 3600;
            int m = (totalSeconds % 3600) / 60;
            int s = totalSeconds % 60;
            if (h > 0) return h + " 小时 " + m + " 分钟";
            if (m > 0 && s == 0) return m + " 分钟";
            if (m > 0) return m + " 分 " + s + " 秒";
            return s + " 秒";
        }

        static string TrimSnippet(string raw, int maxLen)
        {
            if (String.IsNullOrWhiteSpace(raw)) return "";
            string collapsed = raw.Replace("\r\n", " ").Replace("\n", " ").Replace("\r", " ").Trim();
            if (collapsed.Length <= maxLen) return collapsed;
            int cut = maxLen - 1;
            if (cut > 0 && Char.IsHighSurrogate(collapsed[cut - 1])) cut--;
            return collapsed.Substring(0, cut) + "…";
        }
    }
}
