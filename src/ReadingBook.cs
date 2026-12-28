// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;

namespace Forestime
{
    // 本地日历日期运算与间隔复习算法（防跨午夜、防夏令时/跨时区偏移、防向后调表异常）。
    public static class ReadingDateMath
    {
        public static string TodayDateKey(DateTime utcNow, TimeZoneInfo zone)
        {
            DateTime utc = utcNow.Kind == DateTimeKind.Utc ? utcNow : utcNow.ToUniversalTime();
            TimeZoneInfo tz = zone ?? TimeZoneInfo.Local;
            DateTime local = TimeZoneInfo.ConvertTimeFromUtc(utc, tz);
            return LocalFiles.Day(local.Date);
        }

        public static string AddDays(string dateKey, int days)
        {
            DateTime dt;
            if (!DateTime.TryParseExact(dateKey ?? "", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out dt))
                throw new ArgumentException("日期格式须为 YYYY-MM-DD。");
            return LocalFiles.Day(dt.AddDays(days));
        }

        public static bool IsDueOnOrBefore(string dueDateKey, string todayDateKey)
        {
            if (!LocalFiles.IsDay(dueDateKey) || !LocalFiles.IsDay(todayDateKey)) return false;
            return String.CompareOrdinal(dueDateKey, todayDateKey) <= 0;
        }

        public static int NextRememberedIntervalDays(int previousIntervalDays, string previousChoice, IList<int> configuredIntervals)
        {
            var intervals = ReadingPrefs.NormalizeIntervals(configuredIntervals);
            if (previousIntervalDays <= 0 || !String.Equals(previousChoice, "remembered", StringComparison.Ordinal))
                return intervals[0];
            for (int i = 0; i < intervals.Count; i++)
            {
                if (intervals[i] > previousIntervalDays)
                    return intervals[i];
            }
            return intervals[intervals.Count - 1];
        }
    }

    // 经核对可复查底本的内置经典卡片定义（只读规范库；严禁覆盖用户改写）。
    public sealed class BuiltinReadingCard
    {
        public readonly string CardKey;
        public readonly int TextVersion;
        public readonly string GroupKey;
        public readonly string GroupName;
        public readonly int GroupOrder;
        public readonly int CardOrder;
        public readonly string Title;
        public readonly string Line1;
        public readonly string Line2;
        public readonly string SourceBook;
        public readonly string JuanChapter;
        public readonly string Edition;
        public readonly string VariantNote;
        public readonly string GlossNote;

        public BuiltinReadingCard(
            string cardKey,
            int textVersion,
            string groupKey,
            string groupName,
            int groupOrder,
            int cardOrder,
            string title,
            string line1,
            string line2,
            string sourceBook,
            string juanChapter,
            string edition,
            string variantNote,
            string glossNote)
        {
            CardKey = cardKey;
            TextVersion = textVersion;
            GroupKey = groupKey;
            GroupName = groupName;
            GroupOrder = groupOrder;
            CardOrder = cardOrder;
            Title = title;
            Line1 = line1;
            Line2 = line2;
            SourceBook = sourceBook;
            JuanChapter = juanChapter;
            Edition = edition;
            VariantNote = variantNote ?? "";
            GlossNote = glossNote ?? "";
        }
    }

    public sealed class BuiltinReadingGroup
    {
        public readonly string GroupKey;
        public readonly string GroupName;
        public readonly int Order;

        public BuiltinReadingGroup(string groupKey, string groupName, int order)
        {
            GroupKey = groupKey;
            GroupName = groupName;
            Order = order;
        }
    }

    // v1.32 R03 可追溯内置经典库：
    // 1. 完整保留既有《坛经》两组偈颂（各自独立分组与顺序，与 MottoPlayback.cs 逐字一致）；
    // 2. 完整保留既有阳明选读 13 卡（与 YangmingReadings.cs 逐字一致）；
    // 3. 增补 4 首经底本/卷次/版本核对的山水清读经典；
    // 4. 严格区分原文（line1/line2）、版本底本（sourceBook/juanChapter/edition）、异文说明（variantNote）与现代释义（glossNote）。
    public static class ReadingCatalog
    {
        public const string GroupPrajna = "builtin.sutra.prajna";
        public const string GroupQuestions = "builtin.sutra.questions";
        public const string GroupYangming = "builtin.yangming";
        public const string GroupShanshui = "builtin.shanshui";

        public const string GroupPrajnaName = "坛经无相颂 · 般若品";
        public const string GroupQuestionsName = "坛经无相颂 · 疑问品";
        public const string GroupYangmingName = "阳明选读 · 传习录与年谱";
        public const string GroupShanshuiName = "山林清读 · 经典偶得";

        const string SutraBook = "《六祖大师法宝坛经》";
        const string SutraPrajnaJuan = "卷一 · 般若品第二 · 无相颂";
        const string SutraPrajnaEdition = "CBETA 宗宝本（T48 no. 2008，lgT48p0351b1401，简体现代标点）";
        const string SutraQuestionsJuan = "卷一 · 疑问品第三 · 无相颂";
        const string SutraQuestionsEdition = "CBETA 宗宝本（T48 no. 2008，lgT48p0352b2801，简体现代标点）";

        const string ChuanxiluBook = "《传习录》";
        const string QuanshuBook = "《王文成公全书》";
        const string YangmingEdition = "《王文成公全书》本（简体现代标点）";

        public static readonly BuiltinReadingGroup[] BuiltinGroups =
        {
            new BuiltinReadingGroup(GroupPrajna, GroupPrajnaName, 0),
            new BuiltinReadingGroup(GroupQuestions, GroupQuestionsName, 1),
            new BuiltinReadingGroup(GroupYangming, GroupYangmingName, 2),
            new BuiltinReadingGroup(GroupShanshui, GroupShanshuiName, 3)
        };

