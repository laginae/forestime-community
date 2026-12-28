// SPDX-License-Identifier: MPL-2.0
using System;
using System.Windows;
using System.Windows.Media;

namespace Forestime
{
    // 全部用 WPF 矢量绘制。四季负责地表和枝叶，时段负责天空与光线。
    internal sealed class GroveArt
    {
        const int Spring = 1, Summer = 2, Autumn = 3, Winter = 4;
        const int Dawn = 1, Noon = 2, Dusk = 3, Night = 4;
        readonly int season, light;
        readonly bool raised;
        readonly string[] ground;
        readonly Random scatter;
        static readonly string[][] Seasons = {
            "E1EDCD C7DFA5 94BB89 D3E5DE B2CBB9 789D84 FBF3CF".Split(' '),
            "C3E1AB 95C98A 6FA678 C0DEE0 87B9B0 537F76 F4DEAD".Split(' '),
            "F1DB9D E2BD77 C99159 EBD5AE CCAD81 8F7A5F FFE6B0".Split(' '),
            "F8FBFF E3EFF3 C0D8DB D7E6EE ABC8D4 7397A2 DDE6EF".Split(' ')
        };
        static readonly string[][] Sky = {
            "91BFCD FAD7B1 FFF2C8".Split(' '), "A6D3DB F8F4D5 FFF6B1".Split(' '),
            "927F9E F4AB80 FFE59C".Split(' '), "192F4B 547889 EFF2D0".Split(' ')
        };
        internal GroveArt(int season, int light, bool raised)
        {
            this.season = season; this.light = light; this.raised = raised;
            ground = Seasons[season - 1];
            scatter = new Random(380 + season);
        }

        static Color Rgb(string code)
        {
            if (code[0] == '#') code = code.Substring(1);
            int value = Convert.ToInt32(code, 16);
            return Color.FromRgb((byte)(value >> 16), (byte)(value >> 8), (byte)value);
        }

        static Color Mix(Color a, Color b, double amount)
        {
            return Color.FromRgb((byte)(a.R + (b.R - a.R) * amount), (byte)(a.G + (b.G - a.G) * amount), (byte)(a.B + (b.B - a.B) * amount));
        }
        Color Lit(Color c)
        {
            if (light == Night) return Mix(c, Rgb("122C4C"), .52);
            if (light == Dusk) return Mix(c, Rgb("DB7F59"), .23);
            return light == Dawn ? Mix(c, Rgb("FFE5C1"), .17) : c;
        }
        SolidColorBrush Shade(string code) { return new SolidColorBrush(Lit(Rgb(code))); }
        static SolidColorBrush Solid(string value) { return new SolidColorBrush(Rgb(value)); }
        static void Shape(DrawingContext ctx, Brush fill, string geometry)
        {
            ctx.DrawGeometry(fill, null, Geometry.Parse(geometry));
        }
        static void Stroke(DrawingContext ctx, Brush ink, double width, string geometry)
        {
            var pen = new Pen(ink, width) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round, LineJoin = PenLineJoin.Round };
            ctx.DrawGeometry(null, pen, Geometry.Parse(geometry));
        }
        static void Oval(DrawingContext ctx, Brush fill, double x, double y, double rx, double ry)
        {
            ctx.DrawEllipse(fill, null, new Point(x, y), rx, ry);
        }

