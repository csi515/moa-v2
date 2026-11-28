import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { KeyRound, Plus, ShieldAlert, RotateCw } from 'lucide-react';
import {
  checkPinRotationNeeded,
  checkoutKey,
  returnKey,
  type AccessKeyRecord,
  type KeyType,
} from '../domain/keyAccessEngine';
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

const KEY_STATE_META: Record<AccessKeyRecord['current_state'], { label: string; tone: StatusBadgeTone }> = {
  AVAILABLE: { label: '보관중 (대여가능)', tone: 'success' },
  CHECKED_OUT: { label: '대여 불출중', tone: 'danger' },
  LOST: { label: '분실 신고', tone: 'warning' },
};

export const KeyAccessListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [keyType, setKeyType] = useState<KeyType>('PHYSICAL_KEY');
  const [location, setLocation] = useState('본관 2층');
  const [rotationDays, setRotationDays] = useState(90);

  const [borrowModalOpen, setBorrowModalOpen] = useState(false);
  const [selectedKey, setSelectedKey] = useState<AccessKeyRecord | null>(null);
  const [borrowerName, setBorrowerName] = useState('');
  const [purpose, setPurpose] = useState('');

  const { query } = useList<AccessKeyRecord>({
    resource: 'access_keys',
    sorters: [{ field: 'name', order: 'asc' }],
    pagination: { pageSize: 20 },
  });

  const keys = query?.data?.data ?? [];
  const isLoading = Boolean(query?.isLoading);
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createKey } = useCreate();
  const { mutate: updateKey } = useUpdate();

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('열쇠/도어락 식별명을 입력해 주세요.', 'error');
      return;
    }

    createKey(
      {
        resource: 'access_keys',
        values: {
          name: name.trim(),
          key_type: keyType,
          location: location.trim(),
          current_state: 'AVAILABLE',
          last_pin_changed_at: keyType === 'DIGITAL_DOORLOCK' ? new Date().toISOString() : undefined,
          pin_rotation_days: rotationDays,
        },
      },
      {
        onSuccess: () => {
          showToast(`[${name}] 열쇠 대장에 등록되었습니다.`, 'success');
          setIsModalOpen(false);
          setName('');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '등록 실패');
        },
      }
    );
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedKey) return;
    const res = checkoutKey(selectedKey.current_state, borrowerName, purpose);
    if (!res.isAllowed) {
      showToast(res.error || '대여 불가', 'error');
      return;
    }

    updateKey(
      {
        resource: 'access_keys',
        id: selectedKey.id,
        values: {
          current_state: 'CHECKED_OUT',
          borrower_name: borrowerName.trim(),
          borrow_purpose: purpose.trim(),
          borrowed_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`[${selectedKey.name}] ${borrowerName}님께 불출 완료`, 'success');
          setBorrowModalOpen(false);
          setSelectedKey(null);
          setBorrowerName('');
          setPurpose('');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '불출 실패');
        },
      }
    );
  };

  const handleReturn = (keyRecord: AccessKeyRecord) => {
    const res = returnKey(keyRecord.current_state);
    if (!res.isAllowed) {
      showToast(res.error || '반납 불가', 'error');
      return;
    }

    updateKey(
      {
        resource: 'access_keys',
        id: keyRecord.id,
        values: {
          current_state: 'AVAILABLE',
          borrower_name: null,
          borrow_purpose: null,
          borrowed_at: null,
        },
      },
      {
        onSuccess: () => {
          showToast(`[${keyRecord.name}] 반납 처리 완료`, 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '반납 실패');
        },
      }
    );
  };

  const handleRotatePin = (keyRecord: AccessKeyRecord) => {
    updateKey(
      {
        resource: 'access_keys',
        id: keyRecord.id,
        values: {
          last_pin_changed_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          showToast(`[${keyRecord.name}] 도어락 비밀번호 변경 이력이 갱신되었습니다.`, 'success');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '갱신 실패');
        },
      }
    );
  };

  const renderStateBadge = (state: AccessKeyRecord['current_state']) => {
    const meta = KEY_STATE_META[state];
    return (
      <StatusBadge status={meta.tone} size="sm" dot>
        {meta.label}
      </StatusBadge>
    );
  };

  const renderPinStatus = (k: AccessKeyRecord) => {
    if (k.key_type !== 'DIGITAL_DOORLOCK') {
      return <span className="text-xs text-slate-300">-</span>;
    }
    const pinCheck = checkPinRotationNeeded(k.last_pin_changed_at, k.pin_rotation_days);
    if (pinCheck.needsRotation) {
      return (
        <span className="text-xs text-rose-700 font-bold inline-flex items-center gap-1">
          <ShieldAlert className="w-3.5 h-3.5" aria-hidden />
          교체 요망 ({pinCheck.daysElapsed}일)
        </span>
      );
    }
    return <span className="text-xs text-slate-500">안전 ({pinCheck.daysElapsed}일)</span>;
  };

  const renderActions = (k: AccessKeyRecord) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {k.key_type === 'PHYSICAL_KEY' && k.current_state === 'AVAILABLE' ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          onClick={() => {
            setSelectedKey(k);
            setBorrowModalOpen(true);
          }}
        >
          대여 불출
        </Button>
      ) : null}
      {k.key_type === 'PHYSICAL_KEY' && k.current_state === 'CHECKED_OUT' ? (
        <Button type="button" variant="success" size="sm" className="min-h-11" onClick={() => handleReturn(k)}>
          반납 확인
        </Button>
      ) : null}
      {k.key_type === 'DIGITAL_DOORLOCK' ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          leftIcon={<RotateCw className="w-3 h-3" aria-hidden />}
          onClick={() => handleRotatePin(k)}
        >
          비번 변경 완료
        </Button>
      ) : null}
    </div>
  );

  const columns: ResponsiveColumn<AccessKeyRecord>[] = [
    { key: 'name', header: '식별 명칭', render: (k) => <span className="font-semibold text-slate-900">{k.name}</span> },
    {
      key: 'key_type',
      header: '종류',
      render: (k) => (
        <span className="text-xs">{k.key_type === 'PHYSICAL_KEY' ? '물리 열쇠' : '디지털 도어락'}</span>
      ),
    },
    { key: 'location', header: '보관 위치', render: (k) => <span className="text-slate-500">{k.location}</span> },
    { key: 'current_state', header: '현재 상태', render: (k) => renderStateBadge(k.current_state) },
    {
      key: 'borrower_name',
      header: '대여자 / 용도',
      render: (k) =>
        k.borrower_name ? (
          <span className="text-xs">
            <strong>{k.borrower_name}</strong> ({k.borrow_purpose || '용도미기재'})
          </span>
        ) : (
          <span className="text-xs text-slate-400">-</span>
        ),
    },
    { key: 'pin_rotation', header: 'PIN 교체', render: (k) => renderPinStatus(k) },
    { key: 'actions', header: '작업', align: 'right', render: (k) => renderActions(k) },
  ];

  const renderMobileCard = (k: AccessKeyRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{k.name}</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {k.key_type === 'PHYSICAL_KEY' ? '물리 열쇠' : '디지털 도어락'} · {k.location}
          </p>
        </div>
        {renderStateBadge(k.current_state)}
      </div>
      {k.borrower_name ? (
        <p className="text-xs">
          {k.borrower_name} ({k.borrow_purpose || '용도미기재'})
        </p>
      ) : null}
      {renderPinStatus(k)}
      <div className="pt-2 border-t border-slate-100">{renderActions(k)}</div>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<KeyRound className="w-5 h-5" aria-hidden />}
        title="물리 열쇠 대여 및 도어락 비밀번호 교체 대장"
        description="마스터키/창고 열쇠 불출·반납 현황과 디지털 도어락 비밀번호 정기 교체 주기를 관리합니다."
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            className="min-h-11"
            leftIcon={<Plus className="w-4 h-4" aria-hidden />}
            onClick={() => setIsModalOpen(true)}
          >
            신규 열쇠/도어락 등록
          </Button>
        }
      />

      <StandardListView<AccessKeyRecord>
        data={keys}
        columns={columns}
        keyExtractor={(k) => k.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '등록된 열쇠/도어락이 없습니다',
          description: '열쇠와 도어락을 등록해 대여·PIN 교체 주기를 관리하세요.',
          actionLabel: '신규 열쇠/도어락 등록',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={borrowModalOpen}
        onClose={() => {
          setBorrowModalOpen(false);
          setSelectedKey(null);
          setBorrowerName('');
          setPurpose('');
        }}
        title={selectedKey ? `[${selectedKey.name}] 대여 불출` : '대여 불출'}
        description="대여자와 사용 목적을 기록합니다."
        onSubmit={handleCheckout}
        submitLabel="불출 확인"
        maxWidth="sm"
      >
        <FormField label="대여자 성명" htmlFor="key-borrower" required>
          <Input
            id="key-borrower"
            type="text"
            value={borrowerName}
            onChange={(e) => setBorrowerName(e.target.value)}
            placeholder="예: 최강사"
            required
          />
        </FormField>
        <FormField label="사용 목적" htmlFor="key-purpose" required>
          <Input
            id="key-purpose"
            type="text"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="예: 주말 연습실 청소"
            required
          />
        </FormField>
      </FormModal>

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setName('');
        }}
        title="신규 열쇠/도어락 등록"
        description="식별명과 보관 위치를 입력합니다."
        onSubmit={handleCreate}
        submitLabel="등록"
        maxWidth="md"
      >
        <FormField label="식별 명칭" htmlFor="key-name" required>
          <Input
            id="key-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 지하 창고 마스터키"
            required
          />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="구분" htmlFor="key-type" required>
            <select
              id="key-type"
              value={keyType}
              onChange={(e) => setKeyType(e.target.value as KeyType)}
              className={FORM_CONTROL_CLASS}
            >
              <option value="PHYSICAL_KEY">물리 열쇠</option>
              <option value="DIGITAL_DOORLOCK">디지털 도어락 PIN</option>
            </select>
          </FormField>
          <FormField label="보관/설치 위치" htmlFor="key-location">
            <Input
              id="key-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </FormField>
        </div>
        {keyType === 'DIGITAL_DOORLOCK' ? (
          <FormField label="비밀번호 교체 권장 주기(일)" htmlFor="key-rotation-days">
            <Input
              id="key-rotation-days"
              type="number"
              value={rotationDays}
              onChange={(e) => setRotationDays(Number(e.target.value))}
            />
          </FormField>
        ) : null}
      </FormModal>
    </div>
  );
};