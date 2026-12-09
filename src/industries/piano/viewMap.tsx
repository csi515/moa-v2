import { type ReactNode, lazy, Suspense } from 'react';
import { financeViewEntries, hubViewAliases } from '@/core/industry/commonViewEntries';
import { AttendanceManagementView } from '@/capabilities/attendance';
import { PianoAttendanceView } from './components/attendance/PianoAttendanceView';
import { CustomerHubView } from '@/core/customer';
import { SettingsHubView } from '@/core/organizations/components/SettingsHubView';
import { StudentListView } from '@/capabilities/roster';
import { TeacherManagementView } from '@/core/staff/components/TeacherManagementView';
import { ClassManagementView } from '@/capabilities/scheduling';
import { PageListSkeleton } from '@/shared/components/ui';
import {
  DashboardView,
  RecitalManagementView,
  TextbookManagementView,
  PracticeRecordsView,
  ResourceManagementView,
  CurriculumManagementView,
  AssignmentsManagementView,
  AchievementsManagementView,
  ReportsManagementView,
} from './index';
import { PassManagementView } from '@/capabilities/billing/ui/PassManagementView';
import { pianoPassConfig } from './config/passConfig';
import { PianoScheduleView } from './components/schedule';
import { PianoConsultationHubView } from './components/consultations';
import { SongProgressStaffView } from './components/songProgress';
import { getPianoSettingsExtras } from './config/pianoSettingsExtras';
import {
  PIANO_ATTENDANCE_HUB_TABS,
  PIANO_CUSTOMER_HUB_TABS,
  PIANO_SCHEDULE_HUB_TABS,
  PIANO_SETTINGS_HUB_TABS,
} from './config/hubRoutes';
import { AvailabilitySettingsView } from '@/capabilities/scheduling/availability';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { getIndustryPreset } from '@/app/presets/presetRegistry';

const RetentionMarketingView = lazy(() =>
  import('@/capabilities/retention_marketing').then((m) => ({
    default: m.RetentionMarketingView,
  }))
);
const VehicleShuttleView = lazy(() =>
  import('@/capabilities/vehicle_shuttle').then((m) => ({
    default: m.VehicleShuttleManagementView,
  }))
);
const PianoFamilyManagementView = lazy(() =>
  import('./components/family/PianoFamilyManagementView').then((m) => ({
    default: m.PianoFamilyManagementView,
  }))
);
const InventoryListView = lazy(() =>
  import('@/industries/retail/components/inventory/InventoryListView').then((m) => ({
    default: m.InventoryListView,
  }))
);

function PianoSettingsHub() {
  const { currentOrganization, activeCapabilities = [], hiddenCapabilities = [] } =
    useOrganization();
  const preset = getIndustryPreset(currentOrganization?.industry_type || 'piano');
  const baseCaps = (preset?.capabilities ?? []) as string[];
  const requiredCaps = new Set<string>((preset?.requiredCapabilities ?? []) as string[]);
  const customAddons = ((currentOrganization?.settings as { custom_addons?: string[] })
    ?.custom_addons ?? []) as string[];
  const hiddenSet = new Set(hiddenCapabilities);
  const enabledCaps = Array.from(
    new Set([...baseCaps, ...activeCapabilities, ...customAddons])
  ).filter((cap) => requiredCaps.has(cap) || !hiddenSet.has(cap));

  return (
    <SettingsHubView
      extras={getPianoSettingsExtras(enabledCaps)}
      workplaceLabel="학원"
      staffLabel="선생님"
    />
  );
}

/** 설정 → 부가 → 상담 가능시간 (tab: bookings — 타업종 예약 탭과 이름만 공유, 피아노 전용 화면) */
const consultationAvailabilitySettings = () => (
  <AvailabilitySettingsView
    title="상담 가능시간"
    defaultSlotTitle="상담"
    defaultSlotMinutes={30}
  />
);

const customerHub = () => (
  <CustomerHubView
    listView={StudentListView}
    showEnrollmentTab={true}
    showParentsTab={false}
  />
);
const scheduleHub = () => <PianoScheduleView />;
const attendanceHub = () => <PianoAttendanceView />;

const lazyCap = (node: ReactNode, label: string) => (
  <Suspense fallback={<div className="p-6"><PageListSkeleton rows={4} message={`${label} 로딩`} /></div>}>
    {node}
  </Suspense>
);

/**
 * 탭 → 화면. 허브 딥링크 목록은 config/hubRoutes.ts 단일 출처.
 * lessons → 출결: 레거시 딥링크 유지 (기능·URL 탭명 삭제 없음).
 * practice-rooms · seat-rooms · spaces 는 일정 허브의 연습실 세그먼트 하나.
 */
const PIANO_VIEW_MAP: Record<string, () => ReactNode> = {
  dashboard: () => <DashboardView />,
  ...hubViewAliases(customerHub, PIANO_CUSTOMER_HUB_TABS),
  ...hubViewAliases(attendanceHub, PIANO_ATTENDANCE_HUB_TABS),
  'check-in': () => <AttendanceManagementView />,
  ...hubViewAliases(scheduleHub, PIANO_SCHEDULE_HUB_TABS),
  ...financeViewEntries,
  classes: () => <ClassManagementView />,
  consultations: () => <PianoConsultationHubView />,
  teachers: () => <TeacherManagementView />,
  bookings: consultationAvailabilitySettings,
  practice: () => <PracticeRecordsView />,
  resources: () => <ResourceManagementView />,
  textbooks: () => <TextbookManagementView />,
  passes: () => <PassManagementView config={pianoPassConfig} />,
  recitals: () => <RecitalManagementView />,
  curriculum: () => <CurriculumManagementView />,
  assignments: () => <AssignmentsManagementView />,
  achievements: () => <AchievementsManagementView />,
  'song-stamps': () => <SongProgressStaffView />,
  reports: () => <ReportsManagementView />,
  retention: () => lazyCap(<RetentionMarketingView />, '리텐션'),
  shuttle: () => lazyCap(<VehicleShuttleView />, '셔틀'),
  'family-tree': () => lazyCap(<PianoFamilyManagementView />, '패밀리'),
  supplies: () => lazyCap(<InventoryListView />, '소모품 재고'),
  ...hubViewAliases(() => <PianoSettingsHub />, PIANO_SETTINGS_HUB_TABS),
};

export default PIANO_VIEW_MAP;

export { PianoOverlays as Overlays } from './PianoOverlays';
