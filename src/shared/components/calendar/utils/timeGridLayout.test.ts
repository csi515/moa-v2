import assert from 'node:assert/strict';
import type { CalendarEventItem } from '../types';
import {
  computeMovedEventRange,
  computeNowIndicatorTopPercent,
  computeTimeBlockGeometry,
  layoutOverlappingEvents,
  snapOffsetYToMinutes,
} from './timeGridLayout';
import {
  getConsecutiveDaysForDate,
  getWeekDaysForDate,
  groupEventsByAgendaDate,
} from './calendarMath';

function makeEvent(
  id: string,
  startTime: string,
  endTime: string,
  extra: Partial<CalendarEventItem> = {}
): CalendarEventItem {
  return {
    id,
    title: `Event ${id}`,
    date: '2026-12-05',
    startTime,
    endTime,
    raw: { id },
    ...extra,
  };
}

function run() {
  const config = { startHour: 9, endHour: 21, slotInterval: 30, hourHeightPx: 60 };

  // 1. 비정각 시작/종료(10:15~11:45, 90분) 정밀 배치 검증
  const geom = computeTimeBlockGeometry('10:15', '11:45', config);
  assert.equal(geom.durationMinutes, 90);
  assert.equal(geom.topPx, 75); // (10:15 - 09:00) = 75분 = 75px (hourHeightPx=60)
  assert.equal(geom.heightPx, 90);
  assert.equal(geom.topPercent, Number(((75 / 720) * 100).toFixed(4)));

  // 2. 짧은 일정(10분) 최소 높이 보장
  const shortGeom = computeTimeBlockGeometry('10:00', '10:10', {
    ...config,
    minEventHeightPx: 24,
  });
  assert.equal(shortGeom.heightPx, 24);

  // 3. Sweep-line 중첩 일정 컬럼 분할 검증
  // A(10:00~11:30), B(10:30~11:00), C(11:00~12:00) → B와 C는 서로 겹치지 않으므로 col 1 재사용 가능 → 총 2열!
  // D(14:00~15:00) → 독립 클러스터 → 총 1열(100%)
  const positioned = layoutOverlappingEvents(
    [
      makeEvent('A', '10:00', '11:30'),
      makeEvent('B', '10:30', '11:00'),
      makeEvent('C', '11:00', '12:00'),
      makeEvent('D', '14:00', '15:00'),
      makeEvent('ALLDAY', '09:00', '18:00', { isAllDay: true }),
    ],
    config
  );

  assert.equal(positioned.length, 4, '종일 일정은 시간 그리드에서 제외되어야 함');
  const posA = positioned.find((p) => p.event.id === 'A')!;
  const posB = positioned.find((p) => p.event.id === 'B')!;
  const posC = positioned.find((p) => p.event.id === 'C')!;
  const posD = positioned.find((p) => p.event.id === 'D')!;

  assert.equal(posA.columnCount, 2);
  assert.equal(posA.columnIndex, 0);
  assert.equal(posA.widthPercent, 50);

  assert.equal(posB.columnCount, 2);
  assert.equal(posB.columnIndex, 1);
  assert.equal(posB.leftPercent, 50);

  assert.equal(posC.columnCount, 2);
  assert.equal(posC.columnIndex, 1); // B 종료 직후 C가 1열 재사용

  assert.equal(posD.columnCount, 1);
  assert.equal(posD.widthPercent, 100);
  assert.equal(posD.leftPercent, 0);

  // 4. 포인터 Y 좌표 스냅 및 이동 범위 계산
  const snappedMin = snapOffsetYToMinutes(150, 720, config, 'round'); // 150px / 720px * 12h = 2.5h = 11:30 = 690m
  assert.equal(snappedMin, 11 * 60 + 30);

  const moved = computeMovedEventRange('10:00', '11:30', 20 * 60, config);
  assert.equal(moved.startTime, '20:00');
  assert.equal(moved.endTime, '21:00'); // endHour(21:00) 경계 클램핑

  // 5. Now indicator 범위 계산
  assert.equal(computeNowIndicatorTopPercent(8 * 60, 9, 21), null);
  assert.equal(computeNowIndicatorTopPercent(15 * 60, 9, 21), 50);
  assert.equal(computeNowIndicatorTopPercent(22 * 60, 9, 21), null);

  // 6. 3일 보기 및 일요일 시작 주간 계산 + Agenda 그룹핑
  const refDate = new Date(2026, 11, 5); // 2026-12-05 (토요일)
  const threeDays = getConsecutiveDaysForDate(refDate, 3, '2026-12-05');
  assert.deepEqual(
    threeDays.map((d) => d.date),
    ['2026-12-05', '2026-12-06', '2026-12-07']
  );
  assert.equal(threeDays[0].isToday, true);

  const sunWeek = getWeekDaysForDate(refDate, 0, '2026-12-05');
  assert.equal(sunWeek[0].dayOfWeek, '일');
  assert.equal(sunWeek[0].date, '2026-11-29');
  assert.equal(sunWeek[6].date, '2026-12-05');

  const agenda = groupEventsByAgendaDate(
    [
      makeEvent('e2', '14:00', '15:00', { date: '2026-12-05' }),
      makeEvent('e1', '09:30', '10:30', { date: '2026-12-05' }),
      makeEvent('e0', '00:00', '23:59', { date: '2026-12-05', isAllDay: true }),
      makeEvent('e3', '11:00', '12:00', { date: '2026-12-07' }),
    ],
    refDate,
    5,
    '2026-12-05'
  );
  assert.equal(agenda.length, 2);
  assert.deepEqual(
    agenda[0].events.map((e) => e.id),
    ['e0', 'e1', 'e2']
  );

  console.log('timeGridLayout.test.ts: ok (geometry, overlap packing, snap, 3-day & agenda verified)');
}

run();
