// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Windows;
using System.Windows.Controls;

using System.Collections.Generic;
using System.Runtime.CompilerServices;
using Forestime;
class CheckScope {
    const BindingFlags F=BindingFlags.NonPublic|BindingFlags.Public|BindingFlags.Instance;
    static object Get(object o,string k){return o.GetType().GetField(k,F).GetValue(o);}
    static IEnumerable<T> Find<T>(DependencyObject obj) where T:class {
        if(obj is T)yield return obj as T;
        foreach(object n in LogicalTreeHelper.GetChildren(obj))
            if(n is DependencyObject)foreach(var c in Find<T>((DependencyObject)n))yield return c;
    }
    static void Hit(Button b){b.RaiseEvent(new RoutedEventArgs(Button.ClickEvent));}
    internal static void PreviewOnly(Application app,string output){
        int checks=0;
        foreach(string mode in new[]{"ordinary","diary","project","diary-and-project"}){
            string dir=Path.Combine(output,"disclosure",mode);
            using(var lease=InstanceLease.TryAcquire(dir)){
                var state=new SavedState{SoundEnabled=false,HideDiaryPrompt=true,BreakWalkMode=0,DiaryForAi=false};
                state.EnsureProjectBook().Flags.IncludeProjectsInAiReport=false;
                const string marker="SYNTHETIC_ACTION_MARKER";
                var r=new DigestReport{UsesDiary=mode.Contains("diary"),UsesProjects=mode.Contains("project"),Text="sample",NextAction=marker};
                state.Digests.Reports["W/"+WorkStatistics.WeekStart(DateTime.Today.AddDays(-7)).ToString("yyyy-MM-dd")]=r;
                var store=new StateStore(dir);
                if(!store.Save(state))throw new Exception("Could not write sample");
                using(var d=new DesktopController(app,store,lease,Path.Combine(dir,"logs"),key=>Path.Combine(dir,key))){
                    var s=(SavedState)Get(d,"settings");
                    if(s.EnsureProjectBook().Flags.IncludeProjectsInAiReport||s.DiaryForAi)throw new Exception("Permission check failed");
                    for(int mask=0;mask<4;mask++){
                    s.DiaryForAi=(mask&1)!=0;
                    var t=typeof(DesktopController).GetNestedType("PlanningDesk",BindingFlags.NonPublic);
                    var desk=Activator.CreateInstance(t,F,null,new object[]{d,null,null,null,false},null);
                    var view=(Window)Get(Get(desk,"Pane"),"View");
                    var b=Find<Button>(view).FirstOrDefault(x=>x.Content is string&&((string)x.Content).Contains("上周行动"));
                    if(b==null)throw new Exception("Missing reuse");
                    Hit(b);
                    var opt=(CheckBox)Get(desk,"projectConsent");
                    if(opt.IsChecked!=false)throw new Exception("Consent should be off");
                    if((mask&2)!=0)opt.IsChecked=true;
                    var field=(TextBox)Get(desk,"goal");
                    Hit((Button)Get(desk,"online")); // Preview only. The Send button is never invoked.
                    var payload=Find<TextBox>(view).FirstOrDefault(x=>x.Name=="AssistantPayload");
                    var send=Find<Button>(view).FirstOrDefault(x=>x.Name=="AssistantSend");
                    if(app.Windows.Cast<Window>().Any(w=>w.IsVisible))throw new Exception("Visible UI");
                    bool expected=(!r.UsesDiary||s.DiaryForAi)&&(!r.UsesProjects||opt.IsChecked==true);
                    if(!field.Text.Contains(marker)||(payload!=null&&payload.Text.Contains(marker))!=expected||(send!=null&&send.IsEnabled)!=expected)
                        throw new Exception("Scope check failed "+mode+" "+mask);
                    checks++;
                    if(expected && (r.UsesProjects||r.UsesDiary)){
                        s.DiaryForAi=false;opt.IsChecked=false;
                        if((bool)t.GetMethod("CanShare",F).Invoke(desk,null))throw new Exception("Consent revocation");
                    }
                    view.Close();
                    }
                }
            }
        }
        Console.WriteLine("PASS "+checks+" offline report consent combinations");
    }
}
