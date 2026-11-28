import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { CreditCard, Plus } from 'lucide-react';
import {
  transitionCardStatus,
  validateCardUid,
  type PhysicalCardRecord,
  type CardStatus,
} from '../domain/lostCardEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  Button,
  FORM_CONTROL_CLASS,
  FormField,
  FormModal,
  Input,
  PageHeader,
  StandardListView,
  StatusBadge,
  type ResponsiveColumn,
  type StatusBadgeTone,
} from '@/shared/components/ui';

const CARD_STATUS_UI: Record<CardStatus, { label: string; tone: StatusBadgeTone }> = {
  IN_STOCK: { label: '미발급 재고', tone: 'neutral' },
  ISSUED: { label: '발급 사용중', tone: 'success' },
  SUSPENDED: { label: '일시 정지', tone: 'warning' },
  LOST: { label: '분실 신고', tone: 'danger' },
  RETURNED: { label: '반납 완료', tone: 'info' },
  DISCARDED: { label: '폐기', tone: 'neutral' },
};

const COPY = {
  title: 'RF/NFC 출입카드 및 실물 발급 대장',
  description: '회원용 물리 카드 UID 재고 등록, 분실 신고 처리 및 반납 수명주기를 관리합니다.',
  create: '신규 카드 등록',
  emptyTitle: '등록된 실물 카드가 없습니다',
  emptyDescription: '리더기 UID로 첫 카드를 등록해 재고를 시작하세요.',
  modalTitle: '신규 실물 카드 등록',
  modalDescription: '리더기에서 읽은 UID로 카드를 등록합니다.',
  uid: '카드 고유 UID (리더기 태그)',
  uidPlaceholder: '예: 04E1F2A3B4',
  label: '표면 인쇄 라벨 (선택)',
  labelPlaceholder: '예: No. 104',
  member: '배정 회원명 (즉시 발급 시 입력)',
  memberPlaceholder: "비워두면 '미발급 재고'로 등록",
  unassigned: '(미배정)',
  reportLost: '분실 신고',
  returnCard: '카드 반납',
  reactivate: '정지 해제',
} as const;

