param(
    [switch]$SplitPerAbi
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "=== ML Mastery: Android Release APK Build ===" -ForegroundColor Cyan

# Verify zero INTERNET permission in release AndroidManifest.xml
$manifest = Get-Content "android/app/src/main/AndroidManifest.xml" -Raw
if ($manifest -match "android\.permission\.INTERNET") {
    throw "Release AndroidManifest.xml must not request INTERNET permission (100% offline guarantee)."
}

flutter pub get
flutter test

if ($SplitPerAbi) {
    flutter build apk --release --split-per-abi
} else {
    flutter build apk --release
}

$distDir = Join-Path $ProjectRoot "dist\android"
New-Item -ItemType Directory -Force -Path $distDir | Out-Null
Copy-Item "build\app\outputs\flutter-apk\*.apk" $distDir -Force

Get-ChildItem $distDir -Filter "*.apk" | ForEach-Object {
    $hash = (Get-FileHash $_.FullName -Algorithm SHA256).Hash
    Write-Host "Built: $($_.Name)  SHA256=$hash" -ForegroundColor Green
}
