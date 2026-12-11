/**
 * WWTP Check – ระบบเช็คระบบบำบัดน้ำเสีย (Backend / API)
 * Google Apps Script ที่ผูกกับ Google Sheet เดิมของแบบฟอร์ม
 *
 * วิธีใช้โดยย่อ (รายละเอียดใน README.md)
 *  1) เปิด Google Sheet เดิม > ส่วนขยาย > Apps Script > วางไฟล์นี้
 *  2) เลือกฟังก์ชัน setup แล้วกด "เรียกใช้" หนึ่งครั้ง (อนุญาตสิทธิ์)
 *  3) การทำให้ใช้งานได้ > การทำให้ใช้งานได้รายการใหม่ > เว็บแอป
 *     - เรียกใช้ในฐานะ: ฉัน   - ผู้ที่มีสิทธิ์เข้าถึง: ทุกคน
 *  4) คัดลอก URL ที่ลงท้ายด้วย /exec ไปใส่ใน js/config.js ของหน้าเว็บ
 */

const APP_VERSION = '1.0.0';

const CONFIG = {
  CHECK_SHEET: 'การตอบแบบฟอร์ม 1', // ชีตข้อมูลการตรวจเดิมจาก Google Form
  USERS_SHEET: 'Users',
  LAB_SHEET: 'LabResults',
  SETTINGS_SHEET: 'Settings',
  ROOT_FOLDER_NAME: 'WWTP Check – ไฟล์ระบบบำบัดน้ำเสีย',
  LAB_FOLDER_NAME: 'ผลตรวจจากศูนย์ตรวจคุณภาพน้ำ',
  PHOTO_FOLDER_NAME: 'รูปถ่ายการตรวจประจำวัน',
  TOKEN_HOURS: 12,          // อายุการล็อกอินปกติ
  TOKEN_DAYS_REMEMBER: 30,  // อายุเมื่อเลือก "จดจำฉันไว้"
  MAX_FILE_MB: 10,
  MAX_LOGIN_FAIL: 5,        // ใส่รหัสผิดได้กี่ครั้งก่อนล็อก 10 นาที
};

// ลำดับคอลัมน์ในชีตข้อมูลการตรวจ (ตรงกับ Google Form เดิม + 2 คอลัมน์ใหม่)
const COL = {
  ts: 1, date: 2, air: 3, ozone: 4, chlorine: 5, color: 6, odor: 7,
  ph: 8, temp: 9, fcl: 10, do: 11, sv30: 12, reporter: 13, note: 14, photo: 15,
};
const CHECK_COLS = 15;

const USER_HEADERS = ['username', 'passwordHash', 'salt', 'displayName', 'role', 'active', 'createdAt', 'lastLogin'];
const LAB_HEADERS = ['id', 'month', 'receivedDate', 'lab', 'result', 'note', 'fileId', 'fileName', 'mimeType', 'size', 'uploadedBy', 'uploadedAt'];

