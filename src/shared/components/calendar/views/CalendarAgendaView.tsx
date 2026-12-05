import React, { useMemo, type FC, type ReactNode } from 'react';
import { Calendar as CalendarIcon, MapPin, User } from 'lucide-react';
import { EmptyStateHero, StatusBadge } from '@/shared/components/ui';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import type { CalendarEventItem, CalendarSlotTarget } from '../types';
import { formatDateIso, groupEventsByAgendaDate } from '../utils/calendarMath';
import { resolveEventColors } from '../utils/eventColors';

export interface CalendarAgendaViewProps<T = any> {
  currentDate: Date;
  events: CalendarEventItem<T>[];
  rangeDays?: number;
  onEventClick?: (event: CalendarEventItem<T>) => void;
  onSlotClick?: (slot: CalendarSlotTarget) => void;
  renderAgendaEventExtra?: (event: CalendarEventItem<T>) => ReactNode;
  emptyActionLabel?: string;
  readOnly?: boolean;
}

/**
 * 구글 캘린더 스타일 '일정(Schedule/Agenda)' 목록 뷰.
 * 기준일로부터 향후 N일간의 일정을 날짜별로 시간순 그룹핑하여 모바일/데스크탑에서 한눈에 탐색합니다.
 */
export const CalendarAgendaView: FC<CalendarAgendaViewProps> = ({
  currentDate,
  events,
  rangeDays = 30,
  onEventClick,
  onSlotClick,
  renderAgendaEventExtra,
  emptyActionLabel = '새 일정 등록하기',
  readOnly = false,
}) => {
  const groups = useMemo(
    () => groupEventsByAgendaDate(events, currentDate, rangeDays),
    [events, currentDate, rangeDays]
  );

  if (groups.length === 0) {
    return (
      <div className={`${DESKTOP_CONTAINERS.wide} bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs`}>
        <EmptyStateHero
          icon={<CalendarIcon className="w-8 h-8" />}
          title="향후 예정된 일정이 없습니다"
          description={`${formatDateIso(currentDate)}부터 ${rangeDays}일 동안 등록된 일정이 없습니다.`}
          action={
            !readOnly && onSlotClick
              ? {
                  label: emptyActionLabel,
                  onClick: () => onSlotClick({ date: formatDateIso(currentDate), startTime: '09:00' }),
                }
              : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className={`${DESKTOP_CONTAINERS.wide} bg-white rounded-2xl border border-slate-200 shadow-2xs divide-y divide-slate-100 overflow-hidden`}>
      {groups.map((group) => (
        <div key={group.date} className="p-3 sm:p-4 flex flex-col sm:flex-row gap-3 sm:gap-5">
          {/* 좌측 날짜 배지 */}
          <div className="flex sm:flex-col items-center sm:items-start gap-2 sm:gap-0.5 sm:w-20 shrink-0">
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-extrabold tabular-nums ${
                group.isToday
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-900'
              }`}
            >
              {group.dayNumber}
            </span>
            <span
              className={`text-xs font-bold tabular-nums ${
                group.isToday ? 'text-blue-600' : 'text-slate-500'
              }`}
            >
              {group.month}월 · {group.dayOfWeek}요일
            </span>
          </div>

          {/* 우측 해당 일자 일정 카드 리스트 */}
          <div className="flex-1 min-w-0 space-y-2">
            {group.events.map((ev) => {
              const { palette, customStyle, accentStyle, isMuted } = resolveEventColors(ev);
              return (
                <div
                  key={ev.id}
                  onClick={() => onEventClick?.(ev)}
                  style={customStyle}
                  className={`rounded-xl border p-3 flex flex-col gap-2 cursor-pointer transition-all hover:shadow-xs ${
                    palette.bg
                  } ${palette.hoverBg} ${palette.border} ${isMuted ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`w-1.5 self-stretch rounded-full shrink-0 ${
                        accentStyle ? '' : palette.accentBar
                      }`}
                      style={accentStyle}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className={`text-sm font-extrabold truncate ${palette.text}`}>
                          {ev.title}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {ev.capacity && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white/80 text-slate-700 tabular-nums">
                              {ev.capacity.current}/{ev.capacity.max}명
                            </span>
                          )}
                          {ev.badgeText && (
                            <StatusBadge status="info" size="sm">
                              {ev.badgeText}
                            </StatusBadge>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-600">
                        <span className={`font-mono font-bold tabular-nums ${palette.subText}`}>
                          {ev.isAllDay ? '종일 일정' : `${ev.startTime} ~ ${ev.endTime}`}
                        </span>
                        {ev.staffName && (
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-slate-400" />
                            {ev.staffName}
                          </span>
                        )}
                        {ev.roomName && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            {ev.roomName}
                          </span>
                        )}
                      </div>

                      {ev.subtitle && (
                        <p className="text-xs text-slate-500 mt-1 truncate">{ev.subtitle}</p>
                      )}
                    </div>
                  </div>

                  {renderAgendaEventExtra && (
                    <div
                      className="flex justify-end gap-2 pt-2 border-t border-slate-200/70"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {renderAgendaEventExtra(ev)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
