// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch,TAU,tint} from './geometry.js';
import {random,mix} from './atlas.js';
import {sageSculpture} from './sagefigureart.js';
import {addPaper,addLetter} from './sageinscriptions.js';
import {starryStudy} from './starstudy.js';

const PI=Math.PI;
function mapPlane(scene,x,y,z,w,h,width,height,draw){
  const face=document.createElement('canvas');
  face.width=width;face.height=height;
  const ctx=face.getContext('2d');draw(ctx,width,height);
  const map=new T.CanvasTexture(face);map.colorSpace=T.SRGBColorSpace;
  const paper=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));
  paper.position.set(x,y,z);scene.add(paper);
  return paper;
}
function panorama(c,w,h,k,night){
  const r=random(813+k),east=k<2;
  c.fillStyle=night?'#081f33':'#eec897';c.fillRect(0,0,w,h);
  const grad=c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,night?'#102445':['#81aaae','#67a7ac','#658996','#8599b0'][k]);
  grad.addColorStop(.63,night?'#536480':['#ffebc2','#e6ecc8','#eeb890','#ffdbc4'][k]);
  grad.addColorStop(.81,night?'#435b66':'#efd6b8');grad.addColorStop(1,night?'#1c3b46':'#517175');
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  if(night){
    for(let i=0;i<160;i++){
      c.fillStyle='rgba(234,238,255,'+(.22+r()*.72)+')';c.beginPath();
      c.arc(r()*w,r()*h*.6,.34+r()*1.41,0,TAU);c.fill();
    }
  }
  const sunX=.70*w,sunY=.295*h;
  const flare=c.createRadialGradient(sunX,sunY,0,sunX,sunY,h*.32);
  flare.addColorStop(0,night?'#bcd5f4b3':'#fff8d8e8');flare.addColorStop(1,night?'#709abb00':'#ffce7000');
  c.fillStyle=flare;c.fillRect(0,0,w,h);
  c.beginPath();c.arc(sunX,sunY,h*.065,0,TAU);c.fillStyle=night?'#dfedff':'#fffae8';c.fill();
  const colors=night?['#425779','#384e65','#283f59','#1a3543']:['#d9bf9e','#a3a790','#748e83','#426563'];
  for(let j=0;j<4;j++){
    c.beginPath();c.moveTo(0,h);
    const phase=r()*TAU;
    for(let m=0;m<=w;m+=3){
      const amp=east?1:.62;
      const y=(.46+j*.078+amp*(.087*Math.sin(phase+m*.013)+.04*Math.cos(1.34*phase+m*.026)+.021*Math.sin(m*.064+phase)+r()*.008))*h;
      c.lineTo(m,y);
    }
    c.lineTo(w,h);c.closePath();c.fillStyle=colors[j];c.fill();
  }
  if(k===0){
    // 与院外庭塔呼应，远景透过月洞窗可见。前景为木制窗棂。
    c.fillStyle=night?'#142a3f':'#426365';
    const u=w*.255;
    for(let n=0;n<5;n++){
      const y=h*(.602-n*.056),a=h*(.063-n*.0073);
      c.fillRect(u-a*.67,y,a*1.34,h*.059);
      c.beginPath();c.moveTo(u-a,y);c.lineTo(u-a*1.21,y-h*.014);
      c.quadraticCurveTo(u,y-h*.002,u+a*1.21,y-h*.014);
      c.lineTo(u+a,y);c.lineTo(u+a*.68,y+4);c.lineTo(u-a*.68,y+4);c.closePath();c.fill();
      c.fillStyle=night?'#f6c376':'#ffe2a9';
      for(let m=-1;m<2;m++)c.fillRect(u+a*.37*m-2.5,y+h*.009,5,h*.018);
      c.fillStyle=night?'#142a3f':'#426365';
    }
    c.fillRect(u-2,h*.33,4,h*.059);
    c.beginPath();c.arc(u,h*.33,5,0,TAU);c.fill();
  }
  if(!east){
    c.fillStyle=night?'#213b51':'#7ea5a7';c.fillRect(0,h*.681,w,h*.319);
    if(k===2){
      // 运河对岸的阶梯山墙与水中灯影。
      for(let j=0;j<12;j++){
        const x=j*w/12,y=h*(.395+r()*.176),bw=w/12-3;
        c.fillStyle=night?(j%2?'#2a3649':'#344257'):(j%2?'#96594a':'#9f7557');
        c.fillRect(x,y,bw,h*.682-y);
        for(let u=0;u<4;u++)c.fillRect(x+u*7,y-9*(1+u),bw-u*14,10);
        c.fillStyle=night?'#deb675':'#ffdd9b';
        for(let u=0;u<3;u++){
          for(let v=0;v<3;v++)if(r()>.33)c.fillRect(x+9+u*17,y+v*24+10,8,15);
          c.fillStyle=night?'#e8bd8750':'#ffdda840';c.fillRect(x+9+u*17,h*.689,8,r()*100+9);
        }
      }
    }else{
      // 海崖远处的灯塔与归帆。
      const cx=w*.205,cy=h*.636;
      c.fillStyle=night?'#142937':'#47676b';c.beginPath();c.moveTo(0,cy-34);c.lineTo(cx+18,cy-12);c.lineTo(cx+84,cy+43);c.lineTo(0,cy+42);c.fill();
      for(let j=0;j<5;j++){
        c.fillStyle=j%2===0?(night?'#9e9da6':'#f8eace'):'#a94831';
        c.fillRect(cx-17+j*1.35,cy-28-j*22,34-j*2.7,23);
      }
      c.fillStyle='#ffdf83';c.fillRect(cx-10,cy-131,20,17);
      c.fillStyle='#3d4450';c.fillRect(cx-13,cy-138,26,8);
      c.fillStyle=night?'#e6ccb6':'#fff1ce';
      c.beginPath();c.moveTo(.766*w,.732*h);c.lineTo(.82*w,.65*h);c.lineTo(.816*w,.732*h);c.fill();
    }
    for(let j=0;j<270;j++){
      c.fillStyle=night?'#759cb144':'#ddefd56e';c.fillRect(r()*w,h*(.68+r()*.32),r()*51,1+r()*2);
    }
  }
  if(k===1){
    for(let j=0;j<8;j++){
      c.save();c.translate(j%2?w*.91:w*.13,h);c.rotate((r()-.5)*.47);c.fillStyle=night?'#1c4244':'#376548';
      c.globalAlpha=.8;
      for(let u=0;u<7;u++){
        c.fillRect(-3,-u*128,7,126);
        for(let n=0;n<5;n++){
          c.save();c.translate(0,-u*128);c.rotate((1.2*r()+.4)*(n%2?1:-1));
          c.beginPath();c.ellipse(0,-39,4,44,0,0,TAU);c.fill();c.restore();
        }
      }
      c.restore();
    }
  }else{
    c.strokeStyle=night?'#b4cad8':'#657c6e';c.lineWidth=3;
    for(const [u,v] of [[.33,.34],[.27,.30],[.245,.371]]){
      c.beginPath();c.moveTo(u*w-13,v*h-6);c.lineTo(u*w,v*h);c.lineTo(u*w+16,v*h-8);c.stroke();
    }
  }
}

