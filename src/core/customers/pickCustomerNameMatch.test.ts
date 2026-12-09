import assert from 'node:assert/strict';
import { pickCustomerNameMatch } from './pickCustomerNameMatch';

assert.deepEqual(pickCustomerNameMatch([], '010-1234-5678'), { kind: 'create' });
assert.deepEqual(pickCustomerNameMatch([{ id: 'a', phone: null }], ''), { kind: 'existing', id: 'a' });
assert.deepEqual(
  pickCustomerNameMatch(
    [
      { id: 'a', phone: '010-1111-2222' },
      { id: 'b', phone: '01033334444' },
    ],
    '010-3333-4444'
  ),
  { kind: 'existing', id: 'b' }
);
// 동명이인 + 연락처 미입력 → 임의 생성/선택 금지
assert.deepEqual(
  pickCustomerNameMatch([{ id: 'a' }, { id: 'b' }], ''),
  { kind: 'ambiguous', count: 2 }
);
// 동명이인 + 연락처 불일치 → 모호
assert.deepEqual(
  pickCustomerNameMatch([{ id: 'a', phone: '0101' }, { id: 'b', phone: '0102' }], '0109'),
  { kind: 'ambiguous', count: 2 }
);
console.log('pickCustomerNameMatch.test.ts: ok');
