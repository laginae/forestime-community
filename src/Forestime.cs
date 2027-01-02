// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Media;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Shapes;
using System.Windows.Threading;
using Forms = System.Windows.Forms;

namespace Forestime
{
    public static class Program
    {
        internal static bool RestartRequested;
        internal static string RestartArgs = "";

        [STAThread]
        public static void Main(string[] args)
        {
            string dataPath;
            try
            {
                dataPath = CommunityProfile.Resolve(args, Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData));
                CommunityProfile.Claim(dataPath);
            }
            catch (Exception)
            {
                MessageBox.Show("无法使用此数据目录。请使用独立的社区版目录，检查路径和权限。原数据未载入。",
                    "森时社区版", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }
            string logDirectory = System.IO.Path.Combine(dataPath, "logs");
            RestartRequested = false;
            RestartArgs = "--data-dir \"" + dataPath + "\"";
            StateStore store = new StateStore(dataPath);
            InstanceLease lease;
            try { lease = InstanceLease.TryAcquire(dataPath); }
            catch (Exception ex)
            {
                store.Log(ex);
                bool en = DisplayLanguage.Enabled;
                MessageBox.Show((en ? "Could not open Forestime's data folder.\n" : "无法打开森时的数据目录。\n") + ex.Message, en ? "Forestime" : "森时", MessageBoxButton.OK, MessageBoxImage.Information);
                return;
            }
            if (lease == null) return;
            string instanceKey;
            using (SHA256 sha = SHA256.Create()) instanceKey = BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(dataPath.ToUpperInvariant()))).Replace("-", "").Substring(0, 20);
            bool first;
            using (lease)
            using (Mutex mutex = new Mutex(true, "Local\\ForestimeCommunity-" + instanceKey, out first))
            using (EventWaitHandle wake = new EventWaitHandle(false, EventResetMode.AutoReset, "Local\\ForestimeCommunity-Wake-" + instanceKey))
            {
                if (!first) { wake.Set(); return; }
                try
                {
                    Application app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
                    app.DispatcherUnhandledException += delegate(object sender, DispatcherUnhandledExceptionEventArgs e)
                    {
                        store.Log(e.Exception);
                        bool en = DisplayLanguage.Enabled;
                        MessageBox.Show(en ? "An unexpected error occurred and the action could not finish. Please reopen Forestime; your timer state has been preserved as far as possible." : "遇到一个问题，当前操作未能完成。请重新打开森时；计时设置已尽量保留。", en ? "Forestime" : "森时", MessageBoxButton.OK, MessageBoxImage.Information);
                        e.Handled = true;
                    };
                    SavedState initial=StartupRecovery.Open(store);
                    if (initial==null) return;
                    DesktopController controller = new DesktopController(app, store, lease, logDirectory, null, initial);
                    RegisteredWaitHandle registration = ThreadPool.RegisterWaitForSingleObject(wake, delegate
                    {
                        app.Dispatcher.BeginInvoke(new Action(controller.RestoreWindow));
                    }, null, -1, false);
                    try { controller.Show(); app.Run(); }
                    finally { registration.Unregister(null); controller.Dispose(); }
                }
                catch (Exception ex)
                {
                    store.Log(ex);
                    bool en = DisplayLanguage.Enabled;
                    MessageBox.Show((en ? "Forestime could not start.\n" : "森时未能启动。\n") + ex.Message, en ? "Forestime" : "森时", MessageBoxButton.OK, MessageBoxImage.Error);
                }
                finally { mutex.ReleaseMutex(); }
            }
            if (RestartRequested)
            {
                try
                {
                    string exe = Assembly.GetExecutingAssembly().Location;
                    if (!String.IsNullOrEmpty(exe) && File.Exists(exe))
                        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo {
                            FileName = exe, Arguments = RestartArgs, UseShellExecute = false
                        });
                }
                catch { }
            }
        }
    }

    public sealed partial class DesktopController : IDisposable
    {
        readonly Application app;
        readonly StateStore store;
        readonly InstanceLease lease;
        readonly TimerEngine engine;
        readonly WorkStatistics work;
        readonly ReviewLog reviewLog;
        readonly Func<string, string> chooseExportPath;
        JournalPages journal;
        bool journalVisible;
        readonly SavedState settings;
        readonly Window window;
        readonly DispatcherTimer ticker;
        readonly DispatcherTimer reminderRepeater;
        readonly Forms.NotifyIcon tray;
        SoundPlayer chime;
        static readonly string[] ChimeNames = { "柔和木铃", "晚风轻琴", "经典三音" };
        static readonly string[] ChimeFiles = { "woodbell.wav", "feltkeys.wav", "chime.wav" };
        Window reminder;
        Window mini;
        Forms.ToolStripMenuItem miniMenuItem;
        Forms.ContextMenuStrip miniAppearanceMenu;
        Forms.ToolStripMenuItem breakMenuItem;
        Forms.ToolStripMenuItem miniAppearanceVisible;
        Forms.ToolStripMenuItem miniAppearanceNatural;
        Forms.ToolStripMenuItem miniAppearanceTextFollow;
        Forms.ToolStripMenuItem[] miniAppearanceSizes;
        Forms.ToolStripMenuItem[] miniAppearanceOpacities;
        Forms.ToolStripMenuItem[] miniCaptionItems;
        Forms.ToolStripMenuItem miniFavoriteMenuItem;
        Forms.ToolStripMenuItem miniAcademyMenuItem;
        MottoPlayback mottoPlayback;
        long readingOrigin;
        string readingLibrary;
        string miniContinuedCardKey;
        long miniContinuedStep = -1;
        MottoEditor mottoEditor;
        readonly System.Diagnostics.Stopwatch captionClock = System.Diagnostics.Stopwatch.StartNew();
        string miniTipContent;
        readonly SaveCoordinator saves;
        DateTime lastActivationCheck = DateTime.MinValue;
        bool initializing = true;
        bool exiting;
        bool dirty { get { return saves.Dirty; } set { saves.Dirty=value; } }
        int chimeCount;
        bool disposed;
        string lastTrayText = "";
        bool miniDragging;
        bool miniDragMoved;
        Point miniDragStartScreen;
        Point miniDragStartWindow;
        Point miniDragStartPoint;
        Matrix miniDragFromDevice = Matrix.Identity;
        RunState miniPaintedState = (RunState)(-1);
        bool miniPaintedNatural;
        bool miniPaintedTextFollow;
        double miniPaintedOpacity = -1;
        RectangleGeometry miniRestingClip;
        MottoPlayback measuredMiniPlaylist;
        string measuredMiniTask;
        double miniPlaylistWidth, miniPlaylistDpi;
        double miniDesignHeight = MiniDesignHeight;
        const double MiniDesignWidth = 234;
        const double MiniReadingWidth = 286;
        const double MiniDesignHeight = 50;
        static readonly string[] MiniSizeNames = { "微型", "极小", "小", "标准", "大" };
        static readonly double[] MiniSizeScales = { 0.6, 0.7, 0.85, 1, 1.2 };
        static readonly int[] MiniOpacityPercents = { 20, 30, 40, 50, 60, 70, 80, 90, 100 };

        T C<T>(string name) where T : FrameworkElement { return (T)window.FindName(name); }
        T M<T>(string name) where T : FrameworkElement { return (T)mini.FindName(name); }
        static Brush Color(string hex) { return UiTheme.Paint(hex); }
        static Brush MiniInk(string hex) { return (Brush)new BrushConverter().ConvertFromString(hex); }
        static Brush Tint(string hex, double opacity)
        {
            System.Windows.Media.Color color = (System.Windows.Media.Color)System.Windows.Media.ColorConverter.ConvertFromString(hex);
            color.A = (byte)Math.Round(Math.Max(0, Math.Min(1, opacity)) * 255);
            SolidColorBrush brush = new SolidColorBrush(color);
            brush.Freeze();
            return brush;
        }

        [DllImport("user32.dll")]
        static extern int GetWindowLong(IntPtr hWnd, int nIndex);
        [DllImport("user32.dll")]
        static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

        public DesktopController(Application app, StateStore store, InstanceLease lease)
            : this(app, store, lease, System.IO.Path.Combine(store.DirectoryPath, "logs")) { }

        public DesktopController(Application app, StateStore store, InstanceLease lease, string logDirectory,
            Func<string, string> chooseExportPath = null)
            : this(app, store, lease, logDirectory, chooseExportPath, null) { }

        internal DesktopController(Application app, StateStore store, InstanceLease lease, string logDirectory,
            Func<string, string> chooseExportPath, SavedState initial)
        {
            this.app = app;
            this.store = store;
            this.lease = lease;
            textAccess = new TextAccess(store.DirectoryPath);
            settings = initial ?? store.Load();
            if (store.WriteBlocked) throw new InvalidDataException(store.LastError);
            InitializeLanguage();
            coachHost.ReadTrainingConsent(store.DirectoryPath);
            coachHost.LoadLocalPreferences(store.DirectoryPath);
            WireActivities();
            coachHost.SpeechAvailable = Speech.Choices.Coach;
            UiTheme.Apply(app, EffectiveThemeIndex()); UpdateMotion();
            InitializePersonalTools();
            bool upgradedMottos = settings.PrepareMottos(!CloudConflicts().Contains("pref/mottos"));
            mottoPlayback = new MottoPlayback(settings.Mottos);
            readingLibrary = LocalFiles.Json(settings.Mottos);
            SetReadingStep(settings.ReadingStep);
            string loadError = store.LastError;
            work = new WorkStatistics(settings.Work, TimeZoneInfo.Local);
            if(coachHost.TrainingEnabled)exerciseRecoveryBlocked=!ExerciseBackup.Recover(store.DirectoryPath,work.ReviewId);
            InitializeV129DataHost();
            InitializeV130HomeHost();
            string homeLoadError = homeStore.LastError;
            reviewLog = new ReviewLog(store.DirectoryPath, logDirectory, work.ReviewId);
            saves=new SaveCoordinator(store,reviewLog,work,settings,CaptureState) { Dirty=upgradedMottos };
            if (work.RecoverLegacyTasks(settings.Notebook, null, CloudConflicts())) { dirty = true; reviewLog.CategoriesChanged(); }
            this.chooseExportPath = chooseExportPath ?? ChooseExportPath;
            engine = new TimerEngine(work, settings.Notebook);
            engine.Restore(settings.Timer);
            engine.RecordWorkThrough(DateTime.UtcNow);
            InitPlanDrafts();
            window = DesktopViews.Load<Window>("MainWindow");
            shell = new AdaptiveShell(window,LanguageEnglish);
            app.MainWindow = window;
            window.SourceInitialized += delegate { UiTheme.PolishWindow(window); };
            try
            {
                using (Stream icon = Assembly.GetExecutingAssembly().GetManifestResourceStream("Forestime.icon.ico"))
                {
                    var frame = System.Windows.Media.Imaging.BitmapFrame.Create(icon, System.Windows.Media.Imaging.BitmapCreateOptions.None, System.Windows.Media.Imaging.BitmapCacheOption.OnLoad);
                    window.Icon = frame;
                }
            }
            catch { }

            LoadChime();

            BuildMiniAppearanceMenu();
            tray = new Forms.NotifyIcon { Text = "森时 · 计时与提醒", Visible = false };
            try { tray.Icon = System.Drawing.Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location); }
            catch { tray.Icon = System.Drawing.SystemIcons.Information; }
            SetupDesktopMenu();
            InitAtmosphere();
            InitPaperPlaneNotice();
            tray.DoubleClick += delegate { Dispatch(RestoreWindow); };
            tray.BalloonTipClicked += delegate { Dispatch(delegate { RestoreWindow(); if (reminder != null) reminder.Activate(); }); };

            BuildTicks();
            SetDurationBoxes(settings.DraftDurationMs);
            C<TextBox>("TaskBox").Text = settings.DraftTask;
            C<TextBox>("AlarmHoursBox").Text = settings.AlarmHour.ToString("00");
            C<TextBox>("AlarmMinutesBox").Text = settings.AlarmMinute.ToString("00");
            C<CheckBox>("SoundToggle").IsChecked = settings.SoundEnabled;
            var chimePicker = C<ComboBox>("ChimePicker");
            chimePicker.ItemsSource = ChimeNames;
            chimePicker.SelectedIndex = settings.ChimeStyle;
            chimePicker.SelectionChanged += delegate
            {
                if (initializing || chimePicker.SelectedIndex < 0) return;
                settings.ChimeStyle = chimePicker.SelectedIndex;
                LoadChime(); SavePreference();
            };
            C<CheckBox>("GentleAlerts").IsChecked = settings.GentleAlerts;
            C<CheckBox>("GentleAlerts").Click += delegate { settings.GentleAlerts = C<CheckBox>("GentleAlerts").IsChecked == true; SavePreference(); };
            C<CheckBox>("AutoBreakToggle").IsChecked = settings.AutoBreak;
            ComboBox category = C<ComboBox>("CategoryPicker");
            List<string> categoryChoices = new List<string>(WorkStatistics.CategoryNames);
            categoryChoices.Add("不计工时");
            category.ItemsSource = categoryChoices;
            category.SelectedIndex = work.Category == WorkStatistics.Untracked ? WorkStatistics.CategoryNames.Length : work.Category;
            category.SelectionChanged += delegate
            {
                if (bindingWorkDraft || category.SelectedIndex < 0) return;
                CancelInheritConfirmation();
                int kind = category.SelectedIndex == WorkStatistics.CategoryNames.Length ? WorkStatistics.Untracked : category.SelectedIndex;
                if (engine.IsBreak || UpcomingWork != null)
                {
                    PrepareWork().Category = kind;
                    C<Button>("ClearNextWork").Visibility = Visibility.Visible;
                    Save(); return;
                }
                if (kind == work.Category) return;
                bool wasUntracked=work.Category==WorkStatistics.Untracked;
                engine.RecordWorkThrough(DateTime.UtcNow);
                work.SelectCategory(kind);
                if(wasUntracked)WorkWasStarted(DateTime.UtcNow);
                Save();
            };
            C<RadioButton>("TimerNav").Checked += delegate { OpenPage(false, false); };
            C<RadioButton>("ForestNav").Checked += delegate { OpenPage(true, false); };
            C<RadioButton>("CalendarNav").Checked += delegate { OpenPage(true, true); };
            WireTaskNotes();
            WirePlanner();
            WireAppearance();
            WireNextWork();
            WireDiaryLibrary();
            C<Button>("OpenReminderList").Click += delegate { OpenReminders(); };
            C<Button>("OpenCloud").Click += delegate { OpenCloud(); };
            window.Topmost = settings.AlwaysOnTop;

            C<Button>("StartButton").Click += delegate { PrimaryAction(); };
            C<Button>("ResetButton").Click += delegate { Reset(); };
            C<Button>("AddButton").Click += delegate { ExtraAction(); };
            C<Button>("BreakButton").Click += delegate { BreakAction(); };
            C<Button>("ShowBreakOverlayButton").Click += delegate { ShowBreakOverlay(true); };
            C<Button>("BreakWalk").Click += delegate { OpenWalk(false); };
            C<Button>("BreakOptionsButton").Click += delegate { OpenBreakOptions(); };
            C<Button>("FinishCountdown").Click += delegate {
                EndCurrentFocus();
            };
            C<Button>("RequestClearReminders").Click += delegate
            {
                if (journalVisible || engine.Mode == TimerMode.Stopwatch || settings.History.Count == 0) return;
                C<TextBlock>("ClearRemindersQuestion").Text = "清空全部 " + settings.History.Count + " 条？";
                SetReminderPrompt(true);
                if (window.IsVisible) C<Button>("CancelClearReminders").Focus();
            };
            C<Button>("CancelClearReminders").Click += delegate { CancelReminderClear(); };
            C<Button>("ConfirmClearReminders").Click += delegate
            {
                if (C<StackPanel>("ClearRemindersPrompt").Visibility != Visibility.Visible) return;
                bool saved = Save(store.ClearRecentReminders);
                RenderHistory();
                Feedback(saved ? "已清空最近提醒。" : "最近提醒未清空，保存失败，请重试。", !saved);
            };
            C<Button>("MiniButton").Click += delegate { ToggleMiniWidget(); };
            C<Button>("MiniAppearanceButton").Click += delegate { ShowMiniAppearanceMenu(); };
            C<Button>("PinButton").Click += delegate { window.Topmost = !window.Topmost; settings.AlwaysOnTop = window.Topmost; SavePreference(); UpdateView(); };
            C<Button>("MinButton").Click += delegate { window.WindowState = WindowState.Minimized; };
            C<Button>("TrayButton").Click += delegate { HideToTray(); };
            C<Button>("CloseButton").Click += delegate { window.Close(); };
            C<Button>("SoundPreview").Click += delegate { PlayChime(); Feedback("正在试听 · "+ChimeNames[settings.ChimeStyle], false); };
            C<CheckBox>("SoundToggle").Click += delegate { settings.SoundEnabled = C<CheckBox>("SoundToggle").IsChecked == true; SavePreference(); };
            C<CheckBox>("AutoBreakToggle").Click += delegate
            {
                settings.AutoBreak = C<CheckBox>("AutoBreakToggle").IsChecked == true;
                UpdateBreakSettingsSummary();
                Save();
                int longInterval = settings.EffectiveLongBreakInterval;
                string longPart = longInterval > 0 ? "（每 " + longInterval + " 轮长休 " + settings.EffectiveLongBreakMinutes + " 分钟）" : "";
                Feedback(!settings.AutoBreak ? "已关闭结束后休息。" :
                    settings.DisableAutoStartBreak ? "倒计时结束后，可选短休息或长休息，也可延时再休。" :
                    "倒计时结束后，先缓冲 " + AutoBreakBufferSeconds + " 秒再自动开始 " + settings.EffectiveAutoBreakMinutes + " 分钟休息" + longPart + "。", false);
            };
            WirePreset("Preset5", 5); WirePreset("Preset15", 15); WirePreset("Preset25", 25); WirePreset("Preset45", 45);
            C<RadioButton>("CountdownTab").Checked += delegate { SwitchMode(TimerMode.Countdown); };
            C<RadioButton>("AlarmTab").Checked += delegate { SwitchMode(TimerMode.Alarm); };
            C<RadioButton>("StopwatchTab").Checked += delegate { SwitchMode(TimerMode.Stopwatch); };
            foreach (string field in new[] { "HoursBox", "MinutesBox", "SecondsBox", "AlarmHoursBox", "AlarmMinutesBox" })
            {
                TextBox box = C<TextBox>(field);
                box.PreviewTextInput += delegate(object sender, TextCompositionEventArgs e) { e.Handled = !e.Text.All(delegate(char c) { return c >= '0' && c <= '9'; }); };
                DataObject.AddPastingHandler(box, delegate(object sender, DataObjectPastingEventArgs e)
                {
                    string value = e.SourceDataObject.GetData(DataFormats.UnicodeText) as string;
                    if (value == null || !value.All(delegate(char c) { return c >= '0' && c <= '9'; })) e.CancelCommand();
                });
                box.GotKeyboardFocus += delegate(object sender, KeyboardFocusChangedEventArgs e)
                {
                    TextBox focused = (TextBox)sender;
                    focused.Dispatcher.BeginInvoke(new Action(focused.SelectAll));
                };
                box.PreviewMouseLeftButtonDown += delegate(object sender, MouseButtonEventArgs e)
                {
                    TextBox clicked = (TextBox)sender;
                    if (!clicked.IsKeyboardFocusWithin) { e.Handled = true; clicked.Focus(); }
                };
                box.LostKeyboardFocus += delegate(object sender, KeyboardFocusChangedEventArgs e)
                {
                    TextBox left = (TextBox)sender;
                    int value;
                    if (Int32.TryParse(left.Text, out value)) left.Text = value.ToString("00");
                };
                box.TextChanged += delegate { DraftChanged(); };
            }
            C<TextBox>("TaskBox").TextChanged += delegate { ReminderTextChanged(); };
            C<Button>("DefaultReminderButton").Click += delegate {
                C<TextBox>("TaskBox").Text = SavedState.DefaultReminder;
                if(LanguageEnglish){editingCurrentReminder=null;UpdateView();}
            };
            window.PreviewKeyDown += OnKey;
            window.Closing += delegate(object sender, System.ComponentModel.CancelEventArgs e)
            {
                if (!exiting)
                {
                    long next = settings.Reminders.NextOnDevice(deviceId, DateTime.UtcNow, TimeZoneInfo.Local);
                    if (engine.State == RunState.Running || next > 0)
                    {
                        e.Cancel = true;
                        HideToTray(next); Save(); return;
                    }
                }
                if (!exiting)
                {
                    Exit();
                    if(!exiting)e.Cancel=true;
                }
            };

            reminderRepeater = new DispatcherTimer { Interval = TimeSpan.FromSeconds(4) };
            reminderRepeater.Tick += delegate
            {
                if (reminder == null || chimeCount >= 3) { reminderRepeater.Stop(); return; }
                if (settings.SoundEnabled) PlayChime();
                chimeCount++;
            };
            ticker = new DispatcherTimer(DispatcherPriority.Background) { Interval = TimeSpan.FromMilliseconds(100) };
            ticker.Tick += delegate
            {
                CollectAutoSave();
                DateTime tickNow = DateTime.UtcNow;
                AtmosphereTick(tickNow);
                TickTraining();
                EnsureCoachFinish(tickNow);
                if (engine.Tick(tickNow)) Complete();
                TickAutoBreak(tickNow);
                TickBreakPauseReminder(tickNow);
                if (tickNow < lastActivationCheck || (tickNow - lastActivationCheck).TotalSeconds >= 1)
                {
                    lastActivationCheck = DateTime.UtcNow;
                    if (desktopShown && paperPlaneCheckedDay != DateTime.Today) RefreshPaperPlaneNotice();
                    var active = Notes.Active;
                    if (PlannerVisible) TickPlans(active);
                    if (NotesVisible && !showingIdeas && editedNote != null && active != null && active.RoundKey == editedNote.RoundKey &&
                        lastGroupMinute != active.WorkTicks / TimeSpan.TicksPerMinute)
                    {
                        lastGroupMinute = active.WorkTicks / TimeSpan.TicksPerMinute;
                        UpdateGroupProgress();
                    }
                    if (this.lease.ConsumeActivation()) RestoreWindow();
                    CheckDigestSchedule(lastActivationCheck);
                    ExtraReminderTick(lastActivationCheck);
                    DiaryTick(lastActivationCheck);
                    CloudTick(lastActivationCheck);
                    WalkTick(lastActivationCheck);
                }
                if (eyes.Live) TickEyes(tickNow, false);
                UpdateClock();
                if (mottoEditor != null && mottoEditor.View.IsVisible) mottoEditor.RefreshPreview();
                if (NotesVisible && !showingIdeas && lastReviewDay != DateTime.Today) { UpdateWeekReview(); RefreshNoteList(); }
                if (journalVisible && window.IsVisible && window.WindowState != WindowState.Minimized) journal.Refresh(DateTime.Today);
                // 倒计时截止时间已在开始时保存。工作累计定期落盘，长时间空闲不重复重写整片森林。
                if (work.TreeCount > saves.TreeCount && work.TreeCount > 0)
                {
                    int newestIndex = work.TreeCount - 1;
                    PlantedTree newestTree = work.TreeAt(newestIndex);
                    int rareKind = WalkCatalogue.RareKind(newestTree, newestIndex, work);
                    if (rareKind > 0)
                        Feedback("✦ 种下奇遇之树「" + WalkCatalogue.RareTitle(rareKind, newestTree.Species) + "」，可到林间漫步查看专属树牌", false);
                }
                if (saves.Due(tickNow)) AutoSave(tickNow);
            };
            initializing = false;
            if (!settings.PendingReminder && (engine.IsBreak || (!engine.IsActive && !engine.HasInterruptedWork))) AutoPrepareInheritedWork();
            UpdateView();
            RenderHistory();
            if (settings.StartOnPlans && !engine.IsActive && !settings.PendingReminder && !engine.HasInterruptedWork)
                C<RadioButton>("PlannerNav").IsChecked = true;
            if (LanguageEnglish) RefreshLanguage();
            ticker.Start();
            if (String.IsNullOrEmpty(loadError)) Save();
            else Feedback(loadError, true);
            if (String.IsNullOrEmpty(loadError) && !String.IsNullOrEmpty(homeLoadError))
                Feedback(homeLoadError, true);
        }

        void Dispatch(Action action)
        {
            if (!disposed) window.Dispatcher.BeginInvoke(action);
        }

        void OpenPage(bool showJournal, bool calendar)
        {
            LeaveDiaryLibrary();
            if (NotesVisible && noteTextDirty) Save();
            C<Grid>("NotesPage").Visibility = Visibility.Collapsed;
            engine.RecordWorkThrough(DateTime.UtcNow);
            SetReminderPrompt(false);
            if (journal != null) journal.CancelResetPrompt();
            if (showJournal)
            {
                if (journal == null)
                {
                    journal = new JournalPages(work, delegate(int category, int species)
                    {
                        engine.RecordWorkThrough(DateTime.UtcNow);
                        work.SetSpecies(category, species);
                        Save();
                    });
                    journal.ExportRequested += ExportReview;
                    journal.WalkRequested += delegate { OpenWalk(false); };
                    journal.ReduceMotion = settings.ReduceMotion;
                    journal.SetGroveStyle(settings.IsometricGrove);
                    journal.GroveStyleChanged += delegate(bool raised) { settings.IsometricGrove = raised; SavePreference(); };
                    journal.FindTask = id => Notes.Entries.FirstOrDefault(e => e.Id == id);
                    journal.TaskRequested += OpenNote;
                    journal.AllTasks = () => Notes.Entries;
                    journal.PlanDayRequested = GoPlanDay;
                    journal.PlansOnDay = PlansForCalendar;
                    BindCalendarWorkspace(journal);
                    journal.SetScene(settings.GroveSeason, settings.GroveLight);
                    journal.SceneChanged = delegate(int season, int light)
                    {
                        settings.GroveSeason = season; settings.GroveLight = light; SavePreference();
                    };
                    journal.TreeRequested = delegate(DateTime day)
                    {
                        C<RadioButton>("CalendarNav").IsChecked = true;
                        journal.ShowTreeDay(day);
                    };
                    journal.OpenReviewFolderRequested += OpenReviewFolder;
                    journal.ClockEnglish=LanguageEnglish;
                    if(coachHost.TrainingEnabled){
                        journal.EnableActivityLink(L("运动日历","Exercise"),OpenActivityDay);
                        journal.ActivityEntries=d=>Activities.Entries.Where(e=>e.Practiced&&e.Day==d.Date).OrderBy(e=>e.Start).ToList();
                        journal.ActivityOpen=id=>{if(Activities.Find(id)!=null)OpenActivityEntry(id);};
                        journal.EnableActivityVista(L("林间小景","Keepsakes"),delegate{OpenActivityVista(DateTime.Today);});
                        journal.ActivityHours=d=>Activities.MarkActivityHours?Activities.Hours(d):null;
                    }
                    journal.ExportBackupRequested += ExportFullBackupWithProjectOption;
                    journal.ImportBackupRequested += ImportFullBackupWithProjectPreview;
                    journal.DataHealthRequested += OpenDataHealth;
                    journal.OpenUpgradeSnapshotRequested += delegate { OpenDataFolder(store.UpgradeSnapshot, "当前配置没有旧版升级快照。"); };
                    journal.ClearTempRequested += delegate { journal.ReportReview(CleanLocalTemps(), false); };
                    journal.ResetHistoryRequested += ResetHistory;
                    journal.DigestRequested += OpenDayDigest;
                    WireJournalProjects(journal);
                    C<ContentControl>("JournalHost").Content = journal.View;
                }
                journal.Show(calendar, DateTime.Today);
                var location=reviewLog.Status;
                journal.SetLogLocation(location.AutomaticPath,location.UsingFallback,location.Error);
                if(LanguageEnglish)DisplayLanguage.Apply(journal.View);
            }
            journalVisible = showJournal;
            C<Grid>("TimerPage").Visibility = showJournal ? Visibility.Collapsed : Visibility.Visible;
            C<ContentControl>("JournalHost").Visibility = showJournal ? Visibility.Visible : Visibility.Collapsed;
            C<TextBlock>("ShortcutHint").Visibility = showJournal ? Visibility.Collapsed : Visibility.Visible;
        }

        string ChooseExportPath(string suggestedName)
        {
            if(suggestedName.StartsWith("Forestime-week",StringComparison.Ordinal)){
                bool picture=suggestedName.EndsWith(".png",StringComparison.OrdinalIgnoreCase);
                var cardPicker=new Microsoft.Win32.SaveFileDialog{
                    Title=L("保存林地周卡","Save weekly postcard"),Filter=picture?"PNG |*.png":"TXT |*.txt",
                    DefaultExt=picture?".png":".txt",OverwritePrompt=true,AddExtension=true,FileName=suggestedName
                };
                return cardPicker.ShowDialog(window)==true?cardPicker.FileName:null;
            }
            if (suggestedName.StartsWith("Forestime-plans-",StringComparison.Ordinal))
            {
                string ext = System.IO.Path.GetExtension(suggestedName);
                var planPicker = new Microsoft.Win32.SaveFileDialog {
                    Title=L("导出计划","Export plans"), Filter=ext.TrimStart('.').ToUpperInvariant()+" |*"+ext,
                    AddExtension=true, DefaultExt=ext, OverwritePrompt=true, FileName=suggestedName };
                return planPicker.ShowDialog(window)==true ? planPicker.FileName:null;
            }
            if (suggestedName.EndsWith(".png",StringComparison.OrdinalIgnoreCase))
            {
                var photo = new Microsoft.Win32.SaveFileDialog {
                    Title = "保存林间留影", Filter = "PNG 图像 (*.png)|*.png", DefaultExt = ".png", AddExtension = true,
                    OverwritePrompt = true, FileName = suggestedName,
                    InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyPictures) };
                return photo.ShowDialog(walk == null ? window : walk.View) == true ? photo.FileName : null;
            }
            bool tasks = suggestedName.EndsWith(".jsonl", StringComparison.OrdinalIgnoreCase);
            bool markdown = suggestedName.EndsWith(".md", StringComparison.OrdinalIgnoreCase);
            Microsoft.Win32.SaveFileDialog picker = new Microsoft.Win32.SaveFileDialog {
                Title = markdown ? (suggestedName.StartsWith("森时三行日志", StringComparison.Ordinal) ? "导出三行日志" : "导出工作总结") : tasks ? (showingIdeas ? "导出随手记" : "导出工作记录") : "导出森时复盘记录",
                Filter = markdown ? "Markdown 文件 (*.md)|*.md" : tasks ? "JSONL 文件 (*.jsonl)|*.jsonl" : "CSV 文件 (*.csv)|*.csv",
                DefaultExt = markdown ? ".md" : tasks ? ".jsonl" : ".csv",
                AddExtension = true, OverwritePrompt = true, FileName = suggestedName,
                InitialDirectory = Directory.Exists(reviewLog.DirectoryPath) ? reviewLog.DirectoryPath :
                    Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments) };
            return picker.ShowDialog(markdown && digestWindow != null ? digestWindow : window) == true ? picker.FileName : null;
        }

        void ExportReview(DateTime? month)
        {
            journal.CancelResetPrompt();
            try
            {
                string period = month.HasValue ? month.Value.ToString("yyyy-MM", CultureInfo.InvariantCulture) : "全部";
                string path = chooseExportPath("森时复盘-" + period + ".csv");
                if (String.IsNullOrEmpty(path)) { journal.ReportReview("已取消导出。", false); return; }
                DateTime now = DateTime.UtcNow;
                engine.RecordWorkThrough(now);
                int days = reviewLog.Export(path, work, now, month);
                journal.ReportReview(days == 0 ? "所选月份早于首条记录，导出文件仅含表头。" :
                    "已导出 " + days + " 天的记录。" + Environment.NewLine + path, false);
            }
            catch (Exception ex)
            {
                if (!ReviewLog.IsFileError(ex) && !(ex is ArgumentException)) throw;
                journal.ReportReview("导出未完成。 " + ex.Message, true);
            }
        }

        void ExportFullBackup()
        {
            journal.CancelResetPrompt();
            try
            {
                var picker = new Microsoft.Win32.SaveFileDialog {
                    Title = "导出森时完整迁移包",
                    Filter = "森时迁移包 (*.zip)|*.zip",
                    DefaultExt = ".zip",
                    AddExtension = true,
                    OverwritePrompt = true,
                    FileName = "森时-完整迁移包-" + DateTime.Now.ToString("yyyyMMdd-HHmmss", CultureInfo.InvariantCulture) + ".zip",
                    InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments)
                };
                if (picker.ShowDialog(window) != true || String.IsNullOrWhiteSpace(picker.FileName))
                {
                    journal.ReportReview("已取消导出迁移包。", false);
                    return;
                }
                CaptureState(DateTime.UtcNow);
                var preview = DataTransfer.ExportPackage(picker.FileName, settings, diary, diaryBroken, DiaryPath);
                journal.ReportReview("已导出迁移包（" + preview.SummaryText() + "）" + Environment.NewLine + picker.FileName, false);
            }
            catch (Exception ex)
            {
                if (!ReviewLog.IsFileError(ex) && !(ex is ArgumentException) && !(ex is InvalidDataException)) throw;
                journal.ReportReview("导出迁移包未完成：" + ex.Message, true);
            }
        }

        void ImportFullBackup()
        {
            ImportFullBackupWithProjectPreview();
        }

        void ApplyConfirmedImport(BackupPreview preview)
        {
            // 预览是非模态窗口，用户可能在查看期间开工或编辑日志。
            if (engine.IsActive || engine.HasInterruptedWork)
                throw new IOException(CareText("还有未结束的计时，请结束后再导入。","Finish or reset the active or interrupted timer before restoring."));
            if(portableBusy)throw new IOException(CareText("请等待加密迁移完成。","Please wait for the active transfer."));
            if(cloudJob!=null||digestRequest!=null||!String.IsNullOrEmpty(settings.Cloud.PendingDiary))
                throw new IOException(CareText("请在同步、日志提交或报告生成结束后再恢复。","Wait for sync, journal commits and reports to finish."));
            if(preview.PreviewStamp!=null && preview.PreviewStamp!=RestoreStamp())
                throw new IOException(CareText("查看期间本机记录已变化，请重新打开预览。","Local records changed. Reopen this preview."));
            if ((diaryDirty && !WriteDiary()) || !Save(store.Save))
                throw new IOException("当前记录未能保存，已取消导入。请检查文件占用和目录权限。");
            DataTransfer.ApplyPackage(preview, store.DirectoryPath);
            skipSaveOnExit = true;
            Program.RestartRequested = true;
            Exit(false);
        }

        void OpenReviewFolder()
        {
            journal.CancelResetPrompt();
            Save();
            OpenDataFolder(reviewLog.DirectoryPath, "日志目录尚未建立。");
        }

        void OpenDataFolder(string directory, string emptyMessage)
        {
            try
            {
                if (!Directory.Exists(directory)) { journal.ReportReview(emptyMessage, false); return; }
                using (System.Diagnostics.Process opened = System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo {
                    FileName = directory, UseShellExecute = true, Verb = "open" })) { }
            }
            catch (Exception ex)
            {
                if (!ReviewLog.IsFileError(ex) && !(ex is System.ComponentModel.Win32Exception)) throw;
                journal.ReportReview("未能打开目录。 " + ex.Message, true);
            }
        }

        void ResetHistory()
        {
            CollectAutoSave(true);
            var previousBook = settings.EnsureProjectBook();
            if (previousBook.IsFutureSchemaReadOnly)
            {
                if (journal != null) journal.ReportReview("项目存档来自更高版本，未重置历史。", true);
                return;
            }
            CancelCloud();
            var previousCloud=LocalFiles.Parse<SyncOptions>(LocalFiles.Json(settings.Cloud));
            ResetLocalReplica();
            DateTime now = DateTime.UtcNow;
            CaptureState(now);
            string message = "", extensionError;
            LocalExtensionEnvelope resetHome;
            bool cleared = homeStore.ResetWithHistory(homeEnvelope, delegate
            {
                // 项目归属和工时一起提交，避免第二次写入失败时两边不一致。
                var resetBook = previousBook.CloneSnapshot();
                resetBook.ClearHistoryAssignments(journal == null || journal.KeepProjectsOnReset);
                settings.ProjectBook = resetBook;
                bool ok = reviewLog.ResetHistory(store, settings, work, now, out message);
                if (!ok) settings.ProjectBook = previousBook;
                return ok;
            }, out resetHome, out extensionError);
            if (!cleared && !String.IsNullOrEmpty(extensionError)) message = "未重置历史。" + extensionError;
            if (cleared)
            {
                BindHomeStores(resetHome);
                NotifyHomeReset();
                RefreshAllProjectViews(true, "clear");
                ResetPersonalHistory(true); DigestMessage("");
                SavedCounters(now);
                editedNote = null;
                C<TextBlock>("NoteSaveStatus").Text = "";
                UpdateNoteControls();
                RenderHistory();
                if(journal!=null)journal.HistoryWasReset(DateTime.Today);
                SetStorageStatus(true);
            }
            else {settings.Cloud=previousCloud; if(cloudPane!=null)cloudPane.View.Close();}
            if(journal!=null)journal.ReportReview(message, !cleared || !String.IsNullOrEmpty(reviewLog.LastError));
            CloudStatus(message);
        }

        public void Show()
        {
            desktopShown = true;tray.Visible=true;
            AtmosphereTick(DateTime.UtcNow);
            RefreshPaperPlaneNotice();
            window.Show();
            if (settings.MiniWidgetVisible) ShowMiniWidget();
            if (engine.Tick(DateTime.UtcNow)) Complete();
            else
            {
                if (eyes.Live) TickEyes(DateTime.UtcNow, true);
                if (settings.PendingReminder && engine.State == RunState.Completed) ShowReminder(settings.PendingBreakOffer);
            }
            SyncBreakWindows();
            if (PresentTool == null && !settings.WelcomeSeen && work.TreeCount == 0 && Notes.Entries.Count == 0 &&
                settings.History.Count == 0 && !engine.IsActive && !settings.PendingReminder)
            {
                settings.WelcomeSeen = true;
                SavePreference();
                window.Dispatcher.BeginInvoke(DispatcherPriority.ApplicationIdle, new Action(delegate
                {
                    if (!disposed && !exiting && desktopShown && PresentTool == null && welcome == null && !MeetingQuiet)
                        ShowWelcome();
                }));
            }
        }

        public void RestoreWindow()
        {
            if (exiting) return;
            window.Show();
            if (window.WindowState == WindowState.Minimized) window.WindowState = WindowState.Normal;
            window.Activate();
            if (reminder != null) reminder.Activate();
        }

        void BuildMiniAppearanceMenu()
        {
            miniAppearanceMenu = new Forms.ContextMenuStrip();
            miniAppearanceMenu.Opening += delegate { SyncMiniAppearanceMenu(); };

            miniAppearanceVisible = new Forms.ToolStripMenuItem("显示迷你悬浮窗");
            miniAppearanceVisible.Click += delegate { Dispatch(delegate { SetMiniWidgetVisible(!settings.MiniWidgetVisible); }); };
            miniAppearanceMenu.Items.Add(miniAppearanceVisible);
            AddSpiritMenu();
            miniAppearanceMenu.Items.Add(new Forms.ToolStripSeparator());

            var layout = new Forms.ToolStripMenuItem("小窗布局");
            miniLayouts = new Forms.ToolStripMenuItem[LayoutNames.Length];
            for (int i = 0; i < LayoutNames.Length; i++)
            {
                int option = i;
                var item = new Forms.ToolStripMenuItem(LayoutNames[i]);
                item.Click += delegate { Dispatch(delegate { SetMiniLayout(option); }); };
                miniLayouts[i] = item;
                layout.DropDownItems.Add(item);
            }
            miniAppearanceMenu.Items.Add(layout);
            var captionMenu = new Forms.ToolStripMenuItem("显示文字");
            string[] choices = MottoEditor.ModeNames;
            miniCaptionItems = new Forms.ToolStripMenuItem[choices.Length];
            for (int i = 0; i < choices.Length; i++)
            {
                int choice = i;
                var item = new Forms.ToolStripMenuItem(choices[i]);
                item.Click += delegate { Dispatch(delegate { SetMiniCaption(choice); }); };
                miniCaptionItems[i] = item; captionMenu.DropDownItems.Add(item);
            }
            captionMenu.DropDownItems.Add(new Forms.ToolStripSeparator());
            captionMenu.DropDownItems.Add("座右铭与轮播设置…", null, delegate { Dispatch(ShowMottoEditor); });
            captionMenu.DropDownItems.Add(new Forms.ToolStripSeparator());
            miniFavoriteMenuItem = new Forms.ToolStripMenuItem("收藏当前卡片");
            miniFavoriteMenuItem.Click += delegate { Dispatch(ToggleCurrentMiniReadingFavorite); };
            captionMenu.DropDownItems.Add(miniFavoriteMenuItem);
            miniAcademyMenuItem = new Forms.ToolStripMenuItem("在临水书院继续此卡…");
            miniAcademyMenuItem.Click += delegate { Dispatch(ContinueCurrentMiniCardInAcademy); };
            captionMenu.DropDownItems.Add(miniAcademyMenuItem);
            miniAppearanceMenu.Items.Add(captionMenu);

            Forms.ToolStripMenuItem sizeRoot = new Forms.ToolStripMenuItem("大小");
            miniAppearanceSizes = new Forms.ToolStripMenuItem[MiniSizeNames.Length];
            for (int i = 0; i < MiniSizeNames.Length; i++)
            {
                Forms.ToolStripMenuItem item = new Forms.ToolStripMenuItem(MiniSizeNames[i]);
                item.Tag = MiniSizeScales[i];
                item.Click += delegate { Dispatch(delegate { ApplyMiniSize((double)item.Tag); }); };
                miniAppearanceSizes[i] = item;
                sizeRoot.DropDownItems.Add(item);
            }
            miniAppearanceMenu.Items.Add(sizeRoot);

            Forms.ToolStripMenuItem opacityRoot = new Forms.ToolStripMenuItem("背景不透明度");
            miniAppearanceOpacities = new Forms.ToolStripMenuItem[MiniOpacityPercents.Length];
            for (int i = 0; i < MiniOpacityPercents.Length; i++)
            {
                int percent = MiniOpacityPercents[i];
                Forms.ToolStripMenuItem item = new Forms.ToolStripMenuItem(percent + "%");
                item.Click += delegate { Dispatch(delegate { ApplyMiniOpacity(percent / 100.0); }); };
                miniAppearanceOpacities[i] = item;
                opacityRoot.DropDownItems.Add(item);
            }
            miniAppearanceMenu.Items.Add(opacityRoot);

            miniAppearanceTextFollow = new Forms.ToolStripMenuItem("文字随背景变透明");
            miniAppearanceTextFollow.ToolTipText = "开启后，时间与提醒文字也会随背景变淡";
            miniAppearanceTextFollow.Click += delegate { Dispatch(delegate { ApplyMiniTextFollow(!settings.MiniWidgetTextFollow); }); };
            miniAppearanceMenu.Items.Add(miniAppearanceTextFollow);

            miniAppearanceNatural = new Forms.ToolStripMenuItem("自然色");
            miniAppearanceNatural.ToolTipText = "浅米色背景与森林绿文字";
            miniAppearanceNatural.Click += delegate { Dispatch(delegate { ApplyMiniNatural(!settings.MiniWidgetNatural); }); };
            miniAppearanceMenu.Items.Add(miniAppearanceNatural);
            AddMiniProjectMenuItem(miniAppearanceMenu);
            miniAppearanceMenu.Items.Add(new Forms.ToolStripSeparator());
            miniAppearanceMenu.Items.Add("恢复默认外观", null, delegate { Dispatch(ResetMiniAppearance); });
            miniAppearanceMenu.Items.Add(new Forms.ToolStripSeparator());
            miniSound=new Forms.ToolStripMenuItem("播放专注声景",null,delegate{Dispatch(ToggleAmbience);});
            miniAppearanceMenu.Items.Add(miniSound);
            miniAppearanceMenu.Items.Add("声景与音量…",null,delegate{Dispatch(OpenSoundDesk);});
            miniQuiet=new Forms.ToolStripMenuItem("安静 1 小时",null,delegate{Dispatch(ToggleMeetingQuiet);});
            miniAppearanceMenu.Items.Add(miniQuiet);
            miniAppearanceMenu.Items.Add("屏幕调光…", null, delegate { Dispatch(OpenLight); }).Name="MiniLight";
            SyncMiniAppearanceMenu();
        }

        void SyncMiniAppearanceMenu()
        {
            if (miniAppearanceMenu == null) return;
            miniAppearanceVisible.Checked = settings.MiniWidgetVisible;
            SyncSpiritMenu();
            for (int i = 0; i < miniLayouts.Length; i++) miniLayouts[i].Checked = settings.MiniLayout == i;
            for (int i = 0; i < miniCaptionItems.Length; i++)
                miniCaptionItems[i].Checked = settings.MiniCaptionChoice == i;
            for (int i = 0; i < miniAppearanceSizes.Length; i++)
                miniAppearanceSizes[i].Checked = Math.Abs(settings.MiniWidgetScale - MiniSizeScales[i]) < 0.01;
            for (int i = 0; i < miniAppearanceOpacities.Length; i++)
                miniAppearanceOpacities[i].Checked = Math.Abs(settings.MiniWidgetOpacity - MiniOpacityPercents[i] / 100.0) < 0.005;
            miniAppearanceTextFollow.Checked = settings.MiniWidgetTextFollow;
            miniAppearanceNatural.Checked = settings.MiniWidgetNatural;
            SyncMiniProjectMenuItem();
            SyncMiniReadingMenuItems();
            DisplayLanguage.Menus(miniAppearanceMenu.Items);
        }

        void ShowMiniAppearanceMenu()
        {
            SyncMiniAppearanceMenu();
            Button anchor = C<Button>("MiniAppearanceButton");
            Point point = anchor.PointToScreen(new Point(0, anchor.ActualHeight + 4));
            miniAppearanceMenu.Show(new System.Drawing.Point((int)Math.Round(point.X), (int)Math.Round(point.Y)));
        }

        void ShowMiniAppearanceMenuAtCursor()
        {
            SyncMiniAppearanceMenu();
            miniAppearanceMenu.Show(Forms.Cursor.Position);
        }

        void ApplyMiniSize(double scale)
        {
            settings.MiniWidgetScale = scale;
            ApplyMiniAppearance();
            Save();
            SyncMiniAppearanceMenu();
        }

        void ApplyMiniOpacity(double opacity)
        {
            settings.MiniWidgetOpacity = opacity;
            ApplyMiniAppearance();
            Save();
            SyncMiniAppearanceMenu();
        }

        void ApplyMiniNatural(bool natural)
        {
            settings.MiniWidgetNatural = natural;
            ApplyMiniAppearance();
            Save();
            SyncMiniAppearanceMenu();
        }

        void ApplyMiniTextFollow(bool follow)
        {
            settings.MiniWidgetTextFollow = follow;
            ApplyMiniAppearance();
            Save();
            SyncMiniAppearanceMenu();
        }

        void SetMiniCaption(int choice)
        {
            miniContinuedCardKey = null;
            miniContinuedStep = -1;
            long step = PageForMode((MiniCaptionMode)choice);
            settings.MiniCaptionChoice = choice;
            if (settings.MiniLayout == 1 || (settings.MiniLayout == 3 && choice != (int)MiniCaptionMode.Motto && choice != (int)MiniCaptionMode.Alternating))
                settings.MiniLayout = 0;
            measuredMiniPlaylist = null; RefreshAppearanceControls();
            SetReadingStep(step);
            if (mottoEditor != null) mottoEditor.SelectMode((MiniCaptionMode)choice);
            UpdateNoteControls(); UpdateMini(); SyncMiniAppearanceMenu(); Save();
        }

        MottoEditor EnsureMottoEditor()
        {
            if (mottoEditor != null) return mottoEditor;
            mottoEditor = new MottoEditor(window, settings.Mottos, (MiniCaptionMode)settings.MiniCaptionChoice,
                MiniTaskCaption, delegate { return AutomaticMiniCaption(MiniReminderText()); }, SaveMottoSettings);
            mottoEditor.View.Closed += delegate { mottoEditor = null; };
            return mottoEditor;
        }

        void ShowMottoEditor()
        {
            Window dialog = EnsureMottoEditor().View;
            if (!dialog.IsVisible)
            {
                Window anchor = mini != null && mini.IsVisible && !window.IsVisible ? mini : window;
                Rect area = WindowWorkArea(anchor);
                double width = Math.Max(1, area.Width - 20), height = Math.Max(1, area.Height - 20);
                dialog.MinWidth = Math.Min(dialog.MinWidth, width); dialog.MinHeight = Math.Min(dialog.MinHeight, height);
                dialog.Width = Math.Min(dialog.Width, width); dialog.Height = Math.Min(dialog.Height, height);
                if (window.IsVisible && window.WindowState != WindowState.Minimized)
                {
                    dialog.Owner = window;
                    dialog.WindowStartupLocation = WindowStartupLocation.CenterOwner;
                }
                dialog.Show();
            }
            if (dialog.WindowState == WindowState.Minimized) dialog.WindowState = WindowState.Normal;
            dialog.Activate();
        }

        bool SaveMottoSettings(MottoPreferences edited, MiniCaptionMode mode)
        {
            MottoPreferences previous = settings.Mottos;
            int previousMode = settings.MiniCaptionChoice;
            int previousLayout = settings.MiniLayout;
            long previousStep = CurrentReadingStep();
            bool held = settings.ReadingPaused;
            miniContinuedCardKey = null;
            miniContinuedStep = -1;
            settings.Mottos = edited; settings.MiniCaptionChoice = (int)mode;
            if (settings.MiniLayout == 3 && mode != MiniCaptionMode.Motto && mode != MiniCaptionMode.Alternating) settings.MiniLayout = 0;
            readingLibrary = LocalFiles.Json(edited);
            mottoPlayback = new MottoPlayback(edited);
            settings.ReadingPaused = false;
            SetReadingStep(0);
            // 慢盘或林地迁移可能超过一轮。首屏应从实际可见时起计时。
            captionClock.Reset();
            if (!Save(store.Save))
            {
                settings.Mottos = previous; settings.MiniCaptionChoice = previousMode; settings.MiniLayout = previousLayout;
                readingLibrary = LocalFiles.Json(previous);
                mottoPlayback = new MottoPlayback(previous); settings.ReadingPaused = held; SetReadingStep(previousStep);
                return false;
            }
            SyncReadingStoreFromMottos();
            NotifyReadingStateChanged();
            RefreshAppearanceControls(); SyncMiniAppearanceMenu(); UpdateNoteControls();
            SetReadingStep(0);
            UpdateMini();
            return true;
        }

        void ResetMiniAppearance()
        {
            settings.MiniSpirit = false;
            settings.MiniSpiritStyle = null;
            miniContinuedCardKey = null;
            miniContinuedStep = -1;
            settings.MiniWidgetScale = 1; settings.MiniLayout = 0; measuredMiniPlaylist = null; RefreshAppearanceControls();
            settings.MiniWidgetOpacity = 0.8;
            settings.MiniWidgetNatural = false;
            settings.MiniWidgetTextFollow = false;
            settings.MiniCaptionChoice = (int)MiniCaptionMode.Automatic;
            settings.ReadingPaused = false; SetReadingStep(0);
            if (mottoEditor != null) mottoEditor.SelectMode(MiniCaptionMode.Automatic);
            UpdateNoteControls();
            ApplyMiniAppearance();
            Save();
            SyncMiniAppearanceMenu();
        }

        void ApplyMiniAppearance()
        {
            if (mini == null || MiniCardOpen) return;
            if (ApplySpiritSize()) { UpdateMini(); return; }
            M<Grid>("MiniRoot").Height = miniDesignHeight;
            mini.Width = M<Grid>("MiniRoot").Width * settings.MiniWidgetScale;
            mini.Height = miniDesignHeight * settings.MiniWidgetScale;
            KeepMiniOnScreen();
            UpdateMini();
        }

        void KeepMiniOnScreen()
        {
            if (mini == null) return;
            Rect work = SystemParameters.WorkArea;
            Rect screen = new Rect(SystemParameters.VirtualScreenLeft, SystemParameters.VirtualScreenTop, SystemParameters.VirtualScreenWidth, SystemParameters.VirtualScreenHeight);
            Rect bounds = new Rect(mini.Left, mini.Top, mini.Width, mini.Height);
            bool onPrimary = bounds.Right > work.Left && bounds.Left < work.Right && bounds.Bottom > work.Top && bounds.Top < work.Bottom;
            Rect limit = onPrimary ? work : screen;
            mini.Left = Math.Max(limit.Left, Math.Min(limit.Right - mini.Width, mini.Left));
            mini.Top = Math.Max(limit.Top, Math.Min(limit.Bottom - mini.Height, mini.Top));
        }

        void ToggleMiniWidget()
        {
            SetMiniWidgetVisible(!settings.MiniWidgetVisible);
        }

        void SetMiniWidgetVisible(bool visible)
        {
            settings.MiniWidgetVisible = visible;
            if (visible) ShowMiniWidget();
            else if (mini != null)
            {
                readingSurfaceActive = false; SetReadingStep(CurrentReadingStep());
                bool hadMiniBuffer = miniBreakBufferOpen;
                if (hadMiniBuffer) CancelAutoBreakBuffer();
                if (MiniRestEditorOpen) dismissRestEditor();
                CloseMiniIdea(); mini.Hide();
                SetMiniKeyboardTools(false); SetMiniHover(false);
                if (hadMiniBuffer && settings.PendingReminder && engine.State == RunState.Completed && reminder == null)
                    ShowReminder(settings.PendingBreakOffer);
            }
            Save(); UpdateView();
        }

        void ShowMiniWidget()
        {
            readingSurfaceActive = true;
            EnsureMiniWidget();
            ApplyMiniAppearance();
            if (!mini.IsVisible)
            {
                StartReadingClock();
                RenderMini(DateTime.UtcNow);
                PlaceMiniWidget();
                mini.Show();
            }
            UpdateMini();
        }

        void EnsureMiniWidget()
        {
            if (mini != null) return;
            mini = DesktopViews.Load<Window>("MiniWidget");
            mini.Icon = window.Icon;
            WireSpirit();
            readingSurfaceActive = true;
            miniTipContent = null;
            miniPaintedState = (RunState)(-1);
            miniPaintedNatural = false;
            miniPaintedTextFollow = false;
            miniPaintedOpacity = -1;
            miniDesignHeight = MiniDesignHeight;
            mini.SourceInitialized += delegate { HideMiniFromTaskSwitch(); };
            mini.Closed += delegate { mini = null; };
            M<Button>("MiniToggle").Click += delegate { PrimaryAction(); };
            M<Button>("MiniNext").Click += delegate { BreakAction(); };
            M<Button>("MiniEditNext").Click += delegate { OpenRestWorkEditor(mini); };
            M<Button>("MiniClose").Click += delegate { SetMiniWidgetVisible(false); };
            M<Button>("HoldReading").Click += delegate {
                long step = CurrentReadingStep();
                settings.ReadingPaused = !settings.ReadingPaused; SetReadingStep(step);
                RenderMini(DateTime.UtcNow); Save();
            };
            M<Button>("TurnReading").Click += delegate { miniContinuedCardKey = null; miniContinuedStep = -1; TurnReading(1); };
            M<Button>("BackReading").Click += delegate { miniContinuedCardKey = null; miniContinuedStep = -1; TurnReading(-1); };
            var favReadingBtn = M<Button>("MiniFavoriteReading");
            if (favReadingBtn != null) favReadingBtn.Click += delegate { ToggleCurrentMiniReadingFavorite(); };
            var acadReadingBtn = M<Button>("MiniContinueAcademy");
            if (acadReadingBtn != null) acadReadingBtn.Click += delegate { ContinueCurrentMiniCardInAcademy(); };
            var miniControlsPanel = M<StackPanel>("MiniControls");
            if (miniControlsPanel != null) miniControlsPanel.IsVisibleChanged += delegate { UpdateMiniReadingCardPill(); };
            StartReadingClock();
            WireMiniIdeas();
            var face = M<Grid>("MiniRoot");
            face.PreviewKeyDown += delegate(object sender, KeyEventArgs e) { if (e.Key == Key.Tab) SetMiniKeyboardTools(true); };
            face.PreviewMouseDown += delegate { SetMiniKeyboardTools(false); };
            face.IsKeyboardFocusWithinChanged += delegate(object sender, DependencyPropertyChangedEventArgs e)
            {
                if (!(bool)e.NewValue || !hoveringMini) SetMiniKeyboardTools((bool)e.NewValue);
            };
            mini.PreviewKeyDown += delegate(object sender,KeyEventArgs e) {
                if(MiniCardOpen||Keyboard.Modifiers!=ModifierKeys.None)return;
                if(e.Key==Key.F6 || e.Key==Key.Escape){SetMiniKeyboardTools(false);RestoreWindow();e.Handled=true;}
                else if(e.Key==Key.Tab)SetMiniKeyboardTools(true);
            };
            mini.PreviewMouseLeftButtonDown += MiniMouseDown;
            mini.PreviewMouseRightButtonUp += delegate(object sender, MouseButtonEventArgs e) { if (!MiniCardOpen) { e.Handled = true; ShowMiniAppearanceMenuAtCursor(); } };
            mini.MouseMove += MiniMouseMove;
            mini.MouseLeftButtonUp += MiniMouseUp;
            mini.MouseEnter += delegate { SetMiniHover(true); };
            mini.MouseLeave += delegate { SetMiniHover(false); };
            mini.LostMouseCapture += delegate { miniDragging = false; };
        }

        void HideMiniFromTaskSwitch()
        {
            try
            {
                IntPtr handle = new WindowInteropHelper(mini).Handle;
                int style = GetWindowLong(handle, -20);
                SetWindowLong(handle, -20, (style | 0x80) & ~0x40000);
            }
            catch { }
        }

        void PlaceMiniWidget()
        {
            Rect work = SystemParameters.WorkArea;
            double left = work.Right - mini.Width - 24;
            double top = work.Bottom - mini.Height - 24;
            if (settings.MiniWidgetPositioned)
            {
                left = settings.MiniWidgetLeft;
                top = settings.MiniWidgetTop;
                Rect screen = new Rect(SystemParameters.VirtualScreenLeft, SystemParameters.VirtualScreenTop, SystemParameters.VirtualScreenWidth, SystemParameters.VirtualScreenHeight);
                bool reachable = left + mini.Width > screen.Left + 40 && left < screen.Right - 40 &&
                    top + mini.Height > screen.Top + 40 && top < screen.Bottom - 40;
                if (!reachable)
                {
                    left = work.Right - mini.Width - 24;
                    top = work.Bottom - mini.Height - 24;
                }
            }
            mini.Left = left;
            mini.Top = top;
        }

        void MiniMouseDown(object sender, MouseButtonEventArgs e)
        {
            if (!MiniCardOpen && e.ChangedButton == MouseButton.Middle)
            {
                e.Handled = true;
                ShowSpirit(!settings.MiniSpirit, settings.MiniSpiritStyle);
                return;
            }
            if (MiniCardOpen || e.ChangedButton != MouseButton.Left || FindAncestor<Button>(e.OriginalSource as DependencyObject) != null) return;
            miniDragging = true;
            miniDragMoved = false;
            miniDragStartPoint = e.GetPosition(mini);
            miniDragStartScreen = mini.PointToScreen(miniDragStartPoint);
            miniDragStartWindow = new Point(mini.Left, mini.Top);
            PresentationSource source = PresentationSource.FromVisual(mini);
            miniDragFromDevice = source != null && source.CompositionTarget != null ? source.CompositionTarget.TransformFromDevice : Matrix.Identity;
            mini.CaptureMouse();
            e.Handled = true;
        }

        void MiniMouseMove(object sender, MouseEventArgs e)
        {
            if (!miniDragging || e.LeftButton != MouseButtonState.Pressed) return;
            Point current = mini.PointToScreen(e.GetPosition(mini));
            double dx = current.X - miniDragStartScreen.X;
            double dy = current.Y - miniDragStartScreen.Y;
            if (!miniDragMoved && (Math.Abs(dx) > 3 || Math.Abs(dy) > 3)) miniDragMoved = true;
            if (!miniDragMoved) return;
            mini.Left = miniDragStartWindow.X + dx * miniDragFromDevice.M11;
            mini.Top = miniDragStartWindow.Y + dy * miniDragFromDevice.M22;
            e.Handled = true;
        }

        void MiniMouseUp(object sender, MouseButtonEventArgs e)
        {
            if (!miniDragging) return;
            miniDragging = false;
            mini.ReleaseMouseCapture();
            if (miniDragMoved)
            {
                settings.MiniWidgetPositioned = true;
                settings.MiniWidgetLeft = mini.Left;
                settings.MiniWidgetTop = mini.Top;
                Save();
            }
            else if (settings.MiniSpirit) ShowSpirit(false, settings.MiniSpiritStyle);
            else RestoreWindow();
            e.Handled = true;
        }

        static T FindAncestor<T>(DependencyObject node) where T : DependencyObject
        {
            while (node != null && !(node is T))
            {
                if (node is Visual || node is System.Windows.Media.Media3D.Visual3D) node = VisualTreeHelper.GetParent(node);
                else node = LogicalTreeHelper.GetParent(node);
            }
            return node as T;
        }

        void UpdateMini()
        {
            if (mini == null || !mini.IsVisible) return;
            RenderMini(DateTime.UtcNow);
        }

        bool DelayedBreakCanStart { get { return engine.IsBreakDelay && engine.IsActive; } }

        string MiniTaskCaption()
        {
            if (engine.State == RunState.Idle)
            {
                var next = UpcomingWork;
                return TaskEntry.MakeName(next == null ? settings.DraftTaskName : next.Name,
                    Notes.Enabled && !Notes.HidePlan ? (next == null ? Notes.DraftPlan : next.Plan) : null, engine.Mode);
            }
            if (engine.IsBreak)
            {
                string rest = engine.IsLongBreak
                    ? (engine.State == RunState.Completed ? "长休息结束" : engine.State == RunState.Paused ? "长休息已暂停" : "长休息中")
                    : (engine.State == RunState.Completed ? "休息结束" : engine.State == RunState.Paused ? "休息已暂停" : "休息中");
                return String.IsNullOrEmpty(engine.InterruptedTaskName) ? rest : rest + " · " + engine.InterruptedTaskName;
            }
            if (engine.IsBreakDelay)
                return settings.BreakDelayCount > 0 ? "等待休息 · 已延 " + BreakDelayCountTag() : "等待休息";
            if (engine.IsReminderDelay) return "稍后提醒";
            var entry = Notes.Latest;
            if (entry != null && entry.Id == engine.TaskNoteId) return entry.Title;
            return String.IsNullOrEmpty(engine.TaskName) ? TaskEntry.ModeLabel(engine.Mode) + "任务" : engine.TaskName;
        }

        string MiniReminderText()
        {
            string task = engine.IsActive || engine.State == RunState.Completed ? engine.Task : C<TextBox>("TaskBox").Text.Trim();
            return task.Replace('\n', ' ').Replace('\r', ' ');
        }

        string AutomaticMiniCaption(string task)
        {
            bool paused = engine.State == RunState.Paused, completed = engine.State == RunState.Completed;
            if (engine.Mode == TimerMode.Stopwatch) return engine.State == RunState.Running ? "正在记录" : paused ? "已暂停" : "准备好了";
            if (engine.Mode == TimerMode.Alarm)
            {
                if (engine.State == RunState.Running) return String.IsNullOrEmpty(task) ? "定点提醒" : task;
                if (completed) return "提醒时间到了";
                try { return String.IsNullOrEmpty(task) ? LocalDue(ReadAlarm()) + " 提醒" : task; }
                catch (ArgumentException) { return "设置提醒时间"; }
            }
            if (engine.State == RunState.Running) return String.IsNullOrEmpty(task) ? "专注进行中" : task;
            if (paused) return "已暂停";
            if (completed) return "时间到了";
            return String.IsNullOrEmpty(task) ? "一小段时间" : task;
        }

        void RenderMini(DateTime now)
        {
            if (MiniRestEditorOpen || miniBreakBufferOpen) return;
            bool stopwatch = engine.Mode == TimerMode.Stopwatch;
            bool alarm = engine.Mode == TimerMode.Alarm;
            bool paused = engine.State == RunState.Paused;
            bool completed = engine.State == RunState.Completed;
            double ms = stopwatch ? engine.Elapsed(now) : engine.Remaining(now);
            if (alarm && engine.State == RunState.Idle)
            {
                try { ms = Math.Max(0, (ReadAlarm() - now).TotalMilliseconds); }
                catch (ArgumentException) { ms = 0; }
            }

            string value = Clock(ms, stopwatch);
            if (miniIdeaOpen) { M<TextBlock>("IdeaTimer").Text = value; return; }
            if (settings.MiniSpirit)
            {
                RenderSpirit(value, ms, stopwatch);
                return;
            }
            TextBlock display = M<TextBlock>("MiniTime");
            if (display.Text != value) display.Text = value;
            display.FontSize = value.Length > 7 ? 16 : value.Length > 5 ? 18 : 20;

            MiniCaptionMode mode = (MiniCaptionMode)settings.MiniCaptionChoice;
            bool automatic = mode == MiniCaptionMode.Automatic;
            string task = automatic ? MiniReminderText() : null;
            long readingStep = CurrentReadingStep();
            string taskName = MottoPlayback.UsesTaskName(mode) ? MiniTaskCaption() : null;
            string caption = mottoPlayback.At(mode, readingStep, taskName, automatic ? AutomaticMiniCaption(task) : null);
            bool isQuoteSlot = mode == MiniCaptionMode.Motto || (mode == MiniCaptionMode.Alternating && readingStep % 2 == 1);
            if (!String.IsNullOrEmpty(miniContinuedCardKey))
            {
                if (!isQuoteSlot || readingStep != miniContinuedStep)
                {
                    miniContinuedCardKey = null;
                    miniContinuedStep = -1;
                }
                else if (readingStore != null)
                {
                    var continuedCard = readingStore.FindResolvedCard(miniContinuedCardKey, false);
                    if (continuedCard != null)
                        caption = String.IsNullOrEmpty(continuedCard.Line2) ? continuedCard.Line1 : (continuedCard.Line1 + "\n" + continuedCard.Line2);
                    else
                    {
                        miniContinuedCardKey = null;
                        miniContinuedStep = -1;
                    }
                }
            }
            TextBlock captionBlock = M<TextBlock>("MiniCaption");
            bool reading = mottoPlayback.HasPairs && (mode == MiniCaptionMode.Motto || mode == MiniCaptionMode.Alternating);
            bool clockOnly = settings.MiniLayout == 1, single = settings.MiniLayout == 2, study = settings.MiniLayout == 3;
            bool rotating = !clockOnly && mottoPlayback.Changes(mode);
            bool twoLines = !single && reading && caption != null && caption.Contains("\n");
            double lineHeight = study ? 22 : single ? 16 : reading ? 16 : 14;
            captionBlock.Visibility = clockOnly ? Visibility.Collapsed : Visibility.Visible;
            captionBlock.FontSize = study ? 15 : single || reading ? 12 : 11;
            captionBlock.LineHeight = lineHeight;
            captionBlock.MinHeight = single ? lineHeight : study || reading || rotating ? lineHeight * 2 : 0;
            captionBlock.MaxHeight = single ? lineHeight : automatic && !study ? Double.PositiveInfinity : lineHeight * 2;
            captionBlock.TextWrapping = single || twoLines ? TextWrapping.NoWrap : TextWrapping.Wrap;
            captionBlock.TextTrimming = automatic && !single ? TextTrimming.None : TextTrimming.CharacterEllipsis;
            string shown = single && caption != null ? caption.Replace("\r", "").Replace("\n", "  ") : clockOnly ? "" : caption;
            if (captionBlock.Text != shown) captionBlock.Text = shown;
            AdjustMiniSize(reading || rotating, rotating, taskName);
            UpdateMiniHoverActions();
            UpdateMiniReadingCardPill();
            bool isQuote = mode == MiniCaptionMode.Motto || (mode == MiniCaptionMode.Alternating && readingStep % 2 == 1);
            string tipContent = isQuote ? YangmingReadings.WithSource(caption) : automatic ? task : caption;
            if (miniTipContent != tipContent)
            {
                miniTipContent = tipContent;
                const string actionHint = "拖动移动 · 单击打开森时 · 中键收起为桌宠 · 右键换装";
                Border surface = M<Border>("WidgetSurface");
                TextBlock tip = surface.ToolTip as TextBlock;
                if (tip == null) { tip = new TextBlock { MaxWidth = 350, TextWrapping = TextWrapping.Wrap }; surface.ToolTip = tip; }
                tip.Text = String.IsNullOrEmpty(tipContent) ? actionHint : tipContent + "\n" + actionHint;
            }

            Button toggle = M<Button>("MiniToggle");
            if (engine.State == RunState.Running)
            {
                toggle.Content = alarm ? "×" : "Ⅱ";
                toggle.ToolTip = alarm ? "取消提醒" : "暂停";
            }
            else if (paused) { toggle.Content = "▶"; toggle.ToolTip = "继续计时"; }
            else if (completed) { toggle.Content = "↻"; toggle.ToolTip = "再来一次"; }
            else { toggle.Content = "▶"; toggle.ToolTip = alarm ? "设置提醒" : "开始计时"; }
            System.Windows.Automation.AutomationProperties.SetName(toggle, (string)toggle.ToolTip);

            // 工作或等待休息时可开始休息；休息中可回到工作。
            bool onBreak = engine.Mode == TimerMode.Countdown && engine.IsBreak && (engine.IsActive || engine.HasInterruptedWork);
            bool showBreakControl = engine.CanTakeBreak || DelayedBreakCanStart || onBreak;
            Button next = M<Button>("MiniNext");
            next.Visibility = showBreakControl ? Visibility.Visible : Visibility.Collapsed;
            next.Content = onBreak ? "»" : "休";
            int breakMinutes = DelayedBreakCanStart || OpenFocus ? PlannedBreakMinutes() : settings.EffectiveAutoBreakMinutes;
            string breakLabel = DelayedBreakCanStart || OpenFocus ? PlannedBreakLabel() : "休息";
            next.ToolTip = onBreak ? (engine.HasInterruptedWork ? "结束休息，继续原来的工作计时" : "跳过休息，开始下一段专注") :
                OpenFocus ? L("结束本段正计时并进入休息","End extra focus and start the break") : DelayedBreakCanStart ? "结束等待，立即" + breakLabel + " " + breakMinutes + " 分钟" : "立即休息 " + breakMinutes + " 分钟，保留工作进度";
            System.Windows.Automation.AutomationProperties.SetName(next, onBreak ? "迷你窗继续工作" : "迷你窗立即休息");
            if (miniPaintedState != engine.State || miniPaintedNatural != settings.MiniWidgetNatural ||
                miniPaintedTextFollow != settings.MiniWidgetTextFollow || Math.Abs(miniPaintedOpacity - settings.MiniWidgetOpacity) > 0.001)
            {
                miniPaintedState = engine.State;
                miniPaintedNatural = settings.MiniWidgetNatural;
                miniPaintedTextFollow = settings.MiniWidgetTextFollow;
                miniPaintedOpacity = settings.MiniWidgetOpacity;
                ApplyMiniColors();
            }

            double fraction = 0;
            if (engine.State == RunState.Running || paused)
                fraction = stopwatch ? (ms / 1000 % 60) / 60 : engine.DurationMs > 0 ? ms / engine.DurationMs : 0;
            DrawMiniProgress(fraction);
        }

        string ResolveMiniReadingCardKey(MiniCaptionMode mode, long readingStep)
        {
            bool isQuoteSlot = mode == MiniCaptionMode.Motto || (mode == MiniCaptionMode.Alternating && readingStep % 2 == 1);
            if (!isQuoteSlot) return "";
            if (!String.IsNullOrEmpty(miniContinuedCardKey) && readingStep == miniContinuedStep)
                return miniContinuedCardKey;
            if (readingStore == null || settings == null || settings.Mottos == null) return "";
            return readingStore.ResolveMiniPageToCardKey(settings.Mottos, mode, readingStep);
        }

        string ResolveCurrentMiniReadingCardKey()
        {
            if (settings == null || mottoPlayback == null) return "";
            return ResolveMiniReadingCardKey((MiniCaptionMode)settings.MiniCaptionChoice, CurrentReadingStep());
        }

        void UpdateMiniReadingCardPill()
        {
            if (mini == null) return;
            var pill = M<Border>("MiniReadingCardPill");
            if (pill == null) return;
            bool active = (hoveringMini || miniKeyboardTools) && !MiniCardOpen;
            string cardKey = active && settings.MiniLayout != 1 ? ResolveCurrentMiniReadingCardKey() : "";
            bool show = active && settings.MiniLayout != 1 && !String.IsNullOrEmpty(cardKey) && readingStore != null;
            pill.Visibility = show ? Visibility.Visible : Visibility.Collapsed;
            if (!show) return;
            bool natural = settings.MiniWidgetNatural;
            pill.Background = Tint(natural ? "#F3F5EF" : "#344239", 0.92);
            pill.BorderBrush = Tint(natural ? "#8CA983" : "#B8CEB4", 0.45);
            var card = readingStore.FindResolvedCard(cardKey, false);
            bool fav = card != null && card.Favorite;
            var favBtn = M<Button>("MiniFavoriteReading");
            if (favBtn != null)
            {
                favBtn.Content = fav ? "★" : "☆";
                favBtn.ToolTip = fav ? "已收藏此卡（点击取消，同步至临水书院）" : "收藏当前卡片（同步至临水书院）";
                System.Windows.Automation.AutomationProperties.SetName(favBtn, fav ? "取消收藏当前卡片" : "收藏当前卡片");
            }
            var acadBtn = M<Button>("MiniContinueAcademy");
            if (acadBtn != null)
            {
                acadBtn.ToolTip = card != null && !String.IsNullOrEmpty(card.Title)
                    ? ("书院续读 · 在临水书院继续「" + card.Title + "」")
                    : "书院续读 · 主动打开临水书院继续此卡";
            }
        }

        void SyncMiniReadingMenuItems()
        {
            if (miniFavoriteMenuItem == null || miniAcademyMenuItem == null) return;
            string cardKey = ResolveCurrentMiniReadingCardKey();
            bool hasCard = !String.IsNullOrEmpty(cardKey) && readingStore != null;
            var card = hasCard ? readingStore.FindResolvedCard(cardKey, false) : null;
            bool fav = card != null && card.Favorite;
            miniFavoriteMenuItem.Enabled = hasCard;
            miniFavoriteMenuItem.Checked = fav;
            miniFavoriteMenuItem.Text = fav ? "取消收藏当前卡片" : "收藏当前卡片";
            miniAcademyMenuItem.Enabled = true;
            miniAcademyMenuItem.Text = hasCard ? "在临水书院继续此卡…" : "打开临水书院…";
        }

        void ToggleCurrentMiniReadingFavorite()
        {
            EnsureHomeHostInitialized();
            string cardKey = ResolveCurrentMiniReadingCardKey();
            if (readingStore == null || String.IsNullOrEmpty(cardKey)) return;
            var card = readingStore.FindResolvedCard(cardKey, false);
            if (card == null) return;
            ReadingMutationResult res;
            if (readingStore.ToggleFavoriteNative(cardKey, !card.Favorite, out res))
            {
                UpdateMiniReadingCardPill();
                SyncMiniAppearanceMenu();
                NotifyReadingStateChanged();
            }
        }

        void ContinueCurrentMiniCardInAcademy()
        {
            string cardKey = ResolveCurrentMiniReadingCardKey();
            OpenWalkForAcademy(cardKey);
        }

        void ContinueReadingCardInMini(string cardKey)
        {
            EnsureHomeHostInitialized();
            if (readingStore == null || String.IsNullOrEmpty(cardKey) || settings == null) return;
            // 仅显式点「在迷你窗继续此卡」时定位游标，绝不修改迷你窗显示模式、布局、计时任务、标签或三行日志。
            MiniCaptionMode mode = (MiniCaptionMode)settings.MiniCaptionChoice;
            long curStep = CurrentReadingStep();
            long targetStep;
            if (readingStore.TryResolveMiniStepForCardKey(settings.Mottos, mode, cardKey, curStep, out targetStep))
            {
                miniContinuedCardKey = null;
                miniContinuedStep = -1;
                SetReadingStep(targetStep);
            }
            else if (mode == MiniCaptionMode.Motto || mode == MiniCaptionMode.Alternating)
            {
                if (mode == MiniCaptionMode.Alternating && curStep % 2 == 0)
                {
                    SetReadingStep(curStep + 1);
                    curStep = CurrentReadingStep();
                }
                miniContinuedCardKey = cardKey;
                miniContinuedStep = curStep;
            }
            if (mini != null && mini.IsVisible) RenderMini(DateTime.UtcNow);
            SyncMiniAppearanceMenu();
        }

        double MiniPlaylistWidth(TextBlock caption, double limit, string taskName)
        {
            double dpi = VisualTreeHelper.GetDpi(caption).PixelsPerDip;
            if (measuredMiniPlaylist == mottoPlayback && measuredMiniTask == taskName && miniPlaylistDpi == dpi) return miniPlaylistWidth;
            var face = new Typeface(caption.FontFamily, caption.FontStyle, caption.FontWeight, caption.FontStretch);
            double widest = 0;
            var pages = mottoPlayback.Pages;
            if (!String.IsNullOrEmpty(taskName)) pages = new[] { taskName }.Concat(pages);
            foreach (string page in pages)
            {
                var text = new FormattedText(settings.MiniLayout == 2 ? page.Replace("\n", "  ") : page, CultureInfo.CurrentUICulture, caption.FlowDirection, face,
                    caption.FontSize, Brushes.Black, dpi);
                widest = Math.Max(widest, text.WidthIncludingTrailingWhitespace);
                if (widest >= limit) break;
            }
            measuredMiniPlaylist = mottoPlayback; measuredMiniTask = taskName; miniPlaylistDpi = dpi;
            miniPlaylistWidth = Math.Min(widest, limit);
            return miniPlaylistWidth;
        }

        void AdjustMiniSize(bool wide, bool rotating, string taskName)
        {
            double width = settings.MiniLayout == 3 ? 320 : settings.MiniLayout == 1 ? MiniDesignWidth : wide ? MiniReadingWidth : MiniDesignWidth;
            var surface = M<Border>("WidgetSurface");
            surface.Measure(new Size(width, Double.PositiveInfinity));
            double desired = Math.Max(settings.MiniLayout == 1 ? 35 : MiniDesignHeight, Math.Ceiling(surface.DesiredSize.Height));
            var caption = M<TextBlock>("MiniCaption");
            double padding = surface.Padding.Left + surface.Padding.Right, limit = width - padding;
            double textWidth = rotating ? MiniPlaylistWidth(caption, limit, taskName) : caption.DesiredSize.Width;
            double contentWidth = Math.Max(M<StackPanel>("MiniClock").DesiredSize.Width, textWidth);
            double quietWidth = Math.Min(width, padding + Math.Max(78, Math.Ceiling(contentWidth) + 2));
            if (settings.MiniLayout == 1) quietWidth = padding + Math.Ceiling(M<TextBlock>("MiniTime").DesiredSize.Width) + 2;
            // 在固定布局内裁去空白。悬停可向右显出按钮，时间与正文仍留在相同的屏幕坐标。
            var bounds = new Rect(0, 0, quietWidth, desired);
            if (miniRestingClip == null || miniRestingClip.Rect != bounds)
            {
                double radius = surface.CornerRadius.TopLeft;
                miniRestingClip = new RectangleGeometry(bounds, radius, radius);
                miniRestingClip.Freeze();
            }
            var root = M<Grid>("MiniRoot");
            if (Math.Abs(desired - miniDesignHeight) < 0.5 && root.Width == width) return;
            miniDesignHeight = desired;
            root.Width = width;
            root.Height = miniDesignHeight;
            mini.Width = width * settings.MiniWidgetScale;
            mini.Height = miniDesignHeight * settings.MiniWidgetScale;
            KeepMiniOnScreen();
        }

        void ApplyMiniColors()
        {
            bool natural = settings.MiniWidgetNatural;
            bool completed = engine.State == RunState.Completed;
            bool paused = engine.State == RunState.Paused;
            Border surface = M<Border>("WidgetSurface");
            surface.Background = Tint(natural ? (completed ? "#F6EDE2" : "#F3F5EF") : (completed ? "#514539" : "#344239"), settings.MiniWidgetOpacity);
            M<Border>("MiniOutline").BorderBrush = Tint(natural ? (completed ? "#9D7953" : "#687E6C") : (completed ? "#DDC4A8" : "#C0CFC1"), 0.26);
            TextBlock display = M<TextBlock>("MiniTime");
            TextBlock caption = M<TextBlock>("MiniCaption");
            display.Foreground = MiniInk(natural ? (completed ? "#654F39" : "#405749") : (completed ? "#F6ECE0" : "#EEF1EC"));
            caption.Foreground = MiniInk(natural ? (completed ? "#695843" : "#516455") : (completed ? "#E3D5C5" : "#D1DAD0"));
            System.Windows.Media.Effects.DropShadowEffect textShadow = null;
            if (settings.MiniWidgetOpacity < 0.6)
            {
                textShadow = new System.Windows.Media.Effects.DropShadowEffect
                {
                    BlurRadius = 3,
                    ShadowDepth = 0,
                    Opacity = (0.6 - settings.MiniWidgetOpacity) * 1.5,
                    Color = natural ? Colors.White : Colors.Black
                };
                textShadow.Freeze();
            }
            double textOpacity = settings.MiniWidgetTextFollow ? settings.MiniWidgetOpacity : 1;
            display.Opacity = textOpacity;
            caption.Opacity = textOpacity;
            display.Effect = textShadow;
            caption.Effect = textShadow;
            M<StackPanel>("MiniControls").Effect = textShadow;
            M<Button>("MiniQuickIdea").Effect = textShadow;
            M<Ellipse>("MiniTrack").Stroke = MiniInk(natural ? (completed ? "#DDCFC0" : "#D2DBCF") : "#43CBD7C8");
            Brush accent = MiniInk(paused ? (natural ? "#A69769" : "#D7C698") : completed ? (natural ? "#AD8258" : "#E1C2A3") : (natural ? "#82987A" : "#B8CEB4"));
            M<System.Windows.Shapes.Path>("MiniLeaf").Fill = accent;
            M<System.Windows.Shapes.Path>("MiniProgress").Stroke = accent;
            mini.Resources["MiniToolInk"] = MiniInk(natural ? (completed ? "#725B42" : "#526955") : (completed ? "#E0CFBC" : "#CFD9CD"));
        }

        void DrawMiniProgress(double fraction)
        {
            fraction = Math.Max(0, Math.Min(1, fraction));
            System.Windows.Shapes.Path path = M<System.Windows.Shapes.Path>("MiniProgress");
            if (fraction <= 0) { path.Data = null; return; }
            const double center = 8, radius = 6.5;
            StreamGeometry geometry = new StreamGeometry();
            using (StreamGeometryContext context = geometry.Open())
            {
                context.BeginFigure(new Point(center, center - radius), false, false);
                if (fraction >= 0.999999)
                {
                    context.ArcTo(new Point(center, center + radius), new Size(radius, radius), 0, false, SweepDirection.Clockwise, true, false);
                    context.ArcTo(new Point(center, center - radius), new Size(radius, radius), 0, false, SweepDirection.Clockwise, true, false);
                }
                else
                {
                    double angle = fraction * 2 * Math.PI - Math.PI / 2;
                    context.ArcTo(new Point(center + radius * Math.Cos(angle), center + radius * Math.Sin(angle)), new Size(radius, radius), 0, fraction > 0.5, SweepDirection.Clockwise, true, false);
                }
            }
            geometry.Freeze();
            path.Data = geometry;
        }

        Line[] clockTicks;
        int lastTickHighlight = -2;

        void BuildTicks()
        {
            Canvas canvas = C<Canvas>("TicksCanvas");
            clockTicks = new Line[60];
            for (int i = 0; i < 60; i++)
            {
                double angle = (i * 6 - 90) * Math.PI / 180;
                double inner = i % 5 == 0 ? 161 : 166;
                Line line = new Line { X1 = 180 + inner * Math.Cos(angle), Y1 = 180 + inner * Math.Sin(angle),
                    X2 = 180 + 170 * Math.Cos(angle), Y2 = 180 + 170 * Math.Sin(angle),
                    Stroke = Color(i % 5 == 0 ? "#BECBB2" : "#DCE4D4"), StrokeThickness = i % 5 == 0 ? 2 : 1,
                    StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round };
                clockTicks[i] = line;
                canvas.Children.Add(line);
            }
        }

        void DrawProgress(double fraction)
        {
            fraction = Math.Max(0, Math.Min(1, fraction));
            bool paused = engine.State == RunState.Paused;
            int arcStep = fraction == 0 ? -2 : (int)Math.Round(fraction * 2000);
            if (lastArcStep == arcStep && lastArcPaused == paused) return;
            lastArcStep = arcStep; lastArcPaused = paused;
            C<ProgressBar>("CompactProgress").Value = fraction;
            System.Windows.Shapes.Path path = C<System.Windows.Shapes.Path>("ProgressArc");
            Brush arcBrush = Color(paused ? "#B9AA78" : "#7D9C71");
            Ellipse head = C<Ellipse>("ProgressHead");
            if (clockTicks != null)
            {
                int lit = fraction <= 0 ? 0 : (int)Math.Ceiling(fraction * 60);
                if (lit != lastTickHighlight)
                {
                    lastTickHighlight = lit;
                    for (int i = 0; i < 60; i++)
                        clockTicks[i].Opacity = i < lit ? 1.0 : 0.34;
                }
            }
            if (fraction <= 0)
            {
                path.Data = null;
                if (head != null) head.Visibility = Visibility.Collapsed;
                return;
            }
            StreamGeometry geometry = new StreamGeometry();
            double tipX = 180, tipY = 33;
            using (StreamGeometryContext context = geometry.Open())
            {
                context.BeginFigure(new Point(180, 33), false, false);
                if (fraction >= 0.999999)
                {
                    context.ArcTo(new Point(180, 327), new Size(147, 147), 0, false, SweepDirection.Clockwise, true, false);
                    context.ArcTo(new Point(180, 33), new Size(147, 147), 0, false, SweepDirection.Clockwise, true, false);
                }
                else
                {
                    double a = fraction * 2 * Math.PI - Math.PI / 2;
                    tipX = 180 + 147 * Math.Cos(a);
                    tipY = 180 + 147 * Math.Sin(a);
                    context.ArcTo(new Point(tipX, tipY), new Size(147, 147), 0, fraction > 0.5, SweepDirection.Clockwise, true, false);
                }
            }
            geometry.Freeze();
            path.Data = geometry;
            path.Stroke = arcBrush;
            if (head != null)
            {
                bool showHead = fraction > 0.004 && fraction < 0.996;
                head.Visibility = showHead ? Visibility.Visible : Visibility.Collapsed;
                if (showHead)
                {
                    head.Stroke = arcBrush;
                    Canvas.SetLeft(head, tipX - head.Width / 2);
                    Canvas.SetTop(head, tipY - head.Height / 2);
                }
            }
        }

        void UpdateCycleDots(DateTime utcNow)
        {
            var panel = C<StackPanel>("CycleDotsPanel");
            if (panel == null) return;
            int interval = settings.EffectiveLongBreakInterval;
            bool show = engine.Mode == TimerMode.Countdown && interval > 0 && settings.AutoBreak;
            panel.Visibility = show ? Visibility.Visible : Visibility.Collapsed;
            panel.Children.Clear();
            if (!show) return;
            int filled = engine.IsBreak && engine.IsLongBreak
                ? interval
                : settings.IsLongBreakDue
                    ? interval
                    : Math.Min(interval, settings.ActiveFocusCycleCount(utcNow, TimeZoneInfo.Local));
            bool highlightLong = (engine.IsBreak && engine.IsLongBreak) || settings.IsLongBreakDue;
            for (int i = 0; i < interval; i++)
            {
                bool done = i < filled;
                panel.Children.Add(new Border
                {
                    Width = done ? 14 : 7,
                    Height = 7,
                    CornerRadius = new CornerRadius(3.5),
                    Margin = new Thickness(3, 0, 3, 0),
                    Background = done ? UiTheme.Get(highlightLong ? "Primary" : "Leaf") : UiTheme.Get("Track"),
                    BorderBrush = done ? Brushes.Transparent : UiTheme.Get("Edge"),
                    BorderThickness = new Thickness(done ? 0 : 0.8)
                });
            }
            panel.ToolTip = highlightLong
                ? "已完成 " + interval + "/" + interval + " 轮 · 本次进入 " + settings.EffectiveLongBreakMinutes + " 分钟长休息"
                : "长休息进度 " + filled + "/" + interval + " 轮 · 单轮满 " + settings.EffectiveLongBreakMinFocusMinutes + " 分钟计入 1 轮";
        }

        int lastArcStep = -1;
        bool lastArcPaused;

        void WirePreset(string name, int minutes)
        {
            C<Button>(name).Click += delegate
            {
                if (engine.IsActive) return;
                SetDurationBoxes(minutes * 60000.0);
                DraftChanged();
                Feedback("已设为 " + minutes + " 分钟。", false);
            };
        }

        void SetDurationBoxes(double ms)
        {
            int seconds = (int)(ms / 1000);
            bool before = initializing; initializing = true;
            C<TextBox>("HoursBox").Text = (seconds / 3600).ToString("00");
            C<TextBox>("MinutesBox").Text = (seconds / 60 % 60).ToString("00");
            C<TextBox>("SecondsBox").Text = (seconds % 60).ToString("00");
            initializing = before;
        }

        int Number(string field)
        {
            string value = C<TextBox>(field).Text;
            if (String.IsNullOrEmpty(value)) return 0;
            int n;
            if (!Int32.TryParse(value, NumberStyles.None, CultureInfo.InvariantCulture, out n)) throw new ArgumentException("请填写有效的数字。");
            return n;
        }

        double ReadDuration()
        {
            int hours = Number("HoursBox"), minutes = Number("MinutesBox"), seconds = Number("SecondsBox");
            if (hours > 99 || minutes > 59 || seconds > 59) throw new ArgumentException("小时请填 0–99，分钟和秒请填 0–59。");
            double ms = (hours * 3600 + minutes * 60 + seconds) * 1000.0;
            TimerEngine.ValidateDuration(ms);
            return ms;
        }

        DateTime ReadAlarm() { return TimerEngine.NextAlarmUtc(DateTime.UtcNow, Number("AlarmHoursBox"), Number("AlarmMinutesBox"), TimeZoneInfo.Local); }

        bool bindingReminderText;
        bool? editingCurrentReminder;

        static string ReminderText(string value)
        {
            string text = (value ?? "").Trim();
            return text.Length == 0 ? SavedState.DefaultReminder : text;
        }

        void ReminderTextChanged()
        {
            if (initializing || bindingReminderText) return;
            settings.DraftTask = C<TextBox>("TaskBox").Text;
            if (editingCurrentReminder == true) engine.Task = ReminderText(settings.DraftTask);
            dirty = true;
            UpdateView();
        }

        void UpdateReminderEditor()
        {
            bool current = engine.IsActive && !engine.IsBreak && engine.Mode != TimerMode.Stopwatch;
            if (editingCurrentReminder != current)
            {
                editingCurrentReminder = current;
                bindingReminderText = true;
                try {
                    var raw=current ? engine.Task : settings.DraftTask;
                    C<TextBox>("TaskBox").Text=raw==SavedState.DefaultReminder ? DisplayLanguage.Get(raw) : raw;
                }
                finally { bindingReminderText = false; }
            }
        }

        void DraftChanged()
        {
            if (initializing) return;
            if (!bindingWorkDraft) CancelInheritConfirmation();
            dirty = true;
            if (!engine.IsActive && !engine.HasInterruptedWork && engine.Mode == TimerMode.Countdown)
            {
                try {
                    double duration = ReadDuration(); engine.Configure(TimerMode.Countdown, duration);
                    if (settings.NextWork==null) settings.DraftDurationMs=duration;
                    else {
                        var time=TimeSpan.FromMilliseconds(duration);
                        settings.NextWork.Duration=durationShown=((int)time.TotalHours).ToString("00")+":"+time.Minutes.ToString("00")+":"+time.Seconds.ToString("00");
                    }
                }
                catch (ArgumentException) { }
            }
            UpdateView();
        }

        void SwitchMode(TimerMode mode)
        {
            if (initializing || engine.IsActive || engine.HasInterruptedWork || mode == engine.Mode) return;
            CancelInheritConfirmation();
            DismissReminder();
            settings.PendingLongBreak = false;
            settings.ClearBreakDelayTracking();
            settings.ClearBreakPauseSnooze();
            engine.Configure(mode, settings.DraftDurationMs);
            settings.Laps.Clear();
            Feedback(mode == TimerMode.Alarm ? "安排本地时间的下一次提醒。" : "按照自己的节奏来。", false);
            UpdateView(); RenderHistory(); Save();
        }

        void PrimaryAction()
        {
            if (reminder != null) { if(!MeetingQuiet)reminder.Activate(); return; }
            if(MeetingQuiet && settings.PendingReminder && engine.State==RunState.Completed){Feedback(L("已保留到期提醒。退出免打扰后可继续。","End quiet time to review the timer."),false);return;}
            if (engine.State == RunState.Completed && engine.IsBreak) { StartNextFocus(); return; }
            DateTime now = DateTime.UtcNow;
            if (engine.Tick(now)) { Complete(); return; }
            try
            {
                if (engine.State == RunState.Running)
                {
                    if (engine.Mode == TimerMode.Alarm) { Reset(); Feedback("定点提醒已取消。", false); return; }
                    engine.Pause(now);
                    if (engine.IsBreak)
                    {
                        OnBreakPaused(now);
                        Feedback("休息已暂停，处理完杂事后可随时继续休息。", false);
                    }
                    else Feedback("已暂停，随时可以继续。", false);
                }
                else if (engine.State == RunState.Paused)
                {
                    engine.Resume(now); WorkWasStarted(now);
                    if (engine.IsBreak)
                    {
                        OnBreakResumed(true);
                        Feedback("继续休息，放松一下。", false);
                    }
                    else Feedback("继续这段时间。", false);
                }
                else
                {
                    CancelAutoBreakBuffer();
                    settings.PendingReminder = false;
                    settings.PendingBreakOffer = false;
                    if (engine.State == RunState.Completed && engine.Mode != TimerMode.Alarm && !engine.IsBreakDelay && !engine.IsReminderDelay)
                        AutoPrepareInheritedWork();
                    string task = ReminderText(settings.DraftTask);
                    if (engine.Mode == TimerMode.Countdown)
                    {
                        double duration = ReadDuration();
                        if (settings.NextWork == null) settings.DraftDurationMs = duration;
                        StartWorkSession(TimerMode.Countdown, duration, task, now);
                    }
                    else if (engine.Mode == TimerMode.Alarm)
                    {
                        if (engine.IsBreak && engine.IsLongBreak) settings.ResetFocusCycle();
                        else settings.PendingLongBreak = false;
                        settings.ClearBreakDelayTracking();
                        settings.ClearBreakPauseSnooze();
                        engine.StartAlarm(ReadAlarm(), task, now, settings.DraftTaskName);
                    }
                    else { settings.Laps.Clear(); StartWorkSession(TimerMode.Stopwatch, 0, null, now); RenderHistory(); }
                    ShowTaskBetweenPages();
                    settings.DraftTaskName = null;
                    Feedback(engine.Mode == TimerMode.Alarm ? "提醒已安排，可以收起到托盘。" : "正在计时，可以安心做自己的事。", false);
                }
                UpdateView(); Save();
            }
            catch (ArgumentException ex) { Feedback(ex.Message, true); }
        }

        void Reset()
        {
            DismissReminder();
            CancelInheritConfirmation();
            if (engine.State != RunState.Idle && !engine.IsBreak && !engine.IsBreakDelay && !engine.IsReminderDelay && engine.Mode != TimerMode.Alarm)
                AutoPrepareInheritedWork();
            if (engine.IsBreak && engine.IsLongBreak) settings.ResetFocusCycle();
            else settings.PendingLongBreak = false;
            settings.ClearBreakDelayTracking();
            settings.ClearBreakPauseSnooze();
            engine.Reset();
            SyncBreakWindows();
            if (engine.Mode == TimerMode.Countdown)
            {
                engine.Configure(TimerMode.Countdown, settings.DraftDurationMs);
                SetDurationBoxes(settings.DraftDurationMs);
            }
            settings.Laps.Clear();
            Feedback("已重置，可以重新安排。", false);
            UpdateView(); RenderHistory(); Save();
        }

        void ExtraAction()
        {
            if (engine.Mode == TimerMode.Stopwatch)
            {
                if (engine.State != RunState.Running) return;
                if (settings.Laps.Count >= 100) { Feedback("本次最多记录 100 个分段。", true); return; }
                settings.Laps.Add(engine.Elapsed(DateTime.UtcNow));
                RenderHistory(); Save(); Feedback("已记下第 " + settings.Laps.Count + " 段。", false);
                return;
            }
            if (engine.Mode != TimerMode.Countdown) return;
            if (engine.Tick(DateTime.UtcNow)) { Complete(); return; }
            try
            {
                if (engine.IsActive)
                {
                    engine.AddTime(300000, DateTime.UtcNow);
                    // 休息或延时等待段加时只延长当前倒计时，保留原来的专注草稿时长。
                    if (!engine.IsBreak && !engine.IsBreakDelay && !engine.IsReminderDelay && !settings.OneShotDuration)
                    {
                        settings.DraftDurationMs = engine.DurationMs;
                        SetDurationBoxes(engine.DurationMs);
                    }
                }
                else
                {
                    double duration = ReadDuration() + 300000;
                    TimerEngine.ValidateDuration(duration);
                    SetDurationBoxes(duration);
                    DraftChanged();
                }
                Feedback("已增加 5 分钟。", false); UpdateView(); Save();
            }
            catch (ArgumentException ex) { Feedback(ex.Message, true); }
        }

        void OnKey(object sender, KeyEventArgs e)
        {
            if (e.Key == Key.F1) { OpenGuide(); e.Handled = true; return; }
            if (NavigateByKey(e)) { e.Handled=true; return; }
            if(e.Key==Key.K && Keyboard.Modifiers==ModifierKeys.Control && !(Keyboard.FocusedElement is TextBoxBase))
            { OpenFinder();e.Handled=true;return; }
            if (e.Key == Key.Escape && C<StackPanel>("ClearRemindersPrompt").Visibility == Visibility.Visible)
            {
                CancelReminderClear(); e.Handled = true; return;
            }
            if (journalVisible || NotesVisible || DiaryLibraryVisible || PlannerVisible || Keyboard.FocusedElement is TextBox ||
                Keyboard.FocusedElement is ComboBox || Keyboard.FocusedElement is ComboBoxItem) return;
            if (e.Key == Key.R && Keyboard.Modifiers == ModifierKeys.Control) { Reset(); e.Handled = true; return; }
            if (e.Key == Key.Space && Keyboard.Modifiers == ModifierKeys.None && !(Keyboard.FocusedElement is TextBox) && !(Keyboard.FocusedElement is Button) && !(Keyboard.FocusedElement is CheckBox) && !(Keyboard.FocusedElement is RadioButton))
            { PrimaryAction(); e.Handled = true; }
        }

        public static string Clock(double ms, bool stopwatch)
        {
            long tenths = Math.Max(0, (long)(stopwatch ? Math.Floor(ms / 100) : Math.Ceiling(ms / 1000) * 10));
            long seconds = tenths / 10;
            string text = seconds >= 3600 ? String.Format("{0:00}:{1:00}:{2:00}", seconds / 3600, seconds / 60 % 60, seconds % 60)
                : String.Format("{0:00}:{1:00}", seconds / 60, seconds % 60);
            return stopwatch && seconds < 3600 ? text + "." + (tenths % 10) : text;
        }

        static string LocalDue(DateTime utc)
        {
            DateTime local = utc.ToLocalTime();
            string day = local.Date == DateTime.Today ? "今天 " : local.Date == DateTime.Today.AddDays(1) ? "明天 " : local.ToString("MM月dd日 ");
            return day + local.ToString("HH:mm");
        }

        void UpdateClock()
        {
            if(nextMovement!=null && movementDay!=DateTime.Today)RefreshMovement();
            DateTime now = DateTime.UtcNow;
            bool stopwatch = engine.Mode == TimerMode.Stopwatch;
            double ms = stopwatch ? engine.Elapsed(now) : engine.Remaining(now);
            TextBlock display = C<TextBlock>("TimeDisplay");
            string value = Clock(ms, stopwatch);
            if (display.Text != value) display.Text = value;
            shell.TimeSize(value.Length > 7 ? 47 : stopwatch ? 55 : 67);
            DrawProgress(stopwatch ? (ms / 1000 % 60) / 60 : engine.DurationMs > 0 ? ms / engine.DurationMs : 1);
            string caption = "一小段时间，一点点专注";
            if (stopwatch) caption = engine.State == RunState.Running ? "每一秒，都在好好积累" : engine.State == RunState.Paused ? "停一停，也没关系" : "从这一秒开始记录";
            else if (engine.State == RunState.Running) caption = "预计 " + LocalDue(engine.DeadlineUtc) + (engine.Mode == TimerMode.Alarm ? " 提醒" : " 结束");
            else if (engine.State == RunState.Paused) caption = "时间停在这里，等你回来";
            else if (engine.State == RunState.Completed) caption = "这一段时间，已经完成";
            else if (engine.Mode == TimerMode.Alarm)
            {
                try
                {
                    DateTime due = ReadAlarm();
                    caption = LocalDue(due) + " 提醒";
                    C<TextBlock>("AlarmNextLabel").Text = "下一次提醒：" + LocalDue(due);
                    display.Text = Clock((due - now).TotalMilliseconds, false);
                    shell.TimeSize(display.Text.Length > 7 ? 47 : 67);
                    DrawProgress(1);
                }
                catch (ArgumentException) { caption = "设置一个有效的提醒时间"; C<TextBlock>("AlarmNextLabel").Text = "请填写 0–23 时、0–59 分。"; }
            }
            string captionTip = null;
            if (engine.IsBreak && engine.HasInterruptedWork)
                caption = engine.State == RunState.Completed ? "休息结束，准备好后继续工作" : "原工作进度已保留";
            else if (engine.IsBreakDelay && engine.IsActive && settings.BreakDelayCount > 0)
            {
                caption = "预计 " + LocalDue(engine.DeadlineUtc) + " · 已延 " + BreakDelayCountTag();
                captionTip = "预计 " + LocalDue(engine.DeadlineUtc) + " 提醒休息 · 本轮已延 " + BreakDelayCountTag() + "（共 " + settings.BreakDelayTotalMinutes + " 分钟）";
            }
            var timeCaption = C<TextBlock>("TimeCaption");
            timeCaption.Text = caption;
            timeCaption.ToolTip = captionTip;
            System.Windows.Automation.AutomationProperties.SetName(display, (stopwatch ? "秒表用时 " : "剩余时间 ") + display.Text);
            if (tray != null)
            {
                string tip = (LanguageEnglish ? "Forestime Community | " : "森时社区版 | ") + display.Text + (engine.IsActive && !stopwatch ? " · " + engine.Task : "");
                if (tip.Length > 62) tip = tip.Substring(0, 61) + "…";
                if (tip != lastTrayText) { tray.Text = tip; lastTrayText = tip; }
            }
            UpdateMini();
            UpdateBreakOverlay(now);
            if (breakPauseBar != null) UpdateBreakPauseBar(now);
        }

        void UpdateView()
        {
            if(TrainingOpen && MainClockBusy)TrainingReady();
            if (dismissRestEditor != null && !CanEditRestWork) dismissRestEditor();
            bool countdown = engine.Mode == TimerMode.Countdown, alarm = engine.Mode == TimerMode.Alarm, stopwatch = engine.Mode == TimerMode.Stopwatch;
            bool active = engine.IsActive || engine.HasInterruptedWork;
            initializing = true;
            C<RadioButton>("CountdownTab").IsChecked = countdown;
            C<RadioButton>("AlarmTab").IsChecked = alarm;
            C<RadioButton>("StopwatchTab").IsChecked = stopwatch;
            initializing = false;
            C<RadioButton>("CountdownTab").IsEnabled = !active || countdown;
            C<RadioButton>("AlarmTab").IsEnabled = !active || alarm;
            C<RadioButton>("StopwatchTab").IsEnabled = !active || stopwatch;
            bool showSummary = countdown && active && !engine.IsBreak;
            C<Border>("FocusSummary").Visibility = showSummary ? Visibility.Visible : Visibility.Collapsed;
            if (showSummary) C<TextBlock>("FocusLength").Text = DurationText(engine.DurationMs);
            C<StackPanel>("CountdownPanel").Visibility = countdown && !engine.IsBreak && !showSummary ? Visibility.Visible : Visibility.Collapsed;
            C<StackPanel>("AlarmPanel").Visibility = alarm ? Visibility.Visible : Visibility.Collapsed;
            C<StackPanel>("StopwatchPanel").Visibility = stopwatch ? Visibility.Visible : Visibility.Collapsed;
            C<StackPanel>("CountdownPanel").IsEnabled = !active;
            C<StackPanel>("AlarmPanel").IsEnabled = !active;
            C<StackPanel>("TaskPanel").Visibility = stopwatch || engine.IsBreak ? Visibility.Collapsed : Visibility.Visible;
            C<StackPanel>("CategoryPickerPanel").Visibility = alarm ? Visibility.Collapsed : Visibility.Visible;
            C<ComboBox>("CategoryPicker").IsEnabled = !active || (!engine.IsBreakDelay && !engine.IsReminderDelay);
            C<Grid>("SoundPanel").Visibility = stopwatch ? Visibility.Collapsed : Visibility.Visible;
            UpdateReminderEditor();
            C<TextBlock>("TaskPlaceholder").Visibility = C<TextBox>("TaskBox").Text.Length == 0 ? Visibility.Visible : Visibility.Collapsed;
            string task = active || engine.State == RunState.Completed ? engine.Task : C<TextBox>("TaskBox").Text.Trim();
            UpdateFocusCaption(task);
            C<TextBlock>("ConfigTitle").Text = engine.IsBreak ? "下一项工作" : OpenFocus ? L("继续专注","Extra focus") : stopwatch ? "秒表记录" : engine.CanTakeBreak ? "本轮专注" : active ? "提醒已安排" : "安排这一刻";
            C<TextBlock>("ConfigSubtitle").Text = engine.IsBreak ? (engine.HasInterruptedWork ?
                "先准备下一项，休息后可选继续原工作或开始新任务。" : "休息时先写下安排，准备好时再开始。") : stopwatch ?
                "专注走过的每一秒，都算数。" : active ? "提醒内容可直接修改，调整时间请先重置。" : "留一段时间，做一件小事。";
            string badge = engine.State == RunState.Running ? alarm ? "等待提醒" : "进行中" : engine.State == RunState.Paused ? "已暂停" : engine.State == RunState.Completed ? "时间到了" : "准备好了";
            if (engine.IsBreak)
            {
                string prefix = engine.IsLongBreak ? "长休息" : "休息";
                badge = engine.State == RunState.Running ? prefix + "中" : engine.State == RunState.Paused ? prefix + "已暂停" : engine.State == RunState.Completed ? prefix + "结束" : badge;
            }
            else if (engine.IsBreakDelay && engine.IsActive)
                badge = settings.BreakDelayCount > 0 ? "延后休息 · " + BreakDelayCountTag() : "延后休息";
            if (engine.State == RunState.Completed && engine.FinishedByUser) badge = "已收工";
            if (OpenFocus && engine.IsWorking) badge=L("继续专注","Extra focus");
            C<TextBlock>("StatusLabel").Text = badge;
            C<Border>("StatusBadge").Background = Color(engine.State == RunState.Paused ? "#F2EEDC" : "#EAF0E2");
            C<TextBlock>("StatusLabel").Foreground = Color(engine.State == RunState.Paused ? "#9A8B59" : "#6C865C");
            C<Button>("StartButton").Content = engine.State == RunState.Running ? alarm ? "取消提醒" : "暂停" : engine.State == RunState.Paused ? "继续计时" : engine.State == RunState.Completed ? "再来一次" : alarm ? "设置提醒" : stopwatch ? "开始记录" : "开始计时";
            if (engine.State == RunState.Completed && engine.IsBreak) C<Button>("StartButton").Content = engine.HasInterruptedWork ? "继续原工作" : "开始下一项";
            bool canReturn = engine.IsBreak && (engine.IsActive || engine.HasInterruptedWork);
            bool canTakeBreak = engine.CanTakeBreak || DelayedBreakCanStart;
            int breakMinutes = DelayedBreakCanStart || OpenFocus ? PlannedBreakMinutes() : settings.EffectiveAutoBreakMinutes;
            string breakLabel = DelayedBreakCanStart || OpenFocus ? PlannedBreakLabel() : "休息";
            C<Button>("BreakButton").Visibility = canTakeBreak || canReturn ? Visibility.Visible : Visibility.Collapsed;
            C<Button>("BreakButton").Content = canReturn ? (engine.HasInterruptedWork ? "继续原工作" : "继续工作") :
                DelayedBreakCanStart || OpenFocus ? "立即" + breakLabel + " " + breakMinutes + " 分钟" : "立即休息";
            C<Button>("BreakButton").ToolTip = canReturn ? (engine.HasInterruptedWork ? "结束休息，从原进度继续工作" : "结束休息，开始下一段专注") :
                OpenFocus ? L("结束本段正计时并进入休息","End extra focus and start the break") : DelayedBreakCanStart ? "结束等待，立即" + breakLabel + " " + breakMinutes + " 分钟" : "暂停工作，立即休息 " + breakMinutes + " 分钟；原进度会保留";
            C<Button>("ShowBreakOverlayButton").Visibility = engine.IsBreak && engine.State == RunState.Running ? Visibility.Visible : Visibility.Collapsed;
            C<Button>("BreakWalk").Visibility = engine.IsBreak && engine.IsActive ? Visibility.Visible : Visibility.Collapsed;
            if (breakMenuItem != null)
            {
                breakMenuItem.Text = canReturn ? (engine.HasInterruptedWork ? "继续原工作" : "开始下一项工作") : "立即" + breakLabel + " " + breakMinutes + " 分钟";
                breakMenuItem.Enabled = canTakeBreak || canReturn;
            }
            UpdateBreakSettingsSummary();
            C<Button>("AddButton").Content = stopwatch ? "计次" : "+5 分";
            C<Button>("AddButton").ToolTip = stopwatch ? "记录一个分段用时" : "增加 5 分钟";
            C<Button>("AddButton").Visibility = alarm ? Visibility.Collapsed : Visibility.Visible;
            C<Button>("AddButton").IsEnabled = (!stopwatch || engine.State == RunState.Running) && !(engine.HasInterruptedWork && engine.State == RunState.Completed);
            C<Button>("PinButton").Background = window.Topmost ? Color("#DCE8CE") : Brushes.Transparent;
            C<Button>("PinButton").Content = window.Topmost ? "已置顶" : "置顶";
            C<Button>("MiniButton").Background = settings.MiniWidgetVisible ? Color("#DCE8CE") : Brushes.Transparent;
            C<Button>("MiniButton").ToolTip = settings.MiniWidgetVisible ? "隐藏迷你悬浮窗" : "显示迷你悬浮窗";
            if (miniMenuItem != null) miniMenuItem.Text = settings.MiniWidgetVisible ? "隐藏迷你悬浮窗" : "显示迷你悬浮窗";
            C<TextBlock>("BackgroundHint").Text = stopwatch ? "收起窗口后，仍会继续记录。\n重置将清除本次计次记录。" : "收起到托盘仍会提醒，休眠后在唤醒时提示。";
            int[] presets = { 5, 15, 25, 45 };
            double shown = countdown && active ? engine.DurationMs : settings.DraftDurationMs;
            if (countdown && !active) try { shown = ReadDuration(); } catch (ArgumentException) { shown = 0; }
            foreach (int preset in presets) C<Button>("Preset" + preset).Background = Color(Math.Abs(shown - preset * 60000) < 1 ? "#DCE8CE" : "#EEF2E9");
            UpdateNoteControls();
            UpdateFocusActions();
            UpdateCycleDots(DateTime.UtcNow);
            if (eyes.Live) TickEyes(DateTime.UtcNow, true);
            UpdateClock();
        }

        void Feedback(string text, bool error)
        {
            C<TextBlock>("FeedbackLabel").Text = text;
            C<TextBlock>("FeedbackLabel").Foreground = Color(error ? "#AE7259" : "#8B9984");
        }

        void Complete()
        {
            bool wasBreak = engine.IsBreak;
            bool extension = OpenFocus;
            bool wasLongBreak = engine.IsBreak && engine.IsLongBreak;
            bool wasBreakDelay = engine.IsBreakDelay;
            bool wasReminderDelay = engine.IsReminderDelay;
            if (wasBreak)
            {
                NotifyBreakCompletedForHost();
                if (walk != null && walk.InBreak) CloseWalk();
                if (!BreakRestEditorOpen) CloseBreakOverlay();
                CloseBreakPauseBar();
                settings.BreakPauseRemindAtTicks = 0;
                settings.ClearBreakPauseSnooze();
                settings.ClearBreakDelayTracking();
                if (wasLongBreak) settings.ResetFocusCycle();
                else settings.PendingLongBreak = false;
                breakPauseReminded = false;
                breakOverlayDismissedForSession = false;
            }
            settings.PendingReminder = true;
            bool early = engine.FinishedByUser;
            settings.History.Insert(0, new ReminderRecord { Task = early ? engine.TaskName : engine.Task, Time = engine.DeadlineUtc.ToLocalTime().ToString("MM-dd HH:mm"),
                Detail = extension ? L("继续专注 ","Extra focus ") + Clock(engine.Elapsed(DateTime.UtcNow), true) : early ? "提前收工" : engine.Mode == TimerMode.Alarm ? "定点提醒" : "倒计时 " + DurationText(engine.DurationMs) });
            if (settings.History.Count > 20) settings.History.RemoveRange(20, settings.History.Count - 20);
            // 收工缓冲可暂停。休息段本身不再连锁。
            bool offerBreak = extension || (settings.AutoBreak || early || wasBreakDelay) && engine.Mode == TimerMode.Countdown && !wasBreak;
            if (engine.Mode == TimerMode.Countdown && !wasBreak && !wasBreakDelay && !wasReminderDelay)
            {
                settings.ClearBreakDelayTracking();
                DateTime completedUtc = engine.DeadlineUtc.Year >= 2000 ? engine.DeadlineUtc : DateTime.UtcNow;
                settings.RecordCompletedFocus(engine.LastFocusMs, completedUtc, TimeZoneInfo.Local, offerBreak);
            }
            settings.PendingBreakOffer = offerBreak;
            bool autoStart = !MeetingQuiet && ShouldAutoStartBreak(offerBreak);
            bool bufferInMini = autoStart && CanBufferInMiniWidget();
            autoBreakPendingBuild = autoStart && !bufferInMini;
            int plannedMinutes = PlannedBreakMinutes();
            string plannedLabel = PlannedBreakLabel();
            Feedback(autoStart ? (bufferInMini
                    ? "时间到了，已在迷你窗缓冲 " + AutoBreakBufferSeconds + " 秒后自动" + plannedLabel + "（" + plannedMinutes + " 分钟）。"
                    : "时间到了，" + AutoBreakBufferSeconds + " 秒后自动开始" + plannedLabel + "（" + plannedMinutes + " 分钟）。") :
                offerBreak && CanContinueWorkRound ? "时间到了，可以" + plannedLabel + "或继续下一轮。" :
                offerBreak ? "时间到了，选一段休息吧。" : "时间到了，记得照顾好这一刻。", false);
            UpdateView(); RenderHistory(); Save();
            if(MeetingQuiet){holdingBell=true;autoBreakPendingBuild=false;return;}
            if (bufferInMini)
            {
                OpenMiniBreakBuffer(DateTime.UtcNow);
                if (desktopShown && PresentTool == null && settings.SoundEnabled) PlayChime();
            }
            else
            {
                ShowReminder(offerBreak);
                if (autoStart) ArmAutoBreakBuffer(reminder, DateTime.UtcNow);
            }
        }

        static string DurationText(double ms)
        {
            int seconds = (int)Math.Round(ms / 1000);
            if (seconds % 3600 == 0) return seconds / 3600 + " 小时";
            if (seconds % 60 == 0) return seconds / 60 + " 分钟";
            return Clock(ms, false);
        }

        void ShowReminder(bool offerBreak)
        {
            if(MeetingQuiet){holdingBell=true;return;}
            if (reminder != null) return;
            bool quiet = settings.GentleAlerts || (engine.IsBreak && (MiniRestEditorOpen || BreakRestEditorOpen));
            NotifyWalkReminderActive(true);
            PresentReminder(offerBreak, quiet);
            if (PresentTool != null) return;
            if (!quiet)
            {
                tray.BalloonTipTitle = LanguageEnglish ? "Forestime · Time’s up" : "森时 · 时间到了";
                tray.BalloonTipText = engine.Task==SavedState.DefaultReminder ? DisplayLanguage.Get(engine.Task) : engine.Task;
                tray.BalloonTipIcon = Forms.ToolTipIcon.Info;
                tray.ShowBalloonTip(8000);
            }
            chimeCount = 1;
            if (settings.SoundEnabled) PlayChime();
            reminderRepeater.Start();
        }

        Window BuildReminderWindow(bool offerBreak)
        {
            bool canContinue = CanContinueWorkRound;
            bool showAutoBanner = offerBreak && autoBreakPendingBuild;
            double delayNoticeExtra = offerBreak && settings.BreakDelayCount > 0 ? 28 : 0;
            Window popup = new Window { Title = "森时 · 时间到了", Width = 460, Height = offerBreak ? (showAutoBanner ? 338 : 292) + delayNoticeExtra : canContinue ? 453 : 405, ResizeMode = ResizeMode.NoResize,
                WindowStyle = WindowStyle.None, Background = Color("#F7F9F1"), Topmost = true,
                WindowStartupLocation = WindowStartupLocation.CenterScreen, ShowInTaskbar = true,
                FontFamily = new FontFamily("Microsoft YaHei UI"), Foreground = Color("#29473D"), Icon = window.Icon };
            popup.SourceInitialized += delegate { UiTheme.PolishWindow(popup); };
            Border shell = new Border { CornerRadius = new CornerRadius(18), BorderBrush = Color("#CFDCC1"), BorderThickness = new Thickness(1), Padding = new Thickness(26, 22, 26, 22), Background = Color("#F7F9F1") };
            popup.Resources.MergedDictionaries.Add(window.Resources);
            Grid content = new Grid();
            content.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            content.RowDefinitions.Add(new RowDefinition { Height = new GridLength(1, GridUnitType.Star) });
            content.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto });
            StackPanel heading = new StackPanel();
            Border badge = new Border { Background = Color("#E4EDD9"), CornerRadius = new CornerRadius(12), Padding = new Thickness(13, 6, 13, 6), HorizontalAlignment = HorizontalAlignment.Center };
            badge.Child = new TextBlock { Text = engine.IsBreak ? (engine.IsLongBreak ? "长休息计时" : "休息计时") : engine.Mode == TimerMode.Alarm ? "定点提醒" : "专注计时", Foreground = Color("#526E4F"), FontSize = 11 };
            var options = offerBreak ? new FinishOptions() : null;
            if (offerBreak)
            {
                var top = new DockPanel();
                int interval = settings.EffectiveLongBreakInterval;
                string metaText = OpenFocus ? L("继续专注 ","Extra focus ")+Clock(engine.Elapsed(DateTime.UtcNow),true) : canContinue
                    ? (engine.FinishedByUser ? "原定时长 · " : "本轮计时 · ") + DurationText(engine.DurationMs)
                    : LocalDue(engine.DeadlineUtc);
                if (interval > 0)
                {
                    if (IsLongBreakPlanned())
                        metaText = L("第 ","") + Math.Min(settings.FocusCycleCount, interval) + "/" + interval + L(" 轮 · 长休息"," rounds · Long break");
                    else if (settings.FocusCycleCount > 0)
                        metaText += " · " + Math.Min(settings.FocusCycleCount, interval) + "/" + interval + " 轮";
                }
                var meta = new TextBlock { Name = "FinishCycleMeta", Text = metaText, FontSize = 12, Foreground = Color("#536E5C"), VerticalAlignment = VerticalAlignment.Center };
                DockPanel.SetDock(meta, Dock.Right); top.Children.Add(meta);
                AddEyeAction(top, popup, false);
                string label = canContinue && !String.IsNullOrWhiteSpace(engine.TaskName) ? engine.TaskName : (IsLongBreakPlanned() ? "长休息提醒" : "休息提醒");
                top.Children.Add(new TextBlock { Text = label, ToolTip = label, FontSize = 14, Foreground = Color("#365940"),
                    FontWeight = FontWeights.SemiBold, Margin = new Thickness(0, 0, 9, 0), TextTrimming = TextTrimming.CharacterEllipsis });
                heading.Children.Add(top);
            }
            else heading.Children.Add(badge);
            heading.Children.Add(new TextBlock { Text = offerBreak && canContinue && !engine.FinishedByUser ? L("这一轮到点了","Session complete") : ReminderHeading(),
                FontSize = offerBreak ? 24 : 27, FontWeight = FontWeights.SemiBold, HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 15, 0, 0) });
            if (!offerBreak) heading.Children.Add(new TextBlock { Text = LocalDue(engine.DeadlineUtc), FontSize = 12, Foreground = Color("#6C806D"), HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 6, 0, 0) });
            content.Children.Add(heading);
            ScrollViewer scroll = new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto, VerticalAlignment = VerticalAlignment.Center, MaxHeight = 135, Margin = offerBreak ? new Thickness(2, 4, 2, 14) : new Thickness(2, 16, 2, 16) };
            scroll.Content = new TextBlock { Text = engine.Task, TextAlignment = TextAlignment.Center, FontSize = offerBreak ? 16 : 21, TextWrapping = TextWrapping.Wrap, Foreground = Color("#4C6848"), LineHeight = offerBreak ? 24 : 33 };
            if(offerBreak){
                var caption=(TextBlock)scroll.Content;
                caption.MaxHeight=48;caption.TextTrimming=TextTrimming.CharacterEllipsis;
                caption.ToolTip=engine.Task;
                if(engine.Task!=null&&(engine.Task.Length>43||engine.Task.Contains("\n"))){
                    var stack=new StackPanel();scroll.Content=null;stack.Children.Add(caption);
                    var read=new Button{Name="ReadFullReminder",Content=L("查看全文","Read in full"),Style=(Style)window.FindResource("HistoryAction"),
                        Padding=new Thickness(7,2,7,2),HorizontalAlignment=HorizontalAlignment.Center};
                    read.Click+=delegate{
                        PauseAutoBreakForEditing();
                        var full=new ToolPane(popup,L("本轮提醒","End-of-session message"),460,340);
                        full.Body.Children.Add(ToolPane.Label(engine.Task,false));
                        full.Button(full.Actions,L("关闭","Close"),full.View.Close,false);
                        EnableDialogEscapeClose(full);ShowTool(full,false);
                    };
                    stack.Children.Add(read);scroll.Content=stack;
                }
            }
            AddCoincidentNotices(popup,scroll);
            Grid.SetRow(scroll, 1); content.Children.Add(scroll);
            if (offerBreak)
            {
                var choices = RestFirstChoices(popup, options, canContinue, showAutoBanner);
                Grid.SetRow(choices, 2); content.Children.Add(choices);
            }
            else if (engine.IsBreak)
            {
                var choices = RestEndChoices(popup);
                Grid.SetRow(choices, 2); content.Children.Add(choices);
            }
            else
            {
                Grid buttons = new Grid(); buttons.ColumnDefinitions.Add(new ColumnDefinition()); buttons.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(12) }); buttons.ColumnDefinitions.Add(new ColumnDefinition());
                Button snooze = new Button { Content = "稍后 5 分钟", Style = (Style)window.FindResource("SoftButton"), Height = 48, FontSize = 13 };
                Button done = new Button { Content = "知道了", Style = (Style)window.FindResource("PrimaryButton"), Height = 48, IsDefault = !canContinue };
                Grid.SetColumn(done, 2); buttons.Children.Add(snooze); buttons.Children.Add(done);
                var actions = new StackPanel();
                actions.Children.Add(buttons);
                if (canContinue)
                {
                    actions.Children.Add(ExtendFocusButton(popup));
                    var next = ContinueRoundButton(popup, "直接开始下一轮");
                    next.Margin = new Thickness(0, 8, 0, 0);
                    next.Height = 40;
                    actions.Children.Add(next);
                }
                Grid.SetRow(actions, 2); content.Children.Add(actions);
                done.Click += delegate { Acknowledge(); };
                snooze.Click += delegate
                {
                    string task = engine.Task;
                    DismissReminder();
                    engine.SnoozeReminder(300000, task, DateTime.UtcNow);
                    Feedback("5 分钟后，再提醒你一次。", false);
                    UpdateView(); Save();
                };
            }
            shell.Child = AddFinishNote(popup, content, options); popup.Content = shell;
            popup.MouseLeftButtonDown += delegate(object s, MouseButtonEventArgs e)
            {
                if (restEditorHost == popup) return;
                DependencyObject source = e.OriginalSource as DependencyObject;
                if ((e.Source is TextBlock || e.Source is Border) && FindAncestor<TextBox>(source) == null && FindAncestor<Expander>(source) == null)
                    try { popup.DragMove(); } catch (InvalidOperationException) { }
            };
            WatchReminderClose(popup);
            return popup;
        }

        void Acknowledge()
        {
            DismissReminder();
            settings.PendingLongBreak = false;
            settings.ClearBreakDelayTracking();
            settings.ClearBreakPauseSnooze();
            AutoPrepareInheritedWork(); UpdateView(); Save();
            Feedback("提醒已确认，愿接下来也从容。", false);
        }

        void StartBreak(int minutes)
        {
            BeginBreakSession(minutes, IsLongBreakPlanned() && minutes >= settings.EffectiveLongBreakMinutes);
        }

        void BeginBreakSession(int minutes, bool isLongBreak)
        {
            StartRestChoice(minutes, isLongBreak, false);
        }

        void StartRestChoice(int minutes, bool isLongBreak, bool coach)
        {
            string movement=TakeMovement();
            CancelAutoBreakBuffer();
            DismissReminder();
            CancelInheritConfirmation();
            AutoPrepareInheritedWork();
            breakOverlayDismissedForSession = false;
            settings.BreakPauseRemindAtTicks = 0;
            settings.ClearBreakPauseSnooze();
            settings.PendingLongBreak = isLongBreak;
            breakPauseReminded = false;
            string label = isLongBreak ? "长休息 " : "休息 ";
            engine.StartCountdown(minutes * 60000.0, label + minutes + " 分钟", DateTime.UtcNow, true, isLongBreak);
            Feedback("已开始" + label + minutes + " 分钟。", false);
            UpdateView();
            if (coach)
            {
                BeginMovementSession(movement);
                OpenCoachRest(true);
            }
            else StartMovementBreak(movement);
            SyncBreakWindows(); Save();
        }

        void BreakAction()
        {
            CancelInheritConfirmation();
            if (engine.IsBreak && (engine.IsActive || engine.HasInterruptedWork)) { StartNextFocus(); return; }
            if (DelayedBreakCanStart) { BeginBreakSession(PlannedBreakMinutes(), IsLongBreakPlanned()); return; }
            if (OpenFocus && engine.CanTakeBreak)
            {
                bool due = settings.OpenFocusLongBreak && settings.EffectiveLongBreakInterval > 0;
                if(engine.FinishOpenFocus(DateTime.UtcNow))
                    BeginBreakSession(due ? settings.EffectiveLongBreakMinutes : settings.EffectiveAutoBreakMinutes, due);
                return;
            }
            int minutes = settings.EffectiveAutoBreakMinutes;
            if (!engine.CanTakeBreak) return;
            DateTime now = DateTime.UtcNow;
            if (engine.Tick(now)) { Complete(); return; }
            if (!engine.BeginImmediateBreak(minutes * 60000.0, "休息 " + minutes + " 分钟", now)) return;
            string movement=TakeMovement();
            AutoPrepareInheritedWork();
            breakOverlayDismissedForSession = false;
            settings.BreakPauseRemindAtTicks = 0;
            settings.ClearBreakPauseSnooze();
            breakPauseReminded = false;
            Feedback("已开始休息 " + minutes + " 分钟，原工作进度已保留。", false);
            UpdateView(); StartMovementBreak(movement); SyncBreakWindows(); RenderHistory(); Save();
        }

        void DelayBreak(int minutes)
        {
            if (!CanDelayBreak())
            {
                Feedback(BreakDelayNoticeText(), true);
                return;
            }
            bool preserveLongBreak = settings.PendingLongBreak || (engine.IsBreak && engine.IsLongBreak);
            CancelAutoBreakBuffer();
            DismissReminder();
            AutoPrepareInheritedWork();
            settings.PendingLongBreak = preserveLongBreak;
            settings.ClearBreakPauseSnooze();
            settings.BreakDelayCount++;
            settings.BreakDelayTotalMinutes += minutes;
            int max = settings.EffectiveBreakDelayMaxCount;
            string delayTask = minutes + " 分钟后" + (preserveLongBreak ? "长休息" : "休息") + "（已延 " + BreakDelayCountTag() + "）";
            engine.DelayBreak(minutes * 60000.0, delayTask, DateTime.UtcNow);
            SyncBreakWindows();
            string status = max > 0
                ? (settings.RemainingBreakDelays > 0
                    ? "好的，" + minutes + " 分钟后再提醒休息（本轮已延 " + settings.BreakDelayCount + "/" + max + " 次，累计 " + settings.BreakDelayTotalMinutes + " 分钟）。"
                    : "好的，" + minutes + " 分钟后再提醒休息（已是第 " + settings.BreakDelayCount + "/" + max + " 次延时，累计 " + settings.BreakDelayTotalMinutes + " 分钟）。")
                : "好的，" + minutes + " 分钟后再提醒休息（本轮已延 " + settings.BreakDelayCount + " 次，累计 " + settings.BreakDelayTotalMinutes + " 分钟）。";
            Feedback(status, false);
            UpdateView(); Save();
        }

        Grid ChoiceRow(int[] minutes, string contentFormat, string nameFormat, string tipFormat, bool primary, double height, Action<int> onPick)
        {
            Grid row = new Grid();
            for (int i = 0; i < minutes.Length; i++)
            {
                if (i > 0) row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(8) });
                row.ColumnDefinitions.Add(new ColumnDefinition());
            }
            for (int i = 0; i < minutes.Length; i++)
            {
                int choice = minutes[i];
                Button button = new Button { Content = String.Format(contentFormat, choice), Style = (Style)window.FindResource(primary ? "PrimaryButton" : "SoftButton"), Height = height, FontSize = minutes.Length > 3 ? 12 : 13, Padding = new Thickness(0) };
                System.Windows.Automation.AutomationProperties.SetName(button, String.Format(nameFormat, choice));
                if (tipFormat != null) button.ToolTip = String.Format(tipFormat, choice);
                Grid.SetColumn(button, i * 2); row.Children.Add(button);
                button.Click += delegate { onPick(choice); };
            }
            return row;
        }

        void StartNextFocus()
        {
            if (engine.HasInterruptedWork)
            {
                DismissReminder();
                settings.ClearBreakPauseSnooze();
                settings.ClearBreakDelayTracking();
                engine.ResumeInterruptedWork(DateTime.UtcNow);
                SyncBreakWindows();
                WorkWasStarted(DateTime.UtcNow);
                ShowTaskBetweenPages();
                Feedback("已从原来的进度继续工作。", false);
                UpdateView(); RenderHistory(); Save();
                return;
            }
            StartNewFocus();
        }

        void DismissReminder()
        {
            if (settings.PendingBreakOffer && eyes.Phase == EyeRestPhase.Joined) eyes.Release();
            CancelAutoBreakBuffer();
            Window old = reminder;
            reminder = null;
            settings.PendingReminder = false;
            settings.PendingBreakOffer = false;
            if (reminderRepeater != null) reminderRepeater.Stop();
            if (chime != null) chime.Stop();
            if (old != null) old.Close();
            NotifyWalkReminderActive(false);
        }

        void LoadChime()
        {
            if (chime != null) { chime.Stop(); chime.Dispose(); chime = null; }
            try
            {
                Stream wave = Assembly.GetExecutingAssembly().GetManifestResourceStream("Forestime." + ChimeFiles[settings.ChimeStyle]);
                chime = new SoundPlayer(wave);
                chime.Load();
            }
            catch { if (chime != null) chime.Dispose(); chime = null; }
        }

        void PlayChime()
        {
            if(MeetingQuiet || DateTime.UtcNow<quietExitAt)return;
            try { if (chime != null) chime.Play(); else SystemSounds.Asterisk.Play(); }
            catch { SystemSounds.Asterisk.Play(); }
        }

        void SetReminderPrompt(bool show)
        {
            C<StackPanel>("HistoryActions").Visibility = show ? Visibility.Collapsed : Visibility.Visible;
            C<StackPanel>("ClearRemindersPrompt").Visibility = show ? Visibility.Visible : Visibility.Collapsed;
        }

        void CancelReminderClear()
        {
            SetReminderPrompt(false);
            if (window.IsVisible) C<Button>("RequestClearReminders").Focus();
        }

        void RenderHistory()
        {
            SetReminderPrompt(false);
            StackPanel list = C<StackPanel>("HistoryList"); list.Children.Clear();
            bool stopwatch = engine.Mode == TimerMode.Stopwatch;
            C<TextBlock>("HistoryTitle").Text = stopwatch ? "计次记录" : "最近提醒";
            C<TextBlock>("HistoryCount").Text = stopwatch ? settings.Laps.Count + " 段" : settings.History.Count == 0 ? "" : "已保留 " + settings.History.Count + " 条";
            C<Button>("RequestClearReminders").Visibility = !stopwatch && settings.History.Count > 0 ? Visibility.Visible : Visibility.Collapsed;
            if ((stopwatch ? settings.Laps.Count : settings.History.Count) == 0)
            {
                list.Children.Add(new TextBlock { Text = stopwatch ? "开始后，点「计次」记下分段。" : "还没有提醒记录。", FontSize = 11, Foreground = Color("#7B8972"), LineHeight = 22, Margin = new Thickness(0, 2, 0, 0) });
                return;
            }
            if (stopwatch)
            {
                for (int i = settings.Laps.Count - 1; i >= 0; i--)
                {
                    Grid row = new Grid { Margin = new Thickness(0, 0, 4, 10) };
                    row.Children.Add(new TextBlock { Text = "第 " + (i + 1).ToString("00") + " 段", FontSize = 11, Foreground = Color("#8C9C7C") });
                    double segment = settings.Laps[i] - (i > 0 ? settings.Laps[i - 1] : 0);
                    row.Children.Add(new TextBlock { Text = "+" + Clock(segment, true) + "     " + Clock(settings.Laps[i], true), FontSize = 12, FontFamily = new FontFamily("Segoe UI"), Foreground = Color("#5F7954"), HorizontalAlignment = HorizontalAlignment.Right });
                    list.Children.Add(row);
                }
            }
            else
            {
                foreach (ReminderRecord record in settings.History.Take(5))
                {
                    StackPanel row = new StackPanel { Margin = new Thickness(0, 1, 0, 10) };
                    row.Children.Add(new TextBlock { Text = record.Task, ToolTip = record.Task, FontSize = 12, Foreground = Color("#738763"), TextTrimming = TextTrimming.CharacterEllipsis });
                    row.Children.Add(new TextBlock { Text = record.Detail + "  ·  " + record.Time, FontSize = 12, Foreground = Color("#A0AA92"), Margin = new Thickness(0, 3, 0, 0) });
                    list.Children.Add(row);
                }
            }
        }

        void HideToTray(long nextReminder = 0)
        {
            SetReminderPrompt(false);
            window.Hide();
            tray.BalloonTipTitle = LanguageEnglish ? "Forestime is in the tray" : "森时已收起到托盘";
            tray.BalloonTipText = engine.State == RunState.Running ? "计时仍在继续。双击托盘里的叶子图标，回到窗口。" : "双击托盘里的叶子图标，回到窗口。";
            tray.BalloonTipIcon = Forms.ToolTipIcon.Info;
            if (nextReminder > 0 && !settings.TrayReminderHintSeen)
            {
                tray.BalloonTipText = "已收起，" + LocalDue(new DateTime(nextReminder, DateTimeKind.Utc)) + " 的提醒仍会弹出。";
                settings.TrayReminderHintSeen = true;
            }
            tray.BalloonTipText=DisplayLanguage.Get(tray.BalloonTipText);
            if (desktopShown&&!MeetingQuiet) tray.ShowBalloonTip(3500);
        }

        void RequestExit()
        {
            if (engine.State == RunState.Running || settings.PendingReminder)
            {
                RestoreWindow();
                if (ToolPane.Ask(window, L("退出森时", "Exit Forestime"),
                    L("退出后，本次提醒将无法弹出。\n再次打开森时会恢复计时。现在退出吗？",
                      "The active reminder will not pop up while Forestime is closed.\nReopening Forestime resumes the timer. Exit now?"),
                    new[] { L("继续使用", "Stay"), L("退出", "Exit") }, 0) != 1) return;
            }
            Exit();
        }

        bool skipSaveOnExit;
        void Exit() { Exit(true); }
        void Exit(bool saveBeforeExit)
        {
            if (exiting) return;
            if(portableBusy){
                if(portablePane!=null)portablePane.Status.Text=L("迁移正在校验中。请处理完成后再退出或恢复。","Transfer in progress. Finish before exiting or restoring.");
                return;
            }
            exiting = true;
            if(saveBeforeExit)
            {
                while(!Save(store.Save) || (diaryDirty && !WriteDiary()))
                {
                    int answer = ToolPane.Ask(window,
                        L("退出前保存", "Save before exit"),
                        L("最后一次保存未完成。请检查磁盘空间和文件占用。", "The latest changes were not saved. Check disk space and file locks."),
                        new[] { L("重试保存", "Retry saving"), L("放弃修改并退出", "Exit without saving"), L("继续使用", "Stay") }, 0);
                    if (answer == 0) continue;
                    if (answer == 1) break;
                    exiting = false;
                    return;
                }
            }
            StopEyes();
            CloseWalk();
            if (ticker != null) ticker.Stop();
            if (reminderRepeater != null) reminderRepeater.Stop();
            if (reminder != null) { Window popup = reminder; reminder = null; popup.Close(); }
            CloseBreakOverlay();
            CloseBreakPauseBar();
            if (breakOptionsPane != null) breakOptionsPane.View.Close();
            if (miniAppearanceMenu != null) miniAppearanceMenu.Close();
            if (mini != null) { Window widget = mini; mini = null; widget.Close(); }
            tray.Visible = false;
            app.Shutdown();
        }

        void CaptureState(DateTime now)
        {
            settings.ReadingStep = CurrentReadingStep();
            RememberMiniIdea();
            engine.RecordWorkThrough(now);
            settings.Timer = engine.Snapshot();
            int number;
            if (Int32.TryParse(C<TextBox>("AlarmHoursBox").Text, out number) && number >= 0 && number < 24) settings.AlarmHour = number;
            if (Int32.TryParse(C<TextBox>("AlarmMinutesBox").Text, out number) && number >= 0 && number < 60) settings.AlarmMinute = number;
            if (mini != null && mini.IsVisible)
            {
                settings.MiniWidgetPositioned = true;
                settings.MiniWidgetLeft = MiniCardOpen ? miniCompactPosition.X : mini.Left;
                settings.MiniWidgetTop = MiniCardOpen ? miniCompactPosition.Y : mini.Top;
            }
        }
        void SavedCounters(DateTime now) { saves.Accept(now); }
        void SetStorageStatus(bool saved)
        {
            if (noteTextDirty)
            {
                C<TextBlock>("NoteSaveStatus").Text = saved ? "已保存" : "暂未保存，将重试";
                if (saved) noteTextDirty = false;
            }
            var location=reviewLog.Status;
            bool logOK = String.IsNullOrEmpty(location.Error);
            TextBlock label = C<TextBlock>("StorageLabel");
            label.Text = saved ? (logOK ? "●  记录已保存在本机" : "●  自动复盘日志待更新") : "●  设置暂时无法保存";
            label.Foreground = Color(saved && logOK ? "#99A38E" : "#AE7259");
            label.ToolTip = saved ? (logOK ? location.AutomaticPath : location.Error) : store.LastError;
            if (saved && homeStore != null && !String.IsNullOrEmpty(homeStore.WriteBlockReason))
            {
                label.Text = "●  林地存档暂时只读";
                label.Foreground = Color("#AE7259");
                label.ToolTip = homeStore.WriteBlockReason;
            }
            if (journal != null) journal.SetLogLocation(location.AutomaticPath, location.UsingFallback, location.Error);
        }
        void AutoSave(DateTime now)
        {
            if (skipSaveOnExit || exiting || store.WriteBlocked) return;
            if (saves.Begin(now))
            {
                var label=C<TextBlock>("StorageLabel");
                label.Text=L("●  正在保存…","●  Saving…");
                label.ToolTip=null;
            }
            else
            {
                SetStorageStatus(false);
            }
        }

        void CollectAutoSave(bool wait=false)
        {
            var saved=saves.Collect(DateTime.UtcNow,wait);
            if(saved.HasValue) SetStorageStatus(saved.Value);
        }

        void SavePreference()
        {
            if(initializing || skipSaveOnExit || exiting || disposed) return;
            AutoSave(DateTime.UtcNow);
        }

        string CleanLocalTemps()
        {
            CollectAutoSave(true);
            return reviewLog.ClearTemporaryFiles(settings.Cloud.PendingDiary);
        }

        void Save() { Save(store.Save); }

        bool Save(Func<SavedState, bool> writeState)
        {
            if (initializing || skipSaveOnExit) return false;
            bool saved = saves.Flush(writeState,DateTime.UtcNow);
            SetStorageStatus(saved);
            return saved;
        }

        public void Dispose()
        {
            if (disposed) return;
            StopEyes();
            store.WaitForSave();
            StopPlanDrafts();
            if(bandBookPane!=null)bandBookPane.View.Close();
            StopRestSpeech();
            disposed = true;
            DisposeSound();
            CloseWorkspaceTools();
            Microsoft.Win32.SystemEvents.UserPreferenceChanged -= OnSystemPreferenceChanged;
            CloseWalk();
            CancelCloud();
            if(diaryDirty && !skipSaveOnExit)WriteDiary();
            if(diaryPane!=null)diaryPane.View.Close();
            if(reminderPane!=null)reminderPane.View.Close();
            if(duePane!=null)duePane.View.Close();
            if(weeklyPane!=null)weeklyPane.View.Close();
            if (patternsPane != null) patternsPane.View.Close();
            if (planCheckPane != null) planCheckPane.View.Close();
            if (guidePane != null) guidePane.View.Close();
            if (breakOptionsPane != null) breakOptionsPane.View.Close();
            if (dismissRestEditor != null) dismissRestEditor();
            if (reminder != null) { Window popup = reminder; reminder = null; popup.Close(); }
            if (mini != null) { Window widget = mini; mini = null; widget.Close(); }
            CloseBreakOverlay();
            CloseBreakPauseBar();
            if(cloudPane!=null)cloudPane.View.Close();
            if (stickyDraftPane != null) stickyDraftPane.View.Close();
            foreach (var pane in new List<ToolPane>(ideaEditors.Values)) pane.View.Close();
            CancelDigestRequest();
            CancelKeyTest();
            if (planDesk != null) planDesk.Pane.View.Close();
            if (digestClient != null) digestClient.Dispose();
            if (digestWindow != null) digestWindow.Close();
            if (ticker != null) ticker.Stop();
            if (reminderRepeater != null) reminderRepeater.Stop();
            if (mottoEditor != null) mottoEditor.View.Close();
            if (appearancePane != null) appearancePane.View.Close();
            if (miniAppearanceMenu != null) { miniAppearanceMenu.Dispose(); miniAppearanceMenu = null; }
            if (tray != null) { tray.Visible = false; tray.Dispose(); }
            if (chime != null) chime.Dispose();
        }
    }
}
