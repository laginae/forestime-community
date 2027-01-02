// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;

namespace Forestime.Light
{
    // 只保存选定窗口的短期身份；不枚举其它进程名称、标题、内容或鼠标位置。
    internal struct VeilTarget
    {
        internal IntPtr Handle;
        internal uint Process, Thread;
        internal Rectangle Client;
        internal bool Allowed, Visible, Top;
        internal bool Same(VeilTarget other)
        {
            return Handle != IntPtr.Zero && Handle == other.Handle && Process != 0 &&
                Process == other.Process && Thread != 0 && Thread == other.Thread;
        }
    }

    internal interface IVeilSurface
    {
        long Milliseconds {get;}
        bool Matches(string device, Rectangle area);
        IntPtr Foreground {get;}
        VeilTarget Read(IntPtr window);
        bool Paint(Rectangle rect, Color tint, IntPtr target, bool topmost);
        void Hide();
        void Clear();
    }

    internal sealed class Veil : ILightOutput
    {
        readonly bool localWindow;
        readonly IVeilSurface surface;
        VeilTarget selected;
        Rectangle screen;
        string device;
        bool english, confirmed, closed;
        long deadline;
        Color tint;

        internal Veil(bool localWindow) : this(localWindow, new VeilNative()) {}
        internal Veil(bool localWindow, IVeilSurface surface)
        {
            this.localWindow=localWindow;this.surface=surface;Error="";
        }
        public bool Active {get;private set;}
        public string Error {get;private set;}

        static bool Valid(int percent,int kelvin)
        {
            return percent>=40 && percent<=100 && kelvin>=3000 && kelvin<=6500;
        }

        // 常量透明度混合，颜色近似。暖色用少量琥珀色，透明度上限保留至少 40% 桌面色值。
        internal static Color Tint(int percent,int kelvin)
        {
            if(!Valid(percent,kelvin))throw new ArgumentOutOfRangeException();
            double p=percent/100.0, warmth=.16*p*(6500-kelvin)/3500.0;
            double alpha=Math.Min(.60,1-p+warmth), t=alpha<.000001 ? 0 : warmth/alpha;
            return Color.FromArgb((int)Math.Round(alpha*255),(int)Math.Round(t*255),(int)Math.Round(t*133),0);
        }

        public bool Begin(LightScreen item,int percent,int kelvin,bool english)
        {
            Restore();this.english=english;Error="";
            if(closed || item==null || String.IsNullOrWhiteSpace(item.Device) ||
                item.Bounds.Width<=0 || item.Bounds.Height<=0 || !Valid(percent,kelvin))
                return Fail("没有可用的屏幕或参数。","Check the display and settings.");
            screen=item.Bounds;device=item.Device;tint=Tint(percent,kelvin);
            try {
                if(localWindow) {
                    var front=surface.Foreground;
                    if(front!=IntPtr.Zero)selected=surface.Read(front);
                    if(!selected.Same(selected)||!selected.Allowed||!selected.Visible || !Inside(selected.Client,screen))
                        return Fail("请在倒数时切到所选屏幕上的普通应用窗口。","During the countdown, switch to an app on the selected screen.");
                }
                Active=true;
                if(!Render(true))return false;
                deadline=surface.Milliseconds+10000;
                return true;
            } catch(Exception) {return Unavailable();}
        }
        static bool Inside(Rectangle client, Rectangle bounds)
        {
            return client.Width>0 && client.Height>0 && client.IntersectsWith(bounds);
        }

