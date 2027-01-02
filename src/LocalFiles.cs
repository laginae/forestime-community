// SPDX-License-Identifier: MPL-2.0
using System;
using System.Globalization;
using System.IO;
using System.Runtime.Serialization.Json;
using System.Security.Cryptography;
using System.Text;

namespace Forestime
{
    internal static class LocalFiles
    {
        static readonly byte[] SecretScope=Encoding.UTF8.GetBytes("ForestimeCommunity/credentials/2");
        internal static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);
        internal static string Json<T>(T value)
        {
            using (var stream = new MemoryStream())
            {
                new DataContractJsonSerializer(typeof(T)).WriteObject(stream, value);
                return Utf8.GetString(stream.ToArray());
            }
        }

        internal static T Parse<T>(string text)
        {
            using (var stream = new MemoryStream(Utf8.GetBytes(text)))
                return (T)new DataContractJsonSerializer(typeof(T)).ReadObject(stream);
        }

        internal static string Hash(string text)
        {
            using (var sha = SHA256.Create())
                return BitConverter.ToString(sha.ComputeHash(Utf8.GetBytes(text))).Replace("-", "").ToLowerInvariant();
        }

        // 从同一只读句柄取长度和内容。限制大小后再分配缓冲区。
        internal static byte[] ReadPrivate(string path, int maximum)
        {
            DataTransfer.RegularPath(path);
            using(var stream=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read))
            using(var reader=new BinaryReader(stream))
            {
                long size=stream.Length;
                if(size<1 || size>maximum)throw new InvalidDataException();
                byte[] bytes=reader.ReadBytes((int)size);
                if(bytes.Length!=size)throw new EndOfStreamException();
                return bytes;
            }
        }

        internal static void WritePrivate(string path, byte[] bytes)
        {
            DataTransfer.RegularPath(path);
            AtomicCore(path,bytes,true);
        }

        internal static void Atomic(string path, byte[] bytes)
        {
            AtomicCore(path,bytes,false);
        }

        static void AtomicCore(string path,byte[] bytes,bool checkPath)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path)));
            string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            bool created=false;
            try
            {
                if(checkPath)DataTransfer.RegularPath(temp);
                using (var file = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    created=true;
                    file.Write(bytes, 0, bytes.Length);
                    file.Flush(true);
                }

                if(checkPath){
                    DataTransfer.RegularPath(path);
                    DataTransfer.RegularPath(temp);
                }
                if (File.Exists(path))
                    Replace(temp, path, null);
                else
                    File.Move(temp, path);
            }
            finally
            {
                if (created && File.Exists(temp)){
                    if(checkPath)DataTransfer.RegularPath(temp);
                    File.Delete(temp);
                }
            }
        }

        internal static void Replace(string source, string destination, string backup)
        {
            for (int attempt = 0; ; attempt++)
            {
                try { File.Replace(source, destination, backup); return; }
                catch (IOException ex)
                {
                    int code = ex.HResult & 0xffff;
                    // 只重试短暂共享冲突；两端文件仍在原位时，才可安全地再做原子替换。
                    if (attempt >= 3 || (code != 32 && code != 33 && code != 1175)
                        || !File.Exists(source) || !File.Exists(destination)) throw;
                    System.Threading.Thread.Sleep(20 << attempt);
                }
            }
        }

        internal static void Write<T>(string file, T data)
        {
            Atomic(file, Utf8.GetBytes(Json(data)));
        }

        internal static string Day(DateTime date)
        {
            return date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        }

        internal static bool IsDay(string key)
        {
            DateTime day;
            return DateTime.TryParseExact(key, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out day);
        }

        internal static void ForgetSecret(string file)
        {
            DataTransfer.RegularPath(file);
            File.Delete(file);
        }

        internal static void SaveSecret(string file, string value)
        {
            DataTransfer.RegularPath(file);
            byte[] plain = Utf8.GetBytes(value);
            try
            {
                byte[] protectedValue=ProtectedData.Protect(plain,SecretScope,DataProtectionScope.CurrentUser);
                if(protectedValue.Length>32768)throw new IOException("凭据超过本机可读取的上限，原件未替换。");
                var check=ProtectedData.Unprotect(protectedValue,SecretScope,DataProtectionScope.CurrentUser);
                try{
                    if(!System.Linq.Enumerable.SequenceEqual(plain,check))throw new CryptographicException();
                }finally{Array.Clear(check,0,check.Length);}
                WritePrivate(file,protectedValue);
            }
            finally
            {
                Array.Clear(plain, 0, plain.Length);
            }
        }

        internal static string ReadSecret(string file)
        {
            DataTransfer.RegularPath(file);
            if (!File.Exists(file) || new FileInfo(file).Length > 32768)
                throw new IOException("请重新保存应用密码。");
            byte[] raw;
            using(var input=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.Read))
            using(var reader=new BinaryReader(input)){
                if(input.Length<=0||input.Length>32768)throw new IOException("无法读取凭据。");
                raw=reader.ReadBytes((int)input.Length);
            }
            byte[] plain = ProtectedData.Unprotect(raw, SecretScope, DataProtectionScope.CurrentUser);
            try
            {
                return Utf8.GetString(plain);
            }
            finally
            {
                Array.Clear(plain, 0, plain.Length);
            }
        }
    }
}
