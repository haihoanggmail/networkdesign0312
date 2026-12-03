# HACHIHI NETWORK DESIGNER V4 – PRECISION & API EDITION

**Đặc tả nâng cấp giao đội phát triển** | Bản yêu cầu 1.0 | 03/12/2026

- Source gốc: `cloudflare---vercel-network-designer-–-allinone-241126--1428-end (1).zip`, package version 3.1.1, project schema 6.
- Phạm vi: sửa trên repository hiện tại, giữ React/TypeScript, SVG/Canvas, Three.js, CAD, PWA, các template và chức năng import/export.
- Mục tiêu: giao diện mặc định dễ dùng; kích thước, cao độ, tuyến cáp và dự toán đáng tin cậy; một API nhận đúng JSON dự án đang dùng và trả một HTML offline có cả 2D và 3D.
- Đây là đặc tả triển khai, không phải bản code đã sửa. Đã đối chiếu tĩnh các file source; chưa thực hiện build/runtime/benchmark trong lần lập đặc tả này. Các ngưỡng và tên trường mới là quyết định thiết kế đề xuất.

## 0. Quy định chung và thứ tự thực hiện

P0 = bắt buộc trước khi phát hành; P1 = cải thiện UX/hiệu năng trong V4; P2 = tùy chọn sau khi P0 ổn định. Không làm rewrite hoặc tách thành một ứng dụng khác. Không yêu cầu AI, headless Chrome, database mới hay dịch vụ có phí cho đường xuất HTML cơ bản. Không thay các URL API cũ, không làm mất dữ liệu cũ. API chỉ đọc input, không tự sửa dự án trên máy người dùng.

| Mã | Hạng mục | Ưu tiên | Phụ thuộc |
|---|---|---|---|
| DEV-00 | Baseline, fixtures, kiểm thử hiện trạng | P0 | – |
| DEV-01 | Schema, đơn vị, tỷ lệ, cao độ | P0 | 00 |
| DEV-02 | Cable Length Engine và đồng bộ BOM | P0 | 01 |
| DEV-03 | Giao diện đơn giản, luồng thao tác | P1 | 00 |
| DEV-04 | Vẽ chính xác, snap, kích thước liên kết | P0 | 01 |
| DEV-05 | Shared HTML Export Engine | P0 | 01, 02 |
| DEV-06 | API, adapter Cloudflare/Vercel/Express | P0 | 05 |
| DEV-07 | Bảo mật và quản trị API | P0/P1 | 06 |
| DEV-08 | Hiệu năng, offline, regression | P0/P1 | 02–07 |
| DEV-09 | Audit Sheets/Drive tùy chọn | P2 | 06, 07 |

Đội dev tạo branch `feature/v4-precision-api`, commit theo DEV-ID; không chỉnh thủ công bundle sinh ra nếu có source generator. Bắt đầu bằng snapshot các file JSON, HTML mẫu và số liệu build/test hiện trạng. Các hạng mục khác ngoài phạm vi phải ghi issue, không tự thay đổi nghiệp vụ.

## 1. DEV-00 – Bản đồ source và lỗi xác định được

| File/module hiện tại | Hiện trạng đã đọc được | Công việc |
|---|---|---|
| `src/utils/cableRouting.ts` | `estimateCableLengthMeters` nhân slack 1.15 mặc định rồi `Math.max(1, Math.round(meters))`; `computeRealTimeCableLengthBreakdown` làm tròn nhiều bước, dùng chênh level × một chiều cao tầng | Thay các phép tính phân tán bằng engine chung |
| `src/store/slices/useNodesSlice.ts` | `recalculateConnectedCableLengths` dùng scale chung, gọi estimator không truyền slack của từng cáp, ghi đè `lengthMeters` khi node di chuyển | Recalc có ngữ cảnh đầy đủ, bảo toàn manual/legacy |
| `src/store/slices/useCablesSlice.ts`, `useProjectSettingsSlice.ts` | Các luồng thêm/sửa cáp, đổi settings gọi estimator | Chuyển toàn bộ callsite |
| `src/components/properties/CableInspector.tsx` | Live breakdown riêng, dùng `buildings[0]`, có nút đồng bộ BOM và sửa `lengthMeters` tay | Một selector/engine, bỏ thao tác đồng bộ thủ công |
| `src/utils/bomAggregator.ts` | `computeSingleCableOrderMeters` cộng thêm rise/drop/service loop/loss vào `lengthMeters` | Chống cộng trùng dự phòng/độ cao khi chuyển semantics |
| `src/engineering/FloorElevationResolver.ts` | Dùng chiều cao active building, lấy level delta, physical elevation bị zero nếu không multi-floor cutaway | Tách physical khỏi display, tính theo từng building/tầng |
| `src/services/export/exportService.ts` | `scanProjectFloors` tính cao độ riêng bằng building đầu tiên; `generateHtmlViewerString` gọi exporter rồi inject floor navigation | Dùng resolver và core chung |
| `src/utils/scaleUtils.ts`, `src/engineering/MeasurementEngine.ts` | Tỷ lệ fallback và trust context đã có | Giữ fallback để render, không coi là số liệu đã xác minh |
| `src/components/canvas/MeasurementToolbar.tsx`, `DesignCanvas.tsx` | Hiệu chuẩn từ session locked và ≥2 điểm; handler lấy hai điểm đầu hoặc delta | Chỉ chấp nhận đoạn đo hợp lệ, kiểm tra ở cả handler |
| `src/utils/projectStorage.ts`, `src/types/infrastructure.ts` | Schema 6; Floor chưa có height riêng, CableEdge có `lengthMeters` và `slackFactor`; default experienceMode advanced | Migration additive, giữ tọa độ cũ |
| `src/utils/htmlViewerExporter.ts` | SVG cho mỗi mode × mỗi tầng + composite; async luôn tải 3D runtime; payload 3D loại bỏ một số ảnh, chưa chứa `measurements` | Tách scope, giữ dữ liệu cần thiết, giảm trùng lặp |
| `src/utils/viewer3dRuntimeBundle.ts` | Browser fetch và Node fs, không có provider Worker | Inject runtime provider |
| `src/server/admin/templateValidation.ts` | Strict validation gọi migration trước, rồi relational integrity; limit 4 MiB chỉ kiểm tra trực tiếp khi input string | Tách validation portable, kiểm tra byte trước parse và lỗi nguyên bản |
| `server.ts` | JSON parser mặc định 512 KiB ngoài admin | Route export có parser/reader riêng trước middleware này |
| `src/server/cloudflare/worker.ts`, `functions/api/[[path]].ts`, `wrangler.jsonc` (hoặc config wrangler hiện hữu) | Worker router + Pages adapter; ASSETS binding ở Worker config | Route export dùng handler chung; provider phù hợp deployment |
| `scripts/build-vercel-api.ts`, `vercel.json`, `package.json` | Chưa có entry export; prebuild tạo API/Worker trước runtime 3D | Thêm entry, include asset, sắp xếp build |

Đây là các điểm kiểm tra tĩnh, không gọi chúng là lỗi runtime đã tái hiện nếu chưa có test. Dùng `rg` tìm toàn bộ callsites của `estimateCableLengthMeters`, `computeRealTimeCableLengthBreakdown`, `lengthMeters`, `buildFloorElevationPlan`, `generateStandaloneViewerHtmlAsync`, kể cả template builder, importer Excel, worker, BOM/validator và test.

Baseline: `npm ci`, `npm run lint`, `npm run lint:strict`, `npm test`, `npm run build`, `npx playwright install chromium`, `npm run test:e2e` theo môi trường CI. Lưu log; lỗi có từ trước ghi rõ. Dùng Node theo `engines` package (22.x), lockfile hiện tại. Không nâng dependency hàng loạt để sửa các hạng mục không liên quan.

