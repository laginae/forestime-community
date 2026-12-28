// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Text;

namespace Forestime
{
    [DataContract]
    public sealed class DiaryEntry
    {
        [DataMember]
        public string Best, Improve, Priority;
        [DataMember(EmitDefaultValue=false)] public int PriorityStatus, PracticeStatus;
        internal static readonly string[] PriorityLabels = { "未核对", "已完成", "有进展", "已顺延", "已取消" };
        internal static readonly string[] PracticeLabels = { "未核对", "已实践", "准备尝试", "已暂缓" };
        internal string PriorityLabelsText { get { return PriorityLabels[PriorityStatus >= 0 && PriorityStatus < PriorityLabels.Length ? PriorityStatus : 0]; } }
        internal string PracticeLabelsText { get { return PracticeLabels[PracticeStatus >= 0 && PracticeStatus < PracticeLabels.Length ? PracticeStatus : 0]; } }
        internal string Feedback
        {
            get
            {
                var parts = new List<string>();
                if (PriorityStatus > 0 && !String.IsNullOrWhiteSpace(Priority)) parts.Add("重点" + PriorityLabelsText);
                if (PracticeStatus > 0 && !String.IsNullOrWhiteSpace(Improve)) parts.Add("改进" + PracticeLabelsText);
                return String.Join(" · ", parts);
            }
        }
        internal bool HasText
        {
            get
            {
                return Values().Any(s => !String.IsNullOrWhiteSpace(s));
            }
        }

        internal string[] Values()
        {
            return new[]
            {
                Best ?? "",
                Improve ?? "",
                Priority ?? ""
            };
        }
    }

    [DataContract]
    public sealed class DiaryPrompt
    {
        [DataMember]
        public bool Started, Skipped;
        [DataMember]
        public long DueUtc;
        [DataMember(EmitDefaultValue = false)]
        public DiaryEntry Draft;
    }

    [DataContract]
    public sealed class DiaryBook
    {
        [DataMember]
        public Dictionary<string, DiaryEntry> Entries = new Dictionary<string, DiaryEntry>();
        [DataMember]
        public Dictionary<string, DiaryPrompt> Prompts = new Dictionary<string, DiaryPrompt>();
        internal static readonly string[] Questions =
        {
            "昨天完成的最重要或感恩的事",
            "昨天发现可以改进的地方",
            "今天最重要的事"
        };
        internal DiaryPrompt For(string day)
        {
            DiaryPrompt p;
            if (!Prompts.TryGetValue(day, out p))
                Prompts[day] = p = new DiaryPrompt();
            return p;
        }

        internal bool WorkStarted(string day, DateTime utc)
        {
            if (Entries.ContainsKey(day))
                return false;
            var p = For(day);
            if (p.Started || p.Skipped)
                return false;
            p.Started = true;
            p.DueUtc = utc.Ticks;
            return true;
        }

        internal DiaryEntry Draft(string day)
        {
            DiaryPrompt p;
            return Prompts.TryGetValue(day, out p) ? p.Draft : null;
        }

        internal DiaryEntry TextFor(string day)
        {
            DiaryEntry saved;
            Entries.TryGetValue(day, out saved);
            return Draft(day) ?? saved ?? new DiaryEntry();
        }

        internal void SetDraft(string day, DiaryEntry value)
        {
            DiaryEntry saved;
            bool different = Entries.TryGetValue(day, out saved)
                ? !saved.Values().SequenceEqual(value.Values()) : value.HasText;
            if (different) For(day).Draft = value;
            else DiscardDraft(day);
        }

        internal void DiscardDraft(string day)
        {
            DiaryPrompt p;
            if (!Prompts.TryGetValue(day, out p)) return;
            p.Draft = null;
            if (!p.Started && !p.Skipped && p.DueUtc == 0) Prompts.Remove(day);
        }

        internal IEnumerable<string> RecordedDays()
        {
            return Entries.Keys.Concat(Prompts.Where(p => p.Value.Started || p.Value.Skipped || p.Value.Draft != null).Select(p => p.Key)).Distinct(StringComparer.Ordinal);
        }

        internal string NextDue(DateTime utc, string exceptDay = null)
        {
            return Prompts.Where(p => p.Key != exceptDay && p.Value.Started && !p.Value.Skipped && p.Value.DueUtc <= utc.Ticks && !Entries.ContainsKey(p.Key)).OrderBy(p => p.Value.DueUtc).ThenBy(p => p.Key, StringComparer.Ordinal).Select(p => p.Key).FirstOrDefault();
        }

        internal void Finish(string day, DiaryEntry entry)
        {
            if (!entry.HasText)
                throw new ArgumentException("可以先写其中一行，或选择延后。");
            DiaryEntry previous;
            if (Entries.TryGetValue(day,out previous))
            {
                if (previous.Priority == entry.Priority) entry.PriorityStatus = previous.PriorityStatus;
                if (previous.Improve == entry.Improve) entry.PracticeStatus = previous.PracticeStatus;
            }
            Entries[day] = entry;
            Prompts.Remove(day);
        }

