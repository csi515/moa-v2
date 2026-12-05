import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  History,
  AlertCircle,
} from 'lucide-react';
import { Button, Input, Modal, Money } from '@/shared/components/ui';
import type { AdminTenantSummary } from '@/services/admin/adminTenantService';

interface ManualPaymentModalProps {
  tenant: AdminTenantSummary | null;
  isOpen: boolean;
  onClose: () => void;
  onApprove: (data: {
    amount: number;
    depositorName: string;
    extendedMonths: number;
    isTaxInvoiceIssued: boolean;
    memo?: string;
  }) => Promise<void>;
}

const EXTEND_MONTHS_OPTIONS = [
  { label: '1개월', value: 1, amount: 30000 },
  { label: '3개월', value: 3, amount: 90000 },
  { label: '6개월 (5% 할인)', value: 6, amount: 171000 },
  { label: '1년 (15% 할인)', value: 12, amount: 306000 },
];

const FORM_ID = 'manual-payment-approve-form';

/**
 * 계좌이체 수동 납부 확인 및 이용기간 연장 모달.
 * 열리거나 대상 사업장이 바뀔 때마다 입력 폼을 초기화해 타 테넌트 정보 잔존을 방지합니다.
 */
export const ManualPaymentModal: React.FC<ManualPaymentModalProps> = ({
  tenant,
  isOpen,
  onClose,
  onApprove,
}) => {
  const [selectedMonths, setSelectedMonths] = useState<number>(1);
  const [amount, setAmount] = useState<number>(30000);
  const [depositorName, setDepositorName] = useState<string>('');
  const [isTaxInvoiceIssued, setIsTaxInvoiceIssued] = useState<boolean>(false);
  const [memo, setMemo] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // 모달 열림 또는 대상 사업장 변경 시 폼 상태 완전 초기화
  useEffect(() => {
    if (isOpen && tenant) {
      setSelectedMonths(1);
      setAmount(30000);
      setDepositorName('');
      setIsTaxInvoiceIssued(false);
      setMemo('');
      setSubmitting(false);
      setError(null);
    }
  }, [isOpen, tenant?.id]);

  if (!isOpen || !tenant) return null;

  const isDirty = Boolean(depositorName.trim() || memo.trim() || isTaxInvoiceIssued || selectedMonths !== 1 || amount !== 30000);

  const handleSelectMonths = (opt: (typeof EXTEND_MONTHS_OPTIONS)[0]) => {
    setSelectedMonths(opt.value);
    setAmount(opt.amount);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!depositorName.trim()) {
      setError('입금자명을 입력해 주세요.');
      return;
    }
    if (amount <= 0) {
      setError('올바른 입금 금액을 입력해 주세요.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      await onApprove({
        amount,
        depositorName: depositorName.trim(),
        extendedMonths: selectedMonths,
        isTaxInvoiceIssued,
        memo: memo.trim() || undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '납부 승인 처리 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="계좌이체 수동 납부 확인"
      description={`${tenant.name} (${tenant.publicCode})`}
      maxWidth="lg"
      intent="form"
      dirty={isDirty}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            취소
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            isLoading={submitting}
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
          >
            납부 승인 및 {selectedMonths}개월 연장
          </Button>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 현재 구독 상태 안내 */}
        <div className="p-3.5 bg-slate-50/70 border border-slate-200 rounded-xl flex items-center justify-between text-xs">
          <div>
            <span className="text-slate-500 block">현재 만료일</span>
            <span className="font-bold text-slate-950 text-sm tabular-nums">
              {tenant.subscriptionExpiresAt || '설정 없음 (체험중)'}
            </span>
          </div>
          <div className="text-right">
            <span className="text-slate-500 block">현재 플랜 / 상태</span>
            <span className="font-semibold text-slate-900">
              {tenant.subscriptionPlan} · {tenant.subscriptionStatus}
            </span>
          </div>
        </div>

        {/* 1. 연장 개월 수 선택 */}
        <div>
          <span className="block text-xs font-bold text-slate-700 mb-2">
            이용 기간 연장 선택
          </span>
          <div className="grid grid-cols-2 gap-2">
            {EXTEND_MONTHS_OPTIONS.map((opt) => {
              const selected = selectedMonths === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelectMonths(opt)}
                  className={`min-h-[52px] py-2 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-slate-900 bg-slate-900 text-white font-bold shadow-2xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="text-xs">{opt.label}</div>
                  <div className={`text-[11px] tabular-nums ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                    <Money amount={opt.amount} format="krw" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. 입금 금액 & 입금자명 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="manual-payment-amount" className="block text-xs font-bold text-slate-700 mb-1">
              실제 입금 금액 (₩)
            </label>
            <Input
              id="manual-payment-amount"
              inputSize="sm"
              type="number"
              min={0}
              step={1000}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value) || 0)}
              placeholder="예: 30000"
              required
            />
          </div>
          <div>
            <label htmlFor="manual-payment-depositor" className="block text-xs font-bold text-slate-700 mb-1">
              입금자명 (통장 표기)
            </label>
            <Input
              id="manual-payment-depositor"
              inputSize="sm"
              type="text"
              value={depositorName}
              onChange={(e) => setDepositorName(e.target.value)}
              placeholder="예: 홍길동 / (주)대성"
              required
            />
          </div>
        </div>

        {/* 3. 세금계산서 발행 여부 */}
        <label className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer min-h-[52px]">
          <input
            type="checkbox"
            checked={isTaxInvoiceIssued}
            onChange={(e) => setIsTaxInvoiceIssued(e.target.checked)}
            className="w-4 h-4 rounded text-slate-800 focus:ring-slate-900 border-slate-300 shrink-0"
          />
          <div>
            <span className="text-xs font-bold text-slate-800 block">
              전자세금계산서 / 현금영수증 발행 완료
            </span>
            <span className="text-[11px] text-slate-500">
              국세청 홈택스 또는 PG사를 통해 사업자 증빙이 발행된 경우 체크합니다.
            </span>
          </div>
        </label>

        {/* 4. 비고 / 메모 */}
        <div>
          <label htmlFor="manual-payment-memo" className="block text-xs font-bold text-slate-700 mb-1">
            관리자 메모 (선택)
          </label>
          <Input
            id="manual-payment-memo"
            inputSize="sm"
            type="text"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="예: 기업은행 입금 확인, 1년 선납 특별 할인 적용"
          />
        </div>

        {/* 이전 납부 이력 (최근 3건 미리보기) */}
        {tenant.paymentLogs && tenant.paymentLogs.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1 mb-1.5">
              <History className="w-3.5 h-3.5" />
              최근 납부 승인 내역
            </span>
            <div className="space-y-1.5 max-h-24 overflow-y-auto">
              {tenant.paymentLogs.slice(0, 3).map((log) => (
                <div
                  key={log.id}
                  className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[11px] text-slate-700 flex justify-between gap-2"
                >
                  <span className="truncate">
                    <Money amount={log.amount} format="krw" /> ({log.depositorName}) +{log.extendedMonths}개월
                  </span>
                  <span className="text-slate-400 tabular-nums shrink-0">
                    {log.approvedAt ? log.approvedAt.split('T')[0] : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
};
