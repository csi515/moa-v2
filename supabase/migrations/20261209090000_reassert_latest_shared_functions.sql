-- ==============================================================================
-- 공유 함수 최신 정의 재확정 (드리프트 보정)
--
-- 20261021160000_shuttle_management_and_roster 는 core.member_has_org_permission 을,
-- 20261025020000_atomic_resource_locks 는 core.book_schedule_slot(4인자) 를 정의하는데,
-- 운영 DB 에는 그보다 나중 버전(20261022140000_meal_survey / 20261128210000_phase3)이 이미 적용되어 있다.
-- 두 옛 파일을 운영에 늦게 적용하면 옛 정의로 되돌아가므로, 직후에 이 파일로 최신 정의를 다시 적용한다.
-- 새 DB(순서대로 재생)에서는 같은 정의를 한 번 더 쓰는 no-op 이다.
-- 본문은 원본 파일에서 그대로 복사했다(수정 금지 — 원본과 다르면 계약 테스트가 실패).
-- ==============================================================================

BEGIN;

-- 출처: 20261022140000_meal_survey.sql
CREATE OR REPLACE FUNCTION core.member_has_org_permission(p_org uuid, p_key text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = core, public, pg_catalog
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM core.organization_members m
    LEFT JOIN core.organization_roles r_org ON r_org.id = m.organization_role_id
    LEFT JOIN core.organization_roles r_custom ON r_custom.id = m.custom_role_id
    WHERE m.organization_id = p_org
      AND m.user_id = auth.uid()
      AND m.is_active = true
      AND (
        m.role = 'owner'
        OR COALESCE((r_org.permissions->>p_key)::boolean, false)
        OR COALESCE((r_custom.permissions->>p_key)::boolean, false)
        OR (
          p_key = 'grievances_manage'
          AND (
            COALESCE((r_org.permissions->>'feedbacks:read_all')::boolean, false)
            OR COALESCE((r_custom.permissions->>'feedbacks:read_all')::boolean, false)
          )
        )
        OR (
          p_key = 'resources_manage'
          AND (
            COALESCE((r_org.permissions->>'resources:manage')::boolean, false)
            OR COALESCE((r_custom.permissions->>'resources:manage')::boolean, false)
          )
        )
        OR (
          p_key = 'resources:manage'
          AND (
            COALESCE((r_org.permissions->>'resources_manage')::boolean, false)
            OR COALESCE((r_custom.permissions->>'resources_manage')::boolean, false)
          )
        )
        OR (
          p_key = 'feedbacks:read_all'
          AND (
            COALESCE((r_org.permissions->>'grievances_manage')::boolean, false)
            OR COALESCE((r_custom.permissions->>'grievances_manage')::boolean, false)
          )
        )
        OR (
          p_key IN ('shuttle:manage', 'shuttle:routes:manage', 'shuttle:dispatch:operate')
          AND (
            COALESCE((r_org.permissions->>'shuttle:manage')::boolean, false)
            OR COALESCE((r_custom.permissions->>'shuttle:manage')::boolean, false)
            OR COALESCE((r_org.permissions->>'shuttle:routes:manage')::boolean, false)
            OR COALESCE((r_custom.permissions->>'shuttle:routes:manage')::boolean, false)
            OR COALESCE((r_org.permissions->>'shuttle:dispatch:operate')::boolean, false)
            OR COALESCE((r_custom.permissions->>'shuttle:dispatch:operate')::boolean, false)
          )
        )
        OR (
          p_key = 'volunteer:manage'
          AND (
            COALESCE((r_org.permissions->>'volunteer:manage')::boolean, false)
            OR COALESCE((r_custom.permissions->>'volunteer:manage')::boolean, false)
          )
        )
        OR (
          p_key = 'meal_survey:manage'
          AND (
            COALESCE((r_org.permissions->>'meal_survey:manage')::boolean, false)
            OR COALESCE((r_custom.permissions->>'meal_survey:manage')::boolean, false)
          )
        )
      )
  );
$$;

