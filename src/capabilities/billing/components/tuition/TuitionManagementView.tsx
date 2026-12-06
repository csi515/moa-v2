import React, { useState, useMemo, useEffect } from 'react';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { usePermissions } from '@/core/auth/usePermissions';
import { getCustomerLabel } from '@/core/industry/industryUi';
import { useModuleLabels } from '@/core/labels';
import { StudentService } from '@/core/students';
import { TuitionService, countMonthlyTuitionWorkStatuses, type MonthlyTuitionWorkFilter } from '@/capabilities/billing/finance';
import { useTuitionInvoicePayment } from '@/capabilities/billing/finance/application/useTuitionInvoicePayment';
import type { TuitionInvoice } from '@/capabilities/billing/finance/billingLedgerTypes';
import type { PaymentMethod } from '@/capabilities/billing/finance/paymentMethod';
import type { Student } from '@/types/customer';
import { useStorageRefresh } from '@/hooks';
import { buildYearMonthOptions } from '@/capabilities/billing/finance/categories';
import { CreditCard, Building, AlertCircle, Copy, Check } from 'lucide-react';
import { settingsStorage } from '@/services/storage/settingsStorage';
import { formatBankAccountText } from '@/capabilities/billing/finance/paymentMethodLabels';
import { useClipboard } from '@/shared/hooks';
import { Button, FormField, Input, Modal } from '@/shared/components/ui';
import { PageHeader } from '@/shared/components';
import { cn } from '@/shared/lib/utils';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { CombinedPaymentModal } from './CombinedPaymentModal';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { TuitionSummaryCards, type TuitionSummaryFilterType } from './TuitionSummaryCards';
import { TuitionFilterBar } from './TuitionFilterBar';
import { TuitionCombinedBillingView } from './TuitionCombinedBillingView';
import { TuitionInvoiceListView } from './TuitionInvoiceListView';
import { TuitionPaymentModal } from './TuitionPaymentModal';
import { ViewMode } from './tuitionViewTypes';
import { filterInvoices, hasOutstandingBalance } from '@/domain/billing/invoiceFilterPredicate';
import { getCurrentYearMonth, formatYearMonthLabel } from './tuitionUtils';