        void Horizon(DrawingContext d)
        {
            var sky = Sky[light - 1];
            Color start = Rgb(sky[0]), finish = Rgb(sky[1]);
            if (season == Winter && light == Noon) finish = Rgb("ECF2F7");
            var skyGradient = new LinearGradientBrush(start, finish, new Point(.5, 0), new Point(.5, .58));
            d.DrawRectangle(skyGradient, null, new Rect(0, 0, 560, 258));
            int sunX = light == Dawn ? 106 : light == Dusk ? 388 : 459;
            int sunY = raised ? 39 : light == Noon ? 42 : 56;
            if (light == Night)
            {
                var stars = Solid("F1F7E4");
                for (int i = 0; i < 44; i++)
                {
                    double x = scatter.Next(12, 543), y = scatter.Next(6, 84);
                    if (Math.Abs(x - sunX) < 26) continue;
                    double r = .45 + scatter.NextDouble() * .85;
                    Oval(d, stars, x, y, r, r);
                }
            }
            var glow = new RadialGradientBrush(Rgb(sky[2]), Color.FromArgb(0, 251, 246, 181)) { Opacity = light == Night ? .24 : .45 };
            Oval(d, glow, sunX, sunY, 80, 80);
            if (light == Night)
            {
                var moon = new CombinedGeometry(GeometryCombineMode.Exclude,
                    new EllipseGeometry(new Point(sunX, sunY), 15, 15),
                    new EllipseGeometry(new Point(sunX + 6, sunY - 5), 13, 13));
                d.DrawGeometry(Solid(sky[2]), null, moon);
            }
            else Oval(d, Solid(sky[2]), sunX, sunY, 19, 19);

            d.PushOpacity(light == Night ? .10 : .53);
            var cloud = Solid("FFFFFF");
            Shape(d, cloud, "M28,40 Q34,34 44,35 C52,20 67,24 71,29 Q82,28 88,35 Q104,35 109,40 Z M176,53 Q189,46 201,48 Q213,34 227,48 Q235,44 247,53 Z M453,72 Q467,63 478,66 Q493,48 510,64 Q524,60 535,71 Z");
            d.Pop();
            if (light != Night)
                Stroke(d, Shade(ground[5]), 1.6, "M301 36 Q306 35 309 40 Q310 35 316 33 M326 27 Q330 26 332 30 Q334 26 338 26 M282 26 Q285 25 288 29 Q290 25 295 24");
            d.PushOpacity(raised ? .30 : .87);
            Shape(d, Shade(ground[3]), "M0 101 Q38 86 80 87 Q115 87 148 60 C167 48 196 91 224 84 Q269 71 294 67 Q337 58 383 93 Q416 97 461 88 Q531 68 560 80 V258 H0 Z");
            if (season == Winter)
                Shape(d, Shade("F3FAFC"), "M104 80 L148 60 Q160 52 188 74 L162 68 L158 72 L148 68 L136 75 L136 71 Z M266 73 Q307 57 338 72 L309 67 L299 73 L291 68 Z");
            Shape(d, Shade(ground[4]), "M0,82 Q61,83 126,116 Q174,137 253,101 Q312,73 385,112 Q432,117 480,97 Q519,79 560,90 V258 H0 Z");
            d.Pop();
            if (raised)
            {
                var fog = new LinearGradientBrush(Color.FromArgb(0, 255, 255, 255), Lit(Rgb(ground[3])), new Point(.5, 0), new Point(.5, .58));
                d.DrawRectangle(fog, null, new Rect(0, 64, 560, 194));
            }
        }

        void Meadow(DrawingContext d)
        {
            var distance = Shade(ground[5]); distance.Opacity = .38;
            for (int i = 0; i < 68; i++)
            {
                double x = i * 8.5, y = 129 + 7 * Math.Sin(.023 * x), scale = .34 + scatter.NextDouble() * .52;
                d.PushTransform(new TranslateTransform(x, y)); d.PushTransform(new ScaleTransform(scale, scale));
                Shape(d, distance, "M0 -37 L-9 -20 L-5 -20 L-13 -7 L-7 -8 L-15 4 L15 4 L7 -8 L12 -7 L4 -21 L9 -20 Z"); d.Pop(); d.Pop();
            }
            Shape(d, Shade(ground[0]), "M0 117 C95 135 182 107 279 142 C351 120 440 112 560 127 V258 H0Z");
            Shape(d, Shade(ground[1]), "M0 159 Q93 122 178 145 Q278 172 360 141 Q466 112 560 148 V258 H0Z");
            Shape(d, Shade(ground[2]), "M0 197 Q104 151 235 185 Q303 209 405 171 Q505 143 560 165 V258 H0Z");
            Shape(d, Shade(ground[1]), "M0 222 Q94 188 221 213 Q321 241 409 206 Q482 184 560 202 V258 H0Z");
            Shape(d, Shade(light == Night ? "A2D2DC" : "90CDCE"), "M389 123 Q363 137 377 145 Q402 161 388 171 C364 184 305 183 304 207 Q300 222 353 232 Q376 240 334 258 H376 Q397 235 364 223 C302 207 329 198 379 183 Q420 169 389 148 Q362 142 398 123 Z");
            Stroke(d, Shade("E1F3EE"), 1.5, "M383 151 Q398 159 393 163 M325 211 Q330 216 345 218 M373 240 Q375 247 365 251");
            Shape(d, Shade(ground[6]), "M195,258 Q255 234 233 213 C221 195 268 190 297 181 Q324 175 353 183 L355 190 Q326 184 301 189 C270 201 237 200 253 211 Q275 235 242 258 Z");
            Stroke(d, Shade("8B6A50"), 10, "M344 184 L362 195");
            Stroke(d, Shade("D8AE7B"), 7, "M344 184 L362 195");
            ScatterPlants(d, 116);
        }

