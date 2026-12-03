/**
 * HACHIHI Network & Electrical Designer — Google Apps Script Webhook
 *
 * Hướng dẫn cài đặt:
 * 1. Mở Google Sheet muốn lưu nhật ký -> Tiện ích mở rộng (Extensions) -> Apps Script.
 * 2. Dán toàn bộ mã này vào tệp Code.gs và lưu lại.
 * 3. Vào Cài đặt dự án (Project Settings) -> Thuộc tính tập lệnh (Script properties):
 *    - SERECT_SHEET = <chuỗi bí mật khớp với Vercel>
 *    - (Tùy chọn) SHEET_NAME = tên tab sheet nếu muốn đổi khác mặc định ('log').
 * 4. Triển khai (Deploy) -> Quản lý các mục đã triển khai -> Chỉnh sửa -> Phiên bản mới:
 *    - Thực thi dưới dạng (Execute as): Tôi (Me)
 *    - Người có quyền truy cập (Who has access): Bất kỳ ai (Anyone)
 */

var DEFAULT_SHEET_NAME = 'log';

var SHEET_HEADERS = [
  'time',
  'ip',
  'Quốc gia',
  'Thành Phố',
  'VisitID',
  'SessionID',
  'Action',
  'detail',
  'device',
  'language',
  'resolution'
];

var ALLOWED_ACTIONS = {
  visit: true,
  template: true,
  save: true,
  export: true
};

function timingSafeEqual_(a, b) {
  var strA = String(a || '');
  var strB = String(b || '');
  if (!strA || !strB) return false;
  var maxLen = Math.max(strA.length, strB.length);
  var diff = strA.length ^ strB.length;
  for (var i = 0; i < maxLen; i++) {
    var codeA = i < strA.length ? strA.charCodeAt(i) : 0;
    var codeB = i < strB.length ? strB.charCodeAt(i) : 0;
    diff |= codeA ^ codeB;
  }
  return diff === 0;
}

