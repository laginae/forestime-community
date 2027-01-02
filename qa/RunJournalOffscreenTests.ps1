# SPDX-License-Identifier: MPL-2.0
param(
    [string]$AppPath = (Join-Path $PSScriptRoot '..\release\Forestime.exe'),
    [switch]$UpgradeOnly,
    [switch]$PlannerOnly,
    [switch]$ReviewOnly,
    [string]$OutputDirectory = (Join-Path $PSScriptRoot ('journal-check-' + [Guid]::NewGuid().ToString('N')))
)
$ErrorActionPreference = 'Stop'
$output = [System.IO.Path]::GetFullPath($OutputDirectory)
if (Test-Path -LiteralPath $output) { throw 'Use a new test output directory.' }
$app = (Resolve-Path -LiteralPath $AppPath).Path
New-Item -ItemType Directory -Path $output | Out-Null
$runner = Join-Path ([System.IO.Path]::GetTempPath()) ('forestime-journal-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $runner | Out-Null
try {
  $dependency = Join-Path $runner 'Forestime.exe'
  Copy-Item -LiteralPath $app -Destination $dependency
  $test = Join-Path $runner 'JournalOffscreenTests.exe'
  $framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
  $refs = @('System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Xaml.dll','System.Runtime.Serialization.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll')
  $arguments = @('/nologo','/target:exe','/platform:anycpu','/codepage:65001',('/out:' + $test),('/reference:' + $dependency))
  foreach ($ref in $refs) { $arguments += '/reference:' + (Join-Path $framework $ref) }
  $arguments += (Join-Path $PSScriptRoot 'JournalOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'PlannerOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'FutureOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'StickyNoteOffscreenTests.cs'),(Join-Path $PSScriptRoot 'FinishPlanOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'Release119OffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'WalkOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'DigestOffscreenTests.cs'),('/reference:' + (Join-Path $framework 'System.Net.Http.dll'))
  $arguments += (Join-Path $PSScriptRoot 'KeyTestOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'NextWorkTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'UpgradeOffscreenTests.cs'),(Join-Path $PSScriptRoot 'MockNutstore.cs')
  $arguments += (Join-Path $PSScriptRoot 'RecordEditingOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'ReminderEditingOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'BreakDelayOffscreenTests.cs'),(Join-Path $PSScriptRoot 'AutoBreakCenterOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'WorkClockOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'DiaryLibraryOffscreenTests.cs'),(Join-Path $PSScriptRoot 'DiaryClipboardOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'ScopeOffscreenTests.cs')
  $arguments += (Join-Path $PSScriptRoot 'WorkflowOffscreenTests.cs'),(Join-Path $PSScriptRoot 'PracticeOffscreenTests.cs')
  & (Join-Path $framework 'csc.exe') @arguments
  if ($LASTEXITCODE -ne 0) { throw 'Journal test compilation failed.' }
  if ($PlannerOnly) { & $test $output 'planner' } elseif ($UpgradeOnly) { & $test $output 'upgrade' } elseif ($ReviewOnly) { & $test $output 'review' } else { & $test $output }
  if ($LASTEXITCODE -ne 0) { throw 'Journal test failed.' }
} finally {
  foreach ($name in @('JournalOffscreenTests.exe','Forestime.exe')) {
    $file = Join-Path $runner $name
    if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
  }
  Remove-Item -LiteralPath $runner
}
