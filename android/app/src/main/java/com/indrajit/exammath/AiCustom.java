package com.indrajit.exammath;

import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Custom providers: any OpenAI-compatible host he types, with its own name, base URL, key, API style and
 * model list. Several can be stored and one is active; the bridge only ever takes a provider id, so the base
 * URL never comes from the page.
 *
 * The record shape:
 *   {id, name, base, key, style: "chat"|"responses", models: [ids], model: chosen}
 * The key may be empty, because a local runner needs none.
 */
final class AiCustom {
    static final int MAX_MODELS = 20;
    static final int MAX_PROVIDERS = 12;

    private AiCustom() {}

    static JSONArray all(AiStore store) {
        try { return new JSONArray(store.customProvidersJson()); } catch (Exception bad) { return new JSONArray(); }
    }

    static JSONObject find(AiStore store, String id) {
        JSONArray rows = all(store);
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row != null && id.equals(row.optString("id", ""))) return row;
        }
        return null;
    }

    /** The one the bridge resolves when the page says provider "custom". */
    static JSONObject active(AiStore store) {
        String id = store.activeCustomId();
        JSONObject found = id.isEmpty() ? null : find(store, id);
        if (found != null) return found;
        return null;
    }

    static boolean enabled(JSONObject row){return row!=null&&row.optBoolean("enabled",true);}
    static void setEnabled(AiStore store,String id,boolean on){
        JSONObject row=find(store,id);if(row==null)return;try{row.put("enabled",on);}catch(Exception e){return;}
        if(!save(store,row,on&&active(store)==null))return;
        if(!on&&id.equals(store.activeCustomId()))store.setActiveCustomId("");
    }
    static void pinLegacyAutomations(AiStore store){
        if(!store.ready())return;
        String id="custom".equals(store.provider())?store.activeCustomId():store.provider();
        JSONObject picked=resolve(store,id);boolean identified=picked!=null && ("custom".equals(picked.optString("provider"))||!picked.optString("key").isEmpty());
        JSONArray rows=store.automations(); boolean changed=false;
        for(int i=0;i<rows.length();i++){JSONObject row=rows.optJSONObject(i);if(row==null||row.has("providerId"))continue;
            try{row.put("providerId",identified?id:"");if(identified&&!row.has("model"))row.put("model",picked.optString("model"));changed=true;}catch(Exception ignored){}
        }
        if(changed)store.setAutomations(rows.toString());
    }
    static boolean validModel(String model){return model!=null && model.matches("[A-Za-z0-9][A-Za-z0-9._:/@-]{0,149}");}
    static String boundKey(String savedBase,String savedKey,String requestedBase,String typed){
        if(typed!=null&&!typed.isEmpty())return typed;
        String a=AiHttp.customBase(savedBase),b=AiHttp.customBase(requestedBase);
        return a!=null&&a.equals(b)?savedKey:"";
    }
    static boolean save(AiStore store, JSONObject provider, boolean makeActive) {
        JSONArray rows = all(store);
        JSONArray out = new JSONArray();
        boolean placed = false;
        String id = provider.optString("id", "");
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            if (id.equals(row.optString("id", ""))) { out.put(provider); placed = true; }
            else out.put(row);
        }
        if (!placed && out.length() < MAX_PROVIDERS) out.put(provider);
        if(!placed&&out.length()>=MAX_PROVIDERS&&findIn(out,id)==null)return false;
        return store.commitCustom(out.toString(),makeActive?id:null,provider.optString("model"));
    }

    private static JSONObject findIn(JSONArray entries,String id){for(int i=0;i<entries.length();i++){JSONObject x=entries.optJSONObject(i);if(x!=null&&id.equals(x.optString("id")))return x;}return null;}
    static void remove(AiStore store, String id) {
        JSONArray rows = all(store);
        JSONArray out = new JSONArray();
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null || id.equals(row.optString("id", ""))) continue;
            out.put(row);
        }
        store.setCustomProviders(out.toString());
        if (id.equals(store.activeCustomId())) store.setActiveCustomId(out.length() == 0 ? "" : "");
    }

    static synchronized void migrate(AiStore store){
        if(!store.ready()||store.migrationDone())return;
        if(!"[]".equals(store.customProvidersJson().trim())){store.markMigrated();return;}
        if(!"custom".equals(store.provider())){store.markMigrated();return;}
        String base=AiHttp.customBase(store.customBase()),model=store.model();
        if(base==null||!validModel(model))return;
        try {
            JSONObject p=fresh();p.put("base",base).put("key",store.legacyCustomKey()).put("model",model)
                .put("style",store.legacyCustomStyle()).put("models",new JSONArray().put(model)).put("name",label(p));
            if(save(store,p,true))store.markMigrated();
        }catch(Exception ignored){}
    }
    /** Everything an automation can choose: the three built-ins, then every custom profile. */
    static JSONArray catalog(AiStore store) {
        JSONArray out = new JSONArray();
        String[] ids = {"gemini", "openai", "openrouter"};
        String[] names = {"Gemini", "OpenAI", "OpenRouter"};
        String[][] builtInModels = {
            {"gemini-2.0-flash", "gemini-2.0-flash-lite", "gemini-1.5-flash", "gemini-1.5-pro"},
            {"gpt-4o-mini", "gpt-4o", "gpt-4.1-mini", "o4-mini"},
            {"google/gemini-2.0-flash-exp:free", "meta-llama/llama-3.3-70b-instruct:free",
             "mistralai/mistral-small-3.2-24b-instruct:free", "deepseek/deepseek-chat-v3-0324:free"},
        };
        for (int i = 0; i < ids.length; i++) {
            JSONObject row = new JSONObject();
            try {
                JSONArray models = new JSONArray();
                for (String model : builtInModels[i]) models.put(model);
                String saved=store.modelFor(ids[i]);if(AiHttp.validModel(ids[i],saved)&&!java.util.Arrays.asList(builtInModels[i]).contains(saved))models.put(saved);
                row.put("id", ids[i]).put("name", names[i]).put("kind", "builtin").put("offered",false).put("enabled",true)
                        .put("models", models).put("model", store.modelFor(ids[i]))
                        .put("style", "chat").put("configured",!store.key(ids[i]).isEmpty());
            } catch (Exception ignored) {}
            out.put(row);
        }
        JSONArray custom = all(store);
        for (int i = 0; i < custom.length(); i++) {
            JSONObject provider = custom.optJSONObject(i);
            if (provider == null) continue;
            JSONObject row = new JSONObject();
            try {
                JSONArray models = new JSONArray();
                for (String model : models(provider)) models.put(model);
                row.put("id", provider.optString("id", "")).put("name", label(provider)).put("kind", "custom").put("offered",enabled(provider)).put("enabled",enabled(provider))
                        .put("models", models).put("model", provider.optString("model", ""))
                        .put("style", provider.optString("style", "chat")).put("configured",AiHttp.customBase(provider.optString("base",""))!=null && validModel(provider.optString("model","")));
            } catch (Exception ignored) {}
            out.put(row);
        }
        return out;
    }

    static JSONObject resolve(AiStore store,String id){
        if(id==null||id.isEmpty())return null;
        try {
            if(AiHttp.allowedProvider(id))return new JSONObject().put("provider",id).put("key",store.key(id))
                    .put("base","").put("style","chat").put("enabled",true).put("model",store.modelFor(id));
            JSONObject p=find(store,id);if(p==null)return null;
            String base=AiHttp.customBase(p.optString("base",""));if(base==null)return null;
            return new JSONObject().put("provider","custom").put("key",p.optString("key",""))
                    .put("base",base).put("enabled",enabled(p)).put("style",p.optString("style","chat")).put("model",p.optString("model",""));
        }catch(Exception e){return null;}
    }
    static JSONObject fresh() {
        JSONObject out = new JSONObject();
        try {
            out.put("id", "cp-" + java.util.UUID.randomUUID().toString());
            out.put("name", "");
            out.put("base", "");
            out.put("key", "");
            out.put("style", "chat");
            out.put("models", new JSONArray());
            out.put("model", "");
        } catch (Exception ignored) {}
        return out;
    }

    static String[] models(JSONObject provider) {
        JSONArray rows = provider.optJSONArray("models");
        List<String> out = new ArrayList<>();
        for (int i = 0; rows != null && i < rows.length(); i++) {
            String id = rows.optString(i, "");
            if (!id.isEmpty() && !out.contains(id)) out.add(id);
        }
        return out.toArray(new String[0]);
    }

    static JSONArray withModel(JSONArray models, String add) {
        JSONArray out = new JSONArray();
        boolean seen = false;
        for (int i = 0; models != null && i < models.length(); i++) {
            String id = models.optString(i, "");
            if (id.isEmpty()) continue;
            if (id.equals(add)) seen = true;
            if (out.length() < MAX_MODELS) out.put(id);
        }
        if (!seen && !add.isEmpty() && out.length() < MAX_MODELS) out.put(add);
        return out;
    }

    /** The label the app shows: the name he gave it, or the host it points at. */
    static String label(JSONObject provider) {
        if (provider == null) return "";
        String name = provider.optString("name", "").trim();
        if (!name.isEmpty()) return name;
        String base = provider.optString("base", "");
        try { return new java.net.URL(base).getHost(); } catch (Exception bad) { return base; }
    }

    /**
     * The usual bases, offered as starting points rather than typed from memory. All HTTPS: a local runner on
     * localhost is deliberately not offered, because on a phone a PC-side runner is a LAN address and a
     * loopback exception would only add a way for a key to reach another app on his own device.
     */
    static final String[][] PRESETS = {
        // name, full base URL, default API style. The base is the root the client appends
        // /chat/completions (or /responses) to, so the version segment is part of it: not every provider
        // uses /v1, and the ones that do not are exactly the ones a "host plus /v1" preset gets wrong.
        // Read from the providers' own documentation on 15 November 2026. Endpoints move, and
        // "compatible" rarely means every endpoint, so this is a starting point and Test connection is the
        // real check. Alibaba Model Studio is not here: it needs a workspace id inside the host, so it is a
        // manual-entry case.
        {"Pollinations", "https://gen.pollinations.ai/v1", "chat"},
        {"OpenAI", "https://api.openai.com/v1", "chat"},
        {"OpenRouter", "https://openrouter.ai/api/v1", "chat"},
        {"DeepSeek", "https://api.deepseek.com", "chat"},
        {"Groq", "https://api.groq.com/openai/v1", "chat"},
        {"Together AI", "https://api.together.ai/v1", "chat"},
        {"Fireworks AI", "https://api.fireworks.ai/inference/v1", "chat"},
        {"Mistral AI", "https://api.mistral.ai/v1", "chat"},
        {"xAI", "https://api.x.ai/v1", "responses"},
        {"Google Gemini", "https://generativelanguage.googleapis.com/v1beta/openai/", "chat"},
        {"Z.ai (GLM)", "https://api.z.ai/api/paas/v4/", "chat"},
        {"DeepInfra", "https://api.deepinfra.com/v1/openai", "chat"},
        {"Anthropic", "https://api.anthropic.com/v1/", "chat"},
    };
}
