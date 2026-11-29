import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  readCustomerTags,
  toCustomerFormValues,
  toCustomerWriteValues,
} from './CustomerForm';

test('readCustomerTags: metadata.tags만 문자열 배열로 정규화', () => {
  assert.deepEqual(readCustomerTags({ tags: ['단골', ' VIP ', ''] }), ['단골', 'VIP']);
  assert.deepEqual(readCustomerTags(null), []);
  assert.deepEqual(readCustomerTags({ tags: [1, 'ok'] }), ['ok']);
});

test('toCustomerWriteValues: 전화 숫자 정규화, 빈 전화는 null', () => {
  const payload = toCustomerWriteValues(
    { name: ' 홍길동 ', phone: '010-1234-5678', memo: ' 메모 ', tags: ['단골'] },
    { source: 'test' }
  );
  assert.equal(payload.name, '홍길동');
  assert.equal(payload.phone, '01012345678');
  assert.equal(payload.memo, '메모');
  assert.deepEqual(payload.metadata, { source: 'test', tags: ['단골'] });

  const noPhone = toCustomerWriteValues({
    name: '손님',
    phone: '',
    memo: '',
    tags: [],
  });
  assert.equal(noPhone.phone, null);
  assert.equal(noPhone.memo, null);
});

test('toCustomerFormValues: 표시용 전화 하이픈', () => {
  const values = toCustomerFormValues({
    name: 'A',
    phone: '01012345678',
    memo: null,
    metadata: { tags: ['VIP'] },
  });
  assert.equal(values.phone, '010-1234-5678');
  assert.deepEqual(values.tags, ['VIP']);
});
