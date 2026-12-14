package com.indrajit.exammath;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The provider calls, made from Java so they work with the app closed and so the key never has to enter
 * the WebView. Straight to the provider: no server of ours in the middle, no logging, no analytics.
 * HTTPS only, and a redirect is refused rather than followed, so a key cannot be walked to another host.
 */
final class AiHttp {
    static final class Reply {
        final int status; final String body;
        Reply(int status, String body) { this.status = status; this.body = body; }
        boolean ok() { return status >= 200 && status < 300; }
        JSONObject json() { try { return new JSONObject(body); } catch (Exception e) { return new JSONObject(); } }
    }

    private AiHttp() {}

    static boolean allowedProvider(String provider) { return "gemini".equals(provider)||"openai".equals(provider)||"openrouter".equals(provider); }
    static boolean validModel(String provider,String model) {
        return allowedProvider(provider) && ("openrouter".equals(provider) ? model.matches("[A-Za-z0-9._-]{1,45}/[A-Za-z0-9._:-]{1,74}") : model.matches("[A-Za-z0-9._-]{1,120}"));
    }
    static Reply generate(String provider,String model,String key,String prompt) throws Exception {
        return post(generateUrl(provider,model,key),headers(provider,key),generateBody(provider,model,prompt).toString());
    }
    static String generateUrl(String provider, String model, String key) {
        if(!validModel(provider,model)) throw new IllegalArgumentException();
        if ("gemini".equals(provider))
            return "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
        if ("openrouter".equals(provider)) return "https://openrouter.ai/api/v1/chat/completions";
        return "https://api.openai.com/v1/chat/completions";
    }

    /** The path under the stored base for one API style. Nothing else is ever appended. */
    static String customPath(String style) {
        return "responses".equals(style) ? "/responses" : "/chat/completions";
    }

    /**
     * A real connection test: one tiny generation, because a working model list proves nothing about the
     * key, the URL and the model together. Returns null when a usable answer came back, or a sentence to show.
     */
    static String testConnection(String base, String style, String key, String model) {
        String root = customBase(base);
        if (root == null) return "That is not an HTTPS base URL.";
        if (model == null || model.trim().isEmpty()) return "Pick or type a model first.";
        try {
            JSONObject body = "responses".equals(style)
                    ? new JSONObject().put("model", model).put("input", "Reply with the single word: ok")
                    : new JSONObject().put("model", model).put("temperature", 0)
                        .put("messages", new JSONArray().put(new JSONObject().put("role", "user").put("content", "Reply with the single word: ok")));
            Reply reply = customGenerate(root,style,key,body.toString());
            if (reply.status == 401 || reply.status == 403) return keyHint(key, reply.status);
            if (reply.status == 404) return "That host has no " + customPath(style) + " route at that base URL.";
            if (!reply.ok()) return "That host answered " + reply.status + ".";
            String text = "responses".equals(style) ? responsesText(reply.json()) : text("custom", reply.json());
            if (text == null || text.trim().isEmpty()) {
                if ("responses".equals(style)) return "The host answered, but not in the Responses format. Try the chat completions style.";
                return "The host answered with an empty message. Check the model id.";
            }
            return null;
        } catch (java.net.SocketTimeoutException slow) {
            return "That host took too long to answer.";
        } catch (Exception broken) {
            return "Could not reach that host. Check the URL and the internet.";
        }
    }

    /**
     * The mistake he will actually make on Pollinations: a pk_ app key sent as an API key answers 401.
     * Say which key it wants rather than repeating the status.
     */
    static String keyHint(String key, int status) {
        if (key != null && key.startsWith("pk_"))
            return "That is a pk_ app key. This host wants a secret key that starts sk_ (enter.pollinations.ai), so it answered "
                    + status + ".";
        if (key == null || key.isEmpty())
            return "This host wants a key and none is saved (" + status + ").";
        return "That host refused the key (" + status + ").";
    }

