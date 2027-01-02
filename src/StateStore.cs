// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;

namespace Forestime
{
    // 只复制存档数据。值类型、字符串和不由界面改写的未知扩展数据可共享。
    // 本机工作簿中的集合和可变条目均分离，后台线程从不遍历界面正在编辑的容器。
    internal static class StateSnapshot
    {
        static readonly System.Reflection.MethodInfo CloneObject = typeof(object).GetMethod("MemberwiseClone",
            System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);
        [ThreadStatic] static Dictionary<Type, System.Reflection.FieldInfo[]> mutable;
        internal static SavedState Copy(SavedState source)
        {
            if (mutable == null) mutable = new Dictionary<Type, System.Reflection.FieldInfo[]>();
            return (SavedState)CopyValue(source, 0);
        }
        static object CopyValue(object source, int depth)
        {
            if (source == null || source is string) return source;
            var type = source.GetType();
            if (type.IsValueType) return source;
            if (depth > 64) throw new InvalidDataException("记录层级异常。");
            if (type.IsArray)
            {
                var values=(Array)((Array)source).Clone();
                if (!type.GetElementType().IsValueType)
                    for(int i=0;i<values.Length;i++) values.SetValue(CopyValue(values.GetValue(i),depth+1),i);
                return values;
            }
            if(source is HashSet<int>) return new HashSet<int>((HashSet<int>)source);
            if(source is HashSet<string>) return new HashSet<string>((HashSet<string>)source,((HashSet<string>)source).Comparer);
            var list = source as System.Collections.IList;
            if (list != null)
            {
                var copy = (System.Collections.IList)Activator.CreateInstance(type, new object[]{list.Count});
                foreach(var item in list) copy.Add(CopyValue(item,depth+1));
                return copy;
            }
            var dict = source as System.Collections.IDictionary;
            if (dict != null)
            {
                var copy=(System.Collections.IDictionary)Activator.CreateInstance(type);
                foreach(System.Collections.DictionaryEntry item in dict) copy.Add(item.Key,CopyValue(item.Value,depth+1));
                return copy;
            }
            System.Reflection.FieldInfo[] fields;
            if(!mutable.TryGetValue(type,out fields))
            {
                var needed=new List<System.Reflection.FieldInfo>();
                foreach(var field in type.GetFields(System.Reflection.BindingFlags.NonPublic|
                    System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.Public))
                {
                    if(!field.FieldType.IsValueType && field.FieldType!=typeof(string) &&
                        Attribute.IsDefined(field,typeof(DataMemberAttribute))) needed.Add(field);
                }
                foreach (var property in type.GetProperties(System.Reflection.BindingFlags.NonPublic|
                    System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.Public))
                {
                    if(property.PropertyType.IsValueType || property.PropertyType==typeof(string) ||
                        !Attribute.IsDefined(property,typeof(DataMemberAttribute)))continue;
                    var backing=type.GetField("<"+property.Name+">k__BackingField",
                        System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance);
                    if(backing==null)throw new InvalidDataException("需要为可变属性定义快照规则。");
                    needed.Add(backing);
                }
                mutable.Add(type,fields=needed.ToArray());
            }
            var result=CloneObject.Invoke(source,null);
            foreach(var field in fields) field.SetValue(result,CopyValue(field.GetValue(source),depth+1));
            return result;
        }
    }

    public sealed partial class StateStore
    {
        internal const string ReminderBackupTemp = "state.json.bak.tmp";
        public readonly string DirectoryPath;
        public volatile string LastError = "";
        string PathName { get { return Path.Combine(DirectoryPath, "state.json"); } }
        public string UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.14"); } }
        public string V129UpgradeSnapshot { get { return Path.Combine(DirectoryPath, "upgrade-backups", "before-1.29"); } }
        public StateStore(string directory) { DirectoryPath = directory; }

        // 主库读取失败时不能让下一次自动保存把唯一可用的 .bak 轮换掉。
        public bool WriteBlocked { get; private set; }
        internal bool CanChooseCopy { get; private set; }
        internal SavedState Partial, Candidate;
        internal string CandidateStamp, CandidateFile, CandidateDigest;
        internal string RecoveryIssue = "";
        internal string[] InvalidPlans = new string[0];
        bool migrationChecked, needsProjectSnapshot, initialized;
        string brokenDigest;
        const string NoFile = "-";

