import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');
const offer = { id: 'browser-fixture', title: 'Produto de teste de contrato', source: 'Amazon', category: 'Tecnologia', currentPrice: 99.9, originalPrice: 129.9, discountPercent: 23, couponCode: 'CONTRATO', imageUrl: '', affiliateUrl: 'https://example.org/item?subid=a%2Fb', createdAt: null };
const feed = (offers = [offer]) => ({ source: 'Radar Promo Brasil', capabilities: { globalStoreFilter: true }, generatedAt: '2026-12-01T13:00:00Z', offers, total: offers.length, hasMore: false, page: 1 });

test.beforeEach(async ({page}) => {
  // Only local browser routes use fixtures; no offers or users are written to production.
  await page.route(/https:\/\/.*(?:googleapis|firebaseio|firebaseapp)\.com\//, route => route.abort());
  await page.route('**/api/offers?*', route => route.fulfill({ json: feed() }));
  await page.route('**/api/catalog?*', route => route.fulfill({ json: { categories: ['Tecnologia', 'Categoria fora da página'], stores: ['Amazon', 'Outra loja'], hasMore: false } }));
});

for (const viewport of [{width:360,height:800},{width:768,height:1024},{width:1440,height:1000}]) {
  for (const dark of [false,true]) test(`layout e acessibilidade ${viewport.width}px ${dark?'escuro':'claro'}`,async({page})=>{
    await page.setViewportSize(viewport);
    await page.addInitScript(dark => localStorage.setItem('radar_promo_theme',dark?'dark':'light'),dark);
    const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto('/');
    await expect(page.getByRole('heading',{name:offer.title})).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await expect(page.getByRole('link',{name:'Ir para loja',exact:true}).first()).toHaveAttribute('href',offer.affiliateUrl);
    await page.evaluate(fs.readFileSync(axePath, 'utf8'));
    const violations=await page.evaluate(async()=>{const results=await (window as any).axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return results.violations.map((x:any)=>({id:x.id,impact:x.impact,nodes:x.nodes.map((n:any)=>({target:n.target,summary:n.failureSummary}))}));});
    expect(violations).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('armazenamento corrompido não impede a vitrine',async({page})=>{
  await page.addInitScript(()=>{for(const key of ['radar_promo_saved_v1','radar_promo_alerts_v1','radar_promo_coupons_v1','radar_promo_recent_searches_v1']) localStorage.setItem(key,'{"invalid":true}');});
  await page.goto('/');await expect(page.getByRole('heading',{name:offer.title})).toBeVisible();
});

test('modal de login contém foco, fecha com Escape e restaura foco',async({page})=>{
  await page.goto('/');const button=page.getByRole('button',{name:'Entrar na sua conta'});await button.click();
  const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
  for(let i=0;i<8;i++){await page.keyboard.press('Tab');expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true);}
  await page.keyboard.press('Escape');await expect(dialog).toBeHidden();await expect(button).toBeFocused();
});

test('erro de feed aparece sem substituir por ausência de ofertas',async({page})=>{
 await page.route('**/api/offers?*',route=>route.fulfill({status:503,headers:{'retry-after':'30'},json:{status:'unavailable',error:'Feed temporariamente indisponível.',message:'Feed temporariamente indisponível.',offers:[],total:null,retryAfterSeconds:30}}));
 await page.goto('/');await expect(page.getByRole('heading',{name:'Catálogo indisponível no momento'})).toBeVisible();await expect(page.getByText(/Isto não significa que o catálogo esteja vazio/)).toBeVisible();await expect(page.getByRole('button',{name:/Tentar em/})).toBeDisabled();
});

test('salvar oferta persiste após recarregar',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Salvar',exact:true}).first().click();
 await expect(page.getByRole('button',{name:'Salva',exact:true}).first()).toHaveAttribute('aria-pressed','true');
 await page.reload();await expect(page.getByRole('button',{name:'Salva',exact:true}).first()).toHaveAttribute('aria-pressed','true');
});

test('busca envia termo ao feed e catálogo contém categorias fora da página',async({page})=>{
 await page.goto('/');await page.getByRole('searchbox',{name:'Busque promoções, lojas, cupons ou categorias'}).fill('notebook');
 const request=page.waitForRequest(r=>r.url().includes('/api/offers?')&&new URL(r.url()).searchParams.get('q')==='notebook');
 await page.getByRole('searchbox',{name:'Busque promoções, lojas, cupons ou categorias'}).press('Enter');await request;
 await expect(page.getByRole('button',{name:'Categoria fora da página',exact:true})).toBeVisible();
});

test('alerta local valida preço, salva e permite remoção',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Criar alerta',exact:true}).click();
 const dialog=page.getByRole('dialog');await dialog.getByLabel('Produto ou palavra-chave').fill('Notebook audit');
 await dialog.getByLabel('Preço máximo').fill('1,2,3');await dialog.getByRole('button',{name:'Salvar alerta',exact:true}).click();
 await expect(dialog.getByRole('alert')).toBeVisible();await expect(dialog).toBeVisible();
 await dialog.getByLabel('Preço máximo').fill('2.500,90');await dialog.getByRole('button',{name:'Salvar alerta',exact:true}).click();await expect(dialog).toBeHidden();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('radar_promo_alerts_v1')||'[]')[0]?.maxPrice)).toBe(2500.9);
 await page.getByRole('navigation',{name:'Navegação principal'}).getByRole('button',{name:'Alertas',exact:true}).click();
 await page.getByRole('button',{name:'Remover alerta Notebook audit',exact:true}).click();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('radar_promo_alerts_v1')||'[]').length)).toBe(0);
});

