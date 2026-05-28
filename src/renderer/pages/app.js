'use strict';
// KRDS Converter — Renderer v2
// 미리보기: 오른쪽 패널에 항상 표시 (scrollIntoView 불필요)

var S = { fileName:null, content:null, converted:null, batchFiles:[], outFolder:null };

function G(id){ return document.getElementById(id); }
function show(id){ var e=G(id); if(e){ e.style.display=''; } }
function hide(id){ var e=G(id); if(e){ e.style.display='none'; } }
function showFlex(id){ var e=G(id); if(e){ e.style.display='flex'; } }

function dbg(msg){
  var d=G('dbg'); if(!d) return;
  var line=document.createElement('div');
  line.textContent='['+new Date().toLocaleTimeString()+'] '+msg;
  d.appendChild(line); d.scrollTop=d.scrollHeight;
}

function toast(msg){
  var e=G('toast'); if(!e) return;
  e.textContent=msg; e.classList.add('on');
  clearTimeout(toast._t);
  toast._t=setTimeout(function(){ e.classList.remove('on'); },3000);
}

function fmtSize(n){
  if(n<1024) return n+' B';
  if(n<1048576) return (n/1024).toFixed(1)+' KB';
  return (n/1048576).toFixed(1)+' MB';
}

function getOpts(){
  function c(id,d){ var e=G(id); return e?e.checked:d; }
  return {
    addSkipLink:      c('o-skip',    true),
    addMasthead:      c('o-masthead',true),
    fixFont:          c('o-font',    true),
    fixAccessibility: c('o-a11y',   true),
    addFooter:        c('o-footer',  false),
    addBreadcrumb:    c('o-bc',      false),
  };
}

// ── 탭 ──────────────────────────────────────
function switchTab(t){
  ['single','batch','check','figma'].forEach(function(n){
    var tb=G('tb-'+n), p=G('p-'+n);
    if(tb) tb.classList.toggle('on', n===t);
    if(p)  p.classList.toggle('on',  n===t);
  });
}

// ── 미리보기 패널 표시 ───────────────────────
function showPreview(before, after){
  hide('prev-empty');
  showFlex('prev-result');

  // iframe srcdoc으로 실제 렌더링
  var fa=G('pre-a'), fb=G('pre-b');
  if(fa) fa.srcdoc = after;
  if(fb) fb.srcdoc = before;

  // 코드 뷰
  var ca=G('code-a'), cb=G('code-b');
  if(ca) ca.textContent = after.trim();
  if(cb) cb.textContent = before.trim();

  // 통계
  var stat=G('prev-stat');
  if(stat){
    var lb=before.split('\n').length, la=after.split('\n').length;
    stat.textContent='원본 '+lb+'줄 → 변환 후 '+la+'줄';
  }

  activePrevTab('after');
  dbg('iframe 미리보기 표시 완료');

  // ★ 접근성 리포트 자동 생성
  generateA11yReport(before, after);
}

// ── 접근성 리포트 생성 ────────────────────────
function generateA11yReport(before, after){
  var rp = G('report-panel');
  if(!rp) return;
  rp.innerHTML = '<div style="text-align:center;padding:30px;color:#8a949e">분석 중...</div>';

  if(!window.krdsAPI){ rp.innerHTML='<div style="padding:16px;color:#de3412">API 오류</div>'; return; }

  window.krdsAPI.a11yReport({original: before, converted: after})
    .then(function(res){
      if(!res || res.error){ rp.innerHTML='<div style="padding:16px;color:#de3412">리포트 생성 오류: '+(res?res.error:'')+'</div>'; return; }
      renderA11yReport(rp, res);
      dbg('A11Y 리포트 완료: '+res.score+'점');
    })
    .catch(function(e){ rp.innerHTML='<div style="padding:16px;color:#de3412">오류: '+e.message+'</div>'; });
}

