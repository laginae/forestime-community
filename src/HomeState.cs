// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Text;

namespace Forestime
{
    // 统一本机扩展信封（home-state.json）：默认纯本机，不进云同步、不进 AI、不进默认迁移包。
    [DataContract]
    public sealed class LocalExtensionEnvelope : IExtensibleDataObject
    {
        // 新建档案从未使用过旧版格式。只给已确认为新建的档案记一次，不凭日期猜测。
        [DataMember(Name="nativeHome189",EmitDefaultValue=false)] internal bool NativeHome189;
        public const int CurrentSchemaVersion = 1;

        public ExtensionDataObject ExtensionData { get; set; }

        [DataMember(Name = "schemaVersion")] public int SchemaVersion = CurrentSchemaVersion;
        [DataMember(Name = "revision")] public int Revision;
        [DataMember(Name = "updatedUtcTicks")] public long UpdatedUtcTicks;
        [DataMember(Name = "homeLayout", EmitDefaultValue = false)] public HomeLayout HomeLayout;
        [DataMember(Name = "projectMilestones", EmitDefaultValue = false)] public ProjectMilestoneCollection ProjectMilestones;
        [DataMember(Name = "companionPrefs", EmitDefaultValue = false)] public CompanionPrefs CompanionPrefs;
        [DataMember(Name = "readingState", EmitDefaultValue = false)] public ReadingState ReadingState;
        [DataMember(Name = "leisurePrefs", EmitDefaultValue = false)] public LeisurePrefs LeisurePrefs;

        public bool IsFutureSchemaReadOnly
        {
            get
            {
                if (SchemaVersion > CurrentSchemaVersion) return true;
                if (HomeLayout != null && HomeLayout.IsFutureSchemaReadOnly) return true;
                if (ProjectMilestones != null && ProjectMilestones.IsFutureSchemaReadOnly) return true;
                if (CompanionPrefs != null && CompanionPrefs.IsFutureSchemaReadOnly) return true;
                if (ReadingState != null && ReadingState.IsFutureSchemaReadOnly) return true;
                if (LeisurePrefs != null && LeisurePrefs.IsFutureSchemaReadOnly) return true;
                return false;
            }
        }

        public string FutureSchemaDiagnostic()
        {
            if (SchemaVersion > CurrentSchemaVersion)
                return "书房扩展数据来自更新的版本（Envelope Schema " + SchemaVersion + "），当前处于只读保护状态，拒绝有损写回。";
            if (HomeLayout != null && HomeLayout.IsFutureSchemaReadOnly)
                return "家园布置来自更新的版本（HomeLayout Schema " + HomeLayout.SchemaVersion + "），当前处于只读保护状态。";
            if (ProjectMilestones != null && ProjectMilestones.IsFutureSchemaReadOnly)
                return "进度里程碑来自更新的版本（ProjectMilestones Schema " + ProjectMilestones.SchemaVersion + "），当前处于只读保护状态。";
            if (CompanionPrefs != null && CompanionPrefs.IsFutureSchemaReadOnly)
                return "伙伴偏好来自更新的版本（CompanionPrefs Schema " + CompanionPrefs.SchemaVersion + "），当前处于只读保护状态。";
            if (ReadingState != null && ReadingState.IsFutureSchemaReadOnly)
                return "书院阅读状态来自更新的版本（ReadingState Schema " + ReadingState.SchemaVersion + "），当前处于只读保护状态。";
            if (LeisurePrefs != null && LeisurePrefs.IsFutureSchemaReadOnly)
                return "休闲偏好来自更新的版本（LeisurePrefs Schema " + LeisurePrefs.SchemaVersion + "），当前处于只读保护状态。";
            return "";
        }

        public HomeLayout EnsureHomeLayout()
        {
            if (HomeLayout == null) HomeLayout = new HomeLayout();
            return HomeLayout;
        }

        public ProjectMilestoneCollection EnsureMilestones()
        {
            if (ProjectMilestones == null) ProjectMilestones = new ProjectMilestoneCollection();
            return ProjectMilestones;
        }

        public CompanionPrefs EnsureCompanionPrefs()
        {
            if (CompanionPrefs == null) CompanionPrefs = new CompanionPrefs();
            return CompanionPrefs;
        }

