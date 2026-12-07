import {
  AlertTriangle,
  Award,
  Calendar,
  Car,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileCheck,
  FileText,
  FolderKanban,
  Home,
  LayoutGrid,
  Lock,
  MessageSquare,
  Package,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Ticket,
  User,
  Users,
  Wallet,
  Warehouse,
  Workflow,
} from 'lucide-react';
import { filterNavSections, type NavMenuItem, type NavMenuSection } from '@/core/auth/navUtils';
import { isNavTabAllowed, normalizeRolePermissions } from '@/domain/permissions';
import { StorageService } from '@/services/storage';
import { isTabAllowedForCapabilities } from './genericIndustryTabs';

/**
 * 활성화된 Capability 목록과 업종별 고객 호칭을 기반으로 범용 셸 내비게이션 섹션을 구성합니다.
 */
export function buildGenericNavSections(enabledCaps: string[], customerWord: string): NavMenuSection[] {
  const items: NavMenuItem[] = [
    { tab: 'dashboard', label: '홈', icon: <Home className="w-4 h-4" /> },
    { tab: 'calendar', label: '캘린더', icon: <Calendar className="w-4 h-4" /> },
  ];
  if (isTabAllowedForCapabilities('students', enabledCaps)) {
    items.push({ tab: 'students', label: `${customerWord} 관리`, icon: <Users className="w-4 h-4" /> });
  }

  if (enabledCaps.includes('booking') || enabledCaps.includes('seat_room')) {
    items.push({ tab: 'bookings', label: '예약·공간', icon: <Calendar className="w-4 h-4" /> });
    items.push({ tab: 'fleet', label: '공용자원 예약', icon: <Car className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('attendance')) {
    items.push({ tab: 'attendance', label: '출결 관리', icon: <CheckCircle2 className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('passes')) {
    items.push({ tab: 'passes', label: '이용권·회원권', icon: <Ticket className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('locker')) {
    items.push({ tab: 'lockers', label: '사물함·락커', icon: <Lock className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('consultation_crm') || enabledCaps.includes('consultation')) {
    items.push({ tab: 'consultations', label: '상담 내역', icon: <MessageSquare className="w-4 h-4" /> });
  }
  if (
    enabledCaps.includes('billing_invoicing') ||
    enabledCaps.includes('ledger_simple') ||
    enabledCaps.includes('credit_wallet') ||
    enabledCaps.includes('billing')
  ) {
    items.push({ tab: 'finance', label: '수납·정산', icon: <Wallet className="w-4 h-4" /> });
  }

  const extendedItems: NavMenuItem[] = [];
  if (enabledCaps.includes('rental_equipment')) {
    extendedItems.push({ tab: 'rentals', label: '장비 대여', icon: <Clock className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('equipment_lifecycle')) {
    extendedItems.push({ tab: 'equipment-lifecycle', label: '장비 수명주기', icon: <Workflow className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('seat_room')) {
    extendedItems.push({ tab: 'seat-rooms', label: '공간·좌석', icon: <LayoutGrid className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('hygiene_haccp_log')) {
    extendedItems.push({ tab: 'hygiene-log', label: '위생·HACCP', icon: <ClipboardList className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('sop_risk_assessment')) {
    extendedItems.push({ tab: 'sop-risk', label: 'SOP·위험성평가', icon: <ShieldAlert className="w-4 h-4" /> });
    extendedItems.push({ tab: 'risk-approvals', label: '내 결재 대기함', icon: <FileCheck className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('maintenance_checklist')) {
    extendedItems.push({ tab: 'maintenance', label: '시설 점검', icon: <ClipboardList className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('instructor_match')) {
    extendedItems.push({ tab: 'instructors', label: '강사 매칭', icon: <Users className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('shift_schedule')) {
    extendedItems.push({ tab: 'shifts', label: '근무 시프트', icon: <Clock className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('task_pipeline')) {
    extendedItems.push({ tab: 'pipelines', label: '파이프라인', icon: <Workflow className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('treatment_chart')) {
    extendedItems.push({ tab: 'charts', label: '시술 차트', icon: <FileText className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('safety_consent')) {
    extendedItems.push({ tab: 'consents', label: '안전 동의서', icon: <FileText className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('inventory') || enabledCaps.includes('commerce')) {
    extendedItems.push({ tab: 'sales', label: '판매(POS)', icon: <ShoppingCart className="w-4 h-4" /> });
    extendedItems.push({ tab: 'retail', label: '상품', icon: <Package className="w-4 h-4" /> });
    extendedItems.push({ tab: 'inventory', label: '재고', icon: <Warehouse className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('loyalty_stamp')) {
    extendedItems.push({ tab: 'loyalty-stamps', label: '전자 스탬프', icon: <Award className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('workplace_policy')) {
    extendedItems.push({ tab: 'policies', label: '매장 사규·내규', icon: <FileText className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('feedbacks')) {
    extendedItems.push({ tab: 'handover', label: '현장 소통·인수인계', icon: <ClipboardList className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('trial_funnel')) {
    extendedItems.push({ tab: 'trial-funnel', label: '체험·상담 파이프라인', icon: <Sparkles className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('learning_journal')) {
    extendedItems.push({ tab: 'learning-journal', label: '수업 일지·알림장', icon: <FileText className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('level_assessment')) {
    extendedItems.push({ tab: 'level-assessment', label: '승급 심사·합격증', icon: <Award className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('space_turnaround')) {
    extendedItems.push({ tab: 'space-turnaround', label: '공간 턴어라운드', icon: <Sparkles className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('supply_restock')) {
    extendedItems.push({ tab: 'supply-restock', label: '소모품 안전재고', icon: <Package className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('makeup_lesson_pass')) {
    extendedItems.push({ tab: 'makeup-lesson-pass', label: '결석 보강 매칭', icon: <Calendar className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('intake_assessment')) {
    extendedItems.push({ tab: 'intake-assessment', label: '사전 문진표', icon: <FileText className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('daily_care_report')) {
    extendedItems.push({ tab: 'daily-care-report', label: '일일 안심 알림장', icon: <ClipboardList className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('substitute_dispatch')) {
    extendedItems.push({ tab: 'substitute-dispatch', label: '강사 대강 긴급호출', icon: <Users className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('entry_pass_ticket')) {
    extendedItems.push({ tab: 'entry-pass-ticket', label: '일일 모바일 입장권', icon: <Ticket className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('event_contest_hub')) {
    extendedItems.push({ tab: 'event-contest-hub', label: '원내 발표회·대회', icon: <Award className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('facility_incident_report')) {
    extendedItems.push({ tab: 'facility-incident-report', label: '안전사고·보험대장', icon: <FileText className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('nps_survey_collector')) {
    extendedItems.push({ tab: 'nps-survey-collector', label: '만족도·NPS 설문', icon: <Sparkles className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('achievement_quest_badge')) {
    extendedItems.push({ tab: 'achievement-quest-badge', label: '성취 퀘스트·뱃지', icon: <Award className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('parking_validator')) {
    extendedItems.push({ tab: 'parking-validator', label: '무료주차 등록·정산', icon: <Car className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('emergency_alert_broadcast')) {
    extendedItems.push({ tab: 'emergency-broadcast', label: '긴급휴원·재난공지', icon: <AlertTriangle className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('digital_guestbook')) {
    extendedItems.push({ tab: 'digital-guestbook', label: '전자 방명록·상담접수', icon: <FileText className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('mbo')) {
    extendedItems.push({ tab: 'mbo', label: '목표관리(MBO)', icon: <Award className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('research_project')) {
    extendedItems.push({ tab: 'lab-projects', label: '연구과제', icon: <FolderKanban className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('quality_inspection')) {
    extendedItems.push({ tab: 'quality', label: '품질 검사(QC)', icon: <CheckCircle2 className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('change_management')) {
    extendedItems.push({ tab: 'change-management', label: '4M 설계변경', icon: <Workflow className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('patent_ip_asset')) {
    extendedItems.push({ tab: 'patent-ip-asset', label: '특허·직무발명', icon: <Sparkles className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('approval_workflow')) {
    extendedItems.push({ tab: 'approval-workflow', label: '전자 결재', icon: <FileText className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('leave_management')) {
    extendedItems.push({ tab: 'leave-management', label: '휴가·연차 관리', icon: <Calendar className="w-4 h-4" /> });
  }
  if (enabledCaps.includes('whistleblower_grievance')) {
    extendedItems.push({ tab: 'grievances', label: '노경 건의함', icon: <MessageSquare className="w-4 h-4" /> });
  }

  const sections: NavMenuSection[] = [
    {
      title: '주요 업무',
      items,
    },
  ];

  if (extendedItems.length > 0) {
    sections.push({
      title: '맞춤 운영 도구',
      items: extendedItems,
    });
  }

  sections.push({
    title: '관리',
    items: [
      { tab: 'settings', label: '설정', icon: <Settings className="w-4 h-4" /> },
      { tab: 'account', label: '내 계정', icon: <User className="w-4 h-4" /> },
    ],
  });

  return sections;
}

/**
 * 허용된 탭과 사용자 정의 역할 권한을 반영해 내비게이션 섹션을 필터링합니다.
 */
export function filterPermittedNavSections(
  navSections: NavMenuSection[],
  allowedTabs: string[],
  isOwner: boolean
): NavMenuSection[] {
  const sections = filterNavSections(navSections, allowedTabs);
  let flags = null;
  try {
    const stored = StorageService.getActiveUser()?.customRole?.permissions;
    flags = normalizeRolePermissions(stored);
  } catch {
    flags = null;
  }
  if (!flags) return sections;
  const member = { role: isOwner ? 'owner' : 'staff', customRole: { permissions: flags } };
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => isNavTabAllowed(item.tab, member)),
    }))
    .filter((section) => section.items.length > 0);
}
