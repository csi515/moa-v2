# 3. Moa-v2 상용 프로덕션 UX 및 품질 규칙 (Commercial UX Rules)

> **문서 버전:** 2.1.0  
> **상위 헌법:** [AGENTS.md](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/AGENTS.md)  
> **상세 가이드:** [docs/MOA_COMMERCIAL_QUALITY_GUIDELINES.md](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/docs/MOA_COMMERCIAL_QUALITY_GUIDELINES.md)  
> **뷰포트 SSOT:** [`src/shared/styles/density.ts`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/styles/density.ts) `VIEWPORT_BREAKPOINTS`

---

## 1. UI 4대 필수 상태 보장 규칙 (The 4-State UI Contract)

모든 뷰(목록, 상세, 대시보드 위젯, 모달)는 아래 4대 상태를 완전하게 구현해야 한다:

1. **Loading State**: 레이아웃 흔들림(CLS)을 방지하는 **Skeleton UI** 제공 (`return null`·빈 화면 금지).
   - 목록/표의 가시 텍스트 `"불러오는 중..."`, `"로딩 중..."` 퇴출. **[`PageListSkeleton`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/Skeleton.tsx)** / `ListLoadingSkeleton` / `StandardListView.isLoading` 사용.
   - 레거시는 `LEGACY_TEXT_LOADING_BASELINE`에서 제거하며 이주한다.
2. **Empty State**: 단순 무미건조한 텍스트("내역 없음") 표시 금지. 신규 사용자가 즉시 행동을 취할 수 있는 **Actionable CTA**(예: "첫 회원 등록하기", "시간표 생성하기")와 가이드 안내 필수 제공.
3. **Error State**: 사용자 친화적 메시지와 함께 앱 크래시 없이 복구 가능한 **[다시 시도(Retry)]** 액션 제공.
4. **Data State**: 대량 데이터 정렬, 검색 하이라이트 및 페이징/가상화 지원.

---

## 2. 상용 신뢰성 및 가짜 기능 침묵 방지 (Honest UX & Trust Invariants)

1. **프로덕션 데모 우회(Silent Mock Bypass) 영구 금지**:
   - `NODE_ENV === 'production'` 환경에서 실제 백엔드 연동 없이 로컬 스토리지에만 저장하고 '완료'로 속이는 우회 코드를 일절 허용하지 않는다.
2. **외부 연동 정직성 명시**:
   - 카카오 알림톡/SMS, PG 결제, 국세청 현금영수증 등 실제 외부 API가 연결되지 않은 기능은 UI에 **「로컬 기록 전용」** 또는 **「외부 발송 준비 중」** 배지를 명시한다.
3. **정직한 완료 피드백 문구**:
   - 알림톡/문자 미연동 시 "전송 완료"가 아니라 "내부 기록이 저장되었습니다 (외부 문자 미발송)"로 정직하게 안내한다.

---

## 3. 작업 안전성 및 이중 실행 방지 (Action Safety & Idempotency)

1. **이중 제출 락 (Double-Submit Lock)**:
   - 모든 CUD(생성/수정/삭제), 결제 승인, 출결 체크 버튼은 **클릭 즉시 `disabled` 처리 및 로딩 스피너**를 띄워 중복 요청을 원천 차단한다.
2. **파괴적 작업 이중 확인 (Destructive Confirmation)**:
   - 데이터 삭제, 퇴원 처리, 환불/취소, 권한 회수 등 되돌릴 수 없는 작업은 브라우저 기본 `alert/confirm` 대신 **[`useConfirmDialog`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/feedback/useConfirmDialog.ts)** / `openConfirmDialog` + **[`ConfirmDialog`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ConfirmDialog.tsx)** 를 사용한다.
3. **멱등성(Idempotency) 보장**:
   - 네트워크 재전송 시 중복 결제, 중복 출결, 중복 차감이 발생하지 않도록 멱등 키 또는 원자적 RPC 트랜잭션을 적용한다.
