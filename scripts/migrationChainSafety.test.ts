/**
 * 마이그레이션 체인 안전 가드 (정적). 실행: npm run test:migration-chain-safety
 * - supabase/migrations 에 down(롤백) 파일 금지 → supabase/rollbacks/
 * - 전 테이블 초기화(DELETE FROM auth.users / core.organizations 무조건 삭제) 금지 → supabase/archive/
 * - 드리프트 보정 마이그레이션의 함수 본문이 원본과 동일
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const migDir = join(root, 'supabase/migrations');
const files = readdirSync(migDir).filter((f) => f.endsWith('.sql'));
const strip = (s: string) => s.replace(/--[^\n]*/g, '');

for (const f of files) {
  assert.doesNotMatch(f, /_down\.sql$|rollback/i, `${f}: down/rollback 파일은 supabase/rollbacks/ 로`);
  const sql = strip(readFileSync(join(migDir, f), 'utf8'));
  assert.doesNotMatch(sql, /DELETE\s+FROM\s+auth\.users\s*;/i, `${f}: auth.users 전체 삭제 금지`);
  assert.doesNotMatch(sql, /DELETE\s+FROM\s+core\.(organizations|customers|profiles)\s*;/i, `${f}: 전체 데이터 삭제 금지`);
}

// 같은 version 중복 금지 (기존 1건은 운영에 이미 둘 다 적용되어 있어 예외)
const KNOWN_DUPLICATE_VERSIONS = new Set(['20261018092000']);
const seen = new Map<string, number>();
for (const f of files) seen.set(f.split('_')[0], (seen.get(f.split('_')[0]) ?? 0) + 1);
for (const [v, n] of seen) {
  if (n > 1) assert.ok(KNOWN_DUPLICATE_VERSIONS.has(v), `같은 version(${v}) 의 마이그레이션이 ${n}개`);
}

const read = (f: string) => readFileSync(join(migDir, f), 'utf8');
const fnBlock = (sql: string, header: string) => {
  const i = sql.indexOf(header);
  assert.ok(i >= 0, `missing ${header}`);
  return sql.slice(i, sql.indexOf('\n$$;', i) + 4);
};
const reassert = read('20261209090000_reassert_latest_shared_functions.sql');
const h1 = 'CREATE OR REPLACE FUNCTION core.member_has_org_permission(p_org uuid, p_key text)';
assert.equal(fnBlock(reassert, h1), fnBlock(read('20261022140000_meal_survey.sql'), h1));
const h2 = 'CREATE OR REPLACE FUNCTION core.book_schedule_slot(\n  p_tenant_id UUID,';
assert.equal(fnBlock(reassert, h2), fnBlock(read('20261128210000_phase3_allocation_tax_lifecycle_policies.sql'), h2));
// 이후에 같은 함수를 다시 정의하는 마이그레이션이 생기면 보정 파일도 갱신해야 한다
for (const f of files.filter((n) => n > '20261209090000_reassert_latest_shared_functions.sql')) {
  const sql = strip(read(f));
  assert.doesNotMatch(sql, /FUNCTION\s+core\.(member_has_org_permission|book_schedule_slot)\s*\(/i, `${f} redefines a reasserted function`);
}

console.log('migrationChainSafety.test.ts: ok');
