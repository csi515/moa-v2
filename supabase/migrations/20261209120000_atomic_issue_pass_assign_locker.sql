-- 이용권 발급 / 사물함 배정 원자화 RPC
--
-- 배경: 클라이언트가 (1) 고객 조회·생성 → (2) passes INSERT / lockers UPDATE 를
-- 별도 요청으로 보내, (2) 가 실패하면 고객만 생성된 채 남았다(중간 실패 = 유령 고객).
-- 또한 사물함 UPDATE 는 상태 확인 없이 덮어써 동시에 두 명이 같은 사물함을 배정할 수 있었다.
--
-- 이 마이그레이션은 두 작업을 하나의 트랜잭션 함수로 묶는다.
-- - 테이블/데이터 변경 없음 (함수 추가만). CREATE OR REPLACE 로 재실행 안전.
-- - SECURITY DEFINER + SET search_path = core, public (기존 RPC 관례)
-- - 테넌트 격리: core.is_org_staff_actor(p_organization_id) 로 현장 업무 역할만 허용,
--   모든 조회·변경에 organization_id / tenant_id 를 명시.
-- - 고객 매칭 규칙은 클라이언트 pickCustomerNameMatch 와 동일:
--   이름 일치 후보 중 연락처(숫자만) 일치 1명 → 그 고객, 후보 1명 → 그 고객,
--   후보 0명 → 생성, 그 외 → AMBIGUOUS_CUSTOMER_NAME 오류.
-- - 유효기간 규칙: 만료일 포함(inclusive). N일권 = start_date ~ start_date + (N-1).
--   날짜 계산은 클라이언트(inclusiveEndDateIso)가 하고, 함수는 start <= expires 만 검증한다.

BEGIN;

