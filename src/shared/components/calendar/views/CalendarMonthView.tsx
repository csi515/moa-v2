import React, { useMemo, useState, type FC, type ReactNode } from 'react';
import { CalendarDays, Clock, Plus } from 'lucide-react';
import { Button, EmptyStateHero, Modal, StatusBadge } from '@/shared/components/ui';
import type { CalendarEventItem, CalendarSlotTarget } from '../types';
import {
  formatDateIso,
  getMonthGridDays,
  parseDateIso,
  SUNDAY_FIRST_DAYS,
  type MonthDayInfo,
} from '../utils/calendarMath';
import { resolveEventColors } from '../utils/eventColors';

export interface CalendarMonthViewProps<T = any> {
  currentDate: Date;
  events: CalendarEventItem<T>[];
  onSelectDate: (date: Date) => void;
  onDrillDownDay?: (date: Date) => void;
  onSlotClick?: (slot: CalendarSlotTarget) => void;
  onEventClick?: (event: CalendarEventItem<T>) => void;
  renderEventCard?: (event: CalendarEventItem<T>, view: 'month') => ReactNode;
  renderAgendaEventExtra?: (event: CalendarEventItem<T>) => ReactNode;
  isPhone?: boolean;
  readOnly?: boolean;
}

export const CalendarMonthView: FC<CalendarMonthViewProps> = ({
  currentDate,
  events,
  onSelectDate,
  onDrillDownDay,
  onSlotClick,
  onEventClick,
  renderEventCard,
  renderAgendaEventExtra,
  isPhone = false,
  readOnly = false,
}) => {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth() + 1;
  const selectedDateStr = formatDateIso(currentDate);

  const [overflowDay, setOverflowDay] = useState<MonthDayInfo | null>(null);

  const days: MonthDayInfo[] = useMemo(
    () => getMonthGridDays(year, month),
    [year, month]
  );

  // 날짜별 이벤트 그룹핑 (종일 우선 + 시작 시각 오름차순)
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of events) {
      if (!ev.date) continue;
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    for (const [key, list] of map.entries()) {
      list.sort((a, b) => {
        if (Boolean(a.isAllDay) !== Boolean(b.isAllDay)) return a.isAllDay ? -1 : 1;
        return a.startTime.localeCompare(b.startTime);
      });
      map.set(key, list);
    }
    return map;
  }, [events]);

  const selectedDayEvents = useMemo(
    () => eventsByDate.get(selectedDateStr) ?? [],
    [eventsByDate, selectedDateStr]
  );

  const selectedDateObj = useMemo(() => parseDateIso(selectedDateStr), [selectedDateStr]);
  const selectedDayLabel = `${selectedDateObj.getMonth() + 1}월 ${selectedDateObj.getDate()}일 (${
    SUNDAY_FIRST_DAYS[selectedDateObj.getDay()]
  })`;

  const handleCellClick = (day: MonthDayInfo) => {
    const [y, m, d] = day.date.split('-').map(Number);
    const clicked = new Date(y, m - 1, d);
    onSelectDate(clicked);
    if (!isPhone && !readOnly && day.date === selectedDateStr) {
      onSlotClick?.({ date: day.date, dayOfWeek: day.dayOfWeek, startTime: '09:00' });
    }
  };

  const overflowEvents = overflowDay ? eventsByDate.get(overflowDay.date) ?? [] : [];

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col">
        {/* 요일 헤더 (일 ~ 토) */}
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 text-center text-xs font-extrabold py-2 text-slate-700">
          {SUNDAY_FIRST_DAYS.map((label, idx) => (
            <div
              key={label}
              className={
                idx === 0 ? 'text-rose-600' : idx === 6 ? 'text-blue-600' : 'text-slate-700'
              }
            >
              {label}
            </div>
          ))}
        </div>

        {/* 날짜 그리드 */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 flex-1 auto-rows-fr">
          {days.map((day) => {
            const dayEvents = eventsByDate.get(day.date) ?? [];
            const isSun = day.dayOfWeek === '일';
            const isSat = day.dayOfWeek === '토';
            const isSelected = day.date === selectedDateStr;

            return (
              <div
                key={day.date}
                onClick={() => handleCellClick(day)}
                className={`flex flex-col transition-colors cursor-pointer group ${
                  isPhone ? 'min-h-[56px] p-1 items-center' : 'min-h-[104px] p-1.5 hover:bg-slate-50/40'
                } ${!day.isCurrentMonth ? 'bg-slate-50/50 text-slate-300' : 'bg-white'} ${
                  isSelected && !day.isToday ? 'bg-blue-50/40 ring-1 ring-blue-300 ring-inset' : ''
                }`}
              >
                {/* 날짜 번호 */}
                <div
                  className={`flex items-center ${
                    isPhone ? 'justify-center' : 'justify-between mb-1 w-full'
                  }`}
                >
                  <span
                    className={`text-xs font-extrabold inline-flex items-center justify-center w-7 h-7 rounded-full tabular-nums transition-transform group-hover:scale-105 ${
                      day.isToday
                        ? 'bg-blue-600 text-white shadow-xs'
                        : isSelected
                          ? 'bg-blue-100 text-blue-800'
                          : isSun
                            ? day.isCurrentMonth
                              ? 'text-rose-600'
                              : 'text-rose-300'
                            : isSat
                              ? day.isCurrentMonth
                                ? 'text-blue-600'
                                : 'text-blue-300'
                              : day.isCurrentMonth
                                ? 'text-slate-800'
                                : 'text-slate-300'
                    }`}
                  >
                    {day.dayNumber}
                  </span>

                  {!isPhone && dayEvents.length > 0 && (
                    <span className="text-[10px] font-bold text-slate-500 tabular-nums px-1">
                      {dayEvents.length}
                    </span>
                  )}
                </div>

                {/* 모바일: 컴팩트 도트/미니 바 | 태블릿·데스크탑: 구글 캘린더 칩 (최대 3개 + 더보기) */}
                {isPhone ? (
                  <div className="flex items-center justify-center gap-1 mt-1 min-h-[10px]">
                    {dayEvents.slice(0, 3).map((ev) => {
                      const { palette, accentStyle } = resolveEventColors(ev);
                      return (
                        <span
                          key={ev.id}
                          style={accentStyle}
                          className={`w-1.5 h-1.5 rounded-full ${accentStyle ? '' : palette.dot}`}
                        />
                      );
                    })}
                    {dayEvents.length > 3 && (
                      <span className="text-[9px] font-bold text-slate-500 leading-none">+</span>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1 flex-1 w-full overflow-hidden">
                    {dayEvents.slice(0, 3).map((ev) => {
                      if (renderEventCard) {
                        return (
                          <div
                            key={ev.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEventClick?.(ev);
                            }}
                          >
                            {renderEventCard(ev, 'month')}
                          </div>
                        );
                      }

                      const { palette, customStyle, accentStyle, isMuted } = resolveEventColors(ev);
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEventClick?.(ev);
                          }}
                          style={customStyle}
                          className={`w-full text-left px-1.5 py-0.5 rounded-md text-[11px] font-bold truncate border flex items-center gap-1.5 transition-all cursor-pointer ${
                            palette.bg
                          } ${palette.hoverBg} ${palette.text} ${palette.border} ${
                            isMuted ? 'opacity-60' : ''
                          }`}
                          title={ev.isAllDay ? ev.title : `${ev.startTime} ${ev.title}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              accentStyle ? '' : palette.dot
                            }`}
                            style={accentStyle}
                          />
                          {!ev.isAllDay && (
                            <span className={`text-[10px] font-mono tabular-nums shrink-0 ${palette.subText}`}>
                              {ev.startTime}
                            </span>
                          )}
                          <span className="truncate">{ev.title}</span>
                        </button>
                      );
                    })}

                    {dayEvents.length > 3 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOverflowDay(day);
                        }}
                        className="w-full text-left px-1.5 py-0.5 rounded text-[10px] font-extrabold text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                      >
                        +{dayEvents.length - 3}개 더보기
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 모바일 전용: 하단 선택일 일정 리스트 (구글 캘린더 모바일 월간+일정 분할 UX) */}
      {isPhone && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 tabular-nums">
              <CalendarDays className="w-4 h-4 text-blue-600" />
              <span>{selectedDayLabel}</span>
              <span className="text-xs font-bold text-slate-400">
                {selectedDayEvents.length}건
              </span>
            </h4>
            {!readOnly && onSlotClick && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<Plus className="w-3.5 h-3.5" />}
                onClick={() =>
                  onSlotClick({
                    date: selectedDateStr,
                    dayOfWeek: SUNDAY_FIRST_DAYS[selectedDateObj.getDay()],
                    startTime: '09:00',
                  })
                }
              >
                추가
              </Button>
            )}
          </div>

          {selectedDayEvents.length === 0 ? (
            <EmptyStateHero
              icon={<Clock className="w-7 h-7" />}
              title="등록된 일정이 없습니다"
              description="선택한 날짜에 예정된 일정이 없습니다."
              action={
                !readOnly && onSlotClick
                  ? {
                      label: '이 날짜에 일정 등록하기',
                      onClick: () =>
                        onSlotClick({
                          date: selectedDateStr,
                          dayOfWeek: SUNDAY_FIRST_DAYS[selectedDateObj.getDay()],
                          startTime: '09:00',
                        }),
                    }
                  : undefined
              }
            />
          ) : (
            <div className="space-y-2">
              {selectedDayEvents.map((ev) => {
                const { palette, customStyle, accentStyle, isMuted } = resolveEventColors(ev);
                return (
                  <div
                    key={ev.id}
                    onClick={() => onEventClick?.(ev)}
                    style={customStyle}
                    className={`rounded-xl border p-3 flex flex-col gap-2 cursor-pointer transition-colors ${palette.bg} ${palette.border} ${
                      isMuted ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`w-1 self-stretch rounded-full shrink-0 ${
                          accentStyle ? '' : palette.accentBar
                        }`}
                        style={accentStyle}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-sm font-extrabold truncate ${palette.text}`}>
                            {ev.title}
                          </span>
                          {ev.badgeText && (
                            <StatusBadge status="info" size="sm">
                              {ev.badgeText}
                            </StatusBadge>
                          )}
                        </div>
                        <p className={`text-xs font-mono tabular-nums mt-0.5 ${palette.subText}`}>
                          {ev.isAllDay ? '종일 일정' : `${ev.startTime} ~ ${ev.endTime}`}
                          {ev.staffName ? ` · ${ev.staffName}` : ''}
                        </p>
                        {ev.subtitle && (
                          <p className="text-xs text-slate-600 mt-0.5 truncate">{ev.subtitle}</p>
                        )}
                      </div>
                    </div>
                    {renderAgendaEventExtra && (
                      <div
                        className="flex justify-end gap-2 pt-1.5 border-t border-slate-200/70"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {renderAgendaEventExtra(ev)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 데스크탑/태블릿: +N개 더보기 전체 일정 Modal */}
      <Modal
        isOpen={Boolean(overflowDay)}
        onClose={() => setOverflowDay(null)}
        title={
          overflowDay
            ? `${Number(overflowDay.date.slice(5, 7))}월 ${overflowDay.dayNumber}일 (${overflowDay.dayOfWeek}) 전체 일정`
            : ''
        }
        maxWidth="sm"
        intent="view"
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            {onDrillDownDay && overflowDay && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const [y, m, d] = overflowDay.date.split('-').map(Number);
                  setOverflowDay(null);
                  onDrillDownDay(new Date(y, m - 1, d));
                }}
              >
                일간 시간표로 보기
              </Button>
            )}
            <Button type="button" variant="secondary" onClick={() => setOverflowDay(null)}>
              닫기
            </Button>
          </div>
        }
      >
        <div className="p-4 space-y-2 max-h-[60vh] overflow-y-auto">
          {overflowEvents.map((ev) => {
            const { palette, customStyle, accentStyle, isMuted } = resolveEventColors(ev);
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => {
                  setOverflowDay(null);
                  onEventClick?.(ev);
                }}
                style={customStyle}
                className={`w-full text-left p-2.5 rounded-xl border flex items-center gap-2.5 cursor-pointer transition-colors ${palette.bg} ${palette.hoverBg} ${palette.border} ${
                  isMuted ? 'opacity-65' : ''
                }`}
              >
                <span
                  className={`w-1.5 h-8 rounded-full shrink-0 ${
                    accentStyle ? '' : palette.accentBar
                  }`}
                  style={accentStyle}
                />
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-extrabold truncate ${palette.text}`}>{ev.title}</p>
                  <p className={`text-[11px] font-mono tabular-nums ${palette.subText}`}>
                    {ev.isAllDay ? '종일 일정' : `${ev.startTime} ~ ${ev.endTime}`}
                    {ev.subtitle ? ` · ${ev.subtitle}` : ''}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </Modal>
    </div>
  );
};