const DEFAULT_SETTINGS = [
  ['hospital', 'โรงพยาบาลศรีสาคร', 'ชื่อหน่วยงาน'],
  ['lab_center', 'ศูนย์ตรวจคุณภาพน้ำ', 'ชื่อศูนย์ที่ส่งผลตรวจ (ค่าเริ่มต้นตอนอัปโหลด)'],
  ['ph_min', 5, 'pH ต่ำสุดที่ยอมรับ'],
  ['ph_max', 9, 'pH สูงสุดที่ยอมรับ'],
  ['fcl_min', 0.5, 'คลอรีนอิสระต่ำสุด (mg/L)'],
  ['fcl_max', 1, 'คลอรีนอิสระสูงสุด (mg/L)'],
  ['do_min', 2, 'DO ต่ำสุด (mg/L)'],
  ['do_max', '', 'DO สูงสุด (เว้นว่าง = ไม่จำกัด)'],
  ['sv30_min', '', 'SV30 ต่ำสุด (mL/L) – เว้นว่างได้'],
  ['sv30_max', '', 'SV30 สูงสุด (mL/L) – เว้นว่างได้'],
  ['temp_min', 10, 'อุณหภูมิต่ำสุดที่เป็นไปได้ (°C) ใช้กันกรอกผิด'],
  ['temp_max', 45, 'อุณหภูมิสูงสุดที่เป็นไปได้ (°C) ใช้กันกรอกผิด'],
  ['drive_folder_id', '', 'ID โฟลเดอร์ Google Drive (ระบบสร้างให้เอง)'],
];
const EDITABLE_SETTINGS = ['hospital', 'lab_center', 'ph_min', 'ph_max', 'fcl_min', 'fcl_max', 'do_min', 'do_max', 'sv30_min', 'sv30_max', 'temp_min', 'temp_max'];
const MACHINE_STATUS = ['ปกติ', 'ชำรุด'];
const LAB_RESULTS = ['pass', 'fail', 'na'];

/* ============================================================
 *  ติดตั้งครั้งแรก – เรียกใช้จากหน้า Apps Script หนึ่งครั้ง
 * ============================================================ */
function setup() {
  const ss = SpreadsheetApp.getActive();
  const sh = getCheckSheet_();
  const head = sh.getRange(1, COL.note, 1, 2).getValues()[0];
  if (!head[0]) sh.getRange(1, COL.note).setValue('หมายเหตุ');
  if (!head[1]) sh.getRange(1, COL.photo).setValue('รูปถ่าย (Drive ID)');

  ensureSheet_(CONFIG.USERS_SHEET, USER_HEADERS);
  ensureSheet_(CONFIG.LAB_SHEET, LAB_HEADERS);
  const st = ensureSheet_(CONFIG.SETTINGS_SHEET, ['key', 'value', 'คำอธิบาย']);
  const existing = st.getLastRow() > 1 ? st.getRange(2, 1, st.getLastRow() - 1, 1).getValues().map(r => r[0]) : [];
  DEFAULT_SETTINGS.forEach(row => { if (existing.indexOf(row[0]) < 0) st.appendRow(row); });

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('TOKEN_SECRET')) {
    props.setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid());
  }

  const root = getRootFolder_();
  getSubFolder_(root, CONFIG.LAB_FOLDER_NAME);
  getSubFolder_(root, CONFIG.PHOTO_FOLDER_NAME);

  let msg = 'ติดตั้งเรียบร้อย\nชีตข้อมูลการตรวจ: ' + sh.getName() + '\nโฟลเดอร์ไฟล์: ' + root.getUrl();
  if (getUsers_().length === 0) {
    createUser_({ username: 'admin', password: 'admin1234', displayName: 'ผู้ดูแลระบบ', role: 'admin', active: true });
    msg += '\n\nสร้างผู้ใช้เริ่มต้นแล้ว\n  ชื่อผู้ใช้: admin\n  รหัสผ่าน: admin1234\n** เข้าระบบแล้วเปลี่ยนรหัสผ่านทันที **';
  }
  Logger.log(msg);
  return msg;
}

/* ============================================================
 *  จุดรับคำขอจากหน้าเว็บ
 * ============================================================ */
const ROUTES = {
  login: { fn: apiLogin_, auth: false },
  me: { fn: (p, u) => publicUser_(u) },
  changePassword: { fn: apiChangePassword_ },
  dashboard: { fn: apiDashboard_ },
  saveCheck: { fn: apiSaveCheck_ },
  history: { fn: apiHistory_ },
  labList: { fn: apiLabList_ },
  labUpload: { fn: apiLabUpload_ },
  labFile: { fn: apiLabFile_ },
  labDelete: { fn: apiLabDelete_, admin: true },
  photoFile: { fn: apiPhotoFile_ },
  settingsGet: { fn: () => getSettings_() },
  settingsSave: { fn: apiSettingsSave_, admin: true },
  usersList: { fn: () => getUsers_().map(publicUser_), admin: true },
  userSave: { fn: apiUserSave_, admin: true },
};

