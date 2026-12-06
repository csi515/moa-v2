import React from 'react';
import {
  Target,
  ChevronRight,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Send,
  Plus,
} from 'lucide-react';
import {
  calculateWeightedObjectiveProgress,
  type MboStatus,
  type MboLevel,
} from '../domain/mboEngine';
import { Button, StatusBadge, type StatusBadgeTone } from '@/shared/components/ui';

const MBO_STATUS_UI: Record<MboStatus, { label: string; tone: StatusBadgeTone }> = {
  draft: { label: '작성 중', tone: 'neutral' },
  submitted: { label: '승인 요청', tone: 'warning' },
  approved: { label: '승인 완료', tone: 'info' },
  rejected: { label: '반려됨', tone: 'danger' },
  in_progress: { label: '실행 중', tone: 'success' },
  completed: { label: '목표 달성', tone: 'neutral' },
  canceled: { label: '취소됨', tone: 'neutral' },
};

const MBO_LEVEL_UI: Record<MboLevel, { label: string; tone: StatusBadgeTone }> = {
  company: { label: '전사 목표', tone: 'brand' },
  department: { label: '부서 목표', tone: 'info' },
  individual: { label: '개인 KPI', tone: 'success' },
  project: { label: '프로젝트', tone: 'warning' },
};

export interface ObjectiveNode {
  id: string;
  parentId: string | null;
  level: MboLevel;
  departmentName: string;
  ownerName: string;
  title: string;
  description: string;
  successCriteria: string;
  status: MboStatus;
  startDate: string;
  targetDate: string;
  weight: number;
  progressRate: number;
  revision: number;
  isRevised?: boolean;
  revisionCount?: number;
  targetValue?: number | null;
  rejectionReason?: string;
}

interface MboObjectiveTreeViewerProps {
  objectives: ObjectiveNode[];
  selectedObjectiveId: string;
  onSelectObjective: (id: string) => void;
  onOpenCreateModal: () => void;
  onRequestApproval: (id: string) => void;
  onApprove: (id: string) => void;
  onOpenRejectModal: (id: string) => void;
  onOpenRevisionHistory?: (id: string) => void;
  onOpenRevise?: (id: string) => void;
}

export const MboObjectiveTreeViewer: React.FC<MboObjectiveTreeViewerProps> = ({
  objectives,
  selectedObjectiveId,
  onSelectObjective,
  onOpenCreateModal,
  onRequestApproval,
  onApprove,
  onOpenRejectModal,
  onOpenRevisionHistory,
  onOpenRevise,
}) => {
  // 전사 가중 진척률
  const overallProgress = calculateWeightedObjectiveProgress(
    objectives.map((o) => ({ weight: o.weight, progressRate: o.progressRate }))
  );

  const renderStatus = (status: MboStatus) => {
    const ui = MBO_STATUS_UI[status];
    if (!ui) return null;
    return (
      <StatusBadge status={ui.tone} size="sm">
        {ui.label}
      </StatusBadge>
    );
  };

  const renderLevel = (level: MboLevel) => {
    const ui = MBO_LEVEL_UI[level];
    return (
      <StatusBadge status={ui.tone} size="sm">
        {ui.label}
      </StatusBadge>
    );
  };

  return (
    <div className="space-y-6">
      {/* 전사 종합 요약 카드 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-slate-800" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">MBO 목표 달성 진척률</h2>
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-black text-slate-900">{overallProgress}%</span>
            <span className="text-xs text-slate-400 font-semibold">(전사 가중 평균)</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-48 bg-slate-100 rounded-full h-3 overflow-hidden">
            <div
              className="h-full rounded-full bg-slate-900 transition-all duration-300"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={onOpenCreateModal}
            leftIcon={<Plus className="w-3.5 h-3.5" />}
          >
            신규 목표 등록
          </Button>
        </div>
      </div>

      {/* 목표 계층 트리 카드 목록 */}
      <div className="space-y-3">
        {objectives.map((obj) => {
          const isSelected = obj.id === selectedObjectiveId;
          const isChild = obj.parentId !== null;

          return (
            <div
              key={obj.id}
              onClick={() => onSelectObjective(obj.id)}
              className={`rounded-2xl border transition-all cursor-pointer p-4.5 bg-white shadow-xs ${
                isSelected
                  ? 'border-slate-400 ring-2 ring-slate-900'
                  : 'border-slate-200 hover:border-slate-300'
              } ${isChild ? 'ml-6 sm:ml-10 border-l-4 border-l-slate-400' : ''}`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {renderLevel(obj.level)}
                  <span className="text-xs font-bold text-slate-500">{obj.departmentName}</span>
                  <span className="text-slate-300">·</span>
                  <span className="text-xs font-semibold text-slate-700">{obj.ownerName}</span>
                  <span className="text-[11px] font-bold text-slate-800 bg-slate-50/50 px-2 py-0.5 rounded-full">
                    가중치 {obj.weight}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {(obj.isRevised || (obj.revisionCount ?? obj.revision) > 1) && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      className="min-h-12 rounded-full bg-amber-50 text-amber-800 hover:bg-amber-100"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenRevisionHistory?.(obj.id);
                      }}
                    >
                      ⚠️ {(obj.revisionCount ?? obj.revision)}회 수정됨
                    </Button>
                  )}
                  {renderStatus(obj.status)}
                  <span className="text-[10px] text-slate-400 font-mono">v{obj.revision}</span>
                </div>
              </div>

              <h3 className="text-sm font-extrabold text-slate-900 mb-1">{obj.title}</h3>
              <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">{obj.description}</p>

              {/* 핵심 성공 지표 (KPI) */}
              <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-semibold truncate mr-2">
                  <span className="font-bold text-slate-700">핵심 성공 기준:</span> {obj.successCriteria}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-slate-900">{obj.progressRate}%</span>
                  <div className="w-16 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${obj.progressRate}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 반려 사유 표시 */}
              {obj.status === 'rejected' && obj.rejectionReason && (
                <div className="mt-2.5 p-2 rounded-xl bg-rose-50 border border-rose-100 text-xs text-rose-700 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>반려 사유: {obj.rejectionReason}</span>
                </div>
              )}

              {/* 워크플로 액션 버튼 */}
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-[11px] text-slate-400">
                  기한: {obj.startDate} ~ {obj.targetDate}
                </span>

                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  {obj.status !== 'completed' && obj.status !== 'canceled' && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => onOpenRevise?.(obj.id)}
                      className="min-h-12 bg-amber-50 text-amber-800 hover:bg-amber-100"
                    >
                      월별 점검·수정
                    </Button>
                  )}
                  {obj.status === 'draft' && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => onRequestApproval(obj.id)}
                      leftIcon={<Send className="w-3 h-3" />}
                      className="bg-blue-50 text-blue-700 hover:bg-blue-100"
                    >
                      승인 요청
                    </Button>
                  )}

                  {obj.status === 'submitted' && (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onApprove(obj.id)}
                        leftIcon={<CheckCircle2 className="w-3 h-3" />}
                        className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      >
                        승인
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => onOpenRejectModal(obj.id)}
                      >
                        반려
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
