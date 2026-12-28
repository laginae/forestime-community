// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Text;
using System.Security.Cryptography;
using System.Collections.Generic;
using System.Linq;
using System.Globalization;
using System.Runtime.Serialization;
using G = System.Drawing;

namespace Forestime
{
    // 与普通随手记、home-state 和迁移包分开。书页只记引用，读取时重新投影。
    [DataContract]
    internal sealed class YearShelf
    {
        [DataContract] internal sealed class Pin
        {
            [DataMember] public string id, mark, project, day, version, time;
        }
        [DataContract] internal sealed class Letter
        {
            [DataMember] public string id, due, text;
            [DataMember] public bool archived;
        }
        [DataMember] public int Schema = 1;
        [DataMember] public List<Pin> pages = new List<Pin>();
        [DataMember] public List<Letter> letters = new List<Letter>();
        [DataMember] public string[] views = new string[3];
        const string Filename = "yearbook-local.dat";
        const int MaxLength = 512 * 1024;
        public static void Clear(string dir) { File.Delete(Path.Combine(dir, Filename)); }
        public static YearShelf Read(string dir)
        {
            string path = Path.Combine(dir, Filename);
            if (!File.Exists(path)) return new YearShelf();
            if (new FileInfo(path).Length > MaxLength) throw new InvalidDataException();
            var data = ProtectedData.Unprotect(File.ReadAllBytes(path), null, DataProtectionScope.CurrentUser);
            try
            {
                var copy = LocalFiles.Parse<YearShelf>(LocalFiles.Utf8.GetString(data));
                if (copy == null || copy.Schema != 1 || copy.pages == null || copy.letters == null ||
                    copy.views == null || copy.views.Length != 3 || copy.pages.Count > 128 || copy.letters.Count > 256 ||
                    copy.pages.Any(p => p == null || !LocalFiles.IsDay(p.day) || String.IsNullOrEmpty(p.id)) ||
                    copy.letters.Any(l => l == null || !LocalFiles.IsDay(l.due) || String.IsNullOrEmpty(l.id)))
                    throw new InvalidDataException();
                return copy;
            }
            finally { Array.Clear(data, 0, data.Length); }
        }
        public void Write(string dir)
        {
            var data = LocalFiles.Utf8.GetBytes(LocalFiles.Json(this));
            try
            {
                var enc = ProtectedData.Protect(data, null, DataProtectionScope.CurrentUser);
                if (enc.Length > MaxLength) throw new IOException();
                LocalFiles.Atomic(Path.Combine(dir, Filename), enc);
            }
            finally { Array.Clear(data, 0, data.Length); }
        }
        internal static bool IsView(string raw)
        {
            if (String.IsNullOrEmpty(raw) || raw.Length>148) return false;
            string[] a=raw.Split(',');
            if (a.Length!=9 || !(new[] {"","hut","library","cloudchain","skyisland","skybridge"}).Contains(a[4]) ||
                !(new[] {"","west","window","fire","sofa"}).Contains(a[5])) return false;
            double[] limits={240,250000,7,1.65,0,0,4,4,8};
            for(int i=0;i<a.Length;i++){
                if(i==4||i==5)continue;
                double v;
                if(!Double.TryParse(a[i],NumberStyles.AllowDecimalPoint|NumberStyles.AllowLeadingSign,CultureInfo.InvariantCulture,out v) ||
                    Double.IsNaN(v) || Math.Abs(v)>limits[i] || (i>=6 && (v<0||v!=Math.Truncate(v))))return false;
            }
            return true;
        }
        internal string LetterAction(string action, string id, string text, DateTime today)
        {
            var l=letters.Find(a=>a.id==id);
            if(action=="write"){
                if(String.IsNullOrWhiteSpace(text)||text.Length>144||text.Any(c=>Char.IsControl(c)&&c!='\n'&&c!='\r'))
                    throw new ArgumentException("短笺请写 1 至 144 个字。");
                if(id=="new"){
                    if(letters.Count>=256)throw new ArgumentException("已存 256 封，请先删除不再需要的短笺。");
                    l=new Letter{id=Guid.NewGuid().ToString("N"),due=LocalFiles.Day(today.AddDays(1))};
                    letters.Insert(0,l);
                }
                else if(l==null)throw new ArgumentException("来信已经移除。");
                l.text=text.Trim();
                return id=="new"?"已折好。明天主动打开纸飞机即可阅读。":"已保存修改。";
            }
            if(l==null)throw new ArgumentException("来信已经移除。");
            if(action=="remove-letter"){letters.Remove(l);return "已删除这封信。";}
            l.archived=action=="archive";
            return l.archived?"已归档。":"已移回信箱。";
        }
    }

