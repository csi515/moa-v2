import { Modal } from '@/shared/components/ui/Modal';
import { Button } from '@/shared/components/ui';

import React, { useMemo, useState, useEffect } from 'react';
import type { Student } from '@/types/customer';
import { renderGuardianInvite } from '@/core/staff/staffUi';
import { X, Phone, Edit, UserMinus, UserCheck, CreditCard, ChevronDown, Award } from 'lucide-react';
import { StudentGrowthReportModal } from './report/StudentGrowthReportModal';
import { StudentDetailInfoTab } from './detail/StudentDetailInfoTab';
import { StudentDetailClassesTab } from './detail/StudentDetailClassesTab';
import { StudentDetailAttendanceTab } from './detail/StudentDetailAttendanceTab';
import { StudentDetailTuitionTab } from './detail/StudentDetailTuitionTab';
import { StudentDetailConsultationsTab } from './detail/StudentDetailConsultationsTab';
import { StudentDetailMemoTab } from './detail/StudentDetailMemoTab';
import { useStudentDetailModal } from './useStudentDetailModal';
import type { DetailTab } from './detail/types';
import { getStudentDetailExtension } from './detail/studentDetailExtensions';
import { useStaffGrants } from '@/hooks';
import { usePermissions } from '@/core/auth/usePermissions';
import { useModuleLabels } from '@/core/labels';
import { getResolvedPreset } from '@/core/presets/presetResolver';
import { getTodayAttendanceStatus, getTuitionSummaryText } from './detail/student360Helpers';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { showToast } from '@/shared/feedback/uiFeedback';


export type { DetailTab } from './detail/types';

