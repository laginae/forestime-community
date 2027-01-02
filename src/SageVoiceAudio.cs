// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;
using System.Windows.Threading;

namespace Forestime
{
    // 语音不进入 WebView、临时文件或预约提醒的播放通道。WinMM 每次只持有一块有上限的 PCM 内存。
    internal interface ISageAudio : IDisposable
    {
        void Record();
        byte[] Finish();
        void Play(byte[] wav, Action done);
    }

    internal sealed class SageVoiceAudio : ISageAudio
    {
        [StructLayout(LayoutKind.Sequential,Pack=2)]
        struct Format
        {
            public ushort pcm, channels;
            public uint rate, perSecond;
            public ushort align, bits, extra;
        }
        [StructLayout(LayoutKind.Sequential)]
        struct Header
        {
            public IntPtr buffer;
            public uint capacity, recorded;
            public UIntPtr user;
            public uint flags, loops;
            public IntPtr next;
            public UIntPtr reserved;
        }

        const string WinMM = "winmm.dll";
        const int Seconds = 20, BytesPerSecond = 32000, Size = Seconds * BytesPerSecond;
        static readonly uint HeaderBytes = (uint)Marshal.SizeOf(typeof(Header));
        [DllImport(WinMM)] static extern uint waveInOpen(out IntPtr h, uint device, ref Format fmt, IntPtr cb, IntPtr user, uint flags);
        [DllImport(WinMM)] static extern uint waveInPrepareHeader(IntPtr h, IntPtr header, uint bytes);
        [DllImport(WinMM)] static extern uint waveInAddBuffer(IntPtr h, IntPtr header, uint bytes);
        [DllImport(WinMM)] static extern uint waveInStart(IntPtr h);
        [DllImport(WinMM)] static extern uint waveInStop(IntPtr h);
        [DllImport(WinMM)] static extern uint waveInReset(IntPtr h);
        [DllImport(WinMM)] static extern uint waveInUnprepareHeader(IntPtr h, IntPtr header, uint bytes);
        [DllImport(WinMM)] static extern uint waveInClose(IntPtr h);
        [DllImport(WinMM)] static extern uint waveOutOpen(out IntPtr h, uint device, ref Format fmt, IntPtr cb, IntPtr user, uint flags);
        [DllImport(WinMM)] static extern uint waveOutPrepareHeader(IntPtr h, IntPtr header, uint bytes);
        [DllImport(WinMM)] static extern uint waveOutWrite(IntPtr h, IntPtr header, uint bytes);
        [StructLayout(LayoutKind.Sequential)]
        struct PlaybackTime { public uint type,value,reserved; }
        [DllImport(WinMM)] static extern uint waveOutGetPosition(IntPtr h,ref PlaybackTime time,uint length);
        [DllImport(WinMM)] static extern uint waveOutGetNumDevs();
        internal static bool OutputAvailable
        {
            get{try{return waveOutGetNumDevs()>0;}catch{return false;}}
        }
        [DllImport(WinMM)] static extern uint waveOutReset(IntPtr h);
        [DllImport(WinMM)] static extern uint waveOutUnprepareHeader(IntPtr h, IntPtr header, uint bytes);
        [DllImport(WinMM)] static extern uint waveOutClose(IntPtr h);

        IntPtr handle, block, hdr;
        int allocation;
        bool input, prepared, closed;
        DispatcherTimer watch;
        static readonly byte[] silence = new byte[4096];

        static Format Pcm(int channels, int hz)
        {
            return new Format { pcm=1, channels=(ushort)channels, rate=(uint)hz, perSecond=(uint)(hz*channels*2), align=(ushort)(channels*2), bits=16 };
        }

