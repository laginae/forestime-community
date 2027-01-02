// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Runtime.Serialization;

namespace Forestime.Light
{
    internal sealed class LightScreen
    {
        internal string Key,Device,Name,Reason,RouteStamp;
        internal Rectangle Bounds;
        internal bool Primary,GammaAllowed,Stable;
    }

    internal interface ILightOutput : IDisposable
    {
        bool Active { get; }
        string Error { get; }
        bool Begin(LightScreen screen,int percent,int kelvin,bool english);
        bool Keep();
        bool Change(int percent,int kelvin);
        bool Pulse();
        void Restore();
    }

    // 仅保留显示路径和原始曲线的联合摘要。快速核对本身不得启动输出。
    internal interface IGammaBaseline
    {
        string OriginalStamp { get; }
        string ExpectedStamp { set; }
    }
    internal interface IGammaRecheck
    {
        bool Recheck(bool physicalConfirmed);
    }

    internal enum LightMode { Screen, Window, Gamma }

    [DataContract]
    internal sealed class LightProfile
    {
        [DataMember] internal LightMode Mode = LightMode.Screen;
        [DataMember] internal int Percent = 95, Kelvin = 6500;
        [DataMember] internal bool Schedule;
        [DataMember(EmitDefaultValue=false)] internal string GammaStamp;
        // 本地时间，从午夜开始的分钟数。未启用计划时使用 Percent/Kelvin。
        [DataMember] internal int DayStart = 420, NightStart = 1140;
        [DataMember] internal int DayPercent = 95, DayKelvin = 6500;
        [DataMember] internal int NightPercent = 85, NightKelvin = 4500;
        internal LightProfile Copy(){ return (LightProfile)MemberwiseClone(); }
    }

    internal sealed class LightView
    {
        internal bool English, HotkeyReady, Research, GammaUnlocked, Active, Testing, Picking, CanApply, Warning;
        internal bool IdentityVerified, GammaRemembered;
        internal LightMode? ActiveMode;
        internal int Selected, ActiveCount, SecondsLeft, CurrentPercent, CurrentKelvin;
        internal string Status;
        internal LightScreen[] Screens = new LightScreen[0];
        internal LightProfile Profile = new LightProfile();
        // 仅此值变化时才重载当前屏幕草稿，其他状态刷新不覆盖编辑中的值。
        internal int DraftVersion;
    }

    internal interface ILightActions
    {
        LightView View {get;}
        void Select(int index);
        void RefreshScreens();
        void Preview(LightProfile draft,bool physicalConfirmed);
        void Keep();
        void Restore();
        void RestoreAll();
        void ToggleResearch();
        void SetEnglish(bool english);
        void HideToTray();
        void Quit();
    }
}
