import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Sparkles, Plus } from 'lucide-react';
import {
  evaluateWarrantyEligibility,
  validateClaimInput,
  type WarrantyClaimRecord,
  type DefectType,
  type ClaimDecision,
} from '../domain/warrantyClaimEngine';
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

const DECISION_META: Record<ClaimDecision, { label: string; tone: StatusBadgeTone }> = {
  FREE_RETOUCH_APPROVED: { label: '무상 리터치 승인', tone: 'success' },
  PAID_RETOUCH_OFFERED: { label: '기한초과 (유상안내)', tone: 'warning' },
  REJECTED: { label: '접수 거절', tone: 'danger' },
};

const getDefectLabel = (type: DefectType) => {
  switch (type) {
    case 'PERM_CURL_LOOSE':
      return '펌/컬 조기 풀림';
    case 'COLOR_FADING':
      return '염색 얼룩/퇴색';
    case 'GEL_NAIL_LIFTING':
      return '젤네일 들뜸/탈락';
    case 'PIGMENT_DROPOUT':
      return '반영구 색소 탈락';
    case 'CUSTOM_FIT_ISSUE':
      return '맞춤 치수 오차';
  }
};

export const WarrantyClaimListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [serviceName, setServiceName] = useState('열펌/C컬');
  const [practitionerName, setPractitionerName] = useState('이나은 실장');
  const [serviceDate, setServiceDate] = useState('2026-10-15');
  const [defectType, setDefectType] = useState<DefectType>('PERM_CURL_LOOSE');
  const [defectDesc, setDefectDesc] = useState('');

  const { query } = useList<WarrantyClaimRecord>({
    resource: 'service_warranty_claims',
    sorters: [{ field: 'claim_date', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const claims = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createClaim } = useCreate();
  const { mutate: updateClaim } = useUpdate();

  const today = toBusinessDateString();
  const preview = evaluateWarrantyEligibility(serviceDate, today, 7);

  const resetForm = () => {
    setCustomerName('');
    setDefectDesc('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateClaimInput(customerName, serviceName, defectDesc);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    createClaim(
      {
        resource: 'service_warranty_claims',
        values: {
          customer_name: customerName.trim(),
          original_service_name: serviceName.trim(),
          original_practitioner_name: practitionerName.trim(),
          original_service_date: serviceDate,
          claim_date: today,
          defect_type: defectType,
          defect_description: defectDesc.trim(),
          is_eligible_for_free: preview.isEligible,
          decision: preview.isEligible ? 'FREE_RETOUCH_APPROVED' : 'PAID_RETOUCH_OFFERED',
        },
      },
      {
        onSuccess: () => {
          showToast(
            `A/S 접수 완료 (${preview.isEligible ? '무상 리터치 승인' : '보증기한 초과 유상 안내'})`,
            'success'
          );
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '접수 실패');
        },
      }
    );
  };

  const handleCompleteRework = (claim: WarrantyClaimRecord) => {
    updateClaim(
      {
        resource: 'service_warranty_claims',
        id: claim.id,
        values: { rework_completed_at: new Date().toISOString() },
      },
      {
        onSuccess: () => {
          showToast(`[${claim.customer_name}] 리터치 재시술이 완료 처리되었습니다.`, 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '완료 처리 실패');
        },
      }
    );
  };

  const renderDecisionBadge = (decision: ClaimDecision) => {
    const meta = DECISION_META[decision];
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const renderReworkActions = (c: WarrantyClaimRecord) =>
    c.rework_completed_at ? (
      <span className="text-xs text-slate-400 font-medium">재시술 완료됨</span>
    ) : (
      <Button
        type="button"
        variant="success"
        size="sm"
        className="min-h-11"
        onClick={() => handleCompleteRework(c)}
      >
        재시술 완료
      </Button>
    );

  const columns: ResponsiveColumn<WarrantyClaimRecord>[] = [
    {
      key: 'claim_date',
      header: '접수일',
      render: (c) => <span className="text-slate-500">{c.claim_date}</span>,
    },
    {
      key: 'customer_name',
      header: '고객명',
      render: (c) => <span className="font-semibold text-slate-800">{c.customer_name}</span>,
    },
    {
      key: 'original_service_name',
      header: '원 시술명 / 담당자',
      render: (c) => (
        <div>
          <p className="font-medium text-slate-800">{c.original_service_name}</p>
          <p className="text-xs text-slate-400">{c.original_practitioner_name}</p>
        </div>
      ),
    },
    {
      key: 'original_service_date',
      header: '시술일자',
      render: (c) => <span className="text-slate-500">{c.original_service_date}</span>,
    },
    {
      key: 'defect_type',
      header: '하자 유형 / 불편 사항',
      render: (c) => (
        <div>
          <StatusBadge status="neutral" size="sm">
            {getDefectLabel(c.defect_type)}
          </StatusBadge>
          <p className="text-xs text-slate-500 mt-1 max-w-xs truncate">{c.defect_description}</p>
        </div>
      ),
    },
    {
      key: 'decision',
      header: '판정 결과',
      align: 'center',
      render: (c) => renderDecisionBadge(c.decision),
    },
    {
      key: 'rework_completed_at',
      header: '재시술 완료',
      align: 'right',
      render: (c) => renderReworkActions(c),
    },
  ];

  const renderMobileCard = (c: WarrantyClaimRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{c.customer_name}</p>
          <p className="text-sm text-slate-700 mt-0.5">{c.original_service_name}</p>
          <p className="text-xs text-slate-400 mt-1">
            접수 {c.claim_date} · 시술 {c.original_service_date}
          </p>
        </div>
        {renderDecisionBadge(c.decision)}
      </div>
      <p className="text-xs text-slate-500">{c.defect_description}</p>
      <div className="pt-2 border-t border-slate-100 flex justify-end">{renderReworkActions(c)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Sparkles className="w-5 h-5" aria-hidden />}
        title="시술·서비스 하자 무상보증(A/S) 및 리터치 대장"
        description="펌, 네일, 반영구 등 시술 후 무상 보증 기한(7일) 대조, 하자 접수 및 무상 리터치 슬롯을 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 하자 A/S 접수
          </Button>
        }
      />

      <StandardListView<WarrantyClaimRecord>
        data={claims}
        columns={columns}
        keyExtractor={(c) => c.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '고객명·시술명 검색',
          searchFields: ['customer_name', 'original_service_name', 'defect_description'],
        }}
        emptyState={{
          title: '접수된 하자 보증 클레임이 없습니다',
          description: '고객 하자 접수를 등록하면 보증기한 대비 무상·유상 판정을 추적할 수 있습니다.',
          actionLabel: '신규 하자 A/S 접수',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="신규 시술 하자 A/S 클레임 접수"
        description="원 시술 정보와 하자 내용을 입력하면 보증 적격 여부를 미리 확인할 수 있습니다."
        onSubmit={handleCreate}
        submitLabel="A/S 접수"
        maxWidth="md"
      >
        <FormField label="고객 성명" htmlFor="customer-name" required>
          <Input
            id="customer-name"
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="예: 최수진"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="원 시술명" htmlFor="service-name" required>
            <Input
              id="service-name"
              type="text"
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              placeholder="예: 글램 레이어드 펌"
              required
            />
          </FormField>
          <FormField label="담당 디자이너/시술자" htmlFor="practitioner-name">
            <Input
              id="practitioner-name"
              type="text"
              value={practitionerName}
              onChange={(e) => setPractitionerName(e.target.value)}
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="원 시술 일자" htmlFor="service-date" required>
            <Input
              id="service-date"
              type="date"
              value={serviceDate}
              onChange={(e) => setServiceDate(e.target.value)}
              required
            />
          </FormField>
          <FormField label="하자 분류" htmlFor="defect-type" required>
            <select
              id="defect-type"
              value={defectType}
              onChange={(e) => setDefectType(e.target.value as DefectType)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="PERM_CURL_LOOSE">펌/컬 조기 풀림</option>
              <option value="COLOR_FADING">염색 얼룩/퇴색</option>
              <option value="GEL_NAIL_LIFTING">젤네일 들뜸/탈락</option>
              <option value="PIGMENT_DROPOUT">반영구 색소 탈락</option>
              <option value="CUSTOM_FIT_ISSUE">맞춤 치수 오차</option>
            </select>
          </FormField>
        </div>
        <div className="p-3 bg-slate-50 rounded-lg text-xs space-y-1">
          <div className="flex justify-between gap-2">
            <span>시술 경과 일수:</span>
            <span className="font-bold text-right">
              {preview.daysElapsed}일 경과 (보증기한: {preview.deadlineDate}까지)
            </span>
          </div>
          <div className="flex justify-between font-bold">
            <span>무상 보증 판정:</span>
            <span className={preview.isEligible ? 'text-emerald-700' : 'text-rose-700'}>
              {preview.isEligible ? '무상 리터치 대상 (적격)' : '보증기한 경과 (유상 리터치 대상)'}
            </span>
          </div>
        </div>
        <FormField label="불편 사항 및 하자 상세" htmlFor="defect-desc" required>
          <textarea
            id="defect-desc"
            value={defectDesc}
            onChange={(e) => setDefectDesc(e.target.value)}
            placeholder="예: 3일 차부터 좌측 모발 컬이 완전히 풀려 양쪽 밸런스가 맞지 않음."
            className={`${FORM_CONTROL_CLASS} resize-none`}
            rows={3}
            required
          />
        </FormField>
      </FormModal>
    </div>
  );
};