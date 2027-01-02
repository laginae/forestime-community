// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Pipes;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;
using System.Threading;
using Microsoft.Win32.SafeHandles;

namespace Forestime.Light
{
    // 普通进程仅发亮度/色温指令。子进程持有原始曲线，并负责看护、校验与退出恢复。
    // 守护程序不接收路径或外部提供的曲线，也不写配置。双向校验管道端点身份后才接受首条指令。
    internal sealed class Gamma : ILightOutput, IGammaBaseline
    {
        enum Op : byte {Begin=1,Keep,Change,Pulse,Restore}
        const string Prefix="Forestime.Light.SDR.";
        NamedPipeServerStream pipe;
        Process worker;
        ushort[] backup;
        string bindingKey,verifiedStamp;
        IAsyncResult waiting;
        readonly byte[] reply=new byte[1];
        bool en;
        long sentAt;
        public bool Active {get;private set;}
        public string Error {get;private set;}
        public string OriginalStamp {get;private set;}
        public string ExpectedStamp {private get;set;}
        [DllImport("kernel32.dll")] static extern bool GetNamedPipeServerProcessId(SafePipeHandle pipe,out uint id);
        [DllImport("kernel32.dll")] static extern bool GetNamedPipeClientProcessId(SafePipeHandle pipe,out uint id);
        static string Image {get{return Assembly.GetExecutingAssembly().Location;}}
        static long Now {get{return (long)(Stopwatch.GetTimestamp()*(1000d/Stopwatch.Frequency));}}
        static bool Token(string v)
        {
            if(v==null||v.Length!=32)return false;
            foreach(char c in v)if(!((c>='a'&&c<='f')||(c>='0'&&c<='9')))return false;
            return true;
        }
        internal static List<LightScreen> Screens(bool english){return GammaPanel.Screens(english);}
        static IGammaPanel Device(string token)
        {
#if FORESTIME_GAMMA_FAKE
            return new FakeGammaPanel(token);
#else
            return new NativeGammaPanel(token);
#endif
        }

        internal static string ReadOriginalStamp(LightScreen screen)
        {
            if(screen==null||!screen.Stable||!screen.GammaAllowed||!Token(screen.Key)||!Token(screen.RouteStamp))return null;
            string binding=GammaPanel.Binding(screen);
            var device=Device(binding);
            var path=device as IGammaRoute;
            string route=GammaPanel.RouteKey(screen);
            if(path==null||!device.Current()||path.CurrentRoute!=route)return null;
            string stamp=GammaLease.Fingerprint(route,device.Read());
            return stamp!=null&&device.Current()&&path.CurrentRoute==route?stamp:null;
        }

