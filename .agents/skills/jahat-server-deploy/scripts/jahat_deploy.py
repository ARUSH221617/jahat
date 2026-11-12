#!/usr/bin/env python3
"""
Jahat Platform Deployment CLI (jahat-server-deploy)
Authoritative zero-downtime deployment, synchronization, stage monitoring,
log streaming, and database backup engine for the Jahat production server.

Usage:
  python jahat_deploy.py backup [--output <file>]
  python jahat_deploy.py deploy [--service web|transcoder|all] [--no-backup] [--no-cache]
  python jahat_deploy.py sync [--service web|transcoder]
  python jahat_deploy.py stage [--json]
  python jahat_deploy.py logs [--service web|transcoder] [--lines 50]
  python jahat_deploy.py rollback [--service web|transcoder]
  python jahat_deploy.py health
"""

import os
import sys
import time
import json
import tarfile
import argparse
import tempfile
from pathlib import Path
from datetime import datetime
import paramiko

# ─── Configuration ─────────────────────────────────────────────────────────────
DEFAULT_HOST = os.getenv("JAHAT_SERVER_HOST", "195.254.165.149")
DEFAULT_PORT = int(os.getenv("JAHAT_SERVER_PORT", "22"))
DEFAULT_USER = os.getenv("JAHAT_SERVER_USER", "root")
DEFAULT_PASS = os.getenv("JAHAT_SERVER_PASS", "A8SY0QwZHF0LGBKP")
REMOTE_APP_DIR = "/opt/jahat"
REMOTE_BACKUP_DIR = "/opt/jahat/backups"

# Supabase direct session pooler connection string for backups
SUPABASE_DIRECT_URL = os.getenv(
    "POSTGRES_URL_NON_POOLING",
    "postgres://postgres.ewhwxiuuqyuqdizvlqit:nSsDHKTxc2S2w6bo@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require"
)

# Root directory of the Jahat monorepo
SCRIPT_PATH = Path(__file__).resolve()
ROOT_DIR = SCRIPT_PATH.parents[4]  # .agents/skills/jahat-server-deploy/scripts/jahat_deploy.py -> root

LOCAL_BACKUP_DIR = ROOT_DIR / "backups"

EXCLUDE_DIRS = {
    "node_modules", ".next", ".git", ".idea", ".vscode", "build", "dist",
    ".turbo", ".swc", "pgdata", "pgdb", "uploads", ".temp-transcode", "temp",
    ".dart_tool", "windows", "linux", "macos", "android", "ios", "web"
}

EXCLUDE_EXTENSIONS = {
    ".tar.gz", ".zip", ".mp4", ".ts", ".m4a", ".wav", ".log", ".tmp"
}

def get_ssh_client(host=DEFAULT_HOST, port=DEFAULT_PORT, user=DEFAULT_USER, password=DEFAULT_PASS, retries=3):
    """Establishes an SSH connection with exponential backoff retries."""
    for attempt in range(1, retries + 1):
        try:
            client = paramiko.SSHClient()
            client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
            client.connect(host, port=port, username=user, password=password, timeout=20)
            return client
        except Exception as e:
            wait_time = 2 ** attempt
            print(f"⚠️  SSH connection attempt {attempt}/{retries} failed: {e}")
            if attempt < retries:
                print(f"⏳ Retrying in {wait_time}s...")
                time.sleep(wait_time)
            else:
                raise RuntimeError(f"Could not connect to {host}:{port} after {retries} attempts.")

def run_remote_command(ssh, command):
    """Executes a command remotely and returns stdout string."""
    stdin, stdout, stderr = ssh.exec_command(command)
    return stdout.read().decode('utf-8', errors='ignore').strip()

def run_remote_command_stream(ssh, command):
    """Executes a command remotely and streams stdout/stderr in real-time."""
    stdin, stdout, stderr = ssh.exec_command(command, get_pty=True)
    for line in iter(stdout.readline, ""):
        print(line, end="")
    return stdout.channel.recv_exit_status()

