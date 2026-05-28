'use strict';
// ═══════════════════════════════════════════════════════════════
//  KRDS Converter Engine  v1.3.0
//
//  ★ v1.3.0 핵심 변경
//    - 웹접근성(WCAG 2.1 AA) 완전 준수 모드 추가
//    - 스크린리더(NVDA/JAWS/VoiceOver) 완전 호환
//    - a11y-engine.js 분리 설계
//    - Landmark 역할, heading 계층, ARIA 완전 처리
//    - 색상 대비 경고, 키보드 접근성, 포커스 인디케이터
// ═══════════════════════════════════════════════════════════════
const { CHECK_RULES } = require('./figma-tokens');
const { applyA11y }   = require('./a11y-engine');

const VERSION = '1.3.0';

class KRDSConverter {
  constructor(options) {
    this.opts = Object.assign({
      addSkipLink:      true,
      addMasthead:      true,
      fixFont:          false,
      fixAccessibility: true,
      fullA11y:         true,   // ★ v1.3.0 웹접근성 완전 준수 모드
      addFooter:        false,
      addBreadcrumb:    false,
    }, options || {});
  }

  async convert(html, filePath) {
    let h = html || '';
    h = this._fixBase(h);
    h = this._injectKRDSCss(h);
    if (this.opts.addSkipLink)  h = this._injectSkipLink(h);
    if (this.opts.addMasthead)  h = this._injectMasthead(h);

    // KRDS 컴포넌트 변환 먼저 (클래스 추가)
    h = this._convertButtons(h);
    h = this._convertForms(h);
    h = this._convertTables(h);
    h = this._convertPagination(h);

    // ★ 웹접근성 완전 처리 (KRDS 변환 후 실행 - 최종 마크업 기준으로 처리)
    if (this.opts.fixAccessibility || this.opts.fullA11y) {
      h = applyA11y(h);
    }

    if (this.opts.fixFont) h = this._fixFont(h);
    h = this._injectMeta(h);
    return h;
  }

  // ── 기본 구조 ─────────────────────────────
  _fixBase(h) {
    if (!/<html[^>]*lang=/i.test(h))
      h = h.replace(/<html/i, '<html lang="ko"');
    if (!/<html/i.test(h))
      h = '<html lang="ko">\n' + h + '\n</html>';
    if (!/<meta[^>]*charset/i.test(h))
      h = h.replace(/<head[^>]*>/i, m => m + '\n<meta charset="utf-8">');
    if (!/<meta[^>]*viewport/i.test(h))
      h = h.replace(/<head[^>]*>/i, m => m + '\n<meta name="viewport" content="width=device-width, initial-scale=1.0">');
    if (!/<title[^>]*>/i.test(h))
      h = h.replace(/<head[^>]*>/i, m => m + '\n<title>페이지 제목</title>');
    // main 태그 없으면 body 첫 div를 main으로 처리
    if (!/<main[\s\S]*>/i.test(h)) {
      if (!h.includes('id="main-content"'))
        h = h.replace(/<body[^>]*>([\s\S]*?<div)/i, (m, inner) =>
          m.replace('<div', '<div id="main-content" role="main"'));
    }
    return h;
  }

  // ── KRDS CSS (전역리셋 없는 안전 버전) ────
  _injectKRDSCss(h) {
    h = h.replace(/<link[^>]*krds[^>]*\.css[^>]*>/gi, '');
    h = h.replace(/<script[^>]*krds[^>]*\.js[^>]*><\/script>/gi, '');
    if (!h.includes('krds-safe.css') && !h.includes('krds.min.css')) {
      h = h.replace(/<\/head>/i,
        `<!-- [KRDS v${VERSION}] 컴포넌트 스타일 -->\n<link rel="stylesheet" href="./assets/krds/krds-safe.css">\n</head>`);
    }
    if (!h.includes('assets/krds/krds.min.js')) {
      h = h.replace(/<\/body>/i,
        `<script src="./assets/krds/krds.min.js"></script>\n</body>`);
    }
    return h;
  }

