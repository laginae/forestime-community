// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        TrainingDesk activityDesk;

        TrainingDesk ActivityDesk()
        {
            return activityDesk ?? (activityDesk=new TrainingDesk(this));
        }
        internal void OpenActivityPlanner(DateTime day)
        {
            if(coachHost.TrainingEnabled&&MayPresent&&!exiting&&!disposed)ActivityDesk().Week(day);
        }
        internal void OpenActivityPlan(string id)
        {
            if(coachHost.TrainingEnabled&&MayPresent&&!exiting&&!disposed)ActivityDesk().Details(id);
        }
        internal void OpenPersonalCoach(DateTime day){OpenPersonalCoach(day,null);}
        internal void OpenPersonalCoach(DateTime day,string seed)
        {
            if(coachHost.TrainingEnabled&&MayPresent&&!exiting&&!disposed)ActivityDesk().Coach(day,seed);
        }
        internal void RefreshActivityPlanner()
        {
            if(activityDesk!=null)activityDesk.Refresh();
        }

        string TrainingDuration(int sec)
        {
            if(sec<60)return sec+L(" 秒"," s");
            return sec/60+L(" 分"," min")+(sec%60==0?"":" "+sec%60+L(" 秒"," s"));
        }
        string TrainingSlot(ActivityPlan plan)
        {
            if(plan.When=="next")return (plan.Date>DateTime.Today?plan.Date.ToString("MM.dd")+L(" 起 · "," onward · "):"")+L("下次合适的休息","Next suitable break");
            if(plan.When=="week")return plan.Date.ToString("MM.dd")+" – "+plan.LastDay.ToString("MM.dd")+L(" 任选"," · Flexible");
            return plan.Date.ToString(L("M 月 d 日  ddd","ddd, MMM d"),CultureInfo.GetCultureInfo(LanguageEnglish?"en-US":"zh-CN"));
        }

        // 在计划清单中投影所选周期，只放轻量入口。训练不参与工作清单、甘特或工时汇总。
        void DrawTrainingShelf(DockPanel root,Panel tools)
        {
            if(!coachHost.TrainingEnabled || gantt)return;
            var range=Range;
            DateTime day=planAnchor;
            if(range.Start<=DateTime.Today&&range.End>=DateTime.Today)day=DateTime.Today;
            var rows=ActivityPlansBetween(range.Start,range.End).ToArray();
            var logged=new HashSet<string>(Activities.Entries.Select(x=>x.PlanId));
            var candidates=rows.Where(x=>x.LastDay>=day&&!logged.Contains(x.Id));
            if(day==DateTime.Today)candidates=candidates.Concat(NextActivityPlans());
            var selected=candidates.OrderBy(x=>x.Date>day?3:x.When=="date"?0:x.When=="next"?1:2)
                .ThenBy(x=>x.Date).ThenBy(x=>x.Id,StringComparer.Ordinal).FirstOrDefault();
            var open=PButton(L("训练计划","Training")+(rows.Length==0?"":"  ·  "+rows.Length),
                delegate{OpenActivityPlanner(day);},"TrainingSchedule","SoftButton");
            open.FontWeight=FontWeights.SemiBold;
            if(selected==null){tools.Children.Add(open);return;}
            var bar=new DockPanel();
            var panel=PCard(bar,"Soft",12,5);
            panel.Margin=new Thickness(0,0,0,9);
            PDock(root,panel,Dock.Top);
            PDock(bar,open,Dock.Left);
            var b=PButton("",delegate{OpenActivityPlan(selected.Id);},"UpcomingTraining");
            int seconds;
            var timing=ValidateActivityPlan(selected,out seconds)?L("待练 · ","Ready · ")+TrainingDuration(seconds):L("请核对器材与时长","Check setup and time");
            var info=TrainingSlot(selected)+(Activities.HideTitles?"":"  ·  "+selected.Title)+"   ·   "+timing+"   ›";
            b.Content=PText(info,12.5,"Primary");b.ToolTip=info;AutomationProperties.SetName(b,info);
            AlignPlanButton(b);b.HorizontalAlignment=HorizontalAlignment.Stretch;bar.Children.Add(b);
        }

        sealed class TrainingDesk
        {
            readonly DesktopController ui;
            readonly ToolPane pane;
            readonly string profile;
            StackPanel Body { get{return pane.Body;} }
            bool closed,refreshing;
            Action refresh;
            DateTime anchor;
            CoursePlanner brief;
            ActivityPlan[][] local,drafts;
            CancellationTokenSource job;
            string lastLine;
            bool online,adjusted;
            readonly HashSet<ActivityPlan> excluded=new HashSet<ActivityPlan>();
            int viewSerial;

            string L(string zh,string en){return ui.L(zh,en);}
            string Duration(int sec){return ui.TrainingDuration(sec);}
            internal TrainingDesk(DesktopController owner)
            {
                ui=owner;
                profile=ui.work.ReviewId;
                pane=new ToolPane(ui.window,L("训练计划","Training schedule"),788,728);
                pane.View.Name="TrainingPlansWindow";
                EnableDialogEscapeClose(pane);
                pane.View.Closed+=delegate{
                    closed=true;Cancel();
                    if(ui.activityDesk==this)ui.activityDesk=null;
                };
            }
            void Cancel(){if(job!=null){job.Cancel();job=null;}}
            internal void EndForRestore(){pane.View.Close();}
            internal void Refresh()
            {
                if(closed||refresh==null||refreshing)return;
                refreshing=true;
                try{refresh();}finally{refreshing=false;}
            }
            void Page(Action again=null)
            {
                Cancel();viewSerial++;
                refresh=again;
                Body.Children.Clear();pane.Actions.Children.Clear();pane.Status.Text="";
                var scroll=Body.Parent as ScrollViewer;
                if(scroll!=null)scroll.ScrollToTop();
            }
            void Present(string text=null)
            {
                if(closed||ui.exiting||ui.disposed)return;
                if(profile!=ui.work.ReviewId || !ui.coachHost.TrainingEnabled){pane.View.Close();return;}
                if(text!=null)pane.Status.Text=text;
                if(!refreshing&&(!pane.View.IsVisible||!pane.View.IsActive&&job==null))ui.ShowTool(pane,false);
            }
            Button Btn(Panel host,string title,Action click,string name,bool primary=false)
            {
                var b=pane.Button(host,title,click,primary);
                b.Name=name;
                b.Padding=new Thickness(11,6,11,6);
                return b;
            }
            TextBlock Line(Panel parent,string label,bool strong=false,double size=13,string color=null)
            {
                var b=PText(label,size,color??(strong?"Ink":"Muted"),strong);
                b.TextTrimming=TextTrimming.None;b.TextWrapping=TextWrapping.Wrap;
                b.Margin=new Thickness(0,3,0,4);
                parent.Children.Add(b);
                return b;
            }
            StackPanel Card(Panel panel,string color="Soft")
            {
                var body=new StackPanel();
                var card=PCard(body,color,11,12,true);
                card.Margin=new Thickness(0,5,0,6);
                panel.Children.Add(card);
                return body;
            }
            void Footer(Action back=null,bool undo=false)
            {
                if(back!=null)Btn(pane.Actions,L("返回","Back"),back,"TrainingBack");
                if(undo && ui.trainingUndo!=null)
                    Btn(pane.Actions,L("撤销刚才的修改","Undo last change"),delegate{
                        string error;
                        if(ui.UndoActivities(out error))Week(anchor,L("已撤销。","Undone."));
                        else pane.Status.Text=error;
                    },"TrainingUndo");
                Btn(pane.Actions,L("关闭","Close"),pane.View.Close,"TrainingClose");
            }
            string Outcome(ActivityPlan p,ExerciseEntry entry)
            {
                if(ui.Activities.Damaged)return L("档案读取失败","Log unavailable");
                if(entry!=null)return ExerciseExport.Report(entry.Outcome,ui.LanguageEnglish);
                return p.LastDay<DateTime.Today&&p.When!="next"?L("未记录","No record"):L("待练","Planned");
            }
            string StepName(ActivityPlanStep step)
            {
                var clip=ui.coachHost.FindClip(step.Id);
                return (clip==null?L("动作不可用","Unavailable"):ui.MovementName(clip))+
                    (step.Sets>1?" × "+step.Sets:"");
            }
            string Sequence(ActivityPlan p)
            {
                return String.Join("   ›   ",p.Steps.Select(StepName));
            }
            string DurationLine(ActivityPlan p)
            {
                int seconds;
                return ui.ValidateActivityPlan(p,out seconds)?
                    L("预计 ","About ")+Duration(seconds)+L("   ·   预留 ","   ·   Reserved ")+Duration(p.BudgetSeconds):
                    L("当前条件下无法跟练。请检查时长、器材和跟练开关。","Check duration, equipment and whether training is enabled.");
            }
            void RequireSave(ActivityPlan[] save,ActivityPlan[] remove,DateTime day)
            {
                if(profile!=ui.work.ReviewId||closed)return;
                string error;
                if(!ui.ChangeActivities(save,remove,out error)){pane.Status.Text=error;return;}
                Week(day,save.Length>0 ?
                    L("已保存 ","Saved ")+save.Length+L(" 场。点开一场即可核对跟练。"," session(s). Open a card to review before practice."):
                    L("已移除 ","Removed ")+remove.Length+L(" 场。"," session(s)."));
            }

            internal void Week(DateTime day,string text=null)
            {
                Page(delegate{Week(day);});
                anchor=day.Date;
                var r=new PlanPeriod(anchor,PlanScale.Week);
                var plans=ui.ActivityPlansBetween(r.Start,r.End).ToArray();
                var records=ui.Activities.Entries.ToLookup(x=>x.PlanId);
                var navigation=ToolPane.Row(Body);
                Btn(navigation,"‹",delegate{Week(anchor.AddDays(-7));},"TrainingPrevious").IsEnabled=r.Start>PlanPeriod.First;
                Line(navigation,r.Start.ToString("  yyyy.MM.dd")+"  –  "+r.End.ToString("MM.dd")+"    ",true,17);
                Btn(navigation,"›",delegate{Week(anchor.AddDays(7));},"TrainingNext").IsEnabled=r.End<PlanPeriod.Last;
                Btn(navigation,L("本周","This week"),delegate{Week(DateTime.Today);},"TrainingToday");
                Btn(navigation,L("AI 私人教练","AI coach"),delegate{Coach(anchor,null);},"TrainingCoach",true).IsEnabled=!ui.trainingUnreadable;
                Btn(navigation,L("运动档案","Activity log"),ui.OpenActivityPage,"TrainingLog");
                Btn(navigation,L("运动周报","Weekly review"),delegate{ui.OpenActivityReview(anchor);},"TrainingReview");
                Btn(navigation,L("手机互通","Mobile"),ui.OpenTrainingTransfer,"TrainingMobile");
                Btn(navigation,L("查看动作文字","Movement cards"),ui.OpenMovementCards,"TrainingCards");
                if(ui.trainingUnreadable){
                    Line(Body,L("无法读取本机训练计划。已保留原文件，暂时停止写入。","The encrypted schedule could not be read. The original is preserved and changes are paused."),true);
                    Footer();Present();return;
                }
                var ribbon=Card(Body);
                var days=new System.Windows.Controls.Primitives.UniformGrid {Columns=7,Rows=1};
                ribbon.Children.Add(days);
                for(int i=0;i<7;i++){
                    DateTime d=r.Start.AddDays(i);
                    int n=plans.Count(x=>x.Date==d&&x.When!="week");
                    string label=d.ToString("ddd",CultureInfo.GetCultureInfo(ui.LanguageEnglish?"en-US":"zh-CN"));
                    var cell=ui.PTab(label+"\n"+d.Day+(n==0?"":" · "+n),d==anchor,delegate{Coach(d,null);},"TrainingDay"+i);
                    cell.Padding=new Thickness(2,7,2,7);
                    cell.HorizontalContentAlignment=HorizontalAlignment.Center;
                    cell.ToolTip=L("安排这一天","Schedule this day");
                    cell.IsEnabled=d>=DateTime.Today;
                    days.Children.Add(cell);
                }
                int done=plans.Count(x=>records[x.Id].Any(e=>e.Outcome=="done"));
                Line(ribbon,L("本周安排 ","Scheduled ")+plans.Length+L(" 场  ·  已确认完成 ","   ·   Confirmed ")+done+
                    L(" 场  ·  点击日期即可排课，灵活安排单列","   ·   Pick a date to plan. Flexible sessions are listed below."));
                if(plans.Length==0){
                    var introduction=Card(Body,"Paper");
                    var split=new DockPanel();
                    introduction.Children.Add(split);
                    var picture=ui.TrainingScene();
                    PDock(split,picture,Dock.Right);
                    var blank=new StackPanel();split.Children.Add(blank);
                    Line(blank,L("给自己留一小段时间","Make a little space for movement"),true,17);
                    Line(blank,L("试着说「下周一三五，每次 5 分钟，徒手舒展」。先看两份方案，再选要放进日历的场次。",
                        "Try “Next Monday, Wednesday and Friday, 5 minutes of mobility, no gear.” Review two options before you add any sessions."));
                    Btn(blank,L("开始试排","Try it"),delegate{Coach(anchor,null);},"TrainingStart",true);
                }
                int position=0;
                foreach(var p in plans.OrderBy(x=>x.When=="week"?1:0).ThenBy(x=>x.Date)){
                    position++;
                    var card=Card(Body,"Paper");
                    var line=ToolPane.Row(card);
                    string label=ui.Activities.HideTitles?L("训练 ","Session ")+position:p.Title;
                    Btn(line,label,delegate{Details(p.Id);},"TrainingItem"+p.Id).MaxWidth=348;
                    Line(line,ui.TrainingSlot(p)+"    ·    "+Outcome(p,records[p.Id].FirstOrDefault()),true);
                    Line(card,DurationLine(p)+(ui.Activities.HideTitles?"":"    ·    "+Sequence(p)));
                }
                var removable=plans.Where(x=>!ui.Activities.Damaged&&!records.Contains(x.Id)).ToArray();
                if(removable.Length>0){
                    var line=ToolPane.Row(Body);
                    Btn(line,L("移除本周未练安排…","Remove unlogged sessions…"),delegate{
                        line.Children.Clear();
                        Line(line,L("仅移除无记录的 ","Remove ")+removable.Length+L(" 场，保留运动记录。"," sessions without log entries?"));
                        Btn(line,L("确认移除","Remove"),delegate{RequireSave(new ActivityPlan[0],removable,anchor);},"ConfirmRemoveTraining");
                        Btn(line,L("取消","Cancel"),delegate{Week(anchor);},"CancelRemoveTraining");
                    },"TrainingRemoveWeek");
                }
                Footer(null,true);
                Present(text??L("仅在本机加密保存。运动安排不计工作时长，不自动开始。","Encrypted on this PC. No automatic starts and no impact on focus time."));
            }
            ActivityPlan ShorterVersion(ActivityPlan original,int remaining)
            {
                int originalSeconds;
                ui.ValidateActivityPlan(original,out originalSeconds);
                int limit=Math.Min(remaining,Math.Min(original.BudgetSeconds,originalSeconds-1));
                var p=original.Copy();
                var steps=p.Steps.ToList();
                // 仅移除完整的重复组或条目。不会截断招式、缩短间歇或人为提速。
                while(steps.Count>0){
                    var repeated=steps.LastOrDefault(x=>x.Sets>1);
                    if(repeated!=null)repeated.Sets--;
                    else steps.RemoveAt(steps.Count-1);
                    if(steps.Count==0)return null;
                    p.Steps=steps.ToArray();
                    int seconds;
                    if(ui.ValidateActivityPlan(p,out seconds)&&seconds<=limit){
                        p.BudgetSeconds=CoursePlanner.Budgets.First(t=>t>=seconds);
                        return p;
                    }
                }
                return null;
            }

            internal void Details(string id)
            {
                var p=ui.FindActivityPlan(id);
                if(p==null){Week(DateTime.Today,L("这项安排已移除。","Session no longer available."));return;}
                anchor=p.Date;
                Page(delegate{Details(id);});
                var hero=Card(Body);
                Line(hero,ui.TrainingSlot(p)+"   ·   "+Outcome(p,ui.Activities.Entries.FirstOrDefault(x=>x.PlanId==id)),true);
                Line(hero,p.Title,true,20);
                Line(hero,DurationLine(p)+"    ·    "+TrainingGoals(ui.LanguageEnglish)[Array.IndexOf(CoursePlanner.Goals,p.Goal)]);
                Line(Body,L("跟练顺序","Session sequence"),true,15);
                for(int i=0;i<p.Steps.Length;i++){
                    var step=p.Steps[i];
                    var card=Card(Body,"Paper");
                    Line(card,(i+1).ToString("D2")+"    "+StepName(step),true,14);
                    string[] m;
                    if(MovementIndex.TryGetValue(step.Id,out m))Line(card,m[ui.LanguageEnglish?3:2]);
                }
                Line(Body,L("同动作组间 ","Between sets ")+Duration(p.Rest)+L("   ·   换动作 ","   ·   Transition ")+Duration(CoachHost.GapSeconds));
                bool recorded=ui.ActivityPlanRecorded(id);
                int seconds;
                bool eligible=ui.ValidateActivityPlan(p,out seconds);
                int left=ui.engine.IsBreak&&ui.engine.IsActive?Math.Max(0,(int)(ui.ExerciseLeft(DateTime.UtcNow)/1000)):Int32.MaxValue;
                var shorter=recorded?null:ShorterVersion(p,left);
                if(!recorded&&left<seconds)Line(Body,L("休息只剩 ","Only ")+Duration(left)+
                    (shorter==null?L("。可以顺延，或稍后独立练习。"," left. Postpone or train later."):
                    L("。可以预览短版或顺延。"," left. Review a shorter version or postpone.")),true,13,"Primary");
                if(!recorded&&!ui.Activities.Enabled)Line(Body,L("未开启运动记录。练习不会自动标为完成，可在运动档案中开启。",
                    "Activity logging is off. Practice won't mark this complete. You can enable logging in the journal."));
                var row=ToolPane.Row(Body);
                if(!recorded){
                    Btn(row,L("核对并跟练","Review & train"),delegate{
                        var fresh=ui.FindActivityPlan(id);
                        if(fresh==null || fresh.Stamp!=p.Stamp || ui.ActivityPlanRecorded(id)){Details(id);return;}
                        ui.LaunchActivityPlan(fresh);
                    },"TrainingLaunch",true).IsEnabled=eligible && left>=seconds;
                    Btn(row,L("修改","Edit"),delegate{Edit(p.Copy(),delegate{Details(id);});},"TrainingEdit");
                    if(shorter!=null)Btn(row,L("缩短预览","Shorten…"),delegate{
                        var copy=shorter.Copy();
                        if(copy.LastDay<DateTime.Today)copy.Day=LocalFiles.Day(DateTime.Today);
                        Edit(copy,delegate{Details(id);});
                        pane.Status.Text=L("只减少整组或整项。确认保存前，原安排保持不变。","Only whole sets or movements were removed. The original stays until you save.");
                    },"TrainingShorten");
                    Btn(row,L("顺延一天","Move one day"),delegate{
                        var next=p.Copy();next.When="date";
                        next.Day=LocalFiles.Day((p.Date<DateTime.Today?DateTime.Today:p.Date).AddDays(1));
                        RequireSave(new[]{next},new ActivityPlan[0],next.Date);
                    },"TrainingPostpone").IsEnabled=p.Date<PlanPeriod.Last;
                    Btn(row,L("移除…","Remove…"),delegate{
                        row.Children.Clear();
                        Line(row,L("移除这场？","Remove this session?"),true);
                        Btn(row,L("确认移除","Remove"),delegate{RequireSave(new ActivityPlan[0],new[]{p},p.Date);},"ConfirmRemoveTraining");
                        Btn(row,L("取消","Cancel"),delegate{Details(id);},"CancelRemoveTraining");
                    },"TrainingRemove");
                }
                else if(ui.Activities.Damaged){
                    Line(Body,L("运动档案暂时无法读取，已暂停修改这场安排。","The journal is unavailable. Editing this session is paused."));
                } else {
                    Line(Body,L("已有训练记录。想重新安排，可以另存一场。","This session has a log entry. Make a new copy to schedule another."));
                    foreach(var entry in ui.Activities.Entries.Where(x=>x.PlanId==id)){
                        var key=entry.Id;
                        Btn(row,L("查看记录  ","View log  ")+entry.Start.ToString("MM.dd HH:mm"),
                            delegate{ui.OpenActivityEntry(key);},"TrainingEvidence"+key);
                    }
                }
                Btn(row,L("另存一场","Make a copy"),delegate{
                    var next=p.Copy(true);next.When="date";next.Day=LocalFiles.Day(DateTime.Today);
                    Edit(next,delegate{Details(id);});
                },"TrainingCopy");
                Footer(delegate{Week(anchor);},true);
                Present(L("器材偏好仅用于选课。跟练前仍需核对现场条件。","Equipment preferences guide planning. Check the setup before training."));
            }

            string[] TimingLabels()
            {
                return ui.LanguageEnglish?new[]{"Specific date","Next suitable break","Any day through Sunday"}:
                    new[]{"指定日期","下次合适的休息","当周任选日"};
            }

            void Edit(ActivityPlan p,Action back,Action<ActivityPlan> updateDraft=null)
            {
                Page();
                var whenKeys=new[]{"date","next","week"};
                var upper=Card(Body);
                var title=pane.Field(upper,L("训练名称","Session name"),p.Title,false);
                title.Name="TrainingTitle";title.MaxLength=60;
                var details=ToolPane.Row(upper);
                var date=ToolPane.Date(details,L("起始日","From"),p.Date);date.Name="TrainingDate";
                var when=ToolPane.Choices(details,L("安排方式","Timing"),TimingLabels(),Array.IndexOf(whenKeys,p.When));
                when.Name="TrainingTiming";
                var budget=ToolPane.Choices(details,L("时间上限","Budget"),CoursePlanner.Budgets.Select(Duration).ToArray(),Array.IndexOf(CoursePlanner.Budgets,p.BudgetSeconds));
                budget.Name="TrainingBudget";
                var setrow=ToolPane.Row(upper);
                Line(setrow,L("训练方向  ","Goal   "),true);
                var goal=ToolPane.Choices(setrow,L("训练方向","Goal"),TrainingGoals(ui.LanguageEnglish),Array.IndexOf(CoursePlanner.Goals,p.Goal));
                goal.Name="TrainingGoal";
                Line(setrow,L("组间休息  ","Between sets   "),true);
                var gap=ToolPane.Choices(setrow,L("组间休息","Between sets"),CoursePlanner.Gaps.Select(Duration).ToArray(),Array.IndexOf(CoursePlanner.Gaps,p.Rest));
                Line(upper,L("可用器材与支撑","Available equipment and support"),true);
                var gearRow=ToolPane.Row(upper);
                var names=TrainingGear(ui.LanguageEnglish);
                var gearBoxes=CoursePlanner.GearKeys.Select((g,i)=>ToolPane.Check(gearRow,names[i],p.Gear.Split(',').Contains(g))).ToArray();

                var steps=new StackPanel();Body.Children.Add(steps);
                var status=Line(Body,"",true);
                var available=new HashSet<string>(ui.coachHost.AllowedClipIds(ui.settings,Int64.MaxValue));
                var menu=ui.coachHost.Clips.Where(x=>available.Contains(x.ClipId)&&MovementIndex.ContainsKey(x.ClipId)).ToArray();
                var save=Btn(pane.Actions,updateDraft==null?L("保存安排","Save"):L("更新草案","Update preview"),delegate{
                    if(updateDraft!=null)updateDraft(p);
                    else RequireSave(new[]{p},new ActivityPlan[0],p.Date);
                },"SaveTraining",true);
                Btn(pane.Actions,L("取消","Cancel"),back,"TrainingBack");

                Action validate=delegate{
                    int seconds;
                    bool ok=ui.ValidateActivityPlan(p,out seconds)&&p.LastDay>=DateTime.Today&&date.SelectedDate.HasValue;
                    save.IsEnabled=ok;
                    if(!date.SelectedDate.HasValue||p.LastDay<DateTime.Today)status.Text=L("请选择今天或以后的日期。","Choose today or a later date.");
                    else if(String.IsNullOrWhiteSpace(p.Title))status.Text=L("请填写名称。","Give the session a name.");
                    else if(p.Steps.Select(x=>x.Id).Distinct().Count()!=p.Steps.Length)
                        status.Text=L("同一动作请合并为多组。","For repeats, use the set count.");
                    else if(p.Steps.Any(x=>!CoursePlanner.Supported(x.Id,p.Gear)))
                        status.Text=L("请核对所选动作需要的器材。","Check equipment required by the selected movements.");
                    else status.Text=(ok?L("预计 ","Estimated "):L("所需时间 ","Time needed "))+Duration(seconds)+
                        L("  /  预留 ","  /  Budget ")+Duration(p.BudgetSeconds)+(ok?"":L("。请减少组数或更换动作。",". Choose fewer sets or another exercise."));
                };
                Action repaint=null;
                repaint=delegate{
                    steps.Children.Clear();
                    Line(steps,L("跟练顺序   ·   最多六项","Sequence   ·   Up to six exercises"),true,15);
                    for(int i=0;i<p.Steps.Length;i++){
                        int n=i;
                        var step=p.Steps[i];
                        var row=ToolPane.Row(steps);
                        Line(row,(n+1).ToString("D2")+"    ",true);
                        var move=ToolPane.Choices(row,L("动作","Exercise"),menu.Select(ui.MovementName).ToArray(),Array.FindIndex(menu,x=>x.ClipId==step.Id));
                        move.Name="TrainingMove"+n;
                        move.Width=237;
                        var count=ToolPane.Choices(row,L("组数","Sets"),ui.LanguageEnglish?new[]{"1 set","2 sets","3 sets"}:
                            new[]{"1 组","2 组","3 组"},step.Sets-1);
                        count.Name="TrainingSets"+n;
                        var hint=Line(steps,"");
                        Action needs=delegate{
                            string[] m;
                            hint.Text=MovementIndex.TryGetValue(step.Id,out m)?"       "+m[ui.LanguageEnglish?3:2]:L("不可用","Unavailable");
                        };needs();
                        move.SelectionChanged+=delegate{
                            if(move.SelectedIndex>=0)step.Id=menu[move.SelectedIndex].ClipId;needs();validate();
                        };
                        count.SelectionChanged+=delegate{step.Sets=count.SelectedIndex+1;validate();};
                        Btn(row,L("上移","Up"),delegate{
                            if(n==0)return;
                            p.Steps[n]=p.Steps[n-1];p.Steps[n-1]=step;repaint();
                        },"TrainingMoveUp"+n).IsEnabled=n>0;
                        Btn(row,L("去掉","Remove"),delegate{
                            p.Steps=p.Steps.Where(x=>x!=step).ToArray();repaint();
                        },"TrainingMoveRemove"+n).IsEnabled=p.Steps.Length>1;
                    }
                    var add=menu.FirstOrDefault(x=>CoursePlanner.Supported(x.ClipId,p.Gear)&&p.Steps.All(s=>s.Id!=x.ClipId));
                    Btn(steps,L("＋ 添加动作","＋ Add exercise"),delegate{
                        p.Steps=p.Steps.Concat(new[]{new ActivityPlanStep{Id=add.ClipId,Sets=1}}).ToArray();repaint();
                    },"TrainingMoveAdd").IsEnabled=add!=null&&p.Steps.Length<6;
                    validate();
                };
                title.TextChanged+=delegate{p.Title=title.Text.Trim();validate();};
                date.SelectedDateChanged+=delegate{if(date.SelectedDate.HasValue)p.Day=LocalFiles.Day(date.SelectedDate.Value);validate();};
                when.SelectionChanged+=delegate{if(when.SelectedIndex>=0)p.When=whenKeys[when.SelectedIndex];validate();};
                budget.SelectionChanged+=delegate{if(budget.SelectedIndex>=0)p.BudgetSeconds=CoursePlanner.Budgets[budget.SelectedIndex];validate();};
                gap.SelectionChanged+=delegate{if(gap.SelectedIndex>=0)p.Rest=CoursePlanner.Gaps[gap.SelectedIndex];validate();};
                goal.SelectionChanged+=delegate{if(goal.SelectedIndex>=0)p.Goal=CoursePlanner.Goals[goal.SelectedIndex];validate();};
                foreach(var g in gearBoxes)g.Click+=delegate{
                    p.Gear=CoursePlanner.Pack(CoursePlanner.GearKeys.Where((k,i)=>gearBoxes[i].IsChecked==true));repaint();
                };
                repaint();
                Present(L("同动作调整组数。切换动作会预留 ","Change the set count to repeat a movement. Transitions include ")+Duration(CoachHost.GapSeconds)+L("。","."));
            }
            internal void Coach(DateTime day,string seed)
            {
                anchor=day;
                brief=new CoursePlanner(day);
                lastLine=(seed??"").Trim();
                brief.Parse(lastLine);
                Propose();
            }
            internal void FromReview(DateTime day,CoursePlanner next,string reason)
            {
                anchor=day;
                brief=next;
                lastLine="";
                Propose();
                pane.Status.Text=reason;
            }
            void Propose()
            {
                adjusted=online=false;
                excluded.Clear();
                local=ui.LocalTrainingDrafts(brief);
                drafts=local==null?null:local.Select(set=>set.Select(p=>p.Copy()).ToArray()).ToArray();
                Conversation();
            }
            void Answer(string line)
            {
                lastLine=line.Trim();
                brief.Parse(lastLine);
                Propose();
            }
            void Suggest(Panel row,string label,string name,Action action)
            {
                var b=Btn(row,label,action,name);
                b.FontSize=12;
                b.Padding=new Thickness(9,5,9,5);
            }
            void Template(string name,string label,string example)
            {
                var panel=Card(Body,"Paper");
                var row=new DockPanel();
                panel.Children.Add(row);
                var use=ui.PButton(L("试排  ›","Try  ›"),delegate{Answer(example);},name,"SoftButton");
                PDock(row,use,Dock.Right);
                var caption=new StackPanel();row.Children.Add(caption);
                Line(caption,label,true,14,"Primary");
                Line(caption,example);
            }
            string Summary()
            {
                var bits=new List<string>();
                if(brief.Budget>0)bits.Add(Duration(brief.Budget)+L("内"," max"));
                if(brief.Goal!=null)bits.Add(TrainingGoals(ui.LanguageEnglish)[Array.IndexOf(CoursePlanner.Goals,brief.Goal)]);
                if(brief.Gear!=null)bits.Add(ui.TrainingGearText(brief.Gear));
                if(brief.Sessions>1 && !brief.InvalidCount)bits.Add(brief.Sessions+L(" 场"," sessions"));
                bits.Add(brief.When=="next"?L("下次休息","Next break"):brief.When=="week"?
                    brief.Day.ToString("MM.dd")+L(" 起至周日任选"," through Sunday"):
                    (brief.Dates==null&&brief.Day==DateTime.Today?L("今天  ","Today  "):"")+
                    String.Join(" · ",(brief.Dates??new[]{brief.Day}).Select(x=>x.ToString("MM.dd"))));
                return String.Join("    /    ",bits);
            }
            string Question()
            {
                switch(brief.Missing){
                    case "date":return L("这一天已经过去或日期无效。换成哪一天？","That date has passed or is invalid. Pick another date.");
                    case "count":return L("这次想安排几场？每次可安排 1 至 7 场。","How many sessions? Choose between 1 and 7.");
                    case "time":return brief.Pending.InvalidBudget?L("最短预留 45 秒。要换个时长吗？","The shortest slot is 45 seconds. Choose a different time?"):
                        L("每次想留几分钟？","How much time can you spare each session?");
                    case "goal":return L("这次想怎样活动？","What kind of movement sounds good?");
                    case "gear":return L("身边有什么器材或稳固支撑？","What equipment or support is available?");
                }
                return "";
            }

            void Conversation(string notice=null)
            {
                Page();
                var host=Card(Body);
                var intro=new DockPanel();
                host.Children.Add(intro);
                bool first=drafts==null&&lastLine.Length==0;
                if(first){
                    var picture=ui.TrainingScene();
                    PDock(intro,picture,Dock.Right);
                }
                var left=new StackPanel();intro.Children.Add(left);
                var header=ToolPane.Row(left);
                Line(header,L("私人教练    ","Personal coach    "),true,19);
                Line(header,adjusted?L("已手动调整 · 等待加入","Edited draft · Not yet added"):
                    online?L("AI 已试排 · 待你选择","AI draft · Your choice"):L("本机试排  ·  对话仅保留在当前窗口","Local preview  ·  Chat stays in this window"));
                if(!ui.TrainingAvailable||ui.trainingUnreadable){
                    Line(host,ui.trainingUnreadable?L("训练计划文件无法读取，已暂停修改。","Could not read your encrypted schedule. Changes are paused."):
                        L("请先在设置中启用休息跟练。","First enable break coaching in settings."),true);
                    Footer(delegate{Week(anchor);});Present();return;
                }
                if(lastLine.Length>0)Line(left,L("你说    ","You    ")+lastLine,false,12);
                Line(left,Summary(),true,14,"Primary");
                var current=brief.Pending;
                if(brief.Weekend!=null)Line(left,L("周末单列    ","Weekend session    ")+brief.Weekend.Day.ToString("MM.dd")+"   ·   "+
                    (brief.Weekend.Budget>0?Duration(brief.Weekend.Budget):L("待选时长","Choose time")));
                if(brief.Missing!=null)Line(left,(current==brief?"":L("周末这场   ","Weekend session   "))+Question(),true,15);
                if(current.RequestedSeconds>current.Budget&&current.Budget>0)
                    Line(left,L("已选不超过你预留时间的最近一档。","Selected the closest preset within your time limit."));
                var row=ToolPane.Row(host);
                if(brief.Missing=="date"){
                    Suggest(row,L("今天","Today"),"CoachToday",delegate{current.SetDay(DateTime.Today);Propose();});
                    Suggest(row,L("明天","Tomorrow"),"CoachTomorrow",delegate{current.SetDay(DateTime.Today.AddDays(1));Propose();});
                }
                if(brief.Missing=="time"){
                    foreach(int n in CoursePlanner.Budgets){
                        Suggest(row,Duration(n),"CoachTime"+n,delegate{current.RequestedSeconds=current.Budget=n;current.InvalidBudget=false;Propose();});
                    }
                }
                if(brief.Missing=="count"){
                    for(int i=1;i<=7;i++){
                        int count=i;
                        Suggest(row,count.ToString(),"CoachCount"+count,delegate{
                            current.Sessions=count;current.InvalidCount=false;
                            if(count>1)current.When="week";Propose();
                        });
                    }
                }
                if(brief.Missing=="goal"){
                    for(int i=0;i<CoursePlanner.Goals.Length;i++){
                        int index=i;
                        Suggest(row,TrainingGoals(ui.LanguageEnglish)[i],"CoachGoal"+i,delegate{
                            current.Goal=CoursePlanner.Goals[index];current.Focus=null;Propose();
                        });
                    }
                }
                if(brief.Missing=="gear"){
                    var names=TrainingGear(ui.LanguageEnglish);
                    var checks=CoursePlanner.GearKeys.Select((x,i)=>ToolPane.Check(row,names[i],false)).ToArray();
                    row=ToolPane.Row(host);
                    Suggest(row,L("徒手即可","No equipment"),"CoachNoGear",delegate{current.Gear="none";Propose();});
                    Suggest(row,L("用所选器材","Use selection"),"CoachWithGear",delegate{
                        current.Gear=CoursePlanner.Pack(CoursePlanner.GearKeys.Where((x,i)=>checks[i].IsChecked==true));Propose();
                    });
                }

                var input=pane.Field(host,drafts==null?
                    L("也可以直接描述这周的想法","Or describe the week in one line"):
                    L("继续调整，例如「缩短一点」或「改到下次休息」","Refine it, e.g. “shorter” or “next break”"),"",false);
                input.Name="CoachPrompt";input.MaxLength=320;
                Action submit=delegate{
                    if(String.IsNullOrWhiteSpace(input.Text)){pane.Status.Text=L("请填写想法，或点选上面的选项。","Enter a preference or choose an option.");return;}
                    Answer(input.Text);
                };
                input.KeyDown+=delegate(object sender,KeyEventArgs e){if(e.Key==Key.Enter){e.Handled=true;submit();}};
                row=ToolPane.Row(host);
                Btn(row,L("本机试排","Plan locally"),submit,"CoachSubmit",true);
                if(first&&brief.Budget==0){
                    Line(row,L("本机可直接排课。想多比较两套，预览后再请 AI 帮忙。",
                        "Get two options offline. Ask AI for alternatives after preview."),false,12);
                    Line(Body,L("也可以从一份示例开始","Or start with an example"),true,15);
                    Template("CoachExample",L("工作日留点空","A little space on weekdays"),
                        L("下周一三五，每次 5 分钟，徒手舒展。","Next Monday, Wednesday and Friday, 5 min mobility, no gear."));
                    Template("CoachExampleBand",L("有器材的短休","A short break with a band"),
                        L("下次休息，3 分钟长带力量。","Next break, 3 min strength with a long band."));
                    Template("CoachExampleWeekend",L("周末慢下来","A quieter weekend"),
                        L("周末留 10 分钟，完整练一次八段锦。","This weekend, 10 min for one full Baduanjin session."));
                }
                if(drafts!=null){
                    if(online||adjusted)Suggest(row,L("回到本机方案","Local options"),"CoachLocal",Propose);
                    else if(!ui.HasTrainingChoice(brief))Line(row,L("只有一种合适的动作组合，已在本机排好。","One routine fits. Planned locally."),false,12);
                    else if(ui.TextAvailable)Suggest(row,ui.ServiceName+L(" 选两套…"," · Choose two…"),"CoachMimo",Confirm);
                    else Suggest(row,L("连接 ","Connect ")+ui.ServiceName+"…","CoachConnect",delegate{
                        ui.OpenDayDigest(DateTime.Today);
                        pane.Status.Text=L("请在连接设置中保存密钥，再回到这里点「刷新」。","Save a key in Connection settings, then return and refresh.");
                        Suggest(row,L("刷新","Refresh"),"CoachRefresh",Propose);
                    });
                    if(brief.Sessions==1&&brief.When!="next")Suggest(row,L("下次休息","Next break"),"CoachNext",delegate{Answer(L("下次休息","Next break"));});
                    if(brief.When!="week")Suggest(row,L("本周任选","This week"),"CoachWeek",delegate{Answer(L("本周任选","This week"));});
                }
                if(brief.Weekend!=null)Suggest(row,L("去掉周末场","Remove weekend"),"CoachRemoveWeekend",delegate{brief.Weekend=null;Propose();});
                if(lastLine.Length>0||brief.Goal!=null||brief.Budget>0)
                    Suggest(row,L("重新开始","Start over"),"CoachReset",delegate{Coach(anchor,null);});
                if(brief.Missing==null&&drafts==null){
                    if(brief.Weekend!=null&&ui.TrainingMenu(brief.Weekend).Count==0)current=brief.Weekend;
                    Line(Body,(current==brief?"":L("周末这场  ·  ","Weekend session  ·  "))+L("这个时长与器材组合暂时没有合适的动作。可以增加预留时间或更换目标。",
                        "No eligible movement fits these choices. Increase the time or choose a different goal."),true,14);
                    var recovery=ToolPane.Row(Body);
                    foreach(int n in CoursePlanner.Budgets.Where(x=>x>current.Budget))
                        Suggest(recovery,Duration(n),"CoachLonger"+n,delegate{current.RequestedSeconds=current.Budget=n;Propose();});
                    Suggest(recovery,L("换个方向","Change focus"),"CoachChangeGoal",delegate{current.Goal=current.Focus=null;Propose();});
                    Suggest(recovery,L("重选器材","Equipment"),"CoachChangeGear",delegate{current.Gear=null;Propose();});
                }
                if(drafts!=null){
                    bool only=!online&&!adjusted&&!ui.HasTrainingChoice(brief);
                    for(int i=0;i<(only?1:drafts.Length);i++)DraftCard(i,only);
                }
                Footer(delegate{Week(anchor);});
                Present(notice??(drafts==null?L("可以只回答当前问题，也可以一次说完。","Reply to this prompt or describe everything at once."):
                    L("预留包含准备、间歇和收尾。先核对日期与动作，再决定是否加入。","The time includes setup, intervals and wrap-up. Check dates and movements before adding.")));
            }

            void DraftCard(int i,bool only)
            {
                var series=drafts[i];
                var p=series[0];
                var card=Card(Body,"Paper");
                string kind=i==0?"A":"B";
                var header=ToolPane.Row(card);
                string heading=adjusted?p.Title:TrainingGoals(ui.LanguageEnglish)[Array.IndexOf(CoursePlanner.Goals,p.Goal)];
                string variant=only?"":kind+(i==0?L("  常规","  Main"):L("  备选","  Alternative"))+"    ";
                Line(header,variant+heading+"   ·   "+p.Steps.Length+L(" 项    ",p.Steps.Length==1?" move    ":" moves    "),true,15);
                Line(header,DurationLine(p),true,12,"Primary");
                Line(card,Sequence(p),false,13,"Text");
                var requirements=p.Steps.SelectMany(x=>MovementIndex[x.Id][ui.LanguageEnglish?3:2].Split('、',','))
                    .Select(x=>x.Trim()).Distinct(StringComparer.OrdinalIgnoreCase);
                Line(card,String.Join(L("、",", "),requirements));
                if(online&&i>0){
                    int a,b;
                    if(ui.ValidateActivityPlan(drafts[0][0],out a)&&ui.ValidateActivityPlan(p,out b))
                        Line(card,b==a?L("与 A 等时，换个动作组合","Same time as A, different movements"):
                            (b<a?L("比 A 少用 ","Time saved vs A · "):L("比 A 多用 ","Extra time vs A · "))+Duration(Math.Abs(a-b)),true,12,"Primary");
                }
                if(online){
                    var original=local[i][0];
                    int before,after;
                    ui.ValidateActivityPlan(original,out before);ui.ValidateActivityPlan(p,out after);
                    string delta=before==after?L("时长相同","same duration"):(after>before?"+":"−")+Duration(Math.Abs(after-before));
                    Line(card,L("本机原案   ","Local version   ")+Sequence(original)+"   ·   "+delta);
                }
                var slots=ToolPane.Row(card);
                var checks=new List<CheckBox>();
                for(int n=0;n<series.Length;n++){
                    var item=series[n];
                    string day=ui.TrainingSlot(item);
                    if(series.Length>1&&item.When=="week")day=L("第 ","Slot ")+(n+1)+L(" 场 · "," · ")+day;
                    if(n>0&&(item.Title!=p.Title||Sequence(item)!=Sequence(p)||item.BudgetSeconds!=p.BudgetSeconds||item.Rest!=p.Rest))
                        day+="   ·   "+(item.Title==Sequence(item)?"":item.Title+"   ·   ")+Sequence(item)+"   ·   "+DurationLine(item);
                    var box=ToolPane.Check(slots,day,!excluded.Contains(item));
                    box.Content=new TextBlock{Text=day,TextWrapping=TextWrapping.Wrap,MaxWidth=355};
                    box.Click+=delegate{if(box.IsChecked==true)excluded.Remove(item);else excluded.Add(item);};
                    box.Name="CoachKeep"+kind+n;checks.Add(box);
                }
                var row=ToolPane.Row(card);
                Btn(row,L("加入训练计划","Add to schedule"),delegate{
                    var selected=series.Where((x,n)=>checks[n].IsChecked==true).ToArray();
                    if(selected.Length==0){pane.Status.Text=L("请至少选择一场。","Select at least one session.");return;}
                    RequireSave(selected,new ActivityPlan[0],selected[0].Date);
                },"AdoptTraining"+kind,i==0);
                ComboBox picker=null;
                if(series.Length>1){
                    picker=ToolPane.Choices(row,L("要调整的场次","Session to edit"),
                        series.Select((x,k)=>(k+1)+" · "+ui.TrainingSlot(x)).ToArray(),0);
                    picker.Name="CoachEditSlot"+kind;
                }
                Btn(row,L("调整这场…","Edit session…"),delegate{
                    int n=picker==null?0:picker.SelectedIndex;
                    if(n<0)return;
                    Edit(series[n].Copy(),delegate{Conversation();},delegate(ActivityPlan result){
                        excluded.Remove(series[n]);
                        adjusted=true;
                        series[n]=result;
                        Conversation(L("已更新草案。点「加入训练计划」才会保存。","Preview updated. Choose Add to schedule to save."));
                    });
                },"EditTraining"+kind);
                if(p.When=="week"&&series.Length>1)Line(row,ui.TrainingSlot(p));
            }

            void Confirm()
            {
                if(!ui.TextAvailable || !ui.TrainingAvailable || profile!=ui.work.ReviewId)return;
                Page();
                string facts=ui.TrainingRequest(brief);
                string model=ui.TextModel(true);
                int generation=ui.textGeneration;
                var card=Card(Body);
                Line(card,L("发送前请核对 · ","Review before sending · ")+ui.ServiceName,true,17);
                Line(card,model+L("   ·   可能产生费用","   ·   Usage charges may apply"),true);
                if(brief.Weekend!=null)Line(card,L("周末单列的安排保留在本机。","Your separate weekend selection stays on this PC."),true);
                Line(card,L("本机已计算准备、组间间歇、换项和收尾。模型从下列方案中各选一套常规课和备选课。原话、日期、工作资料和运动档案留在本机。",
                    "Only the fields below and fixed selection instructions are shared. Your messages, dates, work and activity history stay here."));
                var box=pane.Field(Body,L("本次请求内容","This request"),facts,true);
                box.IsReadOnly=true;box.Name="TrainingPayload";box.Height=154;
                var instructions=pane.Field(Body,L("固定选课说明","Fixed instructions"),TrainingInstructions,true);
                instructions.IsReadOnly=true;instructions.Height=120;
                Btn(pane.Actions,L("确认并发送","Confirm & send"),delegate{Send(facts,model,generation);},"SendTraining",true);
                Btn(pane.Actions,L("取消","Cancel"),delegate{Conversation(L("未发送。","Not sent."));},"CancelTraining");
                Present();
            }
            async void Send(string facts,string model,int generation)
            {
                if(job!=null||closed||!ui.TextAvailable||profile!=ui.work.ReviewId ||
                    facts!=ui.TrainingRequest(brief)||model!=ui.TextModel(true)||generation!=ui.textGeneration){
                    Conversation(L("当前条件已改变，请重新核对。","Your choices changed. Please review again."));return;
                }
                Page();
                int serial=viewSerial;
                var source=job=new CancellationTokenSource();
                source.CancelAfter(TimeSpan.FromSeconds(45));
                Line(Body,L("正在比较可完整练完的方案…","Comparing complete routines…"),true,17);
                Line(Body,L("本机方案已保留，随时可以返回。","Your local preview is still available."));
                Btn(pane.Actions,L("停止等待","Stop waiting"),delegate{Conversation();},"StopTraining");
                try{
                    if(ui.digestClient==null)ui.digestClient=new MimoClient();
                    var result=await ui.digestClient.CompleteAsync(TrainingInstructions,facts,ui.TextKeyFor(model),source.Token,1200,model,true,TextPurpose.Coach);
                    if(closed||ui.disposed||ui.exiting||viewSerial!=serial||profile!=ui.work.ReviewId)return;
                    source.Token.ThrowIfCancellationRequested();
                    if(facts!=ui.TrainingRequest(brief)||!ui.TextAvailable||model!=ui.TextModel(true)||generation!=ui.textGeneration)throw new FormatException();
                    drafts=ui.DecodeTrainingDrafts(brief,result);
                    excluded.Clear();
                    online=true;
                    refreshing=true;
                    try{Conversation(L("已核对动作、器材、组数和时长。采用前请查看差异。","Availability, equipment, sets and time checked. Review changes before adding."));}
                    finally{refreshing=false;}
                }
                catch(Exception ex){
                    if(closed||ui.disposed||ui.exiting||viewSerial!=serial)return;
                    refreshing=true;
                    try{Conversation(ex is FormatException?
                        L("AI 方案未通过本机核对，保留原案。","AI suggestions did not pass local checks. Kept local options."):
                        L("未取得可用回复，已保留本机方案。可检查连接后重试。","No usable reply. Your local options remain available. Check the connection and retry."));}
                    finally{refreshing=false;}
                }
                finally{if(source==job)job=null;source.Dispose();}
            }
        }
    }
}
