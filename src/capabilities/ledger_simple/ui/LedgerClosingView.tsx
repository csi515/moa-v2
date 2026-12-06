/**
 * 간이 장부·일일 시재 마감 UI (tenant localStorage + 도메인 엔진).
 * POS 매출과 장부는 분리되어 있으며, 여기서는 수기 시재 대조만 담당한다.
 */
import { useCallback, useMemo, useState, type FC } from 'react';
import { BookOpenCheck, Lock, Unlock, ShoppingCart, CheckCircle2, ArrowRight } from 'lucide-react';
import { PageHeader } from '@/shared/components';
import { Button, Input } from '@/shared/components/ui';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { getTenantStorageKey } from '@/shared/utils/tenantStorage';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { formatCurrency } from '@/utils/formatters';
import {
  aggregateDailyLedger,
  calculateCashVariance,
  lockDailyClosing,
  type DailyClosingState,
  type LedgerEntry,
} from '../domain/ledgerSimpleEngine';

export interface PosDailySummary {
  cashNet: number;
  cardNet: number;
  totalNet: number;
  count: number;
}

export interface LedgerClosingViewProps {
  /** POS와 분리됨을 안내 */
  showPosSeparationNote?: boolean;
  /** 교대 점검 등 연계 링크 */
  handoverHint?: { label: string; onNavigate: () => void };
  /** 실시간 당일 POS 판매 실적 (Retail 모듈 등 상위에서 주입) */
  posDailySummary?: PosDailySummary | null;
}

type StoredLedger = {
  entries: LedgerEntry[];
  closing: DailyClosingState;
};

function loadLedger(date: string): StoredLedger {
  const key = getTenantStorageKey(`ledger_simple_${date}`);
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as StoredLedger;
  } catch {
    /* ignore */
  }
  return {
    entries: [],
    closing: {
      date,
      isLocked: false,
      countedCash: 0,
      varianceAmount: 0,
    },
  };
}

function saveLedger(date: string, data: StoredLedger): void {
  const key = getTenantStorageKey(`ledger_simple_${date}`);
  localStorage.setItem(key, JSON.stringify(data));
}

