import type { FC, ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calendar as CalendarIcon,
  PanelLeft,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '@/shared/components/ui';
import type { CalendarEngineMode, CalendarViewMode } from '../types';
import { getConsecutiveDaysForDate, getWeekDaysForDate } from '../utils/calendarMath';

export interface CalendarHeaderProps {
  mode: CalendarEngineMode;
  currentDate: Date;
  currentView: CalendarViewMode;
  availableViews: CalendarViewMode[];
  weekStartsOn?: 0 | 1;
  onViewChange: (view: CalendarViewMode) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  isDesktopLayout?: boolean;
  hasSidebar?: boolean;
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
  isMobileMiniOpen?: boolean;
  onToggleMobileMini?: () => void;
  showMiniCalendar?: boolean;
  headerExtra?: ReactNode;
}

const VIEW_LABELS: Record<CalendarViewMode, string> = {
  day: '일간',
  '3day': '3일',
  week: '주간',
  month: '월간',
  agenda: '일정',
  timeline: '자원별',
};

const VIEW_SHORT_LABELS: Record<CalendarViewMode, string> = {
  day: '일',
  '3day': '3일',
  week: '주',
  month: '월',
  agenda: '일정',
  timeline: '자원',
};

export const CalendarHeader: FC<CalendarHeaderProps> = ({
  mode,
  currentDate,
  currentView,
  availableViews,
  weekStartsOn = 0,
  onViewChange,
  onPrev,
  onNext,
  onToday,
  isDesktopLayout = true,
  hasSidebar = false,
  isSidebarOpen = true,
  onToggleSidebar,
  isMobileMiniOpen = false,
  onToggleMobileMini,
  showMiniCalendar = false,
  headerExtra,
}) => {
  const isTimetable = mode === 'recurring_timetable';

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;
  const day = currentDate.getDate();

  let titleLabel = `${year}년 ${month}월`;
  if (!isTimetable) {
    if (currentView === 'day' || currentView === 'timeline') {
      const dayOfWeekKo = ['일', '월', '화', '수', '목', '금', '토'][currentDate.getDay()];
      titleLabel = `${year}년 ${month}월 ${day}일 (${dayOfWeekKo})`;
    } else if (currentView === '3day') {
      const days = getConsecutiveDaysForDate(currentDate, 3);
      const start = days[0];
      const end = days[2];
      titleLabel = `${start.date.slice(5).replace('-', '.')} ~ ${end.date.slice(5).replace('-', '.')}`;
    } else if (currentView === 'week') {
      const week = getWeekDaysForDate(currentDate, weekStartsOn);
      const start = week[0];
      const end = week[6];
      titleLabel = `${start.date.slice(5).replace('-', '.')} ~ ${end.date.slice(5).replace('-', '.')}`;
    }
  } else {
    titleLabel = '주간 정규 시간표';
  }

  return (
    <div className="flex flex-col gap-2.5 pb-3 border-b border-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* 좌측: 사이드바/필터 토글 + 오늘 + 이전/다음 + 날짜 제목 */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          {hasSidebar && onToggleSidebar && (
            <Button
              type="button"
              variant="outline"
              size="icon-md"
              onClick={onToggleSidebar}
              aria-label={
                isDesktopLayout
                  ? isSidebarOpen
                    ? '사이드바 접기'
                    : '사이드바 펼치기'
                  : '필터 및 미니달력 열기'
              }
              title={isDesktopLayout ? '사이드바 접기/펼치기' : '필터'}
              className={isDesktopLayout && isSidebarOpen ? 'bg-slate-100 border-slate-300' : ''}
            >
              {isDesktopLayout ? (
                <PanelLeft className="w-4 h-4 text-slate-700" />
              ) : (
                <SlidersHorizontal className="w-4 h-4 text-slate-700" />
              )}
            </Button>
          )}

          {!isTimetable && (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={onToday}
                className="px-3 text-xs font-bold"
              >
                오늘
              </Button>
              <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
                <button
                  type="button"
                  onClick={onPrev}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-600 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer"
                  aria-label="이전"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="w-px h-5 bg-slate-200" />
                <button
                  type="button"
                  onClick={onNext}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-600 hover:bg-slate-50 active:bg-slate-100 transition-colors cursor-pointer"
                  aria-label="다음"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* 날짜 타이틀 (모바일에서 미니 달력 토글 가능) */}
          {!isDesktopLayout && showMiniCalendar && !isTimetable && onToggleMobileMini ? (
            <button
              type="button"
              onClick={onToggleMobileMini}
              className="min-h-[44px] px-2 rounded-xl hover:bg-slate-100 flex items-center gap-1 text-left transition-colors cursor-pointer min-w-0"
              aria-expanded={isMobileMiniOpen}
            >
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight truncate tabular-nums">
                {titleLabel}
              </h3>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-150 ${
                  isMobileMiniOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          ) : (
            <div className="flex items-center gap-2 pl-1 min-w-0">
              {isTimetable && <CalendarIcon className="w-5 h-5 text-slate-800 shrink-0" />}
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate tabular-nums">
                {titleLabel}
              </h3>
            </div>
          )}
        </div>

        {/* 우측: 추가 컨트롤 + 뷰 스위처 */}
        <div className="flex items-center gap-2 flex-wrap">
          {headerExtra}

          {availableViews.length > 1 && (
            <div
              className="inline-flex items-center bg-slate-100 p-1 rounded-xl shadow-2xs"
              role="tablist"
              aria-label="캘린더 보기 방식"
            >
              {availableViews.map((v) => {
                const isActive = currentView === v;
                return (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onViewChange(v)}
                    className={`min-h-[44px] min-w-[44px] lg:min-h-[36px] px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-white text-blue-700 shadow-2xs font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="sm:hidden">{VIEW_SHORT_LABELS[v]}</span>
                    <span className="hidden sm:inline">{VIEW_LABELS[v]}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
