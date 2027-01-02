# SPDX-License-Identifier: MPL-2.0
param([switch]$RunTests, [string]$OutputDirectory = 'release',[switch]$RunAllTests,[string]$TestOutputDirectory,[switch]$UseSdk,[string]$CompatibilityBinary)
if($RunAllTests){$RunTests=$true}
$ErrorActionPreference = 'Stop'
$projectDir = $PSScriptRoot
$frameworkDir = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $frameworkDir 'csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) { throw '.NET Framework 4.8 C# compiler was not found.' }
$assetsDir = Join-Path $projectDir 'assets'
$releaseDir = if ([System.IO.Path]::IsPathRooted($OutputDirectory)) { $OutputDirectory } else { Join-Path $projectDir $OutputDirectory }
if(-not (Test-Path -LiteralPath $releaseDir)){New-Item -ItemType Directory -Path $releaseDir -Force|Out-Null}
if((Get-Item -LiteralPath $releaseDir -Force).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'No linked output'}
. (Join-Path $projectDir 'BuildInputs.ps1')
# 资源数量较多，深目录下展开绝对路径会超过 Windows 的命令行长度。
function Invoke-ForestimeCSharpBuild([string[]]$Options, [string]$Failure) {
  $rsp = Join-Path $releaseDir ('compile-' + [Guid]::NewGuid().ToString('N') + '.rsp')
  try {
    $lines = foreach ($entry in $Options) {
      if ($entry -match '["\r\n]') { throw 'Invalid compiler argument.' }
      '"' + $entry + '"'
    }
    [IO.File]::WriteAllLines($rsp,[string[]]$lines,(New-Object Text.UTF8Encoding($true)))
    & $compiler ('@' + $rsp)
    if ($LASTEXITCODE -ne 0) { throw $Failure }
  } finally {
    if (Test-Path -LiteralPath $rsp) { Remove-Item -LiteralPath $rsp }
  }
}
if($UseSdk){
  $sdkOut=Join-Path $releaseDir '.sdk'
  $obj=Join-Path $sdkOut 'obj'
  & dotnet.exe build (Join-Path $projectDir 'Forestime.csproj') -c Release -v:q "-p:BaseIntermediateOutputPath=$obj/" "-p:BaseOutputPath=$sdkOut/bin/" "-p:SdkStage=$releaseDir" "-p:PreparedLight=true"
  if($LASTEXITCODE){throw 'SDK build failed.'}
  Copy-Item -LiteralPath (Join-Path $sdkOut 'bin/Release/net48/Forestime.exe') -Destination $releaseDir -Force
}else{
  Invoke-ForestimeCSharpBuild -Options $arguments -Failure 'Application compilation failed.'
}

