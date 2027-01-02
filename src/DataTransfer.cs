// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Runtime.Serialization;
using System.Text;

namespace Forestime
{
    [DataContract]
    internal sealed class BackupManifest
    {
        [DataMember] public string App = "Forestime";
        [DataMember] public int Format = 1;
        [DataMember] public string ExportedUtc = "";
        [DataMember(EmitDefaultValue=false)] public string StateDigest, DiaryDigest, HomeDigest;
        [DataMember] public int Trees;
        [DataMember] public int Tasks;
        [DataMember] public int DiaryDays;
        [DataMember] public int Places;
        [DataMember] public int Keepsakes;
        [DataMember] public int Waypoints;
        [DataMember(EmitDefaultValue = false)] public int Projects;
        [DataMember(EmitDefaultValue = false)] public bool IncludesProjects;
        [DataMember(EmitDefaultValue = false)] public bool IncludesLocalExtensions;
        [DataMember(EmitDefaultValue = false)] public int Milestones;
        [DataMember(EmitDefaultValue = false)] public int ReadingReviews;
        [DataMember(EmitDefaultValue = false)] public int LeisureFieldGuide;
    }

    internal sealed class BackupPreview
    {
        internal MigrationCheck Check;
        internal int Trees;
        internal int Tasks;
        internal int Plans, Links, MissingLinks, Ideas, Reports;
        internal long WorkTicks, RestTicks;
        internal string FirstDiary, LastDiary, ExportedUtc;
        internal string PreviewStamp {get;set;}
        internal bool HashesChecked;
        internal int DiaryDays;
        internal int Places;
        internal int Keepsakes;
        internal int Waypoints;
        internal int Projects;
        internal int ProjectAssignments;
        internal bool IncludesProjects;
        internal bool IncludesLocalExtensions;
        internal int Milestones;
        internal int ReadingReviews;
        internal int ReadingCustomCards;
        internal int LeisureFieldGuide;
        internal bool FutureProjectSchema, FutureWorkflow;
        internal bool FutureHomeSchema;
        internal string ProjectLossWarning = "";
        internal string HomeImportWarning = "";
        internal string ProjectImportWarning
        {
            get { return ProjectLossWarning; }
            set { ProjectLossWarning = value; }
        }
        internal bool HasDiary;
        internal string ValidatedStateJson;
        internal string ValidatedDiaryJson;
        internal string ValidatedHomeJson;

        internal string SummaryText()
        {
            var parts = new List<string> {
                "累计种树 " + Trees + " 棵",
                "任务记录 " + Tasks + " 条",
                "三行日志 " + DiaryDays + " 篇",
                "探索印章 " + Places + " / " + WalkCatalogue.PlaceCount,
                "四季拾遗 " + Keepsakes + " / 12"
            };
            if (Waypoints > 0) parts.Add("归途风铃 " + Waypoints + " 处");
            if (IncludesProjects) parts.Add("项目 " + Projects + " 个（关联 " + ProjectAssignments + " 条）");
            else parts.Add("不含项目资料");
            if (IncludesLocalExtensions)
            {
                string ext = Milestones > 0 ? ("木屋布置与 " + Milestones + " 个进度节点") : "木屋书房布置";
                if (ReadingReviews > 0 || ReadingCustomCards > 0)
                    ext += "（含书院阅读记录）";
                parts.Add(ext);
            }
            return String.Join(" · ", parts);
        }
    }

    // 完整迁移包（.zip）与单文件 state.json 的离线导出、严格校验、自动预备份与原子导入。
    internal static class DataTransfer
    {
        const long MaxArchiveBytes = 64L * 1024 * 1024;
        const int MaxStateBytes = 32 * 1024 * 1024;
        const int MaxDiaryBytes = 16 * 1024 * 1024;

        // 压缩包、独立 JSON、相邻日志和输出目标使用同样的路径检查。
        internal static void RegularPath(string file)
        {
            string path=Path.GetFullPath(file);
            if(path.IndexOf(':',2)>=0)throw new IOException("请选择普通文件。");
            var parts=new Stack<string>();
            while(!String.IsNullOrEmpty(path))
            {
                parts.Push(path);
                path=Path.GetDirectoryName(path);
            }
            while(parts.Count>0)
            {
                try
                {
                    if((File.GetAttributes(parts.Pop())&FileAttributes.ReparsePoint)!=0)
                        throw new IOException("存档路径含链接或重定向，请选择本机普通目录。");
                }
                catch(FileNotFoundException){}
                catch(DirectoryNotFoundException){}
            }
        }

