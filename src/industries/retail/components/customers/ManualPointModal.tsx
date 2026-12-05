import { useEffect, useMemo, useState, type FC, type FormEvent } from 'react';
import { FormModal, FormField, FORM_CONTROL_CLASS, Button } from '@/shared/components/ui';
import { useAsyncLock } from '@/shared/hooks';
import { formatPhoneNumber } from '@/shared/components/ui/SmartInput';
import { SaleCustomerPicker } from '../sales/SaleCustomerPicker';
import { applyPointManualAdjust } from '@/capabilities/commerce/loyalty/pointEarnService';
import { pointQueryService } from '@/capabilities/commerce';
import { idempotencyCapability } from '@/core/idempotency';
import type { CustomerSearchResult } from '@/core/customer/services/customerLinkService';
import { RETAIL_CUSTOMER_COPY as COPY } from './customerCopy';

interface Props {
  isOpen: boolean;
  organizationId: string;
  initialCustomer?: CustomerSearchResult | null;
  onClose: () => void;
  onCompleted: () => void;
  onError: (message: string) => void;
}

function phoneTail(phone: string | null | undefined): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length < 4) return digits || '-';
  return digits.slice(-4);
}

export const ManualPointModal: FC<Props> = ({
  isOpen,
  organizationId,
  initialCustomer = null,
  onClose,
  onCompleted,
  onError,
}) => {
  const [customer, setCustomer] = useState<CustomerSearchResult | null>(initialCustomer);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [currentBalance, setCurrentBalance] = useState(0);
  const { withLock, isLocked: saving } = useAsyncLock();

  useEffect(() => {
    if (!isOpen) return;
    setCustomer(initialCustomer);
    setAmount('');
    setDescription('');
  }, [isOpen, initialCustomer]);

  useEffect(() => {
    if (!isOpen || !organizationId || !customer) {
      setCurrentBalance(0);
      return;
    }
    let cancelled = false;
    void pointQueryService
      .getBalance(organizationId, customer.id)
      .then((bal) => {
        if (!cancelled) setCurrentBalance(bal);
      })
      .catch(() => {
        if (!cancelled) setCurrentBalance(0);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, organizationId, customer]);

  const parsedAmount = useMemo(() => {
    const n = Number(amount);
    return Number.isFinite(n) ? n : NaN;
  }, [amount]);

  const isDeduct = Number.isFinite(parsedAmount) && parsedAmount < 0;
  const expectedBalance = Number.isFinite(parsedAmount)
    ? currentBalance + parsedAmount
    : currentBalance;
  const insufficient = isDeduct && expectedBalance < 0;

  const presets = isDeduct ? COPY.manualPointDeductPresets : COPY.manualPointGrantPresets;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!customer) {
      onError(COPY.manualPointNeedCustomer);
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount === 0) {
      onError(COPY.manualPointInvalidAmount);
      return;
    }
    if (insufficient) {
      onError(COPY.manualPointInsufficient);
      return;
    }
    if (isDeduct && !description.trim()) {
      onError(COPY.manualPointNeedReason);
      return;
    }

    void withLock(async () => {
    try {
      await applyPointManualAdjust({
        organizationId,
        customerId: customer.id,
        amount: parsedAmount,
        description: description.trim() || '매장 수동 포인트 지급/차감',
        idempotencyKey: idempotencyCapability.newKey(),
      });
      onCompleted();
      onClose();
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : '오류가 발생했습니다.');
    }
    });
  };

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title={COPY.manualPointTitle}
      onSubmit={handleSubmit}
      submitLabel={saving ? '처리 중...' : COPY.manualPointSubmit}
      isSubmitting={saving}
      submitDisabled={!customer || insufficient || !Number.isFinite(parsedAmount) || parsedAmount === 0}
      maxWidth="md"
      intent="form"
    >
      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">
          {COPY.manualPointCustomer}
        </label>
        <SaleCustomerPicker
          organizationId={organizationId}
          customer={customer}
          onChange={setCustomer}
          onError={onError}
        />
      </div>

      {customer ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm space-y-1">
          <p className="font-bold text-slate-900">{customer.name}</p>
          <p className="text-xs text-slate-500 font-mono">
            {formatPhoneNumber(customer.phone ?? '') || COPY.phoneNone}
            {' · '}뒷자리 {phoneTail(customer.phone)}
          </p>
          <p className="text-xs text-slate-600 tabular-nums">
            {COPY.manualPointCurrent}{' '}
            <span className="font-bold text-teal-700">
              {currentBalance.toLocaleString('ko-KR')}
              {COPY.pointsUnit}
            </span>
            {Number.isFinite(parsedAmount) && parsedAmount !== 0 ? (
              <>
                {' → '}
                {COPY.manualPointExpected}{' '}
                <span
                  className={`font-bold tabular-nums ${
                    expectedBalance < 0 ? 'text-rose-600' : 'text-slate-900'
                  }`}
                >
                  {expectedBalance.toLocaleString('ko-KR')}
                  {COPY.pointsUnit}
                </span>
              </>
            ) : null}
          </p>
          {insufficient ? (
            <p className="text-xs font-bold text-rose-600">{COPY.manualPointInsufficient}</p>
          ) : null}
        </div>
      ) : null}

      <FormField label={COPY.manualPointAmount} required>
        <input
          type="number"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={`${FORM_CONTROL_CLASS} min-h-[44px]`}
          placeholder="예: 500 (적립), -500 (차감)"
        />
      </FormField>

      <FormField label={COPY.manualPointReason} required={isDeduct}>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={`${FORM_CONTROL_CLASS} min-h-[44px]`}
          placeholder="예: 방문 이벤트 적립"
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {presets.map((label) => (
            <Button
              key={label}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDescription(label)}
            >
              {label}
            </Button>
          ))}
        </div>
      </FormField>
    </FormModal>
  );
};
