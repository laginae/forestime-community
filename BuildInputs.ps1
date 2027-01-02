# SPDX-License-Identifier: MPL-2.0
# 两个编译入口共用同一份清单、白名单校验和跟练数据。
param([string]$BuildStage,[switch]$EmitResources,[switch]$PreparedLight)
if ($EmitResources) {
  $ErrorActionPreference='Stop'
  $projectDir=$PSScriptRoot
  $releaseDir=[IO.Path]::GetFullPath($BuildStage)
  $frameworkDir=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
  $assetsDir=Join-Path $projectDir 'assets'
  $SigningThumbprint=$null
  $RunTests=$false
}
New-Item -ItemType Directory -Path $assetsDir,$releaseDir -Force | Out-Null
& (Join-Path $projectDir 'MakeAssets.ps1')
if(!$PreparedLight){ & (Join-Path $projectDir 'display/BuildLight.ps1') -OutputDirectory $releaseDir -RunTests:$RunTests }
$refs = @('System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Runtime.Serialization.dll','System.IO.Compression.dll','System.Xml.dll','System.Xaml.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll')
$arguments = @('/nologo','/target:winexe','/platform:anycpu','/optimize+','/codepage:65001',('/out:' + (Join-Path $releaseDir 'Forestime.exe')),('/win32icon:' + (Join-Path $assetsDir 'icon.ico')),('/win32manifest:' + (Join-Path $projectDir 'src\app.manifest')),('/resource:' + (Join-Path $projectDir 'src\MainWindow.xaml') + ',Forestime.MainWindow.xaml'),('/resource:' + (Join-Path $projectDir 'src\MiniWidget.xaml') + ',Forestime.MiniWidget.xaml'),('/resource:' + (Join-Path $assetsDir 'chime.wav') + ',Forestime.chime.wav'),('/resource:' + (Join-Path $assetsDir 'icon.ico') + ',Forestime.icon.ico'))
foreach ($ref in $refs) { $arguments += '/reference:' + (Join-Path $frameworkDir $ref) }
$arguments += '/resource:' + (Join-Path $projectDir 'src\JournalPages.xaml') + ',Forestime.JournalPages.xaml'
$arguments += '/resource:' + (Join-Path $projectDir 'src\MottoWindow.xaml') + ',Forestime.MottoWindow.xaml'
$arguments += '/resource:' + (Join-Path $projectDir 'src\DigestWindow.xaml') + ',Forestime.DigestWindow.xaml'
$digestArgs = @((Join-Path $projectDir 'src\DailyDigest.cs'), (Join-Path $projectDir 'src\MimoClient.cs'), (Join-Path $projectDir 'src\TextResponse.cs'))
foreach ($ref in @('System.Net.Http.dll','System.Security.dll','System.Web.Extensions.dll')) {
  $digestArgs += '/reference:' + (Join-Path $frameworkDir $ref)
}
$arguments += @($digestArgs | Where-Object { $_.StartsWith('/reference:') })
$arguments += '/resource:' + (Join-Path $projectDir '新手指南.md') + ',Forestime.Guide.md'
$arguments += ('/resource:' + (Join-Path $projectDir 'src\RestWorkEditor.xaml') + ',Forestime.RestWorkEditor.xaml')
$arguments += ('/reference:' + (Join-Path $frameworkDir 'WPF\System.Speech.dll'))
$coreFiles = @('LocalFiles','ThreeLines','ReminderBook','CloudReplica','CloudData','WorkTimeline','NutstoreDav','PlanProgress','PlanAssociations','FocusPatterns','WalkCatalogue','DataTransfer','ProjectBook','ProjectProjection','GroveBridge','CoachHost','CoachCatalog','HomeState','HomeLayout','HomeMilestones','HomeCompanions','HomeReading','HomeLeisure','HomePrivacy','HomeBridge','CompanionBridge','ReadingBook','ReadingBridge','LeisureBridge')
$coreFiles += 'Planner','PlanInsights','PlanDialogue','RestoreJournal'
$coreFiles += 'ReviewEvidence','CommunityProfile'
$coreFiles += 'MigrationCheck','StateStore','TextService','TextBoundary','RecoveryChoice','SaveCoordinator','TextAccess'
$arguments += ('/resource:' + (Join-Path $projectDir 'src\PlanPocket.html') + ',Forestime.PlanPocket.html')
$arguments += '/resource:' + (Join-Path $releaseDir 'ForestimeLight.exe') + ',Forestime.Light.exe'
$newCore = @($coreFiles | ForEach-Object { Join-Path $projectDir ('src\' + $_ + '.cs') })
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
$manifest=Get-Content -LiteralPath (Join-Path $projectDir 'tools/release-files.txt') -Encoding UTF8
$views=@($manifest | Where-Object { $_ -cmatch '^src/[A-Za-z0-9]+\.xaml$' })
$diskViews=@(Get-ChildItem -LiteralPath (Join-Path $projectDir 'src') -Filter '*.xaml' -File -Force)
if($views.Count -ne 6 -or @($diskViews | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint }).Count -or
    (Compare-Object -CaseSensitive $views @($diskViews|ForEach-Object {'src/'+$_.Name}))) {throw 'Unexpected or linked XAML file.'}
$walkFiles = @(Get-Content -LiteralPath (Join-Path $projectDir 'tools/release-files.txt') -Encoding UTF8 | Where-Object { $_ -cmatch '^src/walk/[a-zA-Z0-9_.-]+\.(js|css|html)$' })
$actualWalk = @(Get-ChildItem -LiteralPath (Join-Path $projectDir 'src/walk') -File | Where-Object { $_.Extension -in '.js','.css','.html' } | ForEach-Object { 'src/walk/' + $_.Name })
if ((Compare-Object -CaseSensitive $actualWalk $walkFiles)) { throw 'Update the scene resource list in tools/release-files.txt.' }
if ($walkFiles -notcontains 'src/walk/walk.js' -or $walkFiles -notcontains 'src/walk/index.html') { throw 'Missing desktop scene manifest.' }
foreach ($rel in $walkFiles) {
  $file = Get-Item -LiteralPath (Join-Path $projectDir $rel) -ErrorAction Stop
  if ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) {throw 'Scene links are not permitted.'}
  $arguments += '/resource:' + $file.FullName + ',Forestime.Walk.' + $file.Name
}
# Build desktop metadata from the exact same offline tables used by the two web clients.
$utf8=[Text.UTF8Encoding]::new($false,$true)
$required=@('catalog/exercises.json','catalog/cues.json','src/CoachCatalog.cs','src/walk/coachlines.js','src/walk/coachcatalog.js','mobile/www/moves.js')
$catalog=@()
$moves=[IO.File]::ReadAllText((Join-Path $projectDir 'catalog/exercises.json'),$utf8).Trim()
$cues=[IO.File]::ReadAllText((Join-Path $projectDir 'catalog/cues.json'),$utf8).Trim()
foreach($line in [IO.File]::ReadAllLines((Join-Path $projectDir 'catalog/generated.sha256'),$utf8)){
  if ($line -cnotmatch '^([A-F0-9]{64})  ([A-Za-z0-9/.-]+)$' -or $Matches[2].Contains('..') -or $Matches[2].StartsWith('/')) { throw 'Invalid catalog inventory.' }
  if($required -cnotcontains $Matches[2]){throw 'Unexpected catalog input.'}
  $catalog+=$Matches[2]
  $expected=$Matches[1]
  $path=Join-Path $projectDir $Matches[2]
  if((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $expected){throw "Catalog out of date. Run python catalog/generate.py --write and check $path."}
}
if(Compare-Object -CaseSensitive $required $catalog){throw 'Missing or duplicate catalog input.'}
$movementRows=ConvertFrom-Json $moves
if(@($movementRows).Count -lt 48 -or @($movementRows | Group-Object id | Where-Object Count -ne 1).Count){throw 'Check movement IDs.'}
if(@((ConvertFrom-Json $cues).PSObject.Properties).Count -lt 100){throw 'Missing voice lines.'}
$materials=Join-Path $releaseDir 'coach.materials'
[IO.File]::WriteAllText($materials,('{"moves":'+$moves+',"cues":'+$cues+'}'),$utf8)
$arguments += '/resource:'+$materials+',Forestime.Coach.Materials'
# Both compilers use the same reviewed source and resource inventory.
$units = @(Get-Content -LiteralPath (Join-Path $projectDir 'tools/release-files.txt') -Encoding UTF8 | Where-Object { $_ -cmatch '^src/[A-Za-z][A-Za-z0-9]*\.cs$' })
$actual = @(Get-ChildItem -LiteralPath (Join-Path $projectDir 'src') -File -Force -Filter '*.cs' | ForEach-Object { 'src/'+$_.Name })
if ($units.Count -lt 50 -or (Compare-Object -CaseSensitive $actual $units)) { throw 'Source files and tools/release-files.txt differ.' }
foreach ($rel in $units) {
  $entry = Get-Item -LiteralPath (Join-Path $projectDir $rel) -ErrorAction Stop
  if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Linked source file.'}
  $arguments += $entry.FullName
}

if ($EmitResources) {
  $sdk=foreach($s in $arguments){
    if($s -match '["\r\n]'){throw 'Invalid resource path'}
    if($s.StartsWith('/resource:') -and !$s.EndsWith('.xaml')){'"'+$s+'"'}
  }
  [IO.File]::WriteAllLines((Join-Path $releaseDir 'resources.rsp'),[string[]]$sdk,[Text.UTF8Encoding]::new($true))
}
