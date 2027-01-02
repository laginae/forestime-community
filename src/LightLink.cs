// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Threading;
using System.Windows.Controls;

namespace Forestime
{
    // 社区版实验只传界面语言和恢复信号，不向柔光进程传工作记录或自动调光请求。
    internal static class LightLink
    {
        internal const string Show=@"Local\Forestime.Community.Light.Desktop.Show";
        internal const string Restore=@"Local\Forestime.Community.Light.Desktop.Restore";
        internal static bool Signal(string name)
        {
            try{using(var instance=EventWaitHandle.OpenExisting(name))return instance.Set();}
            catch(WaitHandleCannotBeOpenedException){return false;}
            catch(UnauthorizedAccessException){return false;}
        }

        internal static void Language(bool en)
        {
            // 只通知已有窗口；从不在语言切换时启动工具或发送调色请求。
            try{
                using(var other=EventWaitHandle.OpenExisting(@"Local\Forestime.Community.Light.Desktop."+(en?"Chinese":"English")))
                    other.Reset();
                Signal(@"Local\Forestime.Community.Light.Desktop."+(en?"English":"Chinese"));
            }catch(WaitHandleCannotBeOpenedException){}catch(UnauthorizedAccessException){}
        }

        internal static void SyncTone(bool night)
        {
            try{
                using(var other=EventWaitHandle.OpenExisting(@"Local\Forestime.Community.Light.Desktop."+(night?"DayPanel":"DarkPanel")))other.Reset();
                Signal(@"Local\Forestime.Community.Light.Desktop."+(night?"DarkPanel":"DayPanel"));
            }catch(WaitHandleCannotBeOpenedException){}catch(UnauthorizedAccessException){}
        }

