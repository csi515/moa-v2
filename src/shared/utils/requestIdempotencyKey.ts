/**
 * 요청 멱등 키 생성 (이용권 발급 등 "한 번의 제출 = 한 번의 반영"이 필요한 작업).
 *
 * 모달을 열 때 한 번 만들고 ref 에 보관해, 같은 모달 안에서의 더블클릭·재시도는
 * 같은 키로 서버에 보낸다. 서버(issue_pass_atomic)는 같은 사업장의 같은 키에 대해
 * 기존 결과를 돌려주므로 2장 발급되지 않는다.
 */
export function createRequestIdempotencyKey(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  // randomUUID 미지원(비보안 컨텍스트 등) 폴백
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = c.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}
