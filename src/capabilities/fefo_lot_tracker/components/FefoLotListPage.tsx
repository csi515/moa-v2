import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Package, Plus } from 'lucide-react';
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
import {
  type LotItemRecord,
  determineLotStatus,
  getDaysUntilExpiry,
  getFefoRecommendedLot,
} from '../domain/fefoLotEngine';
import { toBusinessDateString } from '@/shared/utils/localDate';

type LotDisplayStatus = ReturnType<typeof determineLotStatus>;

const LOT_STATUS_META: Record<
  LotDisplayStatus,
  { label: string; tone: StatusBadgeTone }
> = {
  available: { label: '정상', tone: 'success' },
  expiring_soon: { label: '임박', tone: 'warning' },
  expired: { label: '폐기대상', tone: 'danger' },
  depleted: { label: '소진됨', tone: 'neutral' },
};

export const FefoLotListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { query } = useList<LotItemRecord>({
    resource: 'fefo_lots',
  });
  const items = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createLot } = useCreate();

  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [lotNumber, setLotNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('2026-12-31');
  const [currentStockQty, setCurrentStockQty] = useState(10);
  const [locationRack, setLocationRack] = useState('A동 1번 랙');

  const [lookupItemCode, setLookupItemCode] = useState('');

  const todayStr = toBusinessDateString();

  const resetForm = () => {
    setItemName('');
    setLotNumber('');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !itemCode.trim()) {
      showToast('품목 코드와 명칭을 입력해주세요.', 'error');
      return;
    }

    const status = determineLotStatus(expiryDate, Number(currentStockQty), todayStr, 30);

    createLot(
      {
        resource: 'fefo_lots',
        values: {
          itemCode,
          itemName,
          lotNumber: lotNumber || `LOT-${Date.now().toString().slice(-6)}`,
          expiryDate,
          currentStockQty: Number(currentStockQty),
          locationRack,
          status,
        },
      },
      {
        onSuccess: () => {
          showToast('신규 로트 및 유통기한이 등록되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
      }
    );
  };

  const recommendedLot = lookupItemCode ? getFefoRecommendedLot(items, lookupItemCode, todayStr) : undefined;

  const renderLotStatus = (lot: LotItemRecord) => {
    const status = determineLotStatus(lot.expiryDate, lot.currentStockQty, todayStr, 30);
    const meta = LOT_STATUS_META[status];
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const columns: ResponsiveColumn<LotItemRecord>[] = [
    {
      key: 'itemName',
      header: '품목명 / 코드',
      render: (lot) => (
        <span className="font-semibold text-slate-900">
          {lot.itemName}{' '}
          <span className="text-slate-500 text-xs font-normal font-mono">({lot.itemCode})</span>
        </span>
      ),
    },
    {
      key: 'lotNumber',
      header: '로트 번호',
      render: (lot) => <span className="font-mono text-xs text-slate-600">{lot.lotNumber}</span>,
    },
    {
      key: 'expiryDate',
      header: '유통기한',
      render: (lot) => <span className="font-mono text-xs">{lot.expiryDate}</span>,
    },
    {
      key: 'daysLeft',
      header: '잔여 일수 (D-Day)',
      render: (lot) => {
        const daysLeft = getDaysUntilExpiry(lot.expiryDate, todayStr);
        return (
          <span className="font-bold tabular-nums font-mono text-xs">
            {daysLeft < 0 ? (
              <span className="text-rose-600">만료됨 ({Math.abs(daysLeft)}일 지남)</span>
            ) : daysLeft <= 30 ? (
              <span className="text-amber-600">D-{daysLeft}일 (임박)</span>
            ) : (
              <span className="text-emerald-600">D-{daysLeft}일</span>
            )}
          </span>
        );
      },
    },
    {
      key: 'locationRack',
      header: '보관 위치',
      render: (lot) => <span className="text-slate-700 text-xs">{lot.locationRack}</span>,
    },
    {
      key: 'currentStockQty',
      header: '재고 수량',
      align: 'right',
      render: (lot) => (
        <span className="font-mono tabular-nums font-semibold text-slate-800">{lot.currentStockQty}개</span>
      ),
    },
    {
      key: 'status',
      header: '상태',
      align: 'center',
      render: (lot) => renderLotStatus(lot),
    },
  ];

  const renderMobileCard = (lot: LotItemRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{lot.itemName}</p>
          <p className="text-xs font-mono text-slate-500">{lot.lotNumber}</p>
        </div>
        {renderLotStatus(lot)}
      </div>
      <p className="text-xs text-slate-600">
        EXP {lot.expiryDate} · {lot.locationRack}
      </p>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Package className="w-5 h-5" aria-hidden />}
        title="원자재 FEFO 유통기한 선출 & 로트 추적 대장"
        description="피부관리용 앰플, 화장품, 식품 등의 입고 로트별 유통기한을 기록하고 가장 빠른 제품을 우선 출고(FEFO)하도록 통제합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            로트 등록
          </Button>
        }
      />

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
        <h4 className="text-sm font-semibold text-slate-800">FEFO 최우선 출고 권고 로트 조회</h4>
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <Input
            type="text"
            value={lookupItemCode}
            onChange={(e) => setLookupItemCode(e.target.value)}
            placeholder="품목 코드 입력 (예: AMP-01)"
            className="sm:max-w-xs"
          />
          {lookupItemCode && recommendedLot ? (
            <p className="text-sm text-slate-700">
              <strong>[{recommendedLot.lotNumber}]</strong> 로트(유통기한: {recommendedLot.expiryDate}, 잔여:{' '}
              {recommendedLot.currentStockQty}개, 위치: {recommendedLot.locationRack})를 먼저 사용하세요.
            </p>
          ) : lookupItemCode ? (
            <p className="text-sm text-slate-500">출고 가능한 잔여 로트가 없습니다.</p>
          ) : null}
        </div>
      </div>

      <StandardListView<LotItemRecord>
        data={items}
        columns={columns}
        keyExtractor={(lot) => lot.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 로트가 없습니다',
          description: '신규 로트 및 유통기한 정보를 등록하여 선입선출 관리를 시작하세요.',
          actionLabel: '로트 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="신규 로트 등록"
        description="품목·로트·유통기한 및 보관 위치를 입력합니다."
        onSubmit={handleRegister}
        submitLabel="로트 등록"
        maxWidth="lg"
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="품목 코드" htmlFor="item-code" required>
            <Input
              id="item-code"
              type="text"
              value={itemCode}
              onChange={(e) => setItemCode(e.target.value)}
              placeholder="예: AMP-01"
              required
            />
          </FormField>
          <FormField label="품목명" htmlFor="item-name" required>
            <Input
              id="item-name"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="예: 히알루론 재생 앰플"
              required
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="로트 번호 (Lot No.)" htmlFor="lot-number">
            <Input
              id="lot-number"
              type="text"
              value={lotNumber}
              onChange={(e) => setLotNumber(e.target.value)}
              placeholder="자동 채번 (미입력 시)"
            />
          </FormField>
          <FormField label="유통기한 (EXP)" htmlFor="expiry-date">
            <Input
              id="expiry-date"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="입고 수량" htmlFor="stock-qty">
            <Input
              id="stock-qty"
              type="number"
              value={currentStockQty}
              onChange={(e) => setCurrentStockQty(Number(e.target.value))}
            />
          </FormField>
          <FormField label="보관 랙/선반 위치" htmlFor="location-rack">
            <Input
              id="location-rack"
              type="text"
              value={locationRack}
              onChange={(e) => setLocationRack(e.target.value)}
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};