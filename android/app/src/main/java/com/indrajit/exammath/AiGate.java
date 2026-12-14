package com.indrajit.exammath;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The quality gate every AI question passes before it is stored. This is the same set of rules the
 * web build applies in AiGate.ts, ported so a background worker can enforce them with the app closed.
 * Both ports are pinned to the bank's own gate archive (distinctgate, rungate, keygate) by a test that
 * runs them over every question in the bundled bank and compares verdicts.
 *
 * Rules: four distinct option values; the answer printed among them exactly once; the answer never the
 * middle term of three options in arithmetic progression (the same statement as no two wrong options
 * equidistant from the answer); an option that cannot be the quantity at all; both languages carrying
 * the same values in the same slots and the same numbers in the stem; and not already in the level.
 */
public final class AiGate {

    public static final class Reason {
        public final String rule, en, bn;
        Reason(String rule, String en, String bn) { this.rule = rule; this.en = en; this.bn = bn; }
        @Override public String toString() { return rule + ": " + en; }
    }

    public static final class Question {
        public final String chapter, level, q, enStem, enSolution, solution;
        public final String[] options;
        public final int answer;
        Question(String chapter, String level, String q, String enStem, String enSolution, String solution, String[] options, int answer) {
            this.chapter = chapter; this.level = level; this.q = q; this.enStem = enStem;
            this.enSolution = enSolution; this.solution = solution; this.options = options; this.answer = answer;
        }
    }

    public static final class Result {
        public final boolean ok;
        public final List<Reason> reasons;
        public final Question question;
        Result(boolean ok, List<Reason> reasons, Question question) {
            this.ok = ok; this.reasons = Collections.unmodifiableList(reasons); this.question = question;
        }
        public String firstReason() { return reasons.isEmpty() ? "" : reasons.get(0).en; }
    }

    private AiGate() {}

