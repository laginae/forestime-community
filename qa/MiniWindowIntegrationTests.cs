// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using Forestime;

static class MiniWindowIntegrationTests
{
    static int assertions;
    static void Assert(bool condition, string message)
    {
        assertions++;
        if (!condition) throw new Exception(message);
    }
    static T Field<T>(DesktopController controller, string name)
    {
        return (T)typeof(DesktopController).GetField(name, BindingFlags.Instance | BindingFlags.NonPublic).GetValue(controller);
    }
    static void Click(Button button) { button.RaiseEvent(new RoutedEventArgs(Button.ClickEvent, button)); }

    [STAThread]
    static int Main(string[] args)
    {
        DesktopController controller = null;
        InstanceLease lease = null;
        try
        {
            string dataDir = Path.GetFullPath(args[0]);
            if (Directory.Exists(dataDir)) throw new Exception("Test profile must be a new directory.");
            StateStore store = new StateStore(dataDir);
            lease = InstanceLease.TryAcquire(dataDir);
            Assert(lease != null, "An independent test profile must be available");
            SavedState initial = new SavedState { MiniWidgetVisible = true, SoundEnabled = false,
                DraftDurationMs = 1500000, DraftTask = "整理阅读笔记" };
            Assert(store.Save(initial), "Test profile must be saved");
            Application app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
            controller = new DesktopController(app, store, lease);
            controller.Show();
            Window main = Field<Window>(controller, "window");
            Window mini = Field<Window>(controller, "mini");
            TimerEngine engine = Field<TimerEngine>(controller, "engine");
            SavedState settings = Field<SavedState>(controller, "settings");
            Assert(mini != null && mini.IsVisible, "Mini window must be created and visible");
            Button miniNext = (Button)mini.FindName("MiniNext");
            Button start = (Button)main.FindName("StartButton");
            Button reset = (Button)main.FindName("ResetButton");
            Assert(miniNext.Visibility == Visibility.Collapsed, "Idle mini window must hide the immediate-break button");

            Click(start);
            Assert(engine.State == RunState.Running && engine.Mode == TimerMode.Countdown, "Main window must start the work countdown");
            Assert(miniNext.Visibility == Visibility.Visible && (string)miniNext.Content == "休", "Mini window must offer immediate break during work");
            Click(miniNext);
            Assert(engine.IsBreak && engine.HasInterruptedWork, "Mini break button must start a break and preserve the work");
            Assert(engine.DurationMs == 300000 && (string)miniNext.Content == "»", "Mini break must last five minutes and expose continue-work");
            TimerSnapshot duringBreak = engine.Snapshot();
            Assert(duringBreak.SuspendedWork.Task == "整理阅读笔记" && duringBreak.SuspendedWork.Mode == (int)TimerMode.Countdown, "Mini break must preserve the original task and timer mode");
            Click(miniNext);
            Assert(engine.State == RunState.Running && engine.Mode == TimerMode.Countdown && !engine.IsBreak, "Mini continue button must resume the countdown");
            Assert(Math.Abs(engine.RemainingMs - duringBreak.SuspendedWork.RemainingMs) < 0.01, "Mini continue button must retain remaining work time");
            Assert((string)miniNext.Content == "休", "Mini window must return to its work-state button");

            Click(reset);
            ((RadioButton)main.FindName("StopwatchTab")).IsChecked = true;
            Click(start);
            Click((Button)main.FindName("AddButton"));
            Assert(engine.Mode == TimerMode.Stopwatch && settings.Laps.Count == 1, "Stopwatch must keep a recorded lap before the break");
            Assert(miniNext.Visibility == Visibility.Visible && (string)miniNext.Content == "休", "Stopwatch work must offer immediate rest");
            Click(miniNext);
            Assert(engine.IsBreak && engine.Snapshot().SuspendedWork.Mode == (int)TimerMode.Stopwatch, "Mini break must retain the stopwatch mode");
            Click(miniNext);
            Assert(engine.Mode == TimerMode.Stopwatch && engine.State == RunState.Running && settings.Laps.Count == 1, "Mini continue must restore the stopwatch and its lap");
            Assert(!File.Exists(Path.Combine(dataDir, "errors.log")), "Mini interactions must not produce an application error");
            Console.WriteLine("PASS: " + assertions + " mini window integration assertions (routed button events). ");
            return 0;
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine("FAIL: " + ex);
            return 1;
        }
        finally
        {
            if (controller != null)
            {
                try { typeof(DesktopController).GetMethod("Exit", BindingFlags.Instance | BindingFlags.NonPublic).Invoke(controller, null); }
                catch { }
                controller.Dispose();
            }
            if (lease != null) lease.Dispose();
        }
    }
}
