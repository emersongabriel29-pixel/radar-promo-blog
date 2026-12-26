// Identidade pública do site (preenchida em 2026-12-26 por decisão do Emerson).
//
// Responsável: pessoa física, sem CNPJ/MEI — não inventar CNPJ aqui nem nas
// páginas legais. As variáveis de ambiente PUBLIC_CONTROLLER_NAME e
// PUBLIC_CONTACT_EMAIL continuam podendo sobrescrever estes padrões (ex.:
// quando houver domínio próprio com e-mail do domínio), mas o site não fica
// mais sem página legal por falta de env.
//
// TODO(domínio próprio): APP_URL provisória é o subdomínio gratuito
// https://radar-promo.duckdns.org (mesmo padrão DuckDNS já usado pelo n8n).
// Quando existir domínio próprio, trocar APP_URL no arquivo de ambiente do
// servidor (/etc/radar-promo/radar-promo.env na EC2) e no .env.example —
// canonical, sitemap, robots e VAPID subject acompanham a env, sem mudar
// código. A URL provisória NÃO é padrão em código de propósito: se o
// subdomínio estiver ocupado no DuckDNS, basta ajustar a env do deploy.
export const DEFAULT_CONTROLLER_NAME = 'Emerson Gabriel de Moraes Sousa';
export const DEFAULT_CONTACT_EMAIL = 'emersongabriel29@gmail.com';
export const PROVISIONAL_APP_URL = 'https://radar-promo.duckdns.org';
