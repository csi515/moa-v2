-- 포인트 수동조정 멱등 + point_accounts/transactions RLS harden (직접 잔액 UPDATE 차단)

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS uq_point_tx_manual_adjust_idempotency
  ON core.point_transactions (organization_id, reference_type, reference_id)
  WHERE reference_type = 'manual_adjust'
    AND reference_id IS NOT NULL;

DROP FUNCTION IF EXISTS core.apply_point_manual_adjust(UUID, UUID, NUMERIC, TEXT);

CREATE OR REPLACE FUNCTION core.apply_point_manual_adjust(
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
  v_balance_before NUMERIC;
  v_balance_after NUMERIC;
  v_tx_id UUID;
  v_now TIMESTAMPTZ := now();
  v_key TEXT := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_existing core.point_transactions;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT core.is_org_admin(p_organization_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  IF p_amount IS NULL OR p_amount = 0 THEN
    RAISE EXCEPTION 'Amount must not be zero';
  END IF;

  IF v_key IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM core.point_transactions
    WHERE organization_id = p_organization_id
      AND reference_type = 'manual_adjust'
      AND reference_id = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'transaction_id', v_existing.id,
        'amount', v_existing.amount,
        'balance_after', v_existing.balance_after,
        'idempotent', true
      );
    END IF;
  END IF;

  INSERT INTO core.point_accounts (organization_id, customer_id, balance, updated_at)
  VALUES (p_organization_id, p_customer_id, 0, v_now)
  ON CONFLICT (organization_id, customer_id) DO NOTHING;

  SELECT balance INTO v_balance_before
  FROM core.point_accounts
  WHERE organization_id = p_organization_id
    AND customer_id = p_customer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer point balance not found';
  END IF;

  v_balance_after := v_balance_before + p_amount;
  IF v_balance_after < 0 THEN
    RAISE EXCEPTION '잔여 포인트가 부족합니다.';
  END IF;

  UPDATE core.point_accounts
  SET balance = v_balance_after,
      updated_at = v_now
  WHERE organization_id = p_organization_id
    AND customer_id = p_customer_id;

  INSERT INTO core.point_transactions (
    organization_id, customer_id, type, amount, balance_after,
    description, reference_type, reference_id, created_at
  ) VALUES (
    p_organization_id, p_customer_id, 'adjust', p_amount, v_balance_after,
    p_description, CASE WHEN v_key IS NULL THEN NULL ELSE 'manual_adjust' END,
    v_key, v_now
  ) RETURNING id INTO v_tx_id;

  RETURN jsonb_build_object(
    'transaction_id', v_tx_id,
    'amount', p_amount,
    'balance_after', v_balance_after,
    'idempotent', false
  );
EXCEPTION
  WHEN unique_violation THEN
    IF v_key IS NOT NULL THEN
      SELECT * INTO v_existing
      FROM core.point_transactions
      WHERE organization_id = p_organization_id
        AND reference_type = 'manual_adjust'
        AND reference_id = v_key;
      IF FOUND THEN
        RETURN jsonb_build_object(
          'transaction_id', v_existing.id,
          'amount', v_existing.amount,
          'balance_after', v_existing.balance_after,
          'idempotent', true
        );
      END IF;
    END IF;
    RAISE;
END;
$func$;

DROP POLICY IF EXISTS core_point_accounts_admin ON core.point_accounts;
DROP POLICY IF EXISTS core_point_transactions_admin ON core.point_transactions;

-- SELECT only — mutations via SECURITY DEFINER RPCs
DROP POLICY IF EXISTS core_point_accounts_select ON core.point_accounts;
CREATE POLICY core_point_accounts_select
  ON core.point_accounts
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS core_point_transactions_select ON core.point_transactions;
CREATE POLICY core_point_transactions_select
  ON core.point_transactions
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id) OR core.is_org_admin(organization_id));

GRANT EXECUTE ON FUNCTION core.apply_point_manual_adjust(UUID, UUID, NUMERIC, TEXT, TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION core.apply_point_manual_adjust(UUID, UUID, NUMERIC, TEXT, TEXT) FROM anon;

COMMIT;
