#!/usr/bin/env bash
# smc-weknora 运维封装：固定项目名与编排文件，避免作用到本机其他服务。
# 用法: sudo /data/projects/weknora/deploy-docs/wk.sh <命令> [参数]
set -euo pipefail

ROOT=/data/projects/weknora
PROJECT=smc-weknora
COMPOSE=(docker compose -p "$PROJECT" -f docker-compose.yml -f deploy-docs/docker-compose.smc.yml)
SERVICES=(frontend app docreader postgres redis)
EMBED_SERVICE=frontend-knowledge-embed
EMBED_CONTAINER=smc-weknora-frontend-knowledge-embed
FULL_APP_CONTAINER=smc-weknora-frontend
EMBED_COMPOSE=(docker compose -p "$PROJECT" -f docker-compose.yml -f deploy-docs/docker-compose.smc.yml --profile knowledge-embed)

cd "$ROOT"

usage() {
  cat <<'EOF'
用法: wk.sh <命令> [服务] [参数]

状态
  ps                     容器状态
  health                 容器健康 + 网页/API 探活
  version                源码版本、镜像标签与 ID
  stats                  资源占用快照

日志
  logs [服务] [行数]     查看日志（默认全部服务、200 行）
  logs-f [服务]          实时跟随

生命周期
  up                     启动/创建（应用 .env 与覆盖文件变更）
  stop                   停止（保留容器与数据）
  start                  启动已停止的容器
  restart [服务]         重启
  recreate <服务>        按当前镜像重建单个容器（改 .env 后必用）
  down                   删除容器与网络（数据卷保留，绝不带 -v）

构建与备份
  build                  从源码重建 app/frontend/docreader
  backup                 备份数据库 + 文件 + 配置

Knowledge Embed (8089, profile knowledge-embed; 不改 8088)
  embed-up               仅启动 frontend-knowledge-embed
  embed-stop             仅停止 frontend-knowledge-embed
  embed-restart          仅重启 frontend-knowledge-embed
  embed-recreate         按当前镜像重建 8089（不重建 8088）
  embed-logs [行数]      8089 日志
  embed-health           8089 探活（并核对 8088 仍存在）
  embed-build            构建 Knowledge Embed 镜像
  embed-rollback         停止 8089；可选 WEKNORA_KB_EMBED_ROLLBACK_IMAGE 回滚镜像

示例
  sudo wk.sh logs docreader 100
  sudo wk.sh recreate app
  sudo wk.sh embed-up
EOF
}

need_svc() {
  [ $# -ge 1 ] || { echo "缺少服务名，可选: ${SERVICES[*]}" >&2; exit 2; }
  case " ${SERVICES[*]} " in *" $1 "*) ;; *) echo "未知服务: $1（可选: ${SERVICES[*]}）" >&2; exit 2;; esac
}

