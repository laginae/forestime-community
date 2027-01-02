// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;

namespace Forestime
{
    // 桌面社区版只在专用目录运行。启动检查在创建锁、写日志、加载用户偏好之前进行。
    internal static class CommunityProfile
    {
        internal const string Standard = "ForestimeCommunity";
        internal const string Portable = "community-data";
        internal const string Marker = ".forestime-community-desktop";
        const string WebMarker = ".forestime-community-web";
        const string Stamp = "ForestimeCommunity/v1";
        static readonly string[] ProfileFiles = {
            "state.json", "three-lines.json", "home-state.json", "mimo-key.dpapi", "nutstore-password.dpapi",
            "rest-speech.protected", "rest-mimo-pack.protected", "yearbook-local.dat", "sage-paths.dpapi",
            "sage-voices.protected", "deepseek-key.dpapi", "router-text.dpapi",
            "community-labs.dpapi", "coach-library.protected", "look-away.protected",
            "active.protected", "walk-render.protected", "instance.lock", "community-device.dpapi", Marker
        };

        static bool Same(string a, string b) { return String.Equals(a, b, StringComparison.OrdinalIgnoreCase); }

        static string Normalize(string requested)
        {
            if (String.IsNullOrWhiteSpace(requested) || requested.IndexOf('"') >= 0)
                throw new ArgumentException("请指定社区版的独立目录。");
            string dir = Path.GetFullPath(requested);
            if (dir.StartsWith(@"\\", StringComparison.Ordinal) || dir.Length < 3 || dir.Substring(2).Contains(":"))
                throw new ArgumentException("社区版运行数据需存于本机。");
            // Windows 可将末尾空白或句点解释为另一个目录，不能让别名绕过目录边界。
            foreach (var part in dir.Split(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar))
                if (part.Length != part.TrimEnd(' ', '.').Length) throw new ArgumentException("无效的目录名称。");
            var root = Path.GetPathRoot(dir);
            return dir.Length > root.Length ? dir.TrimEnd(Path.DirectorySeparatorChar) : dir;
        }

        static void CheckPath(string dir, string personal)
        {
            if (Same(dir, personal) || dir.StartsWith(personal + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                throw new IOException("此路径已由其他版本使用。");
            for (var at = new DirectoryInfo(dir); at != null; at = at.Parent)
            {
                if (Same(at.Name, "community-web-data"))
                    throw new IOException("此路径已由其他版本使用。");
                if (!at.Exists) continue;
                if ((at.Attributes & FileAttributes.ReparsePoint) != 0)
                    throw new IOException("请使用非重定向的本地目录。");
                if (File.Exists(Path.Combine(at.FullName, WebMarker)))
                    throw new IOException("此目录已由浏览器版使用。");
                if (!Same(at.FullName, dir) && ProfileFiles.Any(f => File.Exists(Path.Combine(at.FullName, f))))
                    throw new IOException("不能在已有用户资料下建立第二份数据目录。");
            }
        }

        internal static string Resolve(string[] args, string localRoot)
        {
            string standard = Path.Combine(Normalize(localRoot), Standard);
            string personal = Path.Combine(Normalize(localRoot), "Forestime");
            string requested = null;
            for (int i=0; i<args.Length; ++i)
            {
                if (!Same(args[i], "--data-dir")) continue;
                if (requested != null || i+1 >= args.Length || args[i+1].StartsWith("--", StringComparison.Ordinal))
                    throw new ArgumentException("数据目录参数不正确。");
                requested = Normalize(args[++i]);
            }
            string dir = requested ?? standard;
            CheckPath(dir, personal);
            if (!Same(dir, standard) && !Same(Path.GetFileName(dir), Portable))
            {
                // 非标准目录是父目录，不能将旧的未知个人数据自动当成社区数据。
                if (ProfileFiles.Any(f => File.Exists(Path.Combine(dir, f))))
                    throw new IOException("原有资料可通过迁移包导入。");
                dir = Path.Combine(dir, Portable);
                CheckPath(dir, personal);
            }
            return dir;
        }

        internal static void Claim(string directory)
        {
            Directory.CreateDirectory(directory);
            if ((File.GetAttributes(directory) & FileAttributes.ReparsePoint) != 0 ||
                File.Exists(Path.Combine(directory, WebMarker)))
                throw new IOException("不能共用已有的数据目录。");
            // 防止锁、凭据、自动日志、嵌入式浏览器或其子目录被意外链接至另一版本。
            foreach (var entry in Directory.EnumerateFileSystemEntries(directory))
                if ((File.GetAttributes(entry) & FileAttributes.ReparsePoint) != 0)
                    throw new IOException("数据目录含有链接，请使用独立目录。");
            string marker = Path.Combine(directory, Marker);
            if (File.Exists(marker))
            {
                if (new FileInfo(marker).Length > 80 || File.ReadAllText(marker).Trim() != Stamp)
                    throw new IOException("不兼容的数据目录。");
                return;
            }
            // A folder containing unclaimed data must be imported through an explicit preview.
            if (Directory.EnumerateFileSystemEntries(directory).Any())
                throw new IOException("此目录已有未标记资料，请改用空目录并手动导入。");
            LocalFiles.Atomic(marker, LocalFiles.Utf8.GetBytes(Stamp));
        }
    }
}
