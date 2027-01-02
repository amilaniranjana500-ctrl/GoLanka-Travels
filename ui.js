/* ==========================================================================
   Tourism Guide — Shared UI Shell, Navbar, Toasts, Modals & Theme
   ========================================================================== */

function applyTheme() {
  if (!localStorage.getItem('tg_theme_v2_set')) {
    if (window.AppState?.settings) window.AppState.settings.theme = 'glass';
    localStorage.setItem('tg_theme_v2_set', '1');
  }
  const theme = window.AppState?.settings?.theme || 'glass';
  const isLight = theme === 'light';
  document.documentElement.classList.toggle('dark', !isLight);
  document.documentElement.classList.toggle('theme-glass', !isLight);
}

function toggleTheme() {
  localStorage.setItem('tg_theme_v2_set', '1');
  const cur = window.AppState?.settings?.theme || 'glass';
  window.AppState.settings.theme = cur === 'light' ? 'glass' : 'light';
  saveState();
  applyTheme();
  const icon = document.getElementById('theme-icon');
  if (icon) {
    icon.textContent = window.AppState.settings.theme === 'light' ? '🌙' : '☀️';
  }
}

function showToast(message, type = 'info') {
  let root = document.getElementById('toast-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-root';
    root.className = 'fixed bottom-24 md:bottom-5 inset-x-3 sm:inset-x-auto sm:right-5 z-50 flex flex-col gap-2.5 sm:max-w-sm pointer-events-none';
    document.body.appendChild(root);
  }

  const colors = {
    success: 'bg-emerald-600 text-white border-emerald-500',
    warning: 'bg-amber-500 text-slate-950 border-amber-400',
    error: 'bg-rose-600 text-white border-rose-500',
    info: 'bg-slate-900 dark:bg-slate-800 text-white border-slate-700'
  };
  const icons = { success: '✓', warning: '⚠', error: '✕', info: 'ℹ' };

  const el = document.createElement('div');
  el.className = `animate-toast pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border ${colors[type] || colors.info}`;
  el.innerHTML = `
    <span class="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold shrink-0">${icons[type] || 'ℹ'}</span>
    <span class="text-sm font-medium leading-snug">${message}</span>
  `;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(20px)';
    el.style.transition = 'all 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3600);
}

function openModal(title, bodyHtml, maxWidth = 'max-w-lg') {
  closeModal();
  const root = document.createElement('div');
  root.id = 'golanka-modal';
  root.className = 'fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-sm';
  root.innerHTML = `
    <div class="mobile-sheet glass-modal-panel bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl w-full ${maxWidth} max-h-[88vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
      <div class="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-2.5 sm:hidden shrink-0"></div>
      <div class="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate pr-2">${title}</h3>
        <button onclick="closeModal()" class="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 transition shrink-0">✕</button>
      </div>
      <div class="p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto">${bodyHtml}</div>
    </div>
  `;
  root.addEventListener('click', (e) => {
    if (e.target === root) closeModal();
  });
  document.body.appendChild(root);
}

function closeModal() {
  const existing = document.getElementById('golanka-modal');
  if (existing) existing.remove();
}

