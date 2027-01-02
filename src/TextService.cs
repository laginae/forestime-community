// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Net.Http;

namespace Forestime
{
    // 只接受内置模型。服务地址、认证方式都不能由存档或模型的回答指定。
    internal sealed class TextService
    {
        internal const string RouterModel="openai/gpt-5.4-mini", GeminiModel="google/gemini-3.5-flash-lite", GeminiProModel="google/gemini-3.8-flash";
        const string RouterUrl="https://openrouter.ai/api/v1/chat/completions", RouterKeyUrl="https://openrouter.ai/api/v1/key";
        internal static readonly TextService Router=new TextService("OpenRouter · GPT-5.4 mini",RouterUrl,RouterKeyUrl);
        internal static readonly TextService Gemini=new TextService("OpenRouter · Gemini 3.5 Flash Lite",RouterUrl,RouterKeyUrl);
        internal static readonly TextService GeminiPro=new TextService("OpenRouter · Gemini 3.8 Flash",RouterUrl,RouterKeyUrl);
        internal bool IsRouter {get{return this==Router||this==Gemini||this==GeminiPro;}}
        internal string FixedModel {get{return this==Router?RouterModel:this==Gemini?GeminiModel:this==GeminiPro?GeminiProModel:this==DeepSeek?DeepModel:"";}}
        internal static readonly TextService[] Providers;
        static TextService(){ Providers=new[]{MiMo,DeepSeek,Router,Gemini,GeminiPro}; }
        internal static TextService Named(string name){return name==null?MiMo:Array.Find(Providers,p=>p.Name==name);}
        internal bool SameAccount(TextService next){return this==next||IsRouter&&next!=null&&next.IsRouter;}
        internal const string DeepModel="deepseek-flash";
        internal static readonly TextService MiMo=new TextService("MiMo",MimoClient.Endpoint,MimoClient.ModelsEndpoint);
        internal static readonly TextService DeepSeek=new TextService("DeepSeek","https://api.deepseek.com/chat/completions","https://api.deepseek.com/models");
        internal readonly string Name,ChatUrl,ModelsUrl;
        TextService(string name,string chat,string models){Name=name;ChatUrl=chat;ModelsUrl=models;}
        internal static TextService ForModel(string model)
        {
            if(model==RouterModel)return Router;
            if(model==GeminiModel)return Gemini;
            if(model==GeminiProModel)return GeminiPro;
            if(model==DeepModel)return DeepSeek;
            if(model==DigestSettings.Model||model==DigestSettings.Flash)return MiMo;
            throw new MimoProblem("请在连接设置中重新选择文本服务。");
        }
        internal void Authorize(HttpRequestMessage request,string key)
        {
            if(request.RequestUri.AbsoluteUri!=(request.Method==HttpMethod.Get?ModelsUrl:ChatUrl))
                throw new MimoProblem("连接目标与服务不一致，未发送。");
            key=MimoCredential.Validate(key,this);
            if(this==DeepSeek||IsRouter)request.Headers.Authorization=new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer",key);
            else request.Headers.Add("api-key",key);
        }
        internal void Prepare(Dictionary<string,object> payload,int limit)
        {
            payload[this==MiMo?"max_completion_tokens":"max_tokens"]=limit;
            if(IsRouter){
                // Reasoning shares the output budget. Use the lowest supported effort per model.
                string effort=this==Router?"none":this==Gemini?"minimal":"low";
                payload["reasoning"]=new{effort,exclude=true};
                if(this!=Router)payload["max_tokens"]=Math.Max(limit,this==Gemini?1024:2048);
                // Fixed destination, no model or provider fallback. Disallow training-data collection.
                payload["provider"]=new {data_collection="deny",allow_fallbacks=false,require_parameters=true};
                return;
            }
            payload["thinking"]=new{type="disabled"};
        }
    }

    // 仅保留当前进程内的计数与最近一次传输状态，不保存正文、异常原文、响应头或密钥。
    internal sealed class TextUsage
    {
        internal sealed class Tokens
        {
            public int? prompt_tokens { get; set; }
            public int? completion_tokens { get; set; }
        }
        readonly object gate=new object();
        int total,valid,measured,code;
        long input,output,ms;
        string latest;
        internal void Record(string model,Stopwatch elapsed,int httpStatus,Tokens usage,bool ok)
        {
            lock(gate)
            {
                total++;
                if(ok)valid++;
                latest=model;ms=elapsed.ElapsedMilliseconds;code=httpStatus;
                if(usage!=null&&usage.prompt_tokens>=0&&usage.completion_tokens>=0){
                    input+=usage.prompt_tokens.Value;output+=usage.completion_tokens.Value;measured++;
                }
            }
        }
        internal string Summary(bool en)
        {
            lock(gate)
            {
                if(total==0)return en?"No text requests this session.":"本次打开后还没有文本请求。";
                string counts=String.Format(en?"This session · {0} requests · {1} complete replies":"本次运行 · 请求 {0} 次 · 完整回复 {1} 次",total,valid);
                string usage=measured==0?(en?"Usage unavailable":"服务未返回用量"):
                    String.Format(en?"Tokens · {0:N0} in / {1:N0} out ({2} metered)":"Token · 输入 {0:N0} / 输出 {1:N0}（{2} 次有用量）",input,output,measured);
                string status=code>0?"HTTP "+code:en?"Interrupted or offline":"中断或连接失败";
                return counts+"\n"+usage+"\n"+(en?"Latest · ":"最近 · ")+latest+" · "+status+" · "+ms+" ms";
            }
        }
    }
}