## 2. DEV-01 – Hệ tọa độ, tỷ lệ, cao độ

### 2.1 Quy ước đơn vị

- V4 giữ tọa độ lưu hiện tại: canvas/world px, không migrate hàng loạt sang mét. Toạ độ màn hình, zoom, pan, devicePixelRatio chỉ ảnh hưởng render. Công thức m = worldPx / scalePxPerMeter. Diện tích = px² / scale².
- Trên UI hiển thị m mặc định, đổi cm/mm không sửa hình học. Đầu vào có thể là `12`, `12.5`, `12,5`, `120 cm`, `1200 mm`; parser chấp nhận dấu thập phân rõ ràng, không chấp nhận ký tự tùy ý hoặc phân cách hàng nghìn mơ hồ. Tất cả lưu dưới dạng number hữu hạn.
- Không làm tròn kết quả giữa các bước. UI hiển thị 2 số lẻ m, 1 số lẻ cm hoặc số nguyên mm tùy thiết lập. Mua hàng làm tròn theo đơn vị bán riêng. Không cắt tọa độ 1 px (ở 30 px/m tương đương 3.33 cm).
- Dùng `CoordinateTransform.ts`, `PhysicalDimensionResolver.ts`, `MeasurementEngine.ts`, `MeasurementCalibration.ts`, `MeasurementSnap.ts`. Tách hàm pure nếu cần, không thêm một bộ chuyển đổi độc lập.
- Không lấy độ dài từ bounding box màn hình, SVG zoom hay vị trí 3D sau explode. Tách transform render và transform vật lý. Các sơ đồ topology/rack có bố cục biểu diễn không mặc nhiên là mặt bằng vật lý.

### 2.2 Tỷ lệ và hiệu chuẩn

Source có `settings.scale` mặc định 30 px/m, range hiện tại 0.05–500, `measurementCalibration` và trust context. Giữ project scale chung trong V4 cơ bản để tương thích. Nếu có nhiều ảnh/CAD tầng khác tỷ lệ, căn chỉnh underlay về hệ tọa độ chung, không âm thầm thay scale của từng tầng. Mở rộng per-floor scale chỉ khi đồng bộ được tất cả consumers; không đưa vào P0.

Ba trạng thái chuẩn tái sử dụng `MeasurementConfidence`: `verified` (đã hiệu chuẩn), `estimated` (ước tính), `unavailable` (không có tỷ lệ hoặc hình học phù hợp). Fallback 30 chỉ dùng render/ước tính, không biến thành verified. Không cho xác nhận BOM chính xác nếu còn tuyến unavailable; cho xuất tham khảo kèm cảnh báo và danh sách tuyến lỗi. Nhập scale hợp lệ thủ công không đồng nghĩa đã đo thực tế. Vẽ mới bằng kích thước nhập chỉ xác nhận hình học do người dùng khai báo, không xác nhận khảo sát công trình.

Luồng hiệu chuẩn: (1) chọn mặt bằng/tầng; (2) chọn A,B đúng điểm bằng snap; (3) nhập chiều dài thật; (4) xem scale cũ/mới, số tuyến bị ảnh hưởng, mức tin cậy và xác nhận. Chỉ nhận session `distance` đã locked, đúng 2 điểm khác nhau, không nhận polyline/area/angle. Nếu hỗ trợ x_delta/y_delta thì tách rõ thao tác hiệu chuẩn trục riêng; P0 chỉ distance. Validate ở toolbar và handler `DesignCanvas`/calibration service, không chỉ ẩn nút. Dùng multi-reference calibration đã có để đối chiếu ảnh méo; cảnh báo residual >2% theo constant hiện hành; không tự sửa méo phối cảnh.

Hai tác vụ khác nhau, phải ghi rõ trên UI: “Hiệu chuẩn ảnh/mặt bằng” giữ hình px, đổi cách quy đổi; “Đổi tỷ lệ hiển thị/lưới” không đổi kích thước vật lý. Nếu đổi calibration làm kích thước thật của hình đã dựng thay đổi, hiển thị preview tác động và cho hủy; không tự co giãn hàng loạt. Một lần hiệu chuẩn = một undo transaction; recalc measurements/cables/BOM. Sai số số học mục tiêu 1 mm với fixture tọa độ chuẩn, không phải độ chính xác khảo sát.

### 2.3 Tầng và cao độ

Thêm trường optional vào `Floor`: `heightMeters?: number` (cao độ từ mặt sàn này đến sàn kế tiếp), `elevationMeters?: number` (cao độ sàn do người dùng nhập, m, theo mốc tòa nhà). Thêm `Building.baseElevationMeters?: number` nếu có mốc cao độ giữa các tòa nhà. Dùng resolver cho từng `floor.buildingId`, không dùng active building cho mọi tầng. UI “Quản lý tầng”: tên, level, chiều dài/rộng, cao độ sàn, chiều cao tầng, cột nguồn/ước tính; cho copy chiều cao tất cả tầng và sửa từng tầng.

- Xác định mốc sàn level 1 (trong hệ level cũ), nếu thiếu chọn mốc rõ ràng từ floor explicit hoặc thấp nhất và đánh estimated. Basement có level âm, tránh mặc định nhảy từ -1 đến 1 thành hai tầng nếu thiếu level 0. Dùng thứ tự tầng có mặt, nếu dữ liệu thiếu tầng/level không liên tục phải cảnh báo, cho nhập explicit elevation. Không coi level là mét.
- Ưu tiên cao độ explicit; nếu không có thì tích lũy height của các tầng liền kề. Height thiếu dùng building floorHeightMeters, gắn estimated. Cao độ âm hợp lệ. Height phải >0; cảnh báo nếu cao độ explicit mâu thuẫn với height hoặc thứ tự tầng. Không tự sửa silently.
- `buildFloorElevationPlan` phải trả physical elevation thực bất kể single/multi view. Display elevation tính riêng để xem một tầng, cutaway, explode. Giữ legacy visual mode nếu cần nhưng mặc định 3D kỹ thuật chọn cao độ vật lý. Tất cả metadata `scanProjectFloors`, `serializeFloorContext`, 3D builder, cable route, BOM đọc chung resolver.
- Với công trình khác nhau, tuyến liên tòa chỉ có thể verified khi có mốc chung và đường đi thật; nếu thiếu, yêu cầu nhập chiều dài khảo sát hoặc để estimated/unavailable.

Fixture: F1=0m, height=4.5; F2=4.5m, height=3.2; F3=7.7m, height=3.5. Thiết bị F1 z=1m và F3 z=2m => chênh cao endpoint 8.7m. Explode 0/10/20 không đổi giá trị vật lý. Building B riêng height 3m không bị dùng 4.5m của A.

### 2.4 Schema và migration

Đề xuất nâng `CURRENT_SCHEMA_VERSION` 6→7, cập nhật `src/types/infrastructure.ts`, migration trong `projectStorage.ts`, schema pack `docs/template-schema-pack`, generator/schema check, template fixtures. Trường mới optional ở đầu vào cũ. Không thay ID, nodes, rooms, racks, assets, cable endpoints, CAD metadata/measurement annotations, settings không liên quan. Không đọc schema tương lai như schema cũ; trả lỗi có version. Preserve file gốc; import → validate → migrate copy → cảnh báo → mở. Lưu dự án mới schema7; có backup trước khi ghi, giữ recovery/revision và export JSON. Kiểm thử migration chạy hai lần kết quả nghiệp vụ như nhau.

## 3. DEV-02 – Cable Length Engine duy nhất

### 3.1 Hợp đồng dữ liệu

Tạo `src/engineering/CableLengthEngine.ts`, pure TS, không DOM/React/store. Tận dụng `computeCablePath`, `CableRoute3DProjection`, resolver và snap hiện tại. Đề xuất mở rộng CableEdge:

