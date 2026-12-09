# supabase/archive

마이그레이션 체인에서 **빠진** 파일. 실수로라도 운영 DB 에 적용하면 안 된다.

| 파일 | 이유 |
|---|---|
| `20261126224500_clean_slate_and_auto_confirm.sql` | core·piano·auth.users 데이터를 전부 DELETE 하는 개발용 초기화 스크립트. 비파괴 부분(자동 확인 트리거·권한 카탈로그 시드)은 `migrations/20261126224500_auto_confirm_and_permission_catalog.sql` 로 분리함. |
