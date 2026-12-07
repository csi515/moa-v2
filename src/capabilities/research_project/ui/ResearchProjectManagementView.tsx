import React, { useMemo, useState } from 'react';
import { useGetIdentity } from '@refinedev/core';
import { FolderKanban, Plus } from 'lucide-react';
import {
  RESEARCH_KANBAN_COLUMNS,
  RESEARCH_STATUS_LABELS,
  buildMemberProjectLoad,
  getCoLeadNames,
  getCurrentGate,
  getLeadName,
  type ResearchMember,
  type ResearchProjectStatus,
} from '../domain/researchProjectEngine';
import { useResearchProjectWorkspace } from '../hooks/useResearchProjectWorkspace';
import { ResearchProjectDetailPanel } from './ResearchProjectDetailPanel';
import { showToast } from '@/shared/feedback/uiFeedback';
import { PageListSkeleton, Button, Input, Modal } from '@/shared/components/ui';

type Identity = { id?: string; name?: string };

const STATUS_FILTERS: Array<ResearchProjectStatus | 'all'> = [
  'all',
  'active',
  'gate_review',
  'completed',
  'draft',
];

type ViewMode = 'list' | 'kanban';

function formatKrw(value: number): string {
  return new Intl.NumberFormat('ko-KR', {
    style: 'currency',
    currency: 'KRW',
    maximumFractionDigits: 0,
  }).format(value);
}

