import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { UsersRound, Plus } from 'lucide-react';
import {
  type StudyGroup,
  settleStudyGroup,
  calculateGroupTotalPenalty,
} from '../domain/studyGroupEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  Money,
  type ResponsiveColumn,
} from '@/shared/components/ui';

export const StudyGroupListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [subject, setSubject] = useState('');
  const [minRate, setMinRate] = useState(80);
  const [memberNamesInput, setMemberNamesInput] = useState('');
  const [depositAmount, setDepositAmount] = useState(50_000);

  const { query } = useList<StudyGroup>({
    resource: 'study_groups',
    pagination: { pageSize: 20 },
  });

  const items = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createGroup } = useCreate();
  const { mutate: updateGroup } = useUpdate();

  const resetForm = () => {
    setGroupName('');
    setSubject('');
    setMemberNamesInput('');
    setMinRate(80);
    setDepositAmount(50_000);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || !subject.trim()) {
      showToast('스터디 그룹명과 목표 과목을 입력해주세요.', 'error');
      return;
    }

    const memberNames = memberNamesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const members = memberNames.map((name, idx) => ({
      memberId: `m_${Date.now()}_${idx}`,
      memberName: name,
      depositAmount: Number(depositAmount),
      attendanceRate: 100,
      penaltyDeducted: 0,
      refundAmount: 0,
    }));

    createGroup(
      {
        resource: 'study_groups',
        values: {
          groupName,
          subject,
          minAttendanceRate: Number(minRate),
          members,
          status: 'active',
        },
      },
      {
        onSuccess: () => {
          showToast('자율 스터디 그룹이 개설되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '그룹 개설 실패');
        },
      }
    );
  };

  const handleSettle = (group: StudyGroup) => {
    const settled = settleStudyGroup(group);
    updateGroup(
      {
        resource: 'study_groups',
        id: group.id,
        values: settled,
      },
      {
        onSuccess: () => {
          showToast(`[${group.groupName}] 보증금 정산이 완료되었습니다.`, 'success');
          refetch();
        },
      }
    );
  };

  const renderMembersSummary = (group: StudyGroup) => (
    <ul className="space-y-1 text-xs text-slate-600 max-w-md">
      {group.members.map((m) => (
        <li key={m.memberId} className="flex flex-wrap gap-x-2 gap-y-0.5 justify-between">
          <span className="font-medium text-slate-800">{m.memberName}</span>
          <span>
            출석 {m.attendanceRate}% · 환급 <Money amount={m.refundAmount} format="won" />
            {m.penaltyDeducted > 0 && (
              <span className="text-rose-600 ml-1">
                (<Money amount={-m.penaltyDeducted} format="won" className="text-rose-600" />)
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );

  const renderActions = (group: StudyGroup) => {
    const totalPenalty = calculateGroupTotalPenalty(group);
    if (group.status === 'settled') {
      return (
        <StatusBadge status="success" size="sm">
          정산 완료 (페널티 <Money amount={totalPenalty} format="won" />)
        </StatusBadge>
      );
    }
    return (
      <Button type="button" variant="success" size="sm" className="min-h-11" onClick={() => handleSettle(group)}>
        보증금 정산 실행
      </Button>
    );
  };

  const columns: ResponsiveColumn<StudyGroup>[] = [
    {
      key: 'groupName',
      header: '그룹명',
      render: (g) => <span className="font-semibold text-slate-900">{g.groupName}</span>,
    },
    {
      key: 'subject',
      header: '과목 / 최소 출석',
      render: (g) => (
        <span className="text-sm text-slate-700">
          {g.subject} · 최소 {g.minAttendanceRate}%
        </span>
      ),
    },
    {
      key: 'members',
      header: '멤버 현황',
      render: (g) => renderMembersSummary(g),
    },
    {
      key: 'status',
      header: '상태',
      render: (g) => (
        <StatusBadge status={g.status === 'settled' ? 'success' : 'info'} dot size="sm">
          {g.status === 'settled' ? '정산 완료' : '진행 중'}
        </StatusBadge>
      ),
    },
    {
      key: 'actions',
      header: '정산',
      align: 'right',
      render: (g) => renderActions(g),
    },
  ];

  const renderMobileCard = (group: StudyGroup) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-2xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{group.groupName}</p>
          <p className="text-sm text-slate-600">{group.subject}</p>
          <p className="text-xs text-slate-500 mt-0.5">최소 출석 {group.minAttendanceRate}%</p>
        </div>
        <StatusBadge status={group.status === 'settled' ? 'success' : 'info'} size="sm">
          {group.status === 'settled' ? '정산 완료' : '진행 중'}
        </StatusBadge>
      </div>
      {renderMembersSummary(group)}
      <div className="pt-2 border-t border-slate-100">{renderActions(group)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<UsersRound className="w-5 h-5" aria-hidden />}
        title="자율 스터디 그룹 결성 및 출석 보증금 정산 대장"
        description="자율 스터디 모임의 출석률 미달 페널티 차감 및 보증금 환급을 일괄 정산합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            그룹 개설
          </Button>
        }
      />

      <StandardListView<StudyGroup>
        data={items}
        columns={columns}
        keyExtractor={(g) => g.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '그룹명·과목 검색',
          searchFields: ['groupName', 'subject'],
        }}
        emptyState={{
          title: '개설된 스터디 그룹이 없습니다',
          description: '스터디 그룹을 개설하고 멤버 보증금을 정산할 수 있습니다.',
          actionLabel: '그룹 개설',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="스터디 그룹 개설"
        onSubmit={handleRegister}
        submitLabel="개설"
        maxWidth="lg"
      >
        <FormField label="스터디 그룹명" htmlFor="group-name" required>
          <Input
            id="group-name"
            type="text"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="예: 2026 로스쿨 LEET 스터디"
            required
          />
        </FormField>
        <FormField label="목표 과목/주제" htmlFor="subject" required>
          <Input
            id="subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="예: 언어이해 및 추리논증"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="인당 보증금 (원)" htmlFor="deposit" required>
            <Input
              id="deposit"
              type="number"
              min={0}
              value={depositAmount}
              onChange={(e) => setDepositAmount(Number(e.target.value))}
              className="tabular-nums"
              required
            />
          </FormField>
          <FormField label="환급 기준 최소출석률(%)" htmlFor="min-rate" required>
            <Input
              id="min-rate"
              type="number"
              min={0}
              max={100}
              value={minRate}
              onChange={(e) => setMinRate(Number(e.target.value))}
              required
            />
          </FormField>
        </div>
        <FormField label="참여 멤버 (쉼표 구분)" htmlFor="members" required>
          <Input
            id="members"
            type="text"
            value={memberNamesInput}
            onChange={(e) => setMemberNamesInput(e.target.value)}
            placeholder="예: 이철수, 김영희, 박지성"
            required
          />
        </FormField>
      </FormModal>
    </div>
  );
};