interface StudentDetailModalProps {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (student: Student) => void;
  initialTab?: DetailTab;
  onInitialTabApplied?: () => void;
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = (props) => {
  if (!props.isOpen || !props.student) return null;
  return <StudentDetailModalContent {...props} student={props.student} />;
};

const StudentDetailModalContent: React.FC<
  Omit<StudentDetailModalProps, 'student'> & { student: Student }
> = ({
  student,
  isOpen,
  onClose,
  onEdit,
  initialTab,
  onInitialTabApplied,
}) => {
  const modal = useStudentDetailModal({
    student,
    isOpen,
    initialTab,
    onInitialTabApplied,
    onClose,
    onEdit,
  });
  const { allow } = useStaffGrants();
  const { isOwner } = usePermissions();
  const labels = useModuleLabels();
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const detailExtension = getStudentDetailExtension(modal.industryPlugin.id);
  const customerLabel = labels.customer.singular;
  const contactLabel = labels.contact.singular;
  const canCall = allow('guardianPhone');
  const canEdit = allow('editStudent');
  const canWithdraw = allow('withdrawStudent');
  // 수납·즉시 수납은 사업주 전용 (강사 grants.tuition 미사용)
  const canTuition = isOwner;
  const [showMoreTabs, setShowMoreTabs] = useState(false);

  const primaryTabs = useMemo(
    () =>
      modal.tabConfig.filter(
        (tab) => tab.group === 'primary' && (tab.id !== 'tuition' || canTuition)
      ),
    [modal.tabConfig, canTuition],
  );
  const moreTabs = useMemo(
    () => modal.tabConfig.filter((tab) => tab.group === 'more'),
    [modal.tabConfig],
  );
  const activeInMore = moreTabs.some((tab) => tab.id === modal.currentTab);
  const showMoreSection = showMoreTabs || activeInMore;

  const preset = modal.industryPlugin?.id ? getResolvedPreset(modal.industryPlugin.id) : null;
  const caps = new Set(preset?.capabilities || []);
  const lessonTerm = preset?.terms?.lesson || (caps.has('booking') ? '예약' : '수업');
  const passTerm = preset?.terms?.pass || '수납';
  const instructorTerm = preset?.terms?.instructor || '담당';

  const summaryItems = [
    { label: `다음 ${lessonTerm}`, value: modal.summary.nextClass },
    ...(caps.has('attendance') ? [{ label: '최근 출결', value: modal.summary.recentAttendance }] : []),
    ...(canTuition ? [{ label: `${passTerm} 현황`, value: modal.summary.tuition }] : []),
    { label: contactLabel, value: modal.summary.guardian },
  ];

  const selectPrimaryTab = (tabId: DetailTab) => {
    setShowMoreTabs(false);
    modal.setCurrentTab(tabId);
  };

  const todayIso = todayIsoLocal();
  const todayAtt = useMemo(
    () =>
      getTodayAttendanceStatus(
        modal.allAttendance as Parameters<typeof getTodayAttendanceStatus>[0],
        todayIso
      ),
    [modal.allAttendance, todayIso]
  );
  const tuitionStatus = useMemo(
    () =>
      getTuitionSummaryText(
        modal.billingSummary as unknown as Parameters<typeof getTuitionSummaryText>[0]
      ),
    [modal.billingSummary]
  );

  const handleQuickCheckIn = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      modal.attendance.setNewAttDate(todayIso);
      modal.attendance.setNewAttStatus('present');
      modal.attendance.onSave({ preventDefault: () => {} } as React.FormEvent);
      showToast(`'${student.name}'님이 오늘 출석 처리되었습니다.`, 'success');
    } catch {
      showToast('출결 처리 중 오류가 발생했습니다.', 'error');
    }
  };

  const handleQuickTuition = (e: React.MouseEvent) => {
    e.stopPropagation();
    modal.setCurrentTab('tuition');
    if (modal.allInvoices.length > 0) {
      const unpaidInv = modal.allInvoices.find((inv) => inv.unpaidAmount > 0) || modal.allInvoices[0];
      if (unpaidInv) {
        modal.tuition.onOpenPayModal(unpaidInv);
      }
    }
  };

  // 선언적 ESC 키 모달 닫기 지원

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={`${student.name} 상세 정보`}
        maxWidth="4xl"
        hideHeader={true}
      >
        <div className="flex flex-col">
          <div className="p-4 border-b border-slate-100 bg-slate-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-base font-extrabold shadow-md shrink-0"
              style={{ backgroundColor: student.avatarColor || '#4f46e5' }}
            >
              {(student.name || '?').slice(0, 1)}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                  {student.name}
                </h3>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${modal.statusBadge.bg}`}>
                  {modal.statusBadge.label}
                </span>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${modal.levelColor}`}>
                  {student.level}
                </span>
                <span className="text-xs font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                  {student.studentNumber}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {[[student.school, student.grade].filter(Boolean).join(' '), `${instructorTerm}: ${student.teacherName || '-'}`, student.birthDate ? `생년월일: ${student.birthDate}` : null].filter(Boolean).join(' | ')}
              </p>

              {/* 슬림 핵심 요약 칩 바 (다음 수업 · 최근 출결 · 수납 현황 · 보호자) */}
              <div className="flex items-center gap-1.5 mt-2 flex-wrap text-[11px]">
                {summaryItems.map((item) => (
                  <span
                    key={item.label}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white border border-slate-200/80 shadow-2xs font-medium text-slate-700"
                  >
                    <span className="text-slate-400 font-normal">{item.label}:</span>
                    <strong className="text-slate-800 font-semibold truncate max-w-[160px]">{item.value}</strong>
                  </span>
                ))}
              </div>

              {/* 360도 올인원 원터치 퀵 액션 바 */}
              <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                {modal.attendanceEnabled && (
                  todayAtt.isChecked ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold shadow-2xs">
                      <span>✅</span>
                      <span>{todayAtt.label}</span>
                    </span>
                  ) : (
                    <Button
                      type="button"
                      variant="primary" size="sm" onClick={handleQuickCheckIn}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
                    >
                      <span>🟢</span>
                      <span>오늘 출석 체크</span>
                    </Button>
                  )
                )}

                {canTuition && (
                  (tuitionStatus.hasUnpaid || modal.allInvoices.some((inv) => inv.status !== 'cancelled' && (inv.unpaidAmount || 0) > 0)) ? (
                    <Button
                      type="button"
                      variant="danger" size="sm" onClick={handleQuickTuition}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95 animate-pulse"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>{tuitionStatus.hasUnpaid ? tuitionStatus.badgeLabel : `미납 ₩${modal.allInvoices.reduce((s, inv) => s + (inv.status !== 'cancelled' ? inv.unpaidAmount || 0 : 0), 0).toLocaleString()}`} 즉시 수납</span>
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold">
                      <span>💳</span>
                      <span>{tuitionStatus.badgeLabel}</span>
                    </span>
                  )
                )}
              </div>

            </div>
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Award className="w-3.5 h-3.5 text-slate-800" />}
              onClick={() => setIsReportModalOpen(true)}
              className="px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 rounded-xl text-xs font-bold shadow-2xs gap-1.5"
              title="월간 성장 리포트 A4 인쇄 / PDF 저장"
            >
              {/* icon via leftIcon */}
              <span className="hidden sm:inline">성장 리포트</span>
            </Button>
            {detailExtension?.renderHeaderActions?.({ student })}
            {canCall && modal.primaryGuardian?.parentPhone && (
              <a
                href={`tel:${modal.primaryGuardian.parentPhone}`}
                className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{contactLabel}</span> 전화
              </a>
            )}
            <>
              {canEdit && (
              <Button
                type="button"
                variant="outline"
                size="icon-md"
                onClick={() => onEdit(student)}
                className="text-slate-600 hover:text-slate-800 bg-white border-slate-200 rounded-xl hover:bg-slate-50"
                title={`${customerLabel} 정보 수정`}
                aria-label={`${customerLabel} 정보 수정`}
              >
                <Edit className="w-4 h-4" />
              </Button>
              )}
              {canWithdraw && (
              <Button
                type="button"
                variant="outline"
                size="icon-md"
                onClick={modal.handleWithdraw}
                className={`bg-white border-slate-200 rounded-xl ${
                  student.status === 'withdrawn'
                    ? 'text-emerald-600 hover:bg-emerald-50'
                    : 'text-slate-500 hover:text-amber-700 hover:bg-amber-50'
                }`}
                title={
                  student.status === 'withdrawn'
                    ? '재원 복귀'
                    : `${modal.exitActionLabel} 처리`
                }
                aria-label={
                  student.status === 'withdrawn'
                    ? '재원 복귀'
                    : `${modal.exitActionLabel} 처리`
                }
              >
                {student.status === 'withdrawn' ? (
                  <UserCheck className="w-4 h-4" />
                ) : (
                  <UserMinus className="w-4 h-4" />
                )}
              </Button>
              )}
            </>
            <Button
              type="button"
              variant="outline"
              size="icon-md"
              onClick={onClose}
              className="text-slate-500 hover:text-slate-700 bg-white border-slate-200 rounded-xl hover:bg-slate-50"
              aria-label="닫기"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
        </div>

        <div className="flex flex-1 min-h-0 overflow-hidden">
          <nav className="hidden lg:flex flex-col w-52 shrink-0 border-r border-slate-200 bg-slate-50/60 overflow-y-auto py-2">
            {primaryTabs.map((tab) => {
              const isActive = modal.currentTab === tab.id;
              return (
                <Button
                  key={tab.id}
                  type="button"
                  variant={isActive ? 'primary' : 'ghost'} size="sm" leftIcon={tab.icon} onClick={() => selectPrimaryTab(tab.id)}
                  className={`mx-2 px-3 py-2.5 text-xs font-bold flex items-center justify-start gap-2 rounded-xl transition-all cursor-pointer text-left ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {/* icon via leftIcon */}
                  <span className="truncate">{tab.label}</span>
                </Button>
              );
            })}
            {moreTabs.length > 0 && (
              <>
                <div className="mx-4 my-2 border-t border-slate-200" />
                <p className="px-5 pb-1 text-[10px] font-bold text-slate-400 uppercase tracking-wide">
                  더보기
                </p>
                {moreTabs.map((tab) => {
                  const isActive = modal.currentTab === tab.id;
                  return (
                    <Button
                      key={tab.id}
                      type="button"
                      variant={isActive ? 'primary' : 'ghost'} size="sm" leftIcon={tab.icon} onClick={() => modal.setCurrentTab(tab.id)}
                      className={`mx-2 px-3 py-2.5 text-xs font-bold flex items-center justify-start gap-2 rounded-xl transition-all cursor-pointer text-left ${
                        isActive
                          ? 'bg-slate-900 text-white shadow-xs'
                          : 'text-slate-500 hover:bg-white hover:text-slate-900'
                      }`}
                    >
                      {/* icon via leftIcon */}
                      <span className="truncate">{tab.label}</span>
                    </Button>
                  );
                })}
              </>
            )}
          </nav>

          <div className="flex-1 flex flex-col min-w-0">
            <div className="lg:hidden flex items-center gap-1 px-4 sm:px-6 border-b border-slate-200 bg-white overflow-x-auto shrink-0 scrollbar-none">
              {primaryTabs.map((tab) => {
                const isActive = modal.currentTab === tab.id;
                return (
                  <Button
                    key={tab.id}
                    type="button"
                    variant={isActive ? 'primary' : 'ghost'} size="sm" leftIcon={tab.icon} onClick={() => selectPrimaryTab(tab.id)}
                    className={`py-3 px-3.5 text-xs font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-all cursor-pointer ${
                      isActive
                        ? 'border-slate-900 text-slate-800'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {/* icon via leftIcon */}
                    <span>{tab.label}</span>
                  </Button>
                );
              })}
              {moreTabs.length > 0 && (
                <Button
                  type="button"
                  variant={showMoreSection ? 'primary' : 'ghost'} size="sm" onClick={() => setShowMoreTabs((prev) => !prev)}
                  className={`py-3 px-3.5 text-xs font-bold flex items-center gap-1 border-b-2 whitespace-nowrap transition-all cursor-pointer ${
                    showMoreSection
                      ? 'border-slate-900 text-slate-800'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                  aria-expanded={showMoreSection}
                >
                  더보기
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMoreSection ? 'rotate-180' : ''}`} />
                </Button>
              )}
            </div>

            {showMoreSection && (
              <div className="lg:hidden flex items-center gap-1 px-4 sm:px-6 border-b border-slate-100 bg-slate-50 overflow-x-auto shrink-0 scrollbar-none">
                {moreTabs.map((tab) => {
                  const isActive = modal.currentTab === tab.id;
                  return (
                    <Button
                      key={tab.id}
                      type="button"
                      variant={isActive ? 'primary' : 'ghost'} size="sm" leftIcon={tab.icon} onClick={() => modal.setCurrentTab(tab.id)}
                      className={`py-2.5 px-3 text-xs font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-all cursor-pointer ${
                        isActive
                          ? 'border-slate-900 text-slate-800'
                          : 'border-transparent text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {/* icon via leftIcon */}
                      <span>{tab.label}</span>
                    </Button>
                  );
                })}
              </div>
            )}

            <div className="flex-1 p-3 sm:p-4 overflow-y-auto space-y-4">
              {modal.currentTab === 'info' && (
                <StudentDetailInfoTab
                  student={student}
                  guardians={modal.guardians}
                  totalPracticeMinutes={modal.totalPracticeMinutes}
                  attendanceEnabled={modal.attendanceEnabled}
                  isAdmin={modal.isAdmin}
                  isSupabaseConfigured={modal.isSupabaseConfigured}
                  levelLabel={modal.industryPlugin.levelLabel}
                  showPickupFields={modal.industryPlugin.showPickupFields}
                  onEdit={onEdit}
                  showGuardianContact={canCall}
                  showTuition={canTuition}
                  canEditStudent={canEdit}
                  onOpenGuardianLink={() => modal.setGuardianLinkOpen(true)}
                />
              )}

              {modal.currentTab === 'classes' && (
                <StudentDetailClassesTab enrolledClasses={modal.enrolledClasses} />
              )}

              {modal.currentTab === 'attendance' && (
                <StudentDetailAttendanceTab
                  allAttendance={modal.allAttendance}
                  totalAttCount={modal.totalAttCount}
                  presentCount={modal.presentCount}
                  attRate={modal.attRate}
                  isAddAttOpen={modal.attendance.isAddAttOpen}
                  setIsAddAttOpen={modal.attendance.setIsAddAttOpen}
                  newAttDate={modal.attendance.newAttDate}
                  setNewAttDate={modal.attendance.setNewAttDate}
                  newAttStatus={modal.attendance.newAttStatus}
                  setNewAttStatus={modal.attendance.setNewAttStatus}
                  newAttMemo={modal.attendance.newAttMemo}
                  setNewAttMemo={modal.attendance.setNewAttMemo}
                  newAttClassId={modal.attendance.newAttClassId}
                  setNewAttClassId={modal.attendance.setNewAttClassId}
                  attendanceClassOptions={modal.attendance.attendanceClassOptions}
                  onSaveAttendance={modal.attendance.onSave}
                />
              )}

              {modal.currentTab === 'tuition' && canTuition && (
                <StudentDetailTuitionTab
                  allInvoices={modal.allInvoices}
                  billingSummary={modal.billingSummary}
                  studentSales={modal.studentSales}
                  payInvoiceId={modal.tuition.payInvoiceId}
                  setPayInvoiceId={modal.tuition.setPayInvoiceId}
                  payAmount={modal.tuition.payAmount}
                  setPayAmount={modal.tuition.setPayAmount}
                  payMethod={modal.tuition.payMethod}
                  setPayMethod={modal.tuition.setPayMethod}
                  payMemo={modal.tuition.payMemo}
                  setPayMemo={modal.tuition.setPayMemo}
                  onOpenPayModal={modal.tuition.onOpenPayModal}
                  onProcessPayment={modal.tuition.onProcessPayment}
                  onOpenTextbookSale={() => modal.textbooks.setIsStudentSaleModalOpen(true)}
                  onOpenTextbookTab={() => modal.setCurrentTab('textbooks')}
                  onOpenTextbookPayment={(sale) => {
                    modal.textbooks.setSelectedStudentSaleForPay(sale);
                    modal.textbooks.setIsStudentTbPaymentModalOpen(true);
                  }}
                />
              )}

              {modal.currentTab === 'consultations' && (
                <StudentDetailConsultationsTab
                  allConsultations={modal.allConsultations}
                  isAddCstOpen={modal.consultations.isAddCstOpen}
                  setIsAddCstOpen={modal.consultations.setIsAddCstOpen}
                  newCstType={modal.consultations.newCstType}
                  setNewCstType={modal.consultations.setNewCstType}
                  newCstContent={modal.consultations.newCstContent}
                  setNewCstContent={modal.consultations.setNewCstContent}
                  newCstResult={modal.consultations.newCstResult}
                  setNewCstResult={modal.consultations.setNewCstResult}
                  newCstNextDate={modal.consultations.newCstNextDate}
                  setNewCstNextDate={modal.consultations.setNewCstNextDate}
                  onSaveConsultation={modal.consultations.onSave}
                />
              )}

              {modal.currentTab === 'memo' && <StudentDetailMemoTab student={student} />}
              {detailExtension?.renderExtraTab?.({ tab: modal.currentTab, student, modal })}
            </div>
          </div>
        </div>
        </div>
      </Modal>

      {detailExtension?.renderModals?.({
        student,
        textbooks: modal.textbooks,
        triggerRefresh: modal.triggerRefresh,
        onCloseDetail: onClose,
      })}

      {renderGuardianInvite({
        studentId: student.id,
        studentName: student.name,
        isOpen: modal.guardianLinkOpen,
        onClose: () => modal.setGuardianLinkOpen(false),

      })}

      <StudentGrowthReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        student={student}
      />
    </>
  );
};
