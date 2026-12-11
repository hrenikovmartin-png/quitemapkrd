package org.quietmap.krd;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import java.io.IOException;
import java.net.URLConnection;

public final class MainActivity extends Activity {
    private static final String HOST = "hrenikovmartin-png.github.io";
    private static final String PATH = "/quitemapkrd/dist/";
    private static final String ORIGIN = "https://" + HOST;
    private WebView web;
    private GeolocationPermissions.Callback pendingLocation;

    private boolean isQuietMap(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost())
            && url.getPath() != null && url.getPath().startsWith(PATH);
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!request.isForMainFrame() || isQuietMap(uri)) return false;
                if ("https".equals(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (ActivityNotFoundException ignored) {}
                }
                return true;
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!isQuietMap(uri) || !"GET".equals(request.getMethod())) return null;
                String file = uri.getPath().substring(PATH.length());
                if (file.isEmpty()) file = "index.html";
                if (file.contains("..")) return null;
                try {
                    String mime = file.endsWith(".mjs") || file.endsWith(".js")
                        ? "text/javascript" : URLConnection.guessContentTypeFromName(file);
                    if (file.endsWith(".json")) mime = "application/json";
                    if (file.endsWith(".css")) mime = "text/css";
                    return new WebResourceResponse(mime != null ? mime : "application/octet-stream",
                        "UTF-8", getAssets().open(file));
                } catch (IOException ignored) {
                    return null;
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (!ORIGIN.equals(origin)) {
                    callback.invoke(origin, false, false);
                } else if (locationAllowed()) {
                    callback.invoke(origin, true, false);
                } else {
                    pendingLocation = callback;
                    requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION,
                        Manifest.permission.ACCESS_FINE_LOCATION}, 1);
                }
            }
        });
        if (state == null || web.restoreState(state) == null) web.loadUrl(ORIGIN + PATH);
    }
    private boolean locationAllowed() {
        return checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }
    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request == 1 && pendingLocation != null) {
            pendingLocation.invoke(ORIGIN, locationAllowed(), false);
            pendingLocation = null;
        }
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        web.saveState(state);
        super.onSaveInstanceState(state);
    }
    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