function doPost(e) {
  let out;
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const route = ROUTES[req.action];
    if (!route) throw appError_('ไม่รู้จักคำสั่ง: ' + req.action, 400);
    let user = null;
    if (route.auth !== false) user = verifyToken_(req.token);
    if (route.admin && user.role !== 'admin') throw appError_('เฉพาะผู้ดูแลระบบเท่านั้น', 403);
    out = { ok: true, data: route.fn(req.payload || {}, user) };
  } catch (err) {
    if (!err.isApp) console.error(err && err.stack ? err.stack : err);
    out = { ok: false, error: err.isApp ? err.message : 'เกิดข้อผิดพลาดในระบบ: ' + err.message, code: err.code || 500 };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true, app: 'WWTP Check API', version: APP_VERSION }))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ============================================================
 *  ล็อกอินและสิทธิ์
 * ============================================================ */
function apiLogin_(p) {
  const username = String(p.username || '').trim().toLowerCase();
  const password = String(p.password || '');
  if (!username || !password) throw appError_('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน', 400);

  const cache = CacheService.getScriptCache();
  const failKey = 'fail_' + username;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= CONFIG.MAX_LOGIN_FAIL) throw appError_('ใส่รหัสผิดหลายครั้ง กรุณารอ 10 นาทีแล้วลองใหม่', 429);

  const user = findUser_(username);
  if (!user || !user.active || hash_(password, user.salt) !== user.passwordHash) {
    cache.put(failKey, String(fails + 1), 600);
    throw appError_('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 401);
  }
  cache.remove(failKey);
  usersSheet_().getRange(user._row, 8).setValue(new Date());
  return { token: makeToken_(user, !!p.remember), user: publicUser_(user), settings: getSettings_() };
}

function apiChangePassword_(p, user) {
  if (hash_(String(p.oldPassword || ''), user.salt) !== user.passwordHash) throw appError_('รหัสผ่านเดิมไม่ถูกต้อง', 400);
  checkPassword_(p.newPassword);
  const salt = Utilities.getUuid();
  usersSheet_().getRange(user._row, 2, 1, 2).setValues([[hash_(String(p.newPassword), salt), salt]]);
  return true;
}

function makeToken_(user, remember) {
  const ms = remember ? CONFIG.TOKEN_DAYS_REMEMBER * 864e5 : CONFIG.TOKEN_HOURS * 36e5;
  const payload = Utilities.base64EncodeWebSafe(JSON.stringify({ u: user.username, exp: Date.now() + ms }), Utilities.Charset.UTF_8);
  return payload + '.' + sign_(payload);
}

function verifyToken_(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2 || sign_(parts[0]) !== parts[1]) throw appError_('กรุณาเข้าสู่ระบบ', 401);
  const data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString('UTF-8'));
  if (!data.exp || data.exp < Date.now()) throw appError_('หมดเวลาการใช้งาน กรุณาเข้าสู่ระบบใหม่', 401);
  const user = findUser_(data.u);
  if (!user || !user.active) throw appError_('บัญชีนี้ถูกปิดการใช้งาน', 401);
  return user;
}

function sign_(text) {
  const secret = PropertiesService.getScriptProperties().getProperty('TOKEN_SECRET');
  if (!secret) throw appError_('ยังไม่ได้รัน setup() ในหน้า Apps Script', 500);
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret));
}

function hash_(password, salt) {
  let h = String(salt) + '|' + String(password);
  for (let i = 0; i < 200; i++) {
    h = toHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + String(salt), Utilities.Charset.UTF_8));
  }
  return h;
}

