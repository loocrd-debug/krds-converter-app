'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs   = require('fs');
const os   = require('os');

const isDev = process.argv.includes('--dev');
let mainWin = null;

function createWindow() {
  mainWin = new BrowserWindow({
    width: 1200, height: 780, minWidth: 960, minHeight: 600,
    title: 'BND KRDS Converter',
    backgroundColor: '#f4f5f6',
    webPreferences: {
      preload:            path.join(__dirname, 'preload.js'),
      contextIsolation:   true,
      nodeIntegration:    false,
      navigateOnDragDrop: false,
      webviewTag:         false,
    },
  });
  mainWin.loadFile(path.join(__dirname, '../renderer/index.html'));
  if (isDev) mainWin.webContents.openDevTools();
  mainWin.webContents.on('will-navigate', e => e.preventDefault());
  mainWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

function findHtmlFiles(dir, root) {
  root = root || dir;
  let list = [];
  try {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
      const full = path.join(dir, e.name);
      if (e.isDirectory() && !e.name.startsWith('krds_output'))
        list = list.concat(findHtmlFiles(full, root));
      else if (/\.(html|htm)$/i.test(e.name))
        list.push({ name: e.name, path: full, rootFolder: root, size: fs.statSync(full).size });
    });
  } catch (e) { /* skip */ }
  return list;
}

// ── IPC 핸들러 ────────────────────────────────
ipcMain.handle('dialog:openFile', async () => {
  const r = await dialog.showOpenDialog(mainWin, {
    title: 'HTML 파일 선택',
    filters: [{ name: 'HTML', extensions: ['html','htm'] }],
    properties: ['openFile'],
  });
  if (r.canceled || !r.filePaths.length) return null;
  const fp = r.filePaths[0];
  return { filePath: fp, fileName: path.basename(fp), content: fs.readFileSync(fp, 'utf-8') };
});

