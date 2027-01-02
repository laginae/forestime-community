// SPDX-License-Identifier: MPL-2.0
import {Portrait,looks} from './portrait.js';
import {DayGarden} from './treegarden.js';
import {canEditTree,editTree} from './treeedit.js';
import {JOY_SOURCE,JOY_LINES,JOY_EN} from './sagereadings.js';
import {english,L} from './walklang.js';
import {soundscapes} from './audio.js';
import {prizes,seasons,lights,dateText,monthText,dwellings,terrain} from './atlas.js';
import {keepsakeList,wingStyles,teaFortunes,catResponses} from './delight.js';
import {sanctuaryDefs,sundialLines} from './sanctuaries.js';
import {REGION_LANDMARK_DEFS} from './regions.js';
import {parseFavoriteSpot} from './location.js';
import * as locationTools from './location.js';
import {QUALITY_TIERS,QUALITY_UI_ORDER,normalizeQualityTier} from './quality.js';
import {STYLE_OPTIONS,EMOTE_IDS,EMOTE_META,DEFAULT_TRAVELER_STYLE,normalizeTravelerStyle,serializeTravelerStyle} from './charphysics.js';
import {FLIGHT_MODES} from './flightmodes.js';
import {CINEMATIC_ROUTES,ALL_CINEMATIC_ROUTES} from './cinematic.js';
export const $ = id=>document.getElementById(id);
const symbols={
  photo:'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  card:'M3 5h18v14H3zM7 10h5M7 14h8M16 9h2v2h-2z',
  person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2c0-8 16-8 16 0v2z',
  fly:'M2 5c6 1 10 0 10 12C12 5 18 6 22 5c0 4-3 6-6 6l3 1c-1 3-3 4-7 7-4-3-6-4-7-7l3-1c-3 0-6-2-6-6Z',
  ring:'M12 2a10 10 0 1 0 10 10M12 16l-3-4 3-4 3 4-3 4M19 2v6m-3-3h6',
  land:'M5 10l7 7 7-7m-7 7V3M3 21h18',
  cabin:'M2 11 12 3l10 8M5 10v11h14V10M10 21v-7h4v7M17 7V3h2v6M12 9v1',
  window:'M3 20V9a9 7 0 0 1 18 0v11M2 21h20M12 3v18m-9-11h18',
  fire:'M13 2C12 8 5 9 5 15a7 7 0 0 0 14 0c0-3-1-5-3-7 0 2-1 3-2 4 2-4 0-8-1-10ZM10 20c-1-3 1-4 2-6 0 2 3 3 2 6',
  down:'M6 9l6 6 6-6', arrow:'M9 5l7 7-7 7', back:'M15 5l-7 7 7 7',
  close:'M6 6l12 12M6 18L18 6', exit:'M11 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h6m-1-8h11m-5-5 5 5-5 5',
  calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h2m4 0h2M8 17h2',
  map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
  bench:'M3 14h18v3H3zM5 5h14v6H5zm2 6v3m10-3v3M6 17v3m12-3v3',
  tree:'M12 2 6 10h3l-5 7h16l-5-7h3zM12 17v5M9 22h6',
  seed:'M12 21v-8c0-6 4-9 10-9 0 7-3 10-10 10M12 17C4 17 3 13 2 9c7 0 10 3 10 8',
  light:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.2',
  mute:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',sound:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  walk:'M16 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M5 13l2-4 5-1 3 4h4m-7-4-1 6 4 3 2 5m-7-8-2 5-4 2',
  trail:'M4 19c0-5 12-1 12-6S6 13 6 8c0-3 5-3 8-3M17 2l4 3-4 3m-4-3h7',
  pause:'M8 5v14m8-14v14',play:'M6 4l14 8-14 8z',
  frame:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',lock:'M5 11h14v10H5zM8 11V7a4 4 0 1 1 8 0v4m-4 4v2',
  open:'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1zM12 6v14',
  yes:'M4 12l5 5L20 6',home:'M3 10l9-7 9 7m-16 0v10h14V10M10 20v-6h4v6',
  cinema:'M3 7h12v10H3zM15 10l6-3v10l-6-3z',
  replay:'M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5M12 7v5l3 2'
};
export function icon(target,name){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path');path.setAttribute('d',symbols[name]);svg.append(path);
  target.replaceChildren(svg);
}
document.querySelectorAll('i[data-icon]').forEach(el=>icon(el,el.dataset.icon));
const content=$('contents'),panel=$('panel');
const node=(tag,str='',cls='',parent=content)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(str!==null)el.textContent=str;
  parent.append(el);return el;
};
const p=(s,cls,parent=content)=>node('p',s,cls,parent);
const heading=s=>node('h2',s);
const button=(s,fn,cls='minor',parent=content)=>{
  const b=node('button',s,cls,parent);b.onclick=fn;return b;
};
const link=(title,info,fn,glyph='arrow',num='',parent=content)=>{
  const b=button('',fn,'entry',parent);
  if(num!=='')node('b',num,'number',b);
  const span=node('span','','',b);
  node('b',title,'',span);if(info)node('small',info,'',span);
  if(glyph)icon(node('i','','',b),glyph);
  if(!fn)b.disabled=true;
  return b;
};
const tabs=(labels,current,onpick)=>{
  const row=node('div','','row');
  labels.forEach((name,n)=>{
    const b=button(name,()=>{
      if(n===current)return;
      current=n;
      for(const item of row.children)item.setAttribute('aria-pressed',item===b?'true':'false');
      onpick(n);
    },'',row);
    b.setAttribute('aria-pressed',n===current?'true':'false');
  });
  return row;
};
const select=(parent,label,values,value,change)=>{
  const el=node('select','','',parent);el.setAttribute('aria-label',label);
  for(const [key,name] of values)node('option',name,'',el).value=key;
  el.value=value;el.onchange=()=>change(el.value);
};
const dateLabel=day=>day.replaceAll('-',' / ');
const mins=seconds=>seconds>=60?Math.floor(seconds/60)+' 分'+(seconds%60?' '+seconds%60+' 秒':''):seconds+' 秒';
export function formatWorkSeconds(seconds){
  const s=Math.max(0,Math.floor(Number(seconds)||0));
  if(s===0)return '0 分钟';
  if(s<60)return s+' 秒';
  const m=Math.floor(s/60),rem=s%60;
  return rem?m+' 分 '+rem+' 秒':m+' 分钟';
}
// 与宿主 PostcardText.Build 保持一致的前端预览（1 日期光景 / 2 棵数 / 4 格言 / 8 本周）。
export function postcardPreviewText(flags,data,park,now=new Date()){
  if(!Number.isInteger(flags)||flags<0||flags>15)flags=1;
  const seasonNames=['林间','春日','盛夏','金秋','冬雪'],lightNames=['光景','清晨','白天','黄昏','夜晚'];
  const s=park?.season,l=park?.light;
  const mood=(s>=1&&s<=4?seasonNames[s]:'林间')+' · '+(l>=1&&l<=4?lightNames[l]:'光景');
  const week=!!(flags&8),showDate=!!(flags&1),showTrees=!!(flags&2),showMotto=!!(flags&4);
  const ymd=d=>d.getFullYear()+' 年 '+(d.getMonth()+1)+' 月 '+d.getDate()+' 日';
  let dateStr=ymd(now),weekTrees=0;
  if(week){
    const mon=new Date(now.getFullYear(),now.getMonth(),now.getDate()-((now.getDay()+6)%7),12);
    const sun=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+6,12);
    dateStr=ymd(mon)+' – '+(sun.getMonth()+1)+' 月 '+sun.getDate()+' 日 · 一周林径';
    const monKey=formatYMD(mon),sunKey=formatYMD(sun);
    for(const r of Array.isArray(data?.recentDays)?data.recentDays:[])
      if(r&&typeof r.date==='string'&&r.date>=monKey&&r.date<=sunKey)weekTrees+=Math.max(0,Number(r.trees)||0);
  }
  return {
    header:'森时 · 林间明信片',
    meta:showDate?dateStr+'   ·   '+mood:mood,
    stampCaption:showTrees?(week?'本周种树':'累计种树'):'林间留念',
    stampValue:showTrees?(week?weekTrees:(park?.total||0)).toLocaleString('zh-CN')+' 棵':mood,
    showMotto,week
  };
}
function pages(list,page,render,update){
  const n=40;
  list.slice(page*n,(page+1)*n).forEach(render);
  if(list.length<=n)return;
  const row=node('div','','split');
  button('上一页',()=>update(page-1),'minor',row).disabled=!page;
  node('small',(page+1)+' / '+Math.ceil(list.length/n),'',row);
  button('下一页',()=>update(page+1),'minor',row).disabled=page*n+n>=list.length;
}
const targets=['first','bench','flowers','bridge','hut','deer','lake','library'];
const bookTypes=['三行日志','日报','周报','月报'];
const sampleShelf={diary:['示例 · 4 月 12 日'],reports:['示例 · 林间日报','W/示例 · 林间周报','M/示例 · 林间月报']};

function parseYMD(ymd){
  if(typeof ymd!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(ymd))return null;
  const y=+ymd.slice(0,4),m=+ymd.slice(5,7),d=+ymd.slice(8,10);
  const dt=new Date(y,m-1,d,12,0,0);
  return dt.getFullYear()===y&&dt.getMonth()===m-1&&dt.getDate()===d?dt:null;
}
function formatYMD(dt){
  return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
}
function addLocalDays(ymd,delta){
  const dt=parseYMD(ymd);
  if(!dt)return null;
  dt.setDate(dt.getDate()+delta);
  return formatYMD(dt);
}
function localMondayOf(ymd){
  const dt=parseYMD(ymd);
  if(!dt)return null;
  dt.setDate(dt.getDate()-((dt.getDay()+6)%7));
  return formatYMD(dt);
}
function collectRecentDays(data,park,today){
  const mapByDate=new Map(park.map.days.map(d=>[d.day,d]));
  const raw=Array.isArray(data?.recentDays)?data.recentDays:null;
  if(raw){
    const seen=new Set(),out=[];
    for(const item of raw){
      const date=typeof item?.date==='string'?item.date:'';
      if(!parseYMD(date)||seen.has(date))continue;
      seen.add(date);
      const row=mapByDate.get(date);
      const rawTrees=Math.max(0,Math.round(Number(item.trees)||0));
      const trees=row?row.count:rawTrees;
      const hasSeconds=item.seconds!==undefined&&item.seconds!==null&&Number.isFinite(Number(item.seconds));
      const minutesRaw=Math.max(0,Math.round(Number(item.minutes)||0));
      const seconds=hasSeconds?Math.max(0,Math.floor(Number(item.seconds))):minutesRaw*60;
      const minutes=Math.floor(seconds/60);
      out.push({date,seconds,minutes,trees,hasRow:!!row,hasTime:true});
    }
    out.sort((a,b)=>b.date.localeCompare(a.date));
    return out;
  }
  const out=[];
  for(let i=0;i<14;i++){
    const date=addLocalDays(today,-i);
    if(!date)continue;
    const row=mapByDate.get(date);
    out.push({date,seconds:0,minutes:0,trees:row?row.count:0,hasRow:!!row,hasTime:false});
  }
  return out;
}

