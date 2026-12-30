package vn.timtho.nativeapp;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationManager;
import android.location.LocationListener;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import com.google.android.gms.common.api.ResolvableApiException;
import com.google.android.gms.location.LocationRequest;
import com.google.android.gms.location.LocationSettingsRequest;
import com.google.android.gms.location.LocationServices;
import com.google.android.gms.location.Priority;
import com.google.android.gms.tasks.CancellationTokenSource;
import com.facebook.*;
import com.facebook.login.*;
import org.json.*;
import java.util.*;
import java.util.concurrent.*;

public class MainActivity extends Activity {
    private final ExecutorService network = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private Api api;
    private LinearLayout root, content;
    private ScrollView scroll;
    private JSONObject data = new JSONObject(), me;
    private JSONArray catalog = new JSONArray();
    private String page = "", group = "", task = "";
    private CallbackManager facebookCallbacks;
    private String facebookRole="login";
    private final int gold=0xffa77700, ink=0xff29271f, muted=0xff686359, bg=0xfffaf7ef;
    interface Success { void accept(JSONObject value) throws Exception; }
    interface LocationAction { void accept(Location location); }
    private LocationAction locationAction;
    private static JSONObject obj(Object... pairs) {
        JSONObject o=new JSONObject();
        try { for(int i=0;i<pairs.length;i+=2)o.put(String.valueOf(pairs[i]),pairs[i+1]); }
        catch(JSONException e){throw new IllegalArgumentException(e);} return o;
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state); api=new Api(this);
        if(BuildConfig.FACEBOOK_ENABLED){
            facebookCallbacks=CallbackManager.Factory.create();
            LoginManager.getInstance().registerCallback(facebookCallbacks,new FacebookCallback<LoginResult>(){
                public void onSuccess(LoginResult result){
                    String token=result.getAccessToken().getToken(),role=facebookRole;
                    network.execute(()->{try{api.facebook(token,role);main.post(()->reload());}
                        catch(Exception e){main.post(()->notice(e.getMessage()));}});
                }
                public void onCancel(){}
                public void onError(FacebookException e){notice("Không kết nối được Facebook. Hãy thử lại.");}
            });
        }
        try (Scanner s=new Scanner(getAssets().open("services.json"),"UTF-8").useDelimiter("\\A")) {
            catalog=new JSONArray(s.next());
        } catch(Exception ignored) {}
        screen("loading","Tìm thợ"); label(content,"Đang tải tài khoản…",16);
        request("load",obj(),r->{data=r;me=r.optJSONObject("me"); if(me==null)auth(false,null);else home();},
                ()->auth(false,null));
    }
    @Override protected void onDestroy(){network.shutdownNow();super.onDestroy();}
    private int dp(float n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private GradientDrawable shape(int color,int radius,int stroke){
        GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));
        if(stroke!=0)d.setStroke(dp(1),stroke);return d;
    }
    private LinearLayout column(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);return l;}
    private void screen(String key,String title){
        page=key;root=column();root.setBackgroundColor(bg);setContentView(root);
        if(Build.VERSION.SDK_INT>=30)root.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.ime());
            v.setPadding(bars.left,bars.top,bars.right,bars.bottom);return insets;
        });
        TextView h=new TextView(this);h.setText(title);h.setTextSize(23);h.setTypeface(null,Typeface.BOLD);
        h.setTextColor(gold);h.setPadding(dp(18),dp(15),dp(18),dp(15));root.addView(h);
        scroll=new ScrollView(this);root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        content=column();content.setPadding(dp(16),dp(8),dp(16),dp(24));scroll.addView(content);
    }
    private TextView label(LinearLayout parent,String value,int size){
        TextView v=new TextView(this);v.setText(value);v.setTextSize(size);v.setTextColor(size<16?muted:ink);
        v.setPadding(0,dp(5),0,dp(5));parent.addView(v);return v;
    }
    private LinearLayout card(){
        LinearLayout l=column();l.setPadding(dp(14),dp(12),dp(14),dp(12));l.setBackground(shape(Color.WHITE,16,0xffe5d9bd));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,-2);p.topMargin=dp(10);content.addView(l,p);return l;
    }
    private Button button(LinearLayout parent,String text,boolean primary,Runnable action){
        Button b=new Button(this);b.setText(text);b.setAllCaps(false);b.setTextSize(15);b.setTextColor(primary?Color.WHITE:ink);
        b.setBackground(shape(primary?gold:Color.WHITE,12,primary?0:0xffe5d9bd));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,dp(48));p.topMargin=dp(8);parent.addView(b,p);
        b.setOnClickListener(v->action.run());return b;
    }
    private EditText field(LinearLayout parent,String hint,String value,boolean password){
        EditText e=new EditText(this);e.setSingleLine(true);e.setHint(hint);e.setText(value);
        if(password)e.setInputType(129);
        else if(hint.equals("Email"))e.setInputType(33);
        e.setTextSize(16);e.setPadding(dp(12),0,dp(12),0);e.setBackground(shape(Color.WHITE,10,0xffe5d9bd));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,dp(48));p.topMargin=dp(8);parent.addView(e,p);return e;
    }
    private String val(EditText e){return e.getText().toString().trim();}
    private void notice(String text){if(!isFinishing())new AlertDialog.Builder(this).setMessage(text).setPositiveButton("OK",null).show();}
    private void request(String op,JSONObject args,Success success,Runnable failure){
        String origin=page;
        network.execute(()->{
            try{JSONObject result=api.call(op,args);main.post(()->{
                if(isFinishing()||!page.equals(origin))return;
                try{success.accept(result);}catch(Exception e){notice(e.getMessage()==null?"Có lỗi xảy ra.":e.getMessage());}
            });}catch(Exception e){main.post(()->{
                if(isFinishing()||!page.equals(origin))return;
                if(failure!=null)failure.run();
                notice(e.getMessage()==null?"Không kết nối được máy chủ.":e.getMessage());
            });}
        });
    }
    private static final String[][] AUTH_ROLES={
        {"biz","Người thuê thợ"},{"tho","Thợ dịch vụ 24/7"},{"sup","Nhà phân phối vật liệu"}
    };
    private void facebookLogin(String role){
        if(!BuildConfig.FACEBOOK_ENABLED){notice("Facebook chưa được cấu hình. Bạn có thể dùng email.");return;}
        facebookRole=role;
        try{LoginManager.getInstance().logInWithReadPermissions(this,Arrays.asList("public_profile","email"));}
        catch(RuntimeException e){notice("Không mở được Facebook.");}
    }
    private void auth(boolean signup,String role){
        if(signup){emailAuth(true,role);return;}
        screen("auth","Chào mừng đến Tìm thợ");
        label(content,"Bạn muốn sử dụng Tìm thợ với vai trò nào?",20);
        label(content,"Chọn vai trò để tiếp tục với Facebook.",15);
        for(String[] r:AUTH_ROLES){
            LinearLayout c=card();
            TextView title=label(c,r[1],19);title.setTypeface(null,Typeface.BOLD);
            button(c,"Tiếp tục với Facebook",true,()->facebookLogin(r[0]));
            c.setOnClickListener(v->facebookLogin(r[0]));
        }
        button(content,"Dùng email và mật khẩu",false,()->emailAuth(false,null));
    }
    private void emailAuth(boolean signup,String role){
        screen("email-auth",signup?"Tạo tài khoản bằng email":"Đăng nhập bằng email");
        button(content,"← Quay lại chọn vai trò",false,()->auth(false,null));
        if(signup&&role==null){
            label(content,"Chọn vai trò để tạo tài khoản",20);
            for(String[] r:AUTH_ROLES)button(content,r[1],false,()->emailAuth(true,r[0]));
            return;
        }
        LinearLayout c=card();
        EditText name=signup?field(c,"Họ tên / Tên doanh nghiệp","",false):null;
        EditText email=field(c,"Email","",false),pw=field(c,"Mật khẩu","",true);
        button(c,signup?"Tạo tài khoản":"Đăng nhập",true,()->{
            JSONObject a=signup?obj("name",val(name),"email",val(email),"pw",pw.getText().toString(),"role",role):
                obj("email",val(email),"pw",pw.getText().toString());
            request(signup?"signup":"login",a,r->{me=r.optJSONObject("me");reload();},null);
        });
        button(c,signup?"Đã có tài khoản? Đăng nhập":"Tạo tài khoản mới",false,()->emailAuth(!signup,null));
    }
    private void reload(){request("load",obj(),r->{data=r;me=r.optJSONObject("me");if(me==null)auth(false,null);else home();},null);}
    private String role(){return me==null?"":me.optString("role");}
    private void home(){
        screen("home","Tìm thợ");label(content,"Xin chào, "+me.optString("name"),20);
        LinearLayout c=card();
        if(!role().equals("tho"))button(c,"🔎 Tìm thợ gần tôi",true,this::services);
        if(role().equals("tho")||role().equals("sup"))button(c,role().equals("tho")?"Hồ sơ thợ của tôi":"Gian hàng của tôi",false,this::editProfile);
        button(c,"Chợ",false,this::market);
        button(c,"Tin nhắn",false,this::chats);
        button(c,"Thông báo",false,this::notifications);
        button(c,"Cá nhân",false,this::account);
        button(c,"Làm mới",false,this::reload);
        button(c,"Đăng xuất",false,()->request("logout",obj(),r->{api.clear();me=null;data=obj();auth(false,null);},null));
    }
    private void accountRow(LinearLayout list,String symbol,String title,String detail,Runnable action,boolean danger){
        LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(13),dp(10),dp(13),dp(10));row.setMinimumHeight(dp(60));
        TextView icon=new TextView(this);icon.setText(symbol);icon.setTextSize(20);icon.setGravity(Gravity.CENTER);
        icon.setTextColor(danger?0xffb42318:gold);icon.setBackground(shape(danger?0xffffefeb:0xfffff1cb,11,0));
        row.addView(icon,dp(40),dp(40));
        LinearLayout copy=column();copy.setPadding(dp(12),0,dp(8),0);
        TextView t=label(copy,title,16);t.setTypeface(null,Typeface.BOLD);if(danger)t.setTextColor(0xffb42318);
        if(!detail.isEmpty())label(copy,detail,14);
        row.addView(copy,new LinearLayout.LayoutParams(0,-2,1));
        if(action!=null){
            TextView arrow=new TextView(this);arrow.setText("›");arrow.setTextSize(24);arrow.setTextColor(muted);row.addView(arrow);
            row.setOnClickListener(v->action.run());row.setFocusable(true);
        }
        if(list.getChildCount()>0){View line=new View(this);line.setBackgroundColor(0xffe9dfc8);list.addView(line,-1,dp(1));}
        list.addView(row);
    }
    private LinearLayout accountSection(String title){
        TextView h=label(content,title,18);h.setTypeface(null,Typeface.BOLD);h.setPadding(0,dp(18),0,dp(2));
        LinearLayout c=card();c.setPadding(0,0,0,0);return c;
    }
    private void loadAccountAvatar(ImageView image,String path){
        if(path==null || !path.matches("/api/img\\?id=[a-f0-9]{24}"))return;
        network.execute(()->{
            java.net.HttpURLConnection connection=null;
            try{
                connection=(java.net.HttpURLConnection)new java.net.URL(BuildConfig.API_BASE+path).openConnection();
                connection.setInstanceFollowRedirects(false);connection.setConnectTimeout(10000);connection.setReadTimeout(10000);
                if(connection.getResponseCode()!=200)return;
                java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();
                try(java.io.InputStream in=connection.getInputStream()){
                    byte[] buf=new byte[8192];int n;
                    while((n=in.read(buf))!=-1){if(out.size()+n>1048576)return;out.write(buf,0,n);}
                }
                byte[] bytes=out.toByteArray();
                android.graphics.BitmapFactory.Options options=new android.graphics.BitmapFactory.Options();
                options.inJustDecodeBounds=true;android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);
                if(options.outWidth<=0||options.outHeight<=0)return;
                options.inSampleSize=1;
                while(options.outWidth/options.inSampleSize>512||options.outHeight/options.inSampleSize>512)options.inSampleSize*=2;
                options.inJustDecodeBounds=false;
                android.graphics.Bitmap bitmap=android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.length,options);
                if(bitmap!=null)main.post(()->{if(!isFinishing()&&!isDestroyed())image.setImageBitmap(bitmap);});
            }catch(Exception ignored){}finally{if(connection!=null)connection.disconnect();}
        });
    }
    private void account(){
        screen("account","Cá nhân");String roleName=role().equals("biz")?"Người thuê thợ":role().equals("tho")?"Thợ dịch vụ 24/7":"Nhà phân phối";
        LinearLayout hero=card();hero.setGravity(Gravity.CENTER_HORIZONTAL);
        TextView avatar=new TextView(this);String name=me.optString("name","T");
        avatar.setText(name.isEmpty()?"T":name.substring(0,name.offsetByCodePoints(0,1)));
        avatar.setTextSize(30);avatar.setGravity(Gravity.CENTER);avatar.setTextColor(gold);
        avatar.setBackground(shape(0xffffedb5,40,0xffe4cb85));
        FrameLayout avatarFrame=new FrameLayout(this);
        avatarFrame.setBackground(shape(0xffffedb5,40,0xffe4cb85));avatarFrame.setClipToOutline(true);
        avatarFrame.addView(avatar,new FrameLayout.LayoutParams(-1,-1));
        ImageView photo=new ImageView(this);photo.setScaleType(ImageView.ScaleType.CENTER_CROP);
        avatarFrame.addView(photo,new FrameLayout.LayoutParams(-1,-1));hero.addView(avatarFrame,dp(72),dp(72));
        String avatarPath=me.optString("logo");
        JSONArray workers=data.optJSONArray("workers");
        if(!role().equals("biz")&&workers!=null)for(int i=0;i<workers.length();i++){
            JSONObject worker=workers.optJSONObject(i);
            if(worker!=null&&worker.optString("email").equals(me.optString("id"))&&!worker.optString("photo").isEmpty()){
                avatarPath=worker.optString("photo");break;
            }
        }
        loadAccountAvatar(photo,avatarPath);
        TextView title=label(hero,name,21);title.setTypeface(null,Typeface.BOLD);title.setGravity(Gravity.CENTER);
        TextView badge=label(hero,roleName,15);badge.setTextColor(gold);badge.setGravity(Gravity.CENTER);
        JSONArray convs=data.optJSONArray("convs");TextView count=label(hero,(convs==null?0:convs.length())+" cuộc trò chuyện",15);
        count.setGravity(Gravity.CENTER);
        LinearLayout info=accountSection("Thông tin tài khoản");
        accountRow(info,"●","Tên hiển thị",name,null,false);
        accountRow(info,"◇","Vai trò",roleName,null,false);
        if(!role().equals("biz"))accountRow(info,"▤",role().equals("sup")?"Gian hàng":"Hồ sơ và vị trí","Cập nhật thông tin",this::editProfile,false);
        LinearLayout activity=accountSection("Hoạt động");
        if(!role().equals("tho"))accountRow(activity,"⌕","Tìm thợ gần bạn","Chọn dịch vụ cần tìm",this::services,false);
        accountRow(activity,"▢","Chợ","Xem gian hàng",this::market,false);
        accountRow(activity,"✉","Tin nhắn","Cuộc trò chuyện của bạn",this::chats,false);
        accountRow(activity,"♧","Thông báo","Tin nhắn và yêu cầu thuê",this::notifications,false);
        LinearLayout security=accountSection("Tài khoản và bảo mật");
        accountRow(security,"◇","Đổi mật khẩu","",this::changePassword,false);
        accountRow(security,"ⓘ","Chính sách quyền riêng tư","",()->openPrivacy(),false);
        LinearLayout session=accountSection("Phiên đăng nhập");
        accountRow(session,"→","Đăng xuất","",()->request("logout",obj(),r->{api.clear();me=null;data=obj();auth(false,null);},null),false);
        accountRow(session,"×","Xóa tài khoản","",()->new AlertDialog.Builder(this)
            .setMessage("Xóa vĩnh viễn tài khoản và dữ liệu liên quan?")
            .setNegativeButton("Hủy",null).setPositiveButton("Xóa",(d,n)->request("delete_account",obj(),r->{
                api.clear();me=null;data=obj();auth(false,null);
            },null)).show(),true);
    }
    private void openPrivacy(){
        try{
            startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(BuildConfig.API_BASE+"/privacy.html")));
        }catch(Exception e){notice("Không mở được chính sách quyền riêng tư.");}
    }
    private void changePassword(){
        LinearLayout form=column();form.setPadding(dp(18),0,dp(18),dp(12));
        EditText old=field(form,"Mật khẩu hiện tại","",true),pw=field(form,"Mật khẩu mới","",true),
            repeat=field(form,"Nhập lại mật khẩu","",true);
        new AlertDialog.Builder(this).setTitle("Đổi mật khẩu").setView(form).setNegativeButton("Hủy",null)
            .setPositiveButton("Lưu",(d,n)->{
                if(pw.getText().length()<6||!pw.getText().toString().equals(repeat.getText().toString())){
                    notice("Mật khẩu mới cần từ 6 ký tự và phải nhập trùng nhau.");return;
                }
                request("password_change",obj("old",old.getText().toString(),"pw",pw.getText().toString()),
                    r->notice("Đã đổi mật khẩu."),null);
            }).show();
    }
    private void back(){if(me==null)auth(false,null);else home();}
    @Override public void onBackPressed(){if(!page.equals("home")&&!page.equals("auth"))back();else super.onBackPressed();}
    private void topBack(){button(content,"← Trang chính",false,this::back);}
    private void services(){
        screen("services","Chọn dịch vụ");topBack();
        for(int i=0;i<catalog.length();i++){
            JSONObject g=catalog.optJSONObject(i);if(g==null)continue;
            LinearLayout c=card();label(c,g.optString("icon")+" "+g.optString("name"),19);
            JSONArray sections=g.optJSONArray("sections");if(sections==null)continue;
            for(int j=0;j<sections.length();j++){JSONObject sec=sections.optJSONObject(j);if(sec==null)continue;
                button(c,sec.optString("icon")+" "+sec.optString("name"),false,()->tasks(g,sec));}
        }
    }
    private void tasks(JSONObject g,JSONObject sec){
        screen("tasks",sec.optString("name"));button(content,"← Dịch vụ",false,this::services);
        JSONArray tasks=sec.optJSONArray("tasks");if(tasks==null)return;
        for(int i=0;i<tasks.length();i++){JSONArray t=tasks.optJSONArray(i);if(t==null)continue;
            button(content,t.optString(1)+" "+t.optString(0),false,()->{
                group=g.optString("name");task=t.optString(0);searchLocation();
            });
        }
    }
    private void searchLocation(){
        screen("nearby","Thợ gần bạn");label(content,task,20);label(content,"Đang lấy vị trí…",16);
        locate(l->nearby(l.getLatitude(),l.getLongitude(),""),()->nearbyFallback());
    }
    private void nearby(double lat,double lng,String city){
        JSONObject a=city.isEmpty()?obj("group",group,"task",task,"lat",lat,"lng",lng):obj("group",group,"task",task,"city",city);
        request("service_nearby",a,r->{
            screen("results",task);button(content,"← Chọn dịch vụ",false,this::services);
            JSONArray items=r.optJSONArray("items");if(items==null||items.length()==0){label(content,"Chưa có thợ phù hợp trong khu vực.",16);return;}
            for(int i=0;i<items.length();i++){JSONObject w=items.optJSONObject(i);if(w!=null)workerCard(w);}
        },null);
    }
    private void nearbyFallback(){
        screen("location-fallback","Tìm thợ theo khu vực");label(content,task,19);
        label(content,"Chưa lấy được vị trí. Bạn có thể thử lại hoặc nhập tỉnh/thành.",16);
        button(content,"Thử lại định vị",true,this::searchLocation);
        EditText city=field(content,"Tỉnh/thành","",false);
        button(content,"Tìm theo tỉnh/thành",false,()->{if(!val(city).isEmpty())nearby(0,0,val(city));});
        topBack();
    }
    private void workerCard(JSONObject w){
        LinearLayout c=card();label(c,w.optString("name"),20);
        label(c,w.optString("cat")+" · "+w.optString("city"),15);
        if(!w.isNull("distanceKm"))label(c,"Cách khoảng "+w.optString("distanceKm")+" km",15);
        label(c,w.optString("bio"),16);
        if(!role().equals("tho")){
            button(c,"Nhắn tin",false,()->request("conv_add",obj("worker",w.optLong("id")),r->chat(r.optString("id")),null));
            if(w.optString("kind").equals("tho")&&w.optJSONArray("serviceModes")!=null)button(c,"Thuê thợ",true,()->new AlertDialog.Builder(this)
                .setMessage("Xác nhận thuê "+w.optString("name")+"?").setNegativeButton("Hủy",null)
                .setPositiveButton("Thuê",(d,n)->request("hire_start",obj("worker",w.optLong("id")),r->chat(r.optString("conv")),null)).show());
        }
    }
    private void market(){
        screen("market","Chợ");topBack();JSONArray w=data.optJSONArray("workers");
        if(w==null)return;for(int i=0;i<w.length();i++){JSONObject x=w.optJSONObject(i);if(x!=null&&x.optString("kind").equals("shop"))workerCard(x);}
    }
    private void chats(){
        screen("chats","Tin nhắn");topBack();
        request("chats",obj(),r->{JSONArray a=r.optJSONArray("convs");if(a==null)return;
            for(int i=0;i<a.length();i++){JSONObject c=a.optJSONObject(i);if(c==null)continue;
                button(content,role().equals("tho")?c.optString("ownerName"):c.optString("workerName"),false,()->chat(c.optString("id")));}},null);
    }
    private void chat(String id){
        screen("chat:"+id,"Cuộc trò chuyện");button(content,"← Tin nhắn",false,this::chats);
        request("chats",obj(),r->{JSONArray a=r.optJSONArray("convs");JSONObject cv=null;
            if(a!=null)for(int i=0;i<a.length();i++){JSONObject x=a.optJSONObject(i);if(x!=null&&id.equals(x.optString("id")))cv=x;}
            if(cv==null){label(content,"Không tìm thấy cuộc trò chuyện.",16);return;}
            JSONArray msgs=cv.optJSONArray("msgs");if(msgs!=null)for(int i=0;i<msgs.length();i++){
                JSONObject m=msgs.optJSONObject(i);if(m==null)continue;
                LinearLayout c=card();label(c,m.optString("f").equals("o")?"Khách hàng":"Thợ",14);
                label(c,m.optString("t"),16);
                JSONObject offer=m.optJSONObject("offer");
                if(offer!=null){
                    label(c,"Công việc · "+offer.optString("st"),16);
                    if(offer.optString("kind").equals("hire")&&offer.optString("st").equals("active")&&!role().equals("tho")){
                        long message=m.optLong("id");
                        button(c,"Hoàn thành",true,()->rateHire(message,id));
                        button(c,"Hủy lượt thuê",false,()->new AlertDialog.Builder(this).setMessage("Hủy lượt thuê này?")
                            .setNegativeButton("Quay lại",null).setPositiveButton("Hủy thuê",(d,n)->
                                request("hire_end",obj("msg",message,"result","cancel"),z->chat(id),null)).show());
                    }
                }
            }
            EditText input=field(content,"Nhập tin nhắn","",false);
            button(content,"Gửi",true,()->{if(!val(input).isEmpty())request("msg_add",obj("conv",id,"body",val(input)),z->chat(id),null);});
            button(content,"Làm mới tin nhắn",false,()->chat(id));
        },null);
    }
    private void rateHire(long message,String id){
        String[] stars={"1 sao","2 sao","3 sao","4 sao","5 sao"};
        new AlertDialog.Builder(this).setTitle("Đánh giá để hoàn thành")
            .setItems(stars,(d,n)->request("hire_end",obj("msg",message,"result","done","stars",n+1),z->chat(id),null))
            .setNegativeButton("Đóng",null).show();
    }
    private void notifications(){
        screen("notifications","Thông báo");topBack();
        request("notifications_list",obj(),r->{JSONArray a=r.optJSONArray("items");if(a==null)return;
            for(int i=0;i<a.length();i++){JSONObject x=a.optJSONObject(i);if(x==null)continue;LinearLayout c=card();
                label(c,x.optString("title"),18);label(c,x.optString("body"),15);
                if(x.optLong("read_at")==0)button(c,"Đánh dấu đã đọc",false,()->request("notification_read",obj("id",x.optLong("id")),z->notifications(),null));
            }},null);
    }
    private Runnable locationFailure;
    private void locate(LocationAction action,Runnable failure){
        locationAction=action;locationFailure=failure;
        if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED
                &&checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED){
            requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,Manifest.permission.ACCESS_COARSE_LOCATION},41);
            return;
        }
        checkLocationSettings();
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        super.onRequestPermissionsResult(code,permissions,results);
        if(code!=41)return;
        if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED
                ||checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED)checkLocationSettings();
        else {
            failLocation();
            new AlertDialog.Builder(this).setMessage("Cần quyền vị trí để tìm thợ gần bạn. Bạn có thể cấp quyền trong Cài đặt hoặc tìm theo tỉnh/thành.")
                .setNegativeButton("Đóng",null).setPositiveButton("Cài đặt",(d,n)->{
                    Intent i=new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName()));startActivity(i);
                }).show();
        }
    }
    private void checkLocationSettings(){
        LocationRequest req=new LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY,10000).build();
        LocationSettingsRequest settings=new LocationSettingsRequest.Builder().addLocationRequest(req).build();
        LocationServices.getSettingsClient(this).checkLocationSettings(settings)
            .addOnSuccessListener(this,r->fetchLocation())
            .addOnFailureListener(this,e->{
                if(e instanceof ResolvableApiException){
                    try{((ResolvableApiException)e).startResolutionForResult(this,42);return;}
                    catch(android.content.IntentSender.SendIntentException ignored){}
                }
                try{startActivityForResult(new Intent(android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS),43);}
                catch(RuntimeException unavailable){failLocation();}
            });
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(facebookCallbacks!=null)facebookCallbacks.onActivityResult(code,result,data);
        if(code==42){if(result==RESULT_OK)fetchLocation();else failLocation();}
        if(code==43)fetchSystemLocation();
    }
    @SuppressWarnings({"MissingPermission","deprecation"})
    private void fetchSystemLocation(){
        LocationManager manager=(LocationManager)getSystemService(LOCATION_SERVICE);
        String provider;
        try{
            provider=manager.isProviderEnabled(LocationManager.GPS_PROVIDER)
                &&checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED
                ?LocationManager.GPS_PROVIDER:LocationManager.NETWORK_PROVIDER;
            if(!manager.isProviderEnabled(provider)){failLocation();return;}
            LocationListener listener=new LocationListener(){
                public void onLocationChanged(Location l){
                    manager.removeUpdates(this);
                    if(locationAction!=null){LocationAction a=locationAction;locationAction=null;locationFailure=null;a.accept(l);}
                }
                public void onStatusChanged(String p,int s,Bundle b){}
                public void onProviderEnabled(String p){}
                public void onProviderDisabled(String p){}
            };
            manager.requestSingleUpdate(provider,listener,Looper.getMainLooper());
            main.postDelayed(()->{manager.removeUpdates(listener);if(locationAction!=null)failLocation();},20000);
        }catch(RuntimeException e){failLocation();}
    }
    @SuppressWarnings("MissingPermission")
    private void fetchLocation(){
        CancellationTokenSource token=new CancellationTokenSource();
        main.postDelayed(()->token.cancel(),20000);
        try{
            LocationServices.getFusedLocationProviderClient(this)
                .getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY,token.getToken())
                .addOnSuccessListener(this,l->{if(l==null)failLocation();else if(locationAction!=null){
                    LocationAction a=locationAction;locationAction=null;locationFailure=null;a.accept(l);
                }}).addOnFailureListener(this,e->failLocation());
        }catch(SecurityException e){failLocation();}
    }
    private void failLocation(){
        locationAction=null;Runnable f=locationFailure;locationFailure=null;if(f!=null)f.run();
    }
    private void editProfile(){
        boolean shop=role().equals("sup");JSONObject found=null;
        JSONArray workers=data.optJSONArray("workers");
        if(workers!=null)for(int i=0;i<workers.length();i++){
            JSONObject w=workers.optJSONObject(i);
            if(w!=null&&w.optString("email").equals(me.optString("id")))found=w;
        }
        final JSONObject w=found==null?obj():found;
        screen("profile-edit",shop?"Gian hàng của tôi":"Hồ sơ thợ");topBack();
        LinearLayout c=card();
        EditText name=field(c,shop?"Tên gian hàng":"Họ tên",w.optString("name",me.optString("name")),false);
        EditText phone=field(c,"Số điện thoại",w.optString("phone"),false);
        EditText city=field(c,"Tỉnh/thành",w.optString("city"),false);
        EditText addr=field(c,"Địa chỉ",w.optString("addr"),false);
        EditText bio=field(c,"Giới thiệu",w.optString("bio"),false);
        EditText rate=field(c,"Giá nhận việc",w.optString("rate"),false);
        CheckBox published=new CheckBox(this);published.setText("Cho phép hiển thị hồ sơ");published.setChecked(w.optBoolean("pub"));c.addView(published);
        Spinner categories=new Spinner(this);List<String> cats=new ArrayList<>();
        if(shop)Collections.addAll(cats,"Sắt thép","Xi măng, gạch, cát đá","Sơn và chống thấm","Thiết bị vệ sinh","Điện, dây cáp","Ống nước, phụ kiện","Gỗ, nội thất","Kính, nhôm","Vật liệu khác");
        else for(int i=0;i<catalog.length();i++)cats.add(catalog.optJSONObject(i).optString("name"));
        categories.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_spinner_dropdown_item,cats));
        categories.setSelection(Math.max(0,cats.indexOf(w.optString("cat"))));c.addView(categories);
        Map<String,CheckBox> checks=new LinkedHashMap<>();
        if(!shop){
            label(c,"Công việc có thể nhận",17);
            Set<String> selected=new HashSet<>();JSONArray old=w.optJSONArray("serviceTasks");
            if(old!=null)for(int i=0;i<old.length();i++)selected.add(old.optString(i));
            for(int i=0;i<catalog.length();i++){
                JSONObject g=catalog.optJSONObject(i);JSONArray sections=g.optJSONArray("sections");
                for(int j=0;sections!=null&&j<sections.length();j++){
                    JSONArray ts=sections.optJSONObject(j).optJSONArray("tasks");
                    for(int k=0;ts!=null&&k<ts.length();k++){
                        String t=ts.optJSONArray(k).optString(0);
                        CheckBox box=new CheckBox(this);box.setText(t);box.setChecked(selected.contains(t));
                        box.setTag(g.optString("name"));c.addView(box);checks.put(t,box);
                    }
                }
            }
        }
        final double[] coords={w.isNull("serviceLat")?Double.NaN:w.optDouble("serviceLat"),
                w.isNull("serviceLng")?Double.NaN:w.optDouble("serviceLng")};
        if(!shop)button(c,"📍 Đặt vị trí hoạt động",false,()->locate(l->{
            coords[0]=l.getLatitude();coords[1]=l.getLongitude();
            label(c,"Đã lấy vị trí",15);
            network.execute(()->{
                String cityName="";
                try{
                    List<Address> list=new Geocoder(this,new Locale("vi","VN")).getFromLocation(coords[0],coords[1],1);
                    if(list!=null&&!list.isEmpty())cityName=list.get(0).getAdminArea();
                }catch(Exception ignored){}
                final String result=cityName;
                main.post(()->{if(page.equals("profile-edit")&&result!=null&&!result.isEmpty())city.setText(result);});
            });
        },()->notice("Chưa lấy được vị trí. Bạn có thể nhập tỉnh/thành.")));
        button(c,"Lưu hồ sơ",true,()->{
            try{
                JSONArray tasks=new JSONArray(),groups=new JSONArray(),modes=new JSONArray();
                Set<String> gs=new LinkedHashSet<>();
                for(Map.Entry<String,CheckBox> entry:checks.entrySet())if(entry.getValue().isChecked()){
                    tasks.put(entry.getKey());gs.add((String)entry.getValue().getTag());
                }
                for(String g:gs)groups.put(g);
                if(!shop){modes.put("service_247");if(tasks.length()==0){notice("Chọn ít nhất một công việc.");return;}}
                String cat=shop?String.valueOf(categories.getSelectedItem()):gs.iterator().next();
                JSONObject cv=obj("serviceModes",modes,"serviceSkills",groups,"serviceTasks",tasks);
                for(String k:new String[]{"work","edu","cert","award"})
                    if(w.optJSONArray(k)!=null)cv.put(k,w.optJSONArray(k));
                if(w.has("workType"))cv.put("workType",w.optString("workType"));
                if(!Double.isNaN(coords[0])&&!Double.isNaN(coords[1])){cv.put("serviceLat",coords[0]);cv.put("serviceLng",coords[1]);}
                long id=w.optLong("id",0);if(id==0)id=(new java.security.SecureRandom().nextLong() & ((1L<<52)-1))+1;
                JSONObject profile=obj("id",id,"name",val(name),"cat",cat,"city",val(city),"addr",val(addr),
                    "bio",val(bio),"rate",val(rate),"negot",val(rate).isEmpty(),"photo",w.optString("photo"),
                    "skills",w.optJSONArray("skills")==null?new JSONArray():w.optJSONArray("skills"),
                    "pub",published.isChecked(),"listed",w.optBoolean("listed"),
                    "albums",w.optJSONArray("albums")==null?new JSONArray():w.optJSONArray("albums"),"cv",cv);
                request("worker_save",obj("w",profile,"c",obj("phone",val(phone),"cmail",w.optString("cmail"),
                    "ref",w.optJSONArray("ref")==null?new JSONArray():w.optJSONArray("ref")),"s",obj()),
                    r->{notice("Đã lưu hồ sơ.");reload();},null);
            }catch(Exception e){notice("Không lưu được hồ sơ.");}
        });
    }
}
