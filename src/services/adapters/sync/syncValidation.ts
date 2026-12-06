const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Supabase uuid 컬럼 전송 전 유효한 UUID v1~v5 문자열인지 검사한다.
 */
export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value.trim());
}

/**
 * 선택적 UUID 외래키(예: teacher_id, parent_id)를 정규화한다.
 * 로컬 시드/더미 식별자(예: "t-director")나 빈 문자열은 null로 변환해 PostgREST 22P02 400 오류를 차단한다.
 */
export function toOptionalUuid(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return UUID_PATTERN.test(trimmed) ? trimmed : null;
}

export interface SyncRowCheckResult {
  ok: boolean;
  reason?: string;
}

/**
 * 로컬 캐시→원격 DB 동기화 직전 배치 행들을 검증해 비정형 행이 전체 동기화를 400 오류로 중단시키지 않게 걸러낸다.
 */
export function filterValidSyncRows<T>(
  rows: T[],
  validate: (row: T) => SyncRowCheckResult,
  context: string
): T[] {
  const valid: T[] = [];
  for (const row of rows) {
    const res = validate(row);
    if (res.ok) {
      valid.push(row);
    } else {
      console.warn(`[syncValidation:${context}] 비정형 로컬 행 동기화 제외:`, res.reason ?? 'invalid row');
    }
  }
  return valid;
}

/**
 * 공통 고객/학생 원격 행 기본 무결성 검사 (id, organization_id UUID 및 이름 존재 여부).
 */
export function validatePersonSyncRow(row: {
  id?: unknown;
  organizationId?: unknown;
  name?: unknown;
}): SyncRowCheckResult {
  if (!isValidUuid(row.id)) {
    return { ok: false, reason: `invalid id: ${String(row.id)}` };
  }
  if (!isValidUuid(row.organizationId)) {
    return { ok: false, reason: `invalid organizationId: ${String(row.organizationId)}` };
  }
  if (typeof row.name !== 'string' || row.name.trim().length === 0) {
    return { ok: false, reason: 'empty name' };
  }
  return { ok: true };
}
