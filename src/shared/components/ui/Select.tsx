import React, { forwardRef, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options?: readonly SelectOption[];
  hasError?: boolean;
  selectSize?: 'sm' | 'md' | 'lg';
  placeholder?: string;
}

const SIZE_CLASSES = {
  sm: 'min-h-[36px] h-9 text-xs pl-3 pr-9',
  md: 'min-h-[44px] h-11 text-sm pl-3.5 pr-10',
  lg: 'min-h-[48px] h-12 text-sm sm:text-base pl-4 pr-10',
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      options,
      hasError = false,
      selectSize = 'md',
      placeholder,
      className = '',
      children,
      disabled,
      ...rest
    },
    ref
  ) => {
    return (
      <div className="relative w-full flex items-center">
        <select
          ref={ref}
          disabled={disabled}
          className={`w-full appearance-none bg-slate-50 border rounded-xl text-slate-900 font-medium transition-all focus:bg-white focus:outline-none focus:ring-2 disabled:opacity-50 disabled:bg-slate-100 disabled:pointer-events-none ${
            hasError
              ? 'border-rose-300 bg-rose-50/20 focus:ring-rose-500 focus:border-rose-400'
              : 'border-slate-200 focus:ring-slate-900 focus:border-transparent'
          } ${SIZE_CLASSES[selectSize]} ${className}`}
          {...rest}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3" />
      </div>
    );
  }
);

Select.displayName = 'Select';