        public bool Keep()
        {
            if(!Pulse())return false;
            confirmed=true;
            return true;
        }
        public bool Change(int percent,int kelvin)
        {
            if(!Active || !confirmed)return false;
            if(!Valid(percent,kelvin))return Fail("参数已失效，已撤下柔光。","Invalid values. Dimming stopped.");
            tint=Tint(percent,kelvin);
            return Pulse();
        }
        public bool Pulse()
        {
            if(!Active)return false;
            try {return Render(false);}
            catch(Exception){return Unavailable();}
        }
        bool Render(bool first)
        {
            if(!first && !confirmed && surface.Milliseconds>=deadline)
                return Fail("试用结束，已撤下柔光。","Preview expired. Dimming stopped.");
            if(!surface.Matches(device,screen))
                return Fail("屏幕已变动，请重新选择。","Display changed. Select a screen again.");
            var front=surface.Foreground;
            var box=screen;
            var top=true;
            if(localWindow) {
                var item=surface.Read(selected.Handle);
                if(!item.Same(selected) || !item.Allowed)
                    return Fail("目标窗口已关闭或不再适用。","Target closed or no longer supported.");
                if(front!=selected.Handle || !item.Visible || !Inside(item.Client,screen)) {
                    if(first)return Fail("请切换到所选屏幕上的目标窗口。","Switch to the target on the selected display.");
                    surface.Hide();return true;
                }
                box=Rectangle.Intersect(screen,item.Client);
                top=item.Top;
            }
            if(tint.A==0 || front==IntPtr.Zero) {
                surface.Hide();return true;
            }
            if(!surface.Paint(box,tint,selected.Handle,top))return Unavailable();
            if(first && localWindow && surface.Foreground!=selected.Handle)
                return Fail("目标窗口已切换，请重新试用。","Window changed. Preview again.");
            return true;
        }
        bool Fail(string zh,string en)
        {
            Restore();Error=english ? en : zh;return false;
        }
        bool Unavailable()
        {
            return Fail("无法保持安全显示，已撤下柔光。","Display unavailable. Dimming stopped.");
        }
        public void Restore()
        {
            Active=confirmed=false;selected=default(VeilTarget);device=null;deadline=0;
            surface.Clear();
        }
        public void Dispose(){closed=true;Restore();}
    }

