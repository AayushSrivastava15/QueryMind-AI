param(
    [switch]$SkipInstaller
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $Root "frontend"
$BackendDir = Join-Path $Root "backend"
$ResourcesDir = Join-Path $PSScriptRoot "resources"
$ResFrontend = Join-Path $ResourcesDir "frontend"
$ResBackend = Join-Path $ResourcesDir "backend"

Write-Host "==> 1/4 Building React frontend (dist)..." -ForegroundColor Cyan
Push-Location $FrontendDir
npm.cmd run build
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Frontend build failed with exit code $LASTEXITCODE" }
Pop-Location

Write-Host "==> 2/4 Building Spring Boot backend JAR..." -ForegroundColor Cyan
Push-Location $BackendDir
.\mvnw.cmd package -DskipTests -o
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Backend Maven package failed with exit code $LASTEXITCODE" }
Pop-Location

Write-Host "==> 3/4 Staging desktop resources..." -ForegroundColor Cyan
if (Test-Path $ResourcesDir) {
    Remove-Item -Recurse -Force $ResourcesDir
}
New-Item -ItemType Directory -Force -Path $ResFrontend, $ResBackend | Out-Null
Copy-Item -Recurse -Force (Join-Path $FrontendDir "dist\*") $ResFrontend
Copy-Item -Force (Join-Path $BackendDir "target\querymind-backend-0.1.0-SNAPSHOT.jar") (Join-Path $ResBackend "querymind-backend.jar")

# Optionally bundle a trimmed JDK 21 runtime using jlink so end users don't need Java installed
$JlinkPath = (Get-Command jlink -ErrorAction SilentlyContinue).Source
if ($JlinkPath) {
    Write-Host "    Bundling trimmed Java runtime via jlink..." -ForegroundColor DarkCyan
    & $JlinkPath --add-modules java.base,java.logging,java.naming,java.sql,java.desktop,java.management,java.security.jgss,java.instrument,java.net.http,jdk.unsupported,jdk.crypto.ec `
        --strip-debug --no-man-pages --no-header-files --compress=zip-6 `
        --output (Join-Path $ResBackend "runtime")
} else {
    Write-Warning "jlink not found in PATH. End users will need Java 21 installed."
}

if (-not $SkipInstaller) {
    Write-Host "==> 4/4 Building Electron Windows installer (.exe)..." -ForegroundColor Cyan
    Push-Location $PSScriptRoot
    if (-not (Test-Path "node_modules")) {
        npm.cmd install
    }

    # Close any running non-elevated QueryMind AI instance so dist\win-unpacked is not locked
    Get-Process "QueryMind AI" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

    $OutDir = "dist"
    foreach ($Candidate in @("dist", "dist/release", "dist/release-next")) {
        $LockedFile = Join-Path $PSScriptRoot "$Candidate\win-unpacked\icudtl.dat"
        if (-not (Test-Path $LockedFile)) {
            $OutDir = $Candidate
            break
        }
        try {
            $fs = [System.IO.File]::Open($LockedFile, 'Open', 'ReadWrite', 'None')
            $fs.Close()
            $OutDir = $Candidate
            break
        } catch {
            Write-Warning "'$Candidate\win-unpacked\QueryMind AI.exe' is currently running; trying next output directory..."
            $OutDir = "dist/release-$(Get-Date -Format 'HHmmss')"
        }
    }

    npx.cmd electron-builder --win nsis "--config.directories.output=$OutDir"
    if ($LASTEXITCODE -ne 0) { Pop-Location; throw "electron-builder failed with exit code $LASTEXITCODE" }
    Pop-Location
    Write-Host "`nDone! Executable output: desktop\$OutDir\win-unpacked\QueryMind AI.exe" -ForegroundColor Green
} else {
    Write-Host "`nResources staged at desktop\resources\. Run 'cd desktop; npm.cmd install; npm.cmd start' to test locally." -ForegroundColor Green
}
