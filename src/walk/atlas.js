// SPDX-License-Identifier: MPL-2.0
// 林间小路以米为单位。s 表示沿路向前的距离，世界坐标 z = -s。
export const prizes = [
  [1,'第一棵树','第一枚树牌',8],
  [10,'林间长椅','可在树荫下静坐',4],
  [25,'野花与蝴蝶','花间有时能看到蝴蝶',10],
  [50,'溪流与木桥','沿路过桥，听水声',20],
  [100,'木屋花园','院子里长出花藤，傍晚亮起串灯',34],
  [200,'鹿群','在林缘草甸散步',43],
  [365,'湖泊与观景台','走到湖边看远山',55],
  [1000,'个人图书馆','在书架前翻阅日志和报告',64]
];

export const seasons = ['跟随季节','春日','盛夏','金秋','冬雪'];
export const lights = ['跟随时间','清晨','白天','黄昏','夜晚'];
export const modes = ['normal','free','auto','sit','fire','window'];
export const names = ['云杉','橡树','银杏','樱花'];
export const categories = ['自由专注','事务工作','学习提升','写作实验'];
export const clamp = (x,min,max) => Math.max(min,Math.min(max,x));
export const mix = (a,b,k) => a + (b-a)*k;
export function smooth(a,b,x) {
  const t = clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
}
export function random(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6D2B79F5) | 0;
    let n = Math.imul(value ^ value >>> 15,1 | value);
    n = n + Math.imul(n ^ n >>> 7,61 | n) ^ n;
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}
export const track = s => 2.35*Math.sin(.112*s) - 1.05*Math.sin(.055*s) + 1.9*Math.sin(.035*s);
export const facing = s => Math.atan2(track(s+4) - track(s),4);
export const routeY = s => .44*Math.sin(.075*s) + .22*Math.cos(.21*s) + .22*Math.sin(.043*s);
export const riverS = x => 21 + 2.6*Math.sin((x-track(21))*.14) - 1.52*Math.exp(-((x+11)**2)/36);
export const lakeRadius = (x,z) => Math.hypot((x+29)/16,(z+55)/16.5);
export const lakeY = -.98;
export const streamY = -.46;
// 同一套尺寸用于建模、地面高度、门洞和碰撞。室内与森林使用同一坐标系。
export const dwellings = {
  hut:{id:'hut',x:-12,z:-34,y:1.51,w:4.8,d:4,unlock:0},
  library:{id:'library',x:15,z:-64,y:1.62,w:4.8,d:4,unlock:1000}
};
export const houses=Object.values(dwellings);

