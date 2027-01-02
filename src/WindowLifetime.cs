// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Runtime.CompilerServices;
using System.Windows;

namespace Forestime
{
    // 窗口在托盘与离屏宿主中不一定设置 WPF Owner，单独维护逻辑父子关系。
    internal static class WindowLifetime
    {
        static readonly ConditionalWeakTable<Window, HashSet<Window>> Children =
            new ConditionalWeakTable<Window, HashSet<Window>>();

        internal static void Attach(Window parent, Window child)
        {
            parent.Dispatcher.VerifyAccess();
            if(child==null || parent==child || child.Dispatcher!=parent.Dispatcher)
                throw new ArgumentException("Window parent");
            var peers=Children.GetOrCreateValue(parent);
            if(!peers.Add(child)) return;
            child.Closed+=delegate { peers.Remove(child); Close(child,null); };
        }

        internal static void Close(Window parent, Action<Exception> failure)
        {
            HashSet<Window> peers;
            if(parent==null || !Children.TryGetValue(parent,out peers)) return;
            parent.Dispatcher.VerifyAccess();
            foreach(var child in new List<Window>(peers))
            {
                if(child.Dispatcher.HasShutdownStarted || !peers.Contains(child)) continue;
                try { child.Close(); }
                catch(InvalidOperationException ex) { if(failure!=null)failure(ex); }
            }
        }
    }
}
