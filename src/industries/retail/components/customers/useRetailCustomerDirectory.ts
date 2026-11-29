import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTable } from '@refinedev/core';
import { pointQueryService } from '@/capabilities/commerce';
import { creditWalletService } from '@/capabilities/credit_wallet';
import { createTenantQueryKey } from '@/core/query/queryKeyFactory';

export type RetailCustomerRow = {
  id: string;
  name: string;
  phone: string | null;
  memo: string | null;
  metadata?: unknown;
};

const PAGE_SIZE = 300;

function asRow(value: unknown): RetailCustomerRow | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== 'string' || typeof row.name !== 'string') return null;
  return {
    id: row.id,
    name: row.name,
    phone: typeof row.phone === 'string' ? row.phone : null,
    memo: typeof row.memo === 'string' ? row.memo : null,
    metadata: row.metadata,
  };
}

/**
 * 소매 고객 허브 목록. Refine useTable + 테넌트 쿼리 키로 읽는다.
 */
export function useRetailCustomerDirectory(orgId: string | undefined) {
  const listQueryKey = orgId
    ? createTenantQueryKey(orgId, 'customers', 'retail-hub', { pageSize: PAGE_SIZE })
    : null;

  const { tableQuery } = useTable<RetailCustomerRow>({
    resource: 'customers',
    syncWithLocation: false,
    pagination: { pageSize: PAGE_SIZE },
    sorters: { initial: [{ field: 'name', order: 'asc' }] },
    queryOptions: {
      enabled: Boolean(orgId),
      ...(listQueryKey ? { queryKey: [...listQueryKey] } : {}),
    },
  });

  const customers = useMemo(() => {
    const rows = tableQuery.data?.data ?? [];
    return rows.map(asRow).filter((row): row is RetailCustomerRow => row !== null);
  }, [tableQuery.data]);

  const customerIdsKey = customers.map((row) => row.id).join(',');
  const [balances, setBalances] = useState<Map<string, number>>(new Map());
  const [creditBalances, setCreditBalances] = useState<Map<string, number>>(new Map());

  const refreshBalances = useCallback(async () => {
    const ids = customerIdsKey ? customerIdsKey.split(',') : [];
    if (!orgId || ids.length === 0) {
      setBalances(new Map());
      setCreditBalances(new Map());
      return;
    }
    const [points, credits] = await Promise.all([
      pointQueryService.getPointBalances(orgId, ids).catch(() => new Map<string, number>()),
      creditWalletService.getBalancesByCustomerIds(orgId, ids).catch(() => new Map<string, number>()),
    ]);
    setBalances(points);
    setCreditBalances(credits);
  }, [orgId, customerIdsKey]);

  useEffect(() => {
    void refreshBalances();
  }, [refreshBalances]);

  const refetch = useCallback(async () => {
    await tableQuery.refetch();
    await refreshBalances();
  }, [tableQuery, refreshBalances]);

  return {
    customers,
    balances,
    creditBalances,
    loading: Boolean(tableQuery.isLoading),
    refetch,
    refreshBalances,
    listQueryKey,
  };
}
