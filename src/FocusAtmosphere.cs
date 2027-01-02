// SPDX-License-Identifier: MPL-2.0
using System;
using System.Globalization;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Threading;
using Forms=System.Windows.Forms;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        // 林地和专注播放共用素材，专注只使用无画布的本地音频页。
        IWalkSurface deskPlayer;
        Grid deskAudioRoot;
        int deskGeneration;
        string lastMix,lastFocusSoundSession;
        bool deskReady,listenNow,muteCurrentFocus,audioBlocked,desktopQuiet,holdingBell,quietAuto,diaryWasVisible,skipCurrentFullscreen;
        DateTime lastQuietSample,deskIdleSince,loadingSoundSince,quietExitAt;
        ToolPane soundDesk;
        Action refreshSoundPane;
        Forms.ToolStripMenuItem miniSound,miniQuiet,trayQuiet;
        int SoundPreset { get { return settings.DeskAudioPreset>=1&&settings.DeskAudioPreset<=5?settings.DeskAudioPreset:3; } }
        int SoundLevel { get { return settings.DeskAudioVolume>=1&&settings.DeskAudioVolume<=100?settings.DeskAudioVolume:30; } }
        bool MeetingQuiet { get {return desktopQuiet;} }
        bool ManualQuiet {get{return settings.MeetingUntil>DateTime.UtcNow.Ticks;}}
        string[] AmbientNames { get {return LanguageEnglish?
            new[]{"Morning woods","Running water","Rain at the window","Hearth","Woodland piano"}:
            new[]{"林间清晨","溪水潺潺","雨落窗前","围炉小憩","林间轻琴"};} }
        bool SoundRequested { get {return listenNow||(!muteCurrentFocus&&settings.ForestAudioDuringFocus&&engine.IsWorking&&work.Category!=WorkStatistics.Untracked);} }

        void InitAtmosphere()
        {
            C<Button>("DeskAudio").Click+=delegate{OpenSoundDesk();};
            C<Button>("DeskQuiet").Click+=delegate{ToggleMeetingQuiet();};
            if(settings.MeetingUntil>DateTime.UtcNow.AddDays(1).Ticks)settings.MeetingUntil=0;
            UpdateAtmosphereLabels();
        }

        void UpdateAtmosphereLabels()
        {
            string switchLabel=MeetingQuiet ? L("退出免打扰","End quiet hour"):L("安静 1 小时","Quiet for an hour");
            var q=C<Button>("DeskQuiet");
            q.Content=desktopQuiet?L("免打扰中","Quiet on"):L("安静","Quiet");
            q.ToolTip=switchLabel+L(" · 只影响森时"," · Forestime only");
            if(miniQuiet!=null)miniQuiet.Text=switchLabel;
            if(trayQuiet!=null)trayQuiet.Text=switchLabel;
            if(miniSound!=null)miniSound.Text=SoundRequested?L("停止声景","Stop ambience"):L("播放专注声景","Play ambience");
            var b=C<Button>("DeskAudio");
            b.Content=deskReady&&SoundRequested&&!desktopQuiet?L("声景 · 开","Sound on"):L("声景","Sounds");
            b.ToolTip=L("专注声景与会议免打扰","Focus sounds & quiet time")+" · "+AmbientNames[SoundPreset-1];
            if(refreshSoundPane!=null)refreshSoundPane();
        }

        void ToggleMeetingQuiet(){SetQuiet(MeetingQuiet?0:60);}

        void SetQuiet(int minutes)
        {
            skipCurrentFullscreen=minutes<=0&&quietAuto;
            settings.MeetingUntil=minutes<=0?0:DateTime.UtcNow.AddMinutes(minutes).Ticks;
            lastQuietSample=DateTime.MinValue;
            AtmosphereTick(DateTime.UtcNow);UpdateAtmosphereLabels();SavePreference();
        }
        void AtmosphereTick(DateTime now)
        {
            if(disposed||exiting)return;
            if(lastFocusSoundSession!=engine.WorkSessionId){
                lastFocusSoundSession=engine.WorkSessionId;
                muteCurrentFocus=false;
            }
            if(now<lastQuietSample || (now-lastQuietSample).TotalMilliseconds>=450){
                lastQuietSample=now;
                if(settings.MeetingUntil>0&&settings.MeetingUntil<=now.Ticks){settings.MeetingUntil=0;dirty=true;}
                bool was=quietAuto;
                quietAuto=false;
                if(settings.QuietFullscreen&&desktopShown&&PresentTool==null){
                    try{quietAuto=EyeRestDevice.CoversScreen(true)&&!OwnForeground();}
                    catch(System.Runtime.InteropServices.ExternalException){quietAuto=was;}
                }
                if(!quietAuto)skipCurrentFullscreen=false;
                var next=quietAuto&&!skipCurrentFullscreen||settings.MeetingUntil>now.Ticks;
                if(next!=desktopQuiet){
                    desktopQuiet=next;
                    if(next)BeginDesktopQuiet();
                    else EndDesktopQuiet(now);
                    UpdateAtmosphereLabels();
                }else if(was!=quietAuto)UpdateAtmosphereLabels();
            }
            SyncDeskSound(now);
        }

        [System.Runtime.InteropServices.DllImport("user32.dll",EntryPoint="GetForegroundWindow")]
        static extern IntPtr QuietForeground();
        [System.Runtime.InteropServices.DllImport("user32.dll",EntryPoint="GetWindowThreadProcessId")]
        static extern uint QuietProcess(IntPtr windowHandle,out uint process);
        static readonly int appPid=System.Diagnostics.Process.GetCurrentProcess().Id;
        static bool OwnForeground(){uint owner;return QuietProcess(QuietForeground(),out owner)!=0&&owner==(uint)appPid;}

        void BeginDesktopQuiet()
        {
            if(reminderRepeater!=null)reminderRepeater.Stop();
            if(chime!=null)chime.Stop();
            if(eyeChime!=null)eyeChime.Stop();
            CancelVoicePreview();
            if(sageConversation!=null&&sageConversation.HasVoiceOperation)sageConversation.Interrupt();
            if(restSpeech!=null)restSpeech.Stop();
            CloseEyeCard();
            if(walk!=null&&walk.Surface!=null)walk.Surface.Silence(true);
            if(reminder!=null||autoBreakDueUtc.HasValue){
                CancelAutoBreakBuffer();
                holdingBell=settings.PendingReminder;
                if(reminder!=null&&reminder.IsVisible)reminder.Hide();
            }
            if(duePane!=null)duePane.View.Hide();
            diaryWasVisible=diaryPane!=null&&diaryPane.View.IsVisible;
            if(diaryWasVisible)diaryPane.View.Hide();
            if(!BreakRestEditorOpen)CloseBreakOverlay();
            CloseBreakPauseBar();
        }
        void EndDesktopQuiet(DateTime now)
        {
            quietExitAt=now.AddSeconds(3);
            if(walk!=null&&walk.Surface!=null)WalkVisibility(walk);
            if(holdingBell&&settings.PendingReminder&&engine.State==RunState.Completed){
                if(reminder==null){NotifyWalkReminderActive(true);PresentReminder(settings.PendingBreakOffer,true);}
                else if(PresentTool==null){reminder.ShowActivated=false;reminder.Show();}
            }
            holdingBell=false;
            if(engine.IsBreak&&engine.IsActive)SyncBreakWindows();
            ExtraReminderTick(now);
            ResumeHeldDiary();
        }

        void ResumeHeldDiary()
        {
            if(!diaryWasVisible||MeetingQuiet||disposed||exiting)return;
            if(diaryPane==null||diaryPane.View.IsVisible){diaryWasVisible=false;return;}
            if(reminder!=null||duePane!=null||settings.PendingReminder)return;
            diaryWasVisible=false;
            ShowTool(diaryPane,true);
        }

        void ToggleAmbience()
        {
            if(SoundRequested&&!audioBlocked){listenNow=false;muteCurrentFocus=true;}
            else{muteCurrentFocus=false;listenNow=true;}
            audioBlocked=false;SyncDeskSound(DateTime.UtcNow);UpdateAtmosphereLabels();SavePreference();
        }
        void PlayRain()
        {
            settings.DeskAudioPreset=3;audioBlocked=false;muteCurrentFocus=false;listenNow=true;
            SyncDeskSound(DateTime.UtcNow);UpdateAtmosphereLabels();SavePreference();
        }
        void DisposeSound()
        {
            deskGeneration++;
            var p=deskPlayer;deskPlayer=null;deskReady=false;lastMix=null;deskIdleSince=DateTime.MinValue;
            if(p!=null){p.Silence(true);p.Dispose();}
            if(deskAudioRoot!=null)C<Grid>("ShellBody").Children.Remove(deskAudioRoot);
            deskAudioRoot=null;
        }
        void SoundFailed(int version)
        {
            if(version!=deskGeneration||disposed||exiting)return;
            audioBlocked=true;listenNow=false;DisposeSound();UpdateAtmosphereLabels();
            Feedback(L("未能播放声景。请在声景面板重试，计时不受影响。","Ambience unavailable. Retry from Sounds. Your timer is still running."),true);
        }
        async void LoadSound(DateTime now)
        {
            int version=++deskGeneration;
            loadingSoundSince=now;
            try{
                deskAudioRoot=new Grid{IsHitTestVisible=false,Focusable=false,Width=1,Height=1,Visibility=Visibility.Hidden};
                C<Grid>("ShellBody").Children.Add(deskAudioRoot);
                deskPlayer=WalkRuntime.CreateSound(deskAudioRoot,store.DirectoryPath,s=>Dispatch(delegate{
                    if(version!=deskGeneration||disposed||exiting)return;
                    if(s=="sound-ready"){deskReady=true;SyncDeskSound(DateTime.UtcNow);UpdateAtmosphereLabels();}
                    if(s=="sound-error")SoundFailed(version);
                }),err=>Dispatch(()=>SoundFailed(version)));
                await deskPlayer.Start(store.DirectoryPath);
            }catch(Exception ex){if(version==deskGeneration){store.Log(ex);SoundFailed(version);}}
        }
        void SyncDeskSound(DateTime now)
        {
            bool requested=SoundRequested&&!audioBlocked;
            bool play=requested&&!desktopQuiet&&walk==null;
            if(deskPlayer==null){
                if(play&&desktopShown&&window.IsLoaded&&PresentTool==null&&!disposed&&!exiting)LoadSound(now);
                return;
            }
            if(!play){
                if(deskIdleSince==DateTime.MinValue)deskIdleSince=now;
                if((now-deskIdleSince).TotalSeconds>(requested?10:1)){
                    DisposeSound();UpdateAtmosphereLabels();return;
                }
            }else deskIdleSince=DateTime.MinValue;
            if(!deskReady){if(now>loadingSoundSince.AddSeconds(18))SoundFailed(deskGeneration);return;}
            bool lower=reminder!=null||duePane!=null||settings.PendingReminder||diaryPane!=null||eyes!=null&&eyes.Running;
            int mask=(play?1:0)|(lower?2:0)|(SoundPreset<<2)|(SoundLevel<<6);
            string key=mask.ToString(CultureInfo.InvariantCulture);
            if(lastMix==key)return;
            lastMix=key;
            deskPlayer.Silence(desktopQuiet||walk!=null);
            deskPlayer.Post("{\"kind\":\"mix\",\"preset\":"+SoundPreset+",\"volume\":"+SoundLevel+
                ",\"lower\":"+(lower?"true":"false")+",\"play\":"+(play?"true":"false")+"}");
            UpdateAtmosphereLabels();
        }

        void OpenSoundDesk()
        {
            if(soundDesk!=null){ShowTool(soundDesk,false);return;}
            var pane=soundDesk=new ToolPane(window,L("专注声景与免打扰","Focus sounds & quiet time"),462,520);
            var body=pane.Body;
            body.Children.Add(ToolPane.Label(L("听一会儿","Listen"),true));
            var row=ToolPane.Row(body);
            var choose=ToolPane.Choices(row,L("自然声景","Soundscape"),AmbientNames,SoundPreset-1);
            choose.Width=176;choose.Name="AmbientPreset";
            Button start=pane.Button(row,"",ToggleAmbience,true);start.Name="AmbientToggle";
            var level=ToolPane.Label("",false);body.Children.Add(level);
            var slider=new Slider{Name="AmbientLevel",Minimum=1,Maximum=100,Value=SoundLevel,
                TickFrequency=1,IsSnapToTickEnabled=true,Margin=new Thickness(0,6,8,4)};
            AutomationProperties.SetName(slider,L("声景音量","Ambience volume"));
            body.Children.Add(slider);
            var focus=ToolPane.Check(body,L("开始工作时自动播放，暂停或休息时淡出","Play during focus, fade on pause or break"),settings.ForestAudioDuringFocus);
            focus.Name="AmbientAuto";
            body.Children.Add(ToolPane.Label(L("安静开会","Quiet time"),true));
            var quiet=ToolPane.Check(body,L("其他应用全屏时自动免打扰","Quiet while another app is full screen"),settings.QuietFullscreen);
            quiet.Name="AutoQuiet";
            var note=ToolPane.Label(L("计时照常。暂缓弹窗、铃声和语音，结束后集中查看。窗口会议可手动开启。","Timers keep running. Popups and sounds wait. Use manual quiet time for windowed meetings."),false);
            body.Children.Add(note);
            var row2=ToolPane.Row(body);
            pane.Button(row2,L("安静 30 分钟","Quiet 30 min"),()=>SetQuiet(30),false);
            pane.Button(row2,L("安静 1 小时","Quiet 1 hour"),()=>SetQuiet(60),false);
            pane.Button(row2,L("恢复提示","Resume alerts"),delegate{SetQuiet(0);},false);
            pane.Button(pane.Actions,L("完成","Done"),pane.View.Close,true);
            refreshSoundPane=delegate{
                start.Content=SoundRequested&&!audioBlocked?L("停止声景","Stop"):L("播放声景","Play");
                focus.IsChecked=settings.ForestAudioDuringFocus;
                level.Text=L("声景音量   ","Volume   ")+SoundLevel+"%";
                pane.Status.Text=desktopQuiet?(ManualQuiet?L("安静至 ","Quiet until ")+new DateTime(settings.MeetingUntil,DateTimeKind.Utc).ToLocalTime().ToString("HH:mm"):L("全屏免打扰","Full screen quiet")):
                    audioBlocked?L("暂时无法播放，请重试。","Cannot play. Try again."):walk!=null?L("进入漫步或跟练时，专注声景会让出声音。","Walk and coaching take over audio."):
                    SoundRequested?(deskReady?L("正在播放 · ","Playing · ")+AmbientNames[SoundPreset-1]:L("正在准备声景…","Preparing sounds…")):L("本机播放，无需打开三维森林。","Local playback. No 3D scene needed.");
            };
            choose.SelectionChanged+=delegate{if(choose.SelectedIndex>=0){settings.DeskAudioPreset=choose.SelectedIndex+1;SyncDeskSound(DateTime.UtcNow);SavePreference();}};
            slider.ValueChanged+=delegate{settings.DeskAudioVolume=(int)slider.Value;SyncDeskSound(DateTime.UtcNow);refreshSoundPane();SavePreference();};
            focus.Click+=delegate{settings.ForestAudioDuringFocus=focus.IsChecked==true;audioBlocked=false;listenNow=false;muteCurrentFocus=false;SyncDeskSound(DateTime.UtcNow);UpdateAtmosphereLabels();SavePreference();};
            quiet.Click+=delegate{settings.QuietFullscreen=quiet.IsChecked==true;lastQuietSample=DateTime.MinValue;AtmosphereTick(DateTime.UtcNow);SavePreference();};
            pane.View.Closed+=delegate{refreshSoundPane=null;soundDesk=null;};
            EnableDialogEscapeClose(pane);refreshSoundPane();ShowTool(pane,false);
        }
    }
}
