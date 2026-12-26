# Deploy do site na EC2 atual (n8n-server) — passo a passo

Objetivo: publicar o site em **https://radar-promo.duckdns.org** (URL
**provisória** e gratuita; trocar quando existir domínio próprio) na mesma
EC2 t3.small (us-east-2, Ubuntu) que já roda o n8n em
`radar-n8n.duckdns.org`, sem custo novo e sem derrubar o n8n. Coleta e
publicação de ofertas continuam desligadas — isto sobe só o site, com o
catálogo vazio honesto até o religamento em etapa separada.

## Por que Caddy (e não nginx + certbot)

- HTTPS automático (Let's Encrypt) com renovação embutida: zero cron de
  certbot, zero comando manual a cada 90 dias.
- Config de 6 linhas por site; o bloco do Radar é **importado ao lado** do
  que já existir (n8n), e `systemctl reload caddy` é gracioso — conexões do
  n8n não caem.
- Se as portas 80/443 já estiverem ocupadas por outro proxy e o Caddy não
  estiver instalado, o `install.sh` **para antes de alterar qualquer coisa**
  e pede para identificar o proxy atual. Nada é sobrescrito no escuro.

## Passo 1 — DuckDNS (criar o subdomínio)

1. Entrar em <https://www.duckdns.org> com a mesma conta do `radar-n8n`.
2. Em "add domain", digitar **`radar-promo`** e clicar em **add domain**.
   - Se aparecer que já existe/está em uso por outra conta, escolher outro
     nome (ex.: `radar-promo-brasil`) e usar esse nome no lugar de
     `radar-promo` em todos os passos abaixo (`DOMAIN=...` no install e
     `APP_URL` no env). Avisar o Pikachu para atualizar os padrões do repo.
3. No campo **current ip** do novo domínio, colocar o **IP público IPv4 da
   EC2** (o mesmo do `radar-n8n`, visível na linha dele no DuckDNS e no
   console EC2 → instância `n8n-server` → "IPv4 público") e clicar em
   **update ip**.
4. Conferir a propagação (no PC ou na EC2): `dig +short radar-promo.duckdns.org`
   deve devolver o IP público da EC2. Pode levar alguns minutos.

> IP público de EC2 sem Elastic IP muda quando a instância para/inicia.
> Se um dia parar/iniciar a máquina, atualizar o IP dos dois domínios no
> DuckDNS (ou associar um Elastic IP, que é grátis enquanto associado a
> instância ligada). Opcional: atualizador automático com o token do
> DuckDNS guardado **só na EC2** (`/etc/duckdns.env`, chmod 600, nunca no
> repo/chat) + cron de 5 min chamando
> `https://www.duckdns.org/update?domains=radar-promo,radar-n8n&token=SEU_TOKEN&ip=`.

## Passo 2 — Grupo de segurança da EC2 (abrir 80/443)

Console AWS → EC2 → instância `n8n-server` → aba **Segurança** → clicar no
grupo de segurança → **Editar regras de entrada** → **Adicionar regra**:

| Tipo | Porta | Origem | Motivo |
|---|---|---|---|
| HTTP | 80 | `0.0.0.0/0` | desafio Let's Encrypt + redirecionamento p/ HTTPS |
| HTTPS | 443 | `0.0.0.0/0` | site público |

- **Não** abrir a porta 3000: o Node escuta só em `127.0.0.1` e quem fala
  com a internet é o Caddy.
- Não remover regras existentes (SSH 22 e as do n8n). Se o SSH estiver
  aberto para `0.0.0.0/0`, restringir para "Meu IP" é recomendável, mas é
  decisão separada.
- Salvar as regras.

## Passo 3 — Instalar na EC2 (SSH)

Conectar como de costume (usuário `ubuntu` na imagem Ubuntu) e rodar:

```bash
sudo apt-get update && sudo apt-get install -y git
git clone https://github.com/emersongabriel29-pixel/radar-promo-blog.git /tmp/radar-promo-blog
cd /tmp/radar-promo-blog
sudo bash deploy/install.sh
```

O script é idempotente e faz, nesta ordem: pré-checagem do proxy atual →
Node 24 + Caddy oficiais → swap de 2 GB se não houver (build numa máquina
de 2 GB dividida com o n8n) → usuário `radar` e diretórios em
`/opt/radar-promo` → clone da `main` → **lint + testes + build na release
ainda inativa** → cria `/etc/radar-promo/radar-promo.env` (600) só se não
existir → serviço systemd `radar-promo` → bloco do Caddy em
`/etc/caddy/conf.d/radar-promo.caddy` importado no Caddyfile (com backup)
→ troca o symlink `current` → reinicia o serviço → **health check** em
`http://127.0.0.1:3000/api/health` (falhou = rollback automático) →
reload gracioso do Caddy → confere o HTTPS público (aviso, não erro, se
DNS/grupo de segurança ainda não estiverem prontos).

Para usar outro subdomínio: `sudo DOMAIN=radar-promo-brasil.duckdns.org bash deploy/install.sh`
(e ajustar o `APP_URL` em `/etc/radar-promo/radar-promo.env`).

## Passo 4 — Conferir

```bash
curl -fsS http://127.0.0.1:3000/api/health          # {"status":"ok",...}
curl -fsSI https://radar-promo.duckdns.org/ | head  # 200 + certificado válido
curl -fsS https://radar-promo.duckdns.org/privacidade | grep -o 'Emerson Gabriel de Moraes Sousa'
curl -fsS https://radar-promo.duckdns.org/app | grep -o 'Em breve'
systemctl status radar-promo caddy --no-pager
# n8n continua de pé:
curl -fsSI https://radar-n8n.duckdns.org/ | head
```

O certificado Let's Encrypt só emite depois que DuckDNS + portas 80/443
estiverem certos; o Caddy tenta de novo sozinho. Se demorar, ver
`journalctl -u caddy -n 50`.

## Atualizar depois (nova versão na main do GitHub)

```bash
cd /tmp/radar-promo-blog && git pull
sudo bash deploy/install.sh
```

Mesmo script: nova release em `/opt/radar-promo/releases/<commit>`,
build/testes antes da troca, health check depois, 3 releases mantidas.
Estado persistente (VAPID/push/tendências) fica em
`/opt/radar-promo/shared/runtime`, fora das releases — atualizar não apaga.

## Rollback manual

```bash
sudo bash /opt/radar-promo/current/deploy/rollback.sh
```

Volta para a release anterior registrada e confere o health check.

## Operação do dia a dia

```bash
journalctl -u radar-promo -f          # logs do site
journalctl -u caddy -f                # logs do proxy/certificado
sudo systemctl restart radar-promo    # reiniciar só o site (n8n intocado)
sudo nano /etc/radar-promo/radar-promo.env   # segredos/config (600, fora do repo)
```

## Trocar para domínio próprio (quando existir)

1. Apontar o DNS do domínio (registro A) para o IP público da EC2.
2. `sudo DOMAIN=www.seudominio.com.br bash deploy/install.sh` a partir de
   um clone atualizado — reescreve o bloco do Caddy com o domínio novo.
3. Editar `APP_URL=https://www.seudominio.com.br` (e, se quiser,
   `VAPID_SUBJECT`) em `/etc/radar-promo/radar-promo.env` e
   `sudo systemctl restart radar-promo`.
4. Atualizar `.env.example`/docs no repo (procurar `TODO(domínio próprio)`).

## Limites honestos

- Créditos AWS até abril/2027: depois disso a EC2 passa a custar; migrar o
  site (o pacote é portável: qualquer Ubuntu com os mesmos comandos) ou
  desligar é decisão futura do Emerson.
- Build + n8n na mesma t3.small: o swap e o teto de memória do serviço
  (`MemoryMax=768M`) protegem o n8n, mas o build pode levar minutos.
- Sem Elastic IP, parar/iniciar a instância troca o IP e exige atualizar o
  DuckDNS (passo 1).