        void Island(DrawingContext d)
        {
            var shadow = Shade("496657"); shadow.Opacity = .19;
            Oval(d, shadow, 290, 171, 221, 73);
            Shape(d, Shade("957A55"), "M48,139 Q46,133 61,129 L280,68 Q292,64 309,70 L501,131 Q515,136 510,147 L507,156 Q506,160 492,166 L295,238 Q284,242 271,237 L62,164 Q48,160 48,151 Z");
            Shape(d, Shade("C3A77E"), "M49,140 L278,217 Q286,221 294,216 L292,238 Q283,241 271,237 L62,164 Q48,160 48,151 Z");
            Shape(d, Shade(ground[2]), "M49,137 Q46,131 60,127 L279,58 Q294,53 308,59 L502,124 Q516,130 510,139 L507,147 Q504,152 487,157 L295,224 Q283,229 267,223 L60,151 Q50,148 49,143 Z");
            var top = Geometry.Parse("M49,135 Q48,130 62,125 L278,56 Q293,51 309,57 L502,122 Q518,128 501,136 L295,211 Q283,216 266,210 L61,142 Q50,139 49,135 Z");
            var hill = new LinearGradientBrush(Lit(Rgb(ground[0])), Lit(Rgb(ground[2])), new Point(.1, 0), new Point(.9, 1));
            d.DrawGeometry(hill, null, top);
            d.PushClip(top);
            var patch = Shade(ground[0]); patch.Opacity = .45;
            Shape(d, patch, "M89,130 Q133,109 183,104 Q214,105 211,113 Q184,126 152,130 Q111,142 89,130 Z M339,155 Q377,140 405,143 Q421,147 407,154 Q392,159 356,162 Q332,164 339,155 Z");
            Shape(d, Shade("8DC5C7"), "M337,67 Q337,87 307,100 Q281,112 282,123 Q283,133 303,141 Q326,153 302,166 Q276,179 261,207 L272,211 Q285,184 312,172 Q343,155 313,139 Q278,125 301,111 Q341,90 348,71 Z");
            Stroke(d, Shade("D4EFEC"), 1.6, "M341,69 Q336,90 306,103 Q275,119 291,131 M323,152 Q328,161 308,171 Q283,183 269,205");
            Stroke(d, Shade(ground[6]), 6, "M129,165 Q172,170 197,155 Q224,140 253,146 Q275,150 291,144 M315,136 Q353,128 379,119 Q408,110 435,111");
            Stroke(d, Shade("826349"), 10, "M289,145 L318,134");
            Stroke(d, Shade("DEB884"), 7, "M289,145 L318,134");
            for (int j = 0; j < 5; j++)Stroke(d, Shade("B89368"), .9, "M" + (292 + 6 * j) + " " + (140 - 2 * j) + " l3 8");
            ScatterPlants(d, 135);
            d.Pop();
        }

