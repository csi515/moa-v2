import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Gauge, Plus } from 'lucide-react';
import {
  evaluateDeviceCalibration,
  validateDeviceInput,
  type CalibrationDeviceRecord,
  type CalibrationStatus,
} from '../domain/calibrationEngine';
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

const CALIBRATION_STATUS_META: Record<CalibrationStatus, { label: string; tone: StatusBadgeTone }> = {
  CALIBRATED_VALID: { label: '교정 유효', tone: 'success' },
  WARNING_EXPIRING_SOON: { label: '만료 임박', tone: 'warning' },
  EXPIRED_OVERDUE: { label: '기한 경과', tone: 'danger' },
  OUT_OF_TOLERANCE: { label: '오차 불합격', tone: 'danger' },
};

export const CalibrationListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deviceName, setDeviceName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [location, setLocation] = useState('1층 상담실');
  const [lastCalibratedAt, setLastCalibratedAt] = useState('2026-04-01');
  const [cycleMonths, setCycleMonths] = useState(12);
  const [measuredError, setMeasuredError] = useState(0.5);
  const [maxTolerance, setMaxTolerance] = useState(2.0);
  const [certNumber, setCertNumber] = useState('');

  const { query } = useList<CalibrationDeviceRecord>({
    resource: 'calibration_devices',
    sorters: [{ field: 'next_calibration_due', order: 'asc' }],
    pagination: { pageSize: 20 },
  });

  const devices = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createDevice } = useCreate();

  const resetForm = () => {
    setDeviceName('');
    setSerialNumber('');
    setCertNumber('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateDeviceInput(deviceName, serialNumber);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    const evalRes = evaluateDeviceCalibration(
      lastCalibratedAt,
      cycleMonths,
      measuredError,
      maxTolerance,
      new Date()
    );

    createDevice(
      {
        resource: 'calibration_devices',
        values: {
          device_name: deviceName.trim(),
          serial_number: serialNumber.trim(),
          location: location.trim(),
          last_calibrated_at: lastCalibratedAt,
          next_calibration_due: evalRes.nextDue,
          measured_error_percent: measuredError,
          tolerance_max_percent: maxTolerance,
          certificate_number: certNumber.trim() || undefined,
          status: evalRes.status,
          calibrated_by: '한국산업기술시험원',
        },
      },
      {
        onSuccess: () => {
          showToast(`[${deviceName}] 계측기 교정 대장 등록 완료`, 'success');
          setIsModalOpen(false);
          resetForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '장비 등록 실패');
        },
      }
    );
  };

  const renderStatusBadge = (status: CalibrationStatus) => {
    const meta = CALIBRATION_STATUS_META[status];
    return (
      <StatusBadge status={meta.tone} dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const columns: ResponsiveColumn<CalibrationDeviceRecord>[] = [
    {
      key: 'device_name',
      header: '장비명',
      render: (d) => <span className="font-semibold text-slate-900">{d.device_name}</span>,
    },
    {
      key: 'serial_number',
      header: '제조번호(S/N)',
      render: (d) => <span className="font-mono text-xs text-slate-500">{d.serial_number}</span>,
    },
    {
      key: 'location',
      header: '설치 위치',
      render: (d) => <span className="text-slate-600">{d.location}</span>,
    },
    {
      key: 'measured_error_percent',
      header: '오차율 / 허용한도',
      align: 'center',
      render: (d) => (
        <span className="font-mono">
          <span className="font-bold text-slate-700">{d.measured_error_percent}%</span>
          <span className="text-xs text-slate-400"> (한도: ±{d.tolerance_max_percent}%)</span>
        </span>
      ),
    },
    {
      key: 'last_calibrated_at',
      header: '최근 교정일',
      render: (d) => <span className="text-xs font-mono text-slate-400">{d.last_calibrated_at}</span>,
    },
    {
      key: 'next_calibration_due',
      header: '차기 교정 만료일',
      render: (d) => <span className="font-semibold font-mono text-slate-800">{d.next_calibration_due}</span>,
    },
    {
      key: 'status',
      header: '상태',
      align: 'center',
      render: (d) => renderStatusBadge(d.status),
    },
  ];

  const renderMobileCard = (device: CalibrationDeviceRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{device.device_name}</p>
          <p className="text-xs font-mono text-slate-500 mt-0.5">{device.serial_number}</p>
          <p className="text-xs text-slate-500 mt-1">{device.location}</p>
        </div>
        {renderStatusBadge(device.status)}
      </div>
      <p className="text-xs text-slate-600">
        차기 만료: <span className="font-mono font-semibold">{device.next_calibration_due}</span>
      </p>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Gauge className="w-5 h-5" aria-hidden />}
        title="정밀 계측기·의료장비 정기 검교정 대장"
        description="체성분분석기, 정밀 저울, 레이저 기기의 허용 오차 검증 및 정기 교정 유효 기한을 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 계측 장비 등록
          </Button>
        }
      />

      <StandardListView<CalibrationDeviceRecord>
        data={devices}
        columns={columns}
        keyExtractor={(d) => d.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 정밀 계측기가 없습니다',
          description: '새로운 계측기 및 교정 주기 정보를 등록하여 관리하세요.',
          actionLabel: '신규 계측 장비 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title="신규 정밀 계측기 교정 대장 등록"
        description="장비 정보와 교정 주기·오차율을 입력합니다."
        onSubmit={handleCreate}
        submitLabel="장비 등록"
        maxWidth="md"
      >
        <FormField label="장비명" htmlFor="device-name" required>
          <Input
            id="device-name"
            type="text"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            placeholder="예: 인바디 770 체성분분석기"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="제조번호 (S/N)" htmlFor="serial-number" required>
            <Input
              id="serial-number"
              type="text"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="예: IB-88120"
              className="font-mono"
              required
            />
          </FormField>
          <FormField label="설치 위치" htmlFor="location">
            <Input
              id="location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="최근 교정일" htmlFor="last-calibrated" required>
            <Input
              id="last-calibrated"
              type="date"
              value={lastCalibratedAt}
              onChange={(e) => setLastCalibratedAt(e.target.value)}
              required
            />
          </FormField>
          <FormField label="교정 주기 (개월)" htmlFor="cycle-months">
            <Input
              id="cycle-months"
              type="number"
              value={cycleMonths}
              onChange={(e) => setCycleMonths(Number(e.target.value))}
            />
          </FormField>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="실측 오차율 (%)" htmlFor="measured-error">
            <Input
              id="measured-error"
              type="number"
              step="0.1"
              value={measuredError}
              onChange={(e) => setMeasuredError(Number(e.target.value))}
              className="font-bold"
            />
          </FormField>
          <FormField label="허용 최대오차 (±%)" htmlFor="max-tolerance">
            <Input
              id="max-tolerance"
              type="number"
              step="0.1"
              value={maxTolerance}
              onChange={(e) => setMaxTolerance(Number(e.target.value))}
              className="font-bold"
            />
          </FormField>
        </div>
        <FormField label="교정성적서 번호 (선택)" htmlFor="cert-number">
          <Input
            id="cert-number"
            type="text"
            value={certNumber}
            onChange={(e) => setCertNumber(e.target.value)}
            placeholder="예: KTL-2026-CAL-1044"
            className="font-mono"
          />
        </FormField>
      </FormModal>
    </div>
  );
};