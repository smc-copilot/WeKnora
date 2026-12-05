#!/bin/sh
set -eu

# Only emit whitelisted locale tags to avoid config.js injection from env values.
RUNTIME_DEFAULT_LOCALE=""
case "${DEFAULT_LOCALE:-}" in
  zh-CN|zh-TW|en-US|ru-RU|ko-KR|ja-JP) RUNTIME_DEFAULT_LOCALE="${DEFAULT_LOCALE}" ;;
esac

FILE_MB=${WEKNORA_KB_EMBED_MAX_FILE_SIZE_MB:-${MAX_FILE_SIZE_MB:-50}}
SKILL_MB=${MAX_SKILL_BUNDLE_SIZE_MB:-256}
if [ "$SKILL_MB" -lt "$FILE_MB" ] 2>/dev/null; then
  SKILL_MB=$FILE_MB
fi
if [ "$SKILL_MB" -gt 512 ] 2>/dev/null; then
  SKILL_MB=512
fi

validate_allowed_origins() {
  raw="${WEKNORA_KB_EMBED_ALLOWED_ORIGINS:-}"
  trimmed=$(printf '%s' "$raw" | tr -s '[:space:]' ' ' | sed 's/^ //;s/ $//')
  if [ -z "$trimmed" ]; then
    echo "FRAME_ORIGIN_CONFIG_EMPTY: WEKNORA_KB_EMBED_ALLOWED_ORIGINS is required" >&2
    exit 1
  fi
  origins=""
  for origin in $trimmed; do
    case "$origin" in
      *'*'*|*'?'*|'#'*|*'@'*|*';'*|*'"'*|*\'*)
        echo "FRAME_ORIGIN_CONFIG_INVALID: $origin" >&2
        exit 1
        ;;
    esac
    case "$origin" in
      http://*|https://*) ;;
      *)
        echo "FRAME_ORIGIN_CONFIG_INVALID: $origin" >&2
        exit 1
        ;;
    esac
    rest="${origin#http://}"
    rest="${rest#https://}"
    case "$rest" in
      */*|*' '*|'')
        echo "FRAME_ORIGIN_CONFIG_INVALID: $origin" >&2
        exit 1
        ;;
    esac
    if ! printf '%s' "$origin" | grep -Eq '^https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?$'; then
      echo "FRAME_ORIGIN_CONFIG_INVALID: $origin" >&2
      exit 1
    fi
    if [ -z "$origins" ]; then
      origins="$origin"
    else
      origins="$origins $origin"
    fi
  done
  printf '%s' "$origins"
}

KB_EMBED_FRAME_ANCESTORS=$(validate_allowed_origins)
export KB_EMBED_FRAME_ANCESTORS

cat > /usr/share/nginx/html/config.js << EOF
window.__RUNTIME_CONFIG__ = {
  MAX_FILE_SIZE_MB: ${FILE_MB},
  MAX_SKILL_BUNDLE_SIZE_MB: ${SKILL_MB},
  DEFAULT_LOCALE: "${RUNTIME_DEFAULT_LOCALE}"
};
EOF

# Match the full-app entrypoint: leave 1M for multipart overhead so a
# file that is exactly FILE_MB is not rejected with 413.
export MAX_FILE_SIZE=$((FILE_MB + 1))M
export APP_HOST=${WEKNORA_KB_EMBED_APP_HOST:-${APP_HOST:-app}}
export APP_PORT=${WEKNORA_KB_EMBED_APP_PORT:-${APP_PORT:-8080}}
export APP_SCHEME=${WEKNORA_KB_EMBED_APP_SCHEME:-${APP_SCHEME:-http}}

envsubst '${MAX_FILE_SIZE} ${APP_HOST} ${APP_PORT} ${APP_SCHEME} ${KB_EMBED_FRAME_ANCESTORS}' \
  < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf

if grep -Eiq 'X-Frame-Options.*(SAMEORIGIN|DENY)' /etc/nginx/conf.d/default.conf; then
  echo "FRAME_POLICY_HEADER_CONFLICT: Knowledge Embed nginx must not send X-Frame-Options SAMEORIGIN/DENY" >&2
  exit 1
fi
if grep -Eq 'frame-ancestors \*' /etc/nginx/conf.d/default.conf; then
  echo "FRAME_ORIGIN_CONFIG_INVALID: wildcard frame-ancestors is forbidden" >&2
  exit 1
fi

nginx -t
exec nginx -g 'daemon off;'
