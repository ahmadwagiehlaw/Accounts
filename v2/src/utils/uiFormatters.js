// ============================================================================
// SubMaster V2 ULTRA — Pure Presentation & UI Formatting Utilities
// Read-only visual helpers (Zero mutations to financials.js or Firestore data)
// ============================================================================

/**
 * Grammatically accurate Arabic pluralization for day counts:
 * 0 -> 'اليوم' | 1 -> 'يوم واحد' | 2 -> 'يومان' | 3..10 -> 'X أيام' | 11..99 -> 'X يوماً'
 */
export const formatArabicDays = (rawDays) => {
  const n = Math.max(0, Math.round(Number(rawDays) || 0));
  if (n === 0) return 'اليوم';
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومان';
  const mod100 = n % 100;
  if (mod100 >= 3 && mod100 <= 10) return `${n} أيام`;
  if (mod100 >= 11 && mod100 <= 99) return `${n} يوماً`;
  return `${n} يوم`;
};

/**
 * Largest Remainder Method (Hamilton's Method)
 * Guarantees rounded integer percentages strictly sum to 100% (never 99% or 101%).
 */
export const computeLargestRemainderPercentages = (values = []) => {
  if (!Array.isArray(values) || values.length === 0) return [];
  const clean = values.map((v) => Math.max(0, Number(v) || 0));
  const total = clean.reduce((sum, v) => sum + v, 0);
  if (total <= 0) return clean.map(() => 0);

  const exact = clean.map((v) => (v / total) * 100);
  const floored = exact.map((val) => Math.floor(val));
  let remainderToDistribute = 100 - floored.reduce((sum, v) => sum + v, 0);

  const indicesByRemainder = exact
    .map((val, idx) => ({ idx, rem: val - floored[idx], val }))
    .sort((a, b) => (b.rem !== a.rem ? b.rem - a.rem : b.val - a.val));

  for (let i = 0; i < indicesByRemainder.length && remainderToDistribute > 0; i++) {
    floored[indicesByRemainder[i].idx] += 1;
    remainderToDistribute -= 1;
  }

  return floored;
};

const ARABIC_SHORT_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

const MS_DAY = 86400000;

/**
 * Builds a lightweight 6-month visual trend series from existing accounts & plans
 * for the interactive SVG chart and KPI sparklines (read-only).
 */
export const buildMonthlyFinancialSeries = (accounts = [], plans = [], monthsCount = 6) => {
  const now = new Date();
  const buckets = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const start = new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
    buckets.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: ARABIC_SHORT_MONTHS[d.getMonth()],
      year: d.getFullYear(),
      start,
      end,
      revenue: 0,
      cost: 0,
      netProfit: 0,
      activeSeats: 0
    });
  }

  // Group accounts by planId to derive earliest start per plan
  const accByPlan = new Map();
  accounts.forEach((acc) => {
    const pid = acc.servicePlanId || '__none__';
    if (!accByPlan.has(pid)) accByPlan.set(pid, []);
    accByPlan.get(pid).push(acc);
  });

  buckets.forEach((bucket) => {
    const bStartMs = bucket.start.getTime();
    const bEndMs = bucket.end.getTime();
    const daysInMonth = Math.max(28, Math.round((bEndMs - bStartMs) / MS_DAY));

    // 1. Pro-rated earned/active revenue & active seats during this month
    accounts.forEach((acc) => {
      if (!acc?.startDate) return;
      const s = new Date(acc.startDate);
      if (isNaN(s.getTime())) return;
      const dur = Math.max(1, parseInt(acc.durationDays || 30));
      const eMs = s.getTime() + dur * MS_DAY;
      const sMs = s.getTime();

      const overlapStart = Math.max(bStartMs, sMs);
      const overlapEnd = Math.min(bEndMs, eMs);
      if (overlapEnd > overlapStart) {
        const overlapDays = (overlapEnd - overlapStart) / MS_DAY;
        const rev = parseFloat(acc.revenue ?? acc.price ?? 0);
        const dailyRev = rev / dur;
        bucket.revenue += dailyRev * Math.min(dur, overlapDays);
        bucket.activeSeats += parseInt(acc.seatsCount) || 1;
      }

      // Include historical renewals if present
      if (Array.isArray(acc.renewalsHistory)) {
        acc.renewalsHistory.forEach((r) => {
          const rs = new Date(r.periodStartDate || r.renewedAt);
          if (isNaN(rs.getTime())) return;
          const rDur = Math.max(1, parseInt(r.durationDays || 30));
          const reMs = rs.getTime() + rDur * MS_DAY;
          const ovS = Math.max(bStartMs, rs.getTime());
          const ovE = Math.min(bEndMs, reMs);
          if (ovE > ovS) {
            const rAmt = parseFloat(r.amountPaid ?? r.amount ?? 0);
            bucket.revenue += (rAmt / rDur) * ((ovE - ovS) / MS_DAY);
          }
        });
      }
    });

    // 2. Monthly equivalent provider cost for plans active in this month
    plans.forEach((plan) => {
      const attached = accByPlan.get(plan.id) || [];
      if (attached.length === 0) return;

      const starts = attached
        .map((a) => new Date(a.startDate).getTime())
        .filter((t) => !isNaN(t));
      if (starts.length === 0) return;
      const planStartMs = Math.min(...starts);

      const isArchived = Boolean(plan.isArchived || plan.status === 'archived');
      let planEndMs = Infinity;
      if (isArchived) {
        const ends = attached
          .map((a) => {
            const st = new Date(a.startDate).getTime();
            return isNaN(st) ? null : st + Math.max(1, parseInt(a.durationDays || 30)) * MS_DAY;
          })
          .filter(Boolean);
        if (ends.length > 0) planEndMs = Math.max(...ends);
      }

      const ovStart = Math.max(bStartMs, planStartMs);
      const ovEnd = Math.min(bEndMs, planEndMs);
      if (ovEnd > ovStart) {
        const overlapRatio = Math.min(1, (ovEnd - ovStart) / (daysInMonth * MS_DAY));
        const isYearly = plan.billingCycle === 'yearly' || parseInt(plan.renewalDays || 0) >= 360;
        const rawYearly = parseFloat(plan.yearlyCost || 0);
        const rawMonthly = parseFloat(plan.monthlyCost || plan.cost || 0);
        const monthlyRate = isYearly
          ? (rawYearly > 0 ? rawYearly / 12 : rawMonthly)
          : (rawMonthly > 0 ? rawMonthly : rawYearly / 12);
        bucket.cost += monthlyRate * overlapRatio;
      }
    });

    bucket.revenue = Math.round(bucket.revenue);
    bucket.cost = Math.round(bucket.cost);
    bucket.netProfit = bucket.revenue - bucket.cost;
  });

  return buckets;
};
