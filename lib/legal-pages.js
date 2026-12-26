import {DEFAULT_CONTROLLER_NAME,DEFAULT_CONTACT_EMAIL} from './site-config.js';
// Env sobrescreve; sem env valem os padrões reais de lib/site-config.js
// (responsável pessoa física, sem CNPJ). Env presente mas inválida continua
// bloqueando a página, para erro de configuração não passar silencioso.
export function publicContact(env={}) {
  const controller=String(env.PUBLIC_CONTROLLER_NAME||DEFAULT_CONTROLLER_NAME).trim();
  const email=String(env.PUBLIC_CONTACT_EMAIL||DEFAULT_CONTACT_EMAIL).trim();
  const missing=[];
  if(controller.length<3||controller.length>160||/[\r\n]/.test(controller))missing.push('PUBLIC_CONTROLLER_NAME');
  if(!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email)||email.length>254)missing.push('PUBLIC_CONTACT_EMAIL');
  return {controller,email,missing};
}
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
export function legalPage(kind,env) {
  const contact=publicContact(env);
  if(contact.missing.length) return null;
  const title=kind==='privacy'?'Privacidade e seus dados':'Condições de uso';
  const email=escape(contact.email),controller=escape(contact.controller);
  const privacy=`<h2>Quem responde pelo site</h2><p>Responsável (pessoa física): ${controller}. Para contato e solicitações sobre dados pessoais: <a href="mailto:${email}">${email}</a>.</p>
<h2>Dados e funcionalidades</h2><p>Você pode consultar ofertas sem criar conta. Ao entrar por uma rede social, o serviço de autenticação Firebase recebe a identificação do provedor e pode armazenar seu identificador, nome, email e foto. O Radar não solicita a senha da sua rede social.</p>
<p>Alertas e cupons da conta podem ser armazenados no Firebase/Firestore. Favoritos e preferências de tema ficam neste navegador. Uma sessão Instagram, quando habilitada, utiliza cookie técnico para iniciar a autenticação e uma sessão temporária no servidor.</p>
<p>Os termos de pesquisa podem contribuir para um ranking público de buscas. Evite pesquisar dados pessoais, senhas ou informações confidenciais.</p>
<h2>Notificações</h2><p>Notificações dependem de sua permissão no navegador. A inscrição de push e suas regras de alerta são armazenadas para entregar avisos. Você pode desativar as notificações no site ou nas configurações do navegador.</p>
<h2>Serviços externos</h2><p>O site utiliza Firebase/Google para autenticação e dados de conta, fontes e imagens de provedores externos e o feed de ofertas do Radar (Hatchable). Ao abrir uma oferta, você acessa a loja parceira, que possui suas próprias regras de privacidade e cookies. A hospedagem também pode processar informações técnicas necessárias para segurança e funcionamento.</p>
<h2>Consulta, correção e exclusão</h2><p>Solicite informações, correções, exportação ou exclusão pelo email <a href="mailto:${email}?subject=Privacidade%20e%20dados%20-%20Radar%20Promo">${email}</a>. Para proteger a conta, poderemos precisar confirmar sua identidade. Nunca envie sua senha. Limpar os dados do navegador remove informações locais, mas não exclui automaticamente os registros da conta na nuvem.</p>
<p>Os dados são usados para as funcionalidades descritas e o atendimento das solicitações relacionadas à conta. Se precisar de esclarecimento sobre armazenamento ou retenção de um registro, entre em contato. Informações sobre direitos dos titulares também estão disponíveis na <a href="https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados" rel="noopener noreferrer">ANPD</a>.</p>`;
  const terms=`<h2>Sobre o Radar</h2><p>Responsável pelo site (pessoa física): ${controller}. Contato: <a href="mailto:${email}">${email}</a>.</p>
<h2>Ofertas e compras</h2><p>O Radar apresenta ofertas e cupons recebidos de suas fontes. Preços, estoque, frete e condições podem mudar; confirme os detalhes na loja antes de concluir a compra. A compra, o pagamento, a entrega e o atendimento pós-venda acontecem na loja parceira.</p>
<h2>Links de afiliados</h2><p>Podemos receber comissão pelas compras realizadas por nossos links de afiliados, sem custo adicional para você. Os links mantêm os identificadores de rastreamento do Radar.</p>
<h2>Conta, favoritos e alertas</h2><p>Favoritos e preferências locais dependem deste navegador e não são um backup. A sincronização de alertas e cupons depende de login e conexão. Notificações não garantem reserva de estoque ou manutenção de preço.</p>
<h2>Aplicativo Android</h2><p>O aplicativo Android, quando disponível, é distribuído diretamente pela <a href="/app">página do aplicativo</a> neste site, sem Play Store, com o SHA-256 do arquivo oficial publicado para conferência. Baixe somente dessa página; versões de outros sites não são oficiais.</p>
<h2>Uso responsável</h2><p>Não utilize o site para fraudar ofertas, explorar acessos de outras pessoas ou publicar informações confidenciais em campos de busca. Para corrigir informações ou tratar problemas, utilize o contato acima.</p><p>Consulte também a <a href="/privacidade">informação de privacidade</a>.</p>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} — Radar Promo Brasil</title><link rel="stylesheet" href="/legal.css"></head><body><main><a href="/">Voltar ao Radar Promo Brasil</a><h1>${title}</h1><p class="updated">Atualizado em 26 de dezembro de 2026.</p>${kind==='privacy'?privacy:terms}</main></body></html>`;
}