        public static readonly BuiltinReadingCard[] BuiltinCards =
        {
            // ===== 组一：坛经无相颂 · 般若品（15 卡 / 30 行，与 SutraMottos.Prajna 逐字一致）=====
            new BuiltinReadingCard(
                "builtin.sutra.prajna.01", 1, GroupPrajna, GroupPrajnaName, 0, 0,
                "般若品无相颂 · 其一",
                "说通及心通，如日处虚空。",
                "唯传见性法，出世破邪宗。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "言教通达且心领自性，犹如明朗日光映照虚空；此法直指明心见性，用以破除执相偏见。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.02", 1, GroupPrajna, GroupPrajnaName, 0, 1,
                "般若品无相颂 · 其二",
                "法即无顿渐，迷悟有迟疾。",
                "只此见性门，愚人不可悉。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "真法本身无所谓顿渐之分，只在修学者迷悟快慢有别；此见性法门微细，执迷者难以尽解。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.03", 1, GroupPrajna, GroupPrajnaName, 0, 2,
                "般若品无相颂 · 其三",
                "说即虽万般，合理还归一。",
                "烦恼暗宅中，常须生慧日。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "方便言说虽有千端万绪，归于实理仍是一味；身处烦恼幽暗之时，须常生清明智慧之光。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.04", 1, GroupPrajna, GroupPrajnaName, 0, 3,
                "般若品无相颂 · 其四",
                "邪来烦恼至，正来烦恼除。",
                "邪正俱不用，清净至无余。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "偏执生起则烦恼随之而至，正见现前则烦恼消融；若连对立分别亦不执著，便入澄明清净之境。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.05", 1, GroupPrajna, GroupPrajnaName, 0, 4,
                "般若品无相颂 · 其五",
                "菩提本自性，起心即是妄。",
                "净心在妄中，但正无三障。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "觉悟本具于自心本性，刻意起念造作反成妄想；清净心本不离尘劳妄念，心念端正则不为业障所蔽。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.06", 1, GroupPrajna, GroupPrajnaName, 0, 5,
                "般若品无相颂 · 其六",
                "世人若修道，一切尽不妨。",
                "常自见己过，与道即相当。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "常人若真心修身求道，日常诸事本不相碍；能够时常反省自身过失，便与大道相应。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.07", 1, GroupPrajna, GroupPrajnaName, 0, 6,
                "般若品无相颂 · 其七",
                "色类自有道，各不相妨恼。",
                "离道别觅道，终身不见道。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "万物各具其自然之理，彼此本不相妨扰；若离开眼前日用而另向外苦觅，终身难以见道。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.08", 1, GroupPrajna, GroupPrajnaName, 0, 7,
                "般若品无相颂 · 其八",
                "波波度一生，到头还自懊。",
                "欲得见真道，行正即是道。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "部分流传本及程序旧版作「到头还自怜」，本处依 CBETA 宗宝本 T48n2008 校作「到头还自懊」。",
                "若奔忙逐外虚度一生，终究只剩追悔懊恼；欲求真道，踏实端正行事即是道本身。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.09", 1, GroupPrajna, GroupPrajnaName, 0, 8,
                "般若品无相颂 · 其九",
                "自若无道心，暗行不见道。",
                "若真修道人，不见世间过。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "部分流传本及程序旧版作「闲行不见道」，本处依 CBETA 宗宝本 T48n2008 校作「暗行不见道」。",
                "自身若无清明求道之心，犹如暗夜盲行难以见道；真正修心之人专务自省，不以苛责世人过失为务。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.10", 1, GroupPrajna, GroupPrajnaName, 0, 9,
                "般若品无相颂 · 其十",
                "若见他人非，自非却是左。",
                "他非我不非，我非自有过。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "若总盯着他人的过错，自己反倒先陷入偏颇；他人有过我不必苛责，己心生非才是真过失。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.11", 1, GroupPrajna, GroupPrajnaName, 0, 10,
                "般若品无相颂 · 其十一",
                "但自却非心，打除烦恼破。",
                "憎爱不关心，长伸两脚卧。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "只要卸下好挑是非之心，缠绕的烦恼便自然瓦解；不为怨憎贪爱牵动心神，便能坦然安睡。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.12", 1, GroupPrajna, GroupPrajnaName, 0, 11,
                "般若品无相颂 · 其十二",
                "欲拟化他人，自须有方便。",
                "勿令彼有疑，即是自性现。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "想要启发助益他人，自身须具善巧分寸；使对方澄明无惑而不生疑惧，便是清净自性的流露。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.13", 1, GroupPrajna, GroupPrajnaName, 0, 12,
                "般若品无相颂 · 其十三",
                "佛法在世间，不离世间觉。",
                "离世觅菩提，恰如求兔角。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "觉悟之道就在日常世间之中，并非脱离生活另觅高玄；若弃离现实去寻觉悟，好比在兔子头上找角。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.14", 1, GroupPrajna, GroupPrajnaName, 0, 13,
                "般若品无相颂 · 其十四",
                "正见名出世，邪见是世间。",
                "邪正尽打却，菩提性宛然。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "澄明正见即称超脱，迷执邪见即落尘俗；待正邪二元执念都放下时，本然觉性清晰显现。"),
            new BuiltinReadingCard(
                "builtin.sutra.prajna.15", 1, GroupPrajna, GroupPrajnaName, 0, 14,
                "般若品无相颂 · 其十五",
                "此颂是顿教，亦名大法船。",
                "迷闻经累劫，悟则刹那间。",
                SutraBook, SutraPrajnaJuan, SutraPrajnaEdition,
                "",
                "此无相颂直示顿悟之旨，如渡人过岸之大船；执迷时虽听闻累世犹茫然，一旦契悟只在刹那之间。"),

            // ===== 组二：坛经无相颂 · 疑问品（5 卡 / 9 行，保留独立分组与原顺序）=====
            new BuiltinReadingCard(
                "builtin.sutra.questions.01", 1, GroupQuestions, GroupQuestionsName, 1, 0,
                "疑问品无相颂 · 其一",
                "心平何劳持戒，行直何用修禅。",
                "恩则孝养父母，义则上下相怜。",
                SutraBook, SutraQuestionsJuan, SutraQuestionsEdition,
                "敦煌写本系统此颂位置与句序略有出入，本处全依 CBETA 宗宝本 T48n2008。",
                "内心平和端正本已合于戒律与禅定真义；在伦常日用中知恩孝亲、上下互恤即是修行。"),
            new BuiltinReadingCard(
                "builtin.sutra.questions.02", 1, GroupQuestions, GroupQuestionsName, 1, 1,
                "疑问品无相颂 · 其二",
                "让则尊卑和睦，忍则众恶无喧。",
                "若能钻木出火，淤泥定生红莲。",
                SutraBook, SutraQuestionsJuan, SutraQuestionsEdition,
                "「淤泥」宗宝本原作「瘀泥」，今按简体通行规范作「淤泥」，义同。",
                "谦让可令长幼和睦，包容可止息纷争；正如锲而不舍钻木能生火，红莲亦自尘泥中挺然盛开。"),
            new BuiltinReadingCard(
                "builtin.sutra.questions.03", 1, GroupQuestions, GroupQuestionsName, 1, 2,
                "疑问品无相颂 · 其三",
                "苦口的是良药，逆耳必是忠言。",
                "改过必生智慧，护短心内非贤。",
                SutraBook, SutraQuestionsJuan, SutraQuestionsEdition,
                "",
                "良药常苦口，逆耳多忠言；勇于改过自能增长明智，一味掩饰护短则难成贤德。"),
            new BuiltinReadingCard(
                "builtin.sutra.questions.04", 1, GroupQuestions, GroupQuestionsName, 1, 3,
                "疑问品无相颂 · 其四",
                "日用常行饶益，成道非由施钱。",
                "菩提只向心觅，何劳向外求玄。",
                SutraBook, SutraQuestionsJuan, SutraQuestionsEdition,
                "",
                "日常言行常存利他之心，修道不单在于钱财布施；觉悟只须向内反观自心，不必向外追逐玄虚。"),
            new BuiltinReadingCard(
                "builtin.sutra.questions.05", 1, GroupQuestions, GroupQuestionsName, 1, 4,
                "疑问品无相颂 · 其五",
                "听说依此修行，",
                "西方只在目前。",
                SutraBook, SutraQuestionsJuan, SutraQuestionsEdition,
                "原颂共九联，此为末联独句；迷你窗双行轮播末页循环衔接首联，书院单卡依句中逗号人工断为两行以便遮句回想，原字与标点不改。",
                "听闻此颂后若能依之踏实躬行，清净自在之境就在当下眼前。"),

            // ===== 组三：阳明选读 · 传习录与年谱（13 卡，与 YangmingReadings.cs 逐字一致）=====
            new BuiltinReadingCard(
                "builtin.yangming.01", 1, GroupYangming, GroupYangmingName, 2, 0,
                "知行合一 · 未知",
                "未有知而不行者，",
                "知而不行，只是未知。",
                ChuanxiluBook, "卷上 · 徐爱录", YangmingEdition,
                "",
                "真正的认识必然落实于行动；口称知晓却全不践行，本质上仍未真知。"),
            new BuiltinReadingCard(
                "builtin.yangming.02", 1, GroupYangming, GroupYangmingName, 2, 1,
                "持志如心痛",
                "持志如心痛。一心在痛上，",
                "岂有工夫说闲话，管闲事？",
                ChuanxiluBook, "卷上 · 陆澄录", YangmingEdition,
                "常见通行简注本及程序旧版作「功夫」，《王文成公全书》本作「工夫」，本处依《全书》本。",
                "持守志向好比心口剧痛，全副心力专注其上，自然无暇分心于闲谈琐事。"),
            new BuiltinReadingCard(
                "builtin.yangming.03", 1, GroupYangming, GroupYangmingName, 2, 2,
                "天泉四句教 · 上半",
                "无善无恶是心之体，",
                "有善有恶是意之动。",
                ChuanxiluBook, "卷下 · 钱德洪录（四句教上半）", YangmingEdition,
                "《传习录》卷下明刻原文作「无善无恶心之体，有善有恶意之动」，通行引录常补「是」字作七言句，本处沿用既有选读录文。",
                "心之本然湛然至善、超于相对名相；及至念头发动处，便生善恶之分。"),
            new BuiltinReadingCard(
                "builtin.yangming.04", 1, GroupYangming, GroupYangmingName, 2, 3,
                "天泉四句教 · 下半",
                "知善知恶是良知，",
                "为善去恶是格物。",
                ChuanxiluBook, "卷下 · 钱德洪录（四句教下半）", YangmingEdition,
                "与上一卡合称「四句教」，记嘉靖六年丁亥九月天泉桥答王畿、钱德洪问。",
                "明辨善恶的本心自觉即是良知，落实于行善除弊即是格物功夫。"),
            new BuiltinReadingCard(
                "builtin.yangming.05", 1, GroupYangming, GroupYangmingName, 2, 4,
                "乐是心之本体",
                "乐是心之本体，虽不同于七情之乐，",
                "而亦不外于七情之乐。",
                ChuanxiluBook, "卷中 · 答陆原静书（节选）", YangmingEdition,
                "",
                "从容愉悦本是心灵本体的自然气象，既不等同于一时感官喜怒，也不脱离日常人情而孤立存在。"),
            new BuiltinReadingCard(
                "builtin.yangming.06", 1, GroupYangming, GroupYangmingName, 2, 5,
                "反身而诚",
                "但一念开明，反身而诚，",
                "则即此而在矣。",
                ChuanxiluBook, "卷中 · 答陆原静书（同段后文）", YangmingEdition,
                "承接前卡「乐是心之本体」同段下文。",
                "只要一念澄明觉醒、反求诸己而真诚不欺，自在真乐便在当下显现。"),
            new BuiltinReadingCard(
                "builtin.yangming.07", 1, GroupYangming, GroupYangmingName, 2, 6,
                "龙场悟道 · 吾性自足",
                "始知圣人之道，吾性自足，",
                "向之求理于事物者误也。",
                QuanshuBook, "卷三十二 · 年谱一（正德三年戊辰 · 龙场悟道）", "明隆庆谢廷杰刻《王文成公全书》本系统（简体现代标点）",
                "此句出《年谱》而非《传习录》正文；旧版曾单列分组，现并入阳明选读组并保留独立出处。",
                "龙场困顿中忽有所悟：圣贤之道本自具足于人心本性，从前只向外在事物逐一求理是走了弯路。"),
            new BuiltinReadingCard(
                "builtin.yangming.08", 1, GroupYangming, GroupYangmingName, 2, 7,
                "知行始成",
                "知是行之始，",
                "行是知之成。",
                ChuanxiluBook, "卷上 · 徐爱录", YangmingEdition,
                "",
                "真知开启实践的方向，笃行完成认知的验证，知与行本为一事之两端。"),
            new BuiltinReadingCard(
                "builtin.yangming.09", 1, GroupYangming, GroupYangmingName, 2, 8,
                "事上磨练",
                "人须在事上磨，方立得住，",
                "方能静亦定，动亦定。",
                ChuanxiluBook, "卷上 · 陆澄录", YangmingEdition,
                "",
                "修养必须在具体事务中历练打磨才能站稳脚跟，如此无论静处还是应事皆能保持定力。"),
            new BuiltinReadingCard(
                "builtin.yangming.10", 1, GroupYangming, GroupYangmingName, 2, 9,
                "立志如种树",
                "立志用功，",
                "如种树然。",
                ChuanxiluBook, "卷上 · 陆澄录（节选）", YangmingEdition,
                "原文下文继言「方其根芽，犹未有干……只管培壅灌溉，勿忘勿助」。",
                "确立志向、持续用功就像栽种树木一样，须按节候厚植根基、循序培护，不可急功拔苗。"),
            new BuiltinReadingCard(
                "builtin.yangming.11", 1, GroupYangming, GroupYangmingName, 2, 10,
                "省察与存养",
                "省察是有事时存养，",
                "存养是无事时省察。",
                ChuanxiluBook, "卷上 · 陆澄录", YangmingEdition,
                "",
                "动静功夫本是一贯：应事之际的觉察纠偏即是存养，平居无事时的涵养守静即是省察。"),
            new BuiltinReadingCard(
                "builtin.yangming.12", 1, GroupYangming, GroupYangmingName, 2, 11,
                "真切笃实 · 明觉精察",
                "知之真切笃实处即是行，",
                "行之明觉精察处即是知。",
                ChuanxiluBook, "卷中 · 答顾东桥书", YangmingEdition,
                "",
                "认知到了真切踏实处便已是行，行动到了明晰觉察处便已是知，知行功夫原不可割裂。"),
            new BuiltinReadingCard(
                "builtin.yangming.13", 1, GroupYangming, GroupYangmingName, 2, 12,
                "见善即迁 · 有过即改",
                "此心真切，见善即迁，",
                "有过即改，方是真切工夫。",
                ChuanxiluBook, "卷上 · 薛侃录", YangmingEdition,
                "",
                "发心真诚恳切，见到善法立刻效法迁进，察觉过错即刻改正，这才是踏实受用的真功夫。"),

            // ===== 组四：山林清读 · 经典偶得（4 首经底本与异文核对的山水清读经典）=====
            new BuiltinReadingCard(
                "builtin.shanshui.01", 1, GroupShanshui, GroupShanshuiName, 3, 0,
                "竹里馆",
                "独坐幽篁里，弹琴复长啸。",
                "深林人不知，明月来相照。",
                "《王右丞集笺注》", "卷十三 · 辋川集 · 竹里馆", "清赵殿成笺注本（简体现代标点）",
                "「独坐」明刻部分本作「闲坐」；《全唐诗》卷一百二十八收录同此。",
                "独自静坐于幽深竹林之中弹琴长啸，深林虽无人知晓，唯有明月清光静静相照。"),
            new BuiltinReadingCard(
                "builtin.shanshui.02", 1, GroupShanshui, GroupShanshuiName, 3, 1,
                "终南别业（节选）",
                "行到水穷处，坐看云起时。",
                "偶然值林叟，谈笑无还期。",
                "《王右丞集笺注》", "卷三 · 终南别业（后四句节选）", "清赵殿成笺注本（简体现代标点）",
                "篇题又作〈初至山中〉、〈入山寄城中故人〉；「坐看」一作「卧看」，「林叟」一作「邻叟」。",
                "漫步至溪水尽头，索性坐观山间云雾生起；偶遇林中老翁，相谈甚欢而忘却归期。"),
            new BuiltinReadingCard(
                "builtin.shanshui.03", 1, GroupShanshui, GroupShanshuiName, 3, 2,
                "观书有感二首 · 其一",
                "半亩方塘一鉴开，天光云影共徘徊。",
                "问渠那得清如许？为有源头活水来。",
                "《晦庵先生朱文公文集》", "卷二 · 观书有感二首 · 其一", "四部丛刊影明嘉靖本系统（简体现代标点）",
                "「那得」通行白话选本或改作「哪得」，底本原作「那得」（读若 nǎ，疑问代词）。",
                "以方塘明镜喻澄澈心境，以源头活水喻持续读书明理方能常保清明。"),
            new BuiltinReadingCard(
                "builtin.shanshui.04", 1, GroupShanshui, GroupShanshuiName, 3, 3,
                "饮酒二十首 · 其五（节选）",
                "采菊东篱下，悠然见南山。",
                "山气日夕佳，飞鸟相与还。",
                "《陶渊明集》", "卷三 · 饮酒二十首 · 其五（中四句节选）", "逯钦立校注本据宋刻递修本（简体现代标点）",
                "「悠然见南山」苏轼《东坡题跋》辨「见」字为无意偶见，异于俗本作「望南山」。",
                "东篱采菊时不经意抬眼望见南山，黄昏山岚清润宜人，倦鸟结伴归巢。")
        };

        public static bool IsValidSurface(string surface)
        {
            return surface == "pavilion" || surface == "academy";
        }

        public static bool IsValidAssessChoice(string choice)
        {
            return choice == "remembered" || choice == "again-today" || choice == "again-tomorrow";
        }

        public static bool IsBuiltinGroupKey(string groupKey)
        {
            for (int i = 0; i < BuiltinGroups.Length; i++)
                if (String.Equals(BuiltinGroups[i].GroupKey, groupKey, StringComparison.Ordinal))
                    return true;
            return false;
        }

        public static BuiltinReadingGroup FindBuiltinGroup(string groupKey)
        {
            for (int i = 0; i < BuiltinGroups.Length; i++)
                if (String.Equals(BuiltinGroups[i].GroupKey, groupKey, StringComparison.Ordinal))
                    return BuiltinGroups[i];
            return null;
        }

        public static string ValidateSingleLine(string raw, int maxLen, string fieldLabel, bool required)
        {
            string trimmed = raw == null ? "" : raw.Trim();
            if (required && trimmed.Length == 0)
                throw new ArgumentException(fieldLabel + "不能为空。");
            for (int i = 0; i < trimmed.Length; i++)
            {
                char ch = trimmed[i];
                if (ch < 0x20 || ch == 0x7F)
                    throw new ArgumentException(fieldLabel + "不能包含控制字符或换行。");
            }
            if (trimmed.Length > maxLen)
                throw new ArgumentException(fieldLabel + "最多 " + maxLen + " 个字符。");
            return trimmed;
        }

        public static object BuildCatalogPayload()
        {
            return new
            {
                defaultIntervalsDays = (int[])ReadingPrefs.DefaultIntervalsDays.Clone(),
                minDailyCap = ReadingPrefs.MinDailyCap,
                maxDailyCap = ReadingPrefs.MaxDailyCap,
                choices = new[] { "remembered", "again-today", "again-tomorrow" },
                surfaces = new[] { "pavilion", "academy" }
            };
        }
    }

    public sealed class ResolvedReadingReview
    {
        public string LastReviewedDateKey = "";
        public string NextDueDateKey = "";
        public int IntervalDays;
        public int ReviewCount;
        public string LastChoice = "";
        public bool DueToday;
        public bool InSessionAgain;

        public object ToPayloadObject()
        {
            return new
            {
                lastReviewedDateKey = LastReviewedDateKey ?? "",
                nextDueDateKey = NextDueDateKey ?? "",
                intervalDays = IntervalDays,
                reviewCount = ReviewCount,
                lastChoice = LastChoice ?? "",
                dueToday = DueToday,
                inSessionAgain = InSessionAgain
            };
        }
    }

