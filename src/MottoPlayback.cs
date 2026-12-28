// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;

namespace Forestime
{
    public enum MottoOrder { Fixed, CurrentGroup, AllGroups }

    [DataContract]
    public sealed class MottoGroup : INotifyPropertyChanged
    {
        string name;
        [DataMember] public string Name
        {
            get { return name; }
            set { if (name == value) return; name = value; if (PropertyChanged != null) PropertyChanged(this, new PropertyChangedEventArgs("Name")); }
        }
        [DataMember] public List<string> Lines = new List<string>();
        [DataMember] public int FirstLine;
        [DataMember(EmitDefaultValue=false)] public bool PairLines;
        [DataMember(EmitDefaultValue=false)] public bool YangmingPreset;
        public string CountLabel { get { return Lines.Count + " 行"; } }
        internal int PageCount { get { return PairLines ? (Lines.Count + 1) / 2 : Lines.Count; } }
        internal string Page(int page)
        {
            if (!PairLines || Lines.Count == 1) return Lines[page];
            int line = 2 * page;
            return Lines[line] + "\n" + Lines[(line + 1) % Lines.Count];
        }
        public event PropertyChangedEventHandler PropertyChanged;

        public void ReplaceText(string text)
        {
            string selected = FirstLine >= 0 && FirstLine < Lines.Count ? Lines[FirstLine] : null;
            var updated = new List<string>();
            using (var reader = new StringReader(text ?? ""))
            {
                string line;
                while ((line = reader.ReadLine()) != null)
                    if (!String.IsNullOrWhiteSpace(line)) updated.Add(line.Trim());
            }
            if (selected != null && (FirstLine >= updated.Count || updated[FirstLine] != selected))
            {
                int match = updated.IndexOf(selected);
                if (match >= 0) FirstLine = match;
            }
            Lines = updated;
            FirstLine = MottoPreferences.InRange(FirstLine, Lines.Count);
            if (PropertyChanged != null) PropertyChanged(this, new PropertyChangedEventArgs("CountLabel"));
        }
    }

    [DataContract]
    public sealed class MottoPreferences
    {
        public const string DefaultText = "按照自己的节奏来。";
        public const int DefaultSeconds = 8;
        [DataMember] public List<MottoGroup> Groups = new List<MottoGroup> { new MottoGroup { Name = "默认分组", Lines = new List<string> { DefaultText } } };
        [DataMember] public int SelectedGroup;
        [DataMember] public int Order;
        [DataMember] public int Seconds = DefaultSeconds;
        [DataMember(EmitDefaultValue=false)] public bool SutrasInstalled;

        internal bool InstallSutras()
        {
            if (SutrasInstalled) return false;
            SelectedGroup = AddReadingGroup(SutraMottos.Prajna());
            AddReadingGroup(SutraMottos.Questions());
            Order = (int)MottoOrder.CurrentGroup;
            SutrasInstalled = true;
            return true;
        }

        int AddReadingGroup(MottoGroup text)
        {
            int found = Groups.FindIndex(g => g.Name == text.Name &&
                (g.Lines.SequenceEqual(text.Lines) || SutraMottos.IsPreviousPrajna(g)));
            if (found >= 0)
            {
                Groups[found].PairLines = true;
                return found;
            }
            Groups.Add(text);
            return Groups.Count - 1;
        }

        internal int SelectYangming()
        {
            long unusedStep = 0;
            MergePreviousYangming(MiniCaptionMode.Motto, ref unusedStep);
            int index = Groups.FindIndex(YangmingReadings.Current);
            if (index < 0)
            {
                Groups.Add(YangmingReadings.Create(Groups));
                index = Groups.Count - 1;
            }
            SelectedGroup = index;
            Order = (int)MottoOrder.CurrentGroup;
            return index;
        }

        internal bool MergePreviousYangming(MiniCaptionMode mode, ref long step)
        {
            var main = Groups.Find(YangmingReadings.OriginalMain);
            var chronicle = Groups.Find(YangmingReadings.OriginalChronicle);
            if (main == null && chronicle == null) return false;

            var selected = Groups[SelectedGroup];
            long quoteStep = mode == MiniCaptionMode.Alternating ? step / 2 : step;
            string bookmark = new MottoPlayback(this).At(MiniCaptionMode.Motto, quoteStep, null, null);
            var combined = Groups.Find(YangmingReadings.Current);
            if (combined == null)
            {
                combined = YangmingReadings.Create(Groups);
                combined.FirstLine = main == null ? 2 * YangmingReadings.ChroniclePage : main.FirstLine;
                Groups.Insert(Groups.IndexOf(main ?? chronicle), combined);
            }
            if (selected == chronicle && chronicle != null) combined.FirstLine = 2 * YangmingReadings.ChroniclePage;
            if (selected == main && main != null) combined.FirstLine = main.FirstLine;
            if (main != null) Groups.Remove(main);
            if (chronicle != null) Groups.Remove(chronicle);
            bool selectedOld = selected == main || selected == chronicle;
            SelectedGroup = Groups.IndexOf(selectedOld ? combined : selected);
            step = new MottoPlayback(this).StepForPage(bookmark, mode, step);
            return true;
        }