function renderA11yReport(container, res){
  var score = res.score || 0;
  var scoreColor = score>=90?'#228738':score>=70?'#256ef4':score>=50?'#c47a00':'#de3412';
  var grade = score>=90?'A+ 우수':score>=70?'A 양호':score>=50?'B 보통':'C 개선필요';

  // 카테고리 그룹핑
  var cats = {};
  (res.checks||[]).forEach(function(c){
    if(!cats[c.cat]) cats[c.cat] = [];
    cats[c.cat].push(c);
  });

  var catIcons = {'인식':'👁','운용':'⌨','이해':'💡','견고':'🔧','KRDS':'🇰🇷'};
  var catDesc  = {
    '인식':'Perceivable — 대체텍스트·색상대비·미디어',
    '운용':'Operable — 키보드·포커스·건너뛰기링크',
    '이해':'Understandable — 언어·레이블·구조',
    '견고':'Robust — ARIA·마크업·보조기술',
    'KRDS':'KRDS 컴포넌트 변환',
  };

  var html = '';

  // 스코어카드
  html += '<div class="rpt-score-wrap">';
  html += '<div class="rpt-score-num" style="color:'+scoreColor+'">'+score+'</div>';
  html += '<div style="flex:1">';
  html += '<div style="font-size:15px;font-weight:700;color:'+scoreColor+'">'+grade+'</div>';
  html += '<div class="rpt-score-bar"><div class="rpt-score-fill" style="width:'+score+'%;background:'+scoreColor+'"></div></div>';
  html += '<div class="rpt-meta">WCAG 2.1 AA 기준 · '+res.total+'개 항목 검사</div>';
  html += '</div></div>';

  // 요약
  html += '<div class="rpt-summary">';
  html += '<div class="rpt-stat"><div class="rpt-stat-n" style="color:#228738">'+res.improved+'</div><div class="rpt-stat-l">✅ 이번에 개선</div></div>';
  html += '<div class="rpt-stat"><div class="rpt-stat-n" style="color:#256ef4">'+res.already+'</div><div class="rpt-stat-l">✔ 원본부터 OK</div></div>';
  html += '<div class="rpt-stat"><div class="rpt-stat-n" style="color:#de3412">'+res.notFixed+'</div><div class="rpt-stat-l">⚠ 수동 확인 필요</div></div>';
  html += '</div>';

  // 카테고리별
  Object.keys(cats).forEach(function(cat){
    var items = cats[cat];
    var catPass = items.filter(function(i){ return i.status!=='notFixed'; }).length;
    html += '<div class="rpt-cat-title">'+(catIcons[cat]||'')+ ' '+cat;
    html += ' <span style="font-weight:400;color:#b1b8be">'+(catDesc[cat]||'')+'</span>';
    html += ' <span style="float:right">'+catPass+'/'+items.length+'</span></div>';

    items.forEach(function(item){
      var icon  = item.status==='improved' ? '✅' : item.status==='already' ? '✔️' : '⚠️';
      var bCls  = 'rpt-badge rpt-'+(item.status==='improved'?'improved':item.status==='already'?'already':'notfixed');
      var bTxt  = item.status==='improved' ? '개선됨' : item.status==='already' ? '원본OK' : '수동확인';
      html += '<div class="rpt-item">';
      html += '<div class="rpt-item-left">';
      html += '<span class="rpt-item-icon">'+icon+'</span>';
      html += '<div><div class="rpt-item-label">'+item.label+'</div>';
      if(item.wcag) html += '<div class="rpt-item-wcag">WCAG '+item.wcag+'</div>';
      html += '</div></div>';
      html += '<span class="'+bCls+'">'+bTxt+'</span>';
      html += '</div>';
    });
  });

  // 수동확인 안내
  if(res.notFixed > 0){
    html += '<div style="background:#fff8db;border:1px solid #f0d060;border-radius:8px;padding:12px 14px;margin-top:12px;font-size:12px;line-height:1.7;color:#614100">';
    html += '<b>⚠ 수동 확인 필요 항목이 있습니다</b><br>';
    html += '자동 변환으로 해결되지 않은 항목입니다. 개발자 또는 디자이너가 직접 검토해야 합니다.<br>';
    html += '권장 도구: <a href="https://wave.webaim.org" target="_blank" style="color:#0b50d0">WAVE</a>, ';
    html += '<a href="https://www.deque.com/axe" target="_blank" style="color:#0b50d0">axe DevTools</a>, ';
    html += 'NVDA 스크린리더 직접 테스트</div>';
  }

  container.innerHTML = html;
}

var PREV_TABS=['after','before','report','code-a','code-b'];
function activePrevTab(which){
  PREV_TABS.forEach(function(t){
    var btn=G('ptb-'+t);
    if(btn) btn.classList.toggle('on', t===which);
  });
  var els={
    'after':  ['pre-a'],
    'before': ['pre-b'],
    'report': ['report-panel'],
    'code-a': ['code-a'],
    'code-b': ['code-b'],
  };
  ['pre-a','pre-b','report-panel','code-a','code-b'].forEach(function(id){
    var e=G(id); if(!e) return;
    var show=(els[which]||[]).indexOf(id)>=0;
    e.style.display=show?'':'none';
  });
}