        static string CurrentDigest(string file)
        {
            DataTransfer.RegularPath(file);
            try
            {
                using (var input = File.OpenRead(file))
                using (var hash = System.Security.Cryptography.SHA256.Create())
                    return BitConverter.ToString(hash.ComputeHash(input)).Replace("-", "");
            }
            catch (FileNotFoundException) { return NoFile; }
            catch (DirectoryNotFoundException) { return NoFile; }
        }

        internal static SavedState ReadValidated(Stream f)
        {
            bool legacy;
            return ReadState(f, null, out legacy);
        }

        static SavedState ReadState(Stream f, StateStore preview, out bool legacy)
        {
                    // DataContractJsonSerializer 可能接受突然结束的对象，先确认根对象有结束符。
                    long end=f.Length;
                    int last=-1;
                    while(end>0)
                    {
                        f.Position=--end;last=f.ReadByte();
                        if(last!=32&&last!=10&&last!=13&&last!=9)break;
                    }
                    if(last!='}')throw new InvalidDataException("存档未完整写入。");
                    f.Position=0;
                    SavedState state = (SavedState)new DataContractJsonSerializer(typeof(SavedState)).ReadObject(f);
                    if (state == null || state.Version==0) throw new SerializationException("存档缺少版本。");
                    if (state.Version != 1) throw new NotSupportedException("不支持的数据版本。");
                    legacy = state.ProjectBook == null;
                    TimerEngine check = new TimerEngine();
                    try { check.Restore(state.Timer); }
                    catch (Exception ex)
                    {
                        if (preview == null || !(ex is SerializationException || ex is ArgumentException)) throw;
                        preview.RecoveryIssue = "计时状态异常。";
                        check = new TimerEngine();
                        state.Timer = null;
                    }
                    if (state.Notebook == null) state.Notebook = new TaskNotebook();
                    state.Notebook.Normalize(check);
                    if (state.Planner == null) state.Planner = new PlannerBook();
                    if (preview != null)
                    {
                        preview.InvalidPlans = state.Planner.IsolateInvalid();
                        if (preview.InvalidPlans.Length > 0)
                            preview.RecoveryIssue += "有 " + preview.InvalidPlans.Length + " 条计划异常，已从预览隔离。";
                    }
                    state.Planner.Normalize();
                    if (state.Ideas == null) state.Ideas = new IdeaInbox();
                    state.Ideas.Normalize();
                    if (state.History == null) state.History = new List<ReminderRecord>();
                    state.History.RemoveAll(delegate(ReminderRecord x) { return x == null; });
                    if (state.History.Count > 20) state.History.RemoveRange(20, state.History.Count - 20);
                    if (state.Laps == null) state.Laps = new List<double>();
                    if (state.Work == null) state.Work = new WorkRecords();
                    if (state.NextWork != null)
                    {
                        var next = state.NextWork;
                        if (next.Category < WorkStatistics.Untracked || next.Category >= WorkStatistics.CategoryNames.Length) next.Category = 0;
                        next.Name = next.Name ?? ""; next.Plan = next.Plan ?? "";
                    }
                    state.Laps.RemoveAll(delegate(double x) { return Double.IsNaN(x) || Double.IsInfinity(x) || x < 0; });
                    if (state.Laps.Count > 100) state.Laps.RemoveRange(100, state.Laps.Count - 100);
                    if (Double.IsNaN(state.DraftDurationMs) || Double.IsInfinity(state.DraftDurationMs) || state.DraftDurationMs < 1000 || state.DraftDurationMs > TimerEngine.MaximumDurationMs) state.DraftDurationMs = 1500000;
                    if (state.AutoBreakMinutes < 0 || state.AutoBreakMinutes > 60) state.AutoBreakMinutes = 0;
                    if (state.LongBreakInterval < 0 || state.LongBreakInterval > 8) state.LongBreakInterval = 0;
                    if (state.LongBreakMinutes < 0 || state.LongBreakMinutes > 120) state.LongBreakMinutes = 0;
                    if (state.LongBreakMinFocusMinutes < 0 || state.LongBreakMinFocusMinutes > 180) state.LongBreakMinFocusMinutes = 0;
                    if (state.FocusCycleCount < 0 || state.FocusCycleCount > 100) state.FocusCycleCount = 0;
                    if (state.FocusCycleUpdatedUtcTicks < 0 || state.FocusCycleUpdatedUtcTicks > DateTime.MaxValue.Ticks) state.FocusCycleUpdatedUtcTicks = 0;
                    if (state.FocusCycleCount == 0 || state.DisableLongBreak) state.PendingLongBreak = false;
                    if (state.BreakDelayMaxCount < -1 || state.BreakDelayMaxCount > 10) state.BreakDelayMaxCount = 0;
                    if (state.BreakDelayCount < 0 || state.BreakDelayCount > 100) state.BreakDelayCount = 0;
                    if (state.BreakDelayTotalMinutes < 0 || state.BreakDelayTotalMinutes > 10000) state.BreakDelayTotalMinutes = 0;
                    if (state.BreakPauseSnoozeCount < 0 || state.BreakPauseSnoozeCount > 100) state.BreakPauseSnoozeCount = 0;
                    if (state.BreakPauseSnoozeMinutes < 0 || state.BreakPauseSnoozeMinutes > 10000) state.BreakPauseSnoozeMinutes = 0;
                    if (state.BreakPauseRemindMinutes < -1 || state.BreakPauseRemindMinutes > 180) state.BreakPauseRemindMinutes = 0;
                    if (state.BreakPauseRemindAtTicks < 0) state.BreakPauseRemindAtTicks = 0;
                    state.AlarmHour = Math.Max(0, Math.Min(23, state.AlarmHour));
                    state.AlarmMinute = Math.Max(0, Math.Min(59, state.AlarmMinute));
                    state.PrepareReminderDefault();
                    state.DraftTask = state.DraftTask ?? "";
                    if (state.ThemeIndex < 0 || state.ThemeIndex > 3) state.ThemeIndex = 0;
                    if (state.MiniLayout < 0 || state.MiniLayout > 3) state.MiniLayout = 0;
                    if (state.BreakWalkMode < 0 || state.BreakWalkMode > 6) state.BreakWalkMode = 0;
                    if (state.WalkVolume < 0 || state.WalkVolume > 101) state.WalkVolume = 0;
                    if (state.WalkQuality < 0 || state.WalkQuality > 3) state.WalkQuality = 0;
                    if (state.SoundPreset < 0 || state.SoundPreset >= 6) state.SoundPreset = 0;
                    if (state.ChimeStyle < 0 || state.ChimeStyle >= 3) state.ChimeStyle = 0;
                    if (state.Hair < 0 || state.Hair >= 4) state.Hair = 0;
                    if (state.Skin < 0 || state.Skin >= 4) state.Skin = 0;
                    if (state.Outfit < 0 || state.Outfit >= 4) state.Outfit = 0;
                    if (state.WingTrailStyle < 0 || state.WingTrailStyle > 6) state.WingTrailStyle = 0;
                    if (state.BestStoneSkips < 0 || state.BestStoneSkips > 20) state.BestStoneSkips = 0;
                    if (state.WalkKeepsakes != null)
                    {
                        var clean = new List<string>();
                        var seen = new HashSet<string>(StringComparer.Ordinal);
                        foreach (string id in state.WalkKeepsakes)
                            if (WalkCatalogue.IsKeepsake(id) && seen.Add(id)) clean.Add(id);
                        state.WalkKeepsakes = clean.Count > 0 ? clean : null;
                    }
                    if (state.WalkPlaces != null)
                    {
                        var clean = new List<string>();
                        var seen = new HashSet<string>(StringComparer.Ordinal);
                        foreach (string id in state.WalkPlaces)
                            if (WalkCatalogue.IsPlace(id) && seen.Add(id)) clean.Add(id);
                        state.WalkPlaces = clean.Count > 0 ? clean : null;
                    }
                    state.WalkWaypoints = WalkCatalogue.CleanWaypoints(state.WalkWaypoints);
                    if (state.TreePin != null && !state.TreePin.Valid()) state.TreePin = null;
                    if (state.TreeRoundSession != null && state.TreeRoundSession.Length > 128) state.TreeRoundSession = null;
                    string favSpot;
                    state.FavoriteWalkSpot = WalkCatalogue.TryParseFavoriteSpot(state.FavoriteWalkSpot, out favSpot) ? favSpot : null;
                    string travelerStyle;
                    state.TravelerStyle = WalkCatalogue.TryParseTravelerStyle(state.TravelerStyle, out travelerStyle) ? travelerStyle : null;
                    string flightMode;
                    state.WalkFlightMode = WalkCatalogue.TryParseFlightMode(state.WalkFlightMode, out flightMode) ? flightMode : null;
                    if (state.SoundMixes != null && state.SoundMixes.Length != 6) state.SoundMixes = null;
                    if (state.SoundMixes != null)
                    {
                        for (int i = 0; i < 6; i++)
                        {
                            var row = state.SoundMixes[i];
                            if (row != null && (row.Length != 6 || Array.Exists(row,n => n < 0 || n > 100))) state.SoundMixes[i] = null;
                        }
                    }
                    if (state.GroveSeason < 0 || state.GroveSeason > 4) state.GroveSeason = 0;
                    if (state.GroveLight < 0 || state.GroveLight > 4) state.GroveLight = 0;
                    if (state.MiniNoteWindow != null && !state.MiniNoteWindow.Valid) state.MiniNoteWindow = null;
                    if (state.StickyWindow != null && !state.StickyWindow.Valid) state.StickyWindow = null;
                    if (state.IdeaEditorWindow != null && !state.IdeaEditorWindow.Valid) state.IdeaEditorWindow = null;
                    if (!Enum.IsDefined(typeof(MiniCaptionMode), state.MiniCaptionChoice)) state.MiniCaptionChoice = (int)MiniCaptionMode.Automatic;
                    if (state.Mottos == null) state.Mottos = new MottoPreferences();
                    state.Mottos.Normalize();
                    if (state.Digests == null) state.Digests = new DigestSettings();
                    state.Digests.Normalize();
                    if(state.Reminders==null)state.Reminders=new ReminderBook();
                    if(state.Cloud==null)state.Cloud=new SyncOptions();
                    if (state.ProjectBook == null) state.ProjectBook = new ProjectBook();
                    state.ProjectBook.Normalize();
                    if (Double.IsNaN(state.MiniWidgetLeft) || Double.IsInfinity(state.MiniWidgetLeft) ||
                        Double.IsNaN(state.MiniWidgetTop) || Double.IsInfinity(state.MiniWidgetTop) ||
                        Math.Abs(state.MiniWidgetLeft) > 100000 || Math.Abs(state.MiniWidgetTop) > 100000)
                        state.MiniWidgetPositioned = false;
                    if (Double.IsNaN(state.MiniWidgetScale) || Double.IsInfinity(state.MiniWidgetScale) ||
                        state.MiniWidgetScale < 0.55 || state.MiniWidgetScale > 1.4) state.MiniWidgetScale = 1;
                    if (Double.IsNaN(state.MiniWidgetOpacity) || Double.IsInfinity(state.MiniWidgetOpacity) ||
                        state.MiniWidgetOpacity < 0.15 || state.MiniWidgetOpacity > 1) state.MiniWidgetOpacity = 0.8;
                    return state;
        }

