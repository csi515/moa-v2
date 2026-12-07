import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { todayIsoLocal } from '@/shared/utils/localDate';
import {
  assembleContestCueSheet,
  renderContestSvgAward,
  type EventContest,
  type ContestEntry,
} from '../domain/eventContestEngine';
import { PageListSkeleton, Button, Input, StandardDataTable, StatusBadge } from '@/shared/components/ui';
import { formatCurrency } from '@/utils/formatters';

export const EventContestHubView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'contests' | 'entries' | 'create'>('contests');
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(todayIsoLocal());
  const [venueName, setVenueName] = useState('본원 그랜드 아트홀');
  const [entryFee, setEntryFee] = useState(30000);
  const [cueSheetText, setCueSheetText] = useState<string | null>(null);
  const [previewAward, setPreviewAward] = useState<{ contest: EventContest; entry: ContestEntry } | null>(null);

  // 1. 행사 목록 조회 (Refine v5)
  const { query: contestQuery } = useList<EventContest>({
    resource: 'event_contests',
    pagination: { pageSize: 20 },
  });
  const contests = contestQuery?.data?.data ?? [];
  const isLoading = contestQuery?.isLoading;

  // 2. 참가자 목록 조회
  const { query: entryQuery } = useList<ContestEntry>({
    resource: 'event_contest_entries',
    pagination: { pageSize: 50 },
  });
  const entries = entryQuery?.data?.data ?? [];

  // 3. 신규 행사 등록 뮤테이션
  const { mutate: createContest } = useCreate();
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateContest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsCreating(true);
    createContest(
      {
        resource: 'event_contests',
        values: {
          title,
          event_category: 'concert',
          event_date: eventDate,
          venue_name: venueName,
          entry_fee: entryFee,
          registration_deadline: eventDate,
          rubric_criteria: [
            { id: 'technique', name: '기교 및 완성도', maxScore: 100 },
            { id: 'expression', name: '예술적 표현력', maxScore: 100 },
          ],
          status: 'open',
        },
      },
      {
        onSuccess: () => {
          setIsCreating(false);
          setTitle('');
          setActiveTab('contests');
        },
        onError: () => {
          setIsCreating(false);
        },
      }
    );
  };

  const handleCopyCueSheet = (contest: EventContest) => {
    const contestEntries = entries.filter((e) => e.contestId === contest.id);
    const text = assembleContestCueSheet(contest, contestEntries);
    setCueSheetText(text);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: '#111827', margin: 0 }}>
          원내 발표회·대회 참가 접수 & 큐시트/심사대
        </h1>
        <p style={{ color: '#4B5563', fontSize: '14px', marginTop: '6px' }}>
          음악 연주회·태권도 콩쿠르·전시회 등 행사 참가자 등번호 채번, 무대 큐시트 및 0원 W3C SVG 전자 상장
        </p>
      </header>

      {/* 큐시트 복사 알림창 */}
      {cueSheetText && (
        <div
          style={{
            backgroundColor: '#1E293B',
            color: '#F8FAFC',
            padding: '16px',
            borderRadius: '8px',
            marginBottom: '20px',
            fontFamily: 'monospace',
            whiteSpace: 'pre-wrap',
            fontSize: '13px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ color: '#38BDF8', fontWeight: 'bold' }}>✓ 무대 큐시트가 클립보드에 복사되었습니다</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setCueSheetText(null)}
            >
              닫기 ✕
            </Button>
          </div>
          {cueSheetText}
        </div>
      )}

      {/* SVG 상장 미리보기 모달 */}
      {previewAward && (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #CBD5E1',
            borderRadius: '12px',
            padding: '20px',
            marginBottom: '24px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#B45309' }}>
              🏆 [{previewAward.entry.participantName}] 모바일 W3C SVG 공식 상장
            </h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPreviewAward(null)}
            >
              ✕
            </Button>
          </div>
          <div
            style={{ maxWidth: '480px', margin: '0 auto' }}
            dangerouslySetInnerHTML={{ __html: renderContestSvgAward(previewAward.contest, previewAward.entry) }}
          />
        </div>
      )}

      {/* 탭 네비게이션 */}
      <div className="flex gap-2 border-b border-slate-200 mb-5 pb-2">
        <Button
          type="button"
          variant={activeTab === 'contests' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('contests')}
        >
          진행 행사 목록 ({contests.length})
        </Button>
        <Button
          type="button"
          variant={activeTab === 'entries' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('entries')}
        >
          참가자 & 큐시트 순번 ({entries.length})
        </Button>
        <Button
          type="button"
          variant={activeTab === 'create' ? 'primary' : 'ghost'}
          size="sm"
          onClick={() => setActiveTab('create')}
        >
          + 새 연주회/대회 개설
        </Button>
      </div>

      {activeTab === 'contests' && (
        <div>
          {isLoading ? (
            <PageListSkeleton rows={4} message="행사 목록 로딩" />
          ) : contests.length === 0 ? (
            <div
              style={{
                padding: '48px',
                textAlign: 'center',
                backgroundColor: '#F9FAFB',
                borderRadius: '8px',
                color: '#6B7280',
              }}
            >
              예정된 발표회 또는 대회가 없습니다.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '16px' }}>
              {contests.map((c) => (
                <div
                  key={c.id}
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E5E7EB',
                    borderRadius: '8px',
                    padding: '16px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '16px', fontWeight: 'bold', color: '#111827' }}>{c.title}</span>
                    <span
                      style={{
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        fontSize: '12px',
                        fontWeight: 600,
                        backgroundColor: '#DEF7EC',
                        color: '#03543F',
                      }}
                    >
                      접수 중
                    </span>
                  </div>

                  <div style={{ marginTop: '12px', fontSize: '13px', color: '#4B5563', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div>📅 일시: {c.eventDate}</div>
                    <div>📍 장소: {c.venueName}</div>
                    <div>💰 참가비: {formatCurrency(Number(c.entryFee))}</div>
                  </div>

                  <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #F3F4F6' }}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopyCueSheet(c)}
                      className="w-full"
                    >
                      📋 무대 큐시트 조립 및 복사
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'entries' && (
        <div>
          {entries.length === 0 ? (
            <div style={{ padding: '48px', textAlign: 'center', backgroundColor: '#F9FAFB', borderRadius: '8px', color: '#6B7280' }}>
              접수된 참가자가 없습니다.
            </div>
          ) : (
            <StandardDataTable
              data={entries}
              keyExtractor={(ent) => ent.id}
              columns={[
                {
                  key: 'entryOrder',
                  header: '등번호',
                  render: (ent) => (
                    <span className="font-bold text-blue-800">
                      No.{String(ent.entryOrder).padStart(2, '0')}
                    </span>
                  ),
                },
                {
                  key: 'participantName',
                  header: '참가자명',
                  render: (ent) => <span className="font-medium text-slate-900">{ent.participantName}</span>,
                },
                {
                  key: 'performancePiece',
                  header: '발표/연주곡',
                  render: (ent) => <span className="text-slate-600">{ent.performancePiece}</span>,
                },
                {
                  key: 'finalScore',
                  header: '심사 총점',
                  render: (ent) => (
                    <span className="font-semibold text-slate-900">
                      {ent.finalScore > 0 ? `${ent.finalScore}점` : '미심사'}
                    </span>
                  ),
                },
                {
                  key: 'awardTitle',
                  header: '수상 내역',
                  render: (ent) => (
                    <StatusBadge status={ent.awardTitle ? 'warning' : 'neutral'} size="sm">
                      {ent.awardTitle || '심사 대기'}
                    </StatusBadge>
                  ),
                },
                {
                  key: 'actions',
                  header: '액션',
                  render: (ent) =>
                    contests.length > 0 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setPreviewAward({ contest: contests[0], entry: ent })}
                      >
                        🏆 상장 보기
                      </Button>
                    ) : null,
                },
              ]}
            />
          )}
        </div>
      )}

      {activeTab === 'create' && (
        <form
          onSubmit={handleCreateContest}
          style={{
            maxWidth: '520px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E5E7EB',
            borderRadius: '8px',
            padding: '24px',
          }}
        >
          <h2 style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '16px', color: '#111827' }}>
            새 발표회 / 콩쿠르 개설
          </h2>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
              행사명
            </label>
            <Input
              type="text"
              inputSize="sm"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 2026 모아 가을 피아노 정기 연주회"
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                행사 일자
              </label>
              <Input
                type="date"
                inputSize="sm"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                참가비 (원)
              </label>
              <Input
                type="number"
                inputSize="sm"
                value={entryFee}
                onChange={(e) => setEntryFee(Number(e.target.value))}
                min={0}
                step={5000}
              />
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
              개최 장소
            </label>
            <Input
              type="text"
              inputSize="sm"
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              placeholder="예: 본원 드림아트홀"
              required
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={isCreating}
            className="w-full"
          >
            {isCreating ? '개설 처리 중...' : '행사 개설 및 참가 접수 시작'}
          </Button>
        </form>
      )}
    </div>
  );
};
