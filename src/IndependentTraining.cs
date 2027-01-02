// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Automation;
using System.Windows.Media;

namespace Forestime
{
    // A trial uses this clock only. Nothing enters TimerEngine, WorkStatistics or the reminder history.
    internal sealed class TrainingLimit
    {
        readonly Func<int> ticks;
        readonly long total;
        int first;
        internal bool Started { get; private set; }
        internal long Total { get {return total;} }
        internal TrainingLimit(int minutes, Func<int> source)
        {
            if(minutes!=10 && minutes!=15 && minutes!=25)throw new ArgumentOutOfRangeException("minutes");
            total=minutes*60000L;ticks=source;
        }
        internal void Begin(){if(Started)return;first=ticks();Started=true;}
        internal long Left
        {
            get {return Started ? Math.Max(0L,total-unchecked((uint)(ticks()-first))) : total;}
        }
    }

    public sealed partial class DesktopController
    {
        ToolPane trainingPane;
        TrainingLimit training;
        internal Func<int> TrainingNow {get;set;}
        bool TrainingOpen {get {return training!=null&&walk!=null&&walk.InTraining;}}
        bool TrainingAvailable {get{return coachHost.TrainingEnabled && Projects.Flags.CoachEnabled;}}
        bool MainClockBusy {get{return engine.IsActive||engine.HasInterruptedWork||settings.PendingReminder||reminder!=null;}}
        long ExerciseLeft(DateTime utc)
        {
            if(TrainingOpen)return training.Left;
            return engine.IsBreak && engine.IsActive?(long)Math.Round(engine.Remaining(utc)):0L;
        }
        string TrainingTitle {get{return L("森时  ·  独立训练","Forestime  ·  Training");}}
        FrameworkElement TrainingScene()
        {
            // A quiet, lightweight header. The coach and the forest are not loaded on this page.
            var art=new DrawingGroup();
            Func<string,Brush> paint=hex=>new SolidColorBrush((System.Windows.Media.Color)System.Windows.Media.ColorConverter.ConvertFromString(hex));
            using(var c=art.Open()){
                c.DrawRectangle(new LinearGradientBrush(System.Windows.Media.Color.FromRgb(184,218,213),System.Windows.Media.Color.FromRgb(253,229,188),90),null,new Rect(0,0,184,106));
                c.DrawEllipse(paint("#FFF7CF"),null,new Point(118,26),16,16);
                c.DrawGeometry(paint("#9AB8A7"),null,Geometry.Parse("M0,52 L32,31 57,47 83,22 124,51 161,24 184,36 184,75 0,75Z"));
                c.DrawGeometry(paint("#678D7B"),null,Geometry.Parse("M0,63 L20,47 63,59 104,38 146,58 184,42 184,80 0,80Z"));
                c.DrawRectangle(paint("#86B6A6"),null,new Rect(0,69,184,37));
                foreach(var i in new[]{0,1,2,3,4,5,6})c.DrawLine(new Pen(paint("#FCE9C4"),1),new Point(105+i%3*6,72+i*4),new Point(128+i%4*4,72+i*4));
                foreach(var x in new[]{4,13,27,37,57,64,150,167,179}){
                    var tree=paint(x%2==0?"#3D6654":"#527A63");
                    double h=26+(x*11)%28;
                    c.DrawRectangle(tree,null,new Rect(x-1,57,2,25));
                    for(int i=0;i<3;i++){
                        double y=77-i*h*.22,w=12-i*2;
                        var path=new StreamGeometry();
                        using(var a=path.Open()){
                            a.BeginFigure(new Point(x-w,y),true,true);
                            a.LineTo(new Point(x,y-.55*h),true,false);
                            a.LineTo(new Point(x+w,y),true,false);
                        }
                        c.DrawGeometry(tree,null,path);
                    }
                }
                c.DrawGeometry(paint("#305544"),null,Geometry.Parse("M0,79 Q26,71 55,78 Q105,83 101,106 L0,106Z M184,75 Q144,80 137,106 L184,106Z"));
                c.DrawRectangle(paint("#A3724A"),null,new Rect(43,57,26,22));
                c.DrawRectangle(paint("#FFE2AA"),null,new Rect(48,62,7,8));
                c.DrawRectangle(paint("#654C3E"),null,new Rect(58,63,7,16));
                c.DrawGeometry(paint("#6D4837"),null,Geometry.Parse("M37,58 L56,43 75,58Z"));
            }
            art.Freeze();
            return new Border{Width=136,Height=84,CornerRadius=new CornerRadius(9),Margin=new Thickness(10,0,0,0),
                Background=new ImageBrush(new DrawingImage(art)){Stretch=Stretch.UniformToFill}};
        }
        void WireTraining()
        {
            var trainingEntry=C<Button>("TrainingEntry");
            trainingEntry.Click+=delegate{OpenTraining();};
            trainingEntry.Visibility=coachHost.TrainingEnabled?Visibility.Visible:Visibility.Collapsed;
        }
        void OpenTraining()
        {
            if(exiting||disposed||!MayPresent)return;
            if(TrainingOpen){
                if(walk.View.WindowState==WindowState.Minimized)walk.View.WindowState=WindowState.Normal;
                if(PresentTool==null&&desktopShown)walk.View.Activate();
                return;
            }
            if(!TrainingAvailable){
                Feedback(L("当前未开放跟练，仍可查看弹力带手册。","Exercise is unavailable. The band guide is still accessible."),false);
                OpenBandBook(window);return;
            }
            if(engine.IsActive&&engine.IsBreak){OpenCoachRest(true);return;}
            if(CanPickMovement()){BrowseNextMovement();return;}
            if(trainingPane!=null){ShowTool(trainingPane,false);return;}
            var pane=trainingPane=new ToolPane(window,L("独立训练","Independent training"),555,LanguageEnglish?615:556);
            pane.View.Name="TrainingStarter";
            pane.View.Closed+=delegate{if(trainingPane==pane)trainingPane=null;};
            var intro=new StackPanel();
            var lead=ToolPane.Label(L("按自己的节奏，动一动。","Move at your own pace"),true);
            lead.FontSize=16;intro.Children.Add(lead);
            intro.Children.Add(ToolPane.Label(L("练习和计时分开。编排不扣时，开始第一项准备才计时。","Plan at leisure. The training clock starts when you prepare the first exercise."),false));
            var banner=new DockPanel();
            var art=TrainingScene();DockPanel.SetDock(art,Dock.Right);banner.Children.Add(art);banner.Children.Add(intro);
            pane.Body.Children.Add(new Border{Child=banner,Background=UiTheme.Get("Soft"),CornerRadius=new CornerRadius(12),Padding=new Thickness(13,10,10,10),Margin=new Thickness(0,4,0,12)});
            banner.SizeChanged+=delegate{art.Visibility=banner.ActualWidth<365?Visibility.Collapsed:Visibility.Visible;};
            pane.Body.Children.Add(ToolPane.Label(L("这次最多练多久？","Time available"),true));
            int selected=15;
            var idea=ToolPane.Label("",true);idea.Name="TrainingSuggestion";
            var options=new UniformGrid{Rows=1,Columns=3,Margin=new Thickness(-3,4,-3,8)};
            var start=pane.Button(pane.Actions,"",delegate{
                if(trainingPane!=pane)return;
                if(MainClockBusy||!TrainingAvailable||walk!=null||MovementHold()!=""){
                    pane.Status.Text=L("请先处理当前计时、漫步或提示，再开始训练。","Finish the timer, walk or prompt before opening a session.");return;
                }
                pane.View.Close();StartTraining(selected);
            },true);
            start.Name="TrainingOpen";
            Action refresh=delegate{
                foreach(Button b in options.Children){
                    bool current=(int)b.Tag==selected;
                    b.Style=(Style)window.FindResource(current?"PrimaryButton":"SoftButton");
                    AutomationProperties.SetItemStatus(b,current?L("已选","Selected"):"");
                }
                start.Content=L("编排课程 · "+selected+" 分钟","Plan session · "+selected+" min");
                idea.Text=selected==10?L("例如，预留 8 分 31 秒练一遍八段锦。","Try full Baduanjin with an 8:31 time allowance."):
                    selected==15?L("从「舒展与静心」开始，或换成喜欢的组合。","Try Move and settle or make your own routine."):
                    L("试试「林间慢练」，分组安排动作和间歇。","Try Unhurried movement with rest between sets.");
            };
            foreach(int length in new[]{10,15,25}){
                int n=length;
                var b=new Button{Name="Training"+length,Tag=length,Content=length+L(" 分钟"," min"),
                    Padding=new Thickness(7,14,7,14),Margin=new Thickness(3,0,3,0),FontSize=15};
                b.Click+=delegate{selected=n;refresh();};
                options.Children.Add(b);
            }
            refresh();
            pane.Body.Children.Add(options);
            pane.Body.Children.Add(idea);
            var detail=ToolPane.Label(L("可选现有课程，也能自选动作、组数和间歇。暂停示范时，训练总时钟仍会继续。","Pick a template or build your own set. Pausing a demo does not stop the session clock."),false);
            detail.LineHeight=21;pane.Body.Children.Add(detail);
            var rule=ToolPane.Label(L("不增加工时、休息时长或树木。关窗或开始主计时就结束训练，独立提醒照常生效。","No work, rest time or trees are logged. Closing or starting a timer ends training. Reminders remain active."),false);
            rule.LineHeight=20;pane.Body.Children.Add(rule);
            var extra=ToolPane.Row(pane.Body);
            pane.Button(extra,L("运动档案与日历","Journal"),OpenActivityPage,false).Name="TrainingHistory";
            pane.Button(extra,L("私人教练","Coach"),delegate{OpenPersonalCoach(DateTime.Today);},false).Name="TrainingCoach";
            pane.Button(extra,L("训练计划","Schedule"),GoActivityPlans,false).Name="TrainingSchedule";
            pane.Button(extra,L("弹力带手册","Band guide"),delegate{OpenBandBook(pane.View);},false).Name="TrainingBand";
            pane.Button(extra,L("文字动作卡","Text cards"),OpenMovementCards,false).Name="TrainingCards";
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            if(MainClockBusy||walk!=null||MovementHold()!="")pane.Status.Text=L("请先结束计时、漫步或处理提醒。","Finish your current activity or reminder first.");
            ShowTool(pane,false);
        }
        ToolPane movementCards;
        void OpenMovementCards()
        {
            if(!coachHost.TrainingEnabled||!MayPresent||disposed||exiting)return;
            if(movementCards!=null){ShowTool(movementCards,false);return;}
            var pane=movementCards=new ToolPane(window,L("文字动作卡","Movement cards"),590,596);
            pane.View.Name="MovementCards";
            EnableDialogEscapeClose(pane);
            pane.View.Closed+=delegate{if(movementCards==pane)movementCards=null;};
            var menu=coachHost.Clips.Where(x=>MovementIndex.ContainsKey(x.ClipId)&&x.ReviewStatus!=CoachReviewStatus.Rejected)
                .OrderBy(x=>MovementIndex[x.ClipId][1],StringComparer.Ordinal).ThenBy(x=>x.ClipId,StringComparer.Ordinal).ToArray();
            if(menu.Length==0){pane.View.Close();return;}
            int first=Array.FindIndex(menu,c=>c.ClipId=="stand-shoulder-rolls");
            var list=ToolPane.Choices(pane.Body,L("选择动作","Exercise"),menu.Select(x=>MovementName(x)).ToArray(),Math.Max(0,first));
            list.Name="CardMovement";
            var panel=new StackPanel{Margin=new Thickness(0,12,0,4)};
            pane.Body.Children.Add(panel);
            Action draw=delegate{
                if(list.SelectedIndex<0||list.SelectedIndex>=menu.Length)return;
                var clip=menu[list.SelectedIndex];
                string id=clip.ClipId;
                string key="coach-tip-"+(id=="baduanjin-full"?"baduanjin":id.StartsWith("standing-pole")?"standing-pole":id);
                panel.Children.Clear();
                var box=MovementPanel(panel,"Soft",new Thickness(14,9,14,11),new Thickness(0,0,0,9));
                box.Children.Add(MovementText(MovementName(clip),17,"Ink",true));
                box.Children.Add(MovementText(MovementIndex[id][LanguageEnglish?3:2],13,"Muted"));
                panel.Children.Add(MovementText(L("示范中的口令","Cues from the demo"),14,"Ink",true));
                for(int i=1;i<=32;i++){
                    string cue=CoachGuidance.TextFor(key+(i==1?"":"-"+i),LanguageEnglish);
                    if(!String.IsNullOrEmpty(cue))panel.Children.Add(MovementText((id=="tai-chi-24"?(i==1?L("准备","Prep"):(i-1).ToString("00")):i.ToString("00"))+"    "+cue,14,"Text"));
                }
                if(id.StartsWith("band-"))pane.Button(panel,L("查看弹力带手册","Band guide"),delegate{OpenBandBook(pane.View);},false);
                panel.Children.Add(MovementText(L("仅供查阅短句。请先核对现场条件和器材，不熟悉的动作请先看完整示范。","A quick reference. Check your surroundings and equipment. Watch a full demonstration before trying unfamiliar movements."),12,"Muted"));
            };
            list.SelectionChanged+=delegate{draw();};draw();
            pane.Button(pane.Actions,L("手机互通","Phone workouts"),OpenTrainingTransfer,false);
            pane.Button(pane.Actions,L("运动档案","Journal"),OpenActivityPage,false);
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
            pane.Status.Text=L("离线文字 · 不播放、不计时、不自动记录。","Offline text only. No playback, timer or automatic logging.");
            ShowTool(pane,false);
        }
        void StartTraining(int minutes)
        {
            if(MainClockBusy||training!=null||walk!=null||!TrainingAvailable||!MayPresent||disposed||exiting||MovementHold()!="")return;
            training=new TrainingLimit(minutes,TrainingNow??(()=>Environment.TickCount));
            coachHost.BeginRestSession(training.Total);
            coachHost.Independent=true;
            PrepareActivityCourse(false);
            coachHost.ActiveSurface=BreakSurface.Coach;
            SyncCoachVoice(Speech.Choices);
            try{OpenWalkCore(false,BreakSurface.Coach,null,null,false);}
            finally{if(!TrainingOpen)EndTraining();}
        }
        void EndTraining()
        {
            if(training==null)return;
            training=null;
            QuietCoachForNotice();speechLesson=false;lessonSaid.Clear();
            if(coachHost.Independent)coachHost.EndRestSession();
        }
        void MarkTrainingStarted(WalkSession session)
        {
            if(session!=walk||!session.InTraining||!TrainingOpen||training.Started)return;
            if(!coachHost.Preparing&&coachHost.ActiveClipId==null)return;
            training.Begin();coachHost.IndependentStarted=true;
        }
        bool TrainingReady()
        {
            if(!TrainingOpen)return false;
            bool ended=training.Left<=0;
            if(!ended&&!MainClockBusy&&TrainingAvailable&&coachHost.Independent)return true;
            if(ended&&walk.Ready)PostWalk(walk,coachHost.BuildClockMessage(
                 L("训练结束","Session ended"),true,false,LocalFiles.Day(DateTime.Today),"00:00",0,0,training.Total,true));
            CloseWalk();
            if(!disposed&&!exiting)Feedback(ended?L("训练时间到，已结束示范。","Time is up. Training ended."):
                L("独立训练已停止，主计时保持原状。","Training stopped. Your timer is unchanged."),false);
            return false;
        }
        void TickTraining()
        {
            if(trainingPane!=null && (MainClockBusy||walk!=null||!TrainingAvailable))trainingPane.View.Close();
            if(!TrainingOpen||!TrainingReady())return;
            SyncMovementHold();
        }
        void SendTrainingClock(WalkSession s)
        {
            if(!TrainingReady() || !s.Ready || s.Failed || s.View.WindowState==WindowState.Minimized)return;
            SyncMovementHold();
            long left=training.Left;
            string time=Clock(left,false);
            s.View.Title=TrainingTitle+(training.Started?"  ·  "+time:L("  ·  选课中","  ·  Planning"));
            PostWalk(s,coachHost.BuildClockMessage(training.Started?L("训练剩余","Remaining"):L("训练上限","Session limit"),
                true,false,LocalFiles.Day(DateTime.Today),time,0,left,training.Total,false));
        }
    }
}