    /**
     * The base URL he typed, normalised, or null. HTTPS only, a host is required, no query or fragment, and
     * the only paths this app ever appends are /models and /chat/completions or /responses. Nothing else about
     * the URL comes from the page, so a custom base cannot become a general fetch.
     */
    static String customBase(String base) {
        if (base == null) return null;
        String t = base.trim();
        while (t.endsWith("/")) t = t.substring(0, t.length() - 1);
        // A base pasted with the endpoint already on it is the mistake people make: strip it rather than
        // doubling the path into /chat/completions/chat/completions.
        for (String suffix : new String[]{"/chat/completions", "/responses", "/models"}) {
            if (t.toLowerCase(java.util.Locale.ROOT).endsWith(suffix)) {
                t = t.substring(0, t.length() - suffix.length());
                while (t.endsWith("/")) t = t.substring(0, t.length() - 1);
                break;
            }
        }
        if (t.isEmpty() || t.length() > 300) return null;
        try {
            java.net.URL url = new java.net.URL(t);
            // HTTPS only, with no exception. A loopback runner would be the one place a key could reach
            // another app on his own phone, and on a phone a PC-side runner is a LAN address anyway, so the
            // exception would buy nothing he asked for. A local runner, if he ever wants one, gets its own
            // deliberate path with its own warning.
            if (!"https".equalsIgnoreCase(url.getProtocol())) return null;
            if (url.getHost() == null || url.getHost().isEmpty()) return null;
            if (url.getQuery() != null || url.getRef() != null) return null;
            java.net.URI uri=new java.net.URI(t);
            if(uri.getUserInfo()!=null || uri.getHost()==null || uri.getPort()==0 || uri.getPort()>65535 || !uri.normalize().equals(uri)) return null;
            if(!t.matches("https://[A-Za-z0-9._~:/-]+") || url.getPath().contains("//"))return null;
            String host=uri.getHost().toLowerCase(java.util.Locale.ROOT);
            return "https://"+host+(uri.getPort()==-1||uri.getPort()==443?"":":"+uri.getPort())+url.getPath();
        } catch (Exception bad) {
            return null;
        }
    }

    static Reply customModels(String base,String key) throws Exception {
        return customRequest(base,"/models",key,null);
    }
    static Reply customGenerate(String base,String style,String key,String body) throws Exception {
        return customRequest(base,customPath(style),key,body);
    }
    private static Reply customRequest(String base,String route,String key,String body) throws Exception {
        String root=customBase(base);
        if(root==null || !("/models".equals(route)||"/responses".equals(route)||"/chat/completions".equals(route))) throw new IllegalArgumentException();
        return call(root+route,"/models".equals(route)?"GET":"POST",headers("custom",key),body==null?null:body.getBytes(StandardCharsets.UTF_8),true);
    }
    static String responsesText(JSONObject j) {
        String direct=j.optString("output_text",""); if(!direct.trim().isEmpty())return direct;
        StringBuilder t=new StringBuilder(); JSONArray output=j.optJSONArray("output");
        for(int i=0;output!=null&&i<output.length();i++){JSONObject item=output.optJSONObject(i);if(item==null||!"message".equals(item.optString("type")))continue; JSONArray c=item.optJSONArray("content");for(int k=0;c!=null&&k<c.length();k++){JSONObject part=c.optJSONObject(k);if(part!=null&&"output_text".equals(part.optString("type")))t.append(part.optString("text",""));}}
        return t.toString();
    }
    static JSONObject generateBody(String provider, String model, String prompt) throws Exception {
        if ("gemini".equals(provider)) {
            JSONArray parts = new JSONArray().put(new JSONObject().put("text", prompt));
            JSONObject content = new JSONObject().put("role", "user").put("parts", parts);
            return new JSONObject()
                    .put("contents", new JSONArray().put(content))
                    .put("generationConfig", new JSONObject().put("temperature", 0.95)
                            .put("responseMimeType", "application/json"));
        }
        JSONArray messages = new JSONArray()
                .put(new JSONObject().put("role", "system").put("content", AiPrompt.SYSTEM))
                .put(new JSONObject().put("role", "user").put("content", prompt));
        return new JSONObject().put("model", model).put("messages", messages)
                .put("response_format", new JSONObject().put("type", "json_object"))
                .put("temperature", 0.9);
    }