function toHex_(bytes) {
  return bytes.map(b => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

function checkPassword_(pw) {
  if (!pw || String(pw).length < 6) throw appError_('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร', 400);
}

/* ============================================================
 *  ผู้ใช้
 * ============================================================ */
function usersSheet_() { return ensureSheet_(CONFIG.USERS_SHEET, USER_HEADERS); }

function getUsers_() {
  const sh = usersSheet_();
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, USER_HEADERS.length).getValues()
    .map((r, i) => ({
      _row: i + 2,
      username: String(r[0]).trim().toLowerCase(),
      passwordHash: String(r[1]), salt: String(r[2]),
      displayName: String(r[3] || r[0]),
      role: r[4] === 'admin' ? 'admin' : 'staff',
      active: r[5] === true || String(r[5]).toUpperCase() === 'TRUE',
      lastLogin: r[7] instanceof Date ? fmt_(r[7], 'yyyy-MM-dd HH:mm') : '',
    }))
    .filter(u => u.username);
}

function findUser_(username) {
  username = String(username || '').trim().toLowerCase();
  return getUsers_().filter(u => u.username === username)[0] || null;
}

function publicUser_(u) {
  return { username: u.username, displayName: u.displayName, role: u.role, active: u.active, lastLogin: u.lastLogin || '' };
}

function createUser_(p) {
  checkPassword_(p.password);
  const salt = Utilities.getUuid();
  usersSheet_().appendRow([p.username, hash_(p.password, salt), salt, p.displayName, p.role, p.active, new Date(), '']);
}

function apiUserSave_(p, me) {
  const username = String(p.username || '').trim().toLowerCase();
  if (!/^[a-z0-9._@-]{3,40}$/.test(username)) throw appError_('ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 . _ - @ (3–40 ตัว)', 400);
  const role = p.role === 'admin' ? 'admin' : 'staff';
  const active = p.active !== false;
  const displayName = String(p.displayName || '').trim() || username;
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const u = findUser_(username);
    if (!u) {
      createUser_({ username, password: String(p.password || ''), displayName, role, active });
      return true;
    }
    if (u.username === me.username && (role !== 'admin' || !active)) throw appError_('ไม่สามารถลดสิทธิ์หรือปิดบัญชีของตัวเองได้', 400);
    const sh = usersSheet_();
    sh.getRange(u._row, 4, 1, 3).setValues([[displayName, role, active]]);
    if (p.password) {
      checkPassword_(p.password);
      const salt = Utilities.getUuid();
      sh.getRange(u._row, 2, 1, 2).setValues([[hash_(String(p.password), salt), salt]]);
    }
    return true;
  } finally { lock.releaseLock(); }
}

/* ============================================================
 *  ข้อมูลการตรวจประจำวัน
 * ============================================================ */
function getCheckSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(CONFIG.CHECK_SHEET);
  if (!sh) sh = ss.getSheets().filter(s => String(s.getRange(1, 1).getValue()).indexOf('ประทับเวลา') === 0)[0];
  if (!sh) throw appError_('ไม่พบชีตข้อมูลการตรวจ "' + CONFIG.CHECK_SHEET + '"', 500);
  return sh;
}

function getChecks_() {
  const sh = getCheckSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, CHECK_COLS).getValues()
    .map((r, i) => ({
      row: i + 2,
      ts: r[0] instanceof Date ? fmt_(r[0], 'yyyy-MM-dd HH:mm') : String(r[0] || ''),
      date: toIsoDate_(r[COL.date - 1] || r[0]),
      air: String(r[COL.air - 1] || ''), ozone: String(r[COL.ozone - 1] || ''), chlorine: String(r[COL.chlorine - 1] || ''),
      color: String(r[COL.color - 1] || ''), odor: String(r[COL.odor - 1] || ''),
      ph: num_(r[COL.ph - 1]), temp: num_(r[COL.temp - 1]), fcl: num_(r[COL.fcl - 1]),
      do: num_(r[COL.do - 1]), sv30: num_(r[COL.sv30 - 1]),
      reporter: String(r[COL.reporter - 1] || ''), note: String(r[COL.note - 1] || ''), photo: String(r[COL.photo - 1] || ''),
    }))
    .filter(c => c.date)
    .sort((a, b) => (b.date + b.ts).localeCompare(a.date + a.ts));
}

