// SPDX-License-Identifier: MPL-2.0
// 教练外观与运动解算分离，所有轮廓在模型创建时构建，动作采样时只更新变换。
import * as T from './three.module.min.js';

const tau=Math.PI*2;
function shape(parent,geo,material,x=0,y=0,z=0){
  const mesh=new T.Mesh(geo,material);
  mesh.position.set(x,y,z);
  mesh.castShadow=true;mesh.receiveShadow=true;
  parent.add(mesh);return mesh;
}
function ell(parent,mat,x,y,z,a,b,c,rz=0){
  const m=shape(parent,new T.SphereGeometry(1,20,14),mat,x,y,z);
  m.scale.set(a,b,c);m.rotation.z=rz;return m;
}
// 截面沿局部 Y 轴递增。肩线、腰臀、四肢与鞋面用连续曲面取代圆柱与方盒。
function loft(rows,n=28){
  const pos=[],idx=[];
  rows.forEach(([y,rx,rz=rx,cz=0,cx=0],k)=>{
    for(let j=0;j<n;j++){
      const a=tau*j/n;
      pos.push(cx+rx*Math.cos(a),y,cz+rz*Math.sin(a));
      if(k){
        const p=(k-1)*n+j,q=(k-1)*n+(j+1)%n;
        idx.push(p,p+n,q,q,p+n,q+n);
      }
    }
  });
  const top=(rows.length-1)*n;
  for(let j=1;j<n-1;j++)idx.push(0,j,j+1,top,top+j+1,top+j);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function seam(parent,mat,r,points){
  const curve=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));
  return shape(parent,new T.TubeGeometry(curve,Math.max(10,points.length*4),r,6,false),mat);
}

// 掌缘在指根处略宽，掌根向前臂收圆。局部 +Z 为掌面，最突出处始终为 19 mm。
export function handSurface(wrist,skin,trim){
  shape(wrist,loft([
    [-.085,.016,.006,.002],[-.080,.028,.010,.001],[-.072,.035,.012],
    [-.060,.037,.014],[-.043,.035,.017],[-.029,.033,.019],
    [-.015,.029,.018],[-.005,.025,.018],[.004,.021,.017],[.011,.017,.013]
  ],24),skin);
  // 掌根的圆角贴入前臂，手腕外翻时也保持连接。
  ell(wrist,skin,0,.0008,-.003,.023,.021,.0155);
  // 腕带应环绕前臂。屈腕时不跟随手掌转向，避免掌撑时被墙面切去半圈。
  const cuff=group(wrist);
  shape(cuff,loft([[-.012,.027],[-.010,.031],[-.007,.0315],[.005,.032],[.009,.0325],[.012,.028]],24),trim);
  return cuff;
}

