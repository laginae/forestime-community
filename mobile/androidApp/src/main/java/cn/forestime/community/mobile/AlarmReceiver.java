package cn.forestime.community.mobile;
// SPDX-License-Identifier: MPL-2.0

import android.Manifest;
import android.app.*;
import android.content.*;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.media.AudioAttributes;
import android.net.Uri;
import java.util.List;
import org.json.*;

public final class AlarmReceiver extends BroadcastReceiver {
    static final String FIRE="cn.forestime.community.mobile.FIRE";
    private static final String PROGRESS="community-ongoing", RING="community-alert", QUIET="community-silent";
    private static final int ONGOING=111, SUMMARY=112, TEST=113;
    static AlarmPlan.Clock clock(Context c){
        int n=Settings.Global.getInt(c.getContentResolver(),Settings.Global.BOOT_COUNT,-1);
        return new AlarmPlan.Clock(n<0?"":String.valueOf(n),System.currentTimeMillis(),SystemClock.elapsedRealtime());
    }
    static void channels(Context c){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        if(nm.getNotificationChannel(RING)==null){
            NotificationChannel a=new NotificationChannel(RING,c.getString(R.string.ch_alarms),NotificationManager.IMPORTANCE_HIGH);
            a.setSound(Settings.System.DEFAULT_NOTIFICATION_URI,new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).build());
            a.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(a);
        }
        if(nm.getNotificationChannel(QUIET)==null){
            NotificationChannel s=new NotificationChannel(QUIET,c.getString(R.string.ch_silent),NotificationManager.IMPORTANCE_LOW);
            s.setSound(null,null);s.enableVibration(false);nm.createNotificationChannel(s);
        }
        if(nm.getNotificationChannel(PROGRESS)==null){
            NotificationChannel p=new NotificationChannel(PROGRESS,c.getString(R.string.ch_running),NotificationManager.IMPORTANCE_LOW);
            p.setSound(null,null);p.enableVibration(false);p.setShowBadge(false);nm.createNotificationChannel(p);
        }
    }
    static boolean notifyEnabled(Context c){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        return nm.areNotificationsEnabled()&&(Build.VERSION.SDK_INT<33||c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)==0);
    }
    static boolean channelEnabled(Context c,boolean sound){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel ch=nm.getNotificationChannel(sound?RING:QUIET);
        return notifyEnabled(c)&&ch!=null&&ch.getImportance()!=NotificationManager.IMPORTANCE_NONE;
    }
    static boolean soundAllowed(Context c){
        NotificationChannel ch=c.getSystemService(NotificationManager.class).getNotificationChannel(RING);
        return notifyEnabled(c)&&ch!=null&&ch.getImportance()>=NotificationManager.IMPORTANCE_DEFAULT&&ch.getSound()!=null;
    }
    static Intent channelSettings(Context c,boolean sound){
        return new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
            .putExtra(Settings.EXTRA_APP_PACKAGE,c.getPackageName())
            .putExtra(Settings.EXTRA_CHANNEL_ID,sound?RING:QUIET);
    }
    static boolean exact(Context c){
        return Build.VERSION.SDK_INT<31||c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("communityAlarms",Context.MODE_PRIVATE);}
    private static PendingIntent job(Context c,long token){
        Intent intent=new Intent(c,AlarmReceiver.class).setAction(FIRE).putExtra("generation",token);
        return PendingIntent.getBroadcast(c,21,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    private static PendingIntent launch(Context c,AlarmPlan.Entry e,int slot){
        Intent launch=new Intent(c,MainActivity.class).setAction("cn.forestime.community.mobile.SHOW")
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if(e!=null)launch.putExtra("id",e.id).putExtra("kind",e.kind).putExtra("at",e.at);
        return PendingIntent.getActivity(c,slot,launch,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    static String message(AlarmPlan.Entry e,boolean running){
        if(e.en){
            switch(e.kind){
                case "work":case "focus":return running?"Focusing":"Session complete";
                case "rest":return running?"On break":"Break over";
                case "delay":return running?"Break postponed":"Time to rest";
                case "diary":return "Three-line journal";
                default:return "Scheduled reminder";
            }
        }
        switch(e.kind){
            case "work":case "focus":return running?"专注中":"专注结束，休息一下";
            case "rest":return running?"休息中":"休息结束";
            case "delay":return running?"延后休息":"该休息啦";
            case "diary":return "记下今天的三行日志";
            default:return "有一条提醒到时了";
        }
    }
    private static Notification.Builder base(Context c,String channel,AlarmPlan.Entry e,int id){
        return new Notification.Builder(c,channel).setSmallIcon(R.drawable.ic_leaf)
             .setContentIntent(launch(c,e,id)).setColor(0xff39634f)
             .setVisibility(Notification.VISIBILITY_PUBLIC);
    }
    private static void show(Context c,AlarmPlan plan,AlarmPlan.Clock now,List<AlarmPlan.Entry> events){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        AlarmPlan.Entry active=plan.next(now,true);
        if(!notifyEnabled(c)){nm.cancel(ONGOING);return;}
        if(active==null)nm.cancel(ONGOING);
        else{
            Notification timer=base(c,PROGRESS,active,ONGOING)
                .setCategory(Notification.CATEGORY_STOPWATCH)
                .setContentTitle(message(active,true))
                .setContentText(active.en?"Tap to open Forestime Community":"轻触返回森时社区版")
                .setUsesChronometer(true).setChronometerCountDown(true)
                .setWhen(now.wall+active.left(now)).setShowWhen(true)
                .setOnlyAlertOnce(true).setOngoing(true)
                .setTimeoutAfter(Math.max(1000,active.left(now)+15000)).build();
            nm.notify(ONGOING,timer);
        }
        // 前台由到时卡、铃声或朗读负责，避免同一次到时重复响铃。
        if(events.isEmpty()||MainActivity.showing())return;
        boolean audible=false;for(AlarmPlan.Entry e:events)if(e.sound)audible=true;
        AlarmPlan.Entry top=events.get(0);
        String text=events.size()==1?message(top,false):(top.en?events.size()+" reminders due":events.size()+" 项提醒已到时");
        Notification notification=base(c,audible?RING:QUIET,top,SUMMARY).setCategory(Notification.CATEGORY_REMINDER)
           .setContentTitle(text).setContentText(top.en?"Open Forestime Community for details":"打开森时社区版查看和处理")
           .setAutoCancel(true).setNumber(events.size()).build();
        nm.notify(SUMMARY,notification);
    }
    static void test(Context c,boolean en,boolean sound){
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        nm.notify(TEST,base(c,sound?RING:QUIET,null,TEST)
            .setContentTitle(en?"Forestime Community notification test":"森时社区版 · 提醒测试")
            .setContentText(en?"Notifications are ready":"已收到测试提醒").setAutoCancel(true).setTimeoutAfter(30000).build());
    }
    // 所有入口均在同一主进程的主线程。先落盘，再替换唯一的系统唤醒。过期回调仅按当下状态核对。
    static void refresh(Context c,JSONArray requested,String action,long version)throws JSONException{
        AlarmPlan.Clock now=clock(c);
        SharedPreferences store=prefs(c);
        String prior=store.getString("queue","");
        AlarmPlan plan;
        try{ plan=AlarmPlan.load(prior,now); }
        catch(JSONException fail){if(requested==null)throw fail;plan=new AlarmPlan();}
        if(FIRE.equals(action)&&version!=plan.generation)return;
        if(Intent.ACTION_BOOT_COMPLETED.equals(action))plan.resetBoot(now);
        if(requested!=null)plan.replace(requested,now);
        List<AlarmPlan.Entry> due=plan.collect(now);
        if(requested!=null&&due.isEmpty()&&plan.encode().equals(prior)&&!store.getBoolean("retry",false))return;
        plan.generation++;
        if(!store.edit().putString("queue",plan.encode()).putBoolean("retry",true).commit())throw new JSONException("Save failed");
        AlarmManager manager=c.getSystemService(AlarmManager.class);
        PendingIntent pending=job(c,plan.generation);
        AlarmPlan.Entry next=plan.next(now,false);
        if(next==null){manager.cancel(pending);pending.cancel();}
        else{
            long when=now.elapsed+Math.max(10L,next.left(now));
            boolean armed=false;
            if(exact(c)){
                try{manager.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP,when,pending);armed=true;}
                catch(SecurityException revoked){/* 权限在检查后也可能被收回。 */}
            }
            if(!armed)manager.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP,when,pending);
        }
        store.edit().putBoolean("retry",false).apply();
        TimerWidget.refresh(c,plan);
        channels(c);
        try{show(c,plan,now,due);}catch(SecurityException revoked){/* 前台仍会核对。 */}
    }
    @Override public void onReceive(Context c,Intent intent){
        try{ refresh(c,null,intent.getAction(),intent.getLongExtra("generation",-1)); }
        catch(JSONException|RuntimeException failure){prefs(c).edit().putBoolean("retry",true).apply();}
        if(Intent.ACTION_TIME_CHANGED.equals(intent.getAction())||Intent.ACTION_TIMEZONE_CHANGED.equals(intent.getAction()))
            MainActivity.clockChanged();
    }
}
