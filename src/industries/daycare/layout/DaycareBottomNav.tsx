import type { FC } from 'react';
import { useApp } from '@/context/AppContext';
import { useModuleLabels } from '@/core/labels';
import { usePermissions } from '@/core/auth/usePermissions';
import { filterNavTabs } from '@/core/auth/navUtils';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { resolveActiveCapabilityIds } from '@/domain/permissionVisibility';
import { isTabAllowedForCapabilities } from '@/app/industry/genericIndustryTabs';
import { ModuleBottomNav } from '@/shared/components/layout/ModuleBottomNav';
import { getDaycareMainTabs, getDaycareMoreTabs } from '../config/nav';

export const DaycareBottomNav: FC = () => {
  const { activeTab, setActiveTab, setSelectedStudentId } = useApp();
  const labels = useModuleLabels();
  const { allowedTabs } = usePermissions();
  const { activeCapabilities, hiddenCapabilities } = useOrganization();
  const enabledCaps = resolveActiveCapabilityIds(activeCapabilities, hiddenCapabilities);
  const filterByCapability = <T extends { tab: string }>(tabs: T[]) =>
    tabs.filter((item) => isTabAllowedForCapabilities(item.tab, enabledCaps));

  return (
    <ModuleBottomNav
      theme="sky"
      mainTabs={filterByCapability(filterNavTabs(getDaycareMainTabs(labels), allowedTabs))}
      moreTabs={filterByCapability(filterNavTabs(getDaycareMoreTabs(labels), allowedTabs))}
      activeTab={activeTab}
      onNavigate={(tab) => {
        if (tab === 'students') setSelectedStudentId(null);
        setActiveTab(tab);
      }}
      moreMenuTitle="전체 메뉴"
      moreMenuDescription="상담 · 재무 · 설정"
    />
  );
};
