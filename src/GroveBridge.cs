// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace Forestime
{
    // 仅保存在本机。日常小径会随着新树移动，树号也可能因合并而变化。
    // 故书签核对达标时刻和真实来源，不保存标题、项目名、序号或坐标。
    [System.Runtime.Serialization.DataContract]
    public sealed class TreeMemoryPin
    {
        [System.Runtime.Serialization.DataMember] public string Day;
        [System.Runtime.Serialization.DataMember] public long Boundary;
        [System.Runtime.Serialization.DataMember] public string Source;

        internal bool Valid()
        {
            return LocalFiles.IsDay(Day) && (Boundary == 0 ? String.IsNullOrEmpty(Source) :
                Boundary > 0 && Boundary <= DateTime.MaxValue.Ticks && Source != null && Source.Length == 44);
        }
    }

    internal static class TreeMemory
    {
        static List<WorkInterval> WorkOnly(WorkRecords work)
        {
            var timeline = work.Timeline;
            if (timeline == null || timeline.Spans == null) return new List<WorkInterval>();
            // 合并由其它重叠区间切出的同源小段，避免仅新增一段被覆盖的工时就失去定位。
            var result = new List<WorkInterval>();
            foreach (var item in timeline.ResolveIntervals(timeline.Spans.Values, new Dictionary<string, WorkOverlap>()))
            {
                if (item.Span.Category < 0 || item.End <= item.Start) continue;
                var last = result.Count > 0 ? result[result.Count - 1] : null;
                if (last != null && last.End == item.Start && last.Span.Id == item.Span.Id)
                    last.End = item.End;
                else result.Add(item);
            }
            return result;
        }

        static string Fingerprint(List<WorkInterval> spans, long boundary, ISet<string> linkedTasks)
        {
            if (boundary <= 0) return null;
            var source = new System.Text.StringBuilder();
            long remaining = WorkStatistics.TreeTicks;
            for (int i = spans.Count - 1; i >= 0 && remaining > 0; --i)
            {
                var item = spans[i];
                if (item.Start >= boundary) continue;
                if ((remaining == WorkStatistics.TreeTicks && item.End < boundary) || String.IsNullOrEmpty(item.Span.Id)) return null;
                long end = Math.Min(item.End, boundary);
                long used = Math.Min(end - item.Start, remaining);
                if (linkedTasks != null && !String.IsNullOrEmpty(item.Span.TaskId)) linkedTasks.Add(item.Span.TaskId);
                source.AppendFormat(CultureInfo.InvariantCulture, "{0}:{1}:{2}:{3}|", item.Span.Id.Length, item.Span.Id, end - used, end);
                remaining -= used;
            }
            if (remaining > 0) return null;
            using (var h = System.Security.Cryptography.SHA256.Create())
                return Convert.ToBase64String(h.ComputeHash(System.Text.Encoding.UTF8.GetBytes(source.ToString())));
        }

        internal static TreeMemoryPin Pin(WorkRecords work, int index)
        {
            if (index < 0 || index >= work.Trees.Count) return null;
            var tree = work.Trees[index];
            if (tree == null || !LocalFiles.IsDay(tree.Day)) return null;
            string digest = Fingerprint(WorkOnly(work), tree.PlantedUtc, null);
            return new TreeMemoryPin { Day = tree.Day, Boundary = digest == null ? 0 : tree.PlantedUtc, Source = digest };
        }

        internal static bool RefersTo(SavedState state, TaskEntry note)
        {
            var pin = state.TreePin;
            if (pin == null) return false;
            var tasks = new HashSet<string>(StringComparer.Ordinal);
            var source = Fingerprint(WorkOnly(state.Work), pin.Boundary, tasks);
            if (source != null && source == pin.Source) return tasks.Contains(note.Id);
            // 旧记录无法核实片段时，不保留可能已经失效的日期引用。
            return true;
        }

        static object Resolve(TreeMemoryPin pin, WorkRecords work, List<WorkInterval> intervals)
        {
            if (pin == null || !pin.Valid()) return null;
            int matches = 0, index = -1;
            bool dayExists = false;
            for (int i = 0; i < work.Trees.Count; i++)
            {
                var tree = work.Trees[i];
                if (tree == null || tree.Day != pin.Day) continue;
                dayExists = true;
                if (pin.Boundary <= 0 || tree.PlantedUtc != pin.Boundary) continue;
                ++matches;
                index = i;
            }
            bool exact = matches == 1 && pin.Source == Fingerprint(intervals, pin.Boundary, null);
            string match = !dayExists ? "missing" : exact ? "exact" : matches > 0 ? "ambiguous" : "day";
            return new { treeIndex = exact ? index : -1, day = pin.Day, match };
        }

        static object LastRound(SavedState state, List<WorkInterval> intervals, long carryTicks)
        {
            var work = state.Work;
            var sessions = state.ProjectBook == null ? null : state.ProjectBook.SpanToSession;
            int first = -1, last = -1, count = 0;
            var treeIds = new Queue<int>();
            long ticks = 0;
            string day = "";
            if (!String.IsNullOrEmpty(state.TreeRoundSession) && sessions != null)
            {
                int cursor = 0;
                foreach (var interval in intervals)
                {
                    string sid;
                    if (String.IsNullOrEmpty(interval.Span.Id) || !sessions.TryGetValue(interval.Span.Id, out sid) ||
                        sid != state.TreeRoundSession) continue;
                    day = interval.Span.Day;
                    ticks += interval.End - interval.Start;
                    // 达标时刻属于刚结束的片段，含结束时刻，不含开始时刻。
                    while (cursor < work.Trees.Count && work.Trees[cursor].PlantedUtc <= interval.End)
                    {
                        if (work.Trees[cursor].PlantedUtc > interval.Start)
                        {
                            if (first < 0) first = cursor;
                            last = cursor; count++;
                            if (treeIds.Count == 128) treeIds.Dequeue();
                            treeIds.Enqueue(cursor);
                        }
                        cursor++;
                    }
                }
            }
            if (ticks <= 0)
            {
                if (work.Trees.Count == 0 && carryTicks <= 0) return null;
                last = work.Trees.Count - 1;
                if (last >= 0) count = 1;
                day = last < 0 ? "" : work.Trees[last].Day;
            }
            else if (last >= 0) day = work.Trees[last].Day;
            return new { treeIndex = last, firstIndex = first, treeIds = treeIds.ToArray(), day = day, count = count,
                exactRound = ticks > 0, workMs = ticks / TimeSpan.TicksPerMillisecond,
                carryMs = Math.Max(0, carryTicks) / TimeSpan.TicksPerMillisecond };
        }

        internal static object Message(SavedState state, int session, int revision, long carryTicks,
            string action = "sync", bool ok = true, string message = "")
        {
            var intervals = WorkOnly(state.Work);
            return new { kind = "tree-memory", session, revision, action, ok, message,
                remembered = Resolve(state.TreePin, state.Work, intervals),
                latest = LastRound(state, intervals, carryTicks) };
        }
    }

    // 宿主侧 3D 林地只读消息适配器：维护会话级项目令牌表、分页、按需标签/记录、修订与越界校验、隐私撤权与显式测试样本。
    public sealed class GroveBridge
    {
        public const int SchemaVersion = 1;
        public const int DefaultPageSize = 1000;
        public const int MaxPages = 64;
        public const int MaxCommandLength = 240;

        public int SessionId { get; private set; }
        public int AtlasRevision { get; private set; }
        public int ProjectRev { get; private set; }
        public bool SampleMode { get; private set; }
        public bool CanFilter { get; private set; }
        public int PageSize { get; private set; }
        public int PageCount { get; private set; }
        public string AsOfDay { get; private set; }
        public ProjectionResult Projection { get; private set; }

        readonly ProjectBook book;
        readonly WorkRecords records;
        readonly ProjectFeatureFlags featureFlags;
        readonly Dictionary<string, int> projectToToken = new Dictionary<string, int>(StringComparer.Ordinal);
        readonly Dictionary<int, ProjectItem> tokenToProject = new Dictionary<int, ProjectItem>();
        readonly List<ProjectItem> orderedProjects = new List<ProjectItem>();

        readonly string[] days;
        readonly Dictionary<string, int> dayToIndex = new Dictionary<string, int>(StringComparer.Ordinal);
        readonly int[][] rows;
        readonly int[][] shares;
        readonly int[][] dayWork;
        readonly int carryMs;
        readonly int[][] carryShares;
        readonly int[] midnightCarryDays;

        public GroveBridge(
            int sessionId,
            int atlasRevision,
            WorkRecords records,
            ProjectBook book,
            TimeZoneInfo zone,
            string asOfDay = null,
            int pageSize = DefaultPageSize,
            bool canFilter = true,
            bool sampleMode = false)
        {
            SessionId = Math.Max(0, sessionId);
            AtlasRevision = Math.Max(0, atlasRevision);
            this.records = records;
            this.book = book ?? new ProjectBook();
            ProjectRev = this.book.Revision;
            SampleMode = sampleMode;
            CanFilter = canFilter;
            PageSize = pageSize > 0 ? pageSize : DefaultPageSize;
            featureFlags = (this.book.Flags ?? new ProjectFeatureFlags()).Copy();
            if (!SampleMode && featureFlags.HideProjectEntry)
            {
                CanFilter = false;
                featureFlags.ProjectMarkers = false;
            }
            AsOfDay = LocalFiles.IsDay(asOfDay) ? asOfDay : LocalFiles.Day(DateTime.Today);

            Projection = ProjectProjection.Compute(records, this.book, zone ?? TimeZoneInfo.Local);

            // 按确定性顺序分配本会话临时数字令牌（1..N），绝不向 3D 暴露真实 ProjectId。
            var sorted = this.book.AllProjects()
                .Where(p => CanFilter)
                .Where(p => p != null && !String.IsNullOrEmpty(p.Id))
                .OrderBy(p => p.CreatedUtcTicks)
                .ThenBy(p => p.Id, StringComparer.Ordinal)
                .ToList();
            for (int i = 0; i < sorted.Count; i++)
            {
                int tok = i + 1;
                projectToToken[sorted[i].Id] = tok;
                tokenToProject[tok] = sorted[i];
                orderedProjects.Add(sorted[i]);
            }

            // 升序日期表（含零树但有工时的日期）
            var daySet = new SortedSet<string>(StringComparer.Ordinal);
            foreach (var tree in Projection.Trees)
                if (LocalFiles.IsDay(tree.Day)) daySet.Add(tree.Day);
            foreach (string d in Projection.DayWorkTicks.Keys)
                if (LocalFiles.IsDay(d)) daySet.Add(d);
            days = daySet.ToArray();
            for (int i = 0; i < days.Length; i++) dayToIndex[days[i]] = i;

            // rows & shares
            var rowList = new List<int[]>(Projection.Trees.Count);
            var shareList = new List<int[]>();
            for (int i = 0; i < Projection.Trees.Count; i++)
            {
                var t = Projection.Trees[i];
                int dIdx;
                if (!dayToIndex.TryGetValue(t.Day, out dIdx)) dIdx = 0;
                rowList.Add(new[] { t.TreeIndex, dIdx, CanFilter ? t.Flags : 0 });
                if (!CanFilter) continue;
                for (int s = 0; s < t.Shares.Count; s++)
                {
                    var sh = t.Shares[s];
                    if (sh.Ticks <= 0) continue;
                    int tok = TokenForProjectionKey(sh.ProjectKey);
                    shareList.Add(new[] { t.TreeIndex, tok, sh.Milliseconds });
                }
            }
            rows = rowList.ToArray();
            shares = shareList.ToArray();

            // dayWork（按日期升序，每日使用最大余数法保持当日毫秒总和准确）
            var dwList = new List<int[]>();
            for (int dIdx = 0; dIdx < days.Length; dIdx++)
            {
                Dictionary<string, long> map;
                if (!Projection.DayWorkTicks.TryGetValue(days[dIdx], out map) || map.Count == 0) continue;
                if (!CanFilter)
                {
                    var millis = ProjectProjection.RoundSharesToMs(new long[] { map.Values.Sum() });
                    dwList.Add(new[] { dIdx, 0, millis[0] });
                    continue;
                }
                var entries = map.Where(kv => kv.Value > 0)
                    .OrderBy(kv => TokenForProjectionKey(kv.Key))
                    .ToList();
                var ticksArr = entries.Select(e => e.Value).ToList();
                int[] msArr = ProjectProjection.RoundSharesToMs(ticksArr);
                for (int k = 0; k < entries.Count; k++)
                {
                    int tok = TokenForProjectionKey(entries[k].Key);
                    dwList.Add(new[] { dIdx, tok, msArr[k] });
                }
            }
            dayWork = dwList.ToArray();

            carryMs = (int)Math.Min(Int32.MaxValue, Math.Max(0L,
                (long)Math.Round(Projection.GlobalCarryTicks / (double)TimeSpan.TicksPerMillisecond, MidpointRounding.AwayFromZero)));
            var carryEntries = Projection.CarryTicksByProject.Where(kv => kv.Value > 0)
                .OrderBy(kv => TokenForProjectionKey(kv.Key))
                .ToList();
            if (CanFilter && carryEntries.Count > 0)
            {
                int[] cMs = ProjectProjection.RoundSharesToMs(carryEntries.Select(e => e.Value).ToList(), Projection.GlobalCarryTicks);
                carryShares = new int[carryEntries.Count][];
                for (int k = 0; k < carryEntries.Count; k++)
                    carryShares[k] = new[] { TokenForProjectionKey(carryEntries[k].Key), cMs[k] };
            }
            else carryShares = new int[0][];

            var midList = new List<int>();
            foreach (string md in Projection.MidnightCarryDays)
            {
                int idx;
                if (dayToIndex.TryGetValue(md, out idx)) midList.Add(idx);
            }
            midnightCarryDays = midList.ToArray();

            int pages = rows.Length == 0 ? 1 : (rows.Length + PageSize - 1) / PageSize;
            PageCount = Math.Max(1, Math.Min(MaxPages, pages));
        }

        // 显式测试样例构造器（精确对齐 示例\林地消息.json，绝不在生产自动启用！）
        public static GroveBridge CreateSample(int sessionId, int atlasRevision = 12, int projectRev = 8)
        {
            var book = new ProjectBook { Revision = projectRev };
            bool dup;
            var p = book.CreateProject("示例写作", 0, 0, out dup);
            p.CreatedUtcTicks = 1;
            var d = book.CreateProject("日常", 1, 1, out dup);
            d.CreatedUtcTicks = 2;
            book.Revision = projectRev;

            var records = new WorkRecords { Timeline = new WorkTimeline() };
            var sampleRows = new[]
            {
                Tuple.Create("2026-11-02", p.Id, 1200, 3, 3),
                Tuple.Create("2026-11-02", d.Id, 300, 1, 1),
                Tuple.Create("2026-11-03", p.Id, 1500, 2, 2),
                Tuple.Create("2026-11-06", d.Id, 900, 1, 1),
                Tuple.Create("2026-11-06", p.Id, 600, 3, 3),
                Tuple.Create("2026-11-09", p.Id, 3000, 3, 3),
                Tuple.Create("2026-12-02", p.Id, 720, 3, 3)
            };
            int seq = 0;
            foreach (var r in sampleRows)
            {
                DateTime day = DateTime.ParseExact(r.Item1, "yyyy-MM-dd", CultureInfo.InvariantCulture);
                DateTime start = DateTime.SpecifyKind(day.AddHours(9).AddMinutes(seq * 60), DateTimeKind.Utc);
                DateTime end = start.AddSeconds(r.Item3);
                string spanId = "sample" + (seq++).ToString("D26", CultureInfo.InvariantCulture);
                string sessId = "sess" + spanId;
                records.Timeline.Spans[spanId] = new WorkSpan
                {
                    Id = spanId,
                    Day = r.Item1,
                    EndDay = r.Item1,
                    Start = start.Ticks,
                    End = end.Ticks,
                    Category = r.Item5,
                    Species = r.Item4
                };
                book.SpanToSession[spanId] = sessId;
                book.SessionToProject[sessId] = r.Item2;
            }
            records.Timeline.Render(records, new Dictionary<string, WorkOverlap>());
            book.Revision = projectRev;
            return new GroveBridge(sessionId, atlasRevision, records, book, TimeZoneInfo.Utc, "2026-12-02", DefaultPageSize, true, true);
        }

        public int TokenForProject(string projectId)
        {
            if (String.IsNullOrEmpty(projectId)) return 0;
            int tok;
            return projectToToken.TryGetValue(projectId, out tok) ? tok : -1;
        }

        int TokenForProjectionKey(string key)
        {
            if (String.IsNullOrEmpty(key)) return 0;
            if (String.Equals(key, ProjectProjection.UnknownKey, StringComparison.Ordinal)) return -1;
            int tok;
            return projectToToken.TryGetValue(key, out tok) ? tok : -1;
        }

        public string ProjectIdForToken(int token)
        {
            if (token == 0) return "";
            if (token < 0) return ProjectProjection.UnknownKey;
            ProjectItem item;
            return tokenToProject.TryGetValue(token, out item) ? item.Id : null;
        }

        public object BuildMetaMessage()
        {
            return new
            {
                kind = "grove-meta",
                schema = SchemaVersion,
                revision = AtlasRevision,
                projectRev = ProjectRev,
                session = SessionId,
                canFilter = CanFilter,
                canReplay = true,
                canGrowth = true,
                sample = SampleMode,
                treeCount = rows.Length,
                projectCount = orderedProjects.Count,
                asOfDay = AsOfDay,
                carryMs = carryMs,
                featureFlags = featureFlags.ToWalkObject()
            };
        }

        public object BuildGrovePage(int requestId, int page, int scopeToken = 0)
        {
            int[][] sourceRows = scopeToken > 0
                ? rows.Where(r => TreeHasToken(r[0], scopeToken)).ToArray()
                : rows;
            int totalPages = sourceRows.Length == 0 ? 1 : Math.Max(1, Math.Min(MaxPages, (sourceRows.Length + PageSize - 1) / PageSize));
            if (page < 0 || page >= totalPages) return null;

            int startRow = page * PageSize;
            int endRow = Math.Min(sourceRows.Length, startRow + PageSize);
            int rowCount = Math.Max(0, endRow - startRow);

            var pageRows = new List<int[]>(rowCount);
            var includedTrees = new HashSet<int>();
            for (int i = startRow; i < endRow; i++)
            {
                pageRows.Add(sourceRows[i]);
                includedTrees.Add(sourceRows[i][0]);
            }

            var pageShares = new List<int[]>();
            for (int i = 0; i < shares.Length; i++)
                if (includedTrees.Contains(shares[i][0])) pageShares.Add(shares[i]);

            int[][] pageDayWork;
            if (page == 0)
            {
                if (scopeToken > 0)
                    pageDayWork = dayWork.Where(w => w[1] == scopeToken).ToArray();
                else
                    pageDayWork = dayWork;
            }
            else
            {
                pageDayWork = new int[0][];
            }

            return new
            {
                kind = "grove",
                schema = SchemaVersion,
                revision = AtlasRevision,
                projectRev = ProjectRev,
                session = SessionId,
                request = Math.Max(0, requestId),
                canFilter = CanFilter,
                sample = SampleMode,
                page = page,
                pages = totalPages,
                days = page == 0 ? days : new string[0],
                rows = pageRows.ToArray(),
                shares = pageShares.ToArray(),
                dayWork = pageDayWork,
                asOfDay = AsOfDay,
                carryMs = carryMs,
                carryShares = page == 0 ? carryShares : new int[0][],
                midnightCarryDays = page == 0 ? midnightCarryDays : new int[0],
                featureFlags = page == 0 ? featureFlags.ToWalkObject() : null
            };
        }

        bool TreeHasToken(int treeIdx, int token)
        {
            for (int i = 0; i < shares.Length; i++)
                if (shares[i][0] == treeIdx && shares[i][1] == token) return true;
            return false;
        }

        public object BuildLabelsMessage(int requestId)
        {
            var items = new object[orderedProjects.Count];
            for (int i = 0; i < orderedProjects.Count; i++)
            {
                var p = orderedProjects[i];
                items[i] = new
                {
                    token = i + 1,
                    name = p.Name,
                    color = p.ColorIndex,
                    symbol = p.SymbolIndex,
                    archived = p.Archived
                };
            }
            return new
            {
                kind = "grove-labels",
                schema = SchemaVersion,
                revision = AtlasRevision,
                projectRev = ProjectRev,
                session = SessionId,
                request = Math.Max(0, requestId),
                items = items
            };
        }

        public object BuildTreeNoteMessage(int requestId, int treeIndex, int token, TaskNotebook notes)
        {
            if (!CanFilter || treeIndex < 0 || treeIndex >= Projection.Trees.Count)
            {
                return new
                {
                    kind = "grove-note",
                    schema = SchemaVersion,
                    revision = AtlasRevision,
                    projectRev = ProjectRev,
                    session = SessionId,
                    request = Math.Max(0, requestId),
                    treeIndex = treeIndex,
                    token = token,
                    available = false,
                    items = new object[0],
                    notice = "未找到对应的树木记录。"
                };
            }

            if (token < 0)
            {
                return new
                {
                    kind = "grove-note",
                    schema = SchemaVersion,
                    revision = AtlasRevision,
                    projectRev = ProjectRev,
                    session = SessionId,
                    request = Math.Max(0, requestId),
                    treeIndex = treeIndex,
                    token = token,
                    available = false,
                    items = new object[0],
                    notice = "这棵树包含早期无明细记录，无法定位具体任务文字。"
                };
            }

            string targetProjectId = ProjectIdForToken(token);
            if (targetProjectId == null)
            {
                return new
                {
                    kind = "grove-note",
                    schema = SchemaVersion,
                    revision = AtlasRevision,
                    projectRev = ProjectRev,
                    session = SessionId,
                    request = Math.Max(0, requestId),
                    treeIndex = treeIndex,
                    token = token,
                    available = false,
                    items = new object[0],
                    notice = "项目令牌已失效，请刷新后重试。"
                };
            }

            var tree = Projection.Trees[treeIndex];
            var candidateTaskIds = new List<string>();
            for (int i = 0; i < tree.ContributingTaskIds.Count; i++)
            {
                string tid = tree.ContributingTaskIds[i];
                if (String.IsNullOrEmpty(tid) || candidateTaskIds.Contains(tid)) continue;
                string pid = book.ProjectIdForNote(tid);
                if (String.Equals(pid, targetProjectId, StringComparison.Ordinal))
                    candidateTaskIds.Add(tid);
            }
            if (!String.IsNullOrEmpty(tree.CompletingTaskId) && !candidateTaskIds.Contains(tree.CompletingTaskId))
            {
                string pid = book.ProjectIdForNote(tree.CompletingTaskId);
                if (String.Equals(pid, targetProjectId, StringComparison.Ordinal))
                    candidateTaskIds.Add(tree.CompletingTaskId);
            }

            var items = new List<object>();
            if (notes != null && notes.Entries != null)
            {
                foreach (string tid in candidateTaskIds)
                {
                    var entry = notes.Entries.FirstOrDefault(e => e != null && e.Id == tid && e.Mode != TimerMode.Alarm);
                    if (entry == null) continue;
                    items.Add(new
                    {
                        title = entry.Title,
                        category = entry.CategoryName,
                        day = LocalFiles.Day(entry.Started.Date),
                        seconds = entry.WorkTicks / TimeSpan.TicksPerSecond,
                        status = entry.Achievement == WorkResult.Unspecified ? entry.StatusName : entry.AchievementLabel
                    });
                }
            }

            bool available = items.Count > 0;
            string notice = available ? "" :
                (candidateTaskIds.Count > 0
                    ? "对应的文字记录已移除，但工时与树木贡献仍保留。"
                    : "本段工时未启用文字记录，但工时与树木贡献已保留。");

            return new
            {
                kind = "grove-note",
                schema = SchemaVersion,
                revision = AtlasRevision,
                projectRev = ProjectRev,
                session = SessionId,
                request = Math.Max(0, requestId),
                treeIndex = treeIndex,
                token = token,
                available = available,
                items = items.ToArray(),
                notice = notice
            };
        }

        public string FindTaskIdForTreeToken(int treeIndex, int token, TaskNotebook notes)
        {
            if (!CanFilter) return null;
            if (treeIndex < 0 || treeIndex >= Projection.Trees.Count || token < 0 || notes == null || notes.Entries == null)
                return null;
            string targetProjectId = ProjectIdForToken(token);
            if (targetProjectId == null) return null;
            var tree = Projection.Trees[treeIndex];
            foreach (string tid in tree.ContributingTaskIds)
            {
                if (String.IsNullOrEmpty(tid)) continue;
                if (!String.Equals(book.ProjectIdForNote(tid), targetProjectId, StringComparison.Ordinal)) continue;
                var entry = notes.Entries.FirstOrDefault(e => e != null && e.Id == tid && e.Mode != TimerMode.Alarm);
                if (entry != null) return entry.Id;
            }
            if (!String.IsNullOrEmpty(tree.CompletingTaskId) &&
                String.Equals(book.ProjectIdForNote(tree.CompletingTaskId), targetProjectId, StringComparison.Ordinal))
            {
                var entry = notes.Entries.FirstOrDefault(e => e != null && e.Id == tree.CompletingTaskId && e.Mode != TimerMode.Alarm);
                if (entry != null) return entry.Id;
            }
            return null;
        }

        public object BuildRevokeMessage(string reason)
        {
            string norm = reason == "clear" || reason == "privacy" || reason == "delete" || reason == "reset" ? reason : "privacy";
            return new
            {
                kind = "grove-revoke",
                schema = SchemaVersion,
                session = SessionId,
                revision = AtlasRevision,
                projectRev = ProjectRev,
                reason = norm
            };
        }

        public object BuildFocusMessage(string projectId, string asOfDay, bool enterReplay)
        {
            object tok = !CanFilter || String.IsNullOrEmpty(projectId) ? (object)null : TokenForProject(projectId);
            return new
            {
                kind = "grove-focus",
                schema = SchemaVersion,
                session = SessionId,
                revision = AtlasRevision,
                projectRev = ProjectRev,
                token = tok,
                asOfDay = LocalFiles.IsDay(asOfDay) ? asOfDay : null,
                enterReplay = enterReplay
            };
        }

        static bool TryParseNonNegInt(string raw, int max, out int value)
        {
            value = 0;
            if (String.IsNullOrEmpty(raw) || raw.Length > 10) return false;
            for (int i = 0; i < raw.Length; i++)
                if (raw[i] < '0' || raw[i] > '9') return false;
            return Int32.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out value) && value >= 0 && value <= max;
        }

        public bool TryHandleCommand(
            string message,
            int currentAtlasRevision,
            int currentProjectRev,
            TaskNotebook notes,
            out object response,
            out string openNoteId,
            out bool needsRefresh)
        {
            response = null;
            openNoteId = null;
            needsRefresh = false;

            if (String.IsNullOrEmpty(message) || message.Length > MaxCommandLength) return false;
            string[] parts = message.Split('|');
            string cmd = parts[0];
            if (cmd != "grove" && cmd != "grovelabels" && cmd != "grovenote" && cmd != "grovetask" && cmd != "groverefresh")
                return false;

            // 所有 grove* 命令前四段均为 cmd|session|revision|projectRev
            if (parts.Length < 5) return true; // 已识别前缀但格式非法 → 静默丢弃
            int sess, rev, pRev;
            if (!TryParseNonNegInt(parts[1], Int32.MaxValue, out sess) ||
                !TryParseNonNegInt(parts[2], Int32.MaxValue, out rev) ||
                !TryParseNonNegInt(parts[3], Int32.MaxValue, out pRev))
                return true;

            if (sess != SessionId) return true; // 过期窗口/会话丢弃

            if (cmd == "groverefresh")
            {
                if (parts.Length != 5) return true;
                int req;
                if (!TryParseNonNegInt(parts[4], Int32.MaxValue, out req)) return true;
                needsRefresh = true;
                response = BuildGrovePage(req, 0, 0);
                return true;
            }

            if (rev != AtlasRevision || rev != currentAtlasRevision)
            {
                needsRefresh = true;
                return true;
            }
            if (pRev != ProjectRev || pRev != currentProjectRev)
            {
                response = BuildMetaMessage();
                return true;
            }

            if (cmd == "grove")
            {
                if (parts.Length != 6 && parts.Length != 7) return true;
                int req, page, scope = 0;
                if (!TryParseNonNegInt(parts[4], Int32.MaxValue, out req) ||
                    !TryParseNonNegInt(parts[5], MaxPages - 1, out page))
                    return true;
                if (parts.Length == 7 && !TryParseNonNegInt(parts[6], orderedProjects.Count, out scope))
                    return true;
                if (page >= PageCount) return true;
                response = BuildGrovePage(req, page, scope);
                return true;
            }

            if (cmd == "grovelabels")
            {
                if (parts.Length != 5) return true;
                int req;
                if (!TryParseNonNegInt(parts[4], Int32.MaxValue, out req)) return true;
                response = BuildLabelsMessage(req);
                return true;
            }

            if (cmd == "grovenote")
            {
                if (parts.Length != 7) return true;
                int req, treeIdx, token;
                if (!TryParseNonNegInt(parts[4], Int32.MaxValue, out req) ||
                    !TryParseNonNegInt(parts[5], Math.Max(0, Projection.Trees.Count), out treeIdx))
                    return true;
                if (parts[6] == "-1") token = -1;
                else if (!TryParseNonNegInt(parts[6], orderedProjects.Count, out token)) return true;
                if (treeIdx >= Projection.Trees.Count) return true;
                response = BuildTreeNoteMessage(req, treeIdx, token, notes);
                return true;
            }

            if (cmd == "grovetask")
            {
                if (parts.Length != 6) return true;
                int treeIdx, token;
                if (!TryParseNonNegInt(parts[4], Math.Max(0, Projection.Trees.Count), out treeIdx) ||
                    !TryParseNonNegInt(parts[5], orderedProjects.Count, out token))
                    return true;
                if (treeIdx >= Projection.Trees.Count) return true;
                string tid = FindTaskIdForTreeToken(treeIdx, token, notes);
                if (!String.IsNullOrEmpty(tid)) openNoteId = tid;
                else response = new { kind = "message", text = "对应的工作记录已移除。" };
                return true;
            }

            return true;
        }
    }
}
