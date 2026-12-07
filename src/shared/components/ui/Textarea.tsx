import React, { forwardRef, type TextareaHTMLAttributes } from 'react';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
  textareaSize?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'text-xs px-3 py-2',
  md: 'text-sm px-3.5 py-2.5',
  lg: 'text-sm sm:text-base px-4 py-3',
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      hasError = false,
      textareaSize = 'md',
      className = '',
      disabled,
      ...rest
    },
    ref
  ) => {
    return (
      <textarea
        ref={ref}
        disabled={disabled}
        className={`w-full bg-slate-50 border rounded-xl placeholder:text-slate-400 text-slate-900 transition-all focus:bg-white focus:outline-none focus:ring-2 disabled:opacity-50 disabled:bg-slate-100 disabled:pointer-events-none ${
          hasError
            ? 'border-rose-300 bg-rose-50/20 focus:ring-rose-500 focus:border-rose-400'
            : 'border-slate-200 focus:ring-slate-900 focus:border-transparent'
        } ${SIZE_CLASSES[textareaSize]} ${className}`}
        {...rest}
      />
    );
  }
);

Textarea.displayName = 'Textarea';
