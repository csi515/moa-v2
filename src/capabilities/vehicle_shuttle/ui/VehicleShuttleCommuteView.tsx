import React, { useState, useEffect } from 'react';
import {
  Bus,
  Calendar,
  Smartphone,
  ShieldCheck,
  Plus,
} from 'lucide-react';
import { ShuttleRouteScheduleManagerView } from './ShuttleRouteScheduleManagerView';
import { DriverCommuteDashboardView } from './DriverCommuteDashboardView';
import { VehicleShuttleManagementView as StudentShuttleManagementView } from '../components/VehicleShuttleManagementView';
import {
  fetchCommuteRoutes,
  fetchCommuteRideRequests,
  INITIAL_COMMUTE_ROUTES,
  INITIAL_STAFF_RIDE_REQUESTS,
} from '../services/shuttleCommuteService';
import {
  type CommuteRoute,
  type StaffRideRequest,
} from '../domain/shuttleCommuteEngine';
import { Button } from '@/shared/components/ui';

export type CommuteTabMode = 'schedule_manager' | 'driver_dashboard' | 'student_shuttle';

export function VehicleShuttleCommuteView() {
  const [activeTab, setActiveTab] = useState<CommuteTabMode>('schedule_manager');
  const [routes, setRoutes] = useState<CommuteRoute[]>(INITIAL_COMMUTE_ROUTES);
  const [requests, setRequests] = useState<StaffRideRequest[]>(INITIAL_STAFF_RIDE_REQUESTS);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const [fetchedRoutes, fetchedRequests] = await Promise.all([
          fetchCommuteRoutes(),
          fetchCommuteRideRequests(),
        ]);
        if (fetchedRoutes && fetchedRoutes.length > 0) {
          setRoutes(fetchedRoutes);
        }
        if (fetchedRequests && fetchedRequests.length > 0) {
          setRequests(fetchedRequests);
        }
      } catch {
        // fallback to initial
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const handleRoutesUpdate = (updatedRoutes: CommuteRoute[]) => {
    setRoutes(updatedRoutes);
  };

  const handleRequestAdded = (newRequest: StaffRideRequest) => {
    setRequests((prev) => [newRequest, ...prev]);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* 최상단 모드 탭 네비게이션 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-2 sm:p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl w-full sm:w-auto gap-1">
          <Button
            type="button"
            variant={activeTab === 'schedule_manager' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('schedule_manager')}
            leftIcon={<Calendar className="w-4 h-4" />}
            className="flex-1 sm:flex-initial"
          >
            임직원 셔틀 스케줄러
          </Button>

          <Button
            type="button"
            variant={activeTab === 'driver_dashboard' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('driver_dashboard')}
            leftIcon={<Smartphone className="w-4 h-4" />}
            className="flex-1 sm:flex-initial"
          >
            기사용 모바일 운행표
          </Button>

          <Button
            type="button"
            variant={activeTab === 'student_shuttle' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('student_shuttle')}
            leftIcon={<ShieldCheck className="w-4 h-4" />}
            className="flex-1 sm:flex-initial"
          >
            안심 통학·통근 셔틀
          </Button>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400 px-3">
          <Bus className="w-4 h-4 text-blue-500" />
          <span>등록 노선 {routes.length}개</span>
        </div>
      </div>

      {/* 탭 본문 내용 */}
      {activeTab === 'schedule_manager' && (
        <ShuttleRouteScheduleManagerView
          routes={routes}
          requests={requests}
          onRoutesUpdate={handleRoutesUpdate}
          onRequestAdded={handleRequestAdded}
        />
      )}

      {activeTab === 'driver_dashboard' && (
        <div className="pt-2">
          {routes.length > 0 ? (
            <DriverCommuteDashboardView
              route={routes[0]}
              requests={requests}
            />
          ) : (
            <div className="text-center py-12 text-slate-400">등록된 셔틀 노선이 없습니다.</div>
          )}
        </div>
      )}

      {activeTab === 'student_shuttle' && (
        <div className="pt-2">
          <StudentShuttleManagementView />
        </div>
      )}
    </div>
  );
}