function apiSaveCheck_(p, user) {
  const date = String(p.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw appError_('กรุณาเลือกวันที่ตรวจ', 400);
  ['air', 'ozone', 'chlorine'].forEach(k => {
    if (MACHINE_STATUS.indexOf(p[k]) < 0) throw appError_('กรุณาเลือกสถานะเครื่องจักรให้ครบ', 400);
  });
  if (!p.color || !p.odor) throw appError_('กรุณาเลือกสีและกลิ่นของน้ำ', 400);

  const d = date.split('-').map(Number);
  let photoId = '';
  if (p.photo && p.photo.data) {
    const folder = getSubFolder_(getRootFolder_(), CONFIG.PHOTO_FOLDER_NAME);
    photoId = saveBase64File_(folder, date + '_' + Date.now() + '.jpg', p.photo.mime || 'image/jpeg', p.photo.data).getId();
  }
  const val = v => (v === '' || v === null || v === undefined || isNaN(Number(v))) ? '-' : Number(v);
  const row = [
    new Date(), new Date(d[0], d[1] - 1, d[2]), p.air, p.ozone, p.chlorine,
    String(p.color).slice(0, 50), String(p.odor).slice(0, 50),
    val(p.ph), val(p.temp), val(p.fcl), val(p.do), val(p.sv30),
    user.displayName, String(p.note || '').slice(0, 1000), photoId,
  ];
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { getCheckSheet_().appendRow(row); } finally { lock.releaseLock(); }
  return true;
}

function apiHistory_(p) {
  let rows = getChecks_();
  if (p.from) rows = rows.filter(r => r.date >= p.from);
  if (p.to) rows = rows.filter(r => r.date <= p.to);
  if (p.q) {
    const q = String(p.q).toLowerCase();
    rows = rows.filter(r => (r.reporter + ' ' + r.note + ' ' + r.color + ' ' + r.odor).toLowerCase().indexOf(q) >= 0);
  }
  const total = rows.length;
  const size = Number(p.pageSize) || 0;
  if (size > 0) {
    const page = Math.max(1, Number(p.page) || 1);
    rows = rows.slice((page - 1) * size, page * size);
  }
  return { items: rows, total };
}

function apiPhotoFile_(p) {
  const rows = getChecks_().filter(r => r.photo && r.photo === p.id);
  if (!rows.length) throw appError_('ไม่พบรูปถ่าย', 404);
  return fileToBase64_(DriveApp.getFileById(p.id));
}

function apiDashboard_() {
  const rows = getChecks_();
  const today = fmt_(new Date(), 'yyyy-MM-dd');
  const dates = {};
  rows.forEach(r => { dates[r.date] = true; });

  let streak = 0;
  const d = new Date();
  if (!dates[fmt_(d, 'yyyy-MM-dd')]) d.setDate(d.getDate() - 1);
  while (dates[fmt_(d, 'yyyy-MM-dd')]) { streak++; d.setDate(d.getDate() - 1); }

  const ym = today.slice(0, 7);
  const now = new Date();
  const monthDays = Object.keys(dates).filter(x => x.indexOf(ym) === 0).length;
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  const year = Number(today.slice(0, 4));
  const lab = labMonths_(year);
  const thisMonth = Number(today.slice(5, 7));
  const labRecent = lab.filter(m => Number(m.month.slice(5, 7)) <= thisMonth).slice(-2).reverse();

  return {
    today, todayChecked: !!dates[today],
    todayRecord: rows.filter(r => r.date === today)[0] || null,
    latest: rows[0] || null,
    streak, monthDays, daysInMonth,
    trend: rows.slice(0, 14).reverse(),
    recent: rows.slice(0, 8),
    labRecent, settings: getSettings_(),
  };
}

/* ============================================================
 *  ผลตรวจจากศูนย์ตรวจคุณภาพน้ำ
 * ============================================================ */
function labSheet_() { return ensureSheet_(CONFIG.LAB_SHEET, LAB_HEADERS); }

function getLabRows_() {
  const sh = labSheet_();
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, LAB_HEADERS.length).getValues()
    .map((r, i) => ({
      _row: i + 2, id: String(r[0]), month: toYm_(r[1]), receivedDate: toIsoDate_(r[2]),
      lab: String(r[3] || ''), result: String(r[4] || 'na'), note: String(r[5] || ''),
      fileId: String(r[6] || ''), fileName: String(r[7] || ''), mimeType: String(r[8] || ''),
      size: Number(r[9]) || 0, uploadedBy: String(r[10] || ''),
      uploadedAt: r[11] instanceof Date ? fmt_(r[11], 'yyyy-MM-dd HH:mm') : String(r[11] || ''),
    }))
    .filter(r => r.id);
}

