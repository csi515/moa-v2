import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Box, Plus } from 'lucide-react';
import {
  computeDispenseCost,
  validateDispenseInput,
  type ConsumableDispenseRecord,
} from '../domain/consumableDispenserEngine';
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

export const ConsumableDispenserListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [itemName, setItemName] = useState('복사용지 A4 (Box)');
  const [quantity, setQuantity] = useState(1);
  const [unitCost, setUnitCost] = useState(25000);
  const [department, setDepartment] = useState('교무기획팀');
  const [staffName, setStaffName] = useState('');

  const { query } = useList<ConsumableDispenseRecord>({
    resource: 'consumable_dispenses',
    sorters: [{ field: 'dispensed_at', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const records = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createRecord } = useCreate();

  const totalCost = computeDispenseCost(unitCost, quantity);

  const resetForm = () => {
    setStaffName('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateDispenseInput(itemName, quantity, department, staffName);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    createRecord(
      {
        resource: 'consumable_dispenses',
        values: {
          item_id: 'item-auto',
          item_name: itemName.trim(),
          quantity,
          unit_cost: unitCost,
          total_cost: totalCost,
          department: department.trim(),
          staff_name: staffName.trim(),
          dispensed_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`[${itemName} x ${quantity}] 불출 등록 완료 (${department})`, 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '불출 등록 실패');
        },
      }
    );
  };

  const columns: ResponsiveColumn<ConsumableDispenseRecord>[] = [
    {
      key: 'dispensed_at',
      header: '불출 일시',
      render: (r) => (
        <span className="text-xs font-mono text-slate-500">
          {new Date(r.dispensed_at).toLocaleString('ko-KR')}
        </span>
      ),
    },
    {
      key: 'item_name',
      header: '품목명',
      render: (r) => <span className="font-semibold text-slate-900">{r.item_name}</span>,
    },
    {
      key: 'quantity',
      header: '수량',
      align: 'right',
      render: (r) => <span className="font-bold tabular-nums font-mono">{r.quantity}</span>,
    },
    {
      key: 'unit_cost',
      header: '단가',
      align: 'right',
      render: (r) => (
        <Money amount={r.unit_cost} format="won" className="text-slate-500" />
      ),
    },
    {
      key: 'total_cost',
      header: '배부 금액',
      align: 'right',
      render: (r) => (
        <Money amount={r.total_cost} format="won" className="font-bold text-slate-800" />
      ),
    },
    {
      key: 'department',
      header: '비용 귀속 부서',
      render: (r) => (
        <StatusBadge status="neutral" size="sm">
          {r.department}
        </StatusBadge>
      ),
    },
    {
      key: 'staff_name',
      header: '불출 직원',
      render: (r) => <span className="font-medium text-slate-900">{r.staff_name}</span>,
    },
  ];

  const renderMobileCard = (record: ConsumableDispenseRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <p className="font-semibold text-slate-900">{record.item_name}</p>
      <p className="text-xs text-slate-500">
        {record.department} · {record.staff_name}
      </p>
      <div className="flex justify-between text-sm">
        <span className="tabular-nums">x{record.quantity}</span>
        <Money amount={record.total_cost} format="won" className="font-bold" />
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Box className="w-5 h-5" aria-hidden />}
        title="사내 소모품 자율 불출 및 부서별 비용 배부"
        description="A4용지, 음료 캡슐, 테이핑, 타월 등 직원 자율 불출 기록과 부서별 예산 소진을 추적합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 소모품 불출 기록
          </Button>
        }
      />

      <StandardListView<ConsumableDispenseRecord>
        data={records}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 소모품 불출 이력이 없습니다',
          description: '신규 소모품 불출 버튼을 눌러 첫 불출 내역을 등록하세요.',
          actionLabel: '신규 소모품 불출 기록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="사내 소모품 불출 등록"
        description="품목·수량과 귀속 부서를 입력합니다."
        onSubmit={handleCreate}
        submitLabel="불출 등록"
        maxWidth="md"
      >
        <FormField label="소모품 품목명" htmlFor="item-name" required>
          <Input
            id="item-name"
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="예: 복사용지 A4, 네스프레소 캡슐"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="불출 수량" htmlFor="quantity" required>
            <Input
              id="quantity"
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="font-bold"
              required
            />
          </FormField>
          <FormField label="단위 단가(원)" htmlFor="unit-cost">
            <Input
              id="unit-cost"
              type="number"
              value={unitCost}
              onChange={(e) => setUnitCost(Number(e.target.value))}
            />
          </FormField>
        </div>
        <div className="p-2 bg-slate-50 rounded-lg flex justify-between text-xs font-bold text-slate-700">
          <span>총 소모 비용:</span>
          <Money amount={totalCost} format="won" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="비용 귀속 부서" htmlFor="department" required>
            <Input
              id="department"
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="예: 초등영어부"
              required
            />
          </FormField>
          <FormField label="불출 직원 성명" htmlFor="staff-name" required>
            <Input
              id="staff-name"
              type="text"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="예: 정선생"
              required
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};