// SPDX-License-Identifier: MPL-2.0
using System;
using System.Linq;
using System.Collections.Generic;
using System.IO;
using System.Web.Script.Serialization;
using Forestime;

static class WalkTests
{
    static int passed;
    static readonly JavaScriptSerializer json = new JavaScriptSerializer();
    static void Check(bool ok, string reason) { if (!ok) throw new Exception(reason); passed++; }
    static string Text(object item) { return json.Serialize(item); }
    public static int Run(string output)
    {
        var first = new DateTime(2026,12,12,9,0,0, DateTimeKind.Utc);
        var s = new SavedState();
        var logs = new DiaryBook();
        var work = new WorkStatistics(s.Work, TimeZoneInfo.Utc, ()=>-1);
        var timer = new TimerEngine(work,s.Notebook);
        var zero = new WalkCatalogue(s,work,5);
        Check(zero.Current(s) && zero.Find(0)==null && zero.Card(-1,s.Notebook)==null, "empty forest cannot invent a plaque");
        Check(!s.WalkSound && s.BreakWalkMode==0 && s.WalkQuality==0, "quiet and optional by default");
        Check(zero.Shelf(s,logs)==null && zero.Read("diary","2026-12-12",s,logs)==null, "empty forest library stays locked");
        s.Notebook.Enabled = true;
        timer.StartCountdown(600000,"reminder-hidden",first,"first-round");
        timer.Tick(first.AddMinutes(10));
        Check(work.TreeCount==0, "partial progress has no tree");
        work.SelectCategory(3);
        s.Notebook.DraftPlan = "plan-secret\nsecond line";
        timer.StartCountdown(1500000,"other-reminder",first.AddMinutes(12),"second-round");
        var task = s.Notebook.Active;
        Check(timer.BeginImmediateBreak(300000,"break",first.AddMinutes(22)), "interrupted work");
        Check(timer.ResumeInterruptedWork(first.AddMinutes(25)), "resume interrupted work");
        timer.Tick(first.AddMinutes(40));
        task.Result = "result-secret <b>text</b>";
        Check(work.TreeCount==1 && !zero.Current(s), "25-minute threshold invalidates atlas");
        var index = new WalkCatalogue(s,work,6);
        var tree = index.Find(0);
        Check(tree.TaskId==task.Id && tree.PlantedUtc==first.AddMinutes(30).Ticks && tree.Species==3, "completion interval owns tree after a pause");
        Check(index.ContainsDay("2026-12-12") && !index.ContainsDay("2026-12-32") && !index.ContainsDay("2026-12-13"), "known dates only");
        var atlas = Text(index.Atlas(s,"auto"));
        Check(atlas.Contains("2026-12-12") && atlas.Contains("[0,3,3]") && atlas.Contains("\"mode\":\"auto\""), "atlas retains real species, mode and IDs");
        Check(!atlas.Contains(task.Id) && !atlas.Contains("secret") && !atlas.Contains("reminder") && !atlas.Contains("round"), "no notes, reminder text, private IDs or plans on load");
        var card = Text(index.Card(0,s.Notebook));
        Check(card.Contains("09:30") && card.Contains("plan-secret") && card.Contains("result-secret") && card.Contains("second-round") && !card.Contains("first-round"), "one selected task only");
        Check(card.Contains("\"minutes\":35") && card.Contains("\"seconds\":1500") && card.Contains("\"planned\":1500"), "day total and planned vs actual work");
        Check(work.TotalRestTicks==TimeSpan.FromMinutes(3).Ticks && work.TreeProgressTicks==TimeSpan.FromMinutes(10).Ticks, "reading leaves rest and work unchanged");
        work.ReclassifyTask(task.Id,1);
        Check(!index.Current(s) && work.TreeCount==1 && s.Work.Trees[0].Species==1 && s.Work.Trees[0].TaskId==task.Id, "tree species follows a correction");
        index = new WalkCatalogue(s,work,7);
        Check(index.Find(0).PlantedUtc==first.AddMinutes(30).Ticks, "rebuild preserves moment");
        s.BreakWalkMode=3;s.WalkSound=true;s.WalkVolume=1;s.WalkQuality=2;
        var store = new StateStore(Path.Combine(output,"walk-settings"));
        Check(store.Save(s),"save walk preferences");
        var saved=store.Load();
        var restored=new WorkStatistics(saved.Work,TimeZoneInfo.Utc);
        Check(saved.BreakWalkMode==3 && saved.WalkSound && saved.WalkVolume==1 && saved.WalkQuality==2, "walk preference roundtrip");
        Check(restored.TreeCount==1 && WalkCatalogue.Linked(saved.Work.Trees[0],saved.Notebook).Id==task.Id, "reload associates the exact task");
        saved.Hair=3;saved.Outfit=2;saved.Skin=1;saved.WalkFirstPerson=true;saved.GoldenTrail=true;saved.ChimeStyle=2;
        saved.SoundPreset=5;saved.SoundMixes=new int[6][];saved.SoundMixes[5]=new[]{55,0,13,0,7,81};
        Check(store.Save(saved),"save appearance and ambience");
        saved=store.Load();
        Check(saved.Hair==3 && saved.Outfit==2 && saved.Skin==1 && saved.WalkFirstPerson && saved.GoldenTrail,"traveler appearance reloads");
        Check(saved.SoundPreset==5 && saved.SoundMixes[5][5]==81 && saved.SoundMixes[5][1]==0 && saved.ChimeStyle==2,"muted birds, piano and reminder tone roundtrip");
        saved.Skin=-1;saved.Outfit=45;saved.Hair=77;saved.SoundPreset=6;saved.ChimeStyle=40;
        saved.SoundMixes[0]=new[]{1}; saved.SoundMixes[5][4]=101;
        Check(store.Save(saved),"save out-of-range fixture");saved=store.Load();
        Check(saved.Skin==0 && saved.Outfit==0 && saved.Hair==0 && saved.SoundPreset==0 && saved.ChimeStyle==0,"unknown options normalize");
        Check(saved.SoundMixes[0]==null&&saved.SoundMixes[5]==null,"bad mixer rows ignored");
        s.Notebook.Entries.Remove(task);
        Check(Text(index.Card(0,s.Notebook)).Contains("\"task\":null") && work.TreeCount==1, "deleting the text does not remove earned time or guess another task");
        saved.BreakWalkMode=-1;saved.WalkQuality=55;saved.WalkVolume=170;
        store.Save(saved);saved=store.Load();
        Check(saved.BreakWalkMode==0 && saved.WalkQuality==0 && saved.WalkVolume==0, "unsupported settings normalize");
        foreach(int option in new[]{4,5,6,7})
        {
            saved.BreakWalkMode=option;
            Check(store.Save(saved) && store.Load().BreakWalkMode==(option==7?0:option), "cabin modes persist and unknown values revert to normal");
        }
        var old = new LegacyWorkDay { Work = new[]{ WorkStatistics.TreeTicks,0L,0L,0L } };
        old.Trees.Add(new PlantedTree{Day="2026-12-02"});
        long[] totals;List<PlantedTree> materialized;
        old.Materialize(out totals,out materialized);
        Check(materialized[0].TaskId==null && materialized[0].PlantedUtc==0,"unlinked legacy dates stay unlinked");
        old.Tasks=new Dictionary<string,LegacyTaskWork> {{"checked", new LegacyTaskWork { Ticks=WorkStatistics.TreeTicks, TreeIndexes=new List<int>{0} }}};
        old.Materialize(out totals,out materialized);
        Check(materialized[0].TaskId=="checked" && old.Trees[0].TaskId==null && materialized[0].PlantedUtc==0, "use a verified old mapping without mutating the source");
        var mid = new SavedState();mid.Notebook.Enabled=true;
        var midWork=new WorkStatistics(mid.Work,TimeZoneInfo.Utc,()=>-1);
        var clock=new TimerEngine(midWork,mid.Notebook);
        DateTime start=first.Date.AddHours(23).AddMinutes(35);
        clock.StartCountdown(1500000,"",start,"late");
        clock.Tick(start.AddMinutes(25));midWork.RebuildTimeline();
        Check(mid.Work.Trees.Single().Day=="2026-12-13" && mid.Work.Trees.Single().TaskId==mid.Notebook.Latest.Id,"a midnight tree belongs to the next day with the original task");
        Check(Text(new WalkCatalogue(mid,midWork,9).Card(0,mid.Notebook)).Contains("00:00"), "local time is midnight");
        var library = new SavedState();
        var stats=new WorkStatistics(library.Work,TimeZoneInfo.Utc,()=>-1);
        const string stamp="2026-12-12";
        logs.Entries[stamp]=new DiaryEntry { Best="private-diary",Priority="take a walk", PriorityStatus=1 };
        logs.For("2026-12-11").Draft=new DiaryEntry { Improve="draft-text" };
        library.Digests.Reports[stamp]=new DigestReport { Text="day-report",Model="private-model",UsesDiary=true };
        library.Digests.Reports["W/2026-12-07"]=new DigestReport { Text="week-report", NextAction="walk more" };
        library.Digests.Reports["M/2026-12-01"]=new DigestReport { Text="month-report" };
        library.Digests.Reports["2026-12-11"]=new DigestReport { Notice="not-a-saved-report" };
        library.Digests.Reports["../not-allowed"]=new DigestReport { Text="no" };
        for(int i=0;i<999;i++)library.Work.Trees.Add(new PlantedTree{Day=stamp});
        var lockIndex = new WalkCatalogue(library,stats,10);
        Check(lockIndex.Shelf(library,logs)==null && lockIndex.Read("report",stamp,library,logs)==null,"999 trees do not reveal saved material");
        library.Work.Trees.Add(new PlantedTree{Day=stamp});
        var shelf=new WalkCatalogue(library,stats,11);
        Check(lockIndex.Shelf(library,logs)==null && shelf.Find(999)!=null && shelf.Find(1000)==null,"validate generation and bounds");
        var catalog=Text(shelf.Shelf(library,logs));
        Check(catalog.Contains(stamp)&&catalog.Contains("W/2026-12-07")&&catalog.Contains("M/2026-12-01"),"library lists daily, weekly, monthly");
        Check(!catalog.Contains("2026-12-11")&&!catalog.Contains("private")&&!catalog.Contains("draft")&&!catalog.Contains("not-allowed")&&!catalog.Contains("day-report"),"index excludes drafts, error notices and personal text");
        Check(shelf.Read("diary","2026-12-11",library,logs)==null && shelf.Read("diary",stamp,library,null)==null,"do not read drafts or broken diary");
        var book=Text(shelf.Read("diary",stamp,library,logs));
        Check(book.Contains("private-diary")&&book.Contains("已完成")&&book.Contains("\"revision\":11")&&!book.Contains("draft-text")&&!book.Contains("day-report"),"one diary with feedback");
        Check(Text(shelf.Read("report",stamp,library,logs)).Contains("day-report") && Text(shelf.Read("report","W/2026-12-07",library,logs)).Contains("walk more") && Text(shelf.Read("report","M/2026-12-01",library,logs)).Contains("month-report"),"read reports without API calls");
        Check(shelf.Read("report","../not-allowed",library,logs)==null&&shelf.Read("other",stamp,library,logs)==null,"only recognized local keys accepted");
        Check(!Text(shelf.Atlas(library,"sit")).Contains("private"),"private material excluded even when unlocked");
        // 拾遗、翼迹光色、打水漂纪录、12 秘境与自定义归途信标验证
        saved.WalkKeepsakes = new List<string> { "spring_petal", "winter_crystal", "spring_petal", "invalid_id" };
        saved.WalkPlaces = new List<string> { "pavilion", "skyisland", "meadow", "mirror", "grotto", "worldtree", "cliff", "skybridge", "pavilion", "bogus" };
        saved.WalkWaypoints = new List<string> { "0,375,-380,0", "0,-120,-340,0", "2,240,-660,2", "9,0,0,0", "1,9999,-10,0", "bad" };
        saved.WingTrailStyle = 6;
        saved.BestStoneSkips = 5;
        Check(store.Save(saved), "save keepsakes, places, waypoints, wing trail and stone skips");
        saved = store.Load();
        Check(saved.WalkKeepsakes != null && saved.WalkKeepsakes.Count == 2 &&
            saved.WalkKeepsakes.Contains("spring_petal") && saved.WalkKeepsakes.Contains("winter_crystal"), "keepsakes deduped and whitelisted");
        Check(saved.WalkPlaces != null && saved.WalkPlaces.Count == 8 &&
            saved.WalkPlaces.Contains("worldtree") && saved.WalkPlaces.Contains("skybridge") && saved.WalkPlaces.Contains("cliff"), "all 12 realms whitelisted and deduped");
        Check(saved.WalkWaypoints != null && saved.WalkWaypoints.Count == 2 &&
            saved.WalkWaypoints[0] == "0,-120,-340,0" && saved.WalkWaypoints[1] == "2,240,-660,2", "waypoints deduplicated by slot and validated");
        Check(saved.WingTrailStyle == 6 && saved.BestStoneSkips == 5, "extended trail style and stone skip record roundtrip");
        saved.WingTrailStyle = 99; saved.BestStoneSkips = 999;
        Check(store.Save(saved), "save out-of-range delight fields");
        saved = store.Load();
        Check(saved.WingTrailStyle == 0 && saved.BestStoneSkips == 0, "invalid trail style and skip counts normalize");
        int rareAt11 = WalkCatalogue.RareKind(new PlantedTree { Day = stamp }, 11, stats);
        Check(rareAt11 > 0 && !String.IsNullOrEmpty(WalkCatalogue.RareName(rareAt11)) && !String.IsNullOrEmpty(WalkCatalogue.RareStory(rareAt11)), "deterministic legacy rare tree metadata");
        Check(Text(shelf.Card(11, library.Notebook)).Contains("\"rare\":" + rareAt11), "tree card reports rare badge");

        // 完整迁移包（.zip）导出、严格校验、自动预备份与导入 + 云同步扩展字段验证
        var srcState = new SavedState {
            Hair = 2, Skin = 1, Outfit = 3, WingTrailStyle = 5, BestStoneSkips = 4,
            LongBreakInterval = 3, LongBreakMinutes = 20, BreakDelayMaxCount = 2,
            WalkPlaces = new List<string> { "pavilion", "worldtree", "skybridge" },
            WalkKeepsakes = new List<string> { "spring_petal", "winter_amber" },
            WalkWaypoints = new List<string> { "0,375,-380,0", "1,240,-660,2" }
        };
        srcState.Work.Trees.Add(new PlantedTree { Day = stamp, Species = 3, Category = 3 });
        srcState.Cloud.Enabled = true;
        var srcDiary = new DiaryBook();
        srcDiary.Entries[stamp] = new DiaryEntry { Best = "walked to the world tree", Improve = "sleep earlier", Priority = "finish share build" };
        string zipPath = Path.Combine(output, "backup-transfer-test.zip");
        var exported = DataTransfer.ExportPackage(zipPath, srcState, srcDiary, false, null);
        Check(File.Exists(zipPath) && exported.Trees == 1 && exported.DiaryDays == 1 && exported.Places == 3 && exported.Keepsakes == 2 && exported.Waypoints == 2, "export backup zip summarizes all fields");
        var inspected = DataTransfer.InspectPackage(zipPath);
        Check(inspected.Trees == 1 && inspected.DiaryDays == 1 && inspected.Places == 3 && inspected.Waypoints == 2 && inspected.HasDiary, "inspect zip backup validates state and diary");
        string targetDir = Path.Combine(output, "import-target");
        Directory.CreateDirectory(targetDir);
        File.WriteAllText(Path.Combine(targetDir, "state.json"), LocalFiles.Json(new SavedState()), LocalFiles.Utf8);
        string safetyBackup = DataTransfer.ApplyPackage(inspected, targetDir);
        Check(Directory.Exists(safetyBackup) && File.Exists(Path.Combine(safetyBackup, "state.json")), "import creates pre-import safety backup");
        var importedState = new StateStore(targetDir).Load();
        Check(importedState.Work.Trees.Count == 1 && !importedState.Cloud.Enabled &&
            importedState.WalkPlaces != null && importedState.WalkPlaces.Count == 3 &&
            importedState.WalkWaypoints != null && importedState.WalkWaypoints.Count == 2 &&
            importedState.WingTrailStyle == 5 && importedState.LongBreakMinutes == 20, "imported state roundtrips trees, realms, waypoints and disables cloud auto-sync");
        var importedDiary = LocalFiles.Parse<DiaryBook>(File.ReadAllText(Path.Combine(targetDir, "three-lines.json"), LocalFiles.Utf8));
        Check(importedDiary.Entries.ContainsKey(stamp) && importedDiary.Entries[stamp].Best == "walked to the world tree", "imported diary preserves entries");
        // 用户只选择 state.json 时不得顺带读取同目录的日志或家园。
        var fromRaw = DataTransfer.InspectPackage(Path.Combine(targetDir, "state.json"));
        Check(fromRaw.Trees == 1 && fromRaw.DiaryDays == 0 && !fromRaw.HasDiary &&
            !fromRaw.IncludesLocalExtensions && fromRaw.Places == 3, "raw state reads no sibling diary or home");
        // 非法文件应被拒绝
        string bogusFile = Path.Combine(output, "bogus.txt");
        File.WriteAllText(bogusFile, "not a backup");
        bool rejected = false;
        try { DataTransfer.InspectPackage(bogusFile); } catch (InvalidDataException) { rejected = true; }
        Check(rejected, "reject unsupported backup file");
        // 坚果云同步新增字段（长休息与 3D 秘境/拾遗/分槽信标）校验与合并
        new WorkStatistics(srcState.Work, TimeZoneInfo.Utc);
        var cloudRows = CloudData.Capture(srcState, srcDiary, false);
        Check(cloudRows.ContainsKey("pref/longBreak") && cloudRows.ContainsKey("pref/walkMeta") &&
            cloudRows.ContainsKey("waypoint/0") && cloudRows.ContainsKey("waypoint/1"),
            "cloud capture includes longBreak, walkMeta and per-slot waypoint keys");
        var peerState = new SavedState();
        new WorkStatistics(peerState.Work, TimeZoneInfo.Utc);
        var peerRep = new CloudReplica();
        string dev = Guid.NewGuid().ToString("N");
        peerRep.Set("pref/longBreak", cloudRows["pref/longBreak"], dev);
        peerRep.Set("pref/walkMeta", cloudRows["pref/walkMeta"], dev);
        peerRep.Set("waypoint/0", cloudRows["waypoint/0"], dev);
        peerRep.Set("waypoint/1", cloudRows["waypoint/1"], dev);
        CloudData.Validate(peerRep.Rows["pref/longBreak"].Single(), dev, false);
        CloudData.Validate(peerRep.Rows["pref/walkMeta"].Single(), dev, false);
        CloudData.Validate(peerRep.Rows["waypoint/0"].Single(), dev, false);
        CloudData.Validate(peerRep.Rows["waypoint/1"].Single(), dev, false);
        CloudData.Apply(peerState, new DiaryBook(), peerRep, CloudData.Capture(peerState, new DiaryBook(), false), false);
        Check(peerState.LongBreakMinutes == 20 && peerState.WalkPlaces.Count == 3 && peerState.WalkWaypoints.Count == 2 && peerState.WingTrailStyle == 5, "cloud apply transfers longBreak, walkMeta and per-slot waypoints");
        // S3/F06/F08 回归：30,000m 长林径风铃、锚点新旧格式互认、越界拒绝与原地改类失效检测
        int wpSlot; string wpNorm;
        Check(WalkCatalogue.TryParseWaypoint("0,0,0,0,p:home", out wpSlot, out wpNorm) && wpSlot == 0 && wpNorm == "0,0,0,0,p:home", "entry z=0 and place anchor accepted");
        Check(WalkCatalogue.TryParseWaypoint("2,20,-196480,0,d:2020-02-08", out wpSlot, out wpNorm) && wpSlot == 2 && wpNorm == "2,20,-196480,0,d:2020-02-08", "10k-tree >3000m waypoint with date anchor accepted");
        Check(WalkCatalogue.TryParseWaypoint("1,240,-660,2", out wpSlot, out wpNorm) && wpSlot == 1 && wpNorm == "1,240,-660,2", "legacy 4-part waypoint remains valid");
        Check(!WalkCatalogue.TryParseWaypoint("0,0,-350000,0", out wpSlot, out wpNorm), "beyond 30km waypoint rejected");
        Check(!WalkCatalogue.TryParseWaypoint("0,0,0,0,p:invalid_place", out wpSlot, out wpNorm), "unknown place anchor rejected");
        Check(!WalkCatalogue.TryParseWaypoint("0,0,0,0,d:not-a-date", out wpSlot, out wpNorm), "invalid date anchor rejected");
        var mutState = new SavedState();
        mutState.Work.Trees.Add(new PlantedTree { Day = stamp, Species = 0, Category = 0 });
        var mutStats = new WorkStatistics(mutState.Work, TimeZoneInfo.Utc);
        var mutCat = new WalkCatalogue(mutState, mutStats, 42);
        Check(mutCat.Current(mutState), "catalogue starts current");
        mutState.Work.Trees[0].Category = 2;
        Check(!mutCat.Current(mutState), "in-place tree category mutation invalidates catalogue");

        // S6/C01 回归：recentDays 覆盖近 14 个本地自然日（含 minutes > 0 && trees == 0「未满一棵」且不含任何隐私文本）
        DateTime localToday = DateTime.Today;
        var recentState = new SavedState();
        recentState.Notebook.Enabled = true;
        var recentWork = new WorkStatistics(recentState.Work, TimeZoneInfo.Utc, () => -1);
        var recentTimer = new TimerEngine(recentWork, recentState.Notebook);
        DateTime dayMinus14Utc = new DateTime(localToday.AddDays(-14).Year, localToday.AddDays(-14).Month, localToday.AddDays(-14).Day, 9, 0, 0, DateTimeKind.Utc);
        recentTimer.StartCountdown(25 * 60000, "secret-old-rem", dayMinus14Utc, "secret-old-task");
        recentTimer.Tick(dayMinus14Utc.AddMinutes(25));
        DateTime dayMinus13Utc = new DateTime(localToday.AddDays(-13).Year, localToday.AddDays(-13).Month, localToday.AddDays(-13).Day, 9, 0, 0, DateTimeKind.Utc);
        recentTimer.StartCountdown(50 * 60000, "secret-edge-rem", dayMinus13Utc, "secret-edge-task");
        recentTimer.Tick(dayMinus13Utc.AddMinutes(50));
        DateTime dayMinus2Utc = new DateTime(localToday.AddDays(-2).Year, localToday.AddDays(-2).Month, localToday.AddDays(-2).Day, 10, 0, 0, DateTimeKind.Utc);
        recentState.Notebook.DraftPlan = "secret-partial-plan";
        recentTimer.StartCountdown(12 * 60000, "secret-partial-rem", dayMinus2Utc, "secret-partial-task");
        recentTimer.Tick(dayMinus2Utc.AddMinutes(12));
        DateTime todayUtc = new DateTime(localToday.Year, localToday.Month, localToday.Day, 14, 0, 0, DateTimeKind.Utc);
        recentState.Notebook.DraftPlan = "secret-today-plan";
        recentTimer.StartCountdown(30 * 60000, "secret-today-rem", todayUtc, "secret-today-task");
        recentTimer.Tick(todayUtc.AddMinutes(30));
        var recentCat = new WalkCatalogue(recentState, recentWork, 50);
        string recentAtlasJson = Text(recentCat.Atlas(recentState, "free"));
        Check(!recentAtlasJson.Contains("secret-") && !recentAtlasJson.Contains("partial-plan") && !recentAtlasJson.Contains("today-task"), "recentDays atlas excludes all task, plan and reminder text");
        var recentAtlasObj = (Dictionary<string, object>)json.DeserializeObject(recentAtlasJson);
        var recentArr = (object[])recentAtlasObj["recentDays"];
        Check(recentArr != null && recentArr.Length == 14, "recentDays covers exactly 14 local calendar days");
        Check((int)recentAtlasObj["recentTotalSeconds"] == (30 + 12 + 50) * 60, "recentTotalSeconds sums exact seconds across 14 days");
        for (int i = 0; i < 14; i++)
        {
            var row = (Dictionary<string, object>)recentArr[i];
            Check(row.Count == 4 && row.ContainsKey("date") && row.ContainsKey("seconds") && row.ContainsKey("minutes") && row.ContainsKey("trees"), "recentDays row contains only date, seconds, minutes and trees");
            Check((string)row["date"] == LocalFiles.Day(localToday.AddDays(-i)), "recentDays ordered newest first by local date");
        }
        var day0Row = (Dictionary<string, object>)recentArr[0];
        var day1Row = (Dictionary<string, object>)recentArr[1];
        var day2Row = (Dictionary<string, object>)recentArr[2];
        var day13Row = (Dictionary<string, object>)recentArr[13];
        Check((int)day0Row["minutes"] == 30 && (int)day0Row["seconds"] == 1800 && (int)day0Row["trees"] == 1, "recentDays today reports 1800s / 30 min and 1 tree");
        Check((int)day1Row["minutes"] == 0 && (int)day1Row["seconds"] == 0 && (int)day1Row["trees"] == 0, "recentDays idle day reports 0s / 0 min and 0 trees");
        Check((int)day2Row["minutes"] == 12 && (int)day2Row["seconds"] == 720 && (int)day2Row["trees"] == 0, "recentDays detects partial focus day with seconds > 0 and trees == 0");
        Check((int)day13Row["minutes"] == 50 && (int)day13Row["seconds"] == 3000 && (int)day13Row["trees"] == 2, "recentDays includes 14th day boundary accurately");
        Check(!recentArr.Cast<Dictionary<string, object>>().Any(r => (string)r["date"] == LocalFiles.Day(localToday.AddDays(-14))), "recentDays excludes 15th day");

        // S6/C02 回归：FavoriteWalkSpot 校验、10k 远距支持、StateStore 往返、异常回退与旧 state.json 兼容
        string favNorm;
        Check(WalkCatalogue.TryParseFavoriteSpot("125,18,-340,157,-12,0", out favNorm) && favNorm == "125,18,-340,157,-12,0", "valid ground favorite spot accepted");
        Check(WalkCatalogue.TryParseFavoriteSpot("-550,600,-195000,-629,155,1", out favNorm) && favNorm == "-550,600,-195000,-629,155,1", "valid 10k-tree skyisland favorite spot accepted");
        Check(WalkCatalogue.TryParseFavoriteSpot("550,-50,100,629,-155,2", out favNorm) && favNorm == "550,-50,100,629,-155,2", "valid skybridge boundary favorite spot accepted");
        Check(WalkCatalogue.TryParseFavoriteSpot("0,0,-300000,0,0,0", out favNorm) && favNorm == "0,0,-300000,0,0,0", "valid -30000m limit favorite spot accepted");
        Check(WalkCatalogue.TryParseFavoriteSpot("+10,-0,0,+5,-5,0", out favNorm) && favNorm == "10,0,0,5,-5,0", "favorite spot normalizes leading signs");
        string[] badFavs = {
            null, "", "1,2,3,4,5", "1,2,3,4,5,0,0", "NaN,0,0,0,0,0", "1.5,0,0,0,0,0", " 1,0,0,0,0,0",
            "-551,0,0,0,0,0", "551,0,0,0,0,0", "0,-51,0,0,0,0", "0,601,0,0,0,0",
            "0,0,-300001,0,0,0", "0,0,101,0,0,0", "0,0,0,-630,0,0", "0,0,0,630,0,0",
            "0,0,0,0,-156,0", "0,0,0,0,156,0", "0,0,0,0,0,-1", "0,0,0,0,0,3",
            new string('0', 50) + ",0,0,0,0,0"
        };
        foreach (string bad in badFavs)
            Check(!WalkCatalogue.TryParseFavoriteSpot(bad, out favNorm) && favNorm == null, "reject invalid favorite spot: " + (bad ?? "<null>"));

        var favStore = new StateStore(Path.Combine(output, "walk-favorite-spot"));
        var favState = new SavedState {
            FavoriteWalkSpot = "125,18,-195000,-314,25,1",
            WalkWaypoints = new List<string> { "0,10,-200,0,p:home" }
        };
        favState.Work.Trees.Add(new PlantedTree { Day = stamp, Species = 2, Category = 1 });
        Check(favStore.Save(favState), "save state with favorite walk spot");
        var favLoaded = favStore.Load();
        Check(String.IsNullOrEmpty(favStore.LastError) && favLoaded.FavoriteWalkSpot == "125,18,-195000,-314,25,1", "favorite walk spot roundtrips through StateStore");
        Check(favLoaded.WalkWaypoints != null && favLoaded.WalkWaypoints.Count == 1 && favLoaded.WalkWaypoints[0] == "0,10,-200,0,p:home", "favorite walk spot stays independent of waypoints");
        var favCat = new WalkCatalogue(favLoaded, new WorkStatistics(favLoaded.Work, TimeZoneInfo.Utc), 51);
        Check(Text(favCat.Atlas(favLoaded, "free")).Contains("\"favoriteSpot\":\"125,18,-195000,-314,25,1\""), "atlas includes favoriteSpot");
        var favCloudRows = CloudData.Capture(favLoaded, new DiaryBook(), false);
        Check(!favCloudRows.Values.Any(v => v.Contains("125,18,-195000")), "favorite walk spot is local-only and excluded from cloud sync");

        favLoaded.FavoriteWalkSpot = "999,0,0,0,0,0";
        Check(favStore.Save(favLoaded), "save invalid favorite walk spot fixture");
        var favSanitized = favStore.Load();
        Check(String.IsNullOrEmpty(favStore.LastError) && favSanitized.FavoriteWalkSpot == null && favSanitized.Work.Trees.Count == 1 &&
            favSanitized.WalkWaypoints != null && favSanitized.WalkWaypoints.Count == 1, "invalid stored favorite walk spot falls back cleanly to null");

        var legacyDir = Path.Combine(output, "walk-legacy-no-fav");
        Directory.CreateDirectory(legacyDir);
        var legacyBase = new SavedState { DraftDurationMs = 1800000, Hair = 2, WalkWaypoints = new List<string> { "1,30,-400,0" } };
        legacyBase.Work.Trees.Add(new PlantedTree { Day = stamp, Species = 1, Category = 2 });
        legacyBase.Timer = new TimerSnapshot { Mode = (int)TimerMode.Countdown, State = (int)RunState.Paused, DurationMs = 1500000, RemainingMs = 600000, Task = "legacy-task" };
        string legacyJson = LocalFiles.Json(legacyBase);
        Check(!legacyJson.Contains("FavoriteWalkSpot"), "legacy state.json fixture omits FavoriteWalkSpot");
        File.WriteAllText(Path.Combine(legacyDir, "state.json"), legacyJson, LocalFiles.Utf8);
        var legacyStore = new StateStore(legacyDir);
        var legacyLoaded = legacyStore.Load();
        Check(String.IsNullOrEmpty(legacyStore.LastError) && legacyLoaded.FavoriteWalkSpot == null &&
            legacyLoaded.Work.Trees.Count == 1 && legacyLoaded.DraftDurationMs == 1800000 && legacyLoaded.Hair == 2 &&
            legacyLoaded.Timer != null && legacyLoaded.Timer.RemainingMs == 600000 &&
            legacyLoaded.WalkWaypoints != null && legacyLoaded.WalkWaypoints[0] == "1,30,-400,0",
            "old state.json without FavoriteWalkSpot loads cleanly with null FavoriteWalkSpot and intact data");

        // v1.23.1 Batch 1 (R01/R02) 回归：升级日期/地点/云端锚点与 v2 收藏视角解析及远距 10k 往返
        Check(WalkCatalogue.TryParseWaypoint("0,22,-3670,0,d:2026-10-28:-50:0", out wpSlot, out wpNorm) && wpSlot == 0 && wpNorm == "0,22,-3670,0,d:2026-10-28:-50:0", "upgraded date-offset waypoint accepted");
        Check(WalkCatalogue.TryParseWaypoint("0,-15,-308962,0,d:2021-06-22:-50:0", out wpSlot, out wpNorm) && wpSlot == 0 && wpNorm == "0,-15,-308962,0,d:2021-06-22:-50:0", "10k 5/day far date-anchored waypoint beyond 30km accepted");
        Check(WalkCatalogue.TryParseWaypoint("1,+12,-785200,0,d:1999-07-28:-50:+12", out wpSlot, out wpNorm) && wpSlot == 1 && wpNorm == "1,12,-785200,0,d:1999-07-28:-50:12", "10k 1/day far date-anchored waypoint normalized");
        Check(WalkCatalogue.TryParseWaypoint("1,186,-272,0,p:waterfall:-29:-50", out wpSlot, out wpNorm) && wpNorm == "1,186,-272,0,p:waterfall:-29:-50", "place-offset waypoint accepted");
        Check(WalkCatalogue.TryParseWaypoint("2,-79,-398,1,s:skyisland:-34:22", out wpSlot, out wpNorm) && wpNorm == "2,-79,-398,1,s:skyisland:-34:22", "sky-offset waypoint accepted");
        string[] badV2Waypoints = {
            "0,0,-2000001,0,d:2021-06-22:-50:0", "0,0,-3670,1,d:2026-10-28:-50:0",
            "0,0,-3670,0,d:2026-02-30:-50:0", "0,0,-3670,0,d:2026-10-28:-401:0",
            "0,0,-3670,0,d:2026-10-28:0:551", "0,0,-3670,0,p:unknown:0:0",
            "0,0,-398,2,s:skyisland:0:0", "0,0,-398,1,s:skybridge:0:0",
            "0,0,-350000,0,p:home", "0,0,-350000,0"
        };
        foreach (string badWp in badV2Waypoints)
            Check(!WalkCatalogue.TryParseWaypoint(badWp, out wpSlot, out wpNorm), "reject invalid v2 waypoint: " + badWp);

        Check(WalkCatalogue.TryParseFavoriteSpot("v2|d|2021-06-22|-50|0|18|+12|-8|0", out favNorm) && favNorm == "v2|d|2021-06-22|-50|0|18|12|-8|0", "v2 date favorite spot accepted and normalized");
        Check(WalkCatalogue.TryParseFavoriteSpot("v2|p|waterfall|-29|-50|19|262|4|0", out favNorm) && favNorm == "v2|p|waterfall|-29|-50|19|262|4|0", "v2 place favorite spot accepted");
        Check(WalkCatalogue.TryParseFavoriteSpot("v2|s|skybridge|-31|43|402|63|6|2", out favNorm) && favNorm == "v2|s|skybridge|-31|43|402|63|6|2", "v2 sky favorite spot accepted");
        Check(WalkCatalogue.TryParseFavoriteSpot("v2|g|10|17|-200|0|3|0", out favNorm) && favNorm == "v2|g|10|17|-200|0|3|0", "v2 general ground favorite spot accepted");
        string[] badV2Favs = {
            "v2|d|2021-02-29|-50|0|18|0|0|0", "v2|d|2021-06-22|-50|0|18|0|0|1",
            "v2|d|2021-06-22|-450|0|18|0|0|0", "v2|p|invalid|0|0|18|0|0|0",
            "v2|p|skyisland|0|0|280|0|0|0", "v2|s|skyisland|0|0|290|0|0|2",
            "v2|g|0|0|-300001|0|0|0", "v3|d|2021-06-22|0|0|18|0|0|0"
        };
        foreach (string badV2 in badV2Favs)
            Check(!WalkCatalogue.TryParseFavoriteSpot(badV2, out favNorm), "reject invalid v2 favorite spot: " + badV2);

        // v1.23.1 W05 (R03) 真实磁盘写入失败注入：新增、覆盖、删除风铃与收藏视角失败时均保留旧状态与权威回包
        var faultDir = Path.Combine(output, "walk-fault-rollback");
        var faultStore = new StateStore(faultDir);
        var faultState = new SavedState {
            WalkWaypoints = new List<string> { "0,22,-3670,0,d:2026-10-28:-50:0" },
            FavoriteWalkSpot = "v2|d|2021-06-22|-50|0|18|12|8|0"
        };
        Check(faultStore.Save(faultState), "initial fault-test state saves cleanly");
        string tmpLockPath = Path.Combine(faultDir, "state.json.tmp");
        using (var lockStream = new FileStream(tmpLockPath, FileMode.Create, FileAccess.ReadWrite, FileShare.None))
        {
            var delFailAck = (Dictionary<string, object>)json.DeserializeObject(Text(
                WalkCatalogue.ApplyWaypointDelete(faultState, 0, "r-del-1", 4, () => faultStore.Save(faultState), () => faultStore.LastError)));
            Check(!(bool)delFailAck["ok"] && (string)delFailAck["reqId"] == "r-del-1" &&
                (string)delFailAck["raw"] == "0,22,-3670,0,d:2026-10-28:-50:0" &&
                ((object[])delFailAck["waypoints"]).Length == 1 &&
                faultState.WalkWaypoints != null && faultState.WalkWaypoints.Single() == "0,22,-3670,0,d:2026-10-28:-50:0",
                "real IO failure on waypoint delete rolls back in-memory state and returns authoritative slot/waypoints");

            var overwriteFailAck = (Dictionary<string, object>)json.DeserializeObject(Text(
                WalkCatalogue.ApplyWaypointSet(faultState, "0,10,-200,0,p:home", 0, "r-set-2", 4, () => faultStore.Save(faultState), () => faultStore.LastError)));
            Check(!(bool)overwriteFailAck["ok"] && (string)overwriteFailAck["reqId"] == "r-set-2" &&
                (string)overwriteFailAck["raw"] == "0,22,-3670,0,d:2026-10-28:-50:0" &&
                faultState.WalkWaypoints.Single() == "0,22,-3670,0,d:2026-10-28:-50:0",
                "real IO failure on waypoint overwrite preserves existing slot");

            var favSetFailAck = (Dictionary<string, object>)json.DeserializeObject(Text(
                WalkCatalogue.ApplyFavoriteSet(faultState, "v2|p|waterfall|-29|-50|19|262|4|0", "r-fav-3", 4, () => faultStore.Save(faultState), () => faultStore.LastError)));
            Check(!(bool)favSetFailAck["ok"] && (string)favSetFailAck["reqId"] == "r-fav-3" &&
                (string)favSetFailAck["raw"] == "v2|d|2021-06-22|-50|0|18|12|8|0" &&
                faultState.FavoriteWalkSpot == "v2|d|2021-06-22|-50|0|18|12|8|0",
                "real IO failure on favorite set rolls back to previous v2 favorite spot");

            var favDelFailAck = (Dictionary<string, object>)json.DeserializeObject(Text(
                WalkCatalogue.ApplyFavoriteDelete(faultState, "r-fav-4", 4, () => faultStore.Save(faultState), () => faultStore.LastError)));
            Check(!(bool)favDelFailAck["ok"] && (string)favDelFailAck["reqId"] == "r-fav-4" &&
                (string)favDelFailAck["raw"] == "v2|d|2021-06-22|-50|0|18|12|8|0" &&
                faultState.FavoriteWalkSpot == "v2|d|2021-06-22|-50|0|18|12|8|0",
                "real IO failure on favorite delete rolls back to previous v2 favorite spot");
        }
        var restartStore = new StateStore(faultDir);
        var reloadedAfterFault = restartStore.Load();
        Check(String.IsNullOrEmpty(restartStore.LastError) &&
            reloadedAfterFault.WalkWaypoints != null && reloadedAfterFault.WalkWaypoints.Single() == "0,22,-3670,0,d:2026-10-28:-50:0" &&
            reloadedAfterFault.FavoriteWalkSpot == "v2|d|2021-06-22|-50|0|18|12|8|0",
            "reloading from disk after real IO failure still yields intact original waypoint and v2 favorite spot");
        // 解除锁后同一删除操作成功提交并落盘
        var delOkAck = (Dictionary<string, object>)json.DeserializeObject(Text(
            WalkCatalogue.ApplyWaypointDelete(faultState, 0, "r-del-5", 4, () => faultStore.Save(faultState), () => faultStore.LastError)));
        Check((bool)delOkAck["ok"] && delOkAck["raw"] == null && ((object[])delOkAck["waypoints"]).Length == 0 &&
            faultStore.Load().WalkWaypoints == null,
            "waypoint delete succeeds and persists once disk is writable again");

        // v1.23.1 W06 回归：离线双端不同槽保留、同槽冲突可裁决、删除不复活、旧版 walkMeta 迁移、FavoriteWalkSpot 仅本机
        string devA = Guid.NewGuid().ToString("N"), devB = Guid.NewGuid().ToString("N");
        var stateA = new SavedState {
            WalkPlaces = new List<string> { "waterfall" },
            WalkKeepsakes = new List<string> { "spring_petal" },
            WalkWaypoints = new List<string> { "0,22,-3670,0,d:2026-10-28:-50:0" },
            FavoriteWalkSpot = "v2|d|2021-06-22|-50|0|18|12|8|0"
        };
        var stateB = new SavedState {
            WalkPlaces = new List<string> { "camp" },
            WalkKeepsakes = new List<string> { "winter_crystal" },
            WalkWaypoints = new List<string> { "1,186,-272,0,p:waterfall:-29:-50" },
            FavoriteWalkSpot = "v2|p|camp|-9|45|18|24|3|0"
        };
        new WorkStatistics(stateA.Work, TimeZoneInfo.Utc);
        new WorkStatistics(stateB.Work, TimeZoneInfo.Utc);
        var repA = new CloudReplica();
        var repB = new CloudReplica();
        var capA = CloudData.Capture(stateA, new DiaryBook(), false);
        var capB = CloudData.Capture(stateB, new DiaryBook(), false);
        Check(!capA.Values.Any(v => v.Contains("2021-06-22")) && !capB.Values.Any(v => v.Contains("v2|p|camp")),
            "v2 FavoriteWalkSpot never leaks into CloudData.Capture");
        repA.Observe(capA, devA, false, new HashSet<string>());
        repB.Observe(capB, devB, false, new HashSet<string>());
        // 同步 A <-> B：不同风铃槽位零冲突，双方槽位与秘境/拾遗全部保留
        foreach (var revs in repB.Rows.Values) foreach (var rev in revs) { CloudData.Validate(rev, rev.Writer, false); repA.Accept(rev); }
        foreach (var revs in repA.Rows.Values) foreach (var rev in revs) { CloudData.Validate(rev, rev.Writer, false); repB.Accept(rev); }
        Check(!repA.Conflicts(false).Contains("waypoint/0") && !repA.Conflicts(false).Contains("waypoint/1"),
            "offline edits on different waypoint slots produce zero waypoint conflicts");
        CloudData.Apply(stateA, new DiaryBook(), repA, capA, false);
        CloudData.Apply(stateB, new DiaryBook(), repB, capB, false);
        CloudData.Remember(repA, CloudData.Capture(stateA, new DiaryBook(), false), false);
        CloudData.Remember(repB, CloudData.Capture(stateB, new DiaryBook(), false), false);
        Check(stateA.WalkWaypoints != null && stateA.WalkWaypoints.Count == 2 &&
            stateB.WalkWaypoints != null && stateB.WalkWaypoints.Count == 2 &&
            stateA.WalkPlaces.Contains("waterfall") && stateA.WalkPlaces.Contains("camp") &&
            stateA.WalkKeepsakes.Contains("spring_petal") && stateA.WalkKeepsakes.Contains("winter_crystal") &&
            stateA.FavoriteWalkSpot == "v2|d|2021-06-22|-50|0|18|12|8|0" &&
            stateB.FavoriteWalkSpot == "v2|p|camp|-9|45|18|24|3|0",
            "dual-device merge preserves both slots, unions places/keepsakes and keeps local FavoriteWalkSpot untouched");

        // 离线删除不复活：A 删除 slot 0，同步到 B 后 slot 0 保持已删除
        stateA.WalkWaypoints.RemoveAll(w => w.StartsWith("0,", StringComparison.Ordinal));
        var capA2 = CloudData.Capture(stateA, new DiaryBook(), false);
        repA.Observe(capA2, devA, false, new HashSet<string>());
        foreach (var rev in repA.Rows["waypoint/0"]) { CloudData.Validate(rev, rev.Writer, false); repB.Accept(rev); }
        CloudData.Apply(stateB, new DiaryBook(), repB, CloudData.Capture(stateB, new DiaryBook(), false), false);
        CloudData.Remember(repB, CloudData.Capture(stateB, new DiaryBook(), false), false);
        Check(stateB.WalkWaypoints != null && stateB.WalkWaypoints.Count == 1 && stateB.WalkWaypoints[0].StartsWith("1,", StringComparison.Ordinal),
            "causal tombstone removes deleted waypoint on peer without resurrection");

        // 同槽并发冲突：A 与 B 离线各自修改 slot 1，保留双版本供裁决并可因果解决
        stateA.WalkWaypoints = new List<string> { "1,10,-200,0,p:home" };
        stateB.WalkWaypoints = new List<string> { "1,168,-115,0,p:pavilion" };
        repA.Observe(CloudData.Capture(stateA, new DiaryBook(), false), devA, false, new HashSet<string>());
        repB.Observe(CloudData.Capture(stateB, new DiaryBook(), false), devB, false, new HashSet<string>());
        foreach (var rev in repB.Rows["waypoint/1"]) repA.Accept(rev);
        Check(repA.Conflicts(false).Contains("waypoint/1") && repA.Versions("waypoint/1").Count == 2 &&
            CloudData.Describe("waypoint/1", repA.Versions("waypoint/1")[0].Value).Contains("归途风铃"),
            "concurrent edits to same waypoint slot preserve both recoverable versions");
        var chosenSlot1 = repA.Versions("waypoint/1").First(r => r.Value.Contains("p:pavilion"));
        repA.Resolve("waypoint/1", chosenSlot1, devA);
        Check(!repA.Conflicts(false).Contains("waypoint/1"), "resolving same-slot waypoint conflict clears conflict causally");

        // 旧版 v1.23 pref/walkMeta（含 Waypoints）导入到无 waypoint/* 的新端
        var legacyMetaPeer = new SavedState();
        new WorkStatistics(legacyMetaPeer.Work, TimeZoneInfo.Utc);
        var legacyMetaRep = new CloudReplica();
        legacyMetaRep.Set("pref/walkMeta", LocalFiles.Json(new WalkMetaSync {
            Keepsakes = new List<string> { "spring_dew" },
            Places = new List<string> { "bamboo" },
            Waypoints = new List<string> { "0,134,-505,0,p:bamboo", "2,-79,-398,1" },
            TrailStyle = 2, BestSkips = 3, Hair = 1, Skin = 1, Outfit = 1
        }), devA);
        CloudData.Apply(legacyMetaPeer, new DiaryBook(), legacyMetaRep, CloudData.Capture(legacyMetaPeer, new DiaryBook(), false), false);
        Check(legacyMetaPeer.WalkWaypoints != null && legacyMetaPeer.WalkWaypoints.Count == 2,
            "legacy v1.23 walkMeta waypoints still import cleanly when no per-slot waypoint keys exist");

        // v1.23.1 W07 (R04) 回归：12 分钟工时立即可见不触发整林重建 + 45s+45s=90s + 1499s->1500s + 休息不计工时
        var freshState = new SavedState();
        var freshWork = new WorkStatistics(freshState.Work, TimeZoneInfo.Local, () => -1);
        var freshClock = new TimerEngine(freshWork, freshState.Notebook);
        DateTime freshStart = DateTime.Today.AddHours(8).ToUniversalTime();
        var freshCat = new WalkCatalogue(freshState, freshWork, 60);
        Check(freshCat.Current(freshState) && freshCat.StructureCurrent(freshState) && freshCat.StatsCurrent(freshState), "fresh empty catalogue starts current");
        freshClock.StartCountdown(1500000, "fixture", freshStart, "fixture");
        freshClock.Tick(freshStart.AddMinutes(12));
        Check(freshWork.TreeCount == 0 && freshCat.StructureCurrent(freshState) && !freshCat.StatsCurrent(freshState) && !freshCat.Current(freshState),
            "12 min work invalidates stats & Current without invalidating tree StructureCurrent");
        var delta12 = (Dictionary<string, object>)json.DeserializeObject(Text(freshCat.StatsDelta(2)));
        var delta12Days = (object[])delta12["recentDays"];
        var delta12Today = (Dictionary<string, object>)delta12Days[0];
        Check((string)delta12["kind"] == "stats" && (int)delta12["statsVersion"] == 2 &&
            (int)delta12["recentTotalSeconds"] == 720 && (int)delta12Today["seconds"] == 720 && (int)delta12Today["minutes"] == 12,
            "lightweight stats delta reports exact 720s / 12 min without rebuilding catalogue");
        // 休息段不计工时也不使 StatsCurrent 变化
        var after12Cat = new WalkCatalogue(freshState, freshWork, 61);
        freshClock.BeginImmediateBreak(300000, "break", freshStart.AddMinutes(12));
        freshClock.Tick(freshStart.AddMinutes(17));
        Check(after12Cat.StatsCurrent(freshState) && after12Cat.Current(freshState), "break duration does not alter work seconds or stats fingerprint");
        freshClock.ResumeInterruptedWork(freshStart.AddMinutes(17));
        freshClock.Tick(freshStart.AddMinutes(17).AddSeconds(779)); // +12m59s -> 24m59s (1499s)
        Check(freshWork.TreeCount == 0 && after12Cat.StructureCurrent(freshState) && !after12Cat.StatsCurrent(freshState),
            "24m59s (1499s) updates stats only and has not planted a tree yet");
        freshClock.Tick(freshStart.AddMinutes(17).AddSeconds(780)); // 25m00s (1500s) -> 1 tree
        Check(freshWork.TreeCount == 1 && !after12Cat.StructureCurrent(freshState),
            "reaching 25m00s (1500s) plants 1 tree and invalidates StructureCurrent");

        // 两天各 45 秒 -> 合计 90 秒
        var secState = new SavedState();
        var secWork = new WorkStatistics(secState.Work, TimeZoneInfo.Local, () => -1);
        var secTimer = new TimerEngine(secWork, secState.Notebook);
        foreach (int offset in new[] { -1, 0 })
        {
            DateTime d = freshStart.AddDays(offset);
            secTimer.StartCountdown(45000, "fixture", d, "fixture");
            secTimer.Tick(d.AddSeconds(45));
        }
        var secCat = new WalkCatalogue(secState, secWork, 62);
        var secAtlas = (Dictionary<string, object>)json.DeserializeObject(Text(secCat.Atlas(secState, "free")));
        var secDays = (object[])secAtlas["recentDays"];
        Check((int)secAtlas["recentTotalSeconds"] == 90 &&
            (int)((Dictionary<string, object>)secDays[0])["seconds"] == 45 &&
            (int)((Dictionary<string, object>)secDays[1])["seconds"] == 45 &&
            (int)((Dictionary<string, object>)secDays[0])["minutes"] == 0 &&
            (int)((Dictionary<string, object>)secDays[1])["minutes"] == 0,
            "two days x 45s preserve exact 45s/day and 90s total even though integer minutes are 0");

        // v1.24 W30：明信片字段位与本周范围（默认仅日期与光景，绝不带棵数、格言或任务文字）
        var pcNow = new DateTime(2026, 12, 17, 10, 0, 0); // 周四
        var pcDefault = PostcardText.Build(1, pcNow, 1, 2, 1234, 9, "secret-motto");
        Check(pcDefault.Meta.Contains("2026 年 12 月 17 日") && pcDefault.Meta.Contains("春日 · 白天") &&
            !pcDefault.ShowTrees && !pcDefault.ShowMotto && pcDefault.Motto == "" &&
            pcDefault.StampCaption == "林间留念" && !pcDefault.StampValue.Contains("1,234"),
            "default postcard flags=1 only prints date and scenery");
        var pcNone = PostcardText.Build(0, pcNow, 3, 4, 50, 2, "secret-motto");
        Check(pcNone.Meta == "金秋 · 夜晚" && !pcNone.Meta.Contains("2026") && pcNone.Motto == "", "flags=0 prints mood only");
        var pcAll = PostcardText.Build(7, pcNow, 4, 1, 1234, 9, "按自己的节奏");
        Check(pcAll.ShowTrees && pcAll.StampCaption == "累计种树" && pcAll.StampValue == "1,234 棵" && pcAll.ShowMotto && pcAll.Motto == "按自己的节奏",
            "explicit trees and motto bits print cumulative trees and motto");
        var pcWeek = PostcardText.Build(1 | 2 | 8, pcNow, 2, 3, 1234, 9, "ignored");
        Check(pcWeek.WeekScope && pcWeek.Meta.Contains("2026 年 12 月 14 日 – 12 月 20 日") && pcWeek.Meta.Contains("一周林径") &&
            pcWeek.StampCaption == "本周种树" && pcWeek.StampValue == "9 棵" && !pcWeek.ShowMotto && pcWeek.Motto == "",
            "week scope prints Monday-Sunday range and this week's trees, never motto without bit 4");
        var pcBad = PostcardText.Build(99, pcNow, 1, 2, 1234, 9, "secret-motto");
        Check(!pcBad.ShowTrees && !pcBad.ShowMotto && !pcBad.WeekScope, "out-of-range flags fall back to safe default");
        var pcBlankMotto = PostcardText.Build(4, pcNow, 1, 2, 0, 0, "   ");
        Check(!pcBlankMotto.ShowMotto && pcBlankMotto.Motto == "", "blank motto never prints empty quote marks");

        // v1.24 W29：WebView2 配置目录过深时回退到短目录，正常路径保持原位
        // 只计算路径，不创建目录。解压源码的位置本身也可能长于 WebView2 的限制。
        string fixtureRoot = Path.Combine(Path.GetPathRoot(Path.GetFullPath(output)), "ft-path-fixture");
        string shortRoot = Path.Combine(fixtureRoot, "walk-short");
        Check(WalkPaths.ResolveRuntimeRoot(shortRoot) == Path.GetFullPath(shortRoot), "short data directory is used unchanged");
        string deepRoot = Path.Combine(output, new string('d', 90), new string('e', 90));
        string fallback = Path.Combine(fixtureRoot, "fb");
        string resolvedDeep = WalkPaths.ResolveRuntimeRoot(deepRoot, fallback);
        Check(resolvedDeep.Length <= WalkPaths.MaxRootLength && resolvedDeep.StartsWith(fallback + Path.DirectorySeparatorChar + "wv-community-", StringComparison.OrdinalIgnoreCase),
            "deep data directory falls back to a short per-profile runtime root");
        Check(WalkPaths.ResolveRuntimeRoot(deepRoot, deepRoot, fallback) == resolvedDeep,
            "skip a fallback that is itself too long for WebView2");
        Check(WalkPaths.ResolveRuntimeRoot(deepRoot, fallback) == resolvedDeep &&
            WalkPaths.ResolveRuntimeRoot(deepRoot + "x", fallback) != resolvedDeep,
            "fallback root is stable per data directory and distinct across directories");
        bool rejectedEmpty = false;
        try { WalkPaths.ResolveRuntimeRoot(""); } catch (ArgumentException) { rejectedEmpty = true; }
        Check(rejectedEmpty, "empty data directory rejected");

        // v1.24 W29：1/5/15 分钟休息到期与独立定时提醒同秒触发、默认普通休息与下一项工作草稿完整保留
        var brState = new SavedState {
            BreakWalkMode = 0,
            NextWork = new NextWorkDraft { Category = 2, Duration = "25", Name = "下一项任务草稿", Plan = "步骤一\n步骤二" }
        };
        var brWork = new WorkStatistics(brState.Work, TimeZoneInfo.Utc, () => -1);
        var brTimer = new TimerEngine(brWork, brState.Notebook);
        DateTime brStart = new DateTime(2026, 12, 20, 10, 0, 0, DateTimeKind.Utc);
        brTimer.StartCountdown(5 * 60000, "休息 5 分钟", brStart, true, false);
        var brBook = new ReminderBook();
        string brDev = Guid.NewGuid().ToString("N");
        var sameSecondRule = ExtraReminder.Create("喝水提醒", ReminderRepeat.AfterMinutes, brStart, 0, 0, 5, brStart, TimeZoneInfo.Utc, null);
        brBook.Put(sameSecondRule, brDev);
        DateTime exactDue = brStart.AddMinutes(5);
        long workBefore = brWork.TotalTicks;
        Check(brTimer.Tick(exactDue), "5-minute break completes cleanly at exact deadline");
        Check(!brTimer.Tick(exactDue.AddSeconds(1)), "completed break never fires twice");
        brBook.Advance(brDev, exactDue, TimeZoneInfo.Utc);
        var dueAtBreakEnd = brBook.Due(brDev, exactDue);
        Check(dueAtBreakEnd.Count == 1 && dueAtBreakEnd[0].Rule == sameSecondRule.Id, "independent reminder fires once on the exact same second as break expiry");
        Check(brWork.TotalTicks == workBefore && brWork.TotalRestTicks == TimeSpan.FromMinutes(5).Ticks, "break expiry adds rest ticks only and zero work ticks");
        Check(brState.BreakWalkMode == 0 && brState.NextWork != null && brState.NextWork.Name == "下一项任务草稿" && brState.NextWork.Plan == "步骤一\n步骤二",
            "ordinary break default and NextWork draft remain completely intact across break expiry");
        // 1 分钟短休与 15 分钟长休时长准确且无自动续时
        brTimer.StartCountdown(60000, "休息 1 分钟", exactDue, true, false);
        Check(!brTimer.Tick(exactDue.AddSeconds(59)) && brTimer.Tick(exactDue.AddSeconds(60)), "1-minute short break expires at 60s without auto-extend");
        brTimer.StartCountdown(15 * 60000, "长休息 15 分钟", exactDue.AddMinutes(1), true, true);
        Check(brTimer.IsLongBreak && !brTimer.Tick(exactDue.AddMinutes(15)) && brTimer.Tick(exactDue.AddMinutes(16)), "15-minute long break expires cleanly at deadline");

        // v1.25 回归：4 档画质 (0..3) 持久化/归一化 + 本机专用 TravelerStyle 校验、旧 state.json 兼容与云同步隔离
        var v125Store = new StateStore(Path.Combine(output, "walk-v125-quality-style"));
        foreach (int q in new[] { 0, 1, 2, 3 })
        {
            var qs = new SavedState { WalkQuality = q };
            Check(v125Store.Save(qs) && v125Store.Load().WalkQuality == q, "4-tier WalkQuality roundtrips cleanly: " + q);
        }
        foreach (int badQ in new[] { -1, 4, 55 })
        {
            var qs = new SavedState { WalkQuality = badQ };
            Check(v125Store.Save(qs) && v125Store.Load().WalkQuality == 0, "out-of-range WalkQuality normalizes to 0: " + badQ);
        }
        string normStyle;
        Check(WalkCatalogue.TryParseTravelerStyle("style|v1|h=105|b=2|f=0|hr=3|os=1|sc=1|scc=4|cl=0|ht=2|bp=1|wg=3|wgc=5", out normStyle) &&
            normStyle == "style|v1|h=105|b=2|f=0|hr=3|os=1|sc=1|scc=4|cl=0|ht=2|bp=1|wg=3|wgc=5",
            "full canonical v1 TravelerStyle accepted");
        Check(WalkCatalogue.TryParseTravelerStyle("style|v1|os=2|h=92|wg=1", out normStyle) &&
            normStyle == "style|v1|h=92|b=1|f=1|hr=0|os=2|sc=1|scc=0|cl=1|ht=0|bp=1|wg=1|wgc=0",
            "partial TravelerStyle fills safe defaults in canonical order");
        string[] badStyles = {
            null, "", "style|v2|h=100", "style|v1|", "style|v1|h=89", "style|v1|h=113", "style|v1|h=+100",
            "style|v1|b=3", "style|v1|f=3", "style|v1|hr=6", "style|v1|os=4", "style|v1|sc=2", "style|v1|scc=6",
            "style|v1|cl=2", "style|v1|ht=4", "style|v1|bp=2", "style|v1|wg=4", "style|v1|wgc=6",
            "style|v1|h=100|h=102", "style|v1|unknown=1", "style|v1|h=100|" + new string('a', 175)
        };
        foreach (string bs in badStyles)
            Check(!WalkCatalogue.TryParseTravelerStyle(bs, out normStyle) && normStyle == null, "reject invalid TravelerStyle: " + (bs ?? "<null>"));

        var stState = new SavedState {
            WalkQuality = 3, Hair = 2, Skin = 3, Outfit = 1,
            TravelerStyle = "style|v1|h=108|os=1|ht=3|wg=2"
        };
        stState.Work.Trees.Add(new PlantedTree { Day = stamp, Species = 1, Category = 0 });
        Check(v125Store.Save(stState), "save v1.25 state with quality=3 and TravelerStyle");
        var stLoaded = v125Store.Load();
        Check(String.IsNullOrEmpty(v125Store.LastError) && stLoaded.WalkQuality == 3 &&
            stLoaded.Hair == 2 && stLoaded.Skin == 3 && stLoaded.Outfit == 1 &&
            stLoaded.TravelerStyle == "style|v1|h=108|b=1|f=1|hr=0|os=1|sc=1|scc=0|cl=1|ht=3|bp=1|wg=2|wgc=0",
            "quality=3 and canonical TravelerStyle roundtrip without affecting legacy 64 look fields");
        var stCat = new WalkCatalogue(stLoaded, new WorkStatistics(stLoaded.Work, TimeZoneInfo.Utc), 70);
        string stAtlasJson = Text(stCat.Atlas(stLoaded, "free"));
        Check(stAtlasJson.Contains("\"quality\":3") && stAtlasJson.Contains("\"travelerStyle\":\"style|v1|h=108|"),
            "atlas emits quality=3 and normalized travelerStyle");
        var stCloudRows = CloudData.Capture(stLoaded, new DiaryBook(), false);
        Check(!stCloudRows.Values.Any(v => v.Contains("style|v1|") || v.Contains("TravelerStyle")),
            "TravelerStyle is strictly local-only and excluded from CloudSync");
        stLoaded.TravelerStyle = "style|v1|h=999";
        Check(v125Store.Save(stLoaded), "save corrupted TravelerStyle fixture");
        var stCleaned = v125Store.Load();
        Check(String.IsNullOrEmpty(v125Store.LastError) && stCleaned.TravelerStyle == null && stCleaned.WalkQuality == 3 && stCleaned.Work.Trees.Count == 1,
            "corrupted stored TravelerStyle falls back cleanly to null without losing other settings");
        // Legacy state.json without TravelerStyle still loads with TravelerStyle == null
        Check(legacyLoaded.TravelerStyle == null, "legacy state.json without TravelerStyle loads cleanly with null TravelerStyle");

        // v1.27.1 回归：WalkFlightMode 本机持久化/白名单/排除cruise/云同步隔离 + DataTransfer 隐私剥离 + style-ack 写入失败回滚
        string normFm;
        foreach (string goodFm in new[] { "free", "glide", "wind", "sword" })
            Check(WalkCatalogue.TryParseFlightMode(goodFm, out normFm) && normFm == goodFm, "valid manual WalkFlightMode accepted: " + goodFm);
        foreach (string badFm in new[] { null, "", "cruise", "SWORD", " free", "jetpack", "free|sword" })
            Check(!WalkCatalogue.TryParseFlightMode(badFm, out normFm) && normFm == null, "invalid or transient WalkFlightMode rejected: " + (badFm ?? "<null>"));

        var fmStore = new StateStore(Path.Combine(output, "walk-v1271-flightmode"));
        var fmState = new SavedState {
            WalkFlightMode = "sword",
            TravelerStyle = "style|v1|h=106|os=1|ht=3|wg=2",
            FavoriteWalkSpot = "v2|p|waterfall|-29|-50|19|262|4|0"
        };
        fmState.Work.Trees.Add(new PlantedTree { Day = stamp, Species = 2, Category = 1 });
        Check(fmStore.Save(fmState), "save state with WalkFlightMode=sword");
        var fmLoaded = fmStore.Load();
        Check(String.IsNullOrEmpty(fmStore.LastError) && fmLoaded.WalkFlightMode == "sword", "WalkFlightMode=sword roundtrips through StateStore");
        var fmCat = new WalkCatalogue(fmLoaded, new WorkStatistics(fmLoaded.Work, TimeZoneInfo.Utc), 71);
        string fmAtlasJson = Text(fmCat.Atlas(fmLoaded, "free"));
        Check(fmAtlasJson.Contains("\"flightMode\":\"sword\""), "atlas emits persisted flightMode");

        // transient cruise or bogus stored WalkFlightMode normalizes to null and Atlas emits "free"
        fmLoaded.WalkFlightMode = "cruise";
        Check(fmStore.Save(fmLoaded), "save transient cruise WalkFlightMode fixture");
        var fmCleaned = fmStore.Load();
        Check(String.IsNullOrEmpty(fmStore.LastError) && fmCleaned.WalkFlightMode == null, "stored cruise WalkFlightMode normalizes to null");
        string fmCleanedAtlas = Text(new WalkCatalogue(fmCleaned, new WorkStatistics(fmCleaned.Work, TimeZoneInfo.Utc), 72).Atlas(fmCleaned, "free"));
        Check(fmCleanedAtlas.Contains("\"flightMode\":\"free\""), "atlas defaults unset flightMode to free");
        Check(legacyLoaded.WalkFlightMode == null, "legacy state.json without WalkFlightMode loads cleanly with null");

        // CloudSync isolation: WalkFlightMode never leaks into CloudData.Capture
        new WorkStatistics(fmState.Work, TimeZoneInfo.Utc);
        var fmCloudRows = CloudData.Capture(fmState, new DiaryBook(), false);
        Check(!fmCloudRows.Values.Any(v => v.Contains("sword") || v.Contains("WalkFlightMode")),
            "WalkFlightMode is strictly local-only and excluded from CloudData.Capture");

        // DataTransfer.ExportPackage strips local-only TravelerStyle, FavoriteWalkSpot and WalkFlightMode
        string privacyZip = Path.Combine(output, "v1271-privacy-export.zip");
        DataTransfer.ExportPackage(privacyZip, fmState, srcDiary, false, null);
        var privacyInspected = DataTransfer.InspectPackage(privacyZip);
        Check(!privacyInspected.ValidatedStateJson.Contains("TravelerStyle") &&
            !privacyInspected.ValidatedStateJson.Contains("style|v1|") &&
            !privacyInspected.ValidatedStateJson.Contains("FavoriteWalkSpot") &&
            !privacyInspected.ValidatedStateJson.Contains("v2|p|waterfall") &&
            !privacyInspected.ValidatedStateJson.Contains("WalkFlightMode") &&
            !privacyInspected.ValidatedStateJson.Contains("sword"),
            "DataTransfer.ExportPackage strips TravelerStyle, FavoriteWalkSpot and WalkFlightMode from exported zip");
        // Verify original in-memory fmState was NOT mutated by ExportPackage
        Check(fmState.TravelerStyle != null && fmState.FavoriteWalkSpot != null && fmState.WalkFlightMode == "sword",
            "DataTransfer.ExportPackage leaves source in-memory SavedState untouched");

        // style-ack real disk-write lock failure rollback + recovery
        var styleFaultDir = Path.Combine(output, "walk-v1271-style-rollback");
        var styleFaultStore = new StateStore(styleFaultDir);
        const string initialCanonicalStyle = "style|v1|h=104|b=1|f=1|hr=2|os=1|sc=1|scc=2|cl=1|ht=1|bp=1|wg=1|wgc=2";
        const string nextCanonicalStyle = "style|v1|h=110|b=2|f=2|hr=4|os=3|sc=0|scc=0|cl=0|ht=3|bp=0|wg=3|wgc=5";
        var styleFaultState = new SavedState { TravelerStyle = initialCanonicalStyle };
        Check(styleFaultStore.Save(styleFaultState), "initial style rollback state saves cleanly");
        string styleLockTmp = Path.Combine(styleFaultDir, "state.json.tmp");
        using (var styleLock = new FileStream(styleLockTmp, FileMode.Create, FileAccess.ReadWrite, FileShare.None))
        {
            var setFailAck = (Dictionary<string, object>)json.DeserializeObject(Text(
                WalkCatalogue.ApplyTravelerStyleSet(styleFaultState, nextCanonicalStyle, "s1-1", 8,
                    () => styleFaultStore.Save(styleFaultState), () => styleFaultStore.LastError)));
            Check(!(bool)setFailAck["ok"] && (string)setFailAck["kind"] == "style-ack" &&
                (string)setFailAck["reqId"] == "s1-1" && (string)setFailAck["raw"] == initialCanonicalStyle &&
                styleFaultState.TravelerStyle == initialCanonicalStyle,
                "real IO failure on ApplyTravelerStyleSet rolls back in-memory TravelerStyle and returns authoritative style-ack");

            var resetFailAck = (Dictionary<string, object>)json.DeserializeObject(Text(
                WalkCatalogue.ApplyTravelerStyleReset(styleFaultState, "s1-2", 8,
                    () => styleFaultStore.Save(styleFaultState), () => styleFaultStore.LastError)));
            Check(!(bool)resetFailAck["ok"] && (string)resetFailAck["kind"] == "style-ack" &&
                (string)resetFailAck["reqId"] == "s1-2" && (string)resetFailAck["raw"] == initialCanonicalStyle &&
                styleFaultState.TravelerStyle == initialCanonicalStyle,
                "real IO failure on ApplyTravelerStyleReset rolls back in-memory TravelerStyle and returns authoritative style-ack");
        }
        // Invalid payload rejected without touching saved state
        var invalidStyleAck = (Dictionary<string, object>)json.DeserializeObject(Text(
            WalkCatalogue.ApplyTravelerStyleSet(styleFaultState, "style|v1|h=999", "s1-3", 8,
                () => styleFaultStore.Save(styleFaultState), () => styleFaultStore.LastError)));
        Check(!(bool)invalidStyleAck["ok"] && (string)invalidStyleAck["raw"] == initialCanonicalStyle &&
            styleFaultState.TravelerStyle == initialCanonicalStyle,
            "invalid style payload rejected with authoritative style-ack");
        // After lock release, set & reset persist cleanly
        var setOkAck = (Dictionary<string, object>)json.DeserializeObject(Text(
            WalkCatalogue.ApplyTravelerStyleSet(styleFaultState, nextCanonicalStyle, "s1-4", 8,
                () => styleFaultStore.Save(styleFaultState), () => styleFaultStore.LastError)));
        Check((bool)setOkAck["ok"] && (string)setOkAck["raw"] == nextCanonicalStyle &&
            new StateStore(styleFaultDir).Load().TravelerStyle == nextCanonicalStyle,
            "ApplyTravelerStyleSet succeeds and persists once disk is writable");
        var resetOkAck = (Dictionary<string, object>)json.DeserializeObject(Text(
            WalkCatalogue.ApplyTravelerStyleReset(styleFaultState, "s1-5", 8,
                () => styleFaultStore.Save(styleFaultState), () => styleFaultStore.LastError)));
        Check((bool)resetOkAck["ok"] && resetOkAck["raw"] == null &&
            new StateStore(styleFaultDir).Load().TravelerStyle == null,
            "ApplyTravelerStyleReset succeeds and clears disk state once disk is writable");

        // v1.28.0.0 回归：开放世界 9 处新地标白名单、2D 开放世界风铃/收藏视角（p:/s:cloudchain/w:/v2|w/v2|g）、旧越界拒绝守恒与云同步/迁移包兼容
        string[] v128NewPlaces = {
            "hotspring", "coast", "wetland", "ruins",
            "sakurabridge", "bamboospring", "autumnridge", "deepcavern", "cloudchain"
        };
        foreach (string np in v128NewPlaces)
        {
            Check(WalkCatalogue.IsPlace(np), "v1.28 open-world place whitelisted: " + np);
            if (np == "cloudchain") Check(!WalkCatalogue.IsGroundPlace(np), "cloudchain is sky place, not ground place");
            else Check(WalkCatalogue.IsGroundPlace(np), "v1.28 ground place whitelisted: " + np);
        }
        foreach (string reg in new[] { "valley", "sakura", "bamboo", "autumn", "hotspring", "coast", "wetland", "clouds", "underground", "ruins" })
            Check(WalkCatalogue.IsRegion(reg), "v1.28 region whitelisted: " + reg);
        Check(!WalkCatalogue.IsRegion("bogus_region") && !WalkCatalogue.IsPlace("bogus_place"), "invalid region and place rejected");

        Check(WalkCatalogue.TryParseWaypoint("0,1320,340,0,p:coast:0:0", out wpSlot, out wpNorm) && wpSlot == 0 && wpNorm == "0,1320,340,0,p:coast:0:0", "v1.28 coast landmark waypoint accepted");
        Check(WalkCatalogue.TryParseWaypoint("1,-380,620,0,w:wetland", out wpSlot, out wpNorm) && wpSlot == 1 && wpNorm == "1,-380,620,0,w:wetland", "v1.28 wetland region-anchored waypoint accepted");
        Check(WalkCatalogue.TryParseWaypoint("2,-660,-720,1,s:cloudchain:-10:15", out wpSlot, out wpNorm) && wpSlot == 2 && wpNorm == "2,-660,-720,1,s:cloudchain:-10:15", "v1.28 cloudchain sky waypoint accepted");
        Check(WalkCatalogue.TryParseWaypoint("0,560,-1580,0,p:hotspring:-20:10", out wpSlot, out wpNorm) && wpNorm == "0,560,-1580,0,p:hotspring:-20:10", "v1.28 hotspring waypoint accepted");
        Check(WalkCatalogue.TryParseWaypoint("1,-960,-1580,0,p:ruins", out wpSlot, out wpNorm) && wpNorm == "1,-960,-1580,0,p:ruins", "v1.28 ruins waypoint accepted");

        // Legacy unanchored out-of-range coordinates remain strictly rejected (zero regression)
        foreach (string badOpenWp in new[] {
            "0,551,0,0", "0,-551,0,0", "0,0,101,0",
            "0,2201,0,0,w:coast", "0,-2201,0,0,w:ruins", "0,0,1601,0,w:wetland",
            "0,0,0,1,w:coast", "0,0,0,0,w:invalid", "0,-660,-720,2,s:cloudchain:0:0"
        })
            Check(!WalkCatalogue.TryParseWaypoint(badOpenWp, out wpSlot, out wpNorm), "reject invalid open-world/legacy waypoint: " + badOpenWp);

        Check(WalkCatalogue.TryParseFavoriteSpot("v2|p|coast|0|0|18|157|4|0", out favNorm) && favNorm == "v2|p|coast|0|0|18|157|4|0", "v1.28 place favorite spot accepted");
        Check(WalkCatalogue.TryParseFavoriteSpot("v2|s|cloudchain|-10|15|352|-78|4|1", out favNorm) && favNorm == "v2|s|cloudchain|-10|15|352|-78|4|1", "v1.28 cloudchain sky favorite spot accepted");
        Check(WalkCatalogue.TryParseFavoriteSpot("v2|w|hotspring|560|142|-1580|58|6|0", out favNorm) && favNorm == "v2|w|hotspring|560|142|-1580|58|6|0", "v1.28 region favorite spot accepted");
        Check(WalkCatalogue.TryParseFavoriteSpot("v2|g|1320|22|340|157|4|0", out favNorm) && favNorm == "v2|g|1320|22|340|157|4|0", "v1.28 extended v2|g favorite spot accepted");
        foreach (string badOpenFav in new[] {
            "551,0,0,0,0,0", "0,0,101,0,0,0", "v2|w|invalid|0|0|0|0|0|0",
            "v2|w|coast|2201|10|340|0|0|0", "v2|w|wetland|-380|10|1601|0|0|0",
            "v2|s|cloudchain|0|0|350|0|0|2", "v2|p|cloudchain|0|0|350|0|0|0",
            "v2|g|0|0|-300001|0|0|0"
        })
            Check(!WalkCatalogue.TryParseFavoriteSpot(badOpenFav, out favNorm), "reject invalid open-world/legacy favorite spot: " + badOpenFav);

        var owStore = new StateStore(Path.Combine(output, "walk-v128-openworld"));
        var owState = new SavedState {
            WalkPlaces = new List<string> { "pavilion", "hotspring", "coast", "wetland", "ruins", "sakurabridge", "bamboospring", "autumnridge", "deepcavern", "cloudchain" },
            WalkWaypoints = new List<string> { "0,1320,340,0,p:coast:0:0", "1,-380,620,0,w:wetland", "2,-660,-720,1,s:cloudchain:0:0" },
            FavoriteWalkSpot = "v2|w|hotspring|560|142|-1580|58|6|0"
        };
        owState.Work.Trees.Add(new PlantedTree { Day = stamp, Species = 3, Category = 0 });
        Check(owStore.Save(owState), "save v1.28 open-world state");
        var owLoaded = owStore.Load();
        Check(String.IsNullOrEmpty(owStore.LastError) &&
            owLoaded.WalkPlaces != null && owLoaded.WalkPlaces.Count == 10 &&
            owLoaded.WalkWaypoints != null && owLoaded.WalkWaypoints.Count == 3 &&
            owLoaded.FavoriteWalkSpot == "v2|w|hotspring|560|142|-1580|58|6|0",
            "v1.28 open-world places, 2D waypoints and favoriteSpot roundtrip cleanly");
        new WorkStatistics(owState.Work, TimeZoneInfo.Utc);
        var owCloud = CloudData.Capture(owState, new DiaryBook(), false);
        var owPeer = new SavedState();
        new WorkStatistics(owPeer.Work, TimeZoneInfo.Utc);
        var owRep = new CloudReplica();
        foreach (string k in new[] { "pref/walkMeta", "waypoint/0", "waypoint/1", "waypoint/2" })
        {
            owRep.Set(k, owCloud[k], dev);
            CloudData.Validate(owRep.Rows[k].Single(), dev, false);
        }
        CloudData.Apply(owPeer, new DiaryBook(), owRep, CloudData.Capture(owPeer, new DiaryBook(), false), false);
        Check(owPeer.WalkPlaces != null && owPeer.WalkPlaces.Count == 10 &&
            owPeer.WalkWaypoints != null && owPeer.WalkWaypoints.Count == 3 &&
            owPeer.FavoriteWalkSpot == null,
            "v1.28 open-world places & 2D waypoints sync across CloudData while keeping FavoriteWalkSpot local-only");
        string owZip = Path.Combine(output, "v128-openworld-export.zip");
        var owExp = DataTransfer.ExportPackage(owZip, owState, srcDiary, false, null);
        var owInsp = DataTransfer.InspectPackage(owZip);
        Check(owExp.Places == 10 && owExp.Waypoints == 3 && owInsp.Places == 10 && owInsp.Waypoints == 3 &&
            !owInsp.ValidatedStateJson.Contains("v2|w|hotspring"),
            "v1.28 DataTransfer preserves open-world places/waypoints and strips local FavoriteWalkSpot");

        // v1.29 回归：featureFlags 默认开启且 coachPreviewUnreviewed 默认关闭 + ProjectTests 全量套组
        var v129State = new SavedState();
        v129State.Work.Trees.Add(new PlantedTree { Day = stamp, Species = 1, Category = 1 });
        var v129Atlas = Text(new WalkCatalogue(v129State, new WorkStatistics(v129State.Work, TimeZoneInfo.Utc), 99).Atlas(v129State, "free"));
        Check(v129Atlas.Contains("\"featureFlags\"") && v129Atlas.Contains("\"coachPreviewUnreviewed\":false"),
            "v1.29 atlas exposes featureFlags with coachPreviewUnreviewed=false by default");
        passed += ProjectTests.Run(output);
        return passed;
    }
}
