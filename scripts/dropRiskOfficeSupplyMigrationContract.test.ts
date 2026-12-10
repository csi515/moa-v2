/**
 * 위험성평가·사무용품 DB 정리 마이그레이션 계약 (정적).
 * 실행: npm run test:drop-risk-office-supply-migration-contract
 * - 재실행 안전(IF EXISTS), CASCADE 금지, 공용 객체(승인·연구게이트·권한 함수, incident_logs, audit_logs) 보존
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const migDir = join(root, 'supabase/migrations');
const file = '20261210100000_drop_risk_assessment_office_supply.sql';
const sql = readFileSync(join(migDir, file), 'utf8');
const code = sql
  .split('\n')
  .filter((l) => !l.trim().startsWith('--'))
  .join('\n');

const drops = code.match(/^\s*DROP\s+(TABLE|FUNCTION|TRIGGER)\b.*$/gim) ?? [];
assert.ok(drops.length >= 30, 'expected table + function + trigger drops');
for (const d of drops) {
  assert.match(d, /IF EXISTS/i, `re-runnable: ${d.trim()}`);
  assert.doesNotMatch(d, /CASCADE/i, `no CASCADE: ${d.trim()}`);
  assert.match(d, /core\./, `schema-qualified: ${d.trim()}`);
}

const droppedTables = [...code.matchAll(/DROP TABLE IF EXISTS core\.(\w+);/gi)].map((m) => m[1]);
const expectedTables = [
  'sop_risk_assessment',
  'document_approval_lines',
  'risk_assessment_worker_repledges',
  'risk_assessment_revisions',
  'risk_assessments',
  'office_supply_request_lines',
  'office_supply_catalog_items',
  'office_supply_campaigns',
];
assert.deepEqual([...droppedTables].sort(), [...expectedTables].sort());

// 자식 테이블이 부모보다 먼저 삭제
const idx = (t: string) => droppedTables.indexOf(t);
assert.ok(idx('document_approval_lines') < idx('risk_assessments'));
assert.ok(idx('risk_assessment_worker_repledges') < idx('risk_assessments'));
assert.ok(idx('risk_assessment_revisions') < idx('risk_assessments'));
assert.ok(idx('office_supply_request_lines') < idx('office_supply_campaigns'));

// 공용 객체는 건드리지 않는다
assert.doesNotMatch(
  code,
  /member_has_org_permission|process_approval_step_atomic|sync_research_gate_from_approval_request|core\.departments|core\.organization_members|audit_logs|DROP\s+TABLE[^;]*incident_logs/i
);

// 이 마이그레이션 이후 같은 테이블을 다시 만드는 마이그레이션이 없어야 한다
for (const f of readdirSync(migDir).filter((n) => n > file && n.endsWith('.sql'))) {
  const body = readFileSync(join(migDir, f), 'utf8');
  for (const t of expectedTables) {
    assert.doesNotMatch(body, new RegExp(`CREATE TABLE[^;]*core\\.${t}\\b`, 'i'), `${f} recreates ${t}`);
  }
}

console.log('dropRiskOfficeSupplyMigrationContract.test.ts: ok');
