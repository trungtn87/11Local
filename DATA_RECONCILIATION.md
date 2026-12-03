# Đối soát dữ liệu

Archive PostgreSQL gốc giữ cả schema, dữ liệu và ảnh. Bản chuyển đổi dùng dữ liệu từ lần khôi phục được cô lập, so sánh đúng tập bảng và cột, chuẩn hóa timestamp về UTC, kiểm tra foreign keys và giữ ID. Mỗi bảng có số dòng, dung lượng metadata chuẩn hóa và SHA-256 toàn bộ các hàng sắp theo khóa chính. SHA-256 ảnh tính từ byte nguồn, R2 giữ nguyên byte ngay cả khi ảnh nguồn đã là WebP.

Ngày 03/12/2026, bản khôi phục PostgreSQL và bản chuyển đổi SQLite có cùng tám tập dữ liệu. Tổng metadata chuẩn hóa 321.085 byte. 408 ảnh đều đọc được, tổng 146.738.112 byte, 0 lỗi định dạng và 0 vi phạm foreign key. Manifest chứa thông tin gia đình được lưu trong thư mục dữ liệu riêng.

| Bảng | Bản ghi nguồn đã chuyển đổi |
| --- | ---: |
| users | 2 |
| family_albums | 20 |
| family_places | 23 |
| family_milestones | 31 |
| family_photos | 408 |
| family_place_albums | 30 |
| family_contribution_batches | 51 |
| family_photo_comments | 0 |

Đã đọc lại và đối chiếu 100% các hàng trên D1 staging cùng 408/408 SHA-256 ảnh trên R2 staging. Tổng dữ liệu ảnh nguồn 146.738.112 byte, khoảng 0,147 GB. Bản khôi phục DB staging có kích thước 626.688 byte. Một ảnh thực được kiểm lại qua đường dẫn API, khớp kích thước, MIME và SHA-256. HTTP trả 304 với ETag hợp lệ và 401 khi thiếu quyền truy cập staging.

Từ bản PostgreSQL đã restore, chạy `python scripts/cloudflare_data.py snapshot <private-dir>` với biến kết nối libpq. Có thể dùng `--postgres-container` nếu container được cô lập. Điều khiển đích rõ ràng bằng `--target staging` hoặc `--target production`. Chạy `transfer` rồi `verify` theo hướng dẫn triển khai.
