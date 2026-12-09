-- 이용권 발급 멱등(idempotency): 더블클릭·재시도로 같은 발급이 2장 저장되지 않게 한다.
--
-- 20261209120000_atomic_issue_pass_assign_locker.sql 에 합치지 않고 별도 파일로 둔다.
-- - 이미 push 된 마이그레이션 파일을 고치면, 혹시라도 그 파일을 적용한 환경이 있을 때
--   변경 내용이 다시 적용되지 않아 스키마가 갈라진다. 새 파일은 적용 이력과 무관하게 안전하다.
-- - 구버전 issue_pass_atomic(8개 인자)을 DROP 한다. PostgreSQL 에서 인자를 추가하면
--   CREATE OR REPLACE 가 기존 함수를 바꾸지 않고 오버로드를 새로 만들어,
--   키가 없는 호출이 옛 함수로 가서 중복 방지가 비껴가기 때문이다.
--   함수 정의만 교체하며 테이블/데이터 삭제는 없다.
--
-- 멱등 키: 발급 모달을 열 때 클라이언트가 UUID 를 하나 만들고, 같은 모달의 재시도·더블클릭은
-- 같은 키로 호출한다. 사업장(tenant_id) 안에서 유일. 같은 키가 다시 오면 기존 이용권을 돌려준다.

BEGIN;

ALTER TABLE core.passes
  ADD COLUMN IF NOT EXISTS issue_idempotency_key TEXT;

COMMENT ON COLUMN core.passes.issue_idempotency_key IS
  '이용권 발급 요청 멱등 키(클라이언트 생성). 같은 사업장에서 같은 키는 이용권 1장만 만든다.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_passes_tenant_issue_idempotency
  ON core.passes (tenant_id, issue_idempotency_key)
  WHERE issue_idempotency_key IS NOT NULL;

DROP FUNCTION IF EXISTS core.issue_pass_atomic(UUID, TEXT, TEXT, TEXT, TEXT, INT, DATE, DATE);

CREATE OR REPLACE FUNCTION core.issue_pass_atomic(
  p_organization_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_pass_name TEXT,
  p_pass_type TEXT,
  p_total_count INT,
  p_start_date DATE,
  p_expires_at DATE,
  p_idempotency_key TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_customer_id UUID;
  v_pass_id UUID;
  v_key TEXT := NULLIF(btrim(COALESCE(p_idempotency_key, '')), '');
  v_existing core.passes%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_organization_id IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  -- 이미 처리된 같은 발급 요청 → 기존 이용권 반환 (고객 조회·생성도 하지 않음)
  IF v_key IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM core.passes p
    WHERE p.tenant_id = p_organization_id
      AND p.issue_idempotency_key = v_key;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'pass_id', v_existing.id,
        'customer_id', v_existing.customer_id,
        'idempotent', true
      );
    END IF;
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

  IF v_key IS NOT NULL AND length(v_key) > 200 THEN
    RAISE EXCEPTION 'INVALID_IDEMPOTENCY_KEY: 발급 요청 키가 너무 깁니다.';
  END IF;

  v_customer_id := core._resolve_customer_by_name_for_issue(
    p_organization_id, p_customer_name, p_customer_phone
  );

  BEGIN
    INSERT INTO core.passes (
      tenant_id, customer_id, pass_name, pass_type,
      total_count, remaining_count, status, is_active,
      start_date, expires_at, issue_idempotency_key
    ) VALUES (
      p_organization_id, v_customer_id, btrim(p_pass_name), COALESCE(NULLIF(btrim(p_pass_type), ''), 'COUNT_BASED'),
      p_total_count, p_total_count, 'ACTIVE', true,
      p_start_date, p_expires_at, v_key
    )
    RETURNING id INTO v_pass_id;
  EXCEPTION
    WHEN unique_violation THEN
      -- 동시 도착한 같은 키: 먼저 커밋된 이용권을 돌려준다
      IF v_key IS NOT NULL THEN
        SELECT * INTO v_existing
        FROM core.passes p
        WHERE p.tenant_id = p_organization_id
          AND p.issue_idempotency_key = v_key;
        IF FOUND THEN
          RETURN jsonb_build_object(
            'pass_id', v_existing.id,
            'customer_id', v_existing.customer_id,
            'idempotent', true
          );
        END IF;
      END IF;
      RAISE;
  END;

  RETURN jsonb_build_object(
    'pass_id', v_pass_id,
    'customer_id', v_customer_id,
    'idempotent', false
  );
END;
$func$;

COMMENT ON FUNCTION core.issue_pass_atomic(UUID, TEXT, TEXT, TEXT, TEXT, INT, DATE, DATE, TEXT) IS
  '이용권 발급 원자화: 고객 조회·생성 + passes INSERT. p_idempotency_key 가 같은 재전송은 기존 이용권 반환. 만료일 포함(inclusive) 기간은 호출측이 계산.';

REVOKE ALL ON FUNCTION core.issue_pass_atomic(UUID, TEXT, TEXT, TEXT, TEXT, INT, DATE, DATE, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION core.issue_pass_atomic(UUID, TEXT, TEXT, TEXT, TEXT, INT, DATE, DATE, TEXT) TO authenticated;
REVOKE EXECUTE ON FUNCTION core.issue_pass_atomic(UUID, TEXT, TEXT, TEXT, TEXT, INT, DATE, DATE, TEXT) FROM anon;

COMMIT;
