// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Runtime.Serialization;
using System.Text;

namespace Forestime
{
    public enum ProjectChoiceKind
    {
        Auto = 0,
        ExplicitProject = 1,
        ExplicitNone = 2
    }

    public enum ProjectChoiceOrigin
    {
        System = 0,
        User = 1
    }

    [DataContract]
    public sealed class ProjectItem
    {
        public const int MaxNameLength = 60;
        public const int PaletteCount = 8;
        public const int SymbolCount = 8;

        [DataMember] public string Id;
        [DataMember] public string Name;
        [DataMember] public int ColorIndex;
        [DataMember] public int SymbolIndex;
        [DataMember] public long CreatedUtcTicks;
        [DataMember(EmitDefaultValue = false)] public bool Archived;

        public ProjectItem Copy()
        {
            return (ProjectItem)MemberwiseClone();
        }
    }

    [DataContract]
    public sealed class ProjectChoice
    {
        [DataMember(EmitDefaultValue = false)] public ProjectChoiceKind Kind;
        [DataMember(EmitDefaultValue = false)] public ProjectChoiceOrigin Origin;
        [DataMember(EmitDefaultValue = false)] public string ProjectId;

        public bool IsExplicitUserSelection
        {
            get { return Origin == ProjectChoiceOrigin.User && Kind != ProjectChoiceKind.Auto; }
        }

        public ProjectChoice Copy()
        {
            return new ProjectChoice
            {
                Kind = Kind,
                Origin = Origin,
                ProjectId = ProjectId
            };
        }

        public bool EqualsChoice(ProjectChoice other)
        {
            if (ReferenceEquals(this, other)) return true;
            if (other == null) return false;
            return Kind == other.Kind && Origin == other.Origin &&
                String.Equals(ProjectId ?? "", other.ProjectId ?? "", StringComparison.Ordinal);
        }

        public static ProjectChoice Auto()
        {
            return new ProjectChoice { Kind = ProjectChoiceKind.Auto, Origin = ProjectChoiceOrigin.System, ProjectId = null };
        }

        public static ProjectChoice ForProject(string projectId, bool userConfirmed)
        {
            if (String.IsNullOrEmpty(projectId))
                return ExplicitNone(userConfirmed);
            return new ProjectChoice
            {
                Kind = ProjectChoiceKind.ExplicitProject,
                Origin = userConfirmed ? ProjectChoiceOrigin.User : ProjectChoiceOrigin.System,
                ProjectId = projectId
            };
        }

        public static ProjectChoice ExplicitNone(bool userConfirmed)
        {
            return new ProjectChoice
            {
                Kind = ProjectChoiceKind.ExplicitNone,
                Origin = userConfirmed ? ProjectChoiceOrigin.User : ProjectChoiceOrigin.System,
                ProjectId = null
            };
        }
    }

    [DataContract]
    public sealed class DefaultProjectRule
    {
        [DataMember(EmitDefaultValue = false)] public bool Enabled;
        [DataMember(EmitDefaultValue = false)] public string ProjectId;
        [DataMember(EmitDefaultValue = false)] public string UntilLocalDateInclusive;

        public bool IsActiveOn(string localDay, ProjectBook book)
        {
            if (!Enabled || String.IsNullOrEmpty(ProjectId) || book == null) return false;
            ProjectItem item = book.Find(ProjectId);
            if (item == null || item.Archived) return false;
            if (String.IsNullOrEmpty(UntilLocalDateInclusive)) return true;
            if (!LocalFiles.IsDay(UntilLocalDateInclusive) || !LocalFiles.IsDay(localDay)) return false;
            return String.CompareOrdinal(localDay, UntilLocalDateInclusive) <= 0;
        }

        public DefaultProjectRule Copy()
        {
            return (DefaultProjectRule)MemberwiseClone();
        }
    }

    [DataContract]
    public sealed class ProjectFeatureFlags
    {
        [DataMember] public bool GrowthStages = true;
        [DataMember] public bool GrowthAnim = true;
        [DataMember] public bool ProjectMarkers = true;
        [DataMember] public bool ReplayUi = true;
        [DataMember] public bool CoachEnabled = true;
        [DataMember(EmitDefaultValue = false)] public bool CoachPreviewUnreviewed;
        [DataMember(EmitDefaultValue = false)] public bool HideProjectEntry;
        [DataMember] public bool ShowMiniProjectHover = true;
        [DataMember(EmitDefaultValue = false)] public bool IncludeProjectsInAiReport;
        [DataMember(EmitDefaultValue = false)] public bool IncludeProjectsInExport;
        [DataMember] public bool CoachMuted = true;
        [DataMember] public bool CoachMirror = true;
        [DataMember(EmitDefaultValue = false)] public string CoachLastClipId;

