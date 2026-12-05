/**
 * 전용 모듈 업종 → Sidebar / theme / resolveCanonicalTab.
 * GenericIndustryShell(external viewMap)에서 ModuleAppShell에 연결한다.
 */
import type { ComponentType } from 'react';
import type { ModuleIndustryId } from '@/core/industry/types';
import type { ModuleTheme } from '@/shared/components/layout/moduleTheme';
import { PianoSidebar } from '@/industries/piano/layout/PianoSidebar';
import { resolvePianoCanonicalTab } from '@/industries/piano/config/canonicalTabs';
import { RetailSidebar } from '@/industries/retail/layout/RetailSidebar';
import { PilatesSidebar } from '@/industries/pilates/layout/PilatesSidebar';
import { GymSidebar } from '@/industries/gym/layout/GymSidebar';
import { DaycareSidebar } from '@/industries/daycare/layout/DaycareSidebar';
import { SkinSidebar } from '@/industries/skin/layout/SkinSidebar';
import { BathSidebar } from '@/industries/bath/layout/BathSidebar';

export type ModuleChrome = {
  theme: ModuleTheme;
  Sidebar: ComponentType;
  resolveCanonicalTab?: (tab: string) => string | null;
};

const MODULE_CHROME: Record<ModuleIndustryId, ModuleChrome> = {
  piano: {
    theme: 'indigo',
    Sidebar: PianoSidebar,
    resolveCanonicalTab: resolvePianoCanonicalTab,
  },
  pilates: { theme: 'teal', Sidebar: PilatesSidebar },
  gym: { theme: 'orange', Sidebar: GymSidebar },
  daycare: { theme: 'sky', Sidebar: DaycareSidebar },
  skin_clinic: { theme: 'rose', Sidebar: SkinSidebar },
  retail: { theme: 'teal', Sidebar: RetailSidebar },
  sauna_jjimjilbang: { theme: 'orange', Sidebar: BathSidebar },
};

export function getModuleChrome(moduleId: ModuleIndustryId): ModuleChrome {
  return MODULE_CHROME[moduleId];
}
