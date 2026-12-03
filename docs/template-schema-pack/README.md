# HACHIHI Network Designer — Template Schema Pack

> Tự động đồng bộ từ mã nguồn (`schemaVersion = 6`). Không sửa tay — chạy `npm run schema:build` để cập nhật.

## 1. Cấu trúc thư mục chuẩn của một Template

```text
public/templates/<slug>/
  ├── template.json   # Metadata hiển thị trong Thư viện mẫu & Admin
  ├── project.json    # Dữ liệu sơ đồ 2D/3D (schemaVersion=6)
  └── preview.svg     # Hoặc preview.webp / preview.png / preview.jpg (tối đa 2.5MB)
```

## 2. Quy tắc kiểm tra bắt buộc (Admin · Build · CI)

- **Slug thư mục**: chỉ gồm chữ thường `a-z`, số `0-9`, `-` hoặc `_` (tối đa 64 ký tự, không trùng ID với mẫu khác).
- **Chế độ thiết kế (`mode`)**: `topology`, `floorplan`, `rack`, `cctv`, `wifi`, `fiber`, `electrical`, `multisite`.
- **Tính toàn vẹn liên kết (`validateProjectRelationalIntegrity`)**:
  - Mọi `node.assetId` phải tồn tại trong `assets`.
  - Mọi `node.floorId`, `room.floorId`, `rack.floorId`, `asset.floorId` phải trỏ đúng tới `floors`.
  - Mọi `rack.slots[u]` / `rack.rearSlots[u]` phải trỏ đúng tới `assets`.
  - Mọi `cable.sourceNodeId` và `cable.targetNodeId` phải trỏ đúng tới `nodes`.
  - Nếu `cable.sourcePortId` / `cable.targetPortId` được khai báo trên thiết bị có danh sách cổng, ID cổng phải khớp `asset.ports`.
  - Tọa độ `x, y` hữu hạn (`Number.isFinite`) và `width, height > 0`.
- **Ảnh Preview an toàn**: `preview.svg` không chứa `<script>`, `on*=` handler, URL ngoài; ảnh raster kiểm tra magic bytes (PNG/JPEG/WEBP) <= 2.5MB.
- **Giới hạn ZIP khi nhập vào Admin**: tệp nén <= 12MB, tối đa 40 tệp, tổng giải nén <= 16MB (kiểm tra trước qua Central Directory và cắt luồng giải nén ngay khi vượt ngưỡng).

## 3. Danh sách tệp trong Schema Pack

- `template.manifest.schema.json` — JSON Schema Draft 2020-12 cho `template.json`
- `project.schema.json` — JSON Schema Draft 2020-12 cho `project.json`
- `device-and-cable-catalog.json` — Enum chế độ, loại thiết bị, chuẩn cổng, loại cáp & danh mục preset trích từ mã nguồn
- `examples/template.json` & `examples/project.json` — Bộ dữ liệu ví dụ đã qua kiểm tra nghiêm ngặt

## 4. Lệnh CLI liên quan

- `npm run schema:build` — Tái tạo Schema Pack từ mã nguồn
- `npm run schema:check` — Xác minh Schema Pack khớp hoàn toàn mã nguồn
- `npm run templates:build` — Kiểm tra toàn bộ template và cập nhật `public/templates/catalog.json`
- `npm run templates:validate` — Kiểm tra CI toàn bộ `public/templates/*` trước khi xuất bản