        internal void Defer(string day, DateTime utc)
        {
            var p = For(day);
            p.Started = true;
            p.Skipped = false;
            p.DueUtc = utc.AddHours(1).Ticks;
        }

        internal string ForReportDay(DateTime target, DateTime through)
        {
            var lines = new List<string>();
            DiaryEntry entry;
            if (Entries.TryGetValue(LocalFiles.Day(target), out entry))
            {
                AddReportLine(lines, target, "为报告日写下的计划", entry.Priority);
                if (entry.PriorityStatus > 0 && !String.IsNullOrWhiteSpace(entry.Priority))
                    AddReportLine(lines, target, "本人核对重点", entry.PriorityLabelsText);
            }
            if (target < through && Entries.TryGetValue(LocalFiles.Day(target.AddDays(1)), out entry))
            {
                AddReportLine(lines, target.AddDays(1), "次日回看报告日 · 完成或感恩", entry.Best);
                AddReportLine(lines, target.AddDays(1), "次日回看报告日 · 可改进", entry.Improve);
            }
            return String.Join(Environment.NewLine, lines);
        }

        static void AddReportLine(List<string> lines, DateTime date, string title, string value)
        {
            if (String.IsNullOrWhiteSpace(value)) return;
            string text = value.Trim();
            int limit = Math.Min(650, text.Length);
            if (limit < text.Length && Char.IsHighSurrogate(text[limit - 1])) limit--;
            lines.Add(LocalFiles.Day(date) + " " + title + "：" + text.Substring(0, limit) + (limit < text.Length ? "…" : ""));
        }

        internal List<KeyValuePair<string,DiaryEntry>> ReviewDays(DateTime start, DateTime end)
        {
            string first = LocalFiles.Day(start), last = LocalFiles.Day(end);
            return Entries.Where(p => String.CompareOrdinal(first,p.Key) <= 0 && String.CompareOrdinal(p.Key,last) <= 0)
                .OrderBy(p => p.Key,StringComparer.Ordinal).ToList();
        }
        internal static string ReviewSummary(List<KeyValuePair<string,DiaryEntry>> days)
        {
            var goals = days.Select(p=>p.Value).Where(e=>!String.IsNullOrWhiteSpace(e.Priority)).ToList();
            var improvements = days.Select(p=>p.Value).Where(e=>!String.IsNullOrWhiteSpace(e.Improve)).ToList();
            var repeated = goals.Where(e=>e.PriorityStatus == 3).GroupBy(e=>e.Priority.Trim(), StringComparer.Ordinal)
                .Where(g=>g.Count()>=2).ToList();
            string text = "每日重点 " + goals.Count + " 项 · 已完成 " + goals.Count(e=>e.PriorityStatus == 1) +
                " · 有进展 " + goals.Count(e=>e.PriorityStatus == 2) + " · 顺延 " + goals.Count(e=>e.PriorityStatus == 3) +
                " · 取消 " + goals.Count(e=>e.PriorityStatus == 4) + " · 未核对 " + goals.Count(e=>e.PriorityStatus == 0) +
                Environment.NewLine + "改进建议 " + improvements.Count + " 条 · 已实践 " + improvements.Count(e=>e.PracticeStatus == 1) +
                " · 准备尝试 " + improvements.Count(e=>e.PracticeStatus == 2) + " · 暂缓 " + improvements.Count(e=>e.PracticeStatus == 3) +
                " · 未核对 " + improvements.Count(e=>e.PracticeStatus == 0);
            foreach (var group in repeated)
                text += Environment.NewLine + "同名重点顺延 " + group.Count() + " 次 · " + group.Key;
            return text;
        }

        internal string Range(string from, string until, bool forModel)
        {
            var result = new StringBuilder();
            foreach (var pair in Entries.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                if (String.CompareOrdinal(pair.Key, from) < 0 || String.CompareOrdinal(pair.Key, until) > 0)
                    continue;
                result.AppendLine("## " + pair.Key).AppendLine();
                string[] values = pair.Value.Values();
                for (int i = 0; i < values.Length; i++)
                {
                    string value = values[i].Trim();
                    if (forModel && value.Length > 240)
                    {
                        int end = Char.IsHighSurrogate(value[239]) ? 239 : 240;
                        value = value.Substring(0, end) + "…（节选）";
                    }

                    result.AppendLine("**" + Questions[i] + "**").AppendLine(value.Length == 0 ? "（未填写）" : value).AppendLine();
                }
                if (pair.Value.Feedback.Length > 0) result.AppendLine("本人核对 · " + pair.Value.Feedback).AppendLine();
            }

            return result.ToString().TrimEnd();
        }
    }
}
