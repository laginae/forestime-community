# SPDX-License-Identifier: MPL-2.0
param([Parameter(Mandatory=$true)][string]$Binary,[Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
$target=[IO.Path]::GetFullPath($OutputDirectory)
if(Test-Path -LiteralPath $target){throw 'Choose a fresh fixture folder.'}
[void][IO.Directory]::CreateDirectory($target)
$fw=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
$bin=Join-Path $target 'Forestime.exe'
Copy-Item -LiteralPath $Binary -Destination $bin
$opts=@('/nologo','/target:exe','/codepage:65001',('/reference:'+$bin),('/out:'+(Join-Path $target 'check.exe')))
foreach($r in 'System.Drawing.dll','System.Windows.Forms.dll','System.Net.Http.dll','System.Web.Extensions.dll','System.Runtime.Serialization.dll','System.Security.dll','WPF\PresentationFramework.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','System.Xaml.dll','System.IO.Compression.dll','System.IO.Compression.FileSystem.dll'){$opts+=('/reference:'+(Join-Path $fw $r))}
& "$fw\csc.exe" @opts (Join-Path $PSScriptRoot 'Encrypted.cs')
if($LASTEXITCODE){throw 'test build failed'}
& (Join-Path $target 'check.exe') $target *> "$target/test.log"
Get-Content "$target/test.log" -Tail 8 -Encoding utf8
if($LASTEXITCODE){throw 'Encrypted transfer test failed'}