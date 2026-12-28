// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.IO;
using System.Collections.Generic;
using System.Runtime.Serialization;
using System.Windows.Controls;

namespace Forestime
{
    // 只存里程碑、拜访顺序与指向工作树的引用。回答和任务文字不随木签持久化。
    [DataContract]
    internal sealed class SagePaths
    {
        internal static readonly int[] Goals = { 12, 36, 72, 120 };
        [DataMember] public int Version = 1;
        [DataMember] public int Earned;
        [DataMember] public List<int> Guests = new List<int>();
        [DataMember] public List<string[]> Trails = new List<string[]>();
        static string Filename(string directory) { return Path.Combine(directory, "sage-paths.dpapi"); }
        internal static void Clear(string directory) { File.Delete(Filename(directory)); }
        internal static SagePaths Load(string directory, int count)
        {
            var f = Filename(directory);
            var p = File.Exists(f) ? LocalFiles.Parse<SagePaths>(LocalFiles.ReadSecret(f)) : new SagePaths();
            if (p == null || p.Version != 1 || p.Guests == null || p.Trails == null ||
                p.Earned < p.Guests.Count || p.Earned > 4 || p.Guests.Count != p.Trails.Count ||
                p.Guests.Distinct().Count() != p.Guests.Count || p.Guests.Any(i => i < 0 || i > 3) ||
                p.Trails.Any(a => a == null || a.Length != 12 || a.Any(t => t == null || t.Length > 64))) throw new InvalidDataException();
            int level = Goals.Count(v => count >= v);
            if (level > p.Earned) { p.Earned = level; p.Write(directory); }
            return p;
        }
        internal void Write(string directory) { LocalFiles.SaveSecret(Filename(directory), LocalFiles.Json(this)); }
        static string Key(PlantedTree t, int index)
        {
            if (t == null) return "";
            return t.Day + "/" + (t.PlantedUtc > 0 ? "t" + t.PlantedUtc : "i" + index);
        }
        internal bool Open(int id, IList<PlantedTree> forest)
        {
            if (id<0 || id>3 || Guests.Contains(id) || Guests.Count >= Earned) return false;
            int first = Goals[Guests.Count] - 12;
            Trails.Add(Enumerable.Range(first,12).Select(i => i < forest.Count ? Key(forest[i], i) : "").ToArray());
            Guests.Add(id);
            return true;
        }
        internal int[] Route(int person, IList<PlantedTree> forest)
        {
            int slot = Guests.IndexOf(person);
            if (slot < 0) {
                int end = Guests.Count < Earned ? Math.Min(Goals[Guests.Count], forest.Count) : forest.Count;
                int amount = Math.Min(end,12);
                return Enumerable.Range(end-amount,amount).ToArray();
            }
            var ids = Trails[slot];
            var result = new int[12];
            for (int j=0;j<12;j++) {
                int hint=Goals[slot]-12+j;
                if (hint<forest.Count && ids[j]==Key(forest[hint],hint)) { result[j]=hint; continue; }
                result[j]=-1;
                if (!ids[j].Contains("/t")) continue;
                for(int i=0;i<forest.Count;i++) if(Key(forest[i],i)==ids[j]) {result[j]=i;break;}
            }
            return result;
        }
    }

    public sealed partial class DesktopController
    {
        bool SageAvailable(int index)
        {
            var w=walk;
            return w!=null && w.Sages!=null && w.Sages.Guests.Contains(index) && w.SageGuest==index &&
                !w.Failed && w.Ready && w.AtlasSent && w.Catalogue!=null && w.Catalogue.StructureCurrent(settings) &&
                (!w.InBreak || (engine.IsBreak && engine.IsActive && engine.Remaining(DateTime.UtcNow)>0));
        }
        void ClearSageSession(WalkSession s)
        {
            StopSageVoice();
            s.Sages=null;s.SageGuest=-1;
        }
        void SendSagePath(WalkSession s,int person,string action)
        {
            var paths=s.Sages;
            var forest=settings.Work.Trees;
            int[] ids=paths.Route(person,forest);
            var trees=ids.Select(i=>i<0 ? new { index=-1,day="",species=0,category=-1 } :
                new {index=i,day=forest[i].Day,species=forest[i].Species,category=forest[i].Category}).ToArray();
            PostWalk(s,new {kind="sage", action=action, person=person, opened=paths.Guests, earned=paths.Earned,
                revision=s.Revision, total=forest.Count, trees=trees, plan=Notes.Enabled&&!Notes.HidePlan });
        }

