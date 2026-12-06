import React, { useState, useEffect } from 'react';
import type { Student } from '@/types/customer';
import { Check } from 'lucide-react';
import { useTerminology } from '@/core/terminology';
import { Modal } from '@/shared/components/ui';

interface AbsentReasonModalProps {
  isOpen: boolean;
  student: Student | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

const COMMON_REASONS = [
  '감기 / 병원 진료',
  '학교 시험 / 방과후 수업',
  '가족 행사 / 여행',
  '개인 사정 / 기타',
  '무단 결석 / 연락 안됨'
];

export const AbsentReasonModal: React.FC<AbsentReasonModalProps> = ({
  isOpen,
  student,
  onClose,
  onConfirm
}) => {
  const { t } = useTerminology();
  const customerWord = t('customer.singular', '원생');

  const [selectedReason, setSelectedReason] = useState(COMMON_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset state when opening/closing or target changes
  useEffect(() => {
    if (isOpen) {
      setSelectedReason(COMMON_REASONS[0]);
      setCustomReason('');
      setIsSubmitting(false);
    }
  }, [isOpen, student]);

  if (!isOpen || !student) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    const finalReason = customReason.trim() || selectedReason;
    onConfirm(finalReason);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="결석 사유 입력"
      description={`${student.name} ${customerWord} (${student.school} ${student.grade})`}
      maxWidth="md"
    >
        {/* Form */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              자주 쓰는 결석 사유 선택
            </label>
            <div className="grid grid-cols-1 gap-1.5">
              {COMMON_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => {
                    setSelectedReason(reason);
                    setCustomReason('');
                  }}
                  className={`p-2.5 rounded-xl text-left text-xs font-semibold border transition-all cursor-pointer flex items-center justify-between ${
                    selectedReason === reason && !customReason
                      ? 'bg-rose-50 border-rose-300 text-rose-800 ring-1 ring-rose-400'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span>{reason}</span>
                  {selectedReason === reason && !customReason && (
                    <Check className="w-3.5 h-3.5 text-rose-600" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              직접 입력 (선택 사항)
            </label>
            <input
              type="text"
              placeholder="직접 사유 입력 시 여기에 작성..."
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? '처리 중...' : '결석 처리 완료'}
            </button>
          </div>
        </form>
    </Modal>
  );
};
