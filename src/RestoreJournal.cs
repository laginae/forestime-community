// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Security.Cryptography;

namespace Forestime
{
    // 仅允许替换这三个业务文件。崩溃恢复不接受包内或记录文件中的任意路径。
    internal static class RestoreJournal
    {
        const string Marker = "restore-pending.json";
        static readonly string[] Names = { "state.json", "three-lines.json", HomeStateStore.FileName };
        [DataContract]
        sealed class Commit
        {
            [DataMember] public int Version = 1;
            [DataMember] public string Id;
            [DataMember] public string[] Previous = new string[3];
            [DataMember] public string[] Next = new string[3];
        }
        internal static string Fingerprint(byte[] bytes)
        {
            using (var hash = SHA256.Create())
                return BitConverter.ToString(hash.ComputeHash(bytes)).Replace("-", "");
        }
        static void Regular(string file)
        {
            if ((File.GetAttributes(file) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("不能使用链接或重定向的恢复目录。");
        }
        static string ReadHash(string file)
        {
            if (Directory.Exists(file)) throw new IOException("恢复文件被同名目录占用。");
            try
            {
                Regular(file);
                using (var input = File.OpenRead(file))
                using (var hash = SHA256.Create()) return BitConverter.ToString(hash.ComputeHash(input)).Replace("-", "");
            }
            catch (FileNotFoundException) { return "-"; }
        }
        static void Verify(string file, string expected)
        {
            if (ReadHash(file) != expected)
                throw new IOException("恢复校验不一致。已停止写入，请检查文件是否被占用或修改。");
        }
        static string BackupFolder(string root, string id)
        {
            if (!CloudData.GuidKey(id)) throw new InvalidDataException("备份目录编号无效。");
            return Path.Combine(root,"import-backups",id);
        }
        static void CopyVerified(string source, string dest, string expected)
        {
            if (expected == "-") return;
            using(var a=File.OpenRead(source))
            using(var b=new FileStream(dest,FileMode.CreateNew,FileAccess.Write,FileShare.None))
            {
                a.CopyTo(b);
                b.Flush(true);
            }
            Verify(dest,expected);
        }
        static void CheckFolder(string root)
        {
            Directory.CreateDirectory(root);
            Regular(root);
        }
        internal static bool Pending(string root)
        {
            string path=Path.Combine(root,Marker);
            return File.Exists(path)||Directory.Exists(path);
        }

        // 首次启动早于读取 state.json 执行。回滚可重入，空间不足或备份不完整时不允许默认空档覆盖。
        internal static bool Recover(string directory)
        {
            if(!Pending(directory))return false;
            string root=Path.GetFullPath(directory);
            string path=Path.Combine(root,Marker);
            Regular(root);Regular(path);
            if(new FileInfo(path).Length>4096)throw new InvalidDataException("恢复记录异常，未打开存档。");
            var commit=LocalFiles.Parse<Commit>(File.ReadAllText(path,LocalFiles.Utf8));
            if(commit==null||commit.Version!=1||commit.Previous==null||commit.Next==null||
                commit.Previous.Length!=3||commit.Next.Length!=3||String.IsNullOrEmpty(commit.Next[0]))
                throw new InvalidDataException("恢复记录版本或内容无效，原档备份仍保留在 import-backups。");
            string backup=BackupFolder(root,commit.Id);
            Regular(Path.GetDirectoryName(backup));Regular(backup);
            var restore=new List<int>();
            for(int i=0;i<Names.Length;i++)
            {
                if(commit.Next[i]==null)continue;
                string previous=commit.Previous[i], now=ReadHash(Path.Combine(root,Names[i]));
                if(now==previous)continue;
                if(now!=commit.Next[i])throw new IOException("导入中断后文件已变化，已阻止覆盖。备份位于 "+backup);
                if(previous!="-")Verify(Path.Combine(backup,Names[i]),previous);
                restore.Add(i);
            }
            for(int n=restore.Count-1;n>=0;n--)
            {
                int i=restore[n];
                string live=Path.Combine(root,Names[i]),prior=Path.Combine(backup,Names[i]);
                Verify(live,commit.Next[i]);
                // 缺少原件时也保留未完成导入的副本。
                if(commit.Previous[i]=="-")
                    File.Move(live,Path.Combine(backup,Names[i]+"."+Guid.NewGuid().ToString("N")+".partial"));
                else
                {
                    var bytes=File.ReadAllBytes(prior);
                    if(Fingerprint(bytes)!=commit.Previous[i])throw new IOException("原档备份在恢复时发生变化。");
                    LocalFiles.Atomic(live,bytes);
                }
                Verify(live,commit.Previous[i]);
            }
            File.Delete(path);
            return true;
        }

        static void CopyDeviceSettings(SavedState target, SavedState local)
        {
            if (local==null)return;
            // 设备凭据、同步历史和许可均不从导入包继承。保留这台电脑的原账户和调度，但不开启同步。
            var old=local.Cloud ?? new SyncOptions();
            target.Cloud=new SyncOptions { Email=old.Email, Hours=old.Hours, DailyAt=old.DailyAt,Schedule=old.Schedule };
            target.StickyWindow=local.StickyWindow;target.IdeaEditorWindow=local.IdeaEditorWindow;
            target.MiniNoteWindow=local.MiniNoteWindow;target.MiniWidgetVisible=local.MiniWidgetVisible;
            target.MiniWidgetPositioned=local.MiniWidgetPositioned;target.MiniWidgetLeft=local.MiniWidgetLeft;target.MiniWidgetTop=local.MiniWidgetTop;
            target.TravelerStyle=local.TravelerStyle;target.FavoriteWalkSpot=local.FavoriteWalkSpot;target.WalkFlightMode=local.WalkFlightMode;
            target.ReduceMotion=local.ReduceMotion;target.WalkQuality=local.WalkQuality;
            target.ShortBreakWalk=local.ShortBreakWalk;
            target.HideWeeklyCard=local.HideWeeklyCard;
            if (target.ProjectBook!=null && local.ProjectBook!=null && target.ProjectBook.Flags!=null && local.ProjectBook.Flags!=null)
                target.ProjectBook.Flags.CoachPreviewUnreviewed=false;
        }
        // 用户选择的独立演练目录，不运行程序，不复制任何凭据。写入后从磁盘再次读取校验。
        internal static string Rehearse(BackupPreview preview,string parent)
        {
            if(preview==null||String.IsNullOrWhiteSpace(preview.ValidatedStateJson))throw new InvalidDataException("请先选择可用的备份。");
            CheckFolder(parent);
            var folder=Path.Combine(parent,"Forestime-preview-"+Guid.NewGuid().ToString("N"));
            CheckFolder(folder);
            try
            {
                var files=new[]{preview.ValidatedStateJson,preview.HasDiary?preview.ValidatedDiaryJson:null,preview.ValidatedHomeJson};
                for(int i=0;i<Names.Length;i++)
                {
                    if(files[i]==null)continue;
                    string path=Path.Combine(folder,Names[i]);
                    var bytes=LocalFiles.Utf8.GetBytes(files[i]);
                    LocalFiles.Atomic(path,bytes);
                    Verify(path,Fingerprint(bytes));
                }
                var checkedData=DataTransfer.VerifyStagedParts(Path.Combine(folder,Names[0]),files[1]!=null,files[2]!=null);
                MigrationCheck.Compare(preview,checkedData);
                return folder;
            }
            catch
            {
                CleanPreview(folder);
                throw;
            }
        }
        static void CleanPreview(string folder)
        {
            try
            {
                Regular(folder);
                foreach (var name in Names)
                {
                    string path=Path.Combine(folder,name);
                    if(File.Exists(path)){Regular(path);File.Delete(path);}
                }
                Directory.Delete(folder,false);
            }
            catch(IOException){}
            catch(UnauthorizedAccessException){}
        }

        internal static string Apply(BackupPreview preview,string directory,Action<string> checkpoint)
        {
            if(preview.FutureProjectSchema||preview.FutureHomeSchema)
                throw new IOException("此备份使用更新的结构。请保留副本并使用相同或更高版本恢复。");
            var root=Path.GetFullPath(directory);
            CheckFolder(root);
            if(Pending(root))throw new IOException("上次恢复还未完成，请先重启森时。");
            var current=new StateStore(root);
            var local=current.Load();
            if(!String.IsNullOrEmpty(current.LastError))throw new IOException("本机状态文件无法安全读取，未执行导入。");
            var candidate=LocalFiles.Parse<SavedState>(preview.ValidatedStateJson);
            if(candidate.Version!=1 || candidate.WorkflowVersion>1)
                throw new InvalidDataException("更高版本的存档只能预览，未替换原数据。");
            DataTransfer.StripDeviceState(candidate);
            CopyDeviceSettings(candidate,local);
            var joined=new BackupPreview {
                Check=preview.Check, MissingLinks=preview.MissingLinks, RestTicks=preview.RestTicks, Ideas=preview.Ideas,
                Reports=preview.Reports,Projects=preview.Projects,ProjectAssignments=preview.ProjectAssignments,
                FirstDiary=preview.FirstDiary,LastDiary=preview.LastDiary,
                ValidatedStateJson=LocalFiles.Json(candidate), ValidatedDiaryJson=preview.ValidatedDiaryJson,
                ValidatedHomeJson=preview.ValidatedHomeJson,IncludesLocalExtensions=preview.IncludesLocalExtensions,
                HasDiary=preview.HasDiary,Tasks=preview.Tasks,Trees=preview.Trees,Plans=preview.Plans,Links=preview.Links,
                WorkTicks=preview.WorkTicks,DiaryDays=preview.DiaryDays
            };
            string stage=Rehearse(joined,root);
            var commit=new Commit{Id=Guid.NewGuid().ToString("N")};
            string path=Path.Combine(root,Marker),backup=BackupFolder(root,commit.Id);
            try
            {
                if(checkpoint!=null)checkpoint("validated");
                CheckFolder(Path.GetDirectoryName(backup));CheckFolder(backup);
                for(int i=0;i<Names.Length;i++)
                {
                    string live=Path.Combine(root,Names[i]),staged=Path.Combine(stage,Names[i]);
                    commit.Previous[i]=ReadHash(live);
                    if(File.Exists(staged))commit.Next[i]=ReadHash(staged);
                    CopyVerified(live,Path.Combine(backup,Names[i]),commit.Previous[i]);
                    if(checkpoint!=null)checkpoint("copied-"+i);
                }
                if(commit.Next[0]==null)throw new InvalidDataException("恢复副本缺少主文件。");
                LocalFiles.Write(path,commit);
                try
                {
                    if(checkpoint!=null)checkpoint("pending");
                    for(int i=Names.Length-1;i>=0;i--)
                    {
                        if(commit.Next[i]==null)continue;
                        string staged=Path.Combine(stage,Names[i]),live=Path.Combine(root,Names[i]);
                        Verify(staged,commit.Next[i]); Verify(live,commit.Previous[i]);
                        if(commit.Previous[i]=="-")File.Move(staged,live);
                        else LocalFiles.Replace(staged,live,null);
                        Verify(live,commit.Next[i]);
                        if(checkpoint!=null)checkpoint("written-"+i);
                    }
                    for(int i=0;i<Names.Length;i++)
                        if(commit.Next[i]!=null)Verify(Path.Combine(root,Names[i]),commit.Next[i]);
                    if(checkpoint!=null)checkpoint("verified");
                    File.Delete(path);
                    return backup;
                }
                catch(Exception ex)
                {
                    try{ Recover(root); }
                    catch(Exception recovery){throw new IOException("恢复未完成，重启后自动重试。请保留原档备份 "+backup,recovery);}
                    throw new IOException("恢复中断，已还原原档。",ex);
                }
            }
            finally{ CleanPreview(stage); }
        }
    }
}
