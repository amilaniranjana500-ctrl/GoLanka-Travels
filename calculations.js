/* ==========================================================================
   GoLanka Travels — Financial, Operational & Telemetry Calculations
   ========================================================================== */

function fmtRs(val) {
  const num = Math.round(Number(val) || 0);
  return 'Rs. ' + num.toLocaleString('en-US');
}

function fmtDec(val) {
  const num = Number(val) || 0;
  return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtNum(val) {
  return (Number(val) || 0).toLocaleString('en-US');
}

function dateRangeDays(startStr, endStr) {
  if (!startStr || !endStr) return [];
  const res = [];
  const cur = new Date(startStr + 'T00:00:00');
  const end = new Date(endStr + 'T00:00:00');
  while (cur <= end) {
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const day = String(cur.getDate()).padStart(2, '0');
    res.push(`${y}-${m}-${day}`);
    cur.setDate(cur.getDate() + 1);
  }
  return res;
}

function tourTotalDays(tour) {
  const d = dateRangeDays(tour.startDate, tour.endDate);
  return Math.max(1, d.length);
}

/* ---------- 4. Per-day calculation ---------- */
function dayTotals(tour, day) {
  if (!day) {
    return {
      totalExpenses: 0, souvenirExpenses: 0, foodAndRoomExpenses: 0,
      totalIncome: 0, etTotal: 0, etGuidePortion: 0, etAdminPortion: 0,
      commissionIncome: 0, netCommission: 0, commissionHalf: 0,
      guideShare: 0, adminShare: 0, pendingCount: 0
    };
  }

  const expenses = Array.isArray(day.expenses) ? day.expenses : [];
  const income = Array.isArray(day.income) ? day.income : [];

  let totalExpenses = 0;
  let souvenirExpenses = 0;
  let foodAndRoomExpenses = 0;
  let pendingCount = 0;

  // Flight Mark day: all expenses excluded from every total
  if (!day.flightMark) {
    for (const e of expenses) {
      if (e.status === 'pending') {
        pendingCount++;
        continue;
      }
      const amt = Number(e.amount) || 0;
      totalExpenses += amt;
      if (e.category === 'Souvenir') souvenirExpenses += amt;
      if (['Breakfast', 'Lunch', 'Dinner', 'Room Charges'].includes(e.category)) {
        foodAndRoomExpenses += amt;
      }
    }
  }

  let totalIncome = 0;
  let etTotal = 0;
  let etGuidePortion = 0;

  for (const inc of income) {
    if (inc.status === 'pending') {
      pendingCount++;
      continue;
    }
    const amt = Number(inc.amount) || 0;
    totalIncome += amt;
    if (inc.category === 'Extra Transport') {
      etTotal += amt;
      etGuidePortion += Number(inc.guidePortion) || 0;
    }
  }

  const etAdminPortion = etTotal - etGuidePortion;
  const commissionIncome = totalIncome - etTotal;
  const netCommission = Math.max(0, commissionIncome - souvenirExpenses);
  const commissionHalf = netCommission / 2;
  const guideShare = commissionHalf + etGuidePortion;
  const adminShare = commissionHalf + etAdminPortion;

  return {
    totalExpenses,
    souvenirExpenses,
    foodAndRoomExpenses,
    totalIncome,
    etTotal,
    etGuidePortion,
    etAdminPortion,
    commissionIncome,
    netCommission,
    commissionHalf,
    guideShare,
    adminShare,
    pendingCount
  };
}

function isVehicleCCC(tour) {
  return String(tour?.vehiclePlate || '').trim().toUpperCase() === 'CCC';
}

function isTempDriverTour(tour) {
  return !!(tour?.isTempDriver || String(tour?.assignedGuide || '').trim().toLowerCase() === 'temporary driver');
}

function isDayEligibleForSalary(tour, day) {
  if (!day) return false;
  if (isTempDriverTour(tour)) return false;
  if (!isVehicleCCC(tour)) {
    const hasOdometer = day.odometer !== null && day.odometer !== undefined && day.odometer !== '';
    if (!hasOdometer) return false;
  }
  if (tour.status === 'ended') return true;
  return (day.date || '') <= todayStr();
}

function daySalary(tour, day, settings = window.AppState.settings) {
  const totals = dayTotals(tour, day);
  if (!isDayEligibleForSalary(tour, day)) {
    return {
      eligible: false, dailyRate: 0, guideShare: 0, bonus: 0, videoBonus: 0, total: 0, totals
    };
  }
  const dailyRate = day.noSalary ? 0 : (Number(settings.dailyRate) || 2500);
  const bonus = Number(day.bonus) || 0;
  const videoBonus = day.videoApproved
    ? ((Number(day.videoClips) || 0) * 250 + (day.airportVideo ? 500 : 0))
    : 0;
  const total = dailyRate + totals.guideShare + bonus + videoBonus;
  return {
    eligible: true,
    dailyRate,
    guideShare: totals.guideShare,
    bonus,
    videoBonus,
    total,
    totals
  };
}

/* ---------- 5. Per-tour calculation ---------- */
function tourAggregates(tour, settings = window.AppState.settings) {
  const days = Object.values(tour.days || {});
  let totalExpenses = 0;
  let totalIncome = 0;
  let totalAdminShare = 0;
  let totalGuideShare = 0;
  let totalSalary = 0;
  let totalFoodAndRoom = 0;
  let totalFuelLiters = 0;
  let highestDayKm = Number(tour.startKm) || 0;
  let lowestDayKm = Infinity;
  let pendingEntries = 0;

  for (const d of days) {
    const dt = dayTotals(tour, d);
    const ds = daySalary(tour, d, settings);
    totalExpenses += dt.totalExpenses;
    totalIncome += dt.totalIncome;
    totalAdminShare += dt.adminShare;
    totalGuideShare += dt.guideShare;
    totalSalary += ds.total;
    totalFoodAndRoom += dt.foodAndRoomExpenses;
    pendingEntries += dt.pendingCount;

    if (!d.flightMark && Array.isArray(d.expenses)) {
      for (const e of d.expenses) {
        if (e.status !== 'pending' && e.category === 'Fuel') {
          totalFuelLiters += Number(e.liters) || (Number(e.amount) / (Number(settings.fuelPrice) || 350));
        }
      }
    }
    if (d.odometer && Number(d.odometer) > 0) {
      const dOdo = Number(d.odometer);
      if (dOdo > highestDayKm) highestDayKm = dOdo;
      if (dOdo < lowestDayKm) lowestDayKm = dOdo;
    }
  }

  // Cash balance
  const guideAdvance = Number(tour.guideAdvance) || 0;
  const balance = guideAdvance + totalIncome - totalExpenses;
  let paidToGuide = 0;
  let receivedFromGuide = 0;
  for (const s of (tour.settlements || [])) {
    if (s.type === 'paid_guide') paidToGuide += Number(s.amount) || 0;
    if (s.type === 'guide_returned') receivedFromGuide += Number(s.amount) || 0;
  }
  const adjustedBalance = balance + paidToGuide - receivedFromGuide;

  // Package receivable
  const advInput = Number(tour.advancePaid) > 0 ? Number(tour.advancePaid) : (Number(tour.companyAdvance) || 0);
  const advanceCounted = Math.max(0, advInput - (Number(tour.guestExpenseAdvance) || 0));
  const receivable = (Number(tour.packagePrice) || 0) - advanceCounted - (Number(tour.deduction) || 0) + (Number(tour.specialPayments) || 0);

  // Tour profit & wastage
  const cost = totalExpenses + totalSalary + (Number(tour.agentCommission) || 0);
  const profit = (Number(tour.packagePrice) || 0) + totalAdminShare + (Number(tour.guestExpenseAdvance) || 0) - cost;

  const daysCount = tourTotalDays(tour);
  const perYear = Number(settings.tourDaysPerYear) || 240;
  const tyres = ((Number(settings.annualTyresCost) || 0) / perYear) * daysCount;
  const insurance = ((Number(settings.annualInsuranceCost) || 0) / perYear) * daysCount;
  const wastage = tyres + insurance;
  const afterWastage = profit - wastage;

  // KM & Efficiency
  const skipVehicle = isVehicleCCC(tour) || isTempDriverTour(tour);
  const startKm = Number(tour.startKm) > 0
    ? Number(tour.startKm)
    : (lowestDayKm < Infinity ? lowestDayKm : 0);
  const endKm = Number(tour.endKm) || 0;
  const maxKm = Math.max(endKm, highestDayKm);
  const km = skipVehicle ? 0 : (startKm > 0 && maxKm > startKm ? (maxKm - startKm) : 0);
  const efficiency = (!skipVehicle && totalFuelLiters > 0 && km > 0) ? (km / totalFuelLiters) : 0;

  return {
    totalExpenses,
    totalIncome,
    totalAdminShare,
    totalGuideShare,
    totalSalary,
    totalFoodAndRoom,
    companyCostForGuide: totalSalary + totalFoodAndRoom,
    balance,
    adjustedBalance,
    receivable,
    cost,
    profit,
    tyres,
    insurance,
    wastage,
    afterWastage,
    km,
    highestKm: maxKm,
    totalFuelLiters,
    efficiency,
    kmFlaggedTypo: km > 5000,
    pendingEntries,
    daysCount
  };
}

/* ---------- 6. Monthly profit & vehicle costs ---------- */
function monthlyProfitSummary(month, state = window.AppState) {
  const settings = state.settings;
  const perYear = Number(settings.tourDaysPerYear) || 240;

  let packageShare = 0;
  let adminShare = 0;
  let guestAdvanceShare = 0;
  let expenses = 0;
  let salary = 0;
  let agentCommissionShare = 0;
  let tyres = 0;
  let insurance = 0;

  for (const tour of state.tours) {
    if (tour.status === 'cancelled') continue;
    const allDates = dateRangeDays(tour.startDate, tour.endDate);
    const totalDays = Math.max(1, allDates.length);
    const daysInMonth = allDates.filter(d => d.slice(0, 7) === month).length;
    const share = daysInMonth / totalDays;

    if (share > 0) {
      packageShare += (Number(tour.packagePrice) || 0) * share;
      agentCommissionShare += (Number(tour.agentCommission) || 0) * share;
      guestAdvanceShare += (Number(tour.guestExpenseAdvance) || 0) * share;
      tyres += ((Number(settings.annualTyresCost) || 0) / perYear) * daysInMonth;
      insurance += ((Number(settings.annualInsuranceCost) || 0) / perYear) * daysInMonth;
    }

    for (const day of Object.values(tour.days || {})) {
      if ((day.date || '').slice(0, 7) !== month) continue;
      const dt = dayTotals(tour, day);
      const ds = daySalary(tour, day, settings);
      expenses += dt.totalExpenses;
      adminShare += dt.adminShare;
      salary += ds.total;
    }
  }

  // Also include paid salary from Payment History for deleted tours if any
  for (const p of (state.payments || [])) {
    if (p.month === month && p.fromDeletedTour) {
      salary += Number(p.total) || 0;
    }
  }

  // Vehicle & admin logs for month
  const sumLog = (arr) => (arr || [])
    .filter(item => (item.date || '').slice(0, 7) === month)
    .reduce((acc, item) => acc + (Number(item.amount) || 0), 0);

  const service = sumLog(state.serviceLog);
  const repairs = sumLog(state.repairsLog);
  const adminCosts = sumLog(state.adminCostLog);

  // Lease only counts once 10th of the month is reached (or for past months)
  let lease = 0;
  const curMonth = todayStr().slice(0, 7);
  const curDayNum = Number(todayStr().slice(8, 10));
  if ((Number(settings.leaseMonthsRemaining) || 0) > 0) {
    if (month < curMonth || (month === curMonth && curDayNum >= 10)) {
      lease = Number(settings.leaseMonthlyAmount) || 0;
    }
  }

  const tourProfit = packageShare + adminShare + guestAdvanceShare - expenses - salary - agentCommissionShare;
  const vehicleCost = tyres + insurance + service + repairs + adminCosts + lease;
  const monthlyProfit = tourProfit - vehicleCost;

  return {
    month,
    packageShare,
    adminShare,
    guestAdvanceShare,
    expenses,
    salary,
    agentCommissionShare,
    tourProfit,
    tyres,
    insurance,
    service,
    repairs,
    adminCosts,
    lease,
    vehicleCost,
    monthlyProfit
  };
}

/* ---------- 7. Pending Salary & Cash Book ---------- */
function getPendingSalarySummary(state = window.AppState) {
  const paidKeys = new Set();
  for (const p of (state.payments || [])) {
    for (const item of (p.items || [])) {
      paidKeys.add(`${item.tourId}::${item.date}`);
    }
  }

  const unpaidDays = [];
  for (const tour of state.tours) {
    if (tour.status === 'cancelled') continue;
    for (const day of Object.values(tour.days || {})) {
      const key = `${tour.id}::${day.date}`;
      if (paidKeys.has(key)) continue;
      const ds = daySalary(tour, day, state.settings);
      if (ds.eligible && ds.total > 0) {
        unpaidDays.push({
          tourId: tour.id,
          guideName: tour.assignedGuide,
          date: day.date,
          month: day.date.slice(0, 7),
          dailyRate: ds.dailyRate,
          guideShare: ds.guideShare,
          bonus: ds.bonus,
          videoBonus: ds.videoBonus,
          total: ds.total
        });
      }
    }
  }

  unpaidDays.sort((a, b) => a.date.localeCompare(b.date));
  if (unpaidDays.length === 0) {
    return { targetMonth: null, items: [], total: 0, deferredCount: 0 };
  }

  // Stops at the end of the month of the oldest unpaid day
  const targetMonth = unpaidDays[0].month;
  const items = unpaidDays.filter(d => d.month === targetMonth);
  const deferredCount = unpaidDays.length - items.length;
  const total = items.reduce((sum, i) => sum + i.total, 0);

  return { targetMonth, items, total, deferredCount };
}

function buildCashBook(state = window.AppState, period = 'thismonth') {
  const rows = [];

  for (const tour of state.tours) {
    // Cash out: cash handed to guide (initial + additions)
    if (Array.isArray(tour.advanceLog) && tour.advanceLog.length > 0) {
      for (const a of tour.advanceLog) {
        rows.push({
          date: a.date || tour.startDate,
          type: 'out',
          category: 'Guide Advance',
          description: `${tour.id} (${tour.assignedGuide}) — ${a.note || 'Cash handed'}`,
          amount: Number(a.amount) || 0
        });
      }
    } else if (Number(tour.guideAdvance) > 0) {
      rows.push({
        date: tour.startDate,
        type: 'out',
        category: 'Guide Advance',
        description: `${tour.id} (${tour.assignedGuide})`,
        amount: Number(tour.guideAdvance)
      });
    }

    // Cash out: agent commission
    if (Number(tour.agentCommission) > 0 && tour.status !== 'cancelled') {
      rows.push({
        date: tour.startDate,
        type: 'out',
        category: 'Agent Commission',
        description: `${tour.id} — Agent commission`,
        amount: Number(tour.agentCommission)
      });
    }

    // Cash in: advance from agency & package payment received
    const adv = Number(tour.advancePaid) > 0 ? Number(tour.advancePaid) : (Number(tour.companyAdvance) || 0);
    if (adv > 0 && tour.status !== 'cancelled') {
      rows.push({
        date: tour.startDate,
        type: 'in',
        category: 'Agency Advance',
        description: `${tour.id} — Company advance`,
        amount: adv
      });
    }
    if (tour.paymentReceived) {
      const agg = tourAggregates(tour, state.settings);
      const paidAmt = (tour.paymentReceivedAmount !== undefined && tour.paymentReceivedAmount !== null)
        ? (Number(tour.paymentReceivedAmount) || 0)
        : agg.receivable;
      if (paidAmt > 0) {
        rows.push({
          date: tour.paymentReceivedDate || tour.endDate,
          type: 'in',
          category: 'Package Payment',
          description: `${tour.id} — Final settlement`,
          amount: paidAmt
        });
      }
    }

    // Memo rows (amount 0): guide income & expenses
    for (const day of Object.values(tour.days || {})) {
      const dt = dayTotals(tour, day);
      if (dt.totalIncome > 0) {
        rows.push({
          date: day.date,
          type: 'memo',
          category: 'Memo (Guide Income)',
          description: `${tour.id} ${day.location || ''} (${fmtRs(dt.totalIncome)})`,
          amount: 0
        });
      }
      if (dt.totalExpenses > 0) {
        rows.push({
          date: day.date,
          type: 'memo',
          category: 'Memo (Guide Expense)',
          description: `${tour.id} ${day.location || ''} (${fmtRs(dt.totalExpenses)})`,
          amount: 0
        });
      }
    }
  }

  // Salary paid
  for (const p of (state.payments || [])) {
    rows.push({
      date: p.paidDate,
      type: 'out',
      category: 'Salary Paid',
      description: `Paysheet ${p.month} (${p.items?.length || 0} days)`,
      amount: Number(p.total) || 0
    });
  }

  // Service, repairs, admin costs
  for (const s of (state.serviceLog || [])) {
    rows.push({ date: s.date, type: 'out', category: 'Vehicle Service', description: s.description || 'Service', amount: Number(s.amount) || 0 });
  }
  for (const r of (state.repairsLog || [])) {
    rows.push({ date: r.date, type: 'out', category: 'Repairs', description: r.description || 'Repair', amount: Number(r.amount) || 0 });
  }
  for (const a of (state.adminCostLog || [])) {
    rows.push({ date: a.date, type: 'out', category: 'Admin Cost', description: a.description || 'Admin cost', amount: Number(a.amount) || 0 });
  }
  for (const m of (state.manualCashbook || [])) {
    rows.push({ id: m.id, isManual: true, date: m.date, type: m.type === 'out' ? 'out' : 'in', category: 'Manual Entry', description: m.description || 'Manual', amount: Number(m.amount) || 0 });
  }

  rows.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  const curMonth = todayStr().slice(0, 7);
  const [cy, cm] = curMonth.split('-').map(Number);
  const lastMonth = cm === 1 ? `${cy - 1}-12` : `${cy}-${String(cm - 1).padStart(2, '0')}`;

  let openingBalance = 0;
  const filtered = [];

  for (const r of rows) {
    const rMonth = (r.date || '').slice(0, 7);
    const delta = r.type === 'in' ? r.amount : (r.type === 'out' ? -r.amount : 0);

    if (period === 'thismonth' && rMonth < curMonth) {
      openingBalance += delta;
      continue;
    }
    if (period === 'lastmonth' && rMonth < lastMonth) {
      openingBalance += delta;
      continue;
    }
    if (period === 'lastmonth' && rMonth > lastMonth) {
      continue;
    }
    filtered.push(r);
  }

  let running = openingBalance;
  let totalIn = 0;
  let totalOut = 0;
  const enriched = filtered.map(r => {
    if (r.type === 'in') { totalIn += r.amount; running += r.amount; }
    if (r.type === 'out') { totalOut += r.amount; running -= r.amount; }
    return { ...r, running };
  });

  return {
    openingBalance,
    totalIn,
    totalOut,
    closingBalance: openingBalance + totalIn - totalOut,
    rows: enriched
  };
}

/* ---------- 8. Fleet, Telemetry & Analytics ---------- */
function fuelLevelLiters(segments, tankCapacity = 40) {
  return (Number(tankCapacity) / 10) * Number(segments || 0);
}

function getHighestOdometer(state = window.AppState) {
  let maxKm = Number(state.settings.lastServiceKm) || 0;
  for (const t of state.tours) {
    if (t.startKm && Number(t.startKm) > maxKm) maxKm = Number(t.startKm);
    if (t.endKm && Number(t.endKm) > maxKm) maxKm = Number(t.endKm);
    for (const d of Object.values(t.days || {})) {
      if (d.odometer && Number(d.odometer) > maxKm) maxKm = Number(d.odometer);
    }
  }
  return maxKm;
}

function serviceDueStatus(state = window.AppState) {
  const last = Number(state.settings.lastServiceKm) || 0;
  const interval = Number(state.settings.serviceIntervalKm) || 5000;
  const dueAt = last + interval;
  const current = getHighestOdometer(state);
  return {
    last,
    dueAt,
    current,
    remaining: dueAt - current,
    overdue: current >= dueAt
  };
}

function personalUsageGaps(state = window.AppState) {
  const ended = state.tours
    .filter(t => t.startKm && t.endKm)
    .sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
  const gaps = [];
  for (let i = 1; i < ended.length; i++) {
    const prev = ended[i - 1];
    const curr = ended[i];
    const gap = Number(curr.startKm) - Number(prev.endKm);
    if (gap > 0) {
      gaps.push({
        fromTour: prev.id,
        toTour: curr.id,
        gapKm: gap,
        typoFlag: gap > 2000
      });
    }
  }
  return gaps;
}

function guideCancelRate(state = window.AppState, guideName) {
  const yr = todayStr().slice(0, 4);
  const relevant = state.tours.filter(t =>
    t.assignedGuide === guideName &&
    (t.startDate || '').startsWith(yr) &&
    t.status !== 'upcoming'
  );
  if (relevant.length === 0) return { rate: 0, cancelled: 0, total: 0, color: 'emerald' };
  const cancelled = relevant.filter(t => t.status === 'cancelled').length;
  const rate = (cancelled / relevant.length) * 100;
  const color = rate < 10 ? 'emerald' : (rate < 25 ? 'amber' : 'rose');
  return { rate, cancelled, total: relevant.length, color };
}

function outstandingPayments(state = window.AppState) {
  const today = new Date(todayStr() + 'T00:00:00');
  const list = [];
  let total = 0;

  for (const t of state.tours) {
    if (t.status !== 'ended' || !t.docHandoverDate || t.paymentReceived) continue;
    const agg = tourAggregates(t, state.settings);
    if (agg.receivable <= 0) continue;
    total += agg.receivable;
    const refDateStr = t.docHandoverDate;
    const refDate = new Date(refDateStr + 'T00:00:00');
    const diffDays = Math.floor((today - refDate) / (1000 * 60 * 60 * 24));
    let severity = 'normal';
    if (diffDays >= 60) severity = 'high';
    else if (diffDays >= 30) severity = 'mid';
    else if (diffDays >= 15) severity = 'overdue';

    list.push({
      tourId: t.id,
      guestName: t.guestName,
      amount: agg.receivable,
      refDate: refDateStr,
      daysOverdue: diffDays,
      severity
    });
  }
  return { total, list };
}