function renderNavbar(activePage) {
  const auth = getAuthSession();
  if (!auth) return;

  const isAdmin = auth.role === 'admin';
  const navSvg = (path, cls = 'w-5 h-5') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
  const navItems = [
    {
      id: 'dashboard', label: 'Home', href: 'dashboard.html', show: true,
      icon: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V19a2 2 0 002 2h10a2 2 0 002-2V9.5"/>'
    },
    {
      id: 'daily-log', label: 'Log', href: 'daily-log.html', show: true,
      icon: '<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/>'
    },
    {
      id: 'salary', label: 'Salary', href: 'salary.html', show: !isAdmin,
      icon: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>'
    },
    {
      id: 'finance', label: 'Finance', href: 'finance.html', show: isAdmin,
      icon: '<path d="M19 7V4a1 1 0 00-1-1H5a2 2 0 000 4h15a1 1 0 011 1v4h-3a2 2 0 000 4h3a1 1 0 001-1v-2a1 1 0 00-1-1"/><path d="M3 5v14a2 2 0 002 2h15a1 1 0 001-1v-4"/>'
    },
    {
      id: 'reports', label: 'Reports', href: 'reports.html', show: isAdmin,
      icon: '<path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/>'
    },
    {
      id: 'settings', label: 'Settings', href: 'settings.html', show: true,
      icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>'
    }
  ].filter(i => i.show);

  const navContainer = document.getElementById('app-navbar');
  if (!navContainer) return;

  const rawCo = window.AppState.settings.companyName;
  const companyName = (!rawCo || rawCo === 'GoLanka Travels') ? 'Tourism Guide' : rawCo;
  const themeIcon = (window.AppState.settings.theme || 'glass') === 'light' ? '🌙' : '☀️';
  const soloMode = typeof isSoloAccount === 'function' && isSoloAccount();
  const roleBadge = isAdmin
    ? `<span class="px-2.5 py-1 rounded-full text-xs font-semibold ${soloMode ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'}">${soloMode ? 'Solo Admin' : 'Company Admin'}</span>`
    : `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">Guide: ${auth.driverName}</span>`;

  navContainer.innerHTML = `
    <header class="sticky top-0 z-40 pt-[env(safe-area-inset-top)] glass-header backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/70 no-print">
      <div class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-13 min-h-[52px] sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        <div class="flex items-center gap-2 min-w-0">
          ${activePage !== 'dashboard' ? `
            <button type="button" onclick="goBackPage()" title="Back" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 transition active:scale-95 shrink-0">
              ${navSvg('<path d="M15 18l-6-6 6-6"/>', 'w-5 h-5')}
            </button>` : ''}
          <a href="dashboard.html" class="flex items-center gap-2.5 sm:gap-3 group min-w-0">
          <div class="logo-badge-bg w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl overflow-hidden bg-white flex items-center justify-center shadow-sm group-hover:scale-105 transition shrink-0">
            <img src="assets/images/app-icon-192.png" alt="GL" class="w-full h-full object-cover" />
          </div>
          <div class="min-w-0">
            <div class="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-tight truncate">${companyName}</div>
            <div class="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <span id="nav-sync-dot" class="w-2 h-2 rounded-full shrink-0 ${window.SyncStatus === 'connected' ? 'glow-dot-green' : (window.SyncStatus === 'connecting' ? 'bg-amber-400 animate-pulse' : 'bg-slate-400')}"></span>
              <span id="nav-sync-text" class="truncate">${window.SyncStatus === 'connected' ? 'Live Synced' : (window.SyncStatus === 'connecting' ? 'Connecting...' : (window.SyncStatus === 'offline' ? 'Offline' : 'Local Mode'))}</span>
            </div>
          </div>
          </a>
        </div>

        <nav class="hidden md:flex items-center gap-1 glass-dock p-1 rounded-full">
          ${navItems.map(item => `
            <a href="${item.href}" class="px-4 py-2 rounded-full text-xs font-bold transition flex items-center gap-2 ${
              activePage === item.id
                ? 'bg-white/20 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }">
              <span>${navSvg(item.icon, 'w-4 h-4')}</span>
              <span>${item.label}</span>
            </a>
          `).join('')}
        </nav>

        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div class="hidden sm:block">${roleBadge}</div>
          <button onclick="toggleTheme()" title="Toggle Theme" class="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition text-sm">
            <span id="theme-icon">${themeIcon}</span>
          </button>
          <button onclick="logoutUser()" class="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition">
            Logout
          </button>
        </div>
      </div>
    </header>

    <!-- Mobile Fixed Floating Glass Bottom App Bar (Outside header so backdrop-blur doesn't trap fixed positioning on iOS) -->
    <nav class="md:hidden fixed bottom-0 inset-x-0 z-50 px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 pointer-events-none no-print">
      <div class="pointer-events-auto glass-dock flex items-center justify-around rounded-full px-1.5 py-1.5">
        ${navItems.map(item => `
          <a href="${item.href}" class="flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 min-h-[46px] px-1 py-1 rounded-full text-[10px] font-bold transition active:scale-95 ${
            activePage === item.id ? 'text-white bg-white/20 shadow-inner' : 'text-slate-600 dark:text-white/65'
          }">
            <span>${navSvg(item.icon, 'w-[21px] h-[21px]')}</span>
            <span class="truncate max-w-full">${item.label}</span>
          </a>
        `).join('')}
      </div>
    </nav>
  `;
  enforceDriverPreTripGate(auth);
}

let _gateFuelSelected = null;

