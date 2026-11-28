/**
 * UI 일관성 정적 검사기 (UI-CONSISTENCY-GUARD)
 *
 * 앱 전반의 UI 일관성과 웹 접근성(A11y), 키보드 트랩 및 반응형 디자인 보장을 위해
 * 1) 개별 화면/컴포넌트에서 인라인으로 'fixed inset-0' 팝업을 직접 구현하는 것을 금지 (@/shared/components/ui/Modal 의무화)
 * 2) 인라인 <table> 태그를 직접 작성하는 것을 금지
 *    (목록: StandardListView / 기타 표: StandardDataTable·ResponsiveTable 의무화)
 * 3) src/capabilities 신규 raw <button>/<input> 금지
 *    (Button / Input·FormField 의무화; hidden·checkbox·radio 입력은 예외)
 * 4) 로컬 getStatusBadge / 파스텔 상태 칩 금지 (StatusBadge SSOT)
 * 5) 가시 텍스트 로딩 카피(“불러오는 중…” 등) 금지 — PageListSkeleton/ListLoadingSkeleton 의무
 * 6) Money / showToast.error / confirm·alert 레시피 강제
 * 7) Hub 셸 선언(MasterDetail | ALLOWED_TAB_SHELL) · SettingsNavTile 타일 SSOT
 *
 * 실행: node scripts/check-ui-consistency.mjs [--self-test]
 */

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const srcDir = join(root, 'src');