    public sealed class ResolvedReadingCard
    {
        public string CardKey = "";
        public int TextVersion = 1;
        public string GroupKey = "";
        public string GroupName = "";
        public string Title = "";
        public string Line1 = "";
        public string Line2 = "";
        public string SourceBook = "";
        public string JuanChapter = "";
        public string Edition = "";
        public string VariantNote = "";
        public string GlossNote = "";
        public bool IsBuiltin;
        public bool UserEdited;
        public bool Favorite;
        public int SortOrder;
        public ResolvedReadingReview Review = new ResolvedReadingReview();

        public object ToPayloadObject()
        {
            return new
            {
                cardKey = CardKey ?? "",
                textVersion = TextVersion,
                groupKey = GroupKey ?? "",
                groupName = GroupName ?? "",
                title = Title ?? "",
                line1 = Line1 ?? "",
                line2 = Line2 ?? "",
                sourceBook = SourceBook ?? "",
                juanChapter = JuanChapter ?? "",
                edition = Edition ?? "",
                variantNote = VariantNote ?? "",
                glossNote = GlossNote ?? "",
                isBuiltin = IsBuiltin,
                userEdited = UserEdited,
                favorite = Favorite,
                review = (Review ?? new ResolvedReadingReview()).ToPayloadObject()
            };
        }
    }

    public sealed class ResolvedReadingGroup
    {
        public string GroupKey = "";
        public string GroupName = "";
        public bool IsBuiltin;
        public int Order;
        public int CardCount;
        public int FavoriteCount;
        public int DueCount;

        public object ToPayloadObject()
        {
            return new
            {
                groupKey = GroupKey ?? "",
                groupName = GroupName ?? "",
                isBuiltin = IsBuiltin,
                order = Order,
                cardCount = CardCount,
                favoriteCount = FavoriteCount,
                dueCount = DueCount
            };
        }
    }

    public sealed class ReadingDailySummary
    {
        public string TodayDateKey = "";
        public int ReviewedTodayCount;
        public int DailyCap = ReadingPrefs.DefaultDailyCap;
        public bool DailyLimitEnabled = true;
        public int RemainingToday;
        public bool CapReached;
        public int DueCount;
        public int InSessionAgainCount;

        public object ToPayloadObject()
        {
            return new
            {
                todayDateKey = TodayDateKey ?? "",
                reviewedTodayCount = ReviewedTodayCount,
                dailyCap = DailyCap,
                dailyLimitEnabled = DailyLimitEnabled,
                remainingToday = RemainingToday,
                capReached = CapReached,
                dueCount = DueCount,
                inSessionAgainCount = InSessionAgainCount
            };
        }
    }

    public sealed class ReadingMutationResult
    {
        public bool Ok;
        public bool Duplicate;
        public bool ReadOnly;
        public string Op = "";
        public string Code = "";
        public string Message = "";
        public long Revision;
        public string UndoneCardKey = "";
        public string AffectedCardKey = "";
        public ResolvedReadingCard UpdatedCard;
    }

    // 书院阅读与间隔记忆存储：
    // - 稳定 cardKey/groupKey，绝不以数组下标或正文哈希错并重复卡；
    // - 内置更新绝不覆盖 userEdited 卡片；
    // - 删除自定义卡彻底物理清除，零残留泄露；
    // - 仅显式自评更新 reviews，支持 1 步撤回、跨午夜/时区安全日期排期与每日上限开关；
    // - (session, rev, seq) 幂等去重、原子写盘与失败严格回滚。
    public sealed class ReadingStore
    {
        const int MaxDedupeEntries = 256;
        const string MottoGroupPrefix = "motto.grp.";
        const string MottoCardPrefix = "motto.card.";
        const string UserGroupPrefix = "user.grp.";
        const string UserCardPrefix = "user.card.";

        readonly HomeStateStore store;
        readonly LocalExtensionEnvelope envelope;
        readonly Func<string> todayProvider;
        readonly BuiltinReadingCard[] builtinCatalog;
        readonly ReadingState readOnlyFallback = new ReadingState();
        readonly Dictionary<string, ReadingMutationResult> dedupeMap = new Dictionary<string, ReadingMutationResult>(StringComparer.Ordinal);
        readonly Queue<string> dedupeOrder = new Queue<string>();

        public HomeStateStore BackingStore { get { return store; } }
        public LocalExtensionEnvelope Envelope { get { return envelope; } }
        public bool IsReadOnly { get { return envelope.IsFutureSchemaReadOnly; } }
        public string ReadOnlyReason { get { return envelope.FutureSchemaDiagnostic(); } }

        public ReadingState CurrentState
        {
            get
            {
                if (envelope.ReadingState != null) return envelope.ReadingState;
                if (envelope.IsFutureSchemaReadOnly) return readOnlyFallback;
                var created = envelope.EnsureReadingState();
                created.Normalize();
                return created;
            }
        }

        public bool CanUndo
        {
            get
            {
                if (envelope.IsFutureSchemaReadOnly) return false;
                var st = envelope.ReadingState;
                return st != null && st.UndoStack != null && st.UndoStack.Count > 0;
            }
        }

        public ReadingStore(
            HomeStateStore store,
            LocalExtensionEnvelope envelope,
            Func<string> todayProvider = null,
            BuiltinReadingCard[] builtinCatalogOverride = null)
        {
            if (store == null) throw new ArgumentNullException("store");
            if (envelope == null) throw new ArgumentNullException("envelope");
            this.store = store;
            this.envelope = envelope;
            this.todayProvider = todayProvider;
            this.builtinCatalog = builtinCatalogOverride != null && builtinCatalogOverride.Length > 0
                ? builtinCatalogOverride
                : ReadingCatalog.BuiltinCards;
            readOnlyFallback.Normalize();
            if (!envelope.IsFutureSchemaReadOnly && envelope.ReadingState != null)
                envelope.ReadingState.Normalize();
        }

        public string CurrentDateKey()
        {
            if (todayProvider != null)
            {
                string supplied = todayProvider();
                if (LocalFiles.IsDay(supplied)) return supplied;
            }
            return LocalFiles.Day(DateTime.Today);
        }

        static string DedupeKey(int session, long rev, int seq)
        {
            return session.ToString(CultureInfo.InvariantCulture) + ":" +
                rev.ToString(CultureInfo.InvariantCulture) + ":" +
                seq.ToString(CultureInfo.InvariantCulture);
        }

        void RememberDedupe(string key, ReadingMutationResult result)
        {
            if (dedupeMap.ContainsKey(key)) return;
            var cached = new ReadingMutationResult
            {
                Ok = result.Ok,
                Duplicate = true,
                ReadOnly = result.ReadOnly,
                Op = result.Op,
                Code = result.Code,
                Message = result.Message,
                Revision = result.Revision,
                UndoneCardKey = result.UndoneCardKey ?? "",
                AffectedCardKey = result.AffectedCardKey ?? "",
                UpdatedCard = result.UpdatedCard
            };
            dedupeMap[key] = cached;
            dedupeOrder.Enqueue(key);
            while (dedupeOrder.Count > MaxDedupeEntries)
            {
                string oldest = dedupeOrder.Dequeue();
                dedupeMap.Remove(oldest);
            }
        }

        bool TryReplayDedupe(string dKey, int seq, out ReadingMutationResult result)
        {
            result = null;
            ReadingMutationResult cached;
            if (seq <= 0 || !dedupeMap.TryGetValue(dKey, out cached)) return false;
            ResolvedReadingCard freshCard = !String.IsNullOrEmpty(cached.AffectedCardKey)
                ? FindResolvedCard(cached.AffectedCardKey, false)
                : cached.UpdatedCard;
            result = new ReadingMutationResult
            {
                Ok = cached.Ok,
                Duplicate = true,
                ReadOnly = cached.ReadOnly,
                Op = cached.Op,
                Code = cached.Code,
                Message = cached.Message,
                Revision = cached.Revision,
                UndoneCardKey = cached.UndoneCardKey ?? "",
                AffectedCardKey = cached.AffectedCardKey ?? "",
                UpdatedCard = freshCard
            };
            return true;
        }

        BuiltinReadingCard FindBuiltinCard(string cardKey)
        {
            for (int i = 0; i < builtinCatalog.Length; i++)
                if (String.Equals(builtinCatalog[i].CardKey, cardKey, StringComparison.Ordinal))
                    return builtinCatalog[i];
            return null;
        }

        static ReadingCardRecord FindCardRecord(ReadingState state, string cardKey)
        {
            if (state == null || state.Cards == null || String.IsNullOrEmpty(cardKey)) return null;
            for (int i = 0; i < state.Cards.Count; i++)
                if (state.Cards[i] != null && String.Equals(state.Cards[i].CardKey, cardKey, StringComparison.Ordinal))
                    return state.Cards[i];
            return null;
        }

        static ReadingGroupRecord FindGroupRecord(ReadingState state, string groupKey)
        {
            if (state == null || state.Groups == null || String.IsNullOrEmpty(groupKey)) return null;
            for (int i = 0; i < state.Groups.Count; i++)
                if (state.Groups[i] != null && !state.Groups[i].Deleted &&
                    String.Equals(state.Groups[i].GroupKey, groupKey, StringComparison.Ordinal))
                    return state.Groups[i];
            return null;
        }

