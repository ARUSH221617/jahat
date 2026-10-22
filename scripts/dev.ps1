<#
.SYNOPSIS
    Jahat Monorepo Development & Debugging Runner (PowerShell)
.DESCRIPTION
    Convenient runner script for VS Code integrated terminal and PowerShell.
    Automatically handles execution policy, pnpm.cmd resolution, and debug flags.
.EXAMPLE
    .\scripts\dev.ps1                 # Interactive menu
    .\scripts\dev.ps1 api             # Run Core API Fastify server
    .\scripts\dev.ps1 ai              # Run AI Service Fastify server
    .\scripts\dev.ps1 web             # Run Next.js Web App
    .\scripts\dev.ps1 worker          # Run Transcoder Worker
    .\scripts\dev.ps1 all             # Run all backend + web services in parallel
    .\scripts\dev.ps1 debug-api       # Run Core API with debugger listening on port 9229
    .\scripts\dev.ps1 debug-ai        # Run AI Service with debugger listening on port 9230
    .\scripts\dev.ps1 debug-web       # Run Web with debugger listening on port 9228
    .\scripts\dev.ps1 app-win         # Run Flutter App on Windows Desktop
    .\scripts\dev.ps1 app-chrome      # Run Flutter App on Chrome Web
    .\scripts\dev.ps1 app-android     # Run Flutter App on Android Device
    .\scripts\dev.ps1 infra-up        # Start Docker Postgres, Redis & MinIO
    .\scripts\dev.ps1 infra-down      # Stop Docker containers
    .\scripts\dev.ps1 db-studio       # Open Prisma Studio
#>

param(
    [Parameter(Position=0)]
    [string]$Target = ""
)

$ErrorActionPreference = "Stop"

function Find-Pnpm {
    if (Get-Command "pnpm.cmd" -ErrorAction SilentlyContinue) {
        return "pnpm.cmd"
    }
    if (Get-Command "pnpm" -ErrorAction SilentlyContinue) {
        return "pnpm"
    }
    Write-Error "pnpm is not found in PATH. Please install pnpm (npm install -g pnpm)."
}

$pnpm = Find-Pnpm
$workspaceRoot = Split-Path -Parent $PSScriptRoot

Set-Location $workspaceRoot

function Show-Menu {
    Clear-Host
    Write-Host "==========================================================" -ForegroundColor Cyan
    Write-Host "         🚀 JAHAT MONOREPO RUN & DEBUG RUNNER            " -ForegroundColor Yellow
    Write-Host "==========================================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "  [Dev Servers]" -ForegroundColor Green
    Write-Host "    1)  All Services (Core API + AI Service + Web + Worker)"
    Write-Host "    2)  Backend Only (Core API + AI + Worker via Turbo)"
    Write-Host "    3)  Core API Fastify Server (Port 3001)"
    Write-Host "    4)  AI Service Fastify Server (Port 3002)"
    Write-Host "    5)  Transcoder Worker (BullMQ + FFmpeg)"
    Write-Host "    6)  Web Next.js Frontend (Port 3000)"
    Write-Host ""
    Write-Host "  [Debug Mode (Inspector Enabled)]" -ForegroundColor Magenta
    Write-Host "    7)  Debug: Core API (Inspect Port 9229)"
    Write-Host "    8)  Debug: AI Service (Inspect Port 9230)"
    Write-Host "    9)  Debug: Transcoder Worker (Inspect Port 9231)"
    Write-Host "    10) Debug: Web Next.js (Inspect Port 9228)"
    Write-Host ""
    Write-Host "  [Flutter Client (apps/jahat_app)]" -ForegroundColor Blue
    Write-Host "    11) Flutter: Windows Desktop"
    Write-Host "    12) Flutter: Chrome Web (Port 3001)"
    Write-Host "    13) Flutter: Android Device / Emulator"
    Write-Host "    14) Flutter: Pub Get & Clean"
    Write-Host "    15) Flutter: Run Unit & Widget Tests"
    Write-Host ""
    Write-Host "  [Infrastructure & Database]" -ForegroundColor DarkYellow
    Write-Host "    16) Docker: Start Infra (Postgres + Redis + MinIO)"
    Write-Host "    17) Docker: Stop Infra"
    Write-Host "    18) Prisma: Generate Client"
    Write-Host "    19) Prisma: Migrate Dev"
    Write-Host "    20) Prisma: Studio"
    Write-Host "    21) ADB: Reverse Ports for Android"
    Write-Host ""
    Write-Host "    0)  Exit"
    Write-Host "==========================================================" -ForegroundColor Cyan
    $choice = Read-Host "Select option (0-21)"
    return $choice
}

