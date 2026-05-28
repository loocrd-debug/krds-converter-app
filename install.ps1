# KRDS Converter - Auto Installer (PowerShell)
# ASCII only. UTF-8 BOM encoded for Windows PowerShell compatibility.

$ErrorActionPreference = "Stop"
$ProgressPreference    = "SilentlyContinue"
$AppDir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$LogFile = Join-Path $AppDir "install_log.txt"

function Log($m){ Add-Content $LogFile "$(Get-Date -F 'HH:mm:ss')  $m" -Encoding UTF8 }
function OK($m) { Write-Host "  [OK] $m" -ForegroundColor Green;  Log "OK: $m" }
function ERR($m){ Write-Host "  [ERR] $m" -ForegroundColor Red;   Log "ERR: $m" }
function INFO($m){ Write-Host "  $m";                              Log "INFO: $m" }
function Step($n,$t){
  Clear-Host
  Write-Host ""
  Write-Host "  ==================================================" -ForegroundColor Cyan
  Write-Host "   [STEP $n / 4]  $t" -ForegroundColor Cyan
  Write-Host "  ==================================================" -ForegroundColor Cyan
  Write-Host ""; Log "--- STEP $n : $t ---"
}

"KRDS Converter Install Log" | Out-File $LogFile -Encoding UTF8
Log "Start: $(Get-Date) | Path: $AppDir"

$p=[Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if(-not $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){
  Write-Host "  Requesting admin..." -ForegroundColor Yellow
  Start-Process (Get-Process -Id $PID).Path `
    -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$($MyInvocation.MyCommand.Path)`"" `
    -Verb RunAs -Wait; exit
}

Clear-Host
Write-Host ""
Write-Host "  +====================================================+" -ForegroundColor Cyan
Write-Host "  |   KRDS Converter - Auto Installer                  |" -ForegroundColor Cyan
Write-Host "  |   KRDS_v1.0.0 Figma-based HTML Converter           |" -ForegroundColor Cyan
Write-Host "  +====================================================+" -ForegroundColor Cyan
Write-Host ""; Write-Host "  Path: $AppDir"; Write-Host ""
$ans = Read-Host "  Start? (Y/N)"
if($ans -notmatch "^[Yy]$"){ Log "Cancelled"; exit }

# STEP 1: Node.js
Step 1 "Checking Node.js..."
$env:Path = "C:\Program Files\nodejs;$($env:APPDATA)\npm;$env:Path"
$nodeExe = $null
@("C:\Program Files\nodejs\node.exe","C:\Program Files (x86)\nodejs\node.exe") | ForEach-Object {
  if(Test-Path $_){ $nodeExe=$_; return }
}
if(-not $nodeExe){ $f=Get-Command node -EA SilentlyContinue; if($f){ $nodeExe=$f.Source } }

if($nodeExe){
  $v=& $nodeExe --version 2>$null; OK "Node.js $v found."; Log "NodeFound=$v"
} else {
  INFO "Downloading Node.js v20.11.1..."
  $online=$false
  try{ Invoke-WebRequest -Uri "https://nodejs.org" -UseBasicParsing -TimeoutSec 8|Out-Null; $online=$true } catch{}
  if(-not $online){ ERR "No internet. Install Node.js from nodejs.org then re-run."; Read-Host "Enter"; exit 1 }
  $ver="20.11.1"; $msi="node-v$ver-x64.msi"
  $url="https://nodejs.org/dist/v$ver/$msi"
  $tmp=Join-Path $env:TEMP "krds_$(Get-Random)"
  New-Item -ItemType Directory -Path $tmp -Force|Out-Null
  $out=Join-Path $tmp $msi
  try{
    [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $url -OutFile $out -UseBasicParsing
  } catch { ERR "Download failed: $_"; Read-Host "Enter"; exit 1 }
  $proc=Start-Process msiexec -ArgumentList "/i `"$out`" /qn /norestart ADDLOCAL=ALL" -Wait -PassThru
  Remove-Item $tmp -Recurse -Force -EA SilentlyContinue
  if($proc.ExitCode -ne 0 -and $proc.ExitCode -ne 3010){
    ERR "Install failed (code=$($proc.ExitCode))"; Read-Host "Enter"; exit 1
  }
  $env:Path=[System.Environment]::GetEnvironmentVariable("Path","Machine")+";"+[System.Environment]::GetEnvironmentVariable("Path","User")
  $nodeExe="C:\Program Files\nodejs\node.exe"
  if(-not(Test-Path $nodeExe)){ ERR "node.exe not found. Restart PC and retry."; Read-Host; exit 1 }
  $v=& $nodeExe --version 2>$null; OK "Node.js $v installed."
}
$nodeDir=Split-Path $nodeExe
$npmCmd=Join-Path $nodeDir "npm.cmd"
$env:Path="$nodeDir;$($env:APPDATA)\npm;$env:Path"

# STEP 2: npm packages
Step 2 "Installing packages (Electron + cheerio + krds-uiux)..."
Set-Location $AppDir
$proc=Start-Process -FilePath $npmCmd -ArgumentList "install --no-audit --no-fund" `
  -WorkingDirectory $AppDir -Wait -PassThru -NoNewWindow
if($proc.ExitCode -ne 0){ ERR "npm install failed ($($proc.ExitCode))"; Read-Host; exit 1 }
$ebin=Join-Path $AppDir "node_modules\.bin\electron.cmd"
if(-not(Test-Path $ebin)){
  INFO "Installing Electron separately..."
  Start-Process -FilePath $npmCmd -ArgumentList "install electron --save --no-audit" `
    -WorkingDirectory $AppDir -Wait -NoNewWindow
}
if(Test-Path $ebin){ OK "Packages installed." } else { ERR "Electron not found."; Read-Host; exit 1 }


