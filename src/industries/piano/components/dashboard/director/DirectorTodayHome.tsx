import { useCallback, useMemo, useState, type FC } from 'react';
import { useGetIdentity } from '@refinedev/core';
import { useQueryClient } from '@tanstack/react-query';
import { StorageService } from '@/services/storage';
import { formatCurrency, formatKoreanDate } from '@/utils/formatters';
import { usePianoNavigate } from '@/industries/piano/layout/usePianoNavigate';
import { useDirectorTodayDashboard } from './useDirectorTodayDashboard';
import { DirectorTodayScheduleSection } from './DirectorTodayScheduleSection';
import { DirectorTodayUnpaidSection } from './DirectorTodayUnpaidSection';
import { PianoDirector3SecBriefingCard } from './PianoDirector3SecBriefingCard';
import { DirectorInteractiveOnboardingWizard } from './DirectorInteractiveOnboardingWizard';
import { useApp } from '@/context/AppContext';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { GettingStartedQuestWidget } from '@/app/onboarding/GettingStartedQuestWidget';
import { usePermissions } from '@/core/auth/usePermissions';
import type { NavTab } from '@/context/AppContext';
import { todayIsoLocal } from '../../attendance/pianoAttendanceHelpers';
/** 원장 홈 — Getting Started → 오늘 일정 → 미납 */
export const DirectorTodayHome: FC = () => {
  const queryClient = useQueryClient();
  const { currentUser } = useApp();
  const { data: identity } = useGetIdentity<{ name?: string; email?: string }>();
  const { currentOrganization } = useOrganization();
  const { isOwner } = usePermissions();
  const navigate = usePianoNavigate();
  const data = useDirectorTodayDashboard();

  const GENERIC_NAMES = new Set(['대표', '원장', '사장', '관리자', '직원', '사업자', '사업주', '사용자']);
  const greetingName =
    (currentUser.name && !GENERIC_NAMES.has(currentUser.name.trim()) ? currentUser.name : undefined) ||
    (identity?.name && !GENERIC_NAMES.has(identity.name.trim()) ? identity.name : undefined) ||
    identity?.email ||
    currentUser.name ||
    '원장';

  const handleQuestNavigate = useCallback(
    (tab: string) => {
      navigate(tab as NavTab);
    },
    [navigate]
  );

  const {
    stats,
    students,
    todayClasses,
    unpaidInvoices,
    unpaidTotal,
    unpaidStudentCount,
    makeupPendingCount,
  } = data;
  const today = todayIsoLocal();

  const isEmpty = stats.activeStudents === 0;
  const [isOnboardingWizardOpen, setIsOnboardingWizardOpen] = useState(false);

  return (
    <div className="space-y-3 sm:space-y-4 pb-4 max-w-5xl mx-auto w-full" data-testid="director-home">
      <section className="bg-white border border-slate-200 rounded-xl py-3.5 px-4 sm:p-5 shadow-xs">
        <p className="text-xs text-slate-400 font-medium">
          {formatKoreanDate(new Date().toISOString())}
        </p>
        <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate mt-0.5">
          안녕하세요, {greetingName}님
        </h2>
        <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-snug">
          {isEmpty
            ? '신규 학생을 등록하고 수업을 시작해보세요.'
            : [
                todayClasses.length > 0
                  ? `오늘 수업 ${todayClasses.length}개 반`
                  : '오늘 수업 없음',
                isOwner
                  ? unpaidStudentCount > 0
                    ? `미납 ${unpaidStudentCount}명(${formatCurrency(unpaidTotal)})`
                    : '미납 없음'
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
        </p>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          {isEmpty ? (
            <>
              <button
                type="button"
                onClick={() => setIsOnboardingWizardOpen(true)}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
              >
                <span>초기 설정 마법사 시작</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('students')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium transition-colors cursor-pointer min-h-[36px]"
              >
                원생 직접 등록
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsOnboardingWizardOpen(true)}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <span>학원 설정 마법사</span>
            </button>
          )}
        </div>
      </section>

      <PianoDirector3SecBriefingCard
        students={students}
        invoices={isOwner ? unpaidInvoices : []}
        todayIso={today}
        makeupPendingCount={makeupPendingCount}
        onNavigate={navigate}
        showFinance={isOwner}
      />

      {isOwner && (
        <GettingStartedQuestWidget
          onNavigate={handleQuestNavigate}
          organizationId={currentOrganization?.id}
          industryType={currentOrganization?.industry_type || 'piano'}
          customerWord="원생"
          placeWord="학원"
          compactWhenComplete
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
        <div className="lg:col-span-2">
          <DirectorTodayScheduleSection
            todayClasses={todayClasses}
            students={students}
            onOpenSchedule={() => navigate('timetable')}
          />
        </div>
        {isOwner ? (
          <div className="lg:col-span-2">
            <DirectorTodayUnpaidSection
              invoices={unpaidInvoices}
              onOpenUnpaid={() => navigate('unpaid')}
            />
          </div>
        ) : null}
      </div>

      <DirectorInteractiveOnboardingWizard
        isOpen={isOnboardingWizardOpen}
        onClose={() => setIsOnboardingWizardOpen(false)}
        organizationId={currentOrganization?.id}
        onCompleted={() => {
          setIsOnboardingWizardOpen(false);
          queryClient.invalidateQueries();
          StorageService.notifyListeners('*');
        }}
      />
    </div>
  );
};
