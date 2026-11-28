import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { LineChart, Plus } from 'lucide-react';
import {
  type MonthlyFinancialStatement,
  calculateOperatingIncome,
  calculateOperatingMargin,
  calculateTotalOpex,
  predictNextMonthCash,
} from '../domain/simplePlCashflowEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  Money,
  type ResponsiveColumn,
} from '@/shared/components/ui';

const SAFETY_CASH_THRESHOLD = 5_000_000;

export const SimplePlCashflowListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [yearMonth, setYearMonth] = useState('2026-10');
  const [revenue, setRevenue] = useState(12_000_000);
  const [cogs, setCogs] = useState(2_500_000);
  const [labor, setLabor] = useState(4_500_000);
  const [rent, setRent] = useState(1_500_000);
  const [utilities, setUtilities] = useState(400_000);
  const [marketing, setMarketing] = useState(300_000);
  const [others, setOthers] = useState(200_000);
  const [currentCash, setCurrentCash] = useState(8_000_000);
  const [expectedInflow, setExpectedInflow] = useState(10_000_000);
  const [expectedOutflow, setExpectedOutflow] = useState(9_000_000);

  const { query } = useList<MonthlyFinancialStatement>({
    resource: 'financial_statements',
    pagination: { pageSize: 24 },
  });

  const items = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createStatement } = useCreate();

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!yearMonth) {
      showToast('정산 연월을 입력해주세요.', 'error');
      return;
    }

    createStatement(
      {
        resource: 'financial_statements',
        values: {
          yearMonth,
          grossRevenue: Number(revenue),
          costOfGoodsSold: Number(cogs),
          operatingExpenses: {
            labor: Number(labor),
            rent: Number(rent),
            utilities: Number(utilities),
            marketing: Number(marketing),
            others: Number(others),
          },
          currentCashBalance: Number(currentCash),
          expectedInflowsNextMonth: Number(expectedInflow),
          expectedOutflowsNextMonth: Number(expectedOutflow),
        },
      },
      {
        onSuccess: () => {
          showToast('월간 손익 및 현금흐름 데이터가 저장되었습니다.', 'success');
          setIsModalOpen(false);
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '저장 실패');
        },
      }
    );
  };

  const columns: ResponsiveColumn<MonthlyFinancialStatement>[] = [
    {
      key: 'yearMonth',
      header: '정산 연월',
      render: (stmt) => <span className="font-bold text-slate-900">{stmt.yearMonth}</span>,
    },
    {
      key: 'grossRevenue',
      header: '총매출',
      render: (stmt) => <Money amount={stmt.grossRevenue} format="won" className="text-slate-700" />,
    },
    {
      key: 'costOfGoodsSold',
      header: '매출원가',
      render: (stmt) => <Money amount={stmt.costOfGoodsSold} format="won" className="text-slate-700" />,
    },
    {
      key: 'operatingExpenses',
      header: '총 판관비',
      render: (stmt) => (
        <Money amount={calculateTotalOpex(stmt.operatingExpenses)} format="won" className="text-slate-700" />
      ),
    },
    {
      key: 'operatingIncome',
      header: '영업이익 (이익률)',
      render: (stmt) => {
        const opIncome = calculateOperatingIncome(
          stmt.grossRevenue,
          stmt.costOfGoodsSold,
          stmt.operatingExpenses
        );
        const margin = calculateOperatingMargin(stmt.grossRevenue, opIncome);
        return (
          <span className={`font-semibold ${opIncome >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
            <Money amount={opIncome} format="won" className={opIncome >= 0 ? 'text-emerald-700' : 'text-rose-700'} /> (
            {margin}%)
          </span>
        );
      },
    },
    {
      key: 'currentCashBalance',
      header: '현재 잔고',
      render: (stmt) => (
        <Money amount={stmt.currentCashBalance} format="won" className="text-slate-700" />
      ),
    },
    {
      key: 'forecast',
      header: '차월말 예상 잔고',
      render: (stmt) => {
        const forecast = predictNextMonthCash(
          stmt.currentCashBalance,
          stmt.expectedInflowsNextMonth,
          stmt.expectedOutflowsNextMonth,
          SAFETY_CASH_THRESHOLD
        );
        return (
          <div className="space-y-1">
            <Money amount={forecast.projectedBalance} format="won" className="text-slate-800" />
            {forecast.isDeficitRisk ? (
              <StatusBadge status="danger" size="sm">
                안전잔고 부족 (
                <Money amount={-forecast.shortfallAmount} format="won" />)
              </StatusBadge>
            ) : (
              <StatusBadge status="success" size="sm">
                양호
              </StatusBadge>
            )}
          </div>
        );
      },
    },
  ];

  const renderMobileCard = (stmt: MonthlyFinancialStatement) => {
    const opIncome = calculateOperatingIncome(
      stmt.grossRevenue,
      stmt.costOfGoodsSold,
      stmt.operatingExpenses
    );
    const margin = calculateOperatingMargin(stmt.grossRevenue, opIncome);
    const forecast = predictNextMonthCash(
      stmt.currentCashBalance,
      stmt.expectedInflowsNextMonth,
      stmt.expectedOutflowsNextMonth,
      SAFETY_CASH_THRESHOLD
    );

    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 shadow-2xs text-sm">
        <p className="font-bold text-slate-900">{stmt.yearMonth}</p>
        <p className="text-slate-600">
          매출 <Money amount={stmt.grossRevenue} format="won" />
        </p>
        <p className={`font-semibold ${opIncome >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
          영업이익 <Money amount={opIncome} format="won" /> ({margin}%)
        </p>
        <p className="text-slate-600">
          현재 잔고 <Money amount={stmt.currentCashBalance} format="won" />
        </p>
        <p className="text-slate-800">
          차월말 예상 <Money amount={forecast.projectedBalance} format="won" />
        </p>
        {forecast.isDeficitRisk ? (
          <StatusBadge status="danger" size="sm">
            안전잔고 부족
          </StatusBadge>
        ) : (
          <StatusBadge status="success" size="sm">
            양호
          </StatusBadge>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<LineChart className="w-5 h-5" aria-hidden />}
        title="매장 간이 손익계산서 & 현금흐름 예측기"
        description="월별 매출·원가·판관비로 영업이익을 산출하고, 다음 달 현금 잔고 소진(Burn-Rate)을 사전 예측합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            손익 전표 저장
          </Button>
        }
      />

      <StandardListView<MonthlyFinancialStatement>
        data={items}
        columns={columns}
        keyExtractor={(stmt) => stmt.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '정산 연월 검색',
          searchFields: ['yearMonth'],
        }}
        emptyState={{
          title: '등록된 손익 데이터가 없습니다',
          description: '월간 손익 전표를 등록하면 현금흐름 예측을 확인할 수 있습니다.',
          actionLabel: '손익 전표 저장',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="월간 손익·현금흐름 입력"
        description="정산 연월과 손익·현금 관련 수치를 입력합니다."
        onSubmit={handleRegister}
        submitLabel="저장"
        maxWidth="2xl"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <FormField label="정산 연월 (YYYY-MM)" htmlFor="year-month" required>
            <Input
              id="year-month"
              type="month"
              value={yearMonth}
              onChange={(e) => setYearMonth(e.target.value)}
              required
            />
          </FormField>
          <FormField label="총매출액 (원)" htmlFor="revenue" required>
            <Input
              id="revenue"
              type="number"
              value={revenue}
              onChange={(e) => setRevenue(Number(e.target.value))}
              className="tabular-nums"
              required
            />
          </FormField>
          <FormField label="매출원가 (원)" htmlFor="cogs" required>
            <Input
              id="cogs"
              type="number"
              value={cogs}
              onChange={(e) => setCogs(Number(e.target.value))}
              className="tabular-nums"
              required
            />
          </FormField>
          <FormField label="인건비 (원)" htmlFor="labor" required>
            <Input
              id="labor"
              type="number"
              value={labor}
              onChange={(e) => setLabor(Number(e.target.value))}
              className="tabular-nums"
              required
            />
          </FormField>
          <FormField label="임차료 (원)" htmlFor="rent" required>
            <Input
              id="rent"
              type="number"
              value={rent}
              onChange={(e) => setRent(Number(e.target.value))}
              className="tabular-nums"
              required
            />
          </FormField>
          <FormField label="관리비/공과금 (원)" htmlFor="utilities" required>
            <Input
              id="utilities"
              type="number"
              value={utilities}
              onChange={(e) => setUtilities(Number(e.target.value))}
              className="tabular-nums"
              required
            />
          </FormField>
          <FormField label="현재 보유 현금 (원)" htmlFor="current-cash" required>
            <Input
              id="current-cash"
              type="number"
              value={currentCash}
              onChange={(e) => setCurrentCash(Number(e.target.value))}
              className="tabular-nums"
              required
            />
          </FormField>
          <FormField label="차월 예상 유입 (원)" htmlFor="expected-inflow" required>
            <Input
              id="expected-inflow"
              type="number"
              value={expectedInflow}
              onChange={(e) => setExpectedInflow(Number(e.target.value))}
              className="tabular-nums"
              required
            />
          </FormField>
          <FormField label="차월 예상 지출 (원)" htmlFor="expected-outflow" required>
            <Input
              id="expected-outflow"
              type="number"
              value={expectedOutflow}
              onChange={(e) => setExpectedOutflow(Number(e.target.value))}
              className="tabular-nums"
              required
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};