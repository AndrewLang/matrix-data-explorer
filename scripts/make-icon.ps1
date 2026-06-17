Add-Type -AssemblyName System.Drawing

$size = 1024
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.Clear([System.Drawing.Color]::Transparent)

function New-RoundedRect($x, $y, $w, $h, $r) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $d = $r * 2
    $path.AddArc($x, $y, $d, $d, 180, 90)
    $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
    $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $path.CloseFigure()
    return $path
}

$margin = 72
$bgW = $size - 2 * $margin
$bg = New-RoundedRect $margin $margin $bgW $bgW 190
$rect = New-Object System.Drawing.Rectangle $margin, $margin, $bgW, $bgW
$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, [System.Drawing.Color]::FromArgb(255, 75, 150, 255), [System.Drawing.Color]::FromArgb(255, 10, 45, 130), 50)
$g.FillPath($brush, $bg)

$gridStart = 300
$cell = 120
$gap = 38
$cols = 3
$rows = 3

$pattern = @(
    @(255, 255, 130),
    @(130, 255, 255),
    @(255, 130, 255)
)

for ($row = 0; $row -lt $rows; $row++) {
    for ($col = 0; $col -lt $cols; $col++) {
        $x = $gridStart + $col * ($cell + $gap)
        $y = $gridStart + $row * ($cell + $gap)
        $alpha = $pattern[$row][$col]
        $cellPath = New-RoundedRect $x $y $cell $cell 26
        $cellBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb($alpha, 255, 255, 255))
        $g.FillPath($cellBrush, $cellPath)
        $cellBrush.Dispose()
        $cellPath.Dispose()
    }
}

$out = Join-Path (Get-Location) 'app-icon.png'
$bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
Write-Host "Saved $out"
