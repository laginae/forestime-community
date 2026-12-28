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

        void OpenGuide()
        {
            if (guidePane != null) { ShowTool(guidePane, false); return; }
            var pane = guidePane = new ToolPane(window, "森时使用指南", 570, 565);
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
                    article.Children.Add(paragraph);
                }
            };
            topic.SelectionChanged += delegate { show(); };
            pane.Button(pane.Actions, "上一节", delegate { if (topic.SelectedIndex > 0) topic.SelectedIndex--; }, false);
            pane.Button(pane.Actions, "下一节", delegate { if (topic.SelectedIndex + 1 < topics.Count) topic.SelectedIndex++; }, false);
            pane.Button(pane.Actions, "关闭", pane.View.Close, false);
            pane.View.Closed += delegate { guidePane = null; };
            show(); ShowTool(pane, false);
        }
    }
}
