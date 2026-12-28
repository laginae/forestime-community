// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Runtime.Serialization;

namespace Forestime
{
    public enum ReminderRepeat
    {
        AtDate,
        AfterMinutes,
        Daily,
        Weekdays,
        Weekly
    }

    [DataContract]
    public sealed class ExtraReminder
    {
        [DataMember]
        public string Id, Text, Token;
        [DataMember]
        public ReminderRepeat Repeat;
        [DataMember]
        public long FirstUtc;
        [DataMember]
        public int Minute, WeekMask;
        [DataMember]
        public bool Enabled;
        internal static readonly string[] Names =
        {
            "某天几点",
            "多少分钟后",
            "每天",
            "工作日",
            "每周指定星期"
        };
        internal bool Repeats
        {
            get
            {
                return Repeat >= ReminderRepeat.Daily;
            }
        }

        internal long Following(DateTime after, TimeZoneInfo zone)
        {
            if (!Repeats)
                return 0;
            DateTime local = TimeZoneInfo.ConvertTimeFromUtc(after, zone).Date;
            for (int i = 0; i <= 7; i++)
            {
                DateTime day = local.AddDays(i);
                int weekday = ((int)day.DayOfWeek + 6) % 7;
                if (Repeat == ReminderRepeat.Weekdays && weekday >= 5)
                    continue;
                if (Repeat == ReminderRepeat.Weekly && (WeekMask & (1 << weekday)) == 0)
                    continue;
                DateTime candidate = ToUtc(day.AddMinutes(Minute), zone);
                if (candidate > after)
                    return candidate.Ticks;
            }

            throw new ArgumentException("请至少选择一个星期。");
        }

        internal static DateTime ToUtc(DateTime wall, TimeZoneInfo zone)
        {
            wall = DateTime.SpecifyKind(wall, DateTimeKind.Unspecified);
            while (zone.IsInvalidTime(wall))
                wall = wall.AddMinutes(1);
            if (zone.IsAmbiguousTime(wall))
                return new DateTimeOffset(wall, zone.GetAmbiguousTimeOffsets(wall).Max()).UtcDateTime;
            return TimeZoneInfo.ConvertTimeToUtc(wall, zone);
        }

        internal static ExtraReminder Create(string text, ReminderRepeat repeat, DateTime date, int minute, int mask, int delay, DateTime now, TimeZoneInfo zone, string id)
        {
            if (String.IsNullOrWhiteSpace(text))
                throw new ArgumentException("请填写要提醒的事项。");
            if (minute < 0 || minute >= 1440 || !Enum.IsDefined(typeof(ReminderRepeat), repeat))
                throw new ArgumentException("时间格式应为 09:30。");
            if (repeat == ReminderRepeat.Weekly && (mask & 127) == 0)
                throw new ArgumentException("请至少选择一个星期。");
            var rule = new ExtraReminder
            {
                Id = id ?? Guid.NewGuid().ToString("N"),
                Text = text.Trim(),
                Token = Guid.NewGuid().ToString("N"),
                Repeat = repeat,
                Minute = minute,
                WeekMask = mask & 127,
                Enabled = true
            };
            if (repeat == ReminderRepeat.AfterMinutes)
            {
                if (delay < 1 || delay > 525600)
                    throw new ArgumentException("请输入 1 至 525600 之间的分钟数。");
                rule.FirstUtc = now.AddMinutes(delay).Ticks;
            }
            else if (repeat == ReminderRepeat.AtDate)
                rule.FirstUtc = ToUtc(date.Date.AddMinutes(minute), zone).Ticks;
            else
                rule.FirstUtc = rule.Following(now, zone);
            if (rule.FirstUtc <= now.Ticks)
                throw new ArgumentException("请选择未来的提醒时间。");
            return rule;
        }

        public override string ToString()
        {
            return Text + "  ·  " + (Enabled ? Names[(int)Repeat] : "已停用");
        }
    }

    [DataContract]
    public sealed class ReminderOccurrence
    {
        [DataMember]
        public string Id, Rule, Text;
        [DataMember]
        public long Due, ShowAt;
        [DataMember]
        public bool Done;
        public override string ToString()
        {
            return new DateTime(Due, DateTimeKind.Utc).ToLocalTime().ToString("M月d日 HH:mm") + "  ·  " + Text;
        }
    }

    [DataContract]
    public sealed class ReminderOwner
    {
        [DataMember]
        public string Device, Term;
        [DataMember]
        public long FromUtc;
        [DataMember]
        public List<ReminderOccurrence> Carry;
    }

    [DataContract]
    public sealed class HandoffRequest
    {
        [DataMember]
        public string Rule, Term, Target;
    }

    [DataContract]
    public sealed class ReminderCursor
    {
        [DataMember]
        public string Revision, Term;
        [DataMember]
        public long Next;
    }

    [DataContract]
    public sealed class ReminderBook
    {
        [DataMember]
        public Dictionary<string, ExtraReminder> Rules = new Dictionary<string, ExtraReminder>();
        [DataMember]
        public Dictionary<string, ReminderOwner> Owners = new Dictionary<string, ReminderOwner>();
        [DataMember]
        public Dictionary<string, HandoffRequest> Requests = new Dictionary<string, HandoffRequest>();
        [DataMember]
        public Dictionary<string, ReminderCursor> Cursors = new Dictionary<string, ReminderCursor>();
        [DataMember]
        public Dictionary<string, ReminderOccurrence> Occurrences = new Dictionary<string, ReminderOccurrence>();
        internal void Put(ExtraReminder rule, string device)
        {
            if (!Owners.ContainsKey(rule.Id))
                Owners[rule.Id] = new ReminderOwner
                {
                    Device = device,
                    Term = Guid.NewGuid().ToString("N")
                };
            Rules[rule.Id] = rule;
        }

