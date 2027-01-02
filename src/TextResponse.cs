// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Forestime
{
    // 只有收到正常停止原因和流结束事件，且内容通过调用方检查后，才交付正文。
    // 进度通道只能传递字符数。断流、服务错误、解码失败时不保留片段。
    internal sealed class TextResponse
    {
        const int MaxText = 16000, MaxEvent = 96 * 1024, MaxStream = 4 * 1024 * 1024, MaxJson = 256 * 1024;
        static readonly Encoding Utf8 = new UTF8Encoding(false, true);
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = MaxJson, RecursionLimit = 40 };
        readonly StringBuilder output = new StringBuilder();
        readonly StringBuilder data = new StringBuilder();
        readonly Action<int> progress;
        readonly string service;
        readonly System.Diagnostics.Stopwatch elapsed = System.Diagnostics.Stopwatch.StartNew();
        long notified = -1000;
        bool stopped, done, trailingUsage;
        internal TextUsage.Tokens Usage { get; private set; }

        internal TextResponse(string name, Action<int> onProgress) { service=name; progress=onProgress; }

        MimoProblem Invalid()
        {
            return new MimoProblem(service+" 回复不完整或格式异常，已保留原内容。请稍后重试。");
        }
        void CheckEnd(string reason)
        {
            if (reason=="length") throw new MimoProblem(service+" 回复达到长度上限，已保留原内容。可精简输入或分步重试。");
            if (stopped || reason!="stop") throw Invalid();
            stopped=true;
        }
        void Append(string text)
        {
            if (String.IsNullOrEmpty(text)) return;
            if (text.Length>MaxText-output.Length) throw new MimoProblem(service+" 回复过长，已保留原内容。");
            output.Append(text);
            if (progress!=null && elapsed.ElapsedMilliseconds-notified>=90)
            {
                notified=elapsed.ElapsedMilliseconds;
                try { progress(output.Length); } catch (ObjectDisposedException) { }
            }
        }
        sealed class Packet
        {
            public TextUsage.Tokens usage {get;set;}
            public object error {get;set;}
            public Choice[] choices {get;set;}
        }
        sealed class Choice
        {
            // 省略序号时兼容单选回复。保留原始 JSON 类型，避免框架把 {}、false 或 "0" 转成 0。
            public Choice() { index=0; }
            public object index {get;set;}
            public object finish_reason {get;set;}
            public Message delta {get;set;}
            public Message message {get;set;}
        }
        sealed class Message { public object content {get;set;} }

        // OpenRouter may repeat the last finish_reason in a content-free usage frame.
        // Validate the original keys too: typed deserialization silently discards unfamiliar delta fields.
        bool UsageTrailer(string raw,Packet packet)
        {
            if(!service.StartsWith("OpenRouter",StringComparison.Ordinal) || trailingUsage ||
               packet.usage==null || packet.choices==null || packet.choices.Length!=1)return false;
            var choice=packet.choices[0];
            if(choice==null||!(choice.index is int)||(int)choice.index!=0||choice.message!=null)return false;
            if(choice.finish_reason!=null && !Object.Equals(choice.finish_reason,"") && !Object.Equals(choice.finish_reason,"stop"))return false;
            var root=json.DeserializeObject(raw) as Dictionary<string,object>;
            object list;
            if(root==null || !root.TryGetValue("choices",out list))return false;
            var options=list as object[];
            if(options==null||options.Length!=1)return false;
            var option=options[0] as Dictionary<string,object>;
            object delta;
            if(option==null||!option.ContainsKey("index")||!option.TryGetValue("delta",out delta))return false;
            foreach(string key in option.Keys)
                if(key!="index"&&key!="finish_reason"&&key!="delta"&&key!="native_finish_reason"&&
                   !((key=="logprobs"||key=="error")&&option[key]==null))return false;
            var fields=delta as Dictionary<string,object>;
            if(fields==null)return false;
            foreach(var item in fields)
            {
                if(item.Key=="role" && (item.Value==null||Object.Equals(item.Value,"assistant")))continue;
                // Providers may serialize optional values even when the usage delta is empty.
                // An empty string or list is accepted only on these named metadata fields.
                if(item.Key=="refusal"||item.Key=="reasoning"||item.Key=="reasoning_details"){
                    var listValue=item.Value as object[];
                    if(item.Value==null||Object.Equals(item.Value,"")||(listValue!=null&&listValue.Length==0))continue;
                    return false;
                }
                if(item.Key!="content" || (item.Value!=null&&!Object.Equals(item.Value,"")))return false;
            }
            return true;
        }

        void Consume(string raw, bool streaming)
        {
            if (streaming && raw=="[DONE]")
            {
                if(!stopped) throw Invalid();
                done=true;
                return;
            }
            Packet packet;
            // Framework 的类型转换也可能抛出基类 Exception，避免把来自响应的内容带入错误提示。
            try { packet=json.Deserialize<Packet>(raw); }
            catch(Exception e)
            {
                if(e is OutOfMemoryException || e is StackOverflowException || e is AccessViolationException ||
                   e is ThreadAbortException || e is OperationCanceledException) throw;
                throw Invalid();
            }
            if(packet==null || packet.error!=null) throw Invalid();
            if(streaming && stopped){
                if(trailingUsage||packet.usage==null)throw Invalid();
                if(packet.choices!=null && packet.choices.Length>0 && !UsageTrailer(raw,packet))throw Invalid();
                Usage=packet.usage;
                trailingUsage=true;
                return;
            }
            if(packet.usage!=null) Usage=packet.usage;
            if(streaming && packet.usage!=null && (packet.choices==null || packet.choices.Length==0)) return;
            if(stopped || packet.choices==null || packet.choices.Length!=1) throw Invalid();
            var c=packet.choices[0];
            if(c==null || !(c.index is int) || (int)c.index!=0) throw Invalid();
            if(c.finish_reason!=null && !(c.finish_reason is string)) throw Invalid();
            var reason=(string)c.finish_reason;
            var m=streaming ? c.delta : c.message;
            if(m==null && (!streaming || String.IsNullOrEmpty(reason))) throw Invalid();
            if(m!=null && m.content!=null)
            {
                if(!(m.content is string)) throw Invalid();
                Append((string)m.content);
            }
            if(!String.IsNullOrEmpty(reason) || !streaming) CheckEnd(reason);
            if(!streaming) done=true;
        }
        void Line(string line)
        {
            if(line.Length==0)
            {
                if(data.Length>0) Consume(data.ToString().Trim(),true);
                data.Clear();
                return;
            }
            if(line[0]==':' || line.StartsWith("id:",StringComparison.Ordinal) || line.StartsWith("retry:",StringComparison.Ordinal)) return;
            if(line.StartsWith("event:",StringComparison.Ordinal))
            {
                if(line.Substring(6).Trim().Equals("error",StringComparison.OrdinalIgnoreCase)) throw Invalid();
                return;
            }
            if(!line.StartsWith("data:",StringComparison.Ordinal)) throw Invalid();
            if(data.Length+line.Length>MaxEvent) throw Invalid();
            if(data.Length>0)data.Append('\n');
            data.Append(line.Substring(5).TrimStart(' '));
        }

        // .NET Framework 的响应头完成模式需要单独约束正文读取，包含不响应取消的流。
        internal async Task<string> ReadAsync(Stream input, bool streaming, CancellationToken token)
        {
            var bytes=new byte[8192];
            int total=0, limit=streaming?MaxStream:MaxJson;
            var ended=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            using(var idle=CancellationTokenSource.CreateLinkedTokenSource(token))
            using(idle.Token.Register(()=>ended.TrySetResult(true)))
            using(var buffer=new MemoryStream())
            {
                bool first=true, afterCr=false;
                while(!done)
                {
                    idle.Token.ThrowIfCancellationRequested();
                    // 首字前沿用调用方的整次请求上限。收到正文后才启用额外的空闲超时。
                    if(output.Length>0) idle.CancelAfter(45000);
                    var read=input.ReadAsync(bytes,0,bytes.Length,idle.Token);
                    if(!read.IsCompleted && await Task.WhenAny(read,ended.Task).ConfigureAwait(false)!=read)
                    {
                        ObserveFailure(read);
                        throw new OperationCanceledException(idle.Token);
                    }
                    int n=await read.ConfigureAwait(false);
                    idle.Token.ThrowIfCancellationRequested();
                    if(n==0)break;
                    total+=n;
                    if(total>limit)throw Invalid();
                    if(!streaming){buffer.Write(bytes,0,n);continue;}
                    for(int i=0;i<n&&!done;i++)
                    {
                        byte b=bytes[i];
                        if(b==10&&afterCr){afterCr=false;continue;}
                        afterCr=b==13;
                        if(b!=10&&!afterCr)
                        {
                            if(buffer.Length>=MaxEvent)throw Invalid();
                            buffer.WriteByte(b);
                            continue;
                        }
                        string line=Utf8.GetString(buffer.GetBuffer(),0,(int)buffer.Length);
                        Line(first?line.TrimStart('\ufeff'):line);
                        first=false;
                        buffer.SetLength(0);
                    }
                }
                if(!streaming) Consume(Utf8.GetString(buffer.GetBuffer(),0,(int)buffer.Length).TrimStart('\ufeff'),false);
                else if(!done)
                {
                    if(buffer.Length>0)Line(Utf8.GetString(buffer.GetBuffer(),0,(int)buffer.Length));
                    Line("");
                }
                token.ThrowIfCancellationRequested();
                string result=output.ToString().Trim();
                if(!done||!stopped||result.Length==0)throw Invalid();
                return result;
            }
        }
        static void ObserveFailure(Task t)
        {
            t.ContinueWith(x=>x.Exception.Handle(e=>true),CancellationToken.None,
                TaskContinuationOptions.OnlyOnFaulted|TaskContinuationOptions.ExecuteSynchronously,TaskScheduler.Default);
        }
    }

    // Keep the workout vocabulary and the legacy array schema strict. The framework
    // deserializer alone would silently turn duplicate fields into the last value.
    internal static class WorkoutJson
    {
        static readonly Regex Fence=new Regex(@"\A[\x20\t\r\n]*\x60{3}(?:json)?[ \t]*\r?\n(?<json>[\s\S]*?)\r?\n[ \t]*\x60{3}[\x20\t\r\n]*\z",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant);
        static readonly Regex Lexeme=new Regex(@"\G[ \t\r\n]*(?<part>""(?:[^""\\\x00-\x1f]|\\(?:[""\\/bfnrt]|u[0-9A-Fa-f]{4}))*""|-?(?:0|[1-9][0-9]*)|[{}\[\]:,])",RegexOptions.CultureInvariant);
        sealed class Validator
        {
            readonly string raw;
            readonly JavaScriptSerializer decoder;
            public int Offset;
            public Validator(string text,JavaScriptSerializer json){raw=text;decoder=json;}
            string Token()
            {
                var match=Lexeme.Match(raw,Offset);
                if(!match.Success)throw new FormatException();
                Offset+=match.Length;
                return match.Groups["part"].Value;
            }
            public void Value(string value,int depth)
            {
                if(depth>7)throw new FormatException();
                if(value=="{"){
                    var seen=new HashSet<string>(StringComparer.Ordinal);
                    string key=Token();
                    if(key=="}")return;
                    for(;;){
                        if(key[0]!='"'||!seen.Add(decoder.Deserialize<string>(key))||Token()!=":")throw new FormatException();
                        Value(Token(),depth+1);
                        string sep=Token();if(sep=="}")return;
                        if(sep!=",")throw new FormatException();
                        key=Token();
                    }
                }
                if(value=="["){
                    string first=Token();if(first=="]")return;
                    for(;;){
                        Value(first,depth+1);
                        string sep=Token();if(sep=="]")return;
                        if(sep!=",")throw new FormatException();
                        first=Token();
                    }
                }
                if(value[0]!='"'&&value[0]!='-'&&!Char.IsDigit(value[0]))throw new FormatException();
            }
            public void Check(){Value(Token(),0);if(Offset!=raw.Length)throw new FormatException();}
        }
        internal static Dictionary<string,object> Decode(string raw,int limit)
        {
            if(String.IsNullOrEmpty(raw)||raw.Length>limit+48)throw new FormatException();
            var fence=Fence.Match(raw);
            string text=(fence.Success?fence.Groups["json"].Value:raw).Trim();
            if(text.Length>limit||text.Length<2||text[0]!='{')throw new FormatException();
            var decoder=new JavaScriptSerializer{MaxJsonLength=limit,RecursionLimit=8};
            new Validator(text,decoder).Check();
            var fields=decoder.DeserializeObject(text) as Dictionary<string,object>;
            if(fields==null||fields.Count!=2)throw new FormatException();
            return fields;
        }
    }
}
