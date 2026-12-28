package cn.forestime.community.mobile;
// SPDX-License-Identifier: MPL-2.0

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONException;

/** The launcher runs the countdown, without any background JS or periodic phone wakeups. */
public final class TimerWidget extends AppWidgetProvider {
    static void refresh(Context c,AlarmPlan plan){
        try{
            AppWidgetManager wm=AppWidgetManager.getInstance(c);
            ComponentName widget=new ComponentName(c,TimerWidget.class);
            int[] ids=wm.getAppWidgetIds(widget);
            if(ids.length!=0)render(c,plan,wm,ids);
        }catch(RuntimeException unavailable){/* Some devices do not offer a widget launcher. */}
    }
    @Override public void onUpdate(Context c,AppWidgetManager wm,int[] ids){
        String state=c.getSharedPreferences("communityAlarms",Context.MODE_PRIVATE).getString("queue","");
        try{render(c,AlarmPlan.load(state,AlarmReceiver.clock(c)),wm,ids);}
        catch(JSONException corrupt){render(c,new AlarmPlan(),wm,ids);}
    }
    private static void render(Context c,AlarmPlan plan,AppWidgetManager wm,int[] ids){
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.timer_widget);
        int flags=PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT;
        Intent open=new Intent(c,MainActivity.class).setAction(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Intent idea=new Intent(c,MainActivity.class).setAction("cn.forestime.community.mobile.SHOW")
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("id","widget").putExtra("kind","idea");
        v.setOnClickPendingIntent(R.id.open_timer,PendingIntent.getActivity(c,213,open,flags));
        v.setOnClickPendingIntent(R.id.new_idea,PendingIntent.getActivity(c,214,idea,flags));
        AlarmPlan.Clock now=AlarmReceiver.clock(c);
        AlarmPlan.Entry active=plan.next(now,true);
        if(active!=null&&active.left(now)>0){
            v.setViewVisibility(R.id.remaining,View.VISIBLE);
            v.setTextViewText(R.id.timer_title,AlarmReceiver.message(active,true));
            v.setTextViewText(R.id.new_idea,active.en?"Quick note":"随手记");
            v.setChronometerCountDown(R.id.remaining,true);
            v.setChronometer(R.id.remaining,now.elapsed+active.left(now),null,true);
        }else{
            v.setChronometer(R.id.remaining,0,null,false);
            v.setViewVisibility(R.id.remaining,View.GONE);
            v.setTextViewText(R.id.timer_title,c.getString(R.string.open_timer));
            v.setTextViewText(R.id.new_idea,c.getString(R.string.quick_note));
        }
        wm.updateAppWidget(ids,v);
    }
}
