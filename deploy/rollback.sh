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
EXPECTED="$(basename "$PREVIOUS")"
# Release antiga pode não ter .release-sha; grava para o health provar a volta.
[ -f "$PREVIOUS/.release-sha" ] || printf '%s\n' "$EXPECTED" > "$PREVIOUS/.release-sha" 2>/dev/null || true
systemctl restart radar-promo
for _ in $(seq 1 30); do
  HEALTH="$(curl -fsS --max-time 3 http://127.0.0.1:3000/api/health 2>/dev/null || true)"
  # Release anterior ao campo release responde sem ele; aceita ausência só no rollback.
  { echo "$HEALTH" | grep -q "\"release\":\"$EXPECTED\"" || { echo "$HEALTH" | grep -q '"status":"ok"' && ! echo "$HEALTH" | grep -q '"release"'; }; } \
    && { echo "rollback OK para $PREVIOUS"; curl -fsS http://127.0.0.1:3000/api/health; echo; exit 0; }
  sleep 2
done
echo "ERRO: health check falhou após rollback; journalctl -u radar-promo -n 50" >&2
exit 1
