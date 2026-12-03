# Nghiệm thu

**PARTIAL**. Tài nguyên staging là D1 APAC và R2 Standard private `gaufamily-staging`. Production đích là `https://gaufamily.io.vn`.

| Hạng mục | Bằng chứng hoặc phần còn thiếu |
| --- | --- |
| Next.js và Workers build | OpenNext build đạt. Wrangler dry run ~1,48 MiB nén với 80 tài nguyên tĩnh. Giới hạn CPU/RAM cần kết quả chạy trên Cloudflare. |
| Schema và tính toàn vẹn | Hai migration D1 staging đạt. Test SQLite kiểm tra khóa ngoại, cascade, hàng đợi xóa và rollback khi retry. |
| Sao lưu Neon, đối soát | Archive đủ 8 bảng. Kiểm tra kết quả khôi phục và từng checksum tại báo cáo đối soát. |
| Web và API | Giữ các route hiện có. Cần nghiệm thu trên Worker chính thức và kiểm tra hiệu năng chuyển trang/bản đồ. |
| Upload và phân quyền | Unit test WebP đạt. Cần kiểm tra nhiều ảnh, retry, Admin, OAuth và thu hồi quyền trên thiết bị thật. |
| Backup/restore D1 và R2 | Công cụ tải ảnh và manifest có sẵn. Cần diễn tập restore đầy đủ trên tài nguyên staging riêng. |
| CI/CD và DNS | Workflow đã chuẩn bị. Cần checks của PR, bảo vệ GitHub Environment và phê duyệt cutover. |
| Chi phí | Chưa bật Workers Paid. Chi phí thực tế, mức dùng và cảnh báo cần theo dõi trên tài khoản đang vận hành. |

Dùng Chrome Android, Safari iOS và desktop kiểm tra đăng nhập, upload nhiều ảnh có EXIF orientation, thử lại ảnh đã ghi, xem/vuốt ảnh, map, timeline, bình luận, archive/restore và thu hồi thành viên. Xác minh album/ảnh bị ẩn qua URL cũ và điều kiện HTTP cache.
