import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Receipt, Plus } from 'lucide-react';
import {
  validateExpenseClaim,
  type PettyCashExpenseRecord,
  type ExpenseCategory,
} from '../domain/pettyCashEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import { formatCurrency } from '@/utils/formatters';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  FORM_CONTROL_CLASS,
  Money,
  type ResponsiveColumn,
  type StatusBadgeTone,
} from '@/shared/components/ui';

const getCategoryLabel = (cat: ExpenseCategory) => {
  switch (cat) {
    case 'SUPPLIES':
      return '사무/비품';
    case 'SNACKS_BEVERAGE':
      return '다과/음료';
    case 'MAINTENANCE_REPAIR':
      return '긴급 수리비';
    case 'DELIVERY_FEE':
      return '택배/우편';
    case 'MISCELLANEOUS':
      return '기타 잡비';
  }
};

const EXPENSE_STATUS_META: Record<
  PettyCashExpenseRecord['status'],
  { label: string; tone: StatusBadgeTone }
> = {
  PENDING_REVIEW: { label: '결재 대기', tone: 'warning' },
  APPROVED: { label: '승인 완료', tone: 'success' },
  REJECTED: { label: '반려', tone: 'danger' },
};

export const PettyCashListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [claimantName, setClaimantName] = useState('김직원');
  const [category, setCategory] = useState<ExpenseCategory>('SUPPLIES');
  const [expenseTitle, setExpenseTitle] = useState('');
  const [amount, setAmount] = useState(15000);
  const [merchantName, setMerchantName] = useState('');

  const { query } = useList<PettyCashExpenseRecord>({
    resource: 'petty_cash_expenses',
    sorters: [{ field: 'spent_at', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const expenses = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createExpense } = useCreate();
  const { mutate: updateExpense } = useUpdate();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateExpenseClaim(expenseTitle, amount, claimantName);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    createExpense(
      {
        resource: 'petty_cash_expenses',
        values: {
          claimant_name: claimantName.trim(),
          category,
          expense_title: expenseTitle.trim(),
          amount,
          merchant_name: merchantName.trim() || undefined,
          spent_at: new Date().toISOString(),
          status: 'PENDING_REVIEW',
        },
      },
      {
        onSuccess: () => {
          showToast(`소액 지출 품의(${formatCurrency(amount)})가 등록되었습니다.`, 'success');
          setIsModalOpen(false);
          setExpenseTitle('');
          setMerchantName('');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '지출 등록 실패');
        },
      }
    );
  };

  const handleApprove = (exp: PettyCashExpenseRecord, status: 'APPROVED' | 'REJECTED') => {
    updateExpense(
      {
        resource: 'petty_cash_expenses',
        id: exp.id,
        values: {
          status,
          approved_by: status === 'APPROVED' ? '원장' : undefined,
        },
      },
      {
        onSuccess: () => {
          showToast(`지출이 ${status === 'APPROVED' ? '승인' : '반려'}되었습니다.`, 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '결재 실패');
        },
      }
    );
  };

  const renderStatusBadge = (status: PettyCashExpenseRecord['status']) => {
    const meta = EXPENSE_STATUS_META[status];
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const renderActions = (exp: PettyCashExpenseRecord) =>
    exp.status === 'PENDING_REVIEW' ? (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <Button
          type="button"
          variant="success"
          size="sm"
          className="min-h-11"
          onClick={() => handleApprove(exp, 'APPROVED')}
        >
          승인
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          onClick={() => handleApprove(exp, 'REJECTED')}
        >
          반려
        </Button>
      </div>
    ) : null;

  const columns: ResponsiveColumn<PettyCashExpenseRecord>[] = [
    {
      key: 'spent_at',
      header: '지출 일시',
      render: (exp) => (
        <span className="text-slate-500 text-sm">{new Date(exp.spent_at).toLocaleDateString('ko-KR')}</span>
      ),
    },
    { key: 'claimant_name', header: '신청자', render: (exp) => <span className="font-medium">{exp.claimant_name}</span> },
    {
      key: 'category',
      header: '세목',
      render: (exp) => (
        <StatusBadge status="neutral" size="sm">
          {getCategoryLabel(exp.category)}
        </StatusBadge>
      ),
    },
    {
      key: 'expense_title',
      header: '지출 내역',
      render: (exp) => (
        <div>
          <p className="font-semibold text-slate-900">{exp.expense_title}</p>
          {exp.merchant_name ? <p className="text-xs text-slate-400">{exp.merchant_name}</p> : null}
        </div>
      ),
    },
    {
      key: 'amount',
      header: '금액',
      align: 'right',
      render: (exp) => (
        <Money amount={exp.amount} format="won" className="font-bold text-emerald-800" />
      ),
    },
    {
      key: 'status',
      header: '승인 상태',
      align: 'center',
      render: (exp) => renderStatusBadge(exp.status),
    },
    {
      key: 'actions',
      header: '결재',
      align: 'right',
      render: (exp) => renderActions(exp),
    },
  ];

  const renderMobileCard = (exp: PettyCashExpenseRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{exp.expense_title}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {exp.claimant_name} · {getCategoryLabel(exp.category)}
          </p>
        </div>
        {renderStatusBadge(exp.status)}
      </div>
      <p className="font-bold text-emerald-800">
        <Money amount={exp.amount} format="won" />
      </p>
      {exp.merchant_name ? <p className="text-xs text-slate-400">{exp.merchant_name}</p> : null}
      {renderActions(exp)}
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Receipt className="w-5 h-5" aria-hidden />}
        title="소액 현금 지출 증빙 및 영수증 실사 대장"
        description="비품 구매, 다과비, 배달비 등 현장 전도금 소액 지출 영수증을 품의하고 승인합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 소액 지출 품의
          </Button>
        }
      />

      <StandardListView<PettyCashExpenseRecord>
        data={expenses}
        columns={columns}
        keyExtractor={(exp) => exp.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 소액 지출 내역이 없습니다',
          description: '영수증과 함께 소액 지출 품의를 등록하세요.',
          actionLabel: '신규 소액 지출 품의',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setExpenseTitle('');
          setMerchantName('');
        }}
        title="신규 소액 현금 지출 품의"
        description="지출 항목과 금액을 입력합니다."
        onSubmit={handleCreate}
        submitLabel="품의 제출"
        maxWidth="md"
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="지출 직원" htmlFor="petty-claimant" required>
            <Input
              id="petty-claimant"
              type="text"
              value={claimantName}
              onChange={(e) => setClaimantName(e.target.value)}
              required
            />
          </FormField>
          <FormField label="세목 분류" htmlFor="petty-category" required>
            <select
              id="petty-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="SUPPLIES">사무/비품비</option>
              <option value="SNACKS_BEVERAGE">다과/음료비</option>
              <option value="MAINTENANCE_REPAIR">긴급 수리비</option>
              <option value="DELIVERY_FEE">택배/우편비</option>
              <option value="MISCELLANEOUS">기타 잡비</option>
            </select>
          </FormField>
        </div>
        <FormField label="지출 항목명" htmlFor="petty-title" required>
          <Input
            id="petty-title"
            type="text"
            value={expenseTitle}
            onChange={(e) => setExpenseTitle(e.target.value)}
            placeholder="예: 청소용품 구매"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="지출 금액 (원)" htmlFor="petty-amount" required>
            <Input
              id="petty-amount"
              type="number"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="font-bold tabular-nums"
              required
            />
          </FormField>
          <FormField label="거래처 상호" htmlFor="petty-merchant">
            <Input
              id="petty-merchant"
              type="text"
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              placeholder="예: 다이소 강남점"
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};