        static void RealDirectory(string path)
        {
            var dir=Directory.CreateDirectory(path);
            if((dir.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("Unsupported storage path");
        }
        static bool IsOwnTemp(string path)
        {
            Guid ignored;
            return Path.GetExtension(path)==".tmp"&&Guid.TryParseExact(Path.GetFileNameWithoutExtension(path),"N",out ignored)
                &&(File.GetAttributes(path)&(FileAttributes.ReparsePoint|FileAttributes.Directory))==0;
        }

        // Delete only an older verified extraction. Unexpected contents or open handles always win.
        static void Prune(string root,string current)
        {
            try{
                foreach(string dir in Directory.EnumerateDirectories(root,"app-*").Take(40)){
                    var name=Path.GetFileName(dir);
                    if(dir==current||!System.Text.RegularExpressions.Regex.IsMatch(name,@"\Aapp-[0-9A-F]{24}(-[0-9a-f]{32})?\z")||
                        (File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0||Directory.GetLastWriteTimeUtc(dir)>DateTime.UtcNow.AddDays(-14))continue;
                    try{
                        var file=Path.Combine(dir,"ForestimeLight.exe");
                        var entries=Directory.GetFileSystemEntries(dir);
                        if(entries.Length!=1||entries[0]!=file||!File.Exists(file)||(File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0||
                            new FileInfo(file).Length>2097152||File.GetLastWriteTimeUtc(file)>DateTime.UtcNow.AddDays(-14))continue;
                        using(var sha=SHA256.Create())
                        using(var f=File.Open(file,FileMode.Open,FileAccess.Read,FileShare.None))
                            if(name.Substring(4,24)!=BitConverter.ToString(sha.ComputeHash(f),0,12).Replace("-",""))continue;
                        File.Delete(file);Directory.Delete(dir,false);
                    }catch(IOException){}catch(UnauthorizedAccessException){}
                }
            }catch(IOException){}catch(UnauthorizedAccessException){}
        }

        internal static void Load(string localRoot,Action<string> open)
        {
            if(String.IsNullOrWhiteSpace(localRoot)||!Path.IsPathRooted(localRoot))throw new IOException();
            byte[] bytes;
            using(var embedded=typeof(LightLink).Assembly.GetManifestResourceStream("Forestime.Light.exe"))
            using(var mem=new MemoryStream()){
                if(embedded==null||embedded.Length<4096||embedded.Length>2097152)throw new InvalidDataException();
                embedded.CopyTo(mem);bytes=mem.ToArray();
            }
            using(var sha=SHA256.Create()){
                byte[] expected=sha.ComputeHash(bytes);
                var root=Path.Combine(localRoot,"ForestimeCommunityLight");
                DataTransfer.RegularPath(root);
                RealDirectory(root);
                var dir=Path.Combine(root,"app-"+BitConverter.ToString(expected,0,12).Replace("-",""));
                RealDirectory(dir);
                var path=Path.Combine(dir,"ForestimeLight.exe");
                foreach(var item in Directory.GetFileSystemEntries(dir)){
                    if(item==path)continue;
                    if(!IsOwnTemp(item))throw new InvalidDataException();
                    if(File.GetLastWriteTimeUtc(item)<DateTime.UtcNow.AddDays(-1)){
                        try{File.Delete(item);}catch(IOException){}catch(UnauthorizedAccessException){}
                    }
                }
                if(Directory.GetFileSystemEntries(dir).Any(x=>x!=path)){
                    // Fresh temporary files might belong to another session. Extract into a clean directory.
                    dir+="-"+Guid.NewGuid().ToString("N");
                    RealDirectory(dir);
                    path=Path.Combine(dir,"ForestimeLight.exe");
                }
                if(!File.Exists(path)){
                    var temp=Path.Combine(dir,Guid.NewGuid().ToString("N")+".tmp");
                    try{
                        using(var stream=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                            stream.Write(bytes,0,bytes.Length);stream.Flush(true);
                        }
                        try{File.Move(temp,path);}catch(IOException){if(!File.Exists(path))throw;}
                    }finally{if(File.Exists(temp)&&IsOwnTemp(temp))File.Delete(temp);}
                }
                if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0||
                   Directory.EnumerateFileSystemEntries(dir).Any(file=>
                     !String.Equals(file,path,StringComparison.OrdinalIgnoreCase)))throw new InvalidDataException();
                using(var verify=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read)){
                    if(verify.Length!=bytes.Length || !sha.ComputeHash(verify).SequenceEqual(expected))throw new InvalidDataException();
                    open(path);
                }
                Prune(root,dir);
            }
        }
    }

    public sealed partial class DesktopController
    {
        internal Action<string> ShowLightFixture { get; set; }
        void OpenLight()
        {
            try{
                string language=LanguageEnglish?"--en":"--zh";
                if(ShowLightFixture!=null){ShowLightFixture(language);return;}
                // 离屏界面测试绝不创建真实的调光窗口或注册全局热键。
                if(PresentTool!=null||!desktopShown)return;
                if(!lightNotice){
                    if(ToolPane.Ask(window,L("森时柔光 · 实验","Forestime Light · Experimental"),
                        L("仅在眼前的电脑上调节。远程连接请使用本机窗口遮罩。请勿叠加其他调光工具。打开后先预览，不会自动调光。","Use only on the computer in front of you. Use a local window shade for remote work. Close other dimmers first. Opening only previews."),
                        new[]{L("返回","Back"),L("打开预览","Open preview")})!=1)return;
                    lightNotice=true;
                }
                if(LightLink.Signal(LightLink.Show)){LightLink.Language(LanguageEnglish);LightLink.SyncTone(UiTheme.IsDark);return;}
                LightLink.Load(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),delegate(string path){
                    var start=new ProcessStartInfo(path,language){UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(path)};
                    start.EnvironmentVariables["FORESTIME_COMMUNITY_LIGHT_STYLE"]=UiTheme.IsDark?"night":"day";
                    using(var child=Process.Start(start)){if(child==null)throw new IOException();}
                });
            }catch(Exception){
                Feedback(L("无法打开柔光。请检查本机目录权限，或使用独立工具。","Could not open Light. Check local permissions or use the standalone tool."),true);
            }
        }
        void StopLight()
        {
            if(ShowLightFixture!=null){ShowLightFixture("--restore");return;}
            if(PresentTool!=null||!desktopShown)return;
            bool sent=LightLink.Signal(LightLink.Restore);
            Feedback(sent?L("已请求柔光恢复所有屏幕。","Asked Light to restore all displays."):
                L("当前会话未找到森时柔光 · 实验。","Forestime Light is not running in this session."),false);
        }
    }
}
