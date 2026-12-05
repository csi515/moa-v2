import React, { useEffect, useMemo, useState } from 'react';
import {
  Package,
  Sparkles,
  Plus,
  Trash2,
  Lock,
  Building2,
  CheckCircle2,
  Calculator,
  AlertCircle,
} from 'lucide-react';
import { Button, Modal, Money, StatusBadge } from '@/shared/components/ui';
import type { AdminTenantSummary } from '@/services/admin/adminTenantService';
import {
  calculateAddonBilling,
  getAvailableAddonCapabilities,
  validateAddonAddition,
  validateAddonRemoval,
  type AddonCapabilityOption,
} from '@/services/admin/tenantAddonEngine';
import { getIndustryPreset } from '@/app/presets/presetRegistry';
import { getCapabilityDisplayName } from '@/capabilities';

interface TenantAddonManagerModalProps {
  isOpen: boolean;
  tenant: AdminTenantSummary | null;
  onClose: () => void;
  onSave: (organizationId: string, updatedAddons: string[]) => Promise<void>;
}

/**
 * 테넌트 유료 애드온(Add-on) 장착/해제 관리 모달.
 * 공통 Modal 프리미티브를 사용해 ESC 닫기, 포커스 트랩 및 일관된 폼/요약 UX를 제공합니다.
 */
