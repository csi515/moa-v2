import React, { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { focusInitialElement, trapTabKey } from './modalFocus';

export interface SideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  side?: 'left' | 'right';
  widthClassName?: string;
  children: ReactNode;
}

/**
 * 전 업종 공용 사이드 드로어 프리미티브 (모바일 햄버거 메뉴 등).
 * Escape 닫기, 포커스 트랩, 바디 스크롤 잠금, Safe Area, 44px 닫기 타깃을 기본 제공한다.
 */
export const SideDrawer: React.FC<SideDrawerProps> = ({
  isOpen,
  onClose,
  title,
  description,
  side = 'left',
  widthClassName = 'w-[min(86vw,20rem)]',
  children,
}) => {
  const titleId = useId();
  const descriptionId = useId();
  const drawerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const active = document.activeElement;
    triggerRef.current = active instanceof HTMLElement ? active : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const frame = window.requestAnimationFrame(() => {
      if (drawerRef.current) {
        focusInitialElement(drawerRef.current);
      }
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (drawerRef.current) {
        trapTabKey(event, drawerRef.current);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      triggerRef.current?.focus?.();
    };
  }, [isOpen]);

  if (!mounted || typeof document === 'undefined') return null;

  const isLeft = side === 'left';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className={`fixed inset-0 z-[100] flex ${isLeft ? 'justify-start' : 'justify-end'} bg-slate-900/55 backdrop-blur-xs`}
          onClick={onClose}
          role="presentation"
        >
          <motion.div
            ref={drawerRef}
            tabIndex={-1}
            initial={{ x: isLeft ? '-100%' : '100%' }}
            animate={{ x: 0 }}
            exit={{ x: isLeft ? '-100%' : '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            className={`${widthClassName} h-full max-h-dvh bg-white shadow-2xl border-slate-200 ${
              isLeft ? 'border-r' : 'border-l'
            } flex flex-col overflow-hidden pt-[env(safe-area-inset-top)]`}
          >
            <div className="px-4 py-3 border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 id={titleId} className="font-bold text-slate-900 text-sm truncate">
                  {title}
                </h3>
                {description ? (
                  <p id={descriptionId} className="text-[11px] text-slate-500 truncate mt-0.5">
                    {description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0"
                aria-label="메뉴 닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
