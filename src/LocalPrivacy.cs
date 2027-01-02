// SPDX-License-Identifier: MPL-2.0
using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Runtime.Serialization;
using System.Windows;
using System.Windows.Controls;
using Path=System.IO.Path;

namespace Forestime
{
    // A separate, explicitly requested Windows-account backup. Never pack or upload a training journal.
    [DataContract]
    internal sealed class ExerciseCopy
    {
        [DataMember] public int Version;
        [DataMember] public string Profile, Identity;
        [DataMember] public long SavedUtc;
        [DataMember] public ExerciseJournal.Archive Journal;
        [DataMember] public ActivityAgenda Agenda;

        internal bool Valid(string profile)
        {
            Guid unused;
            return Version==1&&Profile==LocalFiles.Hash("training-copy/"+profile)&&Guid.TryParseExact(Identity,"N",out unused)&&
                SavedUtc>0&&SavedUtc<=DateTime.MaxValue.Ticks&&ExerciseJournal.SafeArchive(Journal)&&Agenda!=null&&Agenda.Valid();
        }
        public override string ToString(){
            return new DateTime(SavedUtc,DateTimeKind.Utc).ToLocalTime().ToString("yyyy-MM-dd  HH:mm:ss",CultureInfo.InvariantCulture)
                +"   ·   "+Identity.Substring(0,6);
        }
    }
    internal static class ExerciseBackup
    {
        static string DirectoryOf(string home,string id)
        {
            var root=Path.Combine(home,"movement-copies");
            var dir=Path.Combine(root,LocalFiles.Hash("private/"+id));
            DataTransfer.RegularPath(dir);
            return dir;
        }
        static string CheckPath(string path)
        {
            DataTransfer.RegularPath(path);
            return path;
        }
        static string PathOf(string home,string id,string key)
        {
            Guid unused;
            if(!Guid.TryParseExact(key,"N",out unused))throw new InvalidDataException();
            return CheckPath(Path.Combine(DirectoryOf(home,id),key+".ftmove"));
        }
        static string JournalPath(string home,string id){return CheckPath(Path.Combine(home,"activity-"+LocalFiles.Hash("journal-v1/"+id)+".dpapi"));}
        static string AgendaPath(string home,string id){return CheckPath(Path.Combine(home,"exercise-plans-"+LocalFiles.Hash(id)+".protected"));}
        static string Marker(string home,string id){return CheckPath(Path.Combine(DirectoryOf(home,id),"restore.pending"));}
        internal static string[] Index(string home,string id)
        {
            var path=DirectoryOf(home,id);
            if(!Directory.Exists(path))return new string[0];
            return Directory.EnumerateFiles(path,"*.ftmove").OrderByDescending(File.GetLastWriteTimeUtc)
                .Select(Path.GetFileNameWithoutExtension).Where(x=>x.Length==32).ToArray();
        }
        internal static ExerciseCopy Inspect(string home,string id,string key)
        {
            string name=PathOf(home,id,key);
            if(!File.Exists(name))throw new InvalidDataException();
            var backup=ActivityStorage.Load<ExerciseCopy>(name);
            if(backup==null||backup.Identity!=key||!backup.Valid(id))throw new InvalidDataException();
            return backup;
        }
        internal static void Forget(string home,string id,string key)
        {
            if(File.Exists(Marker(home,id)))throw new IOException();
            File.Delete(PathOf(home,id,key));
        }
        internal static ExerciseCopy Capture(string home,string id,ExerciseJournal log,ActivityAgenda plans)
        {
            if(log.Damaged||!log.FlushProgress()||File.Exists(Marker(home,id)))throw new InvalidDataException();
            var item=new ExerciseCopy{Version=1,Profile=LocalFiles.Hash("training-copy/"+id),Identity=Guid.NewGuid().ToString("N"),
                SavedUtc=DateTime.UtcNow.Ticks,Journal=log.Snapshot(),Agenda=plans};
            if(!item.Valid(id))throw new InvalidDataException();
            ActivityStorage.Save(PathOf(home,id,item.Identity),item);
            return Inspect(home,id,item.Identity);
        }
        // A portable import creates a new account-bound candidate, never overwrites the active log.
        internal static ExerciseCopy StagePortable(string home,string id,PortableExercise portable)
        {
            if(File.Exists(Marker(home,id)))throw new IOException();
            var copy=new ExerciseCopy { Version=1, Profile=LocalFiles.Hash("training-copy/"+id),
                Identity=Guid.NewGuid().ToString("N"), SavedUtc=portable.CreatedUtc,
                Journal=portable.Journal,Agenda=portable.Agenda };
            if(!copy.Valid(id))throw new InvalidDataException();
            string path=PathOf(home,id,copy.Identity);
            DataTransfer.RegularPath(path);
            if(File.Exists(path))throw new IOException();
            ActivityStorage.Save(path,copy);
            return Inspect(home,id,copy.Identity);
        }

