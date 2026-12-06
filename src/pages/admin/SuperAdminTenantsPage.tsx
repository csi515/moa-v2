import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Search,
  ShieldAlert,
  CreditCard,
  ExternalLink,
  Users,
  UserCheck,
  Calendar,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  XCircle,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '@/core/auth/AuthProvider';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { startImpersonation } from '@/core/auth/impersonationCoordinator';
import { logAdminAuditAction } from '@/services/admin/adminAuditLogService';
import {
  fetchAdminTenantsWithMeta,
  toggleTenantStatus,
  approveManualPayment,
  changeSubscriptionPlan,
  updateTenantAddons,
  isSampleTenantId,
  type AdminTenantSummary,
  type SubscriptionPlan,
} from '@/services/admin/adminTenantService';
import {
  openConfirmDialog,
  showToast as showGlobalToast,
} from '@/shared/feedback/uiFeedback';
import { Button, Input, PageListSkeleton } from '@/shared/components/ui';
import { ManualPaymentModal } from './components/ManualPaymentModal';
import { TenantAddonManagerModal } from './components/TenantAddonManagerModal';

type KpiFilter = 'all' | 'active' | 'suspended' | 'overdue' | 'trial';

export const SuperAdminTenantsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { selectOrganization, organizations } = useOrganization();

  const [tenants, setTenants] = useState<AdminTenantSummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fallbackMeta, setFallbackMeta] = useState<{
    isFallback: boolean;
    reason?: 'error' | 'empty';
    errorMessage?: string;
  }>({ isFallback: false });

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [industryFilter, setIndustryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [subscriptionFilter, setSubscriptionFilter] = useState<string>('all');
  const [mutatingTenantId, setMutatingTenantId] = useState<string | null>(null);

  // 수동 납부 확인 모달 상태
  const [selectedTenantForPayment, setSelectedTenantForPayment] =
    useState<AdminTenantSummary | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);

  // 유료 애드온 관리 모달 상태
  const [selectedTenantForAddon, setSelectedTenantForAddon] =
    useState<AdminTenantSummary | null>(null);
  const [isAddonModalOpen, setIsAddonModalOpen] = useState<boolean>(false);

  const loadTenants = async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const res = await fetchAdminTenantsWithMeta();
      setTenants(res.tenants);
      setFallbackMeta({
        isFallback: res.isFallback,
        reason: res.reason,
        errorMessage: res.errorMessage,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '테넌트 목록을 조회하지 못했습니다.';
      setLoadError(msg);
      showGlobalToast.error(err, '테넌트 목록 조회 실패');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTenants();
  }, []);

  // 업종 고유 목록 추출
  const availableIndustries = useMemo(() => {
    const set = new Set<string>();
    tenants.forEach((t) => set.add(t.industryType));
    return Array.from(set);
  }, [tenants]);

  // 검색 및 필터링
  const filteredTenants = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return tenants.filter((t) => {
      const matchesSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.ownerEmail.toLowerCase().includes(q) ||
        t.publicCode.toLowerCase().includes(q);

      const matchesIndustry =
        industryFilter === 'all' || t.industryType === industryFilter;

      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'active'
          ? t.isActive
          : !t.isActive;

      const matchesSubscription =
        subscriptionFilter === 'all' || t.subscriptionStatus === subscriptionFilter;

      return matchesSearch && matchesIndustry && matchesStatus && matchesSubscription;
    });
  }, [tenants, searchTerm, industryFilter, statusFilter, subscriptionFilter]);

  const hasActiveFilters =
    Boolean(searchTerm.trim()) ||
    industryFilter !== 'all' ||
    statusFilter !== 'all' ||
    subscriptionFilter !== 'all';

  const resetAllFilters = () => {
    setSearchTerm('');
    setIndustryFilter('all');
    setStatusFilter('all');
    setSubscriptionFilter('all');
  };

  // 통계 요약
  const stats = useMemo(() => {
    const total = tenants.length;
    const active = tenants.filter((t) => t.isActive).length;
    const suspended = total - active;
    const overdue = tenants.filter((t) => t.subscriptionStatus === 'Overdue').length;
    const trial = tenants.filter((t) => t.subscriptionStatus === 'Trial').length;
    return { total, active, suspended, overdue, trial };
  }, [tenants]);

  const activeKpiKey: KpiFilter | null = useMemo(() => {
    if (!hasActiveFilters) return 'all';
    if (industryFilter !== 'all' || searchTerm.trim()) return null;
    if (statusFilter === 'active' && subscriptionFilter === 'all') return 'active';
    if (statusFilter === 'suspended' && subscriptionFilter === 'all') return 'suspended';
    if (statusFilter === 'all' && subscriptionFilter === 'Overdue') return 'overdue';
    if (statusFilter === 'all' && subscriptionFilter === 'Trial') return 'trial';
    return null;
  }, [hasActiveFilters, industryFilter, searchTerm, statusFilter, subscriptionFilter]);

  const handleSelectKpiCard = (key: KpiFilter) => {
    setSearchTerm('');
    setIndustryFilter('all');
    if (key === 'all') {
      setStatusFilter('all');
      setSubscriptionFilter('all');
    } else if (key === 'active') {
      setStatusFilter('active');
      setSubscriptionFilter('all');
    } else if (key === 'suspended') {
      setStatusFilter('suspended');
      setSubscriptionFilter('all');
    } else if (key === 'overdue') {
      setStatusFilter('all');
      setSubscriptionFilter('Overdue');
    } else if (key === 'trial') {
      setStatusFilter('all');
      setSubscriptionFilter('Trial');
    }
  };

  // 1. 대리 접속 (Impersonation)
  const handleImpersonate = async (tenant: AdminTenantSummary) => {
    if (!user) return;
    try {
      startImpersonation(tenant.id, tenant.name, user.email || 'admin', {
        industryType: tenant.industryType,
        publicCode: tenant.publicCode,
        customAddons: tenant.customAddons,
        subscriptionPlan: tenant.subscriptionPlan,
        isActive: tenant.isActive,
      });
      await selectOrganization(tenant.id);
      void logAdminAuditAction({
        adminId: user.email || 'admin',
        action: 'IMPERSONATE_LOGIN',
        targetOrgId: tenant.id,
        targetOrgName: tenant.name,
        details: { industryType: tenant.industryType, publicCode: tenant.publicCode },
      });
      showGlobalToast.info(`'${tenant.name}' 사업장으로 대리 접속합니다.`);
      navigate('/workspace');
    } catch (err) {
      showGlobalToast.error(err, '대리 접속 중 오류가 발생했습니다.');
    }
  };

  // 2. 테넌트 상태 토글 (확인 모달 후 실행)
  const handleToggleStatus = (tenant: AdminTenantSummary) => {
    if (isSampleTenantId(tenant.id)) {
      showGlobalToast.warning('예시(샘플) 데이터는 실제 DB 상태를 변경할 수 없습니다.');
      return;
    }
    const isSuspending = tenant.isActive;
    openConfirmDialog({
      title: isSuspending ? '사업장 일시 정지 확인' : '사업장 정상 활성화 확인',
      message: isSuspending
        ? `'${tenant.name}' (${tenant.publicCode}) 사업장을 즉시 일시 정지하시겠습니까?\n정지 중에는 해당 사업장 사용자의 서비스 이용이 제한됩니다.`
        : `'${tenant.name}' (${tenant.publicCode}) 사업장을 다시 정상 운영 상태로 복구하시겠습니까?`,
      confirmText: isSuspending ? '일시 정지 실행' : '정상 활성화',
      isDestructive: isSuspending,
      onConfirm: async () => {
        try {
          setMutatingTenantId(tenant.id);
          const nextStatus = await toggleTenantStatus(
            tenant.id,
            tenant.isActive,
            user?.email || 'admin',
            tenant.name
          );
          setTenants((prev) =>
            prev.map((t) => (t.id === tenant.id ? { ...t, isActive: nextStatus } : t))
          );
          showGlobalToast.success(
            `'${tenant.name}' 사업장이 ${nextStatus ? '정상 활성화' : '일시 정지'}되었습니다.`
          );
        } catch (err) {
          showGlobalToast.error(err, '사업장 상태 변경에 실패했습니다.');
        } finally {
          setMutatingTenantId(null);
        }
      },
    });
  };

  // 3. 플랜 변경 (확인 모달 후 실행)
  const handlePlanChange = (tenant: AdminTenantSummary, newPlan: SubscriptionPlan) => {
    if (newPlan === tenant.subscriptionPlan) return;
    if (isSampleTenantId(tenant.id)) {
      showGlobalToast.warning('예시(샘플) 데이터는 실제 DB 플랜을 변경할 수 없습니다.');
      return;
    }
    openConfirmDialog({
      title: '구독 플랜 변경 확인',
      message: `'${tenant.name}'의 구독 플랜을 [${tenant.subscriptionPlan}] → [${newPlan}](으)로 변경하시겠습니까?`,
      confirmText: '플랜 변경',
      onConfirm: async () => {
        try {
          setMutatingTenantId(tenant.id);
          await changeSubscriptionPlan(
            tenant.id,
            newPlan,
            user?.email || 'admin',
            tenant.name
          );
          setTenants((prev) =>
            prev.map((t) =>
              t.id === tenant.id ? { ...t, subscriptionPlan: newPlan } : t
            )
          );
          showGlobalToast.success(
            `'${tenant.name}'의 구독 플랜이 ${newPlan}(으)로 변경되었습니다.`
          );
        } catch (err) {
          showGlobalToast.error(err, '플랜 변경에 실패했습니다.');
        } finally {
          setMutatingTenantId(null);
        }
      },
    });
  };

  // 4. 수동 납부 승인 처리
  const handleApprovePayment = async (data: {
    amount: number;
    depositorName: string;
    extendedMonths: number;
    isTaxInvoiceIssued: boolean;
    memo?: string;
  }) => {
    if (!selectedTenantForPayment || !user) return;
    if (isSampleTenantId(selectedTenantForPayment.id)) {
      throw new Error('예시(샘플) 테넌트에는 수동 납부를 승인할 수 없습니다.');
    }

    const res = await approveManualPayment({
      organizationId: selectedTenantForPayment.id,
      orgName: selectedTenantForPayment.name,
      adminId: user.email || 'admin',
      amount: data.amount,
      depositorName: data.depositorName,
      extendedMonths: data.extendedMonths,
      isTaxInvoiceIssued: data.isTaxInvoiceIssued,
      memo: data.memo,
      currentExpiresAt: selectedTenantForPayment.subscriptionExpiresAt,
    });

    setTenants((prev) =>
      prev.map((t) =>
        t.id === selectedTenantForPayment.id
          ? {
              ...t,
              subscriptionExpiresAt: res.newExpiresAt,
              subscriptionStatus: 'Active',
              isActive: true,
              paymentLogs: [res.paymentLog, ...(t.paymentLogs || [])],
            }
          : t
      )
    );

    showGlobalToast.success(
      `'${selectedTenantForPayment.name}' 납부 확인 완료 (+${data.extendedMonths}개월 연장: ~${res.newExpiresAt})`
    );
  };

  // 5. 유료 애드온 저장 핸들러
  const handleSaveAddons = async (organizationId: string, updatedAddons: string[]) => {
    if (!user) return;
    if (isSampleTenantId(organizationId)) {
      throw new Error('예시(샘플) 테넌트의 애드온은 실제 DB에 저장할 수 없습니다.');
    }
    const target = tenants.find((t) => t.id === organizationId);
    const result = await updateTenantAddons(
      organizationId,
      updatedAddons,
      user.id,
      target?.name
    );
    setTenants((prev) =>
      prev.map((t) =>
        t.id === organizationId
          ? {
              ...t,
              customAddons: result.customAddons,
              addonBilling: result.addonBilling,
            }
          : t
      )
    );
    showGlobalToast.success(
      `'${target?.name || organizationId}' 애드온 설정이 저장 및 적용되었습니다.`
    );
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* 상단 헤더 */}
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="flex items-start gap-3">
            <div className="p-3 bg-slate-800 rounded-xl shadow-md border border-slate-700 text-rose-400 shrink-0">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  슈퍼 어드민 테넌트 관제 콘솔
                </h1>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold">
                  최고 관리자 전용
                </span>
                {user?.email && (
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 font-mono">
                    {user.email}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                전수 테넌트 운영 상태, 구독 플랜, 유료 애드온 및 대리 접속을 제어합니다. (대리 접속은 각 행의 &apos;화면 보기&apos;를 사용하세요)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadTenants()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold transition-colors border border-slate-600 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              새로고침
            </button>

            {organizations.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/workspace')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors shadow-sm cursor-pointer"
              >
                <Building2 className="w-4 h-4" />
                소속 사업장
              </button>
            )}

            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/80 text-slate-200 hover:text-rose-200 text-xs font-bold transition-colors border border-slate-700 hover:border-rose-700/60 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              로그아웃
            </button>
          </div>
        </header>

        {/* Fallback / 조회 경고 배너 */}
        {fallbackMeta.isFallback && (
          <div className="rounded-2xl border border-amber-500/40 bg-amber-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-100">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-amber-200">
                  {fallbackMeta.reason === 'empty'
                    ? '실시간 DB에 등록된 사업장이 없어 예시(샘플) 테넌트를 표시 중입니다.'
                    : '실시간 DB 조회에 실패하여 오프라인 예시(샘플) 테넌트를 표시 중입니다.'}
                </p>
                {fallbackMeta.errorMessage && (
                  <p className="text-amber-300/80 mt-0.5 font-mono">{fallbackMeta.errorMessage}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadTenants()}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-100 font-bold shrink-0 cursor-pointer"
            >
              다시 조회
            </button>
          </div>
        )}

        {loadError && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-950/60 p-4 flex items-center justify-between gap-3 text-xs text-rose-100">
            <span className="font-semibold">{loadError}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void loadTenants()}>
              재시도
            </Button>
          </div>
        )}

        {/* 종합 지표 카드 (클릭 시 즉시 필터링) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => handleSelectKpiCard('all')}
            aria-pressed={activeKpiKey === 'all'}
            className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-all cursor-pointer ${
              activeKpiKey === 'all'
                ? 'border-white/70 ring-2 ring-white/30'
                : 'border-slate-700/80 hover:border-slate-500'
            }`}
          >
            <span className="text-xs font-bold text-slate-400 block mb-1">전체 사업장</span>
            <div className="text-2xl font-black text-white tabular-nums">{stats.total}개소</div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectKpiCard('active')}
            aria-pressed={activeKpiKey === 'active'}
            className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-all cursor-pointer ${
              activeKpiKey === 'active'
                ? 'border-emerald-400 ring-2 ring-emerald-500/40'
                : 'border-emerald-500/25 hover:border-emerald-400/60'
            }`}
          >
            <span className="text-xs font-bold text-emerald-400 block mb-1">정상 운영 (Active)</span>
            <div className="text-2xl font-black text-emerald-300 tabular-nums">{stats.active}개소</div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectKpiCard('suspended')}
            aria-pressed={activeKpiKey === 'suspended'}
            className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-all cursor-pointer ${
              activeKpiKey === 'suspended'
                ? 'border-rose-400 ring-2 ring-rose-500/40'
                : 'border-rose-500/25 hover:border-rose-400/60'
            }`}
          >
            <span className="text-xs font-bold text-rose-400 block mb-1">일시 정지 (Suspended)</span>
            <div className="text-2xl font-black text-rose-300 tabular-nums">{stats.suspended}개소</div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectKpiCard('overdue')}
            aria-pressed={activeKpiKey === 'overdue'}
            className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-all cursor-pointer ${
              activeKpiKey === 'overdue'
                ? 'border-amber-400 ring-2 ring-amber-500/40'
                : 'border-amber-500/25 hover:border-amber-400/60'
            }`}
          >
            <span className="text-xs font-bold text-amber-400 block mb-1">구독 만료/연체</span>
            <div className="text-2xl font-black text-amber-300 tabular-nums">{stats.overdue}개소</div>
          </button>

          <button
            type="button"
            onClick={() => handleSelectKpiCard('trial')}
            aria-pressed={activeKpiKey === 'trial'}
            className={`p-4 rounded-2xl bg-slate-800/80 border text-left transition-all col-span-2 sm:col-span-1 cursor-pointer ${
              activeKpiKey === 'trial'
                ? 'border-blue-400 ring-2 ring-blue-500/40'
                : 'border-blue-500/25 hover:border-blue-400/60'
            }`}
          >
            <span className="text-xs font-bold text-blue-400 block mb-1">무료 체험 중</span>
            <div className="text-2xl font-black text-blue-300 tabular-nums">{stats.trial}개소</div>
          </button>
        </div>

        {/* 검색 및 필터 바 */}
        <div className="p-4 rounded-2xl bg-slate-800/70 border border-slate-700/70 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex-1 min-w-0">
            <Input
              type="text"
              inputSize="md"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClear={() => setSearchTerm('')}
              leftIcon={<Search className="w-4 h-4 text-slate-400" />}
              placeholder="사업장 상호명, 대표자 이메일, 공개코드 검색..."
              className="bg-slate-900 border-slate-600 text-slate-100 placeholder-slate-400 focus:border-blue-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="업종 필터"
              value={industryFilter}
              onChange={(e) => setIndustryFilter(e.target.value)}
              className="min-h-[44px] px-3 py-2 bg-slate-900 border border-slate-600 rounded-xl text-xs font-semibold text-slate-200 focus:outline-none focus:border-blue-400"
            >
              <option value="all">전체 업종 ({availableIndustries.length})</option>
              {availableIndustries.map((ind) => (
                <option key={ind} value={ind}>
                  {ind}
                </option>
              ))}
            </select>

            <select
              aria-label="운영 상태 필터"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-[44px] px-3 py-2 bg-slate-900 border border-slate-600 rounded-xl text-xs font-semibold text-slate-200 focus:outline-none focus:border-blue-400"
            >
              <option value="all">운영 상태 전체</option>
              <option value="active">정상 운영 (Active)</option>
              <option value="suspended">일시 정지 (Suspended)</option>
            </select>

            <select
              aria-label="구독 상태 필터"
              value={subscriptionFilter}
              onChange={(e) => setSubscriptionFilter(e.target.value)}
              className="min-h-[44px] px-3 py-2 bg-slate-900 border border-slate-600 rounded-xl text-xs font-semibold text-slate-200 focus:outline-none focus:border-blue-400"
            >
              <option value="all">구독 상태 전체</option>
              <option value="Active">정상 구독</option>
              <option value="Overdue">만료/연체</option>
              <option value="Trial">체험중</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 min-h-[44px] px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-bold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                초기화
              </button>
            )}
          </div>
        </div>

        {/* 테넌트 목록 (로딩 스켈레톤 / 빈 상태 / 모바일 카드 + 데스크탑 테이블) */}
        {loading ? (
          <div className="bg-white rounded-2xl p-4">
            <PageListSkeleton rows={5} message="테넌트 목록" />
          </div>
        ) : filteredTenants.length === 0 ? (
          <div className="bg-slate-800/50 rounded-2xl border border-slate-700/80 p-10 text-center space-y-3">
            <p className="text-sm font-bold text-slate-200">
              검색 조건에 일치하는 테넌트가 없습니다.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                필터 초기화
              </button>
            )}
          </div>
        ) : (
          <>
            {/* 모바일 / 태블릿 카드 뷰 (< lg) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 lg:hidden">
              {filteredTenants.map((tenant) => {
                const isBusy = mutatingTenantId === tenant.id;
                return (
                  <div
                    key={tenant.id}
                    className="rounded-2xl bg-slate-800/70 border border-slate-700/80 p-4 space-y-3.5 shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-bold text-white text-base truncate">{tenant.name}</h2>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[11px] font-mono text-slate-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-700">
                            {tenant.publicCode}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-700 text-slate-200">
                            {tenant.industryLabel}
                          </span>
                        </div>
                      </div>
                      {tenant.isActive ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold shrink-0">
                          <CheckCircle2 className="w-3 h-3" />
                          정상
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-bold shrink-0">
                          <XCircle className="w-3 h-3" />
                          정지됨
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-900/60 rounded-xl p-3 border border-slate-700/60">
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-400 block">대표자</span>
                        <span className="text-slate-200 block truncate">{tenant.ownerEmail}</span>
                        <span className="text-[11px] text-slate-400 tabular-nums">{tenant.ownerPhone}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">직원 / 고객</span>
                        <span className="font-bold text-slate-200 tabular-nums">
                          {tenant.staffCount}명 / {tenant.customerCount}명
                        </span>
                        <span className="block text-[11px] text-slate-400 tabular-nums">
                          만료: {tenant.subscriptionExpiresAt || '없음'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <select
                        aria-label={`${tenant.name} 구독 플랜`}
                        disabled={isBusy}
                        value={tenant.subscriptionPlan}
                        onChange={(e) =>
                          handlePlanChange(tenant, e.target.value as SubscriptionPlan)
                        }
                        className="flex-1 min-h-[44px] bg-slate-900 border border-slate-600 rounded-xl px-3 py-2 text-xs font-bold text-slate-100 focus:outline-none focus:border-blue-400"
                      >
                        <option value="Basic">Basic</option>
                        <option value="Pro">Pro</option>
                        <option value="Enterprise">Enterprise</option>
                        <option value="Free Trial">Free Trial</option>
                      </select>

                      {tenant.subscriptionStatus === 'Active' && (
                        <span className="text-xs px-2.5 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 font-bold">
                          구독 정상
                        </span>
                      )}
                      {tenant.subscriptionStatus === 'Overdue' && (
                        <span className="text-xs px-2.5 py-2 rounded-xl bg-rose-500/20 text-rose-300 font-bold">
                          만료/연체
                        </span>
                      )}
                      {tenant.subscriptionStatus === 'Trial' && (
                        <span className="text-xs px-2.5 py-2 rounded-xl bg-blue-500/20 text-blue-300 font-bold">
                          체험중
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleImpersonate(tenant)}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white border border-slate-500 text-xs font-bold cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        화면 보기
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTenantForAddon(tenant);
                          setIsAddonModalOpen(true);
                        }}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600/25 hover:bg-blue-600/40 text-blue-100 border border-blue-400/50 text-xs font-bold cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-blue-300" />
                        애드온
                        {tenant.customAddons && tenant.customAddons.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-blue-500/40 text-white text-[10px] tabular-nums">
                            {tenant.customAddons.length}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTenantForPayment(tenant);
                          setIsPaymentModalOpen(true);
                        }}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 text-emerald-100 border border-emerald-400/50 text-xs font-bold cursor-pointer"
                      >
                        <CreditCard className="w-3.5 h-3.5 text-emerald-300" />
                        납부 확인
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(tenant)}
                        className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-50 ${
                          tenant.isActive
                            ? 'bg-rose-600/20 hover:bg-rose-600/35 text-rose-200 border-rose-500/50'
                            : 'bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-200 border-emerald-500/50'
                        }`}
                      >
                        {tenant.isActive ? '일시 정지' : '정상 복구'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 데스크탑 테이블 뷰 (>= lg) */}
            <div className="hidden lg:block bg-slate-800/50 rounded-2xl border border-slate-700/80 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <div className="w-full min-w-[960px] text-left text-xs text-slate-200 divide-y divide-slate-700/80" role="table">
                  <div
                    className="grid grid-cols-[1.6fr_0.9fr_1.4fr_1fr_1.2fr_0.7fr_1.8fr] bg-slate-800 text-slate-300 uppercase text-[11px] font-bold tracking-wider"
                    role="row"
                  >
                    <div className="px-4 py-3.5" role="columnheader">사업장 / 공개코드</div>
                    <div className="px-3 py-3.5" role="columnheader">업종 프리셋</div>
                    <div className="px-3 py-3.5" role="columnheader">대표자 / 연락처</div>
                    <div className="px-3 py-3.5 text-center" role="columnheader">규모 (직원/고객)</div>
                    <div className="px-3 py-3.5" role="columnheader">구독 플랜 & 만료일</div>
                    <div className="px-3 py-3.5 text-center" role="columnheader">상태</div>
                    <div className="px-4 py-3.5 text-right" role="columnheader">관리 제어</div>
                  </div>
                  <div className="divide-y divide-slate-700/60 font-medium">
                    {filteredTenants.map((tenant) => {
                      const isBusy = mutatingTenantId === tenant.id;
                      return (
                        <div
                          key={tenant.id}
                          className="grid grid-cols-[1.6fr_0.9fr_1.4fr_1fr_1.2fr_0.7fr_1.8fr] items-center hover:bg-slate-800/70 transition-colors"
                          role="row"
                        >
                          <div className="px-4 py-3.5" role="cell">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-slate-700/70 text-slate-200 border border-slate-600 flex items-center justify-center shrink-0">
                                <Building2 className="w-4 h-4" />
                              </div>
                              <div>
                                <div className="font-bold text-white text-sm">
                                  {tenant.name}
                                </div>
                                <span className="text-[11px] text-slate-400 font-mono">
                                  코드: {tenant.publicCode}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="px-3 py-3.5" role="cell">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-700 text-slate-100 text-[11px] font-semibold border border-slate-600">
                              {tenant.industryLabel}
                            </span>
                          </div>

                          <div className="px-3 py-3.5 min-w-0" role="cell">
                            <div className="text-slate-100 truncate">{tenant.ownerEmail}</div>
                            <div className="text-[11px] text-slate-400 tabular-nums">{tenant.ownerPhone}</div>
                          </div>

                          <div className="px-3 py-3.5 text-center tabular-nums" role="cell">
                            <div className="inline-flex items-center gap-2 text-xs">
                              <span
                                title="등록 직원 수"
                                className="inline-flex items-center gap-1 text-slate-200"
                              >
                                <Users className="w-3.5 h-3.5 text-slate-400" />
                                {tenant.staffCount}명
                              </span>
                              <span className="text-slate-600">/</span>
                              <span
                                title="등록 고객/원생 수"
                                className="inline-flex items-center gap-1 text-slate-300 font-semibold"
                              >
                                <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                                {tenant.customerCount}명
                              </span>
                            </div>
                          </div>

                          <div className="px-3 py-3.5" role="cell">
                            <div className="flex items-center gap-1.5 mb-1">
                              <select
                                aria-label={`${tenant.name} 구독 플랜`}
                                disabled={isBusy}
                                value={tenant.subscriptionPlan}
                                onChange={(e) =>
                                  handlePlanChange(tenant, e.target.value as SubscriptionPlan)
                                }
                                className="bg-slate-900 border border-slate-600 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-100 focus:outline-none focus:border-blue-400 cursor-pointer"
                              >
                                <option value="Basic">Basic</option>
                                <option value="Pro">Pro</option>
                                <option value="Enterprise">Enterprise</option>
                                <option value="Free Trial">Free Trial</option>
                              </select>

                              {tenant.subscriptionStatus === 'Active' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                                  정상
                                </span>
                              )}
                              {tenant.subscriptionStatus === 'Overdue' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                                  만료/연체
                                </span>
                              )}
                              {tenant.subscriptionStatus === 'Trial' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">
                                  체험중
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 flex items-center gap-1 tabular-nums">
                              <Calendar className="w-3 h-3 text-slate-500" />
                              <span>만료: {tenant.subscriptionExpiresAt || '기한 없음'}</span>
                            </div>
                          </div>

                          <div className="px-3 py-3.5 text-center" role="cell">
                            {tenant.isActive ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold">
                                <CheckCircle2 className="w-3 h-3" />
                                정상
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-bold">
                                <XCircle className="w-3 h-3" />
                                정지됨
                              </span>
                            )}
                          </div>

                          <div className="px-4 py-3.5 text-right" role="cell">
                            <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => handleImpersonate(tenant)}
                                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-700/80 hover:bg-slate-600 text-slate-100 border border-slate-500 text-[11px] font-bold transition-colors cursor-pointer"
                                title="해당 사업장 관리자 화면으로 즉시 전환하여 문제를 점검합니다"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                화면 보기
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTenantForAddon(tenant);
                                  setIsAddonModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/35 text-blue-200 border border-blue-400/50 text-[11px] font-bold transition-colors cursor-pointer"
                                title="테넌트별 유료 Capability 애드온을 추가하거나 삭제합니다"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-blue-300" />
                                애드온 관리
                                {tenant.customAddons && tenant.customAddons.length > 0 && (
                                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-blue-500/40 text-white text-[10px] tabular-nums">
                                    {tenant.customAddons.length}
                                  </span>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTenantForPayment(tenant);
                                  setIsPaymentModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-200 border border-emerald-500/40 text-[11px] font-bold transition-colors cursor-pointer"
                                title="계좌이체 입금을 확인하고 서비스 이용 기간을 연장합니다"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                납부 확인
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleStatus(tenant)}
                                className={`inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors border cursor-pointer disabled:opacity-50 ${
                                  tenant.isActive
                                    ? 'bg-rose-600/15 hover:bg-rose-600/30 text-rose-200 border-rose-500/40'
                                    : 'bg-emerald-600/15 hover:bg-emerald-600/30 text-emerald-200 border-emerald-500/40'
                                }`}
                                title={
                                  tenant.isActive
                                    ? '사업장을 즉시 일시 정지 처리합니다'
                                    : '사업장 이용을 다시 정상 활성화합니다'
                                }
                              >
                                {tenant.isActive ? '정지' : '복구'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 수동 납부 확인 모달 */}
      <ManualPaymentModal
        tenant={selectedTenantForPayment}
        isOpen={isPaymentModalOpen}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setSelectedTenantForPayment(null);
        }}
        onApprove={handleApprovePayment}
      />

      {/* 유료 애드온 관리 모달 */}
      <TenantAddonManagerModal
        tenant={selectedTenantForAddon}
        isOpen={isAddonModalOpen}
        onClose={() => {
          setIsAddonModalOpen(false);
          setSelectedTenantForAddon(null);
        }}
        onSave={handleSaveAddons}
      />
    </div>
  );
};

export default SuperAdminTenantsPage;
