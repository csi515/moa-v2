import React, { useEffect, useMemo, useState } from 'react';
import { useList, useCreate, useUpdate } from '@refinedev/core';
import { HelpCircle, Plus, MessageSquare, Search } from 'lucide-react';
import {
  generateTicketCode,
  hashAccessPin,
  verifyAccessPin,
  validateGrievanceSubmission,
  generateBlindReceiptToken,
  sanitizeGrievanceSubmission,
  type AnonymousGrievanceRecord,
  type GrievanceCategory,
  type GrievanceStatus,
  type GrievanceVisibility,
} from '../domain/grievanceEngine';
import { showToast } from '@/shared/feedback/uiFeedback';
import { canReadAllFeedbacks, type AccessMember } from '@/domain/permissions';
import { useActiveUser } from '@/shared/session/useActiveUser';
import { useAuth } from '@/core/auth/AuthProvider';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import {
  PageHeader,
  StandardListView,
  FormModal,
  Modal,
  Button,
  FormField,
  Input,
  StatusBadge,
  FORM_CONTROL_CLASS,
  type ResponsiveColumn,
  type StatusBadgeTone,
} from '@/shared/components/ui';

function resolveAccessMember(): AccessMember {
  const active = useActiveUser();
  return {
    role: active?.role === 'owner' ? 'owner' : 'staff',
    customRole: { permissions: active?.customRole?.permissions ?? null },
  };
}

function useCanManageGrievances(): boolean {
  try {
    return canReadAllFeedbacks(resolveAccessMember());
  } catch {
    return false;
  }
}

function resolveDefaultGrievanceVisibility(
  settings: Record<string, unknown> | null,
  industryType: string | null | undefined
): GrievanceVisibility {
  if (settings?.grievances_named_default === true) return 'named';
  if (settings?.grievances_named_default === false) return 'anonymous';
  void industryType;
  return 'named';
}

const STATUS_UI: Record<GrievanceStatus, { label: string; tone: StatusBadgeTone }> = {
  SUBMITTED: { label: '접수 대기', tone: 'warning' },
  UNDER_INVESTIGATION: { label: '조사 진행중', tone: 'info' },
  RESOLVED: { label: '조치 완료', tone: 'success' },
  DISMISSED: { label: '기각', tone: 'neutral' },
};

const CATEGORY_LABELS: Record<GrievanceCategory, string> = {
  WORKPLACE_HARASSMENT: '직장 내 괴롭힘',
  SEXUAL_HARASSMENT: '성희롱/성추행',
  FRAUD_EMBEZZLEMENT: '횡령 및 부정회계',
  SAFETY_VIOLATION: '안전 보건 위반',
  GENERAL_GRIEVANCE: '일반 인사 고충',
};

