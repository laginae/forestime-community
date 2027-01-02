// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.Serialization;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;

namespace Forestime
{
    // 在创建计时器、托盘及任何自动任务之前完成恢复选择，避免只读预览触发其他业务写入。
    internal static class StartupRecovery
    {
        internal static SavedState Open(StateStore store)
        {
            for (;;)
            {
                var state=store.Load();
                if (!store.WriteBlocked) return state;
                if (Create(store).ShowDialog()!=true) return null;
            }
        }

        internal static Window Create(StateStore store)
        {
            bool en=false;
            try
            {
                string lang=Path.Combine(store.DirectoryPath,"interface-language.txt");
                DataTransfer.RegularPath(lang);
                en=File.Exists(lang) && new FileInfo(lang).Length<32 && File.ReadAllText(lang).Trim()=="en";
            }
            catch(Exception) { en=false; }
            Func<string,string,string> tr=(zh,english)=>en?english:zh;
            Func<string,Brush> color=s=>new SolidColorBrush((Color)ColorConverter.ConvertFromString(s));
            var bounds=SystemParameters.WorkArea;
            var win=new Window {
                Title=tr("森时 · 保护本机记录","Forestime · Protect local records"),
                Width=Math.Min(618,bounds.Width-24),Height=Math.Min(648,bounds.Height-24),
                WindowStartupLocation=WindowStartupLocation.CenterScreen,
                FontFamily=new FontFamily("Microsoft YaHei UI"),FontSize=14,Background=color("#F4F6EF")
            };
            var body=new StackPanel {Margin=new Thickness(26,22,26,18)};
            win.Content=new ScrollViewer{Background=win.Background,Content=body,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
            Func<string,int,TextBlock> line=(s,size)=>{
                var label=new TextBlock{Text=s,FontSize=size,FontWeight=size>=16?FontWeights.SemiBold:FontWeights.Normal,
                    Foreground=color("#284E42"),TextWrapping=TextWrapping.Wrap,Margin=new Thickness(0,0,0,9)};
                body.Children.Add(label);return label;
            };
            Func<Panel,string,string,Button> button=(host,name,s)=>{
                var control=new Button{Name=name,Content=s,Padding=new Thickness(11,7,11,7),Foreground=color("#244737"),
                    Background=color("#FCFDF9"),BorderBrush=color("#BCCDB7"),BorderThickness=new Thickness(1),
                    Margin=new Thickness(0,3,9,4),MinHeight=34};
                var outline=new FrameworkElementFactory(typeof(Border));
                outline.SetValue(Border.CornerRadiusProperty,new CornerRadius(9));
                outline.SetValue(Border.BackgroundProperty,new TemplateBindingExtension(Control.BackgroundProperty));
                outline.SetValue(Border.BorderBrushProperty,new TemplateBindingExtension(Control.BorderBrushProperty));
                outline.SetValue(Border.BorderThicknessProperty,new TemplateBindingExtension(Control.BorderThicknessProperty));
                outline.SetValue(Border.PaddingProperty,new TemplateBindingExtension(Control.PaddingProperty));
                var content=new FrameworkElementFactory(typeof(ContentPresenter));
                content.SetValue(ContentPresenter.HorizontalAlignmentProperty,HorizontalAlignment.Center);
                content.SetValue(ContentPresenter.VerticalAlignmentProperty,VerticalAlignment.Center);
                outline.AppendChild(content);
                control.Template=new ControlTemplate(typeof(Button)){VisualTree=outline};
                control.MouseEnter+=delegate{if(control.IsEnabled)control.BorderBrush=color("#45775B");};
                control.MouseLeave+=delegate{control.BorderBrush=color("#BCCDB7");};
                host.Children.Add(control);return control;
            };
            line(tr("只读保护","Read-only protection"),23);
            line(tr(store.LastError,store.CanChooseCopy?
                "The main file is missing or could not be validated. Original files are protected.":
                "The main file is in use, cannot be read safely, or requires a different version. Retry when available."),14);
            line(tr("未启动计时、自动保存和联网任务。可先解除文件占用，再读取原件。","Timers, automatic saves and online jobs are paused. Release any file locks before retrying."),13);
            var top=new WrapPanel();body.Children.Add(top);
            var retry=button(top,"RetryOriginal",tr("重新读取原件","Retry original"));
            retry.Click+=delegate{win.DialogResult=true;};
            var quit=button(top,"LeaveProtected",tr("退出并保留文件","Exit without changes"));
            quit.IsCancel=true;
            if(store.Partial!=null)
            {
                line(tr("原件中可读的部分","Readable records in the original"),16).Margin=new Thickness(0,15,0,7);
                line(Counts(store.Partial,en),13);
                var readable=store.Partial.Planner.Items.Values.Select(x=>x.Title)
                    .Concat(store.Partial.Notebook.Entries.Select(x=>x.TaskName))
                    .Concat(store.Partial.Ideas.Entries.Select(x=>x.Text)).Where(x=>!String.IsNullOrWhiteSpace(x)).Take(100);
                var preview=new TextBox{Name="ReadableItems",IsReadOnly=true,Text=String.Join(Environment.NewLine,readable),
                    VerticalScrollBarVisibility=ScrollBarVisibility.Auto,MaxHeight=84,TextWrapping=TextWrapping.Wrap,Padding=new Thickness(6)};
                if(preview.Text.Length>0)body.Children.Add(preview);
            }
            if(store.CanChooseCopy)
            {
                line(tr("可用的恢复副本","Recovery copy"),16).Margin=new Thickness(0,16,0,6);
                var card=new TextBlock{Name="RecoverySummary",FontSize=13,TextWrapping=TextWrapping.Wrap,LineHeight=22,Foreground=color("#255344")};
                body.Children.Add(new Border{Child=card,Background=color("#E5EDE1"),CornerRadius=new CornerRadius(9),Padding=new Thickness(13,9,13,9)});
                var buttons=new WrapPanel{Margin=new Thickness(0,4,0,6)};body.Children.Add(buttons);
                var browse=button(buttons,"BrowseRecovery",tr("选择备份或加密包…","Choose backup or .ftsafe…"));
                line(tr("本次只恢复主数据。三行日志、林地布置和运动档案保持不变。原件与副本另存至 recovery-copies。计时不会续跑，自动同步和 AI 自动总结保持关闭。",
                    "Only the main records will be restored. Journal, home and training files stay unchanged. Originals are kept in recovery-copies. Active timers, automatic sync and AI reports will not resume."),13);
                var consent=new CheckBox{Name="AcceptRecovery",Content=tr("已核对副本，同意用它恢复本机主数据","I checked the copy and agree to restore these records"),Foreground=color("#29483F"),Margin=new Thickness(0,5,0,8)};
                body.Children.Add(consent);
                var apply=button(body,"RestoreLocalCopy",tr("恢复主数据并进入森时","Restore and open Forestime"));
                apply.FontWeight=FontWeights.SemiBold;
                Action updateColor=()=>{
                    apply.Foreground=apply.IsEnabled?Brushes.White:color("#4F675B");
                    apply.Background=color(apply.IsEnabled?"#35694F":"#DFE7DE");
                };
                apply.IsEnabledChanged+=delegate{updateColor();};
                var error=line("",13);error.Foreground=color("#934323");
                Action refresh=()=>{
                    var item=store.Candidate;
                    card.Text=item==null?tr("没有找到可校验的自动备份。可选择之前导出的文件。","No verified automatic backup. Choose an earlier export."):
                        Path.GetFileName(store.CandidateFile)+"   ·   "+(en?store.CandidateStamp.Replace("棵树","trees").Replace("小时","h"):store.CandidateStamp)+Environment.NewLine+Counts(item,en);
                    apply.IsEnabled=false;consent.IsChecked=false;consent.IsEnabled=item!=null;updateColor();
                };
                consent.Checked+=delegate{apply.IsEnabled=store.Candidate!=null;};
                consent.Unchecked+=delegate{apply.IsEnabled=false;};
                refresh();
                var unlockRow=new StackPanel{Visibility=Visibility.Collapsed,Margin=new Thickness(0,0,0,9)};
                body.Children.Insert(body.Children.IndexOf(buttons)+1,unlockRow);
                var unlockTitle=new TextBlock{TextWrapping=TextWrapping.Wrap,Foreground=color("#284E42")};
                unlockRow.Children.Add(unlockTitle);
                var password=new PasswordBox{Name="RescuePassword",Height=32,MaxLength=256,Padding=new Thickness(7,3,7,3),Margin=new Thickness(0,5,0,4)};
                System.Windows.Automation.AutomationProperties.SetName(password,tr("迁移密码","Transfer password"));
                unlockRow.Children.Add(password);
                var unlock=button(unlockRow,"UnlockRecovery",tr("解密工作备份并核对","Unlock work backup"));
                string source=null;
                bool closed=false;
                win.Closed+=delegate{closed=true;password.Clear();};
                Action<string> explain=msg=>{error.Text=msg;refresh();};
                if(store.CanRescue){
                    var affected=store.AffectedItems();
                    string info=tr("可抢救未损坏的主库记录。隔离计划 ","Readable primary records. Excluded plans ")+
                        store.InvalidPlans.Length+tr(" 项，仍需核对的关联 "," · Links to review ")+affected.Length;
                    if(affected.Length>0)info+="\n"+String.Join(" · ",affected.Take(5));
                    var note=new TextBlock{Name="RescueImpact",Text=info+"\n"+tr(
                        "另存会在 recovery-copies 中保留明文副本和隔离清单。待核对的关联保留原编号，不自动完成。核对并确认前原件不变。",
                        "Saves a readable copy and isolation list in recovery-copies. Links keep their original IDs. No replacement until confirmed."),
                        FontSize=13,TextWrapping=TextWrapping.Wrap,Foreground=color("#765923"),Margin=new Thickness(0,6,0,6)};
                    body.Children.Insert(body.Children.IndexOf(buttons),new Border{
                        Background=color("#FCF4DF"),CornerRadius=new CornerRadius(9),
                        Padding=new Thickness(12,3,12,3),Margin=new Thickness(0,6,0,3),Child=note});
                    var rescue=button(buttons,"SaveReadable",tr("另存可读资料并预览","Save readable copy"));
                    rescue.Click+=delegate{
                        password.Clear();unlockRow.Visibility=Visibility.Collapsed;
                        try{
                            string file=store.StageReadable();
                            explain(tr("已另存并回读验证，尚未替换。\n","Verified copy saved. Original unchanged.\n")+file);
                        }catch{store.Candidate=null;explain(tr("未能另存，原件不变。请检查磁盘、权限与文件版本。","Could not save a verified copy. Check disk, permissions and version."));}
                    };
                }
                unlock.Click+=async delegate{
                    if(!unlock.IsEnabled||source==null)return;
                    byte[] secret=null;
                    unlock.IsEnabled=buttons.IsEnabled=false;
                    try{
                        secret=DesktopController.TransferPassword(password);
                        password.Clear();store.Candidate=null;
                        error.Text=tr("正在本机解密并校验…","Decrypting and verifying locally…");
                        string file=source;
                        string digest=store.BeginEncrypted(file);
                        var info=await Task.Run(()=>InspectWork(file,secret));
                        if(closed)return;
                        store.SelectEncrypted(file,digest,info);
                        unlockRow.Visibility=Visibility.Collapsed;
                        explain(tr("已核对工作包。仅恢复主库，独立日志和林地如有需要可在重启后另行导入。","Work copy verified. Only primary records will be restored here. Additional journal and home data can be imported after restart."));
                    }catch{
                        if(!closed){store.Candidate=null;explain(tr("请核对密码、文件完整性及版本。此处只接受工作备份，未替换原件。","Check password, integrity and version. Only work backups are supported here. No changes."));}
                    }finally{
                        PortableArchive.Wipe(secret);
                        if(!closed){password.Clear();unlock.IsEnabled=buttons.IsEnabled=true;}
                    }
                };
                browse.Click+=delegate{
                    var pick=new Microsoft.Win32.OpenFileDialog {Filter=tr("森时备份","Forestime backups")+"|*.ftsafe;*.zip;*.json;*.bak"};
                    if(pick.ShowDialog(win)!=true)return;
                    error.Text="";store.Candidate=null;password.Clear();refresh();
                    source=pick.FileName;
                    if(source.EndsWith(".ftsafe",StringComparison.OrdinalIgnoreCase)){
                        unlockTitle.Text=tr("输入迁移密码  ·  ","Transfer password  ·  ")+Path.GetFileName(source);
                        unlockRow.Visibility=Visibility.Visible;password.Focus();password.BringIntoView();return;
                    }
                    unlockRow.Visibility=Visibility.Collapsed;
                    try{store.SelectCopy(pick.FileName,true);}
                    catch(Exception){store.Candidate=null;error.Text=tr("无法校验这个文件，请另选完整的迁移包或主数据。","Could not verify this backup. Please select a valid file.");}
                    refresh();
                };
                apply.Click+=delegate{
                    if(consent.IsChecked!=true || store.Candidate==null)return;
                    try{store.RestoreSelected();win.DialogResult=true;}
                    catch(Exception ex)
                    {
                        error.Text=tr("恢复未完成，请检查文件后重新读取。"+ex.Message,"Recovery did not finish. Check the files, then retry the original.");
                        consent.IsChecked=false;consent.IsEnabled=false;apply.IsEnabled=false;
                    }
                };
            }
            return win;
        }
        internal static BackupPreview InspectWork(string file,byte[] password)
        {
            byte[] raw=null;
            try{
                raw=PortableArchive.Open(file,password);
                if(raw.Length<2||raw[0]!='P'||raw[1]!='K')throw new InvalidDataException();
                return DataTransfer.InspectPortable(raw);
            }finally{PortableArchive.Wipe(raw);}
        }
        static string Counts(SavedState state, bool en)
        {
            if(en)return state.Planner.Items.Count+(state.Planner.Items.Count==1?" plan":" plans")+"   ·   "+state.Notebook.Entries.Count+(state.Notebook.Entries.Count==1?" task":" tasks")+"   ·   "+state.Ideas.Entries.Count+(state.Ideas.Entries.Count==1?" idea":" ideas");
            return state.Planner.Items.Count+" 项计划   ·   "+state.Notebook.Entries.Count+
                " 条工作记录   ·   "+state.Ideas.Entries.Count+" 条随手记";
        }
    }

