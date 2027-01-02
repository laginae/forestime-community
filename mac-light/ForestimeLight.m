// SPDX-License-Identifier: MPL-2.0
// Forestime Light Community for Mac — AppKit shades by default, optional guarded SDR ramps. No screen capture or DDC.
#if defined(FT_CROSS)
#import "MacABI.h"
typedef struct _opaque_pthread_t *pthread_t;
extern int pthread_create(pthread_t *,const void *,void *(*)(void*),void *);
extern int pthread_detach(pthread_t);
extern unsigned sleep(unsigned);
@interface NSGraphicsContext : NSObject
+ (void)saveGraphicsState;
+ (void)restoreGraphicsState;
@end
#else
#import <Cocoa/Cocoa.h>
#import <CoreGraphics/CoreGraphics.h>
#import <ColorSync/ColorSync.h>
#import <Carbon/Carbon.h>
#import <unistd.h>
#import <pthread.h>
#endif
#import "FLCore.h"

static BOOL English;
static NSString *T(NSString *zh, NSString *en){return English?en:zh;}
static double nowTime(void){return NSProcessInfo.processInfo.systemUptime;}
static int minuteNow(void){
    NSDate *d=NSDate.date;NSCalendar *c=NSCalendar.currentCalendar;
    return (int)([c component:NSCalendarUnitHour fromDate:d]*60+[c component:NSCalendarUnitMinute fromDate:d]);
}
static NSColor *color(unsigned rgb,double a){
    return [NSColor colorWithSRGBRed:((rgb>>16)&255)/255.0 green:((rgb>>8)&255)/255.0 blue:(rgb&255)/255.0 alpha:a];
}
static NSColor *tintColor(FLTint t){return [NSColor colorWithSRGBRed:t.r green:t.g blue:t.b alpha:t.opacity];}
static FLBox box(NSRect f){return (FLBox){f.origin.x,f.origin.y,f.size.width,f.size.height};}
static NSRect rect(FLBox r){return NSMakeRect(r.x,r.y,r.w,r.h);}
static unsigned screenID(NSScreen *s){
    NSNumber *n=[s.deviceDescription objectForKey:@"NSScreenNumber"];return n.unsignedIntValue;
}
static NSString *keyFor(unsigned screen){
    CFUUIDRef uuid=CGDisplayCreateUUIDFromDisplayID(screen);
    if(!uuid)return nil;
    NSString *key=(__bridge_transfer NSString*)CFUUIDCreateString(NULL,uuid);
    CFRelease(uuid);return key;
}
static NSInteger def(NSString *key,NSInteger initial){
    return [NSUserDefaults.standardUserDefaults objectForKey:key] ? [NSUserDefaults.standardUserDefaults integerForKey:key] : initial;
}
#import "FLGamma.h"
static unsigned tickCount=0,guarded=0;
// If the UI event loop is unresponsive while a shade exists, drop only this process.
// The window server owns shades. Closing the socket asks the separate Gamma worker to release its ramp.
static void *watchdog(void *ctx){
    (void)ctx;
    unsigned last=0,stale=0;
    for(;;){
        sleep(1);
        unsigned t=__atomic_load_n(&tickCount,__ATOMIC_RELAXED);
        if(!__atomic_load_n(&guarded,__ATOMIC_RELAXED)||t!=last)stale=0;
        else if(++stale>=5)_exit(4);
        last=t;
    }
    return NULL;
}
static void background(NSRect f,unsigned rgb,double radius){
    [color(rgb,1) setFill];
    [[NSBezierPath bezierPathWithRoundedRect:f xRadius:radius yRadius:radius] fill];
}
static void mountain(double x,double base,double w,double h,unsigned rgb){
    NSBezierPath *path=NSBezierPath.bezierPath;
    [path moveToPoint:NSMakePoint(x-w,base)];[path lineToPoint:NSMakePoint(x,base-h)];
    [path lineToPoint:NSMakePoint(x+w,base)];[path closePath];[color(rgb,1)setFill];[path fill];
}
@interface FTRoot:NSView @end
@implementation FTRoot
- (BOOL)isFlipped{return YES;}
- (void)drawRect:(NSRect)dirty{
    (void)dirty;[color(0xf4f6ef,1)setFill];[NSBezierPath fillRect:self.bounds];
    background(NSMakeRect(18,248,444,224),0xfffffd,16);
    background(NSMakeRect(18,481,444,62),0xe6eee3,12);
}
@end
@interface FTLake:NSView
@property FLTone tone;
@end
@implementation FTLake
- (BOOL)isFlipped{return YES;}
- (void)drawRect:(NSRect)dirty{
    (void)dirty;
    [NSGraphicsContext saveGraphicsState];
    [[NSBezierPath bezierPathWithRoundedRect:self.bounds xRadius:13 yRadius:13]addClip];
    for(int j=0;j<76;j++){
        double t=j/76.;
        [[NSColor colorWithSRGBRed:.68+.31*t green:.83+.09*t blue:.80-.04*t alpha:1]setFill];
        [NSBezierPath fillRect:NSMakeRect(0,j,444,1.2)];
    }
    [color(0xffefbc,1)setFill];[[NSBezierPath bezierPathWithOvalInRect:NSMakeRect(299,8,43,43)]fill];
    for(int i=0;i<8;i++)mountain(i*73-9,73,95,36+(i*37%31),0x96b6aa);
    for(int i=0;i<7;i++)mountain(i*81+12,72,90,17+(i*23%26),0x638d80);
    [color(0x7baba0,1)setFill];[NSBezierPath fillRect:NSMakeRect(0,64,444,34)];
    for(int i=1;i<=12;i++) {
        [color(0xe8efd0,.45)setFill];[NSBezierPath fillRect:NSMakeRect(304+(i*29%55)-25,65+2*i,7+i*2,1)];
    }
    for(int i=0;i<23;i++){
        double x=i<14?i*11-6:444-(i-14)*11,h=24+(i*31%43)-(i<14?i:i-14);
        [color(0x304d41,1)setFill];[NSBezierPath fillRect:NSMakeRect(x,61,2,19)];
        for(int k=0;k<3;k++)mountain(x,78-k*h*.23,15-k*3,h*.56,i%3==0?0x285044:0x376953);
    }
    [color(0x355d51,1)setFill];[[NSBezierPath bezierPathWithOvalInRect:NSMakeRect(-93,71,285,27)]fill];
    [[NSBezierPath bezierPathWithOvalInRect:NSMakeRect(332,73,175,30)]fill];
    [color(0xc2834d,1)setFill];[NSBezierPath fillRect:NSMakeRect(81,55,30,22)];
    mountain(96,56,22,17,0x704535);
    [color(0xffcf80,1)setFill];[NSBezierPath fillRect:NSMakeRect(87,60,8,9)];
    [color(0x815344,1)setFill];[NSBezierPath fillRect:NSMakeRect(100,59,7,18)];
    for(int i=0;i<10;i++){
        double g=i/9.;[[NSColor colorWithSRGBRed:g green:g blue:g alpha:1]setFill];
        [NSBezierPath fillRect:NSMakeRect(i*44.4,91,44.6,15)];
    }
    [tintColor(flTint(self.tone))setFill];[NSBezierPath fillRect:self.bounds];
    [NSGraphicsContext restoreGraphicsState];
}
@end
@interface FTLayer:NSPanel @end
@implementation FTLayer
- (BOOL)canBecomeKeyWindow{return NO;}
- (BOOL)canBecomeMainWindow{return NO;}
@end
@interface FTChannel:NSObject {
@public
    FLSession session;
    FLSchedule activeSchedule;
    FLTone applied;
    BOOL scheduled;
    BOOL duplicate;
    int capable;
    double edr;
    double stepAt;

}
@property(strong) NSScreen *screen;
@property(strong) FTLayer *layer;
@property(strong) NSRunningApplication *owner;
@property(copy) NSString *identity;
- (void)stop;
- (void)cover:(FLBox)b;
@end
@implementation FTChannel
- (void)stop{
    flClear(&session);
    [self.layer orderOut:nil];[self.layer close];self.layer=nil;self.owner=nil;
    scheduled=NO;stepAt=0;
}
- (void)cover:(FLBox)b{
    FLTint t=flTint(applied);
    if(b.w<1 || b.h<1 || t.opacity<.00001){[self.layer orderOut:nil];return;}
    if(!self.layer){
        self.layer=[[FTLayer alloc]initWithContentRect:rect(b) styleMask:NSWindowStyleMaskBorderless|NSWindowStyleMaskNonactivatingPanel backing:NSBackingStoreBuffered defer:NO];
        self.layer.releasedWhenClosed=NO;
        self.layer.level=NSFloatingWindowLevel+1; self.layer.hasShadow=NO;
        self.layer.opaque=NO; self.layer.ignoresMouseEvents=YES;
        self.layer.hidesOnDeactivate=NO;self.layer.becomesKeyOnlyIfNeeded=YES;
        self.layer.animationBehavior=NSWindowAnimationBehaviorNone;
        self.layer.collectionBehavior=NSWindowCollectionBehaviorCanJoinAllSpaces|NSWindowCollectionBehaviorFullScreenAuxiliary|NSWindowCollectionBehaviorStationary|NSWindowCollectionBehaviorIgnoresCycle;
    }
    NSRect old=self.layer.frame;
    if(old.origin.x!=b.x || old.origin.y!=b.y || old.size.width!=b.w || old.size.height!=b.h)
        [self.layer setFrame:rect(b) display:NO];
    self.layer.backgroundColor=[NSColor colorWithSRGBRed:t.r green:t.g blue:t.b alpha:1];
    self.layer.alphaValue=t.opacity;
    if(!self.layer.visible)[self.layer orderFrontRegardless];
}
@end