    public static Result check(String chapter, String level, String bn, String en, String solution,
                               String enSolution, String[] options, String[] enOptions, int answer,
                               Set<String> bankKeys) {
        List<Reason> reasons = new ArrayList<Reason>();
        String b = trim(bn), e = trim(en), s = trim(solution), es = trim(enSolution);
        String[] opts = options == null ? new String[0] : options;
        String[] enOpts = enOptions == null || enOptions.length == 0 ? opts : enOptions;

        if (b.isEmpty() || e.isEmpty() || s.isEmpty() || es.isEmpty() || opts.length != 4
                || answer < 0 || answer > 3) {
            reasons.add(new Reason("shape",
                    "The AI reply was not a complete question: both languages, a solution in each, four options and an answer position are required.",
                    "AI-এর উত্তরটা পূর্ণ প্রশ্ন নয়: দুই ভাষায় প্রশ্ন ও সমাধান, চারটি অপশন আর উত্তর কোন জায়গায় — সব দরকার।"));
            return new Result(false, reasons, null);
        }
        if (b.length() < 8 || e.length() < 8) {
            reasons.add(new Reason("shape",
                    "One language version of the question was too short to be a question.",
                    "প্রশ্নের একটা ভাষার লেখা এত ছোট যে সেটা প্রশ্নই নয়।"));
        }

        Double[] values = new Double[4];
        List<String> unread = new ArrayList<String>();
        for (int i = 0; i < 4; i++) {
            values[i] = value(opts[i]);
            if (values[i] == null) unread.add(opts[i]);
        }
        if (!unread.isEmpty()) {
            reasons.add(new Reason("readable",
                    "These options are not plain numbers, so their values cannot be checked: " + join(unread) + ".",
                    "এই অপশনগুলো সাধারণ সংখ্যা নয়, তাই মান যাচাই করা যায় না: " + join(unread) + "।"));
        }

        if (reasons.isEmpty()) {
            double answerValue = values[answer];

            boolean dup = false;
            for (int i = 0; i < 4 && !dup; i++)
                for (int j = i + 1; j < 4; j++)
                    if (sameValue(opts[i], opts[j])) { dup = true; break; }
            if (dup) {
                reasons.add(new Reason("distinct",
                        "Two of the four options are the same value, so the question has three choices, not four.",
                        "চারটি অপশনের মধ্যে দুটির মান এক, তাই প্রশ্নে চারটি নয় তিনটে বাছাই আছে।"));
            } else {
                int printed = 0;
                for (int i = 0; i < 4; i++) if (sameValue(opts[i], opts[answer])) printed++;
                if (printed != 1) {
                    reasons.add(new Reason("answer-once",
                            "The answer value is not printed among the options exactly once.",
                            "উত্তর যে মান, সেটা অপশনে ঠিক একবার নেই।"));
                }
                // the answer must never be the middle term of three options in arithmetic progression
                outer:
                for (int i = 0; i < 4; i++)
                    for (int j = i + 1; j < 4; j++)
                        for (int k = j + 1; k < 4; k++) {
                            double[] three = {values[i], values[j], values[k]};
                            java.util.Arrays.sort(three);
                            double mid = three[1];
                            if (Math.abs(three[0] + three[2] - 2 * mid) > 1e-9) continue;
                            if (Math.abs(answerValue - mid) < 1e-9 && (answer == i || answer == j || answer == k)) {
                                reasons.add(new Reason("run",
                                        "Two wrong options are the same distance from the answer (" + fmt(three) + "), so the middle value gives the answer away without any working.",
                                        "উত্তর থেকে দুইটা ভুল অপশন সমান দূরত্বে (" + fmt(three) + "), তাই হিসাব না করেই মাঝের মানটা ধরে ফেলা যায়।"));
                                break outer;
                            }
                        }
            }

            Impossible imp = impossible(b, e, values);
            if (imp != null) {
                reasons.add(new Reason("impossible",
                        "The option " + trimNumber(imp.value) + " can never be right here: " + imp.en + ", so a student can strike it without computing anything.",
                        "অপশন " + trimNumber(imp.value) + " এখানে কখনও উত্তর হতে পারে না: " + imp.bn + ", তাই হিসাব না করেই সেটা বাদ দেওয়া যায়।"));
            }

            if (enOpts.length == 4) {
                boolean mismatch = false;
                for (int i = 0; i < 4; i++) {
                    Double v = value(enOpts[i]);
                    if (v == null || Math.abs(v - values[i]) > 1e-9) { mismatch = true; break; }
                }
                if (mismatch) {
                    reasons.add(new Reason("languages",
                            "The English options do not carry the same values in the same slots as the Bengali ones.",
                            "ইংরেজি অপশনে বাংলা অপশনের মতো একই জায়গায় একই মান নেই।"));
                }
            } else {
                reasons.add(new Reason("languages",
                        "The two languages did not come back with four options each.",
                        "দুই ভাষায় চারটি করে অপশন আসেনি।"));
            }

            double[] bnNums = stemNumbers(b), enNums = stemNumbers(e);
            if (bnNums.length > 0 && !sameMultiset(bnNums, enNums)) {
                reasons.add(new Reason("languages",
                        "The Bengali and English versions of the question do not use the same numbers, so they are not the same question.",
                        "বাংলা আর ইংরেজি প্রশ্নে একই সংখ্যা নেই, তাই দুটো এক প্রশ্ন নয়।"));
            }
            if (b.replaceAll("\\s+", "").equals(e.replaceAll("\\s+", ""))) {
                reasons.add(new Reason("languages",
                        "The English version is the Bengali text, not an English question.",
                        "ইংরেজি জায়গায় বাংলা লেখাই আছে, ইংরেজি প্রশ্ন নেই।"));
            }

            if (bankKeys != null && bankKeys.contains(valueKey(opts, answer))) {
                reasons.add(new Reason("duplicate",
                        "This level already has a question with exactly these four values and this answer.",
                        "এই স্তরে ঠিক এই চারটি মান আর এই উত্তর দিয়েই আগেই একটা প্রশ্ন আছে।"));
            }
        }

        if (!reasons.isEmpty()) return new Result(false, reasons, null);
        return new Result(true, reasons, new Question(chapter, level, b, e, es, s, opts, answer));
    }

    // ---- the value parser, ported from the bank's gates/values.py through AiValue.ts ----

    private static final String[] UNITS = {
        "sq cm","sq m","sq km","square cm","square metres","square meters","cubic cm","cubic metres",
        "cubic meters","km/h","kmph","m/s","cm/s","cm","mm","km","m","kg","g","mg","ml","litres",
        "litre","liters","liter","l","hours","hour","hrs","hr","h","minutes","minute","mins","min",
        "seconds","second","secs","sec","days","day","years","year","months","month","degrees",
        "degree","deg","people","persons","person","men","man","women","boys","girls","students",
        "items","books","sacks","mangoes","apples","rupees","rupee","rs.","rs","taka","tk","paise",
        "paisa","percent","per cent","times"
    };
    private static final Set<String> RESIDUAL_UNITS = new HashSet<String>(java.util.Arrays.asList(
        "m","cm","mm","km","metre","metres","meter","meters","kg","g","mg","l","litre","litres","liter",
        "liters","ml","hour","hours","hr","hrs","minute","minutes","min","mins","second","seconds","sec",
        "secs","day","days","year","years","month","months","rupee","rupees","rs","taka","tk","paise",
        "percent","degree","degrees","মিটার","কেজি","গ্রাম","লিটার","ঘণ্টা","মিনিট","সেকেন্ড","দিন",
        "বছর","মাস","টাকা","পয়সা","ডিগ্রি"));
    private static final Pattern MIXED_BN = Pattern.compile("(\\d+)\\s*পূর্ণ\\s*(\\d+)/(\\d+)");
    private static final Pattern DECIMAL_BN = Pattern.compile("(\\d+)\\s*দশমিক\\s*(\\d+)");
    private static final Pattern MIXED_EN = Pattern.compile("(\\d+)\\s*(?:and|-)\\s*(\\d+)/(\\d+)");
    private static final Pattern PLAIN = Pattern.compile("^-?\\d+(?:\\.\\d+)?$");
    private static final Pattern FRAC = Pattern.compile("^(-?\\d+)/(\\d+)$");
    private static final Pattern MIXED = Pattern.compile("^(-?\\d+)\\s+(\\d+)/(\\d+)$");
    private static final Pattern RATIO = Pattern.compile("^(-?\\d+)\\s*:\\s*(-?\\d+)$");

