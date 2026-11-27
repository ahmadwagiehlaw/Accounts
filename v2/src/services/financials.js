// Presets for subscription duration
export const DURATION_PRESETS = [
  { id: 'monthly', label: 'شهري', days: 30, desc: 'شهر واحد' },
  { id: 'quarterly', label: 'ربع سنوي', days: 90, desc: '3 شهور' },
  { id: 'semiAnnual', label: 'نصف سنوي', days: 180, desc: '6 شهور' },
  { id: 'yearly', label: 'سنوي', days: 365, desc: 'سنة كاملة' },
  { id: 'custom', label: 'مخصص', days: null, desc: 'تحديد الأيام يدوياً' }
];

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

// Helper to look up effective plan cost at a given historical or future date (Price Evolution Engine)
export const getPlanCostAtDate = (plan, targetDate = new Date()) => {
  if (!plan) return { yearlyCost: 0, monthlyCost: 0, costPerCycle: 0 };

  const targetTs = new Date(targetDate).getTime();
  const defaultYearly = parseFloat(plan.yearlyCost || (plan.monthlyCost ? plan.monthlyCost * 12 : (plan.cost || plan.registrationCost || 0)));
  const defaultMonthly = parseFloat(plan.monthlyCost || (defaultYearly > 0 ? Math.round(defaultYearly / 12) : 0));
  const isYearly = plan.billingCycle === 'yearly' || parseInt(plan.renewalDays) >= 360;

  if (Array.isArray(plan.costHistory) && plan.costHistory.length > 0) {
    // Sort ascending by date
    const sorted = [...plan.costHistory].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    let matched = null;
    for (const entry of sorted) {
      if (new Date(entry.date).getTime() <= targetTs) {
        matched = entry;
      }
    }
    if (matched) {
      const y = parseFloat(matched.yearlyCost || (matched.monthlyCost ? matched.monthlyCost * 12 : matched.cost || 0));
      const m = parseFloat(matched.monthlyCost || (y > 0 ? Math.round(y / 12) : 0));
      return {
        yearlyCost: y,
        monthlyCost: m,
        costPerCycle: isYearly ? y : m
      };
    }
  }

  return {
    yearlyCost: defaultYearly,
    monthlyCost: defaultMonthly,
    costPerCycle: isYearly ? defaultYearly : defaultMonthly
  };
};

// Helper to safely get the true cost of any plan that the user paid
export const getPlanCost = (plan) => {
  if (!plan) return 0;
  
  // If yearly plan, return the yearly cost paid
  if (plan.billingCycle === 'yearly') {
    if (plan.yearlyCost && parseFloat(plan.yearlyCost) > 0) return parseFloat(plan.yearlyCost);
    if (plan.registrationCost && parseFloat(plan.registrationCost) > 0) return parseFloat(plan.registrationCost);
    if (plan.cost && parseFloat(plan.cost) > 0) return parseFloat(plan.cost);
    if (plan.monthlyCost && parseFloat(plan.monthlyCost) > 0) return parseFloat(plan.monthlyCost) * 12;
  }

  // If monthly plan, return the monthly cost! NEVER multiply by 12 unless yearly
  if (plan.billingCycle === 'monthly') {
    if (plan.monthlyCost && parseFloat(plan.monthlyCost) > 0) return parseFloat(plan.monthlyCost);
    if (plan.cost && parseFloat(plan.cost) > 0) return parseFloat(plan.cost);
    if (plan.registrationCost && parseFloat(plan.registrationCost) > 0) return parseFloat(plan.registrationCost);
    if (plan.yearlyCost && parseFloat(plan.yearlyCost) > 0) return Math.round(parseFloat(plan.yearlyCost) / 12);
  }

  // General fallback
  if (plan.yearlyCost && parseFloat(plan.yearlyCost) > 0) return parseFloat(plan.yearlyCost);
  if (plan.monthlyCost && parseFloat(plan.monthlyCost) > 0) return parseFloat(plan.monthlyCost);
  if (plan.cost && parseFloat(plan.cost) > 0) return parseFloat(plan.cost);
  if (plan.registrationCost && parseFloat(plan.registrationCost) > 0) return parseFloat(plan.registrationCost);
  return 0;
};