        // 完整解析当前分组、卡片、每日摘要与复习队列。
        // 当 sampleOrPhotoSafe=true 时，仅输出未改写的内置经典，绝不携带任何自定义文字、收藏或复习记录！
        public void ResolveAll(
            out List<ResolvedReadingGroup> groups,
            out List<ResolvedReadingCard> cards,
            out ReadingDailySummary summary,
            out List<string> dueCardKeys,
            out List<string> todayQueueCardKeys,
            bool sampleOrPhotoSafe = false)
        {
            string today = CurrentDateKey();
            ReadingState state = sampleOrPhotoSafe ? null : CurrentState;
            ReadingPrefs prefs = (state != null && state.Prefs != null) ? state.Prefs : new ReadingPrefs();

            // 1. 构造分组表（内置 4 组 + 自定义分组，支持改名/调序/空组）
            var groupMap = new Dictionary<string, ResolvedReadingGroup>(StringComparer.Ordinal);
            for (int i = 0; i < ReadingCatalog.BuiltinGroups.Length; i++)
            {
                var bg = ReadingCatalog.BuiltinGroups[i];
                groupMap[bg.GroupKey] = new ResolvedReadingGroup
                {
                    GroupKey = bg.GroupKey,
                    GroupName = bg.GroupName,
                    IsBuiltin = true,
                    Order = bg.Order
                };
            }

            if (!sampleOrPhotoSafe && state != null && state.Groups != null)
            {
                int nextCustomOrder = ReadingCatalog.BuiltinGroups.Length;
                for (int i = 0; i < state.Groups.Count; i++)
                {
                    var g = state.Groups[i];
                    if (g == null || g.Deleted || !HomeCatalog.IsSafeOpaqueKey(g.GroupKey)) continue;
                    ResolvedReadingGroup existing;
                    if (groupMap.TryGetValue(g.GroupKey, out existing))
                    {
                        if (!String.IsNullOrEmpty(g.GroupName)) existing.GroupName = g.GroupName;
                        existing.Order = g.Order;
                    }
                    else
                    {
                        groupMap[g.GroupKey] = new ResolvedReadingGroup
                        {
                            GroupKey = g.GroupKey,
                            GroupName = String.IsNullOrEmpty(g.GroupName) ? "未命名分组" : g.GroupName,
                            IsBuiltin = false,
                            Order = g.Order >= 0 ? g.Order : nextCustomOrder++
                        };
                    }
                }
            }

            // 2. 构造卡片表（内置卡按 cardKey 叠加收藏/用户改写/墓碑；自定义卡按 cardKey 独立保留）
            cards = new List<ResolvedReadingCard>();
            var seenKeys = new HashSet<string>(StringComparer.Ordinal);

            for (int i = 0; i < builtinCatalog.Length; i++)
            {
                var bc = builtinCatalog[i];
                ReadingCardRecord ov = sampleOrPhotoSafe ? null : FindCardRecord(state, bc.CardKey);
                if (ov != null && ov.Deleted) continue;

                string gKey = (ov != null && HomeCatalog.IsSafeOpaqueKey(ov.GroupKey) && groupMap.ContainsKey(ov.GroupKey))
                    ? ov.GroupKey
                    : bc.GroupKey;
                ResolvedReadingGroup grp;
                string gName = groupMap.TryGetValue(gKey, out grp) ? grp.GroupName : bc.GroupName;

                bool edited = ov != null && ov.UserEdited;
                var resolved = new ResolvedReadingCard
                {
                    CardKey = bc.CardKey,
                    TextVersion = edited ? ov.TextVersion : bc.TextVersion,
                    GroupKey = gKey,
                    GroupName = gName,
                    Title = edited && !String.IsNullOrEmpty(ov.Title) ? ov.Title : bc.Title,
                    Line1 = edited ? ov.Line1 : bc.Line1,
                    Line2 = edited ? ov.Line2 : bc.Line2,
                    SourceBook = edited ? ov.SourceBook : bc.SourceBook,
                    JuanChapter = edited ? ov.JuanChapter : bc.JuanChapter,
                    Edition = edited ? ov.Edition : bc.Edition,
                    VariantNote = edited ? ov.VariantNote : bc.VariantNote,
                    GlossNote = edited ? ov.GlossNote : bc.GlossNote,
                    IsBuiltin = true,
                    UserEdited = edited,
                    Favorite = !sampleOrPhotoSafe && ov != null && ov.Favorite,
                    SortOrder = (ov != null && ov.SortOrder > 0) ? ov.SortOrder : bc.CardOrder,
                    Review = BuildResolvedReview(sampleOrPhotoSafe ? null : state, bc.CardKey, today)
                };
                cards.Add(resolved);
                seenKeys.Add(bc.CardKey);
            }

            if (!sampleOrPhotoSafe && state != null && state.Cards != null)
            {
                for (int i = 0; i < state.Cards.Count; i++)
                {
                    var uc = state.Cards[i];
                    if (uc == null || uc.Deleted || uc.IsBuiltin || !HomeCatalog.IsSafeOpaqueKey(uc.CardKey)) continue;
                    if (!seenKeys.Add(uc.CardKey)) continue;
                    if (String.IsNullOrEmpty(uc.Line1) && String.IsNullOrEmpty(uc.Line2)) continue;

                    string gKey = HomeCatalog.IsSafeOpaqueKey(uc.GroupKey) ? uc.GroupKey : ReadingCatalog.GroupPrajna;
                    ResolvedReadingGroup grp;
                    if (!groupMap.TryGetValue(gKey, out grp))
                    {
                        grp = new ResolvedReadingGroup
                        {
                            GroupKey = gKey,
                            GroupName = String.IsNullOrEmpty(uc.GroupName) ? "个人卡片" : uc.GroupName,
                            IsBuiltin = false,
                            Order = groupMap.Count
                        };
                        groupMap[gKey] = grp;
                    }

                    cards.Add(new ResolvedReadingCard
                    {
                        CardKey = uc.CardKey,
                        TextVersion = uc.TextVersion > 0 ? uc.TextVersion : 1,
                        GroupKey = gKey,
                        GroupName = grp.GroupName,
                        Title = String.IsNullOrEmpty(uc.Title) ? MakeFallbackTitle(uc.Line1) : uc.Title,
                        Line1 = uc.Line1 ?? "",
                        Line2 = uc.Line2 ?? "",
                        SourceBook = uc.SourceBook ?? "",
                        JuanChapter = uc.JuanChapter ?? "",
                        Edition = uc.Edition ?? "",
                        VariantNote = uc.VariantNote ?? "",
                        GlossNote = uc.GlossNote ?? "",
                        IsBuiltin = false,
                        UserEdited = true,
                        Favorite = uc.Favorite,
                        SortOrder = uc.SortOrder,
                        Review = BuildResolvedReview(state, uc.CardKey, today)
                    });
                }
            }

            // 3. 排序分组与卡片，汇总每组卡片数 / 收藏数 / 今日待复习数
            groups = new List<ResolvedReadingGroup>(groupMap.Values);
            groups.Sort(delegate(ResolvedReadingGroup a, ResolvedReadingGroup b)
            {
                int cmp = a.Order.CompareTo(b.Order);
                if (cmp != 0) return cmp;
                return String.CompareOrdinal(a.GroupKey, b.GroupKey);
            });
            var groupRank = new Dictionary<string, int>(StringComparer.Ordinal);
            for (int i = 0; i < groups.Count; i++)
                groupRank[groups[i].GroupKey] = i;

            cards.Sort(delegate(ResolvedReadingCard a, ResolvedReadingCard b)
            {
                int ra, rb;
                if (!groupRank.TryGetValue(a.GroupKey, out ra)) ra = Int32.MaxValue;
                if (!groupRank.TryGetValue(b.GroupKey, out rb)) rb = Int32.MaxValue;
                int cmp = ra.CompareTo(rb);
                if (cmp != 0) return cmp;
                cmp = a.SortOrder.CompareTo(b.SortOrder);
                if (cmp != 0) return cmp;
                return String.CompareOrdinal(a.CardKey, b.CardKey);
            });

            int reviewedTodayCount = 0;
            int dueCount = 0;
            int inSessionAgainCount = 0;
            var dueCards = new List<ResolvedReadingCard>();

            for (int i = 0; i < cards.Count; i++)
            {
                var c = cards[i];
                ResolvedReadingGroup grp;
                if (groupMap.TryGetValue(c.GroupKey, out grp))
                {
                    grp.CardCount++;
                    if (c.Favorite) grp.FavoriteCount++;
                    if (c.Review.DueToday) grp.DueCount++;
                }
                if (!sampleOrPhotoSafe)
                {
                    if (String.Equals(c.Review.LastReviewedDateKey, today, StringComparison.Ordinal))
                        reviewedTodayCount++;
                    if (c.Review.DueToday)
                    {
                        dueCount++;
                        dueCards.Add(c);
                    }
                    if (c.Review.InSessionAgain)
                        inSessionAgainCount++;
                }
            }

            dueCards.Sort(delegate(ResolvedReadingCard a, ResolvedReadingCard b)
            {
                if (a.Review.InSessionAgain != b.Review.InSessionAgain)
                    return a.Review.InSessionAgain ? -1 : 1;
                int cmp = String.CompareOrdinal(a.Review.NextDueDateKey ?? "", b.Review.NextDueDateKey ?? "");
                if (cmp != 0) return cmp;
                int ra = groupRank.ContainsKey(a.GroupKey) ? groupRank[a.GroupKey] : Int32.MaxValue;
                int rb = groupRank.ContainsKey(b.GroupKey) ? groupRank[b.GroupKey] : Int32.MaxValue;
                cmp = ra.CompareTo(rb);
                if (cmp != 0) return cmp;
                cmp = a.SortOrder.CompareTo(b.SortOrder);
                if (cmp != 0) return cmp;
                return String.CompareOrdinal(a.CardKey, b.CardKey);
            });

            dueCardKeys = new List<string>(dueCards.Count);
            for (int i = 0; i < dueCards.Count; i++)
                dueCardKeys.Add(dueCards[i].CardKey);

            int cap = prefs.DailyCap >= ReadingPrefs.MinDailyCap && prefs.DailyCap <= ReadingPrefs.MaxDailyCap
                ? prefs.DailyCap : ReadingPrefs.DefaultDailyCap;
            bool limitEnabled = prefs.DailyLimitEnabled;
            int remainingToday = limitEnabled ? Math.Max(0, cap - reviewedTodayCount) : -1;
            bool capReached = !sampleOrPhotoSafe && limitEnabled && reviewedTodayCount >= cap;

            todayQueueCardKeys = new List<string>();
            if (!sampleOrPhotoSafe)
            {
                int freshQuota = limitEnabled ? remainingToday : Int32.MaxValue;
                int addedFresh = 0;
                for (int i = 0; i < dueCards.Count; i++)
                {
                    var dc = dueCards[i];
                    if (dc.Review.InSessionAgain)
                    {
                        todayQueueCardKeys.Add(dc.CardKey);
                    }
                    else if (addedFresh < freshQuota)
                    {
                        todayQueueCardKeys.Add(dc.CardKey);
                        addedFresh++;
                    }
                }
            }

            summary = new ReadingDailySummary
            {
                TodayDateKey = today,
                ReviewedTodayCount = sampleOrPhotoSafe ? 0 : reviewedTodayCount,
                DailyCap = cap,
                DailyLimitEnabled = limitEnabled,
                RemainingToday = sampleOrPhotoSafe ? (limitEnabled ? cap : -1) : remainingToday,
                CapReached = capReached,
                DueCount = sampleOrPhotoSafe ? 0 : dueCount,
                InSessionAgainCount = sampleOrPhotoSafe ? 0 : inSessionAgainCount
            };
        }

        public ResolvedReadingCard FindResolvedCard(string cardKey, bool sampleOrPhotoSafe = false)
        {
            if (String.IsNullOrEmpty(cardKey)) return null;
            List<ResolvedReadingGroup> groups;
            List<ResolvedReadingCard> cards;
            ReadingDailySummary summary;
            List<string> dueKeys, queueKeys;
            ResolveAll(out groups, out cards, out summary, out dueKeys, out queueKeys, sampleOrPhotoSafe);
            for (int i = 0; i < cards.Count; i++)
                if (String.Equals(cards[i].CardKey, cardKey, StringComparison.Ordinal))
                    return cards[i];
            return null;
        }

        bool GroupExists(string groupKey, bool sampleOrPhotoSafe = false)
        {
            if (!HomeCatalog.IsSafeOpaqueKey(groupKey)) return false;
            if (ReadingCatalog.IsBuiltinGroupKey(groupKey)) return true;
            if (sampleOrPhotoSafe) return false;
            return FindGroupRecord(CurrentState, groupKey) != null;
        }

        static ResolvedReadingReview BuildResolvedReview(ReadingState state, string cardKey, string today)
        {
            if (state == null || state.Reviews == null) return new ResolvedReadingReview();
            ReadingReviewRecord rec;
            if (!state.Reviews.TryGetValue(cardKey, out rec) || rec == null)
                return new ResolvedReadingReview();

            bool sameDayAgain = rec.InSessionAgain && String.Equals(rec.LastReviewedDateKey, today, StringComparison.Ordinal);
            bool dueByDate = ReadingDateMath.IsDueOnOrBefore(rec.NextDueDateKey, today);
            return new ResolvedReadingReview
            {
                LastReviewedDateKey = rec.LastReviewedDateKey ?? "",
                NextDueDateKey = rec.NextDueDateKey ?? "",
                IntervalDays = rec.IntervalDays,
                ReviewCount = rec.ReviewCount,
                LastChoice = rec.LastChoice ?? "",
                DueToday = sameDayAgain || dueByDate,
                InSessionAgain = sameDayAgain
            };
        }

        static string MakeFallbackTitle(string line1)
        {
            if (String.IsNullOrWhiteSpace(line1)) return "个人背诵卡";
            string t = line1.Trim();
            if (t.Length <= 14) return t;
            int cut = 14;
            if (Char.IsHighSurrogate(t[cut - 1])) cut--;
            return t.Substring(0, cut) + "…";
        }

        // ===== WebView 桥接命令变更接口 =====

        public bool SelectCard(int session, long expectedRev, int seq, string surface, string cardKey, out ReadingMutationResult result)
        {
            return ExecuteMutation("select", session, expectedRev, seq, cardKey, delegate(ReadingState live, out string code, out string msg)
            {
                code = "";
                msg = "";
                if (!ReadingCatalog.IsValidSurface(surface))
                {
                    code = "invalid-surface";
                    msg = "阅读位置参数须为 pavilion 或 academy。";
                    return false;
                }
                var card = FindResolvedCardInState(live, cardKey);
                if (card == null)
                {
                    code = "card-not-found";
                    msg = "未找到对应的背诵卡片。";
                    return false;
                }
                if (surface == "pavilion") live.Prefs.PavilionCursorCardKey = card.CardKey;
                else live.Prefs.AcademyCursorCardKey = card.CardKey;
                live.Prefs.ActiveGroupKey = card.GroupKey;
                msg = "已切换当前阅读卡片。";
                return true;
            }, out result);
        }

        public bool SelectGroup(int session, long expectedRev, int seq, string groupKey, out ReadingMutationResult result)
        {
            return ExecuteMutation("group", session, expectedRev, seq, "", delegate(ReadingState live, out string code, out string msg)
            {
                code = "";
                msg = "";
                if (!GroupExistsInState(live, groupKey))
                {
                    code = "group-not-found";
                    msg = "未找到对应的阅读分组。";
                    return false;
                }
                live.Prefs.ActiveGroupKey = groupKey;
                msg = "已切换阅读分组。";
                return true;
            }, out result);
        }

        public bool SetFavorite(int session, long expectedRev, int seq, string cardKey, bool favorite, out ReadingMutationResult result)
        {
            return ExecuteMutation("favorite", session, expectedRev, seq, cardKey, delegate(ReadingState live, out string code, out string msg)
            {
                code = "";
                msg = "";
                var card = FindResolvedCardInState(live, cardKey);
                if (card == null)
                {
                    code = "card-not-found";
                    msg = "未找到对应的背诵卡片。";
                    return false;
                }
                ApplyFavoriteFlag(live, card, favorite);
                msg = favorite ? "已收藏此卡。" : "已取消收藏。";
                return true;
            }, out result);
        }