function enforceDriverPreTripGate(auth) {
  if (!auth || auth.role !== 'guide' || String(auth.driverName || '').trim().toLowerCase() === 'temporary driver') {
    document.getElementById('driver-mandatory-gate')?.remove();
    return;
  }
  const state = window.AppState;
  const today = typeof todayStr === 'function'
    ? todayStr()
    : (typeof formatLocalDate === 'function' ? formatLocalDate() : (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; })());
  const activeTour = (state?.tours || []).find(t =>
    t.status === 'active' &&
    t.assignedGuide === auth.driverName
  );

  if (!activeTour) {
    document.getElementById('driver-mandatory-gate')?.remove();
    return;
  }

  const hasTourLog = (typeof isVehicleCCC === 'function' && isVehicleCCC(activeTour)) ||
    (typeof isTempDriverTour === 'function' && isTempDriverTour(activeTour)) ||
    (activeTour.days?.[today]?.odometer > 0 && activeTour.days?.[today]?.fuelSegments !== undefined && activeTour.days?.[today]?.fuelSegments !== null);

  if (hasTourLog) {
    document.getElementById('driver-mandatory-gate')?.remove();
    return;
  }

  if (document.getElementById('driver-mandatory-gate')) return;
  _gateFuelSelected = null;

  const existingOdo = activeTour?.days?.[today]?.odometer || activeTour?.startKm || '';
  const gate = document.createElement('div');
  gate.id = 'driver-mandatory-gate';
  gate.className = 'fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-4 overflow-y-auto';
  gate.innerHTML = `
    <div class="animate-fade-scale bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-md p-6 space-y-5">
      <div class="flex items-start justify-between gap-3">
        <div>
          <span class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">🚦 Required Before Entry</span>
          <h2 class="font-display text-xl font-extrabold text-slate-900 dark:text-white mt-2">Pre-Trip Check-In</h2>
          <p class="text-xs text-slate-500 mt-0.5">
            Hi <b>${auth.driverName}</b>, mark today’s <b>Odometer (KM)</b> &amp; <b>Fuel Level</b>${activeTour ? ` for tour <b>${activeTour.id}</b>` : ''} to enter.
          </p>
        </div>
        <button type="button" onclick="logoutUser()" class="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 text-xs font-bold shrink-0">Logout</button>
      </div>

      <form onsubmit="submitDriverPreTripGate(event)" class="space-y-4 text-sm">
        <div class="space-y-1.5">
          <label class="text-xs font-bold text-slate-500 uppercase tracking-wider">1. Current Odometer (KM)</label>
          <input id="gate-km" type="number" inputmode="numeric" min="1" required value="${existingOdo}" placeholder="Enter current KM (e.g. 45380)"
            class="w-full px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono-num text-base font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/30" />
        </div>

        <div class="space-y-2.5">
          <div class="flex items-center justify-between">
            <label class="text-xs font-bold text-slate-500 uppercase tracking-wider">2. Fuel Level (Petrol Gauge)</label>
            <span id="gate-fuel-label" class="text-xs font-mono-num font-bold text-blue-500">Tap bar to mark</span>
          </div>

          <!-- Visual Fuel Gauge (E -> 1/2 -> F) -->
          <div class="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-2">
            <div class="flex items-center justify-between text-[11px] font-extrabold text-slate-500 dark:text-slate-400 px-0.5">
              <span class="text-rose-500">E</span>
              <span class="text-amber-500 flex items-center gap-1">
                <span>▼</span><span>½ HALF</span>
              </span>
              <span class="text-emerald-500">F</span>
            </div>
            <div id="gate-fuel-grid" class="grid grid-cols-10 gap-1.5 items-end h-14 pt-1">
              ${Array.from({ length: 10 }, (_, idx) => {
                const lvl = idx + 1;
                const hPct = 45 + lvl * 5.5;
                const isHalf = lvl === 5;
                return `
                  <button type="button" onclick="selectGateFuel(${lvl})" data-fuel="${lvl}" title="${lvl}/10"
                    style="height:${hPct}%"
                    class="gate-fuel-btn relative w-full rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 transition-all ${isHalf ? 'ring-1 ring-amber-400/70' : ''}">
                  </button>`;
              }).join('')}
            </div>
            <div class="flex items-center justify-between pt-1">
              <button type="button" onclick="selectGateFuel(0)" data-fuel="0"
                class="gate-fuel-zero px-2.5 py-1 rounded-lg text-[10px] font-bold border border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-300 hover:border-rose-400 transition">
                0 (Empty)
              </button>
              <button type="button" onclick="selectGateFuel(5)"
                class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition">
                ½ Half Tank (5)
              </button>
              <button type="button" onclick="selectGateFuel(10)"
                class="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition">
                Full (10)
              </button>
            </div>
          </div>
        </div>

        <button type="submit" class="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 transition">
          ✓ Save Fuel &amp; KM &amp; Enter App →
        </button>
      </form>
    </div>
  `;
  document.body.appendChild(gate);
}

function selectGateFuel(val) {
  _gateFuelSelected = val;
  const lbl = document.getElementById('gate-fuel-label');
  if (lbl) {
    const tag = val === 0 ? 'Empty' : val === 5 ? 'Half Tank ½' : val === 10 ? 'Full Tank' : `${val * 10}%`;
    lbl.textContent = `${val}/10 • ${tag}`;
  }
  document.querySelectorAll('.gate-fuel-btn').forEach(b => {
    const seg = Number(b.dataset.fuel);
    const active = seg <= val;
    const isHalf = seg === 5;
    let fillCls = 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600';
    if (active) {
      fillCls = val <= 2
        ? 'bg-rose-500 border-rose-500 shadow-sm shadow-rose-500/30'
        : val <= 5
          ? 'bg-amber-500 border-amber-500 shadow-sm shadow-amber-500/30'
          : 'bg-emerald-500 border-emerald-500 shadow-sm shadow-emerald-500/30';
    }
    b.className = `gate-fuel-btn relative w-full rounded-md border transition-all ${fillCls} ${isHalf ? 'ring-2 ring-amber-400/80' : ''}`;
  });
  const zeroBtn = document.querySelector('.gate-fuel-zero');
  if (zeroBtn) {
    zeroBtn.className = `gate-fuel-zero px-2.5 py-1 rounded-lg text-[10px] font-bold border transition ${
      val === 0
        ? 'bg-rose-600 text-white border-rose-600'
        : 'border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-300 hover:border-rose-400'
    }`;
  }
}

