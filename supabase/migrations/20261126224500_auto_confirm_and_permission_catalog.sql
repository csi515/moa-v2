-- ==============================================================================
-- 신규 가입 이메일 자동 확인 트리거 + 기본 권한 카탈로그 보강
--
-- 원래 이 버전(20261126224500)은 clean_slate_and_auto_confirm.sql 이었고, 앞부분에서
-- core/piano/auth.users 의 데이터를 전부 DELETE 했다. 운영 DB 에서 다시 실행되면 데이터가
-- 사라지므로 원본은 supabase/archive/ 로 옮기고, 비파괴 부분(트리거·카탈로그 시드)만 남겼다.
-- 운영(Moa)에는 이 내용이 2026-11-26 에 이미 반영되어 있다.
-- ==============================================================================

CREATE OR REPLACE FUNCTION core.fn_auto_confirm_user_before_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = auth, public
AS $$
BEGIN
  IF NEW.email_confirmed_at IS NULL THEN
    NEW.email_confirmed_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_confirm_user_before_insert ON auth.users;
CREATE TRIGGER trg_auto_confirm_user_before_insert
BEFORE INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION core.fn_auto_confirm_user_before_insert();

INSERT INTO core.permission_catalog (permission, resource, action, description)
VALUES
  ('org.manage', 'organization', 'manage', '조직 설정 및 기본 정보 관리'),
  ('inventory.manage', 'inventory', 'manage', '상품 및 자재 재고 입출고 관리')
ON CONFLICT (permission) DO NOTHING;
