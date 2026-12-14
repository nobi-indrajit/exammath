package com.indrajit.exammath;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKey;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The private store for everything AI: the API key, the chosen provider and model, the questions AI
 * has made, and the automations. It is deliberately separate from the study data and from the WebView's
 * localStorage, and it is never part of the Drive backup payload (that payload is the string the web app
 * builds from an explicit field list and hands to DriveBackupController; nothing here is in it).
 *
 * EncryptedSharedPreferences keeps the file encrypted with a key held in the Android keystore. If the
 * encrypted file cannot be opened (a corrupted keystore entry after a restore to a new phone), the whole
 * store is dropped rather than falling back to plain text: losing a key he can paste again is better
 * than keeping it in the clear.
 */
final class AiStore {
    private static final String FILE = "atlas_ai_v1";
    private final SharedPreferences prefs;

    AiStore(Context context) {
        SharedPreferences opened;
        try {
            MasterKey key = new MasterKey.Builder(context)
                    .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                    .build();
            opened = EncryptedSharedPreferences.create(context, FILE, key,
                    EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                    EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM);
            opened.edit().putBoolean("ready", true).apply();
        } catch (Exception broken) {

            opened = context.getSharedPreferences(FILE + "_unavailable", 0);
        }
        prefs = opened;
    }

    boolean ready() { return prefs.getBoolean("ready", false); }

    String key() { return key(provider()); }
    String key(String provider) { return ready() && AiHttp.allowedProvider(provider) ? prefs.getString("key_"+provider, "") : ""; }
    boolean configure(String provider,String model,String key) {
        return ready() && AiHttp.allowedProvider(provider) && key.matches("[A-Za-z0-9_.-]{12,400}") && prefs.edit().putString("key_"+provider,key).putString("model_"+provider,model).putString("provider",provider).putString("model",model).commit();
    }
    void clearKey(String provider) { if(ready() && AiHttp.allowedProvider(provider)) prefs.edit().remove("key_"+provider).apply(); }
    boolean hasKey() { return !key().isEmpty(); }

    String modelFor(String provider){
        if(!AiHttp.allowedProvider(provider))return "";
        String saved=prefs.getString("model_"+provider,"");
        return !saved.isEmpty()?saved:provider.equals(provider())?model():"";
    }
    boolean migrationDone(){return prefs.getBoolean("provider_list_migrated",false);}
    void markMigrated(){if(ready())prefs.edit().putBoolean("provider_list_migrated",true).commit();}
    String legacyCustomKey(){return ready()&&"custom".equals(provider())?prefs.getString("key",""):"";}
    String legacyCustomStyle(){return "responses".equals(prefs.getString("customStyle","chat"))?"responses":"chat";}
    String provider() { return prefs.getString("provider", "gemini"); }
    String customBase() { return prefs.getString("customBase", ""); }
    String customProvidersJson() { return prefs.getString("customProviders", "[]"); }
    void setCustomProviders(String json) { if(ready())prefs.edit().putString("customProviders", json).apply(); }
    boolean commitCustom(String json,String id,String model){
        if(!ready())return false;
        SharedPreferences.Editor e=prefs.edit().putString("customProviders",json);
        String previous=provider();if(AiHttp.allowedProvider(previous)&&!modelFor(previous).isEmpty())e.putString("model_"+previous,modelFor(previous));
        if(id!=null)e.putString("activeCustom",id).putString("provider","custom").putString("model",model);
        return e.commit();
    }
    String activeCustomId() { return prefs.getString("activeCustom", ""); }
    void setActiveCustomId(String id) { prefs.edit().putString("activeCustom", id).apply(); }
    String model() { return prefs.getString("model", ""); }
    void setChoice(String provider, String model) {
        prefs.edit().putString("provider", provider).putString("model", model).apply();
    }
    /** The custom base URL, stored bound to the key and the model it was checked with. */
    void setCustom(String provider, String base, String model) {
        prefs.edit().putString("provider", provider).putString("customBase", base == null ? "" : base)
                .putString("model", model).apply();
    }
    JSONObject choice() {
        JSONObject out = new JSONObject();
        try { out.put("provider", provider()).put("model", model()).put("hasKey", hasKey()).put("ready", ready())
                .put("custom", "custom".equals(provider()) && !customBase().isEmpty()); }
        catch (Exception ignored) {}
        return out;
    }

    /** The questions AI has made, oldest first. */
    synchronized JSONArray questions() {
        try { return new JSONArray(prefs.getString("questions", "[]")); }
        catch (Exception bad) { return new JSONArray(); }
    }

    /** Add one question, keyed by its id, and keep the newest 500. Returns the whole list. */
    synchronized JSONArray addQuestion(JSONObject entry) {
        JSONArray rows = questions();
        JSONArray out = new JSONArray();
        String id = entry.optString("id", "");
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null || id.equals(row.optString("id", ""))) continue;
            out.put(row);
        }
        out.put(entry);
        while (out.length() > 500) out.remove(0);
        prefs.edit().putString("questions", out.toString()).apply();
        return out;
    }

    synchronized JSONArray removeQuestion(String id) {
        JSONArray rows = questions();
        JSONArray out = new JSONArray();
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null || id.equals(row.optString("id", ""))) continue;
            out.put(row);
        }
        prefs.edit().putString("questions", out.toString()).apply();
        return out;
    }

    synchronized void setQuestions(String json) {
        try { prefs.edit().putString("questions", new JSONArray(json).toString()).apply(); } catch (Exception ignored) {}
    }

    /**
     * The last questions of one level in the app's own ramp order, cached by the WebView because only the
     * app can measure that order. The worker reads this; when it is missing the level has never been opened
     * and the worker falls back to the bank's file order and says so in the prompt.
     */
    synchronized JSONArray anchors(String chapter, String level) {
        try {
            JSONObject all = new JSONObject(prefs.getString("anchors", "{}"));
            JSONArray rows = all.optJSONArray(chapter + "|" + level);
            return rows == null ? new JSONArray() : rows;
        } catch (Exception bad) { return new JSONArray(); }
    }

    synchronized void setAnchors(String chapter, String level, JSONArray rows) {
        try {
            JSONObject all = new JSONObject(prefs.getString("anchors", "{}"));
            all.put(chapter + "|" + level, rows == null ? new JSONArray() : rows);
            prefs.edit().putString("anchors", all.toString()).apply();
        } catch (Exception ignored) {}
    }

    synchronized JSONArray automations() {
        try { return new JSONArray(prefs.getString("automations", "[]")); }
        catch (Exception bad) { return new JSONArray(); }
    }

    synchronized void setAutomations(String json) {
        try { prefs.edit().putString("automations", new JSONArray(json).toString()).apply(); } catch (Exception ignored) {}
    }

    synchronized JSONObject automation(String id) {
        JSONArray rows = automations();
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row != null && id.equals(row.optString("id", ""))) return row;
        }
        return null;
    }

    /** Replace one automation in place, keeping the list order. */
    synchronized void putAutomation(JSONObject updated) {
        String id = updated.optString("id", "");
        JSONArray rows = automations();
        JSONArray out = new JSONArray();
        boolean placed = false;
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            if (id.equals(row.optString("id", ""))) { out.put(updated); placed = true; }
            else out.put(row);
        }
        if (!placed) out.put(updated);
        prefs.edit().putString("automations", out.toString()).apply();
    }
}
