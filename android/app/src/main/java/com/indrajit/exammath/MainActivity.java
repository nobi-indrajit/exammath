package com.indrajit.exammath;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.charset.CharacterCodingException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import android.webkit.WebChromeClient;
import android.webkit.ConsoleMessage;
import org.json.JSONObject;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Map;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://"+HOST+"/app/index.html";
    private static final Map<String,String> ASSETS=new java.util.HashMap<>();
    static {
        ASSETS.put("/app/index.html","text/html"); ASSETS.put("/app/main.js","text/javascript");
        ASSETS.put("/app/main.css","text/css"); ASSETS.put("/app/mobile.css","text/css");
        ASSETS.put("/app/fonts/NotoSansBengali-Regular.ttf","font/ttf"); ASSETS.put("/app/fonts/NotoSansBengali-Bold.ttf","font/ttf"); ASSETS.put("/app/fonts/NotoSerifBengali-Bold.ttf","font/ttf");
        ASSETS.put("/app/fonts/NotoSansBengali-Regular.woff2","font/woff2"); ASSETS.put("/app/fonts/NotoSansBengali-Bold.woff2","font/woff2"); ASSETS.put("/app/fonts/NotoSerifBengali-Bold.woff2","font/woff2");
    }
    private WebView browser;
    private String dailyQuestion;
    private boolean pageReady;
    private boolean backPending;
    private Object backCallback;
    private static final int SAVE_BACKUP=327, READ_BACKUP=328;
    private int backupRequest;
    private byte[] pendingBackup;
    private static final int SAVE_SCORE=329;
    private static final int MAX_SCORE_PNG=256*1024;
    private byte[] pendingScore;
    private boolean scorePickerOpen;
    private JSONObject pendingResult;
    private boolean ended;
    private DriveBackupController drive;
    private AiBridge aiBridge;
    private JSONObject pendingDrive;
    private final android.os.Handler foreground=new android.os.Handler(android.os.Looper.getMainLooper());
    private boolean foregroundOpen;
    private final Runnable retryCloud=()->maybeCloud(true);
    private final Runnable drainCloud=()->maybeCloud(false);
    @Override protected void onCreate(Bundle state) {
        // The launch window shows the app icon on the app's own surface; swap to the
        // normal theme before the WebView is built so the icon does not sit behind it.
        setTheme(R.style.AnkapathTheme);
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(23,22,39));
        getWindow().setNavigationBarColor(Color.rgb(23,22,39));
        browser=new WebView(this);
        drive=new DriveBackupController(this,r->{pendingDrive=r;dispatchDrive();if(foregroundOpen&&!r.optBoolean("busy")){foreground.removeCallbacks(drainCloud);foreground.postDelayed(drainCloud,250);}});
        aiBridge=new AiBridge(this,browser,new AiStore(this),new AiBank(this));
        browser.setBackgroundColor(getColor(R.color.ankapath_window));
        WebSettings settings=browser.getSettings();
        // The page supplies its own light/dark palettes; never recolor them.
        if (android.os.Build.VERSION.SDK_INT >= 33) settings.setAlgorithmicDarkeningAllowed(false);
        else if (android.os.Build.VERSION.SDK_INT >= 29) settings.setForceDark(WebSettings.FORCE_DARK_OFF);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        browser.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onConsoleMessage(ConsoleMessage message){
                String source=message.sourceId(), text=message.message();
                if (HOME.equals(browser.getUrl()) && ("https://"+HOST+"/app/main.js").equals(source) && aiBridge!=null && aiBridge.handle(source,text)) return true;
                if (("https://"+HOST+"/app/main.js").equals(source)&&text.matches("ATLAS_WIDGET_PREF:(bn|en):(light|dark):(on|off)")) {
                    String[] parts=text.split(":");
                    DailyWidget.syncOptions(MainActivity.this,"en".equals(parts[1]),"dark".equals(parts[2]),"on".equals(parts[3]));
                    return true;
                }
                if (("https://"+HOST+"/app/main.js").equals(source)&&HOME.equals(browser.getUrl())) {
                    if("ATLAS_DRIVE:CHECKPOINT".equals(text)){drive.queue();foreground.removeCallbacks(drainCloud);foreground.postDelayed(drainCloud,100);return true;}
                    if(text.matches("ATLAS_DRIVE:(STATUS|CONNECT|DISCONNECT|SAVE|SAVE_CONFIRMED|OPEN|AUTO|AUTO_ON|AUTO_OFF|RESTORED|CANCEL_RESTORE|CONFLICT_ACK|DELETE_BACKUPS)")){
                        String action=text.substring("ATLAS_DRIVE:".length());
                        if("SAVE".equals(action)||"SAVE_CONFIRMED".equals(action)||"AUTO".equals(action))readCloudSnapshot(action);
                        else drive.cmd(action,null);
                        return true;
                    }
                    if("ATLAS_REVIEW_PERMISSION".equals(text)){if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED)requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},491);return true;}
                    if(text.matches("ATLAS_REVIEW:(on|off):(-1|[0-9]{1,6}):(bn|en)")){String[] parts=text.split(":");ReviewReminder.update(MainActivity.this,"on".equals(parts[1]),Long.parseLong(parts[2]),"bn".equals(parts[3]));return true;}
                    if ("ATLAS_SCORE_IMAGE:SAVE".equals(text)){chooseScoreImage();return true;}
                    if ("ATLAS_BACKUP_FILE:SAVE".equals(text)){chooseBackup(true);return true;}
                    if ("ATLAS_BACKUP_FILE:OPEN".equals(text)){chooseBackup(false);return true;}
                }
                return super.onConsoleMessage(message);
            }
        });
        browser.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view,String url){
                if (HOME.equals(url)){pageReady=true;dispatchPlatform();dispatchPalette();dispatchDaily();dispatchBackup();drive.state();if(aiBridge!=null)aiBridge.pushState();if(foregroundOpen)maybeCloud(true);}
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request) {
                Uri uri=request.getUrl();
                String path=uri.getPath();
                String mime=path!=null?ASSETS.get(path):null;
                if (!"GET".equals(request.getMethod()) || !sameOrigin(uri) || mime==null || (request.isForMainFrame()&&!HOME.equals(uri.toString()))) return blocked();
                try {
                    return new WebResourceResponse(mime,mime.startsWith("font/")?null:"UTF-8",getAssets().open(path.substring(1)));
                } catch(IOException ex) { return blocked(); }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request) {
                Uri uri=request.getUrl();
                if (request.isForMainFrame()&&HOME.equals(uri.toString())) return false;
                if (request.isForMainFrame()&&request.hasGesture()&&!request.isRedirect()&&isSource(uri)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,uri).addCategory(Intent.CATEGORY_BROWSABLE)); }
                    catch (ActivityNotFoundException ex) { Toast.makeText(MainActivity.this,"No browser installed",Toast.LENGTH_SHORT).show(); }
                }
                return true;
            }
        });
        setContentView(browser);
        queueDaily(getIntent());
        browser.loadUrl(HOME);
        if (android.os.Build.VERSION.SDK_INT >= 33) backCallback=SystemBack33.register(this);
    }
    @Override public void onBackPressed(){dispatchBack();}
    private void dispatchBack(){
        if(ended||backPending||!pageReady||browser==null||!HOME.equals(browser.getUrl()))return;
        backPending=true;
        browser.evaluateJavascript("(function(){return typeof window.atlasBack===\"function\"?window.atlasBack():null;})()",value->{
            backPending=false;
            if(!ended&&!isFinishing()&&"false".equals(value))finish();
        });
    }
    @android.annotation.TargetApi(33)
    private static final class SystemBack33 {
        static Object register(MainActivity activity){
            android.window.OnBackInvokedCallback callback=activity::dispatchBack;
            activity.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,callback);
            return callback;
        }
        static void unregister(MainActivity activity,Object callback){
            activity.getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((android.window.OnBackInvokedCallback)callback);
        }
    }
    @Override protected void onResume(){super.onResume();foregroundOpen=true;if(pageReady && HOME.equals(browser.getUrl()) && aiBridge!=null)aiBridge.pushState();dispatchPlatform();DailyWidget.refresh(this);foreground.removeCallbacks(retryCloud);foreground.postDelayed(retryCloud,900);}
    @Override protected void onPause(){
        foregroundOpen=false;foreground.removeCallbacks(retryCloud);foreground.removeCallbacks(drainCloud);
        // Mark the checkpoint before WebView is suspended. If the process is killed, the marker remains for the next open.
        if(pageReady&&drive.enabled()){drive.queue();maybeCloud(false);}
        super.onPause();
    }
    @Override public void onConfigurationChanged(android.content.res.Configuration next){super.onConfigurationChanged(next);if(browser!=null)aiBridge=new AiBridge(this,browser,new AiStore(this),new AiBank(this));
        browser.setBackgroundColor(getColor(R.color.ankapath_window));dispatchPlatform();dispatchPalette();}
    private void dispatchPlatform(){
        if(!pageReady||!HOME.equals(browser.getUrl()))return;
        boolean dark=(getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK)==android.content.res.Configuration.UI_MODE_NIGHT_YES;
        try{
            JSONObject data=new JSONObject().put("dark",dark).put("api",android.os.Build.VERSION.SDK_INT).put("hardware",browser.isHardwareAccelerated());
            if(android.os.Build.VERSION.SDK_INT>=31){
                data.put("light",hexColor(getColor(android.R.color.system_accent1_700)));
                data.put("darkAccent",hexColor(getColor(android.R.color.system_accent1_200)));
            }
            browser.evaluateJavascript("window.atlasPlatform="+data+";window.dispatchEvent(new Event('atlas-platform'));",null);
        }catch(Exception ignored){}
    }
    /** Material You: hand the page the phone's own palette so the wallpaper colours can reach every
     *  screen. Tones are picked by luminance rather than by name, because the tone scale is the same
     *  in both themes and only the light/dark choice differs. Below Android 12 there is no palette. */
    private void dispatchPalette(){
        if(!pageReady||browser==null||!HOME.equals(browser.getUrl()))return;
        if(android.os.Build.VERSION.SDK_INT<31)return;
        try{
            org.json.JSONObject out=new org.json.JSONObject();
            out.put("light",toneSet(false));
            out.put("dark",toneSet(true));
            browser.evaluateJavascript("window.atlasPalette="+out.toString()+";window.dispatchEvent(new Event('atlas-palette'));",null);
        }catch(Exception ignored){}
    }
    private int[] toneRamp(int which){
        if(which==1)return new int[]{android.R.color.system_accent1_0,android.R.color.system_accent1_100,android.R.color.system_accent1_200,android.R.color.system_accent1_300,android.R.color.system_accent1_400,android.R.color.system_accent1_500,android.R.color.system_accent1_600,android.R.color.system_accent1_700,android.R.color.system_accent1_800,android.R.color.system_accent1_900,android.R.color.system_accent1_1000};
        if(which==2)return new int[]{android.R.color.system_accent2_0,android.R.color.system_accent2_100,android.R.color.system_accent2_200,android.R.color.system_accent2_300,android.R.color.system_accent2_400,android.R.color.system_accent2_500,android.R.color.system_accent2_600,android.R.color.system_accent2_700,android.R.color.system_accent2_800,android.R.color.system_accent2_900,android.R.color.system_accent2_1000};
        if(which==3)return new int[]{android.R.color.system_accent3_0,android.R.color.system_accent3_100,android.R.color.system_accent3_200,android.R.color.system_accent3_300,android.R.color.system_accent3_400,android.R.color.system_accent3_500,android.R.color.system_accent3_600,android.R.color.system_accent3_700,android.R.color.system_accent3_800,android.R.color.system_accent3_900,android.R.color.system_accent3_1000};
        return new int[]{android.R.color.system_neutral1_0,android.R.color.system_neutral1_100,android.R.color.system_neutral1_200,android.R.color.system_neutral1_300,android.R.color.system_neutral1_400,android.R.color.system_neutral1_500,android.R.color.system_neutral1_600,android.R.color.system_neutral1_700,android.R.color.system_neutral1_800,android.R.color.system_neutral1_900,android.R.color.system_neutral1_1000};
    }
    private int[] sortedTones(int which){
        int[] ids=toneRamp(which);
        int[] colors=new int[ids.length];
        for(int i=0;i<ids.length;i++)colors[i]=getColor(ids[i]);
        for(int i=1;i<colors.length;i++){
            int key=colors[i],j=i-1;
            while(j>=0&&luminance(colors[j])>luminance(key)){colors[j+1]=colors[j];j--;}
            colors[j+1]=key;
        }
        return colors;
    }
    private static double luminance(int color){
        double r=((color>>16)&0xff)/255.0,g=((color>>8)&0xff)/255.0,b=(color&0xff)/255.0;
        return 0.2126*r+0.7152*g+0.0722*b;
    }
    private org.json.JSONObject toneSet(boolean dark) throws Exception{
        int[] n=sortedTones(0),a1=sortedTones(1),a2=sortedTones(2),a3=sortedTones(3);
        int last=n.length-1;
        org.json.JSONObject set=new org.json.JSONObject();
        set.put("surface",hexColor(dark?n[0]:n[last]));
        set.put("surfaceContainer",hexColor(dark?n[1]:n[last-1]));
        set.put("surfaceHigh",hexColor(dark?n[2]:n[last-2]));
        set.put("onSurface",hexColor(dark?n[last]:n[0]));
        set.put("onSurfaceVariant",hexColor(dark?n[last-1]:n[1]));
        set.put("primary",hexColor(dark?a1[last-2]:a1[2]));
        set.put("primaryContainer",hexColor(dark?a1[1]:a1[last-2]));
        set.put("onPrimaryContainer",hexColor(dark?a1[last]:a1[0]));
        set.put("accent2Container",hexColor(dark?a2[1]:a2[last-2]));
        set.put("onAccent2Container",hexColor(dark?a2[last]:a2[0]));
        set.put("accent3Container",hexColor(dark?a3[1]:a3[last-2]));
        set.put("onAccent3Container",hexColor(dark?a3[last]:a3[0]));
        return set;
    }
    private static String hexColor(int color){return String.format(java.util.Locale.ROOT,"#%06x",color&0xffffff);}
    private void maybeCloud(boolean retry){if(!ended&&pageReady&&HOME.equals(browser.getUrl())&&(retry?drive.due():drive.drain()))browser.evaluateJavascript("window.dispatchEvent(new Event('atlas-drive-check'));",null);}
    private void readCloudSnapshot(String kind){
        browser.evaluateJavascript("(function(){var s=window.atlasDriveExport;delete window.atlasDriveExport;return s||null;})()",quoted->{
            if(ended)return;try{Object v=new org.json.JSONTokener(quoted).nextValue();drive.cmd(kind,v instanceof String?(String)v:null);}catch(org.json.JSONException e){drive.cmd(kind,null);}
        });
    }
    private void dispatchDrive(){
        if(!pageReady||pendingDrive==null||!HOME.equals(browser.getUrl()))return;
        String value=JSONObject.quote(pendingDrive.toString()).replace("\u2028","\\u2028").replace("\u2029","\\u2029");pendingDrive=null;
        browser.evaluateJavascript("window.atlasDriveResult=JSON.parse("+value+");window.dispatchEvent(new Event('atlas-drive-result'));",null);
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);queueDaily(intent);dispatchDaily();}
    private void queueDaily(Intent intent){
        dailyQuestion=null;
        if(intent==null||!DailyWidget.OPEN.equals(intent.getAction()))return;
        try{String id=intent.getStringExtra(DailyWidget.QUESTION);if(id!=null&&DailyWidget.containsQuestion(this,id))dailyQuestion=id;}catch(RuntimeException ignored){}
    }
    private void dispatchDaily(){
        if(!pageReady||dailyQuestion==null||browser==null||!HOME.equals(browser.getUrl()))return;
        String id=dailyQuestion;dailyQuestion=null;
        browser.evaluateJavascript("window.atlasDailyPending="+JSONObject.quote(id)+";window.dispatchEvent(new Event('atlas-daily'));",null);
    }
    private void chooseBackup(boolean save){
        if(backupRequest!=0||ended)return;
        backupRequest=save?SAVE_BACKUP:READ_BACKUP;
        if(!save){showPicker(false);return;}
        browser.evaluateJavascript("(function(){var s=window.atlasBackupExport;delete window.atlasBackupExport;return s||null;})()",quoted->{
            if(ended)return;
            try{
                Object data=new org.json.JSONTokener(quoted).nextValue();
                if(!(data instanceof String))throw new IOException();
                byte[] payload=((String)data).getBytes(StandardCharsets.UTF_8);
                if(payload.length==0||payload.length>BackupFile.LIMIT){backupRequest=0;backupResult("size",null);return;}
                pendingBackup=payload;showPicker(true);
            }catch(Exception e){backupRequest=0;backupResult("saveError",null);}
        });
    }
    private void showPicker(boolean save){
        Intent intent=new Intent(save?Intent.ACTION_CREATE_DOCUMENT:Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(save?"application/json":"*/*");
        if(save)intent.putExtra(Intent.EXTRA_TITLE,"ExamMath-backup-"+new SimpleDateFormat("yyyy-MM-dd",Locale.ROOT).format(new Date())+".json");
        try{startActivityForResult(intent,save?SAVE_BACKUP:READ_BACKUP);}
        catch(ActivityNotFoundException|SecurityException e){backupRequest=0;pendingBackup=null;backupResult("unavailable",null);}
    }
    private void chooseScoreImage(){
        if(ended||scorePickerOpen||backupRequest!=0)return;
        scorePickerOpen=true;
        browser.evaluateJavascript("(function(){var v=window.atlasScoreImage;delete window.atlasScoreImage;return v||null;})()",quoted->{
            if(ended)return;
            try{
                Object token=new org.json.JSONTokener(quoted).nextValue();
                if(!(token instanceof String))throw new IOException();
                String uri=(String)token,prefix="data:image/png;base64,";
                if(!uri.startsWith(prefix)||uri.length()>prefix.length()+MAX_SCORE_PNG*2)throw new IOException();
                byte[] png=android.util.Base64.decode(uri.substring(prefix.length()),android.util.Base64.DEFAULT);
                if(png.length<24||png.length>MAX_SCORE_PNG||png[0]!=(byte)137||png[1]!=80||png[2]!=78||png[3]!=71||png[4]!=13||png[5]!=10||png[6]!=26||png[7]!=10)throw new IOException();
                pendingScore=png;
                Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);intent.setType("image/png");intent.putExtra(Intent.EXTRA_TITLE,"Ankapath-score.png");
                startActivityForResult(intent,SAVE_SCORE);
            }catch(Exception e){pendingScore=null;scorePickerOpen=false;scoreResult("error");}
        });
    }
    private void scoreResult(String status){if(!ended&&pageReady&&HOME.equals(browser.getUrl()))browser.evaluateJavascript("window.dispatchEvent(new CustomEvent('atlas-score-result',{detail:"+JSONObject.quote(status)+"}));",null);}
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==SAVE_SCORE){
            byte[] png=pendingScore;pendingScore=null;scorePickerOpen=false;
            if(result!=RESULT_OK||data==null||data.getData()==null){scoreResult("cancel");return;}
            Uri dest=data.getData();if(png==null||!"content".equals(dest.getScheme())){scoreResult("error");return;}
            new Thread(()->{String status="saved";try(OutputStream out=getContentResolver().openOutputStream(dest,"wt")){if(out==null)throw new IOException();out.write(png);out.flush();}catch(IOException|RuntimeException e){status="error";}final String value=status;runOnUiThread(()->scoreResult(value));},"score-image").start();return;
        }

        if(request==DriveBackupController.CONSENT){drive.consent(result,data);return;}
        if(request!=SAVE_BACKUP&&request!=READ_BACKUP)return;
        if(result!=RESULT_OK||data==null||data.getData()==null){backupRequest=0;pendingBackup=null;backupResult("cancel",null);return;}
        Uri uri=data.getData();byte[] payload=pendingBackup;pendingBackup=null;
        if(!"content".equals(uri.getScheme())){backupRequest=0;backupResult(request==SAVE_BACKUP?"saveError":"openError",null);return;}
        backupRequest=request;
        new Thread(()->{
            String kind,code=null;
            try{
                if(request==SAVE_BACKUP){
                    if(payload==null)throw new IOException("No export data");
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){if(out==null)throw new IOException();out.write(payload);out.flush();}
                    kind="saved";
                }else{
                    try(InputStream in=getContentResolver().openInputStream(uri)){if(in==null)throw new IOException();code=BackupFile.read(in);}
                    kind="read";
                }
            }catch(BackupFile.TooLarge e){kind="size";}
            catch(CharacterCodingException e){kind="invalid";}
            catch(IOException|RuntimeException e){kind=request==SAVE_BACKUP?"saveError":"openError";}
            final String status=kind, fileCode=code;
            runOnUiThread(()->{backupRequest=0;if(!ended)backupResult(status,fileCode);});
        },"backup-file").start();
    }
    private void backupResult(String kind,String code){
        try{pendingResult=new JSONObject().put("kind",kind);if(code!=null)pendingResult.put("code",code);dispatchBackup();}
        catch(org.json.JSONException ignored){}
    }
    private void dispatchBackup(){
        if(!pageReady||pendingResult==null||browser==null||!HOME.equals(browser.getUrl()))return;
        String safe=JSONObject.quote(pendingResult.toString()).replace("\u2028","\\u2028").replace("\u2029","\\u2029");pendingResult=null;
        browser.evaluateJavascript("window.atlasBackupResult=JSON.parse("+safe+");window.dispatchEvent(new Event('atlas-backup-result'));",null);
    }
    private static boolean sameOrigin(Uri u){return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&u.getUserInfo()==null&&u.getPort()==-1;}
    private static boolean isSource(Uri u){return "https".equals(u.getScheme())&&u.getHost()!=null&&!sameOrigin(u)&&u.getUserInfo()==null&&u.getPort()==-1;}
    private static WebResourceResponse blocked(){return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",java.util.Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
    @Override protected void onDestroy(){ended=true;if(android.os.Build.VERSION.SDK_INT>=33&&backCallback!=null){SystemBack33.unregister(this,backCallback);backCallback=null;}foreground.removeCallbacks(retryCloud);foreground.removeCallbacks(drainCloud);if(drive!=null)drive.close();if(aiBridge!=null)aiBridge.close();if(browser!=null){browser.stopLoading();browser.destroy();}super.onDestroy();}
}
