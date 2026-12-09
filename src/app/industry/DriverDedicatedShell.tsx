import React from 'react';
import { Bus, LogOut } from 'lucide-react';
import { VehicleShuttleManagementView } from '@/capabilities/vehicle_shuttle';
import { useAuth } from '@/core/auth/AuthProvider';

/**
 * Driver Dedicated Fullscreen Shell
 *
 * driver 역할 로그인 시 좌측 사이드바 및 상단 헤더 없이
 * 안심통학 셔틀 운행(노선·탑승 체크·운행 상태) 화면만 렌더링한다.
 * (임직원 출퇴근 셔틀 탑승 신청 기능은 제거됨)
 */
export function DriverDedicatedShell() {
  const { signOut } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="px-4 py-3 bg-slate-900 text-white border-b border-slate-800 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold">
            <Bus className="w-4 h-4" />
          </div>
          <div className="text-xs font-bold">셔틀 기사 전용 모드</div>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
          title="로그아웃"
          aria-label="로그아웃"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      <main className="flex-1 p-4 overflow-y-auto">
        <VehicleShuttleManagementView />
      </main>
    </div>
  );
}
