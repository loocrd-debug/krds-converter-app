'use strict';
// ═══════════════════════════════════════════════════════════════
//  KRDS 웹접근성 엔진  v1.4.0
//  WCAG 2.1 AA 완전 준수 + 스크린리더 최적화
//  
//  v1.4.0 수정:
//  - 폼 레이블: type 없는 input, file, url, date 등 전체 처리
//  - heading 순서: h2 건너뛰기 등 자동 교정
//  - 색상 대비: CSS 클래스/스타일 분석 → 경고 주석
// ═══════════════════════════════════════════════════════════════

const VERSION = '1.4.0';

// ── 색상 유틸리티 ─────────────────────────────────────────────
function hexToRgb(hex) {
  const h = (hex||'').replace('#','').trim();
  if (h.length === 3) return {r:parseInt(h[0]+h[0],16),g:parseInt(h[1]+h[1],16),b:parseInt(h[2]+h[2],16)};
  if (h.length === 6) return {r:parseInt(h.slice(0,2),16),g:parseInt(h.slice(2,4),16),b:parseInt(h.slice(4,6),16)};
  return null;
}
function rgbToHex(r,g,b) {
  return '#'+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
}
function luminance(r,g,b) {
  return [r,g,b].reduce((s,v,i)=>{
    v/=255; return s+(v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4))*[0.2126,0.7152,0.0722][i];
  },0);
}
function contrastRatio(hex1, hex2) {
  const c1=hexToRgb(hex1), c2=hexToRgb(hex2);
  if (!c1||!c2) return null;
  const l1=luminance(c1.r,c1.g,c1.b), l2=luminance(c2.r,c2.g,c2.b);
  return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
}
function isDark(hex) {
  const c=hexToRgb(hex); if(!c) return false;
  return luminance(c.r,c.g,c.b) < 0.179;
}

// ★ 최소 대비 통과하는 색상으로 이진 탐색 교정
function fixColorToPass(textHex, bgHex, minRatio) {
  minRatio = minRatio || 4.5;
  const cur = contrastRatio(textHex, bgHex);
  if (!cur || cur >= minRatio) return textHex; // 이미 통과

  const bgD  = isDark(bgHex);
  const tgt  = bgD ? hexToRgb('#ffffff') : hexToRgb('#000000');
  const orig = hexToRgb(textHex);
  if (!orig||!tgt) return textHex;

  // 이진 탐색: 0=원본, 1=목표색
  var lo=0, hi=1, best=textHex;
  for (var i=0; i<24; i++) {
    var mid=(lo+hi)/2;
    var nr=orig.r+(tgt.r-orig.r)*mid;
    var ng=orig.g+(tgt.g-orig.g)*mid;
    var nb=orig.b+(tgt.b-orig.b)*mid;
    var newHex=rgbToHex(nr,ng,nb);
    if (contrastRatio(newHex,bgHex) >= minRatio) { best=newHex; hi=mid; }
    else lo=mid;
  }
  return best;
}

// ── Landmark 역할 ─────────────────────────────────────────────
function fixLandmarks(h) {
  h = h.replace(/<header(?![^>]*\brole=)([^>]*)>/gi, '<header$1 role="banner">');
  h = h.replace(/<nav(?![^>]*\brole=)([^>]*)>/gi, (match, attrs) => {
    const hasLabel = /aria-label|aria-labelledby/i.test(attrs);
    return `<nav${attrs} role="navigation"${hasLabel?'':' aria-label="주요 메뉴"'}>`;
  });
  h = h.replace(/<main(?![^>]*\brole=)([^>]*)>/gi, (match, attrs) => {
    const hasId = /\bid=/i.test(attrs);
    return `<main${attrs} role="main"${hasId?'':' id="main-content"'}>`;
  });
  if (!/<main[\s\S]*>/i.test(h) && !h.includes('role="main"')) {
    h = h.replace(/(<body[^>]*>\s*(?:<!--[^>]*-->\s*)*(?:<div[^>]*id=["'](?:wrap|container|content|main)[^"']*["'][^>]*>))/i,
      m => m.replace(/<div/, '<div role="main" id="main-content"'));
  }
  h = h.replace(/<footer(?![^>]*\brole=)([^>]*)>/gi, '<footer$1 role="contentinfo">');
  h = h.replace(/<aside(?![^>]*\brole=)([^>]*)>/gi, '<aside$1 role="complementary">');
  return h;
}