        internal static void CheckCapacity(string state,string diary,string home)
        {
            if(LocalFiles.Utf8.GetByteCount(state)>MaxStateBytes)
                throw new InvalidDataException("主数据超过迁移包 32 MiB 上限，本机数据不变。请先复制完整数据目录，再分别导出工作记录。");
            if(diary!=null && LocalFiles.Utf8.GetByteCount(diary)>MaxDiaryBytes)
                throw new InvalidDataException("三行日志超过 16 MiB 上限，本机数据不变。可按日期分批导出日志。");
            if(home!=null && LocalFiles.Utf8.GetByteCount(home)>HomeStateStore.MaxFileBytes)
                throw new InvalidDataException("林地记录超过 8 MiB 上限，本机数据不变。请先单独备份林地存档。");
        }

        // 默认迁移包不包含本机私有项目资料与木屋本地扩展（T05 / V15）；仅当用户显式勾选时才携带。
        internal static BackupPreview ExportPackage(string destinationZip, SavedState state, DiaryBook diary, bool diaryBroken, string diaryPath)
        {
            return ExportPackage(destinationZip, state, diary, diaryBroken, diaryPath, false, null, false);
        }

        internal static BackupPreview ExportPackage(string destinationZip, SavedState state, DiaryBook diary, bool diaryBroken, string diaryPath, bool includeProjects)
        {
            return ExportPackage(destinationZip, state, diary, diaryBroken, diaryPath, includeProjects, null, false);
        }