# STEP 2.5: npm install 후 src 파일 보호 (중요: 덮어쓰기 방지)
Write-Host "  [OK] npm install 완료. src 파일 버전 확인 중..." -ForegroundColor Green
$converterFile = Join-Path $AppDir "src\engine\converter.js"
if (Test-Path $converterFile) {
    $content = Get-Content $converterFile -Raw
    if ($content -notmatch 'cheerio 없음|v2 - 순수 JS') {
        Write-Host "  [WARN] converter.js 가 이전 버전입니다. 최신 버전이 필요합니다." -ForegroundColor Yellow
    } else {
        Write-Host "  [OK] converter.js 최신 버전 확인" -ForegroundColor Green
    }
}

# STEP 3: KRDS assets
Step 3 "Copying KRDS assets..."
$css=Join-Path $AppDir "src\renderer\assets\krds\krds.min.css"
if(Test-Path $css){ OK "Assets already exist." }
else {
  $r=& $nodeExe (Join-Path $AppDir "scripts\copy-krds-assets.js") 2>&1
  Log "KrdsCopy: $r"
  if(Test-Path $css){ OK "Assets copied." }
  else { Write-Host "  [WARN] Asset copy failed - will use CDN fallback." -ForegroundColor Yellow }
}

# STEP 4: Shortcuts
Step 4 "Creating shortcuts..."
$launcherBat=Join-Path $AppDir "KRDS_Run.bat"
$bat="@echo off`r`n"
$bat+="set `"PATH=C:\Program Files\nodejs;%APPDATA%\npm;%PATH%`"`r`n"
$bat+="cd /d `"$AppDir`"`r`n"
$bat+="set `"E=$ebin`"`r`n"
$bat+="if exist `"%E%`" (`r`n    `"%E%`" .`r`n) else (`r`n    echo ERROR: Electron not found. Run install.bat again.`r`n    pause`r`n)`r`n"
[System.IO.File]::WriteAllText($launcherBat,$bat,[System.Text.Encoding]::ASCII)
OK "Launcher: KRDS_Run.bat"

try {
  $ws=New-Object -ComObject WScript.Shell
  $lnk=$ws.CreateShortcut($ws.SpecialFolders('Desktop')+'\KRDS Converter.lnk')
  $lnk.TargetPath=$launcherBat; $lnk.WorkingDirectory=$AppDir; $lnk.Save()
  OK "Desktop shortcut created."
} catch { Write-Host "  [WARN] Shortcut failed: $_" -ForegroundColor Yellow }

try {
  $sm=[System.Environment]::GetFolderPath("Programs")
  $lnk2=$ws.CreateShortcut("$sm\KRDS Converter.lnk")
  $lnk2.TargetPath=$launcherBat; $lnk2.WorkingDirectory=$AppDir; $lnk2.Save()
  OK "Start menu registered."
} catch {}

Clear-Host
Write-Host ""
Write-Host "  +====================================================+" -ForegroundColor Green
Write-Host "  |   Installation Complete!                           |" -ForegroundColor Green
Write-Host "  |   Double-click 'KRDS Converter' on Desktop.        |" -ForegroundColor Green
Write-Host "  +====================================================+" -ForegroundColor Green
Write-Host ""; Write-Host "  Path: $AppDir"; Write-Host "  Done: $(Get-Date -F 'yyyy-MM-dd HH:mm:ss')"
Write-Host ""; Log "Complete: $(Get-Date)"

$run=Read-Host "  Launch now? (Y/N)"
if($run -match "^[Yy]$"){ Start-Process $launcherBat; Log "LaunchNow" }
Write-Host "  Closing in 5 sec..." -ForegroundColor Gray
Start-Sleep 5