        internal bool CorrectUneditedPrajna()
        {
            bool changed = false;
            foreach (var group in Groups.Where(SutraMottos.IsPreviousPrajna))
            {
                group.Lines[14] = "波波度一生，到头还自懊。";
                group.Lines[16] = "自若无道心，暗行不见道。";
                changed = true;
            }
            return changed;
        }

        internal static int InRange(int index, int count) { return Math.Max(0, Math.Min(index, count - 1)); }
        public void Normalize()
        {
            if (Groups == null) Groups = new List<MottoGroup>();
            var selected = SelectedGroup >= 0 && SelectedGroup < Groups.Count ? Groups[SelectedGroup] : null;
            Groups.RemoveAll(g => g == null);
            if (Groups.Count == 0) Groups.Add(new MottoGroup { Name = "默认分组" });
            SelectedGroup = selected == null ? InRange(SelectedGroup, Groups.Count) : Groups.IndexOf(selected);
            for (int i = 0; i < Groups.Count; i++)
            {
                MottoGroup group = Groups[i];
                group.Name = String.IsNullOrWhiteSpace(group.Name) ? "分组 " + (i + 1) : group.Name.Trim();
                if (group.Lines == null) group.Lines = new List<string>();
                group.Lines.RemoveAll(String.IsNullOrWhiteSpace);
                for (int line = 0; line < group.Lines.Count; line++) group.Lines[line] = group.Lines[line].Trim();
                group.FirstLine = InRange(group.FirstLine, group.Lines.Count);
            }
            if (!Enum.IsDefined(typeof(MottoOrder), Order)) Order = (int)MottoOrder.Fixed;
            if (Seconds < 1) Seconds = DefaultSeconds;
        }
        public MottoPreferences Copy()
        {
            return new MottoPreferences { SelectedGroup = SelectedGroup, Order = Order, Seconds = Seconds, SutrasInstalled = SutrasInstalled,
                Groups = Groups.Select(g => new MottoGroup { Name = g.Name, Lines = new List<string>(g.Lines), FirstLine = g.FirstLine,
                    PairLines = g.PairLines, YangmingPreset = g.YangmingPreset }).ToList() };
        }
    }

    // CBETA 宗宝本《六祖大师法宝坛经》T48 no. 2008。每行一联，以简体和现代句读显示。
    internal static class SutraMottos
    {
        internal static bool IsPreviousPrajna(MottoGroup group)
        {
            if (group == null || group.Lines == null || group.Name != "坛经无相颂 · 般若品") return false;
            var previous = Prajna().Lines;
            previous[14] = "波波度一生，到头还自怜。";
            previous[16] = "自若无道心，闲行不见道。";
            return group.Lines.SequenceEqual(previous);
        }

        internal static MottoGroup Prajna()
        {
            return new MottoGroup { Name = "坛经无相颂 · 般若品", PairLines = true, Lines = new List<string> {
                "说通及心通，如日处虚空。", "唯传见性法，出世破邪宗。",
                "法即无顿渐，迷悟有迟疾。", "只此见性门，愚人不可悉。",
                "说即虽万般，合理还归一。", "烦恼暗宅中，常须生慧日。",
                "邪来烦恼至，正来烦恼除。", "邪正俱不用，清净至无余。",
                "菩提本自性，起心即是妄。", "净心在妄中，但正无三障。",
                "世人若修道，一切尽不妨。", "常自见己过，与道即相当。",
                "色类自有道，各不相妨恼。", "离道别觅道，终身不见道。",
                "波波度一生，到头还自懊。", "欲得见真道，行正即是道。",
                "自若无道心，暗行不见道。", "若真修道人，不见世间过。",
                "若见他人非，自非却是左。", "他非我不非，我非自有过。",
                "但自却非心，打除烦恼破。", "憎爱不关心，长伸两脚卧。",
                "欲拟化他人，自须有方便。", "勿令彼有疑，即是自性现。",
                "佛法在世间，不离世间觉。", "离世觅菩提，恰如求兔角。",
                "正见名出世，邪见是世间。", "邪正尽打却，菩提性宛然。",
                "此颂是顿教，亦名大法船。", "迷闻经累劫，悟则刹那间。"
            } };
        }
        internal static MottoGroup Questions()
        {
            return new MottoGroup { Name = "坛经无相颂 · 疑问品", PairLines = true, Lines = new List<string> {
                "心平何劳持戒，行直何用修禅。", "恩则孝养父母，义则上下相怜。",
                "让则尊卑和睦，忍则众恶无喧。", "若能钻木出火，淤泥定生红莲。",
                "苦口的是良药，逆耳必是忠言。", "改过必生智慧，护短心内非贤。",
                "日用常行饶益，成道非由施钱。", "菩提只向心觅，何劳向外求玄。",
                "听说依此修行，西方只在目前。"
            } };
        }
    }