```ts
lengthMode?: 'auto' | 'manual' | 'legacy';
manualLengthMeters?: number;
manualLengthIncludesReserve?: boolean;
routeSegments?: PhysicalRouteSegment[];
serviceLoopMetersSource?: number;
serviceLoopMetersTarget?: number;
// slackFactor hiện có: 1.15 = 15% dự phòng; giữ tương thích
// lengthMeters hiện có: trường compatibility/cache chiều dài lắp đặt, không phải nguồn chân lý auto
```

`PhysicalRouteSegment` là đề xuất kiểu dữ liệu mới, gồm id, kind (`planar`, `riser`, `drop`, `diagonal`), start/end (`floorId`, x/y world px hoặc tọa độ reference nhất quán, elevation relative floor m), optional trayId/waypoint refs. Không nhận hai nguồn tọa độ m và px không đồng bộ. Tham chiếu tray phải kiểm tra còn tồn tại, gắn cảnh báo nếu route không đủ thông tin. Hình biểu diễn 2D có đường uốn trang trí không được tự coi là đường thi công thật.

```ts
interface CableLengthResult {
  cableId: string;
  confidence: 'verified' | 'estimated' | 'unavailable';
  source: 'physical_route' | 'canvas_estimate' | 'manual' | 'legacy';
  horizontalMeters: number | null;
  verticalMeters: number | null;
  diagonalMeters: number | null;
  routeMeters: number | null;
  serviceLoopMeters: number;
  reserveMeters: number | null;
  installedMeters: number | null;
  orderMeters: number | null;
  warnings: string[];
}
function computeCableLength(project: ProjectState, cable: CableEdge, context?: CableComputeContext): CableLengthResult;
```

Không dùng NaN, Infinity hoặc 0 giả khi unavailable. Cache `lengthMeters` phục vụ consumers cũ, nhưng consumer quan trọng phải đọc result và confidence; không lưu kết quả unavailable thành 0 một cách ngầm định. `manualLengthMeters` là chiều dài do người dùng khảo sát/nhập, không tự đổi khi kéo thiết bị, đổi scale hoặc route. UI hiển thị trạng thái manual và chênh lệch dự tính; nút “Chuyển sang tự tính” phải xác nhận. `legacy`: migration từ schema6 không thể biết chiều dài đã gồm slack/riser hay chưa, giữ nguyên số hiện có và ghi “Số liệu cũ – chưa xác minh”; không cộng tự động lần nữa. Cho chuyển từng tuyến hoặc hàng loạt sang auto có preview chênh lệch. Tuyến mới mặc định auto nếu có đường vật lý, nếu chưa có thì estimated hoặc manual.

### 3.2 Công thức và chống cộng trùng

- Đường ngang vật lý: tổng chiều dài đoạn 2D / scale; đường đứng: tổng |z2-z1| của từng đoạn đứng; đoạn chéo thật: sqrt(dx²+dy²+dz²) với tất cả đơn vị m. Các nhóm đoạn loại trừ lẫn nhau; không cộng cả độ dài chiếu ngang/đứng của đoạn chéo thêm lần nữa. Cáp qua máng: source → điểm vào máng → đường máng → riser → điểm ra máng → target, không tính đường tắt xuyên tường. Nếu chỉ có đường logic, không coi là khảo sát.
- `routeMeters = horizontal + vertical + diagonal`; `installedMeters = routeMeters + loopSource + loopTarget`; `reserveMeters = installedMeters * (slackFactor-1)`; `orderMeters = installedMeters + reserveMeters`. Default slack 1.15 giữ như source; có thể chỉnh 1.00–1.50 (0–50%) theo quy định dự án. Không cộng thêm % hao hụt BOM ngoài engine trừ khi có một khoản hao hụt mua hàng khác được ghi nhãn rõ và test riêng; mặc định không cộng trùng.
- Trường manual có gồm reserve hay không phải do người dùng chọn, mặc định nhập tổng đã khảo sát chưa gồm reserve, legacy chưa rõ thì giữ nguyên, không ước đoán. Dây chừa đầu được tính một lần. Khi route đã có drop/riser, BOM không cộng giả định drop/riser. Khi route chưa đủ, dùng assumptions BOM cũ làm fallback có cảnh báo, một nơi duy nhất.
- DAC/patch cord có quy cách mua theo dây/cỡ tiêu chuẩn; không áp mặc định cuộn cáp, drop, slack cho dây fixed-length. Giữ nghiệp vụ loại cáp hiện tại. Không tự tính vật tư không biết chiều dài. Máng cáp tính riêng theo chiều dài tim tuyến, không nhân số dây.
- Làm tròn mua hàng ở BOM theo đơn vị bán (m/cuộn/thanh/cỡ dây), tách tổng kỹ thuật và tổng đặt hàng. Ví dụ tổng 26.18 m, mua theo mét nguyên → 27 m, không sửa số gốc.

Fixture A: đường ngang 12+6=18m; đứng 3.8m; chừa 1m mỗi đầu; slack 1.10. Route=21.8, installed=23.8, reserve=2.38, order=26.18. Fixture B: đường thẳng 3–4m =5m; không slack, không drop. Fixture C: cáp 0.42m giữ 0.42m. Fixture D: đoạn chéo 3D (3,4,12)=13m, không cộng 5+12 nếu là diagonal. Fixture E: z endpoint 8.7m ở phần tầng; nếu đường đi vòng đứng lên rồi xuống phải dùng từng segment, không chỉ chênh endpoint. Fixture F: manual 25.35m không đổi khi node move. Fixture G: topology chưa gán route không được verified. Fixture H: BOM không cộng thêm rise/slack đã được tính.

### 3.3 Chuyển toàn bộ consumer

- `useNodesSlice`: tạo project snapshot mới có nextNodes trước khi tính. Cache theo id/geometry revision; chỉ recalc cáp liên quan khi drag commit, live preview có throttle. Move/resize/rotate endpoint, port thay đổi, đổi floor/asset/rack mapping, xóa node phải invalidate đúng dependencies.
- `useCablesSlice`: thêm/sửa, waypoints, route, slack, reconnect, auto-route. `useProjectSettingsSlice`: hiệu chuẩn, scale; thêm invalidate khi height/tầng/tray/độ cao node đổi. Undo/redo phục hồi dữ liệu và recompute đồng nhất.
- `CableInspector`: hiển thị “Tự tính / Nhập khảo sát / Dữ liệu cũ”, route, ngang, đứng, chừa, dự phòng, đặt hàng, confidence. Bỏ nút “đồng bộ BOM” vì engine tự đồng bộ; giữ nút chuyển legacy/manual. Không dùng `parseFloat(...) || 1` cho input, báo lỗi inline.
- `bomAggregator`, `excelService`, `bomCsvExporter`, `pdfExporter`, `svgExport`, `htmlViewerExporter`, `engineeringValidator`, `CableMaterialSummaryPanel`, 3D tooltip, template/importer và compute workers: dùng cùng result. Phân biệt installed/order trong label, cột báo cáo, chi phí; số liệu legacy tách riêng. Không dựa vào visual cable bundling để tính chiều dài thật.
- Giữ wrapper cũ nếu test/importer cần nhưng chuyển về engine hoặc đánh dấu deprecated; không để hai thuật toán chạy song song cho nghiệp vụ chính.

## 4. DEV-03 – UX ưu tiên người dùng phổ thông

