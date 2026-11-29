import { useMemo } from 'react';
import { StorageService } from '@/services/storage';
import { useStorageRefresh } from '@/hooks';
import type { ClassItem } from '@/types/classItem';
import type { Student } from '@/types/customer';
import type { TuitionInvoice } from '@/capabilities/billing/finance/billingLedgerTypes';

export interface DirectorTodayData {
  /** 스토리지 파생 */
  stats: ReturnType<typeof StorageService.getDashboardStats>;
  students: Student[];
  todayClasses: ClassItem[];
  unpaidInvoices: TuitionInvoice[];
  unpaidStudentCount: number;
  unpaidTotal: number;
  makeupPendingCount: number;
}

/** 원장 홈 — 스토리지 파생 데이터 */
export function useDirectorTodayDashboard(): DirectorTodayData {
  const refreshKey = useStorageRefresh();

  /** 스토리지 파생 — refreshKey당 1회 읽기 */
  const storage = useMemo(() => {
    void refreshKey;
    const stats = StorageService.getDashboardStats();
    const students = StorageService.getStudents();
    const unpaidInvoices = StorageService.getUnpaidInvoices().filter(
      (inv) => inv.unpaidAmount > 0
    );
    const unpaidStats = StorageService.getUnifiedUnpaidStats();
    const makeupPendingCount = StorageService.getMakeupItems().filter(
      (item) => item.status === 'pending'
    ).length;
    const todayClasses = [...(stats.todayClasses as ClassItem[])].sort((a, b) =>
      (a.startTime || '').localeCompare(b.startTime || '')
    );
    return {
      stats,
      students,
      unpaidInvoices,
      unpaidStudentCount: unpaidStats.studentCount ?? stats.unpaidStudentsCount,
      unpaidTotal: unpaidStats.grandTotal ?? stats.totalUnpaidThisMonth,
      makeupPendingCount,
      todayClasses,
    };
  }, [refreshKey]);

  return storage;
}
