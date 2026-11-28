import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Crown, Plus, AlertTriangle } from 'lucide-react';
import {
  type VipConciergeProfile,
  getRecommendedBeverage,
  hasAllergyRisk,
} from '../domain/vipConciergeEngine';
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

const VIP_TIER_OPTIONS: { value: VipConciergeProfile['vipTier']; label: string; tone: StatusBadgeTone }[] = [
  { value: 'vvd', label: 'VVD', tone: 'brand' },
  { value: 'diamond', label: 'Diamond', tone: 'info' },
  { value: 'black', label: 'Black', tone: 'neutral' },
  { value: 'standard_vip', label: '일반 VIP', tone: 'warning' },
];

function tierMeta(tier: VipConciergeProfile['vipTier']) {
  return VIP_TIER_OPTIONS.find((o) => o.value === tier) ?? VIP_TIER_OPTIONS[3];
}

export const VipConciergeListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [vipTier, setVipTier] = useState<VipConciergeProfile['vipTier']>('black');
  const [allergiesInput, setAllergiesInput] = useState('');
  const [dietaryInput, setDietaryInput] = useState('');
  const [roomTemp, setRoomTemp] = useState(22);
  const [music, setMusic] = useState('조용한 클래식 피아노');
  const [doNotDiscuss, setDoNotDiscuss] = useState('');
  const [protocolNotes, setProtocolNotes] = useState('');
  const [allergyCheckInput, setAllergyCheckInput] = useState('');

  const { query } = useList<VipConciergeProfile>({
    resource: 'vip_profiles',
    pagination: { pageSize: 30 },
  });

  const items = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createProfile } = useCreate();

  const resetForm = () => {
    setCustomerName('');
    setAllergiesInput('');
    setDietaryInput('');
    setDoNotDiscuss('');
    setProtocolNotes('');
    setVipTier('black');
    setRoomTemp(22);
    setMusic('조용한 클래식 피아노');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      showToast('고객명을 입력해주세요.', 'error');
      return;
    }

    const allergies = allergiesInput.split(',').map((s) => s.trim()).filter(Boolean);
    const dietaryPreferences = dietaryInput.split(',').map((s) => s.trim()).filter(Boolean);
    const doNotDiscussTopics = doNotDiscuss.split(',').map((s) => s.trim()).filter(Boolean);

    createProfile(
      {
        resource: 'vip_profiles',
        values: {
          customerId: `cust_${Date.now()}`,
          customerName,
          vipTier,
          allergies,
          dietaryPreferences,
          roomTemperaturePreference: Number(roomTemp),
          musicGenrePreference: music,
          doNotDiscussTopics,
          protocolNotes,
          updatedAt: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast('VIP 의전 프로필이 등록되었습니다.', 'success');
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

  const atRiskCustomers =
    allergyCheckInput.trim().length > 0
      ? items.filter((p) => hasAllergyRisk(p, allergyCheckInput)).map((p) => p.customerName)
      : [];

  const columns: ResponsiveColumn<VipConciergeProfile>[] = [
    {
      key: 'customerName',
      header: '고객명 / 등급',
      render: (p) => {
        const meta = tierMeta(p.vipTier);
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-900">{p.customerName}</span>
            <StatusBadge status={meta.tone} size="sm">
              {meta.label}
            </StatusBadge>
          </div>
        );
      },
    },
    {
      key: 'allergies',
      header: '알러지 주의',
      render: (p) =>
        p.allergies.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {p.allergies.map((a) => (
              <StatusBadge key={a} status="danger" size="sm">
                {a}
              </StatusBadge>
            ))}
          </div>
        ) : (
          <span className="text-xs text-slate-400">특이사항 없음</span>
        ),
    },
    {
      key: 'beverage',
      header: '추천 웰컴 드링크',
      render: (p) => <span className="text-sm text-emerald-700">{getRecommendedBeverage(p)}</span>,
    },
    {
      key: 'environment',
      header: '환경 (온도/음악)',
      render: (p) => (
        <span className="text-xs text-slate-600">
          {p.roomTemperaturePreference}℃ / {p.musicGenrePreference}
        </span>
      ),
    },
    {
      key: 'doNotDiscussTopics',
      header: '금지 화제',
      render: (p) => (
        <span className="text-xs text-rose-700">{p.doNotDiscussTopics.join(', ') || '-'}</span>
      ),
    },
    {
      key: 'protocolNotes',
      header: '의전 특이사항',
      render: (p) => <span className="text-xs text-slate-700">{p.protocolNotes || '-'}</span>,
    },
  ];

  const renderMobileCard = (profile: VipConciergeProfile) => {
    const meta = tierMeta(profile.vipTier);
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold text-slate-900">{profile.customerName}</p>
          <StatusBadge status={meta.tone} size="sm">
            {meta.label}
          </StatusBadge>
        </div>
        <p className="text-sm text-emerald-700">{getRecommendedBeverage(profile)}</p>
        {profile.allergies.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {profile.allergies.map((a) => (
              <StatusBadge key={a} status="danger" size="sm">
                {a}
              </StatusBadge>
            ))}
          </div>
        )}
        <p className="text-xs text-slate-600">{profile.protocolNotes}</p>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Crown className="w-5 h-5" aria-hidden />}
        title="VIP 고객 성향·알러지·의전 노트 대장"
        description="알러지, 식음료 선호, 실내 환경, 금지 화제 및 맞춤 의전 지침을 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            의전 노트 등록
          </Button>
        }
      />

      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-3">
        <div className="flex items-center gap-2 text-rose-800">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden />
          <p className="text-sm font-semibold">알러지 유발 성분 빠른 현장 대조</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            type="text"
            value={allergyCheckInput}
            onChange={(e) => setAllergyCheckInput(e.target.value)}
            placeholder="제공할 재료 입력 (예: 견과류, 라텍스)"
            className="flex-1"
          />
          {allergyCheckInput.trim() && (
            <p className="text-sm text-rose-700 self-center">
              위험 고객: {atRiskCustomers.length > 0 ? atRiskCustomers.join(', ') : '없음 (안전)'}
            </p>
          )}
        </div>
      </div>

      <StandardListView<VipConciergeProfile>
        data={items}
        columns={columns}
        keyExtractor={(p) => p.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '고객명 검색',
          searchFields: ['customerName'],
        }}
        emptyState={{
          title: '등록된 VIP 프로필이 없습니다',
          description: 'VIP 의전 프로필을 등록하여 현장 대응을 표준화하세요.',
          actionLabel: '의전 노트 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="VIP 의전 노트 등록"
        onSubmit={handleRegister}
        submitLabel="등록"
        maxWidth="2xl"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="고객명" htmlFor="customer-name" required>
            <Input
              id="customer-name"
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="예: 홍길동 회장님"
              required
            />
          </FormField>
          <FormField label="VIP 등급" htmlFor="vip-tier" required>
            <select
              id="vip-tier"
              value={vipTier}
              onChange={(e) => {
                const v = e.target.value;
                if (VIP_TIER_OPTIONS.some((o) => o.value === v)) {
                  setVipTier(v as VipConciergeProfile['vipTier']);
                }
              }}
              className={FORM_CONTROL_CLASS}
            >
              {VIP_TIER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="알러지 성분 (쉼표 구분)" htmlFor="allergies">
            <Input
              id="allergies"
              type="text"
              value={allergiesInput}
              onChange={(e) => setAllergiesInput(e.target.value)}
              placeholder="예: 견과류, 라텍스"
            />
          </FormField>
          <FormField label="식음료 선호 (쉼표 구분)" htmlFor="dietary">
            <Input
              id="dietary"
              type="text"
              value={dietaryInput}
              onChange={(e) => setDietaryInput(e.target.value)}
              placeholder="예: 디카페인, 비건"
            />
          </FormField>
          <FormField label="희망 실내온도 (℃)" htmlFor="room-temp" required>
            <Input
              id="room-temp"
              type="number"
              value={roomTemp}
              onChange={(e) => setRoomTemp(Number(e.target.value))}
              required
            />
          </FormField>
          <FormField label="선호 BGM / 음악" htmlFor="music">
            <Input id="music" type="text" value={music} onChange={(e) => setMusic(e.target.value)} />
          </FormField>
          <FormField label="금지 대화 화제" htmlFor="do-not-discuss" className="sm:col-span-2">
            <Input
              id="do-not-discuss"
              type="text"
              value={doNotDiscuss}
              onChange={(e) => setDoNotDiscuss(e.target.value)}
              placeholder="예: 자녀 입시, 정치"
            />
          </FormField>
          <FormField label="전담 의전 지침" htmlFor="protocol-notes" className="sm:col-span-2">
            <Input
              id="protocol-notes"
              type="text"
              value={protocolNotes}
              onChange={(e) => setProtocolNotes(e.target.value)}
              placeholder="예: 도착 전 전용 룸 환기"
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};