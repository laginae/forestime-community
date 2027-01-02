// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.Serialization;
using System.Security.Cryptography;
using System.Text;

namespace Forestime
{
    // Portable format 1. Only the version, salt, nonce and length are visible.
    // The complete header is authenticated. The type is inferred only after authentication.
    internal static class PortableArchive
    {
        const int HeaderSize=36, TagSize=16;
        internal const int MaxBytes=96*1024*1024;
        static readonly byte[] Magic=Encoding.ASCII.GetBytes("FTSafe01");
        internal static void Wipe(byte[] bytes){if(bytes!=null)Array.Clear(bytes,0,bytes.Length);}

        // Use the OS cryptographic provider. No handwritten cipher or tag comparison.
        [StructLayout(LayoutKind.Sequential)]
        struct ModeInfo
        {
            internal int Size, Version;
            internal IntPtr Nonce;
            internal int NonceLength;
            internal IntPtr Additional;
            internal int AdditionalLength;
            internal IntPtr Tag;
            internal int TagLength;
            internal IntPtr Mac;
            internal int MacLength, Processed;
            internal long Data;
            internal int Flags;
        }
        const string Cng="bcrypt.dll";
        [DllImport(Cng,CharSet=CharSet.Unicode,ExactSpelling=true)]
        static extern int BCryptOpenAlgorithmProvider(out IntPtr alg,string name,string provider,int flags);
        [DllImport(Cng)] static extern int BCryptCloseAlgorithmProvider(IntPtr alg,int flags);
        [DllImport(Cng,CharSet=CharSet.Unicode,ExactSpelling=true)]
        static extern int BCryptSetProperty(IntPtr alg,string name,byte[] value,int length,int flags);
        [DllImport(Cng)] static extern int BCryptDeriveKeyPBKDF2(IntPtr hmac,byte[] pw,int n,byte[] salt,int bytes,ulong rounds,[Out]byte[] key,int size,int flags);
        [DllImport(Cng)] static extern int BCryptGenerateSymmetricKey(IntPtr alg,out IntPtr h,IntPtr obj,int length,byte[] key,int n,int flags);
        [DllImport(Cng)] static extern int BCryptDestroyKey(IntPtr key);
        [DllImport(Cng)] static extern int BCryptEncrypt(IntPtr key,byte[] src,int n,ref ModeInfo info,IntPtr iv,int ivSize,[Out]byte[] dst,int capacity,out int used,int flags);
        [DllImport(Cng)] static extern int BCryptDecrypt(IntPtr key,byte[] src,int n,ref ModeInfo info,IntPtr iv,int ivSize,[Out]byte[] dst,int capacity,out int used,int flags);

        static void Check(int status){if(status!=0)throw new CryptographicException();}
        static byte[] Crypt(bool encrypt,byte[] password,byte[] header,byte[] tag,byte[] source)
        {
            if(password==null||password.Length<12||password.Length>1024||source.Length<1||source.Length>MaxBytes)
                throw new InvalidDataException();
            var key=new byte[32];var output=new byte[source.Length];
            var alg=IntPtr.Zero;var prf=IntPtr.Zero;var handle=IntPtr.Zero;
            GCHandle h=default(GCHandle),t=default(GCHandle);
            try{
                var salt=new byte[16];Buffer.BlockCopy(header,8,salt,0,16);
                Check(BCryptOpenAlgorithmProvider(out prf,"SHA256",null,8)); // BCRYPT_ALG_HANDLE_HMAC_FLAG
                Check(BCryptDeriveKeyPBKDF2(prf,password,password.Length,salt,16,600000,key,key.Length,0));
                Check(BCryptOpenAlgorithmProvider(out alg,"AES",null,0));
                byte[] mode=Encoding.Unicode.GetBytes("ChainingModeGCM\0");
                Check(BCryptSetProperty(alg,"ChainingMode",mode,mode.Length,0));
                Check(BCryptGenerateSymmetricKey(alg,out handle,IntPtr.Zero,0,key,key.Length,0));
                h=GCHandle.Alloc(header,GCHandleType.Pinned);t=GCHandle.Alloc(tag,GCHandleType.Pinned);
                var auth=new ModeInfo{Size=Marshal.SizeOf(typeof(ModeInfo)),Version=1,
                    Nonce=IntPtr.Add(h.AddrOfPinnedObject(),24),NonceLength=12,
                    Additional=h.AddrOfPinnedObject(),AdditionalLength=HeaderSize,Tag=t.AddrOfPinnedObject(),TagLength=TagSize};
                int written;
                if(encrypt)Check(BCryptEncrypt(handle,source,source.Length,ref auth,IntPtr.Zero,0,output,output.Length,out written,0));
                else Check(BCryptDecrypt(handle,source,source.Length,ref auth,IntPtr.Zero,0,output,output.Length,out written,0));
                if(written!=source.Length)throw new CryptographicException();
                return output;
            }catch{Wipe(output);throw;}
            finally{
                if(h.IsAllocated)h.Free();if(t.IsAllocated)t.Free();
                if(handle!=IntPtr.Zero)BCryptDestroyKey(handle);
                if(alg!=IntPtr.Zero)BCryptCloseAlgorithmProvider(alg,0);
                if(prf!=IntPtr.Zero)BCryptCloseAlgorithmProvider(prf,0);
                Wipe(key);
            }
        }

