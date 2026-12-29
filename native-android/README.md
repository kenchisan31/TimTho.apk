# Tìm thợ Android native

Ứng dụng Java Android độc lập, không mở website bằng TWA. Ứng dụng gọi
`https://timtho-theta.vercel.app/api/rpc` và API Facebook hiện có, dùng chung
tài khoản và cơ sở dữ liệu với website. Website và workflow TWA cũ được giữ nguyên.

## Chức năng có trong bản này

- Đăng ký theo vai trò, đăng nhập email và Facebook, lưu phiên trên thiết bị.
- Chọn nhóm và công việc, xin quyền vị trí Android ngay khi chọn việc.
  Nếu cài đặt vị trí cần thay đổi, Google Play services có thể hiện hộp hệ thống.
  Sau khi đồng ý, ứng dụng lấy vị trí và tìm thợ. Nếu không lấy được, có tìm theo tỉnh/thành.
- Xem thợ, nhắn tin, thuê và kết thúc/hủy lượt thuê, đánh giá khi hoàn thành.
- Hồ sơ thợ và gian hàng cơ bản, lưu vị trí hoạt động, xem Chợ.
- Xem danh sách thông báo và đánh dấu đã đọc.

## Giới hạn

Đây là bản Android đầu tiên. Chưa có thông báo đẩy khi ứng dụng đóng, tải ảnh,
quản lý album/CV đầy đủ, cuộc gọi, thanh toán và toàn bộ màn hình quản trị.
Danh mục dịch vụ được đóng gói trong assets/services.json; khi đổi danh mục web
cần cập nhật tệp này tương ứng. Các lựa chọn quyền vị trí do Android quyết định.
Không thể tự bật GPS hoặc tự chọn thay người dùng.

## Build trên GitHub

1. Upload thư mục `native-android` và file
   `.github/workflows/build-native-android.yml` vào đúng vị trí trong repo.
   Giữ nguyên các file website và workflow cũ.
2. Settings → Secrets and variables → Actions, đặt `FACEBOOK_CLIENT_TOKEN`
   của ứng dụng Meta. Đặt thêm `ANDROID_KEYSTORE_BASE64` và
   `ANDROID_KEYSTORE_PASSWORD` để dùng khóa ký ổn định, alias phải là `android`.
3. Actions → Build native Android (Tìm thợ) → Run workflow.
4. Tải artifact `tim-tho-native-android`, giải nén và cài APK.
5. Dùng Facebook key hash trong Summary để cấu hình Android trên Meta.
   Package là `vn.timtho.app`. Kiểm tra cấu hình Meta và quyền ứng dụng trước khi thử.

Nếu chưa có khóa ký, workflow tạo khóa tạm. APK này chỉ dùng thử, mỗi lần build
có thể không cài đè lên bản trước được. Cùng package với TWA, nhưng chỉ cài đè
được nếu cùng khóa ký. Gỡ bản cũ có thể mất dữ liệu cục bộ; dữ liệu tài khoản
trên máy chủ vẫn giữ nguyên. Hãy dùng cùng khóa ký lâu dài cho bản phát hành.

## Build cục bộ

Cần JDK 17, Gradle 8.9 và Android SDK 35. Đặt biến môi trường
`FACEBOOK_CLIENT_TOKEN`, `ANDROID_KEYSTORE_FILE` (đường dẫn khóa),
`ANDROID_KEYSTORE_PASSWORD` rồi chạy `gradle -p native-android :app:assembleRelease`.
Khóa phải có alias `android` với cùng mật khẩu khóa và kho khóa.