export const LostCardListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [cardUid, setCardUid] = useState('');
  const [cardLabel, setCardLabel] = useState('');
  const [memberName, setMemberName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { query } = useList<PhysicalCardRecord>({
    resource: 'rfid_cards',
    sorters: [{ field: 'created_at', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const cards = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createCard } = useCreate();
  const { mutate: updateCard } = useUpdate();

  const resetForm = () => {
    setCardUid('');
    setCardLabel('');
    setMemberName('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCardUid(cardUid);
    if (!validation.isValid) {
      showToast(validation.error || 'UID를 확인해 주세요.', 'error');
      return;
    }

    setSubmitting(true);
    createCard(
      {
        resource: 'rfid_cards',
        values: {
          card_uid: cardUid.trim(),
          card_label: cardLabel.trim(),
          assigned_member_name: memberName.trim() || undefined,
          status: memberName.trim() ? 'ISSUED' : 'IN_STOCK',
          reissue_fee_paid: 0,
          issued_at: memberName.trim() ? new Date().toISOString() : undefined,
          created_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast('카드가 등록되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
          setSubmitting(false);
        },
        onError: (err) => {
          showToast.error(err, '카드 등록 실패');
          setSubmitting(false);
        },
      }
    );
  };

  const handleAction = (
    card: PhysicalCardRecord,
    action: 'ISSUE' | 'SUSPEND' | 'REPORT_LOST' | 'REACTIVATE' | 'RETURN'
  ) => {
    const res = transitionCardStatus(card.status, action);
    if (!res.isAllowed) {
      showToast(res.error || '허용되지 않는 상태 전이입니다.', 'error');
      return;
    }

    updateCard(
      {
        resource: 'rfid_cards',
        id: card.id,
        values: {
          status: res.nextStatus,
          lost_at: action === 'REPORT_LOST' ? new Date().toISOString() : undefined,
        },
      },
      {
        onSuccess: () => {
          showToast(`카드 상태가 [${res.nextStatus}]로 변경되었습니다.`, 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '상태 변경 실패');
        },
      }
    );
  };

  const renderStatusBadge = (status: CardStatus) => {
    const ui = CARD_STATUS_UI[status];
    return (
      <StatusBadge status={ui.tone} size="sm" dot>
        {ui.label}
      </StatusBadge>
    );
  };

  const renderActions = (card: PhysicalCardRecord) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {card.status === 'ISSUED' ? (
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={() => handleAction(card, 'REPORT_LOST')}
          >
            {COPY.reportLost}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={() => handleAction(card, 'RETURN')}
          >
            {COPY.returnCard}
          </Button>
        </>
      ) : null}
      {card.status === 'SUSPENDED' ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          onClick={() => handleAction(card, 'REACTIVATE')}
        >
          {COPY.reactivate}
        </Button>
      ) : null}
    </div>
  );

  const columns: ResponsiveColumn<PhysicalCardRecord>[] = [
    {
      key: 'card_uid',
      header: '카드 UID',
      render: (card) => <span className="font-mono font-medium">{card.card_uid}</span>,
    },
    {
      key: 'card_label',
      header: '표면 라벨',
      render: (card) => <span className="text-slate-500">{card.card_label || '-'}</span>,
    },
    {
      key: 'assigned_member_name',
      header: '배정 회원',
      render: (card) => (
        <span className="font-semibold">{card.assigned_member_name || COPY.unassigned}</span>
      ),
    },
    {
      key: 'status',
      header: '발급 상태',
      render: (card) => renderStatusBadge(card.status),
    },
    {
      key: 'actions',
      header: '관리 작업',
      align: 'right',
      render: (card) => renderActions(card),
    },
  ];

  const renderMobileCard = (card: PhysicalCardRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-sm font-bold text-slate-900">{card.card_uid}</p>
          <p className="text-sm font-semibold text-slate-800 mt-0.5">
            {card.assigned_member_name || COPY.unassigned}
          </p>
          <p className="text-xs text-slate-400 mt-1">{card.card_label || '-'}</p>
        </div>
        {renderStatusBadge(card.status)}
      </div>
      <div className="pt-2 border-t border-slate-100">{renderActions(card)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<CreditCard className="w-5 h-5" aria-hidden />}
        title={COPY.title}
        description={COPY.description}
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            {COPY.create}
          </Button>
        }
      />

      <StandardListView<PhysicalCardRecord>
        data={cards}
        columns={columns}
        keyExtractor={(card) => card.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: 'UID·라벨·회원명 검색',
          searchFields: ['card_uid', 'card_label', 'assigned_member_name'],
        }}
        emptyState={{
          title: COPY.emptyTitle,
          description: COPY.emptyDescription,
          actionLabel: COPY.create,
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          if (!submitting) {
            setIsModalOpen(false);
            resetForm();
          }
        }}
        title={COPY.modalTitle}
        description={COPY.modalDescription}
        onSubmit={handleCreate}
        submitLabel="등록"
        isSubmitting={submitting}
        maxWidth="md"
      >
        <FormField label={COPY.uid} htmlFor="card-uid" required>
          <Input
            id="card-uid"
            type="text"
            value={cardUid}
            onChange={(e) => setCardUid(e.target.value)}
            placeholder={COPY.uidPlaceholder}
            className="font-mono"
            required
          />
        </FormField>
        <FormField label={COPY.label} htmlFor="card-label">
          <Input
            id="card-label"
            type="text"
            value={cardLabel}
            onChange={(e) => setCardLabel(e.target.value)}
            placeholder={COPY.labelPlaceholder}
          />
        </FormField>
        <FormField label={COPY.member} htmlFor="member-name">
          <Input
            id="member-name"
            type="text"
            value={memberName}
            onChange={(e) => setMemberName(e.target.value)}
            placeholder={COPY.memberPlaceholder}
          />
        </FormField>
      </FormModal>
    </div>
  );
};
