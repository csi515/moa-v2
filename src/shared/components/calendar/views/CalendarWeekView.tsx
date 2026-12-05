import type { FC, ReactNode } from 'react';
import type {
  CalendarEngineMode,
  CalendarEventItem,
  CalendarRangeTarget,
  CalendarSlotTarget,
} from '../types';
import { CalendarTimeGridView } from './CalendarTimeGridView';

export interface CalendarWeekViewProps<T = any> {
  mode: CalendarEngineMode;
  currentDate: Date;
  events: CalendarEventItem<T>[];
  weekStartsOn?: 0 | 1;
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
  onExternalDrop?: (
    e: React.DragEvent,
    target: CalendarSlotTarget
  ) => Promise<boolean | void> | void;
  onSlotClick?: (slot: CalendarSlotTarget) => void;
  onEventClick?: (event: CalendarEventItem<T>) => void;
  onRangeSelect?: (range: CalendarRangeTarget) => void;

  renderEventCard?: (event: CalendarEventItem<T>, view: 'week') => ReactNode;
  renderEmptySlot?: (slot: CalendarSlotTarget) => ReactNode;
  confirmBeforeMove?: (
    event: CalendarEventItem<T>,
    target: CalendarSlotTarget
  ) => Promise<boolean>;
}

/** 하위 호환 Wrapper: 내부 구현은 통합 절대좌표 그리드(CalendarTimeGridView)에 위임 */
export const CalendarWeekView: FC<CalendarWeekViewProps> = ({
  renderEventCard,
  renderEmptySlot: _renderEmptySlot,
  ...rest
}) => (
  <CalendarTimeGridView
    {...rest}
    viewType="week"
    renderEventCard={
      renderEventCard ? (ev) => renderEventCard(ev, 'week') : undefined
    }
  />
);
