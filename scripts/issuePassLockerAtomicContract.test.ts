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

// 이용권 발급 멱등 키 (20261209180000_issue_pass_idempotency)
const idem = readFileSync(
  join(root, 'supabase/migrations/20261209180000_issue_pass_idempotency.sql'),
  'utf8'
);
assert.doesNotMatch(idem, /\bDROP\s+TABLE\b|\bDELETE\s+FROM\b|\bTRUNCATE\b|DROP\s+COLUMN/i);
assert.match(idem, /ADD COLUMN IF NOT EXISTS issue_idempotency_key TEXT/);
assert.match(
  idem,
  /CREATE UNIQUE INDEX IF NOT EXISTS uq_passes_tenant_issue_idempotency\s+ON core\.passes \(tenant_id, issue_idempotency_key\)\s+WHERE issue_idempotency_key IS NOT NULL/
);
// 구버전(8개 인자) 함수는 제거되어 오버로드로 남지 않는다
assert.match(idem, /DROP FUNCTION IF EXISTS core\.issue_pass_atomic\(UUID, TEXT, TEXT, TEXT, TEXT, INT, DATE, DATE\);/);
const idemFn = idem.match(/CREATE OR REPLACE FUNCTION core\.issue_pass_atomic\([\s\S]*?\$func\$;/)?.[0];
assert.ok(idemFn, 'idempotent issue_pass_atomic not found');
assert.match(idemFn, /p_idempotency_key TEXT DEFAULT NULL/);
assert.match(idemFn, /SECURITY DEFINER/);
assert.match(idemFn, /SET search_path = core, public/);
assert.match(idemFn, /core\.is_org_staff_actor\(p_organization_id\)/);
assert.match(idemFn, /p\.tenant_id = p_organization_id\s+AND p\.issue_idempotency_key = v_key/);
assert.match(idemFn, /WHEN unique_violation THEN/);
assert.match(idem, /GRANT EXECUTE ON FUNCTION core\.issue_pass_atomic\([^)]*TEXT\) TO authenticated/);
assert.match(idem, /REVOKE EXECUTE ON FUNCTION core\.issue_pass_atomic\([^)]*TEXT\) FROM anon/);

// 클라이언트는 멱등 키를 RPC 로 넘긴다
assert.match(passesService, /p_idempotency_key: input\.idempotencyKey/);
const passesView = readFileSync(join(root, 'src/capabilities/passes/ui/PassesManagementView.tsx'), 'utf8');
assert.match(passesView, /idempotencyKeyRef = useRef<string>\(createRequestIdempotencyKey\(\)\)/);
assert.match(passesView, /idempotencyKey: idempotencyKeyRef\.current/);

console.log('issuePassLockerAtomicContract.test.ts: ok');
