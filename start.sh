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
    return 1
  fi
  if ! docker info &> /dev/null; then
    return 1
  fi
  return 0
}

check_mongodb() {
  if docker exec solar-weather-mongo mongosh --eval "db.runCommand('ping')" --quiet &> /dev/null 2>&1; then
    return 0
  elif nc -z localhost 27017 2>/dev/null; then
    return 0
  else
    return 1
  fi
}

check_redis() {
  if docker exec solar-weather-redis redis-cli ping &> /dev/null 2>&1; then
    return 0
  elif nc -z localhost 6379 2>/dev/null; then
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
  while [ $retries -lt 30 ]; do
    local mongo_ok=false
    local redis_ok=false

    if check_mongodb; then mongo_ok=true; fi
    if check_redis; then redis_ok=true; fi

    if $mongo_ok && $redis_ok; then
      log_ok "基础设施服务已就绪"
      return 0
    fi

    retries=$((retries + 1))
    sleep 2
  done

  return 1
}

stop_infra() {
  log_info "停止基础设施服务..."
  docker compose down
  log_ok "服务已停止"
}

check_env() {
  log_info "检查运行环境..."

  if ! command -v node &> /dev/null; then
    log_err "Node.js 未安装"
    return 1
  fi
  log_ok "Node.js $(node -v)"

  if ! command -v npm &> /dev/null; then
    log_err "npm 未安装"
    return 1
  fi
  log_ok "npm $(npm -v)"

  if ! check_docker; then
    log_warn "Docker 未运行或未安装"
    log_warn "将尝试使用本地 MongoDB/Redis"
  fi

  if check_mongodb; then
    log_ok "MongoDB 已运行 (localhost:27017)"
  else
    log_err "MongoDB 未运行 (localhost:27017)"
    if check_docker; then
      log_warn "尝试通过 Docker Compose 启动..."
      if start_infra; then
        check_mongodb && log_ok "MongoDB 已启动"
      else
        log_err "MongoDB 启动失败"
        return 1
      fi
    else
      return 1
    fi
  fi

  if check_redis; then
    log_ok "Redis 已运行 (localhost:6379)"
  else
    log_warn "Redis 未运行 (localhost:6379)"
    if check_docker; then
      log_warn "尝试通过 Docker Compose 启动..."
      if start_infra; then
        check_redis && log_ok "Redis 已启动"
      fi
    fi
  fi

  if [ ! -d "node_modules" ]; then
    log_info "安装项目依赖..."
    npm install
    log_ok "项目依赖安装完成"
  else
    log_ok "项目依赖已安装"
  fi

  log_ok "环境检查通过"
  return 0
}

start_app() {
  echo ""
  echo "========================================="
  echo "  太阳活动与空间天气平台 - 启动检查"
  echo "========================================="
  echo ""

  if ! check_env; then
    echo ""
    echo "╔════════════════════════════════════════════════════════════╗"
    echo "║  ${RED}❌ 环境检查失败${NC}，无法启动服务                         ║"
    echo "║                                                           ║"
    echo "║  请检查：                                                 ║"
    echo "║  1. Docker Desktop 是否已启动                             ║"
    echo "║  2. 手动运行: docker compose up -d                       ║"
    echo "║  3. 或手动启动本机 MongoDB 和 Redis                      ║"
    echo "║                                                           ║"
    echo "║  单独检查环境: bash check-env.sh                         ║"
    echo "╚════════════════════════════════════════════════════════════╝"
    echo ""
    exit 1
  fi

  echo ""
  log_info "启动开发服务器..."
  echo ""
  echo "  后端: http://localhost:3001"
  echo "  前端: http://localhost:5173"
  echo ""
  echo "  按 Ctrl+C 停止服务"
  echo ""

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
