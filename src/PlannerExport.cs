// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Windows;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        static string PlanCsv(string value)
        {
            string s=value??"";
            string trim=s.TrimStart();
            if (trim.Length>0 && "=+-@".IndexOf(trim[0])>=0) s="'"+s;
            return "\""+s.Replace("\"","\"\"")+"\"";
        }
        static string PlanMd(string s)
        {
            return System.Text.RegularExpressions.Regex.Replace(s??"", @"([\\\x60*_\[\]{}()<>#+.!|~\-])", @"\$1");
        }
        string PlanTextExport(List<PlanSummary> rows,bool csv,bool projects)
        {
            var buf = new StringBuilder();
            if(csv)buf.AppendLine("id,title,project,scale,start,due,original_start,original_due,moves,parent,requires,milestone,priority,done_on,estimate_min,logged_min,rounds,steps_done,steps_total,checklist");
            else buf.AppendLine("# "+L("我的计划","My plans")+" · "+(planFilter==PlanFilter.Period?PeriodTitle(Range):FilterName(planFilter)));
            foreach(var s in rows)
            {
                var p=s.Plan;
                string project=projects?ProjectDisplayName(p.ProjectId):"";
                var steps=s.Steps.Select(t=>"- ["+(t.Done?"x":" ")+"] "+(csv?t.Text:PlanMd(t.Text))).ToList();
                string status=p.Done?"[x] ":"[ ] ";
                if(csv)
                {
                    buf.AppendLine(String.Join(",",new[]{p.Id,p.Title,project,p.Scale.ToString(),p.Begin,p.Due,p.FirstBegin,p.FirstDue,
                        p.Moves.ToString(),p.Parent,p.Requires,p.Milestone.ToString(),p.Priority.ToString(),p.Completed,
                        p.Estimate.HasValue?p.Estimate.Value.ToString(CultureInfo.InvariantCulture):"",
                        (s.Ticks/(decimal)TimeSpan.TicksPerMinute).ToString("0.###",CultureInfo.InvariantCulture),
                        s.Rounds.Count.ToString(),s.Steps.Count(t=>t.Done).ToString(),s.Steps.Count.ToString(),String.Join("\n",steps)}.Select(PlanCsv)));
                }
                else
                {
                    buf.AppendLine().AppendLine("## "+status+PlanMd(p.Title)+(p.Milestone?" ◆":"")+(p.Priority?" ★":""));
                    buf.AppendLine().AppendLine(PlanDates(p,true)+(projects?" · "+PlanMd(project):"")+" · "+L("实计 ","Logged ")+Spent(s.Ticks)+
                        (p.Estimate.HasValue?L(" · 预计 "," · Est. ")+PlanTime(p.Estimate.Value):""));
                    if(p.Moves>0)buf.AppendLine().AppendLine(L("原排期 ","Original ")+p.FirstBegin+" – "+p.FirstDue);
                    if(settings.Planner.Find(p.Parent)!=null)buf.AppendLine().AppendLine(L("上级目标 · ","Parent · ")+PlanMd(settings.Planner.Find(p.Parent).Title));
                    if(settings.Planner.Find(p.Requires)!=null)buf.AppendLine().AppendLine(L("前置任务 · ","Predecessor · ")+PlanMd(settings.Planner.Find(p.Requires).Title));
                    buf.AppendLine().AppendLine(String.Join(Environment.NewLine,steps));
                }
            }
            return buf.ToString();
        }
        void PlanExport()
        {
            var rows=FilteredPlans();
            var range=Range;
            bool timeline=gantt;
            var pane=new ToolPane(window,L("导出计划","Export plans"),590,510);
            pane.Body.Children.Add(ToolPane.Label(L("与森时移动版互通","Forestime Mobile"),true));
            var mobile=ToolPane.Row(pane.Body);
            pane.Button(mobile,L("今日清单给手机","Send today to mobile"),()=>OpenPocketDay(pane),true).Name="PocketToday";
            pane.Button(mobile,L("核对手机回传","Review mobile feedback"),()=>ImportPocket(pane),false).Name="PocketReply";
            pane.Body.Children.Add(ToolPane.Label(L("只发送今天选择的任务与步骤，回传时比较完成记录与工时。","Choose today's tasks and steps. Review progress and time before applying."),false));
            pane.Body.Children.Add(ToolPane.Label(L("导出当前筛选的全部计划（含折叠项） · ","All filtered plans, including collapsed items · ")+rows.Count,true));
            var include=ToolPane.Check(pane.Body,L("包含项目名称","Include project names"),false);
            pane.Body.Children.Add(ToolPane.Label(L("手机版 HTML 可离线改日期、名称、重点与完成状态。文件未加密，请妥善保管。","Mobile HTML supports offline date, title, priority and status edits. Files are not encrypted."),false));
            pane.Body.Children.Add(ToolPane.Label(L("文字导出包含计划名称和具体事项，不含工作补记、密钥和三行日志。","Text exports include titles and checklists. No work notes, credentials or journal entries."),false));
            Action<string> run=ext=>{
                try
                {
                    if (Range.Start!=range.Start || Range.Scale!=range.Scale || gantt!=timeline ||
                        !FilteredPlans().Select(s=>s.Plan).SequenceEqual(rows.Select(s=>s.Plan)))
                        throw new InvalidOperationException(L("计划或筛选已更改，请重新打开导出。","Plans or filters changed. Reopen Export."));
                    var path=chooseExportPath("Forestime-plans-"+LocalFiles.Day(planAnchor)+"."+ext);
                    if(String.IsNullOrWhiteSpace(path))return;
                    if(ext=="html")LocalFiles.Atomic(path,PocketPage(rows,include.IsChecked==true));
                    else if(ext=="png"||ext=="pdf")LocalFiles.Atomic(path,ChartFile(rows,include.IsChecked==true,ext=="png"));
                    else
                    {
                        string text=PlanTextExport(rows,ext=="csv",include.IsChecked==true);
                        LocalFiles.Atomic(path,LocalFiles.Utf8.GetBytes((ext=="csv"?"\ufeff":"")+text));
                    }
                    pane.Status.Text=L("已导出 · ","Saved · ")+path;
                }
                catch(Exception e){pane.Status.Text=e.Message;}
            };
            pane.Button(pane.Actions,"Markdown",delegate{run("md");},true);
            pane.Button(pane.Actions,"CSV",delegate{run("csv");},false);
            pane.Button(pane.Actions,L("手机版 HTML","Mobile HTML"),delegate{run("html");},false).Name="PocketExport";
            if (timeline)
            {
                pane.Button(pane.Actions,"PNG",delegate{run("png");},false);
                pane.Button(pane.Actions,"PDF",delegate{run("pdf");},false);
            }
            PlanPane(pane);
        }
    }
}
