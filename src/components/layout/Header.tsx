import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useGetIdentity, useLogout } from "@refinedev/core";
import {
  LogOut,
  User,
  Bell,
  Building2,
  Ticket,
  ArrowLeftRight,
  Search,
  UserPlus,
  X,
  Settings,
  Menu,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { requestCommandPalette } from "@/shared/components/commandPalette/GlobalCommandPalette";
import { requestMobileSidebarToggle } from "@/shared/components/layout/mobileSidebarContext";
import { useOrganization } from "@/core/organizations/OrganizationProvider";
import { getCustomerLabel } from "@/core/industry/industryUi";
import { getIndustryLabel } from "@/core/industry/types";
import { getIndustryPreset } from "@/app/presets/presetRegistry";
import { cn } from "@/shared/lib/utils";

const THEME_BADGE_STYLES: Record<string, string> = {
  emerald: "text-emerald-700 bg-emerald-50 border-emerald-200/80",
  rose: "text-rose-700 bg-rose-50 border-rose-200/80",
  orange: "text-orange-700 bg-orange-50 border-orange-200/80",
  amber: "text-amber-700 bg-amber-50 border-amber-200/80",
  sky: "text-sky-700 bg-sky-50 border-sky-200/80",
  teal: "text-teal-700 bg-teal-50 border-teal-200/80",
  purple: "text-slate-700 bg-slate-50 border-slate-200/80",
  slate: "text-slate-700 bg-slate-100 border-slate-200/80",
  indigo: "text-slate-700 bg-slate-50 border-slate-200/80",
};
import { customerJoinService } from "@/core/customer/services/customerJoinService";
import { CustomerJoinRequestsPanel } from "@/core/customer/CustomerJoinRequestsPanel";
import { NotificationDrawer } from "@/core/notifications";

export const Header: React.FC = () => {
  const { data: user } = useGetIdentity<{ name?: string; email?: string }>();
  const { mutate: logout } = useLogout();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    currentOrganization,
    clearOrganization,
    organizations,
    selectOrganization,
    canAccessCustomerPortal,
    customerPortalActive,
    enterCustomerPortal,
    exitCustomerPortal,
  } = useOrganization();

  const preset = currentOrganization?.industry_type
    ? getIndustryPreset(currentOrganization.industry_type)
    : null;
  const badgeEmoji = preset?.theme?.badgeEmoji || "🏢";
  const badgeColor = preset?.theme?.accentColor || "indigo";

  const [pendingJoinCount, setPendingJoinCount] = useState<number>(0);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState<boolean>(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);
  const [isOrgSwitcherOpen, setIsOrgSwitcherOpen] = useState<boolean>(false);
  const orgSwitcherRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (orgSwitcherRef.current && !orgSwitcherRef.current.contains(event.target as Node)) {
        setIsOrgSwitcherOpen(false);
      }
    };
    if (isOrgSwitcherOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOrgSwitcherOpen]);

  const isCustomerView = customerPortalActive || location.pathname.startsWith("/customer");

  let app: ReturnType<typeof useApp> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    app = useApp();
  } catch {
    // AppContext 미제공 영역 대비
  }

  const isSettingsActive = !isCustomerView && (
    app?.activeTab === "settings" ||
    location.pathname.startsWith("/workspace/settings") ||
    location.pathname.startsWith("/settings")
  );

  const handleSettingsClick = () => {
    if (app?.setActiveTab) {
      app.setActiveTab("settings");
    }
    navigate("/workspace/settings");
  };

  const checkPendingRequests = useCallback(async () => {
    if (!currentOrganization?.id || isCustomerView) {
      setPendingJoinCount(0);
      return;
    }
    try {
      const requests = await customerJoinService.getOrgJoinRequests(
        currentOrganization.id,
        "pending"
      );
      setPendingJoinCount(requests.length);
    } catch {
      // 권한 미달(직원 등) 또는 네트워크 에러 시 무음 처리
      setPendingJoinCount(0);
    }
  }, [currentOrganization?.id, isCustomerView]);

  useEffect(() => {
    void checkPendingRequests();
    const handleFocus = () => void checkPendingRequests();
    window.addEventListener("focus", handleFocus);
    const interval = setInterval(checkPendingRequests, 60000); // 1분 주기 갱신
    return () => {
      window.removeEventListener("focus", handleFocus);
      clearInterval(interval);
    };
  }, [checkPendingRequests]);

  useEffect(() => {
    if (!isJoinModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsJoinModalOpen(false);
        void checkPendingRequests();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isJoinModalOpen, checkPendingRequests]);

  const handleToggleMode = () => {
    if (isCustomerView) {
      exitCustomerPortal();
      navigate("/workspace");
    } else {
      enterCustomerPortal();
      navigate("/customer/pass");
    }
  };

  const handleBellClick = () => {
    if (isCustomerView) {
      setIsNotificationOpen(true);
    } else {
      setIsJoinModalOpen(true);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 w-full max-w-full min-w-0 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 sm:px-6 backdrop-blur-sm overflow-x-clip">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          {!isCustomerView && currentOrganization && (
            <button
              type="button"
              onClick={() => requestMobileSidebarToggle()}
              className="lg:hidden flex min-h-[44px] min-w-[44px] -ml-1.5 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0 cursor-pointer"
              aria-label="전체 메뉴 열기"
              title="전체 메뉴 열기"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <Link to="/" className="flex items-center gap-2 hover:opacity-90 transition-opacity shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 font-bold text-white shadow-2xs">
              M
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900 hidden xs:inline sm:inline">
              MOA <span className="text-[11px] font-medium text-slate-500 bg-slate-100 border border-slate-200/70 px-1.5 py-0.5 rounded">v2</span>
            </span>
          </Link>
          {currentOrganization && (
            <div ref={orgSwitcherRef} className="relative flex items-center gap-2 border-l border-slate-200 pl-2 sm:pl-3 min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 border border-slate-200/80 px-2 py-1 text-xs font-medium text-slate-700 min-w-0 max-w-[40vw] sm:max-w-xs truncate">
                <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" strokeWidth={1.5} />
                <span className="truncate min-w-0">{currentOrganization.name}</span>
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium border border-slate-200/80 bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                <span>{badgeEmoji}</span>
                <span>{preset?.name || getIndustryLabel(currentOrganization.industry_type)}</span>
              </span>
              <button
                type="button"
                onClick={() => setIsOrgSwitcherOpen((prev) => !prev)}
                className="inline-flex min-h-[44px] min-w-[44px] lg:min-h-[32px] lg:min-w-0 items-center justify-center gap-1 text-xs text-slate-500 hover:text-slate-800 font-medium hover:underline shrink-0 px-1.5 py-0.5 rounded cursor-pointer"
                title="사업장 변경 (In-Place)"
              >
                변경
              </button>

              {/* In-Place 사업장 전환 드롭다운 메뉴 (Zero-Reload) */}
              {isOrgSwitcherOpen && (
                <div className="absolute top-full left-0 sm:left-3 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-xl bg-white p-2 shadow-xl border border-slate-200/90 z-50 animate-in fade-in-50 zoom-in-95 duration-100">
                  <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">소속 사업장 전환</span>
                    <span className="text-[10px] text-slate-600 font-medium bg-slate-100 px-1.5 py-0.5 rounded">
                      {organizations.length}개 운영 중
                    </span>
                  </div>
                  <div className="max-h-60 overflow-y-auto py-1 divide-y divide-slate-50">
                    {organizations.map((org) => {
                      const isCurrent = org.organizationId === currentOrganization.id;
                      const orgPreset = getIndustryPreset(org.organization?.industry_type || "");
                      return (
                        <button
                          key={org.id}
                          type="button"
                          onClick={async () => {
                            if (!isCurrent) {
                              setIsOrgSwitcherOpen(false);
                              await selectOrganization(org.organizationId);
                              navigate("/workspace");
                            } else {
                              setIsOrgSwitcherOpen(false);
                            }
                          }}
                          className={cn(
                            "w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between transition-colors",
                            isCurrent
                              ? "bg-slate-100 text-slate-900 font-bold"
                              : "hover:bg-slate-50 text-slate-700"
                          )}
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate font-medium">{org.organization?.name || "사업장"}</p>
                            <p className="text-[10px] text-slate-500">
                              {orgPreset?.name || getIndustryLabel(org.organization?.industry_type)} ·{' '}
                              {({
                                owner: '대표',
                                admin: '관리자',
                                manager: '매니저',
                                staff: '직원',
                                instructor: '강사',
                                member: '직원',
                              } as Record<string, string>)[org.role] ?? org.role}
                            </p>
                          </div>
                          {isCurrent && (
                            <span className="h-2 w-2 rounded-full bg-slate-900 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="border-t border-slate-100 pt-1.5 mt-1 flex items-center justify-between px-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsOrgSwitcherOpen(false);
                        clearOrganization();
                      }}
                      className="text-[11px] text-slate-500 hover:text-slate-800 font-medium py-1"
                    >
                      전체 사업장 선택 화면으로 이동
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* 복합 권한(사업주+고객) 보유 시 모드 전환 토글 버튼 */}
          {canAccessCustomerPortal && (
            <button
              type="button"
              onClick={handleToggleMode}
              className="hidden lg:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 sm:px-3 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors shadow-xs shrink-0"
              title={isCustomerView ? "사업주 운영 모드로 전환" : "고객 이용권 모드로 전환"}
            >
              {isCustomerView ? (
                <>
                  <ArrowLeftRight className="h-3.5 w-3.5 text-slate-800 shrink-0" />
                  <span className="hidden sm:inline">사업주 모드로 전환</span>
                  <span className="sm:hidden">사업주</span>
                </>
              ) : (
                <>
                  <Ticket className="h-3.5 w-3.5 text-slate-800 shrink-0" />
                  <span className="hidden sm:inline">고객 모드로 전환</span>
                  <span className="sm:hidden">고객</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            aria-label="검색"
            className="flex min-h-12 min-w-12 items-center justify-center rounded-full text-slate-500 lg:hidden"
            onClick={() => requestCommandPalette()}
          >
            <Search className="h-5 w-5" />
          </button>

          {/* 알림 버튼 (대기 가입 신청 건수 배지 표시) */}
          <button
            type="button"
            onClick={handleBellClick}
            className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            title={isCustomerView ? "알림함" : "가입 승인 및 알림"}
            aria-label="알림"
          >
            <Bell className="h-5 w-5" />
            {pendingJoinCount > 0 && !isCustomerView && (
              <span
                className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-xs animate-in zoom-in-75 duration-150"
                title={`승인 대기 가입 신청 ${pendingJoinCount}건`}
              >
                {pendingJoinCount > 9 ? "9+" : pendingJoinCount}
              </span>
            )}
          </button>

          {/* 사업장 운영 설정 / 계정 / 로그아웃 — 데스크탑 전용 (모바일 수평 오버플로우 차단) */}
          {!isCustomerView && (
            <button
              type="button"
              onClick={handleSettingsClick}
              className={cn(
                "hidden lg:flex rounded-full p-2 transition-colors min-h-[44px] min-w-[44px] items-center justify-center cursor-pointer",
                isSettingsActive
                  ? "bg-slate-100 text-slate-900 font-bold shadow-2xs"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              )}
              title="사업장 설정"
              aria-label="설정"
            >
              <Settings className={cn("h-5 w-5", isSettingsActive && "text-slate-900")} />
            </button>
          )}

          <div className="hidden lg:flex items-center gap-2 border-l border-slate-200 pl-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600">
              <User className="h-4 w-4" />
            </div>
            <span className="hidden text-sm font-medium text-slate-700 xl:inline-block">
              {user?.name || user?.email || "사업자"}
            </span>
            <button
              type="button"
              onClick={() => logout()}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 min-h-[44px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              title="로그아웃"
              aria-label="로그아웃"
            >
              <LogOut className="h-4 w-4" />
              <span>로그아웃</span>
            </button>
          </div>
        </div>
      </header>

      {/* 사업주용 신규 가입 신청 승인 모달 */}
      {isJoinModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="신규 가입 신청 승인"
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setIsJoinModalOpen(false);
              void checkPendingRequests();
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsJoinModalOpen(false);
              void checkPendingRequests();
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
        >
          <div className="w-full max-w-2xl max-h-[85vh] bg-white rounded-xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                  <UserPlus className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">신규 가입 신청 승인</h2>
                  <p className="text-xs text-slate-500">
                    이용을 신청한 {getCustomerLabel(currentOrganization?.industry_type)} 목록을 검토하고 승인합니다
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsJoinModalOpen(false);
                  void checkPendingRequests();
                }}
                className="p-2 rounded-lg hover:bg-slate-200/60 text-slate-400 hover:text-slate-700 transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
                aria-label="닫기"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <CustomerJoinRequestsPanel
                title={`${getCustomerLabel(currentOrganization?.industry_type)} 가입 신청`}
                onUpdated={() => {
                  void checkPendingRequests();
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 고객용 알림함 드로어 */}
      <NotificationDrawer
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
      />
    </>
  );
};

export default Header;
