/**
 * 이름(+연락처)으로 기존 고객을 고르는 순수 함수.
 *
 * 이름만으로 `.maybeSingle()` 조회하면 동명이인이 2명 이상일 때 PostgREST 가
 * 오류(+data null)를 돌려주고, 이를 "없음"으로 오인해 고객을 또 만들어
 * 엉뚱한(새) 고객에게 이용권·사물함이 붙는다. 이 함수로 결정을 명시한다.
 */
export type CustomerNameCandidate = { id: string; phone?: string | null };

export type CustomerNameMatch =
  | { kind: 'existing'; id: string }
  | { kind: 'create' }
  | { kind: 'ambiguous'; count: number };

function phoneDigits(value?: string | null): string {
  return String(value ?? '').replace(/\D/g, '');
}

export function pickCustomerNameMatch(
  candidates: readonly CustomerNameCandidate[],
  phone?: string | null
): CustomerNameMatch {
  if (candidates.length === 0) return { kind: 'create' };

  const wanted = phoneDigits(phone);
  if (wanted) {
    const byPhone = candidates.filter((c) => phoneDigits(c.phone) === wanted);
    if (byPhone.length === 1) return { kind: 'existing', id: byPhone[0].id };
    if (byPhone.length > 1) return { kind: 'ambiguous', count: byPhone.length };
  }

  if (candidates.length === 1) return { kind: 'existing', id: candidates[0].id };
  return { kind: 'ambiguous', count: candidates.length };
}

export const AMBIGUOUS_CUSTOMER_NAME_MESSAGE =
  '같은 이름이 여러 명 등록되어 있습니다. 연락처를 정확히 입력해 주세요.';
