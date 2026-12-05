import type { CalendarEventItem } from '../types';
import { toHhmm, toMinutes } from './calendarMath';

export interface TimeGridConfig {
  startHour: number;
  endHour: number;
  slotInterval: number;
  hourHeightPx?: number;
  minEventHeightPx?: number;
}

export interface TimeBlockGeometry {
  topPercent: number;
  heightPercent: number;
  topPx: number;
  heightPx: number;
  durationMinutes: number;
  clampedStartMinutes: number;
  clampedEndMinutes: number;
}

export interface PositionedCalendarEvent<T = unknown> {
  event: CalendarEventItem<T>;
  topPercent: number;
  heightPercent: number;
  topPx: number;
  heightPx: number;
  leftPercent: number;
  widthPercent: number;
  columnIndex: number;
  columnCount: number;
  durationMinutes: number;
}

/**
 * 시작/종료 시각('HH:mm')을 시간축 기준 top/height 비율 및 px로 변환한다.
 * - 정각/슬롯 경계에 맞지 않는 시각(예: 10:15, 14:20)도 1분 단위로 정밀 배치한다.
 * - 범위 밖 일정은 그리드 경계로 클램핑하며, 최소 가독 높이를 보장한다.
 */
export function computeTimeBlockGeometry(
  startTime: string,
  endTime: string,
  config: TimeGridConfig
): TimeBlockGeometry {
  const hourHeightPx = config.hourHeightPx ?? 60;
  const minEventHeightPx = config.minEventHeightPx ?? 24;
  const gridStartMin = config.startHour * 60;
  const gridEndMin = config.endHour * 60;
  const totalMinutes = Math.max(60, gridEndMin - gridStartMin);

  const rawStart = toMinutes(startTime);
  const rawEnd = endTime ? toMinutes(endTime) : rawStart + Math.max(15, config.slotInterval);
  const safeEnd = rawEnd > rawStart ? rawEnd : rawStart + Math.max(15, config.slotInterval);

  const clampedStart = Math.max(gridStartMin, Math.min(gridEndMin - 5, rawStart));
  const clampedEnd = Math.max(clampedStart + 5, Math.min(gridEndMin, safeEnd));
  const durationMinutes = Math.max(5, clampedEnd - clampedStart);

  const topPercent = Number((((clampedStart - gridStartMin) / totalMinutes) * 100).toFixed(4));
  const heightPercent = Number(((durationMinutes / totalMinutes) * 100).toFixed(4));

  const topPx = ((clampedStart - gridStartMin) / 60) * hourHeightPx;
  const rawHeightPx = (durationMinutes / 60) * hourHeightPx;
  const heightPx = Math.max(minEventHeightPx, rawHeightPx);

  return {
    topPercent,
    heightPercent,
    topPx: Number(topPx.toFixed(2)),
    heightPx: Number(heightPx.toFixed(2)),
    durationMinutes,
    clampedStartMinutes: clampedStart,
    clampedEndMinutes: clampedEnd,
  };
}

/**
 * 구글 캘린더 Sweep-line 중첩 레이아웃 알고리즘.
 * 동일 날짜/리소스 트랙 내에서 시간이 겹치는 일정들을 클러스터링하고,
 * 서로 겹치지 않는 열(column)에 균등 폭으로 배치한다.
 */
