import assert from 'node:assert/strict';
import { isEmailNotConfirmedError, mapLoginErrorMessage } from './mapLoginErrorMessage';

async function runTests() {
  assert.match(
    mapLoginErrorMessage('Invalid login credentials'),
    /이메일 또는 비밀번호가 올바르지 않습니다/
  );
  assert.match(mapLoginErrorMessage('Email not confirmed'), /이메일 인증이 완료되지 않았습니다/);
  assert.equal(isEmailNotConfirmedError('Email not confirmed'), true);
  assert.equal(isEmailNotConfirmedError('Invalid login credentials'), false);
  assert.match(mapLoginErrorMessage('User not found'), /등록되지 않은 계정/);
  assert.match(mapLoginErrorMessage('Too many requests'), /너무 많습니다/);
  assert.equal(mapLoginErrorMessage('네트워크 오류'), '네트워크 오류');
  assert.match(mapLoginErrorMessage(null), /회원가입을 진행/);
  assert.match(
    mapLoginErrorMessage('For security purposes, you can only request this after 42 seconds.'),
    /잠시 후 다시/
  );
  assert.match(mapLoginErrorMessage('Email rate limit exceeded'), /요청이 너무 잦습니다/);
  assert.match(
    mapLoginErrorMessage('Unable to validate email address: invalid format'),
    /올바른 이메일/
  );
  assert.match(mapLoginErrorMessage('Password should be at least 6 characters.'), /비밀번호가 너무 약합니다/);
  assert.match(mapLoginErrorMessage('Failed to fetch'), /네트워크/);
  console.log('mapLoginErrorMessage tests passed');
}

void runTests();
