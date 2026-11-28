import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Building2, Plus } from 'lucide-react';
import {
  type VendorEvaluationRecord,
  type VendorTier,
  calculateCompositeScore,
  determineVendorTier,
} from '../domain/vendorScorecardEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  type ResponsiveColumn,
  type StatusBadgeTone,
} from '@/shared/components/ui';

const TIER_UI: Record<VendorTier, { label: string; tone: StatusBadgeTone }> = {
  A_EXCELLENT: { label: 'A (최우수)', tone: 'success' },
  B_GOOD: { label: 'B (우수)', tone: 'info' },
  C_AVERAGE: { label: 'C (보통)', tone: 'warning' },
  D_PROBATION: { label: 'D (재검토)', tone: 'danger' },
};

export const VendorScorecardListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [vendorCode, setVendorCode] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [category, setCategory] = useState('화훼/식물');
  const [deliveryPunctualityRate, setDeliveryPunctualityRate] = useState(95);
  const [defectRate, setDefectRate] = useState(2);
  const [priceScore, setPriceScore] = useState(4);
  const [csScore, setCsScore] = useState(5);
  const [period, setPeriod] = useState('2026-Q3');

  const { query } = useList<VendorEvaluationRecord>({
    resource: 'vendor_evaluations',
    pagination: { pageSize: 30 },
  });

  const items = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createEvaluation } = useCreate();

  const resetForm = () => {
    setVendorCode('');
    setVendorName('');
    setCategory('화훼/식물');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName.trim()) {
      showToast('거래처명을 입력해주세요.', 'error');
      return;
    }

    createEvaluation(
      {
        resource: 'vendor_evaluations',
        values: {
          vendorCode: vendorCode || `VND-${Date.now().toString().slice(-4)}`,
          vendorName,
          category,
          deliveryPunctualityRate: Number(deliveryPunctualityRate),
          defectRate: Number(defectRate),
          priceCompetitivenessScore: Number(priceScore),
          csResponsivenessScore: Number(csScore),
          evaluationPeriod: period,
        },
      },
      {
        onSuccess: () => {
          showToast('거래처 다면 평가가 등록되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '평가 등록 실패');
        },
      }
    );
  };

  const renderTierBadge = (tier: VendorTier) => {
    const meta = TIER_UI[tier];
    return (
      <StatusBadge status={meta.tone} dot size="sm">
        {meta.label}
      </StatusBadge>
    );
  };

  const columns: ResponsiveColumn<VendorEvaluationRecord>[] = [
    {
      key: 'vendorCode',
      header: '거래처 코드',
      render: (r) => <span className="font-mono text-slate-800">{r.vendorCode}</span>,
    },
    {
      key: 'vendorName',
      header: '거래처명 / 분류',
      render: (r) => (
        <span className="font-medium text-slate-900">
          {r.vendorName} <span className="text-xs font-normal text-slate-500">({r.category})</span>
        </span>
      ),
    },
    {
      key: 'evaluationPeriod',
      header: '평가 기간',
      render: (r) => <span className="text-slate-700">{r.evaluationPeriod}</span>,
    },
    {
      key: 'deliveryPunctualityRate',
      header: '납기준수 / 불량률',
      render: (r) => (
        <span className="text-sm text-slate-700 tabular-nums">
          준수 {r.deliveryPunctualityRate}% / 불량 {r.defectRate}%
        </span>
      ),
    },
    {
      key: 'priceCompetitivenessScore',
      header: '단가 / CS 평점',
      render: (r) => (
        <span className="text-sm text-slate-700">
          단가 {r.priceCompetitivenessScore}점 / CS {r.csResponsivenessScore}점
        </span>
      ),
    },
    {
      key: 'composite',
      header: '종합 점수',
      render: (r) => {
        const score = calculateCompositeScore(
          r.deliveryPunctualityRate,
          r.defectRate,
          r.priceCompetitivenessScore,
          r.csResponsivenessScore
        );
        return <span className="font-bold text-slate-900 tabular-nums">{score}점</span>;
      },
    },
    {
      key: 'tier',
      header: '파트너 등급',
      render: (r) => {
        const score = calculateCompositeScore(
          r.deliveryPunctualityRate,
          r.defectRate,
          r.priceCompetitivenessScore,
          r.csResponsivenessScore
        );
        return renderTierBadge(determineVendorTier(score));
      },
    },
  ];

  const renderMobileCard = (record: VendorEvaluationRecord) => {
    const score = calculateCompositeScore(
      record.deliveryPunctualityRate,
      record.defectRate,
      record.priceCompetitivenessScore,
      record.csResponsivenessScore
    );
    const tier = determineVendorTier(score);
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 shadow-2xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-mono text-xs text-slate-500">{record.vendorCode}</p>
            <p className="font-semibold text-slate-900">{record.vendorName}</p>
            <p className="text-xs text-slate-500">{record.category}</p>
          </div>
          {renderTierBadge(tier)}
        </div>
        <p className="text-sm font-bold text-slate-900">종합 {score}점</p>
        <p className="text-xs text-slate-600">
          납기 {record.deliveryPunctualityRate}% · 불량 {record.defectRate}%
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Building2 className="w-5 h-5" aria-hidden />}
        title="거래처 공급업체 다면 평가표"
        description="납기 준수율, 불량률, 단가 및 CS 점수를 가중 종합 평가합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            평가 등록
          </Button>
        }
      />

      <StandardListView<VendorEvaluationRecord>
        data={items}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '거래처명·코드·분류 검색',
          searchFields: ['vendorName', 'vendorCode', 'category'],
        }}
        emptyState={{
          title: '등록된 거래처 평가 내역이 없습니다',
          description: '공급업체 평가를 등록하면 파트너 등급을 자동 산출합니다.',
          actionLabel: '평가 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="거래처 평가 등록"
        onSubmit={handleRegister}
        submitLabel="등록"
        maxWidth="2xl"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="거래처 관리코드" htmlFor="vendor-code">
            <Input
              id="vendor-code"
              type="text"
              value={vendorCode}
              onChange={(e) => setVendorCode(e.target.value)}
              placeholder="자동 채번 (미입력 시)"
            />
          </FormField>
          <FormField label="거래처명" htmlFor="vendor-name" required>
            <Input
              id="vendor-name"
              type="text"
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="예: 서울화훼종묘협동조합"
              required
            />
          </FormField>
          <FormField label="품목 분류" htmlFor="category" required>
            <Input
              id="category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            />
          </FormField>
          <FormField label="평가 분기/기간" htmlFor="period" required>
            <Input id="period" type="text" value={period} onChange={(e) => setPeriod(e.target.value)} required />
          </FormField>
          <FormField label="납기 준수율 (%)" htmlFor="punctuality" required>
            <Input
              id="punctuality"
              type="number"
              min={0}
              max={100}
              value={deliveryPunctualityRate}
              onChange={(e) => setDeliveryPunctualityRate(Number(e.target.value))}
              required
            />
          </FormField>
          <FormField label="불량/파손율 (%)" htmlFor="defect" required>
            <Input
              id="defect"
              type="number"
              min={0}
              max={100}
              value={defectRate}
              onChange={(e) => setDefectRate(Number(e.target.value))}
              required
            />
          </FormField>
          <FormField label="단가 경쟁력 (1~5)" htmlFor="price-score" required>
            <Input
              id="price-score"
              type="number"
              min={1}
              max={5}
              value={priceScore}
              onChange={(e) => setPriceScore(Number(e.target.value))}
              required
            />
          </FormField>
          <FormField label="CS 응대 (1~5)" htmlFor="cs-score" required>
            <Input
              id="cs-score"
              type="number"
              min={1}
              max={5}
              value={csScore}
              onChange={(e) => setCsScore(Number(e.target.value))}
              required
            />
          </FormField>
        </div>
      </FormModal>
    </div>
  );
};