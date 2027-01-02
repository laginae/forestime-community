// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        void OpenPocketDay(ToolPane source)
        {
            var today=DateTime.Today;
            var range=new PlanPeriod(today,PlanScale.Day);
            var pane=new ToolPane(window,L("今日清单给手机","Send today to mobile"),650,680);
            var plans=PlanInsights.Summaries(settings,work).Where(s=>!s.Plan.Done&&!s.Plan.Milestone&&s.Plan.In(range)&&MatchesProject(s.Plan))
                .OrderByDescending(s=>s.Plan.Priority).ThenBy(s=>s.Plan.Title).ThenBy(s=>s.Plan.Id).ToList();
            pane.Body.Children.Add(ToolPane.Label(LocalFiles.Day(today)+L("  ·  今日未完成计划 ","  ·  Open today ")+plans.Count,true));
            pane.Body.Children.Add(ToolPane.Label(L("只带勾选的名称、类别、单轮时长和允许分享的步骤。计划编号用于回传核对。无项目名、日记、补记、对话或密钥。","Send only selected names, types, session lengths, permitted steps and matching IDs. No project names, journals, chat, work notes or credentials."),false));
            var rows=new Dictionary<CheckBox,Func<PocketExchange.Pick>>();
            var controls=ToolPane.Row(pane.Body);
            pane.Button(controls,L("全选任务","All tasks"),()=>{foreach(var b in rows.Keys)b.IsChecked=true;},false);
            pane.Button(controls,L("取消全选","Clear tasks"),()=>{foreach(var b in rows.Keys)b.IsChecked=false;},false);
            int skipped=0;
            foreach(var summary in plans.Take(200)){
                var p=summary.Plan;var stamp=LocalFiles.Json(p);
                var box=new StackPanel();
                var name=ToolPane.Check(box,(p.Priority?"★  ":"")+p.Title+"  ·  "+p.SessionMinutes+L(" 分钟"," min"),false);
                name.Name="PocketTask";
                var keys=new HashSet<string>(summary.Steps.Where(s=>!s.Done).Select(s=>s.Key));
                var open=(p.Lines??new List<PlanLink>()).Where(s=>keys.Contains(s.Key)).ToList();
                var allowed=new Dictionary<CheckBox,PlanLink>();
                if(open.Count>0){
                    var group=new StackPanel();
                    var exp=new Expander{Name="PocketSteps",Header=L("选择可共享的步骤","Choose steps to share")+"  ·  "+open.Count,
                        Content=group,Foreground=UiTheme.Get("Text"),Margin=new Thickness(5,6,2,2)};
                    box.Children.Add(exp);exp.IsEnabled=false;
                    name.Checked+=delegate{exp.IsEnabled=true;};
                    name.Unchecked+=delegate{exp.IsEnabled=false;exp.IsExpanded=false;foreach(var step in allowed.Keys)step.IsChecked=false;};
                    foreach(var line in open){
                        if(line.Label.Length>400||allowed.Count>=500){skipped++;continue;}
                        var b=ToolPane.Check(group,"",false);b.Name="PocketStep";
                        b.Content=ToolPane.Label((p.Lines.IndexOf(line)+1)+" · "+line.Label,false);allowed.Add(b,line);
                    }
                }
                var card=PCard(box,"Soft",12,12);card.Margin=new Thickness(0,8,0,0);pane.Body.Children.Add(card);
                rows[name]=()=>new PocketExchange.Pick{Plan=p,Expected=stamp,Lines=allowed.Where(x=>x.Key.IsChecked==true).Select(x=>x.Value).ToList()};
            }
            if(plans.Count==0)pane.Body.Children.Add(ToolPane.Label(L("今天没有可导出的任务。请先安排到今天，或调整当前项目筛选。","No open tasks today. Schedule one or change the project filter."),true));
            pane.Status.Text=L("手机端 → 今天 → 电脑清单。JSON 文件未加密，请私下传递。","Mobile → Today → Desktop plans. Transfer the plain JSON privately.")+
                (plans.Count>200||skipped>0?L(" 本次仅列前 200 项，每项最多 500 步，每步最多 400 字。"," First 200 tasks, up to 500 steps of 400 characters each."):"");
            string origin=PocketExchange.Origin(settings);
            pane.Button(pane.Actions,L("导出所选","Export selected"),delegate{
                var picks=rows.Where(x=>x.Key.IsChecked==true).Select(x=>x.Value()).ToList();
                if(picks.Count==0){pane.Status.Text=L("请勾选要带走的任务。","Choose at least one task.");return;}
                try{
                    string path=chooseExportPath("Forestime-plans-today-"+LocalFiles.Day(today)+".json");if(String.IsNullOrEmpty(path))return;
                    if(today!=DateTime.Today||origin!=PocketExchange.Origin(settings))throw new InvalidDataException();
                    foreach(var pick in picks){
                        var actual=SummaryOf(pick.Plan).Steps.Where(z=>!z.Done).Select(z=>z.Key).ToList();
                        if(pick.Lines.Any(l=>!actual.Contains(l.Key)))throw new InvalidDataException();
                    }
                    var packet=PocketExchange.Encode(settings,today,picks);
                    LocalFiles.Atomic(path,LocalFiles.Utf8.GetBytes(packet));
                    pane.Status.Text=L("已导出任务 ","Exported tasks ")+picks.Count+L(" 项，步骤 "," · Steps ")+picks.Sum(x=>x.Lines.Count);
                }catch(Exception){pane.Status.Text=L("没有导出。请刷新清单、减少勾选或检查目录权限。","Nothing exported. Refresh the list, choose fewer items, or check the folder.");}
            },true).Name="ExportDayPacket";
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
            source.View.Close();PlanPane(pane);
        }

        bool PocketBusy()
        {
            return engine.IsActive||engine.HasInterruptedWork||Notes.Active!=null||cloudJob!=null||digestRequest!=null||!String.IsNullOrEmpty(settings.Cloud.PendingDiary);
        }
        void ReviewMobileReturn(string json)
        {
            var data=PocketExchange.Decode(json,settings,DateTime.UtcNow);
            var rows=PocketExchange.Preview(settings,work,data);
            var preview=new ToolPane(window,L("核对手机回传","Review mobile feedback"),680,655);
            var chosen=new Dictionary<CheckBox,PocketExchange.Delta>();
            int repeated=rows.Sum(r=>r.Repeated),stale=rows.Count(r=>r.Stale);
            preview.Body.Children.Add(ToolPane.Label(L("仅添加勾选的更改，已移除的内容不会自动恢复。工时按电脑时区切日，与已有时段取并集。","Only selected changes are added. Work is split at local midnight and merged with existing time."),false));
            preview.Body.Children.Add(ToolPane.Label(L("待核对 ","Pending ")+rows.Count(x=>x.Pending)+L("　·　重复轮次 "," · Duplicate sessions ")+repeated+L("　·　失效 "," · Stale ")+stale,true));
            var metadata=LocalFiles.Hash(LocalFiles.Json(settings.Work.Timeline));
            Action totals=delegate{
                var items=chosen.Where(x=>x.Key.IsChecked==true).Select(x=>x.Value).ToList();
                long extra=PocketExchange.Extra(settings,items);
                preview.Status.Text=L("已选 ","Selected ")+items.Count+L(" 项　·　净增工时 "," · Added work ")+Spent(extra)+
                    L("　·　应用后可在计划页撤销。"," · Undo from My plans.");
            };
            foreach(var r in rows){
                if(r.Stale){
                    preview.Body.Children.Add(ToolPane.Label((r.Before==null?L("原任务已删除","Task removed"):r.Before.Title)+L(" · 已跳过。请重新导出并在手机上核对更新。"," · Skipped. Export again and review the changes on mobile."),false));continue;
                }
                if(!r.Pending)continue;
                var body=new StackPanel();var check=ToolPane.Check(body,"",false);
                check.Name="PocketAccept";check.Content=ToolPane.Label(r.Before.Title+(r.Close?L("　→ 标为完成"," → Mark done"):""),true);
                chosen.Add(check,r);check.Click+=delegate{totals();};
                foreach(var label in r.Labels)body.Children.Add(ToolPane.Label("＋  ✓  "+label,false));
                var project=Projects.Find(r.Before.ProjectId);
                if(project!=null&&r.Rounds.Count>0)body.Children.Add(ToolPane.Label(L("按电脑项目归类 · ","Classified on this computer · ")+project.Name,false));
                if(r.Rounds.Count>0){
                    body.Children.Add(ToolPane.Label(L("新增工作记录 ","New sessions ")+r.Rounds.Count+" · "+Spent(r.Rounds.Sum(e=>e.WorkTicks)),true));
                    var details=new StackPanel();
                    foreach(var round in r.Rounds)details.Children.Add(ToolPane.Label(round.Started.ToString("yyyy-MM-dd HH:mm")+" – "+round.Ended.Value.ToString("MM-dd HH:mm")+"  ·  "+Spent(round.WorkTicks)+"  ·  "+round.CategoryName+"  ·  "+round.AchievementLabel,false));
                    body.Children.Add(new Expander{Header=L("核对各轮时间与结果","Times and feedback"),IsExpanded=r.Rounds.Count<=3,Content=details,Foreground=UiTheme.Get("Text")});
                }
                var card=PCard(body,"Soft",12,12);card.Margin=new Thickness(0,8,0,0);preview.Body.Children.Add(card);
            }
            if(chosen.Count==0)preview.Body.Children.Add(ToolPane.Label(L("没有可追加的变动。相同回传不会重复计时。","No new changes. Repeated imports do not add time."),true));
            totals();
            var hashes=chosen.Values.ToDictionary(r=>r.Before.Id,r=>r.Fingerprint());
            AddPocketApplyButton(preview,chosen,data,metadata,hashes);
            preview.Button(preview.Actions,L("取消","Cancel"),preview.View.Close,false);
            PlanPane(preview);
        }

        void AddPocketApplyButton(ToolPane pane,Dictionary<CheckBox,PocketExchange.Delta> chosen,PocketExchange.Packet data,string metadata,Dictionary<string,string> hashes)
        {
            pane.Button(pane.Actions,L("应用所选","Apply selected"),delegate{
                if(PocketBusy()){pane.Status.Text=L("请先结束计时或等待同步、总结完成，再重开预览。","Finish the timer, sync or report and reopen this preview.");return;}
                var selected=new HashSet<string>(chosen.Where(c=>c.Key.IsChecked==true).Select(c=>c.Value.Before.Id));
                if(selected.Count==0){pane.Status.Text=L("请先勾选任务。","Select a task first.");return;}
                if(PocketExchange.Origin(settings)!=data.Origin||metadata!=LocalFiles.Hash(LocalFiles.Json(settings.Work.Timeline))){
                    pane.Status.Text=L("本机工时或资料库已变化。请重新预览。","Work or profile changed. Preview again.");return;
                }
                var changes=PocketExchange.Preview(settings,work,data).Where(r=>r.Pending&&selected.Contains(r.Before.Id)).ToList();
                if(changes.Count!=selected.Count||changes.Any(r=>r.Fingerprint()!=hashes[r.Before.Id])){
                    pane.Status.Text=L("任务已更新，本次未应用。请重新预览。","A task changed. Preview again.");return;
                }
                if(!SavePocketDelta(changes,true)){pane.Status.Text=L("保存失败，已撤回更改。","Could not save. Changes rolled back.");return;}
                var committed=PocketGuard(changes);pane.View.Close();
                PlanChanged(L("已接收手机反馈 ","Applied mobile changes ")+changes.Count,delegate{
                    if(PocketBusy()||PocketExchange.Origin(settings)!=data.Origin||committed!=PocketGuard(changes))
                        throw new ArgumentException(L("记录或关联已变化，无法安全撤销。","Records or links have changed. Undo skipped."));
                    if(!SavePocketDelta(changes,false))throw new ArgumentException(L("撤销写入失败。","Undo could not be saved."));
                    RefreshMergedUi();RefreshAllProjectViews();
                });
                RefreshMergedUi();RefreshAllProjectViews();
            },true).Name="ApplyDayFeedback";
        }
        string PocketGuard(List<PocketExchange.Delta> rows)
        {
            var ids=new HashSet<string>(rows.Select(r=>r.Before.Id));
            var tasks=new HashSet<string>(rows.SelectMany(r=>r.Rounds).Select(x=>x.Id));
            return LocalFiles.Hash(LocalFiles.Json(rows.Select(r=>settings.Planner.Find(r.Before.Id)).ToList())+
                LocalFiles.Json(Notes.Entries.Where(n=>tasks.Contains(n.Id)||ids.Contains(n.PlannerId)).ToList())+
                LocalFiles.Json(settings.Work.Timeline.Spans.Values.Where(s=>tasks.Contains(s.TaskId)).OrderBy(s=>s.Id).ToList())+
                LocalFiles.Json(settings.Work.Timeline.Choices)+LocalFiles.Json(Projects.NoteToSession.Where(e=>tasks.Contains(e.Key)).OrderBy(e=>e.Key).ToList())+
                LocalFiles.Json(Projects.SessionToProject.Where(e=>tasks.Contains(e.Key)).OrderBy(e=>e.Key).ToList())+
                LocalFiles.Json(Projects.SpanToSession.Where(e=>tasks.Contains(e.Value)).OrderBy(e=>e.Key).ToList()));
        }
        bool SavePocketDelta(List<PocketExchange.Delta> rows,bool apply)
        {
            var timeline=settings.Work.Timeline;
            var oldNotes=Notes.Entries;
            var rollback=rows.Select(r=>settings.Planner.Find(r.Before.Id)).ToList();
            var notes=rows.SelectMany(r=>r.Rounds).ToList();var ids=new HashSet<string>(notes.Select(n=>n.Id));
            var spans=rows.SelectMany(r=>r.Spans).ToList();
            var book=Projects;
            var original=LocalFiles.Parse<ProjectBook>(LocalFiles.Json(book));
            try{
                foreach(var row in rows)settings.Planner.Items[row.Before.Id]=apply?row.After:row.Before;
                if(!book.IsFutureSchemaReadOnly){
                    foreach(var row in rows){
                        foreach(var n in row.Rounds){
                            if(apply){
                                book.BindSession(n.Id,book.Find(row.Before.ProjectId)==null?null:row.Before.ProjectId);
                                book.LinkNote(n.Id,n.Id);
                            }else{
                                book.NoteToSession.Remove(n.Id);book.SessionToProject.Remove(n.Id);book.KeyRevisions.Remove(n.Id);
                            }
                        }
                        foreach(var span in row.Spans)
                            if(apply)book.LinkSpan(span.Id,span.TaskId);else book.SpanToSession.Remove(span.Id);
                    }
                    if(!apply&&notes.Count>0)book.BumpRevision();
                }
                Notes.Entries=apply?oldNotes.Concat(notes).OrderBy(e=>e.Started).ToList():oldNotes.Where(e=>!ids.Contains(e.Id)).ToList();
                foreach(var s in spans)if(apply)timeline.Spans.Add(s.Id,s);else timeline.Spans.Remove(s.Id);
                work.RebuildTimeline();
                if(Save(store.Save))return true;
            }catch(Exception ex){if(ex is OutOfMemoryException)throw;}
            foreach(var p in rollback)settings.Planner.Items[p.Id]=p;
            book.Revision=original.Revision;book.NoteToSession=original.NoteToSession;
            book.SessionToProject=original.SessionToProject;book.KeyRevisions=original.KeyRevisions;book.SpanToSession=original.SpanToSession;
            Notes.Entries=oldNotes;
            foreach(var s in spans)if(apply)timeline.Spans.Remove(s.Id);else timeline.Spans[s.Id]=s;
            work.RebuildTimeline();
            return false;
        }
    }
}
