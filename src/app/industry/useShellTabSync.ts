import { useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';

export interface UseShellTabSyncOptions {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  canAccess: (tab: string) => boolean;
  defaultTab: string;
  resolveCanonicalTab?: (tab: string) => string | undefined;
}

/**
 * URL 경로(/workspace/:tab 등)와 전역 activeTab 상태를 양방향으로 안전하게 동기화하고
 * 접근 권한이 없는 탭 진입 시 기본 탭으로 리다이렉트합니다.
 */
export function useShellTabSync({
  activeTab,
  setActiveTab,
  canAccess,
  defaultTab,
  resolveCanonicalTab,
}: UseShellTabSyncOptions) {
  const { tab: urlTab } = useParams<{ tab?: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let candidateTab = urlTab;
    if (!candidateTab) {
      const parts = location.pathname.replace(/^\//, '').split('/');
      if (parts[0] === 'workspace' && parts[1]) {
        candidateTab = parts[1];
      } else if (parts[0] && parts[0] !== 'workspace') {
        candidateTab = parts[0];
      }
    }
    if (!candidateTab) return;

    const canonicalTab = resolveCanonicalTab?.(candidateTab) || candidateTab;
    if (!canAccess(canonicalTab)) {
      const fallback = canAccess(defaultTab) ? defaultTab : 'dashboard';
      if (activeTab !== fallback) setActiveTab(fallback);
      if (location.pathname.startsWith('/workspace')) {
        navigate(`/workspace/${fallback}${location.search}`, { replace: true });
      }
      return;
    }

    if (canonicalTab !== candidateTab) {
      navigate(`/workspace/${canonicalTab}${location.search}`, { replace: true });
      if (activeTab !== canonicalTab) setActiveTab(canonicalTab);
    } else if (activeTab !== candidateTab) {
      setActiveTab(candidateTab);
    }
  }, [
    urlTab,
    location.pathname,
    location.search,
    activeTab,
    setActiveTab,
    navigate,
    resolveCanonicalTab,
    canAccess,
    defaultTab,
  ]);
}
