// SPDX-License-Identifier: MPL-2.0
using System;
using System.ComponentModel;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Threading;
using Forestime;

// 先验证线程专用桌面的名称，再创建真实窗口。整个测试不切换系统的输入桌面。
static class CornerFocusTests
{
    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern IntPtr CreateDesktop(string name, IntPtr device, IntPtr mode, int flags, uint access, IntPtr security);
    [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr desktop);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern IntPtr GetThreadDesktop(uint id);
    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool GetUserObjectInformation(IntPtr obj, int index, StringBuilder value, int bytes, out int needed);
    [DllImport("user32.dll")] static extern IntPtr GetActiveWindow();
    [DllImport("user32.dll")] static extern IntPtr GetFocus();
    [DllImport("user32.dll")] static extern IntPtr SetActiveWindow(IntPtr window);
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct StartupInfo
    {
        public int Size;
        public string Reserved, Desktop, Title;
        public int X, Y, Width, Height, Cols, Rows, Fill, Flags;
        public short Show, ReservedBytes;
        public IntPtr ReservedPtr, StdIn, StdOut, StdErr;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct ChildProcess { public IntPtr Process, Thread; public int ProcessId, ThreadId; }
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CreateProcess(string app, StringBuilder command, IntPtr processAttributes, IntPtr threadAttributes,
        bool inheritHandles, uint flags, IntPtr environment, string directory, ref StartupInfo startup, out ChildProcess child);
    [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr obj, uint milliseconds);
    [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr process, uint code);
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr process, out uint code);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    static readonly BindingFlags flags = BindingFlags.Instance | BindingFlags.NonPublic;
    static int checks;
    static void Check(bool test, string name) { if (!test) throw new Exception(name); checks++; }

    [STAThread]
    static int Main(string[] args)
    {
        if (args.Length == 3 && args[0] == "--private") return RunWorker(args[1], args[2]);
        if (args.Length != 1) return 1;
        string directory = Path.GetFullPath(args[0]);
        string result = Path.Combine(directory, "native-focus-result.txt");
        if (Directory.Exists(directory)) throw new IOException("Use a new, isolated profile directory.");
        string name = "Forestime-QA-" + Guid.NewGuid().ToString("N");
        IntPtr desktop = CreateDesktop(name, IntPtr.Zero, IntPtr.Zero, 0, 0x0083, IntPtr.Zero);
        if (desktop == IntPtr.Zero) { Console.Error.WriteLine(new Win32Exception()); return 1; }
        try
        {
            string program = Assembly.GetExecutingAssembly().Location;
            var arguments = new StringBuilder("\"" + program + "\" --private " + name + " \"" + directory + "\"");
            var startup = new StartupInfo { Size = Marshal.SizeOf(typeof(StartupInfo)), Desktop = name };
            ChildProcess child;
            if (!CreateProcess(program, arguments, IntPtr.Zero, IntPtr.Zero, false, 0x08000000, IntPtr.Zero,
                Path.GetDirectoryName(program), ref startup, out child)) throw new Win32Exception();
            try
            {
                if (WaitForSingleObject(child.Process, 30000) != 0)
                {
                    TerminateProcess(child.Process, 1);
                    throw new TimeoutException("Private focus test did not finish.");
                }
                uint code;
                if (!GetExitCodeProcess(child.Process, out code)) throw new Win32Exception();
                Console.WriteLine(File.Exists(result) ? File.ReadAllText(result) : "No result from private desktop.");
                return (int)code;
            }
            finally { CloseHandle(child.Thread); CloseHandle(child.Process); }
        }
        catch (Exception ex) { Console.Error.WriteLine(ex); return 1; }
        finally { CloseDesktop(desktop); }
    }

    static int RunWorker(string name, string directory)
    {
        Directory.CreateDirectory(directory);
        string result = Path.Combine(directory, "native-focus-result.txt");
        try
        {
            var current = new StringBuilder(128); int length;
            if (!name.StartsWith("Forestime-QA-", StringComparison.Ordinal) ||
                !GetUserObjectInformation(GetThreadDesktop(GetCurrentThreadId()), 2, current, 256, out length) || current.ToString() != name)
                throw new InvalidOperationException("Private desktop identity could not be verified.");
            Run(directory);
            File.WriteAllText(result, "PASS: " + checks + " native corner-reminder and text-focus assertions on a private desktop.");
            return 0;
        }
        catch (Exception ex) { File.WriteAllText(result, ex.ToString()); return 1; }
    }

    static void Run(string directory)
    {
        var app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
        using (var lease = InstanceLease.TryAcquire(directory))
        {
            var store = new StateStore(directory);
            Check(store.Save(new SavedState { GentleAlerts = true, AutoBreak = true, SoundEnabled = false, HideDiaryPrompt = true }), "save private profile");
            using (var controller = new DesktopController(app, store, lease))
            {
                var main = (Window)typeof(DesktopController).GetField("window", flags).GetValue(controller);
                ((Button)main.FindName("StartButton")).RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
                var input = new TextBox { Text = "正在修改论文", AcceptsReturn = true };
                var editor = new Window { Title = "测试文稿", Content = input, Width = 270, Height = 100 };
                editor.Show();
                IntPtr editorHandle = new WindowInteropHelper(editor).Handle;
                SetActiveWindow(editorHandle); editor.Activate(); input.Focus(); Keyboard.Focus(input);
                input.CaretIndex = input.Text.Length;
                Dispatcher.CurrentDispatcher.Invoke(DispatcherPriority.ApplicationIdle, new Action(delegate { }));
                IntPtr focus = GetFocus();
                Check(GetActiveWindow() == editorHandle && focus != IntPtr.Zero && input.IsKeyboardFocused, "real editor owns input before alert");
                var timer = (TimerEngine)typeof(DesktopController).GetField("engine", flags).GetValue(controller);
                Check(timer.Tick(timer.DeadlineUtc), "running timer reaches its deadline");
                typeof(DesktopController).GetMethod("Complete", flags).Invoke(controller, null);
                Dispatcher.CurrentDispatcher.Invoke(DispatcherPriority.ApplicationIdle, new Action(delegate { }));
                var alert = (Window)typeof(DesktopController).GetField("reminder", flags).GetValue(controller);
                Check(alert != null && alert.IsVisible && new WindowInteropHelper(alert).Handle != IntPtr.Zero, "corner is actually displayed on private desktop");
                Check(!alert.IsActive && GetActiveWindow() == editorHandle, "alert leaves the editor active");
                Check(GetFocus() == focus && input.IsKeyboardFocused && input.CaretIndex == input.Text.Length, "native and WPF text focus and caret are preserved");
                alert.Close(); editor.Close();
            }
        }
        app.Shutdown();
    }
}
