// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;

namespace Forestime
{
    // 正文按简体和现代标点呈现。逐屏出处随正文对照，旧版识别只接受完整匹配。
    internal static class YangmingReadings
    {
        internal const string Title = "阳明选读 · 传习录与年谱";
        internal const string OldMain = "传习录 · 知行与心体";
        internal const string OldChronicle = "阳明年谱 · 龙场悟道";
        internal const int ChroniclePage = 6;
        internal const string OldEffortLine = "岂有功夫说闲话，管闲事？";
        const string Xu = "《传习录》卷上 · 徐爱录";
        const string Lu = "《传习录》卷上 · 陆澄录";

        sealed class Card
        {
            internal readonly string First, Second, Source;
            internal Card(string first, string second, string source) { First = first; Second = second; Source = source; }
        }
        static readonly Card[] Cards = {
            new Card("未有知而不行者，", "知而不行，只是未知。", Xu),
            new Card("持志如心痛。一心在痛上，", "岂有工夫说闲话，管闲事？", Lu + "（《全书》本）"),
            new Card("无善无恶是心之体，", "有善有恶是意之动。", "《传习录》卷下 · 钱德洪录，四句教上半"),
            new Card("知善知恶是良知，", "为善去恶是格物。", "《传习录》卷下 · 钱德洪录，四句教下半"),
            new Card("乐是心之本体，虽不同于七情之乐，", "而亦不外于七情之乐。", "《传习录》卷中 · 答陆原静书（节选）"),
            new Card("但一念开明，反身而诚，", "则即此而在矣。", "《传习录》卷中 · 答陆原静书（同段后文）"),
            new Card("始知圣人之道，吾性自足，", "向之求理于事物者误也。", "《王文成公全书》卷三十二 · 年谱，龙场悟道"),
            new Card("知是行之始，", "行是知之成。", Xu),
            new Card("人须在事上磨，方立得住，", "方能静亦定，动亦定。", Lu),
            new Card("立志用功，", "如种树然。", Lu + "（节选）"),
            new Card("省察是有事时存养，", "存养是无事时省察。", Lu),
            new Card("知之真切笃实处即是行，", "行之明觉精察处即是知。", "《传习录》卷中 · 答顾东桥书"),
            new Card("此心真切，见善即迁，", "有过即改，方是真切工夫。", "《传习录》卷上 · 薛侃录")
        };
        static readonly string[] Lines = Cards.SelectMany(c => new[] { c.First, c.Second }).ToArray();
        static readonly Dictionary<string, string> AttributedPages = Cards.ToDictionary(c => c.First + "\n" + c.Second,
            c => c.First + "\n" + c.Second + "\n" + c.Source, StringComparer.Ordinal);
        static readonly string[] OldMainLines = Lines.Take(ChroniclePage * 2).Select((s, i) => i == 3 ? OldEffortLine : s).ToArray();
        static readonly string[] OldChronicleLines = Lines.Skip(ChroniclePage * 2).Take(2).ToArray();
        static readonly string[] OldMainWithChronicle = OldMainLines.Concat(OldChronicleLines).ToArray();

        internal static string WithSource(string page)
        {
            string attributed;
            return page != null && AttributedPages.TryGetValue(page, out attributed) ? attributed : page;
        }
        // 旧组也可能已经手动附上年谱两行。只合并这个确知的组合，不改写其他增删。
        internal static bool OriginalMain(MottoGroup group)
        {
            return Matches(group, OldMain, OldMainLines) || Matches(group, OldMain, OldMainWithChronicle);
        }
        internal static bool OriginalChronicle(MottoGroup group) { return Matches(group, OldChronicle, OldChronicleLines); }
        static bool Matches(MottoGroup group, string name, string[] text)
        {
            return group != null && group.PairLines && group.Name == name && group.Lines != null && group.Lines.SequenceEqual(text);
        }
        internal static bool Current(MottoGroup group)
        {
            return group != null && (group.YangmingPreset || group.Name == Title) && group.PairLines &&
                group.Lines != null && group.Lines.SequenceEqual(Lines);
        }
        internal static string CorrectBookmark(string page)
        {
            string old = Cards[1].First + "\n" + OldEffortLine;
            return page == old ? Cards[1].First + "\n" + Cards[1].Second : page;
        }
        internal static MottoGroup Create(IList<MottoGroup> groups)
        {
            string name = Title;
            for (int suffix = 1; groups.Any(g => g.Name == name); suffix++)
                name = Title + (suffix == 1 ? "（原文）" : "（原文 " + suffix + "）");
            return new MottoGroup { Name = name, Lines = new List<string>(Lines), PairLines = true, YangmingPreset = true };
        }
    }
}
