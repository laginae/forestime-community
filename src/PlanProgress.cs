// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.Serialization;

namespace Forestime
{
    [DataContract]
    public sealed class PlanChange
    {
        [DataMember(EmitDefaultValue=false)] internal string Name, Identity;
        [DataMember(EmitDefaultValue=false)] internal bool Cancelled, Restored;
        [DataMember(EmitDefaultValue=false)] internal decimal? Estimate, Actual;
    }

    [DataContract]
    public sealed class PlanLink
    {
        [DataMember] public string Label, Key;
    }

    public sealed partial class TaskEntry
    {
        static readonly PlanChange Unchanged = new PlanChange();
        static readonly IList<PlanItem> NoPlanItems = new PlanItem[0];
        [DataMember(EmitDefaultValue=false)] Dictionary<int, PlanChange> changes;
        [DataMember(EmitDefaultValue=false)] public decimal? TaskEstimateMinutes;
        IList<PlanItem> reviewItems, earlierCheckedItems;
        internal int IncludedCount { get { return Items.Count(i => i.Included); } }
        public IList<PlanItem> ReviewItems { get { return reviewItems ?? Items; } }
        public IList<PlanItem> EarlierCheckedItems { get { return earlierCheckedItems ?? NoPlanItems; } }
        public string EarlierCheckedLabel { get { return "前轮已勾选 · " + EarlierCheckedItems.Count + " 项"; } }

        internal void SetEarlierCheckedItems(List<PlanItem> earlier)
        {
            if (EarlierCheckedItems.SequenceEqual(earlier)) return;
            earlierCheckedItems = earlier.AsReadOnly();
            reviewItems = earlier.Count == 0 ? null : Items.Except(earlier).ToList().AsReadOnly();
            Changed("EarlierCheckedItems"); Changed("EarlierCheckedLabel"); Changed("ReviewItems"); Changed("ProgressLabel");
        }

        internal PlanChange ChangeAt(int index)
        {
            PlanChange change;
            return changes != null && changes.TryGetValue(index, out change) && change != null ? change : Unchanged;
        }

        internal void AppendPlanItems(string input)
        {
            var lines = (input ?? "").Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)
                .Select(line => line.Trim()).Where(line => line.Length > 0).ToList();
            if (lines.Count == 0) throw new ArgumentException("请填写要补充的事项，每行一项。");
            long length = (Plan ?? "").Length + lines.Sum(line => (long)line.Length + 2) +
                (HasAdditions ? additions.Sum(line => (long)line.Length + 2) : 0);
            if (length - (String.IsNullOrEmpty(Plan) ? 2 : 0) > TaskNotebook.PlanLimit)
                throw new ArgumentException("本轮计划合计最多 " + TaskNotebook.PlanLimit + " 个字符，请缩短后再添加。");
            if (additions == null) additions = new List<string>();
            additions.AddRange(lines);
            items = reviewItems = earlierCheckedItems = null;
            foreach (string property in new[] { "Items", "ReviewItems", "EarlierCheckedItems", "EarlierCheckedLabel",
                "HasPlan", "CanReview", "PlanLabel", "ProgressLabel", "Title" }) Changed(property);
            if (ReviewEdited != null) ReviewEdited();
        }

        internal void Adjust(int index, string text, bool cancelled, decimal? estimate, decimal? actual)
        {
            var item = Items[index];
            string name = (text ?? "").Trim();
            if (name.Length == 0 || name.IndexOfAny(new[] { '\r', '\n' }) >= 0 || name.Length > TaskNotebook.PlanLimit)
                throw new ArgumentException("请填写一行事项名称。");
            if (estimate < 0 || actual < 0 || estimate > 1000000 || actual > 1000000)
                throw new ArgumentException("用时须在 0 到 1000000 分钟之间。");
            if (changes == null) changes = new Dictionary<int, PlanChange>();
            var previous = item.Change;
            changes[index] = new PlanChange { Identity = previous.Identity, Name = name == item.Original ? null : name,
                Cancelled = cancelled, Restored = !cancelled && (previous.Cancelled || previous.Restored), Estimate = estimate, Actual = actual };
            if (cancelled && checkedItems != null) checkedItems.Remove(index);
            item.Refresh(); Changed("ProgressLabel");
            if (ReviewEdited != null) ReviewEdited();
        }

        internal void UseLinks(IEnumerable<PlanLink> links)
        {
            if (links == null) return;
            var byName = links.Where(l => l != null && !String.IsNullOrEmpty(l.Label) && !String.IsNullOrEmpty(l.Key))
                .GroupBy(l => l.Label, StringComparer.Ordinal).ToDictionary(g => g.Key, g => new Queue<PlanLink>(g));
            var reserved = new HashSet<string>(StringComparer.Ordinal);
            foreach (var item in Items)
            {
                Queue<PlanLink> matches;
                string key = byName.TryGetValue(item.Original, out matches) && matches.Count > 0 ? matches.Dequeue().Key : null;
                if (key == null) continue;
                if (!reserved.Add(key)) continue;
                if (changes == null) changes = new Dictionary<int, PlanChange>();
                changes[item.Index] = new PlanChange { Identity = key };
            }
            foreach (var item in Items.Where(i => i.Change.Identity == null && !reserved.Add(i.Key)))
            {
                if (changes == null) changes = new Dictionary<int, PlanChange>();
                changes[item.Index] = new PlanChange { Identity = Id + "/" + item.Index };
            }
        }

