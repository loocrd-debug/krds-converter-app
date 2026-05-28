'use strict';
// ─────────────────────────────────────────────────────────────
//  KRDS Figma 파일 파싱 데이터
//  파일: KRDS_v1.0.0 (Community) / tCmxBt2C19awVLNdgmUsni
//  파싱: 65개 페이지, 버튼 전체 스펙, 색상 토큰 직접 추출
// ─────────────────────────────────────────────────────────────

// 피그마에서 직접 파싱한 버튼 컴포넌트 스펙
const BUTTON_SPEC = {
  types:  ['primary','secondary','tertiary'],
  states: ['default','hover','pressed','disabled'],
  sizes: {
    xlarge: { paddingH:24, radius:8,  fontSize:18 },
    large:  { paddingH:20, radius:8,  fontSize:16 },
    medium: { paddingH:16, radius:6,  fontSize:14 },
    small:  { paddingH:12, radius:6,  fontSize:13 },
    xsmall: { paddingH:10, radius:4,  fontSize:12 },
  },
  colors: {
    primary:   { default:'#256ef4', hover:'#0b50d0', pressed:'#083891', disabled:'#cdd1d5' },
    secondary: { default:'#ecf2fe', hover:'#d8e5fd', pressed:'#b1cefb', disabled:'#cdd1d5' },
    tertiary:  { default:'#ffffff', hover:'#f4f5f6', pressed:'#e6e8ea', disabled:'#cdd1d5' },
  },
};

// 피그마 색상 노드에서 직접 추출한 색상 팔레트
const COLOR_TOKENS = {
  // Primary
  'primary-default':   '#256ef4',
  'primary-hover':     '#0b50d0',
  'primary-pressed':   '#083891',
  'primary-bg':        '#ecf2fe',
  'primary-bg-hover':  '#d8e5fd',
  // 배경
  'bg-white':          '#ffffff',
  'bg-gray':           '#f4f5f6',
  'bg-navy':           '#223a58',
  'bg-navy-mid':       '#39506c',
  'bg-navy-light':     '#61758f',
  // 텍스트
  'text-primary':      '#131416',
  'text-secondary':    '#1e2124',
  'text-tertiary':     '#6d7882',
  'text-disabled':     '#b1b8be',
  // 보더/구분선
  'border-default':    '#e5ecf9',
  'border-input':      '#cdd1d5',
  'border-divider':    '#61758f',
  // 시멘틱
  'danger':            '#e4032e',
  'gov-blue':          '#003863',
};

// 피그마 65개 페이지 → KRDS HTML 클래스 완전 매핑
const COMPONENT_MAP = {
  // 아이덴티티
  'Masthead':          { id:'krds-masthead',      cls:null,                  npm:'masthead' },
  'Identifier':        { id:'krds-identifier',    cls:null,                  npm:'identifier' },
  'Header':            { id:'krds-header',         cls:null,                  npm:'header' },
  'Footer':            { id:'krds-footer',         cls:null,                  npm:'footer' },
  // 탐색
  'Skip link':         { id:'krds-skip-link',      cls:null,                  npm:'skip_link' },
  'Main menu':         { id:null,                  cls:'krds-main-menu',      npm:'main_menu_pc' },
  'Breadcrumb':        { id:null,                  cls:'krds-breadcrumb-wrap',npm:'breadcrumb' },
  'Side navigation':   { id:null,                  cls:'krds-side-navigation',npm:'side_navigation' },
  'In-page navigation':{ id:null,                  cls:'krds-in-page-nav',    npm:'in_page_navigation' },
  'Pagination':        { id:null,                  cls:'krds-pagination',     npm:'pagination' },
  'Tab bars':          { id:null,                  cls:'krds-tab-bar',        npm:'tab' },
  // 레이아웃·표현
  'Structured list':   { id:null,                  cls:'krds-structured-list',npm:'structured_list' },
  'Critical alerts':   { id:null,                  cls:'krds-critical-alerts',npm:'critical_alerts' },
  'Calendar':          { id:null,                  cls:'krds-calendar',       npm:'calendar' },
  'Disclosure':        { id:null,                  cls:'krds-disclosure',     npm:'disclosure' },
  'Modal':             { id:null,                  cls:'krds-modal',          npm:'modal' },
  'Badge':             { id:null,                  cls:'krds-badge',          npm:'badge' },
  'Accordion':         { id:null,                  cls:'krds-accordion',      npm:'accordion' },
  'Carousel':          { id:null,                  cls:'krds-carousel',       npm:'carousel' },
  'Tab':               { id:null,                  cls:'krds-tab-wrap',       npm:'tab' },
  'Table':             { id:null,                  cls:'krds-table-wrap',     npm:'table' },
  'Text list':         { id:null,                  cls:'krds-text-list',      npm:'text_list' },
  // 액션
  'Link':              { id:null,                  cls:'krds-link',           npm:'link' },
  'Button':            { id:null,                  cls:'krds-btn',            npm:'button' },
  // 선택
  'Radio button':      { id:null,                  cls:'krds-form-check',     npm:'radio_button' },
  'Checkbox':          { id:null,                  cls:'krds-form-check',     npm:'checkbox' },
  'Select':            { id:null,                  cls:'krds-form-select',    npm:'select' },
  'Tag':               { id:null,                  cls:'krds-btn-tag',        npm:'tag' },
  'Toggle switch':     { id:null,                  cls:'krds-toggle',         npm:'toggle_switch' },
  // 피드백
  'Step indicator':    { id:null,                  cls:'krds-step-indicator', npm:'step_indicator' },
  'Spinner':           { id:null,                  cls:'krds-spinner',        npm:'spinner' },
  'Alert':             { id:null,                  cls:'krds-alert',          npm:'alert' },
  'Progress bar':      { id:null,                  cls:'krds-progress-bar',   npm:'progress_bar' },
  // 도움
  'Tooltip':           { id:null,                  cls:'krds-tooltip',        npm:'tooltip' },
  'Contextual help':   { id:null,                  cls:'krds-contextual-help',npm:'contextual_help' },
  // 입력
  'Date input':        { id:null,                  cls:'krds-date-input',     npm:'date_input' },
  'Textarea':          { id:null,                  cls:'krds-textarea',       npm:'textarea' },
  'Text input':        { id:null,                  cls:'krds-input',          npm:'text_input' },
  'File upload':       { id:null,                  cls:'krds-file-upload',    npm:'file_upload' },
  'Search':            { id:null,                  cls:'krds-search',         npm:'search' },
  // 기타
  'Bottom sheet':      { id:null,                  cls:'krds-bottom-sheet',   npm:'bottom_sheet' },
  'Chip':              { id:null,                  cls:'krds-chip',           npm:'chip' },
  'Infobox':           { id:null,                  cls:'krds-infobox',        npm:'infobox' },
  'Top button':        { id:null,                  cls:'krds-top-btn',        npm:'top_button' },
  'User feedback':     { id:null,                  cls:'krds-user-feedback',  npm:'user_feedback' },
};

