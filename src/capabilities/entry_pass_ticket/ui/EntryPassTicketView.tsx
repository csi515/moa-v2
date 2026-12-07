import React, { useState } from 'react';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { useList, useCreate } from '@refinedev/core';
import {
  renderEntryPassSvgTicket,
  type EntryPassTicket,
  type TicketType,
} from '../domain/entryPassTicketEngine';
import { PageListSkeleton, Button, Input, StatusBadge, StandardDataTable } from '@/shared/components/ui';

export const EntryPassTicketView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'tickets' | 'issue'>('tickets');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [ticketType, setTicketType] = useState<TicketType>('standard');
  const [price, setPrice] = useState(15000);
  const [previewTicket, setPreviewTicket] = useState<EntryPassTicket | null>(null);

  // 1. 발권된 티켓 목록 조회 (Refine v5)
  const { query } = useList<EntryPassTicket>({
    resource: 'entry_pass_tickets',
    pagination: { pageSize: 50 },
  });
  const tickets = query?.data?.data ?? [];
  const isLoading = query?.isLoading;

  // 2. 신규 티켓 발권 뮤테이션
  const { mutate: createTicket } = useCreate();
  const [isCreating, setIsCreating] = useState(false);

  const handleIssueTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) return;

    const todayStr = todayIsoLocal();
    const dateFormatted = todayStr.replace(/-/g, '');
    const seq = String(tickets.length + 1).padStart(4, '0');
    const ticketNumber = `TICK-${dateFormatted}-${seq}`;

    setIsCreating(true);
    createTicket(
      {
        resource: 'entry_pass_tickets',
        values: {
          ticket_number: ticketNumber,
          customer_name: customerName,
          customer_phone: customerPhone,
          ticket_type: ticketType,
          valid_date: todayStr,
          price,
          status: 'issued',
          security_hash: `SEC-${Date.now()}`,
        },
      },
      {
        onSuccess: () => {
          setIsCreating(false);
          setCustomerName('');
          setCustomerPhone('');
          setActiveTab('tickets');
        },
        onError: () => {
          setIsCreating(false);
        },
      }
    );
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <header style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: '#111827', margin: 0 }}>
          모바일 일일 입장권 & 0원 W3C SVG QR 검표기
        </h1>
        <p style={{ color: '#4B5563', fontSize: '14px', marginTop: '6px' }}>
          키즈카페·공간대여·파티룸 1회성 방문객 대상 W3C SVG QR 티켓 발권 및 현장 중복 입장 방어
        </p>
      </header>

      {/* SVG 티켓 미리보기 모달 */}
      {previewTicket && (
        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #CBD5E1',
            borderRadius: '12px',
            padding: '20px',
            marginBottom: '24px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#1E3A8A' }}>
              🎟️ [{previewTicket.customerName}] 모바일 W3C SVG 전자 입장권
            </h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setPreviewTicket(null)}
            >
              ✕
            </Button>
          </div>
          <div
            style={{ maxWidth: '400px', margin: '0 auto' }}
            dangerouslySetInnerHTML={{ __html: renderEntryPassSvgTicket(previewTicket) }}
          />
        </div>
      )}

      {/* 탭 네비게이션 */}
      <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #E5E7EB', marginBottom: '20px', paddingBottom: '8px' }}>
        <Button
          type="button"
          size="sm"
          variant={activeTab === 'tickets' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('tickets')}
        >
          발권된 티켓 ({tickets.length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={activeTab === 'issue' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('issue')}
        >
          + 새 입장권 발권
        </Button>
      </div>

      {activeTab === 'tickets' ? (
        <div>
          <StandardDataTable
            data={tickets}
            keyExtractor={(t) => t.id}
            isLoading={Boolean(isLoading)}
            emptyTitle="오늘 발권된 일일 입장권이 없습니다."
            columns={[
              {
                key: 'ticketNumber',
                header: '티켓 번호',
                render: (t) => <span className="font-mono font-semibold text-blue-800">{t.ticketNumber}</span>,
              },
              {
                key: 'customerName',
                header: '방문 고객',
                render: (t) => <span className="font-medium text-slate-900">{t.customerName}</span>,
              },
              {
                key: 'ticketType',
                header: '종류',
                render: (t) => (
                  <span className="text-slate-600">
                    {t.ticketType === 'adult' ? '성인권' :
                     t.ticketType === 'child' ? '어린이권' :
                     t.ticketType === 'allday' ? '종일권' : '일반권'}
                  </span>
                ),
              },
              {
                key: 'validDate',
                header: '유효일',
                render: (t) => <span className="text-slate-600">{t.validDate}</span>,
              },
              {
                key: 'status',
                header: '상태',
                render: (t) => (
                  <StatusBadge
                    status={
                      t.status === 'issued' ? 'success' :
                      t.status === 'checked_in' ? 'info' :
                      t.status === 'checked_out' ? 'neutral' : 'danger'
                    }
                    size="sm"
                  >
                    {t.status === 'issued' ? '입장 대기' :
                     t.status === 'checked_in' ? '입장 완료' :
                     t.status === 'checked_out' ? '퇴장 완료' : t.status}
                  </StatusBadge>
                ),
              },
              {
                key: 'actions',
                header: '액션',
                render: (t) => (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewTicket(t)}
                  >
                    🎟️ SVG 티켓
                  </Button>
                ),
              },
            ]}
          />
        </div>
      ) : (
        <form
          onSubmit={handleIssueTicket}
          style={{
            maxWidth: '520px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E5E7EB',
            borderRadius: '8px',
            padding: '24px',
          }}
        >
          <h2 style={{ fontSize: '16px', fontWeight: 'bold', marginBottom: '16px', color: '#111827' }}>
            현장 일일 입장권 발권
          </h2>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
              방문 고객 성함
            </label>
            <Input
              type="text"
              inputSize="sm"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="예: 강하늘"
              required
            />
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
              연락처 (선택)
            </label>
            <Input
              type="text"
              inputSize="sm"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="예: 010-9876-5432"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                티켓 권종
              </label>
              <select
                value={ticketType}
                onChange={(e) => setTicketType(e.target.value as TicketType)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '6px',
                  border: '1px solid #D1D5DB',
                  fontSize: '14px',
                }}
              >
                <option value="standard">일반 입장권</option>
                <option value="adult">성인권</option>
                <option value="child">어린이권</option>
                <option value="allday">종일 자유이용권</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '14px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                결제 금액 (원)
              </label>
              <Input
                type="number"
                inputSize="sm"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                min={0}
                step={1000}
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={isCreating}
            className="w-full"
          >
            {isCreating ? '발권 처리 중...' : '0원 모바일 QR 티켓 발권'}
          </Button>
        </form>
      )}
    </div>
  );
};