        public bool AssessCard(int session, long expectedRev, int seq, string cardKey, string choice, out ReadingMutationResult result)
        {
            return ExecuteMutation("assess", session, expectedRev, seq, cardKey, delegate(ReadingState live, out string code, out string msg)
            {
                code = "";
                msg = "";
                if (!ReadingCatalog.IsValidAssessChoice(choice))
                {
                    code = "invalid-choice";
                    msg = "自评选项须为 remembered、again-today 或 again-tomorrow。";
                    return false;
                }
                var card = FindResolvedCardInState(live, cardKey);
                if (card == null)
                {
                    code = "card-not-found";
                    msg = "未找到对应的背诵卡片。";
                    return false;
                }

                string today = CurrentDateKey();
                long nowTicks = DateTime.UtcNow.Ticks;
                ReadingReviewRecord prev = null;
                bool hadPrev = live.Reviews.TryGetValue(card.CardKey, out prev) && prev != null;

                // 记录 1 步撤回快照（用于误点自评立即撤回）
                live.UndoStack.Clear();
                live.UndoStack.Add(new ReadingUndoEntry
                {
                    CardKey = card.CardKey,
                    HadPreviousReview = hadPrev,
                    PreviousReview = hadPrev ? prev.Copy() : null,
                    AppliedChoice = choice,
                    AppliedDateKey = today,
                    AppliedUtcTicks = nowTicks
                });

                int prevCount = hadPrev ? prev.ReviewCount : 0;
                int prevInterval = hadPrev ? prev.IntervalDays : 0;
                string prevChoice = hadPrev ? prev.LastChoice : "";

                var next = new ReadingReviewRecord
                {
                    LastReviewedDateKey = today,
                    ReviewCount = prevCount + 1,
                    LastChoice = choice,
                    UpdatedUtcTicks = nowTicks
                };

                if (choice == "remembered")
                {
                    int days = ReadingDateMath.NextRememberedIntervalDays(prevInterval, prevChoice, live.Prefs.IntervalsDays);
                    next.IntervalDays = days;
                    next.NextDueDateKey = ReadingDateMath.AddDays(today, days);
                    next.InSessionAgain = false;
                    msg = "已记下自评，建议 " + next.NextDueDateKey + "（" + days + " 天后）再回看。";
                }
                else if (choice == "again-today")
                {
                    next.IntervalDays = 0;
                    next.NextDueDateKey = today;
                    next.InSessionAgain = true;
                    msg = "已留在本次列表，稍后再看。";
                }
                else // again-tomorrow
                {
                    next.IntervalDays = live.Prefs.IntervalsDays != null && live.Prefs.IntervalsDays.Count > 0
                        ? live.Prefs.IntervalsDays[0] : 1;
                    next.NextDueDateKey = ReadingDateMath.AddDays(today, 1);
                    next.InSessionAgain = false;
                    msg = "已安排明天（" + next.NextDueDateKey + "）再看。";
                }

                live.Reviews[card.CardKey] = next;
                live.Prefs.AcademyCursorCardKey = card.CardKey;
                live.Prefs.ActiveGroupKey = card.GroupKey;
                return true;
            }, out result);
        }

        public bool UndoLastAssessment(int session, long expectedRev, int seq, out ReadingMutationResult result)
        {
            string undoneKey = "";
            bool ok = ExecuteMutation("undo", session, expectedRev, seq, "", delegate(ReadingState live, out string code, out string msg)
            {
                code = "";
                msg = "";
                if (live.UndoStack == null || live.UndoStack.Count == 0)
                {
                    code = "nothing-to-undo";
                    msg = "当前没有可撤回的自评记录。";
                    return false;
                }
                var top = live.UndoStack[live.UndoStack.Count - 1];
                live.UndoStack.RemoveAt(live.UndoStack.Count - 1);
                undoneKey = top.CardKey ?? "";
                if (!top.HadPreviousReview || top.PreviousReview == null)
                    live.Reviews.Remove(undoneKey);
                else
                    live.Reviews[undoneKey] = top.PreviousReview.Copy();
                msg = "已撤回上次自评。";
                return true;
            }, out result);

            if (ok && result != null && !result.Duplicate)
            {
                result.UndoneCardKey = undoneKey;
                result.AffectedCardKey = undoneKey;
                result.UpdatedCard = FindResolvedCard(undoneKey, false);
                if (seq > 0)
                {
                    string dKey = DedupeKey(session, expectedRev, seq);
                    ReadingMutationResult cached;
                    if (dedupeMap.TryGetValue(dKey, out cached))
                    {
                        cached.UndoneCardKey = undoneKey;
                        cached.AffectedCardKey = undoneKey;
                        cached.UpdatedCard = result.UpdatedCard;
                    }
                }
            }
            return ok;
        }

        public bool ContinueInMini(int session, long expectedRev, int seq, string cardKey, out ReadingMutationResult result)
        {
            return ExecuteMutation("continue-mini", session, expectedRev, seq, cardKey, delegate(ReadingState live, out string code, out string msg)
            {
                code = "";
                msg = "";
                var card = FindResolvedCardInState(live, cardKey);
                if (card == null)
                {
                    code = "card-not-found";
                    msg = "未找到对应的背诵卡片。";
                    return false;
                }
                live.Prefs.MiniCursorCardKey = card.CardKey;
                msg = "已在迷你窗定位此卡（未改动计时任务与播放设置）。";
                return true;
            }, out result);
        }

        public bool UpdatePrefs(
            int session,
            long expectedRev,
            int seq,
            bool shanshuiStyleEnabled,
            bool dailyLimitEnabled,
            int dailyCap,
            IList<int> intervalsDays,
            out ReadingMutationResult result)
        {
            return ExecuteMutation("prefs", session, expectedRev, seq, "", delegate(ReadingState live, out string code, out string msg)
            {
                code = "";
                msg = "";
                if (dailyCap < ReadingPrefs.MinDailyCap || dailyCap > ReadingPrefs.MaxDailyCap)
                {
                    code = "invalid-cap";
                    msg = "每日复习上限须在 " + ReadingPrefs.MinDailyCap + " 至 " + ReadingPrefs.MaxDailyCap + " 张之间。";
                    return false;
                }
                live.Prefs.ShanshuiStyleEnabled = shanshuiStyleEnabled;
                live.Prefs.DailyLimitEnabled = dailyLimitEnabled;
                live.Prefs.DailyCap = dailyCap;
                if (intervalsDays != null)
                    live.Prefs.IntervalsDays = ReadingPrefs.NormalizeIntervals(intervalsDays);
                msg = "已保存山水与复习偏好。";
                return true;
            }, out result);
        }

        // ===== 桌面宿主 / 迷你窗原生接口 =====

        public bool ToggleFavoriteNative(string cardKey, bool favorite, out ReadingMutationResult result)
        {
            return SetFavorite(0, CurrentState.Revision, 0, cardKey, favorite, out result);
        }

        public bool JumpAcademyToCardNative(string cardKey, out ReadingMutationResult result)
        {
            return SelectCard(0, CurrentState.Revision, 0, "academy", cardKey, out result);
        }

        public bool CreateGroup(string groupName, out ReadingGroupRecord created, out string error)
        {
            created = null;
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            string cleanName;
            try { cleanName = ReadingCatalog.ValidateSingleLine(groupName, ReadingGroupRecord.MaxGroupNameLength, "分组名", true); }
            catch (ArgumentException ex) { error = ex.Message; return false; }

            var rec = new ReadingGroupRecord
            {
                GroupKey = UserGroupPrefix + Guid.NewGuid().ToString("N").Substring(0, 12),
                GroupName = cleanName,
                IsBuiltin = false,
                Order = NextGroupOrder(CurrentState),
                Deleted = false,
                UpdatedUtcTicks = DateTime.UtcNow.Ticks
            };
            if (!CommitDirectChange(delegate(ReadingState live) { live.Groups.Add(rec); }, out error))
                return false;
            created = rec.Copy();
            return true;
        }

        public bool RenameGroup(string groupKey, string newName, out string error)
        {
            error = "";
            if (envelope.IsFutureSchemaReadOnly) { error = envelope.FutureSchemaDiagnostic(); return false; }
            if (!GroupExists(groupKey)) { error = "未找到指定分组。"; return false; }
            string cleanName;
            try { cleanName = ReadingCatalog.ValidateSingleLine(newName, ReadingGroupRecord.MaxGroupNameLength, "分组名", true); }
            catch (ArgumentException ex) { error = ex.Message; return false; }

            return CommitDirectChange(delegate(ReadingState live)
            {
                var existing = FindGroupRecord(live, groupKey);
                if (existing != null)
                {
                    existing.GroupName = cleanName;
                    existing.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
                }
                else
                {
                    var bg = ReadingCatalog.FindBuiltinGroup(groupKey);
                    live.Groups.Add(new ReadingGroupRecord
                    {
                        GroupKey = groupKey,
                        GroupName = cleanName,
                        IsBuiltin = bg != null,
                        Order = bg != null ? bg.Order : NextGroupOrder(live),
                        UpdatedUtcTicks = DateTime.UtcNow.Ticks
                    });
                }
                for (int i = 0; i < live.Cards.Count; i++)
                {
                    if (live.Cards[i] != null && String.Equals(live.Cards[i].GroupKey, groupKey, StringComparison.Ordinal))
                        live.Cards[i].GroupName = cleanName;
                }
            }, out error);
        }

        public bool MoveGroup(string groupKey, int newOrder, out string error)
        {
            error = "";
            if (envelope.IsFutureSchemaReadOnly) { error = envelope.FutureSchemaDiagnostic(); return false; }
            if (!GroupExists(groupKey)) { error = "未找到指定分组。"; return false; }

            return CommitDirectChange(delegate(ReadingState live)
            {
                var existing = FindGroupRecord(live, groupKey);
                if (existing != null)
                {
                    existing.Order = newOrder;
                    existing.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
                }
                else
                {
                    var bg = ReadingCatalog.FindBuiltinGroup(groupKey);
                    live.Groups.Add(new ReadingGroupRecord
                    {
                        GroupKey = groupKey,
                        GroupName = bg != null ? bg.GroupName : groupKey,
                        IsBuiltin = bg != null,
                        Order = newOrder,
                        UpdatedUtcTicks = DateTime.UtcNow.Ticks
                    });
                }
            }, out error);
        }

        public bool AddCustomCard(
            string groupKey,
            string title,
            string line1,
            string line2,
            string sourceBook,
            string juanChapter,
            string edition,
            string variantNote,
            string glossNote,
            out ReadingCardRecord added,
            out string error)
        {
            added = null;
            error = "";
            if (envelope.IsFutureSchemaReadOnly) { error = envelope.FutureSchemaDiagnostic(); return false; }
            if (!GroupExists(groupKey)) { error = "目标分组不存在。"; return false; }

            string cTitle, cL1, cL2, cSrc, cJuan, cEd, cVar, cGloss;
            try
            {
                cL1 = ReadingCatalog.ValidateSingleLine(line1, ReadingCardRecord.MaxLineLength, "第一行正文", true);
                cL2 = ReadingCatalog.ValidateSingleLine(line2, ReadingCardRecord.MaxLineLength, "第二行正文", false);
                cTitle = ReadingCatalog.ValidateSingleLine(title, ReadingCardRecord.MaxTitleLength, "卡片标题", false);
                if (String.IsNullOrEmpty(cTitle)) cTitle = MakeFallbackTitle(cL1);
                cSrc = ReadingCatalog.ValidateSingleLine(sourceBook, ReadingCardRecord.MaxMetaLength, "底本来源", false);
                cJuan = ReadingCatalog.ValidateSingleLine(juanChapter, ReadingCardRecord.MaxMetaLength, "卷次章目", false);
                cEd = ReadingCatalog.ValidateSingleLine(edition, ReadingCardRecord.MaxMetaLength, "版本信息", false);
                cVar = ReadingCatalog.ValidateSingleLine(variantNote, ReadingCardRecord.MaxNoteLength, "异文说明", false);
                cGloss = ReadingCatalog.ValidateSingleLine(glossNote, ReadingCardRecord.MaxNoteLength, "释义", false);
            }
            catch (ArgumentException ex) { error = ex.Message; return false; }

            string groupName = ResolveGroupName(CurrentState, groupKey);
            var rec = new ReadingCardRecord
            {
                CardKey = UserCardPrefix + Guid.NewGuid().ToString("N").Substring(0, 12),
                TextVersion = 1,
                GroupKey = groupKey,
                GroupName = groupName,
                Title = cTitle,
                Line1 = cL1,
                Line2 = cL2,
                SourceBook = cSrc,
                JuanChapter = cJuan,
                Edition = cEd,
                VariantNote = cVar,
                GlossNote = cGloss,
                IsBuiltin = false,
                UserEdited = true,
                Favorite = false,
                Deleted = false,
                SortOrder = NextCardOrderInGroup(CurrentState, groupKey),
                UpdatedUtcTicks = DateTime.UtcNow.Ticks
            };
            if (!CommitDirectChange(delegate(ReadingState live) { live.Cards.Add(rec); }, out error))
                return false;
            added = rec.Copy();
            return true;
        }

