# SPDX-License-Identifier: MPL-2.0
param([Parameter(Mandatory=$true)][string]$OutputDirectory, [switch]$RunTests)
$ErrorActionPreference='Stop'
$fx=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$root=Split-Path $PSScriptRoot -Parent
$out=[IO.Path]::GetFullPath($OutputDirectory)
[IO.Directory]::CreateDirectory($out)|Out-Null
$cs='Contracts.cs','LightSettings.cs','LightEngine.cs','Gamma.cs','GammaLease.cs','GammaPanel.cs','Veil.cs','PanelLandscape.cs','Panel.cs','LightProgram.cs'
$refs='System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Runtime.Serialization.dll','System.Security.dll','System.Xml.dll','System.Xaml.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll'
$options=@('/nologo','/target:winexe','/platform:anycpu','/optimize+','/codepage:65001','/main:Forestime.Light.LightProgram',('/out:'+(Join-Path $out 'ForestimeLight.exe')),('/win32manifest:'+(Join-Path $PSScriptRoot 'Light.manifest')),('/resource:'+(Join-Path $PSScriptRoot 'PanelStyles.xaml')+',Forestime.Light.Styles.xaml'))
$ico=Join-Path $root 'assets/icon.ico'
if(Test-Path -LiteralPath $ico){$options+='/win32icon:'+$ico}
foreach($ref in $refs){$options+='/reference:'+(Join-Path $fx $ref)}
foreach($file in $cs){
    $source=Get-Item -LiteralPath (Join-Path $PSScriptRoot $file)
    if($source.Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Source links are not supported.'}
    $options+=$source.FullName
}
& (Join-Path $fx 'csc.exe') @options
if($LASTEXITCODE){throw 'Light compilation failed.'}
if($RunTests) {
    # This test binary deliberately does not include any native display or hotkey implementation.
    $qa=Join-Path $out 'LightTests.exe'
    $t=@('/nologo','/target:exe','/platform:anycpu','/codepage:65001',('/out:'+$qa))
    foreach($ref in $refs){$t+='/reference:'+(Join-Path $fx $ref)}
    foreach($file in 'Contracts.cs','LightSettings.cs','LightEngine.cs'){$t+=Join-Path $PSScriptRoot $file}
    $t+=Join-Path $root 'qa/LightEngineTests.cs'
    & (Join-Path $fx 'csc.exe') @t
    if($LASTEXITCODE){throw 'Light tests did not compile.'}
    & $qa $out
    if($LASTEXITCODE){throw 'Light tests failed.'}
}