export const ResearchProjectManagementView: React.FC = () => {
  const ws = useResearchProjectWorkspace();
  const { data: identity } = useGetIdentity<Identity>();
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [startDate, setStartDate] = useState('2026-04-01');
  const [endDate, setEndDate] = useState('2026-12-31');
  const [budgetPlanned, setBudgetPlanned] = useState(30_000_000);
  const [leadName, setLeadName] = useState('');
  const [coLeadName, setCoLeadName] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    const members: ResearchMember[] = [
      { memberId: `lead-${Date.now()}`, memberName: leadName, role: 'lead' },
    ];
    if (coLeadName.trim()) {
      members.push({
        memberId: `co-${Date.now()}`,
        memberName: coLeadName.trim(),
        role: 'co_lead',
      });
    }
    setSaving(true);
    const result = await ws.createResearchProjectPersisted({
      title,
      summary,
      startDate,
      endDate,
      budgetPlanned: Number(budgetPlanned) || 0,
      members,
    });
    setSaving(false);
    if (!result.ok) {
      setFormError(result.ok === false ? result.error : '생성 실패');
      return;
    }
    setCreateOpen(false);
    setTitle('');
    setSummary('');
    setLeadName('');
    setCoLeadName('');
    setFormError('');
    showToast('연구과제가 등록되었습니다.', 'success');
  };

  const workload = useMemo(
    () => buildMemberProjectLoad(ws.projects ?? []),
    [ws.projects]
  );
  const maxLoad = Math.max(1, ...workload.map((w) => w.projectCount));

  if (ws.isLoading) {
    return (
      <div className="mx-auto max-w-7xl p-4 sm:p-6">
        <PageListSkeleton rows={5} message="연구과제 로딩" />
      </div>
    );
  }

  if (!ws.orgId) {
    return (
      <div className="p-8 text-center text-slate-500">
        사업장을 선택한 후 연구과제를 관리할 수 있습니다.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-900">
            <FolderKanban className="h-5 w-5 text-slate-800" />
            연구과제 관리
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            칸반(기획→개발→시험→완료) · 참여 부하 · 게이트 결재 연동
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5">
            <Button
              type="button"
              size="sm"
              variant={viewMode === 'kanban' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('kanban')}
            >
              칸반
            </Button>
            <Button
              type="button"
              size="sm"
              variant={viewMode === 'list' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('list')}
            >
              목록
            </Button>
          </div>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-4 w-4 mr-1" />
            과제 등록
          </Button>
        </div>
      </div>

      {workload.length > 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-800">연구원 참여 부하 (과제 수)</h2>
          <ul className="mt-3 space-y-2">
            {workload.slice(0, 8).map((row) => (
              <li key={row.memberName} className="flex items-center gap-3 text-sm">
                <span className="w-24 shrink-0 truncate text-slate-700">{row.memberName}</span>
                <div className="h-2 flex-1 rounded-full bg-slate-100">
                  <div
                    className="h-2 rounded-full bg-slate-900"
                    style={{ width: `${(row.projectCount / maxLoad) * 100}%` }}
                  />
                </div>
                <span className="w-8 text-right text-slate-600">{row.projectCount}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <Button
            key={s}
            type="button"
            size="sm"
            variant={ws.filter === s ? 'primary' : 'outline'}
            onClick={() => ws.setFilter(s)}
            className="rounded-full"
          >
            {s === 'all' ? '전체' : RESEARCH_STATUS_LABELS[s]}
          </Button>
        ))}
      </div>

      {viewMode === 'kanban' ? (
        <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-4">
          {RESEARCH_KANBAN_COLUMNS.map((col) => {
            const cards = (ws.projects ?? []).filter((p) => col.statuses.includes(p.status));
            return (
              <div key={col.id} className="min-w-[12rem] rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
                  {col.label} ({cards.length})
                </p>
                <div className="space-y-2">
                  {cards.map((p) => (
                    <Button
                      key={p.id}
                      type="button"
                      size="sm"
                      variant={ws.selectedId === p.id ? 'secondary' : 'outline'}
                      onClick={() => ws.setSelectedId(p.id)}
                      className="w-full h-auto p-3 text-left justify-start flex-col items-start"
                    >
                      <p className="font-medium text-slate-900">{p.title}</p>
                      <p className="mt-1 text-xs font-normal text-slate-500">
                        {getLeadName(p)} · {p.progressRate}%
                      </p>
                    </Button>
                  ))}
                  {cards.length === 0 ? (
                    <p className="text-xs text-slate-400">없음</p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className={`space-y-2 ${viewMode === 'kanban' ? 'hidden lg:block' : ''}`}>
          {ws.filteredProjects.map((p) => {
            const gate = getCurrentGate(p.gates);
            return (
              <Button
                key={p.id}
                type="button"
                size="md"
                variant={ws.selectedId === p.id ? 'secondary' : 'outline'}
                onClick={() => ws.setSelectedId(p.id)}
                className="w-full h-auto rounded-xl p-4 text-left justify-start block"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-900">{p.title}</div>
                    <div className="mt-1 text-xs text-slate-500">
                      {getLeadName(p)}
                      {getCoLeadNames(p).length > 0 ? ` · 부담당 ${getCoLeadNames(p).join(', ')}` : ''}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
                    {RESEARCH_STATUS_LABELS[p.status]}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                  <span>{p.startDate} ~ {p.endDate}</span>
                  <span>{formatKrw(p.budget.planned)}</span>
                  <span>
                    {gate ? `${gate.gateOrder}차 (${gate.status})` : '게이트 완료'} · {p.progressRate}%
                  </span>
                </div>
              </Button>
            );
          })}
          {ws.filteredProjects.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
              등록된 연구과제가 없습니다. 과제 등록으로 추가하세요.
            </div>
          )}
        </div>

        {ws.selected ? (
          <ResearchProjectDetailPanel
            project={ws.selected}
            hasApprovalWorkflow={ws.hasApprovalWorkflow}
            onSpend={(amount) => ws.recordSpendPersisted(ws.selected!, amount)}
            onDirectGateDecision={(gateOrder, status, note) =>
              ws.directGateDecision(ws.selected!, gateOrder, status, note, '연구소장')
            }
            onSubmitGateApproval={(gateId, note, reviewer, approver) =>
              ws.submitGateToApproval(
                ws.selected!,
                gateId,
                note,
                identity?.name?.trim() || getLeadName(ws.selected!),
                identity?.id ?? '',
                reviewer,
                approver
              )
            }
            onDeliverableStatus={ws.updateDeliverableStatusPersisted}
            onAddDeliverable={(title, dueDate, evidenceUrl) =>
              ws.addDeliverablePersisted(ws.selected!.id, title, dueDate, evidenceUrl)
            }
          />
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
            과제를 선택하세요.
          </div>
        )}
      </div>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="연구과제 등록"
        maxWidth="lg"
      >
        <div className="space-y-3">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="과제명"
          />
          <textarea
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="과제 요약"
            className="min-h-[72px] w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <Input
            type="number"
            min={0}
            value={budgetPlanned}
            onChange={(e) => setBudgetPlanned(Number(e.target.value))}
            placeholder="계획 예산(원)"
          />
          <Input
            value={leadName}
            onChange={(e) => setLeadName(e.target.value)}
            placeholder="연구 담당자 (필수)"
          />
          <Input
            value={coLeadName}
            onChange={(e) => setCoLeadName(e.target.value)}
            placeholder="부담당자 (선택)"
          />
          {formError && <p className="text-sm text-rose-600">{formError}</p>}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={() => setCreateOpen(false)}
          >
            취소
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={saving}
            onClick={() => void handleCreate()}
          >
            {saving ? '저장 중…' : '등록'}
          </Button>
        </div>
      </Modal>
    </div>
  );
};
