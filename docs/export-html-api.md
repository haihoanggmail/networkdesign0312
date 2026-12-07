# HƯỚNG DẪN API XUẤT HTML VIEWER

**HACHIHI Network & Electrical Designer — `POST /api/export/html`**
Phiên bản API: `1.0.0` · Exporter: `3.1.1`

---

## Mục lục

1. [Tổng quan](#1-tổng-quan)
2. [Kiến trúc và luồng xử lý](#2-kiến-trúc-và-luồng-xử-lý)
3. [Chuẩn bị Google Cloud](#3-chuẩn-bị-google-cloud)
4. [Tạo Drive và Google Sheet](#4-tạo-drive-và-google-sheet)
5. [Tạo API Key cho từng ứng dụng gọi](#5-tạo-api-key-cho-từng-ứng-dụng-gọi)
6. [Biến môi trường](#6-biến-môi-trường)
7. [Chạy thử trên máy cá nhân](#7-chạy-thử-trên-máy-cá-nhân)
8. [Triển khai lên Vercel](#8-triển-khai-lên-vercel)
9. [Triển khai bằng Express trên VPS/Server](#9-triển-khai-bằng-express-trên-vpsserver)
10. [Tài liệu tham chiếu API](#10-tài-liệu-tham-chiếu-api)
11. [Idempotency và chống gọi trùng](#11-idempotency-và-chống-gọi-trùng)
12. [Xử lý lỗi một phần và phục hồi](#12-xử-lý-lỗi-một-phần-và-phục-hồi)
13. [Cấu trúc lưu trữ trên Google Drive](#13-cấu-trúc-lưu-trữ-trên-google-drive)
14. [Nhật ký Google Sheets (API_LOG)](#14-nhật-ký-google-sheets-api_log)
15. [Ví dụ gọi API](#15-ví-dụ-gọi-api)
16. [Kiểm thử](#16-kiểm-thử)
17. [Bảo mật](#17-bảo-mật)
18. [Vận hành hằng ngày](#18-vận-hành-hằng-ngày)
19. [Khắc phục sự cố](#19-khắc-phục-sự-cố)
20. [Giới hạn đã biết](#20-giới-hạn-đã-biết)
21. [Sơ đồ mã nguồn](#21-sơ-đồ-mã-nguồn)

---

## 1. Tổng quan

API nhận **JSON dự án** của HACHIHI Network Designer và trả về **một file HTML Viewer độc lập** (xem 2D/3D, không cần mạng, không cần cài phần mềm). Đồng thời, API:

- Gọi đúng hàm xuất của ứng dụng web: `ExportService.generateHtmlViewerString()`. HTML từ API **giống hệt** HTML bấm nút "Xuất HTML" trên giao diện với cùng dự án và cùng tùy chọn.
- Lưu **JSON gốc** (chưa migrate) và **HTML** vào Google Drive, riêng tư.
- Ghi **một dòng nhật ký** cho mỗi request vào Google Sheets.
- Trả HTML **trực tiếp** trong response (không trả JSON khi thành công).
- Nhận **nguyên nội dung file JSON dự án** làm body (giống file bạn nhập vào web) — không bắt buộc bọc trong `{ "project": ... }`. Xem [mục 10.3](#103-request-body).
- Có thể chạy **không cần Google** (`EXPORT_API_STORAGE_MODE=none`): chỉ nhận JSON và trả HTML. Xem [mục 7.1](#71-chạy-không-cần-google-chỉ-nhận-json--trả-html).
- Chống tạo trùng file khi client gọi lại (Idempotency-Key) và có cơ chế phục hồi khi một bước Google lỗi.

**Ai dùng:** Odoo, ứng dụng Python/Node, công cụ tự động hóa, AI agent… cần xuất HTML Viewer mà không mở trình duyệt.

**Không làm trong phiên bản này:** xuất PDF/DXF/PNG/Excel qua API, xử lý bất đồng bộ (queue), chia sẻ công khai file Drive, giao diện quản trị API Key.

---

## 2. Kiến trúc và luồng xử lý

```
Client (Odoo / Python / ...)
   │  POST /api/export/html  (Bearer API Key, Idempotency-Key, JSON)
   ▼
┌──────────────────────────────────────────────────────────┐
│ Controller (exportHtmlController.ts)                     │
│  1. Sinh Request ID                                      │
│  2. Xác thực API Key  → 401 / 403                        │
│  3. Giới hạn tần suất → 429                              │
│  4. Kiểm tra Idempotency-Key, Content-Type, dung lượng   │
│  5. Parse JSON, kiểm tra envelope + options + metadata   │
└───────────────┬──────────────────────────────────────────┘
                ▼
┌──────────────────────────────────────────────────────────┐
│ Service (exportHtmlService.ts)                           │
│  6. Tra manifest theo Idempotency-Key (replay / resume)  │
│  7. migrateAndValidateProject  → 422                     │
│  8. Kiểm tra floorScope        → 404                     │
│  9. Tạo manifest (IN_PROGRESS)                           │
│ 10. ExportService.generateHtmlViewerString → 500         │
│ 11. Upload JSON gốc lên Drive                            │
│ 12. Upload HTML lên Drive      → 502 / 503               │
│ 13. Ghi dòng log Google Sheets → 503 (PENDING_LOG)       │
│ 14. Manifest = COMPLETED                                 │
└───────────────┬──────────────────────────────────────────┘
                ▼
        200 + nội dung HTML
```

Hai môi trường chạy cùng một lõi code:

| Môi trường | Điểm vào | Ghi chú |
|---|---|---|
| Express (`server.ts`) | `registerExportHtmlRoutes(app)` | Giữ body thô, JSON gốc lưu nguyên văn |
| Vercel Serverless | `api/export/html.js` (build từ `src/server/vercel/exportHtml.ts`) | Vercel tự parse JSON, JSON gốc giữ nguyên cấu trúc/giá trị |

---

## 3. Chuẩn bị Google Cloud

### 3.1. Tạo project và bật API

1. Vào **Google Cloud Console** → tạo project mới, ví dụ `HACHIHI Network Designer API`.
2. Vào **APIs & Services → Library**, bật:
   - **Google Drive API**
   - **Google Sheets API**

### 3.2. Tạo Service Account

1. **IAM & Admin → Service Accounts → Create service account**.
2. Tên: `hachihi-network-exporter`. Không cần gán role cấp project (quyền được cấp bằng cách chia sẻ thư mục/sheet ở bước 4).
3. Mở service account vừa tạo → tab **Keys → Add key → Create new key → JSON**. Trình duyệt tải về một file `.json`.
4. Ghi lại **email** của service account (dạng `hachihi-network-exporter@<project>.iam.gserviceaccount.com`).

> ⚠️ File JSON này là **bí mật tương đương mật khẩu**. Không commit vào Git, không gửi qua chat, không đặt vào biến `VITE_*`.

### 3.3. Mã hóa Base64 để đặt vào biến môi trường

Linux/macOS:

```bash
base64 -w0 service-account.json     # macOS: base64 -i service-account.json | tr -d '\n'
```

Windows PowerShell:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("service-account.json"))
```

Kết quả (một dòng dài) là giá trị của `GOOGLE_SERVICE_ACCOUNT_JSON_BASE64`. Sau khi đặt xong vào Vercel/`.env.local`, **xóa file JSON gốc** khỏi máy dùng chung.

### 3.4. Phạm vi quyền (scope) API sử dụng

API xin hai scope: `https://www.googleapis.com/auth/drive` và `https://www.googleapis.com/auth/spreadsheets`.
Cần scope `drive` (không dùng được `drive.file`) vì thư mục gốc do bạn tạo sẵn và chia sẻ cho service account; `drive.file` chỉ nhìn thấy file do chính ứng dụng tạo. Quyền thực tế vẫn bị giới hạn ở những thư mục/sheet bạn chia sẻ cho service account, không phải toàn bộ Drive.

---

## 4. Tạo Drive và Google Sheet

### 4.1. ⚠️ Quyết định quan trọng: nơi lưu file (hạn mức dung lượng)

Service Account **không có dung lượng Drive riêng**. Nếu thư mục nằm trong *My Drive* của tài khoản Gmail thường, upload có thể lỗi `storageQuotaExceeded` (API trả `502 GOOGLE_API_ERROR`). Chọn **một** trong hai cách:

| Cách | Khi nào dùng | Làm gì |
|---|---|---|
| **A. Shared Drive** (khuyến nghị) | Có Google Workspace | Tạo Shared Drive, thêm email service account làm thành viên **Content manager** (hoặc cao hơn), tạo thư mục gốc bên trong |
| **B. Domain-wide delegation** | Có Workspace, muốn file thuộc về người dùng thật | Quản trị viên Workspace ủy quyền domain-wide cho service account với 2 scope ở mục 3.4, rồi đặt `GOOGLE_IMPERSONATE_USER=email.nguoi.dung@tenmien.com` |

Gmail cá nhân (không Workspace) thường không dùng được cách nào ở trên — nếu rơi vào trường hợp này hãy báo lại để chuyển sang cách lưu khác.

### 4.2. Tạo thư mục gốc

1. Tạo thư mục tên `HACHIHI_NETWORK_EXPORTS` (trong Shared Drive nếu chọn cách A).
2. Chia sẻ cho email service account với quyền **Editor** (cách A: đã là thành viên Shared Drive thì bỏ qua).
3. Mở thư mục, lấy **Folder ID** trên thanh địa chỉ: `https://drive.google.com/drive/folders/<FOLDER_ID>` → đây là `GOOGLE_DRIVE_ROOT_FOLDER_ID`.

API **tự tạo** các thư mục con khi cần: `JSON_ARCHIVE/`, `HTML_EXPORTS/`, `SYSTEM/manifests/` và các thư mục `<năm>/<tháng>` bên dưới (theo giờ UTC). Bạn không cần tạo sẵn.

*Cách thay thế:* nếu muốn tự quản lý cây thư mục, khai báo đủ ba biến `GOOGLE_DRIVE_JSON_FOLDER_ID`, `GOOGLE_DRIVE_HTML_FOLDER_ID`, `GOOGLE_DRIVE_SYSTEM_FOLDER_ID` thay cho biến ROOT.

### 4.3. Tạo Google Sheet nhật ký

1. Tạo Google Sheet tên `HACHIHI_NETWORK_API_LOG`.
2. Chia sẻ cho email service account với quyền **Editor**.
3. Lấy **Spreadsheet ID** trong URL: `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit` → `GOOGLE_SHEETS_SPREADSHEET_ID`.

API **tự tạo** worksheet `API_LOG` (nếu chưa có) và **hàng tiêu đề 25 cột** ở lần ghi đầu tiên. Có thể đổi tên worksheet bằng `GOOGLE_SHEETS_WORKSHEET_NAME`.

> Không chèn/xóa/đổi thứ tự cột sau khi đã có dữ liệu. Có thể thêm cột phụ **bên phải cột Y** cho mục đích riêng.

---

## 5. Tạo API Key cho từng ứng dụng gọi

Mỗi ứng dụng (Odoo, Python, …) có **một client riêng** với khóa riêng. Nhờ đó có thể khóa/đổi khóa của một ứng dụng mà không ảnh hưởng ứng dụng khác, và nhật ký ghi được ai gọi.

### 5.1. Sinh khóa ngẫu nhiên (≥ 16 ký tự, khuyến nghị 32+)

```bash
openssl rand -base64 36 | tr -d '=+/' | cut -c1-40
```

### 5.2. Băm khóa để không phải lưu khóa gốc trong cấu hình (khuyến nghị)

```bash
printf '%s' 'KHOA_CUA_BAN' | sha256sum
# -> 9f86d0...  (64 ký tự hex)
```

Đưa **hash** vào cấu hình dưới dạng `sha256:<hex>`; đưa **khóa gốc** cho ứng dụng gọi (qua kênh an toàn).

### 5.3. Các dạng khai báo trong `EXPORT_API_KEYS_JSON`

```json
{
  "ODOO_PRODUCTION": "sha256:9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  "PYTHON_AUTOMATION": "khoa-thuan-it-nhat-16-ky-tu",
  "REPORT_BOT": {
    "hash": "<sha256 hex>",
    "enabled": true,
    "rateLimit": 10,
    "allowedScopes": ["2d"]
  }
}
```

| Trường | Ý nghĩa | Mặc định |
|---|---|---|
| tên khóa (`ODOO_PRODUCTION`) | `clientId`, chỉ gồm `A-Z a-z 0-9 _ . -`, tối đa 64 ký tự | — |
| `key` / `hash` / chuỗi thuần | Khóa gốc (≥16 ký tự) hoặc SHA-256 hex. Chuỗi bắt đầu `sha256:` được hiểu là hash | — |
| `enabled` | `false` = khóa bị khóa, trả `403 FORBIDDEN` | `true` |
| `rateLimit` | Số request/phút của client này | `EXPORT_API_RATE_LIMIT` (30) |
| `allowedScopes` | Các `contentScope` được phép xuất (`2d`, `3d`, `both`) | cả ba |

Khóa ngắn hơn 16 ký tự hoặc `clientId` sai định dạng **bị bỏ qua** khi nạp cấu hình (an toàn mặc định). Nếu sau khi đặt biến mà API vẫn trả `401`, kiểm tra điều này trước (xem [mục 19](#19-khắc-phục-sự-cố)).

---

## 6. Biến môi trường

### 6.1. Nhóm API

| Biến | Bắt buộc | Mặc định | Mô tả |
|---|---|---|---|
| `EXPORT_API_ENABLED` | ✅ | `false` | Phải là `true` để bật API. Khi tắt, route trả `404 API_DISABLED` |
| `EXPORT_API_STORAGE_MODE` | | `google` | `google`: lưu Drive + ghi Sheets + chống gọi trùng. `none`: **không dùng Google**, chỉ trả HTML (không cần biến `GOOGLE_*`, bỏ qua `Idempotency-Key`). Mọi giá trị khác `none` được hiểu là `google` |
| `EXPORT_API_KEY` | ✅* | — | **Cách đơn giản nhất** khi chỉ có một ứng dụng gọi: một khóa duy nhất ≥ 16 ký tự, không cần JSON. Tạo client tên `DEFAULT`. Dùng được song song với `EXPORT_API_KEYS_JSON` |
| `EXPORT_API_KEYS_JSON` | ✅* | — | Danh sách client (mục 5.3). Là **một dòng JSON**, bao trong dấu nháy đơn khi đặt trong `.env` |
| `EXPORT_API_MAX_BODY_BYTES` | | `10485760` (10 MB) | Dung lượng JSON request tối đa → `413` |
| `EXPORT_API_MAX_HTML_BYTES` | | `41943040` (40 MB) | Dung lượng HTML sinh ra tối đa → `500 EXPORT_FAILED` |
| `EXPORT_API_RATE_LIMIT` | | `30` | Request/phút/client (mặc định chung) |
| `EXPORT_API_MAX_CONCURRENT` | | `4` | Số request xuất xử lý đồng thời trên một instance |
| `EXPORT_API_TIMEOUT_MS` | | `120000` | Thời gian xử lý tối đa → `504 EXPORT_TIMEOUT` (tối thiểu 1000) |
| `API_VERSION` | | `1.0.0` | Ghi vào Drive metadata và Sheets |
| `EXPORTER_VERSION` | | phiên bản app | Ghi vào Drive metadata và Sheets |

### 6.2. Nhóm Google

> Chỉ bắt buộc khi `EXPORT_API_STORAGE_MODE=google` (mặc định). Với `none` có thể bỏ qua cả nhóm này.

| Biến | Bắt buộc | Mô tả |
|---|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON_BASE64` | ✅ | Base64 của file JSON service account (mục 3.3) |
| `GOOGLE_DRIVE_ROOT_FOLDER_ID` | ✅* | Thư mục gốc `HACHIHI_NETWORK_EXPORTS` |
| `GOOGLE_DRIVE_JSON_FOLDER_ID` | ✅* | Thư mục JSON (thay cho ROOT) |
| `GOOGLE_DRIVE_HTML_FOLDER_ID` | ✅* | Thư mục HTML (thay cho ROOT) |
| `GOOGLE_DRIVE_SYSTEM_FOLDER_ID` | ✅* | Thư mục SYSTEM (thay cho ROOT) |
| `GOOGLE_SHEETS_SPREADSHEET_ID` | ✅ | ID Google Sheet nhật ký |
| `GOOGLE_SHEETS_WORKSHEET_NAME` | | Mặc định `API_LOG` (chỉ chữ, số, `_`, khoảng trắng, `.`, `-`) |
| `GOOGLE_IMPERSONATE_USER` | | Email người dùng Workspace khi dùng domain-wide delegation |
| `GOOGLE_DRIVE_PRIVATE` | | Luôn `true`. Đặt `false` sẽ bị coi là cấu hình lỗi (file không bao giờ công khai) |

\* Cần **ROOT**, hoặc **đủ cả ba** biến JSON/HTML/SYSTEM.

### 6.3. Mẫu `.env.local` để chạy thử

```env
EXPORT_API_ENABLED=true
EXPORT_API_KEYS_JSON={"LOCAL_TEST":"khoa-thu-nghiem-dai-0123456789"}
GOOGLE_SERVICE_ACCOUNT_JSON_BASE64=eyJ0eXBlIjoic2VydmljZV9hY2NvdW50Ii...
GOOGLE_DRIVE_ROOT_FOLDER_ID=1AbCdEfGhIjKlMnOpQrStUvWxYz
GOOGLE_SHEETS_SPREADSHEET_ID=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms
GOOGLE_SHEETS_WORKSHEET_NAME=API_LOG
```

> Không đặt tiền tố `VITE_` cho bất cứ biến nào ở trên — biến `VITE_*` bị nhúng vào mã chạy trên trình duyệt.

---

## 7. Chạy thử trên máy cá nhân

```bash
npm install
cp .env.example .env.local          # rồi bỏ comment và điền các biến ở mục 6
npm run dev                          # tsx server.ts, cổng 3000
```

Kiểm tra sức khỏe:

```bash
curl -s localhost:3000/api/export/health
```

Kết quả mong đợi khi cấu hình đủ:

```json
{
  "success": true,
  "service": "network-export-api",
  "enabled": true,
  "exporter": "available",
  "googleDrive": "configured",
  "googleSheets": "configured",
  "version": "1.0.0"
}
```

- `exporter: available` nghĩa là runtime 3D (`public/assets/viewer-3d-runtime.js`) đọc được.
- `configured` nghĩa là biến Google đã đủ và đúng định dạng. Health check **không gọi Google** — quyền thật chỉ được kiểm khi gọi API xuất.
- HTTP `503` khi chưa sẵn sàng (thiếu biến, chưa bật, chưa có client).

#### 7.1. Chạy không cần Google (chỉ nhận JSON → trả HTML)

Khi chưa muốn cấu hình Drive/Sheets, chỉ cần:

```env
EXPORT_API_ENABLED=true
EXPORT_API_STORAGE_MODE=none
EXPORT_API_KEYS_JSON={"LOCAL_TEST":"khoa-thu-nghiem-dai-0123456789"}
```

Gửi **nguyên file JSON dự án** (đúng file bạn dùng để nhập vào web), nhận lại file HTML 2D + 3D:

```bash
curl -sS -X POST "http://localhost:3000/api/export/html" \
  -H "Authorization: Bearer khoa-thu-nghiem-dai-0123456789" \
  -H "Content-Type: application/json" \
  --data-binary @du_an.json \
  -o ban_ve.html
```

Ở chế độ này: không lưu gì lên Google, không ghi Sheets, không có manifest, `Idempotency-Key` bị bỏ qua (mỗi lần gọi là một lần xuất độc lập, kết quả giống nhau cho cùng dữ liệu); response có header `X-Storage: none` và **không** có `X-Drive-*`. Xác thực API Key, kiểm tra dữ liệu (`422`), kiểm tra tầng (`404`), giới hạn dung lượng và rate limit vẫn áp dụng như bình thường. Health trả `googleDrive: "disabled"`.

#### 7.2. Gửi request đầu tiên

Gửi request đầu tiên (xem mục 15 để có ví dụ đầy đủ):

```bash
curl -sS -X POST localhost:3000/api/export/html \
  -H "Authorization: Bearer khoa-thu-nghiem-dai-0123456789" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: thu-nghiem-001" \
  --data @request.json -D headers.txt -o viewer.html
cat headers.txt
```

Sau đó kiểm tra: file `viewer.html` mở được trên trình duyệt; Drive có `JSON_ARCHIVE/<năm>/<tháng>/REQ-..._Project.json` và `HTML_EXPORTS/...`; Sheet có đúng **một** dòng mới.

---

## 8. Triển khai lên Vercel

### 8.1. Các thay đổi đã có sẵn trong repo

- `scripts/build-vercel-api.ts` build thêm `api/export/html.js` và `api/export/health.js`. Lệnh `npm run build` chạy bước này qua `prebuild`.
- `vercel.json` đã có:

```json
"functions": {
  "api/admin/*.js": { "includeFiles": "public/templates/**" },
  "api/export/*.js": {
    "includeFiles": "public/assets/viewer-3d-runtime.js",
    "maxDuration": 60,
    "memory": 1024
  }
}
```

`includeFiles` bắt buộc: exporter đọc runtime 3D từ `process.cwd()/public/assets/viewer-3d-runtime.js`, thiếu file này HTML không tạo được.

### 8.2. Các bước

1. Đẩy code lên GitHub, import project vào Vercel (framework Vite, đã cấu hình trong `vercel.json`).
2. **Settings → Environment Variables:** thêm toàn bộ biến ở mục 6 cho từng môi trường cần dùng (Production / Preview / Development). Dùng khóa API khác nhau cho Preview và Production.
3. Với Vercel, nên đặt thêm:
   - `EXPORT_API_TIMEOUT_MS=50000` — phải **nhỏ hơn** `maxDuration` (60 giây), để API trả `504 EXPORT_TIMEOUT` có kiểm soát thay vì bị nền tảng cắt ngang.
4. Deploy. Kiểm tra: `curl https://<domain>/api/export/health`.
5. Gọi thử bằng một dự án nhỏ trước.

### 8.3. Lưu ý riêng cho Vercel

| Vấn đề | Chi tiết |
|---|---|
| Body request | Nền tảng giới hạn **~4,5 MB**. Vượt mức này Vercel từ chối trước khi code chạy; `EXPORT_API_MAX_BODY_BYTES=10MB` không có tác dụng ở đây |
| Body response | Giới hạn **~4,5 MB**. Mỗi HTML đã chứa ~0,9 MB runtime 3D. API tự bật giới hạn 4,4 MB khi phát hiện biến `VERCEL`: nếu HTML lớn hơn, file vẫn được lưu lên Drive nhưng API trả `413 RESPONSE_TOO_LARGE` kèm `drive_html_file_id` |
| Thời gian | `maxDuration` tối đa phụ thuộc gói Vercel của bạn; chỉnh trong `vercel.json` |
| JSON không hợp lệ | Vercel tự parse `application/json`; body hỏng có thể bị nền tảng trả lỗi trước khi vào code |
| Rate limit | Đếm theo từng instance (xem mục 20) |

Dự án có nhiều tầng, nhiều thiết bị (HTML > 4,4 MB) → nên chạy bằng Express (mục 9).

---

## 9. Triển khai bằng Express trên VPS/Server

```bash
npm ci
npm run build                     # tạo dist/ và các bundle
NODE_ENV=production npm start     # node server.ts, đọc PORT (mặc định 3000)
```

`npm start` chạy `node server.ts` trực tiếp (Node tự chạy TypeScript), nên cần **Node.js phiên bản mới (khuyến nghị 22.6 trở lên)**. Nếu máy chủ dùng Node cũ hơn, chạy `npm run start:tsx` thay thế.

Đặt biến môi trường bằng systemd/pm2/Docker. Ví dụ pm2:

```bash
pm2 start npm --name hachihi-designer -- start
pm2 save
```

### 9.1. Nginx phía trước (nếu có)

Nginx mặc định chỉ cho body 1 MB — phải nâng lên **bằng hoặc hơn** `EXPORT_API_MAX_BODY_BYTES`, nếu không client nhận lỗi 413 từ Nginx (HTML, không phải JSON của API):

```nginx
location /api/export/ {
    client_max_body_size 12m;
    proxy_read_timeout 150s;      # lớn hơn EXPORT_API_TIMEOUT_MS
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

### 9.2. Thứ tự middleware trong `server.ts`

Route export được đăng ký **trước** `express.json({ limit: '512kb' })` chung và dùng `express.raw` với giới hạn riêng. Nhờ vậy:

- Giới hạn 512 KB của các API khác **không đổi**.
- JSON gốc được lưu nguyên văn từng byte.
- Lỗi quá dung lượng/JSON hỏng trả JSON lỗi chuẩn của API.

---

## 10. Tài liệu tham chiếu API

### 10.1. Endpoint

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| `POST` | `/api/export/html` | Xuất HTML Viewer |
| `GET` | `/api/export/health` | Kiểm tra trạng thái dịch vụ (không cần xác thực) |

Các phương thức khác trên `/api/export/html` → `405 METHOD_NOT_ALLOWED`.

### 10.2. Request headers

| Header | Bắt buộc | Mô tả |
|---|---|---|
| `Authorization` | ✅ | `Bearer <API_KEY>`. **Không** nhận API Key qua query string |
| `Content-Type` | ✅ | `application/json` (có thể kèm `; charset=utf-8`) |
| `Idempotency-Key` | khuyến nghị | 1–200 ký tự trong `A-Z a-z 0-9 . _ : -`. Xem mục 11 |
| `Accept` | | Không bắt buộc |

### 10.3. Request body

API nhận **hai dạng body**, tự nhận diện:

**Dạng A — nguyên file JSON dự án (khuyến nghị cho trường hợp "gửi JSON như nhập vào web").** Body chính là nội dung file dự án; tùy chọn truyền bằng **query string**:

```
POST /api/export/html?contentScope=both&background3D=light&floorScope=all
Content-Type: application/json

{ "id": "...", "name": "...", "assets": [...], "nodes": [...], "floors": [...], ... }
```

| Query | Giá trị | Mặc định |
|---|---|---|
| `contentScope` | `2d`, `3d`, `both` | `both` (2D + 3D) |
| `background3D` | `light`, `dark` | `light` |
| `floorScope` | `all`, `active`, hoặc `floorId` | `all` |
| `source`, `requestedBy`, `externalReference` | chuỗi ≤ 200 ký tự (chỉ để ghi nhật ký) | — |

Query lạ bị bỏ qua. Body được nhận là "dạng A" khi **không có** trường `project` và có `nodes` hoặc `assets` ở cấp cao nhất; nếu không giống một dự án, API trả `400`. File `.hachihi.json` (gói dự án kèm SHA-256 và tài nguyên nhúng) **không** được hỗ trợ — hãy gửi file JSON dự án thường.

Với dạng A, JSON lưu trên Drive (chế độ `google`) chính là file bạn gửi, nhập lại vào web được. `Idempotency-Key` tính cả tùy chọn query: cùng key + cùng file nhưng khác `contentScope` → `409 IDEMPOTENCY_CONFLICT`.

**Dạng B — envelope.** Dùng khi muốn đặt tùy chọn trong body (tùy chọn query bị bỏ qua ở dạng này):

```json
{
  "project": { },
  "options": {
    "contentScope": "both",
    "background3D": "light",
    "floorScope": "all"
  },
  "metadata": {
    "source": "ODOO",
    "requestedBy": "automation",
    "externalReference": "SO-2026-001"
  }
}
```

**`project` (bắt buộc ở dạng B)** — đối tượng JSON dự án đúng như file lưu từ ứng dụng. Bắt buộc có `assets` (đối tượng) và `nodes` (mảng); vượt giới hạn số thiết bị/nút/cáp của `migrateAndValidateProject()` bị từ chối. Không đổi tên/xóa trường.

**`options` (tùy chọn)**

| Trường | Giá trị | Mặc định | Ý nghĩa |
|---|---|---|---|
| `contentScope` | `2d`, `3d`, `both` | `both` | Nội dung trong Viewer. `3d` đổi tên file thành `..._3D_Viewer.html` |
| `background3D` | `light`, `dark` | `light` | Nền cảnh 3D |
| `floorScope` | `all`, `active`, hoặc `floorId` | `all` | Phạm vi tầng. `floorId` không tồn tại → `404 FLOOR_NOT_FOUND` |

Trường lạ trong `options` (kể cả `viewer3DRuntimeJs`) bị từ chối `400` — runtime 3D luôn do server tự nạp.

**`metadata` (tùy chọn)** — chỉ phục vụ nhật ký, **không** đi vào dự án.

| Trường được nhận | Ghi chú |
|---|---|
| `source` | Hệ thống nguồn, ví dụ `ODOO`, `PYTHON` |
| `requestedBy` | Người/tiến trình yêu cầu |
| `externalReference` | Mã tham chiếu bên ngoài (đơn hàng, ticket…) |

Mỗi giá trị tối đa 200 ký tự, ký tự điều khiển bị loại. Trường khác bị bỏ qua. Trường có tên bắt đầu bằng `folder`, `file`, `drive`, `parent`, `path`, `local`, `dir`, `root`, `url`, `uri`, `token`, `secret`, `password`, `credential`, `apikey`, `private`, `email`, `account`, `service`, `authorization` → **`400`** (client không được truyền thư mục/ID/đường dẫn/credentials).

**Giới hạn khác:** JSON lồng tối đa 64 cấp; tổng dung lượng ≤ `EXPORT_API_MAX_BODY_BYTES`.

### 10.4. Response thành công — `200 OK`

Body là **nội dung HTML** (không phải JSON).

| Header | Ví dụ | Ý nghĩa |
|---|---|---|
| `Content-Type` | `text/html; charset=utf-8` | |
| `Content-Disposition` | `attachment; filename="He_thong_mang_Viewer.html"; filename*=UTF-8''H%E1%BB%87_...` | Tên file gợi ý (có bản ASCII và bản UTF-8) |
| `X-Request-ID` | `REQ-20261128-9F3A12BC` | Mã tra cứu mọi thứ liên quan |
| `X-Export-Status` | `completed` | |
| `X-Drive-HTML-File-ID` | `1xYz...` | ID file HTML trên Drive |
| `X-Drive-JSON-File-ID` | `1aBc...` | ID file JSON gốc trên Drive |
| `X-Storage` | `none` | Chỉ có ở chế độ không dùng Google (khi đó không có hai header `X-Drive-*`) |
| `X-Idempotent-Replay` | `true` | Chỉ có khi đây là kết quả trả lại của request đã hoàn tất trước đó |
| `X-Export-Warnings` | `2` | Chỉ có khi `migrateAndValidateProject` sinh cảnh báo |
| `Cache-Control` | `no-store` | |
| `X-Content-Type-Options` | `nosniff` | |

Response **không bao giờ** chứa API Key hay thông tin xác thực Google.

### 10.5. Response lỗi

`Content-Type: application/json`, kèm `X-Request-ID`:

```json
{
  "success": false,
  "request_id": "REQ-20261128-9F3A12BC",
  "error_code": "INVALID_PROJECT",
  "message": "Dữ liệu dự án không hợp lệ.",
  "details": ["Thiếu danh sách thiết bị (assets) trong file dự án."]
}
```

Không bao giờ trả stack trace, API Key, đường dẫn máy chủ hay credentials Google. Các lỗi tạm thời có thêm header `Retry-After` (giây).

### 10.6. Bảng mã lỗi

| HTTP | `error_code` | Khi nào | Nên làm gì |
|---|---|---|---|
| 400 | `INVALID_REQUEST` | Body không phải JSON; thiếu `project`; `options`/`metadata`/`Idempotency-Key` sai; JSON quá sâu | Sửa request |
| 401 | `UNAUTHORIZED` | Thiếu/sai header `Authorization` hoặc API Key | Kiểm tra khóa |
| 403 | `FORBIDDEN` | Client bị khóa, hoặc `contentScope` không nằm trong `allowedScopes` | Liên hệ quản trị |
| 404 | `FLOOR_NOT_FOUND` | `floorScope` là `floorId` không tồn tại | Dùng `all`/`active`/ID đúng |
| 404 | `API_DISABLED` | `EXPORT_API_ENABLED` ≠ `true` | Bật API |
| 405 | `METHOD_NOT_ALLOWED` | Không phải `POST` | Dùng `POST` |
| 409 | `IDEMPOTENCY_CONFLICT` | Cùng `Idempotency-Key` nhưng nội dung khác | Dùng key mới cho nội dung mới |
| 409 | `REQUEST_IN_PROGRESS` | Cùng key đang được xử lý | Chờ `Retry-After` rồi gửi lại **cùng key** |
| 413 | `PAYLOAD_TOO_LARGE` | JSON vượt giới hạn | Giảm dữ liệu / tăng giới hạn |
| 413 | `RESPONSE_TOO_LARGE` | HTML vượt ~4,4 MB trên Vercel (đã lưu Drive) | Chạy bằng Express |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | `Content-Type` không phải `application/json` | Sửa header |
| 422 | `INVALID_PROJECT` | `migrateAndValidateProject` từ chối dự án | Xem `details` |
| 429 | `RATE_LIMITED` | Vượt request/phút hoặc số request đồng thời | Chờ `Retry-After` |
| 500 | `EXPORT_FAILED` | Exporter lỗi / HTML không hợp lệ / vượt `MAX_HTML_BYTES` | Báo quản trị kèm `request_id` |
| 502 | `GOOGLE_API_ERROR` | Google từ chối (quyền, hạn mức, không thấy thư mục) | Kiểm tra mục 4 và 19 |
| 503 | `STORAGE_UNAVAILABLE` | Google lỗi tạm thời, hoặc chưa cấu hình Google, hoặc đã lưu Drive nhưng chưa ghi được log | Gửi lại **cùng Idempotency-Key** |
| 504 | `EXPORT_TIMEOUT` | Quá `EXPORT_API_TIMEOUT_MS` | Gửi lại cùng key |

### 10.7. Request ID

Định dạng `REQ-YYYYMMDD-XXXXXXXX` (ngày UTC + 8 ký tự hex). Do **server sinh**, duy nhất, có mặt trong header, file Drive (`appProperties`), manifest và Sheets. Header `X-Request-ID` do client gửi lên không được dùng.

---

## 11. Idempotency và chống gọi trùng

Khi client bị timeout rồi gửi lại, API không được tạo thêm cặp JSON/HTML. Hãy luôn gửi `Idempotency-Key` ổn định cho cùng một nghiệp vụ (ví dụ `ODOO-SO-2026-001-REV-01`).

| Tình huống (cùng client + cùng key) | Kết quả |
|---|---|
| Lần đầu | Xử lý bình thường |
| Gửi lại, **cùng nội dung**, lần trước đã hoàn tất | `200` + HTML đã lưu, `X-Idempotent-Replay: true`, cùng `X-Request-ID`, **không** tạo file/dòng log mới |
| Gửi lại, **nội dung khác** | `409 IDEMPOTENCY_CONFLICT` |
| Gửi lại khi lần trước **đang chạy** (còn trong thời hạn giữ chỗ) | `409 REQUEST_IN_PROGRESS` + `Retry-After: 5` |
| Gửi lại khi lần trước **lỗi một phần** hoặc bị treo quá hạn | Tiếp tục từ bước chưa xong (mục 12) |
| Hai request cùng key gửi **đồng thời** | Một bên được xử lý, bên kia nhận `409 REQUEST_IN_PROGRESS` |
| Cùng key nhưng **client khác** | Hoàn toàn độc lập (phạm vi key theo từng client) |

Chi tiết cơ chế:

- **Nội dung giống nhau** được xác định bằng SHA-256 của JSON đã chuẩn hóa (sắp xếp khóa), nên không phụ thuộc thứ tự khóa hay khoảng trắng và cho cùng kết quả trên Express lẫn Vercel.
- **Thời hạn giữ chỗ** của một request đang chạy = `EXPORT_API_TIMEOUT_MS` + 30 giây.
- Server chỉ lưu **băm** của `client + key` trong manifest, không lưu key gốc.
- **Không gửi `Idempotency-Key`** → mỗi lần gọi là một request mới; không thể chống trùng giữa các lần gọi độc lập.

---

## 12. Xử lý lỗi một phần và phục hồi

Google Drive và Sheets không có giao dịch chung, nên API xử lý từng trường hợp rõ ràng. **File đã lên Drive không bao giờ bị tự động xóa.**

| Tình huống | Phản hồi cho client | Trạng thái manifest | Dòng Sheets | Khi gửi lại cùng key |
|---|---|---|---|---|
| **A.** Exporter lỗi | `500 EXPORT_FAILED` | `FAILED` | `FAILED` (nếu Sheets hoạt động) | Xử lý lại từ đầu |
| **B.** JSON đã lên Drive, HTML upload lỗi | `503 STORAGE_UNAVAILABLE` | `PARTIAL_STORAGE` | `PARTIAL_STORAGE` | Dùng lại JSON đã có, chỉ upload HTML |
| **C.** Cả hai file đã lên Drive, Sheets lỗi (đã tự thử lại 3 lần, backoff mũ) | `503` + `Retry-After: 10` | `PENDING_LOG` | chưa có | **Không tạo lại file**, chỉ ghi lại dòng log, rồi trả HTML đã lưu |
| **D.** Mọi bước thành công | `200` + HTML | `COMPLETED` | `COMPLETED` | Trả lại HTML đã lưu (replay) |

Quy tắc:

- Chỉ trả `200` khi đã **có đủ JSON + HTML trên Drive và dòng log trên Sheets**. API không bao giờ trả 200 khi file chưa lưu.
- Với trường hợp C, nội dung HTML trả về lấy từ file đã lưu, không xuất lại.
- Một request chỉ có **một dòng logic** trong Sheets: ghi theo kiểu *upsert* theo `request_id` (retry cập nhật dòng cũ, không thêm dòng).
- Nếu cập nhật manifest ở bước cuối thất bại, API vẫn trả `200`; lần retry sau tự hoàn tất phần còn lại mà không tạo file mới.
- Lỗi Google tạm thời (mạng, 429, 5xx) được tự thử lại tối đa 3 lần với backoff tăng dần; lỗi 4xx (quyền, quota) **không** thử lại và trả `502`.

**Khuyến nghị cho client:** khi nhận `503`, `504`, `429`, hoặc `409 REQUEST_IN_PROGRESS` → chờ `Retry-After` giây rồi gửi lại **cùng `Idempotency-Key` và cùng nội dung** (xem ví dụ Python mục 15.2).

---

## 13. Cấu trúc lưu trữ trên Google Drive

```
HACHIHI_NETWORK_EXPORTS/                (thư mục gốc, bạn tạo)
├── JSON_ARCHIVE/
│   └── 2026/
│       └── 11/
│           └── REQ-20261128-9F3A12BC_Project.json
├── HTML_EXPORTS/
│   └── 2026/
│       └── 11/
│           └── REQ-20261128-9F3A12BC_He_thong_mang_van_phong_Viewer.html
└── SYSTEM/
    └── manifests/
        └── REQ-20261128-9F3A12BC_manifest.json
```

Năm/tháng theo **giờ UTC**.

### 13.1. Quy tắc tên file

| Loại | Mẫu tên |
|---|---|
| JSON gốc | `REQ-YYYYMMDD-XXXXXXXX_Project.json` |
| HTML | `REQ-YYYYMMDD-XXXXXXXX_<TenDuAn>_Viewer.html` |
| HTML (chỉ 3D) | `REQ-YYYYMMDD-XXXXXXXX_<TenDuAn>_3D_Viewer.html` |
| Manifest | `REQ-YYYYMMDD-XXXXXXXX_manifest.json` |

Tên dự án được làm sạch (giữ chữ cái Unicode, số, `_`, `-`; ký tự điều khiển/đường dẫn/ký tự đặc biệt thành `_`; tối đa 80 ký tự). Tên file **không** dùng làm định danh — định danh là Request ID. Tên file tải về trong header `Content-Disposition` **không** chứa Request ID (ví dụ `He_thong_mang_Viewer.html`).

### 13.2. Metadata (`appProperties`) của mỗi file

| Thuộc tính | Giá trị |
|---|---|
| `requestId` | Request ID |
| `projectId` | ID dự án (cắt bớt nếu dài, giới hạn Drive 124 byte/thuộc tính) |
| `fileRole` | `source_json`, `exported_html` hoặc `manifest` |
| `apiVersion` | Phiên bản API |
| `exporterVersion` | Phiên bản exporter |
| `idemScope` | Chỉ có ở manifest: SHA-256 của `clientId:Idempotency-Key` |
| `status` | Chỉ có ở manifest |

Tìm file theo request trong Drive: ô tìm kiếm Drive không hỗ trợ `appProperties`; dùng tên file `REQ-...` hoặc tra `json_drive_file_id`/`html_drive_file_id` trong Sheets.

### 13.3. Nội dung manifest

```json
{
  "requestId": "REQ-20261128-9F3A12BC",
  "clientId": "ODOO_PRODUCTION",
  "idempotencyScope": "<sha256>",
  "payloadHash": "<sha256>",
  "status": "COMPLETED",
  "jsonFileId": "1aBc...",
  "htmlFileId": "1xYz...",
  "sheetsLogged": true,
  "retryCount": 0,
  "projectId": "project-001",
  "projectName": "Văn phòng HCM",
  "options": { "contentScope": "both", "background3D": "light", "floorScope": "all" },
  "payloadSizeBytes": 183422,
  "htmlSizeBytes": 1412093,
  "createdAt": "2026-11-28T03:15:00.000Z",
  "updatedAt": "2026-11-28T03:15:05.000Z",
  "completedAt": "2026-11-28T03:15:05.000Z"
}
```

### 13.4. Nội dung file JSON gốc

Là **toàn bộ envelope** bạn gửi (`project` + `options` + `metadata`), **chưa migrate**, không xóa trường nào (kể cả `customData`, dữ liệu CAD). Với Express: lưu nguyên văn từng byte. Với Vercel: body đã được runtime parse nên file là JSON pretty-print của cùng cấu trúc/giá trị (khoảng trắng/thứ tự khóa có thể khác). Muốn tái tạo HTML sau này: lấy `project` và `options` trong file này.

### 13.5. Quyền truy cập

- File **riêng tư**. API không tạo quyền chia sẻ và không bật `anyoneWithLink`.
- Chỉ service account (và những người bạn tự chia sẻ thư mục gốc) truy cập được.
- Muốn chia sẻ cho khách: thực hiện thủ công, ngoài API.

---

## 14. Nhật ký Google Sheets (API_LOG)

Mỗi request (kể cả request lỗi sau khi đã xác thực) có **một dòng**. Thời gian lưu theo UTC (ISO 8601); có thể thêm cột công thức ngoài cột Y để hiển thị giờ Việt Nam.

| Cột | Trường | Ý nghĩa |
|---|---|---|
| A | `timestamp` | Thời điểm ghi (UTC) |
| B | `request_id` | Khóa nhận diện dòng |
| C | `idempotency_key` | Khóa chống trùng client gửi |
| D | `client_id` | Ứng dụng gọi |
| E | `project_id` | ID dự án |
| F | `project_name` | Tên dự án |
| G | `requested_by` | Từ `metadata.requestedBy` |
| H | `source` | Từ `metadata.source` |
| I | `json_filename` | Tên file JSON trên Drive |
| J | `json_drive_file_id` | ID file JSON |
| K | `html_filename` | Tên file HTML trên Drive |
| L | `html_drive_file_id` | ID file HTML |
| M | `html_scope` | `2d` / `3d` / `both` |
| N | `background_3d` | `light` / `dark` |
| O | `floor_scope` | `all` / `active` / `floorId` |
| P | `payload_size_bytes` | Dung lượng JSON nhận |
| Q | `html_size_bytes` | Dung lượng HTML sinh ra |
| R | `duration_ms` | Thời gian xử lý |
| S | `status` | `COMPLETED`, `FAILED`, `PARTIAL_STORAGE` |
| T | `error_code` | Mã lỗi (nếu có) |
| U | `error_message` | Thông báo lỗi ngắn (tối đa 300 ký tự, không chứa dữ liệu nhạy cảm) |
| V | `exporter_version` | |
| W | `api_version` | |
| X | `retry_count` | Số lần tiếp tục xử lý |
| Y | `log_sync_status` | `SYNCED` |

Quy tắc:

- Dòng được tìm theo `request_id` (đọc **cột B**), không dùng số dòng cố định → retry không tạo dòng trùng.
- Không lưu JSON dự án, API Key hay token vào Sheet. Giá trị bắt đầu bằng `=`, `+`, `-`, `@` được thêm dấu `'` để chặn chèn công thức; ghi ở chế độ `RAW`.
- Request lỗi **trước khi xác thực** (`401`), bị khóa (`403`), quá tần suất (`429`), đang xử lý (`409 REQUEST_IN_PROGRESS`), API tắt hoặc sai phương thức **không** được ghi log để tránh bị spam bảng.
- Khi `status = PARTIAL_STORAGE` hoặc `FAILED`, xem cột `error_code`. Request ở trạng thái `PENDING_LOG` **chưa có dòng** (vì Sheets đang lỗi) — tra trong manifest.

---

## 15. Ví dụ gọi API

### 15.1. cURL

```bash
export API_KEY='khoa-cua-ban'
curl -sS -X POST "https://domain-cua-ban/api/export/html" \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: ODOO-SO-2026-001-REV-01" \
  --data @request.json \
  -D headers.txt -o viewer.html

head -1 headers.txt                       # HTTP/2 200
grep -i '^x-' headers.txt                 # X-Request-ID, X-Drive-*-File-ID
```

Nếu `viewer.html` chứa JSON lỗi thay vì HTML (HTTP khác 200), mở file lên đọc `error_code`.

### 15.2. Python (có retry đúng cách)

```python
import json
import os
import time
import requests

API_URL = "https://domain-cua-ban/api/export/html"
API_KEY = os.environ["HACHIHI_EXPORT_API_KEY"]   # không ghi cứng trong mã nguồn

# Các lỗi nên thử lại với CÙNG Idempotency-Key và CÙNG nội dung
RETRY_STATUS = {409, 429, 503, 504}
RETRY_CODES_409 = {"REQUEST_IN_PROGRESS"}        # 409 IDEMPOTENCY_CONFLICT thì KHÔNG retry


def export_html(project: dict, idempotency_key: str, out_path: str,
                content_scope="both", background_3d="light", floor_scope="all",
                max_attempts=5):
    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json",
        "Idempotency-Key": idempotency_key,
    }
    payload = {
        "project": project,
        "options": {
            "contentScope": content_scope,
            "background3D": background_3d,
            "floorScope": floor_scope,
        },
        "metadata": {
            "source": "PYTHON",
            "requestedBy": "automation",
            "externalReference": idempotency_key,
        },
    }
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")  # gửi đúng cùng nội dung mỗi lần

    for attempt in range(1, max_attempts + 1):
        resp = requests.post(API_URL, data=body, headers=headers, timeout=180)

        if resp.status_code == 200:
            with open(out_path, "wb") as f:
                f.write(resp.content)
            return {
                "request_id": resp.headers.get("X-Request-ID"),
                "html_file_id": resp.headers.get("X-Drive-HTML-File-ID"),
                "json_file_id": resp.headers.get("X-Drive-JSON-File-ID"),
                "replayed": resp.headers.get("X-Idempotent-Replay") == "true",
            }

        err = {}
        try:
            err = resp.json()
        except ValueError:
            pass
        code = err.get("error_code", "")

        retryable = resp.status_code in RETRY_STATUS and not (
            resp.status_code == 409 and code not in RETRY_CODES_409
        )
        if not retryable or attempt == max_attempts:
            raise RuntimeError(f"Export lỗi {resp.status_code} {code}: {err.get('message')} "
                               f"(request_id={err.get('request_id')}) {err.get('details')}")

        wait = int(resp.headers.get("Retry-After", 2 ** attempt))
        time.sleep(min(wait, 60))


if __name__ == "__main__":
    with open("network_project.json", "r", encoding="utf-8") as f:
        project = json.load(f)
    info = export_html(project, "ODOO-SO-2026-001-REV-01", "network_viewer.html")
    print(info)
```

### 15.3. Node.js (≥ 18)

```javascript
import { writeFile } from 'node:fs/promises';

const API_URL = 'https://domain-cua-ban/api/export/html';
const API_KEY = process.env.HACHIHI_EXPORT_API_KEY;

export async function exportHtml(project, idempotencyKey, outPath) {
  const body = JSON.stringify({
    project,
    options: { contentScope: 'both', background3D: 'light', floorScope: 'all' },
    metadata: { source: 'NODE', requestedBy: 'automation', externalReference: idempotencyKey }
  });

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey
      },
      body
    });

    if (res.ok) {
      await writeFile(outPath, Buffer.from(await res.arrayBuffer()));
      return { requestId: res.headers.get('x-request-id') };
    }

    const err = await res.json().catch(() => ({}));
    const retryable = [429, 503, 504].includes(res.status) ||
      (res.status === 409 && err.error_code === 'REQUEST_IN_PROGRESS');
    if (!retryable || attempt === 5) {
      throw new Error(`Export lỗi ${res.status} ${err.error_code}: ${err.message} (${err.request_id})`);
    }
    const wait = Number(res.headers.get('retry-after')) || 2 ** attempt;
    await new Promise(r => setTimeout(r, Math.min(wait, 60) * 1000));
  }
}
```

### 15.4. Gợi ý tích hợp Odoo

- Tạo một client riêng `ODOO_PRODUCTION` (và `ODOO_STAGING` cho môi trường thử).
- Đặt `Idempotency-Key` = mã nghiệp vụ + phiên bản, ví dụ `ODOO-SO-<số đơn>-REV-<n>`. Đơn không đổi → key không đổi; chỉnh sửa thiết kế → tăng `REV`.
- Lưu `X-Request-ID` và `X-Drive-HTML-File-ID` vào bản ghi Odoo để tra cứu sau.
- Đặt timeout phía Odoo ≥ 150 giây (hoặc gọi từ tác vụ nền).

---

## 16. Kiểm thử

### 16.1. Chạy tự động

```bash
npm run lint                                        # tsc --noEmit: kiểm tra kiểu TypeScript
npm test                                            # toàn bộ bộ test (248 bài)
npx tsx src/utils/__tests__/exportHtmlApi.test.ts   # chỉ bộ test của API xuất HTML (34 bài)
```

Bộ test API dùng Drive/Sheets **giả trong bộ nhớ** và exporter **thật**, kiểm tra: xác thực, validate, body dạng nguyên file JSON dự án, chế độ không dùng Google, giới hạn, tên file, hash, JWT Google, định dạng gọi Drive/Sheets, kết quả 200 trùng khít exporter của web, JSON gốc lưu nguyên văn, mã lỗi, rate limit, XSS trong tên dự án, idempotency, các trường hợp A/B/C, đồng thời, timeout.

### 16.2. Kiểm tra thủ công với Google thật (trước khi dùng thật)

| # | Việc cần kiểm | Kết quả mong đợi |
|---|---|---|
| 1 | `GET /api/export/health` | `success: true` |
| 2 | Gọi với dự án mẫu nhỏ | `200`, mở được HTML trên trình duyệt (2D + 3D) |
| 3 | Mở Drive | Có JSON + HTML trong `<năm>/<tháng>`, có manifest `COMPLETED` |
| 4 | Mở Sheet | Đúng **1** dòng `COMPLETED`, không chứa API Key |
| 5 | Gọi lại cùng key + cùng nội dung | `200` + `X-Idempotent-Replay: true`, không thêm file/dòng |
| 6 | Gọi lại cùng key + sửa nội dung | `409 IDEMPOTENCY_CONFLICT` |
| 7 | Bỏ `assets` khỏi JSON | `422`, Sheet có dòng `FAILED`/`INVALID_PROJECT`, Drive không có file mới |
| 8 | `floorScope: "khong-co"` | `404 FLOOR_NOT_FOUND` |
| 9 | Sai API Key | `401`, không có dòng log |
| 10 | Mở HTML tải về khi **tắt mạng** | 2D/3D vẫn hoạt động (HTML độc lập) |
| 11 | Dự án lớn nhất bạn có | Đo thời gian và dung lượng; so với giới hạn mục 20 |
| 12 | Thử với Preview và Production riêng | Mỗi môi trường dùng key/Sheet đúng |

---

## 17. Bảo mật

### 17.1. Danh sách kiểm tra trước khi go-live

- [ ] Khóa API ≥ 32 ký tự ngẫu nhiên, lưu dạng `sha256:` trong cấu hình.
- [ ] Mỗi ứng dụng một client; khóa Preview khác khóa Production.
- [ ] `GOOGLE_SERVICE_ACCOUNT_JSON_BASE64` chỉ ở Environment Variables của nền tảng; **không** có trong Git, log, ảnh chụp màn hình.
- [ ] File JSON service account gốc đã xóa khỏi máy dùng chung.
- [ ] Service account chỉ được chia sẻ **đúng** thư mục gốc và đúng Sheet nhật ký (không chia sẻ cả Drive cá nhân).
- [ ] Không có biến nào dùng tiền tố `VITE_`.
- [ ] Thư mục Drive và file **không** bật chia sẻ công khai.
- [ ] HTTPS bắt buộc ở tầng truy cập (Vercel mặc định có; Nginx cần cấu hình chứng chỉ).
- [ ] Đã đặt `allowedScopes`/`rateLimit` phù hợp cho client ít tin cậy.

### 17.2. Những gì API đã làm sẵn

| Hạng mục | Cách xử lý |
|---|---|
| Xác thực | Bearer; so sánh băm SHA-256 bằng `timingSafeEqual`, duyệt hết danh sách (không rò thông tin qua thời gian); không nhận khóa qua query string |
| Khóa bị khóa | `enabled:false` → 403 mà không ảnh hưởng client khác |
| Dữ liệu client | Không nhận folder ID, file ID, đường dẫn, URL upload, email, credentials (kể cả trong `metadata`) |
| JSON | Giới hạn dung lượng và độ sâu; không bao giờ thực thi dữ liệu |
| HTML | Dùng cơ chế escape sẵn có của exporter (`safeEmbedJson`, `escapeHtml`); có test với dữ liệu `<script>`/`onerror` |
| Google | `token_uri` chỉ chấp nhận tên miền Google; access token chỉ ở RAM; tên worksheet và ID thư mục được kiểm định dạng trước khi dùng |
| Sheets | Chặn công thức (`= + - @`), ghi `RAW`, cắt độ dài |
| Log máy chủ | Chỉ ghi các trường vận hành; **không** ghi API Key, token, JSON dự án, HTML, `customData` |
| Lỗi | Không trả stack trace; thông báo Google bị rút gọn |

### 17.3. Rủi ro còn lại cần biết

- HTML Viewer chứa dữ liệu dự án (cấu hình mạng, IP…). Ai có file HTML là xem được toàn bộ — chia sẻ cẩn thận.
- Rate limit theo instance (mục 20) không chống được tấn công từ chối dịch vụ quy mô lớn; hãy đặt thêm lớp bảo vệ (WAF/Cloudflare) nếu API công khai ra Internet.

---

## 18. Vận hành hằng ngày

### 18.1. Đổi (xoay) API Key không gián đoạn

1. Thêm một client mới (ví dụ `ODOO_PRODUCTION_V2`) với khóa mới vào `EXPORT_API_KEYS_JSON`, deploy lại.
2. Cập nhật ứng dụng gọi sang khóa mới.
3. Khi không còn request dùng khóa cũ (xem cột `client_id` trong Sheet), xóa client cũ khỏi cấu hình.

*Lưu ý:* Idempotency tính theo `clientId`, nên đổi sang client mới thì key cũ không còn được nhận diện là trùng.

### 18.2. Khóa khẩn cấp một client

Đặt `"enabled": false` cho client đó trong `EXPORT_API_KEYS_JSON` và deploy lại → client nhận `403`.

### 18.3. Tra cứu một request

1. Lấy `request_id` từ header hoặc thông báo lỗi.
2. Tìm dòng trong Sheet (cột B).
3. Mở file theo `json_drive_file_id`/`html_drive_file_id`, hoặc tìm `REQ-...` trong thư mục Drive.
4. Nếu không có dòng Sheet: mở `SYSTEM/manifests/REQ-..._manifest.json` để xem `status`.

### 18.4. Xử lý request bị kẹt ở `PENDING_LOG` hoặc `PARTIAL_STORAGE`

- **Cách chuẩn:** nhờ client gửi lại **cùng Idempotency-Key và cùng nội dung** → API hoàn tất phần còn lại mà không tạo file mới.
- Nếu client không còn gọi lại: file Drive đã an toàn; có thể ghi dòng log thủ công vào Sheet theo manifest, hoặc xóa thủ công file/manifest nếu không cần giữ (việc xóa là quyết định thủ công, API không tự xóa).

### 18.5. Dọn dẹp dữ liệu cũ

API không tự xóa gì. Định kỳ (ví dụ hằng năm) lưu trữ/xóa các thư mục `JSON_ARCHIVE/<năm>`, `HTML_EXPORTS/<năm>` và manifest cũ theo chính sách của công ty. Chỉ xóa manifest của request đã `COMPLETED`.

### 18.6. Giám sát

Mỗi request ghi một dòng log JSON ra stdout (`event: "export_html"`) gồm: `request_id`, `client_id`, `project_id`, `payload_size`, `html_size`, `export_duration`, `drive_upload_duration`, `sheets_write_duration`, `total_duration`, `status`, `error_code`. Đẩy log này vào hệ thống log của nền tảng (Vercel Logs, Loki, CloudWatch…) và cảnh báo khi:

- Tỷ lệ `status = FAILED` tăng.
- Xuất hiện `error_code = GOOGLE_API_ERROR` (thường là quyền/quota — cần người xử lý).
- Có manifest `PENDING_LOG`/`PARTIAL_STORAGE` tồn đọng.
- `total_duration` tiến gần `EXPORT_API_TIMEOUT_MS`.

---

## 19. Khắc phục sự cố

| Triệu chứng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| `404 API_DISABLED` | `EXPORT_API_ENABLED` chưa là `true` | Đặt `true` và deploy lại |
| `401 UNAUTHORIZED` dù đã đặt khóa (kiểm tra `GET /api/export/health`: nếu `apiKeysLoaded` = 0 thì chưa nạp được khóa nào; dùng `EXPORT_API_KEY` cho đơn giản; xem log máy chủ sự kiện `export_html_config_error`) | Khóa <16 ký tự bị bỏ qua; `clientId` sai ký tự; JSON trong `EXPORT_API_KEYS_JSON` hỏng; sai tiền tố (`Bearer ` có dấu cách) | Kiểm tra JSON bằng `jq`; dùng khóa dài hơn |
| `403 FORBIDDEN` | `enabled:false`, hoặc `allowedScopes` không có `contentScope` đang yêu cầu | Sửa cấu hình client hoặc option |
| `/api/export/health` → 503, `googleDrive: not_configured` | Thiếu/sai định dạng biến Google (ID thư mục, ID sheet, Base64) | Đối chiếu mục 6.2; kiểm tra ID không có dấu nháy/khoảng trắng |
| `exporter: unavailable` | Thiếu `public/assets/viewer-3d-runtime.js` trong bản deploy | Vercel: kiểm tra `includeFiles`; chạy `npm run viewer3d:build` |
| `503 STORAGE_UNAVAILABLE` ngay request đầu, log máy chủ báo "Google storage chưa được cấu hình" | Cấu hình Google chưa đầy đủ | Như dòng health ở trên |
| `502 GOOGLE_API_ERROR` (`status: 403`, `operation: upload ...`) | Service account không có dung lượng (My Drive của Gmail thường) | Dùng Shared Drive hoặc domain-wide delegation (mục 4.1) |
| `502 GOOGLE_API_ERROR` (`status: 404`, thao tác tìm thư mục/ghi Sheet) | Chưa chia sẻ thư mục/sheet cho email service account, hoặc sai ID | Chia sẻ quyền **Editor**, kiểm tra ID |
| `502 GOOGLE_API_ERROR` (`status: 400/401` khi lấy token) | Base64 sai/JSON key bị hỏng/key đã bị xóa trên Google Cloud; đồng hồ máy chủ lệch | Tạo lại key; kiểm tra giờ hệ thống |
| `502` khi dùng `GOOGLE_IMPERSONATE_USER` | Chưa ủy quyền domain-wide delegation đúng scope | Quản trị Workspace thêm Client ID + 2 scope |
| `503` lặp lại mãi | Google quota/sự cố, mạng ra Google bị chặn | Kiểm tra trạng thái Google Workspace; kiểm tra firewall |
| `413 PAYLOAD_TOO_LARGE` (JSON) | Vượt `EXPORT_API_MAX_BODY_BYTES` | Tăng giá trị (và giới hạn Nginx) hoặc giảm dữ liệu |
| 413 dạng trang HTML từ Nginx | `client_max_body_size` nhỏ hơn | Nâng ở Nginx (mục 9.1) |
| Vercel trả lỗi payload trước khi vào code | Body > ~4,5 MB | Dùng Express |
| `413 RESPONSE_TOO_LARGE` | HTML > ~4,4 MB trên Vercel | Dùng Express |
| `422 INVALID_PROJECT` | Thiếu `assets`/`nodes`, vượt giới hạn số thiết bị/nút/cáp | Xem `details`; kiểm tra bằng cách mở file trong ứng dụng |
| `404 FLOOR_NOT_FOUND` | `floorScope` không phải `all`/`active`/ID tầng có thật | Lấy ID từ `project.floors[].id` |
| `409 IDEMPOTENCY_CONFLICT` | Dùng lại key cho nội dung khác | Dùng key mới (ví dụ tăng `REV`) |
| `409 REQUEST_IN_PROGRESS` kéo dài | Lần xử lý trước bị treo | Chờ hết hạn giữ chỗ (`TIMEOUT` + 30 s) rồi gửi lại cùng key |
| `504 EXPORT_TIMEOUT` | Dự án quá lớn hoặc Google chậm | Gửi lại cùng key; giảm `contentScope`; dùng Express; trên Vercel đặt `EXPORT_API_TIMEOUT_MS` < `maxDuration` |
| Có file Drive nhưng không có dòng Sheet | Trường hợp C (`PENDING_LOG`) hoặc bị trả `503` | Gửi lại cùng key (mục 12) |
| Nhiều dòng Sheet cho cùng lần gọi | Gọi **không** có `Idempotency-Key` nhiều lần (mỗi lần là một request) | Luôn gửi key ổn định |
| Mở HTML thấy trắng 3D | HTML tạo từ bản deploy thiếu runtime hoặc tệp bị cắt khi tải | Kiểm tra health `exporter`; tải lại; so kích thước file với `html_size_bytes` |

---

## 20. Giới hạn đã biết

| # | Giới hạn | Ảnh hưởng và hướng xử lý |
|---|---|---|
| 1 | Vercel: request/response ~4,5 MB | Dự án lớn → Express/VPS hoặc làm bản bất đồng bộ ở phiên bản sau |
| 2 | Rate limit và giới hạn đồng thời **theo từng instance** (RAM) | Chỉ bảo vệ best-effort trên serverless; cần Redis/KV để giới hạn toàn hệ thống |
| 3 | Chống xử lý đồng thời dựa trên Drive (manifest cũ nhất thắng) | Đủ cho retry thông thường; lưu lượng đồng thời cao cần kho có unique constraint |
| 4 | Không có job tự quét `PENDING_LOG` | Hoàn tất khi client retry cùng key, hoặc xử lý thủ công (mục 18.4) |
| 5 | Health không gọi Google | Quyền Drive/Sheets chỉ được kiểm khi có request thật |
| 6 | Tra `request_id` trong Sheets đọc cả cột B | Khi bảng rất lớn (hàng chục nghìn dòng) nên chuyển sang bảng index/kho riêng và lưu trữ dòng cũ |
| 7 | Quota Google Sheets (số thao tác/phút) | Lưu lượng cao cần ghi theo lô; Sheets chỉ là nhật ký vận hành mức vừa |
| 8 | Service account cần Shared Drive hoặc delegation | Xem mục 4.1 |
| 9 | Năm/tháng thư mục theo UTC | Request gần nửa đêm giờ Việt Nam có thể nằm ở thư mục ngày/tháng liền kề |
| 10 | Chỉ xuất HTML (không PDF/DXF/PNG) | Ngoài phạm vi phiên bản 1.0.0 |
| 11 | Chưa có giao diện quản lý API Key | Quản lý bằng biến môi trường |

---

## 21. Sơ đồ mã nguồn

```
server.ts                                   gọi registerExportHtmlRoutes(app) trước express.json()
vercel.json                                 functions["api/export/*.js"]: includeFiles, maxDuration, memory
scripts/build-vercel-api.ts                 build api/export/html.js và api/export/health.js
api/export/html.js | health.js              bundle sinh tự động (không sửa tay)

src/server/export/
  exportHtmlTypes.ts        kiểu dữ liệu, mã lỗi, ExportApiError, hợp đồng lưu trữ
  exportHtmlConfig.ts       nạp biến môi trường, parse EXPORT_API_KEYS_JSON
  exportHtmlAuth.ts         xác thực API Key (Bearer, timingSafeEqual)
  exportHtmlRateLimit.ts    giới hạn tần suất + đồng thời (theo instance)
  exportHtmlValidator.ts    kiểm tra Content-Type, envelope, options, metadata, floorScope
  exportHtmlIdempotency.ts  Idempotency-Key, hash payload (JSON chuẩn hóa), scope theo client
  exportHtmlFilename.ts     Request ID, tên file, Content-Disposition
  exportHtmlService.ts      điều phối: idempotency → validate → export → Drive → Sheets, phục hồi A/B/C/D
  exportHtmlController.ts   luồng HTTP độc lập framework, timeout, log máy chủ, ghi log lỗi
  exportHtmlExpress.ts      adapter Express (express.raw, route health)
  exportHtmlHealth.ts       health/readiness mức cấu hình

src/server/google/
  googleAuth.ts             JWT RS256 Service Account, cache access token
  googleDriveService.ts     Drive v3: thư mục, upload multipart/resumable, manifest, tìm theo appProperties
  googleSheetsService.ts    Sheets v4: tạo worksheet/tiêu đề, upsert theo request_id, chống công thức
  googleErrorHandler.ts     retry backoff, GoogleApiError, ánh xạ 502/503
  googleStorageConfig.ts    nạp và kiểm tra biến Google
  googleExportStorage.ts    tạo cặp Drive + Sheets (cache theo process)

src/server/vercel/exportHtml.ts | exportHealth.ts     handler Vercel
src/utils/__tests__/exportHtmlApi.test.ts             34 bài test
docs/export-html-api.md                               bản tóm tắt ngắn trong repo
```

**Điểm tích hợp với exporter hiện có (không sửa logic frontend):**

- `migrateAndValidateProject()` (`src/utils/projectStorage.ts`) — kiểm tra/chuẩn hóa dự án.
- `ExportService.generateHtmlViewerString()` (`src/services/export/exportService.ts`) — tạo HTML.
- `loadViewer3DRuntimeJs()` (`src/utils/viewer3dRuntimeBundle.ts`) — trong Node đọc `public/assets/viewer-3d-runtime.js` theo `process.cwd()`.
- `sanitizeExportBaseName()` (`exportTypes.ts`) và `sanitizeSpreadsheetCell()` (`trackService.ts`) — được tái sử dụng.

---

*Hết tài liệu. Khi cấu hình hoặc hành vi API thay đổi, cập nhật đồng thời mục tham chiếu (mục 6, 10, 12) và số liệu kiểm thử (mục 16).*
