param(
  [string]$Trace = 'docs/reviews/bigupdate/wave1-cam-ranh-routes.json',
  [string]$Backdrop = 'docs/reviews/bigupdate/wave1-expanded/low/cam_ranh_sub.png',
  [string]$Output = 'docs/reviews/bigupdate/wave1-expanded/cam-ranh-routes.gif'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationCore
Add-Type -AssemblyName System.Drawing.Common
$data = Get-Content -LiteralPath $Trace -Raw | ConvertFrom-Json -Depth 10
$background = [Drawing.Bitmap]::new((Resolve-Path -LiteralPath $Backdrop).Path)
$encoder = [Windows.Media.Imaging.GifBitmapEncoder]::new()
$camera = [Numerics.Vector3]::new(13, 14, 36)
$forward = [Numerics.Vector3]::Normalize([Numerics.Vector3]::new(0, 0, -3) - $camera)
$right = [Numerics.Vector3]::Normalize([Numerics.Vector3]::Cross($forward, [Numerics.Vector3]::UnitY))
$up = [Numerics.Vector3]::Cross($right, $forward)
$projectionScale = $background.Height / (2 * [Math]::Tan(65 * [Math]::PI / 360))
$font = [Drawing.Font]::new('Segoe UI', 14, [Drawing.GraphicsUnit]::Pixel)
$heading = [Drawing.Font]::new('Segoe UI', 16, [Drawing.FontStyle]::Bold, [Drawing.GraphicsUnit]::Pixel)
$panel = [Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(240, 16, 28, 40))
$runners = @(
  @{ Name = 'Mèo'; Color = [Drawing.Color]::FromArgb(252,227,113); Trace = $data.routes.cat },
  @{ Name = 'Voi'; Color = [Drawing.Color]::FromArgb(127,238,250); Trace = $data.routes.elephant }
)

foreach ($runner in $runners) {
  $runner.Pen = [Drawing.Pen]::new($runner.Color, 2.8)
  $runner.Brush = [Drawing.SolidBrush]::new($runner.Color)
  $runner.Points = [Drawing.PointF[]] @(
    foreach ($pos in $runner.Trace.positions) {
      $relative = [Numerics.Vector3]::new($pos[0], $pos[1] - 0.65, $pos[2]) - $camera
      $scale = $projectionScale / [Numerics.Vector3]::Dot($relative, $forward)
      [Drawing.PointF]::new(
        $background.Width / 2 + [Numerics.Vector3]::Dot($relative, $right) * $scale,
        $background.Height / 2 - [Numerics.Vector3]::Dot($relative, $up) * $scale
      )
    }
  )
}

try {
  for ($frame = 0; $frame -lt 42; $frame++) {
    $elapsed = $frame / 10
    $bitmap = [Drawing.Bitmap] $background.Clone()
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    $pixels = [IO.MemoryStream]::new()
    try {
      $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
      $graphics.FillRectangle($panel, 14, 14, 300, 80)
      $graphics.DrawString('Cam Ranh · đường lên tháp', $heading, [Drawing.Brushes]::White, 24, 21)
      $status = 'Cảnh báo nước dâng ' + ('{0:0.00}' -f [Math]::Min($elapsed, 3)) + ' / 3 s'
      $graphics.DrawString($status, $font, [Drawing.Brushes]::White, 24, 45)
      for ($i = 0; $i -lt $runners.Count; $i++) {
        $runner = $runners[$i]
        $tick = [Math]::Min($runner.Points.Count - 1, [int] [Math]::Floor($elapsed * $data.tickHz))
        if ($tick -gt 0) {
          $graphics.DrawLines($runner.Pen, [Drawing.PointF[]] $runner.Points[0..$tick])
        }
        $tip = $runner.Points[$tick]
        $graphics.FillEllipse($runner.Brush, $tip.X - 5, $tip.Y - 5, 10, 10)
        $label = $runner.Name
        if ($elapsed -ge $runner.Trace.time) { $label += ' · ' + ('{0:0.00}' -f $runner.Trace.time) + ' s' }
        $graphics.DrawString($label, $font, $runner.Brush, 24 + 125 * $i, 67)
      }
      $bitmap.Save($pixels, [Drawing.Imaging.ImageFormat]::Png)
      $pixels.Position = 0
      $decoded = [Windows.Media.Imaging.PngBitmapDecoder]::new($pixels, 'PreservePixelFormat', 'OnLoad').Frames[0]
      $meta = [Windows.Media.Imaging.BitmapMetadata]::new('gif')
      $meta.SetQuery('/grctlext/Delay', [uint16] 10)
      $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($decoded, $null, $meta, $null))
    } finally {
      $graphics.Dispose()
      $bitmap.Dispose()
      $pixels.Dispose()
    }
  }

  $path = Join-Path (Resolve-Path -LiteralPath (Split-Path $Output)).Path (Split-Path $Output -Leaf)
  $stream = [IO.File]::Create($path)
  try { $encoder.Save($stream) } finally { $stream.Dispose() }
  $check = [IO.File]::OpenRead($path)
  try {
    $count = [Windows.Media.Imaging.GifBitmapDecoder]::new($check, 'PreservePixelFormat', 'OnLoad').Frames.Count
    if ($count -ne 42) { throw "GIF has $count frames" }
    Write-Output "Cam Ranh replay overlay: $count frames"
  } finally { $check.Dispose() }
} finally {
  $background.Dispose()
  $font.Dispose()
  $heading.Dispose()
  $panel.Dispose()
  foreach ($runner in $runners) { $runner.Pen.Dispose(); $runner.Brush.Dispose() }
}
