import { getCoreClient, type Organization } from '@/lib/supabase';
import type { Json } from '@/lib/supabase/database.types';
import { getIndustryPreset } from '@/app/presets/presetRegistry';
import { logAdminAuditAction } from './adminAuditLogService';
import { evictTenantMemoryCache } from '@/core/query/tenantQueryKeys';
import {
  calculateAddonBilling,
  type AddonBillingInfo,
} from './tenantAddonEngine';
import { toBusinessDateString } from '@/shared/utils/localDate';

export interface TenantPaymentLog {
  id: string;
  amount: number;
  depositorName: string;
  extendedMonths: number;
  previousExpiresAt: string | null;
  newExpiresAt: string;
  isTaxInvoiceIssued: boolean;
  memo?: string;
  approvedAt: string;
  approvedByAdminId: string;
}

export type SubscriptionPlan = 'Basic' | 'Pro' | 'Enterprise' | 'Free Trial';
export type SubscriptionStatus = 'Active' | 'Overdue' | 'Trial';

export interface AdminTenantSummary {
  id: string;
  name: string;
  industryType: string;
  industryLabel: string;
  publicCode: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  ownerEmail: string;
  ownerPhone: string;
  staffCount: number;
  customerCount: number;
  subscriptionPlan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt: string | null;
  paymentLogs: TenantPaymentLog[];
  customAddons: string[];
  addonBilling: AddonBillingInfo;
}

export interface AdminTenantsFetchResult {
  tenants: AdminTenantSummary[];
  isFallback: boolean;
  reason?: 'error' | 'empty';
  errorMessage?: string;
}

interface RawAdminOrgRow {
  id: string;
  name?: string | null;
  industry_type?: string | null;
  slug?: string | null;
  settings?: unknown;
  is_active?: boolean | null;
  public_code?: string | null;
  active_capabilities?: string[] | null;
  created_at?: string | null;
  updated_at?: string | null;
  staff_count?: number | null;
  customer_count?: number | null;
}

/** 예시(Fallback) 샘플 테넌트 ID 여부를 판별합니다. */
export function isSampleTenantId(organizationId: string): boolean {
  return organizationId.startsWith('org_') && organizationId.endsWith('_sample');
}

function assertTenantWritable(organizationId: string): void {
  if (isSampleTenantId(organizationId)) {
    throw new Error('예시(샘플) 테넌트 데이터는 실제 DB에 저장할 수 없습니다.');
  }
}

