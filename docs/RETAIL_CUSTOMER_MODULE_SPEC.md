# 소매 고객 모듈 — Phase 0 스펙 (정책·스키마·UI 계약)

> 상태: Plan 기본값([가정]) 채택. 앱 반영은 Phase 1+.  
> 관련 Plan: 소매 고객모듈 설계

## 1. 정책 표 (확정)

| 항목 | 결정 |
| :--- | :--- |
| 포인트 차감 마이너스 | **불허** (`apply_point_manual_adjust` / CHECK) |
| 연락처 중복 | 활성 `(organization_id, phone)` **유일**. 등록 전 검색 경고 + unique 에러 매핑 |
| 연락처 필수 | **선택**. 입력 시 숫자 정규화·표시 하이픈·최소 10자리 |
| 수동 포인트 사유 | **차감=필수**, 지급=선택. Preset 사유 칩 |
| 목록 요약 | 포인트 + 예치금 + 태그(최대 3). 최근 구매는 상세 |
| 헤더 액션 | 1차 `고객 등록`, 2차 `예치금 충전`·`포인트 조정` (wrap, primary 우선) |
| 예치금 영속화 | **`core.credit_wallets` + `core.credit_transactions` + RPC** (financial_ledgers 미사용) |
| 금액성 변이 권한 | **org admin**만 RPC 실행 |

## 2. ERD / RPC

### 2.1 예치금 (신설)

```
core.credit_wallets
  id, organization_id, customer_id
  cash_balance >= 0, bonus_balance >= 0
  UNIQUE(organization_id, customer_id)

core.credit_transactions
  id, organization_id, customer_id, wallet_id
  type IN (CHARGE, USE, REFUND)
  amount > 0, bonus_amount >= 0, balance_after >= 0
  description, idempotency_key (nullable)
  UNIQUE(organization_id, idempotency_key) WHERE idempotency_key IS NOT NULL
```

RPC (SECURITY DEFINER, admin only):

- `core.apply_credit_charge(org, customer, amount, bonus, description, idempotency_key)` → jsonb
- `core.apply_credit_use(org, customer, amount, description, idempotency_key)` → jsonb
- `core.apply_credit_refund(org, customer, amount, description, idempotency_key)` → jsonb

차감 정책: **유상(cash) 선차감 → 보너스**. 잔액 부족 시 실패.

### 2.2 포인트 수동조정 (강화)

- `core.apply_point_manual_adjust(..., p_idempotency_key TEXT DEFAULT NULL)`
- `reference_type='manual_adjust'`, `reference_id=idempotency_key`
- partial unique `(org, reference_type, reference_id)` WHERE manual_adjust
- RLS: `point_accounts` / `point_transactions` — **SELECT만** 멤버/관리자. 쓰기는 RPC만 (admin FOR ALL 제거)

## 3. UI 계약

| 화면 | 계약 |
| :--- | :--- |
| 목록 Empty | CTA → 등록. 검색 무결과 → `emptyFilterTitle` + 필터 안내 |
| 목록 행 | 이름, 전화 포맷, 포인트, 예치금, 태그 ≤3 |
| ManualPoint | 고객 요약(이름·전화 뒷자리·잔액), 예상 잔액, 차감 초과 disable, 사유 프리셋, FormModal/Button |
| CreditCharge | 선택 고객 프리필·잔액 요약, FormModal/Button |
| CustomerForm | safe-area/상단 여백, sticky footer(Modal footer), 추천 태그 props, 이름 필수·전화 자릿수 |
| 상세 | `getCustomerPurchaseSummary`로 실제 건수, 태그/메모, 포인트 조정 진입 |
| Points 탭 | `listTransactions({ type })` 필터 전달 |

## 4. 권한 매트릭스

| 역할 | 목록/상세 | 등록·수정·삭제 | 포인트 수동 | 예치금 충전 |
| :--- | :---: | :---: | :---: | :---: |
| owner/admin | O | O | O | O |
| staff | O | X (읽기) | X | X |

## 5. 마이그레이션 파일

- `supabase/migrations/20261129120000_credit_wallet_server_ledger.sql`
- `supabase/migrations/20261129120100_point_manual_adjust_idempotency_rls.sql`

원격 적용은 별도 승인 후.
