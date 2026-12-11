import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dist = path.join(root, 'dist');
const sitemap = fs.readFileSync(path.join(root, 'public', 'sitemap.xml'), 'utf8');
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const origin = 'https://pdfhorizon.app';
const languageNames = { en: 'English', es: 'Español', fr: 'Français', ar: 'العربية', hi: 'हिन्दी', zh: '简体中文' };
const rtlLanguages = new Set(['ar']);

const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const urls = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((match) => {
  const block = match[1];
  const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim();
  const alternates = [...block.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)]
    .map(([, lang, href]) => ({ lang, href }));
  return { loc, alternates };
}).filter((entry) => entry.loc);

const titleFor = (pathname, language) => {
  const parts = pathname.split('/').filter(Boolean);
  const last = parts.at(-1) || 'home';
  const labels = {
    about: 'About PDFHorizon', contact: 'Contact PDFHorizon', faq: 'PDFHorizon FAQ',
    privacy: 'Privacy Policy', terms: 'Terms of Use', cookies: 'Cookie Policy', blog: 'PDFHorizon Blog'
  };
  if (labels[last]) return `${labels[last]} — PDFHorizon`;
  if (last === language) return 'PDFHorizon — Fast, Private Browser-Based PDF Tools';
  const tool = last.split('-').map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
  return `${tool} — PDFHorizon`;
};

const descriptionFor = (pathname, language) => {
  const parts = pathname.split('/').filter(Boolean);
  const last = parts.at(-1) || language;
  if (['privacy', 'terms', 'cookies'].includes(last)) return `${titleFor(pathname, language)}. Read the official PDFHorizon information and policies.`;
  if (['about', 'contact', 'faq', 'blog'].includes(last)) return `${titleFor(pathname, language)}. Learn more about PDFHorizon and browser-based PDF tools.`;
  if (last === language) return 'Merge, split, compress, edit, sign and process PDF files locally in your browser with PDFHorizon.';
  return `${titleFor(pathname, language)}. Process your PDF files privately in your browser with PDFHorizon.`;
};

for (const entry of urls) {
  const url = new URL(entry.loc);
  const pathname = url.pathname.replace(/\/$/, '') || '/';
  const language = pathname.split('/').filter(Boolean)[0] || 'en';
  const title = titleFor(pathname, language);
  const description = descriptionFor(pathname, language);
  const alternates = entry.alternates.map(({ lang, href }) => `<link rel="alternate" hreflang="${escapeHtml(lang)}" href="${escapeHtml(href)}" />`).join('\n    ');
  const canonical = `<link rel="canonical" href="${escapeHtml(entry.loc)}" />`;
  const seoBody = `<main><h1>${escapeHtml(title.replace(' — PDFHorizon', ''))}</h1><p>${escapeHtml(description)}</p></main>`;
  const html = template
    .replace(/<html lang="[^"]*" dir="[^"]*">/, `<html lang="${escapeHtml(language)}" dir="${rtlLanguages.has(language) ? 'rtl' : 'ltr'}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${escapeHtml(description)}" />`)
    .replace(/<meta name="robots"[^>]*\/>/, '<meta name="robots" content="index,follow,max-image-preview:large" />')
    .replace(/<link rel="canonical"[^>]*\/>/, canonical)
    .replace(/<link rel="alternate"[^>]*\/>\n(\s*<link rel="alternate"[^>]*\/>\n){6}/, alternates)
    .replace(/<meta property="og:title"[^>]*\/>/, `<meta property="og:title" content="${escapeHtml(title)}" />`)
    .replace(/<meta property="og:description"[^>]*\/>/, `<meta property="og:description" content="${escapeHtml(description)}" />`)
    .replace(/<meta property="og:url"[^>]*\/>/, `<meta property="og:url" content="${escapeHtml(entry.loc)}" />`)
    .replace('<div id="root"></div>', `<div id="root">${seoBody}</div>`);
  const outputDir = path.join(dist, pathname.replace(/^\//, ''));
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, 'index.html'), html);
}

console.log(`Generated ${urls.length} route-specific SEO pages in dist/`);
