/* ==========================================================================
   GoLanka Travels — Shared UI Shell, Navbar, Toasts, Modals & Theme
   ========================================================================== */

function applyTheme() {
  const theme = window.AppState?.settings?.theme || 'light';
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

function toggleTheme() {
  window.AppState.settings.theme = window.AppState.settings.theme === 'dark' ? 'light' : 'dark';
  saveState();
  applyTheme();
  const icon = document.getElementById('theme-icon');
  if (icon) {
    icon.textContent = window.AppState.settings.theme === 'dark' ? '☀️' : '🌙';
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
    <div class="animate-fade-scale bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl w-full ${maxWidth} max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
      <div class="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-2.5 sm:hidden shrink-0"></div>
      <div class="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <h3 class="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate pr-2">${title}</h3>
        <button onclick="closeModal()" class="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 transition shrink-0">✕</button>
      </div>
      <div class="p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-y-auto">${bodyHtml}</div>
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
  const navItems = [
    { id: 'dashboard', label: 'Home', href: 'dashboard.html', icon: '🏠', show: true },
    { id: 'daily-log', label: 'Daily Log', href: 'daily-log.html', icon: '🗺️', show: true },
    { id: 'salary', label: 'Salary', href: 'salary.html', icon: '💵', show: !isAdmin },
    { id: 'finance', label: 'Finance', href: 'finance.html', icon: '💰', show: isAdmin },
    { id: 'reports', label: 'Reports', href: 'reports.html', icon: '📊', show: isAdmin },
    { id: 'settings', label: 'Settings', href: 'settings.html', icon: '⚙️', show: true }
  ].filter(i => i.show);

  const navContainer = document.getElementById('app-navbar');
  if (!navContainer) return;

  const companyName = window.AppState.settings.companyName || 'GoLanka Travels';
  const themeIcon = window.AppState.settings.theme === 'dark' ? '☀️' : '🌙';
  const roleBadge = isAdmin
    ? '<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">Admin</span>'
    : `<span class="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">Guide: ${auth.driverName}</span>`;

  navContainer.innerHTML = `
    <header class="sticky top-0 z-40 bg-white/85 dark:bg-slate-900/85 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800/70 no-print">
      <div class="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        <a href="dashboard.html" class="flex items-center gap-2.5 sm:gap-3 group min-w-0">
          <div class="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center text-white font-display font-extrabold text-sm sm:text-base shadow-sm group-hover:scale-105 transition shrink-0">
            GL
          </div>
          <div class="min-w-0">
            <div class="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-tight truncate">${companyName}</div>
            <div class="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <span id="nav-sync-dot" class="w-1.5 h-1.5 rounded-full shrink-0 ${window.SyncStatus === 'connected' ? 'bg-emerald-500' : (window.SyncStatus === 'connecting' ? 'bg-amber-400 animate-pulse' : 'bg-slate-400')}"></span>
              <span id="nav-sync-text" class="truncate">${window.SyncStatus === 'connected' ? 'Live Synced' : (window.SyncStatus === 'connecting' ? 'Connecting...' : (window.SyncStatus === 'offline' ? 'Offline' : 'Local Mode'))}</span>
            </div>
          </div>
        </a>

        <nav class="hidden md:flex items-center gap-1 bg-slate-100/90 dark:bg-slate-800/70 p-1 rounded-2xl">
          ${navItems.map(item => `
            <a href="${item.href}" class="px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activePage === item.id
                ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }">
              <span>${item.icon}</span>
              <span>${item.label}</span>
            </a>
          `).join('')}
        </nav>

        <div class="flex items-center gap-2 shrink-0">
          <div class="hidden sm:block">${roleBadge}</div>
          <button onclick="toggleTheme()" title="Toggle Theme" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition">
            <span id="theme-icon">${themeIcon}</span>
          </button>
          <button onclick="logoutUser()" class="px-3.5 py-2 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 hover:bg-rose-100 transition">
            Logout
          </button>
        </div>
      </div>
    </header>

    <!-- Mobile Fixed Floating Glass Bottom App Bar (Outside header so backdrop-blur doesn't trap fixed positioning on iOS) -->
    <nav class="md:hidden fixed bottom-0 inset-x-0 z-50 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-1 pointer-events-none no-print">
      <div class="pointer-events-auto flex items-center justify-around rounded-[26px] border border-white/60 dark:border-white/15 bg-white/75 dark:bg-slate-900/75 backdrop-blur-2xl shadow-[0_8px_32px_rgba(15,23,42,0.18)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.55)] px-1.5 py-1.5">
        ${navItems.map(item => `
          <a href="${item.href}" class="flex flex-col items-center justify-center gap-0.5 flex-1 max-w-[84px] min-h-[48px] px-2 py-1 rounded-2xl text-[10px] font-bold transition active:scale-95 ${
            activePage === item.id ? 'text-blue-600 dark:text-blue-400 bg-blue-500/15 dark:bg-blue-400/20 shadow-inner' : 'text-slate-600 dark:text-slate-300'
          }">
            <span class="text-lg leading-none">${item.icon}</span>
            <span class="truncate">${item.label}</span>
          </a>
        `).join('')}
      </div>
    </nav>
  `;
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
  const company = s.companyName || 'GoLanka Travels';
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
  const now = new Date();
  const hr = now.getHours();
  const today = todayStr();
  const activeTours = window.AppState.tours.filter(t => t.status === 'active');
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

document.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  initIdleAutoLogout();
  if (typeof initRealtimeSync === 'function') initRealtimeSync();
  setTimeout(checkHousekeepingReminders, 800);
});

window.addEventListener('golanka-sync-update', () => {
  const dot = document.getElementById('nav-sync-dot');
  const txt = document.getElementById('nav-sync-text');
  if (dot && txt) {
    const st = window.SyncStatus;
    dot.className = `w-1.5 h-1.5 rounded-full shrink-0 ${st === 'connected' ? 'bg-emerald-500' : (st === 'connecting' ? 'bg-amber-400 animate-pulse' : (st === 'offline' ? 'bg-rose-500' : 'bg-slate-400'))}`;
    txt.textContent = st === 'connected' ? 'Live Synced' : (st === 'connecting' ? 'Connecting...' : (st === 'offline' ? 'Offline' : 'Local Mode'));
  }
});
