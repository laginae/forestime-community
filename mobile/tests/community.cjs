// SPDX-License-Identifier: MPL-2.0
'use strict';
// Offline checks for the public mobile source tree. No browser profile or device is required.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const home=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(home,file),'utf8');
const match=(file,pattern)=>assert.match(read(file),pattern,file);
const eq=(a,b)=>assert.equal(a.replace(/\r\n/g,'\n'),b.replace(/\r\n/g,'\n'));
const app='cn.forestime.community.mobile';
const android='androidApp/src/main/',java=android+'java/'+app.replaceAll('.','/')+'/';
const manifest=read(android+'AndroidManifest.xml');
assert.ok(manifest.includes('package="'+app+'"')&&manifest.includes('android:allowBackup="false"'));
assert.ok(!manifest.includes('android.permission.INTERNET')&&!manifest.includes('android.permission.RECORD_AUDIO'));
for(const file of ['AlarmPlan','AlarmReceiver','LocalPage','MainActivity','TimerWidget'])
 assert.ok(read(java+file+'.java').startsWith('package '+app+';'));
match(java+'LocalPage.java',/ORIGIN="https:\/\/mobile\.community\.forestime\.invalid"/);
match(java+'TimerWidget.java',/getSharedPreferences\("communityAlarms"/);
match(java+'MainActivity.java',/getSharedPreferences\("communityPrompts"/);
match(android+'res/values/strings.xml',/森时社区版/);
match(android+'res/values-en/strings.xml',/Forestime Community/);
const ids=read('iosApp/Forestime.xcodeproj/project.pbxproj').match(/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g);
assert.deepEqual(ids,Array(2).fill('PRODUCT_BUNDLE_IDENTIFIER = '+app+';'));
match('iosApp/Forestime/Info.plist',/森时社区版/);
match('iosApp/Forestime/ForestHost.swift',/message\.name == "forestimeCommunity"/);
const main=read('www/main.js');
assert.deepEqual(main.match(/indexedDB\.open\('.+?'/g),["indexedDB.open('forestime-community-pocket'"]);
for(const match of main.matchAll(/localStorage\.(?:set|get|remove)Item\('([^']*)'/g))assert.ok(match[1].startsWith('ftc.v1.'));
assert.doesNotMatch(main,/localStorage\.clear\(|indexedDB\.deleteDatabase\(|\.unregister\(/);
assert.equal(JSON.parse(read('www/app.webmanifest')).id,'./forestime-community-app');
match('www/sw.js',/ftc-pocket:/);
match('www/sw.js',/self\.registration\.scope!==folder\.href/);
eq(read('www/COMMUNITY-LICENSE.txt'),read('../LICENSE'));
eq(read('www/THIRD-PARTY-NOTICES.txt'),read('../THIRD_PARTY_NOTICES.md'));
const worker=read('www/sw.js'),[,key,sources]=worker.match(/^const version='([a-f0-9]+)',files=(\[.*?\]);/);
const digest=crypto.createHash('sha256');
digest.update(read('tools/cache.js'));
const files=JSON.parse(sources);
assert.deepEqual(fs.readdirSync(path.join(home,'www')).sort(),[...files,'sw.js'].sort());
for(const name of files){digest.update(name);digest.update(fs.readFileSync(path.join(home,'www',name)))}
assert.equal(digest.digest('hex').slice(0,16),key,'Rebuild offline assets with mobile/tools/build.cjs');
eq(worker.slice(worker.indexOf('\n')+1),read('tools/cache.js'));
global.window=global;
global.ForestEngine=require('../www/engine.js');
global.fflate=require('../www/fflate.min.js');
require('../www/backup.js');
require('../www/notices.js');
for(const [i,name] of ['COMMUNITY-LICENSE','THIRD-PARTY-NOTICES','three-LICENSE','fflate-LICENSE'].entries())
 eq(ForestimeCommunityNotices[i],read('www/'+name+'.txt'));
(async()=>{
 const engine=new ForestEngine();
 engine.s.settings.unreviewed='fixture';
 const data=JSON.parse(await ForestBackup.output(engine,false,false,false).text());
 assert.equal(data.app,'ForestimeCommunityMobile');
 assert.equal(data.state.settings.unreviewed,undefined);
 assert.deepEqual(data.state.diary,{});
 assert.deepEqual(data.state.ideas,[]);
 const preview=()=>ForestBackup.input(new TextEncoder().encode(JSON.stringify(data)),true);
 assert.equal(preview().message,'Community mobile backup');
 data.app='ForestimeMobile';
 assert.match(preview().message,/Personal mobile backup/);
 data.state.settings.password='fixture';
 assert.throws(preview);
 console.log('PASS Community mobile IDs, storage, offline cache, notices and opt-in backup import');
})().catch(e=>{console.error(e);process.exitCode=1});