function submitDriverPreTripGate(e) {
  e.preventDefault();
  const auth = typeof getAuthSession === 'function' ? getAuthSession() : null;
  if (!auth || auth.role !== 'guide') return;

  const km = Number(document.getElementById('gate-km')?.value);
  if (!km || km <= 0) return showToast('Please enter a valid Odometer (KM).', 'error');
  if (_gateFuelSelected === null || _gateFuelSelected === undefined) {
    return showToast('Please select the Fuel Level (0–10).', 'error');
  }

  const today = typeof todayStr === 'function'
    ? todayStr()
    : (typeof formatLocalDate === 'function' ? formatLocalDate() : (() => { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; })());
  const state = window.AppState;
  const activeTour = (state?.tours || []).find(t =>
    t.status === 'active' &&
    t.assignedGuide === auth.driverName
  );

  if (activeTour) {
    activeTour.days = activeTour.days || {};
    activeTour.days[today] = activeTour.days[today] || {
      date: today,
      location: '',
      isColombo: false,
      flightMark: false,
      noSalary: false,
      videoClips: 0,
      airportVideo: false,
      videoApproved: false,
      expenses: [],
      income: []
    };
    activeTour.days[today].odometer = km;
    activeTour.days[today].fuelSegments = _gateFuelSelected;
  }

  state.meta = state.meta || {};
  state.meta.driverDailyCheck = state.meta.driverDailyCheck || {};
  state.meta.driverDailyCheck[auth.driverName] = state.meta.driverDailyCheck[auth.driverName] || {};
  state.meta.driverDailyCheck[auth.driverName][today] = {
    km,
    fuelSegments: _gateFuelSelected,
    at: Date.now()
  };

  saveState();
  document.getElementById('driver-mandatory-gate')?.remove();
  showToast(`Checked in: ${km.toLocaleString()} km • Fuel ${_gateFuelSelected}/10`, 'success');
  window.dispatchEvent(new CustomEvent('golanka-sync-update'));
}

function goBackPage() {
  if (window.history.length > 1 && document.referrer && document.referrer.startsWith(window.location.origin)) {
    window.history.back();
  } else {
    window.location.href = 'dashboard.html';
  }
}

function logoutUser() {
  clearAuthSession();
  window.location.href = 'index.html';
}

function fmtSlipDate(iso) {
  if (!iso) return '—';
  const dt = new Date(iso + 'T00:00:00');
  if (isNaN(dt)) return iso;
  return dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace('Sep', 'Sept');
}