        static bool Newer(SavedState state)
        {
            return state.Version != 1 || state.WorkflowVersion > 1 ||
                (state.ProjectBook != null && state.ProjectBook.IsFutureSchemaReadOnly);
        }

        public SavedState Load()
        {
            WaitForSave();
            Candidate = Partial = null;
            InvalidPlans = new string[0];
            RecoveryIssue = LastError = "";
            initialized = true;
            brokenDigest = null;
            WriteBlocked = true;
            CanChooseCopy = false;
            try
            {
                DataTransfer.RegularPath(DirectoryPath);
                if (RestoreJournal.Recover(DirectoryPath)) LastError = "上次导入中断，已从原档安全恢复。";
                DataTransfer.RegularPath(PathName);
                bool legacy;
                using (var input = File.OpenRead(PathName)) Partial = ReadState(input, this, out legacy);
                if (Newer(Partial))
                {
                    LastError = "只读保护 · 数据来自更高版本，请用原版本或更新的森时打开。";
                    return Partial;
                }
                if (RecoveryIssue.Length > 0) throw new InvalidDataException(RecoveryIssue);
                if (!migrationChecked) { needsProjectSnapshot = legacy; migrationChecked = true; }
                var good = Partial;
                Partial = null;
                WriteBlocked = false;
                return good;
            }
            catch (Exception ex)
            {
                if (RestoreJournal.Pending(DirectoryPath))
                    LastError = "导入恢复尚未完成。请检查存档与 import-backups，修复占用或权限后重试。";
                else if (ex is NotSupportedException)
                    LastError = "只读保护 · 无法识别的存档版本，不能用旧备份覆盖。请使用对应版本打开。";
                else
                {
                    try
                    {
                        brokenDigest = CurrentDigest(PathName);
                        if (brokenDigest == NoFile)
                        {
                            if (CurrentDigest(PathName+".bak") == NoFile &&
                                CurrentDigest(PathName+".tmp") == NoFile &&
                                CurrentDigest(Path.Combine(DirectoryPath, ReminderBackupTemp)) == NoFile)
                            {
                                WriteBlocked = false;
                                migrationChecked = true;
                                needsProjectSnapshot = false;
                                return new SavedState();
                            }
                            LastError = "找不到主文件，已暂停保存。";
                            CanChooseCopy = true;
                        }
                        else if (ex is SerializationException || ex is InvalidDataException ||
                            ex is System.Xml.XmlException || ex is ArgumentException || ex is FormatException ||
                            ex is OverflowException || ex is InvalidOperationException)
                        {
                            LastError = (RecoveryIssue.Length == 0 ? "主文件内容不完整。" : RecoveryIssue) + "已暂停保存。";
                            CanChooseCopy = true;
                        }
                    }
                    catch (Exception) { CanChooseCopy = false; }
                    if (!CanChooseCopy) LastError = "文件可能被占用或暂不可读。请先解除占用，再重试读取原文件。";
                }
                if (CanChooseCopy)
                {
                    try { SelectCopy(PathName+".bak", false); }
                    catch (Exception) { Candidate=null; }
                }
                return Partial ?? Candidate ?? new SavedState();
            }
        }

