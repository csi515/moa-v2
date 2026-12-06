import { useMemo, useState, useEffect, useCallback, type FC, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, DoorOpen } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useStorageRefresh } from '@/hooks';
import { STORAGE_REFRESH_DOMAINS } from '@/hooks/useStorageRefresh';
import { getConfiguredRooms } from '@/core/organizations/utils/academyRooms';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { StudentService } from '@/core/students';
import { settingsStorage } from '@/services/storage/settingsStorage';
import { rosterStorage } from '@/capabilities/roster/infrastructure/rosterStorage';
import { attendanceStorage } from '@/capabilities/attendance/infrastructure/attendanceStorage';
import {
  FormField,
  FORM_CONTROL_CLASS,
  Modal,
  SegmentedControl,
} from '@/shared/components';
import {
  findPracticeRoomSlotConflicts,
  formatConflictSummary,
} from '@/capabilities/scheduling';
import { getPracticeRoomNames } from '@/core/organizations/utils/academyRooms';
import { notifyParentPracticeRoomBooked } from '@/capabilities/booking';
import {
  practiceRoomReservationService,
  seoulDateFromIso,
  seoulTimeFromIso,
  toSeoulIso,
  type PracticeRoomRow,
  type RoomReservationRow,
} from '@/core/customer/services/practiceRoomReservationService';
import { removeById, upsertById } from '@/shared/utils/listUpdate';
import { PracticeRoomCalendarPanel } from './PracticeRoomCalendarPanel';
import { PracticeRoomLiveBoard } from './PracticeRoomLiveBoard';
import {
  calendarPeriodLabel,
  rangeForMode,
  shiftCalendarPeriod,
  todayIsoDate,
  type PracticeRoomCalendarMode,
} from './practiceRoomCalendarUtils';
import {
  addMinutesToClock,
  PIANO_DEFAULT_LESSON_MINUTES,
  resolvePianoLessonMinutes,
} from '../../config/pianoLessonMinutes';
import type { PracticeRoomBooking } from '@/capabilities/resources/types';

function toConflictBookings(rows: RoomReservationRow[]): PracticeRoomBooking[] {
  return rows.map((row) => ({
    id: row.id,
    studentId: row.customer_id,
    studentName: row.customers?.name || '',
    room: row.practice_rooms?.name || '',
    date: seoulDateFromIso(row.starts_at),
    startTime: seoulTimeFromIso(row.starts_at),
    endTime: seoulTimeFromIso(row.ends_at),
    createdBy: row.requested_by,
    status: row.status,
    memo: row.memo || undefined,
    createdAt: row.created_at,
  }));
}

const VIEW_OPTIONS: Array<{ value: PracticeRoomCalendarMode; label: string }> = [
  { value: 'live', label: '실시간 현황' },
  { value: 'day', label: '일간' },
  { value: 'week', label: '주간' },
  { value: 'month', label: '월간' },
];

/**
 * 연습실 공간 예약 및 실시간 현황 뷰어
 * - 실시간 룸 보드(라이브 현황판 & 타이머)
 * - 공간 점유 중심의 월/주/일 타임라인 캘린더
 */
