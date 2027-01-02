// SPDX-License-Identifier: MPL-2.0
// Forestime Light Community | Shared by the Mac app and hardware-free simulation.
#ifndef FORESTIME_LIGHT_CORE
#define FORESTIME_LIGHT_CORE
typedef struct { int level, kelvin; } FLTone;
typedef struct { double r,g,b,opacity; } FLTint;
typedef struct { double x,y,w,h; } FLBox;
typedef struct { FLTone day, night; int dayStart, nightStart; } FLSchedule;
typedef struct { unsigned int wid,screen; int pid; } FLTarget;
enum { FLOff, FLPick, FLTrial, FLKept };
typedef struct { int phase, windowOnly; double end; FLTarget target; } FLSession;
// Preflight is deliberately read-only. Eligibility by itself never authorizes a ramp change.
enum { FLReady,FLNoOutput,FLNoIdentity,FLUnsupported,FLWideRange,FLRecoveryMissing,FLProofing,FLRecoveryIssue };
static inline int flInspection(int selected,int stable,int eligible,double edr,int recover,int watcher,int proof,int fault){
 if(fault)return FLRecoveryIssue;
 if(proof)return FLProofing;
 if(!selected)return FLNoOutput;
 if(!recover||!watcher)return FLRecoveryMissing;
 if(!stable)return FLNoIdentity;
 if(!eligible)return FLUnsupported;
 if(!(edr>0.0&&edr<=1.0))return FLWideRange;
 return FLReady;
}
static inline int flMayTry(int check,int atScreen,int active,int reportOpen){
 return check==FLReady&&atScreen&&!active&&!reportOpen;
}
static inline double flMax(double a,double b){return a>b?a:b;}
static inline double flMin(double a,double b){return a<b?a:b;}
static inline int flValid(FLTone t){return t.level>=40 && t.level<=100 && t.kelvin>=3000 && t.kelvin<=6500;}
static inline int flScheduleOK(FLSchedule s){
 return flValid(s.day)&&flValid(s.night)&&s.dayStart>=0&&s.dayStart<1440&&s.nightStart>=0&&s.nightStart<1440&&s.dayStart!=s.nightStart;
}
static inline int flDay(FLSchedule s,int minute){
 return s.dayStart<s.nightStart?minute>=s.dayStart&&minute<s.nightStart:minute>=s.dayStart||minute<s.nightStart;
}
static inline FLTone flAt(FLSchedule s,int minute){return flDay(s,minute)?s.day:s.night;}
static inline int flMove(int a,int b,int n){return a<b-n?a+n:a>b+n?a-n:b;}
static inline FLTone flNext(FLTone a,FLTone b){
 return (FLTone){flMove(a.level,b.level,3),flMove(a.kelvin,b.kelvin,200)};
}
static inline FLTint flTint(FLTone t){
 if(!flValid(t))return (FLTint){0,0,0,0};
 double q=(double)t.level/100, warm=.16*q*(6500-t.kelvin)/3500;
 double a=flMin(.60,1-q+warm),h=a>0?warm/a:0;
 return (FLTint){h,.53*h,.02*h,a};
}
static inline FLBox flClip(FLBox r,FLBox b){
 double x=flMax(r.x,b.x),y=flMax(r.y,b.y),w=flMin(r.x+r.w,b.x+b.w)-x,h=flMin(r.y+r.h,b.y+b.h)-y;
 if(!(w>0&&h>0&&w<=b.w+0.1&&h<=b.h+0.1))return (FLBox){0,0,0,0};
 return (FLBox){x,y,w,h};
}
// CGWindow uses the top-left of the first screen, AppKit uses its bottom-left.
static inline FLBox flScreenRect(FLBox cg,double primaryTop,FLBox monitor){
 if(!(cg.w>=100 && cg.h>=64 && cg.w<131072 && cg.h<131072))return (FLBox){0,0,0,0};
 return flClip((FLBox){cg.x,primaryTop-cg.y-cg.h,cg.w,cg.h},monitor);
}
static inline int flMatching(FLTarget a,FLTarget b){
 return a.wid&&a.pid>0&&a.screen&&a.pid==b.pid&&a.wid==b.wid&&a.screen==b.screen;
}
static inline FLSession flBegin(int window,unsigned int screen,double now){
 return (FLSession){window?FLPick:FLTrial,window,now+(window?3:10),{0,screen,0}};
}
static inline void flClear(FLSession *s){*s=(FLSession){0};}
static inline int flPick(FLSession *s,FLTarget f,double now){
 if(s->phase!=FLPick||now<s->end)return 0;
 if(now>s->end+.70 || !f.wid||f.pid<=0||s->target.screen!=f.screen){flClear(s);return 0;}
 s->phase=FLTrial;s->end=now+10;s->target=f;return 1;
}
static inline int flKeep(FLSession *s,double now){
 if(s->phase!=FLTrial)return 0;
 if(now>=s->end){flClear(s);return 0;}
 s->phase=FLKept;s->end=0;return 1;
}
static inline int flCanShow(FLSession s,FLTarget current,double now,int blocked){
 return !blocked && s.target.screen && current.screen==s.target.screen &&
       (s.phase==FLKept||(s.phase==FLTrial&&now<s.end))&&(!s.windowOnly||flMatching(s.target,current));
}
#endif
