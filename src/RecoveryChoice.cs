// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
namespace Forestime
{
    public sealed partial class StateStore
    {
        internal bool CanRescue {
            get{return WriteBlocked&&CanChooseCopy&&Partial!=null&&!Newer(Partial)&&
                !String.IsNullOrEmpty(RecoveryIssue)&&brokenDigest!=null&&brokenDigest!=NoFile;}
        }
        internal string[] AffectedItems()
        {
            if(!CanRescue)return new string[0];
            var ids=new HashSet<string>(InvalidPlans,StringComparer.Ordinal);
            var entries=Partial.Planner.Items.Values.Where(p=>
                (p.Parent!=null&&ids.Contains(p.Parent))||(p.Requires!=null&&ids.Contains(p.Requires))).Select(p=>p.Title);
            return entries.Concat(Partial.Notebook.Entries.Where(t=>t.PlannerId!=null&&ids.Contains(t.PlannerId))
                .Select(t=>t.TaskName)).Select(x=>x??"").ToArray();
        }
        static void QuietRecovery(SavedState restore)
        {
            restore.Cloud=new SyncOptions();
            restore.SyncPlanner=restore.ShareDiary=restore.DiaryForAi=false;
            restore.Digests.Automatic=restore.Digests.Weekly=restore.Digests.Monthly=false;
            restore.Digests.NumbersOnly=true;
            foreach(var r in restore.Digests.Reports.Values)if(r!=null)r.RetryUtc=0;
            if(restore.ProjectBook!=null&&restore.ProjectBook.Flags!=null)
                restore.ProjectBook.Flags.IncludeProjectsInAiReport=false;
            restore.Timer=null;
            restore.PendingReminder=restore.PendingBreakOffer=false;
        }
        // Preserve dependency IDs for later repair. Always regenerate from disk and validate from scratch.
        internal string StageReadable()
        {
            Candidate=null;
            if(!CanRescue||RestoreJournal.Pending(DirectoryPath)||CurrentDigest(PathName)!=brokenDigest)
                throw new InvalidDataException("无法抢救，原件已变化或版本较新。");
            var scan=new StateStore(DirectoryPath);
            bool legacy;
            SavedState safe;
            using(var f=File.OpenRead(PathName))safe=ReadState(f,scan,out legacy);
            if(Newer(safe)||scan.RecoveryIssue!=RecoveryIssue||!scan.InvalidPlans.SequenceEqual(InvalidPlans)||
                CurrentDigest(PathName)!=brokenDigest)throw new InvalidDataException();
            QuietRecovery(safe);
            byte[] bytes=LocalFiles.Utf8.GetBytes(LocalFiles.Json(safe));
            using(var check=new MemoryStream(bytes,false))ReadValidated(check);
            var dir=Path.Combine(DirectoryPath,"recovery-copies","readable-"+Guid.NewGuid().ToString("N"));
            string file=Path.Combine(dir,"state.json");
            DataTransfer.RegularPath(file);
            Directory.CreateDirectory(dir);
            LocalFiles.Atomic(file,bytes);
            if(CurrentDigest(file)!=RestoreJournal.Fingerprint(bytes))throw new IOException();
            var details=new Dictionary<string,string[]>{{"Isolated",InvalidPlans},{"Affected",AffectedItems()}};
            LocalFiles.Write(Path.Combine(dir,"quarantine.json"),details);
            SavedState read;
            using(var f=File.OpenRead(file))read=ReadValidated(f);
            ChooseVerified(file,RestoreJournal.Fingerprint(bytes),read,false);
            return file;
        }
        internal string BeginEncrypted(string file)
        {
            Candidate=null;
            if(!WriteBlocked||!CanChooseCopy||!file.EndsWith(".ftsafe",StringComparison.OrdinalIgnoreCase)||
                Path.GetFullPath(file).StartsWith(@"\\",StringComparison.Ordinal)||RestoreJournal.Pending(DirectoryPath))throw new IOException();
            DataTransfer.RegularPath(file);
            if(new FileInfo(file).Length>64*1024*1024+52)throw new InvalidDataException();
            return CurrentDigest(file);
        }
        internal void SelectEncrypted(string file,string hash,BackupPreview info)
        {
            Candidate=null;
            if(info==null||!info.HashesChecked||info.FutureProjectSchema||info.FutureWorkflow||info.FutureHomeSchema||
                !file.EndsWith(".ftsafe",StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
            var copy=LocalFiles.Parse<SavedState>(info.ValidatedStateJson);
            ChooseVerified(file,hash,copy,true);
        }
    }
}
