import React, { useState } from 'react';
import {
  User,
  Users,
  Clock,
  Plus,
  Calendar,
  X,
  History,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import {
  accrueAnnualLeaveHours,
  LEAVE_TYPE_LABELS,
  type StaffLeaveBalance,
  type StaffLeaveRequest,
} from '../domain/leaveManagementEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  Button,
  Input,
  Modal,
  StandardDataTable,
  StatusBadge,
} from '@/shared/components/ui';

interface LeaveManagementLedgerViewProps {
  balances: StaffLeaveBalance[];
  requests: StaffLeaveRequest[];
  onBalanceUpdate: (updatedBalance: StaffLeaveBalance) => void;
  onOpenRequestModal?: (balance: StaffLeaveBalance) => void;
}

export const LeaveManagementLedgerView: React.FC<LeaveManagementLedgerViewProps> = ({
  balances,
  requests,
  onBalanceUpdate,
  onOpenRequestModal,
}) => {
  const [selectedStaffForTimeline, setSelectedStaffForTimeline] = useState<StaffLeaveBalance | null>(null);
  const [grantModalStaff, setGrantModalStaff] = useState<StaffLeaveBalance | null>(null);
  const [hoursToGrant, setHoursToGrant] = useState<number>(8); // 기본 8시간 부여

  // 선택 직원의 승인 완료된 휴가 타임라인 내역
  const staffTimeline = selectedStaffForTimeline
    ? requests.filter(
        (r) => r.staffId === selectedStaffForTimeline.staffId && r.status === 'approved'
      )
    : [];

  const handleGrantHours = (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantModalStaff || hoursToGrant <= 0) return;

    const updated = accrueAnnualLeaveHours(grantModalStaff, hoursToGrant);
    onBalanceUpdate(updated);

    showToast(
      `[${grantModalStaff.staffName}] 직원에게 ${hoursToGrant}시간의 연차가 성공적으로 부여되었습니다.`,
      'success',
      '연차 시간 부여 완료'
    );
    setGrantModalStaff(null);
  };

  return (
    <div className="space-y-6">
      {/* 상단 통계 카드 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>총 등록 임직원</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {balances.length}명
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>전사 총 휴가 사용 시간</span>
            <Clock className="h-4 w-4 text-slate-700" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-800 dark:text-slate-500">
              {balances.reduce((acc, cur) => acc + cur.usedHours, 0)}시간
            </span>
            <span className="text-xs text-slate-400">
              / 총 {balances.reduce((acc, cur) => acc + cur.totalAccruedHours, 0)}시간 발생
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>전사 잔여 가용 시간</span>
            <Sparkles className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {balances.reduce((acc, cur) => acc + cur.remainingHours, 0)}시간
          </div>
        </div>
      </div>

      {/* 직원별 휴가 대장 테이블 */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              사내 시간제 휴가 관리 대장
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              직원 이름을 클릭하면 상세 일자별/시간별 사용 타임라인 팝업이 출력됩니다.
            </p>
          </div>
        </div>

        <StandardDataTable
          data={balances}
          keyExtractor={(staff) => staff.staffId}
          density="compact"
          columns={[
            {
              key: 'staffName',
              header: '직원명',
              render: (staff) => (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedStaffForTimeline(staff)}
                  leftIcon={<User className="h-3.5 w-3.5 text-slate-400" />}
                  className="font-bold text-slate-900 dark:text-white hover:underline px-0"
                >
                  {staff.staffName}
                </Button>
              ),
            },
            {
              key: 'department',
              header: '소속 부서 / 직급',
              render: (staff) => (
                <div className="text-slate-600 dark:text-slate-300">
                  <span>{staff.departmentName || '플랫폼팀'}</span>
                  <span className="text-slate-400 text-[11px] block">{staff.roleTitle || '담당'}</span>
                </div>
              ),
            },
            {
              key: 'totalAccruedHours',
              header: '총 발생 시간',
              render: (staff) => (
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {staff.totalAccruedHours}시간
                </span>
              ),
            },
            {
              key: 'usedHours',
              header: '사용 시간',
              render: (staff) => {
                const usagePercent =
                  staff.totalAccruedHours > 0
                    ? Math.round((staff.usedHours / staff.totalAccruedHours) * 100)
                    : 0;
                return (
                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                    {staff.usedHours}시간 ({usagePercent}%)
                  </span>
                );
              },
            },
            {
              key: 'remainingHours',
              header: '잔여 시간',
              render: (staff) => (
                <StatusBadge status="success" size="sm" pill>
                  {staff.remainingHours}시간 남음
                </StatusBadge>
              ),
            },
            {
              key: 'actions',
              header: '관리 액션',
              align: 'right',
              render: (staff) => (
                <div className="flex items-center justify-end gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedStaffForTimeline(staff)}
                    leftIcon={<History className="h-3 w-3" />}
                  >
                    타임라인
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setGrantModalStaff(staff)}
                    leftIcon={<Plus className="h-3 w-3" />}
                  >
                    연차 부여
                  </Button>
                  {onOpenRequestModal && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => onOpenRequestModal(staff)}
                    >
                      대리 신청
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* 일자별/시간별 상세 사용 타임라인 팝업 모달 */}
      <Modal
        isOpen={Boolean(selectedStaffForTimeline)}
        onClose={() => setSelectedStaffForTimeline(null)}
        title={selectedStaffForTimeline ? `[${selectedStaffForTimeline.staffName}] 휴가 사용 상세 타임라인` : ''}
        description={
          selectedStaffForTimeline
            ? `총 발생 ${selectedStaffForTimeline.totalAccruedHours}h | 사용 ${selectedStaffForTimeline.usedHours}h | 잔여 ${selectedStaffForTimeline.remainingHours}h`
            : undefined
        }
        intent="view"
        maxWidth="lg"
        footer={
          <div className="flex justify-end w-full">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setSelectedStaffForTimeline(null)}
            >
              닫기
            </Button>
          </div>
        }
      >
        {selectedStaffForTimeline && (
          <div className="space-y-4">

            <div className="max-h-72 overflow-y-auto space-y-3">
              {staffTimeline.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                      <Calendar className="h-3.5 w-3.5 text-slate-700" />
                      {item.requestDate}
                      {item.startTime && item.endTime && ` (${item.startTime} ~ ${item.endTime})`}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-800 dark:bg-slate-900 dark:text-slate-400">
                      -{item.deductionHours}시간 차감
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    <strong>구분:</strong> {LEAVE_TYPE_LABELS[item.leaveType]} | <strong>결재자:</strong> {item.approverName || '팀장'}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    <strong>사유:</strong> {item.reason}
                  </p>
                </div>
              ))}

              {staffTimeline.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400">
                  승인된 휴가 사용 이력이 없습니다.
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* 연차 시간 수동 부여 모달 */}
      <Modal
        isOpen={Boolean(grantModalStaff)}
        onClose={() => setGrantModalStaff(null)}
        title="연차 시간 부여 / 적립"
        intent="form"
        maxWidth="sm"
      >
        {grantModalStaff && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              [{grantModalStaff.staffName}] 직원에게 입사 연차 또는 포상 연차 시간을 추가 부여합니다.
            </p>

            <form onSubmit={handleGrantHours} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  부여할 시간 (단위: 시간) *
                </label>
                <Input
                  type="number"
                  inputSize="sm"
                  min={1}
                  max={160}
                  step={1}
                  value={hoursToGrant}
                  onChange={(e) => setHoursToGrant(Number(e.target.value))}
                  required
                />
              </div>

              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-900 dark:bg-slate-900 dark:text-slate-400">
                부여 후 총 발생 시간: <strong>{grantModalStaff.totalAccruedHours + hoursToGrant}시간</strong>
                <br />
                부여 후 잔여 시간: <strong>{grantModalStaff.remainingHours + hoursToGrant}시간</strong>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setGrantModalStaff(null)}
                >
                  취소
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                >
                  부여 완료
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};