        public ReadingState EnsureReadingState()
        {
            if (ReadingState == null) ReadingState = new ReadingState();
            return ReadingState;
        }

        public LeisurePrefs EnsureLeisurePrefs()
        {
            if (LeisurePrefs == null) LeisurePrefs = new LeisurePrefs();
            return LeisurePrefs;
        }

        public void Normalize()
        {
            if (SchemaVersion <= 0) SchemaVersion = CurrentSchemaVersion;
            if (Revision < 0) Revision = 0;
            if (UpdatedUtcTicks < 0 || UpdatedUtcTicks > DateTime.MaxValue.Ticks) UpdatedUtcTicks = 0;
            if (HomeLayout == null) HomeLayout = new HomeLayout();
            HomeLayout.Normalize();
            if (ProjectMilestones == null) ProjectMilestones = new ProjectMilestoneCollection();
            ProjectMilestones.Normalize();
            if (CompanionPrefs != null) CompanionPrefs.Normalize();
            if (ReadingState != null) ReadingState.Normalize();
            if (LeisurePrefs != null) LeisurePrefs.Normalize();
        }

        public void BumpRevision()
        {
            if (Revision < Int32.MaxValue) Revision++;
            else Revision = 1;
            UpdatedUtcTicks = DateTime.UtcNow.Ticks;
        }

        public LocalExtensionEnvelope Copy()
        {
            return new LocalExtensionEnvelope
            {
                ExtensionData = ExtensionData,
                SchemaVersion = SchemaVersion,
                Revision = Revision,
                UpdatedUtcTicks = UpdatedUtcTicks,
                HomeLayout = HomeLayout == null ? null : HomeLayout.Copy(),
                ProjectMilestones = ProjectMilestones == null ? null : ProjectMilestones.Copy(),
                CompanionPrefs = CompanionPrefs == null ? null : CompanionPrefs.Copy(),
                ReadingState = ReadingState == null ? null : ReadingState.Copy(),
                LeisurePrefs = LeisurePrefs == null ? null : LeisurePrefs.Copy()
            };
        }
    }

    // 磁盘存储管理器：原子写、before-1.30 升级预备份、损坏文件归档与高版本只读拒绝写回。
    public sealed class HomeStateStore
    {
        public const string FileName = "home-state.json";
        public const int MaxFileBytes = 8 * 1024 * 1024;

        public readonly string DirectoryPath;
        public string LastError { get; private set; }
        public string RawReadOnlyJson { get; private set; }
        public bool WasRecoveredFromCorruption { get; private set; }
        internal string WriteBlockReason { get; private set; }
        bool stageOnly;
        readonly bool emptyAtOpen;

        // 测试注入钩子：若不为 null，Save 时改走此回调以便精确验证写入失败回滚。
        public Func<string, byte[], bool> AtomicWriteOverride;

        public string FilePath { get { return Path.Combine(DirectoryPath, FileName); } }
        public string V130UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.30"); } }
        public string V131UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.31"); } }
        public string V132UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.32"); } }
        public string V133UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.33"); } }
        public string V137UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.37"); } }

        public HomeStateStore(string directoryPath)
        {
            if (String.IsNullOrWhiteSpace(directoryPath))
                throw new ArgumentException("数据目录无效。");
            DirectoryPath = directoryPath;
            emptyAtOpen = !File.Exists(FilePath) && !File.Exists(Path.Combine(directoryPath,"state.json")) &&
                !File.Exists(Path.Combine(directoryPath,"state.json.bak")) && !File.Exists(Path.Combine(directoryPath,"three-lines.json"));
            LastError = "";
        }

        static DataContractJsonSerializer CreateSerializer()
        {
            var settings = new DataContractJsonSerializerSettings { UseSimpleDictionaryFormat = true };
            return new DataContractJsonSerializer(typeof(LocalExtensionEnvelope), settings);
        }

        public static string SerializeEnvelope(LocalExtensionEnvelope envelope)
        {
            using (var ms = new MemoryStream())
            {
                CreateSerializer().WriteObject(ms, envelope ?? new LocalExtensionEnvelope());
                return LocalFiles.Utf8.GetString(ms.ToArray());
            }
        }

