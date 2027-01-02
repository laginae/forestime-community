// SPDX-License-Identifier: MPL-2.0
// 时间林径的背景杉树与外圈远冠。这里处理的全是景物，绝不注册工作树或树牌。
import * as T from './three.module.min.js';
import {random,track,riverS,lakeRadius,houses,smooth,tileLength} from './atlas.js';
import {nearGroundSanctuary} from './sanctuaries.js';
import {SceneBatch,rgb,tint,tone} from './geometry.js';

// 外沿沿用真实地表的最后一列，再向远处逐渐拉开网格。与北侧山谷共用
// z = -240 这条边。东南海湾止于水线，不用幕墙、厚雾或重复山体挡视线。
export const horizonBands=[0,4,9,16,25,38,54,76,104,134,180,245,335];
export function beyondShoulder(x,z,anchor){
  const d=Math.max(Math.abs(x)-216,z-160,0);
  const t=smooth(0,86,d);
  const ridge=14+6*Math.sin(x*.037+z*.062)+5*Math.sin(x*.074-z*.045)+4*Math.cos(x*.092+z*.119);
  const summit=8*smooth(70,127,d)+14*smooth(126,200,d);
  const sea=smooth(42,68,x)*smooth(-138,-41,z);
  return (1-t)*anchor+t*((ridge+summit)*(1-sea)-4*sea);
}
export function addShoulders(parent,park,world){
  const bounds=[];
  const cold=park.season===4,autumn=park.season===3;
  const near=cold?'#bdcedb':autumn?'#927142':'#547748',far=cold?'#b6ced4':'#37595a';
  const spring=park.season===1?'#77a85c':'#558856';
  const height=(x,z)=>beyondShoulder(x,z,world.height(Math.max(-216,Math.min(216,x)),Math.min(z,160),park.total));
  for(const side of [-1,1,0]){
    const m=new SceneBatch(6232+side),rand=m.rand;
    const along=side?[-240,160]:[-216,72];
    const cross=[];
    if(!side)for(let i=horizonBands.length-1;i>0;i--)cross.push(-216-horizonBands[i]);
    for(let u=along[0];u<=along[1];u+=8)cross.push(u);
    const bands=horizonBands,rows=[];
    let last=null;
    for(const u of cross){
      const start=m.count;
      const row=bands.map(d=>{
        const x=side?side*(216+d):u,z=side?u:160+d;
        return [x,height(x,z),z];
      });
      if(last)for(let j=0;j<row.length-1;j++){
        const a=last[j],b=row[j],c=row[j+1],d=last[j+1];
        if(side===1&&a[2]>-37)continue;
        const fold=.48+.24*Math.cos(a[0]*.18-a[2]*.084)+.25*Math.sin(a[2]*.16+a[0]*.092);
        const bank=side===1?smooth(-120,-33,a[2]):side===0?smooth(15,60,a[0]):0;
        const snow=cold?1:smooth(10,24,a[1])*smooth(180,216,a[0])*(1-bank);
        const base=tint(autumn||cold?near:spring,far,.37*fold+.37*smooth(25,135,bands[j]));
        if(snow>0)base.lerp(rgb('#dce9ee'),.85*snow);
        if(bank>0)base.lerp(rgb('#d5c38d'),.71*bank);
        if(bands[j]<34){
          const shore=world.surface(a[0],a[2],a[1],.14,park.season,.5);
          base.lerp(shore,1-smooth(0,34,bands[j]));
        }
        m.tri(a,b,d,base);m.tri(b,c,d,tone(base,.91+.16*rand()));
        if(!j)m.quad(a,b,[b[0],b[1]-4,b[2]],[a[0],a[1]-4,a[2]],base);
        if(bands[j]>108||bank>.5||fold<.24||a[1]<0)continue;
        // 取所在三角面上的重心坐标，树根随实绘面而非解析山高。
        for(let k=0;k<(fold>.57?3:1);k++){
          const v=rand(),w=rand()*(1-v),q=1-v-w;
          const x=v*a[0]+w*b[0]+q*d[0],z=v*a[2]+w*b[2]+q*d[2],y=v*a[1]+w*b[1]+q*d[1];
          const h=3.7+7.8*rand()+bands[j]*.018,r=1.17+1.17*rand(),tip=[x,y+h,z];
          const col=tint(autumn?'#735632':'#144b3d',snow>.4?'#eef3fb':spring,snow*.55+rand()*.38);
          const l=[x-r,y-1,z],b0=[x,y-1,z+r],r0=[x+r,y-1,z],f=[x,y-1,z-r];
          m.tri(l,b0,tip,col);m.tri(b0,r0,tip,col);m.tri(r0,f,tip,col);m.tri(f,l,tip,col);
          if(j<=5){
            const shoulder=tint(col,snow>.4?'#f1f6fc':'#8fae68',.23);
            const yy=y+h*.42,w=r*.82;
            const q0=[x-w,yy,z],q1=[x,yy,z+w],q2=[x+w,yy,z],q3=[x,yy,z-w];
            m.tri(q0,q1,tip,shoulder);m.tri(q1,q2,tip,shoulder);
            m.tri(q2,q3,tip,shoulder);m.tri(q3,q0,tip,shoulder);
          }
        }
      }
      if(m.count>start){
        const box=new T.Box3().setFromArray(m.xyz.subarray(start*3,m.count*3)).expandByScalar(.25);
        rows.push({start,end:m.count,box});
      }
      last=row;
    }
    const mesh=m.mesh(parent,park.floorMaterial,false,false);
    mesh.name='DistantFoothills';mesh.userData.noOcclude=true;mesh.raycast=()=>{};
    mesh.geometry.computeBoundingBox();
    bounds.push({mesh,box:mesh.geometry.boundingBox.clone().expandByScalar(.25),rows});
  }
  return bounds;
}

