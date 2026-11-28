// ============================================================================
// SubMaster V2 ULTRA — Unified Financial & Accounting Engine
// Supports ALL Provider/Client billing combinations:
// - Monthly Provider + Yearly Client (e.g., Gemini)
// - Yearly Provider + Yearly Client (e.g., Office 365, Perplexity Edu)
// - Monthly Provider + Monthly Client (e.g., Claude Monthly)
// - Quarterly / Semi-Annual / Custom Cycles
// 100% Backward-Compatible with existing Firestore fields.
// ============================================================================

export const DURATION_PRESETS = [
  { id: 'monthly', label: 'شهري', days: 30, desc: 'شهر واحد' },
  { id: 'quarterly', label: 'ربع سنوي', days: 90, desc: '3 شهور' },
  { id: 'semiAnnual', label: 'نصف سنوي', days: 180, desc: '6 شهور' },
  { id: 'yearly', label: 'سنوي', days: 365, desc: 'سنة كاملة' },
  { id: 'custom', label: 'مخصص', days: null, desc: 'تحديد الأيام يدوياً' }
];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Consistent YYYY-MM-DD formatter (prevents MM/DD/YYYY vs YYYY-MM-DD mismatches)
export const formatDateISO = (dateInput) => {
  if (!dateInput) return '';
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    return dateInput.trim();
  }
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// Safely parse a date string into local midnight Date
const parseSafeDate = (dateInput) => {
  if (!dateInput) return null;
  if (dateInput instanceof Date) return isNaN(dateInput.getTime()) ? null : dateInput;
  const d = new Date(dateInput);
  return isNaN(d.getTime()) ? null : d;
};

// Unified platform resolver (fixes 'Preplexity' typo & guarantees identical grouping everywhere)
export const resolvePlatformInfo = (plan, platforms = []) => {
  if (plan?.platformId) {
    const found = platforms.find((p) => p.id === plan.platformId);
    if (found) {
      const normalizedName = (found.name || '').trim().toLowerCase() === 'preplexity'
        ? 'Perplexity'
        : (found.name || 'أخرى').trim();
      return { id: found.id, name: normalizedName, color: found.color || '#6366f1' };
    }
  }

  const lower = (plan?.name || '').toLowerCase();
  if (lower.includes('جيميناي') || lower.includes('gemini')) {
    return { id: 'auto_gemini', name: 'Gemini', color: '#3b82f6' };
  }
  if (lower.includes('كلود') || lower.includes('claude')) {
    return { id: 'auto_claude', name: 'Claude', color: '#ea580c' };
  }
  if (lower.includes('preplexity') || lower.includes('perplexity') || lower.includes('بربلكسيتي')) {
    return { id: 'auto_perplexity', name: 'Perplexity', color: '#06b6d4' };
  }
  if (lower.includes('office') || lower.includes('365') || lower.includes('مايكروسوفت')) {
    return { id: 'auto_office', name: 'Microsoft Office 365', color: '#d97706' };
  }
  if (lower.includes('شرق')) {
    return { id: 'auto_sharq', name: 'قوانين الشرق', color: '#10b981' };
  }
  return { id: 'auto_other', name: plan?.name ? plan.name : 'أخرى', color: '#6366f1' };
};

// Strictly determine provider payment cycle without renewalDays contradiction
export const getPlanBillingCycle = (plan) => {
  if (!plan) return 'monthly';
  const explicit = plan.providerPaymentCycle || plan.billingCycle;
  if (explicit === 'monthly' || explicit === 'quarterly' || explicit === 'semiAnnual' || explicit === 'yearly') {
    return explicit;
  }
  const renewalDays = parseInt(plan.renewalDays || 0);
  if (renewalDays >= 360) return 'yearly';
  if (renewalDays >= 175) return 'semiAnnual';
  if (renewalDays >= 85) return 'quarterly';
  if (parseFloat(plan.yearlyCost || 0) > 0 && !parseFloat(plan.monthlyCost || 0)) return 'yearly';
  return 'monthly';
};

export const getPlanCycleDays = (plan) => {
  const cycle = getPlanBillingCycle(plan);
  if (cycle === 'yearly') return 365;
  if (cycle === 'semiAnnual') return 180;
  if (cycle === 'quarterly') return 90;
  if (cycle === 'monthly') return 30;
  const customDays = parseInt(plan?.renewalDays || 30);
  return customDays > 0 ? customDays : 30;
};

// Format human-readable plan sale price badge (supports yearly sale + monthly provider seamlessly)
export const getPlanPriceLabel = (plan) => {
  if (!plan) return '';
  const pMonthly = parseFloat(plan.priceMonthly || plan.pricePerMember || 0);
  const pYearly = parseFloat(plan.priceYearly || 0);
  const pSemiAnnual = parseFloat(plan.priceSemiAnnual || 0);
  const pQuarterly = parseFloat(plan.priceQuarterly || 0);

  if (pYearly > 0 && pMonthly > 0) {
    return `${pYearly.toLocaleString()} ج.م/سنة • ${pMonthly.toLocaleString()} ج.م/شهر`;
  }
  if (pYearly > 0) return `${pYearly.toLocaleString()} ج.م/سنة`;
  if (pMonthly > 0) return `${pMonthly.toLocaleString()} ج.م/شهر`;
  if (pSemiAnnual > 0) return `${pSemiAnnual.toLocaleString()} ج.م/6 شهور`;
  if (pQuarterly > 0) return `${pQuarterly.toLocaleString()} ج.م/3 شهور`;
  return '';
};

