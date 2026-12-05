import { createContext, useContext } from 'react';

const MOBILE_SIDEBAR_TOGGLE_EVENT = 'moa:toggle-mobile-sidebar';
const MOBILE_SIDEBAR_CLOSE_EVENT = 'moa:close-mobile-sidebar';

/** Header 등 외부 크로뮴에서 모바일 사이드바 드로어 토글을 요청할 때 사용 */
export function requestMobileSidebarToggle(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(MOBILE_SIDEBAR_TOGGLE_EVENT));
}

export function requestMobileSidebarClose(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(MOBILE_SIDEBAR_CLOSE_EVENT));
}

export const MOBILE_SIDEBAR_EVENTS = {
  toggle: MOBILE_SIDEBAR_TOGGLE_EVENT,
  close: MOBILE_SIDEBAR_CLOSE_EVENT,
} as const;

export interface MobileSidebarDrawerContextValue {
  isDrawer: boolean;
  closeDrawer: () => void;
}

export const MobileSidebarDrawerContext = createContext<MobileSidebarDrawerContextValue>({
  isDrawer: false,
  closeDrawer: () => {},
});

export function useMobileSidebarDrawer(): MobileSidebarDrawerContextValue {
  return useContext(MobileSidebarDrawerContext);
}