// 大腿和脚踝环带共用衣裤的径向截面，不单独猜测衣物厚度。
const legContour=[[-.10,.26],[-.055,.9],[.03,1.08],[.15,1.16],[.35,1.11],[.62,.98],[.82,.91],[.91,.89],[.96,.87],[1,.86],[1.04,.84],[1.09,.845],[1.16,.86],[1.32,.885],[1.47,.82],[1.7,.705],[1.9,.64],[2,.61],[2.04,.33]];
export function legProfile(at){
  for(let i=1;i<legContour.length;i++){
    const [b,s]=legContour[i];
    if(at<=b){
      const [a,r]=legContour[i-1];
      return r+(s-r)*(at-a)/(b-a);
    }
  }
  return legContour.at(-1)[1];
}
function group(parent){const obj=new T.Group();parent.add(obj);return obj}
// 沿整条肢体构造一层连续表面。肘、膝处按骨骼的局部夹角连续旋转截面，
// 不靠两个圆柱与一个球重叠，伸屈时不会出现端盖或深色接缝。
function contour(parent,mat,leg){
  const rings=leg?legContour:
    [[-.04,.72],[.12,1.10],[.33,1.07],[.53,.97],[.72,.94],[.85,.90],[.91,.855],[.96,.827],[1,.815],[1.04,.814],[1.09,.84],[1.16,.88],[1.3,.90],[1.47,.827],[1.67,.71],[1.87,.605],[2,.54],[2.035,.28]];
  const n=16,g=new T.BufferGeometry(),idx=[],cs=[],ss=[];
  for(let j=0;j<n;j++){cs.push(Math.cos(j*tau/n));ss.push(Math.sin(j*tau/n));}
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){
    const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
    idx.push(a,a+n,b,b,a+n,b+n);
  }
  g.setIndex(idx);
  const coords=new T.BufferAttribute(new Float32Array(rings.length*n*3),3).setUsage(T.DynamicDrawUsage);
  const normals=new T.BufferAttribute(new Float32Array(rings.length*n*3),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',coords);g.setAttribute('normal',normals);
  const skin=shape(parent,g,mat);
  skin.frustumCulled=false;
  const u=new T.Vector3(),v=u.clone(),p=u.clone(),q=u.clone(),r=u.clone(),c=u.clone(),normal=u.clone(),axis=u.clone(),tangent=u.clone();
  let lastRadius;
  return (a,b,d,radius)=>{
    // 手臂运动时双腿常保持不变，直接复用上次的曲面和显存。关节须完全相同。
    if(lastRadius===radius && p.x===a[0] && p.y===a[1] && p.z===a[2] &&
       q.x===b[0] && q.y===b[1] && q.z===b[2] && r.x===d[0] && r.y===d[1] && r.z===d[2])return;
    lastRadius=radius;
    p.fromArray(a);q.fromArray(b);r.fromArray(d);
    u.subVectors(q,p).normalize();v.subVectors(r,q).normalize();
    axis.crossVectors(u,v);
    if(axis.lengthSq()<.0001)axis.crossVectors(u,Math.abs(u.z)<.80?axis.set(0,0,1):axis.set(1,0,0));
    axis.normalize();
    const bend=Math.min(1,Math.max(0,(1-u.dot(v))*.5));
    for(let i=0;i<rings.length;i++){
      const [f,rw]=rings[i];
      if(f<1)c.lerpVectors(p,q,f);else c.lerpVectors(q,r,f-1);
      const m=Math.max(0,Math.min(1,(f-.86)/.28));
      tangent.lerpVectors(u,v,m*m*(3-2*m)).normalize();
      normal.crossVectors(axis,tangent).normalize();
      const rad=rw*radius,weight=bend*Math.max(0,1-Math.abs(f-1)*5);
      // 关节内侧压缩、外侧保留圆弧，避免弯折时内侧鼓成硬球。
      const [fa,ra]=rings[Math.max(0,i-1)],[fb,rb]=rings[Math.min(rings.length-1,i+1)];
      const slope=-(rb-ra)/(fb-fa)*(leg?.15:.16);
      for(let j=0;j<n;j++){
        const x=cs[j],y=ss[j],h=y*rad*(1+weight*(y>0?-.28:.035));
        const h1=axis.x*x,h2=axis.y*x,h3=axis.z*x,k=i*n+j;
        coords.setXYZ(k,c.x+h1*rad+normal.x*h,c.y+h2*rad+normal.y*h,c.z+h3*rad+normal.z*h);
        normals.setXYZ(k,h1+normal.x*y+tangent.x*slope,h2+normal.y*y+tangent.y*slope,h3+normal.z*y+tangent.z*slope);
      }
    }
    coords.needsUpdate=normals.needsUpdate=true;
  };
}