        // The protected transaction is a redo record. Activation is explicit. Power loss is recovered
        // before either store opens. Both writes are idempotent and a validated earlier copy survives.
        internal static bool Recover(string home,string id)
        {
            try{
                var mark=Marker(home,id);
                if(!File.Exists(mark))return true;
                var next=ActivityStorage.Load<ExerciseCopy>(mark);
                if(next==null||!next.Valid(id))return false;
                var agenda=AgendaPath(home,id);var journal=JournalPath(home,id);
                ActivityStorage.Save(agenda,next.Agenda);
                ActivityStorage.Save(journal,next.Journal);
                var check=ActivityStorage.Load<ActivityAgenda>(agenda);
                var rows=ActivityStorage.Load<ExerciseJournal.Archive>(journal);
                if(!check.Valid()||!ExerciseJournal.SafeArchive(rows)||LocalFiles.Json(check)!=LocalFiles.Json(next.Agenda)||
                    LocalFiles.Json(rows)!=LocalFiles.Json(next.Journal))return false;
                File.Delete(mark);return true;
            }catch{return false;}
        }
        internal static string Timestamp(string home,string id,string key)
        {
            var file=new FileInfo(PathOf(home,id,key));
            return file.LastWriteTime.ToString("yyyy-MM-dd  HH:mm:ss")+"   ·   "+key.Substring(0,6);
        }
        // Unreadable stores are quarantined as their original encrypted bytes before an explicit repair.
        static void RetainDamaged(string home,string id)
        {
            var to=Path.Combine(DirectoryOf(home,id),"repair-"+Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(to);
            foreach(var original in new[]{AgendaPath(home,id),JournalPath(home,id)}){
                if(!File.Exists(original))continue;
                if(new FileInfo(original).Length>32L*1024*1024)throw new IOException();
                var raw=File.ReadAllBytes(original);var copy=Path.Combine(to,original.EndsWith(".dpapi",StringComparison.Ordinal)?"journal.bin":"agenda.bin");
                using(var fs=new FileStream(copy,FileMode.CreateNew,FileAccess.Write,FileShare.None)){fs.Write(raw,0,raw.Length);fs.Flush(true);}
                if(!File.ReadAllBytes(copy).SequenceEqual(raw))throw new IOException();
            }
        }
        internal static void Restore(string home,string id,string key,ExerciseJournal log,ActivityAgenda plans,string prior,bool repair)
        {
            var next=Inspect(home,id,key);
            if(!log.FlushProgress()||State(log,plans)!=prior)throw new InvalidDataException();
            if(repair)RetainDamaged(home,id);else Capture(home,id,log,plans);
            var journal=next.Journal;
            var here=log.Snapshot();
            // Restoring records does not turn recording, history markers or sharing back on.
            journal.Consent=repair?"disabled":here.Consent;journal.GroveKeepsakes=!repair&&here.GroveKeepsakes;
            journal.HideTitles=repair||here.HideTitles;journal.MarkHours=!repair&&here.MarkHours;
            journal.ConsentVersion=checked(here.ConsentVersion+1);
            journal.Generation=checked(Math.Max(here.Generation,journal.Generation)+1);
            foreach(var e in journal.Entries){e.Revision=journal.Generation;e.InProgress=false;}
            journal.CutoffUtc=DateTime.UtcNow.Ticks;
            journal.MobileClearUtc=Math.Max(here.MobileClearUtc,journal.MobileClearUtc);
            var revived=new HashSet<string>(journal.Entries.Select(e=>LocalFiles.Hash(e.Id)));
            journal.Removed=journal.Removed.Concat(here.Removed).Concat(here.Entries.Select(e=>LocalFiles.Hash(e.Id)))
                .Where(h=>!revived.Contains(h)).Distinct().ToList();
            foreach(var plan in next.Agenda.Items){
                var old=plans.Items.FirstOrDefault(e=>e.Id==plan.Id);
                if(old!=null&&old.Stamp==plan.Stamp&&old.Revision==plan.Revision)continue;
                plan.Revision=checked(Math.Max(plan.Revision,old==null?0:old.Revision)+1);
                plan.Stamp=Guid.NewGuid().ToString("N");
            }
            if(!next.Valid(id))throw new InvalidDataException();
            ActivityStorage.Save(Marker(home,id),next);
            if(!Recover(home,id)){log.BlockAfterFailure();throw new IOException();}
        }
        internal static string State(ExerciseJournal log,ActivityAgenda plans)
        {return log.Generation+"|"+LocalFiles.Hash(LocalFiles.Json(plans));}
    }

