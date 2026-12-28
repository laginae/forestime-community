// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Runtime.Serialization;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Xml;

namespace Forestime
{
    internal sealed class DavProblem : Exception
    {
        internal readonly int WaitSeconds;
        internal DavProblem(string message, int wait = 0) : base(message)
        {
            WaitSeconds = wait;
        }
    }

    internal sealed class DavQuota
    {
        readonly Queue<DateTime> recent = new Queue<DateTime>();
        internal async Task WaitAsync(CancellationToken cancel)
        {
            while (true)
            {
                TimeSpan wait;
                lock (recent)
                {
                    var now = DateTime.UtcNow;
                    while (recent.Count > 0 && recent.Peek() <= now.AddMinutes(-30))
                        recent.Dequeue();
                    if (recent.Count < 540)
                    {
                        recent.Enqueue(now);
                        return;
                    }

                    wait = recent.Peek().AddMinutes(30) - now + TimeSpan.FromMilliseconds(50);
                }

                await Task.Delay(wait, cancel).ConfigureAwait(false);
            }
        }
    }

    [DataContract]
    internal sealed class DeviceIndex
    {
        [DataMember]
        public int Format = 1;
        [DataMember]
        public string Device, Name, Generation;
        [DataMember]
        public Dictionary<string, string> Blobs = new Dictionary<string, string>();
    }

    internal sealed class CloudDownload
    {
        internal string Generation;
        internal DeviceIndex Own;
        internal readonly Dictionary<string, string> Devices = new Dictionary<string, string>();
        internal readonly List<CloudRevision> Items = new List<CloudRevision>();
        internal readonly HashSet<string> Blobs = new HashSet<string>();
    }

    internal sealed class NutstoreDav : IDisposable
    {
        internal const string Root = "https://dav.jianguoyun.com/dav/";
        const string AppDir = "ForestimeCommunity/v113/";
        readonly HttpClient http;
        readonly DavQuota quota;
        readonly HashSet<string> directories = new HashSet<string>();
        readonly CancellationToken cancel;
        internal NutstoreDav(string email, string password, DavQuota quota, CancellationToken cancel, HttpMessageHandler handler)
        {
            this.quota = quota;
            this.cancel = cancel;
            http = new HttpClient(handler ?? new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
            {
                Timeout = TimeSpan.FromSeconds(45)
            };
            http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(Encoding.UTF8.GetBytes(email + ":" + password)));
        }

