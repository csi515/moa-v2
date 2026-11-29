import type { FC } from 'react';
import { Modal } from '@/shared/components';
import { Button } from '@/shared/components/ui';
import {
  CustomerForm,
  type CustomerFormMode,
  type CustomerFormValues,
} from '@/core/customer/components/CustomerForm';
import { RETAIL_CUSTOMER_COPY as COPY } from './customerCopy';

type Props = {
  open: boolean;
  mode: CustomerFormMode;
  title: string;
  initialValues?: Partial<CustomerFormValues>;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmit: (values: CustomerFormValues) => void | Promise<void>;
};

const FORM_ID = 'retail-customer-form-host';

/** 데스크톱·모바일 모두 Modal(모바일=바텀시트) + sticky footer. */
export const RetailCustomerFormHost: FC<Props> = ({
  open,
  mode,
  title,
  initialValues,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  if (!open) return null;

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={title}
      maxWidth="md"
      intent="form"
      dirty
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={isSubmitting}
          >
            취소
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            size="md"
            isLoading={isSubmitting}
            disabled={isSubmitting}
          >
            {mode === 'create' ? COPY.register : '저장'}
          </Button>
        </div>
      }
    >
      <div className="p-4 sm:p-6">
        <CustomerForm
          key={`${mode}-${initialValues?.name ?? ''}-${initialValues?.phone ?? ''}`}
          mode={mode}
          initialValues={initialValues}
          onSubmit={onSubmit}
          isSubmitting={isSubmitting}
          idPrefix={`retail-customer-${mode}`}
          formId={FORM_ID}
          hideActions
          suggestedTags={[...COPY.suggestedTags]}
        />
      </div>
    </Modal>
  );
};
