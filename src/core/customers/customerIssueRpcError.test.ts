/**
 * 실행: npm run test:customer-issue-rpc-error
 */
import assert from 'node:assert/strict';
import { AMBIGUOUS_CUSTOMER_NAME_MESSAGE, mapCustomerIssueRpcError } from './customerIssueRpcError';

assert.equal(
  mapCustomerIssueRpcError('AMBIGUOUS_CUSTOMER_NAME: 같은 이름이 여러 명 등록되어 있습니다. 연락처를 정확히 입력해 주세요.'),
  AMBIGUOUS_CUSTOMER_NAME_MESSAGE
);
assert.equal(
  mapCustomerIssueRpcError('LOCKER_NOT_AVAILABLE: 이미 배정되었거나 사용할 수 없는 사물함입니다. 새로고침 후 다시 시도해 주세요.'),
  '이미 배정되었거나 사용할 수 없는 사물함입니다. 새로고침 후 다시 시도해 주세요.'
);
assert.equal(
  mapCustomerIssueRpcError('CUSTOMER_PHONE_TAKEN: 이 연락처는 다른 이름의 고객으로 이미 등록되어 있습니다.'),
  '이 연락처는 다른 이름의 고객으로 이미 등록되어 있습니다.'
);
assert.equal(mapCustomerIssueRpcError('Permission denied'), '이 사업장에서 이 작업을 할 권한이 없습니다.');
assert.equal(mapCustomerIssueRpcError('Not authenticated'), '로그인이 만료되었습니다. 다시 로그인해 주세요.');
assert.match(
  mapCustomerIssueRpcError('Could not find the function core.issue_pass_atomic(...) in the schema cache'),
  /서버 업데이트/
);
assert.equal(mapCustomerIssueRpcError(''), '처리 중 오류가 발생했습니다. 다시 시도해 주세요.');
assert.equal(mapCustomerIssueRpcError('network down'), 'network down');

console.log('customerIssueRpcError.test.ts: ok');
