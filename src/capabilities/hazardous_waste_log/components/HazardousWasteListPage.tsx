import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { AlertOctagon, Plus, ShieldAlert } from 'lucide-react';
import {
  calculateStorageLimitDday,
  validateDischargeInput,
  type WasteDischargeRecord,
  type WasteCategory,
  type WasteContainerStatus,
} from '../domain/hazardousWasteEngine';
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
  type ResponsiveColumn,
  type StatusBadgeTone,
} from '@/shared/components/ui';
import { toBusinessDateString } from '@/shared/utils/localDate';

const WASTE_STATUS_META: Record<WasteContainerStatus, { label: string; tone: StatusBadgeTone }> = {
  STORING: { label: '보관 적재중', tone: 'warning' },
  SEALED: { label: '용기 밀봉완료', tone: 'info' },
  HANDED_OVER: { label: '수거 인계완료', tone: 'success' },
};

const getCategoryLabel = (cat: WasteCategory) => {
  switch (cat) {
    case 'INFECTIOUS_NEEDLE':
      return '손상성 (주사바늘/침)';
    case 'INFECTIOUS_GENERAL':
      return '일반 의료 (거즈/붕대)';
    case 'CHEMICAL_REAGENT':
      return '화학 폐약제 (염색/파마)';
    case 'MEDICATION_EXPIRED':
      return '폐의약품';
  }
};

