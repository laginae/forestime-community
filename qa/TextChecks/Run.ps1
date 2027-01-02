# SPDX-License-Identifier: MPL-2.0
param([Parameter(Mandatory=$true)][string]$Binary, [Parameter(Mandatory=$true)][string]$OutputDirectory)
$ErrorActionPreference='Stop'
$qa=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$output=[IO.Path]::GetFullPath($OutputDirectory)
if(Test-Path -LiteralPath $output){throw 'Use a new output folder.'}
[void][IO.Directory]::CreateDirectory($output)
$dependency=Join-Path $output 'Forestime.exe'
Copy-Item -LiteralPath $Binary -Destination $dependency
$test=Join-Path $output 'TextTests.exe'
$framework=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$refs = @('System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Xaml.dll','System.Runtime.Serialization.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll')
$arguments = @('/nologo','/target:exe','/platform:anycpu','/codepage:65001',('/out:' + $test),('/reference:' + $dependency))
foreach ($ref in $refs) { $arguments += '/reference:' + (Join-Path $framework $ref) }
$arguments += (Join-Path $qa 'JournalOffscreenTests.cs')
$arguments += (Join-Path $qa 'PlannerOffscreenTests.cs')
$arguments += (Join-Path $qa 'FutureOffscreenTests.cs')
$arguments += (Join-Path $qa 'StickyNoteOffscreenTests.cs'),(Join-Path $qa 'FinishPlanOffscreenTests.cs')
$arguments += (Join-Path $qa 'Release119OffscreenTests.cs')
$arguments += (Join-Path $qa 'WalkOffscreenTests.cs')
$arguments += (Join-Path $qa 'DigestOffscreenTests.cs'),('/reference:' + (Join-Path $framework 'System.Net.Http.dll'))
$arguments += (Join-Path $qa 'KeyTestOffscreenTests.cs')
$arguments += (Join-Path $qa 'NextWorkTests.cs')
$arguments += (Join-Path $qa 'UpgradeOffscreenTests.cs'),(Join-Path $qa 'MockNutstore.cs')
$arguments += (Join-Path $qa 'RecordEditingOffscreenTests.cs')
$arguments += (Join-Path $qa 'ReminderEditingOffscreenTests.cs')
$arguments += (Join-Path $qa 'BreakDelayOffscreenTests.cs'),(Join-Path $qa 'AutoBreakCenterOffscreenTests.cs')
$arguments += (Join-Path $qa 'WorkClockOffscreenTests.cs')
$arguments += (Join-Path $qa 'DiaryLibraryOffscreenTests.cs'),(Join-Path $qa 'DiaryClipboardOffscreenTests.cs')
$arguments += (Join-Path $qa 'ScopeOffscreenTests.cs')
$arguments += (Join-Path $qa 'WorkflowOffscreenTests.cs'),(Join-Path $qa 'PracticeOffscreenTests.cs')

$arguments+=('/reference:'+(Join-Path $framework 'System.Web.Extensions.dll')), '/main:TextMain', (Join-Path $PSScriptRoot 'TextTests.cs')
& (Join-Path $framework 'csc.exe') @arguments
if ($LASTEXITCODE -ne 0) {throw 'Compilation failed.'}
& $test $output *> "$output/test.log"
Get-Content -Encoding UTF8 "$output/test.log" -Tail 20
if($LASTEXITCODE){throw 'Isolated AI test failed.'}
