// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {SceneBatch as Batch,TAU,tone,tint,rgb,disposeGroup,disposeMaterial,staticDrawBounds} from './geometry.js';
import {sanctuaryTrailEnd,clamp,mix,smooth,random,track,terrain,riverS,streamY,tileLength} from './atlas.js';
import {fields} from './biome.js';
import {macroTerrainY,terrainColorAt} from './openworld.js';
import {horizonBands,beyondShoulder} from './forestedge.js';

// 近景仍由步行模式的地块提供。左右接上同一条地形边线，前后用远景地块补齐。
// 各带的形状只按世界坐标取样，绕行和倒飞时山谷、溪流和树丛仍留在原处。
const edge=64;
const margins=[64,67,70,73,76,79,82,85,88,91,94,98,102,106,110,115,120,126,132,139,146,158,172,193,224];
const slopes=margins.concat(horizonBands.slice(1).map(d=>224+d));
const strip=[-64,-55,-50,-48,-46,-44,-42,-40,-38,-36,-34,-32,-30,-28,-26,-24,-22,-20,-18,-16,-14,
  -13,-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2.05,-1.53,-1.1,-.46,0];
strip.push(...strip.slice(0,-1).reverse().map(v=>-v));

function streamAt(x){
  return riverS(x)+smooth(70,158,Math.abs(x))*(8*Math.sin(.075*x)+5*Math.cos(.11*x));
}
// 北侧过渡带与 biome 的第一列共用同一条弯曲边线。从 56 米逐步外展，
// 不能从第 240 米处直接切到“路心 ±64 米”，否则整条接缝会漏出天空。
function marginX(s,sign){
  const outer=track(s)+sign*edge;
  return s>=240&&s<280?mix(sign*56,outer,smooth(240,280,s)):outer;
}
function valley(x,s,park){
  const {total}=park;
  if(Math.abs(x)>216&&s>=240){
    const shoulder=macroTerrainY(Math.sign(x)*216,-240,total);
    return beyondShoulder(x,-s,shoulder);
  }
  const u=Math.abs(x-track(s));
  // 在环路入口与尽头的最后一块步行网格外抬高地面，收拢成山谷。
  const outside=Math.max(-80-s,s-(Math.ceil(Math.max(park.map.length,sanctuaryTrailEnd)/tileLength)+2)*tileLength);
  const rim=smooth(0,47,outside)*(13+5*Math.sin(x*.13+s*.073)+2*Math.cos(x*.24-s*.128));
  const north=s>=240,join=north?smooth(240,282,s)*smooth(edge,97,u):1;
  const level=(north&&join<1?macroTerrainY(x,-s,total):terrain(x,-s,total))+rim;
  if(u<=edge||!join)return level;
  const ridge=.52+.255*Math.sin(.057*x+.043*s)+.15*Math.sin(.128*x-.031*s)+.09*Math.cos(.114*s);
  let height=3.4+ridge*(11.5+smooth(84,153,u)*15)+1.12*Math.sin(.221*x+.213*s);
  if(total>=50){
    const bank=Math.abs(s-streamAt(x));
    height=mix(streamY-.9,1.6,smooth(2.4,5.9,bank)) + smooth(5.7,22,bank)*(height-1.6);
  }
  return mix(level,height+rim*.46,north?join:smooth(edge,97,u));
}

function hillTone(park,x,s,y){
  const [grass,meadow,deep]=fields[park.season];
  const field=tint(grass,meadow,.45+.21*Math.cos(.153*s)+.31*Math.sin(.19*x-.1*s));
  const forest=tint(field,deep,.87-.32*smooth(4,10,y));
  const frost=park.season===4;
  return tint(forest,frost?'#f7fcff':'#8a9383',smooth(13,29,y)*(frost?.94:.62));
}

function sides(park,k,parent){
  const start=k*tileLength;
  const b=new Batch(k*799+735),rand=b.rand;
  for(const sign of [-1,1]){
    let before;
    const spacing=k===0&&park.total>=50?1:2;
    for(let i=0;i<=tileLength;i+=spacing){
      const s=start+i;
      const row=slopes.map(offset=>{
        const x=offset>=224?sign*(offset-8):marginX(s,sign)+sign*(offset-edge);
        return [x,valley(x,s,park),-s];
      });
      if(s===240){
        // 开放世界北沿的精美档每两米一个顶点。逐段缝至外坡的首行，
        // 外侧保留短裙边来遮盖其他画质和远景壳的粗网格偏差。
        for(let j=1;j<margins.length-1;j++){
          row[j][0]=sign*(56+2*Math.round((margins[j]-edge)*.5));
          row[j][1]=macroTerrainY(row[j][0],-240,park.total);
        }
      }
      if(before)for(let j=0;j<row.length-1;j++){
        const a=before[j],c=row[j],d=row[j+1],e=before[j+1];
        let color=hillTone(park,a[0],s,a[1]);
        if(k===6)color.lerp(terrainColorAt(a[0],a[2],a[1],.18,park.season,.5),1-smooth(244,280,s));
        if(k===6&&i===spacing&&j<margins.length-1){
          let prior=a;
          for(let x=a[0]+sign*2;sign*(x-e[0])<=0;x+=sign*2){
            const point=x===e[0]?e:[x,macroTerrainY(x,-240,park.total),-240];
            b.tri(prior,d,point,color);
            b.quad(prior,point,[x,point[1]-3,-240],[prior[0],prior[1]-3,-240],color);
            prior=point;
          }
          if(j===0){
            const x=marginX(s-1,sign),m=[x,valley(x,s-1,park),1-s];
            b.tri(a,m,d,color);b.tri(m,c,d,color);
          }else b.tri(a,c,d,color);
          continue;
        }
        if(j===0&&spacing===2){
          // 原地块每米一个边界顶点。第一列也逐米接合，避免俯瞰时出现细缝。
          const x=marginX(s-1,sign),m=[x,valley(x,s-1,park),1-s];
          b.tri(a,m,e,color);b.tri(m,c,d,color);b.tri(m,d,e,color);
        }else{
          b.tri(a,c,e,tone(color,.95+.1*rand()));
          b.tri(c,d,e,tone(color,.93+.14*rand()));
        }
      }
      before=row;
    }
  }
  const sideMesh=b.mesh(parent,park.floorMaterial,false,false);
  if(sideMesh)sideMesh.userData.noOcclude=true;
}