        public bool EditCard(
            string cardKey,
            string title,
            string line1,
            string line2,
            string sourceBook,
            string juanChapter,
            string edition,
            string variantNote,
            string glossNote,
            string targetGroupKey,
            out ReadingCardRecord updated,
            out string error)
        {
            updated = null;
            error = "";
            if (envelope.IsFutureSchemaReadOnly) { error = envelope.FutureSchemaDiagnostic(); return false; }
            var currentCard = FindResolvedCard(cardKey, false);
            if (currentCard == null) { error = "未找到指定的卡片。"; return false; }

            string gKey = String.IsNullOrEmpty(targetGroupKey) ? currentCard.GroupKey : targetGroupKey;
            if (!GroupExists(gKey)) { error = "目标分组不存在。"; return false; }

            string cTitle, cL1, cL2, cSrc, cJuan, cEd, cVar, cGloss;
            try
            {
                cL1 = ReadingCatalog.ValidateSingleLine(line1, ReadingCardRecord.MaxLineLength, "第一行正文", true);
                cL2 = ReadingCatalog.ValidateSingleLine(line2, ReadingCardRecord.MaxLineLength, "第二行正文", false);
                cTitle = ReadingCatalog.ValidateSingleLine(title, ReadingCardRecord.MaxTitleLength, "卡片标题", false);
                if (String.IsNullOrEmpty(cTitle)) cTitle = MakeFallbackTitle(cL1);
                cSrc = ReadingCatalog.ValidateSingleLine(sourceBook, ReadingCardRecord.MaxMetaLength, "底本来源", false);
                cJuan = ReadingCatalog.ValidateSingleLine(juanChapter, ReadingCardRecord.MaxMetaLength, "卷次章目", false);
                cEd = ReadingCatalog.ValidateSingleLine(edition, ReadingCardRecord.MaxMetaLength, "版本信息", false);
                cVar = ReadingCatalog.ValidateSingleLine(variantNote, ReadingCardRecord.MaxNoteLength, "异文说明", false);
                cGloss = ReadingCatalog.ValidateSingleLine(glossNote, ReadingCardRecord.MaxNoteLength, "释义", false);
            }
            catch (ArgumentException ex) { error = ex.Message; return false; }

            ReadingCardRecord savedRef = null;
            if (!CommitDirectChange(delegate(ReadingState live)
            {
                string gName = ResolveGroupName(live, gKey);
                var existing = FindCardRecord(live, cardKey);
                if (existing == null)
                {
                    existing = new ReadingCardRecord
                    {
                        CardKey = cardKey,
                        IsBuiltin = currentCard.IsBuiltin,
                        Favorite = currentCard.Favorite,
                        SortOrder = currentCard.SortOrder
                    };
                    live.Cards.Add(existing);
                }
                existing.TextVersion = Math.Max(1, currentCard.TextVersion);
                existing.GroupKey = gKey;
                existing.GroupName = gName;
                existing.Title = cTitle;
                existing.Line1 = cL1;
                existing.Line2 = cL2;
                existing.SourceBook = cSrc;
                existing.JuanChapter = cJuan;
                existing.Edition = cEd;
                existing.VariantNote = cVar;
                existing.GlossNote = cGloss;
                existing.UserEdited = true;
                if (existing.IsBuiltin)
                {
                    var bc = FindBuiltinCard(cardKey);
                    var changedFields = new List<string>();
                    if (bc == null || !String.Equals(bc.Title, cTitle, StringComparison.Ordinal)) changedFields.Add("title");
                    if (bc == null || !String.Equals(bc.Line1, cL1, StringComparison.Ordinal)) changedFields.Add("line1");
                    if (bc == null || !String.Equals(bc.Line2, cL2, StringComparison.Ordinal)) changedFields.Add("line2");
                    if (bc == null || !String.Equals(bc.SourceBook, cSrc, StringComparison.Ordinal)) changedFields.Add("sourceBook");
                    if (bc == null || !String.Equals(bc.JuanChapter, cJuan, StringComparison.Ordinal)) changedFields.Add("juanChapter");
                    if (bc == null || !String.Equals(bc.Edition, cEd, StringComparison.Ordinal)) changedFields.Add("edition");
                    if (bc == null || !String.Equals(bc.VariantNote, cVar, StringComparison.Ordinal)) changedFields.Add("variantNote");
                    if (bc == null || !String.Equals(bc.GlossNote, cGloss, StringComparison.Ordinal)) changedFields.Add("glossNote");
                    existing.EditedFields = changedFields;
                }
                existing.Deleted = false;
                existing.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
                savedRef = existing;
            }, out error))
                return false;

            updated = savedRef == null ? null : savedRef.Copy();
            return true;
        }

        public bool MoveCardToGroup(string cardKey, string targetGroupKey, out string error)
        {
            error = "";
            if (envelope.IsFutureSchemaReadOnly) { error = envelope.FutureSchemaDiagnostic(); return false; }
            var currentCard = FindResolvedCard(cardKey, false);
            if (currentCard == null) { error = "未找到指定的卡片。"; return false; }
            if (!GroupExists(targetGroupKey)) { error = "目标分组不存在。"; return false; }

            return CommitDirectChange(delegate(ReadingState live)
            {
                string gName = ResolveGroupName(live, targetGroupKey);
                var existing = FindCardRecord(live, cardKey);
                if (existing == null)
                {
                    existing = new ReadingCardRecord
                    {
                        CardKey = cardKey,
                        TextVersion = currentCard.TextVersion,
                        IsBuiltin = currentCard.IsBuiltin,
                        UserEdited = currentCard.UserEdited,
                        Favorite = currentCard.Favorite,
                        SortOrder = NextCardOrderInGroup(live, targetGroupKey)
                    };
                    live.Cards.Add(existing);
                }
                existing.GroupKey = targetGroupKey;
                existing.GroupName = gName;
                existing.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
            }, out error);
        }

        // 删除卡片：自定义卡物理彻底销毁（含复习/撤回栈/游标），零正文残留泄露！
        public bool DeleteCard(string cardKey, out string error)
        {
            error = "";
            if (envelope.IsFutureSchemaReadOnly) { error = envelope.FutureSchemaDiagnostic(); return false; }
            var currentCard = FindResolvedCard(cardKey, false);
            if (currentCard == null) { error = "未找到指定的卡片。"; return false; }

            return CommitDirectChange(delegate(ReadingState live)
            {
                PurgeOrTombstoneCard(live, cardKey, currentCard.IsBuiltin);
            }, out error);
        }

        // 清理全部个人数据（保留通用山水开关与每日上限偏好），彻底防泄露。
        public bool ClearPersonalData(out string error)
        {
            error = "";
            if (envelope.IsFutureSchemaReadOnly) { error = envelope.FutureSchemaDiagnostic(); return false; }
            if (envelope.ReadingState == null) return true;

            return CommitDirectChange(delegate(ReadingState live)
            {
                live.Groups = new List<ReadingGroupRecord>();
                live.Cards = new List<ReadingCardRecord>();
                live.Reviews = new Dictionary<string, ReadingReviewRecord>(StringComparer.Ordinal);
                live.UndoStack = new List<ReadingUndoEntry>();
                live.Prefs.MiniCursorCardKey = "";
                live.Prefs.AcademyCursorCardKey = "";
                live.Prefs.PavilionCursorCardKey = "";
                live.Prefs.ActiveGroupKey = ReadingCatalog.GroupPrajna;
            }, out error);
        }

        // ===== 与 MottoPreferences（state.json）双向同步与迷你窗游标解析 =====

        // 将现有 MottoPreferences 中的用户个人分组和卡片无损同步到 ReadingState：
        // - 未修改的内置《坛经》两组与《阳明选读》直接映射到内置规范组，绝不重复建卡；
        // - 个人分组改名、调序、空组均保留稳定 groupKey 与 cardKey，不丢收藏与复习记录；
        // - 同组或跨组重复文案保留各自独立 cardKey，绝不错误合并；
        // - MottoPreferences 中已删除的自定义组/卡彻底物理清除，零残留泄露！
        public bool SyncFromMottoPreferences(MottoPreferences mottos, out bool changed, out string error)
        {
            changed = false;
            error = "";
            if (mottos == null || mottos.Groups == null) return true;
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }

            ReadingState probe = CurrentState.Copy();
            string beforeJson = LocalFiles.Json(probe);
            ReconcileMottoGroupsInMemory(probe, mottos);
            string afterJson = LocalFiles.Json(probe);
            if (String.Equals(beforeJson, afterJson, StringComparison.Ordinal))
                return true;

            changed = true;
            return CommitDirectChange(delegate(ReadingState live)
            {
                ReconcileMottoGroupsInMemory(live, mottos);
            }, out error);
        }

        static string MatchUneditedBuiltinGroupKey(MottoGroup group)
        {
            if (group == null || group.Lines == null) return null;
            var prajna = SutraMottos.Prajna();
            if (group.Name == prajna.Name && group.PairLines && group.Lines.SequenceEqual(prajna.Lines))
                return ReadingCatalog.GroupPrajna;
            var questions = SutraMottos.Questions();
            if (group.Name == questions.Name && group.PairLines && group.Lines.SequenceEqual(questions.Lines))
                return ReadingCatalog.GroupQuestions;
            if (YangmingReadings.Current(group))
                return ReadingCatalog.GroupYangming;
            return null;
        }

        static List<KeyValuePair<string, string>> ExtractMottoPages(MottoGroup group)
        {
            var pages = new List<KeyValuePair<string, string>>();
            if (group == null || group.Lines == null || group.Lines.Count == 0) return pages;
            if (!group.PairLines)
            {
                for (int i = 0; i < group.Lines.Count; i++)
                {
                    string l1 = ReadingState.SanitizeTextForLoad(group.Lines[i], ReadingCardRecord.MaxLineLength);
                    if (!String.IsNullOrEmpty(l1))
                        pages.Add(new KeyValuePair<string, string>(l1, ""));
                }
                return pages;
            }
            for (int i = 0; i < group.Lines.Count; i += 2)
            {
                string l1 = ReadingState.SanitizeTextForLoad(group.Lines[i], ReadingCardRecord.MaxLineLength);
                string l2 = (i + 1 < group.Lines.Count)
                    ? ReadingState.SanitizeTextForLoad(group.Lines[i + 1], ReadingCardRecord.MaxLineLength)
                    : "";
                if (!String.IsNullOrEmpty(l1) || !String.IsNullOrEmpty(l2))
                    pages.Add(new KeyValuePair<string, string>(l1, l2));
            }
            return pages;
        }

        static string FingerprintPages(List<KeyValuePair<string, string>> pages)
        {
            if (pages == null || pages.Count == 0) return "";
            var sb = new StringBuilder();
            for (int i = 0; i < pages.Count; i++)
            {
                if (i > 0) sb.Append('\u001E');
                sb.Append(pages[i].Key).Append('\u001F').Append(pages[i].Value);
            }
            return sb.ToString();
        }

