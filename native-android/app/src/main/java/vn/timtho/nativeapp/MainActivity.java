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
    private boolean tabPage(String key){return key.equals("home")||key.equals("market")||key.equals("chats")||key.equals("account");}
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
        if(tabPage(key)||key.equals("auth")||key.equals("loading")){
            ImageView logo=new ImageView(this);logo.setImageResource(R.drawable.logo_worker);
            logo.setScaleType(ImageView.ScaleType.FIT_CENTER);header.addView(logo,dp(36),dp(36));
            TextView h=textView("Tìm thợ",23,gold,true);h.setPadding(dp(9),0,0,0);
            header.addView(h,new LinearLayout.LayoutParams(0,-2,1));
            if(tabPage(key)&&me!=null){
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
        if(tabPage(key)&&me!=null)addTabs(key);
    }
    private void addTabs(String key){
        LinearLayout outer=column();outer.setPadding(dp(10),dp(4),dp(10),dp(5));outer.setBackgroundColor(bg);
        LinearLayout bar=new LinearLayout(this);bar.setGravity(Gravity.CENTER_VERTICAL);bar.setBackground(shape(Color.WHITE,22,0xffe7dcc2));
        String[] icons={"🔎","🧱","💬","👤"}, names={"Tìm thợ","Chợ","Tin nhắn","Cá nhân"}, keys={"home","market","chats","account"};
        for(int i=0;i<4;i++){
            final int n=i;LinearLayout item=column();item.setGravity(Gravity.CENTER);item.setPadding(0,dp(5),0,dp(5));
            TextView icon=textView(icons[i],22,ink,false);icon.setGravity(Gravity.CENTER);item.addView(icon);
            TextView caption=textView(names[i],12,key.equals(keys[i])?gold:muted,key.equals(keys[i]));caption.setGravity(Gravity.CENTER);item.addView(caption);
            item.setSelected(key.equals(keys[i]));item.setOnClickListener(v->{switch(n){case 0:home();break;case 1:market();break;case 2:chats();break;default:account();}});
            bar.addView(item,new LinearLayout.LayoutParams(0,dp(52),1));
        }
        outer.addView(bar,-1,-2);root.addView(outer,-1,-2);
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
    private void home(){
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
        if(role().equals("tho")||role().equals("sup"))button(content,role().equals("tho")?"Hồ sơ thợ của tôi":"Gian hàng của tôi",false,this::editProfile);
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
    private void services(){home();}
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
        network.execute(()->{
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
    private void workerCard(JSONObject w){
        LinearLayout c=card();boolean shop=w.optString("kind").equals("shop");
        TextView name=label(c,w.optString("name"),20);name.setTypeface(null,Typeface.BOLD);
        label(c,w.optString("cat")+" · "+w.optString("city"),15);
        if(!w.isNull("distanceKm"))label(c,"Cách khoảng "+w.optString("distanceKm")+" km",15);
        label(c,w.optString("bio"),16);photoPreview(c,w);
        if(shop){
            label(c,"Địa chỉ: "+w.optString("addr"),15);String phone=w.optString("phone");
            if(!phone.isEmpty()){
                label(c,"Điện thoại: "+phone,15);
                button(c,"Gọi",false,()->{try{startActivity(new Intent(Intent.ACTION_DIAL,Uri.parse("tel:"+Uri.encode(phone))));}catch(Exception e){notice("Không mở được ứng dụng gọi điện.");}});
            }
        }
        if(!role().equals("tho")){
            button(c,shop?"Nhắn tin hỏi giá":"Nhắn tin",true,()->request("conv_add",obj("worker",w.optLong("id")),r->chat(r.optString("id")),null));
            if(!shop&&w.optJSONArray("serviceModes")!=null)button(c,"Thuê thợ",false,()->new AlertDialog.Builder(this)
                .setMessage("Xác nhận thuê "+w.optString("name")+"?").setNegativeButton("Hủy",null)
                .setPositiveButton("Thuê",(d,n)->request("hire_start",obj("worker",w.optLong("id")),r->chat(r.optString("conv")),null)).show());
        }
    }
    private void market(){
        screen("market","Chợ");TextView title=label(content,"Chợ vật liệu",24);title.setTypeface(null,Typeface.BOLD);
        label(content,"Xem gian hàng và ảnh vật tư của nhà phân phối.",16);
        JSONArray w=data.optJSONArray("workers");
        if(w==null)return;for(int i=0;i<w.length();i++){JSONObject x=w.optJSONObject(i);if(x!=null&&x.optString("kind").equals("shop"))workerCard(x);}
    }
    private void chats(){
        screen("chats","Tin nhắn");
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
        final String[] profilePhoto={w.optString("photo")};
        final JSONArray albums;
        try{albums=new JSONArray(w.optJSONArray("albums")==null?"[]":w.optJSONArray("albums").toString());}
        catch(JSONException e){notice("Không đọc được album.");return;}
        ImageView avatar=new ImageView(this);avatar.setScaleType(ImageView.ScaleType.CENTER_CROP);
        avatar.setBackground(shape(0xffe7eef7,12,0));avatar.setClipToOutline(true);c.addView(avatar,dp(84),dp(84));
        loadAccountAvatar(avatar,profilePhoto[0]);
        button(c,"Đổi ảnh đại diện",false,()->pickPhotos(1,urls->{profilePhoto[0]=urls.get(0);loadAccountAvatar(avatar,profilePhoto[0]);}));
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
        label(c,"Album ảnh",18);
        LinearLayout albumList=column();c.addView(albumList);
        Runnable[] renderAlbums=new Runnable[1];renderAlbums[0]=()->{
            albumList.removeAllViews();
            for(int i=0;i<albums.length();i++){
                JSONObject album=albums.optJSONObject(i);if(album==null)continue;
                final int n=i;JSONArray photos=album.optJSONArray("photos");
                label(albumList,album.optString("title")+" · "+(photos==null?0:photos.length())+" ảnh",15);
                button(albumList,"Xóa album",false,()->new AlertDialog.Builder(this).setMessage("Xóa album khỏi hồ sơ?")
                    .setNegativeButton("Hủy",null).setPositiveButton("Xóa",(d,k)->{albums.remove(n);renderAlbums[0].run();}).show());
            }
        };
        renderAlbums[0].run();
        button(c,"Thêm album ảnh",false,()->{
            if(albums.length()>=20){notice("Tối đa 20 album.");return;}
            LinearLayout form=column();form.setPadding(dp(16),0,dp(16),0);EditText title=field(form,"Tên album","",false);
            new AlertDialog.Builder(this).setTitle("Tạo album").setView(form).setNegativeButton("Hủy",null)
                .setPositiveButton("Chọn ảnh",(d,k)->{
                    String albumTitle=val(title);if(albumTitle.isEmpty()){notice("Nhập tên album.");return;}
                    pickPhotos(12,urls->{try{
                        JSONArray photos=new JSONArray();for(String url:urls)photos.put(obj("src",url,"note",""));
                        albums.put(obj("id","a"+UUID.randomUUID().toString().replace("-",""),"title",albumTitle,"photos",photos));
                        renderAlbums[0].run();
                    }catch(Exception e){notice("Không tạo được album.");}});
                }).show();
        });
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
                    "bio",val(bio),"exp",w.optInt("exp"),"gender",w.optString("gender"),"byear",w.optString("byear"),"rate",val(rate),"negot",val(rate).isEmpty(),"photo",profilePhoto[0],
                    "skills",w.optJSONArray("skills")==null?new JSONArray():w.optJSONArray("skills"),
                    "pub",published.isChecked(),"listed",w.optBoolean("listed"),
                    "albums",albums,"cv",cv);
                request("worker_save",obj("w",profile,"c",obj("phone",val(phone),"cmail",w.optString("cmail"),
                    "ref",w.optJSONArray("ref")==null?new JSONArray():w.optJSONArray("ref")),"s",obj()),
                    r->{notice("Đã lưu hồ sơ.");reload();},null);
            }catch(Exception e){notice("Không lưu được hồ sơ.");}
        });
    }
}
