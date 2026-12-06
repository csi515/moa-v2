import assert from 'node:assert/strict';
import {
  filterValidSyncRows,
  isValidUuid,
  toOptionalUuid,
  validatePersonSyncRow,
} from './syncValidation';

const VALID_UUID = '98c2e6c7-6480-4d17-9fbb-7b3ba2f1774c';
const VALID_UUID_2 = '37f52031-d219-4a12-9000-111111111111';

assert.equal(isValidUuid(VALID_UUID), true);
assert.equal(isValidUuid('t-director'), false);
assert.equal(isValidUuid(''), false);
assert.equal(isValidUuid(null), false);

assert.equal(toOptionalUuid(VALID_UUID), VALID_UUID);
assert.equal(toOptionalUuid(` ${VALID_UUID} `), VALID_UUID);
assert.equal(toOptionalUuid('t-director'), null);
assert.equal(toOptionalUuid(''), null);
assert.equal(toOptionalUuid(undefined), null);

const rows = [
  { id: VALID_UUID, organizationId: VALID_UUID_2, name: '정상 학생' },
  { id: 'local-seed-1', organizationId: VALID_UUID_2, name: '로컬 시드' },
  { id: VALID_UUID, organizationId: VALID_UUID_2, name: '   ' },
];
const filtered = filterValidSyncRows(rows, validatePersonSyncRow, 'test');
assert.equal(filtered.length, 1);
assert.equal(filtered[0].name, '정상 학생');

console.log('syncValidation.test.ts: ok');
