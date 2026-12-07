import React, { type ReactNode } from 'react';

export type AlertBannerVariant = 'error' | 'success' | 'warning' | 'info';

export interface AlertBannerProps {
  variant?: AlertBannerVariant;
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  role?: 'alert' | 'status';
  'data-testid'?: string;
}

const VARIANT_CLASSES: Record<AlertBannerVariant, string> = {
  error: 'bg-rose-50 border-rose-200 text-rose-700',
  success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  warning: 'bg-amber-50 border-amber-200 text-amber-900',
  info: 'bg-slate-50 border-slate-200 text-slate-800',
};

/**
 * 인라인 오류·성공·경고·안내 메시지를 일관된 톤으로 표시하는 공통 배너.
 */
export const AlertBanner: React.FC<AlertBannerProps> = ({
  variant = 'info',
  title,
  children,
  className = '',
  role,
  'data-testid': testId,
}) => {
  const resolvedRole = role ?? (variant === 'error' ? 'alert' : 'status');

  return (
    <div
      role={resolvedRole}
      data-testid={testId}
      className={`p-3 rounded-xl border text-xs sm:text-sm font-medium ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {title && <p className="font-bold mb-1">{title}</p>}
      <div>{children}</div>
    </div>
  );
};
