import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Palette, Plus } from 'lucide-react';
import { showToast } from '@/shared/feedback/uiFeedback';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Button,
  FormField,
  Input,
  StatusBadge,
  Money,
  type ResponsiveColumn,
} from '@/shared/components/ui';
import {
  type ArtExhibitionPiece,
  calculateMonthlyRentalTotal,
  calculateTotalInsuredValue,
} from '../domain/exhibitionCurationEngine';
import { toBusinessDateString } from '@/shared/utils/localDate';

export const ExhibitionCurationListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { query } = useList<ArtExhibitionPiece>({
    resource: 'art_exhibitions',
  });
  const items = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createPiece } = useCreate();

  const [title, setTitle] = useState('');
  const [artistName, setArtistName] = useState('');
  const [artworkCode, setArtworkCode] = useState('');
  const [medium, setMedium] = useState('');
  const [zoneLocation, setZoneLocation] = useState('1층 로비');
  const [insuranceValue, setInsuranceValue] = useState(10000000);
  const [rentalFeeMonthly, setRentalFeeMonthly] = useState(200000);
  const [endDate, setEndDate] = useState('2026-12-31');

  const monthlyTotal = calculateMonthlyRentalTotal(items);
  const totalInsured = calculateTotalInsuredValue(items);

  const resetForm = () => {
    setTitle('');
    setArtistName('');
    setArtworkCode('');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !artistName.trim()) {
      showToast('작품명과 작가명을 입력해주세요.', 'error');
      return;
    }

    createPiece(
      {
        resource: 'art_exhibitions',
        values: {
          artworkCode: artworkCode || `ART-${Date.now().toString().slice(-4)}`,
          title,
          artistName,
          medium: medium || '캔버스 혼합매체',
          dimensions: '규격협의',
          zoneLocation,
          insuranceValue: Number(insuranceValue),
          rentalFeeMonthly: Number(rentalFeeMonthly),
          status: 'on_display',
          startDate: toBusinessDateString(),
          endDate,
        },
      },
      {
        onSuccess: () => {
          showToast('예술품 전시/렌탈 정보가 등록되었습니다.', 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
      }
    );
  };

  const columns: ResponsiveColumn<ArtExhibitionPiece>[] = [
    {
      key: 'artworkCode',
      header: '관리번호',
      render: (piece) => <span className="font-mono text-xs text-slate-500">{piece.artworkCode}</span>,
    },
    {
      key: 'title',
      header: '작품명 / 작가',
      render: (piece) => (
        <span className="font-semibold text-slate-900">
          {piece.title}{' '}
          <span className="text-slate-500 text-xs font-normal">({piece.artistName})</span>
        </span>
      ),
    },
    {
      key: 'medium',
      header: '매체 / 규격',
      render: (piece) => <span className="text-slate-600 text-xs">{piece.medium}</span>,
    },
    {
      key: 'zoneLocation',
      header: '전시 위치',
      render: (piece) => <span className="text-slate-700">{piece.zoneLocation}</span>,
    },
    {
      key: 'status',
      header: '상태',
      render: (piece) =>
        piece.status === 'on_display' ? (
          <StatusBadge status="success" size="sm" dot>
            전시 중
          </StatusBadge>
        ) : (
          <StatusBadge status="neutral" size="sm">
            {piece.status}
          </StatusBadge>
        ),
    },
    {
      key: 'rentalFeeMonthly',
      header: '월 렌탈료',
      align: 'right',
      render: (piece) => (
        <Money amount={piece.rentalFeeMonthly} format="won" className="text-slate-700" />
      ),
    },
    {
      key: 'insuranceValue',
      header: '보험가액',
      align: 'right',
      render: (piece) => (
        <Money amount={piece.insuranceValue} format="won" className="text-slate-600" />
      ),
    },
    {
      key: 'endDate',
      header: '전시 기한',
      render: (piece) => <span className="text-xs font-mono text-slate-500">~ {piece.endDate}</span>,
    },
  ];

  const renderMobileCard = (piece: ArtExhibitionPiece) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
      <div className="flex justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{piece.title}</p>
          <p className="text-xs text-slate-500">{piece.artistName}</p>
        </div>
        {piece.status === 'on_display' ? (
          <StatusBadge status="success" size="sm" dot>
            전시 중
          </StatusBadge>
        ) : (
          <StatusBadge status="neutral" size="sm">
            {piece.status}
          </StatusBadge>
        )}
      </div>
      <p className="text-xs text-slate-600">{piece.zoneLocation}</p>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Palette className="w-5 h-5" aria-hidden />}
        title="원내 작품 전시·아트 렌탈 및 캡션 대장"
        description="시설 내 갤러리/로비 전시 작품의 렌탈 비용, 위치, 보험평가액 및 만료 일정을 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            작품 등록
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="text-sm text-slate-600">전시 중 월간 렌탈료 총액</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            <Money amount={monthlyTotal} format="won" className="text-2xl" /> / 월
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="text-sm text-slate-600">원내 보관/전시 총 보험평가액</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            <Money amount={totalInsured} format="won" className="text-2xl" />
          </div>
        </div>
      </div>

      <StandardListView<ArtExhibitionPiece>
        data={items}
        columns={columns}
        keyExtractor={(piece) => piece.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '전시 등록된 예술품이 없습니다',
          description: '신규 작품 정보를 등록하여 전시 및 렌탈 관리를 시작하세요.',
          actionLabel: '작품 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="전시 작품 등록"
        description="작품 정보·렌탈료·보험가액 및 전시 일정을 입력합니다."
        onSubmit={handleRegister}
        submitLabel="작품 등록"
        maxWidth="lg"
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="작품 관리번호" htmlFor="artwork-code">
            <Input
              id="artwork-code"
              type="text"
              value={artworkCode}
              onChange={(e) => setArtworkCode(e.target.value)}
              placeholder="자동 채번 (미입력 시)"
            />
          </FormField>
          <FormField label="전시 구역" htmlFor="zone-location">
            <Input
              id="zone-location"
              type="text"
              value={zoneLocation}
              onChange={(e) => setZoneLocation(e.target.value)}
              placeholder="예: 1층 메인 로비"
            />
          </FormField>
        </div>
        <FormField label="작품명" htmlFor="title" required>
          <Input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="예: 푸른 잔향"
            required
          />
        </FormField>
        <FormField label="작가명" htmlFor="artist-name" required>
          <Input
            id="artist-name"
            type="text"
            value={artistName}
            onChange={(e) => setArtistName(e.target.value)}
            placeholder="예: 이우환"
            required
          />
        </FormField>
        <FormField label="기법 / 매체" htmlFor="medium">
          <Input
            id="medium"
            type="text"
            value={medium}
            onChange={(e) => setMedium(e.target.value)}
            placeholder="예: 유채, 청동, 판화"
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="월 렌탈료 (원)" htmlFor="rental-fee">
            <Input
              id="rental-fee"
              type="number"
              value={rentalFeeMonthly}
              onChange={(e) => setRentalFeeMonthly(Number(e.target.value))}
            />
          </FormField>
          <FormField label="보험 평가액 (원)" htmlFor="insurance-value">
            <Input
              id="insurance-value"
              type="number"
              value={insuranceValue}
              onChange={(e) => setInsuranceValue(Number(e.target.value))}
            />
          </FormField>
        </div>
        <FormField label="전시 종료 예정일" htmlFor="end-date">
          <Input id="end-date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </FormField>
      </FormModal>
    </div>
  );
};