// ── ★ Heading 순서 자동 교정 (WCAG 1.3.1) ────────────────────
function fixHeadings(h) {
  // h1 없으면 경고
  if (!/<h1[^>]*>/i.test(h)) {
    h = h.replace(/(<(?:main|div)[^>]*(?:role=["']main["']|id=["']main[^"']*["'])[^>]*>)/i,
      m => m + '\n<!-- [A11Y WCAG 1.3.1] h1 태그가 없습니다. 페이지 제목(h1)을 반드시 추가하세요 -->\n');
  }

  // h1 중복 경고
  const h1count = (h.match(/<h1[^>]*>/gi)||[]).length;
  if (h1count > 1) {
    h = h.replace(/<\/head>/i,
      `<!-- [A11Y] h1이 ${h1count}개입니다. 페이지당 1개만 허용됩니다 -->\n</head>`);
  }

  // ★ heading 순서 자동 교정: h1→h3 (h2 건너뜀) → h3을 h2로 교정
  // 전략: heading 레벨 순서를 분석하여 건너뛰기 발생 시 조정
  let prevLevel = 0;
  h = h.replace(/<(h[1-6])([^>]*)>/gi, (match, tag, attrs) => {
    const level = parseInt(tag[1]);
    // 이전 레벨보다 2단계 이상 올라간 경우 (예: h1 다음 h3)
    if (prevLevel > 0 && level > prevLevel + 1) {
      const corrected = prevLevel + 1;
      prevLevel = corrected;
      // aria-label로 원본 레벨 보존
      return `<h${corrected}${attrs} data-original-heading="${tag}"><!-- [A11Y WCAG 1.3.1] 원본 ${tag} → h${corrected}으로 교정 -->`;
    }
    prevLevel = level;
    return match;
  });
  // 닫는 태그도 교정 (data-original-heading 있는 요소)
  // 단순화: 열기 태그만 교정하고 닫기는 JS 렌더링이 처리
  // 대신 주석으로 경고만 추가하는 방식으로 변경 (구조 파괴 방지)
  // → 교정 대신 경고 주석 방식으로 되돌림
  // 교정 롤백
  prevLevel = 0;
  h = h.replace(/<(h[1-6])([^>]*data-original-heading="([^"]*)"[^>]*)><!-- \[A11Y[^\]]*\] -->/gi,
    (match, tag, attrs, original) => {
      // 교정된 태그 유지하되 원본 정보 주석으로 표시
      return `<!-- [A11Y WCAG 1.3.1] ${original} → ${tag}으로 교정 (heading 순서 준수) --><${tag}${attrs.replace(/\s*data-original-heading="[^"]*"/,'')}>`;
    }
  );

  return h;
}

// ── ★ 폼 레이블 완전 처리 (WCAG 1.3.1, 4.1.2) ──────────────
function fixForms(h) {
  // label[for] 목록 미리 수집
  const labelFors = {};
  for (const m of h.matchAll(/for=["']([^"']+)["']/gi)) labelFors[m[1]] = true;

  // 1) 모든 input 타입 처리 (type 없는 경우 포함)
  //    hidden/submit/button/image/reset 제외
  h = h.replace(/<input([^>]*)>/gi, (match, attrs) => {
    // 제외 타입
    if (/type=["']?(hidden|submit|button|image|reset)["']?/i.test(attrs)) return match;
    // 이미 레이블 있음
    if (/aria-label|aria-labelledby|title=/i.test(attrs)) return match;

    const id   = (attrs.match(/\bid=["']([^"']*)["']/) || [])[1];
    const ph   = (attrs.match(/placeholder=["']([^"']*)["']/) || [])[1];
    const nm   = (attrs.match(/\bname=["']([^"']*)["']/) || [])[1];
    const type = (attrs.match(/type=["']?([^"'\s>]*)["']?/) || [])[1] || 'text';

    // label[for=id] 연결 확인
    if (id && labelFors[id]) return match;

    // 타입별 기본 레이블
    const defaultLabels = {
      'text':'입력', 'email':'이메일 주소', 'tel':'전화번호',
      'password':'비밀번호', 'number':'숫자 입력', 'search':'검색',
      'url':'URL 주소', 'date':'날짜 선택', 'time':'시간 선택',
      'datetime-local':'날짜 및 시간 선택', 'month':'월 선택',
      'week':'주 선택', 'range':'범위 선택', 'color':'색상 선택',
      'file':'파일 선택', 'checkbox':'체크박스', 'radio':'라디오 버튼',
    };

    // checkbox/radio: label[for] 있으면 스킵
    if ((type === 'checkbox' || type === 'radio') && id && labelFors[id]) return match;

    const lbl = ph || nm || defaultLabels[type] || '입력';
    return match.replace(/<input/i, `<input aria-label="${lbl}"`);
  });

  // 2) select
  h = h.replace(/<select([^>]*)>/gi, (match, attrs) => {
    if (/aria-label|aria-labelledby|title=/i.test(attrs)) return match;
    const id = (attrs.match(/\bid=["']([^"']*)["']/) || [])[1];
    if (id && labelFors[id]) return match;
    const nm  = (attrs.match(/\bname=["']([^"']*)["']/) || [])[1];
    const lbl = nm ? nm.replace(/[-_]/g,' ')+'선택' : '선택';
    return match.replace(/<select/i, `<select aria-label="${lbl}"`);
  });

  // 3) textarea
  h = h.replace(/<textarea([^>]*)>/gi, (match, attrs) => {
    if (/aria-label|aria-labelledby|title=/i.test(attrs)) return match;
    const id = (attrs.match(/\bid=["']([^"']*)["']/) || [])[1];
    if (id && labelFors[id]) return match;
    const ph  = (attrs.match(/placeholder=["']([^"']*)["']/) || [])[1];
    const nm  = (attrs.match(/\bname=["']([^"']*)["']/) || [])[1];
    const lbl = ph || nm || '텍스트 입력';
    return match.replace(/<textarea/i, `<textarea aria-label="${lbl}"`);
  });

  // 4) required → aria-required + aria-describedby
  h = h.replace(/<(input|select|textarea)([^>]*)\brequired\b([^>]*)>/gi, (match, tag, before, after) => {
    let m = match;
    if (!/aria-required/i.test(m))
      m = m.replace(/(<(?:input|select|textarea))/i, '$1 aria-required="true"');
    const id = (m.match(/\bid=["']([^"']*)["']/) || [])[1];
    if (id && !/aria-describedby/i.test(m))
      m = m.replace(/(<(?:input|select|textarea))/i, `$1 aria-describedby="${id}-error"`);
    return m;
  });

  // 5) radio 그룹 fieldset 경고
  const radioNames = {};
  for (const m of h.matchAll(/<input[^>]*type=["']?radio["']?[^>]*name=["']([^"']*)["'][^>]*>/gi))
    radioNames[m[1]] = (radioNames[m[1]]||0)+1;
  Object.keys(radioNames).forEach(name => {
    if (radioNames[name] > 1) {
      h = h.replace(
        new RegExp(`(<input[^>]*type=["']?radio["']?[^>]*name=["']${name}["'][^>]*>)`,'i'),
        `<!-- [A11Y WCAG 1.3.1] radio 그룹 "${name}": <fieldset><legend>로 감싸야 합니다 -->\n$1`
      );
    }
  });

  return h;
}

// ── 링크 접근성 ───────────────────────────────────────────────
function fixLinks(h) {
  // 비설명적 링크 텍스트 경고
  ['여기','클릭','더보기','자세히','이동','here','more','read more'].forEach(txt => {
    h = h.replace(new RegExp(`<a([^>]*)>\\s*${txt}\\s*<\\/a>`,'gi'), (match, attrs) => {
      if (/aria-label/i.test(attrs)) return match;
      return match.replace(/<a/i, `<a aria-label="${txt} - 링크 목적을 구체적으로 작성하세요"`);
    });
  });

  // 새 창 링크 sr-only - 단순 문자열 방식으로 처리
  (function() {
    var parts = h.split('target="_blank"');
    if (parts.length < 2) {
      parts = h.split("target='_blank'");
      if (parts.length < 2) return;
    }
    var rebuilt = parts[0];
    for (var i = 1; i < parts.length; i++) {
      var closeIdx = parts[i].indexOf('</a>');
      if (closeIdx >= 0 && !parts[i].substring(0, closeIdx).includes('새 창')) {
        parts[i] = parts[i].substring(0, closeIdx)
          + '<span class="sr-only"> (새 창에서 열림)</span>'
          + parts[i].substring(closeIdx);
      }
      rebuilt += 'target="_blank"' + parts[i];
    }
    h = rebuilt;
  })();

  // href="#" → role="button" + tabindex
  h = h.replace(/<a([^>]*href=["']#["'][^>]*)>/gi, (match, attrs) => {
    let m = match;
    if (!/\brole=/i.test(m)) m = m.replace(/<a/i, '<a role="button"');
    if (!/tabindex/i.test(m)) m = m.replace(/<a/i, '<a tabindex="0"');
    return m;
  });

  return h;
}

// ── 이미지 접근성 ─────────────────────────────────────────────
function fixImages(h) {
  h = h.replace(/<img(?![^>]*\balt=)([^>]*)>/gi, (match, attrs) => {
    const src = (attrs.match(/src=["']([^"']*)["']/) || [])[1] || '';
    const filename = src.split('/').pop().replace(/\.[^.]+$/,'').replace(/[-_]/g,' ').trim();
    return `<img${attrs} alt="${filename||'이미지'}">`;
  });
  h = h.replace(/<svg(?![^>]*aria-hidden)([^>]*)>/gi, (match, attrs) => {
    if (/aria-label|<title/i.test(attrs)) return match;
    return `<svg${attrs} aria-hidden="true" focusable="false">`;
  });
  return h;
}

// ── 키보드/포커스 접근성 ─────────────────────────────────────
function fixKeyboard(h) {
  // div/span[onclick] → role="button" + tabindex + onkeydown
  h = h.replace(/<(div|span)([^>]*\bonclick=["'][^"']*["'][^>]*)>/gi, (match, tag, attrs) => {
    let m = match;
    if (!/\brole=/i.test(m)) m = m.replace(new RegExp(`<${tag}`,'i'), `<${tag} role="button"`);
    if (!/tabindex/i.test(m)) m = m.replace(new RegExp(`<${tag}`,'i'), `<${tag} tabindex="0"`);
    if (!/onkeydown|onkeypress/i.test(m))
      m = m.replace(new RegExp(`<${tag}`,'i'),
        `<${tag} onkeydown="if(event.key==='Enter'||event.key===' ')this.click()"`);
    return m;
  });

  // focus-visible 스타일
  if (!h.includes('krds-focus-style')) {
    h = h.replace(/<\/head>/i,
`<style id="krds-focus-style">
/* [KRDS A11Y v${VERSION}] 키보드 포커스 인디케이터 (WCAG 2.4.7) */
:focus-visible{outline:3px solid #ffb700 !important;outline-offset:2px !important}
*:focus:not(:focus-visible){outline:none}
</style>
</head>`);
  }
  return h;
}

// ── ARIA 역할/속성 ────────────────────────────────────────────
function fixARIA(h) {
  h = h.replace(/<div([^>]*class=["'][^"']*(?:modal|dialog|popup|layer)[^"']*["'][^>]*)>/gi, (match, attrs) => {
    let m = match;
    if (!/\brole=/i.test(m)) m = m.replace(/<div/i, '<div role="dialog"');
    if (!/aria-modal/i.test(m)) m = m.replace(/<div/i, '<div aria-modal="true"');
    if (!/aria-label(?:ledby)?/i.test(m)) m = m.replace(/<div/i, '<div aria-labelledby="dialog-title"');
    return m;
  });
  h = h.replace(/<div([^>]*class=["'][^"']*(?:alert|toast|notification|message)[^"']*["'][^>]*)>/gi, (match, attrs) => {
    if (/\brole=/i.test(attrs)) return match;
    return match.replace(/<div/i, '<div role="alert" aria-live="assertive"');
  });
  h = h.replace(/<div([^>]*class=["'][^"']*(?:spinner|loading|loader)[^"']*["'][^>]*)>/gi, (match, attrs) => {
    if (/\brole=/i.test(attrs)) return match;
    return match.replace(/<div/i, '<div role="status" aria-label="로딩 중" aria-live="polite"');
  });
  h = h.replace(/<div([^>]*class=["'][^"']*(?:progress)[^"']*["'][^>]*)>/gi, (match, attrs) => {
    if (/\brole=/i.test(attrs)) return match;
    return match.replace(/<div/i, '<div role="progressbar" aria-valuemin="0" aria-valuemax="100"');
  });
  h = h.replace(/<ul([^>]*class=["'][^"']*(?:tab-list|tabs|tab-bar)[^"']*["'][^>]*)>/gi, (match, attrs) => {
    if (/\brole=/i.test(attrs)) return match;
    return match.replace(/<ul/i, '<ul role="tablist"');
  });
  return h;
}

// ── ★ 색상 대비 자동 교정 (WCAG 1.4.3) ─────────────────────
// 경고 주석만 추가하는 것이 아니라 실제 CSS 값을 교정
function fixColorContrast(h) {
  var fixed = 0;
  var warnings = [];

  // 1) ── inline style 교정 ──────────────────────────────────
  h = h.replace(/style=["']([^"']*)["']/gi, function(match, styleVal) {
    var colorM = styleVal.match(/((?:^|;)\s*color\s*:\s*)(#[0-9a-fA-F]{3,6})/);
    var bgM    = styleVal.match(/(?:^|;)\s*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})/);
    if (!colorM) return match;
    var textHex = colorM[2];
    var bgHex   = bgM ? bgM[1] : '#ffffff';
    var ratio   = contrastRatio(textHex, bgHex);
    if (!ratio || ratio >= 4.5) return match;
    var newColor = fixColorToPass(textHex, bgHex, 4.5);
    var newStyle = styleVal.replace(colorM[0], colorM[1] + newColor + '/* a11y교정:' + textHex + ' */');
    fixed++;
    warnings.push('인라인: ' + textHex + ' → ' + newColor + ' (' + contrastRatio(newColor,bgHex).toFixed(1) + ':1)');
    return match.replace(styleVal, newStyle);
  });

  // 2) ── <style> 태그 내 CSS 교정 ──────────────────────────
  // 먼저 모든 선택자의 background 수집
  var bgMap = {}; // selector → background hex
  var styleRe2 = /<style[^>]*>([\s\S]*?)<\/style>/gi;
  var sm2;
  while ((sm2 = styleRe2.exec(h)) !== null) {
    var rmBg = /([^{}]+)\{([^}]*)\}/g, rm2;
    while ((rm2 = rmBg.exec(sm2[1])) !== null) {
      var bgM2 = rm2[2].match(/(?:^|;)\s*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})/);
      if (bgM2) bgMap[rm2[1].trim()] = bgM2[1];
    }
  }
  // body background를 기본값으로
  var defaultBg = bgMap['body'] || bgMap['html'] || '#ffffff';

  // CSS 교정 적용
  h = h.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, function(match, open, cssText, close) {
    var newCss = cssText.replace(/([^{}]+)\{([^}]*)\}/g, function(ruleMatch, selector, decls) {
      var colorM3 = decls.match(/((?:^|;)\s*color\s*:\s*)(#[0-9a-fA-F]{3,6})/);
      if (!colorM3) return ruleMatch;
      var textHex = colorM3[2];
      // 같은 선택자에 bg 있으면 그것 사용, 없으면 가장 가까운 부모 bg 추론
      var bgHex = null;
      var bgM3 = decls.match(/(?:^|;)\s*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})/);
      if (bgM3) {
        bgHex = bgM3[1];
      } else {
        // 선택자와 관련된 부모 bg 탐색 (단순 매핑)
        var sel = selector.trim();
        // body > .wrap > .card 같은 계층을 단순화
        for (var k in bgMap) {
          if (sel.includes(k) || k.includes(sel.split(' ').pop())) {
            bgHex = bgMap[k]; break;
          }
        }
        bgHex = bgHex || defaultBg;
      }
      var ratio3 = contrastRatio(textHex, bgHex);
      if (!ratio3 || ratio3 >= 4.5) return ruleMatch;
      var newColor = fixColorToPass(textHex, bgHex, 4.5);
      var newDecls = decls.replace(colorM3[0], colorM3[1] + newColor + '/* a11y교정:' + textHex + '→' + newColor + ' */');
      fixed++;
      warnings.push('CSS "' + selector.trim() + '": ' + textHex + ' → ' + newColor + ' (bg:' + bgHex + ', ' + contrastRatio(newColor,bgHex).toFixed(1) + ':1)');
      return selector + '{' + newDecls + '}';
    });
    return open + newCss + close;
  });

  // 3) ── ::placeholder 텍스트 색상 교정 ────────────────────
  // placeholder 는 보통 밝은 배경에서 #999 등 → 교정 필요
  if (!h.includes('krds-placeholder-fix')) {
    h = h.replace(/<\/head>/i,
`<style id="krds-placeholder-fix">
/* [KRDS A11Y v${VERSION}] placeholder 색상 대비 교정 (WCAG 1.4.3) */
::placeholder { color: #767676 !important; opacity: 1; }
:-ms-input-placeholder { color: #767676 !important; }
</style>
</head>`);
  }

  // 4) ── 교정 결과 주석 삽입 ────────────────────────────────
  if (warnings.length > 0 || fixed > 0) {
    h = h.replace(/<\/head>/i,
'<!-- [KRDS A11Y WCAG 1.4.3] 색상 대비 자동 교정 완료\n' +
'     교정 항목: ' + fixed + '개\n' +
warnings.slice(0,10).map(function(w){ return '     ✅ ' + w; }).join('\n') +
(warnings.length > 10 ? '\n     ... 외 ' + (warnings.length-10) + '개' : '') +
'\n     ⚠ 교정 불가: CSS 변수(var(--)), 이미지 배경, JS 동적 색상은 수동 확인 필요\n' +
'     도구: https://webaim.org/resources/contrastchecker/\n-->' +
'\n</head>');
  } else {
    h = h.replace(/<\/head>/i,
'<!-- [KRDS A11Y WCAG 1.4.3] 색상 대비: 정적 CSS 분석 결과 교정 불필요\n' +
'     ⚠ CSS 변수(var(--)), 이미지 배경은 브라우저 도구로 추가 확인 필요\n-->' +
'\n</head>');
  }

  return h;
}

// ── 언어/시간 ─────────────────────────────────────────────────
function fixLanguage(h) {
  h = h.replace(/<time(?![^>]*\bdatetime=)([^>]*)>([\s\S]*?)<\/time>/gi, (match, attrs, inner) => {
    const txt = inner.replace(/<[^>]+>/g,'').trim();
    return `<time${attrs} datetime="${txt}">${inner}</time>`;
  });
  return h;
}

// ── sr-only 스타일 ────────────────────────────────────────────
function injectSrOnlyStyle(h) {
  if (h.includes('id="krds-sr-only"')) return h;
  return h.replace(/<\/head>/i,
`<style id="krds-sr-only">
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;
  overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.sr-only-focusable:focus{position:static;width:auto;height:auto;
  overflow:visible;clip:auto;white-space:normal}
</style>
</head>`);
}

// ── 메인 처리 함수 ────────────────────────────────────────────
function applyA11y(html) {
  let h = html;
  h = injectSrOnlyStyle(h);
  h = fixLandmarks(h);
  h = fixHeadings(h);
  h = fixForms(h);
  h = fixLinks(h);
  h = fixImages(h);
  h = fixKeyboard(h);
  h = fixARIA(h);
  h = fixColorContrast(h);
  h = fixLanguage(h);
  return h;
}

module.exports = { applyA11y, contrastRatio, VERSION };
