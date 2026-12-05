import { getCoreClient, type Organization } from '@/lib/supabase';
import type { Json } from '@/lib/supabase/database.types';

function isSampleOrgId(organizationId: string): boolean {
  return organizationId.startsWith('org_') && organizationId.endsWith('_sample');
}

/**
 * 최고 관리자 테넌트 대리 접속(Impersonation / Ghost Login) 코디네이터
 */

const IMPERSONATION_KEY = 'moa_impersonation_active';
const IMPERSONATION_ORG_NAME_KEY = 'moa_impersonation_org_name';
const IMPERSONATION_ORG_ID_KEY = 'moa_impersonation_org_id';
const IMPERSONATION_ADMIN_EMAIL_KEY = 'moa_impersonation_admin_email';
const IMPERSONATION_META_KEY = 'moa_impersonation_meta';

export const IMPERSONATION_CHANGE_EVENT = 'moa:impersonation-change';

export interface ImpersonationPreviewMeta {
  industryType?: string;
  publicCode?: string;
  customAddons?: string[];
  subscriptionPlan?: string;
  isActive?: boolean;
}

export interface ImpersonationState {
  isActive: boolean;
  orgId: string | null;
  orgName: string | null;
  adminEmail: string | null;
  previewMeta: ImpersonationPreviewMeta | null;
}

function getSessionStorage(): Storage | null {
  if (typeof window !== 'undefined' && window.sessionStorage) {
    return window.sessionStorage;
  }
  if (typeof globalThis !== 'undefined' && 'sessionStorage' in globalThis) {
    return (globalThis as unknown as { sessionStorage: Storage }).sessionStorage;
  }
  return null;
}

function getLocalStorage(): Storage | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
    return (globalThis as unknown as { localStorage: Storage }).localStorage;
  }
  return null;
}

function emitImpersonationChange(): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new Event(IMPERSONATION_CHANGE_EVENT));
  }
}

export function startImpersonation(
  targetOrgId: string,
  targetOrgName: string,
  adminEmail: string,
  previewMeta?: ImpersonationPreviewMeta
): void {
  const session = getSessionStorage();
  const local = getLocalStorage();
  if (!session) return;
  try {
    session.setItem(IMPERSONATION_KEY, 'true');
    session.setItem(IMPERSONATION_ORG_ID_KEY, targetOrgId);
    session.setItem(IMPERSONATION_ORG_NAME_KEY, targetOrgName);
    session.setItem(IMPERSONATION_ADMIN_EMAIL_KEY, adminEmail);
    if (previewMeta) {
      session.setItem(IMPERSONATION_META_KEY, JSON.stringify(previewMeta));
    } else {
      session.removeItem(IMPERSONATION_META_KEY);
    }
    // 현재 접속 사업장 ID 동기화
    local?.setItem('moa_current_organization_id', targetOrgId);
    emitImpersonationChange();
  } catch (err) {
    console.error('Failed to start impersonation:', err);
  }
}

export function stopImpersonation(): void {
  const session = getSessionStorage();
  if (!session) return;
  try {
    const prevOrgId = session.getItem(IMPERSONATION_ORG_ID_KEY);
    const wasActive = session.getItem(IMPERSONATION_KEY) === 'true';
    session.removeItem(IMPERSONATION_KEY);
    session.removeItem(IMPERSONATION_ORG_ID_KEY);
    session.removeItem(IMPERSONATION_ORG_NAME_KEY);
    session.removeItem(IMPERSONATION_ADMIN_EMAIL_KEY);
    session.removeItem(IMPERSONATION_META_KEY);

    if (prevOrgId) {
      const local = getLocalStorage();
      if (local?.getItem('moa_current_organization_id') === prevOrgId) {
        local.removeItem('moa_current_organization_id');
      }
    }

    if (wasActive) {
      emitImpersonationChange();
    }
  } catch (err) {
    console.error('Failed to stop impersonation:', err);
  }
}

export function getImpersonationState(): ImpersonationState {
  const session = getSessionStorage();
  if (!session) {
    return { isActive: false, orgId: null, orgName: null, adminEmail: null, previewMeta: null };
  }
  try {
    const isActive = session.getItem(IMPERSONATION_KEY) === 'true';
    if (!isActive) {
      return { isActive: false, orgId: null, orgName: null, adminEmail: null, previewMeta: null };
    }
    const rawMeta = session.getItem(IMPERSONATION_META_KEY);
    let previewMeta: ImpersonationPreviewMeta | null = null;
    if (rawMeta) {
      try {
        previewMeta = JSON.parse(rawMeta) as ImpersonationPreviewMeta;
      } catch {
        previewMeta = null;
      }
    }
    return {
      isActive: true,
      orgId: session.getItem(IMPERSONATION_ORG_ID_KEY),
      orgName: session.getItem(IMPERSONATION_ORG_NAME_KEY),
      adminEmail: session.getItem(IMPERSONATION_ADMIN_EMAIL_KEY),
      previewMeta,
    };
  } catch {
    return { isActive: false, orgId: null, orgName: null, adminEmail: null, previewMeta: null };
  }
}

/**
 * 대리 접속 스냅샷 + 원격 조회 결과로부터 Organization 객체를 안전하게 구성합니다.
 */
export function buildImpersonationOrganization(
  state: ImpersonationState,
  remoteOrg?: Organization | null
): Organization | null {
  if (remoteOrg) return remoteOrg;
  if (!state.isActive || !state.orgId) return null;

  const meta = state.previewMeta;
  const nowIso = new Date().toISOString();

  return {
    id: state.orgId,
    name: state.orgName || '대리 접속 사업장',
    industry_type: meta?.industryType || 'general_academy',
    slug: null,
    settings: {
      custom_addons: meta?.customAddons ?? [],
      subscription_plan: meta?.subscriptionPlan ?? 'Pro',
    } as unknown as Json,
    is_active: meta?.isActive ?? true,
    public_code: meta?.publicCode || state.orgId.slice(0, 8),
    postal: null,
    sido: null,
    sigungu: null,
    dong: null,
    jibun: null,
    road_address: null,
    address_detail: null,
    business_registration_number: null,
    biz_status: null,
    biz_checked_at: null,
    created_at: nowIso,
    updated_at: nowIso,
  };
}

/**
 * 슈퍼 어드민 대리 접속 시 비소속 사업장 메타를 RPC로 우선 조회하고,
 * 샘플/미배포 환경에서는 세션 스냅샷으로 폴백합니다.
 */
export async function resolveImpersonationOrganization(
  state: ImpersonationState
): Promise<Organization | null> {
  if (!state.isActive || !state.orgId) return null;

  if (!isSampleOrgId(state.orgId)) {
    try {
      const client = getCoreClient();
      const { data: rpcData, error: rpcError } = await client.rpc(
        'admin_get_tenant_for_impersonation',
        { p_organization_id: state.orgId }
      );
      if (!rpcError && rpcData && typeof rpcData === 'object' && !Array.isArray(rpcData)) {
        return rpcData as unknown as Organization;
      }

      const { data: orgRow } = await client
        .from('organizations')
        .select('*')
        .eq('id', state.orgId)
        .maybeSingle();

      if (orgRow) {
        return orgRow as unknown as Organization;
      }
    } catch {
      // 스냅샷 폴백 진행
    }
  }

  return buildImpersonationOrganization(state, null);
}