// ── 드롭존 ──────────────────────────────────
function setupDrop(){
  var dz=G('dz'); if(!dz) return;

  dz.addEventListener('dragenter', function(e){ e.preventDefault(); e.stopPropagation(); dz.classList.add('over'); });
  dz.addEventListener('dragover',  function(e){ e.preventDefault(); e.stopPropagation(); dz.classList.add('over'); });
  dz.addEventListener('dragleave', function(e){ e.preventDefault(); e.stopPropagation();
    if(!dz.contains(e.relatedTarget)) dz.classList.remove('over'); });

  dz.addEventListener('drop', function(e){
    e.preventDefault(); e.stopPropagation();
    dz.classList.remove('over');
    var dt=e.dataTransfer; if(!dt) return;
    var files=dt.files;
    dbg('drop: files='+( files?files.length:'null'));
    if(!files||!files.length){ toast('파일을 인식할 수 없습니다.'); return; }
    var f=files[0];
    if(!/\.html?$/i.test(f.name)){ toast('HTML 파일만 지원합니다.'); return; }
    if(f.path && window.krdsAPI){
      dbg('readFileByPath: '+f.path);
      window.krdsAPI.readFileByPath(f.path).then(function(res){
        if(!res||!res.success){ toast('읽기 실패: '+(res?res.error:'unknown')); return; }
        loadFile(res.fileName, res.content, res.size);
      }).catch(function(e){ toast('IPC 오류: '+e.message); });
    } else {
      var r=new FileReader();
      r.onload=function(ev){ loadFile(f.name, ev.target.result, f.size); };
      r.readAsText(f,'utf-8');
    }
  });

  dz.addEventListener('click', openFileDialog);
  document.addEventListener('dragover', function(e){ e.preventDefault(); });
  document.addEventListener('drop',     function(e){ e.preventDefault(); });
  dbg('setupDrop 완료');
}

function loadFile(name, content, size){
  S.fileName=name; S.content=content; S.converted=null;
  var fn=G('fn'),fz=G('fsz');
  if(fn) fn.textContent=name;
  if(fz) fz.textContent=fmtSize(size||content.length);
  show('fi');
  // 미리보기 초기화
  hide('prev-result');
  show('prev-empty');
  toast('로드: '+name);
  dbg('파일 로드: '+name);
}

function openFileDialog(){
  if(!window.krdsAPI){ toast('API 오류'); return; }
  window.krdsAPI.openFile().then(function(res){
    if(!res) return;
    loadFile(res.fileName, res.content, new Blob([res.content]).size);
  }).catch(function(e){ toast('오류: '+e.message); });
}

function clearFile(){
  S.fileName=null; S.content=null; S.converted=null;
  hide('fi');
  hide('prev-result');
  show('prev-empty');
}

// ── 단건 변환 ───────────────────────────────
function doConvert(){
  if(!S.content){ toast('파일을 먼저 선택해 주세요.'); return; }
  if(!window.krdsAPI){ toast('API 오류'); return; }

  var btn=G('btn-conv');
  if(btn){ btn.textContent='변환 중...'; btn.disabled=true; }
  dbg('convertFile 호출 ('+S.content.length+'자)');

  window.krdsAPI.convertFile({content:S.content, filePath:'', options:getOpts()})
    .then(function(res){
      dbg('응답: success='+(res?res.success:'null'));
      if(!res||!res.success){
        toast('변환 오류: '+(res?res.error:'unknown'));
        return;
      }
      S.converted=res.converted;
      toast('변환 완료! 오른쪽에서 확인하세요.');
      showPreview(S.content, S.converted);
    })
    .catch(function(e){ toast('실패: '+e.message); dbg('ERROR: '+e.message); })
    .finally(function(){ if(btn){ btn.textContent='⚡ KRDS 변환 실행'; btn.disabled=false; } });
}

function doSave(){
  if(!S.converted){ toast('변환을 먼저 실행해 주세요.'); return; }
  var name=(S.fileName||'converted.html').replace(/\.html?$/i,'_krds.html');
  window.krdsAPI.saveFile({defaultName:name, content:S.converted})
    .then(function(r){ if(r&&r.success) toast('저장 완료: '+r.filePath.replace(/.*[/\\]/,'')); })
    .catch(function(e){ toast('저장 오류: '+e.message); });
}