test('recusa de clipboard não afirma que cupom foi copiado',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new Error('denied');}}}));
 await page.goto('/');await page.getByRole('button',{name:'Copiar cupom',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Não foi possível copiar');
 await expect(page.getByRole('button',{name:'Copiado',exact:true})).toHaveCount(0);
});

test('resposta antiga da busca não substitui a consulta atual',async({page})=>{
 let finishOld:()=>void=()=>{};const oldFinished=new Promise<void>(resolve=>finishOld=resolve);
 await page.route('**/api/offers?*',async route=>{
  const q=new URL(route.request().url()).searchParams.get('q');
  if(q==='antiga'){await new Promise(resolve=>setTimeout(resolve,300));await route.fulfill({json:feed([{...offer,title:'Resultado antigo'}])}).catch(()=>{});finishOld();return;}
  await route.fulfill({json:feed([{...offer,title:q==='atual'?'Resultado atual':offer.title}])});
 });
 await page.goto('/');const search=page.getByRole('searchbox',{name:'Busque promoções, lojas, cupons ou categorias'});
 await search.fill('antiga');const oldRequest=page.waitForRequest(r=>new URL(r.url()).searchParams.get('q')==='antiga');await search.press('Enter');await oldRequest;
 await search.fill('atual');await search.press('Enter');await expect(page.getByRole('heading',{name:'Resultado atual',exact:true})).toBeVisible();await oldFinished;
 await expect(page.getByRole('heading',{name:'Resultado antigo',exact:true})).toHaveCount(0);
});

