import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { todayIsoLocal } from '@/shared/utils/localDate';
import {
  evaluateAssessment,
  generateCertificateNumber,
  generateCertificateSvg,
  type RubricItem,
} from '../domain/levelAssessmentEngine';
import { PageListSkeleton, Button, Input, Modal, StatusBadge } from '@/shared/components/ui';

interface AssessmentRow {
  id: string;
  title: string;
  target_program: string;
  assessment_date: string;
  passing_score: number;
  rubric_items: RubricItem[];
  status: string;
}

const DEFAULT_RUBRICS: RubricItem[] = [
  { id: 'r1', name: '기본기 및 정확성', maxScore: 40, weight: 40 },
  { id: 'r2', name: '표현력 및 테크닉', maxScore: 30, weight: 30 },
  { id: 'r3', name: '수련 자세 및 태도', maxScore: 30, weight: 30 },
];

export const LevelAssessmentView: React.FC = () => {
  const { query } = useList<AssessmentRow>({
    resource: 'level_assessments',
    sorters: [{ field: 'assessment_date', order: 'desc' }],
  });
  const assessments = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createAssessment } = useCreate();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [program, setProgram] = useState('태권도');
  const [assessmentDate, setAssessmentDate] = useState(todayIsoLocal());
  const [passingScore, setPassingScore] = useState(70);

  // 전자 합격증 미리보기 모달 상태
  const [previewCertSvg, setPreviewCertSvg] = useState<string | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title) return;

    createAssessment(
      {
        resource: 'level_assessments',
        values: {
          title,
          target_program: program,
          assessment_date: assessmentDate,
          passing_score: Number(passingScore),
          rubric_items: DEFAULT_RUBRICS,
          status: 'scheduled',
        },
      },
      {
        onSuccess: () => {
          setIsModalOpen(false);
          setTitle('');
          refetch();
        },
      }
    );
  };

  const handleDemoCertificate = () => {
    const certNum = generateCertificateNumber(new Date().getFullYear(), Math.floor(Math.random() * 899) + 100);
    const svg = generateCertificateSvg({
      studentName: '김민지',
      targetLevel: '태권도 1품(검은띠)',
      certificateNumber: certNum,
      issueDate: todayIsoLocal(),
      organizationName: '우리 매장 태권도장',
    });
    setPreviewCertSvg(svg);
  };

  if (isLoading) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <PageListSkeleton rows={5} message="승급 심사 정보 로딩" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* 헤더 */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">정기 승급 심사 및 모바일 합격증</h1>
          <p className="text-sm text-slate-500 mt-1">
            승품·승급 루브릭 채점표를 작성하고, 합격자에게 W3C 표준 0원 모바일 전자 합격증을 즉시 발급합니다.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDemoCertificate}
          >
            📜 전자 합격증 샘플 미리보기
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={() => setIsModalOpen(true)}
          >
            + 새 심사 회차 개설
          </Button>
        </div>
      </div>

      {/* 심사 목록 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {assessments.length === 0 ? (
          <div className="col-span-full bg-white p-12 text-center rounded-2xl border border-slate-200 text-slate-400">
            개설된 정기 승급 심사가 없습니다. 새 심사 회차를 개설해보세요!
          </div>
        ) : (
          assessments.map((item) => (
            <div
              key={item.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition space-y-3"
            >
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-50 text-slate-700">
                    {item.target_program}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-1">{item.title}</h3>
                </div>
                <span className="text-xs font-mono text-slate-500">{item.assessment_date}</span>
              </div>

              <div className="flex justify-between items-center text-xs text-slate-600 pt-2 border-t border-slate-100">
                <span>합격 커트라인: <strong className="text-slate-900">{item.passing_score}점</strong></span>
                <StatusBadge status={item.status === 'scheduled' ? 'info' : 'success'} size="sm">
                  상태: {item.status === 'scheduled' ? '접수/예정' : '심사 완료'}
                </StatusBadge>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 개설 모달 */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="새 정기 승급 심사 회차 개설"
        maxWidth="md"
      >
        <form onSubmit={handleCreate} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">심사 명칭</label>
            <Input
              type="text"
              inputSize="sm"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 2026년 하반기 태권도 정기 승품·승단 심사"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">심사 과목/종목</label>
              <select
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              >
                <option value="태권도">태권도</option>
                <option value="피아노/음악">피아노/음악</option>
                <option value="검도/유도">검도/유도</option>
                <option value="수영">수영</option>
                <option value="미술">미술</option>
                <option value="어학/영어">어학/영어</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">심사 일자</label>
              <Input
                type="date"
                inputSize="sm"
                required
                value={assessmentDate}
                onChange={(e) => setAssessmentDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">합격 기준 점수 (100점 만점)</label>
            <Input
              type="number"
              inputSize="sm"
              min={1}
              max={100}
              value={passingScore}
              onChange={(e) => setPassingScore(Number(e.target.value))}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setIsModalOpen(false)}
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
            >
              개설 완료
            </Button>
          </div>
        </form>
      </Modal>

      {/* 전자 합격증 미리보기 모달 */}
      <Modal
        isOpen={Boolean(previewCertSvg)}
        onClose={() => setPreviewCertSvg(null)}
        title="모바일 전자 합격증 미리보기 (W3C 표준 SVG)"
        maxWidth="2xl"
        footer={
          previewCertSvg ? (
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  const blob = new Blob([previewCertSvg], { type: 'image/svg+xml' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `Certificate_${Date.now()}.svg`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                SVG 파일로 다운로드
              </Button>
            </div>
          ) : undefined
        }
      >
        {previewCertSvg && (
          <div
            className="border border-slate-200 rounded-2xl overflow-hidden shadow-inner max-h-[480px] flex items-center justify-center p-2 bg-slate-50"
            dangerouslySetInnerHTML={{ __html: previewCertSvg }}
          />
        )}
      </Modal>
    </div>
  );
};
