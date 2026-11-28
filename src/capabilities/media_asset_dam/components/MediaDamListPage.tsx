import React, { useMemo, useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Image, Plus } from 'lucide-react';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  type MediaAssetRecord,
  type MediaType,
  type PortraitConsentStatus,
  isMarketingUsagePermitted,
  filterMediaByTags,
  validateMediaAssetInput,
} from '../domain/mediaDamEngine';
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

const CONSENT_META: Record<PortraitConsentStatus, { label: string; tone: StatusBadgeTone }> = {
  CONSENT_PENDING: { label: '동의 대기', tone: 'warning' },
  CONSENT_OBTAINED: { label: '동의 완료', tone: 'success' },
  ANONYMIZED_MOSAIC: { label: '모자이크/익명', tone: 'info' },
};

const TAG_FILTERS = ['정기공연', '바이올린', '수업현장', '시술비포애프터'] as const;

const MEDIA_TYPE_LABELS: Record<MediaType, string> = {
  PHOTO: '사진',
  VIDEO: '동영상',
  BANNER_DESIGN: '홍보물/디자인',
};

export const MediaDamListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [mediaType, setMediaType] = useState<MediaType>('PHOTO');
  const [consentStatus, setConsentStatus] = useState<PortraitConsentStatus>('CONSENT_PENDING');
  const [tagsInput, setTagsInput] = useState('');
  const [selectedTag, setSelectedTag] = useState('');

  const { query } = useList<MediaAssetRecord>({
    resource: 'media_assets',
    pagination: { pageSize: 20 },
  });

  const items = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createAsset } = useCreate();

  const filteredItems = useMemo(
    () => (selectedTag ? filterMediaByTags(items, selectedTag) : items),
    [items, selectedTag]
  );

  const resetForm = () => {
    setTitle('');
    setTagsInput('');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const validation = validateMediaAssetInput(title, tags);
    if (!validation.isValid) {
      showToast(validation.error || '입력값을 확인해주세요.', 'error');
      return;
    }

    createAsset(
      {
        resource: 'media_assets',
        values: {
          tenant_id: 'default',
          title,
          media_type: mediaType,
          file_url: `local://storage/media/${Date.now()}_asset.bin`,
          tags,
          portrait_consent_status: consentStatus,
          is_marketing_ready: isMarketingUsagePermitted(consentStatus, true),
          uploaded_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast('미디어 자산이 아카이빙 대장에 등록되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '자산 등록 실패');
        },
      }
    );
  };

  const renderConsentBadge = (status: PortraitConsentStatus) => {
    const meta = CONSENT_META[status];
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const tagFilterBar = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-slate-700">태그 필터</span>
      <Button
        type="button"
        variant={selectedTag === '' ? 'primary' : 'outline'}
        size="sm"
        className="min-h-11"
        onClick={() => setSelectedTag('')}
      >
        전체 보기
      </Button>
      {TAG_FILTERS.map((tag) => (
        <Button
          key={tag}
          type="button"
          variant={selectedTag === tag ? 'primary' : 'outline'}
          size="sm"
          className="min-h-11"
          onClick={() => setSelectedTag(tag)}
        >
          #{tag}
        </Button>
      ))}
    </div>
  );

  const columns: ResponsiveColumn<MediaAssetRecord>[] = [
    {
      key: 'title',
      header: '파일명/주제',
      render: (asset) => <span className="font-medium text-slate-800">{asset.title}</span>,
    },
    {
      key: 'media_type',
      header: '유형',
      render: (asset) => (
        <StatusBadge status="neutral" size="sm">
          {MEDIA_TYPE_LABELS[asset.media_type] ?? asset.media_type}
        </StatusBadge>
      ),
    },
    {
      key: 'portrait_consent_status',
      header: '초상권 상태',
      render: (asset) => renderConsentBadge(asset.portrait_consent_status),
    },
    {
      key: 'is_marketing_ready',
      header: '마케팅 활용',
      render: (asset) => {
        const eligible = isMarketingUsagePermitted(asset.portrait_consent_status, true);
        return eligible ? (
          <StatusBadge status="success" size="sm">
            홍보 가능
          </StatusBadge>
        ) : (
          <StatusBadge status="danger" size="sm">
            대외 사용 금지
          </StatusBadge>
        );
      },
    },
    {
      key: 'tags',
      header: '태그',
      render: (asset) => (
        <div className="flex flex-wrap gap-1">
          {asset.tags.map((t) => (
            <span
              key={t}
              className="inline-block bg-slate-100 rounded-full px-2 py-0.5 text-[11px] text-slate-700"
            >
              #{t}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'uploaded_at',
      header: '등록일시',
      render: (asset) => (
        <span className="text-xs text-slate-500">
          {new Date(asset.uploaded_at).toLocaleString('ko-KR')}
        </span>
      ),
    },
  ];

  const renderMobileCard = (asset: MediaAssetRecord) => {
    const eligible = isMarketingUsagePermitted(asset.portrait_consent_status, true);
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
        <div className="flex justify-between gap-2">
          <p className="font-semibold text-slate-900">{asset.title}</p>
          {renderConsentBadge(asset.portrait_consent_status)}
        </div>
        <p className="text-xs text-slate-500">{MEDIA_TYPE_LABELS[asset.media_type]}</p>
        {eligible ? (
          <StatusBadge status="success" size="sm">
            홍보 가능
          </StatusBadge>
        ) : (
          <StatusBadge status="danger" size="sm">
            대외 사용 금지
          </StatusBadge>
        )}
        <div className="flex flex-wrap gap-1">
          {asset.tags.map((t) => (
            <span key={t} className="text-[11px] bg-slate-100 rounded-full px-2 py-0.5 text-slate-600">
              #{t}
            </span>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Image className="w-5 h-5" aria-hidden />}
        title="시설 홍보용 미디어 자산 및 초상권 동의 대장"
        description="수업, 공연, 시술 결과물 원본 사진/영상을 아카이빙하고 피사체의 초상권 동의 여부를 추적합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            자산 등록
          </Button>
        }
      />

      <StandardListView<MediaAssetRecord>
        data={filteredItems}
        columns={columns}
        keyExtractor={(asset) => asset.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        headerActions={tagFilterBar}
        searchable={{
          placeholder: '제목·태그 검색',
          searchFields: ['title'],
        }}
        emptyState={{
          title: '등록된 미디어 자산이 없습니다',
          description: '촬영 자산을 등록하고 초상권 동의 상태를 관리할 수 있습니다.',
          actionLabel: '자산 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="미디어 자산 등록"
        onSubmit={handleRegister}
        submitLabel="자산 등록"
        maxWidth="md"
      >
        <FormField label="자산 명칭 / 촬영 주제" htmlFor="media-title" required>
          <Input
            id="media-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 2026 여름 정기 연주회 하이라이트"
            required
          />
        </FormField>
        <FormField label="미디어 유형" htmlFor="media-type">
          <select
            id="media-type"
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value as MediaType)}
            className={FORM_CONTROL_CLASS}
          >
            <option value="PHOTO">사진 (PHOTO)</option>
            <option value="VIDEO">동영상 (VIDEO)</option>
            <option value="BANNER_DESIGN">홍보물/디자인 (BANNER_DESIGN)</option>
          </select>
        </FormField>
        <FormField label="초상권/이용 동의 상태" htmlFor="consent-status">
          <select
            id="consent-status"
            value={consentStatus}
            onChange={(e) => setConsentStatus(e.target.value as PortraitConsentStatus)}
            className={FORM_CONTROL_CLASS}
          >
            <option value="CONSENT_PENDING">동의 대기 (PENDING)</option>
            <option value="CONSENT_OBTAINED">동의 완료 (OBTAINED - 홍보 가능)</option>
            <option value="ANONYMIZED_MOSAIC">모자이크/익명 처리 (MOSAIC - 홍보 가능)</option>
          </select>
        </FormField>
        <FormField label="태그 (쉼표 구분)" htmlFor="tags-input">
          <Input
            id="tags-input"
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="예: 정기공연, 바이올린, 무대"
          />
        </FormField>
      </FormModal>
    </div>
  );
};