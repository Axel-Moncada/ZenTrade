# Compila el Add-On contra las DLL de NinjaTrader 8 y ejecuta Harness.cs. No toca la instalación de NinjaTrader.
# Uso: powershell -ExecutionPolicy Bypass -File integrations\ninjatrader\test\check.ps1
$ErrorActionPreference = 'Stop'
$nt = 'C:\Program Files\NinjaTrader 8\bin'
$fx = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$out = Join-Path $env:TEMP 'zentrade-sync-check'
New-Item -ItemType Directory -Force $out | Out-Null

$refs = @("$nt\NinjaTrader.Core.dll", "$nt\NinjaTrader.Gui.dll", 'System.Net.Http.dll', 'System.Web.Extensions.dll', 'System.Xaml.dll',
  "$fx\WPF\WindowsBase.dll", "$fx\WPF\PresentationCore.dll", "$fx\WPF\PresentationFramework.dll", "$fx\WPF\UIAutomationProvider.dll") |
  ForEach-Object { "/reference:$_" }
& "$fx\csc.exe" /nologo /platform:x64 /target:exe "/out:$out\harness.exe" $refs "$PSScriptRoot\..\ZenTradeSync.cs" "$PSScriptRoot\Harness.cs"
if ($LASTEXITCODE -ne 0) { exit 1 }
& "$out\harness.exe"
exit $LASTEXITCODE
