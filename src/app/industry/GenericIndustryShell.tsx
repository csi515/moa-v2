import { type ComponentType, type FC, type ReactNode, lazy, Suspense, useMemo } from 'react';
import { useApp } from '@/context/AppContext';
import { usePermissions } from '@/core/auth/usePermissions';
import { useTabGuard } from '@/shared/navigation/useTabGuard';
import { getIndustryPreset } from '@/app/presets/presetRegistry';
import { PluginErrorBoundary } from '@/shared/components/PluginErrorBoundary';
import { ModuleAppShell } from '@/shared/components/layout/ModuleAppShell';
import { ModuleSidebar } from '@/shared/components/layout/ModuleSidebar';
import { getModuleChrome } from '@/app/industry/moduleChromeRegistry';
import { resolveModuleIndustryId } from '@/app/industry/resolveModuleIndustry';
import { shouldUseGenericShell } from '@/core/industry/types';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { useTerminology } from '@/core/terminology';
import {
  TAB_REQUIRED_CAPABILITIES,
  TAB_METADATA,
  getTabMetadata,
  isTabAllowedForCapabilities,
} from './genericIndustryTabs';
import { buildGenericNavSections, filterPermittedNavSections } from './genericIndustryNav';
import { createGenericDefaultViewMap } from './genericDefaultViewMap';
import { GenericIndustryViewContent } from './GenericIndustryViewContent';
import { useShellTabSync } from './useShellTabSync';

const WorkerRepledgeHost = lazy(() =>
  import('@/capabilities/sop_risk_assessment/components/WorkerRepledgeHost').then((m) => ({
    default: m.WorkerRepledgeHost,
  }))
);

export {
  shouldUseGenericShell,
  TAB_REQUIRED_CAPABILITIES,
  TAB_METADATA,
  getTabMetadata,
  isTabAllowedForCapabilities,
};

/** 모듈 미개발 업종 및 신규 업종용 확장형 공통 셸 */
export const GenericIndustryShell: FC<{
  viewMap?: Record<string, () => ReactNode>;
  Overlays?: ComponentType | null;
}> = ({ viewMap: externalViewMap, Overlays }) => {
  const { activeTab, setActiveTab } = useApp();
  const { allowedTabs, industry, isOwner, canAccess, defaultTab } = usePermissions();
  const { currentOrganization, activeCapabilities = [], hiddenCapabilities = [] } = useOrganization();
  const { t } = useTerminology(currentOrganization?.industry_type || industry);

  const customerWord = t('customer.singular', '고객');
  const industryKey = currentOrganization?.industry_type || industry;

  const preset = useMemo(() => getIndustryPreset(industryKey), [industryKey]);

  const enabledCaps = useMemo(() => {
    const baseCaps = (preset?.capabilities ?? []) as string[];
    const requiredCaps = new Set<string>((preset?.requiredCapabilities ?? []) as string[]);
    const customAddons = ((currentOrganization?.settings as Record<string, unknown> | undefined)?.custom_addons ?? []) as string[];
    const hiddenSet = new Set<string>(hiddenCapabilities);
    const combined = new Set<string>([...baseCaps, ...activeCapabilities, ...customAddons]);
    return Array.from(combined).filter((cap) => requiredCaps.has(cap) || !hiddenSet.has(cap));
  }, [preset, activeCapabilities, hiddenCapabilities, currentOrganization?.settings]);

  const navSections = useMemo(
    () => buildGenericNavSections(enabledCaps, customerWord),
    [enabledCaps, customerWord]
  );

  const filteredSections = useMemo(
    () => filterPermittedNavSections(navSections, allowedTabs, isOwner),
    [navSections, allowedTabs, isOwner]
  );

  useTabGuard();

  const viewMap = useMemo(
    () =>
      externalViewMap ||
      createGenericDefaultViewMap({
        onNavigate: setActiveTab,
        enabledCaps,
      }),
    [externalViewMap, setActiveTab, enabledCaps]
  );

  const moduleId = resolveModuleIndustryId(industryKey);
  const moduleChrome = externalViewMap && moduleId ? getModuleChrome(moduleId) : null;
  const ChromeSidebar = moduleChrome?.Sidebar;

  useShellTabSync({
    activeTab,
    setActiveTab,
    canAccess,
    defaultTab,
    resolveCanonicalTab: moduleChrome?.resolveCanonicalTab,
  });

  const isCurrentTabAllowed =
    Boolean(externalViewMap?.[activeTab]) || isTabAllowedForCapabilities(activeTab, enabledCaps);

  const corporateMainTabs = useMemo(() => {
    // 런처가 홈; 하단은 홈·사내 업무만 두고 결재/자재 등은 런처 딥링크로
    const preferred = ['dashboard', 'intranet-hub'] as const;
    const byTab = new Map(filteredSections.flatMap((s) => s.items).map((item) => [item.tab, item]));
    return preferred.map((tab) => byTab.get(tab)).filter(Boolean) as typeof filteredSections[0]['items'];
  }, [filteredSections]);

  const body = (
    <>
      {Overlays && <Overlays />}
      {(enabledCaps.includes('sop_risk_assessment') || enabledCaps.includes('safety_consent')) && (
        <Suspense fallback={null}>
          <WorkerRepledgeHost />
        </Suspense>
      )}
      <PluginErrorBoundary pluginName={activeTab}>
        <GenericIndustryViewContent
          activeTab={activeTab}
          canAccess={canAccess}
          isCurrentTabAllowed={isCurrentTabAllowed}
          viewMap={viewMap}
          onNavigateTab={setActiveTab}
        />
      </PluginErrorBoundary>
    </>
  );

  if (moduleChrome && ChromeSidebar) {
    return (
      <ModuleAppShell
        theme={moduleChrome.theme}
        omitHeader
        nested
        sidebar={<ChromeSidebar />}
      >
        {body}
      </ModuleAppShell>
    );
  }

  return (
    <ModuleAppShell
      theme="indigo"
      omitHeader
      nested
      sidebar={
        <ModuleSidebar
          theme="indigo"
          sections={filteredSections}
          activeTab={activeTab}
          onNavigate={setActiveTab}
          quickItems={corporateMainTabs.length > 0 ? corporateMainTabs : undefined}
          showProfileFooter={false}
        />
      }
    >
      {body}
    </ModuleAppShell>
  );
};