// 不可到达的两端补上谷底与延伸小路。只在细节地块缺席时绘制这一段。
function continuation(park,k,parent){
  const [grass,meadow,deep,soil]=fields[park.season],start=k*tileLength;
  const pathEnd=(Math.ceil(Math.max(park.map.length,sanctuaryTrailEnd)/tileLength)+2)*tileLength;
  const b=new Batch(771+k*851),rand=b.rand;
  // 和步行地块横边一一对齐，中间再逐步简化。
  const rows=[0,2,5,10,15,20,25,30,35,38,40];
  if(k===0&&park.total>=50)for(let i=15;i<28;i++)if(!rows.includes(i))rows.push(i);
  rows.sort((a,c)=>a-c);
  let last=null;
  for(const j of rows){
    const s=start+j;
    const row=strip.map(u=>{
      let x=track(s)+u+(Math.abs(u)===1.53?.13*Math.sin(3.12*s+u):0);
      if(s>=240&&s<280&&Math.abs(u)>48){
        const sign=Math.sign(u),gate=sign*56;
        const q=Math.abs(u)===edge?0:Math.abs(u)===55?.33:.67;
        x=mix(mix(gate,track(s)+sign*48,q),x,smooth(240,280,s));
      }
      return [x,valley(x,s,park),-s];
    });
    if(last)for(let i=0;i<strip.length-1;i++){
      const u=Math.abs((strip[i]+strip[i+1])*.5);
      const t=smooth(7,33,u);
      const base=tint(tint(grass,meadow,rand()*.83),deep,.87*t);
      const road=1-smooth(1,40,Math.max(-80-s,s-pathEnd));
      const c=u<1.53?tint(base,soil,road):base;
      b.tri(last[i],last[i+1],row[i],tone(c,.96+rand()*.064));
      b.tri(row[i],last[i+1],row[i+1],c);
    }
    last=row;
  }
  // 对齐远景两端的一米采样间隔。窄裙边藏在接缝下，防止日光漏入。
  for(const side of [-1,1]){
    for(let i=0;i<rows.length-1;i++){
      const a=start+rows[i],c=start+rows[i+1];
      const p=a=>[marginX(a,side),valley(marginX(a,side),a,park),-a];
      for(let s=a+1;s<c;s++)b.tri(p(a),p(s),p(s+1),deep);
    }
  }
  if(k===0&&park.total>=50){
    // 溪流的主地块尚未载入时，远处的谷底仍保留一道细水面。
    const water=new Batch();
    const tint=park.light===4?'#30547b':'#559795';
    for(let x=-168;x<168;x+=3){
      const a=-streamAt(x),c=-streamAt(x+3);
      water.quad([x,streamY,a-3.26],[x+3,streamY,c-3.26],[x+3,streamY,c+3.26],[x,streamY,a+3.26],tint);
    }
    const wm=water.mesh(parent,park.mat,false,false);
    if(wm)wm.userData.noOcclude=true;
  }
  // 可从高处看到的远端用低矮的常青林收束（四档画质缩放）。
  const count=park.quality===1?72:park.quality>=3?132:110;
  for(let j=0;j<count;j++){
    const s=start+rand()*tileLength;
    const x=track(s)+(rand()<.5?-1:1)*(9+rand()*39);
    if(park.total>=50&&Math.abs(s-streamAt(x))<5)continue;
    firTop(b,x,valley(x,s,park)-.62,-s,4+rand()*7,park.season);
  }
  const contMesh=b.mesh(parent,park.mat,false,false);
  if(contMesh)contMesh.userData.noOcclude=true;
}

function firTop(b,x,y,z,h,season){
  const r=b.rand,angle=r()*TAU;
  const base=tint(season===3?'#5e5231':'#103e39',season===3?'#b07b3c':'#537b50',.02+r()*.86);
  const treeColor=season===4?tint('#436776','#dfedf0',r()*.56):base;
  const trim=season===4?'#f2fcff':season===3?'#e6b451':'#93ba70';
  const radius=h*(.197+r()*.112);
  for(let tier=0;tier<3;tier++){
    const wide=radius*(1-.242*tier);
    const bottom=y+(.018+.229*tier)*h;
    const color=tint(treeColor,trim,.028+tier*(season===4?.28:.092));
    const vertex=a=>[x+Math.cos(a)*wide,bottom,z+Math.sin(a)*wide];
    const top=[x,bottom+h*(.641-.048*tier),z];
    for(let i=0;i<5;i++){
      const a=angle+i*TAU/5+tier*.41;
      b.tri(vertex(a),vertex(a+TAU/5),top,tone(color,.88+r()*.24));
    }
  }
}

