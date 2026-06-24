Add-Type -AssemblyName System.Drawing

$size = 1024
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.Clear([System.Drawing.Color]::Transparent)

$cx = $size / 2
$rx = 390
$ry = 108
$left = $cx - $rx
$right = $cx + $rx
$ellW = $rx * 2
$ellH = $ry * 2
$sectionH = 165
$topY = ($size / 2) - 2 * $sectionH
$arcYs = @(
    ($topY + $sectionH),
    ($topY + 2 * $sectionH),
    ($topY + 3 * $sectionH),
    ($topY + 4 * $sectionH)
)
$bottomY = $arcYs[-1]

$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 92, 192, 255), 46)
$pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round

$g.DrawLine($pen, $left, $topY, $left, $bottomY)
$g.DrawLine($pen, $right, $topY, $right, $bottomY)

$g.DrawEllipse($pen, $left, ($topY - $ry), $ellW, $ellH)
foreach ($ay in $arcYs) {
    $g.DrawArc($pen, $left, ($ay - $ry), $ellW, $ellH, 0, 180)
}

$pen.Dispose()

$out = Join-Path (Get-Location) 'app-icon.png'
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
Write-Host "Saved $out"
