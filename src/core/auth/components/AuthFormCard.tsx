import React, { useState, type FormEvent } from 'react';
import { Loader2, Mail, User } from 'lucide-react';
import { LegalModal } from '@/core/legal';
import { AlertBanner, Button, Input, PasswordInput } from '@/shared/components/ui';
import type { AuthMode } from '../hooks/useAuthForm';

interface AuthFormCardProps {
  mode: AuthMode;
  email: string;
  password: string;
  fullName: string;
  showPassword: boolean;
  agreedToTerms: boolean;
  loading: boolean;
  error: string | null;
  info: string | null;
  emailPending?: boolean;
  resendLoading?: boolean;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onFullNameChange: (value: string) => void;
  onShowPasswordToggle: () => void;
  onAgreedToTermsChange: (value: boolean) => void;
  onSwitchMode: (mode: AuthMode) => void;
  onSubmit: (event: FormEvent) => void;
  onResendConfirmation?: () => void;
}

export function AuthFormCard({
  mode,
  email,
  password,
  fullName,
  showPassword,
  agreedToTerms,
  loading,
  error,
  info,
  emailPending = false,
  resendLoading = false,
  onEmailChange,
  onPasswordChange,
  onFullNameChange,
  onShowPasswordToggle,
  onAgreedToTermsChange,
  onSwitchMode,
  onSubmit,
  onResendConfirmation,
}: AuthFormCardProps) {
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'terms' | 'privacy'>('terms');

  const openLegalModal = (tab: 'terms' | 'privacy', e: React.MouseEvent) => {
    e.preventDefault();
    setModalTab(tab);
    setLegalModalOpen(true);
  };

  const termsLabel = (
    <span>
      <button
        type="button"
        onClick={(e) => openLegalModal('terms', e)}
        className="text-slate-800 underline font-semibold hover:text-slate-900"
      >
        이용약관
      </button>
      과{' '}
      <button
        type="button"
        onClick={(e) => openLegalModal('privacy', e)}
        className="text-slate-800 underline font-semibold hover:text-slate-900"
      >
        개인정보처리방침
      </button>
      에 동의합니다 (필수)
    </span>
  );

  return (
    <>
      {mode !== 'forgot' && (
        <div className="flex rounded-xl bg-slate-100 p-1 mb-6">
          <button
            type="button"
            data-testid="tab-login" onClick={() => onSwitchMode('login')}
            className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-colors min-h-[44px] ${
              mode === 'login'
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            로그인
          </button>
          <button
            type="button"
            data-testid="tab-signup" onClick={() => onSwitchMode('signup')}
            className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-colors min-h-[44px] ${
              mode === 'signup'
                ? 'bg-white text-slate-800 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            회원가입
          </button>
        </div>
      )}

      {mode === 'forgot' && (
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">비밀번호 찾기</h2>
          <button
            type="button"
            onClick={() => onSwitchMode('login')}
            className="text-sm font-bold text-slate-800 hover:text-slate-900 min-h-[44px] flex items-center"
          >
            로그인으로 돌아가기
          </button>
        </div>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        {mode === 'signup' && (
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-xs font-semibold text-slate-700">이름 (실명)</label>
              <span className="text-[11px] text-slate-400">원장님, 직원, 수강생 이름</span>
            </div>
            <Input
              type="text"
              required
              leftIcon={<User className="w-4 h-4" />}
              value={fullName}
              onChange={(e) => onFullNameChange(e.target.value)}
              data-testid="signup-name-input"
              placeholder="홍길동"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">이메일 계정</label>
          <Input
            type="email"
            required
            leftIcon={<Mail className="w-4 h-4" />}
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            data-testid="signup-email-input"
            placeholder="director@example.com"
          />
        </div>

        {mode !== 'forgot' && (
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-xs font-semibold text-slate-700">비밀번호</label>
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => onSwitchMode('forgot')}
                  className="text-xs text-slate-800 hover:text-slate-900 font-semibold"
                >
                  비밀번호를 잊으셨나요?
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">영문·숫자 포함 6자 이상</span>
              )}
            </div>
            <PasswordInput
              required
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              data-testid="signup-password-input"
              placeholder={mode === 'signup' ? '6자 이상 입력' : '••••••••'}
              minLength={6}
            />
          </div>
        )}

        {mode === 'signup' && (
          <div className="pt-1">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreedToTerms}
                data-testid="signup-terms-checkbox" onChange={(e) => onAgreedToTermsChange(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-800 focus:ring-slate-900"
              />
              <span className="text-xs text-slate-600 leading-relaxed">{termsLabel}</span>
            </label>
          </div>
        )}

        {error && (
          <AlertBanner
            variant="error"
            data-testid={mode === 'login' ? 'auth-login-error' : undefined}
          >
            {error}
          </AlertBanner>
        )}

        {info && (
          <AlertBanner variant="success" data-testid="auth-info-banner">
            {info}
          </AlertBanner>
        )}

        {emailPending && onResendConfirmation && (
          <div
            className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 space-y-2"
            data-testid="email-pending-panel"
          >
            <p className="font-semibold">이메일 확인이 필요합니다</p>
            <p className="text-xs text-slate-800">
              메일이 보이지 않으면 스팸함을 확인하거나 아래 버튼으로 다시 받아 주세요.
            </p>
            <button
              type="button"
              onClick={onResendConfirmation}
              disabled={resendLoading}
              data-testid="resend-confirmation-btn"
              className="w-full py-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 text-xs font-bold min-h-[44px] disabled:opacity-50"
            >
              {resendLoading ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> 재발송 중...
                </span>
              ) : (
                '확인 메일 다시 받기'
              )}
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('login')}
              className="w-full text-xs font-bold text-slate-800 hover:underline min-h-[44px]"
            >
              로그인 화면으로 이동
            </button>
          </div>
        )}

        {!emailPending && (
          <Button
            type="submit"
            variant="primary"
            size="md"
            data-testid="signup-submit-btn"
            disabled={loading}
            isLoading={loading}
            className="w-full"
          >
            {mode === 'login' && '이메일로 로그인'}
            {mode === 'signup' && '이메일로 가입하기'}
            {mode === 'forgot' && '재설정 링크 보내기'}
          </Button>
        )}
      </form>

      {/* 약관 및 개인정보처리방침 팝업 모달 */}
      <LegalModal
        isOpen={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        initialTab={modalTab}
        onAgree={() => onAgreedToTermsChange(true)}
      />
    </>
  );
}
