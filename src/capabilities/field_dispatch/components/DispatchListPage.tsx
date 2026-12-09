import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { formatLocalDateTimeInput } from '@/shared/utils/localDate';
import { Car, Plus, ExternalLink } from 'lucide-react';
import {
  evaluateTravelConflict,
  getDispatchOrderTimeRange,
  type DispatchOrderInput,
  type DispatchStatus,
} from '../domain/dispatchEngine';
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

interface DispatchOrderRow {
  id: string;
  tenant_id: string;
  customer_id?: string | null;
  staff_id?: string | null;
  service_name: string;
  service_address: string;
  address_detail?: string | null;
  scheduled_at: string;
  estimated_duration_min: number;
  travel_buffer_min: number;
  status: DispatchStatus;
  before_photo_url?: string | null;
  after_photo_url?: string | null;
  memo?: string | null;
}

const DISPATCH_STATUS_META: Record<DispatchStatus, { label: string; tone: StatusBadgeTone }> = {
  BOOKED: { label: '예약 접수', tone: 'info' },
  ASSIGNED: { label: '담당자 배정', tone: 'neutral' },
  EN_ROUTE: { label: '출발/이동 중', tone: 'warning' },
  WORKING: { label: '현장 작업 중', tone: 'success' },
  COMPLETED: { label: '파견 완료', tone: 'neutral' },
  CANCELLED: { label: '취소됨', tone: 'danger' },
};

const STATUS_OPTIONS: { value: DispatchStatus; label: string }[] = [
  { value: 'BOOKED', label: '예약 접수' },
  { value: 'ASSIGNED', label: '담당자 배정' },
  { value: 'EN_ROUTE', label: '출발/이동 중' },
  { value: 'WORKING', label: '현장 작업 중' },
  { value: 'COMPLETED', label: '파견 완료' },
  { value: 'CANCELLED', label: '취소' },
];