    public static Double value(String raw) {
        if (raw == null) return null;
        String t = clean(raw);
        if (t.isEmpty()) return null;
        Matcher m = MIXED.matcher(t);
        if (m.matches()) {
            int w = Integer.parseInt(m.group(1)), n = Integer.parseInt(m.group(2)), d = Integer.parseInt(m.group(3));
            if (d == 0) return null;
            return w + (w < 0 ? -n / (double) d : n / (double) d);
        }
        m = FRAC.matcher(t);
        if (m.matches()) {
            int d = Integer.parseInt(m.group(2));
            if (d == 0) return null;
            return Integer.parseInt(m.group(1)) / (double) d;
        }
        m = RATIO.matcher(t);
        if (m.matches()) {
            int d = Integer.parseInt(m.group(2));
            if (d == 0) return null;
            return Integer.parseInt(m.group(1)) / (double) d;
        }
        if (PLAIN.matcher(t).matches()) {
            try { return Double.parseDouble(t); } catch (NumberFormatException ex) { return null; }
        }
        return null;
    }

    private static String clean(String raw) {
        String t = translateDigits(raw).trim();
        t = stripOuter(t);
        t = t.replace('−', '-').replace('–', '-').replace('×', '*').replace('÷', '/').replace(",", "");
        for (char c : "₹$£€".toCharArray()) t = t.replace(String.valueOf(c), "");
        t = t.replaceAll("(?i)^(rs\\.?|inr|taka|tk)\\s*", "");
        t = MIXED_BN.matcher(t).replaceAll("($1+$2/$3)");
        t = DECIMAL_BN.matcher(t).replaceAll("$1.$2");
        t = MIXED_EN.matcher(t).replaceAll("($1+$2/$3)");
        t = t.replace("°", "").replace("%", "");
        t = t.replaceAll("\\s+", " ").trim();
        while (stripUnit(t) != null) t = stripUnit(t);
        Pattern word = Pattern.compile("(?<=[\\d%)])\\s*[^\\s\\d.,:%+\\-()×÷√₹$£€]+(?:\\s+[^\\s\\d.,:%+\\-()×÷√₹$£€]+)*\\s*$");
        while (true) {
            Matcher m = word.matcher(t);
            if (!m.find()) break;
            String without = t.substring(0, m.start()).trim();
            if (!without.matches(".*[\\d%)].*")) break;
            t = without;
            while (stripUnit(t) != null) t = stripUnit(t);
        }
        return stripOuter(t);
    }

    private static String stripUnit(String t) {
        String low = t.toLowerCase(Locale.ROOT);
        String best = null;
        for (String u : UNITS) if (low.endsWith(u) && (best == null || u.length() > best.length())) best = u;
        return best == null ? null : t.substring(0, t.length() - best.length()).trim();
    }

    private static String stripOuter(String t) {
        String s = t.trim();
        while (s.length() > 1 && s.charAt(0) == '(' && s.charAt(s.length() - 1) == ')') {
            int depth = 0; boolean balanced = true;
            for (int i = 0; i < s.length(); i++) {
                if (s.charAt(i) == '(') depth++;
                else if (s.charAt(i) == ')') depth--;
                if (depth == 0 && i != s.length() - 1) { balanced = false; break; }
            }
            if (!balanced) break;
            s = s.substring(1, s.length() - 1).trim();
        }
        return s;
    }

    private static String translateDigits(String s) {
        StringBuilder sb = new StringBuilder(s.length());
        for (char c : s.toCharArray()) {
            if (c >= '\u09E6' && c <= '\u09EF') sb.append((char) ('0' + (c - '\u09E6')));
            else sb.append(c);
        }
        return sb.toString();
    }