Source đã có `experienceMode: basic | advanced` nhưng default advanced. Không làm UI mới hoàn toàn. Sửa `DEFAULT_CANVAS_SETTINGS`, `QuickAccessBar.tsx`, `CanvasToolRail.tsx`, `PropertiesPanel.tsx`, `DeviceNodeInspector.tsx`, `DesignCanvas.tsx` và các modal hiện có. Dự án mới default basic; người dùng cũ giữ lựa chọn đã lưu, có banner một lần giới thiệu chế độ đơn giản. Chuyển mode không đổi dữ liệu.

### 4.1 Bố cục

```
[Tên dự án ▼] [Lưu] [Hoàn tác] [Làm lại]         [Xuất bản vẽ]
[Chọn] [Thiết bị] [Phòng/Tường] [Nối dây] [Đo/Kích thước] [⋯]
┌ Thư viện ──────┬── Tầng ▼  |  2D / 3D ───────┬─ Thuộc tính ─┐
│ Tìm thiết bị   │                            │ Tên, vị trí  │
│ Gần đây        │       KHUNG BẢN VẼ         │ Kích thước   │
│ Router, Switch │                            │ Cao độ, khóa │
│ AP, Camera ... │                            │ Mở rộng ▼    │
└────────────────┴────────────────────────────┴──────────────┘
[Đã lưu] [Tỷ lệ: ước tính/đã xác minh] [Lưới: 0.5 m] [Snap] [Zoom]
```

- Thanh trên ít nút, icon + tên tiếng Việt. Nút xuất HTML nổi bật. Menu `⋯` chứa CAD chuyên sâu, VLAN/Subnet, phân tích điện, quản lý layer đầy đủ, admin và API. Không xóa các chế độ rack/topology/CAD hiện có.
- Library nhóm thiết bị, tìm theo tên tiếng Việt/Anh, gần đây, yêu thích, kéo thả hoặc click đặt. Panel trái có thể thu gọn. Panel phải context-aware: không chọn → settings/tầng; chọn phòng → kích thước; chọn node → thông tin/vị trí; chọn cáp → kiểu cáp/chiều dài. Advanced fields dùng accordion.
- 2D/3D là nút rõ ràng, không reset viewport bất ngờ. Floor selector cố định. Status bar báo trạng thái lưu, tỷ lệ, lưới, snap; cảnh báo có giải thích và nút sửa.
- Desktop 1280×720 và 1920×1080: canvas ưu tiên không gian; màn hình nhỏ: panel drawer, không chồng lên nhau; mobile hỗ trợ xem, pan/zoom, sửa số cơ bản, không bắt buộc toàn bộ CAD nâng cao. Keyboard focus, aria-label, tooltip, contrast, click target đủ lớn.

### 4.2 Luồng thao tác

1. Dự án mới: chọn “Mặt bằng đúng kích thước”, “Sơ đồ logic” hoặc “Từ mẫu” → tên, số tầng, kích thước/chiều cao → tạo. Dùng `BuildingGeneratorModal`, `QuickTemplateModal`, `TemplateGalleryModal`; không hỏi thông tin kỹ thuật chưa cần.
2. Thêm phòng: click kéo hoặc nhập kích thước; thêm node: click/kéo đặt; nối dây: chọn nguồn→đích→port (nếu nhiều)→loại cáp/đường đi, tự mặc định hợp lý; ESC hủy mọi bước chưa commit.
3. Double click phòng/node/cáp mở đúng inspector, cho sửa tên/kích thước. Không mở modal chặn canvas nếu chỉnh số đơn giản. Right click chứa đổi tên, nhân bản, khóa, xóa. Multi-select và căn chỉnh.
4. Chọn tầng, “Nhân bản tầng” có tùy chọn phòng, máng, thiết bị, cáp nội tầng. Sinh ID mới và remap references/ports/cables; không copy cáp xuyên tầng tự động nếu không có đích, hiện preview. Một transaction undo.
5. Phím: V chọn, M đo, Esc hủy, Delete xóa, Ctrl/Cmd+Z undo, redo theo shortcut hiện có, Ctrl/Cmd+D nhân bản nếu không xung đột. Đối chiếu `ShortcutSettingsModal`, không chặn nhập text, không hijack browser save/print ngoài ngữ cảnh canvas. Hiển thị shortcut cạnh tooltip.
6. Xuất HTML: một nút mở lựa chọn “2D + 3D” mặc định, tầng, chủ đề 3D, tên file. Preview dung lượng/cảnh báo scale; lưu nhớ lựa chọn. Không hỏi 5–6 bước. Hiển thị tiến trình và hủy nếu render dài, không làm mất dự án.

Nghiệm thu UX với ít nhất 3 người kỹ thuật chưa dùng phần mềm: tạo 1 phòng 12×8m, đặt switch/AP, nối 1 dây, sửa kích thước, xuất HTML không cần tài liệu. Mục tiêu hoàn thành trong 5 phút/người, không nhầm giữa đo và sửa hình. Ghi lỗi quan sát, không tự nhận đạt nếu chưa thử.

## 5. DEV-04 – Vẽ theo số đo chính xác

### 5.1 Công cụ mới hoặc nâng cấp

- “Vẽ phòng”: nhập dài/rộng/chiều cao (nếu cần 3D), chọn vị trí neo, tạo hình world px bằng scale. Với phòng cũ, sửa width/height qua `LegendRoomInspector`, giữ góc neo được chọn mặc định trái-trên. Nếu có thiết bị trong phòng, mặc định giữ vị trí vật lý, cảnh báo nằm ngoài sau resize; không scale node một cách âm thầm. Chiều cao phòng có thể optional riêng, không nhầm với chiều cao tầng.
- “Vẽ tường/máng cáp”: click điểm bắt đầu → nhập chiều dài và góc hoặc kéo → Enter commit; thêm đoạn kế tiếp, ESC hủy draft. Tái sử dụng công cụ CAD/shape/tray hiện có. Không tạo object loại tường mới nếu renderer hiện tại chưa hỗ trợ; dùng model sẵn có hoặc triển khai đồng bộ 2D/3D/export/migration.
- “Đo”: mode distance, polyline, area, angle, x/y delta, dimension giữ hiện tại. Hiển thị label đơn vị và trust. Lưu annotation độc lập; khi gắn kích thước vào hình, phải lưu reference object/edge, không chỉ snapshot hai điểm.
- “Sửa kích thước”: phân biệt annotation (chỉ ghi chú) với linked dimension (thay hình). Double click annotation tự do chỉ sửa nhãn/đơn vị; muốn sửa hình phải liên kết đối tượng hoặc chọn cạnh. Linked dimension phòng/đoạn cáp/máng hỗ trợ giá trị mới, neo cố định A hoặc B, xem preview, validate, commit. Nếu constraint xung đột, báo lỗi, không bóp méo hình. Không biến việc sửa số hiển thị thành ghi đè phép đo.
- “Vị trí chính xác”: inspector X/Y (tính từ gốc mặt bằng có hiển thị), Z = độ cao lắp đặt so với sàn (`customData.elevationZ`); áp dụng cho node vật lý. Tách kích thước icon trên topology với kích thước thật của thiết bị/rack. Hỗ trợ căn trái/phải/trên/dưới, phân bố đều khoảng cách, khóa vị trí; giữ snap không ghi đè số đã nhập.

### 5.2 Snap và nhập số

Dùng `MeasurementSnap.ts`, `src/cad/geometry/CADSnap.ts`, `snapGuides.ts`. Tạo adapter dùng chung `GeometryConstraintEngine.ts` nếu cần. Bắt endpoint, port, corner, intersection, midpoint, grid; ưu tiên cổng khi nối dây, endpoint/corner trước lưới. Tolerance mặc định 12 screen px đổi sang world theo zoom; khi nhiều ứng viên có thứ tự ổn định. Marker rõ ràng và tên snap. Snap lưới 0.01/0.05/0.1/0.5/1m; giá trị lưu px tương ứng, có tùy chọn tắt nhanh. Không nhầm gridSize legacy px với m; giữ tương thích. Ortho 0/90°, angle step 15/30/45/90; Shift có thể khóa hướng nếu không xung đột. Khi nhập số, giá trị số ưu tiên hơn snap lưới; không snap lần nữa lúc commit. Một action có preview và một history commit; Esc không tạo lịch sử. Không thay đổi đối tượng/layer bị khóa.

