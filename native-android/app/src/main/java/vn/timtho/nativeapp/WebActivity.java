package vn.timtho.nativeapp;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import com.facebook.*;
import com.facebook.login.*;
import com.google.android.gms.common.api.ResolvableApiException;
import com.google.android.gms.location.*;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class WebActivity extends Activity {
    private static final String HOME = BuildConfig.API_BASE;
    private WebView web;
    private Api api;
    private CallbackManager callbacks;
    private String role = "login";
    private GeolocationPermissions.Callback geoCallback;
    private String geoOrigin;
    private ValueCallback<Uri[]> fileCallback;
    private final ExecutorService network = Executors.newSingleThreadExecutor();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        api = new Api(this);
        if (BuildConfig.FACEBOOK_ENABLED) {
            callbacks = CallbackManager.Factory.create();
            LoginManager.getInstance().registerCallback(callbacks, new FacebookCallback<LoginResult>() {
                public void onSuccess(LoginResult result) {
                    String token = result.getAccessToken().getToken(), selected = role;
                    network.execute(() -> {
                        try {
                            api.facebook(token, selected);
                            String session = api.webSession();
                            if (!session.matches("[a-f0-9]{64}")) throw new Exception("Không tạo được phiên đăng nhập.");
                            runOnUiThread(() -> CookieManager.getInstance().setCookie(HOME,
                                "tv_session=" + session + "; Path=/; Secure; HttpOnly; SameSite=Lax",
                                ok -> { CookieManager.getInstance().flush(); web.loadUrl(HOME + "/index.html"); }));
                        } catch (Exception e) {
                            runOnUiThread(() -> new AlertDialog.Builder(WebActivity.this).setMessage(e.getMessage())
                                .setPositiveButton("OK", null).show());
                        }
                    });
                }
                public void onCancel() {}
                public void onError(FacebookException e) {
                    Toast.makeText(WebActivity.this, "Không kết nối được Facebook.", Toast.LENGTH_LONG).show();
                }
            });
        }
        web = new WebView(this);
        setContentView(web);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUserAgentString(settings.getUserAgentString() + " TimThoAndroid/1");
        CookieManager.getInstance().setAcceptCookie(true);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!request.isForMainFrame()) return false;
                if ("timtho-native".equals(url.getScheme()) && "facebook".equals(url.getHost())) {
                    if (trusted(Uri.parse(view.getUrl() == null ? "" : view.getUrl()))) {
                        String r = url.getQueryParameter("role");
                        if (r != null && Arrays.asList("biz","tho","sup","login").contains(r)) {
                            role = r;
                            if (BuildConfig.FACEBOOK_ENABLED)
                                LoginManager.getInstance().logInWithReadPermissions(WebActivity.this, Arrays.asList("public_profile","email"));
                            else Toast.makeText(WebActivity.this,"Facebook chưa được cấu hình.",Toast.LENGTH_LONG).show();
                        }
                    }
                    return true;
                }
                if (trusted(url)) return false;
                if ("https".equals(url.getScheme()) || "tel".equals(url.getScheme()) || "mailto".equals(url.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, url)); } catch (RuntimeException ignored) {}
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (!trusted(Uri.parse(origin))) { cb.invoke(origin,false,false); return; }
                geoOrigin=origin; geoCallback=cb;
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED &&
                    checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},41);
                } else checkLocationSettings();
            }
            @Override public void onGeolocationPermissionsHidePrompt() { geoCallback=null; }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback!=null) fileCallback.onReceiveValue(null);
                fileCallback=callback;
                try { startActivityForResult(params.createIntent(),44); }
                catch (RuntimeException e) { fileCallback.onReceiveValue(null); fileCallback=null; }
                return true;
            }
        });
        web.loadUrl(HOME + "/index.html#choose");
    }
    private boolean trusted(Uri u) {
        return "https".equals(u.getScheme()) && "timtho-theta.vercel.app".equals(u.getHost()) &&
            (u.getPort()==-1 || u.getPort()==443);
    }
    private void finishGeo(boolean allow) {
        if (geoCallback!=null) { geoCallback.invoke(geoOrigin,allow,false); geoCallback=null; }
    }
    private void checkLocationSettings() {
        LocationRequest request=new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY,10000).build();
        LocationSettingsRequest settings=new LocationSettingsRequest.Builder().addLocationRequest(request).build();
        LocationServices.getSettingsClient(this).checkLocationSettings(settings)
            .addOnSuccessListener(this, r -> finishGeo(true))
            .addOnFailureListener(this, e -> {
                if (e instanceof ResolvableApiException) {
                    try { ((ResolvableApiException)e).startResolutionForResult(this,42); return; }
                    catch (android.content.IntentSender.SendIntentException ignored) {}
                }
                finishGeo(false);
            });
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==41) {
            if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED ||
               checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED) checkLocationSettings();
            else finishGeo(false);
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        if(callbacks!=null) callbacks.onActivityResult(code,result,data);
        if(code==42) finishGeo(result==RESULT_OK);
        if(code==44 && fileCallback!=null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data)); fileCallback=null;
        }
    }
    @Override public void onBackPressed() {
        if(web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
    @Override protected void onDestroy() {
        if(fileCallback!=null) fileCallback.onReceiveValue(null);
        network.shutdownNow();
        super.onDestroy();
    }
}