// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        string renderedReportText;
        List<ReportTask> renderedSources;
        static readonly Regex ReportMarkup = new Regex(@"\*\*|[\[【]任务\s*([1-9][0-9]{0,4})[\]】]");

        void VisitReportTask(ReportTask source)
        {
            var entry = Notes.Entries.FirstOrDefault(e => e.Id == source.Id);
            if (entry == null) { DigestMessage("这条原始记录已移除，报告仍保留生成时的引用。"); return; }
            if(!String.IsNullOrEmpty(source.Signature)&&source.Signature!=ReviewEvidence.Fingerprint(entry)){
                var pane=new ToolPane(window,L("原始记录有更新","Source updated"),478,314);
                pane.Body.Children.Add(ToolPane.Label(L("报告记录的是生成当时的内容。现在的工作记录已有修改。","The report is a snapshot. The source has since changed."),true));
                pane.Body.Children.Add(ToolPane.Label(source.Label,false));
                pane.Button(pane.Actions,L("查看当前记录","View current"),delegate{
                    pane.View.Close();VisitReportTask(new ReportTask{Id=source.Id,Label=source.Label});
                },true).Name="ViewUpdatedSource";
                pane.Button(pane.Actions,L("留在报告","Keep reading"),pane.View.Close,false);
                ShowTool(pane,false);return;
            }
            OpenNote(entry);
            if (digestWindow != null && digestWindow.IsVisible) digestWindow.Hide();
            if (desktopShown) RestoreWindow();
        }

        void DisplayReport(DigestReport report, ReportPeriod period)
        {
            bool week = report != null && period.Kind == ReportKind.Week;
            D<Button>("KeepWeekAction").Visibility = week ? Visibility.Visible : Visibility.Collapsed;
            D<TextBlock>("WeekActionPreview").Text = week && !String.IsNullOrWhiteSpace(report.NextAction) ?
                (report.ActionTried ? "已实践 · " : "下周试一件事 · ") + report.NextAction : "";
            var rich = D<RichTextBox>("ReportText");
            string text = report == null ? "" : report.Text;
            var sources = report == null || report.NumbersOnly ? null : report.Sources;
            if (rich.Tag == report && renderedReportText == text && renderedSources == sources) return;
            rich.Tag = report; renderedReportText = text; renderedSources = sources;
            RenderEvidence(rich,text,sources);
            var list = D<WrapPanel>("SourceButtons"); list.Children.Clear();
            if (sources != null)
            {
                for (int i = 0; i < sources.Count; i++)
                {
                    var source = sources[i]; if (source == null) continue;
                    var button = new Button { Content = (i + 1) + " · " + source.Label, ToolTip = source.Label,
                        Style = (Style)window.FindResource("HistoryAction"), Margin = new Thickness(2) };
                    button.Click += delegate { VisitReportTask(source); }; list.Children.Add(button);
                }
            }
            D<Expander>("ReportSourceList").Visibility = list.Children.Count == 0 ? Visibility.Collapsed : Visibility.Visible;
        }
        void ShowEvidence(ReportPeriod period)
        {
            var at=DateTime.UtcNow;
            engine.RecordWorkThrough(at);
            bool numbers=D<CheckBox>("IncludeTaskText").IsChecked!=true;
            var facts=DigestFacts.BuildWithOptionalProjects(work,settings.Work,settings.Notebook,null,period,work.LocalMoment(at),numbers,false);
            var evidence=facts.Evidence;
            evidence.Associate(facts,settings);
            D<TextBlock>("EvidenceHeading").Text=L("当前记录 · 只在本机核对","Local records · Offline");
            D<TextBlock>("EvidenceScope").Text=evidence.Scope;
            var panel=D<System.Windows.Controls.Primitives.UniformGrid>("LedgerStats");
            panel.Children.Clear();
            Action<string,string> stat=(title,value)=>{
                var box=new StackPanel();
                box.Children.Add(PText(title,12,"Muted"));
                var line=PText(value,17,"Ink",true);line.TextTrimming=TextTrimming.None;line.TextWrapping=TextWrapping.Wrap;
                box.Children.Add(line);
                var card=PCard(box,"Soft",12,10);card.Margin=new Thickness(0,0,6,0);panel.Children.Add(card);
            };
            stat(L("有效工时","Work"),ReviewEvidence.Span(evidence.Work));
            stat(L("已关联计划","Linked"),evidence.HasTimeline?ReviewEvidence.Span(evidence.Linked):"—");
            stat(L("记录休息","Rest"),evidence.Covered>0?ReviewEvidence.Span(evidence.Rest):"—");
            var rich=D<RichTextBox>("LedgerBody");
            RenderEvidence(rich,facts.HasActivity?evidence.Display(false):L("本期暂无记录。","No records in this period."),numbers?null:facts.Sources);
            DigestMessage(L("点击任务编号可核对原记录。刷新不会发送数据或改写原报告。","Open a numbered source to check it. Refresh stays local and leaves the report intact."));
        }
        void RenderEvidence(RichTextBox rich,string text,List<ReportTask> sources)
        {
            var doc = new FlowDocument { PagePadding = new Thickness(2, 2, 10, 4), FontFamily = rich.FontFamily, FontSize = 14 };
            foreach (string raw in text.Replace("\r\n", "\n").Split('\n'))
            {
                string line = raw.TrimEnd();
                if (line.Length == 0) continue;
                bool heading = line.StartsWith("#", StringComparison.Ordinal);
                var p = new Paragraph { Margin = new Thickness(0, heading ? 10 : 3, 0, 3), LineHeight = 23 };
                if (heading) {
                    line = line.TrimStart('#', ' '); p.FontSize = 16; p.FontWeight = FontWeights.SemiBold;
                    p.Padding=new Thickness(8,5,6,5);p.Background=UiTheme.Get((line.StartsWith("MiMo")||line.StartsWith("DeepSeek")||line.StartsWith("OpenRouter"))?"Heat1":"Soft");
                }
                else if (line.StartsWith("- ") || line.StartsWith("* ")) line = "•  " + line.Substring(2);
                int pos = 0;
                bool bold = false;
                foreach (Match m in ReportMarkup.Matches(line))
                {
                    p.Inlines.Add(new Run(line.Substring(pos, m.Index - pos)) { FontWeight = bold ? FontWeights.SemiBold : p.FontWeight });
                    pos = m.Index + m.Length;
                    if (m.Value == "**") { bold = !bold; continue; }
                    int index = Int32.Parse(m.Groups[1].Value) - 1;
                    if (sources != null && index < sources.Count && sources[index] != null)
                    {
                        ReportTask source = sources[index];
                        var link = new Hyperlink(new Run(m.Value)) { Foreground = UiTheme.Get("Ink"),FontWeight=FontWeights.SemiBold, ToolTip = source.Label };
                        link.Click += delegate { VisitReportTask(source); };
                        p.Inlines.Add(link);
                    }
                    else p.Inlines.Add(new Run(m.Value));
                }
                p.Inlines.Add(new Run(line.Substring(pos)) { FontWeight = bold ? FontWeights.SemiBold : p.FontWeight }); doc.Blocks.Add(p);
            }
            rich.Document = doc;
            rich.ScrollToHome();
        }

        void EditWeekAction()
        {
            var period = ViewedPeriod;
            var saved = settings.Digests.Find(period);
            if (saved == null || period.Kind != ReportKind.Week || String.IsNullOrEmpty(saved.Text)) return;
            var pane = new ToolPane(window, "下周试一件事", 490, 345);
            pane.Body.Children.Add(ToolPane.Label("从 " + period.Label + " 的周报带到下一周复盘", false));
            string selection = D<RichTextBox>("ReportText").Selection.Text.Trim();
            string seed = selection.Length == 0 ? saved.NextAction : selection;
            var input = pane.Field(pane.Body, "想试的具体行动", seed, true);
            input.MaxLength = TaskNotebook.TextLimit;
            string original = saved.NextAction;
            pane.Button(pane.Actions, "保存行动", delegate
            {
                var report = settings.Digests.Find(period);
                if (report == null || report.Text != saved.Text) { pane.Status.Text = "周报已有更新，请重新打开。"; return; }
                if (original != report.NextAction) { original = report.NextAction; pane.Status.Text = "原行动已有修改，再次保存将采用当前文字。"; return; }
                string value = input.Text.Trim();
                if (value.Length > TaskNotebook.TextLimit) { pane.Status.Text = "请缩短到 8000 字以内。"; return; }
                bool privateAction = report.ActionUsesDiary, usedDiary = report.UsesDiary;
                bool tried = report.ActionTried;
                report.NextAction = value.Length == 0 ? null : value;
                if (report.NextAction != original) report.ActionTried = false;
                report.ActionUsesDiary = value.Length != 0 && (saved.UsesDiary || report.UsesDiary);
                report.UsesDiary |= report.ActionUsesDiary;
                if (!Save(store.Save))
                {
                    report.NextAction = original; report.ActionUsesDiary = privateAction; report.UsesDiary = usedDiary; report.ActionTried = tried;
                    pane.Status.Text = "行动暂未保存，可在此重试。"; return;
                }
                pane.View.Close(); RefreshDigest();
                if (refreshWeeklyPane != null) refreshWeeklyPane();
            }, true);
            pane.Button(pane.Actions, "取消", pane.View.Close, false);
            ShowTool(pane, false);
        }
    }
}
