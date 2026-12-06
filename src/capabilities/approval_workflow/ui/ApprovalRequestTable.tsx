import React from 'react';
import { canUserProcessStep } from '../domain/approvalEngine';
import { readRejectionHistory } from '../domain/approvalLine';
import {
  findPendingStepForRequest,
  isResearchGateApprovalEntity,
  type ApprovalRequestRow,
  type ApprovalStepRow,
} from '../services/approvalWorkflowService';
import { Button, StandardDataTable, StatusBadge } from '@/shared/components/ui';

type Props = {
  requests: ApprovalRequestRow[];
  steps: ApprovalStepRow[];
  userId: string;
  processingId: string | null;
  onApprove: (req: ApprovalRequestRow) => void;
  onReject: (req: ApprovalRequestRow, stepId: string) => void;
  onResubmit: (req: ApprovalRequestRow) => void;
};

export const ApprovalRequestTable: React.FC<Props> = ({
  requests,
  steps,
  userId,
  processingId,
  onApprove,
  onReject,
  onResubmit,
}) => {
  if (requests.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-400">등록된 전자결재 문서가 없습니다.</div>
    );
  }

  return (
    <StandardDataTable
      data={requests}
      keyExtractor={(req) => req.id}
      density="compact"
      columns={[
        {
          key: 'title',
          header: '기안 문서',
          render: (req) => {
            const history = readRejectionHistory(req.content ?? undefined);
            return (
              <div className="font-medium text-slate-900 text-xs">
                <div>{req.title}</div>
                {isResearchGateApprovalEntity(req.entity_type) ? (
                  <span className="mt-1 inline-block rounded bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    연구 게이트
                  </span>
                ) : null}
                {history[0] ? (
                  <p className="mt-1 text-[11px] text-rose-700">
                    최근 반려: {history[history.length - 1].reason}
                  </p>
                ) : null}
              </div>
            );
          },
        },
        {
          key: 'requester',
          header: '기안자',
          className: 'text-xs text-slate-600',
          render: (req) => req.requester_name || '직원',
        },
        {
          key: 'step',
          header: '단계',
          className: 'text-xs text-slate-600 tabular-nums',
          render: (req) => `${req.current_step_order} / ${req.total_steps}`,
        },
        {
          key: 'status',
          header: '상태',
          render: (req) => (
            <StatusBadge
              status={
                req.status === 'approved'
                  ? 'success'
                  : req.status === 'draft' || req.status === 'rejected'
                    ? 'danger'
                    : 'warning'
              }
              size="sm"
            >
              {req.status === 'approved' && '승인'}
              {req.status === 'rejected' && '반려'}
              {req.status === 'pending' && '심사 중'}
              {req.status === 'draft' && (req.rejection_reason ? '반려 초안' : '임시 저장')}
            </StatusBadge>
          ),
        },
        {
          key: 'actions',
          header: '작업',
          align: 'right',
          render: (req) => {
            const pending = findPendingStepForRequest(req, steps);
            const canAct =
              req.status === 'pending' &&
              pending &&
              canUserProcessStep(
                {
                  id: pending.id,
                  requestId: req.id,
                  stepOrder: pending.step_order as 1,
                  stepType: 'approval',
                  approverId: pending.approver_id ?? '',
                  approverName: pending.approver_name,
                  status: 'pending',
                },
                userId
              );
            const canResubmit =
              req.status === 'draft' &&
              Boolean(req.rejection_reason) &&
              (!req.requester_id || req.requester_id === userId);
            return (
              <div className="flex justify-end gap-1.5">
                {canAct && pending ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={processingId === req.id}
                      onClick={() => onApprove(req)}
                      className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                    >
                      승인
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={processingId === req.id}
                      onClick={() => onReject(req, pending.id)}
                      className="bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                    >
                      반려
                    </Button>
                  </>
                ) : null}
                {canResubmit ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => onResubmit(req)}
                  >
                    수정·재상신
                  </Button>
                ) : null}
              </div>
            );
          },
        },
      ]}
    />
  );
};