function openPaysheetPdf({ payPeriod = '', paidOn = '', rows = [], totalSalary = 0, foodCost = 0, roomCost = 0 }) {
  const s = window.AppState?.settings || {};
  const company = (!s.companyName || s.companyName === 'GoLanka Travels') ? 'Tourism Guide' : s.companyName;
  const logoHtml = s.companyLogo
    ? `<img src="${s.companyLogo}" style="width:68px;height:68px;object-fit:contain;border-radius:12px;" />`
    : `<div style="width:64px;height:64px;border-radius:16px;background:linear-gradient(135deg,#0d7a5f,#10b981);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:24px;">GL</div>`;
  const companyCost = totalSalary + foodCost + roomCost;
  const avgPerDay = rows.length > 0 ? (companyCost / rows.length) : 0;
  const fDec = (v) => 'Rs. ' + (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const w = window.open('', '_blank', 'width=850,height=950');
  w.document.write(`<!DOCTYPE html><html><head><title>${company} — Paysheet</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1e293b; padding: 42px 48px; max-width: 760px; margin: 0 auto; }
    .hdr { display: flex; align-items: center; gap: 18px; margin-bottom: 24px; }
    .co { color: #0d7a5f; font-size: 20px; font-weight: 700; margin: 0 0 2px; }
    .ttl { font-size: 15px; font-weight: 600; color: #0f172a; margin: 0 0 2px; }
    .per { font-size: 13px; color: #64748b; margin: 0; }
    .paid-on { font-size: 13px; color: #0f172a; margin: 0 0 12px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    thead th { text-align: left; color: #64748b; font-weight: 500; padding: 8px 4px; border-bottom: 1.5px solid #475569; }
    thead th.r, tbody td.r { text-align: right; }
    tbody td { padding: 6px 4px; color: #0f172a; }
    tbody tr:first-child td { padding-top: 12px; }
    tbody tr:last-child td { padding-bottom: 14px; border-bottom: 1.5px solid #475569; }
    .sum { margin-top: 14px; }
    .days { font-size: 13px; color: #0f172a; margin-bottom: 6px; }
    .tot-row { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
    .tot-paid { font-size: 17px; font-weight: 600; color: #0d7a5f; }
    .avg-day { font-size: 13.5px; font-weight: 600; color: #475569; }
    .cc-box { margin-top: 28px; }
    .cc-title { font-size: 14px; font-weight: 600; color: #d97706; margin: 0 0 2px; }
    .cc-sub { font-size: 11px; color: #94a3b8; margin: 0 0 10px; }
    .cc-main { font-size: 13px; font-weight: 600; color: #0f172a; margin: 0 0 6px; }
    .cc-line { font-size: 12.5px; color: #1e293b; margin: 3px 0; }
    .thanks { text-align: center; margin-top: 40px; font-style: italic; font-family: Georgia, serif; font-size: 17px; color: #334155; }
    @media print { body { padding: 20px; } }
  </style></head><body>
    <div class="hdr">
      ${logoHtml}
      <div>
        <div class="co">${company}</div>
        <div class="ttl">Paysheet</div>
        <div class="per">Pay Period: ${payPeriod}</div>
      </div>
    </div>
    ${paidOn ? `<div class="paid-on">Paid on: ${fmtSlipDate(paidOn)}</div>` : ''}
    <table>
      <thead><tr><th>Date</th><th>Tour ID</th><th class="r">Salary</th></tr></thead>
      <tbody>
        ${rows.map(r => `<tr><td>${fmtSlipDate(r.date)}</td><td>${r.tourId}</td><td class="r">${fDec(r.salary)}</td></tr>`).join('')}
      </tbody>
    </table>
    <div class="sum">
      <div class="days">No. of Days: ${rows.length}</div>
      <div class="tot-row">
        <div class="tot-paid">Total Paid: ${fDec(totalSalary)}</div>
        <div class="avg-day">Avg. Per Day (Incl. Company Cost): ${fDec(avgPerDay)}</div>
      </div>
    </div>
    <div class="cc-box">
      <div class="cc-title">Company Cost For You (for your reference)</div>
      <div class="cc-sub">Just so you know where things stand — this doesn't change your salary above.</div>
      <div class="cc-main">Company Cost For You: ${fDec(companyCost)}</div>
      <div class="cc-line">Food Cost (Breakfast + Lunch + Dinner): ${fDec(foodCost)}</div>
      <div class="cc-line">Room Charges: ${fDec(roomCost)}</div>
      <div class="cc-line">Salary: ${fDec(totalSalary)}</div>
    </div>
    <div class="thanks">Thanks For Your Valuable Service</div>
    <script>window.onload=function(){window.print();};<\/script>
  </body></html>`);
  w.document.close();
}

/* Housekeeping Reminders (9:00 AM / 7:00 PM active tour check) */
function checkHousekeepingReminders() {
  const auth = getAuthSession();
  if (!auth) return;
  if (auth.role === 'guide' && String(auth.driverName || '').trim().toLowerCase() === 'temporary driver') return;
  const now = new Date();
  const hr = now.getHours();
  const today = todayStr();
  const activeTours = (window.AppState.tours || []).filter(t => {
    if (t.status !== 'active') return false;
    if (auth.role === 'guide' && t.assignedGuide !== auth.driverName) return false;
    if (typeof isVehicleCCC === 'function' && isVehicleCCC(t)) return false;
    if (typeof isTempDriverTour === 'function' && isTempDriverTour(t)) return false;
    return true;
  });
  if (activeTours.length === 0) return;

  const missingToday = activeTours.some(t => !t.days || !t.days[today]);
  if (!missingToday) return;

  if (hr >= 9 && hr < 12 && window.AppState.meta.lastReminder9am !== today) {
    window.AppState.meta.lastReminder9am = today;
    saveState();
    showToast('9:00 AM Reminder: Active tour has no daily entry yet today!', 'warning');
  } else if (hr >= 19 && window.AppState.meta.lastReminder7pm !== today) {
    window.AppState.meta.lastReminder7pm = today;
    saveState();
    showToast('7:00 PM Reminder: Please complete today’s odometer & expense log!', 'warning');
  }
}

/* Driver Accommodation Contacts Modal (SLTCU Directory + Room Prices) */
function getMergedAccommodations() {
  const base = (window.DRIVER_ACCOMMODATIONS || []).map(g => ({
    city: g.city,
    contacts: [...(g.contacts || [])]
  }));
  const custom = window.AppState?.settings?.customRooms || [];
  for (const r of custom) {
    const cityUpper = (r.city || 'OTHER').trim().toUpperCase();
    let group = base.find(g => g.city.toUpperCase() === cityUpper);
    if (!group) {
      group = { city: cityUpper, contacts: [] };
      base.unshift(group);
    }
    group.contacts.unshift({ phone: r.phone, note: r.note || '', customPrice: r.price || '', isCustom: true });
  }
  return base;
}

function deleteCustomRoom(city, phone) {
  if (!confirm(`Delete custom room ${phone} from ${city}?`)) return;
  const list = window.AppState?.settings?.customRooms || [];
  window.AppState.settings.customRooms = list.filter(r => !(String(r.city || '').trim().toUpperCase() === city.toUpperCase() && String(r.phone || '').trim() === phone));
  if (window.AppState?.settings?.roomPrices) delete window.AppState.settings.roomPrices[`${city.toUpperCase()}::${phone}`];
  saveState();
  renderAccommodationList(document.getElementById('acc-search')?.value || '');
  showToast('Custom room deleted', 'info');
}

function saveRoomPrice(key, val) {
  if (!window.AppState?.settings) return;
  window.AppState.settings.roomPrices = window.AppState.settings.roomPrices || {};
  const cleaned = String(val || '').replace(/[^\d]/g, '');
  if (cleaned) window.AppState.settings.roomPrices[key] = Number(cleaned);
  else delete window.AppState.settings.roomPrices[key];
  saveState();
  showToast('Room price saved!', 'success');
}

function addCustomRoom(e) {
  e.preventDefault();
  const city = document.getElementById('acc-add-city').value.trim().toUpperCase();
  const phone = document.getElementById('acc-add-phone').value.trim();
  const note = document.getElementById('acc-add-note').value.trim();
  const price = document.getElementById('acc-add-price').value.trim();
  if (!city) return showToast('Please enter a city/location name.', 'error');
  if (!/^0\d{9}$/.test(phone)) {
    return showToast('Invalid phone! Must be 10 digits starting with 0 (e.g. 0771234567).', 'error');
  }

  window.AppState.settings.customRooms = window.AppState.settings.customRooms || [];
  const existingList = getMergedAccommodations().find(g => g.city.toUpperCase() === city)?.contacts || [];
  if (existingList.some(c => c.phone === phone)) {
    return showToast('This phone number is already listed in ' + city, 'warning');
  }

  window.AppState.settings.customRooms.push({ city, phone, note, price });
  if (price) {
    window.AppState.settings.roomPrices = window.AppState.settings.roomPrices || {};
    window.AppState.settings.roomPrices[`${city}::${phone}`] = Number(price) || 0;
  }
  saveState();
  e.target.reset();
  renderAccommodationList(document.getElementById('acc-search')?.value || '');
  showToast('Driver room added!', 'success');
}

function prefillAddRoomCity(city) {
  const details = document.getElementById('acc-add-details');
  const cityInp = document.getElementById('acc-add-city');
  const phoneInp = document.getElementById('acc-add-phone');
  if (details) details.open = true;
  if (cityInp) cityInp.value = city;
  if (phoneInp) phoneInp.focus();
}

function openAccommodationModal(prefillLocation = '') {
  const list = getMergedAccommodations();
  // Extract first word / city hint from e.g. "Ella, Sri Lanka" -> "Ella"
  const hint = String(prefillLocation || '').split(',')[0].trim();
  const initialQuery = list.some(g => g.city.toLowerCase().includes(hint.toLowerCase()) && hint.length >= 3) ? hint : '';

  openModal('🚖 Driver Accommodation Contacts', `
    <div class="space-y-3 text-sm">
      <div class="text-[11px] text-slate-400 font-semibold">Prepared by SLTCU • Enter room prices &amp; tap Call to dial</div>
      <div class="flex gap-2">
        <input id="acc-search" type="search" value="${initialQuery.replace(/"/g, '&quot;')}" oninput="renderAccommodationList(this.value)" placeholder="Search location (e.g. Ella, Kandy, Galle)..."
          class="flex-1 px-3.5 py-2.5 rounded-xl border dark:bg-slate-800 dark:border-slate-700 text-sm" />
        <button type="button" onclick="document.getElementById('acc-search').value='';renderAccommodationList('');" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">All</button>
      </div>
      <details id="acc-add-details" class="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 p-3 text-xs">
        <summary class="font-bold cursor-pointer text-blue-600 dark:text-blue-400">+ Add Driver Room / Phone Number</summary>
        <form onsubmit="addCustomRoom(event)" class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3">
          <input id="acc-add-city" required placeholder="City (e.g. ELLA)" class="px-2.5 py-2 rounded-xl border dark:bg-slate-900 dark:border-slate-700" />
          <input id="acc-add-phone" type="tel" inputmode="numeric" pattern="0[0-9]{9}" maxlength="10" required
            oninput="this.value=this.value.replace(/\D/g,'').slice(0,10)"
            placeholder="0771234567" title="10 digits starting with 0 (e.g. 0771234567)"
            class="px-2.5 py-2 rounded-xl border font-mono-num dark:bg-slate-900 dark:border-slate-700" />
          <input id="acc-add-note" placeholder="Room / Note" class="px-2.5 py-2 rounded-xl border dark:bg-slate-900 dark:border-slate-700" />
          <div class="flex gap-1.5">
            <input id="acc-add-price" type="number" min="0" placeholder="Price" class="w-full px-2.5 py-2 rounded-xl border font-mono-num dark:bg-slate-900 dark:border-slate-700" />
            <button type="submit" class="px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold shrink-0">Add</button>
          </div>
        </form>
      </details>
      <div id="acc-results" class="space-y-3 max-h-[54vh] overflow-y-auto pr-1"></div>
    </div>
  `, 'max-w-xl');

  renderAccommodationList(initialQuery);
}

function renderAccommodationList(query = '') {
  const box = document.getElementById('acc-results');
  if (!box) return;
  const q = query.trim().toLowerCase();
  const prices = window.AppState?.settings?.roomPrices || {};
  const list = getMergedAccommodations().filter(g => {
    if (!q) return true;
    if (g.city.toLowerCase().includes(q)) return true;
    return g.contacts.some(c => (c.note || '').toLowerCase().includes(q) || c.phone.includes(q));
  });

  if (list.length === 0) {
    box.innerHTML = `<div class="p-6 text-center text-xs text-slate-400">No accommodation contacts found for "${query}".</div>`;
    return;
  }

  box.innerHTML = list.map(g => `
    <div class="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 p-3.5 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <div class="font-display font-extrabold text-xs uppercase tracking-wider text-blue-600 dark:text-blue-400">📍 ${g.city} (${g.contacts.length})</div>
        <button type="button" onclick="prefillAddRoomCity('${g.city.replace(/'/g, "\\'")}')" class="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 text-[10px] font-bold hover:bg-blue-100">+ Add Number</button>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        ${g.contacts.map(c => {
          const pKey = `${g.city}::${c.phone}`;
          const savedPrice = prices[pKey] ?? c.customPrice ?? '';
          return `
          <div class="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
            <div class="min-w-0 flex-1">
              <div class="font-mono-num font-bold text-xs text-slate-900 dark:text-white">📞 ${c.phone}</div>
              ${c.note ? `<div class="text-[11px] text-slate-500 truncate">${c.note}</div>` : ''}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <div class="flex items-center bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-1.5 py-1">
                <span class="text-[10px] text-slate-400 mr-1">Rs.</span>
                <input type="number" min="0" inputmode="numeric" value="${savedPrice}" placeholder="Price"
                  onchange="saveRoomPrice('${pKey.replace(/'/g, "\\'")}', this.value)"
                  class="w-16 bg-transparent text-[11px] font-mono-num font-bold text-slate-900 dark:text-white focus:outline-none" />
              </div>
              <a href="tel:${c.phone}" class="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 text-[10px] font-bold">Call</a>
              ${c.isCustom ? `<button type="button" onclick="deleteCustomRoom('${g.city.replace(/'/g, "\\'")}', '${c.phone.replace(/'/g, "\\'")}')" title="Delete custom room" class="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-400 hover:bg-rose-500/30 border border-rose-500/30 text-[11px] flex items-center justify-center">🗑️</button>` : ''}
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>
  `).join('');
}

/* Monthly End Report PDF (Auto-download via jsPDF with Outstanding & Pending Payment IS No.) */
async function downloadMonthlyEndReportPdf(month) {
  const state = window.AppState;
  if (!state || typeof monthlyProfitSummary !== 'function' || typeof outstandingPayments !== 'function') return;
  const targetMonth = month || todayStr().slice(0, 7);
  const s = monthlyProfitSummary(targetMonth, state);
  const out = outstandingPayments(state);
  const pendingActiveTours = (state.tours || []).filter(t =>
    (t.status === 'active' || t.status === 'upcoming') && !t.paymentReceived
  );
  const co = (!state.settings?.companyName || state.settings.companyName === 'GoLanka Travels') ? 'Tourism Guide' : state.settings.companyName;
  const fR = (v) => 'Rs. ' + Math.round(Number(v) || 0).toLocaleString('en-US');

  try {
    if (typeof loadScriptOnce === 'function') {
      await loadScriptOnce('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
    }
    const jsPDF = window.jspdf?.jsPDF;
    if (!jsPDF) throw new Error('jsPDF unavailable');

    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    let y = 44;
    const left = 40;
    const right = 555;
    const lineH = 17;

    const addLine = (label, val, bold = false, color = [15, 23, 42]) => {
      if (y > 775) { doc.addPage(); y = 44; }
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(10);
      doc.setTextColor(...color);
      doc.text(String(label), left, y);
      if (val !== undefined && val !== '') {
        doc.text(String(val), right, y, { align: 'right' });
      }
      y += lineH;
    };

    // Header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(13, 122, 95);
    doc.text(co, left, y);
    y += 18;
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(`Monthly End Report — ${targetMonth}`, left, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Generated: ${todayStr()}`, right, y, { align: 'right' });
    y += 12;
    doc.setDrawColor(203, 213, 225);
    doc.line(left, y, right, y);
    y += 20;

    // 1. Monthly P&L Summary
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(37, 99, 235);
    doc.text('1. Monthly Profit & Loss Summary', left, y);
    y += 18;
    addLine('Package Share', fR(s.packageShare));
    addLine('Admin Commission Share', fR(s.adminShare));
    addLine('Guest Advance Share', fR(s.guestAdvanceShare));
    addLine('Expenses + Salary + Agent Comm.', '-' + fR(s.expenses + s.salary + s.agentCommissionShare), false, [225, 29, 72]);
    addLine('Tour Profit', fR(s.tourProfit), true, [13, 122, 95]);
    y += 4;
    addLine('Tyres + Insurance Wastage', '-' + fR(s.tyres + s.insurance));
    addLine('Service + Repairs + Admin Costs', '-' + fR(s.service + s.repairs + s.adminCosts));
    addLine('Lease (Counts >= 10th)', '-' + fR(s.lease));
    addLine('NET MONTHLY PROFIT', fR(s.monthlyProfit), true, s.monthlyProfit >= 0 ? [13, 122, 95] : [225, 29, 72]);
    y += 14;

    // 2. Outstanding Ended Tours (Unpaid)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(217, 119, 6);
    doc.text(`2. Outstanding Receivables — Ended Unpaid Tours (${out.list.length})`, left, y);
    y += 18;
    if (out.list.length === 0) {
      addLine('No outstanding ended tours.', '', false, [100, 116, 139]);
    } else {
      addLine('IS / Tour ID   |   Dates   |   Guide   |   Overdue', 'Receivable', true, [71, 85, 105]);
      out.list.forEach(o => {
        const t = (state.tours || []).find(x => x.id === o.tourId) || {};
        addLine(`${o.tourId}  |  ${t.startDate || ''} to ${t.endDate || ''}  |  ${t.assignedGuide || '-'}  |  ${o.daysOverdue}d`, fR(o.amount));
      });
      addLine('Total Outstanding (Ended Tours)', fR(out.total), true, [217, 119, 6]);
    }
    y += 14;

    // 3. Active / Upcoming Pending Payment Tours
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`3. Ongoing & Upcoming Pending Payment Tours (${pendingActiveTours.length})`, left, y);
    y += 18;
    if (pendingActiveTours.length === 0) {
      addLine('No ongoing/upcoming pending payment tours.', '', false, [100, 116, 139]);
    } else {
      let pendTotal = 0;
      addLine('IS / Tour ID   |   Status   |   Dates   |   Guide', 'Package Price', true, [71, 85, 105]);
      pendingActiveTours.forEach(t => {
        const amt = Number(t.packagePrice) || 0;
        pendTotal += amt;
        addLine(`${t.id}  |  ${t.status.toUpperCase()}  |  ${t.startDate} to ${t.endDate}  |  ${t.assignedGuide || '-'}`, fR(amt));
      });
      addLine('Total Pending (Ongoing / Upcoming)', fR(pendTotal), true, [37, 99, 235]);
    }

    doc.save(`Tourism-Guide-Monthly-End-Report-${targetMonth}.pdf`);
    showToast(`Monthly End Report (${targetMonth}) downloaded!`, 'success');
  } catch (err) {
    console.warn('jsPDF fallback to print:', err);
    showToast('Could not auto-download PDF; opening print view.', 'warning');
    window.print();
  }
}

