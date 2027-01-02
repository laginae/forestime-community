// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Globalization;
using System.IO;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace Forestime
{
    // 导出器只接触日期和 7 组数值，不向它传入任务、路径、账户、日志或场景截图。
    internal sealed class WeeklyPostcard
    {
        internal readonly DateTime Monday;
        internal readonly long[] Work, Rest;
        internal readonly int[] Trees;
        internal readonly bool[] Known;
        readonly bool english;
        string L(string zh,string en){return english?en:zh;}
        internal WeeklyPostcard(WorkStatistics stats,DateTime anchor,bool en)
        {
            english=en;Monday=WorkStatistics.WeekStart(anchor.Date);
            var days=Enumerable.Range(0,7).Select(i=>Monday.AddDays(i)).ToList();
            Work=days.Select(stats.OnDay).ToArray();Rest=days.Select(stats.RestOnDay).ToArray();
            Known=days.Select(d=>d<=DateTime.Today&&stats.HasRestCoverage(d)).ToArray();
            Trees=days.Select(stats.TreesOnDay).ToArray();
        }
        static Color Hue(string value){return (Color)ColorConverter.ConvertFromString(value);}
        static SolidColorBrush BrushOf(string name){var b=new SolidColorBrush(Hue(name));b.Freeze();return b;}
        static Point Pt(double x,double y){return new Point(x,y);}
        static void Shape(DrawingContext dc,string color,params Point[] points)
        {
            var shape=new StreamGeometry();
            using(var ctx=shape.Open()){ctx.BeginFigure(points[0],true,true);ctx.PolyLineTo(points.Skip(1).ToList(),true,false);}
            shape.Freeze();dc.DrawGeometry(BrushOf(color),null,shape);
        }
        static void Tree(DrawingContext d,double x,double y,double size,string lit,string shade,bool snow)
        {
            d.PushTransform(new TranslateTransform(x,y));d.PushTransform(new ScaleTransform(size,size));
            Shape(d,shade,Pt(-2,0),Pt(0,-72),Pt(2,0));
            for(int j=0;j<4;j++){
                double u=-88+14*j,b=12+4*j;
                Shape(d,lit,Pt(0,u),Pt(-b,u+32),Pt(-1,u+27),Pt(b,u+32));
                Shape(d,shade,Pt(0,u),Pt(0,u+29),Pt(b,u+32));
                if(snow)Shape(d,"#E7F3F0",Pt(0,u-1),Pt(-b*.6,u+19),Pt(-3,u+13),Pt(4,u+18),Pt(b*.32,u+10));
            }
            d.Pop();d.Pop();
        }
        void Text(DrawingContext d,string s,double x,double y,double size,string col,bool bold=false,bool center=false)
        {
            var ft=new FormattedText(s,CultureInfo.InvariantCulture,FlowDirection.LeftToRight,
                new Typeface(new FontFamily("Microsoft YaHei UI"),FontStyles.Normal,bold?FontWeights.SemiBold:FontWeights.Normal,FontStretches.Normal),
                size,BrushOf(col),1.0);
            d.DrawText(ft,Pt(center?x-ft.Width/2:x,y));
        }
        int Season {get{return Monday.AddDays(3).Month%12/3;}}
        string Label(int i){return english?new[]{"Mon","Tue","Wed","Thu","Fri","Sat","Sun"}[i]:"周"+"一二三四五六日"[i];}
        string Period(bool dated){return dated?Monday.ToString("yyyy.MM.dd")+"   –   "+Monday.AddDays(6).ToString("yyyy.MM.dd"):
            L("周一  –  周日","Monday through Sunday");}
        string Duration(long ticks){
            long m=ticks/TimeSpan.TicksPerMinute;
            if(m==0&&ticks>0)return L("不到 1 分","< 1 min");
            return m>=60?m/60+L(" 时 "," h ")+m%60+L(" 分"," min"):m+L(" 分"," min");
        }
        static string Exact(long ticks){
            var span=TimeSpan.FromTicks(ticks);
            return ((long)span.TotalHours).ToString("D2")+":"+span.Minutes.ToString("D2")+":"+span.Seconds.ToString("D2");
        }
        internal string Practice;
        internal string Plain(bool dated)
        {
            var s=new StringBuilder(L("森时 · 林地周卡","Forestime · My forest week")).AppendLine().AppendLine(Period(dated));
            if(Practice!=null)s.AppendLine(Practice);
            s.AppendLine(L("有效工时","Work")+"  "+Exact(Work.Sum())+"    "+L("新树","Trees")+"  "+Trees.Sum());
            s.AppendLine(L("休息记录","Recorded breaks")+"  "+(Known.Any(x=>x)?Exact(Rest.Sum()):"—")+"    "+L("覆盖天数","Days covered")+"  "+Known.Count(x=>x)+"/7");
            for(int i=0;i<7;i++)s.AppendLine(Label(i)+"   "+Exact(Work[i])+"   "+L("树","Trees")+" "+Trees[i]+"   "+L("休息","Breaks")+" "+(Known[i]?Exact(Rest[i]):"—"));
            return s.ToString();
        }
        internal BitmapSource Paint(bool dated)
        {
            var v=new DrawingVisual();int season=Season;
            string[] palette=new[]{
                "#D7E6F2 #FDF0DC #B4CAD4 #839FAA #557885 #335762 #193F4D #285769",
                "#DBEDDA #FFF1C9 #ABCBBC #7BA99A #589280 #3E725F #244E43 #38705A",
                "#C6E8EC #FFF0D5 #97C6C6 #579BA3 #388281 #296467 #153F44 #22655D",
                "#F8D7BC #FFF0C8 #DFAC82 #C8825B #AD6245 #744638 #422F30 #934322"}[season].Split(' ');
            var rng=new Random(465+season);
            using(var d=v.RenderOpen()){
                d.DrawRectangle(BrushOf("#FBFAF4"),null,new Rect(0,0,1200,780));
                d.PushClip(new RectangleGeometry(new Rect(0,0,1200,448)));
                d.DrawRectangle(new LinearGradientBrush(Hue(palette[0]),Hue(palette[1]),90),null,new Rect(0,0,1200,448));
                d.DrawEllipse(BrushOf("#FFF9D8"),null,Pt(936,132),70,70);
                for(int j=0;j<3;j++){
                    var pts=Enumerable.Range(0,66).Select(i=>Pt(i*19,260+j*41+Math.Sin(i*.19+j)*24+
                        Math.Sin(i*.47+j)*11-Math.Exp(-Math.Pow((i-44-j*4)/8.0,2))*93+rng.Next(-6,7))).ToList();
                    pts.Add(Pt(1220,455));pts.Add(Pt(-2,455));
                    Shape(d,palette[2+j],pts.ToArray());
                }
                for(int i=0;i<140;i++){double x=i*9;Tree(d,x,355+Math.Sin(x/99)*12,.26+rng.NextDouble()*.52,palette[4],palette[5],false);}
                d.DrawRectangle(new LinearGradientBrush(Hue(palette[2]),Hue(palette[3]),90),null,new Rect(0,356,1200,92));
                for(int i=0;i<39;i++){
                    double x=670+(rng.NextDouble()-.5)*460;
                    d.DrawRectangle(BrushOf("#71FFF7D8"),null,new Rect(x,rng.Next(363,448),rng.Next(12,90),1.9));
                }
                Shape(d,palette[5],Pt(0,304),Pt(380,373),Pt(613,406),Pt(309,422),Pt(520,454),Pt(0,454));
                Shape(d,palette[6],Pt(0,371),Pt(527,432),Pt(690,454),Pt(0,454));
                Shape(d,palette[6],Pt(1200,320),Pt(1085,345),Pt(935,382),Pt(822,411),Pt(927,422),Pt(710,452),Pt(1200,455));
                for(int i=0;i<21;i++){
                    double x=i*23;
                    Tree(d,x,372+x*.12,(1.85-x/320)*(.65+rng.NextDouble()*.45),palette[5],palette[6],season==0);
                }
                for(int i=0;i<12;i++){double x=1200-i*23; Tree(d,x,416-i*2,(2.75-i*.18)*(.7+rng.NextDouble()*.42),palette[5],palette[6],season==0);}
                d.DrawRectangle(BrushOf("#ECD1A5"),null,new Rect(863,349,74,49));
                Shape(d,palette[6],Pt(852,352),Pt(875,324),Pt(923,324),Pt(945,352));
                Shape(d,"#BE805A",Pt(863,350),Pt(884,327),Pt(903,350),Pt(903,398),Pt(863,398));
                d.DrawRectangle(BrushOf("#FFF3B9"),null,new Rect(876,358,14,22));
                d.DrawRectangle(BrushOf(palette[6]),null,new Rect(912,360,14,38));
                for(int i=0;i<3;i++){
                    double x=733+37*i,y=98-i*13+i*i*4;
                    Shape(d,palette[5],Pt(x-11,y-4),Pt(x,y),Pt(x+13,y-6),Pt(x,y+4));
                }
                Text(d,"F O R E S T I M E      /      "+new[]{"WINTER","SPRING","SUMMER","AUTUMN"}[season],64,41,19,palette[7],true);
                Text(d,L("林地的一周","My forest week"),60,82,53,palette[6],true);
                Text(d,Period(dated),66,168,22,palette[6]);
                d.Pop();
                const string ink="#204437",muted="#50685C";
                Text(d,L("有效工时","Work"),60,488,22,muted);
                Text(d,Duration(Work.Sum()),57,520,45,palette[7],true);
                Text(d,L("新树","Trees")+"   "+Trees.Sum()+"    ·    "+L("工作日数","Active days")+"   "+Work.Count(t=>t>0),61,609,21,ink,true);
                Text(d,L("记录休息","Breaks")+"   "+(Known.Any(x=>x)?Duration(Rest.Sum()):"—"),61,651,20,muted);
                Text(d,L("休息覆盖 ","Break records on ")+Known.Count(x=>x)+L(" / 7 天"," / 7 days"),61,695,17,muted);
                d.DrawRectangle(BrushOf("#D4DED0"),null,new Rect(435,491,1.6,232));
                Text(d,L("每日投入","Daily work"),491,485,22,ink,true);
                Text(d,L("分钟","min"),1084,487,18,muted);
                long max=Math.Max(1,Work.Max());
                for(int i=0;i<7;i++){
                    double cx=533+i*92,h=Work[i]==0?0:Math.Max(5,103d*Work[i]/max);
                    d.DrawRoundedRectangle(BrushOf("#EAF0E5"),null,new Rect(cx-16,560,32,110),9,9);
                    if(h>0)d.DrawRoundedRectangle(BrushOf(palette[7]),null,new Rect(cx-16,670-h,32,h),Math.Min(9,h/2),Math.Min(9,h/2));
                    Text(d,Work[i]>0&&Work[i]<TimeSpan.TicksPerMinute?"<1":(Work[i]/TimeSpan.TicksPerMinute).ToString(),cx,524,20,ink,true,true);
                    Text(d,Label(i),cx,690,18,muted,false,true);
                }
                if(Practice!=null)Text(d,Practice,800,727,17,muted,false,true);
            }
            var output=new RenderTargetBitmap(1200,780,96,96,PixelFormats.Pbgra32);
            output.Render(v);output.Freeze();return output;
        }
        internal static byte[] Encode(BitmapSource image)
        {
            var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(image));
            using(var stream=new MemoryStream()){png.Save(stream);return stream.ToArray();}
        }
    }
    public sealed partial class DesktopController
    {
        void OpenWeeklyCard(DateTime anchor)
        {
            engine.RecordWorkThrough(DateTime.UtcNow);
            var card=new WeeklyPostcard(work,anchor,LanguageEnglish);
            var pane=new ToolPane(window,L("林地周卡","Forest postcard"),786,705);
            EnableDialogEscapeClose(pane);
            var image=new Image{Name="WeeklyPicture",Stretch=Stretch.Uniform,MaxHeight=463};
            pane.Body.Children.Add(image);
            var time=ToolPane.Check(pane.Body,L("显示本周日期","Show week dates"),true);time.Name="WeeklyDates";
            var details=new TextBox{IsReadOnly=true,TextWrapping=TextWrapping.Wrap,MaxHeight=178,VerticalScrollBarVisibility=ScrollBarVisibility.Auto,Name="WeeklyText"};
            pane.Body.Children.Add(new Expander{Header=L("查看纯文字和精确时长","Text and exact durations"),Content=details,Foreground=UiTheme.Get("Text")});
            var add=ToolPane.Check(pane.Body,L("附上确认练习的天数","Include confirmed active days"),false);
            add.Name="WeeklyExercise";if(!coachHost.TrainingEnabled)add.Visibility=Visibility.Collapsed;
            Action draw=()=>{
                card.Practice=null;
                if(coachHost.TrainingEnabled&&add.IsChecked==true){
                    var s=Activities.Summary(card.Monday,card.Monday.AddDays(6));
                    card.Practice=s.ActiveDays==0?L("无已确认练习","No confirmed exercise"):L("确认练习 ","Confirmed exercise · ")+s.ActiveDays+L(" 天"," days");
                }
                image.Source=card.Paint(time.IsChecked==true);details.Text=card.Plain(time.IsChecked==true);
            };
            add.Click+=delegate{draw();};
            time.Click+=delegate{draw();};draw();
            pane.Body.Children.Add(ToolPane.Label(L("周一至周日的本机快照。插画为季节装饰。只导出图中统计或预览文字，不带任务、项目、日志、账户和路径。","Monday to Sunday, captured when opened. Seasonal artwork is decorative. Only the displayed statistics or text are exported."),false));
            Action<bool> save=png=>{
                string ext=png?".png":".txt";
                var path=chooseExportPath("Forestime-week"+(time.IsChecked==true?"-"+LocalFiles.Day(card.Monday):"")+ext);
                if(String.IsNullOrWhiteSpace(path))return;
                try{
                    if(!String.Equals(Path.GetExtension(path),ext,StringComparison.OrdinalIgnoreCase))throw new IOException(L("请保留原扩展名。","Please keep the extension."));
                    LocalFiles.Atomic(path,png?WeeklyPostcard.Encode((BitmapSource)image.Source):new UTF8Encoding(true).GetBytes(details.Text));
                    pane.Status.Text=L("已导出到本机。","Exported locally.");
                }catch(Exception ex){pane.Status.Text=ex.Message;}
            };
            pane.Button(pane.Actions,L("保存图片","Save PNG"),()=>save(true),true).Name="WeeklyPng";
            pane.Button(pane.Actions,L("保存文字","Save text"),()=>save(false),false).Name="WeeklyTxt";
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
            ShowTool(pane,false);
        }
    }
}
