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
            if(handle!=IntPtr.Zero||closed)throw new InvalidOperationException();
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
            int start,n;
            Format f=Inspect(wav,90,out start,out n);
            try
            {
                Open(false,f,n);Marshal.Copy(wav,start,block,n);
                Require(waveOutPrepareHeader(handle,hdr,HeaderBytes));prepared=true;
                Require(waveOutWrite(handle,hdr,HeaderBytes));
                var elapsed=System.Diagnostics.Stopwatch.StartNew();
                watch=new DispatcherTimer {Interval=TimeSpan.FromMilliseconds(90)};
                watch.Tick+=delegate{
                    if(closed)return;
                    var header=(Header)Marshal.PtrToStructure(hdr,typeof(Header));
                    if((header.flags&1)!=0 || elapsed.Elapsed.TotalSeconds>n/(double)f.perSecond+3)
                    {
                        Dispose();if(done!=null)done();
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
        public void Dispose()
        {
            if(closed)return;
            closed=true;
            if(watch!=null){watch.Stop();watch=null;}
            if(!Release())
            {
                var timer=new DispatcherTimer{Interval=TimeSpan.FromMilliseconds(150)};
                timer.Tick+=delegate{if(Release())timer.Stop();};
                timer.Start();
            }
        }
    }
}
