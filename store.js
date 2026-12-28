/* ==========================================================================
   Tourism Guide — Core State Store & Multi-Tenant Persistence (localStorage + Sync)
   ========================================================================== */

const STORAGE_KEY_PREFIX = 'tg_state_v2_';
const LOCAL_ACCOUNTS_KEY = 'tg_local_accounts_v1';
const TRUSTED_DEVICE_KEY = 'tg_trusted_device_v1';
const MONTHLY_AUTH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const SESSION_AUTH_KEY = 'golanka_auth_session';
const LOCK_KEY = 'golanka_pin_lock';
const IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes idle auto-logout

function getAuthSessionRaw() {
  try {
    const raw = sessionStorage.getItem(SESSION_AUTH_KEY) || localStorage.getItem(SESSION_AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getStorageKey() {
  const auth = getAuthSessionRaw();
  return auth?.workspaceId ? `${STORAGE_KEY_PREFIX}${auth.workspaceId}` : `${STORAGE_KEY_PREFIX}guest`;
}

function formatLocalDate(dt = new Date()) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function todayStr() {
  const testDate = window.AppState?.settings?.testDate;
  if (testDate) return testDate;
  return formatLocalDate(new Date());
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
      companyName: 'Tourism Guide',
      accountType: 'solo', // 'solo' | 'company'
      ownerEmail: '',
      ownerName: '',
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
      mainDriverName: '',
      driverNames: [],
      vehicles: [],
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
      quickPin: '1234',
      adminPassword: '',
      userPassword: '',
      driverPins: {},
      driverBackupAllowed: false,
      driverRestoreAllowed: false,
      syncEnabled: true,
      supabaseUrl: 'https://ayqcazajvsgpabrzjxfz.supabase.co',
      supabaseKey: 'sb_publishable_-yOMBh3hJ539kqj8RoKZVQ_7aIxsRoy',
      syncRoom: '',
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
  if (!base.settings.companyName || base.settings.companyName === 'GoLanka Travels') {
    base.settings.companyName = 'Tourism Guide';
  }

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
  const key = getStorageKey();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return normalizeBackupData(parsed);
  } catch (err) {
    console.error('Corrupted state detected, checking recovery backup:', err);
    try {
      const backupKeys = Object.keys(localStorage)
        .filter(k => k.startsWith(key + '_autobackup_'))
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

function saveState(opts = {}) {
  const auth = getAuthSessionRaw();
  if (!auth?.workspaceId) return; // Do not persist guest/unauthenticated state
  if (!opts.skipRemotePush) {
    window.AppState.meta = window.AppState.meta || {};
    window.AppState.meta.updatedAt = Date.now();
  }
  const key = getStorageKey();
  try {
    const json = JSON.stringify(window.AppState);
    localStorage.setItem(key, json);
    // Daily auto-backup scoped to workspace
    const bKey = `${key}_autobackup_${todayStr()}`;
    if (!localStorage.getItem(bKey)) {
      localStorage.setItem(bKey, json);
      const all = Object.keys(localStorage)
        .filter(k => k.startsWith(key + '_autobackup_'))
        .sort();
      while (all.length > 7) {
        localStorage.removeItem(all.shift());
      }
    }
  } catch (err) {
    console.error('Failed to save state:', err);
  }
  if (!opts.skipRemotePush && typeof scheduleRealtimePush === 'function') {
    scheduleRealtimePush();
  }
}

window.AppState = loadState();
window.SyncStatus = 'off';
window.SyncError = '';

/* ============ SUPABASE REAL-TIME SYNC (REST + WEBSOCKET, NO NODE.JS) ============ */
const SYNC_DEVICE_KEY = 'golanka_device_id_v1';
const DEVICE_ID = (() => {
  try {
    let id = localStorage.getItem(SYNC_DEVICE_KEY);
    if (!id) {
      id = 'dev-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem(SYNC_DEVICE_KEY, id);
    }
    return id;
  } catch {
    return 'dev-' + Math.random().toString(36).slice(2, 10);
  }
})();

let _sbClient = null;
let _sbChannel = null;
let _pushTimer = null;
let _lastRemoteTs = 0;

function loadScriptOnce(src, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) return resolve();
    const s = document.createElement('script');
    s.src = src;
    const timer = setTimeout(() => {
      s.remove();
      reject(new Error('Network timeout loading sync SDK'));
    }, timeoutMs);
    s.onload = () => { clearTimeout(timer); resolve(); };
    s.onerror = () => { clearTimeout(timer); s.remove(); reject(new Error('Failed to load sync SDK')); };
    document.head.appendChild(s);
  });
}

function setSyncStatus(st, errMsg = '') {
  window.SyncStatus = st;
  if (errMsg !== undefined) window.SyncError = errMsg;
  window.dispatchEvent(new CustomEvent('golanka-sync-update'));
}

function applyRemotePayload(row, opts = {}) {
  if (!row || !row.payload) return;
  const remoteTs = Number(row.updated_at) || 0;
  if (opts.initialPull) {
    const localTs = Number(window.AppState?.meta?.updatedAt) || 0;
    if (localTs > remoteTs) {
      if (typeof scheduleRealtimePush === 'function') scheduleRealtimePush();
      return;
    }
  } else {
    if (row.updated_by === DEVICE_ID) return;
    if (remoteTs && remoteTs <= _lastRemoteTs) return;
  }
  try {
    const parsed = typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload;
    const merged = normalizeBackupData(parsed);
    merged.session = window.AppState.session;
    // Preserve local Supabase credentials if remote doesn't have them
    if (!merged.settings.supabaseUrl && window.AppState.settings?.supabaseUrl) {
      merged.settings.supabaseUrl = window.AppState.settings.supabaseUrl;
      merged.settings.supabaseKey = window.AppState.settings.supabaseKey;
      merged.settings.syncRoom = window.AppState.settings.syncRoom;
    }
    merged.meta = merged.meta || {};
    if (remoteTs > (Number(merged.meta.updatedAt) || 0)) {
      merged.meta.updatedAt = remoteTs;
    }
    window.AppState = merged;
    _lastRemoteTs = remoteTs || Date.now();
    if (getAuthSessionRaw()?.workspaceId) {
      localStorage.setItem(getStorageKey(), JSON.stringify(window.AppState));
    }
    window.dispatchEvent(new CustomEvent('golanka-sync-update'));
  } catch (e) {
    console.warn('Supabase payload parse warning:', e);
  }
}

const DEFAULT_SUPABASE_URL = 'https://ayqcazajvsgpabrzjxfz.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_-yOMBh3hJ539kqj8RoKZVQ_7aIxsRoy';

async function ensureSupabaseClient() {
  if (_sbClient) return _sbClient;
  const s = window.AppState?.settings;
  const url = (s?.supabaseUrl || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, '');
  const key = (s?.supabaseKey || DEFAULT_SUPABASE_KEY).trim();
  await loadScriptOnce('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
  if (!window.supabase?.createClient) throw new Error('Supabase SDK failed to load');
  _sbClient = window.supabase.createClient(url, key);
  return _sbClient;
}

async function initRealtimeSync() {
  const auth = getAuthSessionRaw();
  const s = window.AppState?.settings;
  const url = (s?.supabaseUrl || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, '');
  const key = (s?.supabaseKey || DEFAULT_SUPABASE_KEY).trim();
  const room = (auth?.workspaceId || s?.syncRoom || '').trim();

  // Strict tenant isolation: never connect without a private workspace room
  if (!auth?.workspaceId || !s || !s.syncEnabled || !url || !key || !room || room === 'golanka-tours') {
    if (_sbChannel && _sbClient) {
      try { await _sbClient.removeChannel(_sbChannel); } catch {}
    }
    _sbChannel = null;
    setSyncStatus('off');
    return;
  }

  setSyncStatus('connecting');
  try {
    await ensureSupabaseClient();

    // 1. Initial pull
    const { data, error } = await _sbClient
      .from('golanka_sync')
      .select('payload, updated_at, updated_by')
      .eq('id', room)
      .maybeSingle();

    if (error) throw error;
    if (data) applyRemotePayload(data, { initialPull: true });

    // 2. Real-time WebSocket subscription
    if (_sbChannel) {
      try { await _sbClient.removeChannel(_sbChannel); } catch {}
    }
    _sbChannel = _sbClient
      .channel('golanka_sync_' + room)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'golanka_sync', filter: `id=eq.${room}` },
        (payload) => {
          if (payload.new) applyRemotePayload(payload.new);
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') setSyncStatus('connected');
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setSyncStatus('offline');
      });
  } catch (err) {
    console.warn('Supabase sync error:', err);
    setSyncStatus('offline', err?.message || String(err));
  }
}

function scheduleRealtimePush() {
  if (!_sbClient || !window.AppState?.settings?.syncEnabled) return;
  if (!getAuthSessionRaw()?.workspaceId) return;
  clearTimeout(_pushTimer);
  _pushTimer = setTimeout(pushRealtimeSync, 250);
}

async function pushRealtimeSync() {
  const auth = getAuthSessionRaw();
  const s = window.AppState?.settings;
  const url = (s?.supabaseUrl || DEFAULT_SUPABASE_URL).trim();
  const key = (s?.supabaseKey || DEFAULT_SUPABASE_KEY).trim();
  const room = (auth?.workspaceId || s?.syncRoom || '').trim();
  if (!_sbClient || !s?.syncEnabled || !url || !key || !room || room === 'golanka-tours') return;
  try {
    const copy = structuredClone(window.AppState);
    delete copy.session;
    const now = Date.now();
    copy.meta = copy.meta || {};
    copy.meta.updatedAt = now;
    const { error } = await _sbClient
      .from('golanka_sync')
      .upsert({
        id: room,
        payload: copy,
        updated_at: now,
        updated_by: DEVICE_ID
      }, { onConflict: 'id' });
    if (!error) {
      _lastRemoteTs = now;
      if (window.SyncStatus !== 'connected') setSyncStatus('connected');
    }
  } catch (e) {
    setSyncStatus('offline');
  }
}

/* ============ MULTI-TENANT EMAIL AUTH & SESSION HELPERS ============ */
function getAuthSession() {
  return getAuthSessionRaw();
}

function isSoloAccount() {
  const auth = getAuthSession();
  const type = auth?.accountType || window.AppState?.settings?.accountType;
  return type === 'solo';
}

const PLATFORM_OWNER_EMAIL = 'golanka.travel@outlook.com';
function isPlatformOwner() {
  const auth = getAuthSession();
  return (auth?.email || '').trim().toLowerCase() === PLATFORM_OWNER_EMAIL;
}

async function fetchFullPlatformBackupData() {
  if (!isPlatformOwner()) throw new Error('Unauthorized: Platform Owner access only.');
  const sb = await ensureSupabaseClient();
  const { data, error } = await sb
    .from('golanka_sync')
    .select('id, payload, updated_at, updated_by')
    .like('id', 'tg_%');
  if (error) throw new Error(error.message || 'Failed to fetch full platform backup.');
  const accounts = (data || []).filter(r => r.id.startsWith('tg_acct_'));
  const workspaces = (data || []).filter(r => r.id.startsWith('tg_ws_'));
  return {
    exportedAt: new Date().toISOString(),
    exportedBy: PLATFORM_OWNER_EMAIL,
    totalAccounts: accounts.length,
    totalWorkspaces: workspaces.length,
    records: data || []
  };
}

async function restoreFullPlatformBackupData(backupObj) {
  if (!isPlatformOwner()) throw new Error('Unauthorized: Platform Owner access only.');
  const records = backupObj?.records;
  if (!Array.isArray(records) || records.length === 0) {
    throw new Error('Invalid full backup file (no records found).');
  }
  const sb = await ensureSupabaseClient();
  let restoredCount = 0;
  for (const r of records) {
    if (!r?.id || !r?.payload) continue;
    const { error } = await sb.from('golanka_sync').upsert({
      id: r.id,
      payload: r.payload,
      updated_at: r.updated_at || Date.now(),
      updated_by: DEVICE_ID
    }, { onConflict: 'id' });
    if (!error) restoredCount++;
  }
  return restoredCount;
}

function setAuthSession(role, driverName = null, extra = {}) {
  const existing = getAuthSessionRaw() || {};
  const payload = {
    role,
    driverName,
    accountType: extra.accountType ?? existing.accountType ?? window.AppState?.settings?.accountType ?? 'solo',
    email: extra.email ?? existing.email ?? window.AppState?.settings?.ownerEmail ?? '',
    ownerName: extra.ownerName ?? existing.ownerName ?? window.AppState?.settings?.ownerName ?? '',
    workspaceId: extra.workspaceId ?? existing.workspaceId ?? window.AppState?.settings?.syncRoom ?? '',
    loginAt: Date.now()
  };
  sessionStorage.setItem(SESSION_AUTH_KEY, JSON.stringify(payload));
  localStorage.setItem(SESSION_AUTH_KEY, JSON.stringify(payload));
  window.AppState.session.role = role;
  window.AppState.session.driverName = driverName;
  saveState({ skipRemotePush: true });
}

function verifyAdminPinValue(input) {
  const val = String(input ?? '').trim();
  if (!val) return false;
  const s = window.AppState?.settings || {};
  const valid = new Set(
    [s.quickPin, s.adminPassword, s.paymentPin]
      .map(x => String(x || '').trim())
      .filter(Boolean)
  );
  if (valid.size === 0) valid.add('1234');
  return valid.has(val);
}

function promptAdminPin(actionLabel = 'continue') {
  const pw = prompt(`Enter Admin Quick PIN / Passcode to ${actionLabel}:`);
  if (pw === null) return false;
  if (!verifyAdminPinValue(pw)) {
    if (typeof showToast === 'function') showToast('Incorrect Admin PIN / Passcode!', 'error');
    return false;
  }
  return true;
}

function clearAuthSession() {
  sessionStorage.removeItem(SESSION_AUTH_KEY);
  localStorage.removeItem(SESSION_AUTH_KEY);
  window.AppState = defaultState();
}

function requireAuth(allowedRoles = ['admin', 'guide']) {
  const auth = getAuthSession();
  if (!auth || !auth.role || !auth.workspaceId || !allowedRoles.includes(auth.role)) {
    window.location.href = 'index.html';
    return null;
  }
  return auth;
}

async function sha256Hex(text) {
  if (window.crypto?.subtle) {
    const data = new TextEncoder().encode(text);
    const buf = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback FNV-1a double-pass hex for insecure/legacy contexts
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

function randomToken(len = 16) {
  const bytes = new Uint8Array(len);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < len; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password, existingSalt = null) {
  const salt = existingSalt || randomToken(8);
  const hash = await sha256Hex(`${salt}:${password}`);
  return `${salt}:${hash}`;
}

async function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt] = storedHash.split(':');
  const computed = await hashPassword(password, salt);
  return computed === storedHash;
}

function getLocalAccountsCache() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_ACCOUNTS_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveLocalAccountCache(acctKey, accountObj) {
  try {
    const all = getLocalAccountsCache();
    all[acctKey] = accountObj;
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(all));
  } catch {}
}

