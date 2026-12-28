// SPDX-License-Identifier: MPL-2.0
import * as T from './three.module.min.js';
import {Batch,buildTree} from './geometry.js';
import {treeStage} from './growth.js';

// 只读日庭院。四个固定位置由当天序号决定，前后日期增树不移动旧株。
// 使用按需渲染的独立画布，不向工作森林、计时器、动物或碰撞表添加任何对象。
const slots=[[-2.75,-1.05],[1.08,-1.67],[-.88,1.46],[2.80,.92]];
const leaf=['','#94ba77','#679b69','#bea05c','#d7e6eb'];
function island(season){
  const b=new Batch(421),snow=season===4;
  b.tube(0,-.46,0,4.08,.68,4.54,'#754732',40);
  b.tube(0,-.19,0,4.47,.041,4.50,'#edbd6b',40);
  b.tube(0,-.075,0,4.53,.14,4.43,leaf[season],40);
  for(let k=0;k<19;k++){
    const t=k/18;
    b.ell(.49*Math.sin(t*6.3+.3),.003,4.04-8.05*t,.19+.08*b.rand(),.04,.16+b.rand()*.06,snow?'#a3b0b3':'#d3be94',[0,k*.6,0]);
  }
  for(let i=0;i<61;i++){
    const a=6.28*i/61,r=3.65+b.rand()*.56,x=Math.sin(a)*r,z=Math.cos(a)*r;
    if(Math.abs(x)<.48)continue;
    const s=.075+b.rand()*.19;
    b.ell(x,.027,z,s,s*.67,s*.95,snow?'#f6f6ef':i%3===0?'#63855f':i%3===1?'#d1c8ad':'#587658',[0,a,0]);
    if(!snow&&i%2===0)b.ell(x,.056+s*.68,z,.063,.054,.081,i%4?'#fff4cb':'#ffb288');
  }
  for(const d of [-1,1]){
    b.tube(d*2,.33,3.02,.043,.66,.036,'#754731',8);
    b.tube(d*2,.72,3.02,.156,.19,.14,'#ffe196',8);
    b.tube(d*2,.9,3.02,.22,.18,.035,'#4c665c',8);
  }
  return b.geometry();
}
export class DayGarden{
  constructor(canvas,trees,season,asOf,growth,picked){
    this.trees=trees;this.asOf=asOf;this.growth=growth;this.picked=picked;
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
    this.renderer.setPixelRatio(1);this.renderer.setSize(680,500,false);
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.scene=new T.Scene();
    this.camera=new T.OrthographicCamera(-5.35,5.35,4.25,-3.62,.1,70);
    this.camera.position.set(0,11,16);this.camera.lookAt(0,.5,0);
    this.scene.add(new T.HemisphereLight('#fffce5','#c4c8ba',1.68));
    const sun=new T.DirectionalLight('#fff3d7',2.1);sun.position.set(-4,8,4);this.scene.add(sun);
    this.material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    this.shadow=new T.MeshBasicMaterial({color:'#273f37',transparent:true,opacity:.22});
    this.model=new T.Group();this.scene.add(this.model);
    this.setSeason(season);
  }
  empty(){
    for(const obj of this.model.children){obj.geometry?.dispose();if(obj.userData.rim)obj.material.dispose();}
    this.model.clear();
  }
  setSeason(s){
    this.empty();
    this.model.add(new T.Mesh(island(s),this.material));
    this.trees.forEach((t,i)=>{
      const [x,z]=slots[i],stage=this.growth?treeStage(t.day,this.asOf):3;
      if(stage<0)return;
      const cast=new T.Mesh(new T.CircleGeometry(1,16),this.shadow);
      cast.rotation.x=-Math.PI/2;cast.position.set(x+.09,.04,z+.05);
      cast.scale.set(.38+stage*.13,.23+stage*.09,1);this.model.add(cast);
      const tree=new T.Mesh(buildTree(t.species,s,(t.ordinal*13+7)%24,false,stage),this.material);
      tree.position.set(x,0,z);tree.scale.setScalar(.53);tree.rotation.y=t.ordinal*1.07;
      this.model.add(tree);
      if(this.picked===t.id){
        const mark=new T.Mesh(new T.RingGeometry(.80,.87,36),new T.MeshBasicMaterial({color:'#ffef9e',side:T.DoubleSide}));
        mark.rotation.x=-Math.PI/2;mark.position.set(x,.06,z);mark.userData.rim=true;this.model.add(mark);
      }
    });
    this.draw();
  }
  draw(){this.renderer.render(this.scene,this.camera);}
  turn(d){this.model.rotation.y+=d;this.draw();}
  dispose(){
    this.empty();this.material.dispose();this.shadow.dispose();
    this.renderer.dispose();this.renderer.forceContextLoss();
  }
}