        public static LocalExtensionEnvelope DeserializeEnvelope(string json)
        {
            if (String.IsNullOrWhiteSpace(json)) throw new SerializationException("空 JSON 内容。");
            using (var ms = new MemoryStream(LocalFiles.Utf8.GetBytes(json)))
            {
                var obj = (LocalExtensionEnvelope)CreateSerializer().ReadObject(ms);
                if (obj == null || obj.SchemaVersion < 0)
                    throw new SerializationException("无效的扩展信封版本。");
                return obj;
            }
        }

        public LocalExtensionEnvelope Load()
        {
            LastError = "";
            RawReadOnlyJson = null;
            WasRecoveredFromCorruption = false;
            WriteBlockReason = "";
            string raw;
            try
            {
                // 文件被占用、无权读取、超限都不是内容损坏。不要将临时的空白显示写回。
                using (var file = new FileStream(FilePath, FileMode.Open, FileAccess.Read, FileShare.Read))
                {
                    if (file.Length > MaxFileBytes)
                        return ProtectOriginal("林地存档超过 8 MiB，已保护原文件。请先备份并检查 home-state.json。");
                    using (var reader = new StreamReader(file, LocalFiles.Utf8, true))
                        raw = reader.ReadToEnd();
                }
            }
            catch (FileNotFoundException) { return DefaultEnvelope(); }
            catch (DirectoryNotFoundException) { return DefaultEnvelope(); }
            catch (DecoderFallbackException) { return ArchiveCorruption(); }
            catch (Exception ex)
            {
                if (!ReviewLog.IsFileError(ex)) throw;
                return ProtectOriginal("暂时无法读取林地存档，已停止写入。请检查文件占用和目录权限后重启森时。");
            }
            try
            {
                var loaded = DeserializeEnvelope(raw);
                if (loaded.IsFutureSchemaReadOnly)
                {
                    RawReadOnlyJson = raw;
                    if (loaded.HomeLayout == null) loaded.HomeLayout = new HomeLayout();
                    if (loaded.ProjectMilestones == null) loaded.ProjectMilestones = new ProjectMilestoneCollection();
                    // 仅确保运行时展示安全，绝不覆写磁盘原文件。
                    EnsureDisplaySafeReadOnly(loaded);
                    return loaded;
                }
                loaded.Normalize();
                return loaded;
            }
            catch (SerializationException) { return ArchiveCorruption(); }
            catch (System.Xml.XmlException) { return ArchiveCorruption(); }
            catch (Exception)
            {
                return ProtectOriginal("林地存档无法解析，已停止写入并保留原文件。");
            }
        }

        static LocalExtensionEnvelope DefaultEnvelope()
        {
            var fresh = new LocalExtensionEnvelope();
            fresh.Normalize();
            return fresh;
        }

        LocalExtensionEnvelope ProtectOriginal(string message)
        {
            WriteBlockReason = LastError = message;
            return DefaultEnvelope();
        }

        LocalExtensionEnvelope ArchiveCorruption()
        {
            try
            {
                string archive = Path.Combine(DirectoryPath,
                    "home-state.unreadable-" + DateTime.Now.ToString("yyyyMMdd-HHmmssfff", CultureInfo.InvariantCulture) + ".json");
                File.Copy(FilePath, archive, false);
            }
            catch (Exception)
            {
                return ProtectOriginal("林地存档解析失败，且无法建立备份。已停止写入并保留原文件。");
            }
            WasRecoveredFromCorruption = true;
            LastError = "林地存档未能读取，已归档受损文件并恢复默认布置。";
            return DefaultEnvelope();
        }

