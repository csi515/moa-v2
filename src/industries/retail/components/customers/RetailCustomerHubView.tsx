import { useCallback, useMemo, useState, type FC } from 'react';
import { Users } from 'lucide-react';
import { useCreate, useDelete, useUpdate } from '@refinedev/core';
import { useApp } from '@/context/AppContext';
import { MasterDetailLayout } from '@/shared/components/layout/MasterDetailLayout';
import {
  customerLinkService,
  type CustomerSearchResult,
} from '@/core/customer/services/customerLinkService';
import { pointQueryService, type PointTransaction } from '@/capabilities/commerce';
import { creditWalletService } from '@/capabilities/credit_wallet';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { RETAIL_CUSTOMER_COPY as COPY } from './customerCopy';
import { saleHistoryService } from '../../services/saleHistoryService';
import { customerPurchaseService } from '../../services/customerPurchaseService';
import { saleReturnService } from '../../services/saleReturnService';
import { SaleDetailModal, type SaleDetailData } from '../sales/SaleDetailModal';
import type { CustomerPointsTypeFilter } from './customerCopy';
import {
  RetailCustomerDetailPanel,
  type RetailCustomerDetailData,
} from './RetailCustomerDetailPanel';
import { RetailCustomerListPanel } from './RetailCustomerListPanel';
import { RetailCustomerPointsPanel } from './RetailCustomerPointsPanel';
import { ManualPointModal } from './ManualPointModal';
import { CreditChargeModal } from './CreditChargeModal';
import { RetailCustomerFormHost } from './RetailCustomerFormHost';
import { useRetailCustomerDirectory, type RetailCustomerRow } from './useRetailCustomerDirectory';
import {
  toCustomerFormValues,
  toCustomerWriteValues,
  type CustomerFormMode,
  type CustomerFormValues,
} from '@/core/customer/components/CustomerForm';
import { getCustomerMasked } from '@/core/authorization/fieldAclService';

type Panel = 'list' | 'detail' | 'points';

const DETAIL_RECENT_SALES = 5;
const DETAIL_RECENT_TXS = 5;