function volume(b,x,y,z,w,h,d,ink,gold='#d8b062'){
  b.box(x,y,z,w-.026,h-.017,d-.014,'#e7cf9f');
  for(let sign of [-1,1])b.box(x,y+h*.5*sign,z,w,.014,d,ink);
  b.box(x-w*.5,y,z,.021,h,d,ink);b.box(x,y,z+d/2,w,h,.012,ink);
  for(const q of [-.39,-.31,.30,.39])b.box(x+q*w,y,z+d/2+.009,.009,h,.005,gold);
}

function zoneProp(space,index,b,l){
  const x=-.63,z=.03,y=.535,brass='#ce8b37',dark='#483831';
  const movable=new Batch(951);let center;
  function circle(batch,x,y,z,rad,thick,col,arc=TAU,count=36){
    const pt=a=>[x+Math.sin(a)*rad,y+Math.cos(a)*rad,z];
    for(let n=0;n<count;n++)batch.branch(pt(arc*n/count),pt(arc*(n+1)/count),thick,thick,col,6);
  }
  if(index===0){
    b.ell(x,y+.035,z,.247,.053,.185,'#af3f2a',[0,.08,0],0,true);
    b.tube(x,y+.066,z,.212,.028,.202,brass,18);
    b.ell(x,y+.173,z,.202,.155,.147,'#b46836',[0,-.24,0],0,true);
    b.ell(x,y+.194,z+.128,.16,.013,.018,'#452717',[0,-.24,0]);
    for(const d of [-1,1]){
      b.ell(x+d*.127,y+.191,z+.117+d*.027,.033,.031,.023,'#572b1d');
      b.ell(x+d*.056,y+.302,z,.075,.048,.051,'#7f412a');
    }
    for(let j=0;j<7;j++){
      const a=PI*(j-3)/8;
      b.ell(x+.088*Math.sin(a),y+.138+.047*Math.cos(a),z+.131,.006,.005,.007,'#efb474');
    }
    movable.branch([-.016,.008,.013],[.337,.088,.015],.014,.009,'#905531',8);
    movable.ell(.344,.091,.018,.049,.045,.045,'#e8c69c',undefined,0,true);
    center=[x-.363,y+.326,z];
    b.tube(x-.36,y+.159,z,.026,.327,.021,dark,9);
    b.tube(x-.36,y+.023,z,.072,.046,.059,brass,9);
    b.tube(x-.36,y+.321,z,.044,.038,.036,brass,9);
  }else if(index===1){
    b.box(x,y+.033,z,.417,.066,.264,dark,[0,.25,0]);
    b.tube(x-.046,y+.064,z,.112,.003,.112,'#292921',21);
    b.tube(x-.046,y+.069,z,.081,.002,.081,'#111e25',21);
    b.box(x+.105,y+.077,z+.004,.056,.018,.193,'#1f292a',[0,.24,0]);
    for(let j=0;j<5;j++)b.box(x+.081+j*.008,y+.088,z-.07+j*.028,.024,.004,.008,brass,[0,.3,0]);
    movable.branch([0,0,0],[-.173,.33,-.012],.014,.013,'#bd753c',10);
    movable.branch([-.18,.339,-.012],[-.191,.37,-.014],.014,.014,brass);
    movable.branch([0,0,0],[.03,-.055,.001],.018,.006,'#d5b587',8);
    movable.branch([.025,-.045,.001],[.043,-.079,.001],.009,.001,'#181c20',8);
    center=[x-.08,y+.152,z];
    b.tube(x-.219,y+.182,z-.041,.02,.36,.021,dark,9);
    b.tube(x-.219,y+.028,z-.041,.066,.048,.051,brass,9);
    b.branch([x-.219,y+.335,z-.041],[x-.161,y+.333,z],.016,.01,brass,7);
  }else if(index===2){
    b.box(x,y+.028,z,.43,.057,.24,dark);
    b.box(x,y+.071,z,.286,.032,.169,brass);
    b.tube(x,y+.172,z,.035,.171,.026,brass,12);
    circle(b,x,y+.347,z,.194,.014,dark);
    for(let n=0;n<12;n++){
      const a=TAU*n/12;
      b.ell(x+.18*Math.sin(a),y+.347+.18*Math.cos(a),z+.013,.006,.006,.006,brass);
    }
    circle(movable,0,0,0,.156,.012,brass);
    movable.tube(0,0,0,.149,.015,.149,'#609a9c',36,[PI/2,0,0]);
    movable.ell(-.066,.076,.016,.041,.009,.006,'#ddf3d7',[0,0,.69]);
    movable.branch([-.154,0,0],[.154,0,0],.003,.003,'#c9dfbb');
    center=[x,y+.347,z];
  }else{
    for(let n=0;n<3;n++){
      const a=n*TAU/3;
      b.branch([x+.169*Math.cos(a),y,z+.15*Math.sin(a)],[x,y+.249,z],.019,.014,dark);
      b.tube(x+.169*Math.cos(a),y+.014,z+.15*Math.sin(a),.026,.033,.023,brass,8);
    }
    b.tube(x,y+.278,z,.048,.107,.026,brass,11);
    movable.tube(0,0,0,.042,.46,.071,brass,16,[0,0,1.16]);
    movable.tube(-.213,.092,0,.081,.035,.081,dark,16,[0,0,1.16]);
    movable.tube(-.232,.1,0,.064,.006,.064,'#4d7483',16,[0,0,1.16]);
    movable.tube(.211,-.092,0,.056,.025,.056,dark,16,[0,0,1.16]);
    movable.tube(.247,-.107,0,.034,.066,.034,brass,15,[0,0,1.16]);
    center=[x,y+.335,z];
  }
  const m=movable.mesh(space.scene,new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.12}),true,true);
  m.name='SageDeskObject';m.position.set(...center);space.object=m;
  space.objectBase=m.position.clone();
  space.anchors.object=[x,y+[.2,.17,.32,.29][index],z,.258];
}