// Only the leading ordinary window for the foreground PID. Never access titles or pixels.
static FLTarget visibleTarget(NSRunningApplication *front,NSScreen *screen,FLBox *area){
    int pid=front.processIdentifier;
    if(pid<=0||pid==getpid()||front.terminated||!screen)return (FLTarget){0};
    NSArray *a=(__bridge_transfer NSArray*)CGWindowListCopyWindowInfo(kCGWindowListOptionOnScreenOnly|kCGWindowListExcludeDesktopElements,kCGNullWindowID);
    NSArray *screens=NSScreen.screens;
    if(!screens.count)return (FLTarget){0};
    NSScreen *first=[screens objectAtIndex:0];
    for(NSUInteger i=0;i<a.count;i++){
        NSDictionary *w=[a objectAtIndex:i];
        NSNumber *layer=[w objectForKey:(__bridge NSString*)kCGWindowLayer];
        NSNumber *opacity=[w objectForKey:(__bridge NSString*)kCGWindowAlpha];
        NSNumber *owner=[w objectForKey:(__bridge NSString*)kCGWindowOwnerPID];
        if(!layer||layer.intValue!=0||!owner||owner.intValue==getpid()||(opacity&&opacity.doubleValue<.01))continue;
        if(owner.intValue!=pid)return (FLTarget){0};
        CGRect cg={0};
        NSDictionary *bounds=[w objectForKey:(__bridge NSString*)kCGWindowBounds];
        if(!bounds||!CGRectMakeWithDictionaryRepresentation((__bridge CFDictionaryRef)bounds,&cg))return (FLTarget){0};
        *area=flScreenRect(box(cg),first.frame.origin.y+first.frame.size.height,box(screen.frame));
        NSNumber *number=[w objectForKey:(__bridge NSString*)kCGWindowNumber];
        if(area->w<100||area->h<64||!number.unsignedIntValue)return (FLTarget){0};
        return (FLTarget){number.unsignedIntValue,screenID(screen),pid};
    }
    return (FLTarget){0};
}
typedef struct {
    int window,plan;
    FLSchedule slots;
    FLTone base;
} FLProfile;

static FTChannel *channel(NSArray *a,NSInteger i){
    return (i>=0 && (NSUInteger)i<a.count)?[a objectAtIndex:(NSUInteger)i]:nil;
}
static NSString *field(FTChannel *c,NSString *name){
    return [NSString stringWithFormat:@"Light.%@.%@",c.identity,name];
}
static FLProfile defaults(void){
    return (FLProfile){1,0,{{95,6500},{72,4100},420,1140},{95,6500}};
}
static FLProfile loadProfile(FTChannel *c){
    FLProfile p=defaults();
    if(!c.identity.length)return p;
    p.window=def(field(c,@"Window"),1)!=0;p.plan=def(field(c,@"Schedule"),0)!=0;
    p.base=(FLTone){(int)def(field(c,@"Level"),95),(int)def(field(c,@"Kelvin"),6500)};
    p.slots.day=(FLTone){(int)def(field(c,@"Day"),95),(int)def(field(c,@"DayK"),6500)};
    p.slots.night=(FLTone){(int)def(field(c,@"Night"),72),(int)def(field(c,@"NightK"),4100)};
    p.slots.dayStart=(int)def(field(c,@"DayAt"),420);p.slots.nightStart=(int)def(field(c,@"NightAt"),1140);
    if(!flValid(p.base)||!flScheduleOK(p.slots)||p.slots.dayStart%30||p.slots.nightStart%30)return defaults();
    return p;
}
static void saveProfile(FTChannel *c,FLProfile p){
    if(!c.identity.length)return;
    NSUserDefaults *d=NSUserDefaults.standardUserDefaults;
    [d setInteger:p.window forKey:field(c,@"Window")];[d setInteger:p.plan forKey:field(c,@"Schedule")];
    [d setInteger:p.base.level forKey:field(c,@"Level")];[d setInteger:p.base.kelvin forKey:field(c,@"Kelvin")];
    [d setInteger:p.slots.day.level forKey:field(c,@"Day")];[d setInteger:p.slots.day.kelvin forKey:field(c,@"DayK")];
    [d setInteger:p.slots.night.level forKey:field(c,@"Night")];[d setInteger:p.slots.night.kelvin forKey:field(c,@"NightK")];
    [d setInteger:p.slots.dayStart forKey:field(c,@"DayAt")];[d setInteger:p.slots.nightStart forKey:field(c,@"NightAt")];
}
static OSStatus emergency(EventHandlerCallRef,EventRef,void *);
@interface FTController:NSObject<NSApplicationDelegate,NSWindowDelegate> {
    NSWindow *panel;
    NSStatusItem *item;
    NSMenuItem *openItem,*stopItem,*lockItem,*quitItem;
    NSButton *lang,*pickWindow,*whole,*schedule,*day,*night,*research,*test,*reset,*all,*hide,*p1,*p2,*p3,*scan,*compare;
    NSPopUpButton *screens,*dayTime,*nightTime;
    NSSlider *intensity,*warmth;
    FTLake *lake;
    NSTextField *levelLabel,*kelvinLabel,*hint,*summary,*timeHint,*title,*stateLabel,*shortcut;
    NSView *body;
    NSTimer *timer;
    NSMutableArray *outputs;
    FTChannel *chosen;
    FLProfile draft;
    BOOL editingNight,locked,original,canWatch,canRecover;
    NSButton *curve,*nightOpt,*localProof,*check,*windowDraft;
    NSTextField *curveNote,*checkHeading,*checkBody;
    BOOL showingCheck;
    FLProfile shadeDraft;
    FLGuard guard;
    BOOL gammaMode,gammaReady,gammaKeep,gammaIssue,gammaNight,gammaMild,gammaRefused;
    FLNightLimits nightLimits;
    BOOL nightChecked,nightReadFailed;
    double gammaEnd,gammaAct;
    EventHandlerRef handler;
    EventHotKeyRef hot;
    double last;
}
- (void)emergencyReset;
@end