    // 一个无输入、无焦点的独立色面，无屏幕内容、窗口文本或图像缓存。
    // HWND 只在创建它的 Dispatcher 上使用；进程退出时窗口由 Windows 销毁。
    internal sealed class VeilNative : IVeilSurface
    {
        [StructLayout(LayoutKind.Sequential)]
        struct PointXY {internal int X,Y;}
        [StructLayout(LayoutKind.Sequential)]
        struct Box {
            internal int Left,Top,Right,Bottom;
            internal Rectangle Rect {get{return Rectangle.FromLTRB(Left,Top,Right,Bottom);}}
        }
        [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
        struct Monitor {
            internal int Size;
            internal Box Rect,Work;
            internal int Flags;
            [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)] internal string Device;
        }
        [StructLayout(LayoutKind.Sequential)]
        struct Info {
            internal int Size;
            internal Box Area,Client;
            internal uint Style,ExStyle,Status,BorderX,BorderY;
            internal ushort Atom,Version;
        }
        [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
        struct Registration {
            internal uint Style;
            internal Procedure Handler;
            internal int ClassBytes,WindowBytes;
            internal IntPtr Instance,Icon,Cursor,Brush;
            internal string Menu,Name;
        }
        [StructLayout(LayoutKind.Sequential)]
        struct PaintData {
            internal IntPtr Dc;
            internal int Erase;
            internal Box Area;
            internal int Restore,Update;
            internal long R0,R1,R2,R3;
        }
        delegate IntPtr Procedure(IntPtr hwnd,uint message,IntPtr wp,IntPtr lp);
        delegate bool Visit(IntPtr hwnd,IntPtr context);
        const string User="user32.dll", Gdi="gdi32.dll", Kernel="kernel32.dll";
        [DllImport(User)] static extern IntPtr MonitorFromPoint(PointXY point,uint flags);
        [DllImport(User,CharSet=CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr screen,ref Monitor monitor);
        [DllImport(User)] static extern IntPtr GetForegroundWindow();
        [DllImport(User)] static extern IntPtr GetShellWindow();
        [DllImport(User)] static extern IntPtr GetWindow(IntPtr hwnd,uint what);
        [DllImport(User)] static extern bool GetWindowInfo(IntPtr hwnd,ref Info info);
        [DllImport(User)] static extern bool GetWindowRect(IntPtr hwnd,out Box box);
        [DllImport(User)] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint process);
        [DllImport(User,CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd,StringBuilder name,int capacity);
        [DllImport(Kernel)] static extern uint GetCurrentThreadId();
        [DllImport(Kernel)] static extern uint GetCurrentProcessId();
        [DllImport(Kernel,CharSet=CharSet.Unicode)] static extern IntPtr GetModuleHandle(string name);
        [DllImport(User)] static extern bool EnumThreadWindows(uint thread,Visit callback,IntPtr context);
        [DllImport(User)] static extern bool IsWindowVisible(IntPtr hwnd);
        [DllImport(User)] static extern bool IsIconic(IntPtr hwnd);
        [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd,int flag,out int result,int length);
        [DllImport(User,CharSet=CharSet.Unicode)] static extern ushort RegisterClass(ref Registration registration);
        [DllImport(User,CharSet=CharSet.Unicode)] static extern IntPtr CreateWindowEx(uint ex,string name,string title,uint style,
            int x,int y,int w,int h,IntPtr parent,IntPtr menu,IntPtr instance,IntPtr parameter);
        [DllImport(User,CharSet=CharSet.Unicode)] static extern IntPtr DefWindowProc(IntPtr hwnd,uint msg,IntPtr wp,IntPtr lp);
        [DllImport(User)] static extern bool DestroyWindow(IntPtr hwnd);
        [DllImport(User)] static extern bool ShowWindow(IntPtr hwnd,int mode);
        [DllImport(User)] static extern bool SetWindowPos(IntPtr hwnd,IntPtr after,int x,int y,int width,int height,uint flags);
        [DllImport(User)] static extern bool SetLayeredWindowAttributes(IntPtr hwnd,int key,byte alpha,int flags);
        [DllImport(User)] static extern bool InvalidateRect(IntPtr hwnd,IntPtr rect,bool erase);
        [DllImport(User)] static extern bool UpdateWindow(IntPtr hwnd);
        [DllImport(User)] static extern IntPtr BeginPaint(IntPtr hwnd,out PaintData paint);
        [DllImport(User)] static extern bool EndPaint(IntPtr hwnd,ref PaintData paint);
        [DllImport(User)] static extern int FillRect(IntPtr dc,ref Box box,IntPtr brush);
        [DllImport(Gdi)] static extern IntPtr CreateSolidBrush(int bgr);
        [DllImport(Gdi)] static extern bool DeleteObject(IntPtr obj);
        [DllImport(Gdi)] static extern IntPtr CreateRectRgn(int left,int top,int right,int bottom);
        [DllImport(Gdi)] static extern int CombineRgn(IntPtr dest,IntPtr source,IntPtr other,int mode);
        [DllImport(User)] static extern int SetWindowRgn(IntPtr hwnd,IntPtr region,bool redraw);
        [DllImport(User)] static extern int GetWindowRgn(IntPtr hwnd,IntPtr region);
        [DllImport(Gdi)] static extern int GetRgnBox(IntPtr region,out Box bounds);

        static readonly Stopwatch time=Stopwatch.StartNew();
        static readonly Procedure callback=Handle;
        static readonly string className="Forestime.Light.Veil."+Guid.NewGuid().ToString("N");
        static readonly Dictionary<IntPtr,VeilNative> layers=new Dictionary<IntPtr,VeilNative>();
        static bool registered;
        static readonly IntPtr Topmost=new IntPtr(-1);
        const uint Layered=0x80000, Transparent=0x20, NoActivate=0x8000000, Tool=0x80, AlwaysOnTop=8;
        internal const uint OverlayStyle=Layered|Transparent|NoActivate|Tool;
        internal const uint PlaceFlags=0x10|0x40|0x200|0x400; // NOACTIVATE, SHOWWINDOW, NOOWNERZORDER, NOSENDCHANGING
        const uint Prev=3, Popup=0x80000000;
        IntPtr layer;
        Rectangle last;
        Color tint;
        bool top,invalid;
        List<Rectangle> holes=new List<Rectangle>();
        public long Milliseconds {get{return time.ElapsedMilliseconds;}}
        public IntPtr Foreground {get{return GetForegroundWindow();}}

        public bool Matches(string device,Rectangle area)
        {
            if(invalid)return false;
            var midpoint=new PointXY{X=area.Left+area.Width/2,Y=area.Top+area.Height/2};
            IntPtr physical=MonitorFromPoint(midpoint,0);
            var monitor=new Monitor{Size=Marshal.SizeOf(typeof(Monitor))};
            return physical!=IntPtr.Zero && GetMonitorInfo(physical,ref monitor) &&
                String.Equals(device,monitor.Device,StringComparison.OrdinalIgnoreCase) && area==monitor.Rect.Rect;
        }

        public VeilTarget Read(IntPtr hwnd)
        {
            var item=new VeilTarget{Handle=hwnd};
            if(hwnd==IntPtr.Zero || hwnd==GetShellWindow())return item;
            item.Thread=GetWindowThreadProcessId(hwnd,out item.Process);
            if(item.Thread==0||item.Process==GetCurrentProcessId())return item;
            // 按下「保留」时控制台成为前台。仅暂停着色，原窗口下次回到前台才复核样式与区域。
            if(!IsWindowVisible(hwnd)||IsIconic(hwnd)||Foreground!=hwnd){item.Allowed=true;return item;}
            var info=new Info{Size=Marshal.SizeOf(typeof(Info))};
            if(!GetWindowInfo(hwnd,ref info) || (info.Style&0x40000000)!=0 ||
                (info.ExStyle&(NoActivate|Layered|Transparent|Tool))!=0)return item;
            var name=new StringBuilder(128);
            if(GetClassName(hwnd,name,name.Capacity)==0)return item;
            switch(name.ToString()) {
                case "Progman": case "WorkerW": case "Shell_TrayWnd": case "Shell_SecondaryTrayWnd":
                case "#32768":case "#32769":return item;
            }
            item.Allowed=true;
            item.Top=(info.ExStyle&AlwaysOnTop)!=0;
            int hidden;
            if(DwmGetWindowAttribute(hwnd,14,out hidden,4)!=0 || hidden!=0)return item;
            item.Client=info.Client.Rect;
            // 仅支持常规矩形客户区。形状复杂时不向窗口外着色。
            var region=CreateRectRgn(0,0,0,0);
            if(region==IntPtr.Zero)return item;
            try {
                int type=GetWindowRgn(hwnd,region);
                if(type==3 || type==1){item.Allowed=false;return item;}
                if(type==2) {
                    Box clip;
                    if(GetRgnBox(region,out clip)!=2)return item;
                    var visible=clip.Rect;visible.Offset(info.Area.Left,info.Area.Top);
                    item.Client=Rectangle.Intersect(item.Client,visible);
                }
            } finally {DeleteObject(region);}
            item.Visible=true;
            return item;
        }
        bool Create(Rectangle rect,bool above)
        {
            IntPtr module=GetModuleHandle(null);
            if(!registered){
                var wc=new Registration{Name=className,Instance=module,Handler=callback};
                if(RegisterClass(ref wc)==0)return false;
                registered=true;
            }
            top=above;
            layer=CreateWindowEx(OverlayStyle|(above?AlwaysOnTop:0),className,"",Popup,
                rect.X,rect.Y,rect.Width,rect.Height,IntPtr.Zero,IntPtr.Zero,module,IntPtr.Zero);
            if(layer==IntPtr.Zero)return false;
            layers.Add(layer,this);
            return true;
        }

        static IntPtr Handle(IntPtr hwnd,uint message,IntPtr wp,IntPtr lp)
        {
            if(message==0x84)return new IntPtr(-1); // HTTRANSPARENT
            if(message==0x21)return new IntPtr(3); // MA_NOACTIVATE
            if(message==0x14)return new IntPtr(1);
            VeilNative v;
            if(layers.TryGetValue(hwnd,out v)){
                if(message==0x7e || message==0x0010 || (message==0x218&&wp==new IntPtr(4))){
                    v.invalid=true;v.Hide();return IntPtr.Zero;
                }
                if(message==0x82){layers.Remove(hwnd);v.layer=IntPtr.Zero;v.invalid=true;}
                if(message==0x0f){
                    PaintData paint;
                    IntPtr dc=BeginPaint(hwnd,out paint);
                    try{
                        var brush=CreateSolidBrush(v.tint.R|(v.tint.G<<8)|(v.tint.B<<16));
                        try{
                            if(dc==IntPtr.Zero || brush==IntPtr.Zero || (paint.Area.Right>paint.Area.Left &&
                                paint.Area.Bottom>paint.Area.Top && FillRect(dc,ref paint.Area,brush)==0))v.invalid=true;
                        }finally{if(brush!=IntPtr.Zero)DeleteObject(brush);}
                    }finally{EndPaint(hwnd,ref paint);}
                    return IntPtr.Zero;
                }
            }
            return DefWindowProc(hwnd,message,wp,lp);
        }

        // 只为本工具同线程窗口留出原色区域。系统接管成功设置的 HRGN。
        bool ClipControls(Rectangle area,bool moved)
        {
            var next=new List<Rectangle>();
            var front=Foreground;
            EnumThreadWindows(GetCurrentThreadId(),delegate(IntPtr w,IntPtr ignored){
                Box bounds;
                if(!layers.ContainsKey(w)&&IsWindowVisible(w)&&!IsIconic(w)&&GetWindowRect(w,out bounds)){
                    // WS_VISIBLE 不等于还在用户眼前。控制台已退到目标后面时不能残留亮斑。
                    if(w!=front){
                        var panel=new Info{Size=Marshal.SizeOf(typeof(Info))};
                        int hidden;
                        if(!GetWindowInfo(w,ref panel)||(panel.ExStyle&AlwaysOnTop)==0 ||
                            DwmGetWindowAttribute(w,14,out hidden,4)!=0 || hidden!=0)return true;
                    }
                    Rectangle common=Rectangle.Intersect(bounds.Rect,area);
                    if(common.Width>0 && common.Height>0) {
                        common.Offset(-area.X,-area.Y);next.Add(common);
                    }
                }
                return true;
            },IntPtr.Zero);
            if(!moved && holes.SequenceEqual(next))return true;
            if(next.Count==0 && holes.Count==0)return true;
            IntPtr full=IntPtr.Zero;
            try{
                if(next.Count!=0){
                    full=CreateRectRgn(0,0,area.Width,area.Height);
                    if(full==IntPtr.Zero)return false;
                    foreach(var hole in next){
                        IntPtr cut=CreateRectRgn(hole.Left,hole.Top,hole.Right,hole.Bottom);
                        if(cut==IntPtr.Zero)return false;
                        try{if(CombineRgn(full,full,cut,4)==0)return false;} finally{DeleteObject(cut);}
                    }
                }
                if(SetWindowRgn(layer,full,true)==0)return false;
                full=IntPtr.Zero;holes=next;return true;
            }finally{if(full!=IntPtr.Zero)DeleteObject(full);}
        }

        public bool Paint(Rectangle area,Color color,IntPtr target,bool above)
        {
            if(invalid || area.Width<=0 || area.Height<=0 || color.A==0 || color.A>153)return false;
            if(layer!=IntPtr.Zero && top!=above)Clear();
            var window=target!=IntPtr.Zero;
            if(window && target!=Foreground){Hide();return true;}
            if(layer==IntPtr.Zero && !Create(area,above))return false;
            var moved=area!=last;
            if(moved && IsWindowVisible(layer))Hide();
            bool repaint=color!=tint;
            if(repaint) {
                tint=color;
                if(!SetLayeredWindowAttributes(layer,0,tint.A,2))return false;
            }
            if(!ClipControls(area,moved))return false;
            var visible=IsWindowVisible(layer);
            // 局部模式插到目标正上方，而不是强行盖住前面的弹窗和置顶工具。
            var before=window?GetWindow(target,Prev):IntPtr.Zero;
            bool toPlace=window && before!=layer;
            // 跨两屏的同一客户区可同时有两片遮罩。相邻的工具色面无需反复交换层级。
            if(toPlace && visible){
                var current=before;
                for(int i=0;i<layers.Count&&layers.ContainsKey(current);i++){
                    if(current==layer){toPlace=false;break;}
                    current=GetWindow(current,Prev);
                }
            }
            if(!visible || moved || toPlace) {
                var anchor=above?Topmost:IntPtr.Zero;
                if(window&&before!=IntPtr.Zero&&before!=layer){
                    var info=new Info{Size=Marshal.SizeOf(typeof(Info))};
                    if(!GetWindowInfo(before,ref info)){Hide();return true;}
                    if(((info.ExStyle&AlwaysOnTop)!=0)==above)anchor=before;
                }
                if(!SetWindowPos(layer,anchor,area.X,area.Y,area.Width,area.Height,PlaceFlags))return false;
                Box actual;
                if(!GetWindowRect(layer,out actual) || actual.Rect!=area)return false;
                last=area;
            }
            if(repaint || moved || !visible) {
                if(!InvalidateRect(layer,IntPtr.Zero,false) || !UpdateWindow(layer))return false;
            }
            if(window&&target!=Foreground)Hide();
            return !invalid;
        }

        public void Hide()
        {
            if(layer!=IntPtr.Zero&&IsWindowVisible(layer))ShowWindow(layer,0);
        }
        public void Clear()
        {
            if(layer!=IntPtr.Zero){
                var old=layer;
                Hide();SetLayeredWindowAttributes(old,0,0,2);
                DestroyWindow(old);layers.Remove(old);
            }
            layer=IntPtr.Zero;last=Rectangle.Empty;holes.Clear();invalid=false;tint=Color.Empty;
        }
    }
}