        internal void SelectCopy(string file, bool imported)
        {
            if (!WriteBlocked || !CanChooseCopy) throw new IOException("请重试读取原档。");
            if (!imported && file != PathName+".bak") throw new IOException("无效的备份路径。");
            string hash = CurrentDigest(file);
            if (hash==NoFile) throw new IOException("未找到文件。");
            SavedState copy;
            if (imported && !file.EndsWith(".bak",StringComparison.OrdinalIgnoreCase))
            {
                var info=DataTransfer.InspectPackage(file);
                if (info.FutureProjectSchema || info.FutureWorkflow || info.FutureHomeSchema) throw new InvalidDataException("更高版本的备份。");
                copy = LocalFiles.Parse<SavedState>(info.ValidatedStateJson);
            }
            else using (var f = File.OpenRead(file)) copy = ReadValidated(f);
            ChooseVerified(file,hash,copy,imported);
        }
        void ChooseVerified(string file,string hash,SavedState copy,bool imported)
        {
            if (!WriteBlocked||!CanChooseCopy||RestoreJournal.Pending(DirectoryPath)||
                brokenDigest!=CurrentDigest(PathName))throw new IOException("原档已变化，请重新读取。");
            if (Newer(copy) || hash != CurrentDigest(file)) throw new InvalidDataException("备份已变化或版本不兼容。");
            if(imported) DataTransfer.StripDeviceState(copy);
            var stats=new WorkStatistics(copy.Work, TimeZoneInfo.Local);
            CandidateStamp=File.GetLastWriteTime(file).ToString("yyyy-MM-dd HH:mm") + "   ·   " + stats.TreeCount + " 棵树   ·   " +
                Math.Round(TimeSpan.FromTicks(stats.TotalTicks).TotalHours,2) + " 小时";
            CandidateFile=file; CandidateDigest=hash;
            Candidate=copy;
        }

