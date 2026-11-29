import { useEffect, useMemo, useState, type FC, type FormEvent } from 'react';
import { Wallet, Sparkles, CheckCircle2 } from 'lucide-react';
import {
  FormModal,
  FormField,
  FORM_CONTROL_CLASS,
  Button,
} from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';
import { formatPhoneNumber } from '@/shared/components/ui/SmartInput';
import { idempotencyCapability } from '@/core/idempotency';
import { creditWalletService } from '@/capabilities/credit_wallet';
import type { CustomerSearchResult } from '@/core/customer/services/customerLinkService';
import { SaleCustomerPicker } from '../sales/SaleCustomerPicker';
import { RETAIL_CUSTOMER_COPY as COPY } from './customerCopy';

interface Props {
  isOpen: boolean;
  organizationId: string;
  initialCustomer?: CustomerSearchResult | null;
  onClose: () => void;
  onCompleted: () => void;
  onError: (message: string) => void;
}

const QUICK_AMOUNTS = [10000, 30000, 50000, 100000, 300000, 500000] as const;

export const CreditChargeModal: FC<Props> = ({
  isOpen,
  organizationId,
  initialCustomer = null,
  onClose,
  onCompleted,
  onError,
}) => {
  const [customer, setCustomer] = useState<CustomerSearchResult | null>(initialCustomer);
  const [amountInput, setAmountInput] = useState('');
  const [bonusInput, setBonusInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'transfer'>('cash');
  const [memo, setMemo] = useState('');
  const [currentBalance, setCurrentBalance] = useState(0);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCustomer(initialCustomer);
      setAmountInput('');
      setBonusInput('');
      setPaymentMethod('cash');
      setMemo('');
    }
  }, [isOpen, initialCustomer]);

  useEffect(() => {
    if (!isOpen || !organizationId || !customer) {
      setCurrentBalance(0);
      return;
    }
    let cancelled = false;
    setLoadingBalance(true);
    void (async () => {
      try {
        const wallet = await creditWalletService.getWallet(organizationId, customer.id);
        if (!cancelled) setCurrentBalance(wallet.totalBalance);
      } catch {
        if (!cancelled) setCurrentBalance(0);
      } finally {
        if (!cancelled) setLoadingBalance(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, organizationId, customer]);

  const chargeAmount = useMemo(() => {
    const val = Number(amountInput.replace(/\D/g, ''));
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [amountInput]);

  const bonusAmount = useMemo(() => {
    const val = Number(bonusInput.replace(/\D/g, ''));
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [bonusInput]);

  const totalCreditAmount = chargeAmount + bonusAmount;
  const expectedBalance = currentBalance + totalCreditAmount;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;

    if (!customer) {
      onError('충전할 고객을 선택해 주세요.');
      return;
    }
    if (chargeAmount <= 0) {
      onError('충전 금액을 1원 이상 입력해 주세요.');
      return;
    }

    setSaving(true);
    try {
      const idempotencyKey = idempotencyCapability.newKey();
      const methodLabel =
        paymentMethod === 'card' ? '카드' : paymentMethod === 'transfer' ? '계좌이체' : '현금';
      const description = memo.trim()
        ? `${memo.trim()} (${methodLabel})`
        : `예치금 충전 (${methodLabel})`;

      const result = await creditWalletService.chargeCredit({
        organizationId,
        customerId: customer.id,
        amount: chargeAmount,
        bonusAmount: bonusAmount > 0 ? bonusAmount : undefined,
        description,
        idempotencyKey,
      });

      if (!result.success) {
        onError(result.error || '예치금 충전에 실패했습니다.');
        return;
      }

      onCompleted();
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : '예치금 충전에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title={COPY.creditChargeTitle}
      onSubmit={handleSubmit}
      submitLabel={
        saving
          ? '충전 처리 중…'
          : `충전 완료 (${formatCurrency(totalCreditAmount)})`
      }
      isSubmitting={saving}
      submitDisabled={!customer || chargeAmount <= 0}
      maxWidth="md"
      intent="form"
      footerExtra={
        <span className="inline-flex items-center gap-1 text-teal-700 text-xs font-bold">
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden />
          예치금
        </span>
      }
    >
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">충전 대상 회원</label>
        <SaleCustomerPicker
          organizationId={organizationId}
          customer={customer}
          onChange={setCustomer}
          onError={onError}
        />
      </div>

      {customer ? (
        <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-teal-600 shrink-0" />
              <span className="text-xs font-bold text-teal-900 truncate">
                {customer.name} · {formatPhoneNumber(customer.phone ?? '') || COPY.phoneNone}
              </span>
            </div>
            <p className="text-[11px] text-teal-800 mt-1">현재 보유 예치금</p>
          </div>
          <span className="text-base font-black tabular-nums text-teal-700 shrink-0">
            {loadingBalance ? '조회 중…' : formatCurrency(currentBalance)}
          </span>
        </div>
      ) : null}

      <FormField label="충전 금액 (원)" required>
        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            required
            value={chargeAmount > 0 ? chargeAmount.toLocaleString('ko-KR') : ''}
            onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ''))}
            className={`${FORM_CONTROL_CLASS} min-h-[48px] pr-10 text-base font-bold tabular-nums`}
            placeholder="충전할 실결제 금액 입력"
          />
          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-500">
            원
          </span>
        </div>
      </FormField>

      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {QUICK_AMOUNTS.map((amt) => (
          <Button
            key={amt}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAmountInput(String(chargeAmount + amt))}
          >
            +{amt >= 10000 ? `${amt / 10000}만` : `${amt}`}
          </Button>
        ))}
      </div>

      <FormField
        label="보너스 지급액 (추가 적립)"
        hint="이벤트나 선입금 우대 적립 시 보너스로 추가될 금액을 입력합니다"
      >
        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            value={bonusAmount > 0 ? bonusAmount.toLocaleString('ko-KR') : ''}
            onChange={(e) => setBonusInput(e.target.value.replace(/\D/g, ''))}
            className={`${FORM_CONTROL_CLASS} min-h-[44px] pr-10 text-sm font-bold tabular-nums`}
            placeholder="0 (선택 사항)"
          />
          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
            원
          </span>
        </div>
      </FormField>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1.5">수납 수단</label>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'cash', label: '현금' },
              { id: 'card', label: '카드' },
              { id: 'transfer', label: '계좌이체' },
            ] as const
          ).map((m) => (
            <Button
              key={m.id}
              type="button"
              variant={paymentMethod === m.id ? 'primary' : 'outline'}
              size="default"
              onClick={() => setPaymentMethod(m.id)}
            >
              {m.label}
            </Button>
          ))}
        </div>
      </div>

      <FormField label="충전 사유 / 비고">
        <input
          type="text"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          className={`${FORM_CONTROL_CLASS} min-h-[44px] text-sm`}
          placeholder="예: VIP 선결제 이벤트 우대 충전"
        />
      </FormField>

      {chargeAmount > 0 ? (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4 space-y-2 text-sm">
          <div className="flex justify-between items-center text-slate-600">
            <span>수납 금액</span>
            <span className="font-bold tabular-nums text-slate-900">
              {formatCurrency(chargeAmount)}
            </span>
          </div>
          {bonusAmount > 0 ? (
            <div className="flex justify-between items-center text-teal-800">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                보너스 추가 적립
              </span>
              <span className="font-bold tabular-nums text-teal-700">
                +{formatCurrency(bonusAmount)}
              </span>
            </div>
          ) : null}
          <div className="pt-2 border-t border-teal-200/80 flex justify-between items-center font-bold">
            <span className="text-slate-800">충전 후 총 보유액</span>
            <span className="text-base tabular-nums text-teal-800 font-black">
              {formatCurrency(expectedBalance)}
            </span>
          </div>
        </div>
      ) : null}
    </FormModal>
  );
};
