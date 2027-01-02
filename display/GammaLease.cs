// SPDX-License-Identifier: MPL-2.0
using System;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;

namespace Forestime.Light
{
    internal enum RampStatus : byte
    {
        Good,Invalid,Unavailable,ReadFailed,Refused,Modified,Expired,Lost,RestoreFailed,Busy,Different,StartFailed,Recovered
    }

    internal interface IGammaPanel
    {
        bool Current();
        ushort[] Read();
        bool Write(ushort[] ramp);
    }

    internal interface IGammaRoute { string CurrentRoute {get;} }

    // 一个操作一个 DC，避免显示事件后复用旧句柄。只有看护和恢复路径能写入。
    internal sealed class NativeGammaPanel : IGammaPanel, IGammaRoute
    {
        readonly string binding;
        string device;
        public string CurrentRoute {get;private set;}
        internal NativeGammaPanel(string binding) { this.binding=binding; }
        public bool Current()
        {
            var s=GammaPanel.Screens(false).SingleOrDefault(x=>x.GammaAllowed && x.Stable && GammaPanel.Binding(x)==binding);
            if(s==null)return false;
            device=s.Device;
            CurrentRoute=GammaPanel.RouteKey(s);
            return !String.IsNullOrEmpty(device);
        }
        [DllImport("gdi32.dll",CharSet=CharSet.Unicode,EntryPoint="CreateDCW")]
        static extern IntPtr CreateDC(string driver,string device,string output,IntPtr init);
        [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern bool GetDeviceGammaRamp(IntPtr dc,[Out] ushort[] table);
        [DllImport("gdi32.dll")] static extern bool SetDeviceGammaRamp(IntPtr dc,[In] ushort[] table);

        public ushort[] Read()
        {
            if(String.IsNullOrEmpty(device))return null;
            IntPtr dc=CreateDC(device,device,null,IntPtr.Zero);
            if(dc==IntPtr.Zero)return null;
            try
            {
                var values=new ushort[768];
                return GetDeviceGammaRamp(dc,values)?values:null;
            }
            finally{DeleteDC(dc);}
        }
        public bool Write(ushort[] values)
        {
            if(String.IsNullOrEmpty(device)||values==null||values.Length!=768)return false;
            IntPtr dc=CreateDC(device,device,null,IntPtr.Zero);
            if(dc==IntPtr.Zero)return false;
            try{return SetDeviceGammaRamp(dc,values);}
            finally{DeleteDC(dc);}
        }
    }

    // 每一轮只依据获取控制前的原始 LUT 计算，不能把上一次调整再乘一次。
    // 仅守护进程写入调光值。两边各自读取首次原值，传输摘要，不接受调用方的自定义曲线。
    internal sealed class GammaLease
    {
        internal const int TrialMs=10000,HeartbeatMs=4000;
        readonly IGammaPanel panel;
        readonly Func<long> time;
        ushort[] original,last,pending;
        long deadline,heartbeat,check;
        bool confirmed;
        static readonly double[] green={.70,.76,.81,.85,.90,.93,.965,1};
        static readonly double[] blue={.43,.54,.65,.73,.82,.88,.945,1};
        internal GammaLease(IGammaPanel panel,Func<long> time){this.panel=panel;this.time=time;}
        internal bool Active {get{return original!=null;}}
        internal static bool Allowed(int percent,int kelvin)
        {return percent>=40 && percent<=100 && kelvin>=3000 && kelvin<=6500;}

