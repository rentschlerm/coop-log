package com.rentschler.cooplog;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Arrays;
import java.util.List;

public class MainActivity extends Activity {
    private static final String BASE = "https://appassets.androidplatform.net/assets/";
    private static final String HOME = BASE + "index.html";
    private static final List<String> FILES = Arrays.asList("index.html", "fonts.css", "logic.js", "guide.js", "app.js");
    private static final String NOTIFY = "android.permission.POST_NOTIFICATIONS";

    private static final int SAVE = 2, OPEN = 3;

    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xFFDFE5E4);
        setContentView(web);

        // Serve the bundled files from an https origin so saved progress is kept; nothing else may load.
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                String name = u.startsWith(BASE) ? u.substring(BASE.length()) : "";
                if (FILES.contains(name)) {
                    String type = name.endsWith(".js") ? "text/javascript" : name.endsWith(".css") ? "text/css" : "text/html";
                    try { return new WebResourceResponse(type, "utf-8", getAssets().open(name)); }
                    catch (IOException ignored) { }
                }
                return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOME.equals(r.getUrl().toString());
            }
        });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.loadUrl(HOME);
    }

    private void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(code, null); } });
    }

    private void start(Intent i, int request) {
        try { startActivityForResult(i, request); }
        catch (ActivityNotFoundException e) { Toast.makeText(this, "This phone has no app for that", Toast.LENGTH_LONG).show(); }
    }

    private boolean canNotify() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        return nm != null && nm.areNotificationsEnabled();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        js("window.onNotify&&onNotify(" + canNotify() + ")");
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.handleBack?String(handleBack()):'false'", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (r == null || !r.contains("true")) finish(); }
        });
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        js("window.onShow&&onShow()");
    }

    @Override
    protected void onDestroy() {
        WebView w = web;
        web = null;
        if (w != null) w.destroy();
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        if (request == SAVE) {
            boolean ok = false;
            // "wt" empties the file first, so saving over a longer old backup leaves nothing behind.
            try (OutputStream o = getContentResolver().openOutputStream(uri, "wt")) {
                String text = prefs().getString("out", null);
                if (o != null && text != null) { o.write(text.getBytes("UTF-8")); ok = true; }
            } catch (Exception ignored) { }
            prefs().edit().remove("out").apply();
            js("window.onSaved&&onSaved(" + ok + ")");
        } else if (request == OPEN) {
            String text = "";
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                ByteArrayOutputStream all = new ByteArrayOutputStream();
                byte[] b = new byte[8192];
                for (int n; in != null && (n = in.read(b)) > 0 && all.size() < 20000000; ) all.write(b, 0, n);
                text = all.toString("UTF-8");
            } catch (Exception ignored) { }
            js("window.onFile&&onFile(" + JSONObject.quote(text).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029") + ")");
        }
    }

    /** Holds the text while the file picker is open, in case Android closes the app behind it. */
    private SharedPreferences prefs() { return getSharedPreferences("file", MODE_PRIVATE); }

    private void ui(Runnable r) { runOnUiThread(r); }

    private class Bridge {
        @JavascriptInterface
        public void setReminders(String json) {
            Reminders.prefs(MainActivity.this).edit().putString("cfg", json).commit();
            Reminders.scheduleAll(MainActivity.this);
        }

        @JavascriptInterface
        public void askNotify() {
            ui(new Runnable() { @Override public void run() {
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(NOTIFY) != PackageManager.PERMISSION_GRANTED)
                    requestPermissions(new String[]{NOTIFY}, 1);
                else js("window.onNotify&&onNotify(" + canNotify() + ")");
            } });
        }

        @JavascriptInterface
        public void testReminder() {
            ui(new Runnable() { @Override public void run() {
                if (canNotify()) Reminders.test(MainActivity.this);
                else Toast.makeText(MainActivity.this, "Allow notifications for Coop Log first", Toast.LENGTH_SHORT).show();
            } });
        }

        @JavascriptInterface
        public void battery() {
            ui(new Runnable() { @Override public void run() { start(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS), 0); } });
        }

        @JavascriptInterface
        public void saveFile(final String name, final String type, String text) {
            prefs().edit().putString("out", text).commit();
            ui(new Runnable() { @Override public void run() {
                start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE, name), SAVE);
            } });
        }

        @JavascriptInterface
        public void openFile() {
            ui(new Runnable() { @Override public void run() {
                start(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN);
            } });
        }
    }
}
