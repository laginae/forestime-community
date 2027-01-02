// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        bool OpenFocus
        {
            get { return engine.Mode == TimerMode.Stopwatch && !String.IsNullOrEmpty(engine.WorkSessionId) &&
                engine.WorkSessionId == settings.OpenFocusSession && !engine.IsBreak; }
        }
        Button ExtendFocusButton(Window host)
        {
            var button=new Button {Name="ContinueOpenFocus",Content=L("继续专注 ↑","Keep working ↑"),
                Style=(Style)window.FindResource("HistoryAction"),Padding=new Thickness(7,5,7,5),FontSize=12,
                ToolTip=L("从现在开始正计时，计入原任务，保留下一项安排。","Count up from now on this task. Keep your next task.")};
            button.Click+=delegate{
                if(host!=reminder||!settings.PendingReminder||!CanContinueWorkRound)return;
                DismissReminder(); // 先落下补记与计划勾选，再建立关联。
                var entry=Notes.AtCompletion(engine);
                var next=entry!=null ? CreateRoundDraft(entry,true) : new NextWorkDraft{
                    Category=work.Category,Name=engine.TaskName,Plan="",
                    ProjectChoice=ProjectChoice.ForProject(Projects.ProjectIdForSession(engine.WorkSessionId),true)};
                bool due=settings.IsLongBreakDue;
                ShowTaskBetweenPages();
                settings.Laps.Clear();
                StartWorkSession(TimerMode.Stopwatch,0,null,DateTime.UtcNow,next);
                settings.OpenFocusSession=engine.WorkSessionId;
                settings.PendingLongBreak=settings.OpenFocusLongBreak=due;
                SyncBreakWindows();UpdateView();RenderHistory();Save();
                Feedback(L("已接着计时。等待选择的时间没有计入。","Counting up. The time spent deciding is excluded."),false);
            };
            return button;
        }

        void EndCurrentFocus()
        {
            if(OpenFocus){
                if(!engine.FinishOpenFocus(DateTime.UtcNow))return;
                settings.PendingLongBreak=settings.OpenFocusLongBreak&&settings.EffectiveLongBreakInterval>0;
                Complete();
            } else if(engine.FinishCountdown(DateTime.UtcNow))Complete();
        }

        // 上一轮的私有接续提示单独保存，不写入 AI 输入、计划或导出结果。
        string ReturnStep()
        {
            var recent=Notes.Latest;
            if(!Notes.Enabled || recent==null || String.IsNullOrWhiteSpace(settings.ReturnStep) ||
                String.IsNullOrEmpty(settings.ReturnStepOwner) ||
                (recent.Id!=settings.ReturnStepOwner&&recent.PreviousRoundId!=settings.ReturnStepOwner))return null;
            return settings.ReturnStep.Trim();
        }

        void AttachReturnStep(Panel body, TaskEntry entry)
        {
            if(entry.Mode==TimerMode.Alarm)return;
            var label=L("回来第一步 · 选填","When I return · optional");
            body.Children.Add(new TextBlock{Text=label,Foreground=UiTheme.Get("Muted"),FontSize=12,Margin=new Thickness(0,8,0,4)});
            var edit=new TextBox{Name="ReturnStep",MaxLength=144,Style=(Style)window.FindResource("Field"),
                Text=settings.ReturnStepOwner==entry.Id?settings.ReturnStep??"":"",FontSize=13,Height=35,Padding=new Thickness(8,4,8,4)};
            AutomationProperties.SetName(edit,label);
            edit.TextChanged+=delegate{
                settings.ReturnStepOwner=entry.Id;settings.ReturnStep=edit.Text;
            };
            edit.LostKeyboardFocus+=delegate{if(!disposed&&!exiting)Save();};
            body.Children.Add(edit);
        }
    }
}