async function getAccountKey(email) {
  const norm = String(email || '').trim().toLowerCase();
  const h = await sha256Hex(`tg_email_v1:${norm}`);
  return { normEmail: norm, acctKey: `tg_acct_${h}` };
}

async function fetchAccountRecord(acctKey) {
  try {
    const sb = await ensureSupabaseClient();
    const { data, error } = await sb
      .from('golanka_sync')
      .select('payload')
      .eq('id', acctKey)
      .maybeSingle();
    if (!error && data?.payload) {
      saveLocalAccountCache(acctKey, data.payload);
      return data.payload;
    }
  } catch (e) {
    console.warn('Account remote lookup fallback to local:', e);
  }
  return getLocalAccountsCache()[acctKey] || null;
}

async function sendRegistrationOtp(email) {
  const { normEmail, acctKey } = await getAccountKey(email);
  if (!normEmail || !normEmail.includes('@')) throw new Error('Please enter a valid email address.');

  const existing = await fetchAccountRecord(acctKey);
  if (existing) {
    throw new Error('An account with this email already exists. Please sign in.');
  }

  const sb = await ensureSupabaseClient();
  const { error } = await sb.auth.signInWithOtp({
    email: normEmail,
    options: { shouldCreateUser: true }
  });
  if (error) throw new Error(error.message || 'Failed to send OTP email.');
  return true;
}

