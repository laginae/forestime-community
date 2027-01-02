// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Text;

namespace Forestime
{
    [DataContract]
    public sealed class ProjectMilestone : IExtensibleDataObject
    {
        public const int MaxTitleLength = 60;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "id")] public string Id;
        // 稳定项目键（ProjectItem.Id 或 "" 表示未归类），绝不持久化临时令牌或树下标。
        [DataMember(Name = "projectKey")] public string ProjectKey;
        [DataMember(Name = "dateKey")] public string DateKey;
        [DataMember(Name = "title")] public string Title;
        [DataMember(Name = "createdUtcTicks")] public long CreatedUtcTicks;
        [DataMember(Name = "updatedUtcTicks", EmitDefaultValue = false)] public long UpdatedUtcTicks;

        public static string ValidateTitle(string raw)
        {
            if (raw == null) throw new ArgumentException("请输入节点标题。");
            string trimmed = raw.Trim();
            if (trimmed.Length == 0) throw new ArgumentException("节点标题不能为空。");
            for (int i = 0; i < trimmed.Length; i++)
            {
                char ch = trimmed[i];
                if (ch < 0x20 || ch == 0x7F)
                    throw new ArgumentException("节点标题不能包含换行或控制字符。");
            }
            if (trimmed.Length > MaxTitleLength)
                throw new ArgumentException("节点标题最多 " + MaxTitleLength + " 个字符。");
            return trimmed;
        }

        public static bool IsValidMilestoneId(string id)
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

        public ProjectMilestone Copy()
        {
            return new ProjectMilestone
            {
                ExtensionData = ExtensionData,
                Id = Id,
                ProjectKey = ProjectKey,
                DateKey = DateKey,
                Title = Title,
                CreatedUtcTicks = CreatedUtcTicks,
                UpdatedUtcTicks = UpdatedUtcTicks
            };
        }
    }

    [DataContract]
    public sealed class ProjectMilestoneCollection : IExtensibleDataObject
    {
        public const int CurrentSchemaVersion = 1;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "schemaVersion")] public int SchemaVersion = CurrentSchemaVersion;
        [DataMember(Name = "revision")] public int Revision;
        [DataMember(Name = "items")] public List<ProjectMilestone> Items = new List<ProjectMilestone>();

        public bool IsFutureSchemaReadOnly { get { return SchemaVersion > CurrentSchemaVersion; } }

        public void Normalize()
        {
            if (SchemaVersion <= 0) SchemaVersion = CurrentSchemaVersion;
            if (Revision < 0) Revision = 0;
            if (Items == null) Items = new List<ProjectMilestone>();
            var seen = new HashSet<string>(StringComparer.Ordinal);
            var clean = new List<ProjectMilestone>();
            for (int i = 0; i < Items.Count; i++)
            {
                var item = Items[i];
                if (item == null) continue;
                if (!ProjectMilestone.IsValidMilestoneId(item.Id)) continue;
                if (!seen.Add(item.Id)) continue;
                if (!LocalFiles.IsDay(item.DateKey)) continue;
                string cleanTitle;
                try { cleanTitle = ProjectMilestone.ValidateTitle(item.Title); }
                catch (ArgumentException) { continue; }
                item.Title = cleanTitle;
                if (item.ProjectKey == null) item.ProjectKey = "";
                else if (item.ProjectKey.Length > 0 && !ProjectBook.IsValidProjectId(item.ProjectKey)) continue;
                if (item.CreatedUtcTicks < 0 || item.CreatedUtcTicks > DateTime.MaxValue.Ticks) item.CreatedUtcTicks = 0;
                if (item.UpdatedUtcTicks < 0 || item.UpdatedUtcTicks > DateTime.MaxValue.Ticks) item.UpdatedUtcTicks = item.CreatedUtcTicks;
                clean.Add(item);
            }
            Items = clean;
        }

        public ProjectMilestoneCollection Copy()
        {
            var copy = new ProjectMilestoneCollection
            {
                ExtensionData = ExtensionData,
                SchemaVersion = SchemaVersion,
                Revision = Revision,
                Items = new List<ProjectMilestone>()
            };
            if (Items != null)
            {
                for (int i = 0; i < Items.Count; i++)
                    if (Items[i] != null) copy.Items.Add(Items[i].Copy());
            }
            return copy;
        }
    }

    public sealed class ResolvedMilestone
    {
        public string Id;
        public string ProjectKey;
        public int ProjectToken;
        public string ProjectName;
        public string ProjectState; // "active" | "archived" | "deleted" | "none"
        public string DateKey;
        public string Title;
        public long CreatedUtcTicks;
        public long UpdatedUtcTicks;

        public object ToPayloadObject()
        {
            return new
            {
                id = Id,
                projectToken = ProjectToken,
                projectName = ProjectName,
                projectState = ProjectState,
                dateKey = DateKey,
                title = Title,
                createdUtcTicks = CreatedUtcTicks
            };
        }
    }

    // 木质进度架存储：只记录用户主动创建的节点（绝不依据工时推断完成），支持增删改与一步撤销。
    public sealed class ProjectMilestoneStore
    {
        public const string DeletedProjectLabel = "来源已移除";
        public const string UncategorizedLabel = "未归类";

        sealed class UndoSnapshot
        {
            internal string Op;
            internal List<ProjectMilestone> Items;
        }

        readonly HomeStateStore store;
        readonly LocalExtensionEnvelope envelope;
        UndoSnapshot lastUndo;

        public bool CanUndo { get { return lastUndo != null && !envelope.IsFutureSchemaReadOnly; } }
        public int Count { get { return envelope.EnsureMilestones().Items.Count; } }

        public ProjectMilestoneStore(HomeStateStore store, LocalExtensionEnvelope envelope)
        {
            if (store == null) throw new ArgumentNullException("store");
            if (envelope == null) throw new ArgumentNullException("envelope");
            this.store = store;
            this.envelope = envelope;
            this.envelope.EnsureMilestones();
        }

        public ProjectMilestone Find(string milestoneId)
        {
            if (String.IsNullOrEmpty(milestoneId)) return null;
            var items = envelope.EnsureMilestones().Items;
            for (int i = 0; i < items.Count; i++)
                if (items[i] != null && String.Equals(items[i].Id, milestoneId, StringComparison.Ordinal))
                    return items[i];
            return null;
        }

        public List<ResolvedMilestone> ResolveAll(ProjectBook book, Func<string, int> tokenResolver)
        {
            var items = envelope.EnsureMilestones().Items;
            var resolved = new List<ResolvedMilestone>(items.Count);
            for (int i = 0; i < items.Count; i++)
            {
                var m = items[i];
                if (m == null) continue;
                resolved.Add(ResolveOne(m, book, tokenResolver));
            }
            resolved.Sort(delegate(ResolvedMilestone a, ResolvedMilestone b)
            {
                int cmp = String.CompareOrdinal(b.DateKey ?? "", a.DateKey ?? "");
                if (cmp != 0) return cmp;
                cmp = b.CreatedUtcTicks.CompareTo(a.CreatedUtcTicks);
                if (cmp != 0) return cmp;
                return String.CompareOrdinal(a.Id ?? "", b.Id ?? "");
            });
            return resolved;
        }

        public static ResolvedMilestone ResolveOne(ProjectMilestone m, ProjectBook book, Func<string, int> tokenResolver)
        {
            string pKey = m.ProjectKey ?? "";
            string state;
            string name;
            int token;
            if (pKey.Length == 0)
            {
                state = "none";
                name = UncategorizedLabel;
                token = 0;
            }
            else
            {
                ProjectItem proj = book == null ? null : book.Find(pKey);
                if (proj != null)
                {
                    state = proj.Archived ? "archived" : "active";
                    name = proj.Name;
                    token = tokenResolver != null ? tokenResolver(pKey) : 0;
                }
                else
                {
                    state = "deleted";
                    name = DeletedProjectLabel;
                    token = -1;
                }
            }
            return new ResolvedMilestone
            {
                Id = m.Id,
                ProjectKey = pKey,
                ProjectToken = token,
                ProjectName = name,
                ProjectState = state,
                DateKey = m.DateKey,
                Title = m.Title,
                CreatedUtcTicks = m.CreatedUtcTicks,
                UpdatedUtcTicks = m.UpdatedUtcTicks
            };
        }

        public bool Add(string projectKey, string dateKey, string title, ProjectBook book, out ProjectMilestone added, out string error)
        {
            added = null;
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            if (!LocalFiles.IsDay(dateKey))
            {
                error = "节点日期格式须为 YYYY-MM-DD。";
                return false;
            }
            string cleanTitle;
            try { cleanTitle = ProjectMilestone.ValidateTitle(title); }
            catch (ArgumentException ex) { error = ex.Message; return false; }

            string normKey = projectKey ?? "";
            if (normKey.Length > 0)
            {
                if (!ProjectBook.IsValidProjectId(normKey))
                {
                    error = "项目标识无效。";
                    return false;
                }
                if (book != null && book.Find(normKey) == null)
                {
                    error = "所选项目不存在或已移除。";
                    return false;
                }
            }

            long nowTicks = DateTime.UtcNow.Ticks;
            var item = new ProjectMilestone
            {
                Id = Guid.NewGuid().ToString("N"),
                ProjectKey = normKey,
                DateKey = dateKey,
                Title = cleanTitle,
                CreatedUtcTicks = nowTicks,
                UpdatedUtcTicks = nowTicks
            };

            if (!CommitMilestoneChange("add", delegate(List<ProjectMilestone> list) { list.Add(item); }, out error))
                return false;

            added = item.Copy();
            return true;
        }

        public bool Rename(string milestoneId, string newTitle, out ProjectMilestone updated, out string error)
        {
            updated = null;
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            string cleanTitle;
            try { cleanTitle = ProjectMilestone.ValidateTitle(newTitle); }
            catch (ArgumentException ex) { error = ex.Message; return false; }

            var existing = Find(milestoneId);
            if (existing == null)
            {
                error = "未找到指定的进度节点。";
                return false;
            }
            if (String.Equals(existing.Title, cleanTitle, StringComparison.Ordinal))
            {
                updated = existing.Copy();
                return true;
            }

            ProjectMilestone changedRef = null;
            if (!CommitMilestoneChange("rename", delegate(List<ProjectMilestone> list)
            {
                for (int i = 0; i < list.Count; i++)
                {
                    if (list[i] != null && String.Equals(list[i].Id, milestoneId, StringComparison.Ordinal))
                    {
                        list[i].Title = cleanTitle;
                        list[i].UpdatedUtcTicks = DateTime.UtcNow.Ticks;
                        changedRef = list[i];
                        break;
                    }
                }
            }, out error))
                return false;

            updated = changedRef == null ? null : changedRef.Copy();
            return true;
        }

        public bool Delete(string milestoneId, out ProjectMilestone removed, out string error)
        {
            removed = null;
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            var existing = Find(milestoneId);
            if (existing == null)
            {
                error = "未找到指定的进度节点。";
                return false;
            }
            ProjectMilestone snapshotRemoved = existing.Copy();
            if (!CommitMilestoneChange("delete", delegate(List<ProjectMilestone> list)
            {
                list.RemoveAll(delegate(ProjectMilestone m) { return m != null && String.Equals(m.Id, milestoneId, StringComparison.Ordinal); });
            }, out error))
                return false;

            removed = snapshotRemoved;
            return true;
        }

        public bool UndoLast(out string undoneOp, out string error)
        {
            undoneOp = "";
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            if (lastUndo == null)
            {
                error = "没有可撤销的进度节点操作。";
                return false;
            }

            var col = envelope.EnsureMilestones();
            var prevCol = col.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;
            var savedUndo = lastUndo;

            col.Items = CloneList(savedUndo.Items);
            col.Revision = col.Revision < Int32.MaxValue ? col.Revision + 1 : 1;
            envelope.BumpRevision();
            lastUndo = null;

            if (!store.Save(envelope))
            {
                envelope.ProjectMilestones = prevCol;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                lastUndo = savedUndo;
                error = String.IsNullOrEmpty(store.LastError) ? "未能保存撤销结果，已恢复原状。" : store.LastError;
                return false;
            }

            undoneOp = savedUndo.Op;
            return true;
        }

        public bool ClearAll(out string error)
        {
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            var col = envelope.EnsureMilestones();
            if (col.Items.Count == 0)
            {
                lastUndo = null;
                return true;
            }
            var prevCol = col.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;
            var prevUndo = lastUndo;

            col.Items = new List<ProjectMilestone>();
            col.Revision = col.Revision < Int32.MaxValue ? col.Revision + 1 : 1;
            envelope.BumpRevision();
            lastUndo = null;

            if (!store.Save(envelope))
            {
                envelope.ProjectMilestones = prevCol;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                lastUndo = prevUndo;
                error = String.IsNullOrEmpty(store.LastError) ? "未能清空进度节点。" : store.LastError;
                return false;
            }
            return true;
        }

        bool CommitMilestoneChange(string op, Action<List<ProjectMilestone>> apply, out string error)
        {
            error = "";
            var col = envelope.EnsureMilestones();
            var prevCol = col.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;
            var prevUndo = lastUndo;

            lastUndo = new UndoSnapshot { Op = op, Items = CloneList(prevCol.Items) };
            apply(col.Items);
            col.Revision = col.Revision < Int32.MaxValue ? col.Revision + 1 : 1;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                envelope.ProjectMilestones = prevCol;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                lastUndo = prevUndo;
                error = String.IsNullOrEmpty(store.LastError) ? "未能保存进度节点，已恢复原状。" : store.LastError;
                return false;
            }
            return true;
        }

        static List<ProjectMilestone> CloneList(List<ProjectMilestone> source)
        {
            var copy = new List<ProjectMilestone>();
            if (source == null) return copy;
            for (int i = 0; i < source.Count; i++)
                if (source[i] != null) copy.Add(source[i].Copy());
            return copy;
        }
    }
}
