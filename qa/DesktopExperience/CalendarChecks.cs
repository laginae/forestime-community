// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.Serialization.Json;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Forestime;

class CalendarChecks {
 static int tests;
 static void Assert(bool b,string msg){if(!b)throw new Exception(msg); tests++;}
 const BindingFlags Hidden=BindingFlags.NonPublic|BindingFlags.Public|BindingFlags.Instance;
 static object Get(object o,string f){return o.GetType().GetField(f,Hidden).GetValue(o);}
 static object Call(object o,string method,params object[] args){return o.GetType().GetMethod(method,Hidden).Invoke(o,args);}
 static T E<T>(FrameworkElement root,string name) where T:FrameworkElement {var x=root.FindName(name) as T;if(x==null)throw new Exception("missing "+name);return x;}
 static void Click(Button b){Assert(b.IsEnabled,"not enabled "+b.Name);b.RaiseEvent(new RoutedEventArgs(ButtonBase.ClickEvent,b));}
 static void Tap(FrameworkElement root,string name){Click(E<Button>(root,name));}
 static IEnumerable<T> All<T>(DependencyObject root) where T:DependencyObject{
   if(root is T)yield return (T)root;
   foreach(object child in LogicalTreeHelper.GetChildren(root))if(child is DependencyObject)
     foreach(var candidate in All<T>((DependencyObject)child))yield return candidate;
 }
 static string Words(DependencyObject parent){return string.Join(" | ",All<TextBlock>(parent).Select(l=>l.Text));}
 static Button ButtonBy(DependencyObject root,string name){return All<Button>(root).First(x=>x.Name==name);}
 static void Page(Window root,string n){E<RadioButton>(root,n).IsChecked=true;}
 static void Render(Window main,string path){
   var content=(FrameworkElement)main.Content;var size=new Size(main.Width,main.Height);
   content.Measure(size);content.Arrange(new Rect(size));content.UpdateLayout();
   content.Dispatcher.Invoke(DispatcherPriority.ApplicationIdle,new Action(()=>{}));content.UpdateLayout();
   var img=new RenderTargetBitmap((int)Math.Ceiling(size.Width),(int)Math.Ceiling(size.Height),96,96,PixelFormats.Pbgra32);
   img.Render(content);var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(img));
   using(var file=File.Create(path+".png"))png.Save(file);
 }
 static string D(DateTime date){return date.ToString("yyyy-MM-dd");}
 static void Body(Application app,string root,bool en){
   var state=new SavedState{SoundEnabled=false,HideDiaryPrompt=true,AutoBreak=false,ThemeIndex=en?2:0};
   var special=new DateTime(2024,12,31);var leap=new DateTime(2024,2,29);
   var journal=new DiaryBook();bool dup;var proj=state.EnsureProjectBook().CreateProject("Study",2,0,out dup);
   var p=new ScheduledPlan{Title="Observe the migrating birds",Category=2,SessionMinutes=25,ProjectId=proj.Id};
   p.Schedule(special.AddDays(-2),special.AddDays(2));state.Planner.Put(p);
   var p2=new ScheduledPlan{Title=p.Title,Category=1,SessionMinutes=30,Completed=D(special)};
   p2.Schedule(special,special);state.Planner.Put(p2);
   var p3=new ScheduledPlan{Title="Tomorrow's exercise",Category=1,SessionMinutes=15,Pin=D(special)};
   state.Planner.Put(p3);
   for(int i=0;i<366;i++){
    var day=new DateTime(2024,1,1).AddDays(i);if(i%5==0)continue;
    state.Work.Days[D(day)]=new[]{(long)(i*47%198)*TimeSpan.TicksPerMinute,0L,0L,0L};
    if(i%3>0)state.Work.RestDays[D(day)]=(long)(i*61%90)*TimeSpan.TicksPerMinute;
    if(i%4>0)journal.Entries[D(day.AddDays(1))]=new DiaryEntry{Best=en?"Quiet walk and a little sun.":"完成了一段观察，傍晚沿溪散步。"};
   }
   string privateText="私人感恩 · 休息\nThank you for a quiet day.";
   journal.Entries[D(special.AddDays(1))]=new DiaryEntry{Best=privateText,Improve="do not display improvement",Priority="private priority"};
   journal.Prompts[D(special.AddDays(1))]=new DiaryPrompt{Draft=new DiaryEntry{Best="working draft"}};
   journal.Entries[D(leap.AddDays(1))]=new DiaryEntry{Best="Leap day\n"+new string('光',1760)};
   journal.Entries.Remove(D(special));journal.Prompts[D(special)]=new DiaryPrompt{Skipped=true};
   journal.Entries.Remove(D(special.AddDays(-1)));journal.Prompts[D(special.AddDays(-1))]=new DiaryPrompt{Draft=new DiaryEntry{Best="hidden draft"}};
   journal.Entries[D(special.AddDays(-2))]=new DiaryEntry{Priority="test private priority"};
   var profile=Path.Combine(root,"profile");
   using(var lease=InstanceLease.TryAcquire(profile)){
    var store=new StateStore(profile);Assert(store.Save(state),"initial fixture");
    if(en)File.WriteAllText(Path.Combine(profile,"interface-language.txt"),"en");
    using(var f=File.Create(Path.Combine(profile,"three-lines.json")))new DataContractJsonSerializer(typeof(DiaryBook)).WriteObject(f,journal);
    using(var ui=new DesktopController(app,store,lease,Path.Combine(profile,"logs"),n=>Path.Combine(profile,n))){
     var main=(Window)Get(ui,"window");var windows=new List<Window>();
     typeof(DesktopController).GetProperty("PresentTool",Hidden).SetValue(ui,(Action<Window,bool>)((w,quiet)=>windows.Add(w)),null);
     Page(main,"CalendarNav");var j=Get(ui,"journal");var page=(Grid)E<ContentControl>(main,"JournalHost").Content;
     Call(j,"SelectCalendarDate",special,false);
     foreach(string scope in new[]{"Month","Week","Day"})foreach(string tab in new[]{"Memory","Plans","Stats"}){
       Tap(page,"Calendar"+scope);Tap(page,"Calendar"+tab);
       Render(main,Path.Combine(root,scope+tab));
       Assert((DateTime)Get(j,"selectedDay")==special,"lost day");
       string words=Words(E<Grid>(page,"ReadingCalendar"));
       if(tab=="Memory"){
        Assert(words.Contains(privateText)&&!words.Contains("working draft")&&!words.Contains("do not display improvement")&&!words.Contains("private priority")&&!words.Contains("hidden draft"),"journal state mismatch "+words.Substring(0,Math.Min(120,words.Length)));
        Assert(All<Button>(page).Any(b=>b.Name=="CalendarSourceJournal"&&Equals(b.Tag,special.AddDays(1))),"missing original");
       }
       if(tab=="Plans"&&scope!="Week"){
        var ids=All<Button>(page).Where(b=>b.Name=="CalendarOpenPlan").Select(b=>b.Tag).ToArray();
        Assert(ids.Length==3&&ids.Distinct().Count()==3,"scheduled plans");
       }
     }
     Tap(page,"CalendarMemory");Call(j,"SelectCalendarDate",leap,true);
     Assert(Words(E<Grid>(page,"ReadingCalendar")).Contains("Leap day\n"+new string('光',1760)),"long leap day");
     Render(main,Path.Combine(root,"leap"));
     var scroll=E<ScrollViewer>(page,"ReadingScroll");scroll.ScrollToVerticalOffset(200);scroll.UpdateLayout();
     Tap(page,"CalendarExpand");Render(main,Path.Combine(root,"focus"));
     Assert((bool)Get(j,"calendarFocus"),"no focus");
     Tap(page,"CalendarExpand");Render(main,Path.Combine(root,"restored"));
     Assert(!(bool)Get(j,"calendarFocus")&&scroll.VerticalOffset>150,"lost scroll");
     Tap(page,"CalendarWeek");Click(ButtonBy(page,"CalendarReadDay"));
     Assert((DateTime)Get(j,"selectedDay")==WorkStatistics.WeekStart(leap),"week starts Monday");
     Call(j,"SelectCalendarDate",special,false);
     Tap(page,"CalendarPlans");
     var opts=E<ComboBox>(page,"CalendarProjectFilter");
     opts.SelectedIndex=2;
     var filtered=All<Button>(page).Where(b=>b.Name=="CalendarOpenPlan").ToList();
     Assert(filtered.Count==1&&Equals(filtered[0].Tag,p.Id),"project filter selects one same-name item");
     Tap(page,"CalendarExpand");Tap(page,"CalendarExpand");
     Assert(Equals(Get(j,"selectedProjectKey"),proj.Id),"focus kept filter");
     Click(filtered[0]);var details=windows.Last();
     Click(ButtonBy(details,"EditOriginalPlan"));var editor=windows.Last();
     All<TextBox>(editor).Single(t=>t.Name=="ScheduleTitle").Text="Bird checklist";
     Click(ButtonBy(editor,"ScheduleSave"));
     Assert(E<RadioButton>(main,"CalendarNav").IsChecked==true&&Words(E<Grid>(page,"ReadingCalendar")).Contains("Bird checklist"),"edit source plan and refresh in place");
     Tap(page,"CalendarMemory");Assert(Words(E<Grid>(page,"ReadingCalendar")).Contains(privateText),"local journal ignores project");
     Tap(page,"CalendarPlans");opts.SelectedIndex=0;
     Tap(page,"CalendarYear");
     foreach(string metric in new[]{"Work","Rest","Trees"}){
      Tap(page,"CalendarYear"+metric);Render(main,Path.Combine(root,"annual"+metric));
      Assert(All<Button>(page).Count(b=>b.Name=="CalendarHeatDay")==366,"leap cells");
     }
     Click(All<Button>(page).First(b=>b.Name=="CalendarHeatDay"&&Equals(b.Tag,special)));
     Assert((DateTime)Get(j,"selectedDay")==special&&Get(j,"calendarScale").ToString()=="Day","annual day");
     Tap(page,"CalendarMonth");Tap(page,"CalendarMemory");main.Width=680;main.Height=450;Render(main,Path.Combine(root,"small"));
     Click(ButtonBy(page,"CalendarSourceJournal"));
     Assert(E<RadioButton>(main,"DiaryNav").IsChecked==true&&Equals(Get(ui,"libraryDay"),"2025-01-01"),"wrong original day");
     var fields=(TextBox[])Get(ui,"libraryFields");fields[0].Text="Revised reflection";Tap(main,"DiarySave");
     Page(main,"CalendarNav");
     Assert(Words(E<Grid>(page,"ReadingCalendar")).Contains("Revised reflection")&&!Words(E<Grid>(page,"ReadingCalendar")).Contains(privateText),"saved original refresh");
     typeof(DesktopController).GetField("diaryBroken",Hidden).SetValue(ui,true);Call(j,"RefreshCategories");
     Assert(!Words(E<Grid>(page,"ReadingCalendar")).Contains("Revised reflection")&&Words(E<Grid>(page,"ReadingCalendar")).Contains(en?"Could not read":"日志读取失败"),"read failure does not expose stale data");
     typeof(DesktopController).GetField("diaryBroken",Hidden).SetValue(ui,false);Call(j,"RefreshCategories");
     Tap(page,"CalendarMonth");Tap(page,"CalendarStats");Tap(page,"ReviewButton");Tap(page,"ExportMonth");
     Assert(!Directory.GetFiles(profile,"*.csv").Any(path=>File.ReadAllText(path).Contains("Revised reflection")),"calendar export excludes diary");
     Assert(!main.IsVisible&&windows.All(w=>!w.IsVisible),"windows must stay hidden");
     Assert(!File.ReadAllText(Path.Combine(profile,"state.json")).Contains("private priority"),"history privacy");
     Extra(ui,main,windows,root,store);
    }
   }
 }
 static void Extra(DesktopController ui,Window main,List<Window> windows,string root,StateStore store){
  var state=(SavedState)Get(ui,"settings");var diary=(DiaryBook)Get(ui,"diary");
  var today=DateTime.Today;string key=D(today);
  var book=state.Planner;
  var picks=new List<string>();
  for(int i=1;i<=3;i++){
    var q=new ScheduledPlan{Title="slot "+i};q.Schedule(today,today);book.Put(q);picks.Add(q.Id);
  }
  Call(book,"Choose",today,picks);
  var reflection=new ScheduledPlan{Title="Review evening priority",Priority=true};reflection.Schedule(today,today);book.Put(reflection);
  typeof(PlannerBook).GetField("ReviewFocusDay",Hidden).SetValue(book,key);
  typeof(PlannerBook).GetField("ReviewFocusId",Hidden).SetValue(book,reflection.Id);
  diary.Entries[key]=new DiaryEntry{Best="Keep this first line private",Priority=reflection.Title};
  Call(ui,"OpenDiaryLibrary",key);main.Width=1060;main.Height=830;
  Render(main,Path.Combine(root,"morning"));
  int count=book.Items.Count;
  Click(ButtonBy(main,"DiaryTopThree"));var popup=windows.Last();
  Render(popup,Path.Combine(root,"topthree"));
  Click(ButtonBy(popup,"ConfirmPriority"));
  Assert(((List<string>)Call(book,"Chosen",today)).SequenceEqual(picks),"missing explicit replacement");
  All<ComboBox>(popup).First(b=>b.Name=="ReplacePriority").SelectedIndex=2;
  Click(ButtonBy(popup,"ConfirmPriority"));
  Assert(book.Items.Count==count&&((List<string>)Call(book,"Chosen",today)).SequenceEqual(new[]{picks[0],reflection.Id,picks[2]}),"same plan linked");
  Assert(!File.ReadAllText(Path.Combine(store.DirectoryPath,"state.json")).Contains("Keep this first line private"),"journal leaked");
  Call(ui,"UndoLastPlanChange");Assert(((List<string>)Call(book,"Chosen",today)).SequenceEqual(picks),"top three undo");
  var p=new ScheduledPlan{Title="Existing plan",Priority=false};p.Schedule(today.AddDays(1),today.AddDays(1));book.Put(p);
  Call(ui,"OpenReflection",PlanScale.Day,today);var evening=windows.Last();
  All<TextBox>(evening).First(t=>t.Name=="TomorrowPriority").Text=p.Title;
  Click(ButtonBy(evening,"ApplyReview"));
  Assert(book.Items.Count==count+1&&book.Find(p.Id).Priority&&Equals(Get(book,"ReviewFocusId"),p.Id),"evening reuses existing plan");
  Call(ui,"UndoLastPlanChange");Assert(!book.Find(p.Id).Priority&&Equals(Get(book,"ReviewFocusId"),reflection.Id),"evening priority undo");
  var report=new DigestReport{Text="## 本机统计\n数据核对\n## MiMo 建议 · 待验证\n本期统计　建议先梳理引言。验收时看形成提纲。",NumbersOnly=true,EvidenceVersion=1,Generated="2027-01-01",Model="test"};
  state.Digests.Reports[key]=report;
  var digest=(Window)Call(ui,"EnsureDigestWindow",today);Render(digest,Path.Combine(root,"advice"));
  Assert(E<Expander>(digest,"ReportActions").Visibility==Visibility.Visible,"verified cards");
  int start=book.Items.Count;
  var act=ButtonBy(digest,"AdoptAction");Click(act);
  Assert(book.Items.Count==start+1&&book.Items.Values.Any(t=>t.Title=="先梳理引言"&&t.Begin==D(today.AddDays(1))&&!t.Done),"AI adoption");
  Click(act);Assert(book.Items.Count==start+1,"duplicate stale action");
  Click(ButtonBy(digest,"UndoAdoptedAction"));Assert(book.Items.Count==start,"AI undo");
  Click(ButtonBy(digest,"ChangeActionDate"));var change=windows.Last();
  var dt=All<DatePicker>(change).First(b=>b.Name=="AdoptionDate");
  dt.SelectedDate=today.AddDays(4);Click(ButtonBy(change,"AdoptAfterReview"));
  Assert(book.Items.Count==start+1&&book.Items.Values.Any(t=>t.Title=="先梳理引言"&&t.Begin==D(today.AddDays(4))),"choose action day");
  Click(ButtonBy(digest,"UndoAdoptedAction"));
  var stale=ButtonBy(digest,"AdoptAction");
  report.UsesDiary=true;state.DiaryForAi=true;
  Click(stale);Assert(book.Items.Count==start,"stale report no write");
  Call(ui,"RefreshDigest");Click(ButtonBy(digest,"AdoptAction"));var consent=windows.Last();
  state.DiaryForAi=false;
  Click(ButtonBy(consent,"AdoptAfterReview"));
  Assert(book.Items.Count==start,"revocation no write");
  report.Text="## 假报告\n本期统计　建议先梳理引言。验收时看形成提纲。";Call(ui,"RefreshDigest");
  Assert(E<Expander>(digest,"ReportActions").Visibility!=Visibility.Visible,"reject unsupported text");
  report.Text="## 本机统计\n## MiMo 建议 · 待验证\n本期统计　建议已花了82小时。验收时看重复一次。";Call(ui,"RefreshDigest");
  Assert(E<Expander>(digest,"ReportActions").Visibility!=Visibility.Visible,"reject false claims");
  var sourceTask=new TaskEntry{Id=Guid.NewGuid().ToString("N"),Mode=TimerMode.Countdown,
      Started=DateTimeOffset.Now.AddHours(-2),Ended=DateTimeOffset.Now.AddHours(-1),Outcome=NoteOutcome.Finished,Result="Check references"};
  state.Notebook.Entries.Add(sourceTask);
  var signature=(string)typeof(DesktopController).Assembly.GetType("Forestime.ReviewEvidence").GetMethod("Fingerprint",BindingFlags.Static|BindingFlags.NonPublic).Invoke(null,new object[]{sourceTask});
  report.NumbersOnly=false;report.UsesDiary=false;state.Digests.NumbersOnly=false;
  report.Sources=new List<ReportTask>{new ReportTask{Id=sourceTask.Id,Signature=signature,Label="01-01 09:30  Source test"}};
  report.Text="## 本机统计\n## MiMo 建议 · 待验证\n[任务1]　建议核对引用。验收时看已标注位置。";
  Call(ui,"RefreshDigest");var old=ButtonBy(digest,"AdoptAction");
  sourceTask.Result="Source revised";Click(old);
  Assert(book.Items.Count==start&&!ButtonBy(digest,"AdoptAction").IsEnabled,"revised source blocked");
  sourceTask.Result="Check references";Call(ui,"RefreshDigest");
  var sameTitle=new ScheduledPlan{Title="核对引用"};sameTitle.Schedule(today,today);book.Put(sameTitle);
  Click(ButtonBy(digest,"AdoptAction"));var conflict=windows.Last();Click(ButtonBy(conflict,"AdoptAfterReview"));
  Assert(book.Items.Count==start+1&&book.Find(sameTitle.Id)==sameTitle,"same title not overwritten");
  All<TextBox>(conflict).First(t=>t.Name=="ActionPlanTitle").Text="Reviewed action";
  Click(ButtonBy(conflict,"AdoptAfterReview"));
  Assert(book.Items.Count==start+2&&book.Items.Values.Count(t=>t.Title=="Reviewed action")==1,"reviewed title added");
  var loaded=store.Load();
  Assert(loaded.Planner.Items.Values.Count(t=>t.Title=="Reviewed action")==1&&Get(loaded.Planner,"AdoptedActions")!=null,"adoption saved");
  Assert(!main.IsVisible&&!digest.IsVisible&&windows.All(w=>!w.IsVisible),"all screens stayed off");
 }
 [STAThread] static int Main(string[] args){
  try{
   var app=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
   foreach(string x in new[]{"zh","en"}){var dir=Path.Combine(args[0],x);Directory.CreateDirectory(dir);Body(app,dir,x=="en");}
   Console.WriteLine("PASS Calendar "+tests);return 0;
  }catch(Exception x){Console.WriteLine(x.ToString());return 1;}
 }
}
