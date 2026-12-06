import { useState, useMemo, type FC } from 'react';
import { Filter, Printer, UserPlus, Users, X } from 'lucide-react';
import { EmptyState, UnifiedScheduleCalendar, type CalendarEventItem } from '@/shared/components';
import type { CalendarViewMode } from '@/shared/components/calendar';
import { FORM_CONTROL_CLASS } from '@/shared/components/ui';
import type { ClassItem } from '@/types/classItem';
import type { DayOfWeek } from '@/core/staff/workWindow';
import { usePianoNavigate } from '@/industries/piano/layout/usePianoNavigate';
import type { DragPlacementPayload } from './PianoTimetablePanels';
import {
  TIMETABLE_DAYS,
  resolveTimetableSlots,
  getPlacementsForSlot,
  slotEndTime,
  type SlotPlacement,
} from './pianoTimetablePlacement';
import { PianoTimetableMobileList } from './PianoTimetableMobileList';
import { PianoTimetableStudentPicker } from './PianoTimetableStudentPicker';
import { StudentTimetableMoveModal } from './StudentTimetableMoveModal';
import { usePianoLessonTimetable } from './usePianoLessonTimetable';
import { useApp } from '@/context/AppContext';
import { useTerminology } from '@/core/terminology';
import {
  calculateSlotCapacity,
  summarizeDayCapacity,
} from './pianoCapacityGaugeHelpers';
import {
  createTemporaryMoveRecord,
  saveTemporaryMove,
} from './studentTemporaryMoveHelpers';

/**
 * 피아노 수업 시간표 — 요일·시간대에 「누가 오는지」 배치·이동.
 * ClassItem + student.classIds 재사용. 출결(DAY_ATTENDANCE)은 절대 변경하지 않음.
 * 상단 드래그 풀 제거, 클릭 기반 학생 검색 배치 및 정기 반복 등록 지원.
 */
