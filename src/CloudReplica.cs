// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Runtime.Serialization;

namespace Forestime
{
    [DataContract]
    public sealed class SyncOptions
    {
        [DataMember]
        public bool Enabled;
        [DataMember]
        public string Email = "", Schedule = "hours", DailyAt = "21:00", Generation = "initial", LastMessage = "";
        [DataMember]
        public int Hours = 1, Failures;
        [DataMember]
        public long LastSuccess, RetryAt;
        [DataMember(EmitDefaultValue=false)]
        public string LastFault;
        [DataMember(EmitDefaultValue=false)]
        public long LastFaultUtc;
        [DataMember(EmitDefaultValue=false)] public int LastReceived, LastApplied, LastPublished;
        [DataMember(EmitDefaultValue=false)] public bool PendingPublish;
        [DataMember]
        public bool HasBackup, HasJoined;
        [DataMember(EmitDefaultValue = false)]
        public string PendingDiary;
        [DataMember]
        public CloudReplica Replica = new CloudReplica();
        [DataMember]
        public Dictionary<string, string> Devices = new Dictionary<string, string>();
        internal long NextDue(DateTime utc, TimeZoneInfo zone)
        {
            if (!Enabled || Schedule == "manual")
                return 0;
            if (RetryAt > 0)
                return RetryAt;
            if (Schedule == "daily")
            {
                TimeSpan time;
                if (!DigestSettings.TryTime(DailyAt, out time))
                    return 0;
                var day = TimeZoneInfo.ConvertTimeFromUtc(utc, zone).Date;
                long today = ExtraReminder.ToUtc(day.Add(time), zone).Ticks;
                if (LastSuccess >= today)
                    return ExtraReminder.ToUtc(day.AddDays(1).Add(time), zone).Ticks;
                if (LastSuccess > 0 && LastSuccess < ExtraReminder.ToUtc(day.AddDays(-1).Add(time), zone).Ticks)
                    return utc.Ticks;
                return today;
            }

            return LastSuccess == 0 ? utc.Ticks : new DateTime(LastSuccess, DateTimeKind.Utc).AddHours(Math.Max(1, Math.Min(168, Hours))).Ticks;
        }
    }

    [DataContract]
    public sealed class CloudRevision
    {
        [DataMember]
        public string Key, Writer, Value;
        [DataMember]
        public Dictionary<string, long> Clock = new Dictionary<string, long>();
        internal string Stamp
        {
            get
            {
                return Writer + "." + Clock[Writer].ToString(CultureInfo.InvariantCulture);
            }
        }

        internal bool Covers(CloudRevision other)
        {
            foreach (var pair in other.Clock)
            {
                long n;
                if (!Clock.TryGetValue(pair.Key, out n) || n < pair.Value)
                    return false;
            }

            return true;
        }
    }

    [DataContract]
    public sealed class CloudReplica
    {
        [DataMember]
        public Dictionary<string, List<CloudRevision>> Rows = new Dictionary<string, List<CloudRevision>>();
        [DataMember]
        public Dictionary<string, string> Applied = new Dictionary<string, string>();
        [DataMember]
        public List<string> ReadBlobs = new List<string>();
        [DataMember]
        public long Sequence;
        internal static string Fingerprint(string value)
        {
            return value == null ? "-" : LocalFiles.Hash(value);
        }

        internal void Accept(CloudRevision revision)
        {
            List<CloudRevision> heads;
            if (!Rows.TryGetValue(revision.Key, out heads))
                Rows[revision.Key] = heads = new List<CloudRevision>();
            if (heads.Any(h => h.Covers(revision)))
                return;
            heads.RemoveAll(h => revision.Covers(h));
            heads.Add(revision);
            heads.Sort((a, b) => String.CompareOrdinal(a.Stamp, b.Stamp));
        }

        internal void Set(string key, string value, string device)
        {
            RecordVersion(key,value,device,null);
        }

        void RecordVersion(string key,string value,string device,IEnumerable<CloudRevision> parents)
        {
            var r = new CloudRevision
            {
                Key = key,
                Writer = device,
                Value = value
            };
            List<CloudRevision> heads;
            if (parents!=null || Rows.TryGetValue(key,out heads))
                foreach (var h in parents??Rows[key])
                    foreach (var p in h.Clock)
                    {
                        long n;
                        if (!r.Clock.TryGetValue(p.Key, out n) || n < p.Value)
                            r.Clock[p.Key] = p.Value;
                    }

            long prev;
            r.Clock.TryGetValue(device, out prev);
            Sequence = Math.Max(DateTime.UtcNow.Ticks, Math.Max(Sequence + 1, prev + 1));
            r.Clock[device] = Sequence;
            Accept(r);
        }

