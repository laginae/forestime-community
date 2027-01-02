# SPDX-License-Identifier: MPL-2.0
param([Parameter(Mandatory=$true)][string]$Binary,[Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
$target=(New-Item -Path $OutputDirectory -ItemType Directory).FullName
$fw=Join-Path $env:windir 'Microsoft.NET/Framework64/v4.0.30319'
$bin=Join-Path $target 'Forestime.exe'
Copy-Item -LiteralPath $Binary -Destination $bin
$opts=@('/nologo','/target:exe','/codepage:65001',('/reference:'+$bin),('/out:'+(Join-Path $target 'check.exe')))
foreach($r in 'System.Drawing.dll','System.Windows.Forms.dll','System.Net.Http.dll','System.Web.Extensions.dll','System.Runtime.Serialization.dll','System.Security.dll','WPF/PresentationFramework.dll','WPF/WindowsBase.dll','WPF/PresentationCore.dll','System.Xaml.dll','System.IO.Compression.dll','System.IO.Compression.FileSystem.dll'){
 $opts+=('/reference:'+([IO.Path]::GetFullPath((Join-Path $fw $r))))
}
& "$fw/csc.exe" @opts (Join-Path $PSScriptRoot 'Check.cs')
if($LASTEXITCODE){throw 'compile'}
[Console]::OutputEncoding=[Text.Encoding]::UTF8
& (Join-Path $target 'check.exe') $target |Tee-Object "$target/patch.log"
if($LASTEXITCODE){throw 'probe'}