-- 출처: 20261128210000_phase3_allocation_tax_lifecycle_policies.sql
CREATE OR REPLACE FUNCTION core.book_schedule_slot(
  p_tenant_id UUID,
  p_schedule_id UUID,
  p_customer_id UUID,
  p_pass_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_schedule RECORD;
  v_customer RECORD;
  v_pass RECORD;
  v_booked_count INT;
  v_reservation_id UUID;
  v_overbook_mode TEXT;
  v_allow_waitlist BOOLEAN;
  v_overbooked BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_tenant_id IS NULL THEN
    RAISE EXCEPTION 'TENANT_REQUIRED: 테넌트 식별자(p_tenant_id)가 필요합니다.';
  END IF;

  IF p_schedule_id IS NULL OR p_customer_id IS NULL THEN
    RAISE EXCEPTION 'SCHEDULE_OR_CUSTOMER_REQUIRED: 일정과 고객 식별자가 필요합니다.';
  END IF;

  -- 1) 타임슬롯 행 배타적 잠금(FOR UPDATE): 동시 접근 시 직렬화하여 오버부킹 원천 차단
  SELECT
    s.id,
    s.organization_id,
    s.is_bookable,
    s.max_capacity,
    s.starts_at,
    s.ends_at,
    o.is_active
  INTO v_schedule
  FROM core.schedules s
  JOIN core.organizations o ON o.id = s.organization_id
  WHERE s.id = p_schedule_id AND s.organization_id = p_tenant_id
  FOR UPDATE OF s;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SCHEDULE_NOT_FOUND: 예약 대상을 찾을 수 없거나 테넌트가 일치하지 않습니다.';
  END IF;

  IF NOT v_schedule.is_active THEN
    RAISE EXCEPTION 'ORGANIZATION_INACTIVE: 비활성화된 사업장입니다.';
  END IF;

  IF NOT v_schedule.is_bookable THEN
    RAISE EXCEPTION 'SCHEDULE_NOT_BOOKABLE: 예약 가능한 일정이 아닙니다.';
  END IF;

  IF v_schedule.starts_at < now() THEN
    RAISE EXCEPTION 'CANNOT_BOOK_PAST_SCHEDULE: 지난 일정은 예약할 수 없습니다.';
  END IF;

  -- 2) 고객 소속 및 유효성 확인
  SELECT
    c.id,
    c.organization_id,
    c.name,
    c.phone
  INTO v_customer
  FROM core.customers c
  WHERE c.id = p_customer_id AND c.organization_id = p_tenant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'CUSTOMER_NOT_FOUND: 고객 정보를 찾을 수 없습니다.';
  END IF;

  -- 3) 중복 예약 방지 확인
  IF EXISTS (
    SELECT 1
    FROM core.reservations
    WHERE schedule_id = p_schedule_id
      AND customer_id = p_customer_id
      AND status IN ('requested', 'confirmed')
  ) THEN
    RAISE EXCEPTION 'ALREADY_BOOKED: 해당 고객은 이미 이 일정에 예약되어 있습니다.';
  END IF;

  -- 4) 잔여석(capacity) 카운트 검증: 잠금 상태에서 확인하므로 Race Condition 차단
  SELECT COUNT(*)
  INTO v_booked_count
  FROM core.reservations
  WHERE schedule_id = p_schedule_id
    AND status IN ('requested', 'confirmed');

  v_overbook_mode := COALESCE(
    (core.resolve_allocation_policy(p_tenant_id)->>'overbook_mode'),
    'forbid'
  );
  v_allow_waitlist := COALESCE(
    (core.resolve_allocation_policy(p_tenant_id)->>'allow_waitlist')::boolean,
    true
  );
  v_overbooked := false;
  IF v_booked_count >= v_schedule.max_capacity THEN
    IF v_overbook_mode = 'forbid' THEN
      IF v_allow_waitlist THEN
        RAISE EXCEPTION 'CAPACITY_EXCEEDED_WAITLIST: 예약 정원(%명)이 마감되었습니다. 대기 접수를 이용하세요.', v_schedule.max_capacity;
      END IF;
      RAISE EXCEPTION 'CAPACITY_EXCEEDED: 예약 정원(%명)이 모두 마감되었습니다.', v_schedule.max_capacity;
    END IF;
    -- warn / allow: 초과예약 허용
    v_overbooked := true;
  END IF;

  -- 5) 수강권 원자적 차감 (p_pass_id 제공 시)
  IF p_pass_id IS NOT NULL THEN
    -- session_passes 확인
    SELECT
      p.id,
      p.organization_id,
      p.customer_id,
      p.total_sessions,
      p.used_sessions,
      p.status,
      p.expires_at
    INTO v_pass
    FROM core.session_passes p
    WHERE p.id = p_pass_id AND p.organization_id = p_tenant_id
    FOR UPDATE;

    IF FOUND THEN
      IF v_pass.customer_id <> p_customer_id THEN
        RAISE EXCEPTION 'PASS_OWNERSHIP_MISMATCH: 수강권 소유자가 일치하지 않습니다.';
      END IF;

      IF v_pass.status <> 'active' THEN
        RAISE EXCEPTION 'PASS_NOT_USABLE: 사용 가능한 활성 상태의 수강권이 아닙니다.';
      END IF;

      IF v_pass.expires_at IS NOT NULL AND v_pass.expires_at < now() THEN
        RAISE EXCEPTION 'PASS_NOT_USABLE: 유효기간이 만료된 수강권입니다.';
      END IF;

      IF v_pass.used_sessions >= v_pass.total_sessions THEN
        RAISE EXCEPTION 'PASS_NOT_USABLE: 잔여 수강권 횟수가 부족합니다.';
      END IF;

      UPDATE core.session_passes
      SET used_sessions = used_sessions + 1,
          status = CASE WHEN used_sessions + 1 >= total_sessions THEN 'exhausted' ELSE 'active' END,
          updated_at = now()
      WHERE id = p_pass_id;
    ELSE
      -- core.passes 확인
      SELECT
        cp.id,
        cp.tenant_id,
        cp.customer_id,
        cp.remaining_count,
        cp.status,
        cp.expires_at,
        cp.is_active
      INTO v_pass
      FROM core.passes cp
      WHERE cp.id = p_pass_id AND cp.tenant_id = p_tenant_id
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'PASS_NOT_FOUND: 수강권/이용권을 찾을 수 없습니다.';
      END IF;

      IF v_pass.customer_id <> p_customer_id THEN
        RAISE EXCEPTION 'PASS_OWNERSHIP_MISMATCH: 이용권 소유자가 일치하지 않습니다.';
      END IF;

      IF v_pass.is_active IS NOT TRUE OR v_pass.status = 'PAUSED' THEN
        RAISE EXCEPTION 'PASS_NOT_USABLE: 사용 가능한 활성 상태의 이용권이 아닙니다.';
      END IF;

      IF v_pass.expires_at < CURRENT_DATE THEN
        UPDATE core.passes SET status = 'EXPIRED', updated_at = now() WHERE id = p_pass_id;
        RAISE EXCEPTION 'PASS_NOT_USABLE: 유효기간이 만료된 이용권입니다.';
      END IF;

      IF v_pass.remaining_count <= 0 THEN
        UPDATE core.passes SET status = 'EXHAUSTED', updated_at = now() WHERE id = p_pass_id;
        RAISE EXCEPTION 'PASS_NOT_USABLE: 잔여 이용권 횟수가 부족합니다.';
      END IF;

      UPDATE core.passes
      SET remaining_count = remaining_count - 1,
          status = CASE WHEN remaining_count - 1 <= 0 THEN 'EXHAUSTED' ELSE 'ACTIVE' END,
          updated_at = now()
      WHERE id = p_pass_id;
    END IF;
  END IF;

  -- 6) 예약 레코드 생성 (단일 트랜잭션 보장)
  INSERT INTO core.reservations (
    organization_id,
    schedule_id,
    customer_id,
    session_pass_id,
    status,
    notes,
    created_at,
    updated_at
  ) VALUES (
    v_schedule.organization_id,
    p_schedule_id,
    p_customer_id,
    p_pass_id,
    'confirmed',
    '예약 비관적 락(FOR UPDATE) 원자적 생성',
    now(),
    now()
  )
  RETURNING id INTO v_reservation_id;

  RETURN jsonb_build_object(
    'success', true,
    'reservation_id', v_reservation_id,
    'schedule_id', p_schedule_id,
    'customer_id', p_customer_id,
    'pass_id', p_pass_id,
    'booked_count', v_booked_count + 1,
    'max_capacity', v_schedule.max_capacity,
    'remaining_capacity', GREATEST(0, v_schedule.max_capacity - (v_booked_count + 1)),
    'overbooked', v_overbooked,
    'overbook_mode', v_overbook_mode
  );
END;
$$;

GRANT EXECUTE ON FUNCTION core.book_schedule_slot(UUID, UUID, UUID, UUID) TO authenticated, anon;

COMMIT;