function highWoods(park,k,parent){
  const b=new Batch(2071+k*1287),rand=b.rand;
  const start=k*tileLength,count=park.quality===1?95:park.quality>=3?196:163;
  for(const sign of [-1,1]){
    for(let i=0;i<count;i++){
      const s=start+rand()*tileLength;
      const off=64+Math.pow(rand(),1.52)*155;
      const x=track(s)+sign*off,bank=Math.abs(s-streamAt(x));
      if(park.total>=50&&bank<5.6)continue;
      const density=.42+.17*Math.sin(.37*x+.12*s)+.28*Math.cos(.09*x-.21*s)+.13*Math.sin(.64*s+.36*x);
      if(rand()>density+.25)continue;
      const height=valley(x,s,park);
      const size=4.36+rand()*7.31;
      firTop(b,x,height-1.27,-s,size,park.season===4||x>55&&height>10?4:park.season);
    }
  }
  const hwMesh=b.mesh(parent,park.mat,false,false);
  if(hwMesh)hwMesh.userData.noOcclude=true;
}

// 岸石沿河谷等高线布置，用零散的灌丛打破水面与草坡的硬分界。
function riverbank(park,parent){
  const b=new Batch(5715),r=b.rand;
  const snow=park.season===4,autumn=park.season===3;
  const leaves=autumn?'#b06327':'#326743',buds=autumn?'#e1ab46':'#91ad4a';
  for(const side of [-1,1]){
    let x=-51;
    while(x<51){
      x+=.69+r()*1.05;
      const s=streamAt(x);
      if(Math.abs(x-track(s))<3.95)continue;
      const bank=s+side*(4.55+r()*.45);
      const rise=valley(x,bank,park)-streamY;
      const height=Math.max(.56,rise);
      const cover=.5+.28*Math.sin(.44*x+side)+.18*Math.cos(.178*x)-.12*side;
      const scale=(.41+r()*.74)*clamp(.54+height*.16,.67,1.44);
      const stone=tint('#625f56',snow?'#b8c6ce':'#c9b591',r()*.73);
      const rockY=streamY+height*(.19+.2*r());
      const rockZ=-s-side*(2.91+r()*.59);
      const lean=[r()*.39,r()*.57-.28,r()*.29];
      if(cover>.36 || height>2.1){
        b.ell(x,rockY,rockZ,scale*1.38,height*.37+.37,scale,stone,lean);
        if(snow)b.ell(x,rockY+height*.29+.29,rockZ,scale*1.18,height*.17+.12,scale*.94,'#e1edf8',lean);
      }
      if(r()<.53)b.ell(x+.416,streamY-.08,-s-side*2.47,scale*.78,scale*.54,scale*.67,tone(stone,.78),lean);
      if(cover<.18)continue;
      const spot=s+side*(3.46+r()*.93);
      const base=valley(x,spot,park)-.245;
      for(let j=0;j<3;j++){
        const dx=x+(j-1)*.59,sz=spot+side*(.5*r()-.2);
        const y=mix(base,valley(dx,sz,park)-.14,.69);
        const bush=tint(leaves,buds,r()*.85);
        const wide=scale*(.72+r()*.468),high=wide*(.63+r()*.44);
        b.ell(dx,y,-sz,wide,high,wide*.952,snow?'#617e80':bush,[.11,r()*.86,.07]);
        if(snow)b.ell(dx,y+high*.49,-sz,wide*.93,high*.63,wide*.90,'#e9f4fc');
      }
    }
  }
  const rbMesh=b.mesh(parent,park.mat,false,true);
  if(rbMesh)rbMesh.userData.noOcclude=true;
}

