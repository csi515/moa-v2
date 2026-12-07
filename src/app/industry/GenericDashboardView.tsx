import { lazy, Suspense, useMemo, useState } from 'react';
import { ArrowRight, Building2, Settings, Sparkles, UserPlus, Users } from 'lucide-react';
import { usePermissions } from '@/core/auth/usePermissions';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { useTerminology } from '@/core/terminology';
import { getIndustryLabel } from '@/core/industry/types';
import { StorageService } from '@/services/storage';
import { GettingStartedQuestWidget } from '@/app/onboarding/GettingStartedQuestWidget';
import { BusinessHealthWidget } from '@/shared/components/diagnostics';
import { ExecutiveRiskDashboardWidget } from '@/shared/components/ExecutiveRiskDashboardWidget';
import { CompanyAppLauncherDashboard } from '@/pages/workspace/CompanyAppLauncherDashboard';

const StudentFormModal = lazy(() =>
  import('@/capabilities/roster').then((m) => ({ default: m.StudentFormModal }))
);

export interface GenericDashboardViewProps {
  onNavigate: (tab: any) => void;
  enabledCaps?: string[];
}

export function GenericDashboardView({ onNavigate, enabledCaps = [] }: GenericDashboardViewProps) {
  const { currentOrganization } = useOrganization();
  const { industry } = usePermissions();

  const isCorporatePreset = useMemo(() => {
    const it = currentOrganization?.industry_type || industry;
    return (
      it === 'general_enterprise' ||
      it === 'rnd_lab_management' ||
      it === 'corporate_general_affairs' ||
      (enabledCaps.includes('mbo') && enabledCaps.includes('research_project'))
    );
  }, [currentOrganization?.industry_type, industry, enabledCaps]);

  const { t } = useTerminology(currentOrganization?.industry_type || industry);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const customerWord = t('customer.singular', '고객');
  const placeWord = t('place.singular', '사업장');

  if (isCorporatePreset) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 pt-2 sm:pt-4" data-testid="corporate-launcher-home">
        <GettingStartedQuestWidget
          onNavigate={onNavigate}
          organizationId={currentOrganization?.id}
          industryType={currentOrganization?.industry_type || industry}
          customerWord={customerWord}
          placeWord={placeWord}
        />
        <CompanyAppLauncherDashboard
          variant="home"
          enabledCapabilityIds={enabledCaps}
        />
      </div>
    );
  }

  const industryLabel = getIndustryLabel(currentOrganization?.industry_type || industry);

  const allCustomers = StorageService.getStudents();
  const activeCustomers = allCustomers.filter((c) => c.status === 'active');

  const showRiskWidget =
    enabledCaps.includes('facility_incident_report') ||
    enabledCaps.includes('sop_risk_assessment') ||
    Boolean((currentOrganization?.settings as Record<string, unknown> | undefined)?.show_risk_dashboard);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pt-2 sm:pt-4" data-testid="director-home">
      {/* 환영 및 사업장 헤더 */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-950 rounded-xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-semibold">
            <Building2 className="w-3.5 h-3.5" />
            <span>{industryLabel}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {currentOrganization?.name || placeWord}
          </h1>
          <p className="text-slate-200 text-sm max-w-xl">
            {industryLabel} 운영을 위한 범용 워크스페이스입니다. {customerWord} 관리, 일정, 시설 및 설정을 효율적으로 운영해보세요.
          </p>
        </div>
      </div>

      {/* 사업장 맞춤형 첫걸음 퀘스트(Getting Started) 위젯 */}
      <GettingStartedQuestWidget
        onNavigate={onNavigate}
        organizationId={currentOrganization?.id}
        industryType={currentOrganization?.industry_type || industry}
        customerWord={customerWord}
        placeWord={placeWord}
        onOpenCustomerModal={() => setIsFormOpen(true)}
      />

      {/* 업종별 경영 건전성 자동 진단(Business Health Diagnostic) 위젯 */}
      <BusinessHealthWidget
        industryType={currentOrganization?.industry_type || industry}
        diagnosticInput={{
          totalCustomers: allCustomers.length,
          activeCustomers: activeCustomers.length,
          expiringCustomersThisMonth: allCustomers.length === 0 ? 0 : Math.round(allCustomers.length * 0.15),
          reEnrolledCustomersThisMonth: allCustomers.length === 0 ? 0 : Math.round(allCustomers.length * 0.12),
          inactiveTwoWeeksCount: Math.max(0, allCustomers.length - activeCustomers.length),
        }}
        onNavigate={onNavigate}
      />

      {/* 핵심 지표 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">전체 {customerWord}</p>
            <p className="text-2xl font-black text-slate-900 mt-1">{allCustomers.length}명</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-slate-50 text-slate-800 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">활동 중인 {customerWord}</p>
            <p className="text-2xl font-black text-emerald-600 mt-1">{activeCustomers.length}명</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">운영 상태</p>
            <p className="text-2xl font-black text-slate-800 mt-1">정상 운영 중</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-slate-50 text-slate-600 flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* 전사 통합 경영 리스크 지수 위젯 (안전사고/위험평가 기능 활성화 시에만 노출) */}
      {showRiskWidget && <ExecutiveRiskDashboardWidget />}

      {/* 빠른 작업 */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-xs">
        <h2 className="text-lg font-bold text-slate-900">자주 쓰는 업무</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setIsFormOpen(true)}
            className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 bg-slate-50/60 text-slate-900 hover:bg-slate-100/70 transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold">{customerWord} 신규 등록</p>
                <p className="text-xs text-slate-700/80">맞춤 정보 포함 등록</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-800" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold">{customerWord} 목록 조회</p>
                <p className="text-xs text-slate-500">전체 명단 및 상세</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold">{placeWord} 설정</p>
                <p className="text-xs text-slate-500">운영 기본 정보</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      </div>

      {isFormOpen && (
        <Suspense fallback={null}>
          <StudentFormModal
            isOpen={isFormOpen}
            onClose={() => setIsFormOpen(false)}
            onSaved={() => {
              setIsFormOpen(false);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