        // 仅提供视觉近似值，不替代校色仪。6500K 时保持原来的白平衡。
        internal static double[] Gains(int percent,int kelvin)
        {
            if(!Allowed(percent,kelvin))throw new ArgumentOutOfRangeException();
            double level=percent/100.0, step=(kelvin-3000)/500.0;
            int i=Math.Min(6,(int)step);
            double part=step-i;
            return new[]{level,level*(green[i]+part*(green[i+1]-green[i])),
                level*(blue[i]+part*(blue[i+1]-blue[i]))};
        }
        static bool Safe(ushort[] table)
        {
            if(table==null||table.Length!=768)return false;
            for(int c=0;c<=512;c+=256)
            {
                // 已有极暗、反相或非常规曲线时保留系统原样。
                if(table[c]>8192 || table[c+255]<32768 || table[c+128]<8192)return false;
                for(int i=c+1;i<c+256;i++)if(table[i]<table[i-1])return false;
            }
            return true;
        }
        static bool Same(ushort[] a,ushort[] b)
        {return a!=null&&b!=null&&a.Length==768&&b.Length==768&&a.SequenceEqual(b);}
        // 部分驱动回读 8 位值。只接受整条曲线逐点符合一个固定量化方式，不能用宽松误差吞掉外部更改。
        static bool Written(ushort[] actual,ushort[] desired)
        {
            if(actual==null||desired==null||actual.Length!=768||desired.Length!=768)return false;
            bool full=true,high=true,copy=true,rounded=true;
            for(int i=0;i<768;i++)
            {
                int a=actual[i],d=desired[i];
                full&=a==d;high&=a==(d&0xff00);copy&=a==257*(d>>8);rounded&=a==257*((d+128)/257);
                if(!(full||high||copy||rounded))return false;
            }
            return true;
        }
        internal static string Stamp(ushort[] values)
        {
            if(values==null||values.Length!=768)return "";
            var bytes=new byte[1536];
            Buffer.BlockCopy(values,0,bytes,0,bytes.Length);
            return GammaPanel.Token(Convert.ToBase64String(bytes));
        }
        internal static string Fingerprint(string route,ushort[] ramp)
        {
            if(!Safe(ramp))return null;
            return route==null?Stamp(ramp):GammaPanel.Token("FT-SDR-2|"+route+"|"+Stamp(ramp));
        }
        string CurrentRoute {get{return panel is IGammaRoute?((IGammaRoute)panel).CurrentRoute:null;}}
        string entryRoute;
        internal string LastStamp {get{return Stamp(last);}}
        internal RampStatus Begin(int percent,int kelvin,string match=null)
        {
            if(Active||!Allowed(percent,kelvin))return RampStatus.Invalid;
            if(!panel.Current())return RampStatus.Unavailable;
            var values=panel.Read();
            if(!Safe(values))return RampStatus.ReadFailed;
            entryRoute=CurrentRoute;
            if(match!=null&&Fingerprint(entryRoute,values)!=match)return RampStatus.Modified;
            original=last=(ushort[])values.Clone();
            confirmed=false;
            RampStatus result=Apply(percent,kelvin);
            if(result!=RampStatus.Good)return result;
            long now=time();
            deadline=now+TrialMs;heartbeat=now+HeartbeatMs;check=now+1250;
            return RampStatus.Good;
        }
        RampStatus Verify()
        {
            if(!panel.Current())return RampStatus.Different;
            if(CurrentRoute!=entryRoute)return RampStatus.Different;
            var observed=panel.Read();
            if(observed==null)return RampStatus.ReadFailed;
            if(!Same(observed,last))return RampStatus.Modified;
            return RampStatus.Good;
        }
        RampStatus Apply(int percent,int kelvin)
        {
            if(!Allowed(percent,kelvin))return End(RampStatus.Invalid);
            var gains=Gains(percent,kelvin);
            var next=new ushort[768];
            for(int i=0;i<768;i++)next[i]=(ushort)Math.Round(original[i]*gains[i>>8]);
            var valid=Verify();
            if(valid!=RampStatus.Good)return End(valid);
            if(Same(next,last))return RampStatus.Good;
            pending=next;
            bool success=panel.Write(next);
            if(!panel.Current())return End(RampStatus.Different);
            var observed=panel.Read();
            if(observed==null)return End(RampStatus.ReadFailed);
            if(Same(observed,last))return End(RampStatus.Refused);
            if(!Written(observed,next))return End(RampStatus.Modified);
            last=observed;pending=null;
            if(!success)return End(RampStatus.Refused);
            return RampStatus.Good;
        }
        internal RampStatus CheckTime()
        {
            if(!Active)return RampStatus.Invalid;
            long now=time();
            if(!confirmed&&now>=deadline)return End(RampStatus.Expired);
            if(now>=heartbeat)return End(RampStatus.Lost);
            return RampStatus.Good;
        }
        internal RampStatus Pulse()
        {
            var result=CheckTime();
            if(result!=RampStatus.Good)return result;
            if(time()>=check)
            {
                result=Verify();
                if(result!=RampStatus.Good)return End(result);
                check=time()+1250;
            }
            heartbeat=time()+HeartbeatMs;
            return RampStatus.Good;
        }
        internal RampStatus Keep()
        {
            var result=CheckTime();
            if(result!=RampStatus.Good)return result;
            result=Verify();
            if(result!=RampStatus.Good)return End(result);
            result=CheckTime();
            if(result!=RampStatus.Good)return result;
            confirmed=true;
            heartbeat=time()+HeartbeatMs;
            return RampStatus.Good;
        }
        internal RampStatus Change(int percent,int kelvin)
        {
            var result=CheckTime();
            if(result!=RampStatus.Good)return result;
            if(!confirmed)return End(RampStatus.Invalid);
            result=Apply(percent,kelvin);
            if(result==RampStatus.Good)heartbeat=time()+HeartbeatMs;
            return result;
        }
        internal RampStatus End(RampStatus reason)
        {
            if(!Active)return reason;
            try
            {
                if(pending==null&&Same(original,last))return reason;
                // 切换到另一块屏幕后，即使 GDI 名称相同，也不再写入。
                // 用户或其他软件已改动时，保留对方的值。
                for(int tries=0;tries<2;tries++)
                {
                    if(!panel.Current())return RampStatus.Different;
                    var observed=panel.Read();
                    if(observed==null)continue;
                    if(Same(observed,original))return reason;
                    if(!Same(observed,last)&&!Written(observed,pending))return RampStatus.Modified;
                    panel.Write(original);
                    if(!panel.Current())return RampStatus.Different;
                    if(Same(panel.Read(),original))return reason;
                }
                return RampStatus.RestoreFailed;
            }
            catch(Exception){return RampStatus.RestoreFailed;}
            finally{original=last=pending=null;confirmed=false;}
        }

        // 只有独占守护进程已退出且主进程重新取得同一设备的互斥锁时才使用。
        // 原值来自主进程自己的首次读取。守护进程只返回已写入并回读通过的摘要。
        internal static RampStatus Backup(IGammaPanel panel,ushort[] seed,string ack)
        {
            if(!Safe(seed)||String.IsNullOrEmpty(ack)||ack==Stamp(seed))return RampStatus.Lost;
            if(!panel.Current())return RampStatus.Different;
            var cur=panel.Read();
            if(cur==null)return RampStatus.ReadFailed;
            if(Same(seed,cur))return RampStatus.Lost;
            if(Stamp(cur)!=ack)return RampStatus.Modified;
            if(!panel.Current())return RampStatus.Different;
            if(!Same(cur,panel.Read()))return RampStatus.Modified;
            panel.Write(seed);
            return panel.Current()&&Same(seed,panel.Read())?RampStatus.Recovered:RampStatus.RestoreFailed;
        }
    }
}