    /** What is left of an option once its digits, punctuation and units are gone. */
    public static String residual(String raw) {
        String t = translateDigits(raw).toLowerCase(Locale.ROOT).replace('−', '-').replace(",", "").trim();
        StringBuilder sb = new StringBuilder(t.length());
        for (char c : t.toCharArray()) {
            if (Character.isDigit(c) || ".,%°√/-+×x()=:".indexOf(c) >= 0) sb.append(' ');
            else sb.append(c);
        }
        StringBuilder out = new StringBuilder();
        for (String w : sb.toString().trim().split("\\s+")) {
            if (w.isEmpty() || RESIDUAL_UNITS.contains(w)) continue;
            if (out.length() > 0) out.append(' ');
            out.append(w);
        }
        return out.toString();
    }

    public static boolean sameValue(String a, String b) {
        Double va = value(a), vb = value(b);
        if (va != null && vb != null && Math.abs(va - vb) < 1e-9) return residual(a).equals(residual(b));
        return a.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ")
                .equals(b.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " "));
    }

    public static String valueKey(String[] options, int answer) {
        if (options == null || options.length != 4 || answer < 0 || answer > 3) return "";
        Double[] v = new Double[4];
        for (int i = 0; i < 4; i++) { v[i] = value(options[i]); if (v[i] == null) return ""; }
        Double[] sorted = v.clone();
        java.util.Arrays.sort(sorted);
        StringBuilder sb = new StringBuilder();
        for (Double d : sorted) sb.append(String.format(Locale.ROOT, "%.4f", d)).append('|');
        return sb.append('#').append(String.format(Locale.ROOT, "%.4f", v[answer])).toString();
    }

    private static double[] stemNumbers(String text) {
        Matcher m = Pattern.compile("\\d+(?:\\.\\d+)?").matcher(translateDigits(text));
        List<Double> out = new ArrayList<Double>();
        while (m.find()) out.add(Double.parseDouble(m.group()));
        double[] arr = new double[out.size()];
        for (int i = 0; i < arr.length; i++) arr[i] = out.get(i);
        return arr;
    }

    private static boolean sameMultiset(double[] a, double[] b) {
        if (a.length != b.length) return false;
        double[] x = a.clone(), y = b.clone();
        java.util.Arrays.sort(x); java.util.Arrays.sort(y);
        for (int i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 1e-9) return false;
        return true;
    }

    // ---- impossibility: a value that cannot be the quantity the question asks for ----

    static final class Impossible {
        final double value; final String en, bn;
        Impossible(double value, String en, String bn) { this.value = value; this.en = en; this.bn = bn; }
    }

    private static Impossible impossible(String bn, String en, Double[] values) {
        String text = (bn + " " + en).toLowerCase(Locale.ROOT);
        boolean asksSides = contains(text, "how many sides") || contains(text, "number of sides")
                || contains(text, "কত বাহু") || contains(text, "বাহুর সংখ্যা");
        if (!asksSides && (contains(text, "interior angle") || contains(text, "অভ্যন্তরীণ কোণ"))) {
            for (Double v : values)
                if (v != null && !(v > 0 && v < 180))
                    return new Impossible(v, "an interior angle of a polygon is always between 0 and 180 degrees",
                            "বহুভুজের অভ্যন্তরীণ কোণ সবসময় ০° থেকে ১৮০°-র মধ্যে থাকে");
        }
        boolean regular = contains(text, "regular") || contains(text, "সুষম");
        if (regular && !asksSides && (contains(text, "exterior angle") || contains(text, "বহিঃকোণ") || contains(text, "বহিঃস্থ কোণ"))) {
            for (Double v : values)
                if (v != null && !(v > 0 && v <= 120))
                    return new Impossible(v, "an exterior angle of a regular polygon is between 0 and 120 degrees",
                            "সুষম বহুভুজের বহিঃকোণ ০° থেকে ১২০°-র মধ্যে থাকে");
        }
        return null;
    }

    private static boolean contains(String haystack, String needle) { return haystack.contains(needle); }

    private static String trim(String s) { return s == null ? "" : s.trim(); }

    private static String join(List<String> parts) {
        StringBuilder sb = new StringBuilder();
        for (String p : parts) { if (sb.length() > 0) sb.append(", "); sb.append(p); }
        return sb.toString();
    }

    private static String fmt(double[] v) {
        StringBuilder sb = new StringBuilder();
        for (double d : v) { if (sb.length() > 0) sb.append(", "); sb.append(trimNumber(d)); }
        return sb.toString();
    }

    static String trimNumber(double d) {
        if (Math.abs(d - Math.rint(d)) < 1e-9) return String.valueOf((long) Math.rint(d));
        return String.format(Locale.ROOT, "%.2f", d);
    }
}
