// SPDX-License-Identifier: MPL-2.0
// 唯一的绘制唤醒点。交互可抢占低频等待，休眠后不补帧。
export class ScenePump{
  constructor(draw,active,env=globalThis){
    this.draw=draw;this.active=active;this.env=env;
    this.timer=this.frame=0;
    this.fire=t=>{this.frame=0;if(this.active())this.draw(t)};
    this.resume=()=>{this.timer=0;this.request()};
  }
  request(delay=0){
    if(!this.active()||this.frame)return;
    if(this.timer){
      if(delay>0)return;
      this.env.clearTimeout(this.timer);this.timer=0;
    }
    if(delay>0)this.timer=this.env.setTimeout(this.resume,delay);
    else this.frame=this.env.requestAnimationFrame(this.fire);
  }
  stop(){
    if(this.frame)this.env.cancelAnimationFrame(this.frame);
    if(this.timer)this.env.clearTimeout(this.timer);
    this.frame=this.timer=0;
  }
}

export function drawerVisible(app){
  return !!(app.home?.decorateOpen||app.study?.cardOpen||app.companion?.panelOpen||
    app.academy?.panelOpen||app.leisure?.drawerOpen||app.study?.book?.dialog);
}

// 只观察参与构图的容器。保留跨屏、改变窗口大小和中英文重排时的精确位置。
export function insetCache(read,...nodes){
  let stale=true,value;
  const invalidate=()=>{stale=true};
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(invalidate):null;
  for(const node of nodes)if(node)observer?.observe(node);
  window.addEventListener('resize',invalidate);
  return {
    current(){
      if(stale||!observer){value=read();stale=false;}
      return value;
    },
    invalidate,
    dispose(){
      observer?.disconnect();
      window.removeEventListener('resize',invalidate);
    }
  };
}
