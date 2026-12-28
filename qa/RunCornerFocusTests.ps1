# SPDX-License-Identifier: MPL-2.0
param(
  [string]$AppPath = (Join-Path $PSScriptRoot '..\release\Forestime.exe'),
  [string]$OutputDirectory = (Join-Path $PSScriptRoot ('focus-check-' + [Guid]::NewGuid().ToString('N')))
)
$ErrorActionPreference = 'Stop'
$target = [IO.Path]::GetFullPath($OutputDirectory)
if (Test-Path -LiteralPath $target) { throw 'Use a new test output directory.' }
New-Item -ItemType Directory -Path $target | Out-Null
$dependency = Join-Path $target 'Forestime.exe'
Copy-Item -LiteralPath $AppPath -Destination $dependency
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$runner = Join-Path $target 'CornerFocusTests.exe'
$compilerArgs = @('/nologo','/target:exe','/optimize+','/codepage:65001',('/out:' + $runner),('/reference:' + $dependency))
foreach ($assembly in @('System.dll','System.Core.dll','System.Xaml.dll','System.Runtime.Serialization.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll')) {
  $compilerArgs += '/reference:' + (Join-Path $framework $assembly)
}
$compilerArgs += Join-Path $PSScriptRoot 'CornerFocusTests.cs'
& (Join-Path $framework 'csc.exe') @compilerArgs
if ($LASTEXITCODE -ne 0) { throw 'Focus test compilation failed.' }
& $runner (Join-Path $target 'profile')
if ($LASTEXITCODE -ne 0) { throw 'Focus test failed.' }