        public ProjectFeatureFlags Copy()
        {
            return (ProjectFeatureFlags)MemberwiseClone();
        }

        internal object ToWalkObject()
        {
            return new
            {
                growthStages = GrowthStages,
                growthAnim = GrowthAnim,
                projectMarkers = ProjectMarkers,
                replayUi = ReplayUi,
                coachEnabled = CoachEnabled,
                coachPreviewUnreviewed = false
            };
        }
    }

    public sealed class ProjectBatchTarget
    {
        public string Key;
        public bool IsLegacyTask;
        public string PreviousProjectId;
    }

    public sealed class ProjectBatchPreview
    {
        public string TargetProjectId;
        public List<ProjectBatchTarget> Targets = new List<ProjectBatchTarget>();
        public int SessionCount { get { return Targets.Count; } }
        public long LocatedWorkTicks;
        public int PartialInfoCount;
        public int AlreadyAssignedCount;
        public List<int> AffectedTreeIndexes = new List<int>();
        public int AffectedTreeCount { get { return AffectedTreeIndexes.Count; } }
        public bool ContainsAlreadyAssigned { get { return AlreadyAssignedCount > 0; } }
    }

    public sealed class ProjectBatchUndoEntry
    {
        public string Key;
        public bool IsLegacyTask;
        public bool HadPreviousValue;
        public string PreviousProjectId;
    }

    public sealed class ProjectBatchUndo
    {
        public int BatchRevision;
        public List<ProjectBatchUndoEntry> Entries = new List<ProjectBatchUndoEntry>();
    }

    // 项目词典与本机关联表：独立于云同步的 WorkSpan/TaskEntry，默认纯本机保存。
    [DataContract]
    public sealed class ProjectBook
    {
        public const int CurrentSchema = 1;
        public const string NoteKeyPrefix = "note:";

        [DataMember] public int Schema = CurrentSchema;
        [DataMember(EmitDefaultValue = false)] public int Revision;
        [DataMember] public List<ProjectItem> Projects = new List<ProjectItem>();
        [DataMember(EmitDefaultValue = false)] public DefaultProjectRule DefaultRule = new DefaultProjectRule();
        [DataMember] public Dictionary<string, string> SessionToProject = new Dictionary<string, string>(StringComparer.Ordinal);
        [DataMember] public Dictionary<string, string> SpanToSession = new Dictionary<string, string>(StringComparer.Ordinal);
        [DataMember] public Dictionary<string, string> NoteToSession = new Dictionary<string, string>(StringComparer.Ordinal);
        [DataMember(EmitDefaultValue = false)] public Dictionary<string, string> LegacyTaskToProject = new Dictionary<string, string>(StringComparer.Ordinal);
        [DataMember(EmitDefaultValue = false)] public Dictionary<string, string> OverlapChoices = new Dictionary<string, string>(StringComparer.Ordinal);
        [DataMember(EmitDefaultValue = false)] public Dictionary<string, int> KeyRevisions = new Dictionary<string, int>(StringComparer.Ordinal);
        [DataMember(EmitDefaultValue = false)] public ProjectFeatureFlags Flags = new ProjectFeatureFlags();

        public bool IsFutureSchemaReadOnly { get { return Schema > CurrentSchema; } }

        public static string ValidateName(string raw)
        {
            if (raw == null) throw new ArgumentException("请输入项目名称。");
            string trimmed = raw.Trim();
            if (trimmed.Length == 0) throw new ArgumentException("项目名称不能为空。");
            for (int i = 0; i < trimmed.Length; i++)
            {
                char ch = trimmed[i];
                if (ch < 0x20 || ch == 0x7F)
                    throw new ArgumentException("项目名称不能包含换行或控制字符。");
            }
            if (trimmed.Length > ProjectItem.MaxNameLength)
                throw new ArgumentException("项目名称最多 " + ProjectItem.MaxNameLength + " 个字符。");
            return trimmed;
        }

        public static bool IsValidProjectId(string id)
        {
            if (String.IsNullOrEmpty(id) || id.Length > 64) return false;
            for (int i = 0; i < id.Length; i++)
            {
                char c = id[i];
                bool ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' || c == '_';
                if (!ok) return false;
            }
            return true;
        }