// 地面步行态下的北翼远山裙边（z < -240, |x| >= 56）。飞行时由 Airscape 接管并自动隐藏，避免重叠和额外开销。
export function addNorthGroundWings(parent,park,world){
  const wings=[];
  const cold=park.season===4,autumn=park.season===3;
  const near=cold?'#bdcedb':autumn?'#927142':'#547748',far=cold?'#b6ced4':'#37595a';
  const spring=park.season===1?'#77a85c':'#558856';
  const bands=horizonBands;
  const wingHeight=(x,z)=>{
    const ax=Math.max(-216,Math.min(216,x));
    const anchor=world.height(ax,-240,park.total);
    const outer=Math.abs(x)>216?beyondShoulder(x,-240,anchor):anchor;
    const dn=Math.max(0,-240-z);
    const t=smooth(0,86,dn);
    const ridge=15+6*Math.sin(x*.037+z*.058)+5*Math.sin(x*.071-z*.048)+4*Math.cos(x*.088+z*.11);
    const summit=7*smooth(70,127,dn)+14*smooth(126,210,dn);
    return (1-t)*outer+t*(ridge+summit);
  };
  for(const side of [-1,1]){
    const m=new SceneBatch(6290+side),rand=m.rand;
    const xs=[];
    for(let x=56;x<=216;x+=8)xs.push(side*x);
    for(let i=1;i<bands.length;i++)xs.push(side*(216+bands[i]));
    if(side<0)xs.reverse();
    let last=null;
    for(const x of xs){
      const row=bands.map(dn=>{
        const z=-240-dn;
        return [x,wingHeight(x,z),z];
      });
      if(last)for(let j=0;j<row.length-1;j++){
        const a=last[j],b=row[j],c=row[j+1],d=last[j+1];
        const fold=.48+.24*Math.cos(a[0]*.17-a[2]*.08)+.25*Math.sin(a[2]*.15+a[0]*.09);
        const snow=cold?1:smooth(10,24,a[1])*smooth(56,160,Math.abs(a[0]));
        const base=tint(autumn||cold?near:spring,far,.37*fold+.37*smooth(25,135,bands[j]));
        if(snow>0)base.lerp(rgb('#dce9ee'),.82*snow);
        if(bands[j]<34&&Math.abs(a[0])<=216){
          const shore=world.surface(a[0],a[2],a[1],.14,park.season,.5);
          base.lerp(shore,1-smooth(0,34,bands[j]));
        }
        m.tri(a,b,d,base);m.tri(b,c,d,tone(base,.91+.16*rand()));
        if(!j)m.quad(a,b,[b[0],b[1]-4,b[2]],[a[0],a[1]-4,a[2]],base);
        if(bands[j]>108||fold<.28||a[1]<0)continue;
        for(let k=0;k<(fold>.6?2:1);k++){
          const v=rand(),w=rand()*(1-v),q=1-v-w;
          const tx=v*a[0]+w*b[0]+q*d[0],tz=v*a[2]+w*b[2]+q*d[2],ty=v*a[1]+w*b[1]+q*d[1];
          const h=3.8+7.2*rand()+bands[j]*.018,r=1.15+1.1*rand(),tip=[tx,ty+h,tz];
          const col=tint(autumn?'#735632':'#144b3d',snow>.4?'#eef3fb':spring,snow*.55+rand()*.38);
          m.tri([tx-r,ty-1,tz],[tx,ty-1,tz+r],tip,col);
          m.tri([tx,ty-1,tz+r],[tx+r,ty-1,tz],tip,col);
          m.tri([tx+r,ty-1,tz],[tx,ty-1,tz-r],tip,col);
          m.tri([tx,ty-1,tz-r],[tx-r,ty-1,tz],tip,col);
        }
      }
      last=row;
    }
    const mesh=m.mesh(parent,park.floorMaterial,false,false);
    if(mesh){
      mesh.name='DistantNorthWings';mesh.userData.noOcclude=true;mesh.raycast=()=>{};
      mesh.visible=!park.flight?.active&&!park.skyPlace;
      wings.push(mesh);
    }
  }
  return wings;
}

