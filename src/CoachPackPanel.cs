// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Forestime
{
    // 每次只为明确选择的语言、音色和范围制作。确认费用时锁定两组各自的请求上限。
    internal sealed class CoachPackPanel
    {
        readonly ToolPane pane;
        readonly RestSpeech speech;
        readonly Func<bool> hasKey;
        readonly Func<string> readKey;
        readonly ComboBox language, source, voice, scope;
        readonly CheckBox online;
        readonly Button build, remove, cancel, import;
        readonly Button inspect, repair, listenOld, record, listenNew, adopt, discard;
        readonly StackPanel inspection;
        readonly TextBlock diagnosis, phrase;
        readonly CheckBox justMissing;
        readonly ComboBox selectedCue;
        List<CoachVoicePack.CheckRow> allRows=new List<CoachVoicePack.CheckRow>(),shown=new List<CoachVoicePack.CheckRow>();
        CoachVoicePack.CheckRow pendingTake;
        internal Action OnChanged;
        internal Func<bool> MayPreview;
        internal Action StopPreview;
        CoachVoicePack.CheckRow Current {get{return selectedCue.SelectedIndex>=0 && selectedCue.SelectedIndex<shown.Count?shown[selectedCue.SelectedIndex]:null;}}
        readonly TextBlock installed, estimate;
        readonly ProgressBar progress;
        readonly Expander legacy;
        readonly bool en, canGuide;
        readonly CoachVoicePack pack;
        readonly StackPanel body;
        CancellationTokenSource task;
        bool closed, pendingBuild, pendingRemove, switching;
        bool userScope;
        int basicLimit, guideLimit;
        bool English {get{return language.SelectedIndex==1;}}
        bool Basics {get{return scope.SelectedIndex!=1;}}
        bool Guide {get{return scope.SelectedIndex!=0;}}
        string Tone {get{return CoachVoicePack.Voices(English)[Math.Max(0,voice.SelectedIndex)];}}
        internal bool Busy {get{return task!=null;}}
        internal bool Ready {get{return pack.Available(English,false)||(canGuide&&pack.Available(English,true))||(!English&&speech.Pack.Available);}}
        string T(string zh,string us){return en?us:zh;}
        string Label(string id){return id=="mimo_default"?T("默认音色","Default"):id;}
        string Name(bool guide){
            string s=pack.Voice(English,guide);
            if(s.Length==0&&!guide&&!English&&speech.Pack.Available)
                return T("原十句 · ","Original 10 · ")+Label(speech.Pack.Voice);
            return s.Length==0?T("未安装","Not installed"):Label(s);
        }
        internal CoachPackPanel(ToolPane pane,StackPanel body,RestSpeech speech,ComboBox language,ComboBox source,
            CheckBox online,bool en,bool canGuide,bool wantGuide,Func<bool> hasKey,Func<string> readKey)
        {
            this.pane=pane; this.speech=speech; this.language=language; this.source=source; this.online=online;
            this.en=en; this.canGuide=canGuide; this.hasKey=hasKey; this.readKey=readKey; this.body=body;
            pack=speech.CuePack;
            var title=ToolPane.Label(T("小米 MiMo · 制作离线语音","MiMo · Offline voice packs"),true);
            body.Children.Add(title);
            installed=ToolPane.Label("",false);installed.Name="CuePackStatus";body.Children.Add(installed);
            var row=ToolPane.Row(body);
            scope=ToolPane.Choices(row,T("制作范围","Contents"),canGuide?
                new[]{T("休息与鼓励","Breaks & cheers"),T("动作指导","Coaching"),T("两项一起","Both sets")}:
                new[]{T("休息与鼓励","Breaks & cheers")},canGuide&&wantGuide?2:0);
            scope.Name="CuePackScope";scope.Width=152;
            voice=ToolPane.Choices(row,T("生成离线包的音色","Voice"),new[]{"…"},0);
            voice.Name="RestPackVoice";voice.Width=124;
            estimate=ToolPane.Label("",false);estimate.Name="CuePackEstimate";body.Children.Add(estimate);
            progress=new ProgressBar{Minimum=0,Maximum=1,Height=6,Margin=new Thickness(0,5,0,6),
                Foreground=UiTheme.Paint("#487553"),Visibility=Visibility.Collapsed};
            body.Children.Add(progress);
            var commands=ToolPane.Row(body);
            inspect=pane.Button(commands,T("检查语音包","Check pack"),()=>Scan(null,false),false);
            inspect.Name="CheckVoicePack";
            build=pane.Button(commands,T("生成离线包","Build pack"),Request,true);
            build.Name="CuePackBuild";
            cancel=pane.Button(commands,T("取消","Cancel"),Cancel,false);
            cancel.Name="CuePackCancel";
            remove=pane.Button(commands,T("移除","Remove"),Remove,false);
            remove.Name="CuePackRemove";
            inspection=new StackPanel{Margin=new Thickness(0,5,0,5),Visibility=Visibility.Collapsed};
            body.Children.Add(inspection);
            diagnosis=ToolPane.Label("",true);diagnosis.Name="VoiceHealth";inspection.Children.Add(diagnosis);
            repair=pane.Button(ToolPane.Row(inspection),T("仅修复缺失和损坏","Repair missing or damaged"),Request,false);
            repair.Name="RepairVoicePack";
            justMissing=ToolPane.Check(inspection,T("只看缺失、损坏和试听稿","Only missing, damaged or pending"),true);
            justMissing.Name="VoiceIssues";justMissing.Click+=delegate{Filter(null);};
            selectedCue=new ComboBox{Name="VoiceRow",Height=33,MaxDropDownHeight=232};
            selectedCue.SetResourceReference(FrameworkElement.StyleProperty,"WorkPicker");
            inspection.Children.Add(selectedCue);
            phrase=ToolPane.Label("",false);inspection.Children.Add(phrase);
            var edit=ToolPane.Row(inspection);
            listenOld=pane.Button(edit,T("听原声","Original"),()=>Listen(false),false);
            listenOld.Name="OriginalCue";
            record=pane.Button(edit,T("重录此句","Retake"),Record,false);record.Name="RetakeCue";
            listenNew=pane.Button(edit,T("试听新稿","Preview take"),()=>Listen(true),false);listenNew.Name="DraftPreview";
            adopt=pane.Button(edit,T("采用新稿","Keep take"),()=>Resolve(true),true);adopt.Name="AdoptCue";
            discard=pane.Button(edit,T("舍弃新稿","Discard take"),()=>Resolve(false),false);discard.Name="DiscardCue";
            selectedCue.SelectionChanged+=delegate{pendingTake=null;DisplayRow();};
            legacy=new Expander{Header=T("导入已有的十句中文 WAV","Import 10 Chinese WAVs"),Margin=new Thickness(0,6,0,5)};
            var local=new StackPanel();legacy.Content=local;body.Children.Add(legacy);
            local.Children.Add(ToolPane.Label(T("仅导入有权使用的 16 位 PCM WAV，同一目录，每段不超过 18 秒。导入后替换旧十句，不影响独立的动作语音。已安装新版休息包时优先播放新版。","Choose licensed 16-bit PCM WAV files, up to 18 seconds each. Newer break packs take priority."),false));
            foreach(var item in RestSpeech.Lines)local.Children.Add(ToolPane.Label(item.Key+".wav  ·  "+item.Value,false));
            import=pane.Button(local,T("选择 rest.wav","Choose rest.wav"),Import,false);
            scope.SelectionChanged+=delegate{if(!Busy&&!switching){userScope=true;Reset(false);}};
            voice.SelectionChanged+=delegate{if(!Busy&&!switching)Reset(false);};
        }
        internal void FollowCoach(bool enabled)
        {
            if(!canGuide||Busy||closed||userScope)return;
            switching=true;
            scope.SelectedIndex=enabled?2:0;
            switching=false;
            Reset(false);
        }
        internal void Reset(bool loadTones)
        {
            if(Busy||closed)return;
            inspection.Visibility=Visibility.Collapsed;
            pendingTake=null;allRows.Clear();
            pendingBuild=pendingRemove=false;
            if(loadTones){
                switching=true;
                var choices=CoachVoicePack.Voices(English);
                voice.ItemsSource=Array.ConvertAll<string,string>(choices,Label);
                string selected=pack.Voice(English,Guide);
                if(selected.Length==0)selected=pack.Voice(English,false);
                if(selected.Length==0&&!English)selected=speech.Pack.Voice;
                voice.SelectedIndex=Math.Max(0,Array.IndexOf(choices,selected));
                switching=false;
            }
            if(online.IsChecked!=true && source.SelectedIndex==1){
                pane.Status.Text="";
                Refresh();
            }
        }
        void Refresh()
        {
            if(closed)return;
            language.IsEnabled=source.IsEnabled=online.IsEnabled=scope.IsEnabled=voice.IsEnabled=import.IsEnabled=!Busy;
            build.IsEnabled=remove.IsEnabled=inspect.IsEnabled=inspection.IsEnabled=!Busy;
            legacy.Visibility=English?Visibility.Collapsed:Visibility.Visible;
            cancel.Visibility=Busy||pendingBuild||pendingRemove||pendingTake!=null?Visibility.Visible:Visibility.Collapsed;
            build.Content=pendingBuild?(basicLimit+guideLimit>0?T("确认计费生成","Confirm charges"):T("确认启用","Activate")):T("生成离线包","Build pack");
            repair.Visibility=allRows.Any(x=>x.NeedsAudio)?Visibility.Visible:Visibility.Collapsed;
            repair.IsEnabled=!Busy&&!allRows.Any(x=>x.Draft&&x.NeedsAudio);
            repair.Content=pendingBuild&&basicLimit+guideLimit>0?
                String.Format(T("确认修复 · 最多 {0} 次计费请求","Confirm repair · Up to {0} paid requests"),basicLimit+guideLimit):
                T("仅修复缺失和损坏","Repair missing or damaged");
            remove.Content=pendingRemove?T("确认移除","Confirm removal"):T("移除所选","Remove selected");
            progress.Visibility=Busy?Visibility.Visible:Visibility.Collapsed;
            if(Busy)return;
            installed.Text=T("休息与鼓励  ","Breaks  ")+Name(false)+(canGuide?T("    动作指导  ","    Coaching  ")+Name(true):"");
            try{
                remove.Visibility=(pack.Present||(!English&&speech.Pack.Present))?Visibility.Visible:Visibility.Collapsed;
                if(!pendingBuild&&!pendingRemove){
                    int n=(Basics?pack.Total(false):0)+(Guide?pack.Total(true):0);
                    estimate.Text=String.Format(T("共 {0} 句。仅在确认计费后将所需内置短句与音色发送至小米。中断可续制，练习时不联网。缺少的语音由 Windows 补读。","{0} cues. Only missing built-in phrases and voice settings are sent after confirmation. Resume anytime. Missing cues use Windows speech."),n);
                }
            }catch{estimate.Text=T("无法读取语音包，请检查本机目录。","Check access to the voice folder.");}
        }
        string State(CoachVoicePack.CheckRow item)
        {
            switch(item.State){
                case "active":return T("已启用","Active");
                case "invalid":return T("损坏","Damaged");
                case "cached":return T("已缓存","Cached");
                case "legacy":return T("可复用","Legacy");
                default:return T("缺失","Missing");
            }
        }
        void DisplayRow()
        {
            var item=Current;
            bool has=item!=null,draft=has&&item.Draft;
            listenOld.Visibility=has&&item.Duration>0?Visibility.Visible:Visibility.Collapsed;
            record.Visibility=has&&!draft?Visibility.Visible:Visibility.Collapsed;
            listenNew.Visibility=adopt.Visibility=discard.Visibility=draft?Visibility.Visible:Visibility.Collapsed;
            record.Content=pendingTake!=null?T("确认计费 · 1 句","Confirm charge"):has&&item.NeedsAudio?T("补录此句","Fill one"):T("重录此句","Retake");
            if(!has){phrase.Text=T("没有待处理项。取消上方筛选可试听或重录任意一句。","All set. Clear the filter to review any cue.");return;}
            phrase.Text=(item.Guide?T("动作指导","Exercise"):T("休息与鼓励","Break"))+" · "+State(item)+
                (item.OtherVoice?T(" · 其他音色有缓存"," · Also cached in a different voice"):"")+
                (item.Duration>0?" · "+(item.Duration/1000.0).ToString("0.00")+" s":"")+
                (draft?T(" · 新稿 "," · Take ")+(item.DraftDuration/1000.0).ToString("0.00")+" s":"")+
                "\n"+item.Text;
            if(pendingTake!=null)phrase.Text+=T("\n仅向小米 MiMo 发送这条内置口令与声音参数，按实际用量计费。","\nOnly this built-in line and voice parameters go to MiMo. Usage charges apply.")+
                " "+Label(item.Voice)+" · "+item.Text.Length+T(" 字符"," characters");
        }
        void Filter(string focus)
        {
            pendingTake=null;
            shown=allRows.Where(x=>justMissing.IsChecked!=true||x.NeedsAudio||x.Draft).OrderByDescending(x=>x.NewPair&&x.NeedsAudio).ThenByDescending(x=>x.Draft).ThenByDescending(x=>x.NeedsAudio).ThenByDescending(x=>x.NewPair).ToList();
            selectedCue.ItemsSource=shown.Select(x=>(x.NewPair?T("新增 · ","New · "):"")+(x.Draft?T("待试听","Draft"):State(x))+"   "+x.Text).ToArray();
            selectedCue.Visibility=shown.Count==0?Visibility.Collapsed:Visibility.Visible;
            if(shown.Count>0)selectedCue.SelectedIndex=Math.Max(0,shown.FindIndex(x=>x.Id==focus));
            DisplayRow();Refresh();
        }
        async void Scan(string focus,bool checkout)
        {
            if(closed||Busy)return;
            pendingBuild=pendingRemove=false;pendingTake=null;
            bool english=English,basics=Basics,guide=Guide;
            string tone=Tone;
            StopAudio();
            using(var job=task=new CancellationTokenSource()){
                progress.IsIndeterminate=true;Refresh();
                pane.Status.Text=T("仅在本机检查音频…","Checking local audio…");
                try{
                    var rows=await Task.Run(()=>pack.CheckCues(tone,english,basics,guide,job.Token));
                    if(closed||job.IsCancellationRequested)return;
                    allRows=rows;
                    inspection.Visibility=Visibility.Visible;
                    int absent=rows.Count(x=>x.State=="missing"),broken=rows.Count(x=>x.State=="invalid"),drafts=rows.Count(x=>x.Draft);
                    diagnosis.Text=(english?"English":"中文")+" · "+Label(tone)+"   "+
                        String.Format(T("可用 {0}/{1} · 缺 {2} · 损坏 {3} · 新稿 {4}","{0}/{1} ready · {2} missing · {3} damaged · {4} drafts"),rows.Count-absent-broken,rows.Count,absent,broken,drafts);
                    var needed=rows.Where(x=>x.NeedsAudio).GroupBy(x=>new{x.Guide,x.Text}).ToList();
                    var pairs=rows.Where(x=>x.NewPair&&x.NeedsAudio).Select(x=>x.Text).ToArray();
                    if(pairs.Length>0)
                        diagnosis.Text+="\n"+T("八段锦新增口令待补　","Baduanjin · new cues to add   ")+String.Join("  ",pairs)+
                            T("\n旧包仍可用。缺少组合时优先保留换边方向。","\nThe previous pack still works. Missing combinations fall back to side cues.");
                    if(needed.Count>0){
                        diagnosis.Text+="\n"+(rows.Any(x=>x.NeedsAudio&&x.Draft)?
                            T("先核对待试听稿，避免重复合成。","Review pending takes first."):
                            String.Format(T("校验音色与台词后，仅补 {0} 条 · 最多请求 {0} 次。","Checked text and voice. Up to {0} requests for missing or damaged clips."),needed.Count));
                    }
                    if(focus==null)justMissing.IsChecked=absent+broken+drafts>0;
                    Filter(focus);
                    await System.Windows.Threading.Dispatcher.Yield(System.Windows.Threading.DispatcherPriority.Loaded);
                    if(closed||job.IsCancellationRequested)return;
                    if(inspection.IsVisible)inspection.BringIntoView();
                    pane.Status.Text=T("检查完成，未联网。","Local check complete.");
                    if(checkout){
                        if(rows.Any(x=>x.Draft&&x.NeedsAudio))pane.Status.Text=T("请先采用或舍弃待处理的新稿，以免重复合成。","Review pending takes before generating.");
                        else {
                            basicLimit=rows.Where(x=>x.NeedsAudio&&!x.Guide).Select(x=>x.Text).Distinct().Count();
                            guideLimit=rows.Where(x=>x.NeedsAudio&&x.Guide).Select(x=>x.Text).Distinct().Count();
                            int chars=rows.Where(x=>x.NeedsAudio).GroupBy(x=>new{x.Guide,x.Text}).Sum(g=>g.Key.Text.Length);
                            int n=basicLimit+guideLimit;
                            pendingBuild=n==0||hasKey();
                            estimate.Text=Label(tone)+" · "+String.Format(T("复用 {0} 句，需合成 {1} 句（{2} 字符）。","Reusing {0}, generating {1} cues ({2} characters)."),rows.Count-n,n,chars);
                            pane.Status.Text=n==0?T("无需联网或付费。确认后启用所选音色。","Use cached audio at no charge."):
                                !pendingBuild?T("请先在 AI 工作总结中保存 MiMo 密钥。","Save the MiMo key first."):
                                String.Format(T("最多请求小米 MiMo {0} 次，按实际用量计费。下方可逐条查看。","Up to {0} paid MiMo requests. Review the lines below."),n);
                        }
                    }
                }catch(OperationCanceledException){if(!closed)pane.Status.Text=T("已停止检查。","Stopped.");}
                catch(Exception){if(!closed)pane.Status.Text=T("检查失败。请核对语音目录是否可读。","Could not read local audio.");}
                finally{task=null;progress.IsIndeterminate=false;Refresh();}
            }
        }
        void StopAudio(){if(StopPreview!=null)StopPreview();speech.Stop();}
        void Listen(bool draft)
        {
            if(Busy||closed||Current==null||MayPreview!=null&&!MayPreview())return;
            StopAudio();byte[] bytes=null;
            try{bytes=pack.Audition(Current,draft);speech.PreviewLocal(bytes);}
            catch(Exception){pane.Status.Text=T("试听失败，原录音不变。","Audio unavailable. Original retained.");}
            finally{SageMimo.Clear(bytes);}
        }
        async void Record()
        {
            var item=Current;
            if(Busy||closed||item==null||item.Draft)return;
            pendingBuild=pendingRemove=false;
            if(!hasKey()){pane.Status.Text=T("请先保存 MiMo 密钥。","Save a MiMo key first.");return;}
            if(pendingTake!=item){
                pendingTake=item;DisplayRow();Refresh();
                pane.Status.Text=T("确认后只生成这一句，试听满意再替换。","Generate just this line. Review before replacing.");return;
            }
            pendingTake=null;StopAudio();bool ok=false;
            using(var job=task=new CancellationTokenSource()){
                progress.IsIndeterminate=true;Refresh();
                try{
                    using(var api=new SageMimo(readKey))await pack.RecordDraft(item,api,job.Token);
                    ok=true;
                }catch(OperationCanceledException){if(!closed)pane.Status.Text=T("已取消，原录音不变。","Cancelled. Original retained.");}
                catch(Exception ex){if(!closed)pane.Status.Text=SageMimo.Friendly(ex);}
                finally{task=null;progress.IsIndeterminate=false;DisplayRow();Refresh();}
            }
            if(ok&&!closed)Scan(item.Id,false);
        }
        void Resolve(bool accept)
        {
            var item=Current;if(closed||Busy||item==null||!item.Draft)return;
            StopAudio();
            try{pack.ResolveDraft(item,accept);if(accept&&OnChanged!=null)OnChanged();Scan(item.Id,false);}
            catch(Exception){pane.Status.Text=T("请检查录音文件后重试。","Check the local recording and try again.");}
        }
        void Request()
        {
            if(Busy||closed)return;
            pendingTake=null;DisplayRow();
            if(!pendingBuild){Scan(null,true);return;}
            Run(null);
        }
        void Import()
        {
            if(Busy||English||closed)return;
            pendingBuild=pendingRemove=false;Refresh();
            var dialog=new Microsoft.Win32.OpenFileDialog{Filter="PCM WAV |rest.wav",Title=T("导入十句提示","Import ten cues")};
            if(dialog.ShowDialog(pane.View)==true&&!closed&&String.Equals(Path.GetFileName(dialog.FileName),"rest.wav",StringComparison.OrdinalIgnoreCase))
                Run(Path.GetDirectoryName(dialog.FileName));
        }
        async void Run(string folder)
        {
            if(Busy||closed)return;
            bool english=English, basics=Basics,guide=Guide;
            string tone=Tone;
            speech.Stop();pendingBuild=pendingRemove=false;
            using(var job=new CancellationTokenSource())
            {
                task=job; progress.Value=0;
                progress.Maximum=folder!=null?10:(basics?pack.Total(false):0)+(guide?pack.Total(true):0);
                Refresh();
                Action<int> report=i=>{
                    if(closed||job.IsCancellationRequested)return;
                    progress.Value=i;
                    pane.Status.Text=String.Format(T("准备离线语音 · {0} / {1}","Preparing cues · {0} / {1}"),i,progress.Maximum);
                };
                try{
                    report(0);
                    if(folder!=null)await speech.Pack.PrepareAsync(tone,null,folder,report,job.Token);
                    else using(var api=basicLimit+guideLimit==0?null:new SageMimo(readKey)){
                        await pack.PrepareSelection(tone,english,basics,guide,api,report,job.Token,basicLimit,guideLimit,allRows);
                    }
                    if(!closed){inspection.Visibility=Visibility.Collapsed;if(OnChanged!=null)OnChanged();pane.Status.Text=T("已安装。可试听，点「保存」应用语音设置。","Installed. Preview, then save to apply.");}
                }catch(OperationCanceledException){
                    if(!closed)pane.Status.Text=T("制作已中断，同一音色可继续。已合成的语音可能已计费。","Interrupted. Resume with the same voice. Completed requests may be billed.");
                }catch(Exception ex){
                    if(!closed)pane.Status.Text=folder==null?SageMimo.Friendly(ex)+T(" 选相同音色可续制。"," Choose the same voice to resume."):
                        T("请核对十个 WAV 的名称、格式和时长。","Check WAV names, format and duration.");
                }finally{task=null;Refresh();}
            }
        }
        void Cancel()
        {
            pendingTake=null;DisplayRow();
            if(Busy)task.Cancel();
            pendingBuild=pendingRemove=false;Refresh();
            pane.Status.Text=Busy?T("正在停止…","Stopping…"):T("已取消。","Cancelled.");
        }
        void Remove()
        {
            if(Busy||closed)return;
            pendingTake=null;DisplayRow();
            pendingBuild=false;
            if(!pendingRemove){
                pendingRemove=true;Refresh();
                pane.Status.Text=T("将删除所选语言和范围的全部音色及未完成缓存，缺少的声音会改用 Windows。","Removes all voices and unfinished clips for this language and scope. Windows speech will be used.");
                estimate.Text=(English?"English":"中文")+" · "+scope.SelectedItem+(!English&&Basics&&speech.Pack.Present?T("（含原十句）"," (including legacy pack)"):"");
                return;
            }
            try{
                speech.Stop();
                if(Basics){pack.Remove(English,false);if(!English&&speech.Pack.Present)speech.Pack.Remove();}
                if(Guide)pack.Remove(English,true);
                if(!Ready)source.SelectedIndex=0;
                inspection.Visibility=Visibility.Collapsed;
                if(OnChanged!=null)OnChanged();
                pane.Status.Text=T("已移除所选范围的语音。","Selected packs removed.");
            }catch{pane.Status.Text=T("移除未完成，请检查本机目录。","Some files could not be removed.");}
            pendingRemove=false;Refresh();
        }
        internal void Close(){closed=true;if(task!=null)task.Cancel();}
    }
}