export function layoutOverlappingEvents<T = unknown>(
  events: CalendarEventItem<T>[],
  config: TimeGridConfig
): PositionedCalendarEvent<T>[] {
  if (events.length === 0) return [];

  type ItemWithTiming = {
    event: CalendarEventItem<T>;
    geom: TimeBlockGeometry;
  };

  const items: ItemWithTiming[] = events
    .filter((ev) => !ev.isAllDay)
    .map((event) => ({
      event,
      geom: computeTimeBlockGeometry(event.startTime, event.endTime, config),
    }))
    .sort((a, b) => {
      if (a.geom.clampedStartMinutes !== b.geom.clampedStartMinutes) {
        return a.geom.clampedStartMinutes - b.geom.clampedStartMinutes;
      }
      return b.geom.durationMinutes - a.geom.durationMinutes;
    });

  if (items.length === 0) return [];

  // 1. 서로 시간 구간이 이어지는 연결 클러스터로 분할
  const clusters: ItemWithTiming[][] = [];
  let currentCluster: ItemWithTiming[] = [];
  let clusterEnd = -1;

  for (const item of items) {
    if (currentCluster.length === 0 || item.geom.clampedStartMinutes < clusterEnd) {
      currentCluster.push(item);
      clusterEnd = Math.max(clusterEnd, item.geom.clampedEndMinutes);
    } else {
      clusters.push(currentCluster);
      currentCluster = [item];
      clusterEnd = item.geom.clampedEndMinutes;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  // 2. 각 클러스터별로 최소 열(Column) greedy 배정
  const positioned: PositionedCalendarEvent<T>[] = [];

  for (const cluster of clusters) {
    const columnEnds: number[] = [];
    const assignedCols: number[] = [];

    for (const item of cluster) {
      let placedCol = -1;
      for (let col = 0; col < columnEnds.length; col++) {
        if (columnEnds[col] <= item.geom.clampedStartMinutes) {
          placedCol = col;
          columnEnds[col] = item.geom.clampedEndMinutes;
          break;
        }
      }
      if (placedCol === -1) {
        placedCol = columnEnds.length;
        columnEnds.push(item.geom.clampedEndMinutes);
      }
      assignedCols.push(placedCol);
    }

    const columnCount = Math.max(1, columnEnds.length);
    const widthPercent = Number((100 / columnCount).toFixed(2));

    cluster.forEach((item, idx) => {
      const colIndex = assignedCols[idx];
      const leftPercent = Number((colIndex * (100 / columnCount)).toFixed(2));
      positioned.push({
        event: item.event,
        topPercent: item.geom.topPercent,
        heightPercent: item.geom.heightPercent,
        topPx: item.geom.topPx,
        heightPx: item.geom.heightPx,
        leftPercent,
        widthPercent,
        columnIndex: colIndex,
        columnCount,
        durationMinutes: item.geom.durationMinutes,
      });
    });
  }

  return positioned;
}

/**
 * 포인터 Y 좌표(offsetY)를 그리드 슬롯 간격(15/30/60분 등)으로 스냅한 분(minutes)을 반환한다.
 */
export function snapOffsetYToMinutes(
  offsetY: number,
  containerHeightPx: number,
  config: TimeGridConfig,
  mode: 'floor' | 'round' = 'round'
): number {
  const gridStartMin = config.startHour * 60;
  const gridEndMin = config.endHour * 60;
  const totalMinutes = Math.max(60, gridEndMin - gridStartMin);
  const safeHeight = Math.max(1, containerHeightPx);

  const clampedRatio = Math.max(0, Math.min(1, offsetY / safeHeight));
  const rawMinutes = gridStartMin + clampedRatio * totalMinutes;
  const step = Math.max(5, config.slotInterval);

  const snapped =
    mode === 'floor'
      ? Math.floor(rawMinutes / step) * step
      : Math.round(rawMinutes / step) * step;

  return Math.max(gridStartMin, Math.min(gridEndMin, snapped));
}

/**
 * 드래그 이동 시 기존 일정 길이를 유지하면서 새 시작/종료 시각 계산
 */
export function computeMovedEventRange(
  originalStartTime: string,
  originalEndTime: string,
  newStartMinutes: number,
  config: TimeGridConfig
): { startTime: string; endTime: string } {
  const startMin = toMinutes(originalStartTime);
  const endMin = toMinutes(originalEndTime);
  const duration = Math.max(config.slotInterval, endMin - startMin);

  const gridStartMin = config.startHour * 60;
  const gridEndMin = config.endHour * 60;

  const boundedStart = Math.max(
    gridStartMin,
    Math.min(gridEndMin - config.slotInterval, newStartMinutes)
  );
  const boundedEnd = Math.min(gridEndMin, boundedStart + duration);

  return {
    startTime: toHhmm(boundedStart),
    endTime: toHhmm(boundedEnd),
  };
}

/**
 * 현재 시각 표시선(Now Indicator) 위치(%) 계산.
 * 그리드 시간 범위 밖이면 null 반환.
 */
export function computeNowIndicatorTopPercent(
  nowMinutes: number,
  startHour: number,
  endHour: number
): number | null {
  const gridStartMin = startHour * 60;
  const gridEndMin = endHour * 60;
  if (nowMinutes < gridStartMin || nowMinutes > gridEndMin) return null;
  const totalMinutes = Math.max(60, gridEndMin - gridStartMin);
  return Number((((nowMinutes - gridStartMin) / totalMinutes) * 100).toFixed(4));
}
