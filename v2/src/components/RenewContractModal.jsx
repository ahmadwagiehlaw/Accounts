import React, { useState, useEffect, useMemo } from 'react';
import { X, RefreshCw, Copy, Check } from 'lucide-react';
import { useData } from '../context/DataContext';
import { ModalSheet } from './ModalSheet';
import { DURATION_PRESETS, getPlanSeatPrice } from '../services/financials';
import { computeAccountEndDate, formatPaymentReceipt } from '../utils/uiFormatters';

/**
 * Unified Contract Renewal Modal / Mobile Bottom Sheet
 * Replaces window.confirm() across SubscriptionsView, PlanMembersModal, CustomerSubscriptionsModal & Dashboard.
 */
export const RenewContractModal = ({
  isOpen,
  onClose,
  account = null,
  zIndexClass = 'z-[95]'
}) => {
  const { plans = [], customers = [], renewAccountWithHistory, saveAccount, showToast } = useData();
  const [isSaving, setIsSaving] = useState(false);

  const todayISO = new Date().toISOString().split('T')[0];

  const [form, setForm] = useState({
    startDate: todayISO,
    durationPreset: 'yearly',
    durationDays: 365,
    seatsCount: 1,
    amount: '',
    paymentState: 'paid', // 'paid' | 'partial' | 'unpaid'
    paidAmount: '',
    paidAt: todayISO
  });

  const linkedPlan = useMemo(
    () => (account ? plans.find((p) => p.id === account.servicePlanId) : null),
    [account, plans]
  );

  const linkedCustomer = useMemo(
    () => (account ? customers.find((c) => c.id === account.customerId) : null),
    [account, customers]
  );

  // Compute current contract expiry so user can choose continuous renewal vs starting today
  const currentEndISO = useMemo(() => {
    if (!account?.startDate) return todayISO;
    const end = computeAccountEndDate(account.startDate, account.durationDays || 30);
    return end !== '—' ? end : todayISO;
  }, [account, todayISO]);

  useEffect(() => {
    if (!isOpen || !account) return;
    const dur = parseInt(account.durationDays || 30);
    const preset =
      dur === 365 || dur === 360 ? 'yearly'
        : dur === 180 ? 'semiAnnual'
        : dur === 90 ? 'quarterly'
        : dur === 30 ? 'monthly'
        : 'custom';
    const seats = Math.max(1, parseInt(account.seatsCount) || 1);
    const existingPrice = parseFloat(account.price ?? account.revenue ?? 0);
    const defaultStart = currentEndISO > todayISO ? currentEndISO : todayISO;

    setForm({
      startDate: defaultStart,
      durationPreset: preset,
      durationDays: dur,
      seatsCount: seats,
      amount: String(existingPrice),
      paymentState: 'paid',
      paidAmount: String(existingPrice),
      paidAt: todayISO
    });
  }, [isOpen, account, currentEndISO, todayISO]);

  if (!account) return null;

  const newEndDate = computeAccountEndDate(form.startDate, form.durationDays);
  const custName = linkedCustomer?.name || account.customerName || 'مشترك';
  const planName = linkedPlan?.name || 'الاشتراك';

  const handleSelectPreset = (preset) => {
    const unitPrice = getPlanSeatPrice(linkedPlan, preset.id);
    const nextAmt = unitPrice > 0 ? unitPrice * form.seatsCount : parseFloat(form.amount || 0);
    setForm((prev) => ({
      ...prev,
      durationPreset: preset.id,
      durationDays: preset.days,
      amount: String(nextAmt),
      paidAmount: prev.paymentState === 'paid' ? String(nextAmt) : prev.paidAmount
    }));
  };

  const submitRenewal = async (copyReceiptAfter = false) => {
    setIsSaving(true);
    try {
      const numAmount = parseFloat(form.amount || 0);
      const isPaid = form.paymentState !== 'unpaid';
      const resolvedPaidAmt =
        form.paymentState === 'paid'
          ? numAmount
          : form.paymentState === 'partial'
          ? parseFloat(form.paidAmount || 0)
          : 0;

      if (renewAccountWithHistory) {
        await renewAccountWithHistory(account, {
          newStartDate: form.startDate,
          newDurationDays: parseInt(form.durationDays || 30),
          newAmount: numAmount,
          newSeatsCount: parseInt(form.seatsCount || 1),
          isPaid,
          paidAmount: resolvedPaidAmt,
          paidAt: isPaid ? form.paidAt : null
        });
      } else {
        await saveAccount({
          ...account,
          startDate: form.startDate,
          durationDays: parseInt(form.durationDays || 30),
          price: numAmount,
          revenue: numAmount,
          seatsCount: parseInt(form.seatsCount || 1),
          isPaid,
          paidAmount: resolvedPaidAmt,
          paidAt: isPaid ? form.paidAt : null
        });
      }

      if (copyReceiptAfter) {
        const receipt = formatPaymentReceipt({
          customerName: custName,
          serviceName: planName,
          totalAmount: numAmount,
          paidAmount: resolvedPaidAmt,
          startDate: form.startDate,
          endDate: newEndDate,
          paidAt: isPaid ? form.paidAt : null
        });
        navigator.clipboard?.writeText(receipt);
        showToast('تم التجديد ونسخ الإيصال ✓');
      } else {
        showToast('تم تجديد العقد ✓');
      }

      onClose();
    } catch (err) {
      alert('خطأ أثناء التجديد: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ModalSheet
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-md"
      zIndexClass={zIndexClass}
    >
      <div className="p-5 sm:p-6 space-y-4 overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-indigo-400" />
              <span>تجديد العقد</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {custName} · <span className="text-indigo-300 font-semibold">{planName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitRenewal(false);
          }}
          className="space-y-4"
        >
          {/* Duration Presets */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">المدة</label>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-900 rounded-xl border border-slate-800">
              {DURATION_PRESETS.filter((p) => p.id !== 'custom').map((preset) => {
                const active = form.durationPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      active ? 'bg-indigo-600 text-white font-black' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Start Date & Days */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-300">بداية التجديد</label>
                {currentEndISO !== todayISO && (
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, startDate: p.startDate === todayISO ? currentEndISO : todayISO }))}
                    className="text-[11px] text-indigo-400 hover:underline cursor-pointer"
                  >
                    {form.startDate === todayISO ? 'من نهاية العقد' : 'من اليوم'}
                  </button>
                )}
              </div>
              <input
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-sans focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-300">الأيام</label>
                <span className="text-[11px] text-emerald-400 font-sans tabular-nums">← {newEndDate}</span>
              </div>
              <input
                type="number"
                min="1"
                value={form.durationDays}
                onChange={(e) => setForm({ ...form, durationDays: parseInt(e.target.value || 30), durationPreset: 'custom' })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-sans tabular-nums focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Amount & Seats */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-bold text-slate-300 mb-1">قيمة التجديد (ج.م)</label>
              <input
                type="number"
                step="any"
                required
                value={form.amount}
                onChange={(e) => setForm((p) => ({
                  ...p,
                  amount: e.target.value,
                  paidAmount: p.paymentState === 'paid' ? e.target.value : p.paidAmount
                }))}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm font-black font-sans tabular-nums text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">المقاعد</label>
              <input
                type="number"
                min="1"
                value={form.seatsCount}
                onChange={(e) => setForm({ ...form, seatsCount: Math.max(1, parseInt(e.target.value) || 1) })}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold font-sans tabular-nums text-center text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Collection Flexibility: Paid / Partial / Unpaid + Paid Date */}
          <div className="p-3 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-3">
            <div className="grid grid-cols-3 gap-1.5 p-0.5 bg-slate-950 rounded-xl border border-slate-800 text-xs font-bold">
              {[
                { id: 'paid', label: 'مسدد بالكامل' },
                { id: 'partial', label: 'دفع جزئي' },
                { id: 'unpaid', label: 'لم يسدد' }
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setForm((p) => ({
                    ...p,
                    paymentState: st.id,
                    paidAmount: st.id === 'paid' ? p.amount : st.id === 'unpaid' ? '0' : p.paidAmount
                  }))}
                  className={`py-1.5 rounded-lg transition-colors cursor-pointer ${
                    form.paymentState === st.id ? 'bg-indigo-600 text-white font-black' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {form.paymentState !== 'unpaid' && (
              <div className="grid grid-cols-2 gap-2.5">
                {form.paymentState === 'partial' && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">المحصّل فعلياً (ج.م)</label>
                    <input
                      type="number"
                      step="any"
                      value={form.paidAmount}
                      onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold font-sans tabular-nums text-emerald-400"
                    />
                  </div>
                )}
                <div className={form.paymentState === 'partial' ? '' : 'col-span-2'}>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">تاريخ التحصيل</label>
                  <input
                    type="date"
                    value={form.paidAt}
                    onChange={(e) => setForm({ ...form, paidAt: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-sans text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => submitRenewal(true)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-indigo-400" />
              <span>تجديد + نسخ إيصال</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 text-slate-400 hover:text-white text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{isSaving ? '...' : 'تأكيد'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </ModalSheet>
  );
};