        void ScatterPlants(DrawingContext d, int count)
        {
            var stems = Shade(ground[5]); stems.Opacity = .62;
            var petals = Shade(season == Autumn ? "C87239" : season == Spring ? "F7B2B3" : "FFEDAB");
            for (int i = 0; i < count; i++)
            {
                double x = scatter.Next(7, 551), y = raised ? scatter.Next(62, 211) : scatter.Next(151, 255);
                if (Math.Abs(x - 342) < 29 && y > 162 && !raised) continue;
                if (season == Winter) { Oval(d, Shade("FDFEFF"), x, y, 3.8, 1.5); continue; }
                d.PushTransform(new TranslateTransform(x, y));
                if (i % 4 == 0) Stroke(d, stems, 1.4, "M-3,-4 L0,0 L3,-6");
                else if (i % 3 == 0 && season == Spring)
                {
                    Oval(d, petals, -2, -2, 2.5, 2.5); Oval(d, petals, 2, -1, 2.6, 2.6); Oval(d, petals, 0, -4, 2.2, 2);
                    Oval(d, Shade("FFF6BB"), 0, -2, 1.4, 1.5);
                }
                else if (season == Autumn) Shape(d, petals, "M-4,0 Q-3,-4 3,-2 Q3,1 -4,0 Z");
                else Oval(d, i % 5 == 0 ? petals : stems, 0, 0, 1.8, 1.2);
                d.Pop();
            }
        }

        internal ImageSource Backdrop()
        {
            var picture = new DrawingGroup();
            using (var d = picture.Open())
            {
                d.PushClip(new RectangleGeometry(new Rect(0, 0, 560, 258), 16, 16));
                Horizon(d);
                if (raised) Island(d); else Meadow(d);
                if (season == Winter)
                {
                    var flake = Solid("FFFFFF"); flake.Opacity = .78;
                    for (int i = 0; i < 70; i++) { double r = scatter.NextDouble() * 1.6 + .5; Oval(d, flake, scatter.Next(8, 552), scatter.Next(5, 213), r, r); }
                }
                d.Pop();
            }
            picture.Freeze();return new DrawingImage(picture);
        }

        internal ImageSource Crown(ImageSource original, int species)
        {
            var picture = (DrawingGroup)((DrawingImage)original).Drawing.Clone();
            for (int i = 2; i < picture.Children.Count; i++)
            {
                var element = picture.Children[i] as GeometryDrawing;
                if (element == null || !(element.Brush is SolidColorBrush)) continue;
                Color c = ((SolidColorBrush)element.Brush).Color;
                if (i >= 3)
                {
                    if (season == Spring) c = Mix(c, Rgb(species == 3 ? "FFADC5" : "B7D880"), species == 3 ? .35 : .14);
                    if (season == Summer) c = Mix(c, Rgb("488A4B"), species == 2 ? .20 : .11);
                    if (season == Autumn) c = Mix(c, Rgb(species == 1 ? "CE6528" : "FFB52E"), species == 1 ? .59 : species == 2 ? .32 : .08);
                    if (season == Winter) c = Mix(c, Rgb("9BC1CA"), .32);
                }
                element.Brush = new SolidColorBrush(Lit(c));
            }
            if (season == Winter)
            {
                string cap = species == 0 ? "M40 10 L30 29 L36 27 L33 33 L40 30 L47 32 L45 27 L51 30 Z M26 49 Q33 53 51 48 L57 55 L48 54 L44 57 L36 55 L33 57 L22 55 Z" :
                    "M15,35 Q13,23 27,22 Q32,10 44,15 Q60,10 65,26 Q71,27 69,34 Q62,29 56,33 L49,28 Q41,34 34,29 Q22,30 15,35 Z";
                picture.Children.Add(new GeometryDrawing(light == Night ? Solid("BCD8DC") : Shade("F6FFFF"), null, Geometry.Parse(cap)));
            }
            else if (season == Spring && species == 3)
            {
                foreach (var p in new[]{new Point(25, 32),new Point(35, 21),new Point(54, 40),new Point(36, 53),new Point(68, 48)})
                    picture.Children.Add(new GeometryDrawing(Shade("FFF0ED"), null, new EllipseGeometry(p, 3.3, 3.3)));
            }
            picture.Freeze();return new DrawingImage(picture);
        }

