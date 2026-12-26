#!/usr/bin/env bash
# Volta o site para a release anterior (registrada pelo install.sh).
# Uso na EC2: sudo bash /opt/radar-promo/current/deploy/rollback.sh
set -euo pipefail
APP_DIR=/opt/radar-promo
[ "$(id -u)" -eq 0 ] || { echo "rode com sudo" >&2; exit 1; }
PREVIOUS="$(cat "$APP_DIR/shared/previous-release" 2>/dev/null || true)"
[ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ] || { echo "sem release anterior registrada" >&2; exit 1; }
CURRENT="$(readlink -f "$APP_DIR/current")"
[ "$CURRENT" != "$PREVIOUS" ] || { echo "já está na release anterior ($PREVIOUS)" >&2; exit 1; }
echo "$CURRENT" > "$APP_DIR/shared/previous-release"
ln -sfn "$PREVIOUS" "$APP_DIR/current.tmp"
mv -Tf "$APP_DIR/current.tmp" "$APP_DIR/current"
systemctl restart radar-promo
for _ in $(seq 1 30); do
  curl -fsS --max-time 3 http://127.0.0.1:3000/api/health >/dev/null 2>&1 \
    && { echo "rollback OK para $PREVIOUS"; curl -fsS http://127.0.0.1:3000/api/health; echo; exit 0; }
  sleep 2
done
echo "ERRO: health check falhou após rollback; journalctl -u radar-promo -n 50" >&2
exit 1