        static string CheckedPath(string name)
        {
            if(String.IsNullOrWhiteSpace(name)||!name.EndsWith(".ftsafe",StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
            string path=Path.GetFullPath(name);
            if(path.StartsWith(@"\\",StringComparison.Ordinal))throw new IOException();
            DataTransfer.RegularPath(path);return path;
        }
        internal static byte[] Open(string path,byte[] pw){return Read(CheckedPath(path),pw);}
        static byte[] Read(string path,byte[] pw)
        {
            using(var fs=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read))
            using(var reader=new BinaryReader(fs)){
                long length=fs.Length-HeaderSize-TagSize;
                if(length<1||length>MaxBytes)throw new InvalidDataException();
                byte[] header=reader.ReadBytes(HeaderSize);
                if(!header.Take(8).SequenceEqual(Magic))throw new InvalidDataException();
                byte[] tag=reader.ReadBytes(TagSize),cipher=reader.ReadBytes((int)length);
                if(cipher.Length!=length)throw new InvalidDataException();
                return Crypt(false,pw,header,tag,cipher);
            }
        }
        internal static void Save(string name,byte[] pw,byte[] plain)
        {
            string path=CheckedPath(name);
            var header=new byte[HeaderSize];var tag=new byte[TagSize];
            using(var rng=RandomNumberGenerator.Create())rng.GetBytes(header);
            Magic.CopyTo(header,0);
            byte[] cipher=Crypt(true,pw,header,tag,plain);
            var temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";bool owned=false;
            try{
                using(var file=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                    owned=true;
                    file.Write(header,0,header.Length);file.Write(tag,0,tag.Length);
                    file.Write(cipher,0,cipher.Length);file.Flush(true);
                }
                var reopened=Read(temp,pw);
                try{if(!plain.SequenceEqual(reopened))throw new InvalidDataException();}
                finally{Wipe(reopened);}
                DataTransfer.RegularPath(temp);CheckedPath(path);
                if(File.Exists(path))LocalFiles.Replace(temp,path,null);else File.Move(temp,path);
                owned=false;
            }finally{if(owned&&File.Exists(temp))File.Delete(temp);}
        }
    }

    // No account ID, credentials, recording consent, tombstones or device options in a portable exercise copy.
    [DataContract]
    internal sealed class PortableExercise
    {
        [DataMember] public int Format=1;
        [DataMember] public long CreatedUtc;
        [DataMember] public ExerciseJournal.Archive Journal;
        [DataMember] public ActivityAgenda Agenda;

        internal static byte[] Write(ExerciseJournal.Archive rows,ActivityAgenda plans)
        {
            var copy=new PortableExercise{CreatedUtc=DateTime.UtcNow.Ticks,Journal=rows,Agenda=plans};
            copy.Journal=rows.Copy();
            copy.Journal.Entries=rows.Entries.Select(x=>x.Copy()).ToList();
            copy.ResetPreferences();
            var bytes=LocalFiles.Utf8.GetBytes(LocalFiles.Json(copy));
            try{Read(bytes);return bytes;}catch{PortableArchive.Wipe(bytes);throw;}
        }

        void ResetPreferences()
        {
            Journal.Consent="unset";Journal.ConsentVersion=0;Journal.HideTitles=true;
            Journal.MarkHours=Journal.GroveKeepsakes=false;Journal.CutoffUtc=Journal.MobileClearUtc=0;
            Journal.Removed.Clear();foreach(var entry in Journal.Entries)entry.InProgress=false;
        }
        internal static PortableExercise Read(byte[] plain)
        {
            if(plain.Length>16*1024*1024-8192)throw new InvalidDataException();
            var copy=LocalFiles.Parse<PortableExercise>(LocalFiles.Utf8.GetString(plain));
            if(copy==null||copy.Format!=1||copy.CreatedUtc<=0||copy.CreatedUtc>DateTime.MaxValue.Ticks||
                !ExerciseJournal.SafeArchive(copy.Journal)||copy.Journal.Generation==Int32.MaxValue||
                copy.Agenda==null||!copy.Agenda.Valid()||copy.Agenda.Items.Any(a=>a.Revision==Int32.MaxValue))
                throw new InvalidDataException();
            copy.ResetPreferences();
            return copy;
        }
    }
}
