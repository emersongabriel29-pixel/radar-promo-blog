import {publicContact} from './legal-pages.js';
export function launchReadiness(env,{hasBuild=false,hasPersistentKeys=false}={}) {
  const missing=publicContact(env).missing;
  try {const url=new URL(env.APP_URL||'');if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/')missing.push('APP_URL');}catch{missing.push('APP_URL');}
  if(!hasBuild)missing.push('BUILD_DIST');
  if(Boolean(env.VAPID_PUBLIC_KEY)!==Boolean(env.VAPID_PRIVATE_KEY))missing.push('VAPID_KEY_PAIR');
  else if(!env.VAPID_PUBLIC_KEY&&!hasPersistentKeys)missing.push('PERSISTENT_VAPID');
  return {configurationReady:missing.length===0,missing:[...new Set(missing)],manualValidation:['Domínio HTTPS e volume realmente durável','Provedores OAuth e regras Firebase implantadas','Entrega de push com permissão do usuário','Preços oficiais atuais no feed','Revisão do responsável sobre privacidade e condições de uso']};
}