-- 내부 헬퍼: 이름(+연락처)으로 고객을 찾거나 만든다. 호출자 권한 검증은 상위 함수 책임.
CREATE OR REPLACE FUNCTION core._resolve_customer_by_name_for_issue(
  p_organization_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_name TEXT := btrim(COALESCE(p_customer_name, ''));
  v_phone TEXT := NULLIF(btrim(COALESCE(p_customer_phone, '')), '');
  v_digits TEXT := regexp_replace(COALESCE(p_customer_phone, ''), '\D', '', 'g');
  v_total INT;
  v_phone_matches INT;
  v_id UUID;
BEGIN
  IF v_name = '' THEN
    RAISE EXCEPTION 'CUSTOMER_NAME_REQUIRED: 고객 이름을 입력해 주세요.';
  END IF;

  -- 같은 사업장·같은 이름의 동시 생성 경합 방지 (트랜잭션 종료 시 자동 해제)
  PERFORM pg_advisory_xact_lock(
    hashtextextended('issue_customer:' || p_organization_id::text || ':' || v_name, 0)
  );

  SELECT count(*) INTO v_total
  FROM core.customers c
  WHERE c.organization_id = p_organization_id
    AND c.name = v_name
    AND c.deleted_at IS NULL;

  IF v_total > 0 AND v_digits <> '' THEN
    SELECT count(*), min(c.id::text)::uuid INTO v_phone_matches, v_id
    FROM core.customers c
    WHERE c.organization_id = p_organization_id
      AND c.name = v_name
      AND c.deleted_at IS NULL
      AND regexp_replace(COALESCE(c.phone, ''), '\D', '', 'g') = v_digits;

    IF v_phone_matches = 1 THEN
      RETURN v_id;
    ELSIF v_phone_matches > 1 THEN
      RAISE EXCEPTION 'AMBIGUOUS_CUSTOMER_NAME: 같은 이름이 여러 명 등록되어 있습니다. 연락처를 정확히 입력해 주세요.';
    END IF;
  END IF;

  IF v_total = 1 THEN
    SELECT c.id INTO v_id
    FROM core.customers c
    WHERE c.organization_id = p_organization_id
      AND c.name = v_name
      AND c.deleted_at IS NULL;
    RETURN v_id;
  ELSIF v_total > 1 THEN
    RAISE EXCEPTION 'AMBIGUOUS_CUSTOMER_NAME: 같은 이름이 여러 명 등록되어 있습니다. 연락처를 정확히 입력해 주세요.';
  END IF;

  BEGIN
    INSERT INTO core.customers (organization_id, name, phone, status)
    VALUES (p_organization_id, v_name, v_phone, 'active')
    RETURNING id INTO v_id;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'CUSTOMER_PHONE_TAKEN: 이 연락처는 다른 이름의 고객으로 이미 등록되어 있습니다.';
  END;

  RETURN v_id;
END;
$func$;

REVOKE ALL ON FUNCTION core._resolve_customer_by_name_for_issue(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION core._resolve_customer_by_name_for_issue(UUID, TEXT, TEXT) FROM anon, authenticated;

-- 이용권 발급 (고객 조회·생성 + passes INSERT 를 한 트랜잭션으로)
CREATE OR REPLACE FUNCTION core.issue_pass_atomic(
  p_organization_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_pass_name TEXT,
  p_pass_type TEXT,
  p_total_count INT,
  p_start_date DATE,
  p_expires_at DATE
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_customer_id UUID;
  v_pass_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_organization_id IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  IF NULLIF(btrim(COALESCE(p_pass_name, '')), '') IS NULL THEN
    RAISE EXCEPTION 'PASS_NAME_REQUIRED: 이용권 이름을 입력해 주세요.';
  END IF;

  IF p_total_count IS NULL OR p_total_count < 0 THEN
    RAISE EXCEPTION 'INVALID_TOTAL_COUNT: 이용 횟수가 올바르지 않습니다.';
  END IF;

  IF p_start_date IS NULL OR p_expires_at IS NULL OR p_expires_at < p_start_date THEN
    RAISE EXCEPTION 'INVALID_VALIDITY: 만료일은 시작일 이후여야 합니다.';
  END IF;

  v_customer_id := core._resolve_customer_by_name_for_issue(
    p_organization_id, p_customer_name, p_customer_phone
  );

  INSERT INTO core.passes (
    tenant_id, customer_id, pass_name, pass_type,
    total_count, remaining_count, status, is_active,
    start_date, expires_at
  ) VALUES (
    p_organization_id, v_customer_id, btrim(p_pass_name), COALESCE(NULLIF(btrim(p_pass_type), ''), 'COUNT_BASED'),
    p_total_count, p_total_count, 'ACTIVE', true,
    p_start_date, p_expires_at
  )
  RETURNING id INTO v_pass_id;

  RETURN jsonb_build_object(
    'pass_id', v_pass_id,
    'customer_id', v_customer_id
  );
END;
$func$;

-- 사물함 배정 (고객 조회·생성 + 사물함 잠금·검증·UPDATE 를 한 트랜잭션으로)
CREATE OR REPLACE FUNCTION core.assign_locker_atomic(
  p_organization_id UUID,
  p_locker_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_deposit_amount NUMERIC,
  p_monthly_fee NUMERIC,
  p_start_date DATE,
  p_expires_at DATE
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_locker core.lockers%ROWTYPE;
  v_customer_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_organization_id IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  IF p_start_date IS NULL OR p_expires_at IS NULL OR p_expires_at < p_start_date THEN
    RAISE EXCEPTION 'INVALID_VALIDITY: 만료일은 시작일 이후여야 합니다.';
  END IF;

  SELECT * INTO v_locker
  FROM core.lockers l
  WHERE l.id = p_locker_id
    AND l.tenant_id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'LOCKER_NOT_FOUND: 사물함을 찾을 수 없습니다.';
  END IF;

  v_customer_id := core._resolve_customer_by_name_for_issue(
    p_organization_id, p_customer_name, p_customer_phone
  );

  -- 같은 요청 재전송(더블 클릭·재시도): 이미 같은 고객·같은 기간으로 배정돼 있으면 성공으로 본다
  IF v_locker.status = 'OCCUPIED'
     AND v_locker.assigned_customer_id = v_customer_id
     AND v_locker.start_date = p_start_date
     AND v_locker.expires_at = p_expires_at THEN
    RETURN jsonb_build_object(
      'locker_id', v_locker.id,
      'customer_id', v_customer_id,
      'idempotent', true
    );
  END IF;

  IF v_locker.status <> 'AVAILABLE' OR v_locker.assigned_customer_id IS NOT NULL THEN
    RAISE EXCEPTION 'LOCKER_NOT_AVAILABLE: 이미 배정되었거나 사용할 수 없는 사물함입니다. 새로고침 후 다시 시도해 주세요.';
  END IF;

  UPDATE core.lockers
  SET status = 'OCCUPIED',
      assigned_customer_id = v_customer_id,
      deposit_amount = COALESCE(p_deposit_amount, 0),
      monthly_fee = COALESCE(p_monthly_fee, 0),
      start_date = p_start_date,
      expires_at = p_expires_at,
      updated_at = now()
  WHERE id = v_locker.id
    AND tenant_id = p_organization_id;

  RETURN jsonb_build_object(
    'locker_id', v_locker.id,
    'customer_id', v_customer_id,
    'idempotent', false
  );
END;
$func$;

COMMENT ON FUNCTION core.issue_pass_atomic(UUID, TEXT, TEXT, TEXT, TEXT, INT, DATE, DATE) IS
  '이용권 발급 원자화: 고객 조회·생성 + passes INSERT. 만료일 포함(inclusive) 기간은 호출측이 계산.';
COMMENT ON FUNCTION core.assign_locker_atomic(UUID, UUID, TEXT, TEXT, NUMERIC, NUMERIC, DATE, DATE) IS
  '사물함 배정 원자화: 고객 조회·생성 + 사물함 FOR UPDATE 잠금·AVAILABLE 검증·배정. 동일 요청 재전송은 멱등 성공.';

REVOKE ALL ON FUNCTION core.issue_pass_atomic(UUID, TEXT, TEXT, TEXT, TEXT, INT, DATE, DATE) FROM PUBLIC;
REVOKE ALL ON FUNCTION core.assign_locker_atomic(UUID, UUID, TEXT, TEXT, NUMERIC, NUMERIC, DATE, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION core.issue_pass_atomic(UUID, TEXT, TEXT, TEXT, TEXT, INT, DATE, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION core.assign_locker_atomic(UUID, UUID, TEXT, TEXT, NUMERIC, NUMERIC, DATE, DATE) TO authenticated;
REVOKE EXECUTE ON FUNCTION core.issue_pass_atomic(UUID, TEXT, TEXT, TEXT, TEXT, INT, DATE, DATE) FROM anon;
REVOKE EXECUTE ON FUNCTION core.assign_locker_atomic(UUID, UUID, TEXT, TEXT, NUMERIC, NUMERIC, DATE, DATE) FROM anon;

COMMIT;
