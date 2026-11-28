import React, { useState } from 'react';
import { useList, useUpdate } from '@refinedev/core';
import {
  Tag,
  Plus,
  Clock,
  Sparkles,
  PackageCheck,
  ToggleLeft,
  ToggleRight,
  TrendingDown,
} from 'lucide-react';
import {
  getPromotionStatus,
  getPromoStatusLabel,
  calculateRemainingQuantity,
  type PromotionalDeal,
  type PromoStatus,
} from '../domain/promoEngine';
import { PromotionFormModal } from './PromotionFormModal';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  PageHeader,
  StandardListView,
  Button,
  StatusBadge,
  Money,
  type ResponsiveColumn,
  type StatusBadgeTone,
} from '@/shared/components/ui';

type FilterTab = 'ALL' | 'ACTIVE' | 'INACTIVE_OR_FINISHED';

const PROMO_STATUS_TONE: Record<PromoStatus, StatusBadgeTone> = {
  ACTIVE: 'success',
  UPCOMING: 'info',
  SOLD_OUT: 'warning',
  EXPIRED: 'neutral',
  INACTIVE: 'danger',
  NO_DEAL: 'neutral',
};

export const PromotionListPage: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<FilterTab>('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { query } = useList<PromotionalDeal>({
    resource: 'promotional_deals',
    sorters: [{ field: 'created_at', order: 'desc' }],
    pagination: { pageSize: 50 },
  });

  const deals = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: updateDeal } = useUpdate();

  const now = new Date();

  const handleToggleActive = (deal: PromotionalDeal) => {
    const nextActive = !deal.is_active;
    updateDeal(
      {
        resource: 'promotional_deals',
        id: deal.id,
        values: { is_active: nextActive },
      },
      {
        onSuccess: () => {
          showToast(
            nextActive
              ? `[${deal.title}] 특가가 다시 활성화되었습니다.`
              : `[${deal.title}] 특가가 조기 마감(비활성화)되었습니다.`,
            'success'
          );
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '상태 변경에 실패했습니다.');
        },
      }
    );
  };

  const activeCount = deals.filter((d) => getPromotionStatus(d, now) === 'ACTIVE').length;
  const soldOutCount = deals.filter((d) => getPromotionStatus(d, now) === 'SOLD_OUT').length;
  const totalCount = deals.length;

  const filteredDeals = deals.filter((deal) => {
    const status = getPromotionStatus(deal, now);
    if (currentTab === 'ACTIVE' && status !== 'ACTIVE') return false;
    if (currentTab === 'INACTIVE_OR_FINISHED' && status === 'ACTIVE') return false;

    if (searchKeyword.trim()) {
      const q = searchKeyword.toLowerCase();
      if (!deal.title.toLowerCase().includes(q) && !deal.target_id.toLowerCase().includes(q)) {
        return false;
      }
    }
    return true;
  });

  const renderStatusBadge = (status: PromoStatus) => (
    <StatusBadge status={PROMO_STATUS_TONE[status]} size="sm" dot>
      {getPromoStatusLabel(status)}
    </StatusBadge>
  );

  const renderQuantity = (deal: PromotionalDeal) => {
    const { percentSold, isSoldOut } = calculateRemainingQuantity(deal);
    if (deal.limited_quantity == null) {
      return <span className="text-xs text-slate-400">무제한 판매</span>;
    }
    return (
      <div className="space-y-1 min-w-[120px]">
        <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
          <span>
            {deal.sold_quantity} / {deal.limited_quantity}개
          </span>
          <span className="font-semibold text-slate-800">{percentSold}%</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${isSoldOut ? 'bg-amber-500' : 'bg-slate-900'}`}
            style={{ width: `${percentSold}%` }}
          />
        </div>
      </div>
    );
  };

  const columns: ResponsiveColumn<PromotionalDeal>[] = [
    {
      key: 'target_id',
      header: '구분 / 품목',
      render: (deal) => (
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status="neutral" size="sm">
            {deal.target_type === 'PASS' ? '수강권' : '소매 상품'}
          </StatusBadge>
          <span className="font-medium text-slate-800">{deal.target_id}</span>
        </div>
      ),
    },
    {
      key: 'title',
      header: '이벤트 제목',
      render: (deal) => <span className="font-semibold text-slate-900">{deal.title}</span>,
    },
    {
      key: 'special_price',
      header: '정가 → 특별 할인가',
      render: (deal) => {
        const discountRate =
          deal.original_price > 0 && deal.special_price < deal.original_price
            ? Math.round(((deal.original_price - deal.special_price) / deal.original_price) * 100)
            : 0;
        return (
          <div className="flex flex-wrap items-center gap-2">
            <Money amount={deal.original_price} format="krw" className="line-through text-[11px] text-slate-400" />
            <Money amount={deal.special_price} format="krw" className="font-bold text-slate-900" />
            {discountRate > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-600">
                <TrendingDown className="w-2.5 h-2.5" aria-hidden />-{discountRate}%
              </span>
            )}
          </div>
        );
      },
    },
    {
      key: 'start_at',
      header: '진행 기간',
      render: (deal) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden />
          <span>
            {new Date(deal.start_at).toLocaleDateString()} ~ {new Date(deal.end_at).toLocaleDateString()}
          </span>
        </div>
      ),
    },
    {
      key: 'sold_quantity',
      header: '한정 수량',
      render: (deal) => renderQuantity(deal),
    },
    {
      key: 'is_active',
      header: '상태',
      render: (deal) => renderStatusBadge(getPromotionStatus(deal, now)),
    },
    {
      key: 'toggle',
      header: '조기 마감',
      align: 'center',
      render: (deal) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="min-h-11 min-w-11"
          title={deal.is_active ? '이벤트 조기 마감하기' : '이벤트 다시 활성화하기'}
          onClick={() => handleToggleActive(deal)}
          aria-label={deal.is_active ? '조기 마감' : '다시 활성화'}
        >
          {deal.is_active ? (
            <ToggleRight className="w-6 h-6 text-slate-800" aria-hidden />
          ) : (
            <ToggleLeft className="w-6 h-6 text-slate-400" aria-hidden />
          )}
        </Button>
      ),
    },
  ];

  const renderMobileCard = (deal: PromotionalDeal) => {
    const status = getPromotionStatus(deal, now);
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-semibold text-slate-900 truncate">{deal.title}</p>
            <p className="text-sm text-slate-600 mt-0.5">{deal.target_id}</p>
          </div>
          {renderStatusBadge(status)}
        </div>
        <p className="text-sm font-bold text-slate-900">
          <Money amount={deal.special_price} format="krw" />
        </p>
        {renderQuantity(deal)}
        <Button type="button" variant="outline" size="sm" className="min-h-11 w-full" onClick={() => handleToggleActive(deal)}>
          {deal.is_active ? '조기 마감' : '다시 활성화'}
        </Button>
      </div>
    );
  };

  const tabFilters = (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        type="button"
        size="sm"
        variant={currentTab === 'ALL' ? 'primary' : 'secondary'}
        onClick={() => setCurrentTab('ALL')}
      >
        전체 ({totalCount})
      </Button>
      <Button
        type="button"
        size="sm"
        variant={currentTab === 'ACTIVE' ? 'primary' : 'secondary'}
        onClick={() => setCurrentTab('ACTIVE')}
      >
        진행 중 ({activeCount})
      </Button>
      <Button
        type="button"
        size="sm"
        variant={currentTab === 'INACTIVE_OR_FINISHED' ? 'primary' : 'secondary'}
        onClick={() => setCurrentTab('INACTIVE_OR_FINISHED')}
      >
        예정 / 마감 ({totalCount - activeCount})
      </Button>
    </div>
  );

  return (
    <div className="space-y-4 pb-6 max-w-7xl mx-auto">
      <PageHeader
        density="compact"
        icon={<Tag className="w-5 h-5" aria-hidden />}
        title="[기간 한정 특가] & 이벤트 관리"
        description="특별 할인가와 한정 수량을 설정하고 프로모션을 즉시 진행합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            새 특가 등록
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">진행 중 특가</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">
              {activeCount} <span className="text-xs font-normal text-slate-500">건</span>
            </p>
          </div>
          <div className="p-3 rounded-xl text-emerald-600 bg-emerald-50">
            <Sparkles className="w-5 h-5" aria-hidden />
          </div>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">선착순 완판</p>
            <p className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">
              {soldOutCount} <span className="text-xs font-normal text-slate-500">건</span>
            </p>
          </div>
          <div className="p-3 rounded-xl text-amber-600 bg-amber-50">
            <PackageCheck className="w-5 h-5" aria-hidden />
          </div>
        </div>
        <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-2xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">전체 등록</p>
            <p className="text-2xl font-bold text-slate-800 mt-1 tabular-nums">
              {totalCount} <span className="text-xs font-normal text-slate-500">건</span>
            </p>
          </div>
          <div className="p-3 rounded-xl text-slate-600 bg-slate-100">
            <Tag className="w-5 h-5" aria-hidden />
          </div>
        </div>
      </div>

      <StandardListView<PromotionalDeal>
        data={filteredDeals}
        columns={columns}
        keyExtractor={(deal) => deal.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '특가 제목 또는 품목 검색',
          value: searchKeyword,
          onChange: setSearchKeyword,
        }}
        headerActions={tabFilters}
        emptyState={{
          title: '해당 조건의 특가 이벤트가 없습니다',
          description: '새 특가를 등록하거나 필터·검색 조건을 변경해 보세요.',
          actionLabel: '새 특가 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <PromotionFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => refetch()}
      />
    </div>
  );
};