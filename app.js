/**
 * =========================================================================
 * كلية علوم الحاسوب | الجامعة التكنولوجية
 * منطق التطبيق الرئيسي (SPA Controller) — app.js
 * =========================================================================
 * يدعم:
 *  - شاشة بداية بعداد دائري 10 ثوانٍ مع زر تخطي
 *  - تسجيل الدخول وإنشاء الحساب (طالب / تدريسي / مسؤول برمز حماية)
 *  - عرض الغرف الشاغرة مع فحص تعارض فوري مع الجدول والحجوزات
 *  - الجدول الدراسي الأسبوعي مع استيراد JSON وتصدير CSV
 *  - تقديم الحجوزات وفحص السعة والتعارض الزمني وتوليد بطاقة QR/Code128B
 *  - قارئ/فاحص رموز الحجز، لوحة المسؤول، الإشعارات، الوضع الليلي
 *  - المزامنة ثنائية الاتجاه مع Google Sheets (Code.gs Web App)
 */
(function () {
  'use strict';

  const D = window.UOTCS_DATA;
  const B = window.UOTCS_BARCODE;
  const KEYS = D.CONFIG.STORAGE_KEYS;

  // ---------- الحالة العامة ----------
  const state = {
    user: null,
    view: 'rooms',
    users: [],
    rooms: [],
    teachers: [],
    timetable: [],
    bookings: [],
    notifs: [],
    settings: { sheetsUrl: D.CONFIG.DEFAULT_SHEETS_URL || '', apiToken: '' },
    filters: {
      date: D.todayISO(),
      period: 0,
      start: '08:30',
      end: '10:00',
      type: 'الكل',
      building: 'الكل',
      minCap: '',
      query: '',
      ttClass: 'الكل',
      ttTeacher: 'الكل',
      bkStatus: 'الكل',
      bkQuery: ''
    },
    activeRoom: null,
    currentPass: null,
    splashTimer: null,
    splashSec: 10,
    syncState: 'offline'
  };

  // ---------- أدوات التخزين والأمان ----------
  function readLS(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : D.clone(fallback);
    } catch (e) {
      return D.clone(fallback);
    }
  }

  function writeLS(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { /* تجاهل امتلاء الذاكرة */ }
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function $(id) { return document.getElementById(id); }

  // تنسيقات احتياطية تُحقن فقط إذا لم يكن styles.css متوفراً
  function injectFallbackStyles() {
    if ($('uotcs-fallback-css')) return;
    const style = document.createElement('style');
    style.id = 'uotcs-fallback-css';
    style.textContent = `
      body { font-family: 'Cairo', system-ui, -apple-system, sans-serif; }
      .splash-logo-pulse { animation: uotcsPulse 2.2s ease-in-out infinite; }
      @keyframes uotcsPulse { 0%,100%{ transform: scale(1); } 50%{ transform: scale(1.04); } }
      .animate-in { animation: uotcsFadeUp .25s ease-out both; }
      @keyframes uotcsFadeUp { from{ opacity:0; transform: translateY(8px); } to{ opacity:1; transform: translateY(0); } }
      .sync-dot { width:8px; height:8px; border-radius:9999px; display:inline-block; }
      .sync-dot.online { background:#10b981; box-shadow:0 0 0 3px rgba(16,185,129,.22); }
      .sync-dot.offline { background:#94a3b8; }
      .sync-dot.syncing { background:#f08b22; animation: uotcsPulse 1s infinite; }
      .safe-bottom { padding-bottom: env(safe-area-inset-bottom, 0px); }
      @media print {
        body * { visibility: hidden !important; }
        #pass-print-area, #pass-print-area * { visibility: visible !important; }
        #pass-print-area { position: fixed; inset: 0; margin: auto; max-width: 380px; box-shadow: none !important; border: 1px solid #cbd5e1 !important; }
      }
    `;
    document.head.appendChild(style);
  }

  function loadAllState() {
    state.users = readLS(KEYS.USERS, D.DEMO_USERS);
    state.rooms = readLS(KEYS.ROOMS, D.ROOMS);
    state.teachers = readLS(KEYS.TEACHERS, D.TEACHERS);
    state.timetable = readLS(KEYS.TIMETABLE, D.TIMETABLE);
    state.bookings = readLS(KEYS.BOOKINGS, D.INITIAL_BOOKINGS);
    state.notifs = readLS(KEYS.NOTIFS, D.INITIAL_NOTIFICATIONS);
    state.settings = readLS(KEYS.SETTINGS, { sheetsUrl: D.CONFIG.DEFAULT_SHEETS_URL || '', apiToken: '' });
    state.user = readLS(KEYS.SESSION, null);

    const savedTheme = readLS(KEYS.THEME, 'light');
    if (savedTheme === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }

  function saveBookings() { writeLS(KEYS.BOOKINGS, state.bookings); }
  function saveRooms() { writeLS(KEYS.ROOMS, state.rooms); }
  function saveTimetable() { writeLS(KEYS.TIMETABLE, state.timetable); }
  function saveUsers() { writeLS(KEYS.USERS, state.users); }
  function saveNotifs() { writeLS(KEYS.NOTIFS, state.notifs); }

  function injectLogos() {
    document.querySelectorAll('.js-college-logo').forEach(el => {
      el.innerHTML = D.COLLEGE_LOGO_SVG;
    });
  }

  function populateSelectOptions() {
    const deptEl = $('signup-dept');
    const stageEl = $('signup-stage');
    const shiftEl = $('signup-shift');
    const dl = $('teachers-datalist');

    if (deptEl) deptEl.innerHTML = D.DEPARTMENTS.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
    if (stageEl) stageEl.innerHTML = D.STAGES.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
    if (shiftEl) shiftEl.innerHTML = D.SHIFTS.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('');
    if (dl) dl.innerHTML = state.teachers.map(t => `<option value="${esc(t.name)}"></option>`).join('');
  }

  // ---------- التنبيهات العائمة (Toasts) ----------
  function toast(msg, type = 'info') {
    const box = $('toast-box');
    if (!box) return;
    const colors = {
      success: 'bg-emerald-600 text-white',
      error: 'bg-rose-600 text-white',
      warning: 'bg-amber-500 text-white',
      info: 'bg-navy text-white'
    };
    const el = document.createElement('div');
    el.className = `pointer-events-auto px-4 py-2.5 rounded-2xl shadow-lg text-xs font-bold text-center animate-in ${colors[type] || colors.info}`;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity .25s';
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  // ---------- شاشة البداية (10 ثوانٍ) ----------
  function startSplash(force) {
    const splash = $('splash-screen');
    const ring = $('splash-ring');
    const count = $('splash-count');
    const skip = $('splash-skip');
    if (!splash) { finishSplash(); return; }

    if (!force && state.user) {
      splash.classList.add('hidden');
      showAppShell();
      return;
    }

    splash.classList.remove('hidden');
    $('auth-screen').classList.add('hidden');
    $('app-shell').classList.add('hidden');

    const circumference = 628.32;
    state.splashSec = 10;
    if (count) count.textContent = '10';
    if (ring) ring.style.strokeDashoffset = '0';

    if (state.splashTimer) clearInterval(state.splashTimer);
    state.splashTimer = setInterval(() => {
      state.splashSec -= 1;
      if (count) count.textContent = String(Math.max(0, state.splashSec));
      if (ring) ring.style.strokeDashoffset = String(((10 - Math.max(0, state.splashSec)) / 10) * circumference);
      if (state.splashSec <= 0) {
        clearInterval(state.splashTimer);
        state.splashTimer = null;
        finishSplash();
      }
    }, 1000);

    if (skip) {
      skip.onclick = () => {
        if (state.splashTimer) { clearInterval(state.splashTimer); state.splashTimer = null; }
        finishSplash();
      };
    }
  }

  function finishSplash() {
    $('splash-screen').classList.add('hidden');
    if (state.user) showAppShell();
    else {
      $('auth-screen').classList.remove('hidden');
      $('app-shell').classList.add('hidden');
    }
  }

  // ---------- المصادقة ----------
  function setAuthTab(tab) {
    const loginBtn = $('tab-login-btn');
    const signupBtn = $('tab-signup-btn');
    const loginForm = $('login-form');
    const signupForm = $('signup-form');
    const activeCls = 'py-2 rounded-xl text-sm font-bold transition bg-white dark:bg-slate-900 text-navy dark:text-white shadow-sm';
    const idleCls = 'py-2 rounded-xl text-sm font-bold transition text-slate-500 dark:text-slate-400';

    if (tab === 'signup') {
      loginForm.classList.add('hidden');
      signupForm.classList.remove('hidden');
      signupBtn.className = activeCls;
      loginBtn.className = idleCls;
      onSignupRoleChange();
    } else {
      signupForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
      loginBtn.className = activeCls;
      signupBtn.className = idleCls;
    }
  }

  function onSignupRoleChange() {
    const role = $('signup-role').value;
    $('signup-admin-wrap').classList.toggle('hidden', role !== 'admin');
    $('signup-student-wrap').classList.toggle('hidden', role !== 'student');
  }

  function handleLogin(e) {
    e.preventDefault();
    const email = $('login-email').value.trim().toLowerCase();
    const pass = $('login-password').value;
    const u = state.users.find(x => x.email.toLowerCase() === email && x.password === pass);
    if (!u) {
      toast('البريد الإلكتروني أو كلمة المرور غير صحيحة', 'error');
      return;
    }
    state.user = D.clone(u);
    writeLS(KEYS.SESSION, state.user);
    toast(`مرحباً ${u.name}`, 'success');
    showAppShell();
  }

  function quickLogin(role) {
    const u = state.users.find(x => x.role === role) || D.DEMO_USERS.find(x => x.role === role);
    if (!u) return;
    state.user = D.clone(u);
    writeLS(KEYS.SESSION, state.user);
    toast(`تم الدخول السريع بصلاحية: ${D.ROLE_LABELS[role]}`, 'success');
    showAppShell();
  }

  function handleSignup(e) {
    e.preventDefault();
    const name = $('signup-name').value.trim();
    const email = $('signup-email').value.trim().toLowerCase();
    const password = $('signup-password').value;
    const role = $('signup-role').value;

    if (state.users.some(x => x.email.toLowerCase() === email)) {
      toast('هذا البريد الإلكتروني مسجل مسبقاً', 'error');
      return;
    }
    if (role === 'admin') {
      const code = $('signup-admin-code').value.trim();
      if (code !== D.CONFIG.ADMIN_CODE) {
        toast('رمز المسؤول غير صحيح', 'error');
        return;
      }
    }

    const newUser = {
      id: 'U' + Date.now().toString().slice(-5),
      name,
      email,
      password,
      role,
      dept: role === 'student' ? $('signup-dept').value : 'كلية علوم الحاسوب',
      stage: role === 'student' ? $('signup-stage').value : '',
      shift: role === 'student' ? $('signup-shift').value : ''
    };
    state.users.push(newUser);
    saveUsers();
    state.user = D.clone(newUser);
    writeLS(KEYS.SESSION, state.user);
    pushToSheets('registerUser', { user: newUser });
    toast('تم إنشاء الحساب وتسجيل الدخول بنجاح', 'success');
    showAppShell();
  }

  function handleLogout() {
    state.user = null;
    localStorage.removeItem(KEYS.SESSION);
    $('app-shell').classList.add('hidden');
    $('auth-screen').classList.remove('hidden');
    toast('تم تسجيل الخروج', 'info');
  }

  // ---------- الهيكل الرئيسي والتنقل ----------
  function navItemsForRole(role) {
    const items = [
      { id: 'rooms', label: 'الغرف الشاغرة', icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/></svg>' },
      { id: 'timetable', label: 'الجدول الدراسي', icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/></svg>' },
      { id: 'bookings', label: role === 'admin' ? 'إدارة الحجوزات' : 'حجوزاتي', icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 12l2 2 4-4"/></svg>' }
    ];
    if (role === 'admin' || role === 'teacher') {
      items.push({ id: 'scanner', label: 'التحقق بالباركود', icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 7V5a1 1 0 011-1h2M20 7V5a1 1 0 00-1-1h-2M4 17v2a1 1 0 001 1h2M20 17v2a1 1 0 01-1 1h-2M7 12h10"/></svg>' });
    }
    if (role === 'admin') {
      items.push({ id: 'admin', label: 'لوحة المسؤول', icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z"/><path stroke-linecap="round" stroke-linejoin="round" d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z"/></svg>' });
    }
    return items;
  }

  function showAppShell() {
    $('auth-screen').classList.add('hidden');
    $('splash-screen').classList.add('hidden');
    $('app-shell').classList.remove('hidden');

    const u = state.user;
    $('sidebar-avatar').textContent = (u.name || 'م').trim().charAt(0);
    $('sidebar-name').textContent = u.name;
    $('sidebar-role').textContent = D.ROLE_LABELS[u.role] || u.role;

    const items = navItemsForRole(u.role);
    $('sidebar-nav').innerHTML = items.map(it => `
      <button type="button" onclick="window.app.setView('${it.id}')" data-nav="${it.id}"
              class="nav-item w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition">
        ${it.icon}<span>${esc(it.label)}</span>
      </button>
    `).join('');

    const mobItems = items.slice(0, 4).concat([{ id: 'settings', label: 'الإعدادات', icon: '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path stroke-linecap="round" stroke-linejoin="round" d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>' }]);
    $('mobile-nav').innerHTML = mobItems.map(it => `
      <button type="button" onclick="window.app.setView('${it.id}')" data-mnav="${it.id}"
              class="flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-bold transition text-slate-500 dark:text-slate-400">
        ${it.icon}<span class="truncate max-w-[64px]">${esc(it.label)}</span>
      </button>
    `).join('');

    updateNotifBadge();
    updateSyncIndicator('offline', state.settings.sheetsUrl ? 'جاهز للمزامنة' : 'محلي');
    setView(state.view || 'rooms');
    if (state.settings.sheetsUrl) syncFromSheets(false);
  }

  function setView(viewId) {
    state.view = viewId;
    document.querySelectorAll('[data-nav]').forEach(btn => {
      const active = btn.dataset.nav === viewId;
      btn.className = `nav-item w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition ${
        active
          ? 'bg-navy text-white shadow-md shadow-navy/20'
          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
      }`;
    });
    document.querySelectorAll('[data-mnav]').forEach(btn => {
      const active = btn.dataset.mnav === viewId;
      btn.className = `flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-bold transition ${
        active ? 'text-navy dark:text-brand' : 'text-slate-500 dark:text-slate-400'
      }`;
    });
    renderCurrentView();
  }

  function renderCurrentView() {
    switch (state.view) {
      case 'rooms': return renderRoomsView();
      case 'timetable': return renderTimetableView();
      case 'bookings': return renderBookingsView();
      case 'scanner': return renderScannerView();
      case 'admin': return renderAdminView();
      case 'settings': return renderSettingsView();
      default: return renderRoomsView();
    }
  }

  // ---------- فحص التعارضات الزمنية والسعة ----------
  function getRoomConflict(roomName, dateStr, startTime, endTime, ignoreCode) {
    const dayName = D.getArabicDayName(dateStr);

    // 1) التعارض مع الجدول الدراسي الثابت
    for (const item of state.timetable) {
      if (item.room !== roomName || item.day !== dayName) continue;
      const pInfo = D.PERIODS.find(p => Number(p.period) === Number(item.period));
      if (!pInfo) continue;
      if (D.timesOverlap(startTime, endTime, pInfo.start, pInfo.end)) {
        return {
          kind: 'timetable',
          label: `محاضرة: ${item.subject} (${item.class_name})`,
          sub: `${item.teacher} • ${pInfo.start} - ${pInfo.end}`
        };
      }
    }

    // 2) التعارض مع الحجوزات النشطة (مؤكد / قيد الانتظار)
    for (const bk of state.bookings) {
      if (bk.code === ignoreCode) continue;
      if (bk.room !== roomName || bk.date !== dateStr) continue;
      if (bk.status === 'مرفوض' || bk.status === 'ملغي') continue;
      if (D.timesOverlap(startTime, endTime, bk.start_time, bk.end_time)) {
        return {
          kind: 'booking',
          label: `حجز ${bk.status}: ${bk.purpose}`,
          sub: `${bk.user_name} • ${bk.start_time} - ${bk.end_time} (${bk.code})`
        };
      }
    }
    return null;
  }

  // ---------- عرض الغرف الشاغرة ----------
  function renderRoomsView() {
    const f = state.filters;
    const buildings = ['الكل', ...new Set(state.rooms.map(r => r.building))];
    const types = ['الكل', ...new Set(state.rooms.map(r => r.type))];
    const dayName = D.getArabicDayName(f.date);

    const cards = state.rooms.filter(r => {
      if (f.type !== 'الكل' && r.type !== f.type) return false;
      if (f.building !== 'الكل' && r.building !== f.building) return false;
      if (f.minCap && r.capacity < Number(f.minCap)) return false;
      if (f.query) {
        const q = f.query.toLowerCase();
        if (!`${r.name} ${r.building} ${r.equipment} ${r.type}`.toLowerCase().includes(q)) return false;
      }
      return true;
    }).map(r => {
      const conflict = r.status === 'صيانة'
        ? { kind: 'maintenance', label: 'القاعة قيد الصيانة', sub: 'غير متاحة للحجز حالياً' }
        : getRoomConflict(r.name, f.date, f.start, f.end);
      return { room: r, conflict };
    });

    const freeCount = cards.filter(c => !c.conflict).length;
    $('page-title').textContent = 'الغرف الشاغرة';
    $('page-count').textContent = String(freeCount);

    $('main-content').innerHTML = `
      <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm mb-5">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label class="block text-[11px] font-bold text-slate-500 mb-1">التاريخ (${esc(dayName)})</label>
            <input type="date" value="${esc(f.date)}" onchange="window.app.setFilter('date', this.value)"
                   class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none focus:border-navy" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 mb-1">من الساعة</label>
            <input type="time" value="${esc(f.start)}" onchange="window.app.setFilter('start', this.value)"
                   class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none focus:border-navy" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 mb-1">إلى الساعة</label>
            <input type="time" value="${esc(f.end)}" onchange="window.app.setFilter('end', this.value)"
                   class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none focus:border-navy" />
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 mb-1">النوع</label>
            <select onchange="window.app.setFilter('type', this.value)"
                    class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none">
              ${types.map(t => `<option ${f.type === t ? 'selected' : ''} value="${esc(t)}">${esc(t)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 mb-1">المبنى</label>
            <select onchange="window.app.setFilter('building', this.value)"
                    class="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold outline-none">
              ${buildings.map(b => `<option ${f.building === b ? 'selected' : ''} value="${esc(b)}">${esc(b)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="block text-[11px] font-bold text-slate-500 mb-1">بحث / أقل سعة</label>
            <div class="flex gap-1.5">
              <input id="rooms-search-input" type="text" placeholder="ابحث..." value="${esc(f.query)}" oninput="window.app.setFilter('query', this.value)"
                     class="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:border-navy" />
              <input type="number" min="1" placeholder="سعة" value="${esc(f.minCap)}" onchange="window.app.setFilter('minCap', this.value)"
                     class="w-16 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none" />
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <span class="text-[11px] font-bold text-slate-400 ml-1">اختيار سريع للحصة:</span>
          ${D.PERIODS.map(p => `
            <button type="button" onclick="window.app.pickRoomPeriod(${p.period})"
                    class="px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                      Number(f.period) === p.period
                        ? 'bg-navy text-white border-navy'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-brand'
                    }">
              ${esc(p.label)} (${p.start}-${p.end})
            </button>
          `).join('')}
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        ${cards.map(({ room, conflict }) => {
          const isFree = !conflict;
          return `
          <div class="bg-white dark:bg-slate-900 rounded-3xl border ${isFree ? 'border-emerald-200 dark:border-emerald-900/70' : 'border-slate-200 dark:border-slate-800'} p-4 shadow-sm hover:shadow-md transition flex flex-col justify-between animate-in">
            <div>
              <div class="flex items-start justify-between gap-2 mb-2.5">
                <div>
                  <h3 class="text-base font-extrabold text-navy dark:text-white">${esc(room.name)}</h3>
                  <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">${esc(room.building)} • الطابق ${esc(room.floor)}</p>
                </div>
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                  isFree
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : conflict.kind === 'maintenance'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                }">${isFree ? 'شاغرة' : conflict.kind === 'maintenance' ? 'صيانة' : 'مشغولة'}</span>
              </div>

              <div class="flex flex-wrap gap-1.5 text-[11px] font-bold mb-3">
                <span class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">${esc(room.type)}</span>
                <span class="px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-navy dark:text-sky-300">السعة: ${room.capacity} طالب</span>
              </div>

              <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-3">${esc(room.equipment)}</p>

              ${conflict ? `
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] mb-3">
                  <div class="font-extrabold text-slate-700 dark:text-slate-200">${esc(conflict.label)}</div>
                  <div class="text-slate-500 dark:text-slate-400 mt-0.5">${esc(conflict.sub)}</div>
                </div>
              ` : ''}
            </div>

            <button type="button" ${!isFree ? 'disabled' : ''} onclick="window.app.openBookingModal('${esc(room.id)}')"
                    class="w-full py-2.5 rounded-xl text-xs font-bold transition ${
                      isFree
                        ? 'bg-brand hover:bg-brand-dark text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    }">
              ${isFree ? 'حجز القاعة' : 'غير متاحة في هذا الوقت'}
            </button>
          </div>`;
        }).join('')}
      </div>
    `;
  }

  // ---------- عرض الجدول الدراسي ----------
  function renderTimetableView() {
    const f = state.filters;
    const classes = ['الكل', ...new Set(state.timetable.map(x => x.class_name))];
    const teachers = ['الكل', ...new Set(state.timetable.map(x => x.teacher))];

    const filtered = state.timetable.filter(item => {
      if (f.ttClass !== 'الكل' && item.class_name !== f.ttClass) return false;
      if (f.ttTeacher !== 'الكل' && item.teacher !== f.ttTeacher) return false;
      return true;
    });

    $('page-title').textContent = 'الجدول الدراسي';
    $('page-count').textContent = String(filtered.length);

    const canEdit = state.user && (state.user.role === 'admin' || state.user.role === 'teacher');

    $('main-content').innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm mb-5">
        <div class="flex flex-wrap gap-2.5 flex-1">
          <select onchange="window.app.setFilter('ttClass', this.value)" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold">
            ${classes.map(c => `<option ${f.ttClass === c ? 'selected' : ''} value="${esc(c)}">المرحلة/الشعبة: ${esc(c)}</option>`).join('')}
          </select>
          <select onchange="window.app.setFilter('ttTeacher', this.value)" class="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold">
            ${teachers.map(t => `<option ${f.ttTeacher === t ? 'selected' : ''} value="${esc(t)}">التدريسي: ${esc(t)}</option>`).join('')}
          </select>
        </div>
        ${canEdit ? `
          <button type="button" onclick="window.app.openImportModal()"
                  class="px-4 py-2 rounded-xl bg-navy hover:bg-navy-dark text-white text-xs font-bold shadow-sm transition">
            استيراد / تصدير الجدول
          </button>
        ` : ''}
      </div>

      <div class="overflow-x-auto bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <table class="w-full min-w-[780px] text-xs border-collapse">
          <thead>
            <tr class="bg-navy text-white">
              <th class="p-3 text-right font-extrabold border-l border-navy-light w-28">اليوم / الحصة</th>
              ${D.PERIODS.map(p => `<th class="p-3 text-center font-extrabold border-l border-navy-light">${esc(p.label)}<div class="text-[10px] font-normal text-sky-100">${p.start} - ${p.end}</div></th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${D.DAYS.map(day => `
              <tr class="border-t border-slate-100 dark:border-slate-800">
                <td class="p-3 font-extrabold text-navy dark:text-sky-300 bg-slate-50 dark:bg-slate-800/60 border-l border-slate-100 dark:border-slate-800">${esc(day)}</td>
                ${D.PERIODS.map(p => {
                  const hits = filtered.filter(x => x.day === day && Number(x.period) === p.period);
                  if (!hits.length) return `<td class="p-2 text-center text-slate-300 dark:text-slate-600 border-l border-slate-100 dark:border-slate-800">—</td>`;
                  return `<td class="p-1.5 align-top border-l border-slate-100 dark:border-slate-800 space-y-1.5">
                    ${hits.map(h => `
                      <div class="p-2 rounded-xl border ${h.lesson_type === 'عملي' ? 'bg-orange-50 dark:bg-orange-950/30 border-orange-200 dark:border-orange-900' : 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900'}">
                        <div class="font-extrabold text-slate-800 dark:text-white">${esc(h.subject)}</div>
                        <div class="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5">${esc(h.room)} • ${esc(h.lesson_type)}</div>
                        <div class="text-[10px] text-slate-500 dark:text-slate-400 truncate">${esc(h.class_name)}</div>
                      </div>
                    `).join('')}
                  </td>`;
                }).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // ---------- عرض الحجوزات ----------
  function renderBookingsView() {
    const isAdmin = state.user.role === 'admin';
    const base = isAdmin
      ? state.bookings
      : state.bookings.filter(b => b.user_email === state.user.email || b.teacher === state.user.name);

    const tabs = ['الكل', 'قيد الانتظار', 'مؤكد', 'مرفوض', 'ملغي'];
    const filtered = base.filter(b => {
      if (state.filters.bkStatus !== 'الكل' && b.status !== state.filters.bkStatus) return false;
      if (state.filters.bkQuery) {
        const q = state.filters.bkQuery.toLowerCase();
        if (!`${b.code} ${b.room} ${b.purpose} ${b.teacher} ${b.user_name}`.toLowerCase().includes(q)) return false;
      }
      return true;
    }).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));

    $('page-title').textContent = isAdmin ? 'إدارة الحجوزات' : 'حجوزاتي';
    $('page-count').textContent = String(filtered.length);

    $('main-content').innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div class="flex flex-wrap gap-1.5">
          ${tabs.map(t => `
            <button type="button" onclick="window.app.setFilter('bkStatus', '${t}')"
                    class="px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                      state.filters.bkStatus === t
                        ? 'bg-navy text-white border-navy'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }">${t}</button>
          `).join('')}
        </div>
        <input id="bookings-search-input" type="text" placeholder="ابحث بالرمز أو القاعة..." value="${esc(state.filters.bkQuery)}" oninput="window.app.setFilter('bkQuery', this.value)"
               class="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:border-navy w-full sm:w-64" />
      </div>

      ${!filtered.length ? `
        <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm font-bold text-slate-400">
          لا توجد حجوزات مطابقة للفلتر الحالي.
        </div>
      ` : `
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          ${filtered.map(bk => {
            const meta = D.STATUS_META[bk.status] || D.STATUS_META['ملغي'];
            const canCancel = (bk.user_email === state.user.email || isAdmin) && (bk.status === 'مؤكد' || bk.status === 'قيد الانتظار');
            return `
            <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm animate-in">
              <div class="flex items-start justify-between gap-2 mb-3">
                <div>
                  <div class="text-xs font-mono font-bold text-brand">${esc(bk.code)}</div>
                  <h3 class="text-base font-extrabold text-navy dark:text-white">${esc(bk.room)}</h3>
                  <p class="text-xs text-slate-600 dark:text-slate-300 mt-0.5">${esc(bk.purpose)}</p>
                </div>
                <span class="px-2.5 py-1 rounded-full text-[11px] font-extrabold border shrink-0 ${meta.cls}">${esc(bk.status)}</span>
              </div>

              <div class="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-3 mb-3">
                <div><span class="text-slate-400">التاريخ:</span> <strong class="mr-1">${esc(bk.date)}</strong></div>
                <div><span class="text-slate-400">الوقت:</span> <strong class="mr-1">${esc(bk.start_time)} - ${esc(bk.end_time)}</strong></div>
                <div><span class="text-slate-400">التدريسي:</span> <strong class="mr-1">${esc(bk.teacher)}</strong></div>
                <div><span class="text-slate-400">الطلاب:</span> <strong class="mr-1">${bk.students}</strong></div>
              </div>

              ${bk.notes ? `<p class="text-[11px] text-slate-500 dark:text-slate-400 mb-3">ملاحظة: ${esc(bk.notes)}</p>` : ''}

              <div class="flex flex-wrap gap-2">
                <button type="button" onclick="window.app.openPassModal('${esc(bk.code)}')"
                        class="flex-1 py-2 px-3 rounded-xl bg-navy hover:bg-navy-dark text-white text-xs font-bold transition">بطاقة QR / الباركود</button>
                ${isAdmin && bk.status === 'قيد الانتظار' ? `
                  <button type="button" onclick="window.app.updateBookingStatus('${esc(bk.code)}', 'مؤكد')"
                          class="py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition">اعتماد</button>
                  <button type="button" onclick="window.app.updateBookingStatus('${esc(bk.code)}', 'مرفوض')"
                          class="py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition">رفض</button>
                ` : ''}
                ${canCancel ? `
                  <button type="button" onclick="window.app.updateBookingStatus('${esc(bk.code)}', 'ملغي')"
                          class="py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 transition">إلغاء</button>
                ` : ''}
              </div>
            </div>`;
          }).join('')}
        </div>
      `}
    `;
  }

  // ---------- التحقق بالباركود ----------
  function renderScannerView() {
    $('page-title').textContent = 'التحقق بالباركود';
    $('page-count').textContent = String(state.bookings.filter(b => b.status === 'مؤكد').length);

    $('main-content').innerHTML = `
      <div class="max-w-xl mx-auto bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <h2 class="text-base font-extrabold text-navy dark:text-white mb-1">فحص صلاحية بطاقة الحجز</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mb-4">أدخل رمز الحجز (مثل UOT-2026-1001) أو الصق محتوى رمز QR المقروء للتحقق الفوري.</p>
        <div class="flex gap-2">
          <input id="scan-input" type="text" placeholder="UOT-2026-1001"
                 class="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono outline-none focus:border-navy" />
          <button type="button" onclick="window.app.verifyScannedCode()"
                  class="px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs font-bold transition">تحقق</button>
        </div>
        <div id="scan-result" class="mt-5"></div>
      </div>
    `;
  }

  function verifyScannedCode() {
    const raw = ($('scan-input').value || '').trim();
    if (!raw) return;
    const code = raw.split('|')[0].trim().toUpperCase();
    const bk = state.bookings.find(b => b.code.toUpperCase() === code);
    const out = $('scan-result');
    if (!bk) {
      out.innerHTML = `<div class="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold">لم يتم العثور على حجز بهذا الرمز: ${esc(code)}</div>`;
      return;
    }
    const ok = bk.status === 'مؤكد';
    out.innerHTML = `
      <div class="p-4 rounded-2xl border ${ok ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800' : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'}">
        <div class="flex items-center justify-between mb-2">
          <span class="text-sm font-extrabold ${ok ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'}">${ok ? 'بطاقة صالحة ومؤكدة' : 'الحالة: ' + esc(bk.status)}</span>
          <span class="font-mono text-xs font-bold">${esc(bk.code)}</span>
        </div>
        <div class="space-y-1 text-xs text-slate-700 dark:text-slate-200">
          <div>القاعة: <strong>${esc(bk.room)}</strong></div>
          <div>التاريخ والوقت: <strong>${esc(bk.date)} • ${esc(bk.start_time)} - ${esc(bk.end_time)}</strong></div>
          <div>الحاجز: <strong>${esc(bk.user_name)}</strong> | التدريسي: <strong>${esc(bk.teacher)}</strong></div>
          <div>الغرض: <strong>${esc(bk.purpose)}</strong> | عدد الطلاب: <strong>${bk.students}</strong></div>
        </div>
        <button type="button" onclick="window.app.openPassModal('${esc(bk.code)}')"
                class="mt-3 w-full py-2 rounded-xl bg-navy text-white text-xs font-bold">عرض البطاقة والباركود</button>
      </div>
    `;
  }

  // ---------- لوحة المسؤول ----------
  function renderAdminView() {
    if (state.user.role !== 'admin') return setView('rooms');
    const totalRooms = state.rooms.length;
    const availRooms = state.rooms.filter(r => r.status === 'متاحة').length;
    const pending = state.bookings.filter(b => b.status === 'قيد الانتظار').length;
    const confirmed = state.bookings.filter(b => b.status === 'مؤكد').length;

    $('page-title').textContent = 'لوحة المسؤول';
    $('page-count').textContent = String(totalRooms);

    $('main-content').innerHTML = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div class="text-xs font-bold text-slate-400">إجمالي القاعات</div>
          <div class="text-2xl font-black text-navy dark:text-white mt-1">${totalRooms}</div>
        </div>
        <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div class="text-xs font-bold text-slate-400">القاعات المتاحة</div>
          <div class="text-2xl font-black text-emerald-600 mt-1">${availRooms}</div>
        </div>
        <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div class="text-xs font-bold text-slate-400">بانتظار الموافقة</div>
          <div class="text-2xl font-black text-brand mt-1">${pending}</div>
        </div>
        <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
          <div class="text-xs font-bold text-slate-400">حجوزات مؤكدة</div>
          <div class="text-2xl font-black text-navy dark:text-sky-300 mt-1">${confirmed}</div>
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm mb-5">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 class="text-sm font-extrabold text-navy dark:text-white">إدارة حالة القاعات</h3>
          <button type="button" onclick="window.app.exportBookingsCSV()" class="px-3.5 py-2 rounded-xl bg-navy text-white text-xs font-bold">تصدير الحجوزات CSV</button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs">
            <thead>
              <tr class="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th class="p-2 text-right">القاعة</th>
                <th class="p-2 text-right">المبنى</th>
                <th class="p-2 text-center">السعة</th>
                <th class="p-2 text-center">الحالة</th>
                <th class="p-2 text-center">إجراء</th>
              </tr>
            </thead>
            <tbody>
              ${state.rooms.map(r => `
                <tr class="border-b border-slate-100 dark:border-slate-800/70">
                  <td class="p-2 font-bold">${esc(r.name)}</td>
                  <td class="p-2 text-slate-500">${esc(r.building)}</td>
                  <td class="p-2 text-center font-bold">${r.capacity}</td>
                  <td class="p-2 text-center"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${r.status === 'متاحة' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${esc(r.status)}</span></td>
                  <td class="p-2 text-center">
                    <button type="button" onclick="window.app.toggleRoomStatus('${esc(r.id)}')" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-brand hover:text-white text-[11px] font-bold transition">
                      ${r.status === 'متاحة' ? 'تحويل لصيانة' : 'تفعيل القاعة'}
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ---------- الإعدادات والمزامنة ----------
  function renderSettingsView() {
    $('page-title').textContent = 'الإعدادات';
    $('page-count').textContent = '1';
    const lastSync = readLS(KEYS.LAST_SYNC, 'لم تتم المزامنة بعد');

    $('main-content').innerHTML = `
      <div class="max-w-2xl space-y-4">
        <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <h3 class="text-sm font-extrabold text-navy dark:text-white mb-3">بيانات الحساب</h3>
          <div class="text-xs space-y-1.5 text-slate-600 dark:text-slate-300">
            <div>الاسم: <strong>${esc(state.user.name)}</strong></div>
            <div>البريد: <strong>${esc(state.user.email)}</strong></div>
            <div>الصفة: <strong>${esc(D.ROLE_LABELS[state.user.role])}</strong></div>
            ${state.user.dept ? `<div>القسم: <strong>${esc(state.user.dept)}</strong></div>` : ''}
          </div>
        </div>

        <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
          <h3 class="text-sm font-extrabold text-navy dark:text-white">الربط مع Google Sheets (Code.gs Web App)</h3>
          <div>
            <label class="block text-xs font-bold mb-1">رابط نشر Web App</label>
            <input id="set-sheets-url" type="url" value="${esc(state.settings.sheetsUrl || '')}" placeholder="https://script.google.com/macros/s/.../exec"
                   class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono outline-none focus:border-navy" />
          </div>
          <div>
            <label class="block text-xs font-bold mb-1">رمز API اختياري (API_TOKEN)</label>
            <input id="set-api-token" type="password" value="${esc(state.settings.apiToken || '')}" placeholder="اتركه فارغاً إذا غير مفعل"
                   class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono outline-none focus:border-navy" />
          </div>
          <p class="text-[11px] text-slate-400">آخر مزامنة: ${esc(lastSync)}</p>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="window.app.saveSettings()" class="px-4 py-2 rounded-xl bg-navy text-white text-xs font-bold">حفظ الإعدادات</button>
            <button type="button" onclick="window.app.syncFromSheets(true)" class="px-4 py-2 rounded-xl bg-brand text-white text-xs font-bold">مزامنة الآن</button>
          </div>
        </div>

        <div class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-wrap gap-2">
          <button type="button" onclick="window.app.toggleTheme()" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">تبديل الوضع النهاري / الليلي</button>
          <button type="button" onclick="window.app.replaySplash()" class="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">إعادة عرض شاشة البداية</button>
          <button type="button" onclick="window.app.resetDemoData()" class="px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold">إعادة ضبط البيانات التجريبية</button>
        </div>
      </div>
    `;
  }

  // ---------- نافذة الحجز ----------
  function openBookingModal(roomId) {
    const room = state.rooms.find(r => r.id === roomId);
    if (!room) return;
    state.activeRoom = room;

    $('bm-room-name').textContent = `حجز ${room.name}`;
    $('bm-room-meta').textContent = `${room.building} • ${room.type} • السعة القصوى: ${room.capacity} طالب`;
    $('bm-user-name').textContent = state.user.name;
    $('bm-max-hint').textContent = `(الحد الأقصى: ${room.capacity})`;
    $('bm-students').max = String(room.capacity);
    $('bm-students').value = '';
    $('bm-date').value = state.filters.date || D.todayISO();
    $('bm-start').value = state.filters.start || '08:30';
    $('bm-end').value = state.filters.end || '10:00';
    $('bm-teacher').value = state.user.role === 'teacher' ? state.user.name : '';
    $('bm-purpose').value = '';
    $('bm-error').classList.add('hidden');

    $('bm-period-chips').innerHTML = D.PERIODS.map(p => `
      <button type="button" onclick="window.app.selectBookingPeriod(${p.period})"
              class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-navy hover:text-white transition">
        ${esc(p.label)} (${p.start}-${p.end})
      </button>
    `).join('');

    $('booking-modal').classList.remove('hidden');
  }

  function selectBookingPeriod(period) {
    const p = D.PERIODS.find(x => x.period === Number(period));
    if (!p) return;
    $('bm-start').value = p.start;
    $('bm-end').value = p.end;
  }

  function submitBooking(e) {
    e.preventDefault();
    const room = state.activeRoom;
    if (!room) return;
    const errEl = $('bm-error');
    const showErr = (m) => { errEl.textContent = m; errEl.classList.remove('hidden'); };

    const students = Number($('bm-students').value);
    const date = $('bm-date').value;
    const teacher = $('bm-teacher').value.trim();
    const purpose = $('bm-purpose').value.trim();
    const start = $('bm-start').value;
    const end = $('bm-end').value;

    if (isNaN(students) || students < 1) return showErr('يرجى إدخال عدد صحيح للطلاب.');
    if (students > room.capacity) return showErr(`عدد الطلاب (${students}) يتجاوز سعة القاعة القصوى (${room.capacity}).`);
    if (D.timeToMinutes(end) <= D.timeToMinutes(start)) return showErr('وقت الانتهاء يجب أن يكون بعد وقت البداية.');
    if (room.status === 'صيانة') return showErr('هذه القاعة قيد الصيانة حالياً.');

    const conflict = getRoomConflict(room.name, date, start, end);
    if (conflict) return showErr(`يوجد تعارض زمني مع ${conflict.label} (${conflict.sub}).`);

    errEl.classList.add('hidden');
    const existingNums = state.bookings
      .map(b => {
        const m = String(b.code || '').match(/(\d+)$/);
        return m ? Number(m[1]) : 1000;
      });
    const nextNum = Math.max(1000, ...existingNums) + 1;
    const code = `${D.CONFIG.BOOKING_PREFIX}${nextNum}`;
    const autoOk = D.CONFIG.AUTO_CONFIRM_ROLES.includes(state.user.role);
    const periodMatch = D.PERIODS.find(p => p.start === start && p.end === end);

    const booking = {
      code,
      room: room.name,
      room_id: room.id,
      user_name: state.user.name,
      user_email: state.user.email,
      user_role: state.user.role,
      teacher,
      purpose,
      students,
      date,
      period: periodMatch ? periodMatch.period : 0,
      start_time: start,
      end_time: end,
      status: autoOk ? 'مؤكد' : 'قيد الانتظار',
      notes: autoOk ? 'تم التأكيد تلقائياً بعد فحص السعة وعدم وجود تعارض' : 'بانتظار موافقة مسؤول القاعات',
      created_at: new Date().toISOString()
    };

    state.bookings.unshift(booking);
    saveBookings();
    addNotification(
      autoOk ? `تم تأكيد الحجز ${code}` : `تم إرسال طلب الحجز ${code}`,
      `${room.name} • ${date} (${start} - ${end})`,
      autoOk ? 'success' : 'warning',
      state.user.email,
      code
    );

    closeModal('booking-modal');
    pushToSheets('createBooking', { booking });
    toast(autoOk ? 'تم تأكيد الحجز وإنشاء بطاقة QR' : 'تم إرسال الطلب للمراجعة', 'success');
    openPassModal(code);
    renderCurrentView();
  }

  // ---------- بطاقة الحجز والباركود ----------
  function openPassModal(code) {
    const bk = state.bookings.find(b => b.code === code);
    if (!bk) return;
    state.currentPass = bk;

    $('pass-code').textContent = bk.code;
    const statusEl = $('pass-status');
    const meta = D.STATUS_META[bk.status] || D.STATUS_META['ملغي'];
    statusEl.textContent = bk.status;
    statusEl.className = `px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${meta.badge}`;

    const qrPayload = `${bk.code}|${bk.room}|${bk.date}|${bk.start_time}-${bk.end_time}|${bk.status}`;
    B.renderQR('#pass-qr', qrPayload, { size: 176, margin: 3, dark: '#04568a', light: '#ffffff' });
    B.renderCode128('#pass-barcode', bk.code, { height: 48, barWidth: 1.7 });

    const rows = [
      ['القاعة', bk.room],
      ['التاريخ', bk.date],
      ['الوقت', `${bk.start_time} - ${bk.end_time}`],
      ['اسم الحاجز', bk.user_name],
      ['التدريسي', bk.teacher],
      ['عدد الطلاب', String(bk.students)],
      ['الغرض', bk.purpose]
    ];
    $('pass-details').innerHTML = rows.map(([k, v]) => `
      <div class="flex items-center justify-between gap-2">
        <span class="text-slate-400 font-semibold">${esc(k)}</span>
        <span class="font-extrabold text-slate-800 dark:text-slate-100 text-left truncate max-w-[65%]">${esc(v)}</span>
      </div>
    `).join('');

    $('pass-modal').classList.remove('hidden');
  }

  function downloadCurrentPassQR() {
    const bk = state.currentPass;
    if (!bk) return;
    const qrPayload = `${bk.code}|${bk.room}|${bk.date}|${bk.start_time}-${bk.end_time}|${bk.status}`;
    B.downloadQRAsPNG(qrPayload, `${bk.code}.png`, 640);
    toast('تم حفظ صورة رمز QR', 'success');
  }

  function copyCurrentPassCode() {
    const bk = state.currentPass;
    if (!bk) return;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(bk.code).then(() => toast('تم نسخ الرمز: ' + bk.code, 'success'));
    } else {
      toast('الرمز: ' + bk.code, 'info');
    }
  }

  // ---------- الإشعارات ----------
  function addNotification(title, body, type, targetEmail, bookingCode) {
    state.notifs.unshift({
      id: 'N' + Date.now().toString().slice(-6),
      title, body, type: type || 'info', read: false,
      target_email: targetEmail || 'all', booking_code: bookingCode || '',
      created_at: new Date().toISOString()
    });
    saveNotifs();
    updateNotifBadge();
  }

  function userNotifs() {
    if (!state.user) return [];
    return state.notifs.filter(n => n.target_email === 'all' || n.target_email === state.user.email || state.user.role === 'admin');
  }

  function updateNotifBadge() {
    const badge = $('notif-badge');
    if (!badge) return;
    const unread = userNotifs().filter(n => !n.read).length;
    badge.textContent = String(unread);
    badge.classList.toggle('hidden', unread === 0);
  }

  function toggleNotifDrawer(open) {
    const drawer = $('notif-drawer');
    const overlay = $('notif-overlay');
    if (open) {
      overlay.classList.remove('hidden');
      drawer.classList.remove('-translate-x-full');
      const list = userNotifs();
      $('notif-list').innerHTML = !list.length
        ? `<p class="text-center text-xs text-slate-400 py-8">لا توجد إشعارات حالياً</p>`
        : list.map(n => `
          <div onclick="window.app.openNotif('${esc(n.id)}')" class="cursor-pointer p-3 rounded-2xl border transition ${
            n.read ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800' : 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800'
          }">
            <div class="text-xs font-extrabold text-navy dark:text-white">${esc(n.title)}</div>
            <div class="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">${esc(n.body)}</div>
          </div>
        `).join('');
    } else {
      overlay.classList.add('hidden');
      drawer.classList.add('-translate-x-full');
    }
  }

  function openNotif(id) {
    const n = state.notifs.find(x => x.id === id);
    if (!n) return;
    n.read = true;
    saveNotifs();
    updateNotifBadge();
    if (n.booking_code) {
      toggleNotifDrawer(false);
      openPassModal(n.booking_code);
    }
  }

  function markAllNotifsRead() {
    userNotifs().forEach(n => { n.read = true; });
    saveNotifs();
    updateNotifBadge();
    toggleNotifDrawer(false);
    toast('تم تعليم جميع الإشعارات كمقروءة', 'success');
  }

  // ---------- استيراد / تصدير الجدول ----------
  function openImportModal() {
    $('import-json').value = '';
    $('import-modal').classList.remove('hidden');
  }

  function importTimetable() {
    try {
      const parsed = JSON.parse($('import-json').value.trim());
      if (!Array.isArray(parsed) || !parsed.length) throw new Error('JSON غير صالح');
      state.timetable = parsed.map(x => ({
        class_name: String(x.class_name || '').trim(),
        day: String(x.day || 'الأحد').trim(),
        period: Number(x.period || 1),
        subject: String(x.subject || '').trim(),
        lesson_type: String(x.lesson_type || 'نظري').trim(),
        teacher: String(x.teacher || '').trim(),
        room: String(x.room || '').trim()
      }));
      saveTimetable();
      pushToSheets('importTimetable', { timetable: state.timetable });
      closeModal('import-modal');
      toast(`تم تحديث الجدول (${state.timetable.length} محاضرة)`, 'success');
      renderCurrentView();
    } catch (err) {
      toast('صيغة JSON غير صحيحة، تحقق من الأقواس والحقول', 'error');
    }
  }

  function downloadCSV(filename, headers, rows) {
    const escCell = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const csv = '\uFEFF' + [headers.map(escCell).join(','), ...rows.map(r => r.map(escCell).join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportTimetable() {
    downloadCSV(
      'uotcs_timetable.csv',
      ['class_name', 'day', 'period', 'subject', 'lesson_type', 'teacher', 'room'],
      state.timetable.map(x => [x.class_name, x.day, x.period, x.subject, x.lesson_type, x.teacher, x.room])
    );
    toast('تم تصدير الجدول بصيغة CSV', 'success');
  }

  function exportBookingsCSV() {
    downloadCSV(
      'uotcs_bookings.csv',
      ['code', 'room', 'date', 'start_time', 'end_time', 'user_name', 'teacher', 'students', 'purpose', 'status', 'notes'],
      state.bookings.map(b => [b.code, b.room, b.date, b.start_time, b.end_time, b.user_name, b.teacher, b.students, b.purpose, b.status, b.notes])
    );
    toast('تم تصدير الحجوزات بصيغة CSV', 'success');
  }

  // ---------- المزامنة مع Google Sheets ----------
  function updateSyncIndicator(mode, label) {
    state.syncState = mode;
    const dot = $('sync-dot');
    const lbl = $('sync-label');
    if (dot) dot.className = `sync-dot ${mode}`;
    if (lbl) lbl.textContent = label;
  }

  async function syncFromSheets(showToast) {
    const url = (state.settings.sheetsUrl || '').trim();
    if (!url) {
      updateSyncIndicator('offline', 'محلي');
      if (showToast) toast('أضف رابط Google Sheets Web App من صفحة الإعدادات أولاً', 'warning');
      return;
    }
    updateSyncIndicator('syncing', 'مزامنة...');
    try {
      const qs = new URLSearchParams({ action: 'sync' });
      if (state.settings.apiToken) qs.set('token', state.settings.apiToken);
      const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}${qs.toString()}`);
      const json = await res.json();
      if (!json || !json.ok) throw new Error(json && json.error ? json.error : 'استجابة غير متوقعة');

      if (Array.isArray(json.rooms) && json.rooms.length) { state.rooms = json.rooms; saveRooms(); }
      if (Array.isArray(json.timetable) && json.timetable.length) { state.timetable = json.timetable; saveTimetable(); }
      if (Array.isArray(json.bookings)) { state.bookings = json.bookings; saveBookings(); }
      if (Array.isArray(json.teachers) && json.teachers.length) { state.teachers = json.teachers; writeLS(KEYS.TEACHERS, state.teachers); }

      const ts = new Date().toLocaleString('ar-IQ');
      writeLS(KEYS.LAST_SYNC, ts);
      updateSyncIndicator('online', 'متصل');
      if (showToast) toast('تمت المزامنة مع Google Sheets بنجاح', 'success');
      populateSelectOptions();
      renderCurrentView();
    } catch (err) {
      updateSyncIndicator('offline', 'تعذر الاتصال');
      if (showToast) toast('تعذر الاتصال بـ Google Sheets — يعمل التطبيق محلياً', 'warning');
    }
  }

  async function pushToSheets(action, payload) {
    const url = (state.settings.sheetsUrl || '').trim();
    if (!url) return;
    try {
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ action, token: state.settings.apiToken || '' }, payload))
      });
    } catch (e) { /* حفظ محلي متاح دائماً */ }
  }

  // ---------- إجراءات متفرقة ----------
  function updateBookingStatus(code, status) {
    const bk = state.bookings.find(b => b.code === code);
    if (!bk) return;
    bk.status = status;
    bk.notes = status === 'مؤكد' ? 'تم الاعتماد من قبل المسؤول' : status === 'ملغي' ? 'تم الإلغاء من المستخدم' : 'تم الرفض من المسؤول';
    saveBookings();
    addNotification(`تحديث حالة الحجز ${code}`, `أصبحت الحالة: ${status} (${bk.room})`, status === 'مؤكد' ? 'success' : 'error', bk.user_email, code);
    pushToSheets('updateBookingStatus', { code, status, notes: bk.notes });
    toast(`تم تحديث الحالة إلى: ${status}`, 'success');
    renderCurrentView();
  }

  function toggleRoomStatus(roomId) {
    const r = state.rooms.find(x => x.id === roomId);
    if (!r) return;
    r.status = r.status === 'متاحة' ? 'صيانة' : 'متاحة';
    saveRooms();
    pushToSheets('updateRoomStatus', { id: r.id, status: r.status });
    toast(`تم تحديث حالة ${r.name} إلى ${r.status}`, 'success');
    renderCurrentView();
  }

  function setFilter(key, val) {
    const keepFocusId = (key === 'query') ? 'rooms-search-input' : (key === 'bkQuery') ? 'bookings-search-input' : null;
    let caret = null;
    if (keepFocusId) {
      const active = document.activeElement;
      if (active && active.id === keepFocusId) caret = active.selectionStart;
    }
    state.filters[key] = val;
    renderCurrentView();
    if (keepFocusId) {
      const el = $(keepFocusId);
      if (el) {
        el.focus();
        const pos = caret == null ? el.value.length : caret;
        try { el.setSelectionRange(pos, pos); } catch (e) { /* تجاهل */ }
      }
    }
  }

  function pickRoomPeriod(period) {
    const p = D.PERIODS.find(x => x.period === Number(period));
    if (!p) return;
    state.filters.period = p.period;
    state.filters.start = p.start;
    state.filters.end = p.end;
    renderRoomsView();
  }

  function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    writeLS(KEYS.THEME, isDark ? 'dark' : 'light');
  }

  function closeModal(id) {
    const el = $(id);
    if (el) el.classList.add('hidden');
  }

  function saveSettings() {
    state.settings.sheetsUrl = ($('set-sheets-url').value || '').trim();
    state.settings.apiToken = ($('set-api-token').value || '').trim();
    writeLS(KEYS.SETTINGS, state.settings);
    toast('تم حفظ الإعدادات', 'success');
    updateSyncIndicator('offline', state.settings.sheetsUrl ? 'جاهز للمزامنة' : 'محلي');
  }

  function replaySplash() { startSplash(true); }

  function resetDemoData() {
    Object.values(KEYS).forEach(k => localStorage.removeItem(k));
    loadAllState();
    populateSelectOptions();
    toast('تمت إعادة ضبط جميع البيانات التجريبية', 'success');
    setView('rooms');
  }

  // تصدير الواجهة العامة المتوافقة مع index.html
  window.app = {
    setAuthTab,
    onSignupRoleChange,
    handleLogin,
    quickLogin,
    handleSignup,
    handleLogout,
    setView,
    setFilter,
    pickRoomPeriod,
    toggleTheme,
    toggleNotifDrawer,
    openNotif,
    markAllNotifsRead,
    openBookingModal,
    selectBookingPeriod,
    submitBooking,
    openPassModal,
    downloadCurrentPassQR,
    copyCurrentPassCode,
    verifyScannedCode,
    openImportModal,
    importTimetable,
    exportTimetable,
    exportBookingsCSV,
    updateBookingStatus,
    toggleRoomStatus,
    syncFromSheets,
    saveSettings,
    replaySplash,
    resetDemoData,
    closeModal
  };

  document.addEventListener('DOMContentLoaded', () => {
    injectFallbackStyles();
    loadAllState();
    injectLogos();
    populateSelectOptions();
    startSplash(false);
  });
})();
