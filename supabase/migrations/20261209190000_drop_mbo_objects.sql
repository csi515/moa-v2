-- MBO(목표관리) 기능 제거에 따른 DB 객체 정리 (오너 결정, 앱 코드는 PR #54 에서 이미 제거)
--
-- ⚠️ 되돌릴 수 없는 마이그레이션(DROP TABLE). 적용 전 반드시:
--   1) 새 프론트(MBO 코드 없음)가 배포되어 있을 것 — 구 프론트가 남아 있으면 MBO 화면이 오류가 남
--   2) MBO 테이블 백업(CSV/SQL)을 받아 둘 것
--
-- 삭제 대상 (MBO 전용만):
--   테이블 10개: mbo_objectives, mbo_projects, mbo_progress_logs, mbo_feedback_comments,
--     mbo_evaluations, mbo_goals, mbo_evaluation_history, mbo_goal_revisions,
--     mbo_goal_shares, mbo_cycle_settings
--     (project_categories 는 포함하지 않는다 — research_projects.category_id 가 FK 로 참조하는
--      비-MBO 데이터라 유지. 아래 "유지" 참고)
--   함수 14개, 트리거(테이블과 함께 삭제), RLS 정책(테이블과 함께 삭제)
--
-- 유지(의도적으로 건드리지 않음):
--   - core.project_categories, core.ensure_default_project_categories : research_projects 가 참조
--   - core.departments, core.staff.department_id, core.is_dept_manager_of_user : 부서 스코프 등 범용
--   - core.audit_logs 의 entity_type 'mbo_goal' 허용값 : 기존 감사 로그 행이 있을 수 있고 audit_logs 는 불변
--   - approval_requests 의 entity_type='mbo_plan' 기존 행, 조직 설정의 'mbo' capability 문자열,
--     역할 권한 JSON 의 'mbo:*' 토큰 : 데이터이므로 삭제하지 않음(앱이 무시)
--
-- 안전장치:
--   - CASCADE 를 쓰지 않는다. 문서화되지 않은 의존 객체(원격에서만 만든 뷰/함수 등)가 있으면
--     트랜잭션 전체가 실패해 아무것도 삭제되지 않는다.
--   - 모든 DROP 은 IF EXISTS 라 다시 실행해도 안전하다(두 번째 실행은 no-op).
--   - 삭제 순서: 함수(테이블 행 타입을 쓰는 것) → 자식 테이블 → 부모 테이블 → 남은 함수.

BEGIN;

-- 1) 테이블의 행 타입을 반환/참조하는 RPC 와 정책에서 쓰는 함수
DROP FUNCTION IF EXISTS core.submit_mbo_evaluation(uuid);
DROP FUNCTION IF EXISTS core.approve_mbo_evaluation(uuid, jsonb, text);
DROP FUNCTION IF EXISTS core.save_mbo_goal_bundle(uuid, text, jsonb, text);
DROP FUNCTION IF EXISTS core.revise_mbo_goal(uuid, numeric, date, text, text);
DROP FUNCTION IF EXISTS core.replace_mbo_goal_shares(uuid, uuid[]);

-- 2) 테이블 (자식 → 부모). 인덱스·트리거·RLS 정책·테이블 FK 는 함께 삭제된다.
--    정책이 core.can_view_mbo_goal() 을 쓰므로 함수는 테이블 삭제 뒤에 지운다.
DROP TABLE IF EXISTS core.mbo_goal_shares;
DROP TABLE IF EXISTS core.mbo_goal_revisions;
DROP TABLE IF EXISTS core.mbo_evaluation_history;
DROP TABLE IF EXISTS core.mbo_feedback_comments;
DROP TABLE IF EXISTS core.mbo_progress_logs;
DROP TABLE IF EXISTS core.mbo_evaluations;
DROP TABLE IF EXISTS core.mbo_projects;
DROP TABLE IF EXISTS core.mbo_goals;
DROP TABLE IF EXISTS core.mbo_objectives;
DROP TABLE IF EXISTS core.mbo_cycle_settings;

-- 3) 남은 MBO 전용 함수 / 트리거 함수
DROP FUNCTION IF EXISTS core.can_view_mbo_goal(uuid);
DROP FUNCTION IF EXISTS core.mbo_goals_locked(uuid, date);
DROP FUNCTION IF EXISTS core.mbo_review_open(uuid, date);
DROP FUNCTION IF EXISTS core.mbo_calendar_date(integer, integer, integer);
DROP FUNCTION IF EXISTS core.enforce_mbo_goal_lock();
DROP FUNCTION IF EXISTS core.enforce_mbo_review_window();
DROP FUNCTION IF EXISTS core.mbo_block_locked_mutation();
DROP FUNCTION IF EXISTS core.mbo_history_immutable();
DROP FUNCTION IF EXISTS core.mbo_goal_revisions_immutable();

COMMIT;
