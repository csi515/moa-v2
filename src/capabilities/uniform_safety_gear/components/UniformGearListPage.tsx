import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Shirt, Plus } from 'lucide-react';
import {
  transitionUniformStatus,
  validateAssignmentInput,
  type UniformAssignmentRecord,
  type UniformType,
} from '../domain/uniformGearEngine';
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

type UniformStatus = UniformAssignmentRecord['status'];

const UNIFORM_STATUS_META: Record<UniformStatus, { label: string; tone: StatusBadgeTone }> = {
  ASSIGNED: { label: '착용/보유중', tone: 'warning' },
  RETURNED_CLEAN: { label: '반납 완료', tone: 'success' },
  LOST_COMPENSATED: { label: '분실 변상됨', tone: 'danger' },
  DISCARDED: { label: '폐기', tone: 'neutral' },
};

const getGearLabel = (type: UniformType) => {
  switch (type) {
    case 'CHEF_COAT':
      return '조리복/가운';
    case 'APRON':
      return '앞치마';
    case 'POLO_SHIRT':
      return '유니폼 폴로티';
    case 'SAFETY_SHOES':
      return '안전화/조리화';
    case 'NAME_TAG':
      return '직원 명찰';
  }
};

export const UniformGearListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [gearType, setGearType] = useState<UniformType>('POLO_SHIRT');
  const [sizeLabel, setSizeLabel] = useState('L');
  const [quantity, setQuantity] = useState(2);
  const [assetCode, setAssetCode] = useState('');

  const { query } = useList<UniformAssignmentRecord>({
    resource: 'uniform_assignments',
    sorters: [{ field: 'assigned_at', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const records = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createRecord } = useCreate();
  const { mutate: updateRecord } = useUpdate();

  const resetForm = () => {
    setStaffName('');
    setAssetCode('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateAssignmentInput(staffName, sizeLabel, quantity);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    createRecord(
      {
        resource: 'uniform_assignments',
        values: {
          staff_id: `staff-${Date.now().toString().slice(-4)}`,
          staff_name: staffName.trim(),
          gear_type: gearType,
          size_label: sizeLabel.trim(),
          asset_code: assetCode.trim() || undefined,
          quantity,
          assigned_at: new Date().toISOString(),
          status: 'ASSIGNED',
          penalty_charged: 0,
        },
      },
      {
        onSuccess: () => {
          showToast(`[${staffName}] 유니폼(${gearType} ${quantity}벌) 지급 등록 완료`, 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '지급 등록 실패');
        },
      }
    );
  };

  const handleStatus = (record: UniformAssignmentRecord, action: 'RETURN' | 'REPORT_LOST') => {
    const res = transitionUniformStatus(record.status, action);
    if (!res.isAllowed) {
      showToast(res.error || '작업 불가', 'error');
      return;
    }

    updateRecord(
      {
        resource: 'uniform_assignments',
        id: record.id,
        values: {
          status: res.nextStatus,
          returned_at: action === 'RETURN' ? new Date().toISOString() : undefined,
          penalty_charged: action === 'REPORT_LOST' ? 30000 : 0,
        },
      },
      {
        onSuccess: () => {
          showToast(action === 'RETURN' ? '세탁 반납 처리 완료' : '분실 변상금(30,000원) 처리 완료', 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '상태 변경 실패');
        },
      }
    );
  };

  const renderStatusBadge = (status: UniformStatus) => {
    const meta = UNIFORM_STATUS_META[status];
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const renderReturnActions = (r: UniformAssignmentRecord) =>
    r.status === 'ASSIGNED' ? (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <Button
          type="button"
          variant="success"
          size="sm"
          className="min-h-11"
          onClick={() => handleStatus(r, 'RETURN')}
        >
          세탁 반납
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          onClick={() => handleStatus(r, 'REPORT_LOST')}
        >
          분실 처리
        </Button>
      </div>
    ) : null;

  const columns: ResponsiveColumn<UniformAssignmentRecord>[] = [
    {
      key: 'staff_name',
      header: '지급 직원',
      render: (r) => <span className="font-semibold text-slate-800">{r.staff_name}</span>,
    },
    {
      key: 'gear_type',
      header: '피복/보호구 품목',
      render: (r) => (
        <StatusBadge status="info" size="sm">
          {getGearLabel(r.gear_type)}
        </StatusBadge>
      ),
    },
    {
      key: 'size_label',
      header: '사이즈',
      render: (r) => <span className="font-bold text-slate-600">{r.size_label}</span>,
    },
    {
      key: 'quantity',
      header: '수량',
      align: 'right',
      render: (r) => <span className="font-medium">{r.quantity}벌</span>,
    },
    {
      key: 'assigned_at',
      header: '지급 일시',
      render: (r) => (
        <span className="text-slate-500">{new Date(r.assigned_at).toLocaleDateString('ko-KR')}</span>
      ),
    },
    {
      key: 'status',
      header: '상태',
      render: (r) => renderStatusBadge(r.status),
    },
    {
      key: 'id',
      header: '회수 처리',
      align: 'right',
      render: (r) => renderReturnActions(r),
    },
  ];

  const renderMobileCard = (r: UniformAssignmentRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{r.staff_name}</p>
          <p className="text-sm text-slate-700 mt-0.5">
            {getGearLabel(r.gear_type)} · {r.size_label} · {r.quantity}벌
          </p>
        </div>
        {renderStatusBadge(r.status)}
      </div>
      {r.status === 'ASSIGNED' && (
        <div className="pt-2 border-t border-slate-100">{renderReturnActions(r)}</div>
      )}
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Shirt className="w-5 h-5" aria-hidden />}
        title="유니폼 및 보호구 사이즈별 지급·회수 대장"
        description="직원별 유니폼/안전화 지급 일자, 사이즈 규격, 퇴사 시 세탁 반납 및 미반납 변상금을 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 유니폼 지급 등록
          </Button>
        }
      />

      <StandardListView<UniformAssignmentRecord>
        data={records}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '직원명 검색',
          searchFields: ['staff_name', 'asset_code'],
        }}
        emptyState={{
          title: '지급된 유니폼 내역이 없습니다',
          description: '직원 지급 내역을 등록하면 반납·분실 처리를 추적할 수 있습니다.',
          actionLabel: '신규 유니폼 지급 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="신규 유니폼/보호구 지급 등록"
        onSubmit={handleCreate}
        submitLabel="지급 완료"
        maxWidth="md"
      >
        <FormField label="지급 직원 성명" htmlFor="staff-name" required>
          <Input
            id="staff-name"
            type="text"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            placeholder="예: 이코치"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="피복 종류" htmlFor="gear-type" required>
            <select
              id="gear-type"
              value={gearType}
              onChange={(e) => setGearType(e.target.value as UniformType)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="POLO_SHIRT">유니폼 폴로티</option>
              <option value="APRON">앞치마</option>
              <option value="CHEF_COAT">조리복/가운</option>
              <option value="SAFETY_SHOES">안전화/조리화</option>
              <option value="NAME_TAG">명찰</option>
            </select>
          </FormField>
          <FormField label="사이즈 규격" htmlFor="size-label" required>
            <Input
              id="size-label"
              type="text"
              value={sizeLabel}
              onChange={(e) => setSizeLabel(e.target.value)}
              placeholder="예: M, L, XL, 260mm"
              className="font-bold"
              required
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="지급 수량" htmlFor="quantity" required>
            <Input
              id="quantity"
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="font-bold tabular-nums"
              required
            />
          </FormField>
          <FormField label="식별 자산태그 (선택)" htmlFor="asset-code">
            <Input
              id="asset-code"
              type="text"
              value={assetCode}
              onChange={(e) => setAssetCode(e.target.value)}
              placeholder="예: UNIFORM-042"
              className="font-mono"
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};