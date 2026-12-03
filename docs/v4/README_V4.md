# HACHIHI Network Designer — V4 Precision & API preview

Bản source đầy đủ nâng cấp từ 3.1.1 (schema 6). Đây là bản preview đã kiểm thử logic trực tiếp, chưa xác nhận build/deploy toàn bộ. Giữ package version/schema 6 để tương thích; các trường mới additive.

## Chạy trên Windows hoặc CI (Node.js 22)

```sh
npm ci
npm run lint
npm run lint:strict
npm run build
npm test
npm run test:e2e
```

`npm run build` bắt buộc: prebuild tạo lại runtime 3D, các file API Vercel và worker.js. **Không deploy worker.js cũ trong ZIP trước khi build.** File sinh tự động được giữ nguyên từ source gốc vì môi trường sửa thiếu package npm. Các handler Vercel mới được tạo theo scripts/build-vercel-api.ts khi build. Source Pages adapter được giữ và gọi Worker router mới. Cloudflare Worker dùng ASSETS binding trong wrangler.jsonc, còn Pages nếu không có binding dùng URL static asset cùng origin. Cần kiểm tra thực tế trên cả hai deployment.

Local: tạo `.env` (không commit), `EXPORT_API_KEY` tối thiểu 24 ký tự, `EXPORT_MAX_REQUESTS_PER_MIN=10`, chạy `npm run dev`. Sinh khóa bằng `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Cloudflare: cấu hình secret `EXPORT_API_KEY` (ví dụ `npx wrangler secret put EXPORT_API_KEY` sau khi cấu hình tài khoản); Vercel: Environment Variables. Không đặt key dưới tiền tố VITE_. Sau build: Cloudflare `npx wrangler deploy`; Vercel deploy repo bằng pipeline hiện hữu. Kiểm tra endpoint trước khi đưa khách hàng sử dụng.

## Sử dụng API

Mở `/api-test.html` hoặc menu Xuất hồ sơ → Kiểm thử API xuất HTML. Chọn JSON, nhập API key, gửi thử. Key chỉ lưu trong ô nhập trang hiện tại, không đưa vào localStorage hay log.

```sh
curl.exe -X POST "https://YOUR-DOMAIN/api/v1/export/html?scope=both&theme=light" -H "Authorization: Bearer YOUR_API_KEY" -H "Content-Type: application/json" --data-binary "@project.json" --output project_viewer.html
```

POST `/api/v1/project/validate` cùng header/body để chỉ kiểm tra JSON. `scope=both` mặc định; `2d` không nhúng runtime 3D; `3d` ưu tiên mở 3D và giữ 2D dự phòng. `theme=light|dark`; `filename` được làm sạch; `floor=all|active|ID` **chỉ chọn tầng hiển thị ban đầu, không lọc bí mật**. Không chia sẻ file nếu người nhận không được quyền đọc toàn bộ dự án. API không hỗ trợ multipart, không nhận đường dẫn URL từ caller để fetch, không cần Google Drive. Giới hạn input 4 MiB, output 16 MiB ở ứng dụng; giới hạn nền tảng (đặc biệt Vercel) có thể thấp hơn. Rate limit theo tiến trình/isolate, chưa phân tán toàn cụm; production cần rate limit WAF/gateway. HTTP 200 trả attachment HTML; 400/401/413/415/422/429/500/503 trả lỗi JSON.

## Đã sửa

- Chuyển default experience mode sang basic. Giữ Advanced cho dự án đã có lựa chọn.
- Cable length: giữ số thực, áp slack riêng; auto lấy đường đi XY và chênh cao đầu/cuối, không làm tròn trung gian. Dữ liệu cũ không có mode giữ nguyên (legacy); manual giữ số khảo sát, auto cập nhật khi sửa hình học. Auto/manual lưu tổng chiều dài đã chọn (đã bao gồm slack nếu auto); BOM không cộng lại allowance. Legacy giữ cách tính BOM cũ. Đây là ước tính hình học, không phải tuyến máng cáp 3D thực; phải chọn manual khi có khảo sát. Chưa xử lý đủ mọi đoạn đứng/loop/điểm rẽ hoặc confidence trong mọi định dạng export.
- Cao độ từng tầng, chiều cao tầng riêng, mốc tầng 1; tầng hầm có cao độ âm; tách display/explode. Có input trong Floor Inspector. Nhân bản tầng không sao chép cao độ explicit.
- Room Inspector: nhập số mét, Enter/blur để áp dụng, kiểm tra số dương, giữ nhiều chữ số hơn; chưa bổ sung đầy đủ constraint solver hay vẽ theo số đo trực tiếp trên canvas.
- Chỉ hiệu chuẩn khi phép đo distance đã khóa và đúng hai điểm khác nhau.
- Shared HTML export + floor context độc lập với PDF/Excel/CAD; API dùng cùng exporter như UI. Nonce CSP cho các script tin cậy; giới hạn và kiểm tra dữ liệu trước migration. Chưa audit bảo mật hoàn chỉnh hoặc test XSS trên trình duyệt.
- Routes Cloudflare/Pages/Vercel/Express, page test API, log lỗi không chứa JSON/key.

## Kiểm thử thực tế

Xem `smoke-test.log` và `template-validation.log`. Đã chạy logic TS trực tiếp qua loader transpile TypeScript cài sẵn (không thay thế typecheck), sử dụng runtime 3D gốc đi kèm source. JSON mẫu 7 tầng/66 nodes/58 cables trả HTTP 200, HTML ~1.98 triệu ký tự có runtime 3D và payload; scope 2d không gọi loader. Kiểm tra khóa sai, JSON hỏng, schema tương lai, ID trùng, runtime thiếu; cao độ 7.7m và chênh cao 8.7m; bảo toàn manual. 15/15 project mẫu validate thành công. Có sample HTML từ kiểm thử `sample-viewer.html` (dữ liệu template có sẵn, không phải dự án thật của khách hàng).

Sau npm ci, chạy lại: `npx tsx smoke-v4.mjs`, `npx tsx template-smoke.mjs`. Nếu muốn xuất mẫu: đặt `SMOKE_OUTPUT` là đường dẫn file HTML trước khi chạy smoke. Lưu ý npm ci trong môi trường hiện tại bị ENOTCACHED; chưa chạy full lint, build, unit/e2e, deploy thật hoặc benchmark. Không coi bản này đã nghiệm thu production.

## Phần chưa hoàn thành theo đặc tả gốc

- Constraint solver, nhập độ dài ngay khi vẽ, snap liên kết dimension, đơn vị cm/mm nhập tự do và kiểm tra sai số toàn diện.
- Mô hình tuyến cáp 3D đầy đủ theo máng, dự phòng từng đầu, độ tin cậy BOM toàn bộ, quy tắc inter-building, BOM/Excel/PDF parity đầy đủ.
- Tối ưu SVG đa tầng, lọc xuất một tầng thật sự, kiểm thử offline UI và dung lượng dự án lớn; Google Sheets/Drive audit, quản trị API key nhiều người và distributed rate limit.
- Xác nhận build, runtime 3D tái sinh, Cloudflare/Vercel/Pages/Express thực tế; full typecheck và regression. Không sử dụng sample HTML chứa dữ liệu kiểm thử như bản thiết kế công trình chính thức.

Rollback: giữ source ZIP gốc, backup JSON trước khi sử dụng bản mới; mở lại source gốc khi gặp lỗi. Không nâng schema trong preview này.