export const TenantAddonManagerModal: React.FC<TenantAddonManagerModalProps> = ({
  isOpen,
  tenant,
  onClose,
  onSave,
}) => {
  const [currentAddons, setCurrentAddons] = useState<string[]>([]);
  const [selectedCapToAdd, setSelectedCapToAdd] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const initialAddons = tenant?.customAddons ?? [];

  // 모달 열림 또는 대상 사업장 변경 시 상태 동기화 (Hook 규칙 준수)
  useEffect(() => {
    if (isOpen && tenant) {
      setCurrentAddons(tenant.customAddons ? [...tenant.customAddons] : []);
      setSelectedCapToAdd('');
      setErrorMsg(null);
      setIsSaving(false);
    }
  }, [isOpen, tenant]);

  const industryType = tenant?.industryType ?? 'general_academy';
  const subscriptionPlan = tenant?.subscriptionPlan ?? 'Pro';

  const preset = useMemo(() => {
    return getIndustryPreset(industryType);
  }, [industryType]);

  const presetCapabilities = useMemo(() => {
    return (preset?.capabilities ?? []) as string[];
  }, [preset]);

  const availableOptions: AddonCapabilityOption[] = useMemo(() => {
    return getAvailableAddonCapabilities(industryType, currentAddons);
  }, [industryType, currentAddons]);

  const billingSummary = useMemo(() => {
    return calculateAddonBilling(subscriptionPlan, currentAddons);
  }, [subscriptionPlan, currentAddons]);

  const isDirty = useMemo(() => {
    if (currentAddons.length !== initialAddons.length) return true;
    return currentAddons.some((id, idx) => id !== initialAddons[idx]);
  }, [currentAddons, initialAddons]);

  if (!isOpen || !tenant) return null;

  const handleAddAddon = () => {
    if (!selectedCapToAdd) {
      setErrorMsg('추가할 애드온을 선택해 주세요.');
      return;
    }

    const check = validateAddonAddition(selectedCapToAdd, currentAddons, presetCapabilities);
    if (!check.valid) {
      setErrorMsg(check.error || '애드온을 추가할 수 없습니다.');
      return;
    }

    setCurrentAddons((prev) => [...prev, selectedCapToAdd]);
    setSelectedCapToAdd('');
    setErrorMsg(null);
  };

  const handleRemoveAddon = (capId: string) => {
    const check = validateAddonRemoval(capId, currentAddons);
    if (!check.valid) {
      setErrorMsg(check.error || '애드온을 삭제할 수 없습니다.');
      return;
    }

    setCurrentAddons((prev) => prev.filter((id) => id !== capId));
    setErrorMsg(null);
  };

  const handleSave = async () => {
    if (isSaving) return;
    try {
      setIsSaving(true);
      setErrorMsg(null);
      await onSave(tenant.id, currentAddons);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '애드온 설정을 저장하는 중 오류가 발생했습니다.';
      setErrorMsg(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="테넌트 유료 애드온 관리"
      description={`${tenant.name} · 저장 시 사업장 사이드바 메뉴와 권한에 즉시 반영됩니다.`}
      maxWidth="2xl"
      intent="form"
      dirty={isDirty}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            취소
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleSave}
            isLoading={isSaving}
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
          >
            저장 및 적용
          </Button>
        </div>
      }
    >
      <div className="p-5 sm:p-6 space-y-5">
        {/* 1. 사업장 기본 정보 카드 */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <span className="text-slate-500 block text-[11px]">사업장 상호</span>
            <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5 mt-0.5">
              <Building2 className="w-4 h-4 text-slate-500 shrink-0" />
              <span className="truncate">{tenant.name}</span>
            </span>
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">대표자 계정 / 코드</span>
            <span className="font-medium text-slate-800 block mt-0.5 truncate">{tenant.ownerEmail}</span>
            <span className="font-mono text-[10px] text-slate-500">{tenant.publicCode}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[11px]">업종 프리셋 / 플랜</span>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              <StatusBadge status="info" size="sm">
                {tenant.industryLabel}
              </StatusBadge>
              <StatusBadge status="neutral" size="sm">
                {tenant.subscriptionPlan}
              </StatusBadge>
            </div>
          </div>
        </div>

        {/* 2. 프리셋 기본 제공 기능 */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              업종 프리셋 기본 기능 ({presetCapabilities.length}개)
            </h3>
            <span className="text-[11px] text-slate-500">기본 포함 (해제 불가)</span>
          </div>
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 max-h-28 overflow-y-auto">
            {presetCapabilities.map((capId) => (
              <span
                key={capId}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-200"
                title={`${capId} (프리셋 기본)`}
              >
                <Lock className="w-2.5 h-2.5 text-slate-400" />
                {getCapabilityDisplayName(capId)}
              </span>
            ))}
          </div>
        </div>

        {/* 3. 현재 장착된 유료 애드온 */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-blue-600" />
              현재 장착된 유료 애드온 ({currentAddons.length}개)
            </h3>
            <span className="text-[11px] text-slate-500 font-medium">개당 월 20,000원</span>
          </div>

          {currentAddons.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-500">
              장착된 추가 애드온이 없습니다. 아래에서 원하는 기능을 선택해 추가할 수 있습니다.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-blue-50/40 p-3">
              {currentAddons.map((capId) => (
                <span
                  key={capId}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white pl-2.5 pr-1 py-1 text-xs font-semibold text-slate-800 border border-blue-200 shadow-2xs"
                >
                  <Sparkles className="w-3 h-3 text-blue-600 shrink-0" />
                  <span>{getCapabilityDisplayName(capId)}</span>
                  <span className="text-[10px] text-slate-400 font-mono">({capId})</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveAddon(capId)}
                    className="ml-0.5 rounded-lg min-w-[32px] min-h-[32px] flex items-center justify-center hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                    aria-label={`${getCapabilityDisplayName(capId)} 애드온 삭제`}
                    title="애드온 삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 4. 신규 애드온 추가 */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
          <label
            htmlFor="addon-select-capability"
            className="text-xs font-bold text-slate-800 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-emerald-600" />
            신규 Capability 애드온 추가
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              id="addon-select-capability"
              value={selectedCapToAdd}
              onChange={(e) => setSelectedCapToAdd(e.target.value)}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="">추가할 기능 선택 (총 {availableOptions.length}개 가용)</option>
              {availableOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name} ({opt.id}) - {opt.description}
                </option>
              ))}
            </select>
            <Button
              type="button"
              variant="secondary"
              onClick={handleAddAddon}
              disabled={!selectedCapToAdd}
              leftIcon={<Plus className="w-4 h-4" />}
              className="shrink-0"
            >
              애드온 장착
            </Button>
          </div>
          {selectedCapToAdd && (
            <p className="text-[11px] text-slate-600">
              선택 기능 설명:{' '}
              {availableOptions.find((o) => o.id === selectedCapToAdd)?.description}
            </p>
          )}
        </div>

        {/* 5. 월 청구 금액 합산 표시 */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
            <span className="flex items-center gap-1 font-bold text-emerald-800">
              <Calculator className="w-3.5 h-3.5" />
              월 예상 청구 금액
            </span>
            <span className="text-[11px] text-slate-500">플랜 기본료 + 유료 애드온</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-emerald-200/80 pt-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-slate-700">
              <span>
                기본 플랜: <Money amount={billingSummary.base_fee} format="won" className="font-bold" />
              </span>
              <span>+</span>
              <span>
                애드온 ({currentAddons.length}개):{' '}
                <Money amount={billingSummary.addons_total} format="won" className="font-bold" />
              </span>
            </div>
            <div className="text-right">
              <span className="text-base sm:text-lg font-black text-emerald-700 tabular-nums">
                총 <Money amount={billingSummary.total_monthly_fee} format="won" /> / 월
              </span>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </Modal>
  );
};