// 只合并同一骨骼上的固定饰件。保留原始三角形和共享材质，换装、眼神、指节和转动独立。
// 不跨骨骼合并，也不碰带 UV 的贴图、透明物、动态属性或需要单独显隐的物件。
export function batchCoachDetails(parent){
  const sets=new Map();
  for(const mesh of parent.children){
    if(!mesh.isMesh || mesh.children.length || mesh.name || !mesh.visible || !mesh.castShadow || !mesh.receiveShadow)continue;
    const mat=mesh.material,geo=mesh.geometry;
    if(!mat.isMeshPhongMaterial || mat.transparent || mat.map || mat.normalMap || mat.vertexColors ||
       !geo.index || !geo.attributes.normal || geo.attributes.position.usage!==T.StaticDrawUsage)continue;
    if(!sets.has(mat))sets.set(mat,[]);
    sets.get(mat).push(mesh);
  }
  const point=new T.Vector3(),normalMatrix=new T.Matrix3();
  for(const [material,meshes] of sets){
    if(meshes.length<2)continue;
    const count=meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
    const indices=meshes.reduce((n,m)=>n+m.geometry.index.count,0);
    const positions=new Float32Array(count*3),normals=new Float32Array(count*3);
    const index=count<65535?new Uint16Array(indices):new Uint32Array(indices);
    let offset=0,at=0;
    for(const mesh of meshes){
      mesh.updateMatrix();
      normalMatrix.getNormalMatrix(mesh.matrix);
      const g=mesh.geometry,{position:p,normal:n}=g.attributes;
      for(let v=0;v<p.count;v++){
        point.fromBufferAttribute(p,v).applyMatrix4(mesh.matrix).toArray(positions,3*(offset+v));
        point.fromBufferAttribute(n,v).applyNormalMatrix(normalMatrix).toArray(normals,3*(offset+v));
      }
      for(let i=0;i<g.index.count;i++)index[at++]=offset+g.index.getX(i);
      offset+=p.count;
      parent.remove(mesh);
      g.dispose();
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(positions,3));
    geo.setAttribute('normal',new T.BufferAttribute(normals,3));
    geo.setIndex(new T.BufferAttribute(index,1));
    shape(parent,geo,material);
  }
}
export function makeOutfit(rig){
  const {root,skinMat:skin,hairMat:hair,hairHighlightMat:gloss,eyeDarkMat:ink,eyeWhiteMat:ivory,cheekMat:rose,topMat:cloth,trimMat:gold,pantsMat:pants}=rig;
  const waist=rig.pelvisNode=group(root),top=rig.torsoNode=group(root),head=rig.headNode=group(root);
  const accent=rig._trackMat(new T.MeshPhongMaterial({color:'#182f39',shininess:8}));
  const blush=rig._trackMat(new T.MeshPhongMaterial({color:'#ed8f79',transparent:true,opacity:.46,depthWrite:false}));
  // 在髋上保留连续裤腰面，向腿根收成柔和弧线。
  shape(waist,loft([[-.085,.068,.062],[-.068,.122,.085],[-.032,.159,.112],[.009,.171,.124],[.04,.154,.115],[.102,.136,.092]],36),pants);
  shape(top,loft([[.399,.098,.073],[.482,.089,.075],[.528,.065,.061,-.003],[.567,.063,.061,-.005],[.631,.069,.066,-.008]],32),skin);
  // 轻运动半拉链上衣，圆肩、侧缝、双层领边、下摆及一枚小树叶。
  shape(top,loft([[-.022,.162,.122],[-.014,.179,.131],[.003,.182,.137],[.032,.18,.132],[.061,.17,.126],[.123,.151,.116],[.192,.15,.113],
    [.289,.171,.13,-.004],[.36,.19,.134,-.005],[.415,.216,.116],[.45,.218,.094],[.474,.195,.082],[.496,.112,.071],[.51,.076,.068]]),cloth);
  const hem=loft([[-.035,.169,.128],[-.029,.18,.135],[-.015,.183,.136],[.009,.184,.139]],36);
  const y=hem.attributes.position;
  for(let i=0;i<y.count;i++)y.setY(i,y.getY(i)-.018*(1-Math.abs(y.getX(i))/.184));
  hem.computeVertexNormals();shape(top,hem,accent);
  shape(top,loft([[.007,.184,.139],[.013,.183,.138]],36),gold);
  shape(top,loft([[.464,.153,.078],[.485,.12,.086],[.509,.085,.077],[.522,.077,.072]],32),cloth);
  shape(top,loft([[.515,.081,.076],[.521,.079,.074]],32),gold);
  seam(top,accent,.004,[[0,.517,-.075],[0,.477,-.091],[0,.426,-.113],[0,.369,-.14],[0,.32,-.14]]);
  ell(top,gold,0,.432,-.119,.008,.017,.004);
  for(const s of [-1,1]){
    seam(top,gold,.0042,[[s*.076,.495,-.058],[s*.13,.48,-.068],[s*.168,.462,-.069],[s*.207,.43,-.054]]);
    seam(top,accent,.003,[[s*.092,.046,-.109],[s*.106,.127,-.085],[s*.119,.215,-.077],[s*.151,.313,-.075]]);
  }
  ell(top,ivory,.089,.364,-.126,.011,.023,.003,-.61).rotation.y=-.38;
  ell(top,gold,.068,.36,-.132,.007,.014,.003,.52);

  // 面部朝向 -Z，发际线随方位变化，眼睛和眉毛始终露出。
  head.position.y=.69;
  shape(head,loft([[-.134,.029,.042,-.027],[-.126,.058,.067,-.025],[-.103,.084,.087,-.019],[-.072,.104,.104,-.011],
    [-.032,.117,.12,-.007],[.02,.119,.121,-.003],[.079,.11,.109],[.113,.078,.09],[.133,.023,.053]],36),skin);
  const cap=new T.SphereGeometry(.137,40,22);
  const p=cap.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const theta=Math.atan2(x,-z),front=Math.max(0,Math.cos(theta));
    const end=2.42-1.30*Math.pow(front,.52)+.08*Math.sin(theta*4);
    const phi=Math.acos(T.MathUtils.clamp(y/.137,-1,1))*end/Math.PI;
    p.setXYZ(i,.136*Math.sin(theta)*Math.sin(phi),.143*Math.cos(phi)+.014,-.151*Math.cos(theta)*Math.sin(phi)+.013);
  }
  cap.computeVertexNormals();shape(head,cap,hair);
  ell(head,hair,0,.107,.126,.081,.071,.075);
  ell(head,gold,0,.12,.096,.071,.047,.051);
  ell(head,hair,0,.134,.139,.086,.073,.083);
  for(let i=-2;i<=2;i++){
    ell(head,i===1?gloss:hair,i*.026,.155,.134,.026,.05,.068,i*.19);
  }
  // 偏分刘海与耳前发束
  for(const s of [-1,1]){
    ell(head,hair,.109*s,.032,-.046,.021,.076,.035,s*.17);
    ell(head,skin,.116*s,-.028,-.002,.022,.033,.022);
    ell(head,rose,.129*s,-.029,-.013,.008,.017,.008);
    ell(head,gold,.121*s,-.056,-.016,.007,.008,.008);
  }
  ell(head,hair,.035,.093,-.098,.082,.039,.042,-.39);
  ell(head,hair,-.074,.079,-.083,.047,.033,.04,.69);
  seam(head,gloss,.0028,[[-.028,.125,-.1],[.012,.111,-.135],[.064,.088,-.14],[.103,.059,-.106]]);
  seam(head,gloss,.0023,[[-.036,.123,-.109],[-.068,.099,-.119],[-.097,.06,-.111]]);
  rig.eyeGroups=[];rig.gazes=[];
  const irisTint=rig._trackMat(new T.MeshPhongMaterial({color:'#673d2c',shininess:16}));
  for(const s of [-1,1]){
    const eye=group(head);
    eye.position.set(.046*s,-.012,-.119);eye.rotation.y=-.36*s;
    rig.eyeGroups.push(eye);
    ell(eye,ivory,0,0,0,.022,.016,.005);
    const iris=group(eye);rig.gazes.push(iris);
    ell(iris,irisTint,0,.001,-.004,.013,.015,.005);
    ell(iris,ink,.0002,.002,-.007,.009,.011,.004);
    ell(iris,ivory,.004,.006,-.011,.0038,.0036,.0016);
    ell(iris,ivory,-.004,-.003,-.011,.0016,.0014,.001);
    seam(eye,hair,.0025,[[-.023,.003,-.001],[-.013,.014,-.004],[0,.017,-.005],[.014,.014,-.004],[.023,.005,-.001]]);
    seam(head,hair,.004,[[.023*s,.025,-.124],[.048*s,.033,-.116],[.073*s,.026,-.101]]);
    ell(head,blush,.068*s,-.046,-.104,.021,.009,.003).rotation.y=-s*.62;
  }
  ell(head,skin,0,-.043,-.124,.012,.012,.012);
  seam(head,rose,.0038,[[-.023,-.072,-.115],[0,-.08,-.114],[.023,-.071,-.115]]);
  // 局部截面按解析骨骼长度缩放，沿身体方向渐细。端部重叠消除关节的缝隙。
  function limb(mat,trim){
    const mesh=group(root),joint=mat?ell(root,mat,0,0,0,1,1,1):group(root);
    if(trim)shape(mesh,loft(trim,18),gold);
    return {mesh,joint};
  }
  for(const side of ['L','R']){
    rig['legShape'+side]=contour(root,pants,true);
    rig['armShape'+side]=contour(root,skin,false);
    rig['thigh'+side]=limb(null);
    rig['shin'+side]=limb(pants,[[.38,.883],[.4,.887]]);
    rig['upperArm'+side]=limb(cloth);
    const sleeve=rig['upperArm'+side].mesh;
    // 袖山收进肩面，抬臂时延续到腋下的曲面。袖口留一道细折边。
    shape(sleeve,loft([[-.607,.16],[-.583,.618],[-.538,.969],[-.472,1.18],[-.398,1.27],[-.276,1.30],
      [-.16,1.26],[-.062,1.193],[-.025,1.228],[.005,1.178],[.048,1.203],[.063,1.161],[.066,1.048]],24),cloth);
    shape(sleeve,loft([[.004,1.197],[.018,1.216],[.034,1.208]],24),gold);
    rig['forearm'+side]=limb(null);
  }
}

