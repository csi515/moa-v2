import { useEffect, useState, type ReactNode } from 'react';
import { SideDrawer } from '@/shared/components/ui/SideDrawer';
import { Header } from './Header';
import type { ModuleTheme } from './moduleTheme';
import { MODULE_THEMES } from './moduleTheme';
import {
  MOBILE_SIDEBAR_EVENTS,
  MobileSidebarDrawerContext,
} from './mobileSidebarContext';
import { cn } from '@/shared/lib/utils';

interface ModuleAppShellProps {
  theme: ModuleTheme;
  sidebar: ReactNode;
  /** @deprecated 모바일 내비게이션은 상단 햄버거 SideDrawer로 일원화됨 */
  bottomNav?: ReactNode;
  children: ReactNode;
  /** Header 위 (예: SupabaseRoleSync) */
  beforeHeader?: ReactNode;
  /** FAB, Toast, Confirm 등 */
  overlays?: ReactNode;
  /**
   * App.tsx 가 이미 Header를 렌더할 때 true.
   * Layout 안 nested 크로뮴에서 이중 헤더를 막는다.
   */
  omitHeader?: boolean;
  /**
   * Layout 메인 영역 안에 넣을 때 true.
   * min-h-screen 셸 배경 대신 flex-1로 부모 높이를 채운다.
   */
  nested?: boolean;
}

/**
 * 모듈 공통 앱 셸 — Header + 사이드바(모바일은 좌측 SideDrawer) + 메인.
 */
export function ModuleAppShell({
  theme,
  sidebar,
  children,
  beforeHeader,
  overlays,
  omitHeader = false,
  nested = false,
}: ModuleAppShellProps) {
  const t = MODULE_THEMES[theme];
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    const onToggle = () => setMobileSidebarOpen((prev) => !prev);
    const onClose = () => setMobileSidebarOpen(false);
    window.addEventListener(MOBILE_SIDEBAR_EVENTS.toggle, onToggle);
    window.addEventListener(MOBILE_SIDEBAR_EVENTS.close, onClose);
    return () => {
      window.removeEventListener(MOBILE_SIDEBAR_EVENTS.toggle, onToggle);
      window.removeEventListener(MOBILE_SIDEBAR_EVENTS.close, onClose);
    };
  }, []);

  return (
    <div
      className={cn(
        nested
          ? 'flex min-h-0 flex-1 flex-col bg-[#F1F5F9] text-slate-800 font-sans antialiased'
          : t.shell
      )}
      data-module-chrome={theme}
    >
      {beforeHeader}
      {!omitHeader ? <Header /> : null}
      <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1">
        {sidebar}
        <main
          data-work-scroll-root
          data-testid="app-work-main"
          className="max-w-full flex-1 overflow-x-hidden overflow-y-auto p-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 md:p-5 lg:pb-5"
        >
          {children}
        </main>
      </div>

      {/* 모바일·태블릿(<1024px) 전체 메뉴 좌측 드로어 (전 업종 공통 SideDrawer) */}
      <SideDrawer
        isOpen={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
        title="전체 메뉴"
        side="left"
      >
        <MobileSidebarDrawerContext.Provider
          value={{ isDrawer: true, closeDrawer: () => setMobileSidebarOpen(false) }}
        >
          {sidebar}
        </MobileSidebarDrawerContext.Provider>
      </SideDrawer>

      {overlays}
    </div>
  );
}
