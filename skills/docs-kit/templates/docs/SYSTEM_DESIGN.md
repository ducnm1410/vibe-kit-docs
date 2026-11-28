# Thiết kế hệ thống

> Cập nhật lần cuối: {{YYYY-MM-DD}}
> Hệ thống LÚC CHẠY: hạ tầng, dịch vụ, job nền, luồng dữ liệu, chịu lỗi. Cấu trúc code ở [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Hạ tầng

| Thành phần | Chạy ở | Vai trò | Cấu hình |
|---|---|---|---|
| {{Web/API}} | {{Railway / Vercel / VM}} | {{…}} | `{{file config}}` |
| {{Cơ sở dữ liệu}} | {{Supabase / RDS}} | {{…}} | {{…}} |
| {{Job nền / cron}} | {{…}} | {{…}} | {{lịch}} |

**Môi trường:** {{dev / staging / production — cái nào dùng chung dữ liệu với cái nào}}

## 2. Dịch vụ ngoài

| Dịch vụ | Dùng để | Xác thực | Giới hạn tần suất / hạn mức | Khi lỗi |
|---|---|---|---|---|
| {{…}} | {{…}} | {{OAuth / key}} | {{…}} | {{thử lại / bỏ qua / báo}} |

## 3. Luồng dữ liệu

{{Dữ liệu đi từ đâu → qua bước nào → nằm ở đâu → ai đọc. Kèm sơ đồ.}}

## 4. Job nền và lịch chạy

| Job | Lịch | Làm gì | Log / theo dõi | Chạy lại an toàn? |
|---|---|---|---|---|
| {{…}} | {{cron, múi giờ}} | {{…}} | {{…}} | {{có / không}} |

## 5. Cache và tính nhất quán

{{Cái gì được cache, bao lâu, làm mới khi nào; dữ liệu trễ bao lâu (D-1?).}}

## 6. Chịu lỗi và giới hạn

- {{Hết hạn token, API ngoài sập, job chết giữa chừng — hệ thống làm gì}}
- {{Giới hạn đã biết: số bản ghi, kích thước file, thời gian}}

## 7. Bảo mật vận hành

- {{Bí mật nằm ở đâu, mã hoá gì, ai truy cập được production}}