// 水面沿用原始着色器。放在主溪流之下，反射相机隐藏水面时二者一起隐藏。
function extendStream(water){
  const vertices=[];
  for(const sign of [-1,1]){
    for(let i=50;i<200;i+=2){
      const x=sign*i,next=sign*(i+2);
      const a=-streamAt(x),c=-streamAt(next);
      const w=3.3+smooth(60,110,i)*.45,w2=3.3+smooth(60,110,i+2)*.45;
      vertices.push(x,streamY,a-w,next,streamY,c-w2,x,streamY,a+w,x,streamY,a+w,next,streamY,c-w2,next,streamY,c+w2);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  const extension=new T.Mesh(geo,water.material);
  extension.userData.noOcclude=true;
  water.add(extension);return extension;
}


// 地形整片覆盖透明的接触影贴图。只保留能够采到非零 alpha 的三角形。
// 贴图仅用线性采样，不生成 mipmap，边缘用 ClampToEdge。按 UV 外框检查
// 所有可能采样的像素并额外留一个像素；贴图投影、顶点和面顺序保持不变。
function contactFaces(uv,pixels,w,h){
  const stride=w+1,mask=new Uint32Array(stride*(h+1));
  for(let y=0,j=3;y<h;y++){
    let row=0;
    for(let x=1;x<=w;x++,j+=4){
      if(pixels[j])row++;
      mask[(y+1)*stride+x]=mask[y*stride+x]+row;
    }
  }
  const faces=new Uint16Array(uv.length/2);
  let n=0;
  for(let i=0;i<uv.length;i+=6){
    const x0=Math.max(0,Math.min(w-1,Math.floor(w*Math.min(uv[i],uv[i+2],uv[i+4]))-2));
    const x1=Math.min(w,Math.max(1,Math.ceil(w*Math.max(uv[i],uv[i+2],uv[i+4]))+2));
    const y0=Math.max(0,Math.min(h-1,Math.floor(h*Math.min(uv[i+1],uv[i+3],uv[i+5]))-2))*stride;
    const y1=Math.min(h,Math.max(1,Math.ceil(h*Math.max(uv[i+1],uv[i+3],uv[i+5]))+2))*stride;
    if(mask[y1+x1]-mask[y1+x0]===mask[y0+x1]-mask[y0+x0])continue;
    faces[n++]=i/2;faces[n++]=i/2+1;faces[n++]=i/2+2;
  }
  return faces.slice(0,n);
}

// 每块地的一张透明接触影贴图跟着地表原有的三角形走。离得近时仍能看到实时阴影。
function contactShadows(park,k,cell,parent){
  const field=cell.group.children.find(o=>o.material===park.floorMaterial);
  if(!field)return null;
  const dots=2,width=140*dots,height=tileLength*dots;
  const pixels=new Uint8Array(width*height*4);
  const dv=park.rig.key.position.clone().sub(park.rig.key.target.position).setY(0).normalize();
  const stamp=(x,z,r,opacity)=>{
    const cx=(x+70)*dots,cy=(-z-k*tileLength)*dots,rr=r*dots;
    for(let j=Math.max(0,Math.floor(cy-rr));j<Math.min(height,cy+rr);j++){
      for(let i=Math.max(0,Math.floor(cx-rr));i<Math.min(width,cx+rr);i++){
        const d=((i+.5-cx)**2+(j+.5-cy)**2)/(rr*rr);
        if(d>=1)continue;
        const ix=(j*width+i)*4;
        pixels[ix]=pixels[ix+1]=pixels[ix+2]=255;
        pixels[ix+3]=Math.round(Math.max(pixels[ix+3],255*(1-d)*(1-d)*opacity));
      }
    }
  };
  for(let tile=k-1;tile<=k+1;tile++){
    const src=park.cells.get(tile);
    if(!src)continue;
    for(const p of src.blocks)if(p.r===.35) {
      stamp(p.x-dv.x*1.37,p.z-dv.z*1.37,3.51,.44);
      stamp(p.x-dv.x*2.75,p.z-dv.z*2.75,2.82,.30);
    }
    const trees=park.map.chunks.get(tile)?.trees;
    if(trees)for(const tree of trees){
      const r=tree.scale*(tree.species===0?3.4:4.5);
      stamp(tree.x-dv.x*1.52,tree.z-dv.z*1.52,r,.37);
      stamp(tree.x-dv.x*3.29,tree.z-dv.z*3.29,.84*r,.32);
    }
  }
  const map=new T.DataTexture(pixels,width,height);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const mat=new T.MeshBasicMaterial({color:park.season===4?'#496783':'#142e2c',map,side:T.DoubleSide,forceSinglePass:true,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
  const geo=new T.BufferGeometry();
  const pos=field.geometry.getAttribute('position'),uv=new Float32Array(pos.count*2);
  for(let j=0;j<pos.count;j++){
    uv[j*2]=(pos.getX(j)+70)/140;uv[j*2+1]=-pos.getZ(j)/tileLength-k;
  }
  const faces=!park.streamOptions?.legacyAir&&pos.count<65536&&pos.count%3===0?
    contactFaces(uv,pixels,width,height):null;
  if(faces&&faces.length<pos.count){
    if(!faces.length){map.dispose();mat.dispose();geo.dispose();return null;}
    // 仅上传有效顶点。保留原地表的排序中心，防止与其他透明物体闪烁交错。
    const xyz=new Float32Array(faces.length*3),coords=new Float32Array(faces.length*2);
    for(let i=0;i<faces.length;i++){
      const j=faces[i];
      xyz[i*3]=pos.getX(j);xyz[i*3+1]=pos.getY(j);xyz[i*3+2]=pos.getZ(j);
      coords[i*2]=uv[j*2];coords[i*2+1]=uv[j*2+1];
    }
    geo.setAttribute('position',new T.BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.BufferAttribute(coords,2));
    if(!field.geometry.boundingSphere)field.geometry.computeBoundingSphere();
    geo.boundingSphere=field.geometry.boundingSphere.clone();
  }else{
    geo.setAttribute('position',pos.clone());geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  }
  const mesh=new T.Mesh(geo,mat);mesh.userData.ownMaterial=true;mesh.userData.noOcclude=true;
  mesh.renderOrder=-1;parent.add(mesh);return mesh;
}

// 远景山脊从林中视角的近地平线逐渐推远，适配 v1.28.1 [410,365,320] 环形远山并叠入空气透视层次。
function mountainSkirt(park,blend){
  const horizon=park.rig.horizon;
  const source=horizon.children.find(o=>o.isMesh&&o.material.isMeshBasicMaterial&&!o.material.fog);
  if(!source)return null;
  const deepHex=park.light===4?'#1d385c':park.light===3?'#9b708e':park.light===1?'#b3c5d4':park.season===4?'#b7d2e4':'#8cb4cc';
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false,forceSinglePass:true,
    customProgramCacheKey:()=>'airscape-mountain-skirt-v2',
    uniforms:{blend,haze:{value:park.scene.fog.color},deepSky:{value:rgb(deepHex)}},
    vertexShader:`uniform float blend;uniform vec3 haze,deepSky;varying vec3 vColor;varying float fade;
    void main(){
      vec3 p=position;
      float d=length(p.xz);
      float nearLayer=1.-smoothstep(320.,365.,d);
      float farLayer=smoothstep(360.,410.,d);
      float lower=1.-smoothstep(-16.,2.5,p.y);
      float valleyMist=1.-smoothstep(-4.,24.,p.y);
      float summitClear=1.-smoothstep(24.,56.,p.y);
      p.xz*=mix(1.,(340.+d*.20)/max(d,1.),blend);
      p.y=mix(p.y,p.y*1.08-cameraPosition.y*.62+min(0.,p.y)*.42,blend);
      fade=mix(1.,smoothstep(1.,24.,p.y+cameraPosition.y),blend);
      vec3 layered=mix(color,deepSky,blend*farLayer*(.20+.22*summitClear));
      layered=mix(layered,haze,blend*(nearLayer*(.12+.72*lower)+farLayer*.22*valleyMist));
      vColor=layered;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying vec3 vColor;varying float fade;
    void main(){gl_FragColor=vec4(vColor,fade);
      #include <colorspace_fragment>
    }`
  });
  // 与原来的山脊共用几何，退出飞行时只释放临时的材质。
  const mesh=new T.Mesh(source.geometry,mat),previous=source.visible;
  mesh.userData.shared=true;mesh.userData.ownMaterial=true;mesh.userData.noOcclude=true;mesh.renderOrder=-5;
  source.visible=false;horizon.add(mesh);
  return ()=>{source.visible=previous;mesh.removeFromParent();disposeMaterial(mat);};
}

// v1.28 外围高空云海浮岛链与天空倾泻云瀑（增强跨区御风/滑翔/御剑飞行层次感，全部 noOcclude=true 且随 Airscape 完整释放）
function buildOuterSkyIslands(parent,park){
  const g=new T.Group();
  g.name='OuterSkyIslandChain';
  parent.add(g);
  const winter=park.season===4,autumn=park.season===3,night=park.light===4,dusk=park.light===3;
  const grassCol=winter?'#e2f2fa':autumn?'#d6ae5e':'#70ad5c';
  const rockCol=night?'#4b5a6c':'#64707a';
  const cloudCol=night?'#6c89ac':dusk?'#ffd7bc':'#f5fafd';
  const b=new Batch(8641);
  const rand=b.rand;

  // 5 座外围高空云岛（严格错开云端浮岛(-4.5,-42)、星穹云殿(24,-66)与西北侧的云海浮岛链）
  const islets=[
    {x:82,y:34.5,z:-108,r:5.2,fall:true,dir:Math.PI*.3},
    {x:108,y:30.5,z:8,r:4.8,fall:true,dir:Math.PI*.72},
    {x:-108,y:36.5,z:-124,r:5.4,fall:true,dir:-Math.PI*.35},
    {x:-124,y:29.5,z:38,r:4.4,fall:false,dir:0},
    {x:142,y:35.5,z:-18,r:4.6,fall:true,dir:Math.PI*.55}
  ];

  const fallMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    customProgramCacheKey:()=>'airscape-skyfall-v1',
    uniforms:{
      clock:park.time,
      deep:{value:rgb(night?'#4987b4':dusk?'#8cbcd0':'#76d6e2')},
      foam:{value:rgb(night?'#d0ecff':dusk?'#ffeedd':'#f7ffff')}
    },
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform float clock;uniform vec3 deep,foam;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x),u.y);}
      void main(){
        float flow=n(vec2(vUv.x*5.5,vUv.y*6.+clock*2.5))*.65+n(vec2(vUv.x*12.,vUv.y*11.+clock*3.9))*.35;
        float edge=smoothstep(0.,.22,vUv.x)*(1.-smoothstep(.78,1.,vUv.x));
        float dissolve=smoothstep(0.,.42,vUv.y)*(1.-smoothstep(.92,1.,vUv.y));
        vec3 col=mix(deep,foam,clamp(smoothstep(.36,.82,flow)*.75+(1.-smoothstep(0.,.52,vUv.y))*.55,0.,1.));
        gl_FragColor=vec4(col,edge*dissolve*(.52+.30*flow));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>}`
  });
  let ownFallMat=true;
  const fallGeo=new T.PlaneGeometry(2.2,17.5,1,8);
  let ownFallGeo=true;

  for(const isl of islets){
    const {x,y,z,r}=isl;
    // 浮岛顶部草台与底部锥形浮岩尖峰（rBottom < rTop 呈倒锥收尖）
    b.tube(x,y-.22,z,r,.44,r*1.02,grassCol,12);
    b.tube(x,y-2.2,z,r*.28,3.6,r*.88,rockCol,9);
    b.tube(x,y-4.9,z,.18,2.2,r*.28,tone(rockCol,.82),7);
    // 岛上小型云松剪影
    firTop(b,x+(rand()-.5)*r*.4,y,z+(rand()-.5)*r*.4,4.2+rand()*2.6,park.season);
    // 绕岛白石小拱与云团托裙
    for(let c=0;c<4;c++){
      const ca=c*TAU/4+rand()*.5;
      b.ell(x+Math.cos(ca)*(r+1.6),y-1.6+rand()*.8,z+Math.sin(ca)*(r+1.6),2.4,1.0,2.0,cloudCol);
    }
    if(isl.fall){
      const fx=x+Math.cos(isl.dir)*(r-.2),fz=z+Math.sin(isl.dir)*(r-.2);
      const f1=new T.Mesh(fallGeo,fallMat);
      f1.position.set(fx,y-8.8,fz);f1.rotation.y=-isl.dir+Math.PI*.5;
      f1.userData.shared=!ownFallGeo;f1.userData.ownMaterial=ownFallMat;f1.userData.noOcclude=true;
      ownFallGeo=false;ownFallMat=false;
      g.add(f1);
      const f2=new T.Mesh(fallGeo,fallMat);
      f2.position.set(fx,y-8.8,fz);f2.rotation.y=-isl.dir+Math.PI*.5+.62;
      f2.userData.shared=true;f2.userData.ownMaterial=false;f2.userData.noOcclude=true;
      g.add(f2);
    }
  }
  const islMesh=b.mesh(g,park.mat,false,false);
  if(islMesh)islMesh.userData.noOcclude=true;
  return g;
}

function mistMaterial(park,blend){
  const color=park.light===4?'#7897b6':park.light===3?'#ffe1cd':park.light===1?'#fff3d5':'#f6ffff';
  const farColor=park.light===4?'#3d5c82':park.light===3?'#c78ca0':park.light===1?'#d2dce2':park.season===4?'#cce2f0':'#b8d5e0';
  return new T.ShaderMaterial({
    // 云片在观察空间展开，四角始终朝向镜头。
    transparent:true,depthWrite:false,side:T.FrontSide,
    customProgramCacheKey:()=>'airscape-mist-v2',
    uniforms:{clock:park.time,sky:{value:rgb(color)},farSky:{value:rgb(farColor)},blend},
    vertexShader:`
      uniform float blend,clock;
      attribute vec3 shape;
      varying vec2 v;
      varying float alpha,seed,depthMix;
      void main(){
        v=uv;seed=shape.z;
        vec3 p=position;
        p.x+=sin(seed+.048*clock)*5.;
        p.z+=cos(seed+.036*clock)*3.;
        vec4 eye=viewMatrix*vec4(p,1.);
        float dist=-eye.z;
        depthMix=smoothstep(48.,148.,dist);
        alpha=blend*.34*smoothstep(20.,58.,dist)*(1.-smoothstep(126.,186.,dist));
        // 每片云的四角共用中心深度。完全透明的四角直接丢到裁剪空间外，避免近处铺满画布。
        if(alpha<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        eye.xy+=v*shape.xy;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float clock;
      uniform vec3 sky,farSky;
      varying vec2 v;
      varying float alpha,seed,depthMix;
      void main(){
        float y=sin(v.x*5.+seed+clock*.067)*.121 + cos(v.x*14.-seed)*.084;
        float r=length(vec2(v.x,(v.y+y)*1.12));
        float edge=(1.-smoothstep(.23,.99,r))*(1.-smoothstep(.78,1.,abs(v.y)));
        vec3 tintCol=mix(sky,farSky,depthMix*.68);
        gl_FragColor=vec4(tintCol,alpha*edge*(.73+.27*cos(seed+v.x*9.)));
        #include <colorspace_fragment>
      }`
  });
}

function cloudBank(k,parent,material){
  const positions=[],uv=[],shape=[],rand=random(187+k*417);
  for(let i=0;i<15;i++){
    const high=i>=11;
    const x=(rand()>.5?1:-1)*(high?(44+rand()*74):(54+rand()*67)),z=-tileLength*(k+rand());
    const y=high?(26+rand()*9.5):(12+rand()*15.5),phase=rand()*TAU;
    const w=high?(24+rand()*18):(18+rand()*23),h=high?(2.6+rand()*3.8):(2.5+rand()*6);
    for(const cy of [-1,1]){
      for(const cx of [-1,1]){
        positions.push(x,y,z);shape.push(w,h,phase);uv.push(cx,cy);
      }
    }
  }
  const g=new T.BufferGeometry(),idx=[];
  for(let i=0;i<positions.length/3;i+=4)idx.push(i,i+1,i+2,i+2,i+1,i+3);
  g.setIndex(idx);
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('shape',new T.Float32BufferAttribute(shape,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mesh=new T.Mesh(g,material);
  // 云在眼空间展开。把垂直半径、横向半径和风的最大漂移都算进球内，
  // 整团都在镜头外时才跳过，不改变每片云的轮廓与淡入距离。
  g.computeBoundingSphere();g.boundingSphere.radius+=49;
  mesh.renderOrder=1;mesh.userData.noOcclude=true;
  parent.add(mesh);
}


// 一群白鸟绕过山腰，领鸟和左右两翼在同一椭圆航迹上保持错距。
// 翼根、腕关节与翼尖分段摆动，滑翔时折起翼尖。
function cranes(parent,park){
  const flock=new T.Group();parent.add(flock);
  const g=new Batch(136);
  const white=park.light===4?'#c5e1f1':'#fffbe9';
  const dark='#263d48',gold='#edac54';
  g.ell(0,0,0,.108,.117,.436,white);
  g.branch([0,.042,-.293],[0,.124,-.673],.064,.033,white,5);
  g.ell(0,.133,-.67,.072,.063,.106,white);
  g.branch([0,.132,-.73],[0,.133,-.946],.035,.002,gold,5);
  for(const side of [-1,1]){
    g.tri([0,0,.23],[0,.018,.58],[.186*side,.017,.47],white);
    g.tri([0,.03,-.209],[.653*side,.071,-.22],[.691*side,.065,.144],white);
    g.tri([0,.03,-.209],[.691*side,.065,.144],[.016*side,.061,.22],white);
    g.tri([.653*side,.071,-.22],[1.066*side,.068,-.109],[.691*side,.065,.144],white);
    for(let j=0;j<5;j++){
      const x=.71+j*.071;
      g.tri([side*x,.061,.048-j*.037],[side*(1.13+j*.033),.12,.331-j*.061],
        [side*(x+.079),.061,.015-j*.038],dark);
    }
    g.tri([side*.691,.065,.144],[side*1.065,.068,-.11],[side*1.11,.073,.191],dark);
  }
  const geo=g.geometry();
  const birds=[];
  for(let j=0;j<5;j++){
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const angle={value:0};
    mat.customProgramCacheKey=()=>'airscape-crane-flap-v1';
    mat.onBeforeCompile=s=>{
      s.uniforms.flap=angle;
      s.vertexShader='uniform float flap;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float span=abs(position.x);
        float wrist=max(0.,span-.68);
        float a=flap;
        float b=flap*.62+.18;
        transformed.x=sign(position.x)*(min(.68,span)*cos(a)+wrist*cos(b));
        transformed.y+=min(.68,span)*sin(a)+wrist*sin(b);
      `);
    };
    const bird=new T.Mesh(geo,mat);bird.userData.ownMaterial=true;
    flock.add(bird);birds.push({bird,angle});
  }
  let escortUntil=-1,escortBlend=0,escortNotified=false;
  return (t,dt=.016)=>{
    const span=82;
    const leadOrbit=.139*t;
    const leadX=-9+Math.sin(leadOrbit)*22;
    const leadLocalS=40+Math.cos(leadOrbit)*24;
    const leadK=Math.round((-park.z-leadLocalS)/span);
    const leadS=leadLocalS+leadK*span;
    const leadY=22.5+4*Math.sin(.106*t+leadK*2.71);
    const ldx=park.x-leadX,ldy=park.y-leadY,ldz=park.z+leadS;
    const nearLead=park.flight?.phase==='flying'&&(ldx*ldx+ldy*ldy+ldz*ldz)<361;
    if(nearLead&&t>escortUntil-3){
      if(!escortNotified&&t>escortUntil){
        escortNotified=true;
        park.events.notice?.('白鹤舒展双翼，加入了你的航线');
        park.events.sfx?.('chime',1);
      }
      escortUntil=t+14;
    }
    if(t>escortUntil+8)escortNotified=false;
    const escorting=park.flight?.phase==='flying'&&t<escortUntil;
    escortBlend=clamp(escortBlend+(escorting?dt*.9:-dt*.6),0,1);
    const fwdX=Math.sin(park.yaw),fwdZ=-Math.cos(park.yaw);
    const rightX=Math.cos(park.yaw),rightZ=Math.sin(park.yaw);
    for(let j=0;j<birds.length;j++){
      const item=birds[j];
      const bird=item.bird,angle=item.angle;
      const index=(j+1)>>1,side=j%2?-1:1;
      const orbit=.139*t-.092*index+.008*side;
      const ox=-9+Math.sin(orbit)*(22+side*index*2.49);
      const localS=40+Math.cos(orbit)*(24+side*index*2.47);
      const k=Math.round((-park.z-localS)/span);
      const os=localS+k*span;
      const oy=22.5+4*Math.sin(.106*t+k*2.71)+.42*index+.62*Math.sin(.426*t+j);
      // 伴飞 V 字编队位置：在旅人双翼左右前方舒展滑翔
      const ex=park.x+fwdX*(5.8-index*1.9)+rightX*(j===0?0:side*(3.2+index*2.1));
      const ez=park.z+fwdZ*(5.8-index*1.9)+rightZ*(j===0?0:side*(3.2+index*2.1));
      const ey=park.y+1.45+index*.35+.35*Math.sin(t*1.6+j);
      const x=mix(ox,ex,escortBlend),z=mix(-os,ez,escortBlend),y=mix(oy,ey,escortBlend);
      let fade=1;
      if(escortBlend<=.25){
        const dzp=-z+park.z;
        const dxp=x-park.x,dyp=y-park.y;
        fade=(1-smooth(31,41,Math.abs(dzp)))*smooth(4,11,Math.sqrt(dxp*dxp+dzp*dzp+dyp*dyp));
      }
      bird.visible=fade>.04;
      if(!bird.visible)continue;
      bird.position.set(x,y,z);
      const oyaw=-orbit-Math.PI/2,eyaw=-park.yaw;
      const yawDiff=Math.atan2(Math.sin(eyaw-oyaw),Math.cos(eyaw-oyaw));
      bird.rotation.set(mix(.061*Math.cos(.106*t+k*2.71),0,escortBlend),oyaw+yawDiff*escortBlend,mix(.14,-(park.flight?.bank||0)*.22,escortBlend),'YXZ');
      bird.scale.setScalar(fade*(j===0?1:.89));
      const stroke=smooth(-.53,.314,Math.cos(.918*t+j*.47));
      angle.value=.062+Math.sin(t*6.71+j*2.32)*stroke*.52;
    }
  };
}

