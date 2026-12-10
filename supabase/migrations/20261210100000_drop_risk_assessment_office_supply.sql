-- 위험성평가(sop_risk_assessment)·사무용품(office_supply_request) 기능 제거에 따른 DB 객체 정리
-- (오너 결정, 앱 코드는 같은 PR 에서 제거). ⚠️ 되돌릴 수 없는 DROP TABLE.
--
-- 삭제 대상 (이 두 기능 전용만):
--   테이블 8개: sop_risk_assessment(ops 영속 테이블, 0행·의존 없음), risk_assessments, risk_assessment_revisions, risk_assessment_worker_repledges,
--     document_approval_lines(위험성평가 결재선 전용 — 다른 코드/DB 객체 참조 없음),
--     office_supply_campaigns, office_supply_catalog_items, office_supply_request_lines
--   함수 22개, 트리거 4개(테이블 3개 위 + core.incident_logs 위 1개), RLS 정책(테이블과 함께)
--
-- 유지(의도적으로 건드리지 않음):
--   - core.incident_logs 테이블 자체(시설 사고 보고에서 계속 사용). 위험성평가 재검토 플래그용
--     트리거 trg_incident_flag_occasional_review 와 함수만 삭제.
--   - core.audit_logs 의 entity_type 허용값 'risk_assessment'/'mbo_goal': 감사 로그는 불변이고 기존 행 보호.
--   - core.member_has_org_permission, core.process_approval_step_atomic,
--     core.sync_research_gate_from_approval_request, core.departments, core.organization_members:
--     다른 기능(연구과제 결재 등)이 사용.
--   - 조직 설정의 capability 문자열·역할 권한 JSON 의 해당 키: 데이터(앱이 무시). 라이브에는 0건.
--
-- 안전장치: CASCADE 없음(문서에 없는 의존 객체가 있으면 전체 롤백), 모든 DROP 이 IF EXISTS(재실행 안전),
--   라이브 확인(2026-12-10): 8개 테이블 모두 0행, 외부 FK·뷰·외부 정책 의존 없음.

BEGIN;

-- 1) 사고 로그 트리거 (위험성평가 재검토 플래그용)
DROP TRIGGER IF EXISTS trg_incident_flag_occasional_review ON core.incident_logs;
DROP FUNCTION IF EXISTS core.flag_occasional_review_from_incident();

-- 2) RPC (테이블 행 타입을 인자로 쓰는 함수 포함 — 테이블보다 먼저)
DROP FUNCTION IF EXISTS core.submit_risk_assessment_for_review(uuid, uuid);
DROP FUNCTION IF EXISTS core.approve_risk_assessment_step(uuid, integer, text, text, uuid);
DROP FUNCTION IF EXISTS core.reject_risk_assessment_step(uuid, integer, text);
DROP FUNCTION IF EXISTS core.revise_risk_assessment(uuid, text, text);
DROP FUNCTION IF EXISTS core.complete_risk_assessment_repledge(uuid, text);
DROP FUNCTION IF EXISTS core._fail_closed_risk_audit(uuid, text, uuid, jsonb);
DROP FUNCTION IF EXISTS core.upsert_office_supply_campaign(uuid, text, timestamp with time zone, text);
DROP FUNCTION IF EXISTS core.close_office_supply_campaign(uuid, uuid);
DROP FUNCTION IF EXISTS core.reopen_office_supply_campaign(uuid, uuid, timestamp with time zone);
DROP FUNCTION IF EXISTS core.upsert_office_supply_request_lines(uuid, uuid, jsonb);
DROP FUNCTION IF EXISTS core.list_office_supply_dept_aggregate(uuid, uuid);
DO $$
BEGIN
  -- 인자 타입이 core.office_supply_campaigns 행 타입이라 테이블이 있을 때만 시그니처로 삭제
  IF to_regclass('core.office_supply_campaigns') IS NOT NULL THEN
    DROP FUNCTION IF EXISTS core.office_supply_campaign_is_writable(core.office_supply_campaigns);
  END IF;
END $$;
DROP FUNCTION IF EXISTS core.resolve_member_primary_department(uuid, uuid);

-- 3) 테이블 (자식 → 부모). 인덱스·트리거·RLS 정책·테이블 FK 는 함께 삭제된다.
DROP TABLE IF EXISTS core.sop_risk_assessment;
DROP TABLE IF EXISTS core.document_approval_lines;
DROP TABLE IF EXISTS core.risk_assessment_worker_repledges;
DROP TABLE IF EXISTS core.risk_assessment_revisions;
DROP TABLE IF EXISTS core.risk_assessments;
DROP TABLE IF EXISTS core.office_supply_request_lines;
DROP TABLE IF EXISTS core.office_supply_catalog_items;
DROP TABLE IF EXISTS core.office_supply_campaigns;

-- 4) 정책/트리거에서 쓰던 남은 함수
DROP FUNCTION IF EXISTS core.can_review_risk_assessment(uuid);
DROP FUNCTION IF EXISTS core.can_approve_risk_assessment(uuid);
DROP FUNCTION IF EXISTS core.member_has_risk_permission(uuid, text[]);
DROP FUNCTION IF EXISTS core.json_grants_permission(jsonb, text[]);
DROP FUNCTION IF EXISTS core.can_manage_office_supply_request(uuid);
DROP FUNCTION IF EXISTS core.risk_assessments_guard_draft_editor();
DROP FUNCTION IF EXISTS core.risk_assessments_block_locked_mutation();
DROP FUNCTION IF EXISTS core.risk_assessment_revisions_immutable();

COMMIT;
