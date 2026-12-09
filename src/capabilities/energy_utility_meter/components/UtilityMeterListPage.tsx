import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Zap, Plus } from 'lucide-react';
import {
  computeUtilityUsage,
  computeUtilityCost,
  getUtilityUnitLabel,
  type UtilityMeterReadingRecord,
  type UtilityType,
} from '../domain/utilityMeterEngine';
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
import { toBusinessDateString } from '@/shared/utils/localDate';

const utilityTypeLabel = (t: UtilityType) =>
  t === 'ELECTRICITY' ? '전기' : t === 'WATER' ? '수도' : '가스';

export const UtilityMeterListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [zoneName, setZoneName] = useState('201호 음악연습실');
  const [utilityType, setUtilityType] = useState<UtilityType>('ELECTRICITY');
  const [meterSerial, setMeterSerial] = useState('MTR-8812');
  const [prevReading, setPrevReading] = useState(1200);
  const [currReading, setCurrReading] = useState(1450);
  const [unitPrice, setUnitPrice] = useState(150);
  const [billedMonth, setBilledMonth] = useState('2026-10');

  const { query } = useList<UtilityMeterReadingRecord>({
    resource: 'utility_meter_readings',
    sorters: [{ field: 'reading_date', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const readings = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createReading } = useCreate();

  const usageCalc = computeUtilityUsage(prevReading, currReading);
  const billedCost = usageCalc.isValid ? computeUtilityCost(usageCalc.usage, unitPrice) : 0;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!usageCalc.isValid) {
      showToast(usageCalc.error || '지침 수치 오류', 'error');
      return;
    }

    createReading(
      {
        resource: 'utility_meter_readings',
        values: {
          zone_name: zoneName.trim(),
          utility_type: utilityType,
          meter_serial: meterSerial.trim(),
          previous_reading: prevReading,
          current_reading: currReading,
          usage_amount: usageCalc.usage,
          unit_price: unitPrice,
          total_billed_amount: billedCost,
          reading_date: toBusinessDateString(),
          billed_month: billedMonth,
        },
      },
      {
        onSuccess: () => {
          showToast(
            `[${zoneName}] ${billedMonth}월 검침 기록 저장 완료 (${formatCurrency(billedCost)})`,
            'success'
          );
          setIsModalOpen(false);
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '검침 저장 실패');
        },
      }
    );
  };

  const columns: ResponsiveColumn<UtilityMeterReadingRecord>[] = [
    {
      key: 'billed_month',
      header: '과금월',
      render: (r) => <span className="font-mono font-medium text-slate-700">{r.billed_month}</span>,
    },
    {
      key: 'zone_name',
      header: '구역/호실명',
      render: (r) => <span className="font-semibold text-slate-800">{r.zone_name}</span>,
    },
    {
      key: 'utility_type',
      header: '검침 종목',
      render: (r) => (
        <StatusBadge status="neutral" size="sm">
          {utilityTypeLabel(r.utility_type)}
        </StatusBadge>
      ),
    },
    {
      key: 'previous_reading',
      header: '전월 지침',
      align: 'right',
      render: (r) => <span className="tabular-nums font-mono text-slate-400">{r.previous_reading}</span>,
    },
    {
      key: 'current_reading',
      header: '당월 지침',
      align: 'right',
      render: (r) => <span className="tabular-nums font-mono text-slate-600">{r.current_reading}</span>,
    },
    {
      key: 'usage_amount',
      header: '사용량',
      align: 'right',
      render: (r) => (
        <span className="tabular-nums font-mono font-bold text-slate-800">
          {r.usage_amount} {getUtilityUnitLabel(r.utility_type)}
        </span>
      ),
    },
    {
      key: 'unit_price',
      header: '단가',
      align: 'right',
      render: (r) => <span className="tabular-nums font-mono text-slate-500">{r.unit_price}원</span>,
    },
    {
      key: 'total_billed_amount',
      header: '부과 금액',
      align: 'right',
      render: (r) => (
        <Money amount={r.total_billed_amount} format="won" className="font-bold text-slate-900" />
      ),
    },
  ];

  const renderMobileCard = (record: UtilityMeterReadingRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex justify-between items-start gap-2">
        <div>
          <p className="font-semibold text-slate-900">{record.zone_name}</p>
          <p className="text-xs text-slate-500">{record.billed_month}</p>
        </div>
        <StatusBadge status="neutral" size="sm">
          {utilityTypeLabel(record.utility_type)}
        </StatusBadge>
      </div>
      <p className="text-sm font-bold">
        <Money amount={record.total_billed_amount} format="won" />
      </p>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Zap className="w-5 h-5" aria-hidden />}
        title="구역별 수도·전기 검침 및 관리비 분할 정산"
        description="호실별/스튜디오별 전기·수도 계량기 지침 차감 및 누진 단가 적용 관리비를 산출합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 계량기 검침 등록
          </Button>
        }
      />

      <StandardListView<UtilityMeterReadingRecord>
        data={readings}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 검침 내역이 없습니다',
          description: '신규 검침 등록 버튼을 눌러 첫 검침 지침을 기록하세요.',
          actionLabel: '신규 계량기 검침 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="당월 계량기 지침 입력 및 고지"
        description="구역·종목과 전월/당월 지침을 입력합니다."
        onSubmit={handleCreate}
        submitLabel="검침 저장"
        maxWidth="md"
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="구역/호실명" htmlFor="zone-name" required>
            <Input
              id="zone-name"
              type="text"
              value={zoneName}
              onChange={(e) => setZoneName(e.target.value)}
              placeholder="예: 301호 밴드실"
              required
            />
          </FormField>
          <FormField label="검침 종목" htmlFor="utility-type" required>
            <select
              id="utility-type"
              value={utilityType}
              onChange={(e) => {
                const t = e.target.value as UtilityType;
                setUtilityType(t);
                if (t === 'ELECTRICITY') setUnitPrice(150);
                else if (t === 'WATER') setUnitPrice(1200);
                else setUnitPrice(900);
              }}
              className={FORM_CONTROL_CLASS}
            >
              <option value="ELECTRICITY">전기 (kWh)</option>
              <option value="WATER">수도 (m³)</option>
              <option value="GAS">도시가스 (m³)</option>
            </select>
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="계량기 번호(S/N)" htmlFor="meter-serial">
            <Input
              id="meter-serial"
              type="text"
              value={meterSerial}
              onChange={(e) => setMeterSerial(e.target.value)}
              className="font-mono"
            />
          </FormField>
          <FormField label="부과 연월 (YYYY-MM)" htmlFor="billed-month">
            <Input
              id="billed-month"
              type="month"
              value={billedMonth}
              onChange={(e) => setBilledMonth(e.target.value)}
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="전월 지침" htmlFor="prev-reading">
            <Input
              id="prev-reading"
              type="number"
              value={prevReading}
              onChange={(e) => setPrevReading(Number(e.target.value))}
            />
          </FormField>
          <FormField label="당월 실사 지침" htmlFor="curr-reading" required>
            <Input
              id="curr-reading"
              type="number"
              value={currReading}
              onChange={(e) => setCurrReading(Number(e.target.value))}
              className="font-bold"
              required
            />
          </FormField>
        </div>
        <div className="p-3 bg-slate-50 rounded-lg space-y-1 text-xs">
          <div className="flex justify-between">
            <span>실사용량:</span>
            <span className="font-bold">
              {usageCalc.isValid ? `${usageCalc.usage} ${getUtilityUnitLabel(utilityType)}` : '지침 오류'}
            </span>
          </div>
          <div className="flex justify-between pt-1 border-t border-slate-200 text-sm font-bold text-slate-800">
            <span>부과 산출 금액:</span>
            <Money amount={billedCost} format="won" />
          </div>
        </div>
      </FormModal>
    </div>
  );
};