export function chamber(space,index,night,eco){
  if(index===4)return starryStudy(space,night,eco);
  const {scene}=space,east=index<=1,monk=index===0,scholar=index===1,r=random(354+index);
  const b=new Batch(513),l=new Batch(336),glows=space.glows=[];
  const wood=['#773a23','#714537','#563322','#52342a'][index],gold='#be965a',
        tea=['#53917a','#869d87','#6d88a2','#cb9d5e'][index],
        wall=['#c28246','#a9997b','#7b5b46','#45625f'][index],
        rug=['#8b4027','#356662','#40636c','#a94938'][index],dark='#422a21',cream='#f2d9a4';
  scene.background=new T.Color(night?'#1d2733':'#ac7d52');
  const key=new T.DirectionalLight(night?'#ffd3a2':'#ffe6c0',night?2.12:2.29);
  key.position.set(-1.44,2.36,1.33);key.target.position.set(.15,.72,-.6);
  key.castShadow=!eco;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-2.31,right:2.31,top:2.45,bottom:-2.17,near:.68,far:9});
  key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00038;key.shadow.normalBias=.01;
  const rim=new T.DirectionalLight(night?'#a9cfff':'#ffdc9a',night?2.25:2.49);
  rim.position.set(1.9,2.82,-2.22);
  scene.add(key,key.target,rim,new T.HemisphereLight(night?'#c5c3df':'#ffe4d0','#d59c70',night?.96:1.21));
  const bounce=new T.DirectionalLight('#c5daf9',night?.67:.97);bounce.position.set(2,.95,1.18);scene.add(bounce);
  for(let j=0;j<27;j++){
    const x=-3.91+j*.3;
    b.box(x,-.063,0,.294,.122,7,tint(wood,'#bd8050',r()*.55));
  }
  b.box(0,3.51,0,7.91,.176,6.8,dark);
  b.box(0,1.74,-2.88,7.86,3.5,.16,wall);
  for(const d of [-1,1]){
    b.box(3.52*d,1.72,0,.16,3.47,6.2,wall);
    for(const z of [-2.6,-.64,1.8])b.box(3.33*d,1.72,z,.2,3.46,.2,wood);
    for(const y of [.18,.58,2.9,3.2])b.box(3.36*d,y,.1,.14,.154,5.79,wood);
  }
  for(const y of [.15,.48,2.93,3.17])b.box(0,y,-2.7,7.37,.14,.17,wood);
  for(const z of [-1.87,-.33,1.14])b.box(0,3.21,z,7.1,.24,.183,wood);
  for(const x of [-2.97,-1.265,1.265,2.97]){
    b.tube(x,1.67,-2.61,.119,3.43,.12,wood,10);
    for(const y of [.2,.35,2.87,3.04])b.tube(x,y,-2.61,.147,.073,.146,gold,10);
  }
  // 框景。东面的圆窗嵌入实木花格，西面的十字窗格衬着水岸与晚霞。
  if(east){
    if(monk){
      // 靛青檀木错金束腰，廊柱内侧有嵌花格扇。
      for(let side of [-1,1]){
        const x=side*1.994;
        b.box(x,1.686,-2.769,1.291,2.44,.084,'#28413d');
        for(let sign of [-1,1]){
          const ex=x+.485*sign;
          b.box(ex,1.651,-2.687,.035,2.53,.062,gold);
          b.box(ex+.093*sign,1.651,-2.681,.028,2.53,.058,'#72462b');
          for(let j=0;j<11;j++){
            b.box(ex+.049*sign,.526+j*.224,-2.659,.103,.103,.021,wood,[0,0,PI/4]);
            b.box(ex+.049*sign,.526+j*.224,-2.642,.037,.037,.015,'#bc9255',[0,0,PI/4]);
          }
        }
      }
      for(let n=0;n<3;n++){
        b.box(0,2.961+n*.114,-2.395,6.62,.095,.22,n===1?gold:wood);
      }
      for(let j=-8;j<=8;j++){
        const x=j*.364;
        b.box(x,3.023,-2.249,.153,.153,.042,'#29544c',[0,0,PI/4]);
        b.box(x,3.023,-2.219,.079,.079,.046,gold,[0,0,PI/4]);
      }
    }
    const light=mapPlane(scene,0,1.765,-2.655,2.37,2.37,768,768,(c,w,h)=>{
      c.save();c.beginPath();c.arc(w/2,h/2,w/2,0,TAU);c.clip();panorama(c,w,h,index,night);c.restore();
    });
    light.material.alphaTest=.45;
    for(let j=0;j<3;j++){
      const rad=[1.19,1.09,1.235][j],thick=[.065,.012,.024][j];
      for(let n=0;n<64;n++){
        const p=m=>[Math.sin(m*TAU/64)*rad,1.765+Math.cos(m*TAU/64)*rad,-2.56];
        b.branch(p(n),p(n+1),thick,thick,j===0?wood:gold,7);
      }
    }
    for(const d of [-1,1]){
      for(const x of [.80,.91,.97]){
        const len=2*Math.sqrt(1.16**2-x*x);
        b.box(x*d,1.765,-2.55,.034,len,.04,wood);
      }
      for(let n=-3;n<=3;n++)b.box(.91*d,1.765+n*.198,-2.54,.27,.027,.044,wood);
      mapPlane(scene,1.973*d,1.651,-2.661,.716,2.11,256,762,(c,w,h)=>{
        c.fillStyle=scholar?'#d6c8aa':'#f1d9a8';c.fillRect(0,0,w,h);
        c.strokeStyle='#a58855';c.lineWidth=3;c.strokeRect(19,17,w-38,h-34);
        if(monk){
          c.lineWidth=1;c.strokeRect(24,22,w-48,h-44);
          c.fillStyle='#aa925369';c.strokeStyle='#b69e63';c.lineWidth=1.3;
          for(let k=-3;k<=3;k++){
            c.beginPath();c.moveTo(128,712);c.quadraticCurveTo(119+k*23,664,128+k*24,623+Math.abs(k)*16);c.quadraticCurveTo(167+k*21,673,128,712);c.fill();c.stroke();
          }
        }
        const label=monk?(d<0?'松风入座':'明月在心'):(d<0?'知行合一':'事上磨炼');
        c.font='bold 114px KaiTi, STKaiti, SimSun, serif';c.textAlign='center';
        c.fillStyle='#3e3932';[...label].forEach((s,i)=>c.fillText(s,128,142+117*i));
        const stamp=monk&&d===1?175:46;
        c.fillStyle='#a74128';c.fillRect(stamp,532,48,48);
        c.font='36px SimSun, serif';c.fillStyle='#f2e2bb';c.fillText('林',stamp+24,569);
      });
      for(const y of [.57,2.721])b.tube(1.973*d,y,-2.651,.043,.866,.042,wood,9,[0,0,PI/2]);
    }
  }else{
    mapPlane(scene,0,1.754,-2.662,2.421,2.38,768,768,(c,w,h)=>panorama(c,w,h,index,night));
    for(let i=0;i<7;i++){
      const u=-1.204+i*.401;
      if(i!==3)b.box(u,1.756,-2.589,i%2?.033:.064,2.469,.061,wood);
      if(i!==1&&i!==3&&i!==5)b.box(0,1.756+u,-2.579,2.421,.061,.062,wood);
    }
    b.box(0,.55,-2.58,2.65,.15,.42,wood);
    for(const d of [-1,1]){
      const x=2.167*d;
      b.box(x,1.564,-2.622,1.52,2.93,.23,dark);
      for(const a of [-.754,.754])b.box(x+a,1.531,-2.383,.106,3.06,.45,wood);
      for(let shelf=0;shelf<5;shelf++){
        const y=.215+.544*shelf;
        b.box(x,y,-2.41,1.52,.085,.45,wood);
        for(let i=0;i<13;i++){
          const h=.244+r()*.19,cx=x-.642+i*.108,
            color=['#703528','#3c5241','#475269','#965130','#6d4132','#85745c'][(i+shelf*2)%6];
          b.box(cx,y+h/2+.041,-2.386,.097,h,.29,color);
          for(const q of [.05,h-.05])b.box(cx,y+q+.04,-2.23,.09,.016,.017,gold);
        }
      }
    }
  }
  // 低柜、花器、两盏灯，前后层次由实际光源与桌下阴影建立。
  for(const d of [-1,1]){
    const x=1.626*d,z=-1.765;
    b.box(x,.47,z,.83,.114,.62,wood);
    for(const a of [-1,1])for(const c of [-1,1])b.box(x+a*.335,.235,z+c*.226,.076,.463,.077,dark);
    if(d<0){
      b.tube(x,.656,z,.116,.254,.169,tea,12);
      b.tube(x,.827,z,.17,.105,.074,tea,12);
      b.tube(x,.949,z,.076,.156,.063,tea,12);
      for(let i=0;i<7;i++){
        const end=[x+.334+.14*(r()-.5),1.196+.13*r(),z+.35*(r()-.5)];
        b.branch([x,.987,z],end,.012,.005,'#3c6242',6);
        for(let q=0;q<4;q++){
          const j=.46+q*.104;
          b.ell(mix(x,end[0],j)+(q%2?.061:-.061),mix(.987,end[1],j),mix(z,end[2],j),.114,.031,.053,tint('#3a5941','#91a55b',r()),[0,q*.31,q%2?.41:-.41]);
        }
        if(i%2===0)for(let n=0;n<6;n++)b.ell(end[0]+.048*Math.sin(n*1.047),end[1],end[2]+.048*Math.cos(n*1.047),.04,.039,.035,scholar?'#e3a49c':'#ead3a3');
      }
    }else{
      for(let n=0;n<3;n++)volume(b,x,.58+n*.095,z,.57,.077,.339,[rug,'#425059','#775439'][n]);
      b.tube(x,.853,z,.077,.104,.143,tea,11);b.tube(x,.911,z,.147,.022,.158,gold,10);
      if(monk){
        b.branch([x,.885,z],[x-.07,1.178,z],.006,.005,dark);
        l.ell(x-.07,1.182,z,.007,.009,.007,'#ed863e');
      }
      else b.ell(x,.98,z,.068,.088,.072,'#c3683b');
    }
    const cx=(east?1.068:1.31)*d,cz=-1.24;
    b.tube(cx,2.797,cz,.009,1.07,.01,gold,6);
    for(const y of [2.048,2.434])b.tube(cx,y,cz,.139,.039,.134,wood,10);
    if(east){
      l.ell(cx,2.247,cz,.157,.222,.157,night?'#ffc669':'#ffdb8b',undefined,0,true);
      for(let m=-2;m<3;m++){
        const rad=.149*Math.sqrt(1-(m*.28)**2);
        b.tube(cx,2.247+m*.062,cz,rad,.008,rad,'#a66a3a',12);
      }
      b.tube(cx,1.948,cz,.026,.17,.011,'#b23921',6);
      if(monk){
        for(let k=0;k<8;k++){
           const a=TAU*k/8,pt=t=>[cx+.156*Math.cos(t)*Math.sin(a),2.247+.224*Math.sin(t),cz+.156*Math.cos(t)*Math.cos(a)];
           for(let j=0;j<7;j++)b.branch(pt(-1.17+j*.334),pt(-1.17+(j+1)*.334),.005,.005,'#9e5d30',4);
        }
        for(const sign of [-1,1])b.tube(cx,2.247+sign*.203,cz,.116,.02,.116,gold,8);
        b.tube(cx,1.801,cz,.021,.187,.036,'#a03524',7);
        b.ell(cx,1.901,cz,.036,.035,.036,gold);
      }
    }else{
      l.tube(cx,2.247,cz,.139,.352,.113,cream,10);
      b.tube(cx,2.44,cz,.21,.11,.053,gold,8);
      for(let j=0;j<4;j++){
        const a=TAU*j/4;
        b.tube(cx+.126*Math.sin(a),2.25,cz+.126*Math.cos(a),.012,.407,.013,dark,5);
      }
    }
    glows.push([cx,2.247,cz,1.11]);
  }
  const figure=sageSculpture(index,eco);figure.position.z=-.61;scene.add(figure);
  space.anchors.sage=[0,1.344,-.59,.58];
  // 织毯及如意足木案，案上器物与人物是独立的静态模型。
  b.box(0,.003,.09,3.45,.019,2.84,rug);
  for(let n=0;n<3;n++){
    const u=n*.052;
    for(const d of [-1,1]){
      b.box(d*(1.63-u),.018,.09,.019,.009,2.74-u*2,gold);
      b.box(0,.018,d*(1.335-u)+.09,3.27-u*2,.009,.019,gold);
    }
  }
  b.box(0,.438,.257,2.21,.079,1.08,dark);
  b.box(0,.495,.257,2.25,.072,1.093,wood);
  b.box(0,.463,.805,2.154,.009,.008,gold);
  b.box(0,.537,.216,.425,.007,.992,scholar?'#426952':'#c6a265');
  for(const d of [-1,1]){
    for(const j of [-1,1]){
      const x=.94*d,z=.256+.399*j;
      b.box(x,.207,z,.11,.393,.114,wood);
      b.box(x,.064,z,.145,.087,.145,dark);
      b.beam([x,.231,z],[x-.2*d,.404,z],.082,.052,wood);
      b.box(x,.136,z,.118,.025,.121,gold);
    }
    b.box(d*.192,.541,.216,.011,.006,.992,'#ebd497');
  }
  // 青瓷茶席，手捏小壶与杯内茶面。
  const px=.595,py=.678,pz=.174;
  const body=[[.088,-.108],[.145,-.068],[.162,-.022],[.154,.032],[.127,.067],[.086,.088]];
  for(let j=1;j<body.length;j++){
    const [a,u]=body[j-1],[v,w]=body[j];
    b.tube(px,py+(u+w)*.5,pz,a,w-u+.001,v,tea,22);
  }
  b.tube(px,py-.108,pz,.093,.051,.102,tea,16);
  b.tube(px,py+.091,pz,.089,.035,.101,gold,18);
  b.tube(px,py+.12,pz,.102,.023,.072,tea,23);
  b.tube(px,py+.139,pz,.073,.015,.03,tea,23);
  b.ell(px,py+.16,pz,.034,.032,.032,gold);
  b.branch([px-.069,py-.013,pz],[px-.212,py+.022,pz],.059,.025,tea,8);
  b.branch([px-.212,py+.022,pz],[px-.248,py+.093,pz],.026,.022,tea,8);
  for(let n=0;n<14;n++){
    const point=t=>[px+.082+.153*Math.sin(t*PI/14),py+.088*Math.cos(t*PI/14),pz];
    b.branch(point(n),point(n+1),.016,.016,tea,7);
  }
  for(let i=0;i<24;i++){
    const a=TAU*i/24;
    b.ell(px+.157*Math.cos(a),py+.003,pz+.157*Math.sin(a),.008,.014,.008,east?cream:gold);
  }
  // 茶席织边、压纹与叶纹。茶面与杯壁分层。
  for(const d of [-1,1])for(let n=0;n<12;n++){
    const y=.542,z=.145+n*.053;
    b.ell(d*.157,y,z,.018,.0015,.007,gold,[0,d*.76,0]);
    b.ell(d*.127,y,z,.018,.0015,.007,cream,[0,-d*.76,0]);
  }
  for(let j=0;j<8;j++){
    const a=j*TAU/8;
    b.ell(.049*Math.cos(a),.543,.388+.049*Math.sin(a),.034,.002,.012,east?cream:rug,[0,-a,0]);
  }
  b.ell(0,.543,.388,.014,.002,.014,wood);
  const cups=monk?[[.273,.558],[-.287,.335]]:scholar?[[.361,.534],[-.348,.595]]:[[.34,.589],[-.397,.532]];
  for(const [cx,cz] of cups){
    b.tube(cx,.548,cz,.113,.024,.127,tea,18);
    b.tube(cx,.604,cz,.054,.096,.085,'#ede3b9',24);
    b.tube(cx,.649,cz,.087,.009,.087,gold,24);
    b.tube(cx,.654,cz,.082,.003,.082,'#ad6230',24);
    l.ell(cx-.026,.657,cz-.035,.018,.001,.004,cream);
    for(let j=0;j<12;j++){
      const a=j*TAU/12;
      b.ell(cx+.074*Math.sin(a),.62,cz+.074*Math.cos(a),.006,.01,.006,tea);
    }
  }
  if(monk){
    // 粉青釉茶具上的莲瓣，以真实曲面沿器腹排列。
    for(let j=0;j<12;j++){
      const a=TAU*(j+.5)/12;
      const pt=(t,h)=>[px+.158*Math.sin(t),py+h,pz+.158*Math.cos(t)];
      for(const d of [-1,1]){
        b.branch(pt(a,.031),pt(a+d*.134,.006),.002,.003,cream,5);
        b.branch(pt(a+d*.134,.006),pt(a,-.033),.003,.002,cream,5);
      }
    }
    // 木鱼前的小卷题签。
    const label=mapPlane(scene,-.781,.627,.589,.208,.09,288,118,(c,w,h)=>{
      c.fillStyle='#e4c796';c.fillRect(0,0,w,h);
      c.strokeStyle='#8f7048';c.lineWidth=3;c.strokeRect(9,9,w-18,h-18);
      c.textAlign='center';c.textBaseline='middle';c.font='bold 68px KaiTi,STKaiti,serif';
      c.fillStyle='#3f2917';c.fillText('般若品',144,60);
    });
    label.rotation.x=-Math.PI*.5;
  }
  if(scholar)addLetter(space,b,night,eco);
  if(!east)addPaper(space,b,index,night,eco);
  space.anchors.tea=[.427,.664,.34,.326];
  const bookX=scholar?-.773:-.712;
  volume(b,bookX,.58,.499,.489,.078,.323,scholar?'#284e68':'#5b3937');
  b.tube(bookX-.008,.64,.509,.026,.34,.026,'#dfc99e',10,[0,.04,PI/2]);
  b.tube(bookX-.008,.64,.509,.028,.045,.028,rug,10,[0,.04,PI/2]);
  zoneProp(space,index,b,l);
  const solids=b.mesh(scene,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),true,true);
  solids.name='InnerHall';
  l.mesh(scene,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false);
  // 不给木雕挂动画。茶雾与器物单独更新，关闭动态时不生成粒子。
  if(!space.soft){
    const data=[];
    for(let j=0;j<(eco?22:48);j++)data.push(0,0,0);
    const smoke=new T.BufferGeometry();
    smoke.setAttribute('position',new T.Float32BufferAttribute(data,3));
    const incense=new T.Points(smoke,new T.PointsMaterial({transparent:true,color:'#ffe6b3',opacity:.06,size:.024,depthWrite:false,blending:T.AdditiveBlending}));
    incense.frustumCulled=false;space.incense=incense;scene.add(incense);
    // 细香随炉上暖流散开。余烟只用一个小点集，不向人物模型挂接动画。
    if(monk&&!eco){
      const wisps=new T.BufferGeometry(),coords=new Float32Array(64*3);
      for(let i=0;i<64;i++)coords[i*3]=i/64;
      wisps.setAttribute('position',new T.BufferAttribute(coords,3));
      const wisp=new T.Points(wisps,new T.ShaderMaterial({
        transparent:true,depthWrite:false,blending:T.AdditiveBlending,
        uniforms:{time:{value:0},scale:{value:1}},
        vertexShader:`uniform float time,scale;varying float lum;
        void main(){
          float h=fract(position.x+time*.22);
          float wav=sin(h*14.-time*1.1)+.56*cos(h*19.+time*.8);
          vec3 p=vec3(1.556+wav*.047*h,1.18+.72*h,-1.765+.036*h*sin(h*13.+time*.61));
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(scale*(.027+.153*h)/max(.1,-mv.z),1.,42.);
          lum=sin(h*3.14159)*.12*(1.-h);
        }`,
        fragmentShader:'varying float lum;void main(){float a=length(gl_PointCoord-.5);gl_FragColor=vec4(.91,.95,1.,lum*(1.-smoothstep(.03,.5,a)));}'
      }));
      wisp.name='TempleIncense';wisp.frustumCulled=false;space.wisp=wisp;scene.add(wisp);
    }
  }
}
