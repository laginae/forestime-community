// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {windowVista} from './cabin.js';
import {buildFootShadeMat} from './wildlife.js';
import {crystalDust} from './realms.js';
import {gardenLight} from './futureart.js';
import {veilMaterial} from './landscape.js';
// 每次换景，在建模期间准备少量首见材质。持续飞行时每帧至多追加一个新程序。
// 仅在支持并行编译的设备上启用。贴图预备仅限首批景点的静态画布。
export class AirMaterials {
  constructor(){
    this.enabled=null;
    this.scans=this.ready=this.compiled=this.ignored=this.underLoad=0;
    this.ms=this.maxMs=0;
    this.metadata=[];
    this.indexed=new WeakSet();
    this.indexCount=this.indexMaxMs=this.stalePrograms=0;
    this.reset();
  }
  clearPasses(){
    if(!this.passes)return;
    for(const o of this.passes.children){
      if(o.isInstancedMesh)o.dispose();
      if(!o.userData.borrowed)o.material.dispose();
      o.geometry.dispose();
    }
    this.passes=null;this.arrival=null;this.primePending=false;
  }
  // 同一场景只保留首见光束与苗圃远景的编译引用，不挂入世界，也不上传顶点。
  prime(p,profile){
    this.clearPasses();
    const r=p.renderer;
    if(p.soft||p.quality<2||p.streamOptions.legacyWarm||!r.compile||!r.properties?.has||
       !r.extensions?.has?.('KHR_parallel_shader_compile'))return;
    try{
      const group=this.passes=new T.Group();
      const add=(material,attrs)=>{
        const g=new T.BufferGeometry();
        for(const [key,n] of Object.entries(attrs))g.setAttribute(key,new T.BufferAttribute(new Float32Array(0),n));
        group.add(new T.Mesh(g,material));
      };
      if(p.garden.enabled)add(new T.MeshLambertMaterial({vertexColors:true}),{position:3,color:3,normal:3,sway:1});
      if(p.garden.enabled)group.add(new T.Points(new T.BufferGeometry(),gardenLight(p.light===4)));
      if(!p.streamOptions.legacyAir)group.add(new T.Points(new T.BufferGeometry(),crystalDust(p)));
      // 从外圈落回入口时，旧地块可能已被释放。只保留地面首帧用到的
      // 窗光、灯罩和足影程序。植被材质由 VegetationLayer 持有，仅借用。
      if(!p.streamOptions.legacyAir){
        for(const fog of [false,true])add(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog}),{position:3,color:3});
        add(windowVista({light:p.light,night:p.light===4,snow:p.season===4}),{position:3,uv:2});
        add(buildFootShadeMat(),{position:3});
        if(p.vegetation?.mat){
          const shrub=new T.InstancedMesh(new T.BufferGeometry(),p.vegetation.mat,1);
          shrub.setColorAt(0,new T.Color(1,1,1));shrub.userData.borrowed=true;
          group.add(shrub);
        }
      }
      if(profile.sunbeams&&p.light!==4)add(veilMaterial(p),{position:3,uv:2});
      if(group.children.length){
        r.compile(group,p.camera,p.scene);
        this.primePending=true;
      }
    }catch{this.clearPasses();}
  }
  // 只保留北谷专用的无纹理粒子材质。原地块回收后再次折返也能命中同一程序。
  keepParticles(p,cell){
    if(!this.passes||cell.k!==4)return;
    const sprites=new T.Group();
    cell.group.traverse(o=>{
      if(!o.isPoints||!o.material?.isShaderMaterial||!o.geometry.attributes.aSeed)return;
      const proxy=new T.Points(new T.BufferGeometry(),o.material.clone());
      sprites.add(proxy);
    });
    if(sprites.children.length){
      try{p.renderer.compile(sprites,p.camera,p.scene);}
      finally{this.passes.add(...sprites.children.slice());}
    }
  }
  // 河面、风筝线和传送光点由各自场景持有。换景完成后借用其真实材质，
  // 只编译，不复制贴图或索取苗圃记录。水面代理用完即释放空几何。
  primeArrival(p){
    if(!this.primePending||!p.garden.enabled)return;
    const river=p._openWorld?.sharedMats?.river;
    const water=river&&new T.Mesh(new T.BufferGeometry(),river);
    const line=p.scene.getObjectByName('RegionAutumnRidge')?.children.find(o=>o.material?.isLineBasicMaterial);
    try{
      this.arrival=[water,line,p.delight?.warmFlightBurst?.()].filter(Boolean);
      for(const o of this.arrival)p.renderer.compile(o,p.camera,p.scene);
    }catch{this.arrival=null;}
    finally{water?.geometry.dispose();}
  }
  // 在新主题的首张图之前收回已经编译好的变体。此后走缓存，转头时不查驱动。
  // 若驱动未完成，保留预编译引用，后续仍由正常首绘处理。
  resolvePasses(p){
    if(!this.primePending)return;
    this.primePending=false;
    try{
      const props=p.renderer.properties;
      const resolve=object=>{
        if(!object.material||!props.has(object.material))return;
        const map=object.material.map;
        if(map?.isCanvasTexture&&!map.userData.shared)p.renderer.initTexture?.(map);
        const programs=props.get(object.material).programs;
        for(const program of programs?.values()||[]){
          if(this.indexed.has(program)||!program.usedTimes||!program.isReady?.())continue;
          program.getUniforms();program.getAttributes();
          this.indexed.add(program);
        }
      };
      for(const o of this.passes.children)resolve(o);
      if(this.arrival)for(const o of this.arrival)resolve(o);
      this.arrival=null;
      for(const cell of p.sanctuaries.north?.values()||[])cell.group.traverse(resolve);
    }catch{/* WebGL 恢复过程中由下一帧正常绘制接管。 */}
  }
  reset(){
    this.metadata.length=0;
    if(this.queue)this.queue.length=0;else this.queue=[];
    this.cursor=0;
    this.rig=null;
    this.again=0;
    this.warmedCells=-1;
  }
  collect(p,props){
    const variants=new Set(),shaders=[],regular=[],near=[],aerial=[],entering=[];
    // 折返时鹤群和林间宝石会先于主林径进入视野。只取每种效果的一个实例。
    const priority=!p.streamOptions.legacyWarm&&p.quality>=2;
    let crane=false,gem=false,veil=false;
    if(priority){
      const burst=p.delight?.warmFlightBurst?.();
      if(burst&&!this.hasProgram(props,burst.material)){
        variants.add(burst.material);aerial.push(burst);
      }
    }
    // 从外圈飞回主林径时，整行地块会一同进入可见范围。预热它们共用的
    // 漫反射材质与水镜程序，优先于当前航线以外的装饰。条目均为现有对象。
    if(!p.streamOptions.legacyWarm&&Math.abs(p.x)>65){
      for(const c of p._cellList)if(!c.group.visible)c.group.traverse(o=>{
        const m=o.material;
        if(!m||o.children.length||!m.visible||variants.has(m)||this.hasProgram(props,m))return;
        // 海岸飞向林径时，一整行地块会在同一帧出现。溪面、观星环和营火
        // 先交给驱动。与地块同时显示的火星、飞絮等粒子也跟随该批次准备。
        if(priority&&(o===c.water||o.userData?.airFirst||m.isMeshLambertMaterial&&o.geometry?.type==='TorusGeometry'||
           o.isPoints&&!o.frustumCulled&&m.isShaderMaterial&&!m.isRawShaderMaterial)){
          variants.add(m);entering.push(o);return;
        }
        if(!m.isMeshLambertMaterial&&o.name!=='MirrorWater')return;
        if(near.length>=18&&o.name!=='MirrorWater')return;
        variants.add(m);
        if(o.name==='MirrorWater')near.unshift(o);
        else near.push(o);
      });
    }
    // 飞行期间别为关闭的室内、天气和任务面板排队。沿途马上会出现的
    // 地块、风筝和气流仍走独立的预备通道，快速掉头也保留可见的背后区域。
    const scan=priority&&p.scene.traverseVisible?p.scene.traverseVisible:p.scene.traverse;
    scan.call(p.scene,o=>{
      const m=o.material;
      if(!m||o.children.length||Array.isArray(m)||!m.visible||variants.has(m)||
         !(o.isMesh||o.isPoints||o.isLine||o.isSprite)||this.hasProgram(props,m))return;
      if(priority&&p.flight.air>.35){
        if(!o.layers.test(p.camera.layers)&&!o.userData?.airFirst)return;
        for(let parent=o.parent;parent;parent=parent.parent){
          if(parent.name==='hut'||parent.name==='library')return;
        }
      }
      // 从海滨向林径折返时，风筝线与营火会先后从地平线进入视野。
      // 沿用原本每帧一个新程序的上限，提前排列这两种实际材质。
      if(priority&&(o.name==='WaterfallMistPlumes'||o.userData?.airFirst||
          m.isLineBasicMaterial&&o.parent?.name==='RegionAutumnRidge')){
        aerial.push(o);
      }else if(priority&&!veil&&m.isShaderMaterial&&m.customProgramCacheKey?.()==='landscape-light-veils-v1'){
        aerial.push(o);veil=true;
      }else if(m.isShaderMaterial){
        if(!m.isRawShaderMaterial)shaders.push(o);
      }else if(!p.streamOptions.legacyWarm&&p.quality>=2&&!crane&&m.isMeshLambertMaterial&&o.parent?.parent?.name==='Airscape'&&m.customProgramCacheKey?.()==='airscape-crane-flap-v1'){
        aerial.push(o);crane=true;
      }else if(!p.streamOptions.legacyWarm&&p.quality>=2&&!gem&&m.isMeshBasicMaterial&&o.parent?.parent?.name==='Delight'&&o.geometry?.type==='OctahedronGeometry'){
        aerial.push(o);gem=true;
      }else if(regular.length<96&&(m.isMeshLambertMaterial||m.isMeshBasicMaterial||m.isSpriteMaterial)){
        regular.push(o);
      }
      variants.add(m);
    });
    // 先准备水面、粒子等通常具有自定义顶点/片元程序的对象。
    shaders.sort((a,b)=>b.material.fragmentShader.length-a.material.fragmentShader.length);
    this.queue=entering.concat(aerial,near,shaders,regular);this.cursor=0;this.rig=p.rig;
    this.again=p.elapsed+1.5;
    this.warmedCells=p._cellGeneration;
    this.scans++;
  }
  hasProgram(props,m){
    return props.has(m)&&!!props.get(m).currentProgram;
  }
  remember(o,props){
    // 远离码头、钓台和自行车时，保留异步编译，不为不可见的休闲道具向驱动询问状态。
    for(let parent=o.parent;parent;parent=parent.parent){
      if(!parent.visible&&(parent.name==='LeisureWatercraftRoot'||parent.name==='LeisureAnglingRoot'||
         parent.name==='LeisureCyclingRoot'))return;
    }
    const m=o.material;
    // 非着色器特效的隐藏纯色装饰已在异步链接，不为它们强制读取驱动中的变量表。
    if(m.isMeshBasicMaterial&&!m.map&&!o.userData?.airFirst)return;
    if(this.metadata.length>=24||(!m.isShaderMaterial&&!m.isMeshLambertMaterial&&!m.isMeshBasicMaterial&&!m.isLineBasicMaterial)||!props.has(m))return;
    const program=props.get(m).currentProgram;
    // 与随包 Three.js 配合。内省接口不全时仅走 renderer.compile。
    if(!program || typeof program.isReady!=='function' || typeof program.getUniforms!=='function' ||
       typeof program.getAttributes!=='function' || this.indexed.has(program) ||
       this.metadata.some(item=>item.program===program))return;
    this.metadata.push({o,m,program,submitted:performance.now()});
  }
  warmMetadata(p,props,start){
    if(!this.metadata.length)return;
    const {o,m,program,submitted}=this.metadata[0];
    let owner=o;
    while(owner.parent)owner=owner.parent;
    if((owner!==p.scene&&!p._airPrep?.cell?.airShaders?.includes(o))||o.material!==m||!props.has(m)||props.get(m).currentProgram!==program||program.usedTimes===0){
      this.metadata.shift();this.stalePrograms++;return;
    }
    // 飞行中提交后先让驱动执行约两次刷新。起降保留即时查询，避免在落地后才就绪。
    if(p.flight.phase==='flying'&&start-submitted<34)return;
    if(!program.isReady())return;
    // 只对已确认链接成功的内置程序跳过同步读取完整诊断日志。自定义调试器、
    // 未链接程序和正式绘制照常走 Three 的诊断路径，异常也必须恢复开关。
    this.metadata.shift();
    const debug=p.renderer.debug,gl=p.renderer.getContext?.();
    const linked=debug?.checkShaderErrors===true&&!debug.onShaderError&&program.program&&
      gl?.getProgramParameter?.(program.program,gl.LINK_STATUS);
    if(linked)debug.checkShaderErrors=false;
    try{program.getUniforms();program.getAttributes();}
    finally{if(linked)debug.checkShaderErrors=true;}
    this.indexed.add(program);this.indexCount++;
    this.indexMaxMs=Math.max(this.indexMaxMs,performance.now()-start);
  }
  eligible(p){
    return p.flight.active&&!p.soft&&p.quality!==1&&!p._warpPending&&!p.replayLocked&&
      !p.flight.cinematic?.active&&!p.streamOptions.legacyAir&&this.enabled!==false;
  }
  // 提交主画面后立刻读属性可能排在该帧全部绘制之后，核显尤其明显。
  // 利用下一个空闲帧的绘制前间隙。每轮最多三份，一旦超出预算就停止追加。
  beforeDraw(p,workMs,targetMs){
    if(!this.metadata.length||p.streamOptions.legacyWarm||!this.eligible(p)||
       p._wasOverBudget||workMs>Math.min(9,targetMs*.52)||
       (p._flightSlack??1)<=(p.quality>=2?.6:.35))return;
    const start=performance.now(),budget=Math.min(3.5,targetMs*.15)*(p.flightBudget?.scale??1);
    try{
      for(let i=0;i<3&&this.metadata.length;i++){
        const n=this.metadata.length;
        this.warmMetadata(p,p.renderer.properties,start);
        if(this.metadata.length===n||performance.now()-start>=budget)break;
      }
    }catch{this.reset();this.enabled=false;}
    finally{this.charge(start);}
  }
  charge(start){
    const cost=performance.now()-start;
    this.ms+=cost;
    this.maxMs=Math.max(this.maxMs,cost);
  }
  update(p,workMs,targetMs){
    if(!this.eligible(p))return;
    // 只登记本轮新编译的程序，已有的着色器无需再次查询 COMPLETION_STATUS_KHR。
    const r=p.renderer;
    if(this.enabled===null){
      this.enabled=!!(r.compile&&r.properties?.has&&r.extensions?.has?.('KHR_parallel_shader_compile'));
      if(!this.enabled)return;
    }
    if(workMs>Math.min(9,targetMs*.52)||p._wasOverBudget||p._flightSlack===0){this.underLoad++;return;}
    const start=performance.now(),props=r.properties;
    try{
      if(!p.streamOptions.legacyWarm){
        const staged=p._airPrep?.cell?.airShaders?.find(o=>!this.hasProgram(props,o.material));
        if(staged){
          const count=r.info.programs.length;
          r.compile(staged,p.camera,p.scene);if(r.info.programs.length>count)this.remember(staged,props);this.ready++;
          if(r.info.programs.length>count)this.compiled++;
          return;
        }
      }
      if(!this.queue.length||this.cursor>=this.queue.length||this.rig!==p.rig){
        if(this.rig===p.rig&&p.elapsed<this.again&&this.warmedCells===p._cellGeneration)return;
        this.collect(p,props);
        if(!this.queue.length||p.quality<2||p.streamOptions.legacyWarm||performance.now()-start>.65)return;
      }
      for(let i=0;i<5&&this.cursor<this.queue.length;i++){
        const o=this.queue[this.cursor];this.queue[this.cursor++]=null;
        let owner=o;while(owner.parent)owner=owner.parent;
        if(owner!==p.scene||!o.material||this.hasProgram(props,o.material)){
          this.ignored++;continue;
        }
        const old=r.info.programs.length;
        r.compile(o,p.camera,p.scene);
        if(!p.streamOptions.legacyWarm&&r.info.programs.length>old)this.remember(o,props);
        this.ready++;
        if(r.info.programs.length>old){this.compiled++;break;}
        if(performance.now()-start>1)break;
      }
      if(this.cursor===this.queue.length)this.queue.length=this.cursor=0;
    }catch{
      this.reset();
      this.enabled=false;
    }finally{
      this.charge(start);
    }
  }
  stats(){
    return {enabled:this.enabled,ready:this.ready,compiled:this.compiled,ignored:this.ignored,
      indexed:this.indexCount,metadataWaiting:this.metadata.length,indexMaxMs:this.indexMaxMs,stalePrograms:this.stalePrograms,
      scans:this.scans,waiting:this.queue.length-this.cursor,ms:this.ms,maxMs:this.maxMs,underLoad:this.underLoad};
  }
}