    internal sealed class YearWeek
    {
        public sealed class Day
        {
            public string date;
            public long ms;
            public int count, shared, first=-1, last=-1;
            public bool partial;
        }
        public string start, end, version;
        // 预览到确认期间，正在计时的当日投入可以继续增加。其他来源变化仍要求重新打开。
        internal string sourceStamp;
        internal bool Covers(YearWeek newer, string today)
        {
            if (newer==null || newer.end!=end || newer.sourceStamp!=sourceStamp) return false;
            if (version==newer.version) return true;
            return end==today && newer.ms>=ms && newer.days.Last().ms>=days.Last().ms;
        }
        public Day[] days;
        public long ms;
        public int trees, shared;
        public bool partial;
        internal static DateTime ParseDay(string key)
        {
            return DateTime.ParseExact(key,"yyyy-MM-dd",CultureInfo.InvariantCulture);
        }
        public static YearWeek Generate(ProjectionResult src,string key,DateTime cutoff,int revision,ProjectMilestone mark)
        {
            var monday=cutoff.Date.AddDays(-(((int)cutoff.DayOfWeek+6)%7));
            var week=new YearWeek{start=LocalFiles.Day(monday),end=LocalFiles.Day(cutoff),
                partial=src.HasBaselineMismatch,days=new Day[(cutoff.Date-monday).Days+1]};
            long total=0;
            var signature=new StringBuilder();
            signature.Append(revision).Append('|').Append(key).Append('|').Append(week.end);
            if(mark!=null)signature.Append('|').Append(mark.Id).Append('|').Append(mark.UpdatedUtcTicks).Append('|').Append(mark.Title);
            for(int i=0;i<week.days.Length;i++){
                var row=week.days[i]=new Day {date=LocalFiles.Day(monday.AddDays(i))};
                Dictionary<string,long> map;
                if(src.DayWorkTicks.TryGetValue(row.date,out map)){
                    long ticks;
                    if(key==null)ticks=map.Values.Sum();
                    else if(!map.TryGetValue(key,out ticks))ticks=0;
                    total+=ticks;
                    row.ms=ticks/TimeSpan.TicksPerMillisecond;
                    row.partial=map.ContainsKey(ProjectProjection.UnknownKey)&&map[ProjectProjection.UnknownKey]>0;
                    if(i+1<week.days.Length)signature.Append('|').Append(i).Append(':').Append(ticks);
                }
            }
            week.ms=total/TimeSpan.TicksPerMillisecond;
            foreach(var t in src.Trees){
                if(String.CompareOrdinal(t.Day,week.start)<0||String.CompareOrdinal(t.Day,week.end)>0)continue;
                if(key!=null&&!t.Shares.Any(s=>s.Ticks>0&&s.ProjectKey==key))continue;
                var row=week.days.FirstOrDefault(d=>d.date==t.Day);
                if(row==null)continue;
                if(row.first<0)row.first=t.TreeIndex;
                row.last=t.TreeIndex;row.count++;week.trees++;
                if(t.IsCoCultivated){row.shared++;week.shared++;}
                if(t.IsIncomplete||t.HasProjectConflict)row.partial=true;
                signature.Append('|').Append(t.TreeIndex).Append(':').Append(t.Day).Append(':').Append(t.Flags)
                    .Append(':').Append(t.PlantedUtc).Append(':').Append(t.CompletingTaskId);
            }
            week.partial|=week.days.Any(d=>d.partial);
            week.sourceStamp=LocalFiles.Hash(signature.Append('|').Append(week.partial).ToString());
            week.version=LocalFiles.Hash(week.sourceStamp+"|"+total).Substring(0,24);
            return week;
        }
        internal string Title(){return start+"  —  "+end;}
        internal static string Duration(long t){return (t/60000)+" 分 "+((t/1000)%60)+" 秒";}
        internal string Summary(){
            return Duration(ms)+"　·　"+trees+" 棵树　·　"+(partial?"共同培育信息不全":"共同培育 "+shared+" 棵");
        }
        internal string Markdown(string mark)
        {
            var sb=new StringBuilder();
            sb.AppendLine("# 森时 · 一周成林").AppendLine().AppendLine(Title()).AppendLine().AppendLine(Summary());
            if(!String.IsNullOrEmpty(mark)){
                // 明确勾选后才包含木签。转义标点，避免导出嵌入式图片或链接。
                sb.AppendLine().AppendLine("> 木签　"+System.Text.RegularExpressions.Regex.Replace(mark,@"[\\\x60*_\[\]{}()<>#+!|&~]",@"\$0"));
            }
            sb.AppendLine().AppendLine("| 日期 | 工作投入 | 参与树数 |").AppendLine("|---|---:|---:|");
            foreach(var d in days)sb.AppendLine("| "+d.date+" | "+Duration(d.ms)+" | "+d.count+" |");
            sb.AppendLine().AppendLine("基于当前记录重新汇总。工时归入实际工作日，树木归入种植日。");
            return sb.ToString();
        }
        internal byte[] Picture(string mark)
        {
            using(var bmp=new G.Bitmap(1200,760))
            using(var g=G.Graphics.FromImage(bmp))
            using(var caption=new G.Font("Microsoft YaHei UI",26,G.FontStyle.Regular,G.GraphicsUnit.Pixel))
            using(var title=new G.Font("Microsoft YaHei UI",52,G.FontStyle.Bold,G.GraphicsUnit.Pixel))
            using(var label=new G.Font("Microsoft YaHei UI",21,G.FontStyle.Regular,G.GraphicsUnit.Pixel))
            using(var pine=new G.SolidBrush(G.Color.FromArgb(35,75,60)))
            using(var sage=new G.SolidBrush(G.Color.FromArgb(106,144,108)))
            using(var cloud=new G.SolidBrush(G.Color.FromArgb(224,232,214)))
            using(var copper=new G.Pen(G.Color.FromArgb(182,130,66),3f))
            using(var output=new MemoryStream()){
                g.SmoothingMode=G.Drawing2D.SmoothingMode.AntiAlias;
                g.TextRenderingHint=G.Text.TextRenderingHint.AntiAliasGridFit;
                g.Clear(G.Color.FromArgb(249,247,236));
                g.DrawString("森 时    /    F O R E S T I M E",label,pine,72,52);
                g.DrawString(Title(),caption,pine,754,48);
                g.DrawLine(copper,78,108,1122,108);
                g.DrawString("一周成林",title,pine,70,136);
                g.DrawString(Summary(),caption,pine,77,226);
                long maximum=Math.Max(1L,days.Max(d=>d.ms));
                for(int i=0;i<7;i++){
                    int x=84+151*i;
                    var d=i<days.Length?days[i]:null;
                    g.FillRectangle(cloud,x,330,119,166);
                    if(d==null)continue;
                    if(d.ms>0){
                        int h=Math.Max(3,(int)(166*d.ms/maximum));
                        g.FillRectangle(sage,x,496-h,119,h);
                    }
                    g.DrawString((d.ms/60000)+" 分",label,pine,x,290);
                    g.DrawString(d.date.Substring(5),caption,pine,x,513);
                    g.DrawString(d.count+" 棵",label,pine,x,558);
                }
                g.DrawLine(copper,78,618,1122,618);
                g.DrawString(String.IsNullOrEmpty(mark)?"按当前记录重新汇总  ·  工作归入投入日，树木归入种植日":"木签　"+mark,
                    caption,pine,new G.RectangleF(76,646,1054,102));
                bmp.Save(output,G.Imaging.ImageFormat.Png);
                return output.ToArray();
            }
        }
    }

