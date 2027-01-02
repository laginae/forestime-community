// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Controls;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace Forestime
{
    internal interface IWalkSurface : IDisposable
    {
        Task Start(string profile);
        bool CoachOnly { get; set; }
        void OpenWorld();
        void Post(string json);
        Task<byte[]> Snapshot();
        void Silence(bool muted);
    }

    // 计时窗口完全不引用浏览器类型。只有进入林地时才加载嵌入的 SDK。
    internal static class WalkRuntime
    {
        static bool wired;
        static string loaderFolder;
        static Assembly core, wpf;
        internal const string Origin = "https://community.forestime.invalid/";
        internal const string Page = Origin + "index.html";
        internal const string CoachPage = Origin + "coach.html";

        internal static byte[] Resource(string name)
        {
            using (var stream = typeof(WalkRuntime).Assembly.GetManifestResourceStream("Forestime.Walk." + name))
            using (var data = new MemoryStream())
            {
                if (stream == null) throw new InvalidDataException("缺失林地资源 " + name);
                stream.CopyTo(data);
                return data.ToArray();
            }
        }

        static Assembly Resolve(object sender, ResolveEventArgs e)
        {
            string name = new AssemblyName(e.Name).Name;
            if (name == "Microsoft.Web.WebView2.Core") return core ?? (core = Assembly.Load(Resource(name + ".dll")));
            if (name == "Microsoft.Web.WebView2.Wpf") return wpf ?? (wpf = Assembly.Load(Resource(name + ".dll")));
            return null;
        }

        internal static IWalkSurface Create(Grid root, string directory, Action<string> incoming, Action<string> failed)
        {
            if (!wired) { AppDomain.CurrentDomain.AssemblyResolve += Resolve; wired = true; }
            if (loaderFolder == null)
            {
                string arch = IntPtr.Size == 4 ? "x86" :
                    String.Equals(Environment.GetEnvironmentVariable("PROCESSOR_ARCHITECTURE"), "ARM64", StringComparison.OrdinalIgnoreCase) ? "arm64" : "x64";
                var binary = Resource(arch + "-WebView2Loader.dll");
                string folder;
                using (var sha = SHA256.Create())
                    folder = Path.Combine(directory, "walk-engine", arch + "-" + BitConverter.ToString(sha.ComputeHash(binary), 0, 8).Replace("-", ""));
                string path = Path.Combine(folder, "WebView2Loader.dll");
                if (!File.Exists(path) || !binary.SequenceEqual(File.ReadAllBytes(path))) LocalFiles.Atomic(path, binary);
                SetFolder(folder);
                loaderFolder = folder;
            }
            return CreateView(root, incoming, failed);
        }

        internal static IWalkSurface CreateSound(Grid root, string directory, Action<string> incoming, Action<string> failed)
        {
            var surface=Create(root,directory,incoming,failed);
            SetAudioOnly(surface);
            return surface;
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        static void SetAudioOnly(IWalkSurface s) { ((WalkWebSurface)s).AudioOnly=true; }

        [MethodImpl(MethodImplOptions.NoInlining)]
        static void SetFolder(string folder) { CoreWebView2Environment.SetLoaderDllFolderPath(folder); }
        [MethodImpl(MethodImplOptions.NoInlining)]
        static IWalkSurface CreateView(Grid root, Action<string> incoming, Action<string> failed)
        {
            return new WalkWebSurface(root, incoming, failed);
        }
    }

    internal sealed class WalkWebSurface : IWalkSurface
    {
        readonly Grid root;
        readonly WebView2 view;
        readonly Action<string> incoming, failed;
        CoreWebView2 browser;
        bool disposed;
        public bool CoachOnly { get; set; }
        internal bool AudioOnly {get;set;}
        string Page { get { return AudioOnly?WalkRuntime.Origin+"ambience.html":CoachOnly ? WalkRuntime.CoachPage : WalkRuntime.Page; } }
        const string AssetPrefix = "Forestime.Walk.";
        // 嵌入资源表是构建清单的子集。只接受准确匹配的单层静态文件，不暴露其他程序集资源。
        static readonly System.Collections.Generic.HashSet<string> Assets =
            new System.Collections.Generic.HashSet<string>(typeof(WalkWebSurface).Assembly.GetManifestResourceNames()
                .Where(k=>k.StartsWith(AssetPrefix,StringComparison.Ordinal))
                .Select(k=>k.Substring(AssetPrefix.Length)), StringComparer.Ordinal);
        static string ContentType(string name)
        {
            if(!Assets.Contains(name)||name.IndexOfAny(new[]{'/', '\\', '?', '#', '%'})>=0)return null;
            if(name=="index.html"||name=="coach.html"||name=="ambience.html")return "text/html";
            if(name.EndsWith(".js",StringComparison.Ordinal))return "text/javascript";
            if(name.EndsWith(".css",StringComparison.Ordinal))return "text/css";
            if(name.EndsWith(".ogg",StringComparison.Ordinal))return "audio/ogg";
            return null;
        }
        internal WalkWebSurface(Grid root, Action<string> incoming, Action<string> failed)
        {
            this.root = root; this.incoming = incoming; this.failed = failed;
            view = new WebView2 { DefaultBackgroundColor = System.Drawing.Color.FromArgb(34, 54, 44) };
            root.Children.Add(view);
        }

        public async Task Start(string profile)
        {
            var options = new CoreWebView2EnvironmentOptions();
            options.AdditionalBrowserArguments = "--disable-background-networking --disable-component-update --no-first-run";
            if(AudioOnly){
                // 独立的本地只读页面，在主程序收到用户的播放请求之后才创建。
                options.AdditionalBrowserArguments+=" --autoplay-policy=no-user-gesture-required";
                view.Focusable=false;view.IsHitTestVisible=false;
            }
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(profile, AudioOnly?"ambient-view":"walk-view"), options);
            if (disposed) return;
            var controller = env.CreateCoreWebView2ControllerOptions();
            controller.IsInPrivateModeEnabled = true;
            await view.EnsureCoreWebView2Async(env, controller);
            if (disposed) return;
            browser = view.CoreWebView2;
            var preferences = browser.Settings;
            preferences.AreDefaultContextMenusEnabled = false;
            preferences.AreDevToolsEnabled = false;
            preferences.IsStatusBarEnabled = false;
            preferences.IsZoomControlEnabled = false;
            preferences.AreBrowserAcceleratorKeysEnabled = false;
            preferences.AreDefaultScriptDialogsEnabled = false;
            preferences.AreHostObjectsAllowed = false;
            preferences.IsWebMessageEnabled = true;
            preferences.IsGeneralAutofillEnabled = false;
            preferences.IsPasswordAutosaveEnabled = false;
            browser.NavigationStarting += (s, e) => { if (e.Uri != Page) e.Cancel = true; };
            browser.FrameNavigationStarting += (s, e) => { e.Cancel = true; };
            browser.NewWindowRequested += (s, e) => { e.Handled = true; };
            browser.PermissionRequested += (s, e) => { e.State = CoreWebView2PermissionState.Deny; };
            browser.DownloadStarting += (s, e) => { e.Cancel = true; };
            browser.ProcessFailed += (s, e) => {
                if(disposed)return;
                // WebView2 自行重建 GPU 进程，页面单独负责 WebGL 恢复。禁止在这里双重重开。
                if(e.ProcessFailedKind==CoreWebView2ProcessFailedKind.GpuProcessExited){incoming("graphics|gpu-exit");return;}
                failed("三维窗口意外关闭，请重试。");
            };
            browser.NavigationCompleted += (s, e) => { if (!disposed && !e.IsSuccess) failed("无法打开内置林地，请重试。"); };
            browser.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
            browser.WebResourceRequested += (s, e) =>
            {
                // 仅从当前程序的资源表返回预先打包的文件，任何其他请求都在此终止。
                string url = e.Request.Uri;
                string name = url.StartsWith(WalkRuntime.Origin, StringComparison.Ordinal) ? url.Substring(WalkRuntime.Origin.Length) : "";
                string type = ContentType(name);
                if(AudioOnly && !(name=="ambience.html"||name=="ambience.js"||name=="audio.js"||name=="atlas.js"||name=="seasonlight.js"||type=="audio/ogg"))type=null;
                var data = type != null && e.Request.Method == "GET" ?
                    typeof(WalkWebSurface).Assembly.GetManifestResourceStream(AssetPrefix+name) : null;
                if (data == null) e.Response = env.CreateWebResourceResponse(null, 403, "Forbidden", "Cache-Control: no-store");
                else e.Response = env.CreateWebResourceResponse(data, 200, "OK",
                    "Content-Type: " + type + "; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n" +
                    "Content-Security-Policy: default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
            };
            browser.WebMessageReceived += delegate(object sender, CoreWebView2WebMessageReceivedEventArgs e)
            {
                if (disposed || e.Source != Page || browser.Source != Page) return;
                string message;
                try { message = e.TryGetWebMessageAsString(); } catch (ArgumentException) { return; }
                if (CoachHost.AcceptMessageLength(message)) incoming(message);
            };
            browser.Navigate(Page);
        }
        // 沿用同一个 WebView2 和隔离的页面目录。切换时先撤销旧来源的消息资格。
        public void OpenWorld()
        {
            if(disposed || !CoachOnly || browser==null)return;
            CoachOnly=false;
            browser.Navigate(Page);
        }
        public void Post(string json)
        {
            if (disposed || browser == null) return;
            try { browser.PostWebMessageAsJson(json); }
            catch (InvalidOperationException) { if (!disposed) failed("窗口连接已断开。"); }
            catch (COMException) { if (!disposed) failed("窗口连接已断开。"); }
        }
        public async Task<byte[]> Snapshot()
        {
            if (disposed || browser == null) return null;
            using (var output = new MemoryStream())
            {
                await browser.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, output);
                return output.ToArray();
            }
        }

        public void Silence(bool muted)
        {
            if (disposed || browser == null) return;
            try { browser.IsMuted = muted; } catch (InvalidOperationException) { } catch (COMException) { }
        }
        public void Dispose()
        {
            if (disposed) return;
            disposed = true;
            root.Children.Remove(view);
            view.Dispose();
            browser = null;
        }
    }
}