function toPosix(p) {
  return relative(root, p).replace(/\\/g, '/');
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
      continue;
    }
    if (/\.(tsx|jsx)$/.test(entry.name) && !/\.test\.(tsx|jsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

/**
 * 인라인 모달 허용 목록 (정당한 사유가 있는 저수준/특수 컴포넌트: 전체화면 키오스크, 사이드 드로어 등)
 */
export const ALLOWED_MODAL_FILES = new Set([
  'src/shared/components/ui/Modal.tsx',
  'src/shared/components/ui/FormModal.tsx',
  'src/shared/components/ConfirmDialog.tsx',
  'src/shared/components/ToastContainer.tsx',
  'src/shared/components/OnboardingWizard.tsx',
  'src/shared/components/notifications/NotificationDrawer.tsx',
  'src/shared/components/commandPalette/AppDrawer.tsx',
  'src/shared/components/commandPalette/GlobalCommandPalette.tsx',
  'src/shared/components/layout/ModuleBottomNav.tsx',
  'src/components/layout/MobileBottomDock.tsx',
  'src/industries/piano/components/kiosk/LobbyAttendanceKioskView.tsx',
  'src/industries/piano/components/quickAction/PianoQuickActionBottomSheet.tsx',
  'src/components/kiosk/KioskPinExitModal.tsx',
  'src/pages/workspace/CompanyAppLauncherDashboard.tsx',
]);

/**
 * 기존 레거시 인라인 모달 파일 베이스라인 (잔여 0건 달성)
 */
export const LEGACY_MODAL_BASELINE = new Set([]);

/**
 * fixed inset-0 오버레이 레거시 베이스라인.
 * role=dialog 유무와 무관하게 인라인 오버레이를 신규로 금지한다.
 * 점진 이주 시 파일 경로를 이 Set에서 제거한다.
 */
export const LEGACY_OVERLAY_BASELINE = new Set([
  'src/capabilities/approval_workflow/ui/ApprovalDraftModal.tsx',
  'src/capabilities/approval_workflow/ui/ApprovalWorkflowManagementView.tsx',
  'src/capabilities/attendance/ui/PinCheckInKioskView.tsx',
  'src/capabilities/billing/components/tuition/TuitionReceiptModal.tsx',
  'src/capabilities/billing/finance/components/ExpenseManagementView.tsx',
  'src/capabilities/billing/finance/components/IncomeManagementView.tsx',
  'src/capabilities/billing_invoicing/ui/BillingInvoicingView.tsx',
  'src/capabilities/change_management/ui/ChangeManagementView.tsx',
  'src/capabilities/commission_payroll/components/CommissionPayrollManagementView.tsx',
  'src/capabilities/commission_payroll/ui/InstructorContractModal.tsx',
  'src/capabilities/deposit_escrow/components/DepositEscrowManagementView.tsx',
  'src/capabilities/diet_body_log/components/DietBodyLogManagementView.tsx',
  'src/capabilities/digital_contract/components/DigitalContractManagementView.tsx',
  'src/capabilities/electronic_lab_notebook/ui/ElectronicLabNotebookManagementView.tsx',
  'src/capabilities/equipment_lifecycle/components/EquipmentLifecycleManagementView.tsx',
  'src/capabilities/exam_grade_analytics/components/ExamGradeAnalyticsManagementView.tsx',
  'src/capabilities/field_dispatch/components/DispatchListPage.tsx',
  'src/capabilities/franchise_supervision/components/FranchiseSupervisionListPage.tsx',
  'src/capabilities/hazardous_substance_msds/ui/HazardousSubstanceManagementView.tsx',
  'src/capabilities/hazardous_waste_log/components/HazardousWasteListPage.tsx',
  'src/capabilities/instructor_match/ui/InstructorProfileModal.tsx',
  'src/capabilities/inventory/components/InventoryManagementView.tsx',
  'src/capabilities/key_access_control/components/KeyAccessListPage.tsx',
  'src/capabilities/learning_journal/ui/LearningJournalFeedView.tsx',
  'src/capabilities/leave_management/ui/LeaveApprovalInboxView.tsx',
  'src/capabilities/leave_management/ui/LeaveManagementLedgerView.tsx',
  'src/capabilities/leave_management/ui/LeaveRequestModal.tsx',
  'src/capabilities/level_assessment/ui/LevelAssessmentView.tsx',
  'src/capabilities/locker/ui/LockerManagementView.tsx',
  'src/capabilities/locker_emergency_override/components/LockerOverrideListPage.tsx',
  'src/capabilities/lost_found/components/LostFoundManagementView.tsx',
  'src/capabilities/maintenance_checklist/ui/MaintenanceChecklistManagementView.tsx',
  'src/capabilities/mbo/ui/MboEvaluationMatrixView.tsx',
  'src/capabilities/mbo/ui/MboManagementView.tsx',
  'src/capabilities/mbo/ui/MboPlanApprovalModal.tsx',
  'src/capabilities/mbo/ui/MboQuarterlyReviewForm.tsx',
  'src/capabilities/mbo/ui/MboReviseGoalModal.tsx',
  'src/capabilities/mbo/ui/TeamWeeklyWorkloadView.tsx',
  'src/capabilities/mbo/ui/WorkloadThresholdSettingsModal.tsx',
  'src/capabilities/nda_privacy_audit/components/PrivacyAuditListPage.tsx',
  'src/capabilities/onboarding_checklist/components/OnboardingListPage.tsx',
  'src/capabilities/package_split_billing/components/PackageSplitBillingManagementView.tsx',
  'src/capabilities/passes/ui/PassesManagementView.tsx',
  'src/capabilities/patent_ip_asset/ui/PatentAssetManagementView.tsx',
  'src/capabilities/petty_cash_expense/components/PettyCashListPage.tsx',
  'src/capabilities/prepaid_tax_withholding/components/TaxWithholdingListPage.tsx',
  'src/capabilities/promotional_deal/components/PromotionFormModal.tsx',
  'src/capabilities/quality_inspection/ui/QualityInspectionManagementView.tsx',
  'src/capabilities/rental_equipment/ui/RentalEquipmentManagementView.tsx',
  'src/capabilities/research_project/ui/ResearchProjectManagementView.tsx',
  'src/capabilities/resources/ui/ResourceApprovalInboxView.tsx',
  'src/capabilities/resources/ui/ResourceMasterSettingsModal.tsx',
  'src/capabilities/resources/ui/ResourceReservationRequestModal.tsx',
  'src/capabilities/roster/components/report/StudentGrowthReportModal.tsx',
  'src/capabilities/royalty_profit_share/components/ProfitShareListPage.tsx',
  'src/capabilities/safety_consent/ui/SafetyConsentManagementView.tsx',
  'src/capabilities/safety_work_permit/ui/SafetyWorkPermitManagementView.tsx',
  'src/capabilities/scheduling/components/CourseOpenScheduleModal.tsx',
  'src/capabilities/scheduling/components/classes/ClassManagementView.tsx',
  'src/capabilities/scheduling/components/timetable/WeeklyTimetableView.tsx',
  'src/capabilities/service_warranty_claim/components/WarrantyClaimListPage.tsx',
  'src/capabilities/shift_schedule/ui/ShiftScheduleManagementView.tsx',
  'src/capabilities/shuttle_dispatch/ui/ShuttleRoutesPage.tsx',
  'src/capabilities/skills_matrix_cert/components/SkillsMatrixListPage.tsx',
  'src/capabilities/sound_broadcast_schedule/components/SoundBroadcastListPage.tsx',
  'src/capabilities/sublease_space_contract/components/SubleaseListPage.tsx',
  'src/capabilities/supply_restock/ui/ProcurementVettingQueueView.tsx',
  'src/capabilities/supply_restock/ui/PurchaseContractPackageModal.tsx',
  'src/capabilities/supply_restock/ui/PurchaseOrderDocumentView.tsx',
  'src/capabilities/supply_restock/ui/PurchaseRequisitionFormModal.tsx',
  'src/capabilities/supply_restock/ui/SupplyRestockView.tsx',
  'src/capabilities/table_order_kds/components/KitchenDisplaySystemView.tsx',
  'src/capabilities/task_pipeline/ui/TaskPipelineKanbanView.tsx',
  'src/capabilities/treatment_chart/ui/TreatmentChartManagementView.tsx',
  'src/capabilities/trial_funnel/ui/TrialFunnelKanbanView.tsx',
  'src/capabilities/uniform_safety_gear/components/UniformGearListPage.tsx',
  'src/capabilities/vehicle_mileage_log/ui/VehicleMileageLogManagementView.tsx',
  'src/capabilities/vehicle_shuttle/ui/StaffShuttleRideRequestModal.tsx',
  'src/capabilities/waitlist_queue/components/WaitlistPage.tsx',
  'src/capabilities/whistleblower_grievance/components/GrievanceListPage.tsx',
  'src/capabilities/workplace_policy/ui/WorkplacePolicyManagementView.tsx',
  'src/components/layout/Header.tsx',
  'src/components/security/ExportProtectionModal.tsx',
  'src/components/staff/StaffInviteQrModal.tsx',
  'src/core/auth/components/CustomerQrDrawer.tsx',
  'src/core/auth/components/StoreClaimModal.tsx',
  'src/core/customer/components/CustomerTransferModal.tsx',
  'src/core/locations/HeaderLocationControl.tsx',
  'src/core/notifications/components/AnnouncementBannerView.tsx',
  'src/core/notifications/components/NotificationDrawer.tsx',
  'src/core/organizations/CreateOrganizationWizard.tsx',
  'src/core/organizations/RoleContextSwitcher.tsx',
  'src/core/organizations/components/OrganizationSettingsCards.tsx',
  'src/core/search/components/OmniSearchModal.tsx',
  'src/industries/piano/components/attendance/AbsentReasonModal.tsx',
  'src/industries/piano/components/lessons/LessonRecordsView.tsx',
  'src/industries/piano/components/practice/PracticeRecordsView.tsx',
  'src/industries/piano/components/quickAction/PianoFloatingActionMenu.tsx',
  'src/industries/piano/components/recitals/RecitalManagementView.tsx',
  'src/industries/piano/components/resources/ResourceManagementView.tsx',
  'src/industries/piano/components/schedule/PianoTimetableStudentPicker.tsx',
  'src/industries/piano/components/students/detail/PianoInlineVideoModal.tsx',
  'src/industries/piano/components/textbooks/NewSaleModal.tsx',
  'src/industries/piano/components/textbooks/StockAdjustModal.tsx',
  'src/industries/piano/components/textbooks/TextbookFormModal.tsx',
  'src/industries/piano/components/textbooks/TextbookPaymentModal.tsx',
  'src/industries/piano/components/textbooks/TextbookReceiptModal.tsx',
  'src/modules/parent/GuardianLinkInviteModal.tsx',
  'src/modules/parent/components/GuardianLinkQrScanner.tsx',
  'src/modules/parent/views/ParentTuitionView.tsx',
  'src/pages/admin/components/ManualPaymentModal.tsx',
  'src/pages/admin/components/TenantAddonManagerModal.tsx',
  'src/pages/members/MemberList.tsx',
  'src/pages/settings/DynamicRoleSettingsPage.tsx',
  'src/pages/settings/OwnershipTransferCard.tsx',
  'src/pages/settings/RolesPage.tsx',
  'src/shared/components/layout/ModuleBottomNav.tsx',
])

/**
 * 허용된 테이블 기반 컴포넌트
 */
export const ALLOWED_TABLE_FILES = new Set([
  "src/shared/components/ui/StandardDataTable.tsx",
  "src/shared/components/ui/ResponsiveTable.tsx",
  "src/shared/components/receipt/PrintReceipt.tsx",
  "src/components/counter/VirtualRows.tsx"
]);

/**
 * 기존 레거시 테이블 파일 베이스라인 (Phase 2~3에서 StandardDataTable로 점진 전환 예정)
 */
export const LEGACY_TABLE_BASELINE = new Set([
  "src/capabilities/achievement_quest_badge/ui/AchievementQuestBadgeView.tsx",
  "src/capabilities/approval_workflow/ui/ApprovalRequestTable.tsx",
  "src/capabilities/billing/components/tuition/TuitionReceiptModal.tsx",
  "src/capabilities/billing/finance/components/ExecutiveAnalyticsHubView.tsx",
  "src/capabilities/billing/finance/components/ExpenseManagementView.tsx",
  "src/capabilities/billing/finance/components/IncomeManagementView.tsx",
  "src/capabilities/billing/finance/components/TeacherPayrollList.tsx",
  "src/capabilities/billing_invoicing/ui/BillingInvoicingView.tsx",
  "src/capabilities/commission_payroll/components/CommissionPayrollManagementView.tsx",
  "src/capabilities/commission_payroll/ui/InstructorCommissionSettlementView.tsx",
  "src/capabilities/diet_body_log/components/DietBodyLogManagementView.tsx",
  "src/capabilities/digital_guestbook/ui/DigitalGuestbookView.tsx",
  "src/capabilities/emergency_alert_broadcast/ui/EmergencyAlertBroadcastView.tsx",
  "src/capabilities/entry_pass_ticket/ui/EntryPassTicketView.tsx",
  "src/capabilities/event_contest_hub/ui/EventContestHubView.tsx",
  "src/capabilities/facility_incident_report/ui/FacilityIncidentReportView.tsx",
  "src/capabilities/field_audit_trail/components/FieldAuditListPage.tsx",
  "src/capabilities/field_dispatch/components/DispatchListPage.tsx",
  "src/capabilities/fixed_asset_depreciation/components/FixedAssetListPage.tsx",
  "src/capabilities/franchise_supervision/components/FranchiseSupervisionListPage.tsx",
  "src/capabilities/hazardous_waste_log/components/HazardousWasteListPage.tsx",
  "src/capabilities/hygiene_haccp_log/components/HygieneHaccpLogView.tsx",
  "src/capabilities/intake_assessment/ui/IntakeAssessmentView.tsx",
  "src/capabilities/inventory/components/InventoryManagementView.tsx",
  "src/capabilities/key_access_control/components/KeyAccessListPage.tsx",
  "src/capabilities/leave_management/ui/LeaveManagementLedgerView.tsx",
  "src/capabilities/locker_emergency_override/components/LockerOverrideListPage.tsx",
  "src/capabilities/lost_found/components/LostFoundManagementView.tsx",
  "src/capabilities/makeup_lesson_pass/ui/MakeupLessonPassView.tsx",
  "src/capabilities/mbo/ui/MboYearlyCapacityForecastView.tsx",
  "src/capabilities/meal_survey/ui/MealSurveyManagePage.tsx",
  "src/capabilities/meal_survey/ui/MealSurveyMyView.tsx",
  "src/capabilities/media_asset_dam/components/MediaDamListPage.tsx",
  "src/capabilities/membership_referral_tree/components/MembershipReferralTreeView.tsx",
  "src/capabilities/mentor_mentee_match/components/MentorMenteeListPage.tsx",
  "src/capabilities/nda_privacy_audit/components/PrivacyAuditListPage.tsx",
  "src/capabilities/nps_survey_collector/ui/NpsSurveyCollectorView.tsx",
  "src/capabilities/office_supply_request/ui/OfficeSupplyManagePage.tsx",
  "src/capabilities/parking_validator/ui/ParkingValidatorView.tsx",
  "src/capabilities/petty_cash_expense/components/PettyCashListPage.tsx",
  "src/capabilities/prepaid_tax_withholding/components/TaxWithholdingListPage.tsx",
  "src/capabilities/procurement_3way_match/components/Procurement3WayListPage.tsx",
  "src/capabilities/promotional_deal/components/PromotionListPage.tsx",
  "src/capabilities/quality_inspection/ui/QualityInspectionManagementView.tsx",
  "src/capabilities/recipe_bom/components/RecipeBomManagementView.tsx",
  "src/capabilities/rental_equipment/ui/RentalEquipmentManagementView.tsx",
  "src/capabilities/roster/components/StudentBulkImportModal.tsx",
  "src/capabilities/roster/components/StudentListView.tsx",
  "src/capabilities/royalty_profit_share/components/ProfitShareListPage.tsx",
  "src/capabilities/safety_consent/ui/SafetyConsentManagementView.tsx",
  "src/capabilities/service_warranty_claim/components/WarrantyClaimListPage.tsx",
  "src/capabilities/shift_schedule/ui/ShiftScheduleManagementView.tsx",
  "src/capabilities/shuttle_dispatch/ui/ShuttleRosterPage.tsx",
  "src/capabilities/shuttle_dispatch/ui/ShuttleRoutesPage.tsx",
  "src/capabilities/simple_pl_cashflow/components/SimplePlCashflowListPage.tsx",
  "src/capabilities/sop_risk_assessment/components/SopRiskAssessmentView.tsx",
  "src/capabilities/sop_risk_assessment/components/SopStepMatrixTable.tsx",
  "src/capabilities/sound_broadcast_schedule/components/SoundBroadcastListPage.tsx",
  "src/capabilities/study_group_study_hall/components/StudyGroupListPage.tsx",
  "src/capabilities/sublease_space_contract/components/SubleaseListPage.tsx",
  "src/capabilities/supply_restock/ui/ProcurementVettingQueueView.tsx",
  "src/capabilities/supply_restock/ui/PurchaseOrderDocumentView.tsx",
  "src/capabilities/supply_restock/ui/SupplyRestockView.tsx",
  "src/capabilities/uniform_safety_gear/components/UniformGearListPage.tsx",
  "src/capabilities/vehicle_mileage_log/ui/VehicleMileageLogManagementView.tsx",
  "src/capabilities/vendor_ap_invoice/components/VendorApInvoiceView.tsx",
  "src/capabilities/vendor_scorecard/components/VendorScorecardListPage.tsx",
  "src/capabilities/vip_concierge_preference/components/VipConciergeListPage.tsx",
  "src/capabilities/waitlist_queue/components/WaitlistPage.tsx",
  "src/capabilities/whistleblower_grievance/components/GrievanceListPage.tsx",
  "src/capabilities/work_attendance_payroll/components/WorkAttendancePayrollView.tsx",
  "src/core/customer/components/PracticeRoomStatusGrid.tsx",
  "src/core/legal/legalContent.tsx",
  "src/core/locations/components/BranchConsolidationHqView.tsx",
  "src/core/staff/components/TeacherManagementView.tsx",
  "src/industries/piano/components/consultations/PianoConsultationHubView.tsx",
  "src/industries/piano/components/practice/PracticeRecordsView.tsx",
  "src/industries/piano/components/practiceRooms/PracticeRoomCalendarPanel.tsx",
  "src/industries/piano/components/songProgress/DirectorApprovalModal.tsx",
  "src/industries/piano/components/textbooks/tabs/TextbookHistoryTab.tsx",
  "src/industries/piano/components/textbooks/tabs/TextbookPaymentsTab.tsx",
  "src/industries/piano/components/textbooks/tabs/TextbookSalesTab.tsx",
  "src/industries/piano/components/textbooks/TextbookReceiptModal.tsx",
  "src/industries/retail/components/customers/RetailCustomerPointsPanel.tsx",
  "src/industries/retail/components/inventory/InventoryListView.tsx",
  "src/industries/retail/components/products/ProductBulkImportModal.tsx",
  "src/industries/retail/components/products/ProductListView.tsx",
  "src/industries/retail/components/sales/SaleHistoryView.tsx",
  "src/pages/admin/SuperAdminTenantsPage.tsx",
  "src/pages/members/MemberList.tsx",
  "src/shared/components/declarative/AutoDataTable.tsx",
  "src/shared/components/ui/ResponsiveTable.tsx",
  "src/shared/components/ui/StandardDataTable.tsx"
]);







/**
 * 세그먼트(탭) 허브 — MasterDetail 대상 아님.
 * 신규 세그먼트 허브는 이 Set에 등록한다.
 */
export const ALLOWED_TAB_SHELL_HUBS = new Set([
  'src/capabilities/billing/finance/components/ExecutiveAnalyticsHubView.tsx',
  'src/capabilities/billing/finance/components/FinanceHubView.tsx',
  'src/capabilities/booking/ui/BookingCustomerHubView.tsx',
  'src/capabilities/booking/ui/BookingScheduleHubView.tsx',
  'src/capabilities/event_contest_hub/ui/EventContestHubView.tsx',
  'src/capabilities/finance/components/FinanceHubView.tsx',
  'src/capabilities/scheduling/components/schedule/ClassScheduleHubView.tsx',
  'src/core/customer/components/CustomerHubView.tsx',
  'src/core/organizations/components/SettingsHubView.tsx',
  'src/industries/daycare/components/DaycareCareHubView.tsx',
  'src/industries/piano/components/lessons/LessonsHubView.tsx',
  'src/industries/pilates/components/PilatesCustomerHubView.tsx',
  'src/industries/pilates/components/PilatesScheduleHubView.tsx',
  'src/industries/retail/components/staff/RetailStaffHubView.tsx',
  'src/pages/workspace/WorkspaceIntranetHubPage.tsx',
]);

/** 설정 바로가기 커스텀 타일 레거시(이주 시 제거). 현재 0건. */
export const LEGACY_SETTINGS_TILE_BASELINE = new Set([]);

/** 목록+상세 허브인데 MasterDetail 미적용 레거시(이주 시 제거). 현재 0건. */
export const LEGACY_HUB_MASTER_DETAIL_BASELINE = new Set([]);

/** capability *ListPage.tsx 인데 StandardListView 미사용 레거시. 현재 0건. */
export const LEGACY_LISTPAGE_BASELINE = new Set([]);

/**
 * LEGACY_* baseline 상한(재발방지).
 * - size > cap: baseline 팽창(우회) 금지 → 코드 수정
 * - size < cap: 이주 후 CAP 미갱신 → CAP을 size로 낮출 것
 * 절대 size만 늘리거나 CAP만 올리지 않는다.
 */
export const UI_LEGACY_BASELINE_CAPS = Object.freeze({
  LEGACY_MODAL_BASELINE: 0,
  LEGACY_OVERLAY_BASELINE: 117,
  LEGACY_TABLE_BASELINE: 93,
  LEGACY_RAW_BUTTON_BASELINE: 181,
  LEGACY_RAW_INPUT_BASELINE: 124,
  LEGACY_STATUS_CHIP_BASELINE: 41,
  LEGACY_TEXT_LOADING_BASELINE: 54,
  LEGACY_RAW_MONEY_BASELINE: 53,
  LEGACY_RAW_TOAST_ERROR_BASELINE: 0,
  LEGACY_SETTINGS_TILE_BASELINE: 0,
  LEGACY_HUB_MASTER_DETAIL_BASELINE: 0,
  LEGACY_LISTPAGE_BASELINE: 0,
});

export const LEGACY_RAW_MONEY_BASELINE = new Set([
  "src/capabilities/billing/components/tuition/TuitionInvoiceShareModal.tsx",
  "src/capabilities/budget_ceiling_quota/components/BudgetCeilingListPage.tsx",
  "src/capabilities/commission_payroll/ui/InstructorCommissionSettlementView.tsx",
  "src/capabilities/deposit_escrow/components/DepositEscrowManagementView.tsx",
  "src/capabilities/digital_contract/components/DigitalContractManagementView.tsx",
  "src/capabilities/energy_utility_meter/components/UtilityMeterListPage.tsx",
  "src/capabilities/equipment_lifecycle/components/EquipmentLifecycleManagementView.tsx",
  "src/capabilities/event_contest_hub/ui/EventContestHubView.tsx",
  "src/capabilities/inventory/components/InventoryManagementView.tsx",
  "src/capabilities/ledger_simple/ui/LedgerClosingView.tsx",
  "src/capabilities/loyalty_stamp/components/LoyaltyStampView.tsx",
  "src/capabilities/membership_referral_tree/components/MembershipReferralTreeView.tsx",
  "src/capabilities/package_split_billing/components/PackageSplitBillingManagementView.tsx",
  "src/capabilities/passes/ui/PassesManagementView.tsx",
  "src/capabilities/patent_ip_asset/ui/PatentAssetManagementView.tsx",
  "src/capabilities/petty_cash_expense/components/PettyCashListPage.tsx",
  "src/capabilities/pickup_orders/components/PickupOrdersKanbanView.tsx",
  "src/capabilities/prepaid_tax_withholding/components/TaxWithholdingListPage.tsx",
  "src/capabilities/recipe_bom/components/RecipeBomManagementView.tsx",
  "src/capabilities/roster/components/StudentFormModal.tsx",
  "src/capabilities/roster/components/form/StudentAdvancedSection.tsx",
  "src/capabilities/roster/components/form/StudentFormPostSave.tsx",
  "src/capabilities/seat_timer_billing/components/SeatTimerBillingView.tsx",
  "src/capabilities/shift_schedule/ui/ShiftScheduleManagementView.tsx",
  "src/capabilities/substitute_dispatch/ui/SubstituteDispatchView.tsx",
  "src/capabilities/supply_restock/ui/ProcurementVettingQueueView.tsx",
  "src/capabilities/supply_restock/ui/PurchaseContractPackageModal.tsx",
  "src/capabilities/supply_restock/ui/PurchaseOrderDocumentView.tsx",
  "src/capabilities/supply_restock/ui/PurchaseRequisitionFormModal.tsx",
  "src/capabilities/supply_restock/ui/SupplyRestockView.tsx",
  "src/capabilities/table_order_kds/components/KitchenDisplaySystemView.tsx",
  "src/capabilities/treatment_chart/ui/TreatmentChartManagementView.tsx",
  "src/capabilities/treatment_portfolio/components/TreatmentPortfolioView.tsx",
  "src/capabilities/vehicle_mileage_log/ui/VehicleMileageLogManagementView.tsx",
  "src/capabilities/work_attendance_payroll/components/WorkAttendancePayrollView.tsx",
  "src/core/locations/components/BranchConsolidationHqView.tsx",
  "src/industries/piano/components/dashboard/director/DirectorInteractiveOnboardingWizard.tsx",
  "src/industries/piano/components/dashboard/director/PianoDirector3SecBriefingCard.tsx",
  "src/industries/piano/components/family/FamilyBundlePaymentModal.tsx",
  "src/industries/piano/components/family/PianoFamilyManagementView.tsx",
  "src/industries/piano/components/textbooks/NewSaleModal.tsx",
  "src/industries/piano/components/textbooks/StockAdjustModal.tsx",
  "src/industries/piano/components/textbooks/TextbookPaymentModal.tsx",
  "src/industries/piano/components/textbooks/TextbookReceiptModal.tsx",
  "src/industries/piano/components/textbooks/tabs/TextbookInventoryTab.tsx",
  "src/pages/admin/components/ManualPaymentModal.tsx",
  "src/pages/admin/components/TenantAddonManagerModal.tsx",
  "src/shared/components/events/FirstBirthdayEventDetailModal.tsx",
  "src/shared/components/events/PlannerAvailabilityCalendar.tsx",
  "src/shared/components/events/PlannerSettlementDashboard.tsx",
  "src/shared/components/events/PlannerVenueDirectory.tsx",
  "src/shared/components/events/VenueProfileSettingCard.tsx",
  "src/shared/components/receipt/PrintReceipt.tsx",
]);
export const LEGACY_RAW_TOAST_ERROR_BASELINE = new Set([
]);



export const LEGACY_TEXT_LOADING_BASELINE = new Set([
  "src/App.tsx",
  "src/app/industry/GenericIndustryShell.tsx",
  "src/app/industry/IndustryAppRouter.tsx",
  "src/core/activities/components/UniversalActivityTimelineView.tsx",
  "src/core/address/components/AddressSearchModal.tsx",
  "src/core/customer/CustomerJoinRequestsPanel.tsx",
  "src/core/customer/CustomerNoticesView.tsx",
  "src/core/customer/CustomerPracticeRoomView.tsx",
  "src/core/customer/CustomerSignUpFlow.tsx",
  "src/core/notifications/components/NotificationDrawer.tsx",
  "src/core/organizations/OrganizationSelector.tsx",
  "src/core/organizations/components/AuthorizationGrantsCard.tsx",
  "src/core/organizations/components/FieldDefinitionsSettingsCard.tsx",
  "src/core/organizations/components/PolicySettingsCard.tsx",
  "src/core/public/PublicBookingSection.tsx",
  "src/core/public/PublicOrgLanding.tsx",
  "src/core/staff/components/TeacherManagementView.tsx",
  "src/industries/bath/viewMap.tsx",
  "src/industries/piano/components/consultations/PianoConsultationHubView.tsx",
  "src/industries/piano/components/dashboard/director/DirectorTodayStampSection.tsx",
  "src/industries/piano/components/practice/PracticeRecordsView.tsx",
  "src/industries/piano/components/practiceRooms/PracticeRoomCalendarPanel.tsx",
  "src/industries/piano/components/songProgress/DirectorApprovalModal.tsx",
  "src/industries/piano/components/songProgress/ParentStudentStampView.tsx",
  "src/industries/piano/components/songProgress/StudentStampBoard.tsx",
  "src/industries/piano/viewMap.tsx",
  "src/industries/retail/components/customers/RetailCustomerListPanel.tsx",
  "src/industries/retail/components/customers/RetailCustomerPointsPanel.tsx",
  "src/industries/retail/components/inventory/InventoryListView.tsx",
  "src/industries/retail/components/products/ProductCategoryManageModal.tsx",
  "src/industries/retail/components/products/ProductListView.tsx",
  "src/industries/retail/components/sales/SaleDetailModal.tsx",
  "src/industries/retail/components/sales/SaleHistoryView.tsx",
  "src/industries/retail/components/sales/SalePosView.tsx",
  "src/industries/retail/components/sales/SaleQuickReturnModal.tsx",
  "src/industries/retail/components/settings/RetailWarehouseSettingsView.tsx",
  "src/industries/retail/viewMap.tsx",
  "src/industries/skin/components/retail/SkinRetailView.tsx",
  "src/modules/parent/ParentShell.tsx",
  "src/modules/parent/views/ParentNoticesView.tsx",
  "src/modules/parent/views/RetailCustomerHome.tsx",
  "src/modules/parent/views/RetailCustomerPointsView.tsx",
  "src/modules/parent/views/RetailCustomerPurchasesView.tsx",
  "src/pages/admin/SuperAdminTenantsPage.tsx",
  "src/pages/members/MemberList.tsx",
  "src/pages/organization/OrganizationTreePage.tsx",
  "src/pages/public/PublicStoreLandingPage.tsx",
  "src/pages/settings/RolesPage.tsx",
  "src/pages/students/show.tsx",
  "src/pages/workspace/WorkspaceResourcesPage.tsx",
  "src/shared/components/LoadingScreen.tsx",
  "src/shared/components/PluginErrorBoundary.tsx",
  "src/shared/components/declarative/AutoDataTable.tsx",
  "src/shared/components/ui/StandardListView.tsx",
]);

export const LEGACY_STATUS_CHIP_BASELINE = new Set([
  "src/capabilities/billing/ui/PassManagementView.tsx",
  "src/capabilities/commission_payroll/ui/InstructorCommissionSettlementView.tsx",
  "src/capabilities/curriculum_progress/components/CurriculumProgressManagementView.tsx",
  "src/capabilities/diet_body_log/components/DietBodyLogManagementView.tsx",
  "src/capabilities/hygiene_haccp_log/components/HygieneHaccpLogView.tsx",
  "src/capabilities/inventory/components/InventoryManagementView.tsx",
  "src/capabilities/level_assessment/ui/LevelAssessmentView.tsx",
  "src/capabilities/lost_found/components/LostFoundManagementView.tsx",
  "src/capabilities/loyalty_stamp/components/LoyaltyStampView.tsx",
  "src/capabilities/mbo/ui/MboEvaluationMatrixView.tsx",
  "src/capabilities/mbo/ui/MboQuarterlyReviewForm.tsx",
  "src/capabilities/quality_inspection/ui/QualityInspectionManagementView.tsx",
  "src/capabilities/resources/ui/ResourceApprovalInboxView.tsx",
  "src/capabilities/roster/components/ParentInviteShareModal.tsx",
  "src/capabilities/roster/components/form/StudentAdvancedSection.tsx",
  "src/capabilities/safety_consent/ui/SafetyConsentManagementView.tsx",
  "src/capabilities/shift_schedule/ui/ShiftScheduleManagementView.tsx",
  "src/capabilities/supply_restock/ui/ProcurementVettingQueueView.tsx",
  "src/capabilities/vehicle_shuttle/components/VehicleShuttleManagementView.tsx",
  "src/capabilities/vehicle_shuttle/ui/ShuttleRouteScheduleManagerView.tsx",
  "src/core/customer/CustomerHomeView.tsx",
  "src/core/organizations/OrganizationSelector.tsx",
  "src/industries/piano/components/attendance/PianoAttendanceTimelineGroup.tsx",
  "src/industries/piano/components/attendance/PianoAttendanceView.tsx",
  "src/industries/piano/components/family/PianoFamilyManagementView.tsx",
  "src/industries/piano/components/lessons/LessonRecordsView.tsx",
  "src/industries/piano/components/lessons/PendingMakeupRequestsModal.tsx",
  "src/industries/piano/components/lessons/TodayLessonClassList.tsx",
  "src/industries/piano/components/practice/PracticeRecordsView.tsx",
  "src/industries/piano/components/practiceRooms/PracticeRoomLiveBoard.tsx",
  "src/industries/piano/components/recitals/RecitalManagementView.tsx",
  "src/industries/piano/components/schedule/PianoLessonTimetableView.tsx",
  "src/industries/piano/components/textbooks/tabs/TextbookHistoryTab.tsx",
  "src/industries/piano/components/textbooks/tabs/TextbookInventoryTab.tsx",
  "src/industries/piano/components/textbooks/tabs/TextbookSalesTab.tsx",
  "src/modules/parent/views/ParentCareJournalView.tsx",
  "src/modules/parent/views/RetailCustomerPurchasesView.tsx",
  "src/pages/onboarding/QuickSetupPage.tsx",
  "src/pages/organization/DepartmentTreeView.tsx",
  "src/pages/settings/MenuVisibilitySettingsView.tsx",
  "src/shared/components/diagnostics/BusinessHealthWidget.tsx",
]);

function hasRawVisibleInput(source) {
  // 소문자 native <input>만 — React <Input> 컴포넌트와 구분
  // hidden/checkbox/radio 는 텍스트 Input 래퍼와 역할이 달라 예외
  const re = /<input\b([^>]*)>/g;
  let match;
  while ((match = re.exec(source)) !== null) {
    const attrs = match[1] || '';
    if (/type\s*=\s*["'](?:hidden|checkbox|radio)["']/i.test(attrs)) continue;
    return true;
  }
  return false;
}

function hasVisibleTextLoading(source) {
  const stripped = source.replace(/\saria-[\w-]+\s*=\s*(["'`])(?:\\.|(?!\1).)*\1/g, '');
  return /불러오는\s*중|데이터를\s*불러오|로딩\s*중\.\.\.|Loading\.\.\./.test(stripped);
}

function hasRawMoneyFormatting(source) {
  return /toLocaleString\(\s*\)\s*\}?\s*원|원\s*\{?[^}\n]*toLocaleString|₩\{[^}\n]*toLocaleString|`₩\$\{/.test(
    source
  );
}

function hasRawToastErrorMessage(source) {
  return /showToast\(\s*(?:err|error|e)\s*(?:\?\.|\.)\s*message[\s\S]{0,80}?,\s*['\"]error['\"]|showToast\(\s*(?:err|error|e)\s+instanceof\s+Error\s*\?[\s\S]{0,120}?,\s*['\"]error['\"]/.test(
    source
  );
}

function hasNativeConfirmOrAlert(source) {
  return /\bwindow\.(?:confirm|alert)\s*\(|(?:^|[^\w.])(?:confirm|alert)\s*\(\s*['"`]/.test(source);
}

/** SettingsNavTile 복제 패턴: ChevronRight + min-h-[64px] 또는 group flex items-start gap-3.5 타일 */
function hasSettingsTileClone(source) {
  if (source.includes('SettingsNavTile')) return false;
  return (
    /min-h-\[64px\][\s\S]{0,400}ChevronRight|ChevronRight[\s\S]{0,400}min-h-\[64px\]/.test(source) ||
    /group flex items-start gap-3\.5[\s\S]{0,120}p-3\.5/.test(source)
  );
}

function isHubShellFile(rel) {
  return /(?:HubView|HubPage)\.tsx$/.test(rel) || /\/components\/[^/]*Hub\.tsx$/.test(rel);
}

function hasListDetailSelection(source) {
  return /selected(?:Id|Customer|Item|Row|Record)\b/.test(source) && /[Dd]etail/.test(source);
}

function isCapabilityListPage(rel) {
  return rel.startsWith('src/capabilities/') && /ListPage\.tsx$/.test(rel);
}

/** baseline 팽창·CAP 미동기화 검사. 위반 메시지 배열 반환(비어 있으면 OK). */
export function assertLegacyBaselineCaps() {
  const catalog = [
    ['LEGACY_MODAL_BASELINE', LEGACY_MODAL_BASELINE],
    ['LEGACY_OVERLAY_BASELINE', LEGACY_OVERLAY_BASELINE],
    ['LEGACY_TABLE_BASELINE', LEGACY_TABLE_BASELINE],
    ['LEGACY_RAW_BUTTON_BASELINE', LEGACY_RAW_BUTTON_BASELINE],
    ['LEGACY_RAW_INPUT_BASELINE', LEGACY_RAW_INPUT_BASELINE],
    ['LEGACY_STATUS_CHIP_BASELINE', LEGACY_STATUS_CHIP_BASELINE],
    ['LEGACY_TEXT_LOADING_BASELINE', LEGACY_TEXT_LOADING_BASELINE],
    ['LEGACY_RAW_MONEY_BASELINE', LEGACY_RAW_MONEY_BASELINE],
    ['LEGACY_RAW_TOAST_ERROR_BASELINE', LEGACY_RAW_TOAST_ERROR_BASELINE],
    ['LEGACY_SETTINGS_TILE_BASELINE', LEGACY_SETTINGS_TILE_BASELINE],
    ['LEGACY_HUB_MASTER_DETAIL_BASELINE', LEGACY_HUB_MASTER_DETAIL_BASELINE],
    ['LEGACY_LISTPAGE_BASELINE', LEGACY_LISTPAGE_BASELINE],
  ];
  const errors = [];
  for (const [name, set] of catalog) {
    const cap = UI_LEGACY_BASELINE_CAPS[name];
    if (typeof cap !== 'number') {
      errors.push(`${name}: UI_LEGACY_BASELINE_CAPS에 상한이 없습니다.`);
      continue;
    }
    if (set.size > cap) {
      errors.push(
        `${name} 팽창 금지: size=${set.size} > cap=${cap}. 신규 위반은 코드를 고치세요. LEGACY baseline에 경로를 추가하지 마세요.`
      );
    } else if (set.size < cap) {
      errors.push(
        `${name} CAP 미동기화: size=${set.size} < cap=${cap}. 이주 반영 후 UI_LEGACY_BASELINE_CAPS.${name}를 ${set.size}로 낮추세요.`
      );
    }
  }
  return errors;
}




export const LEGACY_RAW_BUTTON_BASELINE = new Set([
  "src/capabilities/achievement_quest_badge/ui/AchievementQuestBadgeView.tsx",
  "src/capabilities/approval_workflow/ui/ApprovalDraftModal.tsx",
  "src/capabilities/approval_workflow/ui/ApprovalLinePicker.tsx",
  "src/capabilities/approval_workflow/ui/ApprovalRequestTable.tsx",
  "src/capabilities/approval_workflow/ui/ApprovalWorkflowManagementView.tsx",
  "src/capabilities/attendance/ui/AttendanceManagementView.tsx",
  "src/capabilities/attendance/ui/AttendanceMemoModal.tsx",
  "src/capabilities/attendance/ui/CustomerPinPanel.tsx",
  "src/capabilities/attendance/ui/OnboardingAttendanceChoice.tsx",
  "src/capabilities/attendance/ui/PinCheckInKioskView.tsx",
  "src/capabilities/baby_food_coop/ui/BabyFoodCoopManagementView.tsx",
  "src/capabilities/baby_food_coop/ui/BabyProfileCard.tsx",
  "src/capabilities/baby_food_coop/ui/BabySettlementWidget.tsx",
  "src/capabilities/billing/components/tuition/CombinedPaymentModal.tsx",
  "src/capabilities/billing/components/tuition/TuitionCombinedBillingView.tsx",
  "src/capabilities/billing/components/tuition/TuitionFilterBar.tsx",
  "src/capabilities/billing/components/tuition/TuitionInvoiceListView.tsx",
  "src/capabilities/billing/components/tuition/TuitionManagementView.tsx",
  "src/capabilities/billing/components/tuition/TuitionPaymentModal.tsx",
  "src/capabilities/billing/components/tuition/TuitionReceiptModal.tsx",
  "src/capabilities/billing/components/unpaid/UnpaidManagementView.tsx",
  "src/capabilities/billing/finance/components/ExpenseManagementView.tsx",
  "src/capabilities/billing/finance/components/FinanceAccessDenied.tsx",
  "src/capabilities/billing/finance/components/FinanceOverviewView.tsx",
  "src/capabilities/billing/finance/components/IncomeManagementView.tsx",
  "src/capabilities/billing/finance/components/TeacherPayrollDetailModal.tsx",
  "src/capabilities/billing/finance/components/TeacherPayrollList.tsx",
  "src/capabilities/billing/finance/components/TeacherPayrollView.tsx",
  "src/capabilities/billing/ui/PassManagementView.tsx",
  "src/capabilities/billing_invoicing/ui/BillingInvoicingView.tsx",
  "src/capabilities/booking/pages/MemberBookingView.tsx",
  "src/capabilities/booking/pages/ScheduleCalendarPage.tsx",
  "src/capabilities/booking/ui/BookingCalendarView.tsx",
  "src/capabilities/booking/ui/BookingFormModal.tsx",
  "src/capabilities/booking/ui/CapacitySlotList.tsx",
  "src/capabilities/booking/ui/ServiceManagementView.tsx",
  "src/capabilities/change_management/ui/ChangeManagementView.tsx",
  "src/capabilities/commission_payroll/components/CommissionPayrollManagementView.tsx",
  "src/capabilities/commission_payroll/ui/InstructorCommissionSettlementView.tsx",
  "src/capabilities/commission_payroll/ui/InstructorContractModal.tsx",
  "src/capabilities/consultation/components/ConsultationRecordModal.tsx",
  "src/capabilities/consultation/components/ConsultationRecordsView.tsx",
  "src/capabilities/curriculum_progress/components/CurriculumProgressManagementView.tsx",
  "src/capabilities/daily_care_report/ui/DailyCareReportView.tsx",
  "src/capabilities/deposit_escrow/components/DepositEscrowManagementView.tsx",
  "src/capabilities/diet_body_log/components/DietBodyLogManagementView.tsx",
  "src/capabilities/digital_contract/components/DigitalContractManagementView.tsx",
  "src/capabilities/digital_guestbook/ui/DigitalGuestbookView.tsx",
  "src/capabilities/electronic_lab_notebook/ui/ElectronicLabNotebookManagementView.tsx",
  "src/capabilities/emergency_alert_broadcast/ui/EmergencyAlertBroadcastView.tsx",
  "src/capabilities/enrollment/components/GuardianEnrollmentRequestCard.tsx",
  "src/capabilities/enrollment/components/GuardianEnrollmentRequestsView.tsx",
  "src/capabilities/entry_pass_ticket/ui/EntryPassTicketView.tsx",
  "src/capabilities/equipment_lifecycle/components/EquipmentLifecycleManagementView.tsx",
  "src/capabilities/event_contest_hub/ui/EventContestHubView.tsx",
  "src/capabilities/exam_grade_analytics/components/ExamGradeAnalyticsManagementView.tsx",
  "src/capabilities/facility_incident_report/ui/FacilityIncidentReportView.tsx",
  "src/capabilities/feedbacks/ui/FeedbacksAndHandoverView.tsx",
  "src/capabilities/hazardous_substance_msds/ui/HazardousSubstanceManagementView.tsx",
  "src/capabilities/instructor_match/ui/InstructorMatchManagementView.tsx",
  "src/capabilities/instructor_match/ui/InstructorPrintableLeaflet.tsx",
  "src/capabilities/instructor_match/ui/InstructorProfileModal.tsx",
  "src/capabilities/intake_assessment/ui/IntakeAssessmentView.tsx",
  "src/capabilities/inventory/components/BarcodeLabelPrintModal.tsx",
  "src/capabilities/inventory/components/InventoryManagementView.tsx",
  "src/capabilities/inventory/components/StoreQrPopPrintModal.tsx",
  "src/capabilities/kiosk_staff_call/components/KioskStaffCallView.tsx",
  "src/capabilities/learning_journal/ui/LearningJournalFeedView.tsx",
  "src/capabilities/leave_management/ui/LeaveApprovalInboxView.tsx",
  "src/capabilities/leave_management/ui/LeaveManagementDashboardView.tsx",
  "src/capabilities/leave_management/ui/LeaveManagementLedgerView.tsx",
  "src/capabilities/leave_management/ui/LeaveRequestModal.tsx",
  "src/capabilities/ledger_simple/ui/LedgerClosingView.tsx",
  "src/capabilities/level_assessment/ui/LevelAssessmentView.tsx",
  "src/capabilities/locker/ui/LockerManagementView.tsx",
  "src/capabilities/lost_found/components/LostFoundManagementView.tsx",
  "src/capabilities/loyalty_stamp/components/LoyaltyStampView.tsx",
  "src/capabilities/maintenance_checklist/ui/MaintenanceChecklistManagementView.tsx",
  "src/capabilities/makeup_lesson_pass/components/IssueMakeupTokenModal.tsx",
  "src/capabilities/makeup_lesson_pass/ui/MakeupLessonPassView.tsx",
  "src/capabilities/mbo/ui/MboCycleSettingsCard.tsx",
  "src/capabilities/mbo/ui/MboEvaluationMatrixView.tsx",
  "src/capabilities/mbo/ui/MboManagementView.tsx",
  "src/capabilities/mbo/ui/MboObjectiveTreeViewer.tsx",
  "src/capabilities/mbo/ui/MboPlanApprovalModal.tsx",
  "src/capabilities/mbo/ui/MboProjectPortfolioView.tsx",
  "src/capabilities/mbo/ui/MboQuarterlyReviewForm.tsx",
  "src/capabilities/mbo/ui/MboReviseGoalModal.tsx",
  "src/capabilities/mbo/ui/OrganizationMemberPickerModal.tsx",
  "src/capabilities/mbo/ui/ProjectCategoryManager.tsx",
  "src/capabilities/mbo/ui/TeamWeeklyWorkloadView.tsx",
  "src/capabilities/mbo/ui/WorkloadThresholdSettingsModal.tsx",
  "src/capabilities/meal_survey/ui/MealSurveyManagePage.tsx",
  "src/capabilities/meal_survey/ui/MealSurveyMyView.tsx",
  "src/capabilities/meal_survey/ui/MealSurveySettingsPage.tsx",
  "src/capabilities/nps_survey_collector/ui/NpsSurveyCollectorView.tsx",
  "src/capabilities/office_supply_request/ui/OfficeSupplyCatalogPage.tsx",
  "src/capabilities/office_supply_request/ui/OfficeSupplyManagePage.tsx",
  "src/capabilities/office_supply_request/ui/OfficeSupplyMyView.tsx",
  "src/capabilities/package_split_billing/components/PackageSplitBillingManagementView.tsx",
  "src/capabilities/parking_validator/ui/ParkingValidatorView.tsx",
  "src/capabilities/passes/ui/PassesManagementView.tsx",
  "src/capabilities/patent_ip_asset/ui/PatentAssetManagementView.tsx",
  "src/capabilities/pickup_orders/components/PickupOrdersKanbanView.tsx",
  "src/capabilities/promotional_deal/components/PromotionFormModal.tsx",
  "src/capabilities/quality_inspection/ui/QualityInspectionManagementView.tsx",
  "src/capabilities/recipe_bom/components/RecipeBomManagementView.tsx",
  "src/capabilities/rental_equipment/ui/RentalEquipmentManagementView.tsx",
  "src/capabilities/research_project/ui/ResearchProjectDetailPanel.tsx",
  "src/capabilities/research_project/ui/ResearchProjectManagementView.tsx",
  "src/capabilities/resources/ui/ResourceApprovalInboxView.tsx",
  "src/capabilities/resources/ui/ResourceMasterSettingsModal.tsx",
  "src/capabilities/resources/ui/ResourceReservationRequestModal.tsx",
  "src/capabilities/resources/ui/SharedVehicleCatalogView.tsx",
  "src/capabilities/resources/ui/UniversalResourceCalendarView.tsx",
  "src/capabilities/retention_marketing/components/RetentionMarketingView.tsx",
  "src/capabilities/roster/components/ParentInviteShareModal.tsx",
  "src/capabilities/roster/components/StudentBulkImportModal.tsx",
  "src/capabilities/roster/components/StudentDetailModal.tsx",
  "src/capabilities/roster/components/StudentFormModal.tsx",
  "src/capabilities/roster/components/StudentListView.tsx",
  "src/capabilities/roster/components/detail/StudentDetailAttendanceTab.tsx",
  "src/capabilities/roster/components/detail/StudentDetailClassesTab.tsx",
  "src/capabilities/roster/components/detail/StudentDetailInfoTab.tsx",
  "src/capabilities/roster/components/detail/StudentDetailTuitionTab.tsx",
  "src/capabilities/roster/components/form/GuardianSection.tsx",
  "src/capabilities/roster/components/form/StudentAdvancedSection.tsx",
  "src/capabilities/roster/components/form/StudentFormPostSave.tsx",
  "src/capabilities/roster/components/form/StudentPickupSection.tsx",
  "src/capabilities/roster/components/form/StudentTimetableSlotPicker.tsx",
  "src/capabilities/roster/components/report/StudentGrowthReportModal.tsx",
  "src/capabilities/roster/components/schedule/BulkScheduleAssignModal.tsx",
  "src/capabilities/safety_consent/ui/ConsentSignatureModal.tsx",
  "src/capabilities/safety_consent/ui/SafetyConsentManagementView.tsx",
  "src/capabilities/safety_work_permit/ui/SafetyWorkPermitManagementView.tsx",
  "src/capabilities/scheduling/availability/AvailabilitySettingsView.tsx",
  "src/capabilities/scheduling/calendar/StaffFilterContent.tsx",
  "src/capabilities/scheduling/calendar/WorkplaceCalendarView.tsx",
  "src/capabilities/scheduling/components/CourseOpenScheduleModal.tsx",
  "src/capabilities/scheduling/components/classes/ClassManagementView.tsx",
  "src/capabilities/scheduling/components/timetable/TimetableDayTimeline.tsx",
  "src/capabilities/scheduling/components/timetable/WeeklyTimetableView.tsx",
  "src/capabilities/seat_room/ui/SeatRoomManagementView.tsx",
  "src/capabilities/seat_timer_billing/components/SeatTimerBillingView.tsx",
  "src/capabilities/shift_schedule/ui/ShiftScheduleManagementView.tsx",
  "src/capabilities/shuttle_dispatch/ui/ShuttleRegisterView.tsx",
  "src/capabilities/shuttle_dispatch/ui/ShuttleRosterPage.tsx",
  "src/capabilities/shuttle_dispatch/ui/ShuttleRoutesPage.tsx",
  "src/capabilities/sop_risk_assessment/components/ApprovalActionModal.tsx",
  "src/capabilities/sop_risk_assessment/components/DesktopSopRiskMatrixView.tsx",
  "src/capabilities/sop_risk_assessment/components/RiskApprovalInboxView.tsx",
  "src/capabilities/sop_risk_assessment/components/SopDocumentModals.tsx",
  "src/capabilities/sop_risk_assessment/components/SopPendingApprovalStrip.tsx",
  "src/capabilities/sop_risk_assessment/components/SopProhibitedList.tsx",
  "src/capabilities/sop_risk_assessment/components/SopRiskApprovalPanel.tsx",
  "src/capabilities/sop_risk_assessment/components/SopStepMatrixTable.tsx",
  "src/capabilities/sop_risk_assessment/components/WorkerRepledgeModal.tsx",
  "src/capabilities/space_turnaround/ui/SpaceTurnaroundView.tsx",
  "src/capabilities/substitute_dispatch/ui/SubstituteDispatchView.tsx",
  "src/capabilities/supply_restock/ui/ProcurementPipelineView.tsx",
  "src/capabilities/supply_restock/ui/ProcurementVettingQueueView.tsx",
  "src/capabilities/supply_restock/ui/PurchaseContractPackageModal.tsx",
  "src/capabilities/supply_restock/ui/PurchaseOrderDocumentView.tsx",
  "src/capabilities/supply_restock/ui/PurchaseRequisitionFormModal.tsx",
  "src/capabilities/supply_restock/ui/SupplyRestockView.tsx",
  "src/capabilities/table_order_kds/components/KitchenDisplaySystemView.tsx",
  "src/capabilities/task_pipeline/ui/TaskPipelineKanbanView.tsx",
  "src/capabilities/transport/ShuttleRideRequestView.tsx",
  "src/capabilities/treatment_chart/ui/TreatmentChartManagementView.tsx",
  "src/capabilities/treatment_portfolio/components/TreatmentPortfolioView.tsx",
  "src/capabilities/trial_funnel/ui/TrialFunnelKanbanView.tsx",
  "src/capabilities/vehicle_mileage_log/ui/VehicleMileageLogManagementView.tsx",
  "src/capabilities/vehicle_shuttle/components/VehicleShuttleManagementView.tsx",
  "src/capabilities/vehicle_shuttle/ui/DriverCommuteDashboardView.tsx",
  "src/capabilities/vehicle_shuttle/ui/ShuttleRouteScheduleManagerView.tsx",
  "src/capabilities/vehicle_shuttle/ui/StaffShuttleRideRequestModal.tsx",
  "src/capabilities/vehicle_shuttle/ui/VehicleShuttleCommuteView.tsx",
  "src/capabilities/volunteer_activity/ui/VolunteerListView.tsx",
  "src/capabilities/volunteer_activity/ui/VolunteerManagePage.tsx",
  "src/capabilities/waitlist_turn_queue/components/WaitlistTurnQueueView.tsx",
  "src/capabilities/workplace_policy/ui/WorkplacePolicyManagementView.tsx",
]);
export const LEGACY_RAW_INPUT_BASELINE = new Set([
  "src/capabilities/achievement_quest_badge/ui/AchievementQuestBadgeView.tsx",
  "src/capabilities/approval_workflow/ui/ApprovalDraftModal.tsx",
  "src/capabilities/approval_workflow/ui/ApprovalLinePicker.tsx",
  "src/capabilities/approval_workflow/ui/ApprovalWorkflowManagementView.tsx",
  "src/capabilities/attendance/ui/AttendanceManagementView.tsx",
  "src/capabilities/attendance/ui/CustomerPinPanel.tsx",
  "src/capabilities/baby_food_coop/ui/BabyRegisterModal.tsx",
  "src/capabilities/baby_food_coop/ui/BabySettlementWidget.tsx",
  "src/capabilities/billing/components/tuition/CombinedPaymentModal.tsx",
  "src/capabilities/billing/components/tuition/TuitionFilterBar.tsx",
  "src/capabilities/billing/components/tuition/TuitionPaymentModal.tsx",
  "src/capabilities/billing/finance/components/ExpenseManagementView.tsx",
  "src/capabilities/billing/finance/components/IncomeManagementView.tsx",
  "src/capabilities/billing/finance/components/TeacherPayrollDetailModal.tsx",
  "src/capabilities/billing/ui/PassManagementView.tsx",
  "src/capabilities/billing_invoicing/ui/BillingInvoicingView.tsx",
  "src/capabilities/booking/pages/ScheduleCalendarPage.tsx",
  "src/capabilities/booking/ui/BookingCalendarView.tsx",
  "src/capabilities/booking/ui/BookingFormModal.tsx",
  "src/capabilities/booking/ui/CapacitySlotList.tsx",
  "src/capabilities/booking/ui/ServiceManagementView.tsx",
  "src/capabilities/change_management/ui/ChangeManagementView.tsx",
  "src/capabilities/commission_payroll/components/CommissionPayrollManagementView.tsx",
  "src/capabilities/commission_payroll/ui/InstructorCommissionSettlementView.tsx",
  "src/capabilities/commission_payroll/ui/InstructorContractModal.tsx",
  "src/capabilities/consultation/components/ConsultationRecordModal.tsx",
  "src/capabilities/consultation/components/ConsultationRecordsView.tsx",
  "src/capabilities/curriculum_progress/components/CurriculumProgressManagementView.tsx",
  "src/capabilities/daily_care_report/ui/DailyCareReportView.tsx",
  "src/capabilities/deposit_escrow/components/DepositEscrowManagementView.tsx",
  "src/capabilities/diet_body_log/components/DietBodyLogManagementView.tsx",
  "src/capabilities/digital_contract/components/DigitalContractManagementView.tsx",
  "src/capabilities/digital_guestbook/ui/DigitalGuestbookView.tsx",
  "src/capabilities/electronic_lab_notebook/ui/ElectronicLabNotebookManagementView.tsx",
  "src/capabilities/emergency_alert_broadcast/ui/EmergencyAlertBroadcastView.tsx",
  "src/capabilities/entry_pass_ticket/ui/EntryPassTicketView.tsx",
  "src/capabilities/event_contest_hub/ui/EventContestHubView.tsx",
  "src/capabilities/facility_incident_report/ui/FacilityIncidentReportView.tsx",
  "src/capabilities/hazardous_substance_msds/ui/HazardousSubstanceManagementView.tsx",
  "src/capabilities/hygiene_haccp_log/components/HygieneHaccpLogView.tsx",
  "src/capabilities/instructor_match/ui/InstructorProfileModal.tsx",
  "src/capabilities/intake_assessment/ui/IntakeAssessmentView.tsx",
  "src/capabilities/inventory/components/BarcodeLabelPrintModal.tsx",
  "src/capabilities/inventory/components/InventoryManagementView.tsx",
  "src/capabilities/inventory/components/StoreQrPopPrintModal.tsx",
  "src/capabilities/learning_journal/ui/LearningJournalFeedView.tsx",
  "src/capabilities/leave_management/ui/LeaveManagementLedgerView.tsx",
  "src/capabilities/leave_management/ui/LeaveRequestModal.tsx",
  "src/capabilities/ledger_simple/ui/LedgerClosingView.tsx",
  "src/capabilities/level_assessment/ui/LevelAssessmentView.tsx",
  "src/capabilities/locker/ui/LockerManagementView.tsx",
  "src/capabilities/lost_found/components/LostFoundManagementView.tsx",
  "src/capabilities/loyalty_stamp/components/LoyaltyStampView.tsx",
  "src/capabilities/maintenance_checklist/ui/MaintenanceChecklistManagementView.tsx",
  "src/capabilities/makeup_lesson_pass/ui/MakeupLessonPassView.tsx",
  "src/capabilities/mbo/ui/MboCycleSettingsCard.tsx",
  "src/capabilities/mbo/ui/MboEvaluationMatrixView.tsx",
  "src/capabilities/mbo/ui/MboManagementView.tsx",
  "src/capabilities/mbo/ui/MboQuarterlyReviewForm.tsx",
  "src/capabilities/mbo/ui/MboReviseGoalModal.tsx",
  "src/capabilities/mbo/ui/OrganizationMemberPickerModal.tsx",
  "src/capabilities/mbo/ui/ProjectCategoryManager.tsx",
  "src/capabilities/mbo/ui/TeamWeeklyWorkloadView.tsx",
  "src/capabilities/mbo/ui/WorkloadThresholdSettingsModal.tsx",
  "src/capabilities/meal_survey/ui/MealSurveySettingsPage.tsx",
  "src/capabilities/membership_referral_tree/components/MembershipReferralTreeView.tsx",
  "src/capabilities/nps_survey_collector/ui/NpsSurveyCollectorView.tsx",
  "src/capabilities/office_supply_request/ui/OfficeSupplyCatalogPage.tsx",
  "src/capabilities/office_supply_request/ui/OfficeSupplyManagePage.tsx",
  "src/capabilities/office_supply_request/ui/OfficeSupplyMyView.tsx",
  "src/capabilities/parking_validator/ui/ParkingValidatorView.tsx",
  "src/capabilities/passes/ui/PassesManagementView.tsx",
  "src/capabilities/patent_ip_asset/ui/PatentAssetManagementView.tsx",
  "src/capabilities/promotional_deal/components/PromotionFormModal.tsx",
  "src/capabilities/quality_inspection/ui/QualityInspectionManagementView.tsx",
  "src/capabilities/recipe_bom/components/RecipeBomManagementView.tsx",
  "src/capabilities/rental_equipment/ui/RentalEquipmentManagementView.tsx",
  "src/capabilities/research_project/ui/ResearchProjectDetailPanel.tsx",
  "src/capabilities/research_project/ui/ResearchProjectManagementView.tsx",
  "src/capabilities/resources/ui/ResourceMasterSettingsModal.tsx",
  "src/capabilities/resources/ui/ResourceReservationRequestModal.tsx",
  "src/capabilities/resources/ui/SharedVehicleCatalogView.tsx",
  "src/capabilities/roster/components/StudentBulkImportModal.tsx",
  "src/capabilities/roster/components/StudentFormModal.tsx",
  "src/capabilities/roster/components/detail/StudentDetailAttendanceTab.tsx",
  "src/capabilities/roster/components/detail/StudentDetailConsultationsTab.tsx",
  "src/capabilities/roster/components/form/GuardianSection.tsx",
  "src/capabilities/roster/components/form/StudentAdvancedSection.tsx",
  "src/capabilities/roster/components/form/StudentBasicInfoSection.tsx",
  "src/capabilities/roster/components/form/StudentPickupSection.tsx",
  "src/capabilities/roster/components/form/StudentPinSection.tsx",
  "src/capabilities/roster/components/schedule/BulkScheduleAssignModal.tsx",
  "src/capabilities/safety_consent/ui/SafetyConsentManagementView.tsx",
  "src/capabilities/safety_work_permit/ui/SafetyWorkPermitManagementView.tsx",
  "src/capabilities/scheduling/availability/AvailabilitySettingsView.tsx",
  "src/capabilities/scheduling/calendar/WorkplaceCalendarView.tsx",
  "src/capabilities/scheduling/components/CourseOpenScheduleModal.tsx",
  "src/capabilities/scheduling/components/classes/ClassManagementView.tsx",
  "src/capabilities/seat_room/ui/SeatRoomManagementView.tsx",
  "src/capabilities/shift_schedule/ui/ShiftScheduleManagementView.tsx",
  "src/capabilities/shuttle_dispatch/ui/ShuttleRoutesPage.tsx",
  "src/capabilities/sop_risk_assessment/components/ApprovalActionModal.tsx",
  "src/capabilities/sop_risk_assessment/components/SopDocumentModals.tsx",
  "src/capabilities/sop_risk_assessment/components/SopProhibitedList.tsx",
  "src/capabilities/sop_risk_assessment/components/SopRiskApprovalPanel.tsx",
  "src/capabilities/sop_risk_assessment/components/SopRiskAssessmentView.tsx",
  "src/capabilities/sop_risk_assessment/components/SopStepMatrixTable.tsx",
  "src/capabilities/sop_risk_assessment/components/SopStepPpeField.tsx",
  "src/capabilities/substitute_dispatch/ui/SubstituteDispatchView.tsx",
  "src/capabilities/supply_restock/ui/PurchaseContractPackageModal.tsx",
  "src/capabilities/supply_restock/ui/PurchaseRequisitionFormModal.tsx",
  "src/capabilities/supply_restock/ui/SupplyRestockView.tsx",
  "src/capabilities/task_pipeline/ui/TaskPipelineKanbanView.tsx",
  "src/capabilities/transport/ShuttleRideRequestView.tsx",
  "src/capabilities/treatment_chart/ui/TreatmentChartManagementView.tsx",
  "src/capabilities/treatment_portfolio/components/TreatmentPortfolioView.tsx",
  "src/capabilities/trial_funnel/ui/TrialFunnelKanbanView.tsx",
  "src/capabilities/vehicle_mileage_log/ui/VehicleMileageLogManagementView.tsx",
  "src/capabilities/vehicle_shuttle/ui/ShuttleRouteScheduleManagerView.tsx",
  "src/capabilities/vehicle_shuttle/ui/StaffShuttleRideRequestModal.tsx",
  "src/capabilities/vendor_ap_invoice/components/VendorApInvoiceView.tsx",
  "src/capabilities/volunteer_activity/ui/VolunteerManagePage.tsx",
  "src/capabilities/waitlist_turn_queue/components/WaitlistTurnQueueView.tsx",
  "src/capabilities/workplace_policy/ui/WorkplacePolicyManagementView.tsx",
]);

export function scanUiConsistencyViolations() {
  const violations = [];
  const files = walk(srcDir);

  const INLINE_MODAL_PATTERN = /(?:fixed\s+inset-0|inset-0\s+fixed)[^"'>]*?(?:z-[0-9]+|bg-)/;
  const INLINE_TABLE_PATTERN = /<table\b/;
  const FORBIDDEN_THEME_PATTERN = /(?:[a-z0-9:-]+)?(?:bg|text|border|ring|divide|from|to|via)-(?:indigo|purple)-[a-z0-9/]+/;
  const FORBIDDEN_ROUNDED_PATTERN = /\brounded-3xl\b/;
  // 소문자 native <button>만 — React <Button> 컴포넌트와 구분 (case-sensitive)
  const RAW_BUTTON_PATTERN = /<button\b/;
  const GET_STATUS_BADGE_HELPER = /(?:function|const)\s+getStatusBadge\b/;
  const LOCAL_STATUS_CHIP_PATTERN =
    /className=["'`][^"'`]*\bpx-2\b[^"'`]*\bpy-0\.5\b[^"'`]*\bbg-(?:emerald|rose|amber|sky|green|red|yellow|blue|orange)-(?:50|100)\b/;

  for (const file of files) {
    const rel = toPosix(file);
    const source = stripComments(readFileSync(file, 'utf8'));

    // 1. 인라인 오버레이/모달 안티패턴 탐지
    // role=dialog 유무와 무관 — fixed inset-0 시트/다이얼로그는 Modal·FormModal 의무
    if (
      !ALLOWED_MODAL_FILES.has(rel) &&
      !LEGACY_MODAL_BASELINE.has(rel) &&
      !LEGACY_OVERLAY_BASELINE.has(rel)
    ) {
      if (INLINE_MODAL_PATTERN.test(source)) {
        violations.push({
          file: rel,
          type: 'inline_modal_antipattern',
          message:
            '공통 컴포넌트 @/shared/components/ui/Modal 또는 FormModal을 사용하지 않고 직접 인라인 오버레이(fixed inset-0)를 작성했습니다. 웹 접근성(A11y)과 디자인 일관성을 위해 공통 Modal을 사용하세요. 레거시 파일은 LEGACY_OVERLAY_BASELINE에서 제거하며 이주합니다.',
        });
      }
    }

    // 2. 인라인 테이블 안티패턴 탐지
    if (!ALLOWED_TABLE_FILES.has(rel) && !LEGACY_TABLE_BASELINE.has(rel)) {
      if (INLINE_TABLE_PATTERN.test(source)) {
        violations.push({
          file: rel,
          type: 'inline_table_antipattern',
          message:
            '공통 목록/표 컴포넌트(StandardListView 또는 StandardDataTable)를 사용하지 않고 직접 <table 태그를 작성했습니다. 레거시는 LEGACY_TABLE_BASELINE에서 제거하며 이주합니다.',
        });
      }
    }

    // 3. 비표준 테마 색상(indigo/purple) 탐지
    if (FORBIDDEN_THEME_PATTERN.test(source)) {
      violations.push({
        file: rel,
        type: 'forbidden_theme_color',
        message: '비표준 테마 색상(indigo-*, purple-*)이 감지되었습니다. Moa-v2 표준 B2B 토큰(slate-*, blue-*)을 사용하세요.',
      });
    }

    // 4. 비표준 모서리 반경(rounded-3xl) 탐지
    if (FORBIDDEN_ROUNDED_PATTERN.test(source)) {
      violations.push({
        file: rel,
        type: 'forbidden_rounded_radius',
        message: '과도한 모서리 반경(rounded-3xl)이 감지되었습니다. B2B 표준 모서리(rounded-lg, rounded-xl)를 사용하세요.',
      });
    }

    // 5. capabilities raw <button> / <input> 금지 (신규 파일·회귀 차단)
    if (rel.startsWith('src/capabilities/')) {
      if (RAW_BUTTON_PATTERN.test(source) && !LEGACY_RAW_BUTTON_BASELINE.has(rel)) {
        violations.push({
          file: rel,
          type: 'raw_button_antipattern',
          message:
            'src/capabilities에서 raw <button> 사용이 금지됩니다. @/shared/components/ui Button을 사용하세요. 레거시는 LEGACY_RAW_BUTTON_BASELINE에서 제거하며 이주합니다.',
        });
      }
      if (hasRawVisibleInput(source) && !LEGACY_RAW_INPUT_BASELINE.has(rel)) {
        violations.push({
          file: rel,
          type: 'raw_input_antipattern',
          message:
            'src/capabilities에서 raw <input> 사용이 금지됩니다. @/shared/components/ui Input + FormField를 사용하세요(type="hidden"|"checkbox"|"radio" 예외). 레거시는 LEGACY_RAW_INPUT_BASELINE에서 제거하며 이주합니다.',
        });
      }
    }

    // 6. 로컬 getStatusBadge 헬퍼 금지 (StatusBadge SSOT)
    if (GET_STATUS_BADGE_HELPER.test(source)) {
      violations.push({
        file: rel,
        type: 'local_status_badge_helper',
        message:
          '로컬 getStatusBadge 헬퍼는 금지됩니다. @/shared/components/ui StatusBadge(status/semantic)를 사용하세요.',
      });
    }

    // 7. 파스텔 인라인 상태 칩 금지 (StatusBadge SSOT)
    if (
      rel !== 'src/shared/components/ui/StatusBadge.tsx' &&
      !LEGACY_STATUS_CHIP_BASELINE.has(rel) &&
      LOCAL_STATUS_CHIP_PATTERN.test(source)
    ) {
      violations.push({
        file: rel,
        type: 'local_status_chip_antipattern',
        message:
          '인라인 파스텔 상태 칩(px-2 py-0.5 + bg-*-50/100)은 금지됩니다. StatusBadge를 사용하세요. 레거시는 LEGACY_STATUS_CHIP_BASELINE에서 제거하며 이주합니다.',
      });
    }

    // 8. 가시 텍스트 로딩 카피 금지 (Skeleton SSOT)
    if (
      rel !== 'src/shared/components/ui/Skeleton.tsx' &&
      !LEGACY_TEXT_LOADING_BASELINE.has(rel) &&
      hasVisibleTextLoading(source)
    ) {
      violations.push({
        file: rel,
        type: 'text_loading_antipattern',
        message:
          '가시 텍스트 로딩(“불러오는 중…”, “로딩 중…”)은 금지됩니다. PageListSkeleton / ListLoadingSkeleton / StandardListView.isLoading을 사용하세요. 레거시는 LEGACY_TEXT_LOADING_BASELINE에서 제거하며 이주합니다.',
      });
    }

    // 9. 금액 수기 포맷 금지 (Money SSOT)
    if (
      rel !== 'src/shared/components/ui/Money.tsx' &&
      !LEGACY_RAW_MONEY_BASELINE.has(rel) &&
      hasRawMoneyFormatting(source)
    ) {
      violations.push({
        file: rel,
        type: 'raw_money_antipattern',
        message:
          '금액 수기 포맷(toLocaleString+}원 / ₩{toLocaleString})은 금지됩니다. @/shared/components/ui Money를 사용하세요. 레거시는 LEGACY_RAW_MONEY_BASELINE에서 제거하며 이주합니다.',
      });
    }

    // 10. err.message 직접 에러 토스트 금지
    if (!LEGACY_RAW_TOAST_ERROR_BASELINE.has(rel) && hasRawToastErrorMessage(source)) {
      violations.push({
        file: rel,
        type: 'raw_toast_error_antipattern',
        message:
          "showToast(err.message, 'error') 형태는 금지됩니다. showToast.error(err, fallback)을 사용하세요. 레거시는 LEGACY_RAW_TOAST_ERROR_BASELINE에서 제거하며 이주합니다.",
      });
    }

    // 11. window.confirm / window.alert 금지
    if (hasNativeConfirmOrAlert(source)) {
      violations.push({
        file: rel,
        type: 'native_confirm_alert_antipattern',
        message:
          'window.confirm / window.alert 는 금지됩니다. useConfirmDialog 또는 openConfirmDialog를 사용하세요.',
      });
    }

    // 12. 설정 바로가기 커스텀 타일 금지 (SettingsNavTile SSOT)
    if (
      rel !== 'src/shared/components/ui/SettingsNavTile.tsx' &&
      !LEGACY_SETTINGS_TILE_BASELINE.has(rel) &&
      hasSettingsTileClone(source)
    ) {
      violations.push({
        file: rel,
        type: 'settings_tile_clone_antipattern',
        message:
          '설정 바로가기 커스텀 타일(ChevronRight + min-h-[64px] 등)은 금지됩니다. SettingsNavTile + RESPONSIVE_GRIDS.settings/settingsTools를 사용하세요. 레거시는 LEGACY_SETTINGS_TILE_BASELINE에서 제거하며 이주합니다.',
      });
    }

    // 13. Hub 셸 선언 의무 (MasterDetail | 세그먼트 allowlist | 레거시 baseline)
    if (isHubShellFile(rel)) {
      const hasMasterDetail = source.includes('MasterDetailLayout');
      if (
        !hasMasterDetail &&
        !ALLOWED_TAB_SHELL_HUBS.has(rel) &&
        !LEGACY_HUB_MASTER_DETAIL_BASELINE.has(rel)
      ) {
        violations.push({
          file: rel,
          type: 'hub_shell_undeclared',
          message:
            'Hub 셸은 MasterDetailLayout(목록+상세)을 쓰거나 ALLOWED_TAB_SHELL_HUBS(세그먼트 허브)에 등록해야 합니다. 목록+상세 레거시는 LEGACY_HUB_MASTER_DETAIL_BASELINE에서 제거하며 이주합니다.',
        });
      } else if (
        hasListDetailSelection(source) &&
        !hasMasterDetail &&
        !LEGACY_HUB_MASTER_DETAIL_BASELINE.has(rel) &&
        !ALLOWED_TAB_SHELL_HUBS.has(rel)
      ) {
        violations.push({
          file: rel,
          type: 'hub_master_detail_required',
          message:
            '목록+상세 선택 상태(selectedId 등)가 있는 Hub는 MasterDetailLayout을 사용하세요.',
        });
      }
    }

    // 14. capability *ListPage → StandardListView 의무
    if (
      isCapabilityListPage(rel) &&
      !LEGACY_LISTPAGE_BASELINE.has(rel) &&
      !source.includes('StandardListView')
    ) {
      violations.push({
        file: rel,
        type: 'listpage_standard_list_required',
        message:
          'src/capabilities/**/*ListPage.tsx 는 StandardListView(+ PageHeader/FormModal)를 사용해야 합니다. 레거시는 LEGACY_LISTPAGE_BASELINE에서 제거하며 이주합니다.',
      });
    }
  }

  return violations;
}

export function runSelfTest() {
  console.log('Running check-ui-consistency self-test...');
  const probeModalFile = join(srcDir, 'shared', '_ui_consistency_modal_probe.tmp.tsx');
  const probeTableFile = join(srcDir, 'shared', '_ui_consistency_table_probe.tmp.tsx');
  const probeColorFile = join(srcDir, 'shared', '_ui_consistency_color_probe.tmp.tsx');
  const probeRawDir = join(srcDir, 'capabilities', '_ui_consistency_probe');
  const probeRawButtonFile = join(probeRawDir, '_ui_consistency_raw_button_probe.tmp.tsx');
  const probeRawInputFile = join(probeRawDir, '_ui_consistency_raw_input_probe.tmp.tsx');
  const probeStatusHelperFile = join(srcDir, 'shared', '_ui_consistency_status_helper_probe.tmp.tsx');
  const probeStatusChipFile = join(srcDir, 'shared', '_ui_consistency_status_chip_probe.tmp.tsx');
  const probeTextLoadingFile = join(srcDir, 'shared', '_ui_consistency_text_loading_probe.tmp.tsx');
  const probeMoneyFile = join(srcDir, 'shared', '_ui_consistency_money_probe.tmp.tsx');
  const probeToastErrFile = join(srcDir, 'shared', '_ui_consistency_toast_err_probe.tmp.tsx');
  const probeConfirmFile = join(srcDir, 'shared', '_ui_consistency_confirm_probe.tmp.tsx');
  const probeSettingsTileFile = join(srcDir, 'shared', '_ui_consistency_settings_tile_probe.tmp.tsx');
  const probeHubShellFile = join(srcDir, 'shared', '_ui_consistency_probe_HubView.tsx');
  const probeListPageFile = join(probeRawDir, '_ui_consistency_BadListPage.tsx');

  try {
    writeFileSync(
      probeModalFile,
      // role 없는 fixed inset-0 도 위반으로 잡는지 검증
      'export const BadModal = () => (<div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center">test</div>);',
      'utf8'
    );
    writeFileSync(
      probeTableFile,
      'export const BadTable = () => (<table><tbody><tr><td>test</td></tr></tbody></table>);',
      'utf8'
    );
    writeFileSync(
      probeColorFile,
      'export const BadColor = () => (<div className="bg-indigo-600 rounded-3xl">test</div>);',
      'utf8'
    );
    mkdirSync(probeRawDir, { recursive: true });
    writeFileSync(
      probeRawButtonFile,
      'export const BadRawButton = () => (<button type="button">x</button>);',
      'utf8'
    );
    writeFileSync(
      probeRawInputFile,
      'export const BadRawInput = () => (<input type="text" />);',
      'utf8'
    );
    writeFileSync(
      probeStatusHelperFile,
      'export const Bad = () => { const getStatusBadge = (s: string) => s; return getStatusBadge("x"); };',
      'utf8'
    );
    writeFileSync(
      probeStatusChipFile,
      'export const BadChip = () => (<span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">ok</span>);',
      'utf8'
    );
    writeFileSync(
      probeTextLoadingFile,
      'export const BadLoading = () => (<p className="text-sm">불러오는 중...</p>);',
      'utf8'
    );
    writeFileSync(
      probeMoneyFile,
      'export const BadMoney = ({n}:{n:number}) => (<span>{n.toLocaleString()}원</span>);',
      'utf8'
    );
    writeFileSync(
      probeToastErrFile,
      "export const bad = (err: unknown, showToast: any) => showToast(err instanceof Error ? err.message : 'fail', 'error');",
      'utf8'
    );
    writeFileSync(
      probeConfirmFile,
      "export const bad = () => window.confirm('ok?');",
      'utf8'
    );
    writeFileSync(
      probeSettingsTileFile,
      `import { ChevronRight } from 'lucide-react';
export const BadTile = () => (
  <button type="button" className="w-full min-h-[64px] flex items-center">
    go <ChevronRight />
  </button>
);`,
      'utf8'
    );
    writeFileSync(
      probeHubShellFile,
      'export const BadHubView = () => <div>undeclared hub</div>;',
      'utf8'
    );
    writeFileSync(
      probeListPageFile,
      'export const BadListPage = () => <div>custom list shell missing shared list container</div>;',
      'utf8'
    );

    const violations = scanUiConsistencyViolations();
    const modalProbeHit = violations.some((v) => v.file.includes('_ui_consistency_modal_probe.tmp.tsx'));
    const tableProbeHit = violations.some((v) => v.file.includes('_ui_consistency_table_probe.tmp.tsx'));
    const colorProbeHit = violations.some((v) => v.file.includes('_ui_consistency_color_probe.tmp.tsx'));
    const rawButtonProbeHit = violations.some(
      (v) => v.type === 'raw_button_antipattern' && v.file.includes('_ui_consistency_raw_button_probe.tmp.tsx')
    );
    const rawInputProbeHit = violations.some(
      (v) => v.type === 'raw_input_antipattern' && v.file.includes('_ui_consistency_raw_input_probe.tmp.tsx')
    );
    const statusHelperProbeHit = violations.some(
      (v) =>
        v.type === 'local_status_badge_helper' &&
        v.file.includes('_ui_consistency_status_helper_probe.tmp.tsx')
    );
    const statusChipProbeHit = violations.some(
      (v) =>
        v.type === 'local_status_chip_antipattern' &&
        v.file.includes('_ui_consistency_status_chip_probe.tmp.tsx')
    );
    const textLoadingProbeHit = violations.some(
      (v) =>
        v.type === 'text_loading_antipattern' &&
        v.file.includes('_ui_consistency_text_loading_probe.tmp.tsx')
    );
    const moneyProbeHit = violations.some(
      (v) => v.type === 'raw_money_antipattern' && v.file.includes('_ui_consistency_money_probe.tmp.tsx')
    );
    const toastErrProbeHit = violations.some(
      (v) =>
        v.type === 'raw_toast_error_antipattern' &&
        v.file.includes('_ui_consistency_toast_err_probe.tmp.tsx')
    );
    const confirmProbeHit = violations.some(
      (v) =>
        v.type === 'native_confirm_alert_antipattern' &&
        v.file.includes('_ui_consistency_confirm_probe.tmp.tsx')
    );
    const settingsTileProbeHit = violations.some(
      (v) =>
        v.type === 'settings_tile_clone_antipattern' &&
        v.file.includes('_ui_consistency_settings_tile_probe.tmp.tsx')
    );
    const hubShellProbeHit = violations.some(
      (v) =>
        v.type === 'hub_shell_undeclared' &&
        v.file.includes('_ui_consistency_probe_HubView.tsx')
    );
    const listPageProbeHit = violations.some(
      (v) =>
        v.type === 'listpage_standard_list_required' &&
        v.file.includes('_ui_consistency_BadListPage.tsx')
    );

    if (!modalProbeHit) {
      throw new Error('check-ui-consistency: self-test modal probe violation not detected.');
    }
    if (!tableProbeHit) {
      throw new Error('check-ui-consistency: self-test table probe violation not detected.');
    }
    if (!colorProbeHit) {
      throw new Error('check-ui-consistency: self-test color probe violation not detected.');
    }
    if (!rawButtonProbeHit) {
      throw new Error('check-ui-consistency: self-test raw button probe violation not detected.');
    }
    if (!rawInputProbeHit) {
      throw new Error('check-ui-consistency: self-test raw input probe violation not detected.');
    }
    if (!statusHelperProbeHit) {
      throw new Error('check-ui-consistency: self-test status helper probe violation not detected.');
    }
    if (!statusChipProbeHit) {
      throw new Error('check-ui-consistency: self-test status chip probe violation not detected.');
    }
    if (!textLoadingProbeHit) {
      throw new Error('check-ui-consistency: self-test text loading probe violation not detected.');
    }
    if (!moneyProbeHit) {
      throw new Error('check-ui-consistency: self-test money probe violation not detected.');
    }
    if (!toastErrProbeHit) {
      throw new Error('check-ui-consistency: self-test toast error probe violation not detected.');
    }
    if (!confirmProbeHit) {
      throw new Error('check-ui-consistency: self-test confirm probe violation not detected.');
    }
    if (!settingsTileProbeHit) {
      throw new Error('check-ui-consistency: self-test settings tile probe violation not detected.');
    }
    if (!hubShellProbeHit) {
      throw new Error('check-ui-consistency: self-test hub shell probe violation not detected.');
    }
    if (!listPageProbeHit) {
      throw new Error('check-ui-consistency: self-test ListPage probe violation not detected.');
    }
    console.log('Self-test: probe violations successfully caught ok');
  } finally {
    if (existsSync(probeModalFile)) {
      unlinkSync(probeModalFile);
    }
    if (existsSync(probeTableFile)) {
      unlinkSync(probeTableFile);
    }
    if (existsSync(probeColorFile)) {
      unlinkSync(probeColorFile);
    }
    if (existsSync(probeRawButtonFile)) {
      unlinkSync(probeRawButtonFile);
    }
    if (existsSync(probeRawInputFile)) {
      unlinkSync(probeRawInputFile);
    }
    if (existsSync(probeStatusHelperFile)) {
      unlinkSync(probeStatusHelperFile);
    }
    if (existsSync(probeStatusChipFile)) {
      unlinkSync(probeStatusChipFile);
    }
    if (existsSync(probeTextLoadingFile)) {
      unlinkSync(probeTextLoadingFile);
    }
    if (existsSync(probeMoneyFile)) {
      unlinkSync(probeMoneyFile);
    }
    if (existsSync(probeToastErrFile)) {
      unlinkSync(probeToastErrFile);
    }
    if (existsSync(probeConfirmFile)) {
      unlinkSync(probeConfirmFile);
    }
    if (existsSync(probeSettingsTileFile)) {
      unlinkSync(probeSettingsTileFile);
    }
    if (existsSync(probeHubShellFile)) {
      unlinkSync(probeHubShellFile);
    }
    if (existsSync(probeListPageFile)) {
      unlinkSync(probeListPageFile);
    }
    if (existsSync(probeRawDir)) {
      try {
        rmdirSync(probeRawDir);
      } catch {
        // ignore non-empty
      }
    }
  }

  const cleanViolations = scanUiConsistencyViolations();
  const leftoverHit = cleanViolations.some(
    (v) => v.file.includes('_probe.tmp.tsx') || v.file.includes('_ui_consistency_')
  );
  if (leftoverHit) {
    throw new Error('check-ui-consistency: probe cleanup failed.');
  }

  const capErrors = assertLegacyBaselineCaps();
  if (capErrors.length > 0) {
    throw new Error(`check-ui-consistency: baseline CAP 위반\n- ${capErrors.join('\n- ')}`);
  }
  console.log('check-ui-consistency: self-test ok');
}

function runCli() {
  const capErrors = assertLegacyBaselineCaps();
  if (capErrors.length > 0) {
    console.error('\n❌ [UI-CONSISTENCY-GUARD] LEGACY baseline CAP 위반(재발방지):');
    for (const msg of capErrors) {
      console.error('  - ' + msg);
    }
    console.error(
      '\nbaseline은 축소만 허용합니다. 신규 안티패턴은 코드를 수정하고, 이주 시 Set에서 경로를 제거한 뒤 UI_LEGACY_BASELINE_CAPS도 함께 낮추세요.\n'
    );
    process.exit(1);
  }

  const violations = scanUiConsistencyViolations();
  if (violations.length > 0) {
    console.error('\n❌ [UI-CONSISTENCY-GUARD] UI 일관성 위반이 감지되었습니다:');
    for (const v of violations) {
      console.error('  - [' + v.type + '] ' + v.file);
      console.error('    ' + v.message);
    }
    console.error(
      '\n신규 화면은 @/shared/components/ui 공통 컴포넌트(Modal, StandardListView, StatusBadge, Money, SettingsNavTile 등)를 사용하세요. LEGACY baseline에 경로를 추가해 우회하지 마세요.\n'
    );
    process.exit(1);
  }
  console.log('check-ui-consistency: ok');
}

const isMain =
  process.argv[1] && toPosix(process.argv[1]).includes('scripts/check-ui-consistency.mjs');
if (isMain) {
  if (process.argv.includes('--self-test')) {
    runSelfTest();
  } else {
    runCli();
  }
}