        public void Normalize()
        {
            if (Schema <= 0) Schema = CurrentSchema;
            if (Revision < 0) Revision = 0;
            if (Projects == null) Projects = new List<ProjectItem>();
            var seenIds = new HashSet<string>(StringComparer.Ordinal);
            var cleanProjects = new List<ProjectItem>();
            foreach (ProjectItem item in Projects)
            {
                if (item == null) continue;
                string id = item.Id;
                if (!IsValidProjectId(id)) continue;
                if (!seenIds.Add(id)) continue;
                string cleanName;
                try { cleanName = ValidateName(item.Name); }
                catch (ArgumentException) { continue; }
                item.Name = cleanName;
                if (item.ColorIndex < 0 || item.ColorIndex >= ProjectItem.PaletteCount)
                    item.ColorIndex = Math.Abs(item.ColorIndex) % ProjectItem.PaletteCount;
                if (item.SymbolIndex < 0 || item.SymbolIndex >= ProjectItem.SymbolCount)
                    item.SymbolIndex = Math.Abs(item.SymbolIndex) % ProjectItem.SymbolCount;
                if (item.CreatedUtcTicks < 0 || item.CreatedUtcTicks > DateTime.MaxValue.Ticks)
                    item.CreatedUtcTicks = 0;
                cleanProjects.Add(item);
            }
            Projects = cleanProjects;

            if (DefaultRule == null) DefaultRule = new DefaultProjectRule();
            if (!String.IsNullOrEmpty(DefaultRule.UntilLocalDateInclusive) && !LocalFiles.IsDay(DefaultRule.UntilLocalDateInclusive))
                DefaultRule.UntilLocalDateInclusive = null;
            if (DefaultRule.Enabled && (String.IsNullOrEmpty(DefaultRule.ProjectId) || Find(DefaultRule.ProjectId) == null))
            {
                DefaultRule.Enabled = false;
                DefaultRule.ProjectId = null;
                DefaultRule.UntilLocalDateInclusive = null;
            }

            SessionToProject = CleanMap(SessionToProject, true);
            SpanToSession = CleanMap(SpanToSession, false);
            NoteToSession = CleanMap(NoteToSession, false);
            LegacyTaskToProject = CleanMap(LegacyTaskToProject, true);
            OverlapChoices = CleanMap(OverlapChoices, false);
            if (KeyRevisions == null) KeyRevisions = new Dictionary<string, int>(StringComparer.Ordinal);
            else
            {
                var cleanRev = new Dictionary<string, int>(StringComparer.Ordinal);
                foreach (var kv in KeyRevisions)
                    if (!String.IsNullOrEmpty(kv.Key) && kv.Value >= 0) cleanRev[kv.Key] = kv.Value;
                KeyRevisions = cleanRev;
            }
            if (Flags == null) Flags = new ProjectFeatureFlags();
            Flags.CoachPreviewUnreviewed = false;
            if (!String.IsNullOrEmpty(Flags.CoachLastClipId) && !CoachHost.IsValidClipId(Flags.CoachLastClipId))
                Flags.CoachLastClipId = null;
        }

        static Dictionary<string, string> CleanMap(Dictionary<string, string> source, bool allowEmptyValue)
        {
            var result = new Dictionary<string, string>(StringComparer.Ordinal);
            if (source == null) return result;
            foreach (var kv in source)
            {
                if (String.IsNullOrEmpty(kv.Key) || kv.Key.Length > 128) continue;
                string val = kv.Value;
                if (val == null)
                {
                    if (allowEmptyValue) result[kv.Key] = "";
                    continue;
                }
                if (val.Length > 128) continue;
                if (!allowEmptyValue && val.Length == 0) continue;
                // 保留未知项目 ID，在投影层归入「来源待核对」，绝不静默丢弃历史关联。
                result[kv.Key] = val;
            }
            return result;
        }

        public ProjectItem Find(string projectId)
        {
            if (String.IsNullOrEmpty(projectId) || Projects == null) return null;
            for (int i = 0; i < Projects.Count; i++)
                if (Projects[i] != null && String.Equals(Projects[i].Id, projectId, StringComparison.Ordinal))
                    return Projects[i];
            return null;
        }

        public List<ProjectItem> ActiveProjects()
        {
            var list = new List<ProjectItem>();
            if (Projects == null) return list;
            for (int i = 0; i < Projects.Count; i++)
                if (Projects[i] != null && !Projects[i].Archived) list.Add(Projects[i]);
            return list;
        }

        public List<ProjectItem> AllProjects()
        {
            return Projects == null ? new List<ProjectItem>() : new List<ProjectItem>(Projects);
        }

        public ProjectItem CreateProject(string name, int colorIndex, int symbolIndex, out bool duplicateName)
        {
            EnsureWritable();
            string clean = ValidateName(name);
            duplicateName = Projects.Any(p => p != null && String.Equals(p.Name, clean, StringComparison.OrdinalIgnoreCase));
            var item = new ProjectItem
            {
                Id = Guid.NewGuid().ToString("N"),
                Name = clean,
                ColorIndex = ((colorIndex % ProjectItem.PaletteCount) + ProjectItem.PaletteCount) % ProjectItem.PaletteCount,
                SymbolIndex = ((symbolIndex % ProjectItem.SymbolCount) + ProjectItem.SymbolCount) % ProjectItem.SymbolCount,
                CreatedUtcTicks = DateTime.UtcNow.Ticks,
                Archived = false
            };
            Projects.Add(item);
            BumpRevision();
            return item;
        }

