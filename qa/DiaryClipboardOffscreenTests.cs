// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using Forestime;

static partial class JournalOffscreenTests
{
    // 根据文本框实际注册的按键和命令目标走 WPF 路由，不发送系统按键。
    static void DiaryShortcut(TextBox box, Key key)
    {
        var binding = box.InputBindings.OfType<KeyBinding>().Single(b => b.Key == key && b.Modifiers == ModifierKeys.Control);
        var command = (RoutedCommand)binding.Command;
        Check(binding.CommandTarget == box && command.CanExecute(null, box), "Ctrl+" + key + " targets the current journal field");
        command.Execute(null, binding.CommandTarget);
    }

    static void DiaryClipboardControls(Application app, string output)
    {
        var book = new DiaryBook();
        string today = DiaryKey(DateTime.Today), yesterday = DiaryKey(DateTime.Today.AddDays(-1));
        book.Entries[yesterday] = new DiaryEntry { Priority = "复查横轴单位" };
        WithController(app, Path.Combine(output, "diary-clipboard"), new SavedState { SoundEnabled = false },
            delegate(DesktopController owner, Window main, StateStore store)
        {
            string clip = null;
            int reads = 0;
            bool busy = false;
            owner.GetType().GetField("ReadDiaryClipboard", internals).SetValue(owner, new Func<string>(delegate
            {
                reads++;
                if (busy) throw new ExternalException("test");
                return clip;
            }));
            owner.GetType().GetField("WriteDiaryClipboard", internals).SetValue(owner, new Action<string>(s =>
            {
                if (busy) throw new ExternalException("test");
                clip = s;
            }));
            var windows = new List<Window>(); QuietPresenter(owner, windows);
            Click(E<Button>(main, "StartButton"));
            var deadline = store.Load().Timer.DeadlineTicks;
            Call(owner, "DiaryTick", DateTime.UtcNow);
            var prompt = Pane(owner, "diaryPane"); Layout(prompt);
            var prior = In<TextBox>(prompt).Single(t => t.Name == "YesterdayText");
            DiaryShortcut(prior, Key.A); DiaryShortcut(prior, Key.C);
            Check(clip == "复查横轴单位" && prior.IsReadOnly && !prior.InputBindings.OfType<KeyBinding>().Any(b => b.Key == Key.V),
                "yesterday can be selected and copied without allowing a write");
            var fields = Field<TextBox[]>(owner, "diaryFields");
            Check(reads == 0, "navigation, rendering and copy never read the clipboard");
            for (int i = 0; i < 3; i++)
            {
                string next = clip;
                DiaryShortcut(fields[i], Key.V);
                Check(fields[i].Text == next && fields[i].SelectionStart == next.Length && fields[i].SelectionLength == 0,
                    "prompt paste leaves caret after inserted text");
                fields[i].Select(0,2);
                DiaryShortcut(fields[i], Key.C);
                Check(clip == next.Substring(0,2) && fields[i].Text == next, "prompt copies only the selected range");
                clip = "重新检查";
                DiaryShortcut(fields[i], Key.V);
                Check(fields[i].Text == "重新检查" + next.Substring(2), "paste replaces selected text in the prompt");
                clip = "写下计划" + i;
            }
            fields[0].Select(0,4);
            busy = true;
            var before = fields[0].Text;
            DiaryShortcut(fields[0], Key.X); DiaryShortcut(fields[0], Key.V);
            Check(fields[0].Text == before && fields[0].SelectedText == "重新检查" &&
                In<TextBlock>(prompt).Any(t => t.Text.Contains("剪贴板正忙")), "busy clipboard never destroys a selection");
            busy = false;
            clip = "";
            DiaryShortcut(fields[0], Key.V);
            Check(fields[0].Text == before, "nontext or empty clipboard keeps existing text");
            clip = new string('字',8001);
            DiaryShortcut(fields[0], Key.V);
            Check(fields[0].Text == before && In<TextBlock>(prompt).Any(t => t.Text.Contains("8000")), "oversized paste is rejected intact");
            DiaryShortcut(fields[0], Key.X);
            Check(clip == "重新检查" && fields[0].Text == before.Substring(4), "successful cut updates the draft");
            DiaryShortcut(fields[0], Key.V);
            Check(fields[0].Text == before, "cut and paste round trip");
            DiaryShortcut(fields[1], Key.A);
            clip = "先检查数据\n再核对坐标 🌱";
            var menuPaste = fields[1].ContextMenu.Items.OfType<MenuItem>().Single(m => m.Command == ApplicationCommands.Paste);
            Check(menuPaste.CommandTarget == fields[1] && menuPaste.InputGestureText == "Ctrl+V", "menu targets the same command");
            ((RoutedCommand)menuPaste.Command).Execute(null, menuPaste.CommandTarget);
            string multiline = "先检查数据\r\n再核对坐标 🌱";
            Check(fields[1].Text == multiline, "Unicode and line breaks survive a plain text paste");
            Click(ActionButton(prompt,"打开日志专页")); Layout(main);
            var editors = Field<TextBox[]>(owner, "libraryFields");
            Check(editors[1].Text == multiline && editors[0].Text == before, "pasted draft transfers from prompt to main page");
            for (int i = 0; i < 3; i++)
            {
                var editor = editors[i];
                DiaryShortcut(editor, Key.A); DiaryShortcut(editor, Key.C);
                Check(clip == editor.Text, "main page copies a complete entry");
                clip = "第" + (i + 1) + "栏 · " + clip;
                DiaryShortcut(editor, Key.V);
                Check(editor.Text == clip, "main page replaces selection and preserves Chinese");
            }
            var parent = (Panel)editors[2].Parent;
            int index = parent.Children.IndexOf(editors[2]);
            var parameters = new HwndSourceParameters("Forestime offline diary undo") { WindowStyle = Int32.MinValue };
            parameters.SetPosition(-30000,-30000); parameters.SetSize(360,95);
            using (var hidden = new HwndSource(parameters))
            {
                var editor = editors[2];
                parent.Children.Remove(editor);
                hidden.RootVisual = editor;
                editor.Measure(new Size(360,95)); editor.Arrange(new Rect(0,0,360,95)); editor.UpdateLayout();
                string initial = editor.Text;
                editor.Select(1,1); clip = "第三项";
                DiaryShortcut(editor, Key.V);
                string after = editor.Text;
                Check(editor.CanUndo && editor.Undo() && editor.Text == initial, "a single undo restores the full selection");
                Check(editor.CanRedo && editor.Redo() && editor.Text == after, "paste can be redone");
                hidden.RootVisual = null; parent.Children.Insert(index, editor);
            }
            editors[2].Clear();
            Click(E<Button>(main,"DiarySave")); Layout(main);
            var answers = Field<TextBox[]>(owner, "libraryAnswers");
            var saved = ReadDiaryFile(store.DirectoryPath).Entries[today];
            Check(saved.Improve == editors[1].Text && saved.Priority == "", "pasted text persists in the diary database");
            DiaryShortcut(answers[1], Key.A); DiaryShortcut(answers[1], Key.C);
            Check(clip == saved.Improve && answers[1].IsReadOnly && E<Button>(main,"DiaryEdit").Visibility == Visibility.Visible,
                "reading mode copies without entering edit");
            busy = true;
            DiaryShortcut(answers[1], Key.V); busy = false;
            Check(E<Button>(main,"DiaryEdit").Visibility == Visibility.Visible && answers[1].Text == saved.Improve,
                "failed paste remains in read mode");
            answers[1].Select(0,3); clip = "本周";
            DiaryShortcut(answers[1],Key.V);
            Check(E<Button>(main,"DiaryEdit").Visibility == Visibility.Collapsed && editors[1].Text == "本周" + saved.Improve.Substring(3) &&
                ReadDiaryFile(store.DirectoryPath).Entries[today].Improve == saved.Improve, "read mode paste stages changes in the correct field only");
            Click(E<Button>(main,"DiaryCancel")); Layout(main);
            Check(answers[1].Text == saved.Improve, "cancel restores the saved journal");
            clip = "明天交稿";
            DiaryShortcut(answers[2],Key.V);
            Check(editors[2].Text == clip, "blank answer placeholder never becomes journal text");
            Click(E<Button>(main,"DiarySave")); Layout(main);
            var final = ReadDiaryFile(store.DirectoryPath);
            Check(final.Entries[today].Priority == clip && final.Entries[yesterday].Priority == "复查横轴单位" &&
                store.Load().Timer.DeadlineTicks == deadline, "saving updates only the intended day and does not affect the deadline");
            Check(!main.IsVisible && windows.All(w=>!w.IsVisible), "all journal shortcut checks ran offscreen");
        }, false, directory => SeedDiary(directory,book));
    }
}
