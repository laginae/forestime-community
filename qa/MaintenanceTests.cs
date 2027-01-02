// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Threading;
using Forestime;

internal static class MaintenanceTests
{
    static int assertions;
    static void Must(bool ok,string rule)
    {
        if(!ok) throw new Exception("Maintenance: "+rule);
        assertions++;
    }
    public static void Run(string parent)
    {
        var queue=new LatestWriteQueue();
        int calls=0, last=-1;
        using(var started=new ManualResetEventSlim())
        using(var resume=new ManualResetEventSlim())
        {
            queue.Submit(delegate { Interlocked.Increment(ref calls); started.Set(); resume.Wait(5000); return false; });
            Must(started.Wait(3000),"worker started");
            for(int n=0;n<100;n++){
                int value=n;
                queue.Submit(delegate { Interlocked.Increment(ref calls); last=value; return true; });
            }
            Must(calls==1 && queue.HasResult && queue.Saving,"bounded writer");
            resume.Set();
            Must(queue.Flush() && calls==2 && last==99 && !queue.HasResult,"latest snapshot wins");
            queue.Submit(delegate { throw new IOException(); });
            Must(!queue.Flush(),"worker error");
        }

        var root=Path.Combine(parent,"maintenance");
        Directory.CreateDirectory(root);
        var store=new StateStore(root);
        var model=store.Load();
        var stats=new WorkStatistics(model.Work,TimeZoneInfo.Local);
        var report=new ReviewLog(root,Path.Combine(root,"local"),stats.ReviewId);
        int captures=0;
        var saves=new SaveCoordinator(store,report,stats,model,t=>captures++);
        var now=DateTime.Today.AddHours(11).ToUniversalTime();
        for(int n=0;n<24;n++){
            model.DraftTask="p"+n;
            Must(saves.Begin(now),"enqueue "+n);
        }
        saves.Dirty=true;
        Must(saves.Collect(now,true)==null && saves.Dirty,"old completion cannot confirm a new edit");
        Must(store.Load().DraftTask=="p23" && captures==24,"load barrier");
        Must(saves.Due(now.AddSeconds(3)) && !saves.Due(now.AddSeconds(1)),"dirty deadline");
        Must(saves.Flush(store.Save,now),"flush");
        Must(!saves.Due(now.AddSeconds(40)) && saves.Due(now.AddDays(1)),"clean day and midnight");
        string temp=Path.Combine(root,"state.json.tmp");
        using(File.Open(temp,FileMode.Create,FileAccess.ReadWrite,FileShare.None)){
            model.DraftTask="retry";
            Must(saves.Begin(now) && saves.Collect(now,true)==false && saves.Dirty,"pending write failed");
        }
        Must(saves.Due(now.AddSeconds(4)) && saves.Begin(now.AddSeconds(4)) &&
             saves.Collect(now.AddSeconds(5),true)==true && store.Load().DraftTask=="retry","retried after lock released");
        using(File.Open(report.AutomaticPath,FileMode.Open,FileAccess.Read,FileShare.None)){
            report.CategoriesChanged();
            Must(saves.Begin(now) && saves.Collect(now,true)==true,"database remains saved");
            Must(report.LastError!="" && !saves.Due(now.AddSeconds(5)) && saves.Due(now.AddSeconds(30)),"retry log independently");
        }
        Must(saves.Begin(now.AddSeconds(31)) && saves.Collect(now.AddSeconds(32),true)==true && report.LastError=="","log recovery");

        var access=new TextAccess(root);
        var flags=model.EnsureProjectBook().Flags;
        var original=model.Digests;
        flags.IncludeProjectsInAiReport=model.DiaryForAi=original.Automatic=true;
        Must(!access.ChangeProvider(TextService.DeepSeek,model,flags,()=>false) &&
            model.Digests==original && flags.IncludeProjectsInAiReport && model.DiaryForAi,"consent rollback");
        try{ access.ChangeProvider(TextService.DeepSeek,model,flags,delegate {throw new IOException();}); }
        catch(IOException){}
        Must(access.Generation==0 && model.Digests==original && model.DiaryForAi && flags.IncludeProjectsInAiReport,"exception rollback");
        Must(access.ChangeProvider(TextService.DeepSeek,model,flags,()=>true) && access.Generation==1 &&
            !model.DiaryForAi && !flags.IncludeProjectsInAiReport && !model.Digests.Automatic && model.Digests.NumbersOnly,"provider grant change");
        Console.WriteLine("PASS "+assertions+" queue, retry, consent and coalescing checks");
    }
}
