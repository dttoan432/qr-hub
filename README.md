# QR Hub

Ứng dụng web full-stack quản lý danh bạ mã QR chuyển khoản cá nhân và quỹ nhóm, hỗ trợ CRUD đầy đủ, tự động đọc dữ liệu từ ảnh mã QR/OCR ngoại tuyến (ngân hàng Việt Nam & ví điện tử), lọc ngân hàng động theo dữ liệu thực tế và đóng gói Docker một lệnh chạy.

## Công nghệ sử dụng

- **Frontend (`frontend/`):** React 19, TypeScript, Vite 6, Tailwind CSS v4, shadcn/ui (Radix UI + `cmdk` + `sonner`), Lucide Icons, GSAP (`@gsap/react` + `ScrollToPlugin`), bộ chữ `Chivo` & `Chivo Mono` hỗ trợ đầy đủ dấu tiếng Việt.
- **Backend (`server/`):** Node.js (ESM), Express, Multer, Sharp, giải mã QR ngoại tuyến (`zxing-wasm` WASM cục bộ + `jsqr` dự phòng) kết hợp OCR ngoại tuyến (`tesseract.js` + `@tesseract.js-data/{eng,vie}` `4.0.0_best_int`), lưu trữ JSON nguyên tử (`tmp + fsync + rename`) và ảnh gốc không nén.
- **Đóng gói (`Dockerfile`, `docker-compose.yml`):** Multi-stage build `node:22-slim` chạy dưới user không phải root (`node`), lưu dữ liệu bền vững qua volume `/data`, tự động khởi tạo từ `data.json` và `images/` ở lần chạy đầu tiên.

## Tính năng chính

- **Quản lý CRUD mã QR đầy đủ:** Thêm mới, xem chi tiết, chỉnh sửa (giữ ảnh cũ hoặc thay ảnh mới) và xóa mã QR với xác nhận an toàn; ảnh QR gốc được giữ nguyên byte khi lưu và tải xuống.
- **Tự động trích xuất dữ liệu khi tải ảnh QR (100% offline):** Kéo thả, chọn tệp hoặc dán ảnh (`Ctrl+V` / `Cmd+V`) để tự động nhận diện **Ngân hàng / Ví điện tử** (76 mã BIN NAPAS/VietQR + MoMo, VNPay, ZaloPay, Viettel Money, ShopeePay, VNPT Money, MobiFone Money), **Số tài khoản** (bảo toàn số `0` ở đầu), **Chủ tài khoản** (EMVCo Tag 59 hoặc OCR thông minh theo vùng quanh mã QR) và **Loại mã QR** (tự nhận diện quỹ nhóm MoMo).
- **Bộ lọc ngân hàng động theo tab:** Thêm QR thuộc ngân hàng/ví mới (hoặc tên tùy chỉnh) tự động xuất hiện chip lọc; sửa/xóa QR cuối cùng của một ngân hàng tự động gỡ chip và quay về `Tất cả`.
- **Tìm kiếm & thao tác nhanh:** Tìm kiếm không phân biệt dấu tiếng Việt, hoa/thường hay khoảng trắng; phím tắt `/` để trỏ nhanh vào ô tìm kiếm; sao chép số tài khoản 1 chạm (có fallback khi Clipboard API bị chặn).
- **Deep link `?qr=<id>` & lịch sử trình duyệt:** Chia sẻ trực tiếp từng mã QR, hỗ trợ Back/Forward, reload, tự chọn tab `Nhóm` cho quỹ nhóm, giữ nguyên query/hash khác và xử lý an toàn liên kết không hợp lệ.
- **Accessibility & chuyển động mượt:** Tuân thủ `prefers-reduced-motion: reduce`, điều hướng bàn phím đầy đủ (Tab/Escape trong dialog, phím mũi tên/Home/End trên tab), responsive mượt từ `320px` đến `1920px`.

## Triển khai bằng Docker

### Dùng Docker Compose (khuyên dùng)

```sh
docker compose up -d --build
```

Mở `http://localhost:8080`. Có thể đổi cổng bằng biến môi trường: `PORT=3000 docker compose up -d --build`.

### Dùng Docker CLI

```sh
docker build -t qr-hub .
docker run -d \
  --name qr-hub \
  -p 8080:8080 \
  -v qr_hub_data:/data \
  --restart unless-stopped \
  qr-hub
```

### Lưu trữ dữ liệu & tự động seed

- Thư mục dữ liệu bên trong container nằm tại `/data` (`DATA_DIR=/data`), gồm `/data/qrs.json` và `/data/images/`.
- Ở lần khởi chạy đầu tiên (khi `/data/qrs.json` chưa tồn tại), server tự động sao chép 13 mã QR mẫu từ `data.json` và `images/` (`/app/seed`) vào `/data` mà không bao giờ thay đổi dữ liệu gốc.
- Các lần khởi chạy sau luôn đọc dữ liệu đã lưu trong volume `/data` (kể cả khi danh sách trống `[]`).

## Chạy cục bộ (Development & Production)

Yêu cầu Node.js `>= 20`.

```sh
# Cài đặt dependencies cho cả frontend và server
npm run install:all

# Chế độ phát triển (chạy ở 2 terminal riêng)
npm run dev:server     # Express API tại http://127.0.0.1:8080
npm run dev:frontend   # Vite UI tại http://127.0.0.1:5173 (proxy /api & /images -> 8080)

# Build và chạy bản production cục bộ
npm run build
npm start              # Phục vụ cả Frontend + API tại http://127.0.0.1:8080
```

Khi chạy cục bộ, dữ liệu được lưu tại `.local-data/` (đã nằm trong `.gitignore`); tệp `data.json` và thư mục `images/` ở thư mục gốc luôn được giữ nguyên làm dữ liệu seed.

## Kiểm thử

```sh
# Kiểm tra TypeScript & build frontend
npm run typecheck && npm run build

# Kiểm thử Backend API, trích xuất 13/13 ảnh QR thật, CRUD, persistence & bảo mật
npm run test:api

# Kiểm thử End-to-End bằng Playwright & Chrome (tự khởi chạy server với DATA_DIR tạm)
NODE_PATH=/path/to/playwright/node_modules npm run test:e2e
```

Có thể truyền `QR_TEST_URL=http://127.0.0.1:8080` nếu muốn chạy E2E trên một instance server đang chạy sẵn, và `QR_TEST_OUTPUT` để đổi thư mục lưu ảnh chụp và `results.json` (mặc định `/tmp/qr-hub-checks`).