test('paginação consolida ofertas duplicadas e preserva as anteriores',async({page})=>{
 await page.route('**/api/offers?*',route=>route.fulfill({json:new URL(route.request().url()).searchParams.get('page')==='2'?{...feed([offer,{...offer,id:'second-fixture',title:'Segundo produto'}]),total:2}:{...feed(),hasMore:true,total:2}}));
 await page.goto('/');await page.getByRole('button',{name:'Carregar mais ofertas',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Segundo produto',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:offer.title,exact:true})).toHaveCount(1);
});

test('cupons e lojas mantêm navegação e ações acessíveis',async({page})=>{
 await page.goto('/');const nav=page.getByRole('navigation',{name:'Navegação principal'});
 await nav.getByRole('button',{name:'Cupons',exact:true}).click();await expect(page.getByRole('heading',{name:'Cupons de desconto',exact:true})).toBeVisible();
 await nav.getByRole('button',{name:'Lojas',exact:true}).click();await expect(page.getByRole('heading',{name:/lojas/i}).first()).toBeVisible();
});

test('PWA abre a página em modo offline sem armazenar respostas de APIs',async({browser})=>{
 const context=await browser.newContext({serviceWorkers:'allow'});const page=await context.newPage();
 try {
  await page.route(/https:\/\/.*(?:googleapis|firebaseio|firebaseapp)\.com\//,route=>route.abort());
  await page.goto('http://127.0.0.1:3210/');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
  await expect.poll(async()=>page.evaluate(async()=>{const names=await caches.keys();for(const name of names){const cache=await caches.open(name);if(await cache.match('/index.html',{ignoreSearch:true}))return true;}return false;})).toBe(true);
  expect(await page.evaluate(async()=>{const names=await caches.keys();for(const name of names){const entries=await(await caches.open(name)).keys();if(entries.some(r=>new URL(r.url).pathname.startsWith('/api/')))return true;}return false;})).toBe(false);
  await context.setOffline(true);await page.reload();
  await expect(page.getByRole('heading',{name:'Economize de verdade antes que a oferta acabe.',exact:true})).toBeVisible();
 } finally {await context.close();}
});

test('mensagem de popup não reconhecido não autentica Instagram',async({page})=>{
 let lookups=0;await page.route('**/api/auth/instagram/me',route=>{lookups++;return route.fulfill({status:401,json:{error:'invalid'}});});
 await page.goto('/');
 await page.evaluate(()=>window.dispatchEvent(new MessageEvent('message',{origin:'https://untrusted.run.app',source:window,data:{type:'OAUTH_AUTH_SUCCESS',provider:'instagram',sessionToken:'audit-placeholder'}})));
 await expect(page.getByRole('button',{name:'Entrar na sua conta'})).toBeVisible();expect(lookups).toBe(0);
});

test('filtro de loja consulta backend e recomeça pela primeira página',async({page})=>{
 let requestURL:URL|undefined;
 await page.route('**/api/offers?*',route=>{requestURL=new URL(route.request().url());return route.fulfill({json:feed()});});
 await page.goto('/');await page.getByRole('button',{name:'Filtrar ofertas de Shopee',exact:true}).click();
 await expect.poll(()=>requestURL?.searchParams.getAll('store')).toEqual(['Shopee']);
 expect(requestURL?.searchParams.get('page')).toBe('1');
 await expect(page.getByText('O filtro consulta as lojas selecionadas em todo o catálogo público do Radar.',{exact:true})).toBeVisible();
});
test('feed legado mantém fallback de loja explícito e não anuncia filtro global',async({page})=>{
 await page.route('**/api/offers?*',route=>route.fulfill({json:{...feed(),capabilities:{globalStoreFilter:false}}}));
 await page.goto('/');await expect(page.getByText('Nesta conexão, o filtro considera as ofertas carregadas. Carregue mais resultados para ampliar a seleção.',{exact:true})).toBeVisible();
});
test('links de privacidade existem e contato não configurado é sinalizado sem nome fictício',async({page})=>{
 await page.goto('/');const link=page.getByRole('link',{name:'Privacidade e seus dados',exact:true});await expect(link).toHaveAttribute('href','/privacidade');
 const response=await page.request.get('/privacidade');expect(response.status()).toBe(503);expect(await response.text()).toContain('responsável');
});


test('stale e vazio são estados diferentes com validade e filtrados',async({page})=>{
 await page.route('**/api/offers?*',route=>route.fulfill({json:{...feed(),status:'stale',stale:true,generatedAt:'2026-12-27T20:00:00.000Z',staleUntil:'2026-12-27T20:05:00.000Z',retryAfterSeconds:30,filteredOut:2}}));
 await page.goto('/');await expect(page.getByText(/Catálogo temporariamente desatualizado/)).toBeVisible();await expect(page.getByText(/válido até/)).toBeVisible();await expect(page.getByText(/2 itens foram filtrados/)).toBeVisible();
 await page.route('**/api/offers?*',route=>route.fulfill({json:{...feed([]),status:'empty',total:0}}));
 await page.reload();await expect(page.getByRole('heading',{name:'Nenhuma oferta verificada no momento'})).toBeVisible();
});

test('com service worker instalado, /app mostra em breve/PWA e não a home',async({browser})=>{
  const context=await browser.newContext({serviceWorkers:'allow',timezoneId:'UTC'});const page=await context.newPage();
  try {
    await page.route(/https:\/\/.*(?:googleapis|firebaseio|firebaseapp)\.com\//,route=>route.abort());
    await page.route('**/api/offers?*',route=>route.fulfill({json:feed()}));
    await page.route('**/api/catalog?*',route=>route.fulfill({json:{categories:[],stores:[],hasMore:false}}));
    await page.goto('http://127.0.0.1:3210/');
    await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
    // generatedAt 13:00Z exibido em Brasília (10:00), mesmo com aparelho em UTC.
    await expect(page.getByText(/01\/12, 10:00:00/).first()).toBeVisible();
    await page.goto('http://127.0.0.1:3210/app');
    await expect(page.getByRole('heading',{name:'Aplicativo Android',exact:true})).toBeVisible();
    await expect(page.getByText('Em breve',{exact:true})).toBeVisible();
    await expect(page.getByText(/aplicativo instalável \(PWA\)/)).toBeVisible();
    await expect(page.getByRole('heading',{name:'Economize de verdade antes que a oferta acabe.',exact:true})).toHaveCount(0);
  } finally {await context.close();}
});
