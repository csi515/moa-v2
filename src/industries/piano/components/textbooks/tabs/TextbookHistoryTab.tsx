import React, { useState, useMemo } from 'react';
import type { TextbookInventoryTransaction } from '@/capabilities/commerce/textbookTypes';
import { HistoryFilterType } from '../textbookViewTypes';
import { StandardDataTable, StatusBadge } from '@/shared/components';

interface TextbookHistoryTabProps {
  transactions: TextbookInventoryTransaction[];
}

function TypeBadge({ type }: { type: TextbookInventoryTransaction['transactionType'] }) {
  if (type === 'inbound') {
    return <StatusBadge status="neutral" size="sm">신규입고</StatusBadge>;
  }
  if (type === 'sale') {
    return <StatusBadge status="danger" size="sm">판매출고</StatusBadge>;
  }
  if (type === 'return') {
    return <StatusBadge status="success" size="sm">반품입고</StatusBadge>;
  }
  return <StatusBadge status="warning" size="sm">재고조정</StatusBadge>;
}

export const TextbookHistoryTab: React.FC<TextbookHistoryTabProps> = ({ transactions }) => {
  const [historyFilterType, setHistoryFilterType] = useState<HistoryFilterType>('all');

  const filteredTransactions = useMemo(
    () => transactions.filter((tx) => historyFilterType === 'all' || tx.transactionType === historyFilterType),
    [transactions, historyFilterType]
  );

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">변동 유형 필터:</span>
          <div className="flex flex-wrap gap-1">
            {(['all', 'inbound', 'sale', 'adjust', 'return'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setHistoryFilterType(t)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                  historyFilterType === t
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {t === 'all'
                  ? '전체'
                  : t === 'inbound'
                  ? '입고'
                  : t === 'sale'
                  ? '판매출고'
                  : t === 'adjust'
                  ? '수동조정'
                  : '반품/취소'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <StandardDataTable
        data={filteredTransactions}
        keyExtractor={(tx) => tx.id}
        emptyTitle="재고 변동 내역이 없습니다."
        columns={[
          {
            key: 'transactionDate',
            header: '일자',
            className: 'text-slate-500 font-medium',
            render: (tx) => tx.transactionDate,
          },
          {
            key: 'textbookTitle',
            header: '교재명',
            className: 'font-bold text-slate-900',
            render: (tx) => tx.textbookTitle,
          },
          {
            key: 'transactionType',
            header: '구분',
            align: 'center',
            render: (tx) => <TypeBadge type={tx.transactionType} />,
          },
          {
            key: 'quantity',
            header: '변동수량',
            align: 'center',
            className: 'font-bold tabular-nums',
            render: (tx) => (
              <span className={tx.quantity > 0 ? 'text-slate-800' : 'text-rose-600'}>
                {tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity}권
              </span>
            ),
          },
          {
            key: 'previousStock',
            header: '변동 전 재고',
            align: 'center',
            className: 'text-slate-500 tabular-nums',
            render: (tx) => `${tx.previousStock}권`,
          },
          {
            key: 'currentStock',
            header: '변동 후 재고',
            align: 'center',
            className: 'font-black text-slate-900 tabular-nums',
            render: (tx) => `${tx.currentStock}권`,
          },
          {
            key: 'memo',
            header: '사유 및 상세 내역',
            className: 'text-slate-600',
            render: (tx) => tx.memo || '-',
          },
        ]}
        renderMobileCard={(tx) => (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold text-slate-900 text-sm">{tx.textbookTitle}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{tx.transactionDate}</p>
              </div>
              <TypeBadge type={tx.transactionType} />
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs pt-2 border-t border-slate-100 tabular-nums">
              <div>
                <p className="text-slate-400 font-semibold">변동</p>
                <p className={`font-bold ${tx.quantity > 0 ? 'text-slate-800' : 'text-rose-600'}`}>
                  {tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity}권
                </p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold">변동 전</p>
                <p className="font-medium text-slate-600">{tx.previousStock}권</p>
              </div>
              <div>
                <p className="text-slate-400 font-semibold">변동 후</p>
                <p className="font-black text-slate-900">{tx.currentStock}권</p>
              </div>
            </div>
            {tx.memo && <p className="text-xs text-slate-500 pt-1">{tx.memo}</p>}
          </div>
        )}
      />
    </div>
  );
};
