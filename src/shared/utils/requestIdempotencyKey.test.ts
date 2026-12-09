/** 실행: npm run test:request-idempotency-key */
import assert from 'node:assert/strict';
import { createRequestIdempotencyKey } from './requestIdempotencyKey';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const keys = new Set<string>();
for (let i = 0; i < 200; i++) {
  const k = createRequestIdempotencyKey();
  assert.match(k, UUID_RE);
  keys.add(k);
}
assert.equal(keys.size, 200, '키는 서로 달라야 한다');

// randomUUID 미지원 환경(getRandomValues 만 있음) 폴백도 UUID v4 형식
const realCrypto = globalThis.crypto;
Object.defineProperty(globalThis, 'crypto', {
  value: { getRandomValues: realCrypto.getRandomValues.bind(realCrypto) },
  configurable: true,
});
try {
  assert.match(createRequestIdempotencyKey(), UUID_RE);
} finally {
  Object.defineProperty(globalThis, 'crypto', { value: realCrypto, configurable: true });
}

console.log('requestIdempotencyKey.test.ts: ok');
