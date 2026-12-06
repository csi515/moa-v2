import React, { useState, useEffect, useMemo } from 'react';
import { cn } from '@/shared/lib/utils';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import type { Textbook, TextbookSale, TextbookPayment, TextbookInventoryTransaction } from '@/capabilities/commerce/textbookTypes';
import { StorageService } from '@/services/storage';
import { useApp } from '@/context/AppContext';
import { BookOpen, ShoppingBag, Plus } from 'lucide-react';
import { PageHeader } from '@/shared/components';
import { useTerminology } from '@/core/terminology';
import { textbookCoreStock } from '@/industries/piano/services/textbookCoreStock';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { STORAGE_KEYS } from '@/services/adapters/storageKeys';
import { yearMonthLocal } from '@/shared/utils/localDate';

import { TextbookFormModal } from './TextbookFormModal';
import { NewSaleModal } from './NewSaleModal';
import { TextbookPaymentModal } from './TextbookPaymentModal';
import { StockAdjustModal } from './StockAdjustModal';
import { TextbookReceiptModal } from './TextbookReceiptModal';
import { SubTab } from './textbookViewTypes';
import { TextbookSummaryCards } from './tabs/TextbookSummaryCards';
import { TextbookSubTabNav } from './tabs/TextbookSubTabNav';
import { TextbookInventoryTab } from './tabs/TextbookInventoryTab';
import { TextbookSalesTab } from './tabs/TextbookSalesTab';
import { TextbookHistoryTab } from './tabs/TextbookHistoryTab';

