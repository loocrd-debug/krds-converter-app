# KRDS Converter Uninstall
$AppDir=Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host ''; Write-Host '  Uninstall KRDS Converter?' -ForegroundColor Yellow
$a=Read-Host '  Continue? (Y/N)'
if($a -notmatch '^[Yy]$'){ exit }
$d=[System.Environment]::GetFolderPath('Desktop')
$pm=[System.Environment]::GetFolderPath('Programs')
@("$d\KRDS Converter.lnk","$pm\KRDS Converter.lnk") | ForEach-Object {
  if(Test-Path $_){ Remove-Item $_ -Force; Write-Host "  [OK] Removed: $_" -ForegroundColor Green }
}
@('KRDS_Run.bat') | ForEach-Object {
  $p=Join-Path $AppDir $_; if(Test-Path $p){ Remove-Item $p -Force }
}
Write-Host ''; Write-Host '  Done. Please delete the folder manually:' -ForegroundColor Green
Write-Host "  $AppDir" -ForegroundColor Gray; Write-Host ''
Read-Host '  Press Enter'
