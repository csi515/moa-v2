import { useState, useCallback, useEffect, useMemo } from 'react';
import { Plus } from 'lucide-react';
import { useIsDesktopLayout, useIsPhone } from '@/hooks/useMediaQuery';
import { Button } from '@/shared/components/ui';
import type {
  CalendarEventItem,
  CalendarViewMode,
  UnifiedScheduleCalendarProps,
} from './types';
import { formatDateIso } from './utils/calendarMath';
import { CalendarHeader } from './components/CalendarHeader';
import { CalendarWeekStrip } from './components/CalendarWeekStrip';
import { MiniMonthCalendar } from './components/MiniMonthCalendar';
import { CalendarSidebar } from './components/CalendarSidebar';
import { EventQuickDetailModal } from './components/EventQuickDetailModal';
import { CalendarMonthView } from './views/CalendarMonthView';
import { CalendarTimeGridView } from './views/CalendarTimeGridView';
import { CalendarAgendaView } from './views/CalendarAgendaView';
import { CalendarResourceTimelineView } from './views/CalendarResourceTimelineView';

/**
 * MOA v2 단일 통합 구글 캘린더 스타일 엔진 (UnifiedScheduleCalendar v2)
 *
 * - 반응형 3티어(Phone <768 | Tablet 768~1023 | Desktop >=1024) 적응형 레이아웃
 * - 데스크탑 접이식 좌측 사이드바(+ 만들기, 미니 월간 달력, 커스텀 필터 슬롯)
 * - 절대 좌표 시간축 그리드(1분 정밀 배치, Sweep-line 중첩 분할, 현재 시각 인디케이터, 라이브 드래그/리사이즈)
 * - 모바일 가로 스크롤 제로 UX(3일 보기, 월간+하단 일정 분할, 일정 목록 Agenda, 접이식 미니 달력, FAB)
 */
