// SPDX-License-Identifier: MPL-2.0
using System;
using System.Drawing;
using System.Windows.Input;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using Forms=System.Windows.Forms;

namespace Forestime
{
    // The order of pages, accelerators and tray commands lives outside the timer.
    internal static class DesktopNavigation
    {
        internal static readonly string[] Pages={"TimerNav","PlannerNav","ForestNav","CalendarNav","NotesNav","DiaryNav"};
        internal static int Destination(Key key,ModifierKeys modifiers,object focus)
        {
            if(modifiers!=ModifierKeys.Control || focus is TextBoxBase || focus is PasswordBox ||
               focus is ComboBox || focus is ComboBoxItem || focus is DatePicker || focus is Slider) return -1;
            int index=(int)key-(int)Key.D1;
            if(index<0||index>=Pages.Length)index=(int)key-(int)Key.NumPad1;
            return index>=0 && index<Pages.Length ? index : -1;
        }
        internal static void Style(Forms.ContextMenuStrip menu)
        {
            if(menu==null)return;
            var dark=UiTheme.IsDark;
            var paper=dark?Color.FromArgb(36,47,43):Color.FromArgb(250,251,246);
            var ink=dark?Color.FromArgb(232,240,226):Color.FromArgb(39,67,56);
            menu.Renderer=new Forms.ToolStripProfessionalRenderer(new TrayColors(dark,paper)){RoundedEdges=false};
            ApplyColors(menu,ink,paper);
        }
        static void ApplyColors(Forms.ToolStrip menu,Color ink,Color paper)
        {
            menu.BackColor=paper;
            foreach(Forms.ToolStripItem i in menu.Items){
                i.ForeColor=ink;
                var branch=i as Forms.ToolStripDropDownItem;
                if(branch!=null&&branch.HasDropDownItems)ApplyColors(branch.DropDown,ink,paper);
            }
        }
        sealed class TrayColors:Forms.ProfessionalColorTable
        {
            readonly Color paper,selected,edge;
            internal TrayColors(bool dark,Color background){
                paper=background;
                selected=dark?Color.FromArgb(61,87,73):Color.FromArgb(226,237,220);
                edge=dark?Color.FromArgb(82,103,89):Color.FromArgb(204,218,197);
            }
            public override Color ToolStripDropDownBackground{get{return paper;}}
            public override Color ImageMarginGradientBegin{get{return paper;}}
            public override Color ImageMarginGradientMiddle{get{return paper;}}
            public override Color ImageMarginGradientEnd{get{return paper;}}
            public override Color MenuItemSelected{get{return selected;}}
            public override Color MenuItemBorder{get{return selected;}}
            public override Color CheckBackground{get{return paper;}}
            public override Color CheckSelectedBackground{get{return selected;}}
            public override Color CheckPressedBackground{get{return edge;}}
            public override Color ButtonSelectedBorder{get{return edge;}}
            public override Color MenuBorder{get{return edge;}}
            public override Color SeparatorDark{get{return edge;}}
            public override Color SeparatorLight{get{return paper;}}
        }
    }

    public sealed partial class DesktopController
    {
        void SetupDesktopMenu()
        {
            var menu=new Forms.ContextMenuStrip();
            Func<string,Action,Forms.ToolStripMenuItem> entry=(text,action)=>{
                var item=new Forms.ToolStripMenuItem(text);
                item.Click+=delegate{Dispatch(action);};
                return item;
            };
            menu.Items.Add(entry("打开森时",RestoreWindow));
            menu.Items.Add(entry("开始 / 暂停",PrimaryAction));
            breakMenuItem=entry("立即休息 5 分钟",BreakAction);
            menu.Items.Add(breakMenuItem);
            miniMenuItem=entry("显示迷你悬浮窗",ToggleMiniWidget);
            menu.Items.Add(miniMenuItem);
            var breaks=new Forms.ToolStripMenuItem("提醒与休息");
            breaks.DropDownItems.Add(entry("提醒清单",OpenReminders));
            breaks.DropDownItems.Add(entry("休息设置…",OpenBreakOptions));
            InitializeEyeRest(menu);
            menu.Items.Remove(eyeMenu);
            breaks.DropDownItems.Add(eyeMenu);
            trayQuiet=entry("安静 1 小时",ToggleMeetingQuiet);
            menu.Items.Add(trayQuiet);
            breaks.DropDownItems.Add(entry("专注声景与免打扰…",OpenSoundDesk));
            menu.Items.Add(breaks);
            if(coachHost.TrainingEnabled){
                var trainingMenu=new Forms.ToolStripMenuItem("运动与跟练");
                trainingMenu.DropDownItems.Add(entry("独立训练…",OpenTraining));
                trainingMenu.DropDownItems.Add(entry("运动档案与日历…",OpenActivityPage));
                trainingMenu.DropDownItems.Add(entry("私人教练…",()=>OpenPersonalCoach(DateTime.Today)));
                trainingMenu.DropDownItems.Add(entry("手机训练互通…",OpenTrainingTransfer));
                menu.Items.Add(trainingMenu);
            }
            var more=new Forms.ToolStripMenuItem("外观与工具");
            more.DropDownItems.Add(new Forms.ToolStripMenuItem("迷你窗外观"){DropDown=miniAppearanceMenu});
            more.DropDownItems.Add(entry("坚果云同步（实验）",OpenCloud));
            more.DropDownItems.Add(entry("找功能 · 入门",OpenFinder));
            menu.Items.Add(more);
            var light=entry("屏幕调光…",OpenLight);
            light.Name="TrayLight";
            menu.Items.Add(light);
            var restore=entry("恢复全部柔光",StopLight);
            restore.Name="TrayRestoreLight";
            menu.Items.Add(restore);
            menu.Items.Add(new Forms.ToolStripSeparator());
            menu.Items.Add(entry("退出森时",RequestExit));
            tray.ContextMenuStrip=menu;
            menu.Opening+=delegate{DisplayLanguage.Menus(menu.Items);DesktopNavigation.Style(menu);};
            miniAppearanceMenu.Opening+=delegate{DesktopNavigation.Style(miniAppearanceMenu);};
        }
        bool NavigateByKey(KeyEventArgs e)
        {
            if(e.Key==Key.F6 && Keyboard.Modifiers==ModifierKeys.None && !MiniCardOpen &&
                !(Keyboard.FocusedElement is TextBoxBase) && !(Keyboard.FocusedElement is PasswordBox)){
                if(!settings.MiniWidgetVisible)ToggleMiniWidget();else ShowMiniWidget();
                if(mini!=null && mini.IsVisible){
                    mini.Activate();
                    if(settings.MiniSpirit)M<ContentControl>("SpiritHost").Focus();
                    else{SetMiniKeyboardTools(true);M<Button>("MiniToggle").Focus();}
                }
                return true;
            }
            int index=DesktopNavigation.Destination(e.Key,Keyboard.Modifiers,Keyboard.FocusedElement);
            if(index<0)return false;
            var page=C<RadioButton>(DesktopNavigation.Pages[index]);
            if(!page.IsEnabled)return false;
            page.IsChecked=true;page.Focus();return true;
        }
    }
}
