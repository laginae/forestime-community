// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        string deviceId;
        readonly DavQuota cloudQuota = new DavQuota();
        CancellationTokenSource cloudJob;
        DateTime lastCloudCheck;
        internal Func<HttpMessageHandler> CloudTransport { get; set; }

        bool resettingPersonal;
        string DavSecretFile
        {
            get
            {
                return Path.Combine(store.DirectoryPath, "nutstore-password.dpapi");
            }
        }

        string DeviceLabel(string id)
        {
            string name;
            return settings.Cloud.Devices.TryGetValue(id, out name) ? name : (id ?? "").Substring(0, Math.Min(8, (id ?? "").Length));
        }

        HashSet<string> CloudConflicts()
        {
            return new HashSet<string>(settings.Cloud.Replica.Conflicts(settings.ShareDiary), StringComparer.Ordinal);
        }

        string CommunityDeviceId(SyncOptions config)
        {
            string file = Path.Combine(store.DirectoryPath, "community-device.dpapi");
            string id = null;
            if (File.Exists(file))
            {
                try
                {
                    Guid parsed;
                    if (Guid.TryParseExact(LocalFiles.ReadSecret(file), "N", out parsed)) return parsed.ToString("N");
                }
                catch (Exception ex)
                {
                    if (!(ex is CryptographicException) && !ReviewLog.IsFileError(ex)) throw;
                }
            }
            if (id == null) id = Guid.NewGuid().ToString("N");
            try { LocalFiles.SaveSecret(file, id); }
            catch (Exception ex)
            {
                if (!(ex is CryptographicException) && !ReviewLog.IsFileError(ex)) throw;
                // 文件不可写时禁用云端，保留本地计时。
                if (config != null) config.Enabled = false;
            }
            return id;
        }

        void InitializePersonalTools()
        {
            var config = settings.Cloud;
            deviceId = CommunityDeviceId(config);
            if (config.Replica == null)
                config.Replica = new CloudReplica();
            if (config.Devices == null)
                config.Devices = new Dictionary<string, string>();
            config.Devices[deviceId] = "Community-"+deviceId.Substring(0,8);
            RecoverDiaryCommit();
            LoadDiary();
        }

        string StagedDiary(string token)
        {
            return Path.Combine(store.DirectoryPath, "diary-merge-" + token + ".json");
        }

        void RecoverDiaryCommit()
        {
            string token = settings.Cloud.PendingDiary;
            if (!CloudData.GuidKey(token))
                return;
            string file = StagedDiary(token);
            try
            {
                if (File.Exists(file))
                {
                    LocalFiles.Atomic(DiaryPath, File.ReadAllBytes(file));
                    File.Delete(file);
                }

                settings.Cloud.PendingDiary = null;
            }
            catch (IOException)
            {
            }
            catch (UnauthorizedAccessException)
            {
            }
        }

        string BackupForSync(bool force)
        {
            if (settings.Cloud.HasBackup && !force)
                return null;
            CaptureState(DateTime.UtcNow);
            string dir = Path.Combine(store.DirectoryPath, "sync-backups", DateTime.Now.ToString("yyyyMMdd-HHmmssfff") + "-" + Guid.NewGuid().ToString("N").Substring(0, 6));
            var snapshot = LocalFiles.Parse<SavedState>(LocalFiles.Json(settings));
            snapshot.Cloud.Enabled = false;
            snapshot.Cloud.PendingDiary = null;
            LocalFiles.Write(Path.Combine(dir, "state.json"), snapshot);
            if (diaryBroken && File.Exists(DiaryPath))
                File.Copy(DiaryPath, Path.Combine(dir, "three-lines.json"));
            else
                LocalFiles.Write(Path.Combine(dir, "three-lines.json"), diary);
            settings.Cloud.HasBackup = true;
            return dir;
        }

        void PrivacyChanged()
        {
            CancelCloud();
            lastCloudCheck = DateTime.MinValue;
            if (!settings.ShareDiary)
                settings.Cloud.Replica.DropPrivate();
            if (cloudRefresh != null)
                cloudRefresh();
        }

        void CancelCloud()
        {
            if (cloudJob != null)
                cloudJob.Cancel();
        }

        void CloudTick(DateTime now)
        {
            if (cloudJob != null || !settings.Cloud.Enabled || disposed || exiting)
                return;
            if (now >= lastCloudCheck && (now - lastCloudCheck).TotalSeconds < 15)
                return;
            lastCloudCheck = now;
            long due = settings.Cloud.NextDue(now, TimeZoneInfo.Local);
            if (due > 0 && due <= now.Ticks)
                StartSync(false, false);
        }

        void ResetLocalReplica()
        {
            var c = settings.Cloud;
            c.Enabled = false;
            c.LastSuccess = 0;
            c.RetryAt = 0;
            c.Failures = 0;
            c.Replica = new CloudReplica();
            c.HasBackup = c.HasJoined = false;
            c.PendingPublish=false;
            c.LastApplied=c.LastReceived=c.LastPublished=0;
            c.PendingDiary = null;
            c.LastMessage = "本机已重置，自动同步已关闭。重新连接可取回云端记录。";
        }

        void ApplySharedReset(string generation)
        {
            string message;
            DateTime now = DateTime.UtcNow;
            CaptureState(now);
            // 同一笔主状态提交包含新代号；旧设备下次读取时也先清理旧历史。
            var old = settings.Cloud.Replica;
            string oldGeneration = settings.Cloud.Generation, oldPending = settings.Cloud.PendingDiary;
            settings.Cloud.Replica = new CloudReplica();
            settings.Cloud.Generation = generation;
            settings.Cloud.PendingDiary = null;
            if (!reviewLog.ResetHistory(store, settings, work, now, out message, !settings.ShareDiary))
            {
                settings.Cloud.Replica = old;
                settings.Cloud.Generation = oldGeneration;
                settings.Cloud.PendingDiary = oldPending;
                throw new IOException("本机历史重置未完成，稍后将重试。");
            }

            ResetPersonalHistory(settings.ShareDiary);
            SavedCounters(now);
            RefreshMergedUi();
        }

        void ResetPersonalHistory(bool includeDiary)
        {
            CloseWalk();
            CancelDigestRequest();
            if (patternsPane != null) patternsPane.View.Close();
            if (weeklyPane != null) weeklyPane.View.Close();
            if (planCheckPane != null) planCheckPane.View.Close();
            if (includeDiary)
            {
                resettingPersonal = true;
                try
                {
                    if (diaryPane != null)
                        diaryPane.View.Close();
                    diary = new DiaryBook();
                    diaryDirty = false;
                    diaryBroken = false;
                    diaryWriteFailed = false;
                    libraryDay = null;
                    libraryEditing = false;
                    if (DiaryLibraryVisible) SelectLibraryDay(LocalFiles.Day(DateTime.Today));
                }
                finally
                {
                    resettingPersonal = false;
                }
            }

            editedNote = null;
            if (duePane != null)
                duePane.View.Close();
            RefreshDigest();
        }

        void RefreshMergedUi()
        {
            if (PlannerVisible) DrawPlans();
            if (walk != null) walk.Catalogue = null;
            if (editedNote != null)
                editedNote = settings.Notebook.Entries.FirstOrDefault(e => e.Id == editedNote.Id);
            bindingNote = true;
            try
            {
                C<ListBox>("NoteList").ItemsSource = null;
            }
            finally
            {
                bindingNote = false;
            }

            string library = LocalFiles.Json(settings.Mottos);
            if (library != readingLibrary)
            {
                string bookmark = null;
                long step = CurrentReadingStep();
                var target = (MiniCaptionMode)settings.MiniCaptionChoice;
                if (settings.ReadingPaused && target == readingMode)
                    bookmark = mottoPlayback.At(MiniCaptionMode.Motto, readingMode == MiniCaptionMode.Alternating ? step / 2 : step, null, null);
                readingLibrary = library;
                mottoPlayback = new MottoPlayback(settings.Mottos);
                SetReadingStep(bookmark == null ? 0 : mottoPlayback.StepForPage(bookmark, target, step));
            }
            else if (readingMode != (MiniCaptionMode)settings.MiniCaptionChoice)
                SetReadingStep(PageForMode((MiniCaptionMode)settings.MiniCaptionChoice));
            C<CheckBox>("SoundToggle").IsChecked = settings.SoundEnabled;
            window.Topmost = settings.AlwaysOnTop;
            C<CheckBox>("AutoBreakToggle").IsChecked = settings.AutoBreak;
            UpdateBreakSettingsSummary();
            if (!engine.IsActive && !engine.HasInterruptedWork && engine.Mode == TimerMode.Countdown)
            {
                SetDurationBoxes(settings.DraftDurationMs);
                durationShown=null;
            }
            ApplyMiniAppearance();
            UpdateView();
            RenderHistory();
            RefreshDigest();
            if (refreshPatterns != null) refreshPatterns();
            if (refreshWeeklyPane != null) refreshWeeklyPane();
            DisplayDiary();
            if (journal != null)
                journal.RecordsChanged(DateTime.Today);
            if (refreshReminders != null)
                refreshReminders();
        }

        void DurableMerge(bool journalChange, string staged = null)
        {
            var config = settings.Cloud;
            string token = null;
            if (journalChange)
            {
                if (diaryBroken)
                    throw new IOException("三行日志记录库暂不可写。");
                token = staged ?? Guid.NewGuid().ToString("N");
                if (staged == null)
                    LocalFiles.Write(StagedDiary(token), diary);
                config.PendingDiary = token;
            }

            if (!Save(store.Save))
                throw new IOException("同步结果暂未写入，本轮不会发布。");
            if (token != null)
            {
                RecoverDiaryCommit();
                if (config.PendingDiary != null)
                    throw new IOException("日志提交待恢复，本轮不会发布。");
                diaryDirty = false;
            }
        }

        void MergeCloud(CloudDownload download, bool share)
        {
            var c = settings.Cloud;
            BackupForSync(false);
            if (c.Generation != download.Generation)
            {
                if (c.HasJoined && download.Generation == "initial")
                    throw new DavProblem("云端缺少上次的同步库标识，已保留本机数据。请核对坚果云目录。", 1800);
                if (c.HasJoined)
                {
                    if(engine.IsActive||engine.HasInterruptedWork)
                        throw new DavProblem(CareText("云端历史已重置。请先结束本轮计时，稍后再同步。","Cloud history changed. Finish the current timer before syncing."),60);
                    BackupForSync(true);
                    ApplySharedReset(download.Generation);
                }
                else
                {
                    c.Generation = download.Generation;
                    c.Replica = new CloudReplica();
                }
            }

            CaptureState(DateTime.UtcNow);
            var replica = LocalFiles.Parse<CloudReplica>(LocalFiles.Json(c.Replica));
            var local = CloudData.Capture(settings, diary, share);
            var defaultState = new SavedState();
            defaultState.PrepareMottos();
            var defaults = CloudData.Preferences(defaultState);
            var adopt = new HashSet<string>();
            foreach (var remote in download.Items)
            {
                string value, def;
                if (!replica.Applied.ContainsKey(remote.Key) && local.TryGetValue(remote.Key, out value) &&
                    (remote.Value == value || defaults.TryGetValue(remote.Key, out def) && value == def ||
                     remote.Key.StartsWith("note/",StringComparison.Ordinal) && CloudReplica.ScopeEquivalent(remote.Key,value,CloudReplica.Fingerprint(remote.Value))))
                    adopt.Add(remote.Key);
            }

            replica.Observe(local, deviceId, share, adopt, settings.SyncPlanner);
            foreach (var r in download.Items)
                replica.Accept(r);
            string generating = digestRequest == null ? null : activePeriod.Key;
            // 完整合并先在副本验证（含旧汇总溢出、任务清单与跨设备时间线），再改变正在运行的界面。
            var preview = LocalFiles.Parse<SavedState>(LocalFiles.Json(settings));
            var previewDiary = LocalFiles.Parse<DiaryBook>(LocalFiles.Json(diary));
            CloudData.Apply(preview, previewDiary, replica, local, share, generating);
            var previewWork = new WorkStatistics(preview.Work, TimeZoneInfo.Local);
            preview.Notebook.Normalize(engine);
            var unresolved = new HashSet<string>(replica.Conflicts(share), StringComparer.Ordinal);
            previewWork.RecoverLegacyTasks(preview.Notebook, null, unresolved);
            if (!unresolved.Contains("pref/mottos")) preview.CorrectStoredReadings();
            preview.Ideas.Normalize();
            bool journalChange = share && LocalFiles.Json(diary.Entries) != LocalFiles.Json(previewDiary.Entries);
            string staged = null;
            if (journalChange)
            {
                staged = Guid.NewGuid().ToString("N");
                LocalFiles.Write(StagedDiary(staged), previewDiary);
            }

            // 先把变化和相应的因果版本写成可恢复的检查点。磁盘写满时，页面和原工作记录仍保持原值。
            var trial=CloudData.Capture(preview,previewDiary,share);
            if(journalChange || local.Count!=trial.Count || trial.Any(p=>!local.ContainsKey(p.Key)||local[p.Key]!=p.Value))
            {
                var pending=preview.Cloud;
                pending.Replica=LocalFiles.Parse<CloudReplica>(LocalFiles.Json(replica));
                pending.Replica.ReadBlobs=download.Blobs.ToList();
                CloudData.Remember(pending.Replica,trial,share,null,settings.SyncPlanner);
                pending.HasJoined=true;
                pending.PendingPublish=true;
                pending.PendingDiary=staged;
                foreach(var d in download.Devices)pending.Devices[d.Key]=d.Value;
                if(!store.Save(preview))throw new IOException("空间不足或无法写入，已停止合并。");
            }
            bool rebuild = CloudData.Apply(settings, diary, replica, local, share, generating);
            c.Replica = replica;
            if (rebuild)
                work.RebuildTimeline();
            settings.Notebook.Normalize(engine);
            settings.Ideas.Normalize();
            // 先记住本轮接收的内容，再记录本机完成的移交；接手方只能读到已落盘的移交。
            var merged = CloudData.Capture(settings, diary, share);
            bool viewChanged = local.Count != merged.Count || merged.Any(p => !local.ContainsKey(p.Key) || local[p.Key] != p.Value);
            CloudData.Remember(replica, merged, share, null, settings.SyncPlanner);
            bool correctedWork = work.RecoverLegacyTasks(settings.Notebook, null, unresolved);
            bool correctedMotto = !unresolved.Contains("pref/mottos") && settings.CorrectStoredReadings();
            if (correctedWork || correctedMotto)
            {
                replica.Observe(CloudData.Capture(settings, diary, share), deviceId, share, new HashSet<string>(), settings.SyncPlanner);
                viewChanged = true;
                if (correctedWork) rebuild = true;
            }
            var clock = DateTime.UtcNow;
            settings.Reminders.Advance(deviceId, clock, TimeZoneInfo.Local);
            if (settings.Reminders.Transfer(deviceId, clock))
            {
                replica.Observe(CloudData.Capture(settings, diary, share), deviceId, share, new HashSet<string>(), settings.SyncPlanner);
                viewChanged = true;
            }

            foreach (var d in download.Devices)
                c.Devices[d.Key] = d.Value;
            replica.ReadBlobs = download.Blobs.ToList();
            c.HasJoined = true;
            c.LastReceived=download.Items.Count;
            c.LastApplied=local.Keys.Concat(merged.Keys).Distinct().Count(key=>
                !local.ContainsKey(key)||!merged.ContainsKey(key)||local[key]!=merged[key]);
            c.PendingPublish=true;
            DurableMerge(journalChange, staged);
            if (rebuild)
                reviewLog.Sync(work, DateTime.UtcNow, true);
            if (viewChanged)
                RefreshMergedUi();
        }

        async void StartSync(bool manual, bool clear)
        {
            var c = settings.Cloud;
            if (cloudJob != null || !c.Enabled || disposed || exiting)
                return;
            if (c.RetryAt > DateTime.UtcNow.Ticks && (!manual || c.Failures < 0))
            {
                CloudStatus("正在等待重试，可在下方查看下次时间。");
                return;
            }

            if (diaryBroken && settings.ShareDiary)
            {
                CloudStatus("请先修复本机三行日志记录库。");
                return;
            }

            var owner = cloudJob = new CancellationTokenSource();
            var token = owner.Token;
            bool share = settings.ShareDiary;
            try
            {
                CloudStatus(clear ? "正在同步清空历史…" : "正在同步…");
                using (var dav = new NutstoreDav(c.Email, LocalFiles.ReadSecret(DavSecretFile), cloudQuota, token, CloudTransport == null ? null : CloudTransport()))
                {
                    var known = c.Replica.ReadBlobs.ToArray();
                    if (clear)
                    {
                        BackupForSync(true);
                        string fresh = Guid.NewGuid().ToString("N");
                        string prior = await dav.Generation();
                        await dav.Reset(fresh);
                        token.ThrowIfCancellationRequested();
                        ApplySharedReset(fresh);
                        await dav.RemoveRetired(prior, fresh);
                    }

                    var downloaded = await dav.Pull(deviceId, c.Generation, known, share);
                    token.ThrowIfCancellationRequested();
                    MergeCloud(downloaded, share);
                    var mine = c.Replica.Rows.Values.SelectMany(h => h).Where(r => r.Writer == deviceId &&
                        (settings.SyncPlanner || !r.Key.StartsWith("scheduled/", StringComparison.Ordinal))).ToList();
                    await Task.Run(() => dav.Push(deviceId, "Community-"+deviceId.Substring(0,8), downloaded.Generation, mine, share, downloaded.Own),token);
                    token.ThrowIfCancellationRequested();
                    c.PendingPublish=false;
                    c.LastPublished=mine.Count;
                    c.LastSuccess = DateTime.UtcNow.Ticks;
                    c.Failures = 0;
                    c.RetryAt = 0;
                    int conflicts = c.Replica.Conflicts(share).Count(k=>settings.SyncPlanner || !k.StartsWith("scheduled/",StringComparison.Ordinal)) + work.Overlaps.Count;
                    c.LastMessage = conflicts == 0 ? "同步完成。" : "同步完成，有 " + conflicts + " 项可核对。";
                }
            }
            catch (OperationCanceledException)
            {
                if (!token.IsCancellationRequested)
                    CloudFailure(c, "连接超时，稍后重试。", 0);
            }
            catch (Exception ex)
            {
                var problem = ex as DavProblem;
                string message = problem != null ? problem.Message : ex is CryptographicException ? "当前 Windows 账户无法解开应用密码，请重新保存。" : ex is HttpRequestException ? "无法连接坚果云，请检查网络。" : ex is IOException ? "同步文件读写未完成，已保留本机记录。" : "同步批次未通过校验，已保留本机记录。";
                CloudFailure(c, message, problem == null ? 0 : problem.WaitSeconds);
            }
            finally
            {
                cloudJob = null;
                owner.Dispose();
                if (!disposed && !exiting)
                {
                    Save();
                    if (cloudRefresh != null)
                        cloudRefresh();
                }
            }
        }

        static void CloudFailure(SyncOptions c, string message, int wait)
        {
            c.LastFault=message;c.LastFaultUtc=DateTime.UtcNow.Ticks;
            int failures = Math.Min(8, Math.Abs(c.Failures) + 1);
            c.LastMessage = message;
            c.Failures = wait > 0 ? -failures : failures;
            c.RetryAt = DateTime.UtcNow.AddSeconds(Math.Max(wait, Math.Min(14400, 60 * (1 << failures)))).Ticks;
        }
    }
}
