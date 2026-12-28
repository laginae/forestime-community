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

        internal static void Atomic(string path, byte[] bytes)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path)));
            string temp = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            try
            {
                using (var file = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    file.Write(bytes, 0, bytes.Length);
                    file.Flush(true);
                }

                if (File.Exists(path))
                    Replace(temp, path, null);
                else
                    File.Move(temp, path);
            }
            finally
            {
                if (File.Exists(temp))
                    File.Delete(temp);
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

        internal static void SaveSecret(string file, string value)
        {
            byte[] plain = Utf8.GetBytes(value);
            try
            {
                Atomic(file, ProtectedData.Protect(plain, null, DataProtectionScope.CurrentUser));
            }
            finally
            {
                Array.Clear(plain, 0, plain.Length);
            }
        }

        internal static string ReadSecret(string file)
        {
            if (!File.Exists(file) || new FileInfo(file).Length > 32768)
                throw new IOException("请重新保存应用密码。");
            byte[] plain = ProtectedData.Unprotect(File.ReadAllBytes(file), null, DataProtectionScope.CurrentUser);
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