4. **인라인 오버레이 금지 (`fixed inset-0`)**:
   - 화면에서 `fixed inset-0` 다이얼로그/시트를 직접 작성하지 않는다. **[`Modal`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/Modal.tsx)** / **[`FormModal`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/FormModal.tsx)** 만 사용한다.
   - `role="dialog"` 유무와 무관하게 `scripts/check-ui-consistency.mjs`가 차단한다. 레거시는 `LEGACY_OVERLAY_BASELINE`에서 제거하며 이주한다.
5. **Capability 목록 표준**:
   - 신규/이주 capability `*ListPage`는 **[`StandardListView`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/StandardListView.tsx)** + `PageHeader` + `FormModal` + `Button` + `StatusBadge` 조합을 기본으로 한다.
6. **Capability raw control 금지**:
   - `src/capabilities/**`에서 raw `<button>` / `<input>`을 신규 작성하지 않는다. **[`Button`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/Button.tsx)** · **[`Input`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/Input.tsx)** + `FormField`를 사용한다.
   - `type="hidden"|"checkbox"|"radio"` 입력만 예외. 레거시는 `LEGACY_RAW_BUTTON_BASELINE` / `LEGACY_RAW_INPUT_BASELINE`에서 제거하며 이주한다.
7. **StatusBadge SSOT**:
   - 로컬 `getStatusBadge` 헬퍼와 `px-2 py-0.5` + 파스텔 `bg-*-50/100` 인라인 상태 칩을 새로 만들지 않는다. **[`StatusBadge`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/StatusBadge.tsx)** (`status` tone 또는 `semantic`)만 사용한다.
   - 레거시 칩은 `LEGACY_STATUS_CHIP_BASELINE`에서 제거하며 이주한다.
8. **목록 로딩 Skeleton 의무**:
   - Refine/`useState` `isLoading` 분기에서 스피너+`"불러오는 중..."` 문장만 보여 주지 않는다. `PageListSkeleton` 또는 `StandardListView`의 내장 스켈레톤을 사용한다.
9. **Hub / Settings 셸 표준**:
   - **목록+상세** 허브(고객 명부·상담 등): **[`MasterDetailLayout`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/layout/MasterDetailLayout.tsx)** 의무. 커스텀 `lg:grid` 스플릿 금지.
   - **세그먼트 허브**(수납/보육/수업 탭): `PageHeader` 1개 + `SegmentedControl` + 자식 `embedded`. MasterDetail을 억지로 끼우지 않는다. 신규 세그먼트 허브는 `scripts/check-ui-consistency.mjs`의 `ALLOWED_TAB_SHELL_HUBS`에 등록한다.
   - **설정 바로가기 메뉴**: **[`SettingsNavTile`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/SettingsNavTile.tsx)** + `RESPONSIVE_GRIDS.settings` / `settingsTools`. ChevronRight 커스텀 타일 재작성 금지.

---

## 4. 모바일 네이티브 인체공학 (Mobile-First Ergonomics)

1. **최소 터치 타깃 44×44px**:
   - 모바일/태블릿 화면의 모든 조작 버튼/아이콘은 최소 44×44px의 터치 영역을 확보한다 (Apple HIG / WCAG 2.2 준수).
2. **Safe Area Inset 반영**:
   - iOS 노치, Dynamic Island, 하단 홈 바 영역 침범을 방지하기 위해 상하단 패딩(`pb-safe`, `pt-safe`, `env(safe-area-inset-*)`)을 필수로 적용한다.
3. **가상 키보드 가림 방지 (Keyboard Avoidance)**:
   - 모바일 폼 작성 시 가상 키보드가 입력 필드나 확인 버튼을 가리지 않도록 스크롤 및 뷰포트 마진을 확보한다.
4. **하드웨어 뒤로가기(Back Button) 우선순위**:
   - 모바일 뒤로가기 제스처/버튼 터치 시 앱이 꺼지지 않고 최상위 모달/드로어 닫힘 $\rightarrow$ 이전 화면 이동 순으로 처리한다.

---

## 5. 태블릿 프로덕션 레이아웃 표준 (Tablet Production Layout Standard)

현장 카운터·대기실·원장 태블릿(iPad Mini/Air 등)에서 **폰 셸과 데스크톱 콘텐츠가 섞여 일관성이 깨지는 것**을 막기 위해, 태블릿을 독립 뷰포트 티어로 정의한다.