    public sealed partial class DesktopController
    {
        ToolPane privacyHub;
        bool exerciseRecoveryBlocked;
        void OpenPrivacyHub(){OpenPrivacyCopy(null);}
        void OpenPrivacyCopy(string preferred)
        {
            if(exiting||disposed||!MayPresent)return;
            if(privacyHub!=null){ShowTool(privacyHub,false);return;}
            var pane=privacyHub=new ToolPane(window,L("隐私与本地恢复","Privacy & local recovery"),680,730);
            pane.View.Name="LocalPrivacy";EnableDialogEscapeClose(pane);
            pane.View.Closed+=delegate{privacyHub=null;};
            var root=store.DirectoryPath;
            string profile=work.ReviewId;
            Action render=null;
            render=delegate{
                pane.Body.Children.Clear();pane.Actions.Children.Clear();
                var top=MovementPanel(pane.Body,"Soft",new Thickness(15,11,15,10),new Thickness(0,3,0,10));
                top.Children.Add(MovementText(L("我的数据放在哪里","Where my data lives"),16,"Ink",true));
                top.Children.Add(MovementText(L("工作与计划   ·   本机为主，普通备份是明文。现有坚果云设置独立管理。","Work & plans   ·   Local, ordinary exports are readable files. Existing cloud choices stay separate."),13,"Text"));
                top.Children.Add(MovementText(L("运动   ·   Windows 账户加密。手机手工传递的 JSON 是明文。手机存储与工作备份分开。","Exercise   ·   Protected by the Windows account. Phone JSON files are plain text and separate from work backups."),13,"Text"));
                top.Children.Add(MovementText(L("AI   ·   运动周报需单次确认。手机来源默认排除。工作报告有独立的自动生成设置。","AI   ·   Exercise review requires approval each time and omits phone entries by default. Work reports have separate settings."),13,"Text"));
                var links=ToolPane.Row(top);
                pane.Button(links,L("工作备份与恢复","Work backups"),OpenDataHealth,false);
                pane.Button(links,L("加密迁移…","Encrypted transfer…"),()=>OpenPortable(null),false);
                if(coachHost.TrainingEnabled)pane.Button(links,L("记录与隐私","Recording options"),OpenActivitySettings,false);
                pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
                if(!coachHost.TrainingEnabled)return;
                var book=Activities;var agenda=TrainingAgenda;
                var info=MovementText(L("运动档案与训练计划","Exercise journal and schedule"),16,"Ink",true);
                pane.Body.Children.Add(info);
                if(profile!=work.ReviewId||exerciseRecoveryBlocked){
                    pane.Status.Text=L("资料不可读或已切换。请保留原文件，恢复当前账户和目录权限后重启。","Unreadable or changed profile. Keep the original files and restart after access is restored.");return;
                }
                bool repair=book.Damaged||trainingUnreadable;
                if(repair)pane.Body.Children.Add(MovementText(L("检测到原库不可读。仅可用已验证副本修复，原文件将另存隔离，修复后自动记录保持关闭。","The original store is unreadable. Repair from a verified copy keeps the original files separately and turns automatic recording off."),13,"Text",true));
                var line=MovementText(L("当前  ","Current  ")+book.Entries.Count+L(" 条练习   ·   "," entries   ·   ")+agenda.Items.Count+L(" 场安排"," planned sessions"),13,"Text");
                pane.Body.Children.Add(line);
                pane.Body.Children.Add(MovementText(L("副本只在当前电脑和 Windows 账户下使用，包含自报、备注和训练安排。不会自动上传。清空运动档案后副本仍保留，可逐份删除。","Account-bound local copies include notes, reports and workouts. They are never uploaded. Clearing the journal leaves copies until individually deleted."),12,"Muted"));
                var head=ToolPane.Row(pane.Body);
                Func<bool> available=()=>{
                    if(disposed||exiting||profile!=work.ReviewId||book!=Activities||playingActivity!=null||training!=null||walk!=null||exerciseRecoveryBlocked){
                        pane.Status.Text=L("请先结束跟练或漫步，再重新打开本页。","Finish your current exercise or walk and reopen this page.");return false;
                    }
                    return true;
                };
                var create=pane.Button(head,L("创建加密副本","Create protected copy"),delegate{
                    if(!available())return;
                    try{
                        var copy=ExerciseBackup.Capture(root,profile,book,TrainingAgenda);
                        render();pane.Status.Text=L("已回读验证  ·  ","Verified  ·  ")+copy.ToString();
                    }catch{pane.Status.Text=L("未能创建副本，请检查本机空间与权限。","Copy unavailable. Check space and permissions.");}
                },true);create.Name="CreateTrainingCopy";create.IsEnabled=!repair;
                pane.Button(head,L("刷新","Refresh"),render,false);
                string[] keys;
                try{keys=ExerciseBackup.Index(root,profile);}catch{pane.Status.Text=L("无法列出副本。","Copies unavailable.");return;}
                if(keys.Length==0){pane.Body.Children.Add(MovementText(L("还没有本机运动副本。普通工作备份不包含运动档案。","No local copies. Work backups exclude the exercise journal."),13,"Muted"));return;}
                var labels=keys.Select(k=>{try{return ExerciseBackup.Timestamp(root,profile,k);}catch{return L("不可用 · ","Unreadable · ")+k.Substring(0,6);}}).ToArray();
                var combo=ToolPane.Choices(pane.Body,L("选择副本","Choose a copy"),labels,Math.Max(0,Array.IndexOf(keys,preferred))); combo.Name="TrainingCopies";
                var preview=new StackPanel();pane.Body.Children.Add(preview);
                Action present=delegate{
                    preview.Children.Clear();int i=combo.SelectedIndex;if(i<0||i>=keys.Length)return;
                    var key=keys[i];
                    ExerciseCopy next;
                    try{next=ExerciseBackup.Inspect(root,profile,key);}catch{preview.Children.Add(MovementText(L("文件损坏或当前账户无法解密。不会写入。","Unreadable copy. Nothing written."),14,"Muted"));return;}
                    string before=ExerciseBackup.State(book,TrainingAgenda);
                    var panel=MovementPanel(preview,"Soft",new Thickness(14,8,14,9),new Thickness(0,8,0,7));
                    var a=next.Journal.Entries;
                    var diff=MovementText(L("恢复预览   ·   练习 ","Preview   ·   Entries ")+book.Entries.Count+" → "+a.Count+
                        L("     安排 ","    Plans ")+TrainingAgenda.Items.Count+" → "+next.Agenda.Items.Count,14,"Ink",true);
                    diff.Name="TrainingCopyPreview";panel.Children.Add(diff);
                    int practices=a.Count(e=>e.Practiced);
                    panel.Children.Add(MovementText(L("确认练过 ","Confirmed ")+practices+L(" 次  ·  填写分钟 "," sessions · reported minutes ")+a.Where(e=>e.Practiced&&e.Minutes.HasValue).Sum(e=>(long)e.Minutes.Value),13,"Text"));
                    panel.Children.Add(MovementText(L("恢复会替换这两类本地数据，保留当前隐私开关。恢复前另存一份现状。变化的安排请重新导出到手机。","Replaces both local stores and keeps current privacy settings. A copy of the previous state is saved. Export changed plans again."),12,"Muted"));
                    var agree=ToolPane.Check(preview,repair?L("保留损坏原件并使用此副本修复","Keep the unreadable files and repair from this copy"):L("我已核对并选择此副本","I reviewed this copy"),false);
                    agree.Name="TrainingCopyCheck";
                    var row=ToolPane.Row(preview);
                    var apply=pane.Button(row,L("恢复所选副本","Restore this copy"),delegate{
                        if(!available()||agree.IsChecked!=true)return;
                        if(ExerciseBackup.State(book,TrainingAgenda)!=before){render();pane.Status.Text=L("记录已变化，请重新核对。","Data changed. Review again.");return;}
                        try{
                            if(repair!=(book.Damaged||trainingUnreadable)||LocalFiles.Json(ExerciseBackup.Inspect(root,profile,key))!=LocalFiles.Json(next)){
                                render();pane.Status.Text=L("副本已变化，请重新核对。","Copy changed. Review again.");return;
                            }
                            ExerciseBackup.Restore(root,profile,key,book,TrainingAgenda,before,repair);
                            if(!book.Read())throw new IOException();
                            trainingUnreadable=false;trainingAgenda=trainingUndo=null;trainingUndoIds=null;seenActivity.Clear();stagedActivity=requestedActivity=null;
                            if(trainingTransfer!=null)trainingTransfer.EndForRestore();
                            if(activityDesk!=null)activityDesk.EndForRestore();
                            if(activityVista!=null)activityVista.View.Close();
                            book.RaiseRefresh();render();
                            pane.Status.Text=repair?L("已修复，损坏原件已保留，自动记录已关闭。","Repaired. Original files retained. Recording off."):L("恢复完成。可从新建的副本返回恢复前状态。","Restored. The newly created copy contains your previous data.");
                        }catch{
                            exerciseRecoveryBlocked=book.Damaged;
                            if(exerciseRecoveryBlocked)trainingUnreadable=true;
                            pane.Status.Text=L("恢复未完成。请保留副本，检查磁盘及权限并重启。","Recovery incomplete. Keep your copies, check disk access and restart.");
                        }
                    },true);
                    apply.IsEnabled=false;apply.Name="RestoreTrainingCopy";
                    var remove=pane.Button(row,L("删除此副本…","Delete this copy…"),delegate{},false);
                    remove.Name="ForgetTrainingCopy";remove.IsEnabled=false;bool armed=false;
                    remove.Click+=delegate{
                        if(!available()||agree.IsChecked!=true)return;
                        if(!armed){armed=true;remove.Content=L("再次点击永久删除","Confirm permanent removal");return;}
                        try{ExerciseBackup.Forget(root,profile,key);render();pane.Status.Text=L("已删除所选副本。","Selected copy removed.");}
                        catch{pane.Status.Text=L("无法删除该副本。","Copy not removed.");}
                    };
                    agree.Click+=delegate{apply.IsEnabled=agree.IsChecked==true;remove.IsEnabled=!repair&&agree.IsChecked==true;};
                };
                combo.SelectionChanged+=delegate{present();};present();
            };
            render();ShowTool(pane,false);
        }
    }
}