export function plaza(x,z,total){
  if(nearGroundSanctuary(x,z))return true;
  if(total>=50&&Math.abs(-z-riverS(x))<4.55)return true;
  if(x<-3.6&&x>-19.3&&z<-21.2&&z>-40)return true;
  if(total>=365&&(lakeRadius(x,z)<1.12||x<-6&&Math.abs(z+55)<4))return true;
  if(total>=1000&&x>6&&x<23&&z<-48&&z>-72)return true;
  return x>1&&x<8&&Math.abs(z+5.6)<3||x<0&&x>-8&&z<1&&z>-5;
}

// 相邻两侧各自起伏，从溪桥到山口交替出现开阔草地和浓密林团。
function cover(x,s,dx){
  const a=Math.sin(x*.172+s*.103),b=Math.cos(x*.062-s*.16);
  const fold=.51+.29*a+.19*b+.13*Math.cos(x*.33+s*.39);
  const lo=8.2+5.8*(1-fold);
  return smooth(lo,lo+4.5,dx)*(.085+.915*smooth(.06,.83,fold));
}
const siteCache=new WeakMap();
export function trailPines(park,k,count,world){
  const map=park.map||park,total=park.total||0,start=k*tileLength;
  let cache=siteCache.get(map);
  if(!cache||cache.count!==count||cache.total!==total){
    cache={count,total,sites:new Map()};
    siteCache.set(map,cache);
  }
  if(cache.sites.has(k))return cache.sites.get(k);
  const section=map.chunks?.get(k)?.trees||[],near=section.concat(map.chunks?.get(k-1)?.trees||[],map.chunks?.get(k+1)?.trees||[]);
  const avoid=(x,s)=>plaza(x,-s,total)||((s<-10||s>118||Math.abs(x)>42)&&world.road(x,-s))||
    houses.some(h=>total>=h.unlock&&Math.abs(x-h.x)<8.67&&Math.abs(-s-h.z)<8.47)||
    total>=1000&&x>18&&x<29&&Math.abs(-s+64)<5.8;
  // 按旧地块计算总量和树形预算。疏密、季节与颜色各用独立的种子。
  const source=random(9183+k*3727);
  let target=0;
  for(let i=0;i<count;i++){
    const s=start+source()*tileLength;
    const x=track(s)+(source()<.5?-1:1)*(11.5+Math.pow(source(),1.3)*38);
    if(avoid(x,s)||section.some(t=>(t.x-x)**2+(t.z+s)**2<7.5))continue;
    source();source();source();target++;
  }
  const result=[],cells=new Map(),r=random(78547+1373*k);
  const trySite=(x,s,i)=>{
    if(Math.abs(x)>54.8||s<start+.92||s>start+tileLength-.92)return false;
    const dx=Math.abs(x-track(s)),density=cover(x,s,dx);
    if(r()>density||dx<8.3)return false;
    const key=Math.floor(x/2)*32+Math.floor((s-start)/2);
    for(let a=-32;a<=32;a+=32)for(let l=key+a-1;l<=key+a+1;l++){
      const other=cells.get(l);
      if(other&&(x-other.x)**2+(s+other.z)**2<3.31)return false;
    }
    if(cells.has(key)||avoid(x,s))return false;
    if(Math.abs(x)>40&&world.water(x,-s,total).inWater)return false;
    if(Math.abs(x)>39&&world.roadBuffer(x,-s,true)<.85)return false;
    const y=world.height(x,-s,total),ax=world.height(x+.85,-s,total),az=world.height(x,-s-.85,total);
    if((y-ax)**2+(y-az)**2>1.35)return false;
    const seed=k*32771+i,shape=random(seed+16251);
    const tree={x,y,z:-s,h:(4.4+shape()*9.5)*(.86+.14*density),w:1.38+shape()*1.67,shade:shape(),seed,dx};
    // 工作树仅遮住相邻候选，不改变其他候选的形状、位置和间距。
    cells.set(key,tree);
    if(!near.some(t=>(t.x-x)**2+(t.z+s)**2<8))result.push(tree);
    return true;
  };
  const cap=target*26;
  for(let i=0;i<cap&&result.length<target;i++)
    trySite((r()-.5)*109.5,start+.93+r()*(tileLength-1.86),i);
  // 仅常驻开放世界七个带。再长的时间线也不累计旧地块引用。
  if(k>=-1&&k<=5)cache.sites.set(k,result);
  return result;
}

