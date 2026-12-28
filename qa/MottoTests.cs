// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using Forestime;

static class MottoTests
{
    static int checks;
    static void Check(bool ok, string message) { checks++; if (!ok) throw new Exception(message); }
    static string[] Sequence(MottoPlayback player, MiniCaptionMode mode, int count)
    {
        return Enumerable.Range(0, count).Select(i => player.At(mode, i, "本次任务", "自动提示")).ToArray();
    }
    static MottoGroup Group(string name, string text)
    {
        var group = new MottoGroup { Name = name }; group.ReplaceText(text); return group;
    }
    static string VerseHash(MottoGroup group)
    {
        return LocalFiles.Hash(String.Join("\n", group.Lines.Select(line =>
            new String(line.Where(c => !Char.IsPunctuation(c) && !Char.IsWhiteSpace(c)).ToArray()))));
    }
    public static int Run(string directory)
    {
        checks = 0;
        var prefs = new MottoPreferences();
        var player = new MottoPlayback(prefs);
        Check(!player.Changes(MiniCaptionMode.Motto) && player.At(MiniCaptionMode.Motto, 123, null, null) == "按照自己的节奏来。", "default fixed motto preserves the previous release");
        Check(player.Step(7999) == 0 && player.Step(8000) == 1 && player.Step(-10) == 0, "default interval boundaries use elapsed time");
        var writing = Group("写作", "  先写初稿 🖋️ \r\n \r只改一段\n回读全文  ");
        var reading = Group("阅读", "列出问题\n带着问题读");
        writing.FirstLine = 1;
        prefs.Groups = new List<MottoGroup> { writing, Group("暂存", ""), reading };
        prefs.Seconds = 3;
        player = new MottoPlayback(prefs);
        Check(writing.Lines.SequenceEqual(new[] { "先写初稿 🖋️", "只改一段", "回读全文" }), "mixed newlines, blank rows, spaces and emoji");
        Check(Sequence(player, MiniCaptionMode.Motto, 3).All(s => s == "只改一段"), "fixed can select a non-first sentence");
        Check(Sequence(player, MiniCaptionMode.Alternating, 5).SequenceEqual(new[] { "本次任务","只改一段","本次任务","只改一段","本次任务" }), "alternation is independent of motto-only looping");
        prefs.Order = (int)MottoOrder.CurrentGroup; player = new MottoPlayback(prefs);
        Check(Sequence(player, MiniCaptionMode.Motto, 5).SequenceEqual(new[] { "只改一段","回读全文","先写初稿 🖋️","只改一段","回读全文" }), "selected group starts at selected sentence and wraps");
        Check(Sequence(player, MiniCaptionMode.Alternating, 7).SequenceEqual(new[] { "本次任务","只改一段","本次任务","回读全文","本次任务","先写初稿 🖋️","本次任务" }), "alternating advances a motto only once per pair of slots");
        Check(player.Step(2999) == 0 && player.Step(3000) == 1 && player.Step(100499) == 33, "custom clock handles exact boundaries and delayed frames without drift");
        var slow = prefs.Copy(); slow.Seconds = Int32.MaxValue;
        Check(new MottoPlayback(slow).Step(1000L * Int32.MaxValue) == 1, "long custom intervals use 64-bit arithmetic");
        Check(player.At(MiniCaptionMode.TaskName, long.MaxValue, "原任务", "提醒") == "原任务" &&
            player.At(MiniCaptionMode.Automatic, long.MaxValue, "原任务", "提醒") == "提醒", "static task and automatic display stay independent of the playlist");
        prefs.Order = (int)MottoOrder.AllGroups; prefs.SelectedGroup = 2; reading.FirstLine = 1; player = new MottoPlayback(prefs);
        Check(Sequence(player, MiniCaptionMode.Motto, 6).SequenceEqual(new[] { "带着问题读","先写初稿 🖋️","只改一段","回读全文","列出问题","带着问题读" }), "all-groups cycles in visual group and line order from the selected entry");
        prefs.SelectedGroup = 1; player = new MottoPlayback(prefs);
        Check(player.At(MiniCaptionMode.Motto, 0, null, null) == "列出问题", "empty starting group advances to next nonempty group");
        prefs.Order = (int)MottoOrder.CurrentGroup; player = new MottoPlayback(prefs);
        Check(player.At(MiniCaptionMode.Motto, long.MaxValue, null, null) == MottoPreferences.DefaultText, "empty group has a readable fallback");
        writing.ReplaceText("第一步\n只改一段\n只改一段"); writing.FirstLine = 2;
        writing.ReplaceText("第一步\n新句\n只改一段\n只改一段");
        Check(writing.FirstLine == 2 && writing.Lines.Count == 4, "duplicate lines remain distinct and selected text is retained");
        writing.ReplaceText("唯一一句");
        Check(writing.FirstLine == 0, "removing a chosen line safely selects a remaining one");
        var follow = Group("编辑", "开头\n所选句\n末尾"); follow.FirstLine = 1;
        follow.ReplaceText("开头\n新增\n所选句\n末尾");
        Check(follow.FirstLine == 2 && follow.Lines[follow.FirstLine] == "所选句", "inserting before a selected sentence keeps the same fixed or starting text");
        var path = Path.Combine(directory, "mottos-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(path);
        File.WriteAllText(Path.Combine(path, "state.json"), "{\"Version\":1,\"MiniCaptionChoice\":2,\"DraftTask\":\"老版本提醒\"}");
        var store = new StateStore(path);
        SavedState state = store.Load();
        Check(state.MiniCaptionChoice == 2 && state.DraftTask == "老版本提醒" && state.Mottos.Groups[0].Lines.Single() == MottoPreferences.DefaultText, "old profile retains caption mode and existing data");
        prefs.SelectedGroup = 2; prefs.Order = (int)MottoOrder.AllGroups;
        prefs.Groups[0].ReplaceText("记下 <A> & \"证据\" 📖");
        state.MiniCaptionChoice = (int)MiniCaptionMode.Alternating; state.Mottos = prefs;
        Check(store.Save(state), "save groups in normal settings store");
        SavedState loaded = store.Load(); var saved = loaded.Mottos;
        Check(saved.Groups.Count == 3 && saved.Groups[1].Lines.Count == 0 && saved.SelectedGroup == 2 && saved.Groups[2].FirstLine == 1 &&
            saved.Seconds == 3 && saved.Order == (int)MottoOrder.AllGroups && loaded.MiniCaptionChoice == 3, "group contents, order, interval, first line and mode survive restart");
        Check(saved.Groups[0].Lines.Single() == "记下 <A> & \"证据\" 📖", "custom punctuation, markup-like text and emoji round-trip verbatim");
        var copy = saved.Copy(); copy.Groups[2].Name = "更名"; copy.Groups[2].Lines.Clear(); copy.Groups.RemoveAt(0);
        Check(saved.Groups[2].Name == "阅读" && saved.Groups[2].Lines.Count == 2 && saved.Groups.Count == 3, "editor draft is isolated from live preferences");
        saved.Groups.Insert(0, null); saved.Groups[1].FirstLine = 999; saved.Groups[1].Name = " "; saved.SelectedGroup = 3; saved.Order = 123; saved.Seconds = 0;
        saved.Normalize();
        Check(saved.SelectedGroup == 2 && saved.Groups[2].Name == "阅读" && saved.Groups[0].FirstLine == 0 &&
            saved.Groups[0].Name.Length > 0 && saved.Order == 0 && saved.Seconds == 8, "invalid indices and intervals recover without losing legitimate groups");
        saved.Groups.Clear(); saved.Normalize(); player = new MottoPlayback(saved);
        Check(saved.Groups.Count == 1 && player.At(MiniCaptionMode.Motto, 0, null, null) == MottoPreferences.DefaultText, "empty library can be edited and displayed");
        var upgrade = new SavedState();
        upgrade.Mottos.Groups[0] = Group("我的原文", "旧的一句");
        upgrade.Mottos.Seconds = 17;
        Check(upgrade.PrepareMottos() && upgrade.MiniCaptionChoice == (int)MiniCaptionMode.Motto && upgrade.Mottos.Seconds == 17 &&
            upgrade.Mottos.Groups[0].Lines.Single() == "旧的一句", "upgrade configures reading without discarding a custom collection or interval");
        var lib = upgrade.Mottos;
        var prajna = lib.Groups[lib.SelectedGroup];
        // 分别据 CBETA T48n2008 的 lgT48p0351b1401 与 lgT48p0352b2801 生成：转简体、去标点、逐联换行。
        Check(VerseHash(prajna) == "f44a0f17a55ccd8b1a8dc0925a3f89e65bfee8546041a57ebb7167a47ff24569" &&
            VerseHash(SutraMottos.Questions()) == "46c8a33d8584493032221c1c6e495c6bdd20040553dd90412c7e5fffca64e938",
            "both complete preset texts match the independently normalized CBETA source");
        Check(prajna.Name.Contains("般若品") && prajna.PairLines && prajna.Lines.Count == 30 &&
            lib.Order == (int)MottoOrder.CurrentGroup, "Prajna is the default collection of 30 complete couplets");
        var pages = Sequence(new MottoPlayback(lib), MiniCaptionMode.Motto, 16);
        Check(pages.Take(15).SelectMany(p => p.Split('\n')).SequenceEqual(prajna.Lines) &&
            pages[0] == "说通及心通，如日处虚空。\n唯传见性法，出世破邪宗。" && pages[15] == pages[0], "all 15 pages preserve line breaks, order and wrap");
        Check(pages[14].EndsWith("迷闻经累劫，悟则刹那间。"), "last Prajna couplet included");
        lib.SelectedGroup++;
        var alternate = lib.Groups[lib.SelectedGroup];
        pages = Sequence(new MottoPlayback(lib), MiniCaptionMode.Motto, 6);
        Check(alternate.Name.Contains("疑问品") && alternate.Lines.Count == 9 && pages[0].StartsWith("心平何劳持戒，行直何用修禅。") &&
            pages.Take(5).SelectMany(p => p.Split('\n')).Take(9).SequenceEqual(alternate.Lines) &&
            pages[4].Split('\n')[1] == alternate.Lines[0] && pages[5] == pages[0], "alternate whole verse keeps the final unpaired line and wraps inside its own group");
        alternate.FirstLine = 4;
        Check(Sequence(new MottoPlayback(lib), MiniCaptionMode.Alternating, 3)[1] == alternate.Page(2), "task-name alternation uses the chosen reading page");
        var clone = lib.Copy(); clone.Groups.RemoveAt(1);
        Check(clone.Groups.Last().PairLines && !clone.InstallSutras() && clone.Groups.Count == 2, "a deleted preset is not reinstalled on restart");

        var earlier = new SavedState(); earlier.PrepareMottos();
        var oldPrajna = earlier.Mottos.Groups[earlier.Mottos.SelectedGroup];
        oldPrajna.Lines[14] = "波波度一生，到头还自怜。";
        oldPrajna.Lines[16] = "自若无道心，闲行不见道。";
        oldPrajna.FirstLine = 14; earlier.Mottos.Seconds = 19; earlier.MiniCaptionChoice = (int)MiniCaptionMode.TaskName;
        Check(!earlier.PrepareMottos(false) && oldPrajna.Lines[14].Contains("自怜"), "an unresolved sync conflict defers the automatic text correction");
        var customized = earlier.Mottos.Copy(); customized.Groups[customized.SelectedGroup].Lines[0] += " 自己补充";
        Check(!customized.CorrectUneditedPrajna() && customized.Groups[customized.SelectedGroup].Lines[14].Contains("自怜"),
            "a user-edited reading is not changed by automatic correction");
        var oldPeer = earlier.Mottos.Copy(); oldPeer.SutrasInstalled = false;
        Check(oldPeer.InstallSutras() && oldPeer.Groups.Count == 3 && oldPeer.CorrectUneditedPrajna(),
            "an old synced library reuses its original verse instead of duplicating the group");
        Check(earlier.PrepareMottos() && oldPrajna.Lines[14] == "波波度一生，到头还自懊。" &&
            oldPrajna.Lines[16] == "自若无道心，暗行不见道。" && oldPrajna.FirstLine == 14 && earlier.Mottos.Seconds == 19 &&
            earlier.MiniCaptionChoice == (int)MiniCaptionMode.TaskName, "the known unedited preset is corrected without changing playback settings");
        Check(!earlier.PrepareMottos() && oldPrajna.Lines.Count == 30, "the corrected preset stays stable after restarting");
        YangmingUpgrade();
        return checks;
    }

    static MottoPreferences LegacyYangming(bool alreadyAppended)
    {
        var main = Group("传习录 · 知行与心体",
            "未有知而不行者，\n知而不行，只是未知。\n持志如心痛。一心在痛上，\n岂有功夫说闲话，管闲事？\n" +
            "无善无恶是心之体，\n有善有恶是意之动。\n知善知恶是良知，\n为善去恶是格物。\n" +
            "乐是心之本体，虽不同于七情之乐，\n而亦不外于七情之乐。\n但一念开明，反身而诚，\n则即此而在矣。");
        var chronicle = Group("阳明年谱 · 龙场悟道", "始知圣人之道，吾性自足，\n向之求理于事物者误也。");
        main.PairLines = chronicle.PairLines = true;
        if (alreadyAppended) main.Lines.AddRange(chronicle.Lines);
        return new MottoPreferences { SutrasInstalled = true, Seconds = 17, SelectedGroup = 1, Order = (int)MottoOrder.CurrentGroup,
            Groups = new List<MottoGroup> { Group("前", "自定义甲"), main, Group("后", "自定义乙"), chronicle } };
    }

    static void YangmingUpgrade()
    {
        string[] canonical = {
            "未有知而不行者知而不行只是未知", "持志如心痛一心在痛上岂有工夫说闲话管闲事",
            "无善无恶是心之体有善有恶是意之动", "知善知恶是良知为善去恶是格物",
            "乐是心之本体虽不同于七情之乐而亦不外于七情之乐", "但一念开明反身而诚则即此而在矣",
            "始知圣人之道吾性自足向之求理于事物者误也", "知是行之始行是知之成",
            "人须在事上磨方立得住方能静亦定动亦定", "立志用功如种树然", "省察是有事时存养存养是无事时省察",
            "知之真切笃实处即是行行之明觉精察处即是知", "此心真切见善即迁有过即改方是真切工夫"
        };
        var built = new MottoPreferences();
        var deck = built.Groups[built.SelectYangming()];
        var pages = Enumerable.Range(0, deck.PageCount).Select(i => deck.Page(i)).ToArray();
        Check(pages.Select(p => new string(p.Where(c => !Char.IsPunctuation(c) && !Char.IsWhiteSpace(c)).ToArray()))
            .SequenceEqual(canonical), "every display page matches the independently transcribed excerpts in reading order");
        Check(pages.Count(p=>YangmingReadings.WithSource(p).Contains("年谱，龙场悟道")) == 1 &&
            YangmingReadings.WithSource("自编的文字") == "自编的文字", "chronicle attribution is attached to its one actual excerpt");
        var empty = new SavedState { Mottos = new MottoPreferences { SutrasInstalled = true } };
        Check(!empty.PrepareMottos() && empty.Mottos.Groups.Count == 1, "unused or deleted reading deck stays optional");
        foreach (bool appended in new[] { false, true })
        foreach (MottoOrder order in Enum.GetValues(typeof(MottoOrder)))
        {
            bool kept = true;
            foreach (var mode in new[] { MiniCaptionMode.Motto, MiniCaptionMode.Alternating })
            foreach (int selected in new[] { 1, 2, 3 })
            for (long step = 0; step < 24; step++)
            {
                var library = LegacyYangming(appended);
                library.SelectedGroup = selected; library.Order = (int)order;
                library.Groups[1].FirstLine = appended ? 12 : 4;
                var state = new SavedState { Mottos = library, MiniCaptionChoice = (int)mode, ReadingStep = step, ReadingPaused = true };
                string page = new MottoPlayback(library).At(mode, step, "工作", null);
                bool updated = state.PrepareMottos();
                string restored = new MottoPlayback(library).At(mode, state.ReadingStep, "工作", null);
                kept &= updated && restored == page.Replace("岂有功夫说闲话","岂有工夫说闲话") && state.ReadingPaused &&
                    library.Seconds == 17 && library.Order == (int)order && library.Groups.Count == 3 &&
                    (selected == 2 ? library.Groups[library.SelectedGroup].Name == "后" : library.Groups[library.SelectedGroup].Name.Contains("年谱"));
            }
            Check(kept, "old bookmark, mixed cycle, current selection and other preferences survive " + order + " appended=" + appended);
        }
        var custom = new SavedState { Mottos = LegacyYangming(false) };
        custom.Mottos.Groups[1].Lines.Add("我另选的一段");
        custom.Mottos.Groups[3].PairLines = false;
        string before = LocalFiles.Json(custom.Mottos);
        Check(!custom.PrepareMottos() && LocalFiles.Json(custom.Mottos) == before, "hand-edited groups and formatting are preserved");
        int added = custom.Mottos.SelectYangming();
        Check(added == 4 && custom.Mottos.SelectYangming() == added && custom.Mottos.Groups.Count == 5 &&
            custom.Mottos.Groups[1].Lines.Last()=="我另选的一段", "one click explicitly adds the curated text alongside edited material");
        custom.Mottos.Groups[added].Lines[0]="私人版本";
        int separate = custom.Mottos.SelectYangming();
        Check(separate != added && custom.Mottos.Groups[added].Lines[0]=="私人版本" && custom.Mottos.Groups[separate].Name != custom.Mottos.Groups[added].Name &&
            custom.Mottos.Copy().SelectYangming() == separate, "a custom group with the curated name is never overwritten or selected in error");
        var personal = new SavedState { Mottos = LegacyYangming(false), MiniCaptionChoice = (int)MiniCaptionMode.Motto, ReadingStep = 1, ReadingPaused = true };
        personal.Mottos.Groups[1].Lines.Add("我想保留的原句");
        string personalPage = new MottoPlayback(personal.Mottos).At(MiniCaptionMode.Motto, personal.ReadingStep, null, null);
        Check(personal.PrepareMottos() && new MottoPlayback(personal.Mottos).At(MiniCaptionMode.Motto, personal.ReadingStep, null, null) == personalPage &&
            personalPage.Contains("功夫"), "migrating only a stock chronicle preserves a custom edition and its bookmark");
        var conflict = new SavedState { Mottos = LegacyYangming(true) };
        before = LocalFiles.Json(conflict.Mottos);
        Check(!conflict.PrepareMottos(false) && LocalFiles.Json(conflict.Mottos) == before, "pending sync conflict defers preset migration");
        Check(conflict.PrepareMottos() && !conflict.PrepareMottos() && LocalFiles.Parse<MottoPreferences>(LocalFiles.Json(conflict.Mottos)).SelectYangming() == 1,
            "known combined old text migrates exactly once and its group survives storage");
    }
}