        static void EnsureDisplaySafeReadOnly(LocalExtensionEnvelope env)
        {
            if (env.HomeLayout != null)
            {
                if (!HomeCatalog.IsValidRoom(env.HomeLayout.RoomKey)) env.HomeLayout.RoomKey = HomeCatalog.DefaultRoomKey;
                if (!HomeCatalog.IsValidTheme(env.HomeLayout.ThemeKey)) env.HomeLayout.ThemeKey = HomeCatalog.DefaultThemeKey;
                if (env.HomeLayout.Slots == null) env.HomeLayout.Slots = HomeCatalog.RecommendedSlots(env.HomeLayout.ThemeKey);
            }
            if (env.ProjectMilestones != null && env.ProjectMilestones.Items == null)
                env.ProjectMilestones.Items = new List<ProjectMilestone>();
            if (env.CompanionPrefs != null)
            {
                if (env.CompanionPrefs.NatureNotes == null)
                    env.CompanionPrefs.NatureNotes = new List<NatureNoteEntry>();
                if (!CompanionCatalog.IsValidAppearance(env.CompanionPrefs.Appearance))
                    env.CompanionPrefs.Appearance = CompanionCatalog.DefaultAppearance;
                if (!CompanionCatalog.IsValidMode(env.CompanionPrefs.Mode))
                    env.CompanionPrefs.Mode = CompanionCatalog.DefaultMode;
                if (!CompanionCatalog.IsValidWildlifeMode(env.CompanionPrefs.WildlifeMode))
                    env.CompanionPrefs.WildlifeMode = CompanionCatalog.DefaultWildlifeMode;
                if (env.CompanionPrefs.Nickname == null)
                    env.CompanionPrefs.Nickname = "";
            }
            if (env.ReadingState != null)
            {
                if (env.ReadingState.Prefs == null) env.ReadingState.Prefs = new ReadingPrefs();
                env.ReadingState.Prefs.Normalize();
                if (env.ReadingState.Groups == null) env.ReadingState.Groups = new List<ReadingGroupRecord>();
                if (env.ReadingState.Cards == null) env.ReadingState.Cards = new List<ReadingCardRecord>();
                if (env.ReadingState.Reviews == null) env.ReadingState.Reviews = new Dictionary<string, ReadingReviewRecord>(StringComparer.Ordinal);
                if (env.ReadingState.UndoStack == null) env.ReadingState.UndoStack = new List<ReadingUndoEntry>();
            }
            if (env.LeisurePrefs != null)
            {
                if (env.LeisurePrefs.FieldGuide == null)
                    env.LeisurePrefs.FieldGuide = new List<LeisureFieldGuideEntry>();
                if (!LeisureCatalog.IsValidBoatRoute(env.LeisurePrefs.PreferredBoatRoute))
                    env.LeisurePrefs.PreferredBoatRoute = LeisureCatalog.DefaultBoatRoute;
                if (!LeisureCatalog.IsValidBikeRoute(env.LeisurePrefs.PreferredBikeRoute))
                    env.LeisurePrefs.PreferredBikeRoute = LeisureCatalog.DefaultBikeRoute;
                if (!LeisureCatalog.IsValidAnglingMode(env.LeisurePrefs.AnglingMode))
                    env.LeisurePrefs.AnglingMode = LeisureCatalog.DefaultAnglingMode;
                if (!String.IsNullOrEmpty(env.LeisurePrefs.LastSafeSpot) && !LeisureCatalog.IsValidSafeSpot(env.LeisurePrefs.LastSafeSpot))
                    env.LeisurePrefs.SafeSpotRecovered = true;
            }
        }

