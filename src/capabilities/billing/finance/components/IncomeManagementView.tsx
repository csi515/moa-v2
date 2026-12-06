import React, { useEffect,  useState, useMemo } from 'react';
import { todayIsoLocal, yearMonthLocal } from '@/shared/utils/localDate';
import { showToast, openConfirmDialog } from '@/shared/feedback/uiFeedback';
import { useEscapeKey } from '@/shared/hooks/useMoaHotkeys';
import { usePermissions } from '@/core/auth/usePermissions';
import { useStorageRefresh } from '@/hooks';
import { billingStorage } from '@/capabilities/billing/infrastructure/billingStorage';
import type { PaymentMethod } from '@/capabilities/billing/finance/billingLedgerTypes';
import { formatCurrency } from '@/utils/formatters';
import {
  getIncomeCategories,
  getCategoryLabel,
  buildYearMonthOptions,
} from '@/capabilities/billing/finance/categories';
import { TrendingUp, Plus, Trash2, Edit, Save } from 'lucide-react';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { EmptyState, Modal, Button, Input } from '@/shared/components/ui';
import { StandardDataTable, type StandardColumn } from '@/shared/components';
import type { IncomeEntry } from '@/capabilities/billing/finance/types';
import { FinanceAccessDenied } from './FinanceAccessDenied';


function getLinkedSourceBadge(sourceType?: string): string | null {
  if (sourceType === 'tuition') return '수강료 연동';
  if (sourceType === 'textbook') return '교재 연동';
  if (sourceType === 'session_pass') return '회차권 연동';
  if (sourceType === 'retail') return '상품 판매';
  return null;
}

function getLinkedSourceShort(sourceType?: string): string | null {
  if (sourceType === 'tuition') return '수강료';
  if (sourceType === 'textbook') return '교재';
  if (sourceType === 'session_pass') return '회차권';
  if (sourceType === 'retail') return '상품';
  return null;
}