### 5.1 뷰포트 티어 (SSOT)

| 티어 | 너비 | Tailwind | 훅 |
| :--- | :--- | :--- | :--- |
| **Phone** | `< 768px` | 기본 ~ `sm` | `useIsPhone()` |
| **Tablet** | `768px ≤ w < 1024px` | `md` 이상 ~ `lg` 미만 | `useIsTablet()` |
| **Desktop** | `≥ 1024px` | `lg` 이상 | `useIsDesktopLayout()` |

- 기준 상수: `VIEWPORT_BREAKPOINTS` (`mdMin: 768`, `lgMin: 1024`).
- 분류 헬퍼: `classifyViewportWidth(width)`.
- E2E 기준 뷰포트: **768×1024** (세로 태블릿). 가로 모드에서 너비 ≥1024이면 **Desktop** 티어를 적용한다.
- `useIsDesktop()`는 과거 호환용 **`md`(768+) 별칭**이다. 신규 코드는 `useIsMdUp` / `useIsTablet` / `useIsDesktopLayout`을 사용한다. “데스크톱 크롬” 판별에 `useIsDesktop()`(768)를 쓰지 않는다.

### 5.2 앱 크롬 (App Chrome) — Phone과 동일

`768 ≤ w < 1024`에서는 내비게이션·셸을 폰과 같게 유지한다.

1. **영구 사이드바 숨김**: 영구 좌측 사이드바는 `lg:`부터 표시 (`Layout` / `lg:flex`).
2. **모바일·태블릿 통합 메뉴 드로어**: 하단 고정 내비게이션 바 및 메뉴 탐색용 바텀시트를 두지 않고, 상단 헤더 햄버거 버튼 $\rightarrow$ 공통 좌측 `SideDrawer` + `ModuleSidebar`(상단 자주 쓰는 메뉴 공통 블록 포함)로 전 업종을 일원화한다.
3. **Master-Detail**: 스플릿 금지. **패널 전환(Panel Switch)**만 허용 (`MasterDetailLayout`의 `lg:` 분기 유지).
4. **모달**: 세로 태블릿은 중앙 모달 또는 드로어를 허용하되, 터치 닫기·44px·Safe Area를 준수한다.

### 5.3 콘텐츠 밀도 (Content Density) — Desktop에 가깝게

같은 구간에서 **본문 레이아웃**은 `md` 그리드·테이블을 사용한다 (1열 폰 스택에 고정 금지).

1. **카드/타일**: `RESPONSIVE_GRIDS.cards` · `settings` · `form2Col` (`md:grid-cols-2` 등).
2. **지표**: `RESPONSIVE_GRIDS.metrics` (`md:grid-cols-4`).
3. **목록**: `StandardListView` / `ResponsiveTable`의 **테이블 전환(`md:`)** 허용. 가로 스크롤이 생기면 카드 폴백 또는 sticky 첫 열을 검토한다.
4. **컨테이너**: 페이지 루트는 `DESKTOP_CONTAINERS.*`로 최대 너비를 제한한다. 태블릿에서 `w-full` 거대 버튼 스트레치를 금지한다.
5. **터치**: 태블릿도 **최소 44×44px** (`UI_SIZES.md`). 호버 전용 조작만으로 핵심 기능을 완성하지 않는다.

### 5.4 현장 태블릿·키오스크

1. 로비 출결·서명·방명록 등 **전용 전체화면 라우트**는 일반 셸(하단 독)과 분리해도 된다.
2. 그래도 터치 44px, Safe Area, 4-State UI, 오프라인 큐 규칙은 동일하게 적용한다.
3. 공용 패드에서는 「로그인 상태 유지」 해제를 권장하는 UX를 유지한다.

### 5.5 금지 사항

1. 태블릿에서만 임의 브레이크포인트(예: `900px`)를 하드코딩하는 행위 — `VIEWPORT_BREAKPOINTS` / Tailwind `md`·`lg`만 사용.
2. `useIsDesktop()`(768+)로 사이드바·스플릿·드래그 그리드 등 **데스크톱 크롬**을 켜는 행위 — `useIsDesktopLayout()`(1024+) 사용.
3. 태블릿을 “작은 데스크톱”으로 보고 영구 사이드바+스플릿을 강제하는 행위.
4. 태블릿을 “큰 폰”으로만 보고 `md` 2열·테이블을 막는 행위.

