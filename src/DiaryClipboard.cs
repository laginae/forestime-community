// SPDX-License-Identifier: MPL-2.0
using System;
using System.Runtime.InteropServices;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        // 只在用户执行命令时访问系统剪贴板。离屏测试替换为内存中的文本。
        internal Func<string> ReadDiaryClipboard = delegate
        {
            string value = Clipboard.GetText(TextDataFormat.UnicodeText);
            return String.IsNullOrEmpty(value) ? Clipboard.GetText(TextDataFormat.Text) : value;
        };
        internal Action<string> WriteDiaryClipboard = value => Clipboard.SetText(value, TextDataFormat.UnicodeText);

        TextBox DiaryReader(string title, TextBlock status, int answer = -1)
        {
            var box = new TextBox
            {
                IsReadOnly = true, IsUndoEnabled = false, IsReadOnlyCaretVisible = answer >= 0,
                TextWrapping = TextWrapping.Wrap, AcceptsReturn = true, Background = Brushes.Transparent,
                BorderThickness = new Thickness(0), Padding = new Thickness(0),
                Foreground = UiTheme.Get("Text"), FontSize = 15, Margin = new Thickness(0, 7, 0, 0)
            };
            AutomationProperties.SetName(box, title);
            EnableDiaryClipboard(box, status, answer);
            return box;
        }

        void EnableDiaryClipboard(TextBox box, TextBlock status, int answer = -1)
        {
            bool saved = answer >= 0;
            bool writable = !box.IsReadOnly;
            var menu = new ContextMenu();
            box.ContextMenu = menu;
            // 绑定到具体输入框，右键菜单和键盘都使用同一个选区。
            if (writable)
                DiaryCommand(box, menu, ApplicationCommands.Cut, Key.X, "剪切",
                    () => box.SelectionLength > 0, () => CopyDiaryText(box, status, true));
            DiaryCommand(box, menu, ApplicationCommands.Copy, Key.C, "复制",
                () => box.SelectionLength > 0 && (!saved || !String.IsNullOrWhiteSpace(libraryFields[answer].Text)),
                () => CopyDiaryText(box, status, false));
            if (writable || saved)
                DiaryCommand(box, menu, ApplicationCommands.Paste, Key.V, saved ? "粘贴为草稿" : "粘贴",
                    () => !diaryBroken && (writable ? !box.IsReadOnly : !libraryEditing && DiaryLibraryVisible),
                    () => PasteDiaryText(box, status, answer));
            DiaryCommand(box, menu, ApplicationCommands.SelectAll, Key.A, "全选",
                () => box.Text.Length > 0, box.SelectAll);
            if (writable)
            {
                menu.Items.Add(new Separator());
                menu.Items.Add(new MenuItem { Header = "撤销", Command = ApplicationCommands.Undo, CommandTarget = box, InputGestureText = "Ctrl+Z" });
                menu.Items.Add(new MenuItem { Header = "重做", Command = ApplicationCommands.Redo, CommandTarget = box, InputGestureText = "Ctrl+Y" });
            }
            box.ToolTip = saved ? "选中后按 Ctrl+C 复制，Ctrl+V 粘贴到修改草稿" :
                writable ? "Ctrl+C 复制，Ctrl+V 粘贴，Ctrl+X 剪切，Ctrl+A 全选" : "可选中文字，按 Ctrl+C 复制";
        }

        static void DiaryCommand(TextBox box, ContextMenu menu, RoutedCommand command, Key key, string title,
            Func<bool> enabled, Action run)
        {
            box.InputBindings.Add(new KeyBinding(command, key, ModifierKeys.Control) { CommandTarget = box });
            box.CommandBindings.Add(new CommandBinding(command,
                delegate(object sender, ExecutedRoutedEventArgs e)
                {
                    e.Handled = true;
                    if (enabled()) run();
                },
                delegate(object sender, CanExecuteRoutedEventArgs e)
                {
                    e.CanExecute = enabled(); e.Handled = true;
                }));
            menu.Items.Add(new MenuItem { Header = title, Command = command, CommandTarget = box, InputGestureText = "Ctrl+" + key });
        }

        static bool TryDiaryClipboard(TextBlock status, Action transfer)
        {
            try { transfer(); return true; }
            catch (ExternalException) { status.Text = "剪贴板正忙，原文已保留，请再试一次。"; }
            catch (UnauthorizedAccessException) { status.Text = "暂时无法访问剪贴板，请重试。"; }
            catch (System.Security.SecurityException) { status.Text = "暂时无法访问剪贴板，请重试。"; }
            return false;
        }

        void CopyDiaryText(TextBox box, TextBlock status, bool cut)
        {
            string text = box.SelectedText;
            int start = box.SelectionStart;
            if (text.Length == 0 || !TryDiaryClipboard(status, () => WriteDiaryClipboard(text))) return;
            if (cut && !box.IsReadOnly && box.SelectionStart == start && box.SelectedText == text)
                box.SelectedText = "";
            else status.Text = "已复制所选文字";
        }

        void PasteDiaryText(TextBox source, TextBlock status, int answer)
        {
            bool saved = answer >= 0;
            var editor = saved ? libraryFields[answer] : source;
            int start = source.SelectionStart, length = source.SelectionLength;
            string day = libraryDay, original = editor.Text, value = null;
            if (!TryDiaryClipboard(status, delegate { value = ReadDiaryClipboard(); })) return;
            if (String.IsNullOrEmpty(value))
            { status.Text = "剪贴板里没有可粘贴的文字。"; return; }
            if (editor.IsReadOnly || editor.Text != original || diaryBroken || (saved && (libraryDay != day || libraryEditing))) return;
            // 已保存的空栏显示「未填写」，占位文字不进入草稿。
            if (saved && String.IsNullOrWhiteSpace(original)) { start = 0; length = original.Length; }
            value = value.Replace("\r\n", "\n").Replace('\r', '\n').Replace("\n", Environment.NewLine);
            if (editor.MaxLength > 0 && value.Length > editor.MaxLength - original.Length + length)
            { status.Text = "每栏最多 " + editor.MaxLength + " 个字符，请分段粘贴。"; return; }
            if (saved)
            {
                libraryEditing = true;
                RefreshDiaryLibrary();
                if (window.IsActive) editor.Focus();
            }
            editor.BeginChange();
            try
            {
                editor.Select(start, length);
                editor.SelectedText = value;
                editor.Select(start + value.Length, 0);
            }
            finally { editor.EndChange(); }
            if (saved) status.Text = "已粘贴到草稿，点「保存日志」确认修改。";
            else if (diaryPane != null && diaryPane.Status == status) status.Text = "已粘贴";
        }
    }
}
