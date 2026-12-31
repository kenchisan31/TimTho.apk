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
    private final ExecutorService images = Executors.newFixedThreadPool(3);
    private final Handler main = new Handler(Looper.getMainLooper());
    private Api api;
    private LinearLayout root, content;
    private ScrollView scroll;
    private LinearLayout noticePreviousRoot,noticePreviousContent;
    private ScrollView noticePreviousScroll;
    private String noticePreviousPage="";
    private boolean noticeUnread=false;
    private String noticeSearch="";
    private JSONArray noticeItems=new JSONArray();
    private JSONObject data = new JSONObject(), me;
    private JSONArray catalog = new JSONArray();
    private String page = "", group = "", task = "";
    private CallbackManager facebookCallbacks;
    private String facebookRole="login";
    private final int gold=0xffa77700, ink=0xff29271f, muted=0xff686359, bg=0xfffaf7ef;
    private boolean resumed=false,noticePolling=false;
    private AlertDialog centerNotice;
    private JSONObject pendingNotice;
    private final Runnable noticeTick=new Runnable(){public void run(){
        if(!resumed||isFinishing()||isDestroyed())return;
        pollNotices();if(page.equals("notifications"))drawNoticeRows();main.postDelayed(this,15000);
    }};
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
    @Override protected void onResume(){super.onResume();resumed=true;main.removeCallbacks(noticeTick);main.post(noticeTick);}
    @Override protected void onPause(){resumed=false;main.removeCallbacks(noticeTick);super.onPause();}
    @Override public void onWindowFocusChanged(boolean focus){super.onWindowFocusChanged(focus);if(focus)main.post(this::showPendingNotice);}
    @Override protected void onDestroy(){main.removeCallbacksAndMessages(null);if(centerNotice!=null)centerNotice.dismiss();network.shutdownNow();images.shutdownNow();super.onDestroy();}
    private int dp(float n){return Math.round(n*getResources().getDisplayMetrics().density);}
    private GradientDrawable shape(int color,int radius,int stroke){
        GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));
        if(stroke!=0)d.setStroke(dp(1),stroke);return d;
    }
    private LinearLayout column(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);return l;}
    private boolean tabPage(String key){return key.equals("feed")||key.equals("home")||key.equals("mine")||key.equals("market")||key.equals("chats")||key.equals("account");}
    private TextView textView(String text,int size,int color,boolean bold){
        TextView t=new TextView(this);t.setText(text);t.setTextSize(size);t.setTextColor(color);
        if(bold)t.setTypeface(null,Typeface.BOLD);return t;
    }
    private void screen(String key,String title){
        page=key;root=column();root.setBackgroundColor(bg);setContentView(root);
        if(Build.VERSION.SDK_INT>=30)root.setOnApplyWindowInsetsListener((v,insets)->{
            android.graphics.Insets bars=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.ime());
            v.setPadding(bars.left,bars.top,bars.right,bars.bottom);return insets;
        });
        LinearLayout header=new LinearLayout(this);header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(16),dp(8),dp(16),dp(8));header.setBackgroundColor(0xfffffbef);
        if(key.equals("notifications")){
            TextView back=textView("←",25,gold,true);back.setGravity(Gravity.CENTER);
            back.setContentDescription("Quay lại");header.addView(back,dp(42),dp(42));back.setOnClickListener(v->notificationBack());
            TextView titleView=textView("Thông báo",23,ink,true);titleView.setPadding(dp(8),0,0,0);
            header.addView(titleView,new LinearLayout.LayoutParams(0,-2,1));
        }else if(tabPage(key)||key.equals("auth")||key.equals("loading")||me!=null){
            ImageView logo=new ImageView(this);logo.setImageResource(R.drawable.logo_worker);
            logo.setScaleType(ImageView.ScaleType.FIT_CENTER);header.addView(logo,dp(36),dp(36));
            TextView h=textView("Tìm thợ",23,gold,true);h.setPadding(dp(9),0,0,0);
            header.addView(h,new LinearLayout.LayoutParams(0,-2,1));
            if(me!=null&&!key.equals("notifications")){
                ImageView bell=new ImageView(this);bell.setImageResource(R.drawable.notification_bell);bell.setPadding(dp(9),dp(8),dp(9),dp(8));
                bell.setContentDescription("Thông báo");header.addView(bell,dp(42),dp(40));
                bell.setOnClickListener(v->notifications());
            }
        }else{
            TextView h=textView(title,22,gold,true);header.addView(h);
        }
        root.addView(header,-1,-2);View line=new View(this);line.setBackgroundColor(0xffe9dfc8);root.addView(line,-1,dp(1));
        scroll=new ScrollView(this);scroll.setFillViewport(false);root.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        content=column();content.setPadding(dp(16),dp(12),dp(16),dp(24));scroll.addView(content);
        if(me!=null&&!key.startsWith("chat:")&&!key.equals("notifications")){
            String selected=role().equals("sup")&&(key.equals("mine")||key.equals("profile-edit"))?"account":tabPage(key)?key:key.equals("profile-edit")?"mine":key.startsWith("jobs:")||key.equals("job-form")?"account":"home";
            addTabs(selected);
        }
    }
    private void addTabs(String key){
        LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER_VERTICAL);bar.setBackgroundColor(Color.WHITE);
        List<String[]> tabs=new ArrayList<>();tabs.add(new String[]{"feed","📰","Bảng tin"});
        if(role().equals("tho"))tabs.add(new String[]{"mine","📍","Vị trí"});
        if(!role().equals("tho"))tabs.add(new String[]{"home","🔎","Tìm thợ"});
        tabs.add(new String[]{"market","🧱","Chợ"});tabs.add(new String[]{"chats","💬","Tin nhắn"});tabs.add(new String[]{"account","👤","Cá nhân"});
        for(String[] tab:tabs){
            LinearLayout item=column();item.setGravity(Gravity.CENTER);item.setPadding(0,dp(5),0,dp(5));
            TextView icon=textView(tab[1],22,ink,false);icon.setGravity(Gravity.CENTER);item.addView(icon);
            TextView caption=textView(tab[2],12,key.equals(tab[0])?gold:muted,key.equals(tab[0]));caption.setGravity(Gravity.CENTER);item.addView(caption);
            item.setSelected(key.equals(tab[0]));item.setOnClickListener(v->{switch(tab[0]){
                case "feed":feed();break;case "mine":myHub();break;case "home":serviceHome();break;case "market":market();break;case "chats":chats();break;default:account();}});
            bar.addView(item,new LinearLayout.LayoutParams(0,dp(54),1));
        }
        root.addView(bar,-1,-2);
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
    private LinearLayout noticeBody(String message){
        LinearLayout body=column();body.setGravity(Gravity.CENTER_HORIZONTAL);body.setPadding(dp(20),dp(8),dp(20),dp(12));
        ImageView icon=new ImageView(this);icon.setImageResource(R.drawable.notification_bell);icon.setColorFilter(gold);
        icon.setPadding(dp(9),dp(9),dp(9),dp(9));icon.setBackground(shape(0xffffefc1,24,0));body.addView(icon,dp(48),dp(48));
        TextView copy=textView(message,16,muted,false);copy.setGravity(Gravity.CENTER);copy.setPadding(0,dp(14),0,0);body.addView(copy,-1,-2);
        return body;
    }
    private AlertDialog centerDialog(String title,View body,String positive,Runnable action,String negative){
        if(isFinishing()||isDestroyed())return null;
        AlertDialog.Builder b=new AlertDialog.Builder(this).setTitle(title).setView(body);
        b.setPositiveButton(positive,(d,n)->{if(action!=null)action.run();});
        if(negative!=null)b.setNegativeButton(negative,null);
        AlertDialog d=b.create();centerNotice=d;
        d.setOnDismissListener(x->{if(centerNotice==d)centerNotice=null;main.postDelayed(this::showPendingNotice,300);});
        d.show();
        int width=Math.min(getResources().getDisplayMetrics().widthPixels-dp(32),dp(440));
        if(d.getWindow()!=null)d.getWindow().setLayout(width,-2);
        return d;
    }
    private void notice(String text){if(!isFinishing())centerDialog("Thông báo",noticeBody(text==null?"Có lỗi xảy ra.":text),"Đóng",null,null);}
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
    private void auth(boolean signup,String role){
        if(!signup&&role==null){roleChooser();return;}
        emailAuth(signup,role);
    }
    private void facebookLogin(String selectedRole){
        if(!BuildConfig.FACEBOOK_ENABLED){notice("Bản này chưa cấu hình Facebook.");return;}
        facebookRole=selectedRole;
        try{LoginManager.getInstance().logInWithReadPermissions(this,Arrays.asList("public_profile","email"));}
        catch(RuntimeException e){notice("Không mở được Facebook.");}
    }
    private void roleChooser(){
        screen("auth","Tìm thợ");
        LinearLayout c=card();label(c,"BẮT ĐẦU SỬ DỤNG TÌM THỢ",14).setTextColor(gold);
        TextView heading=label(c,"Chọn vai trò của bạn",24);heading.setTypeface(null,Typeface.BOLD);
        label(c,"Chọn một vai trò để tiếp tục bằng Facebook. Vai trò được khóa sau khi tạo tài khoản.",16);
        String[][] roles={{"biz","🏢","Người thuê thợ","Tìm thợ dịch vụ gần bạn"},{"tho","🔧","Thợ dịch vụ 24/7","Nhận việc, quản lý hồ sơ và vị trí"},{"sup","🏪","Nhà phân phối","Mở gian hàng, tìm thợ và trao đổi trực tiếp"}};
        for(String[] r:roles){
            LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER_VERTICAL);row.setPadding(dp(12),dp(12),dp(12),dp(12));
            row.setBackground(shape(Color.WHITE,14,0xffe5d9bd));
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(10);c.addView(row,lp);
            TextView icon=textView(r[1],23,gold,false);icon.setGravity(Gravity.CENTER);icon.setBackground(shape(0xffffefc6,12,0));row.addView(icon,dp(42),dp(42));
            LinearLayout copy=column();copy.setPadding(dp(10),0,dp(4),0);TextView name=label(copy,r[2],17);name.setTypeface(null,Typeface.BOLD);label(copy,r[3],14);
            row.addView(copy,new LinearLayout.LayoutParams(0,-2,1));row.addView(textView("›",24,gold,false));
            row.setOnClickListener(v->facebookLogin(r[0]));
        }
        button(c,"Dùng email thay vì Facebook",false,()->emailRoles());
        button(c,"Đã có tài khoản? Đăng nhập",false,()->emailAuth(false,null));
    }
    private void emailRoles(){
        screen("email-roles","Tạo tài khoản");label(content,"Chọn vai trò khi đăng ký",20);
        for(String[] r:new String[][]{{"biz","Người thuê thợ"},{"tho","Thợ dịch vụ 24/7"},{"sup","Nhà phân phối"}})
            button(content,r[1],false,()->emailAuth(true,r[0]));
        button(content,"Quay lại",false,this::roleChooser);
    }
    private void emailAuth(boolean signup,String role){
        screen("email-auth",signup?"Tạo tài khoản":"Đăng nhập bằng email");
        LinearLayout c=card();EditText name=signup?field(c,"Họ tên / Tên doanh nghiệp","",false):null;
        EditText email=field(c,"Email","",false),pw=field(c,"Mật khẩu","",true);
        button(c,signup?"Tạo tài khoản":"Đăng nhập",true,()->{
            JSONObject a=signup?obj("name",val(name),"email",val(email),"pw",pw.getText().toString(),"role",role):
                obj("email",val(email),"pw",pw.getText().toString());
            request(signup?"signup":"login",a,r->{me=r.optJSONObject("me");reload();},null);
        });
        button(c,"Quay lại",false,this::roleChooser);
        if(!signup)button(c,"Tạo tài khoản mới",false,this::emailRoles);
    }
    private void reload(){request("load",obj(),r->{data=r;me=r.optJSONObject("me");if(me==null)auth(false,null);else home();},null);}
    private String role(){return me==null?"":me.optString("role");}
    private String normalized(String s){
        return java.text.Normalizer.normalize(s,java.text.Normalizer.Form.NFD)
            .replaceAll("\\p{M}+","").toLowerCase(Locale.ROOT).replace('đ','d');
    }
    private JSONObject myWorker(){
        JSONArray a=data.optJSONArray("workers");
        for(int i=0;a!=null&&i<a.length();i++){JSONObject w=a.optJSONObject(i);if(w!=null&&w.optString("email").equals(me.optString("id")))return w;}
        return null;
    }
    private void home(){
        if(me==null){roleChooser();return;}
        main.removeCallbacks(noticeTick);if(resumed)main.post(noticeTick);
        feed();
    }
    private String feedCity="",feedKind="";
    private int feedGeneration=0;
    private final String[] feedKinds={"","hire","work","share"};
    private final String[] feedLabels={"Tất cả","Tìm thợ","Tìm việc","Chia sẻ nghề"};
    private String feedLabel(String kind){
        for(int i=0;i<feedKinds.length;i++)if(feedKinds[i].equals(kind))return feedLabels[i];
        return "Bài viết";
    }
    private JSONObject feedQuery(JSONObject cursor){
        JSONObject a=obj("city",feedCity,"kind",feedKind,"cursor",cursor);
        return a;
    }
    private void feed(){
        if(me==null){roleChooser();return;}
        screen("feed","Bảng tin");int gen=++feedGeneration;
        heading(content,"Bảng tin việc làm",24);
        label(content,feedCity.isEmpty()?"Bài mới nhất":"Khu vực "+feedCity,15);
        button(content,"＋ Đăng bài viết",true,this::feedCompose);
        LinearLayout tools=horizontal();content.addView(tools,-1,-2);
        compactAction(tools,"Chọn khu vực",false,this::feedChooseCity);
        compactAction(tools,"Làm mới",false,this::feed);
        HorizontalScrollView filters=new HorizontalScrollView(this);filters.setHorizontalScrollBarEnabled(false);
        LinearLayout row=horizontal();filters.addView(row);content.addView(filters,-1,-2);
        for(int i=0;i<feedKinds.length;i++){
            final String kind=feedKinds[i];TextView t=textView(feedLabels[i],15,feedKind.equals(kind)?Color.WHITE:ink,feedKind.equals(kind));
            t.setPadding(dp(14),dp(9),dp(14),dp(9));t.setBackground(shape(feedKind.equals(kind)?gold:Color.WHITE,20,0xffe5d9bd));
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-2,-2);lp.setMargins(0,dp(12),dp(7),dp(4));row.addView(t,lp);
            t.setOnClickListener(v->{feedKind=kind;feed();});
        }
        Button fresh=button(content,"Có bài viết mới · Xem",false,this::feed);fresh.setVisibility(View.GONE);
        LinearLayout results=column();content.addView(results,-1,-2);label(results,"Đang tải…",15);
        feedLoad(results,null,gen,fresh);
    }
    private void feedChooseCity(){
        LinearLayout body=column();body.setPadding(dp(16),0,dp(16),0);
        EditText city=cityField(body,feedCity);
        new AlertDialog.Builder(this).setTitle("Khu vực ưu tiên").setView(body)
            .setNegativeButton("Hủy",null).setNeutralButton("Bỏ lọc",(d,n)->{feedCity="";feed();})
            .setPositiveButton("Áp dụng",(d,n)->{feedCity=val(city);feed();}).show();
    }
    private void feedLoad(LinearLayout results,JSONObject cursor,int gen,Button fresh){
        request("feed_list",feedQuery(cursor),r->{
            if(gen!=feedGeneration)return;if(cursor==null)results.removeAllViews();
            JSONArray a=r.optJSONArray("items");
            if(a==null||a.length()==0){if(cursor==null){label(results,"Chưa có bài phù hợp. Hãy đăng bài đầu tiên.",16);feedWatch(gen,"",fresh);}return;}
            if(cursor==null&&a.optJSONObject(0)!=null)feedWatch(gen,a.optJSONObject(0).optString("id"),fresh);
            for(int i=0;i<a.length();i++){JSONObject p=a.optJSONObject(i);if(p!=null)feedCard(results,p);}
            JSONObject next=r.optJSONObject("next");
            if(next!=null){button(results,"Xem thêm",false,()->{
                if(results.getChildCount()>0)results.removeViewAt(results.getChildCount()-1);
                feedLoad(results,next,gen,fresh);
            });}
        },()->{if(cursor==null){results.removeAllViews();button(results,"Thử tải lại",false,this::feed);}});
    }
    private void feedWatch(int gen,String first,Button fresh){
        main.postDelayed(()->{
            if(isFinishing()||!page.equals("feed")||gen!=feedGeneration)return;
            if(!hasWindowFocus()){feedWatch(gen,first,fresh);return;}
            JSONObject query=feedQuery(null);try{query.put("headOnly",true);}catch(JSONException ignored){}
            network.execute(()->{
                try{JSONObject r=api.call("feed_list",query);JSONArray a=r.optJSONArray("items");
                    String id=a!=null&&a.optJSONObject(0)!=null?a.optJSONObject(0).optString("id"):"";
                    main.post(()->{if(page.equals("feed")&&gen==feedGeneration){
                        if(!id.isEmpty()&&!id.equals(first))fresh.setVisibility(View.VISIBLE);
                        feedWatch(gen,first,fresh);
                    }});
                }catch(Exception ignored){main.post(()->{if(page.equals("feed")&&gen==feedGeneration)feedWatch(gen,first,fresh);});}
            });
        },60000);
    }
    private void feedCard(LinearLayout parent,JSONObject p){
        LinearLayout c=column();c.setPadding(dp(14),dp(12),dp(14),dp(12));c.setBackground(shape(Color.WHITE,16,0xffe5d9bd));
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(10);parent.addView(c,lp);
        LinearLayout head=horizontal();c.addView(head,-1,-2);avatar(head,p,46);
        LinearLayout copy=column();copy.setPadding(dp(10),0,0,0);head.addView(copy,new LinearLayout.LayoutParams(0,-2,1));
        heading(copy,p.optString("author"),17);label(copy,p.optString("city"),14);
        String tag=feedLabel(p.optString("kind"))+(p.optBoolean("boosted")?" · Được quảng bá":"");
        if(!p.isNull("distanceKm"))tag+=" · Khoảng "+p.optInt("distanceKm")+" km";
        label(c,tag,14).setTextColor(gold);heading(c,p.optString("title"),19);label(c,p.optString("body"),16);
        JSONArray photos=p.optJSONArray("photos");List<String> urls=new ArrayList<>();
        for(int i=0;photos!=null&&i<photos.length();i++)urls.add(photos.optString(i));
        if(!urls.isEmpty()){
            LinearLayout strip=null;
            for(int i=0;i<Math.min(4,urls.size());i++){
                if(i%2==0){strip=horizontal();c.addView(strip,-1,dp(120));}
                final int index=i;FrameLayout frame=new FrameLayout(this);
                LinearLayout.LayoutParams ip=new LinearLayout.LayoutParams(0,-1,1);ip.setMargins(dp(2),dp(2),dp(2),dp(2));strip.addView(frame,ip);
                ImageView image=new ImageView(this);image.setScaleType(ImageView.ScaleType.CENTER_CROP);frame.addView(image,new FrameLayout.LayoutParams(-1,-1));
                loadAccountAvatar(image,urls.get(i));frame.setOnClickListener(v->showGallery(p.optString("title"),urls,index));
                if(i==3&&urls.size()>4){TextView more=textView("+"+(urls.size()-3),25,Color.WHITE,true);more.setGravity(Gravity.CENTER);more.setBackgroundColor(0x88000000);frame.addView(more,new FrameLayout.LayoutParams(-1,-1));}
                if(i==0&&urls.size()==1)ip.weight=2;
            }
        }
        String id=p.optString("id");TextView stats=label(c,feedReactionSummary(p)+" · "+p.optInt("comments")+" bình luận",14);
        stats.setOnClickListener(v->feedComments(id));
        LinearLayout actions=horizontal();c.addView(actions,-1,-2);
        compactAction(actions,feedReactionLabel(feedMineReaction(p)),false,()->{
            Button like=(Button)actions.getChildAt(0);String mine=feedMineReaction(p);
            feedPostReaction(p,mine.isEmpty()?"like":null,like,stats);
        });
        Button like=(Button)actions.getChildAt(0);
        like.setOnLongClickListener(v->{feedReactionPicker(v,feedMineReaction(p),k->feedPostReaction(p,k,like,stats));return true;});
        compactAction(actions,"⌄",false,()->feedReactionPicker(like,feedMineReaction(p),k->feedPostReaction(p,k,like,stats)));
        compactAction(actions,"Bình luận "+p.optInt("comments"),false,()->feedComments(id));
        compactAction(actions,p.optBoolean("mine")?"Xóa":"Báo cáo",false,()->{
            if(p.optBoolean("mine"))new AlertDialog.Builder(this).setMessage("Xóa bài viết này?")
                .setNegativeButton("Hủy",null).setPositiveButton("Xóa",(d,n)->request("feed_delete",obj("id",id),r->feed(),null)).show();
            else feedReport(id);
        });
    }
    private final String[] reactionKeys={"like","love","care","haha","wow","sad","angry"};
    private final String[] reactionIcons={"👍","❤️","🥰","😂","😮","😢","😡"};
    private final String[] reactionNames={"Thích","Yêu thích","Quan tâm","Haha","Ngạc nhiên","Buồn","Phẫn nộ"};
    private int reactionIndex(String key){for(int i=0;i<reactionKeys.length;i++)if(reactionKeys[i].equals(key))return i;return 0;}
    private String feedMineReaction(JSONObject p){return p.isNull("myReaction")?"":p.optString("myReaction","");}
    private String feedReactionLabel(String key){int i=reactionIndex(key);return reactionIcons[i]+" "+reactionNames[i];}
    private String feedReactionSummary(JSONObject p){
        JSONArray a=p.optJSONArray("reactions");StringBuilder s=new StringBuilder();int count=0;
        for(int i=0;a!=null&&i<a.length();i++){JSONObject x=a.optJSONObject(i);if(x!=null){s.append(reactionIcons[reactionIndex(x.optString("kind"))]);count+=x.optInt("count");}}
        return count==0?"Chưa có cảm xúc":s+" "+count;
    }
    private void feedSetReaction(JSONObject p,String kind){
        Map<String,Integer> counts=new LinkedHashMap<>();JSONArray a=p.optJSONArray("reactions");
        for(int i=0;a!=null&&i<a.length();i++){JSONObject x=a.optJSONObject(i);if(x!=null)counts.put(x.optString("kind"),x.optInt("count"));}
        String old=feedMineReaction(p);if(!old.isEmpty())counts.put(old,Math.max(0,counts.getOrDefault(old,0)-1));
        if(kind!=null)counts.put(kind,counts.getOrDefault(kind,0)+1);
        JSONArray next=new JSONArray();int total=0;
        for(Map.Entry<String,Integer> entry:counts.entrySet())if(entry.getValue()>0){next.put(obj("kind",entry.getKey(),"count",entry.getValue()));total+=entry.getValue();}
        try{p.put("reactions",next);p.put("myReaction",kind==null?JSONObject.NULL:kind);p.put("likes",total);}catch(JSONException ignored){}
    }
    private void feedReactionPicker(View anchor,String selected,java.util.function.Consumer<String> choose){
        LinearLayout row=horizontal();row.setPadding(dp(3),dp(3),dp(3),dp(3));row.setBackground(shape(Color.WHITE,24,0xffe5d9bd));
        int width=Math.min(getResources().getDisplayMetrics().widthPixels-dp(16),dp(310));
        PopupWindow popup=new PopupWindow(row,width,dp(48),true);popup.setBackgroundDrawable(shape(Color.WHITE,24,0xffe5d9bd));popup.setElevation(dp(6));popup.setOutsideTouchable(true);
        for(int i=0;i<reactionKeys.length;i++){
            String key=reactionKeys[i];TextView icon=textView(reactionIcons[i],22,gold,false);icon.setGravity(Gravity.CENTER);icon.setContentDescription(reactionNames[i]);
            if(key.equals(selected))icon.setBackground(shape(0xffffefc6,20,0));
            row.addView(icon,new LinearLayout.LayoutParams(0,-1,1));
            icon.setOnClickListener(v->{popup.dismiss();choose.accept(key.equals(selected)?null:key);});
        }
        popup.showAsDropDown(anchor,0,-anchor.getHeight()-dp(52));
    }
    private void feedPostReaction(JSONObject p,String kind,Button button,TextView stats){
        button.setEnabled(false);JSONObject args=obj("id",p.optString("id"),"liked",kind!=null);
        if(kind!=null)try{args.put("reaction",kind);}catch(JSONException ignored){}
        request("feed_like",args,r->{feedSetReaction(p,kind);button.setText(feedReactionLabel(feedMineReaction(p)));
            stats.setText(feedReactionSummary(p)+" · "+p.optInt("comments")+" bình luận");button.setEnabled(true);},()->button.setEnabled(true));
    }
    private void feedCompose(){
        LinearLayout form=column();form.setPadding(dp(16),dp(8),dp(16),dp(12));
        ScrollView sc=new ScrollView(this);sc.addView(form);
        Spinner kind=new Spinner(this);kind.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,new String[]{"Tìm thợ","Tìm việc","Chia sẻ nghề"}));form.addView(kind);
        EditText title=field(form,"Tiêu đề","",false),body=multiField(form,"Nội dung công việc","");
        EditText city=cityField(form,feedCity);List<String> photos=new ArrayList<>();
        TextView photoStatus=label(form,"Chưa chọn ảnh",14);
        button(form,"Chọn tối đa 6 ảnh",false,()->pickPhotos(6,urls->{photos.clear();photos.addAll(urls);photoStatus.setText(photos.size()+" ảnh đã chọn");}));
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle("Đăng bài viết").setView(sc)
            .setNegativeButton("Hủy",null).setPositiveButton("Đăng bài",null).create();
        dialog.show();dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            if(val(title).isEmpty()||val(body).isEmpty()||val(city).isEmpty()){notice("Nhập tiêu đề, nội dung và tỉnh/thành.");return;}
            JSONObject a=obj("kind",feedKinds[kind.getSelectedItemPosition()+1],"title",val(title),"body",val(body),"city",val(city),"photos",new JSONArray(photos));
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
            request("feed_publish",a,r->{feedCity="";feedKind="";dialog.dismiss();feed();},
                ()->dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true));
        });
    }
    private void feedComments(String id){
        Dialog dialog=new Dialog(this);dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        LinearLayout body=column();body.setPadding(dp(14),dp(8),dp(14),dp(12));body.setBackground(shape(0xfffffdf8,20,0xffe5d9bd));
        View handle=new View(this);handle.setBackground(shape(0xffc7c0b2,4,0));
        LinearLayout.LayoutParams hp=new LinearLayout.LayoutParams(dp(38),dp(4));hp.gravity=Gravity.CENTER_HORIZONTAL;body.addView(handle,hp);
        LinearLayout head=horizontal();body.addView(head,-1,-2);
        TextView title=heading(head,"Bình luận",21);title.setLayoutParams(new LinearLayout.LayoutParams(0,-2,1));
        TextView close=textView("×",26,gold,true);close.setGravity(Gravity.CENTER);head.addView(close,dp(42),dp(42));close.setOnClickListener(v->dialog.dismiss());
        ScrollView scroll=new ScrollView(this);LinearLayout list=column();scroll.addView(list);
        body.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout icons=horizontal();body.addView(icons,-1,dp(43));
        TextView target=label(body,"",14);target.setVisibility(View.GONE);
        LinearLayout composer=horizontal();body.addView(composer,-1,-2);
        EditText input=new EditText(this);input.setSingleLine(true);input.setHint("Viết bình luận…");input.setTextSize(16);
        input.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(1000)});
        input.setPadding(dp(12),0,dp(12),0);input.setBackground(shape(0xfff4f1e9,22,0));
        composer.addView(input,new LinearLayout.LayoutParams(0,dp(46),1));
        Button send=new Button(this);send.setText("Gửi");send.setAllCaps(false);send.setTextColor(gold);composer.addView(send,dp(62),dp(46));
        for(String symbol:reactionIcons){TextView icon=textView(symbol,21,gold,false);icon.setGravity(Gravity.CENTER);icons.addView(icon,new LinearLayout.LayoutParams(0,-1,1));
            icon.setOnClickListener(v->{int start=Math.max(0,input.getSelectionStart()),end=Math.max(start,input.getSelectionEnd());
                if(input.length()+symbol.length()<=1000)input.getText().replace(start,end,symbol);input.requestFocus();});}
        class ThreadView {
            final List<JSONObject> items=new ArrayList<>();final Set<String> expanded=new HashSet<>();
            JSONObject parent=null,next=null;boolean changed=false;
            void reply(JSONObject c){
                parent=c;target.setVisibility(c==null?View.GONE:View.VISIBLE);
                target.setText(c==null?"":"Đang trả lời "+c.optString("author")+" · Hủy");
                input.setHint(c==null?"Viết bình luận…":"Trả lời "+c.optString("author")+"…");
                if(c!=null){input.requestFocus();input.post(()->((android.view.inputmethod.InputMethodManager)getSystemService(INPUT_METHOD_SERVICE)).showSoftInput(input,android.view.inputmethod.InputMethodManager.SHOW_IMPLICIT));}
            }
            String rootId(JSONObject c,Map<String,JSONObject> map){
                Set<String> seen=new HashSet<>();String p=c.isNull("parentId")?"":c.optString("parentId");
                while(!p.isEmpty()&&map.containsKey(p)&&seen.add(p)){c=map.get(p);p=c.isNull("parentId")?"":c.optString("parentId");}
                return c.optString("id");
            }
            void react(JSONObject c,String kind,TextView control){
                control.setEnabled(false);JSONObject args=obj("id",id,"commentId",c.optString("id"),"reaction",kind==null?JSONObject.NULL:kind);
                request("feed_comment_react",args,r->{feedSetReaction(c,kind);control.setText(feedReactionSummary(c));control.setEnabled(true);},()->control.setEnabled(true));
            }
            void row(JSONObject c,int depth){
                LinearLayout line=horizontal();line.setPadding(dp(Math.min(depth,2)*14),dp(7),0,dp(4));list.addView(line,-1,-2);
                avatar(line,obj("name",c.optString("author"),"photo",c.optString("photo","")),36);
                LinearLayout col=column();col.setPadding(dp(8),0,0,0);line.addView(col,new LinearLayout.LayoutParams(0,-2,1));
                LinearLayout bubble=column();bubble.setPadding(dp(10),dp(7),dp(10),dp(7));bubble.setBackground(shape(0xfff4f1e9,15,0));col.addView(bubble,-1,-2);
                heading(bubble,c.optString("author"),15);
                if(!c.isNull("parentId"))label(bubble,"Trả lời "+c.optString("parentName",""),13);
                label(bubble,c.optString("body"),16);
                LinearLayout actions=horizontal();col.addView(actions,-1,-2);
                TextView answer=textView("Trả lời",14,gold,true);answer.setPadding(dp(8),dp(5),dp(8),dp(5));actions.addView(answer);answer.setOnClickListener(v->reply(c));
                TextView reaction=textView(feedReactionSummary(c),14,gold,false);reaction.setPadding(dp(5),dp(5),dp(5),dp(5));actions.addView(reaction);
                reaction.setContentDescription("Chọn cảm xúc bình luận");
                reaction.setOnClickListener(v->feedReactionPicker(v,feedMineReaction(c),k->react(c,k,reaction)));
                reaction.setOnLongClickListener(v->{feedReactionPicker(v,feedMineReaction(c),k->react(c,k,reaction));return true;});
            }
            void draw(){
                list.removeAllViews();Map<String,JSONObject> map=new LinkedHashMap<>();
                for(JSONObject c:items)map.put(c.optString("id"),c);
                Map<String,List<JSONObject>> groups=new LinkedHashMap<>();
                for(JSONObject c:items){String root=rootId(c,map);if(!root.equals(c.optString("id")))groups.computeIfAbsent(root,k->new ArrayList<>()).add(c);}
                if(items.isEmpty())label(list,"Chưa có bình luận. Hãy là người đầu tiên.",15);
                for(JSONObject c:items){
                    String key=c.optString("id");if(!rootId(c,map).equals(key))continue;
                    row(c,0);List<JSONObject> replies=groups.get(key);
                    if(replies!=null&&!replies.isEmpty()){
                        boolean open=expanded.contains(key);
                        TextView toggle=label(list,open?"⌃ Ẩn câu trả lời":"⌄ Xem "+replies.size()+" câu trả lời",14);
                        toggle.setTextColor(gold);toggle.setPadding(dp(44),dp(4),0,dp(5));
                        toggle.setOnClickListener(v->{if(open)expanded.remove(key);else expanded.add(key);draw();});
                        if(open)for(JSONObject child:replies)row(child,1);
                    }
                }
                if(next!=null){Button more=button(list,"Xem thêm bình luận",false,()->load(next));more.setAllCaps(false);}
            }
            void load(JSONObject cursor){
                request("feed_comments",cursor==null?obj("id",id):obj("id",id,"cursor",cursor),r->{
                    JSONArray a=r.optJSONArray("items");for(int i=0;a!=null&&i<a.length();i++){
                        JSONObject c=a.optJSONObject(i);if(c!=null&&items.stream().noneMatch(x->x.optString("id").equals(c.optString("id"))))items.add(c);
                    }
                    next=r.optJSONObject("next");draw();
                },()->{if(items.isEmpty()){list.removeAllViews();button(list,"Thử tải lại",false,()->load(cursor));}});
            }
            void submit(){
                String text=val(input);if(text.isEmpty())return;send.setEnabled(false);
                JSONObject args=parent==null?obj("id",id,"body",text):obj("id",id,"body",text,"parentId",parent.optString("id"));
                request("feed_comment",args,r->{
                    JSONObject c=r.optJSONObject("item");if(c!=null)items.add(c);
                    if(parent!=null){Map<String,JSONObject> map=new HashMap<>();for(JSONObject x:items)map.put(x.optString("id"),x);expanded.add(rootId(parent,map));}
                    changed=true;input.setText("");reply(null);send.setEnabled(true);draw();scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN));
                },()->send.setEnabled(true));
            }
        }
        ThreadView thread=new ThreadView();target.setOnClickListener(v->thread.reply(null));send.setOnClickListener(v->thread.submit());
        dialog.setContentView(body);Window win=dialog.getWindow();
        if(win!=null){win.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.TRANSPARENT));win.setGravity(Gravity.BOTTOM);
            win.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE|WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);}
        dialog.setOnDismissListener(x->{if(thread.changed&&page.equals("feed"))feed();});
        dialog.show();if(win!=null)win.setLayout(-1,Math.round(getResources().getDisplayMetrics().heightPixels*.82f));
        thread.load(null);
    }
    private void feedReport(String id){
        LinearLayout box=column();box.setPadding(dp(16),0,dp(16),0);EditText reason=field(box,"Lý do báo cáo","",false);
        new AlertDialog.Builder(this).setTitle("Báo cáo bài viết").setView(box).setNegativeButton("Hủy",null)
            .setPositiveButton("Gửi",(d,n)->{if(!val(reason).isEmpty())request("feed_report",obj("id",id,"reason",val(reason)),r->notice("Đã gửi báo cáo."),null);}).show();
    }
    private void myHub(){
        boolean shop=role().equals("sup");screen("mine",shop?"Gian hàng":"Vị trí & hồ sơ");
        heading(content,shop?"Gian hàng của tôi":"Thông tin của tôi",24);
        JSONObject w=myWorker();
        if(w==null){
            LinearLayout c=card();label(c,shop?"Mở gian hàng để giới thiệu vật liệu và trao đổi với khách.":"Tạo hồ sơ dịch vụ 24/7 để khách tìm được bạn.",16);
            button(c,shop?"Mở gian hàng":"Tạo hồ sơ thợ",true,this::editProfile);
        }else{
            if(!shop){LinearLayout status=card();heading(status,availability(w),18);
                label(status,"Trạng thái được cập nhật khi khách thuê, hoàn thành hoặc hủy lượt thuê.",15);
                if(!w.optBoolean("busy"))button(status,"📍 Cập nhật vị trí nhận việc",false,this::refreshWorkerLocation);}
            LinearLayout c=card(),row=horizontal();c.addView(row);avatar(row,w,72);
            LinearLayout copy=column();copy.setPadding(dp(12),0,0,0);row.addView(copy,new LinearLayout.LayoutParams(0,-2,1));
            heading(copy,w.optString("name"),21);label(copy,w.optString("cat")+" · "+w.optString("city"),15);
            if(!shop){label(c,rateText(w)+" · "+stars(w),16);listText(c,"Công việc nhận",w.optJSONArray("serviceTasks"));}
            else listText(c,"Sản phẩm chính",w.optJSONArray("skills"));
            if(!w.optString("bio").isEmpty())label(c,w.optString("bio"),16);
            button(c,"Xem hồ sơ",false,()->detailProfile(w));
            button(c,shop?"Sửa gian hàng":"Sửa thông tin",true,this::editProfile);
        }
        button(content,"Tìm dự án đang triển khai",false,()->jobs(false));
    }
    private void refreshWorkerLocation(){
        locate(l->request("worker_location_save",obj("lat",l.getLatitude(),"lng",l.getLongitude()),r->{
            JSONObject w=myWorker();if(w!=null){w.put("serviceLat",l.getLatitude());w.put("serviceLng",l.getLongitude());w.put("serviceLocationAt",r.optLong("locationAt"));}
            myHub();notice("Đã cập nhật vị trí nhận việc.");
        },null),()->notice("Chưa lấy được vị trí. Kiểm tra GPS rồi thử lại."));
    }
    private void jobs(boolean mine){
        screen("jobs:"+mine,mine?"Dự án của tôi":"Tìm dự án");
        heading(content,mine?"Dự án của tôi":"Dự án đang triển khai",24);
        if(mine)button(content,"＋ Đăng dự án",true,()->jobForm(null));
        else label(content,"Xem dự án phù hợp và trao đổi với chủ dự án.",16);
        EditText search=field(content,"Tìm dự án, khu vực, chủ dự án","",false);
        LinearLayout results=column();content.addView(results);
        Runnable draw=()->{
            results.removeAllViews();JSONArray a=data.optJSONArray("jobs");int count=0;
            for(int i=0;a!=null&&i<a.length();i++){
                JSONObject j=a.optJSONObject(i);if(j==null||mine!=j.optString("by").equals(me.optString("id")))continue;
                String hay=normalized(j.optString("title")+" "+j.optString("city")+" "+j.optString("byName")+" "+j.optString("cat"));
                if(!hay.contains(normalized(val(search))))continue;
                LinearLayout c=column();c.setPadding(dp(14),dp(12),dp(14),dp(12));c.setBackground(shape(Color.WHITE,16,0xffe5d9bd));
                LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(10);results.addView(c,lp);
                heading(c,j.optString("title"),19);label(c,j.optString("byName")+" · "+j.optString("cat"),15);
                label(c,"📍 "+j.optString("city")+" · "+j.optString("budget"),15);
                if(j.optBoolean("done"))label(c,"Đã hoàn thành",15);
                button(c,"Xem dự án",false,()->jobDetail(j,mine));count++;
            }
            if(count==0)label(results,"Chưa có dự án phù hợp.",16);
        };
        draw.run();search.addTextChangedListener(new android.text.TextWatcher(){
            public void beforeTextChanged(CharSequence s,int st,int c,int a){}
            public void onTextChanged(CharSequence s,int st,int b,int c){draw.run();}
            public void afterTextChanged(android.text.Editable e){}
        });
    }
    private void jobDetail(JSONObject j,boolean mine){
        screen("job:"+j.optLong("id"),"Thông tin dự án");button(content,"← Dự án",false,()->jobs(mine));
        LinearLayout c=card();heading(c,j.optString("title"),23);
        label(c,j.optString("byName")+" · "+j.optString("cat"),16);
        label(c,"📍 "+j.optString("addr")+" · "+j.optString("city"),16);
        mapButton(c,j.optString("addr")+" "+j.optString("city"));
        label(c,"💰 "+j.optString("budget")+" · "+j.optString("days"),16);
        heading(c,"Mô tả công việc",18);label(c,j.optString("desc"),16);
        List<String> photos=new ArrayList<>();JSONArray ps=j.optJSONArray("photos");
        for(int i=0;ps!=null&&i<ps.length();i++)if(ps.optString(i).matches("/api/img\\?id=[a-f0-9]{24}"))photos.add(ps.optString(i));
        if(!photos.isEmpty()){
            ImageView image=new ImageView(this);image.setScaleType(ImageView.ScaleType.CENTER_CROP);c.addView(image,-1,dp(140));
            loadAccountAvatar(image,photos.get(0));image.setOnClickListener(v->showGallery(j.optString("title"),photos,0));
            button(c,"Xem "+photos.size()+" ảnh dự án",false,()->showGallery(j.optString("title"),photos,0));
        }
        if(mine){
            button(c,"Sửa dự án",false,()->jobForm(j));
            if(j.optLong("chosen")>0&&!j.optBoolean("done"))button(c,"Xác nhận hoàn thành",true,()->new AlertDialog.Builder(this)
                .setMessage("Xác nhận công việc đã hoàn thành?").setNegativeButton("Hủy",null)
                .setPositiveButton("Xác nhận",(d,n)->request("job_done_confirm",obj("job",j.optLong("id")),r->reload(),null)).show());
            button(c,"Xóa dự án",false,()->new AlertDialog.Builder(this).setMessage("Xóa dự án này?")
                .setNegativeButton("Hủy",null).setPositiveButton("Xóa",(d,n)->request("job_delete",obj("id",j.optLong("id")),r->reload(),null)).show());
            JSONArray bids=j.optJSONArray("bids");if(bids!=null)for(int i=0;i<bids.length();i++){
                JSONObject bid=bids.optJSONObject(i);if(bid==null)continue;long wid=bid.optLong("w");
                LinearLayout b=card();heading(b,"Báo giá · "+bid.optString("p"),17);label(b,bid.optString("m"),15);
                button(b,"Xem hồ sơ thợ",false,()->openWorkerId(wid));
                if(!j.optBoolean("done"))button(b,"Chọn thợ",true,()->{
                    try{JSONObject payload=new JSONObject(j.toString());payload.put("chosen",wid);
                        request("job_save",obj("j",payload),r->reload(),null);
                    }catch(JSONException e){notice("Không cập nhật được dự án.");}
                });
            }
        }else if(role().equals("tho")){
            JSONObject meW=myWorker();
            if(meW==null)button(c,"Tạo hồ sơ trước",true,this::editProfile);
            else if(j.optLong("chosen")==meW.optLong("id")&&!j.optBoolean("done"))
                button(c,"Báo đã hoàn thành",true,()->request("job_done_request",obj("job",j.optLong("id")),r->reload(),null));
            else button(c,"Gửi báo giá",true,()->bidDialog(j,meW));
        }else if(role().equals("sup")){
            JSONObject meW=myWorker();if(meW==null)button(c,"Mở gian hàng trước",true,this::editProfile);
            else button(c,"Nhắn chủ dự án",true,()->request("conv_add",obj("worker",meW.optLong("id"),"owner",j.optString("by")),r->chat(r.optString("id")),null));
        }
    }
    private void bidDialog(JSONObject j,JSONObject w){
        LinearLayout form=column();form.setPadding(dp(16),0,dp(16),dp(12));
        EditText price=field(form,"Giá đề xuất","",false),msg=field(form,"Lời nhắn","",false);
        new AlertDialog.Builder(this).setTitle("Gửi báo giá").setView(form).setNegativeButton("Hủy",null)
            .setPositiveButton("Gửi",(d,n)->request("bid_add",obj("job",j.optLong("id"),"worker",w.optLong("id"),
                "price",val(price),"msg",val(msg)),r->{notice("Đã gửi báo giá.");reload();},null)).show();
    }
    private void jobForm(JSONObject j){
        boolean edit=j!=null;JSONObject old=edit?j:obj();screen("job-form",edit?"Sửa dự án":"Đăng dự án");
        button(content,"← Dự án của tôi",false,()->jobs(true));LinearLayout c=card();
        EditText title=field(c,"Tên dự án",old.optString("title"),false);
        Spinner cat=new Spinner(this);List<String> cats=Arrays.asList("Thợ cơ khí","Thợ điện","Kỹ sư công trình","May mặc","Nhôm kính & cơ khí","Quảng cáo & in ấn");
        cat.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,cats));cat.setSelection(Math.max(0,cats.indexOf(old.optString("cat"))));c.addView(cat);
        EditText city=cityField(c,old.optString("city")),addr=field(c,"Địa chỉ cụ thể",old.optString("addr"),false);
        EditText budget=field(c,"Ngân sách",old.optString("budget"),false),days=field(c,"Số công dự kiến",old.optString("days"),false);
        EditText desc=field(c,"Mô tả công việc",old.optString("desc"),false);desc.setSingleLine(false);desc.setMinLines(4);
        List<String> photos=new ArrayList<>();JSONArray arr=old.optJSONArray("photos");for(int i=0;arr!=null&&i<arr.length();i++)photos.add(arr.optString(i));
        LinearLayout thumbs=column();c.addView(thumbs);Runnable[] render=new Runnable[1];
        render[0]=()->{thumbs.removeAllViews();for(int i=0;i<photos.size();i++){final int n=i;
            ImageView im=new ImageView(this);im.setScaleType(ImageView.ScaleType.CENTER_CROP);thumbs.addView(im,dp(100),dp(70));
            loadAccountAvatar(im,photos.get(i));button(thumbs,"Xóa ảnh",false,()->{photos.remove(n);render[0].run();});}};
        render[0].run();button(c,"Thêm ảnh dự án",false,()->{
            if(photos.size()>=4){notice("Tối đa 4 ảnh.");return;}
            pickPhotos(4-photos.size(),urls->{photos.addAll(urls);render[0].run();});
        });
        button(c,edit?"Lưu dự án":"Đăng dự án",true,()->{
            if(val(title).isEmpty()||val(city).isEmpty()){notice("Nhập tên và tỉnh/thành dự án.");return;}
            long id=edit?old.optLong("id"):(new java.security.SecureRandom().nextLong()&((1L<<52)-1))+1;
            JSONObject payload=obj("id",id,"title",val(title),"cat",String.valueOf(cat.getSelectedItem()),"city",val(city),
                "addr",val(addr),"budget",val(budget).isEmpty()?"Thỏa thuận":val(budget),"days",val(days),"desc",val(desc),
                "photos",new JSONArray(photos),"chosen",old.optLong("chosen"));
            request("job_save",obj("j",payload),r->{notice("Đã lưu dự án.");reload();},null);
        });
    }    private void serviceHome(){
        if(me==null){roleChooser();return;}
        screen("home","Tìm thợ");
        TextView eyebrow=label(content,"TÌM THỢ · DỊCH VỤ 24/7",15);eyebrow.setPadding(0,dp(10),0,0);
        TextView title=label(content,"Dịch vụ phổ biến",25);title.setTypeface(null,Typeface.BOLD);
        label(content,"Chọn nhóm hoặc thiết bị, sau đó chọn công việc cần làm.",16);
        EditText search=new EditText(this);search.setSingleLine(true);search.setTextSize(16);
        search.setHint("⚲   Nhập tên dịch vụ cần tìm");search.setPadding(dp(15),0,dp(15),0);
        search.setBackground(shape(Color.WHITE,16,0xffc8dcef));
        LinearLayout.LayoutParams sp=new LinearLayout.LayoutParams(-1,dp(56));sp.topMargin=dp(10);content.addView(search,sp);
        LinearLayout results=column();content.addView(results);drawCatalog(results,"");
        search.addTextChangedListener(new android.text.TextWatcher(){
            public void beforeTextChanged(CharSequence s,int st,int c,int a){}
            public void onTextChanged(CharSequence s,int st,int b,int c){drawCatalog(results,s.toString());}
            public void afterTextChanged(android.text.Editable e){}
        });
        if(role().equals("biz"))button(content,"Dự án của tôi",false,()->jobs(true));
    }
    private void drawCatalog(LinearLayout parent,String query){
        parent.removeAllViews();String q=normalized(query.trim());int iconIndex=0;
        for(int i=0;i<catalog.length();i++){
            JSONObject g=catalog.optJSONObject(i);if(g==null)continue;
            JSONArray sections=g.optJSONArray("sections");if(sections==null)continue;
            List<JSONObject> shown=new ArrayList<>();List<Integer> indices=new ArrayList<>();
            for(int j=0;j<sections.length();j++){
                JSONObject sec=sections.optJSONObject(j);int index=iconIndex++;if(sec==null)continue;
                boolean match=q.isEmpty()||normalized(g.optString("name")+" "+sec.optString("name")).contains(q);
                JSONArray ts=sec.optJSONArray("tasks");
                for(int k=0;!match&&ts!=null&&k<ts.length();k++){
                    JSONArray t=ts.optJSONArray(k);if(t!=null&&normalized(t.optString(0)).contains(q))match=true;
                }
                if(match){shown.add(sec);indices.add(index);}
            }
            if(shown.isEmpty())continue;
            LinearLayout panel=column();panel.setPadding(dp(12),dp(12),dp(12),dp(12));panel.setBackground(shape(Color.WHITE,18,0xffdce2e9));
            LinearLayout.LayoutParams pp=new LinearLayout.LayoutParams(-1,-2);pp.topMargin=dp(14);parent.addView(panel,pp);
            LinearLayout head=new LinearLayout(this);head.setGravity(Gravity.CENTER_VERTICAL);
            View stripe=new View(this);stripe.setBackground(shape(0xff6fa3e7,4,0));head.addView(stripe,dp(5),dp(26));
            TextView ht=textView(g.optString("name"),19,ink,true);ht.setPadding(dp(10),0,0,0);head.addView(ht);panel.addView(head);
            LinearLayout row=null;
            for(int j=0;j<((shown.size()+2)/3)*3;j++){
                if(j%3==0){row=new LinearLayout(this);LinearLayout.LayoutParams rp=new LinearLayout.LayoutParams(-1,-2);rp.topMargin=dp(10);panel.addView(row,rp);}
                FrameLayout slot=new FrameLayout(this);LinearLayout.LayoutParams sl=new LinearLayout.LayoutParams(0,-2,1);sl.setMargins(dp(3),0,dp(3),0);row.addView(slot,sl);
                if(j>=shown.size()){slot.setVisibility(View.INVISIBLE);continue;}
                JSONObject sec=shown.get(j);int index=indices.get(j);
                LinearLayout tile=column();tile.setBackground(shape(0xffe7eef7,13,0));tile.setClipToOutline(true);
                LinearLayout upper=column();upper.setGravity(Gravity.CENTER);upper.setBackgroundColor(0xffdbe8f7);
                ImageView icon=new ImageView(this);int res=getResources().getIdentifier("service_icon_"+index,"drawable",getPackageName());
                if(res!=0)icon.setImageResource(res);upper.addView(icon,dp(42),dp(42));tile.addView(upper,-1,dp(54));
                TextView caption=textView(sec.optString("name"),13,0xff203040,true);caption.setGravity(Gravity.CENTER);
                caption.setPadding(dp(4),0,dp(4),0);tile.addView(caption,-1,dp(52));slot.addView(tile);
                tile.setOnClickListener(v->{if(g.optString("name").equals("Chống thấm dột")){
                    JSONArray ts=sec.optJSONArray("tasks");if(ts!=null&&ts.length()>0){group=g.optString("name");task=ts.optJSONArray(0).optString(0);searchLocation();}
                }else taskDialog(g,sec);});
            }
        }
        if(parent.getChildCount()==0){TextView t=textView("Không tìm thấy dịch vụ phù hợp.",15,muted,false);t.setPadding(0,dp(15),0,0);parent.addView(t);}
    }
    private void taskDialog(JSONObject g,JSONObject sec){
        JSONArray ts=sec.optJSONArray("tasks");if(ts==null)return;
        LinearLayout body=column();body.setPadding(dp(10),dp(10),dp(10),dp(14));
        ScrollView sc=new ScrollView(this);sc.addView(body);
        AlertDialog dialog=new AlertDialog.Builder(this).setTitle(sec.optString("name")).setView(sc).setNegativeButton("Đóng",null).create();
        LinearLayout row=null;
        for(int i=0;i<((ts.length()+2)/3)*3;i++){
            if(i%3==0){row=new LinearLayout(this);body.addView(row);}
            LinearLayout cell=column();LinearLayout.LayoutParams cp=new LinearLayout.LayoutParams(0,dp(108),1);cp.setMargins(dp(3),dp(5),dp(3),dp(5));row.addView(cell,cp);
            if(i>=ts.length()){cell.setVisibility(View.INVISIBLE);continue;}
            JSONArray t=ts.optJSONArray(i);if(t==null)continue;
            cell.setGravity(Gravity.CENTER);cell.setBackground(shape(0xffe2ecf8,12,0));
            TextView icon=textView(t.optString(1,"🔧"),23,gold,false);icon.setGravity(Gravity.CENTER);cell.addView(icon);
            TextView label=textView(t.optString(0)+(t.optInt(2)==1?" · Nhanh":""),13,ink,true);label.setGravity(Gravity.CENTER);cell.addView(label);
            cell.setOnClickListener(v->{dialog.dismiss();group=g.optString("name");task=t.optString(0);searchLocation();});
        }
        dialog.show();
    }
    private java.util.function.Consumer<List<String>> pendingPhotos;
    private void pickPhotos(int maximum,java.util.function.Consumer<List<String>> callback){
        pendingPhotos=callback;
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT);intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("image/*");intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,maximum>1);
        try{startActivityForResult(intent,44);photoLimit=maximum;}
        catch(RuntimeException e){pendingPhotos=null;notice("Không mở được thư viện ảnh.");}
    }
    private int photoLimit=1;
    private String encodePhoto(Uri uri) throws Exception{
        android.graphics.Bitmap bitmap;
        if(Build.VERSION.SDK_INT>=28){
            android.graphics.ImageDecoder.Source src=android.graphics.ImageDecoder.createSource(getContentResolver(),uri);
            bitmap=android.graphics.ImageDecoder.decodeBitmap(src,(decoder,info,source)->{
                int w=info.getSize().getWidth(),h=info.getSize().getHeight(),max=Math.max(w,h);
                if(max>900)decoder.setTargetSize(Math.max(1,w*900/max),Math.max(1,h*900/max));
                decoder.setAllocator(android.graphics.ImageDecoder.ALLOCATOR_SOFTWARE);
            });
        }else{
            android.graphics.BitmapFactory.Options o=new android.graphics.BitmapFactory.Options();o.inJustDecodeBounds=true;
            try(java.io.InputStream in=getContentResolver().openInputStream(uri)){android.graphics.BitmapFactory.decodeStream(in,null,o);}
            if(o.outWidth<=0||o.outHeight<=0)throw new java.io.IOException("Ảnh không hợp lệ.");
            o.inSampleSize=1;while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>1200)o.inSampleSize*=2;
            o.inJustDecodeBounds=false;
            try(java.io.InputStream in=getContentResolver().openInputStream(uri)){bitmap=android.graphics.BitmapFactory.decodeStream(in,null,o);}
        }
        if(bitmap==null)throw new java.io.IOException("Không đọc được ảnh.");
        java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();
        bitmap.compress(android.graphics.Bitmap.CompressFormat.JPEG,78,out);bitmap.recycle();
        if(out.size()>1040000)throw new java.io.IOException("Ảnh quá lớn.");
        return "data:image/jpeg;base64,"+android.util.Base64.encodeToString(out.toByteArray(),android.util.Base64.NO_WRAP);
    }
    private void handlePhotos(int result,Intent intent){
        java.util.function.Consumer<List<String>> callback=pendingPhotos;pendingPhotos=null;
        if(result!=RESULT_OK||intent==null||callback==null)return;
        List<Uri> uris=new ArrayList<>();ClipData clip=intent.getClipData();
        if(clip!=null){for(int i=0;i<Math.min(photoLimit,clip.getItemCount());i++)uris.add(clip.getItemAt(i).getUri());}
        else if(intent.getData()!=null)uris.add(intent.getData());
        if(uris.isEmpty())return;
        String origin=page;ProgressDialog progress=ProgressDialog.show(this,"","Đang tải ảnh lên…",true,false);
        network.execute(()->{
            try{
                List<String> urls=new ArrayList<>();
                for(Uri uri:uris){JSONObject r=api.call("upload",obj("data",encodePhoto(uri)));urls.add(r.getString("url"));}
                main.post(()->{if(!isFinishing()){progress.dismiss();if(page.equals(origin))callback.accept(urls);}});
            }catch(Exception e){main.post(()->{if(!isFinishing()){progress.dismiss();notice(e.getMessage()==null?"Không tải được ảnh.":e.getMessage());}});}
        });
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
        images.execute(()->{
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
        if(role().equals("biz")){
            avatarFrame.setContentDescription("Đổi ảnh đại diện");
            avatarFrame.setOnClickListener(v->pickPhotos(1,urls->request("profile_save",obj("logo",urls.get(0)),r->reload(),null)));
        }
        TextView title=label(hero,name,21);title.setTypeface(null,Typeface.BOLD);title.setGravity(Gravity.CENTER);
        TextView badge=label(hero,roleName,15);badge.setTextColor(gold);badge.setGravity(Gravity.CENTER);
        JSONArray convs=data.optJSONArray("convs");TextView count=label(hero,(convs==null?0:convs.length())+" cuộc trò chuyện",15);
        count.setGravity(Gravity.CENTER);
        LinearLayout info=accountSection("Thông tin tài khoản");
        accountRow(info,"●","Tên hiển thị",name,null,false);
        accountRow(info,"◇","Vai trò",roleName,null,false);
        if(role().equals("sup"))accountRow(info,"▤","Quản lý gian hàng","Tạo hoặc sửa thông tin cửa hàng",this::myHub,false);
        else if(role().equals("tho"))accountRow(info,"▤","Hồ sơ và vị trí","Cập nhật thông tin",this::editProfile,false);
        LinearLayout activity=accountSection("Hoạt động");
        if(!role().equals("tho"))accountRow(activity,"⌕","Tìm thợ gần bạn","Chọn dịch vụ cần tìm",this::services,false);
        accountRow(activity,"▢","Chợ","Xem gian hàng",this::market,false);
        accountRow(activity,"✉","Tin nhắn","Cuộc trò chuyện của bạn",this::chats,false);
        accountRow(activity,"♧","Thông báo","Tin nhắn và yêu cầu thuê",this::notifications,false);
        if(role().equals("biz"))accountRow(activity,"▤","Dự án của tôi","Đăng và quản lý dự án",()->jobs(true),false);
        else accountRow(activity,"▤","Tìm dự án","Xem dự án đang triển khai",()->jobs(false),false);
        LinearLayout security=accountSection("Tài khoản và bảo mật");
        accountRow(security,"◇","Đổi mật khẩu","",this::changePassword,false);
        accountRow(security,"ⓘ","Chính sách quyền riêng tư","",()->openPrivacy(),false);
        LinearLayout session=accountSection("Phiên đăng nhập");
        accountRow(session,"→","Đăng xuất","",()->request("logout",obj(),r->{api.clear();me=null;data=obj();auth(false,null);},null),false);
        accountRow(session,"×","Xóa tài khoản","",this::confirmAccountDeletion,true);
    }
    private void confirmAccountDeletion(){
        request("account_work_pending",obj(),r->{
            JSONArray items=r.optJSONArray("items");
            if(items!=null&&items.length()>0){
                String[] names=new String[items.length()];
                for(int i=0;i<items.length();i++)names[i]=items.optJSONObject(i).optString("title")+" · Mở tin nhắn";
                new AlertDialog.Builder(this).setTitle("Còn công việc chưa kết thúc")
                    .setMessage("Hãy chọn Hoàn thành hoặc Hủy đơn trong Tin nhắn trước khi xóa tài khoản.")
                    .setItems(names,(d,n)->{
                        JSONObject item=items.optJSONObject(n);
                        request("account_work_open",obj("type",item.optString("type"),"id",item.optString("id")),x->chat(x.optString("conv")),null);
                    }).setNegativeButton("Quay lại",null).show();
                return;
            }
            new AlertDialog.Builder(this).setMessage("Xóa vĩnh viễn tài khoản và dữ liệu liên quan?")
                .setNegativeButton("Hủy",null).setPositiveButton("Xóa",(d,n)->request("delete_account",obj(),x->{
                    api.clear();me=null;data=obj();auth(false,null);
                },null)).show();
        },null);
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
    @Override public void onBackPressed(){
        if(page.equals("notifications")){notificationBack();return;}
        if(page.equals("auth")||page.equals("feed")||(tabPage(page)&&(page.equals("home")||page.equals("mine")&&role().equals("tho")))){super.onBackPressed();return;}
        if(page.equals("mine")&&role().equals("sup")){account();return;}
        if(page.startsWith("chat:")){chats();return;}
        if((page.startsWith("detail:")||page.startsWith("contact:"))&&detailReturn!=null){Runnable r=detailReturn;detailReturn=null;r.run();return;}
        if(page.equals("profile-edit")){myHub();return;}
        if(page.equals("job-form")){jobs(true);return;}
        if(page.equals("results")||page.equals("location-fallback")){services();return;}
        back();
    }
    private void topBack(){button(content,"← Trang chính",false,this::back);}
    private void services(){serviceHome();}
    private void searchLocation(){
        screen("nearby","Thợ gần bạn");label(content,task,20);label(content,"Đang lấy vị trí…",16);
        locate(l->nearby(l.getLatitude(),l.getLongitude(),""),()->nearbyFallback());
    }
    private JSONArray nearbyItems=new JSONArray();
    private String nearbyCity="";
    private void saveMarketLocation(double lat,double lng,String city){
        network.execute(()->{try{
            api.call("market_location_save",city.isEmpty()?obj("lat",lat,"lng",lng):obj("city",city));
            if(city.isEmpty())images.execute(()->{try{
                double a=Math.round(lat*100.0)/100.0,b=Math.round(lng*100.0)/100.0;
                List<Address> matches=new Geocoder(this,new Locale("vi","VN")).getFromLocation(a,b,1);
                String area=matches==null||matches.isEmpty()?"":matches.get(0).getAdminArea();
                if(area!=null&&!area.isEmpty())network.execute(()->{try{
                    api.call("market_location_save",obj("lat",a,"lng",b,"city",area,"enrich",true));
                }catch(Exception ignored){}});
            }catch(Exception ignored){}});
        }catch(Exception ignored){}});
    }
    private void nearby(double lat,double lng,String city){
        saveMarketLocation(lat,lng,city);
        JSONObject a=city.isEmpty()?obj("group",group,"task",task,"lat",lat,"lng",lng):obj("group",group,"task",task,"city",city);
        request("service_nearby",a,r->{
            nearbyItems=r.optJSONArray("items")==null?new JSONArray():r.optJSONArray("items");
            nearbyCity=city;showNearbyResults();
        },null);
    }
    private void showNearbyResults(){
        screen("results","Thợ gần bạn");
        button(content,"← Chọn lại dịch vụ",false,this::services);
        LinearLayout selected=card();label(selected,"Dịch vụ cần tìm",15);heading(selected,task,20);label(selected,group,15);
        heading(content,nearbyCity.isEmpty()?"Thợ dịch vụ gần bạn":"Thợ dịch vụ tại "+nearbyCity,22);
        label(content,nearbyItems.length()+" hồ sơ phù hợp",15);
        if(nearbyItems.length()==0){LinearLayout c=card();label(c,"Chưa có thợ dịch vụ phù hợp. Hãy thử nhóm dịch vụ hoặc tỉnh/thành khác.",16);}
        for(int i=0;i<nearbyItems.length();i++){JSONObject w=nearbyItems.optJSONObject(i);if(w!=null)workerCard(w);}
        button(content,"Tìm theo tỉnh/thành",false,this::nearbyFallback);
    }
    private void nearbyFallback(){
        screen("location-fallback","Tìm thợ theo khu vực");label(content,task,19);
        label(content,"Chưa lấy được vị trí. Bạn có thể thử lại hoặc nhập tỉnh/thành.",16);
        button(content,"Thử lại định vị",true,this::searchLocation);
        EditText city=field(content,"Tỉnh/thành","",false);
        button(content,"Tìm theo tỉnh/thành",false,()->{if(!val(city).isEmpty())nearby(0,0,val(city));});
        topBack();
    }
    private List<String> photoPaths(JSONObject w){
        LinkedHashSet<String> paths=new LinkedHashSet<>();JSONArray albums=w.optJSONArray("albums");
        for(int i=0;albums!=null&&i<albums.length();i++){
            JSONObject album=albums.optJSONObject(i);JSONArray photos=album==null?null:album.optJSONArray("photos");
            for(int j=0;photos!=null&&j<photos.length();j++){
                JSONObject photo=photos.optJSONObject(j);String src=photo==null?"":photo.optString("src");
                if(src.matches("/api/img\\?id=[a-f0-9]{24}"))paths.add(src);
            }
        }
        return new ArrayList<>(paths);
    }
    private void photoPreview(LinearLayout parent,JSONObject w){
        List<String> photos=photoPaths(w);if(photos.isEmpty())return;
        LinearLayout strip=new LinearLayout(this);LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,dp(86));p.topMargin=dp(10);parent.addView(strip,p);
        for(int i=0;i<Math.min(2,photos.size());i++){
            final int n=i;ImageView image=new ImageView(this);image.setScaleType(ImageView.ScaleType.CENTER_CROP);
            image.setBackground(shape(0xffe5edf5,10,0));image.setClipToOutline(true);
            LinearLayout.LayoutParams ip=new LinearLayout.LayoutParams(0,-1,1);ip.rightMargin=dp(5);strip.addView(image,ip);
            image.setContentDescription("Xem ảnh "+(i+1));loadAccountAvatar(image,photos.get(i));
            image.setOnClickListener(v->showGallery(w.optString("name"),photos,n));
        }
        if(photos.size()>2){
            TextView more=textView("+"+(photos.size()-2)+"\nXem thêm",15,muted,true);more.setGravity(Gravity.CENTER);
            more.setBackground(shape(0xffe9e6df,10,0));strip.addView(more,new LinearLayout.LayoutParams(0,-1,1));
            more.setOnClickListener(v->showGallery(w.optString("name"),photos,2));
        }
    }
    private void showGallery(String title,List<String> photos,int start){
        LinearLayout body=column();body.setPadding(dp(12),dp(12),dp(12),dp(12));
        ImageView image=new ImageView(this);image.setScaleType(ImageView.ScaleType.FIT_CENTER);
        image.setBackgroundColor(0xff242424);body.addView(image,-1,dp(300));
        TextView count=textView("",15,muted,false);count.setGravity(Gravity.CENTER);body.addView(count);
        LinearLayout controls=new LinearLayout(this);body.addView(controls);
        Button prev=new Button(this),next=new Button(this);prev.setText("‹ Trước");next.setText("Sau ›");
        prev.setAllCaps(false);next.setAllCaps(false);controls.addView(prev,new LinearLayout.LayoutParams(0,-2,1));
        controls.addView(next,new LinearLayout.LayoutParams(0,-2,1));
        final int[] index={start},generation={0};
        Runnable draw=()->{
            image.setImageDrawable(null);int current=++generation[0];
            ImageView target=new ImageView(this);
            loadGalleryImage(target,photos.get(index[0]),()->{if(generation[0]==current)image.setImageDrawable(target.getDrawable());});
            count.setText((index[0]+1)+" / "+photos.size());prev.setEnabled(index[0]>0);next.setEnabled(index[0]<photos.size()-1);
        };
        prev.setOnClickListener(v->{if(index[0]>0){index[0]--;draw.run();}});
        next.setOnClickListener(v->{if(index[0]<photos.size()-1){index[0]++;draw.run();}});
        draw.run();new AlertDialog.Builder(this).setTitle(title).setView(body).setPositiveButton("Đóng",null).show();
    }
    private void loadGalleryImage(ImageView target,String path,Runnable done){
        if(!path.matches("/api/img\\?id=[a-f0-9]{24}"))return;
        images.execute(()->{
            java.net.HttpURLConnection c=null;
            try{
                c=(java.net.HttpURLConnection)new java.net.URL(BuildConfig.API_BASE+path).openConnection();
                c.setInstanceFollowRedirects(false);c.setConnectTimeout(10000);c.setReadTimeout(15000);
                if(c.getResponseCode()!=200)return;
                java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();
                try(java.io.InputStream in=c.getInputStream()){
                    byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1){if(out.size()+n>1100000)return;out.write(buf,0,n);}
                }
                byte[] bytes=out.toByteArray();android.graphics.BitmapFactory.Options o=new android.graphics.BitmapFactory.Options();
                o.inJustDecodeBounds=true;android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.length,o);
                if(o.outWidth<=0||o.outHeight<=0)return;o.inSampleSize=1;
                while(o.outWidth/o.inSampleSize>1600||o.outHeight/o.inSampleSize>1600)o.inSampleSize*=2;
                o.inJustDecodeBounds=false;android.graphics.Bitmap bmp=android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.length,o);
                if(bmp!=null)main.post(()->{target.setImageBitmap(bmp);done.run();});
            }catch(Exception ignored){}finally{if(c!=null)c.disconnect();}
        });
    }
    private String initials(String name){
        String n=name==null?"":name.trim();return n.isEmpty()?"?":n.substring(n.lastIndexOf(' ')+1,n.offsetByCodePoints(n.lastIndexOf(' ')+1,1));
    }
    private LinearLayout horizontal(){LinearLayout l=new LinearLayout(this);l.setGravity(Gravity.CENTER_VERTICAL);return l;}
    private TextView heading(LinearLayout parent,String text,int size){
        TextView t=label(parent,text,size);t.setTypeface(null,Typeface.BOLD);return t;
    }
    private void gap(LinearLayout parent,int size){parent.addView(new View(this),1,dp(size));}
    private void avatar(LinearLayout row,JSONObject w,int size){
        FrameLayout frame=new FrameLayout(this);frame.setBackground(shape(0xfff7e9bd,size/2,0xffe8d6a3));frame.setClipToOutline(true);
        TextView letter=textView(initials(w.optString("name")),size/3,gold,true);letter.setGravity(Gravity.CENTER);
        frame.addView(letter,new FrameLayout.LayoutParams(-1,-1));
        ImageView photo=new ImageView(this);photo.setScaleType(ImageView.ScaleType.CENTER_CROP);
        frame.addView(photo,new FrameLayout.LayoutParams(-1,-1));loadAccountAvatar(photo,w.optString("photo"));
        row.addView(frame,dp(size),dp(size));
    }
    private String rateText(JSONObject w){return w.optBoolean("negot")||w.optString("rate").isEmpty()?"Giá thỏa thuận":w.optString("rate");}
    private String availability(JSONObject w){return w.optBoolean("busy")||(w.optJSONArray("active")!=null&&w.optJSONArray("active").length()>0)?"Đang nhận việc":"Đang rảnh";}
    private String stars(JSONObject w){
        JSONArray reviews=w.optJSONArray("reviews");if(reviews==null||reviews.length()==0)return "★ 0.0 · 0 đánh giá";
        double sum=0;for(int i=0;i<reviews.length();i++){JSONObject r=reviews.optJSONObject(i);if(r!=null)sum+=r.optInt("s");}
        return String.format(Locale.US,"★ %.1f · %d đánh giá",sum/reviews.length(),reviews.length());
    }
    private void listText(LinearLayout c,String title,JSONArray values){
        if(values==null||values.length()==0)return;
        gap(c,10);heading(c,title,17);
        List<String> items=new ArrayList<>();for(int i=0;i<values.length();i++)if(!values.optString(i).isEmpty())items.add(values.optString(i));
        label(c,String.join(" · ",items),15);
    }
    private void compactAction(LinearLayout row,String title,boolean primary,Runnable action){
        Button b=new Button(this);b.setText(title);b.setAllCaps(false);b.setTextSize(13);
        b.setMinWidth(0);b.setMinimumWidth(0);b.setPadding(dp(2),0,dp(2),0);
        b.setTextColor(primary?Color.WHITE:gold);b.setBackground(shape(primary?gold:0xfffff8e7,12,primary?0:0xffe5d9bd));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(0,dp(44),1);p.setMargins(dp(2),dp(8),dp(2),0);row.addView(b,p);
        b.setOnClickListener(v->action.run());
    }
    private void taskChips(LinearLayout parent,JSONArray values){
        if(values==null||values.length()==0)return;
        gap(parent,10);heading(parent,"Công việc có thể nhận",17);gap(parent,4);
        int limit=getResources().getDisplayMetrics().widthPixels-dp(68),used=0;
        LinearLayout line=horizontal();parent.addView(line,-1,-2);
        for(int i=0;i<values.length();i++){
            String name=values.optString(i).trim();if(name.isEmpty())continue;
            TextView chip=textView(name,13,0xff70520d,false);chip.setPadding(dp(10),dp(6),dp(10),dp(6));
            chip.setBackground(shape(0xfffff3d4,14,0xffead9ae));
            int width=Math.min(limit,(int)Math.ceil(chip.getPaint().measureText(name))+dp(20));
            if(used>0&&used+width+dp(6)>limit){line=horizontal();parent.addView(line,-1,-2);used=0;}
            LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-2,-2);p.setMargins(0,dp(4),dp(6),dp(2));line.addView(chip,p);used+=width+dp(6);
        }
    }
    private void workerCard(JSONObject w){
        boolean shop=w.optString("kind").equals("shop");
        LinearLayout c=card(),row=horizontal();c.addView(row);avatar(row,w,72);
        LinearLayout copy=column();copy.setPadding(dp(12),0,0,0);row.addView(copy,new LinearLayout.LayoutParams(0,-2,1));
        heading(copy,w.optString("name"),19);label(copy,w.optString("cat")+" · "+w.optString("city"),15);
        if(!shop){
            String distance=w.isNull("distanceKm")?"Cùng khu vực":"Cách bạn khoảng "+w.optString("distanceKm")+" km";
            label(copy,stars(w)+" · "+availability(w),14);label(c,"📍 "+distance+"  ›",14);
            if(!w.isNull("distanceKm")){
                long updated=w.optLong("serviceLocationAt");
                label(c,updated>0?"Vị trí cập nhật "+new java.text.SimpleDateFormat("dd/MM HH:mm",new Locale("vi","VN")).format(new Date(updated)):"Vị trí chưa xác nhận thời điểm",13);
            }
            c.setContentDescription("Xem hồ sơ "+w.optString("name"));c.setOnClickListener(v->detailProfile(w));
            return;
        }else{
            listText(c,"Sản phẩm chính",w.optJSONArray("skills"));
            if(!w.optString("addr").isEmpty())label(c,"📍 "+w.optString("addr"),15);
        }
        if(!w.optString("bio").isEmpty())label(c,w.optString("bio"),15);
        if(shop)photoPreview(c,w);
        button(c,shop?"Xem thông tin nhà phân phối":"Xem hồ sơ",false,()->detailProfile(w));
        if(shop&&!role().equals("tho"))button(c,"Nhắn tin hỏi giá",true,()->openConversation(w));
    }
    private void openConversation(JSONObject w){
        JSONObject mine=myWorker();
        if(role().equals("tho")){
            if(mine==null){notice("Hãy tạo hồ sơ thợ trước khi nhắn tin.");return;}
            request("conv_add",obj("worker",mine.optLong("id"),"owner",w.optString("email")),r->chat(r.optString("id")),null);
        }else request("conv_add",obj("worker",w.optLong("id")),r->chat(r.optString("id")),null);
    }
    private void callWorker(JSONObject w){
        if(w.optString("kind").equals("shop")){dial(w.optString("phone"));return;}
        request("worker_call",obj("worker",w.optLong("id")),r->dial(r.optString("phone")),null);
    }
    private void dial(String phone){
        String safe=phone.replaceAll("[^0-9+]","");
        if(safe.isEmpty()){notice("Chưa có số điện thoại liên hệ.");return;}
        try{startActivity(new Intent(Intent.ACTION_DIAL,Uri.parse("tel:"+safe)));}
        catch(RuntimeException e){notice("Không mở được ứng dụng gọi điện.");}
    }
    private Runnable detailReturn;
    private void detailProfile(JSONObject w){detailProfile(w,null);}
    private void detailProfile(JSONObject w,Runnable returnTo){
        detailReturn=returnTo;
        boolean shop=w.optString("kind").equals("shop");
        screen("detail:"+w.optLong("id"),shop?"Thông tin nhà phân phối":"Hồ sơ thợ");
        button(content,"← Quay lại",false,()->{if(detailReturn!=null){Runnable r=detailReturn;detailReturn=null;r.run();}else if(w.optString("email").equals(me.optString("id")))myHub();else if(shop)market();else if(!group.isEmpty())showNearbyResults();else home();});
        LinearLayout c=card(),row=horizontal();c.addView(row);avatar(row,w,108);
        LinearLayout copy=column();copy.setPadding(dp(12),0,0,0);row.addView(copy,new LinearLayout.LayoutParams(0,-2,1));
        heading(copy,w.optString("name"),22);label(copy,w.optString("cat"),15);
        label(copy,"📍 "+w.optString("city")+(shop?"":" · "+w.optInt("exp")+" năm kinh nghiệm"),15);
        if(!shop)label(copy,stars(w),15);
        if(shop){label(c,"Địa chỉ: "+w.optString("addr"),16);mapButton(c,w.optString("addr")+", "+w.optString("city"));}
        else{
            heading(c,rateText(w),19);label(c,availability(w),15);
            String info=w.optString("gender")+(w.optString("byear").isEmpty()?"":" · Sinh năm "+w.optString("byear"));
            if(!info.trim().isEmpty())label(c,info,15);
            if(w.optBoolean("pub")&&!w.optString("cmail").isEmpty())label(c,w.optString("cmail"),15);
        }
        if((!role().equals("tho")||shop)&&!w.optString("email").equals(me.optString("id"))){
            LinearLayout actions=horizontal();c.addView(actions);gap(c,2);
            compactAction(actions,shop?"Hỏi giá":"Nhắn tin",true,()->openConversation(w));
            compactAction(actions,"Gọi điện",false,()->callWorker(w));
            if(!shop&&!w.optBoolean("busy"))compactAction(actions,"Thuê thợ",false,()->new AlertDialog.Builder(this)
                .setTitle("Thuê thợ").setMessage("Xác nhận thuê "+w.optString("name")+"?").setNegativeButton("Hủy",null)
                .setPositiveButton("Thuê",(d,n)->request("hire_start",obj("worker",w.optLong("id")),r->chat(r.optString("conv")),null)).show());
        }
        if(!w.optString("bio").isEmpty()){LinearLayout bio=card();heading(bio,"Giới thiệu",18);label(bio,w.optString("bio"),16);}
        LinearLayout skills=card();heading(skills,shop?"Sản phẩm chính":"Kỹ năng & việc có thể nhận",18);
        listText(skills,"",w.optJSONArray("skills"));if(!shop){listText(skills,"Nhóm dịch vụ",w.optJSONArray("serviceSkills"));taskChips(skills,w.optJSONArray("serviceTasks"));}
        if(!shop)for(String[] section:new String[][]{{"work","Kinh nghiệm làm việc"},{"edu","Học vấn"},{"cert","Chứng chỉ"},{"award","Giải thưởng"}}){
            JSONArray arr=w.optJSONArray(section[0]);if(arr==null||arr.length()==0)continue;
            LinearLayout part=card();heading(part,section[1],18);
            for(int i=0;i<arr.length();i++){JSONObject item=arr.optJSONObject(i);if(item==null)continue;
                List<String> lines=new ArrayList<>();
                for(String key:new String[]{"co","school","name","text","role","major","from","to","year","by","desc"})
                    if(!item.optString(key).isEmpty())lines.add(item.optString(key));
                label(part,String.join(" · ",lines),15);
            }
        }
        List<String> photos=photoPaths(w);if(!photos.isEmpty()){
            LinearLayout albums=card();heading(albums,shop?"Ảnh cửa hàng":"Công trình đã làm",18);photoPreview(albums,w);
            button(albums,"Xem tất cả "+photos.size()+" ảnh",false,()->showGallery(w.optString("name"),photos,0));
        }
        if(!shop){
            LinearLayout reviews=card();heading(reviews,"Đánh giá",18);label(reviews,stars(w),16);
            JSONArray rs=w.optJSONArray("reviews");
            for(int i=0;rs!=null&&i<rs.length();i++){JSONObject r=rs.optJSONObject(i);if(r==null)continue;
                gap(reviews,6);heading(reviews,r.optString("n")+" · ★ "+r.optInt("s"),15);
                label(reviews,r.optString("t"),15);if(r.optBoolean("v"))label(reviews,"✔ Đã xác thực",14);
                if(!r.optString("img").isEmpty()){ImageView img=new ImageView(this);img.setScaleType(ImageView.ScaleType.CENTER_CROP);reviews.addView(img,dp(90),dp(70));loadAccountAvatar(img,r.optString("img"));}
            }
            if(!role().equals("tho")&&!w.optString("email").equals(me.optString("id")))button(reviews,"Viết đánh giá",true,()->reviewDialog(w));
        }
    }
    private void mapButton(LinearLayout c,String address){
        button(c,"Xem trên bản đồ",false,()->openUrl("https://www.google.com/maps/search/?api=1&query="+Uri.encode(address)));
    }
    private void openUrl(String url){try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)));}catch(RuntimeException e){notice("Không mở được liên kết.");}}
    private void reviewDialog(JSONObject w){
        LinearLayout form=column();form.setPadding(dp(16),dp(8),dp(16),dp(12));
        RatingBar rating=new RatingBar(this);rating.setNumStars(5);rating.setStepSize(1);rating.setRating(5);form.addView(rating);
        EditText body=field(form,"Chia sẻ trải nghiệm","",false);final String[] photo={""};TextView status=label(form,"",14);
        button(form,"Thêm ảnh minh chứng",false,()->pickPhotos(1,urls->{photo[0]=urls.get(0);status.setText("Đã chọn ảnh.");}));
        new AlertDialog.Builder(this).setTitle("Viết đánh giá").setView(form).setNegativeButton("Hủy",null)
            .setPositiveButton("Gửi",(d,n)->{
                if(val(body).isEmpty()){notice("Vui lòng nhập nội dung đánh giá.");return;}
                request("review_add",obj("worker",w.optLong("id"),"stars",(int)rating.getRating(),"body",val(body),"img",photo[0]),r->reloadDetail(w),null);
            }).show();
    }
    private void reloadDetail(JSONObject w){
        request("load",obj(),r->{data=r;me=r.optJSONObject("me");JSONArray workers=r.optJSONArray("workers");JSONObject fresh=w;
            for(int i=0;workers!=null&&i<workers.length();i++){JSONObject x=workers.optJSONObject(i);if(x!=null&&x.optLong("id")==w.optLong("id"))fresh=x;}
            detailProfile(fresh);},null);
    }    private static final String[] CITIES={"Hà Nội","Hồ Chí Minh","Hải Phòng","Đà Nẵng","Cần Thơ","Huế","Tuyên Quang","Lào Cai","Thái Nguyên","Phú Thọ","Bắc Ninh","Hưng Yên","Ninh Bình","Quảng Trị","Quảng Ngãi","Gia Lai","Khánh Hòa","Lâm Đồng","Đắk Lắk","Đồng Nai","Tây Ninh","Vĩnh Long","Đồng Tháp","Cà Mau","An Giang","Cao Bằng","Lạng Sơn","Quảng Ninh","Điện Biên","Lai Châu","Sơn La","Thanh Hóa","Nghệ An","Hà Tĩnh"};
    private EditText cityField(LinearLayout parent,String value){
        AutoCompleteTextView e=new AutoCompleteTextView(this);e.setSingleLine(true);e.setHint("Chọn hoặc gõ tỉnh/thành");e.setText(value);
        e.setAdapter(new ArrayAdapter<String>(this,android.R.layout.simple_dropdown_item_1line,CITIES));e.setThreshold(1);
        e.setPadding(dp(12),0,dp(12),0);e.setBackground(shape(Color.WHITE,10,0xffe5d9bd));
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,dp(48));p.topMargin=dp(8);parent.addView(e,p);
        e.setOnClickListener(v->e.showDropDown());return e;
    }
    private void market(){
        screen("market","Chợ");heading(content,"Chợ vật liệu xây dựng",24);
        label(content,"Khám phá nhà phân phối, sản phẩm và khu vực phục vụ.",16);
        EditText query=field(content,"Tìm cửa hàng, vật liệu, khu vực…","",false);
        String[] cats={"Tất cả loại vật liệu","Sắt thép","Xi măng, gạch, cát đá","Sơn và chống thấm","Thiết bị vệ sinh","Điện, dây cáp","Ống nước, phụ kiện","Gỗ, nội thất","Kính, nhôm","Phụ kiện nhôm kính, bản lề","Vật tư quảng cáo","Vật liệu khác"};
        Spinner cat=new Spinner(this);cat.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,cats));content.addView(cat);
        EditText city=cityField(content,"");city.setHint("Tất cả tỉnh/thành");
        TextView locationStatus=label(content,"Ưu tiên cửa hàng theo vị trí đã lưu khi tìm thợ.",15);
        button(content,"Cập nhật vị trí tìm cửa hàng",false,()->locate(l->{
            saveMarketLocation(l.getLatitude(),l.getLongitude(),"");market();
        },()->notice("Chưa lấy được vị trí. Kiểm tra GPS rồi thử lại.")));
        Map<Long,Integer> ranks=new HashMap<>();
        Map<Long,JSONObject> distances=new HashMap<>();
        LinearLayout results=column();content.addView(results);
        Runnable draw=()->{
            results.removeAllViews();JSONArray a=data.optJSONArray("workers");int count=0;
            List<JSONObject> shops=new ArrayList<>();
            for(int i=0;a!=null&&i<a.length();i++){
                JSONObject w=a.optJSONObject(i);if(w!=null&&w.optString("kind").equals("shop"))shops.add(w);
            }
            shops.sort((x,y)->Integer.compare(ranks.getOrDefault(x.optLong("id"),Integer.MAX_VALUE),ranks.getOrDefault(y.optLong("id"),Integer.MAX_VALUE)));
            for(JSONObject w:shops){
                if(cat.getSelectedItemPosition()>0&&!w.optString("cat").equals(String.valueOf(cat.getSelectedItem())))continue;
                if(!val(city).isEmpty()&&!normalized(w.optString("city")).contains(normalized(val(city))))continue;
                if(!normalized(w.optString("name")+" "+w.optString("cat")+" "+w.optString("city")+" "+w.optString("bio")+" "+w.optString("skills")).contains(normalized(val(query))))continue;
                LinearLayout c=column();c.setPadding(dp(14),dp(12),dp(14),dp(12));c.setBackground(shape(Color.WHITE,16,0xffe5d9bd));
                LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(10);results.addView(c,lp);
                LinearLayout row=horizontal();c.addView(row);avatar(row,w,60);LinearLayout copy=column();copy.setPadding(dp(10),0,0,0);row.addView(copy);
                heading(copy,w.optString("name"),18);label(copy,w.optString("cat"),15);
                JSONObject distance=distances.get(w.optLong("id"));
                if(distance!=null&&!distance.isNull("distanceKm"))label(copy,"Cách khoảng "+distance.optInt("distanceKm")+" km",15);
                else if(distance!=null&&distance.optBoolean("sameCity"))label(copy,"Cùng tỉnh/thành",15);
                listText(c,"Sản phẩm chính",w.optJSONArray("skills"));if(!w.optString("bio").isEmpty())label(c,w.optString("bio"),15);
                photoPreview(c,w);label(c,"📍 "+w.optString("addr")+" · "+w.optString("city"),15);
                button(c,"Xem thông tin nhà phân phối",false,()->detailProfile(w));
                if(!role().equals("tho"))button(c,"Nhắn tin hỏi giá",true,()->openConversation(w));count++;
            }
            if(count==0)label(results,"Chưa có nhà phân phối phù hợp. Thử đổi bộ lọc.",16);
        };
        android.text.TextWatcher watch=new android.text.TextWatcher(){
            public void beforeTextChanged(CharSequence s,int st,int c,int a){}
            public void onTextChanged(CharSequence s,int st,int b,int c){draw.run();}
            public void afterTextChanged(android.text.Editable e){}
        };
        query.addTextChangedListener(watch);city.addTextChangedListener(watch);
        cat.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener(){
            public void onItemSelected(android.widget.AdapterView<?> p,View v,int n,long id){draw.run();}
            public void onNothingSelected(android.widget.AdapterView<?> p){}
        });draw.run();
        network.execute(()->{try{
            JSONObject r=api.call("market_rank",obj());JSONArray items=r.optJSONArray("items");
            main.post(()->{
                if(!page.equals("market")||!results.isAttachedToWindow())return;
                if(r.optBoolean("hasLocation"))locationStatus.setText(r.optBoolean("hasCoordinates")?
                    "Đang ưu tiên cửa hàng gần vị trí đã lưu.":"Đang ưu tiên cửa hàng cùng tỉnh/thành.");
                for(int i=0;items!=null&&i<items.length();i++){
                    JSONObject item=items.optJSONObject(i);if(item!=null){long id=item.optLong("id");ranks.put(id,i);distances.put(id,item);}
                }
                draw.run();
            });
        }catch(Exception ignored){}});
    }
    private void chats(){
        screen("chats","Tin nhắn");heading(content,"Tin nhắn",24);
        request("chats",obj(),r->{
            JSONArray a=r.optJSONArray("convs");
            if(a==null||a.length()==0){LinearLayout empty=card();heading(empty,"💬 Chưa có đoạn hội thoại nào",18);
                label(empty,"Khi có người phản hồi, cuộc trò chuyện sẽ hiển thị tại đây.",15);return;}
            List<JSONObject> rows=new ArrayList<>();
            for(int i=0;i<a.length();i++)if(a.optJSONObject(i)!=null)rows.add(a.optJSONObject(i));
            rows.sort((x,y)->Long.compare(lastTime(y),lastTime(x)));
            for(JSONObject c:rows){
                boolean worker=!c.optString("owner").equals(me.optString("id"));String name=c.optString(worker?"ownerName":"workerName");
                LinearLayout panel=card(),row=horizontal();panel.addView(row);
                avatar(row,obj("name",name,"photo",c.optString(worker?"ownerLogo":"workerPhoto")),52);LinearLayout copy=column();copy.setPadding(dp(12),0,0,0);
                row.addView(copy,new LinearLayout.LayoutParams(0,-2,1));heading(copy,name,17);
                JSONArray ms=c.optJSONArray("msgs");JSONObject last=ms!=null&&ms.length()>0?ms.optJSONObject(ms.length()-1):null;
                label(copy,last==null?"Chưa có tin nhắn":last.has("offer")?"Đề nghị thuê: "+last.optJSONObject("offer").optString("job"):
                    last.optString("t").isEmpty()?"Đã gửi tệp đính kèm":last.optString("t"),15);
                panel.setOnClickListener(v->chat(c.optString("id")));
            }
        },null);
    }
    private long lastTime(JSONObject c){
        JSONArray m=c.optJSONArray("msgs");JSONObject last=m==null||m.length()==0?null:m.optJSONObject(m.length()-1);
        return last==null?0:last.optLong("ts");
    }
    private LinearLayout chatMessages;
    private LinearLayout chatContact;
    private String chatContactKey="";
    private EditText chatInput;
    private String chatSignature="";
    private boolean chatLoading;
    private final Runnable chatTick=new Runnable(){public void run(){
        if(!page.startsWith("chat:")||isFinishing()||isDestroyed())return;
        pollChat(page.substring(5));main.postDelayed(this,8000);
    }};
    private void chat(String id){
        main.removeCallbacks(chatTick);chatSignature="";chatLoading=false;
        screen("chat:"+id,"Cuộc trò chuyện");
        chatContact=horizontal();chatContact.setPadding(dp(10),dp(6),dp(12),dp(6));
        chatContact.setBackgroundColor(Color.WHITE);root.addView(chatContact,2,new LinearLayout.LayoutParams(-1,-2));
        chatContactKey="";
        TextView back=textView("‹",30,gold,true);back.setGravity(Gravity.CENTER);back.setContentDescription("Tin nhắn");
        chatContact.addView(back,dp(42),dp(48));back.setOnClickListener(v->chats());
        chatMessages=column();content.addView(chatMessages);
        LinearLayout composer=column();composer.setPadding(dp(12),dp(6),dp(12),dp(10));composer.setBackgroundColor(Color.WHITE);
        LinearLayout line=horizontal();composer.addView(line);
        Button image=new Button(this);image.setText("🖼");image.setContentDescription("Gửi ảnh");line.addView(image,dp(48),dp(48));
        image.setOnClickListener(v->pickPhotos(1,urls->request("msg_add",obj("conv",id,"body","","attachment",obj("type","image","url",urls.get(0))),r->refreshChat(id),null)));
        Button location=new Button(this);location.setText("📍");location.setContentDescription("Gửi vị trí");line.addView(location,dp(48),dp(48));
        location.setOnClickListener(v->locate(l->request("msg_add",obj("conv",id,"body","","attachment",
            obj("type","location","lat",l.getLatitude(),"lng",l.getLongitude())),r->refreshChat(id),null),
            ()->notice("Chưa lấy được vị trí để chia sẻ.")));
        chatInput=new EditText(this);chatInput.setHint("Aa");chatInput.setTextSize(16);chatInput.setMaxLines(4);
        chatInput.setBackground(shape(0xfff5f3ed,14,0xffe5d9bd));chatInput.setPadding(dp(10),dp(8),dp(10),dp(8));
        line.addView(chatInput,new LinearLayout.LayoutParams(0,-2,1));
        Button send=new Button(this);send.setText("Gửi");send.setAllCaps(false);line.addView(send,dp(64),dp(48));
        send.setOnClickListener(v->{
            String body=val(chatInput);if(body.isEmpty())return;send.setEnabled(false);
            request("msg_add",obj("conv",id,"body",body),r->{if(val(chatInput).equals(body))chatInput.setText("");
                send.setEnabled(true);refreshChat(id);},()->send.setEnabled(true));
        });
        root.addView(composer,-1,-2);refreshChat(id);main.postDelayed(chatTick,8000);
    }
    private void pollChat(String id){
        if(chatLoading)return;
        network.execute(()->{try{
            JSONObject r=api.call("chat_poll",obj());String sig=r.optString("sig");
            main.post(()->{if(page.equals("chat:"+id)&&!sig.equals(chatSignature))refreshChat(id);});
        }catch(Exception ignored){}});
    }
    private void refreshChat(String id){
        if(chatLoading)return;chatLoading=true;
        String origin="chat:"+id;
        network.execute(()->{try{
            JSONObject r=api.call("chats",obj());
            main.post(()->{chatLoading=false;if(!page.equals(origin))return;
                chatSignature=r.optString("sig");JSONArray a=r.optJSONArray("convs");JSONObject cv=null;
                for(int i=0;a!=null&&i<a.length();i++){JSONObject x=a.optJSONObject(i);if(x!=null&&id.equals(x.optString("id"))){cv=x;break;}}
                if(cv==null){chatMessages.removeAllViews();label(chatMessages,"Không tìm thấy cuộc trò chuyện.",16);return;}
                drawChat(id,cv);
            });
        }catch(Exception e){main.post(()->{chatLoading=false;if(page.equals(origin)&&chatMessages.getChildCount()==0)notice("Không tải được tin nhắn. Hãy thử lại.");});}});
    }
    private void workButton(LinearLayout panel,String title,String op,JSONObject args,String chatId){
        button(panel,title,false,()->new AlertDialog.Builder(this).setMessage("Xác nhận cập nhật trạng thái công việc?")
            .setNegativeButton("Hủy",null).setPositiveButton("Xác nhận",(d,n)->request(op,args,r->refreshChat(chatId),null)).show());
    }
    private void drawChat(String id,JSONObject cv){
        boolean atBottom=scroll.getChildCount()==0||scroll.getScrollY()+scroll.getHeight()>=content.getHeight()-dp(100);
        chatMessages.removeAllViews();boolean worker=!cv.optString("owner").equals(me.optString("id"));
        JSONArray work=cv.optJSONArray("work");
        for(int i=0;work!=null&&i<work.length();i++){
            JSONObject item=work.optJSONObject(i);if(item==null)continue;
            LinearLayout panel=column();panel.setPadding(dp(12),dp(10),dp(12),dp(10));
            panel.setBackground(shape(Color.WHITE,14,0xffe4d9bf));chatMessages.addView(panel);
            heading(panel,item.optString("title"),17);String type=item.optString("type"),status=item.optString("status"),wid=item.optString("id");
            label(panel,(type.equals("job")?"Công việc":"Hợp đồng")+" · "+status,15);
            if(type.equals("job")&&!worker){
                workButton(panel,"Hoàn thành","job_done_confirm",obj("job",Long.parseLong(wid)),id);
                workButton(panel,"Hủy việc","job_cancel",obj("job",Long.parseLong(wid)),id);
            }else if(type.equals("contract")){
                if(!worker&&status.equals("accepted"))workButton(panel,"Bắt đầu","contract_status",obj("id",wid,"status","in_progress"),id);
                if(worker&&status.equals("in_progress"))workButton(panel,"Báo hoàn thành","contract_status",obj("id",wid,"status","completion_requested"),id);
                if(!worker&&(status.equals("completion_requested")||status.equals("disputed")))workButton(panel,"Hoàn thành","contract_status",obj("id",wid,"status","completed"),id);
                if((!worker&&Arrays.asList("proposed","accepted","in_progress","completion_requested","disputed").contains(status))||(worker&&status.equals("proposed")))
                    workButton(panel,"Hủy hợp đồng","contract_status",obj("id",wid,"status","cancelled"),id);
                if(worker&&status.equals("proposed"))workButton(panel,"Chấp nhận","contract_status",obj("id",wid,"status","accepted"),id);
            }
        }
        String contact=cv.optString(worker?"ownerName":"workerName");
        String photo=cv.optString(worker?"ownerLogo":"workerPhoto");
        String key=contact+"|"+photo+"|"+worker;
        if(!key.equals(chatContactKey)){
            chatContactKey=key;
            while(chatContact.getChildCount()>1)chatContact.removeViewAt(1);
            LinearLayout person=horizontal();person.setPadding(dp(4),0,0,0);
            chatContact.addView(person,new LinearLayout.LayoutParams(0,-2,1));
            avatar(person,obj("name",contact,"photo",photo),48);
            TextView name=heading(person,contact,18);name.setPadding(dp(12),0,0,0);
            person.setContentDescription("Xem hồ sơ "+contact);
            person.setOnClickListener(v->openChatContact(cv,id,worker));
        }
        JSONArray ms=cv.optJSONArray("msgs");long newest=0;
        if(ms==null||ms.length()==0)label(chatMessages,"Hãy gửi lời chào đầu tiên 👋",15);
        for(int i=0;ms!=null&&i<ms.length();i++){
            JSONObject m=ms.optJSONObject(i);if(m==null)continue;newest=Math.max(newest,m.optLong("ts"));
            boolean mine=m.optString("f").equals(worker?"w":"o");
            LinearLayout line=horizontal();line.setGravity(mine?Gravity.END:Gravity.START);chatMessages.addView(line,-1,-2);
            LinearLayout bubble=column();bubble.setPadding(dp(12),dp(8),dp(12),dp(8));
            bubble.setBackground(shape(mine?0xffffebae:Color.WHITE,14,0xffe4d9bf));
            LinearLayout.LayoutParams bp=new LinearLayout.LayoutParams(-2,-2);bp.setMargins(dp(6),dp(5),dp(6),dp(5));line.addView(bubble,bp);
            if(!m.optString("t").isEmpty())label(bubble,m.optString("t"),16);
            JSONObject att=m.optJSONObject("attachment");
            if(att!=null&&att.optString("type").equals("image")){
                String url=att.optString("url");ImageView im=new ImageView(this);im.setScaleType(ImageView.ScaleType.CENTER_CROP);
                bubble.addView(im,dp(160),dp(120));loadAccountAvatar(im,url);
                im.setOnClickListener(v->showGallery("Ảnh đã gửi",Collections.singletonList(url),0));
            }else if(att!=null&&att.optString("type").equals("location")){
                double lat=att.optDouble("lat"),lng=att.optDouble("lng");
                if(Double.isFinite(lat)&&Double.isFinite(lng))button(bubble,"📍 Mở vị trí trên bản đồ",false,()->openUrl("https://www.google.com/maps?q="+lat+","+lng));
            }
            JSONObject offer=m.optJSONObject("offer");if(offer!=null){
                heading(bubble,offer.optString("kind").equals("hire")?"🤝 Đã thuê thợ":"📩 Đề nghị thuê",16);
                label(bubble,offer.optString("job")+" · "+offer.optString("st"),15);
                if(!offer.optString("price").isEmpty())label(bubble,"Giá: "+offer.optString("price"),15);
                long msg=m.optLong("id");String st=offer.optString("st");
                if(offer.optString("kind").equals("hire")&&st.equals("active")&&!worker){
                    button(bubble,"Hoàn thành",true,()->rateHire(msg,id));
                    button(bubble,"Hủy lượt thuê",false,()->new AlertDialog.Builder(this).setMessage("Hủy lượt thuê này?")
                        .setNegativeButton("Quay lại",null).setPositiveButton("Hủy thuê",(d,n)->request("hire_end",obj("msg",msg,"result","cancel"),r->refreshChat(id),null)).show());
                }else if(st.equals("pending")&&worker){
                    button(bubble,"Nhận việc",true,()->request("offer_set",obj("msg",msg,"st","ok"),r->refreshChat(id),null));
                    button(bubble,"Từ chối",false,()->request("offer_set",obj("msg",msg,"st","no"),r->refreshChat(id),null));
                }else if(st.equals("ok")&&!worker){
                    button(bubble,"Hoàn thành",true,()->rateHire(msg,id));
                    button(bubble,"Hủy đơn",false,()->request("hire_end",obj("msg",msg,"result","cancel"),r->refreshChat(id),null));
                }
            }
            if(m.optLong("ts")>0)label(bubble,android.text.format.DateFormat.getTimeFormat(this).format(new Date(m.optLong("ts"))),12);
        }
        if(newest>0){long ts=newest;network.execute(()->{try{api.call("conv_seen",obj("id",id,"ts",ts));}catch(Exception ignored){}});}
        if(atBottom||ms==null||ms.length()<2)scroll.post(()->scroll.fullScroll(View.FOCUS_DOWN));
    }
    private void openChatContact(JSONObject cv,String chatId,boolean ownWorkerSide){
        if(!ownWorkerSide){
            long wid=cv.optLong("worker");JSONArray workers=data.optJSONArray("workers");
            for(int i=0;workers!=null&&i<workers.length();i++){
                JSONObject w=workers.optJSONObject(i);
                if(w!=null&&w.optLong("id")==wid){detailProfile(w,()->chat(chatId));return;}
            }
        }
        detailReturn=()->chat(chatId);screen("contact:"+chatId,"Thông tin liên hệ");
        button(content,"← Quay lại cuộc trò chuyện",false,()->{detailReturn=null;chat(chatId);});
        LinearLayout c=card(),row=horizontal();c.addView(row);
        String name=cv.optString(ownWorkerSide?"ownerName":"workerName");
        avatar(row,obj("name",name,"photo",cv.optString(ownWorkerSide?"ownerLogo":"workerPhoto")),108);
        TextView title=heading(row,name,21);title.setPadding(dp(14),0,0,0);
        label(c,ownWorkerSide?(cv.optString("ownerRole").equals("sup")?"Nhà phân phối":"Người thuê thợ"):"Hồ sơ hiện không còn hiển thị công khai.",16);
    }
    private void openWorkerId(long id){
        JSONArray workers=data.optJSONArray("workers");
        for(int i=0;workers!=null&&i<workers.length();i++){JSONObject w=workers.optJSONObject(i);if(w!=null&&w.optLong("id")==id){detailProfile(w);return;}}
        notice("Hồ sơ hiện không còn hiển thị.");
    }
    private void rateHire(long message,String id){
        String[] stars={"1 sao","2 sao","3 sao","4 sao","5 sao"};
        new AlertDialog.Builder(this).setTitle("Đánh giá để hoàn thành").setItems(stars,(d,n)->
            request("hire_end",obj("msg",message,"result","done","stars",n+1),z->refreshChat(id),null))
            .setNegativeButton("Đóng",null).show();
    }
    private void pollNotices(){
        if(me==null||noticePolling||!resumed)return;
        String uid=me.optString("id");if(uid.isEmpty())return;
        android.content.SharedPreferences prefs=getSharedPreferences("notice-cursors",MODE_PRIVATE);
        String key="cursor_"+uid;long after=prefs.getLong(key,-1);noticePolling=true;
        network.execute(()->{try{
            JSONObject r=api.call("notifications_poll",after<0?obj():obj("after",after));
            main.post(()->{
                noticePolling=false;if(!resumed||me==null||!uid.equals(me.optString("id")))return;
                prefs.edit().putLong(key,r.optLong("lastId")).apply();
                JSONArray items=r.optJSONArray("items");
                for(int i=0;items!=null&&i<items.length();i++){
                    JSONObject x=items.optJSONObject(i),details=x==null?null:x.optJSONObject("data");
                    if(x==null)continue;
                    if(x.optString("type").equals("new_message")&&details!=null&&page.equals("chat:"+details.optString("conversationId")))continue;
                    pendingNotice=x;break;
                }
                showPendingNotice();
            });
        }catch(Exception ignored){main.post(()->noticePolling=false);}});
    }
    private void showPendingNotice(){
        if(pendingNotice==null||!resumed||!hasWindowFocus()||isFinishing()||(centerNotice!=null&&centerNotice.isShowing()))return;
        JSONObject item=pendingNotice;pendingNotice=null;
        centerDialog(item.optString("title","Thông báo mới"),noticeBody(item.optString("body")),
            "Xem chi tiết",()->openNotification(item),"Đóng");
    }
    private void openNotification(JSONObject item){
        JSONObject details=item.optJSONObject("data");String conv=details==null?"":details.optString("conversationId");
        network.execute(()->{try{api.call("notification_read",obj("id",item.optLong("id")));}catch(Exception ignored){}});
        String post=details==null?"":details.optString("postId","");
        if(post.matches("[a-f0-9-]{36}")){feed();feedComments(post);return;}
        if(conv.matches("c[0-9a-fA-F]+")){chat(conv);return;}
        long worker=details==null?0:details.optLong("workerId");
        JSONArray workers=data.optJSONArray("workers");
        for(int i=0;worker>0&&workers!=null&&i<workers.length();i++){
            JSONObject w=workers.optJSONObject(i);if(w!=null&&w.optLong("id")==worker){detailProfile(w);return;}
        }
        if(details!=null&&details.optLong("jobId")>0){jobs(role().equals("biz"));return;}
        notifications();
    }
    private void notificationBack(){
        if(noticePreviousRoot==null){back();return;}
        LinearLayout oldRoot=noticePreviousRoot,oldContent=noticePreviousContent;
        ScrollView oldScroll=noticePreviousScroll;String oldPage=noticePreviousPage;
        noticePreviousRoot=null;noticePreviousContent=null;noticePreviousScroll=null;noticePreviousPage="";
        page=oldPage;root=oldRoot;content=oldContent;scroll=oldScroll;setContentView(root);
    }
    private String noticeIcon(String type){
        switch(type){
            case "new_message":case "feed_comment":return "💬";
            case "feed_reply":return "↩";
            case "feed_like":return "👍";
            case "feed_comment_reaction":return "❤️";
            case "work_invite":return "📨";
            case "matching_job":return "🛠";
            case "worker_call":return "📞";
            default:return "🔔";
        }
    }
    private String noticeGroup(long time){
        Calendar now=Calendar.getInstance(),day=Calendar.getInstance();day.setTimeInMillis(time);
        if(now.get(Calendar.YEAR)==day.get(Calendar.YEAR)&&now.get(Calendar.DAY_OF_YEAR)==day.get(Calendar.DAY_OF_YEAR))return "Hôm nay";
        now.add(Calendar.DAY_OF_YEAR,-1);
        if(now.get(Calendar.YEAR)==day.get(Calendar.YEAR)&&now.get(Calendar.DAY_OF_YEAR)==day.get(Calendar.DAY_OF_YEAR))return "Hôm qua";
        return "Trước đó";
    }
    private String noticeAge(long time){
        long n=Math.max(0,System.currentTimeMillis()-time);
        if(n<60000)return "Vừa xong";
        if(n<3600000)return (n/60000)+" phút trước";
        if(n<86400000)return (n/3600000)+" giờ trước";
        return new java.text.SimpleDateFormat("dd/MM/yyyy",Locale.forLanguageTag("vi-VN")).format(new Date(time));
    }
    private void notifications(){
        if(!page.equals("notifications")){
            noticePreviousRoot=root;noticePreviousContent=content;noticePreviousScroll=scroll;noticePreviousPage=page;
            noticeUnread=false;noticeSearch="";noticeItems=new JSONArray();screen("notifications","Thông báo");
        }
        drawNotifications();
    }
    private void drawNotifications(){
        content.removeAllViews();
        LinearLayout tools=horizontal();content.addView(tools,-1,-2);
        compactAction(tools,"Tất cả",!noticeUnread,()->{noticeUnread=false;drawNotifications();});
        compactAction(tools,"Chưa đọc",noticeUnread,()->{noticeUnread=true;drawNotifications();});
        compactAction(tools,"Đọc hết",false,()->request("notification_read_all",obj(),z->drawNotifications(),null));
        SearchView search=new SearchView(this);search.setQueryHint("Tìm trong thông báo");search.setIconifiedByDefault(false);
        search.setQuery(noticeSearch,false);search.clearFocus();content.addView(search,-1,-2);
        LinearLayout list=column();content.addView(list,-1,-2);list.setTag("notice-list");
        search.setOnQueryTextListener(new SearchView.OnQueryTextListener(){
            public boolean onQueryTextSubmit(String q){search.clearFocus();return true;}
            public boolean onQueryTextChange(String q){noticeSearch=q;renderNoticeRows(list,noticeItems);return true;}
        });
        renderNoticeRows(list,noticeItems);drawNoticeRows();
    }
    private void drawNoticeRows(){
        View v=content.findViewWithTag("notice-list");if(v instanceof LinearLayout)
            request("notifications_list",obj(),r->{noticeItems=r.optJSONArray("items");renderNoticeRows((LinearLayout)v,noticeItems);},null);
    }
    private void renderNoticeRows(LinearLayout list,JSONArray a){
        list.removeAllViews();String last="";int count=0;
        for(int i=0;a!=null&&i<a.length();i++){
            JSONObject x=a.optJSONObject(i);if(x==null)continue;
            if(noticeUnread&&x.optLong("read_at")!=0)continue;
            if(!noticeSearch.isEmpty()&&!normalized(x.optString("title")+" "+x.optString("body")).contains(normalized(noticeSearch)))continue;
            count++;String group=noticeGroup(x.optLong("created_at"));
            if(!group.equals(last)){heading(list,group,18);last=group;}
            LinearLayout row=horizontal();row.setGravity(Gravity.CENTER_VERTICAL);row.setPadding(dp(10),dp(12),dp(8),dp(12));
            row.setBackground(shape(x.optLong("read_at")==0?0xfffff1c9:Color.WHITE,12,0xffe9dfc8));
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(6);list.addView(row,lp);
            JSONObject actor=x.optJSONObject("actor");
            if(actor!=null){avatar(row,obj("name",actor.optString("name"),"photo",actor.optString("photo")),46);}
            else {TextView icon=textView(noticeIcon(x.optString("type")),23,gold,false);icon.setGravity(Gravity.CENTER);icon.setBackground(shape(0xfff4e3ae,24,0));row.addView(icon,dp(46),dp(46));}
            LinearLayout copy=column();copy.setPadding(dp(10),0,dp(4),0);row.addView(copy,new LinearLayout.LayoutParams(0,-2,1));
            heading(copy,x.optString("title"),16);label(copy,x.optString("body"),15);label(copy,noticeAge(x.optLong("created_at")),12);
            TextView menu=textView("•••",16,muted,true);menu.setGravity(Gravity.CENTER);menu.setContentDescription("Tùy chọn thông báo");row.addView(menu,dp(36),dp(36));
            menu.setOnClickListener(v->{PopupMenu m=new PopupMenu(this,v);if(x.optLong("read_at")==0)m.getMenu().add("Đánh dấu đã đọc");m.getMenu().add("Xóa thông báo");
                m.setOnMenuItemClickListener(item->{if(item.getTitle().equals("Xóa thông báo"))new AlertDialog.Builder(this).setMessage("Xóa thông báo này?").setNegativeButton("Hủy",null)
                    .setPositiveButton("Xóa",(d,n)->request("notification_delete",obj("id",x.optLong("id")),z->drawNoticeRows(),null)).show();
                    else request("notification_read",obj("id",x.optLong("id")),z->drawNoticeRows(),null);return true;});m.show();});
            row.setOnClickListener(v->{openNotification(x);if(!page.equals("notifications")){noticePreviousRoot=null;noticePreviousContent=null;noticePreviousScroll=null;noticePreviousPage="";}});
        }
        if(count==0)label(list,noticeUnread?"Bạn đã đọc hết thông báo.":"Chưa có thông báo.",16);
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
        if(code==44){handlePhotos(result,data);return;}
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
    private EditText multiField(LinearLayout c,String hint,String value){
        EditText e=field(c,hint,value,false);e.setSingleLine(false);e.setMinLines(3);e.setGravity(Gravity.TOP);
        e.setPadding(dp(12),dp(10),dp(12),dp(10));e.setLayoutParams(new LinearLayout.LayoutParams(-1,-2));return e;
    }
    private CheckBox check(LinearLayout c,String text,boolean selected){
        CheckBox b=new CheckBox(this);b.setText(text);b.setTextColor(ink);b.setChecked(selected);c.addView(b);return b;
    }
    private JSONArray copyArray(JSONArray a){
        try{return new JSONArray(a==null?"[]":a.toString());}catch(JSONException e){return new JSONArray();}
    }
    private void editProfile(){
        boolean shop=role().equals("sup");JSONObject found=myWorker();
        final JSONObject w=found==null?obj():found;
        screen("profile-edit",shop?"Gian hàng của tôi":"Thông tin của tôi");
        button(content,"← Quay lại",false,this::myHub);heading(content,shop?"Sửa gian hàng":found==null?"Tạo hồ sơ thợ của bạn":"Thông tin của tôi",23);
        LinearLayout c=card();
        final String[] photo={w.optString("photo").isEmpty()?me.optString("logo"):w.optString("photo")};
        ImageView avatar=new ImageView(this);avatar.setScaleType(ImageView.ScaleType.CENTER_CROP);
        avatar.setBackground(shape(0xffe7eef7,18,0));avatar.setClipToOutline(true);c.addView(avatar,dp(96),dp(96));
        loadAccountAvatar(avatar,photo[0]);
        button(c,"Đổi ảnh đại diện",false,()->pickPhotos(1,urls->{photo[0]=urls.get(0);loadAccountAvatar(avatar,photo[0]);}));
        EditText name=field(c,shop?"Tên doanh nghiệp / cửa hàng":"Họ và tên",w.optString("name",me.optString("name")),false);
        gap(c,10);heading(c,shop?"Thông tin liên hệ":"Thông tin cơ bản",18);
        EditText city=cityField(c,w.optString("city"));
        EditText phone=field(c,shop?"Số điện thoại":"Số điện thoại (ẩn khỏi hồ sơ)",w.optString("phone"),false);
        EditText address=shop?field(c,"Địa chỉ cụ thể",w.optString("addr"),false):null;
        EditText email=shop?null:field(c,"Email",w.optString("cmail"),false);
        EditText exp=shop?null:field(c,"Số năm kinh nghiệm",w.optString("exp"),false);
        if(exp!=null)exp.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
        Spinner gender=new Spinner(this);List<String> genders=Arrays.asList("—","Nam","Nữ","Khác");
        EditText year=shop?null:field(c,"Năm sinh",w.optString("byear"),false);
        CheckBox pub=shop?null:check(c,"Cho người thuê xem email trên hồ sơ (số điện thoại luôn được ẩn)",w.optBoolean("pub"));
        CheckBox listed=shop?null:check(c,"Cho phép hiển thị hồ sơ công khai trên Google",w.optBoolean("listed"));
        if(!shop){
            gender.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,genders));
            gender.setSelection(Math.max(0,genders.indexOf(w.optString("gender"))));c.addView(gender);
            year.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
        }
        EditText rate=null;CheckBox negotiable=null;EditText products=null;Spinner cat=new Spinner(this);
        final Set<String> selected=new LinkedHashSet<>();JSONArray previous=w.optJSONArray("serviceTasks");
        for(int i=0;previous!=null&&i<previous.length();i++)selected.add(previous.optString(i));
        final double[] coords={w.isNull("serviceLat")?Double.NaN:w.optDouble("serviceLat"),
            w.isNull("serviceLng")?Double.NaN:w.optDouble("serviceLng")};
        final double[] shopCoords={w.isNull("shopLat")?Double.NaN:w.optDouble("shopLat"),
            w.isNull("shopLng")?Double.NaN:w.optDouble("shopLng")};
        if(shop){
            TextView pin=label(c,Double.isNaN(shopCoords[0])?"Chưa đặt vị trí cửa hàng":"Đã lưu vị trí cửa hàng",15);
            button(c,"📍 Đặt vị trí tại cửa hàng",false,()->locate(l->{
                shopCoords[0]=l.getLatitude();shopCoords[1]=l.getLongitude();pin.setText("Đã lấy vị trí. Lưu thông tin để cập nhật.");
            },()->notice("Chưa lấy được vị trí cửa hàng. Kiểm tra GPS rồi thử lại.")));
            List<String> cats=Arrays.asList("Sắt thép","Xi măng, gạch, cát đá","Sơn và chống thấm","Thiết bị vệ sinh","Điện, dây cáp","Ống nước, phụ kiện","Gỗ, nội thất","Kính, nhôm","Phụ kiện nhôm kính, bản lề","Vật tư quảng cáo","Vật liệu khác");
            cat.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,cats));cat.setSelection(Math.max(0,cats.indexOf(w.optString("cat"))));c.addView(cat);
            List<String> skills=new ArrayList<>();JSONArray sk=w.optJSONArray("skills");for(int i=0;sk!=null&&i<sk.length();i++)skills.add(sk.optString(i));
            products=field(c,"Sản phẩm chính, cách nhau dấu phẩy",String.join(", ",skills),false);
        }else{
            gap(c,10);heading(c,"Dịch vụ tôi nhận 24/7",18);
            Spinner groups=new Spinner(this);List<String> names=new ArrayList<>();for(int i=0;i<catalog.length();i++)names.add(catalog.optJSONObject(i).optString("name"));
            groups.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,names));c.addView(groups);
            LinearLayout tasks=column();c.addView(tasks);TextView summary=label(c,"",15);
            Runnable update=()->summary.setText("Đã chọn "+selected.size()+" công việc");
            Runnable draw=()->{
                tasks.removeAllViews();JSONObject g=catalog.optJSONObject(groups.getSelectedItemPosition());if(g==null)return;
                JSONArray sections=g.optJSONArray("sections");
                for(int i=0;sections!=null&&i<sections.length();i++){
                    JSONObject section=sections.optJSONObject(i);heading(tasks,section.optString("name"),16);JSONArray ts=section.optJSONArray("tasks");
                    for(int j=0;ts!=null&&j<ts.length();j++){String task=ts.optJSONArray(j).optString(0);
                        CheckBox box=check(tasks,task,selected.contains(task));box.setOnCheckedChangeListener((v,on)->{if(on)selected.add(task);else selected.remove(task);update.run();});}
                }update.run();
            };
            groups.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener(){
                public void onItemSelected(android.widget.AdapterView<?> p,View v,int n,long id){draw.run();}
                public void onNothingSelected(android.widget.AdapterView<?> p){}
            });draw.run();
            TextView loc=label(c,Double.isNaN(coords[0])?"Chưa đặt vị trí hoạt động":"Đã có vị trí hoạt động",15);
            button(c,"📍 Đặt vị trí hoạt động",false,()->locate(l->{
                coords[0]=l.getLatitude();coords[1]=l.getLongitude();loc.setText("Đã lấy vị trí. Lưu hồ sơ để ghi nhớ.");
                network.execute(()->{try{
                    List<Address> a=new Geocoder(this,new Locale("vi","VN")).getFromLocation(l.getLatitude(),l.getLongitude(),1);
                    String area=a==null||a.isEmpty()?"":a.get(0).getAdminArea();
                    if(area!=null&&!area.isEmpty())main.post(()->city.setText(area));
                }catch(Exception ignored){}});
            },()->notice("Chưa lấy được vị trí. Hãy chọn tỉnh/thành thủ công.")));
            rate=field(c,"Giá nhận việc",w.optString("rate"),false);negotiable=check(c,"Thỏa thuận",w.optBoolean("negot"));
        }
        EditText bio=multiField(c,shop?"Giới thiệu gian hàng":"Giới thiệu / Mục tiêu nghề nghiệp",w.optString("bio"));
        Map<String,JSONArray> cv=new LinkedHashMap<>();
        if(!shop)for(String k:new String[]{"work","edu","cert","award","ref"})cv.put(k,copyArray(w.optJSONArray(k)));
        if(!shop)for(String[] section:new String[][]{{"work","Kinh nghiệm làm việc"},{"edu","Học vấn & đào tạo"},{"cert","Chứng chỉ & bằng cấp"},{"award","Danh hiệu & giải thưởng"},{"ref","Người tham chiếu"}}){
            gap(c,8);heading(c,section[1],18);LinearLayout list=column();c.addView(list);
            renderCvEditor(list,section[0],cv.get(section[0]));
            button(c,"＋ Thêm",false,()->editCvItem(section[0],cv.get(section[0]),-1,()->renderCvEditor(list,section[0],cv.get(section[0]))));
        }
        JSONArray albums=copyArray(w.optJSONArray("albums"));gap(c,8);heading(c,shop?"Hình ảnh gian hàng / sản phẩm":"Công trình đã làm",18);
        LinearLayout albumList=column();c.addView(albumList);Runnable[] render=new Runnable[1];
        render[0]=()->{
            albumList.removeAllViews();for(int i=0;i<albums.length();i++){
                JSONObject a=albums.optJSONObject(i);if(a==null)continue;final int n=i;JSONArray ps=a.optJSONArray("photos");
                heading(albumList,a.optString("title")+" · "+(ps==null?0:ps.length())+" ảnh",16);
                if(ps!=null&&ps.length()>0&&ps.optJSONObject(0)!=null){
                    ImageView im=new ImageView(this);im.setScaleType(ImageView.ScaleType.CENTER_CROP);albumList.addView(im,dp(100),dp(72));
                    loadAccountAvatar(im,ps.optJSONObject(0).optString("src"));
                }
                button(albumList,"Sửa album",false,()->editAlbum(albums,n,shop,render[0]));
                button(albumList,"Xóa album",false,()->new AlertDialog.Builder(this).setMessage("Xóa album khỏi hồ sơ?")
                    .setNegativeButton("Hủy",null).setPositiveButton("Xóa",(d,k)->{albums.remove(n);render[0].run();}).show());
            }
        };render[0].run();
        button(c,"＋ Thêm album ảnh",false,()->{
            if(albums.length()>=(shop?1:20)){notice(shop?"Sửa album hiện có để thêm ảnh.":"Đã đạt số album tối đa.");return;}
            editAlbum(albums,-1,shop,render[0]);
        });
        final EditText finalRate=rate,finalProducts=products;final CheckBox finalNeg=negotiable;
        button(c,found==null?(shop?"Mở gian hàng":"Tạo hồ sơ"):"Lưu thông tin",true,()->{
            String digits=val(phone).replaceAll("\\D","");
            if(val(name).isEmpty()||val(city).isEmpty()||digits.length()<8||digits.length()>15){notice("Nhập tên, tỉnh/thành và số điện thoại hợp lệ.");return;}
            if(shop&&val(address).isEmpty()){notice("Nhập địa chỉ gian hàng.");return;}
            if(!shop&&selected.isEmpty()){notice("Chọn ít nhất một công việc.");return;}
            if(!shop&&!finalNeg.isChecked()&&val(finalRate).isEmpty()){notice("Nhập giá hoặc chọn Thỏa thuận.");return;}
            try{
                JSONArray tasks=new JSONArray(),groups=new JSONArray(),skills=new JSONArray();String primary="";
                for(int i=0;!shop&&i<catalog.length();i++){
                    JSONObject g=catalog.optJSONObject(i);boolean used=false;JSONArray secs=g.optJSONArray("sections");
                    for(int j=0;secs!=null&&j<secs.length();j++){JSONArray ts=secs.optJSONObject(j).optJSONArray("tasks");
                        for(int k=0;ts!=null&&k<ts.length();k++){String t=ts.optJSONArray(k).optString(0);if(selected.contains(t)){tasks.put(t);used=true;}}}
                    if(used){groups.put(g.optString("name"));if(primary.isEmpty())primary=g.optString("name");}
                }
                if(shop){primary=String.valueOf(cat.getSelectedItem());for(String t:val(finalProducts).split(","))if(!t.trim().isEmpty())skills.put(t.trim());}
                JSONObject cvJson=obj("workType",shop?"":"freelance","serviceModes",shop?new JSONArray():new JSONArray().put("service_247"),
                    "serviceSkills",groups,"serviceTasks",tasks);
                if(!shop&&!Double.isNaN(coords[0])&&!Double.isNaN(coords[1])){cvJson.put("serviceLat",coords[0]);cvJson.put("serviceLng",coords[1]);}
                if(shop&&!Double.isNaN(shopCoords[0])&&!Double.isNaN(shopCoords[1])){cvJson.put("shopLat",shopCoords[0]);cvJson.put("shopLng",shopCoords[1]);}
                for(String k:new String[]{"work","edu","cert","award"})cvJson.put(k,shop?new JSONArray():cv.get(k));
                long id=w.optLong("id",0);if(id==0)id=(new java.security.SecureRandom().nextLong()&((1L<<52)-1))+1;
                JSONObject profile=obj("id",id,"name",val(name),"cat",primary,"city",val(city),"addr",shop?val(address):w.optString("addr"),
                    "rate",shop?"":val(finalRate),"negot",!shop&&finalNeg.isChecked(),"exp",shop?0:parseInt(val(exp)),
                    "gender",shop?"":gender.getSelectedItemPosition()==0?"":String.valueOf(gender.getSelectedItem()),
                    "byear",shop?"":val(year),"bio",val(bio),"photo",photo[0],"skills",skills,"pub",shop||pub.isChecked(),
                    "listed",!shop&&listed.isChecked(),"albums",albums,"cv",cvJson);
                request("worker_save",obj("w",profile,"c",obj("phone",val(phone),"cmail",shop?"":val(email),
                    "ref",shop?new JSONArray():cv.get("ref")),"s",obj()),r->{notice("Đã lưu thông tin.");reload();},null);
            }catch(Exception e){notice("Không lưu được hồ sơ.");}
        });
    }
    private int parseInt(String s){try{return Math.max(0,Math.min(80,Integer.parseInt(s)));}catch(Exception e){return 0;}}
    private String[][] cvFields(String key){
        switch(key){
            case "work":return new String[][]{{"co","Công ty / Công trình"},{"role","Vị trí"},{"from","Từ"},{"to","Đến"},{"desc","Mô tả"}};
            case "edu":return new String[][]{{"school","Trường / Trung tâm"},{"major","Chuyên môn"},{"from","Từ năm"},{"to","Đến năm"}};
            case "cert":return new String[][]{{"name","Tên chứng chỉ"},{"year","Năm cấp"},{"by","Nơi cấp"}};
            case "award":return new String[][]{{"year","Năm"},{"text","Danh hiệu / Giải thưởng"}};
            default:return new String[][]{{"name","Họ tên"},{"role","Chức vụ / Công ty"},{"phone","Số điện thoại"}};
        }
    }
    private void renderCvEditor(LinearLayout list,String key,JSONArray entries){
        list.removeAllViews();for(int i=0;i<entries.length();i++){JSONObject item=entries.optJSONObject(i);if(item==null)continue;
            final int n=i;String[][] fields=cvFields(key);label(list,item.optString(fields[0][0]),16);
            button(list,"Sửa",false,()->editCvItem(key,entries,n,()->renderCvEditor(list,key,entries)));
            button(list,"Xóa",false,()->{entries.remove(n);renderCvEditor(list,key,entries);});
        }
    }
    private void editCvItem(String key,JSONArray entries,int index,Runnable done){
        JSONObject old=index<0?obj():entries.optJSONObject(index);LinearLayout form=column();form.setPadding(dp(16),0,dp(16),dp(12));
        ScrollView sc=new ScrollView(this);sc.addView(form);Map<String,EditText> fields=new LinkedHashMap<>();
        for(String[] f:cvFields(key))fields.put(f[0],field(form,f[1],old==null?"":old.optString(f[0]),false));
        new AlertDialog.Builder(this).setTitle("Thông tin hồ sơ").setView(sc).setNegativeButton("Hủy",null)
            .setPositiveButton("Lưu",(d,n)->{try{
                JSONObject item=old==null?obj():new JSONObject(old.toString());
                for(Map.Entry<String,EditText> f:fields.entrySet())item.put(f.getKey(),val(f.getValue()));
                if(index<0)entries.put(item);else entries.put(index,item);done.run();
            }catch(JSONException e){notice("Không lưu được mục này.");}}).show();
    }
    private void editAlbum(JSONArray albums,int index,boolean shop,Runnable done){
        JSONObject draft;
        try{draft=index<0?obj("id","a"+UUID.randomUUID().toString().replace("-",""),"title",shop?"Hình ảnh gian hàng":"","photos",new JSONArray()):
            new JSONObject(albums.optJSONObject(index).toString());}catch(Exception e){notice("Không đọc được album.");return;}
        LinearLayout form=column();form.setPadding(dp(16),dp(8),dp(16),dp(12));ScrollView sc=new ScrollView(this);sc.addView(form);
        EditText title=field(form,"Tên album",draft.optString("title"),false);
        EditText place=shop?null:cityField(form,draft.optString("place"));
        EditText addr=shop?null:field(form,"Địa chỉ công trình",draft.optString("addr"),false);
        EditText year=shop?null:field(form,"Tháng/năm",draft.optString("year"),false);
        EditText desc=shop?null:multiField(form,"Mô tả công trình",draft.optString("desc"));
        JSONArray photos=copyArray(draft.optJSONArray("photos"));LinearLayout list=column();form.addView(list);Runnable[] render=new Runnable[1];
        render[0]=()->{list.removeAllViews();for(int i=0;i<photos.length();i++){
            JSONObject p=photos.optJSONObject(i);if(p==null)continue;final int n=i;
            ImageView im=new ImageView(this);im.setScaleType(ImageView.ScaleType.CENTER_CROP);list.addView(im,dp(100),dp(72));loadAccountAvatar(im,p.optString("src"));
            EditText note=field(list,"Ghi chú ảnh",p.optString("note"),false);
            note.addTextChangedListener(new android.text.TextWatcher(){
                public void beforeTextChanged(CharSequence s,int st,int c,int a){}
                public void onTextChanged(CharSequence s,int st,int b,int c){try{p.put("note",s.toString());}catch(JSONException ignored){}}
                public void afterTextChanged(android.text.Editable e){}
            });
            button(list,"Xóa ảnh",false,()->{photos.remove(n);render[0].run();});
        }};render[0].run();
        button(form,"Thêm ảnh",false,()->{
            int remaining=(shop?6:12)-photos.length();if(remaining<=0){notice("Album đã đủ số ảnh.");return;}
            pickPhotos(remaining,urls->{try{for(String url:urls)photos.put(obj("src",url,"note",""));render[0].run();}
                catch(Exception e){notice("Không thêm được ảnh.");}});
        });
        new AlertDialog.Builder(this).setTitle(index<0?"Tạo album":"Sửa album").setView(sc).setNegativeButton("Hủy",null)
            .setPositiveButton("Lưu album",(d,n)->{try{
                if(val(title).isEmpty()||photos.length()==0){notice("Nhập tên và thêm ít nhất một ảnh.");return;}
                draft.put("title",val(title));draft.put("photos",photos);
                if(!shop){draft.put("place",val(place));draft.put("addr",val(addr));draft.put("year",val(year));draft.put("desc",val(desc));}
                if(index<0)albums.put(draft);else albums.put(index,draft);done.run();
            }catch(JSONException e){notice("Không lưu được album.");}}).show();
    }}