        // 只替换主库。原件、选中的备份和正常轮换的 .bak 均分别保留。
        internal void RestoreSelected()
        {
            if (!WriteBlocked || !CanChooseCopy || Candidate==null || RestoreJournal.Pending(DirectoryPath) ||
                CurrentDigest(PathName)!=brokenDigest || CurrentDigest(CandidateFile)!=CandidateDigest)
                throw new IOException("预览后文件已变化，请重试读取原档。");
            var target = Path.Combine(DirectoryPath, "recovery-copies", Guid.NewGuid().ToString("N"));
            DataTransfer.RegularPath(target);
            Directory.CreateDirectory(target);
            string source=Path.Combine(target,"selected"+Path.GetExtension(CandidateFile));
            File.Copy(CandidateFile,source,false);
            if (CurrentDigest(source)!=CandidateDigest) throw new IOException("备份校验失败。");
            if (brokenDigest!=NoFile)
            {
                var old=Path.Combine(target,"state.original.json");
                File.Copy(PathName,old,false);
                if (CurrentDigest(old)!=brokenDigest) throw new IOException("原文件校验失败。");
            }
            // 回退时绝不恢复旧版的自动外发授权和正在运行的时钟。
            var restore=StateSnapshot.Copy(Candidate);
            QuietRecovery(restore);
            var bytes=LocalFiles.Utf8.GetBytes(LocalFiles.Json(restore));
            using(var check=new MemoryStream(bytes,false))ReadValidated(check);
            string stage=Path.Combine(target,"state.restore");
            LocalFiles.Atomic(stage,bytes);
            if (CurrentDigest(stage)!=RestoreJournal.Fingerprint(bytes) || CurrentDigest(PathName)!=brokenDigest ||
                CurrentDigest(CandidateFile)!=CandidateDigest || RestoreJournal.Pending(DirectoryPath))
                throw new IOException("文件已变化，未恢复。");
            if (brokenDigest==NoFile) File.Move(stage,PathName);
            else LocalFiles.Replace(stage,PathName,Path.Combine(target,"state.replaced.json"));
            if(CurrentDigest(PathName)!=RestoreJournal.Fingerprint(bytes))throw new IOException("恢复后核验未完成，请保留 recovery-copies。");
            Candidate=null;
        }

