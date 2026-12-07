import type { ReactNode } from 'react';
import { Building2, Lock } from 'lucide-react';
import { isOwnerOnlyFinanceTab } from '@/core/auth/permissions';
import { FinanceAccessDenied } from '@/capabilities/billing/finance/components/FinanceAccessDenied';
import { Button } from '@/shared/components/ui/Button';
import { getTabMetadata, TAB_REQUIRED_CAPABILITIES } from './genericIndustryTabs';

export interface GenericIndustryViewContentProps {
  activeTab: string;
  canAccess: (tab: string) => boolean;
  isCurrentTabAllowed: boolean;
  viewMap: Record<string, () => ReactNode>;
  onNavigateTab: (tab: string) => void;
}

/**
 * 현재 활성 탭의 접근 권한/기능 활성화 상태/뷰 맵 매핑을 판별해 본문 또는 안내 카드를 렌더링합니다.
 */
export function GenericIndustryViewContent({
  activeTab,
  canAccess,
  isCurrentTabAllowed,
  viewMap,
  onNavigateTab,
}: GenericIndustryViewContentProps): ReactNode {
  const tabMeta = getTabMetadata(activeTab);

  if (isOwnerOnlyFinanceTab(activeTab) && !canAccess(activeTab)) {
    return <FinanceAccessDenied />;
  }

  if (!isCurrentTabAllowed) {
    return (
      <div
        className="max-w-xl mx-auto mt-10 p-6 sm:p-8 text-center bg-white rounded-xl border border-slate-200 shadow-xs"
        data-testid="disabled-feature-notice"
      >
        <div className="w-12 h-12 mx-auto mb-3.5 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-700 rounded-full text-xs font-semibold mb-2">
          <span>미활성화 기능</span>
        </div>
        <h2 className="text-xl font-extrabold text-slate-800">
          {tabMeta?.label || '현재 업종에서는 제공되지 않는 기능입니다'}
        </h2>
        <p className="text-xs text-slate-500 mt-2 max-w-md mx-auto leading-relaxed">
          해당 기능이 활성화되지 않은 업종 프리셋입니다. 필요 시 워크스페이스 설정에서 기능을 추가하세요.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2.5">
          <Button variant="primary" size="sm" onClick={() => onNavigateTab('dashboard')}>
            대시보드로 돌아가기
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onNavigateTab('settings')}>
            워크스페이스 설정
          </Button>
        </div>
      </div>
    );
  }

  const viewRenderer = viewMap[activeTab];
  if (!viewRenderer) {
    if (TAB_REQUIRED_CAPABILITIES[activeTab]) {
      return (
        <div
          className="max-w-xl mx-auto mt-10 p-6 sm:p-8 text-center bg-white rounded-xl border border-slate-200 shadow-xs"
          data-testid="deferred-feature-notice"
        >
          <div className="w-12 h-12 mx-auto mb-3.5 rounded-2xl bg-slate-50 text-slate-800 flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-50/80 text-slate-700 rounded-full text-xs font-semibold mb-2">
            <span>Tier 3 · 화면 준비 중</span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-800">
            {tabMeta?.label || '화면 준비 중인 기능입니다'}
          </h2>
          <p className="text-xs text-slate-500 mt-2 max-w-md mx-auto leading-relaxed">
            {tabMeta?.description ? `${tabMeta.description} — ` : ''}
            해당 기능({activeTab})의 백엔드 도메인 엔진 및 설정 스키마가 정상 활성화되어 있습니다. 전용 화면은 다음 릴리스에서 제공될 예정입니다.
          </p>
          <div className="mt-6 flex items-center justify-center gap-2.5">
            <Button variant="primary" size="sm" onClick={() => onNavigateTab('dashboard')}>
              대시보드로 돌아가기
            </Button>
            <Button variant="secondary" size="sm" onClick={() => onNavigateTab('settings')}>
              워크스페이스 설정
            </Button>
          </div>
        </div>
      );
    }

    if (activeTab !== 'dashboard') {
      return (
        <div
          className="max-w-xl mx-auto mt-10 p-6 sm:p-8 text-center bg-white rounded-xl border border-slate-200 shadow-xs"
          data-testid="not-found-notice"
        >
          <div className="w-12 h-12 mx-auto mb-3.5 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 text-rose-700 rounded-full text-xs font-semibold mb-2">
            <span>미등록 경로</span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-800">페이지를 찾을 수 없습니다</h2>
          <p className="text-xs text-slate-500 mt-2 max-w-md mx-auto leading-relaxed">
            요청하신 경로({activeTab})는 존재하지 않거나 유효하지 않은 기능입니다.
          </p>
          <div className="mt-6 flex items-center justify-center gap-2.5">
            <Button variant="primary" size="sm" onClick={() => onNavigateTab('dashboard')}>
              대시보드로 돌아가기
            </Button>
          </div>
        </div>
      );
    }

    return viewMap.dashboard ? viewMap.dashboard() : null;
  }

  return viewRenderer();
}