// 北侧三块林径用于十二处秘境。仅平移沿径的地标及其从属坐标，工作树和地标身份不变。
// 西坡观星台和入口路碑另留空地；风车北移六成地块，避开雪山温泉的高台。
export const sanctuaryShift=120;
export const sanctuaryZ=(z,id='')=>z-sanctuaryShift-(id==='observatory'?8:id==='ws_entry'?10:id==='meadow'||id==='up_meadow'?24:0);
export const sanctuaryTrailEnd=248;
export function northLandmark(def){
  const move=p=>({...p,z:sanctuaryZ(p.z,def.id)});
  const result=move(def);
  if(def.visit)result.visit=move(def.visit);
  if(def.seat)result.seat=move(def.seat);
  if(def.altVisits)result.altVisits=def.altVisits.map(move);
  if(def.tile>=0)result.tile=Math.floor(-result.z/tileLength);
  return result;
}
export function roomAt(x,z,total){
  for(const h of houses)if(total>=h.unlock&&Math.abs(x-h.x)<h.w&&Math.abs(z-h.z)<h.d)return h;
  return null;
}
export function clearOfWalls(x,z,total){
  for(const h of houses){
    if(total<h.unlock)continue;
    const a=Math.abs(x-h.x), b=z-h.z;
    if(a>h.w+.3||b< -h.d-.3||b>6.62)continue;
    if(b<h.d+.3){
      if(a>h.w-.32||b< -h.d+.32)return false;
      if(b>h.d-.32&&a>.685)return false;
    }else{
      // 从正面台阶走入，栏杆两侧保留一圈安全距离。
      if(a>h.w-.06&&a<h.w+.29&&b<6.44)return false;
      if(b>5.85&&a>1.28)return false;
    }
  }
  return true;
}
function deckUnderfoot(h,x,z){
  const a=Math.abs(x-h.x), b=z-h.z;
  if(a<=h.w+.19 && b>=-h.d-.12 && b<=6.32)return h.y;
  if(a<1.56 && b>6.32 && b<7.37)return h.y-.11*Math.ceil((b-6.32)/.35);
  return null;
}
export const terrain = (x,z,total) => {
  const s = -z, dx = Math.abs(x-track(s));
  const hills = smooth(1.6,17,dx);
  let y = routeY(s) + hills*(.56 + .74*Math.sin(.26*x + .097*s) + .57*Math.sin(.31*s-.16*x)) +
    smooth(14,38,dx)*(3+.9*Math.sin(.21*s)+.94*Math.cos(.4*x));
  if(total>=50) y = mix(streamY-.64,y,smooth(1.95,4.6,Math.abs(s-riverS(x))));
  if(total>=365){
    const r=lakeRadius(x,z);
    y=mix(lakeY-.67,mix(-.36,y,smooth(1.03,1.58,r)),smooth(.89,1.08,r));
    if(x> -12 && x< -4 && Math.abs(s-55)<4.6)y=mix(-.012,y,Math.max(smooth(2.22,4.5,Math.abs(s-55)),smooth(-9,-4,x)));
  }
  // 木屋、图书馆的门前是平地。
  y = mix(1.07,y,smooth(6.3,9.2,Math.max(Math.abs(x+12),Math.abs(s-33))));
  if (total>=1000) y = mix(1.18,y,smooth(6.3,9.2,Math.max(Math.abs(x-15),Math.abs(s-63))));
  return y;
};
export function deckY(s) {
  const t = clamp((s-15)/12,0,1);
  return mix(routeY(15),routeY(27),t) + .44*Math.sin(t*Math.PI);
}
export function floorY(x,z,total) {
  const s=-z;
  if(total>=50 && Math.abs(x-track(s))<1.75 && s>=15 && s<=27) return deckY(s);
  if(total>=365 && x>=-20.6 && x<=-7.5 && Math.abs(s-55)<2.45) return .13;
  for(const h of houses)if(total>=h.unlock){
    const y=deckUnderfoot(h,x,z);if(y!==null)return y;
  }
  return terrain(x,z,total);
}
export const monthText = day => +day.slice(0,4)+' 年 '+Number(day.slice(5,7))+' 月';
export const dateText = day => +day.slice(5,7)+' 月 '+Number(day.slice(8))+' 日';
export const weekKey = day => {
  const d=new Date(day+'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay()+6)%7);
  return d.toISOString().slice(0,10);
};
export function seasonAt(date) {
  const month=date.getMonth()+1;
  return month<3 || month===12 ? 4 : Math.floor(month/3);
}
export function lightAt(date) {
  const h=date.getHours();
  return h<5 || h>=19 ? 4 : h<8 ? 1 : h<17 ? 2 : 3;
}
export const tileLength=40;
export function layout(atlas) {
  const chunks=new Map(), days=[], trees=new Map(), yearMonths=new Map();
  const chunk = s => {
    const k=Math.floor(s/tileLength);
    if(!chunks.has(k)) chunks.set(k,{trees:[],signs:[]});
    return chunks.get(k);
  };
  let row=0, lastMonth='', lastWeek='';
  // 让新树靠近入口，保留桥面和路标的空间。每周、每月均有额外的林间空隙。
  const rowS = n => n<1 ? 8 : n<2 ? 14 : 30 + (n-2)*7.6;
  for(const source of atlas.days) {
    const day=source.date, month=day.slice(0,7), year=day.slice(0,4), week=weekKey(day);
    if(lastMonth && lastMonth!==month) row++;
    const item={day,month,year,week,s:rowS(row),count:source.trees.length,trees:[]};
    if(!yearMonths.has(year))yearMonths.set(year,new Map());
    const months=yearMonths.get(year);
    if(!months.has(month))months.set(month,[]);
    months.get(month).push(item);
    days.push(item);
    chunk(item.s-2.3).signs.push({s:item.s-2.3,day,week,first:month!==lastMonth,newWeek:week!==lastWeek,count:item.count});
    lastMonth=month;lastWeek=week;
    for(let j=0;j<source.trees.length;j++){
      const [id,species,category]=source.trees[j], column=j%4;
      const rand=random(id*2689+731);
      const side=column%2 ? 1 : -1;
      const s=rowS(row+Math.floor(j/4))+(column>1?1.55:0)+(column%2?.72:0)+rand()*.64;
      let lateral=(column<2?3.8:8.5)+rand()*1.3;
      if(side<0 && s>26 && s<42 && column>1) lateral=15.4;
      if(atlas.total>=200 && side>0 && s>37 && s<48 && column>1) lateral=17;
      const tree={id,species,category,day,s,x:track(s)+side*lateral,z:-s,ordinal:j+1,
        scale:(column>1 ? 1.08 : .95)+rand()*.23,angle:rand()*Math.PI*2};
      // 保留河道、建筑门前和观景台的步行空间。调整坐标不会改变编号。
      if(atlas.total>=50 && s<21 && s>12)tree.z=-Math.min(s,riverS(tree.x)-4.82);
      if(atlas.total>=1000 && column===3 && s>51 && s<73)tree.x=22.5;
      if(s>26 && s<42 && side<0){
        if(column===0){tree.x=Math.max(-4.1,tree.x);if(s<32)tree.z=-30.53;}
        else tree.x=-20.5+rand()*.7;
      }
      if(atlas.total>=1000 && tree.x>1 && Math.abs(s-59)<1.56) tree.z=-57.25;
      if(atlas.total>=1000 && Math.abs(tree.x-15)<7 && Math.abs(s-64)<7.3) tree.x=7.2;
      if(atlas.total>=365 && tree.x< -6 && Math.abs(s-55)<3.5) tree.z=-50.6;
      if(atlas.total>=365 && lakeRadius(tree.x,tree.z)<1.06) tree.x=-10.5;
      tree.s=-tree.z;
      item.trees.push(tree);trees.set(id,tree);chunk(-tree.z).trees.push(tree);
    }
    row+=Math.ceil(source.trees.length/4);
  }
  return {chunks,days,trees,yearMonths,length:Math.max(94,rowS(row)+10)};
}
