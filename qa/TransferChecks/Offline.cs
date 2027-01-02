// SPDX-License-Identifier: MPL-2.0
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Forestime;

class ActTest
{
    const BindingFlags B = BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic;
    static int count;
    static Assembly baseline;
    static void Check(bool passed, string what)
    {
        if(!passed)throw new Exception(what);
        Console.WriteLine("PASS " + what);count++;
    }
    static object Call(object obj,string name,params object[] a)
    {
        return obj.GetType().GetMethods(B).Single(x=>x.Name==name && x.GetParameters().Length==a.Length).Invoke(obj,a);
    }
    static object Prop(object obj,string key){return obj.GetType().GetProperty(key,B).GetValue(obj,null);}
    static object Get(object obj,string key){return obj.GetType().GetField(key,B).GetValue(obj);}
    static void Put(object obj,string key,object val){obj.GetType().GetField(key,B).SetValue(obj,val);}
    static Type Class(string name){return typeof(DesktopController).Assembly.GetType("Forestime."+name,true);}
    static object Build(string name,params object[] args){return Activator.CreateInstance(Class(name),B,null,args,CultureInfo.InvariantCulture);}
    static IEnumerable<T> Find<T>(DependencyObject obj) where T:class
    {
        T root=obj as T;
        if(root!=null)yield return root;
        foreach(object n in LogicalTreeHelper.GetChildren(obj))
        {
            var child=n as DependencyObject;
            if(child!=null)foreach(var c in Find<T>(child))yield return c;
        }
    }
    static T UI<T>(DependencyObject p,string n) where T:FrameworkElement
    {
        var x=Find<T>(p).FirstOrDefault(c=>c.Name==n);
        if(x==null)throw new Exception("not found: "+n);
        return x;
    }
    static void Hit(Window p,string name)
    {
        var b=UI<Button>(p,name);
        Check(b.IsEnabled,"enabled " + name);
        b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent,b));
    }
    static void Snap(Window w,string path,int width=944,int height=738,double ratio=1)
    {
        w.Width=width;w.Height=height;
        FrameworkElement c=(FrameworkElement)w.Content;
        c.Measure(new Size(width,height));
        c.Arrange(new Rect(0,0,width,height));
        c.UpdateLayout();
        int x=(int)Math.Ceiling(width*ratio),y=(int)Math.Ceiling(height*ratio);
        var b=new RenderTargetBitmap(x,y,96*ratio,96*ratio,PixelFormats.Pbgra32);b.Render(c);
        var e=new PngBitmapEncoder();e.Frames.Add(BitmapFrame.Create(b));
        using(var f=File.Create(path))e.Save(f);
        Check(x==b.PixelWidth&&y==b.PixelHeight&&!w.IsVisible,"hidden image "+Path.GetFileName(path));
    }
    static void Plan(DesktopController d,string id,DateTime date,string title)
    {
        var p=Build("ActivityPlan");
        Put(p,"Id",id);Put(p,"Title",title);Put(p,"Day",date.ToString("yyyy-MM-dd"));
        Put(p,"Stamp",Guid.NewGuid().ToString("N"));Put(p,"When","date");Put(p,"Gear","none");Put(p,"Goal","mobility");
        Put(p,"BudgetSeconds",300);Put(p,"Rest",15);Put(p,"Revision",1);
        var item=Build("ActivityPlanStep");Put(item,"Id","stand-scapula");Put(item,"Sets",2);
        Array steps=Array.CreateInstance(Class("ActivityPlanStep"),1);steps.SetValue(item,0);Put(p,"Steps",steps);
        ((System.Collections.IList)Get(Prop(d,"TrainingAgenda"),"Items")).Add(p);
    }

    static void Run(DesktopController d,string path,bool en)
    {
        var wins=new List<Window>();
        d.GetType().GetProperty("PresentTool",B).SetValue(d,new Action<Window,bool>((w,q)=>{Check(!w.IsVisible,"offscreen "+w.Name);wins.Add(w);}),null);
        var coach=Get(d,"coachHost");
        var log=Prop(d,"Activities");var main=(Window)Get(d,"window");
        var stat=Get(d,"work");var ticks=Prop(stat,"TotalTicks");var trees=Prop(stat,"TreeCount");var rest=Prop(stat,"TotalRestTicks");
        Call(d,"OpenTrainingTransfer");Check(wins.Count==0,"plain shell gated");
        coach.GetType().GetProperty("TrainingEnabled",B).SetValue(coach,true,null);
        Check(!(bool)Prop(log,"Enabled"),"off by default");
        var protocol=Class("TrainingExchange");
        var daysMethod=protocol.GetMethod("Days",BindingFlags.Static|BindingFlags.NonPublic);
        Check((string)daysMethod.Invoke(null,new object[]{log,DateTime.Today.AddDays(-365),DateTime.Today})=="","no activity without confirmation");
        try{daysMethod.Invoke(null,new object[]{log,DateTime.Today.AddDays(-366),DateTime.Today});throw new Exception("range must be rejected");}
        catch(TargetInvocationException){Check(true,"366 day cap");}
        string a="aaaaaa12345678901234567890123456",b="bbbbbb12345678901234567890123456",c="cccccc12345678901234567890123456";
        string title=en?"Afternoon shoulder reset":"午后 · 肩背轻松一下";
        foreach(string id in new[]{a,b,c})Plan(d,id,DateTime.Today,title);
        Call(d,"OpenTrainingTransfer");var page=wins.Last();
        Check(page.Name=="TrainingTransfer","transfer entry");
        var desk=Get(d,"trainingTransfer");
        var savePlans=UI<Button>(page,"MobileSavePlans");
        Check(!savePlans.IsEnabled,"opt in required");
        for(int i=1;i<=3;i++)UI<CheckBox>(page,"MobileTake"+i).IsChecked=true;
        Snap(page,Path.Combine(path,"plans.png"),744,716);
        Snap(page,Path.Combine(path,"plans-narrow.png"),420,530,1.25);
        Hit(page,"MobileSavePlans");
        string encoded=File.ReadAllText(Directory.GetFiles(path,"Forestime-plans-training-*.json").Single());
        Check(!encoded.Contains(title)&&!encoded.Contains("review")&&!encoded.Contains("note")&&!encoded.Contains("goal"),"no free text");
        Action<string> mobile=mode=>{
            var start=new System.Diagnostics.ProcessStartInfo("node.exe","qa/TransferChecks/fixture.cjs "+mode+" \""+path+"\"");
            start.UseShellExecute=false;start.CreateNoWindow=true;start.RedirectStandardOutput=true;start.RedirectStandardError=true;
            using(var child=System.Diagnostics.Process.Start(start)){
                var output=child.StandardOutput.ReadToEnd()+child.StandardError.ReadToEnd();child.WaitForExit();
                Console.WriteLine(output);Check(child.ExitCode==0,"mobile "+mode+" validates real bytes");
            }
        };
        mobile("plans");
        var feedback=File.ReadAllText(Path.Combine(path,"feedback.json"));
        var repeat=File.ReadAllText(Path.Combine(path,"repeated.json"));
        var all=File.ReadAllText(Path.Combine(path,"all.json"));
        Func<int> total=()=>((System.Collections.IList)Prop(log,"Entries")).Count;
        Func<string,object[]> parse=s=>((System.Collections.IEnumerable)Call(d,"TrainingReceiptPreview",s)).Cast<object>().ToArray();
        Func<string,int> allowed=s=>parse(s).Count(item=>(bool)Prop(item,"Allowed"));
        Func<string,bool> reject=s=>{try{parse(s);return false;}catch(TargetInvocationException){return true;}};
        Check(allowed(all)==48,"all movement IDs and fastest valid paces");
        Check(allowed(feedback)==4,"feedback prepared");
        Check(allowed(feedback.Replace("\"v\":1,\"n\":2","\"v\":1,\"n\":3"))==1,"step count differs");
        Check(allowed(feedback.Replace("\"seconds\":20","\"seconds\":0"))==0,"invalid speed");
        Check(allowed(feedback.Replace("\"seconds\":20","\"seconds\":21"))==0,"unapproved speed");
        Check(allowed(feedback.Replace("\"minutes\":4","\"minutes\":1450"))==3,"unrealistic minutes");
        Check(allowed(feedback.Replace("\"minutes\":4","\"minutes\":null"))==4,"missing self report timing is not inferred");
        Check(allowed(feedback.Replace("\"outcome\":\"pending\"","\"outcome\":\"watched\""))==4,"watched allowed");
        Check(allowed(feedback.Replace("\"outcome\":\"pending\"","\"outcome\":\"done\""))==3,"cannot self-report done with zero confirmed");
        Check(allowed(feedback.Replace("stand-scapula","unknown-move"))==0,"unknown ID");
        Check(allowed(feedback.Replace("stand-scapula","stand-arm-lift"))==1,"same title cannot replace steps");
        Check(allowed(feedback.Replace("\"v\":1,\"n\"","\"v\":2,\"n\""))==0,"obsolete steps");
        Check(allowed(feedback.Replace("\"confirmed\":2","\"confirmed\":3"))==3,"invalid confirmed count excluded");
        Check(allowed(feedback.Replace("\"minutes\":4","\"minutes\":0"))==3,"invalid duration");
        Check(allowed(feedback.Replace("\"offset\":-720","\"offset\":1500"))==3,"invalid offset");
        Check(allowed(feedback.Replace("\"outcome\":\"done\"","\"outcome\":\"invalid\""))==3,"unknown outcome");
        Check(allowed(feedback.Replace("\"played\":2","\"played\":4"))==1,"duplicated steps rejected");
        Check(allowed(feedback.Replace("\"outcome\":\"done\"","\"outcome\":\"done\",\"other\":\"x\""))==3,"reject foreign fields");
        Check(allowed(feedback.Replace("\"outcome\":\"done\"","\"outcome\":true"))==3,"reject type coercion");
        Check(allowed(feedback.Replace("\"minutes\":4","\"minutes\":4.2"))==3,"integer fields only");
        Check(reject(feedback.Replace("\"minutes\":4","\"minutes\":4,\"minutes\":3")),"duplicate JSON keys");
        Check(reject(feedback.Replace("forestime.activity","forestime.training")),"direction enforced");
        Check(reject(encoded),"plans not feedback");
        Check(reject(feedback.Replace("\"v\":1,\"entries\"","\"v\":2,\"entries\"")),"future format");
        Check(reject(feedback.Replace("\"kind\":","\"foo\":1,\"kind\":")),"no packet extensions");
        Check(reject(feedback.Replace("\"kind\":","\"__type\":\"x\",\"kind\":")),"type fields denied");
        Check(reject(new string('x',524289)),"oversize");
        Check(reject("{\"kind\":\"forestime.activity\",\"v\":1,\"entries\":[]}"),"empty batch");
        var agenda=Prop(d,"TrainingAgenda");var pp=((System.Collections.IList)Get(agenda,"Items"))[0];
        var stamp=(string)Get(pp,"Stamp");Put(pp,"Stamp",Guid.NewGuid().ToString("N"));
        Check(allowed(feedback)==3,"stale stamp");
        Put(pp,"Stamp",stamp);
        var items=parse(feedback);
        var first=Get(items[0],"Row");string key=(string)Get(first,"Id");
        long started=(long)Get(first,"StartedUtc");
        string starts=((started-new DateTime(1970,1,1).Ticks)/10000L).ToString();
        Check(allowed(feedback.Replace(starts,"4071000000000"))==3,"future clock excluded");
        Check((int)Get(first,"ZoneOffset")==-720,"mobile time preserved");
        Call(desk,"Preview",feedback);
        Snap(page,Path.Combine(path,"receive.png"),744,716);
        Snap(page,Path.Combine(path,"receive-narrow.png"),420,570,1.25);
        Check(total()==0&&!UI<Button>(page,"MobileApply").IsEnabled,"preview does not commit");
        var second=repeat.Substring(repeat.IndexOf('[')+1);
        var both=feedback.Substring(0,feedback.LastIndexOf(']'))+","+second;
        Call(desk,"Preview",both);
        UI<CheckBox>(page,"MobileAccept0").IsChecked=true;
        UI<CheckBox>(page,"MobileAccept4").IsChecked=true;
        Check(UI<CheckBox>(page,"MobileAccept0").IsChecked==false&&UI<CheckBox>(page,"MobileAccept4").IsChecked==true,"same-plan alternatives mutually exclusive");
        Call(desk,"Preview",feedback);
        UI<CheckBox>(page,"MobileAccept0").IsChecked=true;
        Put(pp,"Stamp",Guid.NewGuid().ToString("N"));Hit(page,"MobileApply");
        Check(total()==0,"changed stamp after preview blocked");Put(pp,"Stamp",stamp);
        Call(desk,"Preview",feedback);
        UI<CheckBox>(page,"MobileAccept0").IsChecked=true;Hit(page,"MobileApply");
        Check(total()==1,"selected only");
        Hit(page,"MobileUndo");Check(total()==0,"undo selected");
        for(int i=0;i<4;i++)UI<CheckBox>(page,"MobileAccept"+i).IsChecked=true;
        Hit(page,"MobileApply");Check(total()==4,"one commit");
        Check(!(bool)Prop(log,"Enabled"),"explicit imports do not enable tracking");
        var row=Call(log,"Find",key);
        Check((bool)Prop(row,"FromMobile")&&(int)Get(row,"Minutes")==4 && (int)Get(row,"ConfirmedSteps")==2,"self report retained");
        Check((DateTime)Prop(row,"Day")==new DateTime(started).AddHours(-12).Date,"phone-local calendar day");
        Check((int)Call(d,"ActivityCompletion",a)==3&&(int)Call(d,"ActivityCompletion",b)==2&&(int)Call(d,"ActivityCompletion",c)<2,"done partial pending distinct");
        Check((bool)Call(log,"Read")&&total()==4,"DPAPI reload");
        Check((string)Get(Call(log,"Find",key),"MobileSteps")=="1/20/2/0","step version and evidence retained");
        if(baseline!=null){
        var oldDll=baseline;
        Check(oldDll.GetName().Version.ToString()=="1.80.0.0","previous release loaded for downgrade");
        var shadow=Path.Combine(path,"readonly");Directory.CreateDirectory(shadow);
        var file=Directory.GetFiles(path,"activity-*.dpapi").Single();
        File.Copy(file,Path.Combine(shadow,Path.GetFileName(file)));
        var oldJournal=Activator.CreateInstance(oldDll.GetType("Forestime.ExerciseJournal"),B,null,new object[]{shadow,Prop(stat,"ReviewId")},CultureInfo.InvariantCulture);
        Check(!(bool)Prop(oldJournal,"Damaged")&&((System.Collections.IList)Prop(oldJournal,"Entries")).Count==4,"v1.80 reads imported history");
        Check((bool)Prop(Call(oldJournal,"Find",key),"Practiced"),"v1.80 sees original confirmation");
        }
        Check(!File.ReadAllText(Directory.GetFiles(path,"activity-*.dpapi").Single()).Contains("PRIVATE"),"no clear titles");
        for(int i=0;i<3;i++){Call(desk,"Preview",feedback);Check(total()==4&&!UI<Button>(page,"MobileApply").IsEnabled,"duplicate "+i);}
        Check(allowed(repeat)==0,"same plan different event");
        Call(desk,"Preview",feedback.Replace("\"minutes\":4","\"minutes\":7"));
        Check((int)Get(Call(log,"Find",key),"Minutes")==4&&!UI<Button>(page,"MobileApply").IsEnabled,"changed return never overwrites a report");
        Snap(page,Path.Combine(path,"duplicates.png"),744,716);
        Hit(page,"MobileDays");Snap(page,Path.Combine(path,"days.png"),744,716);Hit(page,"MobileSaveDays");
        mobile("days");
        Call(d,"OpenActivityEntry",key);var entry=wins.Last();
        var details=Find<Expander>(entry).First();details.IsExpanded=true;
        Snap(entry,Path.Combine(path,"entry.png"),552,683);entry.Close();
        Check((bool)Call(log,"Delete",key,(int)Get(row,"Revision")),"delete");
        Check(allowed(feedback)==0,"deleted rows do not return");
        Check((bool)Call(log,"SetEnabled",false,true)&&total()==0&&allowed(feedback)==0,"cleared rows do not return");
        Check((bool)Call(log,"Preferences",true,false)&&Get(d,"trainingTransfer")==null,"privacy toggles dismiss prior names");
        Call(d,"OpenTrainingTransfer");var safe=wins.Last();
        Check(!Find<TextBlock>(safe).Any(t=>t.Text.Contains(title)),"titles remain hidden");
        safe.Close();
        Check(ticks.Equals(Prop(stat,"TotalTicks"))&&trees.Equals(Prop(stat,"TreeCount"))&&rest.Equals(Prop(stat,"TotalRestTicks")),"work totals, rest and tree count unchanged");
        Check(!main.IsVisible&&wins.All(w=>!w.IsVisible),"no visible UI");
    }
    [STAThread] static int Main(string[] args)
    {
        try
        {
            if(args.Length==2){
                var bytes=File.ReadAllBytes(args[1]);
                using(var sha=System.Security.Cryptography.SHA256.Create())
                    if(BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","")!="9231F577CC313AC4A8223C055850CB20CBD3CD05492A59BF716BC9084DE58227")
                        throw new InvalidDataException("Expected the archived v1.80.0.0 test baseline");
                baseline=Assembly.Load(bytes);
            }else Console.WriteLine("SKIP v1.80 downgrade (optional local baseline was not supplied)");
            var app=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
            foreach(bool en in new[]{false,true})
            {
                var dir=Path.Combine(args[0],en?"en":"zh");Directory.CreateDirectory(dir);
                if(en)File.WriteAllText(Path.Combine(dir,"interface-language.txt"),"en");
                using(var lease=InstanceLease.TryAcquire(dir))
                {
                    var s=new SavedState {SoundEnabled=false,HideDiaryPrompt=true,BreakWalkMode=0};
                    var flags=s.EnsureProjectBook().Flags;flags.CoachEnabled=true;flags.CoachMuted=true;
                    var store=new StateStore(dir);
                    Check(store.Save(s),"synthetic local test state");
                    using(var d=new DesktopController(app,store,lease,Path.Combine(dir,"logs"),name=>Path.Combine(dir,name))) Run(d,dir,en);
                }
            }
            Console.WriteLine("PASS "+count+" offline synthetic checks");return 0;
        }
        catch(Exception ex) {Console.WriteLine(ex);return 1;}
    }
}