    public sealed partial class DesktopController
    {
        ProjectMilestone YearMark(string id, string project, string start, string end)
        {
            if (String.IsNullOrEmpty(id)) return null;
            var m=homeMilestoneStore.Find(id);
            if (m==null || String.CompareOrdinal(m.DateKey,start)<0 || String.CompareOrdinal(m.DateKey,end)>0 ||
                (project!=null && m.ProjectKey!=project) || (!String.IsNullOrEmpty(m.ProjectKey) &&
                 (settings.ProjectBook.Flags.HideProjectEntry||settings.ProjectBook.Find(m.ProjectKey)==null)))
                throw new ArgumentException("这枚木签已移除、隐藏或不属于本周，请重新选择。");
            return m;
        }

        // 请求与主计时分离。只在用户展开相应页面时读取本机资料。
        object YearAction(WalkSession session, string op, string id, string arg, out string notice)
        {
            notice="";
            var today=DateTime.Today;
            var day=LocalFiles.Day(today);
            var dir=store.DirectoryPath;
            var shelf=YearShelf.Read(dir);
            if(op=="views"||op=="save-view"||op=="drop-view"){
                if(op!="views"){
                    int n;
                    if(!Int32.TryParse(id,out n)||n<0||n>=3)throw new ArgumentException("这个取景位置不可用。");
                    if(op=="save-view"&&!YearShelf.IsView(arg))throw new ArgumentException("请在可站立的位置取景。");
                    shelf.views[n]=op=="save-view"?arg:null;
                    shelf.Write(dir);
                    notice=op=="save-view"?"已记住取景位置。":"已移除这个机位。";
                }
                return new {views=shelf.views};
            }

