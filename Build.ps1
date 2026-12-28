# SPDX-License-Identifier: MPL-2.0
param([switch]$RunTests, [string]$OutputDirectory = 'release')
$ErrorActionPreference = 'Stop'
$projectDir = $PSScriptRoot
$frameworkDir = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $frameworkDir 'csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) { throw '.NET Framework 4.8 C# compiler was not found.' }
$assetsDir = Join-Path $projectDir 'assets'
$releaseDir = if ([System.IO.Path]::IsPathRooted($OutputDirectory)) { $OutputDirectory } else { Join-Path $projectDir $OutputDirectory }
if ([IO.Path]::GetFullPath($releaseDir).TrimEnd('\') -ieq (Join-Path $projectDir 'release')) {
  # 正式构建先在独立目录编译和测试。三份压缩包就绪后，再一并更新正式目录。
  $node = (Get-Command node.exe -ErrorAction Stop).Source
  $stage = Join-Path $projectDir ('qa\.build-' + [Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $stage | Out-Null
  try {
    & $PSCommandPath -OutputDirectory $stage -RunTests:$RunTests
    & $node (Join-Path $projectDir 'MakeSharePackages.mjs') --publish-build $stage
    if ($LASTEXITCODE -ne 0) { throw 'Release packaging failed.' }
  } finally {
    $built = Join-Path $stage 'Forestime.exe'
    if (Test-Path -LiteralPath $built) { Remove-Item -LiteralPath $built }
    [IO.Directory]::Delete($stage, $false)
  }
  return
}
New-Item -ItemType Directory -Path $assetsDir,$releaseDir -Force | Out-Null
& (Join-Path $projectDir 'MakeAssets.ps1')
$refs = @('System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Runtime.Serialization.dll','System.IO.Compression.dll','System.Xml.dll','System.Xaml.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll')
$arguments = @('/nologo','/target:winexe','/platform:anycpu','/optimize+','/codepage:65001',('/out:' + (Join-Path $releaseDir 'Forestime.exe')),('/win32icon:' + (Join-Path $assetsDir 'icon.ico')),('/win32manifest:' + (Join-Path $projectDir 'src\app.manifest')),('/resource:' + (Join-Path $projectDir 'src\MainWindow.xaml') + ',Forestime.MainWindow.xaml'),('/resource:' + (Join-Path $projectDir 'src\MiniWidget.xaml') + ',Forestime.MiniWidget.xaml'),('/resource:' + (Join-Path $assetsDir 'chime.wav') + ',Forestime.chime.wav'),('/resource:' + (Join-Path $assetsDir 'icon.ico') + ',Forestime.icon.ico'))
foreach ($ref in $refs) { $arguments += '/reference:' + (Join-Path $frameworkDir $ref) }
$arguments += '/resource:' + (Join-Path $projectDir 'src\JournalPages.xaml') + ',Forestime.JournalPages.xaml'
$arguments += (Join-Path $projectDir 'src\JournalPages.cs'),(Join-Path $projectDir 'src\WorkStatistics.cs'),(Join-Path $projectDir 'src\ReviewLog.cs')
$arguments += (Join-Path $projectDir 'src\TaskNotebook.cs'),(Join-Path $projectDir 'src\TaskNotesPage.cs')
$arguments += (Join-Path $projectDir 'src\QuickIdeas.cs'),(Join-Path $projectDir 'src\QuickIdeasPage.cs')
$arguments += (Join-Path $projectDir 'src\MottoPlayback.cs'),(Join-Path $projectDir 'src\YangmingReadings.cs'),(Join-Path $projectDir 'src\MottoEditor.cs')
$arguments += '/resource:' + (Join-Path $projectDir 'src\MottoWindow.xaml') + ',Forestime.MottoWindow.xaml'
$arguments += '/resource:' + (Join-Path $projectDir 'src\DigestWindow.xaml') + ',Forestime.DigestWindow.xaml'
$digestArgs = @((Join-Path $projectDir 'src\DailyDigest.cs'), (Join-Path $projectDir 'src\MimoClient.cs'))
foreach ($ref in @('System.Net.Http.dll','System.Security.dll','System.Web.Extensions.dll')) {
  $digestArgs += '/reference:' + (Join-Path $frameworkDir $ref)
}
$arguments += $digestArgs
$arguments += '/resource:' + (Join-Path $projectDir '新手指南.md') + ',Forestime.Guide.md'
$arguments += (Join-Path $projectDir 'src\DigestPage.cs')
$arguments += (Join-Path $projectDir 'src\NextWork.cs')
$arguments += (Join-Path $projectDir 'src\RestWorkEditor.cs'),('/resource:' + (Join-Path $projectDir 'src\RestWorkEditor.xaml') + ',Forestime.RestWorkEditor.xaml')
$arguments += (Join-Path $projectDir 'src\FocusFlow.cs'),(Join-Path $projectDir 'src\BreakFlow.cs')
$arguments += (Join-Path $projectDir 'src\WorkReviewPage.cs'),(Join-Path $projectDir 'src\PlanPage.cs'),(Join-Path $projectDir 'src\GuidePage.cs'),(Join-Path $projectDir 'src\PlanCheckWindow.cs')
$arguments += (Join-Path $projectDir 'src\ReportReading.cs')
$arguments += ('/reference:' + (Join-Path $frameworkDir 'WPF\System.Speech.dll'))
foreach ($extension in 'RestSpeech','Yearbook','ForestAddons','SagePaths','SageVoice','SageVoiceAudio','SageVoices','TreeEdit','Language','LanguageCatalog') {
  $arguments += Join-Path $projectDir ('src\' + $extension + '.cs')
}
$coreFiles = @('LocalFiles','CommunityProfile','ThreeLines','ReminderBook','CloudReplica','CloudData','WorkTimeline','NutstoreDav','PlanProgress','PlanAssociations','FocusPatterns','WalkCatalogue','DataTransfer','ProjectBook','ProjectProjection','GroveBridge','CoachHost','HomeState','HomeBridge','CompanionBridge','ReadingBook','ReadingBridge','LeisureBridge')
$uiModules = @('FinishChoices','TimerWorkspace','Appearance','GroveArt','GroveScenery','DiaryFeedback','DiaryClipboard','FocusPatternsPage','WalkRuntime','ForestWalk','ProjectDialogs')
foreach ($file in $uiModules) { $arguments += Join-Path $projectDir ('src\' + $file + '.cs') }
$newCore = @($coreFiles | ForEach-Object { Join-Path $projectDir ('src\' + $_ + '.cs') })
$arguments += $newCore
foreach ($file in @('ToolPane','DiaryPage','DiaryLibrary','ReminderPage','CloudSupport','CloudPage')) { $arguments += Join-Path $projectDir ('src\' + $file + '.cs') }
# Walk is lazy-loaded. Keep the desktop program a single executable and bundle all local resources.
$web = Join-Path $projectDir 'vendor\webview2'
foreach ($lib in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.Wpf.dll') {
  $arguments += '/reference:' + (Join-Path $web $lib)
}
foreach ($lib in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.Wpf.dll','x64-WebView2Loader.dll','x86-WebView2Loader.dll','arm64-WebView2Loader.dll','LICENSE.txt','NOTICE.txt') {
  $arguments += '/resource:' + (Join-Path $web $lib) + ',Forestime.Walk.' + $lib
}
foreach ($lib in 'three.module.min.js','three.core.min.js','LICENSE') {
  $arguments += '/resource:' + (Join-Path $projectDir ('vendor\three\' + $lib)) + ',Forestime.Walk.' + $lib
}
foreach ($lib in 'wind.ogg','birds.ogg','insects.ogg','hearth.ogg','rain.ogg','piano.ogg','brook.ogg','waves.ogg','CREDITS.txt') {
  $arguments += '/resource:' + (Join-Path $assetsDir ('ambience\' + $lib)) + ',Forestime.Walk.' + $lib
}
foreach ($chime in 'woodbell.wav','feltkeys.wav') {
  $arguments += '/resource:' + (Join-Path $assetsDir $chime) + ',Forestime.' + $chime
}
# Embed only reviewed scene assets. Fail before compilation if a local draft is present.
$sceneEntries = [IO.File]::ReadAllLines((Join-Path $projectDir 'tools\release-files.txt'),[Text.Encoding]::UTF8) | Where-Object { $_ -cmatch '^src/walk/[^/]+\.(js|html|css)$' }
$sceneDir = Get-Item -LiteralPath (Join-Path $projectDir 'src\walk')
if ($sceneDir.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked scene directory.' }
$sceneFiles = @(Get-ChildItem -LiteralPath $sceneDir.FullName -File -Force | Where-Object { $_.Extension -in '.js','.html','.css' })
if (!$sceneEntries -or $sceneFiles.Count -ne $sceneEntries.Count) { throw 'Scene resources differ from tools/release-files.txt.' }
foreach ($file in $sceneFiles) {
  if ($file.Attributes -band [IO.FileAttributes]::ReparsePoint -or $sceneEntries -cnotcontains ('src/walk/' + $file.Name)) { throw 'Unreviewed scene resource.' }
  $arguments += '/resource:' + $file.FullName + ',Forestime.Walk.' + $file.Name
}
$arguments += @((Join-Path $projectDir 'src\AssemblyInfo.cs'),(Join-Path $projectDir 'src\TimerEngine.cs'),(Join-Path $projectDir 'src\Forestime.cs'))
& $compiler @arguments
if ($LASTEXITCODE -ne 0) { throw 'Application compilation failed.' }
Write-Output ('Built: ' + (Join-Path $releaseDir 'Forestime.exe'))
if ($RunTests) {
  $testArgs = @('/nologo','/target:exe','/optimize+','/codepage:65001',('/out:' + (Join-Path $projectDir 'qa\EngineTests.exe')),('/reference:' + (Join-Path $frameworkDir 'System.Runtime.Serialization.dll')),('/reference:' + (Join-Path $frameworkDir 'System.IO.Compression.dll')),(Join-Path $projectDir 'src\TimerEngine.cs'),(Join-Path $projectDir 'qa\EngineTests.cs'))
  $testArgs += (Join-Path $projectDir 'src\WorkStatistics.cs'),(Join-Path $projectDir 'qa\WorkStatisticsTests.cs')
  $testArgs += (Join-Path $projectDir 'src\ReviewLog.cs'),(Join-Path $projectDir 'qa\ReviewLogTests.cs')
  $testArgs += (Join-Path $projectDir 'src\TaskNotebook.cs'),(Join-Path $projectDir 'qa\TaskNotebookTests.cs')
  $testArgs += (Join-Path $projectDir 'src\QuickIdeas.cs')
  $testArgs += (Join-Path $projectDir 'src\MottoPlayback.cs'),(Join-Path $projectDir 'src\YangmingReadings.cs'),(Join-Path $projectDir 'qa\MottoTests.cs')
  $testArgs += $digestArgs
  $testArgs += $newCore
  $testArgs += Join-Path $projectDir 'qa\CommunityProfileTests.cs'
  $testArgs += (Join-Path $projectDir 'qa\DailyDigestTests.cs')
  $testArgs += (Join-Path $projectDir 'qa\UpgradeTests.cs'),(Join-Path $projectDir 'qa\MockNutstore.cs')
  $testArgs += (Join-Path $projectDir 'qa\WorkflowTests.cs'),(Join-Path $projectDir 'qa\WalkTests.cs'),(Join-Path $projectDir 'qa\ProjectTests.cs'),(Join-Path $projectDir 'qa\HomeTests.cs'),(Join-Path $projectDir 'qa\CompanionTests.cs'),(Join-Path $projectDir 'qa\ReadingTests.cs'),(Join-Path $projectDir 'qa\LeisureTests.cs')
  & $compiler @testArgs
  if ($LASTEXITCODE -ne 0) { throw 'Test compilation failed.' }
  & (Join-Path $projectDir 'qa\EngineTests.exe') (Join-Path $projectDir 'qa\store-test')
  if ($LASTEXITCODE -ne 0) { throw 'Tests failed.' }
}
