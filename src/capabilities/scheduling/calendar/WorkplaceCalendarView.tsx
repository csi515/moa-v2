import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useCreate, useDelete, useList, useUpdate } from '@refinedev/core';
import { useInRouterContext, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  Flag,
  Globe,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAuth } from '@/core/auth/AuthProvider';
import { usePermissions } from '@/core/auth/usePermissions';
import type { AcademyEvent, AcademyEventType, EventVisibility } from '@/core/events';
import { getPlaceLabel } from '@/core/industry/industryUi';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { useStaffScope } from '@/hooks';
import {
  Button,
  FilterTabs,
  Modal,
  PageHeader,
  UnifiedScheduleCalendar,
  type CalendarEventItem,
} from '@/shared/components';
import { parseDateIso } from '@/shared/components/calendar';
import { PageListSkeleton } from '@/shared/components/ui';
import { useAsyncLock } from '@/shared/hooks';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { todayIsoLocal } from '@/shared/utils/localDate';
import type { Student } from '@/types/customer';
import {
  listCalendarStaffMembers,
  type CalendarStaffMember,
} from './calendarMembersService';
import { holidaysForMonth } from './services/publicHolidayService';
import { StaffFilterContent } from './StaffFilterContent';
import { usePublicHolidays } from './usePublicHolidays';

export interface CalendarEventTypeOption {
  value: AcademyEventType;
  label: string;
}

export interface WorkplaceCalendarViewProps {
  embedded?: boolean;
  eventTypeOptions?: CalendarEventTypeOption[];
  defaultEventType?: AcademyEventType;
  enableParticipationFee?: boolean;
  participationFeeHint?: string;
  filterVisibleEvents?: (
    events: AcademyEvent[],
    customers: Student[],
    isScoped: boolean
  ) => AcademyEvent[];
  hideBirthdays?: boolean;
}

type VisibilityFilter = 'all' | 'public' | 'private';

const DEFAULT_EVENT_TYPE_OPTIONS: CalendarEventTypeOption[] = [
  { value: 'personal', label: '개인 일정' },
  { value: 'event', label: '행사 · 이벤트' },
  { value: 'vacation', label: '휴무 · 휴가' },
  { value: 'maintenance', label: '시설 · 점검' },
  { value: 'other', label: '기타' },
];

const COLOR_SWATCHES = [
  { hex: '#0f172a', label: '슬레이트' },
  { hex: '#0d9488', label: '틸' },
  { hex: '#0284c7', label: '스카이' },
  { hex: '#059669', label: '에메랄드' },
  { hex: '#d97706', label: '앰버' },
  { hex: '#e11d48', label: '로즈' },
] as const;

function parseStaffParam(raw: string | null): { isAll: boolean; ids: string[] } {
  if (!raw || raw === 'all') return { isAll: true, ids: [] };
  if (raw === 'none') return { isAll: false, ids: [] };
  const ids = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return ids.length > 0 ? { isAll: false, ids } : { isAll: true, ids: [] };
}

function useStaffUrlSync() {
  const inRouter = useInRouterContext();
  // Router 컨텍스트 밖(단독 테스트 등)에서는 로컬 상태로 안전 폴백
  const [fallbackParam, setFallbackParam] = useState<string | null>(null);
  const [searchParams, setSearchParams] = inRouter
    ? // eslint-disable-next-line react-hooks/rules-of-hooks
      useSearchParams()
    : [null, null];

  const rawParam = inRouter ? searchParams?.get('staff') ?? null : fallbackParam;

  const setStaffQuery = useCallback(
    (next: { isAll: boolean; ids: string[] }) => {
      const encoded = next.isAll
        ? null
        : next.ids.length === 0
          ? 'none'
          : next.ids.join(',');

      if (inRouter && setSearchParams) {
        setSearchParams(
          (prev) => {
            const updated = new URLSearchParams(prev);
            if (!encoded) updated.delete('staff');
            else updated.set('staff', encoded);
            return updated;
          },
          { replace: true }
        );
      } else {
        setFallbackParam(encoded);
      }
    },
    [inRouter, setSearchParams]
  );

  return {
    ...parseStaffParam(rawParam),
    setStaffQuery,
  };
}

/**
 * 전 업종 공용 사업장 캘린더.
 * - 사업장 전체 공개('public') 일정과 내 개인 비공개('private') 일정을 함께 관리
 * - 작성자는 원할 때 개인 일정을 사업장에 공개하거나 다시 비공개로 전환 가능
 * - 매장 내 직원 목록(organization_members) 다중 선택 오버레이 및 URL 쿼리(?staff=) 동기화 지원
 */