const airSlices=new WeakMap();
export class Airscape{
  constructor(park){
    this.park=park;
    this.fog=park.scene.fog;this.groundFog=park.rig?.baseFogDensity??this.fog.density;
    this.blend={value:0};
    this.root=new T.Group();this.root.name='Airscape';park.scene.add(this.root);
    this.bands=new Map();
    this._bandList=[];
    this._lastCentre=NaN;
    this.restoreMountain=mountainSkirt(park,this.blend);
    this.mist=mistMaterial(park,this.blend);
    this.drawBounds=[];
    this.outerIslands=buildOuterSkyIslands(this.root,park);
    this.fly=cranes(this.root,park);
  }
  _pruneBands(centre,radius){
    const list=this._bandList;
    for(let i=list.length-1;i>=0;i--){
      const band=list[i];
      if(Math.abs(band.k-centre)>radius){
        disposeGroup(band.group);
        this.bands.delete(band.k);
        list.splice(i,1);
      }
    }
  }
  sync(){
    const p=this.park,centre=Math.floor(-p.z/tileLength);
    if(centre===this._lastCentre&&this._cellGeneration===p._cellGeneration)return;
    this._cellGeneration=p._cellGeneration;
    const radius=5;
    if(centre!==this._lastCentre){
      this._lastCentre=centre;
      this._pruneBands(centre,radius);
    }
    for(let k=centre-radius;k<=centre+radius;k++){
      // 开放世界主疆域 z∈[-240,160] (k∈[-4,5]) 由 openworld.js 2D 区块与远景宏壳完整承载，
      // 严禁再铺设旧 sides()/continuation() 双层地面，仅在远北个人林径 (k>5) 补齐两侧谷壁！
      const inOpenWorldBand=k<=5;
      let band=this.bands.get(k);
      const live=p.cells.get(k);
      if(!band){
        const group=new T.Group();this.root.add(group);
        if(!inOpenWorldBand){
          sides(p,k,group);highWoods(p,k,group);
        }
        if(k===0&&p.total>=50)riverbank(p,group);
        cloudBank(k,group,this.mist);
        band={k,group,core:null,source:null,shadow:null};
        this.bands.set(k,band);
        this._bandList.push(band);
      }
      if(!band.core||live!==band.source){
        if(band.core)disposeGroup(band.core);
        band.source=live;band.core=new T.Group();band.group.add(band.core);
        band.shadow=null;
        if(!live){
          if(!inOpenWorldBand)continuation(p,k,band.core);
        }else band.shadow=contactShadows(p,k,live,band.core);
      }
    }
    if(this.extension?.parent){this.extension.removeFromParent();this.extension.geometry.dispose();this.extension=null;}
    this.river=null;
    // 仅处理直接处于世界坐标的静态山谷与接触影。云层、飞鸟、飘带等
    // 在着色器中更新位置的对象不能用初始几何包围盒剔除。
    const bounds=this.drawBounds;
    bounds.length=0;
    if(!p.streamOptions?.legacyAir)for(const band of this._bandList){
      for(const group of [band.group,band.core])for(const mesh of group.children){
        if(!mesh.isMesh||mesh.material===this.mist)continue;
        if(!airSlices.has(mesh))airSlices.set(mesh,staticDrawBounds(mesh,.65));
        bounds.push(airSlices.get(mesh));
      }
    }
  }
  update(dt){
    const p=this.park;
    if(Number.isFinite(p.rig?.baseFogDensity))this.groundFog=p.rig.baseFogDensity;
    const altitude=clamp(p.camera.position.y,0,72);
    const inFlight=!!p.flight?.active;
    const air=inFlight?clamp(p.flight.air,0,1):(p.skyPlace?1:smooth(10,20,altitude));
    const t=smooth(2,28,altitude)*smooth(0,.42,air);
    this.blend.value=t;
    const highAlt=smooth(22,42,altitude);
    // 飞行与高空云岛适度拉开雾距，使十区全貌、远海灯塔与雪峰尽收眼底
    const density=(p.light===4?.0064:p.light===1?.0058:p.light===3?.0055:.0048)*(1-.14*highAlt)+(p.quality===1?.0009:0);
    this.fog.density=mix(this.groundFog,density,Math.max(t,.52*air));
    p.rig.horizon.position.copy(p.camera.position);
    this.sync();
    const list=this._bandList,op=t*.81;
    for(let i=0;i<list.length;i++){
      const sh=list[i].shadow;
      if(sh)sh.material.opacity=op;
    }
    this.fly(p.time.value,dt);
  }
  dispose(){
    this.fog.density=this.park.rig?.baseFogDensity??this.groundFog;
    if(this.extension?.parent){this.extension.removeFromParent();this.extension.geometry.dispose();}
    this.restoreMountain?.();this.restoreMountain=null;
    disposeGroup(this.root);this.bands.clear();this._bandList.length=0;this._lastCentre=NaN;this.mist.dispose();
    this.outerIslands=null;this.drawBounds.length=0;
    this.river=this.extension=null;
  }
}
