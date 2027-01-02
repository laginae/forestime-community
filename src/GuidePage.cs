// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Documents;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        ToolPane guidePane;

        ToolPane welcome;
        void ShowWelcome()
        {
            if(welcome!=null){ShowTool(welcome,false);return;}
            var p=welcome=new ToolPane(window,L("一分钟认识森时社区版","Forestime Community in a minute"),474,425);
            p.View.Closed+=delegate{welcome=null;};
            string[] heads=LanguageEnglish?new[]{"Choose one thing","Take a real break","Start again","Look back"}:
                new[]{"只做一件事","到点，离开屏幕","接着做，不必重新想","按日期看见进展"};
            string[] text=LanguageEnglish?new[]{
                "Write a task, choose a duration and press Start. A tree grows for every 25 minutes of recorded work. No account needed.",
                "Take a break or a walk. For experimental workouts, open F1 → Community labs. Your break clock stays visible. You can change long breaks to every three rounds in Break settings.",
                "Leave a next step in your end note. Keep working counts up from the click. Waiting for a reminder does not count as work.",
                "Switch the calendar between your plans, work totals and the next morning’s reflection. Open Settings with Ctrl+K or see this tour again with F1."}:
                new[]{"在计时页写下任务，选好时长，按开始。计入工时的专注累计满 25 分钟就会种下一棵树。离线也能用。",
                "按提示休息或漫步。实验跟练请先在 F1 的社区实验室启用。打开休息设置，能把长休息频率调成每 3 轮。临时有事，可暂停休息并在回来后继续。",
                "在工作补记中留下「回来第一步」。还在写作就选「继续专注」，从点击时开始正计时。只想稍后再提醒的时间不算工作。",
                "从日历对照计划、统计和次日写下的完成与感恩。按 Ctrl+K 找功能或执行常用操作，按 F1 可随时重看导览。"};
            var card=new StackPanel{Margin=new Thickness(20,22,20,24)};
            var title=ToolPane.Label("",true);title.FontSize=21;title.TextWrapping=TextWrapping.Wrap;
            var paragraph=ToolPane.Label("",false);paragraph.FontSize=15;paragraph.LineHeight=26;paragraph.Margin=new Thickness(0,12,0,0);
            var progress=ToolPane.Label("",true);progress.Foreground=UiTheme.Get("Leaf");
            card.Children.Add(progress);card.Children.Add(title);card.Children.Add(paragraph);
            p.Body.Children.Add(new Border{CornerRadius=new CornerRadius(16),Background=UiTheme.Get("Panel"),Child=card});
            int step=0;Action paint=null;Button back=null,next=null;
            back=p.Button(p.Actions,L("上一步","Back"),delegate{if(step>0)step--;paint();},false);
            next=p.Button(p.Actions,L("下一步","Next"),delegate{
                if(step==3){p.View.Close();FirstSession();return;}
                step++;paint();
            },true);
            next.Name="TourNext";p.Button(p.Actions,L("跳过","Skip"),p.View.Close,false).Name="TourSkip";
            paint=delegate{
                progress.Text="0"+(step+1)+"   /   04";title.Text=heads[step];paragraph.Text=text[step];
                back.IsEnabled=step>0;next.Content=step==3?L("试试三步开始","Quick start"):L("下一步","Next");
            };
            paint();EnableDialogEscapeClose(p);ShowTool(p,false);
        }

        static void FormatGuideParagraph(TextBlock paragraph,string text)
        {
            if(text.StartsWith("- ",StringComparison.Ordinal))text="•  "+text.Substring(2);
            if(text.StartsWith("### ",StringComparison.Ordinal)){
                text=text.Substring(4);paragraph.FontWeight=FontWeights.SemiBold;paragraph.FontSize=16;
            }
            var runs=text.Replace("`","").Split(new[]{"**"},StringSplitOptions.None);
            if(runs.Length==1){paragraph.Text=runs[0];return;}
            paragraph.Text="";
            for(int i=0;i<runs.Length;i++)if(runs[i].Length>0){
                var run=new Run(runs[i]);
                if((i&1)!=0){run.FontWeight=FontWeights.SemiBold;run.Foreground=UiTheme.Get("Ink");}
                paragraph.Inlines.Add(run);
            }
        }

        void OpenGuide()
        {
            if (guidePane != null) { ShowTool(guidePane, false); return; }
            var pane = guidePane = new ToolPane(window, "森时使用指南", 570, 565);
            var quick = ToolPane.Row(pane.Body);
            pane.Button(quick,L("三步开始","Quick start"),delegate{pane.View.Close();FirstSession();},true).Name="QuickStartGuide";
            pane.Button(quick,L("找功能与设置","Find settings"),delegate{pane.View.Close();OpenFinder();},false).Name="GuideFinder";
            pane.Button(quick,L("一分钟导览","One-minute tour"),delegate{pane.View.Close();ShowWelcome();},false).Name="GuideTour";
            pane.Button(quick,L("社区实验室","Labs"),delegate{pane.View.Close();OpenCommunityLabs();},false).Name="GuideLabs";
            var topics = new List<string>();
            var sections = new List<List<string>>();
            if (LanguageEnglish)
            {
                foreach (var page in LanguageCatalog.Guide)
                {
                    topics.Add(page[0]);
                    sections.Add(page.Skip(1).ToList());
                }
            }
            else using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("Forestime.Guide.md"))
            using (var reader = new StreamReader(stream, Encoding.UTF8))
            {
                string line;
                while ((line = reader.ReadLine()) != null)
                {
                    if (line.StartsWith("## ", StringComparison.Ordinal)) { topics.Add(line.Substring(3)); sections.Add(new List<string>()); }
                    else if (sections.Count > 0 && line.Trim().Length > 0) sections.Last().Add(line);
                }
            }
            var topic = ToolPane.Choices(pane.Body, "选择教程章节", topics.ToArray(), 0);
            var article = new StackPanel(); pane.Body.Children.Add(article);
            Action show = delegate
            {
                if (topic.SelectedIndex < 0) return;
                article.Children.Clear();
                if(topic.SelectedIndex==0&&LanguageEnglish){
                    article.Children.Add(ToolPane.Label("Focus and breaks",true));
                    article.Children.Add(ToolPane.Label("Choose Keep working to count up from now. Open Ctrl+K for quiet time and ambient sounds. Calendar shows plans, statistics and the first line from the following day's journal.",false));
                }
                foreach (var line in sections[topic.SelectedIndex])
                {
                    var paragraph = ToolPane.Label(line, false); paragraph.FontSize = 14;
                    paragraph.LineHeight = 23; paragraph.Margin = new Thickness(0, 5, 0, 7);
                    int split = line.IndexOf("](https://", StringComparison.Ordinal);
                    if (line.StartsWith("- [", StringComparison.Ordinal) && split >= 3 && line.EndsWith(")", StringComparison.Ordinal))
                    {
                        paragraph.Text = "";
                        string url = line.Substring(split + 2, line.Length - split - 3);
                        var link = new Hyperlink(new Run(line.Substring(3, split - 3))) { ToolTip = url };
                        link.Click += delegate {
                            try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); }
                            catch (System.ComponentModel.Win32Exception) { pane.Status.Text = "浏览器未能打开，可从随包指南查看来源。"; }
                        };
                        paragraph.Inlines.Add(link);
                    }
                    else FormatGuideParagraph(paragraph,line);
                    article.Children.Add(paragraph);
                }
            };
            topic.SelectionChanged += delegate { show(); };
            pane.Button(pane.Actions, "上一节", delegate { if (topic.SelectedIndex > 0) topic.SelectedIndex--; }, false);
            pane.Button(pane.Actions, "下一节", delegate { if (topic.SelectedIndex + 1 < topics.Count) topic.SelectedIndex++; }, false);
            pane.Button(pane.Actions,L("弹力带手册","Band guide"),()=>OpenBandBook(pane.View),false).Name="OpenBandGuide";
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);
            pane.View.Closed += delegate { guidePane = null; };
            show(); ShowTool(pane, false);
        }
    }
}