export const WorkplaceCalendarView: React.FC<WorkplaceCalendarViewProps> = ({
  embedded = false,
  eventTypeOptions = DEFAULT_EVENT_TYPE_OPTIONS,
  defaultEventType = 'personal',
  enableParticipationFee = false,
  participationFeeHint,
  filterVisibleEvents,
  hideBirthdays = false,
}) => {
  const { showToast } = useApp();
  const { user } = useAuth();
  const { currentOrganization } = useOrganization();
  const { industry, isAdmin } = usePermissions();
  const placeLabel = getPlaceLabel(industry);
  const scheduleLabel = `${placeLabel} 일정`;
  const { isScoped, scopeStudents } = useStaffScope();
  const currentUserId = user?.id ?? null;

  const [currentDate, setCurrentDate] = useState<Date>(() => new Date());
  const currentYear = currentDate.getFullYear();
  const currentMonth = currentDate.getMonth() + 1;
  const selectedDay = currentDate.getDate();
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('all');
  const [staffMembers, setStaffMembers] = useState<CalendarStaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);

  const { isAll: isAllStaffSelected, ids: selectedStaffIds, setStaffQuery } = useStaffUrlSync();

  useEffect(() => {
    const orgId = currentOrganization?.id;
    if (!orgId) {
      setStaffMembers([]);
      return;
    }
    let cancelled = false;
    setStaffLoading(true);
    listCalendarStaffMembers(orgId)
      .then((list) => {
        if (!cancelled) setStaffMembers(list);
      })
      .catch(() => {
        if (!cancelled) setStaffMembers([]);
      })
      .finally(() => {
        if (!cancelled) setStaffLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentOrganization?.id]);

  const staffById = useMemo(
    () => new Map(staffMembers.map((m) => [m.userId, m])),
    [staffMembers]
  );

  const handleSelectAllStaff = useCallback(() => {
    setStaffQuery({ isAll: true, ids: [] });
  }, [setStaffQuery]);

  const handleSelectMineOnly = useCallback(() => {
    if (!currentUserId) return;
    setStaffQuery({ isAll: false, ids: [currentUserId] });
  }, [currentUserId, setStaffQuery]);

  const handleToggleStaff = useCallback(
    (userId: string) => {
      const allIds = staffMembers.map((m) => m.userId);
      const currentSet = isAllStaffSelected ? new Set(allIds) : new Set(selectedStaffIds);
      if (currentSet.has(userId)) {
        currentSet.delete(userId);
      } else {
        currentSet.add(userId);
      }
      if (allIds.length > 0 && allIds.every((id) => currentSet.has(id))) {
        setStaffQuery({ isAll: true, ids: [] });
      } else {
        setStaffQuery({ isAll: false, ids: Array.from(currentSet) });
      }
    },
    [staffMembers, isAllStaffSelected, selectedStaffIds, setStaffQuery]
  );

  const { withLock, isLocked: isMutating } = useAsyncLock();

  const customersList = useList<any>({
    resource: 'customers',
    filters: [{ field: 'status', operator: 'eq', value: 'active' }],
    queryOptions: { enabled: !!currentOrganization?.id && !hideBirthdays },
  });
  const allCustomers =
    (customersList as unknown as { data?: { data?: Student[] } }).data?.data ?? [];
  const customers = useMemo(
    () => (isScoped ? scopeStudents(allCustomers) : allCustomers),
    [allCustomers, isScoped, scopeStudents]
  );

  const eventsList = useList<any>({
    resource: 'events',
    meta: { schema: 'core' },
    queryOptions: { enabled: !!currentOrganization?.id },
  });
  const eventsLoading = Boolean(
    (eventsList as unknown as { isLoading?: boolean }).isLoading
  );
  const rawEvents =
    (eventsList as unknown as { data?: { data?: Record<string, unknown>[] } }).data?.data ?? [];

  const dbEvents = useMemo<AcademyEvent[]>(
    () =>
      rawEvents.map((r: any) => ({
        id: r.id,
        title: r.title,
        startDate: r.start_date,
        endDate: r.end_date || undefined,
        type: (r.event_type || 'other') as AcademyEventType,
        description: r.description || undefined,
        color: r.color || '#0f172a',
        participationFee: r.metadata?.participationFee,
        studentIds: r.metadata?.studentIds,
        participantIds: r.metadata?.participantIds,
        ownerUserId: r.owner_user_id ?? null,
        visibility: (r.visibility === 'private' ? 'private' : 'public') as EventVisibility,
      })),
    [rawEvents]
  );

  const visibleEvents = useMemo(() => {
    // 1. 프론트엔드 방어 필터: 비공개 일정은 본인 것만 표시 (DB RLS 이중 방어)
    const privacyFiltered = dbEvents.filter((ev) => {
      if (ev.visibility === 'private') {
        return Boolean(currentUserId && ev.ownerUserId === currentUserId);
      }
      return true;
    });

    // 2. 업종 커스텀 스코프 (예: 피아노 강사 스코프) — 개인 비공개 일정은 항상 보존
    const scoped = filterVisibleEvents
      ? (() => {
          const ownPrivate = privacyFiltered.filter(
            (ev) => ev.visibility === 'private' && ev.ownerUserId === currentUserId
          );
          const publicOnly = privacyFiltered.filter((ev) => ev.visibility !== 'private');
          const filteredPublic = filterVisibleEvents(publicOnly, allCustomers, isScoped);
          const seen = new Set<string>();
          return [...ownPrivate, ...filteredPublic].filter((ev) => {
            if (seen.has(ev.id)) return false;
            seen.add(ev.id);
            return true;
          });
        })()
      : privacyFiltered;

    // 3. 상단 공개 범위 필터 적용
    const byVisibility =
      visibilityFilter === 'private'
        ? scoped.filter((ev) => ev.visibility === 'private')
        : visibilityFilter === 'public'
          ? scoped.filter((ev) => ev.visibility !== 'private')
          : scoped;

    // 4. 직원 멀티 선택 필터 (?staff= URL 쿼리 동기화)
    if (isAllStaffSelected) return byVisibility;
    const selectedSet = new Set(selectedStaffIds);
    return byVisibility.filter(
      (ev) => Boolean(ev.ownerUserId && selectedSet.has(ev.ownerUserId))
    );
  }, [
    dbEvents,
    currentUserId,
    filterVisibleEvents,
    allCustomers,
    isScoped,
    visibilityFilter,
    isAllStaffSelected,
    selectedStaffIds,
  ]);

  const publicHolidays = usePublicHolidays(currentYear);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newEvent, setNewEvent] = useState<{
    title: string;
    startDate: string;
    type: AcademyEventType;
    description: string;
    color: string;
    participationFee: number;
    visibility: EventVisibility;
  }>({
    title: '',
    startDate: todayIsoLocal(),
    type: defaultEventType,
    description: '',
    color: '#0f172a',
    participationFee: 0,
    visibility: defaultEventType === 'personal' ? 'private' : 'public',
  });

  const currentYearMonthStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

  const monthEvents = useMemo(
    () => visibleEvents.filter((e) => e.startDate.startsWith(currentYearMonthStr)),
    [visibleEvents, currentYearMonthStr]
  );

  const monthHolidays = useMemo(
    () => holidaysForMonth(publicHolidays, currentYear, currentMonth),
    [publicHolidays, currentYear, currentMonth]
  );

  const birthdayCustomers = useMemo(() => {
    if (hideBirthdays || visibilityFilter === 'private') return [];
    return customers.filter((s) => {
      if (!s.birthDate) return false;
      const m = parseInt(s.birthDate.split('-')[1], 10);
      return m === currentMonth;
    });
  }, [customers, currentMonth, hideBirthdays, visibilityFilter]);

  type WorkplaceCalendarItem =
    | { kind: 'event'; event: AcademyEvent }
    | { kind: 'birthday'; student: Student }
    | { kind: 'holiday'; holiday: { date: string; name: string } };

  const calendarEvents: CalendarEventItem<WorkplaceCalendarItem>[] = useMemo(() => {
    const items: CalendarEventItem<WorkplaceCalendarItem>[] = [];

    for (const h of publicHolidays) {
      items.push({
        id: `holiday-${h.date}-${h.name}`,
        title: h.name,
        date: h.date,
        startTime: '00:00',
        endTime: '23:59',
        isAllDay: true,
        colorTheme: 'rose',
        badgeText: '공휴일',
        isDraggable: false,
        isResizable: false,
        raw: { kind: 'holiday', holiday: h },
      });
    }

    for (const s of birthdayCustomers) {
      const bDay = s.birthDate.split('-')[2];
      if (!bDay) continue;
      items.push({
        id: `bday-${s.id}`,
        title: `${s.name} 생일`,
        date: `${currentYearMonthStr}-${bDay.padStart(2, '0')}`,
        startTime: '00:00',
        endTime: '23:59',
        isAllDay: true,
        colorTheme: 'amber',
        badgeText: '생일',
        isDraggable: false,
        isResizable: false,
        raw: { kind: 'birthday', student: s },
      });
    }

    for (const ev of visibleEvents) {
      const ownerMember = ev.ownerUserId ? staffById.get(ev.ownerUserId) : undefined;
      items.push({
        id: ev.id,
        title: ev.title,
        subtitle: ev.description,
        description: ev.description,
        date: ev.startDate,
        endDate: ev.endDate,
        startTime: '09:00',
        endTime: '10:00',
        isAllDay: true,
        staffName: ownerMember?.name,
        customHexColor: ownerMember?.color || ev.color || '#0f172a',
        badgeText: ev.visibility === 'private' ? '나만 보기' : '공개',
        isDraggable: false,
        isResizable: false,
        raw: { kind: 'event', event: ev },
      });
    }

    return items;
  }, [publicHolidays, birthdayCustomers, currentYearMonthStr, visibleEvents, staffById]);

  const { mutateAsync: createEventAsync } = useCreate() as unknown as {
    mutateAsync: (args: unknown) => Promise<unknown>;
  };
  const { mutateAsync: updateEventAsync } = useUpdate() as unknown as {
    mutateAsync: (args: unknown) => Promise<unknown>;
  };
  const { mutateAsync: deleteEventAsync } = useDelete() as unknown as {
    mutateAsync: (args: unknown) => Promise<unknown>;
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEvent.title.trim() || !currentOrganization?.id) return;

    void withLock(async () => {
      try {
        const participationFee =
          enableParticipationFee &&
          (newEvent.type === 'concert' || newEvent.type === 'competition')
            ? Number(newEvent.participationFee) || undefined
            : undefined;

        await createEventAsync({
          resource: 'events',
          meta: { schema: 'core' },
          values: {
            organization_id: currentOrganization.id,
            title: newEvent.title.trim(),
            start_date: newEvent.startDate,
            event_type: newEvent.type,
            description: newEvent.description.trim() || null,
            color: newEvent.color,
            owner_user_id: currentUserId,
            visibility: newEvent.visibility,
            metadata: participationFee ? { participationFee } : {},
          },
        });
        showToast(
          newEvent.visibility === 'private'
            ? `'${newEvent.title.trim()}' 개인 일정이 등록되었습니다.`
            : `'${newEvent.title.trim()}' 공개 일정이 등록되었습니다.`,
          'success'
        );
        setIsModalOpen(false);
      } catch {
        showToast('일정 등록에 실패했습니다.', 'error');
      }
    });
  };

  const handleToggleVisibility = (ev: AcademyEvent) => {
    const nextVisibility: EventVisibility = ev.visibility === 'private' ? 'public' : 'private';
    void withLock(async () => {
      try {
        await updateEventAsync({
          resource: 'events',
          id: ev.id,
          meta: { schema: 'core' },
          values: { visibility: nextVisibility },
        });
        showToast(
          nextVisibility === 'public'
            ? '사업장 전체에 공개되었습니다.'
            : '내 개인 일정(비공개)으로 전환되었습니다.',
          'success'
        );
      } catch {
        showToast('공개 설정 변경에 실패했습니다.', 'error');
      }
    });
  };

  const handleDeleteEvent = (id: string) => {
    void withLock(async () => {
      try {
        await deleteEventAsync({
          resource: 'events',
          id,
          meta: { schema: 'core' },
        });
        showToast('일정이 삭제되었습니다.', 'info');
      } catch {
        showToast('삭제에 실패했습니다.', 'error');
      }
    });
  };

  const canManageEvent = (ev: AcademyEvent): boolean => {
    const isOwner = Boolean(currentUserId && ev.ownerUserId === currentUserId);
    if (ev.visibility === 'private') return isOwner;
    return isOwner || isAdmin;
  };

  const canToggleVisibility = (ev: AcademyEvent): boolean => {
    if (currentUserId && ev.ownerUserId === currentUserId) return true;
    return !ev.ownerUserId && isAdmin;
  };

  const openCreateModal = (dateOverride?: string) => {
    const dayStr = String(selectedDay ?? 15).padStart(2, '0');
    const defaultType =
      visibilityFilter === 'private'
        ? 'personal'
        : eventTypeOptions[0]?.value ?? defaultEventType;
    setNewEvent({
      title: '',
      startDate: dateOverride || `${currentYearMonthStr}-${dayStr}`,
      type: defaultType,
      description: '',
      color: '#0f172a',
      participationFee: 0,
      visibility:
        visibilityFilter === 'private' || defaultType === 'personal' ? 'private' : 'public',
    });
    setIsModalOpen(true);
  };

  const renderEventActions = (ev: AcademyEvent, afterAction?: () => void) => {
    const isPrivate = ev.visibility === 'private';
    const manageable = canManageEvent(ev);
    const toggleable = canToggleVisibility(ev);
    if (!manageable && !toggleable) return null;

    return (
      <div className="flex flex-wrap items-center justify-end gap-2">
        {toggleable && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isMutating}
            onClick={() => {
              handleToggleVisibility(ev);
              afterAction?.();
            }}
            leftIcon={
              isPrivate ? (
                <Globe className="w-3.5 h-3.5 text-teal-600" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-600" />
              )
            }
          >
            {isPrivate ? '사업장에 공개하기' : '비공개(개인)로 전환'}
          </Button>
        )}
        {manageable && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isMutating}
            onClick={() => {
              handleDeleteEvent(ev.id);
              afterAction?.();
            }}
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
          >
            삭제
          </Button>
        )}
      </div>
    );
  };

  const filterOptions: Array<{ id: VisibilityFilter; label: string }> = [
    { id: 'all', label: '전체 일정' },
    { id: 'public', label: `${placeLabel} 공개` },
    { id: 'private', label: '내 개인 일정' },
  ];

  return (
    <div className={embedded ? 'space-y-4 pb-2 max-w-7xl mx-auto' : 'space-y-4 pb-4 max-w-7xl mx-auto'}>
      {!embedded && (
        <PageHeader
          density="compact"
          icon={<CalendarDays className="w-6 h-6" />}
          title={`${scheduleLabel} 및 캘린더`}
          description="사업장 공용 일정과 내 개인 일정을 관리하고, 원하는 일정만 선택해 공개할 수 있습니다"
          actions={
            <Button
              onClick={() => openCreateModal()}
              size="md"
              leftIcon={<Plus className="w-4 h-4" />}
              className="whitespace-nowrap shrink-0 min-h-[44px] lg:min-h-[40px]"
            >
              일정 등록
            </Button>
          }
        />
      )}

      {eventsLoading ? (
        <PageListSkeleton rows={4} message="일정 로딩" />
      ) : (
        <UnifiedScheduleCalendar<WorkplaceCalendarItem>
          mode="appointment_timeline"
          defaultView="month"
          availableViews={['month', 'week', '3day', 'day', 'agenda']}
          currentDate={currentDate}
          onDateChange={setCurrentDate}
          defaultSidebarOpen={false}
          events={calendarEvents}
          onQuickCreate={(slot) => openCreateModal(slot?.date)}
          quickCreateLabel="일정 등록"
          onSlotClick={(slot) => openCreateModal(slot.date)}
          headerExtra={
            <div className="flex flex-wrap items-center gap-2">
              <FilterTabs
                tabs={filterOptions}
                active={visibilityFilter}
                onChange={(v: VisibilityFilter) => setVisibilityFilter(v)}
              />
              {embedded && (
                <Button
                  type="button"
                  onClick={() => openCreateModal()}
                  size="sm"
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                  className="whitespace-nowrap shrink-0 min-h-[36px]"
                >
                  일정 등록
                </Button>
              )}
            </div>
          }
          renderEventPopover={(calEv, close) => {
            if (calEv.raw.kind !== 'event') return null;
            return renderEventActions(calEv.raw.event, close);
          }}
          renderAgendaEventExtra={(calEv) => {
            if (calEv.raw.kind !== 'event') return null;
            return renderEventActions(calEv.raw.event);
          }}
          sidebarContent={
            <div className="space-y-4">
              <StaffFilterContent
                members={staffMembers}
                currentUserId={currentUserId}
                selectedStaffIds={selectedStaffIds}
                isAllSelected={isAllStaffSelected}
                onSelectAll={handleSelectAllStaff}
                onSelectMineOnly={handleSelectMineOnly}
                onToggleStaff={handleToggleStaff}
                loading={staffLoading}
              />

              <div className="border-t border-slate-100 pt-3 space-y-2 max-h-52 overflow-y-auto">
                <p className="text-[11px] font-bold text-slate-500 tabular-nums">
                  {currentMonth}월 전체 · 일정 {monthEvents.length}건
                  {monthHolidays.length > 0 ? ` · 공휴일 ${monthHolidays.length}일` : ''}
                </p>
                {monthHolidays.map((h) => (
                  <button
                    key={`month-holiday-${h.date}`}
                    type="button"
                    onClick={() => setCurrentDate(parseDateIso(h.date))}
                    className="w-full text-left p-2 rounded-xl border border-rose-100 bg-rose-50/70 hover:bg-rose-50 flex items-center gap-2 min-h-[40px] cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono font-bold text-rose-700 tabular-nums">
                        {h.date.slice(8)}일
                      </span>
                      <p className="font-bold text-xs text-rose-800 truncate">{h.name}</p>
                    </div>
                  </button>
                ))}
                {monthEvents.length === 0 && monthHolidays.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-2">이달 일정 없음</p>
                ) : (
                  monthEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => setCurrentDate(parseDateIso(ev.startDate))}
                      className="w-full text-left p-2 rounded-xl border border-slate-100 bg-slate-50 hover:bg-slate-100/70 flex items-center gap-2 min-h-[40px] cursor-pointer"
                    >
                      <div
                        className="w-1.5 h-7 rounded-full shrink-0"
                        style={{ backgroundColor: ev.color || '#0f172a' }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] font-mono font-bold text-slate-700 tabular-nums">
                            {ev.startDate.slice(8)}일
                          </span>
                          {ev.visibility === 'private' && (
                            <Lock className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                          )}
                        </div>
                        <p className="font-bold text-xs text-slate-900 truncate">{ev.title}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          }
        />
      )}

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="일정 등록">
        <form onSubmit={handleAddEvent} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              공개 범위
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNewEvent({ ...newEvent, visibility: 'private' })}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  newEvent.visibility === 'private'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>나만 보기 (개인)</span>
              </button>
              <button
                type="button"
                onClick={() => setNewEvent({ ...newEvent, visibility: 'public' })}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  newEvent.visibility === 'public'
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>사업장 전체 공개</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {newEvent.visibility === 'private'
                ? '비공개 일정은 본인만 볼 수 있으며, 등록 후에도 언제든 공개로 전환할 수 있습니다.'
                : '공개 일정은 같은 사업장의 모든 멤버가 캘린더에서 함께 확인할 수 있습니다.'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              일정명 <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="예: 개인 미팅, 정기 점검, 매장 행사"
              value={newEvent.title}
              onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">일정 일자</label>
              <input
                type="date"
                required
                value={newEvent.startDate}
                onChange={(e) => setNewEvent({ ...newEvent, startDate: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none min-h-[44px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">분류 유형</label>
              <select
                value={newEvent.type}
                onChange={(e) =>
                  setNewEvent({ ...newEvent, type: e.target.value as AcademyEventType })
                }
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none min-h-[44px]"
              >
                {eventTypeOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              상세 내용 및 장소
            </label>
            <textarea
              rows={2}
              placeholder="장소, 메모, 준비사항 등..."
              value={newEvent.description}
              onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none resize-none"
            />
          </div>

          {enableParticipationFee &&
            (newEvent.type === 'concert' || newEvent.type === 'competition') && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  참가비 (₩) · 월 청구 합산용
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={newEvent.participationFee || ''}
                  onChange={(e) =>
                    setNewEvent({
                      ...newEvent,
                      participationFee: Number(e.target.value) || 0,
                    })
                  }
                  placeholder="0"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold min-h-[44px]"
                />
                {participationFeeHint && (
                  <p className="text-[10px] text-slate-400 mt-1">{participationFeeHint}</p>
                )}
              </div>
            )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">표시 색상</label>
            <div className="flex gap-2">
              {COLOR_SWATCHES.map((c) => (
                <button
                  type="button"
                  key={c.hex}
                  onClick={() => setNewEvent({ ...newEvent, color: c.hex })}
                  aria-label={c.label}
                  className={`w-8 h-8 rounded-xl border-2 transition-transform cursor-pointer ${
                    newEvent.color === c.hex ? 'scale-110 border-slate-900' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              취소
            </Button>
            <Button type="submit" disabled={isMutating}>
              {isMutating ? '저장 중...' : '저장'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