    public sealed partial class DesktopController
    {
        [DataContract]
        sealed class ChoiceReceipt
        {
            [DataMember] public string Key, Account, Generation, Directory, Digest, After;
            [DataMember(EmitDefaultValue=false)] public long When;
            [DataMember(EmitDefaultValue=false)] public int Mode;
            [DataMember(EmitDefaultValue=false)] public string Profile;
        }
        string ChoiceReceiptPath {get{return Path.Combine(store.DirectoryPath,"sync-choice.protected");}}
        static string[] ChoiceKeys(string key)
        {
            if(!key.StartsWith("scope/",StringComparison.Ordinal))return new[]{key};
            string report=key.Substring(6);
            return new[]{"report/"+report,"diaryReport/"+report};
        }
        bool ChoicePermitted(string key)
        {
            return !String.IsNullOrEmpty(key)&&
                (settings.ShareDiary||!CloudData.Private(key)&&!key.StartsWith("scope/",StringComparison.Ordinal))&&
                (settings.SyncPlanner||!key.StartsWith("scheduled/",StringComparison.Ordinal));
        }
        string ChoiceStamp(string key,Dictionary<string,string> current=null)
        {
            if(!ChoicePermitted(key))return "";
            var rows=current??CloudData.Capture(settings,diary,settings.ShareDiary);
            var hashes=new List<string>();
            foreach(var name in ChoiceKeys(key)){
                string value;rows.TryGetValue(name,out value);
                hashes.Add(CloudReplica.Fingerprint(value));
                List<CloudRevision> heads;
                hashes.Add(settings.Cloud.Replica.Rows.TryGetValue(name,out heads)?LocalFiles.Hash(LocalFiles.Json(heads)):"-");
            }
            return LocalFiles.Hash(String.Join("|",hashes));
        }
        string CurrentChoiceText(string key)
        {
            if(!ChoicePermitted(key))return "";
            var rows=CloudData.Capture(settings,diary,settings.ShareDiary);
            foreach(var name in ChoiceKeys(key)){
                string value;
                if(rows.TryGetValue(name,out value))return CloudData.Describe(name,value,LanguageEnglish);
            }
            return CareText("本机没有此记录。","Not present on this device.");
        }

