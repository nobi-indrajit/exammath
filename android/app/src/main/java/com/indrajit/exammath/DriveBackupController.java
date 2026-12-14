package com.indrajit.exammath;

import android.accounts.Account;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.CancellationSignal;
import androidx.credentials.*;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.gms.auth.api.identity.*;
import com.google.android.gms.common.api.Scope;
import com.google.android.libraries.identity.googleid.*;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import org.json.*;

final class DriveBackupController {
    static final int CONSENT=329;
    private static final String WEB_CLIENT="220716310457-0h0thk6rjun1ifo6tdiccabco939mr3m.apps.googleusercontent.com";
    interface Receive {void result(JSONObject result);}
    private final Activity activity;
    private final SharedPreferences pref;
    private final Receive deliver;
    private final CancellationSignal cancellation=new CancellationSignal();
    private boolean busy,closed,quiet;
    private long attempted;
    private String action,account,restoreId,restoreCreated;
    private byte[] payload;
    DriveBackupController(Activity owner,Receive receive){activity=owner;deliver=receive;pref=owner.getSharedPreferences("atlas_drive_v1",0);}
    void close(){closed=true;cancellation.cancel();payload=null;}
    boolean canAuto(){return !pref.getString("email","").isEmpty();}
    boolean enabled(){return canAuto()&&pref.getBoolean("auto",false);}
    private long pending(){return pref.getLong("queued",0);}
    private long completed(){return pref.getLong("completed",0);}
    void queue(){if(enabled())pref.edit().putLong("queued",pending()+1).apply();}
    boolean due(){return !closed&&!busy&&restoreId==null&&AutoBackupPolicy.canAttempt(enabled(),pending(),completed(),pref.getBoolean("reconnect",false),pref.getBoolean("conflict",false));}
    boolean drain(){return due()&&pending()>attempted;}
    void state(){emit(pref.getString("status",""),null);}
    void cmd(String what,String data){
        if(closed)return;
        if("STATUS".equals(what)){state();return;}
        if("CONFLICT_ACK".equals(what)){pref.edit().putBoolean("conflictAck",true).putBoolean("conflict",false).apply();state();return;}
        if("DELETE_BACKUPS".equals(what)){pref.edit().remove("deleted").apply();}
        if("RESTORED".equals(what)){
            if(!busy&&restoreId!=null){
                String selected=restoreId;restoreId=null;restoreCreated=null;
                pref.edit().putString("baseline",selected).putLong("completed",pending()).putBoolean("conflict",false).putBoolean("conflictAck",false).apply();
                finish("restored",null);
            }else if(!busy){finish("invalid",null);}
            return;
        }
        if (busy){if(!"AUTO".equals(what))emit("busy",null);return;}
        if ("AUTO".equals(what)&&!due())return;
        quiet="AUTO".equals(what);
        if ("CANCEL_RESTORE".equals(what)){restoreId=null;restoreCreated=null;return;}
        if(restoreId!=null&&!"OPEN".equals(what)&&!"DISCONNECT".equals(what)){emit("restorePending",null);return;}
        restoreId=null;restoreCreated=null;
        if("DISCONNECT".equals(what)){
            pref.edit().clear().apply();
            try{CredentialManager.create(activity).clearCredentialStateAsync(new ClearCredentialStateRequest(),null,activity::runOnUiThread,new CredentialManagerCallback<Void,androidx.credentials.exceptions.ClearCredentialException>(){public void onResult(Void v){} public void onError(androidx.credentials.exceptions.ClearCredentialException e){}});}catch(RuntimeException ignored){}
            finish("disconnected",null);return;
        }
        if("AUTO_OFF".equals(what)||"AUTO_ON".equals(what)){boolean on="AUTO_ON".equals(what)&&canAuto();pref.edit().putBoolean("auto",on).putLong("completed",pending()).apply();if(on)queue();finish(on?"enabled":"disabled",null);return;}
        account=pref.getString("email","");action=what;
        if("CONNECT".equals(what)){if(!account.isEmpty()){beginAuth(true);return;}pick();return;}
        if(account.isEmpty()){finish("needLogin",null);return;}
        boolean save="SAVE".equals(what)||"SAVE_CONFIRMED".equals(what)||"AUTO".equals(what);
        if("SAVE_CONFIRMED".equals(what)&&!pref.getBoolean("conflict",false)){finish("invalid",null);return;}
        if(save){payload=data==null?null:data.getBytes(StandardCharsets.UTF_8);if(payload==null||payload.length==0||payload.length>BackupFile.LIMIT){finish("invalid",null);return;}}
        if(save)attempted=pending();
        if(save){try{if(!CloudDrive.hasProgress(data)){finish("empty",null);return;}}catch(JSONException e){finish("invalid",null);return;}}
        beginAuth(!"AUTO".equals(what));
    }
    private void pick(){
        busy=true;emit("busy",null);
        try{
            GetCredentialRequest request=new GetCredentialRequest.Builder().addCredentialOption(new GetSignInWithGoogleOption.Builder(WEB_CLIENT).build()).build();
            CredentialManager.create(activity).getCredentialAsync(activity,request,cancellation,activity::runOnUiThread,new CredentialManagerCallback<GetCredentialResponse,GetCredentialException>(){
                public void onError(GetCredentialException e){if(!closed)finish(e instanceof androidx.credentials.exceptions.GetCredentialCancellationException?"cancel":"signInFailed",null);}
                public void onResult(GetCredentialResponse response){
                    if(closed)return;
                    try{
                        Credential c=response.getCredential();if(!(c instanceof CustomCredential)||!GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())){finish("signInFailed",null);return;}
                        // The token is not persisted or passed to JavaScript. Drive confirms the authorized account before any operation.
                        account=GoogleIdTokenCredential.createFrom(c.getData()).getId();if(!account.matches("[^\\s@]+@[^\\s@]+")||account.length()>254){finish("signInFailed",null);return;}
                        beginAuth(true);
                    }catch(RuntimeException e){finish("signInFailed",null);}
                }
            });
        }catch(RuntimeException e){finish("signInFailed",null);}
    }
    private void beginAuth(boolean interactive){
        busy=true;if(!quiet)emit("busy",null);
        try{
            AuthorizationRequest request=AuthorizationRequest.builder().setAccount(new Account(account,"com.google")).setRequestedScopes(Collections.singletonList(new Scope(CloudDrive.SCOPE))).build();
            Identity.getAuthorizationClient(activity).authorize(request)
              .addOnSuccessListener(activity::runOnUiThread,r->{if(closed)return;if(r.hasResolution()){
                  if(!interactive){finish("reconnect",null);return;}
                  try{activity.startIntentSenderForResult(r.getPendingIntent().getIntentSender(),CONSENT,null,0,0,0);}catch(Exception e){finish("reconnect",null);}
              }else use(r);})
              .addOnFailureListener(activity::runOnUiThread,e->{if(!closed)finish(e instanceof com.google.android.gms.common.api.ApiException && ((com.google.android.gms.common.api.ApiException)e).getStatusCode()==7?"network":"reconnect",null);});
        }catch(RuntimeException e){finish("signInFailed",null);}
    }
    void consent(int result,Intent data){
        if(closed||!busy)return;
        if(result!=Activity.RESULT_OK||data==null){finish("cancel",null);return;}
        try{use(Identity.getAuthorizationClient(activity).getAuthorizationResultFromIntent(data));}catch(Exception e){finish("reconnect",null);}
    }
    private void use(AuthorizationResult authorization){
        final String token=authorization.getAccessToken(), op=action,email=account;final byte[] bytes=payload;payload=null;
        if(token==null||authorization.getGrantedScopes()==null||!authorization.getGrantedScopes().contains(CloudDrive.SCOPE)){finish("reconnect",null);return;}
        new Thread(()->{
            String status,code=null,baseline=null,loaded=null,created=null;boolean verified=false;int removed=0;
            try{
                CloudDrive.checkAccount(token,email);verified=true;
                switch(op){
                    case "CONNECT":status="connected";break;
                    case "DELETE_BACKUPS":removed=CloudDrive.deleteAll(token);status="backupsDeleted";break;
                    case "OPEN":CloudDrive.Snapshot pick=CloudDrive.latest(token);if(pick==null)status="missing";else{code=CloudDrive.load(token,pick.id);loaded=pick.id;created=pick.createdTime;status="read";}try{pref.edit().putInt("copies",CloudDrive.count(token)).apply();}catch(Exception ignored){}break;
                    case "SAVE":case "SAVE_CONFIRMED":case "AUTO":baseline=CloudDrive.save(token,bytes,pref.getString("baseline",null),"AUTO".equals(op),"SAVE_CONFIRMED".equals(op));status="saved";try{pref.edit().putInt("copies",CloudDrive.count(token)).apply();}catch(Exception ignored){}break;
                    default:status="invalid";
                }
            }catch(CloudDrive.Problem e){status=e.status==401?"reconnect":e.status==403?"denied":e.status==409?"accountMismatch":e.status==412?"conflict":"network";}
            catch(BackupFile.TooLarge|java.nio.charset.CharacterCodingException e){status="invalid";}
            catch(Exception e){status="network";}
            final String done=status,text=code,id=baseline,selected=loaded,selectedCreated=created;final boolean ok=verified;final int removedCount=removed;
            activity.runOnUiThread(()->{// Even if the activity closes while Drive verifies an upload, preserve the confirmed baseline.
                if(closed&&id==null)return;
                SharedPreferences.Editor edit=pref.edit();if(ok&&!closed)edit.putString("email",email).putBoolean("reconnect",false);
                if("backupsDeleted".equals(done))edit.remove("baseline").putLong("savedAt",0).putInt("copies",0).putBoolean("conflict",false).putBoolean("conflictAck",false).remove("autoRefused").putInt("deleted",removedCount);
                if(id!=null)edit.putString("baseline",id).putLong("savedAt",System.currentTimeMillis()).putLong("completed",attempted).putBoolean("conflict",false).putBoolean("conflictAck",false).remove("autoRefused");
                edit.apply();if(closed)return;restoreId=selected;restoreCreated=selectedCreated;finish(done,text);
            });
        },"drive-backup").start();
    }
    private void finish(String status,String code){busy=false;payload=null;
        String shown=quiet?"":status;
        SharedPreferences.Editor edit=pref.edit().putString("status","read".equals(shown)||"cancel".equals(shown)?"":shown);
        if("reconnect".equals(status))edit.putBoolean("reconnect",true);
        if("conflict".equals(status)){
            // An automatic attempt must never latch the switch off: it parks, says why, and is re-evaluated on the next checkpoint.
            if(quiet){edit.putLong("autoRefused",System.currentTimeMillis());}
            else{edit.putBoolean("conflict",true).putBoolean("conflictAck",false);}
        }
        // An empty checkpoint is deliberate: there is nothing to send, and the next real session can queue again.
        if(quiet&&"empty".equals(status))edit.putLong("completed",attempted);
        edit.apply();emit(shown,code);quiet=false;
    }
    private void emit(String status,String code){if(closed)return;try{
       JSONObject r=new JSONObject().put("status",status).put("busy",busy).put("email",pref.getString("email","")).put("auto",pref.getBoolean("auto",false)).put("canAuto",canAuto()).put("reconnect",pref.getBoolean("reconnect",false)).put("conflict",pref.getBoolean("conflict",false)).put("conflictAck",pref.getBoolean("conflictAck",false)).put("autoRefused",pref.getLong("autoRefused",0)).put("copies",pref.getInt("copies",-1)).put("deleted",pref.getInt("deleted",-1)).put("savedAt",pref.getLong("savedAt",0));if(code!=null){r.put("code",code);if(restoreCreated!=null)r.put("createdTime",restoreCreated);}deliver.result(r);
    }catch(JSONException ignored){}}
}