// 鞋底与动作解算的接地边界对齐，鞋帮、鞋带和鞋面拼片分层。
export function sneaker(side,upper,sole,trim){
  const ankle=new T.Group();
  ankle.name=side<0?'coach_foot_L':'coach_foot_R';
  shape(ankle,loft([[-.116,.049,.118,-.044],[-.108,.055,.118,-.044],[-.092,.055,.118,-.044]]),sole);
  shape(ankle,loft([[-.092,.054,.116,-.043],[-.077,.053,.116,-.043],[-.062,.05,.105,-.037],[-.04,.045,.069,-.004],[-.026,.043,.047,0]]),upper);
  shape(ankle,loft([[-.034,.046,.049],[-.021,.045,.047],[-.013,.044,.045]]),trim);
  // 依鞋楦曲面取鞋孔与鞋带中点，避免鞋带陷入鞋面只露出几截。
  const lace=(x,t)=>{
    const rx=.045+.005*t,rz=.069+.036*t,z=-.004-.033*t;
    return [x,-.04-.022*t,z-rz*Math.sqrt(1-(x/rx)**2)-.003];
  };
  for(const [a,b] of [[.015,.458],[.46,.905]])for(const s of [-1,1])
    seam(ankle,sole,.0021,[lace(s*.021,a),lace(s*.012,.74*a+.26*b),lace(0,(a+b)/2),lace(-s*.012,.26*a+.74*b),lace(-s*.021,b)]);
  seam(ankle,trim,.002,[[side*.051,-.068,-.046],[side*.054,-.078,-.015],[side*.047,-.074,.017],[side*.038,-.066,.035]]);
  return ankle;
}