        public bool RenameProject(string projectId, string newName, out bool duplicateName)
        {
            EnsureWritable();
            duplicateName = false;
            ProjectItem item = Find(projectId);
            if (item == null) return false;
            string clean = ValidateName(newName);
            duplicateName = Projects.Any(p => p != null && p.Id != item.Id && String.Equals(p.Name, clean, StringComparison.OrdinalIgnoreCase));
            if (String.Equals(item.Name, clean, StringComparison.Ordinal)) return false;
            item.Name = clean;
            BumpRevision();
            return true;
        }

        public bool UpdateAppearance(string projectId, int colorIndex, int symbolIndex)
        {
            EnsureWritable();
            ProjectItem item = Find(projectId);
            if (item == null) return false;
            int c = ((colorIndex % ProjectItem.PaletteCount) + ProjectItem.PaletteCount) % ProjectItem.PaletteCount;
            int s = ((symbolIndex % ProjectItem.SymbolCount) + ProjectItem.SymbolCount) % ProjectItem.SymbolCount;
            if (item.ColorIndex == c && item.SymbolIndex == s) return false;
            item.ColorIndex = c;
            item.SymbolIndex = s;
            BumpRevision();
            return true;
        }

        public bool SetArchived(string projectId, bool archived)
        {
            EnsureWritable();
            ProjectItem item = Find(projectId);
            if (item == null || item.Archived == archived) return false;
            item.Archived = archived;
            if (archived && DefaultRule != null && DefaultRule.Enabled && String.Equals(DefaultRule.ProjectId, projectId, StringComparison.Ordinal))
            {
                DefaultRule.Enabled = false;
                DefaultRule.ProjectId = null;
                DefaultRule.UntilLocalDateInclusive = null;
            }
            BumpRevision();
            return true;
        }

        public bool IsArchivedDraft(ProjectChoice choice)
        {
            if (choice == null || choice.Kind != ProjectChoiceKind.ExplicitProject || String.IsNullOrEmpty(choice.ProjectId))
                return false;
            ProjectItem item = Find(choice.ProjectId);
            return item != null && item.Archived;
        }

        // inclusiveDays: 1 = 仅今天, 7 = 含当天共 7 天, null = 直到手动取消。
        public void SetDefaultProject(string projectId, int? inclusiveDays, string todayLocalDay)
        {
            EnsureWritable();
            ProjectItem item = Find(projectId);
            if (item == null) throw new ArgumentException("未找到指定的项目。");
            if (item.Archived) throw new ArgumentException("已归档的项目不能设为近期默认，请先恢复项目。");
            string until = null;
            if (inclusiveDays.HasValue)
            {
                if (inclusiveDays.Value < 1 || inclusiveDays.Value > 3650)
                    throw new ArgumentOutOfRangeException("inclusiveDays");
                DateTime baseDay;
                if (!DateTime.TryParseExact(todayLocalDay, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out baseDay))
                    throw new ArgumentException("无效的本地日期。");
                until = LocalFiles.Day(baseDay.AddDays(inclusiveDays.Value - 1));
            }
            DefaultRule = new DefaultProjectRule
            {
                Enabled = true,
                ProjectId = item.Id,
                UntilLocalDateInclusive = until
            };
            BumpRevision();
        }

        public void SetDefaultProjectUntil(string projectId, string untilLocalDay)
        {
            EnsureWritable();
            ProjectItem item = Find(projectId);
            if (item == null) throw new ArgumentException("未找到指定的项目。");
            if (item.Archived) throw new ArgumentException("已归档的项目不能设为近期默认，请先恢复项目。");
            if (!String.IsNullOrEmpty(untilLocalDay) && !LocalFiles.IsDay(untilLocalDay))
                throw new ArgumentException("截止日期格式须为 YYYY-MM-DD。");
            DefaultRule = new DefaultProjectRule
            {
                Enabled = true,
                ProjectId = item.Id,
                UntilLocalDateInclusive = String.IsNullOrEmpty(untilLocalDay) ? null : untilLocalDay
            };
            BumpRevision();
        }

        public void ClearDefaultProject()
        {
            EnsureWritable();
            if (DefaultRule == null || !DefaultRule.Enabled) return;
            DefaultRule.Enabled = false;
            DefaultRule.ProjectId = null;
            DefaultRule.UntilLocalDateInclusive = null;
            BumpRevision();
        }

        public string ActiveDefaultProjectId(string todayLocalDay)
        {
            if (DefaultRule == null) return null;
            return DefaultRule.IsActiveOn(todayLocalDay, this) ? DefaultRule.ProjectId : null;
        }