        public bool Save(LocalExtensionEnvelope envelope)
        {
            if (!String.IsNullOrEmpty(WriteBlockReason) || !String.IsNullOrEmpty(RawReadOnlyJson))
            {
                LastError = !String.IsNullOrEmpty(WriteBlockReason) ? WriteBlockReason : "林地存档来自更高版本，暂时只读。";
                return false;
            }
            if (envelope == null)
            {
                LastError = "扩展数据对象为空。";
                return false;
            }
            if (envelope.IsFutureSchemaReadOnly)
            {
                LastError = envelope.FutureSchemaDiagnostic();
                return false;
            }
            if (stageOnly) return true;
            try
            {
                if(emptyAtOpen && !File.Exists(FilePath)) envelope.NativeHome189=true;
                string json = SerializeEnvelope(envelope);
                byte[] bytes = LocalFiles.Utf8.GetBytes(json);
                if (bytes.Length > MaxFileBytes)
                {
                    LastError = "本次保存将超过 8 MiB，已保留上次的林地存档。";
                    return false;
                }
                Directory.CreateDirectory(DirectoryPath);
                if (!envelope.NativeHome189)
                {
                    EnsureBeforeV130Backup();
                    EnsureBeforeV131Backup();
                    EnsureBeforeV132Backup();
                    EnsureBeforeV133Backup();
                }
                if (!envelope.NativeHome189 && File.Exists(FilePath))
                {
                    string original = Path.Combine(V137UpgradeSnapshot, FileName);
                    if (!File.Exists(original))
                    {
                        Directory.CreateDirectory(V137UpgradeSnapshot);
                        LocalFiles.Atomic(original, File.ReadAllBytes(FilePath));
                    }
                }
                if (AtomicWriteOverride != null)
                {
                    if (!AtomicWriteOverride(FilePath, bytes))
                    {
                        LastError = "书房设置写入磁盘失败，已恢复上次保存的布置。";
                        return false;
                    }
                }
                else
                {
                    LocalFiles.Atomic(FilePath, bytes);
                }
                LastError = "";
                return true;
            }
            catch (Exception)
            {
                LastError = "书房设置暂时无法保存，已恢复上次保存的布置。";
                return false;
            }
        }

        // 先在副本执行各模块已有的清理规则，合并成一次写入。主历史提交失败时按原字节恢复。
        internal bool ResetWithHistory(LocalExtensionEnvelope current, Func<bool> commitHistory,
            out LocalExtensionEnvelope result, out string error)
        {
            result = current;
            error = WriteBlockReason ?? "";
            if (current.IsFutureSchemaReadOnly) error = current.FutureSchemaDiagnostic();
            if (error.Length > 0) return false;
            var pending = current.Copy();
            var staging = new HomeStateStore(DirectoryPath) { stageOnly = true };
            var room = pending.EnsureHomeLayout();
            if (!String.IsNullOrEmpty(room.DisplaySpecies))
            {
                room.DisplaySpecies = null;
                room.Revision = room.Revision < Int32.MaxValue ? room.Revision + 1 : 1;
                pending.BumpRevision();
            }
            if (!new ProjectMilestoneStore(staging, pending).ClearAll(out error) ||
                !new CompanionPrefsStore(staging, pending).ClearPersonalData(out error) ||
                !new ReadingStore(staging, pending).ClearPersonalData(out error) ||
                !new LeisurePrefsStore(staging, pending).ClearPersonalData(out error)) return false;
            bool changed = pending.Revision != current.Revision;
            byte[] original = null;
            if (changed)
            {
                try { original = File.ReadAllBytes(FilePath); }
                catch (FileNotFoundException) { }
                catch (DirectoryNotFoundException) { }
                catch (Exception ex)
                {
                    if (!ReviewLog.IsFileError(ex)) throw;
                    error = "无法备份当前林地存档，未重置历史。";
                    return false;
                }
                if (!Save(pending)) { error = LastError; return false; }
            }
            bool committed = false;
            try { committed = commitHistory(); }
            finally
            {
                if (!committed && changed)
                {
                    try
                    {
                        if (original == null) File.Delete(FilePath);
                        else LocalFiles.Atomic(FilePath, original);
                    }
                    catch (Exception ex)
                    {
                        if (!ReviewLog.IsFileError(ex)) throw;
                        error = "主历史未重置，林地存档回滚失败，请检查存储目录。";
                        try
                        {
                            if (original != null)
                            {
                                string rescue = Path.Combine(DirectoryPath, "home-state.recovery-" + Guid.NewGuid().ToString("N") + ".json");
                                LocalFiles.Atomic(rescue, original);
                                error += " 已保留原档 " + rescue;
                            }
                        }
                        catch (Exception) { error += " 请保持程序开启并检查磁盘权限。"; }
                    }
                }
            }
            if (committed) result = pending;
            return committed;
        }

        public string ExportOptInJson(LocalExtensionEnvelope envelope)
        {
            if (!String.IsNullOrEmpty(WriteBlockReason) || WasRecoveredFromCorruption)
                throw new InvalidDataException("林地存档读取失败，已取消导出以免误用空白备份。");
            if (envelope != null && envelope.IsFutureSchemaReadOnly && !String.IsNullOrEmpty(RawReadOnlyJson))
                return RawReadOnlyJson;
            return SerializeEnvelope(envelope ?? new LocalExtensionEnvelope());
        }

