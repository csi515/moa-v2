import React, { useState } from 'react';
import { FormModal } from '@/shared/components/ui/FormModal';
import { Input } from '@/shared/components/ui/Input';

type Props = {
  open: boolean;
  onClose: () => void;
  onConfirm: (pin: string, reason: string) => void;
};

export function ExportProtectionModal({ open, onClose, onConfirm }: Props) {
  const [pin, setPin] = useState('');
  const [reason, setReason] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onConfirm(pin, reason.trim());
    setPin('');
    setReason('');
  };

  return (
    <FormModal
      isOpen={open}
      onClose={onClose}
      onSubmit={handleSubmit}
      title="명부 반출 확인"
      description="사업자 마스터 PIN과 반출 사유를 입력해야 회원 명부를 내려받을 수 있습니다."
      maxWidth="md"
      submitLabel="확인하고 내려받기"
      submitDisabled={pin.length < 4 || reason.trim().length < 2}
    >
      <div className="space-y-3">
        <Input
          type="password"
          inputMode="numeric"
          value={pin}
          onChange={(event) => setPin(event.target.value)}
          placeholder="마스터 PIN"
          className="min-h-12"
        />
        <Input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="반출 사유"
          className="min-h-12"
        />
      </div>
    </FormModal>
  );
}
