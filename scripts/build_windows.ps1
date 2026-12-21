param(
    [ValidateSet("auto", "x64", "arm64")]
    [string]$Arch = "auto"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

if ($Arch -eq "auto") {
    $Arch = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "arm64" } else { "x64" }
}

Write-Host "=== ML Mastery: Windows ($Arch) Release Build ===" -ForegroundColor Cyan

flutter pub get
flutter test
flutter build windows --release

$releaseDir = Join-Path $ProjectRoot "build\windows\$Arch\runner\Release"
if (-not (Test-Path $releaseDir)) {
    throw "Expected Windows release directory not found: $releaseDir"
}

$distDir = Join-Path $ProjectRoot "dist\windows-$Arch"
New-Item -ItemType Directory -Force -Path $distDir | Out-Null
$zipPath = Join-Path $distDir "ml-mastery-windows-$Arch.zip"
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

Compress-Archive -Path "$releaseDir\*" -DestinationPath $zipPath -Force
$hash = (Get-FileHash $zipPath -Algorithm SHA256).Hash
"$hash  ml-mastery-windows-$Arch.zip" | Out-File "$zipPath.sha256" -Encoding utf8

Write-Host "Packaged portable Windows $Arch build: $zipPath" -ForegroundColor Green
Write-Host "SHA256: $hash" -ForegroundColor Green