function checkAutoMonthlyEndReport() {
  const auth = getAuthSession();
  if (!auth || auth.role !== 'admin') return;
  const now = new Date();
  const dayOfMonth = now.getDate();
  // Auto-download closed previous month's report on the 1st–3rd of the new month (once per month)
  if (dayOfMonth <= 3) {
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevYm = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
    const key = 'golanka_auto_mreport_' + prevYm;
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, '1');
      downloadMonthlyEndReportPdf(prevYm);
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  initIdleAutoLogout();
  if (typeof initRealtimeSync === 'function') initRealtimeSync();
  setTimeout(checkHousekeepingReminders, 800);
  setTimeout(checkAutoMonthlyEndReport, 1500);
});

window.addEventListener('golanka-sync-update', () => {
  const dot = document.getElementById('nav-sync-dot');
  const txt = document.getElementById('nav-sync-text');
  if (dot && txt) {
    const st = window.SyncStatus;
    dot.className = `w-2 h-2 rounded-full shrink-0 ${st === 'connected' ? 'glow-dot-green' : (st === 'connecting' ? 'bg-amber-400 animate-pulse' : (st === 'offline' ? 'bg-rose-500' : 'bg-slate-400'))}`;
    txt.textContent = st === 'connected' ? 'Live Synced' : (st === 'connecting' ? 'Connecting...' : (st === 'offline' ? 'Offline' : 'Local Mode'));
  }
});