### 5.6 페이지 헤더 단일화 (PageHeader SSOT)

1. **앱 크롬**: 전역 `Header`는 `App.tsx`에서 1회만 마운트. `ModuleAppShell`은 `omitHeader`로 중복 방지.
2. **화면 제목**: 라우트/허브당 `PageHeader` **1개**. 허브가 세그먼트를 가질 때 자식 뷰는 `embedded`로 제목바를 숨기고 액션 툴바만 남긴다 (`FinanceHubView` 패턴).
3. **ConfirmDialog 호스트**: `App.tsx`에만 마운트. `Layout` 등에서 이중 마운트 금지.
4. **Master-Detail 우측 패널**: 목록의 `PageHeader`와 겹치지 않도록 상세는 섹션 타이틀(h2)만 사용.

---

## 6. 데스크톱 프로덕션 레이아웃 표준 (Desktop Production Layout Standard)

모바일 1열 스택 UI가 데스크톱 와이드 모니터(1400px~1920px)에서 좌우로 기형적으로 늘어나는 현상을 방지하기 위해 다음 4대 표준을 의무 적용한다:

1. **컨테이너 최대 너비 위계 준수 (`DESKTOP_CONTAINERS`)**:
   - 화면 성격에 맞추어 `src/shared/styles/density.ts`의 표준 컨테이너 토큰을 필수로 지정한다:
     - `DESKTOP_CONTAINERS.form` (`max-w-2xl mx-auto w-full`): 단일 폼, 계정/비밀번호 변경, 단순 설정 상세
     - `DESKTOP_CONTAINERS.content` (`max-w-4xl mx-auto w-full`): 설정 허브, 법정 서식, 단일 리포트, 점검 체크리스트
     - `DESKTOP_CONTAINERS.dashboard` (`max-w-6xl mx-auto w-full`): 대시보드, 지표 관제 위젯, 통계 차트 (3~4열 그리드)
     - `DESKTOP_CONTAINERS.wide` (`max-w-7xl mx-auto w-full`): POS 판매대, 학생/고객 대형 명부, 마스터-디테일 스플릿 뷰
2. **Master-Detail 2패널 스플릿 뷰 의무화 (`MasterDetailLayout`)**:
   - 고객 허브, 상담 내역, 진도 일지 등 목록과 상세가 결합된 화면은 **Phone·Tablet**에서는 화면 전환(Panel Switch)을 유지하되, **Desktop(≥1024px)에서는 반드시 좌측 목록(35~40%) + 우측 상세(60~65%) 2패널 분할 뷰**를 적용한다.
   - 세그먼트(탭)만 전환하는 허브(`FinanceHubView`, `DaycareCareHubView`, `BookingCustomerHubView` 등)는 MasterDetail 대상이 아니다.
