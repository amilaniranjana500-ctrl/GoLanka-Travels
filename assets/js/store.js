/* ==========================================================================
   GoLanka Travels — Core State Store & Persistence (localStorage + Sync)
   ========================================================================== */

const STORAGE_KEY = 'tourAppData_v1';
const SESSION_AUTH_KEY = 'golanka_auth_session';
const LOCK_KEY = 'golanka_pin_lock';
const IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes idle auto-logout

function todayStr() {
  const testDate = window.AppState?.settings?.testDate;
  if (testDate) return testDate;
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function monthStr(dateStr) {
  return (dateStr || todayStr()).slice(0, 7);
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function defaultState() {
  return {
    settings: {
      companyName: 'GoLanka Travels',
      companyLogo: '',
      destinationImages: {},
      dailyRate: 2500,
      mealBudget: 500,
      costControlEnabled: true,
      refreshReminderEnabled: false,
      mealApprovalLimit: 700,
      lowCashLimit: 5000,
      fuelPrice: 350,
      fuelTankCapacity: 40,
      mainDriverName: 'Prashan Rasiah',
      driverNames: ['Prashan Rasiah', 'Kasun Perera'],
      autoDate: true,
      auditEnabled: true,
      allowPastDaysEdit: false,
      expenseCategories: [
        'Breakfast', 'Lunch', 'Dinner', 'Parking', 'Room Charges',
        'Highway', 'Fuel', 'Souvenir', 'Guest Expenses by Company', 'Other'
      ],
      serviceIntervalKm: 5000,
      lastServiceKm: 42000,
      lastServiceDate: '2026-10-15',
      annualTyresCost: 120000,
      annualInsuranceCost: 96000,
      insuranceRenewalDate: '2027-03-01',
      tourDaysPerYear: 240,
      cityTourKm: 30,
      leaseMonthlyAmount: 154000,
      leaseMonthsRemaining: 20,
      monthlyTargetAdmin: 350000,
      monthlyTargetGuide: 120000,
      incomeCategories: [
        'Pinnawala', 'Kandyan Dance', 'Tea Factory',
        'Herbal Garden', 'Madu River', 'Extra Transport', 'Other'
      ],
      testDate: '',
      paymentPin: '1234',
      adminPassword: '123456',
      userPassword: '123456',
      driverPins: {
        'Prashan Rasiah': '1234',
        'Kasun Perera': '5678'
      },
      syncEnabled: true,
      driverBackupAllowed: false,
      driverRestoreAllowed: false,
      firebaseConfig: JSON.stringify({
        apiKey: "AIzaSyCBko9T6gBfe0sFB8Yvw-9q-Hhj73Ws69o",
        authDomain: "golanka-tourapp.firebaseapp.com",
        projectId: "golanka-tourapp",
        storageBucket: "golanka-tourapp.firebasestorage.app",
        messagingSenderId: "303106901674",
        appId: "1:303106901674:web:aa5bbbf8e59d9331f7b2d3"
      }, null, 2),
      syncCode: 'golanka-tours',
      theme: 'light'
    },
    tours: [],
    payments: [],
    advances: [],
    serviceLog: [],
    adminCostLog: [],
    driverDeductions: [],
    repairsLog: [],
    monthlyExpensesLog: [],
    monthlyExpensesPaid: [],
    mealApprovalLog: [],
    cashRequests: [],
    manualCashbook: [],
    session: {
      role: null,
      driverName: null,
      tourId: null,
      date: null,
      cashbookPeriod: 'thismonth'
    },
    meta: {
      lastAutoRefresh: '',
      lastReminder7pm: '',
      lastReminder9am: '',
      lastBackupPrompt: ''
    }
  };
}

function deepMergeDefaults(target, defaults) {
  if (!target || typeof target !== 'object') return structuredClone(defaults);
  const out = Array.isArray(defaults) ? [...target] : { ...defaults, ...target };
  for (const key of Object.keys(defaults)) {
    if (defaults[key] && typeof defaults[key] === 'object' && !Array.isArray(defaults[key])) {
      out[key] = deepMergeDefaults(target[key], defaults[key]);
    }
  }
  return out;
}

function normalizeBackupData(raw) {
  if (!raw || typeof raw !== 'object') return defaultState();
  const base = deepMergeDefaults(raw, defaultState());

  // Normalize tours from index (37).html backup schema
  if (Array.isArray(raw.tours)) {
    base.tours = raw.tours.map(t => {
      const daysObj = {};
      if (Array.isArray(t.days)) {
        for (const d of t.days) {
          if (!d || !d.date) continue;
          const incList = (d.income || []).map(inc => ({
            ...inc,
            id: inc.id || uid('inc'),
            status: inc.status || 'approved',
            guidePortion: inc.guidePortion !== undefined ? inc.guidePortion : (Number(inc.driverShare) || 0)
          }));
          const expList = (d.expenses || []).map(exp => ({
            ...exp,
            id: exp.id || uid('exp'),
            status: exp.status || 'approved'
          }));
          daysObj[d.date] = {
            ...d,
            odometer: d.odometer !== undefined ? d.odometer : (d.km ?? null),
            expenses: expList,
            income: incList
          };
        }
      } else if (t.days && typeof t.days === 'object') {
        Object.assign(daysObj, t.days);
      }

      const status = t.status === 'closed' ? 'ended' : (t.status || 'upcoming');
      const settlements = Array.isArray(t.settlements) ? t.settlements : (t.advanceSettlements || []).map(s => ({
        ...s,
        type: s.direction === 'receivedFromDriver' ? 'guide_returned' : 'paid_guide'
      }));

      return {
        ...t,
        id: t.label || t.id,
        rawId: t.id,
        guestName: t.guestName || t.label || t.id,
        status,
        guideAdvance: t.guideAdvance !== undefined ? t.guideAdvance : (Number(t.cashAdvance) || 0),
        advanceLog: t.advanceLog || (t.driverAdvanceLog || []),
        agentCommission: t.agentCommission !== undefined ? t.agentCommission : (Number(t.commissionPaid) || 0),
        companyAdvance: t.companyAdvance !== undefined ? t.companyAdvance : (Number(t.companyFundedAdvance) || 0),
        assignedGuide: t.assignedGuide || t.currentDriver || t.assignedDriver || base.settings.mainDriverName,
        paymentReceived: t.paymentReceived !== undefined ? t.paymentReceived : !!t.packagePaymentReceived,
        paymentReceivedDate: t.paymentReceivedDate || t.packagePaymentReceivedDate || '',
        docHandoverDate: t.docHandoverDate || (t.docHandedOver ? (t.actualEndDate || t.endDate) : ''),
        settlements,
        days: daysObj
      };
    });
  }

  // Normalize serviceLog & repairsLog (cost -> amount, note -> description)
  if (Array.isArray(raw.serviceLog)) {
    base.serviceLog = raw.serviceLog.map(s => ({
      ...s,
      amount: s.amount !== undefined ? s.amount : (Number(s.cost) || 0),
      description: s.description || s.note || 'Service'
    }));
  }
  if (Array.isArray(raw.repairsLog)) {
    base.repairsLog = raw.repairsLog.map(r => ({
      ...r,
      amount: r.amount !== undefined ? r.amount : (Number(r.cost) || 0),
      description: r.description || r.note || 'Repair'
    }));
  }

  // Normalize payments (date -> paidDate, amount -> total, entries -> items)
  if (Array.isArray(raw.payments)) {
    base.payments = raw.payments.map(p => ({
      ...p,
      paidDate: p.paidDate || p.date || '',
      month: p.month || (p.entries?.[0]?.date || p.date || '').slice(0, 7),
      total: p.total !== undefined ? p.total : (Number(p.amount) || 0),
      items: p.items || (p.entries || []).map(e => ({
        tourId: e.tourLabel || e.tourId,
        date: e.date,
        guideName: e.driverName || e.guideName,
        total: Number(e.salary) || 0
      }))
    }));
  }

  return base;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return normalizeBackupData(parsed);
  } catch (err) {
    console.error('Corrupted state detected, checking recovery backup:', err);
    try {
      const backupKeys = Object.keys(localStorage)
        .filter(k => k.startsWith(STORAGE_KEY + '_autobackup_'))
        .sort()
        .reverse();
      if (backupKeys.length > 0) {
        const recovered = JSON.parse(localStorage.getItem(backupKeys[0]));
        return deepMergeDefaults(recovered, defaultState());
      }
    } catch (e) { /* ignore */ }
    return defaultState();
  }
}

function saveState() {
  try {
    const json = JSON.stringify(window.AppState);
    localStorage.setItem(STORAGE_KEY, json);
    // Daily auto-backup
    const bKey = `${STORAGE_KEY}_autobackup_${todayStr()}`;
    if (!localStorage.getItem(bKey)) {
      localStorage.setItem(bKey, json);
      // Keep only last 7 auto-backups
      const all = Object.keys(localStorage)
        .filter(k => k.startsWith(STORAGE_KEY + '_autobackup_'))
        .sort();
      while (all.length > 7) {
        localStorage.removeItem(all.shift());
      }
    }
  } catch (err) {
    console.error('Failed to save state:', err);
  }
  if (typeof pushCloudSync === 'function') pushCloudSync();
}

window.AppState = loadState();
window.SyncStatus = 'off';

/* ============ FIREBASE FIRESTORE CLOUD SYNC (NO NODE.JS) ============ */
let _fbDb = null;
let _fbUnsub = null;

function parseFirebaseCfg(text) {
  if (!text) return null;
  if (typeof text === 'object') return text;
  try { return JSON.parse(text); } catch {
    try { return Function('"use strict"; return (' + text + ')')(); } catch { return null; }
  }
}

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

async function initCloudSync() {
  const s = window.AppState?.settings;
  if (!s || !s.syncEnabled || !s.firebaseConfig) {
    window.SyncStatus = 'off';
    return;
  }
  window.SyncStatus = 'connecting';
  window.dispatchEvent(new CustomEvent('golanka-sync-update'));
  try {
    await loadScriptOnce('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
    await loadScriptOnce('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js');
    const cfg = parseFirebaseCfg(s.firebaseConfig);
    if (!cfg || !window.firebase) return;
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    _fbDb = firebase.firestore();
    const code = (s.syncCode || 'golanka-tours').trim();
    if (_fbUnsub) _fbUnsub();
    _fbUnsub = _fbDb.collection('tourapp_sync').doc(code).onSnapshot((snap) => {
      window.SyncStatus = 'connected';
      if (snap.exists) {
        const data = snap.data();
        if (data && data.payload) {
          try {
            const parsed = JSON.parse(data.payload);
            const merged = normalizeBackupData(parsed);
            // Keep local session
            merged.session = window.AppState.session;
            window.AppState = merged;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(window.AppState));
          } catch (e) { console.warn('Sync parse warning:', e); }
        }
      }
      window.dispatchEvent(new CustomEvent('golanka-sync-update'));
    }, () => {
      window.SyncStatus = 'offline';
      window.dispatchEvent(new CustomEvent('golanka-sync-update'));
    });
  } catch (err) {
    window.SyncStatus = 'offline';
    window.dispatchEvent(new CustomEvent('golanka-sync-update'));
  }
}

async function pushCloudSync() {
  if (!_fbDb || !window.AppState?.settings?.syncEnabled) return;
  try {
    const code = (window.AppState.settings.syncCode || 'golanka-tours').trim();
    const copy = structuredClone(window.AppState);
    delete copy.session;
    await _fbDb.collection('tourapp_sync').doc(code).set({
      payload: JSON.stringify(copy),
      updatedAt: Date.now()
    }, { merge: true });
  } catch (e) { /* offline */ }
}

/* ============ AUTH & SESSION HELPERS ============ */
function getAuthSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_AUTH_KEY) || localStorage.getItem(SESSION_AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setAuthSession(role, driverName = null) {
  const payload = { role, driverName, loginAt: Date.now() };
  sessionStorage.setItem(SESSION_AUTH_KEY, JSON.stringify(payload));
  localStorage.setItem(SESSION_AUTH_KEY, JSON.stringify(payload));
  window.AppState.session.role = role;
  window.AppState.session.driverName = driverName;
  saveState();
}

function clearAuthSession() {
  sessionStorage.removeItem(SESSION_AUTH_KEY);
  localStorage.removeItem(SESSION_AUTH_KEY);
  window.AppState.session.role = null;
  window.AppState.session.driverName = null;
  saveState();
}

function requireAuth(allowedRoles = ['admin', 'guide']) {
  const auth = getAuthSession();
  if (!auth || !auth.role || !allowedRoles.includes(auth.role)) {
    window.location.href = 'index.html';
    return null;
  }
  return auth;
}

/* ============ 3-WRONG-PIN 30s LOCKOUT ============ */
function getPinLockState() {
  try {
    return JSON.parse(localStorage.getItem(LOCK_KEY) || '{"fails":0,"until":0}');
  } catch {
    return { fails: 0, until: 0 };
  }
}

function recordPinFailure() {
  const lock = getPinLockState();
  lock.fails = (lock.fails || 0) + 1;
  if (lock.fails >= 3) {
    lock.until = Date.now() + 30000;
    lock.fails = 0;
  }
  localStorage.setItem(LOCK_KEY, JSON.stringify(lock));
  return lock;
}

function clearPinFailures() {
  localStorage.setItem(LOCK_KEY, JSON.stringify({ fails: 0, until: 0 }));
}

/* ============ 5-MINUTE IDLE AUTO-LOGOUT ============ */
let _idleTimer = null;
function initIdleAutoLogout() {
  if (window.location.pathname.endsWith('index.html') || window.location.pathname.endsWith('/')) return;
  const reset = () => {
    clearTimeout(_idleTimer);
    _idleTimer = setTimeout(() => {
      clearAuthSession();
      window.location.href = 'index.html?reason=idle';
    }, IDLE_TIMEOUT_MS);
  };
  ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'].forEach(ev =>
    window.addEventListener(ev, reset, { passive: true })
  );
  reset();
}