// Helper to determine the suggested sale price of a plan seat based on chosen duration
export const getPlanSeatPrice = (plan, durationType = 'monthly') => {
  if (!plan) return 0;
  const monthly = parseFloat(plan.priceMonthly || plan.pricePerMember || 0);
  const yearly = parseFloat(plan.priceYearly || (monthly > 0 ? monthly * 12 : 0));
  const quarterly = parseFloat(plan.priceQuarterly || (monthly > 0 ? monthly * 3 : Math.round(yearly / 4)));
  const semiAnnual = parseFloat(plan.priceSemiAnnual || (monthly > 0 ? monthly * 6 : Math.round(yearly / 2)));

  switch (durationType) {
    case 'monthly':
      return monthly > 0 ? monthly : (yearly > 0 ? Math.round(yearly / 12) : 0);
    case 'quarterly':
      return quarterly > 0 ? quarterly : (monthly * 3);
    case 'semiAnnual':
      return semiAnnual > 0 ? semiAnnual : (monthly * 6);
    case 'yearly':
      return yearly > 0 ? yearly : (monthly * 12);
    default:
      return monthly;
  }
};

// Helper to compute baseline cost per cycle from raw plan fields
const getBaseCycleCost = (plan, cycle) => {
  const rawMonthly = parseFloat(plan.monthlyCost || 0);
  const rawYearly = parseFloat(plan.yearlyCost || 0);
  const rawGeneric = parseFloat(plan.cost || plan.registrationCost || 0);

  if (cycle === 'yearly') {
    if (rawYearly > 0) return rawYearly;
    if (rawGeneric > 0) return rawGeneric;
    if (rawMonthly > 0) return rawMonthly * 12;
    return 0;
  }
  if (cycle === 'semiAnnual') {
    if (rawGeneric > 0) return rawGeneric;
    if (rawMonthly > 0) return rawMonthly * 6;
    if (rawYearly > 0) return Math.round(rawYearly / 2);
    return 0;
  }
  if (cycle === 'quarterly') {
    if (rawGeneric > 0) return rawGeneric;
    if (rawMonthly > 0) return rawMonthly * 3;
    if (rawYearly > 0) return Math.round(rawYearly / 4);
    return 0;
  }
  // monthly
  if (rawMonthly > 0) return rawMonthly;
  if (rawGeneric > 0) return rawGeneric;
  if (rawYearly > 0) return Math.round(rawYearly / 12);
  return 0;
};

// Price Evolution Engine: supports new `costPeriods` (non-retroactive) + legacy `costHistory` + base fallback
export const getPlanCostAtDate = (plan, targetDate = new Date()) => {
  if (!plan) return { yearlyCost: 0, monthlyCost: 0, costPerCycle: 0, billingCycle: 'monthly' };

  const targetTs = parseSafeDate(targetDate)?.getTime() ?? Date.now();
  const defaultCycle = getPlanBillingCycle(plan);

  // 1. Check new additive `costPeriods` schema: [{ fromDate, toDate, costPerCycle, billingCycle }]
  if (Array.isArray(plan.costPeriods) && plan.costPeriods.length > 0) {
    const sorted = [...plan.costPeriods]
      .filter((p) => p && p.fromDate)
      .sort((a, b) => (parseSafeDate(a.fromDate)?.getTime() || 0) - (parseSafeDate(b.fromDate)?.getTime() || 0));

    let matched = null;
    for (const period of sorted) {
      const fromTs = parseSafeDate(period.fromDate)?.getTime() || 0;
      const toTs = period.toDate ? (parseSafeDate(period.toDate)?.getTime() || Infinity) : Infinity;
      if (targetTs >= fromTs && targetTs <= toTs) {
        matched = period;
      }
    }
    // If targetDate is before the first recorded period, use the earliest period
    if (!matched && sorted.length > 0) {
      matched = targetTs < (parseSafeDate(sorted[0].fromDate)?.getTime() || 0)
        ? sorted[0]
        : sorted[sorted.length - 1];
    }

    if (matched) {
      const pCycle = matched.billingCycle || defaultCycle;
      const cpc = parseFloat(matched.costPerCycle || 0);
      const mCost = pCycle === 'yearly' ? Math.round(cpc / 12) : pCycle === 'quarterly' ? Math.round(cpc / 3) : pCycle === 'semiAnnual' ? Math.round(cpc / 6) : cpc;
      const yCost = pCycle === 'yearly' ? cpc : mCost * 12;
      return {
        yearlyCost: yCost,
        monthlyCost: mCost,
        costPerCycle: cpc,
        billingCycle: pCycle
      };
    }
  }

  // 2. Fallback to legacy `costHistory`: [{ date, monthlyCost, yearlyCost, cost }]
  if (Array.isArray(plan.costHistory) && plan.costHistory.length > 0) {
    const sorted = [...plan.costHistory]
      .filter((e) => e && e.date)
      .sort((a, b) => (parseSafeDate(a.date)?.getTime() || 0) - (parseSafeDate(b.date)?.getTime() || 0));

    let matched = null;
    for (const entry of sorted) {
      if ((parseSafeDate(entry.date)?.getTime() || 0) <= targetTs) {
        matched = entry;
      }
    }
    if (matched) {
      const y = parseFloat(matched.yearlyCost || (matched.monthlyCost ? matched.monthlyCost * 12 : matched.cost || 0));
      const m = parseFloat(matched.monthlyCost || (y > 0 ? Math.round(y / 12) : 0));
      const cpc = defaultCycle === 'yearly' ? y : defaultCycle === 'semiAnnual' ? m * 6 : defaultCycle === 'quarterly' ? m * 3 : m;
      return {
        yearlyCost: y,
        monthlyCost: m,
        costPerCycle: cpc,
        billingCycle: defaultCycle
      };
    }
  }

  // 3. Fallback to plan base fields
  const cpc = getBaseCycleCost(plan, defaultCycle);
  const mCost = defaultCycle === 'yearly' ? Math.round(cpc / 12) : defaultCycle === 'semiAnnual' ? Math.round(cpc / 6) : defaultCycle === 'quarterly' ? Math.round(cpc / 3) : cpc;
  const yCost = defaultCycle === 'yearly' ? cpc : mCost * 12;
  return {
    yearlyCost: yCost,
    monthlyCost: mCost,
    costPerCycle: cpc,
    billingCycle: defaultCycle
  };
};

