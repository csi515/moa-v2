/**
 * 이용권 발급 / 사물함 배정 RPC(issue_pass_atomic / assign_locker_atomic) 오류 → 사용자 문구.
 *
 * 고객 매칭(이름 + 연락처)은 서버 RPC 한 트랜잭션 안에서 처리한다.
 *  - 이름 일치 후보 중 연락처(숫자만) 일치 1명 → 그 고객
 *  - 후보 1명 → 그 고객 / 0명 → 새로 생성
 *  - 그 외(동명이인인데 연락처로 못 고름) → AMBIGUOUS_CUSTOMER_NAME
 * RPC 는 `CODE: 한국어 설명` 형식으로 RAISE 하므로 설명만 노출한다.
 */
export const AMBIGUOUS_CUSTOMER_NAME_MESSAGE =
  '같은 이름이 여러 명 등록되어 있습니다. 연락처를 정확히 입력해 주세요.';

export function mapCustomerIssueRpcError(message: string | null | undefined): string {
  const raw = String(message ?? '').trim();
  if (!raw) return '처리 중 오류가 발생했습니다. 다시 시도해 주세요.';
  if (/^AMBIGUOUS_CUSTOMER_NAME\b/.test(raw)) return AMBIGUOUS_CUSTOMER_NAME_MESSAGE;
  const coded = /^[A-Z][A-Z_]+:\s*([\s\S]+)$/.exec(raw);
  if (coded) return coded[1].trim();
  if (/not authenticated/i.test(raw)) return '로그인이 만료되었습니다. 다시 로그인해 주세요.';
  if (/permission denied/i.test(raw)) return '이 사업장에서 이 작업을 할 권한이 없습니다.';
  if (/could not find the function|PGRST202/i.test(raw)) {
    return '서버 업데이트가 아직 적용되지 않았습니다. 관리자에게 문의해 주세요.';
  }
  return raw;
}