export const HazardousWasteListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [containerCode, setContainerCode] = useState('');
  const [category, setCategory] = useState<WasteCategory>('INFECTIOUS_NEEDLE');
  const [weightKg, setWeightKg] = useState(1.5);
  const [firstDate, setFirstDate] = useState(toBusinessDateString());

  const { query } = useList<WasteDischargeRecord>({
    resource: 'waste_discharge_logs',
    sorters: [{ field: 'first_discharge_date', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const records = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createRecord } = useCreate();
  const { mutate: updateRecord } = useUpdate();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateDischargeInput(containerCode, weightKg);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    createRecord(
      {
        resource: 'waste_discharge_logs',
        values: {
          container_code: containerCode.trim(),
          category,
          weight_kg: weightKg,
          first_discharge_date: firstDate,
          status: 'STORING',
        },
      },
      {
        onSuccess: () => {
          showToast(`용기 [${containerCode}] 배출 등록 완료`, 'success');
          setIsModalOpen(false);
          setContainerCode('');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '등록 실패');
        },
      }
    );
  };

  const handleStatusChange = (record: WasteDischargeRecord, nextStatus: WasteContainerStatus) => {
    updateRecord(
      {
        resource: 'waste_discharge_logs',
        id: record.id,
        values: {
          status: nextStatus,
          sealed_date: nextStatus === 'SEALED' ? toBusinessDateString() : record.sealed_date,
          handed_over_date:
            nextStatus === 'HANDED_OVER' ? toBusinessDateString() : undefined,
          collector_name: nextStatus === 'HANDED_OVER' ? '한국의료폐기물공사' : undefined,
        },
      },
      {
        onSuccess: () => {
          showToast(`용기 상태가 [${nextStatus}]로 변경되었습니다.`, 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '상태 변경 실패');
        },
      }
    );
  };

  const renderStatusBadge = (status: WasteContainerStatus) => {
    const meta = WASTE_STATUS_META[status];
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const renderDeadline = (r: WasteDischargeRecord) => {
    if (r.status === 'HANDED_OVER') {
      return <span className="text-xs text-slate-400">인계 완료됨</span>;
    }
    const dday = calculateStorageLimitDday(r.first_discharge_date, 15);
    if (dday.isOverdue) {
      return (
        <span className="text-xs text-rose-700 font-bold inline-flex items-center gap-1">
          <ShieldAlert className="w-3.5 h-3.5" aria-hidden />
          기한초과 ({Math.abs(dday.daysRemaining)}일)
        </span>
      );
    }
    return (
      <span className="text-xs text-amber-800 font-medium">
        {dday.deadlineDate} (D-{dday.daysRemaining})
      </span>
    );
  };

  const renderActions = (r: WasteDischargeRecord) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {r.status === 'STORING' ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          onClick={() => handleStatusChange(r, 'SEALED')}
        >
          용기 밀봉
        </Button>
      ) : null}
      {r.status === 'SEALED' ? (
        <Button
          type="button"
          variant="success"
          size="sm"
          className="min-h-11"
          onClick={() => handleStatusChange(r, 'HANDED_OVER')}
        >
          수거업체 인계
        </Button>
      ) : null}
    </div>
  );

  const columns: ResponsiveColumn<WasteDischargeRecord>[] = [
    {
      key: 'container_code',
      header: '용기 코드',
      render: (r) => <span className="font-mono font-bold text-slate-900">{r.container_code}</span>,
    },
    {
      key: 'category',
      header: '폐기물 분류',
      render: (r) => (
        <StatusBadge status="danger" size="sm">
          {getCategoryLabel(r.category)}
        </StatusBadge>
      ),
    },
    {
      key: 'weight_kg',
      header: '중량(kg)',
      align: 'right',
      render: (r) => <span className="font-semibold tabular-nums">{r.weight_kg} kg</span>,
    },
    {
      key: 'first_discharge_date',
      header: '최초 투입일',
      render: (r) => <span className="text-slate-500">{r.first_discharge_date}</span>,
    },
    {
      key: 'deadline',
      header: '보관 기한',
      render: (r) => renderDeadline(r),
    },
    {
      key: 'status',
      header: '상태',
      render: (r) => renderStatusBadge(r.status),
    },
    {
      key: 'actions',
      header: '인계 작업',
      align: 'right',
      render: (r) => renderActions(r),
    },
  ];

  const renderMobileCard = (r: WasteDischargeRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono font-bold text-slate-900">{r.container_code}</p>
          <p className="text-xs text-slate-500 mt-0.5">{getCategoryLabel(r.category)}</p>
        </div>
        {renderStatusBadge(r.status)}
      </div>
      <p className="text-sm tabular-nums">{r.weight_kg} kg · 투입 {r.first_discharge_date}</p>
      {renderDeadline(r)}
      <div className="pt-2 border-t border-slate-100">{renderActions(r)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<AlertOctagon className="w-5 h-5" aria-hidden />}
        title="의료·유해 폐기물 및 폐약제 배출 대장"
        description="법정 최대 보관 기한(15일) D-Day 추적 및 전용 수거업체 위탁 인계를 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 배출 용기 등록
          </Button>
        }
      />

      <StandardListView<WasteDischargeRecord>
        data={records}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 유해 폐기물 용기가 없습니다',
          description: '배출 용기를 등록하면 보관 기한과 인계 상태를 추적할 수 있습니다.',
          actionLabel: '신규 배출 용기 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setContainerCode('');
        }}
        title="신규 유해 폐기물 전용 용기 등록"
        description="용기 코드와 폐기물 분류를 입력합니다."
        onSubmit={handleCreate}
        submitLabel="등록"
        maxWidth="md"
      >
        <FormField label="용기 바코드 / 식별 코드" htmlFor="waste-container-code" required>
          <Input
            id="waste-container-code"
            type="text"
            value={containerCode}
            onChange={(e) => setContainerCode(e.target.value)}
            placeholder="예: MED-BOX-2026-04"
            className="font-mono"
            required
          />
        </FormField>
        <FormField label="폐기물 분류" htmlFor="waste-category" required>
          <select
            id="waste-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as WasteCategory)}
            className={FORM_CONTROL_CLASS}
          >
            <option value="INFECTIOUS_NEEDLE">손상성 (주사바늘, 침, 메스)</option>
            <option value="INFECTIOUS_GENERAL">일반 의료 (거즈, 붕대)</option>
            <option value="CHEMICAL_REAGENT">화학 폐액 (파마약, 염색약)</option>
            <option value="MEDICATION_EXPIRED">폐의약품</option>
          </select>
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="배출 중량 (kg)" htmlFor="waste-weight" required>
            <Input
              id="waste-weight"
              type="number"
              step="0.1"
              value={weightKg}
              onChange={(e) => setWeightKg(Number(e.target.value))}
              className="font-bold tabular-nums"
              required
            />
          </FormField>
          <FormField label="최초 투입일" htmlFor="waste-first-date" required>
            <Input
              id="waste-first-date"
              type="date"
              value={firstDate}
              onChange={(e) => setFirstDate(e.target.value)}
              required
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};