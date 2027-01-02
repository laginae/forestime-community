// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using Forestime;

static partial class JournalOffscreenTests
{
    static Button PlanButton(Window w,string name,string id=null)
    {
        Layout(w);
        return In<Button>(w).First(b=>b.Name==name&&(id==null || Object.Equals(b.Tag,id)));
    }

    static void PlannerWindows(Application app,string output)
    {
        var initial=new SavedState{SoundEnabled=false,HideDiaryPrompt=true,StartOnPlans=true,AutoBreak=false,DisableWorkInheritance=true};
        initial.Notebook.Enabled=true;
        bool dup;
        var project=initial.EnsureProjectBook().CreateProject("山林观察",2,0,out dup);
        var today=DateTime.Today;
        string first=null;
        for(int i=0;i<8;i++)
        {
            var plan=new ScheduledPlan {Title=new[]{"核对图表与采样日期","撰写观察报告","整理野外笔记","翻阅研究资料","定稿与提交","冬季观察计划","更新数据索引","明年研究方向"}[i],

                Estimate=i==4?(decimal?)null:50+i*10, Category=3, SessionMinutes=35, ProjectId=project.Id,
                Priority=i==0,Milestone=i==4, Scale=i==5?PlanScale.Month:PlanScale.Day};
            if(i==0)first=plan.Id;
            if(i==1)plan.Requires=first;
            if(i==3)plan.Completed=today.ToString("yyyy-MM-dd");
            var day=today.AddDays(i==6?-4:i==7?9:i==4?4:0);
            plan.Schedule(i==1||i==5?day.AddDays(-2):day,day.AddDays(i==1?2:i==5?15:0));
            if(i==1)plan.Schedule(day,day.AddDays(3));
            initial.Planner.Put(plan);
        }
        string dir=Path.Combine(output,"plan-test");
        WithController(app,dir,initial,delegate(DesktopController owner,Window main,StateStore store){
            var shown=new List<Window>();QuietPresenter(owner,shown);
            Check(E<RadioButton>(main,"PlannerNav").IsChecked==true,"new home on idle");
            Render(main,Path.Combine(output,"plans.png"));
            main.Width=960;main.Height=770;
            Render(main,Path.Combine(output,"small.png"));
            Click(PlanButton(main,"PlanEdit",first));
            var edit=shown.Last();
            In<TextBox>(edit).Single(b=>b.Name=="ScheduleSteps").Text="核对坐标轴\n检查图例";
            In<TextBox>(edit).Single(b=>b.Name=="ScheduleEstimate").Text="3番茄";
            Render(edit,Path.Combine(output,"editor.png"));
            Click(PlanButton(edit,"ScheduleSave"));
            var state=store.Load();
            Check(state.Planner.Find(first).Estimate==75&&state.Planner.Find(first).Lines.Count==2,"edit estimate and steps");
            Click(PlanButton(main,"PlanStart",first));
            state=store.Load();
            var active=state.Notebook.Active;
            Check(active!=null&&active.PlannerId==first&&active.StartCategory==3&&state.Timer.DurationMs==2100000&&
                active.Items.Count==2&&active.TaskEstimateMinutes==75&&state.ProjectBook.ProjectIdForNote(active.Id)==project.Id,"plan starts normal timer and project");
            Render(main,Path.Combine(output,"active.png"));
            var live=Field<SavedState>(owner,"settings");
            live.Notebook.Active.Items[0].Done=true;
            Page(main,"PlannerNav");
            var beforeMinute=E<Border>(main,"PlannerPage").Child;
            var beforeAction=PlanButton(main,"OpenPlan",first);
            long keepTime=live.Notebook.Active.WorkTicks;
            live.Notebook.Active.WorkTicks+=TimeSpan.TicksPerMinute;
            Call(owner,"TickPlans",live.Notebook.Active);
            Check(E<Border>(main,"PlannerPage").Child==beforeMinute&&PlanButton(main,"OpenPlan",first)==beforeAction,"minute updates preserve the same plan view and controls");
            live.Notebook.Active.WorkTicks=keepTime;
            Call(owner,"TickPlans",live.Notebook.Active);
            Click(PlanButton(main,"OpenPlan",first));
            Render(shown.Last(),Path.Combine(output,"detail.png"));
            Click(PlanButton(shown.Last(),"PlanRound"));
            Check(E<RadioButton>(main,"NotesNav").IsChecked==true,"open linked work record");
            Click(E<Button>(main,"PlanFromNote"));
            Check(E<RadioButton>(main,"PlannerNav").IsChecked==true,"return from work record");
            shown.Last().Close();
            Page(main,"TimerNav");
            Click(E<Button>(main,"ResetButton"));
            Page(main,"PlannerNav");
            Click(PlanButton(main,"PlanStart",first));
            state=store.Load();
            Check(state.Notebook.Active!=null&&state.Notebook.Active.RoundKey==active.RoundKey&&state.Notebook.Active.Plan=="检查图例","continue with remaining steps only");
            Click(E<Button>(main,"ResetButton"));
            Page(main,"PlannerNav");
            Click(PlanButton(main,"PlanCheck",first));Check(store.Load().Planner.Find(first).Done,"explicit completion");
            Click(PlanButton(main,"PlanUndo"));Check(!store.Load().Planner.Find(first).Done,"undo status");
            Click(PlanButton(main,"PeriodMonth"));
            Render(main,Path.Combine(output,"month-list.png"));
            Click(PlanButton(main,"PeriodYear"));
            Layout(main);Check(In<Button>(main).Count(b=>b.Name=="DrillQuarter")==4,"year contains four drilldowns");
            Click(PlanButton(main,"DrillQuarter"));
            Click(PlanButton(main,"DrillMonth"));
            Click(PlanButton(main,"DrillWeek"));
            Click(PlanButton(main,"DrillDay"));
            Click(PlanButton(main,"PlanToday"));
            Click(PlanButton(main,"PeriodMonth"));
            Click(PlanButton(main,"PlanGantt"));
            Render(main,Path.Combine(output,"chart.png"));
            var band=In<FrameworkElement>(main).Single(b=>b.Name=="ScheduleBar"&&Object.Equals(b.Tag,first));
            double unit=band.ActualWidth/DateTime.DaysInMonth(today.Year,today.Month);
            double x=unit*(today.Day-1);
            Check((int)Call(band,"Hit",new Point(x+1,22))==-1 &&
                (int)Call(band,"Hit",new Point(x+unit*.5,22))==0 &&
                (int)Call(band,"Hit",new Point(x+unit-1,22))==1,"hit test both grips and center");
            var moved=(DateTime[])Call(band,"PreviewMove",0,unit*2);
            var left=(DateTime[])Call(band,"PreviewMove",-1,-unit*1.9);
            var right=(DateTime[])Call(band,"PreviewMove",1,unit*1.9);
            Check(moved[0]==today.AddDays(2)&&moved[1]==moved[0]&&left[0]==today.AddDays(-2)&&left[1]==today&&
                right[0]==today&&right[1]==today.AddDays(2),"translate and resize both directions at measured display width");
            Check(store.Load().Planner.Find(first).Start==today,"drag preview does not commit");
            var id=initial.Planner.Items.Values.Single(p=>p.Moves>0).Id;
            var current=live.Planner.Find(id);
            Call(owner,"RescheduleBar",current,today.AddDays(1),today.AddDays(4));
            Check(store.Load().Planner.Find(id).Begin==current.Begin&&shown.Last().Name=="ShiftWindow","release prompts before a single shift");
            Click(PlanButton(shown.Last(),"ShiftCancel"));
            Check(store.Load().Planner.Find(id).Begin==current.Begin,"cancel preserves current dates");
            Call(owner,"RescheduleBar",current,today.AddDays(1),today.AddDays(4));
            Click(PlanButton(shown.Last(),"ShiftOne"));
            Check(store.Load().Planner.Find(id).Moves==2&&store.Load().Planner.Find(id).FirstBegin==current.FirstBegin,"reschedule preserves original");
            Click(PlanButton(main,"PlanUndo"));
            Check(store.Load().Planner.Find(id).Begin==current.Begin,"undo drag");
            foreach(var scale in new[]{"Week","Quarter","Year","Month"}){
                Click(PlanButton(main,"Period"+scale));
                Render(main,Path.Combine(output,scale+".png"));
                Check(In<FrameworkElement>(main).Any(el=>el.Name=="ScheduleBar"),"bars rendered "+scale);
            }
            Page(main,"CalendarNav");var calendar=Journal(main);
            Click(E<Button>(calendar,"NextMonth"));
            Render(main,Path.Combine(output,"future.png"));
            Check(E<Button>(calendar,"DayPlanner").Visibility==Visibility.Visible,"month accepts future plans");
            Click(E<Button>(calendar,"DayPlanner"));
            Check(E<RadioButton>(main,"PlannerNav").IsChecked==true,"calendar day links to planner");
            Click(PlanButton(main,"PlanToday"));
            Click(PlanButton(main,"PeriodMonth"));
            Click(PlanButton(main,"PlanGantt"));
            Click(PlanButton(main,"PlanExport"));Click(ActionButton(shown.Last(),"CSV"));
            Click(PlanButton(shown.Last(),"PocketExport"));
            Check(Directory.GetFiles(Path.Combine(dir,"exports"),"*.html").Length==1,"mobile HTML written");
            Check(Directory.GetFiles(Path.Combine(dir,"exports"),"*.csv").Length==1,"CSV written");
            foreach(string caption in new[]{"PNG","PDF","Markdown"})
            {
                Click(ActionButton(shown.Last(),caption));
                var paths=Directory.GetFiles(Path.Combine(dir,"exports"),"*."+(caption=="Markdown"?"md":caption.ToLowerInvariant()));
                Check(paths.Length==1&&new FileInfo(paths[0]).Length>150,caption+" exported");
            }
            Call(owner,"ApplyTheme",2);
            Click(PlanButton(main,"PeriodWeek"));
            Render(main,Path.Combine(output,"night.png"));
            Call(owner,"ApplyTheme",0);
            Page(main,"TimerNav"); Click(E<Button>(main,"StartButton"));
            Click(E<Button>(main,"BreakButton"));
            var paused=store.Load();
            Check(paused.Timer.IsBreak && paused.Timer.SuspendedWork!=null,"interrupted timer captured");
            Click(E<Button>(main,"PickPlanner"));
            Click(PlanButton(main,"PlanStart",first));
            var prepared=store.Load();
            Check(prepared.Timer.IsBreak && prepared.Timer.SuspendedWork!=null&&prepared.NextWork.PlannerId==first,"queue during break preserves work");
            Page(main,"TimerNav");
            Click(E<Button>(main,"StartPreparedWork"));
            Check(store.Load().Notebook.Active.PlannerId==first,"start queued task after break");
            Click(E<Button>(main,"ResetButton"));
            Call(owner,"SetAchievement",live.Notebook.Latest,(int)WorkResult.Done);
            Check(store.Load().Planner.Find(first).Done,"latest outcome closes plan");
            Call(owner,"SetAchievement",live.Notebook.Latest,(int)WorkResult.Continue);
            Check(!store.Load().Planner.Find(first).Done,"correcting latest outcome reopens");
            Page(main,"PlannerNav");
            Click(PlanButton(main,"OpenPlan",first));
            Click(PlanButton(shown.Last(),"DeletePlan"));Click(PlanButton(shown.Last(),"DeletePlan"));
            Check(store.Load().Planner.Find(first)==null&&store.Load().Notebook.Entries.Count>0,"deleting keeps history");
            Click(PlanButton(main,"PlanUndo"));
            Check(store.Load().Planner.Find(first)!=null,"restore with stable ID");
            var existing=live.Notebook.Entries.First(r=>String.IsNullOrEmpty(r.PlannerId));
            Call(owner,"OpenNote",existing);
            Click(E<Button>(main,"PlanFromNote"));
            if(In<Button>(shown.Last()).Any(b=>b.Name=="LinkScheduled"))
            {
                Click(PlanButton(shown.Last(),"LinkScheduled"));
                Check(existing.PlannerId!=null,"manual link from a former work record");
                Click(PlanButton(main,"PlanUndo"));
                Check(existing.PlannerId==null,"undo manual link");
            }
            else shown.Last().Close();
            foreach(var w in shown)if(w.IsVisible)throw new Exception("Visible test dialog");
        });
        var noLog=new SavedState { SoundEnabled=false, HideDiaryPrompt=true, DraftTaskName="keep me" };
        WithController(app,Path.Combine(output,"plans-fresh"),noLog,delegate(DesktopController d,Window main,StateStore st){
            var shown=new List<Window>();QuietPresenter(d,shown);
            Page(main,"PlannerNav");
            Render(main,Path.Combine(output,"empty.png"));
            Click(PlanButton(main,"NewPlan"));
            var edit=shown.Last();
            In<TextBox>(edit).Single(b=>b.Name=="ScheduleTitle").Text="Project";
            In<ComboBox>(edit).Single(b=>b.Name=="ScheduleScale").SelectedIndex=(int)PlanScale.Year;
            Click(PlanButton(edit,"ScheduleSave"));
            var parent=st.Load().Planner.Items.Values.Single();
            Check(parent.Scale==PlanScale.Year && parent.Begin.EndsWith("-01-01") && parent.Due.EndsWith("-12-31"),"form sets year");
            Click(PlanButton(main,"OpenPlan",parent.Id));Click(ActionButton(shown.Last(),"＋ 添加子计划"));
            edit=shown.Last();
            In<TextBox>(edit).Single(b=>b.Name=="ScheduleTitle").Text="Deliver";
            Click(PlanButton(edit,"ScheduleStart"));
            Check(!st.Load().Notebook.Enabled && st.Load().Notebook.Entries.Count==0,"no implicit logging");
            Click(PlanButton(shown.Last(),"ConfirmPlanStart"));
            var current=st.Load();
            Check(current.Notebook.Active!=null && current.DraftTaskName=="keep me" && current.Planner.Find(current.Notebook.Active.PlannerId).Parent==parent.Id,
                "confirm logging preserves draft and starts subgoal");
            Click(E<Button>(main,"ResetButton"));
            Page(main,"PlannerNav");Click(PlanButton(main,"PeriodYear"));
            Click(PlanButton(main,"QuickPlan"));
            edit=shown.Last();
            In<TextBox>(edit).First(t=>t.AcceptsReturn).Text=String.Join("\n",Enumerable.Range(1,62).Select(i=>"Plan "+i));
            Click(PlanButton(edit,"QuickPlanSave"));
            Check(st.Load().Planner.Items.Count==64,"bulk create");
            Click(PlanButton(main,"MorePlans"));Layout(main);
            Check(In<Button>(main).Count(b=>b.Name=="PlanEdit")==4,"large list paging");
            Click(PlanButton(main,"PlanGantt"));Click(PlanButton(main,"PlanExport"));
            Click(ActionButton(shown.Last(),"PDF"));
            Check(Directory.GetFiles(Path.Combine(st.DirectoryPath,"exports"),"*.pdf").Length==1,"multipage PDF");
        });
        string sample=Environment.GetEnvironmentVariable("FORESTIME_POCKET_FIXTURE");
        if(!String.IsNullOrEmpty(sample))
        {
            var mobile=new StateStore(Path.Combine(sample,"plan-test")).Load();
            var json=File.ReadAllText(Path.Combine(sample,"pocket.json"));
            WithController(app,Path.Combine(output,"portable"),mobile,delegate(DesktopController d,Window main,StateStore st){
                var shown=new List<Window>();QuietPresenter(d,shown);
                Page(main,"PlannerNav");
                Call(d,"PreviewPocket",json);
                var pane=shown.Last();
                Check(!st.Load().Planner.Items.Values.Any(p=>p.Title=="手机修订 · 春季观察"),"preview never updates");
                var check=In<CheckBox>(pane).Single();
                CheckBoxClick(check,true);
                Click(PlanButton(pane,"ApplyPocket"));
                Check(st.Load().Planner.Items.Values.Any(p=>p.Title=="手机修订 · 春季观察" && p.Done),"mobile file imported");
                Call(d,"PreviewPocket",json);Check(!In<CheckBox>(shown.Last()).Any(),"stale edit ignored");
                Click(PlanButton(main,"PlanUndo"));
                Check(!st.Load().Planner.Items.Values.Any(p=>p.Title=="手机修订 · 春季观察"),"import undone");
            });
        }
        WithController(app,Path.Combine(output,"en-plans"),initial,delegate(DesktopController o,Window main,StateStore st){
            var shown=new List<Window>();QuietPresenter(o,shown);
            main.Width=960;main.Height=770;
            Render(main,Path.Combine(output,"en.png"));
            Click(PlanButton(main,"PeriodQuarter"));
            Click(PlanButton(main,"PlanGantt"));
            Render(main,Path.Combine(output,"en-chart.png"));
            Click(PlanButton(main,"NewPlan"));
            Render(shown.Last(),Path.Combine(output,"en-editor.png"));
        },false,folder=>File.WriteAllText(Path.Combine(folder,"interface-language.txt"),"en"));
    }
}
