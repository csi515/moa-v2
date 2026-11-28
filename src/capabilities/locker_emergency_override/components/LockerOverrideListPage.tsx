import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { ShieldAlert, Plus } from 'lucide-react';
import {
  validateOverrideWitness,
  getOverrideReasonLabel,
  type LockerOverrideRecord,
  type OverrideReason,
} from '../domain/lockerOverrideEngine';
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
} from '@/shared/components/ui';

export const LockerOverrideListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [lockerNumber, setLockerNumber] = useState('');
  const [reason, setReason] = useState<OverrideReason>('PIN_FORGOTTEN');
  const [leadStaff, setLeadStaff] = useState('');
  const [witnessStaff, setWitnessStaff] = useState('');
  const [seizedItems, setSeizedItems] = useState('');
  const [isSealed, setIsSealed] = useState(false);
  const [sealTag, setSealTag] = useState('');

  const { query } = useList<LockerOverrideRecord>({
    resource: 'locker_overrides',
    sorters: [{ field: 'opened_at', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const records = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createRecord } = useCreate();

  const resetForm = () => {
    setLockerNumber('');
    setLeadStaff('');
    setWitnessStaff('');
    setSeizedItems('');
    setIsSealed(false);
    setSealTag('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const witnessCheck = validateOverrideWitness(true, leadStaff, witnessStaff);
    if (!witnessCheck.isValid) {
      showToast(witnessCheck.error || '입회인 오류', 'error');
      return;
    }

    createRecord(
      {
        resource: 'locker_overrides',
        values: {
          locker_number: lockerNumber.trim(),
          reason,
          lead_staff_name: leadStaff.trim(),
          witness_staff_name: witnessStaff.trim(),
          seized_items_summary: seizedItems.trim() || undefined,
          is_bag_sealed: isSealed,
          seal_tag_number: isSealed ? sealTag.trim() : undefined,
          opened_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`사물함 [${lockerNumber}] 강제 개방 감사 기록 저장됨`, 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '감사 기록 저장 실패');
        },
      }
    );
  };

  const columns: ResponsiveColumn<LockerOverrideRecord>[] = [
    {
      key: 'opened_at',
      header: '개방 일시',
      render: (r) => (
        <span className="text-slate-500 text-sm">
          {new Date(r.opened_at).toLocaleString('ko-KR')}
        </span>
      ),
    },
    {
      key: 'locker_number',
      header: '사물함 번호',
      render: (r) => <span className="font-bold text-slate-900">No. {r.locker_number}</span>,
    },
    {
      key: 'reason',
      header: '개방 사유',
      render: (r) => (
        <StatusBadge status="danger" size="sm">
          {getOverrideReasonLabel(r.reason)}
        </StatusBadge>
      ),
    },
    {
      key: 'lead_staff_name',
      header: '책임자 / 입회인',
      render: (r) => (
        <span className="text-sm">
          <span className="font-semibold">{r.lead_staff_name}</span> (입회:{' '}
          {r.witness_staff_name || '없음'})
        </span>
      ),
    },
    {
      key: 'seized_items_summary',
      header: '유류품 요약',
      render: (r) => (
        <span className="text-slate-600 text-sm truncate block max-w-xs">
          {r.seized_items_summary || '(소지품 없음)'}
        </span>
      ),
    },
    {
      key: 'is_bag_sealed',
      header: '봉인',
      align: 'center',
      render: (r) =>
        r.is_bag_sealed ? (
          <StatusBadge status="success" size="sm" dot>
            봉인완료 ({r.seal_tag_number})
          </StatusBadge>
        ) : (
          <StatusBadge status="neutral" size="sm">
            미봉인
          </StatusBadge>
        ),
    },
  ];

  const renderMobileCard = (r: LockerOverrideRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-bold text-slate-900">No. {r.locker_number}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {new Date(r.opened_at).toLocaleString('ko-KR')}
          </p>
        </div>
        <StatusBadge status="danger" size="sm">
          {getOverrideReasonLabel(r.reason)}
        </StatusBadge>
      </div>
      <p className="text-xs">
        {r.lead_staff_name} / 입회 {r.witness_staff_name || '없음'}
      </p>
      <p className="text-xs text-slate-600">{r.seized_items_summary || '(소지품 없음)'}</p>
      {r.is_bag_sealed ? (
        <StatusBadge status="success" size="sm">
          봉인 {r.seal_tag_number}
        </StatusBadge>
      ) : (
        <StatusBadge status="neutral" size="sm">
          미봉인
        </StatusBadge>
      )}
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<ShieldAlert className="w-5 h-5" aria-hidden />}
        title="사물함 비상 개방 입회 서약 및 감사 로그"
        description="분실/장기 미반납 사물함 강제 개방 시 2인 입회 기록 및 유류품 봉인 감사를 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 비상 개방 기록 등록
          </Button>
        }
      />

      <StandardListView<LockerOverrideRecord>
        data={records}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '비상 개방 기록이 없습니다',
          description: '강제 개방 시 2인 입회와 유류품 봉인 내역을 등록하세요.',
          actionLabel: '신규 비상 개방 기록 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="사물함 비상 강제 개방 감사 기록"
        description="책임자·입회인 2인 확인이 필수입니다."
        onSubmit={handleCreate}
        submitLabel="감사 기록 저장"
        maxWidth="md"
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="사물함 번호" htmlFor="locker-number" required>
            <Input
              id="locker-number"
              type="text"
              value={lockerNumber}
              onChange={(e) => setLockerNumber(e.target.value)}
              placeholder="예: L-102"
              className="font-bold"
              required
            />
          </FormField>
          <FormField label="개방 사유" htmlFor="locker-reason" required>
            <select
              id="locker-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as OverrideReason)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="PIN_FORGOTTEN">비밀번호 분실</option>
              <option value="KEY_LOST">열쇠 분실</option>
              <option value="EXPIRED_UNCLAIMED">만료 후 미비움</option>
              <option value="SAFETY_HAZARD">안전 위협 긴급점검</option>
            </select>
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="개방 책임자" htmlFor="locker-lead" required>
            <Input
              id="locker-lead"
              type="text"
              value={leadStaff}
              onChange={(e) => setLeadStaff(e.target.value)}
              required
            />
          </FormField>
          <FormField label="입회 증인 직원" htmlFor="locker-witness" required>
            <Input
              id="locker-witness"
              type="text"
              value={witnessStaff}
              onChange={(e) => setWitnessStaff(e.target.value)}
              required
            />
          </FormField>
        </div>
        <FormField label="내부 소지품 및 유류품 요약" htmlFor="locker-seized">
          <textarea
            id="locker-seized"
            value={seizedItems}
            onChange={(e) => setSeizedItems(e.target.value)}
            placeholder="예: 운동화 1켤레, 텀블러"
            className={`${FORM_CONTROL_CLASS} resize-none`}
            rows={2}
          />
        </FormField>
        <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg min-h-11">
          <input
            type="checkbox"
            id="locker-sealed"
            checked={isSealed}
            onChange={(e) => setIsSealed(e.target.checked)}
            className="rounded"
          />
          <label htmlFor="locker-sealed" className="text-xs font-medium cursor-pointer">
            보관용 비닐백에 봉인 및 씰링 완료
          </label>
        </div>
        {isSealed ? (
          <FormField label="봉인 씰 태그 번호" htmlFor="locker-seal-tag">
            <Input
              id="locker-seal-tag"
              type="text"
              value={sealTag}
              onChange={(e) => setSealTag(e.target.value)}
              placeholder="예: SEAL-8841"
              className="font-mono"
            />
          </FormField>
        ) : null}
      </FormModal>
    </div>
  );
};