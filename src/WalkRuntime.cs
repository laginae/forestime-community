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
        static readonly string[] Sounds = { "birds.ogg","brook.ogg","hearth.ogg","insects.ogg","piano.ogg","rain.ogg","waves.ogg","wind.ogg" };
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
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(profile, "walk-view"), options);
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
            browser.NavigationStarting += (s, e) => { if (e.Uri != WalkRuntime.Page) e.Cancel = true; };
            browser.FrameNavigationStarting += (s, e) => { e.Cancel = true; };
            browser.NewWindowRequested += (s, e) => { e.Handled = true; };
            browser.PermissionRequested += (s, e) => { e.State = CoreWebView2PermissionState.Deny; };
            browser.DownloadStarting += (s, e) => { e.Cancel = true; };
            browser.ProcessFailed += (s, e) => { if (!disposed && e.ProcessFailedKind != CoreWebView2ProcessFailedKind.GpuProcessExited) failed("三维窗口意外关闭，请重试。"); };
            browser.NavigationCompleted += (s, e) => { if (!disposed && !e.IsSuccess) failed("无法打开内置林地，请重试。"); };
            browser.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
            browser.WebResourceRequested += (s, e) =>
            {
                // 仅从当前程序的资源表返回预先打包的文件，任何其他请求都在此终止。
                string url = e.Request.Uri;
                string name = url.StartsWith(WalkRuntime.Origin, StringComparison.Ordinal) ? url.Substring(WalkRuntime.Origin.Length) : "";
                string type = name == "index.html" ? "text/html" : (name == "walk.css" || name == "sages.css") ? "text/css" :
                    Array.IndexOf(Sounds,name) >= 0 ? "audio/ogg" :
                    name.EndsWith(".js", StringComparison.Ordinal) && name.IndexOfAny(new[] { '/', '\\', '?', '#', '_' }) < 0 ? "text/javascript" : null;
                byte[] bytes = null;
                if (type != null && e.Request.Method == "GET" && name.Length < 65)
                {
                    try { bytes = WalkRuntime.Resource(name); } catch (InvalidDataException) { }
                }
                if (bytes == null) e.Response = env.CreateWebResourceResponse(null, 403, "Forbidden", "Cache-Control: no-store");
                else e.Response = env.CreateWebResourceResponse(new MemoryStream(bytes, false), 200, "OK",
                    "Content-Type: " + type + "; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n" +
                    "Content-Security-Policy: default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
            };
            browser.WebMessageReceived += delegate(object sender, CoreWebView2WebMessageReceivedEventArgs e)
            {
                if (disposed || e.Source != WalkRuntime.Page || browser.Source != WalkRuntime.Page) return;
                string message;
                try { message = e.TryGetWebMessageAsString(); } catch (ArgumentException) { return; }
                if (!String.IsNullOrEmpty(message) && message.Length <= 240) incoming(message);
            };
            browser.Navigate(WalkRuntime.Page);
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
