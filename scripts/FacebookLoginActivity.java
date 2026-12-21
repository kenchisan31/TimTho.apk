package vn.timtho.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import com.facebook.CallbackManager;
import com.facebook.FacebookCallback;
import com.facebook.FacebookException;
import com.facebook.login.LoginManager;
import com.facebook.login.LoginBehavior;
import com.facebook.login.LoginResult;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Native Facebook SDK bridge launched by the Tìm thợ TWA. */
public final class FacebookLoginActivity extends Activity {
    private static final String APP_ORIGIN = "https://timtho-theta.vercel.app";
    private CallbackManager callbackManager;
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private boolean finished;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        showProgress();
        String role = getIntent().getData() == null ? "login" : getIntent().getData().getQueryParameter("role");
        if (!("login".equals(role) || "biz".equals(role) || "tho".equals(role) || "sup".equals(role))) role = "login";
        final String selectedRole = role;
        callbackManager = CallbackManager.Factory.create();
        LoginManager.getInstance().registerCallback(callbackManager, new FacebookCallback<LoginResult>() {
            @Override public void onSuccess(LoginResult result) {
                exchangeToken(result.getAccessToken().getToken(), selectedRole);
            }
            @Override public void onCancel() { returnToWeb("facebook_cancel"); }
            @Override public void onError(FacebookException error) { returnToWeb("facebook_native_unavailable"); }
        });
        if (state != null) return;
        try {
            LoginManager.getInstance().setLoginBehavior(LoginBehavior.NATIVE_ONLY);
            LoginManager.getInstance().logInWithReadPermissions(this, Arrays.asList("public_profile", "email"));
        } catch (RuntimeException error) {
            returnToWeb("facebook_native_unavailable");
        }
    }

    private void showProgress() {
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(32, 32, 32, 32);
        panel.setBackgroundColor(Color.rgb(255, 250, 240));
        ProgressBar progress = new ProgressBar(this);
        TextView label = new TextView(this);
        label.setText("Đang kết nối với Facebook…");
        label.setTextColor(Color.rgb(55, 49, 35));
        label.setTextSize(18);
        label.setGravity(Gravity.CENTER);
        label.setPadding(0, 20, 0, 0);
        panel.addView(progress);
        panel.addView(label);
        setContentView(panel);
    }

    private void exchangeToken(String token, String role) {
        network.execute(() -> {
            HttpURLConnection connection = null;
            String ticket = null;
            String errorCode = "facebook_login";
            try {
                connection = (HttpURLConnection) new URL(APP_ORIGIN + "/api/facebook?action=native_login").openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(10000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                connection.setRequestProperty("Accept", "application/json");
                JSONObject body = new JSONObject();
                body.put("access_token", token);
                body.put("role", role);
                byte[] bytes = body.toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream out = connection.getOutputStream()) { out.write(bytes); }
                int status = connection.getResponseCode();
                InputStream stream = status >= 200 && status < 300 ? connection.getInputStream() : connection.getErrorStream();
                StringBuilder data = new StringBuilder();
                if (stream != null) {
                    try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = reader.readLine()) != null) data.append(line);
                    }
                }
                JSONObject response = new JSONObject(data.toString());
                if (status >= 200 && status < 300 && response.optBoolean("ok")) ticket = response.optString("ticket", null);
                else errorCode = response.optString("error", errorCode);
            } catch (Exception ignored) {
                errorCode = "facebook_login";
            } finally {
                if (connection != null) connection.disconnect();
            }
            final String finalTicket = ticket;
            final String finalError = errorCode;
            runOnUiThread(() -> {
                if (finalTicket != null && !finalTicket.isEmpty()) {
                    openWeb(APP_ORIGIN + "/api/facebook?action=native_complete&ticket=" + Uri.encode(finalTicket));
                } else {
                    Toast.makeText(this, "Không đăng nhập được bằng Facebook. Hãy thử lại.", Toast.LENGTH_LONG).show();
                    returnToWeb(finalError);
                }
            });
        });
    }

    private void returnToWeb(String code) {
        if ("facebook_native_unavailable".equals(code)) {
            String role = getIntent().getData() == null ? "login" : getIntent().getData().getQueryParameter("role");
            openWeb(APP_ORIGIN + "/facebook-android.html?role=" + Uri.encode(role == null ? "login" : role));
            return;
        }
        String target = APP_ORIGIN + "/index.html?fb_error=" + Uri.encode(code)
                + ("facebook_new_account".equals(code) ? "#choose" : "#login");
        openWeb(target);
    }

    private void openWeb(String target) {
        if (finished) return;
        finished = true;
        Intent intent = new Intent(this, LauncherActivity.class);
        intent.setAction(Intent.ACTION_VIEW);
        intent.setData(Uri.parse(target));
        startActivity(intent);
        finish();
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (callbackManager != null) callbackManager.onActivityResult(requestCode, resultCode, data);
    }

    @Override protected void onDestroy() {
        network.shutdownNow();
        super.onDestroy();
    }
}
