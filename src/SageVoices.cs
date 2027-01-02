// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Runtime.Serialization;
using System.Threading;
using System.Threading.Tasks;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Forestime
{
    // 只保存在本机的音色选择。共享休息语音凭据时只读引用，绝不复制它。
    [DataContract]
    internal sealed class SageVoiceOptions
    {
        const int VoiceSchema=2, LegacyCount=4;
        [DataMember] internal int Schema = VoiceSchema;
        [DataMember] internal string[] Zh = (string[])SageMimo.Presets.Clone();
        [DataMember] internal string[] En = (string[])SageMimo.Presets.Clone();
        [DataMember] internal string PrivateKey = "";
        [DataMember] internal bool ShareRestKey = true;
        internal static readonly string[] Mandarin = {"zh-CN-Bo","zh-CN-Wei","zh-CN-Mei","zh-CN-Lan"};
        internal static readonly string[] English = {"en-GB-Emily","en-GB-Harry","en-US-Grant","en-US-Ethan","en-US-Harper","en-US-Olivia"};
        internal static readonly string[] NamesZh = {"惠能","王阳明","斯宾诺莎","罗素","康德"};
        internal static readonly string[] NamesEn = {"Huineng","Wang Yangming","Spinoza","Russell","Kant"};
        internal static readonly string[] StyleZh = {"安静舒缓","清朗笃定","理性温和","明晰风趣","严谨从容"};
        internal static readonly string[] StyleEn = {"Contemplative","Resolute","Reflective","Wry","Measured"};
        internal static readonly string[] TestZh = {
            "山风吹过，先歇一息，再看眼前这件事。",
            "把心中所想，落在今天能做的一小步上。",
            "若能看清这份感受的来由，我们就多了一点自由。",
            "不妨换个角度，看看有没有另一种解释。",
            "读到你的来信，我想问，如果人人都这样做，你还会赞同这条准则吗？"
        };
        internal static readonly string[] TestEn = {
            "Let the breeze pass. Take a breath and return to the moment.",
            "Choose one small step you can take today.",
            "Understanding what caused a feeling can give us room to act.",
            "What evidence would make us reconsider that conclusion?",
            "Your letter raises a question. Would you still choose this rule if everyone followed it?"
        };
        internal static string[] All(bool english)
        {
            return SageMimo.TalkVoices.Concat(english?English:Mandarin).ToArray();
        }
        internal static bool Router(string code)
        {
            return Array.IndexOf(Mandarin,code)>=0||Array.IndexOf(English,code)>=0;
        }
        internal static string Label(string code,bool english)
        {
            if(Router(code))return "OpenRouter · "+code.Substring(6)+(code.StartsWith("en-GB-")?" (UK)":code.StartsWith("en-US-")?" (US)":"");
            if(code=="mimo_default")code=english?"Default":"默认";
            if(english)switch(code){case "白桦":code="Baihua";break;case "苏打":code="Suda";break;case "冰糖":code="Bingtang";break;case "茉莉":code="Moli";break;}
            return "MiMo · "+code;
        }
        internal string Selected(int who,bool english)
        {
            return (english?En:Zh)[who];
        }
        static string Filename(string dir){return Path.Combine(dir,"sage-voices.protected");}
        static bool Valid(string[] codes,bool english,int count)
        {
            if(codes==null||codes.Length!=count)return false;
            var allowed=All(english);
            return codes.All(code=>allowed.Contains(code));
        }
        internal static bool KeyOK(string key)
        {
            return !String.IsNullOrWhiteSpace(key)&&SpeechChoices.Check(new SpeechChoices {Key=key})==null;
        }
        bool Valid()
        {
            int count=Schema==1?LegacyCount:SagePaths.Count;
            return (Schema==1||Schema==VoiceSchema)&&Valid(Zh,false,count)&&Valid(En,true,count)&&
                PrivateKey!=null&&(PrivateKey==""||KeyOK(PrivateKey));
        }
        internal static SageVoiceOptions Load(string dir)
        {
            string file=Filename(dir);
            if(!File.Exists(file))return new SageVoiceOptions();
            var result=LocalFiles.Parse<SageVoiceOptions>(LocalFiles.ReadSecret(file));
            if(result==null||!result.Valid())throw new InvalidDataException();
            // 旧版两组必须恰好各四项。只在内存中补默认值，用户按保存时才替换原文件。
            if(result.Schema==1){
                result.Zh=result.Zh.Concat(SageMimo.Presets.Skip(LegacyCount)).ToArray();
                result.En=result.En.Concat(SageMimo.Presets.Skip(LegacyCount)).ToArray();
                result.Schema=VoiceSchema;
                if(!result.Valid())throw new InvalidDataException();
            }
            return result;
        }
        internal bool Save(string dir)
        {
            if(Schema!=VoiceSchema||!Valid())return false;
            try{
                if(File.Exists(Filename(dir)))Load(dir);
                LocalFiles.SaveSecret(Filename(dir),LocalFiles.Json(this));return true;
            }
            catch{return false;}
        }
        internal SageVoiceOptions Copy()
        {
            return new SageVoiceOptions{Zh=(string[])Zh.Clone(),En=(string[])En.Clone(),ShareRestKey=ShareRestKey,PrivateKey=PrivateKey};
        }

        // 仅翻译应用自身的短提示。回答正文与语音转写不会经过翻译表。
        internal static string Translate(string message)
        {
            if(String.IsNullOrEmpty(message))return "";
            if(message.StartsWith("将发送问题及最近三轮问答"))return "Your question and up to three recent turns go to the selected text service. Transcription uses MiMo with confirmation. Fees may apply.";
            if(message.StartsWith("请在「AI 工作总结 → 连接设置」配置文本服务")||message.StartsWith("请先在 AI 工作总结的连接设置中配置文本服务"))
                return "Choose a text provider in AI reports → Connection & timing, or read offline.";
            if(message.StartsWith("语音转写需单独配置")||message=="Transcription requires a MiMo key.")return "Transcription requires a separate MiMo key.";
            if(message.StartsWith("文本服务已更改"))return "The text provider changed. Reopen this residence to continue.";
            if(message.StartsWith("MiMo 已配置"))return "MiMo is set up. Check the text before sending.";
            if(message.StartsWith("未配置 MiMo"))return "Add your MiMo key in AI reports → Connection. Offline reading is still available.";
            if(message.StartsWith("MiMo 未接受密钥"))return "MiMo declined the key or model access. Check Connection in AI reports.";
            if(message.StartsWith("MiMo 未接受请求"))return "MiMo declined the request. Check the selected voice and model.";
            if(message.StartsWith("请先在"))return "Save a MiMo key in AI reports → Connection first.";
            if(message.StartsWith("OpenRouter"))return message;
            switch(message){
                case "已停止本次操作。":return "Stopped.";
                case "一分钟内未确认，录音已清除。":return "The recording was deleted after one minute without confirmation.";
                case "录音仅在内存中，确认后发送给小米转写。":return "Audio is in memory only. Confirm to upload it to Xiaomi for transcription.";
                case "录音太短或设备不可用，请按住说话至少一秒。":return "Recording too short or microphone unavailable. Hold for at least a second.";
                case "正在本机录音，松开结束，最多 20 秒。":return "Recording locally. Release to stop. Limit 20 seconds.";
                case "无法打开麦克风，请检查 Windows 麦克风权限和默认输入设备。":return "Check Windows microphone permissions and the default input device.";
                case "没有可转写的录音，请重新录制。":return "No recording to transcribe. Please record again.";
                case "正在请教…":return "Thinking…";
                case "小米正在转写，文字可先修改再发送。":return "Xiaomi is transcribing. Review the text before sending.";
                case "正在准备朗读…":return "Preparing speech…";
                case "正在朗读…":return "Reading aloud…";
                case "朗读结束。":return "Finished reading.";
                case "本次对话已清除。":return "Conversation cleared.";
                case "请先开通这条林径。":return "Unlock this path first.";
                case "请重新进入居所开始对话。":return "Please visit the residence again to start a conversation.";
                case "MiMo 账户余额不足，仍可使用离线内容。":return "Insufficient MiMo credit. Offline reading remains available.";
                case "MiMo 请求受限，请稍后再试。":return "MiMo rate limit reached. Try again later.";
                case "请求超时，已停止。":return "The request timed out.";
                case "无法连接 MiMo 或响应过大，请检查网络后重试。":return "Could not reach MiMo or the response was too large.";
                case "语音格式不支持，请选用 16 位 PCM WAV。":return "Unsupported audio. Use 16-bit PCM WAV.";
                case "没有收到合成语音。":return "No speech audio was returned.";
                case "没有听清，试着靠近麦克风或改为输入文字。":return "No speech detected. Move closer to the microphone or type instead.";
                case "没有收到文字回答，请稍后再试。":return "No reply was received. Try again later.";
                case "MiMo 没有完整回答，请换个简短的问题试试。":return "MiMo returned an incomplete answer. Try a shorter question.";
                case "请填写不超过 140 字的问题。":return "Enter a question of up to 140 characters.";
                case "请选择一段不超过 160 字的回答。":return "Select a reply of up to 160 characters.";
                default:return "The request failed. Check the connection, credentials and audio device.";
            }
        }
    }

    // 固定 OpenRouter 地址与音色目录。只发本次要读的文本，不读取笔记、凭据库或插件配置。
    internal static class SageRouter
    {
        internal const string Model="microsoft/mai-voice-2.1-flash";
        internal const string Endpoint="https://openrouter.ai/api/v1/audio/speech";
        // 仅共享语音连接，授权头和正文只属于各自请求。离线使用时不创建客户端。
        static readonly Lazy<HttpClient> Shared = new Lazy<HttpClient>(() =>
            CreateClient(new HttpClientHandler { AllowAutoRedirect=false, UseCookies=false }));
        static HttpClient CreateClient(HttpMessageHandler handler)
        {
            return new HttpClient(handler) {
                Timeout=TimeSpan.FromSeconds(35),
                MaxResponseContentBufferSize=90*48000
            };
        }
        internal static async Task<byte[]> SpeakAsync(string key,string voice,string text,bool english,CancellationToken token,HttpMessageHandler mock=null)
        {
            MimoClient.CheckInput(text,key);
            if(!SageVoiceOptions.KeyOK(key))throw new MimoProblem(english?"OpenRouter key required. Open voice settings.":"OpenRouter 缺少密钥，请在音色设置中填写。");
            if(!SageVoiceOptions.Router(voice)||String.IsNullOrWhiteSpace(text)||text.Length>160)throw new InvalidDataException();
            var data=new JavaScriptSerializer().Serialize(new {
                model=Model, voice=voice+":MAI-Voice-2.1-Flash",input=text,response_format="pcm",
                provider=new{data_collection="deny",zdr=true}
            });
            token.ThrowIfCancellationRequested();
            if(mock==null)return await SendVoice(Shared.Value,key,data,english,token).ConfigureAwait(false);
            using(var testClient=CreateClient(mock))
                return await SendVoice(testClient,key,data,english,token).ConfigureAwait(false);
        }

        static async Task<byte[]> SendVoice(HttpClient client,string key,string data,bool english,CancellationToken token)
        {
            using(var req=new HttpRequestMessage(HttpMethod.Post,Endpoint))
            {
                req.Headers.Authorization=new AuthenticationHeaderValue("Bearer",key);
                req.Content=new StringContent(data,Encoding.UTF8,"application/json");
                try{
                    using(var res=await client.SendAsync(req,HttpCompletionOption.ResponseContentRead,token).ConfigureAwait(false))
                    {
                        token.ThrowIfCancellationRequested();
                        if(!res.IsSuccessStatusCode||res.Content==null){
                            switch((int)res.StatusCode){
                                case 401:case 403:throw new MimoProblem(english?"OpenRouter rejected the key or model access.":"OpenRouter 未接受密钥或模型权限不足。");
                                case 402:throw new MimoProblem(english?"OpenRouter balance is too low.":"OpenRouter 账户余额不足。");
                                case 429:throw new MimoProblem(english?"OpenRouter rate limit reached. Try again later.":"OpenRouter 请求受限，请稍后再试。");
                                default:throw new MimoProblem(english?"OpenRouter could not synthesize speech. Check model access and ZDR routing.":"OpenRouter 未能合成，请核对模型权限和符合隐私要求的路由。");
                            }
                        }
                        string type=res.Content.Headers.ContentType==null?"":res.Content.Headers.ContentType.MediaType.ToLowerInvariant();
                        if(type!="audio/pcm"&&type!="audio/x-pcm"&&type!="audio/l16"&&type!="application/octet-stream")throw new InvalidDataException();
                        var samples=await res.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
                        try{token.ThrowIfCancellationRequested();return SageVoiceAudio.MaiWave(samples);}
                        finally{SageMimo.Clear(samples);}
                    }
                }
                catch(HttpRequestException){throw new MimoProblem(english?"OpenRouter connection failed or the response was too large.":"OpenRouter 连接失败或返回的音频过大。");}
            }
        }
    }

    public sealed partial class DesktopController
    {
        SageVoiceOptions sageVoices;
        ToolPane sageVoicesPane;
        bool sageVoiceReadFailure;
        CancellationTokenSource voicePreview;
        ISageAudio previewPlayer;
        SageVoiceOptions SavedVoices
        {
            get{
                if(sageVoices==null)try{sageVoices=SageVoiceOptions.Load(store.DirectoryPath);}
                catch{sageVoices=new SageVoiceOptions{ShareRestKey=false};sageVoiceReadFailure=true;}
                return sageVoices;
            }
        }
        string CredentialForSpeech(SageVoiceOptions current){return current.ShareRestKey?Speech.Choices.Key:current.PrivateKey;}
        Task<byte[]> ReadSageText(SageVoiceOptions choices,int index,bool english,string phrase,SageMimo api,CancellationToken ct)
        {
            string code=choices.Selected(index,english);
            if(SageVoiceOptions.Router(code))return SageRouter.SpeakAsync(CredentialForSpeech(choices),code,phrase,english,ct);
            return api.SpeakAsync(phrase,index,code,ct,english);
        }

        void CancelVoicePreview()
        {
            var previous=voicePreview;voicePreview=null;
            if(previous!=null){previous.Cancel();previous.Dispose();}
            if(previewPlayer!=null){previewPlayer.Dispose();previewPlayer=null;}
        }
        async void PlayVoiceSample(ToolPane pane,SageVoiceOptions choices,int index,bool english)
        {
            if(disposed||exiting||sageVoicesPane!=pane)return;
            bool en=LanguageEnglish;
            if(reminder!=null||speechReminder||duePane!=null||engine.IsBreak&&engine.IsActive&&engine.Remaining(DateTime.UtcNow)<=1600){
                pane.Status.Text=en?"Please finish the reminder first.":"请先处理提醒，再试听。";return;
            }
            if(MeetingQuiet){pane.Status.Text=en?"End quiet time before playing a sample.":"请先退出免打扰再试听。";return;}
            if(voicePreview!=null){pane.Status.Text=en?"Stop the current sample before trying another.":"请先停止当前试听，再试另一种声音。";return;}
            if(sageConversation!=null&&sageConversation.HasVoiceOperation)sageConversation.Interrupt();
            if(restSpeech!=null)restSpeech.Stop();
            var operation=voicePreview=new CancellationTokenSource();
            var sample=(english?SageVoiceOptions.TestEn:SageVoiceOptions.TestZh)[index];
            pane.Status.Text=en?"Preparing sample…":"正在准备试听…";
            try
            {
                byte[] wav;
                using(var api=new SageMimo(digestKey.Read))wav=await ReadSageText(choices,index,english,sample,api,operation.Token);
                try
                {
                    if(voicePreview!=operation||pane!=sageVoicesPane||disposed||exiting||MeetingQuiet)return;
                    previewPlayer=new SageVoiceAudio();
                    previewPlayer.Play(wav,delegate{
                        if(operation!=voicePreview)return;
                        CancelVoicePreview();pane.Status.Text=en?"Sample finished.":"试听结束。";
                    });
                    pane.Status.Text=(en?"Now playing · ":"正在试听 · ")+SageVoiceOptions.Label(choices.Selected(index,english),en);
                }
                finally{SageMimo.Clear(wav);}
            }
            catch(Exception ex)
            {
                if(voicePreview!=operation)return;
                CancelVoicePreview();string msg=SageMimo.Friendly(ex);
                pane.Status.Text=en?SageVoiceOptions.Translate(msg):msg;
            }
        }

        internal void OpenSageVoices(Window owner)
        {
            if(sageVoicesPane!=null){ShowTool(sageVoicesPane,false);return;}
            bool en=LanguageEnglish;
            if(sageConversation!=null&&sageConversation.HasVoiceOperation)sageConversation.Interrupt();
            var state=SavedVoices.Copy();
            var pane=sageVoicesPane=new ToolPane(window,en?"Voices in the grove":"林间问道 · 人物音色",596,en?659:634);
            var w=pane.View;w.Name="SageVoiceWindow";EnableDialogEscapeClose(pane);
            if(owner!=null&&owner.IsVisible){w.Owner=owner;w.WindowStartupLocation=WindowStartupLocation.CenterOwner;}
            var row=ToolPane.Row(pane.Body);
            var locale=ToolPane.Choices(row,en?"Voice set":"音色组",new[]{en?"Mandarin":"中文",en?"English":"英文"},en?1:0);
            locale.Name="SageVoiceLocale";
            var reset=pane.Button(row,en?"Reset this set":"恢复此组默认",delegate{},false);
            var helper=ToolPane.Label("",false);
            pane.Body.Children.Add(helper);
            int language=locale.SelectedIndex;
            var picks=new ComboBox[SagePaths.Count];
            var previews=new Button[picks.Length];
            var grid=new Grid{Margin=new Thickness(0,6,0,6)};
            grid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(en?143:106)});
            grid.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});
            grid.ColumnDefinitions.Add(new ColumnDefinition{Width=GridLength.Auto});
            pane.Body.Children.Add(grid);
            bool loading=false;
            var names=en?SageVoiceOptions.NamesEn:SageVoiceOptions.NamesZh;
            var styles=en?SageVoiceOptions.StyleEn:SageVoiceOptions.StyleZh;
            for(int i=0;i<picks.Length;i++)
            {
                grid.RowDefinitions.Add(new RowDefinition{Height=GridLength.Auto});
                var card=new StackPanel{Margin=new Thickness(4,0,3,2)};
                var title=ToolPane.Label(names[i],true);
                var tone=ToolPane.Label(styles[i],false);
                if(i==4)title.ToolTip=en?"Starry Study · Kant correspondence · contemporary replies":"星穹书斋 · 康德通信 · 现代拟答";
                title.Margin=new Thickness(0,3,0,0);tone.Margin=new Thickness(0,0,0,2);
                card.Children.Add(title);card.Children.Add(tone);Grid.SetRow(card,i);grid.Children.Add(card);
                var c=picks[i]=new ComboBox{Name="VoiceChoice"+i,Height=33,Margin=new Thickness(0,4,7,4),VerticalAlignment=VerticalAlignment.Center};
                c.SetResourceReference(FrameworkElement.StyleProperty,"WorkPicker");
                System.Windows.Automation.AutomationProperties.SetName(c,names[i]+(en?" voice":"音色"));
                Grid.SetColumn(c,1);Grid.SetRow(c,i);grid.Children.Add(c);
                var holder=new StackPanel{VerticalAlignment=VerticalAlignment.Center};
                Grid.SetColumn(holder,2);Grid.SetRow(holder,i);grid.Children.Add(holder);
                var preview=previews[i]=pane.Button(holder,en?"Preview":"试听",delegate{},false);preview.Name="SagePreview"+i;
            }
            var keyTitle=ToolPane.Label("OpenRouter  ·  MAI-Voice 2.1 Flash",true);
            pane.Body.Children.Add(keyTitle);
            var share=ToolPane.Check(pane.Body,en?"Use the OpenRouter key saved in break settings":"使用休息设置中已保存的 OpenRouter 密钥",state.ShareRestKey);
            share.Name="SageUseRestKey";
            var keyrow=new Grid();
            keyrow.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(1,GridUnitType.Star)});
            keyrow.ColumnDefinitions.Add(new ColumnDefinition{Width=GridLength.Auto});
            pane.Body.Children.Add(keyrow);
            var key=new PasswordBox{Name="SageRouterKey",Height=34,MaxLength=512,VerticalContentAlignment=VerticalAlignment.Center,Padding=new Thickness(8,3,8,3)};
            System.Windows.Automation.AutomationProperties.SetName(key,"OpenRouter API Key");
            keyrow.Children.Add(key);
            var dropHost=new StackPanel{Margin=new Thickness(6,0,0,0)};Grid.SetColumn(dropHost,1);keyrow.Children.Add(dropHost);
            var hint=ToolPane.Label("",false);pane.Body.Children.Add(hint);
            var forget=pane.Button(dropHost,en?"Remove key":"移除独立密钥",delegate{},false);
            var privacy=ToolPane.Label(en?
                "Preview sends one sample to the selected service and may cost money. MiMo uses your AI reports key. OpenRouter requests require ZDR and deny data collection. Keys are protected under your Windows account.":
                "试听向所选服务发送一句示例，可能计费。MiMo 使用 AI 工作总结的密钥。OpenRouter 仅请求符合 ZDR 且禁止数据收集的路由。密钥由当前 Windows 账户加密保存。",false);
            pane.Body.Children.Add(privacy);
            Action updateKey=delegate{
                bool shared=share.IsChecked==true;
                keyrow.Visibility=shared?Visibility.Collapsed:Visibility.Visible;
                forget.IsEnabled=state.PrivateKey!="";
                if(shared)hint.Text=String.IsNullOrEmpty(Speech.Choices.Key)?
                    (en?"No shared key. Uncheck to enter a separate OpenRouter key.":"尚未保存共享密钥。取消勾选可单独填写 OpenRouter 密钥。"):
                    (en?"A shared key is available. Only Community settings are used.":"已找到共享密钥。只读取社区版设置。");
                else hint.Text=String.IsNullOrEmpty(state.PrivateKey)?
                    (en?"Enter your own OpenRouter API key. Only Community settings are used.":"请填写自己的 OpenRouter API Key。只读取社区版设置。"):
                    (en?"Separate key saved. Leave blank to keep it or enter a replacement.":"已有独立密钥。留空保留，输入新值则替换。");
            };
            Action load=delegate{
                loading=true;
                language=locale.SelectedIndex;
                helper.Text=language==1 ? (en?"English readings. Emily and Harry use UK English.":"此组用于英文回答。英式英语可选 Emily 或 Harry。"):
                    (en?"Mandarin readings and the wall inscription.":"此组用于中文回答与禅壁原文。");
                helper.Text+=en?" These voices read modern replies without imitating the historical figures.":" 问道答复为现代拟答，使用预置音色，不模仿人物原声。";
                var codes=SageVoiceOptions.All(language==1);
                for(int i=0;i<picks.Length;i++){
                    picks[i].ItemsSource=codes.Select(v=>SageVoiceOptions.Label(v,en)).ToArray();
                    picks[i].SelectedIndex=Array.IndexOf(codes,state.Selected(i,language==1));
                    previews[i].ToolTip=(language==1?SageVoiceOptions.TestEn:SageVoiceOptions.TestZh)[i];
                }
                loading=false;
            };
            Action edited=delegate{CancelVoicePreview();pane.Status.Text="";};
            share.Click+=delegate{edited();key.Clear();updateKey();};
            key.PasswordChanged+=delegate{edited();};
            locale.SelectionChanged+=delegate{if(locale.SelectedIndex>=0){edited();load();}};
            reset.Click+=delegate{
                edited();Array.Copy(SageMimo.Presets,language==0?state.Zh:state.En,picks.Length);
                load();pane.Status.Text=en?"Default voices selected. Save to apply.":"已恢复此组默认音色，保存后生效。";
            };
            forget.Click+=delegate{
                edited();key.Clear();state.PrivateKey="";updateKey();
                pane.Status.Text=en?"Save to remove the separate key. The shared key will remain.":"保存后移除独立密钥，不影响休息设置中的密钥。";
            };
            Func<SageVoiceOptions> read=delegate{
                var next=state.Copy();next.ShareRestKey=share.IsChecked==true;
                var entered=key.Password.Trim();
                if(!next.ShareRestKey&&entered.Length!=0){
                    if(!SageVoiceOptions.KeyOK(entered)){pane.Status.Text=en?"Check the OpenRouter API key.":"请检查 OpenRouter 密钥格式。";return null;}
                    next.PrivateKey=entered;
                }
                return next;
            };
            for(int i=0;i<picks.Length;i++){
                int index=i;
                picks[i].SelectionChanged+=delegate{
                    if(loading||picks[index].SelectedIndex<0)return;
                    edited();(language==1?state.En:state.Zh)[index]=SageVoiceOptions.All(language==1)[picks[index].SelectedIndex];
                };
                previews[i].Click+=delegate{
                    var next=read();
                    if(next!=null)PlayVoiceSample(pane,next,index,language==1);
                };
            }
            var save=pane.Button(pane.Actions,en?"Save":"保存",delegate{
                if(sageVoiceReadFailure)return;
                var next=read();if(next==null)return;
                CancelVoicePreview();
                if(!next.Save(store.DirectoryPath)){pane.Status.Text=en?"Could not save voices on this computer.":"无法保存音色，请检查本机数据目录。";return;}
                state=next.Copy();sageVoices=next;sageVoiceReadFailure=false;key.Clear();updateKey();
                if(sageConversation!=null){if(sageConversation.HasVoiceOperation)sageConversation.Interrupt();sageConversation.Status();}
                pane.Status.Text=en?"Saved for this Windows account.":"已保存。下次朗读会使用所选音色。";
            },true);
            pane.Button(pane.Actions,en?"Stop preview":"停止试听",delegate{CancelVoicePreview();pane.Status.Text=en?"Preview stopped.":"试听已停止。";},false);
            pane.Button(pane.Actions,en?"Close":"关闭",w.Close,false);
            load();updateKey();
            save.Name="SaveSageVoices";reset.Name="ResetSageVoices";
            if(sageVoiceReadFailure){
                save.IsEnabled=false;pane.Body.IsEnabled=false;
                pane.Status.Text=en?"Voice settings could not be read. The original file is protected. Check your Windows account and restart Forestime.":"音色设置读取失败，原文件已保护。请检查 Windows 账户和数据目录后重启森时。";
            }
            w.Closed+=delegate{
                CancelVoicePreview();key.Clear();
                if(sageVoicesPane==pane)sageVoicesPane=null;
            };
            ShowTool(pane,false);
        }
    }
}
