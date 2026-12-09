/**
 * 이용권 발급 / 사물함 배정 원자 RPC 계약 (정적). 실행: npm run test:issue-pass-locker-atomic-contract
 * 로컬 PostgreSQL 재생 시나리오는 PR 설명 참고 (원격 DB 미적용).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mig = readFileSync(
  join(root, 'supabase/migrations/20261209120000_atomic_issue_pass_assign_locker.sql'),
  'utf8'
);
const passesService = readFileSync(join(root, 'src/capabilities/passes/services/passesService.ts'), 'utf8');
const lockerService = readFileSync(join(root, 'src/capabilities/locker/services/lockerService.ts'), 'utf8');

// 데이터 파괴 없음
assert.doesNotMatch(mig, /\bDROP\s+TABLE\b|\bDELETE\s+FROM\b|\bTRUNCATE\b|\bALTER\s+TABLE\b/i);

for (const fn of ['issue_pass_atomic', 'assign_locker_atomic', '_resolve_customer_by_name_for_issue']) {
  const body = mig.match(new RegExp(`CREATE OR REPLACE FUNCTION core\\.${fn}\\([\\s\\S]*?\\$func\\$;`))?.[0];
  assert.ok(body, `${fn} not found`);
  assert.match(body, /SECURITY DEFINER/);
  assert.match(body, /SET search_path = core, public/);
}

for (const fn of ['issue_pass_atomic', 'assign_locker_atomic']) {
  const body = mig.match(new RegExp(`CREATE OR REPLACE FUNCTION core\\.${fn}\\([\\s\\S]*?\\$func\\$;`))![0];
  assert.match(body, /auth\.uid\(\) IS NULL/);
  assert.match(body, /core\.is_org_staff_actor\(p_organization_id\)/);
  assert.match(body, /p_expires_at < p_start_date/);
  assert.match(mig, new RegExp(`GRANT EXECUTE ON FUNCTION core\\.${fn}\\([^)]*\\) TO authenticated`));
  assert.match(mig, new RegExp(`REVOKE EXECUTE ON FUNCTION core\\.${fn}\\([^)]*\\) FROM anon`));
}

const locker = mig.match(/CREATE OR REPLACE FUNCTION core\.assign_locker_atomic\([\s\S]*?\$func\$;/)![0];
assert.match(locker, /l\.tenant_id = p_organization_id\s+FOR UPDATE/);
assert.match(locker, /LOCKER_NOT_AVAILABLE/);
assert.match(locker, /'idempotent', true/);

const resolver = mig.match(/CREATE OR REPLACE FUNCTION core\._resolve_customer_by_name_for_issue\([\s\S]*?\$func\$;/)![0];
assert.match(resolver, /pg_advisory_xact_lock/);
assert.match(resolver, /deleted_at IS NULL/);
assert.match(resolver, /AMBIGUOUS_CUSTOMER_NAME/);
assert.match(resolver, /NULLIF\(btrim\(COALESCE\(p_customer_phone/);
assert.match(mig, /REVOKE EXECUTE ON FUNCTION core\._resolve_customer_by_name_for_issue\([^)]*\) FROM anon, authenticated/);

// 클라이언트는 RPC 한 번만 호출하고, customers 를 직접 INSERT 하지 않는다
assert.match(passesService, /rpc\('issue_pass_atomic'/);
assert.match(lockerService, /rpc\('assign_locker_atomic'/);
for (const [name, code] of [['passesService', passesService], ['lockerService', lockerService]] as const) {
  assert.doesNotMatch(code, /from\('customers'\)\s*\.insert/, `${name}: customers 직접 INSERT 금지`);
}

console.log('issuePassLockerAtomicContract.test.ts: ok');
