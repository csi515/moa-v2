import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import type { FC } from 'react';
import { Plus, Users, Coins, Wallet } from 'lucide-react';
import type { CustomerSearchResult } from '@/core/customer/services/customerLinkService';
import { readCustomerTags } from '@/core/customer/components/CustomerForm';
import { EmptyState } from '@/shared/components';
import { Button, FilterBar, SearchField } from '@/shared/components/ui';
import { formatPhoneNumber } from '@/shared/components/ui/SmartInput';
import { formatCurrency } from '@/utils/formatters';
import { RETAIL_CUSTOMER_COPY as COPY } from './customerCopy';

interface Props {
  search: string;
  onSearchChange: (value: string) => void;
  loading: boolean;
  customers: Array<CustomerSearchResult & { metadata?: unknown; memo?: string | null }>;
  filtered: Array<CustomerSearchResult & { metadata?: unknown; memo?: string | null }>;
  balances: Map<string, number>;
  creditBalances: Map<string, number>;
  onSelect: (customer: CustomerSearchResult) => void;
  onOpenManualPoint?: () => void;
  onOpenCreditCharge?: () => void;
  onCreate?: () => void;
}

export const RetailCustomerListPanel: FC<Props> = ({
  search,
  onSearchChange,
  loading,
  customers,
  filtered,
  balances,
  creditBalances,
  onSelect,
  onOpenManualPoint,
  onOpenCreditCharge,
  onCreate,
}) => (
  <div className="space-y-4">
    <div className="space-y-3">
      <div className="flex items-start gap-2.5">
        <div className="p-2 rounded-xl bg-white border border-slate-200/80 shadow-2xs shrink-0">
          <Users className="w-5 h-5 text-slate-800" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">
            {COPY.listTitle}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            {COPY.listDescription}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onCreate ? (
          <Button
            type="button"
            variant="primary"
            size="default"
            className="whitespace-nowrap"
            onClick={onCreate}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            {COPY.register}
          </Button>
        ) : null}
        {onOpenCreditCharge ? (
          <Button
            type="button"
            variant="secondary"
            size="default"
            className="whitespace-nowrap"
            disabled={customers.length === 0}
            title={customers.length === 0 ? '등록된 고객이 먼저 필요합니다' : undefined}
            onClick={onOpenCreditCharge}
            leftIcon={<Wallet className="w-4 h-4" />}
          >
            {COPY.creditCharge}
          </Button>
        ) : null}
        {onOpenManualPoint ? (
          <Button
            type="button"
            variant="outline"
            size="default"
            className="whitespace-nowrap"
            disabled={customers.length === 0}
            title={customers.length === 0 ? '등록된 고객이 먼저 필요합니다' : undefined}
            onClick={onOpenManualPoint}
            leftIcon={<Coins className="w-4 h-4" />}
          >
            {COPY.pointAdjust}
          </Button>
        ) : null}
      </div>
    </div>

    <FilterBar>
      <SearchField
        value={search}
        onChange={onSearchChange}
        placeholder={COPY.searchPlaceholder}
        className="w-full"
      />
    </FilterBar>

    {loading ? (
      <PageListSkeleton rows={4} message="고객 목록을 불러오는 중입니다..." />
    ) : filtered.length === 0 ? (
      <EmptyState
        icon={<Users className="w-10 h-10" />}
        title={customers.length === 0 ? COPY.emptyTitle : COPY.emptyFilterTitle}
        description={
          customers.length === 0 ? COPY.emptyDescription : COPY.emptyFilterDescription
        }
      />
    ) : (
      <ul className="space-y-3">
        {filtered.map((customer) => {
          const balance = balances.get(customer.id) ?? 0;
          const credit = creditBalances.get(customer.id) ?? 0;
          const tags = readCustomerTags(customer.metadata).slice(0, 3);
          return (
            <li key={customer.id}>
              <button
                type="button"
                onClick={() => onSelect(customer)}
                className="w-full min-h-[56px] rounded-xl border border-slate-200 bg-white px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 text-sm">{customer.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono">
                    {customer.phone
                      ? formatPhoneNumber(customer.phone)
                      : COPY.phoneNone}
                  </p>
                  {tags.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="shrink-0 text-right space-y-0.5">
                  <p className="font-bold text-slate-800 tabular-nums text-sm">
                    {balance.toLocaleString('ko-KR')}
                    {COPY.pointsUnit}
                  </p>
                  <p className="text-[11px] font-semibold text-teal-700 tabular-nums">
                    {formatCurrency(credit)}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    )}
  </div>
);
