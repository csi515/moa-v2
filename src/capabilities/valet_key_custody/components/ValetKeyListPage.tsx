import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Key, Plus } from 'lucide-react';
import {
  validateVehicleNumber,
  validateSlotAvailability,
  transitionValetStatus,
  type ValetTicketRecord,
  type ValetCustodyStatus,
} from '../domain/valetKeyEngine';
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

const VALET_STATUS_META: Record<ValetCustodyStatus, { label: string; tone: StatusBadgeTone }> = {
  PARKED: { label: '키 보관중', tone: 'warning' },
  DISPATCH_REQUESTED: { label: '출차 요청됨', tone: 'info' },
  DELIVERED: { label: '인도 완료', tone: 'neutral' },
};

export const ValetKeyListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [slotNumber, setSlotNumber] = useState(1);
  const [scratchNotes, setScratchNotes] = useState('');
  const valetFee = 3000;

  const { query } = useList<ValetTicketRecord>({
    resource: 'valet_tickets',
    sorters: [{ field: 'parked_at', order: 'desc' }],
    pagination: { pageSize: 30 },
  });

  const tickets = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createTicket } = useCreate();
  const { mutate: updateTicket } = useUpdate();

  const occupiedSlots = tickets
    .filter((t) => t.status !== 'DELIVERED')
    .map((t) => t.slot_number);

  const resetForm = () => {
    setVehicleNumber('');
    setVehicleModel('');
    setScratchNotes('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const vCheck = validateVehicleNumber(vehicleNumber);
    if (!vCheck.isValid) {
      showToast(vCheck.error || '차량 번호 오류', 'error');
      return;
    }
    const slotCheck = validateSlotAvailability(slotNumber, occupiedSlots, 50);
    if (!slotCheck.isAvailable) {
      showToast(slotCheck.error || '슬롯 오류', 'error');
      return;
    }

    createTicket(
      {
        resource: 'valet_tickets',
        values: {
          ticket_number: `V-${Date.now().toString().slice(-4)}`,
          slot_number: slotNumber,
          vehicle_number: vehicleNumber.trim(),
          vehicle_model: vehicleModel.trim() || undefined,
          scratch_notes: scratchNotes.trim() || undefined,
          valet_fee: valetFee,
          is_fee_paid: true,
          status: 'PARKED',
          parked_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`차량 [${vehicleNumber}] 입차 완료 (키 슬롯: ${slotNumber}번)`, 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '입차 등록 실패');
        },
      }
    );
  };

  const handleStatusChange = (
    ticket: ValetTicketRecord,
    action: 'REQUEST_DISPATCH' | 'DELIVER_KEY'
  ) => {
    const res = transitionValetStatus(ticket.status, action);
    if (!res.isAllowed) {
      showToast(res.error || '작업 불가', 'error');
      return;
    }

    updateTicket(
      {
        resource: 'valet_tickets',
        id: ticket.id,
        values: {
          status: res.nextStatus,
          delivered_at: action === 'DELIVER_KEY' ? new Date().toISOString() : undefined,
        },
      },
      {
        onSuccess: () => {
          showToast(action === 'DELIVER_KEY' ? '차량 키 인도 완료' : '출차 요청 접수됨', 'success');
          refetch();
        },
      }
    );
  };

  const renderStatusBadge = (status: ValetCustodyStatus) => {
    const meta = VALET_STATUS_META[status];
    return (
      <StatusBadge status={meta.tone} dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const renderActions = (ticket: ValetTicketRecord) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {ticket.status === 'PARKED' && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => handleStatusChange(ticket, 'REQUEST_DISPATCH')}
        >
          출차 요청
        </Button>
      )}
      {ticket.status === 'DISPATCH_REQUESTED' && (
        <Button
          type="button"
          variant="success"
          size="sm"
          onClick={() => handleStatusChange(ticket, 'DELIVER_KEY')}
        >
          키 인도 완료
        </Button>
      )}
    </div>
  );

  const columns: ResponsiveColumn<ValetTicketRecord>[] = [
    {
      key: 'slot_number',
      header: '슬롯 번호',
      render: (t) => (
        <span className="font-bold text-slate-900 tabular-nums">No. {t.slot_number}</span>
      ),
    },
    {
      key: 'ticket_number',
      header: '티켓 번호',
      render: (t) => <span className="font-mono text-slate-700">{t.ticket_number}</span>,
    },
    {
      key: 'vehicle_number',
      header: '차량 번호 / 차종',
      render: (t) => (
        <span className="font-semibold text-slate-800">
          {t.vehicle_number}{' '}
          <span className="text-xs font-normal text-slate-400">
            ({t.vehicle_model || '차종미입력'})
          </span>
        </span>
      ),
    },
    {
      key: 'parked_at',
      header: '입차 일시',
      render: (t) => (
        <span className="text-slate-500 tabular-nums">
          {new Date(t.parked_at).toLocaleTimeString('ko-KR')}
        </span>
      ),
    },
    {
      key: 'scratch_notes',
      header: '외관 특이사항',
      render: (t) => (
        <span className="text-xs text-slate-500">{t.scratch_notes || '-'}</span>
      ),
    },
    {
      key: 'status',
      header: '상태',
      render: (t) => renderStatusBadge(t.status),
    },
    {
      key: 'actions',
      header: '출차 작업',
      align: 'right',
      render: (t) => renderActions(t),
    },
  ];

  const renderMobileCard = (ticket: ValetTicketRecord) => (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-slate-900 tabular-nums">No. {ticket.slot_number}</p>
          <p className="text-sm font-semibold text-slate-800 mt-0.5">
            {ticket.vehicle_number}
            <span className="text-xs font-normal text-slate-400 ml-1">
              ({ticket.vehicle_model || '차종미입력'})
            </span>
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono">{ticket.ticket_number}</p>
        </div>
        {renderStatusBadge(ticket.status)}
      </div>
      {ticket.scratch_notes && (
        <p className="text-xs text-slate-500">{ticket.scratch_notes}</p>
      )}
      <div className="pt-2 border-t border-slate-100">{renderActions(ticket)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Key className="w-5 h-5" />}
        title="차량 키 및 발렛 입출차 보관 대장"
        description="발렛 입차 차량 키 슬롯 번호 매핑 및 출차 인도 상태를 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 발렛 입차 등록
          </Button>
        }
      />

      <StandardListView<ValetTicketRecord>
        data={tickets}
        columns={columns}
        keyExtractor={(t) => t.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '보관 중인 차량 키가 없습니다',
          description: '첫 입차를 등록하면 키 슬롯 매핑과 출차 인도 상태를 관리할 수 있습니다.',
          actionLabel: '+ 신규 발렛 입차 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="신규 발렛 입차 접수"
        description="차량 번호와 키 보관함 슬롯을 매핑하여 입차를 등록합니다."
        onSubmit={handleCreate}
        submitLabel="입차 완료"
        maxWidth="md"
      >
        <FormField label="차량 번호" htmlFor="vehicle-number" required>
          <Input
            id="vehicle-number"
            type="text"
            value={vehicleNumber}
            onChange={(e) => setVehicleNumber(e.target.value)}
            placeholder="예: 12가 3456"
            className="font-semibold"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="차종/모델" htmlFor="vehicle-model">
            <Input
              id="vehicle-model"
              type="text"
              value={vehicleModel}
              onChange={(e) => setVehicleModel(e.target.value)}
              placeholder="예: 제네시스 G80"
            />
          </FormField>
          <FormField label="키 보관함 슬롯 번호" htmlFor="slot-number" required>
            <Input
              id="slot-number"
              type="number"
              value={slotNumber}
              onChange={(e) => setSlotNumber(Number(e.target.value))}
              className="font-bold tabular-nums"
              required
            />
          </FormField>
        </div>
        <FormField label="외관 스크래치/특이사항" htmlFor="scratch-notes">
          <textarea
            id="scratch-notes"
            value={scratchNotes}
            onChange={(e) => setScratchNotes(e.target.value)}
            placeholder="예: 조수석 범퍼 하단 미세 긁힘 있음"
            className={`${FORM_CONTROL_CLASS} resize-none`}
            rows={2}
          />
        </FormField>
      </FormModal>
    </div>
  );
};
