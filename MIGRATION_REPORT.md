# Báo cáo migration

Trạng thái **PARTIAL**, ngày 03/12/2026. Baseline `c4891fa05eda5660edc5a4fd98575b6633bb6e70`. Các thay đổi và chứng cứ CI theo dõi tại [issue #112](https://github.com/trungtn87/11Local/issues/112).

[Draft PR #113](https://github.com/trungtn87/11Local/pull/113) có CI đạt cho build Workers và bài kiểm tra API ghi, thử lại, thu hồi quyền và ảnh lưu trữ. [GitHub Actions](https://github.com/trungtn87/11Local/actions/runs/47025534515)

- Đã tạo archive Neon bằng kết nối trực tiếp xác minh TLS từ tài khoản chỉ đọc. Archive 167.422.592 byte, chứa dữ liệu 8 bảng. SHA-256 `e91865bd840166dd3141c83236aab68365d8aac8e78b9b9a0479c5ede3bb5861`.
- Đã restore đủ tám bảng nghiệp vụ vào PostgreSQL 17 trong Docker không có mạng. Bản archive giữ nguyên extension/schema dịch vụ Neon. Bản diễn tập này chỉ bỏ qua `pg_session_jwt` và `pgrst`, sau đó chuyển đổi đủ 408 ảnh.
- Đã chuyển truy vấn sang D1, chuyển upload và tải ảnh sang R2, thay monitor Linux bằng HTTP health check, bổ sung build và CI/CD Workers.
- Đã tạo D1 APAC và R2 Standard `gaufamily-staging`, hai migration D1 staging chạy thành công.
- Worker chạy ở [staging](https://gaufamily-staging.trungtn87.workers.dev), với chế độ chỉ đọc và mật khẩu truy cập riêng.
- Đối soát staging đạt toàn bộ dữ liệu của 8 bảng và 408/408 SHA-256 ảnh.
- Xuất bản sao staging ra ngoài Cloudflare, phục hồi vào D1 và R2 Standard riêng `gaufamily-staging-restore`. Đọc lại toàn bộ bảng và ảnh để xác minh bản phục hồi.
- DNS ban đầu dùng `ns1.zonedns.vn` đến `ns4.zonedns.vn` và apex trả `103.159.50.23`. Kiểm tra lại ngày 03/12/2026 qua DNS-over-HTTPS trả nameserver `salvador.ns.cloudflare.com` và `summer.ns.cloudflare.com`. Cloudflare báo zone Active. Production vẫn chờ gắn Worker và nghiệm thu.
- OpenNext và vinext đều chạy được bản đọc trên Cloudflare. Mẫu đo P99 CPU vượt 10 ms ở cả hai. Google OAuth thật, trình duyệt trên thiết bị thật, đối chiếu toàn bộ DNS và workflow deploy từ GitHub là các mục chờ xác minh.

Theo dõi số liệu riêng tại [đối soát](DATA_RECONCILIATION.md) và kết quả theo luồng tại [nghiệm thu](ACCEPTANCE_REPORT.md).
