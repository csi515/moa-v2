import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Hammer, Plus, ArrowRight } from 'lucide-react';
import {
  computeOrderPayments,
  advanceCraftStage,
  validateCustomOrderInput,
  type CustomCraftOrderRecord,
  type CraftStage,
} from '../domain/customOrderEngine';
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

const STAGE_META: Record<CraftStage, { label: string; tone: StatusBadgeTone }> = {
  ORDER_RECEIVED: { label: '1. 사양 확정', tone: 'neutral' },
  IN_PRODUCTION: { label: '2. 공방 제작중', tone: 'warning' },
  QUALITY_INSPECTED: { label: '3. 품질 검수완료', tone: 'info' },
  READY_FOR_PICKUP: { label: '4. 픽업 대기', tone: 'warning' },
  FULFILLED: { label: '5. 전달 완료', tone: 'success' },
};

export const CustomOrderListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [customText, setCustomText] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [colorPalette, setColorPalette] = useState('');
  const [totalPrice, setTotalPrice] = useState(85000);
  const [deliveryDate, setDeliveryDate] = useState('2026-10-25');

  const { query } = useList<CustomCraftOrderRecord>({
    resource: 'custom_craft_orders',
    sorters: [{ field: 'target_delivery_date', order: 'asc' }],
    pagination: { pageSize: 20 },
  });

  const orders = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createOrder } = useCreate();
  const { mutate: updateOrder } = useUpdate();

  const payPreview = computeOrderPayments(totalPrice, 50);

  const resetForm = () => {
    setCustomerName('');
    setItemTitle('');
    setCustomText('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateCustomOrderInput(customerName, itemTitle, totalPrice);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    createOrder(
      {
        resource: 'custom_craft_orders',
        values: {
          order_number: `ORD-${Date.now().toString().slice(-4)}`,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          item_title: itemTitle.trim(),
          spec_custom_text: customText.trim() || undefined,
          spec_dimensions: dimensions.trim() || undefined,
          spec_color_palette: colorPalette.trim() || undefined,
          total_price: totalPrice,
          down_payment_paid: payPreview.requiredDownPayment,
          balance_due: payPreview.balanceDue,
          stage: 'ORDER_RECEIVED',
          target_delivery_date: deliveryDate,
          created_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`[${customerName}] 맞춤 제작 주문이 접수되었습니다.`, 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '주문 등록 실패');
        },
      }
    );
  };

  const handleAdvance = (order: CustomCraftOrderRecord) => {
    const adv = advanceCraftStage(order.stage);
    updateOrder(
      {
        resource: 'custom_craft_orders',
        id: order.id,
        values: { stage: adv.nextStage },
      },
      {
        onSuccess: () => {
          showToast(`[${order.item_title}] 공정이 [${adv.nextStage}] 단계로 진행되었습니다.`, 'success');
          refetch();
        },
      }
    );
  };

  const renderStageBadge = (stage: CraftStage) => {
    const meta = STAGE_META[stage];
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const renderActions = (order: CustomCraftOrderRecord) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {order.stage !== 'FULFILLED' ? (
        <Button type="button" variant="outline" size="sm" onClick={() => handleAdvance(order)}>
          공정 진행 <ArrowRight className="w-3 h-3 ml-1" />
        </Button>
      ) : (
        <span className="text-xs text-slate-400 font-medium">완료됨</span>
      )}
    </div>
  );

  const columns: ResponsiveColumn<CustomCraftOrderRecord>[] = [
    {
      key: 'target_delivery_date',
      header: '수령 희망일',
      render: (o) => <span className="font-semibold text-slate-800 font-mono">{o.target_delivery_date}</span>,
    },
    {
      key: 'customer_name',
      header: '주문자명',
      render: (o) => <span className="font-medium text-slate-900">{o.customer_name}</span>,
    },
    {
      key: 'item_title',
      header: '맞춤 제작 품목명',
      render: (o) => <span className="font-bold text-slate-800">{o.item_title}</span>,
    },
    {
      key: 'specs',
      header: '각인/커스텀 사양',
      render: (o) => (
        <span className="text-xs text-slate-600 max-w-xs truncate">
          {o.spec_custom_text ? `각인: "${o.spec_custom_text}"` : o.spec_dimensions || '-'}
        </span>
      ),
    },
    {
      key: 'total_price',
      header: '총 주문금액',
      align: 'right',
      render: (o) => (
        <Money amount={o.total_price} format="won" className="text-slate-700" />
      ),
    },
    {
      key: 'balance_due',
      header: '잔금(픽업시)',
      align: 'right',
      render: (o) => (
        <Money amount={o.balance_due} format="won" className="font-bold text-rose-600" />
      ),
    },
    {
      key: 'stage',
      header: '공정 상태',
      render: (o) => renderStageBadge(o.stage),
    },
    {
      key: 'actions',
      header: '다음 공정',
      align: 'right',
      render: (o) => renderActions(o),
    },
  ];

  const renderMobileCard = (order: CustomCraftOrderRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-slate-900">{order.item_title}</p>
          <p className="text-sm text-slate-700">{order.customer_name}</p>
          <p className="text-xs font-mono text-slate-500 mt-1">{order.target_delivery_date}</p>
        </div>
        {renderStageBadge(order.stage)}
      </div>
      <div className="pt-2 border-t border-slate-100">{renderActions(order)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Hammer className="w-5 h-5" aria-hidden />}
        title="주문 제작 맞춤 사양서 및 단계별 공정 트래커"
        description="레터링 케이크, 수제 가죽/가구 등 고객 맞춤 사양 등록, 착수금/잔금 및 5단계 제작 공정을 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 맞춤 주문 접수
          </Button>
        }
      />

      <StandardListView<CustomCraftOrderRecord>
        data={orders}
        columns={columns}
        keyExtractor={(o) => o.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '진행 중인 주문 제작 건이 없습니다',
          description: '신규 맞춤 주문 접수 버튼을 눌러 첫 주문을 등록하세요.',
          actionLabel: '신규 맞춤 주문 접수',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="신규 맞춤 제작 주문서 접수"
        description="고객 정보와 제작 사양·금액을 입력합니다."
        onSubmit={handleCreate}
        submitLabel="주문서 저장"
        maxWidth="md"
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="고객 성명" htmlFor="customer-name" required>
            <Input
              id="customer-name"
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="예: 장서연"
              required
            />
          </FormField>
          <FormField label="연락처" htmlFor="customer-phone" required>
            <Input
              id="customer-phone"
              type="text"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="예: 010-8812-3344"
              className="font-mono"
              required
            />
          </FormField>
        </div>
        <FormField label="주문 제작 품목명" htmlFor="item-title" required>
          <Input
            id="item-title"
            type="text"
            value={itemTitle}
            onChange={(e) => setItemTitle(e.target.value)}
            placeholder="예: 수제 딸기 2단 생화 레터링 케이크"
            required
          />
        </FormField>
        <FormField label="레터링 / 각인 문구" htmlFor="custom-text">
          <Input
            id="custom-text"
            type="text"
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="예: Happy 10th Anniversary"
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="사이즈/규격" htmlFor="dimensions">
            <Input
              id="dimensions"
              type="text"
              value={dimensions}
              onChange={(e) => setDimensions(e.target.value)}
              placeholder="예: 2호 (지름 18cm)"
            />
          </FormField>
          <FormField label="색상/가죽톤" htmlFor="color-palette">
            <Input
              id="color-palette"
              type="text"
              value={colorPalette}
              onChange={(e) => setColorPalette(e.target.value)}
              placeholder="예: 파스텔 핑크 & 화이트"
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="총 제작 금액(원)" htmlFor="total-price" required>
            <Input
              id="total-price"
              type="number"
              value={totalPrice}
              onChange={(e) => setTotalPrice(Number(e.target.value))}
              className="font-bold"
              required
            />
          </FormField>
          <FormField label="수령 희망일자" htmlFor="delivery-date" required>
            <Input
              id="delivery-date"
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              required
            />
          </FormField>
        </div>
        <div className="p-3 bg-slate-50 rounded-lg space-y-1 text-xs">
          <div className="flex justify-between">
            <span>착수 계약금 (50% 선납):</span>
            <Money amount={payPreview.requiredDownPayment} format="won" className="font-bold text-emerald-600" />
          </div>
          <div className="flex justify-between">
            <span>수령 시 결제 잔금 (50%):</span>
            <Money amount={payPreview.balanceDue} format="won" className="font-bold text-rose-600" />
          </div>
        </div>
      </FormModal>
    </div>
  );
};