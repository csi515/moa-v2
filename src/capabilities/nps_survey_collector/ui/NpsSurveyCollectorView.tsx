import React, { useState } from 'react';
import { Button, Input, Modal, StatusBadge, StandardDataTable } from '@/shared/components/ui';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import {
  calculateNpsSummary,
  classifySentiment,
  renderNpsGaugeSvg,
  formatSurveyInvitationText,
  type SurveyCampaignItem,
  type SurveyResponseItem,
  type FollowUpActionStatus,
} from '../domain/npsSurveyEngine';

export const NpsSurveyCollectorView: React.FC = () => {
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 새 캠페인 폼
  const [title, setTitle] = useState('');
  const [targetAudience, setTargetAudience] = useState('전체 회원/고객');
  const [description, setDescription] = useState('');

  // 캠페인 목록
  const { query: campaignQuery } = useList<SurveyCampaignItem>({
    resource: 'nps_survey_campaigns',
    pagination: { pageSize: 20 },
  });

  // 설문 응답 목록
  const { query: responseQuery } = useList<SurveyResponseItem>({
    resource: 'nps_survey_responses',
    pagination: { pageSize: 100 },
  });

  const { mutate: createCampaign } = useCreate<SurveyCampaignItem>();
  const { mutate: updateResponse } = useUpdate<SurveyResponseItem>();

  const campaigns = (campaignQuery?.data?.data as SurveyCampaignItem[]) || [];
  const allResponses = (responseQuery?.data?.data as SurveyResponseItem[]) || [];

  const activeCampaignId = selectedCampaignId || (campaigns.length > 0 ? campaigns[0].id : null);
  const currentResponses = activeCampaignId
    ? allResponses.filter((r) => r.campaignId === activeCampaignId)
    : allResponses;

  const npsSummary = calculateNpsSummary(currentResponses);
  const activeCampaign = campaigns.find((c) => c.id === activeCampaignId);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSubmitting(true);
    createCampaign(
      {
        resource: 'nps_survey_campaigns',
        values: {
          title,
          target_audience: targetAudience,
          description,
          status: 'active',
          started_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          setIsSubmitting(false);
          setShowCreateModal(false);
          setTitle('');
          setDescription('');
          campaignQuery?.refetch();
        },
        onError: () => {
          setIsSubmitting(false);
        },
      }
    );
  };

  const handleActionStatusChange = (responseId: string, nextStatus: FollowUpActionStatus) => {
    updateResponse(
      {
        resource: 'nps_survey_responses',
        id: responseId,
        values: {
          action_status: nextStatus,
        },
      },
      {
        onSuccess: () => {
          responseQuery?.refetch();
        },
      }
    );
  };

  const handleCopyLink = () => {
    if (!activeCampaign) return;
    const text = formatSurveyInvitationText(activeCampaign.title, '우리 매장', activeCampaign.id);
    navigator.clipboard.writeText(text).then(() => {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    });
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: '0 0 8px 0' }}>📊 모바일 만족도 & NPS 설문 분석기</h1>
          <p style={{ color: '#64748b', margin: 0 }}>
            회원 및 고객의 NPS(순추천지수)를 실시간 집계하고, 불만 고객의 이탈을 사전에 방지하는 원스톱 서베이 허브입니다.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          {activeCampaign && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyLink}
            >
              {copySuccess ? '안내문 복사 완료!' : '📢 설문 안내문 복사'}
            </Button>
          )}
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShowCreateModal(true)}
          >
            + 새 설문 캠페인 시작
          </Button>
        </div>
      </div>

      {/* 상단 NPS SVG 분석 게이지 */}
      <div style={{ marginBottom: '24px' }}>
        <div
          style={{ width: '100%', maxWidth: '700px' }}
          dangerouslySetInnerHTML={{ __html: renderNpsGaugeSvg(npsSummary) }}
        />
      </div>

      {/* 캠페인 탭 및 응답 목록 */}
      <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', padding: '8px 16px', gap: '8px', overflowX: 'auto' }}>
          {campaigns.map((camp) => (
            <Button
              key={camp.id}
              type="button"
              size="sm"
              variant={activeCampaignId === camp.id ? 'primary' : 'ghost'}
              onClick={() => setSelectedCampaignId(camp.id)}
            >
              {camp.title}
            </Button>
          ))}
        </div>

        <StandardDataTable
          data={currentResponses}
          keyExtractor={(res) => res.id}
          emptyTitle="수집된 설문 응답이 없습니다. 학부모/회원에게 설문 링크를 발송해 보세요."
          columns={[
            {
              key: 'respondent',
              header: '작성자',
              render: (res) => (
                <div>
                  <div className="font-semibold text-slate-900">{res.isAnonymous ? '익명' : res.respondentName}</div>
                  <div className="text-[11px] text-slate-400">{res.createdAt?.slice(0, 10)}</div>
                </div>
              ),
            },
            {
              key: 'npsScore',
              header: '추천점수 (NPS)',
              render: (res) => <span className="text-base font-bold text-slate-900">{res.npsScore} / 10점</span>,
            },
            {
              key: 'sentiment',
              header: '감정 분류',
              render: (res) => {
                const sentiment = classifySentiment(res.npsScore);
                return (
                  <StatusBadge
                    status={sentiment === 'promoter' ? 'success' : sentiment === 'passive' ? 'warning' : 'danger'}
                    size="sm"
                  >
                    {sentiment === 'promoter' ? '추천 고객' : sentiment === 'passive' ? '중립' : '불만 고객'}
                  </StatusBadge>
                );
              },
            },
            {
              key: 'ratings',
              header: '세부 평점',
              render: (res) => (
                <div className="text-xs text-slate-600">
                  <div>강사: ★ {res.instructorRating || '-'}</div>
                  <div>시설: ★ {res.facilityRating || '-'}</div>
                  <div>프로그램: ★ {res.curriculumRating || '-'}</div>
                </div>
              ),
            },
            {
              key: 'feedbackText',
              header: '의견 및 피드백',
              render: (res) => (
                <span className="text-xs text-slate-700">
                  {res.feedbackText || <span className="text-slate-400">주관식 의견 없음</span>}
                </span>
              ),
            },
            {
              key: 'actionStatus',
              header: '후속 조치',
              render: (res) =>
                res.actionStatus === 'resolved' ? (
                  <span className="text-xs font-bold text-emerald-600">조치 완료</span>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleActionStatusChange(res.id, 'resolved')}
                  >
                    상담/조치 완료 처리
                  </Button>
                ),
            },
          ]}
        />
      </div>

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="📊 새 만족도 설문 캠페인 개설"
        maxWidth="md"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">설문 제목 *</label>
            <Input
              type="text"
              inputSize="sm"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 2026 가을학기 정기 만족도 설문"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">설문 대상</label>
            <Input
              type="text"
              inputSize="sm"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="예: 전체 회원, 1개월차 신규 고객 등"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">설문 안내문</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="고객/회원님께 전달할 감사 인사 및 취지"
              rows={3}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm"
            />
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
              {isSubmitting ? '개설 중...' : '캠페인 시작'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
