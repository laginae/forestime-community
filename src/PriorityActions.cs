// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        StackPanel libraryPriority;
        // 一起保存“明天重点”的引用和计划。撤销这次复盘时也恢复原引用。
        void CommitReflection(List<ScheduledPlan> batch,ScheduledPlan focus,string message)
        {
            if(focus==null){CommitProposals(batch,message);return;}
            var book=settings.Planner;
            string then=book.ReviewFocusDay,prior=book.ReviewFocusId;
            string day=LocalFiles.Day(DateTime.Today.AddDays(1));
            book.ReviewFocusDay=day;book.ReviewFocusId=focus.Id;
            try{CommitProposals(batch,message);}
            catch{book.ReviewFocusDay=then;book.ReviewFocusId=prior;throw;}
            var undo=undoPlan;
            undoPlan=delegate{
                if(book!=settings.Planner||book.ReviewFocusDay!=day||book.ReviewFocusId!=focus.Id)
                    throw new ArgumentException(L("明天重点已有变化，请重新核对。","Tomorrow’s priority changed. Review again."));
                undo();book.ReviewFocusDay=then;book.ReviewFocusId=prior;
            };
        }

        void DrawMorningPriority(Panel placement,string key,TextBox field,bool editing,bool prompt)
        {
            placement.Children.Clear();
            if(diaryBroken||key!=LocalFiles.Day(DateTime.Today))return;
            DateTime day=DiaryDate(key);
            var focus=settings.Planner.ReviewedPriority(day);
            if(focus!=null){
                var note=ToolPane.Label(L("昨晚选定  ·  ","From the last review  ·  ")+focus.Title+"  ·  "+ScheduleProjectLabel(focus.ProjectId),true);
                note.Name="PlannerText";placement.Children.Add(note);
            }
            var actions=ToolPane.Row(placement);
            Func<string> source=delegate{
                if(editing)return field.Text.Trim();
                DiaryEntry current;
                return diary.Entries.TryGetValue(key,out current)?(current.Priority??"").Trim():"";
            };
            Func<bool> here=()=>!diaryBroken&&LocalFiles.Day(DateTime.Today)==key&&
                (prompt?diaryPane!=null&&diaryDay==key:DiaryLibraryVisible&&libraryDay==key&&libraryEditing==editing);
            if(focus!=null&&editing){
                var use=PButton(L("填入上次重点","Use priority"),delegate{
                    if(!here()||settings.Planner.ReviewedPriority(day)!=focus)return;
                    if(!String.IsNullOrWhiteSpace(field.Text)){
                        Feedback(L("今日重点已有文字，原文已保留。","Today’s entry already has text. It was kept."),false);
                        return;
                    }
                    field.Text=focus.Title;
                },"UseEveningFocus","SoftButton");
                use.Margin=new Thickness(0,0,6,0);actions.Children.Add(use);
            }
            if(!editing&&source().Length==0&&focus==null)return;
            var add=PButton(L("加入三件要事…","Add to top three…"),delegate{
                if(!here())return;
                string value=source();
                if(String.IsNullOrWhiteSpace(value)&&focus!=null)value=focus.Title;
                if(String.IsNullOrWhiteSpace(value)){
                    string hint=L("先写下今天最重要的事。","Write today’s priority first.");
                    if(prompt)diaryPane.Status.Text=hint;else C<TextBlock>("DiaryWriteStatus").Text=hint;
                    return;
                }
                string origin=source();var recall=focus!=null&&value==focus.Title?focus:null;
                PreviewPriority(day,value,recall,()=>here()&&source()==origin&&
                    (recall==null||settings.Planner.ReviewedPriority(day)==recall),delegate(string msg){
                        if(prompt&&diaryPane!=null)diaryPane.Status.Text=msg;
                        else if(DiaryLibraryVisible)C<TextBlock>("DiaryWriteStatus").Text=msg;
                    });
            },"DiaryTopThree","SoftButton");
            actions.Children.Add(add);
        }

        ScheduledPlan ActionPlan(string title,string project,DateTime day)
        {
            var p=SeedPlan(null);
            p.Title=title;p.ProjectId=String.IsNullOrEmpty(project)?null:project;
            p.Scale=PlanScale.Day;p.Schedule(day,day);return p;
        }
        string PlanVisibility()
        {
            return settings.SyncPlanner
                ?L("仅复制所选标题。计划可被导出，并按当前设置参与同步。","Only the selected title is copied. Plans can be exported and are included in your current sync settings.")
                :L("仅复制所选标题到我的计划。计划可被导出，当前未启用计划同步。","Only the selected title is copied to My Plans. Plans can be exported. Plan sync is off.");
        }
        void PreviewPriority(DateTime day,string seed,ScheduledPlan recalled,Func<bool> current,Action<string> respond)
        {
            var book=settings.Planner;var target=new PlanPeriod(day,PlanScale.Day);
            var previous=book.Chosen(day);
            bool syncAtPreview=settings.SyncPlanner;
            var pane=new ToolPane(window,L("加入三件要事","Add to top three"),538,540);
            pane.Body.Children.Add(ToolPane.Label(LocalFiles.Day(day)+"   ·   "+PlanVisibility(),false));
            string compact=seed.Replace("\r"," ").Replace("\n"," ").Trim();
            var title=pane.Field(pane.Body,L("计划标题 · 可修改","Plan title · editable"),compact,false);
            title.Name="PriorityTitle";
            pane.Body.Children.Add(ToolPane.Label(L("加入项目","Project"),true));
            var projectId=recalled!=null?recalled.ProjectId:Projects.ActiveDefaultProjectId(LocalFiles.Day(day));
            var projects=BuildEntryProjectOptions(projectId);
            var picker=ToolPane.Choices(pane.Body,L("加入项目","Project"),projects.Select(p=>p.Label).ToArray(),
                Math.Max(0,projects.FindIndex(v=>v.Key==(projectId??""))));
            picker.Name="PriorityProject";
            var info=ToolPane.Label("",true);pane.Body.Children.Add(info);
            var replaceRow=new StackPanel();pane.Body.Children.Add(replaceRow);
            replaceRow.Children.Add(ToolPane.Label(L("已有三件要事，请选择替换项。原计划会保留。","The top three are full. Select one to replace. The original plan stays."),false));
            var original=previous.Select(id=>book.Find(id)).ToArray();
            var replace=ToolPane.Choices(replaceRow,L("已有三件，请选择替换哪一件。原计划会保留。","Choose which priority to replace. The plan itself stays."),
                new[]{L("请先选择","Select one")}.Concat(original.Select(p=>p.Title+" · "+ScheduleProjectLabel(p.ProjectId))).ToArray(),0);
            replace.Name="ReplacePriority";replace.HorizontalAlignment=HorizontalAlignment.Stretch;
            bool used=false;
            Func<string> project=()=>picker.SelectedIndex<0?"":projects[picker.SelectedIndex].Key??"";
            Func<List<ScheduledPlan>> matches=()=>book.Items.Values.Where(p=>!p.Done&&!p.Milestone&&
                (p.ProjectId??"")==project()&&p.Title==title.Text.Trim()).ToList();
            ScheduledPlan chosen=null;string snapshot=null;
            Action update=delegate{
                var hits=matches();
                var eligible=hits.Where(p=>p.In(target)).ToList();
                chosen=eligible.Count==1?eligible[0]:eligible.Contains(recalled)?recalled:null;
                snapshot=chosen==null?null:LocalFiles.Json(chosen);
                bool already=chosen!=null&&previous.Contains(chosen.Id);
                replaceRow.Visibility=previous.Count==3&&!already?Visibility.Visible:Visibility.Collapsed;
                info.Text=already?L("已经在三件要事中。","Already in the top three."):
                    chosen!=null?L("关联同项目原计划，不另建。","Use the matching plan in this project."):
                    hits.Count>0?L("同名计划的日期或归属需要核对，请改名或在我的计划中处理。","This name needs review. Rename it or check My Plans."):
                    L("将建立当日计划，不改写日志。","Create a plan for this day and keep the journal intact.");
            };
            picker.SelectionChanged+=delegate{update();};title.TextChanged+=delegate{update();};update();
            pane.Button(pane.Actions,L("确认加入","Add priority"),delegate{
                if(used)return;
                string value=title.Text.Trim(),pid=project();
                if(!current()||book!=settings.Planner||syncAtPreview!=settings.SyncPlanner||!previous.SequenceEqual(book.Chosen(day))||
                    original.Any(x=>book.Find(x.Id)!=x)||picker.SelectedIndex<0||
                    pid!=""&&Projects.Find(pid)==null){
                    pane.Status.Text=L("原内容、日期或计划有变，请重新打开。","The source, date or plans changed. Reopen the preview.");return;
                }
                if(value.Length==0||value.Length>TaskNotebook.NameLimit){
                    pane.Status.Text=L("请将计划标题整理为 1 至 120 个字。","Use 1–120 characters for the plan title.");return;
                }
                var hits=matches();
                if(chosen==null&&hits.Any()||chosen!=null&&(!hits.Contains(chosen)||snapshot!=LocalFiles.Json(chosen)||
                    chosen!=recalled&&hits.Count(c=>c.In(target))!=1)){
                    pane.Status.Text=L("发现同名计划，请重新核对。","A matching plan needs review.");return;
                }
                if(chosen!=null&&previous.Contains(chosen.Id)){pane.View.Close();respond(info.Text);return;}
                var pick=chosen??ActionPlan(value,pid,day);
                var result=previous.ToList();
                if(previous.Count==3){
                    if(replace.SelectedIndex<=0){pane.Status.Text=L("请先指定替换项。","Pick a priority to replace first.");return;}
                    result[replace.SelectedIndex-1]=pick.Id;
                }else result.Add(pick.Id);
                try{
                    AddLinkedPlan(pick,chosen==null,day,previous,result,null);
                    used=true;pane.View.Close();
                    respond(L("已加入三件要事 · 可在我的计划撤销","Added to top three · undo in My Plans"));
                }catch(ArgumentException ex){pane.Status.Text=ex.Message;}
            },true).Name="ConfirmPriority";
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            PlanPane(pane);
        }

        // 新计划、当日选择和建议标识作为一次修改写入。失败或撤销时只回滚本次新增内容。
        void AddLinkedPlan(ScheduledPlan plan,bool create,DateTime day,List<string> before,List<string> after,string actionKey)
        {
            var book=settings.Planner;
            string priorLink=null;
            if(actionKey!=null&&book.AdoptedActions!=null)book.AdoptedActions.TryGetValue(actionKey,out priorLink);
            if(create&&book.Find(plan.Id)!=null||!create&&book.Find(plan.Id)!=plan||
                priorLink!=null&&book.Find(priorLink)!=null)
                throw new ArgumentException(L("该计划已有变化或已采纳。","This plan changed or was already adopted."));
            Action rollback=delegate{
                if(before!=null)book.Choose(day,before);
                if(create)book.Items.Remove(plan.Id);
                if(actionKey!=null&&book.AdoptedActions!=null){
                    if(priorLink==null)book.AdoptedActions.Remove(actionKey);
                    else book.AdoptedActions[actionKey]=priorLink;
                }
            };
            try{
                if(create)book.Put(plan);
                if(after!=null)book.Choose(day,after);
                if(actionKey!=null){
                    if(book.AdoptedActions==null)book.AdoptedActions=new Dictionary<string,string>();
                    book.AdoptedActions[actionKey]=plan.Id;
                }
                if(!Save(store.Save))throw new ArgumentException(L("未能保存，已撤回本次更改。","Could not save. This change was rolled back."));
            }catch{rollback();throw;}
            var stamp=LocalFiles.Json(plan);
            planMessage=L("已更新计划，可撤销。","Plan saved. Undo is available.");
            undoPlan=delegate{
                string link;
                if(book!=settings.Planner||book.Find(plan.Id)==null||LocalFiles.Json(book.Find(plan.Id))!=stamp||
                    after!=null&&(!after.SequenceEqual(book.Chosen(day))||before.Any(id=>book.Find(id)==null||!book.Find(id).In(new PlanPeriod(day,PlanScale.Day))))||
                    actionKey!=null&&(book.AdoptedActions==null||!book.AdoptedActions.TryGetValue(actionKey,out link)||link!=plan.Id)||
                    create&&(Notes.Entries.Any(r=>r.PlannerId==plan.Id)||book.Items.Values.Any(p=>p.Parent==plan.Id||p.Requires==plan.Id)||
                        book.DailyChoices!=null&&book.DailyChoices.Any(p=>p.Value.Contains(plan.Id)&&(after==null||p.Key!=LocalFiles.Day(day)))))
                    throw new ArgumentException(L("计划已修改或使用，请到我的计划核对。","This plan was changed or used. Check My Plans."));
                rollback();
            };
            if(PlannerVisible)DrawPlans();
            if(journalVisible&&journal!=null)journal.RefreshCategories();
        }
    }
}
