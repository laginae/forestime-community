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
        internal static readonly int[] Goals = { 12, 36, 72, 120, 180 };
        internal static int Count { get { return Goals.Length; } }
        const int LegacyCount = 4, PathVersion = 2;
        [DataMember] public int Version = PathVersion;
        [DataMember] public int Earned;
        [DataMember] public List<int> Guests = new List<int>();
        [DataMember] public List<string[]> Trails = new List<string[]>();
        static string Filename(string directory) { return Path.Combine(directory, "sage-paths.dpapi"); }
        internal static void Clear(string directory) { LocalFiles.ForgetSecret(Filename(directory)); }
        // 旧版路径以获得木签的先后顺序记下十二个基点。人物编号与签位无关。
        static bool ValidReference(string value)
        {
            if(value=="")return true; // 历史工时重置后仍可保留空位
            if(value==null||value.Length<13||value.Length>64||value[10]!='/'||
               !LocalFiles.IsDay(value.Substring(0,10)))return false;
            long n;
            return Int64.TryParse(value.Substring(12),System.Globalization.NumberStyles.None,
                System.Globalization.CultureInfo.InvariantCulture,out n) &&
                (value[11]=='t'?n>0&&n<=DateTime.MaxValue.Ticks:value[11]=='i'&&n<=Int32.MaxValue);
        }
        static bool Valid(SagePaths p)
        {
            if(p==null||p.Version!=1&&p.Version!=PathVersion||p.Guests==null||p.Trails==null)return false;
            int limit=p.Version==1?LegacyCount:Count;
            return p.Earned>=p.Guests.Count && p.Earned<=limit && p.Guests.Count==p.Trails.Count &&
                p.Guests.Distinct().Count()==p.Guests.Count && p.Guests.All(i=>i>=0&&i<limit) &&
                p.Trails.All(a=>a!=null&&a.Length==12&&a.All(ValidReference));
        }
        internal static SagePaths Load(string directory, int count)
        {
            var f = Filename(directory);
            var p = File.Exists(f) ? LocalFiles.Parse<SagePaths>(LocalFiles.ReadSecret(f)) : new SagePaths();
            if (!Valid(p)) throw new InvalidDataException();
            // 仅在真正获得新签或选定新居所时写回。单纯浏览不重排旧路径。
            p.Version=PathVersion;
            int level = Goals.Count(v => count >= v);
            if (level > p.Earned) { p.Earned = level; p.Write(directory); }
            return p;
        }
        internal void Write(string directory)
        {
            if(!Valid(this))throw new InvalidDataException();
            LocalFiles.SaveSecret(Filename(directory),LocalFiles.Json(this));
        }
        static string Key(PlantedTree t, int index)
        {
            if (t == null) return "";
            return t.Day + "/" + (t.PlantedUtc > 0 ? "t" + t.PlantedUtc : "i" + index);
        }
        internal bool Open(int id, IList<PlantedTree> forest)
        {
            if (id<0 || id>=Count || Guests.Contains(id) || Guests.Count >= Earned || Guests.Count>=Count) return false;
            int first = Goals[Guests.Count] - 12;
            Trails.Add(Enumerable.Range(first,12).Select(i => i < forest.Count ? Key(forest[i], i) : "").ToArray());
            Guests.Add(id);
            return true;
        }
        internal int[] Route(int person, IList<PlantedTree> forest)
        {
            if(person<0||person>=Count)return new int[0];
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
            return index>=0&&index<SagePaths.Count&&w!=null && w.Sages!=null && w.Sages.Guests.Contains(index) && w.SageGuest==index &&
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
                if(a.Length<4||!WalkNumber(a[2],Int32.MaxValue,out rev)||!WalkNumber(a[3],SagePaths.Count-1,out person))return;
                if(!s.Ready||s.Catalogue==null||rev!=s.Revision||!s.Catalogue.StructureCurrent(settings))
                    throw new ArgumentException(L("林地已有变化，请退出后重新打开。","The forest changed. Reopen it to continue."));
                if(s.InBreak&&(!engine.IsBreak||!engine.IsActive||engine.Remaining(DateTime.UtcNow)<=0))
                    throw new ArgumentException(L("本次休息已结束。","This break has ended."));
                var forest=settings.Work.Trees;
                string op=a[1];
                if(op=="show"||op=="enter"){
                    ClearSageSession(s);
                    var paths=SagePaths.Load(store.DirectoryPath,forest.Count);
                    if(op=="enter"&&!paths.Guests.Contains(person)){
                        if(!paths.Open(person,forest))throw new ArgumentException(L("还没有可用的木签。先去看看庭前的风景吧。","No token available yet. Explore the garden first."));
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
            catch(Exception){PostWalk(s,new{kind="sage",action="error",text=L("无法读写这台电脑的问道记录。原存档已保留，请检查目录和 Windows 账户。","Could not access these paths. The original file was kept. Check the folder and Windows account.")});}
        }
    }
}