        internal static BackupPreview ExportPackage(string destinationZip, SavedState state, DiaryBook diary, bool diaryBroken, string diaryPath, bool includeProjects, string homeStateDir, bool includeLocalExtensions)
        {
            if (String.IsNullOrWhiteSpace(destinationZip)) throw new ArgumentException("请选择保存路径。");
            RegularPath(destinationZip);
            if(!destinationZip.EndsWith(".zip",StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("保存目标必须是 .zip 文件。");
            return WriteBackup(destinationZip,null,state,diary,diaryBroken,diaryPath,includeProjects,homeStateDir,includeLocalExtensions);
        }

        // 密码迁移仅在内存中使用同一份白名单与迁移包校验，避免生成临时明文 ZIP。
        internal static byte[] PortableWork(SavedState state, DiaryBook diary, bool projects, string root, bool home)
        {
            using(var buffer=new MemoryStream()){
                try{
                    WriteBackup(null,buffer,state,diary,false,null,projects,root,home);
                    var bytes=buffer.ToArray();
                    var verified=InspectPortable(bytes);
                    if(!verified.HashesChecked||verified.HasDiary!=(diary!=null))throw new InvalidDataException();
                    return bytes;
                }finally{Array.Clear(buffer.GetBuffer(),0,(int)buffer.Length);}
            }
        }

        internal static BackupPreview InspectPortable(byte[] bytes)
        {
            if(bytes==null||bytes.Length<1||bytes.Length>MaxArchiveBytes)throw new InvalidDataException();
            var result=ReadBackup(null,bytes);
            if(!result.HashesChecked)throw new InvalidDataException();
            return result;
        }

        static BackupPreview WriteBackup(string destinationZip,MemoryStream buffer,SavedState state,DiaryBook diary,bool diaryBroken,string diaryPath,bool includeProjects,string homeStateDir,bool includeLocalExtensions)
        {
            var cleanState = LocalFiles.Parse<SavedState>(LocalFiles.Json(state ?? new SavedState()));
            StripDeviceState(cleanState);
            if(buffer!=null&&diary==null&&cleanState.Digests!=null&&cleanState.Digests.Reports!=null){
                var reports=cleanState.Digests.Reports;
                foreach(var k in reports.Where(x=>x.Value!=null&&(x.Value.UsesDiary||x.Value.ActionUsesDiary)).Select(x=>x.Key).ToArray())
                    reports.Remove(k);
            }
            if (!includeProjects)
            {
                cleanState.ProjectBook = null;
                if (cleanState.Planner != null)
                    foreach (var plan in cleanState.Planner.Items.Values) plan.ProjectId = null;
                cleanState.DraftProjectChoice = null;
                if (cleanState.NextWork != null) cleanState.NextWork.ProjectChoice = null;
                if (cleanState.Digests != null && cleanState.Digests.Reports != null)
                {
                    foreach (string key in cleanState.Digests.Reports.Where(p => p.Value != null && p.Value.UsesProjects).Select(p => p.Key).ToArray())
                        cleanState.Digests.Reports.Remove(key);
                }
            }
            else if (cleanState.ProjectBook != null)
            {
                cleanState.ProjectBook.Normalize();
            }

            string stateJson = LocalFiles.Json(cleanState);
            string diaryJson = null;
            int diaryCount = 0;
            if (!diaryBroken && diary != null)
            {
                diaryCount = diary.Entries.Values.Count(e => e != null && e.HasText);
                diaryJson = LocalFiles.Json(diary);
            }
            else if (diaryBroken && !String.IsNullOrEmpty(diaryPath) && File.Exists(diaryPath))
            {
                RegularPath(diaryPath);
                diaryJson = File.ReadAllText(diaryPath, LocalFiles.Utf8);
            }

            string homeJson = null;
            int milestoneCount = 0;
            int readingReviewCount = 0;
            int readingCustomCardCount = 0;
            int leisureGuideCount = 0;
            bool exportedHome = false;
            if (includeLocalExtensions && !String.IsNullOrWhiteSpace(homeStateDir))
            {
                RegularPath(Path.Combine(homeStateDir,HomeStateStore.FileName));
                var hs = new HomeStateStore(homeStateDir);
                var env = hs.Load();
                if (!String.IsNullOrEmpty(hs.WriteBlockReason) || hs.WasRecoveredFromCorruption)
                    throw new InvalidDataException("林地存档读取失败，已取消导出以免误用空白备份。");
                if (File.Exists(hs.FilePath))
                {
                    homeJson = hs.ExportOptInJson(env);
                    exportedHome = !String.IsNullOrEmpty(homeJson);
                    if (env != null && env.ProjectMilestones != null && env.ProjectMilestones.Items != null)
                        milestoneCount = env.ProjectMilestones.Items.Count;
                    if (env != null && env.ReadingState != null)
                    {
                        if (env.ReadingState.Reviews != null) readingReviewCount = env.ReadingState.Reviews.Count;
                        if (env.ReadingState.Cards != null)
                            readingCustomCardCount = env.ReadingState.Cards.Count(c => c != null && !c.Deleted && (!c.IsBuiltin || c.UserEdited));
                    }
                    if (env != null && env.LeisurePrefs != null)
                        leisureGuideCount = env.LeisurePrefs.FieldGuideCount;
                }
            }

            CheckCapacity(stateJson,diaryJson,homeJson);
            var preview = Summarize(cleanState, diaryBroken ? null : diary, stateJson, diaryJson, includeProjects);
            if (diaryBroken && diaryJson != null) preview.HasDiary = true;
            preview.IncludesLocalExtensions = exportedHome;
            preview.Milestones = milestoneCount;
            preview.ReadingReviews = readingReviewCount;
            preview.ReadingCustomCards = readingCustomCardCount;
            preview.LeisureFieldGuide = leisureGuideCount;
            preview.ValidatedHomeJson = homeJson;

            var manifest = new BackupManifest {
                ExportedUtc = DateTime.UtcNow.ToString("O", CultureInfo.InvariantCulture),
                StateDigest = LocalFiles.Hash(stateJson),
                DiaryDigest = diaryJson==null ? null : LocalFiles.Hash(diaryJson),
                HomeDigest = homeJson==null ? null : LocalFiles.Hash(homeJson),
                Trees = preview.Trees,
                Tasks = preview.Tasks,
                DiaryDays = preview.DiaryDays > 0 ? preview.DiaryDays : diaryCount,
                Places = preview.Places,
                Keepsakes = preview.Keepsakes,
                Waypoints = preview.Waypoints,
                Projects = preview.Projects,
                IncludesProjects = preview.IncludesProjects,
                IncludesLocalExtensions = exportedHome,
                Milestones = milestoneCount,
                ReadingReviews = readingReviewCount,
                LeisureFieldGuide = leisureGuideCount
            };

            preview.ExportedUtc=manifest.ExportedUtc;
            string fullPath = buffer==null?Path.GetFullPath(destinationZip):null;
            if(buffer==null)Directory.CreateDirectory(Path.GetDirectoryName(fullPath));
            string temp = buffer==null?fullPath + "." + Guid.NewGuid().ToString("N") + ".tmp.zip":null;
            try
            {
                using (var output = buffer==null?new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None):null)
                {
                Stream fs=buffer??(Stream)output;
                using (var archive = new ZipArchive(fs, ZipArchiveMode.Create, true, Encoding.UTF8))
                {
                    WriteEntry(archive, "manifest.json", LocalFiles.Json(manifest));
                    WriteEntry(archive, "state.json", stateJson);
                    if (diaryJson != null) WriteEntry(archive, "three-lines.json", diaryJson);
                    if (exportedHome && homeJson != null) WriteEntry(archive, HomeStateStore.FileName, homeJson);
                }
                }
                if(buffer!=null)return preview;
                if(new FileInfo(temp).Length>MaxArchiveBytes || LocalFiles.Utf8.GetByteCount(stateJson)>MaxStateBytes ||
                    (diaryJson!=null&&LocalFiles.Utf8.GetByteCount(diaryJson)>MaxDiaryBytes))
                    throw new InvalidDataException("备份超过可恢复的大小限制，未替换原文件。");
                // 替换同名旧备份前，用与导入相同的读取链验证整包。失败保留旧包。
                var check=InspectPackage(temp);
                if(!check.HashesChecked||check.HasDiary!=(diaryJson!=null)||check.IncludesLocalExtensions!=exportedHome)
                    throw new InvalidDataException("导出校验失败，已保留原备份。");
                preview.HashesChecked=true;
                RegularPath(fullPath);
                if (File.Exists(fullPath)) LocalFiles.Replace(temp, fullPath, null);
                else File.Move(temp, fullPath);
            }
            finally
            {
                if (File.Exists(temp)) File.Delete(temp);
            }
            return preview;
        }

        internal static BackupPreview InspectPackage(string sourcePath) { return Inspect(sourcePath,false,false); }

        // Only RestoreJournal may supply the extra parts it just materialised and hash-checked.
        internal static BackupPreview VerifyStagedParts(string sourcePath,bool diary,bool home) { return Inspect(sourcePath,diary,home); }
        static BackupPreview Inspect(string sourcePath,bool stagedDiary,bool stagedHome)
        {
            try{return ReadBackup(sourcePath,null,stagedDiary,stagedHome);}
            catch(Exception ex)
            {
                if(!(ex is ArgumentException||ex is SerializationException||ex is NotSupportedException||ex is NullReferenceException||
                    ex is OverflowException||ex is InvalidOperationException||ex is FormatException||ex is System.Xml.XmlException))
                    throw;
                throw new InvalidDataException("导入数据格式或数值无效，原档保持不变。",ex);
            }
        }

        static BackupPreview ReadBackup(string sourcePath,byte[] memory=null,bool stagedDiary=false,bool stagedHome=false)
        {
            FileInfo info=null;
            if(memory==null){
            if (String.IsNullOrWhiteSpace(sourcePath) || !File.Exists(sourcePath))
                throw new FileNotFoundException("未找到指定的备份文件。");
            RegularPath(sourcePath);
            info = new FileInfo(sourcePath);
            if (info.Length <= 0 || info.Length > MaxArchiveBytes)
                throw new InvalidDataException("备份文件大小超出允许范围（最大 64 MB）。");

            }
            string stateRaw = null;
            string diaryRaw = null;
            string homeRaw = null;
            BackupManifest manifest=null;

            if (memory!=null||sourcePath.EndsWith(".zip", StringComparison.OrdinalIgnoreCase))
            {
                using (Stream fs = memory!=null?(Stream)new MemoryStream(memory,false):new FileStream(sourcePath, FileMode.Open, FileAccess.Read, FileShare.Read))
                using (var archive = new ZipArchive(fs, ZipArchiveMode.Read, false, Encoding.UTF8))
                {
                    if(archive.Entries.Count>1024)throw new InvalidDataException("迁移包内的条目过多。");
                    var stateEntry = FindEntry(archive, "state.json");
                    if (stateEntry == null) throw new InvalidDataException("压缩包内未找到 state.json。");
                    stateRaw = ReadEntryText(stateEntry, MaxStateBytes);
                    var diaryEntry = FindEntry(archive, "three-lines.json");
                    if (diaryEntry != null) diaryRaw = ReadEntryText(diaryEntry, MaxDiaryBytes);
                    var homeEntry = FindEntry(archive, HomeStateStore.FileName);
                    if (homeEntry != null) homeRaw = ReadEntryText(homeEntry, HomeStateStore.MaxFileBytes);
                    var meta=FindEntry(archive,"manifest.json");
                    string parent=Path.GetDirectoryName(stateEntry.FullName.Replace('/','\\'));
                    foreach(var entry in new[]{meta,diaryEntry,homeEntry})
                        if(entry!=null && !String.Equals(parent,Path.GetDirectoryName(entry.FullName.Replace('/','\\')),StringComparison.OrdinalIgnoreCase))
                            throw new InvalidDataException("迁移包中的记录不在同一目录。");
                    if(meta!=null)
                    {
                        try{manifest=LocalFiles.Parse<BackupManifest>(ReadEntryText(meta,65536));}
                        catch(SerializationException ex){throw new InvalidDataException("迁移包说明无效。",ex);}
                        if(manifest==null||manifest.App!="Forestime"||manifest.Format!=1)
                            throw new InvalidDataException("迁移包版本不兼容，请使用相应版本的森时打开。");
                        if(manifest.StateDigest!=null)
                        {
                            VerifyPart(stateRaw,manifest.StateDigest,"state.json");
                            VerifyPart(diaryRaw,manifest.DiaryDigest,"three-lines.json");
                            VerifyPart(homeRaw,manifest.HomeDigest,HomeStateStore.FileName);
                        }
                    }
                }
            }
            else if (sourcePath.EndsWith(".json", StringComparison.OrdinalIgnoreCase))
            {
                if (info.Length > MaxStateBytes) throw new InvalidDataException("状态文件过大。");
                stateRaw = File.ReadAllText(sourcePath, LocalFiles.Utf8);
                // Reading a standalone JSON never grants permission to read its siblings.
                if(stagedDiary||stagedHome){
                    var folder=Path.GetDirectoryName(Path.GetFullPath(sourcePath));
                    if(stagedDiary) diaryRaw=LocalFiles.Utf8.GetString(LocalFiles.ReadPrivate(Path.Combine(folder,"three-lines.json"),MaxDiaryBytes));
                    if(stagedHome) homeRaw=LocalFiles.Utf8.GetString(LocalFiles.ReadPrivate(Path.Combine(folder,HomeStateStore.FileName),HomeStateStore.MaxFileBytes));
                }
            }
            else
            {
                throw new InvalidDataException("请选择森时迁移包（.zip）或 state.json 文件。");
            }

            if (String.IsNullOrWhiteSpace(stateRaw))
                throw new InvalidDataException("备份中的 state.json 内容为空。");

            // 迁移只做严格校验，不触发启动时的容错预览或任何临时写盘。
            SavedState validatedState;
            using(var stream=new MemoryStream(LocalFiles.Utf8.GetBytes(stateRaw),false))
                validatedState=StateStore.ReadValidated(stream);

            StripDeviceState(validatedState);

            DiaryBook validatedDiary = null;
            string cleanDiaryJson = null;
            if(diaryRaw!=null&&String.IsNullOrWhiteSpace(diaryRaw))throw new InvalidDataException("迁移包中的日志文件为空。");
            if (!String.IsNullOrWhiteSpace(diaryRaw))
            {
                try
                {
                    validatedDiary = LocalFiles.Parse<DiaryBook>(diaryRaw);
                    if(validatedDiary==null)throw new InvalidDataException("日志内容无效。");
                    if (validatedDiary != null)
                    {
                        var cleanEntries = new Dictionary<string, DiaryEntry>(StringComparer.Ordinal);
                        if (validatedDiary.Entries != null)
                        {
                            foreach (var kv in validatedDiary.Entries)
                            {
                                if (!LocalFiles.IsDay(kv.Key) || kv.Value == null || !kv.Value.HasText) continue;
                                if (kv.Value.PriorityStatus < 0 || kv.Value.PriorityStatus >= DiaryEntry.PriorityLabels.Length) kv.Value.PriorityStatus = 0;
                                if (kv.Value.PracticeStatus < 0 || kv.Value.PracticeStatus >= DiaryEntry.PracticeLabels.Length) kv.Value.PracticeStatus = 0;
                                cleanEntries[kv.Key] = kv.Value;
                            }
                        }
                        validatedDiary.Entries = cleanEntries;
                        if (validatedDiary.Prompts == null) validatedDiary.Prompts = new Dictionary<string, DiaryPrompt>();
                        cleanDiaryJson = LocalFiles.Json(validatedDiary);
                    }
                }
                catch (Exception)
                {
                    throw new InvalidDataException("备份中的 three-lines.json 日志文件格式损坏，已取消导入。");
                }
            }

            string cleanStateJson = LocalFiles.Json(validatedState);
            bool hasProjects = validatedState.ProjectBook != null &&
                ((validatedState.ProjectBook.Projects != null && validatedState.ProjectBook.Projects.Count > 0) ||
                 (validatedState.ProjectBook.SessionToProject != null && validatedState.ProjectBook.SessionToProject.Count > 0) ||
                 (validatedState.ProjectBook.LegacyTaskToProject != null && validatedState.ProjectBook.LegacyTaskToProject.Count > 0));
            var preview = Summarize(validatedState, validatedDiary, cleanStateJson, cleanDiaryJson, hasProjects);
            preview.ExportedUtc=manifest==null?null:manifest.ExportedUtc;
            preview.FutureWorkflow=validatedState.WorkflowVersion>1;
            preview.HashesChecked=manifest!=null&&manifest.StateDigest!=null;
            if (validatedState.ProjectBook != null && validatedState.ProjectBook.IsFutureSchemaReadOnly)
            {
                preview.FutureProjectSchema = true;
                preview.ProjectImportWarning = "该备份包含更高版本的项目结构（Schema " + validatedState.ProjectBook.Schema + "），导入后将进入只读保护模式以避免字段丢失。";
            }
            else if (!hasProjects)
            {
                preview.ProjectImportWarning = "此备份不含项目资料；若本机已有项目，导入前将自动创建安全备份，导入后本机项目会被替换。";
            }
            if (homeRaw != null)
            {
                LocalExtensionEnvelope parsedHome;
                bool isFutureHome;
                string homeWarn, homeErr;
                if (!HomeStateStore.TryInspectJson(homeRaw, out parsedHome, out isFutureHome, out homeWarn, out homeErr))
                    throw new InvalidDataException(homeErr);
                preview.IncludesLocalExtensions = true;
                preview.FutureHomeSchema = isFutureHome;
                preview.HomeImportWarning = homeWarn ?? "";
                preview.Milestones = parsedHome != null && parsedHome.ProjectMilestones != null && parsedHome.ProjectMilestones.Items != null
                    ? parsedHome.ProjectMilestones.Items.Count : 0;
                if (parsedHome != null && parsedHome.ReadingState != null)
                {
                    if (parsedHome.ReadingState.Reviews != null) preview.ReadingReviews = parsedHome.ReadingState.Reviews.Count;
                    if (parsedHome.ReadingState.Cards != null)
                        preview.ReadingCustomCards = parsedHome.ReadingState.Cards.Count(c => c != null && !c.Deleted && (!c.IsBuiltin || c.UserEdited));
                }
                if (parsedHome != null && parsedHome.LeisurePrefs != null)
                    preview.LeisureFieldGuide = parsedHome.LeisurePrefs.FieldGuideCount;
                preview.ValidatedHomeJson = isFutureHome ? homeRaw : HomeStateStore.SerializeEnvelope(parsedHome);
            }
            return preview;
        }

        internal static string ApplyPackage(BackupPreview preview, string targetDataDir)
        {
            if(preview==null||String.IsNullOrWhiteSpace(preview.ValidatedStateJson))throw new InvalidDataException("请先校验备份。");
            return RestoreJournal.Apply(preview,targetDataDir,null);
        }

        internal static void StripDeviceState(SavedState state)
        {
            // 不携带源电脑的地址、设备列表、历史修订、待合并的日记或编辑权限。
            state.Cloud=new SyncOptions();
            var rules = state.Reminders == null ? null : state.Reminders.Rules;
            state.Reminders = new ReminderBook();
            if (rules != null)
                foreach (var item in rules)
                {
                    var rule = item.Value;
                    if (rule == null || String.IsNullOrWhiteSpace(rule.Id) || rule.Id != item.Key) continue;
                    rule.Enabled = false;
                    rule.Token = Guid.NewGuid().ToString("N");
                    state.Reminders.Rules.Add(item.Key, rule);
                }
            state.PendingReminder = state.PendingBreakOffer = false;

            if(state.Notebook!=null&&state.Notebook.Entries!=null)
                foreach(var note in state.Notebook.Entries)if(note!=null)note.PlanLinkOmitted=false;
            state.SyncPlanner=state.ShareDiary=state.DiaryForAi=false;
            if (state.ProjectBook!=null && state.ProjectBook.Flags!=null) state.ProjectBook.Flags.IncludeProjectsInAiReport=false;
            state.StickyWindow=state.IdeaEditorWindow=state.MiniNoteWindow=null;
            state.MiniWidgetPositioned=state.MiniWidgetVisible=false;
            state.MiniWidgetLeft=state.MiniWidgetTop=0;
            state.TreePin=null;state.TreeRoundSession=null;
            // 不向备份或换机包复制接续文字、正在计时的身份或会主动发声/静音的本机开关。
            state.ReturnStep=state.ReturnStepOwner=state.OpenFocusSession=null;
            state.OpenFocusLongBreak=state.QuietFullscreen=state.ForestAudioDuringFocus=false;
            state.MeetingUntil=0;state.DeskAudioVolume=state.DeskAudioPreset=0;
            state.TravelerStyle=state.FavoriteWalkSpot=state.WalkFlightMode=null;
            if(state.ProjectBook!=null&&state.ProjectBook.Flags!=null)
                state.ProjectBook.Flags.CoachPreviewUnreviewed=false;
            if(state.Digests!=null)
            {
                state.Digests.TextProvider=null;
                state.Digests.NumbersOnly=true;
                if(state.Digests.Reports!=null)foreach(var report in state.Digests.Reports.Values)
                    if(report!=null)report.RetryUtc=0;
                state.Digests.Automatic=state.Digests.Weekly=state.Digests.Monthly=false;
            }
            // 文件只用于恢复工作记录，不允许导入源电脑的进行中、暂停或中断计时。
            state.Timer=null;
        }

        internal static BackupPreview Current(SavedState state, DiaryBook diary)
        {
            return Summarize(state,diary,null,null,true);
        }

        static void VerifyPart(string value,string expected,string name)
        {
            if(expected==null&&value==null)return;
            if(value==null||expected==null||LocalFiles.Hash(value)!=expected)
                throw new InvalidDataException("备份校验失败，文件缺少或已变化："+name);
        }

        static BackupPreview Summarize(SavedState state, DiaryBook diary, string stateJson, string diaryJson, bool includeProjects)
        {
            int projCount = 0, assignCount = 0;
            if (includeProjects && state.ProjectBook != null)
            {
                if (state.ProjectBook.Projects != null) projCount = state.ProjectBook.Projects.Count;
                if (state.ProjectBook.SessionToProject != null) assignCount += state.ProjectBook.SessionToProject.Count;
                if (state.ProjectBook.LegacyTaskToProject != null) assignCount += state.ProjectBook.LegacyTaskToProject.Count;
            }
            var dates=diary!=null&&diary.Entries!=null?diary.Entries.Where(p=>p.Value!=null&&p.Value.HasText)
                .Select(p=>p.Key).OrderBy(k=>k,StringComparer.Ordinal).ToArray():new string[0];
            var entries=state.Notebook==null||state.Notebook.Entries==null?new List<TaskEntry>():state.Notebook.Entries;
            var links=entries.Where(n=>n!=null&&!String.IsNullOrEmpty(n.PlannerId)).ToArray();
            int missing=links.Count(n=>state.Planner==null||state.Planner.Find(n.PlannerId)==null);
            var totals=new WorkStatistics(LocalFiles.Parse<WorkRecords>(LocalFiles.Json(state.Work??new WorkRecords())),TimeZoneInfo.Local,()=>-1);
            return new BackupPreview {
                Check=MigrationCheck.Read(state),
                Plans=state.Planner==null||state.Planner.Items==null?0:state.Planner.Items.Count,
                Links=links.Length-missing,MissingLinks=missing,FirstDiary=dates.FirstOrDefault(),LastDiary=dates.LastOrDefault(),
                WorkTicks=totals.TotalTicks,RestTicks=totals.TotalRestTicks,
                Ideas=state.Ideas==null||state.Ideas.Entries==null?0:state.Ideas.Entries.Count,
                Reports=state.Digests==null||state.Digests.Reports==null?0:state.Digests.Reports.Count,
                Trees = state.Work != null && state.Work.Trees != null ? state.Work.Trees.Count : 0,
                Tasks = state.Notebook != null && state.Notebook.Entries != null ? state.Notebook.Entries.Count : 0,
                DiaryDays = diary != null && diary.Entries != null ? diary.Entries.Values.Count(e => e != null && e.HasText) : 0,
                Places = state.WalkPlaces != null ? state.WalkPlaces.Count : 0,
                Keepsakes = state.WalkKeepsakes != null ? state.WalkKeepsakes.Count : 0,
                Waypoints = state.WalkWaypoints != null ? state.WalkWaypoints.Count : 0,
                Projects = projCount,
                ProjectAssignments = assignCount,
                IncludesProjects = includeProjects && (projCount > 0 || assignCount > 0),
                HasDiary = diaryJson != null,
                ValidatedStateJson = stateJson,
                ValidatedDiaryJson = diaryJson
            };
        }

        static void WriteEntry(ZipArchive archive, string name, string content)
        {
            var entry = archive.CreateEntry(name, CompressionLevel.Optimal);
            using (var stream = entry.Open())
            {
                byte[] bytes = LocalFiles.Utf8.GetBytes(content);
                stream.Write(bytes, 0, bytes.Length);
            }
        }

        static ZipArchiveEntry FindEntry(ZipArchive archive, string fileName)
        {
            ZipArchiveEntry found=null;
            foreach (var e in archive.Entries)
            {
                string norm = (e.FullName ?? "").Replace('\\', '/');
                if (String.Equals(norm, fileName, StringComparison.OrdinalIgnoreCase) ||
                    norm.EndsWith("/" + fileName, StringComparison.OrdinalIgnoreCase))
                {
                    var parts=norm.Split('/');
                    if(parts.Length>2 || parts.Any(x=>String.IsNullOrWhiteSpace(x) || x=="." || x==".." || x.Contains(":")))
                        throw new InvalidDataException("迁移包中的记录路径不明确，请使用根目录或单层目录。");
                    if(found!=null)throw new InvalidDataException("迁移包内存在重复文件："+fileName);
                    found=e;
                }
            }
            return found;
        }

        static string ReadEntryText(ZipArchiveEntry entry, int maxBytes)
        {
            if (entry.Length > maxBytes) throw new InvalidDataException("备份条目 " + entry.Name + " 超出大小限制。");
            using (var input = entry.Open())
            using (var ms = new MemoryStream())
            {
                byte[] buf = new byte[16384];
                int read, total = 0;
                while ((read = input.Read(buf, 0, buf.Length)) > 0)
                {
                    total += read;
                    if (total > maxBytes) throw new InvalidDataException("备份条目 " + entry.Name + " 解压后超出大小限制。");
                    ms.Write(buf, 0, read);
                }
                return LocalFiles.Utf8.GetString(ms.ToArray());
            }
        }
    }
}
