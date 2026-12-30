package vn.timtho.nativeapp;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;

final class Api {
    private final SharedPreferences prefs;
    private static final String KEY = "timtho_native_session";
    Api(Context c) { prefs = c.getSharedPreferences("session", Context.MODE_PRIVATE); }
    private SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        if (ks.containsAlias(KEY)) return (SecretKey) ks.getKey(KEY, null);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }
    private synchronized void save(String value) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, key());
        byte[] data = c.doFinal(value.getBytes(StandardCharsets.UTF_8)), iv = c.getIV();
        prefs.edit().putString("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
                .putString("data", Base64.encodeToString(data, Base64.NO_WRAP)).commit();
    }
    synchronized void clear() { prefs.edit().clear().commit(); }
    private synchronized String session() {
        try {
            String d = prefs.getString("data", null); if (d == null) return "";
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(prefs.getString("iv",""), Base64.NO_WRAP)));
            return new String(c.doFinal(Base64.decode(d, Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) { clear(); return ""; }
    }
    JSONObject call(String op, JSONObject args) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(BuildConfig.API_BASE + "/api/rpc").openConnection();
        c.setInstanceFollowRedirects(false); c.setConnectTimeout(15000); c.setReadTimeout(25000);
        c.setRequestMethod("POST"); c.setDoOutput(true); c.setRequestProperty("Content-Type", "application/json");
        String token = session(); if (!token.isEmpty()) c.setRequestProperty("Cookie", "tv_session=" + token);
        JSONObject body = new JSONObject().put("op", op).put("args", args == null ? new JSONObject() : args);
        try (OutputStream out = c.getOutputStream()) { out.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
        int status = c.getResponseCode();
        String set = c.getHeaderField("Set-Cookie");
        if (status == 200 && set != null && set.startsWith("tv_session=")) {
            String t = set.substring(11).split(";", 2)[0];
            if (t.isEmpty()) clear(); else save(t);
        }
        InputStream stream = status < 400 ? c.getInputStream() : c.getErrorStream();
        StringBuilder text = new StringBuilder();
        if (stream != null) try (BufferedReader r = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line; while ((line = r.readLine()) != null) text.append(line);
        } finally { c.disconnect(); }
        JSONObject result = new JSONObject(text.length() == 0 ? "{}" : text.toString());
        if (status < 200 || status >= 300) throw new IOException(result.optString("error", "Lỗi kết nối (" + status + ")"));
        return result;
    }
    String webSession() { return session(); }
    void facebook(String token,String role) throws Exception {
        HttpURLConnection c=(HttpURLConnection)new URL(BuildConfig.API_BASE+"/api/facebook?action=native_login").openConnection();
        c.setRequestMethod("POST");c.setDoOutput(true);c.setConnectTimeout(15000);c.setReadTimeout(25000);
        c.setRequestProperty("Content-Type","application/json");
        try(OutputStream out=c.getOutputStream()){
            out.write(new JSONObject().put("access_token",token).put("role",role).put("session_mode","direct").toString().getBytes(StandardCharsets.UTF_8));
        }
        int status=c.getResponseCode();
        if(status!=200){
            String code="";
            try(InputStream in=c.getErrorStream()){
                if(in!=null){java.util.Scanner scan=new java.util.Scanner(in,StandardCharsets.UTF_8.name()).useDelimiter("\\A");
                    if(scan.hasNext())code=new JSONObject(scan.next()).optString("error");}
            }catch(Exception ignored){}finally{c.disconnect();}
            String message;
            switch(code){
                case "facebook_email": message="Facebook chưa cung cấp email. Hãy cấp quyền email hoặc dùng email để đăng nhập.";break;
                case "facebook_new_account": message="Chưa có tài khoản liên kết. Hãy tạo tài khoản và chọn vai trò.";break;
                case "facebook_locked": message="Tài khoản đang bị khóa.";break;
                case "facebook_login": message="Phiên Facebook không hợp lệ. Hãy đăng nhập Facebook lại.";break;
                default: message="Máy chủ chưa hoàn tất đăng nhập Facebook (mã "+status+"). Hãy thử lại.";
            }
            throw new IOException(message);
        }
        StringBuilder body=new StringBuilder();
        try(BufferedReader r=new BufferedReader(new InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8))){
            String line;while((line=r.readLine())!=null)body.append(line);
        }finally{c.disconnect();}
        JSONObject response=new JSONObject(body.toString());
        String session=response.optString("session","");
        if(session.matches("[a-f0-9]{64}")){save(session);return;}
        String ticket=response.getString("ticket");
        if(!ticket.matches("[a-f0-9]{64}"))throw new IOException("Mã đăng nhập không hợp lệ.");
        HttpURLConnection complete=(HttpURLConnection)new URL(BuildConfig.API_BASE+"/api/facebook?action=native_complete&ticket="+ticket).openConnection();
        complete.setInstanceFollowRedirects(false);complete.setConnectTimeout(15000);complete.setReadTimeout(25000);
        int code=complete.getResponseCode();String cookie=complete.getHeaderField("Set-Cookie");complete.disconnect();
        if(code<300||code>=400||cookie==null||!cookie.startsWith("tv_session="))throw new IOException("Không tạo được phiên đăng nhập.");
        save(cookie.substring(11).split(";",2)[0]);
    }
}