        void ReconcileMottoGroupsInMemory(ReadingState live, MottoPreferences mottos)
        {
            // 收集现有 motto.grp.* 分组及其卡片
            var existingMottoGroups = new List<ReadingGroupRecord>();
            var existingMottoCardsByGroup = new Dictionary<string, List<ReadingCardRecord>>(StringComparer.Ordinal);
            for (int i = 0; i < live.Groups.Count; i++)
            {
                var g = live.Groups[i];
                if (g != null && !g.Deleted && g.GroupKey.StartsWith(MottoGroupPrefix, StringComparison.Ordinal))
                {
                    existingMottoGroups.Add(g);
                    existingMottoCardsByGroup[g.GroupKey] = new List<ReadingCardRecord>();
                }
            }
            for (int i = 0; i < live.Cards.Count; i++)
            {
                var c = live.Cards[i];
                if (c != null && !c.Deleted && c.CardKey.StartsWith(MottoCardPrefix, StringComparison.Ordinal))
                {
                    List<ReadingCardRecord> list;
                    if (!existingMottoCardsByGroup.TryGetValue(c.GroupKey, out list))
                    {
                        list = new List<ReadingCardRecord>();
                        existingMottoCardsByGroup[c.GroupKey] = list;
                    }
                    list.Add(c);
                }
            }
            foreach (var kv in existingMottoCardsByGroup)
                kv.Value.Sort(delegate(ReadingCardRecord a, ReadingCardRecord b) { return a.SortOrder.CompareTo(b.SortOrder); });

            var existingFpByGroup = new Dictionary<string, string>(StringComparer.Ordinal);
            for (int i = 0; i < existingMottoGroups.Count; i++)
            {
                string gk = existingMottoGroups[i].GroupKey;
                var cl = existingMottoCardsByGroup[gk];
                var pairList = new List<KeyValuePair<string, string>>(cl.Count);
                for (int j = 0; j < cl.Count; j++)
                    pairList.Add(new KeyValuePair<string, string>(cl[j].Line1 ?? "", cl[j].Line2 ?? ""));
                existingFpByGroup[gk] = FingerprintPages(pairList);
            }

            // 筛选出自定义 MottoGroup
            var incomingCustom = new List<KeyValuePair<MottoGroup, List<KeyValuePair<string, string>>>>();
            for (int i = 0; i < mottos.Groups.Count; i++)
            {
                var mg = mottos.Groups[i];
                if (mg == null) continue;
                if (MatchUneditedBuiltinGroupKey(mg) != null) continue;
                incomingCustom.Add(new KeyValuePair<MottoGroup, List<KeyValuePair<string, string>>>(mg, ExtractMottoPages(mg)));
            }

            var matchedOldGroupKeys = new HashSet<string>(StringComparer.Ordinal);
            var assignedGroupKeys = new string[incomingCustom.Count];

            // Pass 1: 同名精确匹配（支持分组上下调序）
            for (int i = 0; i < incomingCustom.Count; i++)
            {
                string name = ReadingState.SanitizeTextForLoad(incomingCustom[i].Key.Name, ReadingGroupRecord.MaxGroupNameLength);
                if (String.IsNullOrEmpty(name)) name = "未命名分组";
                for (int j = 0; j < existingMottoGroups.Count; j++)
                {
                    var eg = existingMottoGroups[j];
                    if (matchedOldGroupKeys.Contains(eg.GroupKey)) continue;
                    if (String.Equals(eg.GroupName, name, StringComparison.Ordinal))
                    {
                        assignedGroupKeys[i] = eg.GroupKey;
                        matchedOldGroupKeys.Add(eg.GroupKey);
                        break;
                    }
                }
            }

            // Pass 2: 同内容指纹精确匹配（支持分组改名不丢收藏）
            for (int i = 0; i < incomingCustom.Count; i++)
            {
                if (assignedGroupKeys[i] != null) continue;
                string fp = FingerprintPages(incomingCustom[i].Value);
                if (String.IsNullOrEmpty(fp)) continue;
                for (int j = 0; j < existingMottoGroups.Count; j++)
                {
                    var eg = existingMottoGroups[j];
                    if (matchedOldGroupKeys.Contains(eg.GroupKey)) continue;
                    if (String.Equals(existingFpByGroup[eg.GroupKey], fp, StringComparison.Ordinal))
                    {
                        assignedGroupKeys[i] = eg.GroupKey;
                        matchedOldGroupKeys.Add(eg.GroupKey);
                        break;
                    }
                }
            }

            // Pass 3: 高重叠卡片文本匹配（支持改名同时微调句子）
            for (int i = 0; i < incomingCustom.Count; i++)
            {
                if (assignedGroupKeys[i] != null || incomingCustom[i].Value.Count == 0) continue;
                int bestIdx = -1;
                int bestScore = 0;
                for (int j = 0; j < existingMottoGroups.Count; j++)
                {
                    var eg = existingMottoGroups[j];
                    if (matchedOldGroupKeys.Contains(eg.GroupKey)) continue;
                    var oldCards = existingMottoCardsByGroup[eg.GroupKey];
                    if (oldCards.Count == 0) continue;
                    int score = CountOverlap(incomingCustom[i].Value, oldCards);
                    if (score > bestScore && score * 2 >= Math.Min(incomingCustom[i].Value.Count, oldCards.Count))
                    {
                        bestScore = score;
                        bestIdx = j;
                    }
                }
                if (bestIdx >= 0)
                {
                    assignedGroupKeys[i] = existingMottoGroups[bestIdx].GroupKey;
                    matchedOldGroupKeys.Add(existingMottoGroups[bestIdx].GroupKey);
                }
            }

            // Pass 4: 新分组生成稳定 motto.grp.* 键
            long nowTicks = DateTime.UtcNow.Ticks;
            var survivingGroupKeys = new HashSet<string>(StringComparer.Ordinal);
            var survivingCardKeys = new HashSet<string>(StringComparer.Ordinal);
            var rebuiltMottoGroups = new List<ReadingGroupRecord>();
            var rebuiltMottoCards = new List<ReadingCardRecord>();

            for (int i = 0; i < incomingCustom.Count; i++)
            {
                string gk = assignedGroupKeys[i] ?? (MottoGroupPrefix + Guid.NewGuid().ToString("N").Substring(0, 12));
                string gName = ReadingState.SanitizeTextForLoad(incomingCustom[i].Key.Name, ReadingGroupRecord.MaxGroupNameLength);
                if (String.IsNullOrEmpty(gName)) gName = "未命名分组";
                survivingGroupKeys.Add(gk);
                rebuiltMottoGroups.Add(new ReadingGroupRecord
                {
                    GroupKey = gk,
                    GroupName = gName,
                    IsBuiltin = false,
                    Order = ReadingCatalog.BuiltinGroups.Length + i,
                    Deleted = false,
                    UpdatedUtcTicks = nowTicks
                });

                List<ReadingCardRecord> oldCards;
                if (!existingMottoCardsByGroup.TryGetValue(gk, out oldCards))
                    oldCards = new List<ReadingCardRecord>();

                var pages = incomingCustom[i].Value;
                var usedOld = new bool[oldCards.Count];
                var matchedOld = new ReadingCardRecord[pages.Count];

                // 1-to-1 精确匹配（重复文案逐一独立配对，绝不错误合并！）
                for (int p = 0; p < pages.Count; p++)
                {
                    for (int o = 0; o < oldCards.Count; o++)
                    {
                        if (usedOld[o]) continue;
                        if (String.Equals(oldCards[o].Line1 ?? "", pages[p].Key, StringComparison.Ordinal) &&
                            String.Equals(oldCards[o].Line2 ?? "", pages[p].Value, StringComparison.Ordinal))
                        {
                            usedOld[o] = true;
                            matchedOld[p] = oldCards[o];
                            break;
                        }
                    }
                }
                // 同槽位原地改字匹配
                for (int p = 0; p < pages.Count; p++)
                {
                    if (matchedOld[p] != null) continue;
                    if (p < oldCards.Count && !usedOld[p])
                    {
                        usedOld[p] = true;
                        matchedOld[p] = oldCards[p];
                    }
                }

                for (int p = 0; p < pages.Count; p++)
                {
                    var old = matchedOld[p];
                    string ck = old != null ? old.CardKey : (MottoCardPrefix + Guid.NewGuid().ToString("N").Substring(0, 12));
                    survivingCardKeys.Add(ck);
                    rebuiltMottoCards.Add(new ReadingCardRecord
                    {
                        CardKey = ck,
                        TextVersion = old != null ? Math.Max(1, old.TextVersion) : 1,
                        GroupKey = gk,
                        GroupName = gName,
                        Title = (old != null && !String.IsNullOrEmpty(old.Title) && String.Equals(old.Line1 ?? "", pages[p].Key, StringComparison.Ordinal))
                            ? old.Title
                            : MakeFallbackTitle(pages[p].Key),
                        Line1 = pages[p].Key,
                        Line2 = pages[p].Value,
                        SourceBook = old != null ? old.SourceBook : "",
                        JuanChapter = old != null ? old.JuanChapter : "",
                        Edition = old != null ? old.Edition : "",
                        VariantNote = old != null ? old.VariantNote : "",
                        GlossNote = old != null ? old.GlossNote : "",
                        IsBuiltin = false,
                        UserEdited = true,
                        Favorite = old != null && old.Favorite,
                        Deleted = false,
                        SortOrder = p,
                        UpdatedUtcTicks = nowTicks
                    });
                }
            }

            // 彻底清除已删除的 motto.grp.* 和 motto.card.*（含其复习记录、撤回栈和游标，零残留泄露！）
            var removedCardKeys = new List<string>();
            for (int i = 0; i < live.Cards.Count; i++)
            {
                var c = live.Cards[i];
                if (c != null && c.CardKey.StartsWith(MottoCardPrefix, StringComparison.Ordinal) && !survivingCardKeys.Contains(c.CardKey))
                    removedCardKeys.Add(c.CardKey);
            }
            live.Groups.RemoveAll(delegate(ReadingGroupRecord g) { return g == null || g.GroupKey.StartsWith(MottoGroupPrefix, StringComparison.Ordinal); });
            live.Groups.AddRange(rebuiltMottoGroups);
            live.Cards.RemoveAll(delegate(ReadingCardRecord c) { return c == null || c.CardKey.StartsWith(MottoCardPrefix, StringComparison.Ordinal); });
            live.Cards.AddRange(rebuiltMottoCards);

            for (int i = 0; i < removedCardKeys.Count; i++)
                CleanupDanglingCardReferences(live, removedCardKeys[i]);

            if (live.Prefs.ActiveGroupKey.StartsWith(MottoGroupPrefix, StringComparison.Ordinal) &&
                !survivingGroupKeys.Contains(live.Prefs.ActiveGroupKey))
                live.Prefs.ActiveGroupKey = ReadingCatalog.GroupPrajna;
        }

        static int CountOverlap(List<KeyValuePair<string, string>> incoming, List<ReadingCardRecord> oldCards)
        {
            var used = new bool[oldCards.Count];
            int hits = 0;
            for (int i = 0; i < incoming.Count; i++)
            {
                for (int j = 0; j < oldCards.Count; j++)
                {
                    if (used[j]) continue;
                    if (String.Equals(oldCards[j].Line1 ?? "", incoming[i].Key, StringComparison.Ordinal) &&
                        String.Equals(oldCards[j].Line2 ?? "", incoming[i].Value, StringComparison.Ordinal))
                    {
                        used[j] = true;
                        hits++;
                        break;
                    }
                }
            }
            return hits;
        }

        // 解析迷你窗当前播放 step 对应的稳定 cardKey（绝不修改任何播放设置或复习状态）。
        public string ResolveMiniPageToCardKey(MottoPreferences mottos, MiniCaptionMode mode, long step)
        {
            if (mottos == null || mottos.Groups == null || mottos.Groups.Count == 0) return "";
            if (mode == MiniCaptionMode.Automatic || mode == MiniCaptionMode.TaskName) return "";
            step = Math.Max(0L, step);
            if (mode == MiniCaptionMode.Alternating && step % 2 == 0) return "";
            long quoteStep = mode == MiniCaptionMode.Alternating ? step / 2 : step;

            var slots = BuildPlaybackSlotIndex(mottos);
            if (slots.Count == 0) return "";
            int start = ComputePlaybackStart(mottos);
            int slotIdx = (int)((start + quoteStep % slots.Count) % slots.Count);
            return slots[slotIdx].CardKey;
        }

        // 供「在迷你窗继续此卡」解析目标播放 step（仅计算步数，绝不修改任务名/标签/日记/迷你窗播放偏好）。
        public bool TryResolveMiniStepForCardKey(
            MottoPreferences mottos,
            MiniCaptionMode mode,
            string cardKey,
            long currentStep,
            out long targetStep)
        {
            targetStep = Math.Max(0L, currentStep);
            if (mottos == null || mottos.Groups == null || String.IsNullOrEmpty(cardKey)) return false;
            if (mode != MiniCaptionMode.Motto && mode != MiniCaptionMode.Alternating) return false;

            var slots = BuildPlaybackSlotIndex(mottos);
            if (slots.Count == 0) return false;
            int foundIdx = -1;
            for (int i = 0; i < slots.Count; i++)
            {
                if (String.Equals(slots[i].CardKey, cardKey, StringComparison.Ordinal))
                {
                    foundIdx = i;
                    break;
                }
            }
            if (foundIdx < 0) return false;

            int start = ComputePlaybackStart(mottos);
            long quotePos = (foundIdx - start + (long)slots.Count) % slots.Count;
            if (mode == MiniCaptionMode.Alternating)
                targetStep = 2 * quotePos + 1; // 落在该卡片的座右铭槽位上，不扰动交替模式
            else
                targetStep = quotePos;
            return true;
        }

        sealed class PlaybackSlot
        {
            internal int GroupIndex;
            internal int PageIndex;
            internal string CardKey;
        }

        List<PlaybackSlot> BuildPlaybackSlotIndex(MottoPreferences mottos)
        {
            var slots = new List<PlaybackSlot>();
            int groupIndex = MottoPreferences.InRange(mottos.SelectedGroup, mottos.Groups.Count);
            for (int i = 0; i < mottos.Groups.Count; i++)
            {
                if (i != groupIndex && mottos.Order != (int)MottoOrder.AllGroups) continue;
                MottoGroup group = mottos.Groups[i];
                if (group == null || group.Lines == null || group.PageCount <= 0) continue;
                int first = MottoPreferences.InRange(group.FirstLine, group.Lines.Count) / (group.PairLines ? 2 : 1);
                if (mottos.Order == (int)MottoOrder.Fixed)
                {
                    slots.Add(new PlaybackSlot { GroupIndex = i, PageIndex = first, CardKey = ResolveCardKeyForMottoPage(group, first) });
                }
                else
                {
                    for (int p = 0; p < group.PageCount; p++)
                        slots.Add(new PlaybackSlot { GroupIndex = i, PageIndex = p, CardKey = ResolveCardKeyForMottoPage(group, p) });
                }
            }
            return slots;
        }

        static int ComputePlaybackStart(MottoPreferences mottos)
        {
            int groupIndex = MottoPreferences.InRange(mottos.SelectedGroup, mottos.Groups.Count);
            if (mottos.Order == (int)MottoOrder.Fixed) return 0;
            int count = 0;
            for (int i = 0; i < mottos.Groups.Count; i++)
            {
                if (i != groupIndex && mottos.Order != (int)MottoOrder.AllGroups) continue;
                MottoGroup group = mottos.Groups[i];
                if (group == null || group.Lines == null || group.PageCount <= 0) continue;
                int first = MottoPreferences.InRange(group.FirstLine, group.Lines.Count) / (group.PairLines ? 2 : 1);
                if (i == groupIndex) return count + first;
                count += group.PageCount;
            }
            return 0;
        }

