package com.indrajit.exammath;

import android.webkit.WebView;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The shell's side of the AI bridge. It follows the app's own pattern rather than inventing one: the page
 * logs a command from main.js, the shell reads the value the page put on a window variable, and the shell
 * answers by setting window.atlasAiState / window.atlasAiResult and dispatching an event. The same shape as
 * ATLAS_DRIVE and ATLAS_BACKUP_FILE.
 *
 * The key never crosses into the page in either direction except when he types a new one: it is written
 * straight into EncryptedSharedPreferences and read only by Java. Nothing here logs it.
 */
final class AiBridge {
    private static final String SOURCE_SUFFIX = "/app/main.js";
    private final MainActivity activity;
    private final WebView browser;
    private final AiStore store;
    private final AiBank bank;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    AiBridge(MainActivity activity, WebView browser, AiStore store, AiBank bank) {
        this.activity = activity; this.browser = browser; this.store = store; this.bank = bank;
        AiCustom.migrate(store);
        AiCustom.pinLegacyAutomations(store);
    }

    void close() { worker.shutdownNow(); }

    /** @return true when the message was ours and the shell has handled it. */
    boolean handle(String source, String text) {
        if (source == null || !source.endsWith(SOURCE_SUFFIX)) return false;
        if (!text.startsWith("ATLAS_AI:")) return false;
        String command = text.substring("ATLAS_AI:".length());
        if ("STATE".equals(command) || "STATUS".equals(command)) { pushState(); return true; }
        if ("SAVE_QUESTIONS".equals(command)) { read("window.atlasAiQuestions", this::saveQuestions); return true; }
        if ("ADD_QUESTION".equals(command)) { read("window.atlasAiQuestion", this::addQuestion); return true; }
        if ("SAVE_AUTOMATIONS".equals(command)) { read("window.atlasAiAutomations", this::saveAutomations); return true; }
        if ("SET_ANCHORS".equals(command)) { read("window.atlasAiAnchors", this::saveAnchors); return true; }
        if (command.startsWith("REMOVE_QUESTION:")) {
            String id = command.substring("REMOVE_QUESTION:".length());
            if (id.matches("[A-Za-z0-9_-]{1,80}")) store.removeQuestion(id);
            pushQuestions();
            return true;
        }
        if ("GENERATE".equals(command)) { read("window.atlasAiRequest", this::request); return true; }
        if ("RUN_NOW".equals(command)) { read("window.atlasAiRunNow", this::runNow); return true; }
        if ("OPEN_SETTINGS".equals(command)) { activity.startActivity(new android.content.Intent(activity, AiSettingsActivity.class)); return true; }
        return true;
    }

    // ---- reading what the page left behind ----

    private void read(String expression, Receiver then) {
        browser.evaluateJavascript("(function(){var v=" + expression + ";try{delete " + expression + ";}catch(e){}return v||null;})()", quoted -> {
            if (quoted == null || "null".equals(quoted)) return;
            String value = unquote(quoted);
            if (value != null && !value.isEmpty()) then.receive(value);
        });
    }

    private interface Receiver { void receive(String value); }

    /** evaluateJavascript returns a JSON string literal, which is not always a JSON string of the value. */
    private static String unquote(String quoted) {
        try {
            if (quoted.startsWith("\"") && quoted.endsWith("\"")) return new JSONArray("[" + quoted + "]").optString(0, "");
            return quoted;
        } catch (Exception bad) {
            return null;
        }
    }

    // ---- commands ----

    private void saveQuestions(String json) {
        try { store.setQuestions(json); } catch (Exception ignored) {}
        pushQuestions();
    }

    private void addQuestion(String json) {
        try { store.addQuestion(new JSONObject(json)); } catch (Exception ignored) {}
        pushQuestions();
    }

    private void saveAutomations(String json) {
        try {
            JSONArray rows = new JSONArray(json);
            store.setAutomations(json);
            worker.execute(() -> AiScheduler.sync(activity,rows));
        } catch (Exception ignored) {}
        pushState();
    }

    private void saveAnchors(String json) {
        try {
            JSONObject payload = new JSONObject(json);
            String chapter = payload.optString("chapter", "");
            String level = payload.optString("level", "");
            JSONArray anchors = payload.optJSONArray("anchors");
            if (chapter.isEmpty() || level.isEmpty() || anchors == null) return;
            store.setAnchors(chapter, level, anchors);
        } catch (Exception ignored) {}
    }

    private void runNow(String id) {
        if (id.matches("[A-Za-z0-9_-]{1,80}")) AiScheduler.runNow(activity, id);
    }

