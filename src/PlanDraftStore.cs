// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Security.Cryptography;

namespace Forestime
{
    // 与 SavedState、同步、迁移和日志分开。仅白名单字段进入用户明确暂存的一份副本。
    [DataContract]
    internal sealed class PlanDraftRecord
    {
        [DataContract]
        internal sealed class Row
        {
            [DataMember] internal string Title,Start,End;
            [DataMember] internal int Minutes,Category;
            [DataMember] internal bool Priority;
            [DataMember] internal string[] Steps;
            internal static Row Take(ProposedWork p)
            {
                return new Row{Title=p.title,Start=p.start,End=p.due,Minutes=p.minutes,Category=p.category,
                    Priority=p.important,Steps=(p.steps??new string[0]).ToArray()};
            }
            internal ProposedWork Item()
            {
                return new ProposedWork{title=Title,start=Start,due=End,minutes=Minutes,category=Category,
                    important=Priority,steps=Steps.ToArray(),Selected=true};
            }
        }
        [DataMember] internal int Version=1,Minutes,Session;
        [DataMember] internal string Scope,From,To,Parent,ParentStamp,Project;
        [DataMember] internal long Saved,Expires;
        [DataMember] internal bool Weekdays,FromJournal,FromProject;
        [DataMember] internal Row[] Rows;
        internal bool Valid()
        {
            if(Version!=1||String.IsNullOrWhiteSpace(Scope)||Minutes<5||Minutes>1440||Session<1||Session>1440||
               Rows==null||Rows.Length==0||Rows.Length>12||Saved<=0||Saved>=Expires||Expires>DateTime.MaxValue.Ticks||
               Expires-Saved>TimeSpan.FromDays(30).Ticks||!LocalFiles.IsDay(From)||!LocalFiles.IsDay(To)||
               (Parent!=null&&(!CloudData.GuidKey(Parent)||String.IsNullOrWhiteSpace(ParentStamp)))||
               (Project!=null&&!CloudData.GuidKey(Project)))return false;
            var first=PlanPeriod.Parse(From).Value;var last=PlanPeriod.Parse(To).Value;
            if(first<PlanPeriod.First||last>PlanPeriod.Last||last<first||(last-first).Days>365)return false;
            if(Weekdays&&Enumerable.Range(0,(last-first).Days+1).All(i=>first.AddDays(i).DayOfWeek==DayOfWeek.Saturday||first.AddDays(i).DayOfWeek==DayOfWeek.Sunday))return false;
            foreach(var r in Rows){
                if(r==null||String.IsNullOrWhiteSpace(r.Title)||r.Title.Length>TaskNotebook.NameLimit||r.Title.Any(Char.IsControl)||
                   !LocalFiles.IsDay(r.Start)||!LocalFiles.IsDay(r.End)||PlanPeriod.Parse(r.Start)<PlanPeriod.First||
                   PlanPeriod.Parse(r.End)>PlanPeriod.Last||PlanPeriod.Parse(r.Start)>PlanPeriod.Parse(r.End)||
                   r.Category<0||r.Category>=WorkStatistics.CategoryNames.Length||r.Minutes<1||r.Minutes>1440||
                   r.Steps==null||r.Steps.Any(s=>String.IsNullOrWhiteSpace(s)||s.IndexOfAny(new[]{'\n','\r'})>=0)||
                   r.Steps.Sum(s=>(long)s.Length+2)>TaskNotebook.PlanLimit+2)return false;
            }
            return true;
        }
    }

    internal sealed class PlanDraftStore
    {
        readonly string file,scope;
        const int Limit=256*1024;
        internal PlanDraftStore(string directory,string identity)
        {
            scope=identity;
            file=Path.Combine(directory,"plan-draft-"+scope+".protected");
        }
        internal static string ScopeOf(SavedState state)
        {
            return LocalFiles.Hash("plan-v1\n"+state.Work.ReviewId+"\n"+(state.Cloud.Email??"").Trim().ToUpperInvariant());
        }
        internal bool Exists{get{return File.Exists(file);}}
        void CheckFile()
        {
            if(Exists&&(File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0)throw new IOException();
        }
        internal void Clear(){CheckFile();File.Delete(file);}
        internal void Write(PlanDraftRecord record)
        {
            CheckFile();
            if(!record.Valid()||record.Scope!=scope)throw new InvalidDataException();
            string text=LocalFiles.Json(record);
            if(PlanDialogue.ContainsCredential(text))throw new InvalidDataException();
            byte[] plain=LocalFiles.Utf8.GetBytes(text);
            try{
                if(plain.Length>Limit-2048)throw new InvalidDataException();
                byte[] protectedBytes=ProtectedData.Protect(plain,LocalFiles.Utf8.GetBytes(scope),DataProtectionScope.CurrentUser);
                if(protectedBytes.Length>Limit)throw new InvalidDataException();
                LocalFiles.Atomic(file,protectedBytes);
            }finally{Array.Clear(plain,0,plain.Length);}
        }
        internal PlanDraftRecord Read(DateTime nowUtc)
        {
            if(!Exists)return null;
            CheckFile();
            if(new FileInfo(file).Length>Limit)throw new InvalidDataException();
            byte[] plain=ProtectedData.Unprotect(File.ReadAllBytes(file),LocalFiles.Utf8.GetBytes(scope),DataProtectionScope.CurrentUser);
            try{
                var record=LocalFiles.Parse<PlanDraftRecord>(LocalFiles.Utf8.GetString(plain));
                if(record==null||record.Scope!=scope||!record.Valid())throw new InvalidDataException();
                if(record.Expires<=nowUtc.Ticks){Clear();return null;}
                return record;
            }finally{Array.Clear(plain,0,plain.Length);}
        }
        internal static DateTime CleanExpired(string directory,DateTime utc)
        {
            DateTime next=DateTime.MaxValue;
            try{
                if(!Directory.Exists(directory))return next;
                foreach(var path in Directory.EnumerateFiles(directory,"plan-draft-*.protected")){
                    var name=Path.GetFileNameWithoutExtension(path);
                    if(name.Length!=75||!name.StartsWith("plan-draft-",StringComparison.Ordinal))continue;
                    string token=name.Substring(11);
                    if(!token.All(c=>c>='0'&&c<='9'||c>='a'&&c<='f'))continue;
                    try{
                        var saved=new PlanDraftStore(directory,token).Read(utc);
                        if(saved!=null&&saved.Expires<next.Ticks)next=new DateTime(saved.Expires,DateTimeKind.Utc);
                    }catch{
                        // 其它 Windows 账户的副本、损坏或占用中的文件只在用户点删除后处理。
                        if(next>utc.AddHours(1))next=utc.AddHours(1);
                    }
                }
            }catch(IOException){next=utc.AddMinutes(1);}catch(UnauthorizedAccessException){next=utc.AddMinutes(1);}
            return next;
        }
    }
}
