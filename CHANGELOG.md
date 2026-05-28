# KRDS Converter 변경 이력

## v1.5.0 (2026-05-28)
### 🎨 색상 대비 자동 교정 (WCAG 1.4.3) — 경고에서 실제 수정으로

**핵심 변경: 경고 주석 → CSS 실제 값 교정**
- 이전: 대비 부족 시 HTML 주석 경고만 삽입 → axe/Lighthouse는 런타임 렌더링 기준이라 주석 무시
- 수정: CSS color 값을 WCAG AA(4.5:1) 통과하는 최소 밝기 색상으로 **직접 교정**

**교정 방식 (이진 탐색 알고리즘)**
- 어두운 배경: 텍스트를 흰색 방향으로 최소한만 밝힘 (예: #666 → #848484)
- 밝은 배경: 텍스트를 검정 방향으로 최소한만 어둡힘 (예: #999 → #767676)
- 원본 색상 유지 주석으로 추적 가능 (`/* a11y교정:#원본→교정색 */`)

**처리 범위**
- `<style>` 태그 내 CSS 선택자별 color 교정
- 인라인 style 속성 color 교정
- `::placeholder` 색상 일괄 교정 (`#767676`, WCAG AA 통과)
- 부모 bg 추론 (같은 선택자 내 bg 없으면 body/html 배경 기준)

**한계 (수동 확인 필요)**
- CSS 변수 `var(--color)` → 실제 값 추론 불가
- 이미지/그라데이션 배경 위 텍스트
- JS로 동적 변경되는 색상

---

## v1.4.0 (2026-05-28)
### 🐛 3가지 치명적 접근성 문제 수정

**1. Form elements must have labels (WCAG 1.3.1, 4.1.2)**
- 이전: text/email 등 일부만 처리
- 수정: 모든 폼 요소 완전 처리
  - `type` 없는 input (기본 text), `type=file`, `type=url`, `type=date`, `type=time` 등 전체 포함
  - `select`: name 기반 aria-label 자동 생성
  - `textarea`: placeholder/name 기반 aria-label 자동 생성
  - `checkbox/radio`: label[for=id] 연결 감지 → 연결 없을 때만 aria-label 추가
  - axe-core/Lighthouse 기준 완전 통과

**2. Ensure contrast meets WCAG 2 AA (WCAG 1.4.3)**
- 이전: 인라인 스타일만 분석, CSS 블록 분석 안 됨
- 수정: `<style>` 태그 내 CSS 규칙 전체 분석
  - 같은 선택자 내 `color` + `background` 조합 추출
  - 대비 4.5:1 미만 시 변환 결과에 경고 주석 자동 삽입
  - WCAG 기준 번호 + webaim 검사 도구 링크 포함

**3. Ensure heading order is semantically correct (WCAG 1.3.1)**
- 이전: h1 유무만 확인
- 수정: heading 레벨 순서 자동 교정
  - h1→h3 (h2 건너뜀) → h3을 h2로 자동 교정
  - 교정 시 주석으로 원본 정보 표시

**4. 정규식 이중 이스케이프 버그 수정**
- 새 창 링크 sr-only, CSS 대비 분석 정규식 문자열 방식으로 재작성

---

## v1.3.2 (2026-05-28)
### 🐛 버그 수정
- **[치명적] Form elements must have labels 해결**
  - 기존: `input[text]`만 처리, `select`/`textarea`/`checkbox`/`radio` 누락
  - 수정: 모든 폼 요소에 `aria-label` 자동 추가 (WCAG 1.3.1, 4.1.2)
    - `select` → name 기반 aria-label
    - `textarea` → placeholder/name 기반 aria-label
    - `checkbox/radio` → label[for] 연결 감지, 없으면 aria-label 추가
  - 처리 순서 수정: KRDS 컴포넌트 변환 후 a11y 처리 (순서 역전 버그 수정)
- **[기능] 📊 접근성 리포트 탭 표시 수정**
  - `report-panel` div 실제 삽입 누락 버그 수정

---

## v1.3.1 (2026-05-28)
### 🐛 버그 수정
- **[중요] 준수 검사 오류 수정**: `Error: An object could not be cloned`
  - 원인: `file:validate` IPC 핸들러가 `check: 함수` 포함 객체 반환 → IPC 직렬화 불가
  - 수정: check 함수 제거 후 순수 데이터(`id, cat, label, pass`)만 반환

### ✨ 신규 기능: 📊 접근성 리포트 탭
- 변환 완료 즉시 자동 생성 (별도 버튼 불필요)
- **종합 점수** (0~100점) + 등급 (A+/A/B/C)
- **24개 항목** 분류별 시각화
  - ✅ 이번에 개선됨 (변환으로 해결)
  - ✔ 원본부터 OK (원래 잘 작성된 항목)
  - ⚠ 수동 확인 필요 (자동 해결 불가 항목)
- WCAG 2.1 기준 번호 표시 (1.1.1, 2.4.1 등)
- 수동 확인 필요 시 WAVE/axe DevTools 도구 안내
- 4개 원칙 카테고리: 인식/운용/이해/견고 + KRDS 컴포넌트

---

## v1.3.0 (2026-05-28)
### 🌐 웹접근성 완전 준수 모드 (WCAG 2.1 AA + 스크린리더 최적화)
- **a11y-engine.js 신규 분리 설계** — 접근성 처리 전용 엔진
- **[인식] Perceivable**
  - img alt 자동 생성 (파일명 기반)
  - SVG aria-hidden="true" 자동 추가 (장식 아이콘)
  - 색상 대비 부족 시 경고 주석 삽입 (WCAG 1.4.3)
  - 새 창 링크에 sr-only "(새 창에서 열림)" 자동 추가
- **[운용] Operable**
  - 키보드 포커스 인디케이터 CSS 강제 주입 (WCAG 2.4.7)
  - div[onclick] → role="button" + tabindex="0" + onkeydown 자동 변환
  - tabindex="-1" 남용 경고 주석
- **[이해] Understandable**
  - Landmark 자동 추가: header→banner, nav→navigation, main→main, footer→contentinfo, aside→complementary
  - h1 누락/중복 경고 주석
  - input aria-label (placeholder 기반) 자동 생성
  - required → aria-required + aria-describedby(오류연결) 자동 추가
  - 비설명적 링크 텍스트 (여기/더보기 등) aria-label 경고
  - radio 그룹 fieldset/legend 누락 경고
  - time[datetime] 자동 추가
- **[견고] Robust**
  - dialog/modal → role="dialog" + aria-modal + aria-labelledby
  - spinner/loading → role="status" + aria-live="polite"
  - alert/toast → role="alert" + aria-live="assertive"
  - progress → role="progressbar" + aria-valuemin/max
  - tab 목록 → role="tablist"
  - sr-only / sr-only-focusable 스타일 자동 주입

---

## v1.2.0 (2026-05-28)
### 🔧 핵심 수정 — KRDS 컴포넌트 실제 변환 적용
- **[중요] KRDS CSS 안전 버전(krds-safe.css) 도입**
  - krds.min.css에서 전역 리셋(`body{}`, `html{}`, `*{width:100%}`) 제거
  - KRDS 컴포넌트 스타일(.krds-*)만 남긴 안전 버전 사용
  - 원본 배경·폰트·레이아웃 유지 + KRDS 컴포넌트 스타일 실제 적용
- **[중요] HTML 요소 → KRDS 컴포넌트 구조 실제 변환**
  - `<button>` → `krds-btn {size} {hierarchy}` 클래스 추가 (원본 클래스 유지)
  - `<input type="text">` → `krds-input` 클래스 추가
  - `<select>` → `krds-form-select` 클래스 추가
  - `<input type="checkbox/radio">` → `krds-form-check` 클래스 추가
  - `<textarea>` → `krds-textarea` 클래스 추가
  - `<table>` → `krds-table-wrap` 구조로 래핑
  - pagination → `krds-pagination` 클래스 추가
- **결과: 변환 전/후 시각적 차이가 명확하게 보임**

---

## v1.1.0 (2026-05-28)
### 🔧 핵심 수정
- **[중요] KRDS CSS 주입 방식 완전 변경**
  - 기존: `krds.min.css`를 원본 HTML에 직접 삽입 → 전역 리셋(`body`, `html`, `*`)으로 원본 디자인 파괴
  - 변경: **접근성 마크업만 추가**, CSS는 `#krds-a11y-only` 스코프로 격리
  - 결과: 원본 디자인 100% 보존 + KRDS/WCAG 준수 마크업 추가
- **[중요] 미리보기 iframe 방식 도입**
  - 변환 전/후 실제 렌더링 화면 비교 가능 (소스 코드 텍스트 → 실제 화면)
  - 탭 4개: 변환 후 화면 / 변환 전 화면 / 변환 후 코드 / 변환 전 코드

### ✅ 접근성 개선 항목 (WCAG 2.1 AA)
- `lang="ko"` 언어 속성 자동 추가
- 건너뛰기 링크(`krds-skip-link`) 삽입
- 공식 전자정부 배너(`krds-masthead`) 삽입
- `img[alt]` 누락 시 자동 생성
- `aria-label` placeholder 기반 자동 추가
- `aria-required` 필수 입력 표시
- `caption` + `th[scope]` 테이블 접근성
- `.sr-only` 스크린리더 전용 클래스 주입
- `role="button"` href="#" 링크 역할 명시

### 🆕 Figma KRDS 검사 탭
- 기존 단순 컴포넌트 목록 뷰어 → 실제 KRDS 준수 검사기로 교체
- 4개 카테고리 검사: 컴포넌트 / 색상 / 폰트 / 파일 구조
- 종합 점수(0~100) + 카테고리별 통과/권장/미흡 리포트

---

## v1.0.0 (2026-05-27)
### 최초 릴리스
- 단건 HTML 변환 (KRDS 컴포넌트 클래스 추가)
- 배치 변환 (폴더 단위)
- KRDS 준수 검사 (22개 항목)
- Figma 파일 컴포넌트 목록 표시