Test: tạo room 12×8 tại scale30 → width360/height240 px, area96m²; scale60 tương ứng720/480 nếu dựng mới, không phải tự đổi phòng cũ; tường 3.25m góc90° chính xác; zoom 25/100/400% không đổi kết quả; nhập 0.01m không mất do pixel rounding; undo/redo, annotation update sau resize, snap port và khóa object.

## 6. DEV-05 – Shared HTML Export Engine

### 6.1 Giữ luồng hiện tại, tách lớp portable

`ExportService.generateHtmlViewerString()` hiện gọi `generateStandaloneViewerHtmlAsync()` rồi `injectFloorNavigationIntoHtml()`. Đây là parity path cần giữ. Không viết exporter thứ hai. Tách pure `scanProjectFloors`, `serializeFloorContext`, `injectFloorNavigationIntoHtml` và helper khỏi exportService có chức năng browser download/capture; xóa vòng phụ thuộc htmlViewerExporter ↔ exportService (hiện exporter import scan/serialize từ service). Đề xuất `src/services/export/htmlExportCore.ts`, `htmlFloorContext.ts`, `runtimeProvider.ts`; re-export chữ ký cũ để không phá consumers.

```ts
interface ViewerRuntimeProvider { get3DRuntime(): Promise<string> }
interface HtmlExportRequestOptions {
  contentScope: '2d' | '3d' | 'both';
  floorScope: 'all' | 'active' | string;
  background3D: 'light' | 'dark';
}
async function renderProjectHtml(project: ProjectState, opts: HtmlExportRequestOptions,
  deps: { runtimeProvider?: ViewerRuntimeProvider }): Promise<string>;
```

Core nhận snapshot đã validate/migrate/normalize; không đọc `window`, `document`, `localStorage`, `indexedDB`, `process.cwd()`, không telemetry, không fetch do input tùy ý. Browser wrapper tạo Blob/download, tracker hiện tại giữ tại wrapper. Server handler chỉ trả response. Runtime provider được chọn ngoài core. `viewer3DRuntimeJs` là option nội bộ tin cậy, không cho client API cung cấp.

- `2d`: không gọi runtime provider, không chèn Three.js hay init3D.
- `both`: sinh một file có tab 2D/3D; ưu tiên mở 2D nhanh, chỉ khởi tạo WebGL khi người dùng chọn 3D. Nếu muốn giữ lựa chọn mở 3D như bản cũ, thêm option nội bộ và áp giống nhau cho UI/API.
- `3d`: không tạo hàng loạt 2D SVG không cần; nếu giữ fallback 2D tĩnh khi WebGL lỗi, ghi rõ trong tùy chọn và chỉ tạo một preview tối thiểu. Chế độ both luôn fallback 2D.
- Giữ tên dự án, logo, tầng, layer, thiết bị, port, cáp, zoom/pan/fit, 3D orbit, camera presets, explode, bảng thiết bị/BOM, dark/light hiện tại. Hiển thị số đo/độ tin cậy từ cùng engine. Bổ sung `measurements` vào payload nếu viewer cần; render các annotation đã lưu, không lộ draft.
- Kiểm tra underlay CAD/ảnh: JSON thông thường có thể không chứa đủ tài nguyên bên ngoài hoặc `.zip` dự án. API chỉ cam kết parity với cùng JSON và cùng tùy chọn nhập/export; nếu thiếu asset, trả warning rõ ràng và hiển thị placeholder an toàn, không tự fetch URL. Không quảng cáo mọi CAD/ảnh đều embed sẵn nếu source JSON không có dữ liệu. Dữ liệu ảnh local hợp lệ và giới hạn kích thước có thể embed offline; loại bỏ external resources theo policy thống nhất UI/API.

### 6.2 Scope và giảm dung lượng

Quyết định P0 để giữ nghiệp vụ hiện có: `floor=all|active|id` chọn tầng mở mặc định, **không phải cơ chế phân quyền/ẩn dữ liệu**. Bản HTML hiện nhúng toàn bộ project và các tầng, nên không dùng floor scope làm bảo mật. Nếu khách hàng cần chỉ gửi một tầng, thêm tính năng export subset riêng P1 với allowlist đối tượng, asset/port/cable cross-floor policy, loại bỏ dữ liệu tầng khác thực sự khỏi payload và SVG/BOM; test không rò rỉ. UI/API ghi rõ “Tầng mở mặc định”.

Tối ưu P1: 2D templates không sao chép SVG đầu tiên vừa inline vừa template nếu có thể clone template; không sinh mode không có dữ liệu. Dedupe ảnh/asset, reuse symbols; cân nhắc render SVG theo tầng từ data khi click nhưng phải giữ SVG parity, offline, CSP, perf. Không bỏ tầng trong mode all chỉ để giảm file. Tránh đóng gói CDN/fonts/remote images; font fallback hệ thống. Đảm bảo CSS/JS inline hợp lệ, `safeEmbedJson` dùng cho mọi dữ liệu JSON. Không dùng `eval` với input.

### 6.3 Runtime provider và build

- Browser: tận dụng `viewer3dRuntimeBundle.ts` hash asset + fallback, cache Promise thành công, reset cache khi fail; fallback cả network exception, không chỉ HTTP lỗi.
- Vercel/Express: provider Node đọc asset đã đóng gói `public/assets/viewer-3d-runtime.js` (hoặc build artifact cố định), kiểm tra marker `HachihiViewer3D` và metadata/version tương ứng. Không giả định file nằm trên disk nếu deploy chưa include.
- Cloudflare Workers: `env.ASSETS.fetch(new Request(new URL('/assets/viewer-3d-runtime.js', request.url)))`; đường dẫn do code quyết định, không từ JSON. Kiểm tra status/content-type/marker, tránh SPA fallback HTML 200. Pages adapter kiểm tra binding thực tế trên deploy. Nếu không có binding phù hợp, dùng bundle runtime string được build trước làm fallback có kiểm soát; không dùng `node:fs` trong core Worker. Chỉ chọn một phương án phù hợp bundle size sau khi đo.
- Build tạo viewer runtime + metadata trước API/Worker nếu cần embed. Sửa `scripts/build-vercel-api.ts`, `scripts/build-cloudflare-worker.ts` nếu cần và `package.json` prebuild. Thêm API route bundle vào `vercel.json` includeFiles. Kiểm thử stale runtime hash, asset missing, fallback, cold/warm start. Không thay CDN cache toàn ứng dụng.

## 7. DEV-06 – API JSON → một file HTML

### 7.1 Endpoint, hợp đồng

Domain là domain thực tế deploy; ví dụ dưới dùng `https://<YOUR-DOMAIN>` placeholder. API key là server secret. Không yêu cầu client upload lên Drive hoặc thao tác web trước. Dùng body JSON thuần của export hiện tại (`ProjectState`, schema6 hoặc 7), không wrapper bắt buộc. Không hỗ trợ ZIP/multipart ở P0, có thể thêm sau.

| Method | Path | Mục đích |
|---|---|---|
| POST | `/api/v1/export/html` | Xuất HTML đồng bộ |
| POST | `/api/v1/project/validate` | Validate và trả warnings/stats, không render |
| GET | `/api/v1/schema` | JSON Schema hiện hành (P1, key hoặc public theo policy) |
| GET | `/api/v1/export/options` | Tuỳ chọn/giới hạn hiện hành (P1) |
| GET | `/api/health` | Giữ health hiện tại, không lộ key |

