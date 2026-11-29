import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import { callRpc } from '@/shared/kernel';
import { parseSupabaseError } from '@/shared/errors/supabaseErrorParser';
import {
  type WalletState,
  type WalletTransaction,
  type BonusTier,
  calculateBonusCredit,
} from '../domain/creditWalletEngine';
import { creditWalletStorage } from '../infrastructure/creditWalletStorage';

export interface ChargeCreditInput {
  organizationId: string;
  customerId: string;
  amount: number;
  bonusAmount?: number;
  description?: string;
  bonusTiers?: BonusTier[];
  idempotencyKey?: string;
}

export interface UseCreditInput {
  organizationId: string;
  customerId: string;
  amount: number;
  description?: string;
  idempotencyKey?: string;
}

export interface RefundCreditInput {
  organizationId: string;
  customerId: string;
  amount: number;
  description?: string;
  reason?: string;
  idempotencyKey?: string;
}

function emptyWallet(customerId: string): WalletState {
  return {
    id: `wallet_${customerId || 'unknown'}`,
    customerId: customerId || '',
    cashBalance: 0,
    bonusBalance: 0,
    totalBalance: 0,
    lastUpdatedAt: new Date().toISOString(),
  };
}

function toNumber(value: unknown): number {
  if (value == null || value === '') return 0;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function mapTxRow(row: Record<string, unknown>): WalletTransaction {
  return {
    id: String(row.id),
    walletId: String(row.wallet_id ?? ''),
    type: row.type as WalletTransaction['type'],
    amount: toNumber(row.amount),
    bonusAmount: toNumber(row.bonus_amount),
    balanceAfter: toNumber(row.balance_after),
    timestamp: String(row.created_at ?? new Date().toISOString()),
    description: typeof row.description === 'string' ? row.description : undefined,
  };
}

function useServerLedger(): boolean {
  return isSupabaseConfigured();
}

export const creditWalletService = {
  async getWallet(organizationId: string, customerId: string): Promise<WalletState> {
    if (!organizationId || !customerId) {
      return emptyWallet(customerId);
    }
    if (!useServerLedger()) {
      return creditWalletStorage.getWallet(organizationId, customerId);
    }

    const client = getCoreClient();
    const { data, error } = await client
      .from('credit_wallets')
      .select('id, customer_id, cash_balance, bonus_balance, updated_at')
      .eq('organization_id', organizationId)
      .eq('customer_id', customerId)
      .maybeSingle();

    if (error) {
      throw new Error(
        parseSupabaseError(error, { entity: '예치금', action: '조회' }).userMessage
      );
    }
    if (!data) return emptyWallet(customerId);

    const cash = toNumber(data.cash_balance);
    const bonus = toNumber(data.bonus_balance);
    return {
      id: String(data.id),
      customerId: String(data.customer_id),
      cashBalance: cash,
      bonusBalance: bonus,
      totalBalance: cash + bonus,
      lastUpdatedAt: String(data.updated_at ?? new Date().toISOString()),
    };
  },

  async getBalancesByCustomerIds(
    organizationId: string,
    customerIds: string[]
  ): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    const ids = [...new Set(customerIds.filter(Boolean))];
    if (!organizationId || ids.length === 0) return result;

    if (!useServerLedger()) {
      for (const id of ids) {
        const w = creditWalletStorage.getWallet(organizationId, id);
        if (w.totalBalance > 0) result.set(id, w.totalBalance);
      }
      return result;
    }

    const client = getCoreClient();
    const { data, error } = await client
      .from('credit_wallets')
      .select('customer_id, cash_balance, bonus_balance')
      .eq('organization_id', organizationId)
      .in('customer_id', ids);
    if (error) {
      throw new Error(
        parseSupabaseError(error, { entity: '예치금', action: '조회' }).userMessage
      );
    }

    for (const row of data ?? []) {
      const cash = toNumber(row.cash_balance);
      const bonus = toNumber(row.bonus_balance);
      result.set(String(row.customer_id), cash + bonus);
    }
    return result;
  },

  async chargeCredit(input: ChargeCreditInput): Promise<{
    success: boolean;
    newBalance: number;
    chargedAmount: number;
    bonusAmount: number;
    error?: string;
  }> {
    const { organizationId, customerId, amount, description, bonusTiers } = input;
    if (amount <= 0) {
      return {
        success: false,
        newBalance: 0,
        chargedAmount: 0,
        bonusAmount: 0,
        error: '충전 금액은 0원보다 커야 합니다.',
      };
    }

    let calculatedBonus = input.bonusAmount ?? 0;
    if (bonusTiers && bonusTiers.length > 0) {
      calculatedBonus = calculateBonusCredit(amount, bonusTiers).bonusAmount;
    }

    if (!useServerLedger()) {
      const res = creditWalletStorage.applyTx(organizationId, customerId, {
        type: 'CHARGE',
        amount,
        bonusAmount: calculatedBonus,
        description: description || '선불 예치금 충전',
      });
      if (!res.success) {
        return {
          success: false,
          newBalance: res.newWallet.totalBalance,
          chargedAmount: 0,
          bonusAmount: 0,
          error: res.error,
        };
      }
      return {
        success: true,
        newBalance: res.newWallet.totalBalance,
        chargedAmount: amount,
        bonusAmount: calculatedBonus,
      };
    }

    try {
      const client = getCoreClient();
      const { data, error } = await callRpc<Record<string, unknown>>(client, 'apply_credit_charge', {
        p_organization_id: organizationId,
        p_customer_id: customerId,
        p_amount: amount,
        p_bonus_amount: calculatedBonus,
        p_description: description || null,
        p_idempotency_key: input.idempotencyKey || null,
      });
      if (error) {
        return {
          success: false,
          newBalance: 0,
          chargedAmount: 0,
          bonusAmount: 0,
          error: parseSupabaseError(error, { entity: '예치금', action: '충전' }).userMessage,
        };
      }
      return {
        success: true,
        newBalance: toNumber(data?.balance_after),
        chargedAmount: amount,
        bonusAmount: toNumber(data?.bonus_amount ?? calculatedBonus),
      };
    } catch (err) {
      return {
        success: false,
        newBalance: 0,
        chargedAmount: 0,
        bonusAmount: 0,
        error: err instanceof Error ? err.message : '예치금 충전에 실패했습니다.',
      };
    }
  },

  async useCredit(input: UseCreditInput): Promise<{
    success: boolean;
    newBalance: number;
    usedAmount: number;
    error?: string;
  }> {
    const { organizationId, customerId, amount, description } = input;
    if (amount <= 0) {
      return {
        success: false,
        newBalance: 0,
        usedAmount: 0,
        error: '차감 금액은 0원보다 커야 합니다.',
      };
    }

    if (!useServerLedger()) {
      const current = await this.getWallet(organizationId, customerId);
      if (current.totalBalance < amount) {
        return {
          success: false,
          newBalance: current.totalBalance,
          usedAmount: 0,
          error: `예치금 잔액이 부족합니다. (현재 잔액: ${current.totalBalance.toLocaleString()}원, 필요 금액: ${amount.toLocaleString()}원)`,
        };
      }
      const res = creditWalletStorage.applyTx(organizationId, customerId, {
        type: 'USE',
        amount,
        description: description || '판매 결제 차감',
      });
      if (!res.success) {
        return {
          success: false,
          newBalance: res.newWallet.totalBalance,
          usedAmount: 0,
          error: res.error,
        };
      }
      return {
        success: true,
        newBalance: res.newWallet.totalBalance,
        usedAmount: amount,
      };
    }

    try {
      const client = getCoreClient();
      const { data, error } = await callRpc<Record<string, unknown>>(client, 'apply_credit_use', {
        p_organization_id: organizationId,
        p_customer_id: customerId,
        p_amount: amount,
        p_description: description || null,
        p_idempotency_key: input.idempotencyKey || null,
      });
      if (error) {
        return {
          success: false,
          newBalance: 0,
          usedAmount: 0,
          error: parseSupabaseError(error, { entity: '예치금', action: '차감' }).userMessage,
        };
      }
      return {
        success: true,
        newBalance: toNumber(data?.balance_after),
        usedAmount: amount,
      };
    } catch (err) {
      return {
        success: false,
        newBalance: 0,
        usedAmount: 0,
        error: err instanceof Error ? err.message : '예치금 차감에 실패했습니다.',
      };
    }
  },

  async refundCredit(input: RefundCreditInput): Promise<{
    success: boolean;
    newBalance: number;
    error?: string;
  }> {
    const { organizationId, customerId, amount, description, reason } = input;

    if (!useServerLedger()) {
      const res = creditWalletStorage.applyTx(organizationId, customerId, {
        type: 'REFUND',
        amount,
        description: description || reason || '예치금 환불 처리',
      });
      return {
        success: res.success,
        newBalance: res.newWallet.totalBalance,
        error: res.error,
      };
    }

    try {
      const client = getCoreClient();
      const { data, error } = await callRpc<Record<string, unknown>>(client, 'apply_credit_refund', {
        p_organization_id: organizationId,
        p_customer_id: customerId,
        p_amount: amount,
        p_description: description || reason || null,
        p_idempotency_key: input.idempotencyKey || null,
      });
      if (error) {
        return {
          success: false,
          newBalance: 0,
          error: parseSupabaseError(error, { entity: '예치금', action: '환불' }).userMessage,
        };
      }
      return {
        success: true,
        newBalance: toNumber(data?.balance_after),
      };
    } catch (err) {
      return {
        success: false,
        newBalance: 0,
        error: err instanceof Error ? err.message : '예치금 환불에 실패했습니다.',
      };
    }
  },

  async listTransactions(organizationId: string, customerId: string): Promise<WalletTransaction[]> {
    if (!useServerLedger()) {
      return creditWalletStorage.listTransactions(organizationId, customerId);
    }

    const client = getCoreClient();
    const { data, error } = await client
      .from('credit_transactions')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) {
      throw new Error(
        parseSupabaseError(error, { entity: '예치금', action: '내역 조회' }).userMessage
      );
    }
    return ((data as Record<string, unknown>[] | null) ?? []).map(mapTxRow);
  },
};