        internal static ImageSource Bud()
        {
            var picture = new DrawingGroup();
            using (var d = picture.Open())
            {
                Oval(d, new SolidColorBrush(Color.FromArgb(56, 34, 45, 30)), 15, 30, 13, 2.5);
                Stroke(d, Solid("486648"), 2, "M15 29 Q18 18 13 12");
                Shape(d, Solid("67924F"), "M15 18 Q1 19 1 6 Q13 5 15 18 Z");
                Shape(d, Solid("98BE66"), "M16 14 Q14 2 30 1 Q28 14 16 14 Z");
                Stroke(d, Solid("C4E69B"), 1, "M6 10 L14 17 M24 6 L18 12");
            }
            picture.Freeze();return new DrawingImage(picture);
        }

        internal static ImageSource Guest(int guest)
        {
            var picture = new DrawingGroup();
            using (var d = picture.Open())
            {
                var shadow = new SolidColorBrush(Color.FromArgb(52, 48, 60, 41));
                var dark = Solid("413931");
                if (guest == 1)
                {
                    // 回头的小鹿
                    var fur = Solid("C17B47"); var flank = Solid("A95F39"); var cream = Solid("FFE5BD");
                    Oval(d, shadow, 25, 49, 20, 3);
                    Stroke(d, flank, 3, "M15 32 L15 47 M35 33 L31 48");
                    Shape(d, cream, "M12,25 Q5,16 3,24 Q4,31 13,30 Z");
                    Shape(d, fur, "M9 30 Q9 20 22 23 Q34 26 35 12 L41 15 L37 31 Q38 38 29 38 L16 39 Q8 37 9 30 Z");
                    Stroke(d, fur, 3.5, "M12 32 L9 48 M34 33 L37 48");
                    Stroke(d, dark, 2.5, "M9 48 L10 49 M37 48 L39 49");
                    Shape(d, flank, "M36 12 Q25 12 25 4 Q34 4 36 12 Z M42 10 Q44 2 51 3 Q50 10 42 12 Z");
                    Oval(d, fur, 40, 14, 8, 8);Oval(d, cream, 45, 18, 6, 4);Oval(d, dark, 50, 17, 1.7, 1.5);Oval(d, dark, 41, 12, 1.5, 1.7);
                    Stroke(d, cream, 2.5, "M40 20 Q39 27 36 29");
                    foreach (var p in new[]{new Point(14, 27),new Point(20, 30),new Point(23, 26),new Point(27, 31)})
                        Oval(d, cream, p.X, p.Y, 1.4, 1.2);
                }
                else if (guest == 2)
                {
                    var fur = Solid("FFFDF4");var inner = Solid("E8B9AE");
                    Oval(d, shadow, 19, 36, 16, 3);
                    Oval(d, fur, 22, 26, 11, 10);Oval(d, fur, 32, 27, 4, 4);
                    Shape(d, fur, "M10 17 Q1 1 7 1 Q12 1 14 15 Q17 -1 22 3 Q25 8 16 18 Z");
                    Stroke(d, inner, 1.9, "M8 5 L11 13 M20 6 L16 14");
                    Oval(d, fur, 12, 21, 9, 8);Oval(d, dark, 9, 20, 1.5, 1.6);Oval(d, inner, 4, 23, 1.2, 1);
                    Oval(d, fur, 14, 34, 7, 2.3);Oval(d, fur, 23, 34, 6, 2.3);
                    Stroke(d, Solid("DEDCCB"), 1.3, "M16 27 Q20 31 18 33");Oval(d, inner, 12, 24, 2, 1);
                }
                else
                {
                    var glow = new RadialGradientBrush(Rgb("FEFD8F"), Color.FromArgb(0, 222, 255, 54));
                    foreach (var p in new[]{new Point(12, 42),new Point(35, 24),new Point(54, 38),new Point(66, 10),new Point(82, 30)})
                    {
                        Oval(d, glow, p.X, p.Y, 10, 10);Oval(d, Solid("FFFFBB"), p.X, p.Y, 1.6, 1.6);
                    }
                }
            }
            picture.Freeze();return new DrawingImage(picture);
        }
    }
}
