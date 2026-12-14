package com.indrajit.exammath;

import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * One question, generated and checked. This is the Java side of AiProviders.generateQuestion: same prompt,
 * same one retry that names the failure, same gate. Used by the background worker and by the WebView's
 * OpenAI path, so both go through one implementation.
 */
final class AiGeneration {
    static final class Outcome {
        final boolean ok;
        final JSONObject question;   // the stored entry, ready for AiStore.addQuestion
        final String error;          // nokey, model, key, limit, network, timeout, quality
        final JSONArray reasons;     // the gate's reasons from the last attempt, for the row
        Outcome(boolean ok, JSONObject question, String error, JSONArray reasons) {
            this.ok = ok; this.question = question; this.error = error; this.reasons = reasons;
        }
    }

    private AiGeneration() {}

    static Outcome run(AiStore store,AiBank bank,String chapter,String level,JSONArray anchors,boolean ordered,JSONArray aiQuestions,String providerId,String selectedModel) {
        if(providerId==null||providerId.isEmpty())return new Outcome(false,null,"provider-unassigned",new JSONArray());
        JSONObject picked=AiCustom.resolve(store,providerId);
        if(picked==null)return new Outcome(false,null,"provider-missing",new JSONArray());
        if(!picked.optBoolean("enabled",true))return new Outcome(false,null,"provider-off",new JSONArray());
        String provider=picked.optString("provider"),base=picked.optString("base"),style=picked.optString("style","chat"),key=picked.optString("key");
        String model=selectedModel==null||selectedModel.isEmpty()?picked.optString("model"):selectedModel;
        boolean custom="custom".equals(provider);
        if(!custom && key.isEmpty())return new Outcome(false,null,"nokey",new JSONArray());
        if(custom ? !AiCustom.validModel(model) : !AiHttp.validModel(provider,model))return new Outcome(false,null,"model",new JSONArray());
        Set<String> keys = bank == null ? null : bank.valueKeys(chapter, level, aiQuestions);
        String prompt = AiPrompt.prompt(chapter, level, anchors, ordered);
        JSONArray lastReasons = new JSONArray();
        String previous = "";
        for (int attempt = 1; attempt <= 2; attempt++) {
            String asked = attempt == 1 ? prompt : AiPrompt.retry(prompt, previous, lastReasons);
            String text;
            try {
                AiHttp.Reply reply;
                if(!custom)reply=AiHttp.generate(provider,model,key,asked);
                else {JSONObject body="responses".equals(style)?new JSONObject().put("model",model).put("input",asked):AiHttp.generateBody(provider,model,asked);reply=AiHttp.customGenerate(base,style,key,body.toString());}
                if (!reply.ok()) {
                    int status = reply.status;
                    return new Outcome(false, null,
                            status == 401 || status == 403 ? "key"
                                    : status == 429 ? "limit"
                                    : status == 404 ? "model" : "status " + status, lastReasons);
                }
                if(!key.isEmpty()&&reply.body.contains(key)) return new Outcome(false,null,"provider-error",lastReasons);
                text = "responses".equals(style)?AiHttp.responsesText(reply.json()):AiHttp.text(provider, reply.json());
            } catch (java.net.SocketTimeoutException slow) {
                return new Outcome(false, null, "timeout", lastReasons);
            } catch (Exception broken) {
                return new Outcome(false, null, "network", lastReasons);
            }
            JSONObject candidate = looseJson(text);
            if (candidate == null) {
                lastReasons = new JSONArray().put(reason("json","The reply was not JSON.","উত্তরটা JSON নয়।"));
                previous = text;
                continue;
            }
            JSONArray enOptions=candidate.optJSONArray("enOptions");
            if(enOptions==null || enOptions.length()!=4 || java.util.regex.Pattern.compile("[\u0980-\u09ff]").matcher(enOptions.toString()).find()){
                lastReasons=new JSONArray().put(reason("languages","English options must be in English.","ইংরেজি বিকল্প ইংরেজিতেই চাই।"));previous=text;continue;
            }
            AiGate.Result gate = AiGate.check(chapter, level,
                    candidate.optString("q", ""), candidate.optString("en", ""),
                    candidate.optString("solution", ""), candidate.optString("enSolution", ""),
                    AiBank.strings(candidate.optJSONArray("options")),
                    AiBank.strings(candidate.optJSONArray("enOptions")),
                    candidate.optInt("answer", candidate.optInt("answerIndex", -1)), keys);
            if (gate.ok) return new Outcome(true, entry(gate.question, candidate.optJSONArray("enOptions"),provider, model), "", new JSONArray());
            lastReasons = new JSONArray();
            for (AiGate.Reason reason : gate.reasons)
                lastReasons.put(reason(reason.rule,reason.en,reason.bn));
            previous = text;
        }
        return new Outcome(false, null, "quality", lastReasons);
    }

    private static JSONObject reason(String rule,String en,String bn) {
        JSONObject v=new JSONObject(); try{v.put("rule",rule).put("en",en).put("bn",bn);}catch(Exception ignored){} return v;
    }
    private static JSONObject entry(AiGate.Question q, JSONArray enOptions, String provider, String model) {
        JSONObject question = new JSONObject();
        try {
            question.put("q", q.q);
            question.put("en", new JSONArray().put(q.enStem).put(q.enSolution));
            question.put("solution", q.solution);
            question.put("options", new JSONArray().put(q.options[0]).put(q.options[1]).put(q.options[2]).put(q.options[3]));
            question.put("enOptions", enOptions);
            question.put("answer", q.answer);
            question.put("origin", "ai-generated");
            question.put("bilingual", true);
            question.put("pattern", "ai");
            JSONObject out = new JSONObject();
            String questionId=id(q.chapter,q.level,q.q);
            question.put("id",questionId).put("chapter",q.chapter).put("level",q.level);
            out.put("id", questionId);
            out.put("chapter", q.chapter);
            out.put("level", q.level);
            out.put("createdAt", System.currentTimeMillis());
            out.put("provider", provider);
            out.put("model", model);
            out.put("question", question);
            return out;
        } catch (Exception impossible) {
            return new JSONObject();
        }
    }

    static String id(String chapter, String level, String stem) {
        String slug = chapter.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-");
        if (slug.length() > 20) slug = slug.substring(0, 20);
        return "ai-" + slug + "-" + level.toLowerCase(Locale.ROOT) + "-"
                + Integer.toHexString(stem.hashCode()) + Long.toString(System.currentTimeMillis() % 1679616, 36);
    }

    /** The reply may arrive wrapped in a code fence or with a sentence around it. */
    static JSONObject looseJson(String text) {
        if (text == null) return null;
        String t = text.trim().replaceAll("^```(?:json)?", "").replaceAll("```$", "").trim();
        int start = t.indexOf('{'), end = t.lastIndexOf('}');
        if (start < 0 || end <= start) return null;
        try { return new JSONObject(t.substring(start, end + 1)); } catch (Exception bad) { return null; }
    }
}
