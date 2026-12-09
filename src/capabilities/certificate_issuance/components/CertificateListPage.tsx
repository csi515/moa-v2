import React, { useState } from 'react';
import { useList, useCreate } from '@refinedev/core';
import { Award, Plus, Printer, ShieldCheck } from 'lucide-react';
import {
  formatCertificateNumber,
  generateVerificationHash,
  getCertificateTypeLabel,
  type IssuedCertificateRecord,
  type CertificateType,
} from '../domain/certificateEngine';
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
  Money,
  type ResponsiveColumn,
} from '@/shared/components/ui';
import { toBusinessDateString } from '@/shared/utils/localDate';

export const CertificateListPage: React.FC = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [certType, setCertType] = useState<CertificateType>('COURSE_COMPLETION');
  const [recipientName, setRecipientName] = useState('');
  const [courseName, setCourseName] = useState('');
  const [tuitionAmount, setTuitionAmount] = useState<number>(0);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyResult, setVerifyResult] = useState<boolean | null>(null);

  const { query } = useList<IssuedCertificateRecord>({
    resource: 'issued_certificates',
    sorters: [{ field: 'issued_date', order: 'desc' }],
    pagination: { pageSize: 20 },
  });

  const certificates = query?.data?.data ?? [];
  const isLoading = query?.isLoading;
  const refetch = query?.refetch ?? (() => {});

  const { mutate: createCert } = useCreate();

  const resetCreateForm = () => {
    setRecipientName('');
    setCourseName('');
    setTuitionAmount(0);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim()) {
      showToast('발급 대상자 성명을 입력해 주세요.', 'error');
      return;
    }

    const year = new Date().getFullYear();
    const seq = certificates.length + 1;
    const certNumber = formatCertificateNumber('CERT', year, seq);
    const today = toBusinessDateString();
    const hash = generateVerificationHash(certNumber, recipientName.trim(), today);

    createCert(
      {
        resource: 'issued_certificates',
        values: {
          cert_number: certNumber,
          cert_type: certType,
          recipient_name: recipientName.trim(),
          course_name: courseName.trim() || undefined,
          issued_amount: certType === 'TUITION_RECEIPT' ? tuitionAmount : undefined,
          issued_date: today,
          verification_hash: hash,
          issuer_name: '모아 아카데미 대표',
        },
      },
      {
        onSuccess: () => {
          showToast(`증명서 [${certNumber}] 발급 완료 (검증코드: ${hash})`, 'success');
          setIsModalOpen(false);
          resetCreateForm();
          refetch();
        },
        onError: (err) => {
          showToast.error(err, '증명서 발급 실패');
        },
      }
    );
  };

  const handlePrint = () => {
    window.print();
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const found = certificates.find((c) => c.verification_hash === verifyCode.trim().toUpperCase());
    if (found) {
      setVerifyResult(true);
      showToast(
        `[진본 확인] ${found.recipient_name}님의 ${getCertificateTypeLabel(found.cert_type)}입니다.`,
        'success'
      );
    } else {
      setVerifyResult(false);
      showToast('일치하는 정품 발급 이력이 없습니다 (위변조 의심).', 'error');
    }
  };

  const columns: ResponsiveColumn<IssuedCertificateRecord>[] = [
    {
      key: 'cert_number',
      header: '발급 번호',
      render: (cert) => <span className="font-mono font-bold text-slate-800">{cert.cert_number}</span>,
    },
    {
      key: 'cert_type',
      header: '문서 종류',
      render: (cert) => (
        <StatusBadge status="info" size="sm">
          {getCertificateTypeLabel(cert.cert_type)}
        </StatusBadge>
      ),
    },
    {
      key: 'recipient_name',
      header: '발급 대상자',
      render: (cert) => <span className="font-semibold text-slate-900">{cert.recipient_name}</span>,
    },
    {
      key: 'course_name',
      header: '과정명 / 비고',
      render: (cert) => (
        <span className="text-slate-500">
          {cert.course_name ||
            (cert.issued_amount ? <Money amount={cert.issued_amount} format="won" /> : '-')}
        </span>
      ),
    },
    {
      key: 'issued_date',
      header: '발급일',
      render: (cert) => <span className="text-xs font-mono text-slate-400">{cert.issued_date}</span>,
    },
    {
      key: 'verification_hash',
      header: '검증 해시',
      render: (cert) => (
        <span className="font-mono text-xs font-bold text-slate-600">{cert.verification_hash}</span>
      ),
    },
    {
      key: 'print',
      header: '출력',
      align: 'right',
      render: () => (
        <Button type="button" variant="outline" size="sm" leftIcon={<Printer className="w-3.5 h-3.5" />} onClick={handlePrint}>
          인쇄
        </Button>
      ),
    },
  ];

  const renderMobileCard = (cert: IssuedCertificateRecord) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-sm font-bold text-slate-900">{cert.cert_number}</p>
          <p className="text-sm font-semibold text-slate-800 mt-0.5">{cert.recipient_name}</p>
        </div>
        <StatusBadge status="info" size="sm">
          {getCertificateTypeLabel(cert.cert_type)}
        </StatusBadge>
      </div>
      <p className="text-xs font-mono text-slate-500">{cert.verification_hash}</p>
      <Button type="button" variant="outline" size="sm" onClick={handlePrint}>
        인쇄
      </Button>
    </div>
  );

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        density="compact"
        icon={<Award className="w-5 h-5" aria-hidden />}
        title="증명서·수료증 채번 및 위변조 검증 대장"
        description="재원증명서, 교육 수료증, 교육비납입증명서 고유 번호 채번 및 사후 검증 해시를 관리합니다."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              leftIcon={<ShieldCheck className="w-4 h-4" aria-hidden />}
              onClick={() => {
                setVerifyModalOpen(true);
                setVerifyResult(null);
                setVerifyCode('');
              }}
            >
              위변조 검증 조회
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              leftIcon={<Plus className="w-4 h-4" aria-hidden />}
              onClick={() => setIsModalOpen(true)}
            >
              신규 증명서 발급
            </Button>
          </div>
        }
      />

      <StandardListView<IssuedCertificateRecord>
        data={certificates}
        columns={columns}
        keyExtractor={(cert) => cert.id}
        renderMobileCard={renderMobileCard}
        isLoading={isLoading}
        error={query?.error}
        onRetry={() => refetch()}
        emptyState={{
          title: '발급된 증명서가 없습니다',
          description: '신규 증명서 발급 버튼을 눌러 첫 증명서를 채번하고 발급하세요.',
          actionLabel: '신규 증명서 발급',
          onAction: () => setIsModalOpen(true),
        }}
      />

      <FormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetCreateForm();
        }}
        title="신규 증명서 채번 및 발급"
        description="문서 종류와 발급 대상 정보를 입력합니다."
        onSubmit={handleCreate}
        submitLabel="발급 및 채번"
        maxWidth="md"
      >
        <FormField label="문서 종류 선택" htmlFor="cert-type" required>
          <select
            id="cert-type"
            value={certType}
            onChange={(e) => setCertType(e.target.value as CertificateType)}
            className={FORM_CONTROL_CLASS}
          >
            <option value="COURSE_COMPLETION">교육 수료증</option>
            <option value="ENROLLMENT_VERIFICATION">재원/수강 증명서</option>
            <option value="TUITION_RECEIPT">교육비 납입증명서</option>
            <option value="ATTENDANCE_CONFIRMATION">출석 확인서</option>
          </select>
        </FormField>
        <FormField label="발급 대상자 성명" htmlFor="recipient-name" required>
          <Input
            id="recipient-name"
            type="text"
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder="예: 홍길동"
            required
          />
        </FormField>
        <FormField label="과정명 / 수료 과정" htmlFor="course-name">
          <Input
            id="course-name"
            type="text"
            value={courseName}
            onChange={(e) => setCourseName(e.target.value)}
            placeholder="예: 필라테스 지도자 레벨 1 과정"
          />
        </FormField>
        {certType === 'TUITION_RECEIPT' && (
          <FormField label="연간 납입 총액(원)" htmlFor="tuition-amount">
            <Input
              id="tuition-amount"
              type="number"
              value={tuitionAmount}
              onChange={(e) => setTuitionAmount(Number(e.target.value))}
              className="font-bold"
            />
          </FormField>
        )}
      </FormModal>

      <FormModal
        isOpen={verifyModalOpen}
        onClose={() => setVerifyModalOpen(false)}
        title="증명서 위변조 진본 확인"
        description="발급 시 부여된 검증 해시코드로 원본 여부를 대조합니다."
        onSubmit={handleVerify}
        submitLabel="진본 대조 확인"
        maxWidth="sm"
      >
        <FormField label="검증 해시코드 (6자리)" htmlFor="verify-code" required>
          <Input
            id="verify-code"
            type="text"
            value={verifyCode}
            onChange={(e) => setVerifyCode(e.target.value)}
            placeholder="예: 7F2B1A"
            className="font-mono text-center tracking-widest text-lg font-bold"
            maxLength={6}
            required
          />
        </FormField>
        {verifyResult === true && (
          <div className="p-3 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-medium text-center">
            정상 등록된 원본 증명서입니다.
          </div>
        )}
        {verifyResult === false && (
          <div className="p-3 bg-rose-50 text-rose-800 rounded-lg text-xs font-medium text-center">
            검증 실패: 등록되지 않은 위조 코드입니다.
          </div>
        )}
      </FormModal>
    </div>
  );
};