cmd="${1:-help}"
[ $# -gt 0 ] && shift

case "$cmd" in
  help|-h|--help) usage ;;

  ps)     "${COMPOSE[@]}" ps ;;

  health)
    for s in "${SERVICES[@]}"; do
      st=$(docker inspect -f '{{.State.Status}}{{if .State.Health}}/{{.State.Health.Status}}{{end}}' "smc-weknora-$s" 2>/dev/null || echo missing)
      printf '  %-28s %s\n' "smc-weknora-$s" "$st"
    done
    printf '  %-28s ' "app /health"
    docker exec smc-weknora-app curl -sf http://localhost:8080/health || echo FAIL
    WEB_BIND=$(grep -E '^WEKNORA_WEB_BIND=' .env | cut -d= -f2- || true)
    WEB_PORT=$(grep -E '^WEKNORA_WEB_PORT=' .env | cut -d= -f2- || true)
    WEB_BIND="${WEB_BIND:-127.0.0.1}"; WEB_PORT="${WEB_PORT:-18080}"
    printf '  %-28s ' "web $WEB_BIND:$WEB_PORT"
    curl -s -o /dev/null -w '%{http_code}\n' "http://$WEB_BIND:$WEB_PORT/"
    ;;

  version)
    echo "源码:      $(git -c safe.directory="$ROOT" -C "$ROOT" describe --tags --always)"
    echo "提交:      $(git -c safe.directory="$ROOT" -C "$ROOT" rev-parse HEAD)"
    tag=$(grep -E '^WEKNORA_VERSION=' .env | cut -d= -f2-)
    echo "镜像标签:  $tag"
    for i in wechatopenai/weknora-app wechatopenai/weknora-ui wechatopenai/weknora-docreader; do
      printf '  %-46s %s\n' "$i:$tag" "$(docker inspect -f '{{.Id}}' "$i:$tag" 2>/dev/null || echo missing)"
    done
    ;;

  stats) docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.CPUPerc}}' | grep -E 'NAME|smc-weknora' ;;

  logs)
    if [ $# -ge 1 ]; then need_svc "$1"; svc="$1"; shift; else svc=""; fi
    n="${1:-200}"
    if [ -n "$svc" ]; then "${COMPOSE[@]}" logs --tail="$n" "$svc"; else "${COMPOSE[@]}" logs --tail="$n"; fi
    ;;

  logs-f)
    if [ $# -ge 1 ]; then need_svc "$1"; exec "${COMPOSE[@]}" logs -f --tail=200 "$1"; fi
    exec "${COMPOSE[@]}" logs -f --tail=200
    ;;

  up)       "${COMPOSE[@]}" up -d --no-build ;;
  stop)     "${COMPOSE[@]}" stop ;;
  start)    "${COMPOSE[@]}" start ;;
  restart)
    if [ $# -ge 1 ]; then need_svc "$1"; "${COMPOSE[@]}" restart "$1"; else "${COMPOSE[@]}" restart; fi
    ;;

  recreate)
    need_svc "${1:-}"
    "${COMPOSE[@]}" up -d --no-build --force-recreate --no-deps "$1"
    ;;

  down)
    for a in "$@"; do
      case "$a" in
        -v|--volumes) echo "拒绝: down 不允许带 $a（会删除数据卷）" >&2; exit 1;;
      esac
    done
    "${COMPOSE[@]}" down
    ;;

  build)  "${COMPOSE[@]}" build app frontend docreader ;;

  backup) exec "$ROOT/deploy-docs/backup.sh" ;;

  embed-up|embed-stop|embed-restart|embed-recreate|embed-logs|embed-health|embed-build|embed-rollback)
    embed_port() {
      grep -E '^WEKNORA_KB_EMBED_PORT=' .env 2>/dev/null | cut -d= -f2- || true
    }
    embed_bind() {
      b=$(grep -E '^WEKNORA_KB_EMBED_BIND=' .env 2>/dev/null | cut -d= -f2- || true)
      if [ -z "$b" ]; then
        b=$(grep -E '^WEKNORA_WEB_BIND=' .env 2>/dev/null | cut -d= -f2- || true)
      fi
      printf '%s' "${b:-127.0.0.1}"
    }
    snapshot_full_app() {
      docker inspect -f '{{.Id}} {{.Image}} {{json .HostConfig.PortBindings}} {{.State.Status}}' "$FULL_APP_CONTAINER" 2>/dev/null || echo missing
    }
    snapshot_volumes() {
      docker volume ls -q | grep -E '^smc-weknora-' | sort
    }
    assert_full_app_unchanged() {
      before="$1"
      after=$(snapshot_full_app)
      if [ "$before" != "$after" ]; then
        echo "FULL_APP_CHANGED_UNEXPECTEDLY" >&2
        echo "T0: $before" >&2
        echo "T1: $after" >&2
        return 1
      fi
      return 0
    }
    backend_healthy() {
      docker exec smc-weknora-app curl -sf http://localhost:8080/health >/dev/null 2>&1
    }
    case "$cmd" in
      embed-build)
        sha=$(git -c safe.directory="$ROOT" -C "$ROOT" rev-parse --short HEAD)
        ver=$(tr -d '[:space:]' < "$ROOT/VERSION")
        export VITE_FRONTEND_COMMIT="$sha"
        export WEKNORA_KB_EMBED_IMAGE_TAG="${ver}-embed-v1.0-${sha}"
        "${EMBED_COMPOSE[@]}" build "$EMBED_SERVICE"
        ;;
      embed-up)
        t0=$(snapshot_full_app)
        t0vol=$(snapshot_volumes)
        if ! backend_healthy; then
          echo "BACKEND_NOT_HEALTHY" >&2
          exit 1
        fi
        port=$(embed_port); port="${port:-8089}"
        bind=$(embed_bind)
        if command -v ss >/dev/null 2>&1; then
          if ss -lnt | grep -qE ":${port}\\b" && ! docker inspect -f '{{.State.Running}}' "$EMBED_CONTAINER" 2>/dev/null | grep -q true; then
            echo "EMBED_PORT_IN_USE: ${bind}:${port}" >&2
            exit 1
          fi
        fi
        "${EMBED_COMPOSE[@]}" up -d --no-build --no-deps "$EMBED_SERVICE"
        assert_full_app_unchanged "$t0" || exit 1
        if [ "$t0vol" != "$(snapshot_volumes)" ]; then
          echo "FULL_APP_CHANGED_UNEXPECTEDLY: volumes changed" >&2
          exit 1
        fi
        ;;
      embed-stop)
        t0=$(snapshot_full_app)
        docker stop "$EMBED_CONTAINER" >/dev/null
        assert_full_app_unchanged "$t0" || exit 1
        ;;
      embed-restart)
        t0=$(snapshot_full_app)
        docker restart "$EMBED_CONTAINER" >/dev/null
        assert_full_app_unchanged "$t0" || exit 1
        ;;
      embed-recreate)
        t0=$(snapshot_full_app)
        "${EMBED_COMPOSE[@]}" up -d --no-build --force-recreate --no-deps "$EMBED_SERVICE"
        assert_full_app_unchanged "$t0" || exit 1
        ;;
      embed-logs)
        n="${1:-200}"
        docker logs --tail="$n" "$EMBED_CONTAINER"
        ;;
      embed-health)
        printf '  %-28s ' "$FULL_APP_CONTAINER"
        docker inspect -f '{{.State.Status}}{{if .State.Health}}/{{.State.Health.Status}}{{end}}' "$FULL_APP_CONTAINER" 2>/dev/null || echo missing
        printf '  %-28s ' "$EMBED_CONTAINER"
        docker inspect -f '{{.State.Status}}{{if .State.Health}}/{{.State.Health.Status}}{{end}}' "$EMBED_CONTAINER" 2>/dev/null || echo missing
        bind=$(embed_bind)
        port=$(embed_port); port="${port:-8089}"
        printf '  %-28s ' "embed $bind:$port"
        curl -s -o /dev/null -w '%{http_code}\n' "http://$bind:$port/" || echo FAIL
        printf '  %-28s ' "embed CSP"
        curl -sI "http://$bind:$port/" | grep -i content-security-policy || echo missing
        ;;
      embed-rollback)
        t0=$(snapshot_full_app)
        t0vol=$(snapshot_volumes)
        mkdir -p /tmp/weknora-knowledge-embed-rollback
        docker inspect "$EMBED_CONTAINER" > /tmp/weknora-knowledge-embed-rollback/container.json 2>/dev/null || true
        docker logs --tail=200 "$EMBED_CONTAINER" > /tmp/weknora-knowledge-embed-rollback/container.log 2>/dev/null || true
        printf '%s\n' "$t0" > /tmp/weknora-knowledge-embed-rollback/full-app-t0.txt
        printf '%s\n' "$t0vol" > /tmp/weknora-knowledge-embed-rollback/volumes-t0.txt
        if ! docker stop "$EMBED_CONTAINER" >/dev/null 2>&1; then
          echo "EMBED_ROLLBACK_FAILED" >&2
          echo "recovery materials: /tmp/weknora-knowledge-embed-rollback" >&2
          assert_full_app_unchanged "$t0" || true
          exit 1
        fi
        if [ -n "${WEKNORA_KB_EMBED_ROLLBACK_IMAGE:-}" ]; then
          export WEKNORA_KB_EMBED_IMAGE_TAG="$WEKNORA_KB_EMBED_ROLLBACK_IMAGE"
          if ! "${EMBED_COMPOSE[@]}" up -d --no-build --force-recreate --no-deps "$EMBED_SERVICE"; then
            echo "EMBED_ROLLBACK_FAILED" >&2
            echo "recovery materials: /tmp/weknora-knowledge-embed-rollback" >&2
            assert_full_app_unchanged "$t0" || true
            exit 1
          fi
        fi
        assert_full_app_unchanged "$t0" || exit 1
        if [ "$t0vol" != "$(snapshot_volumes)" ]; then
          echo "FULL_APP_CHANGED_UNEXPECTEDLY: volumes changed" >&2
          exit 1
        fi
        ;;
    esac
    ;;

  *) echo "未知命令: $cmd" >&2; usage; exit 2 ;;
esac