-- 최고 관리자(Super Admin) 전용 RLS 판별 함수 및 테넌트 관제 보안 RPC
-- - auth.jwt()의 서명된 app_metadata만 신뢰(사용자 수정 가능한 user_metadata/이메일 문자열 신뢰 금지)
-- - 비소속 테넌트 조회/상태변경/구독갱신/애드온관리/대리접속을 원자적 SECURITY DEFINER RPC로 제공

BEGIN;

-- 1. JWT app_metadata 기반 슈퍼 관리자 판별 (fail-closed)
CREATE OR REPLACE FUNCTION core.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = core, public
AS $func$
  SELECT auth.uid() IS NOT NULL
    AND (
      COALESCE((auth.jwt() -> 'app_metadata' ->> 'is_super_admin')::boolean, false) = true
      OR COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'super_admin'
    );
$func$;

GRANT EXECUTE ON FUNCTION core.is_super_admin() TO authenticated;
REVOKE EXECUTE ON FUNCTION core.is_super_admin() FROM anon, public;

-- 2. organizations SELECT 가산 정책 (super_admin 전용 조회 허용; INSERT/UPDATE 정책은 변경하지 않음)
DROP POLICY IF EXISTS organizations_super_admin_select ON core.organizations;
CREATE POLICY organizations_super_admin_select
  ON core.organizations
  FOR SELECT TO authenticated
  USING (core.is_super_admin());

-- 3. 전수 테넌트 관제 목록 조회 RPC (직원/고객 수 집계 포함)
CREATE OR REPLACE FUNCTION core.admin_list_tenants()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT core.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super admin privilege required';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', o.id,
        'name', o.name,
        'industry_type', o.industry_type,
        'slug', o.slug,
        'settings', COALESCE(o.settings, '{}'::jsonb),
        'is_active', o.is_active,
        'public_code', o.public_code,
        'created_at', o.created_at,
        'updated_at', o.updated_at,
        'staff_count', (
          SELECT COUNT(*)::int
          FROM core.staff s
          WHERE s.organization_id = o.id
        ),
        'customer_count', (
          SELECT COUNT(*)::int
          FROM core.customers c
          WHERE c.organization_id = o.id
        )
      )
      ORDER BY o.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_result
  FROM core.organizations o;

  RETURN v_result;
END;
$func$;

GRANT EXECUTE ON FUNCTION core.admin_list_tenants() TO authenticated;
REVOKE EXECUTE ON FUNCTION core.admin_list_tenants() FROM anon, public;

-- 4. 대리 접속 대상 사업장 메타 조회 RPC
CREATE OR REPLACE FUNCTION core.admin_get_tenant_for_impersonation(
  p_organization_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_org core.organizations;
BEGIN
  IF NOT core.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super admin privilege required';
  END IF;

  SELECT * INTO v_org
  FROM core.organizations
  WHERE id = p_organization_id;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'id', v_org.id,
    'name', v_org.name,
    'industry_type', v_org.industry_type,
    'slug', v_org.slug,
    'settings', COALESCE(v_org.settings, '{}'::jsonb),
    'is_active', v_org.is_active,
    'public_code', v_org.public_code,
    'active_capabilities', v_org.active_capabilities,
    'created_at', v_org.created_at,
    'updated_at', v_org.updated_at
  );
END;
$func$;

GRANT EXECUTE ON FUNCTION core.admin_get_tenant_for_impersonation(UUID) TO authenticated;
REVOKE EXECUTE ON FUNCTION core.admin_get_tenant_for_impersonation(UUID) FROM anon, public;