export const GrievanceListPage: React.FC = () => {
  const { user } = useAuth();
  const { currentOrganization } = useOrganization();
  const settings =
    currentOrganization?.settings != null &&
    typeof currentOrganization.settings === 'object' &&
    !Array.isArray(currentOrganization.settings)
      ? (currentOrganization.settings as Record<string, unknown>)
      : null;

  const defaultVisibility = useMemo(
    () => resolveDefaultGrievanceVisibility(settings, currentOrganization?.industry_type),
    [settings, currentOrganization?.industry_type]
  );
  const isHandler = useCanManageGrievances();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [visibility, setVisibility] = useState<GrievanceVisibility>(defaultVisibility);
  const [category, setCategory] = useState<GrievanceCategory>('GENERAL_GRIEVANCE');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [pin, setPin] = useState('');

  const [replyModalOpen, setReplyModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<AnonymousGrievanceRecord | null>(null);
  const [feedbackText, setFeedbackText] = useState('');

  const [issuedReceipt, setIssuedReceipt] = useState<{ ticketCode: string; token: string } | null>(null);
  const [inquiryModalOpen, setInquiryModalOpen] = useState(false);
  const [inquiryTicketCode, setInquiryTicketCode] = useState('');
  const [inquiryPin, setInquiryPin] = useState('');
  const [inquiryResult, setInquiryResult] = useState<AnonymousGrievanceRecord | null>(null);
  const [inquiryError, setInquiryError] = useState('');

  useEffect(() => {
    if (!isModalOpen) setVisibility(defaultVisibility);
  }, [defaultVisibility, isModalOpen]);

  const { query } = useList<AnonymousGrievanceRecord>({
    resource: 'anonymous_grievances',
    meta: { schema: 'core' },
    sorters: [{ field: 'submitted_at', order: 'desc' }],
    pagination: { pageSize: 50 },
  });

  const records = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createRecord } = useCreate();
  const { mutate: updateRecord } = useUpdate();

  const visibleRecords = useMemo(() => {
    if (isHandler) return records;
    const uid = user?.id;
    return records.filter(
      (r) => r.visibility !== 'anonymous' && r.author_user_id && uid && r.author_user_id === uid
    );
  }, [records, isHandler, user?.id]);

  const resetCreateForm = () => {
    setTitle('');
    setContent('');
    setPin('');
    setCategory('GENERAL_GRIEVANCE');
    setVisibility(defaultVisibility);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateGrievanceSubmission(title, content, pin, visibility);
    if (!val.isValid) {
      showToast(val.error || '입력 오류', 'error');
      return;
    }

    const ticketCode = generateTicketCode(records.length + 1);
    const draft = {
      ticket_code: ticketCode,
      category,
      subject_title: title.trim(),
      incident_content: content.trim(),
      evidence_attached: false,
      status: 'SUBMITTED' as const,
      submitted_at: new Date().toISOString(),
      visibility,
      author_user_id: visibility === 'named' ? (user?.id ?? null) : null,
      access_pin_hash: visibility === 'anonymous' ? hashAccessPin(pin.trim()) : null,
    };

    const sanitizedValues = sanitizeGrievanceSubmission(draft);
    const receiptToken =
      visibility === 'anonymous' ? generateBlindReceiptToken(ticketCode, pin.trim()) : '';

    createRecord(
      { resource: 'anonymous_grievances', values: sanitizedValues, meta: { schema: 'core' } },
      {
        onSuccess: () => {
          showToast(
            visibility === 'named'
              ? `건의가 접수되었습니다. (접수코드: ${ticketCode})`
              : `익명 제보가 접수되었습니다. (접수코드: ${ticketCode})`,
            'success'
          );
          setIsModalOpen(false);
          if (visibility === 'anonymous') {
            setIssuedReceipt({ ticketCode, token: receiptToken });
          }
          resetCreateForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '접수 실패');
        },
      }
    );
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setInquiryError('');
    setInquiryResult(null);

    const found = records.find((r) => r.ticket_code === inquiryTicketCode.trim());
    if (!found) {
      setInquiryError('해당 접수코드의 제보를 찾을 수 없습니다.');
      return;
    }

    if (found.visibility === 'named') {
      setInquiryResult(found);
      return;
    }

    if (!found.access_pin_hash || !verifyAccessPin(inquiryPin.trim(), found.access_pin_hash)) {
      setInquiryError('비밀 PIN 번호가 일치하지 않습니다.');
      return;
    }

    setInquiryResult(found);
  };

  const handleReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !feedbackText.trim() || !isHandler) return;

    updateRecord(
      {
        resource: 'anonymous_grievances',
        id: selectedTicket.id,
        values: {
          status: 'RESOLVED',
          investigation_feedback: feedbackText.trim(),
          resolved_at: new Date().toISOString(),
        },
        meta: { schema: 'core' },
      },
      {
        onSuccess: () => {
          showToast(`[${selectedTicket.ticket_code}] 조치 회신이 등록되었습니다.`, 'success');
          setReplyModalOpen(false);
          setSelectedTicket(null);
          setFeedbackText('');
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '회신 등록 실패');
        },
      }
    );
  };

  const renderStatus = (status: GrievanceStatus) => {
    const meta = STATUS_UI[status];
    return (
      <StatusBadge status={meta.tone} dot size="sm">
        {meta.label}
      </StatusBadge>
    );
  };

  const openReply = (record: AnonymousGrievanceRecord) => {
    setSelectedTicket(record);
    setFeedbackText(record.investigation_feedback || '');
    setReplyModalOpen(true);
  };

  const baseColumns: ResponsiveColumn<AnonymousGrievanceRecord>[] = [
    {
      key: 'ticket_code',
      header: '접수 번호',
      render: (r) => <span className="font-mono font-bold text-rose-600">{r.ticket_code}</span>,
    },
    {
      key: 'visibility',
      header: '유형',
      render: (r) => (
        <StatusBadge status={r.visibility === 'anonymous' ? 'neutral' : 'info'} size="sm">
          {r.visibility === 'anonymous' ? '익명' : '기명'}
        </StatusBadge>
      ),
    },
    {
      key: 'category',
      header: '분류',
      render: (r) => (
        <StatusBadge status="danger" size="sm">
          {CATEGORY_LABELS[r.category]}
        </StatusBadge>
      ),
    },
    {
      key: 'subject_title',
      header: '제목',
      render: (r) => <span className="font-medium text-slate-900 max-w-xs truncate block">{r.subject_title}</span>,
    },
    {
      key: 'submitted_at',
      header: '접수일',
      render: (r) => (
        <span className="text-slate-500 tabular-nums">
          {new Date(r.submitted_at).toLocaleDateString('ko-KR')}
        </span>
      ),
    },
    {
      key: 'status',
      header: '상태',
      render: (r) => (
        <div className="space-y-1">
          {renderStatus(r.status)}
          {r.investigation_feedback && !isHandler ? (
            <p className="text-xs text-slate-500 max-w-xs">{r.investigation_feedback}</p>
          ) : null}
        </div>
      ),
    },
  ];

  const columns: ResponsiveColumn<AnonymousGrievanceRecord>[] = isHandler
    ? [
        ...baseColumns,
        {
          key: 'actions',
          header: '조사 / 회신',
          align: 'right',
          render: (r) => (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              leftIcon={<MessageSquare className="w-3.5 h-3.5" aria-hidden />}
              onClick={() => openReply(r)}
            >
              회신
            </Button>
          ),
        },
      ]
    : baseColumns;

  const renderMobileCard = (record: AnonymousGrievanceRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 shadow-2xs">
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono font-bold text-rose-600">{record.ticket_code}</span>
        {renderStatus(record.status)}
      </div>
      <p className="font-medium text-slate-900">{record.subject_title}</p>
      <StatusBadge status="danger" size="sm">
        {CATEGORY_LABELS[record.category]}
      </StatusBadge>
      {isHandler && (
        <Button type="button" variant="outline" size="sm" className="min-h-11 w-full" onClick={() => openReply(record)}>
          회신
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-4 pb-6 max-w-6xl mx-auto" data-testid="grievance-list-page">
      <PageHeader
        density="compact"
        icon={<HelpCircle className="w-5 h-5 text-rose-600" aria-hidden />}
        title={isHandler ? '노경 건의 접수함' : '내 건의함'}
        description={
          isHandler
            ? '기명·익명 건의를 조회하고 조치 회신을 등록합니다. 급여·승진과 연결되지 않습니다.'
            : '본인이 접수한 기명 건의를 확인하고, 새 건의를 작성할 수 있습니다.'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              className="min-h-11"
              leftIcon={<Search className="w-4 h-4" aria-hidden />}
              onClick={() => {
                setInquiryTicketCode('');
                setInquiryPin('');
                setInquiryResult(null);
                setInquiryError('');
                setInquiryModalOpen(true);
              }}
            >
              접수 조회
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              className="min-h-11 bg-rose-600 hover:bg-rose-700 border-rose-600"
              leftIcon={<Plus className="w-4 h-4" aria-hidden />}
              onClick={() => setIsModalOpen(true)}
            >
              새 건의
            </Button>
          </div>
        }
      />

      <StandardListView<AnonymousGrievanceRecord>
        data={visibleRecords}
        columns={columns}
        keyExtractor={(r) => r.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        searchable={{
          placeholder: '접수번호·제목 검색',
          searchFields: ['ticket_code', 'subject_title'],
        }}
        emptyState={{
          title: '접수된 건의가 없습니다',
          description: '새 건의를 작성하여 접수할 수 있습니다.',
          actionLabel: '새 건의',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetCreateForm();
        }}
        title="새 건의 작성"
        description="기명 또는 익명(PIN) 방식으로 건의를 접수합니다."
        onSubmit={handleCreate}
        submitLabel="접수"
        maxWidth="md"
      >
        <fieldset className="space-y-2">
          <legend className="text-xs font-semibold text-slate-700 mb-1">접수 방식 *</legend>
          <div className="flex flex-col sm:flex-row gap-3">
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="radio"
                name="visibility"
                checked={visibility === 'named'}
                onChange={() => setVisibility('named')}
              />
              기명 (본인만·담당자 조회)
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="radio"
                name="visibility"
                checked={visibility === 'anonymous'}
                onChange={() => setVisibility('anonymous')}
              />
              익명 (PIN)
            </label>
          </div>
        </fieldset>
        <FormField label="분류" htmlFor="grievance-category" required>
          <select
            id="grievance-category"
            value={category}
            onChange={(e) => {
              const v = e.target.value;
              if (v in CATEGORY_LABELS) {
                setCategory(v as GrievanceCategory);
              }
            }}
            className={FORM_CONTROL_CLASS}
          >
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="제목" htmlFor="grievance-title" required>
          <Input
            id="grievance-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </FormField>
        <FormField label="내용 (10자 이상)" htmlFor="grievance-content" required>
          <textarea
            id="grievance-content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={4}
            required
            className={`${FORM_CONTROL_CLASS} resize-none`}
          />
        </FormField>
        {visibility === 'anonymous' ? (
          <FormField label="사후 조회용 PIN (4자리 이상)" htmlFor="grievance-pin" required>
            <Input
              id="grievance-pin"
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="font-mono tracking-widest"
              required
            />
          </FormField>
        ) : null}
      </FormModal>

      <FormModal
        isOpen={replyModalOpen && Boolean(selectedTicket) && isHandler}
        onClose={() => {
          setReplyModalOpen(false);
          setSelectedTicket(null);
          setFeedbackText('');
        }}
        title={selectedTicket ? `[${selectedTicket.ticket_code}] 조치 회신` : '조치 회신'}
        onSubmit={handleReply}
        submitLabel="조치 완료 회신"
        maxWidth="lg"
      >
        {selectedTicket ? (
          <>
            <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs">
              <p className="font-semibold text-slate-800">제목: {selectedTicket.subject_title}</p>
              <p className="whitespace-pre-wrap text-slate-600">{selectedTicket.incident_content}</p>
            </div>
            <FormField label="조치 회신문" htmlFor="feedback-text" required>
              <textarea
                id="feedback-text"
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                rows={4}
                required
                className={`${FORM_CONTROL_CLASS} resize-none`}
              />
            </FormField>
          </>
        ) : null}
      </FormModal>

      <FormModal
        isOpen={inquiryModalOpen}
        onClose={() => {
          setInquiryModalOpen(false);
          setInquiryResult(null);
          setInquiryError('');
        }}
        title="건의 접수 조회"
        description="접수 코드로 진행 상태를 확인합니다. 익명 건의는 PIN이 필요합니다."
        onSubmit={handleInquirySubmit}
        submitLabel="조회"
        maxWidth="md"
      >
        <FormField label="접수 코드" htmlFor="inquiry-code" required>
          <Input
            id="inquiry-code"
            type="text"
            value={inquiryTicketCode}
            onChange={(e) => setInquiryTicketCode(e.target.value)}
            className="font-mono"
            required
          />
        </FormField>
        <FormField label="PIN (익명 건의)" htmlFor="inquiry-pin">
          <Input
            id="inquiry-pin"
            type="password"
            value={inquiryPin}
            onChange={(e) => setInquiryPin(e.target.value)}
            className="font-mono"
          />
        </FormField>
        {inquiryError ? <p className="text-sm text-rose-600">{inquiryError}</p> : null}
        {inquiryResult ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm space-y-2">
            <p className="font-mono font-bold text-rose-600">{inquiryResult.ticket_code}</p>
            <p className="font-medium text-slate-900">{inquiryResult.subject_title}</p>
            {renderStatus(inquiryResult.status)}
            {inquiryResult.investigation_feedback ? (
              <p className="text-slate-600 whitespace-pre-wrap">{inquiryResult.investigation_feedback}</p>
            ) : null}
          </div>
        ) : null}
      </FormModal>

      <Modal
        isOpen={issuedReceipt != null}
        onClose={() => setIssuedReceipt(null)}
        title="익명 접수 영수증"
        description="접수 코드와 토큰을 안전한 곳에 보관하세요."
        maxWidth="sm"
        footer={
          <Button type="button" variant="primary" size="md" className="min-h-11" onClick={() => setIssuedReceipt(null)}>
            확인
          </Button>
        }
      >
        {issuedReceipt ? (
          <div className="space-y-2 text-sm">
            <p>
              <span className="text-slate-500">접수코드: </span>
              <span className="font-mono font-bold text-slate-900">{issuedReceipt.ticketCode}</span>
            </p>
            <p className="break-all font-mono text-xs text-slate-700">{issuedReceipt.token}</p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};