export const RetailCustomerHubView: FC = () => {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id;
  const { showToast, openConfirmDialog } = useApp();
  const directory = useRetailCustomerDirectory(orgId);
  const { mutate: createCustomer, mutation: createMutation } = useCreate();
  const { mutate: updateCustomer, mutation: updateMutation } = useUpdate();
  const { mutate: deleteCustomer, mutation: deleteMutation } = useDelete();

  const [panel, setPanel] = useState<Panel>('list');
  const [formMode, setFormMode] = useState<CustomerFormMode | null>(null);

  // --- List State ---
  const [search, setSearch] = useState('');
  const [manualPointOpen, setManualPointOpen] = useState(false);
  const [creditChargeOpen, setCreditChargeOpen] = useState(false);
  const [creditChargeTarget, setCreditChargeTarget] = useState<CustomerSearchResult | null>(null);

  // --- Detail State ---
  const [selectedCustomer, setSelectedCustomer] = useState<RetailCustomerRow | null>(null);
  const [detailData, setDetailData] = useState<RetailCustomerDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // --- Point List State ---
  const [pointTxs, setPointTxs] = useState<PointTransaction[]>([]);
  const [pointTypeFilter, setPointTypeFilter] = useState<CustomerPointsTypeFilter>('ALL');
  const [pointLoading, setPointLoading] = useState(false);

  // --- Sale Detail Modal ---
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [saleModalData, setSaleModalData] = useState<SaleDetailData | null>(null);

  const { customers, balances, creditBalances, loading } = directory;
  const [manualPointTarget, setManualPointTarget] = useState<CustomerSearchResult | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    if (!q) return customers;
    return customers.filter((c) => {
      const phoneDigits = (c.phone ?? '').replace(/\D/g, '');
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone?.includes(q) ?? false) ||
        (digits.length > 0 && phoneDigits.includes(digits))
      );
    });
  }, [customers, search]);

  const loadDetail = useCallback(
    async (customerId: string) => {
      if (!orgId) return;
      setDetailLoading(true);
      try {
        const [profile, txs, balMap, purchaseSummary, wallet, creditTxs, masked] =
          await Promise.all([
            customerLinkService.getCustomerProfile(orgId, customerId),
            pointQueryService.listPointTransactions(orgId, customerId, {
              limit: DETAIL_RECENT_TXS,
            }),
            pointQueryService.getPointBalances(orgId, [customerId]),
            customerPurchaseService.getCustomerPurchaseSummary({
              organizationId: orgId,
              customerId,
              recentLimit: DETAIL_RECENT_SALES,
            }),
            creditWalletService
              .getWallet(orgId, customerId)
              .catch(() => ({
                totalBalance: 0,
                cashBalance: 0,
                bonusBalance: 0,
                customerId,
                id: '',
                lastUpdatedAt: '',
              })),
            creditWalletService.listTransactions(orgId, customerId).catch(() => []),
            getCustomerMasked(orgId, customerId).catch(() => null),
          ]);
        if (!profile) throw new Error('고객을 찾을 수 없습니다.');
        const displayProfile =
          masked?.pii_masked === true
            ? {
                ...profile,
                phone: masked.phone,
                email: masked.email,
              }
            : profile;
        setDetailData({
          profile: displayProfile,
          recentTransactions: txs,
          recentSales: purchaseSummary.recentSales,
          balance: balMap.get(customerId) ?? 0,
          creditBalance: wallet.totalBalance ?? 0,
          recentCreditTransactions: creditTxs.slice(0, 5),
          purchaseCount: purchaseSummary.totalCount,
          latestAmount: purchaseSummary.latestAmount,
        });
      } catch (err) {
        showToast.error(err, '오류가 발생했습니다.');
        setPanel('list');
      } finally {
        setDetailLoading(false);
      }
    },
    [orgId, showToast]
  );

  const handleSelectCustomer = useCallback(
    (c: CustomerSearchResult) => {
      const full = customers.find((row) => row.id === c.id) ?? {
        id: c.id,
        name: c.name,
        phone: c.phone,
        memo: null,
      };
      setSelectedCustomer(full);
      setPanel('detail');
      void loadDetail(c.id);
    },
    [customers, loadDetail]
  );

  const resetSelection = useCallback(() => {
    setSelectedCustomer(null);
    setDetailData(null);
    setPanel('list');
    setFormMode(null);
  }, []);

  const handleFormSubmit = useCallback(
    (values: CustomerFormValues) => {
      if (!orgId || !formMode) return;
      if (formMode === 'create') {
        const payload = toCustomerWriteValues(values, { source: 'retail_hub' });
        createCustomer(
          {
            resource: 'customers',
            values: { ...payload, status: 'active' },
          },
          {
            onSuccess: (result) => {
              const created = result?.data as { id?: string } | undefined;
              showToast(COPY.created, 'success');
              setFormMode(null);
              void directory.refetch();
              if (created?.id) {
                setSelectedCustomer({
                  id: created.id,
                  name: payload.name,
                  phone: payload.phone,
                  memo: payload.memo,
                  metadata: payload.metadata,
                });
                setPanel('detail');
                void loadDetail(created.id);
              }
            },
            onError: (err) => {
              const msg = err instanceof Error ? err.message : String(err);
              if (/unique|duplicate|phone/i.test(msg)) {
                showToast(COPY.duplicatePhone, 'error');
                return;
              }
              showToast.error(err, COPY.saveError);
            },
          }
        );
        return;
      }
      if (!selectedCustomer) return;
      const payload = toCustomerWriteValues(values, selectedCustomer.metadata);
      updateCustomer(
        {
          resource: 'customers',
          id: selectedCustomer.id,
          values: payload,
        },
        {
          onSuccess: () => {
            showToast(COPY.updated, 'success');
            setSelectedCustomer({
              ...selectedCustomer,
              name: payload.name,
              phone: payload.phone,
              memo: payload.memo,
              metadata: payload.metadata,
            });
            setFormMode(null);
            void directory.refetch();
            void loadDetail(selectedCustomer.id);
          },
          onError: (err) => {
            const msg = err instanceof Error ? err.message : String(err);
            if (/unique|duplicate|phone/i.test(msg)) {
              showToast(COPY.duplicatePhone, 'error');
              return;
            }
            showToast.error(err, COPY.saveError);
          },
        }
      );
    },
    [orgId, formMode, createCustomer, updateCustomer, selectedCustomer, showToast, directory, loadDetail]
  );

  const handleDelete = useCallback(() => {
    if (!selectedCustomer) return;
    const target = selectedCustomer;
    openConfirmDialog({
      title: COPY.deleteTitle,
      message: `${target.name} — ${COPY.deleteMessage}`,
      confirmText: COPY.deleteConfirm,
      isDestructive: true,
      onConfirm: () => {
        deleteCustomer(
          {
            resource: 'customers',
            id: target.id,
            meta: { softDelete: true },
          },
          {
            onSuccess: () => {
              showToast(COPY.deleted, 'success');
              resetSelection();
              void directory.refetch();
            },
            onError: (err) => showToast.error(err, COPY.saveError),
          }
        );
      },
    });
  }, [selectedCustomer, openConfirmDialog, deleteCustomer, showToast, resetSelection, directory]);

  const loadPoints = useCallback(
    async (customerId: string, type: CustomerPointsTypeFilter) => {
      if (!orgId) return;
      setPointLoading(true);
      try {
        const txs = await pointQueryService.listPointTransactions(orgId, customerId, {
          limit: 100,
          type,
        });
        setPointTxs(txs);
      } catch (err) {
        showToast.error(err, COPY.pointsLoadError);
      } finally {
        setPointLoading(false);
      }
    },
    [orgId, showToast]
  );

  const handleOpenPoints = useCallback(() => {
    if (!selectedCustomer) return;
    setPanel('points');
    setPointTypeFilter('ALL');
    void loadPoints(selectedCustomer.id, 'ALL');
  }, [selectedCustomer, loadPoints]);

  const handleOpenSale = useCallback(
    async (saleId: string) => {
      if (!orgId) return;
      try {
        const detail = await saleHistoryService.getSaleDetail(orgId, saleId);
        const returns = await saleReturnService.listReturnsForSale(orgId, saleId);
        setSaleModalData({
          ...detail,
          totalAmount: detail.totalAmount ?? 0,
          paymentMethod: detail.paymentMethod ?? 'card',
          status: detail.status ?? 'completed',
          customerName: detail.customerName ?? null,
          items: detail.items,
          returnedQtyByItemId: detail.returnedQtyByItemId,
          returns,
        });
        setSaleModalOpen(true);
      } catch (err) {
        showToast.error(err, '오류가 발생했습니다.');
      }
    },
    [orgId, showToast]
  );

  const masterContent = (
    <RetailCustomerListPanel
      search={search}
      onSearchChange={setSearch}
      loading={loading}
      customers={customers}
      filtered={filtered}
      balances={balances}
      creditBalances={creditBalances}
      onSelect={handleSelectCustomer}
      onOpenManualPoint={() => {
        setManualPointTarget(selectedCustomer);
        setManualPointOpen(true);
      }}
      onOpenCreditCharge={() => {
        setCreditChargeTarget(selectedCustomer);
        setCreditChargeOpen(true);
      }}
      onCreate={() => setFormMode('create')}
    />
  );

  const detailContent = useMemo(() => {
    if (!selectedCustomer) return null;

    if (panel === 'points' && detailData) {
      return (
        <RetailCustomerPointsPanel
          customerName={selectedCustomer.name}
          balance={detailData.balance}
          typeFilter={pointTypeFilter}
          onTypeFilterChange={(filter) => {
            setPointTypeFilter(filter);
            void loadPoints(selectedCustomer.id, filter);
          }}
          loading={pointLoading}
          transactions={pointTxs}
          onBack={() => setPanel('detail')}
          onOpenSale={handleOpenSale}
        />
      );
    }

    return (
      <RetailCustomerDetailPanel
        loading={detailLoading}
        data={detailData}
        onBack={() => {
          setSelectedCustomer(null);
          setPanel('list');
        }}
        onOpenPoints={handleOpenPoints}
        onOpenSale={handleOpenSale}
        onOpenChargeCredit={() => {
          setCreditChargeTarget(selectedCustomer);
          setCreditChargeOpen(true);
        }}
        onOpenManualPoint={() => {
          setManualPointTarget(selectedCustomer);
          setManualPointOpen(true);
        }}
        onEdit={() => setFormMode('edit')}
        onDelete={handleDelete}
        isDeleting={deleteMutation.isPending}
      />
    );
  }, [selectedCustomer, panel, detailData, pointTypeFilter, pointLoading, pointTxs, handleOpenPoints, handleOpenSale, loadPoints, detailLoading, handleDelete, deleteMutation.isPending]);

  const emptyDetailContent = (
    <div className="py-24 text-center text-slate-400 space-y-3" data-testid="customer-empty-detail">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
        <Users className="w-6 h-6" />
      </div>
      <p className="text-sm font-bold text-slate-700">{COPY.selectHintTitle}</p>
      <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
        {COPY.selectHintDescription}
      </p>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50/50 pb-20">
      <MasterDetailLayout
        master={masterContent}
        detail={detailContent}
        selectedId={selectedCustomer?.id}
        emptyDetail={emptyDetailContent}
        ratio="5-7"
        onBack={() => {
          setSelectedCustomer(null);
          setPanel('list');
        }}
      />

      {saleModalOpen && saleModalData && (
        <SaleDetailModal
          isOpen={saleModalOpen}
          detail={saleModalData}
          onClose={() => setSaleModalOpen(false)}
        />
      )}

      {manualPointOpen && (
        <ManualPointModal
          isOpen={manualPointOpen}
          organizationId={orgId!}
          initialCustomer={manualPointTarget}
          onClose={() => {
            setManualPointOpen(false);
            setManualPointTarget(null);
          }}
          onCompleted={() => {
            showToast(COPY.manualPointDone, 'success');
            void directory.refreshBalances();
            if (selectedCustomer) void loadDetail(selectedCustomer.id);
          }}
          onError={(msg) => showToast(msg, 'error')}
        />
      )}

      {creditChargeOpen && (
        <CreditChargeModal
          isOpen={creditChargeOpen}
          organizationId={orgId!}
          initialCustomer={creditChargeTarget}
          onClose={() => setCreditChargeOpen(false)}
          onCompleted={() => {
            showToast(COPY.creditChargeDone, 'success');
            void directory.refreshBalances();
            if (selectedCustomer) {
              void loadDetail(selectedCustomer.id);
            }
          }}
          onError={(msg) => showToast(msg, 'error')}
        />
      )}

      <RetailCustomerFormHost
        open={formMode !== null}
        mode={formMode ?? 'create'}
        title={formMode === 'edit' ? COPY.editInfo : COPY.register}
        initialValues={
          formMode === 'edit' && selectedCustomer
            ? toCustomerFormValues(selectedCustomer)
            : undefined
        }
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        onClose={() => setFormMode(null)}
        onSubmit={handleFormSubmit}
      />
    </div>
  );
};
