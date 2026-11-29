import type { FC } from 'react';
import { useApp } from '@/context/AppContext';
import { useModuleLabels } from '@/core/labels';
import { usePermissions } from '@/core/auth/usePermissions';
import { filterNavTabs } from '@/core/auth/navUtils';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { resolveActiveCapabilityIds } from '@/domain/permissionVisibility';
import { isTabAllowedForCapabilities } from '@/app/industry/genericIndustryTabs';
import { ModuleBottomNav } from '@/shared/components/layout/ModuleBottomNav';
import { getBathMainTabs, getBathMoreTabs } from '../config/nav';

export const BathBottomNav: FC = () => {
  const { activeTab, setActiveTab } = useApp();
  const labels = useModuleLabels();
  const { allowedTabs } = usePermissions();
  const { activeCapabilities, hiddenCapabilities } = useOrganization();
  const enabledCaps = resolveActiveCapabilityIds(activeCapabilities, hiddenCapabilities);
  const filterByCapability = <T extends { tab: string }>(tabs: T[]) =>
    tabs.filter((item) => isTabAllowedForCapabilities(item.tab, enabledCaps));

  return (
    <ModuleBottomNav
      theme="orange"
      mainTabs={filterByCapability(filterNavTabs(getBathMainTabs(labels), allowedTabs))}
      moreTabs={filterByCapability(filterNavTabs(getBathMoreTabs(), allowedTabs))}
      activeTab={activeTab}
      onNavigate={setActiveTab}
      moreMenuTitle="전체 메뉴"
      moreMenuDescription="설정"
    />
  );
};
