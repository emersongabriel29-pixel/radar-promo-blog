// Cadastro único da verdade das lojas (2026-12-27, ideia Stitch aprovada
// por Emerson: "Se acharem alguma coisa útil pode incluir").
//
// Um lugar só diz o estado real de cada loja e alimenta filtro, página de
// lojas, rodapé, cupons e alertas. Promessa pública nunca desencontra da
// fonte: loja sem coletor confirmado aparece como em breve/manual e só
// alerta, nunca como catálogo que vem.
//
// Estados:
// - integrada: coletor oficial validado no Radar (preço oficial <=24h).
// - em-correcao: integração existe, mas preço/coletor ainda não fecha.
// - em-breve: programa/API existe, falta aprovação ou elegibilidade.
// - manual: sem API de afiliado; só link manual/avulso, sem coleta.
// - vitrine: sem coletor confirmado; só alerta de demanda.
//
// Atualizar aqui quando uma loja mudar de estado (ex.: SHEIN aprovar na
// Admitad, Mercado Livre reconectar e preço voltar). Nenhuma tela deve
// declarar estado de loja por conta própria.

export const STORE_STATUS_LABELS = {
  integrada: 'Integrada',
  'em-correcao': 'Em correção',
  'em-breve': 'Em breve',
  manual: 'Manual',
  vitrine: 'Em breve',
};

export const STORE_TRUTH = [
  {
    id: 'shopee', name: 'Shopee', queryTerm: 'Shopee', aliases: ['shopee'],
    status: 'integrada', modeLabel: 'Open API',
    note: 'Coletor oficial validado; preço oficial revalidado alimenta o catálogo.',
    featured: true,
  },
  {
    id: 'aliexpress', name: 'AliExpress', queryTerm: 'AliExpress', aliases: ['aliexpress', 'ali express'],
    status: 'integrada', modeLabel: 'Open Platform',
    note: 'Coletor oficial validado; preço oficial revalidado alimenta o catálogo.',
    featured: true,
  },
  {
    id: 'lomadee', name: 'Lomadee', queryTerm: 'Lomadee', aliases: ['lomadee'],
    status: 'integrada', modeLabel: 'Rede de afiliados',
    note: 'Rede integrada (preço e desconto; sem métricas de vendas).',
    featured: false,
  },
  {
    id: 'mercado-livre', name: 'Mercado Livre', queryTerm: 'Mercado Livre',
    aliases: ['mercado livre', 'mercadolivre', 'mercado-livre'],
    status: 'em-correcao', modeLabel: 'Link oficial',
    note: 'Em correção: coletor pronto, preço ainda bloqueado na API. Sem oferta nova até fechar.',
    featured: true,
  },
  {
    id: 'shein', name: 'SHEIN', queryTerm: 'SHEIN', aliases: ['shein'],
    status: 'em-breve', modeLabel: 'Admitad',
    note: 'Em breve: conta Admitad criada, aguardando verificação e aprovação do programa SHEIN Brasil.',
    featured: false,
  },
  {
    id: 'amazon', name: 'Amazon', queryTerm: 'Amazon', aliases: ['amazon'],
    status: 'em-breve', modeLabel: 'Creators API',
    note: 'Em breve: API exige elegibilidade de vendas da conta de Associado. Por enquanto, só alerta.',
    featured: true,
  },
  {
    id: 'kabum', name: 'KaBuM!', queryTerm: 'KaBuM!', aliases: ['kabum', 'ka bum'],
    status: 'em-breve', modeLabel: 'Awin',
    note: 'Em breve: feed via Awin depende de aprovação do programa. Por enquanto, só alerta.',
    featured: true,
  },
  {
    id: 'magalu', name: 'Magalu', queryTerm: 'Magalu', aliases: ['magalu', 'magazine luiza'],
    status: 'manual', modeLabel: 'Parceiro Magalu',
    note: 'Manual: sem API de afiliado; só link avulso, sem coleta automática nem revalidação de preço.',
    featured: true,
  },
  {
    id: 'temu', name: 'Temu', queryTerm: 'Temu', aliases: ['temu'],
    status: 'manual', modeLabel: 'Afiliados Temu',
    note: 'Manual: sem API/feed de afiliado; só link ou código avulso, sem coleta automática.',
    featured: false,
  },
  {
    id: 'casas-bahia', name: 'Casas Bahia', queryTerm: 'Casas Bahia', aliases: ['casas bahia'],
    status: 'vitrine', modeLabel: 'Em breve',
    note: 'Em breve: sem coletor confirmado. Crie um alerta para sinalizar demanda.',
    featured: false,
  },
  {
    id: 'americanas', name: 'Americanas', queryTerm: 'Americanas', aliases: ['americanas'],
    status: 'vitrine', modeLabel: 'Em breve',
    note: 'Em breve: sem coletor confirmado. Crie um alerta para sinalizar demanda.',
    featured: false,
  },
  {
    id: 'hotmart', name: 'Hotmart', queryTerm: 'Hotmart', aliases: ['hotmart'],
    status: 'vitrine', modeLabel: 'Em breve',
    note: 'Em breve: sem coletor confirmado. Crie um alerta para sinalizar demanda.',
    featured: false,
  },
];

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

