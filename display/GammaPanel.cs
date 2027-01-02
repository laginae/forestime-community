// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;

namespace Forestime.Light
{
    // 只查 Windows 拓扑和颜色模式，不读取、写入物理显示器的菜单或固件。
    // 仅把经本机映射的 GDI 设备名用于 DC。文档依据见同目录使用说明。
    internal static class GammaPanel
    {
        [StructLayout(LayoutKind.Sequential)] struct Luid { public uint Low; public int High; }
        [StructLayout(LayoutKind.Sequential)] struct Source { public Luid Adapter; public uint Id, Mode, Flags; }
        [StructLayout(LayoutKind.Sequential)] struct Target
        {
            public Luid Adapter;
            public uint Id,Mode,Technology,Rotation,Scaling,Numerator,Denominator,ScanOrder,Available,Flags;
        }
        [StructLayout(LayoutKind.Sequential)] struct PathInfo { public Source From; public Target To; public uint Flags; }
        [StructLayout(LayoutKind.Sequential)] struct Header { public uint Type,Size; public Luid Adapter; public uint Id; }
        [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct SourceInfo
        {
            public Header Header;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string Name;
        }
        [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct AdapterInfo
        {
            public Header Header;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string Path;
        }
        [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct TargetInfo
        {
            public Header Header;
            public uint Flags,Technology;
            public ushort Vendor,Product;
            public uint Connector;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=64)] public string Name;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=128)] public string Path;
        }
        [StructLayout(LayoutKind.Sequential)] struct ColorInfo
        {
            public Header Header;
            public uint Flags,Encoding,BitsPerChannel;
        }
        [StructLayout(LayoutKind.Sequential)] struct ColorInfo2
        {
            public Header Header;
            public uint Flags,Encoding,BitsPerChannel,Mode;
        }
        [StructLayout(LayoutKind.Sequential)] struct Box {public int X,Y,Right,Bottom;}
        [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct Monitor
        {
            public int Size;
            public Box Bounds,Work;
            public uint Flags;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] public string Device;
        }
        delegate bool Visit(IntPtr handle,IntPtr dc,IntPtr rect,IntPtr arg);
        [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc,IntPtr clip,Visit cb,IntPtr arg);
        [DllImport("user32.dll",EntryPoint="GetMonitorInfoW")] static extern bool GetMonitorInfo(IntPtr handle,ref Monitor info);
        [DllImport("user32.dll")] static extern int GetSystemMetrics(int index);
        [DllImport("user32.dll")] static extern int GetDisplayConfigBufferSizes(uint flags,out uint paths,out uint modes);
        [DllImport("user32.dll")] static extern int QueryDisplayConfig(uint flags,ref uint paths,[Out]PathInfo[] data,ref uint modes,IntPtr modeBuffer,IntPtr topology);
        [DllImport("user32.dll",EntryPoint="DisplayConfigGetDeviceInfo")] static extern int Query(ref SourceInfo data);
        [DllImport("user32.dll",EntryPoint="DisplayConfigGetDeviceInfo")] static extern int Query(ref TargetInfo data);
        [DllImport("user32.dll",EntryPoint="DisplayConfigGetDeviceInfo")] static extern int Query(ref AdapterInfo data);
        [DllImport("user32.dll",EntryPoint="DisplayConfigGetDeviceInfo")] static extern int Query(ref ColorInfo data);
        [DllImport("user32.dll",EntryPoint="DisplayConfigGetDeviceInfo")] static extern int Query(ref ColorInfo2 data);

