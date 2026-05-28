# BND KRDS Converter

> 일반 웹 화면을 **KRDS(대한민국 정부 디자인 시스템) 준수** + **WCAG 2.1 AA 웹접근성 완전 준수** 화면으로 자동 변환하는 Windows 데스크톱 앱

---

## 📥 설치 방법

### 간편 설치 (권장)
1. [Releases](../../releases) 페이지에서 `BND-KRDS-Converter-Setup-x.x.x.exe` 다운로드
2. 더블클릭하여 설치
3. 바탕화면 아이콘으로 실행

> **Node.js 설치 불필요** — 모든 실행 환경이 설치 파일에 포함되어 있습니다.

---

## 🚀 주요 기능

| 기능 | 설명 |
|---|---|
| **단건 변환** | HTML 파일을 KRDS + 접근성 기준으로 변환, 전/후 화면 비교 |
| **배치 변환** | 폴더 단위 일괄 변환 |
| **준수 검사** | 22개 항목 KRDS 기준 검사 |
| **Figma KRDS 검사** | Figma 파일 KRDS 준수율 점수 리포트 |
| **📊 접근성 리포트** | 변환 전/후 24개 항목 WCAG 기준 비교 점수 |

---

## ✅ 변환 처리 항목

### KRDS 컴포넌트
- 버튼 → `krds-btn` (primary/secondary/tertiary)
- 입력 필드 → `krds-input`
- 셀렉트 → `krds-form-select`
- 테이블 → `krds-table-wrap`
- 체크박스/라디오 → `krds-form-check`
- 페이지네이션 → `krds-pagination`

### 웹접근성 (WCAG 2.1 AA)
- `lang="ko"` 언어 속성
- 건너뛰기 링크 (2.4.1)
- 공식 전자정부 배너
- 이미지 대체 텍스트 자동 생성 (1.1.1)
- **모든 폼 요소 레이블** 자동 추가 (1.3.1, 4.1.2)
- **색상 대비 자동 교정** — 기준 미달 색상을 WCAG AA 통과값으로 교정 (1.4.3)
- Heading 순서 자동 교정 (1.3.1)
- Landmark 역할 자동 추가 (banner/main/nav/footer)
- ARIA 속성 (dialog, live-region, progressbar 등)
- 키보드 포커스 인디케이터 (2.4.7)
- 새 창 열림 안내 sr-only
- SVG aria-hidden

---

## 📋 버전 히스토리

| 버전 | 내용 |
|---|---|
| v1.5.0 | 색상 대비 자동 교정 (이진탐색 알고리즘) |
| v1.4.0 | Form 레이블 완전 처리, Heading 교정 |
| v1.3.2 | Form 레이블 치명적 버그 수정 |
| v1.3.0 | WCAG 2.1 AA 완전 준수 + 스크린리더 최적화 |
| v1.2.0 | KRDS CSS 안전버전 + 컴포넌트 실제 변환 |
| v1.1.0 | 원본 디자인 보존 + iframe 미리보기 |
| v1.0.0 | 최초 릴리스 |

---

## 🔧 개발자용 실행

```bash
# 의존성 설치
npm install

# 개발 모드 실행
npm start

# 배포 빌드 (Windows)
npm run build
```

---

## ⚠️ 유의사항

자동 변환으로 해결되지 않는 항목은 직접 확인이 필요합니다.
- CSS 변수(`var(--color)`) 기반 색상
- 이미지/그라데이션 배경 위 텍스트
- JS 동적 색상 변경

권장 추가 검사 도구: [WAVE](https://wave.webaim.org), [axe DevTools](https://www.deque.com/axe)

---

© 2026 loocrd-debug (loocrd@gmail.com). KRDS_v1.0.0 Figma 기반.
