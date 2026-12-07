import assert from 'node:assert/strict';
import {
  clearRecordedRuntimeErrors,
  reportRuntimeError,
} from './runtimeErrorReporter';

clearRecordedRuntimeErrors();

const evt1 = reportRuntimeError({
  source: 'app_error_boundary',
  error: new Error('Failed for user csi515@naver.com with Bearer secret_token_123'),
});
assert.ok(evt1);
assert.equal(evt1.source, 'app_error_boundary');
assert.ok(!evt1.message.includes('csi515@naver.com'));
assert.ok(!evt1.message.includes('secret_token_123'));
assert.ok(evt1.message.includes('[REDACTED_EMAIL]'));
assert.ok(evt1.message.includes('Bearer [REDACTED]'));

// Duplicate within throttle window should be suppressed
const evtDup = reportRuntimeError({
  source: 'app_error_boundary',
  error: new Error('Failed for user csi515@naver.com with Bearer secret_token_123'),
});
assert.equal(evtDup, null);

// Different plugin source should be recorded
const evt2 = reportRuntimeError({
  source: 'plugin_error_boundary',
  pluginName: 'retail',
  error: 'String error message',
});
assert.ok(evt2);
assert.equal(evt2.pluginName, 'retail');
assert.equal(evt2.message, 'String error message');

console.log('runtimeErrorReporter.test.ts: ok');
