import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Lock, Plus } from 'lucide-react';
import {
  validateAuditReason,
  type PrivacyAuditLogRecord,
  type AccessPurpose,
} from '../domain/privacyAuditEngine';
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

const PURPOSE_LABELS: Record<AccessPurpose, string> = {
  TAX_WITHHOLDING: '원천징수 및 세무 증빙',
  LEGAL_DISPUTE: '법적 분쟁 소명',
  INSURANCE_CLAIM: '안전사고 보험 청구',
  CONSULTATION_SERVICE: '회원 본인 요청 확인',
};

export const PrivacyAuditListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [accessorName, setAccessorName] = useState('인사담당자');
  const [subjectName, setSubjectName] = useState('');
  const [targetField, setTargetField] = useState('주민등록번호');
  const [purpose, setPurpose] = useState<AccessPurpose>('TAX_WITHHOLDING');
  const [purposeDetail, setPurposeDetail] = useState('');

  const { query } = useList<PrivacyAuditLogRecord>({
    resource: 'privacy_audit_logs',
    sorters: [{ field: 'accessed_at', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const logs = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createLog } = useCreate();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateAuditReason(true, purpose, purposeDetail);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    createLog(
      {
        resource: 'privacy_audit_logs',
        values: {
          accessor_id: 'staff-current',
          accessor_name: accessorName.trim(),
          subject_member_id: 'mem-target',
          subject_member_name: subjectName.trim(),
          target_field: targetField,
          purpose,
          purpose_detail: purposeDetail.trim(),
          accessed_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`[${subjectName}] 민감정보 열람 감사 로그가 기록되었습니다.`, 'success');
          setIsModalOpen(false);
          setSubjectName('');
          setPurposeDetail('');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '열람 감사 기록 저장 실패');
        },
      }
    );
  };

  const columns: ResponsiveColumn<PrivacyAuditLogRecord>[] = [
    {
      key: 'accessed_at',
      header: '열람 일시',
      render: (log) => (
        <span className="text-slate-500 text-sm">{new Date(log.accessed_at).toLocaleString('ko-KR')}</span>
      ),
    },
    { key: 'accessor_name', header: '열람 직원', render: (log) => <span className="font-medium">{log.accessor_name}</span> },
    {
      key: 'subject_member_name',
      header: '대상 회원',
      render: (log) => <span className="font-semibold text-slate-900">{log.subject_member_name}</span>,
    },
    {
      key: 'target_field',
      header: '열람 항목',
      render: (log) => (
        <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 rounded text-slate-700">{log.target_field}</span>
      ),
    },
    {
      key: 'purpose',
      header: '열람 목적',
      render: (log) => (
        <StatusBadge status="info" size="sm">
          {PURPOSE_LABELS[log.purpose]}
        </StatusBadge>
      ),
    },
    {
      key: 'purpose_detail',
      header: '상세 사유',
      render: (log) => (
        <span className="text-slate-600 text-sm truncate block max-w-sm">{log.purpose_detail || '-'}</span>
      ),
    },
  ];

  const renderMobileCard = (log: PrivacyAuditLogRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{log.subject_member_name}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {log.accessor_name} · {new Date(log.accessed_at).toLocaleString('ko-KR')}
          </p>
        </div>
        <StatusBadge status="info" size="sm">
          {PURPOSE_LABELS[log.purpose]}
        </StatusBadge>
      </div>
      <p className="font-mono text-xs text-slate-700">{log.target_field}</p>
      <p className="text-xs text-slate-600">{log.purpose_detail || '-'}</p>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Lock className="w-5 h-5" aria-hidden />}
        title="개인정보 열람 감사 로그 및 파기 관리 대장"
        description="주민등록번호, 계좌번호 등 민감 개인정보 열람 사유 및 이력을 실시간 감사 로깅합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            민감정보 열람 품의 기록
          </Button>
        }
      />

      <StandardListView<PrivacyAuditLogRecord>
        data={logs}
        columns={columns}
        keyExtractor={(log) => log.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '열람 감사 이력이 없습니다',
          description: '민감정보 열람 시 사유와 함께 감사 로그를 남기세요.',
          actionLabel: '민감정보 열람 품의 기록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSubjectName('');
          setPurposeDetail('');
        }}
        title="민감 개인정보 열람 사유 등록"
        description="법정 열람 목적과 구체적 사유를 입력합니다."
        onSubmit={handleCreate}
        submitLabel="사유 등록 및 열람"
        maxWidth="md"
      >
        <FormField label="열람 직원 성명" htmlFor="privacy-accessor" required>
          <Input
            id="privacy-accessor"
            type="text"
            value={accessorName}
            onChange={(e) => setAccessorName(e.target.value)}
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="대상 회원명" htmlFor="privacy-subject" required>
            <Input
              id="privacy-subject"
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="예: 이영희"
              required
            />
          </FormField>
          <FormField label="열람 대상 항목" htmlFor="privacy-field" required>
            <select
              id="privacy-field"
              value={targetField}
              onChange={(e) => setTargetField(e.target.value)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="주민등록번호">주민등록번호</option>
              <option value="환불계좌번호">환불계좌번호</option>
              <option value="민감병력/문진표">민감병력/문진표</option>
              <option value="외국인등록번호">외국인등록번호</option>
            </select>
          </FormField>
        </div>
        <FormField label="법정 열람 목적" htmlFor="privacy-purpose" required>
          <select
            id="privacy-purpose"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value as AccessPurpose)}
            className={FORM_CONTROL_CLASS}
          >
            <option value="TAX_WITHHOLDING">원천징수 및 세무 증빙 제출</option>
            <option value="LEGAL_DISPUTE">법적 분쟁 소명 및 수사 협조</option>
            <option value="INSURANCE_CLAIM">시설 안전사고 보험 청구</option>
            <option value="CONSULTATION_SERVICE">회원 본인 요청 확인</option>
          </select>
        </FormField>
        <FormField label="구체적 열람 사유 (5자 이상)" htmlFor="privacy-detail" required>
          <textarea
            id="privacy-detail"
            value={purposeDetail}
            onChange={(e) => setPurposeDetail(e.target.value)}
            placeholder="열람 목적을 구체적으로 기술"
            className={`${FORM_CONTROL_CLASS} resize-none`}
            rows={3}
            required
          />
        </FormField>
      </FormModal>
    </div>
  );
};