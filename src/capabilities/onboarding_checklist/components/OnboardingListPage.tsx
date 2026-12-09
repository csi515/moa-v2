import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { UserCheck, Plus } from 'lucide-react';
import {
  calculateOnboardingProgress,
  validateOnboardingInput,
  type StaffOnboardingRecord,
  type OnboardingTask,
} from '../domain/onboardingEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  type ResponsiveColumn,
} from '@/shared/components/ui';
import { toBusinessDateString } from '@/shared/utils/localDate';

const DEFAULT_TASKS: OnboardingTask[] = [
  { id: 'task-1', title: '사규 및 근로계약서 확인/서명', category: 'ORIENTATION', is_completed: false },
  { id: 'task-2', title: '원내 시스템 및 POS 권한 등록/교육', category: 'SYSTEM_TRAINING', is_completed: false },
  { id: 'task-3', title: '시강 및 데모 레슨 평가', category: 'DEMO_TEACHING', is_completed: false },
  { id: 'task-4', title: '수습 3개월 다면 역량 평가', category: 'PROBATION_REVIEW', is_completed: false },
];

export const OnboardingListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [roleTitle, setRoleTitle] = useState('전임 강사');
  const [mentorName, setMentorName] = useState('');
  const [hireDate, setHireDate] = useState(toBusinessDateString());

  const { query } = useList<StaffOnboardingRecord>({
    resource: 'staff_onboardings',
    sorters: [{ field: 'hire_date', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const records = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createRecord } = useCreate();
  const { mutate: updateRecord } = useUpdate();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateOnboardingInput(staffName, roleTitle, mentorName);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    const end = new Date(hireDate);
    end.setMonth(end.getMonth() + 3);

    createRecord(
      {
        resource: 'staff_onboardings',
        values: {
          staff_name: staffName.trim(),
          role_title: roleTitle.trim(),
          mentor_name: mentorName.trim(),
          hire_date: hireDate,
          probation_end_date: toBusinessDateString(end),
          tasks: DEFAULT_TASKS,
          probation_result: 'IN_PROGRESS',
        },
      },
      {
        onSuccess: () => {
          showToast(`[${staffName}] 온보딩 트랙이 시작되었습니다.`, 'success');
          setIsModalOpen(false);
          setStaffName('');
          setMentorName('');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '온보딩 등록 실패');
        },
      }
    );
  };

  const handleToggleTask = (record: StaffOnboardingRecord, taskId: string) => {
    const nextTasks = record.tasks.map((t) =>
      t.id === taskId
        ? { ...t, is_completed: !t.is_completed, completed_at: new Date().toISOString() }
        : t
    );
    const prog = calculateOnboardingProgress(nextTasks);

    updateRecord(
      {
        resource: 'staff_onboardings',
        id: record.id,
        values: {
          tasks: nextTasks,
          probation_result: prog.percent === 100 ? 'PASSED' : 'IN_PROGRESS',
        },
      },
      {
        onSuccess: () => {
          showToast('과제 상태가 업데이트되었습니다.', 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '업데이트 실패');
        },
      }
    );
  };

  const renderProgress = (r: StaffOnboardingRecord) => {
    const prog = calculateOnboardingProgress(r.tasks);
    return (
      <div className="min-w-[120px]">
        <p className="text-xs text-slate-500 mb-1 font-semibold tabular-nums">
          {prog.percent}% ({prog.completed}/{prog.total})
        </p>
        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
          <div
            className="bg-sky-600 h-2 rounded-full transition-all"
            style={{ width: `${prog.percent}%` }}
            role="progressbar"
            aria-valuenow={prog.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          />
        </div>
      </div>
    );
  };

  const renderTaskList = (r: StaffOnboardingRecord) => (
    <ul className="space-y-1.5 max-w-md">
      {r.tasks.map((task) => (
        <li key={task.id}>
          <label className="flex items-start gap-2 text-xs cursor-pointer min-h-11 py-1">
            <input
              type="checkbox"
              checked={task.is_completed}
              onChange={() => handleToggleTask(r, task.id)}
              className="mt-0.5 rounded"
            />
            <span className={task.is_completed ? 'line-through text-slate-400' : 'text-slate-700 font-medium'}>
              {task.title}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );

  const columns: ResponsiveColumn<StaffOnboardingRecord>[] = [
    {
      key: 'staff_name',
      header: '입사자',
      render: (r) => (
        <div>
          <p className="font-semibold text-slate-900">{r.staff_name}</p>
          <p className="text-xs text-slate-500">
            {r.role_title} · 멘토 {r.mentor_name}
          </p>
        </div>
      ),
    },
    {
      key: 'hire_date',
      header: '입사일',
      render: (r) => <span className="text-slate-500 text-sm">{r.hire_date}</span>,
    },
    {
      key: 'progress',
      header: '진척도',
      render: (r) => renderProgress(r),
    },
    {
      key: 'probation_result',
      header: '수습',
      render: (r) => (
        <StatusBadge status={r.probation_result === 'PASSED' ? 'success' : 'info'} size="sm" dot>
          {r.probation_result === 'PASSED' ? '수습 통과' : '온보딩 진행중'}
        </StatusBadge>
      ),
    },
    {
      key: 'tasks',
      header: '체크리스트',
      render: (r) => renderTaskList(r),
    },
  ];

  const renderMobileCard = (r: StaffOnboardingRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{r.staff_name}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {r.role_title} · 멘토 {r.mentor_name}
          </p>
        </div>
        <StatusBadge status={r.probation_result === 'PASSED' ? 'success' : 'info'} size="sm" dot>
          {r.probation_result === 'PASSED' ? '수습 통과' : '진행중'}
        </StatusBadge>
      </div>
      {renderProgress(r)}
      {renderTaskList(r)}
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<UserCheck className="w-5 h-5" aria-hidden />}
        title="신규 강사·직원 입문 교육 및 수습 평가 대장"
        description="신규 입사자 단계별 온보딩 체크리스트, 전담 멘토 지정 및 3개월 수습 통과를 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 입사자 온보딩 등록
          </Button>
        }
      />

      <StandardListView<StaffOnboardingRecord>
        data={records}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '진행 중인 온보딩 직원이 없습니다',
          description: '신규 입사자를 등록해 체크리스트와 수습 평가를 시작하세요.',
          actionLabel: '신규 입사자 온보딩 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setStaffName('');
          setMentorName('');
        }}
        title="신규 직원 온보딩 등록"
        description="입사자·직무·멘토 정보를 입력합니다."
        onSubmit={handleCreate}
        submitLabel="온보딩 시작"
        maxWidth="md"
      >
        <FormField label="입사자 성명" htmlFor="onboard-staff" required>
          <Input
            id="onboard-staff"
            type="text"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            placeholder="예: 김신입"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="직무/직책" htmlFor="onboard-role" required>
            <Input
              id="onboard-role"
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="예: 피아노 전임강사"
              required
            />
          </FormField>
          <FormField label="전담 멘토/사수" htmlFor="onboard-mentor" required>
            <Input
              id="onboard-mentor"
              type="text"
              value={mentorName}
              onChange={(e) => setMentorName(e.target.value)}
              placeholder="예: 박팀장"
              required
            />
          </FormField>
        </div>
        <FormField label="입사일자" htmlFor="onboard-hire-date" required>
          <Input
            id="onboard-hire-date"
            type="date"
            value={hireDate}
            onChange={(e) => setHireDate(e.target.value)}
            required
          />
        </FormField>
      </FormModal>
    </div>
  );
};