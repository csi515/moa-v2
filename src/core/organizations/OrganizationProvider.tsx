import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { IndustryType } from '../industry/types';
import { useAuth } from '../auth/AuthProvider';
import {
  listBlockedOwnerOrganizations,
  saveOrganizationBusinessStatus,
} from '../auth/services/ownerBusinessGate';
import type { Organization, MemberRole } from '../../lib/supabase';
import { getCoreClient } from '../../lib/supabase';
import type { Json } from '@/lib/supabase/database.types';
import { toJsonValue } from '@/shared/kernel';

import { StorageService } from '../../services/storage';
import { runLoginAccountSync } from '../accounts/loginBootstrapService';
import { applyOAuthSignupIntentIfAny } from '../auth/services/oauthSignupService';
import { ensureGlobalParentProfile, fetchParentPortalTree } from '../parent/services/parentPortalService';
import {
  isCustomerPortalModeActive,
  isParentPortalModeActive,
  setCustomerPortalModeActive,
  setParentPortalModeActive,
} from '../parent/services/appModeService';
import * as orgService from './services/organizationService';
import { useGuardianDeepLinkPortalSync } from './hooks/useGuardianDeepLinkPortalSync';
import {
  computePortalAccessFlags,
  deriveSelectionFields,
  portalModeToFlags,
  resolveMembershipById,
  resolveMembershipByOrganizationId,
  resolveMembershipAfterRefresh,
  applyBootstrapToSession,
  nextOrganizationLocalStateAction,
  STAFF_ROLES,
  type AppPortalMode,
  type MembershipSelectionResult,
} from './resolveOrganizationContext';
import { useOrganizationLocationState } from '@/core/locations/useOrganizationLocationState';
import type { Location } from '@/core/locations/types';
import { isNativeApp } from '@/core/platform/capacitorPlatform';
import { registerForegroundStep } from '@/core/platform/foregroundCoordinator';
import { evictTenantMemoryCache } from '@/core/query/tenantQueryKeys';
import {
  getImpersonationState,
  stopImpersonation,
  resolveImpersonationOrganization,
  IMPERSONATION_CHANGE_EVENT,
} from '../auth/impersonationCoordinator';
import { isSuperAdmin } from '../auth/superAdminAuth';

export function buildImpersonationMembership(org: Organization): orgService.OrganizationMembership {
  return {
    id: `impersonation_${org.id}`,
    organizationId: org.id,
    role: 'owner',
    staffId: null,
    parentCustomerId: null,
    organization: org,
    isCurrentContext: true,
  };
}

/**
 * OrganizationProvider 책임 (단일 Context 유지):
 * 1. membership 목록 조회·갱신 (login bootstrap 포함)
 * 2. Organization Selection (selectedMembership + localStorage org id)
 * 3. Portal Mode (parent/customer/none) — Selection 과 별개
 * 4. parent profile (globalParentId, portalChildCount)
 * 5. blocked owner org ids
 * 6. 선택·포털 플래그에서 파생된 role/org/staff/parentCustomer/access flags 노출
 */

interface OrganizationContextType {
  organizations: orgService.OrganizationMembership[];
  memberships: orgService.OrganizationMembership[];
  selectedMembership: orgService.OrganizationMembership | null;
  currentOrganization: Organization | null;
  locations: Location[];
  currentLocation: Location | null;
  locationLabel: string;
  canChangeLocation: boolean;
  canClearLocation: boolean;
  locationsStatus: 'loading' | 'ready' | 'error';
  portalMode: AppPortalMode;
  organizationsStatus: 'loading' | 'ready' | 'error';
  organizationsError: string | null;
  currentRole: MemberRole | null;
  currentStaffId: string | null;
  currentParentCustomerId: string | null;
  globalParentId: string | null;
  isParentOnly: boolean;
  isCustomerOnly: boolean;
  canAccessParentPortal: boolean;
  canAccessCustomerPortal: boolean;
  parentPortalActive: boolean;
  customerPortalActive: boolean;
  portalChildCount: number;
  blockedOwnerOrgIds: string[];
  loading: boolean;
  selectOrganization: (organizationId: string) => Promise<void>;
  selectLocation: (locationId: string | null) => void;
  switchMembership: (membershipId: string) => Promise<void>;
  clearOrganization: () => void;
  createOrganization: (
    name: string,
    industryType?: IndustryType | string,
    settings?: orgService.CreateOrganizationFormExtras
  ) => Promise<string>;
  refreshOrganizations: (opts?: { quiet?: boolean }) => Promise<void>;
  /** 설정 저장 직후 헤더·사업장 선택 UI에 이름 반영 */
  patchOrganization: (organizationId: string, patch: { name: string }) => void;
  enterParentPortal: () => void;
  exitParentPortal: () => void;
  enterCustomerPortal: () => void;
  exitCustomerPortal: () => void;
  activeCapabilities: string[];
  hiddenCapabilities: string[];
  customTerms: Record<string, string>;
  updateActiveCapabilities: (newCaps: string[]) => Promise<void>;
  updateHiddenCapabilities: (newHidden: string[]) => Promise<void>;
  updateCustomTerms: (newTerms: Record<string, string>) => Promise<void>;
}


