// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using Forestime;

static partial class JournalOffscreenTests
{
    static void StickyNoteControls(Application app, string output)
    {
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true, DraftTaskName = "整理图表" };
        WithController(app, Path.Combine(output, "sticky-note"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Click(E<Button>(main, "StartButton"));
            long due = store.Load().Timer.DeadlineTicks;
            Call(owner, "EnsureMiniWidget");
            var mini = Field<Window>(owner, "mini");
            Rect area = SystemParameters.WorkArea;
            mini.Left = area.Left + 18; mini.Top = area.Top + 18;
            Call(owner, "RenderMini", DateTime.UtcNow);
            var compact = new Rect(mini.Left, mini.Top, mini.Width, mini.Height);
            Click(E<Button>(mini, "MiniQuickIdea")); Layout(mini);
            var draft = E<TextBox>(mini, "MiniIdeaDraft");
            var move = E<Thumb>(mini, "MiniIdeaMove");
            var resize = E<Thumb>(mini, "MiniIdeaResize");
            var zoom = E<Button>(mini, "MiniIdeaZoom");
            double originalHeight = draft.ActualHeight;
            const string text = "下次打开图稿时\r\n\r\n· 核对图 3 的横轴单位\r\n· 试试把两张对比图放在一起\r\n· 把需要讨论的问题记在图注旁边";
            draft.Text = text;
            move.RaiseEvent(new DragDeltaEventArgs(12, 10) { RoutedEvent = Thumb.DragDeltaEvent });
            move.RaiseEvent(new DragCompletedEventArgs(12, 10, false) { RoutedEvent = Thumb.DragCompletedEvent });
            Check(mini.Left == compact.Left + 12 && mini.Top == compact.Top + 10 && draft.Text == text, "title drag moves the note and does not edit the text");
            double left = mini.Left, top = mini.Top, width = mini.Width, height = mini.Height;
            Click(zoom); Layout(mini);
            Check(mini.Width > width && mini.Height > height && draft.ActualHeight > originalHeight && (string)zoom.Content == "还原",
                "one-click enlargement expands the writing area");
            Render(mini, Path.Combine(output, "sticky-mini.png"));
            Click(zoom);
            Check(mini.Width == width && mini.Height == height && mini.Left == left && mini.Top == top && (string)zoom.Content == "放大",
                "restore reverses the zoom and any screen-edge adjustment");
            resize.RaiseEvent(new DragDeltaEventArgs(64, 72) { RoutedEvent = Thumb.DragDeltaEvent }); Layout(mini);
            Check(mini.Width == width + 64 && mini.Height == height + 72 && draft.ActualHeight > originalHeight + 60 && draft.Text == text,
                "resize grip stretches the note and keeps its contents");
            Click(E<Button>(mini, "MiniIdeaClose"));
            Check(new Rect(mini.Left, mini.Top, mini.Width, mini.Height) == compact && store.Load().Ideas.Draft == text,
                "closing the note preserves the unsent text and restores the original timer position");
            Click(E<Button>(mini, "MiniQuickIdea"));
            Check(mini.Width == width + 64 && mini.Height == height + 72, "manual note size survives reopening in this session");
            resize.RaiseEvent(new DragDeltaEventArgs(-2000, -2000) { RoutedEvent = Thumb.DragDeltaEvent }); Layout(mini);
            Check(mini.Width >= 270 && draft.ActualHeight >= 50 && E<Button>(mini,"MiniIdeaSave").ActualWidth > 40,
                "shrinking cannot hide the editor or commit button");
            resize.RaiseEvent(new DragDeltaEventArgs(20000, 20000) { RoutedEvent = Thumb.DragDeltaEvent });
            Check(mini.Left + mini.Width <= area.Right + 0.1 && mini.Top + mini.Height <= area.Bottom + 0.1,
                "enlarging remains within the working area");

            Call(owner,"OpenIdeaInbox"); Click(E<Button>(main, "OpenStickyDraft"));
            var note = shown.Last();
            Click(E<Button>(main, "OpenStickyDraft"));
            var floating = Input(note, "便签草稿");
            Check(shown.Count == 1 && note.Topmost && note.ResizeMode == ResizeMode.CanResizeWithGrip && floating.Text == text,
                "main inbox opens a single pinned resizable note with the mini draft");
            Render(note, Path.Combine(output, "sticky-draft.png"));
            double previousHeight = floating.ActualHeight;
            note.Height += 110; note.Width += 60; Layout(note);
            Check(floating.ActualHeight > previousHeight + 100, "the writing area grows with its floating window");
            In<CheckBox>(note).Single(b => b.Name == "PinIdea").IsChecked = false;
            Check(!note.Topmost, "a note can stop floating without closing");
            floating.Text += "\r\n· 导出一张预览图";
            Check(floating.Text == draft.Text && draft.Text == E<TextBox>(main, "InboxDraft").Text,
                "all three draft views stay in sync");
            Click(ActionButton(note, "收起"));
            Check(store.Load().Ideas.Draft == draft.Text && store.Load().Ideas.Pending == 0, "hiding the floating draft leaves it unsent");
            Click(E<Button>(main, "OpenStickyDraft"));
            note = shown.Last();
            Click(ActionButton(note,"记下"));
            var saved = store.Load();
            Check(saved.Ideas.Pending == 1 && saved.Ideas.Entries.Single().Text.EndsWith("预览图") && saved.Timer.DeadlineTicks == due &&
                draft.Text == "" && Input(note, "便签草稿").Text == "" && !ActionButton(note,"记下").IsEnabled,
                "one submission clears the shared draft, keeps the pad open and leaves the timer unchanged");
            Layout(main); Click(In<Button>(main).Single(b => b.Name == "EditIdea"));
            Window savedNote = shown.Last(); TextBox editor = Input(savedNote, "想法");
            previousHeight = editor.ActualHeight;
            savedNote.Height += 150; Layout(savedNote);
            In<CheckBox>(savedNote).Single(b => b.Name == "PinIdea").IsChecked = true;
            Check(savedNote.Topmost && editor.ActualHeight > previousHeight + 140, "an existing idea can also be pinned and enlarged");
            Click(ActionButton(savedNote,"取消"));
            draft.Text = "还没记下的内容";
            var timer = Field<TimerEngine>(owner, "engine");
            Check(timer.Tick(timer.DeadlineUtc.AddMilliseconds(1)), "deadline reached while editing");
            Call(owner, "Complete");
            Check(draft.Text == "还没记下的内容" && Input(note,"便签草稿").Text == draft.Text && store.Load().Ideas.Draft == draft.Text,
                "timer completion does not erase an in-progress idea");
            Check(!mini.IsVisible && shown.All(w => !w.IsVisible), "all sticky-note checks stay offscreen");
        });
        WithController(app, Path.Combine(output, "sticky-note-retry"), new SavedState { SoundEnabled = false }, delegate(DesktopController owner, Window main, StateStore store)
        {
            var shown = new List<Window>(); QuietPresenter(owner, shown);
            Call(owner, "OpenIdeaInbox"); Click(E<Button>(main, "OpenStickyDraft"));
            Window note = shown.Last(); var input = Input(note, "便签草稿"); input.Text = "失败时保留这条草稿";
            using (File.Open(Path.Combine(store.DirectoryPath, "state.json"), FileMode.Open, FileAccess.Read, FileShare.Read))
                Click(ActionButton(note, "记下"));
            Check(input.Text == "失败时保留这条草稿" && store.Load().Ideas.Pending == 0 && In<TextBlock>(note).Any(t => t.Text.Contains("保存失败")),
                "a failed save keeps the draft visible and does not create an idea");
            Click(ActionButton(note, "记下"));
            Check(input.Text == "" && store.Load().Ideas.Pending == 1, "retry adds one idea");
        }, true);
    }
}
