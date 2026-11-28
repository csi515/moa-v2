import React, { useMemo, useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { ScrollText, Plus } from 'lucide-react';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  type AuditTrailLog,
  filterLogsByEntity,
  filterLogsByOperator,
} from '../domain/fieldAuditEngine';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  type ResponsiveColumn,
} from '@/shared/components/ui';

export const FieldAuditListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [entityName, setEntityName] = useState('passes');
  const [recordId, setRecordId] = useState('pass_202610');
  const [fieldName, setFieldName] = useState('price');
  const [oldValue, setOldValue] = useState('1000000');
  const [newValue, setNewValue] = useState('800000');
  const [operatorName, setOperatorName] = useState('김실장');
  const [changeReason, setChangeReason] = useState('원장 특별 승인 할인');

  const [searchEntity, setSearchEntity] = useState('');
  const [searchOperator, setSearchOperator] = useState('');

  const { query } = useList<AuditTrailLog>({
    resource: 'audit_trails',
    pagination: { pageSize: 30 },
  });

  const items = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createLog } = useCreate();

  const filtered = useMemo(() => {
    let rows = filterLogsByEntity(items, searchEntity);
    rows = filterLogsByOperator(rows, searchOperator);
    return rows;
  }, [items, searchEntity, searchOperator]);

  const resetForm = () => {
    setChangeReason('');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldName.trim() || !changeReason.trim()) {
      showToast('변경 필드명과 사유를 입력해주세요.', 'error');
      return;
    }

    createLog(
      {
        resource: 'audit_trails',
        values: {
          entityName,
          recordId,
          fieldName,
          oldValue,
          newValue,
          operatorUserId: `user_${Date.now()}`,
          operatorName,
          changeReason,
          changedAt: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast('데이터 변경 감사 로그가 기록되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '감사 로그 등록 실패');
        },
      }
    );
  };

  const columns: ResponsiveColumn<AuditTrailLog>[] = [
    {
      key: 'changedAt',
      header: '수정 일시',
      render: (log) => (
        <span className="text-xs text-slate-500">
          {new Date(log.changedAt).toLocaleString('ko-KR')}
        </span>
      ),
    },
    {
      key: 'entityName',
      header: '대상 엔티티 (ID)',
      render: (log) => (
        <span>
          <span className="font-bold text-slate-800">{log.entityName}</span>{' '}
          <span className="text-[11px] text-slate-500">({log.recordId})</span>
        </span>
      ),
    },
    {
      key: 'fieldName',
      header: '필드명',
      render: (log) => <span className="font-mono text-slate-700">{log.fieldName}</span>,
    },
    {
      key: 'oldValue',
      header: '변경 전/후',
      render: (log) => (
        <span className="text-sm">
          <span className="line-through text-rose-700 mr-1.5">{log.oldValue}</span>
          <span className="text-slate-400" aria-hidden>
            →
          </span>
          <span className="font-bold text-emerald-800 ml-1.5">{log.newValue}</span>
        </span>
      ),
    },
    {
      key: 'operatorName',
      header: '담당자',
      render: (log) => <span className="text-slate-800">{log.operatorName}</span>,
    },
    {
      key: 'changeReason',
      header: '변경 사유',
      render: (log) => <span className="text-sm text-slate-600">{log.changeReason}</span>,
    },
  ];

  const renderMobileCard = (log: AuditTrailLog) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex justify-between gap-2 text-xs text-slate-500">
        <span>{new Date(log.changedAt).toLocaleString('ko-KR')}</span>
        <span className="font-semibold text-slate-800">{log.operatorName}</span>
      </div>
      <p className="font-bold text-slate-900">
        {log.entityName} <span className="text-xs font-normal text-slate-500">({log.recordId})</span>
      </p>
      <p className="font-mono text-sm text-slate-700">{log.fieldName}</p>
      <p className="text-sm">
        <span className="line-through text-rose-700">{log.oldValue}</span>
        <span className="mx-1 text-slate-400">→</span>
        <span className="font-bold text-emerald-800">{log.newValue}</span>
      </p>
      <p className="text-xs text-slate-600">{log.changeReason}</p>
    </div>
  );

  const filterBar = (
    <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
      <FormField label="대상 엔티티 필터" htmlFor="filter-entity" className="flex-1 min-w-[140px]">
        <Input
          id="filter-entity"
          type="text"
          value={searchEntity}
          onChange={(e) => setSearchEntity(e.target.value)}
          placeholder="예: passes, inventory"
        />
      </FormField>
      <FormField label="변경 담당자 필터" htmlFor="filter-operator" className="flex-1 min-w-[140px]">
        <Input
          id="filter-operator"
          type="text"
          value={searchOperator}
          onChange={(e) => setSearchOperator(e.target.value)}
          placeholder="예: 김실장"
        />
      </FormField>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<ScrollText className="w-5 h-5" aria-hidden />}
        title="필드 단위 데이터 변경 감사 추적 대장"
        description="수강료, 단가, 고객 연락처, 재고 수량 등의 필드값 변경 이력을 변경 전/후 값 및 담당자 사유와 함께 불변 기록합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            감사 로그 등록
          </Button>
        }
      />

      <StandardListView<AuditTrailLog>
        data={filtered}
        columns={columns}
        keyExtractor={(log) => log.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        headerActions={filterBar}
        emptyState={{
          title: '기록된 감사 추적 로그가 없습니다',
          description: '필드 변경 시 감사 로그를 등록하거나 필터 조건을 조정해 보세요.',
          actionLabel: '감사 로그 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="데이터 변경 감사 로그 등록"
        description="변경 전·후 값과 필수 사유를 기록합니다."
        onSubmit={handleRegister}
        submitLabel="감사 로그 등록"
        maxWidth="lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="엔티티 / 모듈" htmlFor="entity-name">
            <Input
              id="entity-name"
              type="text"
              value={entityName}
              onChange={(e) => setEntityName(e.target.value)}
              placeholder="예: passes, inventory"
            />
          </FormField>
          <FormField label="레코드 ID" htmlFor="record-id">
            <Input
              id="record-id"
              type="text"
              value={recordId}
              onChange={(e) => setRecordId(e.target.value)}
            />
          </FormField>
          <FormField label="수정 필드명" htmlFor="field-name">
            <Input
              id="field-name"
              type="text"
              value={fieldName}
              onChange={(e) => setFieldName(e.target.value)}
              placeholder="예: price, discount"
            />
          </FormField>
          <FormField label="수정 담당자" htmlFor="operator-name">
            <Input
              id="operator-name"
              type="text"
              value={operatorName}
              onChange={(e) => setOperatorName(e.target.value)}
            />
          </FormField>
          <FormField label="변경 전 값 (Old)" htmlFor="old-value">
            <Input
              id="old-value"
              type="text"
              value={oldValue}
              onChange={(e) => setOldValue(e.target.value)}
            />
          </FormField>
          <FormField label="변경 후 값 (New)" htmlFor="new-value">
            <Input
              id="new-value"
              type="text"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
            />
          </FormField>
        </div>
        <FormField label="변경 필수 사유 (Reason)" htmlFor="change-reason" required>
          <Input
            id="change-reason"
            type="text"
            value={changeReason}
            onChange={(e) => setChangeReason(e.target.value)}
            placeholder="예: 원장 구두 지시 할인, 파손으로 인한 폐기 수량 차감"
            required
          />
        </FormField>
      </FormModal>
    </div>
  );
};