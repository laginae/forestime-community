// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Globalization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using System.Windows.Automation;

namespace Forestime
{
    // 单次静态绘制。只接收七天的有无标记，不需要运动名称、计时器、3D 或外部素材。
    internal sealed class ActivityLandscape
    {
        const int Width=756,Height=318;
        readonly DrawingContext dc;
        readonly Random random;
        ActivityLandscape(DrawingContext context,int seed){dc=context;random=new Random(seed);}
        static Color Ink(string hex){return (Color)ColorConverter.ConvertFromString("#"+hex);}
        static Brush Dye(string hex){return new SolidColorBrush(Ink(hex));}
        static Brush Wash(string a,string b){return new LinearGradientBrush(Ink(a),Ink(b),90);}
        void Fill(Brush b,double x,double y,double w,double h){dc.DrawRectangle(b,null,new Rect(x,y,w,h));}
        void Pool(string c,double x,double y,double w,double h){dc.DrawEllipse(Dye(c),null,new Point(x,y),w,h);}
        void Line(string c,double size,double x,double y,double a,double b){
            var pen=new Pen(Dye(c),size){StartLineCap=PenLineCap.Round,EndLineCap=PenLineCap.Round};
            dc.DrawLine(pen,new Point(x,y),new Point(a,b));
        }
        void Path(string color,string shape){dc.DrawGeometry(Dye(color),null,Geometry.Parse(shape));}
        void Circle(string c,double thickness,double x,double y,double r,double h){
            dc.DrawEllipse(null,new Pen(Dye(c),thickness),new Point(x,y),r,h);
        }
        void Leaf(double x,double y,double length,double angle,string c){
            dc.PushTransform(new RotateTransform(angle,x,y));
            var g=new StreamGeometry();
            using(var p=g.Open()){
                p.BeginFigure(new Point(x,y),true,true);
                p.QuadraticBezierTo(new Point(x+length*.36,y-length*.29),new Point(x+length,y),true,true);
                p.QuadraticBezierTo(new Point(x+length*.43,y+length*.21),new Point(x,y),true,true);
            }
            dc.DrawGeometry(Dye(c),null,g);dc.Pop();
        }
        void Spruce(double x,double bottom,double h,string shade){
            Line(shade,h*.028,x,bottom,x,bottom-h);
            for(int i=0;i<6;i++){
                double y=bottom-h+h*.117*i;
                var g=new StreamGeometry();
                using(var p=g.Open()){
                    p.BeginFigure(new Point(x,y),true,true);
                    double dx=h*(.05+.021*i);
                    p.LineTo(new Point(x+dx,y+h*.26),true,false);
                    p.LineTo(new Point(x,y+h*.225),true,false);
                    p.LineTo(new Point(x-dx,y+h*.26),true,false);
                }
                dc.DrawGeometry(Dye(shade),null,g);
            }
        }
        void Sky(bool warm){
            Fill(Wash(warm?"E8B393":"80BDBB",warm?"FFF1C8":"FFF1CA"),0,0,Width,183);
            for(int i=0;i<10;i++){
                int x=random.Next(Width),y=random.Next(6,96);
                Pool("33FFF8E0",x,y,random.Next(34,130),random.Next(2,7));
            }
            Pool("30FFF7CA",507,81,61,61);Pool("42FFF7CA",507,81,46,46);Pool("FFF7D3",507,81,32,32);
            Path(warm?"DE9E7F":"8DB7A9","M0,120 Q60,113 107,78 L167,100 240,62 274,77 304,68 404,121 471,103 551,135 666,53 757,89 V185 H0 Z");
            Path(warm?"C48569":"6B9E96","M0,118 L58,128 202,108 252,117 284,110 421,144 505,122 574,149 706,98 757,102 V178 H0 Z");
            Fill(Wash("00FFF2D5","9EFFEEC6"),0,104,Width,76);
            for(int i=0;i<5;i++){
                double x=275+i*23,y=58-15*Math.Sin(i*.8)+random.Next(7),s=1+i*.11;
                Line("365E5D",1.4,x-5*s,y-2*s,x,y);Line("365E5D",1.4,x,y,x+4*s,y-3*s);
            }
            for(int i=0;i<156;i++){
                double x=i*5,h=(9+random.Next(31))*(.35+.7*Math.Pow(Math.Abs(x-390)/390,1.4));
                Spruce(x,174,h+(x<200?(200-x)*.18:0),warm?"845F52":"397876");
            }
            Fill(Wash(warm?"E4A779":"9FCEBA",warm?"865C53":"317373"),0,171,Width,150);
            for(int i=0;i<100;i++){
                int x=random.Next(Width),y=random.Next(176,314);
                Line("48FCF1CE",random.Next(1,3),x,y,x+random.Next(3,61),y);
            }
            for(int i=0;i<45;i++){
                int y=174+i*2,x=507+random.Next(-36,37),w=random.Next(3,23);
                Line("B9FFF1AB",1.6,x-w,y,x+w,y);
            }
        }
        void Lake(){
            Path("336963","M0,161 Q81,157 181,193 L0,202Z");
            for(int i=0;i<30;i++){double x=random.Next(128);Spruce(x,170+x*.18,random.Next(45,150)-x*.24,"2B625F");}
            Path("295D55","M757,147 Q664,162 609,188 L757,193Z");
            for(int i=0;i<19;i++){double x=random.Next(645,765);Spruce(x,186-(x-645)*.2,28+(x-645)*.5+random.Next(40),"285A56");}
            Pool("58557463",340,216,45,4);
            Path("744531","M298,202 Q338,208 383,201 L370,212 Q338,217 311,212Z");
            Path("CA8656","M303,204 Q338,209 378,203 L372,207 Q344,211 309,208Z");
            Line("674534",2,342,202,342,134);
            Path("FFF0C8","M338,138 Q325,160 309,199 L338,198 Z");Path("E7BD87","M346,150 L346,198 373,198 Q358,185 346,150 Z");
            Line("603E29",2,342,137,351,139);
            for(int i=0;i<7;i++){
                double x=54+i*108;
                Line("44FFF1CD",1,x-13,277,x+9,277);
            }
            for(int i=0;i<32;i++){
                int x=i<16?random.Next(0,35):random.Next(723,756);
                Leaf(x,320,random.Next(24,75),random.Next(-124,-63),i%3==0?"67A082":"275D51");
            }
        }
        void Cabin(){
            Fill(Dye("644231"),0,0,Width,13);
            foreach(int x in new[]{0,93,641,740}){
                Fill(Dye("604235"),x,0,16,245);Fill(Dye("C78E5A"),x+1,0,3,245);
            }
            Fill(Dye("774D36"),0,63,Width,8);
            Fill(Dye("E2A56B"),0,69,Width,2);
            Path("D7E6BF87","M0,0 H135 Q77,126 30,151 L70,239 H0 Z");
            Path("98FFEDC0","M29,0 H82 Q66,99 30,151 L47,239 H16Z");
            Fill(Dye("60392C"),0,223,Width,24);
            Fill(Wash("E6B77C","9D6442"),0,237,Width,82);
            for(int i=0;i<24;i++){int x=random.Next(Width),y=random.Next(239,318);Line("405D3426",1,x,y,x+random.Next(8,123),y);}
            Path("65FFE2A9","M170,237 H566 L674,318 H242Z");
            Pool("66412620",620,240,66,7);
            Circle("FFF1CA",8,657,210,19,16);
            Path("F1D5A6","M588,190 H658 L651,232 Q622,245 595,232Z");
            Path("FFF0CA","M588,190 H624 L626,238 Q595,236 595,232Z");
            Pool("FFFAE5",623,190,35,7);Pool("825834",623,191,31,5);
            Path("96FFF5D9","M612,179 C596,163 635,151 610,130 C644,153 604,164 612,179 M633,180 Q616,165 644,148 Q625,166 633,180");
            Path("905334","M107,192 H204 L184,244 H122 Z");
            Path("C47D4D","M107,192 H172 L163,244 H122 Z");
            Fill(Dye("DA8F59"),103,187,104,12);
            for(int i=0;i<13;i++){
                int x=random.Next(90,237),y=random.Next(111,177);
                Line("425A30",2,159,189,x,y);
                Leaf(x,y,random.Next(38,66),x<159?-152:-31,i%2==0?"466335":"718743");
            }
        }
        void Court(){
            Fill(Wash("E9DEBB","BCBD99"),0,0,Width,Height);
            Circle("AFB39274",13,373,143,144,144);
            dc.PushClip(new EllipseGeometry(new Point(373,143),139,139));
            dc.PushTransform(new TranslateTransform(-105,18));Sky(false);dc.Pop();dc.Pop();
            Circle("5B4A35",8,373,143,136,136);
            Fill(Wash("939875","4E6354"),0,217,Width,101);
            Path("C8B688","M285,216 H465 L550,318 H207 Z");
            for(int i=0;i<14;i++){
                double x=i<7?random.Next(0,211):random.Next(535,757),off=random.Next(-36,36);
                var shade=i%3==0?"284F40":i%3==1?"719064":"48694A";
                Line(shade,9,x,248,x+off,-12);
                for(int j=1;j<6;j++){
                    double y=248-j*45,xx=x+off*(248-y)/260;
                    Line("C6D399",2,xx-4,y,xx+4,y);
                    if((i+j)%2!=0)continue;
                    double dir=i%2==0?1:-1;
                    Line(shade,1.4,xx,y,xx+dir*70,y-21);
                    for(int a=1;a<=5;a++)Leaf(xx+a*12*dir,y-a*4,random.Next(24,48),dir>0?(a%2==0?-62:24):(a%2==0?218:146),shade);
                }
            }
            for(int i=0;i<70;i++){
                int x=i%2==0?random.Next(227):random.Next(529,756);
                Pool(i%2==0?"325A40":"567453",x,random.Next(232,261),random.Next(9,42),random.Next(6,22));
            }
        }
        void Paint(int scene,bool[] days){
            if(scene==2)Court();
            else {Sky(scene==0);if(scene==0)Cabin();else Lake();}
            for(int i=0;i<7;i++){
                double x=54+108*i,y=277;
                if(scene==0){
                    Pool("383C2F1B",x+5,y+10,29,4);
                    dc.DrawRoundedRectangle(Dye(days[i]?"FFF0CA":"8BF6D9AE"),null,new Rect(x-29,y-11,58,27),4,4);
                    if(days[i]){
                        Leaf(x-18,y+8,38,-20,"53754F");Leaf(x-17,y+8,24,-48,"8B9F51");
                        Line("DFECBA",1,x-19,y+9,x+8,y);
                    }
                }else if(scene==1){
                    Circle("90F1EFC8",1.5,x,y,days[i]?31:9,days[i]?7:2);
                    if(days[i]){
                        Circle("72FFEFCD",1.5,x,y,42,12);
                        Leaf(x-15,y+3,37,-10,"F7CC59");Leaf(x-7,y+4,22,-41,"FFEE97");
                    }
                }else {
                    Pool("44313D31",x+4,y+9,34,6);
                    Pool("6E7061",x,y+3,27,10);Pool("C0BD9D",x-3,y,23,7);
                    if(days[i]){Pool("3F5547",x+1,y-7,19,8);Pool("829076",x-2,y-10,13,4);Pool("EAB85F",x-1,y-17,10,5);}
                }
            }
        }
        internal static DrawingImage Render(DateTime monday,int scene,bool[] active){
            var group=new DrawingGroup();
            using(var d=group.Open()){
                d.PushClip(new RectangleGeometry(new Rect(0,0,Width,Height),14,14));
                new ActivityLandscape(d,monday.DayOfYear+scene*97).Paint(scene,active);
                d.Pop();
            }
            group.Freeze();return new DrawingImage(group);
        }
    }