        // 不把网络返回的容器直接交给系统解码器。仅播放常规 PCM 16 位 WAV；跳过 INFO、JUNK 等元数据。
        static Format Inspect(byte[] wav, int maxSeconds, out int offset, out int size)
        {
            offset=size=0;
            Format f=new Format();
            if (wav==null || wav.Length<44 || wav.Length>8*1024*1024 ||
                BitConverter.ToUInt32(wav,0)!=0x46464952 || BitConverter.ToUInt32(wav,8)!=0x45564157 ||
                BitConverter.ToUInt32(wav,4)!=wav.Length-8) throw new InvalidDataException();
            int start=12;
            while (start<=wav.Length-8)
            {
                uint id=BitConverter.ToUInt32(wav,start);
                int n=BitConverter.ToInt32(wav,start+4);
                start+=8;
                if(n<0||n>wav.Length-start)throw new InvalidDataException();
                if(id==0x20746d66)
                {
                    if(n<16||f.pcm!=0||BitConverter.ToUInt16(wav,start)!=1||BitConverter.ToUInt16(wav,start+14)!=16)throw new InvalidDataException();
                    int channels=BitConverter.ToUInt16(wav,start+2), hz=BitConverter.ToInt32(wav,start+4);
                    if(channels<1||channels>2||hz<8000||hz>48000)throw new InvalidDataException();
                    f=Pcm(channels,hz);
                    if(BitConverter.ToUInt32(wav,start+8)!=f.perSecond||BitConverter.ToUInt16(wav,start+12)!=f.align)throw new InvalidDataException();
                }
                if(id==0x61746164)
                {
                    if(offset!=0)throw new InvalidDataException();
                    offset=start;size=n;
                }
                start+=n+(n&1);
            }
            if(start!=wav.Length||f.pcm==0||offset==0||size<f.perSecond/10||size>f.perSecond*maxSeconds||size%f.align!=0)
                throw new InvalidDataException();
            if (!HasSamples(wav,offset,size))throw new InvalidDataException();
            return f;
        }
        static bool HasSamples(byte[] data,int start,int size)
        {
            for(int i=start;i<start+size;i+=2)
            {
                short value=BitConverter.ToInt16(data,i);
                if(value>3||value< -3)return true;
            }
            return false;
        }
        internal static void Validate(byte[] wav, int seconds)
        {
            int off,n; Inspect(wav,seconds,out off,out n);
        }

        internal static int CueLengthMs(byte[] wav)
        {
            int off,n;
            var format=Inspect(wav,18,out off,out n);
            return (int)((n*1000L+format.perSecond-1)/format.perSecond);
        }

        // 只处理已验证的短口令。先缩短停顿，再使用波形相似叠加法（WSOLA），保持采样率和音高。
        // 返回原数组表示不需处理，null 表示不应硬塞入当前窗口。绝不改写离线包。
        internal static byte[] FitCue(byte[] wav,int limitMs)
        {
            if(limitMs==Int32.MaxValue)return wav;
            int off,bytes;
            var fmt=Inspect(wav,18,out off,out bytes);
            if(bytes*1000L<=limitMs*(long)fmt.perSecond)return wav;
            if(limitMs<350 || fmt.channels!=1 || bytes>fmt.perSecond*9)return null;
            int hz=(int)fmt.rate, target=hz*limitMs/1000, n=bytes/2;
            if(n>target*1.55)return null;
            short[] src=new short[n],dst=new short[target];
            byte[] pcm=new byte[2*target];
            try
            {
                Buffer.BlockCopy(wav,off,src,0,bytes);
                int read=0,write=0,drop=n-target,keep=hz*75/1000;
                while(read<n)
                {
                    if(src[read]<-90 || src[read]>90 || drop==0){src[write++]=src[read++];continue;}
                    int begin=read;
                    while(read<n && src[read]>=-90 && src[read]<=90)read++;
                    int len=read-begin,cut=Math.Min(drop,Math.Max(0,len-keep));
                    int first=(len-cut)/2;
                    Array.Copy(src,begin,src,write,first);
                    Array.Copy(src,begin+first+cut,src,write+first,len-first-cut);
                    write+=len-cut;
                    drop-=cut;
                }
                if(write>target*1.40)return null;
                if(write==target)Array.Copy(src,dst,target);
                else StretchSpeech(src,write,dst,hz);
                Buffer.BlockCopy(dst,0,pcm,0,pcm.Length);
                return WriteWav(pcm,pcm.Length,hz);
            }
            finally
            {
                Array.Clear(src,0,src.Length);Array.Clear(dst,0,dst.Length);Array.Clear(pcm,0,pcm.Length);
            }
        }
        static void StretchSpeech(short[] src,int input,short[] dst,int hz)
        {
            // 20 毫秒重叠。起音与收尾固定，搜索范围限制在预计位置的前后 7 毫秒内。
            int hop=hz/50,block=2*hop,last=dst.Length-block,search=hz*7/1000;
            int stride=Math.Max(1,hz/8000),sub=Math.Max(1,hz/4000);
            Array.Copy(src,dst,block);
            int steps=(last+hop-1)/hop;
            for(int k=1;k<=steps;k++)
            {
                int pos=k*last/steps,center=k*(input-block)/steps,best=center;
                if(k<steps)
                {
                    double score=Double.NegativeInfinity;
                    for(int pass=0;pass<2;pass++)
                    {
                        int radius=pass==0?search:stride,step=pass==0?stride:1;
                        int lo=Math.Max(0,best-radius),hi=Math.Min(input-block,best+radius);
                        for(int at=lo;at<=hi;at+=step)
                        {
                            double cross=0,energy=1;
                            for(int j=0;j<hop;j+=sub)
                            {
                                double a=dst[pos+j],b=src[at+j];
                                cross+=a*b;energy+=a*a+b*b;
                            }
                            double value=2*cross/energy-.025*Math.Abs(at-center)/search;
                            if(value>score){score=value;best=at;}
                        }
                    }
                }
                for(int j=0;j<hop;j++)
                    dst[pos+j]=(short)(((hop-j)*dst[pos+j]+j*src[best+j])/hop);
                Array.Copy(src,best+hop,dst,pos+hop,hop);
            }
        }