export const PianoLessonTimetableView: FC = () => {
  const { showToast } = useApp();
  const { t } = useTerminology();
  const customerWord = t('customer.singular', '원생');
  const navigate = usePianoNavigate();
  const [calendarView, setCalendarView] = useState<CalendarViewMode>('week');
  const [selectedDayFilter, setSelectedDayFilter] = useState<'ALL' | DayOfWeek>('ALL');
  const [moveTargetPlacement, setMoveTargetPlacement] = useState<SlotPlacement | null>(null);
  const [collapseEmptySlots, setCollapseEmptySlots] = useState(true);
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>([]);

  const {
    useDragGrid,
    todayDay,
    selectedDay,
    setSelectedDay,
    teacherFilter,
    setTeacherFilter,
    layoutMode,
    setLayoutMode,
    pickerSlot,
    setPickerSlot,
    pickerQuery,
    setPickerQuery,
    pickerExcludeIds,
    pendingStudentId,
    setPendingStudentId,
    isScoped,
    teachers,
    students,
    visibleClasses,
    rooms,
    roomFilter,
    setRoomFilter,
    teacherSections,
    roomSections,
    placedIds,
    placeStudent,
    placeStudentWithRecurrence,
    movePlacement,
    handleDropStudent,
    handleRemove,
    openPickerForSlot,
    startPlaceStudent,
    placePending,
  } = usePianoLessonTimetable();

  const handleConfirmMoveFromModal = async ({
    placement,
    targetDay,
    targetStartTime,
    isTemporary,
  }: {
    placement: SlotPlacement;
    targetDay: DayOfWeek;
    targetStartTime: string;
    isTemporary?: boolean;
  }) => {
    const payload: DragPlacementPayload = {
      studentId: placement.student.id,
      day: (placement.classItem.daysOfWeek?.[0] || '월') as DayOfWeek,
      startTime: placement.classItem.startTime || '14:00',
      classId: placement.classItem.id,
    };
    movePlacement(payload, targetDay, targetStartTime as any);

    if (isTemporary) {
      saveTemporaryMove(
        createTemporaryMoveRecord({
          studentId: placement.student.id,
          studentName: placement.student.name,
          originalDay: (placement.classItem.daysOfWeek?.[0] || '월') as DayOfWeek,
          originalStartTime: placement.classItem.startTime || '14:00',
          targetDay,
          targetStartTime,
        })
      );
      showToast(
        `${placement.student.name} ${customerWord} 수업이 이번 주 ${targetDay}요일 ${targetStartTime}로 임시 보강 이동되었습니다.`,
        'success'
      );
    } else {
      showToast(
        `${placement.student.name} ${customerWord} 정규 시간표가 ${targetDay}요일 ${targetStartTime}로 변경되었습니다.`,
        'success'
      );
    }
  };

  const totalPianoRooms = useMemo(() => {
    return rooms.length > 0 ? rooms.length : 5;
  }, [rooms]);

  const activeFocusDay = selectedDayFilter === 'ALL' ? todayDay : selectedDayFilter;

  const currentDayCapacities = useMemo(() => {
    const slots = resolveTimetableSlots(visibleClasses);
    return slots.map((slot) => {
      const placements = getPlacementsForSlot(students, visibleClasses, activeFocusDay, slot);
      return calculateSlotCapacity(activeFocusDay, slot, placements.length, totalPianoRooms);
    });
  }, [visibleClasses, students, activeFocusDay, totalPianoRooms]);

  const capacitySummary = useMemo(() => {
    return summarizeDayCapacity(currentDayCapacities);
  }, [currentDayCapacities]);

  const teacherNameById = useMemo(
    () =>
      new Map<string, string>(
        teachers.map((t) => [String(t.id), String(t.name || '')])
      ),
    [teachers]
  );

  const renderTimetable = (sectionClasses: ClassItem[], sectionTeacherId?: string, sectionRoom?: string) => {
    if (useDragGrid && selectedDayFilter === 'ALL') {
      const slots = resolveTimetableSlots(sectionClasses);
      const sectionEvents: CalendarEventItem<SlotPlacement>[] = [];

      for (const day of TIMETABLE_DAYS) {
        for (const slot of slots) {
          const placements = getPlacementsForSlot(students, sectionClasses, day, slot);
          for (const p of placements) {
            const displayTeacher =
              (p.classItem.teacherId && teacherNameById.get(p.classItem.teacherId)) ||
              p.classItem.teacherName ||
              p.classItem.name;
            sectionEvents.push({
              id: `${p.student.id}_${p.classItem.id}_${day}_${slot}`,
              title: p.student.name,
              subtitle: displayTeacher,
              dayOfWeek: day,
              startTime: slot,
              endTime: p.classItem.endTime || slotEndTime(slot),
              colorTheme: 'indigo',
              isDraggable: p.editable,
              raw: p,
            });
          }
        }
      }

      return (
        <UnifiedScheduleCalendar<SlotPlacement>
          mode="recurring_timetable"
          availableViews={['week', 'day']}
          currentView={calendarView}
          onViewChange={setCalendarView}
          events={sectionEvents}
          onEventMove={async (event, target) => {
            if (!target.dayOfWeek) return false;
            const payload: DragPlacementPayload = {
              studentId: event.raw.student.id,
              day: event.dayOfWeek!,
              startTime: event.raw.classItem.startTime || event.startTime,
              classId: event.raw.classItem.id,
            };
            movePlacement(payload, target.dayOfWeek, target.startTime, sectionTeacherId);
            return true;
          }}
          renderEventCard={(event) => {
            const p = event.raw;
            return (
              <div
                className={`group h-full w-full flex flex-col justify-between overflow-hidden rounded-lg px-2 py-1 text-left text-white shadow-2xs ${
                  p.editable ? 'cursor-pointer hover:ring-2 hover:ring-white/40' : 'cursor-default opacity-95'
                }`}
                style={{ backgroundColor: p.classItem.color || '#4f46e5' }}
                onClick={(e) => {
                  if (p.editable) {
                    e.stopPropagation();
                    setMoveTargetPlacement(p);
                  }
                }}
                title={p.editable ? `${p.student.name} ${customerWord} 탭하여 다른 시간대로 이동 (또는 드래그)` : undefined}
              >
                <div className="flex items-start justify-between gap-1 min-w-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold truncate leading-tight">{p.student.name}</p>
                    <p className="text-[10px] text-white/85 truncate leading-tight mt-0.5">
                      {(p.classItem.teacherId && teacherNameById.get(p.classItem.teacherId)) ||
                        p.classItem.teacherName ||
                        p.classItem.name}
                      {p.classItem.room && p.classItem.room !== '연습실' && p.classItem.room !== '미지정'
                        ? ` · ${p.classItem.room}`
                        : ''}
                      {!p.editable ? ' · 반' : ''}
                    </p>
                  </div>
                  {p.editable && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemove(p, event.dayOfWeek!, event.startTime);
                      }}
                      className="opacity-90 lg:opacity-0 lg:group-hover:opacity-100 p-1 rounded bg-black/25 hover:bg-black/40 shrink-0 cursor-pointer transition-opacity"
                      aria-label={`${p.student.name} 배치 제거`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          }}
          onSlotClick={(slot) => {
            if (slot.dayOfWeek) {
              openPickerForSlot(slot.dayOfWeek, slot.startTime, sectionTeacherId, sectionRoom);
            }
          }}
        />
      );
    }

    return (
      <PianoTimetableMobileList
        selectedDay={selectedDayFilter === 'ALL' ? selectedDay : selectedDayFilter}
        todayDay={todayDay}
        showAllDays={selectedDayFilter === 'ALL'}
        classes={sectionClasses}
        students={students}
        pendingStudentId={pendingStudentId}
        hideDayTabs
        collapseEmptySlots={collapseEmptySlots}
        onSelectDay={(day) => {
          setSelectedDay(day);
          setSelectedDayFilter(day);
        }}
        onPickSlotForAdd={(day, startTime) => openPickerForSlot(day, startTime, sectionTeacherId, sectionRoom)}
        onPlacePending={(day, startTime) => placePending(day, startTime, sectionTeacherId, sectionRoom)}
        onRemove={handleRemove}
        onStartPlaceStudent={(student) => startPlaceStudent(student, sectionTeacherId)}
        onOpenMoveModal={(placement) => setMoveTargetPlacement(placement)}
      />
    );
  };

  if (students.length === 0) {
    return (
      <EmptyState
        icon={<Users className="w-10 h-10" />}
        title={`등록된 ${customerWord}이(가) 없습니다`}
        description={`${customerWord}을(를) 등록한 뒤 시간표에 일정을 배치할 수 있습니다.`}
        action={{
          label: `${customerWord} 등록하기`,
          onClick: () => navigate('students'),
          icon: <UserPlus className="w-4 h-4" />,
        }}
        guide={{
          badge: '30초 시작 가이드',
          title: '레슨 시간표 배치',
          tip: `${customerWord}을(를) 등록한 뒤 이 화면에서 요일·시간 칸을 탭하면 배치됩니다.`,
          steps: [
            { stepNumber: 1, title: `${customerWord} 등록`, detail: `명부에서 첫 ${customerWord}을(를) 등록합니다.` },
            { stepNumber: 2, title: '시간대 선택', detail: '원하는 요일·시작 시간을 탭합니다.' },
            { stepNumber: 3, title: `${customerWord} 배치`, detail: `미배치 ${customerWord}을(를) 골라 칸에 넣습니다.` },
          ],
        }}
      />
    );
  }

  return (
    <div className="space-y-2 pb-2">
      {/* 인쇄 최적화 스타일 */}
      <style>{`
        @media print {
          nav, header, aside, .no-print, [data-testid="bottom-nav"] {
            display: none !important;
          }
          body {
            background: white !important;
            padding: 0 !important;
          }
          .min-h-screen {
            min-height: auto !important;
          }
        }
      `}</style>

      {pendingStudentId && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/90 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-slate-950 font-bold shadow-xs">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-slate-900 animate-pulse" />
            <span>배치할 시간대를 시간표에서 클릭하세요.</span>
          </div>
          <button
            type="button"
            onClick={() => setPendingStudentId(null)}
            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold"
          >
            배치 취소
          </button>
        </div>
      )}

      {/* 1단: 뷰 모드 & 필터 & 도구 툴바 */}
      <div className="bg-white p-2.5 sm:p-3 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
        {/* 좌측: [전체 | 선생님별 | 강의실별] 모드 스위처 + 필터 드롭다운들 */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-1 bg-slate-100 rounded-xl text-xs font-bold text-slate-500">
            <button
              type="button"
              onClick={() => setLayoutMode('week')}
              className={`px-3 py-1.5 min-h-[38px] rounded-lg transition-all cursor-pointer ${
                layoutMode === 'week' ? 'bg-white text-slate-800 shadow-xs' : 'hover:text-slate-900'
              }`}
            >
              전체
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('byTeacher')}
              className={`px-3 py-1.5 min-h-[38px] rounded-lg transition-all cursor-pointer ${
                layoutMode === 'byTeacher'
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'hover:text-slate-900'
              }`}
            >
              선생님별
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('byRoom')}
              className={`px-3 py-1.5 min-h-[38px] rounded-lg transition-all cursor-pointer ${
                layoutMode === 'byRoom'
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'hover:text-slate-900'
              }`}
            >
              강의실별
            </button>
          </div>

          <div className="h-4 w-px bg-slate-200 hidden sm:block mx-0.5" />

          {/* 선생님 필터 (원장 모드 시) */}
          {!isScoped && (
            <select
              value={teacherFilter}
              onChange={(e) => setTeacherFilter(e.target.value)}
              className={`${FORM_CONTROL_CLASS} !min-h-[38px] !py-1.5 !text-xs w-auto min-w-[7.5rem]`}
              aria-label="선생님 필터"
            >
              <option value="ALL">전체 선생님</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}

          {/* 강의실 필터 (학원에 방이 등록되어 있는 경우) */}
          {rooms.length > 0 && (
            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className={`${FORM_CONTROL_CLASS} !min-h-[38px] !py-1.5 !text-xs w-auto min-w-[7.5rem]`}
              aria-label="강의실 필터"
            >
              <option value="ALL">전체 강의실</option>
              {rooms.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* 우측: 통계 카운트 & 원생 일괄 배정 & 인쇄 버튼 */}
        <div className="flex items-center gap-2.5 ml-auto sm:ml-0">
          <span className="text-xs text-slate-500 font-semibold tabular-nums hidden sm:inline">
            반 {visibleClasses.length}
            {layoutMode === 'byTeacher' ? ` · 선생님 ${teacherSections.length}` : ''}
          </span>
          <button
            type="button"
            onClick={() => navigate('students')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold transition shadow-2xs cursor-pointer"
            title="원생 목록으로 이동하여 시간표 일괄 배정"
          >
            <UserPlus className="w-3.5 h-3.5 text-slate-800" />
            <span>{customerWord} 목록에서 일괄 배정</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold transition shadow-2xs cursor-pointer"
            title="A4 가로 시간표 인쇄"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>시간표 인쇄</span>
          </button>
        </div>
      </div>

      {/* 2단: 요일 네비게이션 탭 바 (메인 시간표 바로 위 배치로 직관성 극대화) */}
      <div className="bg-white p-1.5 sm:p-2 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setSelectedDayFilter('ALL');
              setCalendarView('week');
            }}
            className={`px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 text-center ${
              selectedDayFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            주간 전체
          </button>
          {TIMETABLE_DAYS.map((day) => {
            const selected = selectedDayFilter === day;
            return (
              <button
                key={day}
                type="button"
                onClick={() => {
                  setSelectedDayFilter(day);
                  setSelectedDay(day);
                }}
                className={`px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 text-center ${
                  selected
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                }`}
              >
                {day}요일
                {day === todayDay && (
                  <span className={`ml-1 text-[9px] ${selected ? 'text-slate-300' : 'text-slate-800 font-extrabold'}`}>
                    • 오늘
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-400 font-medium pr-2">
          <span>{selectedDayFilter === 'ALL' ? '주간 전체 시간표 보기' : `${selectedDayFilter}요일 집중 뷰`}</span>
        </div>
      </div>

      {/* 피아노 정원 & 연습실 가동 실시간 브리핑 바 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs bg-slate-50 border border-slate-200/90 rounded-xl px-3 py-2 shadow-2xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-slate-800 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {selectedDayFilter === 'ALL'
              ? `주간 전체 정원 현황 (피아노 ${totalPianoRooms}대 · 오늘 ${activeFocusDay}요일 기준):`
              : `${activeFocusDay}요일 정원 현황 (피아노 ${totalPianoRooms}대 기준):`}
          </span>
          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
            여유 {capacitySummary.availableSlotCount}슬롯
          </span>
          {capacitySummary.fullSlotCount > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 tabular-nums">
              마감 {capacitySummary.fullSlotCount}슬롯
            </span>
          )}
          {capacitySummary.overflowSlotCount > 0 && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 animate-pulse tabular-nums">
              ⚠️ 초과 {capacitySummary.overflowSlotCount}슬롯
            </span>
          )}
        </div>

        <div className="text-[11px] text-slate-500 font-medium tabular-nums">
          배치 원생 <span className="font-bold text-slate-800">{placedIds.size}</span>명 · 칸 클릭 시 즉시 배치
        </div>
      </div>

      {/* 초과 슬롯 발생 시 원장님 주의 안내 배너 */}
      {capacitySummary.overflowSlotCount > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2 text-xs text-rose-800 font-bold flex items-center gap-2">
          <span>⚠️</span>
          <span>
            {activeFocusDay}요일에 피아노 대수({totalPianoRooms}대)를 초과한 시간대가 있습니다. 대기 연습실 부족이 발생할 수 있으니 시간 분산을 권장합니다.
          </span>
        </div>
      )}

      {/* 직원 모아보기 칩 바 + 빈 시간 접기 (2단 컴팩트 헤더의 직원 레인) */}
      {(layoutMode === 'byTeacher' || layoutMode === 'week') && teachers.length > 0 && (
        <div className="bg-white p-2 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0 flex-1">
            <button
              type="button"
              onClick={() => {
                setTeacherFilter('ALL');
                setSelectedStaffIds([]);
              }}
              className={`px-2.5 py-1.5 min-h-[36px] rounded-lg text-[11px] font-bold shrink-0 border ${
                teacherFilter === 'ALL' && selectedStaffIds.length === 0
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              ☑ 전체
            </button>
            {teachers.map((tItem, idx) => {
              const active =
                teacherFilter === tItem.id || selectedStaffIds.includes(tItem.id);
              const chipColors = [
                'border-blue-200 bg-blue-50 text-blue-800',
                'border-emerald-200 bg-emerald-50 text-emerald-800',
                'border-slate-300 bg-slate-100 text-slate-800',
                'border-amber-200 bg-amber-50 text-amber-800',
              ];
              const color = chipColors[idx % chipColors.length];
              return (
                <button
                  key={tItem.id}
                  type="button"
                  onClick={() => {
                    setLayoutMode('byTeacher');
                    setTeacherFilter(tItem.id);
                    setSelectedStaffIds([tItem.id]);
                  }}
                  className={`px-2.5 py-1.5 min-h-[36px] rounded-lg text-[11px] font-bold shrink-0 border ${
                    active ? `${color} ring-1 ring-slate-300` : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  ☑ {tItem.name}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setCollapseEmptySlots((v) => !v)}
            className="px-2.5 py-1.5 min-h-[36px] rounded-lg text-[11px] font-bold shrink-0 border border-slate-200 bg-slate-50 text-slate-700"
          >
            {collapseEmptySlots ? '빈 시간 펼치기' : '빈 시간 접기'}
          </button>
        </div>
      )}

      {/* 단일 통합 타임라인 (선생님별 세로 스택 폐기) */}
      {layoutMode === 'byRoom' ? (
        renderTimetable(
          roomFilter === 'ALL'
            ? visibleClasses
            : visibleClasses.filter((c) => (c.room || '') === roomFilter),
          undefined,
          roomFilter === 'ALL' ? undefined : roomFilter
        )
      ) : (
        renderTimetable(
          teacherFilter === 'ALL'
            ? visibleClasses
            : visibleClasses.filter((c) => c.teacherId === teacherFilter),
          teacherFilter === 'ALL' ? undefined : teacherFilter
        )
      )}

      {/* 클릭 시 오픈되는 학생 검색 및 정기 반복 배치 모달 */}
      <PianoTimetableStudentPicker
        isOpen={!!pickerSlot}
        title={`${customerWord} 시간표 배치`}
        subtitle={
          pickerSlot ? `${pickerSlot.day}요일 ${pickerSlot.startTime} 배치` : undefined
        }
        students={students}
        teachers={teachers}
        rooms={rooms}
        defaultTeacherId={pickerSlot?.preferredTeacherId}
        defaultRoom={pickerSlot?.preferredRoom}
        searchQuery={pickerQuery}
        onSearchChange={setPickerQuery}
        excludeIds={pickerExcludeIds}
        initialDay={pickerSlot?.day}
        startTime={pickerSlot?.startTime}
        onClose={() => setPickerSlot(null)}
        onConfirmRecurrence={(student, days, startTime, teacherId, room) => {
          if (!pickerSlot) return;
          placeStudentWithRecurrence(
            student,
            days,
            startTime,
            teacherId || pickerSlot.preferredTeacherId,
            room || pickerSlot.preferredRoom
          );
        }}
        onSelect={(student, teacherId, room) => {
          if (!pickerSlot) return;
          placeStudent(
            student,
            pickerSlot.day,
            pickerSlot.startTime,
            teacherId || pickerSlot.preferredTeacherId,
            room || pickerSlot.preferredRoom
          );
        }}
      />

      {/* 6번 기능: 수업 시간표 1클릭 원터치 학생 이동 모달 */}
      <StudentTimetableMoveModal
        isOpen={Boolean(moveTargetPlacement)}
        placement={moveTargetPlacement}
        classes={visibleClasses}
        students={students}
        onClose={() => setMoveTargetPlacement(null)}
        onConfirmMove={handleConfirmMoveFromModal}
      />
    </div>
  );
};
