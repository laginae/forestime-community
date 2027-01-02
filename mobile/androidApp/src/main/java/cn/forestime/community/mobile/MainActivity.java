package cn.forestime.community.mobile;
// SPDX-License-Identifier: MPL-2.0

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.speech.tts.UtteranceProgressListener;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import org.json.*;
import java.io.*;
import java.lang.ref.WeakReference;
import java.util.*;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** 单一离线页与 Android 系统交互。没有 addJavascriptInterface，也不申请录音、存储或联网权限。 */
public final class MainActivity extends Activity {
    private static final int NOTICES=10,IMPORT=11,EXPORT=12,MAX_FILE=16*1024*1024;
    private WebView page;
    private FrameLayout root;
    private WebMessagePort channel;
    private boolean foreground,loadingFiles,requestPending,english,broken;
    private String exportContent,exportName,latestSpeech;
    private final ExecutorService io=Executors.newSingleThreadExecutor();
    private final Handler ui=new Handler(Looper.getMainLooper());
    private long screenTicket;
    private final Runnable screenExpiry=()->{
        long ticket=screenTicket;
        clearPracticeScreen();
        post(data("activityScreen","id",ticket,"active",false));
    };
    private void clearPracticeScreen(){
        ui.removeCallbacks(screenExpiry);
        if(screenTicket>0)getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        screenTicket=0;
    }
    // 只有正在播放的前台页面能续期。页面卡住或被系统回收也能恢复休眠。
    private void practiceScreen(JSONObject command){
        long ticket=command.optLong("id",0);
        if(ticket<=0)return;
        if(!command.optBoolean("active",false)){
            if(screenTicket==ticket)clearPracticeScreen();
            return;
        }
        if(foreground&&hasWindowFocus()&&!broken&&!isFinishing()&&!isDestroyed()){
            if(screenTicket==0)getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            screenTicket=ticket;
            ui.removeCallbacks(screenExpiry);ui.postDelayed(screenExpiry,15000);
        }else clearPracticeScreen();
        post(data("activityScreen","id",ticket,"active",screenTicket==ticket));
    }
    private TextToSpeech speech;
    private boolean ttsReady;
    private long cueUntil, cueGeneration;
    private AudioFocusRequest speechFocus;
    private String activeCue;
    // Compare the available outputs; Android also reports existing devices at registration.
    private Set<Integer> outputIDs;
    private final AudioDeviceCallback audioOutput=new AudioDeviceCallback(){
        @Override public void onAudioDevicesAdded(AudioDeviceInfo[] added){syncOutputs();}
        @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] removed){syncOutputs();}
    };
    private void syncOutputs(){
        if(!foreground||isDestroyed())return;
        try{
            Set<Integer> next=new HashSet<>();
            for(AudioDeviceInfo audio:getSystemService(AudioManager.class).getDevices(AudioManager.GET_DEVICES_OUTPUTS))next.add(audio.getId());
            if(outputIDs!=null&&!outputIDs.equals(next))interrupted();
            outputIDs=next;
        }catch(RuntimeException ignored){outputIDs=null;}
    }
    private JSONObject openRequest;
    private long channelSequence;
    private JSONObject deferredResult;
    private static WeakReference<MainActivity> active=new WeakReference<>(null);
    static boolean showing(){
        MainActivity a=active.get();
        return a!=null&&a.foreground&&a.channel!=null&&!a.broken;
    }
    static void clockChanged(){MainActivity a=active.get();if(a!=null&&showing())a.status("resume");}

    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        english=!Locale.getDefault().getLanguage().equals("zh");
        root=new FrameLayout(this);root.setBackgroundColor(Color.rgb(246,247,240));
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,i)->{
                android.graphics.Insets bars=i.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        AlarmReceiver.channels(this);
        if(state==null)checkIntent(getIntent());
        startPage();
    }
    @SuppressLint("SetJavaScriptEnabled")
    private void startPage(){
        broken=false;
        if(page!=null)removePage();
        root.removeAllViews();
        try{
            WebView.setWebContentsDebuggingEnabled(false);
            page=new WebView(this);page.setBackgroundColor(Color.rgb(246,247,240));
            WebSettings s=page.getSettings();
            s.setAllowFileAccess(false);s.setAllowContentAccess(false);
            s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);
            s.setGeolocationEnabled(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            s.setSaveFormData(false);s.setMediaPlaybackRequiresUserGesture(false);
            s.setDomStorageEnabled(true);s.setJavaScriptEnabled(true);
            CookieManager.getInstance().setAcceptThirdPartyCookies(page,false);
            page.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
            page.setWebViewClient(new LocalPage(this));page.setWebChromeClient(new WebChromeClient(){
                @Override public void onPermissionRequest(PermissionRequest r){r.deny();}
                @Override public boolean onCreateWindow(WebView view,boolean dialog,boolean guest,Message msg){return false;}
            });
            root.addView(page,new FrameLayout.LayoutParams(-1,-1));
            page.loadUrl(LocalPage.START);
        }catch(RuntimeException unavailable){errorPage();}
    }
    void errorPage(){
        if(broken||isFinishing()||isDestroyed())return;
        broken=true;closeBridge();root.removeAllViews();
        LinearLayout column=new LinearLayout(this);column.setOrientation(LinearLayout.VERTICAL);column.setGravity(Gravity.CENTER);
        int dp=Math.round(24*getResources().getDisplayMetrics().density);
        column.setPadding(dp,dp,dp,dp);
        TextView info=new TextView(this);info.setText(R.string.web_failed);info.setTextSize(17);column.addView(info);
        Button retry=new Button(this);retry.setText(R.string.try_again);retry.setOnClickListener(v->startPage());column.addView(retry);
        root.addView(column,new FrameLayout.LayoutParams(-1,-1));
    }
    void rendererGone(WebView view){
        if(view!=page)return;removePage();errorPage();
    }
    void closeBridge(){
        clearPracticeScreen();
        channelSequence++;
        if(channel!=null)try{channel.close();}catch(RuntimeException ignored){}
        channel=null;
    }
    void connect(WebView view,String nonce){
        if(broken||view!=page||channel!=null||isDestroyed())return;
        WebMessagePort[] ends=page.createWebMessageChannel();channel=ends[0];
        final long epoch=channelSequence;
        channel.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
            @Override public void onMessage(WebMessagePort port,WebMessage message){
                if(epoch!=channelSequence||channel!=port||page==null||!LocalPage.START.equals(page.getUrl()))return;
                process(message.getData());
            }
        });
        page.postWebMessage(new WebMessage(nonce,new WebMessagePort[]{ends[1]}),Uri.parse(LocalPage.ORIGIN));
        status("status");deliverOpen();
        if(deferredResult!=null){post(deferredResult);deferredResult=null;}
    }
    private void post(JSONObject result){
        if(channel==null||page==null||isDestroyed()||!LocalPage.START.equals(page.getUrl()))return;
        try{channel.postMessage(new WebMessage(result.toString()));}catch(RuntimeException closed){closeBridge();}
    }
    private static JSONObject data(String type,Object... fields){
        JSONObject out=new JSONObject();
        try{
            out.put("type",type);
            for(int i=0;i+1<fields.length;i+=2)out.put((String)fields[i],fields[i+1]);
        }catch(JSONException impossible){throw new IllegalStateException(impossible);}
        return out;
    }
    private void status(String type){
        AlarmPlan.Clock now=AlarmReceiver.clock(this);
        post(data(type,"platform","android","notifications",AlarmReceiver.channelEnabled(this,true),
            "activityVoice",true,"activityScreen",true,"appAllowed",AlarmReceiver.notifyEnabled(this),
            "soundAllowed",AlarmReceiver.soundAllowed(this),"exactControl",Build.VERSION.SDK_INT>=31,
            "quiet",AlarmReceiver.channelEnabled(this,false),"exact",AlarmReceiver.exact(this),
            "now",now.wall,"elapsed",now.elapsed,"boot",now.boot));
    }
    private String language(String zh,String en){return english?en:zh;}
    private void error(String zh,String en){post(data("error","message",language(zh,en)));}
    private void process(String raw){
        if(raw==null||raw.length()>MAX_FILE*4/3+2048){error("文件太大。","File too large.");return;}
        try{
            JSONObject message=new JSONObject(raw);
            if(message.has("en"))english=message.optBoolean("en",english);
            switch(message.getString("type")){
                case "status":status("status");break;
                case "schedule":
                    AlarmReceiver.refresh(this,message.getJSONArray("alarms"),null,0);break;
                case "permission":if(foreground)permission();break;
                case "channel":
                    if(foreground&&AlarmReceiver.notifyEnabled(this))
                        startActivity(AlarmReceiver.channelSettings(this,message.optBoolean("sound",true)));
                    break;
                case "activityScreen":practiceScreen(message);break;
                case "exact":if(foreground)exactSettings();break;
                case "test":
                    if(!foreground)break;
                    if(AlarmReceiver.channelEnabled(this,message.optBoolean("sound",true)))
                        AlarmReceiver.test(this,english,message.optBoolean("sound",true));
                    else error("请先允许系统通知。","Allow system notifications first.");
                    break;
                case "speak":if(foreground)say(message.getString("text"),false);break;
                case "activityCue":
                    String cue=message.optString("text","");
                    if(foreground&&hasWindowFocus()&&TrainingCues.allowed(cue))say(cue,true);
                    break;
                case "stopSpeak":stopVoice();break;
                case "import":case "export":if(foreground)document(message);break;
                default:break;
            }
        }catch(JSONException|RuntimeException bad){
            error("无法完成这项系统操作，请检查通知权限或文件。","Could not complete this action. Check the file or notification settings.");
        }
    }
    private void permission(){
        if(requestPending)return;
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED&&
           (!getSharedPreferences("communityPrompts",MODE_PRIVATE).getBoolean("asked",false)||
                shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))){
            requestPending=true;
            getSharedPreferences("communityPrompts",MODE_PRIVATE).edit().putBoolean("asked",true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},NOTICES);
        }else{
            startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));
        }
    }
    private void exactSettings(){
        if(Build.VERSION.SDK_INT>=31)
            startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));
        else status("status");
    }
    @Override public void onRequestPermissionsResult(int code,String[] perms,int[] grants){
        super.onRequestPermissionsResult(code,perms,grants);
        if(code==NOTICES){requestPending=false;refresh();status("status");}
    }
    private void refresh(){
        try{AlarmReceiver.refresh(this,null,null,0);}
        catch(RuntimeException|JSONException failed){error("系统提醒需要重新安排。","System reminders need rescheduling.");}
    }
    private void document(JSONObject message)throws JSONException{
        if(loadingFiles||requestPending){error("请先完成当前系统操作。","Finish the current system action first.");return;}
        boolean write=message.getString("type").equals("export");
        Intent intent=new Intent(write?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
        if(write){
            String name=message.getString("name"),base64=message.getString("base64");
            if(!name.matches("[^\\\\/:*?\"<>|\\p{Cntrl}]{1,100}\\.(?:zip|json|png)")||name.startsWith(".")||
                    base64.length()==0||base64.length()>MAX_FILE*4/3+4){
                error("文件名无效或超过 16 MiB。","Check the filename and 16 MiB limit.");return;
            }
            intent.setType(name.endsWith(".png")?"image/png":name.endsWith(".zip")?"application/zip":"application/json").putExtra(Intent.EXTRA_TITLE,name);
            exportContent=base64;exportName=name;
        }else{
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/zip","application/json","application/x-zip-compressed","application/octet-stream","text/plain"});
        }
        try{loadingFiles=true;startActivityForResult(intent,write?EXPORT:IMPORT);}
        catch(RuntimeException noPicker){
            loadingFiles=false;exportContent=exportName=null;
            error("此设备没有可用的系统文件选择器。","No system file picker is available.");
        }
    }
    private String displayName(Uri uri){
        try(Cursor c=getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
            if(c!=null&&c.moveToFirst()&&!c.isNull(0)){
                String s=c.getString(0);if(s.length()<=160)return s;
            }
        }catch(RuntimeException unavailable){}
        return "";
    }
    @Override protected void onActivityResult(int code,int result,Intent intent){
        super.onActivityResult(code,result,intent);
        if(code!=EXPORT&&code!=IMPORT)return;
        final boolean write=code==EXPORT;
        final String base64=exportContent,name=exportName;exportContent=exportName=null;
        if(result!=RESULT_OK||intent==null||intent.getData()==null){
            loadingFiles=false;post(data(write?"export":"import","cancelled",true,"ok",false));return;
        }
        final Uri uri=intent.getData();
        if(!"content".equals(uri.getScheme())||(write&&base64==null)){
            loadingFiles=false;error("文件选择已失效，请重试。","Select the file again.");return;
        }
        io.execute(()->{
            try{
                if(write){
                    byte[] bytes=Base64.decode(base64,Base64.DEFAULT);
                    if(bytes.length>MAX_FILE||bytes.length==0)throw new IOException();
                    if(name.endsWith(".png")&&(bytes.length<8||(bytes[0]&255)!=137||bytes[1]!=80||bytes[2]!=78||bytes[3]!=71||
                         bytes[4]!=13||bytes[5]!=10||bytes[6]!=26||bytes[7]!=10))throw new IOException();
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                        if(out==null)throw new IOException();
                        out.write(bytes);out.flush();
                    }
                    String check;
                    try(InputStream in=getContentResolver().openInputStream(uri)){
                        check=ExportCheck.matches(in,bytes)?"verified":"mismatch";
                    }catch(IOException|RuntimeException cannotRead){check="unavailable";}
                    documentResult(data("export","ok",!"mismatch".equals(check),"check",check));
                }else{
                    byte[] bytes;
                    try(InputStream in=getContentResolver().openInputStream(uri)){bytes=LocalPage.read(in,MAX_FILE);}
                    if(bytes.length==0)throw new IOException();
                    String actual=displayName(uri);
                    if(actual.isEmpty())actual=(bytes.length>2&&bytes[0]==80&&bytes[1]==75)?"backup.zip":"backup.json";
                    documentResult(data("import","name",actual,"base64",Base64.encodeToString(bytes,Base64.NO_WRAP)));
                }
            }catch(IOException|RuntimeException bad){
                documentResult(data("error","message",language("读写失败，请检查文件和可用空间。单个文件上限 16 MiB。","File operation failed. Check free space and the 16 MiB file limit.")));
            }
        });
    }
    private void documentResult(JSONObject result){
        ui.post(()->{
            loadingFiles=false;
            if(isDestroyed())return;
            if(channel!=null)post(result);else deferredResult=result;
        });
    }
    private void releaseFocus(){
        activeCue=null;
        AudioFocusRequest request=speechFocus;speechFocus=null;
        if(request!=null)try{getSystemService(AudioManager.class).abandonAudioFocusRequest(request);}catch(RuntimeException ignored){}
    }
    private void interrupted(){
        clearPracticeScreen();
        stopVoice();post(data("interrupt"));
    }
    private boolean getFocus(){
        releaseFocus();
        final long marker=++cueGeneration;
        AudioFocusRequest request=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(new AudioAttributes.Builder().setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
              .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).build())
            .setOnAudioFocusChangeListener(change->{if(change<0&&marker==cueGeneration&&speechFocus!=null)interrupted();},ui)
            .setWillPauseWhenDucked(true).build();
        if(getSystemService(AudioManager.class).requestAudioFocus(request)!=AudioManager.AUDIOFOCUS_REQUEST_GRANTED)return false;
        speechFocus=request;activeCue="movement-"+marker;
        ui.postDelayed(()->{if(marker==cueGeneration)releaseFocus();},8000);
        return true;
    }
    private void say(String text,boolean motion){
        if(text.trim().isEmpty()||text.length()>300)return;
        stopVoice();cueUntil=motion?SystemClock.elapsedRealtime()+850:0;
        latestSpeech=text;
        if(speech==null){
            speech=new TextToSpeech(this,status->ui.post(()->{
                if(speech==null||isDestroyed())return;
                if(status!=TextToSpeech.SUCCESS){unavailable();return;}
                speech.setOnUtteranceProgressListener(new UtteranceProgressListener(){
                    @Override public void onStart(String id){}
                    @Override public void onDone(String id){ui.post(()->{if(id!=null&&id.equals(activeCue))releaseFocus();});}
                    @Override public void onError(String id){onDone(id);}
                    @Override public void onStop(String id,boolean interrupted){onDone(id);}
                });
                ttsReady=true;playSpeech();
            }));
        }else if(ttsReady)playSpeech();
    }
    private void playSpeech(){
        if(!foreground||latestSpeech==null||speech==null)return;
        String phrase=latestSpeech;latestSpeech=null;
        boolean motion=cueUntil>0;
        if(motion&&(SystemClock.elapsedRealtime()>cueUntil||!hasWindowFocus()))return;
        try{
            String tag=phrase.matches("(?s).*[\\u3400-\\u9fff].*")?"zh":"en";
            Voice choice=null;
            Set<Voice> voices=speech.getVoices();
            if(voices!=null)for(Voice v:voices){
                if(v.isNetworkConnectionRequired()||!v.getLocale().getLanguage().equals(tag))continue;
                Set<String> features=v.getFeatures();
                if(features!=null&&features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))continue;
                if(choice==null||v.getQuality()>choice.getQuality())choice=v;
            }
            if(choice!=null&&speech.setVoice(choice)==TextToSpeech.SUCCESS){
               if(motion&&!getFocus()){interrupted();return;}
               if(speech.speak(phrase,TextToSpeech.QUEUE_FLUSH,null,motion?activeCue:"forest-cue")==TextToSpeech.SUCCESS)return;
            }
        }catch(RuntimeException engineUnavailable){}
        unavailable();
    }
    private void unavailable(){
        releaseFocus();
        if(cueUntil>0)post(data("activityVoice","available",false));
        if(speech!=null){speech.shutdown();speech=null;}
        ttsReady=false;latestSpeech=null;
        error("请先安装对应语言的离线系统语音。","Install an offline voice for this language first.");
    }
    private void stopVoice(){latestSpeech=null;cueUntil=0;releaseFocus();if(speech!=null)speech.stop();}
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        if(!focused&&foreground)interrupted();
    }
    private void checkIntent(Intent intent){
        if(intent==null||!"cn.forestime.community.mobile.SHOW".equals(intent.getAction()))return;
        String id=intent.getStringExtra("id"),kind=intent.getStringExtra("kind");
        if(id!=null&&id.length()<=320&&kind!=null&&kind.matches("focus|work|rest|delay|diary|reminder|idea"))
            openRequest=data("open","id",id,"kind",kind,"at",intent.getLongExtra("at",0));
    }
    private void deliverOpen(){
        if(openRequest!=null&&channel!=null&&foreground){post(openRequest);openRequest=null;}
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);checkIntent(intent);deliverOpen();}
    @Override protected void onResume(){
        super.onResume();foreground=true;active=new WeakReference<>(this);
        syncOutputs();
        try{getSystemService(AudioManager.class).registerAudioDeviceCallback(audioOutput,ui);}catch(RuntimeException ignored){}
        if(page!=null){page.resumeTimers();page.onResume();}
        refresh();status("resume");status("status");deliverOpen();
    }
    @Override protected void onPause(){
        clearPracticeScreen();
        post(data("interrupt"));
        try{getSystemService(AudioManager.class).unregisterAudioDeviceCallback(audioOutput);}catch(RuntimeException ignored){}
        outputIDs=null;
        foreground=false;if(active.get()==this)active.clear();
        stopVoice();if(page!=null)page.onPause();super.onPause();
    }
    @Override protected void onStop(){
        if(page!=null)page.pauseTimers();
        super.onStop();
    }
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed(){
        if(page==null||channel==null||broken){moveTaskToBack(true);return;}
        page.evaluateJavascript("Boolean(typeof window.forestCommunityBack==='function'&&window.forestCommunityBack())",value->{
            if(!"true".equals(value)&&!isDestroyed())moveTaskToBack(true);
        });
    }
    private void removePage(){
        closeBridge();
        if(page!=null){root.removeView(page);page.destroy();page=null;}
    }
    @Override protected void onDestroy(){
        foreground=false;stopVoice();
        if(speech!=null){speech.shutdown();speech=null;}
        exportContent=exportName=null;deferredResult=null;
        io.shutdownNow();ui.removeCallbacksAndMessages(null);
        removePage();super.onDestroy();
    }
}