        // 口令之间的留白由动作时间轴控制。仅去掉录音前后近乎静音的部分，保留轻声起音与收尾。
        internal static byte[] TrimCue(byte[] data)
        {
            int off,size;
            var f=Inspect(data,18,out off,out size);
            int first=0,last=size;
            while(first<size && Math.Abs((int)BitConverter.ToInt16(data,off+first))<64)first+=2;
            while(last>first && Math.Abs((int)BitConverter.ToInt16(data,off+last-2))<64)last-=2;
            if(first==last)return data;
            first=Math.Max(0,first-(int)f.perSecond/20)/f.align*f.align;
            last=Math.Min(size,last+(int)f.perSecond/10+f.align-1)/f.align*f.align;
            if(first==0 && last==size)return data;
            using(var stream=new MemoryStream())
            using(var w=new BinaryWriter(stream)){
                w.Write(0x46464952);w.Write(36+last-first);w.Write(0x45564157);w.Write(0x20746d66);w.Write(16);
                w.Write(f.pcm);w.Write(f.channels);w.Write(f.rate);w.Write(f.perSecond);w.Write(f.align);w.Write(f.bits);
                w.Write(0x61746164);w.Write(last-first);w.Write(data,off+first,last-first);
                return stream.ToArray();
            }
        }
        internal static int DurationMs(byte[] wav)
        {
            int start,n;
            var f=Inspect(wav,90,out start,out n);
            return (int)Math.Round(1000.0*n/f.perSecond);
        }
        // OpenRouter 的 MAI-Voice 2.1 Flash 返回裸 PCM，24 kHz、16 位、单声道。
        internal static byte[] MaiWave(byte[] samples)
        {
            if(samples==null||samples.Length<4800||samples.Length>48000*90||samples.Length%2!=0||
                !HasSamples(samples,0,samples.Length))throw new InvalidDataException();
            return WriteWav(samples,samples.Length,24000);
        }
        internal static byte[] Wav(byte[] pcm, int count)
        {
            if(count<6400||count>Size||count%2!=0||pcm==null||count>pcm.Length||!HasSamples(pcm,0,count))throw new InvalidDataException();
            return WriteWav(pcm,count,16000);
        }
        static byte[] WriteWav(byte[] pcm,int count,int sampleRate)
        {
            byte[] data=new byte[count+44];
            using(var w=new BinaryWriter(new MemoryStream(data)))
            {
                w.Write(0x46464952);w.Write(count+36);w.Write(0x45564157);w.Write(0x20746d66);
                w.Write(16);w.Write((ushort)1);w.Write((ushort)1);w.Write(sampleRate);w.Write(sampleRate*2);
                w.Write((ushort)2);w.Write((ushort)16);w.Write(0x61746164);w.Write(count);
                w.Write(pcm,0,count);
            }
            return data;
        }
        static void Require(uint code)
        {
            if(code!=0)throw new InvalidOperationException();
        }
        void Open(bool capture, Format f, int n)
        {
            if(handle!=IntPtr.Zero||closed||!ReleaseHeld())throw new InvalidOperationException();
            input=capture;
            IntPtr h;
            Require(input ? waveInOpen(out h,UInt32.MaxValue,ref f,IntPtr.Zero,IntPtr.Zero,0)
                          : waveOutOpen(out h,UInt32.MaxValue,ref f,IntPtr.Zero,IntPtr.Zero,0));
            handle=h;
            allocation=n;
            block=Marshal.AllocHGlobal(n);
            hdr=Marshal.AllocHGlobal((int)HeaderBytes);
            Marshal.StructureToPtr(new Header {buffer=block,capacity=(uint)n},hdr,false);
        }
        public void Record()
        {
            try
            {
                Open(true,Pcm(1,16000),Size);
                Require(waveInPrepareHeader(handle,hdr,HeaderBytes));prepared=true;
                Require(waveInAddBuffer(handle,hdr,HeaderBytes));Require(waveInStart(handle));
            }
            catch{Dispose();throw;}
        }
        public byte[] Finish()
        {
            if(!input||closed||handle==IntPtr.Zero)throw new InvalidOperationException();
            try
            {
                Require(waveInStop(handle));Require(waveInReset(handle));
                var header=(Header)Marshal.PtrToStructure(hdr,typeof(Header));
                if(header.recorded>Size||header.recorded<6400)throw new InvalidDataException();
                byte[] raw=new byte[header.recorded];
                try{Marshal.Copy(block,raw,0,raw.Length);return Wav(raw,raw.Length);}
                finally{Array.Clear(raw,0,raw.Length);}
            }
            finally{Dispose();}
        }
        public void Play(byte[] wav, Action done)
        {
            PlayObserved(wav,null,null,done);
        }
        // 记录首次非零播放位置，并从驱动报告的进度倒推起播时刻。无可用位置就留空。
        internal void PlayObserved(byte[] wav,Action submitted,Action<DateTime> started,Action done)
        {
            PlayTracked(wav,submitted,started,delegate(bool ok){if(done!=null)done();});
        }
        internal void PlayTracked(byte[] wav,Action submitted,Action<DateTime> started,Action<bool> done)
        {
            int start,n;
            Format f=Inspect(wav,90,out start,out n);
            try
            {
                Open(false,f,n);Marshal.Copy(wav,start,block,n);
                Require(waveOutPrepareHeader(handle,hdr,HeaderBytes));prepared=true;
                Require(waveOutWrite(handle,hdr,HeaderBytes));
                var elapsed=System.Diagnostics.Stopwatch.StartNew();
                if(submitted!=null)submitted();
                watch=new DispatcherTimer {Interval=TimeSpan.FromMilliseconds(started==null?90:15)};
                watch.Tick+=delegate{
                    if(closed)return;
                    if(started!=null){
                        var t=new PlaybackTime{type=2}; // TIME_SAMPLES。部分设备回退到毫秒或字节。
                        if(waveOutGetPosition(handle,ref t,12)==0&&t.value>0&&(t.type==1||t.type==2||t.type==4)){
                            double ms=t.type==1?t.value:1000d*t.value/(t.type==2?f.rate:f.perSecond);
                            started(DateTime.UtcNow.AddMilliseconds(-Math.Min(elapsed.Elapsed.TotalMilliseconds,ms)));
                            started=null;
                        }
                    }
                    var header=(Header)Marshal.PtrToStructure(hdr,typeof(Header));
                    if((header.flags&1)!=0 || elapsed.Elapsed.TotalSeconds>n/(double)f.perSecond+3)
                    {
                        bool completed=(header.flags&1)!=0;
                        Dispose();if(done!=null)done(completed);
                    }
                };
                watch.Start();
            }
            catch{Dispose();throw;}
        }
        bool Release()
        {
            if(handle!=IntPtr.Zero)
            {
                if(prepared)
                {
                    if(input)waveInReset(handle);else waveOutReset(handle);
                    uint code=input?waveInUnprepareHeader(handle,hdr,HeaderBytes):waveOutUnprepareHeader(handle,hdr,HeaderBytes);
                    if(code!=0)return false; // 尚在驱动队列中时不能释放底层地址。
                    prepared=false;
                }
                if((input?waveInClose(handle):waveOutClose(handle))!=0)return false;
                handle=IntPtr.Zero;
            }
            if(hdr!=IntPtr.Zero){Marshal.FreeHGlobal(hdr);hdr=IntPtr.Zero;}
            if(block!=IntPtr.Zero)
            {
                for(int i=0;i<allocation;i+=silence.Length)Marshal.Copy(silence,0,IntPtr.Add(block,i),Math.Min(silence.Length,allocation-i));
                Marshal.FreeHGlobal(block);block=IntPtr.Zero;
            }
            return true;
        }
        // 驱动仍持有缓冲区时禁止提前释放。最多八次递延重试，之后仅在重新打开设备时检查。
        static readonly System.Collections.Generic.List<Func<bool>> held=new System.Collections.Generic.List<Func<bool>>();
        internal static bool ReleaseHeld()
        {
            lock(held){
                for(int i=held.Count-1;i>=0;i--)if(held[i]())held.RemoveAt(i);
                return held.Count==0;
            }
        }
        internal static void RetryRelease(Func<bool> release)
        {
            int attempts=0;
            var timer=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(150)};
            timer.Tick+=delegate{
                if(release()){timer.Stop();return;}
                if(++attempts<8)return;
                timer.Stop();
                lock(held)held.Add(release);
                System.Diagnostics.Trace.TraceWarning("Audio driver still busy, deferring cleanup until next device open.");
            };
            timer.Start();
        }
        public void Dispose()
        {
            if(closed)return;
            closed=true;
            if(watch!=null){watch.Stop();watch=null;}
            if(!Release())RetryRelease(Release);
        }
    }
}
