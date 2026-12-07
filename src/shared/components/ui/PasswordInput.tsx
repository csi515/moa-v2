import React, { forwardRef, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { Input, type InputProps } from './Input';

export interface PasswordInputProps extends Omit<InputProps, 'type' | 'rightIcon' | 'onClear'> {
  /** 좌측 자물쇠 아이콘 표시 여부 (기본 true) */
  showLockIcon?: boolean;
  /** 비밀번호 보기 버튼 aria-label */
  toggleLabelShow?: string;
  /** 비밀번호 숨기기 버튼 aria-label */
  toggleLabelHide?: string;
}

/**
 * 보기/숨기기 토글(44px 터치 영역)이 내장된 공통 비밀번호 입력 컴포넌트.
 */
export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  (
    {
      showLockIcon = true,
      leftIcon,
      toggleLabelShow = '비밀번호 보기',
      toggleLabelHide = '비밀번호 숨기기',
      className = '',
      ...rest
    },
    ref
  ) => {
    const [visible, setVisible] = useState(false);

    return (
      <div className="relative w-full">
        <Input
          ref={ref}
          type={visible ? 'text' : 'password'}
          leftIcon={leftIcon ?? (showLockIcon ? <Lock className="w-4 h-4" /> : undefined)}
          className={`pr-12 ${className}`}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg"
          aria-label={visible ? toggleLabelHide : toggleLabelShow}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    );
  }
);

PasswordInput.displayName = 'PasswordInput';
