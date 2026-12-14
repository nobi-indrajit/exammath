package com.indrajit.exammath;

import android.content.Context;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.WorkInfo;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Keeps WorkManager in step with the automation list: one uniquely named periodic request per automation,
 * a network constraint, and the enabled flag as the on/off switch. It survives the app being closed and
 * the phone being restarted, because WorkManager persists its queue.
 *
 * Two honest limits, which the screen says in one line rather than hiding:
 * - Android will not repeat periodic work faster than every 15 minutes, so the interval is floored there.
 * - Periodic work is inexact: the system may run a fire late under battery pressure. The next-run time is
 *   an estimate. No exact alarm is added, because forcing the timing is what gets an app killed.
 */
final class AiScheduler {
    static final int MIN_MINUTES = 15;
    private static final String PREFIX = "ai-auto-";

    private AiScheduler() {}

    static String nameFor(String automationId) { return PREFIX + automationId; }

    /** Reconcile the whole list, and cancel anything that is no longer in it. */
    static void sync(Context context, JSONArray automations) {
        WorkManager work = WorkManager.getInstance(context);
        Set<String> keep = new HashSet<>();
        for (int i = 0; automations != null && i < automations.length(); i++) {
            JSONObject a = automations.optJSONObject(i);
            if (a == null) continue;
            String id = a.optString("id", "");
            if (id.isEmpty()) continue;
            String name = nameFor(id);
            if (!a.optBoolean("enabled", true)) {
                work.cancelUniqueWork(name);
                continue;
            }
            keep.add(name);
            int minutes = Math.max(MIN_MINUTES, a.optInt("intervalMinutes", 60));
            PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(AiWorker.class, minutes, TimeUnit.MINUTES)
                    .setInitialDelay(minutes,TimeUnit.MINUTES)
                    .setInputData(new androidx.work.Data.Builder().putString(AiWorker.INPUT_ID, id).build())
                    .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                    .addTag("ai-automation").addTag(name)
                    .build();
            // UPDATE keeps the existing schedule and swaps the definition, so an edit does not restart the
            // clock every time the app opens; a changed interval replaces the work outright.
            work.enqueueUniquePeriodicWork(name, ExistingPeriodicWorkPolicy.UPDATE, request);
        }
        for (String name : scheduled(context)) if (!keep.contains(name)) work.cancelUniqueWork(name);
    }

    private static Set<String> scheduled(Context context) {
        Set<String> names = new HashSet<>();
        try {
            for (WorkInfo info : WorkManager.getInstance(context).getWorkInfosByTag("ai-automation").get()) {
                if (info.getState() == WorkInfo.State.CANCELLED || info.getState() == WorkInfo.State.FAILED) continue;
                names.add(info.getTags().stream().filter(t -> t.startsWith(PREFIX)).findFirst().orElse(""));
            }
        } catch (Exception ignored) {}
        names.remove("");
        return names;
    }

    /** Run one automation now, for the button in the editor. */
    static void runNow(Context context, String automationId) {
        WorkManager.getInstance(context).enqueue(
                new androidx.work.OneTimeWorkRequest.Builder(AiWorker.class)
                        .setInputData(new androidx.work.Data.Builder().putString(AiWorker.INPUT_ID, automationId).build())
                        .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                        .build());
    }
}
