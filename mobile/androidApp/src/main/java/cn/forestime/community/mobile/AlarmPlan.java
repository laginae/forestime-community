package cn.forestime.community.mobile;
// SPDX-License-Identifier: MPL-2.0

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.*;
import java.time.*;

/** 单一系统唤醒对应一组到期事项。仅保存通知所需字段，不复制标题、日志和任务正文。 */
final class AlarmPlan {
    static final int MAX=120;
    static final class Clock {
        final String boot;
        final long wall,elapsed;
        Clock(String boot,long wall,long elapsed) {this.boot=boot;this.wall=wall;this.elapsed=elapsed;}
    }
    static final class Entry {
        final String id,kind,boot;
        final long at,target;
        final boolean en,sound;
        final String repeat,ruleId;
        final int mask,minute;
        final long rev;
        Entry(JSONObject data,Clock now,Entry before,boolean stored) throws JSONException {
            id=data.getString("id");kind=data.getString("kind");at=data.getLong("at");
            if(id.isEmpty()||id.length()>320||at<1||at>253402300799999L||
                    !(kind.equals("work")||kind.equals("focus")||kind.equals("rest")||kind.equals("delay")||kind.equals("diary")||kind.equals("reminder")))
                throw new JSONException("Invalid alarm");
            en=data.optBoolean("en",false);sound=data.optBoolean("sound",true);
            String mode=data.optString("repeat","once");
            repeat=kind.equals("reminder")&&(mode.equals("daily")||mode.equals("weekdays")||mode.equals("weekly"))?mode:"once";
            ruleId=data.optString("ruleId","");rev=data.optLong("rev",0);
            minute=data.optInt("minute",-1);
            int bits=0;
            JSONArray days=data.optJSONArray("days");
            if(days!=null)for(int i=0;i<days.length()&&i<7;i++){
                int day=days.getInt(i);if(day>=0&&day<7)bits|=1<<day;
            }
            mask=bits;
            if(!repeat.equals("once")&&(ruleId.isEmpty()||ruleId.length()>256||minute<0||minute>=1440||
               rev<0||repeat.equals("weekly")&&mask==0))throw new JSONException("Invalid recurrence");
            if(stored){
                boot=data.optString("boot","");target=data.optLong("target",0);
            }else if(before!=null && before.at==at && before.kind.equals(kind) && before.boot.equals(now.boot)){
                boot=before.boot;target=before.target;
            }else{
                boot=now.boot;target=Math.max(1L,now.elapsed+(at-now.wall));
            }
        }
        boolean timer(){return kind.equals("work")||kind.equals("focus")||kind.equals("rest")||kind.equals("delay");}
        long left(Clock now){
            boolean sameBoot=!now.boot.isEmpty()&&now.boot.equals(boot);
            return !kind.equals("reminder")&&sameBoot&&target>0 ? target-now.elapsed : at-now.wall;
        }
        boolean same(Entry other){
            return other!=null&&id.equals(other.id)&&at==other.at&&kind.equals(other.kind);
        }
        JSONObject json() throws JSONException{
            JSONArray days=new JSONArray();
            for(int i=0;i<7;i++)if((mask&(1<<i))!=0)days.put(i);
            return new JSONObject().put("id",id).put("kind",kind).put("at",at).put("en",en).put("sound",sound)
                .put("repeat",repeat).put("days",days).put("ruleId",ruleId).put("rev",rev).put("minute",minute)
                .put("boot",boot).put("target",target);
        }
        Entry following(Clock now)throws JSONException{
            if(repeat.equals("once"))return null;
            ZoneId zone=ZoneId.systemDefault();
            LocalDate day=Instant.ofEpochMilli(now.wall).atZone(zone).toLocalDate();
            LocalTime time=LocalTime.of(minute/60,minute%60);
            for(int i=0;i<=7;i++){
                LocalDate d=day.plusDays(i);
                int weekday=d.getDayOfWeek().getValue()%7;
                if(repeat.equals("weekdays")&&(weekday<1||weekday>5))continue;
                if(repeat.equals("weekly")&&(mask&(1<<weekday))==0)continue;
                long next=d.atTime(time).atZone(zone).toInstant().toEpochMilli();
                if(next>now.wall&&next<=253402300799999L)
                    return new Entry(json().put("id",ruleId+"_"+rev+"_"+next).put("at",next),now,null,false);
            }
            return null;
        }
    }
    final LinkedHashMap<String,Entry> active=new LinkedHashMap<>();
    final List<Entry> delivered=new ArrayList<>();
    long generation;
    AlarmPlan(){}
    static AlarmPlan load(String encoded,Clock now)throws JSONException{
        AlarmPlan plan=new AlarmPlan();
        if(encoded==null||encoded.isEmpty())return plan;
        JSONObject state=new JSONObject(encoded);
        plan.generation=state.optLong("generation",0);
        JSONArray queue=state.getJSONArray("active"),seen=state.getJSONArray("delivered");
        if(queue.length()>MAX||seen.length()>MAX*2)throw new JSONException("Too many entries");
        for(int i=0;i<queue.length();i++){
            Entry e=new Entry(queue.getJSONObject(i),now,null,true);
            plan.active.put(e.id,e);
        }
        for(int i=0;i<seen.length();i++)plan.delivered.add(new Entry(seen.getJSONObject(i),now,null,true));
        return plan;
    }
    String encode()throws JSONException{
        JSONArray queue=new JSONArray(),seen=new JSONArray();
        for(Entry entry:active.values())queue.put(entry.json());
        for(Entry entry:delivered)seen.put(entry.json());
        return new JSONObject().put("generation",generation).put("active",queue).put("delivered",seen).toString();
    }
    private boolean seen(Entry entry){
        for(Entry old:delivered)if(old.same(entry))return true;
        return false;
    }
    void replace(JSONArray list,Clock now)throws JSONException{
        if(list.length()>MAX)throw new JSONException("Too many alarms");
        LinkedHashMap<String,Entry> next=new LinkedHashMap<>();
        for(int i=0;i<list.length();i++){
            JSONObject item=list.getJSONObject(i);
            Entry e=new Entry(item,now,active.get(item.getString("id")),false);
            if(seen(e)){
                e=e.following(now);
                if(e==null||seen(e))continue;
            }
            if(next.put(e.id,e)!=null)throw new JSONException("Duplicate id");
        }
        active.clear();active.putAll(next);
    }
    List<Entry> collect(Clock now)throws JSONException{
        ArrayList<Entry> due=new ArrayList<>();
        Iterator<Entry> it=active.values().iterator();
        while(it.hasNext()){
            Entry e=it.next();
            if(e.left(now)>0)continue;
            due.add(e);delivered.add(e);it.remove();
        }
        while(delivered.size()>MAX*2)delivered.remove(0);
        for(Entry e:due){
            Entry next=e.following(now);
            if(next!=null&&!seen(next))active.putIfAbsent(next.id,next);
        }
        due.sort((a,b)->a.timer()==b.timer()?Long.compare(a.at,b.at):a.timer()?-1:1);
        return due;
    }
    Entry next(Clock now,boolean timerOnly){
        Entry result=null;
        for(Entry e:active.values())
            if((!timerOnly||e.timer())&&(result==null||e.left(now)<result.left(now)))result=e;
        return result;
    }
    void resetBoot(Clock now)throws JSONException{
        JSONArray list=new JSONArray();
        for(Entry entry:active.values())list.put(entry.json());
        active.clear();replace(list,now);
    }
}
