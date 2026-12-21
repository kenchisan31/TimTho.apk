# ThợViệt v1.3.2 – Vercel + Neon

## v1.3.2 – chuông thông báo, việc phù hợp và gọi trong chat

- Chuông thông báo nằm trên thanh đầu trang, mở danh sách thông báo, lọc chưa đọc và đánh dấu đã đọc.
- Khi có dự án mới, thợ đang hoạt động được báo nếu khớp ngành nghề và tỉnh/thành (hoặc hồ sơ chưa chọn tỉnh/thành). Mỗi dự án chỉ phát thông báo một lần; cập nhật đồng bộ không gửi lại.
- Trong chat có nút gọi thoại và gọi video. Cuộc gọi mở phòng Jitsi Meet riêng với mã ngẫu nhiên và gửi liên kết tham gia vào đoạn chat. Cần kết nối Internet và cho phép micro/camera; cuộc gọi dùng dịch vụ bên thứ ba meet.jit.si.
- Không cần migration mới. Cần triển khai mã nguồn; thông báo khi ứng dụng đóng cần cấu hình VAPID theo hướng dẫn bên dưới.

## Cấu trúc
- `public/`  giao diện (index.html, owner.html, worker.html, data.js, shared.js, style.css)
- `api/`     các hàm serverless: RPC, ảnh, Facebook Login và SEO
- `lib/`     logic server (`core.js`) + kết nối Neon (`db.js`)
- `db/`      `schema.sql` (tạo bảng), `seed.sql` (dữ liệu mẫu, không bắt buộc)

## Cài database (Neon)
1. Tạo project trên neon.tech (nên chọn region Singapore).
2. Neon Console → **Connect** → copy connection string.
3. Mở **SQL Editor**, dán toàn bộ `db/schema.sql` rồi Run.
   (hoặc trên máy: copy `.env.example` thành `.env.local`, điền DATABASE_URL, chạy `npm install && npm run db:setup`)
4. Muốn có dữ liệu mẫu: chạy thêm `db/seed.sql` (hoặc `npm run db:seed`).

## Đưa lên Vercel
1. Đẩy thư mục này lên GitHub (file `.env*` đã được .gitignore chặn).
2. vercel.com → **Add New → Project** → chọn repo. Framework: **Other**. Không cần Build Command.
3. **Settings → Environment Variables**: thêm `DATABASE_URL` = connection string của Neon (Production + Preview).
4. (Tuỳ chọn) Thêm `ADMIN_EMAILS` = email quản trị (nhiều email cách nhau dấu phẩy). Tài khoản đó đăng nhập rồi mở `/admin.html` để xem thống kê thật.
5. Deploy. Nếu đổi biến môi trường sau đó thì phải Redeploy.

### Đăng nhập Facebook và chọn vai trò

- Người mới vào lần đầu sẽ thấy ba lựa chọn vai trò. Chọn vai trò sẽ chuyển thẳng sang Facebook Login; sau khi Facebook xác thực, tài khoản mới được tạo theo vai trò vừa chọn.
- Nếu muốn đăng ký bằng email, chọn **Dùng email thay vì Facebook**, chọn vai trò, rồi điền biểu mẫu email.
- Người đã có tài khoản có thể chọn **Đã có tài khoản? Đăng nhập**. Vai trò hiện có của tài khoản được giữ nguyên.
- Không cần migration database cho luồng này. Đảm bảo cấu hình Facebook Login và biến môi trường `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `APP_URL` đã có trên Vercel.
- Chính sách CSP cho phép kết nối tới Nominatim và BigDataCloud để tra tỉnh/thành từ tọa độ GPS.


## Nâng cấp DB đã tạo từ bản cũ
Chạy lại `db/schema.sql` (hoặc `npm run db:setup`): phần cuối file chỉ thêm cột còn thiếu (logo, kind, addr, photos, done_req_at, done_at, verified) và cho phép vai trò `sup`, chạy lại nhiều lần vẫn an toàn.

## Xác nhận hoàn thành việc
Thợ bấm "Hoàn thành" → server lưu `done_req_at`; chủ dự án bấm "Xác nhận hoàn thành" → `done_at`. Đánh giá của chủ dự án về thợ đã hoàn thành việc sẽ có nhãn "Đã xác thực".


## Bản nâng cấp 1.1 – SEO và hardening API

- Bổ sung trang HTML được render phía server cho hồ sơ thợ công khai: `/tho/{id}`.
- Bổ sung trang HTML được render phía server cho dự án đang tuyển: `/du-an/{id}`.
- `/sitemap.xml` được tạo động từ hồ sơ thợ công khai và dự án chưa hoàn thành.
- `/robots.txt` được tạo động theo domain triển khai.
- Bổ sung metadata SEO, Open Graph và Schema.org cho trang hồ sơ/dự án.
- API từ chối request cross-site theo `Origin` / `Sec-Fetch-Site`, giới hạn payload JSON và kiểm tra chữ ký nhị phân của ảnh trước khi lưu.
- Không thay đổi bảng dữ liệu; không cần migration mới cho bản 1.1.

### Cấu hình domain SEO

Trên Vercel, nên đặt Environment Variable:

- `SITE_URL=https://ten-mien-cua-ban.vn`

