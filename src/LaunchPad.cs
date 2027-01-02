// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        ToolPane finderPane, starterPane;

        // 退出或测试宿主释放时也触发各工具窗自己的 Closed 清理逻辑。
        void CloseWorkspaceTools()
        {
            ToolPane.CloseLinked(window,store.Log);
        }

        sealed class LocalShortcut
        {
            public string Key, Label, Detail, Search;
            public Action Go;
        }
        // 搜索索引只由静态入口构建。既不读取记录，也不保存搜索历史。
        void OpenFinder()
        {
            if (finderPane!=null) { ShowTool(finderPane,false); return; }
            var pane=finderPane=new ToolPane(window,L("设置中心 · 找功能","Settings & commands"),616,680);
            pane.View.Closed+=delegate {finderPane=null;};
            var search=pane.Field(pane.Body,L("搜索功能或设置","Search features or settings"),"",false);
            search.Name="FeatureSearch";search.MaxLength=80;
            AutomationProperties.SetName(search,L("搜索功能或设置","Search features or settings"));
            var groups=ToolPane.Row(pane.Body);
            var groupButtons=new List<Button>();int group=0;
            var list=new StackPanel();
            pane.Body.Children.Add(list);
            var all=new List<LocalShortcut>();
            Action<string,string,string,string,Action> add=(key,label,en,terms,go)=>{
                all.Add(new LocalShortcut{ Key=key, Label=L(label,en),
                    Search=label+" "+en+" "+terms, Go=go });
            };
            add("First","三步开始","Quick start","新手 今日 计划 入门 offline first timer plan focus 番茄",FirstSession);
            add("Labs","社区实验室","Community labs","实验功能 开启跟练 太极 八段锦 站桩 训练 运动 教练 柔光 gamma enable workouts beta exercise light",OpenCommunityLabs);
            add("Eyes","远眺提醒","Look away","护眼 休息 眼睛 20 20 20 careueyes 提示音 eye break vision",ShowEyeRestSettings);
            add("Light","森时柔光 · 实验","Forestime Light · Lab","森时调光 屏幕调光 调光工具 调亮度 调色温 屏幕亮度 护眼 亮度 色温 调光 Gamma 远程兼容 remote desktop 绘图 日夜 多屏 dimmer dimming display tint temperature brightness warmth remote color",OpenLight);
            add("World","社区异境","Community worlds","扩展 地图 导入 试游 世界 林间漫步 3d world addon map scene",WorldHelp);
            add("Break","休息与跟练","Breaks & exercise","休息设置 运动 训练 语音 放松 锻炼 休息优先 exercise coach sound",OpenBreakOptions);
            add("Notes","工作记录设置","Work records","计时 任务 补记 开关 计划 record task history",delegate{
                C<RadioButton>("NotesNav").IsChecked=true;
                if(showingIdeas){showingIdeas=false; UpdateNoteControls();}
                C<StackPanel>("RecordPreferences").Visibility=Visibility.Visible;UpdateSettingsCaption();
            });
            add("Model","AI 模型和密钥","AI model & key","mimo api key 小米 工作总结 连接 定时 复盘 report",delegate{OpenDayDigest(DateTime.Today);D<TabControl>("DigestTabs").SelectedIndex=2;});
            add("Privacy","隐私与数据范围","Privacy & sharing","数据 发送 预览 同步 日志 云端 分享 ai send privacy cloud backup",PrivacyLinks);
            add("LocalPrivacy","隐私与本地恢复","Privacy & local recovery","隐私中心 运动加密 训练快照 备份 演练 记录恢复 training archive privacy backup recovery",OpenPrivacyHub);
            add("Backup","备份与恢复","Backups & restore","迁移 本地 健康检查 预演 数据 recovery data health",OpenDataHealth);
            add("Sync","设备与同步","Devices & sync","坚果云 webdav nutstore 同步 冲突 交接 device cloud",OpenCloud);
            add("Mobile","手机清单与导出","Mobile & export","安卓 设备 移动 互通 回传 ios android iphone 按计划导出",delegate{GoPlanDay(DateTime.Today,null);PlanExport();});
            add("Plans","我的计划","My plans","今天 甘特图 新建 复盘 收工 时间 项目小径 gantt trail weekly",delegate{GoPlanDay(DateTime.Today,null);});
            add("Projects","项目管理","Projects","默认 标签 归档 project tag",OpenProjectManagerDialog);
            add("Diary","三行日志设置","Daily journal","三行日记 隐私 个人 diary journal settings",GoDiaryOptions);
            add("Alerts","提醒清单","Reminders","定时 独立 alarm alerts",OpenReminders);
            add("Ideas","随手记","Quick notes","便签 想法 sticky idea",OpenIdeaInbox);
            add("View","外观与语言","Style & language","中文 英文 English Chinese 深色 动效 迷你窗 外观设置 字体 颜色 dark theme motion",OpenAppearance);
            add("Motto","座右铭与轮播","Mini captions","迷你窗 背诵 文字 记忆 motto rotate mini",ShowMottoEditor);
            add("Guide","使用指南","Offline guide","新手 教程 帮助 f1 help",OpenGuide);
            if(coachHost.TrainingEnabled)add("Training","独立训练","Training","锻炼 休息 跟练 课程 自定义 多组 运动 太极 站桩 八段锦 弹力带 workout exercise coach routine",OpenTraining);
            if(coachHost.TrainingEnabled){
                add("ActivityHistory","运动档案与锻炼日历","Exercise journal","训练记录 运动日历 activity exercise calendar",OpenActivityPage);
                add("TrainingTransfer","手机训练互通","Phone workouts","训练清单 运动回传 活动档案 运动摘要 导入手机 导出手机 mobile import training",OpenTrainingTransfer);
                add("TrainingCards","文字动作卡","Movement cards","跟练 运动动作 文字指引 离线 口令 exercises offline",OpenMovementCards);
                add("ActivityVista","林间小景","Forest keepsakes","运动 纪念 叶签 小石 涟漪 activity mementos",delegate{OpenActivityVista(DateTime.Today);});
                add("ActivityCoach","AI 私人教练","AI personal coach","运动计划 训练安排 training workout",delegate{OpenPersonalCoach(DateTime.Today);});
                add("ActivityReview","运动周复盘","Exercise review","训练复盘 AI 证据 weekly review",delegate{OpenActivityReview(DateTime.Today);});
            }

            all.Single(x=>x.Key=="First").Detail=L("写下今天的一件事，选好时长，开始专注。","Name a task, choose a duration and start offline.");
            all.Single(x=>x.Key=="Labs").Detail=L("实验功能  /  跟练、AI 教练和屏幕柔光","Experimental workouts, AI coaching and display light");
            all.Single(x=>x.Key=="Eyes").Detail=L("休息设置  /  间隔、时长与静音","Breaks  /  Interval, duration and sound");
            all.Single(x=>x.Key=="Light").Detail=L("亮度、色温与远程窗口  /  先在面板中预览","Brightness, warmth & remote windows  /  Preview first");
            all.Single(x=>x.Key=="World").Detail=L("林间漫步  /  绘卷  /  穿越异境","Forest walk  /  Map  /  Portals");
            add("Sounds","专注声景与免打扰","Focus sounds & quiet time","声音 雨声 会议 全屏 提醒 音量 环境 白噪音 quiet volume audio",OpenSoundDesk);
            add("Voice","语音提醒与鼓励","Voice & encouragement","跟练 口令 语音包 训练 节拍 休息 离线 coach voice speech",OpenSpeechOptions);
            add("Tour","一分钟导览","One-minute tour","新手 教程 指南 入门 60 guide",ShowWelcome);
            var frequent=new List<LocalShortcut>();
            Action<string,string,string,string,Action> command=(id,zh,en,terms,act)=>frequent.Add(new LocalShortcut{Key=id,Label=L(zh,en),Search=zh+" "+en+" "+terms,Go=act});
            command("Focus25","开始 25 分钟","Start 25 minutes","25分钟 计时 番茄 开工 focus timer",QuickFocus);
            command("Rain","播放雨声","Play rain","开雨声 白噪音 声景 rain",PlayRain);
            command("Dark",UiTheme.IsDark?"切换到晨雾绿":"切换到夜间森林",UiTheme.IsDark?"Use morning theme":"Use night theme","深色 夜间 日间 切换深色 dark light theme",()=>ApplyTheme(UiTheme.IsDark?0:UiTheme.NightThemeIndex));
            command("Quiet",MeetingQuiet?"结束免打扰":"安静 1 小时",MeetingQuiet?"Resume alerts":"Quiet for an hour","安静1小时 暂停提醒 会议免打扰 silent meeting quiet",ToggleMeetingQuiet);
            command("Today","写三行日志","Write today's journal","今天 日记 日志 gratitude diary",()=>OpenDiaryLibrary(LocalFiles.Day(DateTime.Today)));
            command("Review","今日收工复盘","Review today","收工 总结 日报 today",()=>OpenReflection(PlanScale.Day,DateTime.Today));
            command("Week","本周复盘","Review this week","周总结 周报 weekly",()=>OpenReflection(PlanScale.Week,DateTime.Today));
            command("Letters","纸飞机来信","Paper plane letters","纸飞机 来信 寄给明天 未来 letter mailbox",OpenPaperPlaneInbox);
            all.InsertRange(1,frequent);
            var indexes=new[]{new string[0],new[]{"First","Focus25","Eyes","Break","Alerts","Notes","Quiet"},
               new[]{"Sounds","Rain","Labs","Light","View","Motto","Dark","World"},new[]{"Labs","Voice","Training","ActivityHistory","ActivityCoach","ActivityReview","TrainingTransfer","TrainingCards"},
               new[]{"Plans","Projects","Model","Today","Review","Week","Diary","Letters"},new[]{"LocalPrivacy","Privacy","Backup","Sync","Mobile"}};
            var tabs=LanguageEnglish?new[]{"All","Focus","Sound & display","Training","Plans & AI","Data"}:
                new[]{"全部","计时与休息","声音与显示","运动","计划与 AI","资料与隐私"};
            Action refresh=delegate{
                list.Children.Clear();
                var words=search.Text.Split((char[])null,StringSplitOptions.RemoveEmptyEntries);
                foreach(var filter in groupButtons){
                    bool picked=(int)filter.Tag==group;
                    filter.Style=(Style)window.FindResource(picked?"PrimaryButton":"SoftButton");
                    AutomationProperties.SetItemStatus(filter,picked?L("已选","Selected"):"");
                }
                var matches=all.Where(v=>(group==0||indexes[group].Contains(v.Key))&&words.All(w=>v.Search.IndexOf(w,StringComparison.OrdinalIgnoreCase)>=0));
                if(words.Length>0)matches=matches.OrderBy(v=>v.Label.IndexOf(search.Text.Trim(),StringComparison.OrdinalIgnoreCase)<0?1:0);
                foreach(var choice in matches){
                    var nav=choice;
                    var line=new DockPanel{LastChildFill=true};
                    var more=ToolPane.Label(frequent.Contains(nav)?"↵":"›",false);more.FontSize=18;more.VerticalAlignment=VerticalAlignment.Center;
                    more.Margin=new Thickness(8,0,0,0);DockPanel.SetDock(more,Dock.Right);line.Children.Add(more);
                    var content=new StackPanel();
                    var name=ToolPane.Label(nav.Label,true);name.Margin=new Thickness(0,1,0,1);content.Children.Add(name);
                    if(nav.Detail!=null){ var detail=ToolPane.Label(nav.Detail,false);detail.Margin=new Thickness(0,2,0,1);content.Children.Add(detail); }
                    line.Children.Add(content);
                    var b=new Button {Name="Find"+nav.Key,Style=(Style)window.FindResource("FeatureRow"),Content=line,
                        HorizontalAlignment=HorizontalAlignment.Stretch, HorizontalContentAlignment=HorizontalAlignment.Stretch,
                        Margin=new Thickness(0,4,0,0), Padding=new Thickness(13,8,13,8)};
                    AutomationProperties.SetName(b,nav.Label);
                    b.Click+=delegate{pane.View.Close();nav.Go();};
                    list.Children.Add(b);
                }
                if(list.Children.Count==0) list.Children.Add(ToolPane.Label(L("换个关键词，比如「休息」「备份」或「手机」。","Try “break”, “backup” or “mobile”."),false));
                var parent=list.Parent as FrameworkElement;
                if(parent!=null) {var scroller=parent.Parent as ScrollViewer;if(scroller!=null)scroller.ScrollToTop();}
            };
            for(int i=0;i<tabs.Length;i++){
                int idx=i;
                var tab=pane.Button(groups,tabs[i],delegate{group=idx;refresh();},false);
                tab.Name="Section"+i;tab.Tag=i;tab.Padding=new Thickness(9,6,9,6);tab.FontSize=12;
                groupButtons.Add(tab);
            }
            list.PreviewKeyDown+=delegate(object sender,KeyEventArgs e){
                if(Keyboard.Modifiers!=ModifierKeys.None)return;
                var items=list.Children.OfType<Button>().ToList();
                var index=items.FindIndex(v=>v.IsKeyboardFocusWithin);
                if(index<0)return;
                int dest=index;
                if(e.Key==Key.Up)dest--;else if(e.Key==Key.Down)dest++;
                else if(e.Key==Key.Home)dest=0;else if(e.Key==Key.End)dest=items.Count-1;
                else if(e.Key==Key.Enter){
                    e.Handled=true;
                    if(!e.IsRepeat)items[index].RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
                    return;
                }else return;
                e.Handled=true;
                if(dest<0){search.Focus();search.CaretIndex=search.Text.Length;}
                else {var to=items[Math.Min(dest,items.Count-1)];to.Focus();to.BringIntoView();}
            };
            search.TextChanged+=delegate{group=0;refresh();};
            search.KeyDown+=delegate(object sender, KeyEventArgs e){
                var btn=list.Children.OfType<Button>().FirstOrDefault();
                if(btn!=null && (e.Key==Key.Down||e.Key==Key.Up)){
                    if(e.Key==Key.Up)btn=list.Children.OfType<Button>().Last();
                    btn.Focus();btn.BringIntoView();e.Handled=true;
                }
                if(btn!=null && !e.IsRepeat && e.Key==Key.Enter && search.Text.Trim().Length>0){
                    e.Handled=true;btn.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));
                }
            };
            pane.Button(pane.Actions,L("清空搜索","Clear"),delegate{group=0;search.Clear();refresh();search.Focus();},false);
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
            pane.Status.Text=L("↑↓ 选择   Enter 打开或执行   Esc 返回   ·   只搜功能","↑↓ Select   Enter Run   Esc Back  ·  Features only");
            refresh(); PlanPane(pane);
            if(pane.View.IsVisible) search.Focus();
        }

        void QuickFocus()
        {
            if(PlanBusy||engine.IsActive||engine.HasInterruptedWork||settings.PendingReminder||
                engine.State==RunState.Completed||training!=null||settings.NextWork!=null||
                !String.IsNullOrWhiteSpace(settings.DraftTaskName)||!String.IsNullOrWhiteSpace(Notes.DraftPlan))
            {
                var ask=new ToolPane(window,L("已有计时或草稿","Your existing timer or draft"),440,342);
                ask.Body.Children.Add(ToolPane.Label(L("已保留原安排。请在计时页核对当前内容。","Your existing setup is unchanged. Review it on the timer page."),false));
                ask.Button(ask.Actions,L("查看计时","View timer"),delegate{ask.View.Close();C<RadioButton>("TimerNav").IsChecked=true;},true);
                ask.Button(ask.Actions,L("返回","Back"),ask.View.Close,false);
                EnableDialogEscapeClose(ask);ShowTool(ask,false);return;
            }
            C<RadioButton>("TimerNav").IsChecked=true;
            SwitchMode(TimerMode.Countdown);
            SetDurationBoxes(1500000);DraftChanged();PrimaryAction();
        }

        void GoDiaryOptions()
        {
            C<RadioButton>("DiaryNav").IsChecked=true;
            C<WrapPanel>("DiaryOptions").Visibility=Visibility.Visible;
            C<StackPanel>("DiaryExportPanel").Visibility=Visibility.Collapsed;
        }

        void WorldHelp()
        {
            var p=new ToolPane(window,L("社区异境","Community worlds"),480,375);
            p.Body.Children.Add(ToolPane.Label(L("先试游，再决定是否安装","Explore before installing"),true));
            p.Body.Children.Add(ToolPane.Label(L("打开林间漫步，进入「绘卷 → 穿越异境」。选择「试游示例」，或导入本机的 JSON 文件，先核对来源与占用。","Open Forest walk and choose the portal on the map. Try the sample or preview a local JSON file and check its source and size."),false));
            p.Body.Children.Add(ToolPane.Label(L("只接受内置构件和材质。来源由作者填写，请自行核对。试游不会增加工作时长或树木。","Only built-in pieces and materials are allowed. Author details are self-reported. Visits add no work time or trees."),false));
            p.Button(p.Actions,L("打开林间漫步","Open forest walk"),delegate{p.View.Close();OpenWalk(false);},true).Name="WalkToWorld";
            p.Button(p.Actions,L("返回","Back"),delegate{p.View.Close();OpenFinder();},false);
            PlanPane(p);
        }

        void PrivacyLinks()
        {
            var p=new ToolPane(window,L("隐私与数据范围","Privacy & sharing"),496,487);
            Action<string,string,Action> row=(label,note,go)=>{
                p.Button(p.Body,label,delegate{p.View.Close();go();},false);
                var txt=ToolPane.Label(note,false);txt.Margin=new Thickness(3,1,3,10);p.Body.Children.Add(txt);
            };
            row(L("三行日志","Daily journal"),L("同步日志和纳入 AI 总结分别设置。","Sync and AI inclusion are separate choices."),GoDiaryOptions);
            row(L("AI 发送预览","AI preview"),L("只看发送范围。打开预览不会发起生成请求。","Check selected data before sending. This does not run a report."),delegate{OpenDayDigest(DateTime.Today);D<TabControl>("DigestTabs").SelectedIndex=1;});
            row(L("设备与同步","Devices & sync"),L("查看坚果云的数据范围及冲突记录。","Review Nutstore sharing and conflict history."),OpenCloud);
            row(L("备份与恢复","Backups & restore"),L("个人备份和手机清单是明文文件，请妥善保管。","Backups and mobile lists are unencrypted. Store them privately."),OpenDataHealth);
            p.Button(p.Actions,L("返回","Back"),delegate{p.View.Close();OpenFinder();},false);
            PlanPane(p);
        }

        void FirstSession()
        {
            if(starterPane!=null){ShowTool(starterPane,false);return;}
            var p=starterPane=new ToolPane(window,L("三步开始","Quick start"),478,462);
            p.View.Closed+=delegate{starterPane=null;};
            var label=L("01   今天想完成什么？","01   What will you work on?");
            var name=p.Field(p.Body,label,"",false);
            name.Name="StarterName";name.MaxLength=TaskNotebook.NameLimit;
            name.TextChanged+=delegate{if(!String.IsNullOrWhiteSpace(name.Text))p.Status.Text="";};
            AutomationProperties.SetName(name,label);
            p.Body.Children.Add(ToolPane.Label(L("例如，读完一章，写下两条心得。","For example, read one chapter and take two notes."),false));
            p.Body.Children.Add(ToolPane.Label(L("02   这一轮留多少时间？","02   How much time do you have?"),true));
            var duration=ToolPane.Row(p.Body);
            var buttons=new List<Button>();
            int minutes=25;
            Action select=delegate{
                foreach(var b in buttons){
                    bool picked=(int)b.Tag==minutes;
                    b.Style=(Style)window.FindResource(picked?"PrimaryButton":"SoftButton");
                    AutomationProperties.SetItemStatus(b,picked?L("已选","Selected"):"");
                }
            };
            foreach(int choice in new[]{5,15,25,45}){
                int m=choice;
                var b=p.Button(duration,m+L(" 分钟"," min"),delegate{minutes=m;select();},false);
                b.Name="StarterTime"+m;b.Tag=m;buttons.Add(b);
            }
            select();
            p.Body.Children.Add(ToolPane.Label(L("03   开始这一轮","03   Start your session"),true));
            p.Body.Children.Add(ToolPane.Label(L("会新增一项今日计划。结束后可在工作记录里补记，在我的计划中查看进度。无需账号或 API。","Creates a plan for today. Add notes in Work records and review progress in My plans. No account or API needed."),false));
            if(!Notes.Enabled)p.Body.Children.Add(ToolPane.Label(L("开始前会询问是否启用工作记录。","You will be asked before work records are enabled."),false));
            var whenBusy=L("当前有计时或待处理提醒，请先仅保存计划。","Timer or reminder active. Save the plan for later.");
            bool committed=false;
            Action<bool> commit=run=>{
                if(committed)return;
                string text=name.Text.Trim();
                if(text.Length==0){p.Status.Text=L("先写下想做的一件事。","Enter a task first.");name.Focus();return;}
                if(run&&(PlanBusy||engine.IsBreak||engine.IsActive)){p.Status.Text=whenBusy;return;}
                var day=DateTime.Today;
                var plan=new ScheduledPlan{Title=text,Scale=PlanScale.Day, Category=Math.Max(0,work.Category),SessionMinutes=minutes,
                    ProjectId=Projects.ActiveDefaultProjectId(LocalFiles.Day(day))};
                plan.Schedule(day,day);
                if(!plan.Valid()){p.Status.Text=L("请检查名称与时长。","Check name and duration.");return;}
                committed=true;settings.Planner.Put(plan);
                if(!Save(store.Save)){
                    settings.Planner.Items.Remove(plan.Id);committed=false;
                    p.Status.Text=L("写入失败，请检查本机目录后重试。","Could not save. Check local storage and retry.");return;
                }
                p.View.Close();LocatePlan(plan);
                undoPlan=null;
                PlanNotice(L("已加入今天的计划","Added to today’s plans"));
                if(run)LaunchPlan(plan,false);
            };
            var go=p.Button(p.Actions,L("保存并开始","Save & start"),delegate{commit(true);},true);
            go.Name="StarterLaunch";
            p.Button(p.Actions,L("仅保存","Save only"),delegate{commit(false);},false).Name="StarterSave";
            p.Button(p.Actions,L("取消","Cancel"),p.View.Close,false);
            if(PlanBusy||engine.IsBreak||engine.IsActive)p.Status.Text=whenBusy;
            PlanPane(p);if(p.View.IsVisible)name.Focus();
        }
    }
}