export function pineTone(site,season,highland){
  const {x,z,shade}=site;
  const winter=season===4||highland;
  const grove=.54+.24*Math.cos(x*.52-z*.16)+.22*Math.sin(x*.27+z*.12);
  const peak=winter?'#58798e':season===3?'#a88b39':season===2?'#499661':'#77a34b';
  return tint(winter?'#203d59':season===2?'#083b3b':'#104739',peak,.44*shade+.52*grove);
}

// 相同树干位置的远景轮廓只提交一个批次。近景切换时改索引，不重建几何、
// 不挂载额外着色器。冠底插入简化坡面，山谷再远也没有悬空树梢。
const crownSize=6*3; // top 每棵树绘制 4 面树冠和 2 面树干
export class FarCanopy {
  constructor(heights){
    this.batch=new SceneBatch(21963);
    this.runs=[];this.heights=heights;
  }
  top(x,y,z,h,w,color,snow=false,round=false){
    const rx=(x+216)/8,rz=(z+240)/8,ix=Math.floor(rx),iz=Math.floor(rz);
    const a=this.heights[iz],b=this.heights[iz+1];
    const foot=a&&b&&b[ix+1]?Math.min(y,a[ix][1],a[ix+1][1],b[ix][1],b[ix+1][1]):y;
    const mat=this.batch,high=[x,y+h*.99,z],low=[x,foot-1,z];
    const bottom=round?y+h*.71:y+h*.23;
    const right=[x+w,bottom,z],left=[x-w,bottom,z],back=[x,bottom,z-w],front=[x,bottom,z+w];
    const col=snow?tint(color,'#e4f1f4',.82):rgb(color),under=tone(col,snow?.58:.79);
    mat.tri(left,front,high,col);mat.tri(front,right,high,under);
    mat.tri(right,back,high,col);mat.tri(back,left,high,under);
    mat.tri([x-w*.19,bottom,z],[x+w*.19,bottom,z],low,under);
    mat.tri([x,bottom,z-w*.19],[x,bottom,z+w*.19],low,under);
  }
  end(cx,cz){
    const start=this.runs.at(-1)?.end||0,end=this.batch.count;
    if(end<=start)return;
    const box=new T.Box3().setFromArray(this.batch.xyz.subarray(start*3,end*3)).expandByScalar(.25);
    this.runs.push({cx,cz,start,end,key:cx+','+cz,detail:null,box,shown:false,first:start,mix:0});
  }
  mount(parent,material){
    this.heights=null;
    this.mesh=this.batch.mesh(parent,material,false,false);
    this.batch=null;
    if(!this.mesh)return;
    this.mesh.userData.noOcclude=true;this.mesh.raycast=()=>{};
    this.mesh.name='ValleyDistantCanopy';
    const geo=this.mesh.geometry,n=geo.attributes.position.count;
    // 索引前半段始终保留全景，后半段仅给飞行主相机。阴影、倒影与截图
    // 不共享主视角的裁剪结果。视锥越过地块边线才改写后一段。
    this.n=n;
    this.attr=new T.BufferAttribute(n<=65535?new Uint16Array(2*n):new Uint32Array(2*n),1);
    this.attr.setUsage(T.DynamicDrawUsage);
    geo.setIndex(this.attr);geo.setDrawRange(0,0);
  }
  clip(frustum){
    if(!this.mesh||this.fullCount===undefined)return;
    let changed=this.clipDirty;
    this.clipDirty=false;
    for(let i=0;i<this.runs.length;i++){
      const r=this.runs[i],show=r.first<r.end&&frustum.intersectsBox(r.box);
      if(r.shown!==show){r.shown=show;changed=true;}
    }
    if(changed){
      const a=this.attr.array;
      // 转向只会改变少数地块。沿用前半段的完整索引，仅复制和上传位置有变化的连续区间。
      let cursor=this.n,dirty=2*this.n,end=0;
      for(let i=0;i<this.runs.length;i++){
        const r=this.runs[i];
        if(!r.shown){r.destination=-1;continue;}
        const count=r.end-r.first;
        if(r.destination!==cursor||r.copiedFirst!==r.first){
          a.copyWithin(cursor,r.offset,r.offset+count);
          dirty=Math.min(dirty,cursor);end=cursor+count;
          r.destination=cursor;r.copiedFirst=r.first;
        }
        cursor+=count;
      }
      this.visibleCount=cursor-this.n;
      if(dirty<end){
        this.attr.addUpdateRange(dirty,end-dirty);
        this.attr.needsUpdate=true;
      }
    }
    this.mesh.geometry.setDrawRange(this.n,this.visibleCount||0);
  }
  restore(){this.mesh?.geometry.setDrawRange(0,this.fullCount||0);}
  sync(park){
    if(!this.mesh)return;
    let changed=false;
    this.changing=false;
    const now=park.elapsed||0;
    for(const run of this.runs){
      const core=run.cx===0&&run.cz<=0;
      const chunk=core?null:park.openChunks.get(run.key);
      const mesh=chunk?.vegMesh;
      const detail=core?!!park.cells?.get(-run.cz-1)?.group?.visible:!!(chunk?.detailTarget??mesh?.visible);
      let first=detail?run.end:run.start;
      const ends=chunk?.crownEnds;
      // 树木按固定随机顺序建模。切换时分批让出树位，每棵要么是近树，要么是远冠。
      // 不做半透明叠画，也不将时间林径上的工作树纳入该过程。减弱动态与跳转直接就位。
      if(mesh&&ends?.length&&run.detail!==null&&park.flight?.active&&!park.soft&&
         !park._warpApplying&&run.end-run.start===ends.length*crownSize){
        if(run.detail!==detail)run.at=now;
        const d=Math.max(0,now-(run.at??now))/.32;
        run.mix=detail?Math.min(1,run.mix+d):Math.max(0,run.mix-d);
        if(run.mix!==(detail?1:0))this.changing=true;
        const shown=Math.round(ends.length*run.mix);
        mesh.visible=shown>0;
        mesh.geometry.setDrawRange(0,shown===ends.length?Infinity:shown?ends[shown-1]:0);
        first=run.start+shown*crownSize;
      }else{
        run.mix=detail?1:0;
        if(mesh){mesh.visible=detail;mesh.geometry.setDrawRange(0,Infinity);}
      }
      if(first!==run.first||run.detail===null)changed=true;
      run.first=first;run.at=now;run.detail=detail;
    }
    if(!changed)return;
    this.clipDirty=true;
    const array=this.attr.array;let count=0;
    for(const run of this.runs){
      run.offset=count;run.destination=-1;
      for(let i=run.first;i<run.end;i++)array[count++]=i;
    }
    this.fullCount=count;
    // 全景刷新后重新提交可见部分，覆盖上一轮尚未上传的区间。
    this.attr.clearUpdateRanges();
    if(count)this.attr.addUpdateRange(0,count);
    this.attr.needsUpdate=true;
    this.mesh.geometry.setDrawRange(0,count);
  }
}
