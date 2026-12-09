# supabase/rollbacks

수동 롤백 스크립트(down). `supabase/migrations` 에 두면 version 순서로 적용될 때 up 직후 down 이 실행되므로 여기에 둔다.
필요할 때만, 오너 승인 후 직접 실행한다.

| 파일 | 되돌리는 대상 |
|---|---|
| `20261024100000_separate_rank_and_feature_permissions_down.sql` | `migrations/20261024100000_separate_rank_and_feature_permissions.sql` (feature_permissions 컬럼 DROP 포함 — 데이터 손실) |
