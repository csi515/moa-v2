/**
 * MBO DB 정리 마이그레이션 계약 (정적). 실행: npm run test:drop-mbo-migration-contract
 * - 재실행 안전(IF EXISTS), CASCADE 금지, 비-MBO 객체(project_categories·departments) 보존
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const migDir = join(root, 'supabase/migrations');
const file = '20261209190000_drop_mbo_objects.sql';
const sql = readFileSync(join(migDir, file), 'utf8');
const code = sql
  .split('\n')
  .filter((l) => !l.trim().startsWith('--'))
  .join('\n');

const drops = code.match(/^\s*DROP\s+(TABLE|FUNCTION)\b.*$/gim) ?? [];
assert.ok(drops.length >= 20, 'expected table + function drops');
for (const d of drops) {
  assert.match(d, /IF EXISTS/i, `re-runnable: ${d.trim()}`);
  assert.doesNotMatch(d, /CASCADE/i, `no CASCADE: ${d.trim()}`);
  assert.match(d, /core\./, `schema-qualified: ${d.trim()}`);
}

const droppedTables = [...code.matchAll(/DROP TABLE IF EXISTS core\.(\w+);/gi)].map((m) => m[1]);
assert.ok(droppedTables.length > 0 && droppedTables.every((t) => t.startsWith('mbo_')), droppedTables.join(','));
for (const t of ['mbo_objectives', 'mbo_projects', 'mbo_progress_logs', 'mbo_feedback_comments', 'mbo_evaluations']) {
  assert.ok(droppedTables.includes(t), `${t} dropped`);
}

// research_projects.category_id 가 참조하는 비-MBO 객체는 건드리지 않는다
assert.doesNotMatch(code, /project_categories|ensure_default_project_categories|core\.departments|is_dept_manager_of_user|audit_logs/i);

// 자식 테이블이 부모보다 먼저 삭제
const idx = (t: string) => droppedTables.indexOf(t);
assert.ok(idx('mbo_progress_logs') < idx('mbo_projects'));
assert.ok(idx('mbo_evaluations') < idx('mbo_projects'));
assert.ok(idx('mbo_projects') < idx('mbo_objectives'));
assert.ok(idx('mbo_goal_shares') < idx('mbo_goals'));

// 이 마이그레이션 이후 mbo_* 테이블을 다시 만드는 마이그레이션이 없어야 한다
for (const f of readdirSync(migDir).filter((n) => n > file && n.endsWith('.sql'))) {
  assert.doesNotMatch(readFileSync(join(migDir, f), 'utf8'), /CREATE TABLE[^;]*core\.mbo_/i, `${f} recreates mbo table`);
}

console.log('dropMboMigrationContract.test.ts: ok');