        void ResolveCloudVersion(string key,CloudRevision chosen,bool keepReceipt)
        {
            ResolveCloudRecord(key,chosen,keepReceipt,0);
        }
        void ResolveCloudRecord(string key,CloudRevision chosen,bool keepReceipt,int mode)
        {
            if(cloudJob!=null||!ChoicePermitted(key)||chosen==null||!ChoiceKeys(key).Contains(chosen.Key)||
                !String.IsNullOrEmpty(settings.Cloud.PendingDiary))
                throw new IOException(CareText("同步范围已变化或仍有操作正在进行。","Sync scope changed or a commit is in progress."));
            if((key.StartsWith("note/",StringComparison.Ordinal)&&Notes.Active!=null&&Notes.Active.Id==key.Substring(5))||
                (digestRequest!=null&&ChoiceKeys(key).Any(n=>n.EndsWith("/"+activePeriod.Key,StringComparison.Ordinal))))
                throw new IOException(CareText("请等本轮任务或报告完成。","Wait for the active session or report."));
            CloudData.Validate(chosen,chosen.Writer,CloudData.Private(chosen.Key));
            var snapshot=BackupForSync(true);
            var c=settings.Cloud;
            var local=CloudData.Capture(settings,diary,settings.ShareDiary);
            var preview=LocalFiles.Parse<SavedState>(LocalFiles.Json(settings));
            var stagedDiary=LocalFiles.Parse<DiaryBook>(LocalFiles.Json(diary));
            var replica=preview.Cloud.Replica;
            var affected=replica.Resolve(key,chosen,deviceId);
            var generating=digestRequest==null?null:activePeriod.Key;
            CloudData.Apply(preview,stagedDiary,replica,local,settings.ShareDiary,generating,affected);
            if(key.StartsWith("scheduled/",StringComparison.Ordinal)&&chosen.Value!=null){
                var scheduled=preview.Planner.Find(key.Substring(10));
                if(scheduled!=null&&preview.Planner.Cycle(scheduled))throw new IOException(L("此选择会产生循环依赖，请先调整计划。","This choice creates a dependency cycle."));
            }
            var projected=new WorkStatistics(preview.Work,TimeZoneInfo.Local);
            preview.Notebook.Normalize(engine);preview.Ideas.Normalize();
            var unresolved=new HashSet<string>(replica.Conflicts(settings.ShareDiary));
            projected.RecoverLegacyTasks(preview.Notebook,null,unresolved);
            if(!unresolved.Contains("pref/mottos"))preview.CorrectStoredReadings();
            var stagedValues=CloudData.Capture(preview,stagedDiary,settings.ShareDiary);
            CloudData.Remember(replica,stagedValues,settings.ShareDiary,affected,settings.SyncPlanner);
            preview.Cloud.PendingPublish=true;
            bool journalChanged=key.StartsWith("diary/",StringComparison.Ordinal);
            if(journalChanged){
                if(diaryBroken)throw new IOException(CareText("日志暂不可写。","Journal unavailable."));
                preview.Cloud.PendingDiary=Guid.NewGuid().ToString("N");
                LocalFiles.Write(StagedDiary(preview.Cloud.PendingDiary),stagedDiary);
            }
            if(!store.Save(preview))throw new IOException(CareText("未能保存本机文件，请检查磁盘。","Check free space and access to local files."));
            if(CloudData.Apply(settings,diary,replica,local,settings.ShareDiary,generating,affected))work.RebuildTimeline();
            c.Replica=replica;c.PendingPublish=true;
            settings.Notebook.Normalize(engine);settings.Ideas.Normalize();
            bool corrected=work.RecoverLegacyTasks(settings.Notebook,null,unresolved);
            if(!unresolved.Contains("pref/mottos"))corrected|=settings.CorrectStoredReadings();
            if(corrected)replica.Observe(CloudData.Capture(settings,diary,settings.ShareDiary),deviceId,settings.ShareDiary,new HashSet<string>(),settings.SyncPlanner);
            if(journalChanged){
                c.PendingDiary=preview.Cloud.PendingDiary;
                RecoverDiaryCommit();
                if(c.PendingDiary!=null)throw new IOException(CareText("日志等待下次启动恢复。","Journal commit pending."));
                diaryDirty=false;
            }
            // 回执只含校验信息和本机快照目录名，不再复制任务、日志或报告正文。
            if(keepReceipt){
                try{
                    var receipt=new ChoiceReceipt{Key=key,Account=LocalFiles.Hash(c.Email??""),Generation=c.Generation,
                        Directory=Path.GetFileName(snapshot),Digest=RestoreJournal.Fingerprint(File.ReadAllBytes(Path.Combine(snapshot,"state.json"))),
                        After=ChoiceStamp(key)};
                    LogDecision(receipt,mode);
                    LocalFiles.SaveSecret(ChoiceReceiptPath,LocalFiles.Json(receipt));
                }catch(Exception ex){if(!CareFailure(ex))throw;}
            }
        }
        void OpenPreviousChoice()
        {
            OpenChoiceFrom(null,null);
        }
        void OpenChoiceFrom(ChoiceReceipt selected,ToolPane parent)
        {
            try{
                if(selected==null&&!File.Exists(ChoiceReceiptPath))throw new IOException(CareText("还没有可重新核对的文字选择。","No previous text decision on this device."));
                var receipt=selected??LocalFiles.Parse<ChoiceReceipt>(LocalFiles.ReadSecret(ChoiceReceiptPath));
                if(!SameSpace(receipt)||
                   !ChoicePermitted(receipt.Key)||receipt.After!=ChoiceStamp(receipt.Key)||
                   String.IsNullOrWhiteSpace(receipt.Directory)||receipt.Directory.Any(c=>!Char.IsLetterOrDigit(c)&&c!='-'))
                   throw new IOException(CareText("账号、权限或记录已变化。请从本机备份预演查看旧内容。","The account, sharing settings or record changed. Use snapshot preview instead."));
                var folder=Path.Combine(store.DirectoryPath,"sync-backups",receipt.Directory);
                var path=Path.Combine(folder,"state.json");
                if((File.GetAttributes(path)&FileAttributes.ReparsePoint)!=0||new FileInfo(path).Length>64*1024*1024)throw new IOException();
                var bytes=File.ReadAllBytes(path);
                if(RestoreJournal.Fingerprint(bytes)!=receipt.Digest)throw new IOException(CareText("原有快照不一致。","Snapshot changed."));
                var archive=LocalFiles.Parse<SavedState>(LocalFiles.Utf8.GetString(bytes));
                var choices=archive.Cloud.Replica.Versions(receipt.Key);
                var pane=new ToolPane(window,CareText("复核上次冲突选择","Revisit last resolution"),568,590);
                EnableDialogEscapeClose(pane);
                pane.Body.Children.Add(ToolPane.Label(CareText("当前本机","On this device"),true));
                var current=new TextBox{Text=CurrentChoiceText(receipt.Key),IsReadOnly=true,TextWrapping=TextWrapping.Wrap,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,Height=110};
                pane.Body.Children.Add(current);
                pane.Body.Children.Add(ToolPane.Label(CareText("原冲突版本","Original alternatives"),true));
                var which=ToolPane.Choices(pane.Body,"Version",choices.Select(x=>(x.Writer==deviceId?CareText("本机","Here"):DeviceLabel(x.Writer))+" · "+LocalTimeLabel(x.Clock[x.Writer])).ToArray(),0);
                which.Name="PriorRevision";which.Width=300;
                var body=new TextBox{Height=138,IsReadOnly=true,TextWrapping=TextWrapping.Wrap,VerticalScrollBarVisibility=ScrollBarVisibility.Auto};
                pane.Body.Children.Add(body);
                Action show=delegate{if(which.SelectedIndex>=0){var item=choices[which.SelectedIndex];body.Text=CloudData.Describe(item.Key,item.Value,LanguageEnglish);}};
                which.SelectionChanged+=delegate{show();};show();
                pane.Body.Children.Add(ToolPane.Label(CareText("只替换这一条记录。仍会备份当前内容，下次同步时发布。","Only the selected record changes. Current data is backed up before publishing on the next sync."),false));
                pane.Button(pane.Actions,CareText("改用此版本","Use this version"),delegate{
                    try{
                        if(which.SelectedIndex<0||!SameSpace(receipt)||!ChoicePermitted(receipt.Key)||receipt.After!=ChoiceStamp(receipt.Key)||
                            receipt.Account!=LocalFiles.Hash(settings.Cloud.Email??"")||receipt.Generation!=settings.Cloud.Generation)
                            throw new IOException(CareText("选择已过期。请重新核对。","Selection expired. Review again."));
                        ResolveCloudVersion(receipt.Key,choices[which.SelectedIndex],false);
                        receipt.After=ChoiceStamp(receipt.Key);
                        LogDecision(receipt,2);
                        LocalFiles.SaveSecret(ChoiceReceiptPath,LocalFiles.Json(receipt));
                        reviewLog.Sync(work,DateTime.UtcNow,true);RefreshMergedUi();
                        if(cloudRefresh!=null)cloudRefresh();pane.View.Close();
                    }catch(Exception ex){if(!CareFailure(ex))throw;pane.Status.Text=ex.Message;}
                },true).Name="UsePriorRevision";
                pane.Button(pane.Actions,CareText("取消","Cancel"),pane.View.Close,false);
                ShowTool(pane,false);
            }catch(Exception ex){if(!CareFailure(ex))throw;var msg=CareText("暂时不能复核。","Cannot revisit this choice. ")+ex.Message;if(parent!=null)parent.Status.Text=msg;else CloudStatus(msg);}
        }
        ToolPane healthPane;
        string CareText(string cn,string en){return LanguageEnglish?en:cn;}
        string HealthStampFile { get { return Path.Combine(store.DirectoryPath,"last-backup.txt"); } }
        static bool CareFailure(Exception ex)
        {
            return ReviewLog.IsFileError(ex)||ex is InvalidDataException||ex is ArgumentException||ex is SerializationException||
                ex is OverflowException||ex is InvalidOperationException||ex is System.Security.Cryptography.CryptographicException;
        }
        void RememberSafeExport()
        {
            try{LocalFiles.Atomic(HealthStampFile,LocalFiles.Utf8.GetBytes(DateTime.UtcNow.Ticks.ToString(CultureInfo.InvariantCulture)));}
            catch(Exception ex){if(!CareFailure(ex))throw;}
        }
        string RestoreStamp()
        {
            return LocalFiles.Hash(String.Join("|",LocalFiles.Json(settings.Work),LocalFiles.Json(settings.Notebook),
                LocalFiles.Json(settings.Ideas),LocalFiles.Json(settings.Planner),LocalFiles.Json(settings.Digests),
                LocalFiles.Json(settings.ProjectBook),LocalFiles.Json(settings.Reminders),LocalFiles.Json(diary)));
        }
        string TicksLabel(long ticks)
        {
            return (ticks/TimeSpan.TicksPerHour).ToString(CultureInfo.CurrentCulture)+CareText(" 小时 "," h ")+
                ((ticks/TimeSpan.TicksPerMinute)%60).ToString(CultureInfo.CurrentCulture)+CareText(" 分 "," m ")+
                ((ticks/TimeSpan.TicksPerSecond)%60).ToString(CultureInfo.CurrentCulture)+CareText(" 秒"," s");
        }
        string DiaryLabel(BackupPreview x)
        {
            return x.DiaryDays==0?"0":x.DiaryDays+CareText(" 篇",x.DiaryDays==1?" day":" days")+"\n"+x.FirstDiary+(x.FirstDiary==x.LastDiary?"":" – "+x.LastDiary);
        }
        static Border CareCard(Panel panel)
        {
            var card=new Border{Background=UiTheme.Get("Field"),CornerRadius=new CornerRadius(11),
                Margin=new Thickness(0,5,0,7),Padding=new Thickness(13,7,13,9)};
            panel.Children.Add(card);return card;
        }
        static StackPanel CareGroup(Panel panel)
        {
            var card=CareCard(panel);
            var content=new StackPanel();
            card.Child=content;return content;
        }
        void CompareRow(Grid grid,string name,string current,string incoming,bool header=false)
        {
            int row=grid.RowDefinitions.Count;
            grid.RowDefinitions.Add(new RowDefinition{Height=GridLength.Auto});
            var list=new[]{name,current,incoming};
            for(int i=0;i<list.Length;i++){
                var field=ToolPane.Label(list[i],header||i==2&&current!=incoming);
                field.FontSize=header?13:12.5;
                field.Margin=new Thickness(3,5,4,5);
                Grid.SetRow(field,row);Grid.SetColumn(field,i);grid.Children.Add(field);
            }
        }
        void ShowRestorePreview(BackupPreview preview)
        {
            var pane=new ToolPane(window,CareText("恢复预演","Restore preview"),684,755);
            EnableDialogEscapeClose(pane);
            var local=DataTransfer.Current(settings,diary);
            preview.PreviewStamp=RestoreStamp();
            var unchanged=CareText("保持本机数据","Keep local");
            var info=ToolPane.Label(preview.HashesChecked?
                CareText("文件校验通过 · 已在独立目录试读","Checksums verified · Tested in isolation"):
                CareText("已在独立目录试读 · 原始文件或旧包没有内容摘要","Isolated read succeeded · Raw file or earlier archive without checksums"),true);
            info.Name="RestoreVerification";pane.Body.Children.Add(info);
            DateTimeOffset exported;
            if(DateTimeOffset.TryParse(preview.ExportedUtc,out exported))
                pane.Body.Children.Add(ToolPane.Label(CareText("导出时间  ","Exported  ")+exported.LocalDateTime.ToString("yyyy-MM-dd HH:mm"),false));
            var card=CareCard(pane.Body);
            var table=new Grid{Name="RestoreComparison"};card.Child=table;
            foreach(double w in new[]{.80,1.25,1.25})table.ColumnDefinitions.Add(new ColumnDefinition{Width=new GridLength(w,GridUnitType.Star)});
            CompareRow(table,CareText("项目","Contents"),CareText("当前本机","Current device"),CareText("恢复后","After restore"),true);
            CompareRow(table,CareText("计时任务","Sessions"),local.Tasks.ToString(),preview.Tasks.ToString());
            CompareRow(table,CareText("计划","Plans"),local.Plans.ToString(),preview.Plans.ToString());
            CompareRow(table,CareText("关联轮次","Linked rounds"),local.Links.ToString(),preview.Links.ToString());
            CompareRow(table,CareText("三行日志","Journals"),DiaryLabel(local),preview.HasDiary?DiaryLabel(preview):unchanged);
            CompareRow(table,CareText("有效工时","Work"),TicksLabel(local.WorkTicks),TicksLabel(preview.WorkTicks));
            CompareRow(table,CareText("休息","Breaks"),TicksLabel(local.RestTicks),TicksLabel(preview.RestTicks));
            CompareRow(table,CareText("已种树木","Trees"),local.Trees.ToString(),preview.Trees.ToString());
            CompareRow(table,CareText("随手记","Ideas"),local.Ideas.ToString(),preview.Ideas.ToString());
            CompareRow(table,CareText("报告","Reports"),local.Reports.ToString(),preview.Reports.ToString());
            var incoming=preview.Check;
            if(incoming!=null){
                CompareRow(table,CareText("引用一致","Verified sources"),local.Check.Found.ToString(),incoming.Found.ToString());
                CompareRow(table,CareText("原记录有改动","Edited sources"),local.Check.Changed.ToString(),incoming.Changed.ToString());
                CompareRow(table,CareText("原记录缺失","Missing sources"),local.Check.Missing.ToString(),incoming.Missing.ToString());
                CompareRow(table,CareText("无签名引用","Unstamped sources"),local.Check.Unknown.ToString(),incoming.Unknown.ToString());
            }
            CompareRow(table,CareText("大项目","Projects"),local.Projects.ToString(),preview.Projects.ToString());
            CompareRow(table,CareText("项目归属","Assignments"),local.ProjectAssignments.ToString(),preview.ProjectAssignments.ToString());
            CompareRow(table,CareText("林地存档","Forest save"),CareText("本机","Local"),preview.IncludesLocalExtensions?
                CareText("替换 · 木签 ","Replace · milestones ")+preview.Milestones:unchanged);
            var warnings=new List<string>();
            if(incoming!=null){
                if(incoming.Legacy>0)warnings.Add(CareText("早期报告未区分事实和建议，保留原文。共 ","Earlier reports retain their original mixed text. ")+incoming.Legacy);
                if(incoming.Missing+incoming.Changed+incoming.Unknown>0)
                    warnings.Add(CareText("按任务编号核对每份报告的来源。缺失或更改的引用保留快照，不按同名任务重新匹配。旧引用可能没有内容摘要。","Sources are matched by ID. Changed or lost records keep the old snapshot. Earlier references may lack a content stamp."));
                if(incoming.MissingParent+incoming.MissingPrerequisite>0)
                    warnings.Add(CareText("未找到原上级或前置计划的关联数 ","Missing parents or prerequisites ")+(incoming.MissingParent+incoming.MissingPrerequisite));
            }
            if(preview.MissingLinks>0)warnings.Add(CareText("未找到对应计划的轮次 ","Sessions without a matching plan ")+preview.MissingLinks);
            if(!preview.IncludesProjects&&local.Projects>0)warnings.Add(CareText("备份不含大项目，将移除当前项目名称和归属。","Project names and assignments are absent from this backup and will be removed."));
            if(preview.FutureProjectSchema||preview.FutureHomeSchema||preview.FutureWorkflow)warnings.Add(CareText("包含新版结构。当前版本只允许保留副本，请用相同或更高版本恢复。","Newer data format. Keep a separate copy and restore with the same or a later version."));
            if(preview.IncludesLocalExtensions)warnings.Add(CareText("将替换书房、伙伴和图鉴。书院自建卡片 ","Study, companions and field guide will be replaced. Custom cards ")+preview.ReadingCustomCards+
                CareText(" · 复习 "," · Reviews ")+preview.ReadingReviews+CareText(" · 图鉴 "," · Field guide ")+preview.LeisureFieldGuide);
            var sourceProfile=LocalFiles.Parse<SavedState>(preview.ValidatedStateJson).Work;
            if(coachHost.TrainingEnabled&&sourceProfile!=null&&sourceProfile.ReviewId!=work.ReviewId)
                warnings.Add(CareText("将切换工作档案。原运动资料仍在原档案下。若还要迁移运动，请在工作恢复重启后再导入运动副本。","Changes work profile. Exercise records stay with the original profile. Import the exercise copy after restarting."));
            if(!preview.HasDiary)warnings.Add(CareText("未附三行日志，现有日志保持不变。","Journal file absent. Existing journal stays in place."));
            if(warnings.Count>0){
                var warn=CareCard(pane.Body);warn.Background=UiTheme.Get("WarnSurface");
                warn.Child=ToolPane.Label(String.Join("\n",warnings),false);
            }
            pane.Body.Children.Add(ToolPane.Label(CareText("可先在新目录生成未加密副本，复核后再决定是否替换。恢复前会在 import-backups 中保留原档。凭据留在本机，恢复后自动同步、AI 自动报告与日志共享关闭。","Inspect an unencrypted copy first. Local originals stay in import-backups. Device credentials stay local. Sync, automated reports and journal sharing will be off."),false));
            var ready=ToolPane.Check(pane.Body,CareText("我已核对差异，同意替换本机数据并重启","I checked the differences. Replace local data and restart."),false);
            ready.Name="RestoreConsent";
            pane.Button(pane.Actions,CareText("生成独立副本","Save separate copy"),delegate{
                using(var picker=new System.Windows.Forms.FolderBrowserDialog()){
                    picker.Description=CareText("选择父目录。将新建单独的恢复副本文件夹。","Select a parent folder for a new isolated copy.");
                    if(picker.ShowDialog()!=System.Windows.Forms.DialogResult.OK)return;
                    try{
                        var path=RestoreJournal.Rehearse(preview,picker.SelectedPath);
                        pane.Status.Text=CareText("已从独立副本重读并核对工时、树木、计划关联和报告引用。本机未替换。\n","Verified time, trees, plan links and report references from the independent copy. Original unchanged.\n")+path;
                    }catch(Exception ex){if(!CareFailure(ex))throw;pane.Status.Text=CareText("生成副本失败，原数据未变。","Copy failed. Originals remain unchanged.")+" "+ex.Message;}
                }
            },false).Name="RehearseRestore";
            bool newer=preview.FutureProjectSchema||preview.FutureHomeSchema||preview.FutureWorkflow;
            var apply=pane.Button(pane.Actions,CareText("确认恢复并重启","Restore and restart"),delegate{
                if(newer||ready.IsChecked!=true)return;
                try{ApplyConfirmedImport(preview);}
                catch(Exception ex){if(!CareFailure(ex))throw;pane.Status.Text=CareText("恢复未完成。","Restore stopped. ")+ex.Message;ready.IsChecked=false;}
            },true);
            apply.Name="ReplaceLocalData";apply.IsEnabled=false;
            ready.IsEnabled=!newer;
            ready.Checked+=delegate{apply.IsEnabled=!newer;};
            ready.Unchecked+=delegate{apply.IsEnabled=false;};
            pane.Button(pane.Actions,CareText("取消","Cancel"),pane.View.Close,false);
            ShowTool(pane,false);
        }
        sealed class LocalSnapshot
        {
            internal string Source,Label;
            internal DateTime Time;
            public override string ToString(){return Label;}
        }
        IEnumerable<LocalSnapshot> Snapshots()
        {
            foreach(var name in new[]{"local-backups","import-backups","sync-backups","upgrade-backups"}){
                string baseDir=Path.Combine(store.DirectoryPath,name);
                if(!Directory.Exists(baseDir)||(File.GetAttributes(baseDir)&FileAttributes.ReparsePoint)!=0)continue;
                string caption=name=="sync-backups"?CareText("同步前","Before sync"):
                    name=="import-backups"?CareText("恢复前","Before restore"):
                    name=="local-backups"?CareText("本机备份","Local backup"):CareText("升级前","Before upgrade");
                IEnumerable<string> sources=name=="local-backups"?Directory.EnumerateFiles(baseDir,"*.zip"):
                    Directory.EnumerateDirectories(baseDir).Where(d=>(File.GetAttributes(d)&FileAttributes.ReparsePoint)==0).Select(d=>Path.Combine(d,"state.json"));
                foreach(string p in sources){
                    if(!File.Exists(p)||(File.GetAttributes(p)&FileAttributes.ReparsePoint)!=0)continue;
                    var time=name=="local-backups"?File.GetLastWriteTime(p):Directory.GetCreationTime(Path.GetDirectoryName(p));
                    yield return new LocalSnapshot{Source=p,Time=time,Label=time.ToString("yyyy-MM-dd HH:mm:ss")+"    "+caption};
                }
            }
        }
        void OpenDataHealth()
        {
            if(healthPane!=null){ShowTool(healthPane,false);return;}
            var p=healthPane=new ToolPane(window,CareText("本机健康与备份","Local health & backups"),636,760);
            EnableDialogEscapeClose(p);
            p.View.Closed+=delegate{healthPane=null;};
            var status=CareGroup(p.Body);
            var last=ToolPane.Label("",true);last.Name="CareBackup";status.Children.Add(last);
            var cloud=ToolPane.Label("",false);cloud.Name="CareSync";status.Children.Add(cloud);
            var audio=ToolPane.Label("",false);audio.Name="CareAudio";status.Children.Add(audio);
            var fault=ToolPane.Label("",false);fault.Name="CareNotice";status.Children.Add(fault);
            var row=ToolPane.Row(status);
            var tools=CareGroup(p.Body);
            tools.Children.Add(ToolPane.Label(CareText("备份与恢复预演","Backups & restore preview"),true));
            tools.Children.Add(ToolPane.Label(CareText("本机备份包含任务、工时、计划、日志、项目、报告和林地存档，保存在个人数据目录。文件未加密，请勿直接分享。密码、语音、收藏组合及设备授权不在其中。","Local backups include tasks, time, plans, journals, projects, reports and forest saves. Keep them private. They are unencrypted and exclude credentials, voices and training choices."),false));
            var portal=ToolPane.Row(tools);
            p.Button(portal,CareText("加密迁移…","Encrypted transfer…"),()=>OpenPortable(null),true).Name="OpenPortable";
            portal.Children.Add(ToolPane.Label(CareText("  换电脑或 Windows 账户时使用","  Move to another PC or Windows account"),false));
            var backups=new ComboBox{Name="CareSnapshots",MinHeight=31,Margin=new Thickness(0,3,0,3)};
            backups.SetResourceReference(FrameworkElement.StyleProperty,"WorkPicker");tools.Children.Add(backups);
            var actions=ToolPane.Row(tools);
            var legend=ToolPane.Label("",false);tools.Children.Add(legend);
            p.Button(tools,CareText("隐私与本地恢复…","Privacy & local recovery…"),OpenPrivacyHub,false).Name="OpenLocalPrivacy";
            var maintain=CareGroup(p.Body);
            maintain.Children.Add(ToolPane.Label(CareText("分项管理","Manage independently"),true));
            maintain.Children.Add(ToolPane.Label(CareText("管理跟练收藏和动作确认时会保留工作记录、手动备份、离线声音和速度设置。","Training cleanup keeps work history, manual backups, voices and speed settings."),false));
            var choice=ToolPane.Choices(maintain,"Scope",new[]{CareText("仅清理临时文件","Temporary files"),CareText("清除跟练收藏与组合","Clear saved workouts"),CareText("重置动作确认","Reset exercise checks")},0);
            choice.Name="CareScope";choice.Width=230;
            var warning=ToolPane.Label("",false);warning.Name="CareScopeHint";maintain.Children.Add(warning);
            var consent=ToolPane.Check(maintain,CareText("已确认本次操作范围","I checked the selected scope"),false);consent.Name="CareConsent";
            var cleanActions=ToolPane.Row(maintain);
            Action scope=delegate{
                consent.IsChecked=false;
                warning.Text=choice.SelectedIndex==0?CareText("只清理写入遗留的临时文件，不删除备份、日志或待提交的日记。","Remove abandoned temporary writes only. Keep backups, logs and pending journal writes."):
                    choice.SelectedIndex==1?CareText("删除本机跟练收藏 ","Clear local favorites ")+coachHost.StarredDemos+CareText(" 项和组合 "," and sets ")+coachHost.SavedRoutines+CareText(" 组。保留动作确认与最近播放。",". Keep safety checks and recently played demos."):
                    CareText("重置本机已确认的动作 ","Clear safety confirmations for ")+coachHost.KnownDemos+CareText(" 项。下次首次开始需再确认，保留收藏。"," demos. Favorites are retained.");
            };
            choice.SelectionChanged+=delegate{scope();};
            int revision=0;
            Action refresh=async delegate{
                int id=++revision;
                scope();
                var c=settings.Cloud;
                var pending=c.Replica.Conflicts(settings.ShareDiary).Count(k=>settings.SyncPlanner||!k.StartsWith("scheduled/",StringComparison.Ordinal))+work.Overlaps.Count;
                cloud.Text=CareText("坚果云  ","Nutstore  ")+(c.Enabled?CareText("已启用","On"):CareText("关闭","Off"))+
                    CareText("　上次成功 ","    Last success ")+LocalTimeLabel(c.LastSuccess)+CareText("　待核对 ","    Review ")+pending;
                var problem=!String.IsNullOrEmpty(store.LastError)?store.LastError:
                    diaryBroken||diaryWriteFailed?CareText("日志读取或写入失败","Journal read or write failed"):
                    !String.IsNullOrEmpty(c.PendingDiary)?CareText("日志仍在等待提交","Journal commit pending"):
                    !String.IsNullOrEmpty(reviewLog.LastError)?reviewLog.LastError:
                    c.Failures!=0?c.LastMessage:c.LastFault;
                fault.Text=String.IsNullOrEmpty(problem)?CareText("最近没有记录到读写或同步异常。","No recorded storage or sync issue."):
                    CareText("最近异常  ","Last issue  ")+(problem==c.LastFault&&c.LastFaultUtc>0&&c.LastFaultUtc<=DateTime.MaxValue.Ticks?LocalTimeLabel(c.LastFaultUtc)+"  ":"")+problem;
                try{
                    long saved=0;
                    if(File.Exists(HealthStampFile)&&new FileInfo(HealthStampFile).Length<64)
                        Int64.TryParse(File.ReadAllText(HealthStampFile),out saved);
                    var files=Snapshots().OrderByDescending(x=>x.Time).ToArray();
                    backups.ItemsSource=files;backups.SelectedIndex=files.Length>0?0:-1;
                    last.Text=CareText("最近导出  ","Last export  ")+(saved>DateTime.MaxValue.Ticks?"—":LocalTimeLabel(saved))+
                        CareText("　最近快照 ","    Last snapshot ")+(files.Length==0?"—":files[0].Time.ToString("yyyy-MM-dd HH:mm"));
                    legend.Text=files.Length==0?CareText("还没有检测到可用的本机快照。","No local snapshots yet."):
                        CareText("检测到 ","Found ")+files.Length+CareText(" 份候选。预演时再次检查完整性。"," candidates. Preview validates their contents.");
                }catch(Exception ex){if(!CareFailure(ex))throw;last.Text=CareText("暂时无法读取备份列表。","Backup list unavailable.");}
                audio.Text=CareText("正在本机核验离线语音…","Checking local audio…");
                var folder=store.DirectoryPath;
                try{
                    var text=await Task.Run(()=>{
                        var pack=new CoachVoicePack(folder);
                        var n=pack.Total(false)+pack.Total(true);
                        return CareText("中文 ","Chinese ")+pack.MeasureTimings(false).Count+" / "+n+"      English "+pack.MeasureTimings(true).Count+" / "+n;
                    });
                    if(id==revision&&healthPane==p)audio.Text=CareText("离线语音  ","Offline cues  ")+text;
                }catch(Exception ex){if(!CareFailure(ex))throw;if(id==revision&&healthPane==p)audio.Text=CareText("离线语音核验未完成。","Offline cue check failed.");}
            };
            p.Button(row,CareText("刷新检查","Check again"),refresh,false).Name="CareRefresh";
            p.Button(row,CareText("查看同步与冲突","Sync & conflicts"),OpenCloud,false);
            p.Button(actions,CareText("新建本机备份","Back up here"),delegate{
                try{
                    if(diaryBroken||!String.IsNullOrEmpty(settings.Cloud.PendingDiary))throw new IOException(CareText("请先修复或提交日志。","Resolve pending journal changes first."));
                    CaptureState(DateTime.UtcNow);
                    string file=Path.Combine(store.DirectoryPath,"local-backups","Forestime-"+DateTime.Now.ToString("yyyyMMdd-HHmmssfff")+"-"+Guid.NewGuid().ToString("N").Substring(0,6)+".zip");
                    DataTransfer.ExportPackage(file,settings,diary,false,DiaryPath,true,store.DirectoryPath,true);
                    DataTransfer.InspectPackage(file);
                    RememberSafeExport();refresh();
                    p.Status.Text=CareText("本机备份已写入并复核。","Local backup created and checked.");
                }catch(Exception ex){if(!CareFailure(ex))throw;p.Status.Text=CareText("备份未完成。","Backup failed. ")+ex.Message;}
            },true).Name="CareCreate";
            p.Button(actions,CareText("比较所选备份","Compare selected"),delegate{
                var selected=backups.SelectedItem as LocalSnapshot;
                if(selected==null){p.Status.Text=CareText("请先选择一份备份。","Select a backup first.");return;}
                try{ShowRestorePreview(DataTransfer.InspectPackage(selected.Source));}
                catch(Exception ex){if(!CareFailure(ex))throw;p.Status.Text=CareText("试读失败。","Preview failed. ")+ex.Message;}
            },false).Name="CareCompare";
            p.Button(actions,CareText("选择其他文件","Browse…"),ImportFullBackupWithProjectPreview,false);
            var clean=p.Button(cleanActions,CareText("执行所选操作","Apply selection"),delegate{
                if(consent.IsChecked!=true)return;
                consent.IsChecked=false;
                if(choice.SelectedIndex==0)p.Status.Text=CleanLocalTemps();
                else p.Status.Text=coachHost.ClearTrainingChoice(choice.SelectedIndex==2)?
                    CareText("已更新所选项目。","Selected items updated."):CareText("请先退出跟练并确认本机文件可写。","Close your workout and check local file access.");
                refresh();
            },false);
            clean.IsEnabled=false;clean.Name="CareClear";
            consent.Checked+=delegate{clean.IsEnabled=true;};consent.Unchecked+=delegate{clean.IsEnabled=false;};
            maintain.Children.Add(ToolPane.Label(CareText("仅重置本机历史请在复盘日志中操作。同步清空只在坚果云设置中提供，并另行确认。","Reset local history under Review. Clear synced data separately in Nutstore settings."),false));
            p.Button(p.Actions,CareText("关闭","Close"),p.View.Close,false);
            ShowTool(p,false);refresh();
        }
    }
}