        // 开始新任务时的最终项目归属解析优先级：
        // 1. 恢复原轮（由调用方直接沿用原 WorkSessionId，不调用本方法）
        // 2. 本次手动选择或明确预设（含显式留空 ExplicitNone）
        // 3. 明确续同组（explicitContinue == true）
        // 4. 有效近期默认（未到期且未归档）
        // 5. 无项目（""）
        public string ResolveStartProject(ProjectChoice choice, string continuationProjectId, bool explicitContinue, string todayLocalDay)
        {
            if (choice != null && choice.Origin == ProjectChoiceOrigin.User)
            {
                if (choice.Kind == ProjectChoiceKind.ExplicitNone) return "";
                if (choice.Kind == ProjectChoiceKind.ExplicitProject)
                    return String.IsNullOrEmpty(choice.ProjectId) ? "" : choice.ProjectId;
            }
            if (explicitContinue)
                return String.IsNullOrEmpty(continuationProjectId) ? "" : continuationProjectId;
            string defId = ActiveDefaultProjectId(todayLocalDay);
            return String.IsNullOrEmpty(defId) ? "" : defId;
        }

        public void BindSession(string sessionId, string projectId)
        {
            if (String.IsNullOrEmpty(sessionId)) return;
            EnsureWritable();
            string normalized = projectId ?? "";
            string prev;
            if (SessionToProject.TryGetValue(sessionId, out prev) && String.Equals(prev, normalized, StringComparison.Ordinal))
                return;
            SessionToProject[sessionId] = normalized;
            BumpRevision();
            KeyRevisions[sessionId] = Revision;
        }

        public void LinkSpan(string spanId, string sessionId)
        {
            if (String.IsNullOrEmpty(spanId) || String.IsNullOrEmpty(sessionId)) return;
            EnsureWritable();
            string prev;
            if (SpanToSession.TryGetValue(spanId, out prev) && String.Equals(prev, sessionId, StringComparison.Ordinal))
                return;
            SpanToSession[spanId] = sessionId;
            BumpRevision();
        }

        public void LinkNote(string noteId, string sessionId)
        {
            if (String.IsNullOrEmpty(noteId) || String.IsNullOrEmpty(sessionId)) return;
            EnsureWritable();
            string prev;
            if (NoteToSession.TryGetValue(noteId, out prev) && String.Equals(prev, sessionId, StringComparison.Ordinal))
                return;
            NoteToSession[noteId] = sessionId;
            BumpRevision();
        }

        public void BindLegacyTask(string taskId, string projectId)
        {
            if (String.IsNullOrEmpty(taskId)) return;
            EnsureWritable();
            string normalized = projectId ?? "";
            string prev;
            if (LegacyTaskToProject.TryGetValue(taskId, out prev) && String.Equals(prev, normalized, StringComparison.Ordinal))
                return;
            LegacyTaskToProject[taskId] = normalized;
            BumpRevision();
            KeyRevisions["legacy:" + taskId] = Revision;
        }

        public string SessionIdForNote(string noteId)
        {
            if (String.IsNullOrEmpty(noteId)) return null;
            string sid;
            if (NoteToSession.TryGetValue(noteId, out sid) && !String.IsNullOrEmpty(sid)) return sid;
            return NoteKeyPrefix + noteId;
        }

        public string ProjectIdForSession(string sessionId)
        {
            if (String.IsNullOrEmpty(sessionId)) return "";
            string pid;
            return SessionToProject.TryGetValue(sessionId, out pid) && pid != null ? pid : "";
        }

        public string ProjectIdForNote(string noteId)
        {
            if (String.IsNullOrEmpty(noteId)) return "";
            string sid;
            if (NoteToSession.TryGetValue(noteId, out sid) && !String.IsNullOrEmpty(sid))
                return ProjectIdForSession(sid);
            string pid;
            if (SessionToProject.TryGetValue(NoteKeyPrefix + noteId, out pid) && pid != null)
                return pid;
            if (LegacyTaskToProject.TryGetValue(noteId, out pid) && pid != null)
                return pid;
            return "";
        }

        public string ProjectIdForSpan(WorkSpan span)
        {
            if (span == null) return "";
            string sid;
            if (!String.IsNullOrEmpty(span.Id) && SpanToSession.TryGetValue(span.Id, out sid) && !String.IsNullOrEmpty(sid))
                return ProjectIdForSession(sid);
            if (!String.IsNullOrEmpty(span.TaskId))
                return ProjectIdForNote(span.TaskId);
            return "";
        }

