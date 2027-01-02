// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        string DecisionFile {get{return Path.Combine(store.DirectoryPath,"sync-history.protected");}}
        string HistoryProfile(){return LocalFiles.Hash(settings.Work.ReviewId??"");}
        bool SameSpace(ChoiceReceipt r)
        {
            return r!=null&&r.Account==LocalFiles.Hash(settings.Cloud.Email??"")&&r.Generation==settings.Cloud.Generation&&
                (String.IsNullOrEmpty(r.Profile)||r.Profile==HistoryProfile())&&!String.IsNullOrWhiteSpace(r.Key);
        }
        List<ChoiceReceipt> RecentDecisions()
        {
            if(!File.Exists(DecisionFile))return new List<ChoiceReceipt>();
            var rows=LocalFiles.Parse<List<ChoiceReceipt>>(LocalFiles.ReadSecret(DecisionFile))??new List<ChoiceReceipt>();
            return rows.Where(SameSpace).Take(20).ToList();
        }
        void LogDecision(ChoiceReceipt r,int mode)
        {
            // 只保存受保护的本机回执。无任务正文、用户邮箱或设备路径，不进主状态和同步包。
            try{
                r.Profile=HistoryProfile();r.When=DateTime.UtcNow.Ticks;r.Mode=mode;
                var rows=RecentDecisions();rows.Insert(0,r);
                LocalFiles.SaveSecret(DecisionFile,LocalFiles.Json(rows.Take(20).ToList()));
            }catch(Exception e){if(!CareFailure(e))throw;}
        }
        void OpenDecisionLog()
        {
            var pane=new ToolPane(window,L("同步选择记录","Sync decisions"),610,585);
            EnableDialogEscapeClose(pane);
            pane.Body.Children.Add(ToolPane.Label(L("只在这台电脑保留最近 20 次选择。记录已变化或快照不可用时，不会覆盖新内容。",
                "The last 20 decisions stay here. Changed records and unavailable snapshots cannot be replaced from history."),false));
            var view=new StackPanel();pane.Body.Children.Add(view);
            Action render=delegate{
                view.Children.Clear();
                try{
                    var records=RecentDecisions();
                    foreach(var r in records){
                        if(r.When<=0||r.When>DateTime.MaxValue.Ticks||r.Key.IndexOf('/')<=0)continue;
                        var row=new DockPanel{Margin=new Thickness(0,6,0,4)};
                        bool allowed=r.Mode!=3&&ChoicePermitted(r.Key);
                        var revisit=PButton(L("复核","Review"),delegate{
                            if(!SameSpace(r)){pane.Status.Text=L("身份或同步档案已变更。","Sync profile changed.");return;}
                            OpenChoiceFrom(r,pane);
                        },"ReviewDecision","SoftButton");revisit.IsEnabled=allowed;
                        PDock(row,revisit,Dock.Right);
                        var text=new StackPanel();
                        string kind=r.Mode==3?L("时段归属","Time attribution"):r.Mode==2?L("重新选择","Revised"):
                            r.Mode==1?L("分项合并","Custom merge"):L("采用版本","Selected version");
                        text.Children.Add(PText(LocalTimeLabel(r.When)+"  ·  "+kind,13,"Ink",true));
                        string detail=r.Mode==3?L("仅记录本次归属选择","Attribution log only"):
                            allowed&&(r.Key.StartsWith("scope/",StringComparison.Ordinal)||settings.Cloud.Replica.Rows.ContainsKey(r.Key))?ConflictLabel(r.Key):L("当前未开启对应共享范围","Outside the current sharing scope");
                        text.Children.Add(ToolPane.Label(detail,false));row.Children.Add(text);view.Children.Add(row);
                    }
                    if(view.Children.Count==0)view.Children.Add(ToolPane.Label(L("该账户暂无本机处理记录。","No local decisions for this account."),true));
                }catch(Exception ex){if(!CareFailure(ex))throw;pane.Status.Text=L("记录暂时无法读取，未更改同步数据。","History unavailable. Sync data unchanged.");}
            };
            var clear=pane.Button(pane.Actions,L("清除处理记录","Clear history"),delegate{},false);clear.Name="ClearDecisionHistory";
            clear.Click+=delegate{
                if(clear.Tag==null){clear.Tag=true;clear.Content=L("确认清除","Confirm");pane.Status.Text=L("只清除此电脑的选择回执，不删除备份或云端内容。","Only local decision receipts will be removed. Backups are kept.");return;}
                try{
                    foreach(string path in new[]{DecisionFile,ChoiceReceiptPath})if(File.Exists(path))File.Delete(path);
                    clear.IsEnabled=false;pane.Status.Text=L("已清除本机选择回执。","Local history cleared.");render();
                }catch(Exception ex){if(!CareFailure(ex))throw;pane.Status.Text=ex.Message;}
            };
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,true);
            render();ShowTool(pane,false);
        }

        // 在本机版本上仅覆盖明确勾选的字段。清单和勾选、删除标志是一组，不按同名文字配对。
        static ScheduledPlan CombinePlan(ScheduledPlan local,ScheduledPlan remote,bool[] flags)
        {
            if(local==null||remote==null||local.Id!=remote.Id||flags==null||flags.Length!=5)throw new InvalidDataException();
            var result=local.Copy();var incoming=remote.Copy();
            if(flags[0])result.Title=incoming.Title;
            if(flags[1]){result.Estimate=incoming.Estimate;result.SessionMinutes=incoming.SessionMinutes;}
            if(flags[2]){result.Priority=incoming.Priority;result.Category=incoming.Category;}
            if(flags[3]){
                result.Begin=incoming.Begin;result.Due=incoming.Due;result.Pin=incoming.Pin;
                result.FirstBegin=incoming.FirstBegin;result.FirstDue=incoming.FirstDue;
                result.Moves=incoming.Moves;result.Scale=incoming.Scale;
            }
            if(flags[4]){
                result.Lines=incoming.Lines;result.Checked=incoming.Checked;result.Removed=incoming.Removed;
                result.Completed=incoming.Completed;
            }
            result.ProjectId=null;
            if(!result.Valid())throw new InvalidDataException("请检查合并后的日期、步骤与里程碑。");
            return result;
        }
        void OpenPlanMerge(ReviewChoice choice,CloudRevision remote)
        {
            if(choice==null||remote==null||remote.Value==null||!choice.Key.StartsWith("scheduled/",StringComparison.Ordinal)||
               choice.Key!=remote.Key||!settings.SyncPlanner||cloudJob!=null)return;
            var local=settings.Planner.Find(choice.Key.Substring("scheduled/".Length));
            if(local==null){CloudStatus(L("本机已删除该项，请核对整条版本。","Review the full version for deleted plans."));return;}
            var incoming=LocalFiles.Parse<ScheduledPlan>(remote.Value);
            var config=settings.Cloud;
            var space=new ChoiceReceipt{Key=choice.Key,Account=LocalFiles.Hash(config.Email??""),Generation=config.Generation,Profile=HistoryProfile()};
            var pane=new ToolPane(window,L("分项合并计划","Merge plan fields"),602,670);EnableDialogEscapeClose(pane);
            pane.Body.Children.Add(ToolPane.Label(L("勾选要从对方采用的部分，其余保留本机内容。上级、前置和项目保持本机关联。采用后将解决此计划所有并行版本，可从选择记录复核。","Check fields to take from this version. The local project, parent and dependencies stay. Applying resolves every variant of this plan."),false));
            string[] labels={L("任务名","Name"),L("预计与每轮用时","Estimate and session"),L("类型与重点","Type and priority"),
                L("日期与排期","Dates"),L("步骤、勾选与完成状态","Checklist and completion")};
            Func<ScheduledPlan,string[]> values=p=>new[]{p.Title,(p.Estimate.HasValue?p.Estimate.Value.ToString():"—")+" / "+p.SessionMinutes+L(" 分"," min"),
                (LanguageEnglish?new[]{"Focus","Admin","Study","Writing"}:WorkStatistics.CategoryNames)[p.Category]+(p.Priority?" ★":""),
                p.Begin==null?L("待安排","Unscheduled"):p.Begin+" – "+p.Due,
                (p.Checked??new List<string>()).Count+" / "+(p.Lines??new List<PlanLink>()).Count+(p.Done?L(" · 完成"," · Done"):"")};
            var original=values(local);var other=values(incoming);var boxes=new List<CheckBox>();
            for(int i=0;i<labels.Length;i++){
                var box=ToolPane.Check(pane.Body,labels[i],false);box.Name="MergeField"+i;boxes.Add(box);
                pane.Body.Children.Add(ToolPane.Label(original[i]+"  →  "+other[i],false));
            }
            var preview=new TextBox{Name="MergePreview",IsReadOnly=true,TextWrapping=TextWrapping.Wrap,Height=130,
                VerticalScrollBarVisibility=ScrollBarVisibility.Auto,Margin=new Thickness(0,9,0,6)};pane.Body.Children.Add(preview);
            Func<string> join=()=>LocalFiles.Json(CombinePlan(local,incoming,boxes.Select(x=>x.IsChecked==true).ToArray()));
            var apply=pane.Button(pane.Actions,L("采用合并结果","Apply merge"),delegate{
                try{
                    if(!SameSpace(space)||cloudJob!=null||!ChoicePermitted(choice.Key)||choice.Stamp!=ChoiceStamp(choice.Key))
                        throw new IOException(L("版本已变化，请重新核对。","The record changed. Review again."));
                    if(!boxes.Any(x=>x.IsChecked==true))return;
                    var selected=new CloudRevision{Key=remote.Key,Writer=remote.Writer,Clock=remote.Clock,Value=join()};
                    ResolveCloudRecord(choice.Key,selected,true,1);
                    reviewLog.Sync(work,DateTime.UtcNow,true);RefreshMergedUi();if(cloudRefresh!=null)cloudRefresh();
                    pane.View.Close();CloudStatus(L("已合并所选部分，下次同步时发布。","Fields merged. Pending next sync."));
                }catch(Exception e){if(!CareFailure(e))throw;pane.Status.Text=e.Message;}
            },true);
            apply.Name="MergeApply";
            Action update=delegate{
                try{preview.Text=CloudData.Describe(choice.Key,join(),LanguageEnglish);apply.IsEnabled=boxes.Any(x=>x.IsChecked==true);pane.Status.Text="";}
                catch(Exception e){if(!CareFailure(e))throw;apply.IsEnabled=false;pane.Status.Text=e.Message;}
            };
            foreach(var b in boxes)b.Click+=delegate{update();};
            pane.Button(pane.Actions,L("取消","Cancel"),pane.View.Close,false);
            update();ShowTool(pane,false);
        }
    }
}