Query: `scope=both|2d|3d` default both; `floor=all|active|<floorId>` default all; `theme=light|dark` default light, map `background3D` (không hứa đổi toàn bộ theme 2D hiện tại); `filename` optional, sanitize, bắt buộc .html, không path separator/control chars. Unknown query hoặc enum sai → 400; floor ID không tồn tại → 422, không âm thầm fallback all. Nếu single floor, vẫn hoạt động. Tên Unicode dùng `filename` ASCII fallback + `filename*=UTF-8''...` an toàn theo RFC.

```bash
curl --fail-with-body -X POST 'https://<YOUR-DOMAIN>/api/v1/export/html?scope=both&floor=all&theme=light' \
  -H 'Authorization: Bearer YOUR_API_KEY' \
  -H 'Content-Type: application/json' \
  --data-binary '@project.json' \
  --output 'project_viewer.html'
```

Ví dụ Python khuyến nghị (không ghi đè file khi lỗi):

```python
import os
from pathlib import Path
import requests
base = os.environ['DESIGNER_BASE_URL'].rstrip('/')
key = os.environ['DESIGNER_EXPORT_API_KEY']
with open('project.json', 'rb') as source:
    response = requests.post(base + '/api/v1/export/html',
        params={'scope': 'both', 'floor': 'all', 'theme': 'light'},
        headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'},
        data=source, timeout=(10, 90))
response.raise_for_status()
if not response.headers.get('Content-Type', '').lower().startswith('text/html'):
    raise RuntimeError('API không trả HTML')
Path('project_viewer.html').write_bytes(response.content)
```

HTTP success: `200`, `Content-Type: text/html; charset=utf-8`, `Content-Disposition: attachment; filename="project_viewer.html"`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Request-Id`, `X-Export-Warnings-Count` (chỉ count, không nhét nội dung nhạy cảm vào headers). Không bọc HTML vào JSON/base64. Không trả redirect hoặc trang SPA. Validate endpoint trả `{"success":true,"schemaVersion":7,"stats":{"nodes":12,"cables":8,"floors":2},"warnings":[],"requestId":"..."}`. Warnings xuất vào HTML dưới dạng escaped text và validate response; client không cần đọc log nội bộ.

Lỗi JSON nhất quán: `{"success":false,"error":{"code":"INVALID_PROJECT","message":"Tuyến cáp tham chiếu node không tồn tại","details":[{"path":"cables[0].targetNodeId","code":"MISSING_NODE"}],"requestId":"..."}}`. Không stack trace, raw payload, secrets. Chi tiết giới hạn số lượng và độ dài.

| Status | Code | Khi nào |
|---|---|---|
| 400 | INVALID_JSON / INVALID_OPTIONS | Cú pháp JSON hoặc query sai |
| 401 | UNAUTHORIZED | Thiếu/sai token |
| 403 | FORBIDDEN | Client không được phép nếu có ACL |
| 405 | METHOD_NOT_ALLOWED | Sai method, Allow header |
| 413 | PAYLOAD_TOO_LARGE | Request vượt byte cap |
| 415 | UNSUPPORTED_MEDIA_TYPE | Không phải application/json |
| 422 | INVALID_PROJECT / UNSUPPORTED_SCHEMA / EXPORT_TOO_LARGE | Dữ liệu không hợp lệ, output vượt giới hạn |
| 429 | RATE_LIMITED | Có cơ chế quota thực thi, kèm Retry-After |
| 500 | EXPORT_FAILED | Lỗi không dự kiến |
| 503 | RUNTIME_UNAVAILABLE / SERVICE_BUSY | Runtime thiếu, quá tải hoặc deadline có thể kiểm soát |

### 7.2 Validation và pipeline

1. Xác thực method/path/content-type và key trước render, không parse payload lớn trước auth nếu adapter cho phép. Request ID sinh server. Giới hạn byte bằng Content-Length nếu có và đọc stream có cap cả khi header không có/sai. P0 chỉ body UTF-8 JSON. Reject content encoding không hỗ trợ. Cap trước parse, kiểm tra trên byte thực, không string.length.
2. Parse, kiểm tra object shape, schema version, giới hạn collection và field lengths, ID unique kể cả map key vs id; kiểm tra raw duplicate ID/ref/toạ độ trước migration để tránh normalize che lỗi. Không cho prototype-pollution keys (`__proto__`, `constructor`, `prototype`) trong object maps không tin cậy. Không merge raw object vào env/options.
3. Dùng `migrateAndValidateProject`, tách logic relational integrity trong `src/server/admin/templateValidation.ts` sang module portable dùng chung với admin; giữ policy admin không đổi. Tận dụng strict validator nhưng không cho nó âm thầm bỏ node/cable hỏng. Kiểm tra after migration: buildings/floors/rooms/racks/assets/nodes/ports/cables/trays, khóa references, geometry hữu hạn, sizes >0 theo type, scale, mode, route complexity. Nếu source legacy có field optional thiếu hợp lệ thì migration + warnings; không tự tạo kết nối mạng không có thật.
4. Normalize snapshot bằng cùng pipeline UI import; recalc auto cable và floor metadata; không ghi đè manual/legacy. Trả 422 nếu cấu trúc sai, warnings cho dữ liệu ước tính hợp lệ. Không cho input tùy chỉnh runtime/script/template HTML. Resolve export options vào internal type.
5. Gọi `renderProjectHtml` với trusted provider theo adapter. Chặn output quá lớn; không trả file HTML bị cắt. Có deadline/checkpoint giữa vòng lặp render. Abort signal có ích với I/O nhưng không bảo đảm ngắt CPU sync; đo tải và giới hạn complexity. Tính size UTF-8. Trả attachment + no-store, log metadata không nhạy cảm.

Giới hạn khởi đầu đề xuất để chạy chi phí thấp: 2 MiB input (mức bảo thủ, có thể điều chỉnh theo platform sau khi test); 1.000 nodes, 1.000 assets, 2.000 cables, 20 floors, 100 điểm route mỗi tuyến, 10.000 điểm tray/measure tổng mỗi dự án, 2.000 chars text thường, 20 MiB output ở môi trường cho phép. Giới hạn response **thực tế riêng từng adapter** có thể thấp hơn; công bố limit từ options, cấu hình env, test đúng platform; không hứa 20 MiB trên Vercel/Worker khi chưa xác minh. API không được nới cap hiện có trong `security.ts` (5k nodes/assets, 10k cables). Limit quá thấp so với fixture thực tế thì đo và điều chỉnh, không cắt dữ liệu. Nếu vượt khả năng serverless, phase sau tạo export job/object storage theo consent; không bắt buộc cho V4 P0.

### 7.3 Adapter và deployment

Tạo `src/server/export/htmlExportHandler.ts`, `exportRequestValidation.ts`, `exportSecurity.ts`, `exportConfig.ts`, `exportTypes.ts`, `projectValidationCore.ts` hoặc đặt tại module thích hợp. Một handler logic dùng chung Web Request/Response hoặc DTO portable; adapter Node chuyển request/response, đảm bảo không parse khác nhau.

- **Express**: route `/api/v1/export/html`, `/api/v1/project/validate` trước global `express.json({limit:'512kb'})`; dùng bounded raw parser riêng theo cap, auth và error handler JSON đúng status. Không parse body hai lần. Giữ route admin/track hiện tại.
- **Cloudflare Worker**: thêm routes trong `src/server/cloudflare/worker.ts` trước fallback 404 API. Mở rộng `CloudflareWorkerEnv`, đọc secret `rawEnv.DESIGNER_EXPORT_API_KEY`, trusted ASSETS provider. Worker/Pages không cần Puppeteer. Pages `functions/api/[[path]].ts` tái sử dụng handler; test environment binding riêng. Không route API sang SPA. `ctx.waitUntil` chỉ cho audit tùy chọn, không dùng để trì hoãn render trả HTML.
- **Vercel**: thêm `src/server/vercel/exportHtml.ts` và `validateProject.ts`; entry `api/v1/export/html.js`, `api/v1/project/validate.js` trong `scripts/build-vercel-api.ts`. Config body parser/response phù hợp runtime; giới hạn byte trước parse khi có thể. `vercel.json` include runtime asset cho export function; route không bị SPA rewrite. Nếu nền tảng tự reject body trước handler thì tài liệu ghi status và cap thực tế. Không commit key vào generated code.
- `.env.example` chỉ placeholders, cập nhật README/deploy docs cho tất cả nền tảng. Env: `DESIGNER_EXPORT_ENABLED=true`, `DESIGNER_EXPORT_API_KEY`, `DESIGNER_EXPORT_MAX_INPUT_BYTES`, `DESIGNER_EXPORT_MAX_OUTPUT_BYTES`, `DESIGNER_EXPORT_ALLOWED_ORIGINS` (nếu có CORS), tùy chọn rate limit. Không cấu hình key qua `VITE_*` hoặc localStorage. Nếu thiếu key/disabled, fail closed (503 hoặc 404 theo policy thống nhất), không mở public.

## 8. DEV-07 – Bảo mật và trang Tích hợp API

### 8.1 Security

- Xác thực Bearer token server-side, compare an toàn, token random mạnh, cho rotate. Không reuse admin password hoặc Gemini key. Không cho key trên query. API dùng HTTPS khi public. Local dev chỉ secret test. CORS mặc định same-origin/no permissive wildcard; server-to-server không cần CORS. Nếu bật browser cross-origin, whitelist origin, OPTIONS đúng headers, không coi CORS là auth.
- Rate limit đề xuất 10 request/phút/key, concurrency 2/key, burst test. Counter in-memory chỉ bảo vệ từng instance, không tuyên bố quota toàn hệ thống; triển khai limiter gateway/atomic shared store nếu cần global. Nếu chưa có shared store, áp request complexity cap và rate limit theo khả năng platform, ghi rõ trong docs. Không đưa database mới vào core export chỉ để lấy số thứ tự.
- XSS: audit mọi interpolation `escapeHtml`, `escapeXml`, `safeEmbedJson`, text/attribute/URL/JS contexts. Dùng textContent thay innerHTML khi hiển thị input, không tạo inline event từ JSON. Test `</script><script>...`, `onerror`, SVG foreignObject, CSS/url injection, data SVG chứa script, newline filename, URL `javascript:`, các key prototype. Chỉ cho ảnh MIME an toàn, giới hạn decode, không cho external URL auto-fetch. Raw SVG/CAD phải được sanitize hoặc chuyển sang hình học tin cậy; không thực thi nội dung nhập.
- Offline HTML có JS tin cậy của exporter và runtime. CSP meta giới hạn phù hợp (ví dụ `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'`; kiểm thử thực tế runtime và nếu được dùng hash script tốt hơn). Inline JS không phải lý do bỏ escape. Không nới CSP toàn web để mở viewer. API luôn attachment; cấm iframe unsafe theo policy headers. Không external request trong file offline.
- Không log raw JSON, sơ đồ IP, hostnames, API key, ảnh hoặc HTML. Metadata đủ: requestId, thời gian, source client label, count, input/output bytes, duration, status/errorCode, warnings count; tên dự án optional và sanitize. Không public cache, PWA service worker không cache API response. File HTML chứa thông tin mạng, nhắc người xuất kiểm tra trước chia sẻ; floor scope không redaction.