if ([string]::IsNullOrWhiteSpace($Target)) {
    $choice = Show-Menu
} else {
    $choice = $Target.ToLower().Trim()
}

switch ($choice) {
    "1" { & $pnpm run dev:all }
    "all" { & $pnpm run dev:all }
    
    "2" { & $pnpm run dev:turbo }
    "turbo" { & $pnpm run dev:turbo }
    
    "3" { & $pnpm run api:dev }
    "api" { & $pnpm run api:dev }
    
    "4" { & $pnpm run ai:dev }
    "ai" { & $pnpm run ai:dev }
    
    "5" { & $pnpm run transcoder:dev }
    "worker" { & $pnpm run transcoder:dev }
    "transcoder" { & $pnpm run transcoder:dev }
    
    "6" { & $pnpm run web:dev }
    "web" { & $pnpm run web:dev }
    
    "7" { & $pnpm run api:debug }
    "debug-api" { & $pnpm run api:debug }
    
    "8" { & $pnpm run ai:debug }
    "debug-ai" { & $pnpm run ai:debug }
    
    "9" { & $pnpm run transcoder:debug }
    "debug-worker" { & $pnpm run transcoder:debug }
    
    "10" { & $pnpm run web:debug }
    "debug-web" { & $pnpm run web:debug }
    
    "11" { 
        Push-Location "apps/jahat_app"
        try { flutter run -d windows } finally { Pop-Location }
    }
    "app-win" { 
        Push-Location "apps/jahat_app"
        try { flutter run -d windows } finally { Pop-Location }
    }
    
    "12" { 
        Push-Location "apps/jahat_app"
        try { flutter run -d chrome --web-port 3001 } finally { Pop-Location }
    }
    "app-chrome" { 
        Push-Location "apps/jahat_app"
        try { flutter run -d chrome --web-port 3001 } finally { Pop-Location }
    }
    
    "13" { 
        Push-Location "apps/jahat_app"
        try { flutter run } finally { Pop-Location }
    }
    "app-android" { 
        Push-Location "apps/jahat_app"
        try { flutter run } finally { Pop-Location }
    }
    
    "14" { 
        Push-Location "apps/jahat_app"
        try { 
            flutter clean
            flutter pub get
        } finally { Pop-Location }
    }
    "flutter-setup" { 
        Push-Location "apps/jahat_app"
        try { 
            flutter clean
            flutter pub get
        } finally { Pop-Location }
    }
    
    "15" { 
        Push-Location "apps/jahat_app"
        try { flutter test } finally { Pop-Location }
    }
    "flutter-test" { 
        Push-Location "apps/jahat_app"
        try { flutter test } finally { Pop-Location }
    }
    
    "16" { docker compose up -d postgres redis minio }
    "infra-up" { docker compose up -d postgres redis minio }
    
    "17" { docker compose down }
    "infra-down" { docker compose down }
    
    "18" { & $pnpm run db:generate }
    "db-generate" { & $pnpm run db:generate }
    
    "19" { & $pnpm run db:migrate }
    "db-migrate" { & $pnpm run db:migrate }
    
    "20" { & $pnpm run db:studio }
    "db-studio" { & $pnpm run db:studio }
    
    "21" { & $pnpm run adb:reverse }
    "adb" { & $pnpm run adb:reverse }
    
    "0" { Write-Host "Exited." -ForegroundColor Gray }
    "exit" { Write-Host "Exited." -ForegroundColor Gray }
    
    default {
        Write-Warning "Unknown target: '$choice'. Run '.\scripts\dev.ps1' with no arguments to view available options."
    }
}