async function verifyRegistrationOtpAndRegister({ email, otpCode, password, fullName, businessName, accountType, quickPin = '1234' }) {
  const normEmail = String(email || '').trim().toLowerCase();
  const token = String(otpCode || '').trim();
  if (!token || token.length < 6) throw new Error('Please enter the 6-digit OTP code from your email.');

  const sb = await ensureSupabaseClient();
  const { data, error } = await sb.auth.verifyOtp({
    email: normEmail,
    token,
    type: 'email'
  });
  if (error) throw new Error(error.message || 'Invalid or expired OTP code.');

  return await registerWithEmail({ email: normEmail, password, fullName, businessName, accountType, quickPin });
}

async function registerWithEmail({ email, password, fullName, businessName, accountType, quickPin = '1234' }) {
  const { normEmail, acctKey } = await getAccountKey(email);
  if (!normEmail || !normEmail.includes('@')) throw new Error('Please enter a valid email address.');
  if (!password || password.length < 6) throw new Error('Password must be at least 6 characters.');
  if (!['solo', 'company'].includes(accountType)) throw new Error('Please select Solo or Company.');
  const cleanPin = String(quickPin || '1234').replace(/\D/g, '');
  if (cleanPin.length !== 4) throw new Error('Quick Unlock PIN must be 4 digits.');

  const existing = await fetchAccountRecord(acctKey);
  if (existing) {
    throw new Error('An account with this email already exists. Please sign in.');
  }

  const passwordHash = await hashPassword(password);
  const workspaceId = `tg_ws_${randomToken(12)}`;
  const cleanName = (fullName || '').trim() || normEmail.split('@')[0];
  const cleanBiz = (businessName || '').trim() || 'Tourism Guide';

  const accountRecord = {
    email: normEmail,
    fullName: cleanName,
    businessName: cleanBiz,
    accountType,
    passwordHash,
    quickPin: cleanPin,
    workspaceId,
    createdAt: Date.now()
  };

  // Persist account record to Supabase + local cache
  try {
    const sb = await ensureSupabaseClient();
    const { error } = await sb
      .from('golanka_sync')
      .upsert({
        id: acctKey,
        payload: accountRecord,
        updated_at: Date.now(),
        updated_by: DEVICE_ID
      }, { onConflict: 'id' });
    if (error) throw error;
  } catch (err) {
    console.warn('Remote account save failed, saving locally:', err);
  }
  saveLocalAccountCache(acctKey, accountRecord);

  // Initialize isolated empty state for this account
  const fresh = defaultState();
  fresh.settings.accountType = accountType;
  fresh.settings.ownerEmail = normEmail;
  fresh.settings.ownerName = cleanName;
  fresh.settings.companyName = cleanBiz;
  fresh.settings.quickPin = cleanPin;
  fresh.settings.syncRoom = workspaceId;
  fresh.settings.syncEnabled = true;
  if (accountType === 'solo') {
    fresh.settings.mainDriverName = cleanName;
    fresh.settings.driverNames = [cleanName];
    fresh.settings.driverPins = {};
  } else {
    fresh.settings.mainDriverName = '';
    fresh.settings.driverNames = [];
    fresh.settings.driverPins = {};
  }

  window.AppState = fresh;
  setAuthSession('admin', null, {
    accountType,
    email: normEmail,
    ownerName: cleanName,
    workspaceId
  });
  localStorage.setItem('tg_last_email', normEmail);
  saveTrustedDevice(accountRecord, cleanPin);

  // Push initial workspace to Supabase immediately
  try {
    await ensureSupabaseClient();
    await pushRealtimeSync();
  } catch {}

  return accountRecord;
}

