# PnL Dashboard

PnL Dashboard là một ứng dụng Next.js dùng để theo dõi lãi/lỗ giao dịch, quản lý balance theo ngày và đồng bộ dữ liệu từ MEXC. Dự án kết hợp dashboard cục bộ với các API server-side để lấy lệnh, lưu lịch sử vào MongoDB và tính toán các chỉ số giao dịch quan trọng.

## Tính năng chính

- Theo dõi PnL thủ công theo ngày và lưu trạng thái trên máy người dùng.
- Hiển thị balance curve, thống kê hiệu suất và heatmap PnL.
- Kết nối MEXC để lưu credentials an toàn qua cookie httpOnly.
- Lấy trades, positions và account balance từ MEXC Futures/Spot.
- Lưu giao dịch vào MongoDB và tổng hợp PnL theo symbol.
- Hỗ trợ mục tiêu lợi nhuận tháng và tiến độ tăng trưởng vốn.
- Có các API route để debug, test và rebuild dữ liệu khi cần.

## Công nghệ sử dụng

- Next.js 15 App Router
- React 19
- TypeScript
- Tailwind CSS
- Recharts
- Zustand
- MongoDB + Mongoose

## Chạy dự án

### 1. Cài đặt phụ thuộc

```bash
npm install
```

### 2. Tạo file môi trường

Tạo file `.env.local` ở thư mục gốc của dự án và khai báo các biến cần thiết:

```env
MONGODB_URI=your_mongodb_connection_string
MEXC_API_KEY=your_mexc_api_key
MEXC_API_SECRET=your_mexc_api_secret
MONTHLY_TARGET_PERCENT=20
```

`MONGODB_URI` là bắt buộc cho các API lưu dữ liệu. `MEXC_API_KEY` và `MEXC_API_SECRET` cần thiết nếu bạn muốn đồng bộ dữ liệu từ MEXC. `MONTHLY_TARGET_PERCENT` dùng cho phần mục tiêu tháng.

### 3. Chạy development server

```bash
npm run dev
```

Script dev trong repo đã được bọc thêm localStorage shim để Next.js chạy ổn hơn trong môi trường này.

### 4. Build production

```bash
npm run build
npm run start
```

## Các màn hình và chức năng chính

- Dashboard tổng quan: balance, PnL, win rate, drawdown và thống kê giao dịch.
- Biểu đồ: equity chart, balance curve và heatmap theo ngày.
- Nhật ký giao dịch: bảng lịch sử và form nhập PnL.
- Tích hợp MEXC: lưu credentials, lấy trades, lấy balance và theo dõi positions.
- Mục tiêu tháng: tính tiến độ theo cấu hình môi trường.

## API nổi bật

- `/api/mexc/load-env-credentials` để nạp credentials từ `.env.local` vào cookie.
- `/api/mexc/account-balance` để lấy số dư tài khoản.
- `/api/mexc/trades` để đồng bộ lệnh giao dịch.
- `/api/transactions/save` để lưu giao dịch vào MongoDB.
- `/api/transactions/stats` để lấy thống kê tổng hợp.
- `/api/targets/monthly/progress` để theo dõi mục tiêu tháng.

## Cấu trúc dự án

```text
app/        Next.js routes, layout và API handlers
components/ Các khối UI của dashboard
hooks/      Zustand stores cho PnL và MEXC
lib/        Logic tính toán, MEXC helpers và MongoDB
scripts/    Script hỗ trợ chạy dev ổn định hơn
```

## Lưu ý triển khai

- Dự án phụ thuộc vào MongoDB nếu bạn dùng các API lưu dữ liệu.
- Credentials MEXC được xử lý ở phía server và lưu bằng cookie an toàn.
- Một số route có sẵn để debug hoặc test dữ liệu; có thể bỏ qua khi deploy nếu không cần.

## Kiểm tra nhanh

Nếu app không khởi động đúng ở dev, hãy thử xoá thư mục `.next` rồi chạy lại `npm run dev`.