/* ============ RICH SRI LANKA DEMO DATA SEEDER ============ */
function seedDemoData() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = (offset) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() + offset);
    return dt.toISOString().slice(0, 10);
  };

  const state = defaultState();
  state.settings.theme = window.AppState?.settings?.theme || 'light';

  state.tours = [
    {
      id: 'GL-2026-101',
      guestName: 'Elena & Marcus Weber (Germany)',
      startDate: d(-2),
      endDate: d(3),
      packagePrice: 185000,
      guideAdvance: 25000,
      advanceLog: [{ date: d(-2), amount: 25000, note: 'Initial tour advance' }],
      agentCommission: 12000,
      companyAdvance: 50000,
      advancePaid: 50000,
      guestExpenseAdvance: 5000,
      deduction: 0,
      specialPayments: 0,
      assignedGuide: 'Prashan Rasiah',
      flightDetails: 'UL 554 • Arr 08:30 CMB',
      itinerary: 'Colombo → Sigiriya → Kandy → Ella → Galle → Airport',
      destinationImage: 'assets/images/dest-sigiriya.jpg',
      status: 'active',
      startKm: 45210,
      endKm: null,
      startFuelSegments: 8,
      endFuelSegments: null,
      auditDay: d(0),
      auditSubmitted: false,
      paymentReceived: false,
      docHandoverDate: '',
      settlements: [],
      days: {
        [d(-2)]: {
          date: d(-2),
          location: 'Sigiriya',
          isColombo: false,
          flightMark: false,
          noSalary: false,
          odometer: 45375,
          fuelSegments: 7,
          videoClips: 2,
          airportVideo: false,
          videoApproved: true,
          expenses: [
            { id: uid('exp'), category: 'Breakfast', amount: 450, note: 'Kurunegala stop', status: 'approved', by: 'guide' },
            { id: uid('exp'), category: 'Lunch', amount: 480, note: 'Dambulla rice & curry', status: 'approved', by: 'guide' },
            { id: uid('exp'), category: 'Fuel', amount: 7000, liters: 20, note: '20L Diesel @ 350', status: 'approved', by: 'guide' },
            { id: uid('exp'), category: 'Highway', amount: 600, note: 'Katunayake Exp', status: 'approved', by: 'guide' }
          ],
          income: [
            { id: uid('inc'), category: 'Pinnawala', amount: 4000, note: 'Elephant orphanage comm.', status: 'approved', by: 'guide' },
            { id: uid('inc'), category: 'Herbal Garden', amount: 3500, note: 'Matale spice garden', status: 'approved', by: 'guide' }
          ]
        },
        [d(-1)]: {
          date: d(-1),
          location: 'Kandy',
          isColombo: false,
          flightMark: false,
          noSalary: false,
          odometer: 45510,
          fuelSegments: 6,
          videoClips: 1,
          airportVideo: false,
          videoApproved: false,
          expenses: [
            { id: uid('exp'), category: 'Lunch', amount: 850, note: 'Kandy city buffet', status: 'pending', by: 'guide' },
            { id: uid('exp'), category: 'Souvenir', amount: 1500, note: 'Wood carving gift for guest', status: 'approved', by: 'guide' },
            { id: uid('exp'), category: 'Guest Expenses by Company', amount: 2200, note: 'Temple tickets', status: 'pending', by: 'guide' }
          ],
          income: [
            { id: uid('inc'), category: 'Kandyan Dance', amount: 3000, note: 'Cultural show', status: 'approved', by: 'guide' },
            { id: uid('inc'), category: 'Tea Factory', amount: 4500, note: 'Giragama Tea', status: 'approved', by: 'guide' },
            { id: uid('inc'), category: 'Extra Transport', amount: 6000, guidePortion: 0, note: 'Peradeniya evening drop', status: 'pending', by: 'guide' }
          ]
        }
      }
    },
    {
      id: 'GL-2026-098',
      guestName: 'Liam & Chloe Thornton (UK)',
      startDate: d(-12),
      endDate: d(-7),
      packagePrice: 145000,
      guideAdvance: 20000,
      advanceLog: [{ date: d(-12), amount: 20000, note: 'Initial tour advance' }],
      agentCommission: 9000,
      companyAdvance: 40000,
      advancePaid: 40000,
      guestExpenseAdvance: 4000,
      deduction: 0,
      specialPayments: 2500,
      assignedGuide: 'Prashan Rasiah',
      flightDetails: 'BA 2043 • Dep 21:10 CMB',
      itinerary: 'Colombo → Kandy → Nuwara Eliya → Galle → Colombo',
      destinationImage: 'assets/images/dest-galle.jpg',
      status: 'ended',
      startKm: 44320,
      endKm: 45080,
      startFuelSegments: 9,
      endFuelSegments: 5,
      cashHandedOver: true,
      auditDay: d(-9),
      auditSubmitted: true,
      paymentReceived: false,
      docHandoverDate: d(-25), // Triggers overdue alert!
      settlements: [],
      days: {
        [d(-12)]: {
          date: d(-12), location: 'Kandy', isColombo: false, flightMark: false, noSalary: false,
          odometer: 44490, fuelSegments: 8, videoClips: 1, airportVideo: true, videoApproved: true,
          expenses: [
            { id: uid('exp'), category: 'Lunch', amount: 490, note: 'Kegalle', status: 'approved', by: 'guide' },
            { id: uid('exp'), category: 'Fuel', amount: 10500, liters: 30, note: '30L Diesel', status: 'approved', by: 'guide' }
          ],
          income: [
            { id: uid('inc'), category: 'Pinnawala', amount: 5000, note: 'Comm.', status: 'approved', by: 'guide' },
            { id: uid('inc'), category: 'Extra Transport', amount: 6000, guidePortion: 2000, note: 'Evening transfer', status: 'approved', by: 'admin' }
          ]
        },
        [d(-11)]: {
          date: d(-11), location: 'Galle', isColombo: false, flightMark: false, noSalary: false,
          odometer: 44780, fuelSegments: 6, videoClips: 2, airportVideo: false, videoApproved: true,
          expenses: [
            { id: uid('exp'), category: 'Souvenir', amount: 1500, note: 'Cinnamon pack', status: 'approved', by: 'guide' },
            { id: uid('exp'), category: 'Highway', amount: 1400, note: 'Southern Exp', status: 'approved', by: 'guide' }
          ],
          income: [
            { id: uid('inc'), category: 'Madu River', amount: 6500, note: 'Boat safari', status: 'approved', by: 'guide' }
          ]
        }
      }
    },
    {
      id: 'GL-2026-105',
      guestName: 'Aarav Sharma Family (India)',
      startDate: d(5),
      endDate: d(10),
      packagePrice: 162000,
      guideAdvance: 15000,
      advanceLog: [],
      agentCommission: 10000,
      companyAdvance: 30000,
      advancePaid: 30000,
      guestExpenseAdvance: 0,
      deduction: 0,
      specialPayments: 0,
      assignedGuide: 'Kasun Perera',
      flightDetails: '6E 1171 • Arr 11:20 CMB',
      itinerary: 'Colombo → Kandy → Bentota → Colombo',
      destinationImage: 'assets/images/dest-kandy.jpg',
      status: 'upcoming',
      startKm: null,
      endKm: null,
      paymentReceived: false,
      docHandoverDate: '',
      settlements: [],
      days: {}
    }
  ];

  state.cashRequests = [
    {
      id: uid('creq'),
      tourId: 'GL-2026-101',
      guideName: 'Prashan Rasiah',
      amount: 10000,
      reason: 'Fuel & highway tolls for Ella leg',
      date: d(0),
      status: 'pending'
    }
  ];

  state.repairsLog = [
    { id: uid('rep'), date: `${y}-${m}-02`, description: 'AC Compressor Belt & Gas Top-up', amount: 14500 }
  ];

  state.adminCostLog = [
    { id: uid('adm'), date: `${y}-${m}-01`, description: 'Office & Booking Portal Hosting', amount: 6500 }
  ];

  window.AppState = state;
  saveState();
  return state;
}