    // 只在设置变化时编排顺序，迷你窗刷新时直接按经过的时间取句。
    public sealed class MottoPlayback
    {
        readonly List<string> lines = new List<string>();
        readonly int start;
        readonly long periodMs;
        internal IEnumerable<string> Pages { get { return lines; } }
        public bool HasPairs { get; private set; }
        public MottoPlayback(MottoPreferences preferences)
        {
            int groupIndex = MottoPreferences.InRange(preferences.SelectedGroup, preferences.Groups.Count);
            for (int i = 0; i < preferences.Groups.Count; i++)
            {
                if (i != groupIndex && preferences.Order != (int)MottoOrder.AllGroups) continue;
                MottoGroup group = preferences.Groups[i];
                int first = MottoPreferences.InRange(group.FirstLine, group.Lines.Count) / (group.PairLines ? 2 : 1);
                if (group.PairLines && group.Lines.Count > 1) HasPairs = true;
                if (preferences.Order == (int)MottoOrder.Fixed)
                {
                    if (group.PageCount > 0) lines.Add(group.Page(first));
                }
                else
                {
                    if (i == groupIndex) start = lines.Count + first;
                    for (int page = 0; page < group.PageCount; page++) lines.Add(group.Page(page));
                }
            }
            if (lines.Count == 0) lines.Add(MottoPreferences.DefaultText);
            int seconds = preferences.Seconds;
            periodMs = 1000L * (seconds > 0 ? seconds : MottoPreferences.DefaultSeconds);
        }
        public bool Changes(MiniCaptionMode mode)
        {
            return mode == MiniCaptionMode.Alternating || (mode == MiniCaptionMode.Motto && lines.Count > 1);
        }
        public long Step(long elapsedMs) { return Math.Max(0L, elapsedMs) / periodMs; }
        internal long WrapStep(MiniCaptionMode mode, long value)
        {
            return Math.Max(0L, value) % (lines.Count * (mode == MiniCaptionMode.Alternating ? 2L : 1L));
        }
        internal long StepForPage(string page, MiniCaptionMode mode, long originalStep)
        {
            bool alternate = mode == MiniCaptionMode.Alternating;
            long wrapped = WrapStep(mode, originalStep);
            string current = At(MiniCaptionMode.Motto, alternate ? wrapped / 2 : wrapped, null, null);
            string corrected = YangmingReadings.CorrectBookmark(page);
            if (current == page || current == corrected) return wrapped;
            int index = lines.IndexOf(page);
            if (index < 0 && corrected != page) index = lines.IndexOf(corrected);
            if (index < 0) return 0;
            long position = (index - start + (long)lines.Count) % lines.Count;
            return alternate ? 2 * position + wrapped % 2 : position;
        }
        internal long Turn(MiniCaptionMode mode, long step, int direction)
        {
            long cycle = lines.Count * (mode == MiniCaptionMode.Alternating ? 2L : 1L);
            long offset = mode == MiniCaptionMode.Alternating && step % 2 == 1 ? 2 : 1;
            return (WrapStep(mode, step) + cycle + direction * offset) % cycle;
        }
        public static bool UsesTaskName(MiniCaptionMode mode) { return mode == MiniCaptionMode.TaskName || mode == MiniCaptionMode.Alternating; }
        public string At(MiniCaptionMode mode, long step, string taskName, string automatic)
        {
            if (mode == MiniCaptionMode.Automatic) return automatic;
            step = Math.Max(0L, step);
            if (mode == MiniCaptionMode.TaskName || (mode == MiniCaptionMode.Alternating && step % 2 == 0)) return taskName;
            long quote = mode == MiniCaptionMode.Alternating ? step / 2 : step;
            return lines[(int)((start + quote % lines.Count) % lines.Count)];
        }
    }
}
