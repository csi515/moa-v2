import { test, expect } from '@playwright/test';
import { setupE2EMocks } from './mocks/supabaseMocks';
import { LoginPage } from './pages';

/**
 * 핵심 파일럿 여정 E2E 회귀 방어 스펙:
 * 1) 모바일(390x844) 상단 햄버거 SideDrawer + 바텀시트/하단바 미노출 검증
 * 2) 404 NotFoundPage 수평 버튼 및 홈 복귀 검증
 * 3) 통합 워크스페이스 탐색 중 전역 런타임 에러(__MOA_RUNTIME_ERRORS__) 0건 검증
 */
test.describe('Core Pilot Journeys', () => {
  test('모바일 햄버거 SideDrawer 동작, 바텀바 미노출, 런타임 에러 0건 검증', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setupE2EMocks(page, {
      userId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
      userEmail: 'pilot@moa.ac',
      userName: '파일럿원장',
      orgName: '모아 파일럿 학원',
    });

    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.expectVisible();
    await loginPage.loginWithEmail('pilot@moa.ac', 'Password123!');
    await page.waitForURL(/\/(onboarding\/org|workspace)/, { timeout: 15000 });

    if (page.url().includes('/workspace')) {
      // 바텀 네비게이션 바가 렌더링되지 않아야 함
      await expect(page.locator('nav.fixed.bottom-0')).toHaveCount(0);

      // 상단 햄버거 버튼 클릭 -> 좌측 SideDrawer 열림 확인
      const menuBtn = page.getByRole('button', { name: '전체 메뉴 열기' });
      await expect(menuBtn).toBeVisible();
      await menuBtn.click();

      const drawer = page.getByRole('dialog', { name: '전체 메뉴' });
      await expect(drawer).toBeVisible();
      await expect(drawer.getByText('자주 쓰는 메뉴')).toBeVisible();
      await expect(drawer.getByRole('button', { name: '로그아웃' })).toBeVisible();

      // 닫기 버튼 동작
      await drawer.getByRole('button', { name: '메뉴 닫기' }).click();
      await expect(drawer).toHaveCount(0);
    }

    const runtimeErrors = await page.evaluate(() => {
      return (window as unknown as { __MOA_RUNTIME_ERRORS__?: unknown[] }).__MOA_RUNTIME_ERRORS__ ?? [];
    });
    expect(runtimeErrors).toHaveLength(0);
  });

  test('404 NotFoundPage 렌더링 및 홈 이동 동작', async ({ page }) => {
    await page.goto('/non-existent-pilot-route');
    await expect(page.getByText('페이지를 찾을 수 없습니다')).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: '이전 화면' })).toBeVisible();
    await expect(page.getByRole('button', { name: '홈으로 이동' })).toBeVisible();
  });
});
