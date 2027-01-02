// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        TrainingTransferDesk trainingTransfer;
        internal void OpenTrainingTransfer()
        {
            if(!coachHost.TrainingEnabled||!MayPresent||exiting||disposed)return;
            if(trainingTransfer!=null)trainingTransfer.CheckPrivacy();
            if(Activities.Damaged){OpenActivityPage();return;}
            if(trainingTransfer==null)trainingTransfer=new TrainingTransferDesk(this);
            trainingTransfer.Show();
        }
        internal string TrainingListPayload(IEnumerable<ActivityPlan> source)
        { return TrainingFilePayload(source,true); }
        internal string TrainingFilePayload(IEnumerable<ActivityPlan> source,bool legacy)
        {
            if(!coachHost.TrainingEnabled||Activities.Damaged)throw new InvalidDataException();
            var used=new HashSet<string>(Activities.Entries.Select(e=>e.PlanId));
            var live=source.Select(p=>{
                int seconds;
                var current=FindActivityPlan(p.Id);
                if(current==null||p.Stamp!=current.Stamp||used.Contains(p.Id)||
                    current.When!="next"&&current.LastDay<DateTime.Today||!ValidateActivityPlan(current,out seconds))
                    throw new InvalidDataException();
                return current;
            }).ToArray();
            return TrainingExchange.PlanFile(live,coachHost,legacy);
        }
        internal List<TrainingExchange.Receipt> TrainingReceiptPreview(string json)
        {
            return TrainingExchange.Preview(json,DateTime.UtcNow,coachHost,
                new HashSet<string>(coachHost.AllowedClipIds(settings,Int64.MaxValue)),MovementIndex,FindActivityPlan,Activities,MovementName);
        }

        // 文件是唯一的边界。页面不发现设备、不打开网络、不读取主任务与工作记录。
        sealed class TrainingTransferDesk
        {
            readonly DesktopController ui;
            readonly ToolPane pane;
            readonly ExerciseJournal book;
            readonly string profile;
            readonly bool hidden;
            bool closed;
            string L(string zh,string en) { return ui.L(zh,en); }
            StackPanel Body { get { return pane.Body; } }
            bool English { get { return ui.LanguageEnglish; } }
            Button Button(Panel parent,string name,string text,Action run,bool primary=false)
            {
                return MovementButton(pane,parent,name,text,run,primary);
            }
            static StackPanel Box(Panel parent,string role="Soft")
            {
                return MovementPanel(parent,role,new Thickness(14,9,14,10),new Thickness(0,4,0,5));
            }
            static TextBlock Line(Panel parent,string s,bool bold=false,string color=null)
            {
                var text=MovementText(s,bold?14:12,color??(bold?"Ink":"Muted"),bold);
                parent.Children.Add(text);
                return text;
            }
            static CheckBox Check(Panel parent,string name,string label)
            {
                var box=ToolPane.Check(parent,"",false);
                box.Name=name;
                box.Content=MovementText(label,14,"Ink",true);
                box.VerticalContentAlignment=VerticalAlignment.Center;
                AutomationProperties.SetName(box,label);
                return box;
            }
            internal TrainingTransferDesk(DesktopController d)
            {
                ui=d;profile=d.work.ReviewId;book=d.Activities;hidden=book.HideTitles;
                pane=new ToolPane(d.window,L("手机互通","Mobile workouts"),736,716);
                pane.View.Name="TrainingTransfer";
                EnableDialogEscapeClose(pane);
                pane.View.Closed+=delegate{closed=true;if(ui.trainingTransfer==this)ui.trainingTransfer=null;};
                Plans();
            }
            internal void Show(){if(!closed)ui.ShowTool(pane,false);}
            internal void EndForRestore(){pane.View.Close();}
            internal void CheckPrivacy()
            {
                if(!closed&&(profile!=ui.work.ReviewId||book!=ui.Activities||book.HideTitles!=hidden||book.Damaged))pane.View.Close();
            }
            bool Current()
            {
                if(closed||!ui.StillCurrent(book,pane))return false;
                if(ui.coachHost.TrainingEnabled&&profile==ui.work.ReviewId&&!book.Damaged)return true;
                pane.Status.Text=book.Damaged?ui.MovementError(book):L("当前档案已切换，请重新打开。","Profile changed. Please reopen.");
                return false;
            }
            void Page(int tab)
            {
                Body.Children.Clear();pane.Actions.Children.Clear();pane.Status.Text="";
                var navigation=ToolPane.Row(Body);
                Button(navigation,"MobilePlans",L("训练单 → 手机","Send plans"),Plans,tab==0);
                Button(navigation,"MobileReturn",L("接收练习记录","Receive practice"),Receive,tab==1);
                Button(navigation,"MobileDays",L("回看电脑档案","Send daily totals"),Days,tab==2);
                var scroll=Body.Parent as ScrollViewer;
                if(scroll!=null)scroll.ScrollToTop();
            }
            void Footer()
            {
                Button(pane.Actions,"MobileJournal",L("运动档案","Journal"),ui.OpenActivityPage);
                Button(pane.Actions,"MobileClose",L("关闭","Close"),pane.View.Close);
            }
            static string ShortId(string id)
            {
                return id.Substring(0,6).ToUpperInvariant();
            }
            void Write(string suggested,string packet,string done,Func<string> refresh)
            {
                if(!Current())return;
                try{
                    var file=ui.chooseExportPath("Forestime-plans-"+suggested+".json");
                    if(String.IsNullOrWhiteSpace(file)||!Current())return;
                    if(!String.Equals(Path.GetExtension(file),".json",StringComparison.OrdinalIgnoreCase)||
                        refresh()!=packet)throw new InvalidDataException();
                    LocalFiles.Atomic(file,LocalFiles.Utf8.GetBytes(packet));
                    pane.Status.Text=done;
                }catch(Exception){
                    pane.Status.Text=L("未导出。请检查所选安排、档案日期和保存位置，再刷新重试。","Not exported. Check the selection, date and destination, then refresh.");
                }
            }
            void Plans()
            {
                if(!Current())return;
                Page(0);
                var lead=Box(Body,"Selected");
                Line(lead,L("挑几场带到手机","Choose sessions for your phone"),true);
                Line(lead,L("选好后保存 JSON，私下传给自己的手机，在手机跟练页导入。练完后再从这里接收记录。",
                    "Save a JSON file, transfer it privately, then open it in mobile workouts. Return here after practice."));
                Line(lead,L("只含日期、安排编号与版本、动作、时长、组数和间歇。手机用内置动作名，文件不含自定义标题、对话和备注。",
                    "Only dates, IDs, versions, moves, durations, sets and rests. The phone uses built-in names. Custom titles, chats and notes stay here."));
                var choices=new List<KeyValuePair<CheckBox,ActivityPlan>>();
                var used=new HashSet<string>(book.Entries.Select(e=>e.PlanId));
                var available=ui.TrainingAgenda.Items.Where(p=>!used.Contains(p.Id)&&(p.When=="next"||p.LastDay>=DateTime.Today))
                    .OrderBy(p=>p.Date).ThenBy(p=>p.Id,StringComparer.Ordinal).ToArray();
                var line=ToolPane.Row(Body);
                Button(line,"MobileNew",L("＋ 先排课","Create plan"),delegate{ui.OpenPersonalCoach(DateTime.Today);});
                Button(line,"MobileReload",L("刷新","Refresh"),Plans);
                Line(line,L("仅列尚无记录的有效安排","Open sessions without journal entries"));
                var list=new StackPanel();Body.Children.Add(list);
                var pages=ToolPane.Row(Body);
                var preview=Box(Body,"Panel");
                var counter=Line(preview,"",true);
                var detail=Line(preview,"");
                var more=new Expander{Header=L("查看所选字段","Preview selected fields"),Foreground=UiTheme.Get("Text")};
                var json=new TextBox{IsReadOnly=true,TextWrapping=TextWrapping.Wrap,MaxHeight=115,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
                more.Content=json;preview.Children.Add(more);
                Func<ActivityPlan[]> selected=()=>choices.Where(pair=>pair.Key.IsChecked==true).Select(pair=>pair.Value).ToArray();
                var compatible=ToolPane.Check(preview,L("兼容旧版移动格式（不带修订序号）","Legacy mobile format · no revision numbers"),false);
                compatible.Name="MobileLegacyPlan";
                var export=Button(pane.Actions,"MobileSavePlans",L("导出训练单","Save plans"),delegate{
                    var picks=selected();
                    if(!Current()||picks.Length==0||String.IsNullOrEmpty(json.Text))return;
                    Write("training-"+LocalFiles.Day(DateTime.Today),json.Text,
                        L("已导出 ","Exported ")+picks.Length+L(" 场。请私下传递明文文件。"," sessions. Keep the plain file private."),
                        ()=>ui.TrainingFilePayload(picks,compatible.IsChecked==true));
                },true);
                Footer();
                Action update=delegate{
                    var pick=selected();
                    counter.Text=L("已选 ","Selected ")+pick.Length+" / 64"+L(" 场    ·    ","    ·    ")+pick.Sum(p=>p.Steps.Sum(s=>s.Sets))+L(" 组"," sets");
                    export.IsEnabled=false;json.Text="";
                    pane.Status.Text=compatible.IsChecked==true?L("旧格式不判断新旧。请仅传给可信设备。","Legacy file. Check the revision yourself."):
                        L("移动版支持修订比对。文件为明文，请私下传递。","The mobile app compares revisions. Transfer plain JSON privately.");
                    detail.Text=L("勾选后可查看文件内容。","Select sessions to preview the file.");
                    if(pick.Length==0)return;
                    if(pick.Length>64){pane.Status.Text=L("每份训练单最多 64 场。","Choose up to 64 sessions per file.");return;}
                    try{
                        json.Text=ui.TrainingFilePayload(pick,compatible.IsChecked==true);
                        detail.Text=L("确认动作、组数与间歇后再保存。","Check movements, sets and rests before saving.");
                        export.IsEnabled=true;
                    }catch(Exception){pane.Status.Text=L("这些安排已经变化。请刷新后再试。","The schedule changed. Refresh to continue.");}
                };
                compatible.Click+=delegate{update();};
                if(ui.trainingUnreadable)
                    Line(list,L("无法读取训练计划。请检查原档案，未做更改。","Schedule unavailable. No changes made."),true);
                else if(available.Length==0)
                    Line(list,L("目前没有可带走的训练安排。先找私人教练排课，再点刷新。","No open sessions. Ask the coach for a plan, then refresh."),true);
                int shown=0;
                Button next=null;
                Action showMore=delegate{
                    int last=Math.Min(shown+16,available.Length);
                    while(shown<last){
                        var plan=available[shown++];int seconds;
                        var box=Box(list);bool ok=ui.ValidateActivityPlan(plan,out seconds);
                        string label=ui.TrainingSlot(plan)+"   ·   "+(book.HideTitles?L("训练安排","Training"):plan.Title)+"   #"+ShortId(plan.Id);
                        var tick=Check(box,"MobileTake"+shown,label);tick.IsEnabled=ok;
                        if(!ok){
                            Line(box,L("当前节奏或器材不匹配，请先在训练计划中修改。","Review the tempo and equipment in your schedule."));
                            continue;
                        }
                        if(!book.HideTitles)
                            Line(box,String.Join("  →  ",plan.Steps.Select(s=>ui.MovementName(ui.coachHost.FindClip(s.Id))+" × "+s.Sets)));
                        Line(box,ui.TrainingDuration(seconds)+L("（含准备和收尾）   ·   组间 "," including setup and finish   ·   Set rest ")+ui.TrainingDuration(plan.Rest));
                        choices.Add(new KeyValuePair<CheckBox,ActivityPlan>(tick,plan));
                        tick.Checked+=delegate{update();};tick.Unchecked+=delegate{update();};
                    }
                    next.Visibility=shown<available.Length?Visibility.Visible:Visibility.Collapsed;
                };
                next=Button(pages,"MobileMorePlans",L("再看 16 场","Show 16 more"),showMore);
                showMore();update();
            }
            void Days()
            {
                if(!Current())return;
                Page(2);
                var top=Box(Body,"Selected");
                Line(top,L("按日期给手机一份只读摘要","Send a read-only period summary"),true);
                Line(top,L("汇总电脑档案中已确认的活动，含从手机导入的记录。只带日期、次数和自报分钟，不带名称、备注或编号。手机单独显示，不再计数或回传。",
                    "Includes confirmed entries in this journal, including phone imports. Only dates, counts and reported minutes. Shown separately on mobile, never added to totals or returned."));
                var controls=ToolPane.Row(Body);
                var a=ToolPane.Date(controls,L("从","From"),DateTime.Today.AddDays(-6));
                var b=ToolPane.Date(controls,L("到","To"),DateTime.Today);
                a.Name="MobileFrom";b.Name="MobileTo";
                var compat=ToolPane.Check(Body,L("兼容旧版移动格式（无法更新空日期）","Legacy mobile format · no empty days"),false);
                compat.Name="MobileLegacyDays";
                var area=new StackPanel();Body.Children.Add(area);
                string text=null;
                var write=Button(pane.Actions,"MobileSaveDays",L("导出日摘要","Save totals"),delegate{
                    if(!Current()||!a.SelectedDate.HasValue||!b.SelectedDate.HasValue||String.IsNullOrEmpty(text))return;
                    DateTime first=a.SelectedDate.Value,last=b.SelectedDate.Value;
                    Write("exercise-days-"+LocalFiles.Day(first),text,L("已保存电脑档案摘要。可传到手机只读回看。","Totals saved. Open on your phone to review."),
                        ()=>TrainingExchange.DayFile(book,first,last,compat.IsChecked==true));
                },true);
                Footer();
                Action rebuild=delegate{
                    area.Children.Clear();text=null;write.IsEnabled=false;
                    pane.Status.Text=L("可选 1 至 366 天。JSON 明文包含日期和计数，请私下传递。","Choose 1–366 days. Plain JSON contains dates and counts. Keep private.");
                    if(!a.SelectedDate.HasValue||!b.SelectedDate.HasValue)return;
                    var first=a.SelectedDate.Value;var last=b.SelectedDate.Value;
                    if(first>last||last>DateTime.Today||(last-first).Days>=366){
                        Line(area,L("请核对日期范围，只能导出今天及以前的记录。","Check the date range. Only past dates and today are allowed."),true);
                        return;
                    }
                    text=TrainingExchange.DayFile(book,first,last,compat.IsChecked==true);
                    if(text==""){Line(area,L("这段时间没有确认练过的记录。","No confirmed practice in this period."),true);return;}
                    write.IsEnabled=true;
                    var sums=book.Summary(first,last);
                    if(compat.IsChecked!=true)Line(area,sums.ActiveDays>0?
                         L("手机将更新此范围内的电脑摘要，范围外保留。","Only the selected dates will be replaced on your phone."):
                         L("此范围内无确认记录。手机确认接收后，将只移除此范围的电脑摘要。","Empty range. Confirming on your phone removes only the desktop totals in this range."),true);
                    Line(area,sums.ActiveDays+L(" 个活动日  ·  已练完 "," active days   ·   Completed ")+sums.Completed+L("  ·  部分 ","   ·   Partial ")+sums.Partial,true);
                    var byDay=book.Entries.Where(r=>r.Practiced&&r.Day>=first&&r.Day<=last).GroupBy(r=>r.Day).OrderByDescending(g=>g.Key);
                    foreach(var d in byDay){
                        var row=Box(area);
                        Line(row,LocalFiles.Day(d.Key)+L("    练完 ","    Completed ")+d.Count(e=>e.Outcome=="done")+L("    部分 ","    Partial ")+d.Count(e=>e.Outcome=="partial"),true);
                        Line(row,d.Any(e=>e.Minutes.HasValue)?
                            L("自报 ","Reported ")+d.Sum(e=>e.Minutes??0)+L(" 分钟  ·  共 "," min   ·   ")+d.Count(e=>e.Minutes.HasValue)+L(" 次填时长"," timed"):
                            L("未填实际用时","No duration reported"));
                    }
                };
                compat.Click+=delegate{rebuild();};
                a.SelectedDateChanged+=delegate{rebuild();};b.SelectedDateChanged+=delegate{rebuild();};
                Button(controls,"MobileDaysRefresh",L("刷新","Refresh"),rebuild);
                rebuild();
            }
            void Receive()
            {
                if(!Current())return;
                Page(1);
                var head=Box(Body,"Selected");
                Line(head,L("带回手机上确认的练习","Bring practice back from your phone"),true);
                Line(head,L("在手机跟练档案里选择几次练习，导出回传文件。在电脑打开后先逐条核对，再勾选保存。仅写入此电脑的运动档案，不增加工时或树木。",
                    "Choose sessions in the phone journal and export a return file. Open it here, then review and select each entry before saving. Work and tree counts stay unchanged."));
                Line(head,L("手机开始日决定归档日期。未确认、跳过或仅观看不会计入已练。","The phone's start date is preserved. Only confirmed practice counts."));
                Button(head,"MobileOpenJson",L("打开手机回传文件…","Open return file…"),delegate{
                    var picker=new Microsoft.Win32.OpenFileDialog{
                        Title=L("选择手机练习回传","Choose a workout return file"),
                        CheckFileExists=true,Multiselect=false,Filter="JSON |*.json"
                    };
                    try{
                        if(picker.ShowDialog(pane.View)==true)Preview(TrainingExchange.Read(picker.FileName));
                    }catch(Exception){
                        pane.Status.Text=L("无法读取文件，请检查大小和访问权限。","Cannot read this file. Check its size and permissions.");
                    }
                },true);
                pane.Status.Text=L("仅使用自己手机的 JSON 文件。一次最多 128 条，512 KiB。","Use JSON from your own phone only. Up to 128 entries, 512 KiB.");
                Footer();
            }
            string Problem(string code)
            {
                switch(code){
                    case "clock":return L("手机时间超前。请核对两台设备的时间，再导入。","Check both device clocks before importing.");
                    case "version":return L("动作、版本或节奏不匹配，请更新后重新导出。","Unsupported movement, version or pace. Update and export again.");
                    case "repeat":return L("回传文件中有重复编号。","Duplicate ID within this file.");
                    case "exists":return L("已在档案中。若手机后来补填，可在本机订正。","Already recorded. Correct any later changes in the journal.");
                    case "removed":return L("记录已在本机删除，不会恢复。","Deleted locally. It will not be restored.");
                    case "stale":return L("原训练安排已移除、修改或不属于此档案。可在日历中手工补记。","The plan changed, was removed or belongs to another journal. Log manually if needed.");
                    case "overlap":return L("此安排已有练习。请核对已有记录。","This plan already has an entry. Review the original.");
                    default:return L("字段或时长无效。","Invalid details or duration.");
                }
            }
            internal void Preview(string json)
            {
                if(!Current())return;
                List<TrainingExchange.Receipt> entries;
                try{entries=ui.TrainingReceiptPreview(json);}
                catch(Exception){
                    Receive();
                    pane.Status.Text=L("请选择手机跟练档案导出的有效回传文件，工作清单和只读摘要不能作为回传。","Select a valid mobile workout return file. Work lists and read-only totals cannot be imported here.");
                    return;
                }
                Page(1);
                var head=Box(Body,"Selected");
                int ready=entries.Count(r=>r.Allowed);
                Line(head,L("可核对 ","To review ")+ready+L(" 条   ·   已排除 ","   ·   Excluded ")+(entries.Count-ready),true);
                Line(head,L("请核对日期、动作、组数和实际结果。按手机开始日保存，每个安排只能选一条回传。","Check the date, movements, sets and result. The phone's start day is kept. Select at most one entry for each plan."));
                if(!book.Enabled)Line(head,L("本次导入只保存勾选内容，不会开启自动记录。","This import leaves automatic recording off."));
                var choices=new Dictionary<CheckBox,TrainingExchange.Receipt>();
                int generation=book.Generation;
                Action update=null;
                for(int i=0;i<entries.Count;i++){
                    var info=entries[i];var row=info.Row;
                    var panel=Box(Body,info.Allowed?"Soft":"Panel");
                    string prefix=(i+1).ToString("00")+"   ";
                    if(!info.Allowed){
                        Line(panel,prefix+(row==null?"":row.Start.ToString("MM.dd HH:mm")+"   ")+Problem(info.Issue));
                        if(info.Existing!=null&&row!=null){
                            var saved=book.Find(info.Existing);
                            if(saved!=null&&(row.Outcome!=saved.Outcome||row.ConfirmedSteps!=saved.ConfirmedSteps||row.Minutes!=saved.Minutes)){
                                Func<ExerciseEntry,string> label=r=>ExerciseExport.Report(r.Outcome,English)+L(" · 确认 "," · Confirmed ")+
                                    r.ConfirmedSteps+"/"+r.PlannedSteps+(r.Minutes.HasValue?" · "+r.Minutes+L(" 分"," min"):"");
                                Line(panel,L("手机  ","Phone  ")+label(row)+L("    /    电脑  ","    /    Computer  ")+label(saved),true);
                                if(info.Issue=="exists"&&saved.Id==row.Id&&row.StartedUtc==saved.StartedUtc&&
                                    row.EndedUtc==saved.EndedUtc&&row.ClipId==saved.ClipId&&row.MobileSteps==saved.MobileSteps&&
                                    row.PlanId==saved.PlanId&&row.ZoneOffset==saved.ZoneOffset&&row.PlayedMs==saved.PlayedMs){
                                    bool armed=false;
                                    var fix=Button(panel,"MobileCorrect"+i,L("用手机结果订正…","Use phone result…"),delegate{});
                                    fix.Click+=delegate{
                                        if(!Current())return;
                                        if(!armed){armed=true;fix.Content=L("确认更新结果与分钟","Confirm result & minutes");return;}
                                        if(book.Generation!=generation||!book.Confirm(saved.Id,saved.Revision,row.Outcome,row.Minutes,row.ConfirmedSteps,saved.Note)){
                                            pane.Status.Text=L("档案已变化，请重新预览。","Journal changed. Review again.");return;
                                        }
                                        Preview(json);pane.Status.Text=L("已订正，电脑标题和备注保留。可从运动档案撤销。","Corrected. Title and notes kept. Undo in Journal.");
                                    };
                                }
                            }
                        }
                        if(row!=null&&(info.Issue=="overlap"||info.Issue=="stale")){
                            bool armed=false;
                            var separate=Button(panel,"MobileSeparate"+i,L("作为独立练习保留…","Keep as separate practice…"),delegate{});
                            separate.Click+=delegate{
                                if(!Current())return;
                                if(!armed){armed=true;separate.Content=L("确认是另一次练习","Confirm a distinct session");return;}
                                var copy=row.Copy();copy.PlanId="";copy.Title=String.Join(" · ",info.Parts.Select(s=>ui.MovementName(ui.coachHost.FindClip(s.Id))));
                                if(book.Generation!=generation||!book.ImportPhone(new List<ExerciseEntry>{copy},generation)){
                                   pane.Status.Text=L("未能保存，请重新预览。","Not saved. Review again.");return;
                                }
                                Preview(json);pane.Status.Text=L("已保存为独立练习，原安排未改变。","Saved separately. Original plan unchanged.");
                            };
                        }
                        if(info.Existing!=null)Button(panel,"MobileExisting"+i,L("查看已有记录","View original"),delegate{ui.OpenActivityEntry(info.Existing);});
                        continue;
                    }
                    string title=book.HideTitles?ExerciseExport.Type(row.Kind,English):row.Title;
                    string mark=info.Plan==null?L("手机自选","On phone"):L("关联安排 #","Plan #")+ShortId(row.PlanId);
                    var check=Check(panel,"MobileAccept"+i,prefix+title+"   ·   "+mark);
                    choices.Add(check,info);
                    check.Checked+=delegate{
                        if(row.PlanId!="")foreach(var other in choices)
                            if(other.Key!=check&&other.Value.Row.PlanId==row.PlanId)other.Key.IsChecked=false;
                        update();
                    };
                    check.Unchecked+=delegate{update();};
                    string local=row.Start.ToString("yyyy.MM.dd HH:mm")+"   "+TrainingExchange.Zone(row.ZoneOffset);
                    var computer=new DateTime(row.StartedUtc,DateTimeKind.Utc).ToLocalTime();
                    if(computer!=row.Start)local+=L("   ·   电脑时间 ","   ·   Desktop ")+computer.ToString("yyyy.MM.dd HH:mm");
                    Line(panel,local);
                    if(info.OtherDay)Line(panel,L("练习日期与原安排不同。原安排为 ","Different date from the plan   ·   ")+ui.TrainingSlot(info.Plan),true);
                    var status=ExerciseExport.Report(row.Outcome,English);
                    string result=status+(row.Practiced?
                        L("    确认 ","    Confirmed ")+row.ConfirmedSteps+"/"+row.PlannedSteps+L(" 组"," sets")+
                        (row.Minutes.HasValue?L("    自报 ","    Reported ")+row.Minutes+L(" 分钟"," min"):L("    未填时长","    No duration reported")):
                        L("    不计为已练","    Not counted as exercise"));
                    Line(panel,result,true);
                    string playback=L("播放 ","Playback ")+ui.ActivityDuration(row.PlayedMs)+L("    播完 ","    Played ")+row.PlayedSteps+"/"+row.PlannedSteps+L("    跳过 ","    Skipped ")+row.SkippedSteps;
                    var detail=new StackPanel();
                    foreach(var part in info.Parts){
                        var spec=ui.coachHost.FindClip(part.Id);
                        Line(detail,(book.HideTitles?ExerciseExport.Type(MovementIndex[part.Id][1],English):ui.MovementName(spec))+
                            "   ·   "+part.Sets+" × "+ui.TrainingDuration(part.Seconds)+L("    播完 ","    Played ")+part.Played+L("    跳过 ","    Skipped ")+part.Skipped);
                    }
                    panel.Children.Add(new Expander{Header=playback,Content=detail,Margin=new Thickness(0,4,0,2),Foreground=UiTheme.Get("Muted")});
                }
                var apply=Button(pane.Actions,"MobileApply",L("保存勾选项","Save selected"),delegate{
                    if(!Current())return;
                    try{
                        var fresh=ui.TrainingReceiptPreview(json);
                        var picks=choices.Where(x=>x.Key.IsChecked==true).Select(x=>entries.IndexOf(x.Value)).ToArray();
                        if(!picks.Any()||generation!=book.Generation||picks.Any(i=>!fresh[i].Allowed||
                            fresh[i].Row.Id!=entries[i].Row.Id||fresh[i].Row.Title!=entries[i].Row.Title)){
                            Preview(json);
                            pane.Status.Text=L("档案或训练安排已变化，请重新核对。","The journal or plan changed. Review it again.");
                            return;
                        }
                        var rows=picks.Select(i=>fresh[i].Row).ToList();
                        if(!book.ImportPhone(rows,generation)){pane.Status.Text=ui.MovementError(book);return;}
                        Page(1);
                        var card=Box(Body,"Selected");
                        Line(card,L("已导入 ","Imported ")+rows.Count+L(" 条   ·   确认练习 ","   ·   Confirmed ")+rows.Count(r=>r.Practiced),true);
                        Line(card,L("可以打开任一天补填结果或修正记录。","Open any day to complete or correct an entry."));
                        foreach(var day in rows.GroupBy(r=>r.Day).OrderByDescending(g=>g.Key))
                            Button(card,"MobileImported"+day.Key.ToString("yyyyMMdd"),LocalFiles.Day(day.Key)+"   ·   "+day.Count()+L(" 条  ›"," entries  ›"),delegate{ui.OpenActivityDay(day.Key);});
                        int savedGeneration=book.Generation;
                        Button(pane.Actions,"MobileUndo",L("撤销本次","Undo import"),delegate{
                            if(!Current())return;
                            if(book.Generation!=savedGeneration||!book.CanUndo){pane.Status.Text=L("档案已有新变化，请返回日历核对。","Journal changed. Check it from the calendar.");return;}
                            if(!book.Undo()){pane.Status.Text=ui.MovementError(book);return;}
                            Preview(json);
                            pane.Status.Text=L("已撤销本次导入。","Import undone.");
                        });
                        Footer();
                        pane.Status.Text=L("已保存至本机，工作统计不变。","Saved locally. Work totals unchanged.");
                    }catch(Exception){
                        pane.Status.Text=L("请重新核对档案和文件。","Please review the journal and file again.");
                    }
                },true);
                Footer();
                update=delegate{
                    var selected=choices.Where(pair=>pair.Key.IsChecked==true).Select(pair=>pair.Value.Row).ToArray();
                    apply.IsEnabled=selected.Length>0;
                    pane.Status.Text=L("勾选 ","Selected ")+selected.Length+L(" 条   ·   确认练习 ","   ·   Confirmed ")+selected.Count(r=>r.Practiced)+
                        L("   ·   新增工时和树木均为 0","   ·   No extra work or trees");
                };
                update();
            }
        }
    }
}