export const LedgerClosingView: FC<LedgerClosingViewProps> = ({
  showPosSeparationNote = true,
  handoverHint,
  posDailySummary = null,
}) => {
  useOrganization();
  const date = todayIsoLocal();
  const [data, setData] = useState(() => loadLedger(date));
  const [openingCash, setOpeningCash] = useState('0');
  const [countedCash, setCountedCash] = useState(String(data.closing.countedCash || ''));
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [entryType, setEntryType] = useState<'INCOME' | 'EXPENSE'>('INCOME');
  const [error, setError] = useState<string | null>(null);

  const isPosCashImported = useMemo(() => {
    return data.entries.some((e) => e.description.includes('POS 현금'));
  }, [data.entries]);

  const agg = useMemo(() => aggregateDailyLedger(data.entries), [data.entries]);

  const persist = useCallback(
    (next: StoredLedger) => {
      saveLedger(date, next);
      setData(next);
    },
    [date]
  );

  const onImportPosCash = () => {
    if (!posDailySummary || posDailySummary.cashNet <= 0) {
      setError('오늘 발생한 POS 현금 매출이 없습니다.');
      return;
    }
    if (data.closing.isLocked) {
      setError('마감 잠금된 일자입니다.');
      return;
    }
    const entry: LedgerEntry = {
      id: crypto.randomUUID(),
      type: 'INCOME',
      method: 'CASH',
      amount: posDailySummary.cashNet,
      description: `당일 POS 현금 매출 (${posDailySummary.count}건)`,
      timestamp: new Date().toISOString(),
    };
    persist({ ...data, entries: [...data.entries, entry] });
    setError(null);
  };

  const onAddEntry = () => {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) {
      setError('금액을 확인하세요.');
      return;
    }
    if (data.closing.isLocked) {
      setError('마감 잠금된 일자입니다.');
      return;
    }
    const defaultDesc = entryType === 'INCOME' ? '현금 수납' : '현금 지출';
    const entry: LedgerEntry = {
      id: crypto.randomUUID(),
      type: entryType,
      method: 'CASH',
      amount: n,
      description: desc.trim() || defaultDesc,
      timestamp: new Date().toISOString(),
    };
    persist({ ...data, entries: [...data.entries, entry] });
    setAmount('');
    setDesc('');
    setError(null);
  };

  const onLock = () => {
    const counted = Number(countedCash);
    const opening = Number(openingCash) || 0;
    if (!Number.isFinite(counted)) {
      setError('실측 현금을 입력하세요.');
      return;
    }
    const variance = calculateCashVariance({
      openingCash: opening,
      cashIncome: agg.cashIncome,
      cashExpense: agg.cashExpense,
      countedCash: counted,
    });
    const result = lockDailyClosing(data.closing, {
      countedCash: counted,
      varianceAmount: variance.varianceAmount,
      operatorId: 'owner',
    });
    if (!result.success) {
      setError(result.error ?? '마감 실패');
      return;
    }
    persist({ ...data, closing: result.updatedState });
    setError(null);
  };

  const variancePreview = calculateCashVariance({
    openingCash: Number(openingCash) || 0,
    cashIncome: agg.cashIncome,
    cashExpense: agg.cashExpense,
    countedCash: Number(countedCash) || 0,
  });

  return (
    <div className="space-y-4 p-4 sm:p-6 pb-10">
      <PageHeader
        icon={<BookOpenCheck className="w-5 h-5" />}
        iconClassName="text-teal-600"
        title="간이 장부·시재 마감"
        description={`${date} 현금 시재 대조 및 일일 마감`}
      />

      {/* 당일 POS 매출 실시간 연동 현황 카드 (Retail 등 POS 활성 업종) */}
      {posDailySummary && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-slate-700" />
              <h3 className="text-sm font-bold text-slate-900">
                오늘의 POS 판매 참고 (수납 장부와 별도 집계)
              </h3>
              {posDailySummary.count > 0 && (
                <span className="text-xs bg-slate-100 text-slate-700 font-bold px-2 py-0.5 rounded-md">
                  {posDailySummary.count}건 완료
                </span>
              )}
            </div>
            {posDailySummary.cashNet > 0 && !isPosCashImported && !data.closing.isLocked && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={onImportPosCash}
                className="text-xs font-bold"
              >
                <span>POS 현금 매출({formatCurrency(posDailySummary.cashNet)}) 장부 자동 반영</span>
              </Button>
            )}
            {isPosCashImported && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                POS 현금 반영 완료
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-slate-500 font-medium block">POS 총 순매출</span>
              <span className="text-sm font-bold text-slate-900 tabular-nums">
                {formatCurrency(posDailySummary.totalNet)}
              </span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-teal-200 shadow-2xs">
              <span className="text-teal-700 font-medium block">현금 매출 (시재 대상)</span>
              <span className="text-sm font-bold text-teal-800 tabular-nums">
                {formatCurrency(posDailySummary.cashNet)}
              </span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-slate-500 font-medium block">카드 매출</span>
              <span className="text-sm font-bold text-slate-700 tabular-nums">
                {formatCurrency(posDailySummary.cardNet)}
              </span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
              <span className="text-slate-500 font-medium block">결제 건수</span>
              <span className="text-sm font-bold text-slate-700 tabular-nums">
                {posDailySummary.count}건
              </span>
            </div>
          </div>
        </div>
      )}

      {handoverHint ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handoverHint.onNavigate}
          className="px-0 h-auto min-h-0 text-sm font-semibold text-teal-700 underline hover:bg-transparent"
        >
          {handoverHint.label}
        </Button>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Stat label="현금 수입" value={agg.cashIncome} tone="teal" />
        <Stat label="현금 지출" value={agg.cashExpense} tone="rose" />
        <Stat label="순현금" value={agg.cashIncome - agg.cashExpense} tone="slate" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-800">수기 현금 입출금 추가</h3>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-pressed={entryType === 'INCOME'}
                onClick={() => setEntryType('INCOME')}
                disabled={data.closing.isLocked}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer h-auto min-h-0 text-xs ${
                  entryType === 'INCOME'
                    ? 'bg-teal-600 text-white font-bold shadow-2xs hover:bg-teal-600 hover:text-white'
                    : 'bg-transparent text-slate-600 font-medium hover:text-slate-900 hover:bg-transparent'
                }`}
              >
                현금 수입
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-pressed={entryType === 'EXPENSE'}
                onClick={() => setEntryType('EXPENSE')}
                disabled={data.closing.isLocked}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer h-auto min-h-0 text-xs ${
                  entryType === 'EXPENSE'
                    ? 'bg-rose-600 text-white font-bold shadow-2xs hover:bg-rose-600 hover:text-white'
                    : 'bg-transparent text-slate-600 font-medium hover:text-slate-900 hover:bg-transparent'
                }`}
              >
                현금 지출
              </Button>
            </div>
          </div>
          <label className="block text-xs font-medium text-slate-500">
            내역 설명
            <Input
              inputSize="md"
              className="mt-1 text-sm text-slate-800"
              placeholder={entryType === 'INCOME' ? '예: 시재 보충, 기타 현금 수납' : '예: 소모품 구입, 택배비 지출'}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              disabled={data.closing.isLocked}
            />
          </label>
          <label className="block text-xs font-medium text-slate-500">
            금액 (원)
            <Input
              inputSize="md"
              className="mt-1 text-sm text-slate-800 tabular-nums"
              placeholder="금액을 입력하세요"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={data.closing.isLocked}
            />
          </label>
          <Button
            type="button"
            variant="primary"
            size="default"
            onClick={onAddEntry}
            disabled={data.closing.isLocked}
            className="w-full sm:w-auto rounded-xl bg-teal-600 hover:bg-teal-700 font-bold"
          >
            {entryType === 'INCOME' ? '수입 추가' : '지출 추가'}
          </Button>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 shadow-2xs">
          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            {data.closing.isLocked ? <Lock className="w-4 h-4 text-teal-600" /> : <Unlock className="w-4 h-4 text-slate-500" />}
            시재 마감
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-500">
              시작 준비금 (원)
              <Input
                inputSize="md"
                className="mt-1 text-sm text-slate-800 tabular-nums"
                inputMode="numeric"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                disabled={data.closing.isLocked}
              />
            </label>
            <label className="block text-xs font-medium text-slate-500">
              실측 현금 (원)
              <Input
                inputSize="md"
                className="mt-1 text-sm text-slate-800 tabular-nums"
                inputMode="numeric"
                placeholder="실제 현금 시재 입력"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                disabled={data.closing.isLocked}
              />
            </label>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>
              예상 시재 <strong className="text-slate-900">{formatCurrency(variancePreview.expectedCash)}</strong>
            </span>
            <span>
              차이{' '}
              <strong
                className={
                  variancePreview.status === 'MATCHED'
                    ? 'text-teal-700'
                    : variancePreview.status === 'OVERAGE'
                      ? 'text-amber-700'
                      : 'text-rose-600'
                }
              >
                {variancePreview.varianceAmount > 0 ? `+${formatCurrency(variancePreview.varianceAmount)}` : formatCurrency(variancePreview.varianceAmount)}
              </strong>{' '}
              ({({ MATCHED: '일치', OVERAGE: '과잉', SHORTAGE: '부족' } as Record<string, string>)[variancePreview.status] ?? variancePreview.status})
            </span>
          </div>
          <Button
            type="button"
            variant="primary"
            size="default"
            onClick={onLock}
            disabled={data.closing.isLocked}
            className="w-full sm:w-auto rounded-xl font-bold"
          >
            {data.closing.isLocked ? '마감 완료' : '마감 잠금'}
          </Button>
        </div>
      </div>

      {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 shadow-2xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">오늘의 수기 시재 내역</h3>
          <span className="text-xs text-slate-500 tabular-nums">{data.entries.length}건</span>
        </div>
        {data.entries.length === 0 ? (
          <p className="text-xs text-slate-400 py-3 text-center">
            오늘 기록된 수기 현금 입출금 내역이 없습니다.
          </p>
        ) : (
          <ul className="space-y-2">
            {data.entries.map((e) => (
              <li
                key={e.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 px-3.5 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-md ${
                      e.type === 'INCOME'
                        ? 'bg-teal-50 text-teal-700 border border-teal-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {e.type === 'INCOME' ? '수입' : '지출'}
                  </span>
                  <span className="text-slate-800 truncate">{e.description}</span>
                </div>
                <span
                  className={`font-bold tabular-nums shrink-0 ${
                    e.type === 'INCOME' ? 'text-slate-900' : 'text-rose-600'
                  }`}
                >
                  {e.type === 'EXPENSE' ? '-' : ''}
                  {formatCurrency(e.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

function Stat({ label, value, tone }: { label: string; value: number; tone: 'teal' | 'rose' | 'slate' }) {
  const toneClass =
    tone === 'teal'
      ? 'text-teal-700'
      : tone === 'rose'
        ? 'text-rose-600'
        : 'text-slate-900';
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-lg font-bold tabular-nums ${toneClass}`}>{formatCurrency(value)}</p>
    </div>
  );
}
