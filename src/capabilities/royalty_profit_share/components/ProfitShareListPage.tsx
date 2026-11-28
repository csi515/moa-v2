import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { PieChart, Plus } from 'lucide-react';
import {
  computeProfitDistribution,
  type ProfitShareRecord,
  type EquityPartner,
} from '../domain/profitShareEngine';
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
  type StatusBadgeTone,
} from '@/shared/components/ui';

const DEFAULT_PARTNERS: EquityPartner[] = [
  { partner_id: 'p-1', partner_name: '김공동대표', equity_ratio_percent: 60 },
  { partner_id: 'p-2', partner_name: '이공동대표', equity_ratio_percent: 40 },
];

const CONFIRM_META: { label: string; tone: StatusBadgeTone } = {
  label: '확정 배당완료',
  tone: 'success',
};

export const ProfitShareListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [month, setMonth] = useState('2026-10');
  const [totalRevenue, setTotalRevenue] = useState(35000000);
  const [totalExpenses, setTotalExpenses] = useState(15000000);
  const [reserveRate, setReserveRate] = useState(10);

  const { query } = useList<ProfitShareRecord>({
    resource: 'profit_share_distributions',
    sorters: [{ field: 'settlement_month', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const distributions = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createRecord } = useCreate();
  const { mutate: updateRecord } = useUpdate();

  const preview = computeProfitDistribution(totalRevenue, totalExpenses, reserveRate, DEFAULT_PARTNERS);

  const resetForm = () => {
    setMonth('2026-10');
    setTotalRevenue(35000000);
    setTotalExpenses(15000000);
    setReserveRate(10);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createRecord(
      {
        resource: 'profit_share_distributions',
        values: {
          settlement_month: month,
          total_revenue: totalRevenue,
          total_expenses: totalExpenses,
          net_profit: preview.netProfit,
          reserve_rate_percent: reserveRate,
          reserve_amount: preview.reserveAmount,
          distributable_profit: preview.distributableProfit,
          distributions: preview.distributions,
          is_confirmed: false,
          settled_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`${month}월 파트너 손익 배당안이 등록되었습니다.`, 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '배당안 등록 실패');
        },
      }
    );
  };

  const handleConfirm = (rec: ProfitShareRecord) => {
    updateRecord(
      {
        resource: 'profit_share_distributions',
        id: rec.id,
        values: { is_confirmed: true },
      },
      {
        onSuccess: () => {
          showToast(`[${rec.settlement_month}월] 동업자 배당이 최종 확정되었습니다.`, 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '배당 확정 실패');
        },
      }
    );
  };

  const renderConfirmCell = (d: ProfitShareRecord) =>
    d.is_confirmed ? (
      <StatusBadge status={CONFIRM_META.tone} size="sm" dot>
        {CONFIRM_META.label}
      </StatusBadge>
    ) : (
      <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => handleConfirm(d)}>
        배당 확정 서명
      </Button>
    );

  const columns: ResponsiveColumn<ProfitShareRecord>[] = [
    {
      key: 'settlement_month',
      header: '정산 연월',
      render: (d) => <span className="font-mono font-bold text-slate-800">{d.settlement_month}</span>,
    },
    {
      key: 'total_revenue',
      header: '총매출액',
      align: 'right',
      render: (d) => <Money amount={d.total_revenue} format="won" className="font-medium" />,
    },
    {
      key: 'total_expenses',
      header: '총운영비용',
      align: 'right',
      render: (d) => (
        <Money amount={d.total_expenses} format="won" className="text-slate-500" />
      ),
    },
    {
      key: 'net_profit',
      header: '당월 순이익',
      align: 'right',
      render: (d) => (
        <Money amount={d.net_profit} format="won" className="font-bold text-slate-900" />
      ),
    },
    {
      key: 'reserve_amount',
      header: '사내 유보금',
      align: 'right',
      render: (d) => (
        <span className="text-xs text-slate-500">
          <Money amount={d.reserve_amount} format="won" /> ({d.reserve_rate_percent}%)
        </span>
      ),
    },
    {
      key: 'distributions',
      header: '파트너별 배당 안분 내역',
      render: (d) => (
        <div className="space-y-1 text-xs">
          {d.distributions.map((dist) => (
            <div key={dist.partner_id} className="flex justify-between gap-3">
              <span className="font-semibold text-slate-700">
                {dist.partner_name} ({dist.equity_ratio_percent}%)
              </span>
              <Money amount={dist.dividend_amount} format="won" className="font-bold text-slate-800" />
            </div>
          ))}
        </div>
      ),
    },
    {
      key: 'is_confirmed',
      header: '확정 여부',
      align: 'center',
      render: (d) => renderConfirmCell(d),
    },
  ];

  const renderMobileCard = (d: ProfitShareRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono font-bold text-slate-900">{d.settlement_month}</p>
          <p className="text-sm font-bold text-slate-800 mt-1">
            순이익 <Money amount={d.net_profit} format="won" />
          </p>
        </div>
        {d.is_confirmed ? (
          <StatusBadge status={CONFIRM_META.tone} size="sm" dot>
            {CONFIRM_META.label}
          </StatusBadge>
        ) : (
          <StatusBadge status="warning" size="sm">
            미확정
          </StatusBadge>
        )}
      </div>
      <div className="text-xs space-y-1">
        {d.distributions.map((dist) => (
          <div key={dist.partner_id} className="flex justify-between">
            <span className="text-slate-600">{dist.partner_name}</span>
            <Money amount={dist.dividend_amount} format="won" className="font-semibold" />
          </div>
        ))}
      </div>
      {!d.is_confirmed && (
        <div className="pt-2 border-t border-slate-100">{renderConfirmCell(d)}</div>
      )}
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<PieChart className="w-5 h-5" aria-hidden />}
        title="동업자·파트너 지분별 손익 안분 계산기"
        description="월간 총매출-총지출 순이익에서 비상 유보금을 공제한 후 약정 지분율(6:4 등)에 따라 배당액을 안분합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 월간 손익 배당안 산출
          </Button>
        }
      />

      <StandardListView<ProfitShareRecord>
        data={distributions}
        columns={columns}
        keyExtractor={(d) => d.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        paginated={{ pageSize: 20 }}
        emptyState={{
          title: '등록된 손익 안분 배당 내역이 없습니다',
          description: '월간 매출·비용을 입력해 첫 배당안을 산출할 수 있습니다.',
          actionLabel: '신규 월간 손익 배당안 산출',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="당월 파트너 손익 배당안 산출"
        description="정산 연월과 손익 수치를 입력하면 지분율에 따른 배당 미리보기를 확인할 수 있습니다."
        onSubmit={handleCreate}
        submitLabel="배당안 등록"
        maxWidth="md"
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="정산 대상 연월" htmlFor="settlement-month" required>
            <Input
              id="settlement-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="font-mono"
              required
            />
          </FormField>
          <FormField label="유보금 비율 (%)" htmlFor="reserve-rate">
            <Input
              id="reserve-rate"
              type="number"
              value={reserveRate}
              onChange={(e) => setReserveRate(Number(e.target.value))}
              className="font-bold tabular-nums"
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="총매출액(원)" htmlFor="total-revenue" required>
            <Input
              id="total-revenue"
              type="number"
              value={totalRevenue}
              onChange={(e) => setTotalRevenue(Number(e.target.value))}
              className="font-bold tabular-nums"
              required
            />
          </FormField>
          <FormField label="총운영비용(원)" htmlFor="total-expenses" required>
            <Input
              id="total-expenses"
              type="number"
              value={totalExpenses}
              onChange={(e) => setTotalExpenses(Number(e.target.value))}
              className="font-bold tabular-nums"
              required
            />
          </FormField>
        </div>
        <div className="p-3 bg-slate-50 rounded-lg space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span>당월 순이익:</span>
            <Money amount={preview.netProfit} format="won" className="font-bold text-slate-800" />
          </div>
          <div className="flex justify-between">
            <span>사내 유보금 ({reserveRate}%):</span>
            <Money amount={-preview.reserveAmount} format="won" className="font-semibold text-slate-500" />
          </div>
          <div className="flex justify-between font-bold text-slate-700">
            <span>배당 대상 순익:</span>
            <Money amount={preview.distributableProfit} format="won" />
          </div>
          <div className="pt-2 border-t border-slate-200 space-y-1">
            {preview.distributions.map((p) => (
              <div key={p.partner_id} className="flex justify-between font-semibold">
                <span>
                  {p.partner_name} ({p.equity_ratio_percent}%):
                </span>
                <Money amount={p.dividend_amount} format="won" className="text-emerald-700 font-bold" />
              </div>
            ))}
          </div>
        </div>
      </FormModal>
    </div>
  );
};