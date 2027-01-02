# SPDX-License-Identifier: MPL-2.0
param(
    [Parameter(Mandatory=$true)][string]$App,
    [string]$Destination,
    [string]$Run
)
# Hidden WPF checks. All fixtures and screenshots use a new local folder.
$ErrorActionPreference='Stop'
$exe=(Resolve-Path -LiteralPath $App).Path
if ([string]::IsNullOrWhiteSpace($Destination)) {
    $Destination=Join-Path $PSScriptRoot ('calendar-check-'+[Guid]::NewGuid().ToString('N'))
}
if ($Run) {
    if ($Run -cnotmatch '^[A-Za-z0-9_-]+$'){throw 'Invalid calendar check label.'}
    $Destination=Join-Path $Destination $Run
}
$dest=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
if (Test-Path -LiteralPath $dest){throw 'Choose a new calendar check directory.'}
[void](New-Item -Path $dest -ItemType Directory)
$runner=Join-Path $dest 'CalendarChecks.exe'
$dep=Join-Path $dest 'Forestime.exe'
Copy-Item -LiteralPath $exe -Destination $dep
$framework=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$refs=@('System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Xaml.dll','System.Runtime.Serialization.dll','System.Net.Http.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll')
$arguments=@('/nologo','/target:exe','/platform:anycpu','/codepage:65001',('/out:'+$runner),('/reference:'+$dep))
foreach ($ref in $refs) { $arguments += '/reference:' + (Join-Path $framework $ref) }
$arguments += (Join-Path $PSScriptRoot 'CalendarChecks.cs')
& (Join-Path $framework 'csc.exe') @arguments
if ($LASTEXITCODE -ne 0) { throw 'Cannot compile calendar checks.' }
& $runner $dest
if ($LASTEXITCODE -ne 0) { throw 'Calendar checks failed.' }