### 8.2 UI “Tích hợp API”

Đặt menu quản trị/settings, không làm rối thanh vẽ. Màn hình gồm endpoint thật theo origin, trạng thái enabled/configured (không lộ secret), hướng dẫn đặt env, danh sách options, ví dụ curl/Python, nút copy. Khu “Kiểm thử”: chọn `.json` hoặc dùng dự án đang mở (hỏi xác nhận gửi), nhập key tạm thời/password field chỉ trong memory hoặc dùng admin session với endpoint proxy xác thực rõ, không đọc key server vào client. Chọn 2D/3D/both, tầng mở mặc định, theme 3D. Nút Kiểm tra JSON → warnings/stats; nút “Gọi API và tải HTML” → POST thật, kiểm tra status/type, tải Blob, hiển thị size/duration/requestId. Sai key/size/validation hiển thị đúng message, không tải JSON lỗi dưới tên HTML. Có cancel request, reset khi đóng modal, không ghi token vào logs/history/clipboard trừ thao tác copy do người dùng chủ động.

## 9. DEV-08 – Hiệu năng và offline

- Index nodes/cables by id, adjacency theo node/tray/floor; compute chỉ dependency bị đổi, tránh mỗi frame quét toàn dự án. Memo theo project revision hoặc per-entity version; invalidation rõ ràng khi scale/route/height/slack đổi. Dùng existing `cableRender.worker.ts`, `infrastructureCompute.worker.ts`, CAD worker; không tạo Web Worker trong server core. Trong drag preview throttle bằng animation frame, commit cuối cập nhật BOM. Debounce autosave, không serialize toàn bộ ở mỗi pointermove. Giữ recovery/undo hiện có.
- 3D lazy init, dispose geometry/material/textures/event handlers khi đóng, reuse mesh/material nếu phù hợp; không cập nhật tất cả tầng không cần. Kiểm thử context loss, WebGL unavailable. Tách visual explode khỏi physical. Dùng 2D fallback thông báo rõ.
- HTML generation: giới hạn số mode/tầng/points, tránh dữ liệu trùng, không mở browser trên server. Dùng cache runtime, không cache dự án nhạy cảm. Lazy mount SVG/template, kiểm thử memory và thời gian chuyển tầng.
- Fixtures: small 30 nodes/40 cables/2 floors; medium 300/600/5; large 1000/2000/20 (nếu cap deployment cho phép); thêm CAD/ảnh hợp lệ. Máy benchmark đề xuất i5/RAM8GB/Chrome hiện hành, ghi model/OS/commit. Mục tiêu medium drag 45 FPS, p95 export medium ≤5s ở local/warm nếu đạt, API p95 đo riêng mỗi platform, large không crash, không mất data; mục tiêu UI HTML mở offline medium ≤5s tới 2D usable. Đo thật, ghi p50/p95, bytes, memory; không đổi thành cam kết SLA chưa đo. So sánh V3.1.1 và V4 cùng fixture; tối ưu khi regression.
- Offline test mở `file://` HTML tải về trong browser context mới, chặn mọi HTTP(S), kiểm tra 2D/3D, đổi tầng, orbit, BOM và nhãn. Không dựa vào SW cache của webapp. Check network request count = 0 từ viewer (ngoại trừ file local). Test WebGL fallback trên browser không hỗ trợ.

## 10. DEV-09 – Audit Sheets/Drive (tùy chọn, không chặn export)

Không là dependency P0. Nếu triển khai: tận dụng Apps Script hiện có hoặc endpoint riêng authenticated bằng secret; `EXPORT_AUDIT_ENABLED=false`, `EXPORT_ARCHIVE_PROJECT=false`, `EXPORT_ARCHIVE_HTML=false` mặc định. Quyền Drive private theo cấu hình, không “anyone with link”. Khi bật archive có consent/chính sách retention, thư mục theo ngày/requestId, tên an toàn. Sheet cột requestId, UTC + local timestamp, client, node/cable/floor counts, bytes, duration, status, errorCode, optional tên dự án/link JSON/link HTML. Không lưu key/raw JSON trong Sheet. Chống formula injection với text bắt đầu `= + - @`. Idempotency requestId để retry audit không tạo duplicate, retry giới hạn, log thất bại không nhạy cảm. Worker `waitUntil` nếu phù hợp giới hạn, Node/Vercel dùng cơ chế post-response được nền tảng hỗ trợ hoặc queue thực sự; không hứa chạy Promise sau response chắc chắn. Audit thất bại không làm response HTML thành lỗi; nếu archive bắt buộc theo nghiệp vụ sau này cần API job riêng. Không upload bất kỳ file nào mặc định.