        readonly LatestWriteQueue pendingWrites=new LatestWriteQueue();
        internal bool Saving { get { return pendingWrites.Saving; } }
        internal bool AwaitingResult { get { return pendingWrites.HasResult; } }
        internal bool WaitForSave() { return pendingWrites.Flush(); }
        internal bool QueueAutosave(SavedState source, ReviewLog review, DateTime now)
        {
            if (WriteBlocked || source==null || !initialized) return false;
            try
            {
                int revision=review==null?0:review.CategoryRevision;
                var copy=StateSnapshot.Copy(source);
                pendingWrites.Submit(delegate
                {
                    try
                    {
                        if(!WriteState(copy,PathName,PathName+".bak"))return false;
                        if(review!=null)review.SyncSnapshot(new WorkStatistics(copy.Work,TimeZoneInfo.Local),now,false,revision);
                        return true;
                    }
                    catch (Exception ex)
                    {
                        LastError="自动保存未完成，请检查本机存档。";
                        Log(ex);
                        return false;
                    }
                });
                return true;
            }
            catch(Exception ex)
            {
                LastError="无法准备保存副本。";
                Log(ex);
                return false;
            }
        }

        public bool Save(SavedState state)
        {
            WaitForSave();
            if (!initialized && (File.Exists(PathName) || File.Exists(PathName+".bak"))) Load();
            initialized=true;
            return WriteState(state, PathName, PathName + ".bak");
        }

        internal bool SaveReset(SavedState state)
        {
            WaitForSave();
            return WriteState(state, PathName, null);
        }

        internal bool ClearRecentReminders(SavedState state)
        {
            WaitForSave();
            List<ReminderRecord> previous = state.History;
            string backup = PathName + ".bak", rollback = Path.Combine(DirectoryPath, ReminderBackupTemp);
            bool hadBackup = File.Exists(backup);
            state.History = new List<ReminderRecord>();
            // 先写清理后的恢复副本，主文件提交失败时可原样还原旧备份。
            if (WriteState(state, backup, hadBackup ? rollback : null))
            {
                bool committed = SaveReset(state);
                try
                {
                    if (committed) File.Delete(rollback);
                    else if (hadBackup) LocalFiles.Replace(rollback, backup, null);
                    else File.Delete(backup);
                }
                catch (Exception ex) { Log(ex); }
                if (committed) return true;
            }
            state.History = previous;
            return false;
        }

        // 序列化器只在同一写入线程复用。发生异常时丢弃，避免将一次失败带到下一次保存。
        [ThreadStatic] static DataContractJsonSerializer writer;
        static void Serialize(Stream target,SavedState state)
        {
            if(writer==null)writer=new DataContractJsonSerializer(typeof(SavedState));
            try { writer.WriteObject(target,state); }
            catch { writer=null; throw; }
        }

