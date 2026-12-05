import type { FC, ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Button, Modal } from '@/shared/components/ui';
import type { CalendarEventItem } from '../types';
import { MiniMonthCalendar } from './MiniMonthCalendar';

export interface CalendarSidebarProps {
  /** 데스크탑 사이드바 열림 여부 */
  isDesktopOpen: boolean;
  /** 모바일/태블릿 필터 드로어 열림 여부 */
  isMobileDrawerOpen: boolean;
  onCloseMobileDrawer: () => void;
  /** Desktop(>=1024px) 여부 */
  isDesktopLayout: boolean;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  events: CalendarEventItem[];
  showMiniCalendar?: boolean;
  onQuickCreate?: () => void;
  quickCreateLabel?: string;
  sidebarContent?: ReactNode;
}

/**
 * 구글 캘린더 좌측 사이드바 (+ 만들기 CTA + 미니 월간 달력 + 캘린더/스태프 체크리스트)
 * - Desktop(>=1024px): 접이식 좌측 패널
 * - Phone/Tablet(<1024px): Modal 기반 필터 드로어 (fixed inset-0 금지 규칙 준수)
 */
export const CalendarSidebar: FC<CalendarSidebarProps> = ({
  isDesktopOpen,
  isMobileDrawerOpen,
  onCloseMobileDrawer,
  isDesktopLayout,
  selectedDate,
  onSelectDate,
  events,
  showMiniCalendar = true,
  onQuickCreate,
  quickCreateLabel = '일정 만들기',
  sidebarContent,
}) => {
  const hasAnyContent = showMiniCalendar || Boolean(onQuickCreate) || Boolean(sidebarContent);
  if (!hasAnyContent) return null;

  if (isDesktopLayout) {
    if (!isDesktopOpen) return null;
    return (
      <aside className="w-64 shrink-0 flex flex-col gap-4 bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs self-start">
        {onQuickCreate && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onQuickCreate}
            leftIcon={<Plus className="w-5 h-5 text-blue-600" />}
            className="w-full justify-start rounded-2xl shadow-sm hover:shadow border-slate-200 font-bold text-slate-800"
          >
            {quickCreateLabel}
          </Button>
        )}

        {showMiniCalendar && (
          <div className="pt-1">
            <MiniMonthCalendar
              selectedDate={selectedDate}
              onSelectDate={onSelectDate}
              events={events}
            />
          </div>
        )}

        {sidebarContent && (
          <div className="pt-3 border-t border-slate-100">{sidebarContent}</div>
        )}
      </aside>
    );
  }

  return (
    <Modal
      isOpen={isMobileDrawerOpen}
      onClose={onCloseMobileDrawer}
      title="캘린더 및 필터"
      maxWidth="sm"
      footer={
        <Button type="button" onClick={onCloseMobileDrawer} className="w-full">
          적용하기
        </Button>
      }
    >
      <div className="p-4 space-y-4">
        {showMiniCalendar && (
          <div className="bg-slate-50/70 rounded-xl p-3 border border-slate-100">
            <MiniMonthCalendar
              selectedDate={selectedDate}
              onSelectDate={(d) => {
                onSelectDate(d);
                onCloseMobileDrawer();
              }}
              events={events}
            />
          </div>
        )}
        {sidebarContent}
      </div>
    </Modal>
  );
};
