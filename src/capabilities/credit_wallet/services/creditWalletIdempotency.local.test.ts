import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creditWalletStorage } from '../infrastructure/creditWalletStorage';
import { creditWalletService } from './creditWalletService';

test('localStorage 경로: 충전·차감·잔액 부족 불변식', async () => {
  creditWalletStorage.clearMemoryForTest();
  const orgId = `org_${Date.now()}`;
  const customerId = `cust_${Date.now()}`;

  const charge = await creditWalletService.chargeCredit({
    organizationId: orgId,
    customerId,
    amount: 10000,
    bonusAmount: 1000,
    idempotencyKey: 'k1',
  });
  assert.equal(charge.success, true);
  assert.equal(charge.newBalance, 11000);

  const use = await creditWalletService.useCredit({
    organizationId: orgId,
    customerId,
    amount: 2000,
    idempotencyKey: 'k2',
  });
  assert.equal(use.success, true);
  assert.equal(use.newBalance, 9000);

  const over = await creditWalletService.useCredit({
    organizationId: orgId,
    customerId,
    amount: 99999,
  });
  assert.equal(over.success, false);

  const wallet = await creditWalletService.getWallet(orgId, customerId);
  assert.equal(wallet.totalBalance, 9000);
});
