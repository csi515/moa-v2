import React, { useState, useMemo } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Plus, ShieldAlert } from 'lucide-react';
import {
  validateBlacklistInput,
  type BlacklistRecord,
  type RestrictionSeverity,
  type IncidentReason,
} from '../domain/blacklistGuardEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import { useConfirmDialog } from '@/shared/feedback/useConfirmDialog';
import { useAsyncLock } from '@/shared/hooks/useAsyncLock';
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

export const BlacklistGuardListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [targetName, setTargetName] = useState('');
  const [targetPhone, setTargetPhone] = useState('');
  const [severity, setSeverity] = useState<RestrictionSeverity>('PERMANENT_EXPULSION');
  const [reason, setReason] = useState<IncidentReason>('VIOLENCE_VERBAL');
  const [incidentSummary, setIncidentSummary] = useState('');
  const [restrictedUntil, setRestrictedUntil] = useState('');

  const confirm = useConfirmDialog();
  const { isLocked: isCreating, runWithLock: withCreateLock } = useAsyncLock();
  const { isLocked: isDeactivating, runWithLock: withDeactivateLock } = useAsyncLock();

  const { query } = useList<BlacklistRecord>({
    resource: 'blacklist_records',
    sorters: [{ field: 'created_at', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const records = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createRecord } = useCreate();
  const { mutate: updateRecord } = useUpdate();

  const resetForm = () => {
    setTargetName('');
    setTargetPhone('');
    setIncidentSummary('');
    setRestrictedUntil('');
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateBlacklistInput(targetName, targetPhone, incidentSummary);
    if (!validation.isValid) {
      showToast(validation.error || '입력 오류', 'error');
      return;
    }

    await withCreateLock(async () => {
      await new Promise<void>((resolve, reject) => {
        createRecord(
          {
            resource: 'blacklist_records',
            values: {
              target_name: targetName.trim(),
              target_phone: targetPhone.trim(),
              severity,
              reason,
              incident_summary: incidentSummary.trim(),
              restricted_until: severity === 'TEMPORARY_SUSPENSION' ? restrictedUntil || undefined : undefined,
              is_active: true,
              registered_by: '보안 담당자',
              created_at: new Date().toISOString(),
            },
          },
          {
            onSuccess: () => {
              showToast(`[${targetName}] 출입제한 등록 완료`, 'success');
              setIsModalOpen(false);
              resetForm();
              refetch();
              resolve();
            },
            onError: (err) => {
              showToast.error(err, '등록 실패');
              reject(err instanceof Error ? err : new Error('등록 실패'));
            },
          }
        );
      });
    });
  };

  const handleDeactivate = async (id: string, name: string) => {
    const ok = await confirm({
      title: '출입 제한 조치 해제',
      message: `[${name}] 님의 출입 제한 조치를 해제하시겠습니까?`,
      confirmText: '해제',
      cancelText: '취소',
      isDestructive: false,
    });
    if (!ok) return;

    await withDeactivateLock(async () => {
      await new Promise<void>((resolve, reject) => {
        updateRecord(
          {
            resource: 'blacklist_records',
            id,
            values: {
              is_active: false,
              lifted_at: new Date().toISOString(),
              lifted_by: '원장/관리자',
            },
          },
          {
            onSuccess: () => {
              showToast(`[${name}] 출입 제한 해제 완료`, 'info');
              refetch();
              resolve();
            },
            onError: (err) => {
              showToast.error(err, '해제 실패');
              reject(err instanceof Error ? err : new Error('해제 실패'));
            },
          }
        );
      });
    });
  };

  const renderActions = (r: BlacklistRecord) => (
    <div className="flex items-center justify-end gap-1.5">
      {r.is_active ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isDeactivating}
          onClick={() => handleDeactivate(r.id, r.target_name)}
        >
          제한 해제
        </Button>
      ) : (
        <span className="text-xs text-slate-400">해제완료</span>
      )}
    </div>
  );

  const columns: ResponsiveColumn<BlacklistRecord>[] = useMemo(
    () => [
      {
        key: 'target_name',
        header: '대상자 성명',
        render: (r) => <span className="font-semibold text-rose-600">{r.target_name}</span>,
      },
      {
        key: 'target_phone',
        header: '연락처 식별값',
        render: (r) => <span className="font-mono text-slate-700">{r.target_phone}</span>,
      },
      {
        key: 'severity',
        header: '제한 수위',
        render: (r) => {
          if (r.severity === 'PERMANENT_EXPULSION') {
            return (
              <StatusBadge status="danger" dot>
                영구 제명
              </StatusBadge>
            );
          }
          if (r.severity === 'TEMPORARY_SUSPENSION') {
            return (
              <StatusBadge status="warning" dot>
                기한부 정지
              </StatusBadge>
            );
          }
          return (
            <StatusBadge status="info" dot>
              주의 관찰
            </StatusBadge>
          );
        },
      },
      {
        key: 'incident_summary',
        header: '제한 사유 및 경위',
        render: (r) => <span className="text-slate-600 max-w-sm">{r.incident_summary}</span>,
      },
      {
        key: 'restricted_until',
        header: '제한 기한',
        render: (r) => (
          <span className="text-slate-500 font-mono text-xs">
            {r.restricted_until ? `${r.restricted_until}까지` : '무기한'}
          </span>
        ),
      },
      {
        key: 'status',
        header: '상태',
        render: (r) =>
          r.is_active ? (
            <StatusBadge status="danger">차단중</StatusBadge>
          ) : (
            <StatusBadge status="neutral">해제됨</StatusBadge>
          ),
      },
      {
        key: 'actions',
        header: '관리',
        align: 'right',
        render: (r) => renderActions(r),
      },
    ],
    [isDeactivating]
  );

  const renderMobileCard = (r: BlacklistRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{r.target_name}</p>
          <p className="text-xs font-mono text-slate-500">{r.target_phone}</p>
        </div>
        {r.is_active ? (
          <StatusBadge status="danger" dot>
            차단중
          </StatusBadge>
        ) : (
          <StatusBadge status="neutral">해제됨</StatusBadge>
        )}
      </div>
      <p className="text-xs text-slate-600 line-clamp-2">{r.incident_summary}</p>
      <div className="pt-2 border-t border-slate-100">{renderActions(r)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<ShieldAlert className="w-5 h-5" aria-hidden />}
        title="고객 안전 & 출입제한 가드 (Blacklist)"
        description="상습 악성 민원, 폭언/기물파손 이력자의 출입 및 키오스크 셀프 체크인을 사전 방어합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => setIsModalOpen(true)}
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
          >
            신규 출입 제한 대상 등록
          </Button>
        }
      />

      <StandardListView<BlacklistRecord>
        data={records}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 출입 제한 대상자가 없습니다.',
          description: '안전한 사업장 환경이 유지되고 있습니다.',
          actionLabel: '신규 출입 제한 대상 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          if (!isCreating) {
            setIsModalOpen(false);
            resetForm();
          }
        }}
        title="신규 출입 제한 대상 등록"
        description="출입 제한 대상으로 등록 시, 키오스크 셀프 출결 및 회원 가입이 사전 차단됩니다."
        onSubmit={handleCreate}
        submitLabel="등록 및 차단"
        isSubmitting={isCreating}
        maxWidth="lg"
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="대상자 성명" htmlFor="target-name" required>
            <Input
              id="target-name"
              type="text"
              value={targetName}
              onChange={(e) => setTargetName(e.target.value)}
              placeholder="예: 김악성"
              required
            />
          </FormField>
          <FormField label="연락처 식별값" htmlFor="target-phone" required>
            <Input
              id="target-phone"
              type="text"
              value={targetPhone}
              onChange={(e) => setTargetPhone(e.target.value)}
              placeholder="예: 010-1234-5678"
              className="font-mono"
              required
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="제한 수위" htmlFor="severity" required>
            <select
              id="severity"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as RestrictionSeverity)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="PERMANENT_EXPULSION">영구 제명 (입장 금지)</option>
              <option value="TEMPORARY_SUSPENSION">기한부 이용 정지</option>
              <option value="CAUTION_MONITORING">주의 관찰 (경고 팝업)</option>
            </select>
          </FormField>
          <FormField label="사유 분류" htmlFor="reason" required>
            <select
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value as IncidentReason)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="VIOLENCE_VERBAL">폭언/욕설/폭행</option>
              <option value="PROPERTY_DAMAGE">기물 파손</option>
              <option value="SEXUAL_HARASSMENT">성희롱</option>
              <option value="NON_PAYMENT">상습 미납</option>
              <option value="OTHER">기타 규정 위반</option>
            </select>
          </FormField>
        </div>
        {severity === 'TEMPORARY_SUSPENSION' && (
          <FormField label="정지 만료일자" htmlFor="restricted-until" required>
            <Input
              id="restricted-until"
              type="date"
              value={restrictedUntil}
              onChange={(e) => setRestrictedUntil(e.target.value)}
              required
            />
          </FormField>
        )}
        <FormField label="발생 경위 및 증빙 요약" htmlFor="incident-summary" required>
          <textarea
            id="incident-summary"
            value={incidentSummary}
            onChange={(e) => setIncidentSummary(e.target.value)}
            placeholder="예: 데스크 기물 파손 및 직원에 대한 폭언으로 즉시 퇴실 조치됨."
            className={`${FORM_CONTROL_CLASS} resize-none`}
            rows={3}
            required
          />
        </FormField>
      </FormModal>
    </div>
  );
};