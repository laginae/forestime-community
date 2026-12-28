// SPDX-License-Identifier: MPL-2.0
'use strict';
(function(){
 const paths={
  timer:'M9 2h6m-3 0v3m6.5 2.2 2-2M21 14a9 9 0 1 0-18 0 9 9 0 1 0 18 0Zm-9-6v6l3 2',
  book:'M5 3h14v18H5c-2 0-2-4 0-4h14M3.5 19V5A2 2 0 0 1 5 3Zm5 5h7m-7 4h5',
  pine:'M12 2 6 10h3l-5 7h16l-5-7h3L12 2Zm0 15v5',
  person:'M16 7a4 4 0 1 0-8 0 4 4 0 0 0 8 0Zm-12 14a8 7 0 0 1 16 0',
  bell:'M12 4c-4 0-6 3-6 7 0 3-1 5-2 6h16c-1-1-2-3-2-6 0-4-2-7-6-7Zm0 0V2m-2 18q2 2 4 0',
  leaf:'M4 18C0 5 15 6 21 3c-1 11-4 18-15 17M3 22l12-12',
  edit:'m14 5 5 5M5 16l-1 5 5-1L21 8a2 2 0 0 0 0-3l-2-2a2 2 0 0 0-3 0L5 16Z',
  play:'M7 4v16l13-8L7 4Z',pause:'M8 5v14m8-14v14',
  next:'m9 5 7 7-7 7',prev:'m15 5-7 7 7 7',close:'M5 5l14 14M19 5 5 19',
  mug:'M3 9h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6V9Zm14 1h2a3 3 0 1 1 0 6h-2M7 3v2m5-3v3',
  reset:'M5 8a8 8 0 1 1-1 7M5 3v5h5',plus:'M12 4v16M4 12h16',check:'m4 12 5 5L20 6',
  diary:'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1Zm9 1v14',
  save:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1 1m14 14 1 1M4 20l1-1M19 5l1-1',
  cube:'m12 2 9 5v10l-9 5-9-5V7Zm-9 5 9 5 9-5m-9 5v10',note:'M5 3h9m-10 1v17h16V11M8 16l1-4 10-10 3 3-10 10-4 1',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 2'
 };
 window.icon=(key,n=20)=>'<svg class="ico" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[key]||paths.leaf)+'"/></svg>';
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const path=(d,c)=>'<path d="'+d+'" fill="'+c+'"/>';
 function tree(x,y,s,b,k=0){
  let a='<g transform="translate('+x+' '+y+') scale('+s+')">';
  if(k===0){
    a+=path('M-1 0 0-37 1 0Z','#715540');
    for(let j=0;j<4;j++){
       const u=14-j*2.6,z=-4-7*j,v=19-j*1.7;
       a+=path('M'+(-u)+' '+z+'Q-4 '+(z-6)+' 0 '+(z-v)+'Q6 '+(z-5)+' '+u+' '+z+'Q0 '+(z+3)+' '+(-u)+' '+z,b);
       a+='<path d="M0 '+(z-v)+'Q6 '+(z-5)+' '+u+' '+z+'L0 '+(z+1)+'Z" fill="#052f28" opacity=".14"/>';
    }
   }else{
     a+=path('M-1.2 0 0-30 1.2 0Z','#6c523b');
     for(const [i,j,r] of [[-7,-16,9],[5,-16,11],[7,-24,9],[-6,-25,10],[0,-31,10]])a+=circle(i,j,r,b);
     a+='<path d="M-5-35q-11 3-8 12M-8-19l8 8 10-11M0-10v-17" stroke="#f3e5b0" stroke-width="1.5" fill="none" opacity=".53"/>';
   }
   return a+'</g>';
 }
 function scenery(rows,hero=false){
   const h=hero?344:220,id=hero?'clockscape':'garden';
   let state=22881;const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
   let a='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 '+h+'" preserveAspectRatio="xMidYMid slice" class="landscape" aria-hidden="true"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="#dceee8"/><stop offset=".59" stop-color="#fff4d6"/><stop offset="1" stop-color="#d9e3bf"/></linearGradient></defs><rect width="400" height="'+h+'" fill="url(#'+id+')"/>';
   if(!hero)a+=circle(289,43,21,'#fff9cc');
   a+='<g transform="translate(0 '+(h-220)+')">';
   a+='<g fill="none" stroke="#597e70" stroke-linecap="round" opacity=".75"><path d="M46 39q6-1 9 4 3-5 8-5m-34 12q4-1 6 2 3-3 6-3m280-24q5-1 8 3 3-5 8-4"/></g>';
   a+=path('M0 59 50 47 74 63 136 79 188 90 257 62 287 68 322 42 350 48 400 18V220H0Z','#c6dcd2');
   a+=path('M0 49Q68 57 136 100Q209 97 253 79Q315 65 400 77V220H0Z','#a7c8b9');
   a+=path('M0 100Q89 63 186 107T400 64V220H0Z','#8bb6a6');
   for(let i=0;i<100;i++){
    const x=rand()*400,y=122-(x>225?(x-225)*.16:(225-x)*.096)+8*rand();
    a+=tree(x,y,.25+rand()*.28,i%2?'#79a895':'#8fb8a7');
   }
   a+=path('M0 122Q107 92 202 112Q288 88 400 79V220H0Z','#81aa81');
   a+=path('M0 99Q88 82 205 125Q291 155 400 109V220H0Z','#acc393');
   a+=path('M0 158Q139 120 210 144T400 125V220H0Z','#7fa578');
   a+=path('M188 114Q149 123 204 133T155 165Q110 174 192 220H290Q118 175 209 161T206 129Q166 122 198 114Z','#b2d5cb');
   a+='<path d="M216 143l26-2m-88 38 35 1m35 22 22 1m-68-82h10" stroke="#fffde4" stroke-width="2" opacity=".8"/>';
   const colors=['#376d56','#698b45','#d5a03b','#da9094'];
   if(!hero&&rows.length){
    const visible=rows.slice(-32);
    const items=visible.map((t,i)=>{const side=i%2;const row=Math.floor(i/8),col=Math.floor(i/2)%4;return{x:side?262+col*32+rand()*6:20+col*32+rand()*10,y:115+row*26+rand()*9,b:t.species??t.category??0}}).sort((a,b)=>a.y-b.y);
    for(const o of items)a+=tree(o.x,o.y,.89+(o.y-110)*.004,colors[o.b]||colors[0],o.b);
   }else{
    a+='<g transform="translate(280 96)"><path d="M0 0h41v33H0Z" fill="#c48650"/><path d="m28 0 18 8v24H28" fill="#8c5636"/><path d="M-6 11 9-5h29l14 16" fill="#384f44"/><path d="m-5 12 15-16 14 16" fill="#e7b873"/><path d="M7 32V19h8v13" fill="#673e29"/><path d="M29 16h9v8h-9" fill="#ffdc7b"/><path d="M30 -1v-9h5V0" fill="#5b4734"/><path d="M33-14q-7-5 0-11t-3-10" fill="none" stroke="#fff6dc" opacity=".85" stroke-width="3" stroke-linecap="round"/></g>';
    for(const [x,y,s,c] of [[54,138,1.4,'#508367'],[100,131,.83,'#62926f'],[352,136,1.5,'#47785c'],[375,142,2.1,'#33664f'],[15,154,2.3,'#33674e'],[70,156,1.1,'#4d8264'],[323,157,.81,'#447456']])a+=tree(x,y,s,c);
    a+=path('M0 174q83-17 120 17t118 29H0Z','#507b52')+path('M400 162q-73 0-159 58h159Z','#608a60');
    for(let i=0;i<76;i++){const x=rand()*400,y=147+rand()*74;if(Math.abs(x-195)<86)continue;a+=circle(x,y,rand()*1.55+.4,i%3?'#ffdb7d':'#ffffd9')}
    for(const [x,s] of [[3,2.68],[42,1.94],[398,2.94],[364,1.87]])a+=tree(x,216,s,'#295f4d');
   }
   return a+'</g></svg>';
 }
 window.land=scenery;
})();
