# Triển khai Cloudflare

## Staging

Tạo D1 và R2 Standard `gaufamily-staging`, để bucket private, tắt public development URL. Đặt `GAUFAMILY_D1_ID` và `GAUFAMILY_SITE_URL` theo môi trường rồi chạy `node scripts/cloudflare-config.mjs staging`. File Wrangler được tạo tự động và bỏ qua bởi Git. Chạy `npm ci`, `npm run check`, sau đó dùng `wrangler d1 migrations apply DB --remote --config wrangler.deployment.json` và `wrangler deploy --config wrangler.deployment.json`.

Đặt `GAUFAMILY_STAGING_PASSWORD` bằng Workers Secret. Staging yêu cầu HTTP Basic với username `gaufamily` ngoài endpoint health. Khi cần viết để thử nghiệp vụ, đặt biến `GAUFAMILY_READ_ONLY=false`. Dùng OAuth credential staging và đăng ký callback của đúng staging origin.

Để chuyển dữ liệu, cấp biến `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `GAUFAMILY_D1_ID` qua quản lý bí mật. Có thể chuyển token tạm từ `wrangler auth token --json` thẳng vào môi trường tiến trình. Sau `snapshot`, chạy `transfer` và `verify` với `--target staging`. Công cụ chỉ chuyển snapshot, giữ nguyên nguồn, và đối chiếu mọi bản ghi và ảnh qua API D1/R2.

## Production và rollback

Bản SPA không đổi schema. Production ban đầu dùng D1/R2 đã đối soát, với `GAUFAMILY_PROMOTE_STAGING=true`, ID D1 đã chuyển dữ liệu và `GAUFAMILY_SITE_URL=https://gaufamily.io.vn`. Worker được giữ cùng tên để dùng lại OAuth và session secrets đã cấu hình. Tên miền chính phục vụ Static Assets với API trên cùng origin. Worker chuyển hướng www dùng config `wrangler.www.json`. Chỉ bật bước migration trong workflow khi có migration schema đã được duyệt.

1. Sau nghiệm thu staging, xác nhận lại đóng băng ghi nguồn, sao lưu cuối, checksum và đủ quyền triển khai. Tạo tài nguyên production mới, áp migration, nhập và đối soát dữ liệu trước khi phục vụ.
2. Thêm Free zone `gaufamily.io.vn`. Xuất danh sách DNS từ nhà đăng ký, đối chiếu đầy đủ A/AAAA, CNAME, MX, TXT và xác nhận DNSSEC theo cài đặt thật trước khi đổi nameserver. Gắn custom domain apex và www. Worker chuyển www về apex qua HTTPS và giữ path/query.
3. Cấu hình Worker secrets `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `USER_SESSION_SECRET`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`. Callback production giữ nguyên `https://gaufamily.io.vn/api/auth/google/callback`.
4. Cấu hình GitHub Environments `staging` và `production` với biến và secret tương ứng. Bật `GAUFAMILY_PRODUCTION_ENABLED` ở cấp repository sau khi được duyệt, đặt protected environment cho production và chỉ phát hành sau khi CI đạt. Mặc định Worker chỉ đọc để giảm rủi ro lúc chuyển đổi.
5. Kiểm tra health, Google OAuth, Admin, truy cập ảnh và quyền đã thu hồi. Xác nhận checksum và ngân sách trước khi mở ghi. Giữ nguyên backup và Neon nguồn đến khi Owner xác nhận.

Phục hồi mã bằng một Workers deployment đã kiểm thử và tương thích với schema hiện hành. Nếu cần phục hồi dữ liệu, đóng ghi trước và dùng D1 Time Travel cùng bản sao R2 có mốc khớp. VPS đã dừng nên phương án khôi phục không phụ thuộc origin cũ.

VPS Motion bỏ cấu hình `nha-cua-gau` khỏi danh sách tài nguyên container. Nếu theo dõi uptime, dùng `/api/monitor/resources`; endpoint báo trạng thái D1 và Worker, còn Cloudflare Dashboard cung cấp request, CPU time, lỗi và dung lượng. Giữ các cấu hình Nhân Hòa lịch sử cho đến nghiệm thu.
