#!/bin/bash

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info()  { echo -e "${BLUE}[CHECK]${NC} $1"; }
log_ok()    { echo -e "${GREEN}[PASS]${NC} $1"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_err()   { echo -e "${RED}[FAIL]${NC} $1"; }

PASS=0
FAIL=0

check_node() {
  if command -v node &> /dev/null; then
    log_ok "Node.js $(node -v)"
    PASS=$((PASS + 1))
  else
    log_err "Node.js 未安装"
    FAIL=$((FAIL + 1))
  fi
}

check_npm() {
  if command -v npm &> /dev/null; then
    log_ok "npm $(npm -v)"
    PASS=$((PASS + 1))
  else
    log_err "npm 未安装"
    FAIL=$((FAIL + 1))
  fi
}

check_docker() {
  if ! command -v docker &> /dev/null; then
    log_warn "Docker 未安装（无法自动启动 MongoDB/Redis）"
    return 1
  fi
  if ! docker info &> /dev/null 2>&1; then
    log_warn "Docker 未运行（请启动 Docker Desktop）"
    return 1
  fi
  log_ok "Docker 已就绪"
  PASS=$((PASS + 1))
  return 0
}

check_mongodb() {
  local mongo_ok=false

  if command -v mongosh &> /dev/null; then
    if mongosh --eval "db.runCommand('ping')" --quiet &> /dev/null; then
      mongo_ok=true
    fi
  elif command -v mongo &> /dev/null; then
    if mongo --eval "db.runCommand('ping')" --quiet &> /dev/null 2>&1; then
      mongo_ok=true
    fi
  fi

  if ! $mongo_ok; then
    if docker exec solar-weather-mongo mongosh --eval "db.runCommand('ping')" --quiet &> /dev/null 2>&1; then
      mongo_ok=true
    elif nc -z localhost 27017 2>/dev/null; then
      mongo_ok=true
    fi
  fi

  if $mongo_ok; then
    log_ok "MongoDB 已运行 (localhost:27017)"
    PASS=$((PASS + 1))
    return 0
  else
    log_err "MongoDB 未运行 (localhost:27017)"
    FAIL=$((FAIL + 1))
    return 1
  fi
}

check_redis() {
  local redis_ok=false

  if command -v redis-cli &> /dev/null; then
    if redis-cli ping &> /dev/null 2>&1; then
      redis_ok=true
    fi
  fi

  if ! $redis_ok; then
    if docker exec solar-weather-redis redis-cli ping &> /dev/null 2>&1; then
      redis_ok=true
    elif nc -z localhost 6379 2>/dev/null; then
      redis_ok=true
    fi
  fi

  if $redis_ok; then
    log_ok "Redis 已运行 (localhost:6379)"
    PASS=$((PASS + 1))
    return 0
  else
    log_err "Redis 未运行 (localhost:6379)"
    FAIL=$((FAIL + 1))
    return 1
  fi
}

check_deps() {
  if [ -d "node_modules" ]; then
    log_ok "项目依赖已安装"
    PASS=$((PASS + 1))
  else
    log_warn "项目依赖未安装，正在安装..."
    npm install
    if [ $? -eq 0 ]; then
      log_ok "项目依赖安装完成"
      PASS=$((PASS + 1))
    else
      log_err "项目依赖安装失败"
      FAIL=$((FAIL + 1))
    fi
  fi
}

echo ""
echo "========================================="
echo "  太阳活动与空间天气平台 - 环境检测"
echo "========================================="
echo ""

check_node
check_npm

echo ""
log_info "检查基础设施服务..."
echo ""

MONGO_OK=false
REDIS_OK=false
DOCKER_OK=false

check_mongodb && MONGO_OK=true
check_redis && REDIS_OK=true
check_docker && DOCKER_OK=true

if ! $MONGO_OK || ! $REDIS_OK; then
  if $DOCKER_OK; then
    echo ""
    log_info "检测到部分服务未运行，尝试通过 Docker Compose 启动..."
    docker compose up -d
    
    log_info "等待服务就绪（最多30秒）..."
    local retries=0
    while [ $retries -lt 15 ]; do
      sleep 2
      if check_mongodb &> /dev/null; then MONGO_OK=true; fi
      if check_redis &> /dev/null; then REDIS_OK=true; fi
      if $MONGO_OK && $REDIS_OK; then break; fi
      retries=$((retries + 1))
      echo -n "."
    done
    echo ""
    
    check_mongodb && MONGO_OK=true || MONGO_OK=false
    check_redis && REDIS_OK=true || REDIS_OK=false
  else
    echo ""
    log_err "Docker 不可用，请手动启动 MongoDB 和 Redis："
    echo "  MongoDB: mongod --dbpath /path/to/data"
    echo "  Redis:   redis-server"
    echo ""
    log_info "或安装 Docker Desktop 后运行: docker compose up -d"
  fi
fi

echo ""
check_deps

echo ""
echo "========================================="
echo -e "  检测结果: ${GREEN}${PASS} 通过${NC}  ${RED}${FAIL} 失败${NC}"
echo "========================================="
echo ""

if [ $FAIL -gt 0 ]; then
  log_err "环境检测未通过，请修复上述问题后重试"
  exit 1
else
  log_ok "所有环境检测通过，可以启动服务"
  exit 0
fi