        void SageCommand(WalkSession s,string message)
        {
            if(message=="sage|close"){ClearSageSession(s);return;}
            if(message=="sage|settings" && SageAvailable(s.SageGuest)){
                CloseWalk();RestoreAfterWalk();OpenDayDigest(DateTime.Today);
                if(digestWindow!=null)D<TabControl>("DigestTabs").SelectedIndex=2;
                return;
            }
            try {
                var a=message.Split(new[]{'|'},5);
                int rev,person;
                if(a.Length<4||!WalkNumber(a[2],Int32.MaxValue,out rev)||!WalkNumber(a[3],3,out person))return;
                if(s.Catalogue==null||rev!=s.Revision||!s.Catalogue.StructureCurrent(settings))
                    throw new ArgumentException("林地已有变化，请退出后重新打开。");
                var forest=settings.Work.Trees;
                string op=a[1];
                if(op=="show"||op=="enter"){
                    ClearSageSession(s);
                    var paths=SagePaths.Load(store.DirectoryPath,forest.Count);
                    if(op=="enter"&&!paths.Guests.Contains(person)){
                        if(!paths.Open(person,forest))throw new ArgumentException("还没有可用的木签。先去看看庭前的风景吧。");
                        paths.Write(store.DirectoryPath);
                    }
                    s.Sages=paths;s.SageGuest=person;
                    SendSagePath(s,person,op);
                    return;
                }
                if(s.Sages==null||s.SageGuest!=person||a.Length!=5)return;
                if(op=="leaf"){
                    string text=a[4].Trim();
                    if(!SageAvailable(person)||!Notes.Enabled||Notes.HidePlan)throw new ArgumentException("请先开通林径，并在工作记录中启用计划栏。");
                    if(text.Length<1||text.Length>128||text.Any(Char.IsControl))throw new ArgumentException("请写下一件事，限 128 个字。");
                    var draft=CopyRestDraft();
                    string original=(draft.Plan??"").TrimEnd();
                    if(original.Split(new[]{'\r','\n'},StringSplitOptions.RemoveEmptyEntries).Any(q=>q.Trim()==text))
                        throw new ArgumentException("下一项计划里已有这件事。");
                    string plan=original.Length==0?text:original+Environment.NewLine+text;
                    if(plan.Length>TaskNotebook.PlanLimit)throw new ArgumentException("下一项计划已满，请先整理计划。");
                    draft.Plan=plan;draft.PlanEdited=true;
                    var status=new TextBlock();
                    if(!CommitNextDraft(draft,status))throw new ArgumentException(status.Text);
                    RefreshWorkDraftFields();
                    PostWalk(s,new{kind="sage",action="leaf",person=person,revision=s.Revision,text="已追加到下一项计划，原来的内容都保留了。"});
                    return;
                }
                if(op!="card"&&op!="task")return;
                string[] arg=a[4].Split('|');
                int i;
                if(!WalkNumber(arg[0],Int32.MaxValue,out i)||!s.Sages.Route(person,forest).Contains(i))return;
                var linked=new List<string>();
                var proj=EnsureGroveBridge(s).Projection;
                if(i<proj.Trees.Count){
                    var part=proj.Trees[i];
                    if(part.TreeIndex==i && part.Day==forest[i].Day && part.PlantedUtc==forest[i].PlantedUtc){
                       linked.AddRange(part.ContributingTaskIds);linked.Add(part.CompletingTaskId);
                    }
                }
                linked.Add(forest[i].TaskId);
                var entries=Notes.Enabled ? Notes.Entries.Where(n=>n!=null&&!String.IsNullOrEmpty(n.Id)&&linked.Contains(n.Id)&&n.Mode!=TimerMode.Alarm)
                    .OrderBy(n=>n.Started).ToList() : new List<TaskEntry>();
                if(op=="task"){
                    TaskEntry entry=arg.Length==2?entries.FirstOrDefault(n=>LocalFiles.Hash(n.Id)==arg[1]):null;
                    if(entry==null)throw new ArgumentException("工作记录已移除或隐藏。");
                    CloseWalk();OpenNote(entry);RestoreAfterWalk();return;
                }
                var tasks=entries.Select(n=>new{key=LocalFiles.Hash(n.Id),title=n.Title,seconds=n.WorkTicks/TimeSpan.TicksPerSecond}).ToArray();
                PostWalk(s,new{kind="sage",action="card",person=person,revision=s.Revision,index=i,tasks=tasks});
            }
            catch(ArgumentException ex){PostWalk(s,new{kind="sage",action="error",text=ex.Message});}
            catch(Exception){PostWalk(s,new{kind="sage",action="error",text="无法读写这台电脑的问道记录。原存档已保留，请检查目录和 Windows 账户。"});}
        }
    }
}
