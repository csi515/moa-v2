import type { FC } from 'react';
import { AlertCircle } from 'lucide-react';
import { formatCurrency } from '@/utils/formatters';
import type { TuitionInvoice } from '@/capabilities/billing/finance/billingLedgerTypes';
import { DirectorSectionEmpty } from './DirectorSectionEmpty';

interface DirectorTodayUnpaidSectionProps {
  invoices: TuitionInvoice[];
  onOpenUnpaid?: () => void;
}

/** 원장 홈 — 미납 확인 */
export const DirectorTodayUnpaidSection: FC<DirectorTodayUnpaidSectionProps> = ({
  invoices,
  onOpenUnpaid,
}) => {
  const total = invoices.reduce((sum, inv) => sum + (inv.unpaidAmount || 0), 0);
  const uniqueStudentCount = new Set(invoices.map((inv) => inv.studentId)).size;

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            미납
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {invoices.length === 0
              ? '확인할 미납 없음'
              : `총 미납 ${uniqueStudentCount}명 (${invoices.length}건) · ${formatCurrency(total)}`}
          </p>
        </div>
        {onOpenUnpaid && (
          <button
            type="button"
            onClick={onOpenUnpaid}
            className="text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 rounded-xl transition-all shadow-2xs"
          >
            미납 모아보기 →
          </button>
        )}
      </div>

      {invoices.length === 0 ? (
        <DirectorSectionEmpty className="py-6">확인할 미납 청구서가 없습니다.</DirectorSectionEmpty>
      ) : (
        <div className="space-y-2">
          <ul className="space-y-2">
            {invoices.slice(0, 5).map((inv) => (
              <li
                key={inv.id}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-rose-100 bg-rose-50/50"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 truncate">{inv.studentName}</p>
                  <p className="text-[11px] text-rose-700 font-bold tabular-nums mt-0.5">
                    {formatCurrency(inv.unpaidAmount)}
                    <span className="text-slate-500 font-medium"> · {inv.yearMonth}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
          {invoices.length > 5 && onOpenUnpaid && (
            <button
              type="button"
              onClick={onOpenUnpaid}
              className="w-full py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl border border-dashed border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              외 {invoices.length - 5}건 더보기 (미납 내역에서 전체 확인)
            </button>
          )}
        </div>
      )}
    </section>
  );
};
