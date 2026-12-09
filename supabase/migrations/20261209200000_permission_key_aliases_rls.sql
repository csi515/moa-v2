-- core.permission_key_aliases RLS 활성화 (권한 키 별칭 매핑, 전역 참조 테이블)
--
-- 사용처:
--   - core.resolve_canonical_permission(text) 만 읽음. SECURITY DEFINER(소유자 postgres = 테이블 소유자)라 RLS 영향 없음.
--   - 프론트는 이 테이블을 직접 조회하지 않음(src 의 permissionAliases.ts 는 TS 상수로 같은 매핑을 가짐).
--   - 쓰는 곳: phase4 마이그레이션의 시드뿐.
-- 정책: permission_catalog 와 동일하게 authenticated SELECT 만 허용(읽기 전용 참조 테이블).
--   클라이언트 쓰기 권한과 anon 권한은 회수한다.
-- 재실행 안전(IF EXISTS / DROP POLICY IF EXISTS). 데이터 변경 없음.

BEGIN;

ALTER TABLE core.permission_key_aliases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS permission_key_aliases_select ON core.permission_key_aliases;
CREATE POLICY permission_key_aliases_select ON core.permission_key_aliases
  FOR SELECT TO authenticated
  USING (true);

REVOKE ALL ON core.permission_key_aliases FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON core.permission_key_aliases FROM authenticated;
GRANT SELECT ON core.permission_key_aliases TO authenticated;

COMMIT;
