// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Windows;
using System.Windows.Media;

namespace Forestime.Light
{
    // 只画线性近似色样，不捕获屏幕。亮度、色温只重染这张插画，不接触任何显示设备。
    internal sealed class LightIllustration : FrameworkElement
    {
        int brightness = 100, warmth = 6500;
        bool english, gamma;
        public void SetSample(int percent, int kelvin, bool en,bool calibrated)
        {
            if (brightness == percent && warmth == kelvin && english == en && gamma==calibrated) return;
            brightness = percent; warmth = kelvin; english = en;gamma=calibrated;
            InvalidateVisual();
        }

        readonly Dictionary<int, SolidColorBrush> shades = new Dictionary<int, SolidColorBrush>();
        readonly List<Tuple<LinearGradientBrush,int,int>> gradients = new List<Tuple<LinearGradientBrush,int,int>>();
        DrawingGroup scene;
        double r, g, b, redBase, greenBase;
        static byte Tone(int c, double gain,double offset=0) { return (byte)Math.Round(Math.Max(0, Math.Min(255, c * gain+offset))); }
        Color Shade(int rgb)
        {
            return Color.FromRgb(Tone(rgb >> 16,r,redBase),Tone((rgb >> 8)&255,g,greenBase),Tone(rgb&255,b));
        }
        SolidColorBrush Mix(int rgb)
        {
            SolidColorBrush brush;
            if (!shades.TryGetValue(rgb, out brush))
            {
                brush = new SolidColorBrush(Shade(rgb));
                shades.Add(rgb, brush);
            }
            return brush;
        }
        Brush Wash(int top, int bottom)
        {
            var s = new LinearGradientBrush(Mix(top).Color, Mix(bottom).Color, 90);
            gradients.Add(Tuple.Create(s,top,bottom));
            return s;
        }
        void Cut(DrawingContext c, int rgb, params double[] xy)
        {
            var edge = new StreamGeometry();
            using (var pen = edge.Open())
            {
                pen.BeginFigure(new Point(xy[0], xy[1]),true,true);
                for(int j=2;j<xy.Length;j+=2)pen.LineTo(new Point(xy[j],xy[j+1]),false,false);
            }
            edge.Freeze();
            c.DrawGeometry(Mix(rgb), null, edge);
        }
        void Pine(DrawingContext c, double x, double y, double height, int light, int shade)
        {
            double h = height / 90;
            c.DrawRectangle(Mix(shade),null,new Rect(x-h,y-height,2*h,height));
            for(int i=0;i<4;i++)
            {
                double w = (9+i*3) * h, head=y-height + i*height*.165;
                double baseY = head + height*(.29 + .025*i);
                Cut(c, light, x, head, x-w, baseY, x,baseY-4*h);
                Cut(c, shade, x, head, x+w, baseY+1, x,baseY-3*h);
            }
        }
        void Scene(DrawingContext c)
        {
            c.DrawRectangle(Wash(0xBEDFD7,0xFDF2D2),null,new Rect(0,0,1000,157));
            c.DrawEllipse(Mix(0xFFFADC),null,new Point(675,68),42,42);
            Cut(c,0xF2F4DE, 194,51, 214,48,228,42,240,41,254,46,270,45,289,51,319,54,223,54);
            Cut(c,0xEEF4DD, 391,36,401,33,407,31,420,30,427,33,462,36);
            Cut(c,0xFFF7DD, 730,61,753,59,777,55,799,59,810,58,834,63,748,63);
            Cut(c,0xA7C7B6, 0,147,0,77,63,62,106,53,185,95,246,86,280,95,352,51,388,76,417,68,
                469,98,514,86,541,73,565,69,630,100,674,89,718,91,759,72,831,87,893,58,1000,72,1000,157);
            Cut(c,0x7DAAA1,0,149,0,93,86,75,161,113,219,109,278,84,313,88,419,122,513,106,584,75,628,60,
                653,74,693,81,758,118,822,98,874,102,932,87,1000,110,1000,157);
            Cut(c,0x588E81,0,157,0,125,88,93,124,97,227,128,274,113,342,108,448,139,
                514,133,547,128,677,138,735,123,757,120,829,82,870,97,1000,119,1000,157);
            var rng = new Random(173);
            for(int i=0;i<119;i++)
            {
                double x=i*8.6;
                double h=11 + Math.Sin(i*.27)*4 + (1-Math.Sin(x*Math.PI/1000))*31 + 9*rng.NextDouble();
                Pine(c,x,158,h,0x517E70,0x487866);
            }
            c.DrawRectangle(Wash(0xABCDBC,0x64968C),null,new Rect(0,156,1000,78));
            for(int i=0;i<69;i++)
            {
                double depth=rng.NextDouble();
                c.DrawRoundedRectangle(Mix(i%2==0?0xF8F2CF:0xCEE2C5),null,
                    new Rect(595+depth*117+rng.Next(-154,99),158+depth*71,3+rng.Next(33),i%2==0?1.6:1),1,1);
            }
            Cut(c,0x306253,1000,100,870,131,799,146,664,157,788,163,729,167,794,172,1000,177);
            for(int i=0;i<25;i++)
                Pine(c,745+i*11,153.0-i*1.4,30+rng.Next(36),0x3C7367,0x27584F);
            Cut(c,0x3A7061,0,96,148,124,221,142,280,147,336,158,417,163,465,171,349,179,440,184,185,195,0,198);
            // 湖畔木屋与小径
            Cut(c,0xE9C395,253,162,304,139,358,141,358,163);
            Cut(c,0xAD7752,250,143,272,122,294,143,294,162,250,162);
            Cut(c,0x22483F,241,144,271,116,339,116,368,144,296,144,272,125,251,144);
            c.DrawRectangle(Mix(0x9D6653),null,new Rect(314,105,10,15));
            c.DrawRectangle(Mix(0x22483F),null,new Rect(265,147,11,15));
            c.DrawRectangle(Mix(0xFFF3B5),null,new Rect(254,147,7,8));
            c.DrawRectangle(Mix(0xFFF3B5),null,new Rect(281,147,7,8));
            for(int i=0;i<3;i++)c.DrawRectangle(Mix(0xFFF3B5),null,new Rect(302+i*18,147,11,10));
            Cut(c,0xD2B380,266,162,275,162,300,167,257,173,292,178,272,178,233,172,288,167);
            Pine(c,232,171,86,0x24574C,0x224B40);
            Pine(c,379,166,48,0x2F6253,0x234C40);
            Cut(c,0x184A40,0,130,114,159,226,179,324,190,290,196,383,200,471,211,338,218,438,228,0,232);
            Cut(c,0x214E49,1000,113,896,161,838,182,813,184,711,198,881,209,753,213,689,226,1000,234);
            for(int i=0;i<11;i++) Pine(c,10+i*16,188+i*.4,48+(11-i)*8+rng.Next(40),0x2F6152,0x153E39);
            for(int i=0;i<9;i++) Pine(c,850+i*19,198-i*2,48+i*9+rng.Next(34),0x315E4F,0x193D39);
            // 一艘小帆船压在水线上
            Cut(c,0xFCF4CF,546,148,546,188,527,188);
            Cut(c,0xE1B779,550,157,550,188,562,188);
            Cut(c,0x2E554A,521,191,567,191,559,196,528,196);
            for(int i=0;i<3;i++)
            {
                double x=480+i*31,y=new[]{48,32,38}[i];
                Cut(c,0x466E61,x-9,y-2,x-1,y+1,x+3,y-2,x+10,y-3,x+4,y,x,y+5);
            }
        }
        protected override void OnRender(DrawingContext d)
        {
            double width=ActualWidth, height=ActualHeight, bottom=31;
            if(width<100 || height<40)return;
            redBase=greenBase=0;
            if(gamma){
                var v=GammaLease.Gains(brightness,warmth);
                r=v[0];g=v[1];b=v[2];
            }else{
                var veil=Veil.Tint(brightness,warmth);
                var alpha=veil.A/255.0;
                r=g=b=1-alpha;redBase=veil.R*alpha;greenBase=veil.G*alpha;
            }
            // 景物几何固定。拖动滑块时复用绘图，只有颜色、灰阶和示例文字需要更新。
            if(scene==null){
                scene=new DrawingGroup();
                using(var context=scene.Open())Scene(context);
            }else{
                foreach(var item in shades)item.Value.Color=Shade(item.Key);
                foreach(var gradient in gradients){
                    gradient.Item1.GradientStops[0].Color=Shade(gradient.Item2);
                    gradient.Item1.GradientStops[1].Color=Shade(gradient.Item3);
                }
            }
            d.PushClip(new RectangleGeometry(new Rect(0,0,width,height),14,14));
            d.PushTransform(new ScaleTransform(width/1000,(height-bottom)/230));
            d.DrawDrawing(scene);
            d.Pop();
            d.DrawRectangle(Mix(0xFAFBF6),null,new Rect(0,height-bottom,width,bottom));
            var text = new FormattedText(english ? "Aa  128  Light" : "Aa  128  柔光", CultureInfo.InvariantCulture,FlowDirection.LeftToRight,
                new Typeface("Microsoft YaHei UI"),12,Mix(0x263733),VisualTreeHelper.GetDpi(this).PixelsPerDip);
            d.DrawText(text,new Point(14,height-24));
            double x0=118, w=(width-x0-14)/9;
            if (w>2)
            {
                for(int i=0;i<9;i++)
                {
                    int gray=i==8?255:i*32;
                    d.DrawRoundedRectangle(Mix(gray*0x010101),i==8?new Pen(Mix(0xDDDED7),1):null,
                        new Rect(x0+i*w,height-23.5,w-2,16),2.5,2.5);
                }
            }
            d.Pop();
        }
    }
}
