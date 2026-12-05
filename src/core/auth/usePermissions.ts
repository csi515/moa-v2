import { useCallback, useMemo } from 'react';
import { useOptionalOrganization } from '@/core/organizations/OrganizationProvider';
import type { AuthScopeType, Permission } from '@/core/authorization';
import { useAuthorization } from '@/hooks/useAuthorization';
import type { NavTab } from '@/shared/navigation/navigationTypes';
import {
  isOrgAdmin,
  isOrgOwner,
} from './permissions';
import { useNavigationPermissions } from './useNavigationPermissions';
import { resolveIndustryId } from '@/core/industry/resolveIndustry';

/**
 * @deprecated Prefer `useCan` for data permission decisions and
 * `useNavigationPermissions` for tab visibility. Kept for incremental UI migration.
 */
export function usePermissions() {
  const org = useOptionalOrganization();
  const { role, staffId, parentCustomerId, requestContext, authorization } = useAuthorization();
  const industry = resolveIndustryId(org?.currentOrganization?.industry_type);
  const navigation = useNavigationPermissions({ role, staffId, industry });

  const canPermission = useCallback(
    (
      permission: Permission | string,
      scopeType: AuthScopeType = 'organization',
      scopeId?: string | null
    ) => authorization.can({ permission, scopeType, scopeId }),
    [authorization]
  );

  const canAccess = useCallback(
    (tab: NavTab) => navigation.allowedTabs.includes(tab),
    [navigation.allowedTabs]
  );

  const isAdmin = isOrgAdmin(role);
  const isOwner = isOrgOwner(role);

  return useMemo(
    () => ({
      role,
      requestContext,
      staffId,
      parentCustomerId,
      industry,
      settings: navigation.settings,
      attendanceEnabled: navigation.attendanceEnabled,
      isAdmin,
      isOwner,
      isStaff: navigation.isStaff,
      isParent: navigation.isParent,
      canAccessLocation: authorization.canAccessLocation,
      canPermission,
      allowedTabs: navigation.allowedTabs,
      canAccess,
      defaultTab: navigation.defaultTab,
      roleLabel: navigation.roleLabel,
      roleBadge: navigation.roleBadge,
    }),
    [
      role,
      requestContext,
      staffId,
      parentCustomerId,
      industry,
      navigation.settings,
      navigation.attendanceEnabled,
      isAdmin,
      isOwner,
      navigation.isStaff,
      navigation.isParent,
      authorization.canAccessLocation,
      canPermission,
      navigation.allowedTabs,
      canAccess,
      navigation.defaultTab,
      navigation.roleLabel,
      navigation.roleBadge,
    ]
  );
}
