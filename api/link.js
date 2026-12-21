// BRINCAZ · prévia do link de reservas (WhatsApp, Instagram, Facebook).
// Quem compartilha /l/<slug> vê o nome e a logo da locadora, não os do BRINCAZ.
// Só lê dados públicos do link (mesma função que a página usa) com a chave pública.
const SLUG = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const LOGO = /^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,120}$/;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const meta = (html, prop, valor) => {
  const re = new RegExp(`<meta (property|name)="${prop}" content="[^"]*"\\s*/?>`);
  const tag = `<meta ${prop.startsWith('og:') ? 'property' : 'name'}="${prop}" content="${esc(valor)}" />`;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
};

export default async function handler(req, res) {
  const slug = String((req.query && req.query.slug) || '').toLowerCase();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').replace(/[^A-Za-z0-9.:-]/g, '');
  const origem = `https://${host}`;
  let html;
  try {
    const r = await fetch(`${origem}/index.html`, { signal: AbortSignal.timeout(4000) });
    html = await r.text();
  } catch {
    res.statusCode = 302; res.setHeader('Location', '/'); res.end(); return;
  }

  const url = (process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const chave = process.env.VITE_SUPABASE_ANON_KEY || '';
  let titulo = null, descricao = null, imagem = `${origem}/icon-512.png`;
  if (SLUG.test(slug) && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) && chave) {
    try {
      const r = await fetch(`${url}/rest/v1/rpc/vitrine_loja`, {
        method: 'POST',
        headers: { apikey: chave, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_slug: slug }),
        signal: AbortSignal.timeout(3000),
      });
      const d = r.ok ? await r.json() : null;
      if (d && d.loja && d.loja.nome) {
        titulo = `${String(d.loja.nome).slice(0, 80)} · Reservas`;
        descricao = String(d.loja.boas_vindas || 'Escolha a data da sua festa e veja na hora os brinquedos livres.').slice(0, 200);
        if (d.loja.logo_path && LOGO.test(d.loja.logo_path)) imagem = `${url}/storage/v1/object/public/brinquedos/${d.loja.logo_path}`;
      }
    } catch { /* sem prévia personalizada: segue com a padrão */ }
  }

  if (titulo) {
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(titulo)}</title>`);
    html = meta(html, 'og:title', titulo);
    html = meta(html, 'og:description', descricao);
    html = meta(html, 'description', descricao);
    html = meta(html, 'og:url', `${origem}/l/${slug}`);
    html = meta(html, 'og:type', 'website');
  }
  html = meta(html, 'og:image', imagem);
  html = meta(html, 'twitter:card', 'summary');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
  res.statusCode = 200;
  res.end(html);
}
