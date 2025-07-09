# Create target directory if it doesn't exist
$targetDir = Join-Path -Path $PSScriptRoot -ChildPath "public\textures\environment"
if (-not (Test-Path -Path $targetDir)) {
    New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
}

# Environment maps to download
$envMaps = @(
    @{
        Name = 'studio_small_03_1k.hdr'
        Url = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_03_1k.hdr'
    },
    @{
        Name = 'kloppenheim_06_puresky_1k.hdr'
        Url = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloppenheim_06_puresky_1k.hdr'
    },
    @{
        Name = 'dikhololo_night_1k.hdr'
        Url = 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/dikhololo_night_1k.hdr'
    }
)

# Download each file
foreach ($map in $envMaps) {
    $outputPath = Join-Path -Path $targetDir -ChildPath $map.Name
    Write-Host "Downloading $($map.Url) to $outputPath"
    
    try {
        Invoke-WebRequest -Uri $map.Url -OutFile $outputPath -UseBasicParsing
        Write-Host "Successfully downloaded $($map.Name)" -ForegroundColor Green
    }
    catch {
        Write-Host "Failed to download $($map.Name): $_" -ForegroundColor Red
    }
}

Write-Host "Download process completed." -ForegroundColor Cyan