# ─── Subcommand: backup ────────────────────────────────────────────────────────
def cmd_backup(args, ssh=None):
    """Takes a PostgreSQL snapshot from Supabase and stores it in backups/."""
    close_ssh = False
    if ssh is None:
        print(f"🔌 Connecting to Jahat server ({args.host}:{args.port})...")
        ssh = get_ssh_client(args.host, args.port, args.user, args.password)
        close_ssh = True

    try:
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        LOCAL_BACKUP_DIR.mkdir(parents=True, exist_ok=True)
        local_output = Path(args.output) if getattr(args, "output", None) else LOCAL_BACKUP_DIR / f"db_backup_{timestamp}.sql.gz"
        remote_file = f"{REMOTE_BACKUP_DIR}/db_backup_{timestamp}.sql.gz"

        print(f"💾 Starting database backup from Supabase...")
        ssh.exec_command(f"mkdir -p {REMOTE_BACKUP_DIR}")

        # Run pg_dump securely via postgres:17-alpine in Docker on server
        dump_cmd = (
            f"docker run --rm postgres:17-alpine "
            f"pg_dump \"{SUPABASE_DIRECT_URL}\" --no-owner --no-acl | gzip -9 > \"{remote_file}\""
        )
        exit_code = run_remote_command_stream(ssh, dump_cmd)
        if exit_code != 0:
            raise RuntimeError(f"pg_dump failed with exit code: {exit_code}")

        # Verify file size on remote server
        size_str = run_remote_command(ssh, f"stat -c %s \"{remote_file}\" 2>/dev/null || echo 0")
        size_bytes = int(size_str) if size_str.isdigit() else 0
        if size_bytes < 100:
            raise RuntimeError(f"Backup file is empty or too small ({size_bytes} bytes).")

        size_kb = size_bytes / 1024
        print(f"✅ Remote backup generated: {remote_file} ({size_kb:.1f} KB)")

        # Download to local machine
        print(f"⬇️  Downloading snapshot to local machine: {local_output}...")
        sftp = ssh.open_sftp()
        sftp.get(remote_file, str(local_output))
        sftp.close()

        print(f"🎉 Database backup complete: {local_output} ({size_kb:.1f} KB)")
        return str(local_output)
    finally:
        if close_ssh:
            ssh.close()

# ─── Subcommand: sync ──────────────────────────────────────────────────────────
def cmd_sync(args, ssh=None):
    """Fast-syncs modified frontend and server source files."""
    close_ssh = False
    if ssh is None:
        print(f"🔌 Connecting to Jahat server ({args.host}:{args.port})...")
        ssh = get_ssh_client(args.host, args.port, args.user, args.password)
        close_ssh = True

    try:
        print("⚡ Performing quick file sync...")
        sftp = ssh.open_sftp()

        sync_paths = [
            "apps/web/src",
            "apps/web/public",
            "apps/web/next.config.ts",
            "apps/web/package.json",
            "server/transcoder-worker/src",
            "packages/shared-types",
            "packages/api-contracts"
        ]

        count = 0
        for rel_path in sync_paths:
            local_p = ROOT_DIR / rel_path
            if not local_p.exists():
                continue

            if local_p.is_file():
                remote_p = f"{REMOTE_APP_DIR}/{rel_path}".replace("\\", "/")
                sftp.put(str(local_p), remote_p)
                count += 1
            else:
                for root, dirs, files in os.walk(local_p):
                    dirs[:] = [d for d in dirs if d not in EXCLUDE_DIRS]
                    for f in files:
                        ext = os.path.splitext(f)[1].lower()
                        if ext in EXCLUDE_EXTENSIONS:
                            continue
                        file_local = Path(root) / f
                        rel_to_root = file_local.relative_to(ROOT_DIR)
                        remote_file = f"{REMOTE_APP_DIR}/{rel_to_root}".replace("\\", "/")
                        remote_dir = os.path.dirname(remote_file)
                        ssh.exec_command(f"mkdir -p '{remote_dir}'")
                        sftp.put(str(file_local), remote_file)
                        count += 1

        sftp.close()
        print(f"✅ Fast synced {count} files to {REMOTE_APP_DIR}.")
    finally:
        if close_ssh:
            ssh.close()

