package com.indrajit.exammath;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.widget.RemoteViews;
import org.json.JSONArray;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

public final class DailyWidget extends AppWidgetProvider {
    static final String OPEN="com.indrajit.exammath.OPEN_DAILY";
    static final String QUESTION="daily_id";
    private static final String PREF="atlas_widget_v1";
    private static final String DARK="dark", EN="en", ENABLED="enabled";
    private static JSONArray bank;
    private static int tone(int colorRes){
        return android.content.res.Resources.getSystem().getColor(colorRes,null);
    }
    static void syncOptions(Context context,boolean english,boolean dark,boolean enabled){
        SharedPreferences p=context.getSharedPreferences(PREF,Context.MODE_PRIVATE);
        if(p.getBoolean(EN,false)==english&&p.getBoolean(DARK,false)==dark&&p.getBoolean(ENABLED,true)==enabled)return;
        p.edit().putBoolean(EN,english).putBoolean(DARK,dark).putBoolean(ENABLED,enabled).apply();
        refresh(context);
    }
    static void refresh(Context context){
        AppWidgetManager m=AppWidgetManager.getInstance(context);
        update(context,m,m.getAppWidgetIds(new ComponentName(context,DailyWidget.class)));
    }
    @Override public void onUpdate(Context context,AppWidgetManager manager,int[] ids){ update(context,manager,ids); }
    @Override public void onAppWidgetOptionsChanged(Context context,AppWidgetManager manager,int id,android.os.Bundle options){ update(context,manager,new int[]{id}); }
    private static JSONArray bank(Context context){
        if(bank!=null)return bank;
        try(InputStream in=context.getAssets().open("daily/bank.json");ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1)out.write(b,0,n);
            bank=new JSONArray(new String(out.toByteArray(),StandardCharsets.UTF_8));return bank;
        }catch(Exception ignored){return new JSONArray();}
    }
    // Only accept IDs shipped in this version's local widget bank.
    static boolean containsQuestion(Context context,String id){
        if(id.isEmpty()||id.length()>128)return false;
        JSONArray list=bank(context);
        for(int i=0;i<list.length();i++){
            JSONArray row=list.optJSONArray(i);
            if(row!=null&&id.equals(row.optString(0,"")))return true;
        }
        return false;
    }
    private static void update(Context context,AppWidgetManager manager,int[] ids){
        if(ids.length==0)return;
        SharedPreferences p=context.getSharedPreferences(PREF,Context.MODE_PRIVATE);
        boolean english=p.getBoolean(EN,false), dark=p.getBoolean(DARK,false), enabled=p.getBoolean(ENABLED,true);
        long now=System.currentTimeMillis();
        JSONArray list=bank(context);JSONArray current=list.length()==0?null:list.optJSONArray(DailyChoice.index(now,list.length()));
        String id=enabled&&current!=null?current.optString(0,""):"";
        String question=!enabled?(english?"Daily question is off. Turn it on in Settings.":"দিনের অঙ্ক বন্ধ। সেটিংস থেকে চালু করো।"):current==null?(english?"Open Exam Math to practice.":"অনুশীলনের জন্য অঙ্কপথ খোলো।"):current.optString(english?2:1);
        SimpleDateFormat date=new SimpleDateFormat("d MMM",english?Locale.ENGLISH:new Locale("bn","IN"));date.setTimeZone(TimeZone.getTimeZone("Asia/Kolkata"));
        for(int widgetId:ids){
            RemoteViews v=new RemoteViews(context.getPackageName(),R.layout.atlas_daily_widget);
            if(android.os.Build.VERSION.SDK_INT>=31){
                // Material You: the widget uses the phone's own tones when it has them, so it matches
                // the app once wallpaper colours are on. Below Android 12 the designed colours stay.
                int surface=tone(dark?android.R.color.system_neutral1_0:android.R.color.system_neutral1_1000);
                int title=tone(dark?android.R.color.system_neutral1_800:android.R.color.system_neutral1_200);
                int body=tone(dark?android.R.color.system_neutral1_1000:android.R.color.system_neutral1_0);
                int open=tone(dark?android.R.color.system_accent1_600:android.R.color.system_accent1_300);
                v.setInt(R.id.daily_root,"setBackgroundColor",surface);
                v.setTextColor(R.id.daily_title,title);
                v.setTextColor(R.id.daily_question,body);
                v.setTextColor(R.id.daily_open,open);
            }else{
                v.setInt(R.id.daily_root,"setBackgroundResource",dark?R.drawable.atlas_widget_dark:R.drawable.atlas_widget_light);
                v.setTextColor(R.id.daily_title,Color.parseColor(dark?"#D9CBFF":"#483688"));
                v.setTextColor(R.id.daily_question,Color.parseColor(dark?"#F8F3FF":"#221D3A"));
                v.setTextColor(R.id.daily_open,Color.parseColor(dark?"#B6EADC":"#326457"));
            }
            v.setTextViewText(R.id.daily_title,(english?"Daily Math":"দিনের অঙ্ক")+" | "+date.format(new Date(now)));
            v.setTextViewText(R.id.daily_question,question);
            v.setTextViewText(R.id.daily_open,id.isEmpty()?(english?"Open app":"অ্যাপ খোলো"):(english?"Solve in app":"অ্যাপে সমাধান করো"));
            Intent open=new Intent(context,MainActivity.class).setAction(OPEN).putExtra(QUESTION,id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
            v.setOnClickPendingIntent(R.id.daily_root,PendingIntent.getActivity(context,widgetId,open,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE));
            manager.updateAppWidget(widgetId,v);
        }
    }
}