function labMonths_(year) {
  const rows = getLabRows_().filter(r => r.month.indexOf(String(year)) === 0)
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const key = year + '-' + ('0' + m).slice(-2);
    const files = rows.filter(r => r.month === key).map(r => { const o = Object.assign({}, r); delete o._row; return o; });
    months.push({ month: key, status: files.length ? files[0].result : 'missing', files });
  }
  return months;
}

function apiLabList_(p) {
  const year = Number(p.year) || new Date().getFullYear();
  const months = labMonths_(year);
  const summary = { uploaded: 0, pass: 0, fail: 0, missing: 0 };
  months.forEach(m => {
    if (m.status === 'missing') summary.missing++;
    else { summary.uploaded++; if (m.status === 'pass') summary.pass++; if (m.status === 'fail') summary.fail++; }
  });
  return { year, months, summary, labCenter: getSettings_().lab_center };
}

function apiLabUpload_(p, user) {
  const month = String(p.month || '');
  if (!/^\d{4}-\d{2}$/.test(month)) throw appError_('กรุณาเลือกเดือนของผลตรวจ', 400);
  if (!p.file || !p.file.data) throw appError_('กรุณาเลือกไฟล์', 400);
  const mime = String(p.file.mime || '');
  if (!/^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/.test(mime)) throw appError_('รองรับเฉพาะไฟล์ PDF, JPG, PNG', 400);
  if (p.file.data.length * 0.75 > CONFIG.MAX_FILE_MB * 1048576) throw appError_('ไฟล์ใหญ่เกิน ' + CONFIG.MAX_FILE_MB + ' MB', 400);
  const result = LAB_RESULTS.indexOf(p.result) >= 0 ? p.result : 'na';

  const yearFolder = getSubFolder_(getSubFolder_(getRootFolder_(), CONFIG.LAB_FOLDER_NAME), month.slice(0, 4));
  const safeName = String(p.file.name || 'file').replace(/[\\/:*?"<>|]/g, '_').slice(0, 120);
  const file = saveBase64File_(yearFolder, 'ผลตรวจน้ำ_' + month + '_' + safeName, mime, p.file.data);
  const id = Utilities.getUuid();
  const row = [
    id, month, p.receivedDate ? isoToDate_(p.receivedDate) : '', String(p.lab || '').slice(0, 120), result,
    String(p.note || '').slice(0, 1000), file.getId(), safeName, mime, file.getSize(), user.displayName, new Date(),
  ];
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = labSheet_();
    sh.appendRow(row);
    sh.getRange(sh.getLastRow(), 2).setNumberFormat('@').setValue(month);
  } finally { lock.releaseLock(); }
  return { id };
}

function apiLabFile_(p) {
  const r = getLabRows_().filter(x => x.id === p.id)[0];
  if (!r) throw appError_('ไม่พบไฟล์', 404);
  const out = fileToBase64_(DriveApp.getFileById(r.fileId));
  out.name = r.fileName || out.name;
  return out;
}

function apiLabDelete_(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const r = getLabRows_().filter(x => x.id === p.id)[0];
    if (!r) throw appError_('ไม่พบไฟล์', 404);
    try { DriveApp.getFileById(r.fileId).setTrashed(true); } catch (e) { console.warn('trash failed', e); }
    labSheet_().deleteRow(r._row);
    return true;
  } finally { lock.releaseLock(); }
}

