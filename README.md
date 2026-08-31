# Sale B2B CRM

Phần mềm CRM quản lý khách hàng, doanh số bán hàng và **thiết lập KPI theo từng nhân viên**
kèm **dashboard theo dõi hiệu suất**, được thiết kế dựa trên file mẫu
"Báo cáo Bán hàng CRM" (Set up → KPI → Customer → Data SALE → SET).

## Tính năng chính

- **Tổng quan (Dashboard)** — doanh thu thực tế so với KPI theo tháng, top nhân viên bán
  hàng, số khách hàng theo trạng thái chăm sóc (phễu bán hàng), doanh thu theo nhóm sản
  phẩm / tỉnh thành / nguồn, sinh nhật khách hàng trong tháng.
- **KPI nhân viên** — thiết lập chỉ tiêu doanh số theo từng nhân viên + nhóm hàng + tháng,
  tự động tính doanh số thực tế từ dữ liệu bán hàng và tỷ lệ đạt KPI, biểu đồ so sánh giữa
  các nhân viên.
- **Khách hàng** — danh sách, tìm kiếm/lọc theo trạng thái, nhân viên phụ trách, tỉnh/thành;
  hồ sơ chi tiết gồm thông tin khách hàng, lịch sử chăm sóc (ghi chú, phản hồi, phương án xử
  lý) và lịch sử đơn hàng.
- **Doanh số bán hàng** — ghi nhận từng giao dịch/tương tác bán hàng (ngày, khách hàng,
  nhân viên, nhóm hàng, nguồn, trạng thái, giá trị đơn hàng đã chốt).
- **Danh mục cài đặt** — quản lý dữ liệu dùng chung: nhân viên, tỉnh/thành phố, nhóm sản
  phẩm, nguồn, trạng thái chăm sóc (tương đương sheet "Set up" trong file mẫu).

## Công nghệ

Next.js (App Router) + TypeScript + Prisma/SQLite + Tailwind CSS + Recharts. Toàn bộ đọc
dữ liệu chạy trong Server Components; các thao tác ghi (thêm/sửa/xoá) dùng Server Actions.

## Bắt đầu

```bash
npm install
cp .env.example .env        # DATABASE_URL trỏ tới SQLite file cục bộ
npm run db:migrate           # tạo database theo schema (prisma/schema.prisma)
npm run db:seed              # nạp dữ liệu mẫu (từ file Excel CRM gốc)
npm run dev
```

Mở http://localhost:3000.

### Các lệnh khác

- `npm run build` / `npm run start` — build & chạy bản production.
- `npm run db:studio` — mở Prisma Studio để xem/sửa dữ liệu trực tiếp.
- `npm run lint` — kiểm tra ESLint.

## Cấu trúc dữ liệu

Mô hình dữ liệu (`prisma/schema.prisma`) ánh xạ từ file mẫu:

| Sheet gốc | Model |
|---|---|
| Set up | `Employee`, `Province`, `ProductGroup`, `Source`, `CareStatus` |
| Customer / Search | `Customer`, `CareLog`, `CustomerDocument` |
| Data SALE | `Order` (mỗi dòng là một giao dịch/tương tác bán hàng) |
| KPI | `KpiTarget` (chỉ tiêu theo nhân viên + nhóm hàng + tháng; doanh số thực tế được tính động từ `Order`, không lưu tĩnh) |
| SET / Báo Cáo Bán Hàng | các truy vấn tổng hợp trong `lib/queries.ts`, hiển thị ở trang Tổng quan |

Dữ liệu mẫu trong `prisma/seed-data/*.json` được trích xuất từ file Excel gốc và nhân rộng
qua các tháng 1–8/2026 (`prisma/seed.ts`) để dashboard có đủ dữ liệu minh hoạ theo thời gian.