@implementation FTController
- (NSTextField*)text:(NSString*)str frame:(NSRect)frame size:(double)size bold:(BOOL)bold {
    NSTextField *f=[NSTextField wrappingLabelWithString:str];
    f.font=[NSFont systemFontOfSize:size weight:bold?.28:0];f.frame=frame;
    f.textColor=color(bold?0x23493c:0x537164,1);
    [body addSubview:f];return f;
}
- (NSButton*)button:(NSString*)str frame:(NSRect)frame action:(SEL)a {
    NSButton *b=[NSButton buttonWithTitle:str target:self action:a];
    b.bezelStyle=NSBezelStyleRounded;b.frame=frame;b.font=[NSFont systemFontOfSize:13 weight:.12];
    b.contentTintColor=color(0x205847,1);
    [body addSubview:b];return b;
}
- (NSPopUpButton*)popup:(NSRect)r action:(SEL)a {
    NSPopUpButton *p=[[NSPopUpButton alloc]initWithFrame:r pullsDown:NO];
    p.target=self;p.action=a;p.font=[NSFont systemFontOfSize:13 weight:0];
    [body addSubview:p];return p;
}
- (NSSlider*)slider:(NSRect)r low:(double)lo high:(double)hi name:(NSString*)name {
    NSSlider *slider=[NSSlider sliderWithValue:hi minValue:lo maxValue:hi target:self action:@selector(slide:)];
    slider.frame=r;slider.continuous=YES;[slider setAccessibilityLabel:name];
    [body addSubview:slider];return slider;
}
- (NSMenuItem*)menu:(NSMenu*)m action:(SEL)a code:(NSString*)k {
    NSMenuItem *i=[[NSMenuItem alloc]initWithTitle:@"" action:a keyEquivalent:k];
    i.target=self;[m addItem:i];return i;
}
- (void)setup {
    body=[[FTRoot alloc]initWithFrame:NSMakeRect(0,0,480,624)];
    panel.contentView=body;
    panel.title=T(@"森时社区版 · 柔光实验",@"Forestime Light Community");
    openItem.title=T(@"打开森时社区版 · 柔光实验",@"Open Forestime Light Community");
    stopItem.title=T(@"全部恢复   ⌘⌥⇧0",@"Restore all   ⌘⌥⇧0");
    quitItem.title=T(@"恢复并退出",@"Restore and quit");
    title=[self text:T(@"森时社区版 · 柔光实验",@"Forestime Light Community") frame:NSMakeRect(21,13,280,32) size:23 bold:YES];
    lang=[self button:T(@"EN",@"中文") frame:NSMakeRect(302,11,62,32) action:@selector(language:)];
    hide=[self button:T(@"收至菜单栏",@"Hide panel") frame:NSMakeRect(361,11,104,32) action:@selector(hide:)];
    screens=[self popup:NSMakeRect(17,51,279,31) action:@selector(screenChanged:)];
    [screens setAccessibilityLabel:T(@"选择显示器",@"Display")];
    check=[self button:T(@"自检",@"Check") frame:NSMakeRect(297,49,81,33) action:@selector(inspect:)];
    check.toolTip=T(@"查看上次检测结果。不会调整显示器，也不访问曲线或窗口内容。",@"View the latest scan. No changes to outputs, ramp reads, or window capture.");
    scan=[self button:T(@"刷新",@"Rescan") frame:NSMakeRect(379,49,86,33) action:@selector(rescan:)];
    scan.toolTip=T(@"刷新前将先撤下全部调光。",@"Rescanning stops all current shades.");
    lake=[[FTLake alloc]initWithFrame:NSMakeRect(18,87,444,106)];[body addSubview:lake];
    [lake setAccessibilityLabel:T(@"风景与灰阶预览",@"Landscape and gray scale preview")];
    checkHeading=[self text:@"" frame:NSMakeRect(24,93,294,25) size:13 bold:YES];
    checkBody=[self text:@"" frame:NSMakeRect(24,124,432,68) size:12 bold:NO];
    windowDraft=[self button:T(@"窗口 95%",@"Window 95%") frame:NSMakeRect(318,87,147,34) action:@selector(prepareWindow:)];
    windowDraft.toolTip=T(@"仅预览指定窗口模式、95% 亮度、6500 K。试用前不会接管当前屏幕。",@"Prepare a 95%, 6500 K window preview. No dimming until you start a trial.");
    pickWindow=[self button:T(@"指定窗口",@"One window") frame:NSMakeRect(14,204,139,34) action:@selector(mode:)];
    whole=[self button:T(@"整屏遮罩",@"Shade") frame:NSMakeRect(152,204,97,34) action:@selector(mode:)];
    curve=[self button:@"Gamma" frame:NSMakeRect(248,204,111,34) action:@selector(mode:)];
    compare=[self button:T(@"对比原图",@"Compare") frame:NSMakeRect(358,204,108,34) action:@selector(compare:)];
    levelLabel=[self text:@"" frame:NSMakeRect(32,259,190,22) size:14 bold:YES];
    kelvinLabel=[self text:@"" frame:NSMakeRect(246,259,204,22) size:14 bold:YES];
    intensity=[self slider:NSMakeRect(30,282,202,26) low:40 high:100 name:T(@"亮度比例",@"Brightness")];
    warmth=[self slider:NSMakeRect(244,282,202,26) low:3000 high:6500 name:T(@"近似色温",@"Warmth")];
    intensity.trackFillColor=color(0x3f775e,1);warmth.trackFillColor=color(0xc88c51,1);
    p1=[self button:T(@"日常 95%",@"Day 95%") frame:NSMakeRect(25,314,137,32) action:@selector(preset:)];
    p2=[self button:T(@"阅读 85%",@"Read 85%") frame:NSMakeRect(169,314,137,32) action:@selector(preset:)];
    p3=[self button:T(@"夜间 65%",@"Night 65%") frame:NSMakeRect(313,314,141,32) action:@selector(preset:)];
    schedule=[NSButton checkboxWithTitle:T(@"日夜定时",@"Schedule") target:self action:@selector(setTiming:)];
    schedule.frame=NSMakeRect(32,356,131,29);[body addSubview:schedule];
    day=[self button:T(@"编辑白天",@"Edit day") frame:NSMakeRect(162,353,142,33) action:@selector(period:)];
    night=[self button:T(@"编辑夜间",@"Edit night") frame:NSMakeRect(305,353,147,33) action:@selector(period:)];
    timeHint=[self text:@"" frame:NSMakeRect(32,391,135,27) size:12 bold:NO];
    dayTime=[self popup:NSMakeRect(165,386,138,30) action:@selector(times:)];
    nightTime=[self popup:NSMakeRect(309,386,138,30) action:@selector(times:)];
    nightOpt=[NSButton checkboxWithTitle:T(@"允许夜间低亮度  ·  最低 50%，随色温和屏幕调整",@"Night range  ·  down to 50% where supported") target:self action:@selector(nightRange:)];
    nightOpt.frame=NSMakeRect(29,348,415,24);[body addSubview:nightOpt];
    localProof=[NSButton checkboxWithTitle:T(@"我正在本机实体屏前，已关闭其他调色工具",@"I am at this display with other color tools off") target:self action:@selector(confirmLocal:)];
    localProof.frame=NSMakeRect(29,372,425,24);[body addSubview:localProof];
    curveNote=[self text:@"" frame:NSMakeRect(32,398,418,19) size:11.5 bold:NO];
    [dayTime setAccessibilityLabel:T(@"白天开始",@"Day starts")];
    [nightTime setAccessibilityLabel:T(@"夜间开始",@"Night starts")];
    for(int i=0;i<48;i++){
        NSString *s=[NSString stringWithFormat:@"%02d:%02d",i/2,i%2*30];
        [dayTime addItemWithTitle:s];[nightTime addItemWithTitle:s];
    }
    hint=[self text:@"" frame:NSMakeRect(32,419,418,48) size:12 bold:NO];
    summary=[self text:@"" frame:NSMakeRect(30,490,420,46) size:13 bold:YES];
    research=[self button:@"" frame:NSMakeRect(13,550,126,34) action:@selector(toggleLock:)];
    all=[self button:T(@"全部恢复",@"Restore all") frame:NSMakeRect(138,550,106,34) action:@selector(restoreAll:)];
    reset=[self button:T(@"恢复本屏",@"Restore") frame:NSMakeRect(243,550,99,34) action:@selector(reset:)];
    test=[self button:@"" frame:NSMakeRect(341,550,125,34) action:@selector(trial:)];
    stateLabel=[self text:@"" frame:NSMakeRect(21,590,198,24) size:12 bold:YES];
    shortcut=[self text:T(@"紧急恢复  ⌘ ⌥ ⇧ 0",@"Emergency   ⌘ ⌥ ⇧ 0") frame:NSMakeRect(225,590,234,24) size:12 bold:NO];
    shortcut.alignment=NSTextAlignmentRight;
}
- (void)populate {
    [screens removeAllItems];
    for(NSUInteger i=0;i<outputs.count;i++){
        FTChannel *c=[outputs objectAtIndex:i];
        NSRect r=c.screen.frame;
        [screens addItemWithTitle:[NSString stringWithFormat:@"%lu   ·   %@    (%.0f × %.0f)",i+1,c.screen.localizedName,r.size.width,r.size.height]];
        if(c==chosen)[screens selectItemAtIndex:(NSInteger)i];
    }
    if(!outputs.count)[screens addItemWithTitle:T(@"没有可用显示器",@"No display")];
}
- (FLTone)tone {return draft.plan?(editingNight?draft.slots.night:draft.slots.day):draft.base;}
- (void)setTone:(FLTone)t {
    if(draft.plan){if(editingNight)draft.slots.night=t;else draft.slots.day=t;}else draft.base=t;
    original=NO;
}
- (BOOL)busy {return (guard.pid&&!gammaKeep)||(chosen&&(chosen->session.phase==FLPick||chosen->session.phase==FLTrial));}
- (int)activeCount{
    int count=0;for(NSUInteger i=0;i<outputs.count;i++){
        FTChannel *c=[outputs objectAtIndex:i];if(c->session.phase>=FLTrial)count++;
    }return count+(guard.pid?1:0);
}
- (void)message:(NSString*)s {summary.stringValue=s;}
- (int)inspectionCode {
    return flInspection(chosen!=nil,chosen&&chosen.identity.length>0,chosen?chosen->capable:0,chosen?chosen->edr:0,
                        canRecover,canWatch,locked,gammaIssue);
}
// Only an explicit local confirmation plus night opt-in may read the current table.
// The worker still checks the live display, calibration and target independently.
- (void)checkNightLimits {
    nightChecked=nightReadFailed=NO;
    if(!gammaMode||!gammaNight||guard.pid||!chosen||[self busy]||
       !flMayTry([self inspectionCode],localProof.state==NSControlStateValueOn,[self activeCount],showingCheck))return;
    unsigned s=screenID(chosen.screen);
    nightReadFailed=YES;
    if(!chosen.identity||!flSame(s,chosen.identity)||!flEligible(s)||
       flInspection(1,chosen.identity.length>0,1,chosen.screen.maximumPotentialExtendedDynamicRangeColorComponentValue,
                    canRecover,canWatch,locked,gammaIssue)!=FLReady)return;
    unsigned n=CGDisplayGammaTableCapacity(s);
    FLRamp originalTable;
    if(n<32||n>FLMAX||!flLoad(s,n,&originalTable)||!flSane(&originalTable)||!flSame(s,chosen.identity))return;
    flMeasureNight(&nightLimits,&originalTable);
    nightChecked=YES;nightReadFailed=NO;
}
- (int)gammaFloor {
    if(!gammaNight||nightReadFailed)return FL_GAMMA_DEFAULT_MIN;
    return nightChecked?flDisplayMinimum(&nightLimits,draft.base.kelvin):flNightFloor(0,draft.base.kelvin);
}
- (void)inspect:(id)sender {
    if([self busy])return;
    showingCheck=!showingCheck;
    localProof.state=0;
    if(!guard.pid)nightChecked=nightReadFailed=NO;
    [self update];
}
- (void)prepareWindow:(id)sender {
    if(!chosen||!showingCheck||[self busy]||guard.pid||locked)return;
    if(gammaMode)draft=shadeDraft;
    gammaMode=gammaNight=original=showingCheck=NO;localProof.state=0;
    draft.window=1;draft.plan=0;draft.base=(FLTone){95,6500};
    [self repaint];
}
- (void)confirmLocal:(id)sender {
    if([self busy]||guard.pid||!gammaMode)return;
    [self checkNightLimits];[self repaint];
}
- (void)preview {
    int limit=gammaMode?[self gammaFloor]:40;
    if(gammaMode&&!guard.pid&&draft.base.level<limit)draft.base.level=limit;
    intensity.minValue=limit;
    warmth.minValue=gammaMode?5000:3000;
    FLTone tone=[self tone];intensity.integerValue=tone.level;warmth.integerValue=tone.kelvin;
    levelLabel.stringValue=[NSString stringWithFormat:T(@"亮度   %d%%",@"Brightness   %d%%"),tone.level];
    kelvinLabel.stringValue=[NSString stringWithFormat:T(@"近似色温   %d K",@"Approx.   %d K"),tone.kelvin];
    // With a live ramp the whole display, including the preview, is already adjusted.
    lake.tone=original||guard.pid?(FLTone){100,6500}:tone;lake.needsDisplay=YES;
    compare.title=original?T(@"返回预览",@"Show preview"):T(@"对比原图",@"Compare");
}
- (void)update {
    BOOL busy=[self busy],live=chosen&&chosen->session.phase>=FLTrial;
    BOOL edit=!locked&&!busy&&chosen&&!guard.pid;
    [self preview];
    int code=[self inspectionCode];
    NSString *reason=nil;
    switch(code){
        case FLNoOutput:reason=T(@"没有可以单独调节的屏幕。",@"No independent display available.");break;
        case FLNoIdentity:reason=T(@"身份不稳定，不能保存本屏偏好或试用 Gamma。",@"Unstable identity. Gamma and saved presets are disabled.");break;
        case FLUnsupported:reason=T(@"显示路径不适合 Gamma，请改用遮罩。",@"Display path unsuitable for Gamma. Use a shade.");break;
        case FLWideRange:reason=T(@"支持扩展动态范围或信息不完整，请使用遮罩。",@"Extended range or unknown display mode. Use a shade.");break;
        case FLRecoveryMissing:reason=T(@"恢复键或看护不可用，仅可预览。",@"Shortcut or guard unavailable. Preview only.");break;
        case FLProofing:reason=T(@"科研绘图锁已开启。所有调光均已暂停。",@"Proofing mode blocks all adjustments.");break;
        case FLRecoveryIssue:reason=T(@"恢复未经确认，请在系统设置中检查显示器。",@"Restore not verified. Check Displays in System Settings.");break;
        default:reason=T(@"通过初筛。仍需本人核对实体屏和其他调色工具。",@"Initial checks passed. Confirm the physical display yourself.");break;
    }
    check.enabled=!busy;
    check.title=showingCheck?T(@"返回",@"Back"):T(@"自检",@"Check");
    checkBody.hidden=checkHeading.hidden=windowDraft.hidden=!showingCheck;
    lake.hidden=showingCheck;
    windowDraft.enabled=edit;
    if(showingCheck){
        NSString *mode=guard.pid?@"Gamma":!chosen||chosen->session.phase==FLOff?T(@"未调光",@"Off"):
            chosen->session.windowOnly?T(@"指定窗口",@"Window"):T(@"整屏遮罩",@"Display shade");
        checkHeading.stringValue=[NSString stringWithFormat:T(@"只读自检  ·  %@   /   %lu 块可选",@"Current  ·  %@   /   %lu available"),mode,outputs.count];
        checkBody.stringValue=[NSString stringWithFormat:@"%@\n%@\n%@",reason,
            canRecover&&canWatch?T(@"恢复键与看护已就绪。",@"Emergency shortcut and guard ready."):T(@"请先检查恢复键和看护。",@"Check the shortcut and guard."),
            T(@"远程连接请在主控端选窗口。刷新会先恢复各屏。",@"Use Window on the local Mac. Rescan restores all.")];
    }
    if(showingCheck)edit=NO;
    lang.enabled=hide.enabled=scan.enabled=research.enabled=!busy;
    lockItem.title=research.title=locked?T(@"退出绘图模式",@"Exit proofing"):T(@"科研绘图模式",@"Proofing");
    screens.enabled=!busy&&!guard.pid&&outputs.count>0;
    pickWindow.enabled=whole.enabled=compare.enabled=p1.enabled=p2.enabled=p3.enabled=edit;
    intensity.enabled=warmth.enabled=schedule.enabled=edit;
    pickWindow.title=draft.window?T(@"✓ 指定窗口",@"✓ One window"):T(@"指定窗口",@"One window");
    whole.title=draft.window||gammaMode?T(@"整屏遮罩",@"Shade"):T(@"✓ 整屏遮罩",@"✓ Shade");
    curve.title=gammaMode?@"✓ Gamma":@"Gamma";
    curve.enabled=edit&&![self activeCount]&&!gammaIssue;
    schedule.hidden=day.hidden=night.hidden=dayTime.hidden=nightTime.hidden=timeHint.hidden=gammaMode;
    nightOpt.hidden=curveNote.hidden=!gammaMode;
    localProof.hidden=!gammaMode;
    localProof.enabled=edit&&gammaMode&&code==FLReady;
    nightOpt.enabled=gammaMode&&edit&&code==FLReady;
    nightOpt.state=gammaNight?NSControlStateValueOn:0;
    p3.title=gammaMode?T(@"夜读 70%",@"Night 70%"):T(@"夜间 65%",@"Night 65%");
    if(gammaMode){schedule.enabled=NO;p3.enabled=edit&&gammaNight;}
    schedule.state=draft.plan?NSControlStateValueOn:0;
    day.enabled=night.enabled=dayTime.enabled=nightTime.enabled=edit&&draft.plan;
    day.title=draft.plan&&!editingNight?T(@"✓ 编辑白天",@"✓ Edit day"):T(@"编辑白天",@"Edit day");
    night.title=draft.plan&&editingNight?T(@"✓ 编辑夜间",@"✓ Edit night"):T(@"编辑夜间",@"Edit night");
    [dayTime selectItemAtIndex:draft.slots.dayStart/30];
    [nightTime selectItemAtIndex:draft.slots.nightStart/30];
    timeHint.stringValue=T(@"开始时刻 · 本机",@"Starts · local");
    hint.stringValue=draft.window?T(@"在 Mac 上试用。面板将收起 3 秒，请切到目标窗口。仅在所选窗口位于前台时覆盖；全屏模式不兼容时请改用普通窗口。",@"Switch to the target within 3 seconds. Only the selected foreground window is shaded. Use windowed mode if full screen fails."):
        T(@"作用于所选屏幕。截图或共享画面可能包含柔光。不会改变显示器背光、系统色彩曲线或原始图片。",@"Shades one display. Screenshots and shared video may include the tint. Backlight and system color settings are untouched.");
    if(draft.plan&&!flScheduleOK(draft.slots))hint.stringValue=T(@"请为白天与夜间选不同的起始时间。",@"Choose different day and night start times.");
    test.title=busy&&live?T(@"保留",@"Keep"):draft.window?T(@"选窗口试用",@"Pick window"):T(@"试用 10 秒",@"Try for 10 s");
    FLTone t=draft.base;
    test.enabled=(busy&&live)||(edit&&canRecover&&canWatch&&
               (draft.plan?flScheduleOK(draft.slots):(flValid(t)&&(t.level!=100||t.kelvin!=6500))));
    all.enabled=busy||[self activeCount]>0;reset.enabled=busy||live;
    if(gammaMode){
        BOOL deep=t.level<FL_GAMMA_DEFAULT_MIN;
        int floor=[self gammaFloor];
        if(code!=FLReady){
            intensity.enabled=warmth.enabled=p1.enabled=p2.enabled=p3.enabled=NO;
            curveNote.stringValue=T(@"此屏无法试用 Gamma，请选整屏遮罩或指定窗口。",@"Gamma unavailable. Use Shade or Window instead.");
        }else if(!gammaNight){
            curveNote.stringValue=T(@"常规 80–100%  ·  约 5000–6500 K。远程单窗口请用遮罩。",@"80–100%  ·  approx. 5000–6500 K. Use a shade for remote windows.");
        }else if(nightReadFailed||floor>=FL_GAMMA_DEFAULT_MIN){
            curveNote.stringValue=T(@"无法确认低亮度范围，已限至 80%。更暗请用遮罩。",@"Night range unavailable. Use Shade for levels below 80%.");
            p3.enabled=NO;
        }else{
            curveNote.stringValue=[NSString stringWithFormat:nightChecked?
                T(@"本屏下限 %d%% · 低于 80%% 先试 95%%，再确认目标值。",@"Minimum %d%% · Below 80%% confirm 95%% first, then your setting."):
                T(@"预估下限 %d%% · 勾选实体屏确认后核对实际范围。",@"Estimate %d%% · Confirm this display to check its limits."),floor];
        }
        hint.stringValue=T(@"实验 · 仅限本机实体 SDR 屏，影响该屏所有窗口。请先关闭原彩、夜览和其他调色工具。核对灰阶后再保留。",@"Experimental · all windows on a physical SDR display. Turn off True Tone, Night Shift and other color tools. Check the gray scale before keeping.");
        test.title=guard.pid?(gammaKeep?T(@"已保留",@"Kept"):gammaMild?
            [NSString stringWithFormat:T(@"继续到 %d%%",@"Try %d%%"),t.level]:T(@"保留",@"Keep")):
            (deep?T(@"先试 95%",@"Test 95%"):T(@"试用 10 秒",@"Try 10 s"));
        test.enabled=guard.pid?(gammaReady&&!gammaKeep&&nowTime()>=gammaAct):
            (edit&&(!deep||nightChecked)&&t.level>=floor&&flToneOK(t,gammaNight)&&flMayTry(code,localProof.state==NSControlStateValueOn,[self activeCount],showingCheck));
        reset.enabled=guard.pid!=0;lang.enabled=!guard.pid;
        if(!guard.pid&&!flToneOK(t,gammaNight))[self message:T(@"当前为原色。请降低亮度或调暖色温，再试用。",@"Neutral setting. Dim the screen or choose a warmer tone to try it.")];
        if(gammaRefused)[self message:T(@"本屏曲线不适合当前档位，已取消试用。可改用遮罩。",@"Trial unavailable on this display or calibration. Try a shade.")];
        if(!guard.pid&&code!=FLReady)[self message:reason];
    }
    int count=[self activeCount];
    stateLabel.stringValue=[NSString stringWithFormat:T(@"%d 块屏幕启用中",@"%d active display(s)"),count];
    item.button.title=locked?@"☀︎ Ⅱ":count?@"☀︎ ●":@"☀︎";
    item.button.toolTip=panel.title;
    if(locked)[self message:T(@"绘图模式已开启。全部柔光和定时均已暂停。",@"Proofing mode is on. All shades and schedules are off.")];
    else if(!canRecover||!canWatch)[self message:T(@"恢复键被占用或看护不可用。仅开放面板预览，请检查快捷键后重新打开。",@"Shortcut conflict or monitor unavailable. Preview only. Check the shortcut and reopen.")];
    else if(!chosen)[self message:T(@"没有可用显示器，请刷新。",@"No display. Please rescan.")];
    if(gammaIssue)[self message:T(@"未确认曲线恢复，已停止写入。请在系统显示器设置核对颜色。",@"Ramp restoration unverified. Writes stopped. Check Displays in System Settings.")];
    __atomic_store_n(&guarded,count>0,__ATOMIC_RELAXED);
}
- (void)repaint {
    gammaRefused=NO;
    [self message:(gammaMode&&draft.base.level<FL_GAMMA_DEFAULT_MIN)?
        T(@"两段各 10 秒。任一段未确认，都将尝试恢复最初的屏幕颜色。",@"10 seconds per step. Either timeout requests the original display colors."):
        T(@"仅面板预览。试用后请在 10 秒内确认。",@"Preview only. Confirm within 10 seconds of starting the trial.")];
    [self update];
}
- (void)nightRange:(id)sender {
    if(!gammaMode||guard.pid||locked||[self busy]||[self inspectionCode]!=FLReady||showingCheck)return;
    gammaNight=nightOpt.state==NSControlStateValueOn;
    [self checkNightLimits];
    if(!gammaNight&&draft.base.level<FL_GAMMA_DEFAULT_MIN)draft.base.level=FL_GAMMA_DEFAULT_MIN;
    original=NO;[self repaint];
}
- (void)slide:(id)sender {
    (void)sender;if([self busy]||locked||guard.pid)return;
    [self setTone:(FLTone){(int)intensity.integerValue,((int)warmth.integerValue+25)/50*50}];[self repaint];
}
- (void)preset:(id)sender {
    if([self busy]||locked||guard.pid||(sender==p3&&gammaMode&&!gammaNight))return;
    FLTone tone=sender==p1?(FLTone){95,6500}:sender==p2?(FLTone){85,5100}:gammaMode?(FLTone){70,5200}:(FLTone){65,3800};
    [self setTone:tone];[self repaint];
}
- (void)mode:(id)sender {
    if([self busy]||locked||guard.pid||showingCheck)return;
    localProof.state=0;
    if(sender==curve&&([self activeCount]||gammaIssue||gammaMode))return;
    if(sender==curve)shadeDraft=draft;
    else if(gammaMode)draft=shadeDraft;
    gammaNight=original=nightChecked=nightReadFailed=NO;
    gammaMode=sender==curve;draft.window=sender==pickWindow;
    if(gammaMode){draft.plan=NO;draft.base=(FLTone){95,6500};}
    [self repaint];
}
- (void)period:(id)sender {if(![self busy]&&!locked){editingNight=sender==night;original=NO;[self repaint];}}
- (void)setTiming:(id)sender {
    if([self busy]||locked||gammaMode)return;
    draft.plan=schedule.state==NSControlStateValueOn;editingNight=!flDay(draft.slots,minuteNow());original=NO;
    [self repaint];
}
- (void)times:(id)sender {
    if([self busy]||locked)return;
    draft.slots.dayStart=(int)dayTime.indexOfSelectedItem*30;draft.slots.nightStart=(int)nightTime.indexOfSelectedItem*30;
    [self repaint];
}
- (void)compare:(id)sender {original=!original;[self preview];}
- (void)selectChannel:(FTChannel*)c {
    gammaMode=gammaNight=gammaRefused=nightChecked=nightReadFailed=NO;
    localProof.state=0;
    chosen=c;draft=loadProfile(c);editingNight=!flDay(draft.slots,minuteNow());original=NO;
    if(c&&c->session.phase==FLKept)[self message:T(@"此屏有已确认的柔光。修改设置需再次试用。",@"Active on this display. Preview to apply changes.")];
    else [self message:T(@"只改变上方示意图。点击试用才会调整画面。",@"Preview only. Your screen is unchanged until you start a trial.")];
    [self update];
}
- (void)screenChanged:(id)sender {
    if(![self busy])[self selectChannel:channel(outputs,screens.indexOfSelectedItem)];
}
- (void)show:(id)sender {
    if(chosen&&chosen->session.phase==FLPick)return;
    [NSApp activateIgnoringOtherApps:YES];[panel makeKeyAndOrderFront:nil];
}
- (void)hide:(id)sender {if(![self busy])[panel orderOut:nil];}
- (void)language:(id)sender {
    if([self busy])return;English=!English;
    [NSUserDefaults.standardUserDefaults setBool:English forKey:@"English"];
    [self setup];[self populate];[self repaint];
}
- (void)halt {
    localProof.state=0;
    nightChecked=nightReadFailed=NO;
    if(guard.pid){
        int result=flFinish(&guard);
        if(result==1)gammaIssue=YES;
        gammaRefused=result==2;
    }
    gammaMild=gammaReady=gammaKeep=NO;
    for(NSUInteger i=0;i<outputs.count;i++){FTChannel *c=[outputs objectAtIndex:i];[c stop];}
    [timer invalidate];timer=nil;last=0;
    __atomic_store_n(&guarded,0,__ATOMIC_RELAXED);
}
- (void)restoreAll:(id)sender {
    BOOL hiddenPick=chosen&&chosen->session.phase==FLPick;
    [self halt];[self message:T(@"全部柔光已撤下。",@"All shades removed.")];[self update];
    if(hiddenPick)[panel orderFrontRegardless];
}
- (void)emergencyReset{[self restoreAll:nil];}
- (void)reset:(id)sender{
    if(guard.pid){[self restoreAll:nil];return;}
    BOOL hiddenPick=chosen&&chosen->session.phase==FLPick;
    [chosen stop];[self message:T(@"已恢复本屏。",@"Restored this display.")];[self update];
    if(hiddenPick)[panel orderFrontRegardless];
}
- (void)toggleLock:(id)sender{
    locked=!locked;[NSUserDefaults.standardUserDefaults setBool:locked forKey:@"Proofing"];
    [self restoreAll:nil];
    if(!locked&&!gammaIssue)[self message:T(@"绘图模式已关闭。重新试用后才会调光。",@"Proofing off. Start a new trial when ready.")];
}
- (void)rescan:(id)sender{
    BOOL hiddenPick=chosen&&chosen->session.phase==FLPick;
    [self halt];chosen=nil;[outputs removeAllObjects];
    NSArray *a=NSScreen.screens;
    for(NSUInteger i=0;i<a.count;i++){
        NSScreen *s=[a objectAtIndex:i];
        unsigned display=screenID(s);if(!display||CGDisplayIsInMirrorSet(display))continue;
        FTChannel *c=[FTChannel new];c.screen=s;c.identity=keyFor(display);
        c->capable=flEligible(display);
        c->edr=s.maximumPotentialExtendedDynamicRangeColorComponentValue;
        for(NSUInteger j=0;j<outputs.count;j++){
            FTChannel *earlier=[outputs objectAtIndex:j];
            if(c.identity.length&&[c.identity isEqualToString:earlier.identity]){
                earlier->duplicate=YES;c->duplicate=YES;
            }
        }
        [outputs addObject:c];
    }
    for(NSUInteger j=0;j<outputs.count;j++){
        FTChannel *c=[outputs objectAtIndex:j];
        if(c->duplicate)c.identity=nil;
    }
    [self selectChannel:channel(outputs,0)];[self populate];
    if(hiddenPick)[panel orderFrontRegardless];
}
- (void)interruption:(NSNotification*)notice{[self restoreAll:nil];}
- (void)displayChange:(NSNotification*)notice{[self rescan:nil];}
- (void)refreshLayer:(FTChannel*)c at:(double)n {
    if(c->session.phase<FLTrial)return;
    unsigned display=screenID(c.screen);
    if(!display||display!=c->session.target.screen||CGDisplayIsInMirrorSet(display)||
       !CGDisplayIsOnline(display)||!CGDisplayIsActive(display)||CGDisplayIsAsleep(display)||
       (c.identity&&![c.identity isEqualToString:keyFor(display)])){
        [c stop];[self message:T(@"显示配置已变化，已停止调光。",@"Display changed. Dimming stopped.")];[self update];return;
    }
    if(c->session.phase==FLTrial && n>=c->session.end){
        [c stop];[self message:T(@"10 秒内未确认。已恢复本屏。",@"No confirmation. Original view restored.")];[self update];return;
    }
    FLBox area=box(c.screen.frame);
    FLTarget f={0,display,0};
    if(c->session.windowOnly){
        if(!c.owner||c.owner.terminated){
            [c stop];[self message:T(@"目标应用已关闭。",@"Target app closed.")];[self update];return;
        }
        NSRunningApplication *front=NSWorkspace.sharedWorkspace.frontmostApplication;
        if(front.processIdentifier==c->session.target.pid)f=visibleTarget(front,c.screen,&area);
    }
    if(c->session.phase==FLKept&&c->scheduled&&n>=c->stepAt){
        c->stepAt=n+1;c->applied=flNext(c->applied,flAt(c->activeSchedule,minuteNow()));
    }
    if(flCanShow(c->session,f,n,locked))[c cover:area];else [c.layer orderOut:nil];
}
- (void)pulse:(NSTimer*)source {
    __atomic_add_fetch(&tickCount,1,__ATOMIC_RELAXED);
    double n=nowTime();
    if(last>0&&(n-last>3.5||n<last)){[self restoreAll:nil];return;}
    last=n;
    if(guard.pid){
        char reply=0;
        int ready=flReady(guard.fd,0);
        if(n>=gammaEnd||ready<0||(ready==1&&recv(guard.fd,&reply,1,0)!=1)||
           !chosen||!flSame(screenID(chosen.screen),chosen.identity)||
           flInspection(1,chosen.identity.length>0,flEligible(screenID(chosen.screen)),
                        chosen.screen.maximumPotentialExtendedDynamicRangeColorComponentValue,
                        canRecover,canWatch,locked,gammaIssue)!=FLReady||!flSend(guard.fd,".",1)){
            [self restoreAll:nil];return;
        }
        if(reply=='P'||reply=='A'){
            gammaMild=reply=='P';gammaReady=YES;
            gammaAct=n+1.;gammaEnd=n+FL_GAMMA_TRIAL_SECONDS-.3;[self update];
        }
        if(reply=='K'&&!gammaKeep){gammaKeep=YES;gammaEnd=n+FL_GAMMA_MAX_SECONDS;[self update];}
        if(gammaKeep)[self message:T(@"Gamma 已保留（最多 8 小时）。恢复后可再次调整。",@"Gamma active for up to 8 hours. Restore to adjust again.")];
        else if(gammaReady){
            test.enabled=n>=gammaAct;
            int sec=(int)(gammaEnd-n+.999);
            if(gammaMild)[self message:[NSString stringWithFormat:T(@"1 / 2  ·  95%% 原色  ·  %d 秒。灰阶清晰再继续。",@"1 / 2  ·  95%% neutral  ·  %d s. Continue if readable."),sec]];
            else if(draft.base.level<FL_GAMMA_DEFAULT_MIN)[self message:[NSString stringWithFormat:T(@"2 / 2  ·  %d%%  ·  %d K  ·  %d 秒。看清灰阶再保留。",@"2 / 2  ·  %d%%  ·  %d K  ·  %d s. Keep if readable."),draft.base.level,draft.base.kelvin,sec]];
            else [self message:[NSString stringWithFormat:T(@"%d%%  ·  %d K  ·  %d 秒。看得清文字和灰阶再保留。",@"%d%%  ·  %d K  ·  %d s. Keep only if text and grays are clear."),draft.base.level,draft.base.kelvin,sec]];
        }
        return;
    }
    if(chosen&&chosen->session.phase==FLPick&&n>=chosen->session.end){
        NSRunningApplication *app=NSWorkspace.sharedWorkspace.frontmostApplication;
        FLBox area={0};FLTarget target=visibleTarget(app,chosen.screen,&area);
        if(flPick(&chosen->session,target,n)){
            chosen.owner=app;
            [chosen cover:area];
        }else{
            [chosen stop];[self message:T(@"没有匹配窗口。切到所选屏幕上的普通窗口后再试。",@"No window on this display. Try a normal window.")];
        }
        [panel orderFrontRegardless];[self update];
    }
    for(NSUInteger i=0;i<outputs.count;i++){FTChannel *c=[outputs objectAtIndex:i];[self refreshLayer:c at:n];}
    if(chosen&&chosen->session.phase==FLTrial){
        int seconds=(int)(chosen->session.end-n+.9999);
        [self message:[NSString stringWithFormat:T(@"还剩 %d 秒  ·  %d%%  /  %d K     核对作用范围后点「保留」。",@"%d s left  ·  %d%% / %d K     Keep only if the scope is correct."),seconds,chosen->applied.level,chosen->applied.kelvin]];
    }
    if(![self busy]&&![self activeCount]){[timer invalidate];timer=nil;last=0;return;}
    double wait=.65;
    for(NSUInteger i=0;i<outputs.count;i++){
        FTChannel *c=[outputs objectAtIndex:i];
        if(c->session.phase!=FLOff&&c->session.windowOnly){wait=.135;break;}
        if(c->session.phase==FLTrial)wait=.1;
    }
    if(wait<.2&&chosen&&chosen->session.phase==FLPick)wait=.1;
    if(!timer||timer.timeInterval!=wait){
        [timer invalidate];timer=[NSTimer timerWithTimeInterval:wait target:self selector:@selector(pulse:) userInfo:nil repeats:YES];
        [NSRunLoop.mainRunLoop addTimer:timer forMode:NSRunLoopCommonModes];
    }
}
- (void)trial:(id)sender {
    if(!chosen||locked||!canWatch||!canRecover||showingCheck)return;
    double n=nowTime();
    if(gammaMode){
        if(guard.pid){
            if(!gammaReady||gammaKeep||n<gammaAct)return;
            if(n>=gammaEnd||!flSend(guard.fd,gammaMild?"T":"K",1)){[self restoreAll:nil];return;}
            gammaReady=NO;gammaEnd=n+4.;test.enabled=NO;
            [self message:gammaMild?T(@"正过渡到夜间档，请核对显示效果。",@"Fading to the lower level. Check the display."):
                T(@"正在确认屏幕曲线…",@"Verifying display ramps…")];
            return;
        }
        if(!flMayTry([self inspectionCode],localProof.state==NSControlStateValueOn,[self activeCount],showingCheck))return;
        if((draft.base.level<FL_GAMMA_DEFAULT_MIN&&!nightChecked)||draft.base.level<[self gammaFloor])return;
        localProof.state=0;test.enabled=NO;
        unsigned s=screenID(chosen.screen);
        if([self activeCount]||gammaIssue||!flToneOK(draft.base,gammaNight)||!chosen.identity||!flSame(s,chosen.identity)||
           flInspection(1,chosen.identity.length>0,flEligible(s),
                        chosen.screen.maximumPotentialExtendedDynamicRangeColorComponentValue,
                        canRecover,canWatch,locked,gammaIssue)!=FLReady||
           !flStart(&guard,(FLJob){s,draft.base,getpid(),gammaNight,{0}},chosen.identity)){
            if(guard.pid){[self restoreAll:nil];return;}
            [self message:T(@"不支持该屏幕或无法启动看护。请使用窗口或整屏遮罩。",@"Unsupported display or guard unavailable. Use a window or display shade.")];return;
        }
        [self message:T(@"正在检查本屏曲线与看护…",@"Checking display ramps and guard…")];
        gammaEnd=n+4;gammaReady=gammaMild=gammaKeep=gammaRefused=NO;last=n;[self update];
        [timer invalidate];timer=[NSTimer timerWithTimeInterval:.25 target:self selector:@selector(pulse:) userInfo:nil repeats:YES];
        [NSRunLoop.mainRunLoop addTimer:timer forMode:NSRunLoopCommonModes];return;
    }
    if(chosen->session.phase==FLTrial){
        if(flKeep(&chosen->session,n)){
            saveProfile(chosen,draft);
            [self message:T(@"已保留。收至菜单栏继续使用。指定窗口回到前台时才显示。",@"Kept. Hide the panel and return to your window to see its shade.")];
        }else{[chosen stop];[self message:T(@"试用已结束。",@"Trial expired.")];}
        [self update];return;
    }
    if(chosen->session.phase==FLPick||!flScheduleOK(draft.slots)||!flValid(draft.base))return;
    [chosen stop];original=NO;chosen->scheduled=draft.plan;chosen->activeSchedule=draft.slots;
    chosen->applied=draft.plan?flAt(draft.slots,minuteNow()):draft.base;
    chosen->session=flBegin(draft.window,screenID(chosen.screen),n);
    if(draft.window)[panel orderOut:nil];
    [self update];[self pulse:nil];
}
- (void)quit:(id)sender{
    [self halt];[NSApp terminate:nil];
}
- (BOOL)windowShouldClose:(NSWindow*)sender{
    [self quit:nil];return NO;
}
- (BOOL)applicationShouldHandleReopen:(NSApplication*)sender hasVisibleWindows:(BOOL)flag{
    [self show:nil];return NO;
}
- (void)applicationDidFinishLaunching:(NSNotification*)a{
    English=[NSUserDefaults.standardUserDefaults boolForKey:@"English"];
    locked=[NSUserDefaults.standardUserDefaults boolForKey:@"Proofing"];
    outputs=[NSMutableArray new];
    panel=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,480,624) styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable backing:NSBackingStoreBuffered defer:NO];
    panel.delegate=self;panel.releasedWhenClosed=NO;panel.appearance=[NSAppearance appearanceNamed:NSAppearanceNameAqua];
    panel.level=NSFloatingWindowLevel+4;
    panel.collectionBehavior=NSWindowCollectionBehaviorCanJoinAllSpaces|NSWindowCollectionBehaviorFullScreenAuxiliary;
    [panel center];
    item=[NSStatusBar.systemStatusBar statusItemWithLength:NSVariableStatusItemLength];
    NSMenu *menu=[[NSMenu alloc]initWithTitle:@"Forestime Light Community"];
    openItem=[self menu:menu action:@selector(show:) code:@""];
    stopItem=[self menu:menu action:@selector(restoreAll:) code:@""];
    lockItem=[self menu:menu action:@selector(toggleLock:) code:@""];
    [menu addItem:NSMenuItem.separatorItem];
    quitItem=[self menu:menu action:@selector(quit:) code:@"q"];item.menu=menu;
    EventTypeSpec spec={kEventClassKeyboard,kEventHotKeyPressed};
    EventHotKeyID ident={0x464C4954,1};
    if(InstallEventHandler(GetApplicationEventTarget(),emergency,1,&spec,(__bridge void*)self,&handler)==noErr){
        canRecover=RegisterEventHotKey(kVK_ANSI_0,cmdKey|optionKey|shiftKey,ident,GetApplicationEventTarget(),0,&hot)==noErr;
    }
    pthread_t thread;
    if(pthread_create(&thread,NULL,watchdog,NULL)==0){canWatch=YES;pthread_detach(thread);}
    [self setup];[self rescan:nil];
    [NSNotificationCenter.defaultCenter addObserver:self selector:@selector(displayChange:) name:@"NSApplicationDidChangeScreenParametersNotification" object:nil];
    NSNotificationCenter *w=NSWorkspace.sharedWorkspace.notificationCenter;
    [w addObserver:self selector:@selector(interruption:) name:@"NSWorkspaceScreensDidSleepNotification" object:nil];
    [w addObserver:self selector:@selector(interruption:) name:@"NSWorkspaceWillSleepNotification" object:nil];
    [w addObserver:self selector:@selector(interruption:) name:@"NSWorkspaceSessionDidResignActiveNotification" object:nil];
    [w addObserver:self selector:@selector(interruption:) name:@"NSWorkspaceDidWakeNotification" object:nil];
    [self show:nil];
}
- (void)applicationWillTerminate:(NSNotification*)note{
    [self halt];
    [NSNotificationCenter.defaultCenter removeObserver:self];[NSWorkspace.sharedWorkspace.notificationCenter removeObserver:self];
    if(hot)UnregisterEventHotKey(hot);if(handler)RemoveEventHandler(handler);
    [NSStatusBar.systemStatusBar removeStatusItem:item];
}
@end
static OSStatus emergency(EventHandlerCallRef sender,EventRef ev,void *ctx){
    (void)sender;(void)ev;[(__bridge FTController*)ctx emergencyReset];return noErr;
}

int main(int argc,char **argv){
    @autoreleasepool{
        if(argc==2&&!strcmp(argv[1],FL_WORKER))return flWorker();
        NSApplication *application=[NSApplication sharedApplication];
        [application setActivationPolicy:NSApplicationActivationPolicyAccessory];
        NSArray *running=[NSRunningApplication runningApplicationsWithBundleIdentifier:@"app.forestime.community.light.mac"];
        for(NSUInteger i=0;i<running.count;i++){
            NSRunningApplication *other=[running objectAtIndex:i];
            if(other.processIdentifier!=getpid()&&!other.terminated){
                [other activateWithOptions:2];return 0;
            }
        }
        __attribute__((objc_precise_lifetime)) FTController *controller=[FTController new];
        application.delegate=controller;
        [application run];
    }
    return 0;
}