ipcMain.handle('file:convert', async (_, { content, filePath, options }) => {
  try {
    const { KRDSConverter } = require('../engine/converter');
    const conv = new KRDSConverter(options || {});
    const converted = await conv.convert(content, filePath || '');
    return { success: true, converted };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

// ★ 핵심 수정: check 함수를 제거하고 직렬화 가능한 순수 객체만 반환
ipcMain.handle('file:validate', (_, html) => {
  try {
    const { validateKRDS } = require('../engine/converter');
    const raw = validateKRDS(html);
    // check 함수 제거 - IPC는 JSON 직렬화만 가능
    return {
      score: raw.score,
      pass:  raw.pass,
      total: raw.total,
      results: raw.results.map(r => ({
        id:    r.id,
        cat:   r.cat,
        label: r.label,
        pass:  r.pass,
        // check 함수는 제외
      })),
    };
  } catch (e) {
    return { error: e.message, score: 0, pass: 0, total: 0, results: [] };
  }
});

// ★ 신규: 변환 후 접근성 리포트 생성
ipcMain.handle('file:a11yReport', (_, { original, converted }) => {
  try {
    // 접근성 개선 항목 비교 분석
    const checks = [
      // WCAG 원칙별 분류
      { id:'lang',          cat:'인식',    label:'언어 속성 (lang="ko")',          wcag:'3.1.1',
        before: !/<html[^>]*lang=/i.test(original),
        after:  /<html[^>]*lang=/i.test(converted) },
      { id:'charset',       cat:'인식',    label:'문자셋 선언 (charset=UTF-8)',    wcag:'',
        before: !/<meta[^>]*charset/i.test(original),
        after:  /<meta[^>]*charset/i.test(converted) },
      { id:'viewport',      cat:'인식',    label:'뷰포트 메타 태그',              wcag:'',
        before: !/<meta[^>]*viewport/i.test(original),
        after:  /<meta[^>]*viewport/i.test(converted) },
      { id:'img_alt',       cat:'인식',    label:'이미지 대체 텍스트 (alt)',       wcag:'1.1.1',
        before: /<img(?![^>]*\balt=)[^>]*>/i.test(original),
        after:  !/<img(?![^>]*\balt=)[^>]*>/i.test(converted) },
      { id:'color_warn',    cat:'인식',    label:'색상 대비 경고 확인',            wcag:'1.4.3',
        before: false,
        after:  converted.includes('[A11Y 색상대비 경고]') },
      { id:'skip_link',     cat:'운용',    label:'건너뛰기 링크',                 wcag:'2.4.1',
        before: !original.includes('krds-skip-link'),
        after:  converted.includes('krds-skip-link') },
      { id:'focus',         cat:'운용',    label:'키보드 포커스 인디케이터',       wcag:'2.4.7',
        before: !original.includes('focus-visible'),
        after:  converted.includes('focus-visible') },
      { id:'keyboard',      cat:'운용',    label:'클릭 가능 div → 키보드 접근',   wcag:'2.1.1',
        before: /onclick=/i.test(original),
        after:  !converted.includes('onclick=') || converted.includes('onkeydown=') },
      { id:'new_window',    cat:'운용',    label:'새 창 열림 안내',               wcag:'3.2.2',
        before: /target=["']_blank/i.test(original) && !original.includes('새 창'),
        after:  !(/target=["']_blank/i.test(converted)) || converted.includes('새 창에서 열림') },
      { id:'title',         cat:'이해',    label:'페이지 제목 (title)',           wcag:'2.4.2',
        before: !/<title[^>]*>[^<]/i.test(original),
        after:  /<title[^>]*>[^<]/i.test(converted) },
      { id:'landmark',      cat:'이해',    label:'랜드마크 역할 (banner/main 등)', wcag:'1.3.6',
        before: !original.includes('role="main"') && !original.includes('role="banner"'),
        after:  converted.includes('role="main"') || converted.includes('role="banner"') },
      { id:'heading',       cat:'이해',    label:'heading 계층 구조',             wcag:'1.3.1',
        before: !/<h1[^>]*>/i.test(original),
        after:  /<h1[^>]*>/i.test(converted) || converted.includes('[A11Y 경고]') },
      { id:'label',         cat:'이해',    label:'폼 레이블 (aria-label)',        wcag:'1.3.1',
        before: !original.includes('aria-label'),
        after:  converted.includes('aria-label') },
      { id:'required',      cat:'이해',    label:'필수 입력 표시 (aria-required)','wcag':'1.3.1',
        before: /\brequired\b/i.test(original) && !original.includes('aria-required'),
        after:  !(/\brequired\b/i.test(converted) && !converted.includes('aria-required')) },
      { id:'dialog',        cat:'견고',    label:'다이얼로그 ARIA (role="dialog")', wcag:'4.1.2',
        before: /class=["'][^"']*(?:modal|dialog)[^"']*["']/i.test(original) && !original.includes('role="dialog"'),
        after:  !(/class=["'][^"']*(?:modal|dialog)[^"']*["']/i.test(converted)) || converted.includes('role="dialog"') },
      { id:'live_region',   cat:'견고',    label:'동적 콘텐츠 aria-live',         wcag:'4.1.3',
        before: /class=["'][^"']*(?:alert|toast)[^"']*["']/i.test(original) && !original.includes('aria-live'),
        after:  !(/class=["'][^"']*(?:alert|toast)[^"']*["']/i.test(converted)) || converted.includes('aria-live') },
      { id:'svg_hidden',    cat:'견고',    label:'장식 SVG aria-hidden',          wcag:'4.1.2',
        before: /<svg/i.test(original) && !original.includes('aria-hidden'),
        after:  !/<svg(?![^>]*aria-hidden)/i.test(converted) || converted.includes('aria-hidden="true"') },
      { id:'table_caption', cat:'견고',    label:'테이블 caption',                wcag:'1.3.1',
        before: /<table/i.test(original) && !/<caption/i.test(original),
        after:  !/<table/i.test(converted) || /<caption/i.test(converted) },
      { id:'th_scope',      cat:'견고',    label:'테이블 헤더 scope 속성',        wcag:'1.3.1',
        before: /<th(?![^>]*scope)[^>]*>/i.test(original),
        after:  !/<th(?![^>]*scope)[^>]*>/i.test(converted) },
      // KRDS 컴포넌트 변환
      { id:'masthead',      cat:'KRDS',    label:'공식 전자정부 배너',            wcag:'',
        before: !original.includes('krds-masthead'),
        after:  converted.includes('krds-masthead') },
      { id:'krds_btn',      cat:'KRDS',    label:'버튼 KRDS 컴포넌트',           wcag:'',
        before: !original.includes('krds-btn'),
        after:  converted.includes('krds-btn') },
      { id:'krds_input',    cat:'KRDS',    label:'입력 필드 KRDS 컴포넌트',      wcag:'',
        before: !original.includes('krds-input'),
        after:  converted.includes('krds-input') },
      { id:'krds_table',    cat:'KRDS',    label:'테이블 KRDS 컴포넌트',         wcag:'',
        before: !original.includes('krds-table-wrap'),
        after:  converted.includes('krds-table-wrap') },
    ];

    // "개선된" 항목 = before가 문제였고 after가 해결된 것
    const improved = checks.filter(c => c.before && c.after);
    const already  = checks.filter(c => !c.before);   // 원본도 이미 OK
    const notFixed = checks.filter(c => c.before && !c.after); // 미해결

    const score = Math.round((improved.length + already.length) / checks.length * 100);

    return {
      score,
      total:    checks.length,
      improved: improved.length,
      already:  already.length,
      notFixed: notFixed.length,
      checks: checks.map(c => ({
        id:      c.id,
        cat:     c.cat,
        label:   c.label,
        wcag:    c.wcag || '',
        status:  c.before && c.after  ? 'improved' :  // 변환으로 개선됨
                 !c.before            ? 'already'  :  // 원본도 이미 OK
                                        'notFixed',   // 미해결
      })),
    };
  } catch (e) {
    return { error: e.message, score: 0, total: 0, improved: 0, already: 0, notFixed: 0, checks: [] };
  }
});

ipcMain.handle('file:save', async (_, { defaultName, content }) => {
  const r = await dialog.showSaveDialog(mainWin, {
    title: '변환 파일 저장',
    defaultPath: defaultName || 'converted_krds.html',
    filters: [{ name: 'HTML', extensions: ['html'] }],
  });
  if (r.canceled || !r.filePath) return { success: false };
  fs.writeFileSync(r.filePath, content, 'utf-8');
  return { success: true, filePath: r.filePath };
});

ipcMain.handle('dialog:openFolder', async () => {
  const r = await dialog.showOpenDialog(mainWin, {
    title: '폴더 선택', properties: ['openDirectory'],
  });
  if (r.canceled || !r.filePaths.length) return null;
  const fp = r.filePaths[0];
  const files = findHtmlFiles(fp);
  return { folderPath: fp, htmlFiles: files, count: files.length };
});

ipcMain.handle('dialog:saveFolder', async () => {
  const r = await dialog.showOpenDialog(mainWin, {
    title: '저장 폴더 선택', properties: ['openDirectory','createDirectory'],
  });
  if (r.canceled || !r.filePaths.length) return null;
  return r.filePaths[0];
});

ipcMain.handle('batch:convert', async (event, { htmlFiles, outputFolder, options }) => {
  const { KRDSConverter } = require('../engine/converter');
  const conv = new KRDSConverter(options || {});
  const results = [];
  let ok = 0, fail = 0;
  for (let i = 0; i < htmlFiles.length; i++) {
    const f = htmlFiles[i];
    try {
      const original  = fs.readFileSync(f.path, 'utf-8');
      const converted = await conv.convert(original, f.path);
      const rel    = path.relative(f.rootFolder, f.path);
      const out    = path.join(outputFolder, rel);
      const outDir = path.dirname(out);
      if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(out, converted, 'utf-8');
      results.push({ name: f.name, status: 'success', outPath: out });
      ok++;
    } catch (e) {
      results.push({ name: f.name, status: 'fail', error: e.message });
      fail++;
    }
    event.sender.send('batch:progress', {
      current: i+1, total: htmlFiles.length,
      percent: Math.round((i+1)/htmlFiles.length*100),
      currentFile: f.name, index: i,
    });
  }
  return { results, successCount: ok, failCount: fail, total: htmlFiles.length };
});

ipcMain.handle('shell:showItem', (_, p) => shell.showItemInFolder(p));
ipcMain.handle('app:version',   () => ({ version: app.getVersion(), platform: os.platform() }));

ipcMain.handle('file:readByPath', (_, filePath) => {
  try {
    const content  = fs.readFileSync(filePath, 'utf-8');
    const fileName = path.basename(filePath);
    const size     = fs.statSync(filePath).size;
    return { success: true, content, fileName, filePath, size };
  } catch (e) {
    return { success: false, error: e.message };
  }
});
