package com.indrajit.exammath;

import android.app.Activity;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The AI settings screen. Two things live here:
 *
 * 1. The three built-in providers, whose key is typed here and kept in EncryptedSharedPreferences.
 * 2. Custom providers: any OpenAI-compatible host he names himself, with its own base URL, key (which may
 *    be empty for a local runner), API style and model list. Several can be stored; one is active, and the
 *    bridge resolves "custom" to that one. Nothing here is ever handed to the WebView.
 *
 * The checks are the point of the screen: Fetch models asks the host for its list and can be skipped by
 * typing model ids by hand, because plenty of hosts do not implement /models; Test connection sends one tiny
 * generation, which is the only check that proves the URL, the key and the model together.
 */
public final class AiSettingsActivity extends Activity {
    private AiStore store;
    private int pad;
    private LinearLayout root;
    private boolean editingCustom;
    private JSONObject draft;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
        store = new AiStore(this);
        pad = Math.round(18 * getResources().getDisplayMetrics().density);
        showMain();
    }

    private void showMain() {
        editingCustom = false;
        LinearLayout column = column();
        column.addView(title("AI"));
        column.addView(note("Add the AI you want to use. A key stays on this phone in this app's encrypted storage, "
                + "is sent only to the host you typed, and is never part of the study backup or Google Drive."));

        Button add = new Button(this);
        add.setText("Add an AI provider");
        add.setOnClickListener(v -> showCustomEditor(AiCustom.fresh()));
        column.addView(add);

        column.addView(subtitle("Your providers"));
        column.addView(customList());
        setContentView(scroll(column));
    }

    // ---- custom providers ----

    private View customList() {
        LinearLayout box = column();
        JSONArray rows = AiCustom.all(store);
        if (rows.length() == 0) box.addView(note("No provider yet. Add one: every host that speaks the OpenAI-compatible "
                + "API works, and the add screen starts you from a preset for the common ones."));
        for (int i = 0; i < rows.length(); i++) {
            JSONObject provider = rows.optJSONObject(i);
            if (provider == null) continue;
            String id = provider.optString("id", "");
            boolean active = id.equals(store.activeCustomId());
            boolean on = AiCustom.enabled(provider);
            android.widget.CheckBox toggle = new android.widget.CheckBox(this);
            toggle.setChecked(on);
            toggle.setText(AiCustom.label(provider) + " · " + provider.optString("model", "no model")
                    + " · " + ("responses".equals(provider.optString("style")) ? "Responses API" : "chat completions")
                    + (active && on ? " · in use" : ""));
            toggle.setPadding(0, pad / 2, 0, 0);
            toggle.setOnCheckedChangeListener((button, checked) -> {
                AiCustom.setEnabled(store, id, checked);
                showMain();
            });
            box.addView(toggle);
            LinearLayout actions = row();
            Button edit = new Button(this);
            edit.setText(active ? "Edit (in use)" : "Edit");
            edit.setOnClickListener(v -> showCustomEditor(provider));
            Button delete = new Button(this);
            delete.setText("Delete");
            delete.setOnClickListener(v -> { AiCustom.remove(store, id); showMain(); });
            actions.addView(edit);
            actions.addView(delete);
            box.addView(actions);
        }
        return box;
    }

    private void showCustomEditor(JSONObject provider) {
        editingCustom = true;
        draft = provider;
        LinearLayout column = column();
        column.addView(title("Custom provider"));

        Spinner preset = new Spinner(this);
        java.util.List<String> presetNames = new java.util.ArrayList<>();
        presetNames.add("Start from a preset…");
        for (String[] row : AiCustom.PRESETS) presetNames.add(row[0]);
        preset.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, presetNames));
        column.addView(preset);

        EditText name = new EditText(this);
        name.setHint("Name (shown in the app)");
        name.setSingleLine(true);
        name.setText(provider.optString("name", ""));
        column.addView(name);

        EditText base = new EditText(this);
        base.setHint("https://host/v1");
        base.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        base.setSingleLine(true);
        base.setText(provider.optString("base", ""));
        column.addView(base);

        EditText key = new EditText(this);
        key.setHint("API key (leave empty for a local runner)");
        key.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        key.setSingleLine(true);
        key.setSaveEnabled(false);
        if(android.os.Build.VERSION.SDK_INT>=26) key.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        column.addView(key);

        Spinner style = new Spinner(this);
        style.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item,
                new String[]{"chat completions (nearly every host)", "OpenAI Responses API"}));
        style.setSelection("responses".equals(provider.optString("style")) ? 1 : 0);
        column.addView(style);

        column.addView(note("Your key is sent to the address you type here. Only use a host you trust. The app calls two "
                + "routes under it: /models and the generation route for the style you pick. A preset is only a "
                + "starting point: provider endpoints move, and compatible rarely means every endpoint, so use Test "
                + "connection before you rely on one. If you paste a base that already ends in /chat/completions, the "
                + "end is stripped rather than doubled."));

        EditText models = new EditText(this);
        models.setHint("Model ids, separated by commas (you can type them if the host has no /models)");
        models.setSingleLine(false);
        models.setMinLines(2);
        StringBuilder joined = new StringBuilder();
        for (String id : AiCustom.models(provider)) { if (joined.length() > 0) joined.append(", "); joined.append(id); }
        models.setText(joined.toString());
        column.addView(models);

        Spinner model = new Spinner(this);
        column.addView(model);
        final String[] selection={provider.optString("model","")};
        Runnable refreshModels = () -> {
            String previous=model.getSelectedItem()==null?selection[0]:String.valueOf(model.getSelectedItem());
            java.util.List<String> list = parseModels(models.getText().toString());
            if (list.isEmpty() && AiCustom.validModel(previous)) list.add(previous);
            model.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, list));
            for (int i = 0; i < list.size(); i++) if (list.get(i).equals(previous)) { model.setSelection(i); break; }
        };
        refreshModels.run();
        models.addTextChangedListener(new android.text.TextWatcher(){
            public void beforeTextChanged(CharSequence s,int a,int c,int f){}
            public void onTextChanged(CharSequence s,int a,int before,int c){}
            public void afterTextChanged(android.text.Editable e){refreshModels.run();}
        });

        TextView status = new TextView(this);
        status.setPadding(0, pad / 2, 0, pad / 2);
        column.addView(status);

        preset.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(android.widget.AdapterView<?> parent, View view, int position, long row) {
                if (position == 0) return;
                String[] chosen = AiCustom.PRESETS[position - 1];
                base.setText(chosen[1]);
                if (name.getText().toString().trim().isEmpty()) name.setText(chosen[0]);
                style.setSelection("responses".equals(chosen[2]) ? 1 : 0);
            }
            @Override public void onNothingSelected(android.widget.AdapterView<?> parent) { }
        });

        String existingKey = provider.optString("key", "");
        String existingBase=provider.optString("base","");
        final String[] confirmed={"",""};
        java.util.function.BiFunction<String,String,String> safeKey=(root,typed)->AiCustom.boundKey(existingBase,existingKey,root,typed);
        java.util.function.BiConsumer<String,Runnable> confirm=(root,action)->{
            String typed=key.getText().toString().trim();
            if(!typed.isEmpty()&&!typed.matches("[!-~]{1,400}")){status.setText("Check the key format.");return;}
            if(typed.isEmpty()||(root.equals(confirmed[0])&&typed.equals(confirmed[1]))){action.run();return;}
            new android.app.AlertDialog.Builder(this).setTitle("Trust this provider?")
                .setMessage("This key will be sent only to this base URL: "+root+". Your provider may charge for generation.")
                .setNegativeButton("Cancel",null).setPositiveButton("Trust and continue",(d,w)->{
                    if(!root.equals(AiHttp.customBase(base.getText().toString()))||!typed.equals(key.getText().toString().trim()))return;
                    confirmed[0]=root;confirmed[1]=typed;action.run();
                }).show();
        };
        Button fetch = new Button(this);
        fetch.setText("Fetch models");
        fetch.setOnClickListener(v -> {
            String root = AiHttp.customBase(base.getText().toString());
            String typed = key.getText().toString().trim();
            String use = safeKey.apply(root,typed);
            if (root == null) { status.setText("That is not a usable base URL. It must start with https:// and have no ? or #."); return; }
            confirm.accept(root,()->{
            status.setText("Asking " + root + " for its models…");
            new Thread(() -> {
                String message;
                java.util.List<String> found = new java.util.ArrayList<>();
                try {
                    AiHttp.Reply reply = AiHttp.customModels(root,use);
                    if (!reply.ok()) {
                        message = AiHttp.keyHint(use, reply.status)
                                + " You can still type the model ids by hand and use Test connection.";
                    } else {
                        JSONArray data = reply.json().optJSONArray("data");
                        for (int i = 0; data != null && i < data.length(); i++) {
                            JSONObject row = data.optJSONObject(i);
                            String id = row == null ? "" : row.optString("id", "");
                            if (AiCustom.validModel(id)&&!found.contains(id)&&found.size()<AiCustom.MAX_MODELS) found.add(id);
                        }
                        message = found.isEmpty()
                                ? "That host answered but listed no models. Type the model ids by hand."
                                : found.size() + " models found. Pick one below.";
                    }
                } catch (Exception broken) {
                    message = "Could not reach that host. Check the URL and the internet, or type the model ids by hand.";
                }
                final String shown = message;
                final java.util.List<String> list = found;
                runOnUiThread(() -> {
                    if(isFinishing()||!editingCustom||!root.equals(AiHttp.customBase(base.getText().toString())))return;
                    status.setText(shown);
                    if (!list.isEmpty()) {
                        StringBuilder text = new StringBuilder();
                        for (String id : list) { if (text.length() > 0) text.append(", "); text.append(id); }
                        models.setText(text.toString());
                        refreshModels.run();
                    }
                });
            }).start();
            });
        });
        column.addView(fetch);

        Button test = new Button(this);
        test.setText("Test connection");
        test.setOnClickListener(v -> {
            String root = AiHttp.customBase(base.getText().toString());
            String typed = key.getText().toString().trim();
            String use = safeKey.apply(root,typed);
            if(root==null){status.setText("Enter an HTTPS base URL without a query or fragment.");return;}
            String chosen = model.getSelectedItem()==null?"":String.valueOf(model.getSelectedItem());
            if(!AiCustom.validModel(chosen)){status.setText("Pick or type a model first.");return;}
            String mode=style.getSelectedItemPosition()==1?"responses":"chat";
            confirm.accept(root,()->{
            status.setText("Sending one tiny request…");
            new Thread(() -> {
                String problem = AiHttp.testConnection(root, mode, use, chosen);
                runOnUiThread(() -> status.setText(problem == null
                        ? "That works: the URL, the key and the model answered together."
                        : problem));
            }).start();
            });
        });
        column.addView(test);

        Button save = new Button(this);
        save.setText("Save and use");
        save.setOnClickListener(v -> {
            String root = AiHttp.customBase(base.getText().toString());
            if (root == null) { status.setText("That is not a usable base URL. It must start with https:// and have no ? or #."); return; }
            confirm.accept(root,()->{
            try {
                String chosen = model.getSelectedItem()==null?"":String.valueOf(model.getSelectedItem());
                if(!AiCustom.validModel(chosen)){status.setText("Pick or type a model first.");return;}
                JSONArray list = new JSONArray();
                for (String id : parseModels(models.getText().toString())) if (list.length() < AiCustom.MAX_MODELS) list.put(id);
                if (!chosen.isEmpty() && !chosen.startsWith("type a model")) list = AiCustom.withModel(list, chosen);
                String typed = key.getText().toString().trim();
                draft.put("name", name.getText().toString().trim());
                draft.put("base", root);
                draft.put("key", safeKey.apply(root,typed));
                draft.put("style", style.getSelectedItemPosition() == 1 ? "responses" : "chat");
                draft.put("models", list);
                draft.put("model", chosen.startsWith("type a model") ? "" : chosen);
                if(!AiCustom.save(store,draft,AiCustom.enabled(draft))){status.setText("Could not save this provider in encrypted storage.");return;}
                toast("Saved. " + AiCustom.label(draft) + " is the provider in use.");
                showMain();
            } catch (Exception bad) {
                status.setText("Could not save this provider.");
            }
            });
        });
        column.addView(save);

        Button cancel = new Button(this);
        cancel.setText("Cancel");
        cancel.setOnClickListener(v -> showMain());
        column.addView(cancel);

        setContentView(scroll(column));
    }

    private static java.util.List<String> parseModels(String text) {
        java.util.List<String> out = new java.util.ArrayList<>();
        for (String part : text.split("[,\\n]")) {
            String id = part.trim();
            if (id.isEmpty() || out.contains(id) || out.size() >= AiCustom.MAX_MODELS) continue;
            out.add(id);
        }
        return out;
    }

    // ---- small view helpers ----

    private LinearLayout column() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(pad, pad, pad, pad);
        return box;
    }

    private LinearLayout row() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.HORIZONTAL);
        box.setGravity(Gravity.START);
        return box;
    }

    private ScrollView scroll(View content) {
        ScrollView view = new ScrollView(this);
        view.addView(content, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return view;
    }

    private TextView title(String text) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(24);
        return view;
    }

    private TextView subtitle(String text) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(17);
        view.setPadding(0, pad, 0, pad / 3);
        return view;
    }

    private TextView note(String text) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setPadding(0, pad / 2, 0, pad / 2);
        return view;
    }

    private void toast(String text) { Toast.makeText(this, text, Toast.LENGTH_SHORT).show(); }
}