// Unified current effective cost per provider cycle (NOW respects costPeriods & costHistory!)
export const getPlanCost = (plan, atDate = new Date()) => {
  if (!plan) return 0;
  return getPlanCostAtDate(plan, atDate).costPerCycle;
};

// Helper: derive effective plan start date strictly from earliest attached subscriber contract
export const getEffectivePlanStartDate = (plan, attachedAccounts = null) => {
  if (Array.isArray(attachedAccounts)) {
    if (attachedAccounts.length === 0) return null;
    const validStarts = attachedAccounts
      .map((a) => parseSafeDate(a.startDate))
      .filter(Boolean)
      .map((d) => d.getTime());
    if (validStarts.length > 0) {
      return new Date(Math.min(...validStarts));
    }
  }
  return parseSafeDate(plan?.startDate);
};

// Helper: derive latest contract end date among attached contracts
const getLatestContractEndDate = (attachedAccounts = []) => {
  if (!Array.isArray(attachedAccounts) || attachedAccounts.length === 0) return null;
  const validEnds = attachedAccounts
    .map((a) => {
      const s = parseSafeDate(a.startDate);
      if (!s) return null;
      const dur = Math.max(1, parseInt(a.durationDays || 30));
      return s.getTime() + dur * MS_PER_DAY;
    })
    .filter(Boolean);
  return validEnds.length > 0 ? new Date(Math.max(...validEnds)) : null;
};

// Detailed provider plan cycle & renewal status (derived from earliest subscriber start date)
export const getPlanExpiryInfo = (plan, attachedAccounts = null, now = new Date()) => {
  // Support legacy 2-arg call getPlanExpiryInfo(plan, now) where 2nd arg is Date
  if (attachedAccounts instanceof Date) {
    now = attachedAccounts;
    attachedAccounts = null;
  }

  const cycleDays = getPlanCycleDays(plan);
  const isArchived = Boolean(plan?.isArchived || plan?.status === 'archived');

  if (isArchived) {
    return {
      hasDates: false,
      startDate: null,
      expiryDate: null,
      durationDays: cycleDays,
      daysLeft: 0,
      status: 'expired',
      label: 'خطة مؤرشفة'
    };
  }

  const start = getEffectivePlanStartDate(plan, attachedAccounts);

  if (!plan || !start) {
    return {
      hasDates: false,
      startDate: null,
      expiryDate: null,
      durationDays: cycleDays,
      daysLeft: 999,
      status: 'active',
      label: Array.isArray(attachedAccounts) && attachedAccounts.length === 0 ? 'بانتظار تسكين مشتركين' : 'نشط'
    };
  }

  const cycleMs = cycleDays * MS_PER_DAY;
  const diffMs = now.getTime() - start.getTime();

  // Compute the current ongoing cycle's renewal date from earliest subscriber start
  const cyclesElapsed = diffMs > 0 ? Math.floor(diffMs / cycleMs) + 1 : 1;
  const nextRenewalTs = start.getTime() + cyclesElapsed * cycleMs;
  const daysLeft = Math.ceil((nextRenewalTs - now.getTime()) / MS_PER_DAY);
  const expiryDate = formatDateISO(new Date(nextRenewalTs));

  let status = 'active';
  let label = `الدورة ${cyclesElapsed} • تجديد خلال ${daysLeft}ي`;
  if (daysLeft <= 7) {
    status = 'warning';
    label = `تجديد خلال ${daysLeft} يوم`;
  }

  return {
    hasDates: true,
    startDate: formatDateISO(start),
    expiryDate,
    durationDays: cycleDays,
    daysLeft,
    status,
    label
  };
};

