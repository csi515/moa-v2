import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Briefcase, Plus } from 'lucide-react';
import {
  validateTagAvailability,
  claimBaggage,
  getBaggageTypeLabel,
  type BaggageClaimRecord,
  type BaggageType,
} from '../domain/coatroomEngine';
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

const CLAIM_STATUS_META: Record<
  BaggageClaimRecord['status'],
  { label: string; tone: StatusBadgeTone }
> = {
  CHECKED_IN: { label: '보관중', tone: 'success' },
  CLAIMED: { label: '회수 완료', tone: 'neutral' },
};

export const CoatroomListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [tagNumber, setTagNumber] = useState(1);
  const [baggageType, setBaggageType] = useState<BaggageType>('COAT');
  const [ownerName, setOwnerName] = useState('');
  const [description, setDescription] = useState('');

  const { query } = useList<BaggageClaimRecord>({
    resource: 'coatroom_claims',
    sorters: [{ field: 'checked_in_at', order: 'desc' }],
    pagination: { pageSize: 30 },
  });

  const claims = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createClaim } = useCreate();
  const { mutate: updateClaim } = useUpdate();

  const activeTags = claims
    .filter((c) => c.status === 'CHECKED_IN')
    .map((c) => c.tag_number);

  const resetForm = () => {
    setOwnerName('');
    setDescription('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const tagCheck = validateTagAvailability(tagNumber, activeTags, 100);
    if (!tagCheck.isAvailable) {
      showToast(tagCheck.error || '태그 번호 오류', 'error');
      return;
    }

    createClaim(
      {
        resource: 'coatroom_claims',
        values: {
          claim_number: `C-${Date.now().toString().slice(-4)}`,
          tag_number: tagNumber,
          baggage_type: baggageType,
          owner_name: ownerName.trim() || undefined,
          description: description.trim() || undefined,
          status: 'CHECKED_IN',
          checked_in_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`태그 [${tagNumber}번] 보관 접수 완료`, 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '보관 접수 실패');
        },
      }
    );
  };

  const handleClaim = (record: BaggageClaimRecord) => {
    const res = claimBaggage(record.status);
    if (!res.isAllowed) {
      showToast(res.error || '회수 불가', 'error');
      return;
    }

    updateClaim(
      {
        resource: 'coatroom_claims',
        id: record.id,
        values: {
          status: 'CLAIMED',
          claimed_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`[태그 ${record.tag_number}번] 물품 회수 완료`, 'success');
          refetch();
        },
      }
    );
  };

  const renderStatusBadge = (status: BaggageClaimRecord['status']) => {
    const meta = CLAIM_STATUS_META[status];
    return (
      <StatusBadge status={meta.tone} dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const renderActions = (record: BaggageClaimRecord) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {record.status === 'CHECKED_IN' && (
        <Button
          type="button"
          variant="success"
          size="sm"
          onClick={() => handleClaim(record)}
        >
          고객 인도 완료
        </Button>
      )}
    </div>
  );

  const columns: ResponsiveColumn<BaggageClaimRecord>[] = [
    {
      key: 'tag_number',
      header: '태그 번호',
      render: (c) => <span className="font-bold text-slate-800 tabular-nums">No. {c.tag_number}</span>,
    },
    {
      key: 'baggage_type',
      header: '보관 분류',
      render: (c) => (
        <StatusBadge status="neutral" size="sm">
          {getBaggageTypeLabel(c.baggage_type)}
        </StatusBadge>
      ),
    },
    {
      key: 'owner_name',
      header: '고객명',
      render: (c) => <span className="font-medium text-slate-900">{c.owner_name || '(미기재)'}</span>,
    },
    {
      key: 'description',
      header: '물품 설명',
      render: (c) => <span className="text-slate-500">{c.description || '-'}</span>,
    },
    {
      key: 'checked_in_at',
      header: '보관 일시',
      render: (c) => (
        <span className="text-xs font-mono text-slate-400">
          {new Date(c.checked_in_at).toLocaleTimeString('ko-KR')}
        </span>
      ),
    },
    {
      key: 'status',
      header: '상태',
      render: (c) => renderStatusBadge(c.status),
    },
    {
      key: 'actions',
      header: '회수 처리',
      align: 'right',
      render: (c) => renderActions(c),
    },
  ];

  const renderMobileCard = (record: BaggageClaimRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-slate-900 tabular-nums">No. {record.tag_number}</p>
          <p className="text-sm font-medium text-slate-800 mt-0.5">{record.owner_name || '(미기재)'}</p>
          <p className="text-xs text-slate-500 mt-1">{getBaggageTypeLabel(record.baggage_type)}</p>
        </div>
        {renderStatusBadge(record.status)}
      </div>
      {record.description && <p className="text-xs text-slate-500">{record.description}</p>}
      <div className="pt-2 border-t border-slate-100">{renderActions(record)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Briefcase className="w-5 h-5" aria-hidden />}
        title="외투 및 단기 수하물 보관 번호표 대장"
        description="행거 번호표 및 캐리어/수하물 보관 접수와 회수 상태를 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 물품 보관 접수
          </Button>
        }
      />

      <StandardListView<BaggageClaimRecord>
        data={claims}
        columns={columns}
        keyExtractor={(c) => c.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '현재 보관 중인 물품이 없습니다',
          description: '신규 물품 보관 접수 버튼을 눌러 첫 외투나 가방을 보관 등록하세요.',
          actionLabel: '신규 물품 보관 접수',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="외투 및 수하물 보관 접수"
        description="행거/태그 번호와 품목 분류로 보관을 접수합니다."
        onSubmit={handleCreate}
        submitLabel="접수 완료"
        maxWidth="md"
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="행거/태그 번호" htmlFor="tag-number" required>
            <Input
              id="tag-number"
              type="number"
              value={tagNumber}
              onChange={(e) => setTagNumber(Number(e.target.value))}
              className="font-bold tabular-nums"
              required
            />
          </FormField>
          <FormField label="보관 품목 분류" htmlFor="baggage-type" required>
            <select
              id="baggage-type"
              value={baggageType}
              onChange={(e) => setBaggageType(e.target.value as BaggageType)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="COAT">외투/의류</option>
              <option value="LUGGAGE">캐리어/가방</option>
              <option value="STROLLER">유모차</option>
              <option value="INSTRUMENT">악기/장비</option>
              <option value="OTHER">기타</option>
            </select>
          </FormField>
        </div>
        <FormField label="고객명 (선택)" htmlFor="owner-name">
          <Input
            id="owner-name"
            type="text"
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            placeholder="예: 김민준"
          />
        </FormField>
        <FormField label="물품 특징 / 브랜드 (선택)" htmlFor="description">
          <Input
            id="description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="예: 검정색 롱패딩, 리모와 은색 캐리어"
          />
        </FormField>
      </FormModal>
    </div>
  );
};