export const TuitionManagementView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { showToast, setSelectedStudentId, setActiveTab } = useApp();
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const customerLabel = labels.customer.singular || getCustomerLabel(industry);
  const { submit: submitInvoicePayment, submitting: invoicePaymentSubmitting } =
    useTuitionInvoicePayment(customerLabel);
  const refreshKey = useStorageRefresh('finance');

  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [combinedStatusFilter, setCombinedStatusFilter] = useState<MonthlyTuitionWorkFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('combined');

  const [combinedStudentForPay, setCombinedStudentForPay] = useState<Student | null>(null);
  const [payModalInvoice, setPayModalInvoice] = useState<TuitionInvoice | null>(null);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('onsite_card');
  const [payMemo, setPayMemo] = useState('');
  const [payDate, setPayDate] = useState(todayIsoLocal);
  const [cashReceiptIssued, setCashReceiptIssued] = useState(false);
  const [settings, setSettingsState] = useState(() => settingsStorage.getSettings());
  const bankAccountText = formatBankAccountText(settings.bankAccount);
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [bankForm, setBankForm] = useState({
    bank: typeof settings.bankAccount === 'object' && settings.bankAccount ? settings.bankAccount.bank || '' : '',
    accountNumber: typeof settings.bankAccount === 'object' && settings.bankAccount ? settings.bankAccount.accountNumber || '' : typeof settings.bankAccount === 'string' ? settings.bankAccount : '',
    holder: typeof settings.bankAccount === 'object' && settings.bankAccount ? settings.bankAccount.holder || '' : '',
  });
  const { copied: copiedAccount, copy: copyAccount } = useClipboard({
    timeout: 2000,
    onSuccess: () => showToast('수납 계좌가 복사되었습니다.', 'success'),
  });

  const handleSaveBank = () => {
    const updated = settingsStorage.saveSettings({
      ...settings,
      bankAccount: {
        bank: bankForm.bank.trim(),
        accountNumber: bankForm.accountNumber.trim(),
        holder: bankForm.holder.trim(),
      },
    });
    setSettingsState(updated);
    setIsBankModalOpen(false);
    showToast('수납 계좌가 성공적으로 저장되었습니다.', 'success');
  };

  const handleCopyBank = async () => {
    if (!bankAccountText) return;
    await copyAccount(bankAccountText);
  };

  const invoices = useMemo(() => TuitionService.getInvoices(), [refreshKey]);
  const students = useMemo(() => StudentService.getStudents(), [refreshKey]);

  const combinedStatusCounts = useMemo(
    () => countMonthlyTuitionWorkStatuses(students, invoices, selectedMonth),
    [students, invoices, selectedMonth]
  );

  const monthOptions = useMemo(
    () =>
      buildYearMonthOptions({
        dataYearMonths: invoices.map((i) => i.yearMonth),
      }),
    [invoices]
  );

  useEffect(() => {
    let cancelled = false;
    void TuitionService.ensureMonthlyInvoicesForMonth(selectedMonth).catch((err) => {
      if (cancelled) return;
      showToast.error(err, '월회비 청구를 준비하지 못했습니다.');
    });
    return () => {
      cancelled = true;
    };
  }, [selectedMonth, showToast]);

  const filteredInvoices = useMemo(() => {
    return filterInvoices(invoices, {
      selectedMonth,
      statusFilter,
      searchQuery,
    });
  }, [invoices, selectedMonth, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const monthInvoices = invoices.filter((i) => i.yearMonth === selectedMonth);
    const totalBilled = monthInvoices.reduce((sum, i) => sum + i.totalAmount, 0);
    const totalPaid = monthInvoices.reduce((sum, i) => sum + i.paidAmount, 0);
    const totalUnpaid = monthInvoices.reduce((sum, i) => sum + i.unpaidAmount, 0);
    const collectionRate = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;
    const unpaidCount = monthInvoices.filter(hasOutstandingBalance).length;

    return { totalBilled, totalPaid, totalUnpaid, collectionRate, unpaidCount, totalCount: monthInvoices.length };
  }, [invoices, selectedMonth]);

  const activeSummaryFilter: TuitionSummaryFilterType = useMemo(() => {
    if (viewMode === 'invoices') {
      if (statusFilter === 'unpaid') return 'unpaid';
      if (statusFilter === 'paid') return 'paid';
      return 'all';
    } else {
      if (combinedStatusFilter === 'unpaid') return 'unpaid';
      if (combinedStatusFilter === 'paid') return 'paid';
      return 'all';
    }
  }, [viewMode, statusFilter, combinedStatusFilter]);

  const handleSummaryCardFilterChange = (filter: TuitionSummaryFilterType) => {
    if (filter === 'unpaid') {
      setStatusFilter('unpaid');
      setCombinedStatusFilter('unpaid');
    } else if (filter === 'paid') {
      setStatusFilter('paid');
      setCombinedStatusFilter('paid');
    } else {
      setStatusFilter('ALL');
      setCombinedStatusFilter('all');
    }
  };

  const isUnpaidActive =
    viewMode === 'invoices' ? statusFilter === 'unpaid' : combinedStatusFilter === 'unpaid';

  const handleToggleUnpaidFilter = () => {
    if (viewMode === 'invoices') {
      const next = statusFilter === 'unpaid' ? 'ALL' : 'unpaid';
      setStatusFilter(next);
      setCombinedStatusFilter(next === 'unpaid' ? 'unpaid' : 'all');
    } else {
      const next = combinedStatusFilter === 'unpaid' ? 'all' : 'unpaid';
      setCombinedStatusFilter(next);
      setStatusFilter(next === 'unpaid' ? 'unpaid' : 'ALL');
    }
  };

  const handleViewModeChange = (nextMode: ViewMode) => {
    setViewMode(nextMode);
    if (isUnpaidActive) {
      if (nextMode === 'invoices') {
        setStatusFilter('unpaid');
      } else {
        setCombinedStatusFilter('unpaid');
      }
    }
  };

  const handleOpenPayModal = (inv: TuitionInvoice) => {
    setPayModalInvoice(inv);
    setPayAmount(inv.unpaidAmount);
    setPayMethod('onsite_card');
    setPayMemo('');
    setPayDate(todayIsoLocal());
    setCashReceiptIssued(false);
  };

  const handleProcessPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await submitInvoicePayment({
      invoice: payModalInvoice,
      amount: payAmount,
      method: payMethod,
      memo: payMemo,
      paymentDate: payDate,
      cashReceiptIssued,
    });
    if (ok) setPayModalInvoice(null);
  };

  const handleSelectStudentFromInvoice = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveTab('students');
  };

  return (
    <div className={cn(embedded ? 'space-y-4 pb-2' : DESKTOP_CONTAINERS.wide, 'space-y-4 pb-4')}>
      {embedded ? (
        <TuitionSummaryCards
          selectedMonth={formatYearMonthLabel(selectedMonth)}
          stats={stats}
          activeFilter={activeSummaryFilter}
          onFilterChange={handleSummaryCardFilterChange}
        />
      ) : (
        <>
          <PageHeader
            icon={<CreditCard className="w-5 h-5 text-slate-700" strokeWidth={1.5} />}
            title="수강료 수납 및 청구"
            description={`${customerLabel}별 수강료 납부 현황 조회와 즉시 수납 처리`}
          />
          <TuitionSummaryCards
          selectedMonth={formatYearMonthLabel(selectedMonth)}
          stats={stats}
          activeFilter={activeSummaryFilter}
          onFilterChange={handleSummaryCardFilterChange}
        />
        </>
      )}

      {/* 수납 계좌 슬림 인라인 뱃지 */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200/80 rounded-lg text-xs text-slate-700">
        <div className="flex items-center gap-2 min-w-0">
          <Building className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="font-semibold text-slate-900 shrink-0">수납 계좌:</span>
          {bankAccountText ? (
            <span className="font-mono text-slate-800 truncate">{bankAccountText}</span>
          ) : (
            <span className="text-amber-700 font-medium">계좌 미등록 (클릭하여 등록)</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
          {bankAccountText ? (
            <button
              type="button"
              onClick={handleCopyBank}
              className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors"
            >
              {copiedAccount ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 text-slate-400" />}
              <span>{copiedAccount ? '복사됨' : '복사'}</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setIsBankModalOpen(true)}
            className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-[11px] font-medium cursor-pointer transition-colors"
          >
            {bankAccountText ? '설정' : '계좌 등록'}
          </button>
        </div>
      </div>

      <TuitionFilterBar
        customerLabel={customerLabel}
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        selectedMonth={selectedMonth}
        onSelectedMonthChange={setSelectedMonth}
        monthOptions={monthOptions}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        combinedStatusFilter={combinedStatusFilter}
        onCombinedStatusFilterChange={setCombinedStatusFilter}
        combinedStatusCounts={combinedStatusCounts}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        filteredInvoicesCount={filteredInvoices.length}
        studentsCount={students.length}
        unpaidCount={stats.unpaidCount}
        isUnpaidActive={isUnpaidActive}
        onToggleUnpaidFilter={handleToggleUnpaidFilter}
      />

      {viewMode === 'combined' ? (
        <TuitionCombinedBillingView
          hideFilterBar
          customerLabel={customerLabel}
          students={students}
          selectedMonth={selectedMonth}
          searchQuery={searchQuery}
          onSelectStudent={handleSelectStudentFromInvoice}
          onCombinedPay={setCombinedStudentForPay}
          statusFilter={combinedStatusFilter}
          onStatusFilterChange={setCombinedStatusFilter}
        />
      ) : (
        <TuitionInvoiceListView
          customerLabel={customerLabel}
          filteredInvoices={filteredInvoices}
          students={students}
          onSelectStudent={handleSelectStudentFromInvoice}
          onOpenPayModal={handleOpenPayModal}
        />
      )}

      {combinedStudentForPay && (
        <CombinedPaymentModal
          customerLabel={customerLabel}
          student={combinedStudentForPay}
          yearMonth={selectedMonth}
          onSuccess={() => {
            setCombinedStudentForPay(null);
          }}
          onClose={() => setCombinedStudentForPay(null)}
        />
      )}

      {payModalInvoice && (
        <TuitionPaymentModal
          invoice={payModalInvoice}
          payAmount={payAmount}
          onPayAmountChange={setPayAmount}
          payMethod={payMethod}
          onPayMethodChange={setPayMethod}
          payMemo={payMemo}
          onPayMemoChange={setPayMemo}
          payDate={payDate}
          onPayDateChange={setPayDate}
          cashReceiptIssued={cashReceiptIssued}
          onCashReceiptIssuedChange={setCashReceiptIssued}
          submitting={invoicePaymentSubmitting}
          onSubmit={handleProcessPayment}
          onClose={() => setPayModalInvoice(null)}
        />
      )}
      {isBankModalOpen && (
        <Modal
          isOpen={isBankModalOpen}
          onClose={() => setIsBankModalOpen(false)}
          title="수납 계좌 설정"
          maxWidth="sm"
          footer={
            <div className="flex items-center justify-end gap-2 w-full">
              <Button type="button" variant="outline" size="default" onClick={() => setIsBankModalOpen(false)}>
                취소
              </Button>
              <Button type="submit" form="tuition-bank-form" variant="primary" size="default">
                저장
              </Button>
            </div>
          }
        >
          <form
            id="tuition-bank-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveBank();
            }}
            className="p-4 sm:p-5 space-y-3"
          >
            <FormField label="은행명">
              <Input
                type="text"
                value={bankForm.bank}
                onChange={(e) => setBankForm((prev) => ({ ...prev, bank: e.target.value }))}
                placeholder="예: 국민은행, 신한은행"
              />
            </FormField>
            <FormField label="계좌번호" required>
              <Input
                type="text"
                required
                value={bankForm.accountNumber}
                onChange={(e) => setBankForm((prev) => ({ ...prev, accountNumber: e.target.value }))}
                placeholder="예: 123-456-789012"
                className="font-mono"
              />
            </FormField>
            <FormField label="예금주">
              <Input
                type="text"
                value={bankForm.holder}
                onChange={(e) => setBankForm((prev) => ({ ...prev, holder: e.target.value }))}
                placeholder="예: 테스트 피아노 학원"
              />
            </FormField>
          </form>
        </Modal>
      )}
    </div>
  );
};
