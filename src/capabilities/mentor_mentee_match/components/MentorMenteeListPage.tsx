import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { GraduationCap, Plus } from 'lucide-react';
import {
  type MentoringPair,
  calculateCompletionRate,
  isEligibleForReward,
} from '../domain/mentorMenteeEngine';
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
  type StatusBadgeTone,
} from '@/shared/components/ui';

const PAIR_STATUS_UI: Record<MentoringPair['status'], { label: string; tone: StatusBadgeTone }> = {
  active: { label: '진행 중', tone: 'info' },
  completed: { label: '수료 완료', tone: 'success' },
  paused: { label: '일시 중지', tone: 'warning' },
};

export const MentorMenteeListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mentorName, setMentorName] = useState('');
  const [menteeName, setMenteeName] = useState('');
  const [topic, setTopic] = useState('');
  const [targetSessions, setTargetSessions] = useState(8);

  const { query } = useList<MentoringPair>({
    resource: 'mentoring_pairs',
    sorters: [{ field: 'mentorName', order: 'asc' }],
    pagination: { pageSize: 30 },
  });

  const items = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createPair } = useCreate();
  const { mutate: updatePair } = useUpdate();

  const resetForm = () => {
    setMentorName('');
    setMenteeName('');
    setTopic('');
    setTargetSessions(8);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mentorName.trim() || !menteeName.trim() || !topic.trim()) {
      showToast('멘토, 멘티 이름과 멘토링 주제를 입력해주세요.', 'error');
      return;
    }

    createPair(
      {
        resource: 'mentoring_pairs',
        values: {
          mentorName,
          menteeName,
          topic,
          targetSessions: Number(targetSessions),
          completedSessions: 0,
          menteeRating: 5.0,
          status: 'active',
        },
      },
      {
        onSuccess: () => {
          showToast('새로운 멘토-멘티 매칭이 생성되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '멘토링 등록 실패');
        },
      }
    );
  };

  const handleAddSession = (pair: MentoringPair) => {
    const nextCompleted = Math.min(pair.targetSessions, pair.completedSessions + 1);
    const nextStatus = nextCompleted >= pair.targetSessions ? 'completed' : 'active';

    updatePair(
      {
        resource: 'mentoring_pairs',
        id: pair.id,
        values: {
          ...pair,
          completedSessions: nextCompleted,
          status: nextStatus,
        },
      },
      {
        onSuccess: () => {
          showToast(`[${pair.mentorName} - ${pair.menteeName}] 세션이 기록되었습니다.`, 'success');
          refetch();
        },
      }
    );
  };

  const renderStatusBadge = (status: MentoringPair['status']) => {
    const meta = PAIR_STATUS_UI[status];
    return (
      <StatusBadge status={meta.tone} dot size="sm">
        {meta.label}
      </StatusBadge>
    );
  };

  const renderProgress = (pair: MentoringPair) => {
    const completionRate = calculateCompletionRate(pair);
    return (
      <div className="space-y-1">
        <div className="text-xs text-slate-600 tabular-nums">
          {pair.completedSessions} / {pair.targetSessions}회 ({completionRate}%)
        </div>
        <div className="h-1.5 w-24 max-w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-slate-900 transition-all"
            style={{ width: `${completionRate}%` }}
          />
        </div>
      </div>
    );
  };

  const renderActions = (pair: MentoringPair) =>
    pair.status === 'active' ? (
      <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => handleAddSession(pair)}>
        + 세션 1회 완료
      </Button>
    ) : null;

  const columns: ResponsiveColumn<MentoringPair>[] = [
    {
      key: 'mentorName',
      header: '멘토 / 멘티',
      render: (pair) => (
        <span className="font-semibold text-slate-800">
          {pair.mentorName} → {pair.menteeName}
        </span>
      ),
    },
    { key: 'topic', header: '멘토링 주제', render: (pair) => <span className="text-slate-700">{pair.topic}</span> },
    {
      key: 'completedSessions',
      header: '진행률',
      render: (pair) => renderProgress(pair),
    },
    {
      key: 'menteeRating',
      header: '만족도 평점',
      render: (pair) => (
        <span className="font-bold text-amber-600 tabular-nums">★ {pair.menteeRating.toFixed(1)}</span>
      ),
    },
    {
      key: 'status',
      header: '상태',
      render: (pair) => renderStatusBadge(pair.status),
    },
    {
      key: 'reward',
      header: '우수 장학 자격',
      render: (pair) => {
        const eligible = isEligibleForReward(pair, pair.targetSessions, 4.5);
        return eligible ? (
          <StatusBadge status="success" size="sm">
            장학 포인트 대상
          </StatusBadge>
        ) : (
          <span className="text-xs text-slate-400">-</span>
        );
      },
    },
    {
      key: 'actions',
      header: '세션 기록',
      align: 'right',
      render: (pair) => renderActions(pair),
    },
  ];

  const renderMobileCard = (pair: MentoringPair) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">
            {pair.mentorName} → {pair.menteeName}
          </p>
          <p className="text-sm text-slate-600 mt-0.5">{pair.topic}</p>
          <p className="text-xs text-amber-600 font-bold mt-1">★ {pair.menteeRating.toFixed(1)}</p>
        </div>
        {renderStatusBadge(pair.status)}
      </div>
      {renderProgress(pair)}
      {isEligibleForReward(pair, pair.targetSessions, 4.5) && (
        <StatusBadge status="success" size="sm">
          장학 포인트 대상
        </StatusBadge>
      )}
      <div className="pt-2 border-t border-slate-100">{renderActions(pair)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<GraduationCap className="w-5 h-5" aria-hidden />}
        title="회원 선후배 멘토링 매칭 및 활동 평가 대장"
        description="선배와 신규 멘티 간 1:1 멘토링 진행률, 세션 출석, 피드백 평점 및 우수 멘토 장학 혜택 자격을 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            멘토링 매칭 등록
          </Button>
        }
      />

      <StandardListView<MentoringPair>
        data={items}
        columns={columns}
        keyExtractor={(pair) => pair.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '멘토·멘티·주제 검색',
          searchFields: ['mentorName', 'menteeName', 'topic'],
        }}
        emptyState={{
          title: '등록된 멘토링 매칭 내역이 없습니다',
          description: '멘토와 멘티를 매칭하여 세션 진행률과 장학 자격을 추적할 수 있습니다.',
          actionLabel: '멘토링 매칭 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="멘토링 매칭 등록"
        description="멘토·멘티 정보와 목표 세션 수를 입력합니다."
        onSubmit={handleRegister}
        submitLabel="매칭 등록"
        maxWidth="lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="멘토 (선배)" htmlFor="mentor-name" required>
            <Input
              id="mentor-name"
              type="text"
              value={mentorName}
              onChange={(e) => setMentorName(e.target.value)}
              placeholder="예: 김선배"
              required
            />
          </FormField>
          <FormField label="멘티 (후배)" htmlFor="mentee-name" required>
            <Input
              id="mentee-name"
              type="text"
              value={menteeName}
              onChange={(e) => setMenteeName(e.target.value)}
              placeholder="예: 이신입"
              required
            />
          </FormField>
        </div>
        <FormField label="멘토링 주제" htmlFor="mentoring-topic" required>
          <Input
            id="mentoring-topic"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="예: 체르니 30번 테크닉 코칭"
            required
          />
        </FormField>
        <FormField label="목표 세션 수 (회)" htmlFor="target-sessions" required>
          <Input
            id="target-sessions"
            type="number"
            min={1}
            value={targetSessions}
            onChange={(e) => setTargetSessions(Number(e.target.value))}
            className="tabular-nums"
            required
          />
        </FormField>
      </FormModal>
    </div>
  );
};