function sanitizeCell_(value, maxLen) {
  var str = value === null || value === undefined ? '' : String(value);
  str = str.replace(/[\r\n\0]+/g, ' ').trim();
  if (maxLen && str.length > maxLen) {
    str = str.slice(0, maxLen);
  }
  if (!str) return '';
  if (str.charAt(0) !== "'" && /^[\s\t]*[=+\-@]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function getConfiguredSecret_() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SERECT_SHEET') || props.getProperty('SECRET_SHEET') || '';
  return String(secret).trim().replace(/^(['"])(.*)\1$/, '$2').trim();
}

function getTargetSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return null;

  var props = PropertiesService.getScriptProperties();
  var sheetName = String(props.getProperty('SHEET_NAME') || DEFAULT_SHEET_NAME).trim() || DEFAULT_SHEET_NAME;
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(SHEET_HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, SHEET_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  var sheet = null;
  try {
    sheet = getTargetSheet_();
  } catch (_err) {
    sheet = null;
  }
  return jsonResponse_({
    ok: true,
    service: 'hachihi-tracker',
    hasSecret: Boolean(getConfiguredSecret_()),
    hasSpreadsheet: Boolean(sheet),
    sheetName: sheet ? sheet.getName() : null
  });
}

function buildValidatedRow_(ev) {
  if (!ev || typeof ev !== 'object') return null;
  var action = sanitizeCell_(ev.action, 32);
  var visitId = sanitizeCell_(ev.visitId, 80);
  var sessionId = sanitizeCell_(ev.sessionId, 80);
  if (!ALLOWED_ACTIONS[action] || !visitId || !sessionId) {
    return null;
  }
  return [
    sanitizeCell_(ev.time, 40),
    sanitizeCell_(ev.ip, 64),
    sanitizeCell_(ev.country, 64),
    sanitizeCell_(ev.city, 100),
    visitId,
    sessionId,
    action,
    sanitizeCell_(ev.detail, 300),
    sanitizeCell_(ev.device, 120),
    sanitizeCell_(ev.language, 32),
    sanitizeCell_(ev.resolution, 32)
  ];
}

function extractRawPostBody_(e) {
  if (!e) return '';
  if (e.postData && typeof e.postData.contents === 'string' && e.postData.contents.trim()) {
    return e.postData.contents.trim();
  }
  if (e.parameter && typeof e.parameter.payload === 'string' && e.parameter.payload.trim()) {
    return e.parameter.payload.trim();
  }
  return '';
}

function doPost(e) {
  var lock = null;
  try {
    var rawBody = extractRawPostBody_(e);
    if (!rawBody) {
      return jsonResponse_({ ok: true, skipped: true, reason: 'missing_post_data' });
    }

    var expectedSecret = getConfiguredSecret_();
    if (!expectedSecret) {
      return jsonResponse_({ ok: true, skipped: true, reason: 'missing_secret_property' });
    }

    var payload = null;
    try {
      payload = JSON.parse(rawBody);
    } catch (_parseErr) {
      return jsonResponse_({ ok: true, skipped: true, reason: 'invalid_json' });
    }
    if (!payload || typeof payload !== 'object') {
      return jsonResponse_({ ok: true, skipped: true, reason: 'invalid_json' });
    }

    if (!timingSafeEqual_(payload.secret, expectedSecret)) {
      return jsonResponse_({ ok: true, skipped: true, reason: 'bad_secret' });
    }

    var rows = [];
    if (Array.isArray(payload.events)) {
      for (var i = 0; i < payload.events.length && rows.length < 25; i++) {
        var batchRow = buildValidatedRow_(payload.events[i]);
        if (batchRow) rows.push(batchRow);
      }
    } else {
      var singleRow = buildValidatedRow_(payload);
      if (singleRow) rows.push(singleRow);
    }

    if (rows.length === 0) {
      return jsonResponse_({ ok: true, skipped: true, reason: 'invalid_payload' });
    }

    lock = LockService.getScriptLock();
    if (!lock.tryLock(5000)) {
      return jsonResponse_({ ok: true, skipped: true, reason: 'lock_timeout' });
    }

    var sheet = getTargetSheet_();
    if (!sheet) {
      return jsonResponse_({ ok: true, skipped: true, reason: 'no_spreadsheet' });
    }
    if (rows.length === 1) {
      sheet.appendRow(rows[0]);
    } else {
      var startRow = sheet.getLastRow() + 1;
      sheet.getRange(startRow, 1, rows.length, SHEET_HEADERS.length).setValues(rows);
    }
    SpreadsheetApp.flush();
    return jsonResponse_({ ok: true, count: rows.length, sheetName: sheet.getName() });
  } catch (err) {
    var msg = err && err.message ? String(err.message).slice(0, 120) : 'exception';
    return jsonResponse_({ ok: true, skipped: true, reason: 'exception:' + msg });
  } finally {
    if (lock) {
      try {
        lock.releaseLock();
      } catch (_releaseErr) {
        // ignore lock release failure
      }
    }
  }
}

/**
 * Chạy thử trực tiếp trong Apps Script Editor (chọn testTrackWrite -> bấm Run)
 * để kiểm tra ghi 1 dòng vào tab 'log'.
 */
function testTrackWrite() {
  var secret = getConfiguredSecret_();
  var mockEvent = {
    postData: {
      contents: JSON.stringify({
        secret: secret,
        time: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss'),
        ip: '127.0.0.1',
        country: 'VN',
        city: 'Ho Chi Minh City',
        visitId: 'v_test_manual',
        sessionId: 's_test_manual',
        action: 'visit',
        detail: '/manual-test',
        device: 'Desktop · Test · AppsScript',
        language: 'vi-VN',
        resolution: '1920x1080'
      })
    }
  };
  var res = doPost(mockEvent);
  Logger.log(res.getContent());
}
