# SPDX-License-Identifier: MPL-2.0
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$assetDirectory = Join-Path $PSScriptRoot 'assets'
New-Item -ItemType Directory -Path $assetDirectory -Force | Out-Null
$pngs = [System.Collections.Generic.List[byte[]]]::new()
$sizes = @(16,32,48,256)
foreach ($size in $sizes) {
  $bitmap = [System.Drawing.Bitmap]::new($size,$size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.ScaleTransform($size / 256.0,$size / 256.0)
  $background = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#3E6854'))
  $leafBrush = [System.Drawing.SolidBrush]::new([System.Drawing.ColorTranslator]::FromHtml('#DFEBCB'))
  $graphics.FillEllipse($background,4,4,248,248)
  $leaf = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $leaf.AddBezier(65,182,19,82,136,40,218,41)
  $leaf.AddBezier(218,41,229,153,142,225,65,182)
  $leaf.CloseFigure()
  $graphics.FillPath($leafBrush,$leaf)
  $vein = [System.Drawing.Pen]::new([System.Drawing.ColorTranslator]::FromHtml('#3E6854'),10)
  $vein.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $vein.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $graphics.DrawBezier($vein,58,211,89,151,140,103,188,72)
  $memory = [System.IO.MemoryStream]::new()
  $bitmap.Save($memory,[System.Drawing.Imaging.ImageFormat]::Png)
  $pngs.Add($memory.ToArray())
  if ($size -eq 256) { $bitmap.Save((Join-Path $assetDirectory 'icon.png'),[System.Drawing.Imaging.ImageFormat]::Png) }
  $memory.Dispose(); $vein.Dispose(); $leaf.Dispose(); $background.Dispose(); $leafBrush.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
$iconStream = [System.IO.MemoryStream]::new()
$iconWriter = [System.IO.BinaryWriter]::new($iconStream)
$iconWriter.Write([uint16]0); $iconWriter.Write([uint16]1); $iconWriter.Write([uint16]$sizes.Count)
$offset = 6 + 16 * $sizes.Count
for ($i = 0; $i -lt $sizes.Count; $i++) {
  $dimension = if ($sizes[$i] -eq 256) { 0 } else { $sizes[$i] }
  $iconWriter.Write([byte]$dimension); $iconWriter.Write([byte]$dimension); $iconWriter.Write([byte]0); $iconWriter.Write([byte]0)
  $iconWriter.Write([uint16]1); $iconWriter.Write([uint16]32); $iconWriter.Write([uint32]$pngs[$i].Length); $iconWriter.Write([uint32]$offset)
  $offset += $pngs[$i].Length
}
foreach ($png in $pngs) { $iconWriter.Write($png) }
$iconWriter.Flush(); [System.IO.File]::WriteAllBytes((Join-Path $assetDirectory 'icon.ico'),$iconStream.ToArray()); $iconWriter.Dispose(); $iconStream.Dispose()

# A soft, three-note chime, generated locally with no third-party assets.
$sampleRate = 22050
$samples = [System.Collections.Generic.List[int16]]::new()
foreach ($frequency in @(523.251,659.255,783.991)) {
  for ($n = 0; $n -lt [int]($sampleRate * 0.42); $n++) {
    $t = $n / [double]$sampleRate
    $attack = [Math]::Min(1,$t / 0.025)
    $envelope = $attack * [Math]::Exp(-7.5 * $t) * [Math]::Min(1,(0.42 - $t) / 0.07)
    $wave = [Math]::Sin(2 * [Math]::PI * $frequency * $t) + 0.12 * [Math]::Sin(4 * [Math]::PI * $frequency * $t)
    $samples.Add([int16](9500 * $wave * $envelope))
  }
  for ($n = 0; $n -lt [int]($sampleRate * 0.09); $n++) { $samples.Add([int16]0) }
}
$waveStream = [System.IO.MemoryStream]::new()
$waveWriter = [System.IO.BinaryWriter]::new($waveStream)
$waveWriter.Write([Text.Encoding]::ASCII.GetBytes('RIFF')); $waveWriter.Write([int32](36 + $samples.Count * 2)); $waveWriter.Write([Text.Encoding]::ASCII.GetBytes('WAVEfmt '))
$waveWriter.Write([int32]16); $waveWriter.Write([uint16]1); $waveWriter.Write([uint16]1); $waveWriter.Write([int32]$sampleRate); $waveWriter.Write([int32]($sampleRate * 2)); $waveWriter.Write([uint16]2); $waveWriter.Write([uint16]16)
$waveWriter.Write([Text.Encoding]::ASCII.GetBytes('data')); $waveWriter.Write([int32]($samples.Count * 2))
foreach ($sample in $samples) { $waveWriter.Write([int16]$sample) }
$waveWriter.Flush(); [System.IO.File]::WriteAllBytes((Join-Path $assetDirectory 'chime.wav'),$waveStream.ToArray()); $waveWriter.Dispose(); $waveStream.Dispose()
