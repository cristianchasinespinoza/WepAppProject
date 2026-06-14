package com.campo360.relevos;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.OutputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String PREFS = "campo360";

    private LinearLayout root;
    private SharedPreferences prefs;
    private String token;
    private String apiBase;
    private JSONArray templates = new JSONArray();
    private final Map<String, View> fieldViews = new HashMap<>();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        apiBase = prefs.getString("apiBase", "http://10.0.2.2:5610");
        token = prefs.getString("token", "");
        showLogin();
    }

    private void showLogin() {
        root = screen();
        title("Campo360 Relevos");

        EditText server = input("Servidor API", apiBase, InputType.TYPE_CLASS_TEXT);
        EditText email = input("Correo", "admin@campo360.local", InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText pin = input("PIN", "1234", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        Button login = button("Entrar");

        login.setOnClickListener(v -> {
            apiBase = server.getText().toString().trim();
            prefs.edit().putString("apiBase", apiBase).apply();
            JSONObject body = new JSONObject();
            try {
                body.put("email", email.getText().toString().trim());
                body.put("pin", pin.getText().toString().trim());
            } catch (Exception ignored) {
            }
            request("POST", "/api/login", body, result -> {
                token = result.optString("token");
                prefs.edit().putString("token", token).apply();
                toast("Sesion iniciada");
                loadTemplates();
            });
        });

        root.addView(server);
        root.addView(email);
        root.addView(pin);
        root.addView(login);
        setContentView(wrap(root));
    }

    private void loadTemplates() {
        request("GET", "/api/templates", null, result -> {
            templates = result.optJSONArray("items");
            if (templates == null) templates = new JSONArray();
            showCapture();
        });
    }

    private void showCapture() {
        root = screen();
        title("Nuevo relevo");

        List<String> names = new ArrayList<>();
        for (int i = 0; i < templates.length(); i++) {
            names.add(templates.optJSONObject(i).optString("name", "Formulario"));
        }

        Spinner spinner = new Spinner(this);
        spinner.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, names));
        root.addView(label("Formulario"));
        root.addView(spinner);

        LinearLayout fieldsBox = new LinearLayout(this);
        fieldsBox.setOrientation(LinearLayout.VERTICAL);
        root.addView(fieldsBox);

        Button render = button("Cargar campos");
        Button submit = button("Guardar relevo");
        Button logout = secondaryButton("Salir");
        root.addView(render);
        root.addView(submit);
        root.addView(logout);

        render.setOnClickListener(v -> renderFields(fieldsBox, templates.optJSONObject(spinner.getSelectedItemPosition())));
        submit.setOnClickListener(v -> submitForm(templates.optJSONObject(spinner.getSelectedItemPosition())));
        logout.setOnClickListener(v -> {
            prefs.edit().remove("token").apply();
            token = "";
            showLogin();
        });

        if (templates.length() > 0) renderFields(fieldsBox, templates.optJSONObject(0));
        setContentView(wrap(root));
    }

    private void renderFields(LinearLayout fieldsBox, JSONObject template) {
        fieldsBox.removeAllViews();
        fieldViews.clear();
        JSONArray fields = template.optJSONArray("fields");
        if (fields == null) return;

        for (int i = 0; i < fields.length(); i++) {
            JSONObject field = fields.optJSONObject(i);
            String id = field.optString("id");
            String label = field.optString("label");
            String type = field.optString("type");
            fieldsBox.addView(label(label + (field.optBoolean("required") ? " *" : "")));

            View view;
            if ("checkbox".equals(type)) {
                CheckBox checkBox = new CheckBox(this);
                checkBox.setText(label);
                view = checkBox;
            } else if ("select".equals(type) || "radio".equals(type)) {
                Spinner select = new Spinner(this);
                List<String> options = new ArrayList<>();
                JSONArray raw = field.optJSONArray("options");
                options.add("");
                if (raw != null) {
                    for (int j = 0; j < raw.length(); j++) options.add(raw.optString(j));
                }
                select.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, options));
                view = select;
            } else {
                EditText edit = new EditText(this);
                edit.setSingleLine(!"textarea".equals(type));
                edit.setMinLines("textarea".equals(type) ? 3 : 1);
                edit.setInputType(inputTypeFor(type));
                edit.setHint(label);
                view = edit;
            }
            fieldsBox.addView(view);
            fieldViews.put(id, view);
        }
    }

    private int inputTypeFor(String type) {
        if ("number".equals(type) || "currency".equals(type) || "percentage".equals(type)) {
            return InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL;
        }
        if ("date".equals(type)) return InputType.TYPE_CLASS_DATETIME | InputType.TYPE_DATETIME_VARIATION_DATE;
        if ("phone".equals(type)) return InputType.TYPE_CLASS_PHONE;
        if ("email".equals(type)) return InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS;
        return InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE;
    }

    private void submitForm(JSONObject template) {
        try {
            JSONObject values = new JSONObject();
            JSONArray fields = template.optJSONArray("fields");
            for (int i = 0; fields != null && i < fields.length(); i++) {
                JSONObject field = fields.optJSONObject(i);
                String id = field.optString("id");
                String type = field.optString("type");
                View view = fieldViews.get(id);
                Object value = "";
                if (view instanceof CheckBox) value = ((CheckBox) view).isChecked();
                else if (view instanceof Spinner) value = ((Spinner) view).getSelectedItem().toString();
                else if (view instanceof EditText) value = ((EditText) view).getText().toString();
                values.put(id, value);
            }

            JSONObject body = new JSONObject();
            body.put("templateId", template.optString("id"));
            body.put("values", values);
            body.put("deviceInfo", new JSONObject().put("source", "android-apk"));

            request("POST", "/api/submissions", body, result -> toast("Relevo guardado: " + result.optString("id")));
        } catch (Exception error) {
            toast("No se pudo armar el relevo");
        }
    }

    private void request(String method, String path, JSONObject body, JsonCallback callback) {
        new Thread(() -> {
            try {
                URL url = new URL(apiBase + path);
                HttpURLConnection connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod(method);
                connection.setConnectTimeout(8000);
                connection.setReadTimeout(12000);
                connection.setRequestProperty("Content-Type", "application/json");
                if (token != null && !token.isEmpty()) {
                    connection.setRequestProperty("Authorization", "Bearer " + token);
                }
                if (body != null) {
                    connection.setDoOutput(true);
                    try (OutputStream output = connection.getOutputStream()) {
                        output.write(body.toString().getBytes(StandardCharsets.UTF_8));
                    }
                }

                int status = connection.getResponseCode();
                BufferedReader reader = new BufferedReader(new InputStreamReader(
                    status >= 400 ? connection.getErrorStream() : connection.getInputStream(),
                    StandardCharsets.UTF_8
                ));
                StringBuilder text = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) text.append(line);
                String raw = text.toString();
                if (status >= 400) throw new IllegalStateException(raw);

                JSONObject result;
                if (raw.trim().startsWith("[")) result = new JSONObject().put("items", new JSONArray(raw));
                else result = new JSONObject(raw);
                runOnUiThread(() -> callback.done(result));
            } catch (Exception error) {
                runOnUiThread(() -> toast("Error API: " + error.getMessage()));
            }
        }).start();
    }

    private LinearLayout screen() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setPadding(28, 32, 28, 32);
        layout.setBackgroundColor(Color.rgb(244, 247, 251));
        return layout;
    }

    private ScrollView wrap(View child) {
        ScrollView scroll = new ScrollView(this);
        scroll.addView(child);
        return scroll;
    }

    private TextView title(String value) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(24);
        view.setTextColor(Color.rgb(7, 26, 51));
        view.setPadding(0, 0, 0, 24);
        root.addView(view);
        return view;
    }

    private TextView label(String value) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextColor(Color.rgb(38, 54, 79));
        view.setPadding(0, 18, 0, 6);
        return view;
    }

    private EditText input(String hint, String value, int inputType) {
        EditText edit = new EditText(this);
        edit.setHint(hint);
        edit.setText(value);
        edit.setInputType(inputType);
        return edit;
    }

    private Button button(String text) {
        Button button = new Button(this);
        button.setText(text);
        button.setTextColor(Color.WHITE);
        button.setBackgroundColor(Color.rgb(29, 78, 216));
        return button;
    }

    private Button secondaryButton(String text) {
        Button button = new Button(this);
        button.setText(text);
        return button;
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_LONG).show();
    }

    private interface JsonCallback {
        void done(JSONObject result);
    }
}
