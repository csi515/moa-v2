import type { FC, ReactNode } from 'react';
import type {
  CalendarEngineMode,
  CalendarEventItem,
  CalendarResourceColumn,
  CalendarSlotTarget,
} from '../types';
import { CalendarTimeGridView } from './CalendarTimeGridView';

export interface CalendarDayViewProps<T = any> {
  mode: CalendarEngineMode;
  currentDate: Date;
  events: CalendarEventItem<T>[];
  resources?: CalendarResourceColumn[];
  startHour?: number;
  endHour?: number;
  slotInterval?: number;
  readOnly?: boolean;
  isDesktopLayout?: boolean;

  onEventMove?: (
    event: CalendarEventItem<T>,
    target: CalendarSlotTarget
  ) => Promise<boolean | void>;
  onEventResize?: (
    event: CalendarEventItem<T>,
    target: { endTime: string }
  ) => Promise<boolean | void>;
  onSlotClick?: (slot: CalendarSlotTarget) => void;
  onEventClick?: (event: CalendarEventItem<T>) => void;

  renderEventCard?: (event: CalendarEventItem<T>, view: 'day') => ReactNode;
  renderEmptySlot?: (slot: CalendarSlotTarget) => ReactNode;
}

/** 하위 호환 Wrapper: 내부 구현은 통합 절대좌표 그리드(CalendarTimeGridView)에 위임 */
export const CalendarDayView: FC<CalendarDayViewProps> = ({
  renderEventCard,
  renderEmptySlot: _renderEmptySlot,
  ...rest
}) => (
  <CalendarTimeGridView
    {...rest}
    viewType="day"
    renderEventCard={
      renderEventCard ? (ev) => renderEventCard(ev, 'day') : undefined
    }
  />
);
