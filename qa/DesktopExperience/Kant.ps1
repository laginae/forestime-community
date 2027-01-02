# SPDX-License-Identifier: MPL-2.0
param(
    [Parameter(Mandatory=$true)][string]$App,
    [Parameter(Mandatory=$true)][string]$Destination
)
$ErrorActionPreference='Stop'
$inputFile=(Resolve-Path -LiteralPath $App).Path
$folder=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
if(Test-Path -LiteralPath $folder){throw 'Use a new empty destination for the probe.'}
New-Item -ItemType Directory -Path $folder | Out-Null
$binary=Join-Path $folder 'Forestime.exe'
Copy-Item -LiteralPath $inputFile -Destination $binary
$hash=(Get-FileHash -LiteralPath $binary -Algorithm SHA256).Hash
if($hash -ne (Get-FileHash -LiteralPath $inputFile -Algorithm SHA256).Hash){throw 'Copied binary differs.'}
$fx=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$runner=Join-Path $folder 'SageHostChecks.exe'
$options=@('/nologo','/target:exe','/platform:anycpu','/codepage:65001',('/out:'+$runner),('/reference:'+$binary))
foreach ($r in 'System.dll','System.Core.dll','System.Xaml.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Net.Http.dll','System.Web.Extensions.dll','System.Security.dll','System.Runtime.Serialization.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll') {
    $options+=('/reference:'+(Join-Path $fx $r))
}
$options+=(Join-Path $PSScriptRoot 'KantChecks.cs')
& (Join-Path $fx 'csc.exe') @options
if($LASTEXITCODE){throw 'QA compilation failed.'}
Write-Output "tested binary $hash"
& $runner $folder 2>&1 | Tee-Object -FilePath (Join-Path $folder 'checks.log')
if($LASTEXITCODE){throw 'Sage host check failed.'}