// Helper to get detailed provider plan expiration & renewal status
export const getPlanExpiryInfo = (plan) => {
  if (!plan || !plan.startDate) {
    return {
      hasDates: false,
      startDate: null,
      expiryDate: null,
      durationDays: plan?.billingCycle === 'yearly' ? 365 : 30,
      daysLeft: 999,
      status: 'active',
      label: 'غير محدد'
    };
  }

  const start = new Date(plan.startDate);
  if (isNaN(start.getTime())) {
    return {
      hasDates: false,
      startDate: null,
      expiryDate: null,
      durationDays: plan?.billingCycle === 'yearly' ? 365 : 30,
      daysLeft: 999,
      status: 'active',
      label: 'غير محدد'
    };
  }

  const duration = parseInt(plan.renewalDays) || (plan.billingCycle === 'yearly' ? 365 : 30);
  const end = new Date(start);
  end.setDate(end.getDate() + duration);

  const now = new Date();
  const daysLeft = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const expiryDate = end.toISOString().split('T')[0];

  let status = 'active';
  let label = 'صالحة لدى المزود';
  if (daysLeft < 0) {
    status = 'expired';
    label = 'منتهية لدى المزود - يلزم التجديد';
  } else if (daysLeft <= 30) {
    status = 'warning';
    label = `تنتهي خلال ${daysLeft} يوم`;
  } else {
    status = 'active';
    label = `متبقي ${daysLeft} يوم`;
  }

  return {
    hasDates: true,
    startDate: plan.startDate,
    expiryDate,
    durationDays: duration,
    daysLeft,
    status,
    label
  };
};

// Calculate dynamic coverage of a plan based on its attached subscribers' open terms
export const calculateDynamicPlanCoverage = (plan, attachedAccounts = []) => {
  if (!plan) {
    return {
      activeCyclesNeeded: 1,
      totalCyclesCovered: 1,
      dynamicCommitmentCost: 0,
      currentCycleCost: 0,
      activeRevenue: 0,
      totalRevenue: 0,
      earliestStart: null,
      latestEnd: null,
      exceedsBaseCycle: false,
      extraCyclesNeeded: 0,
      isCovered: true
    };
  }

  const isYearly = plan.billingCycle === 'yearly' || parseInt(plan.renewalDays) >= 360;
  const cycleDays = isYearly ? 365 : 30;
  const cycleMs = cycleDays * 24 * 60 * 60 * 1000;
  const now = new Date();

  // Determine baseline plan start date
  let planStart = plan.startDate ? new Date(plan.startDate) : null;
  if (!planStart || isNaN(planStart.getTime())) {
    const dates = attachedAccounts.map(a => new Date(a.startDate)).filter(d => !isNaN(d.getTime()));
    planStart = dates.length > 0 ? new Date(Math.min(...dates)) : now;
  }

  // Calculate active and total subscribers & revenues
  let activeRevenue = 0;
  let totalRevenue = 0;
  let latestActiveEnd = null;
  let earliestSubStart = null;

  attachedAccounts.forEach(acc => {
    const rev = parseFloat(acc.revenue ?? acc.price ?? 0);
    totalRevenue += rev;

    const start = new Date(acc.startDate || now);
    const end = new Date(start);
    end.setDate(end.getDate() + parseInt(acc.durationDays || 30));

    if (!earliestSubStart || start < earliestSubStart) {
      earliestSubStart = start;
    }

    if (end >= now) {
      activeRevenue += rev;
      if (!latestActiveEnd || end > latestActiveEnd) {
        latestActiveEnd = end;
      }
    }
  });

  // If no active subscribers, need at least 1 cycle
  if (!latestActiveEnd) {
    latestActiveEnd = new Date(planStart.getTime() + cycleMs);
  }

  // Days needed from planStart to cover the latest active subscriber
  const totalDaysNeeded = Math.max(cycleDays, Math.ceil((latestActiveEnd.getTime() - planStart.getTime()) / (1000 * 60 * 60 * 24)));
  const activeCyclesNeeded = Math.max(1, Math.ceil(totalDaysNeeded / cycleDays));
  const exceedsBaseCycle = activeCyclesNeeded > 1;
  const extraCyclesNeeded = Math.max(0, activeCyclesNeeded - 1);

  // Compute dynamic commitment cost using historical/effective rate at each cycle
  let dynamicCommitmentCost = 0;
  let currentCycleCost = 0;

  for (let i = 0; i < activeCyclesNeeded; i++) {
    const cycleDate = new Date(planStart.getTime() + (i * cycleMs));
    const rate = getPlanCostAtDate(plan, cycleDate);
    const costForCycle = isYearly ? rate.yearlyCost : rate.monthlyCost;
    
    dynamicCommitmentCost += costForCycle;
    if (i === 0) {
      currentCycleCost = costForCycle;
    }
  }

  return {
    isYearly,
    cycleDays,
    planStart: planStart.toISOString().split('T')[0],
    earliestSubStart: earliestSubStart ? earliestSubStart.toISOString().split('T')[0] : null,
    latestEnd: latestActiveEnd ? latestActiveEnd.toISOString().split('T')[0] : null,
    totalDaysNeeded,
    activeCyclesNeeded,
    exceedsBaseCycle,
    extraCyclesNeeded,
    currentCycleCost,
    dynamicCommitmentCost,
    activeRevenue,
    totalRevenue,
    activeProfit: activeRevenue - dynamicCommitmentCost,
    activeMargin: activeRevenue > 0 ? Math.round(((activeRevenue - dynamicCommitmentCost) / activeRevenue) * 100) : 0
  };
};

