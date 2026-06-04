#!/bin/bash
set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info()  { echo -e "${BLUE}[INFO]${NC} $1"; }
log_ok()    { echo -e "${GREEN}[OK]${NC} $1"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_err()   { echo -e "${RED}[ERROR]${NC} $1"; }

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

check_docker() {
  if ! command -v docker &> /dev/null; then
    log_err "Docker 未安装，请先安装 Docker"
    exit 1
  fi
  if ! docker info &> /dev/null; then
    log_err "Docker 未启动，请先启动 Docker Desktop"
    exit 1
  fi
  log_ok "Docker 已就绪"
}

check_mongodb() {
  if docker exec solar-weather-mongo mongosh --eval "db.runCommand('ping')" &> /dev/null; then
    log_ok "MongoDB 已运行"
    return 0
  elif nc -z localhost 27017 2>/dev/null; then
    log_ok "MongoDB 已运行 (本地)"
    return 0
  else
    return 1
  fi
}

check_redis() {
  if docker exec solar-weather-redis redis-cli ping &> /dev/null; then
    log_ok "Redis 已运行"
    return 0
  elif nc -z localhost 6379 2>/dev/null; then
    log_ok "Redis 已运行 (本地)"
    return 0
  else
    return 1
  fi
}

start_infra() {
  log_info "启动 MongoDB 和 Redis 容器..."
  docker compose up -d

  log_info "等待服务就绪..."
  local retries=0
  local max_retries=30
  while [ $retries -lt $max_retries ]; do
    local mongo_ok=false
    local redis_ok=false

    if check_mongodb &> /dev/null; then mongo_ok=true; fi
    if check_redis &> /dev/null; then redis_ok=true; fi

    if $mongo_ok && $redis_ok; then
      log_ok "所有基础设施服务已就绪"
      return 0
    fi

    retries=$((retries + 1))
    sleep 2
  done

  log_err "服务启动超时，请检查 Docker 日志"
  docker compose logs
  exit 1
}

stop_infra() {
  log_info "停止基础设施服务..."
  docker compose down
  log_ok "服务已停止"
}

check_env() {
  local all_ok=true

  if ! command -v node &> /dev/null; then
    log_err "Node.js 未安装"
    all_ok=false
  else
    log_ok "Node.js $(node -v)"
  fi

  if ! command -v npm &> /dev/null; then
    log_err "npm 未安装"
    all_ok=false
  else
    log_ok "npm $(npm -v)"
  fi

  check_docker

  if check_mongodb; then
    :
  else
    log_warn "MongoDB 未运行，尝试启动..."
    start_infra
  fi

  if check_redis; then
    :
  else
    log_warn "Redis 未运行，尝试启动..."
    start_infra
  fi

  if [ ! -d "node_modules" ]; then
    log_info "安装项目依赖..."
    npm install
    log_ok "依赖安装完成"
  fi

  if $all_ok; then
    log_ok "环境检查通过"
  else
    log_err "环境检查未通过，请修复上述问题"
    exit 1
  fi
}

start_app() {
  check_env
  log_info "启动开发服务器..."
  npm run dev
}

case "${1:-start}" in
  start)
    start_app
    ;;
  stop)
    stop_infra
    ;;
  restart)
    stop_infra
    start_app
    ;;
  check)
    check_env
    ;;
  infra)
    start_infra
    ;;
  *)
    echo "用法: $0 {start|stop|restart|check|infra}"
    echo ""
    echo "  start   - 检查环境并启动开发服务器（默认）"
    echo "  stop    - 停止基础设施服务"
    echo "  restart - 重启所有服务"
    echo "  check   - 仅检查环境"
    echo "  infra   - 仅启动基础设施（MongoDB + Redis）"
    exit 1
    ;;
esac