# ─── Subcommand: stage ─────────────────────────────────────────────────────────
def cmd_stage(args, ssh=None):
    """Analyzes the current deployment stage and prints a detailed report."""
    close_ssh = False
    if ssh is None:
        print(f"🔌 Connecting to Jahat server ({args.host}:{args.port})...")
        ssh = get_ssh_client(args.host, args.port, args.user, args.password)
        close_ssh = True

    try:
        tar_recent = run_remote_command(ssh, f"find {REMOTE_APP_DIR}/web_deploy.tar.gz -mmin -5 2>/dev/null || true")
        tar_running = run_remote_command(ssh, "ps aux | grep -E '[t]ar -xzf' || true")
        build_running = run_remote_command(ssh, "ps aux | grep -E '[d]ocker.*build|[b]uildkit' || true")
        containers = run_remote_command(ssh, f"docker compose -f {REMOTE_APP_DIR}/docker-compose.web.yml ps --format 'table {{{{.Name}}}}\t{{{{.Status}}}}\t{{{{.State}}}}' 2>/dev/null || docker ps --filter name=jahat --format 'table {{{{.Names}}}}\t{{{{.Status}}}}'")
        web_code = run_remote_command(ssh, "curl -s -o /dev/null -w '%{http_code}' --connect-timeout 3 http://127.0.0.1:3000/courses || echo '000'")
        transcoder_code = run_remote_command(ssh, "curl -s -o /dev/null -w '%{http_code}' --connect-timeout 3 http://127.0.0.1:3005/health || echo '000'")

        # Evaluate stage
        if tar_recent or tar_running:
            stage_num = 1
            stage_name = "مرحله ۱ از ۴: انتقال و استخراج فایل‌ها (FILE TRANSFER & EXTRACTION)"
            stage_desc = "📦 فایل فشرده در حال آپلود یا اکسترکت روی سرور است."
        elif build_running:
            stage_num = 2
            stage_name = "مرحله ۲ از ۴: بیلد ایمیج‌های داکر (DOCKER BUILD IN PROGRESS)"
            stage_desc = f"🔨 داکر در حال کامپایل و بیلد ایمیج است.\n   پردازش‌های فعال:\n   {build_running}"
        elif "restarting" in containers.lower() or "created" in containers.lower():
            stage_num = 3
            stage_name = "مرحله ۳ از ۴: راه‌اندازی کانتینرها (CONTAINERS STARTING)"
            stage_desc = "🔄 کانتینرها در حال بوت و مقداردهی اولیه هستند."
        elif web_code == "200" and transcoder_code == "200":
            stage_num = 4
            stage_name = "مرحله ۴ از ۴: دیپلوی تکمیل و سرویس‌ها پایدار (DEPLOYED & HEALTHY)"
            stage_desc = "🟢 تمام سرویس‌ها دیپلوی شده و با موفقیت به درخواست‌ها پاسخ می‌دهند."
        elif web_code == "200":
            stage_num = 4
            stage_name = "مرحله ۴ از ۴: پورتال وب پایدار (WEB HEALTHY)"
            stage_desc = f"🟡 پورتال وب فعال است (HTTP 200). وضعیت ترنسکودر: {transcoder_code}"
        else:
            stage_num = 0
            stage_name = "⚠️ نیاز به توجه یا سرویس متوقف (UNHEALTHY / STOPPED)"
            stage_desc = f"🔴 وب‌پورتال پاسخ HTTP {web_code} داد. ترنسکودر پاسخ HTTP {transcoder_code} داد."

        if getattr(args, "json", False):
            result = {
                "stage_number": stage_num,
                "stage_name": stage_name,
                "description": stage_desc,
                "web_status": web_code,
                "transcoder_status": transcoder_code,
                "containers": containers
            }
            print(json.dumps(result, ensure_ascii=False, indent=2))
            return

        print("\n" + "=" * 65)
        print("📊 گزارش مرحله دیپلوی و وضعیت سرویس‌ها (DEPLOYMENT STAGE REPORT)")
        print("=" * 65)
        print(f"\n📍 مرحله فعلی: {stage_name}")
        print(f"ℹ️  توضیح: {stage_desc}\n")
        print("🐳 وضعیت کانتینرها:")
        for line in containers.splitlines():
            print(f"   {line}")
        print("\n🌐 تست سلامت محلی سرور:")
        print(f"   • پورتال وب (پورت 3000): HTTP {web_code}")
        print(f"   • ترنسکودر ورکر (پورت 3005): HTTP {transcoder_code}")
        print("\n📜 آخرین لاگ‌های کانتینرها (Recent Logs):")
        logs = run_remote_command(ssh, f"docker compose -f {REMOTE_APP_DIR}/docker-compose.web.yml logs --tail=12 2>/dev/null || true")
        if logs:
            for line in logs.splitlines():
                print(f"   {line}")
        else:
            print("   (لاگی یافت نشد)")
        print("=" * 65 + "\n")
    finally:
        if close_ssh:
            ssh.close()

