import type { FC } from 'react';
import { useApp } from '@/context/AppContext';
import { useModuleLabels } from '@/core/labels';
import { usePermissions } from '@/core/auth/usePermissions';
import { filterNavTabs } from '@/core/auth/navUtils';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { resolveActiveCapabilityIds } from '@/domain/permissionVisibility';
import { isTabAllowedForCapabilities } from '@/app/industry/genericIndustryTabs';
import { ModuleBottomNav } from '@/shared/components/layout/ModuleBottomNav';
import { getPilatesMainTabs, getPilatesMoreTabs } from '../config/nav';

export const PilatesBottomNav: FC = () => {
  const { activeTab, setActiveTab, setSelectedStudentId } = useApp();
  const labels = useModuleLabels();
  const { allowedTabs } = usePermissions();
  const { activeCapabilities, hiddenCapabilities } = useOrganization();
  const enabledCaps = resolveActiveCapabilityIds(activeCapabilities, hiddenCapabilities);
  const filterByCapability = <T extends { tab: string }>(tabs: T[]) =>
    tabs.filter((item) => isTabAllowedForCapabilities(item.tab, enabledCaps));

  return (
    <ModuleBottomNav
      theme="teal"
      mainTabs={filterByCapability(filterNavTabs(getPilatesMainTabs(labels), allowedTabs))}
      moreTabs={filterByCapability(filterNavTabs(getPilatesMoreTabs(), allowedTabs))}
      activeTab={activeTab}
      onNavigate={(tab) => {
        if (tab === 'members') setSelectedStudentId(null);
        setActiveTab(tab);
      }}
      moreMenuTitle="더보기"
      moreMenuDescription="출결 · 설정"
    />
  );
};