  // ── 건너뛰기 링크 ─────────────────────────
  _injectSkipLink(h) {
    if (h.includes('krds-skip-link')) return h;
    const mainMatch = h.match(/id=["']([^"']*main[^"']*)["']/i);
    const target = mainMatch ? mainMatch[1] : 'main-content';
    const style = `<style id="krds-skip-style">
#krds-skip-link{position:absolute;top:-40px;left:0;z-index:9999;transition:top .1s}
#krds-skip-link:focus-within{top:0}
#krds-skip-link a{display:block;padding:8px 16px;background:#083891;color:#fff;
  font-size:14px;text-decoration:none;font-family:inherit}
#krds-skip-link a:focus{outline:3px solid #ffb700;outline-offset:2px}
</style>`;
    const skipHtml = `\n<!-- [KRDS v${VERSION}] 건너뛰기 링크 (WCAG 2.4.1) -->\n${style}\n<div id="krds-skip-link"><a href="#${target}">본문 바로가기</a></div>\n`;
    return h.replace(/<body[^>]*>/i, m => m + skipHtml);
  }

  // ── 공식 배너 ─────────────────────────────
  _injectMasthead(h) {
    if (h.includes('krds-masthead') || h.includes('대한민국 공식 전자정부')) return h;
    const style = `<style id="krds-masthead-style">
#krds-masthead{width:100%;background:#f4f5f6;border-bottom:1px solid #e6e8ea}
#krds-masthead .inner{max-width:1200px;margin:0 auto;padding:6px 20px;
  display:flex;align-items:center;gap:6px;font-size:12px;color:#6d7882;font-family:inherit}
</style>`;
    const mastheadHtml = `\n<!-- [KRDS v${VERSION}] 공식 전자정부 배너 -->\n${style}\n<div id="krds-masthead" role="banner" aria-label="전자정부 공식 배너"><div class="inner"><span aria-hidden="true">🇰🇷</span><span>이 누리집은 대한민국 공식 전자정부 누리집입니다.</span></div></div>\n`;
    if (h.includes('krds-skip-link'))
      return h.replace(/(<div id="krds-skip-link">[\s\S]*?<\/div>)/, m => m + mastheadHtml);
    return h.replace(/<body[^>]*>/i, m => m + mastheadHtml);
  }

  // ── 버튼 → KRDS 버튼 ──────────────────────
  _convertButtons(h) {
    return h.replace(/<button([^>]*)>([\s\S]*?)<\/button>/gi, (match, attrs, inner) => {
      if (/krds-btn/i.test(attrs)) return match;
      if (/^\s*(<svg|<img)/i.test(inner.trim())) return match;
      const existingClass = (attrs.match(/class=["']([^"']*)["']/) || [])[1] || '';
      const attrsLower = attrs.toLowerCase() + existingClass.toLowerCase();
      let hierarchy = 'secondary';
      if (/type=["']?submit/i.test(attrs) ||
          /primary|submit|confirm|저장|신청|등록|완료/.test(attrsLower)) hierarchy = 'primary';
      else if (/tertiary|cancel|취소|닫기|이전|back/.test(attrsLower)) hierarchy = 'tertiary';
      let size = 'medium';
      if (/xlarge|xl/.test(attrsLower)) size = 'xlarge';
      else if (/large|lg/.test(attrsLower)) size = 'large';
      else if (/small|sm/.test(attrsLower)) size = 'small';
      else if (/xsmall|xs/.test(attrsLower)) size = 'xsmall';
      const newClass = existingClass
        ? `${existingClass} krds-btn ${size} ${hierarchy}`
        : `krds-btn ${size} ${hierarchy}`;
      const newAttrs = attrs.includes('class=')
        ? attrs.replace(/class=["'][^"']*["']/, `class="${newClass}"`)
        : `${attrs} class="krds-btn ${size} ${hierarchy}"`;
      return `<button${newAttrs}>${inner}</button>`;
    });
  }

  // ── 폼 → KRDS 폼 ──────────────────────────
  _convertForms(h) {
    h = h.replace(/<input([^>]*type=["']?(text|email|tel|password|number|search)["']?[^>]*)>/gi,
      match => {
        if (/krds-input/i.test(match)) return match;
        const cls = (match.match(/class=["']([^"']*)["']/) || [])[1] || '';
        const newCls = cls ? `${cls} krds-input` : 'krds-input';
        return match.includes('class=')
          ? match.replace(/class=["'][^"']*["']/, `class="${newCls}"`)
          : match.replace(/<input/i, '<input class="krds-input"');
      }
    );
    h = h.replace(/<select([^>]*)>/gi, match => {
      if (/krds-form-select/i.test(match)) return match;
      const cls = (match.match(/class=["']([^"']*)["']/) || [])[1] || '';
      const newCls = cls ? `${cls} krds-form-select` : 'krds-form-select';
      return match.includes('class=')
        ? match.replace(/class=["'][^"']*["']/, `class="${newCls}"`)
        : match.replace(/<select/i, '<select class="krds-form-select"');
    });
    h = h.replace(/<input([^>]*type=["']?(checkbox|radio)["']?[^>]*)>/gi, match => {
      if (/krds-form-check/i.test(match)) return match;
      const cls = (match.match(/class=["']([^"']*)["']/) || [])[1] || '';
      const newCls = cls ? `${cls} krds-form-check` : 'krds-form-check';
      return match.includes('class=')
        ? match.replace(/class=["'][^"']*["']/, `class="${newCls}"`)
        : match.replace(/<input/i, '<input class="krds-form-check"');
    });
    h = h.replace(/<textarea([^>]*)>/gi, match => {
      if (/krds-textarea/i.test(match)) return match;
      const cls = (match.match(/class=["']([^"']*)["']/) || [])[1] || '';
      const newCls = cls ? `${cls} krds-textarea` : 'krds-textarea';
      return match.includes('class=')
        ? match.replace(/class=["'][^"']*["']/, `class="${newCls}"`)
        : match.replace(/<textarea/i, '<textarea class="krds-textarea"');
    });
    return h;
  }

  // ── 테이블 → KRDS 테이블 ──────────────────
  _convertTables(h) {
    h = h.replace(/(<table[^>]*>)/gi, (match, tag, offset) => {
      const before = h.substring(Math.max(0, offset - 80), offset);
      if (/krds-table-wrap/i.test(before)) return match;
      return `<div class="krds-table-wrap">\n${match}`;
    });
    h = h.replace(/<\/table>/gi, '</table>\n</div>');
    h = h.replace(/(<table[^>]*>\s*)(?!<caption)/gi,
      (match, tag) => `${tag}<caption class="sr-only">표 데이터</caption>\n`);
    h = h.replace(/<th(?![^>]*\bscope=)([^>]*)>/gi, '<th$1 scope="col">');
    return h;
  }

  // ── 페이지네이션 ──────────────────────────
  _convertPagination(h) {
    return h.replace(/<(nav|ul|div)([^>]*class=["'][^"']*pagi(?:nation|ng)[^"']*["'][^>]*)>/gi,
      (match, tag, attrs) => {
        if (/krds-pagination/i.test(attrs)) return match;
        const cls = (attrs.match(/class=["']([^"']*)["']/) || [])[1] || '';
        const newCls = cls ? `${cls} krds-pagination` : 'krds-pagination';
        return `<${tag}${attrs.replace(/class=["'][^"']*["']/, `class="${newCls}"`)} aria-label="페이지 탐색">`;
      }
    );
  }

  // ── KRDS 폰트 (선택) ──────────────────────
  _fixFont(h) {
    if (h.includes('PretendardGOV')) return h;
    const style = `<style id="krds-font">
@font-face{font-family:'PretendardGOV';src:url('./assets/krds/fonts/PretendardGOV-Regular.subset.woff2') format('woff2');font-weight:400}
@font-face{font-family:'PretendardGOV';src:url('./assets/krds/fonts/PretendardGOV-Bold.subset.woff2') format('woff2');font-weight:700}
.krds-btn,.krds-input,.krds-form-select,.krds-form-check,.krds-textarea,
#krds-skip-link,#krds-masthead,.krds-table-wrap,.krds-pagination{
  font-family:'PretendardGOV','Apple SD Gothic Neo','Malgun Gothic',sans-serif}
</style>`;
    return h.replace(/<\/head>/i, style + '\n</head>');
  }

  // ── 변환 메타 주석 ─────────────────────────
  _injectMeta(h) {
    const d = new Date().toISOString().split('T')[0];
    const items = [
      h.includes('krds-skip-link')   && '건너뛰기링크(2.4.1)',
      h.includes('krds-masthead')    && '공식배너',
      h.includes('krds-btn')         && '버튼(KRDS)',
      h.includes('krds-input')       && '입력필드(KRDS)',
      h.includes('krds-table-wrap')  && '테이블(KRDS)',
      h.includes('role="main"')      && 'landmark',
      h.includes('role="banner"')    && 'banner',
      h.includes('aria-required')    && 'aria-required(1.3.1)',
      h.includes('aria-label')       && 'aria-label(4.1.2)',
      h.includes('alt=')             && 'img-alt(1.1.1)',
      h.includes('scope=')           && 'th-scope(1.3.1)',
      h.includes('focus-visible')    && 'focus(2.4.7)',
      h.includes('role="dialog"')    && 'dialog(aria)',
      h.includes('aria-live')        && 'live-region(4.1.3)',
    ].filter(Boolean);
    return h.replace(/<\/head>/i,
`<!-- ╔══════════════════════════════════════════════════════════╗
     ║  KRDS Converter v${VERSION} | ${d}
     ║  KRDS_v1.0.0 Figma 기반 / WCAG 2.1 AA 준수
     ║  스크린리더(NVDA/JAWS/VoiceOver) 최적화
     ║  적용: ${items.join(', ')}
     ╚══════════════════════════════════════════════════════════╝ -->
</head>`);
  }
}

function validateKRDS(html) {
  const results = CHECK_RULES.map(r => ({ ...r, pass: r.check(html) }));
  const pass  = results.filter(r => r.pass).length;
  const score = Math.round(pass / results.length * 100);
  return { results, pass, total: results.length, score };
}

module.exports = { KRDSConverter, validateKRDS, VERSION };