export const DispatchListPage: React.FC = () => {
  const { query } = useList<DispatchOrderRow>({
    resource: 'dispatch_orders',
    sorters: [{ field: 'scheduled_at', order: 'asc' }],
  });

  const orders = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createOrder } = useCreate();
  const { mutate: updateOrder } = useUpdate();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [serviceName, setServiceName] = useState('');
  const [serviceAddress, setServiceAddress] = useState('');
  const [addressDetail, setAddressDetail] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [durationMin, setDurationMin] = useState(60);
  const [bufferMin, setBufferMin] = useState(30);
  const [memo, setMemo] = useState('');
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  const handleOpenModal = () => {
    setServiceName('');
    setServiceAddress('');
    setAddressDetail('');
    setScheduledAt(formatLocalDateTimeInput(new Date(Date.now() + 3600 * 1000)));
    setDurationMin(60);
    setBufferMin(30);
    setMemo('');
    setConflictWarning(null);
    setIsModalOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const newOrderInput: DispatchOrderInput = {
      service_name: serviceName,
      service_address: serviceAddress,
      address_detail: addressDetail,
      scheduled_at: scheduledAt,
      estimated_duration_min: Number(durationMin),
      travel_buffer_min: Number(bufferMin),
      status: 'BOOKED',
    };

    const hasConflict = evaluateTravelConflict(orders, newOrderInput);
    if (hasConflict && !conflictWarning) {
      setConflictWarning(
        '기존 파견 일정 및 이동 버퍼 시간과 중복됩니다. 그래도 등록하시겠습니까?'
      );
      return;
    }

    createOrder(
      {
        resource: 'dispatch_orders',
        values: {
          service_name: serviceName,
          service_address: serviceAddress,
          address_detail: addressDetail || null,
          scheduled_at: new Date(scheduledAt).toISOString(),
          estimated_duration_min: Number(durationMin),
          travel_buffer_min: Number(bufferMin),
          status: 'BOOKED',
          memo: memo || null,
        },
      },
      {
        onSuccess: () => {
          showToast('출장 파견 일정이 등록되었습니다.', 'success');
          setIsModalOpen(false);
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '파견 등록 실패');
        },
      }
    );
  };

  const handleStatusChange = (orderId: string, nextStatus: DispatchStatus) => {
    updateOrder(
      {
        resource: 'dispatch_orders',
        id: orderId,
        values: {
          status: nextStatus,
          updated_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast('파견 상태가 변경되었습니다.', 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '상태 변경 실패');
        },
      }
    );
  };

  const renderStatusBadge = (status: DispatchStatus) => {
    const meta = DISPATCH_STATUS_META[status] ?? DISPATCH_STATUS_META.BOOKED;
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const renderMapLinks = (address: string) => {
    const encodedAddr = encodeURIComponent(address);
    const kakaoMapUrl = `https://map.kakao.com/link/search/${encodedAddr}`;
    const naverMapUrl = `https://map.naver.com/v5/search/${encodedAddr}`;
    return (
      <div className="flex flex-wrap items-center gap-1.5 mt-1">
        <a
          href={kakaoMapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-amber-800 bg-amber-50 hover:bg-amber-100 px-2 py-1 rounded border border-amber-200 min-h-11"
        >
          카카오맵
          <ExternalLink className="w-3 h-3" aria-hidden />
        </a>
        <a
          href={naverMapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded border border-emerald-200 min-h-11"
        >
          네이버지도
          <ExternalLink className="w-3 h-3" aria-hidden />
        </a>
      </div>
    );
  };

  const renderStatusSelect = (order: DispatchOrderRow) => (
    <select
      value={order.status}
      onChange={(e) => handleStatusChange(order.id, e.target.value as DispatchStatus)}
      className={`${FORM_CONTROL_CLASS} text-xs min-h-11`}
      aria-label={`${order.service_name} 상태 변경`}
    >
      {STATUS_OPTIONS.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );

  const columns: ResponsiveColumn<DispatchOrderRow>[] = [
    {
      key: 'status',
      header: '상태',
      render: (order) => renderStatusBadge(order.status),
    },
    {
      key: 'service_name',
      header: '서비스명',
      render: (order) => (
        <div>
          <span className="text-sm font-semibold text-slate-900">{order.service_name}</span>
          {order.memo ? <p className="text-xs text-slate-400 mt-0.5">{order.memo}</p> : null}
        </div>
      ),
    },
    {
      key: 'scheduled_at',
      header: '방문 일시 / 소요',
      render: (order) => {
        const { workEndTime, bufferEndTime } = getDispatchOrderTimeRange(order);
        return (
          <div>
            <p className="text-sm text-slate-900 tabular-nums">
              {new Date(order.scheduled_at).toLocaleString('ko-KR', {
                month: 'numeric',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              작업 {order.estimated_duration_min}분 (~
              {workEndTime.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}) + 이동{' '}
              {order.travel_buffer_min}분 (~
              {bufferEndTime.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })})
            </p>
          </div>
        );
      },
    },
    {
      key: 'service_address',
      header: '방문지 주소',
      render: (order) => (
        <div>
          <p className="text-sm text-slate-800">
            {order.service_address}
            {order.address_detail ? ` ${order.address_detail}` : ''}
          </p>
          {renderMapLinks(order.service_address)}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '상태 변경',
      align: 'right',
      render: (order) => renderStatusSelect(order),
    },
  ];

  const renderMobileCard = (order: DispatchOrderRow) => (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">{order.service_name}</p>
            {order.memo ? <p className="text-xs text-slate-500 mt-0.5">{order.memo}</p> : null}
          </div>
          {renderStatusBadge(order.status)}
        </div>
        <p className="text-xs text-slate-600 tabular-nums">
          {new Date(order.scheduled_at).toLocaleString('ko-KR', {
            month: 'numeric',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
          {' · '}
          작업 {order.estimated_duration_min}분 / 이동 {order.travel_buffer_min}분
        </p>
        <p className="text-xs text-slate-700">
          {order.service_address}
          {order.address_detail ? ` ${order.address_detail}` : ''}
        </p>
        {renderMapLinks(order.service_address)}
        <div className="pt-2 border-t border-slate-100">{renderStatusSelect(order)}</div>
      </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Car className="w-5 h-5" aria-hidden />}
        title="출장 및 방문 파견 관리"
        description="방문 일정, 이동 버퍼 시간 자동 계산 및 지도 길안내 연동"
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={handleOpenModal}
          >
            새 출장 파견 등록
          </Button>
        }
      />

      <StandardListView<DispatchOrderRow>
        data={orders}
        columns={columns}
        keyExtractor={(order) => order.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 출장 파견 일정이 없습니다',
          description: '신규 출장 서비스를 등록하여 이동 경로와 일정을 체계적으로 관리해보세요.',
          actionLabel: '새 출장 파견 등록',
          onAction: handleOpenModal,
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="새 출장 파견 등록"
        description="방문 일정과 이동 버퍼를 입력하여 파견을 등록합니다."
        onSubmit={handleCreateSubmit}
        submitLabel={conflictWarning ? '충돌 무시하고 등록' : '등록 완료'}
        maxWidth="md"
      >
        <FormField label="서비스명" htmlFor="dispatch-service-name" required>
          <Input
            id="dispatch-service-name"
            type="text"
            required
            placeholder="예: 에어컨 분해 세척, 출장 세차 등"
            value={serviceName}
            onChange={(e) => setServiceName(e.target.value)}
          />
        </FormField>
        <FormField label="방문지 주소" htmlFor="dispatch-address" required>
          <Input
            id="dispatch-address"
            type="text"
            required
            placeholder="예: 서울시 강남구 테헤란로 123"
            value={serviceAddress}
            onChange={(e) => setServiceAddress(e.target.value)}
          />
        </FormField>
        <FormField label="상세 주소 (동/호수)" htmlFor="dispatch-address-detail">
          <Input
            id="dispatch-address-detail"
            type="text"
            placeholder="예: 101동 1204호"
            value={addressDetail}
            onChange={(e) => setAddressDetail(e.target.value)}
          />
        </FormField>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <FormField label="방문 일시" htmlFor="dispatch-scheduled" required>
            <Input
              id="dispatch-scheduled"
              type="datetime-local"
              required
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
          </FormField>
          <FormField label="작업시간(분)" htmlFor="dispatch-duration" required>
            <Input
              id="dispatch-duration"
              type="number"
              min={10}
              step={10}
              value={durationMin}
              onChange={(e) => setDurationMin(Number(e.target.value))}
            />
          </FormField>
          <FormField label="이동버퍼(분)" htmlFor="dispatch-buffer" required>
            <Input
              id="dispatch-buffer"
              type="number"
              min={0}
              step={5}
              value={bufferMin}
              onChange={(e) => setBufferMin(Number(e.target.value))}
            />
          </FormField>
        </div>
        <FormField label="특이사항 메모" htmlFor="dispatch-memo">
          <textarea
            id="dispatch-memo"
            rows={2}
            placeholder="방문 전 연락 요청 등"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            className={`${FORM_CONTROL_CLASS} resize-none`}
          />
        </FormField>
        {conflictWarning ? (
          <div
            className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800"
            role="alert"
          >
            {conflictWarning}
          </div>
        ) : null}
      </FormModal>
    </div>
  );
};