    /** The text of the model's reply, from whichever shape the provider uses. */
    static String text(String provider, JSONObject reply) {
        try {
            if ("gemini".equals(provider)) {
                JSONArray candidates = reply.optJSONArray("candidates");
                if (candidates == null || candidates.length() == 0) return "";
                JSONObject content = candidates.getJSONObject(0).optJSONObject("content");
                if (content == null) return "";
                JSONArray parts = content.optJSONArray("parts");
                StringBuilder out = new StringBuilder();
                for (int i = 0; parts != null && i < parts.length(); i++)
                    out.append(parts.getJSONObject(i).optString("text", ""));
                return out.toString();
            }
            JSONArray choices = reply.optJSONArray("choices");
            if (choices == null || choices.length() == 0) return "";
            return choices.getJSONObject(0).optJSONObject("message") == null ? ""
                    : choices.getJSONObject(0).getJSONObject("message").optString("content", "");
        } catch (Exception bad) {
            return "";
        }
    }

    /** The headers for one provider. The key goes in here and nowhere else. */
    static JSONObject headers(String provider, String key) throws Exception {
        JSONObject headers = new JSONObject().put("Content-Type", "application/json");
        if ("gemini".equals(provider)) headers.put("x-goog-api-key",key);
        else if(!key.isEmpty()) {
            headers.put("Authorization", "Bearer " + key);
            if ("openrouter".equals(provider)) {
                headers.put("HTTP-Referer", "https://files.instinct.com");
                headers.put("X-Title", "Ankapath");
            }
        }
        return headers;
    }

    static Reply post(String url, JSONObject headers, String body) throws Exception {
        return call(url, "POST", headers, body == null ? null : body.getBytes(StandardCharsets.UTF_8),false);
    }

    private static Reply call(String url, String method, JSONObject headers, byte[] body,boolean custom) throws Exception {
        URL endpoint=new URL(url); String host=endpoint.getHost();
        if(!"https".equals(endpoint.getProtocol())||endpoint.getUserInfo()!=null||(!custom&&(!"POST".equals(method)||endpoint.getPort()!=-1||!("generativelanguage.googleapis.com".equals(host)||"api.openai.com".equals(host)||"openrouter.ai".equals(host))))) throw new IllegalArgumentException();
        HttpsURLConnection connection = (HttpsURLConnection) endpoint.openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(60000);
            connection.setRequestMethod(method);
            connection.setRequestProperty("Accept", "application/json");
            for (java.util.Iterator<String> it = headers.keys(); it.hasNext(); ) {
                String name = it.next();
                connection.setRequestProperty(name, headers.optString(name, ""));
            }
            if (body != null) {
                connection.setDoOutput(true);
                connection.setFixedLengthStreamingMode(body.length);
                try (OutputStream out = connection.getOutputStream()) { out.write(body); }
            }
            int status = connection.getResponseCode();
            if (status < 200 || status >= 300) return new Reply(status, "");
            InputStream stream = connection.getInputStream();
            String text = stream == null ? "" : read(stream);
            return new Reply(status, text);
        } finally {
            connection.disconnect();
        }
    }

    private static String read(InputStream in) throws Exception {
        try (InputStream source = in; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int n;
            while ((n = source.read(buffer)) > 0) { if(out.size()+n>1_000_000) throw new java.io.IOException(); out.write(buffer, 0, n); }
            return out.toString("UTF-8");
        }
    }
}
