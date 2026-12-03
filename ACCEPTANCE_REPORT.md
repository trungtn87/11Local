# Nghiệm thu

**PARTIAL**. Tài nguyên staging là D1 APAC và R2 Standard private `gaufamily-staging`. Production đích là `https://gaufamily.io.vn`.

| Hạng mục | Bằng chứng hoặc phần còn thiếu |
| --- | --- |
| Next.js và Workers build | OpenNext build đạt. Cloudflare nhận bundle 1.515 KiB nén, 80 tài nguyên tĩnh và startup 129 ms. |
| Workers Free | OpenNext có 42 request, 0 lỗi, CPU P50 25,1 ms, P99 198,7 ms, bộ nhớ P99 23,6 MiB. Worker vinext thử nghiệm có 17 request, 0 lỗi, CPU P50 7,4 ms, P99 127,1 ms, bộ nhớ P99 12,7 MiB. Cả hai mẫu có P99 trên 10 ms. |
| Schema và tính toàn vẹn | Hai migration D1 staging đạt. Test SQLite kiểm tra khóa ngoại, cascade, hàng đợi xóa và rollback khi retry. |
| Sao lưu Neon, đối soát | Khôi phục được đủ 8 bảng nghiệp vụ. D1 staging khớp 100% các hàng, R2 staging khớp 408/408 SHA-256. |
| Web và API | Staging đã qua smoke test, API tải ảnh thật và HTTP 304. Cần nghiệm thu trên Worker production. |
| Upload và phân quyền | Unit test WebP đạt. Cần kiểm tra nhiều ảnh, retry, Admin, OAuth và thu hồi quyền trên thiết bị thật. |
| Backup/restore D1 và R2 | Xuất backup ra ngoài Cloudflare, khôi phục vào D1/R2 riêng. Tám bảng và 408/408 checksum ảnh đều khớp. |
| CI/CD và DNS | GitHub CI đạt trên PR #113, gồm test HTTP ghi và kiểm tra runtime. Zone Cloudflare Active. GitHub Environment staging đã có biến định danh. Cần cấp deployment secret và nghiệm thu cutover. |
| Chi phí | Chưa bật Workers Paid. Chi phí thực tế, mức dùng và cảnh báo cần theo dõi trên tài khoản đang vận hành. |

Dùng Chrome Android, Safari iOS và desktop kiểm tra đăng nhập, upload nhiều ảnh có EXIF orientation, thử lại ảnh đã ghi, xem/vuốt ảnh, map, timeline, bình luận, archive/restore và thu hồi thành viên. Xác minh album/ảnh bị ẩn qua URL cũ và điều kiện HTTP cache.