async function loginWithEmail(email, password) {
  const { normEmail, acctKey } = await getAccountKey(email);
  if (!normEmail || !normEmail.includes('@')) throw new Error('Please enter a valid email address.');
  if (!password) throw new Error('Please enter your password.');

  const acct = await fetchAccountRecord(acctKey);
  if (!acct) throw new Error('No account found for this email. Please register first.');

  const valid = await verifyPassword(password, acct.passwordHash);
  if (!valid) throw new Error('Incorrect password. Please try again.');

  // Load workspace from Supabase first, fallback to local scoped storage
  let loadedState = null;
  try {
    const sb = await ensureSupabaseClient();
    const { data, error } = await sb
      .from('golanka_sync')
      .select('payload')
      .eq('id', acct.workspaceId)
      .maybeSingle();
    if (!error && data?.payload) {
      loadedState = normalizeBackupData(data.payload);
    }
  } catch (e) {
    console.warn('Workspace remote pull failed, trying local:', e);
  }

  if (!loadedState) {
    const localRaw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${acct.workspaceId}`);
    if (localRaw) {
      try { loadedState = normalizeBackupData(JSON.parse(localRaw)); } catch {}
    }
  }

  if (!loadedState) {
    loadedState = defaultState();
    loadedState.settings.companyName = acct.businessName || 'Tourism Guide';
  }

  loadedState.settings.accountType = acct.accountType;
  loadedState.settings.ownerEmail = acct.email;
  loadedState.settings.ownerName = acct.fullName;
  loadedState.settings.syncRoom = acct.workspaceId;
  loadedState.settings.syncEnabled = true;
  const resolvedPin = String(loadedState.settings.quickPin || acct.quickPin || '1234').trim();
  loadedState.settings.quickPin = resolvedPin;

  window.AppState = loadedState;
  setAuthSession('admin', null, {
    accountType: acct.accountType,
    email: acct.email,
    ownerName: acct.fullName,
    workspaceId: acct.workspaceId
  });
  localStorage.setItem('tg_last_email', normEmail);
  saveTrustedDevice(acct, resolvedPin);
  return acct;
}

function saveTrustedDevice(acct, quickPin) {
  if (!acct?.workspaceId) return;
  const now = Date.now();
  const payload = {
    email: acct.email,
    fullName: acct.fullName,
    businessName: acct.businessName || 'Tourism Guide',
    accountType: acct.accountType || 'solo',
    workspaceId: acct.workspaceId,
    quickPin: String(quickPin || acct.quickPin || '1234').trim(),
    verifiedAt: now,
    expiresAt: now + MONTHLY_AUTH_TTL_MS
  };
  try {
    localStorage.setItem(TRUSTED_DEVICE_KEY, JSON.stringify(payload));
  } catch {}
}

function getTrustedDevice() {
  try {
    const raw = localStorage.getItem(TRUSTED_DEVICE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data?.workspaceId || !data?.expiresAt) return null;
    const msLeft = data.expiresAt - Date.now();
    return {
      ...data,
      expired: msLeft <= 0,
      daysLeft: Math.max(0, Math.ceil(msLeft / (24 * 60 * 60 * 1000)))
    };
  } catch {
    return null;
  }
}

function clearTrustedDevice() {
  try { localStorage.removeItem(TRUSTED_DEVICE_KEY); } catch {}
}

async function unlockWithQuickPin(pin) {
  const td = getTrustedDevice();
  if (!td) throw new Error('No saved account on this device. Please sign in with email.');
  if (td.expired) {
    clearTrustedDevice();
    throw new Error('30-day verification expired. Please sign in with email & password.');
  }

  // Load workspace from local scoped storage first, then refresh from Supabase if online
  let loadedState = null;
  const localRaw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${td.workspaceId}`);
  if (localRaw) {
    try { loadedState = normalizeBackupData(JSON.parse(localRaw)); } catch {}
  }

  try {
    const sb = await ensureSupabaseClient();
    const { data, error } = await sb
      .from('golanka_sync')
      .select('payload')
      .eq('id', td.workspaceId)
      .maybeSingle();
    if (!error && data?.payload) {
      loadedState = normalizeBackupData(data.payload);
    }
  } catch {}

  const expectedPin = String(loadedState?.settings?.quickPin || td.quickPin || '1234').trim();
  if (String(pin || '').trim() !== expectedPin) {
    throw new Error('Incorrect PIN. Please try again.');
  }

  if (!loadedState) {
    loadedState = defaultState();
    loadedState.settings.companyName = td.businessName || 'Tourism Guide';
  }
  loadedState.settings.accountType = td.accountType;
  loadedState.settings.ownerEmail = td.email;
  loadedState.settings.ownerName = td.fullName;
  loadedState.settings.syncRoom = td.workspaceId;
  loadedState.settings.quickPin = expectedPin;
  loadedState.settings.syncEnabled = true;

  window.AppState = loadedState;
  setAuthSession('admin', null, {
    accountType: td.accountType,
    email: td.email,
    ownerName: td.fullName,
    workspaceId: td.workspaceId
  });
  return td;
}