        bool WriteState(SavedState state, string destination, string backup)
        {
            if(WriteBlocked || state==null || state.Version!=1 || state.WorkflowVersion>1)
            {
                if(String.IsNullOrEmpty(LastError)) LastError="只读保护 · 数据尚未安全读取。";
                return false;
            }
            if(RestoreJournal.Pending(DirectoryPath))
            {
                LastError="上次恢复未完成，已停止写入。请保留原文件并重启森时。";
                return false;
            }
            if (state != null && state.ProjectBook != null && state.ProjectBook.IsFutureSchemaReadOnly)
            {
                LastError = "数据包含更高版本的项目结构（Schema " + state.ProjectBook.Schema + "），为避免丢失已开启只读保护。";
                return false;
            }
            string temp = PathName + ".tmp";
            try
            {
                DataTransfer.RegularPath(destination);
                DataTransfer.RegularPath(temp);
                if (backup!=null) DataTransfer.RegularPath(backup);
                if (state.Planner != null) state.Planner.Normalize();
                Directory.CreateDirectory(DirectoryPath);
                if (state.WorkflowVersion == 0)
                {
                    if (File.Exists(PathName)) SnapshotBeforeUpgrade();
                    state.WorkflowVersion = 1;
                }
                if (needsProjectSnapshot && File.Exists(PathName) && !Directory.Exists(V129UpgradeSnapshot))
                    SnapshotBeforeV129Upgrade();
                using (FileStream f = new FileStream(temp, FileMode.Create, FileAccess.Write, FileShare.None))
                {
                    Serialize(f,state);
                    f.Flush(true);
                }
                if (File.Exists(destination)) LocalFiles.Replace(temp, destination, backup);
                else File.Move(temp, destination);
                if(destination==PathName) { needsProjectSnapshot = false; migrationChecked = true; }
                LastError = "";
                return true;
            }
            catch (Exception ex)
            {
                LastError = "设置暂时无法保存；当前计时仍在继续。";
                Log(ex);
                return false;
            }
        }

        void SnapshotBeforeUpgrade()
        {
            SnapshotFolder(UpgradeSnapshot, "pending-");
        }

        void SnapshotBeforeV129Upgrade()
        {
            SnapshotFolder(V129UpgradeSnapshot, "pending-v129-");
        }

        void SnapshotFolder(string ready, string prefix)
        {
            string root = Path.GetDirectoryName(ready);
            if (Directory.Exists(ready)) return;
            string staging = Path.Combine(root, prefix + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(staging);
            try
            {
                File.Copy(PathName, Path.Combine(staging, "state.json"));
                string diary = Path.Combine(DirectoryPath, "three-lines.json");
                if (File.Exists(diary)) File.Copy(diary, Path.Combine(staging, "three-lines.json"));
                try
                {
                    Directory.Move(staging, ready);
                }
                catch (IOException)
                {
                    // 部分防护软件或受限目录会拦截目录改名，回退到逐文件原子写入目标快照目录。
                    Directory.CreateDirectory(ready);
                    LocalFiles.Atomic(Path.Combine(ready, "state.json"), File.ReadAllBytes(Path.Combine(staging, "state.json")));
                    string stagedDiary = Path.Combine(staging, "three-lines.json");
                    if (File.Exists(stagedDiary))
                        LocalFiles.Atomic(Path.Combine(ready, "three-lines.json"), File.ReadAllBytes(stagedDiary));
                }
                catch (UnauthorizedAccessException)
                {
                    Directory.CreateDirectory(ready);
                    LocalFiles.Atomic(Path.Combine(ready, "state.json"), File.ReadAllBytes(Path.Combine(staging, "state.json")));
                    string stagedDiary = Path.Combine(staging, "three-lines.json");
                    if (File.Exists(stagedDiary))
                        LocalFiles.Atomic(Path.Combine(ready, "three-lines.json"), File.ReadAllBytes(stagedDiary));
                }
            }
            finally
            {
                if (Directory.Exists(staging))
                {
                    if (File.Exists(Path.Combine(staging, "state.json"))) File.Delete(Path.Combine(staging, "state.json"));
                    if (File.Exists(Path.Combine(staging, "three-lines.json"))) File.Delete(Path.Combine(staging, "three-lines.json"));
                    try { Directory.Delete(staging); } catch { }
                }
            }
        }

        public void Log(Exception ex)
        {
            try
            {
                Directory.CreateDirectory(DirectoryPath);
                string log = Path.Combine(DirectoryPath, "errors.log");
                if (File.Exists(log) && new FileInfo(log).Length > 262144) File.Move(log, log + "." + DateTime.Now.ToString("yyyyMMddHHmmss"));
                File.AppendAllText(log, DateTime.Now.ToString("s") + " " + ex + Environment.NewLine, System.Text.Encoding.UTF8);
            }
            catch { }
        }
    }
}
