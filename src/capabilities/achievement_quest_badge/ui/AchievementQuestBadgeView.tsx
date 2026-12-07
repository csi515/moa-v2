import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { useTerminology } from '@/core/terminology';
import { useClipboard } from '@/shared/hooks';
import { Button, Input, Modal, StatusBadge, StandardDataTable } from '@/shared/components/ui';
import {
  recordQuestProgress,
  renderAchievementBadgeSvg,
  formatAchievementShareText,
  type AchievementQuestItem,
  type AchievementQuestMemberItem,
  type QuestCategory,
  type BadgeTier,
  type BadgeIconName,
} from '../domain/achievementQuestEngine';

export const AchievementQuestBadgeView: React.FC = () => {
  const { t } = useTerminology();
  const customerTerm = t('customer.singular', '회원');
  const [selectedQuestId, setSelectedQuestId] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<AchievementQuestMemberItem | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const { copied: copySuccess, copy: copyCelebration } = useClipboard({ timeout: 2000 });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 퀘스트 생성 폼
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<QuestCategory>('skill');
  const [targetCount, setTargetCount] = useState<number>(10);
  const [unit, setUnit] = useState('회');
  const [badgeTier, setBadgeTier] = useState<BadgeTier>('gold');
  const [badgeIconName, setBadgeIconName] = useState<BadgeIconName>('trophy');
  const [rewardPoints, setRewardPoints] = useState<number>(500);

  // 진척도 추가 폼
  const [progressDelta, setProgressDelta] = useState<number>(1);

  // 퀘스트 목록
  const { query: questQuery } = useList<AchievementQuestItem>({
    resource: 'achievement_quests',
    pagination: { pageSize: 50 },
  });

  // 회원별 참여 목록
  const { query: memberQuery } = useList<AchievementQuestMemberItem>({
    resource: 'achievement_quest_members',
    pagination: { pageSize: 100 },
  });

  const { mutate: createQuest } = useCreate<AchievementQuestItem>();
  const { mutate: updateMember } = useUpdate<AchievementQuestMemberItem>();

  const quests = (questQuery?.data?.data as AchievementQuestItem[]) || [];
  const members = (memberQuery?.data?.data as AchievementQuestMemberItem[]) || [];

  const activeQuestId = selectedQuestId || (quests.length > 0 ? quests[0].id : null);
  const activeQuest = quests.find((q) => q.id === activeQuestId);
  const currentMembers = activeQuestId ? members.filter((m) => m.questId === activeQuestId) : members;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || targetCount <= 0) return;

    setIsSubmitting(true);
    createQuest(
      {
        resource: 'achievement_quests',
        values: {
          title,
          description,
          category,
          target_count: targetCount,
          unit,
          badge_tier: badgeTier,
          badge_icon_name: badgeIconName,
          reward_points: rewardPoints,
          is_active: true,
        },
      },
      {
        onSuccess: () => {
          setIsSubmitting(false);
          setShowCreateModal(false);
          setTitle('');
          setDescription('');
          questQuery?.refetch();
        },
        onError: () => {
          setIsSubmitting(false);
        },
      }
    );
  };

  const handleAddProgress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || !activeQuest) return;

    const result = recordQuestProgress(selectedMember.currentProgress, progressDelta, activeQuest.targetCount);

    updateMember(
      {
        resource: 'achievement_quest_members',
        id: selectedMember.id,
        values: {
          current_progress: result.newProgress,
          is_completed: result.isCompleted,
          completed_at: result.justCompleted ? new Date().toISOString() : selectedMember.completedAt,
          badge_issued: result.isCompleted,
          badge_issued_at: result.justCompleted ? new Date().toISOString() : selectedMember.badgeIssuedAt,
          updated_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          setShowProgressModal(false);
          memberQuery?.refetch();
          setSelectedMember({
            ...selectedMember,
            currentProgress: result.newProgress,
            isCompleted: result.isCompleted,
            badgeIssued: result.isCompleted,
          });
        },
      }
    );
  };

  const handleCopyCelebration = (quest: AchievementQuestItem, member: AchievementQuestMemberItem) => {
    const text = formatAchievementShareText(quest, member);
    void copyCelebration(text);
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: '0 0 8px 0' }}>🎖️ {customerTerm} 성취 퀘스트 & 디지털 뱃지 수여 엔진</h1>
          <p style={{ color: '#64748b', margin: 0 }}>
            {customerTerm}에게 도전 과제를 부여하고, 목표 완주 시 비용 0원의 고품질 W3C SVG 공식 메달 뱃지를 수여합니다.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setShowCreateModal(true)}
        >
          + 새 퀘스트 만들기
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedMember && activeQuest ? '1fr 380px' : '1fr', gap: '24px' }}>
        <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          {/* 퀘스트 탭 */}
          <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', padding: '8px 16px', gap: '8px', overflowX: 'auto' }}>
            {quests.map((q) => (
              <Button
                key={q.id}
                type="button"
                size="sm"
                variant={activeQuestId === q.id ? 'primary' : 'ghost'}
                onClick={() => {
                  setSelectedQuestId(q.id);
                  setSelectedMember(null);
                }}
              >
                {q.title} ({q.badgeTier.toUpperCase()})
              </Button>
            ))}
          </div>

          <StandardDataTable
            data={currentMembers}
            keyExtractor={(m) => m.id}
            emptyTitle={`현재 이 퀘스트에 도전 중인 ${customerTerm}이(가) 없습니다.`}
            onRowClick={(m) => setSelectedMember(m)}
            columns={[
              {
                key: 'memberName',
                header: `도전자(${customerTerm})`,
                render: (m) => <span className="font-bold text-slate-900">{m.memberName}</span>,
              },
              {
                key: 'progress',
                header: '진척도 / 목표',
                render: (m) => {
                  const target = activeQuest ? activeQuest.targetCount : 10;
                  return (
                    <span className="text-slate-700">
                      {m.currentProgress} / {target} {activeQuest?.unit || '회'}
                    </span>
                  );
                },
              },
              {
                key: 'pct',
                header: '달성률',
                render: (m) => {
                  const target = activeQuest ? activeQuest.targetCount : 10;
                  const pct = Math.min(100, Math.round((m.currentProgress / target) * 100));
                  return (
                    <div>
                      <div style={{ width: '100px', background: '#e2e8f0', borderRadius: '4px', height: '8px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, background: m.isCompleted ? '#16a34a' : '#f59e0b', height: '100%' }} />
                      </div>
                      <span className="text-[11px] text-slate-500">{pct}%</span>
                    </div>
                  );
                },
              },
              {
                key: 'badge',
                header: '뱃지 상태',
                render: (m) => (
                  <StatusBadge status={m.isCompleted ? 'success' : 'neutral'} size="sm">
                    {m.isCompleted ? '🎖️ 뱃지 수여 완료' : '진행 중'}
                  </StatusBadge>
                ),
              },
              {
                key: 'actions',
                header: '관리',
                render: (m) => (
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedMember(m);
                        setShowProgressModal(true);
                      }}
                    >
                      + 진척 추가
                    </Button>
                    {m.isCompleted && activeQuest && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => handleCopyCelebration(activeQuest, m)}
                      >
                        {copySuccess ? '복사됨!' : '축하글 복사'}
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </div>

        {selectedMember && activeQuest && (
          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 'bold', margin: 0 }}>디지털 뱃지 인증서</h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedMember(null)}
              >
                ✕
              </Button>
            </div>

            <div
              style={{ width: '100%', maxWidth: '340px', margin: '0 auto 16px auto' }}
              dangerouslySetInnerHTML={{ __html: renderAchievementBadgeSvg(activeQuest, selectedMember) }}
            />

            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => handleCopyCelebration(activeQuest, selectedMember)}
              className="w-full"
            >
              {copySuccess ? '축하 메시지 복사 완료!' : '📢 카카오톡/학부모 축하 메시지 전송'}
            </Button>
          </div>
        )}
      </div>

      {/* 새 퀘스트 생성 모달 */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="🎖️ 새 성취 퀘스트 개설"
        maxWidth="md"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">퀘스트 명칭 *</label>
            <Input
              type="text"
              inputSize="sm"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 체르니 100번 완주 퀘스트"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">목표 수치 *</label>
              <Input
                type="number"
                inputSize="sm"
                value={targetCount}
                onChange={(e) => setTargetCount(Number(e.target.value))}
                min={1}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">단위</label>
              <Input
                type="text"
                inputSize="sm"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="예: 회, 곡, 일"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">뱃지 티어</label>
              <select
                value={badgeTier}
                onChange={(e) => setBadgeTier(e.target.value as BadgeTier)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm"
              >
                <option value="bronze">브론즈 (동)</option>
                <option value="silver">실버 (은)</option>
                <option value="gold">골드 (금)</option>
                <option value="platinum">플래티넘</option>
                <option value="diamond">다이아몬드</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">보상 포인트 (P)</label>
              <Input
                type="number"
                inputSize="sm"
                value={rewardPoints}
                onChange={(e) => setRewardPoints(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCreateModal(false)}
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? '등록 중...' : '퀘스트 개설'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 진척도 추가 모달 */}
      <Modal
        isOpen={showProgressModal && Boolean(selectedMember)}
        onClose={() => setShowProgressModal(false)}
        title={selectedMember ? `${selectedMember.memberName} ${customerTerm} 진척 추가` : '진척 추가'}
        maxWidth="sm"
      >
        <form onSubmit={handleAddProgress} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              추가할 달성량 ({activeQuest?.unit || '회'})
            </label>
            <Input
              type="number"
              inputSize="sm"
              value={progressDelta}
              onChange={(e) => setProgressDelta(Number(e.target.value))}
              min={1}
              required
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowProgressModal(false)}
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
            >
              진척 반영
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
