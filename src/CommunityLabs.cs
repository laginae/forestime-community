// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Windows;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        ToolPane labsPane;
        bool lightNotice;
        void OpenCommunityLabs()
        {
            if(labsPane!=null){ShowTool(labsPane,false);return;}
            var p=labsPane=new ToolPane(window,L("社区实验室","Community labs"),580,600);
            p.View.Closed+=delegate{labsPane=null;};
            p.Body.Children.Add(ToolPane.Label(L("运动跟练与 AI 教练 · 实验","Guided movement & AI coach · Experimental"),true));
            p.Body.Children.Add(ToolPane.Label(L("48 项动画尚未经过专业动作复核。运动记录仅在你启用记录后保存。在线排课和复盘需要你自己的密钥与发送确认。","48 demos have not had professional movement review. Recording is optional. Online coaching and review require your key and confirmation."),false));
            p.Body.Children.Add(ToolPane.Label(L("八段锦、太极和站桩的姿势、动作顺序与呼吸示意可能不准确，不建议完全照做。请跟随专业人士和可靠教学视频学习。器械练习先核对场地与支撑，有不适立即停止。","Baduanjin, Tai Chi and standing meditation poses, sequences and breathing may be inaccurate. Do not copy them as instruction. Learn from a qualified teacher and reliable teaching videos. Check equipment and support. Stop if uncomfortable."),false));
            var enabled=ToolPane.Check(p.Body,L("我了解局限，启用实验跟练入口","I understand. Enable experimental workouts"),coachHost.TrainingEnabled);
            enabled.Name="CommunityTrainingConsent";
            p.Body.Children.Add(ToolPane.Label(L("本机下次启动生效。启用后按 Ctrl+K 搜索「独立训练」或「运动档案」。关闭入口不会删除记录。","Applies at next start. Search Training or Exercise journal with Ctrl+K. Disabling the entry keeps your records."),false));
            p.Body.Children.Add(ToolPane.Label(L("屏幕柔光 · 实验","Display light · Experimental"),true));
            p.Body.Children.Add(ToolPane.Label(L("从顶栏打开「调光」。开启工具仅预览。通过远程桌面工作时，请在本地电脑使用指定窗口遮罩。请勿同时运行其他调光工具。","Open Light in the header to preview only. Use a window shade on your local computer for remote work. Do not run two display tools at once."),false));
            p.Body.Children.Add(ToolPane.Label(L("在线功能","Online features"),true));
            p.Body.Children.Add(ToolPane.Label(L("Ctrl+K → AI 模型和密钥，可选 MiMo、DeepSeek 或 OpenRouter。录音转写与在线朗读使用单独的连接设置。","Ctrl+K → AI model & key offers MiMo, DeepSeek or OpenRouter. Transcription and speech use separate settings."),false));
            p.Button(p.Actions,L("取消","Cancel"),p.View.Close,false);
            p.Button(p.Actions,L("保存，下次启动生效","Save for next launch"),delegate{
                try{
                    CoachHost.SetTrainingConsent(store.DirectoryPath,enabled.IsChecked==true);
                    p.Status.Text=L("已保存。请从托盘退出，再打开森时社区版。","Saved. Exit from the tray and relaunch Forestime Community.");
                    if(PresentTool==null&&!engine.IsActive&&!portableBusy&&
                       ToolPane.Ask(p.View,L("应用实验设置","Apply lab settings"),p.Status.Text,new[]{L("稍后","Later"),L("保存并重启","Save and restart")})==1){
                        p.View.Close();
                        Exit();
                        if(exiting)Program.RestartRequested=true;
                    }
                }catch(Exception){p.Status.Text=L("未能保存，请检查社区版目录。","Could not save. Check your Community folder.");}
            },true).Name="CommunityTrainingSave";
            EnableDialogEscapeClose(p); ShowTool(p,false);
        }
    }
}
