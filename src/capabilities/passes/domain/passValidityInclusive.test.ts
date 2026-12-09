/**
 * 이용권·사물함 유효기간 = 만료일 포함(inclusive) 규칙.
 * N일권은 시작일을 1일째로 세어 N일째 되는 날이 만료일이고, 만료일 당일까지 사용 가능하다.
 * 계산(발급·연장), 표시(D-day), 만료 판정(엔진·필터·사물함 그리드)이 모두 이 규칙을 따른다.
 *
 * 실행: npm run test:pass-validity-inclusive
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extendInclusiveEndDateIso, inclusiveEndDateIso, calculateRemainingDays } from '@/shared/utils/localDate';
import { evaluatePassValidity, type PassDefinition } from './passesEngine';
import { resolveEffectivePassStatus } from './passesFilterPredicate';

// 1. 계산: 90일권 2026-12-09 시작 → 2027-03-08 만료 (시작일 포함 90일)
assert.equal(inclusiveEndDateIso('2026-12-09', 90), '2027-03-08');
assert.equal(inclusiveEndDateIso('2026-12-09', 1), '2026-12-09', '1일권은 당일 만료');
assert.equal(inclusiveEndDateIso('2026-12-09', 30), '2027-01-07');
assert.equal(inclusiveEndDateIso('2028-02-01', 29), '2028-02-29', '윤년');
assert.equal(inclusiveEndDateIso('2026-12-09', 0), '2026-12-09', '0/음수는 최소 1일');

// 기간 일수 = 만료일 - 시작일 + 1
const span = (s: string, e: string) => Math.round((Date.parse(e) - Date.parse(s)) / 86_400_000) + 1;
assert.equal(span('2026-12-09', inclusiveEndDateIso('2026-12-09', 90)), 90);

// 연장: 유효 중이면 만료일 다음 날부터 N일, 만료 후면 오늘부터 N일
assert.equal(extendInclusiveEndDateIso('2027-01-07', 30, '2026-12-20'), '2027-02-06');
assert.equal(extendInclusiveEndDateIso('2026-12-20', 30, '2026-12-20'), '2027-01-19', '만료일 당일 연장');
assert.equal(extendInclusiveEndDateIso('2026-12-01', 30, '2026-12-20'), '2027-01-18', '만료 후 연장은 오늘 포함');
assert.equal(extendInclusiveEndDateIso(null, 30, '2026-12-20'), '2027-01-18');

// 2. 만료 판정 (엔진): 만료일 당일 사용 가능, 다음 날 만료
const pass: PassDefinition = {
  id: 'p1',
  organizationId: 'o1',
  customerId: 'c1',
  passName: '90일권',
  passType: 'PERIOD_BASED',
  totalCount: 0,
  remainingCount: 0,
  startDate: '2026-12-09',
  endDate: inclusiveEndDateIso('2026-12-09', 90),
  status: 'ACTIVE',
} as PassDefinition;
assert.equal(evaluatePassValidity(pass, '2026-12-09').canUse, true, '시작일 사용 가능');
assert.equal(evaluatePassValidity(pass, '2027-03-08').canUse, true, '만료일 당일 사용 가능');
assert.equal(evaluatePassValidity(pass, '2027-03-09').reason, 'EXPIRED', '만료일 다음 날 만료');

// 3. 만료 판정 (목록 필터): 만료일 23:59 까지 ACTIVE
const row = { status: 'ACTIVE', expires_at: '2027-03-08', remaining_count: 0, pass_type: 'PERIOD_BASED' } as const;
assert.equal(resolveEffectivePassStatus(row as never, new Date(2027, 2, 8, 23, 59)), 'ACTIVE');
assert.equal(resolveEffectivePassStatus(row as never, new Date(2027, 2, 9, 0, 0, 1)), 'EXPIRED');

// 4. 표시 (D-day): 만료일 당일 D-0, 전날 D-1, 다음 날 음수 (KST)
assert.equal(calculateRemainingDays('2027-03-08', new Date('2027-03-08T23:30:00+09:00')), 0);
assert.equal(calculateRemainingDays('2027-03-08', new Date('2027-03-07T00:10:00+09:00')), 1);
assert.equal(calculateRemainingDays('2027-03-08', new Date('2027-03-09T00:10:00+09:00')), -1);
// 발급 당일 남은 일수 = N - 1 (오늘 포함 N일)
assert.equal(calculateRemainingDays(inclusiveEndDateIso('2026-12-09', 90), new Date('2026-12-09T10:00:00+09:00')), 89);

// 5. 사물함 만료 판정(만료일 당일 OCCUPIED)은 locker/domain/lockerEngine.test.ts 에서 검증

// 6. 발급 경로는 규칙 헬퍼만 쓴다 (Date.now() + N*86400000 → N+1일 버그 재발 방지)
const root = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
for (const rel of [
  'src/capabilities/passes/services/passesService.ts',
  'src/capabilities/locker/services/lockerService.ts',
]) {
  const code = readFileSync(join(root, rel), 'utf8');
  assert.doesNotMatch(code, /Date\.now\(\)\s*\+\s*[\w.]+\s*\*\s*86_?400_?000/, `${rel}: 만료일 계산은 inclusiveEndDateIso 사용`);
  assert.match(code, /inclusiveEndDateIso\(/, `${rel}: inclusiveEndDateIso 사용`);
}

console.log('passValidityInclusive.test.ts: ok');
