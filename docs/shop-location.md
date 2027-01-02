# Vị trí cửa hàng

Chủ cửa hàng có thể dùng GPS, dán ghim Google Maps hoặc tra địa chỉ trong màn hình sửa gian hàng.
Liên kết tìm kiếm Google Maps chỉ chứa chữ không cung cấp tọa độ. Hãy chọn đúng địa điểm rồi chia sẻ ghim.

Để tra địa chỉ tự động, đặt `GEOAPIFY_API_KEY` trong biến môi trường phía server của Vercel.
Địa chỉ cửa hàng được gửi tới Geoapify khi tra cứu hoặc lưu hồ sơ chưa có tọa độ.
Hệ thống thử tên tỉnh hiện tại và một số tên cũ khi cần. Với đường Bùi Sỹ Tiêm ở Đông Hưng, hệ thống có thể tra thêm tên thị trấn và tỉnh Thái Bình trước sắp xếp.
Hệ thống chỉ tự chọn một kết quả duy nhất khi số nhà, đường, địa phương phù hợp và có độ tin cậy cao ở cấp tòa nhà.
Người bán có thể kiểm tra điểm trên bản đồ và chọn lại khi có nhiều kết quả.
Kết quả khác cần chủ cửa hàng xác nhận. Khoảng cách từ địa chỉ được ghi là ước tính.

Với các gian hàng đã có từ trước, có thể chạy `node scripts/backfill-shop-locations.mjs` để đếm số hồ sơ còn thiếu.
Sau khi cấu hình `DATABASE_URL` và `GEOAPIFY_API_KEY` trong môi trường quản trị, dùng `--preview` để tra thử hoặc `--apply` để lưu các kết quả đủ tin cậy.
Tra cứu có thể phát sinh phí theo gói Geoapify. Không đưa khóa vào mã nguồn.
