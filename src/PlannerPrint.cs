// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace Forestime
{
    public sealed partial class DesktopController
    {
        byte[] ChartImage(IEnumerable<OutlineRow> rows,Dictionary<string,List<DateTime>> worked,bool projects,bool png,int page,int count)
        {
            var body=new StackPanel();
            body.Children.Add(ChartHeading(true));
            body.Children.Add(PlanChartRow(null,null,true,false));
            foreach(var r in rows)
            {
                body.Children.Add(PlanChartRow(r,worked,true,projects));
                body.Children.Add(new Border {Height=1,Background=UiTheme.Get("Line")});
            }
            var footer=PText("F O R E S T I M E     /     "+L("我的计划","My plans")+"        "+page+" / "+count);
            footer.Margin=new Thickness(0,14,0,0);body.Children.Add(footer);
            var box=PCard(body,"Paper",0,24);
            box.Width=1280;
            if(!png)box.Height=905;
            TextBlock.SetFontFamily(box,window.FontFamily);
            box.Measure(new Size(1280,Double.PositiveInfinity));
            int height=(int)Math.Ceiling(box.DesiredSize.Height);
            box.Arrange(new Rect(0,0,1280,height));box.UpdateLayout();
            int factor=png&&height>3800?1:2;
            var bitmap=new RenderTargetBitmap(1280*factor,height*factor,96*factor,96*factor,PixelFormats.Pbgra32);
            bitmap.Render(box);
            BitmapEncoder encoder=png?(BitmapEncoder)new PngBitmapEncoder():new JpegBitmapEncoder {QualityLevel=97};
            encoder.Frames.Add(BitmapFrame.Create(bitmap));
            using(var ms=new MemoryStream()){encoder.Save(ms);return ms.ToArray();}
        }

        byte[] ChartFile(List<PlanSummary> rows,bool projects,bool png)
        {
            if (rows.Count==0)throw new ArgumentException(L("当前没有可导出的计划。","No plans to export."));
            if(png&&rows.Count>120)throw new ArgumentException(L("图片最多 120 行，请筛选项目或改用分页 PDF。","Filter to 120 rows for PNG, or choose PDF."));
            var outline=Outline(rows,true);
            var worked=RecordedPlanDays();
            if(png)return ChartImage(outline,worked,projects,true,1,1);
            // 固定 A4 横向，每页重画表头。图片由与屏幕相同的 WPF 控件绘制，不调用系统打印机。
            const int perPage=13;
            int count=(outline.Count+perPage-1)/perPage;
            using(var output=new MemoryStream())
            {
                var offsets=new List<long>{0};
                Action<string> put=s=>{byte[] b=Encoding.ASCII.GetBytes(s);output.Write(b,0,b.Length);};
                Action begin=()=>{int n=offsets.Count;offsets.Add(output.Position);put(n+" 0 obj\n");};
                put("%PDF-1.4\n");
                begin();put("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
                begin();put("<< /Type /Pages /Count "+count+" /Kids ["+String.Join(" ",Enumerable.Range(0,count).Select(i=>(3+3*i)+" 0 R"))+"] >>\nendobj\n");
                for(int i=0;i<count;i++)
                {
                    byte[] jpeg=ChartImage(outline.Skip(i*perPage).Take(perPage),worked,projects,false,i+1,count);
                    int image=4+i*3;
                    begin();put("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im "+image+" 0 R >> >> /Contents "+(image+1)+" 0 R >>\nendobj\n");
                    begin();put("<< /Type /XObject /Subtype /Image /Width 2560 /Height 1810 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+jpeg.Length+" >>\nstream\n");
                    output.Write(jpeg,0,jpeg.Length);put("\nendstream\nendobj\n");
                    string op="q 842 0 0 595 0 0 cm /Im Do Q\n";
                    begin();put("<< /Length "+op.Length+" >>\nstream\n"+op+"endstream\nendobj\n");
                }
                long xref=output.Position;
                put("xref\n0 "+offsets.Count+"\n0000000000 65535 f \n");
                foreach(long pos in offsets.Skip(1))put(pos.ToString("D10",CultureInfo.InvariantCulture)+" 00000 n \n");
                put("trailer\n<< /Root 1 0 R /Size "+offsets.Count+" >>\nstartxref\n"+xref+"\n%%EOF\n");
                return output.ToArray();
            }
        }
    }
}