function toCheck(){
  if(!S.converted){ toast('변환을 먼저 실행해 주세요.'); return; }
  var ta=G('chk-ta'); if(ta) ta.value=S.converted;
  switchTab('check'); runCheck();
}

// ── 배치 변환 ───────────────────────────────
function selectFolder(){
  window.krdsAPI.openFolder().then(function(res){
    if(!res) return;
    S.batchFiles=res.htmlFiles||[];
    show('fol-info');
    var fn=G('fol-name'),fc=G('fol-cnt');
    if(fn) fn.textContent=res.folderPath.replace(/.*[/\\]/,'');
    if(fc) fc.textContent=res.count+'개 파일';
    var ul=G('batch-list');
    if(ul) ul.innerHTML=S.batchFiles.map(function(f,i){
      return '<li class="bi" id="bi-'+i+'"><span class="bs bw"></span>'
        +'<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+f.name+'</span>'
        +'<span style="font-size:11px;color:#8a949e">'+fmtSize(f.size)+'</span></li>';
    }).join('');
    show('batch-list-card');
    updateBatchBtn();
  }).catch(function(e){ toast('오류: '+e.message); });
}

function selectOutFolder(){
  window.krdsAPI.saveFolder().then(function(p){
    if(!p) return; S.outFolder=p;
    var e=G('out-txt'); if(e) e.textContent=p;
    updateBatchBtn();
  });
}

function updateBatchBtn(){
  var btn=G('btn-batch');
  if(btn) btn.disabled=!(S.batchFiles.length>0&&S.outFolder);
}

function startBatch(){
  if(!S.batchFiles.length||!S.outFolder) return;
  hide('btn-batch'); show('btn-bcancel'); show('prog-card'); hide('res-card');
  window.krdsAPI.batchConvert({htmlFiles:S.batchFiles,outputFolder:S.outFolder,options:getOpts()})
    .then(function(res){
      res.results.forEach(function(r,i){
        var li=G('bi-'+i); if(!li) return;
        var sp=li.querySelector('.bs'); if(sp) sp.className='bs '+(r.status==='success'?'bok':'bfl');
      });
      var rt=G('r-tot'),ro=G('r-ok'),rf=G('r-fail');
      if(rt) rt.textContent=res.total;
      if(ro) ro.textContent=res.successCount;
      if(rf) rf.textContent=res.failCount;
      show('res-card');
      toast('완료: '+res.successCount+'개 성공');
    }).catch(function(e){ toast('오류: '+e.message); })
    .finally(function(){ show('btn-batch'); hide('btn-bcancel'); updateBatchBtn(); });
}

// ── 준수 검사 ───────────────────────────────
function runCheck(){
  var ta=G('chk-ta'); var html=ta?ta.value.trim():'';
  if(!html){ toast('HTML을 입력해 주세요.'); return; }
  window.krdsAPI.validateFile(html).then(function(res){
    var ct=G('c-tot'),cp=G('c-pass'),cs=G('c-score'),cf=G('c-fill');
    if(ct) ct.textContent=res.total;
    if(cp) cp.textContent=res.pass;
    if(cs) cs.textContent=res.score+'%';
    if(cf) cf.style.width=res.score+'%';
    var ul=G('chk-list');
    if(ul) ul.innerHTML=res.results.map(function(r){
      var cls=r.pass?'pp':(r.cat==='권장구조'?'pw':'pf2');
      var txt=r.pass?'통과':(r.cat==='권장구조'?'권장':'미흡');
      return '<li class="ci"><span><span class="cat">'+r.cat+'</span>'+r.label+'</span>'
        +'<span class="pill '+cls+'">'+txt+'</span></li>';
    }).join('');
    show('chk-res');
  }).catch(function(e){ toast('검사 오류: '+e.message); });
}

// ── KRDS 기준 색상 팔레트 ─────────────────────
var KRDS_COLORS = {
  '#256ef4':'primary-default','#0b50d0':'primary-hover','#083891':'primary-pressed',
  '#ecf2fe':'primary-bg','#d8e5fd':'primary-bg-hover','#b1cefb':'primary-bg-pressed',
  '#131416':'text-primary','#1e2124':'text-secondary','#33363d':'text-tertiary',
  '#6d7882':'text-muted','#b1b8be':'text-disabled','#cdd1d5':'border-input',
  '#e6e8ea':'border-default','#f4f5f6':'bg-gray','#ffffff':'bg-white',
  '#223a58':'bg-navy','#003863':'gov-blue','#e4032e':'danger',
};