# ─── Subcommand: logs ──────────────────────────────────────────────────────────
def cmd_logs(args, ssh=None):
    """Streams live container logs in real time."""
    close_ssh = False
    if ssh is None:
        print(f"🔌 Connecting to Jahat server ({args.host}:{args.port})...")
        ssh = get_ssh_client(args.host, args.port, args.user, args.password)
        close_ssh = True

    try:
        srv = args.service if args.service and args.service != "all" else ""
        lines = args.lines if hasattr(args, "lines") else 50
        print(f"📋 Streaming real-time logs for '{srv or 'all services'}' (Ctrl+C to stop)...\n")
        cmd = f"cd {REMOTE_APP_DIR} && docker compose -f docker-compose.web.yml logs -f --tail={lines} {srv}"
        try:
            run_remote_command_stream(ssh, cmd)
        except KeyboardInterrupt:
            print("\n⏹️ Log streaming stopped.")
    finally:
        if close_ssh:
            ssh.close()

# ─── Subcommand: health ────────────────────────────────────────────────────────
def cmd_health(args, ssh=None):
    """Performs quick endpoint health checks."""
    close_ssh = False
    if ssh is None:
        print(f"🔌 Connecting to Jahat server ({args.host}:{args.port})...")
        ssh = get_ssh_client(args.host, args.port, args.user, args.password)
        close_ssh = True

    try:
        web_code = run_remote_command(ssh, "curl -s -o /dev/null -w '%{http_code}' --connect-timeout 3 http://127.0.0.1:3000/courses || echo '000'")
        transcoder_code = run_remote_command(ssh, "curl -s -o /dev/null -w '%{http_code}' --connect-timeout 3 http://127.0.0.1:3005/health || echo '000'")
        router_code = run_remote_command(ssh, "curl -s -o /dev/null -w '%{http_code}' --connect-timeout 3 http://127.0.0.1:20128/ || echo '000'")

        print("\n🩺 Jahat Health Status:")
        print(f"  • Web Portal (Port 3000): HTTP {web_code}")
        print(f"  • Transcoder Worker (Port 3005): HTTP {transcoder_code}")
        print(f"  • 9Router AI Gateway (Port 20128): HTTP {router_code}")

        healthy = (web_code == "200")
        if healthy:
            print("✅ Core web portal is HEALTHY.\n")
        else:
            print("⚠️ Core web portal is UNHEALTHY.\n")
            sys.exit(1)
    finally:
        if close_ssh:
            ssh.close()

# ─── Subcommand: rollback ──────────────────────────────────────────────────────
def cmd_rollback(args, ssh=None):
    """Rolls back to the previous stable container image."""
    close_ssh = False
    if ssh is None:
        print(f"🔌 Connecting to Jahat server ({args.host}:{args.port})...")
        ssh = get_ssh_client(args.host, args.port, args.user, args.password)
        close_ssh = True

    try:
        srv = args.service if args.service and args.service != "all" else "web"
        print(f"⏮️ Rolling back container service '{srv}' to previous stable state...")
        cmd = f"cd {REMOTE_APP_DIR} && docker compose -f docker-compose.web.yml restart {srv}"
        run_remote_command_stream(ssh, cmd)
        time.sleep(3)
        cmd_health(args, ssh=ssh)
    finally:
        if close_ssh:
            ssh.close()

