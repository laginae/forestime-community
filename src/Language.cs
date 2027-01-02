// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Data;
using System.Windows.Media;
using System.Windows.Markup;
using System.Runtime.CompilerServices;
using Forms = System.Windows.Forms;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        internal bool LanguageEnglish { get; private set; }
        partial void LanguageChangedForWalk();
        string LanguageFile { get { return Path.Combine(store.DirectoryPath, "interface-language.txt"); } }

        void InitializeLanguage()
        {
            try { LanguageEnglish = File.Exists(LanguageFile) && new FileInfo(LanguageFile).Length < 32 &&
                File.ReadAllText(LanguageFile).Trim() == "en"; }
            catch (IOException) { LanguageEnglish = false; }
            catch (UnauthorizedAccessException) { LanguageEnglish = false; }
            DisplayLanguage.Enabled = LanguageEnglish;
        }
        void LanguageSettings(ToolPane pane)
        {
            var row = ToolPane.Row(pane.Body);
            row.Margin = new Thickness(0,1,0,9);
            var label=ToolPane.Label("界面语言",true);
            label.VerticalAlignment=VerticalAlignment.Center;
            label.Margin=new Thickness(0,0,12,0);
            row.Children.Add(label);
            var language = ToolPane.Choices(row, "界面语言", new[]{"简体中文", "English"}, LanguageEnglish ? 1 : 0);
            language.Name="LanguagePicker"; language.Width=122; language.MinWidth=108;
            language.Margin=new Thickness(0,0,10,0);
            bool changing=false;
            language.SelectionChanged+=delegate {
                if(changing || language.SelectedIndex<0)return;
                bool english=language.SelectedIndex==1;
                if(english==LanguageEnglish)return;
                try { LocalFiles.Atomic(LanguageFile,LocalFiles.Utf8.GetBytes(english?"en":"zh-CN")); }
                catch(Exception ex)
                {
                    if(!(ex is IOException || ex is UnauthorizedAccessException || ex is System.Security.SecurityException))throw;
                    changing=true;language.SelectedIndex=LanguageEnglish?1:0;changing=false;
                    pane.Status.Text="未能保存语言设置。请检查本机目录。";return;
                }
                LanguageEnglish=english;
                DisplayLanguage.Enabled=english;
                RefreshLanguage();
                LanguageChangedForWalk();
                if(desktopShown&&PresentTool==null)LightLink.Language(LanguageEnglish);
            };
            var voices=pane.Button(row,"问道音色…",delegate { OpenSageVoices(pane.View); },false);
            voices.Name="AppearanceSageVoices";
        }
        void RefreshLanguage()
        {
            C<RadioButton>("PlannerNav").Content = L("我的计划","My plans");
            C<Button>("PickPlanner").Content = L("选计划","Plans");
            if (PlannerVisible) DrawPlans();
            var targets=app.Windows.Cast<Window>().ToArray();
            foreach(var w in targets)DisplayLanguage.Apply(w);
            DisplayLanguage.Apply(window);
            if(mini!=null)DisplayLanguage.Apply(mini);
            if(appearancePane!=null)DisplayLanguage.Apply(appearancePane.View);
            DisplayLanguage.Menus(tray.ContextMenuStrip.Items);
            DisplayLanguage.Menus(miniAppearanceMenu.Items);
            RefreshEyeLanguage();
            RefreshShellLanguage();
            RefreshCalendarLanguage();
            C<Button>("FindFeatures").Content=L("设置 · 找功能","Settings");
            UpdateAtmosphereLabels();
            lastTrayText=null;editingCurrentReminder=null;UpdateView();
        }
    }

    // 只处理显示层，输入框、密码、数据对象及其绑定一律不回写。
    // 监听器附在控件自身，不使用会让短期窗口常驻的全局事件集合。
    internal static class DisplayLanguage
    {
        internal static bool Enabled;
        // 显式双语文案随控件生命周期保存。只按对象身份查找，避免把同名的笔记或任务当成界面文案。
        sealed class Phrase {internal string Zh,En;}
        static readonly ConditionalWeakTable<string,Phrase> labels=new ConditionalWeakTable<string,Phrase>();
        internal static string Local(string zh,string en,bool english)
        {
            string value=english?en:zh;
            if(String.IsNullOrEmpty(value)||zh==en||value.Length>512)return value;
            string key=String.Copy(value);
            labels.Add(key,new Phrase{Zh=zh,En=en});
            return key;
        }
        static readonly DependencyProperty Watches=DependencyProperty.RegisterAttached("Watches",typeof(WatchList),typeof(DisplayLanguage));
        sealed class WatchList
        {
            public readonly List<Slot> Values=new List<Slot>();
            public bool Applying;
        }
        sealed class Slot
        {
            public DependencyProperty Property;
            public string Source,Result;
        }
        static readonly DependencyProperty[] Input={
            TextBlock.TextProperty,ContentControl.ContentProperty,FrameworkElement.ToolTipProperty,
            Window.TitleProperty,HeaderedContentControl.HeaderProperty,
            System.Windows.Automation.AutomationProperties.NameProperty
        };
        static readonly DependencyProperty[] Shadow=Input.Select((x,i)=>DependencyProperty.RegisterAttached(
            "Observe"+i,typeof(object),typeof(DisplayLanguage),new PropertyMetadata(null,OnChanged))).ToArray();
        static readonly HashSet<string> Verbatim=new HashSet<string>(new[]{
            "PlannerText","DayPlannerNames",
            "ActiveProjectName","ActiveProjectSymbol","ProjectPickerSymbol","ProjectPickerLabel","FocusPlanLine",
            "LastRoundSnippet","NotesProjectSummaryTitle","NotesProjectSummarySymbol","RoundHistoryTitle",
            "MiniCaption","MiniProjectName","MiniProjectSymbol","MottoPreview","PreviewText","TimeDisplay",
            "MiniTime","TaskDetailTitle","NoteHeading","TaskHeading","DiaryYesterday","IdeaTimer","LanguagePicker","ActiveTaskLabel"
        });
        static DisplayLanguage()
        {
            EventManager.RegisterClassHandler(typeof(FrameworkElement),FrameworkElement.SizeChangedEvent,
                new SizeChangedEventHandler(delegate(object target,SizeChangedEventArgs e){
                    if (!Enabled || (e.PreviousSize.Height>0 && e.PreviousSize.Width>0))return;
                    var f=target as FrameworkElement;
                    if(f!=null&&f.GetValue(Watches)==null)Attach(f);
                }),true);
            EventManager.RegisterClassHandler(typeof(FrameworkElement),FrameworkElement.LoadedEvent,
                new RoutedEventHandler(delegate(object target,RoutedEventArgs e){
                    var f=target as FrameworkElement;
                    if(f!=null && (Enabled || f.GetValue(Watches)!=null)) Attach(f);
                }),true);
        }
        internal static string Get(string source){return Enabled?LanguageCatalog.Get(source):source;}
        static void OnChanged(DependencyObject d,DependencyPropertyChangedEventArgs e)
        {
            var list=d.GetValue(Watches) as WatchList;
            if(list!=null&&!list.Applying){
                int i=Array.IndexOf(Shadow,e.Property);
                if(i<0)return;
                foreach(var slot in list.Values)if(slot.Property==Input[i]){ApplySlot(d,list,slot);break;}
            }
        }
        static void ApplySlot(DependencyObject d,WatchList list,Slot slot)
        {
            string s=d.GetValue(slot.Property) as string;
            if(s==null){slot.Source=slot.Result=null;return;}
            if(!Object.ReferenceEquals(s,slot.Result)){slot.Source=s;slot.Result=s;}
            if(slot.Source==null)return;
            Phrase explicitText;
            string next=labels.TryGetValue(slot.Source,out explicitText)?(Enabled?explicitText.En:explicitText.Zh):Get(slot.Source);
            if(next==s)return;
            list.Applying=true;
            try{slot.Result=next;d.SetCurrentValue(slot.Property,next);}
            finally{list.Applying=false;}
        }
        static void Watch(FrameworkElement f,int index)
        {
            var property=Input[index];
            if(BindingOperations.IsDataBound(f,property))return;
            var list=f.GetValue(Watches) as WatchList;
            if(list==null)f.SetValue(Watches,list=new WatchList());
            if(list.Values.Any(x=>x.Property==property))return;
            var slot=new Slot{Property=property};
            list.Values.Add(slot);
            BindingOperations.SetBinding(f,Shadow[index],new Binding{
                RelativeSource=RelativeSource.Self,Mode=BindingMode.OneWay,Path=new PropertyPath(property)});
            ApplySlot(f,list,slot);
        }
        static void Attach(FrameworkElement f)
        {
            if(f is TextBoxBase || f is PasswordBox)return;
            var calendar=f as DatePicker;
            if(calendar!=null){
                calendar.SetCurrentValue(FrameworkElement.LanguageProperty,XmlLanguage.GetLanguage(Enabled?"en-US":"zh-CN"));
                calendar.FirstDayOfWeek=DayOfWeek.Monday;
            }
            var text=f as TextBlock;
            if(text!=null&&BindingOperations.IsDataBound(text,TextBlock.TextProperty))
            {
                var b=BindingOperations.GetBinding(text,TextBlock.TextProperty);
                if(b==null||b.Path==null)return;
                string path=b.Path.Path;
                if(b.Converter is ChoiceConverter){
                    var ex=text.GetBindingExpression(TextBlock.TextProperty);
                    if(ex!=null)ex.UpdateTarget();
                    return;
                }
                if(!Enabled||b.Converter!=null||b.Source!=null||b.RelativeSource!=null||b.ElementName!=null)return;
                if(path=="State"||path=="Caption"||path=="PlanLabel"||path=="ProgressLabel"||path=="Label"||path=="ListRoundsLabel")
                    text.SetBinding(TextBlock.TextProperty,new Binding(path){Mode=BindingMode.OneWay,Converter=new ChoiceConverter()});
                return;
            }
            var old=f.GetValue(Watches) as WatchList;
            if(old!=null)foreach(var slot in old.Values)ApplySlot(f,old,slot);
            var win=f as Window;
            if(win!=null)win.Language=XmlLanguage.GetLanguage(Enabled?"en-US":"zh-CN");
            var combo=f as ComboBox;
            if(combo!=null && combo.Name!="LanguagePicker" && String.IsNullOrEmpty(combo.DisplayMemberPath) && combo.ItemTemplateSelector==null)
            {
                if(!Enabled && combo.ItemTemplate==choiceTemplate)combo.ClearValue(ItemsControl.ItemTemplateProperty);
                if(Enabled && combo.ItemTemplate==null && (combo.ItemsSource is string[] ||
                    combo.Items.Count>0 && combo.Items[0] is string))combo.ItemTemplate=choiceTemplate;
            }
            if(!Enabled)return;
            if(win!=null)Watch(f,3);
            if(f.ToolTip is string&&!Verbatim.Contains(f.Name))Watch(f,2);
            if(!String.IsNullOrEmpty(System.Windows.Automation.AutomationProperties.GetName(f)))Watch(f,5);
            if(f.Name=="ProjectPickerLabel"){
                if(((TextBlock)f).Text=="未归类")Watch(f,0);
                return;
            }
            if(Verbatim.Contains(f.Name))return;
            if(f is HeaderedContentControl&&((HeaderedContentControl)f).Header is string)Watch(f,4);
            var block=f as TextBlock;
            if(block!=null)
            {
                if(block.TemplatedParent!=null && !(block.TemplatedParent is ContentPresenter))return;
                if(BindingOperations.IsDataBound(block,TextBlock.TextProperty))return;
                if(block.DataContext is TaskEntry || block.DataContext is QuickIdea || block.DataContext is PlanItem)return;
                if(block.TemplatedParent is ContentPresenter){
                    var presenter=(ContentPresenter)block.TemplatedParent;
                    // 按钮的文字由外层 Content 负责；组合框保留原 ItemsSource 及 SelectedItem。
                    if(!(presenter.TemplatedParent is ComboBox||presenter.TemplatedParent is ComboBoxItem))return;
                }
                if(block.Text!=null&&block.Text.Length>0&&block.Inlines.Count>1)return;
                if(block.Inlines.FirstInline is System.Windows.Documents.Hyperlink)return;
                Watch(block,0);
            }
            else if(f is ButtonBase || f is Label || f is ComboBoxItem || f is ContentControl && !(f is Window) && ((ContentControl)f).Content is string)
            {
                var c=(ContentControl)f;
                if(c.Content==null || c.Content is string)Watch(f,1);
            }
        }
        sealed class ChoiceConverter : IValueConverter
        {
            public object Convert(object value,Type targetType,object parameter,System.Globalization.CultureInfo culture)
            {
                string s=value as string;return s==null?value:Get(s);
            }
            public object ConvertBack(object value,Type targetType,object parameter,System.Globalization.CultureInfo culture)
            {
                return Binding.DoNothing;
            }
        }
        static readonly DataTemplate choiceTemplate=Choice();
        static DataTemplate Choice()
        {
            var t=new FrameworkElementFactory(typeof(TextBlock));
            t.SetBinding(TextBlock.TextProperty,new Binding {Mode=BindingMode.OneWay,Converter=new ChoiceConverter()});
            t.SetValue(TextBlock.TextTrimmingProperty,TextTrimming.CharacterEllipsis);
            return new DataTemplate{VisualTree=t};
        }
        internal static void Apply(FrameworkElement root)
        {
            if(root==null || !Enabled && root.GetValue(Watches)==null && !(root is Window))return;
            var seen=new HashSet<DependencyObject>();
            var todo=new Stack<DependencyObject>();todo.Push(root);
            while(todo.Count>0)
            {
                var d=todo.Pop();
                if(d==null||!seen.Add(d))continue;
                var e=d as FrameworkElement;
                if(e!=null)
                {
                    Attach(e);
                    if(e is TextBoxBase || e is PasswordBox || e is TextBlock)continue;
                    foreach(object child in LogicalTreeHelper.GetChildren(e))
                        if(child is DependencyObject)todo.Push((DependencyObject)child);
                }
                if(d is Visual)for(int j=VisualTreeHelper.GetChildrenCount(d)-1;j>=0;j--)todo.Push(VisualTreeHelper.GetChild(d,j));
            }
        }
        sealed class MenuText {public string Source,Result,Tip,Hint;}
        static readonly ConditionalWeakTable<Forms.ToolStripItem,MenuText> menuText=new ConditionalWeakTable<Forms.ToolStripItem,MenuText>();
        internal static void Menus(Forms.ToolStripItemCollection items)
        {
            foreach(Forms.ToolStripItem i in items)
            {
                if(i is Forms.ToolStripSeparator)continue;
                var text=menuText.GetOrCreateValue(i);
                if(i.Text!=text.Result)text.Source=i.Text;
                if(i.ToolTipText!=text.Hint)text.Tip=i.ToolTipText;
                i.Text=text.Result=Get(text.Source);
                i.ToolTipText=text.Hint=Get(text.Tip);
                var m=i as Forms.ToolStripDropDownItem;
                if(m!=null&&m.HasDropDownItems)Menus(m.DropDownItems);
            }
        }
    }
}
