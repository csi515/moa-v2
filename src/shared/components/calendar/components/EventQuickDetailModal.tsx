import type { FC, ReactNode } from 'react';
import { Calendar, Clock, MapPin, User } from 'lucide-react';
import { Button, Modal, StatusBadge } from '@/shared/components/ui';
import type { CalendarEventItem } from '../types';
import { resolveEventColors } from '../utils/eventColors';

export interface EventQuickDetailModalProps<T = any> {
  event: CalendarEventItem<T> | null;
  onClose: () => void;
  renderPopover?: (event: CalendarEventItem<T>, close: () => void) => ReactNode;
}

/**
 * 구글 캘린더 스타일 일정 퀵 상세 모달.
 * 공통 Modal 프리미티브를 사용하여 접근성(ESC, 포커스 트랩)과 모바일 Safe Area를 준수합니다.
 */
export function EventQuickDetailModal<T = any>({
  event,
  onClose,
  renderPopover,
}: EventQuickDetailModalProps<T>) {
  if (!event) return null;

  const { palette, accentStyle, isMuted } = resolveEventColors(event);

  return (
    <Modal
      isOpen={Boolean(event)}
      onClose={onClose}
      title={event.title}
      maxWidth="sm"
      intent="view"
      footer={
        <Button type="button" variant="secondary" onClick={onClose} className="w-full sm:w-auto">
          닫기
        </Button>
      }
    >
      <div className="p-5 space-y-4">
        <div className="flex items-start gap-3">
          <span
            className={`w-3.5 h-3.5 rounded-md mt-1 shrink-0 ${
              accentStyle ? '' : palette.accentBar
            } ${isMuted ? 'opacity-50' : ''}`}
            style={accentStyle}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-extrabold text-slate-900 break-words">
                {event.title}
              </h3>
              {event.badgeText && (
                <StatusBadge status="info" size="sm">
                  {event.badgeText}
                </StatusBadge>
              )}
            </div>
            {event.subtitle && (
              <p className="text-xs font-medium text-slate-600">{event.subtitle}</p>
            )}
          </div>
        </div>

        <div className="space-y-2.5 rounded-xl bg-slate-50/90 border border-slate-100 p-3.5 text-xs text-slate-700">
          {event.date && (
            <div className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="font-semibold tabular-nums">
                {event.date}
                {event.endDate && event.endDate !== event.date ? ` ~ ${event.endDate}` : ''}
              </span>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="font-semibold tabular-nums">
              {event.isAllDay ? '종일 일정' : `${event.startTime} ~ ${event.endTime}`}
            </span>
          </div>

          {event.staffName && (
            <div className="flex items-center gap-2.5">
              <User className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{event.staffName}</span>
            </div>
          )}

          {event.roomName && (
            <div className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{event.roomName}</span>
            </div>
          )}

          {event.capacity && (
            <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
              <span className="text-slate-500 font-medium">정원 현황</span>
              <span className="font-bold tabular-nums text-slate-900">
                {event.capacity.current} / {event.capacity.max}명
                {event.capacity.isClosed ? ' (마감)' : ''}
              </span>
            </div>
          )}
        </div>

        {event.description && (
          <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap px-0.5">
            {event.description}
          </p>
        )}

        {renderPopover && (
          <div className="pt-2 border-t border-slate-100">
            {renderPopover(event, onClose)}
          </div>
        )}
      </div>
    </Modal>
  );
}
