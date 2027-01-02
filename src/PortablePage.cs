// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Security;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using Path=System.IO.Path;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        ToolPane portablePane;
        bool portableBusy;
        const string PortableFilter="Forestime (*.ftsafe)|*.ftsafe";

        internal static byte[] TransferPassword(PasswordBox box)
        {
            using(SecureString value=box.SecurePassword){
                var chars=new char[value.Length];
                IntPtr buf=Marshal.SecureStringToGlobalAllocUnicode(value);
                try{
                    Marshal.Copy(buf,chars,0,chars.Length);
                    if(chars.Length<12||chars.All(Char.IsWhiteSpace))throw new ArgumentException();
                    return LocalFiles.Utf8.GetBytes(chars);
                }finally{
                    Array.Clear(chars,0,chars.Length);
                    Marshal.ZeroFreeGlobalAllocUnicode(buf);
                }
            }
        }
        static PasswordBox TransferBox(Panel root,string name,string label)
        {
            root.Children.Add(ToolPane.Label(label,true));
            var box=new PasswordBox{Name=name,MaxLength=256,Height=34,Padding=new Thickness(9,4,9,4),
                FontSize=15,VerticalContentAlignment=VerticalAlignment.Center};
            box.SetResourceReference(Control.BackgroundProperty,"Soft");
            box.SetResourceReference(Control.ForegroundProperty,"Ink");
            System.Windows.Automation.AutomationProperties.SetName(box,label);
            root.Children.Add(box);return box;
        }
        bool MayMoveExercise(string profile)
        {
            return coachHost.TrainingEnabled&&profile==work.ReviewId&&playingActivity==null&&training==null&&
                walk==null&&!exiting&&!disposed&&!exerciseRecoveryBlocked;
        }
        void OpenPortable(string selected)
        {
            if(exiting||disposed||!MayPresent)return;
            if(portablePane!=null){ShowTool(portablePane,false);return;}
            var p=portablePane=new ToolPane(window,CareText("加密迁移","Encrypted transfer"),620,710);
            p.View.Name="PortableTransfer";
            EnableDialogEscapeClose(p);
            bool busy=false;
            p.View.Closing+=(s,e)=>{if(busy&&!disposed&&!exiting)e.Cancel=true;};
            p.View.Closed+=delegate{portablePane=null;};
            string profile=work.ReviewId,root=store.DirectoryPath;
            var modes=ToolPane.Row(p.Body);
            var form=new StackPanel();p.Body.Children.Add(form);
            var desc=CareGroup(form);
            desc.Children.Add(ToolPane.Label(CareText("每份文件只放一类资料","One category per file"),true));
            var types=new List<string>{CareText("工作记录与计划","Work and plans"),CareText("离线语音 · 休息与鼓励","Offline voice · Breaks and encouragement"),
                CareText("离线语音 · 跟练口令","Offline voice · Exercise cues")};
            if(coachHost.TrainingEnabled)types.Add(CareText("运动档案与训练计划","Exercise journal and schedule"));
            var combo=ToolPane.Choices(desc,CareText("迁移内容","Contents"),types.ToArray(),0);combo.Name="PortableKind";
            var workOptions=new StackPanel();desc.Children.Add(workOptions);
            workOptions.Children.Add(ToolPane.Label(CareText("含任务、偏好、工时、随手记、树木及相关报告。可额外选择","Includes tasks, preferences, time, notes, trees and related reports. Optional items"),false));
            var extras=ToolPane.Row(workOptions);
            var includeDiary=ToolPane.Check(extras,CareText("三行日志","Journal"),false);
            var projects=ToolPane.Check(extras,CareText("项目资料","Projects"),false);
            var home=ToolPane.Check(extras,CareText("木屋与书院","Home & study"),false);
            workOptions.Children.Add(ToolPane.Label(CareText("不选日志或项目时，也排除标有这些来源的报告。请留意自己写进任务或备注中的私密内容。","Reports marked with an omitted source are excluded. Check personal information in free text."),false));
            var language=ToolPane.Choices(desc,CareText("语音语言","Voice language"),new[]{CareText("中文","Chinese"),"English"},0);
            var kindText=ToolPane.Label("",false);desc.Children.Add(kindText);
            Action tune=delegate{
                bool audio=combo.SelectedIndex==1||combo.SelectedIndex==2;
                workOptions.Visibility=combo.SelectedIndex==0?Visibility.Visible:Visibility.Collapsed;
                language.Visibility=audio?Visibility.Visible:Visibility.Collapsed;
                kindText.Visibility=combo.SelectedIndex==0?Visibility.Collapsed:Visibility.Visible;
                kindText.Text=audio?CareText("仅迁移选中语言下当前已启用音色的有效录音。部分口令缺失时可先转移缓存。草稿不随包迁移。","Only valid clips for the active voice are included. Partial packs can be cached. Drafts stay here."):
                    CareText("含练习、自报、备注和训练安排。导入后需另外核对副本，保留目标电脑的隐私选择。","Includes practice, reports, notes and scheduled sessions. Review the local copy separately. Destination privacy choices stay in effect.");
            };
            combo.SelectionChanged+=delegate{tune();};tune();
            var source=CareGroup(form);var name=ToolPane.Label("",true);source.Children.Add(name);
            p.Button(source,CareText("选择 .ftsafe 文件…","Choose a .ftsafe file…"),delegate{
                var picker=new Microsoft.Win32.OpenFileDialog{Filter=PortableFilter,CheckFileExists=true};
                if(picker.ShowDialog(p.View)==true){selected=picker.FileName;name.Text=Path.GetFileName(selected);p.Status.Text="";}
            },false).Name="BrowsePortable";
            var fields=CareGroup(form);
            source.Children.Add(ToolPane.Label(CareText("若同时迁移工作与运动，请先恢复工作并重启，再为该工作档案导入运动副本。","Restore work and restart before importing exercise copies into that work profile."),false));
            var pass=TransferBox(fields,"TransferPassword",CareText("迁移密码  ·  至少 12 个字符","Password  ·  At least 12 characters"));
            var confirmHost=new StackPanel();fields.Children.Add(confirmHost);
            var confirm=TransferBox(confirmHost,"ConfirmPassword",CareText("再次输入密码","Repeat password"));
            fields.Children.Add(ToolPane.Label(CareText("建议使用独立长密码，分开保存文件和密码。密码无法找回。森时不会上传文件、保存迁移密码或打包 API 密钥。","Choose a unique passphrase. Keep it separate from your file. Lost passwords cannot be recovered. No uploads, saved passwords or API keys."),false));
            bool importing=false;
            var run=p.Button(p.Actions,"",delegate{},true);run.Name="TransferContinue";
            p.Button(p.Actions,CareText("关闭","Close"),p.View.Close,false);
            var save=p.Button(modes,CareText("导出文件","Export"),delegate{},false);
            var open=p.Button(modes,CareText("导入预览","Preview import"),delegate{},false);
            Action<bool> mode=delegate(bool read){
                importing=read;pass.Clear();confirm.Clear();p.Status.Text="";
                ((Border)source.Parent).Visibility=read?Visibility.Visible:Visibility.Collapsed;
                ((Border)desc.Parent).Visibility=confirmHost.Visibility=read?Visibility.Collapsed:Visibility.Visible;
                name.Text=String.IsNullOrEmpty(selected)?CareText("选择其他电脑导出的加密迁移文件","Choose a file exported on the other PC"):Path.GetFileName(selected);
                save.Style=(Style)p.View.FindResource(read?"SoftButton":"PrimaryButton");
                open.Style=(Style)p.View.FindResource(read?"PrimaryButton":"SoftButton");
                run.Content=read?CareText("解密并预览","Unlock & review"):CareText("加密并保存…","Encrypt & save…");
            };
            save.Click+=delegate{mode(false);};open.Click+=delegate{mode(true);};mode(selected!=null);
            Action<bool> wait=delegate(bool on){
                busy=portableBusy=on;p.Body.IsEnabled=p.Actions.IsEnabled=!on;
                if(on)p.Status.Text=CareText("正在本机处理与校验…","Processing and verifying locally…");
            };
            p.View.Closed+=delegate{pass.Clear();confirm.Clear();};
            run.Click+=async delegate{
                if(busy||exiting||disposed||work.ReviewId!=profile)return;
                byte[] pw=null,again=null,raw=null;
                try{
                    if(importing&&String.IsNullOrEmpty(selected)){p.Status.Text=CareText("请先选择文件。","Choose a file first.");return;}
                    try{pw=TransferPassword(pass);if(!importing)again=TransferPassword(confirm);}
                    catch(ArgumentException){p.Status.Text=CareText("请填写至少 12 个字符的密码。","Enter at least 12 characters.");return;}
                    if(!importing&&!pw.SequenceEqual(again)){confirm.Clear();p.Status.Text=CareText("两次输入不同，请重新确认。","Passwords differ. Repeat the password.");return;}
                    if(importing){
                        wait(true);pass.Clear();
                        raw=await Task.Run(()=>PortableArchive.Open(selected,pw));
                        PortableArchive.Wipe(pw);
                        if(portablePane!=p||disposed||exiting||work.ReviewId!=profile)return;
                        if(raw[0]=='P'){
                            var check=await Task.Run(()=>DataTransfer.InspectPortable(raw));
                            if(portablePane!=p||disposed||exiting||work.ReviewId!=profile)return;
                            wait(false);p.View.Close();ShowRestorePreview(check);return;
                        }
                        bool sound=raw[0]=='F';
                        if(!sound&&!MayMoveExercise(profile)){
                            p.Status.Text=CareText("请先启用实验跟练，结束训练和漫步后再导入运动副本。","Enable experimental workouts and close training and forest walks before importing an exercise backup.");return;
                        }
                        var pack=sound?Speech.CuePack:null;
                        var voice=sound?await Task.Run(()=>pack.InspectVoice(raw)):null;
                        var exercise=sound?null:await Task.Run(()=>PortableExercise.Read(raw));
                        if(portablePane!=p||disposed||exiting||work.ReviewId!=profile)return;
                        wait(false);p.View.Close();
                        PreviewPrivateTransfer(raw,exercise,voice,profile,root);
                        raw=null;return;
                    }
                    int kind=combo.SelectedIndex;
                    if(kind==3&&!MayMoveExercise(profile)){p.Status.Text=CareText("请先结束跟练或漫步。","Finish your session or walk first.");return;}
                    if(kind==0&&includeDiary.IsChecked==true&&(diaryBroken||!String.IsNullOrEmpty(settings.Cloud.PendingDiary))){
                        p.Status.Text=CareText("请先修复或提交三行日志。","Resolve pending journal changes first.");return;
                    }
                    var picker=new Microsoft.Win32.SaveFileDialog{Filter=PortableFilter,DefaultExt=".ftsafe",
                        OverwritePrompt=true,FileName="Forestime-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".ftsafe"};
                    if(picker.ShowDialog(p.View)!=true||disposed||exiting||work.ReviewId!=profile)return;
                    wait(true);pass.Clear();confirm.Clear();
                    string target=picker.FileName,detail="";
                    if(kind==0){
                        if(includeDiary.IsChecked==true&&(diaryBroken||!String.IsNullOrEmpty(settings.Cloud.PendingDiary)))throw new IOException();
                        CaptureState(DateTime.UtcNow);
                        var snapshot=LocalFiles.Json(settings);
                        string journal=includeDiary.IsChecked==true?LocalFiles.Json(diary):null;
                        bool a=projects.IsChecked==true,b=home.IsChecked==true;
                        raw=await Task.Run(()=>DataTransfer.PortableWork(LocalFiles.Parse<SavedState>(snapshot),
                            journal==null?null:LocalFiles.Parse<DiaryBook>(journal),a,root,b));
                    }else if(kind==3){
                        if(!MayMoveExercise(profile)||Activities.Damaged||!Activities.FlushProgress())throw new IOException();
                        var plans=LocalFiles.Json(TrainingAgenda);if(trainingUnreadable)throw new IOException();
                        var journal=Activities.Snapshot();
                        raw=await Task.Run(()=>PortableExercise.Write(journal,LocalFiles.Parse<ActivityAgenda>(plans)));
                    }else{
                        var pack=Speech.CuePack;bool english=language.SelectedIndex==1;
                        if(!pack.Available(english,kind==2)){p.Status.Text=CareText("该组尚未启用离线音色。请先在语音设置中选择。","No active pack. Choose one in voice settings.");return;}
                        raw=await Task.Run(()=>pack.WritePortable(english,kind==2));
                        var v=await Task.Run(()=>pack.InspectVoice(raw));
                        detail=v.Tone+" · "+v.Count+"/"+v.Total+"  ";
                    }
                    await Task.Run(()=>PortableArchive.Save(target,pw,raw));
                    selected=target;
                    p.Status.Text=detail+CareText("已加密并回读校验。","Encrypted and verified. ")+Path.GetFileName(target);
                }catch(Exception){
                    p.Status.Text=importing?CareText("无法打开。请核对密码、文件完整性与版本。本机资料未替换。","Check the password, file integrity and version. Local records unchanged."):
                        CareText("未能导出。请检查资料可读性、大小及目标权限，选择本机常规目录重试。","Check source data, size and access to the local destination.");
                }finally{
                    PortableArchive.Wipe(pw);PortableArchive.Wipe(again);PortableArchive.Wipe(raw);wait(false);
                }
            };
            ShowTool(p,false);
        }

        void PreviewPrivateTransfer(byte[] raw,PortableExercise copy,CoachVoicePack.VoicePreview cue,string profile,string root)
        {
            bool audio=cue!=null,busy=false;
            var p=portablePane=new ToolPane(window,CareText("迁移预览","Review transfer"),560,450);
            p.View.Name="PrivateTransferPreview";EnableDialogEscapeClose(p);
            p.View.Closing+=(s,e)=>{if(busy&&!disposed&&!exiting)e.Cancel=true;};
            p.View.Closed+=delegate{if(!busy)PortableArchive.Wipe(raw);portablePane=null;};
            var card=CareGroup(p.Body);
            card.Children.Add(ToolPane.Label(audio?
                ((cue.English?"English":"中文")+" · "+cue.Tone+" · "+(cue.Guide?CareText("跟练口令","Exercise cues"):CareText("休息与鼓励","Breaks"))+"   "+cue.Count+" / "+cue.Total):
                (CareText("练习 ","Entries ")+copy.Journal.Entries.Count+CareText(" 条  ·  安排 ","  ·  Plans ")+copy.Agenda.Items.Count+"    "+new DateTime(copy.CreatedUtc,DateTimeKind.Utc).ToLocalTime().ToString("yyyy-MM-dd HH:mm")),true));
            card.Children.Add(ToolPane.Label(audio?
                CareText("仅填补缺失录音，保留本机已存在的录音和草稿。完整音色可选为该组的离线音色。语音总开关不变。","Adds missing clips only. Existing recordings and drafts stay. Only a complete pack can become the active offline voice. Speech settings stay in effect."):
                CareText("先用当前 Windows 账户加密为本机副本，随后核对差异并单独决定是否恢复。此步不会替换现有档案。","Create a protected copy under this Windows account. Compare it separately before restoring. Current records stay unchanged."),false));
            CheckBox use=null;
            if(audio&&cue.Count==cue.Total)use=ToolPane.Check(card,CareText("设为该组的离线音色","Use this offline voice"),false);
            var consent=ToolPane.Check(card,CareText("我确认将这份资料保存到本机","Save this data to this PC"),false);
            var apply=p.Button(p.Actions,audio?CareText("导入语音","Import clips"):CareText("创建并查看副本","Create & compare"),delegate{},true);
            apply.Name="ConfirmPrivateTransfer";apply.IsEnabled=false;
            consent.Click+=delegate{apply.IsEnabled=consent.IsChecked==true;};
            p.Button(p.Actions,CareText("取消","Cancel"),p.View.Close,false);
            apply.Click+=async delegate{
                if(busy||disposed||exiting||profile!=work.ReviewId||consent.IsChecked!=true)return;
                if(playingActivity!=null||walk!=null||training!=null||(audio?speechPane!=null:!MayMoveExercise(profile))){
                    p.Status.Text=CareText("请先关闭语音设置、跟练及漫步窗口。","Close speech, training and walk windows first.");return;
                }
                busy=portableBusy=true;p.Body.IsEnabled=p.Actions.IsEnabled=false;
                try{
                    if(audio){
                        bool activate=use!=null&&use.IsChecked==true;var pack=Speech.CuePack;
                        int count=await Task.Run(()=>pack.ImportVoice(raw,activate));
                        if(disposed||exiting)return;
                        if(activate){Speech.Stop();Speech.DropCues();timedVoice=null;SyncCoachVoice(Speech.Choices);}
                        p.Status.Text=CareText("已新增录音 ","Clips added ")+count+(activate?CareText("  ·  已选用","  ·  Selected"):"");
                        p.Body.IsEnabled=false;apply.Visibility=Visibility.Collapsed;
                        ((Button)p.Actions.Children[1]).Content=CareText("关闭","Close");
                        PortableArchive.Wipe(raw);
                    }else{
                        var staged=ExerciseBackup.StagePortable(root,profile,copy);
                        busy=false;p.View.Close();
                        if(privacyHub!=null)privacyHub.View.Close();
                        OpenPrivacyCopy(staged.Identity);
                    }
                }catch(Exception){
                    p.Status.Text=CareText("导入未完成，请核对本机空间、权限及正在进行的操作。","Check available space, permissions and active operations.");
                    p.Body.IsEnabled=true;
                }finally{busy=portableBusy=false;p.Actions.IsEnabled=true;if(portablePane!=p)PortableArchive.Wipe(raw);}
            };
            ShowTool(p,false);
        }
    }
}