        internal void Remove(string id)
        {
            Rules.Remove(id);
            Owners.Remove(id);
            Cursors.Remove(id);
            foreach (var key in Requests.Where(x => x.Value.Rule == id).Select(x => x.Key).ToList())
                Requests.Remove(key);
            foreach (var occurrence in Occurrences.Values.Where(x => x.Rule == id))
                occurrence.Done = true;
        }

        internal void Ask(string id, string device)
        {
            var owner = Owners[id];
            if (owner.Device != device)
                Requests[id + "." + device] = new HandoffRequest
                {
                    Rule = id,
                    Term = owner.Term,
                    Target = device
                };
        }

        internal bool Transfer(string device, DateTime now)
        {
            bool changed = false;
            foreach (var item in Requests.OrderBy(x => x.Key, StringComparer.Ordinal).ToArray())
            {
                var request = item.Value;
                ReminderOwner owner;
                if (!Owners.TryGetValue(request.Rule, out owner) || owner.Term != request.Term)
                {
                    Requests.Remove(item.Key);
                    changed = true;
                    continue;
                }

                if (owner.Device != device)
                    continue;
                ReminderCursor backlog;
                if (Rules.ContainsKey(request.Rule) && Rules[request.Rule].Enabled && Cursors.TryGetValue(request.Rule, out backlog) &&
                    backlog.Next > 0 && backlog.Next <= now.Ticks) continue;
                var pending = Occurrences.Values.Where(x => x.Rule == request.Rule && !x.Done).ToList();
                Owners[request.Rule] = new ReminderOwner
                {
                    Device = request.Target,
                    Term = Guid.NewGuid().ToString("N"),
                    FromUtc = now.Ticks,
                    Carry = LocalFiles.Parse<List<ReminderOccurrence>>(LocalFiles.Json(pending))
                };
                foreach (var row in pending)
                    row.Done = true;
                Requests.Remove(item.Key);
                changed = true;
            }

            return changed;
        }

        internal bool Advance(string device, DateTime now, TimeZoneInfo zone)
        {
            bool changed = false;
            foreach (var rule in Rules.Values)
            {
                ReminderOwner owner;
                if (!Owners.TryGetValue(rule.Id, out owner) || owner.Device != device || !rule.Enabled)
                    continue;
                ReminderCursor cursor;
                if (!Cursors.TryGetValue(rule.Id, out cursor) || cursor.Term != owner.Term || cursor.Revision != rule.Token)
                {
                    bool transferred = cursor == null || cursor.Term != owner.Term;
                    long first = rule.FirstUtc;
                    if (first <= owner.FromUtc)
                        first = rule.Following(new DateTime(owner.FromUtc, DateTimeKind.Utc), zone);
                    Cursors[rule.Id] = cursor = new ReminderCursor
                    {
                        Term = owner.Term,
                        Revision = rule.Token,
                        Next = first
                    };
                    if (transferred && owner.Carry != null)
                        foreach (var carried in owner.Carry)
                            Occurrences[carried.Id] = LocalFiles.Parse<ReminderOccurrence>(LocalFiles.Json(carried));
                    changed = true;
                }

                int count = 0;
                while (cursor.Next > 0 && cursor.Next <= now.Ticks && count++ < 366)
                {
                    string key = rule.Id + "." + rule.Token + "." + cursor.Next.ToString(CultureInfo.InvariantCulture);
                    if (!Occurrences.ContainsKey(key))
                        Occurrences[key] = new ReminderOccurrence
                        {
                            Id = key,
                            Rule = rule.Id,
                            Text = rule.Text,
                            Due = cursor.Next,
                            ShowAt = cursor.Next
                        };
                    cursor.Next = rule.Following(new DateTime(cursor.Next, DateTimeKind.Utc), zone);
                    changed = true;
                }
            }

            return changed;
        }

        internal List<ReminderOccurrence> Due(string device, DateTime utc)
        {
            return Occurrences.Values.Where(o => !o.Done && o.ShowAt <= utc.Ticks && Rules.ContainsKey(o.Rule) && Rules[o.Rule].Enabled && Owners.ContainsKey(o.Rule) && Owners[o.Rule].Device == device).OrderBy(o => o.Due).ThenBy(o => o.Id, StringComparer.Ordinal).ToList();
        }

        internal long NextOnDevice(string device, DateTime now, TimeZoneInfo zone)
        {
            long next = long.MaxValue;
            foreach (var rule in Rules.Values)
            {
                ReminderOwner owner;
                ReminderCursor cursor;
                if (!rule.Enabled || !Owners.TryGetValue(rule.Id, out owner) || owner.Device != device) continue;
                bool current = Cursors.TryGetValue(rule.Id, out cursor) && cursor.Term == owner.Term && cursor.Revision == rule.Token;
                long when = current ? cursor.Next : rule.FirstUtc > owner.FromUtc ? rule.FirstUtc :
                    rule.Following(new DateTime(owner.FromUtc, DateTimeKind.Utc), zone);
                if (when > 0) next = Math.Min(next, when);
                if (!current && (cursor == null || cursor.Term != owner.Term) && owner.Carry != null)
                    foreach (var carried in owner.Carry.Where(o => !o.Done)) next = Math.Min(next, carried.ShowAt);
            }
            foreach (var item in Occurrences.Values)
            {
                ExtraReminder rule;
                ReminderOwner owner;
                if (!item.Done && Rules.TryGetValue(item.Rule, out rule) && rule.Enabled &&
                    Owners.TryGetValue(item.Rule, out owner) && owner.Device == device)
                    next = Math.Min(next, item.ShowAt);
            }
            return next == long.MaxValue ? 0 : next;
        }
    }
}