export const IncomeManagementView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { industry, isOwner } = usePermissions();
  const hasFinanceAccess = isOwner;
  const refreshKey = useStorageRefresh('finance');
  const settingsRefreshKey = useStorageRefresh('settings');
  const currentSettings = useMemo(() => billingStorage.getSettings(), [settingsRefreshKey]);
  const categoryOptions = useMemo(
    () => getIncomeCategories(industry, currentSettings?.customIncomeCategories),
    [industry, currentSettings?.customIncomeCategories]
  );

  const [selectedMonth, setSelectedMonth] = useState(yearMonthLocal());
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<IncomeEntry | null>(null);

  const [formData, setFormData] = useState({
    date: todayIsoLocal(),
    category: categoryOptions[0]?.value || 'other',
    amount: 100000,
    description: '',
    payer: '',
    paymentMethod: 'transfer' as PaymentMethod,
    memo: '',
  });

  const entries = useMemo(() => billingStorage.getIncomeEntries(), [refreshKey]);

  const monthOptions = useMemo(
    () =>
      buildYearMonthOptions({
        dataYearMonths: entries.map((e) => e.date?.slice(0, 7)),
      }),
    [entries]
  );

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      if (selectedMonth && (!e?.date || typeof e.date !== 'string' || !e.date.startsWith(selectedMonth))) return false;
      if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
      return true;
    });
  }, [entries, selectedMonth, categoryFilter]);

  const totalAmount = filteredEntries.reduce((sum, e) => sum + e.amount, 0);

  const handleOpenCreate = () => {
    setEditingEntry(null);
    setFormData({
      date: todayIsoLocal(),
      category: categoryOptions[0]?.value || 'other',
      amount: 100000,
      description: '',
      payer: '',
      paymentMethod: 'transfer',
      memo: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (entry: IncomeEntry) => {
    if (entry.sourceType === 'tuition' || entry.sourceType === 'textbook') {
      showToast('수납 연동 수입은 수납 화면에서 수정·삭제하세요.', 'warning');
      return;
    }
    setEditingEntry(entry);
    setFormData({
      date: entry.date,
      category: entry.category,
      amount: entry.amount,
      description: entry.description,
      payer: entry.payer || '',
      paymentMethod: entry.paymentMethod || 'transfer',
      memo: entry.memo || '',
    });
    setIsModalOpen(true);
  };

  const handleDelete = (entry: IncomeEntry) => {
    const linked = entry.sourceType === 'tuition' || entry.sourceType === 'textbook';
    openConfirmDialog({
      title: linked ? '수납 연동 수입 삭제' : '수입 항목 삭제',
      message: linked
        ? `'${entry.description}'을(를) 삭제하면 학생 납부·미납 잔액도 함께 되돌립니다. 계속할까요?`
        : `'${entry.description}' 수입(${formatCurrency(entry.amount)})을 삭제하시겠습니까?`,
      isDestructive: true,
      confirmText: '삭제하기',
      onConfirm: () => {
        billingStorage.deleteIncomeEntry(entry.id);
        showToast(
          linked ? '연동 납부와 수입이 함께 취소되었습니다.' : '수입 내역이 삭제되었습니다.',
          'info'
        );
      },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.description.trim()) {
      showToast('수입 적요를 입력해주세요.', 'warning');
      return;
    }

    billingStorage.saveIncomeEntry({
      ...(editingEntry ? { id: editingEntry.id } : {}),
      date: formData.date,
      category: formData.category,
      amount: Number(formData.amount) || 0,
      description: formData.description.trim(),
      payer: formData.payer.trim(),
      paymentMethod: formData.paymentMethod,
      memo: formData.memo.trim(),
      sourceType: 'manual',
    });

    showToast(
      editingEntry ? '수입 내역이 수정되었습니다.' : '신규 수입이 등록되었습니다.',
      'success'
    );
    setIsModalOpen(false);
  };

  useEscapeKey(() => setIsModalOpen(false), isModalOpen);

  if (!hasFinanceAccess) {
    return <FinanceAccessDenied title="수입 장부 열람 권한 제한" />;
  }

  return (
    <div className={embedded ? 'space-y-4 pb-2' : 'space-y-4 pb-4'}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {!embedded && (
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-emerald-600" />
              수입 관리
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              일반 수입과 수납(월회비·교재) 연동 수입을 함께 확인합니다.
            </p>
          </div>
        )}
        {embedded && (
          <div className="flex-1 min-w-0 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5">
            <p className="text-[10px] font-bold text-emerald-700">{selectedMonth} 수입 합계</p>
            <p className="text-base font-black text-emerald-700 tabular-nums mt-0.5">
              {formatCurrency(totalAmount)}
            </p>
            <p className="text-[10px] text-emerald-600/80 mt-0.5">등록 {filteredEntries.length}건</p>
          </div>
        )}
        <Button
          type="button"
          variant="primary"
          size="default"
          onClick={handleOpenCreate}
          className="text-xs sm:text-sm font-bold rounded-lg shadow-md gap-2 self-start sm:self-auto sm:ml-auto shrink-0"
        >
          <Plus className="w-4 h-4" />
          신규 수입 등록
        </Button>
      </div>

      {!embedded && (
        <div className="bg-white rounded-lg p-4 border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            {selectedMonth} 직접 등록 수입
          </span>
          <p className="text-xl font-black text-emerald-600 tabular-nums mt-2">{formatCurrency(totalAmount)}</p>
          <p className="text-xs text-slate-500 mt-1">등록 {filteredEntries.length}건</p>
        </div>
      )}

      <div className="bg-white p-3.5 rounded-lg border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg font-bold"
          >
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3.5 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="ALL">전체 항목</option>
            {categoryOptions.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <span className="text-xs text-slate-500 font-medium">
          합계: <strong className="text-emerald-600 font-bold tabular-nums">{formatCurrency(totalAmount)}</strong>
        </span>
      </div>

      {filteredEntries.length === 0 ? (
        <EmptyState
          icon={<TrendingUp className="w-8 h-8 text-slate-300" />}
          title="등록된 수입 내역이 없습니다"
          description={
            categoryFilter !== 'ALL'
              ? '선택하신 수입 분류 조건에 해당하는 내역이 없습니다.'
              : `${selectedMonth} 월에 기록된 수입 내역이 없습니다. 새 수입을 직접 등록해 보세요.`
          }
          action={{
            label: '신규 수입 등록',
            onClick: handleOpenCreate,
          }}
          className="border-dashed"
        />
      ) : (
        <StandardDataTable
          data={filteredEntries}
          keyExtractor={(entry) => entry.id}
          columns={[
            {
              key: 'date',
              header: '수입 일자',
              className: 'font-mono font-bold text-slate-700',
              render: (entry) => entry.date,
            },
            {
              key: 'category',
              header: '분류',
              render: (entry) => (
                <span className="px-2.5 py-1 rounded-md font-bold text-[11px] bg-emerald-50 text-emerald-700">
                  {getCategoryLabel(categoryOptions, entry.category)}
                </span>
              ),
            },
            {
              key: 'description',
              header: '적요',
              className: 'font-semibold text-slate-900',
              render: (entry) => (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  {entry.description}
                  {getLinkedSourceBadge(entry.sourceType) && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-50 text-slate-700">
                      {getLinkedSourceBadge(entry.sourceType)}
                    </span>
                  )}
                </span>
              ),
            },
            {
              key: 'amount',
              header: '금액',
              className: 'font-black text-emerald-600 tabular-nums text-sm',
              render: (entry) => formatCurrency(entry.amount),
            },
            {
              key: 'payer',
              header: '입금처/수단',
              className: 'text-slate-600',
              render: (entry) => (
                <>
                  {entry.payer || '-'}
                  <span className="text-slate-400 text-[11px] ml-1">
                    ({entry.paymentMethod === 'card' ? '카드' : entry.paymentMethod === 'transfer' ? '이체' : '현금'})
                  </span>
                </>
              ),
            },
            {
              key: 'actions',
              header: '관리',
              align: 'right',
              render: (entry) => (
                <div className="flex items-center justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-md"
                    onClick={() => handleOpenEdit(entry)}
                    className="text-slate-400 hover:text-slate-800 hover:bg-slate-50 rounded-lg"
                    aria-label="수정"
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-md"
                    onClick={() => handleDelete(entry)}
                    className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                    aria-label="삭제"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ),
            },
          ] satisfies StandardColumn<IncomeEntry>[]}
          renderMobileCard={(entry) => (
            <div className="bg-white rounded-lg border border-slate-200/80 shadow-xs p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900 text-sm">
                    {entry.description}
                    {getLinkedSourceShort(entry.sourceType) && (
                      <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-50 text-slate-700">
                        {getLinkedSourceShort(entry.sourceType)}
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono">{entry.date}</p>
                </div>
                <p className="font-black text-emerald-600 tabular-nums text-sm">{formatCurrency(entry.amount)}</p>
              </div>
              <p className="text-xs text-slate-600">
                {getCategoryLabel(categoryOptions, entry.category)} · {entry.payer || '입금처 미입력'}
              </p>
              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  size="default"
                  onClick={() => handleOpenEdit(entry)}
                  className="flex-1 text-xs font-bold rounded-lg"
                >
                  수정
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="default"
                  onClick={() => handleDelete(entry)}
                  className="flex-1 text-xs font-bold rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100"
                >
                  삭제
                </Button>
              </div>
            </div>
          )}
        />
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingEntry ? '수입 내역 수정' : '신규 수입 등록'}
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">수입 일자</label>
            <Input
              type="date"
              inputSize="sm"
              required
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              className="text-xs bg-slate-50 rounded-lg focus:bg-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">분류</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg font-bold"
              >
                {categoryOptions.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">금액 (₩)</label>
              <CurrencyInput
                value={formData.amount}
                onChange={(val) => setFormData({ ...formData, amount: val })}
                showQuickButtons
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              적요 <span className="text-rose-500">*</span>
            </label>
            <Input
              type="text"
              inputSize="sm"
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="text-xs bg-slate-50 rounded-lg focus:bg-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">입금처</label>
              <Input
                type="text"
                inputSize="sm"
                value={formData.payer}
                onChange={(e) => setFormData({ ...formData, payer: e.target.value })}
                className="text-xs bg-slate-50 rounded-lg focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">결제 수단</label>
              <select
                value={formData.paymentMethod}
                onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value as PaymentMethod })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="transfer">이체</option>
                <option value="card">카드</option>
                <option value="cash">현금</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">메모</label>
            <Input
              type="text"
              inputSize="sm"
              value={formData.memo}
              onChange={(e) => setFormData({ ...formData, memo: e.target.value })}
              className="text-xs bg-slate-50 rounded-lg focus:bg-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsModalOpen(false)}
              className="text-xs font-semibold rounded-lg"
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="text-xs font-bold rounded-lg shadow-md gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              저장
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
