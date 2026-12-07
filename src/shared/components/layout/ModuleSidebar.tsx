import { useEffect, useState } from 'react';
import { useGetIdentity, useLogout } from '@refinedev/core';
import { ChevronDown, LogOut, User } from 'lucide-react';
import type { NavTab } from '@/context/AppContext';
import type { NavMenuItem, NavMenuSection } from '@/core/auth/navUtils';
import { isNavItemActive } from '@/core/auth/navUtils';
import { useMobileSidebarDrawer } from './mobileSidebarContext';
import type { ModuleTheme } from './moduleTheme';
import { MODULE_THEMES } from './moduleTheme';

export interface ModuleSidebarUser {
  name: string;
  roleLabel: string;
  roleBadge: string;
}

interface ModuleSidebarProps {
  sections: NavMenuSection[];
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  theme: ModuleTheme;
  user?: ModuleSidebarUser;
  /** 모바일 드로어 상단 '자주 쓰는 메뉴' 퀵 버튼 목록 (미지정 시 sections 상위 항목에서 자동 추출) */
  quickItems?: NavMenuItem[];
  /** 기본: 모바일에서 숨김 */
  className?: string;
  /** 사이드바 하단 프로필 박스 노출 여부 (기본: 상단 헤더 프로필로 일원화하여 숨김) */
  showProfileFooter?: boolean;
  /** 업종별 하이라이트 (미지정 시 core isNavItemActive) */
  isItemActive?: (itemTab: NavTab, activeTab: NavTab) => boolean;
}

/** 모듈 공통 데스크톱 사이드바 (섹션) */
export function ModuleSidebar({
  sections,
  activeTab,
  onNavigate,
  theme,
  user,
  quickItems,
  /** 데스크톱(≥1024)부터 사이드바 — 태블릿은 하단 독과 동일 셸 (3_COMMERCIAL_UX) */
  className = 'hidden lg:flex',
  showProfileFooter = false,
  isItemActive = isNavItemActive,
}: ModuleSidebarProps) {
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const t = MODULE_THEMES[theme];
  const { isDrawer, closeDrawer } = useMobileSidebarDrawer();
  const { data: identity } = useGetIdentity<{ name?: string; email?: string }>();
  const { mutate: logout } = useLogout();

  useEffect(() => {
    const activeSection = sections.find((s) =>
      s.items.some((item) => isItemActive(item.tab, activeTab))
    );
    if (!activeSection) return;
    setCollapsedSections((prev) =>
      prev[activeSection.title] ? { ...prev, [activeSection.title]: false } : prev
    );
  }, [activeTab, sections, isItemActive]);

  const toggleSection = (title: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [title]: !prev[title],
    }));
  };

  const asideLayoutClass = isDrawer
    ? 'flex w-full h-full bg-white text-slate-600 flex-col select-none shrink-0 no-print'
    : `${className} w-64 bg-white text-slate-600 flex-col h-[calc(100dvh-65px)] sticky top-[65px] border-r border-slate-200 select-none shrink-0 no-print`;

  const GENERIC_ROLE_NAMES = new Set(['대표', '원장', '사장', '관리자', '직원', '사업자', '사업주', '사용자']);
  const preferredName =
    user?.name && !GENERIC_ROLE_NAMES.has(user.name.trim()) ? user.name : undefined;
  const preferredIdentityName =
    identity?.name && !GENERIC_ROLE_NAMES.has(identity.name.trim()) ? identity.name : undefined;
  const displayName =
    preferredName || preferredIdentityName || identity?.email || user?.name || '사업자';
  const resolvedQuickItems = isDrawer
    ? (quickItems ?? sections.flatMap((s) => s.items)).slice(0, 4)
    : [];
  const quickTabSet = new Set(resolvedQuickItems.map((i) => i.tab));

  return (
    <aside className={asideLayoutClass}>
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3">
        {isDrawer && resolvedQuickItems.length > 0 && (
          <div className="pb-2 border-b border-slate-100">
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              자주 쓰는 메뉴
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {resolvedQuickItems.map((item) => {
                const isActive = isItemActive(item.tab, activeTab);
                return (
                  <button
                    key={`quick-${item.tab}`}
                    type="button"
                    onClick={() => {
                      onNavigate(item.tab);
                      closeDrawer();
                    }}
                    className={`min-h-[44px] flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs transition-colors cursor-pointer text-left ${
                      isActive
                        ? `${t.sidebarActive} border-current/20`
                        : 'bg-slate-50/80 border-slate-200/80 text-slate-700 hover:bg-slate-100 font-medium'
                    }`}
                  >
                    <span className={isActive ? t.sidebarActiveIcon : 'text-slate-500 shrink-0'}>
                      {item.icon}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {sections.map((section) => {
          const visibleItems = isDrawer
            ? section.items.filter((item) => !quickTabSet.has(item.tab))
            : section.items;
          if (visibleItems.length === 0) return null;
          const isCollapsed = Boolean(collapsedSections[section.title]);
          return (
            <div key={section.title} className="space-y-1">
              <button
                type="button"
                onClick={() => toggleSection(section.title)}
                aria-expanded={!isCollapsed}
                className="w-full min-h-[36px] px-3 py-1 flex items-center justify-between rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {section.title}
                </span>
                <span className="flex items-center gap-1.5">
                  {visibleItems.length > 3 && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-400">
                      {visibleItems.length}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                      isCollapsed ? '-rotate-90' : ''
                    }`}
                  />
                </span>
              </button>
              {!isCollapsed &&
                visibleItems.map((item) => {
                  const isActive = isItemActive(item.tab, activeTab);
                  return (
                    <button
                      key={item.tab}
                      id={isDrawer ? `drawer-nav-${item.tab}` : `nav-${item.tab}`}
                      type="button"
                      onClick={() => {
                        onNavigate(item.tab);
                        if (isDrawer) closeDrawer();
                      }}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2 rounded-lg text-xs transition-colors duration-150 cursor-pointer ${
                        isActive
                          ? t.sidebarActive
                          : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <span className={isActive ? t.sidebarActiveIcon : 'text-slate-400'}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-slate-100 bg-slate-50/70 space-y-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {(showProfileFooter || isDrawer) && (
          <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white border border-slate-200/80 shadow-2xs">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                user ? t.sidebarBadge : 'bg-slate-100 text-slate-700'
              }`}
            >
              {user?.roleBadge || <User className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 truncate">{displayName}</p>
              {user?.roleLabel && user.roleLabel !== displayName && (
                <p className="text-[10px] text-slate-500">{user.roleLabel}</p>
              )}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            if (isDrawer) closeDrawer();
            logout();
          }}
          className="lg:hidden w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>로그아웃</span>
        </button>
      </div>
    </aside>
  );
}
