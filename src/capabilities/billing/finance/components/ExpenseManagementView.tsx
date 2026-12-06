import React, { useEffect,  useState, useMemo } from 'react';
import { todayIsoLocal, yearMonthLocal } from '@/shared/utils/localDate';
import { showToast, openConfirmDialog } from '@/shared/feedback/uiFeedback';
import { useEscapeKey } from '@/shared/hooks/useMoaHotkeys';
import { usePermissions } from '@/core/auth/usePermissions';
import { useStorageRefresh } from '@/hooks';
import { billingStorage } from '@/capabilities/billing/infrastructure/billingStorage';
import type { PaymentMethod, ExpenseCategory } from '@/capabilities/billing/finance/billingLedgerTypes';
import { formatCurrency } from '@/utils/formatters';
import {
  getExpenseCategories,
  getCategoryLabel,
  buildYearMonthOptions,
} from '@/capabilities/billing/finance/categories';
import { getTeacherPayrollSettlements } from '@/capabilities/billing/finance/teacherPayroll';
import {
  Receipt,
  Plus,
  Trash2,
  Edit,
  Save,
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { StandardDataTable, type StandardColumn, Modal, Button, Input } from '@/shared/components';
import { EmptyState } from '@/shared/components/ui';
import type { FinanceExpense } from '@/capabilities/billing/finance/types';
import { FinanceAccessDenied } from './FinanceAccessDenied';

const PAYROLL_RELATED_CATEGORIES = new Set(['teacher_salary', 'instructor_fee', 'salary']);

export const ExpenseManagementView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { industry, isOwner } = usePermissions();
  const refreshKey = useStorageRefresh('finance');
  const settingsRefreshKey = useStorageRefresh('settings');
  const currentSettings = useMemo(() => billingStorage.getSettings(), [settingsRefreshKey]);
  const categoryOptions = useMemo(
    () => getExpenseCategories(industry, currentSettings?.customExpenseCategories),
    [industry, currentSettings?.customExpenseCategories]
  );

  const [selectedMonth, setSelectedMonth] = useState(yearMonthLocal());
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<FinanceExpense | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    date: todayIsoLocal(),
    category: categoryOptions[0]?.value || 'other',
    amount: 50000,
    description: '',
    recipient: '',
    paymentMethod: 'card' as PaymentMethod,
    memo: '',
  });

  const expenses = useMemo(() => billingStorage.getExpenses(), [refreshKey]);

  const monthOptions = useMemo(
    () =>
      buildYearMonthOptions({
        dataYearMonths: expenses.map((e) => e.date?.slice(0, 7)),
      }),
    [expenses]
  );

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (selectedMonth && (!e?.date || typeof e.date !== 'string' || !e.date.startsWith(selectedMonth))) return false;
      if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
      return true;
    });
  }, [expenses, selectedMonth, categoryFilter]);

  const totalExpenseAmount = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);

  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    filteredExpenses.forEach((e) => {
      const label = getCategoryLabel(categoryOptions, e.category);
      map.set(label, (map.get(label) || 0) + e.amount);
    });
    const colors = ['#4f46e5', '#ef4444', '#f59e0b', '#10b981', '#8b5cf6', '#06b6d4', '#64748b'];
    return Array.from(map.entries()).map(([name, value], idx) => ({
      name,
      value,
      color: colors[idx % colors.length],
    }));
  }, [filteredExpenses, categoryOptions]);

  const handleOpenCreate = () => {
    setEditingExpense(null);
    setFormData({
      date: todayIsoLocal(),
      category: categoryOptions[0]?.value || 'other',
      amount: 50000,
      description: '',
      recipient: '',
      paymentMethod: 'card',
      memo: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (exp: FinanceExpense) => {
    setEditingExpense(exp);
    setFormData({
      date: exp.date,
      category: exp.category,
      amount: exp.amount,
      description: exp.description,
      recipient: exp.recipient || '',
      paymentMethod: exp.paymentMethod || 'card',
      memo: exp.memo || '',
    });
    setIsModalOpen(true);
  };

  const handleDelete = (exp: FinanceExpense) => {
    openConfirmDialog({
      title: '지출 항목 삭제',
      message: `'${exp.description}' 지출 내역(${formatCurrency(exp.amount)})을 삭제하시겠습니까?`,
      isDestructive: true,
      confirmText: '삭제하기',
      onConfirm: () => {
        billingStorage.deleteExpense(exp.id);
        showToast('지출 내역이 삭제되었습니다.', 'info');
      },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!formData.description.trim()) {
      showToast('지출 적요를 입력해주세요.', 'warning');
      return;
    }

    const persist = () => {
      setIsSubmitting(true);
      try {
      billingStorage.saveExpense({
        ...(editingExpense ? { id: editingExpense.id } : {}),
        date: formData.date,
        category: formData.category as ExpenseCategory,
        amount: Number(formData.amount) || 0,
        description: formData.description.trim(),
        recipient: formData.recipient.trim(),
        paymentMethod: formData.paymentMethod,
        memo: formData.memo.trim(),
      });

      showToast(
        editingExpense ? '지출 내역이 수정되었습니다.' : '신규 지출이 등록되었습니다.',
        'success'
      );
      setIsModalOpen(false);
    } finally {
      setIsSubmitting(false);
    }
    };

    const yearMonth = formData.date.slice(0, 7);
    const isPayrollCategory = PAYROLL_RELATED_CATEGORIES.has(formData.category);
    const hasSettlement =
      isPayrollCategory &&
      getTeacherPayrollSettlements().some((s) => s.yearMonth === yearMonth);
    const hasPayrollExpense =
      isPayrollCategory &&
      expenses.some(
        (exp) =>
          exp.id !== editingExpense?.id &&
          exp.settlementKind === 'teacher_payroll' &&
          (exp.settlementYearMonth === yearMonth || exp.date?.startsWith(yearMonth))
      );

    if (hasSettlement || hasPayrollExpense) {
      openConfirmDialog({
        title: '강사 인건비 중복 가능',
        message: `${yearMonth}에 강사 정산(또는 정산 지출)이 있습니다. 수동 인건비 지출을 추가하면 손익이 이중 계상될 수 있습니다. 계속할까요?`,
        confirmText: '그래도 등록',
        cancelText: '취소',
        onConfirm: persist,
      });
      return;
    }

    persist();
  };

  useEscapeKey(() => setIsModalOpen(false), isModalOpen);

  if (!isOwner) {
    return <FinanceAccessDenied title="지출 장부 열람 권한 제한" />;
  }

  return (
    <div className={embedded ? 'space-y-4 pb-2' : 'space-y-4 pb-4'}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {!embedded && (
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Receipt className="w-6 h-6 text-slate-800" />
              지출 관리
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              임대료, 인건비, 운영비 등 사업장 지출을 기록합니다.
            </p>
          </div>
        )}
        {embedded && (
          <div className="flex-1 min-w-0 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2.5">
            <p className="text-[10px] font-bold text-rose-700">{selectedMonth} 지출 합계</p>
            <p className="text-base font-black text-rose-700 tabular-nums mt-0.5">
              {formatCurrency(totalExpenseAmount)}
            </p>
            <p className="text-[10px] text-rose-600/80 mt-0.5">등록 {filteredExpenses.length}건</p>
          </div>
        )}
        <Button
          type="button"
          variant="primary"
          size="default"
          onClick={handleOpenCreate}
          className="text-xs sm:text-sm font-bold rounded-lg shadow-md gap-2 self-start sm:self-auto sm:ml-auto shrink-0"
        >
          <Plus className="w-4 h-4" />
          신규 지출 등록
        </Button>
      </div>

      <div
        className={`${embedded ? 'hidden sm:grid' : 'grid'} grid-cols-1 gap-4 ${
          embedded ? '' : 'lg:grid-cols-3'
        }`}
      >
        {!embedded && (
          <div className="bg-white rounded-lg p-4 border border-slate-200/80 shadow-xs">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              {selectedMonth} 총 지출
            </span>
            <p className="text-xl font-black text-rose-600 tabular-nums mt-2">
              {formatCurrency(totalExpenseAmount)}
            </p>
            <p className="text-xs text-slate-500 mt-1">등록 {filteredExpenses.length}건</p>
          </div>
        )}

        <div
          className={`${embedded ? '' : 'lg:col-span-2'} bg-white rounded-lg p-4 border border-slate-200/80 shadow-xs`}
        >
          <h4 className="font-bold text-slate-900 text-sm mb-2">항목별 지출 구성</h4>
          {categoryData.length === 0 ? (
            <p className="text-xs text-slate-400 p-6 text-center">지출 데이터가 없습니다.</p>
          ) : (
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatCurrency(Number(val))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white p-3.5 rounded-lg border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none font-bold"
          >
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none"
          >
            <option value="ALL">전체 항목</option>
            {categoryOptions.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <span className="text-xs text-slate-500 font-medium">
          합계: <strong className="text-rose-600 font-bold tabular-nums">{formatCurrency(totalExpenseAmount)}</strong>
        </span>
      </div>

      {filteredExpenses.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-8 h-8 text-slate-300" />}
          title="등록된 지출 내역이 없습니다"
          description={
            categoryFilter !== 'ALL'
              ? '선택하신 지출 분류 조건에 해당하는 내역이 없습니다.'
              : `${selectedMonth} 월에 기록된 지출 내역이 없습니다. 새 지출을 등록해 보세요.`
          }
          action={{
            label: '신규 지출 등록',
            onClick: handleOpenCreate,
          }}
          className="border-dashed"
        />
      ) : (
        <StandardDataTable
          data={filteredExpenses}
          keyExtractor={(exp) => exp.id}
          columns={[
            {
              key: 'date',
              header: '지출 일자',
              className: 'font-mono font-bold text-slate-700',
              render: (exp) => exp.date,
            },
            {
              key: 'category',
              header: '분류',
              render: (exp) => (
                <span className="px-2.5 py-1 rounded-md font-bold text-[11px] bg-slate-100 text-slate-700">
                  {getCategoryLabel(categoryOptions, exp.category)}
                </span>
              ),
            },
            {
              key: 'description',
              header: '적요',
              className: 'font-semibold text-slate-900',
              render: (exp) => exp.description,
            },
            {
              key: 'amount',
              header: '금액',
              className: 'font-black text-rose-600 tabular-nums text-sm',
              render: (exp) => formatCurrency(exp.amount),
            },
            {
              key: 'recipient',
              header: '결제처/수단',
              className: 'text-slate-600',
              render: (exp) => (
                <>
                  {exp.recipient || '-'}
                  <span className="text-slate-400 text-[11px] ml-1">
                    ({exp.paymentMethod === 'card' ? '카드' : exp.paymentMethod === 'transfer' ? '이체' : '현금'})
                  </span>
                </>
              ),
            },
            {
              key: 'actions',
              header: '관리',
              align: 'right',
              render: (exp) => (
                <div className="flex items-center justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-md"
                    onClick={() => handleOpenEdit(exp)}
                    className="text-slate-400 hover:text-slate-800 hover:bg-slate-50 rounded-lg"
                    aria-label="수정"
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-md"
                    onClick={() => handleDelete(exp)}
                    className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                    aria-label="삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ),
            },
          ] as StandardColumn<typeof filteredExpenses[number]>[]}
          renderMobileCard={(exp) => (
            <div className="bg-white rounded-lg border border-slate-200/80 shadow-xs p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900 text-sm">{exp.description}</p>
                  <p className="text-[11px] text-slate-400 font-mono">{exp.date}</p>
                </div>
                <p className="font-black text-rose-600 tabular-nums text-sm">{formatCurrency(exp.amount)}</p>
              </div>
              <p className="text-xs text-slate-600">
                {getCategoryLabel(categoryOptions, exp.category)} · {exp.recipient || '결제처 미입력'}
              </p>
              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  size="default"
                  onClick={() => handleOpenEdit(exp)}
                  className="flex-1 text-xs font-bold rounded-lg"
                >
                  수정
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="default"
                  onClick={() => handleDelete(exp)}
                  className="flex-1 text-xs font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                >
                  삭제
                </Button>
              </div>
            </div>
          )}
        />
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingExpense ? '지출 내역 수정' : '신규 지출 등록'}
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">지출 일자</label>
            <Input
              type="date"
              inputSize="sm"
              required
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="text-xs bg-slate-50 rounded-lg focus:bg-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">분류</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none font-bold"
              >
                {categoryOptions.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">금액 (₩)</label>
              <CurrencyInput
                value={formData.amount}
                onChange={(val) => setFormData({ ...formData, amount: val })}
                showQuickButtons
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              적요 <span className="text-rose-500">*</span>
            </label>
            <Input
              type="text"
              inputSize="sm"
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="text-xs bg-slate-50 rounded-lg focus:bg-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">결제처</label>
              <Input
                type="text"
                inputSize="sm"
                value={formData.recipient}
                onChange={(e) => setFormData({ ...formData, recipient: e.target.value })}
                className="text-xs bg-slate-50 rounded-lg focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">결제 수단</label>
              <select
                value={formData.paymentMethod}
                onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value as PaymentMethod })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none"
              >
                <option value="card">카드</option>
                <option value="transfer">이체</option>
                <option value="cash">현금</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">메모</label>
            <Input
              type="text"
              inputSize="sm"
              value={formData.memo}
              onChange={(e) => setFormData({ ...formData, memo: e.target.value })}
              className="text-xs bg-slate-50 rounded-lg focus:bg-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              size="default"
              onClick={() => setIsModalOpen(false)}
              disabled={isSubmitting}
              className="text-xs font-semibold rounded-lg"
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="default"
              disabled={isSubmitting}
              className="text-xs font-bold rounded-lg shadow-md gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              {isSubmitting ? '저장 중…' : '저장'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