Write-Output ('Built: ' + (Join-Path $releaseDir 'Forestime.exe'))
if ($RunTests) {
  $fallback=[IO.Path]::GetTempPath()
  if($fallback.Length -gt 58){$fallback=Join-Path $projectDir 'qa'}
  $runRoot=if($TestOutputDirectory){[IO.Path]::GetFullPath($TestOutputDirectory)}else{Join-Path $fallback ('ft-'+[guid]::NewGuid().ToString('N').Substring(0,10))}
  if(Test-Path -LiteralPath $runRoot){throw 'Choose a new test folder to avoid reusing prior test data.'}
  [void][IO.Directory]::CreateDirectory($runRoot)
  Write-Output "Test output $runRoot"
  $testArgs = @('/nologo','/target:exe','/optimize+','/codepage:65001',('/out:' + (Join-Path $runRoot 'EngineTests.exe')),('/reference:' + (Join-Path $frameworkDir 'System.Runtime.Serialization.dll')),('/reference:' + (Join-Path $frameworkDir 'System.IO.Compression.dll')),(Join-Path $projectDir 'src\TimerEngine.cs'),(Join-Path $projectDir 'qa\EngineTests.cs'))
  $testArgs += (Join-Path $projectDir 'src\WorkStatistics.cs'),(Join-Path $projectDir 'qa\WorkStatisticsTests.cs')
  $testArgs += (Join-Path $projectDir 'src\ReviewLog.cs'),(Join-Path $projectDir 'qa\ReviewLogTests.cs')
  $testArgs += (Join-Path $projectDir 'src\TaskNotebook.cs'),(Join-Path $projectDir 'qa\TaskNotebookTests.cs')
  $testArgs += (Join-Path $projectDir 'src\QuickIdeas.cs')
  $testArgs += (Join-Path $projectDir 'src\MottoPlayback.cs'),(Join-Path $projectDir 'src\YangmingReadings.cs'),(Join-Path $projectDir 'qa\MottoTests.cs')
  $testArgs += (Join-Path $projectDir 'src\AssemblyInfo.cs'),(Join-Path $projectDir 'src\EyeRestClock.cs'),('/reference:'+(Join-Path $frameworkDir 'System.Windows.Forms.dll'))
  $testArgs += $digestArgs
  $testArgs += (Join-Path $projectDir 'qa/MaintenanceTests.cs')
  $testArgs += (Join-Path $projectDir 'qa/CommunityProfileTests.cs'),(Join-Path $projectDir 'qa/CommunityRoutes.cs')
  $testArgs += $newCore
  $testArgs += (Join-Path $projectDir 'qa\DailyDigestTests.cs')
  $testArgs += (Join-Path $projectDir 'qa\ReviewReplayTests.cs')
  $testArgs += (Join-Path $projectDir 'qa\PlannerTests.cs')
  $testArgs += (Join-Path $projectDir 'qa\PlanInsightsTests.cs')
  $testArgs += (Join-Path $projectDir 'qa\UpgradeTests.cs'),(Join-Path $projectDir 'qa\MockNutstore.cs')
  $testArgs += (Join-Path $projectDir 'qa\WorkflowTests.cs'),(Join-Path $projectDir 'qa\WalkTests.cs'),(Join-Path $projectDir 'qa\ProjectTests.cs'),(Join-Path $projectDir 'qa\HomeTests.cs'),(Join-Path $projectDir 'qa\CompanionTests.cs'),(Join-Path $projectDir 'qa\ReadingTests.cs'),(Join-Path $projectDir 'qa\LeisureTests.cs')
  Invoke-ForestimeCSharpBuild -Options $testArgs -Failure 'Test compilation failed.'
  & (Join-Path $runRoot 'EngineTests.exe') (Join-Path $runRoot 'store-test')
  if ($LASTEXITCODE -ne 0) { throw 'Tests failed.' }
  if ($RunAllTests) {
    & (Join-Path $projectDir 'qa/RunJournalOffscreenTests.ps1') -AppPath (Join-Path $releaseDir 'Forestime.exe') -OutputDirectory (Join-Path $runRoot 'ui')
    Push-Location -LiteralPath $projectDir
    try {
      $binary=Join-Path $releaseDir 'Forestime.exe'
      & (Join-Path $projectDir 'qa/DesktopExperience/Focus.ps1') -App $binary -Destination (Join-Path $runRoot 'focus')
      & (Join-Path $projectDir 'qa/DesktopExperience/Calendar.ps1') -App $binary -Destination (Join-Path $runRoot 'calendar')
      & (Join-Path $projectDir 'qa/DesktopExperience/Kant.ps1') -App $binary -Destination (Join-Path $runRoot 'kant')
      & (Join-Path $projectDir 'qa/PatchChecks/Run.ps1') -Binary $binary -OutputDirectory (Join-Path $runRoot 'patch')
      & (Join-Path $projectDir 'qa/TransferChecks/Encrypted.ps1') -Binary $binary -OutputDirectory (Join-Path $runRoot 'encrypted')
      & (Join-Path $projectDir 'qa/TransferChecks/Run.ps1') -Binary $binary -OutputDirectory (Join-Path $runRoot 'transfer') -CompatibilityBinary $CompatibilityBinary
      & (Join-Path $projectDir 'qa/TextChecks/Run.ps1') -Binary $binary -OutputDirectory (Join-Path $runRoot 'text')
      & (Join-Path $projectDir 'qa/CoachChecks/Embedded.ps1') -Binary $binary
      & (Join-Path $projectDir 'qa/CoachChecks/Audio.ps1') -Binary $binary
      & python.exe -B (Join-Path $projectDir 'catalog/generate.py')
      if($LASTEXITCODE){throw 'Catalog checks failed'}
      & node.exe (Join-Path $projectDir 'qa/CoachChecks/Voice.mjs')
      if($LASTEXITCODE){throw 'Voice checks failed'}
      & python.exe -B (Join-Path $projectDir 'qa/WebChecks/test.py')
      if($LASTEXITCODE){throw 'Local web service checks failed'}
      foreach($case in 'FlightBudget','NorthTerrain','KantVisit','OfflineClock','ReadingParity','TreeMemory','WalkLayoutTests','CoachMotionTests'){
        & node.exe (Join-Path $projectDir ('qa/'+$case+'.mjs'))
        if ($LASTEXITCODE -ne 0) { throw "Failed $case" }
      }
    } finally { Pop-Location }
  }
}