    public sealed partial class DesktopController
    {
        ToolPane activityVista;
        int vistaScene=1;
        internal void OpenActivityVista(DateTime anchor)
        {
            if(!coachHost.TrainingEnabled||!MayPresent||disposed||exiting||eyes!=null&&eyes.Running)return;
            if(activityVista!=null){ShowTool(activityVista,false);return;}
            var book=Activities;
            var pane=activityVista=new ToolPane(window,L("林间小景","Forest keepsakes"),822,607);
            pane.View.Name="ActivityVistaWindow";EnableDialogEscapeClose(pane);
            DateTime week=WorkStatistics.WeekStart(anchor.Date);
            Action draw=null;
            draw=delegate{
                if(disposed||exiting||book!=Activities||eyes!=null&&eyes.Running){pane.View.Close();return;}
                pane.Body.Children.Clear();
                var labels=LanguageEnglish?new[]{"By the window","Lakeside","Bamboo court"}:new[]{"窗边","湖畔","竹庭"};
                var marks=LanguageEnglish?new[]{"leaf tags","ripples","stones"}:new[]{"叶签","涟漪","小石"};
                var head=ToolPane.Row(pane.Body);
                for(int i=0;i<labels.Length;i++){
                    int n=i;
                    pane.Button(head,labels[i],delegate{vistaScene=n;draw();},i==vistaScene).Name="VistaScene"+i;
                }
                head.Children.Add(MovementText("   "+week.ToString("yyyy.MM.dd")+"  —  "+week.AddDays(6).ToString("MM.dd"),13,"Muted"));
                var daily=book.Entries.Where(e=>e.Practiced&&e.Day>=week&&e.Day<week.AddDays(7)).Select(e=>e.Day).ToArray();
                var active=Enumerable.Range(0,7).Select(i=>daily.Contains(week.AddDays(i))).ToArray();
                var picture=new Image{Source=ActivityLandscape.Render(week,vistaScene,active),Stretch=Stretch.Uniform,
                    Name="ActivityLandscape",MaxHeight=318,Margin=new Thickness(0,8,0,6)};
                var caption=book.Damaged?L("暂无可读取的记录","Journal unavailable"):
                    (daily.Length==0?L("这周还没有确认练习的记录","No confirmed entries for this week"):
                     L("确认练习 ","Confirmed activity · ")+active.Count(x=>x)+L(" 天  ·  "," days  ·  ")+marks[vistaScene]);
                AutomationProperties.SetName(picture,labels[vistaScene]+" · "+caption);
                pane.Body.Children.Add(picture);
                var strip=new UniformGrid{Rows=1,Columns=7};
                pane.Body.Children.Add(strip);
                for(int i=0;i<7;i++){
                    var day=week.AddDays(i);
                    var b=pane.Button(strip,day.ToString(LanguageEnglish?"ddd d":"ddd d 日",CultureInfo.GetCultureInfo(LanguageEnglish?"en-US":"zh-CN")),
                        delegate{OpenActivityDay(day);},active[i]);
                    b.Name="VistaDay"+i;b.HorizontalAlignment=HorizontalAlignment.Stretch;b.Margin=new Thickness(2);
                    b.Padding=new Thickness(1,6,1,6);b.FontSize=12;b.ToolTip=day.ToString("yyyy.MM.dd")+L(" · 查看运动档案"," · Open journal");
                }
                pane.Body.Children.Add(MovementText(caption,14,"Ink",true));
                pane.Status.Text=book.Damaged?L("暂时无法读取运动档案。","Journal currently unavailable."):
                    L("每个确认练过的日子留一枚纪念。点日期查看，不增加工时或树木。","One keepsake per active day. Select a date to view entries. No work or tree credit.");
            };
            var share=ToolPane.Check(pane.Actions,L("漫步时显示本周纪念","Show this week in 3D"),book.GroveKeepsakes);
            share.Name="ShowWalkKeepsakes";
            share.ToolTip=L("只把本周七天是否练过交给本地林地。关闭后撤下。","Only seven yes/no marks are shown locally. Turning off removes them.");
            share.Click+=delegate{
                if(book!=Activities||!book.AllowKeepsakes(share.IsChecked==true)){
                    share.IsChecked=book.GroveKeepsakes;pane.Status.Text=L("未保存，请重新核对。","Not saved. Review your journal.");return;
                }
                SendKeepsakes(walk,true);
            };
            pane.Button(pane.Actions,L("‹ 上周","‹ Previous"),delegate{if(week.Year>1901)week=week.AddDays(-7);draw();},false);
            pane.Button(pane.Actions,L("本周","This week"),delegate{week=WorkStatistics.WeekStart(DateTime.Today);draw();},false);
            pane.Button(pane.Actions,L("下周 ›","Next ›"),delegate{if(week.Year<9998)week=week.AddDays(7);draw();},false);
            pane.Button(pane.Actions,L("运动周报","Week review"),delegate{OpenActivityReview(week);},false);
            pane.Button(pane.Actions,L("关闭","Close"),pane.View.Close,false);
            book.Changed+=draw;
            pane.View.Closed+=delegate{book.Changed-=draw;if(activityVista==pane)activityVista=null;};
            draw();ShowTool(pane,false);
        }
    }
}