export const PracticeRoomBookingView: FC = () => {
  const { showToast, openConfirmDialog } = useApp();
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id;

  // 1. 상태와 URL 동기화 (?view=live&date=YYYY-MM-DD)
  const [searchParams, setSearchParams] = useSearchParams();
  const viewParam = searchParams.get('view') as PracticeRoomCalendarMode | null;
  const viewMode: PracticeRoomCalendarMode =
    viewParam === 'live' ||
    viewParam === 'month' ||
    viewParam === 'week' ||
    viewParam === 'day'
      ? viewParam
      : 'live';

  const refreshKey = useStorageRefresh([
    ...STORAGE_REFRESH_DOMAINS.settings,
    ...STORAGE_REFRESH_DOMAINS.classes,
  ]);

  const [kindFilter, setKindFilter] = useState<'all' | 'classroom' | 'practice'>('all');
  const dateParam = searchParams.get('date');
  const selectedDate = dateParam || todayIsoDate();

  const updateUrlParams = useCallback(
    (patch: { view?: PracticeRoomCalendarMode; date?: string }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (patch.view) next.set('view', patch.view);
          if (patch.date) next.set('date', patch.date);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const handleViewChange = (mode: PracticeRoomCalendarMode) => {
    updateUrlParams({ view: mode });
  };

  const handleSelectDate = (date: string) => {
    updateUrlParams({ date });
  };

  // 2. 예약 데이터 및 룸 목록 상태
  const [modalOpen, setModalOpen] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState(() =>
    addMinutesToClock('14:00', PIANO_DEFAULT_LESSON_MINUTES)
  );
  const [memo, setMemo] = useState('');
  const [rooms, setRooms] = useState<PracticeRoomRow[]>([]);
  const [bookings, setBookings] = useState<RoomReservationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const settings = useMemo(() => settingsStorage.getSettings(), [refreshKey]);
  const configuredRooms = useMemo(() => getConfiguredRooms(settings), [settings]);
  const students = useMemo(() => StudentService.getActiveStudents(), []);
  const classes = useMemo(() => rosterStorage.getClasses(), [refreshKey]);
  const makeups = useMemo(() => attendanceStorage.getMakeupItems(), [refreshKey]);
  const seedRoomNames = useMemo(
    () => getPracticeRoomNames({ settings, classes }),
    [settings, classes]
  );

  const period = useMemo(
    () => rangeForMode(viewMode, selectedDate),
    [viewMode, selectedDate]
  );

  const reload = useCallback(async () => {
    // 1. 로컬 fallback 생성: 설정에 등록된 공간(강의실·연습실 등 무관)이 있으면 100% 즉시 바인딩
    const localFallbackRooms: PracticeRoomRow[] = (
      configuredRooms.length > 0
        ? configuredRooms.map((r) => ({
            id: r.id,
            organization_id: orgId || '',
            name: r.name,
            capacity: 1,
            open_time: '09:00',
            close_time: '22:00',
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }))
        : seedRoomNames.map((name, idx) => ({
            id: `seed-room-${idx}`,
            organization_id: orgId || '',
            name,
            capacity: 1,
            open_time: '09:00',
            close_time: '22:00',
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }))
    );

    if (!orgId) {
      setRooms(localFallbackRooms);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      // 2. 기존 방 목록 선조회 후 DB에 아직 없는 공간만 1회 생성 (중복 upsert 409 방지)
      const [roomList, rangeList] = await Promise.all([
        practiceRoomReservationService.listRooms(orgId).catch(() => []),
        practiceRoomReservationService.listByRange(orgId, period.start, period.end).catch(() => []),
      ]);

      const existingNames = new Set((roomList || []).map((r) => r.name.trim()));
      const missingSeeds = seedRoomNames.filter((name) => name.trim() && !existingNames.has(name.trim()));

      let finalRoomList = roomList || [];
      if (missingSeeds.length > 0) {
        for (const name of missingSeeds) {
          try {
            await practiceRoomReservationService.upsertRoom({
              organizationId: orgId,
              name: name.trim(),
            });
          } catch {
            // 동시 요청/중복 시 무시하고 기존 룸 목록 사용
          }
        }
        finalRoomList = await practiceRoomReservationService.listRooms(orgId).catch(() => finalRoomList);
      }

      const activeRooms = finalRoomList.filter((r) => r.is_active);
      if (activeRooms.length > 0) {
        const dbNames = new Set(activeRooms.map((r) => r.name));
        const missingLocalRooms = localFallbackRooms.filter((lr) => !dbNames.has(lr.name));
        setRooms([...activeRooms, ...missingLocalRooms]);
      } else {
        // 백엔드가 비어있을 때는 설정의 4개 공간을 100% 바인딩
        setRooms(localFallbackRooms);
      }
      setBookings(rangeList || []);
    } catch {
      setRooms(localFallbackRooms);
    } finally {
      setLoading(false);
    }
  }, [orgId, period.start, period.end, seedRoomNames, configuredRooms]);

  // 상단 공간 타입 필터 적용 (전체 / 강의실 / 연습실)
  const filteredRooms = useMemo(() => {
    if (kindFilter === 'all') return rooms;
    const kindMap = new Map(configuredRooms.map((r) => [r.name, r.kind]));
    return rooms.filter((r) => {
      const kind = kindMap.get(r.name) || 'classroom';
      return kind === kindFilter;
    });
  }, [rooms, configuredRooms, kindFilter]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // 빈 타임 슬롯 클릭 시 호출되는 간이 예약 모달 오픈
  const openCreateModal = (preset?: {
    roomId?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
  }) => {
    const lessonMinutes = resolvePianoLessonMinutes(settings.defaultLessonMinutes);
    const start = preset?.startTime || '14:00';
    if (preset?.date) {
      handleSelectDate(preset.date);
    }
    setStudentId(students[0]?.id || '');
    setRoomId(preset?.roomId || rooms[0]?.id || '');
    setStartTime(start);
    setEndTime(preset?.endTime || addMinutesToClock(start, lessonMinutes));
    setMemo('');
    setModalOpen(true);
  };

  const persistBooking = async () => {
    if (!orgId) return;
    const room = rooms.find((r) => r.id === roomId);
    if (!room) {
      showToast('연습실을 선택해 주세요.', 'warning');
      return;
    }
    if (endTime <= startTime) {
      showToast('종료 시간은 시작 시간보다 늦어야 합니다.', 'warning');
      return;
    }

    const student = students.find((s) => s.id === studentId);

    setSaving(true);
    try {
      const reservationId = await practiceRoomReservationService.createStaff({
        organizationId: orgId,
        roomId: room.id,
        customerId: student?.id,
        startsAt: toSeoulIso(selectedDate, startTime),
        endsAt: toSeoulIso(selectedDate, endTime),
        memo: memo.trim() || undefined,
      });

      const created: RoomReservationRow = {
        id: reservationId,
        organization_id: orgId,
        room_id: room.id,
        customer_id: student?.id || '',
        requested_by: '',
        starts_at: toSeoulIso(selectedDate, startTime),
        ends_at: toSeoulIso(selectedDate, endTime),
        status: 'approved',
        memo: memo.trim() || undefined,
        practice_rooms: { name: room.name },
        customers: student ? { name: student.name } : null,
      };

      if (selectedDate >= period.start && selectedDate <= period.end) {
        setBookings((prev) => upsertById(prev, created));
      }

      if (student) {
        notifyParentPracticeRoomBooked(
          {
            studentId: student.id,
            studentName: student.name,
            room: room.name,
            date: selectedDate,
            startTime,
            endTime,
          },
          student.parentPhone
        );
      }

      showToast(
        `${room.name} (${startTime}~${endTime}) 연습실 예약이 완료되었습니다.`,
        'success'
      );
      setModalOpen(false);
    } catch (err) {
      showToast.error(err, '예약 저장 실패');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const room = rooms.find((r) => r.id === roomId);
    const conflicts = findPracticeRoomSlotConflicts({
      classes,
      makeups,
      bookings: toConflictBookings(bookings),
      candidate: {
        date: selectedDate,
        startTime,
        endTime,
        room: room?.name || '',
      },
    });

    if (conflicts.length > 0) {
      openConfirmDialog({
        title: '일정 충돌 경고',
        message: `다른 수업 또는 예약과 시간이 겹칩니다. 그래도 예약하시겠습니까?\n\n${formatConflictSummary(
          conflicts
        )}`,
        confirmText: '그래도 예약 진행',
        cancelText: '취소',
        onConfirm: () => {
          void persistBooking();
        },
      });
      return;
    }
    void persistBooking();
  };

  // 캘린더에서의 기존 취소 핸들러
  const handleCancelBooking = (row: RoomReservationRow) => {
    const roomName = row.practice_rooms?.name || '연습실';
    const userName = row.customers?.name || row.memo || '예약';
    openConfirmDialog({
      title: '연습실 예약 취소',
      message: `${roomName} (${seoulTimeFromIso(row.starts_at)} ~ ${seoulTimeFromIso(
        row.ends_at
      )})\n[${userName}] 예약을 취소하시겠습니까?`,
      confirmText: '예약 취소',
      cancelText: '닫기',
      isDestructive: true,
      onConfirm: () => {
        void practiceRoomReservationService
          .cancel(row.id)
          .then(() => {
            showToast('연습실 예약이 취소되었습니다.', 'success');
            setBookings((prev) => removeById(prev, row.id));
          })
          .catch((err: Error) => showToast.error(err, '예약 취소에 실패했습니다.'));
      },
    });
  };

  // 실시간 보드: 1초 퀵 입실 배정
  const handleLiveQuickCheckIn = async (params: {
    roomId: string;
    studentId?: string;
    startTime: string;
    endTime: string;
    memo?: string;
  }) => {
    if (!orgId) return;
    const room = rooms.find((r) => r.id === params.roomId);
    if (!room) {
      showToast('연습실을 찾을 수 없습니다.', 'error');
      return;
    }

    const today = todayIsoDate();
    const student = students.find((s) => s.id === params.studentId);

    try {
      const reservationId = await practiceRoomReservationService.createStaff({
        organizationId: orgId,
        roomId: room.id,
        customerId: student?.id,
        startsAt: toSeoulIso(today, params.startTime),
        endsAt: toSeoulIso(today, params.endTime),
        memo: params.memo || undefined,
      });

      const created: RoomReservationRow = {
        id: reservationId,
        organization_id: orgId,
        room_id: room.id,
        customer_id: student?.id || '',
        requested_by: '',
        starts_at: toSeoulIso(today, params.startTime),
        ends_at: toSeoulIso(today, params.endTime),
        status: 'approved',
        memo: params.memo || undefined,
        practice_rooms: { name: room.name },
        customers: student ? { name: student.name } : null,
      };

      setBookings((prev) => upsertById(prev, created));

      if (student) {
        notifyParentPracticeRoomBooked(
          {
            studentId: student.id,
            studentName: student.name,
            room: room.name,
            date: today,
            startTime: params.startTime,
            endTime: params.endTime,
          },
          student.parentPhone
        );
      }

      showToast(
        `${room.name}에 ${student ? student.name + ' 학생' : '원생'}이 입실 배정되었습니다.`,
        'success'
      );
    } catch (err) {
      showToast.error(err, '입실 배정에 실패했습니다.');
      throw err;
    }
  };

  // 실시간 보드: 퇴실 완료 처리
  const handleLiveCheckout = async (row: RoomReservationRow) => {
    const roomName = row.practice_rooms?.name || '연습실';
    const userName = row.customers?.name ? `${row.customers.name} 학생` : '연습';

    openConfirmDialog({
      title: '연습 완료 및 퇴실 처리',
      message: `${roomName}의 [${userName}] 연습을 종료하고 퇴실 처리하시겠습니까?\n퇴실 처리 즉시 해당 연습실은 비어 있음(공실) 상태로 전환됩니다.`,
      confirmText: '퇴실 완료 (공실 전환)',
      cancelText: '취소',
      onConfirm: () => {
        void practiceRoomReservationService
          .cancel(row.id)
          .then(() => {
            showToast(`${roomName} 퇴실 처리가 완료되었습니다.`, 'success');
            setBookings((prev) => removeById(prev, row.id));
          })
          .catch((err: Error) => showToast.error(err, '퇴실 처리에 실패했습니다.'));
      },
    });
  };

  // 실시간 보드: +10분 연장 처리
  const handleLiveExtend = async (row: RoomReservationRow, extraMinutes = 10) => {
    if (!orgId) return;
    const roomName = row.practice_rooms?.name || '연습실';
    const userName = row.customers?.name ? `${row.customers.name} 학생` : '연습';
    const curEnd = seoulTimeFromIso(row.ends_at);
    const newEnd = addMinutesToClock(curEnd, extraMinutes);
    const date = seoulDateFromIso(row.starts_at);

    openConfirmDialog({
      title: '연습실 이용 시간 연장',
      message: `${roomName} [${userName}]의 연습 시간을 ${extraMinutes}분 연장하시겠습니까?\n종료 예정 시각: ${curEnd} → ${newEnd}`,
      confirmText: `${extraMinutes}분 연장`,
      cancelText: '취소',
      onConfirm: async () => {
        try {
          await practiceRoomReservationService.cancel(row.id);
          const reservationId = await practiceRoomReservationService.createStaff({
            organizationId: orgId,
            roomId: row.room_id,
            customerId: row.customer_id,
            startsAt: row.starts_at,
            endsAt: toSeoulIso(date, newEnd),
            memo: row.memo || undefined,
          });

          const updated: RoomReservationRow = {
            ...row,
            id: reservationId,
            ends_at: toSeoulIso(date, newEnd),
          };
          setBookings((prev) => upsertById(removeById(prev, row.id), updated));
          showToast(`${roomName} 연습 시간이 ${newEnd}까지 연장되었습니다.`, 'success');
        } catch (err) {
          showToast.error(err, '연장에 실패했습니다.');
        }
      },
    });
  };

  if (!orgId) {
    return (
      <p className="text-sm text-slate-400 text-center py-8">조직을 선택해 주세요.</p>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      {/* 상단 컴팩트 컨트롤 바: 뷰 전환 세그먼트 + 공간 타입 필터 칩 + 우측 예약 등록 메인 버튼 통합 */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2 flex-wrap">
          <SegmentedControl
            value={viewMode}
            options={VIEW_OPTIONS}
            onChange={handleViewChange}
            aria-label="연습실 뷰 모드 전환"
            className="shadow-2xs"
          />

          {/* 공간 타입 필터 (전체 | 강의실 | 연습실) */}
          <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200/60 text-xs">
            <button
              type="button"
              onClick={() => setKindFilter('all')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                kindFilter === 'all'
                  ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              전체 ({rooms.length})
            </button>
            <button
              type="button"
              onClick={() => setKindFilter('classroom')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                kindFilter === 'classroom'
                  ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              강의실
            </button>
            <button
              type="button"
              onClick={() => setKindFilter('practice')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                kindFilter === 'practice'
                  ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 font-medium'
              }`}
            >
              연습실
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openCreateModal()}
          disabled={filteredRooms.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors shadow-2xs cursor-pointer min-h-[36px] disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>예약 등록</span>
        </button>
      </div>

      {/* 날짜 네비게이션 헤더 (캘린더 모드일 때 노출) */}
      {viewMode !== 'live' && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-2xs">
          <button
            type="button"
            onClick={() =>
              handleSelectDate(shiftCalendarPeriod(viewMode, selectedDate, -1))
            }
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="이전 기간"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="text-center min-w-0 flex items-center gap-3">
            <p className="text-sm sm:text-base font-black text-slate-900 truncate">
              {calendarPeriodLabel(viewMode, selectedDate)}
            </p>
            <button
              type="button"
              onClick={() => handleSelectDate(todayIsoDate())}
              className="px-2.5 py-1 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded transition-all"
            >
              오늘
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              handleSelectDate(shiftCalendarPeriod(viewMode, selectedDate, 1))
            }
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="다음 기간"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* 본문 뷰 분기: 실시간 현황판 vs 캘린더 패널 */}
      {viewMode === 'live' ? (
        <PracticeRoomLiveBoard
          rooms={filteredRooms}
          bookings={bookings}
          students={students}
          loading={loading}
          onCheckIn={handleLiveQuickCheckIn}
          onCheckout={handleLiveCheckout}
          onExtend={handleLiveExtend}
          onReload={() => void reload()}
          onOpenNormalModal={openCreateModal}
        />
      ) : (
        <PracticeRoomCalendarPanel
          mode={viewMode}
          selectedDate={selectedDate}
          rooms={rooms}
          bookings={bookings}
          loading={loading}
          onSelectDate={handleSelectDate}
          onSelectSlot={openCreateModal}
          onCancelBooking={handleCancelBooking}
          canCreate={rooms.length > 0}
        />
      )}

      {/* 간이 연습실 예약 모달 */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`연습실 간이 예약 · ${selectedDate}`}
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4 p-5 pb-6">
          <FormField label="연습실 (공간)" required>
            <select
              className={FORM_CONTROL_CLASS}
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              required
            >
              <option value="">연습실 선택</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="시작 시간" required>
              <input
                type="time"
                className={FORM_CONTROL_CLASS}
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setEndTime(
                    addMinutesToClock(
                      e.target.value,
                      resolvePianoLessonMinutes(settings.defaultLessonMinutes)
                    )
                  );
                }}
                required
              />
            </FormField>
            <FormField label="종료 시간" required>
              <input
                type="time"
                className={FORM_CONTROL_CLASS}
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </FormField>
          </div>

          <FormField label="예약 내용 / 사용 목적" required>
            <input
              type="text"
              className={FORM_CONTROL_CLASS}
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="예: 입시생 개인 연습, 반주 연습 등"
              required
            />
          </FormField>

          <FormField label="원생 연결 (선택 사항)">
            <select
              className={FORM_CONTROL_CLASS}
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
            >
              <option value="">원생 미지정 (공실 점유만 등록)</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.phone || '연락처 없음'})
                </option>
              ))}
            </select>
          </FormField>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="flex-1 min-h-[40px] rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              닫기
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-[1.4] min-h-[40px] rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              {saving ? '예약 저장 중...' : '예약 등록 완료'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
