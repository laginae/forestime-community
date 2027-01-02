# SPDX-License-Identifier: MPL-2.0
param([Parameter(Mandatory=$true)][string]$Binary,[Parameter(Mandatory=$true)][string]$OutputDirectory,[string]$CompatibilityBinary)
$ErrorActionPreference='Stop'
$target=New-Item -ItemType Directory -Path $OutputDirectory
$fw=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
$bin=Join-Path $target.FullName 'Forestime.exe'
Copy-Item -LiteralPath $Binary -Destination $bin
$opts=@('/nologo','/target:exe','/codepage:65001',('/reference:'+$bin),('/out:'+(Join-Path $target.FullName 'offline.exe')))
foreach($r in 'System.Drawing.dll','System.Windows.Forms.dll','System.Net.Http.dll','System.Web.Extensions.dll','System.Runtime.Serialization.dll','System.Security.dll','WPF\PresentationFramework.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','System.Xaml.dll','System.IO.Compression.dll','System.IO.Compression.FileSystem.dll'){
 $opts+=('/reference:'+(Join-Path $fw $r))
}
& "$fw\csc.exe" @opts (Join-Path $PSScriptRoot 'Offline.cs')
if($LASTEXITCODE){throw 'Training verification build failed'}
$baseline=@()
if($CompatibilityBinary){$baseline+=((Resolve-Path -LiteralPath $CompatibilityBinary).Path)}
else{Write-Output 'SKIP v1.80 downgrade. Pass -CompatibilityBinary for release checks.'}
Push-Location -LiteralPath (Resolve-Path "$PSScriptRoot/../..")
try{
 & (Join-Path $target.FullName 'offline.exe') $target.FullName @baseline | Out-File (Join-Path $target.FullName 'offline.log') -Encoding utf8
 Get-Content -Encoding utf8 (Join-Path $target.FullName 'offline.log') -Tail 3
 if($LASTEXITCODE){throw 'Offline exercise exchange verification failed'}
}finally{Pop-Location}