// Fonte do feed ("Shopee", "Mercado Livre"...) -> registro da verdade.
// Fonte desconhecida não ganha selo de integrada: volta null e a tela
// mostra só o nome que veio do feed, sem prometer integração.
export function storeTruthForSource(source) {
  const term = normalize(source);
  if (!term) return null;
  return (
    STORE_TRUTH.find((store) =>
      store.aliases.some((alias) => term === normalize(alias) || term.includes(normalize(alias))),
    ) || null
  );
}

export function storeStatusLabel(store) {
  return store ? STORE_STATUS_LABELS[store.status] || store.status : '';
}

// Só integrada promete catálogo. Em correção pode ter oferta antiga
// válida no feed; as demais são só alerta/manual.
export function storePromisesCatalog(store) {
  return store?.status === 'integrada';
}

export function storeAcceptsAlertOnly(store) {
  return Boolean(store) && store.status !== 'integrada' && store.status !== 'em-correcao';
}

// Selo de confiança da oferta: fonte, revalidação, base do desconto e
// validade, sem inventar dado que o feed não traz. Quando o feed passar
// priceVerifiedAt, o selo mostra a hora exata (America/Sao_Paulo na tela)
// e a expiração de 48h; sem ele, diz a regra (preço oficial <=24h na
// publicação, expira sem revalidação em 48h) em vez de fingir uma hora.
export function offerTrustSeal(offer, { catalogGeneratedAt = null, feedStatus = null } = {}) {
  const store = storeTruthForSource(offer?.source);
  const verifiedAt =
    typeof offer?.priceVerifiedAt === 'string' && Number.isFinite(Date.parse(offer.priceVerifiedAt))
      ? offer.priceVerifiedAt
      : null;
  const expiresAt = verifiedAt
    ? new Date(Date.parse(verifiedAt) + 48 * 60 * 60 * 1000).toISOString()
    : null;
  const hasReference =
    Number(offer?.originalPrice) > Number(offer?.currentPrice) && Number(offer?.currentPrice) > 0;
  const discountBasis = hasReference
    ? 'Desconto sobre o preço de referência informado pela fonte'
    : Number(offer?.discountPercent) > 0
      ? 'Desconto informado pela fonte, sem preço de referência no feed'
      : 'Sem desconto anunciado';
  return {
    store,
    sourceLabel: store ? `${store.name} · ${storeStatusLabel(store)}` : String(offer?.source || 'Fonte não identificada'),
    verifiedAt,
    expiresAt,
    catalogGeneratedAt:
      typeof catalogGeneratedAt === 'string' && Number.isFinite(Date.parse(catalogGeneratedAt))
        ? catalogGeneratedAt
        : null,
    discountBasis,
    stale: feedStatus === 'stale' || feedStatus === 'unavailable',
    validityLabel: verifiedAt
      ? 'Expira sem revalidação em 48h'
      : 'Preço oficial de até 24h na publicação; expira sem revalidação em 48h',
  };
}