// Helper to safely get the real price/revenue of an account contract
export const getAccountRevenue = (acc) => {
  if (!acc) return 0;
  return parseFloat(acc.revenue ?? acc.price ?? acc.amount ?? 0);
};

// Helper to get total historical revenue of an account including renewalsHistory (additive)
export const getAccountAllTimeRevenue = (acc, onlyPaid = false) => {
  if (!acc) return 0;
  const currentPaid = acc.isPaid !== false;
  let total = (!onlyPaid || currentPaid) ? getAccountRevenue(acc) : 0;

  if (Array.isArray(acc.renewalsHistory) && acc.renewalsHistory.length > 0) {
    acc.renewalsHistory.forEach((r) => {
      if (!onlyPaid || r.isPaid !== false) {
        total += parseFloat(r.amountPaid ?? r.amount ?? 0);
      }
    });
  }
  return total;
};

// Helper to calculate pro-rated earned revenue up to `now` for Accrual P&L
export const getAccountEarnedRevenue = (acc, now = new Date()) => {
  if (!acc) return 0;
  let earned = 0;

  // Current contract period
  const rev = getAccountRevenue(acc);
  const duration = Math.max(1, parseInt(acc.durationDays || 30));
  const start = parseSafeDate(acc.startDate);
  if (!start) {
    earned += rev;
  } else {
    const elapsedDays = Math.max(0, (now.getTime() - start.getTime()) / MS_PER_DAY);
    const ratio = Math.min(1, elapsedDays / duration);
    earned += rev * ratio;
  }

  // Completed historical renewals are 100% earned
  if (Array.isArray(acc.renewalsHistory) && acc.renewalsHistory.length > 0) {
    acc.renewalsHistory.forEach((r) => {
      const rAmt = parseFloat(r.amountPaid ?? r.amount ?? 0);
      const rDur = Math.max(1, parseInt(r.durationDays || 30));
      const rStart = parseSafeDate(r.periodStartDate || r.renewedAt);
      if (!rStart) {
        earned += rAmt;
      } else {
        const elapsed = Math.max(0, (now.getTime() - rStart.getTime()) / MS_PER_DAY);
        earned += rAmt * Math.min(1, elapsed / rDur);
      }
    });
  }

  return Math.round(earned);
};

// Helper to get status of an account (optionally checking if its parent plan is expired)
export const getAccountStatus = (account, now = new Date()) => {
  if (!account || !account.startDate) return { status: 'unknown', label: 'غير محدد', daysLeft: 0 };
  const start = parseSafeDate(account.startDate);
  if (!start) return { status: 'unknown', label: 'غير محدد', daysLeft: 0 };

  const duration = parseInt(account.durationDays || 30);
  const end = new Date(start.getTime() + duration * MS_PER_DAY);
  const daysLeft = Math.ceil((end.getTime() - now.getTime()) / MS_PER_DAY);

  if (daysLeft < 0) return { status: 'expired', label: 'منتهي', daysLeft: 0 };
  if (daysLeft <= 3) return { status: 'warning', label: 'قارب على الانتهاء', daysLeft };
  return { status: 'active', label: 'نشط', daysLeft };
};

