// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        Action reportUndo;
        string reportUndoKey;

        string AdoptionKey(ReportPeriod period,ReviewEvidence.ActionCard card,ReportTask source)
        {
            // 重新打开、刷新或调换输出顺序，仍然识别这一条建议。
            return LocalFiles.Hash(period.Key+"\n"+(source==null?"":source.Id)+"\n"+card.Next);
        }
        ScheduledPlan AdoptedPlan(string key)
        {
            string id;var book=settings.Planner;
            return book.AdoptedActions!=null&&book.AdoptedActions.TryGetValue(key,out id)?book.Find(id):null;
        }
        bool CardIsCurrent(ReportPeriod period,DigestReport report,ReviewEvidence.ActionCard card,ReportTask source)
        {
            if(exiting||disposed||digestWindow==null||ViewedPeriod.Key!=period.Key||
                settings.Digests.Find(period)!=report||digestRequest!=null||!String.IsNullOrEmpty(report.Notice)||
                (report.UsesDiary||report.ActionUsesDiary)&&(!settings.DiaryForAi||diaryBroken)||
                (!report.NumbersOnly&&settings.Digests.NumbersOnly)||
                !ReviewEvidence.SavedCards(report).Any(c=>c.Source==card.Source&&c.Next==card.Next&&c.Test==card.Test))
                return false;
            if(card.Source==0)return source==null;
            if(source==null||String.IsNullOrEmpty(source.Id)||String.IsNullOrEmpty(source.Signature)||
                report.Sources==null||report.Sources.Count<card.Source||report.Sources[card.Source-1]!=source)return false;
            var task=Notes.Entries.FirstOrDefault(t=>t.Id==source.Id);
            return task!=null&&ReviewEvidence.Fingerprint(task)==source.Signature;
        }
        void ShowReportActions(DigestReport report,ReportPeriod period,bool busy)
        {
            var host=D<StackPanel>("ReportSuggestions");
            var drawer=D<Expander>("ReportActions");host.Children.Clear();
            var cards=ReviewEvidence.SavedCards(report);
            drawer.Visibility=cards.Count==0||busy?Visibility.Collapsed:Visibility.Visible;
            if(cards.Count==0||busy)return;
            drawer.Header=L("可采纳的建议","Suggested next steps")+"  ·  "+cards.Count;
            foreach(var card in cards){
                ReportTask source=card.Source==0?null:report.Sources[card.Source-1];
                var key=AdoptionKey(period,card,source);
                var planned=AdoptedPlan(key);
                var suggested=period.End<DateTime.Today?DateTime.Today:DateTime.Today.AddDays(1);
                // 周报或月报在尚未结束时建议下一周期；往期报告不会自动回填过去的日期。
                if(period.End>=DateTime.Today&&period.End<PlanPeriod.Last)suggested=period.End.AddDays(1);
                string pid=Projects.ActiveDefaultProjectId(LocalFiles.Day(suggested));
                var body=new StackPanel();
                var title=ToolPane.Label(card.Next,true);title.Name="PlannerText";body.Children.Add(title);
                var test=ToolPane.Label(L("完成标志 · ","Check · ")+card.Test,false);test.Name="PlannerText";body.Children.Add(test);
                var line=ToolPane.Row(body);
                var link=ReportActionButton(L("查看依据","Evidence")+(source==null?"":"  "+card.Source),"AdviceSource",delegate{
                    if(source!=null)VisitReportTask(source);
                    else {D<TabControl>("DigestTabs").SelectedIndex=0;D<RichTextBox>("ReportText").ScrollToHome();}
                });
                link.ToolTip=source==null?L("查看这份报告中的本期统计","View the saved figures at the start of this report"):source.Label;
                line.Children.Add(link);
                if(planned!=null){
                    line.Children.Add(ReportActionButton(L("已加入 · 查看计划","Added · View plan"),"OpenAdoptedAction",delegate{
                        var p=AdoptedPlan(key);if(p!=null)PlanDetails(p);else RefreshDigest();
                    }));
                    if(undoPlan!=null&&reportUndo==undoPlan&&reportUndoKey==key){
                        line.Children.Add(ReportActionButton(L("撤销","Undo"),"UndoAdoptedAction",delegate{
                            if(undoPlan!=null&&reportUndo==undoPlan&&reportUndoKey==key){UndoLastPlanChange();DigestMessage(planMessage);}
                        }));
                    }
                }else{
                    string snapshot=LocalFiles.Json(report);
                    bool privateSource=report.UsesDiary||report.ActionUsesDiary||report.UsesProjects;
                    bool sync=settings.SyncPlanner;
                    int generation=textGeneration;
                    Func<bool> current=()=>generation==textGeneration&&snapshot==LocalFiles.Json(report)&&
                        sync==settings.SyncPlanner&&CardIsCurrent(period,report,card,source)&&AdoptedPlan(key)==null;
                    string target=LocalFiles.Day(suggested)+"  ·  "+ScheduleProjectLabel(pid);
                    var add=ReportActionButton((privateSource||sync)?L("核对后加入…","Review & add…"):L("加入计划","Add plan"),
                        "AdoptAction",delegate{
                            if(!current()){OutdatedAction();return;}
                            if(privateSource||sync||suggested<DateTime.Today||Projects.ActiveDefaultProjectId(LocalFiles.Day(suggested))!=pid||
                                SameActionExists(card.Next,pid)||!String.IsNullOrEmpty(pid)&&Projects.Find(pid)==null){
                                ReviewAdoption(card,source,key,suggested,pid,current);return;
                            }
                            try{SaveAdoption(card.Next,pid,suggested,key,current);}
                            catch(ArgumentException ex){DigestMessage(ex.Message);}
                        });
                    add.Style=(Style)window.FindResource("PrimaryButton");
                    var adjust=ReportActionButton(L("改日期或项目…","Date or project…"),"ChangeActionDate",delegate{
                        if(!current()){OutdatedAction();return;}
                        ReviewAdoption(card,source,key,suggested,pid,current);
                    });
                    add.IsEnabled=adjust.IsEnabled=current();
                    line.Children.Add(add);line.Children.Add(adjust);
                    var info=ToolPane.Label(add.IsEnabled?
                        target+L("  ·  只加入标题，可撤销","  ·  Title only, undo available"):
                        L("来源或权限已有变化，请回看依据后再决定。","The source or its permissions changed. Review the evidence."),false);
                    info.Name="PlannerText";body.Children.Add(info);
                }
                host.Children.Add(new Border{Background=UiTheme.Get("Soft"),Child=body,CornerRadius=new CornerRadius(11),
                    Padding=new Thickness(12,3,11,4),Margin=new Thickness(0,3,4,3)});
            }
        }
        Button ReportActionButton(string label,string name,Action action)
        {
            var b=new Button{Name=name,Content=label,Style=(Style)window.FindResource("SoftButton"),
                Padding=new Thickness(9,4,9,4),Margin=new Thickness(0,1,5,2),FontSize=12};
            b.Click+=delegate{action();};return b;
        }
        bool SameActionExists(string title,string pid)
        {
            return settings.Planner.Items.Values.Any(p=>String.Equals(p.Title.Trim(),title.Trim(),StringComparison.OrdinalIgnoreCase)
                &&(p.ProjectId??"")== (pid??""));
        }
        void OutdatedAction()
        {
            RefreshDigest();DigestMessage(L("原建议或授权已改变，请重新核对。","The suggestion or permissions changed. Review again."));
        }
        void SaveAdoption(string title,string project,DateTime day,string key,Func<bool> current)
        {
            if(!current()||day<DateTime.Today||day>PlanPeriod.Last||!String.IsNullOrEmpty(project)&&Projects.Find(project)==null)
                throw new ArgumentException(L("建议、项目或授权有变，请重新核对。","The suggestion, project or permissions changed."));
            if(String.IsNullOrWhiteSpace(title)||title.Length>TaskNotebook.NameLimit||TextBoundary.Unsafe(title,null))
                throw new ArgumentException(L("请检查标题长度和隐私信息。","Check the title length and private information."));
            if(SameActionExists(title,project))
                throw new ArgumentException(L("同项目已有同名计划，请打开原计划或另取标题。","A plan with this name already exists in this project."));
            var plan=ActionPlan(title,project,day);
            AddLinkedPlan(plan,true,day,null,null,key);
            reportUndo=undoPlan;reportUndoKey=key;
            RefreshDigest();
            DigestMessage(L("已加入计划 · ","Added to plans · ")+LocalFiles.Day(day));
        }
        void ReviewAdoption(ReviewEvidence.ActionCard card,ReportTask source,string key,DateTime day,string pid,Func<bool> current)
        {
            var pane=new ToolPane(window,L("核对行动","Review action"),530,532);
            var detail=ToolPane.Label(source==null?L("依据 · 本期统计","Evidence · Period totals"):source.Label,true);
            detail.Name="PlannerText";pane.Body.Children.Add(detail);
            pane.Body.Children.Add(ToolPane.Label(PlanVisibility(),false));
            pane.Body.Children.Add(ToolPane.Label(L("计划不包含原日志和报告正文。请确认标题适合放入我的计划。","The journal and full report stay out of the plan. Check the title before saving."),false));
            var title=pane.Field(pane.Body,L("计划标题","Plan title"),card.Next,false);
            title.MaxLength=TaskNotebook.NameLimit;title.Name="ActionPlanTitle";
            pane.Body.Children.Add(ToolPane.Label(L("安排日期","Schedule date"),true));
            var date=PDate(ToolPane.Row(pane.Body),L("安排到","Schedule for"),day);
            date.DisplayDateStart=DateTime.Today;date.Name="AdoptionDate";
            pane.Body.Children.Add(ToolPane.Label(L("目标项目","Project"),true));
            var choices=BuildEntryProjectOptions(pid);
            var projects=ToolPane.Choices(pane.Body,L("项目","Project"),choices.Select(p=>p.Label).ToArray(),
                Math.Max(0,choices.FindIndex(p=>p.Key==(pid??""))));
            projects.Name="AdoptionProject";
            Func<string> project=()=>projects.SelectedIndex<0?"":choices[projects.SelectedIndex].Key;
            var related=new StackPanel();pane.Body.Children.Add(related);
            Action matches=delegate{
                related.Children.Clear();
                var existing=settings.Planner.Items.Values.Where(t=>String.Equals(t.Title.Trim(),title.Text.Trim(),StringComparison.OrdinalIgnoreCase)&&
                    (t.ProjectId??"")== (project()??"")).Take(4).ToList();
                if(existing.Count==0)return;
                related.Children.Add(ToolPane.Label(L("已有同名计划。查看原项，或修改标题和项目。","Already planned. View an existing plan, or edit the name or project."),false));
                foreach(var p in existing){
                    var line=ToolPane.Row(related);
                    var open=ReportActionButton(L("查看原计划","View original"),"OriginalAdvicePlan",delegate{
                        var original=settings.Planner.Find(p.Id);if(original!=null)PlanDetails(original);
                    });
                    line.Children.Add(open);line.Children.Add(ToolPane.Label(PlanDates(p),false));
                }
            };
            projects.SelectionChanged+=delegate{matches();};title.TextChanged+=delegate{matches();};matches();
            bool used=false;
            pane.Button(pane.Actions,L("确认加入","Add plan"),delegate{
                if(used||projects.SelectedIndex<0||!date.SelectedDate.HasValue)return;
                try{SaveAdoption(title.Text.Trim(),project(),date.SelectedDate.Value,key,current);used=true;pane.View.Close();}
                catch(ArgumentException ex){pane.Status.Text=ex.Message;matches();}
            },true).Name="AdoptAfterReview";
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            PlanPane(pane);
        }
    }
}
