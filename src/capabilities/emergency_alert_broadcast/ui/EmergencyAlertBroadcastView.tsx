import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { useClipboard } from '@/shared/hooks';
import { Button, Input, Modal, StatusBadge, StandardDataTable } from '@/shared/components/ui';
import {
  calculateAcknowledgmentStats,
  renderEmergencyAlertSvg,
  formatEmergencyBroadcastText,
  type EmergencyBroadcastItem,
  type EmergencyBroadcastReceiptItem,
  type EmergencyType,
  type EmergencySeverity,
} from '../domain/emergencyAlertEngine';

export const EmergencyAlertBroadcastView: React.FC = () => {
  const [selectedBroadcastId, setSelectedBroadcastId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const { copied: copySuccess, copy: copyNotice } = useClipboard({ timeout: 2000 });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 긴급 공지 발령 폼
  const [title, setTitle] = useState('');
  const [emergencyType, setEmergencyType] = useState<EmergencyType>('weather');
  const [severity, setSeverity] = useState<EmergencySeverity>('critical');
  const [closureReason, setClosureReason] = useState('');
  const [makeupPolicy, setMakeupPolicy] = useState('해당 결강은 다음 주 동일 요일에 100% 보강 수업으로 대체됩니다.');

  // 1. 공지 목록
  const { query: broadcastQuery } = useList<EmergencyBroadcastItem>({
    resource: 'emergency_broadcasts',
    pagination: { pageSize: 20 },
  });

  // 2. 수신 영수증 목록
  const { query: receiptQuery } = useList<EmergencyBroadcastReceiptItem>({
    resource: 'emergency_broadcast_receipts',
    pagination: { pageSize: 100 },
  });

  const { mutate: createBroadcast } = useCreate<EmergencyBroadcastItem>();
  const { mutate: updateReceipt } = useUpdate<EmergencyBroadcastReceiptItem>();

  const broadcasts = (broadcastQuery?.data?.data as EmergencyBroadcastItem[]) || [];
  const receipts = (receiptQuery?.data?.data as EmergencyBroadcastReceiptItem[]) || [];

  const activeBroadcastId = selectedBroadcastId || (broadcasts.length > 0 ? broadcasts[0].id : null);
  const activeBroadcast = broadcasts.find((b) => b.id === activeBroadcastId);
  const currentReceipts = activeBroadcastId ? receipts.filter((r) => r.broadcastId === activeBroadcastId) : [];

  const stats = calculateAcknowledgmentStats(currentReceipts);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !closureReason.trim()) return;

    setIsSubmitting(true);
    createBroadcast(
      {
        resource: 'emergency_broadcasts',
        values: {
          title,
          emergency_type: emergencyType,
          severity,
          effective_start: new Date().toISOString(),
          closure_reason: closureReason,
          makeup_policy_notice: makeupPolicy,
          target_audience: 'all',
          is_active: true,
        },
      },
      {
        onSuccess: () => {
          setIsSubmitting(false);
          setShowCreateModal(false);
          setTitle('');
          setClosureReason('');
          broadcastQuery?.refetch();
        },
        onError: () => {
          setIsSubmitting(false);
        },
      }
    );
  };

  const handleManualAcknowledge = (receiptId: string) => {
    updateReceipt(
      {
        resource: 'emergency_broadcast_receipts',
        id: receiptId,
        values: {
          is_acknowledged: true,
          acknowledged_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          receiptQuery?.refetch();
        },
      }
    );
  };

  const handleCopyNotice = (broadcast: EmergencyBroadcastItem) => {
    const text = formatEmergencyBroadcastText(broadcast, '우리 매장/센터');
    void copyNotice(text);
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: '0 0 8px 0' }}>📢 긴급 휴원·재난 공지 & 모바일 수신확인 대장</h1>
          <p style={{ color: '#64748b', margin: 0 }}>
            폭설·태풍 등 비상 시 긴급 휴원을 발령하고, 학부모의 모바일 확인(Acknowledge) 응답을 실시간으로 추적합니다.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          {activeBroadcast && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleCopyNotice(activeBroadcast)}
            >
              {copySuccess ? '공지문 복사 완료!' : '📢 단톡방 긴급 공지문 복사'}
            </Button>
          )}
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setShowCreateModal(true)}
          >
            🚨 새 긴급 공지 발령
          </Button>
        </div>
      </div>

      {/* 수신 통계 현황 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <div style={{ background: '#fff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 'bold' }}>학부모 수신 확인율</div>
          <div style={{ fontSize: '26px', fontWeight: 'bold', color: stats.ackRatePct < 50 ? '#dc2626' : '#16a34a' }}>
            {stats.ackRatePct}%
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>확인 {stats.acknowledgedCount}명 / 전체 {stats.total}명</div>
        </div>

        <div style={{ background: '#fff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 'bold' }}>미확인 학부모 (긴급 연락 필요)</div>
          <div style={{ fontSize: '26px', fontWeight: 'bold', color: stats.pendingCount > 0 ? '#dc2626' : '#0f172a' }}>
            {stats.pendingCount}명
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>혼자 등원하지 않도록 개별 유선 통화 권장</div>
        </div>

        <div style={{ background: '#fff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '12px', color: '#64748b', fontWeight: 'bold' }}>현재 활성 공지</div>
          <div style={{ fontSize: '26px', fontWeight: 'bold', color: '#0284c7' }}>
            {activeBroadcast ? activeBroadcast.severity.toUpperCase() : '없음'}
          </div>
          <div style={{ fontSize: '11px', color: '#94a3b8' }}>{activeBroadcast?.title || '발령된 비상 공지 없음'}</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: activeBroadcast ? '1fr 400px' : '1fr', gap: '24px' }}>
        <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          {/* 공지 탭 */}
          <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', padding: '8px 16px', gap: '8px', overflowX: 'auto' }}>
            {broadcasts.map((b) => (
              <Button
                key={b.id}
                type="button"
                size="sm"
                variant={activeBroadcastId === b.id ? 'danger' : 'ghost'}
                onClick={() => setSelectedBroadcastId(b.id)}
              >
                {b.title}
              </Button>
            ))}
          </div>

          <StandardDataTable
            data={currentReceipts}
            keyExtractor={(rec) => rec.id}
            emptyTitle="등록된 수신자 명부가 없습니다. 공지 링크를 단톡방에 공유하세요."
            columns={[
              {
                key: 'recipientName',
                header: '학부모/수신자',
                render: (rec) => (
                  <span className="font-bold text-slate-900">
                    {rec.recipientName} ({rec.recipientRole})
                  </span>
                ),
              },
              {
                key: 'recipientPhone',
                header: '연락처',
                render: (rec) => (
                  <span className="text-slate-600">{rec.recipientPhone || '연락처 미등록'}</span>
                ),
              },
              {
                key: 'isAcknowledged',
                header: '확인 상태',
                render: (rec) => (
                  <StatusBadge status={rec.isAcknowledged ? 'success' : 'danger'} size="sm">
                    {rec.isAcknowledged ? '✓ 확인 완료' : '⚠️ 미확인 (확인 요망)'}
                  </StatusBadge>
                ),
              },
              {
                key: 'acknowledgedAt',
                header: '확인 일시',
                render: (rec) => (
                  <span className="text-xs text-slate-500">
                    {rec.acknowledgedAt ? rec.acknowledgedAt.slice(0, 16).replace('T', ' ') : '-'}
                  </span>
                ),
              },
              {
                key: 'actions',
                header: '관리',
                render: (rec) =>
                  !rec.isAcknowledged ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleManualAcknowledge(rec.id)}
                    >
                      유선 확인 완료 처리
                    </Button>
                  ) : null,
              },
            ]}
          />
        </div>

        {activeBroadcast && (
          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '16px' }}>공식 비상 공고문</h2>

            <div
              style={{ width: '100%', marginBottom: '16px' }}
              dangerouslySetInnerHTML={{ __html: renderEmergencyAlertSvg(activeBroadcast) }}
            />

            <div style={{ fontSize: '13px', lineHeight: '1.6', marginBottom: '16px' }}>
              <p><strong>휴원 사유:</strong> {activeBroadcast.closureReason}</p>
              {activeBroadcast.makeupPolicyNotice && (
                <p><strong>보강 안내:</strong> {activeBroadcast.makeupPolicyNotice}</p>
              )}
            </div>

            <Button
              type="button"
              variant="danger"
              size="md"
              onClick={() => handleCopyNotice(activeBroadcast)}
              className="w-full"
            >
              {copySuccess ? '공지문 복사 완료!' : '📢 긴급 안내문 복사하여 전송'}
            </Button>
          </div>
        )}
      </div>

      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="🚨 긴급 휴원·재난 공지 발령"
        maxWidth="md"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">공지 제목 *</label>
            <Input
              type="text"
              inputSize="sm"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 폭설 경보 발령에 따른 전 수업 긴급 휴원 안내"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">유형</label>
              <select
                value={emergencyType}
                onChange={(e) => setEmergencyType(e.target.value as EmergencyType)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm"
              >
                <option value="weather">기상 악화 (폭설/태풍/한파)</option>
                <option value="facility_failure">시설 장애 (단수/정전/누수)</option>
                <option value="epidemic">감염병·방역</option>
                <option value="safety_alert">안전 경보</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">긴급도</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as EmergencySeverity)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm"
              >
                <option value="critical">🚨 비상 (Critical)</option>
                <option value="warning">⚠️ 경고 (Warning)</option>
                <option value="advisory">📢 일반 안내 (Advisory)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">휴원/조치 사유 *</label>
            <textarea
              value={closureReason}
              onChange={(e) => setClosureReason(e.target.value)}
              placeholder="기상청 대설 경보 발령 및 빙판길 이용객 낙상/차량 안전사고 예방"
              rows={2}
              required
              className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">보강/수업 안내 규정</label>
            <textarea
              value={makeupPolicy}
              onChange={(e) => setMakeupPolicy(e.target.value)}
              rows={2}
              className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCreateModal(false)}
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? '발령 중...' : '긴급 공지 발령'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