Nếu không khai báo, hệ thống dùng `VERCEL_URL` hoặc host hiện tại để tạo canonical URL và sitemap.

### Cập nhật database

Dùng schema đầy đủ tại `db/schema.sql` (không dùng bản SQL rút gọn cũ nếu database chưa có các cột `jobs.done_req_at`, `jobs.done_at`, `reviews.verified`). Chạy:

```bash
npm run db:setup
```

Lệnh schema hiện tại có các câu `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, có thể chạy lại để bổ sung cột còn thiếu. Nếu trước đây bạn đã tạo database bằng file `thoviet.txt` rút gọn được gửi kèm và chưa chạy schema đầy đủ, có thể chạy riêng `db/migrate_legacy.sql` để bổ sung `done_req_at`, `done_at`, `verified` và các index còn thiếu. Sao lưu database trước khi chạy trên dữ liệu production.

### Kiểm tra sau deploy

1. Mở `/robots.txt` và xác nhận Sitemap trỏ đúng domain.
2. Mở `/sitemap.xml`, kiểm tra URL `/tho/...` và `/du-an/...`.
3. Mở một hồ sơ đã bật công khai: `/tho/ID`.
4. Mở một dự án chưa hoàn thành: `/du-an/ID`.
5. Dùng Google Search Console → Kiểm tra URL → Yêu cầu lập chỉ mục.

Lưu ý: SSR giúp Googlebot đọc nội dung trực tiếp nhưng không đảm bảo Google sẽ lập chỉ mục. Hồ sơ thiếu nội dung, trùng lặp hoặc chất lượng thấp vẫn có thể không được index.


### Phạm vi chưa thay đổi trong bản này

Bản 1.1 ưu tiên phần SEO kỹ thuật, PWA và hardening API mà không viết lại SPA để giảm rủi ro ảnh hưởng các luồng hiện có. Các hạng mục sau vẫn cần làm thành các giai đoạn riêng:

- Admin hiện tại vẫn là trang thống kê; chưa có hàng đợi duyệt hồ sơ/tin đăng, khóa tài khoản hoặc xử lý khiếu nại.
- Chưa tích hợp email/Web Push notifications.
- Chưa tích hợp MoMo/VNPay/VietQR, ký quỹ hoặc đối soát.
- Chưa triển khai KYC/CCCD; không nên thu thập CCCD trước khi có chính sách lưu trữ, phân quyền, mã hóa, thời hạn xóa và quy trình tuân thủ phù hợp.
- Chưa chuyển toàn bộ SPA sang Next.js/SSR. Các trang hồ sơ/dự án công khai đã có HTML server-render riêng để xử lý nhu cầu SEO trước, còn các màn hình sau đăng nhập tiếp tục dùng SPA.


## ThợViệt v1.2 – Quản trị, Web Push và giao dịch

### Cài đặt / nâng cấp

1. Cập nhật mã nguồn lên Vercel và chạy `npm install` để cài thêm `web-push`.
2. Chạy migration một lần trên database hiện tại: `npm run db:migrate:platform` (cần `DATABASE_URL` trong `.env.local`) hoặc dán `db/migrate_platform.sql` vào Neon SQL Editor.
3. Với database hoàn toàn mới, `db/schema.sql` đã bao gồm các bảng và cột mới; chạy `npm run db:setup`.
4. Trên máy local, chạy `npm run push:keys` để tạo cặp VAPID. Đưa `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` vào Vercel Environment Variables. **Không đưa private key vào frontend hoặc Git.**
5. Redeploy Vercel. Website phải chạy bằng HTTPS.
6. Người dùng đăng nhập, bấm nút 🔔 Thông báo → “Bật thông báo trên điện thoại” và cho phép thông báo trên trình duyệt.

### Thông báo trên điện thoại

- Android: Chrome/Edge hỗ trợ Web Push trên website HTTPS.
- iPhone/iPad: cần iOS/iPadOS 16.4 trở lên, thêm ThợViệt vào Màn hình chính (Add to Home Screen), mở ứng dụng từ biểu tượng vừa thêm, rồi cấp quyền thông báo.
- Mỗi thiết bị cần đăng ký quyền riêng. Người dùng có thể bật trên nhiều thiết bị; giới hạn 12 thiết bị/tài khoản.
- Nếu chưa cấu hình VAPID trên Vercel, thông báo trong hộp chuông vẫn được lưu trong Neon nhưng push ra màn hình khóa sẽ chưa gửi được.

### Quản trị và giao dịch

- `/admin.html`: khóa/mở khóa tài khoản, duyệt/từ chối hồ sơ thợ và dự án, xử lý báo cáo, xem hợp đồng và đối soát thủ công các giao dịch.
- `/trade.html`: tạo hợp đồng với thợ đã được chọn, theo dõi trạng thái hợp đồng, tạo khoản cần thanh toán và xem sổ giao dịch.
- `/report.html`: người dùng gửi báo cáo vi phạm.
- Kiểm duyệt theo kiểu **duyệt sau** (từ v1.3): hồ sơ thợ, gian hàng và dự án mới hiện ngay; quản trị viên có thể từ chối/ẩn khi cần. Dữ liệu công khai và sitemap chỉ lấy hồ sơ/dự án ở trạng thái đã duyệt.

**Giới hạn quan trọng:** module giao dịch hiện quản lý hợp đồng, phí nền tảng dự kiến và sổ khoản phải thu/chi. Nút “đã thu/đã hoàn” trong Admin là đối soát thủ công, không chứng minh tiền đã chuyển. Chưa kết nối MoMo/VNPay, chưa có webhook chữ ký, và chưa giữ tiền ký quỹ thực tế. Không quảng bá tính năng này là escrow cho tới khi tích hợp cổng thanh toán, cơ chế hoàn/giải ngân và quy trình pháp lý phù hợp.


### v1.2.1 – sửa kiểm tra mã thợ trong hợp đồng

Chuẩn hóa giá trị `BIGINT` từ PostgreSQL trước khi so sánh mã thợ đã được chọn, tránh lỗi kiểu dữ liệu khi tạo hợp đồng.


## v1.3.1 – bản vá riêng tư, an toàn dữ liệu và đóng gói

**Chạy SQL theo thứ tự (đều an toàn khi chạy lại):** `db/migrate_platform.sql` rồi `db/migrate_listed.sql`. Sao lưu trước khi chạy trên database thật (tạo một nhánh Neon từ `main`).

Thay đổi so với v1.2.1:
- **Kiểm duyệt duyệt-sau:** mặc định `approved` cho hồ sơ thợ, gian hàng và dự án; migration chuyển các bản ghi đang `pending` sang `approved`. Trang quản trị liệt kê cả gian hàng vật liệu (có nhãn Thợ / Gian hàng).
- **Trang công khai không lộ thông tin riêng tư:** `/du-an/{id}` chỉ hiện tên dự án, ngành, tỉnh/thành, giá, mô tả; không hiện địa chỉ cụ thể, tên chủ dự án hay ảnh. Số điện thoại và email trong phần chữ tự do (mô tả dự án, giới thiệu của thợ) tự động bị ẩn.
- **Hồ sơ thợ lên Google cần đồng ý riêng:** cột `workers.listed` (mặc định tắt) + ô đồng ý ghi rõ các trường được công khai. Gian hàng vật liệu không bao giờ lên trang công khai (Chợ chỉ dành cho chủ dự án).
- **Bộ nhớ đệm trang công khai ngắn** (`s-maxage=60`): tắt công khai hoặc ẩn dự án có hiệu lực sau khoảng 2 phút.
- **Chống spam:** giới hạn đăng ký, đăng dự án, mở cuộc trò chuyện, gửi tin nhắn, tải ảnh.
- **Chốt chặn dữ liệu:** mã số sai kiểu (ví dụ `3.5`, chuỗi, đối tượng) bị từ chối bằng lỗi 400, không còn lỗi 500. Số tiền và tỷ lệ phí hợp đồng vẫn có thể là số thập phân; giá trị hợp đồng/giao dịch tối đa 100 tỷ.
- **Đăng ký thông báo đẩy chỉ nhận địa chỉ dịch vụ thật** (Google FCM, Mozilla, Microsoft, Apple).
- Icon iPhone (`icon-180.png`) và icon maskable cho Android; nút 🔔 không còn đè lên thanh điều hướng dưới đáy trên điện thoại.

### Kiểm thử tự động

```bash
npm i --no-save jsdom @electric-sql/pglite     # chỉ cài cho việc kiểm thử, không đưa vào package.json
node tests/run-all.mjs                         # chạy từ thư mục gốc của dự án
```
Bộ kiểm thử dùng cơ sở dữ liệu PostgreSQL giả lập trong bộ nhớ (không động tới Neon) và trình duyệt giả lập. Nó gồm: gửi hàng nghìn yêu cầu dữ liệu rác vào mọi API, giới hạn spam, trang công khai/SEO (kể cả không lộ thông tin riêng tư), hợp đồng/giao dịch/thông báo/báo cáo, phân quyền, và khói thử giao diện của mọi trang. **Chưa thay thế việc thử trên Neon thật, trình duyệt thật và điện thoại thật.**

## Đăng nhập Facebook và luồng dịch vụ 24/7

- Luồng tìm việc/báo giá của thợ và đăng dự án của chủ đã được gỡ khỏi điều hướng. Thợ dùng hồ sơ để chọn việc nhận và cập nhật vị trí; khách thuê tìm theo nhóm dịch vụ rồi cấp vị trí để quét thợ ở gần. Chợ vật liệu vẫn giữ nguyên.
- Với database hiện có, chạy một lần npm run db:migrate:facebook hoặc dán db/migrate_facebook_login.sql vào Neon SQL Editor. Migration tạo bảng social_accounts để liên kết Facebook ID và facebook_deletion_requests để tra trạng thái xóa. Database mới có cả hai bảng trong db/schema.sql.
- Tạo ứng dụng ở Meta for Developers, thêm sản phẩm Facebook Login, đặt Privacy Policy URL là https://homeworker1.vercel.app/privacy.html, OAuth Redirect URI là https://homeworker1.vercel.app/api/facebook?action=callback và Data Deletion Request URL là https://homeworker1.vercel.app/api/facebook?action=deletion (đổi domain nếu bạn dùng domain khác).
- Thêm các biến môi trường Vercel: APP_URL=https://homeworker1.vercel.app, FACEBOOK_APP_ID, FACEBOOK_APP_SECRET. FACEBOOK_GRAPH_VERSION không bắt buộc; mặc định v27.0. Sau khi thêm biến, redeploy.
- Ứng dụng Meta cần cấu hình domain và chuyển sang Live để người dùng ngoài danh sách kiểm thử đăng nhập được. Mã nguồn không chứa App Secret.

Facebook ID được lưu riêng trong social_accounts; khi Facebook trả email trùng tài khoản cũ, hệ thống liên kết Facebook với tài khoản đó và giữ nguyên vai trò. Người dùng mới chọn một trong ba vai trò trên màn hình riêng trước khi đăng nhập/đăng ký; tài khoản Facebook mới được tạo ngay theo lựa chọn, không cần qua đăng ký email riêng. Biểu mẫu đăng nhập và đăng ký không lặp lại ba lựa chọn này.

- Mặc định Facebook chỉ được hỏi `public_profile,email`. Để điền tỉnh/thành từ mục “Đang sống tại” trên Facebook, Meta phải duyệt quyền `user_location`; sau khi được duyệt, thêm biến Vercel `FACEBOOK_REQUEST_USER_LOCATION=true` rồi redeploy. Nếu Meta chưa duyệt hoặc người dùng không cấp quyền, đăng nhập vẫn chạy và thợ có thể nhập/chọn tỉnh thành thủ công.
- Khi link mở trong ứng dụng Facebook/Instagram/Zalo: trên Android trang tự chuyển sang Chrome (`intent://`); trên iPhone hiện nút “Mở trong Safari” (`x-safari-https://`). Một số phiên bản iOS có thể vẫn cần người dùng bấm ⋯ → “Mở trong Safari”. Mở ứng dụng Facebook khi đăng nhập là do Facebook/hệ điều hành quyết định.
- Tài khoản Facebook đã tồn tại với vai trò khác: vẫn vào tài khoản cũ, nhưng hiện thông báo “Đã vào tài khoản hiện có” cho biết vai trò hiện tại.
- Nếu `FACEBOOK_REQUEST_USER_LOCATION=true` mà Meta từ chối quyền `user_location` (chưa duyệt), hệ thống tự thử đăng nhập lại chỉ với `public_profile,email` (cookie `fb_basic`), không báo lỗi cho người dùng. Đây là phương án dự phòng dựa trên thông báo lỗi của Facebook; cần kiểm tra thực tế khi bật quyền.
