# SPDX-License-Identifier: MPL-2.0
param(
    [string]$AppPath = (Join-Path $PSScriptRoot '..\release\Forestime.exe'),
    [string]$OutputDirectory = ''
)
$ErrorActionPreference = 'Stop'
$app = (Resolve-Path -LiteralPath $AppPath).Path
if ([System.String]::IsNullOrWhiteSpace($OutputDirectory)) {
    $OutputDirectory = Join-Path $PSScriptRoot ('mini-test-' + [Guid]::NewGuid().ToString('N'))
}
$output = [System.IO.Path]::GetFullPath($OutputDirectory)
if (Test-Path -LiteralPath $output) { throw 'The test output directory already exists.' }
New-Item -ItemType Directory -Path $output | Out-Null
Copy-Item -LiteralPath $app -Destination (Join-Path $output 'Forestime.exe')
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$references = @('System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll',
    'System.Runtime.Serialization.dll','System.Xml.dll','System.Xaml.dll',
    'WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll')
$arguments = @('/nologo','/target:exe','/platform:anycpu','/codepage:65001',
    ('/out:' + (Join-Path $output 'MiniWindowIntegrationTests.exe')),
    ('/reference:' + (Join-Path $output 'Forestime.exe')))
foreach ($reference in $references) { $arguments += '/reference:' + (Join-Path $framework $reference) }
$arguments += Join-Path $PSScriptRoot 'MiniWindowIntegrationTests.cs'
& $compiler @arguments
if ($LASTEXITCODE -ne 0) { throw 'Mini window test compilation failed.' }
& (Join-Path $output 'MiniWindowIntegrationTests.exe') (Join-Path $output 'profile')
if ($LASTEXITCODE -ne 0) { throw 'Mini window integration test failed.' }
Write-Output ('Test output: ' + $output)