const OrganizationContext = createContext<OrganizationContextType | undefined>(undefined);

function readStoredPortalMode(): AppPortalMode {
  if (isParentPortalModeActive()) return 'parent';
  if (isCustomerPortalModeActive()) return 'customer';
  return 'none';
}

export const OrganizationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const userRef = useRef(user);
  userRef.current = user;

  // ── Source state ──────────────────────────────────────────────
  const [memberships, setMemberships] = useState<orgService.OrganizationMembership[]>([]);
  /** Selection SoT — org/role/staff/parentCustomerId 는 여기서만 파생 */
  const [selectedMembership, setSelectedMembership] =
    useState<orgService.OrganizationMembership | null>(null);
  /** Portal Mode SoT — Selection 과 독립 (localStorage app mode 와 동기) */
  const [portalMode, setPortalMode] = useState<AppPortalMode>(readStoredPortalMode);
  const [globalParentId, setGlobalParentId] = useState<string | null>(null);
  const [portalChildCount, setPortalChildCount] = useState(0);
  const [blockedOwnerOrgIds, setBlockedOwnerOrgIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [organizationsStatus, setOrganizationsStatus] = useState<
    'loading' | 'ready' | 'error'
  >('loading');
  const [organizationsError, setOrganizationsError] = useState<string | null>(null);
  const hasMembershipsRef = useRef(false);
  const hasLoadedInitialRef = useRef(false);
  /** 계정 전환/로그아웃 중 늦게 끝난 이전 refresh 결과가 새 상태를 덮어쓰지 않도록 */
  const refreshSeqRef = useRef(0);

  // ── Derived: selection ────────────────────────────────────────
  const {
    currentOrganization,
    currentRole,
    currentStaffId,
    currentParentCustomerId,
  } = deriveSelectionFields(selectedMembership);
  const {
    locations,
    currentLocation,
    selectLocation,
    locationLabel,
    canChangeLocation,
    canClearLocation,
    locationsStatus,
  } = useOrganizationLocationState(currentOrganization?.id ?? null, currentRole);
  hasMembershipsRef.current = memberships.length > 0;

  // ── Derived: portal access (membership 조회 결과 기반, parent 단정 금지) ──
  const portalAccess = useMemo(
    () =>
      computePortalAccessFlags(memberships, {
        blockedOwnerOrgIds,
        portalChildren: portalChildCount,
        parentId: globalParentId,
      }),
    [memberships, blockedOwnerOrgIds, portalChildCount, globalParentId]
  );

  const { parentPortalActive, customerPortalActive } = portalModeToFlags(portalMode);

  // 테넌트 변경(매장 전환) 시 TanStack Query 캐시 원자적 소멸 (Tenant Leaking 원천 차단)
  const prevOrgIdRef = useRef<string | null>(null);
  useEffect(() => {
    const currentOrgId = currentOrganization?.id ?? null;
    if (prevOrgIdRef.current !== null && prevOrgIdRef.current !== currentOrgId) {
      evictTenantMemoryCache();
    }
    prevOrgIdRef.current = currentOrgId;
  }, [currentOrganization?.id]);

  /** 선택 결과 1곳 커밋 (상태 + localStorage 부작용) */
  const commitMembershipSelection = useCallback((result: MembershipSelectionResult) => {
    setSelectedMembership(result.membership);
    if (result.storage.action === 'store') {
      orgService.storeOrganizationId(result.storage.organizationId);
    } else if (result.storage.action === 'clear') {
      orgService.clearStoredOrganizationId();
    }
  }, []);

  const commitPortalMode = useCallback((mode: AppPortalMode) => {
    setPortalMode(mode);
    setParentPortalModeActive(mode === 'parent');
    setCustomerPortalModeActive(mode === 'customer');
  }, []);

  const applyMembershipSelection = useCallback(
    (list: orgService.OrganizationMembership[], membershipId: string | null) => {
      commitMembershipSelection(resolveMembershipById(list, membershipId));
    },
    [commitMembershipSelection]
  );

  const resetLoggedOutOrgState = useCallback(() => {
    hasLoadedInitialRef.current = false;
    stopImpersonation();
    StorageService.clearOrganization();
    setMemberships([]);
    setSelectedMembership(null);
    setGlobalParentId(null);
    setPortalChildCount(0);
    setBlockedOwnerOrgIds([]);
    setOrganizationsStatus('ready');
    setOrganizationsError(null);
    commitPortalMode('none');
    orgService.clearStoredOrganizationId();
  }, [commitPortalMode]);

  const refreshOrganizations = useCallback(async (opts?: { quiet?: boolean }) => {
    const seq = ++refreshSeqRef.current;
    const isStale = () => seq !== refreshSeqRef.current;
    if (!userId) {
      resetLoggedOutOrgState();
      setLoading(false);
      return;
    }

    // 이미 초기 로드가 완료된 상태라면, 별도 opts.quiet=false를 명시하지 않는 한 화면 깜빡임을 방지하기 위해 기본 quiet 모드로 백그라운드 갱신
    const isQuiet = opts?.quiet ?? hasLoadedInitialRef.current;

    if (!isQuiet) {
      setLoading(true);
      setOrganizationsStatus('loading');
      setOrganizationsError(null);
    }
    try {
      try {
        await applyOAuthSignupIntentIfAny();
      } catch (err) {
        console.warn('[org] applyOAuthSignupIntentIfAny soft-fail:', err);
      }
      try {
        await runLoginAccountSync();
      } catch (err) {
        console.warn('[org] runLoginAccountSync soft-fail:', err);
      }

      let portalChildren = 0;
      let parentId: string | null = null;
      try {
        const tree = await fetchParentPortalTree();
        portalChildren = tree.children.length;
        parentId = tree.parent?.id ?? null;
      } catch {
        /* offline — parent 단정하지 않음 */
      }

      if (parentId === null) {
        try {
          parentId = await ensureGlobalParentProfile();
        } catch {
          /* offline */
        }
      }

      if (isStale()) return;
      setGlobalParentId(parentId);
      setPortalChildCount(portalChildren);

      const nextMemberships = await orgService.fetchUserMembershipsWithContext();
      const ownerOrgIds = nextMemberships
        .filter((m) => m.role === 'owner')
        .map((m) => m.organizationId);
      let blockedIds: string[] = [];
      if (ownerOrgIds.length > 0) {
        try {
          blockedIds = await listBlockedOwnerOrganizations(ownerOrgIds);
        } catch {
          blockedIds = [];
        }
      }
      if (isStale()) return;
      setBlockedOwnerOrgIds(blockedIds);
      setMemberships(nextMemberships);

      const session = applyBootstrapToSession({
        memberships: nextMemberships,
        blockedOwnerOrgIds: blockedIds,
        portalChildren,
        parentId,
        parentPortalModeActive: isParentPortalModeActive(),
        storedOrganizationId: orgService.getStoredOrganizationId(),
      });
      commitPortalMode(session.portalMode);
      commitMembershipSelection({
        membership: session.selectedMembership,
        storage: session.storage,
      });

      const imp = getImpersonationState();
      const activeUser = userRef.current;
      if (imp.isActive && imp.orgId && activeUser && isSuperAdmin(activeUser)) {
        const matched = nextMemberships.find((m) => m.organizationId === imp.orgId);
        if (matched) {
          commitPortalMode('none');
          commitMembershipSelection({
            membership: matched,
            storage: { action: 'store', organizationId: imp.orgId },
          });
        } else {
          const impOrg = await resolveImpersonationOrganization(imp);
          if (impOrg) {
            commitPortalMode('none');
            setSelectedMembership(buildImpersonationMembership(impOrg));
            orgService.storeOrganizationId(impOrg.id);
          }
        }
      }
      hasLoadedInitialRef.current = true;
      setOrganizationsError(null);
      setOrganizationsStatus('ready');
    } catch (err) {
      if (isStale()) return;
      console.error('[org] refreshOrganizations failed', err);
      const rawMessage =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
            ? String((err as { message: unknown }).message)
            : String(err ?? '');
      const message =
        /failed to fetch|network|offline|load failed/i.test(rawMessage)
          ? '네트워크 연결을 확인한 뒤 다시 시도해 주세요.'
          : rawMessage || '사업장 정보를 불러오지 못했습니다.';
      // quiet + 기존 데이터: 선택 유지. 초기/강제 새로고침 실패만 error.
      if (isQuiet && hasMembershipsRef.current) {
        setOrganizationsStatus((prev) => (prev === 'loading' ? 'ready' : prev));
        return;
      }
      setOrganizationsError(message);
      setOrganizationsStatus('error');
    } finally {
      // quiet refresh 가 진행 중이던 초기 로드를 대체한 경우에도 로딩이 풀리도록 최신 요청이 정리한다
      if (!isStale()) setLoading(false);
    }
  }, [
    userId,
    commitMembershipSelection,
    resetLoggedOutOrgState,
    commitPortalMode,
  ]);

  useEffect(() => {
    void refreshOrganizations();
  }, [refreshOrganizations]);

  /** 대리 접속 종료 시 합성 멤버십을 즉시 정리하고 정상 소속 상태로 복구 */
  useEffect(() => {
    const handleImpersonationSync = () => {
      const imp = getImpersonationState();
      if (!imp.isActive) {
        setSelectedMembership((prev) => {
          if (prev?.id.startsWith('impersonation_')) {
            return null;
          }
          return prev;
        });
        void refreshOrganizations({ quiet: true });
      }
    };
    window.addEventListener(IMPERSONATION_CHANGE_EVENT, handleImpersonationSync);
    window.addEventListener('storage', handleImpersonationSync);
    return () => {
      window.removeEventListener(IMPERSONATION_CHANGE_EVENT, handleImpersonationSync);
      window.removeEventListener('storage', handleImpersonationSync);
    };
  }, [refreshOrganizations]);

  /** 네이티브 foreground: membership/org 조용히 재검증 (로딩 플래시 없음) */
  useEffect(() => {
    if (!isNativeApp()) return;
    return registerForegroundStep('org', () => {
      if (!user) return;
      return refreshOrganizations({ quiet: true });
    });
  }, [user, refreshOrganizations]);

  const switchMembership = useCallback(
    async (membershipId: string) => {
      const membership = memberships.find((m) => m.id === membershipId);
      if (!membership) {
        throw new Error('소속 정보를 찾을 수 없습니다.');
      }

      await orgService.setActiveMembership(membershipId);

      if (
        nextOrganizationLocalStateAction(currentOrganization?.id, membership.organizationId) ===
        'clear'
      ) {
        StorageService.clearOrganization();
        evictTenantMemoryCache();
      }
      if (STAFF_ROLES.has(membership.role)) {
        commitPortalMode('none');
      }
      applyMembershipSelection(memberships, membershipId);
      setMemberships((prev) =>
        prev.map((item) => ({ ...item, isCurrentContext: item.id === membershipId }))
      );
    },
    [memberships, applyMembershipSelection, currentOrganization?.id, commitPortalMode]
  );

  const selectOrganization = useCallback(
    async (organizationId: string) => {
      let list = memberships;
      let resolved = resolveMembershipByOrganizationId(list, organizationId);
      if (!resolved.membership) {
        list = await orgService.fetchUserMembershipsWithContext();
        setMemberships(list);
        resolved = resolveMembershipAfterRefresh(memberships, list, organizationId);
      }
      if (!resolved.membership) {
        const imp = getImpersonationState();
        const activeUser = userRef.current;
        if (activeUser && isSuperAdmin(activeUser) && imp.isActive && imp.orgId === organizationId) {
          const impOrg = await resolveImpersonationOrganization(imp);
          if (impOrg) {
            if (
              nextOrganizationLocalStateAction(currentOrganization?.id, impOrg.id) === 'clear'
            ) {
              StorageService.clearOrganization();
              evictTenantMemoryCache();
            }
            commitPortalMode('none');
            setSelectedMembership(buildImpersonationMembership(impOrg));
            orgService.storeOrganizationId(impOrg.id);
            return;
          }
        }
        throw new Error('소속 정보를 찾을 수 없습니다.');
      }

      await orgService.setActiveMembership(resolved.membership.id);
      if (
        nextOrganizationLocalStateAction(currentOrganization?.id, resolved.membership.organizationId) ===
        'clear'
      ) {
        StorageService.clearOrganization();
        evictTenantMemoryCache();
      }
      if (STAFF_ROLES.has(resolved.membership.role)) {
        commitPortalMode('none');
      }
      applyMembershipSelection(list, resolved.membership.id);
      setMemberships(
        list.map((item) => ({
          ...item,
          isCurrentContext: item.id === resolved.membership?.id,
        }))
      );
    },
    [
      memberships,
      currentOrganization?.id,
      commitPortalMode,
      applyMembershipSelection,
    ]
  );

  const clearOrganization = useCallback(async () => {
    try {
      await orgService.clearActiveMembership();
    } catch (error) {
      console.error('Failed to clear active membership:', error);
    }
    orgService.clearStoredOrganizationId();
    setSelectedMembership(null);
    StorageService.clearOrganization();
  }, []);

  const createOrganization = useCallback(
    async (
      name: string,
      industryType: IndustryType | string = 'piano',
      settings?: orgService.CreateOrganizationFormExtras
    ) => {
      const orgId = await orgService.createOrganization(
        orgService.toCreateOrganizationOptions(name, industryType, settings)
      );
      if (settings?.businessNumber) {
        await saveOrganizationBusinessStatus(orgId, '01');
      }
      return orgId;
    },
    []
  );

  const patchOrganization = useCallback((organizationId: string, patch: { name: string }) => {
    const nextName = patch.name.trim();
    if (!nextName) return;

    setMemberships((prev) =>
      prev.map((m) =>
        m.organizationId === organizationId
          ? { ...m, organization: { ...m.organization, name: nextName } }
          : m
      )
    );
    setSelectedMembership((prev) =>
      prev?.organizationId === organizationId
        ? { ...prev, organization: { ...prev.organization, name: nextName } }
        : prev
    );
  }, []);

  const PREV_STAFF_ORG_KEY = 'moa.prevStaffOrgId';

  const enterParentPortal = useCallback(() => {
    // 원장/직원 사업장 컨텍스트를 스택에 안전 보존
    const currentOrgId = selectedMembership?.organizationId || currentOrganization?.id;
    if (currentOrgId) {
      try {
        sessionStorage.setItem(PREV_STAFF_ORG_KEY, currentOrgId);
      } catch {
        // private mode
      }
    }
    commitPortalMode('parent');
    // 이중 역할: staff org 컨텍스트가 포털 푸시/스토리지에 남지 않도록 해제
    orgService.clearStoredOrganizationId();
    applyMembershipSelection(memberships, null);
  }, [memberships, applyMembershipSelection, commitPortalMode, selectedMembership, currentOrganization]);

  useGuardianDeepLinkPortalSync(user?.id, enterParentPortal);

  const exitParentPortal = useCallback(() => {
    commitPortalMode('none');
    // 보존해 둔 원장/직원 사업장 컨텍스트 복원
    try {
      const savedOrgId = sessionStorage.getItem(PREV_STAFF_ORG_KEY);
      if (savedOrgId) {
        sessionStorage.removeItem(PREV_STAFF_ORG_KEY);
        void selectOrganization(savedOrgId).catch((err) => {
          console.warn('[org] failed to restore workplace org after exiting parent portal:', err);
        });
      }
    } catch {
      // ignore
    }
  }, [commitPortalMode, selectOrganization]);

  const enterCustomerPortal = useCallback(() => {
    const currentOrgId = selectedMembership?.organizationId || currentOrganization?.id;
    if (currentOrgId) {
      try {
        sessionStorage.setItem(PREV_STAFF_ORG_KEY, currentOrgId);
      } catch {
        // private mode
      }
    }
    commitPortalMode('customer');
  }, [commitPortalMode, selectedMembership, currentOrganization]);

  const exitCustomerPortal = useCallback(() => {
    commitPortalMode('none');
    try {
      const savedOrgId = sessionStorage.getItem(PREV_STAFF_ORG_KEY);
      if (savedOrgId) {
        sessionStorage.removeItem(PREV_STAFF_ORG_KEY);
        void selectOrganization(savedOrgId).catch((err) => {
          console.warn('[org] failed to restore workplace org after exiting customer portal:', err);
        });
      }
    } catch {
      // ignore
    }
  }, [commitPortalMode, selectOrganization]);

  const activeCapabilities = useMemo(() => {
    const orgRecord = currentOrganization as Record<string, unknown> | null;
    const settingsRecord = currentOrganization?.settings as Record<string, unknown> | undefined;
    const raw = orgRecord?.active_capabilities;
    const fromSettings = settingsRecord?.active_capabilities;
    const customAddons = settingsRecord?.custom_addons;
    const set = new Set<string>();
    if (Array.isArray(raw)) raw.forEach((c) => typeof c === 'string' && set.add(c));
    if (Array.isArray(fromSettings)) fromSettings.forEach((c) => typeof c === 'string' && set.add(c));
    if (Array.isArray(customAddons)) customAddons.forEach((c) => typeof c === 'string' && set.add(c));
    return Array.from(set);
  }, [currentOrganization]);

  const hiddenCapabilities = useMemo(() => {
    const settingsRecord = currentOrganization?.settings as Record<string, unknown> | undefined;
    const fromSettings = settingsRecord?.hidden_capabilities;
    if (Array.isArray(fromSettings)) return fromSettings.filter((c): c is string => typeof c === 'string');
    return [];
  }, [currentOrganization]);

  const customTerms = useMemo(() => {
    const settingsRecord = currentOrganization?.settings as Record<string, unknown> | null | undefined;
    return (settingsRecord?.custom_terms ?? {}) as Record<string, string>;
  }, [currentOrganization]);

  const updateActiveCapabilities = useCallback(
    async (newCaps: string[]) => {
      const orgId = currentOrganization?.id;
      if (!orgId) return;

      const currentSettings = ((currentOrganization.settings as Record<string, unknown> | null | undefined) || {});
      const nextSettings = {
        ...currentSettings,
        active_capabilities: newCaps,
      };

      // supabase-js 는 실패 시 throw 하지 않고 { error } 를 돌려준다.
      // 저장 실패를 삼키고 로컬 상태만 바꾸면 '저장됨'처럼 보였다가 새로고침 시 되돌아간다.
      const { error: saveError } = await getCoreClient()
        .from('organizations')
        .update({
          settings: toJsonValue(nextSettings),
        })
        .eq('id', orgId);
      if (saveError) throw saveError;

      setMemberships((prev) =>
        prev.map((m) =>
          m.organizationId === orgId
            ? {
                ...m,
                organization: {
                  ...m.organization,
                  active_capabilities: newCaps,
                  settings: nextSettings,
                } as unknown as Organization,
              }
            : m
        )
      );
      setSelectedMembership((prev) =>
        prev?.organizationId === orgId
          ? {
              ...prev,
              organization: {
                ...prev.organization,
                active_capabilities: newCaps,
                settings: nextSettings,
              } as unknown as Organization,
            }
          : prev
      );
    },
    [currentOrganization]
  );

  const updateCustomTerms = useCallback(
    async (newTerms: Record<string, string>) => {
      const orgId = currentOrganization?.id;
      if (!orgId) return;

      const currentSettings = ((currentOrganization.settings as Record<string, unknown> | null | undefined) || {});
      const nextSettings = {
        ...currentSettings,
        custom_terms: newTerms,
      };

      // supabase-js 는 실패 시 throw 하지 않고 { error } 를 돌려준다.
      // 저장 실패를 삼키고 로컬 상태만 바꾸면 '저장됨'처럼 보였다가 새로고침 시 되돌아간다.
      const { error: saveError } = await getCoreClient()
        .from('organizations')
        .update({
          settings: toJsonValue(nextSettings),
        })
        .eq('id', orgId);
      if (saveError) throw saveError;

      setMemberships((prev) =>
        prev.map((m) =>
          m.organizationId === orgId
            ? {
                ...m,
                organization: {
                  ...m.organization,
                  settings: nextSettings,
                } as unknown as Organization,
              }
            : m
        )
      );
      setSelectedMembership((prev) =>
        prev?.organizationId === orgId
          ? {
              ...prev,
              organization: {
                ...prev.organization,
                settings: nextSettings,
              } as unknown as Organization,
            }
          : prev
      );
    },
    [currentOrganization]
  );

  const updateHiddenCapabilities = useCallback(
    async (newHidden: string[]) => {
      const orgId = currentOrganization?.id;
      if (!orgId) return;

      const currentSettings = ((currentOrganization.settings as Record<string, unknown> | null | undefined) || {});
      const nextSettings = {
        ...currentSettings,
        hidden_capabilities: newHidden,
      };

      // supabase-js 는 실패 시 throw 하지 않고 { error } 를 돌려준다.
      // 저장 실패를 삼키고 로컬 상태만 바꾸면 '저장됨'처럼 보였다가 새로고침 시 되돌아간다.
      const { error: saveError } = await getCoreClient()
        .from('organizations')
        .update({
          settings: toJsonValue(nextSettings),
        })
        .eq('id', orgId);
      if (saveError) throw saveError;

      setMemberships((prev) =>
        prev.map((m) =>
          m.organizationId === orgId
            ? {
                ...m,
                organization: {
                  ...m.organization,
                  settings: nextSettings,
                } as unknown as Organization,
              }
            : m
        )
      );
      setSelectedMembership((prev) =>
        prev?.organizationId === orgId
          ? {
              ...prev,
              organization: {
                ...prev.organization,
                settings: nextSettings,
              } as unknown as Organization,
            }
          : prev
      );
    },
    [currentOrganization]
  );

  return (
    <OrganizationContext.Provider
      value={{
        organizations: memberships,
        memberships,
        selectedMembership,
        currentOrganization,
        locations,
        currentLocation,
        locationLabel,
        canChangeLocation,
        canClearLocation,
        locationsStatus,
        portalMode,
        organizationsStatus,
        organizationsError,
        currentRole,
        currentStaffId,
        currentParentCustomerId,
        globalParentId,
        isParentOnly: portalAccess.isParentOnly,
        isCustomerOnly: portalAccess.isCustomerOnly,
        canAccessParentPortal: portalAccess.canAccessParentPortal,
        canAccessCustomerPortal: portalAccess.canAccessCustomerPortal,
        parentPortalActive,
        customerPortalActive,
        portalChildCount,
        blockedOwnerOrgIds,
        loading,
        selectOrganization,
        selectLocation,
        switchMembership,
        clearOrganization,
        createOrganization,
        refreshOrganizations,
        patchOrganization,
        enterParentPortal,
        exitParentPortal,
        enterCustomerPortal,
        exitCustomerPortal,
        activeCapabilities,
        hiddenCapabilities,
        customTerms,
        updateActiveCapabilities,
        updateHiddenCapabilities,
        updateCustomTerms,
      }}
    >

      {children}
    </OrganizationContext.Provider>
  );
};

export function useOrganization(): OrganizationContextType {
  const context = useContext(OrganizationContext);
  if (!context) {
    throw new Error('useOrganization must be used within OrganizationProvider');
  }
  return context;
}

export function useOptionalOrganization(): OrganizationContextType | null {
  return useContext(OrganizationContext) ?? null;
}
