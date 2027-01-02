// SPDX-License-Identifier: MPL-2.0
// 只在手动开启时观测。原生 GPU 查询异步回收，WebGL 不可用时不以 CPU 时间代替。
import {L} from './walklang.js';

export class GardenDiagnostics {
  constructor(renderer,overlay=false){
    this.r=renderer;this.gl=renderer.getContext();this.pending=[];this.samples=[];this.revert=[];
    this.ext=this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.invalid=0;this.dropped=0;this.last=0;this.idle=0;this.skip=0;
    this.overlay=overlay?document.createElement('output'):null;
    if(overlay){
      this.overlay.className='fgMeter';this.overlay.setAttribute('aria-live','off');
      this.overlay.setAttribute('data-preserve-text','');document.body.append(this.overlay);
    }
    const hook=(object,key,wrap)=>{
      const old=object[key],had=Object.hasOwn(object,key);
      if(typeof old!=='function')return;
      try{
        const replacement=wrap(old);
        object[key]=replacement;
        this.revert.push(()=>{if(object[key]===replacement){if(had)object[key]=old;else delete object[key];}});
      }catch{/* 某些图形驱动不允许给实例绑定方法，仍保留其余阶段。 */}
    };
    hook(renderer,'renderBufferDirect',old=>(...args)=>{
      const row=this.sample;
      if(!row)return old.apply(renderer,args);
      row.draws++;
      const object=args[4],m=args[3];
      const sea=object?.name==='OpenWorldOcean'||object?.name==='FutureSea';
      const halo=object?.isPoints&&m?.transparent;
      if(!sea&&!halo)return old.apply(renderer,args);
      const t=performance.now();
      try{return old.apply(renderer,args);}
      finally{
        row[sea?'seaCalls':'pointsCalls']++;
        row[sea?'seaMs':'pointsMs']+=performance.now()-t;
      }
    });
    hook(renderer.shadowMap,'render',old=>(...args)=>{
      const t=performance.now();
      try{return old.apply(renderer.shadowMap,args);}
      finally{if(this.sample)this.sample.shadowMs+=performance.now()-t;}
    });
    for(const key of ['texImage2D','texSubImage2D','texStorage2D','compressedTexSubImage2D']){
      hook(this.gl,key,old=>(...args)=>{
        const t=performance.now();
        try{return old.apply(this.gl,args);}
        finally{if(this.sample){this.sample.textureMs+=performance.now()-t;this.sample.textureUpdates++;}}
      });
    }
    hook(this.gl,'bufferSubData',old=>(...args)=>{
      if(this.sample&&args[0]===this.gl.ELEMENT_ARRAY_BUFFER){
        this.sample.allIndexUploadBytes+=(args[4]??args[2].length)*(args[2].BYTES_PER_ELEMENT||1);
      }
      return old.apply(this.gl,args);
    });
    this.r.userData??={};this.r.userData.gardenDiagnostic=this;
  }
  clear(disjoint=false){
    for(const {q,row} of this.pending){
      this.gl.deleteQuery(q);row.gpuState=disjoint?'disjoint':'canceled';
      if(disjoint)this.invalid++;
    }
    this.pending.length=0;
  }
  poll(){
    const gl=this.gl,ext=this.ext;
    if(!ext||!this.pending.length)return;
    if(gl.isContextLost()||gl.getParameter(ext.GPU_DISJOINT_EXT)){this.clear(true);return;}
    while(this.pending.length&&gl.getQueryParameter(this.pending[0].q,gl.QUERY_RESULT_AVAILABLE)){
      const {q,row}=this.pending.shift();
      row.gpuMs=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
      row.gpuState='valid';gl.deleteQuery(q);
    }
  }
  pacing(render,gap){
    if(!render){this.idle+=Math.max(0,gap);this.skip++;}
  }
  begin(meta,t,phase='world'){
    this.poll();
    const gl=this.gl,ext=this.ext;
    const interval=this.last?t-this.last:0,target=Number.isFinite(meta?.targetIntervalMs)?meta.targetIntervalMs:0;
    this.last=t;
    this.sample={phase,at:t,interval,target,over:target?Math.max(0,interval-target):0,
      throttleMs:this.idle,skips:this.skip,updateMs:0,clipMs:0,shadowMs:0,reflectionMs:0,submitMs:0,
      seaMs:0,pointsMs:0,draws:0,seaCalls:0,pointsCalls:0,textureUpdates:0,textureMs:0,
      near:false,shadow:false,indices:0,indexBytes:0,hits:0,allIndexUploadBytes:0,
      gpuMs:null,gpuState:ext?'skipped':'unsupported'};
    this.idle=this.skip=0;
    if(!ext)return;
    if(this.pending.length>=12||gl.isContextLost()||gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){this.dropped++;return;}
    const q=gl.createQuery();if(!q)return;
    gl.beginQuery(ext.TIME_ELAPSED_EXT,q);this.active=q;this.sample.gpuState='pending';
  }
  clip(ms,bytes,writes,hits,near,shadow){
    const s=this.sample;
    s.clipMs+=ms;s.indexBytes+=bytes;s.indices+=writes;s.hits+=hits;
    s.near ||= near;s.shadow ||= shadow;
  }
  end(){
    const row=this.sample;if(!row)return;
    if(this.active){
      this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
      this.pending.push({q:this.active,row});this.active=null;
    }
    row.cpuMs=performance.now()-row.at;
    row.width=this.r.domElement.width;row.height=this.r.domElement.height;
    if(this.samples.length>=180)this.samples.shift();
    this.samples.push(row);this.sample=null;
    if(this.overlay&&row.at>=(this.redraw||0)){
      this.redraw=row.at+500;
      const rows=this.samples.slice(-60),p95=key=>{
        const a=rows.map(r=>r[key]).filter(Number.isFinite).sort((a,b)=>a-b);
        return a.length?a[Math.ceil(a.length*.95)-1].toFixed(1):'—';
      };
      const kb=rows.reduce((s,r)=>s+r.indexBytes,0)/1024;
      this.overlay.textContent=[
        L('绘制取样','Render samples')+' · '+row.width+' × '+row.height+'   '+(row.target?Math.round(1000/row.target)+' fps':''),
        L('帧间隔','Interval')+' P95 '+p95('interval')+' ms  ·  GPU '+p95('gpuMs')+' ms',
        'JS '+p95('cpuMs')+'  ·  '+L('阴影','Shadows')+' '+p95('shadowMs')+'  ·  '+L('反射','Mirror')+' '+p95('reflectionMs')+' ms',
        L('分区','Cull')+' '+p95('clipMs')+' ms   '+L('索引','Index')+' '+kb.toFixed(0)+' KiB / '+rows.length+L(' 帧',' frames'),
        L('水面','Sea')+' '+row.seaCalls+'  ·  '+L('光点','Points')+' '+row.pointsCalls+'  ·  '+L('绘制','Calls')+' '+row.draws,
        'Ctrl + Shift + G  '+L('关闭','Close')
      ].join('\n');
    }
  }
  summary(){return {samples:this.samples.length,latest:this.samples.at(-1)||null,asyncTimer:!!this.ext,invalid:this.invalid,dropped:this.dropped};}
  dispose(){
    if(this.active)this.end();
    this.clear();
    for(const undo of this.revert)undo();
    if(this.r.userData.gardenDiagnostic===this)delete this.r.userData.gardenDiagnostic;
    this.samples.length=0;this.overlay?.remove();this.overlay=null;
  }
}
