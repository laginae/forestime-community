# SPDX-License-Identifier: MPL-2.0
param([Parameter(Mandatory=$true)][string]$App,[Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference = "Stop"
if(Test-Path -LiteralPath $Destination){throw 'Select a fresh output directory'}
$folder=(New-Item -ItemType Directory -Path $Destination).FullName
Copy-Item -LiteralPath $App -Destination (Join-Path $folder 'Forestime.exe')
$framework=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$opts=@('/nologo','/target:exe','/codepage:65001',('/out:'+$folder+'\FocusChecks.exe'),('/reference:'+$folder+'\Forestime.exe'))
foreach($name in 'System','System.Core','System.Drawing','System.Runtime.Serialization','System.Windows.Forms','System.Xaml','System.Net.Http','WPF\PresentationCore','WPF\PresentationFramework','WPF\WindowsBase'){
 $opts+='/reference:'+(Join-Path $framework ($name+'.dll'))
}
& (Join-Path $framework 'csc.exe') @opts (Join-Path $PSScriptRoot 'FocusChecks.cs')
if($LASTEXITCODE){throw 'focus checks compile failed'}
& (Join-Path $folder 'FocusChecks.exe') $folder
if($LASTEXITCODE){throw 'focus checks failed'}
$session=Join-Path $folder 'SessionChecks.exe'
& (Join-Path $framework 'csc.exe') /nologo /target:exe /codepage:65001 "/out:$session" "/reference:$folder\Forestime.exe" /r:System.Web.Extensions.dll /r:System.Runtime.Serialization.dll /r:System.Net.Http.dll (Join-Path $PSScriptRoot '../CoachChecks/Session.cs')
if($LASTEXITCODE){throw 'session checks compile failed'}
& $session
if($LASTEXITCODE){throw 'session checks failed'}
