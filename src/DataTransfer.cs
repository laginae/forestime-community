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
        internal int Trees;
        internal int Tasks;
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
        internal bool FutureProjectSchema;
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

        // 迁移的是用户选择的历史和偏好。云端副本可能含邮箱、设备名、冲突旧值或已删除记录。
        // 在导出副本和导入预览两个方向都清理，绝不把来源设备的授权视为新设备的授权。
        static void DetachDevice(SavedState state)
        {
            state.Cloud = new SyncOptions();
            state.DiaryForAi = state.ShareDiary = false;
            if (state.Digests != null)
                state.Digests.Automatic = state.Digests.Weekly = state.Digests.Monthly = false;
            if (state.ProjectBook != null && state.ProjectBook.Flags != null)
                state.ProjectBook.Flags.CoachPreviewUnreviewed = false;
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
            var cleanState = LocalFiles.Parse<SavedState>(LocalFiles.Json(state ?? new SavedState()));
            DetachDevice(cleanState);
            if (cleanState.Timer != null && cleanState.Timer.State == (int)RunState.Running)
            {
                cleanState.Timer.State = (int)RunState.Idle;
                cleanState.Timer.IsBreak = false;
                cleanState.Timer.IsLongBreak = false;
                cleanState.Timer.IsBreakDelay = false;
                cleanState.Timer.IsReminderDelay = false;
            }
            // 本机专用外观、收藏视角与飞行模式偏好不写入离线迁移包，与文档隐私边界保持一致
            cleanState.TravelerStyle = null;
            cleanState.TreePin = null;
            cleanState.TreeRoundSession = null;
            cleanState.FavoriteWalkSpot = null;
            cleanState.WalkFlightMode = null;
            if (!includeProjects)
            {
                cleanState.ProjectBook = null;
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

            string fullPath = Path.GetFullPath(destinationZip);
            Directory.CreateDirectory(Path.GetDirectoryName(fullPath));
            string temp = fullPath + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                using (var fs = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                using (var archive = new ZipArchive(fs, ZipArchiveMode.Create, true, Encoding.UTF8))
                {
                    WriteEntry(archive, "manifest.json", LocalFiles.Json(manifest));
                    WriteEntry(archive, "state.json", stateJson);
                    if (diaryJson != null) WriteEntry(archive, "three-lines.json", diaryJson);
                    if (exportedHome && homeJson != null) WriteEntry(archive, HomeStateStore.FileName, homeJson);
                }
                if (File.Exists(fullPath)) LocalFiles.Replace(temp, fullPath, null);
                else File.Move(temp, fullPath);
            }
            finally
            {
                if (File.Exists(temp)) File.Delete(temp);
            }
            return preview;
        }

        internal static BackupPreview InspectPackage(string sourcePath)
        {
            if (String.IsNullOrWhiteSpace(sourcePath) || !File.Exists(sourcePath))
                throw new FileNotFoundException("未找到指定的备份文件。");
            var info = new FileInfo(sourcePath);
            if (info.Length <= 0 || info.Length > MaxArchiveBytes)
                throw new InvalidDataException("备份文件大小超出允许范围（最大 64 MB）。");

            string stateRaw = null;
            string diaryRaw = null;
            string homeRaw = null;

            if (sourcePath.EndsWith(".zip", StringComparison.OrdinalIgnoreCase))
            {
                using (var fs = new FileStream(sourcePath, FileMode.Open, FileAccess.Read, FileShare.Read))
                using (var archive = new ZipArchive(fs, ZipArchiveMode.Read, false, Encoding.UTF8))
                {
                    var stateEntry = FindEntry(archive, "state.json");
                    if (stateEntry == null) throw new InvalidDataException("压缩包内未找到 state.json。");
                    stateRaw = ReadEntryText(stateEntry, MaxStateBytes);
                    var diaryEntry = FindEntry(archive, "three-lines.json");
                    if (diaryEntry != null) diaryRaw = ReadEntryText(diaryEntry, MaxDiaryBytes);
                    var homeEntry = FindEntry(archive, HomeStateStore.FileName);
                    if (homeEntry != null) homeRaw = ReadEntryText(homeEntry, HomeStateStore.MaxFileBytes);
                }
            }
            else if (sourcePath.EndsWith(".json", StringComparison.OrdinalIgnoreCase))
            {
                if (info.Length > MaxStateBytes) throw new InvalidDataException("状态文件过大。");
                stateRaw = File.ReadAllText(sourcePath, LocalFiles.Utf8);
                // 单文件只读取用户点选的内容。附带日志或家园必须明确选择完整迁移包。
            }
            else
            {
                throw new InvalidDataException("请选择森时迁移包（.zip）或 state.json 文件。");
            }

            if (String.IsNullOrWhiteSpace(stateRaw))
                throw new InvalidDataException("备份中的 state.json 内容为空。");

            // 通过独立临时 StateStore 走一遍完整的加载校验与字段白名单标准化
            string probeDir = Path.Combine(Path.GetTempPath(), "forestime-community-import-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(probeDir);
            SavedState validatedState;
            try
            {
                string probeFile = Path.Combine(probeDir, "state.json");
                File.WriteAllText(probeFile, stateRaw, LocalFiles.Utf8);
                var probeStore = new StateStore(probeDir);
                validatedState = probeStore.Load();
                if (!String.IsNullOrEmpty(probeStore.LastError))
                    throw new InvalidDataException("备份状态文件格式无法解析：" + probeStore.LastError);
            }
            finally
            {
                try { Directory.Delete(probeDir, true); } catch { }
            }

            validatedState.TreePin = null;
            validatedState.TreeRoundSession = null;
            DetachDevice(validatedState);
            if (validatedState.Timer != null && validatedState.Timer.State == (int)RunState.Running)
            {
                validatedState.Timer.State = (int)RunState.Idle;
                validatedState.Timer.IsBreak = false;
                validatedState.Timer.IsLongBreak = false;
                validatedState.Timer.IsBreakDelay = false;
                validatedState.Timer.IsReminderDelay = false;
            }

            DiaryBook validatedDiary = null;
            string cleanDiaryJson = null;
            if (!String.IsNullOrWhiteSpace(diaryRaw))
            {
                try
                {
                    validatedDiary = LocalFiles.Parse<DiaryBook>(diaryRaw);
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
            if (preview == null || String.IsNullOrWhiteSpace(preview.ValidatedStateJson))
                throw new ArgumentException("没有可导入的已校验数据。");
            Directory.CreateDirectory(targetDataDir);

            // 导入前自动保留本机当前数据快照，避免误覆写
            string backupDir = Path.Combine(targetDataDir, "import-backups",
                DateTime.Now.ToString("yyyyMMdd-HHmmssfff", CultureInfo.InvariantCulture) + "-" + Guid.NewGuid().ToString("N").Substring(0, 4));
            Directory.CreateDirectory(backupDir);
            string curState = Path.Combine(targetDataDir, "state.json");
            string curDiary = Path.Combine(targetDataDir, "three-lines.json");
            string curHome = Path.Combine(targetDataDir, HomeStateStore.FileName);
            var paths = new[] { curState, curDiary, curHome };
            var backed = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var file in paths)
            {
                try
                {
                    File.Copy(file, Path.Combine(backupDir, Path.GetFileName(file)), false);
                    backed.Add(file);
                }
                catch (FileNotFoundException) { } // 初次导入可能尚无本机文件。其他读取错误必须中止。
            }
            var written = new List<string>();
            try
            {
                LocalFiles.Atomic(curState, LocalFiles.Utf8.GetBytes(preview.ValidatedStateJson));
                written.Add(curState);
                if (preview.HasDiary && !String.IsNullOrEmpty(preview.ValidatedDiaryJson))
                {
                    LocalFiles.Atomic(curDiary, LocalFiles.Utf8.GetBytes(preview.ValidatedDiaryJson));
                    written.Add(curDiary);
                }
                if (!String.IsNullOrEmpty(preview.ValidatedHomeJson))
                    HomeStateStore.ApplyOptInJson(targetDataDir, preview.ValidatedHomeJson, null);
            }
            catch (Exception failure)
            {
                var failed = new List<string>();
                for (int i = written.Count - 1; i >= 0; i--)
                {
                    string file = written[i];
                    try
                    {
                        if (backed.Contains(file))
                            LocalFiles.Atomic(file, File.ReadAllBytes(Path.Combine(backupDir, Path.GetFileName(file))));
                        else File.Delete(file);
                    }
                    catch (Exception) { failed.Add(Path.GetFileName(file)); }
                }
                if (failed.Count != 0)
                    throw new IOException("导入中断，未能恢复 " + String.Join("、", failed) + "。请使用原档备份 " + backupDir, failure);
                throw new IOException("导入未完成，已保留原数据。" + failure.Message, failure);
            }
            return backupDir;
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
            return new BackupPreview {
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
            foreach (var e in archive.Entries)
            {
                string norm = (e.FullName ?? "").Replace('\\', '/').TrimStart('/');
                if (String.Equals(norm, fileName, StringComparison.OrdinalIgnoreCase) ||
                    norm.EndsWith("/" + fileName, StringComparison.OrdinalIgnoreCase))
                    return e;
            }
            return null;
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
