import { type ComponentType, type ReactNode, lazy, Suspense } from 'react';
import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { accountViewEntry, financeViewEntries } from '@/core/industry/commonViewEntries';
import { CAPABILITY_LIST_VIEWS } from './capabilityListViews';
import { GenericDashboardView } from './GenericDashboardView';

const WorkplaceCalendarView = lazy(() =>
  import('@/capabilities/scheduling/calendar').then((m) => ({ default: m.WorkplaceCalendarView }))
);
const WorkplaceSettingsView = lazy(() =>
  import('@/core/organizations/components/WorkplaceSettingsView').then((m) => ({ default: m.WorkplaceSettingsView }))
);
const WorkspaceIntranetHubPage = lazy(() =>
  import('@/pages/workspace/WorkspaceIntranetHubPage').then((m) => ({ default: m.WorkspaceIntranetHubPage }))
);
const AttendanceView = lazy(() =>
  import('@/capabilities/attendance').then((m) => ({ default: m.AttendanceManagementView }))
);
const BookingView = lazy(() =>
  import('@/capabilities/booking/ui/BookingCalendarView').then((m) => ({ default: m.BookingCalendarView }))
);
const SeatRoomView = lazy(() =>
  import('@/capabilities/seat_room').then((m) => ({ default: m.SeatRoomManagementView }))
);
const PassesView = lazy(() =>
  import('@/pages/passes/list').then((m) => ({ default: m.PassesListPage }))
);
const LockersView = lazy(() =>
  import('@/pages/lockers/grid').then((m) => ({ default: m.LockersGridPage }))
);
const ConsultationView = lazy(() =>
  import('@/capabilities/consultation').then((m) => ({ default: m.ConsultationRecordsView }))
);
const InventoryView = lazy(() =>
  import('@/industries/retail/components/inventory/InventoryListView').then((m) => ({ default: m.InventoryListView }))
);
const SalePosView = lazy(() =>
  import('@/industries/retail/components/sales/SalePosView').then((m) => ({ default: m.SalePosView }))
);
const ProductListView = lazy(() =>
  import('@/industries/retail/components/products/ProductListView').then((m) => ({ default: m.ProductListView }))
);
const SafetyConsentView = lazy(() =>
  import('@/capabilities/safety_consent').then((m) => ({ default: m.SafetyConsentManagementView }))
);
const TaskPipelineView = lazy(() =>
  import('@/capabilities/task_pipeline').then((m) => ({ default: m.TaskPipelineKanbanView }))
);
const TreatmentChartView = lazy(() =>
  import('@/capabilities/treatment_chart').then((m) => ({ default: m.TreatmentChartManagementView }))
);
const RentalEquipmentView = lazy(() =>
  import('@/capabilities/rental_equipment').then((m) => ({ default: m.RentalEquipmentManagementView }))
);
const MaintenanceChecklistView = lazy(() =>
  import('@/capabilities/maintenance_checklist').then((m) => ({ default: m.MaintenanceChecklistManagementView }))
);
const ShiftScheduleView = lazy(() =>
  import('@/capabilities/shift_schedule').then((m) => ({ default: m.ShiftScheduleManagementView }))
);
const CurriculumProgressView = lazy(() =>
  import('@/capabilities/curriculum_progress').then((m) => ({ default: m.CurriculumProgressManagementView }))
);
const RetentionMarketingView = lazy(() =>
  import('@/capabilities/retention_marketing').then((m) => ({ default: m.RetentionMarketingView }))
);
const KitchenDisplaySystemView = lazy(() =>
  import('@/capabilities/table_order_kds').then((m) => ({ default: m.KitchenDisplaySystemView }))
);
const DietBodyLogView = lazy(() =>
  import('@/capabilities/diet_body_log').then((m) => ({ default: m.DietBodyLogManagementView }))
);
const VehicleShuttleView = lazy(() =>
  import('@/capabilities/vehicle_shuttle').then((m) => ({ default: m.VehicleShuttleCommuteView }))
);
const CommissionPayrollView = lazy(() =>
  import('@/capabilities/commission_payroll').then((m) => ({ default: m.CommissionPayrollManagementView }))
);
const LostFoundView = lazy(() =>
  import('@/capabilities/lost_found').then((m) => ({ default: m.LostFoundManagementView }))
);
const RecipeBomView = lazy(() =>
  import('@/capabilities/recipe_bom').then((m) => ({ default: m.RecipeBomManagementView }))
);
const DigitalContractView = lazy(() =>
  import('@/capabilities/digital_contract').then((m) => ({ default: m.DigitalContractManagementView }))
);
const SeatTimerBillingView = lazy(() =>
  import('@/capabilities/seat_timer_billing').then((m) => ({ default: m.SeatTimerBillingView }))
);
const TreatmentPortfolioView = lazy(() =>
  import('@/capabilities/treatment_portfolio').then((m) => ({ default: m.TreatmentPortfolioView }))
);
const WorkOrderKanbanView = lazy(() =>
  import('@/capabilities/work_order_kanban').then((m) => ({ default: m.WorkOrderKanbanView }))
);
const WaitlistTurnQueueView = lazy(() =>
  import('@/capabilities/waitlist_turn_queue').then((m) => ({ default: m.WaitlistTurnQueueView }))
);
const DepositEscrowView = lazy(() =>
  import('@/capabilities/deposit_escrow').then((m) => ({ default: m.DepositEscrowManagementView }))
);
const EquipmentLifecycleView = lazy(() =>
  import('@/capabilities/equipment_lifecycle').then((m) => ({ default: m.EquipmentLifecycleManagementView }))
);
const PackageSplitBillingView = lazy(() =>
  import('@/capabilities/package_split_billing').then((m) => ({ default: m.PackageSplitBillingManagementView }))
);
const ExamGradeAnalyticsView = lazy(() =>
  import('@/capabilities/exam_grade_analytics').then((m) => ({ default: m.ExamGradeAnalyticsManagementView }))
);
const KioskStaffCallView = lazy(() =>
  import('@/capabilities/kiosk_staff_call').then((m) => ({ default: m.KioskStaffCallView }))
);
const MembershipReferralTreeView = lazy(() =>
  import('@/capabilities/membership_referral_tree').then((m) => ({ default: m.MembershipReferralTreeView }))
);
const HygieneHaccpLogView = lazy(() =>
  import('@/capabilities/hygiene_haccp_log').then((m) => ({ default: m.HygieneHaccpLogView }))
);
const DesktopSopRiskMatrixView = lazy(() =>
  import('@/capabilities/sop_risk_assessment').then((m) => ({ default: m.DesktopSopRiskMatrixView }))
);
const RiskApprovalInboxView = lazy(() =>
  import('@/capabilities/sop_risk_assessment').then((m) => ({ default: m.RiskApprovalInboxView }))
);
const VendorApInvoiceView = lazy(() =>
  import('@/capabilities/vendor_ap_invoice').then((m) => ({ default: m.VendorApInvoiceView }))
);
const WorkAttendancePayrollView = lazy(() =>
  import('@/capabilities/work_attendance_payroll').then((m) => ({ default: m.WorkAttendancePayrollView }))
);
const PickupOrdersKanbanView = lazy(() =>
  import('@/capabilities/pickup_orders').then((m) => ({ default: m.PickupOrdersKanbanView }))
);
const LoyaltyStampView = lazy(() =>
  import('@/capabilities/loyalty_stamp').then((m) => ({ default: m.LoyaltyStampView }))
);
const WorkplacePolicyView = lazy(() =>
  import('@/capabilities/workplace_policy').then((m) => ({ default: m.WorkplacePolicyManagementView }))
);
const FeedbacksAndHandoverView = lazy(() =>
  import('@/capabilities/feedbacks').then((m) => ({ default: m.FeedbacksAndHandoverView }))
);
const TrialFunnelKanbanView = lazy(() =>
  import('@/capabilities/trial_funnel').then((m) => ({ default: m.TrialFunnelKanbanView }))
);
const LearningJournalFeedView = lazy(() =>
  import('@/capabilities/learning_journal').then((m) => ({ default: m.LearningJournalFeedView }))
);
const LevelAssessmentView = lazy(() =>
  import('@/capabilities/level_assessment').then((m) => ({ default: m.LevelAssessmentView }))
);
const SpaceTurnaroundView = lazy(() =>
  import('@/capabilities/space_turnaround').then((m) => ({ default: m.SpaceTurnaroundView }))
);
const SupplyRestockView = lazy(() =>
  import('@/capabilities/supply_restock').then((m) => ({ default: m.SupplyRestockView }))
);
const MakeupLessonPassView = lazy(() =>
  import('@/capabilities/makeup_lesson_pass').then((m) => ({ default: m.MakeupLessonPassView }))
);
const IntakeAssessmentView = lazy(() =>
  import('@/capabilities/intake_assessment').then((m) => ({ default: m.IntakeAssessmentView }))
);
const DailyCareReportView = lazy(() =>
  import('@/capabilities/daily_care_report').then((m) => ({ default: m.DailyCareReportView }))
);
const SubstituteDispatchView = lazy(() =>
  import('@/capabilities/substitute_dispatch').then((m) => ({ default: m.SubstituteDispatchView }))
);
const EntryPassTicketView = lazy(() =>
  import('@/capabilities/entry_pass_ticket').then((m) => ({ default: m.EntryPassTicketView }))
);
const EventContestHubView = lazy(() =>
  import('@/capabilities/event_contest_hub').then((m) => ({ default: m.EventContestHubView }))
);
const FacilityIncidentReportView = lazy(() =>
  import('@/capabilities/facility_incident_report').then((m) => ({ default: m.FacilityIncidentReportView }))
);
const NpsSurveyCollectorView = lazy(() =>
  import('@/capabilities/nps_survey_collector').then((m) => ({ default: m.NpsSurveyCollectorView }))
);
const AchievementQuestBadgeView = lazy(() =>
  import('@/capabilities/achievement_quest_badge').then((m) => ({ default: m.AchievementQuestBadgeView }))
);
const ParkingValidatorView = lazy(() =>
  import('@/capabilities/parking_validator').then((m) => ({ default: m.ParkingValidatorView }))
);
const EmergencyAlertBroadcastView = lazy(() =>
  import('@/capabilities/emergency_alert_broadcast').then((m) => ({ default: m.EmergencyAlertBroadcastView }))
);
const DigitalGuestbookView = lazy(() =>
  import('@/capabilities/digital_guestbook').then((m) => ({ default: m.DigitalGuestbookView }))
);
const MboManagementView = lazy(() =>
  import('@/capabilities/mbo').then((m) => ({ default: m.MboManagementView }))
);
const ResearchProjectManagementView = lazy(() =>
  import('@/capabilities/research_project').then((m) => ({
    default: m.ResearchProjectManagementView,
  }))
);
const QualityInspectionManagementView = lazy(() =>
  import('@/capabilities/quality_inspection').then((m) => ({ default: m.QualityInspectionManagementView }))
);
const ChangeManagementView = lazy(() =>
  import('@/capabilities/change_management').then((m) => ({ default: m.ChangeManagementView }))
);
const PatentAssetManagementView = lazy(() =>
  import('@/capabilities/patent_ip_asset').then((m) => ({ default: m.PatentAssetManagementView }))
);
const LeaveManagementDashboardView = lazy(() =>
  import('@/capabilities/leave_management').then((m) => ({ default: m.LeaveManagementDashboardView }))
);
const ApprovalWorkflowWithLinkedSync = lazy(() =>
  import('@/pages/workspace/ApprovalWorkflowWithLinkedSync').then((m) => ({
    default: m.ApprovalWorkflowWithLinkedSync,
  }))
);
const UniversalResourceCalendarView = lazy(() =>
  import('@/capabilities/resources').then((m) => ({ default: m.UniversalResourceCalendarView }))
);
const GrievanceListPage = lazy(() =>
  import('@/capabilities/whistleblower_grievance').then((m) => ({ default: m.GrievanceListPage }))
);
const CapabilitySwitchboardView = lazy(() =>
  import('@/pages/settings/CapabilitySwitchboardPage').then((m) => ({ default: m.CapabilitySwitchboardPage }))
);
const DispatchListPage = lazy(() =>
  import('@/capabilities/field_dispatch').then((m) => ({ default: m.DispatchListPage }))
);
const PromotionListPage = lazy(() =>
  import('@/capabilities/promotional_deal').then((m) => ({ default: m.PromotionListPage }))
);
const WaitlistPage = lazy(() =>
  import('@/capabilities/waitlist_queue').then((m) => ({ default: m.WaitlistPage }))
);
const StudentListView = lazy(() =>
  import('@/capabilities/roster').then((m) => ({ default: m.StudentListView }))
);