/* ============================================================
 *  ตั้งค่า
 * ============================================================ */
function settingsSheet_() { return ensureSheet_(CONFIG.SETTINGS_SHEET, ['key', 'value', 'คำอธิบาย']); }

function getSettings_() {
  const out = {};
  DEFAULT_SETTINGS.forEach(r => { out[r[0]] = r[1]; });
  const sh = settingsSheet_();
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => { if (r[0]) out[String(r[0])] = r[1]; });
  }
  delete out.drive_folder_id;
  return out;
}

function setSetting_(key, value) {
  const sh = settingsSheet_();
  const keys = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => r[0]) : [];
  const i = keys.indexOf(key);
  if (i >= 0) sh.getRange(i + 2, 2).setValue(value);
  else sh.appendRow([key, value, '']);
}

function apiSettingsSave_(p) {
  EDITABLE_SETTINGS.forEach(k => {
    if (!(k in p)) return;
    const v = p[k];
    if (k === 'hospital' || k === 'lab_center') setSetting_(k, String(v).slice(0, 120));
    else setSetting_(k, v === '' || v === null || isNaN(Number(v)) ? '' : Number(v));
  });
  return getSettings_();
}

/* ============================================================
 *  Google Drive
 * ============================================================ */
function getRootFolder_() {
  const sh = settingsSheet_();
  const rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues() : [];
  const row = rows.filter(r => r[0] === 'drive_folder_id')[0];
  if (row && row[1]) {
    try { return DriveApp.getFolderById(String(row[1])); } catch (e) { /* สร้างใหม่ด้านล่าง */ }
  }
  const folder = DriveApp.createFolder(CONFIG.ROOT_FOLDER_NAME);
  setSetting_('drive_folder_id', folder.getId());
  return folder;
}

function getSubFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function saveBase64File_(folder, name, mime, base64) {
  const blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, name);
  return folder.createFile(blob);
}

function fileToBase64_(file) {
  const blob = file.getBlob();
  return { name: file.getName(), mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

/* ============================================================
 *  เครื่องมือช่วย
 * ============================================================ */
function ensureSheet_(name, headers) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function tz_() { return SpreadsheetApp.getActive().getSpreadsheetTimeZone() || 'Asia/Bangkok'; }
function fmt_(d, pattern) { return Utilities.formatDate(d, tz_(), pattern); }

function toIsoDate_(v) {
  if (v instanceof Date) return fmt_(v, 'yyyy-MM-dd');
  const s = String(v || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // d/m/yyyy
  if (m) {
    let y = Number(m[3]); if (y > 2400) y -= 543;
    return y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  }
  return '';
}

function toYm_(v) {
  if (v instanceof Date) return fmt_(v, 'yyyy-MM');
  return String(v || '').trim().slice(0, 7);
}

function isoToDate_(s) {
  const d = String(s).split('-').map(Number);
  return new Date(d[0], d[1] - 1, d[2]);
}

function num_(v) {
  if (typeof v === 'number') return v;
  const n = parseFloat(String(v || '').replace(',', '.'));
  return isNaN(n) ? null : n;
}

function appError_(message, code) {
  const e = new Error(message);
  e.isApp = true; e.code = code || 400;
  return e;
}
