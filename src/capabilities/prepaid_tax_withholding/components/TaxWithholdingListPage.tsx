import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Percent, Plus } from 'lucide-react';
import {
  calculateWithholdingTax,
  validatePaymentInput,
  type WithholdingTaxRecord,
} from '../domain/taxWithholdingEngine';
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
  Money,
  type ResponsiveColumn,
} from '@/shared/components/ui';

export const TaxWithholdingListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [freelancerName, setFreelancerName] = useState('');
  const [grossPay, setGrossPay] = useState(2500000);
  const [paymentMonth, setPaymentMonth] = useState('2026-10');

  const { query } = useList<WithholdingTaxRecord>({
    resource: 'withholding_tax_ledgers',
    sorters: [{ field: 'payment_month', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const ledgers = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createLedger } = useCreate();
  const { mutate: updateLedger } = useUpdate();

  const preview = calculateWithholdingTax(grossPay);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validatePaymentInput(freelancerName, grossPay, paymentMonth);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    createLedger(
      {
        resource: 'withholding_tax_ledgers',
        values: {
          freelancer_id: `free-${Date.now().toString().slice(-4)}`,
          freelancer_name: freelancerName.trim(),
          payment_month: paymentMonth,
          gross_pay: grossPay,
          income_tax: preview.incomeTax,
          local_tax: preview.localTax,
          total_tax: preview.totalTax,
          net_pay: preview.netPay,
          paid_at: new Date().toISOString(),
          is_remitted: false,
        },
      },
      {
        onSuccess: () => {
          showToast(
            `[${freelancerName}] 3.3% 원천징수 등록 (실지급: ${formatCurrency(preview.netPay)})`,
            'success'
          );
          setIsModalOpen(false);
          setFreelancerName('');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '등록 실패');
        },
      }
    );
  };

  const handleToggleRemit = (ledger: WithholdingTaxRecord) => {
    updateLedger(
      {
        resource: 'withholding_tax_ledgers',
        id: ledger.id,
        values: { is_remitted: !ledger.is_remitted },
      },
      {
        onSuccess: () => {
          showToast(
            `세무서 신고납부 상태가 ${!ledger.is_remitted ? '완료' : '미납'}로 변경되었습니다.`,
            'success'
          );
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '상태 변경 실패');
        },
      }
    );
  };

  const renderRemitAction = (l: WithholdingTaxRecord) => (
    <div className="flex flex-col items-center gap-1.5">
      <StatusBadge status={l.is_remitted ? 'success' : 'warning'} size="sm" dot>
        {l.is_remitted ? '신고납부 완료' : '미납 (신고예정)'}
      </StatusBadge>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        onClick={() => handleToggleRemit(l)}
      >
        상태 전환
      </Button>
    </div>
  );

  const columns: ResponsiveColumn<WithholdingTaxRecord>[] = [
    {
      key: 'payment_month',
      header: '지급 연월',
      render: (l) => <span className="font-mono font-medium">{l.payment_month}</span>,
    },
    {
      key: 'freelancer_name',
      header: '소득자',
      render: (l) => <span className="font-semibold text-slate-900">{l.freelancer_name}</span>,
    },
    {
      key: 'gross_pay',
      header: '세전 총액',
      align: 'right',
      render: (l) => <Money amount={l.gross_pay} format="won" />,
    },
    {
      key: 'income_tax',
      header: '소득세(3%)',
      align: 'right',
      render: (l) => <Money amount={l.income_tax} format="won" className="text-slate-500" />,
    },
    {
      key: 'local_tax',
      header: '지방세(0.3%)',
      align: 'right',
      render: (l) => <Money amount={l.local_tax} format="won" className="text-slate-500" />,
    },
    {
      key: 'net_pay',
      header: '차인 실지급액',
      align: 'right',
      render: (l) => (
        <Money amount={l.net_pay} format="won" className="font-bold text-teal-800" />
      ),
    },
    {
      key: 'is_remitted',
      header: '세무 신고',
      align: 'center',
      render: (l) => renderRemitAction(l),
    },
  ];

  const renderMobileCard = (l: WithholdingTaxRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{l.freelancer_name}</p>
          <p className="text-xs font-mono text-slate-500 mt-0.5">{l.payment_month}</p>
        </div>
        <StatusBadge status={l.is_remitted ? 'success' : 'warning'} size="sm" dot>
          {l.is_remitted ? '납부 완료' : '미납'}
        </StatusBadge>
      </div>
      <p className="text-sm">
        세전 <Money amount={l.gross_pay} format="won" /> → 실지급{' '}
        <Money amount={l.net_pay} format="won" className="font-bold text-teal-800" />
      </p>
      <div className="pt-2">{renderRemitAction(l)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Percent className="w-5 h-5" aria-hidden />}
        title="강사·프리랜서 3.3% 사업소득세 원천징수 원장"
        description="강사료 및 프리랜서 정산 시 소득세·지방소득세 원단위 절사 공제와 지급명세를 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 원천징수 정산 등록
          </Button>
        }
      />

      <StandardListView<WithholdingTaxRecord>
        data={ledgers}
        columns={columns}
        keyExtractor={(l) => l.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 원천징수 내역이 없습니다',
          description: '강사료 정산 시 3.3% 원천징수 원장을 등록하세요.',
          actionLabel: '신규 원천징수 정산 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setFreelancerName('');
        }}
        title="신규 강사료 3.3% 원천징수 등록"
        description="지급 연월과 세전 총액을 입력하면 공제액이 미리 계산됩니다."
        onSubmit={handleCreate}
        submitLabel="정산 저장"
        maxWidth="md"
      >
        <FormField label="프리랜서/강사 성명" htmlFor="tax-freelancer" required>
          <Input
            id="tax-freelancer"
            type="text"
            value={freelancerName}
            onChange={(e) => setFreelancerName(e.target.value)}
            placeholder="예: 김선생"
            className="font-semibold"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="지급 대상 연월" htmlFor="tax-month" required>
            <Input
              id="tax-month"
              type="month"
              value={paymentMonth}
              onChange={(e) => setPaymentMonth(e.target.value)}
              className="font-mono"
              required
            />
          </FormField>
          <FormField label="세전 지급 총액(원)" htmlFor="tax-gross" required>
            <Input
              id="tax-gross"
              type="number"
              value={grossPay}
              onChange={(e) => setGrossPay(Number(e.target.value))}
              className="font-bold tabular-nums"
              required
            />
          </FormField>
        </div>
        <div className="p-3 bg-teal-50 rounded-lg space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span>소득세 (3.0% 원단위 절사):</span>
            <Money amount={-preview.incomeTax} format="won" className="font-semibold text-rose-700" />
          </div>
          <div className="flex justify-between">
            <span>지방소득세 (0.3% 원단위 절사):</span>
            <Money amount={-preview.localTax} format="won" className="font-semibold text-rose-700" />
          </div>
          <div className="pt-2 border-t border-teal-100 flex justify-between text-sm font-bold text-teal-900">
            <span>강사 실지급액:</span>
            <Money amount={preview.netPay} format="won" />
          </div>
        </div>
      </FormModal>
    </div>
  );
};