        // 供 DataTransfer 显式勾选导出/导入使用：严格校验 home-state.json，高版本只读保留原字节。
        public static bool TryInspectJson(
            string rawJson,
            out LocalExtensionEnvelope envelope,
            out bool isFutureReadOnly,
            out string warning,
            out string error)
        {
            envelope = null;
            isFutureReadOnly = false;
            warning = "";
            error = "";
            if (String.IsNullOrWhiteSpace(rawJson))
            {
                error = "备份中的 home-state.json 内容为空。";
                return false;
            }
            if (LocalFiles.Utf8.GetByteCount(rawJson) > MaxFileBytes)
            {
                error = "备份中的 home-state.json 超出大小限制。";
                return false;
            }
            try
            {
                var parsed = DeserializeEnvelope(rawJson);
                if (parsed.IsFutureSchemaReadOnly)
                {
                    isFutureReadOnly = true;
                    warning = parsed.FutureSchemaDiagnostic();
                    EnsureDisplaySafeReadOnly(parsed);
                }
                else
                {
                    parsed.Normalize();
                }
                envelope = parsed;
                return true;
            }
            catch (Exception)
            {
                error = "备份中的 home-state.json 格式损坏，已取消导入。";
                return false;
            }
        }

        public static void ApplyOptInJson(string targetDataDir, string validatedJson, string backupDir)
        {
            if (String.IsNullOrWhiteSpace(targetDataDir) || String.IsNullOrWhiteSpace(validatedJson)) return;
            if (LocalFiles.Utf8.GetByteCount(validatedJson) > MaxFileBytes)
                throw new InvalidDataException("林地存档超过 8 MiB，已取消导入。");
            Directory.CreateDirectory(targetDataDir);
            string dest = Path.Combine(targetDataDir, FileName);
            if (!String.IsNullOrWhiteSpace(backupDir) && File.Exists(dest))
            {
                Directory.CreateDirectory(backupDir);
                File.Copy(dest, Path.Combine(backupDir, FileName), true);
            }
            LocalFiles.Atomic(dest, LocalFiles.Utf8.GetBytes(validatedJson));
        }