        // 做界面键值使用，不把设备路径放进偏好、日志、云端或命令行。
        internal static string Token(string data)
        {
            using(var h=SHA256.Create())
                return BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(data)),0,16).Replace("-","").ToLowerInvariant();
        }
        internal static string Binding(LightScreen screen)
        {
            // 恢复和互斥仍绑定物理输出。布局变动会改变试调摘要，不改变原屏幕的恢复身份。
            return Token(screen.Key+"|"+screen.Device);
        }
        internal static string RouteKey(LightScreen screen)
        {
            return screen.RouteStamp==null?null:Token(Binding(screen)+"|"+screen.RouteStamp);
        }
        internal sealed class Route
        {
            internal string Device,Name,Path,Adapter;
            internal uint Technology;
            internal int Model;
            internal bool Valid,ColorKnown,Advanced;
        }
        static Header Request<T>(uint kind,Luid adapter,uint id)
        {
            return new Header{Type=kind,Size=(uint)Marshal.SizeOf(typeof(T)),Adapter=adapter,Id=id};
        }
        static void ReadColor(Target t,Route r)
        {
            // 24H2 同时检查正在使用的模式与用户启用的 HDR / WCG 标记。
            var modern=new ColorInfo2{Header=Request<ColorInfo2>(15,t.Adapter,t.Id)};
            if(Query(ref modern)==0)
            {
                r.ColorKnown=true;
                r.Advanced=modern.Mode!=0 || (modern.Flags & 0xa2)!=0;
                return;
            }
            var basic=new ColorInfo{Header=Request<ColorInfo>(9,t.Adapter,t.Id)};
            r.ColorKnown=Query(ref basic)==0;
            r.Advanced=(basic.Flags&6)!=0;
        }
        internal static bool LayoutMatches()
        {
            return Marshal.SizeOf(typeof(PathInfo))==72 && Marshal.SizeOf(typeof(TargetInfo))==420 &&
                   Marshal.SizeOf(typeof(SourceInfo))==84 && Marshal.SizeOf(typeof(AdapterInfo))==276 &&
                   Marshal.SizeOf(typeof(ColorInfo))==32 && Marshal.SizeOf(typeof(ColorInfo2))==36 &&
                   Marshal.SizeOf(typeof(Monitor))==104;
        }
        static List<Route> Routes()
        {
            const uint active=2; // QDC_ONLY_ACTIVE_PATHS
            if(!LayoutMatches())return null;
            for(int attempt=0;attempt<3;attempt++)
            {
                uint count,modes;
                if(GetDisplayConfigBufferSizes(active,out count,out modes)!=0 || count==0 || count>128 || modes==0 || modes>1024)return null;
                var data=new PathInfo[count];
                IntPtr entries=Marshal.AllocHGlobal(checked(128*(int)modes)); // DISPLAYCONFIG_MODE_INFO occupies 64 bytes; payload not needed.
                try
                {
                    int code=QueryDisplayConfig(active,ref count,data,ref modes,entries,IntPtr.Zero);
                    if(code==122)continue;
                    if(code!=0||count>data.Length)return null;
                }
                finally{Marshal.FreeHGlobal(entries);}
                var list=new List<Route>();
                for(int i=0;i<count;i++)
                {
                    var s=data[i].From;var t=data[i].To;
                    var source=new SourceInfo{Header=Request<SourceInfo>(1,s.Adapter,s.Id)};
                    var target=new TargetInfo{Header=Request<TargetInfo>(2,t.Adapter,t.Id)};
                    var adapter=new AdapterInfo{Header=Request<AdapterInfo>(4,t.Adapter,0)};
                    if(Query(ref source)!=0||String.IsNullOrEmpty(source.Name))return null;
                    var r=new Route{Device=source.Name,Technology=t.Technology};
                    list.Add(r);
                    if(t.Available==0||Query(ref target)!=0||Query(ref adapter)!=0)continue;
                    r.Name=(target.Name??"").Trim();
                    r.Path=(target.Path??"").ToUpperInvariant();
                    r.Adapter=(adapter.Path??"").ToUpperInvariant();
                    r.Model=(target.Vendor<<16)|target.Product;
                    r.Valid=(target.Flags&7)==5 && target.Vendor!=0 && target.Product!=0 && r.Name!="" &&
                        r.Path.StartsWith(@"\\?\DISPLAY#",StringComparison.Ordinal) && target.Technology==t.Technology;
                    ReadColor(t,r);
                }
                return list;
            }
            return null;
        }

        static bool TrustedOutput(Route r)
        {
            if(!r.Adapter.StartsWith(@"\\?\PCI#VEN_",StringComparison.OrdinalIgnoreCase))return false;
            // 有线显示输出白名单。仅凭友好名称判断不了借用真实 EDID 的虚拟屏，仍需用户现场确认。
            switch(r.Technology)
            {
                case 0:case 4:case 5:case 6:case 10:case 11:case 12:case 13:case 0x80000000:break;
                default:return false;
            }
            var title=(r.Name??"").ToLowerInvariant();
            foreach(string word in new[]{"virtual","remote","mirror","displaylink","spacedesk","parsec","idd ","rdp","vmware","hyper-v","远程","虚拟"})
                if(title.Contains(word))return false;
            return true;
        }
        internal static void Classify(List<LightScreen> screens,List<Route> paths,bool remote,bool en)
        {
            foreach(var screen in screens)
            {
                screen.Stable=false;screen.GammaAllowed=false;screen.RouteStamp=null;
                screen.Key=Token("live:"+screen.Device+"|"+screen.Bounds);
                screen.Reason=en?"Unverified display. Use a shade.":"无法确认显示器身份，请使用柔光遮罩。";
                if(paths==null)continue;
                var routes=paths.Where(x=>String.Equals(x.Device,screen.Device,StringComparison.OrdinalIgnoreCase)).ToList();
                if(routes.Count>1)screen.Reason=en?"Mirrored screens share an output.":"复制屏共用输出，不能单独调节。";
                if(routes.Count!=1)continue;
                Route r=routes[0];
                if(!String.IsNullOrWhiteSpace(r.Name))screen.Name=r.Name;
                if(remote){screen.Reason=en?"Remote session. Use a shade.":"远程会话，请使用柔光遮罩。";continue;}
                if(!r.Valid||String.IsNullOrEmpty(r.Path)||String.IsNullOrEmpty(r.Adapter))continue;
                if(!TrustedOutput(r)){screen.Reason=en?"Virtual or unsupported connection.":"虚拟输出或连接类型不受支持。";continue;}
                if(paths.Count(x=>x.Model==r.Model||x.Path==r.Path)!=1)
                {screen.Reason=en?"Two similar displays cannot be identified safely.":"相同型号的显示器无法可靠区分。";continue;}
                screen.Stable=true;
                screen.Key=Token("FT-Light-1:"+r.Path);
                if(!r.ColorKnown){screen.Reason=en?"Cannot verify SDR.":"无法确认当前是 SDR。";continue;}
                if(r.Advanced){screen.Reason=en?"HDR or advanced color is on.":"HDR 或高级色彩已开启。";continue;}
                // 不复用换接口、显卡、桌面布局或分辨率之前的核对结果。
                screen.RouteStamp=Token(String.Format(System.Globalization.CultureInfo.InvariantCulture,
                    "FT-Route-2|{0}|{1}|{2}|{3}|{4}|{5}|{6}|{7}|{8}",r.Adapter,r.Technology,r.Model,
                    screen.Bounds.X,screen.Bounds.Y,screen.Bounds.Width,screen.Bounds.Height,screen.Primary,r.Name));
                screen.GammaAllowed=true;
                screen.Reason="";
            }
        }
        internal static List<LightScreen> Screens(bool english)
        {
            var screens=new List<LightScreen>();
            Visit each=delegate(IntPtr handle,IntPtr hdc,IntPtr bounds,IntPtr state){
                var m=new Monitor{Size=Marshal.SizeOf(typeof(Monitor))};
                if(GetMonitorInfo(handle,ref m)&&!String.IsNullOrEmpty(m.Device))
                    screens.Add(new LightScreen{
                        Device=m.Device,Name=(english?"Display ":"显示器 ")+(screens.Count+1),
                        Primary=(m.Flags&1)!=0,Bounds=Rectangle.FromLTRB(m.Bounds.X,m.Bounds.Y,m.Bounds.Right,m.Bounds.Bottom)
                    });
                return true;
            };
            if(!EnumDisplayMonitors(IntPtr.Zero,IntPtr.Zero,each,IntPtr.Zero))return new List<LightScreen>();
            List<Route> paths=null;
            try{paths=Routes();}catch(EntryPointNotFoundException){}catch(DllNotFoundException){}
            bool remote=GetSystemMetrics(0x1000)!=0||GetSystemMetrics(0x2001)!=0;
            Classify(screens,paths,remote,english);
            return screens.OrderByDescending(s=>s.Primary).ThenBy(s=>s.Bounds.Left).ThenBy(s=>s.Bounds.Top).ToList();
        }
    }
}
