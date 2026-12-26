import test from 'node:test';import assert from 'node:assert/strict';
import {apkRelease,appDownloadPage} from '../lib/app-download.js';
const sha='a'.repeat(64);
test('sem APK assinado a página é honesta: em breve, sem botão de download',()=>{
 const html=appDownloadPage({});
 assert.match(html,/Em breve/);assert.match(html,/não está disponível/);
 assert.ok(!html.includes('class="download"'));
 assert.match(html,/instalar aplicativos desconhecidos/);
 assert.match(html,/Emerson Gabriel de Moraes Sousa/);
 assert.match(html,/emersongabriel29@gmail\.com/);
});
test('release completa e válida libera download com versão e SHA-256',()=>{
 const env={APK_DOWNLOAD_URL:'https://github.com/emersongabriel29-pixel/radar-promo-ofertas-apk/releases/download/v0.5.0/radar-promo-0.5.0.apk',APK_VERSION:'0.5.0',APK_SHA256:sha.toUpperCase(),APK_SIZE_MB:'24,5'};
 assert.equal(apkRelease(env).sha256,sha);
 const html=appDownloadPage(env);
 assert.match(html,/class="download"/);assert.match(html,/versão 0\.5\.0, 24,5 MB/);assert.ok(html.includes(sha));
});
test('configuração parcial ou insegura não publica download',()=>{
 for(const env of [
  {APK_DOWNLOAD_URL:'http://exemplo.com/app.apk',APK_VERSION:'0.5.0',APK_SHA256:sha},
  {APK_DOWNLOAD_URL:'https://exemplo.com/app.apk',APK_VERSION:'0.5.0'},
  {APK_DOWNLOAD_URL:'https://exemplo.com/app.apk',APK_SHA256:sha},
  {APK_DOWNLOAD_URL:'javascript:alert(1)//x.apk',APK_VERSION:'0.5.0',APK_SHA256:sha},
  {APK_DOWNLOAD_URL:'/downloads/../segredo.apk',APK_VERSION:'0.5.0',APK_SHA256:sha},
 ]) assert.equal(apkRelease(env),null,JSON.stringify(env));
 assert.equal(apkRelease({APK_DOWNLOAD_URL:'/downloads/radar-promo-0.5.0.apk',APK_VERSION:'0.5.0',APK_SHA256:sha}).url,'/downloads/radar-promo-0.5.0.apk');
});