## 11. Bộ test và tiêu chí nghiệm thu P0

Mở rộng `src/utils/__tests__/runTests.ts` và các suite `cableRoutingAndSpatial.test.ts`, `engineeringSyncParity.test.ts`, `exportersAnd3D.test.ts`, `storageSecurityAndPolicy.test.ts`, `bomExcelAndTemplates.test.ts`, `src/engineering/__tests__/MeasurementEngine.test.ts`, `MeasurementCalibration.test.ts`, `e2e/smoke.spec.ts`. Thêm `CableLengthEngine.test.ts`, `FloorElevationResolver.test.ts`, `htmlExportApi.test.ts` và Playwright viewer parity. Dùng JSON mẫu hiện có ở `docs/template-schema-pack/examples/project.json`, `public/templates/**/project.json` cùng fixture mới. Không sửa test cũ để hợp thức hóa lỗi, chỉ cập nhật assertion khi semantics mới được ghi rõ.

| ID | Kịch bản | Kết quả bắt buộc |
|---|---|---|
| T01 | Import schema6 và legacy fixture | Không mất đối tượng; chiều dài cũ được bảo toàn, có warning legacy |
| T02 | Export/import schema7, undo/redo | Dữ liệu tương đương, ID không đổi |
| T03 | Room 12×8, unit/zoom/pan | 96m², số đo không đổi |
| T04 | Hiệu chuẩn 360px =12m | 30px/m, trạng thái verified đúng ngữ cảnh |
| T05 | 0m, NaN, A=B, angle/area calibration | Reject, state không đổi |
| T06 | Tỷ lệ fallback, topology logic | Không gắn verified sai |
| T07 | Nhập 3.25m, snap, dimension linked | Hình đúng 1mm tolerance, undo một bước |
| T08 | Tầng cao khác nhau, basement, 2 building | Cao độ vật lý đúng, explode không đổi |
| T09 | Cáp fixture 26.18m order | Không làm tròn giữa chừng, BOM/UI khớp |
| T10 | Cáp 0.42m, curve/diagonal | Không min1m; tính theo route thật hoặc ghi estimate |
| T11 | Di chuyển/đổi tầng/scale/tray/slack | Auto recalc; manual/legacy không tự ghi đè |
| T12 | BOM Excel/PDF/HTML/3D | Cùng installed/order và warning, không cộng trùng |
| T13 | API POST JSON hiện có scope both | HTTP 200 một HTML, không headless |
| T14 | UI import cùng JSON và xuất cùng options | HTML semantic parity với API |
| T15 | Scope 2d runtime provider lỗi | Vẫn xuất thành công, không tải runtime |
| T16 | Scope both runtime thiếu | 503 JSON; không trả file 3D hỏng |
| T17 | Offline file://, đổi tầng/3D/BOM | Hoạt động, không request Internet |
| T18 | WebGL unavailable | Both chuyển 2D, cảnh báo rõ |
| T19 | Key sai/thiếu, sai method/type | 401/405/415, không render |
| T20 | JSON malformed, byte cap, floor sai | 400/413/422 tương ứng |
| T21 | Trùng ID, orphan cable, NaN/1e309 | Reject 422 trước khi render |
| T22 | XSS/SVG/data URL/prototype/filename | Không thực thi, không rò rỉ dữ liệu/key |
| T23 | Cloudflare Worker + Pages + Vercel + Express | Cùng fixture, cùng result semantics, route thật |
| T24 | File lớn, nhiều request, rate limit | Không crash; lỗi rõ; có bounded limits |
| T25 | UI Basic/Advanced và các tính năng cũ | Không mất data/chức năng; thử người dùng |
| T26 | Audit disabled/failure | Core export vẫn thành công |
| T27 | Folder scope/floor scope | Không hứa redaction; nếu có subset phải test payload thực sự |
| T28 | Runtime hash/version/cache fail | Provider fallback hợp lệ, retry sau failure |

Parity không yêu cầu từng byte giống nhau nếu có timestamp/requestId/build metadata; so sánh project payload đã chuẩn hóa, floor metadata, node/cable counts, tọa độ, SVG mode/tầng, bảng vật tư, annotation, 3D transform và thao tác offline. Loại trừ trường nondeterministic có ghi rõ. Tạo snapshot canonical và Playwright kiểm tra DOM/console errors; không chỉ kiểm tra chuỗi chứa `HachihiViewer3D`. Đối với 3D cần kiểm tra scene thực tế và camera controls; nếu môi trường CI không có WebGL, ghi blocker và chạy smoke trên máy hỗ trợ.

## 12. Bàn giao, triển khai và rollback

- Source đầy đủ repository V4, package-lock, changelog, migration/schema docs, `.env.example` không chứa secret, README tiếng Việt. Không giao chỉ file bundle. Tạo 3 JSON fixtures có tài liệu và HTML output mẫu từ web/API.
- File hướng dẫn API có curl/Python, error codes, limits thực tế theo Cloudflare/Vercel/Express, cách rotate key, test offline. File báo cáo test có log build/lint/unit/e2e, parity, benchmark trước/sau, known issues; không đánh dấu pass nếu chưa chạy.
- CI chạy typecheck, unit, build, schema/template validation và e2e. Kiểm tra build artifact runtime tồn tại và bundle API routes. Triển khai staging Cloudflare/Vercel, test endpoint thực bằng secret test và fixture không nhạy cảm. Pages là adapter riêng phải test nếu được sử dụng. Không deploy production khi migration/parity/security fail.
- Backup JSON/revisions trước nâng cấp. Giữ V3.1.1 deployment để rollback giao diện nếu cần; dữ liệu schema7 mới có thể không đọc được trên V3, do đó giữ bản backup schema6 và không rollback bằng cách ghi đè file mới. Nếu cần down-export, làm tool riêng có cảnh báo trường mất, không tự động. API bật bằng flag, có thể tắt không ảnh hưởng editor.
- Nghiệm thu P0 khi tất cả test P0 chạy đạt, các lỗi nghiêm trọng được sửa, không có XSS/rò secret, API both mở offline thực tế và không lệch kích thước. P1/P2 chưa xong phải ghi backlog, không chặn các chức năng cốt lõi trừ khi ảnh hưởng P0.

## 13. Các quyết định không được tự thay đổi khi triển khai

1. Giữ source hiện tại; không rewrite, không AI/headless làm đường xuất chính.
2. Một engine tính chiều dài và một engine HTML; UI/API là hai adapter.
3. Không phá JSON cũ; migration additive và preserve manual/legacy.
4. Khoảng cách logic ≠ chiều dài vật lý ≠ chiều dài mua hàng; không tự chứng nhận số liệu chưa khảo sát.
5. API trả trực tiếp một `.html` có 2D+3D mặc định, không phụ thuộc Internet/Drive/database; API key chỉ server-side, archive mặc định tắt.
6. Ưu tiên UX đơn giản, advanced vẫn tồn tại; tính năng mới không làm canvas rối.
7. Nếu gặp giới hạn nền tảng, đo và báo rõ; không silently giảm dữ liệu, bỏ 3D hoặc thay response bằng trang lỗi HTML.

**Kết thúc đặc tả.**
