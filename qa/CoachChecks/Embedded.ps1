# SPDX-License-Identifier: MPL-2.0
param([string]$Binary=(Join-Path $PSScriptRoot '../../release/Forestime.exe'))
$exe=(Resolve-Path -LiteralPath $Binary).Path
$ErrorActionPreference='Stop'
$fw=Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
$temp=(Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).Path
if($temp.Length -gt 84){$temp=$PSScriptRoot}
$label='ft-'+[Guid]::NewGuid().ToString('N')
$dir=Join-Path $temp $label
[void][IO.Directory]::CreateDirectory($dir)
Push-Location -LiteralPath $dir
try{
  & (Join-Path $fw 'csc.exe') /nologo /target:exe /codepage:65001 /out:check.exe "/reference:$fw\WPF\WindowsBase.dll" "/reference:$fw\WPF\PresentationFramework.dll" "/reference:$fw\WPF\PresentationCore.dll" "/reference:$fw\System.Web.Extensions.dll" "/reference:$fw\System.Xaml.dll" (Join-Path $PSScriptRoot 'CheckEmbedded.cs')
  if ($LASTEXITCODE){throw 'Build failed'}
  $raw=& .\check.exe $exe
  if($LASTEXITCODE){throw 'Embedded test incomplete'}
  $r=$raw | ConvertFrom-Json
}finally{
  Pop-Location
  $actual=(Resolve-Path -LiteralPath $dir).Path
  if($actual -eq [IO.Path]::GetFullPath((Join-Path $temp $label)) -and ((Get-Item -LiteralPath $dir).Attributes -band [IO.FileAttributes]::ReparsePoint) -eq 0) {
    for($i=0;$i -lt 12;$i++){
      try {Remove-Item -LiteralPath $actual -Recurse -Force -ErrorAction Stop;break}
      catch {if(-not (Test-Path -LiteralPath $actual)){break}; Start-Sleep -Milliseconds 200}
    }
  }
}
$r|ConvertTo-Json -Depth 8
