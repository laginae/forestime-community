// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Collections.Generic;
using System.IO;
using System.Globalization;
using System.Text;

namespace Forestime
{
    // 不把内容写入检查清单。用固定编号匹配原轮次，标题相同的任务不可互相替代。
    internal sealed class MigrationCheck
    {
        internal int Found, Changed, Missing, Unknown, Legacy, LinkedReports, MissingParent, MissingPrerequisite;
        internal string Index;
        internal static MigrationCheck Read(SavedState state)
        {
            var c=new MigrationCheck();
            var entries=(state.Notebook==null?null:state.Notebook.Entries)??new List<TaskEntry>();
            var byId=entries.Where(n=>n!=null&&!String.IsNullOrEmpty(n.Id)).ToLookup(n=>n.Id,StringComparer.Ordinal);
            var plans=state.Planner==null?null:state.Planner.Items;
            var manifest=new StringBuilder();
            if(plans!=null)foreach(var p in plans.Values.OrderBy(v=>v.Id,StringComparer.Ordinal)){
                if(p.Parent!=null&&!plans.ContainsKey(p.Parent))c.MissingParent++;
                if(p.Requires!=null&&!plans.ContainsKey(p.Requires))c.MissingPrerequisite++;
                manifest.Append("p/").Append(p.Id).Append('/').Append(LocalFiles.Hash(LocalFiles.Json(p))).AppendLine();
            }
            foreach(var row in entries.Where(e=>e!=null).OrderBy(v=>v.Id,StringComparer.Ordinal))
                manifest.Append("n/").Append(row.Id).Append('/').Append(row.PlannerId??"-").AppendLine();
            var reports=state.Digests==null?null:state.Digests.Reports;
            var fingerprints=new Dictionary<string,string>(StringComparer.Ordinal);
            if(reports!=null)foreach(var pair in reports.OrderBy(r=>r.Key,StringComparer.Ordinal)){
                var report=pair.Value;
                if(report==null||String.IsNullOrWhiteSpace(report.Text))continue;
                manifest.Append("r/").Append(pair.Key).Append('/').Append(LocalFiles.Hash(report.Text)).AppendLine();
                if(report.EvidenceVersion==0)c.Legacy++;
                if(report.NumbersOnly||report.Sources==null||report.Sources.Count==0)continue;
                c.LinkedReports++;
                foreach(var source in report.Sources){
                    string id=source==null?null:source.Id;
                    manifest.Append("s/").Append(id??"-").Append('/').Append(source==null?"":source.Signature).AppendLine();
                    if(String.IsNullOrWhiteSpace(id)||byId[id].Count()!=1){c.Missing++;continue;}
                    if(String.IsNullOrEmpty(source.Signature)){c.Unknown++;continue;}
                    string signature;
                    if(!fingerprints.TryGetValue(id,out signature))fingerprints[id]=signature=ReviewEvidence.Fingerprint(byId[id].First());
                    if(source.Signature==signature)c.Found++;else c.Changed++;
                }
            }
            c.Index=LocalFiles.Hash(manifest.ToString());return c;
        }
        internal static void Compare(BackupPreview expected,BackupPreview observed)
        {
            if(expected==null||observed==null||expected.Trees!=observed.Trees||expected.Tasks!=observed.Tasks||
                expected.Plans!=observed.Plans||expected.Links!=observed.Links||expected.MissingLinks!=observed.MissingLinks||
                expected.RestTicks!=observed.RestTicks||expected.WorkTicks!=observed.WorkTicks||
                expected.Reports!=observed.Reports||expected.Ideas!=observed.Ideas||expected.DiaryDays!=observed.DiaryDays||
                expected.FirstDiary!=observed.FirstDiary||expected.LastDiary!=observed.LastDiary||
                expected.Projects!=observed.Projects||expected.ProjectAssignments!=observed.ProjectAssignments||
                expected.IncludesLocalExtensions!=observed.IncludesLocalExtensions||
                expected.Check==null||observed.Check==null||expected.Check.Index!=observed.Check.Index||
                expected.Check.Found!=observed.Check.Found||expected.Check.Missing!=observed.Check.Missing||
                expected.Check.Changed!=observed.Check.Changed||expected.Check.Unknown!=observed.Check.Unknown)
                throw new InvalidDataException("独立副本中的记录、关联、工时或报告引用与预览不符。原档未替换。");
        }
    }
}
