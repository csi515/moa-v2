import React, { useState } from 'react';
import { Button, Input, Modal, StatusBadge, StandardDataTable } from '@/shared/components/ui';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { todayIsoLocal } from '@/shared/utils/localDate';
import {
  normalizeVehicleNumber,
  renderParkingPassSvg,
  formatParkingNotificationText,
  type ParkingBatchItem,
  type ParkingRegistrationItem,
} from '../domain/parkingValidatorEngine';

export const ParkingValidatorView: React.FC = () => {
  const [selectedReg, setSelectedReg] = useState<ParkingRegistrationItem | null>(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 차량 등록 폼
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [visitorName, setVisitorName] = useState('');
  const [visitorRole, setVisitorRole] = useState('학부모');
  const [purpose, setPurpose] = useState('회원·고객 방문');
  const [freeMinutes, setFreeMinutes] = useState(60);

  // 주차권 배치(입고) 폼
  const [batchName, setBatchName] = useState('2026년 10월 1차 구매');
  const [ticketMinutes, setTicketMinutes] = useState(60);
  const [purchasedQty, setPurchasedQty] = useState(100);
  const [unitCost, setUnitCost] = useState(1000);

  // 1. 주차 등록 내역
  const { query: regQuery } = useList<ParkingRegistrationItem>({
    resource: 'parking_registrations',
    pagination: { pageSize: 50 },
  });

  // 2. 주차권 재고 배치 목록
  const { query: batchQuery } = useList<ParkingBatchItem>({
    resource: 'parking_batches',
    pagination: { pageSize: 20 },
  });

  const { mutate: createReg } = useCreate<ParkingRegistrationItem>();
  const { mutate: createBatch } = useCreate<ParkingBatchItem>();
  const { mutate: updateReg } = useUpdate<ParkingRegistrationItem>();

  const registrations = (regQuery?.data?.data as ParkingRegistrationItem[]) || [];
  const batches = (batchQuery?.data?.data as ParkingBatchItem[]) || [];

  // 전체 잔여 주차권 수량 계산
  const totalPurchased = batches.reduce((acc, b) => acc + (b.purchasedQuantity || 0), 0);
  const totalUsed = batches.reduce((acc, b) => acc + (b.usedQuantity || 0), 0);
  const remainingTickets = Math.max(0, totalPurchased - totalUsed);

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleNumber.trim() || !visitorName.trim()) return;

    const normalized = normalizeVehicleNumber(vehicleNumber);
    const activeBatch = batches.find((b) => (b.purchasedQuantity - b.usedQuantity) > 0);

    setIsSubmitting(true);
    createReg(
      {
        resource: 'parking_registrations',
        values: {
          vehicle_number: normalized,
          visitor_name: visitorName,
          visitor_role: visitorRole,
          purpose,
          free_minutes: freeMinutes,
          tickets_used: 1,
          batch_id: activeBatch?.id || null,
          status: 'active',
          registered_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          setIsSubmitting(false);
          setShowRegisterModal(false);
          setVehicleNumber('');
          setVisitorName('');
          regQuery?.refetch();
          batchQuery?.refetch();
        },
        onError: () => {
          setIsSubmitting(false);
        },
      }
    );
  };

  const handleBatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchName.trim()) return;

    setIsSubmitting(true);
    createBatch(
      {
        resource: 'parking_batches',
        values: {
          batch_name: batchName,
          allocated_minutes: ticketMinutes,
          purchased_quantity: purchasedQty,
          used_quantity: 0,
          unit_cost: unitCost,
          purchased_date: todayIsoLocal(),
        },
      },
      {
        onSuccess: () => {
          setIsSubmitting(false);
          setShowBatchModal(false);
          batchQuery?.refetch();
        },
        onError: () => {
          setIsSubmitting(false);
        },
      }
    );
  };

  const handleExitStatus = (regId: string) => {
    updateReg(
      {
        resource: 'parking_registrations',
        id: regId,
        values: {
          status: 'exited',
        },
      },
      {
        onSuccess: () => {
          regQuery?.refetch();
          if (selectedReg && selectedReg.id === regId) {
            setSelectedReg({ ...selectedReg, status: 'exited' });
          }
        },
      }
    );
  };

  const handleCopyNotice = (reg: ParkingRegistrationItem) => {
    const text = formatParkingNotificationText(reg, reg.freeMinutes);
    navigator.clipboard.writeText(text).then(() => {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    });
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: '0 0 8px 0' }}>🅿️ 고객 무료 주차 등록 & 상가 주차권 정산기</h1>
          <p style={{ color: '#64748b', margin: 0 }}>
            내방 고객의 차량 번호를 등록하고 무료 주차권을 즉시 차감 지급하며, 관리사무소 정산 내역을 투명하게 대조합니다.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowBatchModal(true)}
          >
            + 주차권 입고 등록
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShowRegisterModal(true)}
          >
            + 신규 차량 주차 등록
          </Button>
        </div>
      </div>

      {/* 상단 주차권 재고 현황 카드 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <div style={{ background: '#fff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 'bold' }}>잔여 주차권 재고</div>
          <div style={{ fontSize: '26px', fontWeight: 'bold', color: remainingTickets < 20 ? '#dc2626' : '#16a34a' }}>
            {remainingTickets}장
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>총 구매 {totalPurchased}장 / 사용 {totalUsed}장</div>
        </div>

        <div style={{ background: '#fff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 'bold' }}>오늘 등록된 차량</div>
          <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#0f172a' }}>
            {registrations.filter((r) => r.registeredAt?.slice(0, 10) === todayIsoLocal()).length}대
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>전체 누적 {registrations.length}대</div>
        </div>

        <div style={{ background: '#fff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 'bold' }}>현재 주차 중 (미출차)</div>
          <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#0284c7' }}>
            {registrations.filter((r) => r.status === 'active').length}대
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>출차 시 출차 완료 처리 지원</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedReg ? '1fr 380px' : '1fr', gap: '24px' }}>
        <div>
          <StandardDataTable
            data={registrations}
            keyExtractor={(reg) => reg.id}
            emptyTitle="등록된 차량 내역이 없습니다."
            onRowClick={(reg) => setSelectedReg(reg)}
            columns={[
              {
                key: 'vehicleNumber',
                header: '차량 번호',
                render: (reg) => <span className="font-bold text-slate-900">{reg.vehicleNumber}</span>,
              },
              {
                key: 'visitorName',
                header: '방문자',
                render: (reg) => (
                  <span className="text-slate-700">
                    {reg.visitorName} ({reg.visitorRole})
                  </span>
                ),
              },
              {
                key: 'purpose',
                header: '방문 목적',
                render: (reg) => <span className="text-slate-600">{reg.purpose}</span>,
              },
              {
                key: 'freeMinutes',
                header: '할인 시간',
                render: (reg) => (
                  <span className="font-bold text-sky-600">
                    {reg.freeMinutes}분 무료 ({reg.ticketsUsed}장)
                  </span>
                ),
              },
              {
                key: 'status',
                header: '상태',
                render: (reg) => (
                  <StatusBadge status={reg.status === 'active' ? 'success' : 'neutral'} size="sm">
                    {reg.status === 'active' ? '주차 중' : '출차 완료'}
                  </StatusBadge>
                ),
              },
              {
                key: 'actions',
                header: '관리',
                render: (reg) => (
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopyNotice(reg)}
                    >
                      {copySuccess ? '복사됨!' : '안내문 복사'}
                    </Button>
                    {reg.status === 'active' && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleExitStatus(reg.id)}
                      >
                        출차 처리
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </div>

        {selectedReg && (
          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 'bold', margin: 0 }}>전자 주차 확인증</h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedReg(null)}
              >
                ✕
              </Button>
            </div>

            <div
              style={{ width: '100%', marginBottom: '16px' }}
              dangerouslySetInnerHTML={{ __html: renderParkingPassSvg(selectedReg, selectedReg.freeMinutes) }}
            />

            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => handleCopyNotice(selectedReg)}
              className="w-full"
            >
              {copySuccess ? '안내 문구 복사 완료!' : '📢 카카오톡/문자 주차 안내 복사'}
            </Button>
          </div>
        )}
      </div>

      {/* 차량 등록 모달 */}
      <Modal
        isOpen={showRegisterModal}
        onClose={() => setShowRegisterModal(false)}
        title="🅿️ 방문 고객 주차 등록"
        maxWidth="sm"
      >
        <form onSubmit={handleRegisterSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">차량 번호 (뒤 4자리 또는 전체) *</label>
            <Input
              type="text"
              inputSize="sm"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
              placeholder="예: 12가 3456 또는 3456"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">방문자 이름 *</label>
              <Input
                type="text"
                inputSize="sm"
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="예: 홍길동"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">구분</label>
              <select
                value={visitorRole}
                onChange={(e) => setVisitorRole(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm"
              >
                <option value="학부모">학부모</option>
                <option value="고객">고객/회원</option>
                <option value="회원">회원</option>
                <option value="방문객">방문객/상담</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">무료 주차 시간</label>
            <select
              value={freeMinutes}
              onChange={(e) => setFreeMinutes(Number(e.target.value))}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm"
            >
              <option value={30}>30분 무료</option>
              <option value={60}>60분 (1시간) 무료</option>
              <option value={120}>120분 (2시간) 무료</option>
              <option value={180}>180분 (3시간) 무료</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowRegisterModal(false)}
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? '등록 중...' : '주차 할인 적용'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 주차권 입고 등록 모달 */}
      <Modal
        isOpen={showBatchModal}
        onClose={() => setShowBatchModal(false)}
        title="📦 상가 관리소 주차권 입고 등록"
        maxWidth="sm"
      >
        <form onSubmit={handleBatchSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">구매 명칭 *</label>
            <Input
              type="text"
              inputSize="sm"
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder="예: 2026년 10월분 1시간권"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">구매 수량 (장) *</label>
              <Input
                type="number"
                inputSize="sm"
                value={purchasedQty}
                onChange={(e) => setPurchasedQty(Number(e.target.value))}
                min={1}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">장당 단가 (원)</label>
              <Input
                type="number"
                inputSize="sm"
                value={unitCost}
                onChange={(e) => setUnitCost(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowBatchModal(false)}
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? '입고 중...' : '입고 등록'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
