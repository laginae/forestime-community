// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Xml;

// 严格在内存中模拟坚果云官方 WebDAV 的认证、目录、文件和访问限制，不访问真实账号。
sealed class MockNutstore
{
    internal const string Email = "tester@example.invalid", Secret = "fixture-dav-password";
    internal readonly Dictionary<string, byte[]> Files = new Dictionary<string, byte[]>();
    readonly HashSet<string> folders = new HashSet<string>
    {
        "/dav/"
    };
    internal readonly List<string> Calls = new List<string>();
    internal int FailNext, IndexFailure;
    internal bool Tamper, HostOK = true;
    internal string Payloads
    {
        get
        {
            lock (Files)
                return String.Join("\n", Files.Values.Select(b => Encoding.UTF8.GetString(b)));
        }
    }

    internal HttpMessageHandler Handler()
    {
        return new Transport(this);
    }

    sealed class Transport : HttpMessageHandler
    {
        readonly MockNutstore server;
        internal Transport(MockNutstore s)
        {
            server = s;
        }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage req, CancellationToken ct)
        {
            await Task.Yield();
            ct.ThrowIfCancellationRequested();
            var body = req.Content == null ? null : await req.Content.ReadAsByteArrayAsync();
            lock (server.Files)
                return server.Respond(req, body);
        }
    }

    static HttpResponseMessage Reply(int code, byte[] bytes = null)
    {
        var response = new HttpResponseMessage((HttpStatusCode)code)
        {
            Content = new ByteArrayContent(bytes ?? new byte[0])
        };
        if (code == 429)
            response.Headers.RetryAfter = new RetryConditionHeaderValue(TimeSpan.FromMinutes(30));
        return response;
    }

    static string Parent(string path)
    {
        string value = path.TrimEnd('/');
        return value.Substring(0, value.LastIndexOf('/') + 1);
    }

    HttpResponseMessage Respond(HttpRequestMessage request, byte[] body)
    {
        var uri = request.RequestUri;
        string p = uri.AbsolutePath, m = request.Method.Method;
        if (uri.Scheme != "https" || uri.Host != "dav.jianguoyun.com" || !p.StartsWith("/dav/ForestimeCommunity/", StringComparison.Ordinal))
            HostOK = false;
        Calls.Add(m + " " + p);
        string auth = Convert.ToBase64String(Encoding.UTF8.GetBytes(Email + ":" + Secret));
        if (request.Headers.Authorization == null || request.Headers.Authorization.Parameter != auth)
            return Reply(401);
        if (FailNext != 0)
        {
            int code = FailNext;
            FailNext = 0;
            return Reply(code);
        }

        switch (m)
        {
            case "MKCOL":
                if (folders.Contains(p))
                    return Reply(405);
                if (!folders.Contains(Parent(p)))
                    return Reply(409);
                folders.Add(p);
                return Reply(201);
            case "PROPFIND":
                if (!folders.Contains(p))
                    return Reply(404);
                if (!request.Headers.GetValues("Depth").SequenceEqual(new[] { "1" }))
                    return Reply(400);
                var xml = new XmlDocument();
                var root = xml.CreateElement("d", "multistatus", "DAV:");
                xml.AppendChild(root);
                foreach (string f in folders.Where(k => k == p || Parent(k) == p))
                {
                    root.InnerXml += "<d:response xmlns:d=\"DAV:\"><d:href>" + f + "</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response>";
                }

                return Reply(207, Encoding.UTF8.GetBytes(xml.OuterXml));
            case "GET":
                byte[] bytes;
                if (!Files.TryGetValue(p, out bytes))
                    return Reply(404);
                if (Tamper && p.Contains("/data/"))
                {
                    Tamper = false;
                    return Reply(200, Encoding.UTF8.GetBytes("[]"));
                }

                return Reply(200, bytes);
            case "PUT":
                if (!folders.Contains(Parent(p)))
                    return Reply(409);
                if (p.EndsWith("/index.json") && IndexFailure != 0)
                {
                    int f = IndexFailure;
                    IndexFailure = 0;
                    return Reply(f);
                }

                Files[p] = body;
                return Reply(201);
            case "DELETE":
                if (Files.Remove(p))
                    return Reply(204);
                if (!folders.Contains(p))
                    return Reply(404);
                folders.RemoveWhere(f => f.StartsWith(p, StringComparison.Ordinal));
                foreach (var f in Files.Keys.Where(f => f.StartsWith(p, StringComparison.Ordinal)).ToList())
                    Files.Remove(f);
                return Reply(204);
            default:
                return Reply(405);
        }
    }
}