export function UnifiedScheduleCalendar<T = any>({
  mode,
  currentDate: externalDate,
  onDateChange,
  currentView: externalView,
  onViewChange,
  defaultView,
  weekStartsOn: externalWeekStartsOn,
  availableViews: externalAvailableViews,
  events,
  resources,
  timeConfig,
  onEventMove,
  onEventResize,
  onExternalDrop,
  onSlotClick,
  onEventClick,
  onRangeSelect,
  renderEventCard,
  confirmBeforeMove,
  readOnly = false,
  sidebarContent,
  showMiniCalendar,
  defaultSidebarOpen = true,
  onQuickCreate,
  quickCreateLabel = '일정 만들기',
  headerExtra,
  renderEventPopover,
  renderAgendaEventExtra,
  emptyStateActionLabel,
  className = '',
}: UnifiedScheduleCalendarProps<T>) {
  const isTimetable = mode === 'recurring_timetable';
  const isPhone = useIsPhone();
  const isDesktopLayout = useIsDesktopLayout();
  const weekStartsOn = externalWeekStartsOn ?? (isTimetable ? 1 : 0);
  const resolvedShowMini = showMiniCalendar ?? !isTimetable;

  // 가용 뷰 모드 결정
  const availableViews: CalendarViewMode[] = useMemo(() => {
    if (externalAvailableViews && externalAvailableViews.length > 0) {
      return externalAvailableViews;
    }
    if (isTimetable) {
      return ['week', 'day'];
    }
    return ['month', 'week', '3day', 'day', 'agenda', 'timeline'];
  }, [externalAvailableViews, isTimetable]);

  // 현재 날짜 관리 (controlled or uncontrolled)
  const [internalDate, setInternalDate] = useState<Date>(() => new Date());
  const currentDate = externalDate ?? internalDate;

  const handleDateChange = useCallback(
    (newDate: Date) => {
      if (onDateChange) {
        onDateChange(newDate);
      } else {
        setInternalDate(newDate);
      }
    },
    [onDateChange]
  );

  // 현재 뷰 관리 (모바일에서는 가로 스크롤 방지를 위해 3day/day 우선)
  const pickInitialView = (): CalendarViewMode => {
    if (defaultView && availableViews.includes(defaultView)) return defaultView;
    if (isPhone && !isTimetable) {
      if (availableViews.includes('3day')) return '3day';
      if (availableViews.includes('day')) return 'day';
      if (availableViews.includes('agenda')) return 'agenda';
    }
    if (availableViews.includes('week')) return 'week';
    return availableViews[0];
  };

  const [internalView, setInternalView] = useState<CalendarViewMode>(pickInitialView);
  const currentView = externalView ?? internalView;

  // 비제어 모드에서 모바일 ↔ 데스크탑 리사이징 시 뷰포트에 맞게 자동 보정
  useEffect(() => {
    if (externalView !== undefined) return;
    if (isPhone && !isTimetable && internalView === 'week' && availableViews.includes('3day')) {
      setInternalView('3day');
    } else if (isDesktopLayout && internalView === '3day' && availableViews.includes('week')) {
      setInternalView('week');
    }
  }, [isPhone, isDesktopLayout, isTimetable, externalView, internalView, availableViews]);

  const handleViewChange = useCallback(
    (newView: CalendarViewMode) => {
      if (onViewChange) {
        onViewChange(newView);
      } else {
        setInternalView(newView);
      }
    },
    [onViewChange]
  );

  // 사이드바 · 모바일 미니달력 · 퀵 상세 팝오버 상태
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(defaultSidebarOpen);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isMobileMiniOpen, setIsMobileMiniOpen] = useState(false);
  const [popoverEvent, setPopoverEvent] = useState<CalendarEventItem<T> | null>(null);

  const hasSidebar = Boolean(resolvedShowMini || onQuickCreate || sidebarContent);

  const handleToggleSidebar = useCallback(() => {
    if (isDesktopLayout) {
      setIsDesktopSidebarOpen((prev) => !prev);
    } else {
      setIsMobileDrawerOpen((prev) => !prev);
    }
  }, [isDesktopLayout]);

  // 날짜 네비게이션
  const handlePrev = useCallback(() => {
    const next = new Date(currentDate);
    if (currentView === 'month') {
      next.setMonth(next.getMonth() - 1);
    } else if (currentView === 'week') {
      next.setDate(next.getDate() - 7);
    } else if (currentView === '3day') {
      next.setDate(next.getDate() - 3);
    } else if (currentView === 'agenda') {
      next.setDate(next.getDate() - 14);
    } else {
      next.setDate(next.getDate() - 1);
    }
    handleDateChange(next);
  }, [currentDate, currentView, handleDateChange]);

  const handleNext = useCallback(() => {
    const next = new Date(currentDate);
    if (currentView === 'month') {
      next.setMonth(next.getMonth() + 1);
    } else if (currentView === 'week') {
      next.setDate(next.getDate() + 7);
    } else if (currentView === '3day') {
      next.setDate(next.getDate() + 3);
    } else if (currentView === 'agenda') {
      next.setDate(next.getDate() + 14);
    } else {
      next.setDate(next.getDate() + 1);
    }
    handleDateChange(next);
  }, [currentDate, currentView, handleDateChange]);

  const handleToday = useCallback(() => {
    handleDateChange(new Date());
  }, [handleDateChange]);

  // 월간 뷰 일간 드릴다운
  const handleMonthDrillDown = useCallback(
    (selectedDate: Date) => {
      handleDateChange(selectedDate);
      if (availableViews.includes('day')) {
        handleViewChange('day');
      }
    },
    [handleDateChange, handleViewChange, availableViews]
  );

  // 이벤트 클릭 통합 핸들러
  const handleEventClickInternal = useCallback(
    (ev: CalendarEventItem<T>) => {
      if (renderEventPopover) {
        setPopoverEvent(ev);
      } else {
        onEventClick?.(ev);
      }
    },
    [renderEventPopover, onEventClick]
  );

  const activeDateStr = formatDateIso(currentDate);

  return (
    <div className={`space-y-3 relative ${className}`}>
      {/* 1. 구글 캘린더 스타일 통합 상단 헤더 */}
      <CalendarHeader
        mode={mode}
        currentDate={currentDate}
        currentView={currentView}
        availableViews={availableViews}
        weekStartsOn={weekStartsOn}
        onViewChange={handleViewChange}
        onPrev={handlePrev}
        onNext={handleNext}
        onToday={handleToday}
        isDesktopLayout={isDesktopLayout}
        hasSidebar={hasSidebar}
        isSidebarOpen={isDesktopSidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        isMobileMiniOpen={isMobileMiniOpen}
        onToggleMobileMini={() => setIsMobileMiniOpen((prev) => !prev)}
        showMiniCalendar={resolvedShowMini}
        headerExtra={headerExtra}
      />

      {/* 2. 모바일/태블릿: 상단 접이식 미니 월간 달력 */}
      {!isDesktopLayout && resolvedShowMini && isMobileMiniOpen && (
        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs">
          <MiniMonthCalendar
            selectedDate={currentDate}
            onSelectDate={(d) => {
              handleDateChange(d);
              setIsMobileMiniOpen(false);
            }}
            events={events}
          />
        </div>
      )}

      {/* 3. 본문: 데스크탑 2단 (좌측 사이드바 + 메인 뷰) / 모바일·태블릿 1단 */}
      <div className="flex flex-col lg:flex-row gap-4 items-stretch">
        <CalendarSidebar
          isDesktopOpen={isDesktopSidebarOpen}
          isMobileDrawerOpen={isMobileDrawerOpen}
          onCloseMobileDrawer={() => setIsMobileDrawerOpen(false)}
          isDesktopLayout={isDesktopLayout}
          selectedDate={currentDate}
          onSelectDate={handleDateChange}
          events={events}
          showMiniCalendar={resolvedShowMini}
          onQuickCreate={
            !readOnly && onQuickCreate
              ? () => onQuickCreate({ date: activeDateStr, startTime: '09:00' })
              : undefined
          }
          quickCreateLabel={quickCreateLabel}
          sidebarContent={sidebarContent}
        />

        <div className="flex-1 min-w-0 space-y-3">
          {/* 일간/3일/타임라인 모드 상단 7일 퀵 스트립 */}
          {(currentView === 'day' || currentView === '3day' || currentView === 'timeline') &&
            !isTimetable && (
              <CalendarWeekStrip
                currentDate={currentDate}
                onDateSelect={handleDateChange}
                events={events}
              />
            )}

          {currentView === 'month' && (
            <CalendarMonthView
              currentDate={currentDate}
              events={events}
              onSelectDate={handleDateChange}
              onDrillDownDay={
                availableViews.includes('day') ? handleMonthDrillDown : undefined
              }
              onSlotClick={onSlotClick}
              onEventClick={handleEventClickInternal}
              renderEventCard={
                renderEventCard ? (ev) => renderEventCard(ev, 'month') : undefined
              }
              renderAgendaEventExtra={renderAgendaEventExtra}
              isPhone={isPhone}
              readOnly={readOnly}
            />
          )}

          {(currentView === 'week' || currentView === '3day' || currentView === 'day') && (
            <CalendarTimeGridView
              viewType={currentView}
              mode={mode}
              currentDate={currentDate}
              events={events}
              resources={resources}
              weekStartsOn={weekStartsOn}
              startHour={timeConfig?.startHour ?? 8}
              endHour={timeConfig?.endHour ?? 22}
              slotInterval={timeConfig?.slotInterval ?? 30}
              readOnly={readOnly}
              isDesktopLayout={isDesktopLayout}
              onEventMove={onEventMove}
              onEventResize={onEventResize}
              onExternalDrop={onExternalDrop}
              onSlotClick={onSlotClick}
              onEventClick={handleEventClickInternal}
              onRangeSelect={onRangeSelect}
              renderEventCard={
                renderEventCard ? (ev, v) => renderEventCard(ev, v) : undefined
              }
              confirmBeforeMove={confirmBeforeMove}
            />
          )}

          {currentView === 'agenda' && (
            <CalendarAgendaView
              currentDate={currentDate}
              events={events}
              onEventClick={handleEventClickInternal}
              onSlotClick={onSlotClick}
              renderAgendaEventExtra={renderAgendaEventExtra}
              emptyActionLabel={emptyStateActionLabel}
              readOnly={readOnly}
            />
          )}

          {currentView === 'timeline' && (
            <CalendarResourceTimelineView
              mode={mode}
              currentDate={currentDate}
              events={events}
              resources={resources}
              startHour={timeConfig?.startHour ?? 8}
              endHour={timeConfig?.endHour ?? 22}
              slotInterval={timeConfig?.slotInterval ?? 30}
              readOnly={readOnly}
              onEventMove={onEventMove}
              onEventResize={onEventResize}
              onSlotClick={onSlotClick}
              onEventClick={handleEventClickInternal}
              renderEventCard={
                renderEventCard ? (ev) => renderEventCard(ev, 'timeline') : undefined
              }
            />
          )}
        </div>
      </div>

      {/* 4. 모바일/태블릿 전용 캘린더 영역 내부 플로팅 등록 버튼 (하단 독/전역 FAB와 비충돌) */}
      {!isDesktopLayout && !readOnly && onQuickCreate && (
        <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex justify-end pointer-events-none z-20 pr-1">
          <Button
            type="button"
            variant="primary"
            size="lg"
            onClick={() => onQuickCreate({ date: activeDateStr, startTime: '09:00' })}
            aria-label={quickCreateLabel}
            className="pointer-events-auto rounded-2xl shadow-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white min-h-[48px] px-4"
            leftIcon={<Plus className="w-5 h-5" />}
          >
            {quickCreateLabel}
          </Button>
        </div>
      )}

      {/* 5. 내장 Quick Detail 팝오버 모달 */}
      <EventQuickDetailModal
        event={popoverEvent}
        onClose={() => setPopoverEvent(null)}
        renderPopover={renderEventPopover}
      />
    </div>
  );
}
