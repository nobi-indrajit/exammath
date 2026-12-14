package com.indrajit.exammath;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * One fire of one automation. It runs whether the app is open or not, makes the questions it was asked
 * for, and writes each one that passes the gate into that chapter and level's AI bucket.
 *
 * Failure handling, and it matters more than the happy path:
 * - A question that fails the gate is retried once inside AiGeneration and then recorded as a failure,
 *   with the gate's reason kept on the automation so he can see why it produced nothing.
 * - A fire with no key, no network or a provider error records that and stops. It does not loop, and it
 *   never returns Result.retry(): the next period is the retry, so a phone with no signal is not hammered.
 */
public final class AiWorker extends Worker {
    static final String INPUT_ID = "automationId";

    public AiWorker(@NonNull Context context, @NonNull WorkerParameters params) { super(context, params); }

    @NonNull @Override public Result doWork() {
        String id = getInputData().getString(INPUT_ID);
        if (id == null || id.isEmpty()) return Result.success();
        AiStore store = new AiStore(getApplicationContext());
        AiCustom.migrate(store);
        AiCustom.pinLegacyAutomations(store);
        JSONObject automation = store.automation(id);
        if (automation == null || !automation.optBoolean("enabled", true)) return Result.success();

        String chapter = automation.optString("chapter", "");
        String level = automation.optString("level", "");
        int count = Math.min(200,Math.max(1, automation.optInt("count", 1)));
        long now = System.currentTimeMillis();
        int intervalMinutes = Math.max(15, automation.optInt("intervalMinutes", 60));

        AiBank bank = new AiBank(getApplicationContext());
        JSONArray anchors = store.anchors(chapter, level);
        boolean ordered = anchors != null && anchors.length() > 0;
        if (!ordered) anchors = bank.lastAnchors(chapter, level, 5);

        int produced = automation.optInt("produced", 0);
        int failures = automation.optInt("failures", 0);
        String error = "";

        for (int i = 0; i < count && !isStopped(); i++) {
            JSONObject current=store.automation(id);
            if(current==null || !current.optBoolean("enabled",true)) return Result.success();
            AiGeneration.Outcome outcome = AiGeneration.run(store, bank, chapter, level, anchors, ordered, store.questions(),
                    current.optString("providerId",""),current.optString("model",""));
            if (outcome.ok) {
                if(isStopped() || store.automation(id)==null) return Result.success();
                store.addQuestion(outcome.question);
                produced++;
                // the next question in this same fire ramps from the one just added
                JSONObject anchor = new JSONObject();
                try {
                    JSONObject question = outcome.question.getJSONObject("question");
                    anchor.put("bn", question.optString("q", ""));
                    JSONArray en = question.optJSONArray("en");
                    anchor.put("en", en != null && en.length() > 0 ? en.optString(0, "") : "");
                    anchor.put("options", question.optJSONArray("options"));
                    anchor.put("answer", question.optInt("answer", -1));
                    JSONArray grown = new JSONArray();
                    for (int j = 0; j < anchors.length(); j++) grown.put(anchors.get(j));
                    grown.put(anchor);
                    JSONArray lastFive = new JSONArray();
                    for (int j = Math.max(0, grown.length() - 5); j < grown.length(); j++) lastFive.put(grown.get(j));
                    anchors = lastFive;
                    ordered = true;
                } catch (Exception ignored) {}
                continue;
            }
            failures++;
            JSONObject first = outcome.reasons.optJSONObject(0);
            error = "quality".equals(outcome.error)
                    ? "quality: " + (first == null ? "the question failed the check" : first.optString("en", ""))
                    : outcome.error;
            if (!"quality".equals(outcome.error)) break;   // no key, no network, provider error: stop this fire
        }

        try {
            automation.put("produced", produced);
            automation.put("failures", failures);
            automation.put("runs", automation.optInt("runs", 0) + 1);
            automation.put("lastRunAt", now);
            automation.put("nextRunAt", now + intervalMinutes * 60_000L);
            automation.put("lastError", error);
            if(!isStopped() && store.automation(id)!=null) store.putAutomation(automation);
        } catch (Exception ignored) {}
        return Result.success();
    }
}