// KRDS 준수 검사 규칙 — 피그마 컴포넌트 기반 강화 (22개 항목)
const CHECK_RULES = [
  // ── 필수 구조 ──
  { id:'skip',       cat:'필수구조', label:'건너뛰기 링크 (krds-skip-link)',
    check: h => h.includes('krds-skip-link') },
  { id:'masthead',   cat:'필수구조', label:'공식 배너 (krds-masthead)',
    check: h => h.includes('krds-masthead') || h.includes('대한민국 공식 전자정부') },
  { id:'footer',     cat:'필수구조', label:'푸터 (krds-footer)',
    check: h => h.includes('krds-footer') || /<footer/i.test(h) },
  { id:'identifier', cat:'권장구조', label:'운영기관 식별자 (krds-identifier)',
    check: h => h.includes('krds-identifier') },
  // ── 기술 규격 ──
  { id:'lang',       cat:'기술규격', label:'lang="ko" 속성',
    check: h => h.includes('lang="ko"') },
  { id:'charset',    cat:'기술규격', label:'charset UTF-8',
    check: h => /charset=.?utf-8/i.test(h) },
  { id:'viewport',   cat:'기술규격', label:'viewport meta 태그',
    check: h => h.includes('viewport') },
  { id:'font',       cat:'기술규격', label:'PretendardGOV 폰트',
    check: h => h.includes('Pretendard') },
  { id:'krds_css',   cat:'기술규격', label:'KRDS CSS 연동',
    check: h => h.includes('krds') && h.includes('.css') },
  // ── 컴포넌트 (피그마 실제 class명 기반) ──
  { id:'btn',        cat:'컴포넌트', label:'버튼 → krds-btn',
    check: h => !/<button/i.test(h) || h.includes('krds-btn') },
  { id:'input',      cat:'컴포넌트', label:'텍스트 입력 → krds-input',
    check: h => !/<input[^>]*type=.text/i.test(h) || h.includes('krds-input') },
  { id:'select',     cat:'컴포넌트', label:'셀렉트 → krds-form-select',
    check: h => !/<select/i.test(h) || h.includes('krds-form-select') || h.includes('krds-select') },
  { id:'checkbox',   cat:'컴포넌트', label:'체크박스 → krds-form-check',
    check: h => !/<input[^>]*type=.checkbox/i.test(h) || h.includes('krds-form-check') },
  { id:'radio',      cat:'컴포넌트', label:'라디오 → krds-form-check',
    check: h => !/<input[^>]*type=.radio/i.test(h) || h.includes('krds-form-check') },
  { id:'pagination', cat:'컴포넌트', label:'페이지네이션 → krds-pagination',
    check: h => !/(paging|pagination)/i.test(h) || h.includes('krds-pagination') },
  { id:'table',      cat:'컴포넌트', label:'테이블 → krds-table-wrap',
    check: h => !/<table/i.test(h) || h.includes('krds-table-wrap') },
  { id:'breadcrumb', cat:'컴포넌트', label:'브레드크럼 → krds-breadcrumb-wrap',
    check: h => !/breadcrumb/i.test(h) || h.includes('krds-breadcrumb-wrap') },
  // ── 접근성 (WCAG AA) ──
  { id:'h1',         cat:'접근성', label:'h1 태그 존재',
    check: h => /<h1[^>]*>/i.test(h) },
  { id:'alt',        cat:'접근성', label:'이미지 alt 속성',
    check: h => !/<img(?![^>]*alt=)[^>]*>/i.test(h) },
  { id:'label',      cat:'접근성', label:'폼 label 연결',
    check: h => h.includes('<label') },
  { id:'caption',    cat:'접근성', label:'테이블 caption',
    check: h => !/<table/i.test(h) || h.includes('<caption') },
  { id:'aria',       cat:'접근성', label:'ARIA 속성 (aria-* / role)',
    check: h => h.includes('aria-') || h.includes('role=') },
];

module.exports = { BUTTON_SPEC, COLOR_TOKENS, COMPONENT_MAP, CHECK_RULES };
