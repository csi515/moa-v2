/**
 * Supabase/Refine 로그인 실패 메시지를 사용자용 한글 안내로 변환한다.
 */
export function mapLoginErrorMessage(raw?: string | null): string {
  const fallback =
    '이메일 또는 비밀번호가 올바르지 않습니다. 계정이 없다면 회원가입을 진행해 주세요.';
  if (!raw?.trim()) return fallback;

  if (/email not confirmed|email_not_confirmed/i.test(raw)) {
    return '이메일 인증이 완료되지 않았습니다. 받은편지함의 확인 링크를 눌러 주세요.';
  }
  if (/invalid login credentials|invalid_credentials/i.test(raw)) {
    return fallback;
  }
  if (/user not found|no user found/i.test(raw)) {
    return '등록되지 않은 계정입니다. 회원가입 후 다시 로그인해 주세요.';
  }
  if (/too many requests|rate limit/i.test(raw) && !/email rate limit|over_email_send_rate_limit/i.test(raw)) {
    return '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.';
  }
  if (/for security purposes|only request this after|over_email_send_rate_limit|email rate limit/i.test(raw)) {
    return '요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요.';
  }
  if (/unable to validate email|invalid format|email_address_invalid|email address .* is invalid/i.test(raw)) {
    return '올바른 이메일 주소를 입력해 주세요.';
  }
  if (/password should be at least|weak_password|password is known to be weak|password should contain/i.test(raw)) {
    return '비밀번호가 너무 약합니다. 6자 이상으로 영문·숫자를 섞어 입력해 주세요.';
  }
  if (/signups? not allowed|signup_disabled/i.test(raw)) {
    return '현재 이메일 가입이 제한되어 있습니다. 다른 로그인 수단을 이용해 주세요.';
  }
  if (/failed to fetch|networkerror|network_error|retryablefetcherror|fetch failed/i.test(raw)) {
    return '네트워크 연결이 불안정합니다. 인터넷 연결 상태를 확인하고 다시 시도해 주세요.';
  }
  if (/timeout|aborted/i.test(raw)) {
    return '서버 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.';
  }
  if (/access_denied|user_cancelled/i.test(raw)) {
    return '로그인이 취소되었습니다.';
  }

  return raw;
}

/** 미확인 이메일 오류인지 (재발송 CTA 표시용) */
export function isEmailNotConfirmedError(raw?: string | null): boolean {
  return /email not confirmed|email_not_confirmed|이메일 인증이 완료되지 않았습니다/i.test(
    raw ?? ''
  );
}