        void EnsureBeforeV130Backup()
        {
            string stateFile = Path.Combine(DirectoryPath, "state.json");
            if (!File.Exists(stateFile) || Directory.Exists(V130UpgradeSnapshot)) return;

            string root = Path.GetDirectoryName(V130UpgradeSnapshot);
            Directory.CreateDirectory(root);
            string staging = Path.Combine(root, "pending-v130-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(staging);
            try
            {
                File.Copy(stateFile, Path.Combine(staging, "state.json"), true);
                string diaryFile = Path.Combine(DirectoryPath, "three-lines.json");
                if (File.Exists(diaryFile))
                    File.Copy(diaryFile, Path.Combine(staging, "three-lines.json"), true);
                if (File.Exists(FilePath))
                    File.Copy(FilePath, Path.Combine(staging, FileName), true);

                try
                {
                    Directory.Move(staging, V130UpgradeSnapshot);
                }
                catch (IOException)
                {
                    CopyStagingFallback(staging, V130UpgradeSnapshot);
                }
                catch (UnauthorizedAccessException)
                {
                    CopyStagingFallback(staging, V130UpgradeSnapshot);
                }
            }
            finally
            {
                if (Directory.Exists(staging))
                {
                    try { Directory.Delete(staging, true); } catch { }
                }
            }
        }

        void EnsureBeforeV131Backup()
        {
            string stateFile = Path.Combine(DirectoryPath, "state.json");
            bool hasPrior = File.Exists(FilePath) || File.Exists(stateFile);
            if (!hasPrior || Directory.Exists(V131UpgradeSnapshot)) return;

            string root = Path.GetDirectoryName(V131UpgradeSnapshot);
            Directory.CreateDirectory(root);
            string staging = Path.Combine(root, "pending-v131-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(staging);
            try
            {
                if (File.Exists(FilePath))
                    File.Copy(FilePath, Path.Combine(staging, FileName), true);
                if (File.Exists(stateFile))
                    File.Copy(stateFile, Path.Combine(staging, "state.json"), true);
                string diaryFile = Path.Combine(DirectoryPath, "three-lines.json");
                if (File.Exists(diaryFile))
                    File.Copy(diaryFile, Path.Combine(staging, "three-lines.json"), true);

                try
                {
                    Directory.Move(staging, V131UpgradeSnapshot);
                }
                catch (IOException)
                {
                    CopyStagingFallback(staging, V131UpgradeSnapshot);
                }
                catch (UnauthorizedAccessException)
                {
                    CopyStagingFallback(staging, V131UpgradeSnapshot);
                }
            }
            finally
            {
                if (Directory.Exists(staging))
                {
                    try { Directory.Delete(staging, true); } catch { }
                }
            }
        }

        void EnsureBeforeV132Backup()
        {
            string stateFile = Path.Combine(DirectoryPath, "state.json");
            bool hasPrior = File.Exists(FilePath) || File.Exists(stateFile);
            if (!hasPrior || Directory.Exists(V132UpgradeSnapshot)) return;

            string root = Path.GetDirectoryName(V132UpgradeSnapshot);
            Directory.CreateDirectory(root);
            string staging = Path.Combine(root, "pending-v132-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(staging);
            try
            {
                if (File.Exists(FilePath))
                    File.Copy(FilePath, Path.Combine(staging, FileName), true);
                if (File.Exists(stateFile))
                    File.Copy(stateFile, Path.Combine(staging, "state.json"), true);
                string diaryFile = Path.Combine(DirectoryPath, "three-lines.json");
                if (File.Exists(diaryFile))
                    File.Copy(diaryFile, Path.Combine(staging, "three-lines.json"), true);

                try
                {
                    Directory.Move(staging, V132UpgradeSnapshot);
                }
                catch (IOException)
                {
                    CopyStagingFallback(staging, V132UpgradeSnapshot);
                }
                catch (UnauthorizedAccessException)
                {
                    CopyStagingFallback(staging, V132UpgradeSnapshot);
                }
            }
            finally
            {
                if (Directory.Exists(staging))
                {
                    try { Directory.Delete(staging, true); } catch { }
                }
            }
        }

        void EnsureBeforeV133Backup()
        {
            string stateFile = Path.Combine(DirectoryPath, "state.json");
            bool hasPrior = File.Exists(FilePath) || File.Exists(stateFile);
            if (!hasPrior || Directory.Exists(V133UpgradeSnapshot)) return;

            string root = Path.GetDirectoryName(V133UpgradeSnapshot);
            Directory.CreateDirectory(root);
            string staging = Path.Combine(root, "pending-v133-" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(staging);
            try
            {
                if (File.Exists(FilePath))
                    File.Copy(FilePath, Path.Combine(staging, FileName), true);
                if (File.Exists(stateFile))
                    File.Copy(stateFile, Path.Combine(staging, "state.json"), true);
                string diaryFile = Path.Combine(DirectoryPath, "three-lines.json");
                if (File.Exists(diaryFile))
                    File.Copy(diaryFile, Path.Combine(staging, "three-lines.json"), true);

                try
                {
                    Directory.Move(staging, V133UpgradeSnapshot);
                }
                catch (IOException)
                {
                    CopyStagingFallback(staging, V133UpgradeSnapshot);
                }
                catch (UnauthorizedAccessException)
                {
                    CopyStagingFallback(staging, V133UpgradeSnapshot);
                }
            }
            finally
            {
                if (Directory.Exists(staging))
                {
                    try { Directory.Delete(staging, true); } catch { }
                }
            }
        }

        static void CopyStagingFallback(string staging, string target)
        {
            Directory.CreateDirectory(target);
            string[] files = Directory.GetFiles(staging);
            for (int i = 0; i < files.Length; i++)
            {
                string dest = Path.Combine(target, Path.GetFileName(files[i]));
                LocalFiles.Atomic(dest, File.ReadAllBytes(files[i]));
            }
        }
    }
}