-- 5. 테넌트 운영 상태(Active / Suspended) 변경 RPC
CREATE OR REPLACE FUNCTION core.admin_toggle_tenant_status(
  p_organization_id UUID,
  p_is_active BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_id UUID;
  v_is_active BOOLEAN;
BEGIN
  IF NOT core.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super admin privilege required';
  END IF;

  UPDATE core.organizations
  SET is_active = p_is_active,
      updated_at = now()
  WHERE id = p_organization_id
  RETURNING id, is_active INTO v_id, v_is_active;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization not found: %', p_organization_id;
  END IF;

  RETURN jsonb_build_object(
    'id', v_id,
    'is_active', v_is_active
  );
END;
$func$;

GRANT EXECUTE ON FUNCTION core.admin_toggle_tenant_status(UUID, BOOLEAN) TO authenticated;
REVOKE EXECUTE ON FUNCTION core.admin_toggle_tenant_status(UUID, BOOLEAN) FROM anon, public;

-- 6. 테넌트 구독 플랜 / 만료일 / 수동 납부 이력 원자적 갱신 RPC
CREATE OR REPLACE FUNCTION core.admin_update_tenant_subscription(
  p_organization_id UUID,
  p_plan TEXT DEFAULT NULL,
  p_expires_at TEXT DEFAULT NULL,
  p_status TEXT DEFAULT NULL,
  p_payment_log JSONB DEFAULT NULL,
  p_activate BOOLEAN DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_settings JSONB;
  v_logs JSONB;
  v_is_active BOOLEAN;
BEGIN
  IF NOT core.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super admin privilege required';
  END IF;

  SELECT COALESCE(settings, '{}'::jsonb), is_active
  INTO v_settings, v_is_active
  FROM core.organizations
  WHERE id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization not found: %', p_organization_id;
  END IF;

  IF p_plan IS NOT NULL THEN
    v_settings := jsonb_set(v_settings, '{subscription_plan}', to_jsonb(p_plan), true);
  END IF;

  IF p_expires_at IS NOT NULL THEN
    v_settings := jsonb_set(v_settings, '{subscription_expires_at}', to_jsonb(p_expires_at), true);
  END IF;

  IF p_status IS NOT NULL THEN
    v_settings := jsonb_set(v_settings, '{subscription_status}', to_jsonb(p_status), true);
  END IF;

  IF p_payment_log IS NOT NULL THEN
    v_logs := COALESCE(v_settings -> 'payment_logs', '[]'::jsonb);
    IF jsonb_typeof(v_logs) <> 'array' THEN
      v_logs := '[]'::jsonb;
    END IF;
    v_settings := jsonb_set(
      v_settings,
      '{payment_logs}',
      jsonb_build_array(p_payment_log) || v_logs,
      true
    );
  END IF;

  UPDATE core.organizations
  SET settings = v_settings,
      is_active = COALESCE(p_activate, v_is_active),
      updated_at = now()
  WHERE id = p_organization_id
  RETURNING is_active INTO v_is_active;

  RETURN jsonb_build_object(
    'id', p_organization_id,
    'is_active', v_is_active,
    'settings', v_settings
  );
END;
$func$;

GRANT EXECUTE ON FUNCTION core.admin_update_tenant_subscription(UUID, TEXT, TEXT, TEXT, JSONB, BOOLEAN) TO authenticated;
REVOKE EXECUTE ON FUNCTION core.admin_update_tenant_subscription(UUID, TEXT, TEXT, TEXT, JSONB, BOOLEAN) FROM anon, public;

-- 7. 테넌트 유료 애드온 및 청구 메타 원자적 갱신 RPC
CREATE OR REPLACE FUNCTION core.admin_update_tenant_addons(
  p_organization_id UUID,
  p_custom_addons JSONB,
  p_addon_billing JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $func$
DECLARE
  v_settings JSONB;
BEGIN
  IF NOT core.is_super_admin() THEN
    RAISE EXCEPTION 'Forbidden: super admin privilege required';
  END IF;

  SELECT COALESCE(settings, '{}'::jsonb)
  INTO v_settings
  FROM core.organizations
  WHERE id = p_organization_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization not found: %', p_organization_id;
  END IF;

  v_settings := jsonb_set(v_settings, '{custom_addons}', COALESCE(p_custom_addons, '[]'::jsonb), true);
  v_settings := jsonb_set(v_settings, '{addon_billing}', COALESCE(p_addon_billing, '{}'::jsonb), true);

  UPDATE core.organizations
  SET settings = v_settings,
      updated_at = now()
  WHERE id = p_organization_id;

  RETURN jsonb_build_object(
    'id', p_organization_id,
    'settings', v_settings
  );
END;
$func$;

GRANT EXECUTE ON FUNCTION core.admin_update_tenant_addons(UUID, JSONB, JSONB) TO authenticated;
REVOKE EXECUTE ON FUNCTION core.admin_update_tenant_addons(UUID, JSONB, JSONB) FROM anon, public;

COMMIT;
