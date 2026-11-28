import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Calculator, Plus } from 'lucide-react';
import {
  computeExpectedCash,
  computeDiscrepancy,
  validateReconciliationInput,
  type PosReconciliationRecord,
} from '../domain/posReconciliationEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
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

export const PosReconciliationListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [registerName, setRegisterName] = useState('메인 금고 1호');
  const [openingCash, setOpeningCash] = useState(100000);
  const [cashSales, setCashSales] = useState(0);
  const [cashRefunds, setCashRefunds] = useState(0);
  const [cashExpenses, setCashExpenses] = useState(0);
  const [actualCash, setActualCash] = useState(100000);
  const [notes, setNotes] = useState('');

  const { query } = useList<PosReconciliationRecord>({
    resource: 'daily_pos_reconciliations',
    sorters: [{ field: 'reconciled_at', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const reconciliations = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createReconciliation } = useCreate();

  const expected = computeExpectedCash(openingCash, cashSales, cashRefunds, cashExpenses);
  const discrepancy = computeDiscrepancy(expected, actualCash);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateReconciliationInput(registerName, openingCash, actualCash);
    if (!validation.isValid) {
      showToast(validation.error || '입력값을 확인해 주세요.', 'error');
      return;
    }

    createReconciliation(
      {
        resource: 'daily_pos_reconciliations',
        values: {
          register_name: registerName,
          opening_cash: openingCash,
          cash_sales: cashSales,
          cash_refunds: cashRefunds,
          cash_expenses: cashExpenses,
          expected_cash: expected,
          actual_cash: actualCash,
          difference: discrepancy.difference,
          status: discrepancy.status,
          notes,
          reconciled_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast('일일 시재금 마감이 저장되었습니다.', 'success');
          setIsModalOpen(false);
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '시재금 마감 저장 실패');
        },
      }
    );
  };

  const columns: ResponsiveColumn<PosReconciliationRecord>[] = [
    {
      key: 'reconciled_at',
      header: '일시',
      render: (rec) => (
        <span className="text-xs font-mono text-slate-500">
          {new Date(rec.reconciled_at).toLocaleString('ko-KR')}
        </span>
      ),
    },
    {
      key: 'register_name',
      header: '금고/포스',
      render: (rec) => <span className="font-medium text-slate-900">{rec.register_name}</span>,
    },
    {
      key: 'opening_cash',
      header: '개점 준비금',
      align: 'right',
      render: (rec) => (
        <Money amount={rec.opening_cash} format="won" className="text-slate-600" />
      ),
    },
    {
      key: 'expected_cash',
      header: '기대 시재액',
      align: 'right',
      render: (rec) => (
        <Money amount={rec.expected_cash} format="won" className="text-slate-700" />
      ),
    },
    {
      key: 'actual_cash',
      header: '실사 현금',
      align: 'right',
      render: (rec) => (
        <Money amount={rec.actual_cash} format="won" className="font-semibold text-slate-900" />
      ),
    },
    {
      key: 'difference',
      header: '차액(과부족)',
      align: 'right',
      render: (rec) => (
        <Money
          amount={rec.difference}
          format="won"
          showPositiveSign
          className={`font-bold ${
            rec.difference === 0 ? 'text-slate-600' : rec.difference > 0 ? 'text-blue-600' : 'text-rose-600'
          }`}
        />
      ),
    },
    {
      key: 'status',
      header: '상태',
      align: 'center',
      render: (rec) =>
        rec.difference === 0 ? (
          <StatusBadge status="success" dot>
            시재 일치
          </StatusBadge>
        ) : (
          <StatusBadge status="danger" dot>
            차액 발생
          </StatusBadge>
        ),
    },
  ];

  const renderMobileCard = (rec: PosReconciliationRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium text-slate-900">{rec.register_name}</p>
        {rec.difference === 0 ? (
          <StatusBadge status="success" size="sm" dot>
            시재 일치
          </StatusBadge>
        ) : (
          <StatusBadge status="danger" size="sm" dot>
            차액 발생
          </StatusBadge>
        )}
      </div>
      <p className="text-xs font-mono text-slate-500">
        {new Date(rec.reconciled_at).toLocaleString('ko-KR')}
      </p>
      <p className="text-sm font-bold tabular-nums">
        차액: <Money amount={rec.difference} format="won" showPositiveSign className="font-bold" />
      </p>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Calculator className="w-5 h-5" aria-hidden />}
        title="일일 현금 시재금 마감 및 금고 실사"
        description="당일 영업 시작 준비금과 현금 매출·지출 내역을 금고 실사액과 대조하여 마감합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 시재금 실사 등록
          </Button>
        }
      />

      <StandardListView<PosReconciliationRecord>
        data={reconciliations}
        columns={columns}
        keyExtractor={(rec) => rec.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 시재 마감 내역이 없습니다',
          description: '신규 마감 실사 버튼을 눌러 오늘 일일 시재를 점검하세요.',
          actionLabel: '신규 시재금 실사 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="신규 시재금 실사 마감"
        description="개점 준비금·현금 매출·지출과 실사 금액을 입력합니다."
        onSubmit={handleSubmit}
        submitLabel="마감 저장"
        maxWidth="lg"
      >
        <FormField label="포스/금고 식별명" htmlFor="register-name" required>
          <Input
            id="register-name"
            type="text"
            value={registerName}
            onChange={(e) => setRegisterName(e.target.value)}
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="개점 준비금(원)" htmlFor="opening-cash">
            <Input
              id="opening-cash"
              type="number"
              value={openingCash}
              onChange={(e) => setOpeningCash(Number(e.target.value))}
            />
          </FormField>
          <FormField label="현금 매출 합계(원)" htmlFor="cash-sales">
            <Input
              id="cash-sales"
              type="number"
              value={cashSales}
              onChange={(e) => setCashSales(Number(e.target.value))}
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="현금 환불 합계(원)" htmlFor="cash-refunds">
            <Input
              id="cash-refunds"
              type="number"
              value={cashRefunds}
              onChange={(e) => setCashRefunds(Number(e.target.value))}
            />
          </FormField>
          <FormField label="현금 소액 지출(원)" htmlFor="cash-expenses">
            <Input
              id="cash-expenses"
              type="number"
              value={cashExpenses}
              onChange={(e) => setCashExpenses(Number(e.target.value))}
            />
          </FormField>
        </div>
        <div className="p-3 bg-slate-50 rounded-lg">
          <div className="flex justify-between text-xs text-slate-500">
            <span>장부상 기대 시재:</span>
            <Money amount={expected} format="won" className="font-semibold text-slate-800" />
          </div>
        </div>
        <FormField label="실제 실사 금고 현금(원)" htmlFor="actual-cash" required>
          <Input
            id="actual-cash"
            type="number"
            value={actualCash}
            onChange={(e) => setActualCash(Number(e.target.value))}
            className="font-bold"
            required
          />
        </FormField>
        <div className="p-3 bg-slate-50 rounded-lg text-xs flex justify-between items-center">
          <span>차액 (실사 - 장부):</span>
          <span
            className={`font-bold tabular-nums ${
              discrepancy.difference === 0
                ? 'text-emerald-600'
                : discrepancy.difference > 0
                ? 'text-blue-600'
                : 'text-rose-600'
            }`}
          >
            {discrepancy.difference > 0 ? `+${discrepancy.difference}` : discrepancy.difference}원
          </span>
        </div>
        <FormField label="특이사항 메모" htmlFor="notes">
          <textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={`${FORM_CONTROL_CLASS} resize-none`}
            rows={2}
          />
        </FormField>
      </FormModal>
    </div>
  );
};