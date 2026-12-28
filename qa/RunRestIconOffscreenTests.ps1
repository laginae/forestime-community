# SPDX-License-Identifier: MPL-2.0
param(
    [string]$AppPath = (Join-Path $PSScriptRoot '..\release\Forestime.exe'),
    [string]$OutputDirectory = ''
)
$ErrorActionPreference = 'Stop'
$app = (Resolve-Path -LiteralPath $AppPath).Path
if ([System.String]::IsNullOrWhiteSpace($OutputDirectory)) {
    $OutputDirectory = Join-Path $PSScriptRoot ('rest-icon-test-' + [Guid]::NewGuid().ToString('N'))
}
$output = [System.IO.Path]::GetFullPath($OutputDirectory)
if (Test-Path -LiteralPath $output) { throw 'The test output directory already exists.' }
New-Item -ItemType Directory -Path $output | Out-Null
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$references = @('System.dll','System.Core.dll','System.Xaml.dll',
    'WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll')
$arguments = @('/nologo','/target:exe','/platform:anycpu','/codepage:65001',
    ('/out:' + (Join-Path $output 'RestIconOffscreenTests.exe')))
foreach ($reference in $references) { $arguments += '/reference:' + (Join-Path $framework $reference) }
$arguments += Join-Path $PSScriptRoot 'RestIconOffscreenTests.cs'
& $compiler @arguments
if ($LASTEXITCODE -ne 0) { throw 'Offscreen test compilation failed.' }
& (Join-Path $output 'RestIconOffscreenTests.exe') $app (Join-Path $output 'previews')
if ($LASTEXITCODE -ne 0) { throw 'Offscreen icon test failed.' }
Write-Output ('Test output: ' + $output)