// Comprehensive plan provider cost analysis (Fixes cycleDays vs billingCycle mismatch!)
export const calculatePlanCostDetails = (plan, attachedAccounts = [], now = new Date()) => {
  if (!plan) {
    return {
      cycleType: 'monthly',
      cycleDays: 30,
      costPerCycle: 0,
      monthlyCost: 0,
      yearlyCost: 0,
      annualCost: 0,
      cyclesElapsed: 1,
      totalCostPaid: 0,
      accruedCostToDate: 0,
      nextRenewalDate: null,
      daysUntilRenewal: null,
      isAutoRenewing: true
    };
  }

  const cycleType = getPlanBillingCycle(plan);
  const cycleDays = getPlanCycleDays(plan);
  const cycleMs = cycleDays * MS_PER_DAY;
  const currentRate = getPlanCostAtDate(plan, now);

  const isArchived = Boolean(plan.isArchived || plan.status === 'archived');

  // If plan has zero subscribers placed on it yet, no cycles have started
  if (Array.isArray(attachedAccounts) && attachedAccounts.length === 0) {
    return {
      cycleType,
      cycleDays,
      costPerCycle: currentRate.costPerCycle,
      monthlyCost: currentRate.monthlyCost,
      yearlyCost: currentRate.yearlyCost,
      annualCost: currentRate.yearlyCost,
      cyclesElapsed: 0,
      totalCostPaid: 0,
      accruedCostToDate: 0,
      nextRenewalDate: null,
      daysUntilRenewal: null,
      isAutoRenewing: !isArchived
    };
  }

  // Derive start date strictly from earliest attached contract
  const planStart = getEffectivePlanStartDate(plan, attachedAccounts);

  // If archived, cap cost accrual at archivedAt OR latest attached contract end date (never accrue up to `now`!)
  let endCutoff = now;
  if (isArchived) {
    const latestEnd = getLatestContractEndDate(attachedAccounts);
    const archivedDate = parseSafeDate(plan.archivedAt);
    if (archivedDate && latestEnd) {
      endCutoff = archivedDate.getTime() < latestEnd.getTime() ? archivedDate : latestEnd;
    } else if (archivedDate) {
      endCutoff = archivedDate;
    } else if (latestEnd) {
      endCutoff = latestEnd;
    } else if (planStart) {
      endCutoff = new Date(planStart.getTime() + cycleMs);
    }
  }
  const effectiveNow = endCutoff.getTime() < now.getTime() ? endCutoff : now;

  let cyclesElapsed = 1;
  let nextRenewalDate = null;
  let daysUntilRenewal = null;
  let totalCostPaid = 0;
  let accruedCostToDate = 0;

  if (planStart) {
    const diffMs = effectiveNow.getTime() - planStart.getTime();
    if (diffMs > 0) {
      const fullCycles = Math.floor(diffMs / cycleMs);
      cyclesElapsed = fullCycles + 1;

      // Sum exact historical cost for each elapsed provider cycle (Cash Out)
      for (let i = 0; i < cyclesElapsed; i++) {
        const cycleDate = new Date(planStart.getTime() + i * cycleMs);
        const rate = getPlanCostAtDate(plan, cycleDate);
        totalCostPaid += rate.costPerCycle;

        // Accrued Cost: full cycles are 100% accrued; the ongoing final cycle is pro-rated by elapsed days
        if (i < fullCycles) {
          accruedCostToDate += rate.costPerCycle;
        } else {
          const remainderMs = diffMs - fullCycles * cycleMs;
          const fraction = Math.min(1, Math.max(0, remainderMs / cycleMs));
          accruedCostToDate += rate.costPerCycle * fraction;
        }
      }
    } else {
      cyclesElapsed = 1;
      totalCostPaid = currentRate.costPerCycle;
      accruedCostToDate = 0;
    }

    const nextTs = planStart.getTime() + cyclesElapsed * cycleMs;
    nextRenewalDate = formatDateISO(new Date(nextTs));
    daysUntilRenewal = Math.ceil((nextTs - now.getTime()) / MS_PER_DAY);
  } else {
    totalCostPaid = currentRate.costPerCycle;
    accruedCostToDate = currentRate.costPerCycle;
  }

  return {
    cycleType,
    cycleDays,
    costPerCycle: currentRate.costPerCycle,
    monthlyCost: currentRate.monthlyCost,
    yearlyCost: currentRate.yearlyCost,
    annualCost: currentRate.yearlyCost,
    cyclesElapsed,
    totalCostPaid: Math.round(totalCostPaid),
    accruedCostToDate: Math.round(accruedCostToDate),
    nextRenewalDate,
    daysUntilRenewal,
    isAutoRenewing: !isArchived
  };
};

