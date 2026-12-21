# Ứng dụng Android "Tìm thợ" (TWA)

Ứng dụng Android này là bản đóng gói của chính website https://timtho.vercel.app/ (công nghệ Trusted Web Activity). Sửa web trên Vercel thì ứng dụng tự cập nhật theo, không cần build lại.

Việc build do GitHub làm miễn phí (GitHub Actions), bạn không cần cài Android Studio.

## Bước 1. Build thử (không cần chuẩn bị gì)

1. Đưa toàn bộ code này lên GitHub (thư mục `.github/workflows` phải có trong repo).
2. Vào repo → tab **Actions** → **Build Android app (Tìm thợ)** → **Run workflow**.
3. Chờ khoảng 5–10 phút. Xong, kéo xuống mục **Artifacts**, tải `tim-tho-android` (chứa `app-release-signed.apk` và `app-release-bundle.aab`).
4. Chép file `.apk` vào điện thoại Android, mở lên và cho phép cài từ nguồn không rõ để thử.

Lần chạy đầu chưa có khóa ký nên GitHub dùng khóa tạm. File này chỉ để thử, không đưa lên Google Play.

## Bước 2. Tạo khóa ký thật (làm một lần, rất quan trọng)

Trên máy tính có cài Java (JDK 17), chạy:

```
keytool -genkeypair -keystore android.keystore -alias android -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 android.keystore
```

(Trên macOS dùng `base64 -i android.keystore`.)

Trong repo GitHub → **Settings → Secrets and variables → Actions → New repository secret**, tạo 2 secret:
- `ANDROID_KEYSTORE_BASE64`: dán kết quả của lệnh `base64`
- `ANDROID_KEYSTORE_PASSWORD`: mật khẩu bạn đã đặt (mật khẩu kho khóa và khóa phải giống nhau)

**Sao lưu file `android.keystore` và mật khẩu ở nơi an toàn.** Mất khóa là không cập nhật được ứng dụng trên Google Play. Không đưa file này vào repo.

## Bước 3. Cho ứng dụng chạy toàn màn hình (không thanh địa chỉ)

1. Sau mỗi lần build, mở trang tóm tắt của lần chạy (Actions → lần chạy → Summary) và copy dòng **SHA-256**.
2. Sao chép `android-twa/assetlinks-template.json` thành `public/.well-known/assetlinks.json`, thay `REPLACE_WITH_PLAY_APP_SIGNING_CERTIFICATE_SHA256` bằng dòng SHA-256 đó.
3. Deploy lại Vercel. Kiểm tra mở được https://timtho.vercel.app/.well-known/assetlinks.json.
4. Gỡ ứng dụng cũ trên điện thoại, cài lại. Nếu chữ ký khớp, ứng dụng không còn thanh địa chỉ Chrome.

## Bước 4. Đưa lên Google Play

- Cần tài khoản nhà phát triển Google Play (phí một lần 25 USD).
- Tải file `app-release-bundle.aab` lên Play Console.
- Khi bật **Play App Signing**, Google ký lại ứng dụng bằng khóa của Google. Vào Play Console → App integrity, copy **App signing key certificate SHA-256** và thêm vào danh sách `sha256_cert_fingerprints` trong `assetlinks.json` (giữ cả chữ ký cũ để dùng cho bản cài thử).
- Mã ứng dụng `vn.timtho.app` không đổi được sau lần tải lên đầu tiên.

## iPhone

Ứng dụng trên App Store cần tài khoản Apple Developer (99 USD/năm) và máy Mac để build, nên chưa làm trong gói này. Người dùng iPhone vẫn dùng được bằng Safari → Chia sẻ → **Thêm vào Màn hình chính**.

## Lưu ý

- Đăng nhập Facebook trong ứng dụng vẫn chạy như trên web (mở trang Facebook rồi quay lại), không chuyển sang ứng dụng Facebook. Việc đó cần ứng dụng native có bộ SDK Facebook.
- Workflow chưa được chạy thử trên GitHub. Nếu lần đầu báo lỗi, mở log của bước bị đỏ và gửi cho người hỗ trợ.