function renderLazySlot(Component: ComponentType<any>): () => ReactNode {
  return () => (
    <Suspense fallback={<PageListSkeleton rows={4} />}>
      <Component />
    </Suspense>
  );
}

/**
 * 범용 업종 셸의 기본 탭 -> 뷰 렌더러 맵을 생성합니다.
 */
export function createGenericDefaultViewMap(options: {
  onNavigate: (tab: any) => void;
  enabledCaps: string[];
}): Record<string, () => ReactNode> {
  const { onNavigate, enabledCaps } = options;

  return {
    dashboard: () => <GenericDashboardView onNavigate={onNavigate} enabledCaps={enabledCaps} />,
    calendar: renderLazySlot(WorkplaceCalendarView),
    'intranet-hub': () => (
      <Suspense fallback={<PageListSkeleton rows={4} />}>
        <WorkspaceIntranetHubPage enabledCapabilityIds={enabledCaps} />
      </Suspense>
    ),
    'approval-workflow': renderLazySlot(ApprovalWorkflowWithLinkedSync),
    approvals: renderLazySlot(ApprovalWorkflowWithLinkedSync),
    students: renderLazySlot(StudentListView),
    bookings: renderLazySlot(BookingView),
    fleet: () => (
      <Suspense fallback={<PageListSkeleton rows={4} />}>
        <UniversalResourceCalendarView
          compact
          hideApprovalInbox
          hideMasterButton
          bookingMode="member"
          defaultCategory="vehicle"
        />
      </Suspense>
    ),
    grievances: renderLazySlot(GrievanceListPage),
    'seat-rooms': renderLazySlot(SeatRoomView),
    attendance: renderLazySlot(AttendanceView),
    passes: renderLazySlot(PassesView),
    lockers: renderLazySlot(LockersView),
    consultations: renderLazySlot(ConsultationView),
    'billing-invoices': () => (
      <Suspense fallback={<PageListSkeleton rows={4} />}>
        {financeViewEntries.finance()}
      </Suspense>
    ),
    ledger: () => (
      <Suspense fallback={<PageListSkeleton rows={4} />}>
        {financeViewEntries.finance()}
      </Suspense>
    ),
    wallets: () => (
      <Suspense fallback={<PageListSkeleton rows={4} />}>
        {financeViewEntries.finance()}
      </Suspense>
    ),
    sales: renderLazySlot(SalePosView),
    retail: renderLazySlot(ProductListView),
    products: renderLazySlot(ProductListView),
    inventory: renderLazySlot(InventoryView),
    consents: renderLazySlot(SafetyConsentView),
    pipelines: renderLazySlot(TaskPipelineView),
    charts: renderLazySlot(TreatmentChartView),
    rentals: renderLazySlot(RentalEquipmentView),
    maintenance: renderLazySlot(MaintenanceChecklistView),
    shifts: renderLazySlot(ShiftScheduleView),
    curriculum: renderLazySlot(CurriculumProgressView),
    retention: renderLazySlot(RetentionMarketingView),
    kds: renderLazySlot(KitchenDisplaySystemView),
    'diet-body-log': renderLazySlot(DietBodyLogView),
    shuttle: renderLazySlot(VehicleShuttleView),
    'commission-payroll': renderLazySlot(CommissionPayrollView),
    'lost-found': renderLazySlot(LostFoundView),
    'recipe-bom': renderLazySlot(RecipeBomView),
    contracts: renderLazySlot(DigitalContractView),
    'seat-timers': renderLazySlot(SeatTimerBillingView),
    portfolio: renderLazySlot(TreatmentPortfolioView),
    'work-orders': renderLazySlot(WorkOrderKanbanView),
    'turn-queue': renderLazySlot(WaitlistTurnQueueView),
    'deposit-escrow': renderLazySlot(DepositEscrowView),
    'equipment-lifecycle': renderLazySlot(EquipmentLifecycleView),
    'package-billing': renderLazySlot(PackageSplitBillingView),
    'grade-analytics': renderLazySlot(ExamGradeAnalyticsView),
    'staff-call': renderLazySlot(KioskStaffCallView),
    'family-tree': renderLazySlot(MembershipReferralTreeView),
    'hygiene-log': renderLazySlot(HygieneHaccpLogView),
    'sop-risk': renderLazySlot(DesktopSopRiskMatrixView),
    'risk-approvals': renderLazySlot(RiskApprovalInboxView),
    'vendor-ap': renderLazySlot(VendorApInvoiceView),
    'work-payroll': renderLazySlot(WorkAttendancePayrollView),
    'pickup-orders': renderLazySlot(PickupOrdersKanbanView),
    'loyalty-stamps': renderLazySlot(LoyaltyStampView),
    policies: renderLazySlot(WorkplacePolicyView),
    handover: renderLazySlot(FeedbacksAndHandoverView),
    feedbacks: renderLazySlot(FeedbacksAndHandoverView),
    incidents: renderLazySlot(FeedbacksAndHandoverView),
    'trial-funnel': renderLazySlot(TrialFunnelKanbanView),
    'learning-journal': renderLazySlot(LearningJournalFeedView),
    'level-assessment': renderLazySlot(LevelAssessmentView),
    'space-turnaround': renderLazySlot(SpaceTurnaroundView),
    'supply-restock': renderLazySlot(SupplyRestockView),
    'makeup-lesson-pass': renderLazySlot(MakeupLessonPassView),
    'intake-assessment': renderLazySlot(IntakeAssessmentView),
    'daily-care-report': renderLazySlot(DailyCareReportView),
    'substitute-dispatch': renderLazySlot(SubstituteDispatchView),
    'entry-pass-ticket': renderLazySlot(EntryPassTicketView),
    'event-contest-hub': renderLazySlot(EventContestHubView),
    'facility-incident-report': renderLazySlot(FacilityIncidentReportView),
    'nps-survey-collector': renderLazySlot(NpsSurveyCollectorView),
    'achievement-quest-badge': renderLazySlot(AchievementQuestBadgeView),
    'parking-validator': renderLazySlot(ParkingValidatorView),
    'emergency-broadcast': renderLazySlot(EmergencyAlertBroadcastView),
    'digital-guestbook': renderLazySlot(DigitalGuestbookView),
    mbo: renderLazySlot(MboManagementView),
    'lab-projects': renderLazySlot(ResearchProjectManagementView),
    'research-projects': renderLazySlot(ResearchProjectManagementView),
    quality: renderLazySlot(QualityInspectionManagementView),
    'change-management': renderLazySlot(ChangeManagementView),
    'patent-ip-asset': renderLazySlot(PatentAssetManagementView),
    'leave-management': renderLazySlot(LeaveManagementDashboardView),
    capabilities: renderLazySlot(CapabilitySwitchboardView),
    'menu-visibility': renderLazySlot(CapabilitySwitchboardView),
    dispatch: renderLazySlot(DispatchListPage),
    'field-dispatch': renderLazySlot(DispatchListPage),
    promotions: renderLazySlot(PromotionListPage),
    'promotional-deals': renderLazySlot(PromotionListPage),
    turnaround: renderLazySlot(SpaceTurnaroundView),
    waitlist: renderLazySlot(WaitlistPage),
    'waitlist-queue': renderLazySlot(WaitlistPage),
    leads: renderLazySlot(TrialFunnelKanbanView),
    ...Object.fromEntries(
      Object.entries(CAPABILITY_LIST_VIEWS).map(([tab, { View }]) => [
        tab,
        renderLazySlot(View),
      ])
    ),
    ...financeViewEntries,
    settings: renderLazySlot(WorkplaceSettingsView),
    ...accountViewEntry,
  };
}