// Calculate dynamic coverage of a plan based on its attached subscribers' open terms
export const calculateDynamicPlanCoverage = (plan, attachedAccounts = [], now = new Date()) => {
  if (!plan) {
    return {
      isYearly: false,
      cycleDays: 30,
      activeCyclesNeeded: 1,
      dynamicCommitmentCost: 0,
      currentCycleCost: 0,
      activeRevenue: 0,
      totalRevenue: 0,
      earliestStart: null,
      latestEnd: null,
      exceedsBaseCycle: false,
      extraCyclesNeeded: 0,
      activeProfit: 0,
      activeMargin: 0
    };
  }

  const cycleType = getPlanBillingCycle(plan);
  const isYearly = cycleType === 'yearly';
  const cycleDays = getPlanCycleDays(plan);
  const cycleMs = cycleDays * MS_PER_DAY;
  const isArchived = Boolean(plan.isArchived || plan.status === 'archived');

  const planStart = getEffectivePlanStartDate(plan, attachedAccounts) || now;

  let activeRevenue = 0;
  let totalRevenue = 0;
  let latestActiveEnd = null;
  let earliestActiveStart = null;
  let earliestSubStart = null;

  attachedAccounts.forEach((acc) => {
    const rev = getAccountRevenue(acc);
    totalRevenue += getAccountAllTimeRevenue(acc, false);

    const start = parseSafeDate(acc.startDate) || now;
    const end = new Date(start.getTime() + parseInt(acc.durationDays || 30) * MS_PER_DAY);

    if (!earliestSubStart || start < earliestSubStart) earliestSubStart = start;

    if (end >= now) {
      activeRevenue += rev;
      if (!earliestActiveStart || start < earliestActiveStart) earliestActiveStart = start;
      if (!latestActiveEnd || end > latestActiveEnd) latestActiveEnd = end;
    }
  });

  if (isArchived || !latestActiveEnd) {
    // Archived or no active contracts: no future commitment beyond already-paid cycles
    const costDetails = calculatePlanCostDetails(plan, attachedAccounts, now);
    return {
      isYearly,
      cycleDays,
      planStart: formatDateISO(planStart),
      earliestSubStart: earliestSubStart ? formatDateISO(earliestSubStart) : null,
      latestEnd: latestActiveEnd ? formatDateISO(latestActiveEnd) : null,
      totalDaysNeeded: cycleDays,
      activeCyclesNeeded: costDetails.cyclesElapsed,
      exceedsBaseCycle: false,
      extraCyclesNeeded: 0,
      currentCycleCost: costDetails.costPerCycle,
      dynamicCommitmentCost: costDetails.totalCostPaid,
      activeRevenue: Math.round(activeRevenue),
      totalRevenue: Math.round(totalRevenue),
      activeProfit: Math.round(activeRevenue - costDetails.totalCostPaid),
      activeMargin: activeRevenue > 0 ? Math.round(((activeRevenue - costDetails.totalCostPaid) / activeRevenue) * 100) : 0
    };
  }

  // Span of ACTIVE subscribers ONLY (prevents charging historical expired months against active-only revenue)
  const activeSpanStart = earliestActiveStart || planStart;
  const totalDaysNeeded = Math.max(
    cycleDays,
    Math.ceil((latestActiveEnd.getTime() - activeSpanStart.getTime()) / MS_PER_DAY)
  );
  const activeCyclesNeeded = Math.max(1, Math.ceil(totalDaysNeeded / cycleDays));
  const exceedsBaseCycle = activeCyclesNeeded > 1;
  const extraCyclesNeeded = Math.max(0, activeCyclesNeeded - 1);

  let dynamicCommitmentCost = 0;
  let currentCycleCost = 0;

  for (let i = 0; i < activeCyclesNeeded; i++) {
    const cycleDate = new Date(activeSpanStart.getTime() + i * cycleMs);
    const rate = getPlanCostAtDate(plan, cycleDate);
    dynamicCommitmentCost += rate.costPerCycle;
    if (i === 0) currentCycleCost = rate.costPerCycle;
  }

  return {
    isYearly,
    cycleDays,
    planStart: formatDateISO(planStart),
    earliestSubStart: earliestSubStart ? formatDateISO(earliestSubStart) : null,
    latestEnd: latestActiveEnd ? formatDateISO(latestActiveEnd) : null,
    totalDaysNeeded,
    activeCyclesNeeded,
    exceedsBaseCycle,
    extraCyclesNeeded,
    currentCycleCost: Math.round(currentCycleCost),
    dynamicCommitmentCost: Math.round(dynamicCommitmentCost),
    activeRevenue: Math.round(activeRevenue),
    totalRevenue: Math.round(totalRevenue),
    activeProfit: Math.round(activeRevenue - dynamicCommitmentCost),
    activeMargin: activeRevenue > 0 ? Math.round(((activeRevenue - dynamicCommitmentCost) / activeRevenue) * 100) : 0
  };
};