export const TextbookManagementView: React.FC = () => {
  const { openConfirmDialog, showToast, triggerRefresh } = useApp();
  const { t } = useTerminology();
  const customerWord = t('customer.singular', '원생');
  // 교재 domain만 — 학생/예약 변경으로 loadData 재실행 방지
  const refreshKey = useStorageRefresh('textbooks');

  const [activeSubTab, setActiveSubTab] = useState<SubTab>('inventory');
  const [focusLowStock, setFocusLowStock] = useState(false);

  // Data states
  const [textbooks, setTextbooks] = useState<Textbook[]>([]);
  const [sales, setSales] = useState<TextbookSale[]>([]);
  const [payments, setPayments] = useState<TextbookPayment[]>([]);
  const [transactions, setTransactions] = useState<TextbookInventoryTransaction[]>([]);

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingTextbook, setEditingTextbook] = useState<Textbook | null>(null);

  const [isSaleModalOpen, setIsSaleModalOpen] = useState(false);
  const [saleStudentId, setSaleStudentId] = useState<string | undefined>();
  const [saleTextbookId, setSaleTextbookId] = useState<string | undefined>();

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedSaleForPayment, setSelectedSaleForPayment] = useState<TextbookSale | null>(null);

  const [isStockModalOpen, setIsStockModalOpen] = useState(false);
  const [selectedTextbookForStock, setSelectedTextbookForStock] = useState<Textbook | null>(null);

  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [receiptSale, setReceiptSale] = useState<TextbookSale | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<TextbookPayment | undefined>();

  const loadData = async () => {
    if (typeof StorageService.listTextbookStockHistory === 'function') {
      try {
        if (textbookCoreStock.isAvailable()) {
          await textbookCoreStock.syncAllStockMirrors();
        }
      } catch {
        // 미러 실패 시 로컬 값으로 표시
      }
    }
    try {
      if (typeof StorageService.refreshTextbookCommerceFromDb === 'function') {
        await StorageService.refreshTextbookCommerceFromDb();
      }
    } catch {
      // DB 조회 실패 시 캐시/legacy로 표시
    }
    setTextbooks(StorageService.getTextbooks());
    setSales(StorageService.getTextbookSales());
    setPayments(StorageService.getTextbookPayments());
    try {
      const history = await StorageService.listTextbookStockHistory();
      setTransactions(history);
    } catch {
      setTransactions(StorageService.getTextbookInventoryTransactions());
    }
  };

  useEffect(() => {
    void loadData();
    const unsubscribe = StorageService.subscribe((changedKey) => {
      if (
        changedKey === '*' ||
        changedKey === STORAGE_KEYS.TEXTBOOKS ||
        changedKey === STORAGE_KEYS.TEXTBOOK_SALES ||
        changedKey === STORAGE_KEYS.TEXTBOOK_PAYMENTS ||
        changedKey === STORAGE_KEYS.TEXTBOOK_INVENTORY_TRANSACTIONS
      ) {
        void loadData();
      }
    });
    return () => unsubscribe();
  }, [refreshKey]);

  const currentYM = yearMonthLocal();
  const stats = useMemo(() => {
    const monthlySales = sales.filter((s) => s.saleDate.startsWith(currentYM));
    const monthlySaleAmount = monthlySales.reduce((sum, s) => sum + s.totalAmount, 0);
    const monthlyBooksSold = monthlySales.reduce((sum, s) => sum + s.quantity, 0);

    const monthlyPayments = payments.filter((p) => p.paymentDate.startsWith(currentYM));
    const monthlyPaidAmount = monthlyPayments.reduce((sum, p) => sum + p.amount, 0);

    const unpaidSales = sales.filter((s) => s.status === 'unpaid' || s.status === 'partial');
    const totalUnpaidAmount = unpaidSales.reduce((sum, s) => sum + s.unpaidAmount, 0);
    const unpaidStudentsCount = new Set(unpaidSales.map((s) => s.studentId)).size;

    const lowStockBooksCount = textbooks.filter(
      (t) => t.isForSale !== false && t.stock <= t.minStock
    ).length;

    return {
      monthlySaleAmount,
      monthlyPaidAmount,
      totalSalesAmount: monthlySaleAmount,
      totalPaidAmount: monthlyPaidAmount,
      totalUnpaidAmount,
      unpaidStudentsCount,
      monthlyBooksSold,
      lowStockBooksCount,
    };
  }, [textbooks, sales, payments, currentYM]);

  const unpaidSalesCount = useMemo(
    () => sales.filter((s) => s.unpaidAmount > 0 && !s.billingInvoiceId).length,
    [sales]
  );

  const handleDeactivateTextbook = (id: string, title: string) => {
    openConfirmDialog({
      title: '교재 사용 중지',
      message: `"${title}" 교재를 사용 중지할까요?\n신규 수납 목록에서는 제외되며, 과거 구매 이력은 그대로 유지됩니다.`,
      confirmText: '사용 중지',
      isDestructive: true,
      onConfirm: () => {
        void (async () => {
          try {
            const ok = await StorageService.setTextbookForSale(id, false);
            if (ok) {
              showToast('교재를 사용 중지했습니다.', 'info');
              triggerRefresh();
            }
          } catch (err) {
            showToast.error(err, '교재 사용 중지에 실패했습니다.');
          }
        })();
      },
    });
  };

  const handleReactivateTextbook = (id: string, title: string) => {
    openConfirmDialog({
      title: '교재 다시 사용',
      message: `"${title}" 교재를 다시 판매 목록에 포함할까요?`,
      confirmText: '다시 사용',
      onConfirm: () => {
        void (async () => {
          try {
            const ok = await StorageService.setTextbookForSale(id, true);
            if (ok) {
              showToast('교재를 다시 사용하도록 설정했습니다.', 'success');
              triggerRefresh();
            }
          } catch (err) {
            showToast.error(err, '교재 상태 변경에 실패했습니다.');
          }
        })();
      },
    });
  };

  const handleCancelSale = (sale: TextbookSale) => {
    openConfirmDialog({
      title: '교재 지급 취소',
      message: `${sale.studentName} 원생에게 지급된 "${sale.textbookTitle}" ${sale.quantity}권을 취소할까요?\n차감되었던 학원 재고가 다시 복구됩니다.`,
      confirmText: '지급 취소',
      isDestructive: true,
      onConfirm: () => {
        void (async () => {
          try {
            const ok = await StorageService.cancelSale(sale.id, '교재 지급 취소');
            if (ok) {
              showToast('교재 지급이 취소되고 재고가 복구되었습니다.', 'success');
              triggerRefresh();
            }
          } catch (err) {
            showToast.error(err, '교재 지급 취소에 실패했습니다.');
          }
        })();
      },
    });
  };

  const openReceiptModal = (sale: TextbookSale, payment?: TextbookPayment) => {
    setReceiptSale(sale);
    setReceiptPayment(payment);
    setIsReceiptModalOpen(true);
  };

  const openSaleModal = (textbookId?: string, studentId?: string) => {
    setSaleTextbookId(textbookId);
    setSaleStudentId(studentId);
    setIsSaleModalOpen(true);
  };

  const openPaymentModal = (sale: TextbookSale) => {
    setSelectedSaleForPayment(sale);
    setIsPaymentModalOpen(true);
  };

  const handleLowStockClick = () => {
    setActiveSubTab('inventory');
    setFocusLowStock(true);
  };

  const handleUnpaidClick = () => {
    setActiveSubTab('sales');
  };

  return (
    <div className={cn(DESKTOP_CONTAINERS.wide, 'space-y-4 pb-6')}>
      <PageHeader
        icon={<BookOpen className="w-6 h-6 text-slate-800" />}
        title="교재 관리"
        description={`교재 입고·재고 현황 파악 및 ${customerWord}별 교재 배부와 수납 내역을 통합 관리합니다`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openSaleModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-bold rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-xs cursor-pointer active:scale-95"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{customerWord} 교재 배부</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingTextbook(null);
                setIsFormModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-xs font-bold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors shadow-xs cursor-pointer active:scale-95"
            >
              <Plus className="w-4 h-4 text-slate-600" />
              <span>새 교재 등록</span>
            </button>
          </div>
        }
      />

      {/* 상단 5대 핵심 지표 요약 카드 */}
      <TextbookSummaryCards
        stats={stats}
        currentYM={currentYM}
        onLowStockClick={handleLowStockClick}
        onUnpaidClick={handleUnpaidClick}
      />

      {/* 정돈된 3대 서브탭 네비게이션 */}
      <TextbookSubTabNav
        activeSubTab={activeSubTab}
        onSubTabChange={setActiveSubTab}
        textbooksCount={textbooks.length}
        salesCount={sales.length}
        transactionsCount={transactions.length}
        unpaidSalesCount={unpaidSalesCount}
      />

      {/* 1. 교재 및 재고 현황 */}
      {activeSubTab === 'inventory' && (
        <TextbookInventoryTab
          textbooks={textbooks}
          focusLowStock={focusLowStock}
          onFocusLowStockHandled={() => setFocusLowStock(false)}
          onDeactivateTextbook={handleDeactivateTextbook}
          onReactivateTextbook={handleReactivateTextbook}
          onOpenStockModal={(tb) => {
            setSelectedTextbookForStock(tb);
            setIsStockModalOpen(true);
          }}
          onEditTextbook={(tb) => {
            setEditingTextbook(tb);
            setIsFormModalOpen(true);
          }}
          onOpenSaleModal={(textbookId) => openSaleModal(textbookId)}
        />
      )}

      {/* 2. 학생 배부 및 수납 관리 (sales & payments 통합 뷰) */}
      {(activeSubTab === 'sales' || activeSubTab === 'payments') && (
        <TextbookSalesTab
          sales={sales}
          onOpenPaymentModal={openPaymentModal}
          onOpenReceiptModal={(sale) => openReceiptModal(sale)}
          onCancelSale={handleCancelSale}
        />
      )}

      {/* 3. 입출고 이력 */}
      {activeSubTab === 'history' && (
        <TextbookHistoryTab transactions={transactions} />
      )}

      {/* 모달 컴포넌트들 */}
      {isFormModalOpen && (
        <TextbookFormModal
          textbook={editingTextbook}
          onSave={(data) => {
            void (async () => {
              try {
                await StorageService.saveTextbook(data);
                showToast(
                  editingTextbook ? '교재가 수정되었습니다.' : '신규 교재가 등록되었습니다.',
                  'success'
                );
                setIsFormModalOpen(false);
                triggerRefresh();
              } catch (err) {
                showToast.error(err, '교재 저장에 실패했습니다.');
              }
            })();
          }}
          onClose={() => setIsFormModalOpen(false)}
        />
      )}

      {isSaleModalOpen && (
        <NewSaleModal
          initialStudentId={saleStudentId}
          initialTextbookId={saleTextbookId}
          onSuccess={(saleId) => {
            setIsSaleModalOpen(false);
            triggerRefresh();
            const created = StorageService.getTextbookSaleById(saleId);
            if (created && created.paidAmount > 0) {
              const payment = StorageService.getPaymentsBySaleId(saleId)[0];
              openReceiptModal(created, payment);
            }
          }}
          onClose={() => setIsSaleModalOpen(false)}
          onRegisterTextbooks={() => {
            setIsSaleModalOpen(false);
            setActiveSubTab('inventory');
            setEditingTextbook(null);
            setIsFormModalOpen(true);
          }}
        />
      )}

      {isPaymentModalOpen && selectedSaleForPayment && (
        <TextbookPaymentModal
          sale={selectedSaleForPayment}
          onSuccess={(paymentId) => {
            setIsPaymentModalOpen(false);
            triggerRefresh();
            const p = StorageService.getTextbookPayments().find((item) => item.id === paymentId);
            if (p && selectedSaleForPayment) {
              openReceiptModal(selectedSaleForPayment, p);
            }
          }}
          onClose={() => setIsPaymentModalOpen(false)}
        />
      )}

      {isStockModalOpen && selectedTextbookForStock && (
        <StockAdjustModal
          textbook={selectedTextbookForStock}
          onSuccess={() => {
            setIsStockModalOpen(false);
            triggerRefresh();
          }}
          onClose={() => setIsStockModalOpen(false)}
        />
      )}

      {isReceiptModalOpen && receiptSale && (
        <TextbookReceiptModal
          sale={receiptSale}
          payment={receiptPayment}
          onClose={() => setIsReceiptModalOpen(false)}
        />
      )}
    </div>
  );
};