        string ResolveCardKeyForMottoPage(MottoGroup group, int pageIndex)
        {
            string builtinGroup = MatchUneditedBuiltinGroupKey(group);
            if (builtinGroup != null)
            {
                int idx = 0;
                for (int i = 0; i < builtinCatalog.Length; i++)
                {
                    if (String.Equals(builtinCatalog[i].GroupKey, builtinGroup, StringComparison.Ordinal))
                    {
                        if (idx == pageIndex) return builtinCatalog[i].CardKey;
                        idx++;
                    }
                }
            }

            var st = CurrentState;
            if (st == null) return "";
            string cleanName = ReadingState.SanitizeTextForLoad(group.Name, ReadingGroupRecord.MaxGroupNameLength);
            string targetFp = FingerprintPages(ExtractMottoPages(group));
            ReadingGroupRecord matchedGroup = null;
            ReadingGroupRecord firstByName = null;
            for (int i = 0; i < st.Groups.Count; i++)
            {
                var g = st.Groups[i];
                if (g == null || g.Deleted || !g.GroupKey.StartsWith(MottoGroupPrefix, StringComparison.Ordinal)) continue;
                if (!String.Equals(g.GroupName, cleanName, StringComparison.Ordinal)) continue;
                if (firstByName == null) firstByName = g;
                var candidateCards = CollectGroupCardsSorted(st, g.GroupKey);
                var candPairs = new List<KeyValuePair<string, string>>(candidateCards.Count);
                for (int c = 0; c < candidateCards.Count; c++)
                    candPairs.Add(new KeyValuePair<string, string>(candidateCards[c].Line1 ?? "", candidateCards[c].Line2 ?? ""));
                if (String.Equals(FingerprintPages(candPairs), targetFp, StringComparison.Ordinal))
                {
                    matchedGroup = g;
                    break;
                }
            }
            if (matchedGroup == null) matchedGroup = firstByName;
            if (matchedGroup == null) return "";
            var groupCards = CollectGroupCardsSorted(st, matchedGroup.GroupKey);
            if (pageIndex >= 0 && pageIndex < groupCards.Count)
                return groupCards[pageIndex].CardKey;
            return "";
        }

        static List<ReadingCardRecord> CollectGroupCardsSorted(ReadingState st, string groupKey)
        {
            var groupCards = new List<ReadingCardRecord>();
            for (int i = 0; i < st.Cards.Count; i++)
            {
                var c = st.Cards[i];
                if (c != null && !c.Deleted && String.Equals(c.GroupKey, groupKey, StringComparison.Ordinal))
                    groupCards.Add(c);
            }
            groupCards.Sort(delegate(ReadingCardRecord a, ReadingCardRecord b) { return a.SortOrder.CompareTo(b.SortOrder); });
            return groupCards;
        }

        // ===== 内部原子提交与回滚实现 =====

        delegate bool StateMutator(ReadingState state, out string errorCode, out string errorMessage);

        bool ExecuteMutation(string op, int session, long expectedRev, int seq, string affectedCardKey, StateMutator mutator, out ReadingMutationResult result)
        {
            string dKey = DedupeKey(session, expectedRev, seq);
            if (TryReplayDedupe(dKey, seq, out result)) return result.Ok;

            ReadingState current = CurrentState;
            if (envelope.IsFutureSchemaReadOnly)
            {
                result = new ReadingMutationResult
                {
                    Ok = false,
                    ReadOnly = true,
                    Op = op,
                    Code = "readonly-schema",
                    Message = envelope.FutureSchemaDiagnostic(),
                    Revision = current.Revision,
                    AffectedCardKey = affectedCardKey ?? "",
                    UpdatedCard = FindResolvedCard(affectedCardKey, false)
                };
                return false;
            }

            if (expectedRev != current.Revision)
            {
                result = new ReadingMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = "stale-rev",
                    Message = "书院阅读状态已更新，请以最新状态为准。",
                    Revision = current.Revision,
                    AffectedCardKey = affectedCardKey ?? "",
                    UpdatedCard = FindResolvedCard(affectedCardKey, false)
                };
                return false;
            }

            ReadingState prevState = envelope.ReadingState == null ? null : envelope.ReadingState.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;

            ReadingState live = envelope.EnsureReadingState();
            live.Normalize();

            string code, msg;
            if (!mutator(live, out code, out msg))
            {
                envelope.ReadingState = prevState;
                result = new ReadingMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = code,
                    Message = msg,
                    Revision = prevState == null ? 0 : prevState.Revision,
                    AffectedCardKey = affectedCardKey ?? "",
                    UpdatedCard = FindResolvedCard(affectedCardKey, false)
                };
                return false;
            }

            live.Revision = live.Revision < Int64.MaxValue ? live.Revision + 1 : 1;
            live.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                // 写入失败严格回滚内存状态与修订号，前端绝不显示假成功！
                envelope.ReadingState = prevState;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                result = new ReadingMutationResult
                {
                    Ok = false,
                    Op = op,
                    Code = "write-failed",
                    Message = String.IsNullOrEmpty(store.LastError) ? "书院记录保存失败，已恢复原状。" : store.LastError,
                    Revision = prevState == null ? 0 : prevState.Revision,
                    AffectedCardKey = affectedCardKey ?? "",
                    UpdatedCard = FindResolvedCard(affectedCardKey, false)
                };
                return false;
            }

            result = new ReadingMutationResult
            {
                Ok = true,
                Duplicate = false,
                ReadOnly = false,
                Op = op,
                Code = "",
                Message = String.IsNullOrEmpty(msg) ? "已保存书院阅读记录。" : msg,
                Revision = live.Revision,
                AffectedCardKey = affectedCardKey ?? "",
                UpdatedCard = FindResolvedCard(affectedCardKey, false)
            };
            if (seq > 0) RememberDedupe(dKey, result);
            return true;
        }

        bool CommitDirectChange(Action<ReadingState> mutator, out string error)
        {
            error = "";
            if (envelope.IsFutureSchemaReadOnly)
            {
                error = envelope.FutureSchemaDiagnostic();
                return false;
            }
            ReadingState prevState = envelope.ReadingState == null ? null : envelope.ReadingState.Copy();
            int prevEnvRev = envelope.Revision;
            long prevEnvTicks = envelope.UpdatedUtcTicks;

            ReadingState live = envelope.EnsureReadingState();
            live.Normalize();
            mutator(live);
            live.Revision = live.Revision < Int64.MaxValue ? live.Revision + 1 : 1;
            live.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
            envelope.BumpRevision();

            if (!store.Save(envelope))
            {
                envelope.ReadingState = prevState;
                envelope.Revision = prevEnvRev;
                envelope.UpdatedUtcTicks = prevEnvTicks;
                error = String.IsNullOrEmpty(store.LastError) ? "书院数据写入失败，已恢复原状。" : store.LastError;
                return false;
            }
            return true;
        }

        bool GroupExistsInState(ReadingState live, string groupKey)
        {
            if (!HomeCatalog.IsSafeOpaqueKey(groupKey)) return false;
            if (ReadingCatalog.IsBuiltinGroupKey(groupKey)) return true;
            return FindGroupRecord(live, groupKey) != null;
        }

        ResolvedReadingCard FindResolvedCardInState(ReadingState live, string cardKey)
        {
            if (!HomeCatalog.IsSafeOpaqueKey(cardKey)) return null;
            var bc = FindBuiltinCard(cardKey);
            var ov = FindCardRecord(live, cardKey);
            if (bc != null)
            {
                if (ov != null && ov.Deleted) return null;
                string gKey = (ov != null && GroupExistsInState(live, ov.GroupKey)) ? ov.GroupKey : bc.GroupKey;
                return new ResolvedReadingCard
                {
                    CardKey = bc.CardKey,
                    TextVersion = (ov != null && ov.UserEdited) ? ov.TextVersion : bc.TextVersion,
                    GroupKey = gKey,
                    GroupName = ResolveGroupName(live, gKey),
                    IsBuiltin = true,
                    UserEdited = ov != null && ov.UserEdited,
                    Favorite = ov != null && ov.Favorite,
                    SortOrder = (ov != null && ov.SortOrder > 0) ? ov.SortOrder : bc.CardOrder
                };
            }
            if (ov != null && !ov.Deleted && !ov.IsBuiltin)
            {
                return new ResolvedReadingCard
                {
                    CardKey = ov.CardKey,
                    TextVersion = ov.TextVersion > 0 ? ov.TextVersion : 1,
                    GroupKey = ov.GroupKey,
                    GroupName = ResolveGroupName(live, ov.GroupKey),
                    IsBuiltin = false,
                    UserEdited = true,
                    Favorite = ov.Favorite,
                    SortOrder = ov.SortOrder
                };
            }
            return null;
        }

        static string ResolveGroupName(ReadingState live, string groupKey)
        {
            var custom = FindGroupRecord(live, groupKey);
            if (custom != null && !String.IsNullOrEmpty(custom.GroupName)) return custom.GroupName;
            var bg = ReadingCatalog.FindBuiltinGroup(groupKey);
            if (bg != null) return bg.GroupName;
            return "个人分组";
        }

        static int NextGroupOrder(ReadingState live)
        {
            int max = ReadingCatalog.BuiltinGroups.Length - 1;
            if (live != null && live.Groups != null)
            {
                for (int i = 0; i < live.Groups.Count; i++)
                    if (live.Groups[i] != null && !live.Groups[i].Deleted && live.Groups[i].Order > max)
                        max = live.Groups[i].Order;
            }
            return max + 1;
        }

        int NextCardOrderInGroup(ReadingState live, string groupKey)
        {
            int max = -1;
            for (int i = 0; i < builtinCatalog.Length; i++)
                if (String.Equals(builtinCatalog[i].GroupKey, groupKey, StringComparison.Ordinal) && builtinCatalog[i].CardOrder > max)
                    max = builtinCatalog[i].CardOrder;
            if (live != null && live.Cards != null)
            {
                for (int i = 0; i < live.Cards.Count; i++)
                    if (live.Cards[i] != null && !live.Cards[i].Deleted &&
                        String.Equals(live.Cards[i].GroupKey, groupKey, StringComparison.Ordinal) &&
                        live.Cards[i].SortOrder > max)
                        max = live.Cards[i].SortOrder;
            }
            return max + 1;
        }

        static void ApplyFavoriteFlag(ReadingState live, ResolvedReadingCard card, bool favorite)
        {
            var existing = FindCardRecord(live, card.CardKey);
            if (existing == null)
            {
                if (!favorite) return;
                live.Cards.Add(new ReadingCardRecord
                {
                    CardKey = card.CardKey,
                    TextVersion = card.TextVersion,
                    GroupKey = card.GroupKey,
                    GroupName = card.GroupName,
                    IsBuiltin = card.IsBuiltin,
                    UserEdited = false,
                    Favorite = true,
                    Deleted = false,
                    SortOrder = card.SortOrder,
                    UpdatedUtcTicks = DateTime.UtcNow.Ticks
                });
                return;
            }
            existing.Favorite = favorite;
            existing.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
        }

        static void PurgeOrTombstoneCard(ReadingState live, string cardKey, bool isBuiltin)
        {
            if (isBuiltin)
            {
                var existing = FindCardRecord(live, cardKey);
                if (existing == null)
                {
                    existing = new ReadingCardRecord { CardKey = cardKey, IsBuiltin = true };
                    live.Cards.Add(existing);
                }
                existing.Deleted = true;
                existing.Favorite = false;
                existing.UserEdited = false;
                existing.EditedFields = null;
                existing.Title = "";
                existing.Line1 = "";
                existing.Line2 = "";
                existing.SourceBook = "";
                existing.JuanChapter = "";
                existing.Edition = "";
                existing.VariantNote = "";
                existing.GlossNote = "";
                existing.GroupName = "";
                existing.UpdatedUtcTicks = DateTime.UtcNow.Ticks;
            }
            else
            {
                // 自定义卡彻底物理删除，绝不留任何正文墓碑
                live.Cards.RemoveAll(delegate(ReadingCardRecord c) { return c == null || String.Equals(c.CardKey, cardKey, StringComparison.Ordinal); });
            }
            CleanupDanglingCardReferences(live, cardKey);
        }

        static void CleanupDanglingCardReferences(ReadingState live, string cardKey)
        {
            if (live == null || String.IsNullOrEmpty(cardKey)) return;
            if (live.Reviews != null) live.Reviews.Remove(cardKey);
            if (live.UndoStack != null)
                live.UndoStack.RemoveAll(delegate(ReadingUndoEntry u) { return u == null || String.Equals(u.CardKey, cardKey, StringComparison.Ordinal); });
            if (live.Prefs != null)
            {
                if (String.Equals(live.Prefs.MiniCursorCardKey, cardKey, StringComparison.Ordinal)) live.Prefs.MiniCursorCardKey = "";
                if (String.Equals(live.Prefs.AcademyCursorCardKey, cardKey, StringComparison.Ordinal)) live.Prefs.AcademyCursorCardKey = "";
                if (String.Equals(live.Prefs.PavilionCursorCardKey, cardKey, StringComparison.Ordinal)) live.Prefs.PavilionCursorCardKey = "";
            }
        }
    }
}
