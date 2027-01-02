// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Animation;
using Forms = System.Windows.Forms;
using FilePath = System.IO.Path;

namespace Forestime
{
    // 扩展只接收固定结构的数据。不加载 XAML、脚本、外部字体、图片或 URL。
    internal sealed class SpiritStyle
    {
        public string name, form, coat, light, accent, ornament;
        public static SpiritStyle Parse(string text)
        {
            WorldDataCheck.CheckSpirit(text);
            var obj = new JavaScriptSerializer { MaxJsonLength = 4096, RecursionLimit = 5 }.DeserializeObject(text) as Dictionary<string, object>;
            if (obj == null || obj.Count != 8 || !(obj["version"] is int) || (int)obj["version"] != 1 || (string)obj["format"] != "forestime-spirit")
                throw new InvalidDataException();
            var style = new SpiritStyle { name = (string)obj["name"], form = (string)obj["form"], coat = (string)obj["coat"],
                light = (string)obj["light"], accent = (string)obj["accent"], ornament = (string)obj["ornament"] };
            if (!Regex.IsMatch(style.name ?? "", @"\A[\p{L}\p{Nd}· _-]{1,16}\z") || String.IsNullOrWhiteSpace(style.name) ||
                (style.form != "sprite" && style.form != "star") || !(new[] {"sprout","moon","flower","none"}).Contains(style.ornament) ||
                new[] {style.coat,style.light,style.accent}.Any(c=> !Regex.IsMatch(c ?? "", @"\A#[0-9a-fA-F]{6}\z")))
                throw new InvalidDataException();
            return style;
        }
    }
    internal sealed class SpiritArt : FrameworkElement
    {
        readonly SpiritStyle style;
        readonly DrawingImage portrait;
        readonly TranslateTransform sway = new TranslateTransform();
        string clock = "";
        bool paused, complete, rest;
        int tick;
        bool animated;
        static Brush Ink(string hex)
        {
            Brush b = (Brush)new BrushConverter().ConvertFromString(hex); b.Freeze(); return b;
        }
        static Pen Line(string color,double stroke)
        {
            var pen = new Pen(Ink(color),stroke){StartLineCap=PenLineCap.Round,EndLineCap=PenLineCap.Round,LineJoin=PenLineJoin.Round};
            pen.Freeze();return pen;
        }
        static void Shape(DrawingContext d,string path,Brush fill,Pen pen)
        {
            d.DrawGeometry(fill,pen,Geometry.Parse(path));
        }
        static LinearGradientBrush Coat(string a,string b)
        {
            var brush=new LinearGradientBrush(((SolidColorBrush)Ink(a)).Color,((SolidColorBrush)Ink(b)).Color,new Point(.2,.06),new Point(.78,.98));
            brush.Freeze();return brush;
        }
        public SpiritArt(SpiritStyle s)
        {
            style=s;
            var art=new DrawingGroup();
            using(var d=art.Open())
            {
                Pen rim = Line("#FFFDF4",2.2);
                Brush body=Coat(s.light,s.coat), blush=Ink("#F9A181"), detail=Ink(s.accent), white=Ink("#FFFCED");
                var mouth=Line("#423631",1.65);
                if(s.form=="star")
                {
                    Shape(d,"M42,11 Q46,3 50,11 L60,28 79,31 Q87,33 81,40 L67,53 70,71 Q71,79 63,75 L46,66 29,75 Q21,79 22,71 L25,53 11,40 Q5,33 13,31 L32,28Z",body,rim);
                    Shape(d,"M11,36 Q25,31 34,31 L46,11 43,32 20,43Z",Ink("#61FFFFFF"),null);
                    Shape(d,"M24,70 L46,62 67,71 46,66Z",detail,null);
                    Shape(d,"M19,35 L30,33 M39,23 L43,16",null,Line("#FDFCF3",2.6));
                }
                else
                {
                    var wing=Coat("#FFFFFF",s.light);
                    Shape(d,"M24,43 C6,22 -2,34 11,47 Q6,56 26,56Z M68,43 C86,22 94,34 81,47 Q86,56 66,56Z",wing,rim);
                    Shape(d,"M20,42 L11,37 M72,42 L81,37",null,Line(s.coat,1.6));
                    Shape(d,"M30,53 Q16,62 19,69 Q25,76 35,70 Q37,80 44,75 L49,75 Q56,80 58,70 Q71,76 73,69 Q74,62 61,53Z",body,rim);
                    Shape(d,"M14,36 C14,21 28,13 46,13 C65,13 78,22 78,39 Q78,60 46,62 Q13,60 14,36Z",body,rim);
                    Shape(d,"M20,41 Q22,33 33,31 Q42,30 46,24 Q51,31 59,31 Q71,33 72,42 Q73,56 46,57 Q19,56 20,41",white,null);
                    Shape(d,"M29,21 Q33,18 39,18",null,Line("#E9FFFFFF",2.8));
                    Shape(d,"M27,58 Q46,65 65,58 Q62,65 47,66 L54,71 49,73 43,66 Q29,64 27,58Z",detail,null);
                    d.DrawEllipse(Ink("#FFF2B8"),Line(s.accent,.8),new Point(46,63),3,3);
                }
                foreach(double x in new double[]{35.7,56.3})
                {
                    d.DrawEllipse(Ink("#403632"),null,new Point(x,41),2.55,3.6);
                    d.DrawEllipse(white,null,new Point(x-.6,39.5),.92,1.15);
                    d.DrawEllipse(blush,null,new Point(x+(x<46?-5.5:5.5),46),3.55,1.95);
                }
                Shape(d,"M42,46 Q46,51 50,46",null,mouth);
                if(s.ornament=="sprout"){
                    Shape(d,"M45,16 Q44,5 33,6 Q31,14 45,16 M45,16 Q50,3 62,5 Q60,16 45,16",detail,Line("#FFFBE7",1.5));
                    Shape(d,"M46,16 L56,9",null,Line(s.light,1.4));
                }else if(s.ornament=="moon"){
                    Shape(d,"M68,10 A8,8 0 1 0 77,21 Q66,23 68,10",detail,Line("#FFFCEC",1.4));
                }else if(s.ornament=="flower"){
                    for(int i=0;i<5;i++)d.DrawEllipse(detail,Line("#FFFCEC",1),new Point(65+5*Math.Sin(i*1.2566),22+5*Math.Cos(i*1.2566)),3.7,3.7);
                    d.DrawEllipse(white,null,new Point(65,22),3,3);
                }
                Shape(d,"M10,13 L11.5,17 15,18 11.5,19.5 10,24 8.5,19.5 5,18 8.5,17Z M80,58 L81,61 84,62 81,63 80,67 79,63 76,62 79,61Z",white,Line(s.accent,.8));
            }
            portrait=new DrawingImage(art);portrait.Freeze();
            IsVisibleChanged+=delegate{Animate();};
        }
        bool reduce;
        void Animate()
        {
            bool play=IsVisible&&!reduce&&!paused&&!complete&&SystemParameters.ClientAreaAnimation;
            if(play==animated)return;
            animated=play;
            if(play)sway.BeginAnimation(TranslateTransform.YProperty,new DoubleAnimation(-1.25,1.25,TimeSpan.FromMilliseconds(1900)){
                EasingFunction=new SineEase{EasingMode=EasingMode.EaseInOut},AutoReverse=true,RepeatBehavior=RepeatBehavior.Forever});
            else sway.BeginAnimation(TranslateTransform.YProperty,null);
        }
        public void Update(string value,double progress,bool onBreak,bool pause,bool done,bool soft)
        {
            int pixels=(int)Math.Round(Math.Min(1,Math.Max(0,progress))*48);
            if(clock==value&&pixels==tick&&rest==onBreak&&paused==pause&&complete==done&&reduce==soft)return;
            clock=value;tick=pixels;rest=onBreak;paused=pause;complete=done;reduce=soft;
            Animate();InvalidateVisual();
        }
        protected override void OnRender(DrawingContext d)
        {
            base.OnRender(d);
            d.DrawRoundedRectangle(Brushes.Transparent,null,new Rect(10,14,72,76),24,24);
            d.DrawEllipse(Ink("#250F251E"),null,new Point(46,78),32,5);
            d.PushTransform(sway);
            var bounds=portrait.Drawing.Bounds;
            d.DrawImage(portrait,bounds);
            d.Pop();
            d.DrawRoundedRectangle(Ink(complete?"#F395553F":rest?"#F0336473":paused?"#E05B5D5B":"#EC214C40"),Line("#CEFFFFF8",1),new Rect(14,72,64,22),11,11);
            var ft=new FormattedText(clock,CultureInfo.InvariantCulture,FlowDirection.LeftToRight,
                new Typeface(new FontFamily("Segoe UI"),FontStyles.Normal,FontWeights.SemiBold,FontStretches.Normal),
                clock.Length>7?10.5:12.5,Brushes.White,VisualTreeHelper.GetDpi(this).PixelsPerDip);
            d.DrawText(ft,new Point(46-ft.Width/2,80.6-ft.Height/2));
            if(tick>0)d.DrawLine(Line(style.light,1.7),new Point(22,90),new Point(22+tick,90));
        }
    }
    // 宿主在预览、安装和每次重新启用时独立复核。网页消息不能指定文件名或资源地址。
    internal static class WorldDataCheck
    {
        static bool Label(object value,int max)
        {
            var s=value as string;
            return !String.IsNullOrWhiteSpace(s)&&s.Length<=max &&
                !Regex.IsMatch(s,@"[<>\x00-\x1F\x7F\u202a-\u202e\u2066-\u2069]|[a-z][a-z0-9+.\-]*\s*:|[\\/]{2}|\.\.[\\/]",RegexOptions.IgnoreCase);
        }
        static double Number(object value,double limit)
        {
            if(!(value is int || value is long || value is decimal || value is double))throw new InvalidDataException();
            double v=Convert.ToDouble(value,CultureInfo.InvariantCulture);
            if(Double.IsInfinity(v)||Double.IsNaN(v)||Math.Abs(v)>limit)throw new InvalidDataException();
            return v;
        }
        // 严格读取单层对象与数字、文本、数组，先挡下重复键和宽松反序列化器接受的非 JSON 写法。
        // 数组深度限定为“构件列表 → 一项构件”。禁止嵌套对象，含类型提示的对象无法进入反序列化器。
        static readonly Regex Token = new Regex(@"\G[ \n\r\t]*(?<t>""(?:[^""\\\x00-\x1f]|\\(?:[""\\/bfnrt]|u[0-9a-fA-F]{4}))*""|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|[][{}:,])[ \n\r\t]*",RegexOptions.CultureInvariant,TimeSpan.FromMilliseconds(250));
        sealed class Syntax
        {
            readonly string text;
            int pos;
            string token;
            void Read()
            {
                if(pos>=text.Length){token=null;return;}
                var m=Token.Match(text,pos);
                if(!m.Success)throw new InvalidDataException();
                pos+=m.Length;token=m.Groups["t"].Value;
            }
            bool Eat(string s){if(token!=s)return false;Read();return true;}
            void Need(string s){if(!Eat(s))throw new InvalidDataException();}
            void Value(int level)
            {
                if(Eat("[")){
                    if(level>=2)throw new InvalidDataException();
                    int count=0;
                    do{if(++count>(level==0?64:5))throw new InvalidDataException();Value(level+1);}while(Eat(","));
                    Need("]");return;
                }
                if(token==null||"{}[]:,".Contains(token))throw new InvalidDataException();
                Read();
            }
            public Syntax(string raw,bool spirit=false)
            {
                text=raw;Read();Need("{");
                var fields=new HashSet<string>(StringComparer.Ordinal);
                var serializer=new JavaScriptSerializer{MaxJsonLength=32768,RecursionLimit=3};
                string[] allowed=spirit?new[]{"format","version","name","form","coat","light","accent","ornament"}:new[]{"format","version","name","caption","theme","seed","objects","author","material"};
                do{
                    if(token==null||token[0]!='"')throw new InvalidDataException();
                    string field=serializer.Deserialize<string>(token);
                    if(!allowed.Contains(field)||!fields.Add(field))throw new InvalidDataException();
                    Read();Need(":");Value(0);
                }while(Eat(","));
                Need("}");if(token!=null)throw new InvalidDataException();
            }
        }
        static readonly Dictionary<string,int> Cost = new Dictionary<string,int>{
            {"shrine",16},{"moon",10},{"beacon",8},{"blossom",7},{"bamboo",5},{"lotus",5},
            {"arch",3},{"pine",2},{"lantern",2},{"crystal",2},{"stone",1}};
        internal static string Validate(string raw)
        {
            if(String.IsNullOrWhiteSpace(raw)||LocalFiles.Utf8.GetByteCount(raw)>32768)throw new InvalidDataException();
            new Syntax(raw);
            var data=new JavaScriptSerializer{RecursionLimit=5,MaxJsonLength=32768}.DeserializeObject(raw) as Dictionary<string,object>;
            bool v2=data!=null&&Object.Equals(data["version"],2);
            string[] fields={"format","version","name","caption","theme","seed","objects"};
            if(data==null||data.Count!=(v2?9:7)||!fields.All(data.ContainsKey)||
               !Object.Equals(data["format"],"forestime-world")||(!v2&&!Object.Equals(data["version"],1))||
               !Label(data["name"],20)||!Label(data["caption"],60)||
               !new[]{"tide","dawn","mist"}.Contains(data["theme"] as string))throw new InvalidDataException();
            if(v2&&(!Regex.IsMatch(data["author"] as string??"",@"\A[\p{L}\p{Nd}· _-]{1,24}\z")||
                String.IsNullOrWhiteSpace((string)data["author"])||
                !new[]{"jade","lacquer","porcelain"}.Contains(data["material"] as string)))throw new InvalidDataException();
            double seed=Number(data["seed"],10000000);
            var objects=data["objects"] as object[];
            if(seed!=Math.Truncate(seed)||objects==null||objects.Length<1||objects.Length>64)throw new InvalidDataException();
            int marks=0,large=0,points=0;
            foreach(var o in objects){
                var part=o as object[];
                if(part==null||part.Length<4||part.Length>5)throw new InvalidDataException();
                var type=part[0] as string;
                if(type==null||!Cost.ContainsKey(type)||(!v2&&(type=="moon"||type=="bamboo"||type=="lotus")))throw new InvalidDataException();
                double x=Number(part[1],26),z=Number(part[2],26);
                if(Number(part[3],1.65)<.45||x*x+z*z>676||x*x+(z-18)*(z-18)<16)throw new InvalidDataException();
                if(part.Length==5){if(!Label(part[4],18))throw new InvalidDataException();marks++;}
                points+=Cost[type];
                if(Cost[type]>=7)large++;
            }
            if(marks==0||marks>8||large>12||v2&&points>160)throw new InvalidDataException();
            return (string)data["name"];
        }
        internal static void CheckSpirit(string raw){
            if(String.IsNullOrWhiteSpace(raw)||LocalFiles.Utf8.GetByteCount(raw)>4096)throw new InvalidDataException();
            new Syntax(raw,true);
        }
        internal static string FileFor(string profile,string key,string suffix,bool spirit=false)
        {
            if(!Regex.IsMatch(key??"",@"\A[a-f0-9]{64}\z") || (suffix!=".json"&&suffix!=".off"))throw new InvalidDataException();
            string dir=Path.GetFullPath(profile);
            if(Directory.Exists(dir)&&(File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException();
            foreach(var item in new[]{"extensions",spirit?"spirits":"worlds"}){
                dir=Path.Combine(dir,item);
                if(Directory.Exists(dir)&&(File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException();
            }
            var file=Path.Combine(dir,key+suffix);
            if(File.Exists(file)&&(File.GetAttributes(file)&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException();
            return file;
        }
    }
    public sealed partial class DesktopController
    {
        readonly Dictionary<string,SpiritStyle> spiritStyles = new Dictionary<string,SpiritStyle>(StringComparer.Ordinal);
        Forms.ToolStripMenuItem spiritMenu, spiritToggle;
        SpiritArt spiritArt;
        string lastSpirit;
        string AddonFolder(string name) { return FilePath.Combine(store.DirectoryPath,"extensions",name); }
        static string AddonRead(string file,int limit)
        {
            var info=new FileInfo(file);
            if(!info.Exists||info.Length>limit||(info.Attributes&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException();
            using(var f=File.OpenRead(file))
            {
                if(f.Length>limit)throw new InvalidDataException();
                byte[] bytes=new byte[(int)f.Length];int done=0,n;
                while(done<bytes.Length&&(n=f.Read(bytes,done,bytes.Length-done))>0)done+=n;
                return LocalFiles.Utf8.GetString(bytes,0,done).TrimStart('\ufeff');
            }
        }
        IEnumerable<string> AddonList(string group)
        {
            string dir=AddonFolder(group);
            try{
                if(Directory.Exists(dir)&&(File.GetAttributes(dir)&FileAttributes.ReparsePoint)==0&&
                    (File.GetAttributes(store.DirectoryPath)&FileAttributes.ReparsePoint)==0&&
                    (File.GetAttributes(FilePath.GetDirectoryName(dir))&FileAttributes.ReparsePoint)==0)
                    return Directory.EnumerateFiles(dir,"*.json").Where(f=>Regex.IsMatch(FilePath.GetFileName(f),@"\A[a-f0-9]{64}\.json\z")).Take(12).ToArray();
            }catch{}
            return new string[0];
        }
        void AddSpiritMenu()
        {
            spiritMenu=new Forms.ToolStripMenuItem("桌宠小精灵");
            miniAppearanceMenu.Items.Add(spiritMenu);
            ReloadSpirits();
        }
        void ReloadSpirits()
        {
            spiritStyles.Clear();
            spiritStyles["leaf"]=new SpiritStyle{name="小叶精灵",form="sprite",light="#DBF5C1",coat="#56B195",accent="#298464",ornament="sprout"};
            spiritStyles["star"]=new SpiritStyle{name="小星星",form="star",light="#FFF8B9",coat="#F6A840",accent="#D98E45",ornament="moon"};
            foreach(var file in AddonList("spirits")){
                try{string txt=AddonRead(file,4096),id=LocalFiles.Hash(txt);
                    if(FilePath.GetFileNameWithoutExtension(file)==id)spiritStyles[id]=SpiritStyle.Parse(txt);
                }catch{}
            }
            spiritMenu.DropDownItems.Clear();
            spiritToggle=new Forms.ToolStripMenuItem();
            spiritToggle.Click+=delegate{Dispatch(delegate{ShowSpirit(!settings.MiniWidgetVisible||!settings.MiniSpirit,settings.MiniSpiritStyle);});};
            spiritMenu.DropDownItems.Add(spiritToggle);
            spiritMenu.DropDownItems.Add(new Forms.ToolStripSeparator());
            foreach(var pair in spiritStyles){
                string key=pair.Key;
                var item=new Forms.ToolStripMenuItem(pair.Value.name){Tag=key};
                item.Click+=delegate{Dispatch(delegate{ShowSpirit(true,key);});};
                spiritMenu.DropDownItems.Add(item);
            }
            spiritMenu.DropDownItems.Add(new Forms.ToolStripSeparator());
            spiritMenu.DropDownItems.Add("导入外观…",null,delegate{Dispatch(ImportSpirit);});
            if(spiritStyles.Count>2)spiritMenu.DropDownItems.Add("移除当前扩展外观…",null,delegate{Dispatch(RemoveSpirit);});
            SyncSpiritMenu();
        }
        string SpiritKey {get{return settings.MiniSpiritStyle!=null&&spiritStyles.ContainsKey(settings.MiniSpiritStyle)?settings.MiniSpiritStyle:"leaf";}}
        void SyncSpiritMenu()
        {
            if(spiritToggle==null)return;
            spiritToggle.Text=settings.MiniSpirit&&settings.MiniWidgetVisible?"展开迷你窗":"收起为桌宠　·　中键";
            foreach(Forms.ToolStripItem b in spiritMenu.DropDownItems)
                if(b.Tag is string)((Forms.ToolStripMenuItem)b).Checked=(string)b.Tag==SpiritKey;
                else if(b.Text=="移除当前扩展外观…"||b.Text==DisplayLanguage.Get("移除当前扩展外观…"))b.Enabled=SpiritKey.Length==64;
        }
        void ImportSpirit()
        {
            var dlg=new Microsoft.Win32.OpenFileDialog{Filter=L("森时桌宠外观|*.json","Forestime desk spirit|*.json"),Title=L("选择一个桌宠外观","Choose a desk spirit")};
            if(dlg.ShowDialog()!=true)return;
            try{
                string text=AddonRead(dlg.FileName,4096),key=LocalFiles.Hash(text);
                var style=SpiritStyle.Parse(text);
                if(!spiritStyles.ContainsKey(key)&&AddonList("spirits").Count()>=12)throw new InvalidDataException();
                if(ToolPane.Ask(window,L("桌宠外观","Desk spirit"),
                    L("安装「"+style.name+"」并切换到桌宠？","Install \""+style.name+"\" and switch to desk spirit?"),
                    new[]{L("安装并切换","Install"),L("取消","Cancel")},0)!=0)return;
                LocalFiles.Atomic(WorldDataCheck.FileFor(store.DirectoryPath,key,".json",true),LocalFiles.Utf8.GetBytes(text));
                ReloadSpirits();ShowSpirit(true,key);
            }catch{
                ToolPane.Ask(window,L("桌宠外观","Desk spirit"),
                    L("未能安装。请检查外观格式和文件大小（最多 4 KB）。最多安装 12 款。","Could not install. Check JSON format and size (up to 4 KB). At most 12 spirits."),
                    new[]{L("知道了","OK")},0);
            }
        }
        void RemoveSpirit()
        {
            string key=SpiritKey;
            if(key.Length!=64||ToolPane.Ask(window,L("移除外观","Remove spirit"),
                L("移除当前外观并恢复小叶精灵？","Remove this spirit and restore Leaf Spirit?"),
                new[]{L("移除","Remove"),L("取消","Cancel")},0)!=0)return;
            try{File.Delete(WorldDataCheck.FileFor(store.DirectoryPath,key,".json",true));ReloadSpirits();ShowSpirit(settings.MiniSpirit,"leaf");}
            catch{
                ToolPane.Ask(window,L("移除外观","Remove spirit"),
                    L("外观移除失败，请稍后重试。","Could not remove the spirit. Try again later."),
                    new[]{L("知道了","OK")},0);
            }
        }
        void WireSpirit()
        {
            var host=M<ContentControl>("SpiritHost");
            lastSpirit=null;
            host.PreviewKeyDown+=delegate(object sender,KeyEventArgs e){
                if(e.Key==Key.Enter||e.Key==Key.Space){e.Handled=true;ShowSpirit(false,SpiritKey);}
            };
        }
        void ShowSpirit(bool on,string key)
        {
            if(MiniCardOpen)return;
            settings.MiniSpirit=on;settings.MiniSpiritStyle=key;
            if(!settings.MiniWidgetVisible)SetMiniWidgetVisible(true);
            else {ApplyMiniAppearance();Save();}
            SyncMiniAppearanceMenu();
        }
        bool ApplySpiritSize()
        {
            var host=M<ContentControl>("SpiritHost");
            host.Visibility=settings.MiniSpirit?Visibility.Visible:Visibility.Collapsed;
            M<Grid>("MiniRoot").Visibility=settings.MiniSpirit?Visibility.Collapsed:Visibility.Visible;
            if(!settings.MiniSpirit)return false;
            double z=Math.Max(.75,settings.MiniWidgetScale);
            host.Opacity=Math.Max(.48,settings.MiniWidgetOpacity);
            mini.Width=92*z;mini.Height=96*z;KeepMiniOnScreen();
            return true;
        }
        void RenderSpirit(string value,double ms,bool watch)
        {
            var host=M<ContentControl>("SpiritHost");
            if(lastSpirit!=SpiritKey||spiritArt==null)
            {
                lastSpirit=SpiritKey;
                spiritArt=new SpiritArt(spiritStyles[lastSpirit]);
                host.ToolTip=spiritStyles[lastSpirit].name+"  ·  单击展开，拖动移动，右键换装";
                host.Content=spiritArt;
            }
            var active=engine.IsActive;
            spiritArt.Update(value,!active?0:watch?(ms/1000%60)/60:engine.DurationMs>0?ms/engine.DurationMs:0,
                engine.IsBreak,engine.State==RunState.Paused,engine.State==RunState.Completed,settings.ReduceMotion);
        }

        // WebView 只接收所选文件内容。安装时必须匹配刚预览过的文件摘要。
        string pendingWorld;
        // 仅保留这个窗口上一次通过校验、由本人移除的本机异境。
        static string KeepRemovedWorld(string raw,string key)
        {
            if(raw==null||LocalFiles.Hash(raw)!=key)return null;
            WorldDataCheck.Validate(raw);return raw;
        }
        WalkSession pendingOwner;
        void ClearWorldPreview(WalkSession session)
        {
            if(pendingOwner!=session)return;
            pendingOwner=null;pendingWorld=null;
            if(session!=null)session.View.Closed-=CancelWorldPreview;
        }
        void CancelWorldPreview(object sender,EventArgs unused)
        {
            if(pendingOwner!=null&&pendingOwner.View==sender)ClearWorldPreview(pendingOwner);
        }
        void WorldMessage(WalkSession session,string message)
        {
            try
            {
                if(session==null||session!=walk)return;
                if(message=="world|cancel"){ClearWorldPreview(session);return;}
                if(message=="world|import")
                {
                    ClearWorldPreview(pendingOwner);
                    var picker=new Microsoft.Win32.OpenFileDialog{Filter="Forestime · JSON|*.json",Title=LanguageEnglish?"Preview a world":"预览一个异境"};
                    if(picker.ShowDialog(session.View)!=true || session!=walk)return;
                    if(!String.Equals(FilePath.GetExtension(picker.FileName),".json",StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
                    string input=AddonRead(picker.FileName,32768);
                    WorldDataCheck.Validate(input);
                    pendingWorld=input;pendingOwner=session;
                    session.View.Closed+=CancelWorldPreview;
                    PostWalk(session,new {kind="world",preview=input,key=LocalFiles.Hash(input)});
                    return;
                }
                if(message.StartsWith("world|install|",StringComparison.Ordinal)){
                    string key=message.Substring(14);
                    if(session!=pendingOwner||pendingWorld==null||key!=LocalFiles.Hash(pendingWorld))throw new InvalidDataException();
                    WorldDataCheck.Validate(pendingWorld);
                    string file=WorldDataCheck.FileFor(store.DirectoryPath,key,".json");
                    if(File.Exists(file)||AddonList("worlds").Count()>=12)throw new InvalidDataException();
                    LocalFiles.Atomic(file,LocalFiles.Utf8.GetBytes(pendingWorld));
                    if(session.LastRemovedWorld!=null&&LocalFiles.Hash(session.LastRemovedWorld)==key)session.LastRemovedWorld=null;
                    ClearWorldPreview(session);
                }else if(message.StartsWith("world|disable|",StringComparison.Ordinal)||message.StartsWith("world|enable|",StringComparison.Ordinal)){
                    var parts=message.Split('|');
                    if(parts.Length!=3)throw new InvalidDataException();
                    var file=WorldDataCheck.FileFor(store.DirectoryPath,parts[2],".json");
                    var marker=WorldDataCheck.FileFor(store.DirectoryPath,parts[2],".off");
                    if(!AddonList("worlds").Contains(file))throw new InvalidDataException();
                    if(parts[1]=="disable")LocalFiles.Atomic(marker,new byte[]{1});
                    else{
                        string text=AddonRead(file,32768);
                        if(LocalFiles.Hash(text)!=parts[2])throw new InvalidDataException();
                        WorldDataCheck.Validate(text);
                        if(File.Exists(marker))File.Delete(marker);
                    }
                }else if(message.StartsWith("world|undo|",StringComparison.Ordinal)){
                    string key=message.Substring(11);
                    var raw=KeepRemovedWorld(session.LastRemovedWorld,key);
                    if(raw==null||AddonList("worlds").Count()>=12)throw new InvalidDataException();
                    var target=WorldDataCheck.FileFor(store.DirectoryPath,key,".json");
                    var marker=WorldDataCheck.FileFor(store.DirectoryPath,key,".off");
                    if(File.Exists(target))throw new InvalidDataException();
                    if(session.LastRemovedOff)LocalFiles.Atomic(marker,new byte[]{1});
                    LocalFiles.Atomic(target,LocalFiles.Utf8.GetBytes(raw));
                    session.LastRemovedWorld=null;
                }else if(message.StartsWith("world|remove|",StringComparison.Ordinal)){
                    string key=message.Substring(13);
                    if(!Regex.IsMatch(key,@"\A[a-f0-9]{64}\z"))throw new InvalidDataException();
                    string file=WorldDataCheck.FileFor(store.DirectoryPath,key,".json");
                    string marker=WorldDataCheck.FileFor(store.DirectoryPath,key,".off");
                    if(!AddonList("worlds").Contains(file))throw new InvalidDataException();
                    string old=null;
                    try{old=KeepRemovedWorld(AddonRead(file,32768),key);}
                    catch(InvalidDataException){}catch(IOException){}catch(ArgumentException){}
                    bool off=File.Exists(marker);
                    File.Delete(file);
                    session.LastRemovedWorld=old;session.LastRemovedOff=off;
                    if(File.Exists(marker))File.Delete(marker);
                }else if(message!="world|list")return;
                var items=new List<object>();
                foreach(string path in AddonList("worlds")){
                    string key=FilePath.GetFileNameWithoutExtension(path);
                    try{
                        var raw=AddonRead(WorldDataCheck.FileFor(store.DirectoryPath,key,".json"),32768);
                        if(key!=LocalFiles.Hash(raw))throw new InvalidDataException();
                        var name=WorldDataCheck.Validate(raw);
                        bool disabled=File.Exists(WorldDataCheck.FileFor(store.DirectoryPath,key,".off"));
                        items.Add(new{key,name,disabled,bytes=LocalFiles.Utf8.GetByteCount(raw),raw=disabled?null:raw});
                    }catch{items.Add(new{key,disabled=true,invalid=true});}
                }
                string token=session.LastRemovedWorld==null?"":LocalFiles.Hash(session.LastRemovedWorld);
                PostWalk(session,new{kind="world",items=items,undo=token});
            }
            catch{
                if(message=="world|import"||message.StartsWith("world|install|",StringComparison.Ordinal))ClearWorldPreview(session);
                PostWalk(session,new{kind="world",error="无法读取或保存异境。检查 JSON 格式、文件完整性和安装容量。每份最多 32 KiB，v2 最多 160 点。"});
            }
        }
    }
}