export class Panels {
  constructor(app){
    this.app=app;
    this.pending=null;
    this.currentView=null;
    this.trailRange=1;
    this._travelerTab=0;
    this._heightCommitTimer=0;
    this._heightCommitFn=null;
    $('shade').onclick=$('closePanel').onclick=()=>this.close();
    $('route').onclick=()=>this.atlas();
    document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>this[b.dataset.open]());
  }
  get park(){return this.app.park;}
  get data(){return this.park.atlas;}
  get open(){return !panel.hidden;}
  _flushHeightCommit(){
    if(this._heightCommitTimer){
      clearTimeout(this._heightCommitTimer);
      this._heightCommitTimer=0;
      const fn=this._heightCommitFn;
      this._heightCommitFn=null;
      fn?.();
    }
  }
  show(title,view=null){
    this.gardenView?.dispose();this.gardenView=null;
    this._flushHeightCommit();
    if(this.park?.flight?.cinematic?.active)this.park.stopCinematic('panel');
    if(!this.open)this._returnFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(this.portrait){this.portrait.dispose();this.portrait=null;}
    $('guide').hidden=true;
    $('heading').textContent=title;content.replaceChildren();content.scrollTop=0;
    this.park.keys.clear();panel.hidden=$('shade').hidden=false;
    $('closePanel').focus({preventScroll:true});
    $('hud').inert=true;$('hud').setAttribute('aria-hidden','true');$('scene').inert=true;
    this.pending=null;
    this.currentView=view;
    this._refreshTrail=null;
  }
  close(){
    this.gardenView?.dispose();this.gardenView=null;
    this._flushHeightCommit();
    if(this.portrait){this.portrait.dispose();this.portrait=null;}
    this.pending=null;
    this.currentView=null;
    this._refreshTrail=null;
    if(!this.open)return;
    panel.hidden=$('shade').hidden=true;content.replaceChildren();
    $('hud').removeAttribute('aria-hidden');$('hud').inert=$('scene').inert=false;
    const back=this._returnFocus;this._returnFocus=null;
    if(back&&back.isConnected&&!back.hidden&&back.offsetParent)back.focus({preventScroll:true});
    else $('scene').focus({preventScroll:true});
  }
  go(target){this.close();this.park.visit(target);}
  refreshStats(){
    if(this.open&&this.currentView==='atlas'&&typeof this._refreshTrail==='function')this._refreshTrail();
  }
  atlas(month,trailRange){
    this.show('种树日历','atlas');
    if(Number.isInteger(trailRange)&&trailRange>=0&&trailRange<=3)this.trailRange=trailRange;
    const park=this.park, {yearMonths,days}=park.map;
    const mapByDate=new Map(days.map(d=>[d.day,d]));

    if(!this.app.inReplay&&!this.app.preview&&this.app.inBreak&&this.app.source?.treeEdit)
      link('今日树牌','按最近种下的顺序查看，调整任务名、类型和项目',()=>this.todayTrees(),'tree');
    link('回到入口','最新的树离入口最近',()=>this.go('home'),'home');
    if(this.app.features?.replayUi!==false&&!this.app.preview&&typeof this.app.openReplay==='function'){
      link('项目森林与时光回看','按日期回望树木成长或按项目高亮林地',()=>{this.close();this.app.openReplay();},'replay');
    }

    // C01 / R04 / W27: 今天 / 本周 / 近七日 / 自选，按秒合计后再格式化
    heading('这一周长出的林径');
    const trailSec=node('div','','trailCard');
    const rangeTabs=tabs(['今天','本周','近七日','自选'],this.trailRange,idx=>{
      this.trailRange=idx;
      renderTrail();
    });
    rangeTabs.classList.add('trailTabs');
    trailSec.append(rangeTabs);
    const pickerRow=node('div','','rangePicker',trailSec);
    const trailBody=node('div','','trailBody',trailSec);
    const tourLabels=['漫游今日林径','漫游本周林径','漫游近七日林径','漫游所选林径'];
    const renderPicker=(today,recent)=>{
      pickerRow.replaceChildren();
      pickerRow.hidden=this.trailRange!==3;
      if(this.trailRange!==3)return;
      const dates=recent.map(d=>d.date).sort((a,b)=>b.localeCompare(a));
      if(!dates.length)return;
      const oldest=dates[dates.length-1];
      let cr=this.customRange;
      if(!cr||!dates.includes(cr.start)||!dates.includes(cr.end))cr={start:addLocalDays(today,-2)||today,end:today};
      if(!dates.includes(cr.start))cr.start=dates.includes(oldest)?oldest:today;
      if(!dates.includes(cr.end))cr.end=dates[0];
      if(cr.start>cr.end)[cr.start,cr.end]=[cr.end,cr.start];
      this.customRange=cr;
      const opts=dates.map(d=>[d,dateText(d)+(d===today?'（今天）':'')]);
      select(pickerRow,'起始日期',opts,cr.start,v=>{this.customRange={...this.customRange,start:v};renderTrail();});
      node('small','至','',pickerRow);
      select(pickerRow,'结束日期',opts,cr.end,v=>{this.customRange={...this.customRange,end:v};renderTrail();});
    };
    const renderTrail=()=>{
      trailBody.replaceChildren();
      const today=parseYMD(this.data?.today)?this.data.today:formatYMD(new Date());
      const recent=collectRecentDays(this.data,park,today);
      renderPicker(today,recent);
      let start=this.trailRange===0?today:this.trailRange===1?(localMondayOf(today)||today):(addLocalDays(today,-6)||today);
      let end=today;
      if(this.trailRange===3&&this.customRange){
        start=this.customRange.start<=this.customRange.end?this.customRange.start:this.customRange.end;
        end=this.customRange.start<=this.customRange.end?this.customRange.end:this.customRange.start;
      }
      const inRange=recent.filter(d=>d.date>=start&&d.date<=end);
      const active=inRange.filter(d=>d.trees>0||d.seconds>0);
      let realTreeDays=active.filter(d=>d.trees>0&&mapByDate.has(d.date)).map(d=>d.date);
      if(typeof locationTools.resolveTourDays==='function'){
        try{
          const rangeKey=['today','week','recent7','custom'][this.trailRange]||'week';
          const res=locationTools.resolveTourDays({range:rangeKey,today,start,end,recentDays:this.data?.recentDays||[],mapDays:days});
          if(res&&Array.isArray(res.dates))realTreeDays=res.dates.filter(d=>mapByDate.has(d)&&d>=start&&d<=end);
        }catch(err){}
      }
      realTreeDays=[...new Set(realTreeDays)].sort((a,b)=>a.localeCompare(b));
      const totalTrees=active.reduce((sum,d)=>sum+d.trees,0);
      const totalSeconds=active.reduce((sum,d)=>sum+(d.seconds||0),0);
      const hasTime=inRange.some(d=>d.hasTime);

      const summary=node('div','','trailSummary',trailBody);
      summary.dataset.totalSeconds=String(totalSeconds);
      summary.dataset.range=String(this.trailRange);
      node('b',totalTrees+' 棵树','',summary);
      node('small',hasTime?('累计专注 '+formatWorkSeconds(totalSeconds)+(active.length?' · '+active.length+' 个活跃日':'')):(active.length?active.length+' 个种树日':'仅统计已种下的树'),'',summary);

      if(!active.length){
        node('p','这段时间林径静悄悄的，下一次专注会让新芽慢慢长出。','trailEmpty',trailBody);
      }else{
        const listWrap=node('div','','trailList',trailBody);
        for(const d of active){
          const row=mapByDate.get(d.date);
          const dayLabel=dateText(d.date)+(d.date===today?'　今天':'');
          if(d.trees>0&&row){
            const kinds=[...new Set(row.trees.map(t=>this.data.names[t.species]))].join(' · ');
            const info=d.trees+' 棵'+(d.hasTime&&d.seconds>0?' · 专注 '+formatWorkSeconds(d.seconds):'')+(kinds?'　'+kinds:'');
            const item=link(dayLabel,info,()=>this.day(d.date));
            listWrap.append(item);
          }else if(d.seconds>0&&d.trees===0){
            const card=node('div','','trailPartial',listWrap);
            const leaf=node('span','🍃','leafBadge',card);
            leaf.setAttribute('aria-hidden','true');
            const span=node('span','','',card);
            node('b',dayLabel,'',span);
            node('small','未满一棵 · 已专注 '+formatWorkSeconds(d.seconds),'',span);
          }else if(d.trees>0){
            const card=node('div','','trailPartial',listWrap);
            const span=node('span','','',card);
            node('b',dayLabel,'',span);
            node('small',d.trees+' 棵'+(d.hasTime&&d.seconds>0?' · 专注 '+formatWorkSeconds(d.seconds):''),'',span);
          }
        }
      }
      const actions=node('div','','trailActions trailTourRow',trailBody);
      const rangeKey=['today','week','recent7','custom'][this.trailRange]||'week';
      const baseLabel=tourLabels[this.trailRange]||'漫游本周林径';
      const label=realTreeDays.length===1?(baseLabel+' · 林下静坐'):baseLabel;
      const tourBtn=button(label,()=>{
        this.close();
        park.startWeekTour(realTreeDays.slice(-7),{range:rangeKey,quietSitOnSingle:realTreeDays.length===1});
      },'action',actions);
      tourBtn.dataset.action='week-tour';
      tourBtn.disabled=!realTreeDays.length;
      if(realTreeDays.length>=2){
        const airBtn=button('斜俯视漫游',()=>{
          this.close();
          park.startWeekTour(realTreeDays.slice(-7),{range:rangeKey,oblique:true});
        },'minor',actions);
        airBtn.dataset.action='week-tour-oblique';
      }
    };
    this._refreshTrail=renderTrail;
    renderTrail();
    if(!this.app.preview)this.app.send('stats','refresh');

    if(!days.length){
      heading('林地还在等第一棵树');
      p('每累计 25 分钟计入工时的专注，就会长出一棵挂着编号牌的树。散步时看到的远处松林是背景。');
      button('看看成长收藏',()=>this.goals(),'action');return;
    }
    const selected=month||(!park.indoor&&park.nearestDay()?.month)||days[0].month;
    const year=selected.slice(0,4),months=yearMonths.get(year);
    const items=months.get(selected);
    heading('按年月找一片林地');
    const row=node('div','','row');
    select(row,'年份',[...yearMonths.keys()].map(y=>[y,y+' 年']),year,
      y=>this.atlas(yearMonths.get(y).keys().next().value));
    select(row,'月份',[...months.keys()].map(m=>[m,+m.slice(5)+' 月']),selected,m=>this.atlas(m));
    node('small',items.reduce((n,d)=>n+d.count,0)+' 棵 · '+items.length+' 天','',row);
    let week='';
    for(const d of items){
      if(week!==d.week){week=d.week;heading(dateText(d.week)+' 这一周');}
      const kinds=[...new Set(d.trees.map(t=>this.data.names[t.species]))].join(' · ');
      link(dateText(d.day)+(d.day===this.data.today?'　今天':''),d.count+' 棵　'+kinds,()=>this.day(d.day));
    }
    p('仅列出种下树的日期。完整工时和休息记录在主窗口的月历里。');
  }
  todayTrees(page=0){
    if(this.app.preview||this.app.inReplay||!this.app.inBreak||!this.app.source?.treeEdit)return;
    const day=this.app.source.today,row=this.park.map.days.find(item=>item.day===day);
    this.show('今日树牌','today-trees');
    p(dateLabel(day)+'　·　'+(row?.trees.length||0)+' 棵','caption');
    if(!row?.trees.length){
      p('今天还没有新树。每累计专注 25 分钟，就会长出一棵。');
    }else{
      p('点开树牌，可在本机核对关联工作，再调整任务名、工作类型与项目。');
      pages([...row.trees].reverse(),page,t=>link(this.data.names[t.species]+' · '+this.data.categories[t.category],
        '今天第 '+t.ordinal+' 棵',()=>this.tree(t.id),'arrow','#'+(t.id+1)),i=>this.todayTrees(i));
    }
    button('种树日历',()=>this.atlas(),'minor');
  }
  day(day,page=0){
    const row=this.park.map.days.find(item=>item.day===day);
    if(!row)return;
    this.show(dateLabel(day));
    button('‹ 返回 '+monthText(day),()=>this.atlas(row.month));
    heading(row.count+' 棵树');
    if(!this.app.preview&&row.count)button('看看这一天的纪念庭院',()=>this.garden(day),'action');
    button('走到这一天的林地',()=>this.go(day),'action');
    button('飞到这一天上空',()=>{this.go(day);this.park.flight.launch();},'action');
    if(!this.app.preview)button('打开当天月历',()=>this.app.send('day',this.data.revision,day),'action');
    heading('轻触树牌，回顾这一刻');
    pages(row.trees,page,t=>link(this.data.names[t.species]+' · '+this.data.categories[t.category],
      '当天第 '+t.ordinal+' 棵',()=>this.tree(t.id),'arrow','#'+(t.id+1)),i=>this.day(day,i));
  }
  garden(day,picked,first=0){
    const row=this.park.map.days.find(d=>d.day===day);
    const asOf=this.app.replayCtrl?.effectiveAsOfDay||this.data.today;
    if(this.app.preview||!row?.trees.length||day>asOf)return;
    const trees=row.trees.slice(first,first+4);
    if(!trees.length)return;
    this.show('纪念庭院','garden');
    p(dateLabel(day)+' · 当天种下 '+row.trees.length+' 棵','caption');
    const frame=node('div','','dayGarden');
    const view=node('canvas',null,'',frame);
    view.setAttribute('aria-label','本日第 '+(first+1)+' 至 '+(first+trees.length)+' 棵树的四季缩景');
    const controls=node('div','','gardenControls',frame);
    const left=button('‹',()=>this.gardenView?.turn(-.48),'minor',controls);
    left.setAttribute('aria-label','向左转动庭院');
    const choices=[];
    let season=this.park.season;
    for(let j=1;j<=4;j++){
      const key=button(['春','夏','秋','冬'][j-1],()=>{
        if(season===j)return;
        season=j;
        choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(i+1===j)));
        this.gardenView?.setSeason(j);
      },'minor',controls);
      key.setAttribute('aria-pressed',String(season===j));choices.push(key);
    }
    const right=button('›',()=>this.gardenView?.turn(.48),'minor',controls);
    right.setAttribute('aria-label','向右转动庭院');
    try{
      this.gardenView=new DayGarden(view,trees,season,asOf,this.app.features.growthStages!==false,picked);
    }catch{
      frame.replaceChildren();p('此设备暂时不能绘制缩景，仍可以查看下方树牌。','caption',frame);
    }
    p('按当天顺序摆放，每组四棵。季节仅在此预览，树龄按 '+dateLabel(asOf)+' 计算。','gardenNote');
    for(const t of trees){
      const detail=this.data.categories[t.category]||'工作树';
      link(this.data.names[t.species]+' · 第 '+t.ordinal+' 棵',detail,()=>this.tree(t.id),'arrow',picked===t.id?'◆':'#'+(t.id+1));
    }
    if(row.trees.length>4){
      const group=node('div','','row');
      button('上一组',()=>this.garden(day,picked,first-4),'minor',group).disabled=first===0;
      button('下一组',()=>this.garden(day,picked,first+4),'minor',group).disabled=first+4>=row.trees.length;
    }
  }
  tree(id){
    const tree=this.park.map.trees.get(id);
    if(!tree)return;
    const groveInfo=this.app.getTreeGroveInfo?.(id)||null;
    if(this.app.preview){
      this.show('示例树牌  ·  #'+(id+1));
      heading(this.data.names[tree.species]+'  ·  '+this.data.categories[tree.category]);
      p('这是成熟林地的示例树。返回自己的林地后，点击树牌就能回看当天的工作。');
      button('看看同一天的树',()=>this.day(tree.day),'action');return;
    }
    if(groveInfo&&groveInfo.sample){
      this.show('示例树牌  ·  #'+(id+1));
      this.app.grovePanel?.renderTreeGroveSection?.(content,{
        treeIndex:id,day:tree.day,
        speciesName:this.data.names[tree.species]||'树',
        categoryName:this.data.categories[tree.category]||'',
        ...groveInfo
      });
      if(!this.app.inReplay)button('看看同一天的树',()=>this.day(tree.day),'action');
      return;
    }
    if(this.app.inReplay&&groveInfo){
      this.show('回看树牌  ·  #'+(id+1));
      this.app.journey?.pinControl(content,id);
      button('纪念庭院',()=>this.garden(tree.day,id,Math.floor((tree.ordinal-1)/4)*4),'minor gardenLink');
      this.app.grovePanel?.renderTreeGroveSection?.(content,{
        treeIndex:id,day:tree.day,
        speciesName:this.data.names[tree.species]||'树',
        categoryName:this.data.categories[tree.category]||'',
        ...groveInfo,
        inReplay:true
      });
      return;
    }
    this.show('树牌  ·  #'+(id+1));
    this.pending={kind:'tree',index:id};
    p('正在翻开工作记录…');this.app.send('tree',this.data.revision,id);
  }
  card(info){
    this.show((info.rare?'★ 奇遇树牌  ·  #':'树牌  ·  #')+(info.index+1));
    p(dateLabel(info.day)+(info.time?'　'+info.time:''),'caption');
    if(info.rare){
      const badge=node('div','✦ '+(info.rareName||'奇遇之树')+' · '+(info.rareTitle||''),'rareBadge');
      if(info.rareStory)p(info.rareStory);
    }
    node('div',this.data.names[info.species]+'  ·  '+this.data.categories[info.category],'em');
    if(canEditTree(this.app,info.index,info.day)){
      button('调整树牌标签',()=>{
        if(!editTree(this.app,info.index,info.day))this.todayTrees();
      },'action');
      button('今日树牌',()=>this.todayTrees(),'minor');
    }
    this.app.journey?.pinControl(content,info.index);
    const planted=this.park.map.trees.get(info.index);
    if(planted)button('纪念庭院',()=>this.garden(info.day,info.index,Math.floor((planted.ordinal-1)/4)*4),'minor gardenLink');
    const groveInfo=this.app.getTreeGroveInfo?.(info.index)||null;
    if(groveInfo){
      this.app.grovePanel?.renderTreeGroveSection?.(content,{
        treeIndex:info.index,day:info.day,
        speciesName:this.data.names[info.species]||'树',
        categoryName:this.data.categories[info.category]||'',
        ...groveInfo,
        inReplay:!!this.app.inReplay
      });
    }
    const dayWorkText=info.daySeconds!==undefined&&info.daySeconds!==null?formatWorkSeconds(info.daySeconds):(info.minutes+' 分钟');
    p('当天第 '+info.number+' 棵　·　全天专注 '+dayWorkText+'，种下 '+info.count+' 棵');
    if(!this.app.inReplay)button('轻晃这棵树的枝梢',()=>{this.close();this.park.delight.shakeTree(info.index);},'minor');
    const task=info.task;
    if(task){
      heading('种树时的任务');
      node('div',task.title||'未命名任务','em');
      p([task.category,task.status,task.planned?'计划 '+mins(task.planned):'', '实计 '+mins(task.seconds)].filter(Boolean).join('　·　'));
      if(task.plan.length){
        heading('工作计划');
        for(const item of task.plan)p((item.done?'☑  ':'☐  ')+item.text,'reading');
      }
      if(task.result){heading('完成与补充');p(task.result,'reading');}
      if(!this.app.inReplay)button('在工作记录中打开',()=>this.app.send('task',this.data.revision,info.index),'action');
    }else if(!this.app.inReplay){
      p('这棵树没有可确认的关联任务。可以从当天月历查看工作时段。');
      button('打开当天月历',()=>this.app.send('day',this.data.revision,info.day),'action');
    }
    if(!this.app.inReplay)link('同一天的树',info.day,()=>this.day(info.day,Math.floor((info.number-1)/40)));
  }
  goals(){
    this.show('成长收藏');
    const total=this.park.total, next=prizes.find(([n])=>n>total);
    node('div',this.app.preview?'示例林地　·　不计入成就':'我的林地　·　累计种树','caption');
    node('div',total.toLocaleString('zh-CN')+' 棵','number big');
    if(next){
      const bar=node('progress');bar.max=next[0];bar.value=total;bar.setAttribute('aria-label','到下一个里程碑');
      p('再种 '+(next[0]-total)+' 棵，就能见到'+next[1]+'。');
    }
    if(this.app.preview)button('返回我的林地',()=>this.app.sample(false),'action');
    else if(next)button('预览成熟林地',()=>this.app.sample(true));

    const sm=this.park.sanctuaries;
    const f=this.park.flight;
    const d=this.park.delight;
    const classicDiscovered=sanctuaryDefs.filter(def=>sm.discovered.has(def.id)).length;
    const regionDiscovered=REGION_LANDMARK_DEFS.filter(def=>sm.discovered.has(def.id)).length;
    const totalLandmarks=sanctuaryDefs.length+REGION_LANDMARK_DEFS.length;
    const totalDiscovered=classicDiscovered+regionDiscovered;

    const sumCard=node('div','','goalsSummaryCard');
    const sumRow=node('div','','split',sumCard);
    node('b','探索总进度 '+totalDiscovered+' / '+totalLandmarks,'',sumRow);
    node('small',sanctuaryDefs.length+' 秘境 ('+classicDiscovered+') + '+REGION_LANDMARK_DEFS.length+' 开放世界风物 ('+regionDiscovered+')','',sumRow);
    const sumBar=node('progress','','',sumCard);sumBar.max=totalLandmarks;sumBar.value=totalDiscovered;
    sumBar.setAttribute('aria-label','探索总进度');
    button('打开《森时山谷绘卷 · 开放世界》大地图与传送',()=>{this.close();this.app.worldMap?.show();},'action');

    const makeGroup=(title,badge,open=false)=>{
      const det=node('details','','goalsGroup');
      det.open=open;
      const sum=node('summary','','',det);
      node('span',title,'',sum);
      if(badge)node('small',badge,'',sum);
      return node('div','','goalsGroupBody',det);
    };

    const regionTagNames={valley:'晨曦山谷',sakura:'樱花湖畔',bamboo:'幽深竹海',autumn:'金秋高原',hotspring:'雪山温泉',coast:'海滨小镇',wetland:'萤火湿地',clouds:'云上群岛',underground:'地下世界',ruins:'古老遗迹'};
    const openWorldBody=makeGroup('开放世界风物',regionDiscovered+' / '+REGION_LANDMARK_DEFS.length);
    p('走出晨曦山谷，探索雪山温泉、海滨小镇、萤火湿地、古老遗迹、云海浮岛链等十大区域新地标，点选即可风铃直达。','',openWorldBody);
    for(const def of REGION_LANDMARK_DEFS){
      const got=sm.discovered.has(def.id);
      const rTag=regionTagNames[def.region]||'开放世界';
      link('['+rTag+'] '+def.name+(got?'　✓':''),got?(def.desc||def.hint):(def.hint||'点此风铃传送')+' · 点此风铃传送',()=>{
        this.close();
        this.park.teleportToPlace(def.id);
      },def.sky?'fly':got?'yes':'arrow','',openWorldBody);
    }

    const sancBody=makeGroup('秘境巡礼',classicDiscovered+' / '+sanctuaryDefs.length);
    p('山谷疆域共藏有 12 大涵盖「治愈 · 美丽 · 壮观 · 梦幻」的秘境。可打开「绘卷 (M)」自由风铃传送或召唤清风引路，亲身抵达自动盖章。','',sancBody);
    for(const def of sanctuaryDefs){
      const got=sm.discovered.has(def.id);
      link('['+(def.mood||'秘境')+'] '+def.name+(got?'　✓':''),got?def.desc:def.hint+' · 点此风铃传送',()=>{
        this.close();
        this.park.teleportToPlace(def.id);
      },def.sky?'fly':got?'yes':'arrow','',sancBody);
    }

    const cabinBody=makeGroup('林间木屋','0 棵开放');
    link('到木屋门前','踏上石径，沿台阶走进屋里',()=>this.go('hut'),'cabin','',cabinBody);
    if(this.park.room!=='hut')button('走进木屋',()=>{this.close();this.park.enter('hut',true);},'minor',cabinBody);

    const questBody=makeGroup('林间寻光',f.course?(f.course.score+' / 5'):f.earned?'已点亮':'5 枚金叶');
    link(f.course?'结束寻光':f.earned?'再飞经典航线':'穿过五道光环',
      f.course?'已收集 '+f.course.score+' / 5 枚金叶':f.earned?'星光翼迹已点亮':'自由飞行或巡航引路，收齐金叶点亮翼迹',
      ()=>{this.close();f.challenge(false);},'ring','',questBody);
    if(!f.course)link('随风寻光（随机云环）','每次生成 5 道全新高空航线，可伴白鹤同飞',()=>{this.close();f.challenge(true);},'fly','',questBody);

    const ksBody=makeGroup('四季拾遗册',d.collected.size+' / '+keepsakeList.length);
    p('每天林间会浮现发光的季节信物，靠近或按 E 拾取。集齐 3 / 6 / 9 / 12 件可在「旅人」里切换全新翼迹光色。'+(d.bestSkips>0?'　打水漂最高纪录：'+d.bestSkips+' 下。':''),'',ksBody);
    const grid=node('div','','keepsakeGrid',ksBody);
    for(const item of keepsakeList){
      const got=d.collected.has(item.id);
      const cell=node('div','','ksCard'+(got?' got':''),grid);
      const dot=node('span','','ksDot',cell);
      if(got)dot.style.background=item.color;
      const body=node('div','','ksBody',cell);
      node('b',got?item.name:seasons[item.season]+' · 未拾取','',body);
      node('small',got?item.poem:'在'+seasons[item.season]+'林间散步时留意微光','',body);
    }

    const unlockedCount=prizes.filter(([threshold])=>threshold<=total).length;
    const milestoneBody=makeGroup('选择已解锁的地点前往',unlockedCount+' / '+prizes.length);
    prizes.forEach(([threshold,name,info],i)=>{
      const ok=threshold<=total, destination=targets[i];
      link(name,info,ok?()=>this.go(destination):null,ok?'arrow':'lock',threshold,milestoneBody);
      if(ok&&i===7)button('走进图书馆',()=>{this.close();this.park.enter(destination,true);},'minor',milestoneBody);
    });
    p('以累计种树数为准。背景松林不计入成就。木屋从第一天就可以进入。','',milestoneBody);
  }
  shelf(section='diary'){
    if(this.park.room!=='library')return;
    const tab=section==='report'?1:0;
    if(this.app.preview){this.books(sampleShelf,tab);return;}
    this.show('个人图书馆');p('正在翻开目录…');
    this.pending={kind:'shelf',tab};this.app.send('shelf',this.data.revision);
  }
  books(data,tab,page=0){
    this.show(this.app.preview?'示例藏书':'个人图书馆');
    p(this.app.preview?'预览里只陈列示例，和个人记录分开。':'点开一本，阅读保存在这台电脑上的内容。这里只读，不会生成新的总结。');
    tabs(bookTypes,tab,t=>this.books(data,t));
    const list=!tab?data.diary:data.reports.filter(k=>(k.startsWith('W/')?2:k.startsWith('M/')?3:1)===tab);
    heading(bookTypes[tab]+'  ·  '+list.length+' 篇');
    if(!list.length)p('书架上暂时还没有保存的'+bookTypes[tab]+'。');
    pages(list,page,key=>{
      const s=tab>1?key.slice(2):key;
      link(this.app.preview?s:tab===3?monthText(s):s,tab===2?'从这一天开始的一周':'',()=>{
        const back=()=>this.books(data,tab,page);
        if(this.app.preview){
          this.book({title:s,body:tab?'在花开的小路上走了一会儿。\n\n这里会收录已保存的'+bookTypes[tab]+'。':
            '昨天最感恩的事\n和朋友一起看晚霞。\n\n昨天可以改进的地方\n把难题分成更小的步骤。\n\n今天最重要的事\n完成第一张草图。'},back);
          return;
        }
        this.show('翻阅藏书');
        const section=tab?'report':'diary';
        this.pending={kind:'book',section,key,back};
        this.app.send('read',this.data.revision,section,key);
      },'open');
    },i=>this.books(data,tab,i));
  }
  book(info,back){
    this.show(info.title);button(info.kind==='credits'?'‹ 返回说明':'‹ 返回书架',back);p(info.body,'reading book');
  }
  keepsakeShelf(){
    this.show('木屋纪念架','keepsake-shelf');
    const d=this.park.delight;
    const gotCount=d.collected.size,emptyCount=keepsakeList.length-gotCount;
    const summary=node('div','','shelfSummary');
    node('b','已安放 '+gotCount+' / '+keepsakeList.length+' 件','',summary);
    node('small',emptyCount===0?'全部四季信物已静静陈列在木架上':'其余 '+emptyCount+' 处空木格静候偶遇','',summary);
    p(gotCount===0?'木架上留着 12 处温润空木格，等待你在四季林间漫步时拾回自然信物。':
      emptyCount===0?'四季拾遗已全部安放在木屋的纪念架上，陪着炉火与山风静静闪光。':
      '每一件在林间拾起的信物都会安静地留在对应季节的木格里，其余空位不催不赶。');
    const seasonSites={1:'mirror',2:'waterfall',3:'meadow',4:'observatory'};
    for(let s=1;s<=4;s++){
      const items=keepsakeList.filter(k=>k.season===s);
      const count=items.filter(k=>d.collected.has(k.id)).length;
      heading(seasons[s]+'  ·  '+count+' / '+items.length);
      for(const item of items){
        const got=d.collected.has(item.id);
        const card=node('div','','shelfSlot'+(got?' got':' empty'));
        const dot=node('span','','ksDot',card);
        if(got)dot.style.background=item.color;
        const body=node('div','','ksBody',card);
        const placeId=item.place||seasonSites[s];
        const placeDef=sanctuaryDefs.find(def=>def.id===placeId);
        node('b',got?item.name:'空木格 · '+seasons[s],'',body);
        node('small',got?(item.poem+(placeDef?' · 源自'+seasons[s]+'「'+placeDef.name+'」':'')):'在'+seasons[s]+'林间散步时留意微光，偶遇后会自动安放在此','',body);
        if(got&&placeDef){
          const goBtn=button('前往',()=>{this.close();this.park.teleportToPlace(placeDef.id);},'minor',card);
          goBtn.setAttribute('aria-label','前往'+placeDef.name);
        }
      }
    }
    const acts=node('div','','lookActions');
    button('看看成长收藏',()=>this.goals(),'minor',acts);
    button('完成',()=>this.close(),'action',acts);
  }
  weather(){
    const keepScroll=this.open&&this.currentView==='weather'?content.scrollTop:0;
    this.show('林间光景','weather');
    const park=this.park,apply=()=>{
      park.sceneOptions(park.seasonChoice,park.lightChoice);
      this.app.saveScene();
    };
    heading('季节');
    const seasonTabs=tabs(seasons,park.seasonChoice,t=>{park.seasonChoice=t;apply();});
    [...seasonTabs.children].forEach((b,idx)=>{b.dataset.season=String(idx);});
    heading('光照');
    const lightTabs=tabs(lights,park.lightChoice,t=>{park.lightChoice=t;apply();});
    [...lightTabs.children].forEach((b,idx)=>{b.dataset.light=String(idx);});
    p('跟随电脑的本地日期和时间。季节与光照沿用工作森林的设置。');
    heading('天气氛围');
    const weatherTabs=tabs(['随季','晴朗','薄雾','轻雨','飘雪','雨后'],park.weatherChoice||0,w=>{park.setWeather(w);this.app.park.events.moved?.();});
    weatherTabs.classList.add('weatherRow');
    [...weatherTabs.children].forEach((b,idx)=>{b.dataset.weather=String(idx);});
    p('本地即时氛围调节，不改变原季节设置；轻雨放晴或选「雨后」可见彩虹与湿润水洼，走进木屋自动避雨雪，减少动态下保持静谧光色。','weatherHint');
    heading('动态效果');
    tabs(['随风而动','减少动态'],park.soft?1:0,t=>{park.soft=!!t;this.app.saveScene();});
    p('与「外观」同步。减少动态会让枝叶、动物和天空静下来，仍可自由移动。');
    const airRow=node('div','','row',content);
    const steady=button('',()=>{
      park.steadyFlight=!park.steadyFlight;
      park.flight.turnVel=park.flight.tiltVel=0;
      if(!this.app.preview){
        this.app.source.steadyFlight=park.steadyFlight;
        this.app.send('steadyFlight',park.steadyFlight?'1':'0');
      }
      park.markDirty();syncFlight();
    },'',airRow);
    const boost=button('',()=>{
      park.airMotion.enabled=!park.airMotion.enabled;
      park.airMotion.reset();park.airMotion.cooldown=0;syncFlight();
    },'',airRow);
    const lookFly=button('',()=>{
      park.lookSteer=!park.lookSteer;
      park.markDirty();syncFlight();
    },'',airRow);
    steady.dataset.flightView='steady';boost.dataset.flightView='boost';lookFly.dataset.flightView='lookSteer';
    function syncFlight(){
      steady.textContent=L('飞行稳镜','Steady camera')+' · '+(park.steadyFlight?L('开','On'):L('关','Off'));
      boost.textContent=L('飞行提速','Flight FPS')+' · '+(park.airMotion.enabled?L('开','On'):L('关','Off'));
      lookFly.textContent=L('朝向即航向','Look to fly')+' · '+(park.lookSteer?L('开','On'):L('关','Off'));
      steady.setAttribute('aria-pressed',String(park.steadyFlight));
      boost.setAttribute('aria-pressed',String(park.airMotion.enabled));
      lookFly.setAttribute('aria-pressed',String(!!park.lookSteer));
    }
    syncFlight();
    p(L('稳镜收起横滚和加速变焦，不改变航速。本次飞行提速仅在均衡档有余量时提高刷新率，耗电可能增加。','Steady camera removes roll and speed zoom without slowing you. Flight FPS increases refresh for this visit when Balanced has headroom. It may use more power.'),'weatherHint');
    heading('画质');
    const qRow=node('div','','row qualityRow');
    const qHint=p('','qualityHint');
    const policy=node('details','','clarityOptions');
    const summary=node('summary','','',policy);
    const policies=[
      ['balanced',L('自适应','Adaptive'),L('沿用原有的动态画质。忙碌时自动调整分辨率和远景。','Adjust resolution and distant scenery automatically.')],
      ['quality',L('画质优先','Quality first'),L('保留模型和阴影。持续繁忙时，移动中最低为原宽的 95%。停下、着陆或留影时恢复。','Keeps models and shadows. Width may reach 95% during sustained load in motion. Full clarity returns at rest, landing and for photos.')],
      ['fixed',L('固定清晰度','Fixed'),L('始终保持均衡档的原始清晰度与细节。如果画面不流畅，可改回自适应。','Always use the full Balanced resolution and detail. Choose Adaptive if motion stutters.')]
    ];
    const row=node('div','','row',policy);
    const hint=p('','qualityHint',policy);
    const syncPolicy=()=>{
      for(const btn of row.children)btn.setAttribute('aria-pressed',String(btn.dataset.policy===park.renderPolicy));
      const [,name,description]=policies.find(([key])=>key===park.renderPolicy);
      summary.textContent=L('清晰度 · ','Clarity · ')+name;
      hint.textContent=description;
      if(park.quality===0){
        qHint.textContent=park.renderPolicy==='balanced'?QUALITY_TIERS[0].shortDesc
          :L('保留柔和阴影、倒影和林间细节。','Preserves soft shadows, reflections and forest details.');
      }
    };
    for(const [key,label] of policies){
      const btn=button(label,()=>{
        if(park.renderPolicy===key)return;
        park.setRenderPolicy(key);
        if(!this.app.preview){
          this.app.source.renderPolicy=key;
          this.app.send('renderPolicy',key);
        }
        syncPolicy();
      },'',row);
      btn.dataset.policy=key;
    }
    syncPolicy();
    const syncQualityUI=cur=>{
      const active=normalizeQualityTier(cur);
      policy.hidden=active!==0;
      for(const btn of qRow.children)btn.setAttribute('aria-pressed',btn.dataset.qualityTier===String(active)?'true':'false');
      qHint.textContent=QUALITY_TIERS[active].shortDesc;
      syncPolicy();
    };
    for(const tid of QUALITY_UI_ORDER){
      const spec=QUALITY_TIERS[tid];
      const b=button(spec.label,()=>{
        if(park.quality===tid)return;
        park.quality=tid;
        syncQualityUI(tid);
        apply();
      },'',qRow);
      b.dataset.qualityTier=String(tid);
    }
    syncQualityUI(park.quality);
    heading('喜欢的休息视角');
    const favParsed=!this.app.preview?parseFavoriteSpot(this.app.favoriteSpot):null;
    if(favParsed&&!this.app.preview){
      const goFavBtn=button('前往喜欢的视角',()=>{
        this.close();
        this.app.gotoFavoriteSpot();
      },'action');
      goFavBtn.dataset.action='fav-go';
      const favRow=node('div','','lookActions favActions');
      const setFavBtn=button('设为喜欢的视角',()=>{
        if(this.app.setFavoriteSpot())this.weather();
      },'minor',favRow);
      setFavBtn.dataset.action='fav-set';
      const delFavBtn=button('移除收藏视角',()=>{
        if(this.app.clearFavoriteSpot())this.weather();
      },'minor',favRow);
      delFavBtn.dataset.action='fav-del';
    }else{
      const favRow=node('div','','favActions');
      const setFavBtn=button('设为喜欢的视角',()=>{
        if(this.app.setFavoriteSpot())this.weather();
      },'minor',favRow);
      setFavBtn.dataset.action='fav-set';
    }
    const layerLabel=favParsed?(favParsed.skyId==='cloudchain'?'云海浮岛链':favParsed.layer===2?'星穹云殿':favParsed.layer===1?'云端浮岛':favParsed.kind==='w'?(favParsed.placeLabel||'开放世界地面'):'林间地面'):'';
    p(this.app.preview?'示例林地仅作预览，不读取也不改动个人收藏的休息视角。':
      favParsed?'已收藏一处休息视角（'+layerLabel+'），休息时可一键回到这里。仅保存在本机。':
      '在林间或云端站定后可设为喜欢的视角，之后一键直达。仅保存在本机。','favNote');
    heading('探索与观察');
    const obsWrap=node('div','','settingItem');
    node('span','自然观察','settingLabel',obsWrap);
    const obsTabs=tabs(['关闭','开启'],park.natureObserve?1:0,idx=>{park.natureObserve=!!idx;});
    obsTabs.dataset.setting='natureObserve';
    obsWrap.append(obsTabs);
    p('默认关闭。开启后，步行靠近水岸、云端、水镜月门或木屋炉火时，会偶尔触发轻柔的自然观察小景。');
    const glideWrap=node('div','','settingItem');
    node('span','虹桥滑翔','settingLabel',glideWrap);
    const glideTabs=tabs(['开启','关闭'],park.bridgeGlideEnabled===false?1:0,idx=>{park.bridgeGlideEnabled=!idx;});
    glideTabs.dataset.setting='bridgeGlideEnabled';
    glideWrap.append(glideTabs);
    p('开启时可在云端浮岛与星穹云殿之间沿星光虹桥滑翔；关闭后不再显示滑翔提示，自由步行或飞离。');
    if(this.app.features){
      heading('树木成长与项目显示');
      const addFeatureRow=(label,key)=>{
        const wrap=node('div','','settingItem');
        node('span',label,'settingLabel',wrap);
        const fTabs=tabs(['开启','关闭'],this.app.features[key]===false?1:0,idx=>{
          this.app.setFeatureFlag?.(key,!idx);
        });
        fTabs.dataset.setting=key;
        wrap.append(fTabs);
      };
      addFeatureRow('树木日龄成长','growthStages');
      addFeatureRow('阶段柔和过渡','growthAnim');
      addFeatureRow('项目地面标记','projectMarkers');
      p('三项开关可独立生效；关闭树木日龄成长将立即恢复经典成年林外观，不改变工时或树数。');
    }
    heading('界面与明信片');
    tabs(['简洁界面','完整界面'],this.app.hudStyle==='full'?1:0,idx=>{
      this.app.hudStyle=idx?'full':'compact';
      this.app.park.events.propsChanged?.();
    });
    p('简洁界面默认将道具栏收纳进「行囊」按钮，数字键 1–6 始终直达；按 H 可随时进入净景。');
    // W30：明信片范围 + 字段开关 + 所见即所得预览。预览模式锁定为「单日 · 日期与光景」。
    const scopeNames=['单日','本周','净景无字'];
    const scopeNow=this.app.preview?0:(this.app.postcardScope??0);
    const scopeRow=tabs(scopeNames,scopeNow,idx=>{
      if(this.app.preview)return;
      this.app.postcardScope=idx;
      syncCardNote();
    });
    scopeRow.classList.add('postcardScope');
    if(this.app.preview)for(const b of scopeRow.children)if(b.textContent!=='单日')b.disabled=true;
    const cardRow=node('div','','row');
    const flagDefs=[[1,'日期与光景'],[2,'累计棵数'],[4,'当前格言']];
    const cardPreview=node('div','','postcardPreview');
    cardPreview.setAttribute('aria-live','polite');
    const cardWarn=node('p','','postcardWarn');
    const flagButtons=[];
    const syncCardNote=()=>{
      const scope=this.app.preview?0:(this.app.postcardScope??0);
      const rawFlags=this.app.postcardFlags??1;
      const effFlags=this.app.preview?1:rawFlags;
      for(const {bit,b} of flagButtons)b.disabled=this.app.preview?bit!==1:scope===2;
      cardPreview.replaceChildren();
      const photo=node('div','','pcPhoto',cardPreview);
      photo.setAttribute('aria-hidden','true');
      if(scope===2){
        node('small','净景无字 · 只保存画面，不加任何文字','pcMeta',cardPreview);
        cardWarn.hidden=true;
        return;
      }
      const t=postcardPreviewText(effFlags|(scope===1?8:0),this.data,park);
      node('b',t.header,'pcTitle',cardPreview);
      node('small',t.meta,'pcMeta',cardPreview);
      node('span',t.stampCaption+' · '+t.stampValue,'pcStamp',cardPreview);
      if(t.showMotto)node('em','「你当前的自定义格言」','pcMotto',cardPreview);
      node('small','任务标题、计划与日记正文绝不会加入明信片；纯留影 K 始终无文字。','pcNote',cardPreview);
      const showWarn=!this.app.preview&&!!(rawFlags&4);
      if(showWarn){
        cardWarn.textContent='提示：已勾选「自定义格言」，导出的明信片将附带你的个人格言文字。';
        cardWarn.hidden=false;
        if(!cardWarn.isConnected)cardPreview.after(cardWarn);
      }else{
        cardWarn.hidden=true;
        if(cardWarn.isConnected)cardWarn.remove();
      }
    };
    for(const [bit,label] of flagDefs){
      const locked=this.app.preview&&bit!==1;
      const on=locked?false:!!((this.app.postcardFlags??1)&bit);
      const b=button(label,()=>{
        if(b.disabled)return;
        const next=(this.app.postcardFlags??1)^bit;
        this.app.postcardFlags=next;
        b.setAttribute('aria-pressed',String(!!(next&bit)));
        syncCardNote();
      },'',cardRow);
      b.disabled=locked;
      b.setAttribute('aria-pressed',String(on));
      flagButtons.push({bit,b});
    }
    content.append(cardPreview);
    syncCardNote();
    button(this.app.full?'退出全屏　F11':'进入全屏　F11',()=>{this.close();this.app.send('screen');});
    button('完成',()=>this.close(),'action');
    if(keepScroll)content.scrollTop=keepScroll;
  }
  traveler(initialTab=0){
    const activeTab=Number.isInteger(initialTab)&&initialTab>=0&&initialTab<=2?initialTab:0;
    this._travelerTab=activeTab;
    this.show('森林旅人','traveler');
    const f=this.park.flight;
    let curStyle=normalizeTravelerStyle(f.style);
    // 吸顶 3D 实时预览头（配合 walk.css .dressing sticky，滚动或切换分页始终可见）
    const stage=node('div','','dressing');
    const canvas=node('canvas','','',stage);canvas.tabIndex=0;
    canvas.setAttribute('aria-label','旅人预览，拖动或按左右方向键旋转');
    const preview=this.portrait=new Portrait(canvas,f.look,curStyle);
    button('‹',()=>preview.turn(-.61),'rotate left',stage).setAttribute('aria-label','向左转');
    button('›',()=>preview.turn(.61),'rotate right',stage).setAttribute('aria-label','向右转');
    const wings=button('试展翅翼',()=>{
      preview.wings=!preview.wings;preview.yaw=preview.wings?Math.PI:-.23;
      preview.render();wings.textContent=preview.wings?'收翼':'试展翅翼';
    },'pose',stage);
    const ensureWingsPreview=()=>{
      if(!preview.wings){
        preview.wings=true;
        preview.yaw=Math.PI;
        wings.textContent='收翼';
      }
      preview.render();
    };
    const choose=(key,v)=>{
      const next={...f.look,[key]:v};
      f.change(next,curStyle);preview.set(next,curStyle);this.app.saveLook();
    };
    const updateStyle=(patch,opts={})=>{
      clearTimeout(this._heightCommitTimer);
      this._heightCommitTimer=0;this._heightCommitFn=null;
      curStyle=normalizeTravelerStyle({...curStyle,...patch});
      f.applyStyle?.(curStyle);
      preview.setStyle?.(curStyle);
      if(opts.unfoldWings)ensureWingsPreview();
      this.app.saveStyle?.(serializeTravelerStyle(curStyle));
    };
    const applyHeightFast=val=>{
      curStyle=normalizeTravelerStyle({...curStyle,h:val});
      const hScale=curStyle.height;
      const bWidth=[.91,1,1.11][curStyle.b??1]||1;
      const sx=hScale*bWidth,sy=hScale,sz=hScale*(1+(bWidth-1)*.65);
      if(typeof f.setHeightFast==='function')f.setHeightFast(val);
      else if(typeof f.actor?.setHeightFast==='function'){f.actor.setHeightFast(val);f.style=curStyle;this.park.markDirty?.();}
      else if(f.actor?.root){f.actor.style=curStyle;f.style=curStyle;f.actor.root.scale.set(sx,sy,sz);this.park.markDirty?.();}
      else f.applyStyle?.(curStyle);
      if(typeof preview.setHeightFast==='function')preview.setHeightFast(val);
      else if(typeof preview.actor?.setHeightFast==='function'){preview.actor.setHeightFast(val);preview.style=curStyle;preview.render();}
      else if(preview.actor?.root){preview.actor.style=curStyle;preview.style=curStyle;preview.actor.root.scale.set(sx,sy,sz);preview.render();}
      else preview.setStyle?.(curStyle);
    };

    // 3 组紧凑子分页：外貌 / 服饰配饰 / 翅翼
    const tabLabels=['外貌','服饰配饰','翅翼'];
    const subTabRow=node('div','','row styleTabs');
    subTabRow.setAttribute('role','tablist');
    const panes=[node('div','','stylePane'),node('div','','stylePane'),node('div','','stylePane')];
    panes.forEach((pane,idx)=>{pane.dataset.travelerPane=String(idx);pane.hidden=idx!==activeTab;});
    const setTab=idx=>{
      this._travelerTab=idx;
      [...subTabRow.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===idx)));
      panes.forEach((pane,i)=>{pane.hidden=i!==idx;});
      if(idx===2)ensureWingsPreview();
    };
    tabLabels.forEach((label,idx)=>{
      const b=button(label,()=>setTab(idx),'',subTabRow);
      b.dataset.travelerTab=String(idx);
      b.setAttribute('aria-pressed',String(idx===activeTab));
    });

    const addStyleTabs=(parent,label,names,current,onPick,key,colsCls='')=>{
      const t=node('h2',label,'compact',parent);
      const cls='row styleRow'+(colsCls?' '+colsCls:'');
      const row=node('div','',cls,parent);
      row.dataset.styleField=key;
      let active=current;
      names.forEach((name,idx)=>{
        const b=button(name,()=>{
          if(idx===active){
            if(key==='wg'||key==='wgc')ensureWingsPreview();
            return;
          }
          active=idx;
          for(const item of row.children)item.setAttribute('aria-pressed',item===b?'true':'false');
          onPick(idx);
        },'',row);
        b.dataset.value=String(idx);
        b.setAttribute('aria-pressed',idx===active?'true':'false');
      });
      return row;
    };

    // ---- Tab 0: 外貌（默认打开，含 .styleSection/.styleSlider/.styleRow）----
    const paneLook=panes[0];
    for(const [field,label] of [['hair','发型'],['skin','肤色'],['outfit','衣着']]){
      const title=node('h2',label,'compact',paneLook);
      const row=node('div','','row lookRow'+(field==='skin'?' tones':''),paneLook);
      let curVal=f.look[field];
      looks[field].forEach((name,n)=>{
        const b=button(name,()=>{
          if(n===curVal)return;
          curVal=n;
          for(const item of row.children)item.setAttribute('aria-pressed',item===b?'true':'false');
          choose(field,n);
        },'',row);
        b.setAttribute('aria-pressed',n===curVal?'true':'false');
      });
    }
    const styleSec=node('div','','styleSection',paneLook);
    const styleHead=node('h2','细部风貌（本机保存）','compact',styleSec);
    styleHead.dataset.section='travelerStyle';
    const hWrap=node('label','','mixer styleSlider',styleSec);
    node('span','身高比例','',hWrap);
    const hInput=node('input','','',hWrap);
    hInput.type='range';hInput.min='90';hInput.max='112';hInput.step='1';
    hInput.value=String(curStyle.h??100);
    hInput.setAttribute('aria-label','身高比例');
    hInput.dataset.styleField='h';
    const hOut=node('output',(curStyle.h??100)+'%','',hWrap);
    const commitHeight=()=>{
      const val=Number(hInput.value)||100;
      curStyle=normalizeTravelerStyle({...curStyle,h:val});
      f.applyStyle?.(curStyle);
      preview.setStyle?.(curStyle);
      this.park.shadows?.();
      this.app.saveStyle?.(serializeTravelerStyle(curStyle));
    };
    hInput.oninput=()=>{
      const val=Number(hInput.value)||100;
      hOut.textContent=val+'%';
      applyHeightFast(val);
      clearTimeout(this._heightCommitTimer);
      this._heightCommitFn=()=>this.app.saveStyle?.(serializeTravelerStyle(curStyle));
      this._heightCommitTimer=setTimeout(()=>{
        this._heightCommitTimer=0;
        const fn=this._heightCommitFn;this._heightCommitFn=null;
        fn?.();
      },180);
    };
    hInput.onchange=()=>{
      clearTimeout(this._heightCommitTimer);
      this._heightCommitTimer=0;this._heightCommitFn=null;
      hOut.textContent=(Number(hInput.value)||100)+'%';
      commitHeight();
    };
    addStyleTabs(styleSec,'体型轮廓',STYLE_OPTIONS.build,curStyle.b??1,n=>updateStyle({b:n}),'b');
    addStyleTabs(styleSec,'脸型神态',STYLE_OPTIONS.face,curStyle.f??1,n=>updateStyle({f:n}),'f');
    addStyleTabs(styleSec,'进阶发型',STYLE_OPTIONS.hairVariant,curStyle.hr??0,n=>updateStyle({hr:n}),'hr');

    // ---- Tab 1: 服饰配饰（4 项行使用 .cols4 消除孤儿按钮）----
    const paneOutfit=panes[1];
    const outfitSec=node('div','','styleSection',paneOutfit);
    addStyleTabs(outfitSec,'服饰风格',STYLE_OPTIONS.outfitStyle,curStyle.os??0,n=>updateStyle({os:n}),'os','cols4');
    addStyleTabs(outfitSec,'帽饰',STYLE_OPTIONS.hat,curStyle.ht??0,n=>updateStyle({ht:n}),'ht','cols4');
    node('h2','随身配饰','compact',outfitSec);
    const accRow=node('div','','row styleRow',outfitSec);
    for(const [k,label] of [['sc','围巾'],['cl','披风'],['bp','旅人行囊']]){
      let on=!!curStyle[k];
      const b=button(label,()=>{
        on=!on;
        b.setAttribute('aria-pressed',String(on));
        updateStyle({[k]:on?1:0});
      },'',accRow);
      b.dataset.styleField=k;
      b.setAttribute('aria-pressed',String(on));
    }
    addStyleTabs(outfitSec,'围巾配色',STYLE_OPTIONS.scarfColor,curStyle.scc??0,n=>updateStyle({scc:n}),'scc');

    // ---- Tab 2: 翅翼与视角（点击翅翼/色调自动在预览中展翼）----
    const paneWings=panes[2];
    const wingSec=node('div','','styleSection',paneWings);
    addStyleTabs(wingSec,'翅翼样式',STYLE_OPTIONS.wingType,curStyle.wg??0,n=>updateStyle({wg:n},{unfoldWings:true}),'wg','cols4');
    addStyleTabs(wingSec,'翅翼色调',STYLE_OPTIONS.wingColor,curStyle.wgc??0,n=>updateStyle({wgc:n},{unfoldWings:true}),'wgc');
    node('h2','翼迹光色','compact',wingSec);
    const d=this.park.delight;
    const trailRow=node('div','','row',wingSec);
    wingStyles.forEach(st=>{
      const unlocked=d.isStyleUnlocked(st);
      const req=st.needPlaces?st.needPlaces+'秘境':st.need+'拾遗';
      const b=button(unlocked?st.name:st.name+' ('+req+')',()=>{
        if(!unlocked)return;
        d.setStyle(st.id);
        for(const item of trailRow.children)item.setAttribute('aria-pressed',item===b?'true':'false');
      },'',trailRow);
      b.disabled=!unlocked;
      b.setAttribute('aria-pressed',d.styleSpec().id===st.id?'true':'false');
    });
    node('h2','林间视角','compact',wingSec);
    const viewRow=node('div','','row styleRow cols2',wingSec);
    let viewCur=f.first?1:0;
    ['第三人称','第一人称'].forEach((label,idx)=>{
      const b=button(label,()=>{
        if(idx===viewCur)return;
        viewCur=idx;
        for(const item of viewRow.children)item.setAttribute('aria-pressed',item===b?'true':'false');
        f.first=!!idx;this.park.lastStill=null;this.app.saveLook();
      },'',viewRow);
      b.setAttribute('aria-pressed',String(idx===viewCur));
    });

    if(activeTab===2)ensureWingsPreview();

    button('还原默认细部风貌',()=>{
      clearTimeout(this._heightCommitTimer);
      this._heightCommitTimer=0;this._heightCommitFn=null;
      curStyle=normalizeTravelerStyle(DEFAULT_TRAVELER_STYLE);
      f.applyStyle?.(curStyle);
      preview.setStyle?.(curStyle);
      this.app.saveStyle?.(null);
      this.traveler(this._travelerTab);
    },'minor').dataset.action='reset-style';
    p(f.earned?'已收齐金叶 · 星光翼迹已点亮':'已自动保存 · V 切换视角，进屋后暂用第一人称','lookHint');
    const actions=node('div','','lookActions');
    button('完成',()=>this.close(),'minor',actions);
    if(!this.park.indoor&&!f.active)button('展翼起飞',()=>{this.close();f.launch();},'action',actions);
  }
  cinematic(){return this.cinematics();}
  cinematics(){
    this.show('自动运镜与飞行','cinematics');
    const park=this.park,f=park.flight;
    heading('7 条自动运镜路线（含山海全景巡游）');
    p('免操作静静欣赏山谷、林径与十大开放世界山海风光；按任意键、拖动鼠标、Esc 或休息结束均可随时停止。减少动态下切换为柔和定格景别。');
    const activeRoute=f.getCinematicState?.().routeId||null;
    const cineList=node('div','','cinematicList');
    for(const route of ALL_CINEMATIC_ROUTES){
      const isActive=activeRoute===route.id;
      const item=link(route.label+(isActive?' · 进行中':''),route.desc+'（约 '+route.durationSec+' 秒）',()=>{
        this.close();
        park.startCinematic?.(route.id);
      },isActive?'yes':'cinema');
      item.dataset.cinematicRoute=route.id;
      cineList.append(item);
    }
    if(activeRoute){
      button('停止当前自动运镜',()=>{park.stopCinematic?.('manual');this.cinematics();},'minor');
    }
    heading('5 种飞行模式');
    const curMode=park.getFlightMode?.()||'free';
    const modeRow=node('div','','row flightModeRow');
    for(const m of FLIGHT_MODES){
      const b=button(m.fullName,()=>{
        park.setFlightMode?.(m.id);
        for(const item of modeRow.children)item.setAttribute('aria-pressed',item===b?'true':'false');
      },'',modeRow);
      b.dataset.flightMode=m.id;
      b.title=m.desc;
      b.setAttribute('aria-pressed',String(curMode===m.id));
    }
    p('起飞后也可在底部飞行模式条点选或按 [ / ]（飞行中亦可按 X）切换「自由 / 滑翔 / 御风 / 御剑 / 巡游」，按 P 快捷开关巡游。御剑模式脚踏青玉流金飞剑，御风模式可乘山谷上升暖气流柱扶摇直上。');
    heading('7 种林间互动动作');
    const emoteRow=node('div','','row emotePanelRow');
    const activeEmote=park.getEmoteState?.().id||null;
    for(const id of EMOTE_IDS){
      const meta=EMOTE_META[id];
      const b=button(meta.label,()=>{
        this.close();
        park.triggerEmote?.(id);
      },'',emoteRow);
      b.dataset.emote=id;
      b.setAttribute('aria-pressed',String(activeEmote===id));
    }
    p('在底部模式栏点击「动作」或按 X 即可快捷展开 7 种林间互动动作（简洁与完整界面均可一键触达），任意移动键或 Esc 即刻打断，不改变工时与树数。');
    const acts=node('div','','lookActions');
    button('完成',()=>this.close(),'minor',acts);
    if(!park.indoor&&!f.active)button('展翼起飞',()=>{this.close();f.launch();},'action',acts);
  }
  sounds(){
    this.show('环境音');
    const a=this.app.audio,app=this.app;
    const top=node('div','','split');
    node('b','林间环境音','',top);
    const power=button(a.enabled?'已开启':'开启声音',async()=>{
      power.disabled=true;
      const ok=await app.sound(!a.enabled,a.volume);
      power.disabled=false;sync();
      if(!ok)error.textContent='暂时无法播放。请确认本机播放设备可用后，再次开启。';
    },'minor',top);
    const error=node('small','','soundError');
    const sync=()=>{
      power.textContent=a.enabled?'已开启':'开启声音';
      power.setAttribute('aria-pressed',String(a.enabled));
      power.title=a.enabled?'关闭环境音':'开启环境音';
      error.textContent=a.waiting?'点一下窗口即可播放。':'';
    };
    sync();
    const slider=(parent,label,n,input,done)=>{
      const row=node('label','','mixer',parent);
      node('span',label,'',row);
      const field=node('input','','',row);field.type='range';field.min=0;field.max=100;
      field.value=n;field.setAttribute('aria-label',label);
      const value=node('output',n+'%','',row);
      field.oninput=()=>{value.textContent=field.value+'%';input(+field.value);};
      field.onchange=done;
    };
    slider(content,'总音量',a.volume,v=>{a.volume=v;a.apply();},()=>app.saveSound());
    heading('声音场景');
    const presets=tabs(soundscapes.map(s=>s.name),app.preset,i=>{
      app.preset=i;app.mix();app.saveSound();rebuild();
    });
    presets.classList.add('soundBtn');
    const text=node('p');
    const details=node('details','','layers');node('summary','分轨调节','',details);
    const group=node('div','','',details);
    const rebuild=()=>{
      const levels=app.mixes[app.preset];
      text.textContent=soundscapes[app.preset].info;
      group.replaceChildren();
      ['树叶与风','鸟鸣虫声','溪流湖水','炉火','细雨','轻琴'].forEach((name,j)=>{
        slider(group,name,levels[j],v=>{levels[j]=v;app.mix();},()=>app.saveSound());
      });
      button('还原这组声音',()=>{
        app.mixes[app.preset]=[...soundscapes[app.preset].levels];
        app.mix();app.saveSound();rebuild();
      },'minor',group);
    };
    rebuild();
    p('各组音量单独记忆。最小化时静音，不改变系统音量或到时铃声。录音来源见「漫步说明」。','audioHint');
    button('完成',()=>this.close(),'action');
  }
  help(){
    this.show('漫步说明','help');
    heading('休息时，去哪里坐坐？');
    p('点「窗边静赏」收起工具，保留休息时钟。点「继续探索」或按 Esc 就能回来。绘卷上的数字可以展开，逐个选择附近地点。');
    p('树牌上可记住一棵树，也能打开同日纪念庭院。回看时选择项目与时间范围，路面的双叶代表共同培育。用「对照上周」查看七天前的树龄，书签保存在本机。');
    p('点「木屋」或按 B 进屋，可以在窗边看景、布置书房，或翻开桌面手账。点「书院」到竹林，打开书桌就能遮住下句试背。窄窗会把这两个入口收进「更多」。');
    p('在「伙伴」里呼唤小猫或翻看自然笔记。「漫游」可以划船、近看锦鲤或骑车，冬天结冰时请改走陆路。用界面上的靠岸、收竿或下车按钮结束活动。');
    p('想静静看风景就按 H 隐藏界面，再按一次恢复。休息倒计时独立运行，换景和游玩都不会增加工时。');
    heading('展翼飞行与自动运镜');
    p('在林间按 F 起飞或降落，按 V 切换第一和第三人称。支持 5 种飞行模式（自由 / 滑翔 / 御风 / 御剑 / 巡游）：WASD 移动，拖动转向，Shift 加速，空格爬升，C 下降，[ / ]（或飞行中按 X）循环切换飞行模式，松开按键稳态悬停；从悬崖或云端平台边缘跃下自动展翼或御剑，低空掠水会漾起尾浪，靠近白鹤群可触发伴鹤齐飞。');
    p('P 切换自动巡游、O 切换俯瞰、U 切换斜俯视（P 与 O 可共存）。可在顶部「更多 → 运镜」开启 7 条免操作自动运镜路线（穿越晨雾 / 环绕世界树 / 沿河飞行 / 追逐落日 / 云海之旅 / 回顾本周工作林地 / 山海全景巡游），按任意键、单击画面、拖动鼠标或 Esc 随时停下。');
    p('按住鼠标右键拖动可环视旅人，双击空白处或移动即可复位。按 K 保存无界面纯留影，按 Shift+K 生成林间明信片；可在「光景」切换 4 档画质（极致省电 / 均衡 / 精美 / 电影）与 6 档天气（含「雨后」彩虹水洼），并在「旅人」按「外貌 / 服饰配饰 / 翅翼」自定义身高、体型、服饰风格、帽饰配饰与 4 种翅翼造型。');
    heading('开放世界十大区域、动作、绘卷、道具与秘境');
    p('按 M 或点击顶部「绘卷」与左下角小地图，即可打开《森时山谷绘卷》，纵览晨曦山谷、樱花湖畔、幽深竹海、金秋高原、雪山温泉、海滨小镇、萤火湿地、云上群岛、地下世界与古老遗迹十大开放区域，一键风铃传送至共 21 处秘境与地标（12 处原秘境 + 9 处开放世界风物地标：泡温泉赏雪、海滨栈桥看日落、湿地夜游观星、研读古迹石碑），还可按日期跳转并管理 3 处自定义「归途风铃」。');
    p('在底部模式栏点击「动作」按钮或按 X，即可在简洁与完整界面中一键展开 7 种林间互动动作（蹲察 / 草地坐 / 靠树读 / 喝茶 / 抚摸 / 拾叶 / 眺望），任意移动键或 Esc 即刻打断。');
    p('步行时点底部「行囊」，飞行时入口移到顶部。在「光景」选择「完整界面」可以常驻道具栏。数字键 1 至 6 依次为提灯、罗盘、观景镜、陶笛、纸飞机和茶席。落地后可以吹陶笛，按 Esc 或 4 收起。');
    p('入口处是最近种的树。沿小路向前就能走过过去的日子，点击带编号的树牌可回看当天记录，带 ★ 号的是奇遇稀有树。');
    heading('这一周林径、休息视角与木屋陈列');
    p('点顶部地点栏打开「种树日历」，在「这一周长出的林径」中可按今天、本周、近七日与自选日期范围回顾专注与树数（未满一棵的专注日会温和标注），还可开启「漫游本周林径」沿真实树影慢行，任意移动键、拖动或 Esc 随时停止。');
    p('在「光景」可调节 6 档天气氛围（随季 / 晴朗 / 薄雾 / 轻雨 / 飘雪 / 雨后，雨后可见彩虹与湿润水洼，进木屋窗内干爽避雨雪且可隔窗观雨雪，减少动态保持静谧），把心仪机位「设为喜欢的视角」以便本机一键前往或移除，并可按需开启默认关闭的「自然观察」或开关「虹桥滑翔」。');
    p('走进木屋后，东墙的「木屋实体纪念架」会按四季安放已拾取的 12 件自然信物，空木格静静留白；靠近按 E 或单击即可细看每件信物与诗句。');
    for(const [a,b] of [
      ['W A S D','前后左右移动'],['拖动鼠标','转头和抬头（右键环视旅人，双击复位）'],['方向键 / R / T','前后移动、左右转身、抬头或低头'],
      ['F','展翼起飞或平稳降落'],['V','切换第一 / 第三人称视角'],
      ['空格 / C','飞行中爬升 / 下降'],['P / O / U','飞行中切换巡游 / 俯瞰 / 斜俯视（P 与 O 可共存）'],
      ['[ / ] 或 飞行中 X','循环切换 5 种飞行模式（自由 / 滑翔 / 御风 / 御剑 / 巡游）'],
      ['X','展开或收起 7 种林间互动动作（陶笛演奏中为商音）'],
      ['M','打开《森时山谷绘卷》大地图与风铃传送'],['1～6','提灯 / 罗盘 / 观景镜 / 陶笛 / 纸飞机 / 随地茶席'],
      ['Z X C V B','拿出陶笛吹奏五音（按 Esc 或 4 收起并恢复 V / B）'],['Shift + 移动','快走或飞行加速'],
      ['N',L('切换奔跑或飞行加速。长按底部加速按钮前进，左右拖动转向。','Toggle fast movement. Hold Run or Boost to move forward and drag to steer.')],
      ['E 或单击','查看树牌、木屋纪念架、敲古钟、奏水晶、拾信物或静坐'],
      ['Q','轻晃树枝落花叶 / 溪湖边打水漂'],['L','黄昏与夜晚放河灯 / 孔明灯'],
      ['K / Shift+K','无界面留影 / 可选字段林间明信片'],
      ['B','进木屋或返回林间原处'],['G','成长收藏、十大区域 21 处秘境地标与拾遗册'],['Home','回到入口'],['H','净景隐藏或显示界面'],
      ['F11','进入或退出全屏'],['Esc','停止运镜或漫游、收起陶笛、关闭面板或退出漫步']
    ]){
      const row=node('div','','detail');node('b',a,'',row);node('span',b,'',row);
    }
    heading('休息时来林地坐坐');
    p('在森时的休息设置中选择自动漫步或静坐。漫步与探索不改动工时与树数，主计时照常运行，休息到点后会回到原来的提醒。');
    p('按下移动键可随时离开静坐、自动漫步或林径漫游。鼠标只在拖动时转向。');
    link('第三方组件说明','Three.js · Microsoft WebView2',()=>{
      this.show('第三方组件说明');this.pending={kind:'credits',back:()=>this.help()};
      this.app.send('credits');
    });
  }
  receive(data){
    const r=this.pending;
    if(!r||!this.open)return;
    if(data.kind==='missing'){
      this.pending=null;content.replaceChildren();p('这条记录已发生变化，请重新选择。');return;
    }
    if(data.kind!==r.kind)return;
    if(data.kind==='credits'){this.book(data,r.back);return;}
    if(this.app.preview||data.revision!==this.data.revision)return;
    if(r.kind==='tree'&&r.index===data.index)this.card(data);
    else if(r.kind==='shelf')this.books(data,r.tab);
    else if(r.kind==='book'&&r.section===data.section&&r.key===data.key)this.book(data,r.back);
  }
  interact(action){
    if(!action)return;
    if(this.app.replayCtrl?.isReplay&&!['tree','day','carry-pot'].includes(action.type))return;
    switch(action.type){
      case 'future':return this.app.gardenAction?.(action);
      case 'joy-stele':{
        this.show(L('乐是心之本体','Joy and the heart'),'bamboo-reading');
        p(L(JOY_SOURCE,'Wang Yangming · Instructions for Practical Living, II · Reply to Lu Yuanjing'),'caption');
        for(let i=0;i<JOY_LINES.length;i++){
          p(JOY_LINES[i],'sageBambooText').lang='zh-CN';
          if(english())p(JOY_EN[i],'sageBambooGloss');
        }
        button(L('回到竹林','Return to the grove'),()=>this.close(),'action');
        break;
      }
      case 'tree':this.tree(action.id);break;
      case 'day':this.day(action.day);break;
      case 'carry-pot':this.park.events.notice?.(action.title||'全林下一棵树积累中');break;
      case 'hut':case 'library':this.park.enter(action.type);break;
      case 'sit':this.park.setMode('sit',true);break;
      case 'outside':this.park.leave(false);break;
      case 'fire':case 'window':case 'west':case 'sofa':this.park.seat(action.type);break;
      case 'goals':this.goals();break;
      case 'cat':{
        const p=this.park,h=dwellings[action.room||'hut'];
        p.catPets++;p.catUntil=p.elapsed+7;
        if(h)p.delight.burst(h.x-1.49,h.y+.92,h.z-1.05,'#ffd882',14,{spread:.55,up:.95,gravity:.18,life:1.6,size:38,additive:true});
        p.events.sfx?.('purr',p.catPets);
        p.events.notice?.(catResponses[(p.catPets-1)%catResponses.length]);
        break;
      }
      case 'stoke':{
        const p=this.park,h=dwellings[action.room||'hut'];
        p.fireBoostUntil=p.elapsed+9;p.catUntil=Math.max(p.catUntil,p.elapsed+5);
        if(h)p.delight.burst(h.x,h.y+.95,h.z-2.75,'#ff9a3c',24,{spread:.7,up:1.9,gravity:.45,life:1.8,size:38,additive:true});
        p.events.sfx?.('ember',0);
        p.events.notice?.('添了一根松木柴，炉火噼啪旺了起来');
        break;
      }
      case 'tea':{
        const p=this.park;
        p.teaSteamUntil=p.elapsed+7;
        const msg=teaFortunes[p.delight.teaIndex++%teaFortunes.length];
        p.events.sfx?.('note',3);
        p.events.notice?.(msg);
        break;
      }
      case 'chime':{
        action.state.ring=1;
        this.park.events.sfx?.('chime',0);
        this.park.events.notice?.('铜风铃随风轻晃，发出清脆的铃音');
        break;
      }
      case 'rabbit':{
        const p=this.park;
        action.state.joyUntil=p.time.value+2.6;
        p.delight.burst(action.state.pos.x,action.state.pos.y+.2,action.state.pos.z,'#ffe9a8',14,{spread:.9,up:1.2,gravity:1.4,life:1.4,size:34});
        p.events.sfx?.('note',5);
        p.events.notice?.('小白兔竖起耳朵原地转了一圈，蹦蹦跳跳地跑开了');
        break;
      }
      case 'deer':{
        const p=this.park;
        action.state.greetUntil=p.time.value+4.2;
        p.delight.burst(action.state.pos.x,action.state.pos.y+.4,action.state.pos.z,'#ffe5a1',16,{spread:.8,up:1.0,gravity:.4,life:1.8,size:40,additive:true});
        p.events.sfx?.('chime',1);
        p.events.notice?.('林缘的梅花鹿抬起头，向你轻轻点了一下鹿角');
        break;
      }
      case 'keepsake':this.park.delight.collectKeepsake(action.id);break;
      case 'visit-place':this.park.visit(action.place);break;
      case 'seat-place':this.park.seatAtPlace(action.place);break;
      case 'telescope':this.park.enterTelescope();break;
      case 'guqin':{
        const p=this.park,pt=action.point;
        if(pt)p.delight.burst(pt.x,pt.y,pt.z,'#c8f2dc',16,{spread:.8,up:1.0,gravity:.22,life:1.8,size:36,additive:true});
        p.events.sfx?.('guqin',Math.floor(p.elapsed));
        p.events.notice?.('轻拨亭中古琴，清越琴声顺着山风漫过山谷');
        break;
      }
      case 'sundial':{
        const p=this.park,now=new Date(),h=now.getHours(),m=String(now.getMinutes()).padStart(2,'0');
        const shichen=['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'][Math.floor(((h+1)%24)/2)];
        const line=sundialLines[p.sanctuaries.sundialIndex++%sundialLines.length];
        p.events.sfx?.('chime',0);
        p.events.notice?.(shichen+'时 '+h+':'+m+' · '+line);
        break;
      }
      case 'campstoke':{
        const p=this.park,pt=action.point;
        p.campBoostUntil=p.elapsed+10;
        if(pt)p.delight.burst(pt.x,pt.y,pt.z,'#ff9b3d',26,{spread:.85,up:2.0,gravity:.45,life:1.9,size:40,additive:true});
        p.events.sfx?.('ember',0);
        p.events.notice?.('往营地篝火添了一根干松柴，火光暖烘烘地蹿高了');
        break;
      }
      case 'guitar':{
        const p=this.park,pt=action.point;
        if(pt)p.delight.burst(pt.x,pt.y,pt.z,'#ffe29a',16,{spread:.75,up:.95,gravity:.2,life:1.7,size:34,additive:true});
        p.events.sfx?.('guitar',Math.floor(p.elapsed));
        p.events.notice?.('轻拨营地木吉他，几声温和和弦在松林间散开');
        break;
      }
      case 'wish':this.park.sanctuaries.hangWish(action.state);break;
      case 'shishi':{
        const p=this.park;
        action.state.trigger=p.time.value;action.state.knocked=false;
        p.delight.burst(18.65,terrain(18.65,-49.45,p.total)+.65,-49.45,'#c8f4ff',12,{spread:.6,up:.9,gravity:2.4,life:.9,size:30});
        p.events.notice?.('清泉注满竹筒，轻叩石钵发出一声空灵回响');
        break;
      }
      case 'skytree':this.park.sanctuaries.shakeSkyTree();break;
      case 'open-map':this.app.worldMap?.show();break;
      case 'updraft':{
        const p=this.park,u=action.def;
        p.flight.launchUpdraft(u?.targetAlt||(u?.topY?Math.min(u.topY-6,42):30));
        p.delight.burst(p.x,p.y,p.z,'#a6fce8',32,{spread:1.8,up:3.8,gravity:-.4,life:2.4,size:52,additive:true});
        p.events.sfx?.('updraft',0);
        p.events.notice?.('乘上「'+(u?.name||'翠风气旋')+'」，借清风扶摇直上云端');
        break;
      }
      case 'windmill':this.park.sanctuaries.toggleWindmill(action.state);break;
      case 'mirrorchime':this.park.sanctuaries.chimeMirror(action.state);break;
      case 'crystal':this.park.sanctuaries.resonateCrystal(action.state);break;
      case 'bell':this.park.sanctuaries.ringBell(action.state);break;
      case 'worldtree':this.park.sanctuaries.awakenWorldTree(action.state);break;
      case 'celestialbell':this.park.sanctuaries.ringCelestialBell();break;
      case 'bridge-glide':if(this.park.bridgeGlideEnabled!==false)this.park.flight.startBridgeGlide(action.target);break;
      case 'keepsake-shelf':this.keepsakeShelf();break;
      case 'picnic-sit':this.park.props.sitOnPicnic();break;
      case 'calendar':this.atlas();break;
      case 'diary':case 'report':case 'shelf':this.shelf(action.type);break;
      case 'lake':this.go('lake');this.park.setMode('sit');break;
      case 'home':this.go('home');break;
      default:
        this.park.regions?.interact?.(action);
        break;
    }
  }
}