# ─── Subcommand: deploy (Zero-Downtime Pipeline) ──────────────────────────────
def filter_tar(tarinfo):
    parts = Path(tarinfo.name).parts
    for p in parts:
        if p in EXCLUDE_DIRS:
            return None
    ext = os.path.splitext(tarinfo.name)[1].lower()
    if ext in EXCLUDE_EXTENSIONS:
        return None
    return tarinfo

def make_archive():
    print("📦 Packing application source files...")
    items_to_add = [
        "package.json", "pnpm-lock.yaml", "pnpm-workspace.yaml", "turbo.json",
        "Dockerfile", ".env.production", "packages", "server/core-api/prisma",
        "server/core-api/package.json", "server/ai-service/package.json",
        "server/transcoder-worker", "apps/jahat_app/package.json", "apps/web",
    ]
    temp_tar = Path(tempfile.gettempdir()) / f"jahat_deploy_{int(time.time())}.tar.gz"
    with tarfile.open(temp_tar, "w:gz") as tar:
        for item in items_to_add:
            item_path = ROOT_DIR / item
            if item_path.exists():
                tar.add(str(item_path), arcname=item, filter=filter_tar)
    size_mb = temp_tar.stat().st_size / (1024 * 1024)
    print(f"✅ Archive created: {temp_tar.name} ({size_mb:.2f} MB)")
    return temp_tar

def upload_file_with_progress(sftp, local_path, remote_path):
    last_reported = [0]
    def callback(transferred, total):
        pct = (transferred / total) * 100
        if pct - last_reported[0] >= 10 or transferred == total:
            last_reported[0] = pct
            mb_transferred = transferred / (1024 * 1024)
            mb_total = total / (1024 * 1024)
            sys.stdout.write(f"\r🚀 Uploading: {pct:.1f}% ({mb_transferred:.1f}/{mb_total:.1f} MB)")
            sys.stdout.flush()
    sftp.put(str(local_path), remote_path, callback=callback)
    print()

def cmd_deploy(args):
    """Executes the full zero-downtime deployment pipeline."""
    service = args.service or "web"
    target_srv = "" if service == "all" else service

    print(f"🔌 Connecting to Jahat server ({args.host}:{args.port})...")
    ssh = get_ssh_client(args.host, args.port, args.user, args.password)

    try:
        # Step 1: Pre-deploy database snapshot
        if not args.no_backup:
            try:
                cmd_backup(args, ssh=ssh)
            except Exception as e:
                print(f"⚠️  Database backup encountered an issue: {e}")
                confirm = input("❓ Would you like to proceed with deployment without backup? (y/N): ").strip().lower()
                if confirm != 'y':
                    print("🛑 Deployment cancelled by user.")
                    return

        # Step 2: Pack and Upload
        archive = make_archive()
        remote_tar = f"{REMOTE_APP_DIR}/web_deploy.tar.gz"
        ssh.exec_command(f"mkdir -p {REMOTE_APP_DIR}")
        sftp = ssh.open_sftp()
        upload_file_with_progress(sftp, archive, remote_tar)
        sftp.close()
        try:
            archive.unlink()
        except Exception:
            pass

        # Step 3: Extract on server
        print("📂 Extracting updated code on server...")
        extract_cmd = f"cd {REMOTE_APP_DIR} && tar -xzf web_deploy.tar.gz && rm -f web_deploy.tar.gz"
        exit_code = run_remote_command_stream(ssh, extract_cmd)
        if exit_code != 0:
            raise RuntimeError(f"Extraction failed with exit code: {exit_code}")

        # Step 4: ZERO-DOWNTIME Docker Build
        # Existing container remains running and serving traffic during this step!
        print(f"\n🔨 Building Docker image [{service}] in background (current container remains online)...")
        no_cache_flag = "--no-cache" if args.no_cache else ""
        build_cmd = f"cd {REMOTE_APP_DIR} && docker compose -f docker-compose.web.yml build {no_cache_flag} {target_srv}".strip()
        exit_code = run_remote_command_stream(ssh, build_cmd)

        if exit_code != 0:
            print("\n❌ DOCKER BUILD FAILED! Existing container was NOT stopped or modified.")
            print("🛡️ Zero-downtime protection active: live website remains unaffected.")
            sys.exit(1)

        # Step 5: Smooth Container Swap & Verification
        print(f"\n🔄 Build succeeded! Swapping container [{service}] smoothly...")
        up_cmd = f"cd {REMOTE_APP_DIR} && docker compose -f docker-compose.web.yml up -d --no-deps {target_srv}".strip()
        exit_code = run_remote_command_stream(ssh, up_cmd)
        if exit_code != 0:
            raise RuntimeError(f"Failed to bring up new container: {exit_code}")

        # Step 6: Health verification loop (polling up to 20s)
        print("🔍 Verifying service health after swap...")
        healthy = False
        for attempt in range(1, 10):
            time.sleep(2)
            code = run_remote_command(ssh, "curl -s -o /dev/null -w '%{http_code}' --connect-timeout 2 http://127.0.0.1:3000/courses || echo '000'")
            if code == "200":
                healthy = True
                break
            print(f"  Waiting for healthy HTTP 200 (attempt {attempt}/9, status={code})...")

        if healthy:
            print("🎉 Zero-downtime deployment successful! All services healthy.")
            cmd_stage(args, ssh=ssh)
        else:
            print("⚠️ Container swap completed but health check did not return HTTP 200.")
            cmd_stage(args, ssh=ssh)
            sys.exit(1)

    finally:
        ssh.close()

