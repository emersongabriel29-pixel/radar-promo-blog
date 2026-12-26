// SEO helpers (Fase G, 2026-12-26). Canonical/OG/sitemap URLs are only emitted
// when a real public APP_URL (HTTPS origin) is configured -- never invent a
// domain. Without APP_URL, robots still answers and the sitemap lists paths
// relative to a placeholder-free empty set with an explanatory comment.

export function publicOrigin(env = {}) {
  try {
    const url = new URL(env.APP_URL || '');
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return '';
    return url.origin;
  } catch { return ''; }
}

export const PUBLIC_PATHS = ['/', '/app', '/privacidade', '/termos'];

export function robotsTxt(env = {}) {
  const origin = publicOrigin(env);
  const lines = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    'Disallow: /auth/',
  ];
  if (origin) lines.push(`Sitemap: ${origin}/sitemap.xml`);
  return lines.join('\n') + '\n';
}

export function sitemapXml(env = {}, lastmod = new Date().toISOString().slice(0, 10)) {
  const origin = publicOrigin(env);
  if (!origin) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n<!-- APP_URL nao configurado: sitemap sem URLs absolutas ate o dominio real existir. -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n';
  }
  const urls = PUBLIC_PATHS.map(path =>
    `  <url><loc>${origin}${path}</loc><lastmod>${lastmod}</lastmod><changefreq>${path === '/' ? 'hourly' : 'monthly'}</changefreq></url>`,
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function injectSeo(html, env = {}, path = '/') {
  const origin = publicOrigin(env);
  if (!origin || typeof html !== 'string' || html.includes('rel="canonical"')) return html;
  const canonical = `${origin}${path.startsWith('/') ? path : '/'}`;
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Radar Promo Brasil',
    url: `${origin}/`,
    inLanguage: 'pt-BR',
  });
  const tags = [
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<script type="application/ld+json">${jsonLd}</script>`,
  ].join('\n    ');
  return html.replace('</head>', `    ${tags}\n  </head>`);
}