        // 仅当无关联任务除共享标记外完全一致，才视为同一个版本。
        internal static bool ScopeEquivalent(string key,string value,string priorHash)
        {
            if(!key.StartsWith("note/",StringComparison.Ordinal)||value==null||priorHash==null||priorHash=="-")return false;
            var entry=LocalFiles.Parse<TaskEntry>(value);
            if(entry.PlannerId!=null)return false;
            entry.PlanLinkOmitted=!entry.PlanLinkOmitted;
            return Fingerprint(LocalFiles.Json(entry))==priorHash;
        }

        internal void Observe(Dictionary<string, string> current, string device, bool privateOK, ISet<string> adopt, bool plans = true)
        {
            foreach (string key in current.Keys.Concat(Applied.Keys).Distinct().ToArray())
            {
                if (!plans && key.StartsWith("scheduled/", StringComparison.Ordinal)) continue;
                if (!privateOK && CloudData.Private(key))
                    continue;
                string value, old;
                current.TryGetValue(key, out value);
                string hash = Fingerprint(value);
                if (Applied.TryGetValue(key, out old) ? hash == old : value == null || adopt.Contains(key))
                    continue;
                // 未关联的工作切换共享范围时，传输标记会变化。只更新本机基线，
                // 避免把另一端已裁决的冲突重新写回。真正改动正文或解绑仍走版本合并。
                if(ScopeEquivalent(key,value,old))
                {
                    Applied[key]=hash;
                    continue;
                }
                List<CloudRevision> unresolved;
                if (Rows.TryGetValue(key,out unresolved) && unresolved.Select(r=>r.Value).Distinct().Skip(1).Any())
                {
                    // 冲突尚未裁决时，继续写作只推进正在编辑的分支，不替用户确认另一台设备的版本。
                    var parents=unresolved.Where(r=>Fingerprint(r.Value)==old).ToList();
                    RecordVersion(key,value,device,parents);
                }
                else Set(key, value, device);
                Applied[key] = hash;
            }
        }

        internal CloudRevision Winner(string key, string current)
        {
            var heads = Rows[key];
            // 并发编辑先保留当前看到的版本，用户裁决时新版本因果上覆盖双方。
            return heads.FirstOrDefault(h => h.Value == current) ?? heads[0];
        }

        internal IEnumerable<string> Conflicts(bool share)
        {
            var paired = new HashSet<string>();
            if (share) foreach (var p in Rows.Where(p => p.Key.StartsWith("diaryReport/",StringComparison.Ordinal))) {
                string id = p.Key.Substring("diaryReport/".Length);
                List<CloudRevision> ordinary;
                if (p.Value.Any(r=>r.Value!=null) && Rows.TryGetValue("report/"+id,out ordinary) && ordinary.Any(r=>r.Value!=null)) {
                    paired.Add(p.Key); paired.Add("report/"+id);
                    yield return "scope/"+id;
                }
            }
            foreach(var p in Rows)
                if (!paired.Contains(p.Key) && (share || !CloudData.Private(p.Key)) && p.Value.Select(h=>h.Value).Distinct().Skip(1).Any())
                    yield return p.Key;
        }
        internal List<CloudRevision> Versions(string key)
        {
            if (!key.StartsWith("scope/",StringComparison.Ordinal)) return Rows[key];
            string id=key.Substring(6);
            return Rows["report/"+id].Concat(Rows["diaryReport/"+id]).Where(r=>r.Value!=null).ToList();
        }
        internal HashSet<string> Resolve(string key,CloudRevision chosen,string device)
        {
            var affected=new HashSet<string>{chosen.Key};
            Set(chosen.Key,chosen.Value,device);
            if(key.StartsWith("scope/",StringComparison.Ordinal)) {
                string other=(CloudData.Private(chosen.Key)?"report/":"diaryReport/")+key.Substring(6);
                Set(other,null,device); affected.Add(other);
            }
            return affected;
        }

        internal void DropPrivate()
        {
            foreach (string key in Rows.Keys.Concat(Applied.Keys).Where(CloudData.Private).Distinct().ToArray())
            {
                Rows.Remove(key);
                Applied.Remove(key);
            }

            ReadBlobs.RemoveAll(k => k.StartsWith("j/", StringComparison.Ordinal));
        }
    }
}
