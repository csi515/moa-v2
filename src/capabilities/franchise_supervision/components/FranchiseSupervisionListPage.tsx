import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { ClipboardCheck, Plus } from 'lucide-react';
import {
  calculateQscScoreAndGrade,
  validateAuditInput,
  type SupervisionAuditRecord,
  type QscGrade,
} from '../domain/franchiseSupervisionEngine';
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

const GRADE_META: Record<QscGrade, { label: string; tone: StatusBadgeTone }> = {
  GRADE_A: { label: 'A등급 (우수)', tone: 'success' },
  GRADE_B: { label: 'B등급 (양호)', tone: 'info' },
  GRADE_C: { label: 'C등급 (보통)', tone: 'warning' },
  GRADE_F: { label: 'F등급 (시정명령)', tone: 'danger' },
};

export const FranchiseSupervisionListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [supervisorName, setSupervisorName] = useState('');
  const [quality, setQuality] = useState(30);
  const [service, setService] = useState(30);
  const [cleanliness, setCleanliness] = useState(25);
  const [deficiencies, setDeficiencies] = useState('');
  const [deadline, setDeadline] = useState('');

  const { query } = useList<SupervisionAuditRecord>({
    resource: 'supervision_audits',
    sorters: [{ field: 'audit_date', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const audits = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createAudit } = useCreate();

  const preview = calculateQscScoreAndGrade(quality, service, cleanliness);

  const resetForm = () => {
    setStoreName('');
    setSupervisorName('');
    setDeficiencies('');
    setDeadline('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateAuditInput(storeName, supervisorName);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    createAudit(
      {
        resource: 'supervision_audits',
        values: {
          store_name: storeName.trim(),
          supervisor_name: supervisorName.trim(),
          quality_score: quality,
          service_score: service,
          cleanliness_score: cleanliness,
          total_score: preview.totalScore,
          grade: preview.grade,
          deficiencies_summary: deficiencies.trim() || undefined,
          action_required: preview.actionRequired,
          action_deadline: preview.actionRequired ? deadline || undefined : undefined,
          audit_date: toBusinessDateString(),
        },
      },
      {
        onSuccess: () => {
          showToast(
            `[${storeName}] QSC 점검 완료 (총점: ${preview.totalScore}점, 등급: ${preview.grade})`,
            'success'
          );
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '점검 저장 실패');
        },
      }
    );
  };

  const renderGradeBadge = (grade: QscGrade) => {
    const meta = GRADE_META[grade];
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const columns: ResponsiveColumn<SupervisionAuditRecord>[] = [
    { key: 'audit_date', header: '점검일', render: (a) => <span className="text-slate-500">{a.audit_date}</span> },
    {
      key: 'store_name',
      header: '가맹점/매장명',
      render: (a) => <span className="font-semibold text-slate-900">{a.store_name}</span>,
    },
    { key: 'supervisor_name', header: '슈퍼바이저', render: (a) => <span>{a.supervisor_name}</span> },
    {
      key: 'quality_score',
      header: '품질(35)',
      align: 'center',
      render: (a) => <span className="tabular-nums">{a.quality_score}</span>,
    },
    {
      key: 'service_score',
      header: '서비스(35)',
      align: 'center',
      render: (a) => <span className="tabular-nums">{a.service_score}</span>,
    },
    {
      key: 'cleanliness_score',
      header: '위생(30)',
      align: 'center',
      render: (a) => <span className="tabular-nums">{a.cleanliness_score}</span>,
    },
    {
      key: 'total_score',
      header: '총점',
      align: 'right',
      render: (a) => <span className="font-bold tabular-nums">{a.total_score}점</span>,
    },
    {
      key: 'grade',
      header: '판정 등급',
      align: 'center',
      render: (a) => renderGradeBadge(a.grade),
    },
    {
      key: 'action_required',
      header: '개선 조치',
      render: (a) =>
        a.action_required ? (
          <span className="text-xs text-rose-700 font-semibold">
            시정명령 ({a.action_deadline || '기한미정'})
          </span>
        ) : (
          <span className="text-xs text-slate-400">적합</span>
        ),
    },
  ];

  const renderMobileCard = (a: SupervisionAuditRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{a.store_name}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {a.audit_date} · {a.supervisor_name}
          </p>
        </div>
        {renderGradeBadge(a.grade)}
      </div>
      <p className="text-sm tabular-nums">
        Q{a.quality_score} / S{a.service_score} / C{a.cleanliness_score} ={' '}
        <strong>{a.total_score}점</strong>
      </p>
      {a.action_required ? (
        <p className="text-xs text-rose-700">시정명령 ({a.action_deadline || '기한미정'})</p>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<ClipboardCheck className="w-5 h-5" aria-hidden />}
        title="가맹 본사 QSC 점검 및 정기 슈퍼바이징"
        description="품질(Q), 서비스(S), 위생(C) 지표에 따른 정기 현장 점검과 시정명령 조치를 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 QSC 점검 등록
          </Button>
        }
      />

      <StandardListView<SupervisionAuditRecord>
        data={audits}
        columns={columns}
        keyExtractor={(a) => a.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 슈퍼바이징 점검이 없습니다',
          description: '가맹점 QSC 현장 점검을 등록해 등급과 시정명령을 추적하세요.',
          actionLabel: '신규 QSC 점검 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="신규 QSC 현장 점검표 작성"
        description="가맹점별 Q·S·C 점수를 입력합니다."
        onSubmit={handleCreate}
        submitLabel="점검 완료 저장"
        maxWidth="md"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="가맹점/매장명" htmlFor="franchise-store" required>
            <Input
              id="franchise-store"
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="예: 분당정자점"
              required
            />
          </FormField>
          <FormField label="슈퍼바이저 성명" htmlFor="franchise-supervisor" required>
            <Input
              id="franchise-supervisor"
              type="text"
              value={supervisorName}
              onChange={(e) => setSupervisorName(e.target.value)}
              placeholder="예: 박준영 과장"
              required
            />
          </FormField>
        </div>
        <div className="grid grid-cols-3 gap-3 p-3 bg-slate-50 rounded-lg">
          <FormField label="품질(Q) max 35" htmlFor="franchise-quality">
            <Input
              id="franchise-quality"
              type="number"
              min={0}
              max={35}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="font-bold tabular-nums"
            />
          </FormField>
          <FormField label="서비스(S) max 35" htmlFor="franchise-service">
            <Input
              id="franchise-service"
              type="number"
              min={0}
              max={35}
              value={service}
              onChange={(e) => setService(Number(e.target.value))}
              className="font-bold tabular-nums"
            />
          </FormField>
          <FormField label="위생(C) max 30" htmlFor="franchise-cleanliness">
            <Input
              id="franchise-cleanliness"
              type="number"
              min={0}
              max={30}
              value={cleanliness}
              onChange={(e) => setCleanliness(Number(e.target.value))}
              className="font-bold tabular-nums"
            />
          </FormField>
        </div>
        <div className="p-3 bg-teal-50 rounded-lg flex flex-wrap justify-between gap-2 text-sm font-bold text-teal-900">
          <span>합산 총점: {preview.totalScore}점</span>
          <span>판정 등급: {preview.grade}</span>
        </div>
        <FormField label="지적 사항 및 개선 요구" htmlFor="franchise-deficiencies">
          <textarea
            id="franchise-deficiencies"
            value={deficiencies}
            onChange={(e) => setDeficiencies(e.target.value)}
            placeholder="예: 주방 바닥 배수구 청결 미흡"
            className={`${FORM_CONTROL_CLASS} resize-none`}
            rows={2}
          />
        </FormField>
        {preview.actionRequired ? (
          <FormField label="시정 조치 완료 기한일" htmlFor="franchise-deadline" required>
            <Input
              id="franchise-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              required
            />
          </FormField>
        ) : null}
      </FormModal>
    </div>
  );
};