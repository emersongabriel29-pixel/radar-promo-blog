// Página /app — download direto do APK Android (sem Play Store).
//
// Estado honesto por padrão: enquanto não houver APK de release ASSINADO,
// a página mostra "em breve" e nenhum botão de download. APK debug nunca é
// publicado como release. Para publicar de verdade, configurar no ambiente
// do servidor (nunca no repo):
//   APK_DOWNLOAD_URL  https://.../radar-promo-<versão>.apk
//                     (recomendado: asset de GitHub Release do repo do app,
//                     grátis e fora do disco/banda da EC2) ou caminho
//                     same-origin /downloads/radar-promo-<versão>.apk
//   APK_VERSION       ex.: 0.5.0
//   APK_SHA256        SHA-256 hex (64 caracteres) do arquivo publicado
//   APK_SIZE_MB       opcional, ex.: 24,5
// Sem os três primeiros válidos, volta automaticamente para "em breve".
// Checklist completo: docs/APK-DISTRIBUICAO-DIRETA.md
import { publicContact } from './legal-pages.js';

const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

export function apkRelease(env = {}) {
  const url = String(env.APK_DOWNLOAD_URL || '').trim();
  const version = String(env.APK_VERSION || '').trim();
  const sha256 = String(env.APK_SHA256 || '').trim().toLowerCase();
  const sizeMb = String(env.APK_SIZE_MB || '').trim();
  const urlOk = /^https:\/\/[^\s"'<>]+\.apk(\?[^\s"'<>]*)?$/i.test(url)
    || /^\/downloads\/[A-Za-z0-9._-]+\.apk$/.test(url);
  const versionOk = /^\d+\.\d+\.\d+([-.+][A-Za-z0-9.-]+)?$/.test(version);
  const shaOk = /^[0-9a-f]{64}$/.test(sha256);
  if (!urlOk || !versionOk || !shaOk) return null;
  return { url, version, sha256, sizeMb: /^\d+([.,]\d+)?$/.test(sizeMb) ? sizeMb : '' };
}

export function appDownloadPage(env = {}) {
  const release = apkRelease(env);
  const contact = publicContact(env);
  const email = escape(contact.email);
  const status = release
    ? `<p><span class="badge">Disponível</span></p>
<p><a class="download" href="${escape(release.url)}" rel="noopener noreferrer">Baixar o Radar Promo para Android (versão ${escape(release.version)}${release.sizeMb ? `, ${escape(release.sizeMb)} MB` : ''})</a></p>
<p>Arquivo APK assinado, distribuído diretamente por este site, sem Play Store.
Confira a integridade antes de instalar — SHA-256 do arquivo oficial:</p>
<p><code class="sha">${escape(release.sha256)}</code></p>`
    : `<p><span class="badge">Em breve</span></p>
<p>O aplicativo Android do Radar Promo Brasil ainda <strong>não está disponível
para download</strong>. Estamos preparando a versão assinada para distribuição
direta por esta página, sem Play Store. Enquanto isso, use o site normalmente
no navegador — ele funciona como aplicativo instalável (PWA) pelo menu do
Chrome em &ldquo;Adicionar à tela inicial&rdquo;.</p>
<p>Não baixe APKs do Radar Promo de outros sites: quando a versão oficial sair,
ela estará somente aqui, com o SHA-256 publicado para conferência.</p>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Aplicativo Android — Radar Promo Brasil</title><meta name="description" content="Download direto do aplicativo Android do Radar Promo Brasil, sem Play Store."><link rel="stylesheet" href="/legal.css"></head><body><main><a href="/">Voltar ao Radar Promo Brasil</a><h1>Aplicativo Android</h1>
${status}
<h2>Como instalar fora da loja</h2>
<ol>
<li>Baixe o arquivo <code>.apk</code> somente desta página, pelo navegador do celular.</li>
<li>Ao abrir o arquivo, o Android pode pedir permissão para &ldquo;instalar aplicativos desconhecidos&rdquo; para o navegador usado no download. Autorize apenas para esse navegador e, se quiser, revogue depois em Configurações &gt; Aplicativos &gt; Acesso especial.</li>
<li>Confira se o nome do aplicativo é <strong>Radar Promo Ofertas</strong> antes de confirmar a instalação.</li>
<li>Para atualizar, baixe a versão nova desta mesma página e instale por cima — suas configurações são mantidas quando a assinatura é a mesma. Se o Android recusar a atualização por assinatura diferente, desinstale a versão antiga antes (favoritos e buscas locais serão apagados).</li>
</ol>
<h2>Segurança</h2>
<p>Distribuição direta significa que a Play Store não revisa o arquivo: a
garantia é baixar só daqui e conferir o SHA-256 publicado acima com o do
arquivo baixado. Nunca instalaremos nada sem você abrir o arquivo e confirmar.
O aplicativo não pede sua senha de nenhuma loja ou rede social.</p>
<h2>Dúvidas</h2>
<p>Responsável: ${escape(contact.controller)}. Contato:
<a href="mailto:${email}">${email}</a>. Veja também a
<a href="/privacidade">informação de privacidade</a> e as
<a href="/termos">condições de uso</a>.</p>
</main></body></html>`;
}