// KRDS 공식 컴포넌트명 목록 (Figma 페이지명 기준)
var KRDS_COMPONENTS = [
  'Masthead','Identifier','Header','Footer','Skip link','Main menu',
  'Breadcrumb','Side navigation','Pagination','Tab bars','Tab',
  'Button','Radio button','Checkbox','Select','Tag','Toggle switch',
  'Text input','Textarea','File upload','Search','Date input',
  'Table','Modal','Accordion','Alert','Badge','Spinner','Tooltip',
  'Progress bar','Step indicator','Chip','Infobox','Calendar',
  'Contextual help','Bottom sheet','Top button','User feedback',
  'Structured list','Text list','Critical alerts','Carousel','Disclosure',
];

// KRDS 폰트
var KRDS_FONTS = ['PretendardGOV','Pretendard GOV','PretendardGOV Variable'];

// ── Figma KRDS 준수 검사 ─────────────────────
function startFigmaAnalysis(){
  var token = G('fig-token') ? G('fig-token').value.trim() : '';
  var urlVal = G('fig-url')  ? G('fig-url').value.trim()  : '';

  if(!token){ toast('Figma Access Token을 입력해 주세요.'); return; }
  if(!urlVal){ toast('Figma 파일 URL을 입력해 주세요.'); return; }

  var m = urlVal.match(/figma\.com\/(?:design|file|proto)\/([a-zA-Z0-9]+)/);
  if(!m){ toast('올바른 Figma URL이 아닙니다.'); return; }
  var fileKey = m[1];

  show('fig-loading'); hide('fig-score-card'); G('fig-detail-cards').innerHTML='';
  G('fig-loading-txt').textContent = 'Figma 파일 불러오는 중...';
  toast('검사 시작...');
  dbg('Figma API 호출: ' + fileKey);

  // 1단계: 파일 기본 정보 + 스타일
  fetch('https://api.figma.com/v1/files/'+fileKey+'?depth=2',{
    headers:{'X-Figma-Token': token}
  })
  .then(function(r){ return r.json(); })
  .then(function(data){
    if(data.err || data.status === 403){
      hide('fig-loading');
      toast('API 오류: ' + (data.err || '권한 없음. Token을 확인하세요.'));
      return;
    }

    G('fig-loading-txt').textContent = '컴포넌트·색상·폰트 분석 중...';
    dbg('파일명: ' + data.name);

    // 스타일 정보 병렬 요청
    fetch('https://api.figma.com/v1/files/'+fileKey+'/styles',{
      headers:{'X-Figma-Token': token}
    })
    .then(function(r2){ return r2.json(); })
    .then(function(styleData){
      hide('fig-loading');
      runFigmaKRDSCheck(data, styleData, fileKey);
    })
    .catch(function(){
      hide('fig-loading');
      runFigmaKRDSCheck(data, null, fileKey);
    });
  })
  .catch(function(e){
    hide('fig-loading');
    toast('네트워크 오류: ' + e.message);
    dbg('ERROR: ' + e.message);
  });
}

