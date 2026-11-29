-- 예치금(credit wallet) 서버 원장. localStorage 프로토타입 대체.
-- 잔액 변경은 SECURITY DEFINER RPC + FOR UPDATE 만 허용.

BEGIN;

CREATE TABLE IF NOT EXISTS core.credit_wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES core.customers(id) ON DELETE CASCADE,
  cash_balance NUMERIC NOT NULL DEFAULT 0,
  bonus_balance NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT credit_wallets_cash_nonneg_chk CHECK (cash_balance >= 0),
  CONSTRAINT credit_wallets_bonus_nonneg_chk CHECK (bonus_balance >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_credit_wallets_org_customer
  ON core.credit_wallets (organization_id, customer_id);

CREATE INDEX IF NOT EXISTS idx_credit_wallets_org
  ON core.credit_wallets (organization_id);

DROP TRIGGER IF EXISTS set_updated_at ON core.credit_wallets;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON core.credit_wallets
  FOR EACH ROW EXECUTE FUNCTION core.set_updated_at();

CREATE TABLE IF NOT EXISTS core.credit_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES core.customers(id) ON DELETE CASCADE,
  wallet_id UUID NOT NULL REFERENCES core.credit_wallets(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  bonus_amount NUMERIC NOT NULL DEFAULT 0,
  balance_after NUMERIC NOT NULL,
  description TEXT,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT credit_tx_type_chk CHECK (type IN ('CHARGE', 'USE', 'REFUND')),
  CONSTRAINT credit_tx_amount_pos_chk CHECK (amount > 0),
  CONSTRAINT credit_tx_bonus_nonneg_chk CHECK (bonus_amount >= 0),
  CONSTRAINT credit_tx_balance_after_nonneg_chk CHECK (balance_after >= 0)
);

CREATE INDEX IF NOT EXISTS idx_credit_tx_org_customer_created
  ON core.credit_transactions (organization_id, customer_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_credit_tx_org_idempotency
  ON core.credit_transactions (organization_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

ALTER TABLE core.credit_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.credit_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS credit_wallets_select ON core.credit_wallets;
CREATE POLICY credit_wallets_select
  ON core.credit_wallets
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS credit_transactions_select ON core.credit_transactions;
CREATE POLICY credit_transactions_select
  ON core.credit_transactions
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

-- 쓰기는 RPC만 (직접 INSERT/UPDATE 정책 없음)

CREATE OR REPLACE FUNCTION core._credit_wallet_ensure(
  p_organization_id UUID,
  p_customer_id UUID
) RETURNS core.credit_wallets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_wallet core.credit_wallets;
BEGIN
  INSERT INTO core.credit_wallets (organization_id, customer_id)
  VALUES (p_organization_id, p_customer_id)
  ON CONFLICT (organization_id, customer_id) DO NOTHING;

  SELECT * INTO v_wallet
  FROM core.credit_wallets
  WHERE organization_id = p_organization_id
    AND customer_id = p_customer_id
  FOR UPDATE;

  RETURN v_wallet;
END;
$func$;

CREATE OR REPLACE FUNCTION core.apply_credit_charge(
  p_organization_id UUID,
  p_customer_id UUID,
  p_amount NUMERIC,
  p_bonus_amount NUMERIC DEFAULT 0,
  p_description TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_wallet core.credit_wallets;
  v_bonus NUMERIC := COALESCE(p_bonus_amount, 0);
  v_key TEXT := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_cash NUMERIC;
  v_bonus_bal NUMERIC;
  v_total NUMERIC;
  v_tx_id UUID;
  v_existing core.credit_transactions;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT core.is_org_admin(p_organization_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION '충전 금액은 0원보다 커야 합니다.';
  END IF;
  IF v_bonus < 0 THEN
    RAISE EXCEPTION '보너스 금액이 올바르지 않습니다.';
  END IF;

  IF v_key IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM core.credit_transactions
    WHERE organization_id = p_organization_id
      AND idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'transaction_id', v_existing.id,
        'amount', v_existing.amount,
        'bonus_amount', v_existing.bonus_amount,
        'balance_after', v_existing.balance_after,
        'idempotent', true
      );
    END IF;
  END IF;

  v_wallet := core._credit_wallet_ensure(p_organization_id, p_customer_id);
  v_cash := v_wallet.cash_balance + p_amount;
  v_bonus_bal := v_wallet.bonus_balance + v_bonus;
  v_total := v_cash + v_bonus_bal;

  UPDATE core.credit_wallets
  SET cash_balance = v_cash,
      bonus_balance = v_bonus_bal,
      updated_at = now()
  WHERE id = v_wallet.id;

  INSERT INTO core.credit_transactions (
    organization_id, customer_id, wallet_id, type, amount, bonus_amount,
    balance_after, description, idempotency_key
  ) VALUES (
    p_organization_id, p_customer_id, v_wallet.id, 'CHARGE', p_amount, v_bonus,
    v_total, COALESCE(NULLIF(btrim(p_description), ''), '선불 예치금 충전'), v_key
  ) RETURNING id INTO v_tx_id;

  RETURN jsonb_build_object(
    'transaction_id', v_tx_id,
    'amount', p_amount,
    'bonus_amount', v_bonus,
    'balance_after', v_total,
    'cash_balance', v_cash,
    'bonus_balance', v_bonus_bal,
    'idempotent', false
  );
EXCEPTION
  WHEN unique_violation THEN
    SELECT * INTO v_existing
    FROM core.credit_transactions
    WHERE organization_id = p_organization_id
      AND idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'transaction_id', v_existing.id,
        'amount', v_existing.amount,
        'bonus_amount', v_existing.bonus_amount,
        'balance_after', v_existing.balance_after,
        'idempotent', true
      );
    END IF;
    RAISE;
END;
$func$;

CREATE OR REPLACE FUNCTION core.apply_credit_use(
  p_organization_id UUID,
  p_customer_id UUID,
  p_amount NUMERIC,
  p_description TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_wallet core.credit_wallets;
  v_key TEXT := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_remaining NUMERIC;
  v_cash NUMERIC;
  v_bonus_bal NUMERIC;
  v_total NUMERIC;
  v_tx_id UUID;
  v_existing core.credit_transactions;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT core.is_org_admin(p_organization_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION '차감 금액은 0원보다 커야 합니다.';
  END IF;

  IF v_key IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM core.credit_transactions
    WHERE organization_id = p_organization_id
      AND idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'transaction_id', v_existing.id,
        'amount', v_existing.amount,
        'balance_after', v_existing.balance_after,
        'idempotent', true
      );
    END IF;
  END IF;

  v_wallet := core._credit_wallet_ensure(p_organization_id, p_customer_id);
  v_total := v_wallet.cash_balance + v_wallet.bonus_balance;
  IF v_total < p_amount THEN
    RAISE EXCEPTION '예치금 잔액이 부족합니다. (현재 잔액: %원)', v_total;
  END IF;

  v_remaining := p_amount;
  v_cash := v_wallet.cash_balance;
  v_bonus_bal := v_wallet.bonus_balance;

  IF v_cash >= v_remaining THEN
    v_cash := v_cash - v_remaining;
    v_remaining := 0;
  ELSE
    v_remaining := v_remaining - v_cash;
    v_cash := 0;
    v_bonus_bal := v_bonus_bal - v_remaining;
    v_remaining := 0;
  END IF;

  v_total := v_cash + v_bonus_bal;

  UPDATE core.credit_wallets
  SET cash_balance = v_cash,
      bonus_balance = v_bonus_bal,
      updated_at = now()
  WHERE id = v_wallet.id;

  INSERT INTO core.credit_transactions (
    organization_id, customer_id, wallet_id, type, amount, bonus_amount,
    balance_after, description, idempotency_key
  ) VALUES (
    p_organization_id, p_customer_id, v_wallet.id, 'USE', p_amount, 0,
    v_total, COALESCE(NULLIF(btrim(p_description), ''), '판매 결제 차감'), v_key
  ) RETURNING id INTO v_tx_id;

  RETURN jsonb_build_object(
    'transaction_id', v_tx_id,
    'amount', p_amount,
    'balance_after', v_total,
    'cash_balance', v_cash,
    'bonus_balance', v_bonus_bal,
    'idempotent', false
  );
EXCEPTION
  WHEN unique_violation THEN
    SELECT * INTO v_existing
    FROM core.credit_transactions
    WHERE organization_id = p_organization_id
      AND idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'transaction_id', v_existing.id,
        'amount', v_existing.amount,
        'balance_after', v_existing.balance_after,
        'idempotent', true
      );
    END IF;
    RAISE;
END;
$func$;

CREATE OR REPLACE FUNCTION core.apply_credit_refund(
  p_organization_id UUID,
  p_customer_id UUID,
  p_amount NUMERIC,
  p_description TEXT DEFAULT NULL,
  p_idempotency_key TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_wallet core.credit_wallets;
  v_key TEXT := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_cash NUMERIC;
  v_total NUMERIC;
  v_tx_id UUID;
  v_existing core.credit_transactions;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT core.is_org_admin(p_organization_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION '환불 금액은 0원보다 커야 합니다.';
  END IF;

  IF v_key IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM core.credit_transactions
    WHERE organization_id = p_organization_id
      AND idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'transaction_id', v_existing.id,
        'amount', v_existing.amount,
        'balance_after', v_existing.balance_after,
        'idempotent', true
      );
    END IF;
  END IF;

  v_wallet := core._credit_wallet_ensure(p_organization_id, p_customer_id);
  v_cash := v_wallet.cash_balance + p_amount;
  v_total := v_cash + v_wallet.bonus_balance;

  UPDATE core.credit_wallets
  SET cash_balance = v_cash,
      updated_at = now()
  WHERE id = v_wallet.id;

  INSERT INTO core.credit_transactions (
    organization_id, customer_id, wallet_id, type, amount, bonus_amount,
    balance_after, description, idempotency_key
  ) VALUES (
    p_organization_id, p_customer_id, v_wallet.id, 'REFUND', p_amount, 0,
    v_total, COALESCE(NULLIF(btrim(p_description), ''), '예치금 환불 처리'), v_key
  ) RETURNING id INTO v_tx_id;

  RETURN jsonb_build_object(
    'transaction_id', v_tx_id,
    'amount', p_amount,
    'balance_after', v_total,
    'cash_balance', v_cash,
    'bonus_balance', v_wallet.bonus_balance,
    'idempotent', false
  );
EXCEPTION
  WHEN unique_violation THEN
    SELECT * INTO v_existing
    FROM core.credit_transactions
    WHERE organization_id = p_organization_id
      AND idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'transaction_id', v_existing.id,
        'amount', v_existing.amount,
        'balance_after', v_existing.balance_after,
        'idempotent', true
      );
    END IF;
    RAISE;
END;
$func$;

GRANT EXECUTE ON FUNCTION core.apply_credit_charge(UUID, UUID, NUMERIC, NUMERIC, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION core.apply_credit_use(UUID, UUID, NUMERIC, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION core.apply_credit_refund(UUID, UUID, NUMERIC, TEXT, TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION core.apply_credit_charge(UUID, UUID, NUMERIC, NUMERIC, TEXT, TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION core.apply_credit_use(UUID, UUID, NUMERIC, TEXT, TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION core.apply_credit_refund(UUID, UUID, NUMERIC, TEXT, TEXT) FROM anon;
REVOKE EXECUTE ON FUNCTION core._credit_wallet_ensure(UUID, UUID) FROM PUBLIC, anon, authenticated;

COMMIT;
