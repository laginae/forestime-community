// SPDX-License-Identifier: MPL-2.0
import {insetCache} from './eco.js';
import {english,L,uiText} from './walklang.js';
import {PRAJNA_VERSE,PRAJNA_SOURCE} from './sagewall.js';
import {verseMeaning} from './versegloss.js';
import {SageArt} from './sageart.js';
import {JOY_LINES,JOY_SOURCE,JOY_EN,DESK_QUOTES} from './sagereadings.js';
import {canEditTree,editTree} from './treeedit.js';

const goals=[12,36,72,120,180];
const KANT=4;
// 题目取自《纯粹理性批判》AA 3:522，题下场景均为现代练习。
const starQuestions=[
 ['我能知道什么？','What can I know?','Was kann ich wissen?',
  '在结论里找一句最肯定的话。哪些字有记录支持，哪些字还依赖一个未经检验的假设？',
  'Find the strongest claim in your conclusion. Which words are supported by your observations, and which depend on an untested assumption?',
  '怎样在不削弱研究价值的前提下，把我知道的和我推测的写清楚？',
  'How can I distinguish what I know from what I infer without understating the value of my work?'],
 ['我应当做什么？','What ought I to do?','Was soll ich thun?',
  '假如你今天的处理方式成了每个人都遵循的规则，你还愿意按这条规则与别人合作吗？',
  'If everyone followed the rule behind your choice today, would you still agree to work with someone on those terms?',
  '当按时交稿和如实说明局限发生冲突，我应当依据什么原则作决定？',
  'What principle should guide me when meeting a deadline conflicts with explaining a limitation honestly?'],
 ['我可以希望什么？','What may I hope for?','Was darf ich hoffen?',
  '把希望的结果和愿意履行的责任各写一行。即使结果仍难预料，今天有哪些努力依然值得？',
  'Write down what you hope for and what you commit to doing. Which effort remains worthwhile while the outcome is uncertain?',
  '如果认真做事也不能保证好结果，我还能抱有怎样的希望？',
  'If doing my work with care cannot guarantee success, what can I still hope for?']
];
const hosts=[
 {name:'惠能',place:'松月禅院',theme:'放下执着',book:'《六祖大师法宝坛经》· 般若品',object:'木鱼',touch:'轻叩木鱼，先停一息。心里最吵的那句话是什么？',mark:'M27 21A12 12 0 0 1 12 6a12 12 0 1 0 15 15ZM5 27h22M10 30h12M22 5v8m-4-4h8',
 answers:['把“还不够好”暂放在桌边。读一遍，看看读者会在哪一句停下来。若找到了，只改这一句。若没找到，就把稿子合上一会儿。','把没做完的事，和对自己的评判分成两件事。现在只看前者。还有哪一小步，你愿意平静地拿起来？','不急着赶走念头。把它写在一张纸上，给它一个稍后再看的时间。眼前这一行字，你还记得读到哪里了吗？']},
 {name:'王阳明',place:'竹影书斋',theme:'知行之间',book:'《传习录》· 上卷',object:'砚台',touch:'研墨一回。把“我知道”换成一个动词，今天会多做哪一步？',mark:'M6 29 14 3M8 20l5 1M11 11l5 1M10 19Q19 12 28 15Q23 21 10 19ZM13 11Q6 10 4 3Q11 5 13 11ZM18 17Q20 7 26 6Q26 12 18 17ZM10 22Q17 22 20 29Q13 28 10 22Z',
 answers:['选一处你已知道有问题的地方，先动笔。把最想表达的意思写成一句，再拿一张图核对。做完这一步，下一步往往就清楚了。','明天打开文档的第一刻，你的手会做什么？把“继续改论文”换成“核对图二的坐标单位”。现在能先做一点吗？','与其等到心无旁骛，不妨把这一刻当作练习。把不相干的窗口合上，只写一个你愿意负责的判断。']},
 {name:'斯宾诺莎',place:'磨镜小屋',theme:'理解情绪',book:'《伦理学》· 第三、五部分',object:'磨镜器',touch:'转动镜片。把刚才的事实、感受和推测各写成一句。',mark:'M24 23l6 6M13 15a4 4 0 0 1 4-4M24 3v5m-2-3h5M5 16a10 10 0 1 0 20 0a10 10 0 1 0-20 0M9 16a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
 answers:['想再改一遍，是因为看到了一处新证据，还是担心别人如何评价？把这两个原因写开。哪一个能用一次小检验弄清？','回想计划被打断的那一刻。什么让你转向了另一件事？理解它的起因，再找出明天可以改变的一个条件。','每次分心之前，是不是都有一个很像的触发点？看看是通知、疲惫，还是对难题的畏惧。先改变一个能改变的条件。']},
 {name:'罗素',place:'海崖书房',theme:'检验证据',book:'《哲学问题》· 第一、二章',object:'望远镜',touch:'把视线移远。若你最相信的解释有误，还可能看到什么？',mark:'m6 16 17-10 4 8-18 6ZM20 8l4 7M6 18l-4 1M17 18 10 29m7-11 7 11M17 18v10M9 4v6M6 7h6',
 answers:['“还要改”是一个可以检验的判断。请一位读者看完图注，复述主要结论。什么结果会让你愿意先交出这一版？','把计划看作一次预测。哪件事的实际用时偏离预计最多？写出当初漏掉的一个条件，明天用一次计时检验它。','先做一个短实验。用十分钟只回答一个具体问题，记下打断你的原因。结束时再决定是否要延长。']},
 {name:'康德',place:'星穹书斋',theme:'自由与自律',book:'《道德形而上学奠基》· 第二章',object:'星盘',touch:'转动星盘。眼前这件事，你愿意让自己遵循怎样的准则？',mark:'M16 3a12 12 0 1 0 0 24 12 12 0 1 0 0-24ZM6 25 26 5M16 8l1.9 5.1L23 15l-5.1 1.9L16 22l-1.9-5.1L9 15l5.1-1.9ZM16 27v3M9 30h14',
 answers:['试着说出交稿的准则。若每位作者都按它行事，读者还能辨认出证据的分量吗？先改掉那句可能误导读者的话，再决定是否交稿。','未完成计划是一件事实。请看看当初给自己的要求，是否也能公平地要求任何一个处境相同的人。今天还有哪一项承诺值得履行？','下一次想切换窗口时，停一停。你是自己决定换一件事，还是任由提示音替你决定？给这一小段时间定一条你认同的规则。']}
];