// ============================================================================
// SINGLE SOURCE OF TRUTH: Unified Portfolio & Platform Financial Engine
// Used by BOTH DashboardView & ServicesView so numbers are 100% identical!
// ============================================================================
export const calculatePortfolioFinancials = (
  accounts = [],
  plans = [],
  platforms = [],
  mode = 'active',           // 'active' | 'cumulative'
  accountingBasis = 'cash'   // 'cash' | 'accrual' | 'projected'
) => {
  const now = new Date();

  // Map plans by ID for O(1) lookup
  const planById = new Map();
  plans.forEach((p) => { if (p?.id) planById.set(p.id, p); });

  // Group accounts by planId
  const accountsByPlanId = new Map();
  accounts.forEach((acc) => {
    const pid = acc.servicePlanId || '__orphan__';
    if (!accountsByPlanId.has(pid)) accountsByPlanId.set(pid, []);
    accountsByPlanId.get(pid).push(acc);
  });

  // Global seat & account counters
  let totalSeats = 0;
  let activeSeats = 0;
  let warningSeats = 0;
  let expiredSeats = 0;
  let activeSubsCount = 0;
  let warningSubsCount = 0;
  let expiredSubsCount = 0;

  const allCustomerIds = new Set();
  const activeCustomerIds = new Set();
  const expiringSoonAccounts = [];

  accounts.forEach((acc) => {
    const seats = parseInt(acc.seatsCount) || 1;
    const custId = acc.customerId || acc.customerName || 'unknown';
    allCustomerIds.add(custId);
    totalSeats += seats;

    const st = getAccountStatus(acc, now);
    if (st.status === 'expired') {
      expiredSeats += seats;
      expiredSubsCount++;
    } else if (st.status === 'warning') {
      warningSeats += seats;
      warningSubsCount++;
      activeSeats += seats;
      activeSubsCount++;
      activeCustomerIds.add(custId);
      expiringSoonAccounts.push({ ...acc, ...st, seats });
    } else {
      activeSeats += seats;
      activeSubsCount++;
      activeCustomerIds.add(custId);
      if (st.daysLeft <= 7) {
        expiringSoonAccounts.push({ ...acc, ...st, seats });
      }
    }
  });

  // Determine which plans & accounts belong to the selected scope (`active` vs `cumulative`)
  // KEY FIX: In `cumulative` mode, INCLUDE archived plans so their costs match their revenues!
  // In `active` mode, include only non-archived plans and non-expired contracts belonging to them.
  const scopedPlans = mode === 'active'
    ? plans.filter((p) => !p.isArchived && p.status !== 'archived')
    : plans;

  const scopedPlanIds = new Set(scopedPlans.map((p) => p.id));

  const scopedAccounts = mode === 'active'
    ? accounts.filter((acc) => {
        const st = getAccountStatus(acc, now);
        if (st.status === 'expired') return false;
        // If linked to a plan that is archived, exclude from active scope so revenue & cost stay symmetrical
        const parentPlan = planById.get(acc.servicePlanId);
        if (parentPlan && (parentPlan.isArchived || parentPlan.status === 'archived')) return false;
        return true;
      })
    : accounts;

  let displayedSeatsCount = 0;
  scopedAccounts.forEach((a) => {
    displayedSeatsCount += parseInt(a.seatsCount) || 1;
  });

  // Aggregate by Platform
  const platMap = {};
  const ensurePlat = (platInfo) => {
    const pName = platInfo.name || 'أخرى';
    if (!platMap[pName]) {
      platMap[pName] = {
        name: pName,
        color: platInfo.color || '#6366f1',
        // Cash Flow metrics
        cashIn: 0,
        cashOut: 0,
        // Accrual P&L metrics
        earnedRevenue: 0,
        accruedCost: 0,
        // Projected Cycle metrics
        projectedRevenue: 0,
        projectedCost: 0,
        // Selected basis display fields (populated below)
        revenue: 0,
        cost: 0,
        netProfit: 0,
        profitMargin: 0,
        // Seat & customer counters
        totalSeats: 0,
        activeSeats: 0,
        totalAccounts: 0,
        activeAccounts: 0,
        plansCount: 0,
        overbookedPlans: 0,
        customerIds: new Set()
      };
    }
    return platMap[pName];
  };

  // 1. Accumulate Provider Costs per Plan
  scopedPlans.forEach((plan) => {
    const platInfo = resolvePlatformInfo(plan, platforms);
    const bucket = ensurePlat(platInfo);
    const attached = accountsByPlanId.get(plan.id) || [];

    const activeAttachedSeats = attached
      .filter((a) => getAccountStatus(a, now).status !== 'expired')
      .reduce((sum, a) => sum + (parseInt(a.seatsCount) || 1), 0);

    // In 'active' mode, skip empty or completely expired plans so active profit reflects live accounts only
    if (mode === 'active' && activeAttachedSeats === 0) {
      return;
    }
    // Skip empty template plans with 0 subscribers in all modes
    if (attached.length === 0) {
      return;
    }

    const costDetails = calculatePlanCostDetails(plan, attached, now);
    const coverage = calculateDynamicPlanCoverage(plan, attached, now);

    // Cash Out: In cumulative mode, all elapsed provider cycles; in active mode, elapsed cycles of active plans
    const planCashOut = costDetails.totalCostPaid;
    const planAccruedCost = costDetails.accruedCostToDate;
    const planProjectedCost = mode === 'active'
      ? coverage.dynamicCommitmentCost
      : Math.max(costDetails.totalCostPaid, coverage.dynamicCommitmentCost);

    bucket.cashOut += planCashOut;
    bucket.accruedCost += planAccruedCost;
    bucket.projectedCost += planProjectedCost;
    bucket.plansCount++;

    if (plan.maxMembers && activeAttachedSeats > parseInt(plan.maxMembers)) {
      bucket.overbookedPlans++;
    }
  });

  // 2. Accumulate Client Revenues per Account
  scopedAccounts.forEach((acc) => {
    const plan = planById.get(acc.servicePlanId);
    const platInfo = resolvePlatformInfo(plan, platforms);
    const bucket = ensurePlat(platInfo);

    const seats = parseInt(acc.seatsCount) || 1;
    const custId = acc.customerId || acc.customerName || 'unknown';
    const st = getAccountStatus(acc, now);

    const revCash = mode === 'active'
      ? (acc.isPaid !== false ? getAccountRevenue(acc) : 0)
      : getAccountAllTimeRevenue(acc, true);

    const revEarned = mode === 'active'
      ? (() => {
          const rev = getAccountRevenue(acc);
          const dur = Math.max(1, parseInt(acc.durationDays || 30));
          const start = parseSafeDate(acc.startDate);
          if (!start) return rev;
          const elapsed = Math.max(0, (now.getTime() - start.getTime()) / MS_PER_DAY);
          return Math.round(rev * Math.min(1, elapsed / dur));
        })()
      : getAccountEarnedRevenue(acc, now);

    const revProjected = mode === 'active'
      ? getAccountRevenue(acc)
      : getAccountAllTimeRevenue(acc, false);

    bucket.cashIn += revCash;
    bucket.earnedRevenue += revEarned;
    bucket.projectedRevenue += revProjected;

    bucket.totalSeats += seats;
    bucket.totalAccounts++;
    bucket.customerIds.add(custId);

    if (st.status !== 'expired') {
      bucket.activeSeats += seats;
      bucket.activeAccounts++;
    }
  });

  // 3. Finalize Platform & Portfolio Totals
  let totalCashIn = 0;
  let totalCashOut = 0;
  let totalEarnedRev = 0;
  let totalAccruedCost = 0;
  let totalProjectedRev = 0;
  let totalProjectedCost = 0;

  const platformFinancials = Object.values(platMap)
    .map((p) => {
      totalCashIn += p.cashIn;
      totalCashOut += p.cashOut;
      totalEarnedRev += p.earnedRevenue;
      totalAccruedCost += p.accruedCost;
      totalProjectedRev += p.projectedRevenue;
      totalProjectedCost += p.projectedCost;

      let rev = p.cashIn;
      let cost = p.cashOut;
      if (accountingBasis === 'accrual') {
        rev = p.earnedRevenue;
        cost = p.accruedCost;
      } else if (accountingBasis === 'projected') {
        rev = p.projectedRevenue;
        cost = p.projectedCost;
      }

      const netProfit = rev - cost;
      const profitMargin = rev > 0 ? Math.round((netProfit / rev) * 100) : 0;

      return {
        ...p,
        revenue: Math.round(rev),
        cost: Math.round(cost),
        netProfit: Math.round(netProfit),
        profitMargin,
        uniqueCustomersCount: p.customerIds ? p.customerIds.size : 0
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // Correctly pick Most Profitable Platform by NET PROFIT (not revenue!)
  const topProfitablePlatform = [...platformFinancials]
    .sort((a, b) => b.netProfit - a.netProfit)[0] || null;

  const cashFlow = {
    cashIn: Math.round(totalCashIn),
    cashOut: Math.round(totalCashOut),
    netCashFlow: Math.round(totalCashIn - totalCashOut),
    margin: totalCashIn > 0 ? Math.round(((totalCashIn - totalCashOut) / totalCashIn) * 100) : 0
  };

  const accrual = {
    earnedRevenue: Math.round(totalEarnedRev),
    accruedCost: Math.round(totalAccruedCost),
    netAccruedProfit: Math.round(totalEarnedRev - totalAccruedCost),
    margin: totalEarnedRev > 0 ? Math.round(((totalEarnedRev - totalAccruedCost) / totalEarnedRev) * 100) : 0
  };

  const projected = {
    totalContractValue: Math.round(totalProjectedRev),
    totalCommittedCost: Math.round(totalProjectedCost),
    netProjectedProfit: Math.round(totalProjectedRev - totalProjectedCost),
    margin: totalProjectedRev > 0 ? Math.round(((totalProjectedRev - totalProjectedCost) / totalProjectedRev) * 100) : 0
  };

  // Active basis headline numbers
  let totalRevenue = cashFlow.cashIn;
  let totalCost = cashFlow.cashOut;
  let netProfit = cashFlow.netCashFlow;
  let profitMargin = cashFlow.margin;

  if (accountingBasis === 'accrual') {
    totalRevenue = accrual.earnedRevenue;
    totalCost = accrual.accruedCost;
    netProfit = accrual.netAccruedProfit;
    profitMargin = accrual.margin;
  } else if (accountingBasis === 'projected') {
    totalRevenue = projected.totalContractValue;
    totalCost = projected.totalCommittedCost;
    netProfit = projected.netProjectedProfit;
    profitMargin = projected.margin;
  }

  const activePlansWithExpiry = plans
    .filter((p) => !p.isArchived && p.status !== 'archived')
    .map((p) => ({
      ...p,
      expiryInfo: getPlanExpiryInfo(p, accountsByPlanId.get(p.id) || [], now)
    }))
    .sort((a, b) => (a.expiryInfo.daysLeft ?? 999) - (b.expiryInfo.daysLeft ?? 999));

  const recentAccounts = [...accounts]
    .sort((a, b) => new Date(b.startDate || 0) - new Date(a.startDate || 0))
    .slice(0, 10);

  return {
    mode,
    accountingBasis,
    totalRevenue,
    totalCost,
    netProfit,
    profitMargin,
    cashFlow,
    accrual,
    projected,
    totalSeats,
    activeSeats,
    warningSeats,
    expiredSeats,
    activeSubsCount,
    warningSubsCount,
    expiredSubsCount,
    uniqueCustomersCount: allCustomerIds.size,
    uniqueActiveCustomersCount: activeCustomerIds.size,
    displayedSeatsCount,
    displayedAccountsCount: scopedAccounts.length,
    platformFinancials,
    topProfitablePlatform,
    recentAccounts,
    expiringSoonAccounts: expiringSoonAccounts.slice(0, 8),
    activePlansWithExpiry,
    scopedPlanIds
  };
};
