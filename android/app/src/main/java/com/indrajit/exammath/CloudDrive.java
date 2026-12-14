package com.indrajit.exammath;

import java.io.*;
import java.net.URL;
import java.net.ProtocolException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.UUID;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

final class CloudDrive {
    static final String SCOPE="https://www.googleapis.com/auth/drive.appdata";
    private static final String API="https://www.googleapis.com/drive/v3/", UP="https://www.googleapis.com/upload/drive/v3/";
    private static final String NAME="ExamMath-study-v1.json";
    static final class Problem extends IOException { final int status; Problem(int s){status=s;} }
    static void checkAccount(String token,String email)throws Exception {
        JSONObject who=new JSONObject(call(API+"about?fields=user(emailAddress)",token,"GET",null,null)).getJSONObject("user");
        if(!email.equalsIgnoreCase(who.optString("emailAddress")))throw new Problem(409);
    }
    static final class Snapshot {
        final String id, createdTime;
        Snapshot(String id,String createdTime){this.id=id;this.createdTime=createdTime;}
    }
    static Snapshot latest(String token)throws Exception {
        JSONObject v=new JSONObject(call(API+"files?spaces=appDataFolder&orderBy=createdTime%20desc&pageSize=1&q="+encode("name = '"+NAME+"' and trashed = false")+"&fields=files(id,createdTime)",token,"GET",null,null));
        JSONArray found=v.getJSONArray("files");
        if(found.length()==0)return null;
        JSONObject row=found.getJSONObject(0);
        String id=row.getString("id");
        if(!id.matches("[A-Za-z0-9_-]{1,180}"))throw new ProtocolException();
        return new Snapshot(id,row.optString("createdTime",""));
    }
    static String latestId(String token)throws Exception {
        Snapshot row=latest(token);return row==null?null:row.id;
    }
    static int count(String token)throws Exception {
        JSONObject v=new JSONObject(call(API+"files?spaces=appDataFolder&pageSize=1000&fields=files(id)&q="+encode("name = '"+NAME+"' and trashed = false"),token,"GET",null,null));
        return v.getJSONArray("files").length();
    }
    static String load(String token,String id)throws Exception {
        if(!id.matches("[A-Za-z0-9_-]{1,180}"))throw new ProtocolException();
        return call(API+"files/"+id+"?alt=media",token,"GET",null,null);
    }
    static String save(String token,byte[] payload,String baseline,boolean auto,boolean confirmed)throws Exception {
        String previous=latestId(token);
        if (!(confirmed&&!auto)&&!AutoBackupPolicy.canSave(previous,baseline,auto))throw new Problem(412);
        if(previous!=null&&MessageDigest.isEqual(load(token,previous).getBytes(StandardCharsets.UTF_8),payload))return previous;
        if(previous!=null){
            JSONObject updated=new JSONObject(call(UP+"files/"+previous+"?uploadType=media&fields=id,size,md5Checksum",token,"PATCH","application/json",payload));
            if(!previous.equals(updated.optString("id"))||updated.optLong("size",-1)!=payload.length||!digest("MD5",payload).equalsIgnoreCase(updated.optString("md5Checksum")))throw new IOException();
            return previous;
        }
        String boundary="atlas_"+UUID.randomUUID().toString().replace("-","");
        JSONObject meta=new JSONObject().put("name",NAME).put("mimeType","application/json").put("parents",new JSONArray().put("appDataFolder"));
        ByteArrayOutputStream part=new ByteArrayOutputStream();
        part.write(("--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+meta+"\r\n--"+boundary+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        part.write(payload);part.write(("\r\n--"+boundary+"--\r\n").getBytes(StandardCharsets.UTF_8));
        JSONObject created=new JSONObject(call(UP+"files?uploadType=multipart&fields=id,size,md5Checksum",token,"POST","multipart/related; boundary="+boundary,part.toByteArray()));
        if(!created.optString("id").matches("[A-Za-z0-9_-]{1,180}")||created.optLong("size",-1)!=payload.length||!digest("MD5",payload).equalsIgnoreCase(created.optString("md5Checksum")))throw new IOException();
        return created.getString("id");
    }
    static int deleteAll(String token)throws Exception {
        JSONObject v=new JSONObject(call(API+"files?spaces=appDataFolder&pageSize=1000&fields=files(id)&q="+encode("name = '"+NAME+"' and trashed = false"),token,"GET",null,null));
        JSONArray found=v.getJSONArray("files");int removed=0;
        for(int i=0;i<found.length();i++){
            String id=found.getJSONObject(i).getString("id");
            if(!id.matches("[A-Za-z0-9_-]{1,180}"))continue;
            HttpsURLConnection c=(HttpsURLConnection)new URL(API+"files/"+id).openConnection();
            try{
                c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(15000);c.setRequestMethod("DELETE");
                c.setRequestProperty("Authorization","Bearer "+token);
                int status=c.getResponseCode();
                if(status==404)continue;
                if(status<200||status>=300)throw new Problem(status);
                removed++;
            }finally{c.disconnect();}
        }
        return removed;
    }
    static boolean hasProgress(String backup) throws JSONException {
        JSONObject record=new JSONObject(backup);
        if(!"ExamAtlas".equals(record.optString("format"))||(record.optInt("version")!=1&&record.optInt("version")!=2))return false;
        JSONObject d=record.getJSONObject("data");
        JSONObject portable=record.optJSONObject("portable");
        if(portable!=null){JSONObject levels=portable.optJSONObject("levels");if(levels!=null&&levels.length()>0)return true;JSONArray skips=portable.optJSONArray("skipped");if(skips!=null&&skips.length()>0)return true;}
        JSONArray daily=d.getJSONArray("daily");
        for(int i=0;i<daily.length();i++)if(daily.getJSONArray(i).optLong(1)>0)return true;
        if(d.getJSONArray("history").length()>0||d.getJSONArray("chapters").length()>0)return true;
        for(String field:new String[]{"bookmarks","mistakes"}){
            JSONObject saved=d.getJSONObject(field);
            if(saved.getJSONArray("past").length()>0||saved.getString("generated").matches(".*[1-9a-f].*"))return true;
        }
        return false;
    }
    static String digest(String scheme,byte[] value)throws Exception {
        StringBuilder out=new StringBuilder();for(byte b:MessageDigest.getInstance(scheme).digest(value))out.append(String.format(Locale.ROOT,"%02x",b&255));return out.toString();
    }
    private static String encode(String t)throws Exception{return java.net.URLEncoder.encode(t,"UTF-8");}
    private static String call(String url,String token,String method,String contentType,byte[] body)throws Exception {
        HttpsURLConnection c=(HttpsURLConnection)new URL(url).openConnection();
        try{
            c.setInstanceFollowRedirects(false); c.setConnectTimeout(12000);c.setReadTimeout(15000);c.setRequestMethod(method);
            c.setRequestProperty("Authorization","Bearer "+token);c.setRequestProperty("Accept","application/json");
            if(body!=null){c.setDoOutput(true);c.setFixedLengthStreamingMode(body.length);c.setRequestProperty("Content-Type",contentType);try(OutputStream out=c.getOutputStream()){out.write(body);}}
            int status=c.getResponseCode();if(status<200||status>=300){
                if(status==403){
                    try(InputStream err=c.getErrorStream()){
                        if(err!=null){String reason=BackupFile.read(err);if(reason.contains("ACCESS_TOKEN_SCOPE_INSUFFICIENT")||reason.contains("insufficientPermissions"))throw new Problem(401);}
                    }catch(Problem insufficient){throw insufficient;}catch(Exception ignored){}
                }
                throw new Problem(status);
            }
            try(InputStream in=c.getInputStream()){return BackupFile.read(in);}
        }finally{c.disconnect();}
    }
}
