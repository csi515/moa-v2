import React, { useState, useEffect, useMemo } from 'react';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { useStaffScope, useIsMdUp, useStorageRefresh } from '@/hooks';
import { schedulingStorage } from '@/capabilities/scheduling/infrastructure/schedulingStorage';
import { Button, Modal, PageHeader, UnifiedScheduleCalendar, type CalendarEventItem } from '@/shared/components';
import type { ClassItem } from '@/types/classItem';
import type { DayOfWeek } from '@/core/staff/workWindow';
import {
  Clock,
  Printer,
  Filter,
  CalendarCheck,
  X,
  ChevronRight,
  Calendar,
  Sparkles,
} from 'lucide-react';
import { TimetableDayTimeline, type TimetableDayClassRow } from './TimetableDayTimeline';
import { isoDateForWeekdayThisWeek } from '@/shared/utils/weekDate';

const DAYS: DayOfWeek[] = ['월', '화', '수', '목', '금', '토'];
const TIME_SLOTS = [
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
];

const CURRENT_DAY_MAP: Record<number, DayOfWeek> = {
  1: '월',
  2: '화',
  3: '수',
  4: '목',
  5: '금',
  6: '토',
};

function nowTimeHhMm(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

interface WeeklyTimetableViewProps {
  /** 상위 일정 허브에 임베드 시 PageHeader 생략 */
  embedded?: boolean;
}

export const WeeklyTimetableView: React.FC<WeeklyTimetableViewProps> = ({
  embedded = false,
}) => {
  const { setSelectedStudentId, setActiveTab, currentUser: _currentUser } = useApp();
  const { isScoped, staffId, scopeClasses, scopeStudents, scopeMakeupItems } = useStaffScope();
  const refreshKey = useStorageRefresh();

  const classes = useMemo(
    () => scopeClasses(schedulingStorage.getClasses()),
    [scopeClasses, refreshKey]
  );
  const teachers = schedulingStorage.getTeachers();
  const students = useMemo(
    () => scopeStudents(schedulingStorage.getStudents()),
    [scopeStudents, refreshKey]
  );
  const scheduledMakeups = useMemo(
    () =>
      scopeMakeupItems(schedulingStorage.getMakeupItems(), students).filter(
        (m) => m.status === 'scheduled' && m.makeUpDate
      ),
    [scopeMakeupItems, students, refreshKey]
  );

  const dayIndex = new Date().getDay();
  const todayDay: DayOfWeek | null = CURRENT_DAY_MAP[dayIndex] ?? null;
  const initialDay: DayOfWeek = todayDay ?? '월';

  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(initialDay);
  const [viewMode, setViewMode] = useState<'auto' | 'weekly' | 'daily'>('auto');
  const [teacherFilter, setTeacherFilter] = useState('ALL');
  const [roomFilter, setRoomFilter] = useState('ALL');
  const [selectedClass, setSelectedClass] = useState<ClassItem | null>(null);
  const isDesktop = useIsMdUp();

  const showDailyView = viewMode === 'daily' || (viewMode === 'auto' && !isDesktop);
  const showWeeklyView = viewMode === 'weekly' || (viewMode === 'auto' && isDesktop);

  useEffect(() => {
    if (isScoped && staffId) setTeacherFilter(staffId);
  }, [isScoped, staffId]);

  const rooms = Array.from(
    new Set([
      ...classes.map((c) => c.room),
      ...scheduledMakeups.map((m) => m.makeUpRoom).filter(Boolean),
    ] as string[])
  );

  const filteredClasses = classes.filter((cls) => {
    if (teacherFilter !== 'ALL' && cls.teacherId !== teacherFilter) return false;
    if (roomFilter !== 'ALL' && cls.room !== roomFilter) return false;
    return true;
  });

  const calendarEvents: CalendarEventItem<ClassItem>[] = useMemo(() => {
    const list: CalendarEventItem<ClassItem>[] = [];

    for (const cls of filteredClasses) {
      const enrolled = students.filter(
        (s) => s.status === 'active' && s.classIds?.includes(cls.id)
      ).length;

      for (const day of cls.daysOfWeek) {
        list.push({
          id: `${cls.id}_${day}`,
          title: cls.name,
          subtitle: `${cls.teacherName} · ${cls.room}`,
          dayOfWeek: day,
          startTime: cls.startTime,
          endTime: cls.endTime,
          colorTheme: 'indigo',
          capacity: {
            current: enrolled,
            max: cls.capacity,
          },
          raw: cls,
        });
      }
    }

    return list;
  }, [filteredClasses, students]);

  const selectedDayDate = isoDateForWeekdayThisWeek(selectedDay);
  const dayMakeups = scheduledMakeups.filter((m) => {
    if (m.makeUpDate !== selectedDayDate) return false;
    if (teacherFilter !== 'ALL' && m.makeUpTeacherId && m.makeUpTeacherId !== teacherFilter) {
      return false;
    }
    if (roomFilter !== 'ALL' && m.makeUpRoom && m.makeUpRoom !== roomFilter) return false;
    return true;
  });

  const getMakeupsForSlot = (day: DayOfWeek, slotTime: string) => {
    const date = isoDateForWeekdayThisWeek(day);
    const slotHour = parseInt(slotTime.split(':')[0], 10);
    return scheduledMakeups.filter((m) => {
      if (m.makeUpDate !== date || !m.makeUpStartTime) return false;
      if (teacherFilter !== 'ALL' && m.makeUpTeacherId && m.makeUpTeacherId !== teacherFilter) {
        return false;
      }
      if (roomFilter !== 'ALL' && m.makeUpRoom && m.makeUpRoom !== roomFilter) return false;
      return parseInt(m.makeUpStartTime.split(':')[0], 10) === slotHour;
    });
  };

  const getClassesForSlot = (day: DayOfWeek, slotTime: string) => {
    const slotHour = parseInt(slotTime.split(':')[0], 10);
    return filteredClasses.filter((cls) => {
      if (!cls.daysOfWeek.includes(day)) return false;
      const classStartHour = parseInt(cls.startTime.split(':')[0], 10);
      return classStartHour === slotHour;
    });
  };

  const dayClasses = filteredClasses
    .filter((cls) => cls.daysOfWeek.includes(selectedDay))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const timelineRows: TimetableDayClassRow[] = useMemo(() => {
    const isTodaySelected = todayDay !== null && selectedDay === todayDay;
    const now = isTodaySelected ? nowTimeHhMm() : null;

    let nowId: string | null = null;
    let nextId: string | null = null;

    if (now) {
      for (const cls of dayClasses) {
        if (cls.startTime <= now && now < cls.endTime) {
          nowId = cls.id;
          break;
        }
      }
      if (!nowId) {
        const upcoming = dayClasses.find((cls) => cls.startTime > now);
        nextId = upcoming?.id ?? null;
      }
    }

    return dayClasses.map((cls) => ({
      classItem: cls,
      enrolledCount: students.filter(
        (s) => s.status === 'active' && s.classIds?.includes(cls.id)
      ).length,
      highlight: cls.id === nowId ? 'now' : cls.id === nextId ? 'next' : null,
    }));
  }, [dayClasses, students, selectedDay, todayDay]);

  const viewToggle = (
    <div className="bg-slate-100 p-1 rounded-xl hidden md:flex items-center gap-1 text-xs font-bold text-slate-600 no-print">
      <Button
        type="button"
        variant={showDailyView ? 'outline' : 'ghost'}
        size="sm"
        onClick={() => setViewMode('daily')}
        className={`min-h-[44px] ${showDailyView ? 'bg-white text-slate-800 shadow-2xs border-transparent' : ''}`}
      >
        일간 목록
      </Button>
      <Button
        type="button"
        variant={showWeeklyView ? 'outline' : 'ghost'}
        size="sm"
        onClick={() => setViewMode('weekly')}
        className={`min-h-[44px] ${showWeeklyView ? 'bg-white text-slate-800 shadow-2xs border-transparent' : ''}`}
      >
        주간 그리드
      </Button>
    </div>
  );

  return (
    <div className={embedded ? 'space-y-4 pb-2' : 'space-y-4 pb-4'}>
      {!embedded && (
        <PageHeader
          icon={<Clock className="w-6 h-6" />}
          title="수업 시간표"
          description="요일별 수업 일정 · 모바일은 오늘 시간순 목록"
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              {viewToggle}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                leftIcon={<Printer className="w-4 h-4" />}
                className="hidden lg:inline-flex min-h-[44px] no-print"
              >
                인쇄
              </Button>
            </div>
          }
        />
      )}

      {embedded && (
        <div className="flex items-center justify-between gap-2 flex-wrap no-print">
          <div className="bg-slate-100 p-1 rounded-xl flex items-center gap-1 text-xs font-bold text-slate-600">
            <Button
              type="button"
              variant={showDailyView ? 'outline' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('daily')}
              className={`min-h-[44px] ${showDailyView ? 'bg-white text-slate-800 shadow-2xs border-transparent' : ''}`}
            >
              일간
            </Button>
            <Button
              type="button"
              variant={showWeeklyView ? 'outline' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('weekly')}
              className={`min-h-[44px] ${showWeeklyView ? 'bg-white text-slate-800 shadow-2xs border-transparent' : ''}`}
            >
              주간
            </Button>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            leftIcon={<Printer className="w-4 h-4" />}
            className="hidden lg:inline-flex min-h-[44px]"
          >
            인쇄
          </Button>
        </div>
      )}

      <div className="bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
            <Filter className="w-4 h-4 text-slate-800" />
            <span>필터</span>
          </div>

          {!isScoped && (
            <select
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className="px-3 py-2 min-h-[44px] text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-medium"
              aria-label="선생님별 필터"
            >
              <option value="ALL">전체 선생님</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} 선생님
                </option>
              ))}
            </select>
          )}

          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="px-3 py-2 min-h-[44px] text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900 font-medium"
            aria-label="강의실 필터"
          >
            <option value="ALL">전체 강의실</option>
            {rooms.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <span className="text-xs text-slate-500 font-semibold tabular-nums">
          반 {filteredClasses.length}
          {dayMakeups.length > 0 ? ` · 보강 ${dayMakeups.length}` : ''}
        </span>
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {todayDay && selectedDay !== todayDay && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedDay(todayDay)}
              className="shrink-0 min-h-[44px] bg-slate-50 text-slate-700"
            >
              오늘로
            </Button>
          )}
          {DAYS.map((day) => {
            const count = filteredClasses.filter((c) => c.daysOfWeek.includes(day)).length;
            const isToday = todayDay === day;
            const isSelected = selectedDay === day;

            return (
              <Button
                key={day}
                type="button"
                variant={isSelected ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setSelectedDay(day)}
                className={`shrink-0 min-h-[44px] ${
                  isSelected
                    ? 'shadow-md shadow-indigo-600/20'
                    : ''
                }`}
              >
                <span>{day}요일</span>
                {isToday && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-black ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    오늘
                  </span>
                )}
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                    isSelected ? 'bg-slate-900 text-slate-200' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </Button>
            );
          })}
        </div>

        {showDailyView && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-800" />
                {selectedDay === todayDay ? '오늘' : `${selectedDay}요일`} 수업 ({dayClasses.length})
              </h3>
              <span className="text-xs text-slate-400 hidden sm:inline">탭하면 상세·출결</span>
            </div>

            <TimetableDayTimeline
              dayLabel={selectedDay}
              rows={timelineRows}
              emptyTitle={`${selectedDay}요일에 등록된 수업이 없습니다`}
              emptyDescription={
                teacherFilter !== 'ALL' || roomFilter !== 'ALL'
                  ? '필터를 조정하거나 초기화해보세요.'
                  : '반 관리에서 수업을 개설하고 요일·시간을 설정하세요.'
              }
              emptyAction={
                (teacherFilter !== 'ALL' || roomFilter !== 'ALL') && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setTeacherFilter('ALL');
                      setRoomFilter('ALL');
                    }}
                  >
                    필터 초기화
                  </Button>
                )
              }
              onSelect={setSelectedClass}
            />

            {dayMakeups.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  보강 ({selectedDayDate}) · {dayMakeups.length}건
                </h4>
                {dayMakeups.map((m) => (
                  <Button
                    key={m.attendanceId}
                    type="button"
                    variant="outline"
                    onClick={() => setActiveTab('makeups')}
                    className="w-full h-auto flex-col items-start text-left px-3 py-2.5 min-h-[44px]"
                  >
                    <p className="text-sm font-bold text-slate-900">{m.studentName}</p>
                    <p className="text-xs text-slate-700 mt-0.5 font-normal">
                      {m.makeUpStartTime && m.makeUpEndTime
                        ? `${m.makeUpStartTime}–${m.makeUpEndTime}`
                        : '시간 미정'}
                      {m.makeUpRoom ? ` · ${m.makeUpRoom}` : ''}
                      {m.makeUpTeacherName ? ` · ${m.makeUpTeacherName}` : ''}
                    </p>
                  </Button>
                ))}
              </div>
            )}
          </div>
        )}

        {showWeeklyView && (
          <UnifiedScheduleCalendar<ClassItem>
            mode="recurring_timetable"
            availableViews={['week', 'day']}
            events={calendarEvents}
            renderEventCard={(event) => {
              const cls = event.raw;
              return (
                <div
                  className="p-1.5 rounded-lg text-white text-xs cursor-pointer shadow-2xs hover:scale-[1.02] active:scale-[0.98] transition-all text-left w-full h-full"
                  style={{ backgroundColor: cls.color || '#4f46e5' }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-[11px] truncate">{cls.name}</span>
                    <span className="text-[10px] bg-black/20 px-1.5 py-0.5 rounded shrink-0">
                      {cls.room}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-white/90 mt-1">
                    <span className="truncate">{cls.teacherName}</span>
                    {event.capacity && (
                      <span className="font-bold shrink-0">
                        {event.capacity.current}/{event.capacity.max}
                      </span>
                    )}
                  </div>
                </div>
              );
            }}
            onEventClick={(event) => setSelectedClass(event.raw)}
          />
        )}
      </div>

      <Modal
        isOpen={Boolean(selectedClass)}
        onClose={() => setSelectedClass(null)}
        title={selectedClass?.name || '수업 상세'}
        description={
          selectedClass
            ? `${selectedClass.room} · ${selectedClass.daysOfWeek.join(', ')} | ${selectedClass.startTime} ~ ${selectedClass.endTime}`
            : undefined
        }
        maxWidth="md"
      >
        {selectedClass && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 p-3 rounded-2xl gap-2 flex-wrap">
              <span>
                담당: <strong>{selectedClass.teacherName}</strong>
              </span>
              <span>
                정원: <strong>{selectedClass.capacity}명</strong>
              </span>
              <span>교재: {selectedClass.textbook || '-'}</span>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                수강 중인 학생
              </p>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {students
                  .filter(
                    (s) => s.status === 'active' && s.classIds?.includes(selectedClass.id)
                  )
                  .map((st) => (
                    <Button
                      key={st.id}
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setSelectedStudentId(st.id);
                        setActiveTab('students');
                      }}
                      className="w-full justify-between text-xs min-h-[44px]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{st.name}</span>
                        <span className="text-slate-500 font-normal">
                          {st.school} {st.grade}
                        </span>
                      </div>
                      <span className="text-slate-800 font-semibold flex items-center">
                        상세 <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </Button>
                  ))}
                {students.filter(
                  (s) => s.status === 'active' && s.classIds?.includes(selectedClass.id)
                ).length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-4">등록된 학생이 없습니다.</p>
                )}
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <Button
                type="button"
                onClick={() => {
                  setSelectedClass(null);
                  setActiveTab('attendance');
                }}
                leftIcon={<CalendarCheck className="w-4 h-4" />}
                className="w-full"
              >
                출결 체크하러 가기
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