// Comprehensive plan provider cost analysis with automated renewal cycles
export const calculatePlanCostDetails = (plan) => {
  if (!plan) {
    return {
      cycleType: 'yearly',
      costPerCycle: 0,
      monthlyCost: 0,
      yearlyCost: 0,
      annualCost: 0,
      cyclesElapsed: 1,
      totalCostPaid: 0,
      nextRenewalDate: null,
      daysUntilRenewal: null,
      isAutoRenewing: true
    };
  }

  const cycleType = plan.billingCycle === 'monthly' ? 'monthly' : 'yearly';
  const monthlyCost = parseFloat(plan.monthlyCost || 0) || (plan.yearlyCost ? Math.round(parseFloat(plan.yearlyCost) / 12) : parseFloat(plan.cost || plan.registrationCost || 0));
  const yearlyCost = parseFloat(plan.yearlyCost || 0) || (monthlyCost > 0 ? monthlyCost * 12 : parseFloat(plan.cost || plan.registrationCost || 0));
  const costPerCycle = cycleType === 'yearly' ? yearlyCost : monthlyCost;
  const annualCost = yearlyCost > 0 ? yearlyCost : (monthlyCost * 12);

  // Calculate renewal cycles elapsed since plan.startDate
  const now = new Date();
  let cyclesElapsed = 1;
  let nextRenewalDate = null;
  let daysUntilRenewal = null;

  if (plan.startDate) {
    const start = new Date(plan.startDate);
    if (!isNaN(start.getTime())) {
      const diffMs = now.getTime() - start.getTime();
      const cycleDays = cycleType === 'yearly' ? 365 : 30;
      const cycleMs = cycleDays * 24 * 60 * 60 * 1000;

      if (diffMs > 0) {
        // e.g. Day 10 in month 1 -> cyclesElapsed = 1
        // Day 35 -> cyclesElapsed = 2 (renewed automatically)
        cyclesElapsed = Math.floor(diffMs / cycleMs) + 1;
      } else {
        cyclesElapsed = 1;
      }

      // Exact next renewal timestamp
      const nextTs = start.getTime() + (cyclesElapsed * cycleMs);
      nextRenewalDate = new Date(nextTs).toISOString().split('T')[0];
      daysUntilRenewal = Math.ceil((nextTs - now.getTime()) / (24 * 60 * 60 * 1000));
    }
  }

  // Total cumulative cost paid to the platform across all elapsed cycles so far
  const totalCostPaid = costPerCycle * cyclesElapsed;

  return {
    cycleType,
    costPerCycle,
    monthlyCost,
    yearlyCost,
    annualCost,
    cyclesElapsed,
    totalCostPaid,
    nextRenewalDate,
    daysUntilRenewal,
    isAutoRenewing: plan.status !== 'archived' && !plan.isArchived
  };
};

