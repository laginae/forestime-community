// SPDX-License-Identifier: MPL-2.0
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const esbuild=require('esbuild');
const home=path.resolve(__dirname,'..'),project=path.join(home,'..'),dir=path.join(home,'www');
const expected=fs.readFileSync(path.join(__dirname,'web-assets.txt'),'utf8').trim().split(/\r?\n/);
const publicFiles=expected.filter(n=>n!=='sw.js');
if(new Set(expected).size!==expected.length||expected.some(n=>!/^[A-Za-z0-9][\w.-]*$/.test(n)))throw Error('Invalid community mobile list');

(async()=>{
 if(esbuild.version!=='0.25.12')throw Error('Use esbuild 0.25.12 for this asset set.');
 const generated=await esbuild.build({
   banner:{js:'// Forestime code: SPDX-License-Identifier: MPL-2.0. Three.js: MIT, see three-LICENSE.txt.'},
   entryPoints:[path.join(__dirname,'retreat.js')],bundle:true,globalName:'ForestRetreat',
   format:'iife',platform:'browser',legalComments:'inline',target:'es2020',minify:true,write:false,
   plugins:[{name:'local-three',setup(b){b.onResolve({filter:/three\.module\.min\.js$/},()=>({path:path.join(project,'vendor/three/three.module.min.js')}))}}]
 });
 fs.writeFileSync(path.join(dir,'retreat.js'),generated.outputFiles[0].contents);
 for(const [file,out] of [['LICENSE','COMMUNITY-LICENSE.txt'],['THIRD_PARTY_NOTICES.md','THIRD-PARTY-NOTICES.txt']]){
   fs.copyFileSync(path.join(project,file),path.join(dir,out));
 }
 // Local file URLs in WKWebView may not permit fetch. Keep the notices available offline.
 const notices=['COMMUNITY-LICENSE.txt','THIRD-PARTY-NOTICES.txt','three-LICENSE.txt','fflate-LICENSE.txt']
   .map(name=>fs.readFileSync(path.join(dir,name),'utf8').replace(/\r\n/g,'\n'));
 fs.writeFileSync(path.join(dir,'notices.js'),"// SPDX-License-Identifier: MPL-2.0\nwindow.ForestimeCommunityNotices="+JSON.stringify(notices)+";\n");
 const digest=crypto.createHash('sha256');
 const worker=fs.readFileSync(path.join(__dirname,'cache.js'),'utf8');
 digest.update(worker);
 for(const file of publicFiles){
   const target=path.join(dir,file);
   if(!fs.lstatSync(target).isFile())throw Error('Missing mobile resource: '+file);
   digest.update(file);digest.update(fs.readFileSync(target));
 }
 const version=digest.digest('hex').slice(0,16);
 fs.writeFileSync(path.join(dir,'sw.js'),"const version='"+version+"',files="+JSON.stringify(publicFiles)+";\n"+worker);
 console.log('Forestime Community mobile:',version);
})().catch(e=>{console.error(e);process.exitCode=1});
