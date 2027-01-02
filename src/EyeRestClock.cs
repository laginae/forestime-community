// SPDX-License-Identifier: MPL-2.0
using System;
using System.Runtime.InteropServices;
using System.Runtime.Serialization;
using Forms = System.Windows.Forms;

namespace Forestime
{
    // 只写入本机的独立设置。累计只保存活跃时长，不记录操作、窗口或设备的明细。
    [DataContract]
    internal sealed class EyeRestPreferences
    {
        [DataMember] public bool Enabled;
        [DataMember] public bool AllDay;
        [DataMember] public bool Muted;
        [DataMember] public bool AllowFullScreen;
        [DataMember] public int Minutes = 20;
        [DataMember] public int Seconds = 20;
        [DataMember] public int ActiveMs;
        [DataMember] public int DeferredMs;
        [DataMember] public long QuietUtc;
        [DataMember] public long QuietDay;

        internal int Interval { get { return Minutes * 60000; } }

        internal void Validate()
        {
            if (Minutes < 1 || Minutes > 180) Minutes = 20;
            if (Seconds < 5 || Seconds > 180) Seconds = 20;
            ActiveMs = Math.Max(0, Math.Min(Interval, ActiveMs));
            DeferredMs = Math.Max(0, Math.Min(300000, DeferredMs));
            if (QuietUtc < 0 || QuietUtc > DateTime.MaxValue.Ticks) QuietUtc = 0;
            if (QuietDay < 0 || QuietDay > DateTime.MaxValue.Ticks) QuietDay = 0;
            if (!Enabled) ActiveMs = DeferredMs = 0;
        }
    }

    internal enum EyeRestPhase { Waiting, Offered, Joined, Looking }

    internal struct EyeSample
    {
        public bool Working, Rest, Blocked, Asleep, Idle, FullScreen, Merge, Card;
    }

    internal sealed class EyeRestClock
    {
        internal readonly EyeRestPreferences Data;
        internal EyeRestPhase Phase { get; private set; }
        internal int LeftMs { get; private set; }
        internal bool Quiet { get { return Data.QuietDay != 0 || Data.QuietUtc != 0; } }
        internal bool Running { get { return Phase == EyeRestPhase.Looking; } }
        internal bool Due { get { return Data.ActiveMs >= Data.Interval && Data.DeferredMs == 0; } }
        internal bool Live { get { return Data.Enabled || Running; } }
        internal bool Changed;
        long stamp = -1;
        bool counting;
        long quietEnd = -1;

        internal EyeRestClock(EyeRestPreferences p)
        {
            Data = p ?? new EyeRestPreferences();
            Data.Validate();
        }

        // 休息、延后和跳过只消耗本次机会。重启不会假定人仍在远眺。
        internal void Release()
        {
            Phase = EyeRestPhase.Waiting;
            Data.ActiveMs = Data.DeferredMs = LeftMs = 0;
            counting = false;
            Changed = true;
        }

        internal void Defer()
        {
            if (Phase != EyeRestPhase.Offered) return;
            Data.DeferredMs = 300000;
            Phase = EyeRestPhase.Waiting;
            Changed = true;
        }

        internal void Begin(long ms)
        {
            Release();
            Phase = EyeRestPhase.Looking;
            LeftMs = Data.Seconds * 1000;
            stamp = ms;
        }

        internal void Interrupt()
        {
            stamp = -1;
            counting = false;
            if (Running) Release();
            Phase = EyeRestPhase.Waiting;
        }

        internal void Silence(int mode, DateTime utc, DateTime day, long elapsed)
        {
            Data.QuietDay = mode == 2 ? day.Date.Ticks : 0;
            Data.QuietUtc = mode == 1 ? utc.AddHours(1).Ticks : 0;
            quietEnd = mode == 1 ? elapsed + 3600000 : -1;
            Release();
        }

        // 普通累计使用单调时钟。临时静音按含睡眠的系统运行时长，到期后从头累计。
        internal void RefreshQuiet(DateTime utc, DateTime day, long elapsed)
        {
            if (Data.QuietDay != 0 && day.Date.Ticks != Data.QuietDay)
            {
                Data.QuietDay = 0;
                Changed = true;
            }
            if (Data.QuietUtc == 0) return;
            if (quietEnd < 0)
            {
                long d = (Data.QuietUtc - utc.Ticks) / TimeSpan.TicksPerMillisecond;
                quietEnd = elapsed + Math.Max(0, Math.Min(3600000, d));
            }
            if (elapsed >= quietEnd)
            {
                Data.QuietUtc = 0;
                quietEnd = -1;
                Changed = true;
                counting = false;
            }
        }