// Helper to safely get the real price/revenue of an account contract
export const getAccountRevenue = (acc) => {
  if (!acc) return 0;
  return parseFloat(acc.revenue ?? acc.price ?? acc.amount ?? 0);
};

// Helper to get status of an account
export const getAccountStatus = (account) => {
  if (!account || !account.startDate) return { status: 'unknown', label: 'غير محدد', daysLeft: 0 };
  const start = new Date(account.startDate);
  const end = new Date(start);
  end.setDate(end.getDate() + parseInt(account.durationDays || 30));
  const now = new Date();
  const daysLeft = Math.ceil((end - now) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) return { status: 'expired', label: 'منتهي', daysLeft: 0 };
  if (daysLeft <= 3) return { status: 'warning', label: 'قارب على الانتهاء', daysLeft };
  return { status: 'active', label: 'نشط', daysLeft };
};

// Unified portfolio financial metrics (Active vs All-Time Cumulative)
export const calculatePortfolioFinancials = (accounts = [], plans = [], platforms = [], mode = 'active') => {
  const now = new Date();

  // Filter accounts according to mode
  const accountsToInclude = mode === 'active'
    ? accounts.filter(acc => getAccountStatus(acc).status !== 'expired')
    : accounts;

  let totalRevenue = 0;
  let activeSubsCount = 0;
  let warningSubsCount = 0;
  let expiredSubsCount = 0;

  accounts.forEach(acc => {
    const st = getAccountStatus(acc);
    if (st.status === 'expired') expiredSubsCount++;
    else if (st.status === 'warning') warningSubsCount++;
    else activeSubsCount++;
  });

  accountsToInclude.forEach(acc => {
    totalRevenue += parseFloat(acc.revenue ?? acc.price ?? 0);
  });

  // Calculate plans cost according to mode
  let totalCost = 0;
  const activePlans = plans.filter(p => !p.isArchived && p.status !== 'archived');

  activePlans.forEach(plan => {
    if (mode === 'active') {
      // In Active Mode: Cost is the actual operational cost of the plan (Annual or Monthly)
      totalCost += getPlanCost(plan);
    } else {
      // In Cumulative / All-Time Mode: Cost is sum of all elapsed cycles from start until now
      const costDetails = calculatePlanCostDetails(plan);
      const totalCycles = Math.max(1, costDetails.cyclesElapsed);
      
      let planCumulativeCost = 0;
      const isYearly = plan.billingCycle === 'yearly' || parseInt(plan.renewalDays) >= 360;
      const cycleMs = (isYearly ? 365 : 30) * 86400000;
      const planStart = plan.startDate ? new Date(plan.startDate) : now;

      for (let i = 0; i < totalCycles; i++) {
        const cycleDate = new Date(planStart.getTime() + (i * cycleMs));
        const rate = getPlanCostAtDate(plan, cycleDate);
        planCumulativeCost += isYearly ? rate.yearlyCost : rate.monthlyCost;
      }
      totalCost += planCumulativeCost;
    }
  });

  const netProfit = totalRevenue - totalCost;
  const profitMargin = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0;

  return {
    mode,
    totalRevenue,
    totalCost,
    netProfit,
    profitMargin,
    activeSubsCount,
    warningSubsCount,
    expiredSubsCount,
    displayedAccountsCount: accountsToInclude.length
  };
};

