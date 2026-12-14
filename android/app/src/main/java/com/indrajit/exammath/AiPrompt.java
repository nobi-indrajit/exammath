package com.indrajit.exammath;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The prompt. It is the same wording the web build sends (AiProviders.ts): the app has one idea of how a
 * question is asked for, and the background worker must not have a second one.
 *
 * The important part is the anchors. A level ramps: its first question is the easiest and its last is the
 * hardest, and a new question is appended at the end. So the request carries the last few questions of
 * that level, bank first and then the AI ones already added, and asks for one more at the same level,
 * slightly harder than the last of them. Without the AI ones in the sample the ramp would restart from
 * the bank's last question every time, and every generated question would be equally hard for ever.
 */
final class AiPrompt {
    static final String SYSTEM = "You write single maths multiple-choice questions for a Bengali exam-practice app "
            + "used by WBPSC Clerkship and RRB aspirants. You reply with one JSON object and nothing else.";

    static final String SCHEMA = "{\"q\":\"Bengali question\",\"en\":\"the same question in English\","
            + "\"solution\":\"Bengali solution with the working\",\"enSolution\":\"English solution with the working\","
            + "\"options\":[\"a\",\"b\",\"c\",\"d\"],\"enOptions\":[\"a\",\"b\",\"c\",\"d\"],\"answer\":0}";

    private static final String[][] LEVELS = {
        {"Beginner", "the easiest level: one step, whole numbers, no trick wording"},
        {"Easy", "easy: one or two steps, small whole numbers"},
        {"Medium", "medium: two or three steps, one of them needs care"},
        {"Hard", "hard: three or more steps, or a percentage or ratio applied twice"},
        {"Expert", "expert: the hardest level in the chapter, several steps and a trap in the wording"},
    };

    private AiPrompt() {}

    private static String levelNote(String level) {
        for (String[] row : LEVELS) if (row[0].equals(level)) return row[1];
        return "same difficulty as the level he is in";
    }

    /**
     * @param anchors the last questions of this level in the order he meets them, each with q, en,
     *                options and answer. May be shorter than five, may be empty.
     * @param ordered false when the anchors came from the bank in file order because the app has never
     *                opened this level, so the prompt says so instead of claiming an order it does not know.
     */
    static String prompt(String chapter, String level, JSONArray anchors, boolean ordered) {
        StringBuilder anchorsBlock = new StringBuilder();
        int count = anchors == null ? 0 : anchors.length();
        if (count > 0) {
            anchorsBlock.append("The last ").append(count).append(count == 1 ? " question" : " questions")
                    .append(" of this level");
            anchorsBlock.append(ordered
                    ? ", in the order he meets them. A level ramps: the first question is the easiest and the last is the hardest.\n"
                    : ", as they are stored in the bank. The app has not opened this level yet, so the order here is the bank's file order, not a measured ramp.\n");
            for (int i = 0; i < count; i++) {
                JSONObject a = anchors.optJSONObject(i);
                if (a == null) continue;
                anchorsBlock.append(i + 1).append(". Bengali: ").append(a.optString("bn", "")).append('\n');
                anchorsBlock.append("   English: ").append(a.optString("en", "")).append('\n');
                JSONArray options = a.optJSONArray("options");
                StringBuilder joined = new StringBuilder();
                for (int j = 0; options != null && j < options.length(); j++) {
                    if (joined.length() > 0) joined.append(" | ");
                    joined.append(options.optString(j, ""));
                }
                anchorsBlock.append("   Options: ").append(joined).append('\n');
                int answer = a.optInt("answer", -1);
                if (options != null && answer >= 0 && answer < options.length())
                    anchorsBlock.append("   Answer: ").append(options.optString(answer, "")).append('\n');
            }
            if (count < 5)
                anchorsBlock.append("\nThis level has only ").append(count)
                        .append(count == 1 ? " question" : " questions")
                        .append(" so far, so these are the whole guide to its difficulty.");
        } else {
            anchorsBlock.append("This level has no questions yet, so there is nothing to copy the difficulty from: "
                    + "write an easy first question for the level.");
        }
        return "Chapter: " + chapter + "\n"
                + "Level: " + level + " (" + levelNote(level) + ")\n\n"
                + anchorsBlock + "\n\n"
                + "Write ONE new question of this chapter at this level, to be placed after the last question above. "
                + "Not a copy of any of them: a new problem with new numbers.\n"
                + "It must be slightly harder than the last question above, because it comes next in the ramp, and it "
                + "must still be inside this level: not a jump to the next level, and not a reset to the easy end.\n\n"
                + "Rules, every one of them mandatory:\n"
                + "- The same question in Bengali (\"q\") and in English (\"en\"), with the same numbers and the same meaning.\n"
                + "- A solution in Bengali (\"solution\") and in English (\"enSolution\"), showing the working and using only "
                + "numbers that appear in the question.\n"
                + "- Exactly four options. Each option is a plain number written as a string: digits, an optional decimal "
                + "point, an optional leading minus sign. No units, no currency signs, no percent signs, no fractions, no "
                + "expressions, no words.\n"
                + "- The four option values must all be different.\n"
                + "- \"answer\" is the position of the correct option in the list: 0, 1, 2 or 3.\n"
                + "- The three wrong options must come from believable mistakes (a wrong operation, a missed step, a "
                + "rounded result), not from random numbers.\n"
                + "- Two wrong options must never be the same distance from the correct answer.\n"
                + "- The correct answer must not be the middle value of any three options that are evenly spaced.\n"
                + "- Do not always put the answer in the same position.\n\n"
                + "Reply with JSON only, in this shape:\n" + SCHEMA;
    }

    /** The second attempt, naming exactly what the gate refused. */
    static String retry(String prompt, String previous, JSONArray reasons) {
        StringBuilder why = new StringBuilder();
        for (int i = 0; reasons != null && i < reasons.length(); i++) {
            JSONObject reason = reasons.optJSONObject(i);
            if (reason == null) continue;
            why.append("- ").append(reason.optString("en", reason.optString("rule", ""))).append('\n');
        }
        String trimmed = previous == null ? "" : previous;
        if (trimmed.length() > 1500) trimmed = trimmed.substring(0, 1500);
        return prompt + "\n\nYour previous question was rejected by the app's quality check:\n" + why
                + "\nThat question was:\n" + trimmed
                + "\n\nWrite the question again, fixing exactly those problems, and keep every other rule. JSON only.";
    }
}