        static RampStatus Serve(NamedPipeClientStream client,Process parent,string binding)
        {
            var lease=new GammaLease(Device(binding),()=>Now);
            RampStatus result=RampStatus.Lost;
            try
            {
                long started=Now;
                client.WriteByte((byte)RampStatus.Good);
                var command=new byte[41];
                while(true)
                {
                    int offset=0;
                    while(offset<command.Length)
                    {
                        var r=client.BeginRead(command,offset,command.Length-offset,null,null);
                        using(var wait=r.AsyncWaitHandle)
                        {
                            while(!wait.WaitOne(100))
                            {
                                if(parent.HasExited||(!lease.Active&&Now-started>4000))return RampStatus.Lost;
                                if(lease.Active)
                                {
                                    result=lease.CheckTime();
                                    if(result!=RampStatus.Good)return result;
                                }
                            }
                            int n=client.EndRead(r);
                            if(n==0)return RampStatus.Lost;
                            offset+=n;
                        }
                    }
                    if(parent.HasExited||(!lease.Active&&Now-started>4000))return RampStatus.Lost;
                    int percent=BitConverter.ToInt32(command,1),kelvin=BitConverter.ToInt32(command,5);
                    switch((Op)command[0])
                    {
                        case Op.Begin: result=lease.Begin(percent,kelvin,Encoding.ASCII.GetString(command,9,32));break;
                        case Op.Keep: result=lease.Keep();break;
                        case Op.Change: result=lease.Change(percent,kelvin);break;
                        case Op.Pulse: result=lease.Pulse();break;
                        case Op.Restore: result=lease.End(RampStatus.Good);break;
                        default: result=RampStatus.Invalid;break;
                    }
                    if(result!=RampStatus.Good && lease.Active)result=lease.End(result);
                    // 只在成功试调或换挡后回传 32 字符摘要，单次只有一个待确认命令。
                    if(result==RampStatus.Good&&((Op)command[0]==Op.Begin||(Op)command[0]==Op.Change))
                    {
                        var response=new byte[33];
                        Encoding.ASCII.GetBytes(lease.LastStamp,0,32,response,1);
                        client.Write(response,0,response.Length);
                    }
                    else client.WriteByte((byte)result);
                    if(!lease.Active||result!=RampStatus.Good)return result;
                }
            }
            finally{lease.End(RampStatus.Lost);}
        }
        static RampStatus Worker(string[] args)
        {
            int pid;long birth;
            if(args.Length!=5||!Token(args[1])||!Token(args[4])||
                !Int32.TryParse(args[2],NumberStyles.None,CultureInfo.InvariantCulture,out pid)||pid<=0||
                !Int64.TryParse(args[3],NumberStyles.None,CultureInfo.InvariantCulture,out birth))return RampStatus.Invalid;
            using(var parent=Process.GetProcessById(pid))
            using(var own=Process.GetCurrentProcess())
            {
                if(pid==own.Id||parent.SessionId!=own.SessionId||parent.StartTime.ToUniversalTime().Ticks!=birth||
                   !String.Equals(parent.MainModule.FileName,Image,StringComparison.OrdinalIgnoreCase))return RampStatus.Invalid;
                using(var client=new NamedPipeClientStream(".",Prefix+args[1],PipeDirection.InOut,
                    PipeOptions.Asynchronous,TokenImpersonationLevel.Identification))
                {
                    client.Connect(2000);
                    uint server;
                    if(!GetNamedPipeServerProcessId(client.SafePipeHandle,out server)||server!=pid||parent.HasExited)
                        return RampStatus.Invalid;
                    bool exclusive;
                    using(var guard=new Mutex(true,@"Local\"+Prefix+args[4],out exclusive))
                    {
                        if(!exclusive){client.WriteByte((byte)RampStatus.Busy);return RampStatus.Busy;}
                        try{return Serve(client,parent,args[4]);}finally{guard.ReleaseMutex();}
                    }
                }
            }
        }
        internal static bool RunWorker(string[] args)
        {
            if(args==null||args.Length==0||args[0]!="--gamma-worker")return false;
            try{Environment.ExitCode=(int)Worker(args);}
            catch(Exception){Environment.ExitCode=(int)RampStatus.Lost;}
            return true;
        }

        string Message(RampStatus code)
        {
            switch(code)
            {
                case RampStatus.Good:return "";
                case RampStatus.Invalid:return en?"Invalid light request.":"参数或调光状态已失效。";
                case RampStatus.ReadFailed:return en?"Could not verify the display curve. Check your display settings.":"无法核对显示曲线，请检查颜色设置。";
                case RampStatus.Refused:return en?"The driver did not apply this curve. Try a shade.":"显卡未采用这条曲线，请尝试柔光遮罩。";
                case RampStatus.Modified:return en?"The curve changed outside Forestime. Left it untouched.":"当前曲线与森时写入值不同，已停止并保留当前设置。";
                case RampStatus.Expired:return en?"Trial expired. The previous curve was restored.":"试调超时，已回到试调前的曲线。";
                case RampStatus.Busy:return en?"This screen already has a light session.":"此屏已有一组调光在运行。";
                case RampStatus.Different:return en?"Display changed. Stopped without writing to another output.":"屏幕状态已变，已停止。请核对显示设置。";
                case RampStatus.Unavailable:return en?"Display unavailable or not verified as SDR.":"显示器已断开，或无法确认当前为 SDR。";
                case RampStatus.RestoreFailed:return en?"Could not confirm recovery. Check Windows display settings.":"未能核实曲线已恢复，请检查 Windows 显示设置。";
                case RampStatus.StartFailed:return en?"The safety worker could not start. No change made.":"看护进程未就绪，未开始调光。";
                case RampStatus.Recovered:return en?"Safety worker stopped. Light restored the previous curve.":"看护进程意外退出，主程序已核对并恢复原曲线。";
                default:return en?"Connection to the safety worker lost. Check display settings.":"看护连接已断开，请核对显示设置。";
            }
        }
        RampStatus BackupAfterExit()
        {
            if(backup==null||String.IsNullOrEmpty(verifiedStamp))return RampStatus.Lost;
            using(var gate=new Mutex(false,@"Local\"+Prefix+bindingKey))
            {
                bool held;
                try{held=gate.WaitOne(0);}catch(AbandonedMutexException){held=true;}
                if(!held)return RampStatus.Busy;
                try{return GammaLease.Backup(Device(bindingKey),backup,verifiedStamp);}
                finally{gate.ReleaseMutex();}
            }
        }
        bool Close(RampStatus result)
        {
            Active=false;
            if(pipe!=null){try{pipe.Dispose();}catch(IOException){}pipe=null;}
            if(waiting!=null){waiting.AsyncWaitHandle.Close();waiting=null;}
            if(worker!=null)
            {
                try
                {
                    if(result==RampStatus.Lost&&worker.WaitForExit(200))
                    {
                        RampStatus fallback=BackupAfterExit();
                        if(fallback!=RampStatus.Lost)result=fallback;
                        else if(worker.ExitCode>0&&worker.ExitCode<=(int)RampStatus.StartFailed)
                            result=(RampStatus)worker.ExitCode;
                    }
                }
                catch(Exception){result=RampStatus.RestoreFailed;}
                worker.Dispose();worker=null;
            }
            backup=null;verifiedStamp=bindingKey=null;
            Error=Message(result);
            return result==RampStatus.Good;
        }

        void Listen()
        {
            sentAt=Now;
            waiting=pipe.BeginRead(reply,0,1,null,null);
        }
        void Send(Op op,int value,int temperature)
        {
            var buf=new byte[41];
            buf[0]=(byte)op;
            Buffer.BlockCopy(BitConverter.GetBytes(value),0,buf,1,4);
            Buffer.BlockCopy(BitConverter.GetBytes(temperature),0,buf,5,4);
            if(op==Op.Begin)Encoding.ASCII.GetBytes(OriginalStamp,0,32,buf,9);
            pipe.Write(buf,0,buf.Length);
            Listen();
        }
        bool Receive(int timeout)
        {
            if(waiting==null)return true;
            if(!waiting.AsyncWaitHandle.WaitOne(timeout))return Close(RampStatus.Lost);
            var done=waiting;
            int n=pipe.EndRead(done);
            done.AsyncWaitHandle.Close();waiting=null;
            if(n!=1)return Close(RampStatus.Lost);
            var result=(RampStatus)reply[0];
            if(result!=RampStatus.Good)return Close(result);
            return true;
        }
        bool ReadStamp()
        {
            var bytes=new byte[32];
            int offset=0;
            long start=Now;
            while(offset<bytes.Length)
            {
                var read=pipe.BeginRead(bytes,offset,bytes.Length-offset,null,null);
                using(var token=read.AsyncWaitHandle)
                {
                    if(!token.WaitOne((int)Math.Max(0,400-(Now-start))))return Close(RampStatus.Lost);
                    int n=pipe.EndRead(read);
                    if(n==0)return Close(RampStatus.Lost);
                    offset+=n;
                }
            }
            string next=Encoding.ASCII.GetString(bytes);
            if(!Token(next))return Close(RampStatus.Lost);
            verifiedStamp=next;
            return true;
        }
        public bool Begin(LightScreen screen,int percent,int kelvin,bool english)
        {
            if(Active){Restore();if(!String.IsNullOrEmpty(Error))return false;}
            en=english;Error="";
            if(screen==null || !screen.Stable || !screen.GammaAllowed || !Token(screen.Key) ||
               String.IsNullOrEmpty(screen.Device))return Close(RampStatus.Unavailable);
            if(!GammaLease.Allowed(percent,kelvin))return Close(RampStatus.Invalid);
            bool armed=false;
            try
            {
                string nonce=Guid.NewGuid().ToString("N");
                var security=new PipeSecurity();
                security.SetAccessRuleProtection(true,false);
                using(var id=WindowsIdentity.GetCurrent())
                    security.AddAccessRule(new PipeAccessRule(id.User,PipeAccessRights.ReadWrite,AccessControlType.Allow));
                pipe=new NamedPipeServerStream(Prefix+nonce,PipeDirection.InOut,1,PipeTransmissionMode.Byte,
                    PipeOptions.Asynchronous,1024,1024,security);
                IAsyncResult connected=pipe.BeginWaitForConnection(null,null);
                using(var self=Process.GetCurrentProcess())
                using(var ready=connected.AsyncWaitHandle)
                {
                    var args=String.Format(CultureInfo.InvariantCulture,"--gamma-worker {0} {1} {2} {3}",
                        nonce,self.Id,self.StartTime.ToUniversalTime().Ticks,GammaPanel.Binding(screen));
                    worker=Process.Start(new ProcessStartInfo(Image,args) {
                        CreateNoWindow=true,UseShellExecute=false,WindowStyle=ProcessWindowStyle.Hidden,
                        WorkingDirectory=Path.GetDirectoryName(Image)
                    });
                    if(worker==null||!ready.WaitOne(2600))return Close(RampStatus.StartFailed);
                    pipe.EndWaitForConnection(connected);
                }
                uint client;
                if(!GetNamedPipeClientProcessId(pipe.SafePipeHandle,out client)||client!=worker.Id)
                    return Close(RampStatus.StartFailed);
                Listen();if(!Receive(900))return false;
                bindingKey=GammaPanel.Binding(screen);
                var current=Device(bindingKey);
                if(!current.Current())return Close(RampStatus.Unavailable);
                var path=current as IGammaRoute;
                string route=GammaPanel.RouteKey(screen);
                if(route!=(path==null?null:path.CurrentRoute))return Close(RampStatus.Different);
                backup=current.Read();
                OriginalStamp=GammaLease.Fingerprint(route,backup);
                if(OriginalStamp==null)return Close(RampStatus.ReadFailed);
                // 面板核对之后也可能发生色彩变化。发送第一条写入指令之前必须再次匹配。
                if(ExpectedStamp!=null&&ExpectedStamp!=OriginalStamp)return Close(RampStatus.Modified);
                armed=true;
                Send(Op.Begin,percent,kelvin);
                if(!Receive(2000)||!ReadStamp())return false;
                Active=true;
                return true;
            }
            catch(Exception){return Close(armed?RampStatus.Lost:RampStatus.StartFailed);}
        }
        bool Request(Op op,int value,int temperature)
        {
            if(!Active)return false;
            try
            {
                if(!Receive(700))return false;
                Send(op,value,temperature);
                return Receive(1800)&&(op!=Op.Change||ReadStamp());
            }
            catch(Exception){return Close(RampStatus.Lost);}
        }
        public bool Keep(){return Request(Op.Keep,0,0);}
        public bool Change(int percent,int kelvin){return Request(Op.Change,percent,kelvin);}
        public bool Pulse()
        {
            if(!Active)return false;
            try
            {
                if(waiting!=null&&!waiting.IsCompleted)
                {
                    if(Now-sentAt>2500)return Close(RampStatus.Lost);
                    return true;
                }
                if(!Receive(0))return false;
                if(Now-sentAt<350)return true;
                Send(Op.Pulse,0,0);
                return true;
            }
            catch(Exception){return Close(RampStatus.Lost);}
        }
        public void Restore()
        {
            if(!Active)return;
            if(Request(Op.Restore,0,0))Close(RampStatus.Good);
        }
        public void Dispose(){Restore();}
    }
}
