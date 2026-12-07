import { showToast } from '@/shared/feedback/uiFeedback';
import React, { useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { useClipboard } from '@/shared/hooks';
import { Button, Input, Modal, StatusBadge, StandardDataTable } from '@/shared/components/ui';
import {
  formatPhoneNumber,
  validateGuestbookConsent,
  renderGuestbookCardSvg,
  formatGuestbookWelcomeText,
  type DigitalGuestbookEntryItem,
  type VisitPurpose,
  type GuestbookStatus,
} from '../domain/digitalGuestbookEngine';

export const DigitalGuestbookView: React.FC = () => {
  const [selectedEntry, setSelectedEntry] = useState<DigitalGuestbookEntryItem | null>(null);
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const { copied: copySuccess, copy: copyWelcome } = useClipboard({ timeout: 2000 });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 내방객 등록 폼
  const [visitorName, setVisitorName] = useState('');
  const [phone, setPhone] = useState('');
  const [visitPurpose, setVisitPurpose] = useState<VisitPurpose>('consultation');
  const [interestedProgram, setInterestedProgram] = useState('');
  const [referralSource, setReferralSource] = useState('지인 소개');
  const [privacyAgreed, setPrivacyAgreed] = useState(true);
  const [marketingAgreed, setMarketingAgreed] = useState(false);
  const [notes, setNotes] = useState('');

  // 1. 방명록 내방객 목록 조회
  const { query } = useList<DigitalGuestbookEntryItem>({
    resource: 'digital_guestbook_entries',
    pagination: { pageSize: 50 },
  });

  const { mutate: createEntry } = useCreate<DigitalGuestbookEntryItem>();
  const { mutate: updateEntry } = useUpdate<DigitalGuestbookEntryItem>();

  const entries = (query?.data?.data as DigitalGuestbookEntryItem[]) || [];

  const handleCheckInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const consentCheck = validateGuestbookConsent(privacyAgreed);
    if (!consentCheck.valid) {
      showToast(consentCheck.message, 'warning');
      return;
    }
    if (!visitorName.trim() || !phone.trim()) return;

    setIsSubmitting(true);
    createEntry(
      {
        resource: 'digital_guestbook_entries',
        values: {
          visitor_name: visitorName,
          phone: formatPhoneNumber(phone),
          visit_purpose: visitPurpose,
          interested_program: interestedProgram,
          referral_source: referralSource,
          privacy_agreed: privacyAgreed,
          marketing_agreed: marketingAgreed,
          notes,
          status: 'checked_in',
          created_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          setIsSubmitting(false);
          setShowCheckInModal(false);
          setVisitorName('');
          setPhone('');
          setInterestedProgram('');
          setNotes('');
          query?.refetch();
        },
        onError: () => {
          setIsSubmitting(false);
        },
      }
    );
  };

  const handleStatusChange = (entryId: string, nextStatus: GuestbookStatus) => {
    updateEntry(
      {
        resource: 'digital_guestbook_entries',
        id: entryId,
        values: {
          status: nextStatus,
          updated_at: new Date().toISOString(),
        },
      },
      {
        onSuccess: () => {
          query?.refetch();
          if (selectedEntry && selectedEntry.id === entryId) {
            setSelectedEntry({ ...selectedEntry, status: nextStatus });
          }
        },
      }
    );
  };

  const handleCopyWelcome = (entry: DigitalGuestbookEntryItem) => {
    const text = formatGuestbookWelcomeText(entry, '우리 매장/센터');
    void copyWelcome(text);
  };

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', margin: '0 0 8px 0' }}>📋 현장 내방객 전자 방명록 & 마케팅 동의기</h1>
          <p style={{ color: '#64748b', margin: 0 }}>
            워크인 상담 고객 및 설명회 내방객의 전자 서명과 마케팅 수신동의를 안전하게 보관하고 환영 안내를 지원합니다.
          </p>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setShowCheckInModal(true)}
        >
          + 태블릿 방명록 작성 (내방객 접수)
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedEntry ? '1fr 380px' : '1fr', gap: '24px' }}>
        <div>
          <StandardDataTable
            data={entries}
            keyExtractor={(item) => item.id}
            emptyTitle="등록된 내방객 방명록이 없습니다."
            onRowClick={(item) => setSelectedEntry(item)}
            columns={[
              {
                key: 'visitorName',
                header: '내방객 성함',
                render: (item) => <span className="font-bold text-slate-900">{item.visitorName}</span>,
              },
              {
                key: 'phone',
                header: '연락처',
                render: (item) => <span className="text-slate-600">{item.phone}</span>,
              },
              {
                key: 'visitPurpose',
                header: '방문 목적',
                render: (item) => <span>{item.visitPurpose}</span>,
              },
              {
                key: 'interestedProgram',
                header: '관심 프로그램',
                render: (item) => <span className="font-semibold text-sky-600">{item.interestedProgram || '-'}</span>,
              },
              {
                key: 'marketingAgreed',
                header: '마케팅 동의',
                render: (item) =>
                  item.marketingAgreed ? (
                    <span className="text-xs font-bold text-emerald-600">동의함</span>
                  ) : (
                    <span className="text-xs text-slate-400">미동의</span>
                  ),
              },
              {
                key: 'status',
                header: '상태',
                render: (item) => (
                  <StatusBadge status={item.status === 'converted' ? 'success' : 'neutral'} size="sm">
                    {item.status}
                  </StatusBadge>
                ),
              },
              {
                key: 'actions',
                header: '관리',
                render: (item) => (
                  <div onClick={(e) => e.stopPropagation()}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleCopyWelcome(item)}
                    >
                      {copySuccess ? '복사됨!' : '환영 문자 복사'}
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </div>

        {selectedEntry && (
          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 'bold', margin: 0 }}>내방객 접수증 카드</h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedEntry(null)}
              >
                ✕
              </Button>
            </div>

            <div
              style={{ width: '100%', marginBottom: '16px' }}
              dangerouslySetInnerHTML={{ __html: renderGuestbookCardSvg(selectedEntry) }}
            />

            <div style={{ fontSize: '13px', lineHeight: '1.6', marginBottom: '16px' }}>
              <p><strong>유입 경로:</strong> {selectedEntry.referralSource || '미선택'}</p>
              {selectedEntry.notes && <p><strong>메모/특이사항:</strong> {selectedEntry.notes}</p>}
            </div>

            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
              <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#64748b', marginBottom: '8px' }}>상담 상태 변경</div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleStatusChange(selectedEntry.id, 'consulting')}
                  className="flex-1"
                >
                  상담 진행
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleStatusChange(selectedEntry.id, 'converted')}
                  className="flex-1"
                >
                  수강/등록 전환
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={showCheckInModal}
        onClose={() => setShowCheckInModal(false)}
        title="📋 현장 내방객 전자 방명록 작성"
        maxWidth="md"
      >
        <form onSubmit={handleCheckInSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">성함 *</label>
              <Input
                type="text"
                inputSize="sm"
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="예: 강태양"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">연락처 *</label>
              <Input
                type="text"
                inputSize="sm"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010-1234-5678"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">방문 목적</label>
              <select
                value={visitPurpose}
                onChange={(e) => setVisitPurpose(e.target.value as VisitPurpose)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm"
              >
                <option value="consultation">상담 예약 내방</option>
                <option value="walk_in">현장 즉석 방문(Walk-in)</option>
                <option value="open_house">입학 설명회/오픈하우스</option>
                <option value="trial_inquiry">체험 수업 문의</option>
                <option value="event_guest">행사/연주회 관람</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">유입 경로</label>
              <select
                value={referralSource}
                onChange={(e) => setReferralSource(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-300 rounded-md text-sm"
              >
                <option value="지인 소개">지인/친구 소개</option>
                <option value="인스타그램">인스타그램/SNS</option>
                <option value="네이버 지도">네이버 플레이스/지도</option>
                <option value="전단지">전단지/현수막</option>
                <option value="직접 방문">인근 거주 직접 방문</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">관심 프로그램 / 수업</label>
            <Input
              type="text"
              inputSize="sm"
              value={interestedProgram}
              onChange={(e) => setInterestedProgram(e.target.value)}
              placeholder="예: 초등 피아노 정규반, 주말 보컬 레슨"
            />
          </div>

          <div className="bg-slate-50 p-3 rounded-lg space-y-2">
            <Button
              type="button"
              size="sm"
              variant={privacyAgreed ? 'primary' : 'outline'}
              onClick={() => setPrivacyAgreed((prev) => !prev)}
              className="w-full justify-start"
            >
              {privacyAgreed ? '✓ ' : ''}[필수] 상담을 위한 개인정보 수집 및 이용 동의
            </Button>
            <Button
              type="button"
              size="sm"
              variant={marketingAgreed ? 'primary' : 'outline'}
              onClick={() => setMarketingAgreed((prev) => !prev)}
              className="w-full justify-start"
            >
              {marketingAgreed ? '✓ ' : ''}[선택] 이벤트 혜택 및 수강 할인 프로모션 수신 동의
            </Button>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCheckInModal(false)}
            >
              취소
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isSubmitting}
            >
              {isSubmitting ? '접수 중...' : '방명록 접수 완료'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