        internal bool CopyPlanTo(NextWorkDraft draft, bool remainingOnly, IDictionary<string, bool?> groupStatus = null)
        {
            var selected = Items.Where(i => {
                bool? status;
                if (groupStatus != null && groupStatus.TryGetValue(i.Key, out status))
                    return i.Included && status.HasValue && (!remainingOnly || !status.Value);
                return i.Included && (!remainingOnly || !i.Done);
            }).ToList();
            string plan = !HasAdditions && selected.Count == Items.Count && selected.All(i => i.Text == i.Original)
                ? Plan : String.Join(Environment.NewLine, selected.Select(i => i.Text));
            if (draft.Plan == plan && draft.Links != null && draft.Links.Count == selected.Count &&
                draft.Links.Zip(selected, (link, item) => link != null && link.Label == item.Text && link.Key == item.Key).All(match => match))
                return false;
            draft.Plan = plan;
            draft.Links = selected.Select(i => new PlanLink { Label = i.Text, Key = i.Key }).ToList();
            return true;
        }
    }

    internal sealed class PlanItemStatus
    {
        internal TaskEntry Round, CheckedRound;
        internal PlanItem Item;
        internal bool? Done;
    }

    internal sealed class PlanProgress
    {
        internal int Total, Checked;
        internal readonly List<PlanItemStatus> Unmarked = new List<PlanItemStatus>();

        internal static Dictionary<string, PlanItemStatus> ResolveGroup(IEnumerable<TaskEntry> group)
        {
            return ResolveLinkedGroup(group,null);
        }

        internal static Dictionary<string, PlanItemStatus> ResolveLinkedGroup(IEnumerable<TaskEntry> group, Func<TaskEntry,PlanItem,bool> skip)
        {
            var status = new Dictionary<string, PlanItemStatus>(StringComparer.Ordinal);
            foreach (var round in group.OrderBy(e => e.Started).ThenBy(e => e.Id, StringComparer.Ordinal))
                foreach (var item in round.Items)
                {
                    if(skip!=null && skip(round,item)) continue;
                    PlanItemStatus current;
                    if (!status.TryGetValue(item.Key, out current))
                        status[item.Key] = current = new PlanItemStatus { Done = false };
                    current.Round = round;
                    current.Item = item;
                    if (!item.Included) { current.Done = null; current.CheckedRound = null; }
                    else if (item.Done) { current.Done = true; current.CheckedRound = round; }
                    else if (!current.Done.HasValue && item.Change.Restored) current.Done = false;
                }
            return status;
        }

        internal static Dictionary<string, bool?> ForGroup(IEnumerable<TaskEntry> group)
        {
            return ResolveGroup(group).ToDictionary(p => p.Key, p => p.Value.Done, StringComparer.Ordinal);
        }

        internal static PlanProgress Count(IEnumerable<TaskEntry> entries)
        {
            return Summarize(entries, false, null, false);
        }

        internal static PlanProgress CountForProject(IEnumerable<TaskEntry> entries, Func<TaskEntry, string> projectOf, string projectKey)
        {
            if (entries == null) return new PlanProgress();
            if (projectOf == null) return Count(entries);
            string target = projectKey ?? "";
            return Summarize(entries.Where(e => e != null && String.Equals(projectOf(e) ?? "", target, StringComparison.Ordinal)), false, null, false);
        }

        // 已复盘轮次界定计划范围。同一阶段的后续轮次只为这些事项补充勾选或取消证据。
        internal static PlanProgress Review(IEnumerable<TaskEntry> entries, IDictionary<string, string> proposed = null, bool includeUnmarked = false)
        {
            return Summarize(entries, true, proposed, includeUnmarked);
        }

        static PlanProgress Summarize(IEnumerable<TaskEntry> entries, bool reviewedOnly, IDictionary<string, string> proposed, bool includeUnmarked)
        {
            var result = new PlanProgress();
            foreach (var group in entries.GroupBy(entry => EffectiveKey(entry, proposed), StringComparer.Ordinal))
            {
                var reviewedKeys = reviewedOnly ? new HashSet<string>(group.Where(e => e.Reviewed)
                    .SelectMany(e => e.Items).Select(item => item.Key), StringComparer.Ordinal) : null;
                if (reviewedKeys != null && reviewedKeys.Count == 0) continue;
                foreach (var pair in ResolveGroup(group))
                {
                    var state = pair.Value;
                    if (!state.Done.HasValue || (reviewedKeys != null && !reviewedKeys.Contains(pair.Key))) continue;
                    result.Total++;
                    if (state.Done.Value) result.Checked++;
                    else if (includeUnmarked) result.Unmarked.Add(state);
                }
            }
            return result;
        }

        static string EffectiveKey(TaskEntry entry, IDictionary<string, string> proposed)
        {
            // 两台设备离线启动同一计划时会产生独立轮次组，计划编号仍指向同一组清单项。
            // 已选计划有自己的身份边界，不能因同名、旧轮次组或手工建议被合并到另一计划。
            if(!String.IsNullOrEmpty(entry.PlannerId))return "scheduled/"+entry.PlannerId;
            string key;
            return proposed != null && proposed.TryGetValue(entry.RoundKey, out key) ? key : entry.RoundKey;
        }
    }
}
