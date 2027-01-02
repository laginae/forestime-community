// SPDX-License-Identifier: MPL-2.0
// Native libraries, keyboard registration and both output implementations are deliberately excluded.
using System;
using System.Drawing;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace Forestime.Light
{
    static class LightEngineTests
    {
        static int checks;
        static void Check(bool ok,string message)
        {
            if(!ok)throw new Exception("Light: "+message);checks++;
        }
        sealed class Fake : ILightOutput, IGammaBaseline
        {
            public string OriginalStamp{get;set;}
            public string ExpectedStamp{get;set;}
            public bool Active{get;private set;}
            public string Error{get;private set;}
            internal int Writes,Restores,Pulses,Value,K;
            internal bool Reject,RejectKeep,Lost,RejectWrite,ThrowOnPulse;
            public bool Begin(LightScreen s,int v,int k,bool en)
            {
                if(Reject||(ExpectedStamp!=null&&OriginalStamp!=ExpectedStamp))return false;
                Active=true;Value=v;K=k;Writes++;return true;
            }
            public bool Keep(){return Active&&!RejectKeep;}
            public bool Change(int p,int k)
            {
                if(RejectWrite)return false;
                Value=p;K=k;Writes++;return true;
            }
            public bool Pulse(){
                Pulses++;if(ThrowOnPulse)throw new IOException("synthetic fault");
                if(Lost){Error="Other display utility active";Active=false;}
                return Active;
            }
            public void Restore(){if(Active)Restores++;Active=false;}
            public void Dispose(){Restore();}
        }
        sealed class Harness:IDisposable
        {
            public LightEngine E;
            public List<LightScreen> Screens=new List<LightScreen>();
            public List<Fake> Fakes=new List<Fake>();
            public Fake Next=new Fake();
            public DateTime Local=new DateTime(2026,1,1,18,59,52);
            public long Ms;
            public bool Ready=true,SaveOK=true;
            public int Saves;
            public Harness(LightSettings prefs=null)
            {
                for(int n=0;n<3;n++)
                    Screens.Add(new LightScreen{Key=new string((char)('a'+n),32),Device="fake"+n,Name="Screen"+n,
                        Stable=n<2,GammaAllowed=n<2,Primary=n==0,Bounds=new Rectangle(n*1024,0,1024,768)});
                E=new LightEngine(prefs??new LightSettings(),en=>Screens,m=>{
                    Fake f=Next;Next=new Fake();Fakes.Add(f);return f;},()=>Ms,()=>Local,()=>{
                        Saves++;return SaveOK;},()=>Ready);
                E.RefreshScreens();E.Tick();
            }
            public void Wait(int duration){
                while(duration>0){int step=Math.Min(duration,250);Ms+=step;Local=Local.AddMilliseconds(step);E.Tick();duration-=step;}
            }
            public void Dispose(){E.Dispose();Check(Fakes.All(x=>!x.Active),"released on close");}
        }

        static LightProfile DayNight(){return new LightProfile{Schedule=true,DayStart=420,NightStart=1140,DayPercent=96,
            DayKelvin=6400,NightKelvin=4000,NightPercent=65};}
        static void Schedules()
        {
            var sched=DayNight();
            for(int n=0;n<1440;n++){
                DateTime wall=DateTime.Today.AddMinutes(n);
                Check(LightEngine.DayAt(sched,wall)==(n>=420&&n<1140),"normal interval");
                var reverse=sched.Copy();reverse.DayStart=1140;reverse.NightStart=420;
                Check(LightEngine.DayAt(reverse,wall)==(n>=1140||n<420),"interval spans midnight");
            }
            using(var h=new Harness()){
                var e=h.E;
                e.Preview(sched,false);Check(e.View.Testing&&e.View.CurrentPercent==96,"active day");
                h.Wait(500);e.Keep();var day=h.Fakes.Single();
                h.Wait(6600);Check(day.Writes==1&&day.Value==96,"no idle writes");
                h.Wait(2000);Check(day.Value<96&&day.Value>=90&&day.K>=6000,"soft transition");
                h.Wait(15000);Check(day.Value==65&&day.K==4000,"night reached");
                int writes=day.Writes;e.Nudge(1,1);Check(day.Writes==writes,"locked preset");
                h.Wait(60000);Check(day.Writes==writes,"no repeated writes");
                h.Local=h.Local.AddHours(13);h.Wait(15000);
                Check(day.Value==96&&day.K==6400,"wake next day");
                e.Select(1);e.Preview(new LightProfile{Percent=84,Kelvin=4800},false);e.Keep();
                Check(e.View.ActiveCount==2&&h.Fakes.Last().Value==84,"two different outputs");
                e.Nudge(1,1);Check(e.View.CurrentKelvin==4900&&e.View.CurrentPercent==86,"manual nudges");
                for(int i=0;i<120;i++)e.Nudge(-1,-1);
                Check(e.View.CurrentKelvin==3000&&e.View.CurrentPercent==40,"clamped nudges");
                e.Restore();Check(day.Active&&!e.View.Active&&e.View.ActiveCount==1,"single restore");
                e.ToggleResearch();Check(!day.Active&&!e.View.CanApply&&e.Config.Research,"color work clears all");
                e.Preview(sched,true);Check(!e.HasLight,"no color work write");
                e.ToggleResearch();Check(!e.HasLight,"leaving color work inert");
                sched.DayStart=sched.NightStart;e.Preview(sched,true);Check(!e.HasLight,"equal times blocked");
            }
        }
        static void Trial()
        {
            using(var h=new Harness()){
                var e=h.E;
                Check(!e.HasLight&&h.Fakes.Count==0&&e.View.CanApply,"opening is inert");
                var s=e.View.Profile;s.Percent=86;
                Check(e.View.Profile.Percent==95,"edits remain in panel");
                e.Preview(s,false);Check(e.View.Testing&&e.View.SecondsLeft==10,"trial started");
                s.Percent=61;h.Wait(9999);e.Select(1);
                Check(e.View.Selected==0&&e.View.CurrentPercent==86&&e.View.SecondsLeft==1,"frozen trial target");
                h.Wait(1);Check(h.Fakes.Single().Restores==1&&!e.HasLight&&h.Saves==0,"timeout no save");
                e.Keep();Check(!e.HasLight,"late confirmation ignored");
                h.Ready=false;e.RefreshScreens();e.Preview(s,true);Check(!e.HasLight&&!e.View.CanApply,"emergency key unavailable");
                h.Ready=true;e.RefreshScreens();
                s.Mode=LightMode.Window;e.Preview(s,false);Check(e.View.Picking&&h.Fakes.Count==1,"delayed selection");
                h.Wait(2999);Check(e.View.Picking&&h.Fakes.Count==1,"not early");
                e.Escape();h.Wait(1500);Check(!e.HasLight&&h.Fakes.Count==1,"pending pickup canceled");
                e.Preview(s,false);h.Wait(3000);Check(e.IsTesting&&h.Fakes.Count==2&&e.View.SecondsLeft==10,"full trial after pickup");
                e.Keep();Check(e.View.Active&&!e.View.Testing&&h.Saves==1,"window kept");
                e.Interrupt();Check(!e.HasLight&&!e.View.GammaUnlocked,"lock");
                e.Preview(s,false);h.Ms+=4100;e.Tick();Check(!e.HasLight,"abandon delayed capture");
                e.Preview(new LightProfile(),false);e.Keep();
                h.Ms+=60000;e.Tick();Check(!e.HasLight,"dispatcher pause");
                e.Preview(new LightProfile(),false);e.Keep();h.Screens.Clear();e.RefreshScreens();
                Check(!e.HasLight&&e.View.Selected==-1&&!e.View.CanApply,"unplugged");
            }
        }
        static void GammaLimits()
        {
            var g=new LightProfile{Mode=LightMode.Gamma,Percent=95,Kelvin=6500};
            using(var h=new Harness()){
                var e=h.E;e.Preview(g,false);Check(!e.HasLight,"need physical check");
                e.Select(2);e.Preview(g,true);Check(h.Fakes.Count==0,"virtual no gamma");
                e.Select(0);
                foreach(var p in new[]{100,94,39,-1,101}){g.Percent=p;e.Preview(g,true);Check(!e.HasLight,"initial gamma range");}
                g.Percent=95;g.Kelvin=6199;e.Preview(g,true);Check(!e.HasLight,"initial warmth");
                g.Kelvin=6200;g.Schedule=true;e.Preview(g,true);Check(!e.HasLight,"no schedule until verified");
                g.Schedule=false;e.Preview(g,true);Check(e.HasLight&&!e.View.GammaUnlocked,"no premature unlock");
                e.Keep();Check(e.View.GammaUnlocked,"positive confirmation");
                e.Select(1);Check(!e.View.GammaUnlocked,"unlock per screen");
                e.Select(0);g.Percent=60;g.Kelvin=3800;e.Preview(g,true);e.Keep();
                Check(e.View.CurrentPercent==60&&e.View.CurrentKelvin==3800,"changed after confirmation");
                e.Escape();Check(!e.HasLight&&!e.View.GammaUnlocked,"emergency clears verification");
                using(var fresh=new Harness(e.Config)){
                    Check(!fresh.E.HasLight&&!fresh.E.View.GammaUnlocked&&fresh.E.View.Profile.Percent==95,"restart only preview");
                    fresh.E.Preview(fresh.E.View.Profile,true);fresh.E.Keep();
                    Check(fresh.E.View.CurrentPercent==95&&fresh.E.View.Profile.Percent==60,"old level is draft only");
                }
                e.Select(2);e.Preview(new LightProfile(),false);e.Keep();
                Check(e.View.Active&&!e.Config.Profiles.ContainsKey(h.Screens[2].Key),"temporary overlay only");
                e.RefreshScreens();h.Screens[1].Key=h.Screens[0].Key;
                e.Select(0);g.Percent=95;g.Kelvin=6500;e.Preview(g,true);Check(!e.HasLight,"ambiguous device refused");
            }
        }
        static void GammaRecheck()
        {
            string key=new string('a',32),proof=new string('e',32),route=new string('3',32);
            var saved=new LightSettings();
            var mild=new LightProfile{Mode=LightMode.Gamma};
            var dark=new LightProfile{Mode=LightMode.Gamma,Percent=50};
            int probes=0;
            using(var h=new Harness(saved)){
                var e=h.E;h.Screens[0].RouteStamp=route;
                e.ReadGammaStamp=s=>{probes++;return proof;};
                Check(!e.Recheck(true)&&probes==0,"no recheck before first successful trial");
                h.Next.OriginalStamp=proof;e.Preview(mild,true);h.Wait(10000);
                Check(!e.View.GammaRemembered&&!e.View.GammaUnlocked,"timed-out gamma cannot authorize");
                h.Next.OriginalStamp=proof;e.Preview(mild,true);e.Keep();
                Check(saved.Profiles[key].GammaStamp==proof&&e.View.GammaUnlocked,"remember after physical confirmation only");
                h.Next.OriginalStamp=proof;e.Preview(dark,true);e.Keep();
                Check(saved.Profiles[key].Percent==50&&e.View.CurrentPercent==50,"confirmed dark setting");
            }
            using(var h=new Harness(saved)){
                var e=h.E;h.Screens[0].RouteStamp=route;
                e.ReadGammaStamp=s=>{probes++;return proof;};e.RefreshScreens();
                Check(e.View.GammaRemembered&&!e.View.GammaUnlocked&&e.View.Profile.Percent==95&&probes==0&&!e.HasLight,"restart dormant");
                Check(!e.Recheck(false)&&probes==0,"no read without presence");
                e.Preview(dark,true);Check(!e.HasLight&&h.Fakes.Count==0,"stamp cannot bypass trial");
                e.Select(1);Check(!e.Recheck(true)&&probes==0,"different screen");
                e.Select(0);h.Screens[0].GammaAllowed=false;
                Check(!e.Recheck(true)&&probes==0,"remote or HDR not checked");
                h.Screens[0].GammaAllowed=true;
                h.Ready=false;e.RefreshScreens();Check(!e.Recheck(true)&&probes==0,"missing emergency key");
                h.Ready=true;e.RefreshScreens();e.ToggleResearch();Check(!e.Recheck(true)&&probes==0,"proofing");
                e.ToggleResearch();
                Check(e.Recheck(true)&&probes==1&&!e.HasLight&&h.Fakes.Count==0&&e.View.Profile.Percent==50,"matched recheck is read-only");
                e.Preview(dark,false);Check(h.Fakes.Count==0,"unlock is not presence");
                h.Next.OriginalStamp=new string('4',32);e.Preview(dark,true);
                Check(h.Fakes.Last().Writes==0&&h.Fakes.Last().ExpectedStamp==proof&&!e.View.GammaUnlocked&&e.View.Warning,"curve changed after recheck");
                Check(!e.Recheck(true)&&!e.HasLight,"failed write requires a fresh mild trial");
                e.RefreshScreens();e.ReadGammaStamp=s=>new string('6',32);
                Check(!e.Recheck(true)&&!e.View.GammaUnlocked&&!e.HasLight&&!e.View.GammaRemembered,"mismatched fingerprint");
                h.Next.OriginalStamp=proof;e.Preview(mild,true);e.Keep();
                Check(e.View.CurrentPercent==95&&e.View.Profile.Percent==50,"recheck failure does not overwrite old draft");
                e.Escape();Check(!e.HasLight&&!e.Recheck(true),"emergency stop locks quick path");
                e.RefreshScreens();e.ReadGammaStamp=s=>{throw new IOException();};
                Check(!e.Recheck(true)&&!e.HasLight&&!e.View.GammaUnlocked,"probe error");
                e.RefreshScreens();e.ReadGammaStamp=s=>proof;Check(e.Recheck(true),"matching screen");
                h.Next.OriginalStamp=proof;e.Preview(e.View.Profile,true);
                Check(e.View.Testing&&e.View.CurrentPercent==50&&e.View.SecondsLeft==10,"rechecked 10-second trial");
                h.Wait(10000);Check(!e.HasLight&&h.Fakes.Last().Restores==1,"rechecked timeout still restores");
                e.Interrupt();Check(!e.View.GammaUnlocked&&!e.HasLight,"pause clears verification");
                h.Screens[1].Key=key;
                Check(!e.Recheck(true),"ambiguous key cannot quick unlock");
            }
        }
        static void Failures()
        {
            using(var h=new Harness()){
                var e=h.E;
                h.Next.Reject=true;e.Preview(new LightProfile(),false);
                Check(!e.HasLight&&e.View.Warning,"backend unavailable");
                h.Next.RejectKeep=true;e.Preview(new LightProfile(),false);e.Keep();
                Check(!e.HasLight&&e.View.Warning,"confirm failed");
                e.Preview(new LightProfile(),false);e.Keep();h.Fakes.Last().Lost=true;h.Wait(200);
                Check(!e.HasLight&&h.Fakes.Last().Restores==0,"external change is not overwritten");
                h.Next.ThrowOnPulse=true;e.Preview(new LightProfile(),false);h.Wait(500);
                Check(!e.HasLight&&h.Fakes.Last().Restores==1,"exception fail-safe");
                h.Next.RejectWrite=true;e.Preview(new LightProfile(),false);e.Keep();e.Nudge(1,0);
                Check(!e.HasLight&&e.View.Warning,"failed nudge");
                h.SaveOK=false;e.Preview(new LightProfile(),false);e.Keep();
                Check(e.HasLight&&e.View.Warning,"persistence problem reported");
                e.SetEnglish(true);Check(e.View.English,"language switch");
                e.RestoreAll();e.RestoreAll();Check(h.Fakes.Last().Restores==1,"idempotent reset");
                foreach(var item in new[]{new LightProfile{Percent=0},new LightProfile{Mode=(LightMode)200},
                    new LightProfile{DayStart=-1},new LightProfile{NightStart=1440},new LightProfile{NightKelvin=-1},null}){
                    e.Preview(item,true);Check(!e.HasLight,"invalid value refused");
                }
            }
        }
        static void Storage(string root)
        {
            string dir=Path.Combine(root,"light-qa-"+Guid.NewGuid().ToString("N").Substring(0,8));
            string marker=new string('a',32);
            bool failed;
            var p=LightSettings.Read(dir,out failed);
            Check(!failed&&p.Profiles.Count==0,"no state by default");
            p.Profiles.Add(marker,DayNight());p.English=true;p.Research=true;
            p.Profiles[marker].Mode=LightMode.Gamma;
            p.Profiles[marker].GammaStamp=new string('c',32);
            Check(p.Write(dir)&&p.Write(dir),"atomic encrypted write");
            string file=Path.Combine(dir,"light-v1.protected");
            byte[] data=File.ReadAllBytes(file);
            Check(!System.Text.Encoding.UTF8.GetString(data).Contains(marker),"preferences protected");
            var restore=LightSettings.Read(dir,out failed);
            Check(!failed&&restore.Profiles.Single().Value.NightKelvin==4000&&restore.English&&restore.Research,"read preferences");
            Check(restore.Profiles[marker].GammaStamp==new string('c',32),"protected evidence round trip");
            p.Profiles[marker].GammaStamp="untrusted";Check(!p.Write(dir),"invalid evidence rejected");
            p.Profiles[marker].GammaStamp=null;
            using(var h=new Harness(restore)){Check(!h.E.HasLight&&!h.E.View.CanApply,"protected launch remains off");}
            data[data.Length-1]^=1;File.WriteAllBytes(file,data);
            Check(LightSettings.Read(dir,out failed).Profiles.Count==0&&failed,"tampering resets to preview");
            p.Profiles[marker].DayKelvin=9900;Check(!p.Write(dir),"refuse bad preference");
            File.Delete(file);Directory.Delete(dir,false);
        }
        public static int Main(string[] args)
        {
            try{Trial();GammaLimits();GammaRecheck();Schedules();Failures();Storage(args[0]);Console.WriteLine("PASS: "+checks+" light engine assertions with simulated outputs only.");return 0;}
            catch(Exception e){Console.WriteLine(e);return 1;}
        }
    }
}
