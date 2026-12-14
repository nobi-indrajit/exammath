package com.indrajit.exammath;

import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/** The bundled bank, read once from the app's assets, so a background fire has the level it writes into. */
final class AiBank {
    private final JSONArray rows;

    AiBank(Context context) {
        JSONArray loaded = new JSONArray();
        try (InputStream in = context.getAssets().open("app/practice.json")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int n;
            while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
            loaded = new JSONArray(out.toString("UTF-8"));
        } catch (Exception missing) {
            loaded = new JSONArray();
        }
        rows = loaded;
    }

    int size() { return rows.length(); }

    private List<JSONObject> levelRows(String chapter, String level) {
        List<JSONObject> out = new ArrayList<>();
        for (int i = 0; i < rows.length(); i++) {
            JSONObject row = rows.optJSONObject(i);
            if (row == null) continue;
            if (!chapter.equals(row.optString("chapter"))) continue;
            if (!level.equals(row.optString("level"))) continue;
            out.add(row);
        }
        return out;
    }

    /**
     * The last questions of a level in the bank's file order. The app's own ramp order is measured by the
     * web build and cached through the bridge; this is the fallback for a level the app has never opened,
     * and the caller says so in the prompt rather than pretending it knows the order.
     */
    JSONArray lastAnchors(String chapter, String level, int count) {
        List<JSONObject> level1 = levelRows(chapter, level);
        JSONArray out = new JSONArray();
        int from = Math.max(0, level1.size() - count);
        for (int i = from; i < level1.size(); i++) out.put(anchor(level1.get(i)));
        return out;
    }

    static JSONObject anchor(JSONObject row) {
        JSONObject out = new JSONObject();
        try {
            JSONArray en = row.optJSONArray("en");
            out.put("bn", row.optString("q", ""));
            out.put("en", en != null && en.length() > 0 ? en.optString(0, "") : row.optString("q", ""));
            out.put("options", row.optJSONArray("options") == null ? new JSONArray() : row.optJSONArray("options"));
            out.put("answer", row.optInt("answer", -1));
        } catch (Exception ignored) {}
        return out;
    }

    /** Every value set already used in this chapter and level, so the same four values are not asked twice. */
    Set<String> valueKeys(String chapter, String level, JSONArray aiQuestions) {
        Set<String> keys = new HashSet<>();
        for (JSONObject row : levelRows(chapter, level)) {
            String key = AiGate.valueKey(strings(row.optJSONArray("options")), row.optInt("answer", -1));
            if (!key.isEmpty()) keys.add(key);
        }
        for (int i = 0; aiQuestions != null && i < aiQuestions.length(); i++) {
            JSONObject entry = aiQuestions.optJSONObject(i);
            if (entry == null || !chapter.equals(entry.optString("chapter"))) continue;
            if (!level.equals(entry.optString("level"))) continue;
            JSONObject question = entry.optJSONObject("question");
            if (question == null) continue;
            String key = AiGate.valueKey(strings(question.optJSONArray("options")), question.optInt("answer", -1));
            if (!key.isEmpty()) keys.add(key);
        }
        return keys;
    }

    static String[] strings(JSONArray array) {
        if (array == null) return new String[0];
        String[] out = new String[array.length()];
        for (int i = 0; i < array.length(); i++) out[i] = array.optString(i, "");
        return out;
    }
}
