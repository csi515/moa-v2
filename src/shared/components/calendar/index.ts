export { UnifiedScheduleCalendar } from './UnifiedScheduleCalendar';
export { CalendarTimeGridView } from './views/CalendarTimeGridView';
export { CalendarAgendaView } from './views/CalendarAgendaView';
export { MiniMonthCalendar } from './components/MiniMonthCalendar';
export { CalendarSidebar } from './components/CalendarSidebar';
export { EventQuickDetailModal } from './components/EventQuickDetailModal';
export type {
  CalendarViewMode,
  CalendarEngineMode,
  CalendarEventItem,
  CalendarResourceColumn,
  CalendarSlotTarget,
  CalendarRangeTarget,
  CalendarTimeConfig,
  UnifiedScheduleCalendarProps,
} from './types';
export {
  DAYS_OF_WEEK,
  SUNDAY_FIRST_DAYS,
  toMinutes,
  toHhmm,
  formatDateIso,
  parseDateIso,
  generateTimeSlots,
  getWeekDaysForDate,
  getMonthGridDays,
  getConsecutiveDaysForDate,
  groupEventsByAgendaDate,
} from './utils/calendarMath';
export {
  computeTimeBlockGeometry,
  layoutOverlappingEvents,
  snapOffsetYToMinutes,
  computeMovedEventRange,
  computeNowIndicatorTopPercent,
  type TimeGridConfig,
  type TimeBlockGeometry,
  type PositionedCalendarEvent,
} from './utils/timeGridLayout';
export { EVENT_COLOR_MAP, resolveEventColors } from './utils/eventColors';
