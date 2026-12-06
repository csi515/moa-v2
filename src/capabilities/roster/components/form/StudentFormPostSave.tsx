import React from 'react';
import { Calendar, CheckCircle2, CreditCard } from 'lucide-react';
import type { Student } from '@/types/customer';
import { ROSTER_TIMETABLE_PLACE_BUTTON } from './rosterFormCopy';
import { Button } from '@/shared/components/ui/Button';
import { formatCurrency } from '@/utils/formatters';

interface Props {
  student: Student;
  /** 시간표 배치 버튼. 피아노 업종에서만 true. */
  showTimetablePlacement: boolean;
  hint: string;
  hasAutoInvoice?: boolean;
  onOpenDetail: () => void;
  onPlaceTimetable: () => void;
  onOpenAttendance: () => void;
  onOpenTuition: () => void;
  onPayNow?: () => void;
  onDismiss: () => void;
}

/** 등록 직후 다음 작업 안내 및 원스톱 수납/시간표 연동 */
export const StudentFormPostSave: React.FC<Props> = ({
  student,
  showTimetablePlacement,
  hint,
  hasAutoInvoice = false,
  onOpenDetail,
  onPlaceTimetable,
  onOpenAttendance,
  onOpenTuition,
  onPayNow,
  onDismiss,
}) => {
  const hasClassesAssigned = Array.isArray(student.classIds) && student.classIds.length > 0;

  return (
    <div className="mx-6 mt-4 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-3">
      <div>
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <p className="text-sm font-bold text-emerald-900">{student.name} 등록 완료</p>
        </div>
        <div className="space-y-1 mt-1 text-[11px] text-emerald-800/80">
          <p>
            {hasClassesAssigned
              ? `수업 시간표(${student.classIds.length}개 반) 배정이 함께 완료되었습니다.`
              : hint}
          </p>
          {hasAutoInvoice && (
            <p className="font-semibold text-slate-900 flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5 text-slate-800" />
              첫 달 수강료({formatCurrency(Number(student.tuitionFee || 0))}) 청구서가 바로 발행되었습니다.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {/* 원클릭 첫 달 수강료 즉시 수납 버튼 */}
        {hasAutoInvoice && onPayNow && (
          <Button
            type="button"
            size="sm"
            onClick={onPayNow}
            leftIcon={<CreditCard className="w-4 h-4" />}
            className="min-h-[44px] font-black ring-2 ring-slate-400"
          >
            첫 달 수강료 지금 수납하기
          </Button>
        )}

        {showTimetablePlacement && (
          <Button
            type="button"
            variant={hasClassesAssigned || hasAutoInvoice ? 'outline' : 'primary'}
            size="sm"
            onClick={onPlaceTimetable}
            leftIcon={<Calendar className="w-3.5 h-3.5" />}
            className="min-h-[44px]"
          >
            {hasClassesAssigned ? '시간표 확인하기' : ROSTER_TIMETABLE_PLACE_BUTTON}
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenDetail}
          className="min-h-[44px] border-emerald-200 text-emerald-800 hover:bg-emerald-50"
        >
          상세 정보 보기
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenAttendance}
          className="min-h-[44px] border-emerald-200 text-emerald-800 hover:bg-emerald-50"
        >
          출결 화면
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenTuition}
          className="min-h-[44px] border-emerald-200 text-emerald-800 hover:bg-emerald-50"
        >
          수납 관리
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDismiss}
          className="min-h-[44px]"
        >
          닫기
        </Button>
      </div>
    </div>
  );
};
