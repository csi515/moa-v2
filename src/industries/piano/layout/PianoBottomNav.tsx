import type { FC } from 'react';
import { useApp } from '@/context/AppContext';
import { useModuleLabels } from '@/core/labels';
import { usePermissions } from '@/core/auth/usePermissions';
import { filterNavTabs } from '@/core/auth/navUtils';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { resolveActiveCapabilityIds } from '@/domain/permissionVisibility';
import { isTabAllowedForCapabilities } from '@/app/industry/genericIndustryTabs';
import { ModuleBottomNav } from '@/shared/components/layout/ModuleBottomNav';
import { getPianoMainTabs, getPianoMoreTabs } from '../config/nav';
import { isPianoNavItemActive, resolvePianoNavHighlightTab } from '../config/navHighlight';
import { usePianoNavigate } from './usePianoNavigate';

export const PianoBottomNav: FC = () => {
  const { activeTab } = useApp();
  const labels = useModuleLabels();
  const { allowedTabs } = usePermissions();
  const { activeCapabilities, hiddenCapabilities } = useOrganization();
  const onNavigate = usePianoNavigate();
  const enabledCaps = resolveActiveCapabilityIds(activeCapabilities, hiddenCapabilities);
  const filterByCapability = <T extends { tab: string }>(tabs: T[]) =>
    tabs.filter((item) => isTabAllowedForCapabilities(item.tab, enabledCaps));

  return (
    <ModuleBottomNav
      theme="indigo"
      mainTabs={filterByCapability(filterNavTabs(getPianoMainTabs(labels), allowedTabs))}
      moreTabs={filterByCapability(filterNavTabs(getPianoMoreTabs(labels), allowedTabs))}
      activeTab={activeTab}
      onNavigate={onNavigate}
      resolveHighlightTab={resolvePianoNavHighlightTab}
      isItemActive={isPianoNavItemActive}
      moreMenuTitle="더보기"
      moreMenuDescription="상담 · 수납·재무 · 설정 (부가 기능은 설정 안)"
    />
  );
};
