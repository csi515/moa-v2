import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Store, Plus, Calculator } from 'lucide-react';
import {
  computeMonthlySubleaseSettlement,
  validateContractDates,
  type SubleaseContractRecord,
  type SubleaseFeeType,
} from '../domain/subleaseEngine';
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

const FEE_TYPE_LABELS: Record<SubleaseFeeType, string> = {
  FIXED_RENT: '고정 월세',
  REVENUE_SHARE: '매출 % 수수료',
  HYBRID: '하이브리드',
};

export const SubleaseListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [subtenantName, setSubtenantName] = useState('');
  const [spaceDescription, setSpaceDescription] = useState('');
  const [feeType, setFeeType] = useState<SubleaseFeeType>('FIXED_RENT');
  const [deposit, setDeposit] = useState(5000000);
  const [fixedRent, setFixedRent] = useState(700000);
  const [revenueShare, setRevenueShare] = useState(15);
  const [utilityFee, setUtilityFee] = useState(100000);
  const [contractStart, setContractStart] = useState('2026-01-01');
  const [contractEnd, setContractEnd] = useState('2026-12-31');

  const [selectedContract, setSelectedContract] = useState<SubleaseContractRecord | null>(null);
  const [simulationRevenue, setSimulationRevenue] = useState(5000000);

  const { query } = useList<SubleaseContractRecord>({
    resource: 'sublease_contracts',
    sorters: [{ field: 'contract_start', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const contracts = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createContract } = useCreate();

  const resetCreateForm = () => {
    setSubtenantName('');
    setSpaceDescription('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subtenantName.trim()) {
      showToast('입점 사업자명을 입력해 주세요.', 'error');
      return;
    }
    const dateCheck = validateContractDates(contractStart, contractEnd);
    if (!dateCheck.isValid) {
      showToast(dateCheck.error || '계약 기간 오류', 'error');
      return;
    }

    createContract(
      {
        resource: 'sublease_contracts',
        values: {
          subtenant_name: subtenantName.trim(),
          space_description: spaceDescription.trim() || '매장 내 지정 구역',
          fee_type: feeType,
          deposit_amount: deposit,
          fixed_monthly_rent: fixedRent,
          revenue_share_percent: revenueShare,
          utility_fixed_fee: utilityFee,
          contract_start: contractStart,
          contract_end: contractEnd,
          is_active: true,
        },
      },
      {
        onSuccess: () => {
          showToast(`[${subtenantName}] 샵인샵 전대차 계약이 등록되었습니다.`, 'success');
          setIsModalOpen(false);
          resetCreateForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '계약 등록 실패');
        },
      }
    );
  };

  const openSettlement = (c: SubleaseContractRecord) => {
    setSelectedContract(c);
    setSimulationRevenue(5000000);
  };

  const settlementPreview = selectedContract
    ? computeMonthlySubleaseSettlement(selectedContract, simulationRevenue)
    : null;

  const columns: ResponsiveColumn<SubleaseContractRecord>[] = [
    {
      key: 'subtenant_name',
      header: '입점 사업자명',
      render: (c) => <span className="font-semibold text-slate-800">{c.subtenant_name}</span>,
    },
    {
      key: 'space_description',
      header: '입점 구역/위치',
      render: (c) => <span className="text-slate-600">{c.space_description}</span>,
    },
    {
      key: 'fee_type',
      header: '정산 방식',
      render: (c) => (
        <StatusBadge status="neutral" size="sm">
          {FEE_TYPE_LABELS[c.fee_type]}
        </StatusBadge>
      ),
    },
    {
      key: 'deposit_amount',
      header: '보증금',
      align: 'right',
      render: (c) => <Money amount={c.deposit_amount} format="won" />,
    },
    {
      key: 'fixed_monthly_rent',
      header: '월 임대료 / 요율',
      align: 'right',
      render: (c) => (
        <span className="font-medium">
          {c.fee_type === 'FIXED_RENT' ? (
            <Money amount={c.fixed_monthly_rent} format="won" />
          ) : (
            `${c.revenue_share_percent}%`
          )}
        </span>
      ),
    },
    {
      key: 'contract_start',
      header: '계약 기간',
      render: (c) => (
        <span className="text-slate-500 text-xs">
          {c.contract_start} ~ {c.contract_end}
        </span>
      ),
    },
    {
      key: 'id',
      header: '정산 계산',
      align: 'right',
      render: (c) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          leftIcon={<Calculator className="w-3.5 h-3.5" aria-hidden />}
          onClick={() => openSettlement(c)}
        >
          월 정산 계산
        </Button>
      ),
    },
  ];

  const renderMobileCard = (c: SubleaseContractRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{c.subtenant_name}</p>
          <p className="text-sm text-slate-600 mt-0.5">{c.space_description}</p>
        </div>
        <StatusBadge status="neutral" size="sm">
          {FEE_TYPE_LABELS[c.fee_type]}
        </StatusBadge>
      </div>
      <p className="text-xs text-slate-500">
        {c.contract_start} ~ {c.contract_end}
      </p>
      <div className="pt-2 border-t border-slate-100">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          leftIcon={<Calculator className="w-3.5 h-3.5" aria-hidden />}
          onClick={() => openSettlement(c)}
        >
          월 정산 계산
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Store className="w-5 h-5" aria-hidden />}
        title="샵인샵 전대차 계약 및 매출 쉐어 정산"
        description="매장 내 네일/카페/에스테틱 입점 전대차 계약과 월별 수수료·공과금 안분을 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 전대차 계약 등록
          </Button>
        }
      />

      <StandardListView<SubleaseContractRecord>
        data={contracts}
        columns={columns}
        keyExtractor={(c) => c.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '입점 사업자·구역 검색',
          searchFields: ['subtenant_name', 'space_description'],
        }}
        emptyState={{
          title: '등록된 샵인샵 계약이 없습니다',
          description: '전대차 계약을 등록하면 월별 정산 시뮬레이션을 사용할 수 있습니다.',
          actionLabel: '신규 전대차 계약 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={Boolean(selectedContract)}
        onClose={() => setSelectedContract(null)}
        title={
          selectedContract
            ? `[${selectedContract.subtenant_name}] 월 정산 산출`
            : '월 정산 산출'
        }
        onSubmit={(e) => {
          e.preventDefault();
          setSelectedContract(null);
        }}
        submitLabel="닫기"
        cancelLabel="취소"
        maxWidth="sm"
      >
        {selectedContract && settlementPreview ? (
          <>
            <FormField label="당월 입점 매장 총매출액(원)" htmlFor="sim-revenue">
              <Input
                id="sim-revenue"
                type="number"
                value={simulationRevenue}
                onChange={(e) => setSimulationRevenue(Number(e.target.value))}
                className="font-bold tabular-nums"
              />
            </FormField>
            <div className="p-3 bg-slate-50 rounded-lg space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">기본 임대료:</span>
                <Money amount={settlementPreview.baseRent} format="won" className="font-semibold" />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">매출 쉐어 수수료:</span>
                <Money amount={settlementPreview.commissionFee} format="won" className="font-semibold" />
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">공과금/관리비:</span>
                <Money amount={settlementPreview.utilityFee} format="won" className="font-semibold" />
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-slate-900">
                <span>최종 청구 총액:</span>
                <Money amount={settlementPreview.totalSettlementAmount} format="won" />
              </div>
            </div>
          </>
        ) : null}
      </FormModal>

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetCreateForm();
        }}
        title="신규 샵인샵 전대차 계약 등록"
        onSubmit={handleCreate}
        submitLabel="계약 저장"
        maxWidth="md"
      >
        <FormField label="입점 사업자/브랜드명" htmlFor="subtenant-name" required>
          <Input
            id="subtenant-name"
            type="text"
            value={subtenantName}
            onChange={(e) => setSubtenantName(e.target.value)}
            placeholder="예: 루미네일"
            required
          />
        </FormField>
        <FormField label="입점 구역 및 면적" htmlFor="space-desc">
          <Input
            id="space-desc"
            type="text"
            value={spaceDescription}
            onChange={(e) => setSpaceDescription(e.target.value)}
            placeholder="예: 1층 데스크 우측 네일존 (12㎡)"
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="정산 형태" htmlFor="fee-type" required>
            <select
              id="fee-type"
              value={feeType}
              onChange={(e) => setFeeType(e.target.value as SubleaseFeeType)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="FIXED_RENT">월 고정 임대료</option>
              <option value="REVENUE_SHARE">매출 % 수수료</option>
              <option value="HYBRID">하이브리드 (최저보장+%)</option>
            </select>
          </FormField>
          <FormField label="임대 보증금(원)" htmlFor="deposit">
            <Input
              id="deposit"
              type="number"
              value={deposit}
              onChange={(e) => setDeposit(Number(e.target.value))}
              className="font-bold tabular-nums"
            />
          </FormField>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <FormField label="월 고정세(원)" htmlFor="fixed-rent">
            <Input
              id="fixed-rent"
              type="number"
              value={fixedRent}
              onChange={(e) => setFixedRent(Number(e.target.value))}
              className="text-xs font-bold tabular-nums"
            />
          </FormField>
          <FormField label="매출요율(%)" htmlFor="revenue-share">
            <Input
              id="revenue-share"
              type="number"
              value={revenueShare}
              onChange={(e) => setRevenueShare(Number(e.target.value))}
              className="text-xs font-bold tabular-nums"
            />
          </FormField>
          <FormField label="공과금(원)" htmlFor="utility-fee">
            <Input
              id="utility-fee"
              type="number"
              value={utilityFee}
              onChange={(e) => setUtilityFee(Number(e.target.value))}
              className="text-xs font-bold tabular-nums"
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="계약 시작일" htmlFor="contract-start">
            <Input
              id="contract-start"
              type="date"
              value={contractStart}
              onChange={(e) => setContractStart(e.target.value)}
            />
          </FormField>
          <FormField label="계약 종료일" htmlFor="contract-end">
            <Input
              id="contract-end"
              type="date"
              value={contractEnd}
              onChange={(e) => setContractEnd(e.target.value)}
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};