            if(op=="edit-letter"||op=="open-letter"){
                var l=shelf.letters.Find(x=>x.id==id);
                if(l==null || (op=="open-letter"&&String.CompareOrdinal(l.due,day)>0))
                    throw new ArgumentException("来信尚未送达或已经移除。");
                return new {letter=l};
            }
            if(op=="letters"||op=="write"||op=="archive"||op=="unarchive"||op=="remove-letter"){
                if(op!="letters"){
                    notice=shelf.LetterAction(op,id,arg,today);
                    shelf.Write(dir);
                }
                return new {letters=shelf.letters.Select(l=>new {l.id,l.due,l.archived,ready=String.CompareOrdinal(l.due,day)<=0}).ToArray()};
            }

            var home=EnsureHomeBridge(session);
            var grove=home.Grove;
            var book=settings.EnsureProjectBook();
            if(op=="pages"||op=="drop-page"){
                if(op=="drop-page"){
                    if(shelf.pages.RemoveAll(p=>p.id==id)==0)throw new ArgumentException("找不到这页。");
                    shelf.Write(dir);notice="已撤下这页，原木签和工时保留。";
                }
                return new {pages=shelf.pages.Select(p=>{
                    bool missing=(p.project!=null&&(!grove.CanFilter||book.Find(p.project)==null))
                        ||(!String.IsNullOrEmpty(p.mark)&&homeMilestoneStore.Find(p.mark)==null);
                    return new {p.id,p.day,p.time,missing,hasMark=!String.IsNullOrEmpty(p.mark),single=p.project!=null};
                }).ToArray()};
            }
            string[] a=arg.Split(',');
            string last=a[0],mark=a.Length>=2?a[1]:"";
            int token;
            YearShelf.Pin page=null;
            if(op=="read-page"){
                page=shelf.pages.Find(p=>p.id==id);
                if(page==null)throw new ArgumentException("找不到这页。");
                token=page.project==null?0:grove.TokenForProject(page.project);
                last=page.day;mark=page.mark;
            }
            else if(!Int32.TryParse(id,out token))throw new ArgumentException("请刷新年轮册。");
            if(!LocalFiles.IsDay(last)||String.CompareOrdinal(last,day)>0)throw new ArgumentException("请查看今天或之前的日子。");
            var date=YearWeek.ParseDay(last);
            if(date.Year<1900)throw new ArgumentException("请检查起始日期。");
            string project=token>0?grove.ProjectIdForToken(token):null;
            if(token<0||(token>0&&(!grove.CanFilter||String.IsNullOrEmpty(project)||book.Find(project)==null)))
                throw new ArgumentException("项目已移除或不可见。");
            var m=YearMark(mark,project,LocalFiles.Day(date.AddDays(-(((int)date.DayOfWeek+6)%7))),last);
            var week=YearWeek.Generate(GetProjectProjection(),project,date,book.Revision,m);
            if(op=="week"||op=="read-page"){
                session.YearPreview=week;
                return new {week,token,mark,time=page==null?"":page.time,changed=page!=null&&week.version!=page.version};
            }
            var preview=session.YearPreview;
            if(a.Length<3||preview==null||a[2]!=preview.version||!preview.Covers(week,day))
                throw new ArgumentException("来源已变化，请重新打开周页后再操作。");
            week=preview;

