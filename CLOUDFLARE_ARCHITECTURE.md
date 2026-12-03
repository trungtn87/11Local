# Kiến trúc Cloudflare của Gia Đình Gấu

React SPA build bằng Vite. Workers Static Assets phục vụ HTML, CSS, JavaScript và đường dẫn mở trực tiếp. Điều hướng và hiển thị giao diện diễn ra trong trình duyệt. Worker nhỏ xử lý API, Google OAuth, session, D1, R2, health và đường dẫn tương thích. Hai bản SSR trước đó (OpenNext và vinext) có P99 CPU vượt mục tiêu Free. [Cloudflare Static Assets](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)

D1 lưu UUID dạng text, ngày dưới dạng ISO, boolean thành 0/1, khoá ngoại và ràng buộc duy nhất. Các lượt đóng góp dùng D1 batch để giữ quan hệ và idempotency. Worker kiểm tra quyền đang hiệu lực từ D1, kể cả với session đã cấp trước đó.

R2 Standard private lưu ảnh. URL `/api/photos/:id` tra quyền trong D1 trước khi mở ảnh. Ảnh ẩn hoặc album lưu trữ không phục vụ lại qua cache cũ. Trình duyệt dùng canvas xuất WebP 2048px tối đa, chất lượng 82%, áp hướng EXIF và loại metadata. Worker xác minh khung chứa và kích thước WebP, lưu SHA-256 và ghi ảnh theo ID tải ổn định. Quy trình dọn ảnh dùng hàng đợi D1 và cron riêng.

Giới hạn tham chiếu là 100.000 request/ngày và 10 ms CPU/request của Workers Free, D1 Free 500 MB mỗi DB, cùng R2 Standard miễn phí 10 GB-tháng, 1 triệu tác vụ Class A và 10 triệu Class B mỗi tháng. Dung lượng nguồn nhỏ hơn hạn mức lưu trữ hiện hành. Chi phí thực tế cần đối chiếu bằng số liệu của tài khoản sau khi chạy tải thật. [Workers](https://developers.cloudflare.com/workers/platform/limits/) · [D1](https://developers.cloudflare.com/d1/platform/limits/) · [R2](https://developers.cloudflare.com/r2/pricing/)

Staging sử dụng khoảng 0,147 GB cho một bản ảnh, tương đương 1,47% hạn mức R2 Standard. Staging và bản diễn tập khôi phục dùng khoảng 0,293 GB. Tần suất đọc ảnh, tải tệp mới và lưu trữ của các ứng dụng khác cùng tài khoản ảnh hưởng chi phí. Kiểm tra bảng Billable Usage và thêm budget alert nếu tài khoản Pay-as-you-go hỗ trợ. [Cloudflare Budget alerts](https://developers.cloudflare.com/billing/manage/budget-alerts/)
