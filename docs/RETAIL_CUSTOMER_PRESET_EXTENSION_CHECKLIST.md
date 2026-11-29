# 소매 고객 허브 — 타 Preset 확장 체크리스트

소매(`retail`)에서 검증한 고객 모듈을 cafe / apparel_store 등에 붙일 때 확인한다.

## Capability / Core

- [ ] Core `customers` + `CustomerForm` (추천 태그는 Preset/Industry copy로 주입)
- [ ] `commerce/loyalty` 포인트 RPC (수동조정 멱등 포함)
- [ ] optional `credit_wallet` — 서버 원장 RPC (`apply_credit_*`) 적용됨
- [ ] Preset `capabilities` / `optionalCapabilities`에 `credit_wallet` 포함 여부
- [ ] `businessRules.pointEarnPercent` 등 포인트 정책

## Industry 셸만 조합

- [ ] nav tab → Hub view (`MasterDetailLayout`)
- [ ] copy: 등록/Empty CTA/사유 프리셋/추천 태그
- [ ] `terms.customer` / `useTerminology` (하드코딩 \"고객\" 최소화)
- [ ] 목록 요약: 포인트·예치금·태그
- [ ] ManualPoint / CreditCharge — FormModal + 선택 고객 프리필

## 검증 시나리오

- [ ] 빈 목록 → 등록 CTA → 목록 반영
- [ ] 중복 전화 등록 거부 메시지
- [ ] 포인트 차감 잔액 초과 거부
- [ ] 포인트/예치금 연타(멱등 키) 중복 반영 없음
- [ ] staff는 금액성 변이 불가 (admin RPC)
- [ ] `npm run check:ui` 신규 위반 없음