3. **반응형 카드 그리드 의무화 (`RESPONSIVE_GRIDS`)**:
   - 카드 목록이나 지표 요약은 Phone 1열에 머물지 않고 Tablet(`md`)·Desktop 브레이크포인트에 따라 확장한다:
     - 일반 카드: `RESPONSIVE_GRIDS.cards` (`grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4`)
     - 지표 요약: `RESPONSIVE_GRIDS.metrics` (`grid-cols-2 md:grid-cols-4 gap-3`)
     - 설정 타일: `RESPONSIVE_GRIDS.settings` (`grid-cols-1 md:grid-cols-2 gap-3.5`)
     - 도구 바로가기: `RESPONSIVE_GRIDS.settingsTools` (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3`) + `SettingsNavTile`
4. **전체 너비 버튼(Full-width Button) 스트레치 금지**:
   - 설정 메뉴나 조작 버튼이 화면 전체 폭(`w-full min-h-[64px]`)으로 거대하게 늘어나는 것을 금지하며, Tablet·Desktop에서는 `SettingsNavTile` 그리드 또는 고정폭 버튼 컨테이너를 적용한다.
5. **설정 바로가기 타일 SSOT (`SettingsNavTile`)**:
   - 설정 허브·도구 메뉴의 네비게이션 칸은 `SettingsNavTile`만 사용한다. `ChevronRight` + 커스텀 `min-h-[64px]` 버튼을 화면마다 새로 만들지 않는다.

---

## 7. 회복 탄력적 에러 핸들링 및 가시성 (Resilient Observability)

1. **기술 용어 숨김 및 한국어 번역 필수**:
   - Supabase RLS 오류(`42501`, `row-level security`), DB 제약조건명, 영문 시스템 에러를 사용자에게 그대로 노출하지 않고 반드시 **[`userFacingErrorMessage`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/errors/userFacingError.ts)**를 거쳐 친절한 한국어 해결 가이드로 변환한다.
2. **위젯 단위 에러 격리 (Fault Isolation)**:
   - 대시보드나 복합 페이지의 특정 위젯에 에러가 발생해도 전체 화면이 흰 화면으로 죽지 않도록 **[`PluginErrorBoundary`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/PluginErrorBoundary.tsx)**로 위젯을 격리한다.
3. **배포 후 청크 오류 자동 복구**:
   - 새 버전 배포 직후 캐시 불일치(`Failed to fetch dynamically imported module`) 감지 시 안전하게 1회 자동 재로딩(`vitePreloadErrorRecovery`)하여 세션을 복원한다.

---

## 8. 대규모 데이터 성능 및 개인정보 보호 (Performance & Compliance)

1. **대량 목록 가상화(Virtualization)**:
   - 원생 목록, 출결 로그 등 100건 이상 데이터 목록은 `@tanstack/react-virtual` 가상 스크롤 또는 서버 페이징을 적용한다.
2. **개인식별정보(PII) 마스킹**:
   - 전체 목록 화면에서 전화번호(`010-****-1234`) 등 민감 개인정보는 기본 마스킹 처리하고 권한이 있는 경우에만 상세 보기로 노출한다.
3. **클라이언트 미디어 리사이징**:
   - 사진, 서명, 영수증 파일 업로드 시 모바일 원본을 그대로 올리지 않고 클라이언트 단에서 사전 압축 및 리사이징(최대 1~2MB 이내) 후 전송한다.

---

## 9. 다역할(Multi-Role) 권한 및 테넌트 전환 보안 (Identity & Role Switching)

1. **활성 멤버십 권한 검증 (Active Role Guard)**:
   - 사용자가 여러 사업장에서 다른 역할(예: A학원 원장, B학원 학부모)을 가질 수 있으므로, 단순 `user.role` 체크를 금지하고 반드시 현재 활성 테넌트의 권한(`canAccess` / `RoleGate`)을 기반으로 UI와 기능을 제어한다.
2. **테넌트 전환 시 캐시 원자적 Flush**:
   - 상단 사업장 선택기에서 다른 사업장으로 스위칭할 때, 이전 사업장의 TanStack Query 캐시와 내부 상태 메모리를 즉각 초기화하여 타 사업장의 원생/매출 데이터 잔류를 원천 차단한다.

---

## 10. 오프라인 우선 큐 및 현장 네트워크 복원력 (Offline-First Resilience)

1. **현장 필수 기능의 오프라인 큐화**:
   - 로비 키오스크 출결 체크, 셔틀버스 승하차 확인 등 순간적인 통신 두절이 잦은 현장 기능은 [`attendanceOfflineQueue`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/capabilities/attendance/offline/attendanceOfflineQueue.test.ts) 패턴을 적용한다.
2. **로컬 선저장 및 백그라운드 자동 동기화**:
   - 네트워크 단절 시에도 조작을 실패시키지 않고 로컬에 타임스탬프와 함께 선저장한 뒤, 네트워크 재연결 시 백그라운드에서 순차 전송(Auto-sync)하고 동기화 완료 토스트를 제공한다.

---

## 11. 마찰 없는 사용성 보장 규칙 (Frictionless UX Invariants)

실제 사용자가 매일 운영하며 겪는 조작 피로도와 마찰(Friction)을 원천 차단하기 위해 아래 5대 규칙을 의무 적용한다.

1. **미저장 변경사항 보호 (Unsaved Changes Guard)**:
   - 입력 필드에 작성된 내용이 있는 모달/드로어는 바깥 배경(Backdrop) 터치 시 즉시 닫히지 않고, 실수로 인한 데이터 유실을 방지하는 확인 모달("작성 중인 내용이 있습니다. 닫으시겠습니까?")을 띄워야 한다.
2. **필터/검색 변경 시 1페이지 자동 리셋 (Page Reset on Filter)**:
   - 검색어 입력, 날짜 변경, 상태 필터 클릭 등 조회 조건이 바뀔 때는 반드시 현재 페이지를 1페이지로 자동 초기화(`page = 1`)하여, 이전 높은 페이지 번호로 인해 "데이터 없음"이 노출되는 결함을 방지한다. 실시간 검색창은 300ms 디바운스(Debounce)를 의무화한다.
3. **모바일 인체공학적 입력 제어 (Mobile Input Ergonomics)**:
   - 금액, 수량, 전화번호, 인증번호 입력 필드는 모바일 가상 키보드가 숫자 패드로 즉각 반응하도록 `inputMode="numeric"` 또는 `inputMode="tel"`을 지정한다.
   - iOS Safari에서 인풋 터치 시 화면이 자동 확대(Zoom-in)되는 왜곡을 방지하기 위해 모바일 폼 인풋 글자 크기는 최소 16px(`text-base`) 이상을 유지한다.
4. **방금 조작한 데이터 즉시 식별 (Locate Just-Modified Data)**:
   - 신규 생성 데이터는 목록 최상단에 우선 배치하고, 수정 완료된 행(Row)은 약 2초간 부드러운 하이라이트 배경색(`bg-indigo-50/70 transition-colors duration-1000`)을 부여하여 작업 위치를 시각적으로 즉각 인지시킨다.
5. **화면 스크롤 락 위생 (Scroll Lock Hygiene)**:
   - 모달이나 사이드 드로어 오픈 시 바디 스크롤을 막는 컴포넌트는 컴포넌트 닫힘 및 언마운트 시(`useEffect` cleanup) 반드시 `document.body` 스크롤을 원상 복구(`overflow: auto`)하여 화면이 먹통이 되는 결함을 차단한다.

---

## 12. 표준 데이터 뷰 자동 바인딩 규격 (The Auto-Wired DataView Contract)

목록(List) 화면 개발 시 날것의 `<table>` 태그나 분절된 UI를 수동 조립하는 것을 금지하며, 공통 컨테이너인 [`StandardListView`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/StandardListView.tsx)를 통해 아래 6대 기본 운영 기능을 **선언적(Auto-wired)**으로 세팅한다:

1. **스마트 자동 페이지네이션 (Smart Pagination)**:
   - 15/30/50개 보기 조절, 페이지 이동, 총 건수 카운트를 기본 제공하며, 데이터가 15건 미만일 때는 페이지네이션 바를 알아서 숨긴다(Smart Auto-Hide).
2. **디바운스 실시간 검색 및 1페이지 리셋 (Auto-Debounced Search)**:
   - `searchable` 설정 시 300ms 디바운스 검색창과 'X' 원클릭 지우기 버튼이 자동 배치되며, 검색 시 현재 페이지가 자동으로 1페이지로 리셋된다.
3. **4-State 자동 폴백 (Auto 4-State Rendering)**:
   - `isLoading` 시 스켈레톤, 데이터 0건 시 Actionable CTA를 가진 `EmptyStateHero`, 에러 발생 시 `userFacingErrorMessage` 기반의 재시도 UI를 자동 렌더링한다.
4. **반응형 목록 자동 지원 (Phone Card / Tablet+ Table)**:
   - Phone(`<768`)에서는 터치 친화적 카드, Tablet·Desktop(`md`+)에서는 반응형 테이블로 자동 전환된다.
5. **원클릭 데이터 내보내기 (Auto Data Export)**:
   - `exportable` 설정 시 상단 [CSV/엑셀 다운로드] 버튼이 자동 배치되어 현재 필터링된 데이터셋을 안전하게 다운로드한다.
6. **컬럼 정렬 인터랙션 (Auto Sorting Header)**:
   - 정렬 가능한 컬럼은 헤더 클릭 시 오름차순/내림차순 토글과 활성 화살표가 자동 표기된다.

---

## 13. 대량 작업(Bulk Operations) 안전성 및 리포트 규격 (Bulk Action Safety Contract)

다수의 대상을 한 번에 처리하는 일괄 작업 시 조작 실수와 침묵의 실패를 방지한다.

1. **영향도 사전 명시 (Impact Scope Confirmation)**:
   - 5건 이상 일괄 처리(일괄 출결, 일괄 청구, 일괄 삭제) 시 [`BulkActionToolbar`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/BulkActionToolbar.tsx) 및 `ConfirmDialog`에 작업 대상 건수("총 38명에게 청구서가 발행됩니다")를 명확히 고지한다.
2. **부분 성공/실패 투명 리포트 (Transparent Execution Report)**:
   - 다건 비동기 작업 후 단순 완료 토스트 대신 **"총 38건 중 36건 성공, 2건 실패 [실패 명단 보기]"** 형태의 결과를 명확히 제공하여, 운영자가 실패 대상을 즉각 인지하고 재처리할 수 있도록 지원한다.

---

## 14. 폼 유효성 검사 및 첫 에러 필드 자동 포커스 규격 (Form Validation & Focus Contract)

긴 입력 폼 작성 시 저장 버튼 클릭 후 화면이 멈춰있는 오해를 방지한다.

1. **첫 번째 오류 필드로 자동 이동 (Scroll-to-first-error)**:
   - 폼 검증(Validation) 실패 시 즉시 가장 첫 번째 오류 입력 필드로 부드럽게 화면을 자동 스크롤(`scrollIntoView({ behavior: 'smooth', block: 'center' })`)하고 해당 인풋에 포커스를 자동 지정한다.
2. **필수 입력 항목 시각적 명시**:
   - 모든 필수 입력 필드는 레이블 옆에 붉은색 별표(`<span className="text-rose-500">*</span>`)를 의무적으로 표시한다.

---

## 15. 일관성 보장을 위한 표준 구현 레시피 (Canonical Code Recipes)

Moa-v2의 전 화면에서 일관된 UX와 안정성을 담보하기 위해 아래 5대 표준 패턴을 의무 적용한다.

### 1) 에러 피드백 표준: `showToast.error(err, fallback)`
원시 `err.message`를 사용자에게 직접 보여주지 않고, 자동으로 한국어 친절 가이드로 정제하는 `showToast.error`를 사용한다.

```tsx
// ❌ 금지: 영문 DB 에러, RLS 42501 등이 그대로 팝업됨
catch (err: any) {
  showToast(err.message, 'error');
}

// ⭕ 표준: userFacingErrorMessage 자동 적용
catch (err) {
  showToast.error(err, '저장 처리에 실패했습니다.');
}
```

### 2) 금액/수치 렌더링 표준: `<Money />` 컴포넌트
금액 표기는 화면마다 서식이 달라지지 않도록 [`Money`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/components/ui/Money.tsx) 컴포넌트로 통일하며, 고정폭 숫자(`tabular-nums font-mono`)를 자동 보장한다.

```tsx
// ❌ 지양: 화면마다 ₩ / 원 표기 및 폰트 폭 불일치
<span>₩{val.toLocaleString()}</span>

// ⭕ 표준: 고정폭 + 시맨틱 서식 보장
import { Money } from '@/shared/components/ui';

<Money amount={invoice.totalAmount} format="won" /> // '150,000원'
<Money amount={balance} format="krw" showPositiveSign /> // '+₩50,000'
```

### 3) 모달/드로어 키보드 조작 표준: `useEscapeKey(onClose)`
수동 `addEventListener('keydown')` 작성을 금지하고 선언적 훅 [`useEscapeKey`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/hooks/useMoaHotkeys.ts)로 일원화한다.

```tsx
// ❌ 금지: 수동 이벤트 리스너 (누수 및 모바일 편차)
useEffect(() => {
  const handler = (e) => { if (e.key === 'Escape') onClose(); };
  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}, []);

// ⭕ 표준: 선언적 단일화
import { useEscapeKey } from '@/shared/hooks/useMoaHotkeys';

useEscapeKey(onClose, isOpen);
```

### 4) CUD 이중 제출 락 표준: `disabled={isSubmitting}`
데이터를 변경(생성/수정/삭제/결제)하는 모든 버튼은 로딩 중 클릭 즉시 비활성화하고 스피너를 표시한다.

```tsx
// ⭕ 표준: 이중 제출 방지 락
<Button
  onClick={handleSubmit}
  disabled={isSubmitting}
  className="min-h-[44px]"
>
  {isSubmitting ? (
    <>
      <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
      저장 중...
    </>
  ) : (
    '등록 완료'
  )}
</Button>
```

### 5) 파괴적 확인 표준: `useConfirmDialog` / `openConfirmDialog`
브라우저 `window.confirm` / `alert` 금지. Promise 기반 [`useConfirmDialog`](file:///c:/Users/USER/OneDrive/문서/GitHub/Moa-v2/src/shared/feedback/useConfirmDialog.ts) 또는 `openConfirmDialog`만 사용한다.

```tsx
import { useConfirmDialog } from '@/shared/feedback/useConfirmDialog';

const confirm = useConfirmDialog();
const ok = await confirm({
  title: '삭제 확인',
  message: '이 항목을 삭제할까요? 복구할 수 없습니다.',
  isDestructive: true,
});
if (!ok) return;
```

### 6) 가드 연계
`scripts/check-ui-consistency.mjs` (`npm run check:ui`)가 다음을 차단한다.
- 인라인 `fixed inset-0` 오버레이 → `Modal` / `FormModal` (`LEGACY_OVERLAY_BASELINE`)
- raw `<table>` → `StandardListView` / `StandardDataTable` (`LEGACY_TABLE_BASELINE`)
- capability raw `<button>` / `<input>` → `Button` / `Input` (`LEGACY_RAW_*_BASELINE`)
- 로컬 `getStatusBadge` / 파스텔 칩 → `StatusBadge` (`LEGACY_STATUS_CHIP_BASELINE`)
- 가시 텍스트 로딩 → `PageListSkeleton` (`LEGACY_TEXT_LOADING_BASELINE`)
- raw 금액 표기 → `Money` (`LEGACY_RAW_MONEY_BASELINE`)
- `showToast(err.message, 'error')` → `showToast.error` (`LEGACY_RAW_TOAST_ERROR_BASELINE`)
- `window.confirm` / `window.alert` → `useConfirmDialog`
- 설정 커스텀 타일 → `SettingsNavTile` (`LEGACY_SETTINGS_TILE_BASELINE`)
- 미선언 Hub 셸 → `MasterDetailLayout` 또는 `ALLOWED_TAB_SHELL_HUBS`
- capability `*ListPage` without `StandardListView` → `StandardListView` (`LEGACY_LISTPAGE_BASELINE`)

증분 게이트(`npm run check:quick` / `check:staged`)도 변경 파일에 대해 동일 UI 규칙을 교차 검증한다.

### 7) 재발방지 (LEGACY baseline 규율)
1. **팽창 금지**: 신규 안티패턴을 `LEGACY_*_BASELINE`에 추가해 검사를 우회하지 않는다. 코드를 표준 프리미티브로 고친다.
2. **축소만 허용**: 이주가 끝나면 Set에서 경로를 제거하고, 반드시 `UI_LEGACY_BASELINE_CAPS`의 해당 상한도 `size`와 같게 낮춘다.
3. **CAP 동기화**: `size !== cap`이면 `check-ui-consistency`가 실패한다 (`size > cap` = 우회 시도, `size < cap` = CAP 미갱신).
4. **일상 검증**: UI 작업 중 `npm run check:ui` 또는 `npm run check:quick`. baseline 축소 반영 시 `npm run check:ui:prune` → `npm run check:ui` 순서로 확인한다. PR/`check:all` 전 전체 통과 필수.