    /**
     * ATLAS_AI:GENERATE. The page leaves {id, provider, model, body} on window.atlasAiRequest, where body is
     * the provider's own request object. Java builds the fixed URL for one of three hosts, adds the key from
     * encrypted storage, posts, and answers {id, status, body} or {id, error}. An unknown provider answers
     * {id, error:"provider-not-allowed"} with no network call.
     * No key, no header and no URL crosses into the page. Redirects are refused in AiHttp.
     */
    private void request(String json) {
        JSONObject payload;
        try { payload = new JSONObject(json); } catch (Exception bad) { return; }
        final String id = payload.optString("id", "");
        final String provider = payload.optString("provider", store.provider());
        final String model = payload.optString("model", store.model());
        if(!id.matches("[A-Za-z0-9_-]{1,80}"))return;
        final Object rawBody = payload.opt("body");
        final String body = rawBody == null ? "" : (rawBody instanceof String ? (String) rawBody : rawBody.toString());
        worker.execute(() -> {
            JSONObject result = new JSONObject();
            try {
                result.put("id", id);
                JSONObject active="custom".equals(provider)?activeCustom():null;
                String key=active==null?store.key(provider):active.optString("key","");
                if ((!AiHttp.allowedProvider(provider)&&!"custom".equals(provider)) || ("custom".equals(provider)&&active==null)||!provider.equals(store.provider())) {
                    result.put("error", "provider-not-allowed");
                } else if(active==null&&key.isEmpty()) {
                    result.put("error", "nokey");
                } else if(active==null ? !AiHttp.validModel(provider,model)||!model.equals(store.model()) : !AiCustom.validModel(model)||!model.equals(active.optString("model"))) {
                    result.put("error", "model");
                } else if (body.isEmpty() || body.length() > 200_000) {
                    result.put("error", "body");
                } else {
                    JSONObject requestBody=new JSONObject(body);
                    if(!"gemini".equals(provider))requestBody.put("model",model);
                    AiHttp.Reply reply = active==null ? AiHttp.post(AiHttp.generateUrl(provider,model,key),AiHttp.headers(provider,key),requestBody.toString()) : AiHttp.customGenerate(active.optString("base"),active.optString("style"),key,requestBody.toString());
                    if (!reply.ok()) result.put("error", reply.status==429 ? "rate-limited" : reply.status==401 || reply.status==403 ? "key-invalid" : reply.status==404 ? "model" : "provider-error");
                    else if(!key.isEmpty()&&reply.body.contains(key)) result.put("error","provider-error");
                    else result.put("status", reply.status).put("body", reply.body);
                }
            } catch (java.net.SocketTimeoutException slow) {
                try { result.put("error", "timeout"); } catch (Exception ignored) {}
            } catch (Exception broken) {
                try { result.put("error", "network-error"); } catch (Exception ignored) {}
            }
            deliver("window.atlasAiResult=" + result + ";window.dispatchEvent(new Event('atlas-ai-result'));");
        });
    }

    private JSONObject activeCustom() {
        JSONObject active = AiCustom.active(store);
        if (!AiCustom.enabled(active)) return null;
        return AiHttp.customBase(active.optString("base", "")) == null ? null : active;
    }

    // ---- pushing state back into the page ----

    void pushState() {
        JSONObject state = store.choice();
        try {
            JSONObject active = "custom".equals(store.provider())?activeCustom():null;
            state.put("providers",AiCustom.catalog(store));
            state.put("activeProviderId",active==null?store.provider():active.optString("id",""));
            state.put("customName", active == null ? "" : AiCustom.label(active));
            state.put("customStyle", active == null ? "chat" : active.optString("style", "chat"));
            state.put("hasKey", active != null ? AiCustom.validModel(active.optString("model","")) : store.hasKey());
            state.put("questions", store.questions());
            state.put("automations", store.automations());
        } catch (Exception ignored) {}
        deliver("window.atlasAiState=" + state + ";window.dispatchEvent(new Event('atlas-ai-state'));");
    }

    private void pushQuestions() {
        deliver("window.atlasAiQuestionsOut=" + store.questions() + ";window.dispatchEvent(new Event('atlas-ai-questions'));");
    }

    private void deliver(String script) {
        activity.runOnUiThread(() -> {
            if (!worker.isShutdown() && "https://appassets.androidplatform.net/app/index.html".equals(browser.getUrl())) browser.evaluateJavascript(script.replace("\u2028","\\u2028").replace("\u2029","\\u2029"), null);
        });
    }
}
