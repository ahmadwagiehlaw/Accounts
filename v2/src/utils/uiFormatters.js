import { getPlanCycleDays, getEffectivePlanStartDate, resolvePlatformInfo } from '../services/financials';

// ============================================================================
// SubMaster — Presentation, Export, WhatsApp Templates & 30-Day Horizon Helpers
// 100% Read-Only over financial formulas; Additive-only helpers.
// ============================================================================

export const DEFAULT_WHATSAPP_TEMPLATES = {
  welcome: 'مرحباً {العميل}، تم تفعيل اشتراكك في {المنصة}. صالح حتى {تاريخ_الانتهاء}.',
  reminder: 'مرحباً {العميل}، تذكير بقرب انتهاء اشتراكك في {المنصة} بتاريخ {تاريخ_الانتهاء}. قيمة التجديد: {المبلغ} ج.م.',
  payment: 'مرحباً {العميل}، تذكير بسداد مبلغ {المبلغ} ج.م المستحق لاشتراك {المنصة}.'
};

export const isLatinStart = (text = '') => /^[A-Za-z0-9@]/.test((text || '').trim());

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

export const computeAccountEndDate = (startDate, durationDays = 30) => {
  if (!startDate) return '—';
  const d = new Date(startDate);
  if (isNaN(d.getTime())) return '—';
  d.setDate(d.getDate() + Math.max(1, parseInt(durationDays || 30)));
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

/**
 * Formats 1-click subscriber access credentials
 */
export const formatCredentialsSummary = ({ platformName, planName, email, password, endDate }) => {
  const lines = [
    `الخدمة: ${platformName || planName || 'الاشتراك'}`,
    email ? `الحساب: ${email}` : null,
    password ? `كلمة المرور: ${password}` : null,
    endDate && endDate !== '—' ? `صالح حتى: ${endDate}` : null
  ].filter(Boolean);
  return lines.join('\n');
};

/**
 * Formats a concise text receipt for full or partial payment
 */
export const formatPaymentReceipt = ({ customerName, serviceName, totalAmount, paidAmount, startDate, endDate, paidAt }) => {
  const total = Number(totalAmount) || 0;
  const paid = paidAmount !== undefined && paidAmount !== '' ? Number(paidAmount) : total;
  const remaining = Math.max(0, total - paid);

  const lines = [
    `إيصال اشتراك — ${serviceName || 'خدمة'}`,
    customerName ? `العميل: ${customerName}` : null,
    `القيمة: ${total.toLocaleString()} ج.م`,
    paid < total ? `المدفوع: ${paid.toLocaleString()} ج.م (متبقي ${remaining.toLocaleString()} ج.م)` : `الحالة: مسدد بالكامل (${paid.toLocaleString()} ج.م)`,
    paidAt ? `تاريخ التحصيل: ${paidAt}` : null,
    startDate && endDate ? `الفترة: ${startDate} إلى ${endDate}` : null
  ].filter(Boolean);

  return lines.join('\n');
};

/**
 * Compiles a WhatsApp deep link using customizable templates & variables
 */
export const buildWhatsAppLink = ({
  phone,
  template = DEFAULT_WHATSAPP_TEMPLATES.reminder,
  customerName = '',
  platformName = '',
  endDate = '',
  amount = 0
}) => {
  if (!phone) return null;
  const cleanPhone = String(phone).replace(/[^0-9]/g, '');
  if (!cleanPhone) return null;

  const filled = (template || '')
    .replace(/\{العميل\}/g, customerName || 'عزيزنا العميل')
    .replace(/\{المنصة\}/g, platformName || 'الاشتراك')
    .replace(/\{تاريخ_الانتهاء\}/g, endDate || '—')
    .replace(/\{المبلغ\}/g, Number(amount || 0).toLocaleString());

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(filled)}`;
};

/**
 * Exports UTF-8 BOM CSV compatible with Arabic Microsoft Excel
 */
export const exportExcelCSV = (filename, headers = [], rows = []) => {
  const escapeCell = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(','))
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

const ARABIC_SHORT_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

const MS_DAY = 86400000;

export const buildMonthlyFinancialSeries = (accounts = [], plans = [], monthsCount = 12) => {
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
        bucket.revenue += (rev / dur) * Math.min(dur, overlapDays);
        bucket.activeSeats += parseInt(acc.seatsCount) || 1;
      }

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

/**
 * Calculates the 30-Day Operational & Cash Horizon:
 * 1. Subscriber contracts expiring in the next 30 days (+ expected renewal cash-in)
 * 2. Provider plans renewing in the next 30 days (+ required provider cash-out)
 */
export const calculate30DayHorizon = (accounts = [], plans = [], platforms = [], customers = []) => {
  const now = new Date();
  const nowMs = now.getTime();

  const planById = new Map();
  plans.forEach((p) => { if (p?.id) planById.set(p.id, p); });

  const custById = new Map();
  customers.forEach((c) => { if (c?.id) custById.set(c.id, c); });

  const accByPlan = new Map();
  accounts.forEach((a) => {
    const pid = a.servicePlanId || '__none__';
    if (!accByPlan.has(pid)) accByPlan.set(pid, []);
    accByPlan.get(pid).push(a);
  });

  // 1. Expiring Subscriber Contracts within 0..30 days
  const expiringContracts = [];
  let expectedInflow30d = 0;
  let expectedInflow7d = 0;
  let unpaidReceivables = 0;

  accounts.forEach((acc) => {
    if (!acc?.startDate) return;
    const s = new Date(acc.startDate);
    if (isNaN(s.getTime())) return;
    const dur = Math.max(1, parseInt(acc.durationDays || 30));
    const endMs = s.getTime() + dur * MS_DAY;
    const daysLeft = Math.ceil((endMs - nowMs) / MS_DAY);
    const amount = parseFloat(acc.price ?? acc.revenue ?? 0);

    // Track unpaid or partially paid balance on active contracts
    if (daysLeft >= 0) {
      if (acc.isPaid === false) {
        const paidPart = parseFloat(acc.paidAmount || 0);
        unpaidReceivables += Math.max(0, amount - paidPart);
      } else if (acc.paidAmount !== undefined && acc.paidAmount !== '' && Number(acc.paidAmount) < amount) {
        unpaidReceivables += Math.max(0, amount - Number(acc.paidAmount));
      }
    }

    if (daysLeft >= 0 && daysLeft <= 30) {
      const plan = planById.get(acc.servicePlanId);
      const cust = custById.get(acc.customerId);
      const plat = resolvePlatformInfo(plan, platforms);
      const endDate = computeAccountEndDate(acc.startDate, dur);

      expectedInflow30d += amount;
      if (daysLeft <= 7) expectedInflow7d += amount;

      expiringContracts.push({
        acc,
        plan,
        cust,
        plat,
        daysLeft,
        endDate,
        amount,
        seats: parseInt(acc.seatsCount) || 1
      });
    }
  });

  expiringContracts.sort((a, b) => a.daysLeft - b.daysLeft);

  // 2. Provider Plan Renewals due within 0..30 days
  const providerRenewals = [];
  let providerOutflow30d = 0;

  plans.forEach((plan) => {
    if (plan.isArchived || plan.status === 'archived') return;
    const attached = accByPlan.get(plan.id) || [];
    const activeAttached = attached.filter((a) => {
      const s = new Date(a.startDate);
      if (isNaN(s.getTime())) return false;
      return (s.getTime() + Math.max(1, parseInt(a.durationDays || 30)) * MS_DAY) >= nowMs;
    });

    if (activeAttached.length === 0) return;

    const start = getEffectivePlanStartDate(plan, attached);
    if (!start) return;

    const cycleDays = getPlanCycleDays(plan);
    const cycleMs = cycleDays * MS_DAY;
    const diffMs = nowMs - start.getTime();
    const cyclesElapsed = diffMs > 0 ? Math.floor(diffMs / cycleMs) + 1 : 1;
    const nextRenewalMs = start.getTime() + cyclesElapsed * cycleMs;
    const daysLeft = Math.ceil((nextRenewalMs - nowMs) / MS_DAY);

    if (daysLeft >= 0 && daysLeft <= 30) {
      const isYearly = cycleDays >= 360;
      const rawYearly = parseFloat(plan.yearlyCost || 0);
      const rawMonthly = parseFloat(plan.monthlyCost || plan.cost || 0);
      const dueCost = isYearly
        ? (rawYearly > 0 ? rawYearly : rawMonthly * 12)
        : (rawMonthly > 0 ? rawMonthly : Math.round(rawYearly / 12));

      if (dueCost > 0) {
        const plat = resolvePlatformInfo(plan, platforms);
        const dueDate = new Date(nextRenewalMs).toISOString().split('T')[0];
        providerOutflow30d += dueCost;
        providerRenewals.push({
          plan,
          plat,
          daysLeft,
          dueDate,
          dueCost,
          cycleLabel: isYearly ? 'سنوي' : 'شهري',
          activeSeats: activeAttached.reduce((s, a) => s + (parseInt(a.seatsCount) || 1), 0)
        });
      }
    }
  });

  providerRenewals.sort((a, b) => a.daysLeft - b.daysLeft);

  return {
    expiringContracts,
    providerRenewals,
    expectedInflow30d: Math.round(expectedInflow30d),
    expectedInflow7d: Math.round(expectedInflow7d),
    providerOutflow30d: Math.round(providerOutflow30d),
    unpaidReceivables: Math.round(unpaidReceivables),
    net30dHorizon: Math.round(expectedInflow30d - providerOutflow30d)
  };
};
