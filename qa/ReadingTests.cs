// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Web.Script.Serialization;
using Forestime;

static class ReadingTests
{
    static int passed;
    static readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };

    static void Check(bool ok, string reason)
    {
        if (!ok) throw new Exception("ReadingTests FAIL: " + reason);
        passed++;
    }

    static string Serialize(object obj) { return json.Serialize(obj); }

    static Dictionary<string, object> AsDict(object obj)
    {
        return (Dictionary<string, object>)json.DeserializeObject(Serialize(obj));
    }

    static long AsLong(object val)
    {
        if (val is long) return (long)val;
        if (val is int) return (int)val;
        return Convert.ToInt64(val);
    }

    public static int Run(string output)
    {
        passed = 0;
        string root = Path.Combine(output, "reading-v132-" + Guid.NewGuid().ToString("N").Substring(0, 8));
        Directory.CreateDirectory(root);

        TestT23BuiltinCorpusPreservationAndTextAudit(root);
        TestT23SameTitleDifferentEditionDuplicateRareCjkAndEmptyGroup(root);
        TestT23UserEditProtectionGroupRenameMoveAndZeroLeakDeletion(root);
        TestT24MemoryMechanicsScrollAssessUndoMidnightTzAndDailyCap(root);
        TestT25CrossWindowCursorsLegacyCoexistenceAndNonInterference(root);
        TestT04BackwardCompatUpgradeBackupRollbackAndFutureSchema(root);
        TestT05PrivacyCanariesSamplePhotoRevokeAndOptInBackup(root);

        return passed;
    }

    static void TestT23BuiltinCorpusPreservationAndTextAudit(string root)
    {
        string dir = Path.Combine(root, "t23-builtin");
        var store = new HomeStateStore(dir);
        var env = store.Load();
        var rStore = new ReadingStore(store, env, delegate { return "2026-12-26"; });

        List<ResolvedReadingGroup> groups;
        List<ResolvedReadingCard> cards;
        ReadingDailySummary summary;
        List<string> dueKeys, queueKeys;
        rStore.ResolveAll(out groups, out cards, out summary, out dueKeys, out queueKeys, false);

        // 1. 两个《坛经》偈颂分组各自独立保留名称、成员与原始顺序，外加阳明选读与山水清读共 4 组 37 卡
        Check(groups.Count == 4 &&
              groups[0].GroupKey == ReadingCatalog.GroupPrajna && groups[0].GroupName == "坛经无相颂 · 般若品" && groups[0].CardCount == 15 &&
              groups[1].GroupKey == ReadingCatalog.GroupQuestions && groups[1].GroupName == "坛经无相颂 · 疑问品" && groups[1].CardCount == 5 &&
              groups[2].GroupKey == ReadingCatalog.GroupYangming && groups[2].GroupName == "阳明选读 · 传习录与年谱" && groups[2].CardCount == 13 &&
              groups[3].GroupKey == ReadingCatalog.GroupShanshui && groups[3].GroupName == "山林清读 · 经典偶得" && groups[3].CardCount == 4,
            "T23 preserves both separate Sutra groups, Yangming, and Shanshui in exact canonical order");
        Check(cards.Count == 37, "T23 total verified built-in corpus has 37 cards");

        // 2. 般若品 15 卡（30 行）与现有 SutraMottos.Prajna() 逐字逐标点一致
        var prajnaRef = SutraMottos.Prajna().Lines;
        var prajnaCards = cards.Where(c => c.GroupKey == ReadingCatalog.GroupPrajna).ToList();
        var prajnaLines = new List<string>();
        for (int i = 0; i < prajnaCards.Count; i++)
        {
            prajnaLines.Add(prajnaCards[i].Line1);
            prajnaLines.Add(prajnaCards[i].Line2);
        }
        Check(prajnaLines.SequenceEqual(prajnaRef),
            "T23 builtin.sutra.prajna matches SutraMottos.Prajna() 30 lines verbatim in exact order");

        // 3. 疑问品 5 卡（9 行）与现有 SutraMottos.Questions() 逐字逐标点一致（末联人工按原逗号分两行）
        var questRef = SutraMottos.Questions().Lines;
        var questCards = cards.Where(c => c.GroupKey == ReadingCatalog.GroupQuestions).ToList();
        var questLines = new List<string>();
        for (int i = 0; i < 4; i++)
        {
            questLines.Add(questCards[i].Line1);
            questLines.Add(questCards[i].Line2);
        }
        questLines.Add(questCards[4].Line1 + questCards[4].Line2);
        Check(questLines.SequenceEqual(questRef) &&
              questCards[4].Line1 == "听说依此修行，" && questCards[4].Line2 == "西方只在目前。",
            "T23 builtin.sutra.questions matches SutraMottos.Questions() 9 lines verbatim with deliberate comma break on line 9");

        // 4. 阳明选读 13 卡与现有 YangmingReadings 逐字逐标点一致
        var ymGroup = YangmingReadings.Create(new List<MottoGroup>());
        var ymCards = cards.Where(c => c.GroupKey == ReadingCatalog.GroupYangming).ToList();
        var ymLines = new List<string>();
        for (int i = 0; i < ymCards.Count; i++)
        {
            ymLines.Add(ymCards[i].Line1);
            ymLines.Add(ymCards[i].Line2);
        }
        Check(ymLines.SequenceEqual(ymGroup.Lines),
            "T23 builtin.yangming matches YangmingReadings 13 cards verbatim in exact order");

        // 5. 每张内置卡具备可复查底本、卷次/章目、版本，且原文与释义严格分离
        for (int i = 0; i < cards.Count; i++)
        {
            var c = cards[i];
            Check(c.IsBuiltin && !c.UserEdited &&
                  !String.IsNullOrWhiteSpace(c.Title) &&
                  !String.IsNullOrWhiteSpace(c.Line1) &&
                  !String.IsNullOrWhiteSpace(c.Line2) &&
                  !String.IsNullOrWhiteSpace(c.SourceBook) &&
                  !String.IsNullOrWhiteSpace(c.JuanChapter) &&
                  !String.IsNullOrWhiteSpace(c.Edition) &&
                  !String.IsNullOrWhiteSpace(c.GlossNote) &&
                  !c.Line1.Contains("释义") && !c.Line2.Contains("释义") &&
                  c.GlossNote != c.Line1 && c.GlossNote != c.Line2,
                "T23 built-in card " + c.CardKey + " has full traceable source metadata and separated gloss");
        }

        // 6. 关键异文说明校验（般若品自懊/自怜、暗行/闲行；疑问品淤泥/瘀泥；阳明工夫/功夫、四句教；陶渊明见/望）
        Check(rStore.FindResolvedCard("builtin.sutra.prajna.08").VariantNote.Contains("自怜"),
            "T23 prajna.08 records variant 自怜 vs 自懊");
        Check(rStore.FindResolvedCard("builtin.sutra.prajna.09").VariantNote.Contains("闲行"),
            "T23 prajna.09 records variant 闲行 vs 暗行");
        Check(rStore.FindResolvedCard("builtin.yangming.02").VariantNote.Contains("功夫"),
            "T23 yangming.02 records variant 功夫 vs 工夫");
        Check(rStore.FindResolvedCard("builtin.shanshui.04").VariantNote.Contains("望南山"),
            "T23 shanshui.04 records variant 见南山 vs 望南山");
    }

    static void TestT23SameTitleDifferentEditionDuplicateRareCjkAndEmptyGroup(string root)
    {
        string dir = Path.Combine(root, "t23-edge-cases");
        var store = new HomeStateStore(dir);
        var env = store.Load();
        var rStore = new ReadingStore(store, env, delegate { return "2026-12-26"; });
        var bridge = new ReadingBridge(10, rStore, false);

        // 1. 同名不同版本保持各自独立 cardKey，互不合并、独立收藏与复习
        ReadingGroupRecord edGroup; string err;
        Check(rStore.CreateGroup("异本对照", out edGroup, out err) && edGroup != null, "T23 create edition comparison group");

        ReadingCardRecord dunhuangCard, zongbaoCard;
        Check(rStore.AddCustomCard(edGroup.GroupKey, "无相颂 · 第八",
            "波波度一生，到头还自怜。", "欲得见真道，行正即是道。",
            "《南宗顿教最上大乘摩诃般若波罗蜜经六祖惠能大师于韶州大梵寺施法坛经》",
            "敦煌写本节选", "斯 5475 敦煌本", "与宗宝本作「自懊」异", "敦煌写本对照。",
            out dunhuangCard, out err),
            "T23 add Dunhuang edition card");
        Check(rStore.AddCustomCard(edGroup.GroupKey, "无相颂 · 第八",
            "波波度一生，到头还自懊。", "欲得见真道，行正即是道。",
            "《六祖大师法宝坛经》",
            "般若品第二", "宗宝本 T48n2008", "与敦煌本作「自怜」异", "宗宝本对照。",
            out zongbaoCard, out err),
            "T23 add Zongbao edition card with identical title");
        Check(dunhuangCard.CardKey != zongbaoCard.CardKey,
            "T23 same-title different-edition cards keep distinct stable cardKeys");

        // 2. 完全相同正文的两张卡（同组 + 跨组）绝不错误合并，收藏/自评各自独立
        ReadingCardRecord dupA, dupB, dupCross;
        Check(rStore.AddCustomCard(edGroup.GroupKey, "重句甲", "知是行之始，", "行是知之成。", "", "", "手抄本A", "", "", out dupA, out err),
            "T23 add duplicate text card A");
        Check(rStore.AddCustomCard(edGroup.GroupKey, "重句乙", "知是行之始，", "行是知之成。", "", "", "手抄本B", "", "", out dupB, out err),
            "T23 add identical text card B in same group");
        Check(rStore.AddCustomCard(ReadingCatalog.GroupYangming, "重句丙", "知是行之始，", "行是知之成。", "", "", "批注本C", "", "", out dupCross, out err),
            "T23 add identical text card C in another group");
        Check(dupA.CardKey != dupB.CardKey && dupA.CardKey != dupCross.CardKey && dupB.CardKey != dupCross.CardKey,
            "T23 duplicate-text cards never erroneously merge");

        ReadingMutationResult mut;
        Check(rStore.ToggleFavoriteNative(dupA.CardKey, true, out mut) && mut.Ok, "T23 favorite dupA only");
        Check(rStore.FindResolvedCard(dupA.CardKey).Favorite &&
              !rStore.FindResolvedCard(dupB.CardKey).Favorite &&
              !rStore.FindResolvedCard(dupCross.CardKey).Favorite,
            "T23 favoriting one duplicate-text card leaves identical siblings untouched");

        // 3. 空分组保留且可通过桥接安全选中
        ReadingGroupRecord emptyGroup;
        Check(rStore.CreateGroup("暂存空组", out emptyGroup, out err) && emptyGroup != null, "T23 create empty group");
        object resp; ReadingHostAction act;
        long rev = rStore.CurrentState.Revision;
        Check(bridge.TryHandleCommand("read|10|" + rev + "|1|group|" + emptyGroup.GroupKey, out resp, out act) &&
              (bool)AsDict(resp)["ok"],
            "T23 selecting empty group via bridge succeeds cleanly");
        List<ResolvedReadingGroup> allGroups;
        List<ResolvedReadingCard> allCards;
        ReadingDailySummary sum;
        List<string> dueKeys, queueKeys;
        rStore.ResolveAll(out allGroups, out allCards, out sum, out dueKeys, out queueKeys, false);
        var resolvedEmpty = allGroups.FirstOrDefault(g => g.GroupKey == emptyGroup.GroupKey);
        Check(resolvedEmpty != null && resolvedEmpty.CardCount == 0,
            "T23 empty group remains listed with cardCount=0");

        // 4. 长引文（200 字符级）+ 生僻字（䶮/𠮷/櫱/蘧/羼，含 UTF-16 代理对 𠮷）无损落盘与桥接往返
        string rareCjk = "䶮𠮷櫱蘧羼";
        string longLine1 = "夫君子之行，静以修身，俭以养德；非淡泊无以明志，非宁静无以致远。夫学须静也，才须学也，非学无以广才，非志无以成学；生僻字核验：" + rareCjk + "。";
        string longLine2 = "淫慢则不能励精，险躁则不能治性。年与时驰，意与日去，遂成枯落，多不接世，悲守穷庐，将复何及！再验生僻字：" + rareCjk + "。";
        ReadingCardRecord rareCard;
        Check(rStore.AddCustomCard(edGroup.GroupKey, "长引文与生僻字 · " + rareCjk,
            longLine1, longLine2, "《诫子书》与生僻字测试", "卷测试", "核验版 " + rareCjk,
            "异文含 " + rareCjk, "释义含 " + rareCjk, out rareCard, out err),
            "T23 long quote + rare CJK (including surrogate pair 𠮷) saves cleanly");

        // 重载磁盘校验代理对与长句无损
        var reloadedStore = new HomeStateStore(dir);
        var reloadedEnv = reloadedStore.Load();
        var reloadedRStore = new ReadingStore(reloadedStore, reloadedEnv, delegate { return "2026-12-26"; });
        var reloadedRare = reloadedRStore.FindResolvedCard(rareCard.CardKey);
        Check(reloadedRare != null &&
              reloadedRare.Title.Contains(rareCjk) &&
              reloadedRare.Line1 == longLine1 &&
              reloadedRare.Line2 == longLine2 &&
              reloadedRare.Edition.Contains(rareCjk) &&
              reloadedRare.VariantNote.Contains(rareCjk) &&
              reloadedRare.GlossNote.Contains(rareCjk),
            "T23 long quote and rare CJK 䶮/𠮷/櫱/蘧/羼 survive JSON disk roundtrip byte-exact");

        // 截断逻辑绝不劈裂 UTF-16 代理对 𠮷
        string surrogateBoundary = new string('甲', 239) + "𠮷";
        string sanitized = ReadingState.SanitizeTextForLoad(surrogateBoundary, 240);
        Check(sanitized.Length == 239 && !Char.IsHighSurrogate(sanitized[sanitized.Length - 1]),
            "T23 SanitizeTextForLoad never splits UTF-16 surrogate pair 𠮷");
    }

    static void TestT23UserEditProtectionGroupRenameMoveAndZeroLeakDeletion(string root)
    {
        string dir = Path.Combine(root, "t23-protection");
        var store = new HomeStateStore(dir);
        var env = store.Load();
        var rStore = new ReadingStore(store, env, delegate { return "2026-12-26"; });

        // 1. 收藏 builtin.sutra.prajna.01（未改写），并改写 builtin.sutra.prajna.02（userEdited=true）
        ReadingMutationResult mut;
        Check(rStore.ToggleFavoriteNative("builtin.sutra.prajna.01", true, out mut) && mut.Ok, "T23 favorite builtin.01");
        Check(rStore.AssessCard(1, rStore.CurrentState.Revision, 1, "builtin.sutra.prajna.01", "remembered", out mut) && mut.Ok,
            "T23 assess builtin.01");

        ReadingCardRecord edited02; string err;
        Check(rStore.EditCard("builtin.sutra.prajna.02", "我的改写标题",
            "个人改写首句：法本无定法，", "个人改写次句：觉照在当下。",
            "个人笔记", "自录", "自注版", "自记异文", "自写释义", "", out edited02, out err),
            "T23 user edits builtin.02");
        Check(rStore.ToggleFavoriteNative("builtin.sutra.prajna.02", true, out mut) && mut.Ok, "T23 favorite edited builtin.02");

        // 模拟未来版本内置库升级（TextVersion=2，更新了 .01 与 .02 的内置原文）
        var upgradedCatalog = new BuiltinReadingCard[ReadingCatalog.BuiltinCards.Length];
        Array.Copy(ReadingCatalog.BuiltinCards, upgradedCatalog, ReadingCatalog.BuiltinCards.Length);
        var b0 = ReadingCatalog.BuiltinCards[0];
        var b1 = ReadingCatalog.BuiltinCards[1];
        upgradedCatalog[0] = new BuiltinReadingCard(b0.CardKey, 2, b0.GroupKey, b0.GroupName, b0.GroupOrder, b0.CardOrder,
            b0.Title, "说通及心通，如日处虚空。（校订v2）", b0.Line2, b0.SourceBook, b0.JuanChapter, b0.Edition, b0.VariantNote, b0.GlossNote);
        upgradedCatalog[1] = new BuiltinReadingCard(b1.CardKey, 2, b1.GroupKey, b1.GroupName, b1.GroupOrder, b1.CardOrder,
            b1.Title, "不应覆盖用户改写的内置v2文本", b1.Line2, b1.SourceBook, b1.JuanChapter, b1.Edition, b1.VariantNote, b1.GlossNote);

        var reloadedEnv = new HomeStateStore(dir).Load();
        var upgradedStore = new ReadingStore(new HomeStateStore(dir), reloadedEnv, delegate { return "2026-12-26"; }, upgradedCatalog);
        var c01 = upgradedStore.FindResolvedCard("builtin.sutra.prajna.01");
        var c02 = upgradedStore.FindResolvedCard("builtin.sutra.prajna.02");
        Check(c01.TextVersion == 2 && c01.Line1.Contains("校订v2") && c01.Favorite && c01.Review.ReviewCount == 1,
            "T23 unedited favorited builtin card receives textVersion=2 upgrade while keeping favorite & review");
        Check(c02.UserEdited && c02.Line1 == "个人改写首句：法本无定法，" && !c02.Line1.Contains("不应覆盖") && c02.Favorite,
            "T23 user-edited card is NEVER overwritten by builtin textVersion=2 upgrade");

        // 2. 分组改名、调序、卡片移组绝不丢收藏与复习记录
        ReadingGroupRecord gA = null, gB = null;
        Check(upgradedStore.CreateGroup("自建甲组", out gA, out err) &&
              upgradedStore.CreateGroup("自建乙组", out gB, out err), "T23 create custom groups A and B");
        ReadingCardRecord customCard;
        Check(upgradedStore.AddCustomCard(gA.GroupKey, "手录卡", "山中何所有，", "岭上多白云。", "《诏问山中何所有赋诗以答》", "", "", "", "", out customCard, out err),
            "T23 add custom card to group A");
        Check(upgradedStore.ToggleFavoriteNative(customCard.CardKey, true, out mut) && mut.Ok, "T23 favorite custom card");
        Check(upgradedStore.AssessCard(2, upgradedStore.CurrentState.Revision, 2, customCard.CardKey, "remembered", out mut) && mut.Ok,
            "T23 assess custom card");

        Check(upgradedStore.RenameGroup(gA.GroupKey, "自建甲组 · 改名后", out err), "T23 rename group A");
        Check(upgradedStore.MoveGroup(gA.GroupKey, 99, out err), "T23 reorder group A");
        var afterRename = upgradedStore.FindResolvedCard(customCard.CardKey);
        Check(afterRename != null && afterRename.GroupName == "自建甲组 · 改名后" &&
              afterRename.Favorite && afterRename.Review.ReviewCount == 1,
            "T23 renaming and reordering group preserves cardKey, favorite, and reviews");

        Check(upgradedStore.MoveCardToGroup(customCard.CardKey, gB.GroupKey, out err), "T23 move card from A to B");
        var afterMove = upgradedStore.FindResolvedCard(customCard.CardKey);
        Check(afterMove != null && afterMove.GroupKey == gB.GroupKey && afterMove.GroupName == "自建乙组" &&
              afterMove.Favorite && afterMove.Review.ReviewCount == 1,
            "T23 moving card to another group preserves favorite and reviews");

        // 3. 通过 MottoPreferences 同步改名、调序、重复句，同样不丢收藏且重复句不合并
        var mottos = new MottoPreferences { SutrasInstalled = true };
        mottos.Groups = new List<MottoGroup>
        {
            SutraMottos.Prajna(),
            SutraMottos.Questions(),
            new MottoGroup { Name = "案头摘录", PairLines = false, Lines = new List<string> { "重复警句", "重复警句", "独一无二的一句" } },
            new MottoGroup { Name = "空白摘录", PairLines = false, Lines = new List<string>() }
        };
        bool changed;
        Check(upgradedStore.SyncFromMottoPreferences(mottos, out changed, out err) && changed, "T23 initial MottoPreferences sync");
        List<ResolvedReadingGroup> mgroups; List<ResolvedReadingCard> mcards; ReadingDailySummary msum; List<string> md, mq;
        upgradedStore.ResolveAll(out mgroups, out mcards, out msum, out md, out mq, false);
        var dupMottoCards = mcards.Where(c => c.Line1 == "重复警句").ToList();
        Check(dupMottoCards.Count == 2 && dupMottoCards[0].CardKey != dupMottoCards[1].CardKey,
            "T23 duplicate lines in MottoGroup keep 2 distinct cardKeys");
        Check(mgroups.Any(g => g.GroupName == "空白摘录" && g.CardCount == 0),
            "T23 empty MottoGroup preserved in ReadingStore");

        string favMottoKey = dupMottoCards[0].CardKey;
        Check(upgradedStore.ToggleFavoriteNative(favMottoKey, true, out mut) && mut.Ok, "T23 favorite first duplicate Motto card");
        // 改名并调换分组顺序后重新同步
        mottos.Groups[2].Name = "案头摘录 · 已更名";
        var moved = mottos.Groups[2];
        mottos.Groups.RemoveAt(2);
        mottos.Groups.Insert(0, moved);
        Check(upgradedStore.SyncFromMottoPreferences(mottos, out changed, out err), "T23 re-sync after MottoGroup rename and reorder");
        var survivedFav = upgradedStore.FindResolvedCard(favMottoKey);
        Check(survivedFav != null && survivedFav.Favorite && survivedFav.GroupName == "案头摘录 · 已更名",
            "T23 MottoGroup rename + reorder preserves cardKey and favorite");

        // 4. 删除自定义卡彻底物理清除正文（磁盘/内存/复习/撤回栈/游标 0 字节残留！）
        const string delCanary = "CANARY_DELETED_CARD_TEXT_501";
        const string delMottoCanary = "CANARY_DELETED_MOTTO_TEXT_502";
        ReadingCardRecord doomed;
        Check(upgradedStore.AddCustomCard(gB.GroupKey, "待删标题_" + delCanary,
            "待删首行_" + delCanary, "待删次行_" + delCanary, "待删底本_" + delCanary, "", "", "", "待删释义_" + delCanary,
            out doomed, out err), "T23 add doomed custom card");
        Check(upgradedStore.ToggleFavoriteNative(doomed.CardKey, true, out mut) && mut.Ok, "T23 favorite doomed card");
        Check(upgradedStore.AssessCard(2, upgradedStore.CurrentState.Revision, 20, doomed.CardKey, "remembered", out mut) && mut.Ok,
            "T23 assess doomed card (populates review + undoStack + academy cursor)");
        Check(upgradedStore.ContinueInMini(2, upgradedStore.CurrentState.Revision, 21, doomed.CardKey, out mut) && mut.Ok,
            "T23 point miniCursor at doomed card");
        Check(upgradedStore.DeleteCard(doomed.CardKey, out err), "T23 delete doomed custom card");

        string diskAfterDel = File.ReadAllText(store.FilePath, LocalFiles.Utf8);
        string statePayloadAfterDel = Serialize(new ReadingBridge(2, upgradedStore, false).BuildReadingStateMessage(1));
        Check(!diskAfterDel.Contains(delCanary) && !diskAfterDel.Contains(doomed.CardKey) &&
              !statePayloadAfterDel.Contains(delCanary) && !statePayloadAfterDel.Contains(doomed.CardKey) &&
              !upgradedStore.CanUndo &&
              upgradedStore.CurrentState.Prefs.MiniCursorCardKey == "" &&
              upgradedStore.CurrentState.Prefs.AcademyCursorCardKey == "",
            "T23 deleted custom card text, key, review, undoStack, and cursors are 100% purged with 0 leaks");

        // MottoGroup 中删除自定义行后同步，同样 0 字节残留
        mottos.Groups[0].Lines.Add(delMottoCanary);
        Check(upgradedStore.SyncFromMottoPreferences(mottos, out changed, out err), "T23 sync added motto canary");
        Check(File.ReadAllText(store.FilePath, LocalFiles.Utf8).Contains(delMottoCanary), "T23 motto canary stored before deletion");
        mottos.Groups[0].Lines.Remove(delMottoCanary);
        Check(upgradedStore.SyncFromMottoPreferences(mottos, out changed, out err), "T23 sync removed motto canary");
        Check(!File.ReadAllText(store.FilePath, LocalFiles.Utf8).Contains(delMottoCanary),
            "T23 removed MottoPreferences custom line purged from home-state.json with 0 leaks");
    }

    static void TestT24MemoryMechanicsScrollAssessUndoMidnightTzAndDailyCap(string root)
    {
        string dir = Path.Combine(root, "t24-memory");
        var store = new HomeStateStore(dir);
        var env = store.Load();
        string today = "2026-12-26";
        var rStore = new ReadingStore(store, env, delegate { return today; });
        var bridge = new ReadingBridge(30, rStore, false);

        // 1. 仅滚动播放 / 水榭翻页 / 切换分组 / 收藏 / 打开编辑器 绝不修改复习记录！
        var mottos = new MottoPreferences();
        mottos.InstallSutras();
        for (long step = 0; step < 20; step++)
        {
            string ck = rStore.ResolveMiniPageToCardKey(mottos, MiniCaptionMode.Motto, step);
            Check(!String.IsNullOrEmpty(ck), "T24 mini scroll step " + step + " resolves cardKey");
        }
        object resp; ReadingHostAction act;
        Check(bridge.TryHandleCommand("read|30|0|1|select|pavilion|builtin.sutra.prajna.03", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T24 pavilion browse succeeds");
        Check(bridge.TryHandleCommand("read|30|1|2|select|academy|builtin.sutra.prajna.04", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T24 academy select succeeds");
        Check(bridge.TryHandleCommand("read|30|2|3|group|builtin.sutra.questions", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T24 group switch succeeds");
        Check(bridge.TryHandleCommand("read|30|3|4|favorite|builtin.sutra.prajna.04|1", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T24 favorite toggle succeeds");
        Check(bridge.TryHandleCommand("read|30|4|5|open-editor", out resp, out act) && (bool)AsDict(resp)["ok"] &&
              act != null && act.Kind == ReadingHostActionKind.OpenMottoEditor,
            "T24 open-editor requests native MottoEditor");
        Check(rStore.CurrentState.Reviews.Count == 0 && !rStore.CanUndo,
            "T24 scrolling, browsing, switching groups, favoriting, and exiting without assessing NEVER mutate reviews");

        // 2. 显式自评 remembered + 1 步撤回 + 二次撤回拒绝
        Check(bridge.TryHandleCommand("read|30|4|10|assess|builtin.sutra.prajna.01|remembered", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["canUndo"],
            "T24 explicit assess remembered commits");
        var c1 = rStore.FindResolvedCard("builtin.sutra.prajna.01");
        Check(c1.Review.LastReviewedDateKey == "2026-12-26" &&
              c1.Review.NextDueDateKey == "2026-12-27" &&
              c1.Review.IntervalDays == 1 &&
              c1.Review.ReviewCount == 1 &&
              c1.Review.LastChoice == "remembered" &&
              !c1.Review.DueToday,
            "T24 first remembered schedules +1 day (2026-12-27)");

        Check(bridge.TryHandleCommand("read|30|5|11|undo", out resp, out act) &&
              (bool)AsDict(resp)["ok"] &&
              !(bool)AsDict(resp)["canUndo"] &&
              (string)AsDict(resp)["undoneCardKey"] == "builtin.sutra.prajna.01",
            "T24 1-step undo reverts accidental assessment click");
        c1 = rStore.FindResolvedCard("builtin.sutra.prajna.01");
        Check(c1.Review.ReviewCount == 0 && c1.Review.LastReviewedDateKey == "" && c1.Review.NextDueDateKey == "",
            "T24 undone first-time assessment restores card cleanly to unreviewed");
        Check(bridge.TryHandleCommand("read|30|6|12|undo", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "nothing-to-undo",
            "T24 second undo returns nothing-to-undo");

        // 3. 完整 [1, 3, 7, 14] 间隔递进（含跨年 2026-12-30 -> 2027-01-06）
        long rev = rStore.CurrentState.Revision;
        Check(bridge.TryHandleCommand("read|30|" + rev + "|20|assess|builtin.sutra.prajna.01|remembered", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T24 step 1: +1d");
        Check(rStore.FindResolvedCard("builtin.sutra.prajna.01").Review.NextDueDateKey == "2026-12-27", "T24 step 1 due 2026-12-27");

        today = "2026-12-27"; // 跨午夜次日，立刻到期！
        Check(rStore.FindResolvedCard("builtin.sutra.prajna.01").Review.DueToday, "T24 card becomes dueToday after midnight rollover");
        rev = rStore.CurrentState.Revision;
        Check(bridge.TryHandleCommand("read|30|" + rev + "|21|assess|builtin.sutra.prajna.01|remembered", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T24 step 2: +3d");
        Check(rStore.FindResolvedCard("builtin.sutra.prajna.01").Review.IntervalDays == 3 &&
              rStore.FindResolvedCard("builtin.sutra.prajna.01").Review.NextDueDateKey == "2026-12-30", "T24 step 2 due 2026-12-30");

        today = "2026-12-30";
        rev = rStore.CurrentState.Revision;
        Check(bridge.TryHandleCommand("read|30|" + rev + "|22|assess|builtin.sutra.prajna.01|remembered", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T24 step 3: +7d across year boundary");
        Check(rStore.FindResolvedCard("builtin.sutra.prajna.01").Review.IntervalDays == 7 &&
              rStore.FindResolvedCard("builtin.sutra.prajna.01").Review.NextDueDateKey == "2027-01-06", "T24 step 3 due 2027-01-06");

        today = "2027-01-06";
        rev = rStore.CurrentState.Revision;
        Check(bridge.TryHandleCommand("read|30|" + rev + "|23|assess|builtin.sutra.prajna.01|remembered", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T24 step 4: +14d");
        Check(rStore.FindResolvedCard("builtin.sutra.prajna.01").Review.IntervalDays == 14 &&
              rStore.FindResolvedCard("builtin.sutra.prajna.01").Review.NextDueDateKey == "2027-01-20", "T24 step 4 due 2027-01-20");

        // 4. again-today 与 again-tomorrow
        rev = rStore.CurrentState.Revision;
        Check(bridge.TryHandleCommand("read|30|" + rev + "|24|assess|builtin.sutra.prajna.02|again-today", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T24 assess again-today");
        var c2 = rStore.FindResolvedCard("builtin.sutra.prajna.02");
        Check(c2.Review.InSessionAgain && c2.Review.DueToday && c2.Review.NextDueDateKey == "2027-01-06",
            "T24 again-today keeps card in active session review list");

        rev = rStore.CurrentState.Revision;
        Check(bridge.TryHandleCommand("read|30|" + rev + "|25|assess|builtin.sutra.prajna.03|again-tomorrow", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T24 assess again-tomorrow");
        var c3 = rStore.FindResolvedCard("builtin.sutra.prajna.03");
        Check(!c3.Review.InSessionAgain && !c3.Review.DueToday && c3.Review.NextDueDateKey == "2027-01-07",
            "T24 again-tomorrow schedules for tomorrow without forced streak penalty");

        // 5. 跨午夜、跨时区（UTC+8 vs UTC-8）、闰年（2028-02-28 -> 02-29）与向后越过国际日期变更线安全
        TimeZoneInfo tzPlus8 = TimeZoneInfo.CreateCustomTimeZone("Test+08", TimeSpan.FromHours(8), "UTC+8", "UTC+8");
        TimeZoneInfo tzMinus8 = TimeZoneInfo.CreateCustomTimeZone("Test-08", TimeSpan.FromHours(-8), "UTC-8", "UTC-8");
        DateTime utcBeforeMid = new DateTime(2026, 12, 26, 15, 59, 59, DateTimeKind.Utc);
        DateTime utcAfterMid = new DateTime(2026, 12, 26, 16, 0, 1, DateTimeKind.Utc);
        Check(ReadingDateMath.TodayDateKey(utcBeforeMid, tzPlus8) == "2026-12-26" &&
              ReadingDateMath.TodayDateKey(utcAfterMid, tzPlus8) == "2026-12-27" &&
              ReadingDateMath.TodayDateKey(utcAfterMid, tzMinus8) == "2026-12-26",
            "T24 midnight & timezone conversion produces exact local calendar dateKey");
        Check(ReadingDateMath.AddDays("2028-02-28", 1) == "2028-02-29" &&
              ReadingDateMath.AddDays("2028-02-28", 3) == "2028-03-02",
            "T24 leap-year date math accurate");
        today = "2027-01-05"; // 向后调表一日（跨日期变更线）不报错不丢数据
        var backCard = rStore.FindResolvedCard("builtin.sutra.prajna.02");
        Check(backCard != null && !backCard.Review.InSessionAgain,
            "T24 backward date-line shift handled safely without crash or false in-session lock");

        // 6. 每日上限（默认 5 张）与开关切换
        today = "2027-02-01";
        string[] capCards =
        {
            "builtin.yangming.01", "builtin.yangming.02", "builtin.yangming.03", "builtin.yangming.04",
            "builtin.yangming.05", "builtin.yangming.06", "builtin.yangming.07"
        };
        for (int i = 0; i < capCards.Length; i++)
        {
            ReadingMutationResult mr;
            Check(rStore.AssessCard(30, rStore.CurrentState.Revision, 100 + i, capCards[i], "remembered", out mr) && mr.Ok,
                "T24 seed card " + i);
        }
        today = "2027-02-02"; // 7 张阳明卡 + 之前 3 张坛经卡全部到期（>= 7 张）
        List<ResolvedReadingGroup> gList; List<ResolvedReadingCard> cList; ReadingDailySummary sumCap; List<string> dueL, queueL;
        rStore.ResolveAll(out gList, out cList, out sumCap, out dueL, out queueL, false);
        Check(sumCap.DailyLimitEnabled && sumCap.DailyCap == 5 && sumCap.RemainingToday == 5 && !sumCap.CapReached &&
              dueL.Count >= 7 && queueL.Count == 5,
            "T24 daily cap limits todayQueue to 5 when dailyLimitEnabled=true");

        for (int i = 0; i < 5; i++)
        {
            ReadingMutationResult mr;
            Check(rStore.AssessCard(30, rStore.CurrentState.Revision, 200 + i, capCards[i], "remembered", out mr) && mr.Ok,
                "T24 review 5 cards up to daily cap");
        }
        rStore.ResolveAll(out gList, out cList, out sumCap, out dueL, out queueL, false);
        Check(sumCap.ReviewedTodayCount == 5 && sumCap.RemainingToday == 0 && sumCap.CapReached && queueL.Count == 0,
            "T24 reaching dailyCap=5 sets capReached=true and empties new due queue");

        // 关闭每日上限开关 -> 立即放开剩余待复习卡片！
        rev = rStore.CurrentState.Revision;
        Check(bridge.TryHandleCommand("read|30|" + rev + "|250|prefs|1|0|5", out resp, out act) && (bool)AsDict(resp)["ok"] &&
              act != null && act.Kind == ReadingHostActionKind.PrefsChanged && !act.DailyLimitEnabled,
            "T24 disabling dailyLimitEnabled succeeds");
        rStore.ResolveAll(out gList, out cList, out sumCap, out dueL, out queueL, false);
        Check(!sumCap.DailyLimitEnabled && !sumCap.CapReached && sumCap.RemainingToday == -1 && queueL.Count == dueL.Count && queueL.Count >= 2,
            "T24 turning off daily limit unlocks full due queue immediately");

        // 7. 重启持久化验证
        var reloaded = new HomeStateStore(dir).Load();
        var reStore = new ReadingStore(new HomeStateStore(dir), reloaded, delegate { return "2027-02-02"; });
        Check(!reStore.CurrentState.Prefs.DailyLimitEnabled &&
              reStore.CurrentState.Prefs.DailyCap == 5 &&
              reStore.FindResolvedCard("builtin.yangming.01").Review.IntervalDays == 3 &&
              reStore.FindResolvedCard("builtin.yangming.01").Review.NextDueDateKey == "2027-02-05",
            "T24 prefs and review schedule survive full restart reload");
    }

    static void TestT25CrossWindowCursorsLegacyCoexistenceAndNonInterference(string root)
    {
        string dir = Path.Combine(root, "t25-cross-window");
        var store = new HomeStateStore(dir);
        int writes = 0;
        store.AtomicWriteOverride = delegate(string path, byte[] bytes)
        {
            writes++;
            LocalFiles.Atomic(path, bytes);
            return true;
        };
        var env = store.Load();
        var rStore = new ReadingStore(store, env, delegate { return "2026-12-26"; });
        var bridge = new ReadingBridge(42, rStore, false);

        // 1. 构造真实计时器、任务标签、三行日志、迷你窗播放偏好
        var saved = new SavedState
        {
            MiniCaptionChoice = (int)MiniCaptionMode.Alternating,
            MiniWidgetScale = 1.15,
            MiniWidgetOpacity = 0.72,
            MiniWidgetNatural = true,
            MiniWidgetTextFollow = true,
            DraftTaskName = "撰写书院章节"
        };
        saved.Mottos.InstallSutras();
        saved.Mottos.Order = (int)MottoOrder.CurrentGroup;
        saved.Mottos.Seconds = 11;
        saved.Notebook.Enabled = true;

        long awake = 0;
        var work = new WorkStatistics(saved.Work, TimeZoneInfo.Utc, delegate { return awake; });
        var timer = new TimerEngine(work, saved.Notebook);
        DateTime t0 = new DateTime(2026, 12, 26, 10, 0, 0, DateTimeKind.Utc);
        timer.StartCountdown(25 * 60000.0, "喝水", t0, "论文修改 #核心标签");
        awake += 12 * TimeSpan.TicksPerMinute;

        var diary = new DiaryBook();
        diary.Entries["2026-12-26"] = new DiaryEntry { Best = "保持节奏", Improve = "早睡", Priority = "核对原文对照表" };

        string mottoJsonBefore = LocalFiles.Json(saved.Mottos);
        string diaryJsonBefore = LocalFiles.Json(diary);
        string taskBefore = timer.TaskName;
        double remBefore = timer.Remaining(t0.AddMinutes(12));
        long ticksBefore = work.TotalTicks;
        int treesBefore = work.TreeCount;

        // 2. 迷你窗看到《坛经》第 3 张卡 -> 收藏 -> 点「书院续读」进入书院 -> 自评 -> 水榭翻页 -> 回到原木屋
        string miniCard = rStore.ResolveMiniPageToCardKey(saved.Mottos, MiniCaptionMode.Alternating, 5); // quoteStep = 2 -> card .03
        Check(miniCard == "builtin.sutra.prajna.03", "T25 MiniWidget step 5 (Alternating) resolves to builtin.sutra.prajna.03");
        Check(rStore.ResolveMiniPageToCardKey(saved.Mottos, MiniCaptionMode.Alternating, 4) == "",
            "T25 Alternating task-name slot returns empty cardKey");

        ReadingMutationResult mRes;
        Check(rStore.ToggleFavoriteNative(miniCard, true, out mRes) && mRes.Ok, "T25 MiniWidget favorite succeeds");
        Check(rStore.JumpAcademyToCardNative(miniCard, out mRes) && mRes.Ok &&
              rStore.CurrentState.Prefs.AcademyCursorCardKey == miniCard &&
              rStore.CurrentState.Prefs.MiniCursorCardKey == "",
            "T25 explicit JumpAcademyToCard sets academy cursor without mutating mini cursor");

        object resp; ReadingHostAction act;
        long rev = rStore.CurrentState.Revision;
        Check(bridge.TryHandleCommand("read|42|" + rev + "|1|assess|" + miniCard + "|remembered", out resp, out act) && (bool)AsDict(resp)["ok"],
            "T25 Academy assess succeeds");
        rev = rStore.CurrentState.Revision;
        Check(bridge.TryHandleCommand("read|42|" + rev + "|2|select|pavilion|builtin.sutra.prajna.07", out resp, out act) && (bool)AsDict(resp)["ok"] &&
              rStore.CurrentState.Prefs.PavilionCursorCardKey == "builtin.sutra.prajna.07" &&
              rStore.CurrentState.Prefs.AcademyCursorCardKey == miniCard &&
              rStore.CurrentState.Prefs.MiniCursorCardKey == "",
            "T25 pavilion, academy, and mini cursors stay strictly independent");

        // 3. 显式点「在迷你窗继续此卡」（continue-mini）才更新 miniCursor 并计算跳转步数
        rev = rStore.CurrentState.Revision;
        string contCmd = "read|42|" + rev + "|3|continue-mini|builtin.sutra.prajna.07";
        Check(contCmd.Length <= ReadingBridge.MaxCommandLength, "T25 continue-mini command <= 240 chars");
        Check(bridge.TryHandleCommand(contCmd, out resp, out act) && (bool)AsDict(resp)["ok"] &&
              act != null && act.Kind == ReadingHostActionKind.ContinueInMini && act.CardKey == "builtin.sutra.prajna.07" &&
              rStore.CurrentState.Prefs.MiniCursorCardKey == "builtin.sutra.prajna.07",
            "T25 explicit continue-mini updates miniCursor and emits ContinueInMini host action");

        long targetStep;
        Check(rStore.TryResolveMiniStepForCardKey(saved.Mottos, MiniCaptionMode.Alternating, "builtin.sutra.prajna.07", 5, out targetStep) &&
              rStore.ResolveMiniPageToCardKey(saved.Mottos, MiniCaptionMode.Alternating, targetStep) == "builtin.sutra.prajna.07",
            "T25 TryResolveMiniStepForCardKey lands directly on builtin.sutra.prajna.07 in Alternating mode");

        // 4. 校验计时任务名、工作标签、三行日志、迷你窗显示偏好与工时树数 100% 未改变！
        Check(LocalFiles.Json(saved.Mottos) == mottoJsonBefore &&
              LocalFiles.Json(diary) == diaryJsonBefore &&
              timer.TaskName == taskBefore &&
              Math.Abs(timer.Remaining(t0.AddMinutes(12)) - remBefore) < 0.001 &&
              work.TotalTicks == ticksBefore && work.TreeCount == treesBefore &&
              saved.MiniCaptionChoice == (int)MiniCaptionMode.Alternating &&
              saved.Mottos.Seconds == 11 &&
              saved.Mottos.Order == (int)MottoOrder.CurrentGroup &&
              Math.Abs(saved.MiniWidgetScale - 1.15) < 0.001 &&
              Math.Abs(saved.MiniWidgetOpacity - 0.72) < 0.001 &&
              saved.MiniWidgetNatural && saved.MiniWidgetTextFollow,
            "T25 reading/favoriting/assessing/continue-mini leaves timer task, tags, diary, work stats, and MiniWidget display prefs 100% unchanged");

        // 5. 严格共存：旧版 4 段个人图书馆命令 `read|<atlasRev>|<kind>|<key>` 返回 false 放行！
        Check(!bridge.TryHandleCommand("read|1|diary|2026-12-26", out resp, out act) && resp == null && act == null,
            "T25 4-part legacy library read command passes through unhandled (returns false)");

        // 6. 幂等去重 (session, rev, seq)、过期 rev、错误会话、超长命令拦截
        int writesBeforeDup = writes;
        Check(bridge.TryHandleCommand(contCmd, out resp, out act) &&
              (bool)AsDict(resp)["ok"] && (bool)AsDict(resp)["duplicate"] && act == null && writes == writesBeforeDup,
            "T25 duplicate (session, rev, seq) command is strictly idempotent with 0 extra disk writes");
        Check(bridge.TryHandleCommand("read|42|0|99|favorite|builtin.sutra.prajna.01|1", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "stale-rev" && writes == writesBeforeDup,
            "T25 stale rev rejected cleanly");
        Check(bridge.TryHandleCommand("read|999|4|100|favorite|builtin.sutra.prajna.01|1", out resp, out act) && resp == null,
            "T25 wrong session silently dropped");
        Check(!bridge.TryHandleCommand("read|42|4|101|select|academy|" + new string('x', 240), out resp, out act) && resp == null,
            "T25 command > 240 chars rejected");
        Check(bridge.TryHandleCommand("read|42|" + rStore.CurrentState.Revision + "|102|sync", out resp, out act) &&
              (string)AsDict(resp)["kind"] == "reading-state" && writes == writesBeforeDup,
            "T25 sync returns reading-state with 0 disk writes");
    }

    static void TestT04BackwardCompatUpgradeBackupRollbackAndFutureSchema(string root)
    {
        // 1. v1.30/v1.31 存档兼容性（含 HomeLayout、Milestones、CompanionPrefs 与占位 readingState）+ before-1.32 升级预备份
        string dir = Path.Combine(root, "t04-upgrade-v132");
        Directory.CreateDirectory(dir);
        string oldState = "{\"Version\":1,\"DraftTask\":\"v131工作\"}";
        string oldDiary = "{\"Entries\":{}}";
        string oldHome = "{" +
            "\"schemaVersion\":1,\"revision\":9," +
            "\"homeLayout\":{\"schemaVersion\":1,\"roomKey\":\"cabin-study\",\"themeKey\":\"bamboo-zen\",\"revision\":2,\"slots\":{\"deskLeft\":\"vase-celadon\"}}," +
            "\"projectMilestones\":{\"schemaVersion\":1,\"revision\":1,\"items\":[{\"id\":\"m1\",\"projectKey\":\"\",\"dateKey\":\"2026-12-01\",\"title\":\"v130节点\",\"createdUtcTicks\":100}]}," +
            "\"companionPrefs\":{\"schemaVersion\":1,\"enabled\":true,\"speciesKey\":\"orange-cat\",\"nickname\":\"老橘\",\"appearance\":\"winter-scarf\",\"mode\":\"follow\",\"wildlifeMode\":\"reduced\",\"soundEnabled\":true,\"revision\":3}," +
            "\"readingState\":{\"schemaVersion\":1,\"enabled\":true,\"dailyLimit\":9,\"futureNote\":\"KEEP_EXT_V132\"}" +
            "}";
        File.WriteAllText(Path.Combine(dir, "state.json"), oldState, LocalFiles.Utf8);
        File.WriteAllText(Path.Combine(dir, "three-lines.json"), oldDiary, LocalFiles.Utf8);
        File.WriteAllText(Path.Combine(dir, HomeStateStore.FileName), oldHome, LocalFiles.Utf8);

        var store = new HomeStateStore(dir);
        var env = store.Load();
        Check(!Directory.Exists(store.V132UpgradeSnapshot), "T04 loading does not create before-1.32 backup prematurely");
        Check(env.HomeLayout.ThemeKey == "bamboo-zen" &&
              env.ProjectMilestones.Items.Count == 1 &&
              env.CompanionPrefs.Nickname == "老橘" &&
              env.ReadingState.Prefs.DailyCap == 9 &&
              env.ReadingState.Prefs.ShanshuiStyleEnabled &&
              env.ReadingState.Prefs.DailyLimitEnabled,
            "T04 v1.30/v1.31 HomeLayout, Milestones, CompanionPrefs preserved and legacy dailyLimit=9 migrated cleanly");

        var rStore = new ReadingStore(store, env, delegate { return "2026-12-26"; });
        ReadingMutationResult mut;
        Check(rStore.UpdatePrefs(1, 0, 1, false, false, 12, new[] { 2, 5, 10, 21 }, out mut) && mut.Ok,
            "T04 explicit false shanshuiStyleEnabled/dailyLimitEnabled & custom intervals save");
        Check(Directory.Exists(store.V132UpgradeSnapshot) &&
              File.ReadAllText(Path.Combine(store.V132UpgradeSnapshot, HomeStateStore.FileName), LocalFiles.Utf8) == oldHome &&
              File.ReadAllText(Path.Combine(store.V132UpgradeSnapshot, "state.json"), LocalFiles.Utf8) == oldState &&
              File.ReadAllText(Path.Combine(store.V132UpgradeSnapshot, "three-lines.json"), LocalFiles.Utf8) == oldDiary,
            "T04 upgrade-backups/before-1.32 captures exact pre-1.32 home-state.json, state.json, and three-lines.json");

        // 重载确认 explicit false、新上限 12（不被旧 dailyLimit=9 覆写！）、自定义间隔与未知扩展字段无损保留
        var reloaded = new HomeStateStore(dir).Load();
        string savedRaw = File.ReadAllText(store.FilePath, LocalFiles.Utf8);
        Check(!reloaded.ReadingState.Prefs.ShanshuiStyleEnabled &&
              !reloaded.ReadingState.Prefs.DailyLimitEnabled &&
              reloaded.ReadingState.Prefs.DailyCap == 12 &&
              reloaded.ReadingState.Prefs.IntervalsDays.SequenceEqual(new[] { 2, 5, 10, 21 }) &&
              savedRaw.Contains("KEEP_EXT_V132") &&
              reloaded.HomeLayout.ThemeKey == "bamboo-zen" &&
              reloaded.CompanionPrefs.Nickname == "老橘",
            "T04 explicit false toggles, custom intervals, and unknown extension fields roundtrip without disturbing v1.30/v1.31");

        // 写入失败严格回滚内存与修订号，且失败不污染去重缓存
        long revBefore = rStore.CurrentState.Revision;
        int envRevBefore = env.Revision;
        string diskBefore = File.ReadAllText(store.FilePath, LocalFiles.Utf8);
        store.AtomicWriteOverride = delegate(string p, byte[] b) { return false; };
        Check(!rStore.AssessCard(1, revBefore, 50, "builtin.sutra.prajna.01", "remembered", out mut) &&
              !mut.Ok && mut.Code == "write-failed" &&
              rStore.CurrentState.Revision == revBefore &&
              env.Revision == envRevBefore &&
              rStore.CurrentState.Reviews.Count == 0 &&
              !rStore.CanUndo &&
              File.ReadAllText(store.FilePath, LocalFiles.Utf8) == diskBefore,
            "T04 write failure rolls back review, undoStack, revision, and leaves disk intact");
        store.AtomicWriteOverride = null;
        Check(rStore.AssessCard(1, revBefore, 50, "builtin.sutra.prajna.01", "remembered", out mut) &&
              mut.Ok && !mut.Duplicate && rStore.CurrentState.Revision == revBefore + 1,
            "T04 retry after write failure succeeds cleanly");
        Check(File.ReadAllText(Path.Combine(store.V132UpgradeSnapshot, HomeStateStore.FileName), LocalFiles.Utf8) == oldHome,
            "T04 before-1.32 snapshot is never overwritten by subsequent writes");

        // 2. 高版本 readingState.schemaVersion > 1 只读保护
        string futDir = Path.Combine(root, "t04-future-reading");
        Directory.CreateDirectory(futDir);
        string futRaw = "{\"schemaVersion\":1,\"readingState\":{\"schemaVersion\":2,\"revision\":5,\"futureDeck\":\"v2-deck\"}}";
        File.WriteAllText(Path.Combine(futDir, HomeStateStore.FileName), futRaw, LocalFiles.Utf8);
        var futStore = new HomeStateStore(futDir);
        var futEnv = futStore.Load();
        Check(futEnv.IsFutureSchemaReadOnly && futEnv.FutureSchemaDiagnostic().Contains("ReadingState Schema 2"),
            "T04 readingState.schemaVersion=2 activates read-only protection");

        var futRStore = new ReadingStore(futStore, futEnv, delegate { return "2026-12-26"; });
        var futBridge = new ReadingBridge(5, futRStore, false);
        Check((bool)AsDict(futBridge.BuildReadingStateMessage(1))["readOnly"], "T04 reading-state exposes readOnly=true");
        object resp; ReadingHostAction act;
        Check(futBridge.TryHandleCommand("read|5|5|2|assess|builtin.sutra.prajna.01|remembered", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "T04 assess refused under future readingState schema");
        Check(futBridge.TryHandleCommand("read|5|5|3|favorite|builtin.sutra.prajna.01|1", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "T04 favorite refused under future readingState schema");
        Check(futBridge.TryHandleCommand("read|5|5|4|prefs|0|0|10", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "readonly-schema",
            "T04 prefs refused under future readingState schema");
        Check(File.ReadAllText(futStore.FilePath, LocalFiles.Utf8) == futRaw &&
              futStore.ExportOptInJson(futEnv) == futRaw,
            "T04 future readingState disk file and opt-in export remain 100% byte-identical");
    }

    static void TestT05PrivacyCanariesSamplePhotoRevokeAndOptInBackup(string root)
    {
        const string cGrp = "CANARY_READ_GRP_901";
        const string cTitle = "CANARY_READ_TITLE_902";
        const string cL1 = "CANARY_READ_LINE1_903";
        const string cL2 = "CANARY_READ_LINE2_904";
        const string cSrc = "CANARY_READ_SRC_905";
        const string cGloss = "CANARY_READ_GLOSS_906";
        const string cEdit = "CANARY_READ_EDITED_907";
        string[] canaries = { cGrp, cTitle, cL1, cL2, cSrc, cGloss, cEdit };

        string dir = Path.Combine(root, "t05-privacy");
        var hStore = new HomeStateStore(dir);
        var env = hStore.Load();
        var rStore = new ReadingStore(hStore, env, delegate { return "2026-12-26"; });

        ReadingGroupRecord grp; string err;
        Check(rStore.CreateGroup(cGrp, out grp, out err), "T05 seed custom group canary");
        ReadingCardRecord card;
        Check(rStore.AddCustomCard(grp.GroupKey, cTitle, cL1, cL2, cSrc, "卷秘", "私藏版", "异文秘", cGloss, out card, out err),
            "T05 seed custom reading card canaries");
        ReadingCardRecord edited;
        Check(rStore.EditCard("builtin.shanshui.01", "私改竹里馆", cEdit, "深林人不知，明月来相照。", "", "", "", "", "", "", out edited, out err),
            "T05 seed user-edited builtin canary");
        ReadingMutationResult mRes;
        Check(rStore.ToggleFavoriteNative(card.CardKey, true, out mRes) && mRes.Ok, "T05 favorite canary card");
        Check(rStore.AssessCard(1, rStore.CurrentState.Revision, 1, card.CardKey, "remembered", out mRes) && mRes.Ok,
            "T05 assess canary card");

        var state = new SavedState();
        state.Notebook.Enabled = true;
        var book = state.EnsureProjectBook();
        long awake = 0;
        var work = new WorkStatistics(state.Work, TimeZoneInfo.Utc, delegate { return awake; });
        var timer = new TimerEngine(work, state.Notebook);
        DateTime t = new DateTime(2026, 12, 26, 9, 0, 0, DateTimeKind.Utc);
        timer.StartCountdown(25 * 60000.0, "休息", t, "论文核对");
        awake += 25 * TimeSpan.TicksPerMinute;
        timer.Tick(t.AddMinutes(25));
        var diary = new DiaryBook();
        diary.Entries["2026-12-26"] = new DiaryEntry { Best = "完成测试", Priority = "验证隐私边界" };

        // 1. CloudData（公开与私密）零泄露
        var cloudPublic = CloudData.Capture(state, diary, false);
        var cloudPrivate = CloudData.Capture(state, diary, true);
        Check(!HomePrivacyGuard.ContainsCloudLeak(cloudPublic, env, book, canaries) &&
              !CloudData.ContainsHomeExtensionLeak(cloudPublic, env, book),
            "T05 CloudData public capture leaks zero custom reading cards/reviews");
        Check(!HomePrivacyGuard.ContainsCloudLeak(cloudPrivate, env, book, canaries) &&
              !CloudData.ContainsHomeExtensionLeak(cloudPrivate, env, book),
            "T05 CloudData private capture leaks zero custom reading cards/reviews");

        // 2. DigestFacts / MimoClient 零泄露
        var facts = DigestFacts.Build(work, state.Notebook, new ReportPeriod(ReportKind.Day, t.Date), new DateTimeOffset(t.AddHours(2)), false);
        Check(!MimoClient.ContainsForbiddenHomeData(facts.Text, env, book) &&
              !HomePrivacyGuard.ContainsAnyLeak(facts.Text, env, book, canaries),
            "T05 DigestFacts / MimoClient leaks zero custom reading cards/reviews");

        // 3. 默认 DataTransfer 导出（includeLocalExtensions=false）零泄露
        string defaultZip = Path.Combine(root, "t05-default.zip");
        var defaultPrev = DataTransfer.ExportPackage(defaultZip, state, diary, false, null, false);
        Check(!defaultPrev.IncludesLocalExtensions, "T05 default DataTransfer excludes home-state.json");
        using (var fs = new FileStream(defaultZip, FileMode.Open, FileAccess.Read, FileShare.Read))
        using (var arc = new ZipArchive(fs, ZipArchiveMode.Read))
        {
            foreach (var entry in arc.Entries)
            {
                using (var sr = new StreamReader(entry.Open(), LocalFiles.Utf8))
                {
                    string body = sr.ReadToEnd();
                    Check(!HomePrivacyGuard.ContainsAnyLeak(body, env, book, canaries),
                        "T05 default ZIP entry " + entry.FullName + " leaks zero reading canaries");
                }
            }
        }

        // 4. 示例模式、拍照脱敏与 reading-revoke 严格隔离
        var sampleBridge = ReadingBridge.CreateSample(70, rStore);
        string sampleJson = Serialize(sampleBridge.BuildReadingStateMessage(1));
        Check(sampleJson.Contains("\"sampleMode\":true") &&
              !HomePrivacyGuard.ContainsSensitiveDataLeak(sampleJson, env, null, canaries) &&
              !sampleJson.Contains(card.CardKey) &&
              !sampleJson.Contains("\"favorite\":true"),
            "T05 sampleMode reading-state leaks zero custom cards, user edits, favorites, or reviews");

        object resp; ReadingHostAction act;
        Check(sampleBridge.TryHandleCommand("read|70|0|2|select|pavilion|builtin.sutra.prajna.02", out resp, out act) &&
              (bool)AsDict(resp)["ok"] && !Serialize(resp).Contains(cL1),
            "T05 sampleMode allows safe built-in pavilion browsing");
        Check(sampleBridge.TryHandleCommand("read|70|0|3|assess|builtin.sutra.prajna.02|remembered", out resp, out act) &&
              !(bool)AsDict(resp)["ok"] && (string)AsDict(resp)["code"] == "sample-mode",
            "T05 sampleMode refuses assess persistence");

        var liveBridge = new ReadingBridge(71, rStore, false);
        string photoJson = Serialize(liveBridge.BuildPhotoSafeStateMessage(4));
        Check(photoJson.Contains("\"photoMasked\":true") &&
              !HomePrivacyGuard.ContainsSensitiveDataLeak(photoJson, env, null, canaries) &&
              !photoJson.Contains(card.CardKey) &&
              !photoJson.Contains("\"favorite\":true"),
            "T05 photo-safe reading-state strips all custom cards, user edits, favorites, and reviews");

        string revokeJson = Serialize(liveBridge.BuildRevokeMessage("photo"));
        Check(revokeJson.Contains("\"kind\":\"reading-revoke\"") &&
              revokeJson.Contains("\"clearCustomCards\":true") &&
              revokeJson.Contains("\"clearReviews\":true") &&
              revokeJson.Contains("\"clearFavorites\":true"),
            "T05 reading-revoke instructs immediate clear of custom cards, favorites, and reviews");

        // 5. 显式勾选本机备份导出（includeLocalExtensions=true）+ 导入无损还原全部书院阅读数据
        string optInZip = Path.Combine(root, "t05-optin.zip");
        var optInPrev = DataTransfer.ExportPackage(optInZip, state, diary, false, null, false, dir, true);
        Check(optInPrev.IncludesLocalExtensions && !String.IsNullOrEmpty(optInPrev.ValidatedHomeJson),
            "T05 opt-in DataTransfer exports home-state.json");
        var optInInsp = DataTransfer.InspectPackage(optInZip);
        string restoredDir = Path.Combine(root, "t05-restored");
        DataTransfer.ApplyPackage(optInInsp, restoredDir);

        var restoredEnv = new HomeStateStore(restoredDir).Load();
        var restoredRStore = new ReadingStore(new HomeStateStore(restoredDir), restoredEnv, delegate { return "2026-12-26"; });
        var restoredCard = restoredRStore.FindResolvedCard(card.CardKey);
        var restoredEdit = restoredRStore.FindResolvedCard("builtin.shanshui.01");
        Check(restoredCard != null &&
              restoredCard.GroupName == cGrp &&
              restoredCard.Title == cTitle &&
              restoredCard.Line1 == cL1 &&
              restoredCard.Line2 == cL2 &&
              restoredCard.SourceBook == cSrc &&
              restoredCard.GlossNote == cGloss &&
              restoredCard.Favorite &&
              restoredCard.Review.ReviewCount == 1 &&
              restoredCard.Review.NextDueDateKey == "2026-12-27" &&
              restoredEdit != null && restoredEdit.UserEdited && restoredEdit.Line1 == cEdit,
            "T05 opt-in local backup & restore preserves custom reading cards, user edits, favorites, and review schedule losslessly");
    }
}
