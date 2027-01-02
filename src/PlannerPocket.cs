// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.Serialization;
using System.Windows.Controls;

namespace Forestime
{
    [DataContract]
    internal sealed class PlanReturn
    {
        [DataMember(IsRequired=true)] internal int Version { get; set; }
        [DataMember(IsRequired=true)] internal List<PocketEdit> Changes { get; set; }
    }
    [DataContract]
    internal sealed class PocketEdit
    {
        [DataMember(IsRequired=true)] internal string Id { get; set; }
        [DataMember(IsRequired=true)] internal string Stamp { get; set; }
        [DataMember(IsRequired=true)] internal string Title { get; set; }
        [DataMember(IsRequired=true)] internal string Begin { get; set; }
        [DataMember(IsRequired=true)] internal string Due { get; set; }
        [DataMember(IsRequired=true)] internal bool Priority { get; set; }
        [DataMember(IsRequired=true)] internal bool Done { get; set; }
        internal ScheduledPlan Prepare(ScheduledPlan original)
        {
            if(original==null || Stamp!=LocalFiles.Hash(LocalFiles.Json(original)))return null;
            if (String.IsNullOrWhiteSpace(Title) || Title.Length>TaskNotebook.NameLimit || Title.Any(Char.IsControl) ||
                (Begin==null)!=(Due==null) || Begin!=null && (!LocalFiles.IsDay(Begin)||!LocalFiles.IsDay(Due)))
                throw new InvalidDataException();
            var updated=original.Copy();
            updated.Title=Title.Trim();
            updated.Priority=Priority;
            if (Done!=updated.Done)updated.Completed=Done?LocalFiles.Day(DateTime.Today):null;
            updated.Schedule(PlanPeriod.Parse(Begin),PlanPeriod.Parse(Due));
            if(!updated.Valid())throw new InvalidDataException();
            return updated;
        }
    }

    public sealed partial class DesktopController
    {
        byte[] PocketPage(List<PlanSummary> rows,bool projects)
        {
            if(rows.Count>2000)throw new InvalidOperationException(L("请筛选到 2,000 项以内。","Filter to 2,000 plans first."));
            var data=new { English=LanguageEnglish, Rows=rows.Select(s=>new {
                s.Plan.Id,Stamp=LocalFiles.Hash(LocalFiles.Json(s.Plan)), s.Plan.Title, s.Plan.Begin, s.Plan.Due,
                s.Plan.Done,s.Plan.Priority,s.Plan.Milestone, Project=projects?ProjectDisplayName(s.Plan.ProjectId):"",
                Spent=L("已投入 ","Logged ")+Spent(s.Ticks),
                Steps=s.Steps.Select(step=>(step.Done?"✓  ":"○  ")+step.Text).ToArray()
            }).ToArray() };
            string payload=new System.Web.Script.Serialization.JavaScriptSerializer{MaxJsonLength=8*1024*1024}.Serialize(data);
            using(var file=Assembly.GetExecutingAssembly().GetManifestResourceStream("Forestime.PlanPocket.html"))
            using(var reader=new StreamReader(file,LocalFiles.Utf8))
                return LocalFiles.Utf8.GetBytes(reader.ReadToEnd().Replace("FORESTIME_PAYLOAD",
                    Convert.ToBase64String(LocalFiles.Utf8.GetBytes(payload))));
        }

        void ImportPocket(ToolPane pane)
        {
            var open=new Microsoft.Win32.OpenFileDialog { Title=L("选择手机修改文件","Choose edits file"), Filter="Forestime (*.json)|*.json" };
            if(open.ShowDialog(pane.View)!=true)return;
            try
            {
                if(new FileInfo(open.FileName).Length>4*1024*1024)throw new InvalidDataException();
                string raw=File.ReadAllText(open.FileName,LocalFiles.Utf8);
                var header=new System.Web.Script.Serialization.JavaScriptSerializer{RecursionLimit=14,MaxJsonLength=4*1024*1024}.DeserializeObject(raw) as Dictionary<string,object>;
                if(header!=null&&header.ContainsKey("Format")){
                    if(!Object.Equals(header["Format"],PocketExchange.ReplyFormat))throw new InvalidDataException();
                    ReviewMobileReturn(raw);
                }else PreviewPocket(raw);
                pane.View.Close();
            }
            catch(Exception) {pane.Status.Text=L("没有应用修改。请选择对应电脑的手机回传文件（2 MB 内）或原版手机修改文件（4 MB 内）。","Nothing changed. Choose matching mobile feedback (2 MB) or legacy edits (4 MB).");}
        }

        void PreviewPocket(string json)
        {
            var data=LocalFiles.Parse<PlanReturn>(json);
            if(data==null || data.Version!=1 || data.Changes==null || data.Changes.Count>2000 ||
                data.Changes.Any(e=>e==null || !CloudData.GuidKey(e.Id)) ||
                data.Changes.Select(e=>e.Id).Distinct().Count()!=data.Changes.Count)throw new InvalidDataException();
            var choices=new Dictionary<CheckBox,PocketEdit>();
            var preview=new ToolPane(window,L("核对手机修改","Review mobile edits"),570,610);
            int skipped=0;
            foreach(var edit in data.Changes)
            {
                var old=settings.Planner.Find(edit.Id);
                var next=edit.Prepare(old);
                if(next==null){skipped++;continue;}
                Func<ScheduledPlan,string> label=p=>(p.Priority?"★ ":"")+(p.Done?"✓ ":"")+p.Title+"   ·   "+PlanDates(p,true);
                var check=ToolPane.Check(preview.Body,"",false);
                var text=ToolPane.Label(label(old)+"\n→   "+label(next),true);
                text.Name="PlannerText";check.Content=text;
                choices.Add(check,edit);
            }
            preview.Status.Text=L("勾选要更新的计划。已跳过本机已改动或找不到的计划 ","Check entries to update. Changed or missing items skipped · ")+skipped;
            preview.Button(preview.Actions,L("应用所选","Apply selected"),delegate {
                var old=new List<ScheduledPlan>();var next=new List<ScheduledPlan>();
                foreach(var pair in choices.Where(c=>c.Key.IsChecked==true))
                {
                    var current=settings.Planner.Find(pair.Value.Id);
                    var updated=pair.Value.Prepare(current);
                    if(updated==null){preview.Status.Text=L("计划刚发生变化，请重新打开预览。","Plans changed. Reopen preview.");return;}
                    old.Add(current);next.Add(updated);
                }
                if(old.Count==0){preview.Status.Text=L("请先勾选。","Select at least one.");return;}
                foreach(var p in next)settings.Planner.Items[p.Id]=p;
                if(!Save(store.Save))
                {
                    foreach(var p in old)settings.Planner.Items[p.Id]=p;
                    preview.Status.Text=L("保存失败，修改已撤回。","Save failed. Rolled back.");return;
                }
                preview.View.Close();
                var stamps=next.Select(p=>LocalFiles.Json(p)).ToArray();
                PlanChanged(L("已更新计划 · ","Plans updated · ")+next.Count,delegate {
                    if(!next.Select(p=>LocalFiles.Json(settings.Planner.Find(p.Id))).SequenceEqual(stamps))
                        throw new ArgumentException(L("计划已更新，无法整批撤销。","Cannot undo after further changes."));
                    foreach(var p in old)settings.Planner.Items[p.Id]=p;
                });
            },true).Name="ApplyPocket";
            preview.Button(preview.Actions,L("取消","Cancel"),preview.View.Close,false);
            PlanPane(preview);
        }
    }
}
