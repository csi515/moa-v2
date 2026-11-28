import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { ClipboardCheck, Plus } from 'lucide-react';
import {
  type ProcurementMatchRecord,
  type ProcurementStage,
  validateThreeWayMatch,
} from '../domain/procurement3WayEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  Money,
  type ResponsiveColumn,
  type StatusBadgeTone,
} from '@/shared/components/ui';

const STAGE_UI: Record<ProcurementStage, { label: string; tone: StatusBadgeTone }> = {
  PR_REQUESTED: { label: '구매 요청', tone: 'neutral' },
  PO_APPROVED: { label: '입고 대기', tone: 'warning' },
  GR_RECEIVED: { label: '입고 접수', tone: 'info' },
  MATCHED: { label: '3자 일치', tone: 'success' },
  DISCREPANCY: { label: '불일치 경고', tone: 'danger' },
};

export const Procurement3WayListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [requisitionNumber, setRequisitionNumber] = useState('');
  const [itemName, setItemName] = useState('');
  const [requestedQty, setRequestedQty] = useState(10);
  const [approvedPrice, setApprovedPrice] = useState(30000);

  const { query } = useList<ProcurementMatchRecord>({
    resource: 'procurement_matches',
    pagination: { pageSize: 30 },
  });

  const items = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createRecord } = useCreate();
  const { mutate: updateRecord } = useUpdate();

  const resetForm = () => {
    setRequisitionNumber('');
    setItemName('');
    setRequestedQty(10);
    setApprovedPrice(30000);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) {
      showToast('품목명을 입력해주세요.', 'error');
      return;
    }

    createRecord(
      {
        resource: 'procurement_matches',
        values: {
          requisitionNumber: requisitionNumber || `PR-${Date.now().toString().slice(-4)}`,
          itemName,
          requestedQty: Number(requestedQty),
          approvedQty: Number(requestedQty),
          approvedUnitPrice: Number(approvedPrice),
          receivedQty: 0,
          invoicedUnitPrice: Number(approvedPrice),
          status: 'PO_APPROVED',
        },
      },
      {
        onSuccess: () => {
          showToast('구매 발주서가 등록되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '발주 등록 실패');
        },
      }
    );
  };

  const handleVerifyReceipt = (record: ProcurementMatchRecord, receivedQty: number, invoicedPrice: number) => {
    const matchResult = validateThreeWayMatch(
      record.approvedQty,
      receivedQty,
      record.approvedUnitPrice,
      invoicedPrice
    );

    updateRecord(
      {
        resource: 'procurement_matches',
        id: record.id,
        values: {
          ...record,
          receivedQty,
          invoicedUnitPrice: invoicedPrice,
          status: matchResult.isMatched ? 'MATCHED' : 'DISCREPANCY',
        },
      },
      {
        onSuccess: () => {
          if (matchResult.isMatched) {
            showToast('3-Way 일치 검증 완료! 매입 장부에 반영되었습니다.', 'success');
          } else {
            showToast(`불일치 감지: ${matchResult.reason}`, 'warning');
          }
          refetch();
        },
      }
    );
  };

  const renderStatus = (record: ProcurementMatchRecord) => {
    const meta = STAGE_UI[record.status];
    const match =
      record.status === 'DISCREPANCY'
        ? validateThreeWayMatch(
            record.approvedQty,
            record.receivedQty,
            record.approvedUnitPrice,
            record.invoicedUnitPrice
          )
        : null;

    return (
      <div className="space-y-1">
        <StatusBadge status={meta.tone} dot size="sm">
          {meta.label}
        </StatusBadge>
        {match?.reason && (
          <p className="text-[11px] text-rose-600 leading-snug">{match.reason}</p>
        )}
      </div>
    );
  };

  const renderActions = (record: ProcurementMatchRecord) =>
    record.status === 'PO_APPROVED' ? (
      <Button
        type="button"
        variant="success"
        size="sm"
        className="min-h-11"
        onClick={() => handleVerifyReceipt(record, record.approvedQty, record.approvedUnitPrice)}
      >
        정상 입고 확정
      </Button>
    ) : null;

  const columns: ResponsiveColumn<ProcurementMatchRecord>[] = [
    {
      key: 'requisitionNumber',
      header: 'PR 번호',
      render: (r) => <span className="font-mono text-slate-800">{r.requisitionNumber}</span>,
    },
    {
      key: 'itemName',
      header: '품목명',
      render: (r) => <span className="font-medium text-slate-900">{r.itemName}</span>,
    },
    {
      key: 'approvedQty',
      header: '발주 수량 / 단가',
      render: (r) => (
        <span className="text-slate-700 tabular-nums">
          {r.approvedQty}개 @ <Money amount={r.approvedUnitPrice} format="won" />
        </span>
      ),
    },
    {
      key: 'receivedQty',
      header: '실제 입고 수량 / 청구 단가',
      render: (r) => (
        <span className="text-slate-700 tabular-nums">
          {r.receivedQty}개 @ <Money amount={r.invoicedUnitPrice} format="won" />
        </span>
      ),
    },
    {
      key: 'status',
      header: '매칭 상태',
      render: (r) => renderStatus(r),
    },
    {
      key: 'actions',
      header: '입고 검수 처리',
      align: 'right',
      render: (r) => renderActions(r),
    },
  ];

  const renderMobileCard = (record: ProcurementMatchRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono text-sm font-bold text-slate-900">{record.requisitionNumber}</p>
          <p className="font-medium text-slate-800 mt-0.5">{record.itemName}</p>
        </div>
        {renderStatus(record)}
      </div>
      <div className="text-xs text-slate-600 space-y-0.5 tabular-nums">
        <p>
          발주: {record.approvedQty}개 @ <Money amount={record.approvedUnitPrice} format="won" />
        </p>
        <p>
          입고: {record.receivedQty}개 @ <Money amount={record.invoicedUnitPrice} format="won" />
        </p>
      </div>
      <div className="pt-2 border-t border-slate-100">{renderActions(record)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<ClipboardCheck className="w-5 h-5" aria-hidden />}
        title="3-Way 구매요청·발주·입고검수 매칭 트래커"
        description="구매 요청(PR)부터 발주 승인(PO), 거래처 입고 검수(GR) 간 수량·단가를 3자 대조하여 매장 누수를 방지합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            발주 등록
          </Button>
        }
      />

      <StandardListView<ProcurementMatchRecord>
        data={items}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: 'PR 번호·품목명 검색',
          searchFields: ['requisitionNumber', 'itemName'],
        }}
        emptyState={{
          title: '발주 및 구매 매칭 내역이 없습니다',
          description: '발주 등록 후 입고 검수 시 3-Way 일치 여부를 자동 검증합니다.',
          actionLabel: '발주 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="구매 발주 등록"
        description="PR 번호·품목·수량·승인 단가를 입력합니다."
        onSubmit={handleRegister}
        submitLabel="발주 등록"
        maxWidth="lg"
      >
        <FormField label="구매요청(PR) 번호" htmlFor="pr-number">
          <Input
            id="pr-number"
            type="text"
            value={requisitionNumber}
            onChange={(e) => setRequisitionNumber(e.target.value)}
            placeholder="자동 채번 (미입력 시)"
          />
        </FormField>
        <FormField label="발주 품목명" htmlFor="item-name" required>
          <Input
            id="item-name"
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="예: 피부 재생 앰플 100ml"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="발주 수량" htmlFor="requested-qty" required>
            <Input
              id="requested-qty"
              type="number"
              min={1}
              value={requestedQty}
              onChange={(e) => setRequestedQty(Number(e.target.value))}
              required
            />
          </FormField>
          <FormField label="승인 단가 (원)" htmlFor="approved-price" required>
            <Input
              id="approved-price"
              type="number"
              min={0}
              value={approvedPrice}
              onChange={(e) => setApprovedPrice(Number(e.target.value))}
              className="tabular-nums"
              required
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};