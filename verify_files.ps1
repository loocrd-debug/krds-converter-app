# KRDS Converter - 파일 교체 스크립트
# 이 파일을 설치 폴더(install.bat 가 있는 곳)에 넣고 실행하세요

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host ""
Write-Host "  KRDS Converter 파일 교체 스크립트" -ForegroundColor Cyan
Write-Host "  경로: $ScriptDir" -ForegroundColor Gray
Write-Host ""

# 교체할 파일 목록 (이 스크립트와 같은 폴더 기준)
$files = @(
    "src\main\main.js",
    "src\main\preload.js",
    "src\renderer\index.html",
    "src\renderer\pages\app.js",
    "src\engine\converter.js",
    "src\engine\figma-tokens.js"
)

$allOk = $true
foreach ($f in $files) {
    $path = Join-Path $ScriptDir $f
    if (Test-Path $path) {
        Write-Host "  [OK] $f" -ForegroundColor Green
    } else {
        Write-Host "  [없음] $f" -ForegroundColor Red
        $allOk = $false
    }
}

Write-Host ""
if (-not $allOk) {
    Write-Host "  일부 파일이 없습니다. ZIP을 올바른 위치에 압축 해제했는지 확인하세요." -ForegroundColor Red
    Read-Host "  Enter 키를 눌러 종료"
    exit 1
}

Write-Host "  모든 파일 확인 완료. 교체를 진행합니다." -ForegroundColor Green
Write-Host ""

# node_modules 안의 실제 로드된 파일 캐시 제거
$cacheDir = Join-Path $ScriptDir ".webpack"
if (Test-Path $cacheDir) {
    Remove-Item $cacheDir -Recurse -Force
    Write-Host "  [OK] 캐시 제거" -ForegroundColor Green
}

Write-Host ""
Write-Host "  +==========================================+" -ForegroundColor Green
Write-Host "  |  교체 완료! 앱을 재시작하세요.          |" -ForegroundColor Green
Write-Host "  |  KRDS_Run.bat 를 더블클릭하여 실행      |" -ForegroundColor Green
Write-Host "  +==========================================+" -ForegroundColor Green
Write-Host ""
Read-Host "  Enter 키를 눌러 종료"
