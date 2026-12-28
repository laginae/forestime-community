// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using Forestime;

static partial class JournalOffscreenTests
{
    sealed class KeyTestReplies : HttpMessageHandler
    {
        public TaskCompletionSource<HttpResponseMessage> Pending;
        public int Count;
        public string Uri, Method, Key;
        public bool HadBody;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancel)
        {
            Uri = request.RequestUri.AbsoluteUri; Method = request.Method.Method;
            Key = request.Headers.GetValues("api-key").Single(); HadBody = request.Content != null;
            var reply = Pending;
            Interlocked.Increment(ref Count);
            return reply.Task;
        }
        public void Reply(int code, string body)
        {
            Pending.SetResult(new HttpResponseMessage((HttpStatusCode)code) { Content = new StringContent(body, Encoding.UTF8, "application/json") });
        }
    }

    static void KeyTestControls(Application app, string output)
    {
        const string list = "{\"object\":\"list\",\"data\":[{\"id\":\"mimo-v2.6-pro\"}]}";
        const string fixture = "fixture-local-key";
        Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY", null);
        var initial = new SavedState { SoundEnabled = false, HideDiaryPrompt = true };
        WithController(app, Path.Combine(output, "key-test"), initial, delegate(DesktopController owner, Window main, StateStore store)
        {
            var handler = new KeyTestReplies();
            var field = typeof(DesktopController).GetField("digestClient", BindingFlags.Instance | BindingFlags.NonPublic);
            field.SetValue(owner, Activator.CreateInstance(field.FieldType, internals, null, new object[] { handler }, null));
            Click(E<Button>(main, "StartButton"));
            long deadline = store.Load().Timer.DeadlineTicks;
            Page(main, "CalendarNav"); Click(E<Button>(Journal(main), "DayDigestButton"));
            var popup = Field<Window>(owner, "digestWindow");
            E<TabControl>(popup, "DigestTabs").SelectedIndex = 2;
            var input = E<PasswordBox>(popup, "ApiKey");
            var test = E<Button>(popup, "TestKey");
            var message = E<TextBlock>(popup, "KeyTestMessage");
            Click(test);
            Check(handler.Count == 0 && message.Text.Contains("填写"), "missing key is explained before making a request");
            input.Password = "invalid key with spaces"; Click(test);
            Check(handler.Count == 0 && message.Text.Contains("填写"), "malformed input is rejected before making a request");

            input.Password = fixture;
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>();
            Click(test); Click(test); PumpDigest(() => handler.Count == 1);
            Check(!test.IsEnabled && message.Text.Contains("正在") && handler.Method == "GET" &&
                handler.Uri == "https://api.xiaomimimo.com/v1/models" && handler.Key == fixture && !handler.HadBody,
                "a single offscreen test sends only the entered key to the official model list");
            handler.Reply(200, list); PumpDigest(() => test.IsEnabled);
            Check(message.Text.Contains("输入的密钥") && message.Text.Contains("通过认证") && message.Text.Contains("额度") &&
                input.Password == fixture && !File.Exists(Path.Combine(store.DirectoryPath, "mimo-key.dpapi")),
                "testing an unsaved key reports success without saving it");
            Render(popup, Path.Combine(output, "key-test-settings.png"));
            popup.Width = popup.MinWidth; popup.Height = popup.MinHeight;
            Render(popup, Path.Combine(output, "key-test-settings-small.png"));
            popup.Width = 686; popup.Height = 610;
            Click(E<Button>(popup, "StoreKey"));
            string keyFile = Path.Combine(store.DirectoryPath, "mimo-key.dpapi");
            byte[] protectedKey = File.ReadAllBytes(keyFile);
            Check(input.Password.Length == 0 && !Encoding.UTF8.GetString(protectedKey).Contains(fixture) && message.Text == "",
                "saving still encrypts the key and clears the prior result");

            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(test); PumpDigest(() => handler.Count == 2);
            Check(handler.Key == fixture, "an empty input tests the saved key");
            handler.Reply(401, "fixture-secret-upstream"); PumpDigest(() => test.IsEnabled);
            Check(message.Text.Contains("认证") && !message.Text.Contains("fixture") && !File.ReadAllText(Path.Combine(store.DirectoryPath, "state.json")).Contains(fixture),
                "authentication failures are clear and do not expose key or upstream content");
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(test); PumpDigest(() => handler.Count == 3);
            handler.Reply(403, "fixture-secret-upstream"); PumpDigest(() => test.IsEnabled);
            Check(message.Text.Contains("限制") && !message.Text.Contains("fixture"), "restricted access is distinguished from an invalid key");
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(test); PumpDigest(() => handler.Count == 4);
            handler.Reply(429, "fixture-secret-upstream"); PumpDigest(() => test.IsEnabled);
            Check(message.Text.Contains("频繁") || message.Text.Contains("额度"), "rate limits are identified");
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(test); PumpDigest(() => handler.Count == 5);
            handler.Reply(200, "{\"object\":\"list\",\"data\":[{\"id\":\"other-model\"}]}"); PumpDigest(() => test.IsEnabled);
            Check(message.Text.Contains("通过认证") && message.Text.Contains("未显示"), "successful authentication reports a missing target model separately");
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(test); PumpDigest(() => handler.Count == 6);
            handler.Pending.SetException(new HttpRequestException("fixture-secret-network")); PumpDigest(() => test.IsEnabled);
            Check(message.Text.Contains("网络") && !message.Text.Contains("fixture"), "network failures have a sanitized message");

            input.Password = "first-unsaved-key";
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); var older = handler.Pending;
            Click(test); PumpDigest(() => handler.Count == 7);
            input.Password = "second-unsaved-key";
            Check(test.IsEnabled && message.Text == "", "editing the input cancels the stale test");
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(test); PumpDigest(() => handler.Count == 8);
            older.SetResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(list, Encoding.UTF8, "application/json") });
            DateTime settle = DateTime.UtcNow.AddMilliseconds(180); PumpDigest(() => DateTime.UtcNow >= settle);
            Check(!test.IsEnabled && message.Text.Contains("正在") && handler.Key == "second-unsaved-key", "a late old response cannot replace the new test");
            handler.Reply(200, list); PumpDigest(() => test.IsEnabled);
            Check(message.Text.Contains("输入的密钥") && protectedKey.SequenceEqual(File.ReadAllBytes(keyFile)) &&
                store.Load().Timer.DeadlineTicks == deadline, "testing a replacement leaves the saved key and active timer unchanged");

            input.Password = "closing-key";
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(test); PumpDigest(() => handler.Count == 9);
            var late = handler.Pending; popup.Close();
            popup = (Window)Call(owner, "EnsureDigestWindow", DateTime.Today);
            E<TabControl>(popup, "DigestTabs").SelectedIndex = 2;
            late.SetResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(list, Encoding.UTF8, "application/json") });
            settle = DateTime.UtcNow.AddMilliseconds(180); PumpDigest(() => DateTime.UtcNow >= settle);
            Check(E<Button>(popup, "TestKey").IsEnabled && E<TextBlock>(popup, "KeyTestMessage").Text == "",
                "closing and reopening the settings ignores an earlier response");

            test = E<Button>(popup, "TestKey"); message = E<TextBlock>(popup, "KeyTestMessage");
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(test); PumpDigest(() => handler.Count == 10);
            var removed = handler.Pending;
            Click(E<Button>(popup, "ForgetKey"));
            Check(test.IsEnabled && !File.Exists(keyFile) && message.Text == "", "removing the saved key cancels its pending test");
            removed.SetResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(list, Encoding.UTF8, "application/json") });
            settle = DateTime.UtcNow.AddMilliseconds(180); PumpDigest(() => DateTime.UtcNow >= settle);
            Check(message.Text == "", "a removed key cannot produce a later success message");

            Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY", "fixture-environment-key");
            handler.Pending = new TaskCompletionSource<HttpResponseMessage>(); Click(test); PumpDigest(() => handler.Count == 11);
            Check(handler.Key == "fixture-environment-key", "the environment key is tested when no input or saved key is present");
            handler.Reply(200, list); PumpDigest(() => test.IsEnabled);
            Check(message.Text.Contains("环境变量中的密钥") && message.Text.Contains("通过认证"), "environment key success identifies its source");
            Environment.SetEnvironmentVariable("FORESTIME_COMMUNITY_MIMO_API_KEY", null);
        });
    }
}