        async Task<byte[]> Request(string method, string path, byte[] body, bool optional)
        {
            cancel.ThrowIfCancellationRequested();
            await quota.WaitAsync(cancel).ConfigureAwait(false);
            using (var request = new HttpRequestMessage(new HttpMethod(method), Root + path))
            {
                if (method == "PROPFIND")
                {
                    request.Headers.Add("Depth", "1");
                    request.Content = new StringContent("<D:propfind xmlns:D=\"DAV:\"><D:prop><D:resourcetype/></D:prop></D:propfind>", Encoding.UTF8, "application/xml");
                }
                else if (body != null)
                {
                    request.Content = new ByteArrayContent(body);
                    request.Content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
                }

                using (var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancel).ConfigureAwait(false))
                {
                    int code = (int)response.StatusCode;
                    if ((optional && code == 404) || (method == "MKCOL" && code == 405))
                        return null;
                    if (!response.IsSuccessStatusCode)
                    {
                        if (code == 401 || code == 403)
                            throw new DavProblem("坚果云未接受账号或应用密码，请检查第三方应用授权。", 1800);
                        if (code == 429 || code == 503)
                        {
                            var retry = response.Headers.RetryAfter;
                            var delay = retry == null ? TimeSpan.FromMinutes(30) : retry.Delta ?? ((retry.Date ?? DateTimeOffset.UtcNow) - DateTimeOffset.UtcNow);
                            throw new DavProblem("坚果云请求受限，将退避后重试。", (int)Math.Max(60, Math.Min(86400, delay.TotalSeconds)));
                        }

                        if (code == 507)
                            throw new DavProblem("坚果云空间不足，请检查容量。", 3600);
                        throw new DavProblem("坚果云返回 HTTP " + code + "，本轮同步未完成。");
                    }

                    if (method != "GET" && method != "PROPFIND")
                        return null;
                    const int limit = 16 * 1024 * 1024;
                    if (response.Content.Headers.ContentLength > limit)
                        throw new DavProblem("同步文件超过单批大小。");
                    using (var input = await response.Content.ReadAsStreamAsync().ConfigureAwait(false))
                    using (var output = new MemoryStream())
                    using (var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancel))
                    {
                        deadline.CancelAfter(TimeSpan.FromSeconds(45));
                        byte[] buf = new byte[32768];
                        int read;
                        while ((read = await input.ReadAsync(buf, 0, buf.Length, deadline.Token).ConfigureAwait(false)) > 0)
                        {
                            if (output.Length + read > limit)
                                throw new DavProblem("同步文件超过单批大小。");
                            output.Write(buf, 0, read);
                        }

                        return output.ToArray();
                    }
                }
            }
        }

        async Task Mk(string path)
        {
            if (directories.Contains(path))
                return;
            await Request("MKCOL", path, null, false).ConfigureAwait(false);
            directories.Add(path);
        }

        async Task AppRoot()
        {
            await Mk("ForestimeCommunity/").ConfigureAwait(false);
            await Mk(AppDir).ConfigureAwait(false);
        }

        internal async Task<string> Generation()
        {
            var data = await Request("GET", AppDir + "generation.txt", null, true).ConfigureAwait(false);
            string g = data == null ? "initial" : LocalFiles.Utf8.GetString(data).Trim();
            if (g != "initial" && !CloudData.GuidKey(g))
                throw new DavProblem("云端同步库版本标识异常。");
            return g;
        }

        internal async Task Reset(string generation)
        {
            if (!CloudData.GuidKey(generation))
                throw new ArgumentException("无效同步库版本。");
            await AppRoot().ConfigureAwait(false);
            await Request("PUT", AppDir + "generation.txt", Encoding.ASCII.GetBytes(generation), false).ConfigureAwait(false);
        }

        internal async Task RemoveRetired(string oldGeneration, string current)
        {
            if (oldGeneration == current || (oldGeneration != "initial" && !CloudData.GuidKey(oldGeneration)))
                return;
            if (await Generation().ConfigureAwait(false) != current)
                throw new DavProblem("另一台设备也重置了同步库，请重新同步。");
            await Request("DELETE", AppDir + oldGeneration + "/", null, true).ConfigureAwait(false);
        }

        async Task<List<string>> Children(string path)
        {
            var bytes = await Request("PROPFIND", path, null, true).ConfigureAwait(false);
            var children = new List<string>();
            if (bytes == null)
                return children;
            var xml = new XmlDocument
            {
                XmlResolver = null
            };
            using (var reader = XmlReader.Create(new MemoryStream(bytes), new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null, MaxCharactersInDocument = 8000000 }))
                xml.Load(reader);
            var ns = new XmlNamespaceManager(xml.NameTable);
            ns.AddNamespace("d", "DAV:");
            var nodes = xml.SelectNodes("/d:multistatus/d:response", ns);
            if (xml.DocumentElement == null || xml.DocumentElement.LocalName != "multistatus" || nodes.Count >= 750)
                throw new DavProblem("云端目录列表不完整，已停止本轮读取。");
            var parent = new Uri(Root + path);
            foreach (XmlNode node in nodes)
            {
                var href = node.SelectSingleNode("d:href", ns);
                if (href == null || node.SelectSingleNode(".//d:resourcetype/d:collection", ns) == null)
                    continue;
                Uri url;
                if (!Uri.TryCreate(parent, href.InnerText, out url) || url.Authority != parent.Authority || !url.AbsolutePath.StartsWith(parent.AbsolutePath, StringComparison.Ordinal))
                    continue;
                string tail = url.AbsolutePath.Substring(parent.AbsolutePath.Length).TrimEnd('/');
                if (tail.Length > 0 && !tail.Contains("/"))
                    children.Add(tail);
            }

            return children.Distinct().ToList();
        }

        static bool Hex(string value, int n)
        {
            return value != null && value.Length == n && value.All(c => c >= '0' && c <= '9' || c >= 'a' && c <= 'f');
        }

        static string DevicePath(string generation, string device)
        {
            return AppDir + generation + "/" + device.Substring(0, 2) + "/" + device + "/";
        }

        internal async Task<CloudDownload> Pull(string self, string localGeneration, IEnumerable<string> seen, bool share)
        {
            await AppRoot().ConfigureAwait(false);
            var result = new CloudDownload
            {
                Generation = await Generation().ConfigureAwait(false)
            };
            var cached = new HashSet<string>(localGeneration == result.Generation ? seen : Enumerable.Empty<string>());
            string root = AppDir + result.Generation + "/";
            foreach (string shard in await Children(root).ConfigureAwait(false))
            {
                if (!Hex(shard, 2))
                    continue;
                foreach (string device in await Children(root + shard + "/").ConfigureAwait(false))
                {
                    if (!CloudData.GuidKey(device) || !device.StartsWith(shard, StringComparison.Ordinal))
                        continue;
                    string dir = DevicePath(result.Generation, device);
                    var raw = await Request("GET", dir + "index.json", null, true).ConfigureAwait(false);
                    if (raw == null)
                        continue; // 首次上传中，索引最后提交
                    var index = LocalFiles.Parse<DeviceIndex>(LocalFiles.Utf8.GetString(raw));
                    if (index == null || index.Format != 1 || index.Device != device || index.Generation != result.Generation || index.Blobs == null)
                        throw new DavProblem("云端批次索引校验失败。");
                    result.Devices[device] = String.IsNullOrWhiteSpace(index.Name) ? device.Substring(0, 8) : index.Name;
                    if (device == self)
                        result.Own = index;
                    foreach (var p in index.Blobs)
                    {
                        bool priv = p.Key.StartsWith("j", StringComparison.Ordinal);
                        if (!(priv || p.Key.StartsWith("p", StringComparison.Ordinal)) || !Hex(p.Value, 64))
                            throw new DavProblem("云端文件索引无效。");
                        if (priv && !share)
                            continue;
                        string cache = (priv ? "j/" : "p/") + p.Value;
                        result.Blobs.Add(cache);
                        if (cached.Contains(cache))
                            continue;
                        var file = await Request("GET", dir + "data/" + p.Value.Substring(0, 2) + "/" + p.Value + ".json", null, false).ConfigureAwait(false);
                        string json = LocalFiles.Utf8.GetString(file);
                        if (LocalFiles.Hash(json) != p.Value)
                            throw new DavProblem("同步批次内容校验失败。");
                        var revisions = LocalFiles.Parse<List<CloudRevision>>(json);
                        foreach (var r in revisions)
                        {
                            CloudData.Validate(r, device, priv);
                            result.Items.Add(r);
                        }
                    }
                }
            }

            if (await Generation().ConfigureAwait(false) != result.Generation)
                throw new DavProblem("同步期间云端版本已变化，请重试。");
            return result;
        }

        static void Pack(Dictionary<string, string> output, string shard, List<CloudRevision> rows, int depth)
        {
            string json = LocalFiles.Json(rows);
            if (LocalFiles.Utf8.GetByteCount(json) <= 1024 * 1024 || rows.Count == 1)
            {
                if (LocalFiles.Utf8.GetByteCount(json) > 12 * 1024 * 1024)
                    throw new DavProblem("单条记录过大，请先导出并缩短该记录。");
                output.Add(shard, json);
                return;
            }

            foreach (var group in rows.GroupBy(r => LocalFiles.Hash(r.Key)[depth]))
                Pack(output, shard + group.Key, group.ToList(), depth + 1);
        }

        internal async Task Push(string device, string name, string generation, List<CloudRevision> own, bool share, DeviceIndex before)
        {
            string root = AppDir + generation + "/", dir = DevicePath(generation, device);
            var blobs = new Dictionary<string, string>();
            foreach (var group in own.Where(r => share || !CloudData.Private(r.Key)).OrderBy(r => r.Key, StringComparer.Ordinal).GroupBy(r => (CloudData.Private(r.Key) ? "j" : "p") + LocalFiles.Hash(r.Key)[0]))
                Pack(blobs, group.Key, group.ToList(), 1);
            var index = new DeviceIndex
            {
                Device = device,
                Name = name,
                Generation = generation
            };
            foreach (var blob in blobs)
                index.Blobs[blob.Key] = LocalFiles.Hash(blob.Value);
            bool unchanged = before != null && before.Name == name && before.Blobs.Count == index.Blobs.Count &&
                index.Blobs.All(p => before.Blobs.ContainsKey(p.Key) && before.Blobs[p.Key] == p.Value);
            // 记录本机未完成发布所涉及的哈希。断网或退出后，即使新版本取消共享，也能清掉未被索引引用的批次。
            var interrupted = await Request("GET", dir + "pending.json", null, true).ConfigureAwait(false);
            if (unchanged && interrupted == null)
                return;
            var managed = interrupted == null ? new HashSet<string>() :
                new HashSet<string>(LocalFiles.Parse<List<string>>(LocalFiles.Utf8.GetString(interrupted)));
            if (managed.Any(h => !Hex(h, 64))) throw new DavProblem("待完成的同步批次标识无效。");
            if (before != null) managed.UnionWith(before.Blobs.Values);
            managed.UnionWith(index.Blobs.Values);
            await Mk(root).ConfigureAwait(false);
            await Mk(root + device.Substring(0, 2) + "/").ConfigureAwait(false);
            await Mk(dir).ConfigureAwait(false);
            await Mk(dir + "data/").ConfigureAwait(false);
            await Request("PUT", dir + "pending.json", LocalFiles.Utf8.GetBytes(LocalFiles.Json(managed.OrderBy(h=>h,StringComparer.Ordinal).ToList())), false).ConfigureAwait(false);
            foreach (var blob in blobs)
            {
                string hash = index.Blobs[blob.Key];
                if (before != null && before.Blobs.Values.Contains(hash))
                    continue;
                string folder = dir + "data/" + hash.Substring(0, 2) + "/";
                await Mk(folder).ConfigureAwait(false);
                await Request("PUT", folder + hash + ".json", LocalFiles.Utf8.GetBytes(blob.Value), false).ConfigureAwait(false);
            }

            if (await Generation().ConfigureAwait(false) != generation)
                throw new DavProblem("同步库已重置，请重试。");
            await Request("PUT", dir + "index.json", LocalFiles.Utf8.GetBytes(LocalFiles.Json(index)), false).ConfigureAwait(false);
            foreach (string retired in managed.Except(index.Blobs.Values))
                await Request("DELETE", dir + "data/" + retired.Substring(0, 2) + "/" + retired + ".json", null, true).ConfigureAwait(false);
            await Request("DELETE", dir + "pending.json", null, true).ConfigureAwait(false);
        }

        public void Dispose()
        {
            http.Dispose();
        }
    }
}