export function isRpcUnavailableError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  const code = (error.code || '').toUpperCase();
  const msg = (error.message || '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

/**
 * PostgREST .update() 또는 RPC 반환값에서 오류 및 실제 영향 행 존재 여부를 검증합니다.
 */
export function assertMutationSucceeded(
  error: { message?: string; code?: string } | null,
  affectedRow: unknown,
  actionLabel: string
): void {
  if (error) {
    throw new Error(
      `${actionLabel} 실패: ${error.message || error.code || '권한 또는 네트워크 오류'}`
    );
  }
  if (!affectedRow) {
    throw new Error(
      `${actionLabel}이(가) DB에 반영되지 않았습니다. (RLS 접근 권한 또는 대상 사업장을 확인해 주세요.)`
    );
  }
}

/**
 * 만료일 연장 계산 순수 함수
 */
export function calculateNewExpiryDate(
  currentExpiry: string | null | undefined,
  extendMonths: number,
  baseDate: Date = new Date()
): string {
  let targetDate: Date;

  if (currentExpiry) {
    const parsed = new Date(currentExpiry);
    if (!isNaN(parsed.getTime()) && parsed.getTime() > baseDate.getTime()) {
      targetDate = new Date(parsed);
    } else {
      targetDate = new Date(baseDate);
    }
  } else {
    targetDate = new Date(baseDate);
  }

  targetDate.setMonth(targetDate.getMonth() + extendMonths);
  return toBusinessDateString(targetDate);
}

/**
 * 구독 상태 판별 순수 함수
 */
export function determineSubscriptionStatus(
  plan: SubscriptionPlan,
  expiryDate: string | null | undefined,
  now: Date = new Date()
): SubscriptionStatus {
  if (plan === 'Free Trial') {
    if (!expiryDate) return 'Trial';
    const parsed = new Date(expiryDate);
    if (!isNaN(parsed.getTime()) && parsed.getTime() < now.getTime()) {
      return 'Overdue';
    }
    return 'Trial';
  }

  if (!expiryDate) return 'Active';

  const parsed = new Date(expiryDate);
  if (!isNaN(parsed.getTime()) && parsed.getTime() < now.getTime()) {
    return 'Overdue';
  }

  return 'Active';
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function mapOrgRowToAdminSummary(
  org: RawAdminOrgRow,
  staffCountMap?: Record<string, number>,
  customerCountMap?: Record<string, number>
): AdminTenantSummary {
  const settings = asRecord(org.settings);
  const industryType = org.industry_type || 'general_academy';
  const preset = getIndustryPreset(industryType);
  const plan = ((settings.subscription_plan as SubscriptionPlan | undefined) || 'Pro');
  const expiresAt = typeof settings.subscription_expires_at === 'string'
    ? settings.subscription_expires_at
    : null;
  const paymentLogs = Array.isArray(settings.payment_logs)
    ? (settings.payment_logs as TenantPaymentLog[])
    : [];
  const customAddons = Array.isArray(settings.custom_addons)
    ? settings.custom_addons.filter((v): v is string => typeof v === 'string')
    : [];
  const rawBilling = settings.addon_billing as AddonBillingInfo | undefined;
  const addonBilling: AddonBillingInfo = rawBilling || calculateAddonBilling(plan, customAddons);

  const staffFromSettings = typeof settings.staff_count === 'number' ? settings.staff_count : 1;
  const customerFromSettings = typeof settings.customer_count === 'number' ? settings.customer_count : 0;

  return {
    id: org.id,
    name: org.name || '미설정 사업장',
    industryType,
    industryLabel: preset?.name || industryType || '일반 사업장',
    publicCode: org.public_code || org.id.substring(0, 8),
    isActive: org.is_active !== false,
    createdAt: org.created_at || new Date().toISOString(),
    updatedAt: org.updated_at || org.created_at || new Date().toISOString(),
    ownerEmail:
      (typeof settings.owner_email === 'string' && settings.owner_email) ||
      (typeof settings.director_email === 'string' && settings.director_email) ||
      'owner@tenant.io',
    ownerPhone:
      (typeof settings.business_phone === 'string' && settings.business_phone) ||
      (typeof settings.phone === 'string' && settings.phone) ||
      '010-0000-0000',
    staffCount: org.staff_count ?? staffCountMap?.[org.id] ?? staffFromSettings,
    customerCount: org.customer_count ?? customerCountMap?.[org.id] ?? customerFromSettings,
    subscriptionPlan: plan,
    subscriptionStatus: determineSubscriptionStatus(plan, expiresAt),
    subscriptionExpiresAt: expiresAt,
    paymentLogs,
    customAddons,
    addonBilling,
  };
}

/**
 * 사업장 전수 목록과 조회 출처(실제 DB vs Fallback)를 함께 조회합니다.
 */
export async function fetchAdminTenantsWithMeta(): Promise<AdminTenantsFetchResult> {
  try {
    const client = getCoreClient();

    // 1. 보안 Super-Admin RPC 우선 호출 (비소속 테넌트 및 정확한 직원/고객 수 포함)
    const { data: rpcData, error: rpcError } = await client.rpc('admin_list_tenants');
    if (!rpcError && Array.isArray(rpcData)) {
      if (rpcData.length === 0) {
        return {
          tenants: getFallbackAdminTenants(),
          isFallback: true,
          reason: 'empty',
        };
      }
      const mapped = (rpcData as unknown as RawAdminOrgRow[]).map((row) =>
        mapOrgRowToAdminSummary(row)
      );
      return { tenants: mapped, isFallback: false };
    }

    // RPC가 미배포(PGRST202/42883)인 경우에만 기존 직접 테이블 조회 경로 시도
    if (rpcError && !isRpcUnavailableError(rpcError)) {
      return {
        tenants: getFallbackAdminTenants(),
        isFallback: true,
        reason: 'error',
        errorMessage: rpcError.message,
      };
    }

    const { data: orgs, error } = await client
      .from('organizations')
      .select('id, name, industry_type, slug, settings, is_active, public_code, created_at, updated_at')
      .order('created_at', { ascending: false });

    if (error) {
      return {
        tenants: getFallbackAdminTenants(),
        isFallback: true,
        reason: 'error',
        errorMessage: error.message,
      };
    }

    if (!orgs || orgs.length === 0) {
      return {
        tenants: getFallbackAdminTenants(),
        isFallback: true,
        reason: 'empty',
      };
    }

    const staffCountMap: Record<string, number> = {};
    const customerCountMap: Record<string, number> = {};

    try {
      const { data: staffData } = await client.from('staff').select('organization_id');
      if (staffData) {
        for (const s of staffData) {
          if (s.organization_id) {
            staffCountMap[s.organization_id] = (staffCountMap[s.organization_id] || 0) + 1;
          }
        }
      }
    } catch {
      // soft-fail
    }

    try {
      const { data: customerData } = await client.from('customers').select('organization_id');
      if (customerData) {
        for (const c of customerData) {
          if (c.organization_id) {
            customerCountMap[c.organization_id] = (customerCountMap[c.organization_id] || 0) + 1;
          }
        }
      }
    } catch {
      // soft-fail
    }

    const tenantsList = (orgs as unknown as RawAdminOrgRow[]).map((org) =>
      mapOrgRowToAdminSummary(org, staffCountMap, customerCountMap)
    );

    return {
      tenants: tenantsList,
      isFallback: false,
    };
  } catch (err) {
    console.warn('fetchAdminTenants error, returning fallback:', err);
    return {
      tenants: getFallbackAdminTenants(),
      isFallback: true,
      reason: 'error',
      errorMessage: err instanceof Error ? err.message : '알 수 없는 조회 오류',
    };
  }
}

/**
 * 사업장 전수 목록 및 종합 운영 메타데이터를 조회합니다.
 */
export async function fetchAdminTenants(): Promise<AdminTenantSummary[]> {
  const result = await fetchAdminTenantsWithMeta();
  return result.tenants;
}

/**
 * 대리 접속(Impersonation) 대상 사업장의 최신 메타를 조회합니다.
 */
export async function fetchAdminOrganizationForImpersonation(
  organizationId: string
): Promise<Organization | null> {
  if (!organizationId || isSampleTenantId(organizationId)) return null;

  try {
    const client = getCoreClient();
    const { data: rpcData, error: rpcError } = await client.rpc(
      'admin_get_tenant_for_impersonation',
      { p_organization_id: organizationId }
    );
    if (!rpcError && rpcData && typeof rpcData === 'object' && !Array.isArray(rpcData)) {
      return rpcData as unknown as Organization;
    }

    if (rpcError && !isRpcUnavailableError(rpcError)) {
      return null;
    }

    const { data: org, error } = await client
      .from('organizations')
      .select('*')
      .eq('id', organizationId)
      .maybeSingle();

    if (error || !org) return null;
    return org as unknown as Organization;
  } catch {
    return null;
  }
}

/**
 * 테넌트 상태(Active / Suspend) 토글 (RPC 우선 + 영향 행 검증)
 */
export async function toggleTenantStatus(
  organizationId: string,
  currentStatus: boolean,
  adminId: string,
  orgName?: string
): Promise<boolean> {
  assertTenantWritable(organizationId);
  const nextStatus = !currentStatus;
  const client = getCoreClient();

  const { data: rpcData, error: rpcError } = await client.rpc(
    'admin_toggle_tenant_status',
    {
      p_organization_id: organizationId,
      p_is_active: nextStatus,
    }
  );

  if (rpcError && isRpcUnavailableError(rpcError)) {
    const { data: updatedRow, error: updateError } = await client
      .from('organizations')
      .update({ is_active: nextStatus })
      .eq('id', organizationId)
      .select('id')
      .maybeSingle();

    assertMutationSucceeded(updateError, updatedRow, '사업장 상태 변경');
  } else {
    assertMutationSucceeded(rpcError, rpcData, '사업장 상태 변경');
  }

  await logAdminAuditAction({
    adminId,
    action: nextStatus ? 'ACTIVATE_TENANT' : 'SUSPEND_TENANT',
    targetOrgId: organizationId,
    targetOrgName: orgName,
    details: { previousStatus: currentStatus, nextStatus },
  });

  return nextStatus;
}

export interface ApprovePaymentParams {
  organizationId: string;
  orgName: string;
  adminId: string;
  amount: number;
  depositorName: string;
  extendedMonths: number;
  isTaxInvoiceIssued: boolean;
  memo?: string;
  currentExpiresAt?: string | null;
}

/**
 * 수동 계좌이체 납부 확인 및 이용기간 연장 승인 (RPC 우선 + 영향 행 검증)
 */
export async function approveManualPayment(
  params: ApprovePaymentParams
): Promise<{ newExpiresAt: string; paymentLog: TenantPaymentLog }> {
  assertTenantWritable(params.organizationId);
  const newExpiresAt = calculateNewExpiryDate(params.currentExpiresAt, params.extendedMonths);

  const paymentLog: TenantPaymentLog = {
    id: `pay_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    amount: params.amount,
    depositorName: params.depositorName,
    extendedMonths: params.extendedMonths,
    previousExpiresAt: params.currentExpiresAt || null,
    newExpiresAt,
    isTaxInvoiceIssued: params.isTaxInvoiceIssued,
    memo: params.memo,
    approvedAt: new Date().toISOString(),
    approvedByAdminId: params.adminId,
  };

  const client = getCoreClient();
  const { data: rpcData, error: rpcError } = await client.rpc(
    'admin_update_tenant_subscription',
    {
      p_organization_id: params.organizationId,
      p_expires_at: newExpiresAt,
      p_status: 'Active',
      p_payment_log: paymentLog as unknown as Json,
      p_activate: true,
    }
  );

  if (rpcError && isRpcUnavailableError(rpcError)) {
    const { data: org, error: selectError } = await client
      .from('organizations')
      .select('settings')
      .eq('id', params.organizationId)
      .single();

    if (selectError) {
      throw new Error(`사업장 설정 조회 실패: ${selectError.message}`);
    }

    const existingSettings = asRecord((org as unknown as { settings?: unknown } | null)?.settings);
    const prevLogs: TenantPaymentLog[] = Array.isArray(existingSettings.payment_logs)
      ? (existingSettings.payment_logs as TenantPaymentLog[])
      : [];

    const nextSettings = {
      ...existingSettings,
      subscription_expires_at: newExpiresAt,
      subscription_status: 'Active',
      payment_logs: [paymentLog, ...prevLogs],
    };

    const { data: updatedRow, error: updateError } = await client
      .from('organizations')
      .update({
        settings: nextSettings as unknown as Json,
        is_active: true,
      })
      .eq('id', params.organizationId)
      .select('id')
      .maybeSingle();

    assertMutationSucceeded(updateError, updatedRow, '수동 납부 승인');
  } else {
    assertMutationSucceeded(rpcError, rpcData, '수동 납부 승인');
  }

  await logAdminAuditAction({
    adminId: params.adminId,
    action: 'APPROVE_MANUAL_PAYMENT',
    targetOrgId: params.organizationId,
    targetOrgName: params.orgName,
    details: {
      amount: params.amount,
      depositorName: params.depositorName,
      extendedMonths: params.extendedMonths,
      newExpiresAt,
      isTaxInvoiceIssued: params.isTaxInvoiceIssued,
    },
  });

  return { newExpiresAt, paymentLog };
}

/**
 * 테넌트 플랜 변경 (RPC 우선 + 영향 행 검증)
 */
export async function changeSubscriptionPlan(
  organizationId: string,
  newPlan: SubscriptionPlan,
  adminId: string,
  orgName?: string
): Promise<void> {
  assertTenantWritable(organizationId);
  const client = getCoreClient();

  const { data: rpcData, error: rpcError } = await client.rpc(
    'admin_update_tenant_subscription',
    {
      p_organization_id: organizationId,
      p_plan: newPlan,
    }
  );

  if (rpcError && isRpcUnavailableError(rpcError)) {
    const { data: org, error: selectError } = await client
      .from('organizations')
      .select('settings')
      .eq('id', organizationId)
      .single();

    if (selectError) {
      throw new Error(`사업장 플랜 조회 실패: ${selectError.message}`);
    }

    const existingSettings = asRecord((org as unknown as { settings?: unknown } | null)?.settings);
    const nextSettings = {
      ...existingSettings,
      subscription_plan: newPlan,
    };

    const { data: updatedRow, error: updateError } = await client
      .from('organizations')
      .update({ settings: nextSettings as unknown as Json })
      .eq('id', organizationId)
      .select('id')
      .maybeSingle();

    assertMutationSucceeded(updateError, updatedRow, '구독 플랜 변경');
  } else {
    assertMutationSucceeded(rpcError, rpcData, '구독 플랜 변경');
  }

  await logAdminAuditAction({
    adminId,
    action: 'CHANGE_SUBSCRIPTION_PLAN',
    targetOrgId: organizationId,
    targetOrgName: orgName,
    details: { newPlan },
  });
}

/**
 * 테넌트 커스텀 애드온 업데이트 및 월 청구 요금 자동 산출 (RPC 우선 + 영향 행 검증)
 */
export async function updateTenantAddons(
  organizationId: string,
  customAddons: string[],
  adminId: string,
  orgName?: string
): Promise<{ customAddons: string[]; addonBilling: AddonBillingInfo }> {
  assertTenantWritable(organizationId);
  const client = getCoreClient();

  let plan: SubscriptionPlan = 'Pro';
  let previousAddons: string[] = [];

  const { data: org, error: selectError } = await client
    .from('organizations')
    .select('settings')
    .eq('id', organizationId)
    .single();

  if (!selectError && org) {
    const existingSettings = asRecord((org as unknown as { settings?: unknown } | null)?.settings);
    plan = (existingSettings.subscription_plan as SubscriptionPlan) || 'Pro';
    previousAddons = Array.isArray(existingSettings.custom_addons)
      ? existingSettings.custom_addons.filter((v): v is string => typeof v === 'string')
      : [];
  } else if (selectError && !isRpcUnavailableError(selectError)) {
    // RPC가 있는 경우 settings 조회 실패 시에도 RPC 자체에서 FOR UPDATE 로 기존 settings를 읽음
  }

  const addonBilling = calculateAddonBilling(plan, customAddons);

  const { data: rpcData, error: rpcError } = await client.rpc(
    'admin_update_tenant_addons',
    {
      p_organization_id: organizationId,
      p_custom_addons: customAddons as unknown as Json,
      p_addon_billing: addonBilling as unknown as Json,
    }
  );

  let finalBilling = addonBilling;

  if (rpcError && isRpcUnavailableError(rpcError)) {
    if (selectError) {
      throw new Error(`사업장 애드온 설정 조회 실패: ${selectError.message}`);
    }
    const existingSettings = asRecord((org as unknown as { settings?: unknown } | null)?.settings);
    const nextSettings = {
      ...existingSettings,
      custom_addons: customAddons,
      addon_billing: addonBilling,
    };

    const { data: updatedRow, error: updateError } = await client
      .from('organizations')
      .update({ settings: nextSettings as unknown as Json })
      .eq('id', organizationId)
      .select('id')
      .maybeSingle();

    assertMutationSucceeded(updateError, updatedRow, '유료 애드온 저장');
  } else {
    assertMutationSucceeded(rpcError, rpcData, '유료 애드온 저장');
    const rpcSettings = asRecord(asRecord(rpcData).settings);
    if (rpcSettings.addon_billing && typeof rpcSettings.addon_billing === 'object') {
      finalBilling = rpcSettings.addon_billing as AddonBillingInfo;
    }
  }

  evictTenantMemoryCache();

  await logAdminAuditAction({
    adminId,
    action: 'UPDATE_TENANT_ADDONS',
    targetOrgId: organizationId,
    targetOrgName: orgName,
    details: {
      previousAddons,
      newAddons: customAddons,
      addonBilling: finalBilling,
    },
  });

  return { customAddons, addonBilling: finalBilling };
}

function getFallbackAdminTenants(): AdminTenantSummary[] {
  return [
    {
      id: 'org_piano_sample',
      name: '쇼팽 음악학원',
      industryType: 'piano',
      industryLabel: '피아노·음악학원',
      publicCode: 'CHOPIN01',
      isActive: true,
      createdAt: '2026-01-15T09:00:00Z',
      updatedAt: '2026-10-17T14:30:00Z',
      ownerEmail: 'director@chopin.edu',
      ownerPhone: '010-1234-5678',
      staffCount: 4,
      customerCount: 68,
      subscriptionPlan: 'Pro',
      subscriptionStatus: 'Active',
      subscriptionExpiresAt: '2026-12-31',
      paymentLogs: [
        {
          id: 'pay_init_1',
          amount: 300000,
          depositorName: '김쇼팽',
          extendedMonths: 12,
          previousExpiresAt: null,
          newExpiresAt: '2026-12-31',
          isTaxInvoiceIssued: true,
          memo: '연간 구독료 일괄 입금',
          approvedAt: '2026-01-15T09:10:00Z',
          approvedByAdminId: 'super_admin_sys',
        },
      ],
      customAddons: ['approval_workflow'],
      addonBilling: calculateAddonBilling('Pro', ['approval_workflow']),
    },
    {
      id: 'org_mfg_sample',
      name: '(주)대성 정밀가공',
      industryType: 'manufacturing_light',
      industryLabel: '제조·가공업 (공정/BOM/품질)',
      publicCode: 'DS-PREC01',
      isActive: true,
      createdAt: '2026-03-01T10:00:00Z',
      updatedAt: '2026-10-16T18:20:00Z',
      ownerEmail: 'ceo@daesung.co.kr',
      ownerPhone: '010-9876-5432',
      staffCount: 12,
      customerCount: 24,
      subscriptionPlan: 'Enterprise',
      subscriptionStatus: 'Active',
      subscriptionExpiresAt: '2027-02-28',
      paymentLogs: [],
      customAddons: ['patent_ip_asset', 'resources'],
      addonBilling: calculateAddonBilling('Enterprise', ['patent_ip_asset', 'resources']),
    },
    {
      id: 'org_pilates_sample',
      name: '라움 필라테스 본점',
      industryType: 'pilates',
      industryLabel: '필라테스·요가 스튜디오',
      publicCode: 'RAUM001',
      isActive: false,
      createdAt: '2025-11-20T11:00:00Z',
      updatedAt: '2026-09-10T12:00:00Z',
      ownerEmail: 'master@raum.kr',
      ownerPhone: '010-5555-4444',
      staffCount: 3,
      customerCount: 110,
      subscriptionPlan: 'Pro',
      subscriptionStatus: 'Overdue',
      subscriptionExpiresAt: '2026-08-31',
      paymentLogs: [],
      customAddons: [],
      addonBilling: calculateAddonBilling('Pro', []),
    },
    {
      id: 'org_boxing_sample',
      name: '골든 복싱 클럽',
      industryType: 'boxing_club',
      industryLabel: '복싱·격투기 도장',
      publicCode: 'GOLDEN99',
      isActive: true,
      createdAt: '2026-09-01T14:00:00Z',
      updatedAt: '2026-10-17T11:00:00Z',
      ownerEmail: 'coach@goldenboxing.com',
      ownerPhone: '010-3333-2222',
      staffCount: 2,
      customerCount: 45,
      subscriptionPlan: 'Free Trial',
      subscriptionStatus: 'Trial',
      subscriptionExpiresAt: '2026-10-25',
      paymentLogs: [],
      customAddons: [],
      addonBilling: calculateAddonBilling('Free Trial', []),
    },
  ];
}
