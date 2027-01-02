# Vị trí cửa hàng

Chủ cửa hàng có thể dùng GPS, dán ghim Google Maps hoặc tra địa chỉ trong màn hình sửa gian hàng.
Liên kết tìm kiếm Google Maps chỉ chứa chữ không cung cấp tọa độ. Hãy chọn đúng địa điểm rồi chia sẻ ghim.

Để tra địa chỉ tự động, đặt `GEOAPIFY_API_KEY` trong biến môi trường phía server của Vercel.
Địa chỉ cửa hàng được gửi tới Geoapify khi tra cứu hoặc lưu hồ sơ chưa có tọa độ.
Hệ thống chỉ tự lưu kết quả trùng số nhà và có độ tin cậy cao ở cấp tòa nhà.
Kết quả khác cần chủ cửa hàng xác nhận. Khoảng cách từ địa chỉ được ghi là ước tính.

Với các gian hàng đã có từ trước, có thể chạy `node scripts/backfill-shop-locations.mjs` để đếm số hồ sơ còn thiếu.
Sau khi cấu hình `DATABASE_URL` và `GEOAPIFY_API_KEY` trong môi trường quản trị, dùng `--preview` để tra thử hoặc `--apply` để lưu các kết quả đủ tin cậy.
Tra cứu có thể phát sinh phí theo gói Geoapify. Không đưa khóa vào mã nguồn.