const englishHosts=[
 {name:'Huineng',place:'Moonpine Temple',theme:'Letting go',book:'Platform Sutra · Prajñā',object:'wooden fish',touch:'Tap the wooden fish, then pause. Which thought is loudest just now?',
 answers:['Set aside the feeling that it is not good enough. Read the page once. Where might someone hesitate? Change that sentence and leave the rest for now.','Separate what is unfinished from what you are telling yourself about it. Looking only at the work, what small step could you take calmly?','Let the thought be there. Write it down and choose a time to come back to it. Now, where were you on the page?']},
 {name:'Wang Yangming',place:'Bamboo Studio',theme:'Knowing and doing',book:'Instructions for Practical Living · I',object:'inkstone',touch:'Grind the ink. Turn one thing you know into a verb. What would you do today?',
 answers:['Pick a flaw you can already see. Write your main point in one sentence and check it against a figure. What does that tell you to do next?','What will your hands do when you open the document tomorrow? Change “revise the paper” to “check the units in Figure 2.” Can you start now?','Practise right here. Close one unrelated window and write down a claim you are willing to stand behind.']},
 {name:'Baruch Spinoza',place:'Lens Workshop',theme:'Understanding feelings',book:'Ethics · III and V',object:'lens grinder',touch:'Turn the lens. What happened? How did you feel? What are you assuming?',
 answers:['Is the urge to revise coming from new evidence or worry about being judged? Write them separately. Which could a small test help you understand?','Return to the moment your plan changed. What drew you to the other task? Look for one condition you can change tomorrow.','What tends to happen just before your mind wanders? A notification, fatigue, or a difficult passage? Change one condition you can control.']},
 {name:'Bertrand Russell',place:'Cliffside Study',theme:'Testing a belief',book:'The Problems of Philosophy · 1–2',object:'telescope',touch:'Look a little farther. If your favoured explanation were wrong, what else might you see?',
 answers:['Ask a reader to explain the main result from the caption alone. What response would convince you to send this draft?','Think of your plan as a prediction. Which task took the most unexpected amount of time? Name one missing condition and test it in your next session.','Try a ten-minute experiment. Work on just one specific question and note what interrupts you. Then decide whether to keep going.']},
 {name:'Immanuel Kant',place:'Starry Study',theme:'Freedom and duty',book:'Groundwork of the Metaphysics of Morals · II',object:'astrolabe',touch:'Turn the astrolabe. Which principle would you choose to follow in this situation?',
 answers:['What is your rule for submitting a paper? If all authors followed it, could readers judge the evidence? Revise any misleading claim first.',
 'Would it be fair to expect the same of anyone in your situation? A plan fell short. Which of your commitments can you still honour today?',
 'Before you switch windows, pause. Did you choose to switch, or did a notification choose for you? Give the next few minutes a rule of your own.']}
].map((item,i)=>({...item,mark:hosts[i].mark}));
const questions=()=>[L('论文改了好几轮，还要再改吗？',"I have revised the paper several times. When should I stop?"),L('计划没做完，有点自责。',"I feel bad about not finishing my plan."),L('一直分心，怎样重新开始？',"I keep getting distracted. How do I start again?")];
const $=id=>document.getElementById(id);
function node(p,tag,cls='',text){
 const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;if(p)p.append(n);return n;
}
function btn(p,text,click,cls=''){const n=node(p,'button',cls,text);n.type='button';n.onclick=click;return n}
function icon(n,d){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');
 svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');p.setAttribute('d',d);svg.append(p);n.append(svg);
}
function textbox(p,label,limit,placeholder){
 const field=node(p,'textarea');field.setAttribute('aria-label',label);field.maxLength=limit;
 field.rows=2;field.placeholder=placeholder;field.spellcheck=false;return field;
}
export class SageVisit{
 constructor(app,actions){
   Object.assign(this,actions);this.app=app;this.open=false;this.held=false;
   this.layer=node(document.body,'div','sageLayer');this.layer.hidden=true;this.layer.tabIndex=-1;
   this.layer.setAttribute('role','dialog');this.layer.setAttribute('aria-modal','true');this.layer.setAttribute('aria-label',L('林间问道',"Forest Dialogues"));
   this.blurred=()=>{if(this.open){this.drag=null;if(this.held||this.state==='recording')this.quitRecording()}};
   this.keys=e=>{
     if(!this.open||e.isComposing)return;
     if(this.page==='reading'&&!e.ctrlKey&&!e.altKey&&['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
       e.preventDefault();e.stopImmediatePropagation();
       const next=e.key==='ArrowDown'||e.key===(this.id===1?'ArrowLeft':'ArrowRight');
       this.selectReading(this.readIndex+(next?1:-1));return;
     }
     if(this.page==='wall'&&!e.ctrlKey&&!e.altKey&&['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){
       e.preventDefault();e.stopImmediatePropagation();
       this.selectLine(this.line+(['ArrowLeft','ArrowDown'].includes(e.key)?1:-1));return;
     }
     if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.leave();return}
     if(e.key==='Tab'){
       const list=[...this.layer.querySelectorAll('button:not(:disabled),textarea,input')].filter(x=>x.getClientRects().length);
       if((e.shiftKey&&document.activeElement===list[0])||(!e.shiftKey&&document.activeElement===list.at(-1))){
         e.preventDefault();(e.shiftKey?list.at(-1):list[0])?.focus();
       }
     }
     if(e.key==='Enter'&&e.ctrlKey&&e.target===this.input){e.preventDefault();if(!this.submit.disabled)this.submit.click()}
   };
   window.addEventListener('blur',this.blurred);
   window.addEventListener('keydown',this.keys,true);
 }
 get hosts(){return english()?englishHosts:hosts}
 get person(){return this.hosts[this.id]}
 get claimed(){return this.opened.includes(this.id)}
 get tokens(){return this.earned-this.opened.length}
 show(){
   const a=this.app,p=a.park;
   if(this.open||!p)return;
   a.worldMap.close();
   if(a.inReplay||a.preview||a.leisure?.activeMode||a.coach?.active||a.replayCtrl?.liveUpdatePending||a.inBreak&&a.restLeft<=10000){
     p.events.notice?.(L('请先退出预览、回看或其他活动。临近休息结束时，下次再来。',"Finish your current activity first. If your break is nearly over, come back next time."));return;
   }
   p.cancelWarp();p.stopCinematic('sage');p.stopWeekTour();p.cancelFlightWork();p.keys.clear();
   a.modeHub?.closeAllLayers?.('sages');this.quiet();
   this.open=true;this.art=null;this.id=0;this.restoreChoiceFocus=false;this.night=p.light===4;this.total=a.source.total;
   this.native=!!a.source.sageHost;this.rev=a.source.revision;this.opened=[];this.earned=0;this.trail=[];
   this.drafts=hosts.map(()=>'');this.notes=hosts.map(()=>'');this.starIndex=0;this.page='menu';this.turns=[];this.held=false;
   this.last=0;this.state='';this.drag=null;this.awaiting=false;this.current=-1;
   document.body.classList.add('atPortal');$('hud').inert=true;
   const ui=this.layer;ui.hidden=false;ui.replaceChildren();ui.setAttribute('aria-label',L('林间问道','Forest Dialogues'));
   this.stage=node(ui,'div','sageStage');
   this.stage.onpointerdown=e=>{
      if(!this.art||e.button!==0)return;
      this.stage.setPointerCapture(e.pointerId);
      this.drag={x:e.clientX,y:e.clientY,d:0};
   };
   this.stage.onpointermove=e=>{
      if(!this.drag)return;
      const dx=e.clientX-this.drag.x,dy=e.clientY-this.drag.y;
      this.drag={x:e.clientX,y:e.clientY,d:this.drag.d+Math.abs(dx)+Math.abs(dy)};
      if(this.drag.d>4)this.art?.drag(dx,dy);
   };
   this.stage.onpointerup=e=>{
      if(this.drag&&this.drag.d<5&&this.art){
        const r=p.renderer.domElement.getBoundingClientRect();
        this.hit(this.art.pick((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height));
      }
      this.drag=null;
   };
   this.stage.onpointercancel=this.stage.onlostpointercapture=()=>this.drag=null;
   this.stage.onwheel=e=>this.art?.zoom(e.deltaY);
   this.pins=node(ui,'div','sagePins');
   const top=node(ui,'div','sageTop');
   this.quit=btn(top,L('‹  回山谷',"‹  Valley"),()=>this.leave());
   this.place=node(top,'span','sagePlace',L('林间问道',"Forest Dialogues"));
   this.clockView=node(top,'strong','sageTime',a.inBreak?$('clock').textContent:'');
   this.lighting=btn(top,this.night?L('晨光',"Daylight"):L('月色',"Moonlight"),()=>{this.night=!this.night;this.art?.setNight(this.night);this.lighting.textContent=this.night?L('晨光',"Daylight"):L('月色',"Moonlight")});
   this.ribbon=node(ui,'div','sageRibbon');
   this.line=0;this.covered=false;this.speakingAt=0;
   this.readIndices=hosts.map(()=>0);this.recallJoy=false;
   this.lighting.addEventListener('click',()=>{if(this.page==='wall')this.art?.selectVerse(this.line,this.covered)});
   this.tip=node(ui,'div','sageTip');this.tip.hidden=true;this.tip.setAttribute('role','status');
   this.frame=node(ui,'aside','sageSheet');this.frame.setAttribute('aria-label',L('问道手记',"Visiting journal"));
   this.paper=node(this.frame,'div','sagePaper');this.msg=node(this.frame,'div','sageMsg',L('正在翻开林径…',"Opening the trail…"));this.msg.setAttribute('role','status');
   const surface=p.renderer.domElement;
   this.measures=insetCache(()=>({rect:surface.getBoundingClientRect(),r:this.frame.getBoundingClientRect()}),this.frame,surface);
   this.quit.focus({preventScroll:true});this.command('show');
 }
 command(op,extra){
   if(!this.open)return;
   if(!this.native){this.local(op);return;}
   if(['enter','show'].includes(op)){
     this.awaiting=true;
     clearTimeout(this.watch);this.watch=setTimeout(()=>{if(this.open&&this.awaiting){this.awaiting=false;this.msg.textContent=L('本机读取超时，请返回山谷后重试。',"Could not read the journal. Return to the valley and try again.")}},6000);
   }
   this.send(['sage',op,this.rev,this.id,...(extra===undefined?[]:[extra])].join('|'));
 }
 local(action){
   if(!['show','enter'].includes(action))return;
   if(action==='enter'&&!this.claimed&&this.tokens>0)this.opened.push(this.id);
   const days=this.app.source.days||[];
   const end=this.claimed?goals[this.opened.indexOf(this.id)]:this.tokens>0?goals[this.opened.length]:this.total,trees=[];
   for(const d of days)for(const [index,species,category] of d.trees)
     if(index>=end-12&&index<end)trees.push({index,species,category,day:d.date});
   this.receive({kind:'sage',action,revision:this.rev,person:this.id,opened:[...this.opened],
      earned:goals.filter(n=>this.total>=n).length,trees:trees.sort((x,y)=>x.index-y.index)});
 }
 receive(data){
   if(!this.open)return;
   if(data.kind==='sagevoice'){this.voiceReply(data);return}
   if(data.action==='error'){
     this.awaiting=false;this.msg.textContent=uiText(data.text);return;
   }
   if(data.revision!==this.rev||data.person!==this.id)return;
   if(data.action==='card'){
     if(this.page==='trees'&&this.current===data.index)this.showTasks(data.tasks);
     return;
   }
   if(data.action==='leaf'){
     if(this.leaf&&this.leaf.value===this.submittedLeaf){this.leaf.value='';this.leaf.oninput()}
     this.msg.textContent=uiText(data.text);return;
   }
   if(data.action!=='show'&&data.action!=='enter')return;
   this.awaiting=false;clearTimeout(this.watch);
   this.plan=data.plan;this.opened=data.opened;this.earned=data.earned;this.trail=data.trees||[];
   const p=this.app.park,trees=this.trail.map(t=>t.species);
   const sceneKey=this.id+':'+trees.join(',');
   try{
     if(!this.art)this.art=new SageArt(p.renderer,{index:this.id,night:this.night,soft:p.soft,eco:p.quality===1,trees});
     else if(this.sceneKey!==sceneKey)this.art.setSite(this.id,trees);
     this.sceneKey=sceneKey;this.place.textContent=this.person.place;
     this.layout();
     if(data.action==='enter'&&this.claimed)this.room();
     else this.menu();
   }catch(e){this.leave();p.events.notice?.(L('居所暂时无法绘制，已回到原处。',"Unable to draw this place. You are back in the valley."));console.error(e)}
 }
 layout(){
   if(!this.art)return;
   const {r,rect}=this.measures.current();
   const side=r.width<rect.width*.83;
   const key=[rect.width,rect.height,r.width,r.height,r.left,r.top,side].join(',');
   if(this.laid===key)return;this.laid=key;
   this.art.inset(side?rect.right-r.left:0,side?0:rect.bottom-r.top);
 }
 clock(info){
   $('todayCards').hidden=!(info.rest&&!info.expired&&this.app.source?.treeEdit&&!this.app.preview&&!this.app.inReplay);
   if(!this.open)return;
   if(info.expired||this.app.inBreak&&!info.rest){this.leave();return}
   this.clockView.textContent=info.time||'';
   if(info.paused&&this.held)this.quitRecording();
 }
 tick(t){
   if(!this.art||t-this.last<30)return;
   this.last=t;this.layout();this.art.tick(t);
   if(this.speakingAt&&this.caption){
     const f=Math.min(1,(t-this.speakingAt)/this.spokenDuration);
     this.progress.value=f;
     let i=this.phrases.findIndex(p=>p.end>=f);
     if(i>=0&&i!==this.phraseIndex){this.phraseIndex=i;this.caption.textContent=this.phrases[i].s}
   }
   if(this.page==='trees'){
     const pins=this.art.treePins(),r=this.measures.current().rect;
     for(const {index,x,y,visible} of pins){
       const pin=this.pins.children[index];if(!pin)continue;
       pin.hidden=!visible;
       if(visible)pin.style.transform='translate('+Math.round(x*r.width+r.left)+'px,'+Math.round(y*r.height+r.top)+'px) translate(-50%,-50%)';
     }
   }
 }
 flash(text){
   clearTimeout(this.timeout);this.tip.textContent=text;this.tip.hidden=false;
   this.timeout=setTimeout(()=>{this.tip.hidden=true},4800);
 }
 resetPage(k){
   clearTimeout(this.voiceWatch);
   this.closePlayback();
   if(this.page==='wall')this.art?.selectVerse(-1);
   if(this.page==='reading'&&this.id===1)this.art?.selectPassage(-1);
   this.readingCard=null;this.readingCount=null;this.readingSource=null;this.readingList=null;this.recallButton=null;
   if(this.native&&this.auxRead)this.voice('cancel');
   this.auxRead=false;this.helper=null;this.auxSpeak=null;this.speaker=null;
   this.verseList=null;this.verseLine=null;this.verseNav=null;this.coverButton=null;
   if(this.page==='talk'&&k!=='talk'){
     if(this.native)this.voice('cancel');
     this.state='';this.held=false;this.available=false;this.turns=[];this.input=null;this.asking='';
   }
   this.layer.dataset.host=String(this.id);
   this.page=k;this.paper.replaceChildren();this.paper.scrollTop=0;this.msg.textContent='';
   this.tip.hidden=true;this.ribbon.replaceChildren();this.pins.replaceChildren();
   this.leaf=null;this.layer.dataset.page=k;
 }
 view(id){
   this.camera=id;this.art?.view(id);
   for(const item of this.ribbon.children)item.setAttribute('aria-pressed',String(item.dataset.view===id));
 }
 angles(items){
   for(const [id,label] of items){
     const click=()=>{if(id==='object')this.touch();else if(id==='trees')this.trees();else this.view(id)};
     const b=btn(this.ribbon,label,click);b.dataset.view=id;
   }
 }
 hit(hit){
   if(this.page==='reading'){
     if(typeof hit==='string'&&/^joy:[0-6]$/.test(hit))this.selectReading(Number(hit.slice(4)));
     if(hit==='paper'||hit==='letter')this.selectReading(this.readIndex+1);
     return;
   }
   if(hit==='court'&&this.id===0&&this.page==='menu'){this.view('court');this.flash(L('已进西院，点青石禅壁读偈。','West court · Select the wall to read.'));return}
   if(hit==='stele'&&this.id===1&&this.page==='menu'){this.reading();return}
   if(hit==='letter'&&this.id===1&&this.page==='room'&&this.claimed){this.reading();return}
   if(hit==='paper'&&this.id>=2&&this.page==='room'){this.reading();return}
   if(this.page==='wall'){
     if(typeof hit==='string'&&/^verse:\d+$/.test(hit))this.selectLine(Number(hit.slice(6)));
     return;
   }
   if(hit==='wall'&&this.id===0&&['menu','room'].includes(this.page)){this.wall();return}
   if(this.page==='trees'){if(Number.isInteger(hit))this.showTree(hit);return}
   if(hit==='door'&&this.page==='menu'){
     if(this.claimed)this.command('enter');else this.flash(L('先在手记中选择一处居所，再用木签开路。',"Pick a place and use a token to open its trail."));
   }else if(hit==='object'&&this.page!=='menu')this.touch();
   else if(hit==='sage'&&this.claimed&&this.page==='room')this.native?this.talk():this.practice(false);
   else if(hit==='tea'&&this.claimed){this.view('tea');this.art.touch('tea');this.flash(L('茶已备好。慢慢坐一会儿。',"Tea is ready. Take a moment to sit."))}
   else if(Number.isInteger(hit)&&this.page==='menu')this.trees(hit);
 }
 touch(){
   this.view('object');this.art.touch('object');this.flash(this.person.touch);
 }
 menu(){
   this.resetPage('menu');
   const el=this.paper;
   this.angles([['path',L('林径',"Trail")],['door',L('门前',"Gate")],['air',L('俯瞰',"Above")],['trees',L('沿途树牌',"Tree tags")]]);this.view('path');
   if(this.id===0)this.angles([['court',L('西院','West court')]]);
   node(el,'small','sageOver',L('森时　/　林间问道',"Forestime   /   Forest Dialogues"));
   node(el,'h1','',L('想去见谁？',"Who will you visit?"));
   const band=node(el,'div','sageMeasure');
   const top=node(band,'div','sageRow');node(top,'b','',this.total+L(' 棵工作树'," focus trees"));node(top,'b','sageWood',L('木签 ',"Tokens  ")+this.tokens+L(' 枚',""));
   const marks=node(band,'div','sageMarks');
   goals.forEach((n,i)=>node(marks,'span',i<this.earned?'unsealed':'',n+(i<this.earned?' ✓':'')));
   node(band,'small','',this.earned===goals.length?L('五枚木签已集齐，回访不消耗木签。',"All five tokens earned. Return visits are free."):L('再种 ',"Grow ")+(goals[this.earned]-this.total)+L(' 棵，获得下一枚木签。'," more for your next token."));
   const list=node(el,'div','sageList');
   this.hosts.forEach((h,i)=>{
     const b=btn(list,'',()=>{
       if(this.awaiting||this.id===i)return;
       this.restoreChoiceFocus=document.activeElement===b;this.id=i;this.command('show');
     },'sagePerson');
     b.setAttribute('aria-pressed',String(this.id===i));
     b.dataset.claimed=String(this.opened.includes(i));
     b.setAttribute('aria-label',h.name+' · '+h.place+' · '+h.theme+(this.opened.includes(i)?L(' · 已开通',' · Open'):''));
     icon(node(b,'span','sageSeal'),h.mark);
     const title=node(b,'span');node(title,'b','',h.name);node(title,'small','',h.place+' · '+h.theme);
     node(b,'span','sageState',this.opened.includes(i)?L('已开通',"Open"):this.id===i?'●':'○');
   });
   const go=btn(el,this.claimed?L('重访',"Revisit ")+this.person.name+'　→':this.tokens?L('用一枚木签拜访',"Use 1 token to visit ")+this.person.name+'　→':L('还缺一枚木签',"One token needed"),()=>{
     if(!this.awaiting)this.command('enter');
   },'sageMain');go.disabled=!this.claimed&&this.tokens<1;
   const more=node(el,'div','sageMenuLinks');
   btn(more,L('庭前小读','Sample reading'),()=>this.practice(true),'sageText');
   if(this.id===0)btn(more,L('无相颂禅壁','Verse wall'),()=>this.wall(),'sageText sageWallLink');
   if(this.id===1)btn(more,L('竹林石刻','Bamboo stele'),()=>this.reading(),'sageText sageSteleLink');
   if(this.id===KANT)btn(more,L('星盘三问','Three questions'),()=>this.stars(true),'sageText sageStarLink');
   if(this.native)btn(more,L('音色设置','Voices'),()=>this.voice('settings'),'sageText');
   this.msg.textContent=this.native?L('木签只用来开路，树仍留在林地。',"Opening a trail keeps all your trees."):L('浏览器离线漫步 · 开路选择仅本次有效。',"Browser mode · Trails stay open for this visit only.");
   if(this.restoreChoiceFocus){list.children[this.id].focus({preventScroll:true});this.restoreChoiceFocus=false;}
   if(el.scrollHeight>el.clientHeight&&this.id>0){
     const target=list.children[this.id];
     const anchor=target.getBoundingClientRect().top-el.getBoundingClientRect().top;
     el.scrollTop=Math.max(0,Math.min(anchor-8,el.scrollHeight-el.clientHeight));
   }
 }
 room(){
   this.resetPage('room');this.indoorAngles();this.view('room');
   const el=this.paper,p=this.person;
   btn(el,L('‹  林径与居所',"‹  All trails"),()=>this.menu(),'sageBack');
   node(el,'small','sageOver',p.place+'　/　'+p.theme);
   node(el,'h1','',L('拜访',"Visit ")+p.name);
   node(el,'p','sageDescription',[L('檐下风铃轻响。让目光停在眼前的茶盏上，给自己一点空白。',"Wind chimes hang under the eaves. Let your eyes rest on the cup in front of you."),L('竹影落在案头。陆原静问，忧苦之中，心中之乐还在吗？翻开阳明的回信。',"Bamboo shadows fall across the desk. Open Wang’s reply to Lu Yuanjing on joy in times of sorrow."),L('窗外水轮转动。坐到磨镜台边，把困惑一层层分开。',"Sit by the lens grinder. Take a puzzling moment apart, one layer at a time."),L('从书房看向远处的海。换个角度，想想还有什么可能。',"Look out to sea. What changes when you take a different view?"),L('窗前的星盘旁，留着一封信。落笔之前，你最想问自己什么？','A letter lies by the astrolabe. Before you write, what would you like to ask yourself?')][this.id]);
   btn(el,this.id===KANT?L('致信康德　→','Write to Kant  →'):L('坐下请教　→',"Sit and talk  →"),()=>this.talk(),'sageMain').hidden=!this.native;
   if(this.id===KANT)btn(el,L('星盘三问','Three questions'),()=>this.stars(false),'sageOption sageStarLink');
   if(this.id===1)btn(el,L('案头书信 · 答陆原静书','Desk letter · Reply to Lu Yuanjing'),()=>this.reading(),'sageOption sageLetterLink');
   btn(el,L('翻开离线问答',"Read offline"),()=>this.practice(false),'sageOption');
   if(this.id===0)btn(el,L('到禅壁读《无相颂》','Read the verse wall'),()=>this.wall(),'sageOption sageWallLink');
   if(this.id>=2)btn(el,L('翻看案头稿纸','Read the desk papers'),()=>this.reading(),'sageOption sagePaperLink');
   btn(el,L('走近',"Explore the ")+p.object,()=>this.touch(),'sageOption');
   btn(el,L('查看一起走过的工作树',"Trees along this trail"),()=>this.trees(),'sageOption');
   btn(el,L('写一张叶笺',"Write a leaf note"),()=>this.writeLeaf(),'sageOption').hidden=!this.native;
   this.msg.textContent=this.id===KANT?L('书斋为艺术想象。点桌上稿纸翻阅摘句，点星盘转动。','An imagined study. Select the papers to read, or turn the astrolabe.'):L('静态人物造像 · 居所为艺术想象。拖动环视，滚轮调整距离。',"Sculptures in imagined rooms. Drag to look around and scroll to zoom.");
 }
 indoorAngles(){
   this.angles([['room',L('室内',"Room")],['sage',this.id===KANT?L('案前','Desk'):L('近看',"Portrait")],['tea',L('茶席',"Tea")],['object',this.person.object]]);
 }
 stars(trial){
   if(this.id!==KANT||!this.art||!trial&&!this.claimed)return;
   this.resetPage('stars');
   const el=this.paper;
   if(trial)this.angles([['path',L('林径','Trail')],['door',L('门前','Gate')],['air',L('俯瞰','Above')]]);
   else this.indoorAngles();
   this.view(trial?'door':'object');
   btn(el,trial?L('‹  回林径','‹  Back to the trail'):L('‹  回到居所','‹  Back to the room'),()=>trial?this.menu():this.room(),'sageBack');
   node(el,'small','sageOver',L('康德　/　《纯粹理性批判》· AA 3:522','Kant   /   Critique of Pure Reason · AA 3:522'));
   node(el,'h2','',L('星盘三问','Three questions'));
   const choices=node(el,'div','sageStarChoices');
   const card=node(el,'div','sageLetterNote');card.setAttribute('aria-live','polite');
   const turn=i=>{
     this.starIndex=i;
     if(!trial){this.view('object');this.art.touch('object')}
     [...choices.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
     const q=starQuestions[i];
     card.replaceChildren();
     node(card,'span','',q[2]).lang='de';
     node(card,'p','',L(q[3],q[4]));
     node(card,'small','',L('问题取自康德，思考练习为现代引申。','Kant’s question with a modern reflection.'));
   };
   starQuestions.forEach((q,i)=>btn(choices,L(q[0],q[1]),()=>turn(i),'sageOption'));
   turn(this.starIndex);
   if(this.native&&!trial){
     btn(el,L('用这道问题起草信件','Draft a letter about this'),()=>{
       const q=starQuestions[this.starIndex],text=L(q[5],q[6]);
       if(this.drafts[KANT].trim()&&this.drafts[KANT]!==text){
         this.talk();this.input?.focus();
         this.flash(L('保留了未发送的原稿，请先修改或清空。','Your unsent letter is intact. Edit or clear it first.'));
         return;
       }
       this.drafts[KANT]=text;this.talk();this.input?.focus();
     },'sageMain');
     btn(el,L('写下我的下一步','Write down my next step'),()=>this.writeLeaf(),'sageOption');
   }
   this.msg.textContent=trial?L('庭前选读 · 无需木签，离线可用。','Free offline reading on the trail.'):L('起草后可自行改写。点发送才会把信件交给所选文本服务。','Edit the draft first. Only Send submits it to the selected text service.');
 }
 reading(){
   if(!this.art||this.id===0||this.id>=2&&!this.claimed)return;
   const stone=this.id===1,fromRoom=this.page==='room',letter=stone&&fromRoom;
   if(letter&&!this.claimed)return;
   this.resetPage('reading');this.view(letter?'letter':stone?'stele':'paper');
   const el=this.paper,head=node(el,'div','sageRow');
   btn(head,fromRoom?L('‹  回到居所','‹  Back to the room'):L('‹  回林径','‹  Back to the trail'),()=>fromRoom?this.room():this.menu(),'sageBack');
   const list=btn(head,L('全文','All lines'),()=>{
     this.readingList.hidden=!this.readingList.hidden;
     list.textContent=this.readingList.hidden?L('全文','All lines'):L('收起','Collapse');
     if(!this.readingList.hidden)this.readingList.children[this.readIndex].scrollIntoView({block:'nearest'});
   },'sageMini');
   list.hidden=!stone;
   node(el,'small','sageOver',this.person.place+'　/　'+this.person.name+(letter?L('　·　案头书信',' · Letter'):''));
   node(el,'h2','',letter?L('答陆原静书','Reply to Lu Yuanjing'):stone?L('乐是心之本体','Joy and the heart'):L('案头摘句','Notes from the desk'));
   this.readingCard=node(el,'div','sageReadingCard'+(stone?' sageJoyCard':'')+(letter?' sageLetterCard':''));this.readingCard.setAttribute('aria-live','polite');
   this.readingSource=node(el,'small','sageReadingSource');
   const nav=node(el,'div','sageLineNav');
   btn(nav,letter?L('上一笺','Previous'):stone?L('上一节','Previous'):L('上一页','Previous'),()=>this.selectReading(this.readIndex-1));
   this.readingCount=node(nav,'span');
   btn(nav,letter?L('下一笺','Next'):stone?L('下一节','Next'):L('下一页','Next'),()=>this.selectReading(this.readIndex+1));
   const row=node(el,'div','sageRow');
   if(stone)this.recallButton=btn(row,'',()=>{this.recallJoy=!this.recallJoy;this.selectReading(this.readIndex)},'sageOption');
   if(this.native&&this.claimed){
      this.auxiliaryVoice(row,()=>{
        const q=DESK_QUOTES[this.id]?.[this.readIndex];
        return stone?JOY_LINES[this.readIndex]:(english()?q.en:q.zh);
      },stone);
      if(!stone)this.auxSpeak.textContent=L('朗读摘句','Read aloud');
   }
   if(stone){
     this.readingList=node(el,'div','sageJoyList');this.readingList.hidden=true;
     JOY_LINES.forEach((q,i)=>btn(this.readingList,'',()=>this.selectReading(i)));
   }
   this.selectReading(this.readIndices[this.id]);
   this.msg.textContent=letter?L('这则答语分作七笺。点信纸或按方向键翻页。笺式为艺术设计。','This reply spans seven leaves. Tap the letter or use the arrows to turn pages. The design is an interpretation.'):
   stone?L('从右往左，每两列一节。点字或按方向键选读。','Right to left · Tap a column or use the arrow keys.'):
   L('点稿纸或按方向键翻页。稿纸为艺术想象。','Tap the sheet or use the arrows. Imagined desk papers.');
 }
 selectReading(n){
   if(this.page!=='reading'||!this.readingCard||!Number.isInteger(n))return;
   if(this.auxBusy||this.speakingAt){this.voice('stop');this.closePlayback()}
   const stone=this.id===1,count=stone?JOY_LINES.length:DESK_QUOTES[this.id].length;
   const i=this.readIndex=this.readIndices[this.id]=(n+count)%count;
   this.readingCount.textContent=String(i+1).padStart(2,'0')+' / '+String(count).padStart(2,'0');
   const card=this.readingCard;card.replaceChildren();
   if(stone){
     this.art.selectPassage(i,this.recallJoy);
     node(card,'p','',this.recallJoy?'· · · · ·':JOY_LINES[i]).lang='zh-CN';
     if(english()&&!this.recallJoy)node(card,'p','',JOY_EN[i]).lang='en';
     this.readingSource.textContent=L(JOY_SOURCE,'Instructions for Practical Living · II · Reply to Lu Yuanjing');
     this.recallButton.textContent=this.recallJoy?L('揭晓原文','Reveal'):L('遮字背诵','Recall');
     this.recallButton.setAttribute('aria-pressed',String(this.recallJoy));
     [...this.readingList.children].forEach((button,k)=>{
       button.textContent=this.recallJoy&&k===i?'· · · · ·':JOY_LINES[k];button.lang='zh-CN';
       button.setAttribute('aria-pressed',String(k===i));
     });
     if(!this.readingList.hidden)this.readingList.children[i].scrollIntoView({block:'nearest'});
   }else{
     this.art.showPage(i);
     const q=DESK_QUOTES[this.id][i];
     if(q.de)node(card,'p','sageGerman',q.de).lang='de';
     node(card,'p','',q.en).lang='en';
     node(card,'p','',q.zh).lang='zh-CN';
     this.readingSource.textContent=L(q.source,q.sourceEn)+'　·　'+(q.de?L('德文节选 · 森时中英译文','German excerpt · Translations by Forestime'):this.id===2?L('埃尔维斯英译，中文自译','English by R. H. M. Elwes · Chinese by Forestime'):L('英文原文，中文自译','Original English · Chinese by Forestime'));
   }
 }
 wall(){
   if(this.id!==0||!this.art)return;
   const fromRoom=this.page==='room';
   this.resetPage('wall');this.view('wall');
   const el=this.paper;
   const head=node(el,'div','sageRow');
   btn(head,fromRoom?L('‹  回到居所','‹  Back to the room'):L('‹  回林径','‹  Back to the trail'),()=>fromRoom?this.room():this.menu(),'sageBack');
   const all=btn(head,L('全文','All lines'),()=>{
     this.verseList.hidden=!this.verseList.hidden;
     all.textContent=this.verseList.hidden?L('全文','All lines'):L('收起','Collapse');
     if(!this.verseList.hidden)this.verseList.children[this.line].scrollIntoView({block:'nearest'});
   },'sageMini');
   node(el,'small','sageOver',L('松月禅院　/　般若品第二','Moonpine Temple  /  Prajñā'));
   node(el,'h2','',L('无相颂','Verse of Formlessness'));
   node(el,'small','',L(PRAJNA_SOURCE,'Platform Sutra, chapter 2 · Zongbao text, T48 no. 2008'));
   this.verseLine=node(el,'div','sageLine');this.verseLine.setAttribute('aria-live','polite');
   this.verseNav=node(el,'div','sageLineNav');
   btn(this.verseNav,L('上一句','Previous'),()=>this.selectLine(this.line-1));
   node(this.verseNav,'span');
   btn(this.verseNav,L('下一句','Next'),()=>this.selectLine(this.line+1));
   const row=node(el,'div','sageRow');
   this.coverButton=btn(row,'',()=>{this.covered=!this.covered;this.selectLine(this.line)},'sageOption');
   if(this.native&&this.claimed)this.auxiliaryVoice(row,()=>PRAJNA_VERSE[this.line],true);
   else node(el,'small','',this.native?L('开通这条林径后可用中文朗读。','Unlock this trail to hear the verse in Chinese.'):'');
   this.verseList=node(el,'div','sageLines');this.verseList.hidden=true;
   PRAJNA_VERSE.forEach((q,i)=>btn(this.verseList,'',()=>this.selectLine(i)));
   this.selectLine(this.line);
   this.msg.textContent=L('竖排从右往左读。点墙上的字或按方向键选句。','Read down each column, from right to left. Click a column or use the arrow keys.');
 }
 selectLine(n){
   if(!this.verseLine||!Number.isInteger(n))return;
   if(this.speakingAt||this.auxBusy){this.voice('stop');this.closePlayback()}
   this.line=(n+PRAJNA_VERSE.length)%PRAJNA_VERSE.length;
   this.art.selectVerse(this.line,this.covered);
   const raw=PRAJNA_VERSE[this.line],chars=raw.replace('。','').split('，');
   this.verseLine.replaceChildren();
   for(const str of chars)node(this.verseLine,'strong','',this.covered?'· · · · ·':str).lang='zh-CN';
   if(english()&&!this.covered)node(this.verseLine,'small','',verseMeaning[this.line]);
   this.verseNav.children[1].textContent=String(this.line+1).padStart(2,'0')+' / '+PRAJNA_VERSE.length;
   this.coverButton.textContent=this.covered?L('揭晓原句','Reveal'):L('遮字背诵','Hide and recall');
   this.coverButton.setAttribute('aria-pressed',String(this.covered));
   [...this.verseList.children].forEach((button,i)=>{
     button.textContent=String(i+1).padStart(2,'0')+'　'+(this.covered&&this.line===i?'·····　·····':PRAJNA_VERSE[i]);
     button.lang='zh-CN';button.setAttribute('aria-pressed',String(this.line===i));
   });
   const current=this.verseList.children[this.line];
   if(!this.verseList.hidden)current.scrollIntoView({block:'nearest'});
 }
 auxiliaryVoice(parent,getText,zh=false){
   this.auxRead=true;this.auxBusy=false;this.readChinese=zh;
   this.auxSpeak=btn(parent,zh?L('朗读此句','Listen in Chinese'):L('朗读拟答','Read aloud'),()=>{
     if(this.auxBusy){this.voice('stop');this.closePlayback();return}
     const text=getText();
     if(!text)return;
     this.auxBusy=true;this.readPassage=text;this.auxSpeak.textContent=L('停止','Stop');
     this.voice(zh?'readzh':'read',text);
   },'sageOption');
   this.auxSpeak.disabled=true;
   this.helper=btn(this.paper,L('音色设置','Voice settings'),()=>this.voice('settings'),'sageReadHint');
   this.voice('status');
 }
 closePlayback(){
   this.speakingAt=0;this.auxBusy=false;this.readPassage='';this.phrases=null;
   this.playback?.remove();this.playback=this.caption=this.progress=null;
   if(this.auxSpeak)this.auxSpeak.textContent=this.readChinese?L('朗读此句','Listen in Chinese'):this.page==='reading'?L('朗读摘句','Read aloud'):L('朗读拟答','Read aloud');
 }
 playFeedback(d){
   if(d.state!=='speaking'||!d.playing||this.speakingAt)return;
   const raw=this.page==='talk'?this.turns.at(-1)?.answer:this.readPassage;
   if(!raw)return;
   this.playback=node(this.layer,'div','sagePlayback');
   const label=node(this.playback,'div','sagePlaybackName',this.person.name+'  ·  '+L('朗读中','Reading'));
   const wave=node(label,'span','sageSound');wave.setAttribute('aria-hidden','true');
   for(let j=0;j<5;j++)node(wave,'i');
   const phrases=raw.match(/[^，。！？；,.!?;]+[，。！？；,.!?;]*\s*/gu)||[raw];let pos=0;
   this.phrases=phrases.map(s=>({s,end:(pos+=s.length)/raw.length}));
   this.caption=node(this.playback,'div','sageCaption',phrases[0]);
   this.progress=node(this.playback,'progress');this.progress.max=1;this.progress.value=0;
   this.speakingAt=performance.now();this.spokenDuration=Math.max(1,d.durationMs||raw.length*240);this.phraseIndex=0;
 }
 practice(trial){
   this.resetPage('practice');
   if(trial){this.angles([['path',L('林径',"Trail")],['door',L('门前',"Gate")],['air',L('俯瞰',"Above")]]);this.view('door')}
   else{this.indoorAngles();this.view('sage')}
   const el=this.paper;
   btn(el,trial?L('‹  回林径',"‹  Back to the trail"):L('‹  回到居所',"‹  Back to the room"),()=>trial?this.menu():this.room(),'sageBack');
   node(el,'small','sageOver',this.person.name+L('　/　离线小读',"   /   Offline reading"));
   node(el,'h2','',L('从一个问题开始',"Start with a question"));
   const options=node(el,'div','sageOptions');
   const reply=node(el,'p','sageQuote');
   const source=node(el,'small');let compare=false,selected=0;
   const alternate=node(el,'div','sageAlternates');
   const pick=i=>{
     if(this.auxBusy){this.voice('stop');this.closePlayback()}
     selected=i;
     reply.textContent=this.person.answers[i];
     source.textContent=L('现代拟答 · 延伸阅读　',"Imagined reply · Further reading   ")+this.person.book;
     alternate.replaceChildren();
     if(compare)for(const k of this.opened){
       if(k===this.id)continue;
       const card=node(alternate,'div');node(card,'b','',this.hosts[k].name+' · '+this.hosts[k].theme);
       node(card,'p','',this.hosts[k].answers[i]);node(card,'small','',L('延伸阅读　',"Further reading   ")+this.hosts[k].book);
     }
     [...options.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
   };
   questions().forEach((q,i)=>btn(options,q,()=>pick(i),'sageOption'));
   pick(0);
   if(this.native&&this.claimed)this.auxiliaryVoice(el,()=>this.person.answers[selected]);
   if(!trial&&this.opened.length>1){
     const swap=btn(el,L('同题对读',"Compare perspectives"),()=>{
       compare=!compare;pick(selected);swap.textContent=compare?L('收起对读',"Hide comparison"):L('同题对读',"Compare perspectives");
       if(compare)reply.scrollIntoView({block:'start'});
     },'sageOption');
     el.append(alternate);
   }
   if(!trial&&this.native)btn(el,L('写下接下来的一步',"Write down your next step"),()=>this.writeLeaf(),'sageMain');
 }
 trees(selected=0){
   const origin=this.page==='room'?'room':'menu';
   this.resetPage('trees');this.view('trees');
   const el=this.paper;
   btn(el,L('‹  返回',"‹  Back"),()=>origin==='room'?this.room():this.menu(),'sageBack');
   node(el,'small','sageOver',this.claimed?L('这条林径的工作树',"Your trees on this trail"):this.tokens?L('开路预览 · 里程碑前的十二棵树',"Preview · The twelve trees at this milestone"):L('开路前 · 最近的工作树',"Preview · Your recent trees"));
   node(el,'h2','',this.person.place);
   if(!this.trail.length){node(el,'p','sageDescription',L('累计专注 25 分钟，第一棵工作树就会出现在这里。',"Your first tree appears after 25 minutes of focus."));return}
   const strip=node(el,'div','sageIndex');
   this.trail.forEach((t,i)=>{
     const pick=()=>this.showTree(i);
     btn(strip,String(i+1),pick);
     const pin=btn(this.pins,String(i+1),pick);pin.hidden=true;pin.setAttribute('aria-label',L('沿途第 ',"Trail tree ")+(i+1)+L(' 棵',""));
   });
   this.treeBody=node(el,'div','sageCard');this.showTree(this.trail[selected]?selected:0);
   this.msg.textContent=L('选择树牌查看本机记录。树牌内容不会自动发给在线服务。',"Select a tree to see local records. Nothing is sent automatically.");
 }
 showTree(i){
   const row=this.trail[i];if(!row)return;
   for(const list of [this.pins,this.paper.querySelector('.sageIndex')])
    [...list.children].forEach((n,j)=>n.setAttribute('aria-pressed',String(i===j)));
   this.current=row.index;
   const s=this.app.source,el=this.treeBody;el.replaceChildren();
   if(row.index<0){node(el,'p','',L('这棵树的原记录已变更，保留纪念位置。',"The linked record has changed. This spot remains as a keepsake."));return}
   node(el,'small','',row.day+L('　·　全林第 ',"  ·  Tree #")+(row.index+1)+L(' 棵',""));
   node(el,'h2','',(uiText(s.names[row.species])||L('工作树',"Focus tree"))+'　·　'+(uiText(s.categories[row.category])||L('专注',"Focus")));
   if(canEditTree(this.app,row.index,row.day))btn(el,L('调整今日标签',"Edit today’s tags"),()=>editTree(this.app,row.index,row.day),'sageOption');
   this.tasks=node(el,'div','sageTasks');
   if(this.native)this.command('card',row.index);
   else node(this.tasks,'small','',L('在 Windows 版可以查看关联任务。',"Open linked tasks in the Windows app."));
 }
 showTasks(tasks){
   this.tasks.replaceChildren();
   node(this.tasks,'small','',tasks.length?L('参与培育的工作记录 · 点击打开',"Choose a session to view its record."):L('没有可查看的关联记录。',"No linked records are available."));
   for(const t of tasks){
     const b=btn(this.tasks,'',()=>this.command('task',this.current+'|'+t.key),'sageOption');
     node(b,'span','',t.title);node(b,'small','',L('整轮 ',"Session  ")+Math.floor(t.seconds/60)+L(' 分'," min"));
     if(this.claimed&&this.native)btn(this.tasks,L('用这条记录起草问题',"Draft a question about this session"),()=>{
       const old=this.drafts[this.id].trim();
       const draft=L('我在「',"I worked on “")+Array.from(t.title||L('专注任务',"a task")).slice(0,35).join('')+L('」上投入了 ',"” for ")+Math.floor(t.seconds/60)+L(' 分钟。下一步怎样做得更好？'," minutes. How might I approach the next step?");
       if(old&&old!==draft){this.msg.textContent=L('已有未发送的问题，请先回到对话，保留或清空原文。',"You have an unsent question. Return to the chat to review or clear it.");return}
       this.drafts[this.id]=draft;this.talk();
     },'sageMini');
   }
 }
 writeLeaf(){
   this.resetPage('leaf');this.indoorAngles();this.view('tea');
   const el=this.paper;
   btn(el,L('‹  回到居所',"‹  Back to the room"),()=>this.room(),'sageBack');
   node(el,'small','sageOver',this.person.place+L('　/　叶笺',"   /   Leaf note"));
   node(el,'h2','',L('下一轮，先做一件事',"One step for the next session"));
   const f=this.leaf=textbox(el,L('下一轮计划',"Plan for next session"),128,L('例如，打开图二，核对坐标轴单位。',"For example, check the axis labels in Figure 2."));
   f.value=this.notes[this.id];
   const submit=btn(el,L('追加到下一项计划',"Append to my next plan"),()=>{
     const text=f.value.trim().replace(/[\r\n\t]+/g,' ');
     if(text&&this.plan){this.submittedLeaf=f.value;this.command('leaf',text)}
   },'sageMain');
   f.oninput=()=>{this.notes[this.id]=f.value;submit.disabled=!this.plan||!f.value.trim()};f.oninput();
   this.msg.textContent=this.plan?L('保留原计划和时长。未追加的叶笺只在本次问道中暂存。',"Your plan and duration stay intact. Notes not added to a plan are discarded when you leave."):L('请先在「工作记录」开启任务记录与计划栏。',"Enable task notes and the plan field in Work log first.");
 }
 voiceError(message){
   clearTimeout(this.voiceWatch);
   this.held=false;this.closePlayback();
   if(this.page==='talk'){this.state='error';this.controls();}
   if(this.helper)this.helper.disabled=false;
   if(this.msg)this.msg.textContent=message;
 }
 watchResponse(ms){
   clearTimeout(this.voiceWatch);
   this.voiceWatch=setTimeout(()=>{
     if(!this.open)return;
     // 即使主机从未收到原消息，也让界面能继续使用。不自动重试计费请求。
     this.send('sagevoice|'+this.id+'|stop|');
     this.voiceError(L('本次等待超时。请检查输入后重试，未自动重发。','No reply in time. Check the input before retrying. Nothing was resent.'));
   },ms);
 }
 voice(action,txt=''){
   const command='sagevoice|'+this.id+'|'+action+'|'+txt;
   if(typeof txt!=='string'||command.length>240||
      action==='ask'&&txt.length>140||action.startsWith('read')&&txt.length>160||
      /[\uD800-\uDFFF]/u.test(txt)){
     this.voiceError(L('请缩短内容或检查未完整的字符后重试。','Shorten the text or check incomplete characters, then retry.'));
     return false;
   }
   if(this.send(command)===false){
     this.voiceError(L('未能提交，请返回后重试。','The request could not be sent. Return and try again.'));
     return false;
   }
   if(action!=='cancel'&&action!=='settings')this.watchResponse(9000);
   return true;
 }
 talk(){
   this.resetPage('talk');this.indoorAngles();this.view('sage');
   const el=this.paper;this.held=false;this.state='waiting';this.available=false;
   const title=node(el,'div','sageRow');
   btn(title,L('‹  离席',"‹  Leave chat"),()=>this.room(),'sageBack');
   btn(title,L('写叶笺',"Leaf note"),()=>this.writeLeaf(),'sageMini');
   node(el,'h2','',this.id===KANT?L('致康德的一封信','A letter to Kant'):L('与',"Talk with ")+this.person.name+L('聊聊',""));
   node(el,'small','sageOver',L('AI 拟答，非史料原文',"AI interpretation"));
   this.speaker=btn(el,L('音色设置','Voice settings'),()=>this.voice('settings'),'sageVoiceChoice');
   this.history=node(el,'div','sageMessages');this.history.setAttribute('aria-live','polite');
   this.prompt=node(this.history,'p','sageGreeting',this.person.touch);
   const field=this.input=textbox(el,L('向',"Ask ")+this.person.name+L('提问'," a question"),140,L('输入问题，或勾选下方的麦克风选项…',"Type a question or enable the microphone below…"));
   field.value=this.drafts[this.id];field.oninput=()=>{this.drafts[this.id]=field.value;this.controls()};
   const row=node(el,'div','sageRow');
   this.submit=btn(row,L('发送问题',"Send question"),()=>{
     if(this.submit.disabled)return;
     this.asking=field.value.trim();this.state='asking';this.controls();this.voice('ask',this.asking);
   },'sageMain');
   this.speak=btn(row,L('朗读回答',"Read aloud"),()=>{if(!this.speak.disabled){this.state='speaking';this.controls();this.voice('read',this.turns.at(-1).answer)}},'sageOption');
   const label=node(el,'label','sageCheck');this.mic=node(label,'input');this.mic.type='checkbox';node(label,'span','',L('允许本次按住录音 · 最多 20 秒',"Allow push-to-talk for this chat · 20 s max"));
   this.mic.onchange=()=>{if(!this.mic.checked)this.quitRecording();this.controls()};
   const tools=node(el,'div','sageRow');
   this.record=btn(tools,L('按住说话',"Hold to speak"),null,'sageOption');
   const start=()=>{
     if(!this.mic.checked||this.held||this.record.disabled)return;
     this.held=true;this.state='recording';this.controls();this.voice('record');
   };
   const end=()=>{if(!this.held)return;this.held=false;this.voice('release')};
   this.record.onpointerdown=e=>{if(e.button===0){this.record.setPointerCapture(e.pointerId);start()}};
   this.record.onpointerup=end;this.record.onpointercancel=()=>this.quitRecording();
   this.record.onlostpointercapture=()=>{if(this.held)this.quitRecording()};
   this.record.onkeydown=e=>{if((e.code==='Space'||e.code==='Enter')&&!e.repeat){e.preventDefault();start()}};
   this.record.onkeyup=e=>{if(e.code==='Space'||e.code==='Enter')end()};
   this.record.onblur=()=>{if(this.held)this.quitRecording()};
   this.transcribe=btn(tools,L('确认上传小米转写',"Upload to MiMo for transcription"),()=>{this.state='transcribing';this.controls();this.voice('transcribe')},'sageOption');
   this.stop=btn(tools,L('取消操作',"Cancel"),()=>{this.held=false;this.voice('stop')},'sageMini');
   this.practiceBtn=btn(el,L('看离线问答',"Read offline"),()=>this.practice(false),'sageText');
   this.connect=btn(el,L('返回主窗口设置密钥',"Go to API key settings"),()=>this.send('sage|settings'),'sageText');
   node(el,'small','sageDisclosure',L('将发送问题和最近三轮问答。OpenRouter 会转交模型服务商。录音仅在确认后送 MiMo 转写，朗读只发送选中段落。可能计费。','Your question and up to three turns go to the selected provider. OpenRouter routes to a model provider. Audio goes to MiMo only on confirmation. Reading sends the selected passage. Fees may apply.'));
   this.msg.textContent=L('正在检查本机设置…',"Checking local settings…");this.controls();this.voice('status');
 }
 quitRecording(){
   if(this.page==='talk'&&['recorded','recording','transcribing'].includes(this.state)){
     this.held=false;this.voice('stop');
   }
 }
 controls(){
   if(this.page!=='talk')return;
   const take=this.state==='recorded',rec=this.state==='recording',busy=rec||take||['asking','speaking','transcribing'].includes(this.state);
   this.submit.disabled=busy||!this.available||!this.input.value.trim();
   this.input.readOnly=busy;
   this.speak.disabled=busy||!this.canRead||!this.turns.length;
   this.speaker.disabled=busy;
   this.mic.disabled=!this.canTranscribe||!this.available||busy&&!rec&&!take;
   this.record.disabled=!rec&&(busy||!this.mic.checked||!this.canTranscribe||!this.available);
   this.record.textContent=rec?L('松开结束',"Release to stop"):L('按住说话',"Hold to speak");
   this.record.hidden=take;
   this.transcribe.hidden=!take;
   this.stop.hidden=!busy;
   this.stop.textContent=take?L('丢弃录音',"Discard"):L('停止',"Stop");
   this.practiceBtn.hidden=this.available;
   this.connect.hidden=this.available||this.state==='waiting';
 }
 voiceReply(d){
   if(!this.open||this.id!==d.sage||(!this.auxRead&&this.page!=='talk'))return;
   clearTimeout(this.voiceWatch);
   if(d.state==='speaking')this.watchResponse(d.playing?Math.min(150000,Math.max(9000,(d.durationMs||0)+7000)):75000);
   if(d.state==='recording'||d.state==='recorded'||d.state==='asking'||d.state==='transcribing')this.watchResponse(75000);
   if(d.state==='speaking')this.playFeedback(d);else if(d.state!=='ready')this.closePlayback();
   if(this.auxRead){
     const ok=this.readChinese?(d.canReadZh??d.canRead??d.available):(d.canRead??d.available);
     const name=this.readChinese?(d.voiceZh||d.voice):d.voice;
     this.auxSpeak.disabled=!ok;this.helper.disabled=this.auxBusy;
     this.helper.textContent=(name?name+' · ':'')+L('音色设置','Voices')+(ok?L(' · 在线计费',' · Paid audio'):'');
     if(d.state==='error'||!ok&&d.state==='ready')this.msg.textContent=ok?uiText(d.text):L('请先在音色设置中配置语音服务。','Configure a voice provider first.');
     return;
   }
   this.canRead=d.canRead??d.available;
   this.speaker.textContent=(d.voice?d.voice+'   ·   ':'')+L('音色设置','Voices');
   this.available=!!d.available;this.state=d.state;this.canTranscribe=d.canTranscribe??d.available;
   if(this.submit)this.submit.textContent=L('发送给 ','Send to ')+(d.provider||'MiMo');
   this.msg.textContent=uiText(d.text)||'';
   if(d.state==='ready'&&this.available)this.msg.textContent=L('输入后核对文字，点发送或按 Ctrl + Enter。',"Review the text and press Send or Ctrl + Enter.");
   if(this.state!=='recording')this.held=false;
   if(d.state==='answer'){
     const t={question:this.asking,answer:d.text};this.turns.push(t);this.turns=this.turns.slice(-3);
     this.history.replaceChildren();
     for(const pair of this.turns){
       node(this.history,'div','sageQuestion',pair.question);node(this.history,'div','sageAnswer',pair.answer);
     }
     this.input.value=this.drafts[this.id]='';this.msg.textContent=L('可继续追问，或把自己的下一步写在叶笺上。',"Ask a follow-up or put the next step in a leaf note.");
     this.history.scrollTop=this.history.scrollHeight;
   }else if(d.state==='transcript'){
     const before=this.input.value.trim(),s=(before?before+' ':'')+d.text;
     if(s.length>140){
       this.msg.textContent=L('合并后超过 140 字，请从下列转写中选取需要的部分。',"This would exceed 140 characters. Select the part you want from the transcript.");
       node(this.history,'div','sageAnswer',d.text);this.history.scrollTop=this.history.scrollHeight;
     }else{
       this.input.value=this.drafts[this.id]=s;
       this.msg.textContent=L('请先核对文字。点击发送才会向所选服务提问。',"Check the text. Press Send when you are ready to ask.");
     }
   }
   this.controls();
 }
 leave(){
   if(!this.open)return;
   this.closePlayback();this.auxRead=false;this.speaker=this.auxSpeak=this.helper=this.verseLine=this.verseList=this.verseNav=this.coverButton=null;
   this.readingCard=this.readingCount=this.readingSource=this.readingList=this.recallButton=this.readIndices=null;
   if(this.native){if(this.page==='talk')this.voice('cancel');this.send('sage|close')}
   this.open=false;clearTimeout(this.voiceWatch);this.measures?.dispose();this.measures=null;
   clearTimeout(this.timeout);clearTimeout(this.watch);this.held=false;
   this.art?.dispose();this.art=null;this.laid=null;this.sceneKey=null;
   this.layer.hidden=true;this.layer.replaceChildren();this.turns=[];this.drafts=[];this.notes=[];this.asking='';this.submittedLeaf='';this.connect=null;
   for(const key of ['tasks','treeBody','history','input','leaf','paper','stage','frame','submit','record','prompt','mic','stop','transcribe','practiceBtn','speak','ribbon','pins','msg','place','tip','quit','clockView','lighting'])this[key]=null;
   document.body.classList.remove('atPortal');$('hud').inert=false;
   const p=this.app.park;p?.keys.clear();p?.shadows(true);p?.markDirty();$('scene').focus({preventScroll:true});this.wake();
 }
 dispose(){this.leave();this.layer.remove();window.removeEventListener('blur',this.blurred);window.removeEventListener('keydown',this.keys,true)}
}