        public string ProjectIdForLegacyTask(string taskId)
        {
            if (String.IsNullOrEmpty(taskId)) return "";
            string pid;
            if (LegacyTaskToProject.TryGetValue(taskId, out pid) && pid != null)
                return pid;
            if (NoteToSession.TryGetValue(taskId, out pid) && !String.IsNullOrEmpty(pid))
                return ProjectIdForSession(pid);
            if (SessionToProject.TryGetValue(NoteKeyPrefix + taskId, out pid) && pid != null)
                return pid;
            return "";
        }

        // 将项目 ID 归一为投影键："" = 未归类，"?" = 未知/缺失项目 ID，其余 = 有效项目 ID。
        public string ResolveProjectionKey(string projectId)
        {
            if (String.IsNullOrEmpty(projectId)) return ProjectProjection.UncategorizedKey;
            return Find(projectId) != null ? projectId : ProjectProjection.UnknownKey;
        }

        public void SetProjectOverlapChoice(string overlapKey, string winningSpanId)
        {
            EnsureWritable();
            if (String.IsNullOrEmpty(overlapKey) || String.IsNullOrEmpty(winningSpanId))
                throw new ArgumentException("重叠键或胜出片段标识无效。");
            string prev;
            if (OverlapChoices.TryGetValue(overlapKey, out prev) && String.Equals(prev, winningSpanId, StringComparison.Ordinal))
                return;
            OverlapChoices[overlapKey] = winningSpanId;
            BumpRevision();
        }

        public void ClearProjectOverlapChoice(string overlapKey)
        {
            EnsureWritable();
            if (String.IsNullOrEmpty(overlapKey)) return;
            if (OverlapChoices.Remove(overlapKey)) BumpRevision();
        }

        public ProjectBatchPreview PreviewBatchAssign(
            IEnumerable<string> noteIds,
            IEnumerable<string> sessionIds,
            string targetProjectId,
            WorkRecords records,
            TaskNotebook notes,
            TimeZoneInfo zone = null)
        {
            string normalizedTarget = targetProjectId ?? "";
            if (!String.IsNullOrEmpty(normalizedTarget) && Find(normalizedTarget) == null)
                throw new ArgumentException("目标项目不存在。");

            var preview = new ProjectBatchPreview { TargetProjectId = normalizedTarget };
            var seenKeys = new HashSet<string>(StringComparer.Ordinal);
            var verifiedLegacyTasks = new HashSet<string>(StringComparer.Ordinal);
            if (records != null && records.Timeline != null && records.Timeline.Legacy != null)
            {
                foreach (var legacyDay in records.Timeline.Legacy.Values)
                {
                    if (legacyDay != null && legacyDay.Tasks != null && legacyDay.ValidTasks())
                        foreach (string tid in legacyDay.Tasks.Keys) verifiedLegacyTasks.Add(tid);
                }
            }

            if (noteIds != null)
            {
                foreach (string noteId in noteIds)
                {
                    if (String.IsNullOrEmpty(noteId)) continue;
                    bool hasSpan = records != null && records.Timeline != null &&
                        records.Timeline.Spans.Values.Any(s => s != null && s.Category >= 0 && String.Equals(s.TaskId, noteId, StringComparison.Ordinal));
                    bool isLegacy = !hasSpan && verifiedLegacyTasks.Contains(noteId);
                    if (isLegacy)
                    {
                        string revKey = "legacy:" + noteId;
                        if (!seenKeys.Add(revKey)) continue;
                        string prev = ProjectIdForLegacyTask(noteId);
                        if (!String.IsNullOrEmpty(prev)) preview.AlreadyAssignedCount++;
                        preview.Targets.Add(new ProjectBatchTarget { Key = noteId, IsLegacyTask = true, PreviousProjectId = prev });
                    }
                    else
                    {
                        string sid = SessionIdForNote(noteId);
                        if (!seenKeys.Add(sid)) continue;
                        string prev = ProjectIdForSession(sid);
                        if (!String.IsNullOrEmpty(prev)) preview.AlreadyAssignedCount++;
                        if (!hasSpan) preview.PartialInfoCount++;
                        preview.Targets.Add(new ProjectBatchTarget { Key = sid, IsLegacyTask = false, PreviousProjectId = prev });
                    }
                }
            }

            if (sessionIds != null)
            {
                foreach (string sessionId in sessionIds)
                {
                    if (String.IsNullOrEmpty(sessionId) || !seenKeys.Add(sessionId)) continue;
                    string prev = ProjectIdForSession(sessionId);
                    if (!String.IsNullOrEmpty(prev)) preview.AlreadyAssignedCount++;
                    bool hasSpan = records != null && records.Timeline != null &&
                        records.Timeline.Spans.Values.Any(s => s != null && s.Category >= 0 &&
                            (String.Equals(SpanSessionKey(s), sessionId, StringComparison.Ordinal)));
                    if (!hasSpan) preview.PartialInfoCount++;
                    preview.Targets.Add(new ProjectBatchTarget { Key = sessionId, IsLegacyTask = false, PreviousProjectId = prev });
                }
            }

            if (records != null && preview.Targets.Count > 0)
            {
                var targetSessionSet = new HashSet<string>(preview.Targets.Where(t => !t.IsLegacyTask).Select(t => t.Key), StringComparer.Ordinal);
                var targetLegacySet = new HashSet<string>(preview.Targets.Where(t => t.IsLegacyTask).Select(t => t.Key), StringComparer.Ordinal);

                // 按时间线已结算有效区间统计精确工时，绝不按笔记工时直接累加。
                if (records.Timeline != null)
                {
                    foreach (var pair in records.Timeline.Legacy)
                    {
                        var lday = pair.Value;
                        if (lday == null || lday.Tasks == null || !lday.ValidTasks()) continue;
                        foreach (var tk in lday.Tasks)
                            if (targetLegacySet.Contains(tk.Key)) preview.LocatedWorkTicks += tk.Value.Ticks;
                    }
                    var intervals = records.Timeline.ResolveIntervals(records.Timeline.Spans.Values, new Dictionary<string, WorkOverlap>());
                    foreach (var iv in intervals)
                    {
                        if (iv.Span == null || iv.Span.Category < 0) continue;
                        string skey = SpanSessionKey(iv.Span);
                        if (skey != null && targetSessionSet.Contains(skey))
                            preview.LocatedWorkTicks += (iv.End - iv.Start);
                    }
                }

                // 通过影子副本计算受影响的原树集合（不改动原状态）。
                var before = ProjectProjection.Compute(records, this, zone);
                var shadow = CloneSnapshot();
                foreach (var t in preview.Targets)
                {
                    if (t.IsLegacyTask) shadow.LegacyTaskToProject[t.Key] = normalizedTarget;
                    else shadow.SessionToProject[t.Key] = normalizedTarget;
                }
                var after = ProjectProjection.Compute(records, shadow, zone);
                int count = Math.Min(before.Trees.Count, after.Trees.Count);
                for (int i = 0; i < count; i++)
                {
                    if (!SameTreeShares(before.Trees[i], after.Trees[i]))
                        preview.AffectedTreeIndexes.Add(i);
                }
            }

            return preview;
        }

