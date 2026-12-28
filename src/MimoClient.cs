// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Forestime
{
    internal sealed class MimoProblem : Exception
    {
        internal readonly bool Retryable;
        internal MimoProblem(string message, bool retryable = false) : base(message) { Retryable = retryable; }
    }

    internal sealed class MimoCredential
    {
        readonly string file;
        internal MimoCredential(string dataDirectory)
        {
            file = Path.Combine(dataDirectory, "mimo-key.dpapi");
        }
        internal bool HasLocal { get { return File.Exists(file); } }
        internal bool Available { get { return HasLocal || !String.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY")); } }
        internal static string Validate(string value)
        {
            value = (value ?? "").Trim();
            if (value.Length == 0 || value.Length > 2048 || value.Any(c => c < 33 || c > 126))
                throw new MimoProblem("请填写完整的普通 MiMo API Key。");
            return value;
        }
        internal void Save(string value) { LocalFiles.SaveSecret(file, Validate(value)); }
        internal void Forget() { File.Delete(file); }
        internal string Read()
        {
            if (!HasLocal)
            {
                string env = Environment.GetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY");
                if (String.IsNullOrWhiteSpace(env)) throw new MimoProblem("请先在连接设置中填写 MiMo API Key。");
                return Validate(env);
            }
            try
            {
                return Validate(LocalFiles.ReadSecret(file));
            }
            catch (Exception ex)
            {
                if (!(ex is CryptographicException) && !ReviewLog.IsFileError(ex)) throw;
                throw new MimoProblem("此 Windows 账户未能读取本机密钥，请重新填写。");
            }
        }
    }

    internal sealed class MimoClient : IDisposable
    {
        internal const string Endpoint = "https://api.xiaomimimo.com/v1/chat/completions";
        internal const string ModelsEndpoint = "https://api.xiaomimimo.com/v1/models";
        readonly HttpClient http;
        internal MimoClient() : this(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false }) { }
        internal MimoClient(HttpMessageHandler handler)
        {
            http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(75), MaxResponseContentBufferSize = 128 * 1024 };
        }

        internal async Task<bool> TestKeyAsync(string key, CancellationToken cancel)
        {
            key = MimoCredential.Validate(key);
            using (var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancel))
            using (var request = new HttpRequestMessage(HttpMethod.Get, ModelsEndpoint))
            {
                timeout.CancelAfter(TimeSpan.FromSeconds(15));
                request.Headers.Add("api-key", key);
                try
                {
                    using (var response = await http.SendAsync(request, timeout.Token).ConfigureAwait(false))
                    {
                        if (!response.IsSuccessStatusCode) throw KeyStatusProblem((int)response.StatusCode);
                        if (response.Content == null) throw new MimoProblem("小米返回的模型列表无法识别，请稍后重试。");
                        var json = new JavaScriptSerializer { MaxJsonLength = 128 * 1024 };
                        var reply = json.Deserialize<ModelList>(await response.Content.ReadAsStringAsync().ConfigureAwait(false));
                        if (reply == null || reply.@object != "list" || reply.data == null)
                            throw new MimoProblem("小米返回的模型列表无法识别，请稍后重试。");
                        return reply.data.Any(model => model != null && model.id == DigestSettings.Model);
                    }
                }
                catch (OperationCanceledException)
                {
                    cancel.ThrowIfCancellationRequested();
                    throw new MimoProblem("连接超时，请检查网络后重试。");
                }
                catch (HttpRequestException) { throw new MimoProblem("无法连接小米 MiMo，请检查网络后重试。"); }
                catch (ArgumentException) { throw new MimoProblem("小米返回的模型列表无法识别，请稍后重试。"); }
                catch (InvalidOperationException) { throw new MimoProblem("小米返回的模型列表无法识别，请稍后重试。"); }
            }
        }
        internal static bool ContainsForbiddenProjectNames(string payload, ProjectBook book, bool projectsAuthorized)
        {
            if (projectsAuthorized || String.IsNullOrEmpty(payload) || book == null || book.Projects == null) return false;
            for (int i = 0; i < book.Projects.Count; i++)
            {
                var p = book.Projects[i];
                if (p == null) continue;
                if (!String.IsNullOrEmpty(p.Id) && payload.IndexOf(p.Id, StringComparison.Ordinal) >= 0) return true;
                if (!String.IsNullOrEmpty(p.Name) && payload.IndexOf(p.Name, StringComparison.Ordinal) >= 0) return true;
            }
            return false;
        }

        internal static bool ContainsForbiddenHomeData(string payload, LocalExtensionEnvelope env, ProjectBook book = null)
        {
            return HomePrivacyGuard.ContainsAnyLeak(payload, env, book);
        }

        internal async Task<string> GenerateAsync(string facts, string key, CancellationToken cancel, ReportKind kind = ReportKind.Day, bool deep = false)
        {
            var json = new JavaScriptSerializer { MaxJsonLength = 128 * 1024 };
            string body = json.Serialize(new { model = DigestSettings.Model, stream = false, max_completion_tokens = deep ? 1900 : kind == ReportKind.Day ? 1000 : 1600,
                thinking = new { type = "disabled" }, messages = new[] {
                    new { role = "system", content = DigestFacts.Instruction(kind, deep) }, new { role = "user", content = facts } } });
            using (var request = new HttpRequestMessage(HttpMethod.Post, Endpoint))
            {
                request.Headers.Add("api-key", key);
                request.Content = new StringContent(body, Encoding.UTF8, "application/json");
                try
                {
                    using (var response = await http.SendAsync(request, cancel).ConfigureAwait(false))
                    {
                        if (!response.IsSuccessStatusCode) throw StatusProblem((int)response.StatusCode);
                        var reply = json.Deserialize<ChatReply>(await response.Content.ReadAsStringAsync().ConfigureAwait(false));
                        var first = reply == null || reply.choices == null ? null : reply.choices.FirstOrDefault();
                        if (first == null || first.finish_reason != "stop" || first.message == null || String.IsNullOrWhiteSpace(first.message.content))
                            throw new MimoProblem("MiMo 未返回完整报告，可稍后手动重新生成。");
                        string result = first.message.content.Trim();
                        if (result.Length > 16000) throw new MimoProblem("MiMo 返回的报告过长，请重新生成。");
                        return result;
                    }
                }
                catch (OperationCanceledException)
                {
                    cancel.ThrowIfCancellationRequested();
                    throw new MimoProblem("请求超时，未收到报告。可手动重试。");
                }
                catch (HttpRequestException ex)
                {
                    Exception cause = ex.InnerException;
                    while (cause != null && !(cause is WebException)) cause = cause.InnerException;
                    var network = cause as WebException;
                    bool offline = network != null && (network.Status == WebExceptionStatus.ConnectFailure ||
                        network.Status == WebExceptionStatus.NameResolutionFailure || network.Status == WebExceptionStatus.ProxyNameResolutionFailure);
                    throw new MimoProblem("未能连接小米 MiMo，请检查网络。", offline);
                }
                catch (ArgumentException) { throw new MimoProblem("MiMo 的回复格式异常，可稍后重试。"); }
                catch (InvalidOperationException) { throw new MimoProblem("MiMo 的回复格式异常，可稍后重试。"); }
            }
        }
        static MimoProblem StatusProblem(int code)
        {
            switch (code)
            {
                case 401: case 403: return new MimoProblem("MiMo 未接受此密钥或未授予模型访问权限，请检查连接设置。");
                case 402: return new MimoProblem("MiMo 提示余额不足，请检查开放平台账户。");
                case 429: return new MimoProblem("MiMo 请求受限，请稍后重试或检查账户额度。", true);
                default: return new MimoProblem("小米接口返回 HTTP " + code + "，可稍后重试。", code >= 500);
            }
        }
        static MimoProblem KeyStatusProblem(int code)
        {
            switch (code)
            {
                case 401: return new MimoProblem("密钥未通过认证，请核对按量付费 MiMo API Key。");
                case 402: return new MimoProblem("小米提示余额不足，请检查开放平台账户。");
                case 403: return new MimoProblem("小米拒绝访问，请检查密钥限制或地区设置。");
                case 429: return new MimoProblem("请求过于频繁或额度受限，请稍后重试。");
                default: return new MimoProblem("小米接口返回 HTTP " + code + "，请稍后重试。");
            }
        }
        sealed class ModelList { public string @object { get; set; } public Model[] data { get; set; } }
        sealed class Model { public string id { get; set; } }
        sealed class ChatReply { public Choice[] choices { get; set; } }
        sealed class Choice { public string finish_reason { get; set; } public Message message { get; set; } }
        sealed class Message { public string content { get; set; } }
        public void Dispose() { http.Dispose(); }
    }
}
