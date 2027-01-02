// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.CompilerServices;
using System.Runtime.Serialization;
using System.Security.Cryptography;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        // 每个 Windows 资料库和同步账户单独保留小径选择。只保存稳定编号，名称和工时始终从当前记录读取。
        [DataContract]
        sealed class TrailWeek
        {
            [DataMember] internal string Week,Project;
            [DataMember] internal string[] Nodes = new string[0];
            [DataMember] internal int Season;
            [DataMember] internal bool Detached;
        }
        [DataContract]
        sealed class TrailShelf
        {
            [DataMember] internal int Kept,Placed;
        }
        sealed class TrailView
        {
            internal string Scope, Focus, Notice, Fingerprint;
            internal DateTime Week;
            internal bool Visit,FocusRequested,TrailNames;
            internal string[] Ids=new string[0],Stamps=new string[0];
            internal Dictionary<string,int> Tokens=new Dictionary<string,int>();
            internal int Token(string id){
                int n;
                if(!Tokens.TryGetValue(id,out n)){n=Tokens.Count+1;Tokens.Add(id,n);}
                return n;
            }
        }
        readonly ConditionalWeakTable<WalkSession,TrailView> trailViews=new ConditionalWeakTable<WalkSession,TrailView>();
        string cachedTrailPath,cachedHallPath;
        TrailWeek cachedTrail;
        TrailShelf cachedHall;
        DateTime cachedTrailWrite,cachedHallWrite;
        string TrailFolderScope()
        {
            return LocalFiles.Hash("trail-v1\n"+settings.Work.ReviewId+"\n"+(settings.Cloud.Email??"").Trim().ToUpperInvariant());
        }
        TrailView TrailFor(WalkSession s)
        {
            string scope=TrailFolderScope();
            TrailView v;
            if(trailViews.TryGetValue(s,out v)&&scope==v.Scope)return v;
            trailViews.Remove(s);
            v=new TrailView{Scope=scope,Week=WorkStatistics.WeekStart(DateTime.Today)};
            trailViews.Add(s,v);
            return v;
        }
        string TrailPath(DateTime week,bool hall=false){
            return Path.Combine(store.DirectoryPath,"garden-trail-"+TrailFolderScope()+"-"+(hall?"shelf":LocalFiles.Day(week))+".protected");
        }
        static DateTime TrailWriteTime(string file)
        {
            if(!File.Exists(file))return DateTime.MinValue;
            if((File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException();
            return File.GetLastWriteTimeUtc(file);
        }
        static bool TrailFileProblem(Exception ex){
            return ex is IOException||ex is UnauthorizedAccessException||ex is InvalidDataException||ex is CryptographicException||
                ex is ArgumentException||ex is SerializationException||ex is System.Xml.XmlException||ex is System.Security.SecurityException;
        }
        TrailWeek ReadTrail(DateTime week)
        {
            if(store==null)return new TrailWeek{Week=LocalFiles.Day(week)};
            string path=TrailPath(week);
            var changed=TrailWriteTime(path);
            if(path==cachedTrailPath&&changed==cachedTrailWrite&&cachedTrail!=null)return cachedTrail;
            var data=changed==DateTime.MinValue?new TrailWeek{Week=LocalFiles.Day(week)}:LocalFiles.Parse<TrailWeek>(LocalFiles.ReadSecret(path));
            if(data==null||data.Week!=LocalFiles.Day(week)||data.Nodes==null||data.Nodes.Length>12||
               data.Nodes.Any(x=>String.IsNullOrEmpty(x)||x.Length>128)||data.Nodes.Distinct().Count()!=data.Nodes.Length||
               data.Season<0||data.Season>4||data.Project!=null&&!ProjectBook.IsValidProjectId(data.Project))throw new InvalidDataException();
            cachedTrail=data;cachedTrailPath=path;cachedTrailWrite=changed;
            return data;
        }
        TrailShelf ReadTrailShelf()
        {
            if(store==null)return new TrailShelf();
            string path=TrailPath(DateTime.Today,true);
            var changed=TrailWriteTime(path);
            if(path==cachedHallPath&&changed==cachedHallWrite&&cachedHall!=null)return cachedHall;
            var data=changed==DateTime.MinValue?new TrailShelf():LocalFiles.Parse<TrailShelf>(LocalFiles.ReadSecret(path));
            if(data==null||data.Kept<0||data.Kept>15||data.Placed<0||data.Placed>4||
               data.Placed>0&&(data.Kept&(1<<(data.Placed-1)))==0)throw new InvalidDataException();
            cachedHall=data;cachedHallPath=path;cachedHallWrite=changed;
            return data;
        }
        static int TrailSeason(TrailWeek route,DateTime monday)
        {
            int quarter=(monday.AddDays(3).Month%12)/3;
            return route.Season!=0?route.Season:quarter==0?4:quarter;
        }
        string[] TrailMembers(TrailWeek route)
        {
            var project=Projects.Find(route.Project);
            if(project==null||project.Archived||Projects.Flags.HideProjectEntry||route.Detached)return new string[0];
            return route.Nodes.Where(id=>{var p=settings.Planner.Find(id);return p!=null&&p.ProjectId==route.Project;}).ToArray();
        }
        static string TrailStamp(TrailWeek route,TrailShelf shelf){return LocalFiles.Hash(LocalFiles.Json(route)+"|"+LocalFiles.Json(shelf));}
        string GardenActionStamp(ScheduledPlan p)
        {
            if(p==null)return "";
            var entries=Notes.Entries.Where(t=>t.PlannerId==p.Id).OrderBy(t=>t.Id,StringComparer.Ordinal)
                .Select(t=>new {t.Id,t.Achievement,t.Outcome,steps=t.Items.Select(i=>new {i.Key,i.Text,i.Done,i.Included}).ToArray()}).ToArray();
            return LocalFiles.Hash(LocalFiles.Json(p)+"|"+new System.Web.Script.Serialization.JavaScriptSerializer{MaxJsonLength=Int32.MaxValue}.Serialize(entries));
        }
        bool GardenValid(WalkSession s,int index,out ScheduledPlan p)
        {
            p=null;TrailView state;
            if(s.FutureDay!=DateTime.Today||s.FutureSlots==null||s.FutureStamps==null||index<0||
               index>=s.FutureSlots.Length||index>=s.FutureStamps.Length||!trailViews.TryGetValue(s,out state))return false;
            if(state.Scope!=TrailFolderScope())return false;
            var current=settings.Planner.Find(s.FutureSlots[index]);
            if(current==null||s.FutureStamps[index]!=GardenActionStamp(current))return false;
            var garden=CurrentGarden(s);
            var item=(s.FutureAnnual?garden.Goals:garden.Items).ElementAtOrDefault(s.FuturePage*8+index);
            if(item==null||item.Id!=current.Id)return false;
            p=current;return true;
        }
        void RefreshChangedPlot(WalkSession s)
        {
            TrailFor(s).Notice=L("内容有变化，已刷新。请重新选择。","Plans changed. Please choose again.");
            PostWalk(s,FutureView(s,s.FuturePage,false,s.FutureAnnual));
        }
        void OpenGardenAt(ScheduledPlan target,bool trail=false,DateTime? week=null)
        {
            if(target!=null&&settings.Planner.Find(target.Id)!=target){PlanNotice(L("计划已变化，请重新选择。","Choose the plan again."));return;}
            if(engine.IsBreak&&(BreakRestEditorOpen||engine.Remaining(DateTime.UtcNow)<=10000)||reminder!=null||settings.PendingReminder||duePane!=null){
                PlanNotice(L("请先处理提醒或完成休息设置。","Finish the reminder or break settings first."));return;
            }
            OpenWalk(false);
            if(walk==null||walk.Failed||walk.InitialSurface!=BreakSurface.Walk)return;
            var cursor=TrailFor(walk);
            cursor.Focus=target==null?null:target.Id;cursor.FocusRequested=target!=null;cursor.Visit=trail;
            cursor.Week=WorkStatistics.WeekStart(week??DateTime.Today);
            walk.FutureProject=target!=null||trail?null:planProject;
            if(walk.Rendered&&walk.AtlasSent&&walk.FutureSlots!=null){
                PostWalk(walk,FutureView(walk,0,false,false));return;
            }
            walk.PendingFuture=true;
            if(walk.Rendered&&walk.AtlasSent)ShowFutureWhenReady(walk);
        }
        object TrailPacket(TrailView v,GardenSnapshot garden,bool reveal)
        {
            v.Ids=v.Stamps=new string[0];v.Fingerprint=null;
            try{
                var route=ReadTrail(v.Week);var shelf=ReadTrailShelf();
                string[] ids=TrailMembers(route);
                var data=garden.Items.Where(t=>ids.Contains(t.Id)).ToDictionary(t=>t.Id);
                // 苗圃筛选与小径可选不同项目。小径只为用户勾选的节点计算状态。
                v.Ids=ids;v.Stamps=ids.Select(id=>GardenActionStamp(settings.Planner.Find(id))).ToArray();
                v.Fingerprint=TrailStamp(route,shelf);
                var nodes=ids.Select((id,i)=>{
                    var p=settings.Planner.Find(id);GardenPlot plant;
                    bool has=data.TryGetValue(id,out plant);
                    long ticks=has?0:SummaryOf(p).Ticks;
                    return new {slot=i,key=v.Token(id),category=p.Category,stage=has?plant.Stage:p.Done?3:ticks>=WorkStatistics.TreeTicks?2:ticks>0?1:0,
                        title=reveal?p.Title:null};
                }).ToArray();
                return new {season=TrailSeason(route,v.Week),nodes,kept=shelf.Kept,placed=shelf.Placed,detached=route.Detached,
                   missing=Projects.Flags.HideProjectEntry||route.Detached?0:route.Nodes.Length-ids.Length,
                   current=v.Week==WorkStatistics.WeekStart(garden.Today),blocked=Projects.Flags.HideProjectEntry};
            }catch(Exception ex){
                if(!TrailFileProblem(ex))throw;
                return new{nodes=new object[0],error=true};
            }
        }
        void TrailCommand(WalkSession session,string action,int index)
        {
            var v=TrailFor(session);
            if(action=="trailSettings"){OpenTrailSettings(session,v.Week);return;}
            try{
                var route=ReadTrail(v.Week);
                var hall=ReadTrailShelf();
                var ids=TrailMembers(route);
                if(v.Fingerprint!=TrailStamp(route,hall)||session.FutureDay!=DateTime.Today||!ids.SequenceEqual(v.Ids)||
                   !ids.Select(id=>GardenActionStamp(settings.Planner.Find(id))).SequenceEqual(v.Stamps)){
                    RefreshChangedPlot(session);return;
                }
                if(action=="trailPlot"&&index>=0&&index<ids.Length){
                    v.Focus=ids[index];v.FocusRequested=true;
                    session.FutureProject=null;
                    PostWalk(session,FutureView(session,0,false,false));return;
                }
                if(action=="trailCollect"&&ids.Length>0&&index==TrailSeason(route,v.Week)){
                    hall=new TrailShelf{Kept=hall.Kept|(1<<(index-1)),Placed=index};
                }else if(action=="trailDisplay"&&index>=0&&index<=4&&(index==0||(hall.Kept&(1<<(index-1)))!=0)){
                    hall=new TrailShelf{Kept=hall.Kept,Placed=index};
                }else return;
                string file=TrailPath(v.Week,true);
                TrailWriteTime(file);LocalFiles.SaveSecret(file,LocalFiles.Json(hall));cachedHall=null;
                v.Notice=action=="trailCollect"?L("已收藏并摆在入口。","Saved and placed at the gate."):L("入口摆设已更新。","Gate ornament updated.");
            }catch(Exception ex){
                if(!TrailFileProblem(ex))throw;
                v.Notice=L("纪念暂未保存，请检查本机存储。","Unable to save the keepsake. Check storage.");
            }
            PostWalk(session,FutureView(session,session.FuturePage,session.FutureReveal,false));
        }

        void OpenTrailSettings(WalkSession session,DateTime day)
        {
            var pane=new ToolPane(window,L("项目小径","Project trail"),623,647);
            var scope=TrailFolderScope();
            bool alive=true;
            pane.View.Closed+=delegate{alive=false;};
            var library=Projects.Projects.Where(p=>p!=null&&!p.Archived).OrderBy(p=>p.Name).ToList();
            if(Projects.Flags.HideProjectEntry||Projects.IsFutureSchemaReadOnly){
                pane.Status.Text=L("请先恢复项目入口或使用可写的资料库。","Enable projects or use a writable profile.");
                pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
                PlanPane(pane);return;
            }
            if(library.Count==0){
                pane.Body.Children.Add(ToolPane.Label(L("先建一个项目，把计划归入这个项目，再选路旁要出现的节点。","Create a project, assign plans to it, then choose your trail stops."),true));
                pane.Button(pane.Actions,L("新建项目","New project"),delegate{
                    pane.View.Close();OpenCreateOrEditProjectDialog(null,x=>OpenTrailSettings(session,day));
                },true).Name="TrailNewProject";
                pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
                PlanPane(pane);return;
            }
            var nav=ToolPane.Row(pane.Body);
            var today=WorkStatistics.WeekStart(DateTime.Today);
            var when=PDate(nav,L("周一","Monday"),WorkStatistics.WeekStart(day));when.Name="TrailWeekStart";
            pane.Button(nav,L("本周","This week"),()=>when.SelectedDate=today,false);
            var settingsRow=ToolPane.Row(pane.Body);
            settingsRow.Children.Add(PText(L("项目","Project"),12,"Ink",true));
            var project=ToolPane.Choices(settingsRow,L("项目","Project"),library.Select(p=>p.Name).ToArray(),0);
            project.Width=230;project.Name="TrailProject";
            settingsRow.Children.Add(PText(L("季节","Season"),12,"Ink",true));
            var season=ToolPane.Choices(settingsRow,L("季节","Season"),new[]{
                L("按这周的月份","By calendar month"),L("春 · 桃花","Spring blossoms"),L("夏 · 萤火","Summer fireflies"),L("秋 · 枫叶","Autumn maples"),L("冬 · 初雪","Winter snow")},0);
            season.Width=175;season.Name="TrailSeason";
            var details=ToolPane.Label("",true);details.Name="TrailTotal";
            pane.Body.Children.Add(PCard(details,"Soft",11,9));
            var intro=ToolPane.Label(L("仅勾选的计划会沿路出现，最多 12 项。项目用时按周统计，同一时段只计一次。","Choose up to 12 trail stops. Weekly project time counts overlapping sessions only once."),false);
            pane.Body.Children.Add(intro);
            var search=pane.Field(pane.Body,L("查找项目内的计划","Find a plan in this project"),"",false);search.Name="TrailSearch";
            var checks=new StackPanel();
            pane.Body.Children.Add(new ScrollViewer{Content=checks,Height=180,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,HorizontalScrollBarVisibility=ScrollBarVisibility.Disabled});
            var caption=ToolPane.Label("",false);
            pane.Body.Children.Add(caption);
            pane.Body.Children.Add(ToolPane.Label(L("仅在本机加密保存。小径纪念只作摆设，不增加树木、工时或已完成事项。","Encrypted on this device. Keepsakes never change tree counts, work time or completion."),false));
            var saved=new TrailWeek();
            DateTime monday=today;
            bool changing=false,valid=false;
            var selected=new List<string>();
            var stamps=new Dictionary<string,string>(StringComparer.Ordinal);
            var options=new List<ScheduledPlan>();
            string id=null;
            Action<bool> finish=null;
            var apply=pane.Button(pane.Actions,L("保存并散步","Save & walk"),()=>finish(false),true);
            apply.Name="TrailSave";
            var detach=pane.Button(pane.Actions,L("解除本周关联","Detach week"),()=>finish(true),false);
            detach.Name="TrailToggle";
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
            Action status=()=>{
                apply.IsEnabled=valid&&selected.Count>0&&selected.Count<=12;
                caption.Text=selected.Count+L(" / 12 个节点 · 按勾选顺序排列"," / 12 stops · In selection order")+(saved.Detached?L("　已解除，可恢复"," · Detached, can restore"):"");
                if(selected.Count>0)
                    caption.Text+=Environment.NewLine+String.Join("  →  ",selected.Select(key=>settings.Planner.Find(key)).Where(p=>p!=null)
                        .Select(p=>DigestFacts.Clip(p.Title,16)));
            };
            Action redraw=()=>{
                checks.Children.Clear();
                int count=0;
                foreach(var p in options.Where(t=>t.Title.IndexOf(search.Text.Trim(),StringComparison.CurrentCultureIgnoreCase)>=0)){
                    var source=p;
                    string label=(p.Done?"✓  ":"")+p.Title+"    "+PlanDates(p,true);
                    var check=ToolPane.Check(checks,label,selected.Contains(p.Id));
                    check.Name="TrailPick";check.Tag=p.Id;check.ToolTip=label;
                    check.Content=new TextBlock{Text=label,TextWrapping=TextWrapping.Wrap,MaxWidth=447,Foreground=UiTheme.Get("Text")};
                    check.Click+=delegate{
                        if(check.IsChecked==true){
                            if(selected.Count>=12){check.IsChecked=false;pane.Status.Text=L("先取消一项，再添加节点。","Deselect a stop first.");return;}
                            if(!selected.Contains(source.Id))selected.Add(source.Id);
                        }else selected.Remove(source.Id);
                        pane.Status.Text="";status();
                    };
                    count++;
                }
                if(count==0)checks.Children.Add(ToolPane.Label(options.Count==0?L("项目中还没有计划。请先在「我的计划」把任务归到这个项目。","Assign a plan to this project in My plans first."):L("没有匹配项。","No matches."),false));
                status();
            };
            Action choose=()=>{
                if(changing||project.SelectedIndex<0)return;
                id=library[project.SelectedIndex].Id;
                options=settings.Planner.Items.Values.Where(p=>p.ProjectId==id).OrderBy(p=>p.Done)
                    .ThenByDescending(p=>p.In(new PlanPeriod(monday,PlanScale.Week))).ThenBy(p=>p.Due??"z").ThenBy(p=>p.Title).ToList();
                stamps.Clear();foreach(var p in options)stamps[p.Id]=LocalFiles.Hash(LocalFiles.Json(p));
                selected.Clear();if(saved.Project==id)selected.AddRange(saved.Nodes.Where(stamps.ContainsKey));
                var summary=GetProjectProjection().Summarize(id,LocalFiles.Day(monday),LocalFiles.Day(monday.AddDays(6)));
                details.Text=monday.ToString("MM/dd")+" – "+monday.AddDays(6).ToString("MM/dd")+"   ·   "+Spent(summary.WorkTicks)+
                    L("   ·   有记录 ","   ·   Active ")+summary.ActiveDays+L(" 天",summary.ActiveDays==1?" day":" days");
                pane.Status.Text=saved.Project==id&&saved.Nodes.Length>selected.Count?L("移除或已转到其他项目的节点暂时隐藏。","Removed or reassigned stops are hidden."):"";
                detach.Visibility=saved.Project==id?Visibility.Visible:Visibility.Collapsed;
                search.Text="";redraw();
            };
            Action reset=()=>{
                if(changing||!when.SelectedDate.HasValue)return;
                valid=false;changing=true;
                try{
                    monday=WorkStatistics.WeekStart(when.SelectedDate.Value);
                    when.SelectedDate=monday;
                    saved=ReadTrail(monday);
                    int index=library.FindIndex(p=>p.Id==(saved.Project??planProject??Projects.ActiveDefaultProjectId(LocalFiles.Day(monday))));
                    project.SelectedIndex=Math.Max(0,index);season.SelectedIndex=saved.Season;
                    detach.Visibility=saved.Project==null?Visibility.Collapsed:Visibility.Visible;
                    detach.Content=saved.Detached?L("恢复关联","Restore trail"):L("解除关联","Detach trail");
                    valid=true;
                }catch(Exception ex){
                    if(!TrailFileProblem(ex))throw;
                    pane.Status.Text=L("小径存档暂不可读，本次不会覆盖。","Trail settings unavailable. Original data kept.");
                    checks.Children.Clear();apply.IsEnabled=detach.IsEnabled=false;
                }finally{changing=false;}
                if(valid){detach.IsEnabled=true;choose();}
            };
            finish=toggle=>{
                if(!valid||!alive||scope!=TrailFolderScope()||Projects.Flags.HideProjectEntry||Projects.IsFutureSchemaReadOnly)return;
                try{
                    var current=ReadTrail(monday);
                    if(LocalFiles.Json(current)!=LocalFiles.Json(saved)){reset();pane.Status.Text=L("小径已更新，请重新核对。","Trail changed. Please review again.");return;}
                    var next=toggle?new TrailWeek{Week=saved.Week,Project=saved.Project,Nodes=saved.Nodes,Season=saved.Season,Detached=!saved.Detached}:
                       new TrailWeek{Week=LocalFiles.Day(monday),Project=id,Nodes=selected.ToArray(),Season=season.SelectedIndex};
                    if(!next.Detached&&(next.Nodes.Length==0||TrailMembers(next).Length==0||
                        !toggle&&next.Nodes.Any(key=>!stamps.ContainsKey(key)||LocalFiles.Hash(LocalFiles.Json(settings.Planner.Find(key)))!=stamps[key]))){
                        pane.Status.Text=L("项目或节点已变化，请重新打开选择。","The project or plans changed. Reopen and choose again.");return;
                    }
                    LocalFiles.SaveSecret(TrailPath(monday),LocalFiles.Json(next));cachedTrail=null;
                    if(session!=null&&session==walk&&session.FutureSlots!=null&&session.Rendered&&session.InitialSurface==BreakSurface.Walk){
                        var v=TrailFor(session);v.Week=monday;v.Visit=true;
                        v.Notice=next.Detached?L("已解除关联，可在设置中恢复。","Detached. Restore in settings."):L("小径已更新。","Trail updated.");
                        PostWalk(session,FutureView(session,0,false,false));
                    }
                    if(toggle){reset();pane.Status.Text=next.Detached?L("已解除关联。再次点击可恢复。","Detached. Restore at any time."):L("已恢复本周选择。","Trail restored.");return;}
                    pane.View.Close();
                    if(session==null)OpenGardenAt(null,true,monday);
                }catch(Exception ex){
                    if(!TrailFileProblem(ex))throw;
                    pane.Status.Text=L("未能保存，请检查本机存储。","Could not save. Check local storage.");
                }
            };
            search.TextChanged+=delegate{redraw();};
            project.SelectionChanged+=delegate{choose();};when.SelectedDateChanged+=delegate{reset();};
            reset();EnableDialogEscapeClose(pane);
            if(session!=null&&session.View.IsVisible)pane.View.Owner=session.View;
            else if(window.IsVisible)pane.View.Owner=window;
            ShowTool(pane,false);
        }
    }
}