        string SpanSessionKey(WorkSpan span)
        {
            if (span == null) return null;
            string sid;
            if (!String.IsNullOrEmpty(span.Id) && SpanToSession.TryGetValue(span.Id, out sid) && !String.IsNullOrEmpty(sid))
                return sid;
            if (!String.IsNullOrEmpty(span.TaskId))
                return SessionIdForNote(span.TaskId);
            return null;
        }

        static bool SameTreeShares(TreeAttribution a, TreeAttribution b)
        {
            if (a.Flags != b.Flags || a.Shares.Count != b.Shares.Count) return false;
            var mapA = new Dictionary<string, long>(StringComparer.Ordinal);
            for (int i = 0; i < a.Shares.Count; i++) mapA[a.Shares[i].ProjectKey] = a.Shares[i].Ticks;
            for (int i = 0; i < b.Shares.Count; i++)
            {
                long ticks;
                if (!mapA.TryGetValue(b.Shares[i].ProjectKey, out ticks) || ticks != b.Shares[i].Ticks) return false;
            }
            return true;
        }

        // 原子批量提交：先持久化，保存失败时严格还原内存和修订号（V10）。
        public ProjectBatchUndo ApplyBatchAssign(ProjectBatchPreview preview, Func<bool> persist)
        {
            EnsureWritable();
            if (preview == null || preview.Targets == null || preview.Targets.Count == 0) return null;
            string target = preview.TargetProjectId ?? "";
            if (!String.IsNullOrEmpty(target) && Find(target) == null)
                throw new ArgumentException("目标项目不存在。");

            var savedSessions = new Dictionary<string, string>(SessionToProject, StringComparer.Ordinal);
            var savedLegacy = new Dictionary<string, string>(LegacyTaskToProject, StringComparer.Ordinal);
            var savedKeyRevs = new Dictionary<string, int>(KeyRevisions, StringComparer.Ordinal);
            int savedRevision = Revision;

            var undo = new ProjectBatchUndo();
            BumpRevision();
            undo.BatchRevision = Revision;

            foreach (var t in preview.Targets)
            {
                if (t.IsLegacyTask)
                {
                    string prev;
                    bool had = LegacyTaskToProject.TryGetValue(t.Key, out prev);
                    undo.Entries.Add(new ProjectBatchUndoEntry
                    {
                        Key = t.Key,
                        IsLegacyTask = true,
                        HadPreviousValue = had,
                        PreviousProjectId = prev
                    });
                    LegacyTaskToProject[t.Key] = target;
                    KeyRevisions["legacy:" + t.Key] = undo.BatchRevision;
                }
                else
                {
                    string prev;
                    bool had = SessionToProject.TryGetValue(t.Key, out prev);
                    undo.Entries.Add(new ProjectBatchUndoEntry
                    {
                        Key = t.Key,
                        IsLegacyTask = false,
                        HadPreviousValue = had,
                        PreviousProjectId = prev
                    });
                    SessionToProject[t.Key] = target;
                    KeyRevisions[t.Key] = undo.BatchRevision;
                }
            }

            bool ok = persist == null || persist();
            if (!ok)
            {
                SessionToProject = savedSessions;
                LegacyTaskToProject = savedLegacy;
                KeyRevisions = savedKeyRevs;
                Revision = savedRevision;
                return null;
            }
            return undo;
        }

