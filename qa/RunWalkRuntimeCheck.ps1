# SPDX-License-Identifier: MPL-2.0
param(
    [string]$AppPath = (Join-Path $PSScriptRoot '..\release\Forestime.exe'),
    [string]$OutputDirectory = (Join-Path $PSScriptRoot ('walk-check-' + [Guid]::NewGuid().ToString('N')))
)
$ErrorActionPreference = 'Stop'
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$app = (Resolve-Path -LiteralPath $AppPath).Path
$stage = [IO.Path]::GetFullPath($OutputDirectory)
if (Test-Path -LiteralPath $stage) { throw 'Use a new test output directory.' }
New-Item -ItemType Directory -Path $stage | Out-Null
$dependency = Join-Path $stage 'Forestime.exe'
$test = Join-Path $stage 'WalkRuntimeCheck.exe'
Copy-Item -LiteralPath $app -Destination $dependency
$refs = 'System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Xaml.dll','System.Web.Extensions.dll','System.Runtime.Serialization.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll'
$arguments = @('/nologo','/target:exe','/platform:anycpu','/codepage:65001',('/out:' + $test),('/reference:' + $dependency))
foreach ($r in $refs) { $arguments += '/reference:' + (Join-Path $framework $r) }
try {
  & (Join-Path $framework 'csc.exe') @arguments (Join-Path $PSScriptRoot 'WalkRuntimeCheck.cs')
  if ($LASTEXITCODE -ne 0) { throw 'WebView2 test compilation failed.' }
  & $test $stage
  if ($LASTEXITCODE -ne 0) { throw 'WebView2 rendering test failed.' }
} finally {
  foreach ($file in $test,$dependency) {
    if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file -Force }
  }
}
