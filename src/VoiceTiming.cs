// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Forestime
{
    // 只在本次程序进程内保留固定口令的时刻，不接收窗体文本、设备名、文件路径或凭据。
    internal sealed class VoiceTiming
    {
        internal sealed class Entry
        {
            internal string Id, State, Fallback;
            internal DateTime Anchor, Planned, Queued;
            internal DateTime? Submitted,Started,Ended;
            internal bool Done { get {return Ended.HasValue;} }
            internal void Submit(DateTime now) {if(!Done&&!Submitted.HasValue)Submitted=now;}
            internal void Start(DateTime now) {if(!Done&&!Started.HasValue)Started=now;}
            internal void Finish(DateTime now,string state) {if(!Done){Ended=now;State=state;}}
        }
        readonly Queue<Entry> history=new Queue<Entry>();
        internal int Count {get{return history.Count;}}
        internal void Clear(){history.Clear();}
        internal Entry Add(string id,int lateMs,int advanceMs,DateTime now)
        {
            if(CoachGuidance.TextFor(id,false)==null)return null;
            var due=now.AddMilliseconds(-Math.Max(0,Math.Min(2000,lateMs)));
            var row=new Entry{Id=id,State="pending",Queued=now,Planned=due,
                Anchor=due.AddMilliseconds(Math.Min(300,Math.Max(-300,advanceMs)))};
            if(history.Count>=60)history.Dequeue();
            history.Enqueue(row);
            return row;
        }
        static string Clock(DateTime? t)
        {
            return t.HasValue?t.Value.ToLocalTime().ToString("HH:mm:ss.fff",CultureInfo.InvariantCulture):"—";
        }
        internal string Read(bool english)
        {
            if(history.Count==0)return english?"No recent cues.":"暂时没有口令记录。";
            var text=new StringBuilder();
            foreach(var item in history.Reverse()){
                if(text.Length>0)text.AppendLine();
                text.Append(item.Id).Append(" / ").AppendLine(item.State);
                if(!String.IsNullOrEmpty(item.Fallback))text.Append(english?"Same-side cue ":"同侧简报 ").AppendLine(item.Fallback);
                text.Append(english?"Beat ":"画面 ").Append(Clock(item.Anchor)).Append(english?"   Plan ":"   计划 ").AppendLine(Clock(item.Planned));
                text.Append(english?"Queue ":"入队 ").Append(Clock(item.Queued)).Append(english?"   Submit ":"   提交 ").AppendLine(Clock(item.Submitted));
                text.Append(english?"Start ":"开始 ").Append(Clock(item.Started)).Append(english?"   End ":"   结束 ").AppendLine(Clock(item.Ended));
            }
            return text.ToString();
        }
    }

    // 使用同一个人的界面反应时作对照，给出试听起点。既不占用麦克风，也不声称测出了物理延迟。
    internal sealed class CueTapTest
    {
        internal const int N=4;
        internal readonly List<int> Visual=new List<int>(), Heard=new List<int>();
        internal bool OutsideRange { get; private set; }
        internal int VisualMedian{get{return Done?Median(Visual):0;}}
        internal int HeardMedian{get{return Done?Median(Heard):0;}}
        internal bool Done{get{return Visual.Count==N&&Heard.Count==N;}}
        internal bool Add(bool audio,int ms)
        {
            var target=audio?Heard:Visual;
            if(ms<70||ms>1200||target.Count>=N||(audio&&Visual.Count!=N))return false;
            target.Add(ms);return true;
        }
        static int Median(List<int> x){var a=x.OrderBy(v=>v).ToArray();return (a[1]+a[2])/2;}
        internal bool Suggest(out int offset)
        {
            offset=0;if(!Done)return false;
            var visual=Median(Visual);var audio=Median(Heard);
            // 至少三次接近中位值才给出建议，单次分心不会左右整个结果。
            if(Visual.Count(t=>Math.Abs(t-visual)<=85)<3||Heard.Count(t=>Math.Abs(t-audio)<=85)<3)return false;
            OutsideRange=Math.Abs(visual-audio)>300;
            offset=Math.Max(-300,Math.Min(300,25*(int)Math.Round((visual-audio)/25.0)));
            return true;
        }
    }

    internal sealed partial class RhythmPanel
    {
        CueTapTest test;
        readonly Random jitter=new Random();
        int scheduledAt,shownAt,attempt;
        bool waitTap;
        Button tap,startTaps,takeOffset;
        CheckBox trace;
        TextBox records;
        int suggested;

        void AddTimingTools(StackPanel body,Panel controls,SpeechChoices current)
        {
            startTaps=pane.Button(controls,T("对拍校准","Tap test"),StartTaps,false);
            startTaps.Name="CueTapStart";
            tap=pane.Button(controls,T("看到或听到就点","Tap on cue"),Tap,true);
            tap.Name="CueTap";tap.Visibility=Visibility.Collapsed;
            takeOffset=pane.Button(controls,T("试用建议值","Try offset"),delegate{
                int value=suggested;Stop();offset.Value=value;
                detail.Text=T("用试听复核，满意后再保存。","Check with the sample before saving.");
            },true);
            takeOffset.Name="CueTapApply";takeOffset.Visibility=Visibility.Collapsed;
            body.Children.Add(ToolPane.Label(T(
                "先点 4 次画面提示，再点 4 次声音提示。根据两组反应时间估算起点，仍请用试听核对。切换输出设备后，手动选择对应档位。",
                "Tap for 4 flashes and then 4 local voice cues. Reaction time affects the estimate. Verify by ear. Select a profile manually when changing outputs."),false));
            var panel=new StackPanel{Margin=new Thickness(6,4,6,6)};
            var diagnostics=new Expander{Name="CueDiagnostics",Header=T("本机时间记录","Local timing log"),
                Foreground=UiTheme.Get("Text"),Content=panel};
            body.Children.Add(diagnostics);
            trace=ToolPane.Check(panel,T("保留最近 60 条口令时间（退出软件即清空）","Keep the latest 60 cues until exit"),current.TimingHistory);
            trace.Name="CueTimingLog";
            panel.Children.Add(ToolPane.Label(T(
                "仅含本机时刻、口令编号和播放状态。拍点由动画帧估算。开始时间取播放器进度或系统朗读事件，不能代表耳机实际出声。缺少信号时显示 —。",
                "Local timestamps, cue IDs and status only. Beats are frame estimates. Start is the player or Windows speech event, not the time heard. Missing readings show —."),false));
            var tools=ToolPane.Row(panel);
            pane.Button(tools,T("刷新","Refresh"),ReadTimes,false).Name="CueLogRefresh";
            pane.Button(tools,T("清空记录","Clear log"),delegate{speech.Timings.Clear();ReadTimes();},false).Name="CueLogClear";
            records=new TextBox{Name="CueHistory",Height=136,IsReadOnly=true,FontSize=12,
                TextWrapping=TextWrapping.Wrap,AcceptsReturn=true,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,
                Background=UiTheme.Get("Field"),Foreground=UiTheme.Get("Text"),Padding=new Thickness(6)};
            panel.Children.Add(records);
            diagnostics.Expanded+=delegate{ReadTimes();};
        }
        void ReadTimes(){records.Text=speech.Timings.Read(en);records.ScrollToHome();}
        void ResetTaps()
        {
            test=null;waitTap=false;tap.Visibility=takeOffset.Visibility=Visibility.Collapsed;
            startTaps.Content=T("对拍校准","Tap test");
            beat.Foreground=UiTheme.Get("Text");beat.Background=null;
        }
        void StartTaps()
        {
            if(test!=null){Stop();return;}
            Stop();
            if(!allowed()){pane.Status.Text=T("请先开启跟练语音，处理到期提醒。","Enable coaching and dismiss reminders first.");return;}
            if(!SageVoiceAudio.OutputAvailable){pane.Status.Text=T("未检测到输出设备，可手动设置偏移。","No output device. You can adjust the slider manually.");return;}
            speech.Stop();test=new CueTapTest();attempt=0;
            tap.Visibility=Visibility.Visible;
            startTaps.Content=play.Content=T("停止","Stop");
            play.Visibility=Visibility.Collapsed;
            elapsed.Restart();clock.Start();tap.Focus();
            WaitForBeat();
        }
        bool Hearing{get{return test.Visual.Count>=CueTapTest.N;}}
        void WaitForBeat()
        {
            waitTap=false;scheduledAt=(int)elapsed.ElapsedMilliseconds+jitter.Next(820,1500);
            beat.Background=null;beat.Foreground=UiTheme.Get("Text");
            beat.Text=Hearing?T("听到口令就点","Listen, then tap"):T("等画面亮起","Wait for the flash");
            detail.Text=(Hearing?T("听声音  ","Audio  "):T("看画面  ","Visual  "))+
                ((Hearing?test.Heard.Count:test.Visual.Count)+1)+" / "+CueTapTest.N;
            position.Value=(test.Heard.Count+test.Visual.Count)/(2d*CueTapTest.N);
        }
        void TickTaps(int now)
        {
            if(!allowed()){Stop();return;}
            if(waitTap){
                if(now-shownAt>1200){
                    if(++attempt>=3){Stop();detail.Text=T("未收到足够拍点，请检查输出或稍后重试。","Not enough taps. Check output or retry.");return;}
                    WaitForBeat();
                }
                return;
            }
            if(now<scheduledAt)return;
            waitTap=true;shownAt=now;
            if(Hearing){
                var pref=local();pref.TimingHistory=trace.IsChecked==true;
                speech.SayGuide("coach-1",pref,1180,980,()=>test!=null&&clock.IsEnabled&&allowed(),0,0);
                if(!speech.InstructionActive){Stop();detail.Text=T("没有可播放的口令。请检查语音包与音频设备。","Could not play. Check the voice pack and audio output.");}
            }else{
                beat.Text=T("现在点","Tap now");beat.Foreground=UiTheme.Get("OnPrimary");beat.Background=UiTheme.Get("Primary");
            }
        }
        void Tap()
        {
            if(!waitTap||test==null||!allowed())return;
            if(!test.Add(Hearing,(int)elapsed.ElapsedMilliseconds-shownAt))return;
            speech.Stop();
            if(!test.Done){WaitForBeat();return;}
            bool ok=test.Suggest(out suggested),outside=test.OutsideRange;
            string actual=T("目测反应 ","Visual tap ")+test.VisualMedian+T(" 毫秒 · 听到后点击 "," ms · Audio tap ")+test.HeardMedian+
                T(" 毫秒（中位值，仅供复听）"," ms (medians only)")+"\n";
            Stop();
            if(!ok){detail.Text=T("拍点差异较大，请重试或手动调整。","Inconsistent taps. Try again or adjust manually.");return;}
            if(outside){
                beat.Text=T("估计值超出 ±300 毫秒","Estimate outside ±300 ms");
                detail.Text=actual+T("未更改设置。可用本地声音或大字幕，稍后再试。","No change. Try local playback or large captions.");
                return;
            }
            if(suggested==0&&offset.Value==0){
                beat.Text=T("可以保持 0 毫秒","Keep 0 ms");
                detail.Text=actual+T("拍点接近，无需微调。","Timing is close. No adjustment needed.");
                return;
            }
            beat.Text=(suggested<0?T("建议提前 ","Try earlier by "):suggested>0?T("建议延后 ","Try later by "):T("建议偏移 ","Suggested offset "))+Math.Abs(suggested)+" ms";
            detail.Text=actual+T("尚未更改。先试用，再试听。","No change yet. Try the value and listen.");
            takeOffset.Visibility=Visibility.Visible;
        }
    }
}
