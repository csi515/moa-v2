import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { GraduationCap, Plus, Award } from 'lucide-react';
import {
  checkCertificationExpiry,
  type StaffSkillsMatrixRecord,
  type StaffCertification,
  type StaffSkillItem,
  type CertExpiryStatus,
} from '../domain/skillsMatrixEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  FORM_CONTROL_CLASS,
  type ResponsiveColumn,
  type StatusBadgeTone,
} from '@/shared/components/ui';
import { toBusinessDateString } from '@/shared/utils/localDate';

const PROFICIENCY_LEVELS = [1, 2, 3, 4, 5] as const;
type ProficiencyLevel = (typeof PROFICIENCY_LEVELS)[number];

const CERT_STATUS_META: Record<CertExpiryStatus, { label: string; tone: StatusBadgeTone }> = {
  ACTIVE: { label: '유효', tone: 'success' },
  EXPIRING_SOON: { label: '갱신 임박', tone: 'warning' },
  EXPIRED: { label: '만료됨', tone: 'danger' },
};

const parseProficiencyLevel = (raw: number): ProficiencyLevel | null => {
  if (PROFICIENCY_LEVELS.includes(raw as ProficiencyLevel)) {
    return raw as ProficiencyLevel;
  }
  return null;
};

export const SkillsMatrixListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [staffName, setStaffName] = useState('');
  const [certName, setCertName] = useState('생활스포츠지도사 2급');
  const [issuingBody, setIssuingBody] = useState('국민체육진흥공단');
  const [expiresAt, setExpiresAt] = useState('2027-12-31');
  const [skillName, setSkillName] = useState('체형 교정 및 재활');
  const [level, setLevel] = useState<ProficiencyLevel>(3);

  const { query } = useList<StaffSkillsMatrixRecord>({
    resource: 'staff_skills_matrix',
    sorters: [{ field: 'staff_name', order: 'asc' }],
    pagination: { pageSize: 20 },
  });

  const records = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createRecord } = useCreate();

  const resetForm = () => {
    setStaffName('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim()) {
      showToast('직원 성명을 입력해 주세요.', 'error');
      return;
    }

    const newCert: StaffCertification = {
      id: `cert-${Date.now()}`,
      cert_name: certName.trim(),
      issuing_body: issuingBody.trim(),
      issued_at: toBusinessDateString(),
      expires_at: expiresAt || undefined,
      status: 'ACTIVE',
    };

    const newSkill: StaffSkillItem = {
      skill_name: skillName.trim(),
      proficiency_level: level,
    };

    createRecord(
      {
        resource: 'staff_skills_matrix',
        values: {
          staff_id: `staff-${Date.now().toString().slice(-4)}`,
          staff_name: staffName.trim(),
          certifications: [newCert],
          skills: [newSkill],
          updated_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`[${staffName}] 직무 자격/스킬이 등록되었습니다.`, 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '등록 실패');
        },
      }
    );
  };

  const renderCertBadge = (expStatus: CertExpiryStatus, daysRemaining: number | null) => {
    const meta = CERT_STATUS_META[expStatus];
    const suffix =
      expStatus === 'EXPIRING_SOON' && daysRemaining !== null ? ` (D-${daysRemaining})` : '';
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
        {suffix}
      </StatusBadge>
    );
  };

  const renderCertifications = (r: StaffSkillsMatrixRecord) => (
    <div className="space-y-1.5">
      {r.certifications.map((c) => {
        const exp = checkCertificationExpiry(c.expires_at);
        return (
          <div
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-2 text-xs p-2 bg-slate-50 rounded-lg"
          >
            <div>
              <p className="font-semibold text-slate-800">{c.cert_name}</p>
              <p className="text-slate-400">{c.issuing_body}</p>
            </div>
            {renderCertBadge(exp.status, exp.daysRemaining)}
          </div>
        );
      })}
    </div>
  );

  const renderSkills = (r: StaffSkillsMatrixRecord) => (
    <div className="flex flex-wrap gap-2">
      {r.skills.map((s) => (
        <span
          key={`${s.skill_name}-${s.proficiency_level}`}
          className="px-2.5 py-1 rounded-lg text-xs bg-slate-50 text-slate-800 font-semibold border border-slate-200 flex items-center gap-1.5"
        >
          {s.skill_name}
          <span className="bg-slate-900 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px]">
            L{s.proficiency_level}
          </span>
        </span>
      ))}
    </div>
  );

  const columns: ResponsiveColumn<StaffSkillsMatrixRecord>[] = [
    {
      key: 'staff_name',
      header: '직원',
      render: (r) => <span className="font-bold text-slate-800">{r.staff_name}</span>,
    },
    {
      key: 'certifications',
      header: '보유 자격증',
      render: (r) => renderCertifications(r),
    },
    {
      key: 'skills',
      header: '직무 스킬',
      render: (r) => renderSkills(r),
    },
    {
      key: 'updated_at',
      header: '최근 갱신',
      render: (r) => (
        <span className="text-xs text-slate-400">{r.updated_at.split('T')[0]}</span>
      ),
    },
  ];

  const renderMobileCard = (r: StaffSkillsMatrixRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
      <div className="flex justify-between items-center border-b border-slate-100 pb-3">
        <h3 className="text-base font-bold text-slate-800">{r.staff_name}</h3>
        <span className="text-xs text-slate-400">갱신 {r.updated_at.split('T')[0]}</span>
      </div>
      <div>
        <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1">
          <Award className="w-3.5 h-3.5" aria-hidden />
          보유 자격증
        </h4>
        {renderCertifications(r)}
      </div>
      <div>
        <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
          직무 스킬 레벨
        </h4>
        {renderSkills(r)}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<GraduationCap className="w-5 h-5" aria-hidden />}
        title="직원 법정 자격증 갱신 및 직무 스킬 매트릭스"
        description="CPR/스포츠지도사 등 법정 자격증 유효기한 D-60 만료 알림과 지도 역량 레벨을 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 직원 자격/스킬 등록
          </Button>
        }
      />

      <StandardListView<StaffSkillsMatrixRecord>
        data={records}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '직원명 검색',
          searchFields: ['staff_name'],
        }}
        emptyState={{
          title: '등록된 직원 자격증/스킬 데이터가 없습니다',
          description: '직원별 자격증과 스킬 레벨을 등록해 매트릭스를 구성할 수 있습니다.',
          actionLabel: '신규 직원 자격/스킬 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="신규 직원 자격증 및 스킬 등록"
        onSubmit={handleCreate}
        submitLabel="등록 완료"
        maxWidth="md"
      >
        <FormField label="직원 성명" htmlFor="staff-name" required>
          <Input
            id="staff-name"
            type="text"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            placeholder="예: 강동원 강사"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="자격증명" htmlFor="cert-name" required>
            <Input
              id="cert-name"
              type="text"
              value={certName}
              onChange={(e) => setCertName(e.target.value)}
              placeholder="예: CPR 응급처치 수료증"
              required
            />
          </FormField>
          <FormField label="발급/인증 기관" htmlFor="issuing-body">
            <Input
              id="issuing-body"
              type="text"
              value={issuingBody}
              onChange={(e) => setIssuingBody(e.target.value)}
              placeholder="예: 대한적십자사"
            />
          </FormField>
        </div>
        <FormField label="자격증 만료/갱신 기한일" htmlFor="expires-at">
          <Input
            id="expires-at"
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
        </FormField>
        <div className="grid grid-cols-3 gap-2">
          <FormField label="직무 지도 역량" htmlFor="skill-name" className="col-span-2">
            <Input
              id="skill-name"
              type="text"
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="예: 산전산후 필라테스"
            />
          </FormField>
          <FormField label="숙련 레벨" htmlFor="skill-level">
            <select
              id="skill-level"
              value={level}
              onChange={(e) => {
                const parsed = parseProficiencyLevel(Number(e.target.value));
                if (parsed !== null) setLevel(parsed);
              }}
              className={`${FORM_CONTROL_CLASS} font-bold`}
            >
              <option value={1}>L1 (초급)</option>
              <option value={2}>L2 (중급)</option>
              <option value={3}>L3 (숙련)</option>
              <option value={4}>L4 (전문)</option>
              <option value={5}>L5 (마스터)</option>
            </select>
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};