package com.indrajit.exammath;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.util.Calendar;
import java.util.TimeZone;
import java.util.concurrent.TimeUnit;

public final class ReviewReminder extends Worker {
    private static final String KEY="ankapath-review-reminder", CHANNEL="review_due";
    public ReviewReminder(Context c, WorkerParameters p){super(c,p);}
    static void update(Context c,boolean enabled,long day,boolean bengali){
        c.getSharedPreferences(KEY,0).edit().putBoolean("enabled",enabled).putLong("due",day).putBoolean("bn",bengali).apply();
        WorkManager scheduler=WorkManager.getInstance(c);
        if(!enabled||day<0){scheduler.cancelUniqueWork(KEY);return;}
        scheduler.enqueueUniquePeriodicWork(KEY,ExistingPeriodicWorkPolicy.KEEP,new PeriodicWorkRequest.Builder(ReviewReminder.class,1,TimeUnit.HOURS).build());
    }
    @Override public Result doWork(){
        Context c=getApplicationContext();SharedPreferences p=c.getSharedPreferences(KEY,0);Calendar local=Calendar.getInstance(),utc=Calendar.getInstance(TimeZone.getTimeZone("UTC"));utc.clear();utc.set(local.get(Calendar.YEAR),local.get(Calendar.MONTH),local.get(Calendar.DAY_OF_MONTH));long day=utc.getTimeInMillis()/86400000L,due=p.getLong("due",-1);
        if(!p.getBoolean("enabled",false)||due<0||due>day||p.getLong("notified",-1)==day)return Result.success();
        if(android.os.Build.VERSION.SDK_INT>=33&&c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED)return Result.success();
        NotificationManager nm=c.getSystemService(NotificationManager.class);if(nm==null||!nm.areNotificationsEnabled())return Result.success();
        boolean bn=p.getBoolean("bn",true);
        if(android.os.Build.VERSION.SDK_INT>=26)nm.createNotificationChannel(new NotificationChannel(CHANNEL,bn?"রিভিশন":"Revision",NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open=PendingIntent.getActivity(c,491,new Intent(c,MainActivity.class),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b=android.os.Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CHANNEL):new Notification.Builder(c);
        try{nm.notify(491,b.setSmallIcon(android.R.drawable.ic_popup_reminder).setContentTitle(bn?"রিভিশন বাকি":"Revision is due").setContentText(bn?"অঙ্কপথে রিভিশনের তালিকা দেখো।":"Open Ankapath to check your revision list.").setContentIntent(open).setAutoCancel(true).build());p.edit().putLong("notified",day).apply();}catch(SecurityException ignored){}
        return Result.success();
    }
}
