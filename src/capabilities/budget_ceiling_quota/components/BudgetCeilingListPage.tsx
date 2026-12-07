import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Wallet, Plus } from 'lucide-react';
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
} from '@/shared/components/ui';
import {
  type BudgetItemQuota,
  type OverbudgetPolicy,
  calculateBudgetUsageRate,
  calculateRemainingBudget,
  checkSpendEligibility,
} from '../domain/budgetCeilingEngine';

export const BudgetCeilingListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { query } = useList<BudgetItemQuota>({
    resource: 'budget_quotas',
  });
  const items = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createQuota } = useCreate();

  const [categoryName, setCategoryName] = useState('');
  const [monthlyLimit, setMonthlyLimit] = useState(500000);
  const [currentSpent, setCurrentSpent] = useState(0);
  const [yearMonth, setYearMonth] = useState('2026-10');
  const [overbudgetPolicy, setOverbudgetPolicy] = useState<OverbudgetPolicy>('block');

  const [checkCategory, setCheckCategory] = useState('');
  const [checkExpense, setCheckExpense] = useState(100000);

  const resetForm = () => {
    setCategoryName('');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName.trim()) {
      showToast('예산 항목명을 입력해주세요.', 'error');
      return;
    }

    createQuota(
      {
        resource: 'budget_quotas',
        values: {
          categoryName,
          monthlyLimit: Number(monthlyLimit),
          currentSpent: Number(currentSpent),
          yearMonth,
          overbudgetPolicy,
        },
      },
      {
        onSuccess: () => {
          showToast('예산 한도가 등록되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
      }
    );
  };

  const selectedItemForCheck = items.find((i) => i.categoryName === checkCategory);
  const eligibilityResult = selectedItemForCheck
    ? checkSpendEligibility(
        selectedItemForCheck.monthlyLimit,
        selectedItemForCheck.currentSpent,
        Number(checkExpense),
        selectedItemForCheck.overbudgetPolicy
      )
    : undefined;

  const columns: ResponsiveColumn<BudgetItemQuota>[] = [
    {
      key: 'yearMonth',
      header: '연월',
      render: (item) => <span className="font-mono text-xs text-slate-500">{item.yearMonth}</span>,
    },
    {
      key: 'categoryName',
      header: '예산 항목명',
      render: (item) => <span className="font-semibold text-slate-900">{item.categoryName}</span>,
    },
    {
      key: 'monthlyLimit',
      header: '월 한도액',
      align: 'right',
      render: (item) => (
        <Money amount={item.monthlyLimit} format="won" className="text-slate-700" />
      ),
    },
    {
      key: 'currentSpent',
      header: '현재 지출액',
      align: 'right',
      render: (item) => (
        <Money amount={item.currentSpent} format="won" className="text-slate-600" />
      ),
    },
    {
      key: 'remaining',
      header: '잔여 예산',
      align: 'right',
      render: (item) => {
        const remaining = calculateRemainingBudget(item.monthlyLimit, item.currentSpent);
        return (
          <Money
            amount={remaining}
            format="won"
            className={`font-bold ${remaining >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}
          />
        );
      },
    },
    {
      key: 'usageRate',
      header: '소진율',
      render: (item) => {
        const usageRate = calculateBudgetUsageRate(item.monthlyLimit, item.currentSpent);
        return (
          <div className="w-24">
            <div className="text-xs font-mono mb-1">{usageRate}%</div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${usageRate >= 100 ? 'bg-rose-500' : usageRate >= 85 ? 'bg-slate-400' : 'bg-emerald-500'}`}
                style={{ width: `${Math.min(100, usageRate)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'overbudgetPolicy',
      header: '초과 정책',
      align: 'center',
      render: (item) =>
        item.overbudgetPolicy === 'block' ? (
          <StatusBadge status="danger" size="sm">
            엄격 차단
          </StatusBadge>
        ) : (
          <StatusBadge status="warning" size="sm">
            경고 허용
          </StatusBadge>
        ),
    },
  ];

  const renderMobileCard = (item: BudgetItemQuota) => {
    const remaining = calculateRemainingBudget(item.monthlyLimit, item.currentSpent);
    const usageRate = calculateBudgetUsageRate(item.monthlyLimit, item.currentSpent);
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
        <p className="font-semibold text-slate-900">{item.categoryName}</p>
        <p className="text-xs font-mono text-slate-500">{item.yearMonth}</p>
        <p className="text-sm tabular-nums">
          잔여{' '}
          <Money
            amount={remaining}
            format="won"
            className={remaining >= 0 ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}
          />{' '}
          · 소진 {usageRate}%
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Wallet className="w-5 h-5" aria-hidden />}
        title="부서/항목별 월 예산 한도 통제기"
        description="간식비, 마케팅비, 소모품비 등 계정과목별 월 지출 한도를 설정하고 한도 초과 시 결재를 사전 차단하거나 경고합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            예산 항목 등록
          </Button>
        }
      />

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
        <h4 className="text-sm font-semibold text-slate-800">지출 결재 전 예산 한도 사전 시뮬레이션</h4>
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <select
            value={checkCategory}
            onChange={(e) => setCheckCategory(e.target.value)}
            className={FORM_CONTROL_CLASS}
          >
            <option value="">항목 선택...</option>
            {items.map((i) => (
              <option key={i.id} value={i.categoryName}>
                {i.categoryName} (잔여: {formatCurrency(i.monthlyLimit - i.currentSpent)})
              </option>
            ))}
          </select>
          <Input
            type="number"
            value={checkExpense}
            onChange={(e) => setCheckExpense(Number(e.target.value))}
            placeholder="지출 예정 금액"
            className="sm:w-40"
          />
          {eligibilityResult && (
            <div className="text-sm">
              {eligibilityResult.isAllowed ? (
                <span className="text-emerald-700 font-semibold">지출 승인 가능 (집행 후 잔여 예산 정상)</span>
              ) : (
                <span className="text-rose-700 font-semibold">{eligibilityResult.warningMessage}</span>
              )}
            </div>
          )}
        </div>
      </div>

      <StandardListView<BudgetItemQuota>
        data={items}
        columns={columns}
        keyExtractor={(item) => item.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '설정된 예산 한도가 없습니다',
          description: '새로운 예산 항목 및 월 한도액을 등록하여 지출 통제를 시작하세요.',
          actionLabel: '예산 항목 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="월 예산 한도 설정"
        description="항목별 월 한도·당월 지출·초과 정책을 등록합니다."
        onSubmit={handleRegister}
        submitLabel="예산 설정"
        maxWidth="lg"
      >
        <FormField label="예산 항목명" htmlFor="category-name" required>
          <Input
            id="category-name"
            type="text"
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            placeholder="예: 직원 복리후생비(간식)"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="월 한도액 (원)" htmlFor="monthly-limit">
            <Input
              id="monthly-limit"
              type="number"
              value={monthlyLimit}
              onChange={(e) => setMonthlyLimit(Number(e.target.value))}
            />
          </FormField>
          <FormField label="당월 누적 지출 (원)" htmlFor="current-spent">
            <Input
              id="current-spent"
              type="number"
              value={currentSpent}
              onChange={(e) => setCurrentSpent(Number(e.target.value))}
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="적용 연월" htmlFor="year-month">
            <Input
              id="year-month"
              type="month"
              value={yearMonth}
              onChange={(e) => setYearMonth(e.target.value)}
            />
          </FormField>
          <FormField label="초과 통제 정책" htmlFor="overbudget-policy">
            <select
              id="overbudget-policy"
              value={overbudgetPolicy}
              onChange={(e) => setOverbudgetPolicy(e.target.value as OverbudgetPolicy)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="block">결재 차단 (Block)</option>
              <option value="warn_only">경고 후 특별승인 허용 (Warn Only)</option>
            </select>
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};