function runFigmaKRDSCheck(data, styleData, fileKey){
  var results = [];

  // ── 1. 파일 기본 정보 수집 ──────────────────
  var pages = (data.document && data.document.children) || [];
  var pageNames = pages.map(function(p){ return p.name; });

  // 전체 노드 수집 (depth 2)
  var allNodes = [];
  pages.forEach(function(page){
    if(page.children) allNodes = allNodes.concat(page.children);
  });

  // 컴포넌트명 수집
  var usedCompNames = {};
  function collectComps(nodes){
    nodes.forEach(function(n){
      if(n.type==='COMPONENT' || n.type==='COMPONENT_SET'){
        usedCompNames[n.name] = (usedCompNames[n.name]||0)+1;
      }
      if(n.children) collectComps(n.children);
    });
  }
  collectComps(allNodes);

  // 폰트 수집
  var usedFonts = {};
  function collectFonts(nodes){
    nodes.forEach(function(n){
      if(n.style && n.style.fontFamily){
        usedFonts[n.style.fontFamily] = (usedFonts[n.style.fontFamily]||0)+1;
      }
      if(n.children) collectFonts(n.children);
    });
  }
  collectFonts(allNodes);

  // 색상 수집
  var usedColors = {};
  function rgbToHex(r,g,b){
    return '#'+[r,g,b].map(function(v){
      var h=Math.round(v*255).toString(16);
      return h.length===1?'0'+h:h;
    }).join('');
  }
  function collectColors(nodes){
    nodes.forEach(function(n){
      if(n.fills){
        n.fills.forEach(function(f){
          if(f.type==='SOLID' && f.color){
            var hex=rgbToHex(f.color.r,f.color.g,f.color.b);
            usedColors[hex]=(usedColors[hex]||0)+1;
          }
        });
      }
      if(n.children) collectColors(n.children);
    });
  }
  collectColors(allNodes);

  // 스타일 정보
  var styles = (styleData && styleData.meta && styleData.meta.styles) || [];
  var styleNames = styles.map(function(s){ return s.name; });

  dbg('컴포넌트: '+Object.keys(usedCompNames).length+'개, 폰트: '+Object.keys(usedFonts).length+'개, 색상: '+Object.keys(usedColors).length+'개');

  // ── 2. KRDS 준수 항목 검사 ─────────────────

  // [카테고리A] 컴포넌트 준수
  var compResults = [];
  var krdsCompUsed = [], nonKrdsComps = [];
  Object.keys(usedCompNames).forEach(function(name){
    var isKRDS = KRDS_COMPONENTS.some(function(kc){
      return name.toLowerCase().includes(kc.toLowerCase()) ||
             kc.toLowerCase().includes(name.toLowerCase().split('/')[0]);
    });
    if(isKRDS) krdsCompUsed.push(name);
    else nonKrdsComps.push(name);
  });
  var totalComps = Object.keys(usedCompNames).length;
  var krdsRatio = totalComps>0 ? Math.round(krdsCompUsed.length/totalComps*100) : 0;

  compResults.push({
    label: 'KRDS 공식 컴포넌트 사용',
    sub: krdsCompUsed.length+'개 KRDS / 전체 '+totalComps+'개 컴포넌트',
    pass: krdsRatio >= 70,
    warn: krdsRatio >= 40 && krdsRatio < 70,
    score: krdsRatio,
    detail: nonKrdsComps.length>0 ? '비KRDS 컴포넌트: '+nonKrdsComps.slice(0,5).join(', ')+(nonKrdsComps.length>5?'...':'') : '모두 KRDS 기준',
  });

  // 필수 컴포넌트 체크
  ['Masthead','Header','Footer','Skip link'].forEach(function(req){
    var found = Object.keys(usedCompNames).some(function(n){
      return n.toLowerCase().includes(req.toLowerCase());
    });
    compResults.push({
      label: req + ' 컴포넌트 포함',
      sub: found ? '사용됨' : '미사용 — 필수 컴포넌트',
      pass: found, warn: false,
    });
  });

  // [카테고리B] 색상 준수
  var colorResults = [];
  var colorKeys = Object.keys(usedColors);
  var krdsColors=[], nonKrdsColors=[];
  colorKeys.forEach(function(hex){
    if(KRDS_COLORS[hex.toLowerCase()]) krdsColors.push(hex);
    else nonKrdsColors.push(hex);
  });
  var colorRatio = colorKeys.length>0 ? Math.round(krdsColors.length/colorKeys.length*100) : 0;

  colorResults.push({
    label: 'KRDS 색상 팔레트 준수',
    sub: krdsColors.length+'개 KRDS 색상 / 전체 '+colorKeys.length+'개 색상',
    pass: colorRatio >= 60,
    warn: colorRatio >= 30 && colorRatio < 60,
    score: colorRatio,
    detail: nonKrdsColors.length>0
      ? '비KRDS 색상 예시: '+nonKrdsColors.slice(0,4).join(', ')
      : '모두 KRDS 팔레트 색상',
  });

  // Primary 색상 사용 여부
  var hasPrimary = usedColors['#256ef4'] || usedColors['#0b50d0'];
  colorResults.push({
    label: 'Primary 색상(#256ef4) 사용',
    sub: hasPrimary ? '사용됨' : '미사용 — KRDS 핵심 색상',
    pass: !!hasPrimary, warn: false,
  });

  // [카테고리C] 폰트 준수
  var fontResults = [];
  var fontKeys = Object.keys(usedFonts);
  var hasKRDSFont = fontKeys.some(function(f){
    return KRDS_FONTS.some(function(kf){ return f.includes(kf.replace(' ','')) || f.includes(kf); });
  });

  fontResults.push({
    label: 'PretendardGOV 폰트 사용',
    sub: hasKRDSFont
      ? '사용 중: '+fontKeys.filter(function(f){ return f.toLowerCase().includes('pretendard'); }).join(', ')
      : '미사용 — KRDS 공식 서체. 사용 폰트: '+fontKeys.slice(0,3).join(', '),
    pass: hasKRDSFont, warn: false,
  });

  var nonKRDSFonts = fontKeys.filter(function(f){
    return !f.toLowerCase().includes('pretendard');
  });
  fontResults.push({
    label: '비공식 폰트 미사용',
    sub: nonKRDSFonts.length>0 ? '비공식 폰트: '+nonKRDSFonts.join(', ') : '모두 공식 폰트',
    pass: nonKRDSFonts.length===0,
    warn: nonKRDSFonts.length<=2,
  });

  // [카테고리D] 파일 구조
  var structResults = [];
  var hasMultiPage = pages.length >= 3;
  structResults.push({
    label: '충분한 페이지 구성 (3페이지 이상)',
    sub: pages.length+'개 페이지: '+pageNames.slice(0,4).join(', ')+(pageNames.length>4?'...':''),
    pass: hasMultiPage, warn: pages.length>=1&&pages.length<3,
  });

  var hasStyleGuide = pageNames.some(function(n){
    return /style|guide|color|design system|token/i.test(n);
  });
  structResults.push({
    label: '스타일 가이드 페이지 존재',
    sub: hasStyleGuide ? '스타일 가이드 페이지 발견' : '스타일/컬러 가이드 페이지 없음',
    pass: hasStyleGuide, warn: false,
  });

  var hasStyleDef = styles.length > 0;
  structResults.push({
    label: '공유 스타일(색상/텍스트) 정의',
    sub: hasStyleDef ? styles.length+'개 스타일 정의됨' : '공유 스타일 미정의 — 관리 어려움',
    pass: hasStyleDef, warn: false,
  });

  // ── 3. 점수 계산 ───────────────────────────
  var allItems = compResults.concat(colorResults).concat(fontResults).concat(structResults);
  var passCount = allItems.filter(function(i){ return i.pass; }).length;
  var warnCount = allItems.filter(function(i){ return !i.pass && i.warn; }).length;
  var failCount = allItems.filter(function(i){ return !i.pass && !i.warn; }).length;
  var score = Math.round((passCount + warnCount*0.5) / allItems.length * 100);

  // ── 4. UI 렌더링 ───────────────────────────
  // 스코어카드
  show('fig-score-card');
  G('fig-score-num').textContent = score;
  G('fig-score-num').style.color = score>=80?'#228738':score>=60?'#256ef4':score>=40?'#c47a00':'#de3412';
  G('fig-score-bar').style.width = score+'%';
  G('fig-score-bar').style.background = score>=80?'#228738':score>=60?'#256ef4':score>=40?'#f0a500':'#de3412';
  G('fig-file-name').textContent = '📄 '+data.name;
  G('fig-file-meta').textContent = pages.length+'개 페이지 · 컴포넌트 '+totalComps+'개 · 색상 '+colorKeys.length+'개 · 폰트 '+fontKeys.length+'종';

  G('fig-summary-grid').innerHTML = [
    {n:passCount, l:'통과', c:'#228738'},
    {n:warnCount, l:'권장', c:'#c47a00'},
    {n:failCount, l:'미흡', c:'#de3412'},
    {n:allItems.length, l:'전체', c:'#256ef4'},
  ].map(function(s){
    return '<div class="summary-box"><div class="summary-num" style="color:'+s.c+'">'+s.n+'</div>'
      +'<div class="summary-lbl">'+s.l+'</div></div>';
  }).join('');

  // 카테고리별 카드
  var cats = [
    { title:'🧩 컴포넌트 준수', items: compResults },
    { title:'🎨 색상 준수',     items: colorResults },
    { title:'🔤 폰트 준수',     items: fontResults },
    { title:'📐 파일 구조',     items: structResults },
  ];
  var dc = G('fig-detail-cards');
  dc.innerHTML = cats.map(function(cat){
    var catPass = cat.items.filter(function(i){ return i.pass; }).length;
    var html = '<div class="card" style="margin-bottom:0">'
      +'<div class="ct" style="display:flex;justify-content:space-between">'
      +'<span>'+cat.title+'</span>'
      +'<span class="cat-score">'+catPass+'/'+cat.items.length+' 통과</span>'
      +'</div>';
    html += cat.items.map(function(item){
      var bClass = item.pass ? 'badge-pass' : (item.warn ? 'badge-warn' : 'badge-fail');
      var bText  = item.pass ? '통과'       : (item.warn ? '권장'      : '미흡');
      return '<div class="chk-item">'
        +'<div class="chk-label">'+item.label
        +(item.sub ? '<div class="chk-sub">'+item.sub+'</div>' : '')
        +(item.detail ? '<div class="chk-sub" style="color:#c47a00">⚠ '+item.detail+'</div>' : '')
        +'</div>'
        +'<span class="chk-badge '+bClass+'">'+bText+'</span>'
        +'</div>';
    }).join('');
    html += '</div>';
    return html;
  }).join('');

  toast('검사 완료! 종합 점수: '+score+'점');
  dbg('Figma KRDS 검사 완료. 점수: '+score);
}

