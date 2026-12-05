import React, { useMemo } from 'react';
import type { CalendarEventItem } from '../types';
import { formatDateIso, getWeekDaysForDate, parseDateIso } from '../utils/calendarMath';

export interface CalendarWeekStripProps {
  currentDate: Date;
  onDateSelect: (date: Date) => void;
  events?: CalendarEventItem[];
  weekStartsOn?: 0 | 1;
  className?: string;
}

export const CalendarWeekStrip: React.FC<CalendarWeekStripProps> = ({
  currentDate,
  onDateSelect,
  events = [],
  weekStartsOn = 0,
  className = '',
}) => {
  const weekDays = useMemo(
    () => getWeekDaysForDate(currentDate, weekStartsOn),
    [currentDate, weekStartsOn]
  );

  const selectedDateStr = formatDateIso(currentDate);

  // 각 날짜별 일정 및 정원 계산
  const dayStats = useMemo(() => {
    const map = new Map<string, { total: number; full: number; available: number }>();

    for (const dayInfo of weekDays) {
      const dayEvents = events.filter((ev) => ev.date === dayInfo.date);
      let fullCount = 0;
      let availableCount = 0;

      for (const ev of dayEvents) {
        if (ev.capacity) {
          const current = ev.capacity.current;
          const max = ev.capacity.max;
          if (ev.capacity.isClosed || (max > 0 && current >= max)) {
            fullCount++;
          } else {
            availableCount++;
          }
        } else {
          availableCount++;
        }
      }

      map.set(dayInfo.date, {
        total: dayEvents.length,
        full: fullCount,
        available: availableCount,
      });
    }

    return map;
  }, [weekDays, events]);

  const startDay = parseDateIso(weekDays[0].date);
  const endDay = parseDateIso(weekDays[6].date);

  return (
    <div className={`w-full bg-white border border-slate-200 rounded-2xl p-2.5 sm:p-3 shadow-2xs ${className}`}>
      {/* 컴팩트 주간 안내 라벨 (중복 네비게이션 버튼은 CalendarHeader로 일원화) */}
      <div className="flex items-center justify-between mb-2 px-1">
        <span className="text-[11px] font-extrabold text-slate-500 tabular-nums">
          {startDay.getMonth() + 1}월 {startDay.getDate()}일 ~ {endDay.getMonth() + 1}월 {endDay.getDate()}일
        </span>
      </div>

      {/* 가로 7일 스트립 그리드 */}
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {weekDays.map((dayInfo) => {
          const selected = dayInfo.date === selectedDateStr;
          const today = dayInfo.isToday;
          const stat = dayStats.get(dayInfo.date) || { total: 0, full: 0, available: 0 };
          const isSunday = dayInfo.dayOfWeek === '일';
          const isSaturday = dayInfo.dayOfWeek === '토';

          return (
            <button
              key={dayInfo.date}
              type="button"
              onClick={() => onDateSelect(parseDateIso(dayInfo.date))}
              aria-pressed={selected}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-all cursor-pointer min-h-[56px] ${
                selected
                  ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-600/30'
                  : today
                  ? 'bg-blue-50/70 text-blue-900 border border-blue-200 hover:bg-blue-50'
                  : 'bg-slate-50/60 hover:bg-slate-100 text-slate-700 border border-slate-100'
              }`}
            >
              <span
                className={`text-[10px] font-bold ${
                  selected
                    ? 'text-blue-100'
                    : isSunday
                    ? 'text-rose-500'
                    : isSaturday
                    ? 'text-blue-600'
                    : 'text-slate-400'
                }`}
              >
                {dayInfo.dayOfWeek}
              </span>
              <span
                className={`text-sm font-extrabold mt-0.5 tabular-nums ${
                  selected ? 'text-white' : today ? 'text-blue-700' : 'text-slate-900'
                }`}
              >
                {dayInfo.dayNumber}
              </span>

              {/* 일정 및 정원 뱃지 */}
              <div className="flex items-center gap-1 mt-1 h-2">
                {stat.total > 0 ? (
                  <>
                    {stat.available > 0 && (
                      <span
                        title={`${stat.available}개 일정`}
                        className={`w-1.5 h-1.5 rounded-full ${selected ? 'bg-white' : 'bg-blue-500'}`}
                      />
                    )}
                    {stat.full > 0 && (
                      <span
                        title={`${stat.full}개 마감`}
                        className={`w-1.5 h-1.5 rounded-full ${selected ? 'bg-rose-200' : 'bg-rose-500'}`}
                      />
                    )}
                  </>
                ) : (
                  <span className={`w-1 h-1 rounded-full ${selected ? 'bg-blue-300/60' : 'bg-slate-200'}`} />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
