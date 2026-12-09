import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { Package, Plus } from 'lucide-react';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  type FixedAssetItem,
  type AssetAuditStatus,
  calculateAccumulatedDepreciation,
  calculateMonthlyDepreciation,
} from '../domain/fixedAssetEngine';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  FORM_CONTROL_CLASS,
  Money,
  type ResponsiveColumn,
  type StatusBadgeTone,
} from '@/shared/components/ui';
import { toBusinessDateString } from '@/shared/utils/localDate';

const AUDIT_STATUS_META: Record<AssetAuditStatus, { label: string; tone: StatusBadgeTone }> = {
  active_normal: { label: '정상 가동', tone: 'success' },
  needs_repair: { label: '수리/보수 필요', tone: 'warning' },
  missing: { label: '분실/망실', tone: 'danger' },
  scrapped: { label: '폐기 완료', tone: 'neutral' },
};

const AUDIT_STATUS_OPTIONS: AssetAuditStatus[] = [
  'active_normal',
  'needs_repair',
  'missing',
  'scrapped',
];

export const FixedAssetListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [assetName, setAssetName] = useState('');
  const [assetCode, setAssetCode] = useState('');
  const [category, setCategory] = useState('악기/예술장비');
  const [acquisitionCost, setAcquisitionCost] = useState(5000000);
  const [acquisitionDate, setAcquisitionDate] = useState('2024-01-01');
  const [usefulLifeYears, setUsefulLifeYears] = useState(5);
  const [salvageValue, setSalvageValue] = useState(1000);

  const { query } = useList<FixedAssetItem>({
    resource: 'fixed_assets',
    pagination: { pageSize: 20 },
  });

  const items = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createAsset } = useCreate();
  const { mutate: updateAsset } = useUpdate();

  const todayStr = toBusinessDateString();

  const resetForm = () => {
    setAssetName('');
    setAssetCode('');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetName.trim()) {
      showToast('자산명을 입력해주세요.', 'error');
      return;
    }

    createAsset(
      {
        resource: 'fixed_assets',
        values: {
          assetCode: assetCode || `AST-${Date.now().toString().slice(-4)}`,
          assetName,
          category,
          acquisitionCost: Number(acquisitionCost),
          acquisitionDate,
          usefulLifeYears: Number(usefulLifeYears),
          salvageValue: Number(salvageValue),
          auditStatus: 'active_normal',
        },
      },
      {
        onSuccess: () => {
          showToast('고정자산이 장부에 등록되었습니다.', 'success');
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

  const handleStatusChange = (asset: FixedAssetItem, newStatus: AssetAuditStatus) => {
    updateAsset(
      {
        resource: 'fixed_assets',
        id: asset.id,
        values: {
          auditStatus: newStatus,
        },
      },
      {
        onSuccess: () => {
          showToast('실사 상태가 갱신되었습니다.', 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '상태 갱신 실패');
        },
      }
    );
  };

  const columns: ResponsiveColumn<FixedAssetItem>[] = [
    {
      key: 'assetCode',
      header: '관리번호',
      render: (asset) => <span className="font-mono text-slate-700">{asset.assetCode}</span>,
    },
    {
      key: 'assetName',
      header: '자산명 / 분류',
      render: (asset) => (
        <span className="font-medium text-slate-800">
          {asset.assetName}{' '}
          <span className="text-xs text-slate-500">({asset.category})</span>
        </span>
      ),
    },
    {
      key: 'acquisitionCost',
      header: '취득원가',
      render: (asset) => (
        <Money amount={asset.acquisitionCost} format="won" />
      ),
    },
    {
      key: 'usefulLifeYears',
      header: '월 상각액',
      render: (asset) => {
        const monthly = calculateMonthlyDepreciation(
          asset.acquisitionCost,
          asset.salvageValue,
          asset.usefulLifeYears
        );
        return (
          <span>
            <Money amount={monthly} format="won" /> / 월
          </span>
        );
      },
    },
    {
      key: 'acquisitionDate',
      header: '감가상각 누계',
      render: (asset) => {
        const dep = calculateAccumulatedDepreciation(
          asset.acquisitionCost,
          asset.salvageValue,
          asset.usefulLifeYears,
          asset.acquisitionDate,
          todayStr
        );
        return (
          <span className="text-sm">
            <Money amount={dep.accumulated} format="won" />
            <span className="text-slate-500 text-xs ml-1">({dep.elapsedMonths}개월)</span>
            {dep.isFullyDepreciated ? (
              <StatusBadge status="neutral" size="sm" className="ml-2">
                상각완료
              </StatusBadge>
            ) : null}
          </span>
        );
      },
    },
    {
      key: 'id',
      header: '현재 장부가액',
      render: (asset) => {
        const dep = calculateAccumulatedDepreciation(
          asset.acquisitionCost,
          asset.salvageValue,
          asset.usefulLifeYears,
          asset.acquisitionDate,
          todayStr
        );
        return (
          <Money amount={dep.bookValue} format="won" className="font-bold text-slate-900" />
        );
      },
    },
    {
      key: 'auditStatus',
      header: '실사 상태',
      render: (asset) => (
        <select
          value={asset.auditStatus}
          onChange={(e) => handleStatusChange(asset, e.target.value as AssetAuditStatus)}
          className={FORM_CONTROL_CLASS}
          aria-label={`${asset.assetName} 실사 상태`}
        >
          {AUDIT_STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {AUDIT_STATUS_META[status].label}
            </option>
          ))}
        </select>
      ),
    },
  ];

  const renderMobileCard = (asset: FixedAssetItem) => {
    const dep = calculateAccumulatedDepreciation(
      asset.acquisitionCost,
      asset.salvageValue,
      asset.usefulLifeYears,
      asset.acquisitionDate,
      todayStr
    );
    const meta = AUDIT_STATUS_META[asset.auditStatus];
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
        <div className="flex justify-between gap-2">
          <div>
            <p className="font-mono text-sm text-slate-600">{asset.assetCode}</p>
            <p className="font-semibold text-slate-900">{asset.assetName}</p>
          </div>
          <StatusBadge status={meta.tone} size="sm" dot>
            {meta.label}
          </StatusBadge>
        </div>
        <p className="text-sm font-bold text-slate-800">
          장부가액 <Money amount={dep.bookValue} format="won" />
        </p>
        <select
          value={asset.auditStatus}
          onChange={(e) => handleStatusChange(asset, e.target.value as AssetAuditStatus)}
          className={FORM_CONTROL_CLASS}
          aria-label={`${asset.assetName} 실사 상태`}
        >
          {AUDIT_STATUS_OPTIONS.map((status) => (
            <option key={status} value={status}>
              {AUDIT_STATUS_META[status].label}
            </option>
          ))}
        </select>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Package className="w-5 h-5" aria-hidden />}
        title="고정자산 감가상각 & 바코드 실사 대장"
        description="피아노, 피부관리 기기, 주방 설비 등 고가 자산의 취득원가, 내용연수, 월별 감가상각비 및 장부가치를 추적합니다."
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

      <StandardListView<FixedAssetItem>
        data={items}
        columns={columns}
        keyExtractor={(asset) => asset.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '자산명·관리번호 검색',
          searchFields: ['assetName', 'assetCode', 'category'],
        }}
        emptyState={{
          title: '등록된 고정자산이 없습니다',
          description: '취득 정보를 등록하면 감가상각과 실사 상태를 추적할 수 있습니다.',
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
        title="고정자산 등록"
        onSubmit={handleRegister}
        submitLabel="자산 등록"
        maxWidth="lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="자산 관리번호" htmlFor="asset-code">
            <Input
              id="asset-code"
              type="text"
              value={assetCode}
              onChange={(e) => setAssetCode(e.target.value)}
              placeholder="자동 채번 (미입력 시)"
              className="font-mono"
            />
          </FormField>
          <FormField label="자산/비품명" htmlFor="asset-name" required>
            <Input
              id="asset-name"
              type="text"
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder="예: 야마하 그랜드 피아노 C3X"
              required
            />
          </FormField>
          <FormField label="자산 분류" htmlFor="category">
            <Input
              id="category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="예: 악기, 시술기기, 냉장고"
            />
          </FormField>
          <FormField label="취득원가 (원)" htmlFor="acquisition-cost">
            <Input
              id="acquisition-cost"
              type="number"
              value={acquisitionCost}
              onChange={(e) => setAcquisitionCost(Number(e.target.value))}
              className="tabular-nums"
            />
          </FormField>
          <FormField label="취득일자" htmlFor="acquisition-date">
            <Input
              id="acquisition-date"
              type="date"
              value={acquisitionDate}
              onChange={(e) => setAcquisitionDate(e.target.value)}
            />
          </FormField>
          <FormField label="내용연수 (년)" htmlFor="useful-life">
            <Input
              id="useful-life"
              type="number"
              value={usefulLifeYears}
              onChange={(e) => setUsefulLifeYears(Number(e.target.value))}
              className="tabular-nums"
            />
          </FormField>
          <FormField label="상각완료 잔존/비망가 (원)" htmlFor="salvage-value">
            <Input
              id="salvage-value"
              type="number"
              value={salvageValue}
              onChange={(e) => setSalvageValue(Number(e.target.value))}
              className="tabular-nums"
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};