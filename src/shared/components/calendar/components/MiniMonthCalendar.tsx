import React, { useMemo, useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CalendarEventItem } from '../types';
import { formatDateIso, getMonthGridDays, SUNDAY_FIRST_DAYS } from '../utils/calendarMath';

export interface MiniMonthCalendarProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  events?: CalendarEventItem[];
  className?: string;
}

/**
 * 구글 캘린더 스타일 미니 월간 달력.
 * - 데스크탑 좌측 사이드바 & 모바일 상단 월간 접이식 피커에서 공용 사용
 * - 메인 뷰 날짜 변경 시 해당 월로 동기화되되, < > 버튼으로 독립 탐색 가능
 */
export const MiniMonthCalendar: React.FC<MiniMonthCalendarProps> = ({
  selectedDate,
  onSelectDate,
  events = [],
  className = '',
}) => {
  const [cursorYear, setCursorYear] = useState(selectedDate.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(selectedDate.getMonth() + 1);

  useEffect(() => {
    setCursorYear(selectedDate.getFullYear());
    setCursorMonth(selectedDate.getMonth() + 1);
  }, [selectedDate]);

  const selectedDateStr = formatDateIso(selectedDate);
  const days = useMemo(
    () => getMonthGridDays(cursorYear, cursorMonth),
    [cursorYear, cursorMonth]
  );

  const eventDateSet = useMemo(() => {
    const set = new Set<string>();
    for (const ev of events) {
      if (ev.date) set.add(ev.date);
    }
    return set;
  }, [events]);

  const handlePrevMonth = () => {
    if (cursorMonth === 1) {
      setCursorYear((y) => y - 1);
      setCursorMonth(12);
    } else {
      setCursorMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (cursorMonth === 12) {
      setCursorYear((y) => y + 1);
      setCursorMonth(1);
    } else {
      setCursorMonth((m) => m + 1);
    }
  };

  return (
    <div className={`select-none ${className}`}>
      <div className="flex items-center justify-between mb-2 px-1">
        <span className="text-xs font-extrabold text-slate-800 tabular-nums">
          {cursorYear}년 {cursorMonth}월
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="이전 달"
            className="min-w-[44px] min-h-[44px] lg:min-w-[28px] lg:min-h-[28px] flex items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="다음 달"
            className="min-w-[44px] min-h-[44px] lg:min-w-[28px] lg:min-h-[28px] flex items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 text-center mb-1">
        {SUNDAY_FIRST_DAYS.map((dow, i) => (
          <span
            key={dow}
            className={`text-[11px] font-bold py-0.5 ${
              i === 0 ? 'text-rose-500' : i === 6 ? 'text-blue-600' : 'text-slate-400'
            }`}
          >
            {dow}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {days.map((day) => {
          const isSelected = day.date === selectedDateStr;
          const hasEvents = eventDateSet.has(day.date);

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => {
                const [y, m, d] = day.date.split('-').map(Number);
                onSelectDate(new Date(y, m - 1, d));
              }}
              aria-label={day.date}
              aria-pressed={isSelected}
              className="relative flex flex-col items-center justify-center min-h-[44px] lg:min-h-[30px] rounded-full cursor-pointer group"
            >
              <span
                className={`w-7 h-7 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] font-bold tabular-nums transition-colors ${
                  day.isToday
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : isSelected
                      ? 'bg-blue-100 text-blue-800 font-extrabold ring-1 ring-blue-300'
                      : day.isCurrentMonth
                        ? day.dayOfWeek === '일'
                          ? 'text-rose-600 group-hover:bg-slate-100'
                          : day.dayOfWeek === '토'
                            ? 'text-blue-600 group-hover:bg-slate-100'
                            : 'text-slate-700 group-hover:bg-slate-100'
                        : 'text-slate-300 group-hover:bg-slate-50'
                }`}
              >
                {day.dayNumber}
              </span>
              {hasEvents && !day.isToday && (
                <span className="w-1 h-1 rounded-full bg-blue-500 -mt-0.5" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
