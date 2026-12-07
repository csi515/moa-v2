import React, { useState } from 'react';
import { X, User, Award, BookOpen, GraduationCap, Briefcase, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import { InstructorProfile, validateInstructorProfile } from '../domain/instructorMatchEngine';
import { Button, Input, Modal } from '@/shared/components/ui';

export interface InstructorProfileModalProps {
  initialProfile?: Partial<InstructorProfile> | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (profile: InstructorProfile) => void;
}

export const InstructorProfileModal: React.FC<InstructorProfileModalProps> = ({
  initialProfile,
  isOpen,
  onClose,
  onSave,
}) => {
  if (!isOpen) return null;

  const [staffName, setStaffName] = useState(initialProfile?.staffName || '');
  const [headlineTitle, setHeadlineTitle] = useState(initialProfile?.headlineTitle || '');
  const [academicBackground, setAcademicBackground] = useState(initialProfile?.academicBackground || '');
  const [careerText, setCareerText] = useState((initialProfile?.careerHistory || []).join('\n'));
  const [certText, setCertText] = useState((initialProfile?.certifications || []).join('\n'));
  const [awardsText, setAwardsText] = useState((initialProfile?.awards || []).join('\n'));
  const [introduction, setIntroduction] = useState(initialProfile?.introduction || '');
  const [profileImageUrl, setProfileImageUrl] = useState(
    initialProfile?.profileImageUrl || 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?w=500'
  );
  const [specialtiesText, setSpecialtiesText] = useState(
    (initialProfile?.specialties || ['홈베이킹', '디저트', '천연발효종']).join(', ')
  );

  // 대표 강좌 목록
  const [courses, setCourses] = useState(
    initialProfile?.majorCourses || [
      {
        courseName: '홈베이킹 제과제빵 초급 12주',
        targetAudience: '성인 입문/취미 (정원 16명)',
        scheduleSummary: '매주 화/목 10:00~11:30 (301호 조리실습실)',
        curriculumHighlights: ['1주: 오븐 기초 & 식빵', '2주: 크루아상 & 페이스트리', '3주: 스콘 & 마들렌'],
      },
    ]
  );

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleAddCourse = () => {
    setCourses([
      ...courses,
      {
        courseName: '신규 개설 강좌',
        targetAudience: '누구나',
        scheduleSummary: '매주 1회',
        curriculumHighlights: ['기초 과정'],
      },
    ]);
  };

  const handleRemoveCourse = (index: number) => {
    setCourses(courses.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    const profileToSave: InstructorProfile = {
      staffId: initialProfile?.staffId || `inst-${Date.now()}`,
      staffName,
      headlineTitle,
      academicBackground,
      careerHistory: careerText.split('\n').map((s) => s.trim()).filter(Boolean),
      certifications: certText.split('\n').map((s) => s.trim()).filter(Boolean),
      awards: awardsText.split('\n').map((s) => s.trim()).filter(Boolean),
      introduction,
      profileImageUrl,
      specialties: specialtiesText.split(',').map((s) => s.trim()).filter(Boolean),
      majorCourses: courses,
      rating: initialProfile?.rating || 4.9,
      totalReviews: initialProfile?.totalReviews || 28,
    };

    const validation = validateInstructorProfile(profileToSave);
    if (!validation.isValid) {
      setErrorMessage(validation.errors[0]);
      return;
    }

    setErrorMessage(null);
    onSave(profileToSave);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="강사 스펙 & 프로필 등록"
      description="문화센터 A4 홍보 포스터 및 모바일 회원 안내장에 반영됩니다."
      maxWidth="2xl"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={onClose}
          >
            취소
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleSave}
          >
            <CheckCircle2 className="w-4 h-4" />
            저장 및 프로필 반영
          </Button>
        </div>
      }
    >
      <div className="space-y-5 text-sm">
        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-medium">
            ⚠️ {errorMessage}
          </div>
        )}

        {/* 기본 정보 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">강사 성명 *</label>
            <Input
              type="text"
              inputSize="sm"
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="예: 이지은 파티시에"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">대표 강의 타이틀 *</label>
            <Input
              type="text"
              inputSize="sm"
              value={headlineTitle}
              onChange={(e) => setHeadlineTitle(e.target.value)}
              placeholder="예: 프랑스 정통 홈베이킹 마스터 12주"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">프로필 사진 URL</label>
          <Input
            type="text"
            inputSize="sm"
            value={profileImageUrl}
            onChange={(e) => setProfileImageUrl(e.target.value)}
            placeholder="https://..."
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">전문 강의 분야 (쉼표 구분) *</label>
          <Input
            type="text"
            inputSize="sm"
            value={specialtiesText}
            onChange={(e) => setSpecialtiesText(e.target.value)}
            placeholder="예: 홈베이킹, 천연발효종, 디저트 플레이팅"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <GraduationCap className="w-3.5 h-3.5 text-slate-800" />
            학력 사항
          </label>
          <Input
            type="text"
            inputSize="sm"
            value={academicBackground}
            onChange={(e) => setAcademicBackground(e.target.value)}
            placeholder="예: 프랑스 르 꼬르동 블루 제과 디플로마 수석 졸업"
          />
        </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-slate-800" />
                대표 경력 (줄바꿈 구분)
              </label>
              <textarea
                rows={3}
                value={careerText}
                onChange={(e) => setCareerText(e.target.value)}
                placeholder="전) 호텔신라 베이커리 선임 파티시에&#10;현) 아뜰리에 브레드 대표원장"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900 text-slate-900 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-slate-800" />
                보유 자격증 & 면허 (줄바꿈 구분)
              </label>
              <textarea
                rows={3}
                value={certText}
                onChange={(e) => setCertText(e.target.value)}
                placeholder="국가공인 제과기능장&#10;제빵기능사 1급&#10;SCA 국제 바리스타 자격"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900 text-slate-900 text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">수상 및 주요 활동 이력 (줄바꿈 구분)</label>
            <textarea
              rows={2}
              value={awardsText}
              onChange={(e) => setAwardsText(e.target.value)}
              placeholder="2023 대한민국 베이커리 페스티벌 금상 수상&#10;KBS 생생정보 제과 명인 출연"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900 text-slate-900 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">강사 소개글 & 교육 철학 *</label>
            <textarea
              rows={3}
              value={introduction}
              onChange={(e) => setIntroduction(e.target.value)}
              placeholder="회원들이 일상에서도 높은 퀄리티를 구현할 수 있도록 친절하고 세심하게 원리를 짚어드립니다..."
              className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-900 text-slate-900 text-xs"
            />
          </div>

          {/* 대표 개설 강좌 관리 */}
          <div className="border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-slate-800" />
                A4 포스터에 표기할 대표 강좌 ({courses.length}개)
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleAddCourse}
              >
                <Plus className="w-3.5 h-3.5" /> 강좌 추가
              </Button>
            </div>

            <div className="space-y-3">
              {courses.map((course, idx) => (
                <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200 relative">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700">강좌 #{idx + 1}</span>
                    {courses.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveCourse(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                    <Input
                      type="text"
                      inputSize="sm"
                      placeholder="강좌명"
                      value={course.courseName}
                      onChange={(e) => {
                        const updated = [...courses];
                        updated[idx].courseName = e.target.value;
                        setCourses(updated);
                      }}
                    />
                    <Input
                      type="text"
                      inputSize="sm"
                      placeholder="수강 대상 (예: 성인 취미, 정원 16명)"
                      value={course.targetAudience}
                      onChange={(e) => {
                        const updated = [...courses];
                        updated[idx].targetAudience = e.target.value;
                        setCourses(updated);
                      }}
                    />
                    <Input
                      type="text"
                      inputSize="sm"
                      placeholder="시간표 (예: 매주 화/목 10:00~11:30)"
                      value={course.scheduleSummary}
                      onChange={(e) => {
                        const updated = [...courses];
                        updated[idx].scheduleSummary = e.target.value;
                        setCourses(updated);
                      }}
                      className="md:col-span-2"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
    </Modal>
  );
};
