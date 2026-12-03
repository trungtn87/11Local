# Kiến trúc Cloudflare của Gia Đình Gấu

Worker phục vụ Next.js App Router, API hiện có và tài nguyên tĩnh. OpenNext giữ App Router, route handlers và SSR với thay đổi nhỏ. Ứng dụng nâng Next.js từ 16.4.4 lên 16.4.5 để dùng OpenNext 1.20.19. vinext 1.4.7 yêu cầu React và React DOM từ 19.3.1, trong khi repo dùng 19.3.0, và thay runtime Next bằng lớp tương thích Vite. Bản build OpenNext đã chạy thành công. [Cloudflare Next.js](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/)

D1 lưu UUID dạng text, ngày dưới dạng ISO, boolean thành 0/1, khoá ngoại và ràng buộc duy nhất. Các lượt đóng góp dùng D1 batch để giữ quan hệ và idempotency. Worker kiểm tra quyền đang hiệu lực từ D1, kể cả với session đã cấp trước đó.

R2 Standard private lưu ảnh. URL `/api/photos/:id` tra quyền trong D1 trước khi mở ảnh. Ảnh ẩn hoặc album lưu trữ không phục vụ lại qua cache cũ. Trình duyệt dùng canvas xuất WebP 2048px tối đa, chất lượng 82%, áp hướng EXIF và loại metadata. Worker xác minh khung chứa và kích thước WebP, lưu SHA-256 và ghi ảnh theo ID tải ổn định. Quy trình dọn ảnh dùng hàng đợi D1 và cron riêng.

Giới hạn tham chiếu là 100.000 request/ngày và 10 ms CPU/request của Workers Free, D1 Free 500 MB mỗi DB, cùng R2 Standard miễn phí 10 GB-tháng, 1 triệu tác vụ Class A và 10 triệu Class B mỗi tháng. Dung lượng nguồn nhỏ hơn hạn mức lưu trữ hiện hành. Chi phí thực tế cần đối chiếu bằng số liệu của tài khoản sau khi chạy tải thật. [Workers](https://developers.cloudflare.com/workers/platform/limits/) · [D1](https://developers.cloudflare.com/d1/platform/limits/) · [R2](https://developers.cloudflare.com/r2/pricing/)
