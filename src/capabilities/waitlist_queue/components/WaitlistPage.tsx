import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Hourglass, Plus } from 'lucide-react';
import {
  isOfferExpired,
  sortWaitlistQueue,
  type BookingWaitlistEntry,
  type WaitlistStatus,
} from '../domain/waitlistEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  type ResponsiveColumn,
  type StatusBadgeTone,
} from '@/shared/components/ui';

const STATUS_UI: Record<WaitlistStatus, { label: string; tone: StatusBadgeTone }> = {
  WAITING: { label: '순번 대기 중', tone: 'info' },
  OFFERED: { label: '자리 제안 발송됨', tone: 'warning' },
  CONVERTED: { label: '예약 확정 완료', tone: 'success' },
  EXPIRED: { label: '제안 시간 만료', tone: 'neutral' },
};

export const WaitlistPage: React.FC = () => {
  const { query } = useList<BookingWaitlistEntry>({
    resource: 'booking_waitlists',
    sorters: [
      { field: 'booking_slot_id', order: 'asc' },
      { field: 'queue_order', order: 'asc' },
    ],
    pagination: { pageSize: 50 },
  });

  const rawEntries = query?.data?.data ?? [];
  const entries = sortWaitlistQueue(rawEntries);
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createEntry } = useCreate();
  const { mutate: updateEntry } = useUpdate();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [slotId, setSlotId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [queueOrder, setQueueOrder] = useState(1);

  const handleOpenModal = () => {
    setSlotId('');
    setCustomerId('');
    setQueueOrder(entries.length + 1);
    setIsModalOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotId.trim() || !customerId.trim()) {
      showToast('슬롯 ID와 고객 ID를 입력해주세요.', 'error');
      return;
    }

    createEntry(
      {
        resource: 'booking_waitlists',
        values: {
          booking_slot_id: slotId,
          customer_id: customerId,
          queue_order: Number(queueOrder),
          status: 'WAITING',
        },
      },
      {
        onSuccess: () => {
          showToast('대기자가 등록되었습니다.', 'success');
          setIsModalOpen(false);
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '등록 실패');
        },
      }
    );
  };

  const handleOfferSlot = (entry: BookingWaitlistEntry) => {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);

    if (entry.id == null) return;

    updateEntry(
      {
        resource: 'booking_waitlists',
        id: entry.id,
        values: {
          status: 'OFFERED',
          offered_at: now.toISOString(),
          expires_at: expiresAt.toISOString(),
          updated_at: now.toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast('자리 제안이 발송되었습니다.', 'success');
          refetch();
        },
      }
    );
  };

  const handleConvertBooking = (entry: BookingWaitlistEntry) => {
    if (entry.id == null) return;
    updateEntry(
      {
        resource: 'booking_waitlists',
        id: entry.id,
        values: {
          status: 'CONVERTED',
          updated_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast('예약이 확정되었습니다.', 'success');
          refetch();
        },
      }
    );
  };

  const handleExpireOffer = (entry: BookingWaitlistEntry) => {
    if (entry.id == null) return;
    updateEntry(
      {
        resource: 'booking_waitlists',
        id: entry.id,
        values: {
          status: 'EXPIRED',
          updated_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast('제안이 만료 처리되었습니다.', 'info');
          refetch();
        },
      }
    );
  };

  const renderStatus = (entry: BookingWaitlistEntry) => {
    const meta = STATUS_UI[entry.status];
    const expired = entry.status === 'OFFERED' && isOfferExpired(entry.offered_at, 30);
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        <StatusBadge status={meta.tone} dot size="sm">
          {meta.label}
        </StatusBadge>
        {expired && (
          <StatusBadge status="danger" size="sm">
            만료됨
          </StatusBadge>
        )}
      </div>
    );
  };

  const renderOfferTimes = (entry: BookingWaitlistEntry) => {
    if (!entry.offered_at) {
      return <span className="text-xs text-slate-400">미발송</span>;
    }
    return (
      <div className="text-xs text-slate-600 tabular-nums">
        <p>
          제안:{' '}
          {new Date(entry.offered_at).toLocaleTimeString('ko-KR', {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
        {entry.expires_at && (
          <p className="text-slate-400">
            만료:{' '}
            {new Date(entry.expires_at).toLocaleTimeString('ko-KR', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        )}
      </div>
    );
  };

  const renderActions = (entry: BookingWaitlistEntry) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {entry.status === 'WAITING' && (
        <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => handleOfferSlot(entry)}>
          자리 제안
        </Button>
      )}
      {entry.status === 'OFFERED' && (
        <>
          <Button
            type="button"
            variant="success"
            size="sm"
            className="min-h-11"
            onClick={() => handleConvertBooking(entry)}
          >
            예약 확정
          </Button>
          <Button type="button" variant="secondary" size="sm" className="min-h-11" onClick={() => handleExpireOffer(entry)}>
            만료 처리
          </Button>
        </>
      )}
    </div>
  );

  const columns: ResponsiveColumn<BookingWaitlistEntry>[] = [
    {
      key: 'queue_order',
      header: '순번',
      render: (e) => <span className="font-bold text-slate-900 tabular-nums">#{e.queue_order}</span>,
    },
    {
      key: 'status',
      header: '상태',
      render: (e) => renderStatus(e),
    },
    {
      key: 'booking_slot_id',
      header: '슬롯 ID',
      render: (e) => <span className="font-mono text-sm text-slate-800">{e.booking_slot_id}</span>,
    },
    {
      key: 'customer_id',
      header: '고객 식별번호',
      render: (e) => <span className="font-mono text-xs text-slate-600">{e.customer_id}</span>,
    },
    {
      key: 'offered_at',
      header: '제안 / 만료 시각',
      render: (e) => renderOfferTimes(e),
    },
    {
      key: 'actions',
      header: '관리 액션',
      align: 'right',
      render: (e) => renderActions(e),
    },
  ];

  const renderMobileCard = (entry: BookingWaitlistEntry) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-bold text-slate-900 tabular-nums">#{entry.queue_order}</p>
          <p className="font-mono text-xs text-slate-600 mt-0.5">{entry.booking_slot_id}</p>
          <p className="font-mono text-xs text-slate-500">{entry.customer_id}</p>
        </div>
        {renderStatus(entry)}
      </div>
      {renderOfferTimes(entry)}
      <div className="pt-2 border-t border-slate-100">{renderActions(entry)}</div>
    </div>
  );

  const listKey = (entry: BookingWaitlistEntry, index: number) =>
    entry.id ?? `${entry.booking_slot_id}-${entry.customer_id}-${entry.queue_order}-${index}`;

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Hourglass className="w-5 h-5" aria-hidden />}
        title="시간표/수업 마감 취소 대기열 관리"
        description="수업 마감 시 취소 공석을 선착순(FIFO)으로 자동 제안하고 공석 손실을 방지합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={handleOpenModal}
          >
            대기자 수동 등록
          </Button>
        }
      />

      <StandardListView<BookingWaitlistEntry>
        data={entries}
        columns={columns}
        keyExtractor={listKey}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '슬롯 ID·고객 ID 검색',
          searchFields: ['booking_slot_id', 'customer_id'],
        }}
        emptyState={{
          title: '현재 대기 중인 고객이 없습니다',
          description: '마감 슬롯에 취소 공석이 생기면 선착순 대기자에게 제안할 수 있습니다.',
          actionLabel: '대기자 등록',
          onAction: handleOpenModal,
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="대기자 수동 등록"
        onSubmit={handleCreateSubmit}
        submitLabel="등록"
        maxWidth="md"
      >
        <FormField label="시간표 슬롯 식별자 (Slot ID)" htmlFor="slot-id" required>
          <Input
            id="slot-id"
            type="text"
            required
            placeholder="예: slot-studio-20261019-10"
            value={slotId}
            onChange={(e) => setSlotId(e.target.value)}
          />
        </FormField>
        <FormField label="고객 ID / 회원 번호" htmlFor="customer-id" required>
          <Input
            id="customer-id"
            type="text"
            required
            placeholder="고객 UUID 또는 회원 ID"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
          />
        </FormField>
        <FormField label="대기 순번" htmlFor="queue-order" required>
          <Input
            id="queue-order"
            type="number"
            min={1}
            required
            value={queueOrder}
            onChange={(e) => setQueueOrder(Number(e.target.value))}
            className="tabular-nums"
          />
        </FormField>
      </FormModal>
    </div>
  );
};