        // 安全一步撤销：只逆转仍匹配该批次修订号的条目，绝不覆盖用户之后的新编辑（V10）。
        public int UndoBatch(ProjectBatchUndo undo, Func<bool> persist)
        {
            EnsureWritable();
            if (undo == null || undo.Entries == null || undo.Entries.Count == 0) return 0;

            var savedSessions = new Dictionary<string, string>(SessionToProject, StringComparer.Ordinal);
            var savedLegacy = new Dictionary<string, string>(LegacyTaskToProject, StringComparer.Ordinal);
            var savedKeyRevs = new Dictionary<string, int>(KeyRevisions, StringComparer.Ordinal);
            int savedRevision = Revision;

            int reverted = 0;
            int nextRev = Revision + 1;
            foreach (var entry in undo.Entries)
            {
                string revKey = entry.IsLegacyTask ? "legacy:" + entry.Key : entry.Key;
                int currentRev;
                if (!KeyRevisions.TryGetValue(revKey, out currentRev) || currentRev != undo.BatchRevision)
                    continue;
                if (entry.IsLegacyTask)
                {
                    if (entry.HadPreviousValue) LegacyTaskToProject[entry.Key] = entry.PreviousProjectId ?? "";
                    else LegacyTaskToProject.Remove(entry.Key);
                }
                else
                {
                    if (entry.HadPreviousValue) SessionToProject[entry.Key] = entry.PreviousProjectId ?? "";
                    else SessionToProject.Remove(entry.Key);
                }
                KeyRevisions[revKey] = nextRev;
                reverted++;
            }

            if (reverted == 0) return 0;
            Revision = nextRev;
            bool ok = persist == null || persist();
            if (!ok)
            {
                SessionToProject = savedSessions;
                LegacyTaskToProject = savedLegacy;
                KeyRevisions = savedKeyRevs;
                Revision = savedRevision;
                return 0;
            }
            return reverted;
        }

        public void ClearHistoryAssignments(bool keepProjects)
        {
            EnsureWritable();
            SessionToProject.Clear();
            SpanToSession.Clear();
            NoteToSession.Clear();
            LegacyTaskToProject.Clear();
            OverlapChoices.Clear();
            KeyRevisions.Clear();
            if (!keepProjects)
            {
                Projects.Clear();
                DefaultRule = new DefaultProjectRule();
            }
            BumpRevision();
        }

        public ProjectBook CloneSnapshot()
        {
            var copy = new ProjectBook
            {
                Schema = Schema,
                Revision = Revision,
                Projects = Projects == null ? new List<ProjectItem>() : Projects.Select(p => p == null ? null : p.Copy()).ToList(),
                DefaultRule = DefaultRule == null ? new DefaultProjectRule() : DefaultRule.Copy(),
                SessionToProject = new Dictionary<string, string>(SessionToProject, StringComparer.Ordinal),
                SpanToSession = new Dictionary<string, string>(SpanToSession, StringComparer.Ordinal),
                NoteToSession = new Dictionary<string, string>(NoteToSession, StringComparer.Ordinal),
                LegacyTaskToProject = new Dictionary<string, string>(LegacyTaskToProject, StringComparer.Ordinal),
                OverlapChoices = new Dictionary<string, string>(OverlapChoices, StringComparer.Ordinal),
                KeyRevisions = new Dictionary<string, int>(KeyRevisions, StringComparer.Ordinal),
                Flags = Flags == null ? new ProjectFeatureFlags() : Flags.Copy()
            };
            return copy;
        }

        public void BumpRevision()
        {
            if (Revision < Int32.MaxValue) Revision++;
            else Revision = 1;
        }

        void EnsureWritable()
        {
            if (IsFutureSchemaReadOnly)
                throw new InvalidOperationException("项目数据来自更新的版本（Schema " + Schema + "），当前处于只读保护状态，不能覆盖写入。");
        }
    }
}
