#!/usr/bin/env bash
# Jahat Monorepo Development & Debugging Runner (Bash)

set -e

WORKSPACE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$WORKSPACE_ROOT"

target="${1:-}"

show_menu() {
  clear
  echo "=========================================================="
  echo "         🚀 JAHAT MONOREPO RUN & DEBUG RUNNER            "
  echo "=========================================================="
  echo ""
  echo "  [Dev Servers]"
  echo "    1)  All Services (Core API + AI Service + Web + Worker)"
  echo "    2)  Backend Only (Core API + AI + Worker via Turbo)"
  echo "    3)  Core API Fastify Server (Port 3001)"
  echo "    4)  AI Service Fastify Server (Port 3002)"
  echo "    5)  Transcoder Worker (BullMQ + FFmpeg)"
  echo "    6)  Web Next.js Frontend (Port 3000)"
  echo ""
  echo "  [Debug Mode (Inspector Enabled)]"
  echo "    7)  Debug: Core API (Inspect Port 9229)"
  echo "    8)  Debug: AI Service (Inspect Port 9230)"
  echo "    9)  Debug: Transcoder Worker (Inspect Port 9231)"
  echo "    10) Debug: Web Next.js (Inspect Port 9228)"
  echo ""
  echo "  [Flutter Client (apps/jahat_app)]"
  echo "    11) Flutter: Chrome Web (Port 3001)"
  echo "    12) Flutter: Mobile / Default Device"
  echo "    13) Flutter: Pub Get & Clean"
  echo "    14) Flutter: Run Unit & Widget Tests"
  echo ""
  echo "  [Infrastructure & Database]"
  echo "    15) Docker: Start Infra (Postgres + Redis + MinIO)"
  echo "    16) Docker: Stop Infra"
  echo "    17) Prisma: Generate Client"
  echo "    18) Prisma: Migrate Dev"
  echo "    19) Prisma: Studio"
  echo "    20) ADB: Reverse Ports for Android"
  echo ""
  echo "    0)  Exit"
  echo "=========================================================="
  read -rp "Select option (0-20): " choice
  echo "$choice"
}

if [ -z "$target" ]; then
  choice=$(show_menu)
else
  choice="$target"
fi

case "$choice" in
  1|all) pnpm run dev:all ;;
  2|turbo) pnpm run dev:turbo ;;
  3|api) pnpm run api:dev ;;
  4|ai) pnpm run ai:dev ;;
  5|worker|transcoder) pnpm run transcoder:dev ;;
  6|web) pnpm run web:dev ;;
  7|debug-api) pnpm run api:debug ;;
  8|debug-ai) pnpm run ai:debug ;;
  9|debug-worker) pnpm run transcoder:debug ;;
  10|debug-web) pnpm run web:debug ;;
  11|app-chrome) (cd apps/jahat_app && flutter run -d chrome --web-port 3001) ;;
  12|app-android|app) (cd apps/jahat_app && flutter run) ;;
  13|flutter-setup) (cd apps/jahat_app && flutter clean && flutter pub get) ;;
  14|flutter-test) (cd apps/jahat_app && flutter test) ;;
  15|infra-up) docker compose up -d postgres redis minio ;;
  16|infra-down) docker compose down ;;
  17|db-generate) pnpm run db:generate ;;
  18|db-migrate) pnpm run db:migrate ;;
  19|db-studio) pnpm run db:studio ;;
  20|adb) pnpm run adb:reverse ;;
  0|exit) echo "Exited." ;;
  *) echo "Unknown target: '$choice'. Run './scripts/dev.sh' without arguments to see options." ;;
esac