async function updateQuickPin(newPin) {
  const clean = String(newPin || '').replace(/\D/g, '');
  if (clean.length !== 4) throw new Error('Quick PIN must be 4 digits.');
  window.AppState.settings.quickPin = clean;
  saveState();

  const td = getTrustedDevice();
  if (td && td.workspaceId === window.AppState.settings.syncRoom) {
    td.quickPin = clean;
    try { localStorage.setItem(TRUSTED_DEVICE_KEY, JSON.stringify(td)); } catch {}
  }

  const auth = getAuthSession();
  if (auth?.email) {
    try {
      const { acctKey } = await getAccountKey(auth.email);
      const acct = await fetchAccountRecord(acctKey);
      if (acct) {
        acct.quickPin = clean;
        saveLocalAccountCache(acctKey, acct);
        const sb = await ensureSupabaseClient();
        await sb.from('golanka_sync').upsert({
          id: acctKey,
          payload: acct,
          updated_at: Date.now(),
          updated_by: DEVICE_ID
        }, { onConflict: 'id' });
      }
    } catch {}
  }
  return true;
}

async function loadCompanyDriversByEmail(companyEmail) {
  const { normEmail, acctKey } = await getAccountKey(companyEmail);
  if (!normEmail || !normEmail.includes('@')) throw new Error('Enter a valid Company Email.');
  const acct = await fetchAccountRecord(acctKey);
  if (!acct) throw new Error('Company account not found.');
  if (acct.accountType === 'solo') throw new Error('This is a Solo account. Driver login is only for Company accounts.');

  let wsState = null;
  try {
    const sb = await ensureSupabaseClient();
    const { data, error } = await sb
      .from('golanka_sync')
      .select('payload')
      .eq('id', acct.workspaceId)
      .maybeSingle();
    if (!error && data?.payload) wsState = normalizeBackupData(data.payload);
  } catch {}
  if (!wsState) {
    const localRaw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${acct.workspaceId}`);
    if (localRaw) {
      try { wsState = normalizeBackupData(JSON.parse(localRaw)); } catch {}
    }
  }
  const baseDrivers = wsState?.settings?.driverNames || [];
  const drivers = wsState
    ? (baseDrivers.includes('Temporary Driver') ? baseDrivers : [...baseDrivers, 'Temporary Driver'])
    : [];
  return { acct, wsState, drivers };
}

async function loginDriverWithCompanyEmail(companyEmail, driverName, pin) {
  const { acct, wsState } = await loadCompanyDriversByEmail(companyEmail);
  if (!wsState) throw new Error('Company workspace not synced yet. Ask your Company Admin to sign in once.');
  const isTemp = driverName === 'Temporary Driver';
  if (!isTemp && !(wsState.settings?.driverNames || []).includes(driverName)) {
    throw new Error('Driver not found in this company.');
  }
  const expectedPin = String((wsState.settings?.driverPins || {})[driverName] || (isTemp ? '0000' : '1234')).trim();
  if (String(pin || '').trim() !== expectedPin) {
    throw new Error(`Invalid PIN for ${driverName}`);
  }

  wsState.settings.accountType = 'company';
  wsState.settings.ownerEmail = acct.email;
  wsState.settings.ownerName = acct.fullName;
  wsState.settings.syncRoom = acct.workspaceId;
  window.AppState = wsState;

  setAuthSession('guide', driverName, {
    accountType: 'company',
    email: acct.email,
    ownerName: acct.fullName,
    workspaceId: acct.workspaceId
  });
  localStorage.setItem('tg_last_company_email', acct.email);
  return { acct, driverName };
}

async function sendPasswordResetOtp(email) {
  const { normEmail, acctKey } = await getAccountKey(email);
  if (!normEmail || !normEmail.includes('@')) throw new Error('Please enter a valid email address.');

  const acct = await fetchAccountRecord(acctKey);
  if (!acct) throw new Error('No account found for this email.');

  const sb = await ensureSupabaseClient();
  const { error } = await sb.auth.signInWithOtp({
    email: normEmail,
    options: { shouldCreateUser: true }
  });
  if (error) throw new Error(error.message || 'Failed to send reset OTP.');
  return true;
}

async function verifyOtpAndResetPassword({ email, otpCode, newPassword, newQuickPin = '' }) {
  const { normEmail, acctKey } = await getAccountKey(email);
  const token = String(otpCode || '').trim();
  if (!token || token.length < 6) throw new Error('Please enter the 6-digit OTP code from your email.');
  if (!newPassword || newPassword.length < 6) throw new Error('New password must be at least 6 characters.');

  const cleanPin = String(newQuickPin || '').replace(/\D/g, '');
  if (cleanPin && cleanPin.length !== 4) throw new Error('Quick PIN must be 4 digits.');

  const sb = await ensureSupabaseClient();
  const { error } = await sb.auth.verifyOtp({
    email: normEmail,
    token,
    type: 'email'
  });
  if (error) throw new Error(error.message || 'Invalid or expired OTP code.');

  const acct = await fetchAccountRecord(acctKey);
  if (!acct) throw new Error('Account record not found.');

  acct.passwordHash = await hashPassword(newPassword);
  if (cleanPin) acct.quickPin = cleanPin;
  saveLocalAccountCache(acctKey, acct);

  try {
    await sb.from('golanka_sync').upsert({
      id: acctKey,
      payload: acct,
      updated_at: Date.now(),
      updated_by: DEVICE_ID
    }, { onConflict: 'id' });
  } catch {}

  const td = getTrustedDevice();
  if (td && td.email === normEmail && cleanPin) {
    td.quickPin = cleanPin;
    try { localStorage.setItem(TRUSTED_DEVICE_KEY, JSON.stringify(td)); } catch {}
  }

  return true;
}

async function changeAccountPassword(currentPassword, newPassword) {
  const auth = getAuthSession();
  if (!auth?.email) throw new Error('No email account signed in.');
  if (!newPassword || newPassword.length < 6) throw new Error('New password must be at least 6 characters.');
  const { acctKey } = await getAccountKey(auth.email);
  const acct = await fetchAccountRecord(acctKey);
  if (!acct) throw new Error('Account record not found.');
  const ok = await verifyPassword(currentPassword, acct.passwordHash);
  if (!ok) throw new Error('Current password is incorrect.');
  acct.passwordHash = await hashPassword(newPassword);
  saveLocalAccountCache(acctKey, acct);
  try {
    const sb = await ensureSupabaseClient();
    await sb.from('golanka_sync').upsert({
      id: acctKey,
      payload: acct,
      updated_at: Date.now(),
      updated_by: DEVICE_ID
    }, { onConflict: 'id' });
  } catch {}
  return true;
}

async function switchAccountType(newType) {
  if (!['solo', 'company'].includes(newType)) return;
  const auth = getAuthSession();
  if (!auth?.email) return;
  const { acctKey } = await getAccountKey(auth.email);
  const acct = await fetchAccountRecord(acctKey);
  if (acct) {
    acct.accountType = newType;
    saveLocalAccountCache(acctKey, acct);
    try {
      const sb = await ensureSupabaseClient();
      await sb.from('golanka_sync').upsert({
        id: acctKey,
        payload: acct,
        updated_at: Date.now(),
        updated_by: DEVICE_ID
      }, { onConflict: 'id' });
    } catch {}
  }
  window.AppState.settings.accountType = newType;
  setAuthSession(auth.role, auth.driverName, { accountType: newType });
  saveState();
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

/* ============ IDLE AUTO-LOGOUT (DISABLED) ============ */
function initIdleAutoLogout() {
  // Disabled per user request: keep session active until manual logout
}

/* ============ RICH SRI LANKA DEMO DATA SEEDER ============ */
function seedDemoData() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = (offset) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() + offset);
    return formatLocalDate(dt);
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
