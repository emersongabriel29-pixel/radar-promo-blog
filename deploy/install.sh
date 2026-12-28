#!/usr/bin/env bash
# Radar Promo Brasil — instalação/atualização do site na EC2 (Ubuntu).
# Idempotente: rodar de novo atualiza para a main atual do GitHub, com
# build+lint+testes ANTES de trocar a release ativa e rollback automático
# se o health check falhar. Não toca no n8n: o Caddy ganha um bloco novo
# importado ao lado do existente e o reload é gracioso.
#
# Uso (na EC2, via SSH):
#   sudo bash deploy/install.sh
# Variáveis opcionais: DOMAIN=radar-promo.duckdns.org BRANCH=main
set -euo pipefail

DOMAIN="${DOMAIN:-radar-promo.duckdns.org}"
REPO_URL="${REPO_URL:-https://github.com/emersongabriel29-pixel/radar-promo-blog.git}"
BRANCH="${BRANCH:-main}"
APP_DIR=/opt/radar-promo
SRC_DIR="$APP_DIR/src"
RELEASES_DIR="$APP_DIR/releases"
SHARED_DIR="$APP_DIR/shared"
ENV_FILE=/etc/radar-promo/radar-promo.env
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

log() { echo "[radar-deploy] $*"; }
fail() { echo "[radar-deploy] ERRO: $*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "rode com sudo: sudo bash deploy/install.sh"
command -v apt-get >/dev/null || fail "este script espera Ubuntu/Debian com apt-get"

# --- Pré-checagem: não derrubar um proxy existente (ex.: o do n8n) ----------
if ! command -v caddy >/dev/null 2>&1; then
  if ss -tlnH '( sport = :80 or sport = :443 )' 2>/dev/null | grep -q .; then
    fail "portas 80/443 já ocupadas e Caddy não instalado. Identifique o proxy atual (ss -tlnp) antes de continuar — nada foi alterado."
  fi
fi

# --- Pacotes base ------------------------------------------------------------
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg git debian-keyring debian-archive-keyring apt-transport-https >/dev/null

# Node.js 24 (engines do package.json: >=24 <25)
if ! command -v node >/dev/null 2>&1 || [ "$(node -p 'process.versions.node.split(".")[0]')" != "24" ]; then
  log "instalando Node.js 24 (NodeSource)"
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi
log "node $(node --version), npm $(npm --version)"

# Caddy (HTTPS automático via Let's Encrypt; justificado no deploy/README.md)
if ! command -v caddy >/dev/null 2>&1; then
  log "instalando Caddy (repositório oficial)"
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    | tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  apt-get update -qq
  apt-get install -y -qq caddy >/dev/null
fi
log "caddy $(caddy version | head -1)"

# Swap de segurança p/ build numa t3.small (2 GB) dividida com o n8n.
if [ -z "$(swapon --show --noheadings 2>/dev/null)" ] && [ ! -f /swapfile ]; then
  FREE_KB="$(df --output=avail / | tail -1 | tr -d ' ')"
  if [ "${FREE_KB:-0}" -gt 4194304 ]; then
    log "criando swapfile de 2 GB (build do Vite + n8n na mesma máquina)"
    fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
    grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  else
    log "AVISO: sem swap e pouco disco livre; o build pode faltar memória"
  fi
fi

# --- Usuário e diretórios ----------------------------------------------------
id radar >/dev/null 2>&1 || useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin radar
mkdir -p "$RELEASES_DIR" "$SHARED_DIR/runtime" "$SHARED_DIR/npm-cache" /etc/radar-promo /etc/caddy/conf.d
chown -R radar:radar "$APP_DIR"

# --- Código: clone/fetch + export limpo da release ---------------------------
if [ -d "$SRC_DIR/.git" ]; then
  git -C "$SRC_DIR" fetch --depth 1 origin "$BRANCH"
  git -C "$SRC_DIR" reset --hard "origin/$BRANCH" >/dev/null
else
  git clone --depth 1 --branch "$BRANCH" "$REPO_URL" "$SRC_DIR"
fi
SHA="$(git -C "$SRC_DIR" rev-parse --short=12 HEAD)"
RELEASE_DIR="$RELEASES_DIR/$SHA"
log "commit alvo: $SHA ($BRANCH)"

if [ ! -f "$RELEASE_DIR/.build-ok" ]; then
  rm -rf "$RELEASE_DIR"
  mkdir -p "$RELEASE_DIR"
  git -C "$SRC_DIR" archive HEAD | tar -x -C "$RELEASE_DIR"
  chown -R radar:radar "$RELEASE_DIR"
  log "instalando dependências e rodando lint + testes + build (release ainda inativa)"
  runuser -u radar -- env HOME="$SHARED_DIR" npm_config_cache="$SHARED_DIR/npm-cache" \
    NODE_OPTIONS=--max-old-space-size=1024 \
    bash -c "cd '$RELEASE_DIR' && npm ci --no-audit --no-fund && npm run lint && npm test && npm run build && npm prune --omit=dev --no-audit --no-fund"
  printf '%s\n' "$SHA" > "$RELEASE_DIR/.release-sha"
  touch "$RELEASE_DIR/.build-ok"
  chown radar:radar "$RELEASE_DIR/.build-ok"
else
  log "release $SHA já construída; reaproveitando"
fi
printf '%s\n' "$SHA" > "$RELEASE_DIR/.release-sha"

# --- Ambiente (nunca sobrescreve o existente) --------------------------------
if [ ! -f "$ENV_FILE" ]; then
  sed "s#^APP_URL=.*#APP_URL=https://$DOMAIN#" "$SCRIPT_DIR/radar-promo.env.example" > "$ENV_FILE"
  chmod 600 "$ENV_FILE"
  log "criado $ENV_FILE a partir do modelo (revise antes de expor segredos)"
else
  log "mantendo $ENV_FILE existente"
  grep -q "^APP_URL=https://$DOMAIN\$" "$ENV_FILE" \
    || log "AVISO: APP_URL em $ENV_FILE difere de https://$DOMAIN — confira canonical/sitemap"
fi

# --- systemd -----------------------------------------------------------------
install -m 644 "$SCRIPT_DIR/radar-promo.service" /etc/systemd/system/radar-promo.service
systemctl daemon-reload
systemctl enable radar-promo >/dev/null

# --- Caddy: bloco novo importado, sem tocar nos sites existentes ------------
sed "s#__DOMAIN__#$DOMAIN#g" "$SCRIPT_DIR/Caddyfile.radar-promo" > /etc/caddy/conf.d/radar-promo.caddy
if [ ! -f /etc/caddy/Caddyfile ]; then
  printf 'import /etc/caddy/conf.d/*.caddy\n' > /etc/caddy/Caddyfile
elif ! grep -q 'conf\.d' /etc/caddy/Caddyfile; then
  cp -a /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.bak-radar-$(date +%Y%m%d%H%M%S)"
  printf '\nimport /etc/caddy/conf.d/*.caddy\n' >> /etc/caddy/Caddyfile
  log "import de conf.d adicionado ao Caddyfile (backup criado ao lado)"
fi
caddy validate --config /etc/caddy/Caddyfile >/dev/null \
  || fail "caddy validate falhou; configuração anterior preservada, nada recarregado"

# --- Troca de release + health check com rollback automático -----------------
PREVIOUS=""
[ -L "$APP_DIR/current" ] && PREVIOUS="$(readlink -f "$APP_DIR/current" || true)"
if [ -n "$PREVIOUS" ] && [ "$PREVIOUS" != "$RELEASE_DIR" ]; then
  echo "$PREVIOUS" > "$SHARED_DIR/previous-release"
fi
ln -sfn "$RELEASE_DIR" "$APP_DIR/current.tmp"
mv -Tf "$APP_DIR/current.tmp" "$APP_DIR/current"
chown -h radar:radar "$APP_DIR/current" || true

systemctl restart radar-promo
healthy=0
for _ in $(seq 1 30); do
  # Health precisa provar a release alvo, não só responder: processo antigo
  # respondendo ok já mascarou implantação que não trocou de versão.
  if curl -fsS --max-time 3 http://127.0.0.1:3000/api/health 2>/dev/null | grep -q "\"release\":\"$SHA\""; then healthy=1; break; fi
  sleep 2
done
if [ "$healthy" -ne 1 ]; then
  echo "[radar-deploy] ERRO: health check local falhou; logs: journalctl -u radar-promo -n 50" >&2
  if [ -n "$PREVIOUS" ] && [ -d "$PREVIOUS" ]; then
    ln -sfn "$PREVIOUS" "$APP_DIR/current.tmp" && mv -Tf "$APP_DIR/current.tmp" "$APP_DIR/current"
    systemctl restart radar-promo
    echo "[radar-deploy] rollback automático para $PREVIOUS aplicado" >&2
  fi
  exit 1
fi
log "health local OK: $(curl -fsS http://127.0.0.1:3000/api/health)"

systemctl enable caddy >/dev/null 2>&1 || true
if systemctl is-active --quiet caddy; then
  systemctl reload caddy
else
  systemctl start caddy
fi
log "caddy recarregado (sites existentes, ex. n8n, seguem no mesmo processo)"

# HTTPS público: aviso, não erro (DNS/grupo de segurança podem faltar ainda)
if curl -fsS --max-time 10 "https://$DOMAIN/api/health" >/dev/null 2>&1; then
  log "HTTPS público OK: https://$DOMAIN/api/health"
else
  log "AVISO: https://$DOMAIN ainda não responde. Confira: subdomínio DuckDNS apontando p/ o IP público da EC2 e portas 80/443 abertas no grupo de segurança (deploy/README.md). O certificado Let's Encrypt só emite depois disso."
fi

# Mantém as 3 releases mais recentes (sem apagar current/previous)
KEEP_CURRENT="$(readlink -f "$APP_DIR/current")"
KEEP_PREVIOUS="$(cat "$SHARED_DIR/previous-release" 2>/dev/null || true)"
ls -1dt "$RELEASES_DIR"/*/ 2>/dev/null | tail -n +4 | while read -r old; do
  old="${old%/}"
  [ "$old" = "$KEEP_CURRENT" ] || [ "$old" = "$KEEP_PREVIOUS" ] || rm -rf "$old"
done

log "deploy concluído: $SHA em https://$DOMAIN (provisório até existir domínio próprio)"