        // 仅正常走完本次倒数时返回 true，代表可发出结束提示。无工作计时器引用。
        internal bool Advance(long ms, long elapsed, DateTime utc, DateTime day, EyeSample sample)
        {
            long delta = stamp < 0 ? 0 : ms - stamp;
            stamp = ms;
            bool continuous = delta >= 0 && delta <= 4500;
            int step = continuous ? (int)delta : 0;
            RefreshQuiet(utc, day, elapsed);
            if (Running)
            {
                if (!continuous || sample.Asleep || sample.FullScreen)
                {
                    Release();
                    return false;
                }
                LeftMs = Math.Max(0, LeftMs - step);
                if (LeftMs > 0) return false;
                Release();
                return (!sample.Blocked || sample.Card) && !Quiet;
            }
            if (!Data.Enabled || Quiet)
            {
                counting = false;
                Phase = EyeRestPhase.Waiting;
                return false;
            }
            if (sample.Rest)
            {
                if (Data.ActiveMs != 0 || Data.DeferredMs != 0 || Phase != EyeRestPhase.Waiting) Release();
                counting = false;
                return false;
            }
            bool active = !sample.Asleep && !sample.Idle && !sample.FullScreen && !sample.Blocked;
            bool eligible = active && (sample.Working || Data.AllDay);
            if (counting && (eligible || (sample.Card && !sample.Asleep && !sample.Idle && !sample.FullScreen)))
            {
                if (Data.DeferredMs > 0)
                    Data.DeferredMs = Math.Max(0, Data.DeferredMs - step);
                else
                    Data.ActiveMs = Math.Min(Data.Interval, Data.ActiveMs + step);
            }
            counting = eligible;
            var before = Phase;
            if (!Due) Phase = EyeRestPhase.Waiting;
            else if (sample.Card && !sample.Asleep && !sample.FullScreen) Phase = EyeRestPhase.Joined;
            else if (!eligible) Phase = EyeRestPhase.Waiting;
            else Phase = sample.Merge ? EyeRestPhase.Joined : EyeRestPhase.Offered;
            if (before != Phase) Changed = true;
            return false;
        }
    }

    internal static class EyeRestDevice
    {
        [StructLayout(LayoutKind.Sequential)] struct LastInput { public uint Size, Tick; }
        [StructLayout(LayoutKind.Sequential)] struct Bounds { public int Left, Top, Right, Bottom; }
        [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LastInput data);
        [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")] static extern IntPtr GetShellWindow();
        [DllImport("user32.dll")] static extern IntPtr GetDesktopWindow();
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out Bounds bounds);
        [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int state);
        [DllImport("kernel32.dll")] static extern ulong GetTickCount64();
        [DllImport("kernel32.dll")] static extern bool QueryUnbiasedInterruptTime(out ulong time);
        internal static long Elapsed { get { return (long)GetTickCount64(); } }
        internal static long Now
        {
            get
            {
                ulong ticks;
                return QueryUnbiasedInterruptTime(out ticks) ? (long)(ticks / 10000) : Elapsed;
            }
        }

        internal static bool Idle()
        {
            var data = new LastInput { Size = (uint)Marshal.SizeOf(typeof(LastInput)) };
            return GetLastInputInfo(ref data) && unchecked((uint)Environment.TickCount - data.Tick) >= 300000;
        }

        internal static bool CoversScreen(bool includeFullScreen)
        {
            int state;
            if (SHQueryUserNotificationState(out state) >= 0 &&
                (state == 1 || (includeFullScreen && (state == 2 || state == 3 || state == 4)))) return true;
            if (!includeFullScreen) return false;
            IntPtr h = GetForegroundWindow();
            Bounds b;
            if (h == IntPtr.Zero || h == GetShellWindow() || h == GetDesktopWindow() || !GetWindowRect(h, out b)) return false;
            var r = Forms.Screen.FromHandle(h).Bounds;
            return b.Left <= r.Left && b.Top <= r.Top && b.Right >= r.Right && b.Bottom >= r.Bottom;
        }
    }
}
