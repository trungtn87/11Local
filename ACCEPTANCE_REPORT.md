# Nghiệm thu

**PARTIAL**. Tài nguyên staging là D1 APAC và R2 Standard private `gaufamily-staging`. Production đích là `https://gaufamily.io.vn`.

| Hạng mục | Bằng chứng hoặc phần còn thiếu |
| --- | --- |
| Next.js và Workers build | OpenNext build đạt. Cloudflare nhận bundle 1.515 KiB nén, 80 tài nguyên tĩnh và startup 129 ms. Cần tải đại diện trên Workers Free để xác minh thêm CPU và RAM. |
| Schema và tính toàn vẹn | Hai migration D1 staging đạt. Test SQLite kiểm tra khóa ngoại, cascade, hàng đợi xóa và rollback khi retry. |
| Sao lưu Neon, đối soát | Khôi phục được đủ 8 bảng nghiệp vụ. D1 staging khớp 100% các hàng, R2 staging khớp 408/408 SHA-256. |
| Web và API | Staging đã qua smoke test, API tải ảnh thật và HTTP 304. Cần nghiệm thu trên Worker production. |
| Upload và phân quyền | Unit test WebP đạt. Cần kiểm tra nhiều ảnh, retry, Admin, OAuth và thu hồi quyền trên thiết bị thật. |
| Backup/restore D1 và R2 | Công cụ tải ảnh và manifest có sẵn. Cần diễn tập restore đầy đủ trên tài nguyên staging riêng. |
| CI/CD và DNS | Workflow đã chuẩn bị. Cần checks của PR, bảo vệ GitHub Environment và phê duyệt cutover. |
| Chi phí | Chưa bật Workers Paid. Chi phí thực tế, mức dùng và cảnh báo cần theo dõi trên tài khoản đang vận hành. |

Dùng Chrome Android, Safari iOS và desktop kiểm tra đăng nhập, upload nhiều ảnh có EXIF orientation, thử lại ảnh đã ghi, xem/vuốt ảnh, map, timeline, bình luận, archive/restore và thu hồi thành viên. Xác minh album/ảnh bị ẩn qua URL cũ và điều kiện HTTP cache.
