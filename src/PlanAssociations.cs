// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;

namespace Forestime
{
    internal sealed class PlanAssociation
    {
        internal readonly string Title;
        internal readonly string[] Keys, RepeatedItems;
        internal readonly TaskEntry[] Rounds;

        PlanAssociation(string title, IGrouping<string, TaskEntry>[] groups, string[] repeatedItems)
        {
            Title = title;
            Rounds = groups.SelectMany(g => g).OrderBy(e => e.Started).ThenBy(e => e.Id, StringComparer.Ordinal).ToArray();
            Keys = new[] { Rounds[0].RoundKey }.Concat(groups.Select(g => g.Key).Where(k => k != Rounds[0].RoundKey)
                .OrderBy(k => k, StringComparer.Ordinal)).ToArray();
            RepeatedItems = repeatedItems;
        }

        internal bool Matches(PlanAssociation other)
        {
            return Title == other.Title && Keys.SequenceEqual(other.Keys) &&
                Rounds.SequenceEqual(other.Rounds) && RepeatedItems.SequenceEqual(other.RepeatedItems);
        }

        internal static Dictionary<string, string> Links(IEnumerable<PlanAssociation> suggestions)
        {
            var links = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (var suggestion in suggestions)
                foreach (string key in suggestion.Keys.Skip(1))
                    links.Add(key, suggestion.Keys[0]);
            return links;
        }

        internal static List<PlanAssociation> Suggest(IEnumerable<TaskEntry> entries, IEnumerable<TaskEntry> scope)
        {
            return Suggest(entries, scope, null);
        }

        // 当传入 projectOf 时，为自动关联增加项目边界：不同项目的同名任务绝不自动合并，
        // 既有显式跨项目历史轮次组保持原样，不自动并入其他单项目组（V11）。
        internal static List<PlanAssociation> Suggest(IEnumerable<TaskEntry> entries, IEnumerable<TaskEntry> scope, Func<TaskEntry, string> projectOf)
        {
            var inScope = new HashSet<TaskEntry>(scope.Where(e => e.Mode != TimerMode.Alarm));
            var eligible = entries.GroupBy(e => e.RoundKey, StringComparer.Ordinal).Where(g =>
                g.All(e=>String.IsNullOrEmpty(e.PlannerId)) &&
                g.Any(inScope.Contains) && g.All(e => e.Mode != TimerMode.Alarm && e.Outcome != NoteOutcome.Active && !e.SeparateRound) &&
                // 早期版本拆开的轮次使用独立组 ID，没有本组原始轮次或上一轮。
                (g.Any(e => e.Id == g.Key) || g.All(e => !String.IsNullOrEmpty(e.PreviousRoundId))) &&
                g.All(e => e.Title == g.First().Title && e.Title != TaskEntry.ModeLabel(e.Mode) + "任务")).ToList();
            if (projectOf != null)
                eligible = eligible.Where(g => !HasMultipleProjects(g, projectOf)).ToList();

            var suggestions = new List<PlanAssociation>();
            foreach (var byTitle in eligible.GroupBy(g => (g.First().PlannerId ?? "") + "\u001F" +
                (projectOf == null ? g.First().Title : (projectOf(g.First()) ?? "") + "\u001F" + g.First().Title), StringComparer.Ordinal))
            {
                if (byTitle.Count() < 2) continue;
                string title = byTitle.First().First().Title;
                var keys = byTitle.ToDictionary(g => g.Key, g => g.Key, StringComparer.Ordinal);
                // 以真正重复的事项连接轮次。相同任务名下互不相干的清单分别给出。
                var repeats = byTitle.SelectMany(g => g.Where(inScope.Contains).SelectMany(e => e.Items)
                    .Where(i => i.Included).Select(i => new { Group = g.Key, Item = i }))
                    .GroupBy(p => p.Item.Key, StringComparer.Ordinal)
                    .Where(g => g.Select(p => p.Group).Distinct(StringComparer.Ordinal).Skip(1).Any()).ToList();
                foreach (var repeat in repeats)
                {
                    string first = Find(keys, repeat.First().Group);
                    foreach (var item in repeat) keys[Find(keys, item.Group)] = first;
                }
                var labels = repeats.ToLookup(g => Find(keys, g.First().Group), g => g.Last().Item.Text, StringComparer.Ordinal);
                foreach (var cluster in byTitle.GroupBy(g => Find(keys, g.Key), StringComparer.Ordinal).Where(g => g.Count() > 1))
                    suggestions.Add(new PlanAssociation(title, cluster.ToArray(), labels[cluster.Key]
                        .Distinct(StringComparer.Ordinal).OrderBy(s => s, StringComparer.Ordinal).ToArray()));
            }
            return suggestions.OrderBy(s => s.Rounds[0].Started).ThenBy(s => s.Title, StringComparer.Ordinal).ToList();
        }

        internal static bool HasMultipleProjects(IEnumerable<TaskEntry> group, Func<TaskEntry, string> projectOf)
        {
            if (group == null || projectOf == null) return false;
            string first = null;
            bool hasFirst = false;
            foreach (var e in group)
            {
                if (e == null) continue;
                string p = projectOf(e) ?? "";
                if (!hasFirst) { first = p; hasFirst = true; }
                else if (!String.Equals(first, p, StringComparison.Ordinal)) return true;
            }
            return false;
        }

        static string Find(Dictionary<string, string> keys, string key)
        {
            string root = key;
            while (keys[root] != root) root = keys[root];
            while (keys[key] != key)
            {
                string next = keys[key];
                keys[key] = root;
                key = next;
            }
            return root;
        }
    }
}
