/* WWTP Check – หน้าเว็บ (ทำงานบน GitHub Pages เรียก API จาก Google Apps Script) */
(() => {
  'use strict';

  /* ---------------- เครื่องมือพื้นฐาน ---------------- */
  const CFG = window.APP_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const TH_ML = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  const isoOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const todayIso = () => isoOf(new Date());
  const thDate = (iso, long) => {
    if (!iso) return '-';
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    return long ? `${d} ${TH_ML[m - 1]} ${y + 543}` : `${d} ${TH_M[m - 1]} ${String(y + 543).slice(-2)}`;
  };
  const thMonth = (ym, long) => { const [y, m] = ym.split('-').map(Number); return (long ? TH_ML : TH_M)[m - 1] + ' ' + (y + 543); };
  const fmtNum = (v) => (v === null || v === undefined || v === '' ? '–' : String(+Number(v).toFixed(2)));
  const numOrNull = (v) => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));
  const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

  const P = {
    grid: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
    clip: '<path d="M9 4h6M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2"/><path d="M8 13l3 3 5-6"/>',
    flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3 2.2 3.5 5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
    check: '<path d="M5 12l5 5 9-10"/>',
    warn: '<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5v.01"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    camera: '<rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2.5h5L16 6"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 8a4 4 0 0 1 0 8"/><path d="M12 12v8M9 15l3-3 3 3"/>',
    fan: '<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5C12 5 15 3 17 4.5s0 5-5 5zM14.2 13.3c3.9 2.2 4.2 5.8 1.9 6.8s-4.3-2.6-1.9-6.8zM9.8 13.3C6 15.5 2.8 14 3.1 11.5s4.3-2.3 6.7 1.8z"/>',
    zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    left: '<path d="M15 6l-6 6 6 6"/>', right: '<path d="M9 6l6 6-6 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
  };
  const ic = (name, size = 18, color = 'currentColor', sw = 2) =>
    `<svg class="ico" aria-hidden="true" style="width:${size}px;height:${size}px" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${P[name] || ''}</svg>`;

  const METRICS = [
    { k: 'ph', name: 'pH', short: 'pH', unit: '', scale: [0, 14] },
    { k: 'temp', name: 'อุณหภูมิ', short: 'อุณหภูมิ', unit: '°C', scale: [0, 50], plaus: true },
    { k: 'fcl', name: 'คลอรีนอิสระ', short: 'คลอรีน', unit: 'mg/L', scale: [0, 2] },
    { k: 'do', name: 'ออกซิเจนในน้ำ (DO)', short: 'DO', unit: 'mg/L', scale: [0, 8] },
    { k: 'sv30', name: 'ค่า SV30', short: 'SV30', unit: 'mL/L', scale: [0, 1000] },
  ];
  const MACHINES = [
    { k: 'air', name: 'เครื่องเติมอากาศ', icon: 'fan' },
    { k: 'ozone', name: 'เครื่องฆ่าเชื้อโอโซน', icon: 'zap' },
    { k: 'chlorine', name: 'เครื่องเติมคลอรีน', icon: 'flask' },
  ];
  const COLORS = [['ใส', '#E6F6F7'], ['ขุ่นเล็กน้อย', '#C9D8C4'], ['ขุ่น', '#A3A98A'], ['มีสีเข้ม', '#5E5A3E']];
  const ODORS = ['ไม่มีกลิ่น', 'มีกลิ่นเล็กน้อย', 'มีกลิ่นเหม็น'];
  const LAB_TXT = { pass: 'ผ่านเกณฑ์', fail: 'ไม่ผ่านเกณฑ์', na: 'ไม่ระบุผล', missing: 'ยังไม่มีไฟล์' };
  const LAB_PILL = { pass: 'pill-ok', fail: 'pill-warn', na: 'pill-none', missing: 'pill-ind' };

  /* ---------------- สถานะแอป ---------------- */
  const store = localStorage.getItem('wwtp_token') ? localStorage : sessionStorage;
  const state = {
    token: store.getItem('wwtp_token') || '',
    user: JSON.parse(store.getItem('wwtp_user') || 'null'),
    settings: JSON.parse(localStorage.getItem('wwtp_settings') || 'null'),
    trendMetric: 'ph', trendRange: 30, editRec: null, editFrom: '', labYear: new Date().getFullYear(), labSel: new Date().getMonth(), lab: null,
    hist: { from: '', to: '', q: '', page: 1 }, form: null,
  };

  /* ---------------- เรียก API ---------------- */
  async function api(action, payload) {
    if (!CFG.API_URL || CFG.API_URL.indexOf('วาง_ID') >= 0) throw new Error('ยังไม่ได้ใส่ API_URL ในไฟล์ js/config.js');
    let res;
    try {
      res = await fetch(CFG.API_URL, { method: 'POST', body: JSON.stringify({ action, token: state.token, payload: payload || {} }) });
    } catch (e) { throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ต'); }
    let j;
    try { j = await res.json(); } catch (e) { throw new Error('เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง ตรวจสอบ URL และการตั้งค่า "ทุกคน" ของเว็บแอป'); }
    if (!j.ok) {
      if (j.code === 401 && action !== 'login') { logout(); toast(j.error, true); }
      const err = new Error(j.error || 'เกิดข้อผิดพลาด'); err.code = j.code; throw err;
    }
    return j.data;
  }

  /* ---------------- แคชในเครื่อง: เปิดหน้าได้ทันที แล้วค่อยอัปเดตข้อมูลล่าสุด ---------------- */
  const MEM = {};
  const cacheGet = (k) => {
    if (MEM[k]) return MEM[k];
    try { const v = localStorage.getItem('wc_' + k); if (v) return (MEM[k] = JSON.parse(v)); } catch (e) { /* ignore */ }
    return null;
  };
  const cacheSet = (k, v) => { MEM[k] = v; try { localStorage.setItem('wc_' + k, JSON.stringify(v)); } catch (e) { /* เต็ม */ } };
  const cacheDrop = (...prefixes) => {
    Object.keys(MEM).forEach((k) => { if (!prefixes.length || prefixes.some((p) => k.indexOf(p) === 0)) delete MEM[k]; });
    Object.keys(localStorage).forEach((k) => {
      if (k.indexOf('wc_') === 0 && (!prefixes.length || prefixes.some((p) => k.indexOf('wc_' + p) === 0))) localStorage.removeItem(k);
    });
  };
  /** แสดงข้อมูลจากแคชก่อน (ถ้ามี) แล้วดึงข้อมูลใหม่มาแทนแบบไม่กระตุก */
  async function swr(key, action, payload, draw, alive) {
    const cached = cacheGet(key);
    if (cached) draw(cached, false);
    let fresh;
    try { fresh = await api(action, payload); } catch (e) {
      if (cached && e.code !== 401) { toast('เชื่อมต่อไม่ได้ – แสดงข้อมูลล่าสุดที่บันทึกไว้', true); return; }
      throw e;
    }
    const changed = !cached || JSON.stringify(cached) !== JSON.stringify(fresh);
    cacheSet(key, fresh);
    if (changed && (!alive || alive())) draw(fresh, !!cached);
  }
  const prefetch = (key, action, payload) => api(action, payload).then((d) => cacheSet(key, d)).catch(() => {});
  const histKey = (h, page) => 'hist:' + [h.from, h.to, h.q, page].join('|');

  /* ---------------- UI ช่วย ---------------- */
  function toast(msg, isErr) {
    const t = document.createElement('div');
    t.className = 'toast' + (isErr ? ' err' : '');
    t.innerHTML = ic(isErr ? 'warn' : 'check', 18) + '<span>' + esc(msg) + '</span>';
    const box = $('#toasts');
    while (box.children.length > 2) box.firstElementChild.remove();
    box.appendChild(t);
    const hide = () => { t.classList.add('out'); setTimeout(() => t.remove(), 260); };
    t.addEventListener('click', hide);
    setTimeout(hide, isErr ? 5200 : 2800);
  }
  const loading = (on) => { $('#loading').hidden = !on; };

  const isMobile = () => window.matchMedia('(max-width:900px)').matches;

  function modal(html, onMount) {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    const box = bg.firstElementChild;
    let closed = false;
    const close = () => {
      if (closed) return; closed = true;
      document.removeEventListener('keydown', onKey);
      bg.classList.add('closing');
      setTimeout(() => bg.remove(), 240);
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    document.addEventListener('keydown', onKey);
    $('#modalRoot').appendChild(bg);
    $$('[data-close]', bg).forEach((b) => b.addEventListener('click', close));

    // มือถือ: ปัดแผ่นป๊อปอัปลงเพื่อปิด
    let y0 = null, dy = 0;
    box.addEventListener('touchstart', (e) => {
      if (!isMobile() || box.scrollTop > 0 || e.touches[0].clientY - box.getBoundingClientRect().top > 80) return;
      y0 = e.touches[0].clientY; dy = 0; box.classList.add('dragging'); box.classList.remove('settle');
    }, { passive: true });
    box.addEventListener('touchmove', (e) => {
      if (y0 === null) return;
      dy = Math.max(0, e.touches[0].clientY - y0);
      box.style.transform = 'translateY(' + dy + 'px)';
    }, { passive: true });
    box.addEventListener('touchend', () => {
      if (y0 === null) return;
      y0 = null; box.classList.remove('dragging');
      if (dy > 110) { box.style.transform = ''; close(); return; }
      box.classList.add('settle'); box.style.transform = '';
    });

    if (onMount) onMount(bg, close);
    return close;
  }

  function successPop(title, sub) {
    const sparks = ['#5CC8D0', '#7FE3E9', '#A9B6FF', '#B9F2DA', '#5CC8D0', '#FDBA8C', '#7FE3E9', '#A9B6FF']
      .map((c, i) => `<i style="--c:${c};--a:${i * 45}deg"></i>`).join('');
    return new Promise((resolve) => {
      const close = modal(`<div class="done"><div class="done-ic"><span class="burst"></span>${sparks}<span class="c"></span>
        <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
        <h2>${esc(title)}</h2><p class="muted small" style="margin:6px 0 0">${esc(sub || '')}</p></div>`);
      setTimeout(() => { close(); resolve(); }, 1500);
    });
  }

  // วงคลื่นเมื่อแตะปุ่ม (ใช้ transform จึงไม่หน่วง)
  document.addEventListener('pointerdown', (e) => {
    const host = e.target.closest('.btn,.chip,.mo,.nav');
    if (!host || host.disabled || document.body.classList.contains('lite')) return;
    const r = host.getBoundingClientRect();
    const d = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span');
    s.className = 'rp';
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    host.appendChild(s);
    setTimeout(() => s.remove(), 650);
  }, { passive: true });

  const btnBusy = (btn, on, label) => {
    if (on) { btn.dataset.html = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>' + esc(label || 'กำลังบันทึก…'); }
    else { btn.disabled = false; if (btn.dataset.html) btn.innerHTML = btn.dataset.html; }
  };
  const modalHead = (title) => `<div class="modal-head"><h2>${esc(title)}</h2><button class="btn btn-icon" data-close aria-label="ปิด">${ic('x')}</button></div>`;

  function confirmBox(title, text, okLabel, danger) {
    return new Promise((resolve) => {
      let done = false;
      const close = modal(`${modalHead(title)}<p style="margin:0;line-height:1.7">${text}</p>
        <div class="modal-foot"><button class="btn" data-close>ยกเลิก</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(okLabel)}</button></div>`,
      (el, c) => {
        $('[data-ok]', el).addEventListener('click', () => { done = true; c(); resolve(true); });
        new MutationObserver((_, obs) => { if (!el.isConnected) { obs.disconnect(); if (!done) resolve(false); } }).observe($('#modalRoot'), { childList: true });
      });
      return close;
    });
  }

  function b64ToBlob(b64, mime) {
    const bin = atob(b64); const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }
  const fileToB64 = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(new Error('อ่านไฟล์ไม่สำเร็จ'));
    r.readAsDataURL(file);
  });
  function compressImage(file, max = 1600, q = 0.82) {
    return new Promise((resolve, reject) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve({ data: c.toDataURL('image/jpeg', q).split(',')[1], mime: 'image/jpeg', preview: c.toDataURL('image/jpeg', 0.6) });
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('เปิดรูปไม่ได้')); };
      img.src = url;
    });
  }

  async function openRemoteFile(action, id, download) {
    const w = download ? null : window.open('', '_blank');
    if (w) w.document.write('<p style="font-family:sans-serif;padding:24px">กำลังเปิดไฟล์…</p>');
    loading(true);
    try {
      const f = await api(action, { id });
      const url = URL.createObjectURL(b64ToBlob(f.data, f.mime));
      if (w) { w.location.href = url; } else {
        const a = document.createElement('a'); a.href = url; a.download = f.name || 'file'; document.body.appendChild(a); a.click(); a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { if (w) w.close(); toast(e.message, true); } finally { loading(false); }
  }

  /* ---------------- เกณฑ์มาตรฐาน ---------------- */
  function rule(k) {
    const s = state.settings || {};
    const min = numOrNull(s[k + '_min']); const max = numOrNull(s[k + '_max']);
    let txt = 'ยังไม่กำหนดเกณฑ์';
    if (min !== null && max !== null) txt = `${min} – ${max}`;
    else if (min !== null) txt = `≥ ${min}`;
    else if (max !== null) txt = `≤ ${max}`;
    const m = METRICS.find((x) => x.k === k);
    return { min, max, txt: (m && m.plaus ? 'ช่วงที่เป็นไปได้ ' : 'เกณฑ์ ') + txt };
  }
  function evalMetric(k, v) {
    const r = rule(k);
    if (v === null || v === undefined || v === '' || isNaN(Number(v))) return { st: 'none', r };
    const n = Number(v);
    const out = (r.min !== null && n < r.min) || (r.max !== null && n > r.max);
    return { st: out ? 'out' : 'ok', r };
  }
  function recordAlerts(rec) {
    if (!rec) return [];
    const a = [];
    MACHINES.forEach((m) => { if (rec[m.k] === 'ชำรุด') a.push(m.name + ' ชำรุด'); });
    METRICS.forEach((m) => { if (evalMetric(m.k, rec[m.k]).st === 'out') a.push(m.name + ' ' + fmtNum(rec[m.k]) + ' อยู่นอกเกณฑ์'); });
    return a;
  }

  /* ---------------- เข้าสู่ระบบ / ออก ---------------- */
  function applyHospital() {
    const h = (state.settings && state.settings.hospital) || 'โรงพยาบาลศรีสาคร';
    $$('[data-hospital]').forEach((el) => { el.textContent = h; });
  }
  function saveSession(remember) {
    const s = remember ? localStorage : sessionStorage;
    localStorage.removeItem('wwtp_token'); sessionStorage.removeItem('wwtp_token');
    s.setItem('wwtp_token', state.token); s.setItem('wwtp_user', JSON.stringify(state.user));
    if (state.settings) localStorage.setItem('wwtp_settings', JSON.stringify(state.settings));
  }
  function logout() {
    ['wwtp_token', 'wwtp_user'].forEach((k) => { localStorage.removeItem(k); sessionStorage.removeItem(k); });
    state.token = ''; state.user = null; navBuilt = '';
    cacheDrop();
    $('#app').hidden = true; $('#login').hidden = false;
    $$('.modal-bg').forEach((m) => m.remove());
  }

  $('#togglePw').addEventListener('click', () => {
    const i = $('#loginForm [name=password]'); i.type = i.type === 'password' ? 'text' : 'password';
  });
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; const btn = $('#loginBtn'); const err = $('#loginErr');
    err.hidden = true; btn.disabled = true; btn.firstChild.textContent = 'กำลังเข้าสู่ระบบ… ';
    try {
      const d = await api('login', { username: f.username.value, password: f.password.value, remember: f.remember.checked });
      state.token = d.token; state.user = d.user; state.settings = d.settings;
      saveSession(f.remember.checked);
      f.password.value = '';
      startApp();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    finally { btn.disabled = false; btn.firstChild.textContent = 'เข้าสู่ระบบ '; }
  });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-logout]')) logout(); });

  /* ---------------- เมนูและการเปลี่ยนหน้า ---------------- */
  const PAGES = {
    dashboard: { title: 'ภาพรวม', icon: 'grid', render: pageDashboard },
    check: { title: 'บันทึกการตรวจ', icon: 'clip', render: pageCheck },
    lab: { title: 'ผลตรวจจากศูนย์', icon: 'flask', render: pageLab },
    history: { title: 'ประวัติการตรวจ', icon: 'clock', render: pageHistory },
    users: { title: 'ผู้ใช้ & สิทธิ์', icon: 'users', render: pageUsers, admin: true },
    settings: { title: 'ตั้งค่ามาตรฐาน', icon: 'gear', render: pageSettings, admin: true },
  };
  const isAdmin = () => state.user && state.user.role === 'admin';

  const BOTTOM = [['dashboard', 'หน้าหลัก'], ['check', 'บันทึก'], ['lab', 'ผลแล็บ'], ['history', 'ประวัติ']];
  let navBuilt = '';
  function renderNav(cur) {
    // สร้างเมนูครั้งเดียว แล้วสลับแค่ตัวที่เลือก (แคปซูลเมนูล่างจึงเลื่อนได้นุ่ม)
    const sig = (state.user && state.user.username) + '|' + isAdmin();
    if (navBuilt !== sig) {
      const link = (k) => `<a class="nav" data-nav="${k}" href="#/${k}">${ic(PAGES[k].icon)}${PAGES[k].title}</a>`;
      $('#sideNav').innerHTML = ['dashboard', 'check', 'lab', 'history'].map(link).join('') +
        (isAdmin() ? '<div class="nav-label">ผู้ดูแลระบบ</div>' + ['users', 'settings'].map(link).join('') : '');
      $('#bottomNav').innerHTML = '<i class="bn-ind" aria-hidden="true"></i>' +
        BOTTOM.map(([k, l]) => `<a href="#/${k}" data-nav="${k}"><span>${ic(PAGES[k].icon, 20)}</span>${l}</a>`).join('');
      navBuilt = sig;
    }
    $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === cur));
    const bi = BOTTOM.findIndex((b) => b[0] === cur);
    const ind = $('.bn-ind');
    ind.style.opacity = bi < 0 ? '0' : '1';
    if (bi >= 0) ind.style.transform = 'translateX(' + bi * 100 + '%)';
    const u = state.user || {};
    $('#meAvatar').textContent = (u.displayName || '?').trim().charAt(0);
    $('#meName').textContent = u.displayName || '-';
    $('#meRole').textContent = u.role === 'admin' ? 'ผู้ดูแลระบบ' : 'ผู้ตรวจ';
  }

  function route() {
    if (!state.token) return;
    let key = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('?')[0];
    if (!PAGES[key] || (PAGES[key].admin && !isAdmin())) key = 'dashboard';
    renderNav(key);
    $('#mTitle').textContent = key === 'dashboard' ? 'สวัสดี คุณ' + ((state.user && state.user.displayName) || '') : PAGES[key].title;
    $('#mSub').textContent = new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const el = $('#page');
    const nav = ++navSeq;
    const alive = () => nav === navSeq;   // กันข้อมูลหน้าเก่ามาทับหน้าใหม่ เมื่อกดเมนูเร็ว ๆ
    el.classList.remove('no-anim');
    el.innerHTML = '';
    window.scrollTo(0, 0);
    Promise.resolve(PAGES[key].render(el, alive)).catch((e) => {
      if (e.code === 401 || !alive()) return;
      el.innerHTML = `<div class="glass card up"><div class="err" style="margin:0">${esc(e.message)}</div><button class="btn" style="margin-top:14px" onclick="location.reload()">ลองใหม่</button></div>`;
    });
  }

  let navSeq = 0;
  function startApp() {
    $('#login').hidden = true; $('#app').hidden = false;
    applyHospital();
    route();
    // โหลดข้อมูลหน้าอื่นเตรียมไว้ล่วงหน้า กดเมนูแล้วขึ้นทันที
    setTimeout(async () => {
      if (!state.token) return;
      const y = new Date().getFullYear();
      if (!cacheGet('lab:' + y)) await prefetch('lab:' + y, 'labList', { year: y });
      if (!cacheGet(histKey(state.hist, 1))) await prefetch(histKey(state.hist, 1), 'history', { from: state.hist.from, to: state.hist.to, q: state.hist.q, page: 1, pageSize: 20 });
      if (!cacheGet('dash')) await prefetch('dash', 'dashboard', {});
    }, 1500);
  }

  /* ---------------- โหมดเอฟเฟค ---------------- */
  const FX_KEY = 'wwtp_fx';
  const lowEnd = () => (navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  function applyFx() {
    const m = localStorage.getItem(FX_KEY) || 'auto';
    document.body.classList.toggle('lite', m === 'lite' || (m === 'auto' && lowEnd()));
  }
  applyFx();
  window.addEventListener('hashchange', route);
  ['#meAvatar', '#mAvatar'].forEach((s) => $(s).addEventListener('click', accountModal));

  const pageHead = (sub, title, actions) =>
    `<div class="page-head up"><div><div class="small muted">${sub}</div><h1>${title}</h1></div><div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center">${actions || ''}</div></div>`;
  const skel = (h, n = 1) => Array.from({ length: n }, () => `<div class="skel" style="height:${h}px"></div>`).join('');

  /* ================= หน้า: ภาพรวม ================= */
  async function pageDashboard(el, alive) {
    const name = (state.user && state.user.displayName) || '';
    const head = pageHead(new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), 'สวัสดี คุณ' + esc(name),
      `<a class="btn" href="#/history">${ic('clock', 16)}ประวัติ / ส่งออก</a><a class="btn btn-primary" href="#/check">${ic('plus', 16, 'currentColor', 2.4)}บันทึกการตรวจวันนี้</a>`);
    if (!cacheGet('dash')) el.innerHTML = head + `<div class="row">${skel(190)}</div><div class="kpis">${skel(100, 5)}</div>${skel(300)}`;
    await swr('dash', 'dashboard', {}, (d, refresh) => drawDashboard(el, head, d, refresh), alive);
  }

  function drawDashboard(el, head, d, refresh) {
    state.settings = d.settings; localStorage.setItem('wwtp_settings', JSON.stringify(d.settings)); applyHospital();
    const latest = d.latest;
    const alerts = recordAlerts(latest);
    const okMachines = latest ? MACHINES.filter((m) => latest[m.k] === 'ปกติ').length : 0;

    const hero = `<section class="hero up grow2">
      <div class="blob" aria-hidden="true"></div>
      <div style="position:relative;display:flex;flex-wrap:wrap;gap:22px;align-items:center;justify-content:space-between">
        <div>
          ${d.todayChecked
            ? `<div class="hero-badge"><i></i>ตรวจแล้ววันนี้ · ${esc((d.todayRecord.ts || '').slice(11, 16))} น.</div>`
            : '<div class="hero-badge warn"><i></i>ยังไม่ได้บันทึกการตรวจวันนี้</div>'}
          <div style="font-family:var(--head);font-size:26px;font-weight:600;margin-top:12px">${latest ? `เครื่องจักรปกติ ${okMachines} ใน 3 เครื่อง` : 'ยังไม่มีข้อมูลการตรวจ'}</div>
          <div style="font-size:14px;color:#C6E7EA;margin-top:4px">${latest ? (alerts.length ? `ผลล่าสุด (${thDate(latest.date)}) พบ ${alerts.length} รายการต้องติดตาม` : `ผลล่าสุด (${thDate(latest.date)}) ทุกค่าอยู่ในเกณฑ์`) : 'เริ่มบันทึกการตรวจครั้งแรกได้เลย'}</div>
          ${d.todayChecked ? '' : `<a class="btn btn-primary" href="#/check" style="margin-top:16px;background:#5CC8D0;color:#0B3D4F">${ic('plus', 16, 'currentColor', 2.4)}บันทึกเลย</a>`}
        </div>
        <div style="display:flex;gap:12px">
          <div class="stat-mini"><span class="xs" style="color:#A9D9DD">ตรวจต่อเนื่อง</span><b>${d.streak} วัน</b></div>
          <div class="stat-mini"><span class="xs" style="color:#A9D9DD">เดือนนี้ตรวจแล้ว</span><b>${d.monthDays}/${d.daysInMonth}</b></div>
        </div>
      </div>
      <div class="wave-box" style="height:60px" aria-hidden="true"><svg class="wv" height="60" viewBox="0 0 2400 60" preserveAspectRatio="none"><path d="M0 30 Q150 0 300 30 T600 30 T900 30 T1200 30 T1500 30 T1800 30 T2100 30 T2400 30 V60 H0Z" fill="rgba(92,200,208,.3)"/></svg></div>
    </section>`;

    /* ---- ไอเดีย 3: กล่องสิ่งที่ต้องติดตาม ---- */
    const todoInfo = (t) => {
      switch (t.kind) {
        case 'nocheck': return { c: 'info', i: 'clock', t: 'ยังไม่ได้บันทึกการตรวจวันนี้', s: 'แตะเพื่อบันทึกเลย', h: '#/check' };
        case 'machine': return { c: 'warn', i: 'warn', t: t.name + 'ชำรุด' + (t.days > 1 ? ` ต่อเนื่อง ${t.days} วันที่ตรวจ` : ''), s: 'พบตั้งแต่ ' + thDate(t.since, true) + ' · ควรติดตามการซ่อม', h: '#/history' };
        case 'metric': return { c: 'warn', i: 'warn', t: `${t.name} ${fmtNum(t.value)} อยู่นอกเกณฑ์`, s: 'ผลตรวจวันที่ ' + thDate(t.date, true), h: '#/history' };
        case 'odor': return { c: 'warn', i: 'warn', t: 'น้ำมีกลิ่นเหม็น', s: 'ผลตรวจวันที่ ' + thDate(t.date, true), h: '#/history' };
        case 'labMissing': return { c: 'lab', i: 'file', t: 'ยังไม่ได้อัปโหลดผลแล็บเดือน ' + thMonth(t.month, true), s: 'แตะเพื่ออัปโหลด', h: '#/lab', m: t.month };
        case 'labFail': return { c: 'warn', i: 'flask', t: 'ผลแล็บเดือน ' + thMonth(t.month, true) + ' ไม่ผ่านเกณฑ์', s: 'ดูรายละเอียดในหน้าผลตรวจ', h: '#/lab', m: t.month };
        default: return null;
      }
    };
    const todos = (d.todo || []).map(todoInfo).filter(Boolean);
    const todoCard = `<section class="glass card up grow1" style="display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:18px">สิ่งที่ต้องติดตาม</h2>${todos.length ? `<span class="pill pill-warn">${todos.length} รายการ</span>` : ''}</div>
      ${todos.length ? todos.map((x) => `<a class="todo ${x.c}" href="${x.h}" ${x.m ? `data-lab-month="${x.m}"` : ''}>${ic(x.i, 20)}<span style="flex:1;min-width:0"><b>${esc(x.t)}</b><span class="xs">${esc(x.s)}</span></span>${ic('right', 16)}</a>`).join('')
        : `<div class="todo ok">${ic('check', 20)}<span style="flex:1"><b>ทุกอย่างเรียบร้อย</b><span class="xs">ไม่มีรายการค้าง</span></span></div>`}
    </section>`;

    const kpis = METRICS.map((m) => {
      const v = latest ? latest[m.k] : null; const e = evalMetric(m.k, v);
      const pct = e.st === 'none' ? 0 : Math.max(4, Math.min(100, ((Number(v) - m.scale[0]) / (m.scale[1] - m.scale[0])) * 100));
      const color = e.st === 'out' ? '#C2410C' : '#0E7C86';
      const pill = e.st === 'ok' ? '<span class="pill pill-ok">ผ่าน</span>' : e.st === 'out' ? '<span class="pill pill-warn">นอกเกณฑ์</span>' : '<span class="pill pill-none">ไม่ได้วัด</span>';
      return `<div class="glass kpi up" title="${esc(e.r.txt)}">
        <svg width="64" height="64" viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="none" stroke="#E3ECEF" stroke-width="7"/><circle class="ring" cx="32" cy="32" r="26" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-dasharray="163" stroke-dashoffset="${(163 * (1 - pct / 100)).toFixed(1)}"/></svg>
        <div style="min-width:0"><div class="small muted">${m.short}</div><div><span class="val">${fmtNum(v)}</span> <span class="xs muted">${m.unit}</span></div>${pill}</div></div>`;
    }).join('');

    /* ---- ไอเดีย 5: หน้าปัด pH ---- */
    const ph = latest ? latest.ph : null;
    const rp = rule('ph');
    const z1 = rp.min !== null ? Math.max(0, Math.min(100, rp.min / 14 * 100)) : 0;
    const z2 = rp.max !== null ? Math.max(z1, Math.min(100, rp.max / 14 * 100)) : 100;
    const phPct = ph === null ? 0 : Math.max(0, Math.min(100, ph / 14 * 100));
    const phSt = evalMetric('ph', ph).st;
    const arc = 'M30 105 A80 80 0 0 1 190 105';
    const gauge = `<section class="glass card up" style="display:flex;flex-direction:column;align-items:center;gap:4px">
      <div style="align-self:stretch;display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:18px">หน้าปัด pH</h2><span class="xs muted">${esc(rp.txt)}</span></div>
      <svg role="img" aria-label="หน้าปัด pH ${ph === null ? 'ไม่มีข้อมูล' : fmtNum(ph)}" width="220" height="128" viewBox="0 0 220 128">
        <path d="${arc}" pathLength="100" fill="none" stroke="#F6C9AE" stroke-width="16" stroke-dasharray="${z1.toFixed(2)} 200"/>
        <path d="${arc}" pathLength="100" fill="none" stroke="#7FD4C5" stroke-width="16" stroke-dasharray="0 ${z1.toFixed(2)} ${(z2 - z1).toFixed(2)} 200"/>
        <path d="${arc}" pathLength="100" fill="none" stroke="#F6C9AE" stroke-width="16" stroke-dasharray="0 ${z2.toFixed(2)} ${(100 - z2).toFixed(2)} 200"/>
        ${ph === null ? '' : `<g class="needle" style="transform:rotate(${(-90 + phPct * 1.8).toFixed(1)}deg)"><line x1="110" y1="105" x2="110" y2="36" stroke="#0B3D4F" stroke-width="4" stroke-linecap="round"/></g>`}
        <circle cx="110" cy="105" r="8" fill="#0B3D4F"/>
        <g font-size="10" fill="#4E6B77" font-family="IBM Plex Sans Thai"><text x="30" y="124" text-anchor="middle">0</text><text x="110" y="16" text-anchor="middle">7</text><text x="190" y="124" text-anchor="middle">14</text></g>
      </svg>
      <div><span style="font-family:var(--head);font-size:28px;font-weight:600">${fmtNum(ph)}</span> ${ph === null ? '<span class="pill pill-none">ไม่มีข้อมูล</span>' : phSt === 'out' ? '<span class="pill pill-warn">นอกเกณฑ์</span>' : '<span class="pill pill-ok">อยู่ในเกณฑ์</span>'}</div>
    </section>`;

    const labCard = `<a href="#/lab" class="glass card tile up" style="display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:center"><span style="font-family:var(--head);font-weight:600;font-size:17px">ผลตรวจจากศูนย์</span>
      <span style="width:34px;height:34px;border-radius:11px;background:var(--ind);display:flex;align-items:center;justify-content:center;box-shadow:0 6px 14px rgba(79,91,213,.35)">${ic('flask', 17, '#fff')}</span></div>
      ${(d.labRecent || []).map((m) => `<div class="lab-mini ${m.status === 'missing' ? 'missing' : ''}"><span style="flex:1;font-size:14px">${thMonth(m.month, true)}</span><span class="pill ${LAB_PILL[m.status]}">${m.status === 'missing' ? 'รอผล / ยังไม่อัปโหลด' : LAB_TXT[m.status]}</span></div>`).join('')}</a>`;

    /* ---- ไอเดีย 1: ปฏิทินการตรวจ ---- */
    const cal = d.calendar || [];
    const today = d.today || todayIso();
    const calTip = { ok: 'ตรวจแล้ว ปกติ', bad: 'พบค่าผิดปกติ', miss: 'ไม่ได้ตรวจ', future: 'ยังไม่ถึง' };
    const calendar = `<section class="glass card up grow1" style="min-width:290px">
      <div class="sec-title" style="margin-bottom:10px"><h2>ปฏิทินการตรวจ</h2><span class="xs muted">5 สัปดาห์ล่าสุด</span></div>
      <div class="cal">${['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map((w) => `<span class="cal-h">${w}</span>`).join('')}
        ${cal.map((c) => `<button type="button" class="cal-d ${c.status} ${c.date === today ? 'today' : ''}" data-cal="${c.date}" title="${thDate(c.date, true)} · ${calTip[c.status]}${c.n > 1 ? ' (' + c.n + ' รอบ)' : ''}" ${c.status === 'future' ? 'disabled' : ''}>${Number(c.date.slice(8))}</button>`).join('')}</div>
      <div class="legend" style="margin-top:12px"><span><i style="background:var(--teal)"></i>ปกติ</span><span><i style="background:#F08A4B"></i>พบค่าผิดปกติ</span><span><i style="border:1.5px dashed #8F99E8"></i>ไม่ได้ตรวจ</span></div>
    </section>`;

    /* ---- ไอเดีย 4: อัตราผ่านเกณฑ์เดือนนี้ ---- */
    const rates = (d.monthRates || []).filter((r) => r.n > 0);
    const rateCard = `<section class="glass card up grow1" style="min-width:290px">
      <div class="sec-title" style="margin-bottom:12px"><h2>อัตราผ่านเกณฑ์เดือนนี้</h2><span class="xs muted">ตรวจแล้ว ${d.monthDays} วัน</span></div>
      ${rates.length ? `<div style="display:flex;flex-direction:column;gap:14px">${rates.map((r) => {
        const m = METRICS.find((x) => x.k === r.k); const good = r.pct >= 90;
        return `<div><div style="display:flex;justify-content:space-between;align-items:baseline;font-size:14px;margin-bottom:6px"><span>${m ? m.name : r.k} <span class="xs muted">· ผ่าน ${r.ok}/${r.n} ครั้ง</span></span><b style="color:${good ? 'var(--ok-fg)' : 'var(--bad-fg)'}">${r.pct}%</b></div>
          <div class="rate"><i style="width:${r.pct}%;background:${good ? 'var(--teal)' : '#F08A4B'}"></i></div></div>`;
      }).join('')}</div>` : '<div class="empty">ยังไม่มีข้อมูลการตรวจในเดือนนี้</div>'}
    </section>`;

    const machines = MACHINES.map((m) => {
      const st = latest ? latest[m.k] : '';
      const bad = st === 'ชำรุด';
      return `<div class="machine ${bad ? 'bad' : ''}"><div class="mi">${ic(bad ? 'warn' : m.icon, 22)}</div><div style="flex:1;font-weight:500">${m.name}</div>
        <span class="pill ${bad ? 'pill-bad' : st ? 'pill-ok' : 'pill-none'}" style="font-size:13px;padding:4px 12px">${esc(st || 'ไม่มีข้อมูล')}</span></div>`;
    }).join('');

    el.classList.toggle('no-anim', !!refresh);
    el.innerHTML = head + `
      <div class="row">${hero}${todoCard}</div>
      <div class="small muted" style="margin-bottom:-8px">${latest ? 'ค่าตรวจวัดล่าสุด · ' + thDate(latest.date, true) : ''}</div>
      <section class="kpis">${kpis}</section>
      <div class="row">
        <section class="glass card grow2 up">
          <div class="sec-title"><div><h2>กราฟแนวโน้ม</h2><div class="small muted" id="trendRule"></div></div>
            <div style="display:flex;flex-wrap:wrap;gap:8px">
              <div class="tabs" role="group" aria-label="ช่วงเวลา">${[7, 30, 90].map((r) => `<button type="button" data-r="${r}" class="${r === state.trendRange ? 'on' : ''}">${r} วัน</button>`).join('')}</div>
              <div class="tabs" role="group" aria-label="เลือกค่าที่แสดง">${METRICS.map((m) => `<button type="button" data-m="${m.k}" class="${m.k === state.trendMetric ? 'on' : ''}">${m.short}</button>`).join('')}</div>
            </div></div>
          <div id="chart"></div>
          <div class="legend" style="margin-top:6px"><span><i style="background:var(--teal);height:3px"></i>ค่ารายวัน</span><span><i style="border-top:2px dashed #0B3D4F;height:0;border-radius:0"></i>ค่าเฉลี่ย 7 วัน</span><span><i style="background:#C2410C;border-radius:50%"></i>นอกเกณฑ์</span><span><i style="background:#DDF3EC"></i>ช่วงเกณฑ์</span></div>
        </section>
        <div class="grow1" style="display:flex;flex-direction:column;gap:20px">${gauge}${labCard}</div>
      </div>
      <div class="row">${calendar}${rateCard}
        <section class="glass card grow1 up" style="display:flex;flex-direction:column;gap:12px;min-width:290px"><h2 style="font-size:18px">สถานะเครื่องจักร</h2>${machines}
          ${latest && latest.note ? `<div class="small" style="padding:10px 12px;border-radius:12px;background:rgba(14,124,134,.06)"><b>หมายเหตุล่าสุด:</b> ${esc(latest.note)}</div>` : ''}</section>
      </div>
      <section class="glass card up"><div class="sec-title"><h2>บันทึกล่าสุด</h2><a href="#/history" class="small" style="text-decoration:none;font-weight:500">ดูทั้งหมด →</a></div>${recordsView(d.recent)}</section>`;

    const series = d.series || [];
    const drawChart = () => {
      const m = METRICS.find((x) => x.k === state.trendMetric);
      $('#trendRule', el).textContent = m.name + ' · ' + state.trendRange + ' วันล่าสุด · ' + rule(m.k).txt;
      $('#chart', el).innerHTML = chartSvg(series, m, state.trendRange, today);
    };
    $$('[data-m]', el).forEach((b) => b.addEventListener('click', () => {
      state.trendMetric = b.dataset.m; $$('[data-m]', el).forEach((x) => x.classList.toggle('on', x === b)); drawChart();
    }));
    $$('[data-r]', el).forEach((b) => b.addEventListener('click', () => {
      state.trendRange = Number(b.dataset.r); $$('[data-r]', el).forEach((x) => x.classList.toggle('on', x === b)); drawChart();
    }));
    $$('[data-cal]', el).forEach((b) => b.addEventListener('click', () => {
      if (b.classList.contains('miss')) { if (b.dataset.cal === today) location.hash = '#/check'; else toast('วันที่ ' + thDate(b.dataset.cal, true) + ' ไม่มีบันทึกการตรวจ'); return; }
      Object.assign(state.hist, { from: b.dataset.cal, to: b.dataset.cal, q: '', page: 1 });
      location.hash = '#/history';
    }));
    $$('[data-lab-month]', el).forEach((a) => a.addEventListener('click', () => {
      const [y, mo] = a.dataset.labMonth.split('-').map(Number); state.labYear = y; state.labSel = mo - 1;
    }));
    drawChart();
    bindRecordButtons(el, d.recent);
  }

  const dayDiff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);

  /* ---- ไอเดีย 2: กราฟแนวโน้มตามช่วงเวลา + ค่าเฉลี่ย 7 วัน ---- */
  function chartSvg(series, m, range, today) {
    const start = isoOf(new Date(Date.parse(today) - (range - 1) * 864e5 + new Date().getTimezoneOffset() * 6e4));
    const pts = series.filter((r) => r.date >= start && r.date <= today && r[m.k] !== null && r[m.k] !== undefined)
      .map((r) => ({ x: dayDiff(r.date, start), v: Number(r[m.k]), d: r.date }));
    if (pts.length < 2) return `<div class="empty">ช่วง ${range} วันนี้มีข้อมูล ${m.name} ไม่พอวาดกราฟ (ต้องมีอย่างน้อย 2 ครั้ง)</div>`;
    const r = rule(m.k);
    const W = isMobile() ? 360 : 640, H = 230, L = isMobile() ? 34 : 44, R = 14, T = 18, B = 184;
    const vals = pts.map((p) => p.v);
    let lo = Math.min(...vals, r.min !== null ? r.min : Infinity), hi = Math.max(...vals, r.max !== null ? r.max : -Infinity);
    if (lo === hi) { lo -= 1; hi += 1; }
    const padv = (hi - lo) * 0.12; lo -= padv; hi += padv;
    const span = Math.max(range - 1, 1);
    const X = (x) => L + (x / span) * (W - L - R);
    const Y = (v) => B - ((v - lo) / (hi - lo)) * (B - T);
    const pathOf = (arr) => arr.map((p, k) => (k ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
    const line = pathOf(pts);
    const area = line + ` L${X(pts[pts.length - 1].x).toFixed(1)} ${B} L${X(pts[0].x).toFixed(1)} ${B} Z`;
    const avg = pts.map((p) => { const w = pts.filter((q) => q.x <= p.x && q.x > p.x - 7); return { x: p.x, v: w.reduce((a, q) => a + q.v, 0) / w.length }; });
    let band = '';
    if (r.min !== null || r.max !== null) {
      const y1 = Y(r.max !== null ? Math.min(r.max, hi) : hi), y2 = Y(r.min !== null ? Math.max(r.min, lo) : lo);
      band = `<rect x="${L}" y="${y1.toFixed(1)}" width="${W - L - R}" height="${Math.max(0, y2 - y1).toFixed(1)}" rx="6" fill="#DDF3EC" opacity=".8"/>`;
    }
    const ticks = [hi - padv, (hi + lo) / 2, lo + padv].map((v) => `<text x="${L - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${+v.toFixed(2)}</text><line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#DCE6E9" stroke-dasharray="4 6"/>`).join('');
    const mid = isoOf(new Date(Date.parse(start) + Math.floor(span / 2) * 864e5 + new Date().getTimezoneOffset() * 6e4));
    const xl = [[0, start, 'start'], [Math.floor(span / 2), mid, 'middle'], [span, today, 'end']]
      .map(([x, dt, a]) => `<text x="${X(x).toFixed(1)}" y="${B + 24}" text-anchor="${a}">${thDate(dt)}</text>`).join('');
    const dots = pts.map((p) => {
      const out = evalMetric(m.k, p.v).st === 'out';
      if (!out && range > 30) return '';
      return `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${out ? 5.5 : 3.5}" fill="${out ? '#C2410C' : '#fff'}" stroke="${out ? '#fff' : '#0E7C86'}" stroke-width="2"><title>${thDate(p.d)}: ${fmtNum(p.v)} ${m.unit}</title></circle>`;
    }).join('');
    return `<svg role="img" aria-label="กราฟแนวโน้ม ${esc(m.name)} ${range} วัน" width="100%" height="230" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="display:block">
      <defs><linearGradient id="gfill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E7C86" stop-opacity=".28"/><stop offset="1" stop-color="#0E7C86" stop-opacity="0"/></linearGradient></defs>
      ${band}<g font-size="11" fill="#4E6B77" font-family="IBM Plex Sans Thai">${ticks}${xl}</g>
      <path d="${area}" fill="url(#gfill)"/><path class="chart-line" pathLength="1" d="${line}" fill="none" stroke="#0E7C86" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${pathOf(avg)}" fill="none" stroke="#0B3D4F" stroke-width="2" stroke-dasharray="6 5" opacity=".55"/>${dots}</svg>`;
  }

  /* ---------- ตาราง/การ์ด บันทึกการตรวจ (ใช้ร่วมกัน) ---------- */
  function cellVal(rec, k) {
    const st = evalMetric(k, rec[k]).st;
    return `<td class="${st === 'out' ? 'warn' : ''}">${fmtNum(rec[k])}</td>`;
  }
  const mPill = (v) => `<span class="pill ${v === 'ชำรุด' ? 'pill-bad' : v ? 'pill-ok' : 'pill-none'}">${esc(v || '–')}</span>`;
  const editedTag = (r) => (r.edited ? `<span class="pill pill-ind" title="${esc(r.edited)}" style="margin-left:6px">แก้ไขแล้ว</span>` : '');
  const recBtns = (r, i) => `${r.photo ? `<button class="btn btn-icon" data-photo="${esc(r.photo)}" aria-label="ดูรูปถ่าย">${ic('camera')}</button>` : ''}${r.canEdit ? `<button class="btn btn-icon" data-edit-i="${i}" aria-label="แก้ไขบันทึก ${thDate(r.date)}">${ic('edit')}</button>` : ''}`;
  function recordsView(items) {
    if (!items || !items.length) return '<div class="empty">ยังไม่มีบันทึกการตรวจ</div>';
    const table = `<div class="table-wrap"><table class="tbl"><thead><tr><th>วันที่ตรวจ</th><th>เติมอากาศ</th><th>โอโซน</th><th>คลอรีน</th><th>สี / กลิ่น</th><th>pH</th><th>อุณหภูมิ</th><th>คลอรีนอิสระ</th><th>DO</th><th>SV30</th><th>ผู้รายงาน</th><th></th></tr></thead><tbody>
      ${items.map((r, i) => `<tr><td style="white-space:nowrap">${thDate(r.date)}<div class="xs muted">${esc((r.ts || '').slice(11, 16))}</div></td><td>${mPill(r.air)}</td><td>${mPill(r.ozone)}</td><td>${mPill(r.chlorine)}</td>
        <td>${esc(r.color)} · ${esc(r.odor)}</td>${cellVal(r, 'ph')}${cellVal(r, 'temp')}${cellVal(r, 'fcl')}${cellVal(r, 'do')}${cellVal(r, 'sv30')}
        <td>${esc(r.reporter)}${editedTag(r)}${r.note ? `<div class="xs muted" style="max-width:220px">${esc(r.note)}</div>` : ''}</td>
        <td><div style="display:flex;gap:6px;justify-content:flex-end">${recBtns(r, i)}</div></td></tr>`).join('')}
      </tbody></table></div>`;
    const cards = `<div class="cards">${items.map((r, i) => {
      const [y, m, d] = r.date.split('-').map(Number); const al = recordAlerts(r);
      return `<div class="rec"><div class="day"><b>${d}</b><span class="xs muted">${TH_M[m - 1]} ${String(y + 543).slice(-2)}</span><span style="display:block;width:8px;height:8px;border-radius:50%;margin:6px auto 0;background:${al.length ? '#C2410C' : '#0E7C86'}"></span></div>
        <div style="flex:1;min-width:0;font-size:13px;line-height:1.6"><div>pH ${fmtNum(r.ph)} · คลอรีน ${fmtNum(r.fcl)} · DO ${fmtNum(r.do)} · ${fmtNum(r.temp)}°C</div>
        <div class="muted">${esc(r.color)} · ${esc(r.odor)} · ${esc(r.reporter)}${editedTag(r)}</div>
        ${al.length ? `<div style="color:var(--bad-fg);font-weight:500">${al.map(esc).join(' · ')}</div>` : ''}
        ${r.note ? `<div class="muted">หมายเหตุ: ${esc(r.note)}</div>` : ''}</div>
        <div style="display:flex;flex-direction:column;gap:6px">${recBtns(r, i)}</div></div>`;
    }).join('')}</div>`;
    return table + cards;
  }
  const bindRecordButtons = (el, items) => {
    $$('[data-photo]', el).forEach((b) => b.addEventListener('click', () => openRemoteFile('photoFile', b.dataset.photo, false)));
    $$('[data-edit-i]', el).forEach((b) => b.addEventListener('click', () => {
      const rec = items && items[Number(b.dataset.editI)];
      if (!rec) return;
      state.editRec = rec; state.editFrom = location.hash || '#/dashboard';
      location.hash = '#/check?edit=' + rec.row;
    }));
  };

  /* ================= หน้า: บันทึกการตรวจ ================= */
  const newForm = () => ({ date: todayIso(), air: '', ozone: '', chlorine: '', color: '', odor: '', ph: '', temp: '', fcl: '', do: '', sv30: '', note: '', photo: null, skip: false });

  const formFromRec = (r) => {
    const str = (v) => (v === null || v === undefined ? '' : String(v));
    return { date: r.date, air: r.air, ozone: r.ozone, chlorine: r.chlorine, color: r.color, odor: r.odor,
      ph: str(r.ph), temp: str(r.temp), fcl: str(r.fcl), do: str(r.do), sv30: str(r.sv30), note: r.note || '',
      photo: null, keepPhoto: r.photo || '', removePhoto: false, skip: r.do === null && r.sv30 === null };
  };

  async function pageCheck(el) {
    if (!state.settings) { state.settings = await api('settingsGet'); }
    const wantEdit = /[?&]edit=/.test(location.hash);
    const rec = wantEdit ? state.editRec : null;
    if (wantEdit && !rec) { location.replace('#/history'); return; }
    if (!wantEdit) state.editRec = null;
    if (rec) $('#mTitle').textContent = 'แก้ไขบันทึกการตรวจ';
    const f = rec ? formFromRec(rec) : (state.form || (state.form = newForm()));
    const u = state.user || {};
    const colors = COLORS.slice();
    if (f.color && !colors.some((c) => c[0] === f.color)) colors.push([f.color, '#D5DDD8']);
    const odors = ODORS.slice();
    if (f.odor && odors.indexOf(f.odor) < 0) odors.push(f.odor);
    const back = state.editFrom || '#/history';
    el.innerHTML = (rec
      ? pageHead('แก้ไขข้อมูลแล้วกดบันทึกการแก้ไข ระบบจะเก็บประวัติการแก้ไขไว้', 'แก้ไขบันทึกการตรวจ') +
        `<div class="edit-bar up">${ic('edit', 20)}<div style="flex:1;min-width:200px">กำลังแก้ไขบันทึกวันที่ <b>${thDate(rec.date, true)}</b> · บันทึกโดย <b>${esc(rec.reporter)}</b>${rec.edited ? `<div class="xs">${esc(rec.edited)}</div>` : ''}</div><a class="btn" href="${esc(back)}" id="fCancel">ยกเลิก</a></div>`
      : pageHead('กรอกให้ครบทุกหัวข้อ ระบบจะเตือนทันทีเมื่อค่าอยู่นอกเกณฑ์', 'บันทึกการตรวจระบบบำบัดน้ำเสีย')) + `
    <div class="row" style="align-items:flex-start">
      <div style="flex:999 1 560px;min-width:0;display:flex;flex-direction:column;gap:18px">
        <section class="glass card up">
          <div class="step"><span>1</span><h2>ข้อมูลการตรวจ</h2></div>
          <div class="grid2">
            <label class="field">วันที่ตรวจ<span class="input"><input type="date" id="fDate" value="${esc(f.date)}" max="${todayIso()}"></span></label>
            <label class="field">ผู้รายงาน<span class="input" style="background:rgba(246,249,250,.9)"><input value="${esc(rec ? rec.reporter : u.displayName)}" readonly><span class="xs muted">${rec ? 'ผู้บันทึกเดิม' : 'จากบัญชีที่ล็อกอิน'}</span></span></label>
          </div>
        </section>
        <section class="glass card up">
          <div class="step"><span>2</span><h2>สถานะเครื่องจักร</h2></div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${MACHINES.map((m) => `<div class="mrow" data-mrow="${m.k}"><div class="name">${m.name}</div>
              <div class="chips seg2" role="group" aria-label="${m.name}" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;min-width:220px">
              ${['ปกติ', 'ชำรุด'].map((o) => `<button type="button" class="chip" data-g="${m.k}" data-v="${o}">${o}</button>`).join('')}</div></div>`).join('')}
          </div>
        </section>
        <section class="glass card up">
          <div class="step"><span>3</span><h2>ลักษณะน้ำ</h2></div>
          <div class="field" style="margin-bottom:8px">สีของน้ำ</div>
          <div class="chips col2" role="group" aria-label="สีของน้ำ" style="margin-bottom:18px">${colors.map(([c, col]) => `<button type="button" class="chip" data-g="color" data-v="${c}"><span class="dot" style="background:${col}"></span>${c}</button>`).join('')}</div>
          <div class="field" style="margin-bottom:8px">กลิ่นของน้ำ</div>
          <div class="chips" role="group" aria-label="กลิ่นของน้ำ">${odors.map((o) => `<button type="button" class="chip" data-g="odor" data-v="${o}">${o}</button>`).join('')}</div>
        </section>
        <section class="glass card up">
          <div class="step"><span>4</span><h2>ค่าตรวจวัดคุณภาพน้ำ</h2></div>
          <div class="nums">${METRICS.map((m) => `<label class="num field" data-num="${m.k}">${m.name}
            <span class="input"><input type="number" step="0.01" inputmode="decimal" data-k="${m.k}" value="${esc(f[m.k])}" placeholder="–"><span class="small muted">${m.unit}</span></span>
            <div class="hint"></div></label>`).join('')}</div>
          <label style="display:flex;align-items:center;gap:10px;margin-top:16px;font-size:14px;color:var(--muted)"><input type="checkbox" id="fSkip" ${f.skip ? 'checked' : ''} style="width:18px;height:18px;accent-color:#0E7C86">${rec ? 'ไม่ได้วัด DO / SV30' : 'วันนี้ไม่ได้วัด DO / SV30'} (บันทึกเป็น “-”)</label>
        </section>
        <section class="glass card up">
          <div class="step"><span>5</span><h2>หมายเหตุ &amp; รูปถ่าย <span class="small muted" style="font-weight:400">(ไม่บังคับ)</span></h2></div>
          <label class="field">หมายเหตุ / ปัญหาที่พบ<textarea class="ta" id="fNote" rows="3" placeholder="เช่น เครื่องโอโซนไม่ทำงาน แจ้งช่างแล้ว">${esc(f.note)}</textarea></label>
          <input type="file" id="fPhoto" accept="image/*" capture="environment" hidden>
          <div id="photoBox" style="margin-top:12px"></div>
        </section>
      </div>
      <aside style="flex:1 1 300px;min-width:0" class="summary up">
        <div class="small" style="color:#A9D9DD">ความครบถ้วน</div>
        <div style="display:flex;align-items:baseline;gap:6px;margin:6px 0 14px"><span style="font-family:var(--head);font-size:40px;font-weight:600" id="sPct">0</span><span style="color:#A9D9DD" id="sTxt"></span></div>
        <div class="progress"><i id="sBar" style="width:0"></i></div>
        <div id="sAlerts" style="display:flex;flex-direction:column;gap:10px;margin-top:20px"></div>
        <button class="btn btn-lg btn-block" id="fSubmit" style="margin-top:22px;border:0;background:#5CC8D0;color:#0B3D4F;font-weight:600">${ic('check', 18, 'currentColor', 2.4)}${rec ? 'บันทึกการแก้ไข' : 'บันทึกผลการตรวจ'}</button>
        ${rec && isAdmin() ? `<button class="btn btn-block" id="fDelete" style="margin-top:10px;background:transparent;border:1.5px solid rgba(253,186,140,.5);color:#FDD5B5">${ic('trash', 16)}ลบบันทึกนี้</button>` : ''}
        <div class="xs" style="margin-top:10px;color:#8CC4C9;text-align:center">ข้อมูลจะถูกเขียนลง Google Sheets พร้อมประทับเวลา</div>
      </aside>
    </div>`;

    const refresh = () => {
      $$('[data-g]', el).forEach((b) => {
        const on = f[b.dataset.g] === b.dataset.v;
        b.classList.toggle('on', on);
        b.classList.toggle('bad', on && (b.dataset.v === 'ชำรุด' || b.dataset.v === 'มีกลิ่นเหม็น'));
      });
      MACHINES.forEach((m) => $(`[data-mrow="${m.k}"]`, el).classList.toggle('bad', f[m.k] === 'ชำรุด'));
      const alerts = [];
      let filled = 0;
      METRICS.forEach((m) => {
        const box = $(`[data-num="${m.k}"]`, el);
        const skipped = f.skip && (m.k === 'do' || m.k === 'sv30');
        $('input', box).disabled = skipped;
        const e = evalMetric(m.k, f[m.k]);
        box.classList.toggle('ok', !skipped && e.st === 'ok'); box.classList.toggle('out', !skipped && e.st === 'out');
        $('.hint', box).textContent = skipped ? 'ไม่ได้วัดวันนี้' : e.st === 'out' ? 'นอกเกณฑ์ · ' + e.r.txt : e.st === 'ok' ? 'อยู่ในเกณฑ์ · ' + e.r.txt : e.r.txt;
        if (skipped || e.st !== 'none') filled++;
        if (!skipped && e.st === 'out') alerts.push(`${m.name} = ${f[m.k]} อยู่นอกเกณฑ์ (${e.r.txt})`);
      });
      MACHINES.forEach((m) => { if (f[m.k] === 'ชำรุด') alerts.unshift(m.name + ' ชำรุด — ควรแจ้งซ่อม'); });
      if (f.odor === 'มีกลิ่นเหม็น') alerts.push('น้ำมีกลิ่นเหม็น');
      const total = 3 + 2 + METRICS.length;
      const done = MACHINES.filter((m) => f[m.k]).length + (f.color ? 1 : 0) + (f.odor ? 1 : 0) + filled;
      const pct = Math.round((done / total) * 100);
      $('#sPct').textContent = pct; $('#sTxt').textContent = `% · ${done}/${total} หัวข้อ`; $('#sBar').style.width = pct + '%';
      $('#sAlerts').innerHTML = alerts.length ? alerts.map((a) => `<div class="alert">${ic('warn', 18, '#FDBA8C')}<span>${esc(a)}</span></div>`).join('')
        : `<div class="alert ok">${ic('check', 18, '#7FE3E9')}<span>${done === total ? 'ทุกค่าอยู่ในเกณฑ์ พร้อมบันทึก' : 'ยังไม่พบค่าผิดปกติ'}</span></div>`;
      f._alerts = alerts; f._done = done === total;
    };
    const renderPhoto = () => {
      if (!f.photo && f.keepPhoto && !f.removePhoto) {
        $('#photoBox', el).innerHTML = `<div class="photo-prev"><div style="width:88px;height:88px;border-radius:14px;background:var(--ok-bg);display:flex;align-items:center;justify-content:center;color:var(--teal)">${ic('camera', 30)}</div>
          <div style="flex:1;display:flex;flex-wrap:wrap;gap:8px"><span class="small muted" style="flex:1 1 100%">มีรูปถ่ายเดิมแนบอยู่</span>
          <button type="button" class="btn" id="photoView">${ic('eye', 16)}ดูรูป</button><button type="button" class="btn" id="photoAdd">${ic('camera', 16)}เปลี่ยนรูป</button><button type="button" class="btn" id="photoDel">${ic('trash', 16)}ลบรูป</button></div></div>`;
        $('#photoView', el).addEventListener('click', () => openRemoteFile('photoFile', f.keepPhoto, false));
        $('#photoAdd', el).addEventListener('click', () => $('#fPhoto', el).click());
        $('#photoDel', el).addEventListener('click', () => { f.removePhoto = true; renderPhoto(); });
        return;
      }
      $('#photoBox', el).innerHTML = f.photo
        ? `<div class="photo-prev"><img src="${f.photo.preview}" alt="รูปที่แนบ"><div style="flex:1" class="small muted">แนบรูปแล้ว (${fmtSize(f.photo.data.length * 0.75)})</div><button type="button" class="btn" id="photoDel">${ic('trash', 16)}ลบรูป</button></div>`
        : `<button type="button" class="photo-btn" id="photoAdd">${ic('camera', 22)}ถ่ายรูป / แนบรูปบ่อบำบัด (เก็บใน Google Drive)</button>`;
      const add = $('#photoAdd', el); if (add) add.addEventListener('click', () => $('#fPhoto', el).click());
      const del = $('#photoDel', el); if (del) del.addEventListener('click', () => { f.photo = null; renderPhoto(); });
    };

    $$('[data-g]', el).forEach((b) => b.addEventListener('click', () => { f[b.dataset.g] = b.dataset.v; refresh(); }));
    $$('[data-k]', el).forEach((i) => i.addEventListener('input', () => { f[i.dataset.k] = i.value; refresh(); }));
    $('#fDate', el).addEventListener('change', (e) => { f.date = e.target.value; });
    $('#fNote', el).addEventListener('input', (e) => { f.note = e.target.value; });
    $('#fSkip', el).addEventListener('change', (e) => { f.skip = e.target.checked; refresh(); });
    $('#fPhoto', el).addEventListener('change', async (e) => {
      const file = e.target.files[0]; e.target.value = '';
      if (!file) return;
      try { f.photo = await compressImage(file); renderPhoto(); } catch (ex) { toast(ex.message, true); }
    });
    $('#fSubmit', el).addEventListener('click', async () => {
      if (!f.date) return toast('กรุณาเลือกวันที่ตรวจ', true);
      if (MACHINES.some((m) => !f[m.k])) return toast('กรุณาเลือกสถานะเครื่องจักรให้ครบ 3 เครื่อง', true);
      if (!f.color || !f.odor) return toast('กรุณาเลือกสีและกลิ่นของน้ำ', true);
      const missing = METRICS.filter((m) => !(f.skip && (m.k === 'do' || m.k === 'sv30')) && numOrNull(f[m.k]) === null);
      if (missing.length && !(await confirmBox('ยังกรอกค่าไม่ครบ', 'ยังไม่ได้กรอก: <b>' + missing.map((m) => esc(m.name)).join(', ') + '</b><br>ระบบจะบันทึกเป็น “-” ต้องการบันทึกต่อหรือไม่?', 'บันทึกต่อ'))) return;
      if (f._alerts.length && !(await confirmBox('พบค่าผิดปกติ ' + f._alerts.length + ' รายการ', f._alerts.map(esc).join('<br>') + '<br><br>ตรวจสอบตัวเลขอีกครั้ง หากถูกต้องแล้วกดยืนยัน', 'ยืนยันบันทึก'))) return;
      const sbtn = $('#fSubmit', el); btnBusy(sbtn, true);
      try {
        const p = { date: f.date, air: f.air, ozone: f.ozone, chlorine: f.chlorine, color: f.color, odor: f.odor, note: f.note };
        METRICS.forEach((m) => { p[m.k] = f.skip && (m.k === 'do' || m.k === 'sv30') ? '' : f[m.k]; });
        if (f.photo) p.photo = { data: f.photo.data, mime: f.photo.mime };
        if (rec) {
          Object.assign(p, { row: rec.row, ts: rec.ts, removePhoto: !!f.removePhoto && !f.photo });
          await api('updateCheck', p);
          cacheDrop('dash', 'hist');
          state.editRec = null;
          await successPop('แก้ไขบันทึกเรียบร้อย', thDate(f.date, true) + ' · เก็บประวัติการแก้ไขแล้ว');
          location.hash = back;
          return;
        }
        await api('saveCheck', p);
        state.form = null;
        cacheDrop('dash', 'hist');
        await successPop('บันทึกผลการตรวจเรียบร้อย', thDate(f.date, true) + ' · บันทึกลง Google Sheets แล้ว');
        location.hash = '#/dashboard';
      } catch (ex) { btnBusy(sbtn, false); toast(ex.message, true); }
    });
    const del = $('#fDelete', el);
    if (del) del.addEventListener('click', async () => {
      if (!(await confirmBox('ลบบันทึกการตรวจ', `ลบบันทึกวันที่ <b>${thDate(rec.date, true)}</b> ของ ${esc(rec.reporter)}?<br>ระบบจะเก็บสำเนาข้อมูลไว้ในชีต EditLog`, 'ลบบันทึก', true))) return;
      btnBusy(del, true, 'กำลังลบ…');
      try {
        await api('deleteCheck', { row: rec.row, ts: rec.ts });
        cacheDrop('dash', 'hist'); state.editRec = null;
        toast('ลบบันทึกแล้ว'); location.hash = back;
      } catch (e) { btnBusy(del, false); toast(e.message, true); }
    });
    renderPhoto(); refresh();
  }

  /* ================= หน้า: ผลตรวจจากศูนย์ ================= */
  async function pageLab(el, alive) {
    const now = new Date(); const cy = now.getFullYear();
    const years = [cy, cy - 1, cy - 2, cy - 3];
    el.innerHTML = pageHead('เอกสารผลตรวจรายเดือน · เก็บใน Google Drive', 'ผลตรวจจากศูนย์ตรวจคุณภาพน้ำ',
      `<label class="btn" style="cursor:default">ปี <select id="labYear" aria-label="เลือกปี" style="border:0;outline:0;background:transparent;font-weight:600">${years.map((y) => `<option value="${y}" ${y === state.labYear ? 'selected' : ''}>${y + 543}</option>`).join('')}</select></label>
       <button class="btn btn-primary" data-upload>${ic('upload', 18, 'currentColor', 2.2)}อัปโหลดผลตรวจ</button>`) +
      `<div class="only-mobile" style="display:flex;gap:10px"><label class="btn" style="flex:1">ปี <select id="labYearM" style="border:0;outline:0;background:transparent;font-weight:600">${years.map((y) => `<option value="${y}" ${y === state.labYear ? 'selected' : ''}>${y + 543}</option>`).join('')}</select></label>
       <button class="btn btn-primary" style="flex:2" data-upload>${ic('upload', 18, 'currentColor', 2.2)}อัปโหลดผลตรวจ</button></div>
       <div id="labBody"></div>`;
    ['#labYear', '#labYearM'].forEach((s) => $(s, el).addEventListener('change', (e) => {
      state.labYear = Number(e.target.value); state.labSel = state.labYear === cy ? now.getMonth() : 0; loadLab();
    }));
    $$('[data-upload]', el).forEach((b) => b.addEventListener('click', () => uploadModal()));

    const lkey = () => 'lab:' + state.labYear;
    async function loadLab(force) {
      if (force) cacheDrop(lkey());
      const box = $('#labBody', el);
      if (!cacheGet(lkey()) && box) box.innerHTML = `<div class="stats">${skel(84, 4)}</div><div style="margin-top:20px">${skel(320)}</div>`;
      const year = state.labYear;
      await swr(lkey(), 'labList', { year }, (d, refresh) => {
        if (year !== state.labYear || !alive()) return;
        state.lab = d; renderLab(refresh);
      }, alive);
    }
    function detailHtml() {
      const L = state.lab; const m = L.months[state.labSel];
      const files = m.files.map((f) => `<div style="display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:18px;background:rgba(255,255,255,.7)">
          <div class="file"><div class="ft"><b>${f.mimeType === 'application/pdf' ? 'PDF' : 'IMG'}</b></div>
            <div style="flex:1;min-width:0"><div class="fn">${esc(f.fileName)}</div><div class="xs muted">${f.receivedDate ? 'รับผล ' + thDate(f.receivedDate) + ' · ' : ''}${esc(f.uploadedBy)} · ${fmtSize(f.size)}</div></div>
            <span class="pill ${LAB_PILL[f.result]}">${LAB_TXT[f.result]}</span></div>
          ${f.lab || f.note ? `<div class="small" style="color:#33505C;line-height:1.6">${f.lab ? esc(f.lab) : ''}${f.note ? (f.lab ? ' · ' : '') + esc(f.note) : ''}</div>` : ''}
          <div class="file-actions"><button class="btn btn-primary" data-view="${esc(f.id)}" style="height:44px">${ic('eye')}เปิดดู</button><button class="btn" data-dl="${esc(f.id)}" style="height:44px">${ic('download')}ดาวน์โหลด</button></div>
          ${isAdmin() ? `<button class="small" data-del="${esc(f.id)}" style="align-self:flex-end;border:0;background:transparent;color:var(--bad-fg);cursor:pointer;padding:6px">${ic('trash', 14)} ลบไฟล์</button>` : ''}
        </div>`).join('');
      return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
              <div><div class="small muted">เดือนที่เลือก</div><div style="font-family:var(--head);font-size:22px;font-weight:600">${thMonth(m.month, true)}</div></div>
              <span class="pill ${LAB_PILL[m.status]}" style="font-size:13px;padding:6px 14px">${LAB_TXT[m.status]}</span></div>
            ${m.files.length ? files : `<div style="padding:28px 20px;border-radius:16px;border:2px dashed var(--ind-line);background:rgba(79,91,213,.05);text-align:center">
              ${ic('file', 40, '#4F5BD5', 1.6)}<div style="font-weight:500;margin-top:8px">ยังไม่มีผลตรวจของเดือนนี้</div><div class="small muted">อัปโหลดไฟล์ PDF หรือรูปถ่ายเอกสาร</div></div>`}
            <button class="btn ${m.files.length ? '' : 'btn-ind'}" data-upload-month="${m.month}">${ic('upload')}${m.files.length ? 'อัปโหลดไฟล์เพิ่ม / แทนผลเดิม' : 'อัปโหลดผลตรวจเดือนนี้'}</button>`;
    }
    function bindDetail() {
      const box = $('#labDetail', el);
      $$('[data-view]', box).forEach((b) => b.addEventListener('click', () => openRemoteFile('labFile', b.dataset.view, false)));
      $$('[data-dl]', box).forEach((b) => b.addEventListener('click', () => openRemoteFile('labFile', b.dataset.dl, true)));
      $$('[data-del]', box).forEach((b) => b.addEventListener('click', async () => {
        if (!(await confirmBox('ลบไฟล์ผลตรวจ', 'ไฟล์จะถูกย้ายไปถังขยะของ Google Drive และลบรายการออกจากระบบ', 'ลบไฟล์', true))) return;
        loading(true);
        try { await api('labDelete', { id: b.dataset.del }); cacheDrop('dash'); toast('ลบไฟล์แล้ว'); await loadLab(true); } catch (e) { toast(e.message, true); } finally { loading(false); }
      }));
      $$('[data-upload-month]', box).forEach((b) => b.addEventListener('click', () => uploadModal(b.dataset.uploadMonth)));
    }
    function renderLab(refresh) {
      const L = state.lab; const s = L.summary;
      const isCur = L.year === cy;
      const tiles = L.months.map((m, i) => {
        const future = isCur && i > now.getMonth() && m.status === 'missing';
        const sub = future ? 'ยังไม่ถึง' : LAB_TXT[m.status] + (m.files.length > 1 ? ` · ${m.files.length} ไฟล์` : '');
        return `<button type="button" class="mo ${m.status} ${future ? 'future' : ''} ${i === state.labSel ? 'sel' : ''}" data-i="${i}">
          <span class="top"><b>${TH_M[i]}</b><span class="d"></span></span><span class="s">${sub}</span></button>`;
      }).join('');
      const body = $('#labBody', el);
      body.classList.toggle('no-anim', !!refresh);
      body.innerHTML = `
        <section class="stats" aria-label="สรุปปี">
          <div class="glass stat up"><span class="small muted">อัปโหลดแล้ว</span><b>${s.uploaded}<span class="small muted" style="font-weight:400"> / 12 เดือน</span></b></div>
          <div class="glass stat up"><span class="small muted">ผ่านเกณฑ์</span><b style="color:var(--ok-fg)">${s.pass}</b></div>
          <div class="glass stat up"><span class="small muted">ไม่ผ่านเกณฑ์</span><b style="color:var(--bad-fg)">${s.fail}</b></div>
          <div class="glass stat up"><span class="small muted">ยังไม่มีไฟล์</span><b style="color:var(--ind)">${s.missing}</b></div>
        </section>
        <div class="row" style="margin-top:20px;align-items:flex-start">
          <section class="glass card grow2 up" style="flex:3 1 420px">
            <div class="sec-title"><h2>ปฏิทินผลตรวจ ปี ${L.year + 543}</h2>
              <div class="legend"><span><i style="background:var(--teal)"></i>ผ่าน</span><span><i style="background:var(--bad)"></i>ไม่ผ่าน</span><span><i style="border:1.5px dashed var(--ind)"></i>ยังไม่มีไฟล์</span></div></div>
            <div class="months">${tiles}</div>
          </section>
          <aside class="glass card pop grow1" style="flex:2 1 300px;display:flex;flex-direction:column;gap:12px" id="labDetail">${detailHtml()}</aside>
        </div>`;
      $$('[data-i]', el).forEach((b) => b.addEventListener('click', () => {
        // เปลี่ยนเดือน: อัปเดตเฉพาะส่วนรายละเอียด ไม่วาดใหม่ทั้งหน้า
        state.labSel = Number(b.dataset.i);
        $$('[data-i]', el).forEach((x) => x.classList.toggle('sel', x === b));
        const box = $('#labDetail', el);
        box.innerHTML = detailHtml(); bindDetail();
        body.classList.remove('no-anim'); box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
        if (isMobile()) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
      bindDetail();
    }

    function uploadModal(month) {
      const L = state.lab;
      const sel = month || (L ? L.months[state.labSel].month : state.labYear + '-' + pad(state.labSel + 1));
      const up = { files: [], result: 'pass' };
      const opts = [];
      [state.labYear, state.labYear - 1].forEach((y) => { for (let i = 12; i >= 1; i--) { const ym = y + '-' + pad(i); opts.push(`<option value="${ym}" ${ym === sel ? 'selected' : ''}>${thMonth(ym, true)}</option>`); } });
      modal(`${modalHead('อัปโหลดผลตรวจคุณภาพน้ำ')}
        <input type="file" id="uFiles" accept="application/pdf,image/*" multiple hidden>
        <input type="file" id="uCam" accept="image/*" capture="environment" hidden>
        <button type="button" class="drop" id="uDrop">
          <span style="width:54px;height:54px;border-radius:18px;background:var(--ok-bg);display:flex;align-items:center;justify-content:center">${ic('cloud', 26, '#0E7C86')}</span>
          <b>ลากไฟล์มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์</b><span class="small muted">PDF, JPG, PNG ไม่เกิน 10 MB · เลือกได้หลายไฟล์</span></button>
        <button type="button" class="btn btn-block only-mobile" id="uCamBtn" style="margin-top:10px">${ic('camera')}ถ่ายรูปเอกสารด้วยกล้อง</button>
        <div id="uList"></div>
        <div class="grid2" style="margin-top:18px">
          <label class="field">เดือนของผลตรวจ<span class="input"><select id="uMonth">${opts.join('')}</select></span></label>
          <label class="field">วันที่รับผล<span class="input"><input type="date" id="uDate" value="${todayIso()}"></span></label>
        </div>
        <label class="field" style="margin-top:14px">หน่วยงานผู้ตรวจ<span class="input"><input id="uLab" value="${esc((state.lab && state.lab.labCenter) || (state.settings && state.settings.lab_center) || '')}"></span></label>
        <div class="field" style="margin:16px 0 8px">สรุปผลตามเอกสาร</div>
        <div class="chips" id="uRes">${[['pass', 'ผ่านเกณฑ์'], ['fail', 'ไม่ผ่านเกณฑ์'], ['na', 'ยังไม่ระบุ']].map(([k, l]) => `<button type="button" class="chip" data-r="${k}">${l}</button>`).join('')}</div>
        <label class="field" style="margin-top:16px">หมายเหตุ<textarea class="ta" id="uNote" rows="2" placeholder="เช่น ค่า BOD สูงกว่าเกณฑ์ ส่งตรวจซ้ำ"></textarea></label>
        <div class="modal-foot"><button class="btn" data-close>ยกเลิก</button><button class="btn btn-primary" id="uSave">${ic('check', 18, 'currentColor', 2.4)}บันทึกผลตรวจ</button></div>`,
      (mEl, close) => {
        const list = $('#uList', mEl);
        const drawList = () => {
          list.innerHTML = up.files.map((x, i) => `<div class="upl"><div style="width:38px;height:38px;border-radius:11px;background:var(--ind);color:#fff;font-size:10px;font-weight:600;display:flex;align-items:center;justify-content:center;flex:none">${x.file.type === 'application/pdf' ? 'PDF' : 'IMG'}</div>
            <div style="flex:1;min-width:0"><div class="small" style="font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.file.name)}</div>
            <div class="bar"><i class="${x.st === 'busy' ? 'busy' : ''}" style="${x.st === 'done' ? 'width:100%' : x.st === 'busy' ? '' : 'width:0'}"></i></div></div>
            <span class="xs ${x.st === 'err' ? '' : 'muted'}" style="${x.st === 'err' ? 'color:var(--bad-fg)' : ''}">${x.st === 'done' ? 'เสร็จ' : x.st === 'busy' ? 'กำลังอัปโหลด…' : x.st === 'err' ? 'ไม่สำเร็จ' : fmtSize(x.file.size)}</span>
            ${x.st ? '' : `<button type="button" class="btn btn-icon" data-rm="${i}" aria-label="เอาออก" style="width:36px;height:36px">${ic('x', 16)}</button>`}</div>`).join('');
          $$('[data-rm]', list).forEach((b) => b.addEventListener('click', () => { up.files.splice(Number(b.dataset.rm), 1); drawList(); }));
        };
        const addFiles = (fl) => {
          Array.from(fl).forEach((file) => {
            if (!/^(application\/pdf|image\/)/.test(file.type)) return toast(file.name + ': รองรับเฉพาะ PDF หรือรูปภาพ', true);
            if (file.size > 10 * 1048576) return toast(file.name + ': ไฟล์ใหญ่เกิน 10 MB', true);
            up.files.push({ file, st: '' });
          });
          drawList();
        };
        const drop = $('#uDrop', mEl);
        drop.addEventListener('click', () => $('#uFiles', mEl).click());
        $('#uCamBtn', mEl).addEventListener('click', () => $('#uCam', mEl).click());
        ['#uFiles', '#uCam'].forEach((s) => $(s, mEl).addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; }));
        drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
        drop.addEventListener('dragleave', () => drop.classList.remove('over'));
        drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); addFiles(e.dataTransfer.files); });
        const drawRes = () => $$('[data-r]', mEl).forEach((b) => { b.classList.toggle('on', b.dataset.r === up.result); b.classList.toggle('bad', b.dataset.r === up.result && up.result === 'fail'); });
        $$('[data-r]', mEl).forEach((b) => b.addEventListener('click', () => { up.result = b.dataset.r; drawRes(); }));
        drawRes();
        $('#uSave', mEl).addEventListener('click', async () => {
          const todo = up.files.filter((x) => x.st !== 'done');
          if (!todo.length) return toast('กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์', true);
          const btn = $('#uSave', mEl); btnBusy(btn, true, 'กำลังอัปโหลด…');
          const month = $('#uMonth', mEl).value;
          let ok = 0;
          for (const x of todo) {
            x.st = 'busy'; drawList();
            try {
              let data, mime = x.file.type, name = x.file.name;
              if (x.file.type.startsWith('image/') && x.file.size > 2.5 * 1048576) {
                const c = await compressImage(x.file, 2400, 0.85); data = c.data; mime = c.mime; name = name.replace(/\.\w+$/, '') + '.jpg';
              } else data = await fileToB64(x.file);
              await api('labUpload', { month, receivedDate: $('#uDate', mEl).value, lab: $('#uLab', mEl).value, result: up.result, note: $('#uNote', mEl).value, file: { name, mime, data } });
              x.st = 'done'; ok++;
            } catch (e) { x.st = 'err'; toast(x.file.name + ': ' + e.message, true); }
            drawList();
          }
          btnBusy(btn, false);
          if (ok) {
            const [yy, mm] = month.split('-').map(Number);
            state.labYear = yy; state.labSel = mm - 1;
            cacheDrop('dash');
            $$('select', el).forEach((s) => { if (s.id.indexOf('labYear') === 0) s.value = String(yy); });
            loadLab(true);
            if (up.files.every((x) => x.st === 'done')) { close(); successPop('อัปโหลดสำเร็จ', `${ok} ไฟล์ · ${thMonth(month, true)}`); }
            else toast(`อัปโหลดสำเร็จ ${ok} ไฟล์`);
          }
        });
      });
    }

    await loadLab();
  }

  /* ================= หน้า: ประวัติ ================= */
  async function pageHistory(el, alive) {
    const h = state.hist;
    el.innerHTML = pageHead('ค้นหา ดูย้อนหลัง และส่งออกเป็นไฟล์ Excel (CSV)', 'ประวัติการตรวจ',
      `<button class="btn btn-primary" id="hExport">${ic('download', 16)}ส่งออก Excel (CSV)</button>`) + `
      <section class="glass card up">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;align-items:end">
          <label class="field">ตั้งแต่วันที่<span class="input"><input type="date" id="hFrom" value="${esc(h.from)}"></span></label>
          <label class="field">ถึงวันที่<span class="input"><input type="date" id="hTo" value="${esc(h.to)}"></span></label>
          <label class="field">ค้นหา<span class="input">${ic('search', 16, '#4E6B77')}<input type="search" id="hQ" value="${esc(h.q)}" placeholder="ผู้รายงาน / หมายเหตุ"></span></label>
          <button class="btn" id="hGo" style="height:50px">ค้นหา</button>
        </div>
        <button class="btn btn-block only-mobile" id="hExportM" style="margin-top:12px">${ic('download', 16)}ส่งออก Excel (CSV)</button>
      </section>
      <section class="glass card up" id="hBody"></section>`;
    const read = () => { h.from = $('#hFrom', el).value; h.to = $('#hTo', el).value; h.q = $('#hQ', el).value.trim(); };
    const load = async () => {
      const box = $('#hBody', el);
      const key = histKey(h, h.page);
      if (!cacheGet(key)) box.innerHTML = skel(56, 5);
      await swr(key, 'history', { from: h.from, to: h.to, q: h.q, page: h.page, pageSize: 20 }, (d) => { if (key === histKey(h, h.page)) drawHist(box, d); }, alive);
      // เตรียมหน้าถัดไปไว้ล่วงหน้า
      const nk = histKey(h, h.page + 1); const cur = cacheGet(key);
      if (cur && cur.total > h.page * 20 && !cacheGet(nk)) prefetch(nk, 'history', { from: h.from, to: h.to, q: h.q, page: h.page + 1, pageSize: 20 });
    };
    const drawHist = (box, d) => {
      const pages = Math.max(1, Math.ceil(d.total / 20));
      box.innerHTML = `<div class="sec-title"><h2>พบ ${d.total} รายการ</h2><span class="small muted">หน้า ${h.page} / ${pages}</span></div>${recordsView(d.items)}
        <div class="pager"><button class="btn" id="hPrev" ${h.page <= 1 ? 'disabled' : ''}>${ic('left')}ก่อนหน้า</button><button class="btn" id="hNext" ${h.page >= pages ? 'disabled' : ''}>ถัดไป${ic('right')}</button></div>`;
      bindRecordButtons(box, d.items);
      $('#hPrev', box).addEventListener('click', () => { h.page--; load(); box.scrollIntoView({ behavior: 'smooth' }); });
      $('#hNext', box).addEventListener('click', () => { h.page++; load(); box.scrollIntoView({ behavior: 'smooth' }); });
    };
    $('#hGo', el).addEventListener('click', () => { read(); h.page = 1; load().catch((e) => toast(e.message, true)); });
    $('#hQ', el).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#hGo', el).click(); });
    const exp = async () => {
      read(); loading(true);
      try {
        const d = await api('history', { from: h.from, to: h.to, q: h.q, pageSize: 0 });
        const head = ['วันที่ตรวจ', 'เวลาบันทึก', 'เครื่องเติมอากาศ', 'เครื่องฆ่าเชื้อโอโซน', 'เครื่องเติมคลอรีน', 'สีของน้ำ', 'กลิ่นของน้ำ', 'pH', 'อุณหภูมิ', 'คลอรีนอิสระ', 'DO', 'SV30', 'ผู้รายงาน', 'หมายเหตุ'];
        const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
        const lines = [head.map(q).join(',')].concat(d.items.map((r) => [thDate(r.date, true), r.ts, r.air, r.ozone, r.chlorine, r.color, r.odor, fmtNum(r.ph), fmtNum(r.temp), fmtNum(r.fcl), fmtNum(r.do), fmtNum(r.sv30), r.reporter, r.note].map(q).join(',')));
        const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
        a.download = `บันทึกตรวจระบบบำบัดน้ำเสีย_${h.from || 'ทั้งหมด'}_${h.to || todayIso()}.csv`;
        document.body.appendChild(a); a.click(); a.remove();
        toast(`ส่งออก ${d.items.length} รายการแล้ว`);
      } catch (e) { toast(e.message, true); } finally { loading(false); }
    };
    $('#hExport', el).addEventListener('click', exp); $('#hExportM', el).addEventListener('click', exp);
    await load();
  }

  /* ================= หน้า: ผู้ใช้ (admin) ================= */
  async function pageUsers(el, alive) {
    el.innerHTML = pageHead('เพิ่มเจ้าหน้าที่ กำหนดสิทธิ์ และรีเซ็ตรหัสผ่าน', 'ผู้ใช้ & สิทธิ์', `<button class="btn btn-primary" data-add>${ic('plus', 16, 'currentColor', 2.4)}เพิ่มผู้ใช้</button>`) +
      `<button class="btn btn-primary btn-block only-mobile" data-add>${ic('plus', 16, 'currentColor', 2.4)}เพิ่มผู้ใช้</button><section class="glass card up" id="uBody">${cacheGet('users') ? '' : skel(60, 3)}</section>`;
    const load = () => swr('users', 'usersList', {}, drawUsers, alive);
    const drawUsers = (users) => {
      $('#uBody', el).innerHTML = `<div style="display:flex;flex-direction:column;gap:10px">${users.map((u) => `
        <div class="rec" style="align-items:center"><div class="avatar" style="cursor:default">${esc(u.displayName.charAt(0))}</div>
          <div style="flex:1;min-width:0"><div style="font-weight:500">${esc(u.displayName)} <span class="xs muted">@${esc(u.username)}</span></div>
          <div class="xs muted">${u.lastLogin ? 'เข้าใช้ล่าสุด ' + esc(u.lastLogin) : 'ยังไม่เคยเข้าใช้'}</div></div>
          <span class="pill ${u.role === 'admin' ? 'pill-ind' : 'pill-ok'}">${u.role === 'admin' ? 'ผู้ดูแลระบบ' : 'ผู้ตรวจ'}</span>
          ${u.active ? '' : '<span class="pill pill-none">ปิดใช้งาน</span>'}
          <button class="btn btn-icon" data-edit="${esc(u.username)}" aria-label="แก้ไข ${esc(u.displayName)}">${ic('edit')}</button></div>`).join('')}</div>`;
      $$('[data-edit]', el).forEach((b) => b.addEventListener('click', () => userModal(users.find((u) => u.username === b.dataset.edit))));
    };
    const userModal = (u) => {
      const isNew = !u; const role = { v: u ? u.role : 'staff' };
      modal(`${modalHead(isNew ? 'เพิ่มผู้ใช้' : 'แก้ไขผู้ใช้')}
        <label class="field">ชื่อผู้ใช้ (ภาษาอังกฤษ)<span class="input"><input id="mU" value="${esc(u ? u.username : '')}" ${isNew ? '' : 'disabled'} autocapitalize="none" placeholder="เช่น asri"></span></label>
        <label class="field" style="margin-top:12px">ชื่อ-สกุล (แสดงเป็นผู้รายงาน)<span class="input"><input id="mN" value="${esc(u ? u.displayName : '')}" placeholder="เช่น อัสรี สะอะ"></span></label>
        <div class="field" style="margin:14px 0 8px">สิทธิ์</div>
        <div class="seg" id="mRole"><button type="button" data-role="staff">ผู้ตรวจ / ผู้รายงาน</button><button type="button" data-role="admin">ผู้ดูแลระบบ</button></div>
        <label class="field" style="margin-top:14px">${isNew ? 'รหัสผ่าน' : 'ตั้งรหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)'}<span class="input"><input id="mP" type="text" autocomplete="new-password" placeholder="อย่างน้อย 6 ตัวอักษร"></span></label>
        <label style="display:flex;align-items:center;gap:10px;margin-top:14px;font-size:14px"><input type="checkbox" id="mA" ${!u || u.active ? 'checked' : ''} style="width:18px;height:18px;accent-color:#0E7C86">เปิดใช้งานบัญชีนี้</label>
        <div class="modal-foot"><button class="btn" data-close>ยกเลิก</button><button class="btn btn-primary" id="mSave">บันทึก</button></div>`,
      (m, close) => {
        const draw = () => $$('[data-role]', m).forEach((b) => b.classList.toggle('on', b.dataset.role === role.v));
        $$('[data-role]', m).forEach((b) => b.addEventListener('click', () => { role.v = b.dataset.role; draw(); })); draw();
        $('#mSave', m).addEventListener('click', async () => {
          const b = $('#mSave', m); btnBusy(b, true);
          try {
            await api('userSave', { username: $('#mU', m).value, displayName: $('#mN', m).value, role: role.v, active: $('#mA', m).checked, password: $('#mP', m).value });
            cacheDrop('users'); close(); toast('บันทึกผู้ใช้แล้ว'); load();
          } catch (e) { btnBusy(b, false); toast(e.message, true); }
        });
      });
    };
    $$('[data-add]', el).forEach((b) => b.addEventListener('click', () => userModal(null)));
    await load();
  }

  /* ================= หน้า: ตั้งค่า (admin) ================= */
  async function pageSettings(el, alive) {
    const head = pageHead('ระบบใช้ค่าเหล่านี้เตือนเมื่อค่าตรวจวัดอยู่นอกเกณฑ์', 'ตั้งค่ามาตรฐาน');
    if (!cacheGet('settings')) el.innerHTML = head + `<section class="glass card up">${skel(300)}</section>`;
    await swr('settings', 'settingsGet', {}, (s, refresh) => { if (!refresh || !el.querySelector('input:focus')) drawSettings(s, refresh); }, alive);
    function drawSettings(s, refresh) {
    state.settings = s;
    el.classList.toggle('no-anim', !!refresh);
    const rows = [['ph', 'pH', ''], ['fcl', 'คลอรีนอิสระ', 'mg/L'], ['do', 'ออกซิเจนในน้ำ (DO)', 'mg/L'], ['sv30', 'ค่า SV30', 'mL/L'], ['temp', 'อุณหภูมิ (ใช้กันกรอกผิด)', '°C']];
    const inp = (k) => `<span class="input"><input type="number" step="0.01" data-s="${k}" value="${esc(s[k] === null || s[k] === undefined ? '' : s[k])}" placeholder="ไม่จำกัด"></span>`;
    el.innerHTML = head + `
      <section class="glass card up">
        <div class="step"><span>1</span><h2>ข้อมูลหน่วยงาน</h2></div>
        <div class="grid2"><label class="field">ชื่อหน่วยงาน<span class="input"><input data-s="hospital" value="${esc(s.hospital)}"></span></label>
        <label class="field">ชื่อศูนย์ตรวจคุณภาพน้ำ<span class="input"><input data-s="lab_center" value="${esc(s.lab_center)}"></span></label></div>
      </section>
      <section class="glass card up">
        <div class="step"><span>2</span><h2>เกณฑ์ค่าตรวจวัด</h2></div>
        <p class="small muted" style="margin:-6px 0 16px">เว้นว่างได้ถ้าไม่ต้องการจำกัดด้านนั้น ตรวจสอบตัวเลขกับเกณฑ์ที่โรงพยาบาลใช้จริง</p>
        <div style="display:flex;flex-direction:column;gap:12px">${rows.map(([k, n, u]) => `
          <div class="mrow" style="align-items:flex-end"><div class="name" style="flex:1 1 200px;padding-bottom:14px">${n} <span class="xs muted">${u}</span></div>
            <label class="field" style="flex:1 1 130px">ต่ำสุด${inp(k + '_min')}</label><label class="field" style="flex:1 1 130px">สูงสุด${inp(k + '_max')}</label></div>`).join('')}</div>
        <div class="modal-foot"><button class="btn btn-primary" id="sSave">${ic('check', 18, 'currentColor', 2.4)}บันทึกการตั้งค่า</button></div>
      </section>`;
    $('#sSave', el).addEventListener('click', async () => {
      const p = {}; $$('[data-s]', el).forEach((i) => { p[i.dataset.s] = i.value; });
      const b = $('#sSave', el); btnBusy(b, true);
      try { state.settings = await api('settingsSave', p); cacheSet('settings', state.settings); cacheDrop('dash'); localStorage.setItem('wwtp_settings', JSON.stringify(state.settings)); applyHospital(); toast('บันทึกการตั้งค่าแล้ว'); }
      catch (e) { toast(e.message, true); } finally { btnBusy(b, false); }
    });
    }
  }

  /* ================= บัญชีของฉัน ================= */
  function accountModal() {
    const u = state.user || {};
    modal(`${modalHead('บัญชีของฉัน')}
      <div style="display:flex;align-items:center;gap:14px;padding:14px;border-radius:18px;background:rgba(14,124,134,.07)">
        <div class="avatar" style="width:52px;height:52px;font-size:20px;cursor:default">${esc((u.displayName || '?').charAt(0))}</div>
        <div><div style="font-weight:600;font-size:17px">${esc(u.displayName)}</div><div class="small muted">@${esc(u.username)} · ${u.role === 'admin' ? 'ผู้ดูแลระบบ' : 'ผู้ตรวจ'}</div></div></div>
      ${isAdmin() ? `<div class="only-mobile" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:14px">
        <a class="btn" href="#/users" data-close>${ic('users')}ผู้ใช้ & สิทธิ์</a><a class="btn" href="#/settings" data-close>${ic('gear')}ตั้งค่ามาตรฐาน</a></div>` : ''}
      <h3 style="font-size:16px;margin:20px 0 8px">${ic('zap', 16)} เอฟเฟคและความลื่น</h3>
      <div class="seg" id="fxSeg" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <button type="button" data-fx="auto">อัตโนมัติ</button><button type="button" data-fx="full">เต็มที่</button><button type="button" data-fx="lite">ลื่นสุด</button></div>
      <p class="xs muted" style="margin:6px 2px 0">“ลื่นสุด” ปิดแสงและคลื่นที่ขยับตลอดเวลา เหมาะกับมือถือรุ่นเก่า · “อัตโนมัติ” เลือกให้ตามสเปกเครื่อง</p>
      <h3 style="font-size:16px;margin:20px 0 4px">${ic('key', 16)} เปลี่ยนรหัสผ่าน</h3>
      <label class="field" style="margin-top:8px">รหัสผ่านเดิม<span class="input"><input type="password" id="pOld" autocomplete="current-password"></span></label>
      <label class="field" style="margin-top:10px">รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)<span class="input"><input type="password" id="pNew" autocomplete="new-password"></span></label>
      <div class="modal-foot" style="justify-content:space-between"><button class="btn" data-logout style="color:var(--bad-fg)">${ic('logout')}ออกจากระบบ</button>
        <button class="btn btn-primary" id="pSave">เปลี่ยนรหัสผ่าน</button></div>`,
    (m, close) => {
      const drawFx = () => { const cur = localStorage.getItem(FX_KEY) || 'auto'; $$('[data-fx]', m).forEach((b) => b.classList.toggle('on', b.dataset.fx === cur)); };
      $$('[data-fx]', m).forEach((b) => b.addEventListener('click', () => { localStorage.setItem(FX_KEY, b.dataset.fx); applyFx(); drawFx(); }));
      drawFx();
      $('#pSave', m).addEventListener('click', async () => {
        loading(true);
        try { await api('changePassword', { oldPassword: $('#pOld', m).value, newPassword: $('#pNew', m).value }); toast('เปลี่ยนรหัสผ่านแล้ว'); close(); }
        catch (e) { toast(e.message, true); } finally { loading(false); }
      });
    });
  }

  /* ---------------- เริ่มทำงาน ---------------- */
  applyHospital();
  if (state.token && state.user) startApp(); else $('#login').hidden = false;
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
