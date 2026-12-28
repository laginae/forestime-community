// SPDX-License-Identifier: MPL-2.0
using System;
using System.Globalization;
using System.Text;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Threading;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        static readonly string[] WalkModes = { "普通休息", "自由行走", "自动漫步", "林间静坐", "木屋炉边", "木屋窗边", "林海巡航" };
        static readonly string[] WalkCommands = { "free", "free", "auto", "sit", "fire", "window", "flight" };

        // 只在打开漫步窗口期间保留一份按日期整理的索引，不复制日志正文。
        sealed class WalkSession
        {
            internal Window View;
            internal Grid Root;
            internal IWalkSurface Surface;
            internal WalkCatalogue Catalogue;
            internal GroveBridge Grove;
            internal HomeBridge Home;
            internal YearWeek YearPreview;
            internal SagePaths Sages;
            internal int SageGuest = -1;
            internal CompanionBridge Companion;
            internal ReadingBridge Reading;
            internal LeisureBridge Leisure;
            internal DispatcherTimer Timeout;
            internal bool InBreak, Ready, Rendered, Failed, FullScreen, Capturing, AtlasSent;
            internal BreakSurface InitialSurface;
            internal WindowState PreviousState;
            internal string Mode;
            internal string PendingFocusProjectId, PendingFocusDay;
            internal bool PendingFocusReplay;
            internal bool PendingRound;
            internal bool PendingFocusAcademy;
            internal string PendingFocusAcademyCardKey;
            internal int Generation, Revision, Season, Light, StatsVersion;
            internal ulong LastStatsFingerprint;
            internal bool Soft;
            internal readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };
        }

        WalkSession walk;
        readonly CoachHost coachHost = new CoachHost();
        bool v129DataWired;
        bool v130HomeWired;
        HomeStateStore homeStore;
        LocalExtensionEnvelope homeEnvelope;
        HomeLayoutStore homeLayoutStore;
        ProjectMilestoneStore homeMilestoneStore;
        CompanionPrefsStore companionStore;
        ReadingStore readingStore;
        LeisurePrefsStore leisureStore;
        ProjectionResult cachedProjection;
        int cachedProjTrees = -1, cachedProjRev = -1;
        long cachedProjTotalTicks = -1;
        string cachedProjDay;

        internal BreakSurface ActiveBreakSurface { get { return coachHost.ActiveSurface; } }
        bool WalkingOnBreak { get { return walk != null && walk.InBreak && !walk.Failed; } }

        internal void InitializeV129DataHost()
        {
            if (v129DataWired) return;
            v129DataWired = true;
            settings.EnsureProjectBook().Normalize();
            work.SpanLinked += delegate(string spanId, string sessionId)
            {
                if (settings != null && settings.ProjectBook != null && !settings.ProjectBook.IsFutureSchemaReadOnly)
                    settings.ProjectBook.LinkSpan(spanId, sessionId);
            };
        }

        internal void InitializeV130HomeHost()
        {
            if (v130HomeWired) return;
            v130HomeWired = true;
            homeStore = new HomeStateStore(store.DirectoryPath);
            BindHomeStores(homeStore.Load());
            if (String.IsNullOrEmpty(homeStore.WriteBlockReason)) SyncReadingStoreFromMottos();
        }

        void BindHomeStores(LocalExtensionEnvelope data)
        {
            homeEnvelope = data;
            homeLayoutStore = new HomeLayoutStore(homeStore, homeEnvelope);
            homeMilestoneStore = new ProjectMilestoneStore(homeStore, homeEnvelope);
            companionStore = new CompanionPrefsStore(homeStore, homeEnvelope);
            readingStore = new ReadingStore(homeStore, homeEnvelope);
            leisureStore = new LeisurePrefsStore(homeStore, homeEnvelope);
        }

        internal void SyncReadingStoreFromMottos()
        {
            EnsureHomeHostInitialized();
            if (readingStore == null || homeEnvelope == null || homeEnvelope.IsFutureSchemaReadOnly || settings == null || settings.Mottos == null)
                return;
            bool changed;
            string err;
            readingStore.SyncFromMottoPreferences(settings.Mottos, out changed, out err);
        }

        void EnsureHomeHostInitialized()
        {
            if (!v130HomeWired) InitializeV130HomeHost();
        }

        internal string CurrentWorkProjectId()
        {
            var book = settings.EnsureProjectBook();
            if (!String.IsNullOrEmpty(engine.WorkSessionId))
                return book.ProjectIdForSession(engine.WorkSessionId);
            if (!String.IsNullOrEmpty(engine.SuspendedWorkSessionId))
                return book.ProjectIdForSession(engine.SuspendedWorkSessionId);
            return "";
        }

        internal ProjectionResult GetProjectProjection()
        {
            var book = settings.EnsureProjectBook();
            string today = LocalFiles.Day(DateTime.Today);
            if (cachedProjection != null &&
                cachedProjTrees == work.TreeCount &&
                cachedProjTotalTicks == work.TotalTicks &&
                cachedProjRev == book.Revision &&
                cachedProjDay == today)
                return cachedProjection;
            cachedProjection = ProjectProjection.Compute(settings.Work, book, TimeZoneInfo.Local);
            cachedProjTrees = work.TreeCount;
            cachedProjTotalTicks = work.TotalTicks;
            cachedProjRev = book.Revision;
            cachedProjDay = today;
            return cachedProjection;
        }

        internal void InvalidateProjectProjection()
        {
            cachedProjection = null;
        }

        internal void NotifyProjectBookChanged(bool privacyRevoked = false, string revokeReason = null)
        {
            InvalidateProjectProjection();
            var session = walk;
            if (session == null || !session.Ready || session.Failed || !session.AtlasSent) return;
            var book = settings.EnsureProjectBook();
            bool visibilityChanged = session.Grove != null && session.Grove.CanFilter == book.Flags.HideProjectEntry;
            session.YearPreview = null;
            if (visibilityChanged && !book.IsFutureSchemaReadOnly) book.BumpRevision();
            session.Grove = new GroveBridge(session.Generation, session.Revision, settings.Work, book, TimeZoneInfo.Local, LocalFiles.Day(DateTime.Today));
            var home = EnsureHomeBridge(session);
            var comp = EnsureCompanionBridge(session);
            var reading = EnsureReadingBridge(session);
            var leisure = EnsureLeisureBridge(session);
            if (visibilityChanged && !privacyRevoked)
            {
                PostWalk(session, session.Grove.BuildRevokeMessage("privacy"));
                PostWalk(session, home.BuildRevokeMessage("privacy"));
            }
            if (privacyRevoked)
            {
                PostWalk(session, session.Grove.BuildRevokeMessage(revokeReason ?? "privacy"));
                PostWalk(session, home.BuildRevokeMessage(revokeReason ?? "privacy"));
                PostWalk(session, comp.BuildRevokeMessage(revokeReason ?? "privacy"));
                PostWalk(session, reading.BuildRevokeMessage(revokeReason ?? "privacy"));
                PostWalk(session, leisure.BuildRevokeMessage(revokeReason ?? "privacy"));
            }
            if (session.Catalogue == null || !session.Catalogue.StructureCurrent(settings))
            {
                SendAtlas(session);
                SendGroveMetaAndFocus(session);
            }
            else
            {
                PostWalk(session, session.Grove.BuildMetaMessage());
                SendTreeMemory(session);
                SendHomeState(session);
                SendCompanionState(session);
                SendReadingState(session);
                SendLeisureState(session);
            }
        }

        internal void NotifyHomeStateChanged()
        {
            var session = walk;
            if (session == null || !session.Ready || session.Failed || !session.AtlasSent) return;
            SendHomeState(session);
        }

        internal void NotifyCompanionStateChanged()
        {
            var session = walk;
            if (session == null || !session.Ready || session.Failed || !session.AtlasSent) return;
            SendCompanionState(session);
        }

        internal void NotifyReadingStateChanged()
        {
            var session = walk;
            if (session == null || !session.Ready || session.Failed || !session.AtlasSent) return;
            SendReadingState(session);
        }

        internal void NotifyLeisureStateChanged()
        {
            var session = walk;
            if (session == null || !session.Ready || session.Failed || !session.AtlasSent) return;
            SendLeisureState(session);
        }

        internal void NotifyWalkReminderActive(bool active)
        {
            if(active)StopSageVoice();
            SpeechReminderActive(active);
            var session = walk;
            if (session == null || !session.Ready || session.Failed) return;
            PostWalk(session, new { kind = "reminder-alert", active = active });
        }

        internal void NotifyHomeReset()
        {
            if(walk!=null)ClearSageSession(walk);
            try { SagePaths.Clear(store.DirectoryPath); }
            catch(Exception) { Feedback("问道林径暂时无法清除，请检查本机目录。",true); }
            // 纸飞机是独立的本机记录，不随云端设备的重置而消失。
            try { YearShelf.Clear(store.DirectoryPath); }
            catch (Exception) { Feedback("年轮册与纸飞机暂时无法清除，请检查本机目录。", true); }
            var session = walk;
            if (session != null && session.Ready && !session.Failed && session.AtlasSent)
            {
                session.YearPreview = null;
                session.Home = null;
                session.Companion = null;
                session.Reading = null;
                session.Leisure = null;
                var home = EnsureHomeBridge(session);
                var comp = EnsureCompanionBridge(session);
                var reading = EnsureReadingBridge(session);
                var leisure = EnsureLeisureBridge(session);
                PostWalk(session, home.BuildRevokeMessage("clear"));
                PostWalk(session, comp.BuildRevokeMessage("clear"));
                PostWalk(session, reading.BuildRevokeMessage("clear"));
                PostWalk(session, leisure.BuildRevokeMessage("clear"));
                SendHomeState(session);
                SendCompanionState(session);
                SendReadingState(session);
                SendLeisureState(session);
            }
        }

        internal void NotifyBreakCompletedForHost()
        {
            StopSageVoice();
            var session = walk;
            if (session != null && session.InBreak && session.Ready && !session.Failed)
            {
                PostWalk(session, new { kind = "reminder-alert", active = true });
                PostWalk(session, coachHost.BuildClockMessage(
                    "休息结束", true, false, LocalFiles.Day(DateTime.Today), "00:00",
                    work.TreeProgressTicks / (double)WorkStatistics.TreeTicks,
                    0, (long)Math.Round(engine.DurationMs), true));
            }
            coachHost.EndRestSession();
        }

        void BeginWalkRest()
        {
            if (engine.IsBreak && engine.IsActive)
                coachHost.BeginRestSession((long)Math.Round(engine.Remaining(DateTime.UtcNow)));
            var surface = coachHost.DecideBreakStartSurface(settings, false, false);
            if (surface == BreakSurface.Walk && engine.IsBreak && engine.State == RunState.Running)
                OpenWalk(true);
        }

        internal void OpenWalkForProject(string projectId, string asOfDay, bool enterReplay = true)
        {
            OpenWalkCore(false, BreakSurface.Walk, projectId, asOfDay, enterReplay);
        }

        internal void OpenWalkForAcademy(string cardKey)
        {
            EnsureHomeHostInitialized();
            if (readingStore != null && !String.IsNullOrEmpty(cardKey) && homeEnvelope != null && !homeEnvelope.IsFutureSchemaReadOnly)
            {
                ReadingMutationResult jumpRes;
                readingStore.JumpAcademyToCardNative(cardKey, out jumpRes);
            }
            var existing = walk;
            if (existing != null && !existing.Failed && existing.Ready && existing.AtlasSent)
            {
                existing.PendingFocusAcademy = false;
                existing.PendingFocusAcademyCardKey = null;
                if (existing.View.WindowState == WindowState.Minimized) existing.View.WindowState = WindowState.Normal;
                if (desktopShown && PresentTool == null) existing.View.Activate();
                SendReadingState(existing);
                PostWalk(existing, new { kind = "academy-jump", cardKey = cardKey ?? "" });
                return;
            }
            OpenWalkCore(false, BreakSurface.Walk, null, null, false);
            if (walk != null)
            {
                walk.PendingFocusAcademy = true;
                walk.PendingFocusAcademyCardKey = cardKey ?? "";
                if (walk.Ready && walk.AtlasSent)
                {
                    string ck = walk.PendingFocusAcademyCardKey;
                    walk.PendingFocusAcademy = false;
                    walk.PendingFocusAcademyCardKey = null;
                    SendReadingState(walk);
                    PostWalk(walk, new { kind = "academy-jump", cardKey = ck });
                }
            }
        }

        internal void OpenCoachRest(bool manual = true)
        {
            if (disposed || exiting || !MayPresent) return;
            if (!engine.IsBreak || !engine.IsActive) return;
            var flags = settings.EnsureProjectBook().Flags ?? new ProjectFeatureFlags();
            if (!flags.CoachEnabled)
            {
                Feedback("休息跟练功能已在设置中关闭。", false);
                return;
            }
            if (coachHost.RestSession == 0)
                coachHost.BeginRestSession((long)Math.Round(engine.Remaining(DateTime.UtcNow)));
            OpenWalkCore(!manual, BreakSurface.Coach, null, null, false);
        }

        void OpenWalk(bool automatic)
        {
            OpenWalkCore(automatic, BreakSurface.Walk, null, null, false);
        }

        void OpenWalkForRound()
        {
            if (!engine.IsBreak || !engine.IsActive || BreakRestEditorOpen || engine.Remaining(DateTime.UtcNow) <= 10000) return;
            OpenWalk(false);
            if (walk == null || walk.Failed || !walk.InBreak) return;
            walk.PendingRound = true;
            ShowRoundWhenReady(walk);
        }

        void ShowRoundWhenReady(WalkSession session)
        {
            if (!session.PendingRound || !session.Rendered || !session.AtlasSent) return;
            session.PendingRound = false;
            if (session != walk || session.Failed || !engine.IsBreak || !engine.IsActive ||
                engine.Remaining(DateTime.UtcNow) <= 10000 || session.InitialSurface != BreakSurface.Walk) return;
            SendTreeMemory(session, "show-result");
        }

        void OpenWalkCore(bool automatic, BreakSurface targetSurface, string focusProjectId, string focusDay, bool focusReplay)
        {
            if (disposed || exiting || !MayPresent) return;
            bool rest = engine.IsBreak && engine.IsActive;
            if (automatic && !rest) return;
            if (targetSurface == BreakSurface.Coach && !rest) return;
            if (rest && BreakRestEditorOpen)
            {
                Feedback("请先保存或收起正在编辑的下一项工作。", false);
                return;
            }
            string mode = rest ? WalkCommands[settings.BreakWalkMode] : "free";
            var session = walk;
            if (session != null && session.Failed) { CloseWalk(); session = null; }
            if (rest)
            {
                coachHost.ActiveSurface = targetSurface;
                CloseBreakOverlay();
                CloseBreakPauseBar();
            }
            if (session != null)
            {
                session.PendingFocusProjectId = focusProjectId;
                session.PendingFocusDay = focusDay;
                session.PendingFocusReplay = focusReplay;
                if (targetSurface == BreakSurface.Coach)
                {
                    ClearSageSession(session);
                    session.InBreak = true;
                    session.InitialSurface = BreakSurface.Coach;
                    session.View.Title = "森时  ·  林间跟练";
                    DateTime now = DateTime.UtcNow;
                    PostWalk(session, coachHost.BuildCoachBootMessage(
                        settings, (long)Math.Round(engine.Remaining(now)), (long)Math.Round(engine.DurationMs), engine.State == RunState.Paused));
                }
                else
                {
                    session.InitialSurface = BreakSurface.Walk;
                    session.View.Title = "森时  ·  林间漫步";
                    if (!session.AtlasSent && session.Ready)
                    {
                        SendAtlas(session);
                        SendGroveMetaAndFocus(session);
                    }
                    else if (session.Ready && (!String.IsNullOrEmpty(focusProjectId) || !String.IsNullOrEmpty(focusDay) || focusReplay))
                    {
                        SendGroveMetaAndFocus(session);
                    }
                    if (rest && !session.InBreak)
                    {
                        session.Mode = mode;
                        session.InBreak = true;
                        PostWalk(session, new { kind = "begin", mode = mode });
                        if (session.Ready && session.AtlasSent) SendTreeMemory(session);
                    }
                }
                if (session.View.WindowState == WindowState.Minimized) session.View.WindowState = WindowState.Normal;
                if (!automatic && desktopShown && PresentTool == null) session.View.Activate();
                WalkTick(DateTime.UtcNow);
                return;
            }

            var area = SystemParameters.WorkArea;
            var root = new Grid { Background = Color("#20382F") };
            var view = new Window {
                Name = "ForestWalk", Title = targetSurface == BreakSurface.Coach ? "森时  ·  林间跟练" : "森时  ·  林间漫步", Icon = window.Icon,
                Background = root.Background, Content = root,
                Width = Math.Min(1180, area.Width), Height = Math.Min(780, area.Height),
                MinWidth = Math.Min(660, area.Width), MinHeight = Math.Min(490, area.Height),
                FontFamily = new FontFamily("Microsoft YaHei UI"), WindowStartupLocation = WindowStartupLocation.CenterScreen,
                ShowActivated = !automatic, ShowInTaskbar = true, Topmost = !automatic && window.Topmost
            };
            view.Resources.MergedDictionaries.Add(window.Resources);
            session = walk = new WalkSession
            {
                View = view,
                Root = root,
                Mode = mode,
                InBreak = rest,
                InitialSurface = targetSurface,
                PendingFocusProjectId = focusProjectId,
                PendingFocusDay = focusDay,
                PendingFocusReplay = focusReplay
            };
            WalkMessage(session, targetSurface == BreakSurface.Coach ? "正准备跟练示范，可随时返回普通休息…" : "正沿小路进入林地…", targetSurface == BreakSurface.Coach);
            view.Loaded += delegate { if (walk == session && session.Generation == 0) StartWalk(session); };
            view.Closed += delegate
            {
                if (walk != session) return;
                walk = null;
                bool wasCoach = session.InitialSurface == BreakSurface.Coach;
                ReleaseWalk(session);
                if (wasCoach && session.InBreak) coachHost.MarkCoachExitedToPlain();
                else if (session.InBreak) coachHost.ActiveSurface = BreakSurface.Plain;
                if (session.InBreak && engine.IsBreak && engine.IsActive && !exiting && !disposed) SyncBreakWindows();
            };
            view.StateChanged += delegate { WalkVisibility(session); };
            if (PresentTool != null) PresentTool(view, false);
            else view.Show();
        }

        void WalkMessage(WalkSession session, string text, bool retry)
        {
            bool isCoach = session.InitialSurface == BreakSurface.Coach;
            var content = new StackPanel { HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
            content.Children.Add(new TextBlock { Text = isCoach ? "林间跟练" : "林间漫步", FontSize = 26, FontWeight = FontWeights.SemiBold,
                Foreground = Color("#D7ECC6"), HorizontalAlignment = HorizontalAlignment.Center });
            content.Children.Add(new TextBlock { Name = "WalkStatus", Text = text, TextWrapping = TextWrapping.Wrap, MaxWidth = 440,
                FontSize = 14, LineHeight = 25, Foreground = Brushes.White, TextAlignment = TextAlignment.Center, Margin = new Thickness(20, 14, 20, 20) });
            if (retry)
            {
                var actions = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Center };
                var back = new Button { Content = isCoach ? "返回普通休息" : "返回森时", Name = "LeaveWalk", Style = (Style)window.FindResource("SoftButton") };
                back.Click += delegate
                {
                    if (isCoach) coachHost.MarkCoachExitedToPlain();
                    bool restore = engine.IsBreak && engine.IsActive;
                    CloseWalk();
                    if (restore && engine.State == RunState.Running) ShowBreakOverlay(true);
                    else if (restore) SyncBreakWindows();
                };
                actions.Children.Add(back);
                if (!isCoach || session.Failed)
                {
                    var again = new Button { Content = "再试一次", Name = "RetryWalk", Style = (Style)window.FindResource("PrimaryButton"), Margin = new Thickness(10, 0, 0, 0) };
                    again.Click += delegate
                    {
                        if (walk != session) return;
                        session.InBreak = engine.IsBreak && engine.IsActive;
                        if (session.InBreak) { CloseBreakOverlay(); CloseBreakPauseBar(); }
                        WalkMessage(session, isCoach ? "正准备跟练示范，可随时返回普通休息…" : "正沿小路进入林地…", isCoach);
                        StartWalk(session);
                    };
                    actions.Children.Add(again);
                }
                content.Children.Add(actions);
            }
            session.Root.Children.Clear(); session.Root.Children.Add(content);
        }

        async void StartWalk(WalkSession session)
        {
            int generation = ++session.Generation;
            string runtimeRoot = store.DirectoryPath;
            try { runtimeRoot = WalkPaths.ResolveRuntimeRoot(store.DirectoryPath); } catch (Exception) { }
            session.Failed = session.Ready = session.Rendered = false;
            int timeoutSeconds = session.InitialSurface == BreakSurface.Coach ? 12 : 35;
            session.Timeout = new DispatcherTimer { Interval = TimeSpan.FromSeconds(timeoutSeconds) };
            session.Timeout.Tick += delegate
            {
                WalkFailed(session, generation, session.InitialSurface == BreakSurface.Coach
                    ? "跟练画面加载超时，已退回普通休息，计时与预设均已保留。"
                    : "三维画面加载超时，可以稍后再试。");
            };
            if (session.View.WindowState != WindowState.Minimized) session.Timeout.Start();
            try
            {
                // 浏览器回调先退出自身的事件栈，再交给主窗口，避免关闭时重入。
                session.Surface = WalkRuntime.Create(session.Root, runtimeRoot,
                    message => Dispatch(delegate
                    {
                        if (session != walk || generation != session.Generation || session.Failed) return;
                        try { ReceiveWalk(session, message); }
                        catch (Exception) { WalkFailed(session, generation, "林地显示遇到问题，请重新打开。"); }
                    }),
                    message => Dispatch(delegate { WalkFailed(session, generation, message); }));
                await session.Surface.Start(runtimeRoot);
            }
            catch (System.IO.PathTooLongException)
            {
                WalkFailed(session, generation, "数据目录路径过长，暂时无法打开三维林地。可将森时放到较短的目录后再试。");
            }
            catch (Exception)
            {
                WalkFailed(session, generation, "无法启动三维画面。请确认已安装 Microsoft Edge WebView2 运行时，且森时的数据目录可用。");
            }
        }

        void WalkFailed(WalkSession session, int generation, string reason)
        {
            if (session != walk || session.Generation != generation || session.Failed || disposed || exiting) return;
            bool wasCoach = session.InitialSurface == BreakSurface.Coach;
            session.Failed = true;
            ReleaseWalk(session);
            if (wasCoach && session.InBreak)
            {
                coachHost.MarkCoachExitedToPlain();
                CloseWalk();
                if (engine.IsBreak && engine.IsActive)
                {
                    if (engine.State == RunState.Running) ShowBreakOverlay(true);
                    else SyncBreakWindows();
                }
                Feedback("跟练画面未能启动，已退回普通休息，主计时不受影响。", false);
                return;
            }
            WalkMessage(session, reason + "\n还可以使用原来的工作森林，主计时不受影响。", true);
            if (session.FullScreen) ToggleWalkScreen(session);
            if (session.InBreak) SyncBreakWindows();
        }

        void ReleaseWalk(WalkSession session)
        {
            ClearSageSession(session);
            session.Generation++;
            if (session.Timeout != null) { session.Timeout.Stop(); session.Timeout = null; }
            var surface = session.Surface;
            session.Surface = null;
            session.Catalogue = null;
            session.Grove = null;
            session.Home = null;
            session.Companion = null;
            session.Reading = null;
            session.Leisure = null;
            session.PendingFocusAcademy = false;
            session.PendingFocusAcademyCardKey = null;
            session.Ready = session.Rendered = session.AtlasSent = false;
            if (surface == null) return;
            try { surface.Silence(true); surface.Post("{\"kind\":\"dispose\"}"); }
            catch (Exception) { }
            try { surface.Dispose(); } catch (Exception) { }
        }

        void CloseWalk()
        {
            var active = walk;
            if (active == null) return;
            walk = null;
            ReleaseWalk(active);
            active.View.Close();
        }

        // 仅在用户点「全屏」或按 F11 时隐藏标题栏，自动休息保持普通窗口。
        void ToggleWalkScreen(WalkSession session)
        {
            var view = session.View;
            if (view.WindowState == WindowState.Minimized) return;
            if (!session.FullScreen) session.PreviousState = view.WindowState;
            view.WindowState = WindowState.Normal;
            session.FullScreen = !session.FullScreen;
            view.WindowStyle = session.FullScreen ? WindowStyle.None : WindowStyle.SingleBorderWindow;
            view.ResizeMode = session.FullScreen ? ResizeMode.NoResize : ResizeMode.CanResize;
            view.WindowState = session.FullScreen ? WindowState.Maximized : session.PreviousState;
            PostWalk(session, new { kind = "screen", full = session.FullScreen });
        }

        void WalkVisibility(WalkSession session)
        {
            if (walk != session || session.Surface == null) return;
            bool hidden = session.View.WindowState == WindowState.Minimized;
            if(hidden)StopSageVoice();
            if (session.Timeout != null)
            {
                if (hidden) session.Timeout.Stop();
                else session.Timeout.Start();
            }
            session.Surface.Silence(hidden);
            PostWalk(session, new { kind = "sleep", hidden = hidden });
        }

        void PostWalk(WalkSession session, object data)
        {
            if (session != walk || session.Surface == null || !session.Ready || session.Failed) return;
            session.Surface.Post(session.Json.Serialize(data ?? new { kind = "missing" }));
        }

        partial void LanguageChangedForWalk()
        {
            var session = walk;
            if (session == null) return;
            bool coach = session.InitialSurface == BreakSurface.Coach;
            session.View.Title = LanguageEnglish ? (coach ? "Forestime  ·  Exercise" : "Forestime  ·  Forest walk")
                : (coach ? "森时  ·  林间跟练" : "森时  ·  林间漫步");
            if (!session.Ready || session.Failed) return;
            ClearSageSession(session);
            PostWalk(session, new { kind = "language", english = LanguageEnglish });
        }

        void SendAtlas(WalkSession session)
        {
            ClearSageSession(session);
            session.Catalogue = new WalkCatalogue(settings, work, ++session.Revision);
            session.Season = settings.GroveSeason; session.Light = settings.GroveLight; session.Soft = settings.ReduceMotion;
            session.StatsVersion = 1;
            session.LastStatsFingerprint = session.Catalogue.StatsFingerprint;
            session.AtlasSent = true;
            session.YearPreview = null;
            session.Grove = null;
            PostWalk(session, session.Catalogue.Atlas(settings, session.Mode));
        }

        GroveBridge EnsureGroveBridge(WalkSession session)
        {
            var book = settings.EnsureProjectBook();
            if (session.Grove != null && session.Grove.AtlasRevision == session.Revision &&
                session.Grove.ProjectRev == book.Revision && session.Grove.SessionId == session.Generation)
                return session.Grove;
            session.Grove = new GroveBridge(session.Generation, session.Revision, settings.Work, book, TimeZoneInfo.Local, LocalFiles.Day(DateTime.Today));
            return session.Grove;
        }

        HomeBridge EnsureHomeBridge(WalkSession session)
        {
            EnsureHomeHostInitialized();
            var book = settings.EnsureProjectBook();
            var grove = EnsureGroveBridge(session);
            if (session.Home != null && session.Home.SessionId == session.Generation)
            {
                session.Home.UpdateGrove(book, grove);
                return session.Home;
            }
            session.Home = new HomeBridge(session.Generation, homeLayoutStore, homeMilestoneStore, book, grove, false);
            return session.Home;
        }

        CompanionBridge EnsureCompanionBridge(WalkSession session)
        {
            EnsureHomeHostInitialized();
            if (session.Companion != null && session.Companion.SessionId == session.Generation)
                return session.Companion;
            session.Companion = new CompanionBridge(session.Generation, companionStore, false);
            return session.Companion;
        }

        ReadingBridge EnsureReadingBridge(WalkSession session)
        {
            EnsureHomeHostInitialized();
            if (session.Reading != null && session.Reading.SessionId == session.Generation)
                return session.Reading;
            session.Reading = new ReadingBridge(session.Generation, readingStore, false);
            return session.Reading;
        }

        LeisureBridge EnsureLeisureBridge(WalkSession session)
        {
            EnsureHomeHostInitialized();
            if (session.Leisure != null && session.Leisure.SessionId == session.Generation)
                return session.Leisure;
            session.Leisure = new LeisureBridge(session.Generation, leisureStore, false);
            return session.Leisure;
        }

        StudyContextSnapshot CaptureStudyContextForWalk(HomeBridge home)
        {
            return home.CaptureStudyContext(settings, engine, diaryBroken ? null : diary, Notes, LocalFiles.Day(DateTime.Today));
        }

        void SendHomeState(WalkSession session)
        {
            if (session == null || !session.Ready || session.Failed || !session.AtlasSent) return;
            var home = EnsureHomeBridge(session);
            PostWalk(session, home.BuildHomeStateMessage(CaptureStudyContextForWalk(home)));
        }

        void SendCompanionState(WalkSession session)
        {
            if (session == null || !session.Ready || session.Failed || !session.AtlasSent) return;
            var comp = EnsureCompanionBridge(session);
            PostWalk(session, comp.BuildCompanionStateMessage());
        }

        void SendReadingState(WalkSession session)
        {
            if (session == null || !session.Ready || session.Failed || !session.AtlasSent) return;
            var reading = EnsureReadingBridge(session);
            PostWalk(session, reading.BuildReadingStateMessage());
        }

        void SendLeisureState(WalkSession session)
        {
            if (session == null || !session.Ready || session.Failed || !session.AtlasSent) return;
            var leisure = EnsureLeisureBridge(session);
            PostWalk(session, leisure.BuildLeisureStateMessage());
        }

        void SendTreeMemory(WalkSession session, string action = "sync", bool ok = true, string message = "")
        {
            PostWalk(session, TreeMemory.Message(settings, session.Generation, session.Revision,
                work.TreeProgressTicks, action, ok, message));
        }

        void HandleTreeMemory(WalkSession session, string command)
        {
            var args = command.Split('|');
            string op = args.Length > 3 ? args[3] : "";
            int sid, revision, index;
            if (args.Length < 4 || !WalkNumber(args[1], Int32.MaxValue, out sid) || sid != session.Generation ||
                !WalkNumber(args[2], Int32.MaxValue, out revision) || revision != session.Revision ||
                session.Catalogue == null || !session.Catalogue.StructureCurrent(settings))
            {
                SendTreeMemory(session, op, false, "林地已更新，请重新选择这棵树。");
                return;
            }
            if (args.Length == 4 && op == "sync") { SendTreeMemory(session); return; }
            TreeMemoryPin next;
            if (op == "clear" && args.Length == 4) next = null;
            else if (op == "set" && args.Length == 5 &&
                WalkNumber(args[4], work.TreeCount - 1, out index) &&
                (next = TreeMemory.Pin(settings.Work, index)) != null) { }
            else { SendTreeMemory(session, op, false, "找不到这棵树，请重新选择。"); return; }
            var old = settings.TreePin;
            settings.TreePin = next;
            if (!Save(store.Save))
            {
                settings.TreePin = old;
                SendTreeMemory(session, op, false, "未能写入本机，已保留原书签。");
                return;
            }
            SendTreeMemory(session, op, true, next == null ? "已移除树木书签。" :
                next.Boundary == 0 ? "旧记录缺少精确时段，已记下这一天。" : "已在本机记住这棵树。");
        }

        void SendGroveMetaAndFocus(WalkSession session)
        {
            var grove = EnsureGroveBridge(session);
            PostWalk(session, grove.BuildMetaMessage());
            SendTreeMemory(session);
            if (!String.IsNullOrEmpty(session.PendingFocusProjectId) || !String.IsNullOrEmpty(session.PendingFocusDay) || session.PendingFocusReplay)
            {
                string pid = session.PendingFocusProjectId;
                string day = session.PendingFocusDay;
                bool rep = session.PendingFocusReplay;
                session.PendingFocusProjectId = null;
                session.PendingFocusDay = null;
                session.PendingFocusReplay = false;
                PostWalk(session, grove.BuildFocusMessage(pid, day, rep));
            }
            SendHomeState(session);
            SendCompanionState(session);
            SendReadingState(session);
            SendLeisureState(session);
            if (session.PendingFocusAcademy)
            {
                string ck = session.PendingFocusAcademyCardKey ?? "";
                session.PendingFocusAcademy = false;
                session.PendingFocusAcademyCardKey = null;
                PostWalk(session, new { kind = "academy-jump", cardKey = ck });
            }
        }

        void SendStats(WalkSession session)
        {
            if (session == null || session.Catalogue == null) return;
            session.StatsVersion++;
            session.LastStatsFingerprint = session.Catalogue.CurrentStatsFingerprint();
            PostWalk(session, session.Catalogue.StatsDelta(session.StatsVersion));
        }

        void WalkTick(DateTime utc)
        {
            var session = walk;
            if (session == null) return;
            bool rest = engine.IsBreak && engine.IsActive;
            if (session.InBreak && !rest)
            {
                NotifyBreakCompletedForHost();
                CloseWalk();
                return;
            }
            if (!session.Ready || session.Failed || session.View.WindowState == WindowState.Minimized) return;
            try
            {
                if (session.AtlasSent)
                {
                    if (session.Catalogue == null || !session.Catalogue.StructureCurrent(settings) || session.Season != settings.GroveSeason ||
                        session.Light != settings.GroveLight || session.Soft != settings.ReduceMotion)
                    {
                        SendAtlas(session);
                        SendGroveMetaAndFocus(session);
                    }
                    else
                    {
                        if (session.Catalogue.CurrentStatsFingerprint() != session.LastStatsFingerprint)
                            SendStats(session);
                        if (session.Grove != null && session.Grove.ProjectRev != settings.EnsureProjectBook().Revision)
                            SendGroveMetaAndFocus(session);
                    }
                }
                bool stopwatch = engine.Mode == TimerMode.Stopwatch;
                bool paused = engine.State == RunState.Paused;
                string label = paused ? "已暂停" : rest ? (engine.IsLongBreak ? "长休息中" : "休息中") :
                    engine.IsBreakDelay ? (settings.BreakDelayCount > 0 ? "延后休息 " + BreakDelayCountTag() : "延后休息") :
                    engine.Mode == TimerMode.Alarm ? "定点提醒" : stopwatch ? "秒表" : "专注中";
                long remMs = engine.IsActive && !stopwatch ? (long)Math.Round(engine.Remaining(utc)) : 0L;
                long durMs = engine.IsActive && !stopwatch ? (long)Math.Round(engine.DurationMs) : 0L;
                PostWalk(session, coachHost.BuildClockMessage(
                    label, rest, paused, LocalFiles.Day(DateTime.Today),
                    engine.IsActive ? Clock(stopwatch ? engine.Elapsed(utc) : engine.Remaining(utc), stopwatch) : "",
                    work.TreeProgressTicks / (double)WorkStatistics.TreeTicks,
                    remMs, durMs, false));
            }
            catch (Exception) { WalkFailed(session, session.Generation, "无法显示当前林地。"); }
        }

        static bool WalkNumber(string raw, int max, out int n)
        {
            return Int32.TryParse(raw, NumberStyles.None, CultureInfo.InvariantCulture, out n) && n >= 0 && n <= max;
        }

        static bool ExtractRequestId(ref string[] parts, out string reqId)
        {
            reqId = null;
            if (parts.Length > 2 && parts[parts.Length - 1].StartsWith("r:", StringComparison.Ordinal))
            {
                string candidate = parts[parts.Length - 1].Substring(2);
                if (!WalkCatalogue.IsRequestId(candidate)) return false;
                reqId = candidate;
                Array.Resize(ref parts, parts.Length - 1);
            }
            return true;
        }

        void ReceiveWalk(WalkSession session, string message)
        {
            if (String.IsNullOrEmpty(message) || message.Length > 240 || session != walk || session.Failed) return;
            if (message == "exit" || message == "plain")
            {
                bool restore = engine.IsBreak && engine.IsActive;
                CloseWalk();
                if (restore)
                {
                    if (message == "plain" && engine.State == RunState.Running) ShowBreakOverlay(true);
                    else SyncBreakWindows();
                }
                return;
            }
            if (message == "fatal")
            {
                WalkFailed(session, session.Generation, "无法使用 WebGL 2 绘制三维林地，请检查图形加速或显卡驱动。"); return;
            }
            if (message == "ready")
            {
                session.Ready = true;
                if(LanguageEnglish)LanguageChangedForWalk();
                if (session.InitialSurface == BreakSurface.Coach)
                {
                    // 轻量教练启动握手：直接发 coach-boot，不构造万树 atlas 或读取项目/笔记（B01）。
                    DateTime now = DateTime.UtcNow;
                    PostWalk(session, coachHost.BuildCoachBootMessage(
                        settings,
                        engine.IsBreak && engine.IsActive ? (long)Math.Round(engine.Remaining(now)) : 0L,
                        engine.IsBreak && engine.IsActive ? (long)Math.Round(engine.DurationMs) : 0L,
                        engine.State == RunState.Paused));
                    WalkVisibility(session);
                    WalkTick(now);
                    return;
                }
                SendAtlas(session);
                SendGroveMetaAndFocus(session);
                WalkVisibility(session);
                WalkTick(DateTime.UtcNow);
                return;
            }
            if (!session.Ready) return;
            if(session.AtlasSent && message.StartsWith("sage|",StringComparison.Ordinal)){ SageCommand(session,message); return; }
            if(session.AtlasSent && message.StartsWith("sagevoice|",StringComparison.Ordinal)){ HandleSageVoice(session,message); return; }
            if(session.AtlasSent && message.StartsWith("treeedit|",StringComparison.Ordinal)){ HandleTreeEdit(session,message); return; }
            if (message.StartsWith("world|", StringComparison.Ordinal) && session.AtlasSent)
            {
                WorldMessage(session, message);
                return;
            }
            if (message.StartsWith("coach|", StringComparison.Ordinal))
            {
                if (HandleSpeechCommand(message, session.InBreak)) return;
                DateTime now = DateTime.UtcNow;
                long remMs = engine.IsBreak && engine.IsActive ? (long)Math.Round(engine.Remaining(now)) : 0L;
                object coachResp;
                BreakSurface? switchTo;
                bool prefsChanged, failedFallback;
                if (coachHost.TryHandleCommand(message, settings, remMs, engine.State == RunState.Paused, out coachResp, out switchTo, out prefsChanged, out failedFallback))
                {
                    if (prefsChanged) Save();
                    if (coachResp != null) PostWalk(session, coachResp);
                    if (switchTo.HasValue)
                    {
                        if (switchTo.Value == BreakSurface.Plain)
                        {
                            bool restore = engine.IsBreak && engine.IsActive;
                            CloseWalk();
                            if (restore)
                            {
                                if (engine.State == RunState.Running) ShowBreakOverlay(true);
                                else SyncBreakWindows();
                            }
                            if (failedFallback) Feedback("跟练画面遇到问题，已退回普通休息，计时不受影响。", false);
                        }
                        else if (switchTo.Value == BreakSurface.Walk)
                        {
                            session.InitialSurface = BreakSurface.Walk;
                            session.View.Title = "森时  ·  林间漫步";
                            if (!session.AtlasSent)
                            {
                                SendAtlas(session);
                                SendGroveMetaAndFocus(session);
                            }
                            WalkTick(now);
                        }
                    }
                    return;
                }
            }
            if (message.StartsWith("yearbook|", StringComparison.Ordinal))
            {
                if (session.AtlasSent && !session.Capturing) ReceiveYearbook(session, message);
                return;
            }
            if (message.StartsWith("home|", StringComparison.Ordinal) || message.StartsWith("study|", StringComparison.Ordinal))
            {
                if (!session.AtlasSent) return;
                var home = EnsureHomeBridge(session);
                var ctx = CaptureStudyContextForWalk(home);
                object homeResp;
                HomeHostAction homeAction;
                if (home.TryHandleCommand(message, ctx, out homeResp, out homeAction))
                {
                    if (homeResp != null) PostWalk(session, homeResp);
                    if (homeAction != null) HandleHomeHostAction(session, home, homeAction);
                    return;
                }
            }
            if (message.StartsWith("pet|", StringComparison.Ordinal))
            {
                if (!session.AtlasSent) return;
                var comp = EnsureCompanionBridge(session);
                object compResp;
                CompanionHostAction compAction;
                if (comp.TryHandleCommand(message, out compResp, out compAction))
                {
                    if (compResp != null) PostWalk(session, compResp);
                    if (compAction != null) HandleCompanionHostAction(session, comp, compAction);
                    return;
                }
            }
            if (message.StartsWith("read|", StringComparison.Ordinal) && session.AtlasSent)
            {
                var reading = EnsureReadingBridge(session);
                object readResp;
                ReadingHostAction readAction;
                if (reading.TryHandleCommand(message, out readResp, out readAction))
                {
                    if (readResp != null) PostWalk(session, readResp);
                    if (readAction != null) HandleReadingHostAction(session, reading, readAction);
                    return;
                }
            }
            if (message.StartsWith("leisure|", StringComparison.Ordinal) && session.AtlasSent)
            {
                var leisure = EnsureLeisureBridge(session);
                object leisureResp;
                LeisureHostAction leisureAction;
                if (leisure.TryHandleCommand(message, out leisureResp, out leisureAction))
                {
                    if (leisureResp != null) PostWalk(session, leisureResp);
                    return;
                }
            }
            if (message.StartsWith("remember|", StringComparison.Ordinal) && session.AtlasSent)
            {
                HandleTreeMemory(session, message);
                return;
            }
            if (message.StartsWith("grove", StringComparison.Ordinal))
            {
                if (!session.AtlasSent) return;
                var grove = EnsureGroveBridge(session);
                object groveResp;
                string openNoteId;
                bool needsRefresh;
                if (grove.TryHandleCommand(message, session.Revision, settings.EnsureProjectBook().Revision, Notes, out groveResp, out openNoteId, out needsRefresh))
                {
                    if (needsRefresh)
                    {
                        if (session.Catalogue == null || !session.Catalogue.StructureCurrent(settings)) SendAtlas(session);
                        // 同一棵树尚未满额时工时也在增加。仅显式刷新时重算，不在每秒 tick 重建万树索引。
                        if (groveResp != null) session.Grove = null;
                        grove = EnsureGroveBridge(session);
                        PostWalk(session, grove.BuildMetaMessage());
                        SendTreeMemory(session);
                        if (groveResp != null)
                        {
                            string[] gp = message.Split('|');
                            int rId;
                            if (gp.Length >= 5 && WalkNumber(gp[4], Int32.MaxValue, out rId))
                                PostWalk(session, grove.BuildGrovePage(rId, 0, 0));
                        }
                        return;
                    }
                    if (!String.IsNullOrEmpty(openNoteId))
                    {
                        TaskEntry target = Notes.Entries.Find(e => e != null && e.Id == openNoteId && e.Mode != TimerMode.Alarm);
                        if (target != null) { CloseWalk(); OpenNote(target); RestoreAfterWalk(); }
                        else PostWalk(session, new { kind = "message", text = "对应的工作记录已移除。" });
                        return;
                    }
                    if (groveResp != null) PostWalk(session, groveResp);
                    return;
                }
            }
            if (message == "screen" && session.Rendered) { ToggleWalkScreen(session); return; }
            if (message == "photo")
            {
                if (!session.Rendered || session.Capturing)
                {
                    PostWalk(session, new { kind = "photo", ok = false, text = session.Capturing ? "正在处理上一次留影，请稍候" : "画面尚未就绪，暂无法留影" });
                    return;
                }
                CaptureWalk(session, false, 0, 0); return;
            }
            if (message == "rendered")
            {
                session.Rendered = true;
                if (session.Timeout != null) { session.Timeout.Stop(); session.Timeout = null; }
                ShowRoundWhenReady(session);
                return;
            }
            if (message == "pause" || message == "extend")
            {
                if (!engine.IsBreak || !engine.IsActive) return;
                if (message == "extend") ExtraAction();
                else if (engine.State == RunState.Paused) ResumeBreakFromErrand();
                else PauseBreakForErrand();
                WalkTick(DateTime.UtcNow);
                return;
            }
            if (message == "credits")
            {
                PostWalk(session, new { kind = "credits", title = "第三方组件说明",
                    body = Encoding.UTF8.GetString(WalkRuntime.Resource("CREDITS.txt")) + "\n\nThree.js r180\n\n" + Encoding.UTF8.GetString(WalkRuntime.Resource("LICENSE")) +
                    "\n\nMicrosoft.Web.WebView2 1.0.3405.78\n\n" + Encoding.UTF8.GetString(WalkRuntime.Resource("LICENSE.txt")) +
                    "\n\n" + Encoding.UTF8.GetString(WalkRuntime.Resource("NOTICE.txt")) });
                return;
            }
            if (message == "stats|refresh")
            {
                if (session.Catalogue == null || !session.Catalogue.StructureCurrent(settings))
                {
                    SendAtlas(session);
                    SendGroveMetaAndFocus(session);
                }
                else if (session.Catalogue.CurrentStatsFingerprint() != session.LastStatsFingerprint) SendStats(session);
                return;
            }
            if (message == "style|reset" || message.StartsWith("style|reset|", StringComparison.Ordinal))
            {
                string[] sp = message.Split('|');
                string reqId;
                if (!ExtractRequestId(ref sp, out reqId) || sp.Length != 2) return;
                PostWalk(session, WalkCatalogue.ApplyTravelerStyleReset(settings, reqId, session.Revision,
                    () => Save(store.Save), () => store.LastError));
                return;
            }
            if (message.StartsWith("style|v1|", StringComparison.Ordinal))
            {
                string[] sp = message.Split('|');
                string reqId;
                if (!ExtractRequestId(ref sp, out reqId)) return;
                string rawStyle = String.Join("|", sp);
                PostWalk(session, WalkCatalogue.ApplyTravelerStyleSet(settings, rawStyle, reqId, session.Revision,
                    () => Save(store.Save), () => store.LastError));
                return;
            }
            string[] parts = message.Split('|');
            if (parts.Length == 2 && parts[0] == "flightmode")
            {
                string normFlight;
                if (WalkCatalogue.TryParseFlightMode(parts[1], out normFlight))
                {
                    string prevFlight = settings.WalkFlightMode;
                    settings.WalkFlightMode = normFlight;
                    if (!Save(store.Save)) settings.WalkFlightMode = prevFlight;
                }
                return;
            }
            int a, b, c, d;
            if (parts.Length >= 1 && parts[0] == "postcard")
            {
                int flags = 1;
                if (!session.Rendered || session.Capturing ||
                    (parts.Length != 3 && parts.Length != 4) ||
                    !WalkNumber(parts[1], 4, out a) || !WalkNumber(parts[2], 4, out b) ||
                    (parts.Length == 4 && !WalkNumber(parts[3], PostcardText.AllBits, out flags)))
                {
                    PostWalk(session, new { kind = "photo", ok = false, text = session.Capturing ? "正在处理上一次明信片，请稍候" : "明信片参数无效或画面尚未就绪" });
                    return;
                }
                CaptureWalk(session, true, a, b, flags); return;
            }
            if (parts.Length == 2 && parts[0] == "keepsake" && WalkCatalogue.IsKeepsake(parts[1]))
            {
                if (settings.WalkKeepsakes == null) settings.WalkKeepsakes = new System.Collections.Generic.List<string>();
                if (!settings.WalkKeepsakes.Contains(parts[1]))
                {
                    settings.WalkKeepsakes.Add(parts[1]);
                    Save();
                }
                return;
            }
            if (parts.Length == 2 && parts[0] == "place" && WalkCatalogue.IsPlace(parts[1]))
            {
                if (settings.WalkPlaces == null) settings.WalkPlaces = new System.Collections.Generic.List<string>();
                if (!settings.WalkPlaces.Contains(parts[1]))
                {
                    settings.WalkPlaces.Add(parts[1]);
                    Save();
                }
                return;
            }
            if (parts.Length == 2 && parts[0] == "trail" && WalkNumber(parts[1], 6, out a))
            {
                settings.WingTrailStyle = a;
                Save(); return;
            }
            if (parts.Length >= 2 && parts[0] == "wp" && parts[1] == "set")
            {
                string reqId;
                if (!ExtractRequestId(ref parts, out reqId)) return;
                int badSlot = 0;
                if (parts.Length > 2) Int32.TryParse(parts[2], NumberStyles.None, CultureInfo.InvariantCulture, out badSlot);
                string rawWp = null;
                if (parts.Length == 6) rawWp = parts[2] + "," + parts[3] + "," + parts[4] + "," + parts[5];
                else if (parts.Length == 7)
                    rawWp = String.IsNullOrEmpty(parts[6])
                        ? parts[2] + "," + parts[3] + "," + parts[4] + "," + parts[5]
                        : parts[2] + "," + parts[3] + "," + parts[4] + "," + parts[5] + "," + parts[6];
                PostWalk(session, WalkCatalogue.ApplyWaypointSet(settings, rawWp, badSlot, reqId, session.Revision,
                    () => Save(store.Save), () => store.LastError));
                return;
            }
            if (parts.Length >= 2 && parts[0] == "wp" && parts[1] == "del")
            {
                string reqId;
                if (!ExtractRequestId(ref parts, out reqId)) return;
                if (parts.Length != 3 || !WalkNumber(parts[2], 2, out a)) return;
                PostWalk(session, WalkCatalogue.ApplyWaypointDelete(settings, a, reqId, session.Revision,
                    () => Save(store.Save), () => store.LastError));
                return;
            }
            if (parts.Length >= 2 && parts[0] == "fav" && parts[1] == "set")
            {
                string reqId;
                if (!ExtractRequestId(ref parts, out reqId)) return;
                string rawFav = null;
                if (parts.Length >= 4 && parts[2] == "v2")
                    rawFav = String.Join("|", parts, 2, parts.Length - 2);
                else if (parts.Length == 8)
                    rawFav = String.Join(",", parts, 2, 6);
                PostWalk(session, WalkCatalogue.ApplyFavoriteSet(settings, rawFav, reqId, session.Revision,
                    () => Save(store.Save), () => store.LastError));
                return;
            }
            if (parts.Length >= 2 && parts[0] == "fav" && parts[1] == "del")
            {
                string reqId;
                if (!ExtractRequestId(ref parts, out reqId)) return;
                if (parts.Length != 2) return;
                PostWalk(session, WalkCatalogue.ApplyFavoriteDelete(settings, reqId, session.Revision,
                    () => Save(store.Save), () => store.LastError));
                return;
            }
            if (parts.Length == 2 && parts[0] == "skip" && WalkNumber(parts[1], 20, out a) && a > settings.BestStoneSkips)
            {
                settings.BestStoneSkips = a;
                Save(); return;
            }
            if (parts.Length == 5 && parts[0] == "scene" && WalkNumber(parts[1],4,out a) &&
                WalkNumber(parts[2],4,out b) && WalkNumber(parts[3],1,out c) && WalkNumber(parts[4],3,out d))
            {
                settings.GroveSeason = session.Season = a; settings.GroveLight = session.Light = b;
                settings.ReduceMotion = session.Soft = c != 0; settings.WalkQuality = d;
                UpdateMotion();
                RefreshAppearanceControls();
                if (journal != null) journal.SetScene(a,b);
                Save();
                if (leisureStore != null && homeEnvelope != null && !homeEnvelope.IsFutureSchemaReadOnly)
                {
                    LeisureMutationResult lres;
                    if (leisureStore.SetReducedMotionNative(settings.ReduceMotion, out lres))
                        SendLeisureState(session);
                }
                return;
            }
            if (parts.Length == 6 && parts[0] == "traveler" && WalkNumber(parts[1],3,out a) && WalkNumber(parts[2],3,out b) &&
                WalkNumber(parts[3],3,out c) && WalkNumber(parts[4],1,out d) && (parts[5] == "0" || parts[5] == "1"))
            {
                settings.Hair=a; settings.Skin=b; settings.Outfit=c;
                settings.WalkFirstPerson=d==1; settings.GoldenTrail=parts[5]=="1";
                Save(); return;
            }
            if ((parts.Length == 3 || parts.Length == 10) && parts[0] == "sound" && WalkNumber(parts[1],1,out a) && WalkNumber(parts[2],100,out b))
            {
                if (parts.Length == 10)
                {
                    if (!WalkNumber(parts[3],5,out c)) return;
                    var levels = new int[6];
                    for(int i=0;i<6;i++) if(!WalkNumber(parts[4+i],100,out levels[i])) return;
                    if(settings.SoundMixes==null) settings.SoundMixes=new int[6][];
                    settings.SoundPreset=c; settings.SoundMixes[c]=levels;
                }
                settings.WalkSound = a != 0; settings.WalkVolume = b + 1;
                Save(); return;
            }
            if (!((parts.Length == 3 && (parts[0] == "day" || parts[0] == "tree" || parts[0] == "task")) ||
                  (parts.Length == 2 && parts[0] == "shelf") || (parts.Length == 4 && parts[0] == "read"))) return;
            WalkCatalogue index = session.Catalogue;
            if (parts.Length < 2 || index == null || !WalkNumber(parts[1],Int32.MaxValue,out a)) return;
            if (!index.StructureCurrent(settings) || a != index.Revision) { SendAtlas(session); return; }
            if (parts.Length == 3 && parts[0] == "day" && index.ContainsDay(parts[2]))
            {
                DateTime day = DateTime.ParseExact(parts[2], "yyyy-MM-dd", CultureInfo.InvariantCulture);
                CloseWalk(); C<RadioButton>("CalendarNav").IsChecked = true;
                journal.ShowTreeDay(day); RestoreAfterWalk(); return;
            }
            if (parts.Length == 3 && WalkNumber(parts[2],Int32.MaxValue,out b))
            {
                if (parts[0] == "tree") PostWalk(session, index.Card(b,Notes));
                if (parts[0] == "task")
                {
                    TaskEntry entry = WalkCatalogue.Linked(index.Find(b),Notes);
                    if (entry != null) { CloseWalk(); OpenNote(entry); RestoreAfterWalk(); }
                    else PostWalk(session, new { kind = "message", text = "对应的工作记录已移除。" });
                }
                return;
            }
            if (parts.Length == 2 && parts[0] == "shelf")
                PostWalk(session,index.Shelf(settings,diaryBroken ? null : diary));
            if (parts.Length == 4 && parts[0] == "read")
                PostWalk(session,index.Read(parts[2],parts[3],settings,diaryBroken ? null : diary));
        }

        string CurrentPostcardMotto()
        {
            string raw = mottoPlayback != null ? mottoPlayback.At(MiniCaptionMode.Motto, settings.ReadingStep, null, null) : MottoPreferences.DefaultText;
            if (String.IsNullOrWhiteSpace(raw)) raw = MottoPreferences.DefaultText;
            string line = raw.Replace("\r\n", "  ·  ").Replace("\n", "  ·  ").Trim();
            return line.Length > 48 ? line.Substring(0, 47) + "…" : line;
        }

        int TreesThisWeek()
        {
            DateTime monday = WorkStatistics.WeekStart(DateTime.Today);
            int sum = 0;
            for (int i = 0; i < 7; i++) sum += work.TreesOnDay(monday.AddDays(i));
            return sum;
        }

        byte[] ComposePostcard(byte[] rawPng, int season, int light, int flags)
        {
            bool wantsMotto = (flags & PostcardText.MottoBit) != 0;
            var text = PostcardText.Build(flags, DateTime.Now, season, light, work.TreeCount,
                (flags & PostcardText.WeekBit) != 0 ? TreesThisWeek() : 0, wantsMotto ? CurrentPostcardMotto() : "");
            bool showTrees = text.ShowTrees;
            bool showMotto = text.ShowMotto;
            string mood = PostcardText.Mood(season, light);
            string motto = text.Motto;
            string treesText = text.StampValue;

            using (var input = new System.IO.MemoryStream(rawPng, false))
            using (var photo = new System.Drawing.Bitmap(input))
            {
                int padX = Math.Max(34, photo.Width / 28);
                int padTop = Math.Max(30, photo.Width / 34);
                int footerH = Math.Max(142, photo.Height / 5);
                int width = photo.Width + padX * 2;
                int height = photo.Height + padTop + footerH;

                using (var card = new System.Drawing.Bitmap(width, height, System.Drawing.Imaging.PixelFormat.Format32bppArgb))
                using (var g = System.Drawing.Graphics.FromImage(card))
                {
                    g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
                    g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                    g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;

                    using (var paper = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(250, 247, 239)))
                        g.FillRectangle(paper, 0, 0, width, height);
                    using (var outerPen = new System.Drawing.Pen(System.Drawing.Color.FromArgb(215, 224, 206), 2f))
                        g.DrawRectangle(outerPen, 10, 10, width - 20, height - 20);

                    g.DrawImage(photo, padX, padTop, photo.Width, photo.Height);
                    using (var framePen = new System.Drawing.Pen(System.Drawing.Color.FromArgb(196, 208, 188), 1.5f))
                        g.DrawRectangle(framePen, padX, padTop, photo.Width, photo.Height);

                    int footTop = padTop + photo.Height + 18;
                    int stampW = Math.Max(178, width / 6);
                    int stampH = footerH - 36;
                    int stampX = width - padX - stampW;
                    int leftW = Math.Max(200, stampX - padX - 28);

                    // 左侧：品牌小叶标 + 可选日期天气 + 可选格言
                    using (var leafBrush = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(91, 134, 92)))
                        g.FillEllipse(leafBrush, padX + 2, footTop + 4, 14, 14);
                    using (var tagFont = new System.Drawing.Font("Microsoft YaHei UI", 12f, System.Drawing.FontStyle.Bold))
                    using (var metaFont = new System.Drawing.Font("Microsoft YaHei UI", 11f, System.Drawing.FontStyle.Regular))
                    using (var quoteFont = new System.Drawing.Font("Microsoft YaHei UI", 14.5f, System.Drawing.FontStyle.Regular))
                    using (var inkBrush = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(43, 74, 58)))
                    using (var mutedBrush = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(110, 130, 112)))
                    using (var quoteBrush = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(56, 78, 63)))
                    {
                        g.DrawString(text.Header, tagFont, inkBrush, padX + 24, footTop);
                        g.DrawString(text.Meta, metaFont, mutedBrush, padX + 24, footTop + 26);
                        if (showMotto && !String.IsNullOrEmpty(motto))
                        {
                            var quoteRect = new System.Drawing.RectangleF(padX + 2, footTop + 56, leftW, Math.Max(46, footerH - 72));
                            g.DrawString("「" + motto + "」", quoteFont, quoteBrush, quoteRect);
                        }
                    }

                    // 右侧：复古森林邮戳框（可选累计种树）
                    using (var stampBg = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(241, 245, 234)))
                    using (var stampPen = new System.Drawing.Pen(System.Drawing.Color.FromArgb(182, 198, 171), 1.4f))
                    {
                        stampPen.DashStyle = System.Drawing.Drawing2D.DashStyle.Dash;
                        g.FillRectangle(stampBg, stampX, footTop, stampW, stampH);
                        g.DrawRectangle(stampPen, stampX, footTop, stampW, stampH);
                    }
                    using (var capFont = new System.Drawing.Font("Microsoft YaHei UI", 9.5f, System.Drawing.FontStyle.Regular))
                    using (var numFont = new System.Drawing.Font("Segoe UI", 18f, System.Drawing.FontStyle.Bold))
                    using (var sealFont = new System.Drawing.Font("Microsoft YaHei UI", 8.5f, System.Drawing.FontStyle.Bold))
                    using (var mutedBrush = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(107, 127, 108)))
                    using (var inkBrush = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(46, 84, 62)))
                    using (var sealPen = new System.Drawing.Pen(System.Drawing.Color.FromArgb(176, 114, 88), 1.4f))
                    using (var sealBrush = new System.Drawing.SolidBrush(System.Drawing.Color.FromArgb(176, 114, 88)))
                    {
                        if (showTrees)
                        {
                            g.DrawString(text.StampCaption, capFont, mutedBrush, stampX + 14, footTop + 14);
                            g.DrawString(treesText, numFont, inkBrush, stampX + 12, footTop + 36);
                        }
                        else
                        {
                            g.DrawString("林间留念", capFont, mutedBrush, stampX + 14, footTop + 14);
                            g.DrawString(mood, capFont, inkBrush, stampX + 14, footTop + 42);
                        }
                        int sealD = 36;
                        int sealX = stampX + stampW - sealD - 12;
                        int sealY = footTop + stampH - sealD - 10;
                        g.DrawEllipse(sealPen, sealX, sealY, sealD, sealD);
                        var sf = new System.Drawing.StringFormat { Alignment = System.Drawing.StringAlignment.Center, LineAlignment = System.Drawing.StringAlignment.Center };
                        g.DrawString("森时", sealFont, sealBrush, new System.Drawing.RectangleF(sealX, sealY, sealD, sealD), sf);
                    }

                    using (var output = new System.IO.MemoryStream())
                    {
                        card.Save(output, System.Drawing.Imaging.ImageFormat.Png);
                        return output.ToArray();
                    }
                }
            }
        }

        async void CaptureWalk(WalkSession session, bool postcard, int season, int light, int flags = 1)
        {
            if (session.Capturing || session.Surface == null) return;
            session.Capturing=true;
            int captureGen = session.Generation;
            string feedback=postcard ? "已取消明信片保存" : "已取消留影";
            try
            {
                Task<byte[]> snapTask = session.Surface.Snapshot();
                Task finished = await Task.WhenAny(snapTask, Task.Delay(8000));
                if (finished != snapTask) throw new TimeoutException();
                byte[] png = await snapTask;
                if(session!=walk||session.Generation!=captureGen||session.Failed||disposed||exiting)return;
                if(png==null || png.Length<16)throw new InvalidOperationException();
                PostWalk(session, new { kind = "photo-captured" });
                byte[] finalBytes = postcard ? ComposePostcard(png, season, light, flags) : png;
                string prefix = postcard ? "森时-林间明信片-" : "森时-林间留影-";
                var destination=chooseExportPath(prefix+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".png");
                if (!String.IsNullOrEmpty(destination) && session==walk && session.Generation==captureGen && !session.Failed && !disposed && !exiting)
                {
                    if (!destination.EndsWith(".png", StringComparison.OrdinalIgnoreCase))throw new ArgumentException();
                    LocalFiles.Atomic(destination,finalBytes);
                    feedback=postcard ? "已保存林间明信片" : "已保存林间留影";
                }
            }
            catch (TimeoutException) { feedback="留影画面抓取超时，请稍后再试。"; }
            catch (Exception) { feedback="暂时无法留影，请选择可写入的图片目录。"; }
            finally
            {
                session.Capturing=false;
                if(session==walk&&session.Generation==captureGen&&!disposed&&!session.Failed)PostWalk(session,new{ kind="photo",text=feedback });
            }
        }

        void HandleHomeHostAction(WalkSession session, HomeBridge home, HomeHostAction act)
        {
            if (session != walk || session.Failed || act == null) return;
            if (act.Kind == HomeHostActionKind.OpenPresetEditor)
            {
                OpenStudyNextWorkDialog(session.View, delegate { NotifyHomeStateChanged(); });
                return;
            }
            if (act.Kind == HomeHostActionKind.OpenJournalEditor)
            {
                if (String.Equals(act.JournalMode, "plan", StringComparison.Ordinal) && !String.IsNullOrEmpty(act.NoteId))
                {
                    TaskEntry target = Notes.Entries.Find(e => e != null && e.Id == act.NoteId && e.Mode != TimerMode.Alarm);
                    if (target != null)
                    {
                        CloseWalk();
                        OpenNote(target);
                        RestoreAfterWalk();
                        return;
                    }
                }
                string dayKey = LocalFiles.IsDay(act.DateKey) ? act.DateKey : LocalFiles.Day(DateTime.Today);
                if (!diaryBroken)
                {
                    OpenDiaryPrompt(dayKey);
                    if (diaryPane != null)
                    {
                        diaryPane.View.Closed += delegate { NotifyHomeStateChanged(); };
                    }
                }
                else
                {
                    PostWalk(session, new { kind = "message", text = "日志数据暂不可用，请先在主窗口检查日志状态。" });
                }
                return;
            }
            if (act.Kind == HomeHostActionKind.OpenMilestoneAddDialog)
            {
                OpenHomeMilestoneDialog(session, home, true, act);
                return;
            }
            if (act.Kind == HomeHostActionKind.OpenMilestoneRenameDialog)
            {
                OpenHomeMilestoneDialog(session, home, false, act);
                return;
            }
            if (act.Kind == HomeHostActionKind.FocusDateOrTree)
            {
                var grove = EnsureGroveBridge(session);
                string pid = String.IsNullOrEmpty(act.ProjectKey) ? null : act.ProjectKey;
                PostWalk(session, grove.BuildFocusMessage(pid, act.DateKey, false));
                return;
            }
        }

        void OpenHomeMilestoneDialog(WalkSession session, HomeBridge home, bool isAdd, HomeHostAction act)
        {
            if (session != walk || session.Failed || act == null) return;
            string initialTitle = "";
            string subtitle = "";
            if (isAdd)
            {
                string pLabel = String.IsNullOrEmpty(act.ProjectKey) ? "未归类" : ProjectDisplayName(act.ProjectKey, false);
                subtitle = "日期：" + act.DateKey + "  ·  归属：" + pLabel;
            }
            else
            {
                var existing = homeMilestoneStore != null ? homeMilestoneStore.Find(act.MilestoneId) : null;
                if (existing == null) return;
                initialTitle = existing.Title ?? "";
                subtitle = "日期：" + existing.DateKey;
            }

            var ownerWin = (session.View != null && session.View.IsVisible) ? session.View : window;
            var pane = new ToolPane(ownerWin, isAdd ? "插入进度木签" : "重命名进度节点", 420, 260);
            EnableDialogEscapeClose(pane);
            pane.Body.Children.Add(ToolPane.Label(subtitle, true));
            var titleBox = pane.Field(pane.Body, "节点标题（最多 " + ProjectMilestone.MaxTitleLength + " 字）", initialTitle, false);
            titleBox.MaxLength = ProjectMilestone.MaxTitleLength;
            pane.Body.Children.Add(ToolPane.Label("仅记录你主动写下的重要节点（如初稿、投稿、提交），绝不替代原始工时。", false));

            Action submit = delegate
            {
                string clean;
                try { clean = ProjectMilestone.ValidateTitle(titleBox.Text); }
                catch (ArgumentException ex) { pane.Status.Text = ex.Message; return; }
                var freshCtx = CaptureStudyContextForWalk(home);
                object ack = isAdd
                    ? home.CommitNativeMilestoneAdd(act.RequestSeq, act.ProjectKey, act.DateKey, clean, freshCtx)
                    : home.CommitNativeMilestoneRename(act.RequestSeq, act.MilestoneId, clean, freshCtx);
                pane.View.Close();
                if (session == walk && session.Ready && !session.Failed)
                    PostWalk(session, ack);
            };

            titleBox.KeyDown += delegate(object sender, System.Windows.Input.KeyEventArgs e)
            {
                if (e.Key == System.Windows.Input.Key.Enter) { submit(); e.Handled = true; }
            };
            pane.Button(pane.Actions, isAdd ? "插入木签" : "保存标题", submit, true);
            pane.Button(pane.Actions, "取消", pane.View.Close, false);
            ShowTool(pane, false);
            if (pane.View.IsVisible) { titleBox.Focus(); titleBox.CaretIndex = titleBox.Text.Length; }
        }

        void HandleCompanionHostAction(WalkSession session, CompanionBridge comp, CompanionHostAction act)
        {
            if (session != walk || session.Failed || act == null) return;
            if (act.Kind == CompanionHostActionKind.OpenNicknameDialog)
            {
                OpenCompanionNicknameDialog(session, comp, act);
                return;
            }
        }

        void HandleReadingHostAction(WalkSession session, ReadingBridge reading, ReadingHostAction act)
        {
            if (session != walk || session.Failed || act == null) return;
            if (act.Kind == ReadingHostActionKind.OpenMottoEditor)
            {
                ShowMottoEditor();
                return;
            }
            if (act.Kind == ReadingHostActionKind.FavoriteChanged)
            {
                UpdateMini();
                SyncMiniAppearanceMenu();
                return;
            }
            if (act.Kind == ReadingHostActionKind.ContinueInMini)
            {
                ContinueReadingCardInMini(act.CardKey);
                return;
            }
        }

        void OpenCompanionNicknameDialog(WalkSession session, CompanionBridge comp, CompanionHostAction act)
        {
            if (session != walk || session.Failed || act == null) return;
            var ownerWin = (session.View != null && session.View.IsVisible) ? session.View : window;
            var pane = new ToolPane(ownerWin, "给林间伙伴起个昵称", 420, 250);
            EnableDialogEscapeClose(pane);
            var nickBox = pane.Field(pane.Body, "伙伴昵称（最多 " + CompanionCatalog.MaxNicknameLength + " 字，留空可清除）", act.CurrentNickname ?? "", false);
            nickBox.MaxLength = CompanionCatalog.MaxNicknameLength;
            pane.Body.Children.Add(ToolPane.Label("仅保存在本机，不会进入云同步、AI 总结或默认迁移包。", false));

            Action submit = delegate
            {
                string clean;
                try { clean = CompanionCatalog.ValidateNickname(nickBox.Text); }
                catch (ArgumentException ex) { pane.Status.Text = ex.Message; return; }
                object ack = comp.CommitNativeNickname(act.RequestSeq, clean);
                pane.View.Close();
                if (session == walk && session.Ready && !session.Failed)
                    PostWalk(session, ack);
            };

            nickBox.KeyDown += delegate(object sender, System.Windows.Input.KeyEventArgs e)
            {
                if (e.Key == System.Windows.Input.Key.Enter) { submit(); e.Handled = true; }
            };
            pane.Button(pane.Actions, "保存昵称", submit, true);
            pane.Button(pane.Actions, "取消", pane.View.Close, false);
            ShowTool(pane, false);
            if (pane.View.IsVisible) { nickBox.Focus(); nickBox.CaretIndex = nickBox.Text.Length; }
        }

        void RestoreAfterWalk()
        {
            if (engine.IsBreak && engine.IsActive) breakOverlayDismissedForSession = true;
            if (engine.IsBreak && engine.State == RunState.Paused) SyncBreakWindows();
            if (desktopShown && PresentTool == null) RestoreWindow();
        }
    }
}
