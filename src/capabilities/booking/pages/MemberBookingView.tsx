import React, { useMemo, useState } from 'react';
import { FamilyMemberSwitcher, type FamilyProfile } from '@/components/customer/FamilyMemberSwitcher';
import { weekDates } from '../domain/weekStrip';
import { shouldDeductPassOnCancel } from '../domain/bookingLogic';
import { useTenantTerms } from '@/core/i18n';
import { Button } from '@/shared/components/ui/Button';

const FAMILY: FamilyProfile[] = [
  { id: 'self', name: '본인', remainingPasses: 8, todayAttendance: '입실 전' },
  { id: 'child-1', name: '첫째', remainingPasses: 4, todayAttendance: '출석' },
  { id: 'child-2', name: '둘째', remainingPasses: 6, todayAttendance: '결석' },
];

const SLOTS = ['18:00', '19:00', '20:00'];

export function MemberBookingView() {
  const { t } = useTenantTerms();
  const [memberId, setMemberId] = useState(FAMILY[0].id);
  const [selectedDay, setSelectedDay] = useState(() => new Date().toDateString());
  const [warn, setWarn] = useState(false);
  const days = useMemo(() => weekDates(new Date()), []);
  const member = FAMILY.find((item) => item.id === memberId) ?? FAMILY[0];

  function askCancel() {
    const startsAt = new Date();
    startsAt.setHours(19, 0, 0, 0);
    const late = shouldDeductPassOnCancel({
      startsAt,
      now: new Date(),
      cancellationDeadlineMinutes: 120,
    });
    setWarn(late);
  }

  const passLabel = t('pass', '이용권');

  return (
    <main className="min-h-[100svh] space-y-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <FamilyMemberSwitcher members={FAMILY} selectedId={memberId} onSelect={setMemberId} />
      <section className="rounded-2xl bg-emerald-50 p-4">
        <p className="text-sm text-emerald-800 truncate">{member.name} 잔여 {passLabel}</p>
        <p className="text-2xl font-black">{member.remainingPasses}회</p>
      </section>
      <div className="flex gap-2 overflow-x-auto">
        {days.map((day) => (
          <Button
            key={day.toDateString()}
            type="button"
            variant={selectedDay === day.toDateString() ? 'primary' : 'outline'}
            className="min-h-12 min-w-16 rounded-2xl text-sm font-bold shrink-0"
            onClick={() => setSelectedDay(day.toDateString())}
          >
            {day.getMonth() + 1}/{day.getDate()}
          </Button>
        ))}
      </div>
      <ul className="space-y-2">
        {SLOTS.map((time) => (
          <li key={time}>
            <Button type="button" variant="outline" className="min-h-12 w-full justify-start rounded-2xl px-4 font-bold">
              {time} 예약
            </Button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="danger" className="min-h-12 w-full rounded-xl font-bold" onClick={askCancel}>
        예약 취소
      </Button>
      {warn ? (
        <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-2xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl">
          <p className="text-sm font-bold">지금 취소하시면 {passLabel}이(가) 1회 차감됩니다</p>
          <Button type="button" className="mt-3 min-h-12 w-full rounded-xl" onClick={() => setWarn(false)}>
            확인
          </Button>
        </div>
      ) : null}
    </main>
  );
}