// 层峦、湖面、杉林与晨光廊架。重复木构和树木按几何形状合批，静态场景不占用动画循环。
export function porch(stage){
  const group=stage.envGroup, batches=new Map();
  const box=new T.BoxGeometry(), crown=new T.ConeGeometry(1,1,9), globe=new T.IcosahedronGeometry(1,1);
  const pot=new T.CylinderGeometry(1,.7,1,16), peg=new T.CylinderGeometry(1,1,1,12);
  const sky=new T.MeshBasicMaterial({color:'#ffefb4',fog:false,toneMapped:false});
  const daylight=new T.MeshLambertMaterial({flatShading:true});
  const distant=new T.MeshBasicMaterial({toneMapped:false});
  const temp=new T.Object3D();
  let seed=2749;
  const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  function add(geom,color,x,y,z,w,h,d,rz=0,ry=0,mat=daylight){
    let batch=batches.get(geom);
    if(!batch){batch={transforms:[],colors:[],mat};batches.set(geom,batch)}
    temp.position.set(x,y,z);temp.rotation.set(0,ry,rz);
    temp.scale.set(w,h,d);temp.updateMatrix();
    batch.transforms.push(temp.matrix.clone());batch.colors.push(new T.Color(color));
  }
  const plank=(...p)=>add(box,...p);
  stage.scene.fog=new T.FogExp2('#f5ebd2',.041);
  const dome=new T.SphereGeometry(67,48,32);
  const colors=[],v=dome.attributes.position;
  for(let i=0;i<v.count;i++){
    const t=Math.min(1,Math.max(0,v.getY(i)/18));
    const skyColor=new T.Color('#ffedc3').lerp(new T.Color('#81c7d2'),Math.pow(t,.72));
    colors.push(skyColor.r,skyColor.g,skyColor.b);
  }
  dome.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  shape(group,dome,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,toneMapped:false,fog:false}));
  ell(group,sky,-7.6,5.5,18,1.22,1.22,1.22);
  const ridge=new T.IcosahedronGeometry(1,1);
  const distantPine=new T.ConeGeometry(1,1,6);
  const mist=new T.IcosahedronGeometry(1,1);
  for(let k=0;k<16;k++){
    const x=(rnd()-.55)*42,z=27+rnd()*5;
    const y=4.5+rnd()*5;
    for(let j=0;j<5;j++)add(mist,'#fff3dd',x+j*.63,y+.08*rnd(),z,1.16,.14+.29*rnd(),.53,0,0,distant);
  }
  // 前后两个观察方向都保留低对比山谷，避免侧机位看到无边底色。
  for(let k=0;k<3;k++){
    for(let i=0;i<57;i++){
      const a=(i+rnd()*.38)/57*tau,dist=32-k*7+rnd()*3;
      const h=3.6+(1+Math.sin(5*a+k*1.2))*(3.15-k*.73)+rnd()*2-k*.82;
      const x=Math.sin(a)*dist,z=Math.cos(a)*dist;
      add(ridge,['#98b8b3','#719f99','#568f87'][k],x,-2,z,4+rnd()*2,h,4.5,0,a,distant);
      if(k===2){
        for(let l=0;l<11;l++){
          const ang=a+l*.012;
          add(distantPine,l%2?'#488477':'#659984',Math.sin(ang)*14,h*.26-.75,Math.cos(ang)*14,.36,1+rnd()*1.53,.36,0,ang,distant);
        }
      }
    }
  }
  const lake=shape(group,new T.CircleGeometry(28,60),new T.MeshBasicMaterial({color:'#92cfc2',toneMapped:false}),0,-.92,0);
  lake.rotation.x=-Math.PI/2;
  for(let k=0;k<115;k++){
    const x=(rnd()-.58)*25,z=(rnd()-.3)*18;
    plank(k%4?'#b7e4ce':'#ffeeb6',x,-.915,z,.18+rnd()*1.06,.002,.012+rnd()*.04);
  }
  for(const [x,z,h] of [[-4.45,2,5],[4.25,2.4,4.3],[5,4,5.2],[-6.8,1.2,5.3],[6.1,-3.5,6],[-4.5,-3.9,4.8],[-2.6,5.9,3.4],[-3.5,6.6,4.4],[2.8,7,3.5],[-6,2.2,5],[-7,-3.1,4.6],[-8,.8,3.15],[-8,4.2,3.4],[6,-1.9,3.2]]){
    add(globe,'#70905d',x,-1.19,z,1.95,.82,1.4);
    add(peg,'#714931',x,-.85+h*.49,z,.063,h,.063);
    for(let i=0;i<6;i++){
      const wide=h*(.218-.024*i);
      const col=['#2d6555','#387955','#40815c','#528e5c','#659866','#83ab65'][i];
      const y=-.65+h*(.39+i*.104);
      add(crown,col,x,y,z,wide*.91,.4*h,wide*.92,0,rnd());
      for(let j=0;j<9;j++){
        const a=j*tau/9+i*.41, l=wide*(.59+.25*rnd());
        add(crown,col,x+l*Math.cos(a),y-h*(.096+rnd()*.055),z+l*Math.sin(a),wide*.32,h*.157,wide*.33,.52,-a);
      }
    }
  }
  // 四角梁柱与横栏，仅出现在视野边缘。
  for(const x of [-2.5,2.5])for(const z of [-2.15,2.15]){
    plank('#774632',x,1.53,z,.155,3.14,.155);
    plank('#51382e',x,.155,z,.203,.31,.20);
    for(const y of [.31,.365,2.44,2.7])plank('#d6a369',x,y,z,.184,.027,.186);
    plank('#925938',x,2.78,z,.26,.16,.31);
  }
  for(const s of [-1,1]){
    plank('#744630',0,2.95,s*2.15,5.45,.2,.18);
    plank('#744630',s*2.5,2.95,0,.18,.2,4.66);
    for(const [y,size,col] of [[.125,.065,'#704332'],[.54,.074,'#835339'],[.585,.018,'#dcad6e']]){
      if(s>0)plank(col,0,y,s*2.16,5.2,size,.087);
      if(s<0)plank(col,s*2.5,y,0,.087,size,4.32);
    }
    for(let k=-8;k<=8;k++){
      if(s>0)plank('#905736',k*.28,.28,s*2.16,.032,.55,.037);
      if(s<0)plank('#905736',s*2.5,.28,k*.24,.037,.55,.032);
    }
  }
  // 木地板、窄缝、木纹。其表面低于垫面，接触计算的零点不变。
  for(let i=0;i<17;i++){
    const z=(i-8)*.31;
    plank(['#c69260','#ce9d6e','#d1a675','#d7ac7e'][i%4],0,-.048,z,5.32,.076,.306);
    for(let j=0;j<8;j++)plank(j%3?'#ba895e':'#e2b684',(rnd()-.5)*4.85,-.0095,z+(rnd()-.5)*.287,.15+rnd()*.65,.0005,.002);
  }
  plank('#648b80',0,-.004,.135,2.12,.008,2.56);
  for(const s of [-1,1]){
    plank('#b8d2af',s*1.016,.0005,.135,.009,.0008,2.47);
    plank('#b8d2af',0,.0005,.135+s*1.235,2.04,.0008,.009);
    for(let i=0;i<11;i++)plank('#9ab49a',s*.972,.0005,.135+(i-5)*.224,.043,.0008,.006);
  }
  // 盆栽、木凳、叠毛巾、水壶。
  function plant(x,z,sc){
    add(pot,'#ad613f',x,.151*sc,z,.159*sc,.319*sc,.159*sc);
    add(peg,'#e4b48a',x,.293*sc,z,.168*sc,.037*sc,.168*sc);
    for(let k=0;k<24;k++){
      const a=k*2.4,r=(.08+rnd()*.14)*sc;
      add(globe,['#295c47','#5c954d','#8aaf56','#40773b'][k%4],x+Math.cos(a)*r,(.45+rnd()*.22)*sc,z+Math.sin(a)*r,.054*sc,(.17+rnd()*.15)*sc,.036*sc,1.02-rnd()*.86,a);
    }
  }
  plant(1.86,1.38,1.3);plant(1.5,1.64,.74);plant(-2.04,-1.52,1.25);plant(-2,1.82,.83);
  plank('#965531',-1.51,.286,1.32,.76,.075,.39);
  for(const s of [-1,1])plank('#74412c',-1.51+s*.29,.136,1.32,.067,.28,.29);
  for(let i=0;i<2;i++)plank(i?'#eee6ce':'#659688',-1.66,.36+.06*i,1.3,.33,.06,.259);
  add(peg,'#5e978b',-1.30,.47,1.30,.062,.30,.062);
  add(peg,'#efcb85',-1.30,.64,1.30,.044,.047,.044);
  for(const [g,b] of batches){
    const draw=new T.InstancedMesh(g,b.mat,b.transforms.length);
    b.transforms.forEach((m,i)=>{draw.setMatrixAt(i,m);draw.setColorAt(i,b.colors[i]);});
    draw.receiveShadow=draw.castShadow=b.mat===daylight;
    group.add(draw);
  }
  // 稳定的接地阴影，避免大块硬边椭圆。
  const radial=new T.PlaneGeometry(1,1);
  const shadowMat=()=>new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{alpha:{value:.38}},
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 vUv;uniform float alpha;void main(){float f=1.-smoothstep(.04,.50,distance(vUv,vec2(.5)));gl_FragColor=vec4(.055,.12,.1,f*alpha);}'
  });
  stage.contactShadow=shape(group,radial,shadowMat(),0,.002,0);
  stage.contactShadow.rotation.x=-Math.PI/2;
  stage.footShadows=[0,1].map(()=>{const m=shape(group,radial,shadowMat(),0,.0025,0);m.rotation.x=-Math.PI/2;m.scale.set(.28,.42,1);return m});
  // 手掌的接触阴影只落在真正接触的支撑面上，不能反过来投影到手指。
  stage.handShadows=[0,1].map(()=>{
    const m=shape(group,radial,shadowMat(),0,0,0);
    m.visible=m.castShadow=m.receiveShadow=false;return m;
  });
  for(const m of [stage.contactShadow,...stage.footShadows])m.castShadow=m.receiveShadow=false;
}
