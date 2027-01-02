// SPDX-License-Identifier: MPL-2.0
// Local, voluntary whole-screen adjustment. No disk state or global ColorSync reset.
#ifndef FL_GAMMA_H
#define FL_GAMMA_H
#define FLMAX 4096
#define FL_GAMMA_DEFAULT_MIN 80
#define FL_GAMMA_NIGHT_MIN 50
#define FL_GAMMA_TRIAL_SECONDS 10.0
#define FL_GAMMA_MAX_SECONDS (8.0*3600.0)
typedef struct { unsigned n; float v[3][FLMAX]; } FLRamp;
static inline int flToneOK(FLTone t,int night){
    return (night==0||night==1)&&t.level>=(night?FL_GAMMA_NIGHT_MIN:FL_GAMMA_DEFAULT_MIN)&&
        t.level<=100&&t.kelvin>=5000&&t.kelvin<=6500&&(t.level<100||t.kelvin<6500);
}
static inline int flSane(const FLRamp *r){
    if(r->n<32||r->n>FLMAX)return 0;
    for(unsigned j=0;j<3;j++){
        if(r->v[j][0]>.08f||r->v[j][r->n-1]<.50f)return 0;
        for(unsigned i=0;i<r->n;i++){
            float x=r->v[j][i];
            if(!(x>=0.f&&x<=1.f)||(i&&x<r->v[j][i-1]))return 0;
        }
    }
    return 1;
}
static inline int flNear(const FLRamp *a,const FLRamp *b,float eps){
    if(!a->n||a->n!=b->n||a->n>FLMAX)return 0;
    for(unsigned c=0;c<3;c++)for(unsigned i=0;i<a->n;i++){
        float d=a->v[c][i]-b->v[c][i];
        if(!(d>=-eps&&d<=eps))return 0;
    }
    return 1;
}
static inline double flGain(FLTone t,int c){
    double warm=(6500-t.kelvin)/1500.;
    return t.level*.01*(c==0?1.:c==1?1.-.054*warm:1.-.155*warm);
}
// Retain only the 31 limits, never the calibration. A warmer setting needs more headroom.
typedef struct { int level[31]; } FLNightLimits;
static inline int flNightSuitable(const FLRamp *src){
    for(int c=0;c<3;c++){
        const float *v=src->v[c];
        if(v[src->n-1]<.85f||v[src->n/2]-v[0]<.18f)return 0;
    }
    return 1;
}
static inline int flNightFloor(const FLRamp *src,int kelvin){
    if(kelvin<5000||kelvin>6500||(src&&(!flSane(src)||!flNightSuitable(src))))return FL_GAMMA_DEFAULT_MIN;
    for(int i=FL_GAMMA_NIGHT_MIN;i<FL_GAMMA_DEFAULT_MIN;i++){
        int c=0;
        for(;c<3;c++){
            double base=src?src->v[c][0]:0.,white=src?src->v[c][src->n-1]:1.;
            if((float)(base+(white-base)*flGain((FLTone){i,kelvin},c))<.50f)break;
        }
        if(c==3)return i;
    }
    return FL_GAMMA_DEFAULT_MIN;
}
static inline void flMeasureNight(FLNightLimits *limits,const FLRamp *src){
    for(int i=0;i<31;i++)limits->level[i]=flNightFloor(src,5000+i*50);
}
static inline int flDisplayMinimum(const FLNightLimits *limits,int kelvin){
    if(kelvin<5000||kelvin>6500||kelvin%50!=0)return FL_GAMMA_DEFAULT_MIN;
    int n=limits->level[(kelvin-5000)/50];
    return n>=FL_GAMMA_NIGHT_MIN&&n<=FL_GAMMA_DEFAULT_MIN?n:FL_GAMMA_DEFAULT_MIN;
}
static inline void flCurve(const FLRamp *src,FLRamp *out,FLTone t,double u){
    // Fade in from the exact measured ramps. Preserve each black endpoint and avoid accumulating rounding.
    out->n=src->n;
    for(unsigned c=0;c<3;c++){
        double base=src->v[c][0],gain=1+(flGain(t,c)-1)*(u*u*(3-2*u));
        for(unsigned i=0;i<src->n;i++)out->v[c][i]=(float)(base+(src->v[c][i]-base)*gain);
    }
}
static inline int flGammaTarget(const FLRamp *src,FLRamp *out,FLTone t,int night){
    if(!flToneOK(t,night)||!flSane(src))return 0;
    // Never compound a deeply attenuated calibration. Validate the endpoint before the mild first trial.
    flCurve(src,out,t,1.);
    if(!flSane(out))return 0;
    if(t.level<FL_GAMMA_DEFAULT_MIN&&!flNightSuitable(src))return 0;
    return 1;
}
static inline void flGammaStep(const FLRamp *from,const FLRamp *target,FLRamp *out,unsigned step){
    double u=step/12.,mix=u*u*(3.-2.*u);
    out->n=from->n;
    for(unsigned c=0;c<3;c++)for(unsigned i=0;i<from->n;i++){
        double a=from->v[c][i],b=target->v[c][i];
        out->v[c][i]=step==12?target->v[c][i]:(float)(a+(b-a)*mix);
    }
}
#ifndef FL_SIMULATION
#if !defined(FT_CROSS)
#import <sys/socket.h>
#import <sys/wait.h>
#import <poll.h>
#import <libproc.h>
#import <spawn.h>
#import <string.h>
#endif
#define FL_PIPE 3
#define FL_WORKER "--forestime-ramp-guard"
typedef struct { unsigned screen; FLTone tone; pid_t owner; int night; char displayKey[37]; } FLJob;
typedef struct { pid_t pid;int fd; } FLGuard;
static int flReady(int fd,int ms){
    struct pollfd p={fd,POLLIN,0};
    int rc=poll(&p,1,ms);
    return rc==0?0:(rc==1&&(p.revents&POLLIN))?1:-1;
}
static int flSend(int fd,const void *bytes,unsigned size){
    return send(fd,bytes,size,MSG_DONTWAIT)==(long)size;
}
static int flClosed(int fd){
    struct pollfd p={fd,0,0};
    return poll(&p,1,0)!=0;
}
static int flEligible(unsigned s){
    unsigned v=CGDisplayVendorNumber(s);
    return s&&v&&v!=65535&&v!=0xf0f0&&CGDisplayIsActive(s)&&CGDisplayIsOnline(s)&&
        !CGDisplayIsInMirrorSet(s)&&!CGDisplayIsAsleep(s)&&(CGDisplayIsBuiltin(s)||CGDisplayModelNumber(s));
}
static int flLoad(unsigned s,unsigned n,FLRamp *r){
    return !CGGetDisplayTransferByTable(s,n,r->v[0],r->v[1],r->v[2],&r->n)&&r->n==n;
}
static int flWrite(unsigned s,const FLRamp *r){
    return !CGSetDisplayTransferByTable(s,r->n,r->v[0],r->v[1],r->v[2]);
}
static int flSame(unsigned s,NSString *key){
    @autoreleasepool{return [key isEqualToString:keyFor(s)]&&CGDisplayIsOnline(s);}
}
// A numeric screen ID can be reused after hot-plug. Bind the trial to the UUID chosen in the panel.
static int flExpected(NSString *key, const FLJob *j){
    const char *text=key.UTF8String;
    return text&&key.length==36&&!j->displayKey[36]&&!strcmp(text,j->displayKey);
}
// Only this short-lived helper writes the display. The parent owns the sole other socket end.
// EOF, a lost heartbeat or a missed keep deadline restores even when the parent has crashed.
static int flWorker(void){
    char a[4096]={0},b[4096]={0};
    pid_t owner=getppid();
    if(owner<=1||proc_pidpath(owner,a,sizeof a)<=0||proc_pidpath(getpid(),b,sizeof b)<=0||strcmp(a,b))return 1;
    FLJob j;
    if(flReady(FL_PIPE,2000)!=1||recv(FL_PIPE,&j,sizeof j,0)!=sizeof j||j.owner!=owner||!flToneOK(j.tone,j.night)||!flEligible(j.screen))return 1;
    unsigned s=j.screen,n=CGDisplayGammaTableCapacity(s);
    NSString *key=keyFor(s);
    static FLRamp original,last,next,observed,target,mild,from;
    if(!flExpected(key,&j)||n<32||n>FLMAX||!flLoad(s,n,&original)||!flGammaTarget(&original,&target,j.tone,j.night))return 1;
    last=original;
    int written=0,kept=0,preflight=j.tone.level<FL_GAMMA_DEFAULT_MIN;
    if(preflight)flCurve(&original,&mild,(FLTone){95,6500},1.);
    // Only the worker may advance to the night target. A keep request cannot skip the mild trial.
    for(;;){
        from=last;
        for(unsigned i=1;i<=12;i++){
            if(getppid()!=owner||flClosed(FL_PIPE)||!flSame(s,key)||!flEligible(s)||!flLoad(s,n,&observed)||!flNear(&observed,&last,.00008f))goto cleanup;
            flGammaStep(&from,preflight?&mild:&target,&next,i);
            if(!flWrite(s,&next)){
                if(!flLoad(s,n,&observed))return 3;
                if(!flNear(&observed,&last,.00008f)){
                    if(!flNear(&observed,&next,.0041f))return 2;
                    written=1;last=observed;
                }
                goto cleanup;
            }
            written=1;last=next;
            // Take a fresh sample after a transient read failure instead of treating the
            // unquantized request as the last known hardware curve.
            if(!flLoad(s,n,&observed)){
                usleep(15000);
                if(!flSame(s,key)||!flLoad(s,n,&observed)||!flNear(&observed,&next,.0041f))goto cleanup;
                last=observed;
                goto cleanup;
            }
            if(!flNear(&observed,&next,.0041f))goto cleanup;
            last=observed;
            if(!flSane(&last))goto cleanup;
            usleep(!preflight&&j.tone.level<65?60000:30000);
        }
        if(flNear(&last,&from,.0001f)||!flSend(FL_PIPE,preflight?"P":"A",1))goto cleanup;
        double start=nowTime(),deadline=start+FL_GAMMA_TRIAL_SECONDS;
        for(;;){
            char c=0;
            double remaining=deadline-nowTime();
            if(remaining<=0||flReady(FL_PIPE,remaining<2.2?(int)(remaining*1000):2200)!=1||
               recv(FL_PIPE,&c,1,0)!=1||getppid()!=owner||nowTime()>=deadline)goto cleanup;
            if(!flSame(s,key)||!flEligible(s)||!flLoad(s,n,&observed)||!flNear(&last,&observed,.00008f))goto cleanup;
            if(c=='.')continue;
            if(kept||nowTime()<start+1.)goto cleanup;
            if(c=='T'&&preflight){preflight=0;break;}
            if(c!='K'||preflight||!flSend(FL_PIPE,"K",1))goto cleanup;
            kept=1;deadline=nowTime()+FL_GAMMA_MAX_SECONDS;
        }
    }
cleanup:
    if(!written)return 1;
    // Never replace a newer calibration, including a change made by another application.
    for(int retry=0;retry<5;retry++){
        if(!flSame(s,key)||CGDisplayIsInMirrorSet(s))return 2;
        if(flLoad(s,n,&observed)){
            if(flNear(&observed,&original,.00008f))return 0;
            if(!flNear(&observed,&last,.00008f))return 2;
            if(flWrite(s,&original)&&flLoad(s,n,&observed)&&flNear(&observed,&original,.00008f))return 0;
        }
        usleep(60000);
    }
    return 3;
}
static int flStart(FLGuard *g,FLJob j,NSString *key){
    char path[4096]={0};
    int pair[2],yes=1;
    const char *text=key.UTF8String;
    if(!text||key.length!=36)return 0;
    for(unsigned i=0;i<37;i++)j.displayKey[i]=text[i];
    if(!flExpected(key,&j))return 0;
    if(g->pid||!flEligible(j.screen)||!flToneOK(j.tone,j.night)||proc_pidpath(getpid(),path,sizeof path)<=0||
        socketpair(AF_UNIX,SOCK_STREAM,0,pair))return 0;
    posix_spawn_file_actions_t actions;
    int ready=0;
    if(!setsockopt(pair[0],SOL_SOCKET,SO_NOSIGPIPE,&yes,sizeof yes)&&
       !setsockopt(pair[1],SOL_SOCKET,SO_NOSIGPIPE,&yes,sizeof yes)&&
       !posix_spawn_file_actions_init(&actions)){
        char *args[]={path,FL_WORKER,NULL},*vars[]={NULL};
        pid_t child;
        if(!posix_spawn_file_actions_addclose(&actions,pair[0])&&
            !posix_spawn_file_actions_adddup2(&actions,pair[1],FL_PIPE)&&
            (pair[1]==FL_PIPE||!posix_spawn_file_actions_addclose(&actions,pair[1]))&&
            !posix_spawn(&child,path,&actions,NULL,args,vars)){
            g->pid=child;g->fd=pair[0];ready=flSend(g->fd,&j,sizeof j);
        }
        posix_spawn_file_actions_destroy(&actions);
    }
    close(pair[1]);
    if(!g->pid)close(pair[0]);
    return ready;
}
static int flFinish(FLGuard *g){
    if(!g->pid)return 0;
    if(g->fd>=0){close(g->fd);g->fd=-1;}
    for(int i=0;i<55;i++){
        int status=0;
        if(waitpid(g->pid,&status,WNOHANG)==g->pid){
            g->pid=0;
            return status==0?0:status==(1<<8)?2:1; // 2 means rejected before the first write.
        }
        usleep(16000);
    }
    return 1;
}
#endif
#endif