            if(op=="bind"){
                page=shelf.pages.Find(p=>p.project==project&&p.day==last&&p.mark==mark);
                if(page==null){
                    if(shelf.pages.Count>=128)throw new ArgumentException("已装订 128 页，请先撤下一页。");
                    page=new YearShelf.Pin{id=Guid.NewGuid().ToString("N"),project=project,day=last,mark=mark};
                    shelf.pages.Insert(0,page);
                }
                page.version=week.version;
                page.time=DateTime.Now.ToString("yyyy-MM-dd HH:mm",CultureInfo.InvariantCulture);
                shelf.Write(dir);
                notice="已按当前记录装订。封面不显示项目名。";
                return new {time=page.time};
            }
            if(op!="png"&&op!="md")throw new ArgumentException("请重新打开年轮册。");
            bool withMark=m!=null&&a.Length==4&&a[3]=="1";
            string ext="."+op;
            string destination=chooseExportPath("森时-一周成林-"+last+ext);
            if(String.IsNullOrEmpty(destination)){notice="已取消导出。";return null;}
            if(!destination.EndsWith(ext,StringComparison.OrdinalIgnoreCase)||session!=walk||session.Failed||exiting||disposed)
                throw new ArgumentException("这次导出已取消。");
            // 保存对话框可能跨越提醒、撤权或项目变更。提交前必须再次核实引用。
            var current=settings.EnsureProjectBook();
            m=YearMark(mark,project,week.start,last);
            if(session.YearPreview!=preview||(project!=null&&(current.Flags.HideProjectEntry||current.Find(project)==null)) ||
                !week.Covers(YearWeek.Generate(GetProjectProjection(),project,date,current.Revision,m),LocalFiles.Day(DateTime.Today)))
                throw new ArgumentException("来源已变化，未导出。请重新打开周页。");
            string title=withMark?m.Title:null;
            byte[] output=op=="png"?week.Picture(title):LocalFiles.Utf8.GetBytes(week.Markdown(title));
            LocalFiles.Atomic(destination,output);
            notice=op=="png"?"已导出周页图片。":"已导出 Markdown。";
            return null;
        }

        void ReceiveYearbook(WalkSession session,string command)
        {
            string[] a=command.Split(new[]{'|'},6);
            int sid,seq;
            if(a.Length!=6||!Int32.TryParse(a[1],out sid)||sid!=session.Generation||
                !Int32.TryParse(a[2],out seq)||seq<=0)return;
            string op=a[3],notice="";
            bool ok=false;
            object payload=null;
            try{payload=YearAction(session,op,a[4],a[5],out notice);ok=true;}
            catch (ArgumentException e){notice=e.Message;}
            catch (Exception){notice="本机年轮册暂时不可读写。请检查当前账户、存储空间及文件权限。";}
            if(session==walk&&session.Generation==sid&&!session.Failed&&!disposed&&!exiting)
                PostWalk(session,new {kind="yearbook",session=sid,seq,op,ok,notice,payload});
        }
    }
}

