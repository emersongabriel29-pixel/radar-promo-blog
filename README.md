<div align="center">

<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />

  <h1>Built with AI Studio</h2>

  <p>The fastest path from prompt to production with Gemini.</p>

  <a href="https://aistudio.google.com/apps">Start building</a>

</div>

## Site público do Radar Promo Brasil

Este repositório contém a interface para visitantes. O sistema administrativo continua no [Radar Promo Brasil](https://github.com/emersongabriel29-pixel/radar-promo-brasil).

Instalação e estado da conexão: [integração com o Radar](docs/INTEGRACAO-RADAR.md). Use Node.js 24 e npm/package-lock.json. A integração de leitura foi testada localmente; domínio público, login social, push e homologação de segurança ainda estão pendentes.

Auditoria e correções de 01/12/2026: [relatório de 25 áreas](docs/AUDITORIA-SITE-2026-12-01.md). Consulte o relatório antes de publicar; ele separa testes locais de homologações reais pendentes.

Estado mais recente: [continuidade e pendências de lançamento — 02/12/2026](docs/CONTINUIDADE-SITE-2026-12-02.md). Execute `npm run check:launch` antes de publicar.

## Deploy EC2 + aplicativo Android (2026-12-26)

- Responsável público preenchido (pessoa física, sem CNPJ) em
  `lib/site-config.js`; `/privacidade` e `/termos` renderizam sem depender
  de env. URL provisória gratuita: `https://radar-promo.duckdns.org`
  (trocar quando houver domínio próprio — procurar `TODO(domínio próprio)`).
- Pacote de deploy para a EC2 atual (systemd + Caddy HTTPS, idempotente,
  rollback, sem tocar no n8n): [deploy/README.md](deploy/README.md).
- Página `/app`: download direto do APK sem Play Store, em estado honesto
  "em breve" até existir release assinada; checklist em
  [docs/APK-DISTRIBUICAO-DIRETA.md](docs/APK-DISTRIBUICAO-DIRETA.md).
