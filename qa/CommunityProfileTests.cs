// SPDX-License-Identifier: MPL-2.0
using System;
using System.IO;
using System.Linq;
using System.IO.Compression;
using Forestime;

// 只使用独立的合成目录和占位值，不读取当前用户的原始设置或环境密钥。
static class CommunityProfileTests
{
    static int n;
    static void Check(bool v, string message) { if (!v) throw new Exception("Community: " + message); n++; }
    static void Reject(Action a, string message)
    {
        try { a(); }
        catch (IOException) { Check(true,message);return; }
        catch (ArgumentException) { Check(true,message);return; }
        throw new Exception("Community profile not rejected: " + message);
    }

    public static int Run(string directory)
    {
        n = 0;
        string root=Path.GetFullPath(Path.Combine(Directory.GetParent(directory).FullName,"community-"+Guid.NewGuid().ToString("N").Substring(0,6)));
        Directory.CreateDirectory(root);
        string personal=Path.Combine(root,"Forestime"), standard=Path.Combine(root,"ForestimeCommunity");
        Directory.CreateDirectory(personal);
        var first=new StateStore(personal);
        Check(first.Save(new SavedState{DraftTaskName="Fixture Alpha"}),"seed alternate profile");
        var original=File.ReadAllBytes(Path.Combine(personal,"state.json"));
        Func<string,string> path=arg=>CommunityProfile.Resolve(new[]{"--data-dir",arg},root);
        Check(CommunityProfile.Resolve(new string[0],root)==standard,"separate default");
        Check(path(standard)==standard,"explicit standard path stays stable");
        Check(path(Path.Combine(root,"portable"))==Path.Combine(root,"portable","community-data"),"isolate portable root");
        var project=Path.Combine(root,"project","Forestime");
        Directory.CreateDirectory(project);
        Check(path(project)==Path.Combine(project,"community-data"),"project name is not a user profile");
        Check(path(path(Path.Combine(root,"portable")))==path(Path.Combine(root,"portable")),"restart cannot nest portable profile");
        Reject(()=>path(personal),"alternate default");
        Reject(()=>path(Path.Combine(personal.ToUpperInvariant(),"logs")),"alternate child and case");
        Reject(()=>path(Path.Combine(root,"portable","..","Forestime")),"canonical path");
        Reject(()=>path(Path.Combine(root,"community-web-data")),"web profile");
        var web=Path.Combine(root,"web-fixture");
        Directory.CreateDirectory(web);
        File.WriteAllText(Path.Combine(web,".forestime-community-web"),"fixture");
        Reject(()=>path(Path.Combine(web,"community-data")),"web marker in custom path");
        Reject(()=>CommunityProfile.Resolve(new[]{"--data-dir"},root),"missing value");
        Reject(()=>CommunityProfile.Resolve(new[]{"--data-dir",root,"--data-dir",standard},root),"duplicate argument");
        string foreign=Path.Combine(root,"other");
        Directory.CreateDirectory(foreign);
        File.WriteAllText(Path.Combine(foreign,"state.json"),"sentinel");
        Reject(()=>path(foreign),"unmarked state root");
        Reject(()=>path(Path.Combine(foreign,"community-data")),"foreign parent with manually selected child");
        Check(!Directory.Exists(Path.Combine(foreign,"community-data")),"no write to foreign root");
        var unknown=Path.Combine(root,"unmarked");
        Directory.CreateDirectory(unknown);
        File.WriteAllText(Path.Combine(unknown,"router-text.dpapi"),"opaque test value");
        Reject(()=>CommunityProfile.Claim(unknown),"no implicit adoption of unmarked data");
        Reject(()=>path(Path.Combine(unknown,"child","grandchild")),"reject nested foreign account");
        CommunityProfile.Claim(standard);
        var old=new StateStore(standard);
        Check(old.Save(new SavedState{DraftTaskName="Fixture Community"}),"seed marked community");
        var saved=File.ReadAllBytes(Path.Combine(standard,"state.json"));
        CommunityProfile.Claim(standard);
        CommunityProfile.Claim(standard);
        Check(saved.SequenceEqual(File.ReadAllBytes(Path.Combine(standard,"state.json")))&&
            File.Exists(Path.Combine(standard,CommunityProfile.Marker))&&old.Load().DraftTaskName=="Fixture Community","marked community profile remains intact");
        var portable=path(Path.Combine(root,"portable"));
        CommunityProfile.Claim(portable);
        Check(File.Exists(Path.Combine(portable,CommunityProfile.Marker)),"portable marker");
        Reject(()=>path(Path.Combine(portable,"community-data")),"nested data folder");
        File.WriteAllText(Path.Combine(portable,CommunityProfile.Marker),"unknown");
        Reject(()=>CommunityProfile.Claim(portable),"foreign profile marker");
        using(var a=InstanceLease.TryAcquire(personal))
        using(var b=InstanceLease.TryAcquire(standard))
        {
            Check(a!=null&&b!=null,"independent leases");
            Check(InstanceLease.TryAcquire(standard)==null&&!a.ConsumeActivation()&&b.ConsumeActivation(),"activation stays in one profile");
        }
        var previousVar="MIMO_"+"API_KEY";
        var alias="FORESTIME_COMMUNITY_MIMO_API_KEY";
        // 测试进程独立，结束时不还原或查询任何父进程秘密。
        Environment.SetEnvironmentVariable(previousVar,"mock-standard-provider");
        Environment.SetEnvironmentVariable(alias,null);
        var key=new MimoCredential(standard);
        Check(!key.Available,"ignore generic environment key");
        Environment.SetEnvironmentVariable(alias,"mock-community-provider");
        Check(key.Read()=="mock-community-provider","community-only environment key");
        Environment.SetEnvironmentVariable(alias,null);
        Environment.SetEnvironmentVariable(previousVar,null);
        key.Save("mock-community-provider");
        Check(!new MimoCredential(personal).Available&&key.Available,"separate protected credential files");
        Check(original.SequenceEqual(File.ReadAllBytes(Path.Combine(personal,"state.json"))),"alternate state untouched");

        var model=new SavedState{ShareDiary=true,DiaryForAi=true,PendingReminder=true,PendingBreakOffer=true};
        var flags=model.EnsureProjectBook().Flags;
        flags.CoachPreviewUnreviewed=true;
        Check(!new CoachHost().TrainingEnabled && new CoachHost().AllowedClipIds(model,300000).Length==0,
            "unreviewed exercise denied with imported preview flag");
        model.ProjectBook.Normalize();
        Check(!flags.CoachPreviewUnreviewed,"untrusted preview bit reset");
        model.Digests.Automatic=model.Digests.Weekly=model.Digests.Monthly=true;
        model.Cloud.Email="fixture@example.invalid";model.Cloud.Enabled=true;
        var from=Guid.NewGuid().ToString("N");
        model.Cloud.Devices[from]="synthetic-machine";
        model.Cloud.Replica.Set("pref/fixture","private-old-value",from);
        var reminder=ExtraReminder.Create("Synthetic timer",ReminderRepeat.AfterMinutes,DateTime.Today,0,0,5,DateTime.UtcNow,TimeZoneInfo.Utc,null);
        model.Reminders.Put(reminder,from);
        var archive=Path.Combine(root,"fixture.zip");
        DataTransfer.ExportPackage(archive,model,new DiaryBook(),false,null);
        Check(model.Reminders.Rules[reminder.Id].Enabled&&model.Cloud.Enabled&&model.Digests.Automatic,"no changes to source");
        string json;
        using(var fs=File.OpenRead(archive))
        using(var z=new ZipArchive(fs,ZipArchiveMode.Read))
        using(var reader=new StreamReader(z.GetEntry("state.json").Open()))json=reader.ReadToEnd();
        Check(!json.Contains("synthetic-machine")&&!json.Contains(model.Cloud.Email)&&
            !json.Contains(from)&&!json.Contains("private-old-value"),"no account, devices or sync history in exported JSON");
        var raw=Path.Combine(root,"state.json");LocalFiles.Write(raw,model);
        File.WriteAllText(Path.Combine(root,"three-lines.json"),"{");
        File.WriteAllText(Path.Combine(root,"home-state.json"),"{");
        foreach(string file in new[]{archive,raw})
        {
            var preview=DataTransfer.InspectPackage(file);
            var inspected=LocalFiles.Parse<SavedState>(preview.ValidatedStateJson);
            Check(!inspected.Cloud.Enabled&&String.IsNullOrEmpty(inspected.Cloud.Email)&&inspected.Cloud.Devices.Count==0&&
                inspected.Cloud.Replica.Rows.Count==0,"cloud detached");
            Check(!inspected.ShareDiary&&!inspected.DiaryForAi&&!inspected.Digests.Automatic&&
                !inspected.Digests.Monthly&&!inspected.Digests.Weekly,"no automatic external processing");
            Check(!inspected.PendingReminder&&!inspected.PendingBreakOffer&&inspected.Reminders.Owners.Count==0&&
                !inspected.Reminders.Rules[reminder.Id].Enabled,"no alarm ownership on transfer");
            if(file==raw)Check(!preview.HasDiary&&!preview.IncludesLocalExtensions,"only selected raw file is read");
        }
        return n;
    }
}