// ── 초기화 ──────────────────────────────────
document.addEventListener('DOMContentLoaded', function(){
  dbg('초기화 시작. krdsAPI='+(window.krdsAPI?'OK':'없음'));

  // 탭
  ['single','batch','check','figma'].forEach(function(t){
    var b=G('tb-'+t); if(b) b.addEventListener('click',function(){ switchTab(t); });
  });

  // 단건
  var bc=G('btn-clr');  if(bc) bc.addEventListener('click',clearFile);
  var bv=G('btn-conv'); if(bv) bv.addEventListener('click',doConvert);
  var bs=G('btn-save'); if(bs) bs.addEventListener('click',doSave);
  var bt=G('btn-tochk');if(bt) bt.addEventListener('click',toCheck);

  // 미리보기 탭 전환
  ['after','before','report','code-a','code-b'].forEach(function(t){
    var b=G('ptb-'+t);
    if(b) b.addEventListener('click',function(){ activePrevTab(t); });
  });

  // 배치
  var db=G('dz-b');       if(db)  db.addEventListener('click',selectFolder);
  var bo=G('btn-outf');   if(bo)  bo.addEventListener('click',selectOutFolder);
  var bb=G('btn-batch');  if(bb)  bb.addEventListener('click',startBatch);
  var bbc=G('btn-bcancel');if(bbc) bbc.addEventListener('click',function(){ toast('취소'); });
  var boo=G('btn-opout'); if(boo) boo.addEventListener('click',function(){ if(S.outFolder) window.krdsAPI.showInFolder(S.outFolder); });

  // 검사
  var bck=G('btn-chk');   if(bck) bck.addEventListener('click',runCheck);
  var bcc=G('btn-chkclr');if(bcc) bcc.addEventListener('click',function(){ var t=G('chk-ta');if(t)t.value=''; });

  // Figma
  var bf=G('btn-fig'); if(bf) bf.addEventListener('click',startFigmaAnalysis);

  // F8 디버그
  document.addEventListener('keydown',function(e){
    if(e.key==='F8'){ var d=G('dbg'); if(d) d.style.display=d.style.display==='none'?'block':'none'; }
  });

  setupDrop();

  if(window.krdsAPI){
    window.krdsAPI.getAppVersion()
      .then(function(i){
        var e=G('app-ver');
        if(e) e.textContent='v'+i.version+' · KRDS_v1.0.0 Figma 기반';
        // 버전 툴팁
        if(e) e.title='v1.1.0 변경: 원본 디자인 보존 + KRDS 접근성 마크업만 추가';
      })
      .catch(function(){});
    window.krdsAPI.onBatchProgress(function(d){
      var pf=G('pf'),pc=G('pc2'),pp=G('pp'),pfl=G('pfile');
      if(pf) pf.style.width=d.percent+'%';
      if(pc) pc.textContent=d.current+'/'+d.total;
      if(pp) pp.textContent=d.percent+'%';
      if(pfl) pfl.textContent='처리 중: '+d.currentFile;
      var li=G('bi-'+d.index); if(li){ var sp=li.querySelector('.bs'); if(sp) sp.className='bs brun'; }
    });
  }

  dbg('초기화 완료');
});
