import test from 'node:test';import assert from 'node:assert/strict';
import {legalPage} from '../lib/legal-pages.js';import {launchReadiness} from '../lib/launch-readiness.js';
const env={APP_URL:'https://radar.example.org',PUBLIC_CONTROLLER_NAME:'Responsável de teste',PUBLIC_CONTACT_EMAIL:'privacy@example.invalid',VAPID_PUBLIC_KEY:'public-fixture',VAPID_PRIVATE_KEY:'private-fixture'};
test('privacidade não inventa identidade quando responsável ainda não foi informado',()=>{assert.equal(legalPage('privacy',{}),null);assert.equal(launchReadiness({}).configurationReady,false);});
test('páginas usam contato configurado e escapam HTML do responsável',()=>{const html=legalPage('privacy',{...env,PUBLIC_CONTROLLER_NAME:'<script>alert(1)</script>'});assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>'));assert.ok(html.includes('privacy@example.invalid'));assert.ok(legalPage('terms',env).includes('Links de afiliados'));});
test('pré-lançamento detecta chaves parciais, URL insegura e build ausente sem expor valores',()=>{
 const report=launchReadiness({...env,APP_URL:'http://localhost',VAPID_PRIVATE_KEY:''});assert.equal(report.configurationReady,false);assert.ok(report.missing.includes('VAPID_KEY_PAIR'));assert.ok(report.missing.includes('APP_URL'));assert.ok(report.missing.includes('BUILD_DIST'));assert.ok(!JSON.stringify(report).includes('private-fixture'));
});
test('configuração completa não é tratada como homologação dos fluxos externos',()=>{const report=launchReadiness(env,{hasBuild:true});assert.equal(report.configurationReady,true);assert.ok(report.manualValidation.length>=4);});