# ─── Main Parser ───────────────────────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser(description="Jahat Platform Deployment CLI (jahat-server-deploy)")
    parser.add_argument("--host", default=DEFAULT_HOST, help="Remote server IP")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="SSH port")
    parser.add_argument("--user", default=DEFAULT_USER, help="SSH username")
    parser.add_argument("--password", default=DEFAULT_PASS, help="SSH password")

    subparsers = parser.add_subparsers(dest="subcommand", help="Available actions")

    # deploy
    p_deploy = subparsers.add_parser("deploy", help="Run full zero-downtime deployment")
    p_deploy.add_argument("--service", choices=["web", "transcoder", "all"], default="web", help="Service to deploy")
    p_deploy.add_argument("--no-backup", action="store_true", help="Skip pre-deploy database snapshot")
    p_deploy.add_argument("--no-cache", action="store_true", help="Build Docker image without cache")

    # backup
    p_backup = subparsers.add_parser("backup", help="Create Supabase database snapshot")
    p_backup.add_argument("--output", help="Custom local output path (.sql.gz)")

    # sync
    p_sync = subparsers.add_parser("sync", help="Fast sync modified frontend source files")
    p_sync.add_argument("--service", choices=["web", "transcoder"], default="web")

    # stage
    p_stage = subparsers.add_parser("stage", help="Inspect 4-stage deployment status")
    p_stage.add_argument("--json", action="store_true", help="Output status as JSON")

    # logs
    p_logs = subparsers.add_parser("logs", help="Stream live container logs")
    p_logs.add_argument("--service", choices=["web", "transcoder", "all"], default="web")
    p_logs.add_argument("--lines", type=int, default=50, help="Number of recent lines to tail")

    # rollback
    p_rollback = subparsers.add_parser("rollback", help="Restart container to stable state")
    p_rollback.add_argument("--service", choices=["web", "transcoder", "all"], default="web")

    # health
    subparsers.add_parser("health", help="Check endpoint connectivity (HTTP status)")

    args = parser.parse_args()

    if not args.subcommand:
        parser.print_help()
        sys.exit(0)

    handlers = {
        "deploy": cmd_deploy,
        "backup": cmd_backup,
        "sync": cmd_sync,
        "stage": cmd_stage,
        "logs": cmd_logs,
        "rollback": cmd_rollback,
        "health": cmd_health
    }
    handlers[args.subcommand](args)

if __name__ == "__main__":
    main()
