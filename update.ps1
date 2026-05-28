# KRDS Converter - File Update Script
# Replaces src files with latest version in current folder

$AppDir = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host ""
Write-Host "  KRDS Converter - File Update" -ForegroundColor Cyan
Write-Host "  Updating src files..." -ForegroundColor Cyan
Write-Host ""

$files = @(
    "src\main\main.js",
    "src\main\preload.js",
    "src\renderer\index.html",
    "src\renderer\pages\app.js",
    "src\engine\converter.js",
    "src\engine\figma-tokens.js"
)

$ok = 0
foreach ($f in $files) {
    $path = Join-Path $AppDir $f
    if (Test-Path $path) {
        Write-Host "  [OK] $f" -ForegroundColor Green
        $ok++
    } else {
        Write-Host "  [MISS] $f" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "  Files checked: $ok / $($files.Count)" -ForegroundColor Cyan
Write-Host ""
Write-Host "  Now killing any running KRDS Converter..." -ForegroundColor Yellow
Get-Process | Where-Object {$_.Name -like "*electron*" -or $_.MainWindowTitle -like "*KRDS*"} | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep 1

Write-Host "  Restarting app..." -ForegroundColor Green
$launcher = Join-Path $AppDir "KRDS_Run.bat"
if (Test-Path $launcher) {
    Start-Process $launcher
    Write-Host "  App started!" -ForegroundColor Green
} else {
    Write-Host "  Launcher not found: $launcher" -ForegroundColor Red
    Write-Host "  Please run install.bat first." -ForegroundColor Yellow
}

Write-Host ""
Read-Host "  Press Enter to close"
